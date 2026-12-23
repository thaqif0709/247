// The line between two players. A small relay (server/index.js) pairs them by room code and
// passes messages across; everything about the game itself is in coop.js.
const q = new URLSearchParams(location.search);
export const RELAY = q.get('relay') || 'wss://two-forty-seven-relay.onrender.com';
export const ROOM = { host: q.get('host'), join: q.get('join') };   // (set when a night is reloaded mid-game)

export class Net {
  constructor() {
    this.ws = null; this.role = null; this.code = null; this.peer = false;
    this.handlers = {}; this.onStatus = () => {}; this.tries = 0; this.closed = false;
  }
  get on() { return !!this.role; }                       // a two-player game is set up
  get live() { return this.peer && this.ws?.readyState === 1; }
  handle(t, fn) { this.handlers[t] = fn; }
  send(m) { if (this.live) this.ws.send(JSON.stringify(m)); }
  host(code) { this.role = 'host'; this.code = code || null; this.connect({ t: 'host', code: this.code }); }
  join(code, wait = false) { this.role = 'guest'; this.code = code.toUpperCase(); this.connect({ t: 'join', code: this.code, wait }); }
  connect(hello) {
    this.hello = hello;
    this.onStatus('connecting');
    // The relay sleeps when nobody is playing and takes up to a minute to wake.
    const slow = setTimeout(() => this.onStatus('waking'), 3500);
    let ws;
    try { ws = this.ws = new WebSocket(RELAY); } catch { clearTimeout(slow); this.onStatus('failed'); return; }
    ws.onopen = () => { clearTimeout(slow); this.tries = 0; ws.send(JSON.stringify({ ...this.hello, code: this.code })); };
    ws.onmessage = (e) => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === 'room') { this.code = m.code; this.onStatus('room'); }
      else if (m.t === 'peer') { this.peer = m.on; this.onStatus(m.on ? 'paired' : 'alone'); }
      else if (m.t === 'error') { this.error = m.text; this.closed = true; this.onStatus('error'); }
      else this.handlers[m.t]?.(m);
    };
    ws.onclose = () => {
      clearTimeout(slow);
      this.peer = false;
      if (this.closed) return;
      // Lost the line: keep trying, with the same code.
      this.onStatus(this.tries > 12 ? 'failed' : 'retrying');
      if (this.tries++ <= 12) setTimeout(() => { if (!this.closed) this.connect({ ...this.hello, wait: true }); }, Math.min(8000, 1500 * this.tries));
    };
    ws.onerror = () => {};
  }
  leave() { this.closed = true; this.ws?.close(); this.role = null; this.peer = false; }
}

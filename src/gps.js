// The phone in its holder on the dash: a sat-nav app drawn into a canvas.
// A dark, heading-up map with the road taken from the real road maths, the lorry's arrow,
// the pin for tonight's delivery, the distance left, an ETA and the name of the place.
import * as THREE from 'three';
import { roadPoint, ROAD_HALF } from './road.js';

const W = 256, H = 144;          // canvas (the phone lies on its side)
const MAP_H = 108;               // the map; the strip below it carries the destination's name
const PANEL_X = 166;             // the panel on the right: signal, distance, ETA
const AX = 84, AY = 82;          // where the lorry's arrow sits on the map
const REDRAW = 1 / 8;            // seconds between redraws
const FONT = '"Trebuchet MS", "DejaVu Sans", Verdana, Arial, sans-serif';
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

const PHONE_W = 0.26, PHONE_H = 0.149;   // a big phone, lying on its side

export class PhoneNav {
  constructor() {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    this.ctx = c.getContext('2d');
    this.tex = new THREE.CanvasTexture(c);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.timer = 0;
    this.heading = null;         // the map's "up": follows the lorry's heading with a little lag
    this.scale = 0.2;            // pixels per metre
    this.text = '';              // what the screen says, in words (for tests)

    // The phone, in its own frame: the screen faces +z.
    const body = new THREE.MeshStandardMaterial({ color: 0x0b0b0d, roughness: 0.5 });
    const grip = new THREE.MeshStandardMaterial({ color: 0x1c1d20, roughness: 0.8 });
    const g = (this.group = new THREE.Group());
    const add = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); return b; };
    add(PHONE_W, PHONE_H, 0.011, body, 0, 0, 0);
    // A self-lit screen: brighter than anything else in the cab, so it survives the dither.
    this.screen = new THREE.Mesh(new THREE.PlaneGeometry(PHONE_W - 0.014, PHONE_H - 0.01), new THREE.MeshBasicMaterial({ map: this.tex, color: new THREE.Color(2.1, 2.1, 2.1) }));
    this.screen.position.z = 0.0062;
    g.add(this.screen);
    // The cradle: a back plate, two jaws at the ends, a lip underneath.
    add(0.11, 0.08, 0.012, grip, 0, 0, -0.011);
    for (const s of [-1, 1]) add(0.008, 0.05, 0.026, grip, s * (PHONE_W / 2 + 0.004), 0, -0.002);
    add(0.06, 0.008, 0.024, grip, 0, -PHONE_H / 2 - 0.004, -0.002);
    add(0.03, 0.03, 0.03, grip, 0, 0, -0.03);   // ball joint
    this.draw({ s: 0, x: 0, z: 0, yaw: 0, speed: 0, mins: 72, dest: null });
  }

  /**
   * @param info { s, x, z, yaw, speed, mins, dest }: where the lorry is (metres along the road,
   *   world x/z, heading), its speed in m/s, the game clock in minutes, and the next stop
   *   ({ name, s }) or null when there is none left.
   */
  update(dt, info) {
    if (this.heading === null) this.heading = info.yaw;
    this.heading += wrap(info.yaw - this.heading) * Math.min(1, dt * 1.6);
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = REDRAW;
    this.draw(info);
  }

  draw(info) {
    const g = this.ctx;
    if (info.call) { this.drawCall(info.call); return; }
    const dest = info.dest;
    const left = dest ? dest.s - info.s : 0;
    const arrived = dest && left < 12;
    if (this.heading === null) this.heading = info.yaw;

    // Zoom: the pin stays in sight once it is close; further off the map shows more road.
    const want = (MAP_H * 0.7) / THREE.MathUtils.clamp(dest ? left * 1.25 : 320, 110, 560);
    this.scale += (want - this.scale) * 0.25;
    const k = this.scale, h = this.heading;
    const cos = Math.cos(h), sin = Math.sin(h);
    // World (x, z) to the map: forward (-sin h, -cos h) is up, right (cos h, -sin h) is right.
    const px = (x, z) => AX + ((x - info.x) * cos - (z - info.z) * sin) * k;
    const py = (x, z) => AY + ((x - info.x) * sin + (z - info.z) * cos) * k;

    g.fillStyle = '#081216'; g.fillRect(0, 0, W, H);
    g.save();
    g.beginPath(); g.rect(0, 0, W, MAP_H); g.clip();

    // A faint survey grid, fixed to the ground, so the map can be seen to move.
    const GRID = 100, reach = 220 / k;
    g.strokeStyle = '#122a30'; g.lineWidth = 1;
    g.beginPath();
    for (let x = Math.floor((info.x - reach) / GRID) * GRID; x < info.x + reach; x += GRID) { g.moveTo(px(x, info.z - reach), py(x, info.z - reach)); g.lineTo(px(x, info.z + reach), py(x, info.z + reach)); }
    for (let z = Math.floor((info.z - reach) / GRID) * GRID; z < info.z + reach; z += GRID) { g.moveTo(px(info.x - reach, z), py(info.x - reach, z)); g.lineTo(px(info.x + reach, z), py(info.x + reach, z)); }
    g.stroke();

    // Route 9 itself, from the road maths.
    const p = { x: 0, z: 0 };
    const s0 = info.s - 100 / k, s1 = info.s + 130 / k, step = Math.max(6, 4 / k);
    const line = (a, b, d = 0) => {
      g.beginPath();
      for (let s = a, first = true; ; s = Math.min(b, s + step), first = false) {
        roadPoint(s, d, p);
        if (first) g.moveTo(px(p.x, p.z), py(p.x, p.z)); else g.lineTo(px(p.x, p.z), py(p.x, p.z));
        if (s >= b) break;
      }
      g.stroke();
    };
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = '#1f3a42'; g.lineWidth = Math.max(11, ROAD_HALF * 2 * k + 6); line(s0, s1);
    g.strokeStyle = '#6f8a90'; g.lineWidth = Math.max(7, ROAD_HALF * 2 * k); line(s0, s1);
    if (dest && !arrived) {      // the way to go
      g.strokeStyle = '#eafcff'; g.lineWidth = 4; line(info.s, Math.min(dest.s, s1));
    }

    // The pin: on the left of the road at the place; held at the top edge while still off the map.
    if (dest) {
      roadPoint(dest.s, -(ROAD_HALF + 7 + 5 / k), p);
      let x = px(p.x, p.z), y = py(p.x, p.z);
      const off = y < 16;
      x = THREE.MathUtils.clamp(x, 10, PANEL_X - 10); y = THREE.MathUtils.clamp(y, 16, MAP_H - 6);
      g.fillStyle = '#ff3b2a'; g.strokeStyle = '#2a0805'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6, y - 9); g.arc(x, y - 11, 6.3, Math.PI * 0.9, Math.PI * 0.1); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#fff4e8'; g.beginPath(); g.arc(x, y - 11, 2.4, 0, Math.PI * 2); g.fill();
      if (off) { g.fillStyle = '#ff3b2a'; g.beginPath(); g.moveTo(x - 5, 5); g.lineTo(x + 5, 5); g.lineTo(x, 0); g.fill(); }
    }

    // The lorry: an arrow that swings with the cab before the map catches up.
    g.save();
    g.translate(AX, AY); g.rotate(-wrap(info.yaw - h));
    g.fillStyle = '#04161c'; g.beginPath(); g.arc(0, 0, 13, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#2f9bff'; g.strokeStyle = '#eaf6ff'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, -12); g.lineTo(9, 9); g.lineTo(0, 4); g.lineTo(-9, 9); g.closePath(); g.fill(); g.stroke();
    g.restore();
    g.restore();

    // Right-hand panel.
    g.fillStyle = '#02080a'; g.fillRect(PANEL_X, 0, W - PANEL_X, MAP_H);
    g.fillStyle = '#1f3a42'; g.fillRect(PANEL_X, 0, 2, MAP_H);
    const cx = (PANEL_X + W) / 2 + 1;
    // Signal: "GPS" and four bars.
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    g.fillStyle = '#9fb8bc'; g.font = `bold 15px ${FONT}`; g.fillText('GPS', PANEL_X + 9, 17);
    g.fillStyle = '#4ee06a';
    for (let i = 0; i < 4; i++) g.fillRect(PANEL_X + 48 + i * 8, 17 - (5 + i * 3.4), 5, 5 + i * 3.4);
    g.textAlign = 'center';
    let big, unit, eta = '';
    if (!dest) { big = ''; unit = ''; }
    else if (arrived) { big = ''; unit = ''; }
    else if (left >= 1000) { big = (left / 1000).toFixed(1); unit = 'km'; }
    else { big = String(Math.max(10, Math.round(left / 10) * 10)); unit = 'm'; }
    if (dest && !arrived) {
      g.fillStyle = '#ffffff'; g.font = `bold 40px ${FONT}`; g.fillText(big, cx, 62);
      g.fillStyle = '#cfe6ea'; g.font = `bold 19px ${FONT}`; g.fillText(unit, cx, 81);
      // The clock runs one minute every four seconds, so the ETA is in the game's minutes too.
      const mins = Math.round(info.mins + left / Math.max(info.speed, 9) / 4);
      eta = `${Math.floor(mins / 60) % 12 || 12}:${String(mins % 60).padStart(2, '0')}`;
      g.fillStyle = '#9fb8bc'; g.font = `bold 18px ${FONT}`; g.fillText('ETA ' + eta, cx, 102);
    } else {
      g.fillStyle = '#ffffff'; g.font = `bold 19px ${FONT}`;
      const lines = arrived ? ['You are', 'here'] : ['No more', 'stops'];
      g.fillText(lines[0], cx, 56); g.fillText(lines[1], cx, 80);
    }

    // Bottom strip: where to.
    g.fillStyle = '#0d2228'; g.fillRect(0, MAP_H, W, H - MAP_H);
    g.fillStyle = '#2f9bff'; g.fillRect(0, MAP_H, W, 2);
    const name = dest ? dest.name : 'Route 9';
    let size = 25;
    g.font = `bold ${size}px ${FONT}`;
    while (size > 12 && g.measureText(name).width > W - 34) g.font = `bold ${--size}px ${FONT}`;
    const tw = g.measureText(name).width, x0 = (W - tw - 18) / 2;
    if (dest) { g.fillStyle = '#ff3b2a'; g.beginPath(); g.arc(x0 + 5, MAP_H + 16, 5, 0, Math.PI * 2); g.fill(); g.beginPath(); g.moveTo(x0 + 0.5, MAP_H + 18); g.lineTo(x0 + 9.5, MAP_H + 18); g.lineTo(x0 + 5, MAP_H + 28); g.fill(); }
    g.fillStyle = '#f2fbfc'; g.textAlign = 'left'; g.fillText(name, x0 + 18, MAP_H + 27);

    // A glitch: the screen tears and flickers, as if the phone is losing its signal.
    if (info.glitch) {
      g.save();
      for (let i = 0; i < 9; i++) {
        const y = Math.random() * H, hgt = 2 + Math.random() * 10;
        g.globalAlpha = 0.25 + Math.random() * 0.5;
        g.fillStyle = Math.random() < 0.35 ? '#ff3b2a' : Math.random() < 0.5 ? '#eafcff' : '#000000';
        g.fillRect(0, y, W, hgt);
        g.drawImage(g.canvas, 0, y, W, hgt, (Math.random() - 0.5) * 30, y, W, hgt);   // tear a strip sideways
      }
      if (Math.random() < 0.3) { g.globalAlpha = 0.85; g.fillStyle = '#000000'; g.fillRect(0, 0, W, H); }   // the screen drops out
      g.restore();
    }

    this.text = !dest ? 'No more stops' : arrived ? `Arrived: ${dest.name}` : `${big} ${unit} to ${dest.name}`;
    this.shown = { left: dest ? left : null, eta, name, arrived: !!arrived, scale: k };
    this.tex.needsUpdate = true;
  }

  // An incoming call that nobody can be making.
  drawCall(call) {
    const g = this.ctx;
    g.fillStyle = '#05080a'; g.fillRect(0, 0, W, H);
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const cx = W / 2, open = call.state === 'open';
    g.fillStyle = '#9fb8bc'; g.font = `bold 16px ${FONT}`;
    g.fillText(open ? 'Connected' : 'Incoming call', cx, 34);
    g.fillStyle = '#ffffff'; g.font = `bold 26px ${FONT}`;
    const who = call.who ?? ['CALDER', 'PAYPHONE'];
    g.fillText(who[0], cx, 78); g.fillText(who[1], cx, 106);
    g.fillStyle = '#9fb8bc'; g.font = `bold 15px ${FONT}`;
    g.fillText(open ? `0:${String(Math.floor(call.t)).padStart(2, '0')}` : call.sub ?? 'Route 9', cx, 130);
    if (!open) {
      // The answer and decline buttons, pulsing; neither is pressed.
      const pulse = 1 + 0.15 * Math.sin(call.t * 9);
      for (const [x, col] of [[cx - 52, '#2fbf4a'], [cx + 52, '#e0362a']]) { g.fillStyle = col; g.beginPath(); g.arc(x, H - 42, 17 * pulse, 0, Math.PI * 2); g.fill(); }
    }
    this.text = `${open ? 'Connected' : 'Incoming call'}: ${who.join(' ')}`;
    this.tex.needsUpdate = true;
  }
}

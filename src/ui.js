// Things held up to the screen: a note to read, a keypad to type a code into. While one is
// open the player stands still; the keyboard goes to it (see the keydown handler in main.js).
//   ui.read({ title, html, onClose })              a sheet of paper; E / Esc / click puts it away
//   ui.keypad({ title, length, hint, onEnter })    digits 0-9, Backspace, Enter; onEnter(code) returns
//                                                  true if it was right (the pad closes), false if not
const el = (tag, css, parent) => { const e = document.createElement(tag); e.style.cssText = css; parent?.appendChild(e); return e; };

export class UI {
  constructor() {
    const root = (this.root = el('div', 'position:fixed;inset:0;display:none;align-items:center;justify-content:center;z-index:30;pointer-events:none;', document.body));
    this.sheet = el('div', 'min-width:min(420px,80vw);max-width:min(560px,86vw);max-height:80vh;overflow:hidden;background:#d9d2bc;color:#1d1a15;font-family:"VT323",monospace;font-size:clamp(20px,2.3vw,29px);line-height:1.25;box-shadow:0 0 0 4px #1d1a15,0 18px 60px #000c;transform:rotate(-0.6deg);', root);
    this.head = el('header', 'background:#2a2a26;color:#e8e2d0;padding:10px 18px;font-family:"Press Start 2P",monospace;font-size:clamp(8px,0.95vw,12px);', this.sheet);
    this.body = el('div', 'padding:16px 24px 6px;white-space:pre-wrap;', this.sheet);
    this.foot = el('p', 'margin:6px 24px 14px;font-size:0.7em;opacity:0.7;', this.sheet);
    this.mode = null;
  }
  get open() { return !!this.mode; }
  show(title, dark = false) {
    this.head.textContent = title;
    this.sheet.style.background = dark ? '#15181a' : '#d9d2bc';
    this.sheet.style.color = dark ? '#b9e6c8' : '#1d1a15';
    this.root.style.display = 'flex';
  }
  close() {
    if (!this.mode) return;
    const done = this.onClose;
    this.mode = null; this.onClose = null; this.onEnter = null;
    this.root.style.display = 'none';
    done?.();
  }
  read({ title = 'NOTE', html, onClose }) {
    this.mode = 'read'; this.onClose = onClose;
    this.show(title);
    this.body.innerHTML = html;
    this.foot.textContent = 'E / click to put it back';
  }
  keypad({ title = 'KEYPAD', length = 4, hint = '', onEnter, onClose }) {
    this.mode = 'keypad'; this.onClose = onClose; this.onEnter = onEnter;
    this.code = ''; this.length = length; this.hintText = hint; this.wrongT = 0; this.wrong = false;
    this.show(title, true);
    this.foot.textContent = 'Type the digits · Enter · Backspace · Esc to step back';
    this.draw();
  }
  draw() {
    const cells = Array.from({ length: this.length }, (_, i) => `<span style="display:inline-block;width:1.5em;margin:0 4px;padding:6px 0;text-align:center;font-size:1.6em;background:#0a0c0c;box-shadow:inset 0 0 0 2px #2f4a3a;">${this.code[i] ?? '&nbsp;'}</span>`).join('');
    this.body.innerHTML = `<div style="text-align:center;margin:6px 0 10px;">${cells}</div><div style="text-align:center;font-size:0.8em;opacity:0.8;min-height:1.4em;color:${this.wrong ? '#e07a6a' : 'inherit'}">${this.wrong ? 'WRONG CODE' : this.hintText}</div>`;
  }
  // A key pressed while something is open.
  key(e) {
    if (e.repeat) return;
    if (this.mode === 'read') { if (['KeyE', 'Escape', 'Enter', 'Space'].includes(e.code)) this.close(); return; }
    if (this.mode !== 'keypad') return;
    const d = /^(?:Digit|Numpad)(\d)$/.exec(e.code);
    if (d && this.code.length < this.length) { this.code += d[1]; this.wrong = false; this.onKey?.(); }
    else if (e.code === 'Backspace') { this.code = this.code.slice(0, -1); this.wrong = false; }
    else if (e.code === 'Escape') { this.close(); return; }
    else if ((e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyE') && this.code.length === this.length) {
      if (this.onEnter?.(this.code)) { this.close(); return; }
      this.wrong = true; this.code = '';
    }
    this.draw();
  }
  // A click: puts a note away.
  click() { if (this.mode === 'read') this.close(); }
}

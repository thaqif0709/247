// Night 1 script: dispatcher lines, radio news, the mirror figure and the 2:47 clock glitch.
// Each beat fires once, when its condition first becomes true.

export const BEATS = [
  {
    id: 'intro', when: (g) => g.time > 3,
    say: [['MARGE', "Evening, hon. Route 9 tonight. Twelve drops on the manifest. Roads are slick, so take it slow."]],
  },
  {
    id: 'coffee', when: (g) => g.dist > 700,
    say: [['MARGE', "Coffee machine's broke again. There's a thermos on the dash. Three cups, so make 'em last."]],
    hint: 'C  drink coffee when you get drowsy',
  },
  {
    id: 'radio-hint', when: (g) => g.dist > 1700,
    say: [['MARGE', "Quiet out there tonight. Put the radio on if you get sleepy."]],
    hint: 'R  radio',
  },
  {
    id: 'news', when: (g) => g.radio && !g.radioStatic && g.dist > 1900 && g.dist < 6000,
    say: [
      ['RADIO', '...and it is one year tonight since the deaths on Route 9.'],
      ['RADIO', 'Police believe the young woman survived the initial collision, and may have lived if help had arrived sooner.'],
      ['RADIO', 'The driver was found the next morning, in the river below Kessler Bridge...'],
    ],
    after: (g) => g.staticBurst(),
  },
  {
    id: 'glitch', when: (g) => g.dist > 3600,
    run: (g) => g.clockGlitch(4),
  },
  {
    id: 'good-time', when: (g) => g.km >= 113.05,
    say: [['MARGE', "You're making good time, hon. First drop's just past kilometre one-sixteen."]],
  },
  {
    id: 'drop1-near', when: (g) => g.km >= 115.85 && g.km < 116.15 && g.dropsDone === 0,
    say: [['MARGE', "That's Lim's store coming up on your left, hon. He'll be long asleep. Parcel goes through the slot by the shutter."]],
    hint: "Drop 1/12 \u00b7 Lim's Sundry Store \u00b7 pull in on the left",
  },
  {
    id: 'drop1-missed', when: (g) => g.km >= 116.42 && g.dropsDone === 0 && !g.onFoot,
    say: [['MARGE', "Hon, you went right past Lim's. Can't turn a lorry round out there. Never mind, I'll mark it for tomorrow."]],
    hint: 'Drop 1 missed. More stops come in a later build. Keep driving as long as you like.',
  },
];

export const CRASH_LINES = [
  "You okay, hon? Sounded like you drifted off there.",
  "Hon? ...You there? Line went dead for a second.",
  "You keep going quiet on me, Ray.",
];

export class Subtitles {
  constructor(whoEl, lineEl, hintEl) {
    this.whoEl = whoEl; this.lineEl = lineEl; this.hintEl = hintEl;
    this.queue = []; this.current = null; this.hintT = 0;
  }
  say(who, text) { this.queue.push({ who, text }); }
  hint(text, seconds = 7) { this.hintEl.textContent = text; this.hintEl.style.opacity = 1; this.hintT = seconds; }
  get speaking() { return !!this.current; }

  // onStart(line, seconds) is called as each line begins, so audio can play.
  update(dt, onStart) {
    if (this.hintT > 0) { this.hintT -= dt; if (this.hintT <= 0) this.hintEl.style.opacity = 0; }
    if (!this.current && this.queue.length) {
      const c = this.queue.shift();
      c.duration = 1.2 + c.text.length * 0.055;
      c.t = 0;
      this.current = c;
      this.whoEl.textContent = c.who ? c.who + ': ' : '';
      this.whoEl.dataset.who = c.who;
      onStart?.(c, c.duration - 0.8);
    }
    if (this.current) {
      const c = this.current;
      c.t += dt;
      const shown = Math.min(c.text.length, Math.floor(c.t * 45)); // typewriter
      this.lineEl.textContent = c.text.slice(0, shown);
      if (c.t > c.duration + 1.2) { this.current = null; this.whoEl.textContent = ''; this.lineEl.textContent = ''; }
    }
  }
}

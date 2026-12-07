// Night 1 script: dispatcher lines, radio news, the mirror figure and the 2:47 clock glitch.
// Each beat fires once, when its condition first becomes true.

export const BEATS = [
  {
    id: 'intro', when: (g) => g.time > 3,
    say: [['MARGE', "Evening, hon. Route 9 tonight. Just the one delivery on the manifest. Roads are slick, so take it slow."]],
  },
  {
    id: 'coffee', when: (g) => g.dist > 250,
    say: [['MARGE', "Coffee machine's broke again. There's a thermos on the dash. Three cups, so make 'em last."]],
    hint: 'C  drink coffee when you get drowsy',
  },
  {
    id: 'radio-hint', when: (g) => g.dist > 650,
    say: [['MARGE', "Quiet out there tonight. Put the radio on if you get sleepy."]],
    hint: 'R  radio',
  },
  {
    id: 'news', when: (g) => g.radio && !g.radioStatic && g.dist > 750 && g.dist < 2600,
    say: [
      ['RADIO', '...and it is one year tonight since the deaths on Route 9.'],
      ['RADIO', 'Police believe the young woman survived the initial collision, and may have lived if help had arrived sooner.'],
      ['RADIO', 'The driver was found the next morning, in the river below Kessler Bridge...'],
    ],
    after: (g) => g.staticBurst(),
  },
  {
    // Someone standing on the verge ahead, in the headlights. Gone before you reach them.
    id: 'verge-figure', when: (g) => g.dist > 1050,
    run: (g) => g.vergeFigure(),
  },
  {
    id: 'glitch', when: (g) => g.dist > 1750,
    run: (g) => g.clockGlitch(4),
  },
  {
    // The radio comes alive on its own, whether it is switched on or not. A woman's voice, no name.
    id: 'radio-voice', when: (g) => g.dist > 2050,
    run: (g) => g.staticBurst(),
    say: [['???', '...hello? ...is anyone on Route 9 tonight?'], ['???', "...it's so cold out here."]],
    after: (g) => g.staticBurst(),
  },
  {
    id: 'good-time', when: (g) => g.dist > 2350,
    say: [['MARGE', "Hon? Lost you there for a second. Your drop's just past kilometre one-eleven."]],
  },
  {
    // The phone decides you have already arrived somewhere else.
    id: 'gps-glitch', when: (g) => g.dist > 2650,
    run: (g) => g.gpsGlitch(3.5),
  },
  {
    id: 'drop1-near', when: (g) => g.km >= 111.05 && g.km < 111.35 && g.dropsDone === 0,
    say: [['MARGE', "That's Lim's store coming up on your left, hon. He'll be long asleep. Parcel goes through the slot by the shutter."]],
    hint: "Night 1 delivery \u00b7 Lim's Sundry Store \u00b7 on the left",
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

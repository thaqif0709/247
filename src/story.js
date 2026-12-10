// Night 1 script: dispatcher lines, radio news, the 2:47 clock glitch, what happens between the
// drops, and the drive back to the yard.
// Each beat fires once, when its condition first becomes true.

// Ray, out loud: a tired man talking to Marge, to himself, to whatever is out there. Each line is
// said at most once a night. Replies sit in the beats below; reactions are fired by what happens
// (g.ray(key) in main.js and the places).
export const RAY = {
  intro: "Evenin', Marge. Yeah, I'll take it slow.",
  clock: "...Two forty-seven?",
  verge1: "...What the hell was that?",
  verge2: "No. ...Not again.",
  mirror: "Jesus!",
  limTurn: "...Hello? ...Somebody there?",
  radioOn: "...I didn't leave that on.",
  latched: "It's latched, Marge. I checked it twice.",
  radioOff: "...That radio's off. That radio is off.",
  ashbyScare: "Nope. Nope, nope, nope.",
  ashbyWindow: "...Who are you?",
  harrow: "Harrow Lane? I'm nowhere near Harrow Lane.",
  leg3: "Who is this? ...Who's on this channel?",
  phoneRings: "...That phone's still hooked up?",
  phoneHello: "Hello? ...Who's this?",
  dashCall: "...How'd you get this number?",
  board: "...I only loaded three.",
  manifest: "...I never went there. I never went there.",
  crash: "Yeah. ...Yeah, I'm here.",
};

export const BEATS = [
  // ---- The depot to Lim's (KM 108 to 110.2: about a minute and a half) ----
  {
    id: 'intro', when: (g) => g.time > 3,
    say: [['MARGE', "Well, evenin', hon. Route 9 tonight. You've got three drops on the manifest, all on the left. Roads are slick as anything, so you take it slow, alright?"], ['RAY', RAY.intro]],
  },
  {
    id: 'coffee', when: (g) => g.dist > 280,
    say: [['MARGE', "Oh, and the coffee machine's broke again, can you believe it? There's a thermos on the dash. Three cups, so make 'em last, sugar."]],
    hint: 'C  drink coffee when you get drowsy',
  },
  {
    id: 'radio-hint', when: (g) => g.dist > 560,
    say: [['MARGE', "Sure is quiet out there tonight. You put the radio on if you get sleepy, hon."]],
    hint: 'R  radio',
  },
  {
    id: 'news', when: (g) => g.radio && !g.radioStatic && g.dist > 700 && g.dist < 1150 && g.dropsDone === 0,
    say: [
      ['RADIO', '...and it is one year tonight since the deaths on Route 9.'],
      ['RADIO', 'Police believe the young woman survived the initial collision, and may have lived if help had arrived sooner.'],
      ['RADIO', 'The driver was found the next morning, in the river below Kessler Bridge...'],
    ],
    after: (g) => g.staticBurst(),
  },
  {
    // Someone standing on the verge ahead, in the headlights. Gone before you reach them.
    id: 'verge-figure', when: (g) => g.dist > 880 && g.dropsDone === 0 && !g.auto,
    run: (g) => g.vergeFigure(),
  },
  // (June in the mirror: the first mirror check after KM 109.15; see updateJune in main.js.)
  {
    id: 'glitch', when: (g) => g.dist > 1380 && g.dropsDone === 0 && !g.auto,
    run: (g) => g.clockGlitch(4),
    say: [['RAY', RAY.clock]],
  },
  {
    id: 'drop1-near', when: (g) => g.km >= 109.78 && g.km < 110.15 && g.dropsDone === 0,
    say: [['MARGE', "That's Lim's store comin' up on your left, hon. He'll be long asleep by now. Parcel goes through the slot by the shutter."]],
    hint: "Night 1 · drop 1 of 3 · Lim's Sundry Store · on the left",
  },

  // ---- Lim's to Ashby House (KM 110.2 to 111.7: about a minute) ----
  {
    // Three slow knocks from inside the box, where the parcels are. Marge has seen something
    // on her board too.
    id: 'leg2-knock', when: (g) => g.dropsDone === 1 && g.km >= 110.6 && g.km < 110.85 && !g.auto,
    run: (g) => { g.creep('knock'); g.dread = Math.max(g.dread, 0.6); },
    say: [['MARGE', "Ray? I've got a door light on your box. On, then off. You did latch it at Lim's, didn't you?"], ['RAY', RAY.latched]],
  },
  {
    // The radio comes alive on its own, whether it is switched on or not. A woman's voice, no name.
    id: 'radio-voice', when: (g) => g.dropsDone === 1 && g.km >= 110.88 && g.km < 111.1 && !g.auto,
    run: (g) => g.staticBurst(),
    say: [['???', '...hello? ...is anyone on Route 9 tonight?'], ['???', "...it's so cold out here."], ['RAY', RAY.radioOff]],
    after: (g) => g.staticBurst(),
  },
  {
    id: 'drop2-near', when: (g) => g.dropsDone === 1 && g.km >= 111.18 && g.km < 111.65,
    say: [['MARGE', "Hon? Lost you there for a second. Next one's a house set back off the road. The Ashby place. Path's a little overgrown, and nobody's answered that door in years, so just leave it on the porch."]],
    hint: 'Night 1 · drop 2 of 3 · Ashby House · on the left, behind the long grass',
  },

  // ---- Ashby House to the petrol station (KM 111.7 to 113.2) ----
  {
    // She is on the verge again.
    id: 'leg3-figure', when: (g) => g.dropsDone === 2 && g.km >= 112.08 && g.km < 112.3 && !g.auto,
    run: (g) => g.vergeFigure(),
  },
  {
    // The phone decides you have already arrived somewhere else.
    id: 'gps-glitch', when: (g) => g.dropsDone === 2 && g.km >= 112.38 && g.km < 112.6 && !g.auto,
    run: (g) => g.gpsGlitch(3.5),
    say: [['RAY', RAY.harrow]],
  },
  {
    // And the radio again, with the clock stopped at 2:47.
    id: 'leg3-voice', when: (g) => g.dropsDone === 2 && g.km >= 112.56 && g.km < 112.72 && !g.auto,
    run: (g) => { g.staticBurst(); g.clockGlitch(2.5); },
    say: [['???', '...please. ...I can see your lights.'], ['RAY', RAY.leg3]],
    after: (g) => g.staticBurst(),
  },
  {
    id: 'drop3-near', when: (g) => g.dropsDone === 2 && g.km >= 112.74 && g.km < 113.15,
    say: [['MARGE', "Last one, hon. Old Calder petrol station on your left. Been shut since before my time. Drop box is by the kiosk door, and then you're all done."]],
    hint: 'Night 1 · drop 3 of 3 · Calder Petrol Station · on the left',
  },

  // ---- Calder to the north yard (KM 113.2 to 114.6): the quiet drive home ----
  {
    // He never answered the payphone. So it rings him.
    id: 'phone-follows', when: (g) => g.dropsDone === 3 && g.calderUnanswered && g.km >= 113.42 && !g.auto,
    run: (g) => g.phoneCall(),
  },
  {
    id: 'home-1', when: (g) => g.dropsDone === 3 && g.km >= 113.7 && !g.call && !g.auto,
    say: [['MARGE', "That's the night, hon. Nice and easy now. The north yard's about a kilometre up, you can't miss the lights."]],
  },
  {
    id: 'home-2', when: (g) => g.dropsDone === 3 && g.km >= 114.05 && !g.call && !g.auto,
    say: [['MARGE', "Funny thing. Board says you've still got one more on, but I've only got three on my sheet. ...Don't you worry about it, hon."], ['RAY', RAY.board]],
    hint: 'Halloway Freight, north yard · on the left',
  },
];

export const CRASH_LINES = [
  "You okay, hon? Sounded like you drifted off on me there.",
  "Hon? ...You there? Line went dead for a second.",
  "You keep goin' quiet on me, Ray. Talk to me.",
];

export class Subtitles {
  constructor(whoEl, lineEl, hintEl) {
    this.whoEl = whoEl; this.lineEl = lineEl; this.hintEl = hintEl;
    this.queue = []; this.current = null; this.hintT = 0;
  }
  say(who, text) { this.queue.push({ who, text }); }
  hint(text, seconds = 7) { this.hintEl.textContent = text; this.hintEl.style.opacity = 1; this.hintT = seconds; }
  get speaking() { return !!this.current; }

  // onStart(line, seconds) is called as each line begins, so audio can play. If it returns the
  // length of a recorded line, the subtitle stays up for that long.
  update(dt, onStart) {
    if (this.hintT > 0) { this.hintT -= dt; if (this.hintT <= 0) this.hintEl.style.opacity = 0; }
    if (!this.current && this.queue.length) {
      const c = this.queue.shift();
      c.duration = 1.2 + c.text.length * 0.055;
      c.t = 0;
      this.current = c;
      this.whoEl.textContent = c.who ? c.who + ': ' : '';
      this.whoEl.dataset.who = c.who;
      const real = onStart?.(c, c.duration - 0.8);
      if (real) c.duration = Math.max(1, real - 0.6);   // a recorded line: stay up as long as it lasts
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

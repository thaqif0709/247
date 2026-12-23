// Sound: a synthesised bed (engine, rain, radio, drone) plus recorded clips. The clips are
// CC0 recordings from Freesound (see audio/CREDITS.md) and voice lines made with Chatterbox.
// Every sound that uses a clip falls back to its synthesised version until the clip has loaded.

const SFX = ['knock', 'thud', 'scrape', 'creak', 'sting', 'vanish', 'doorcreak', 'slam', 'breath', 'wail',
  'heartbeat', 'phone', 'static', 'grass', 'footsteps_wood', 'gravel'];
// Where single footfalls start in the longer foley clips: [offset, length] in seconds.
import SLICES from '../audio/sfx/slices.js';

// A made-up room: decaying stereo noise, for the far-off and the empty-building sounds.
function impulse(ctx, seconds = 2.8) {
  const b = ctx.createBuffer(2, ctx.sampleRate * seconds, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
  }
  return b;
}

function noiseBuffer(ctx, seconds = 3) {
  const b = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}

export class Audio {
  constructor() { this.ready = false; this.volume = 0.8; this.buf = {}; this.vo = {}; }

  // Overall volume, 0..1, from the settings slider. Squared so the slider feels even to the ear.
  setVolume(v) {
    this.volume = Math.min(1, Math.max(0, v));
    if (this.out) this.out.gain.setTargetAtTime(this.volume * this.volume, this.ctx.currentTime, 0.03);
  }

  start() {
    if (this.ready) { this.ctx.resume(); return; }
    const ctx = (this.ctx = new (window.AudioContext || window.webkitAudioContext)());
    this.noise = noiseBuffer(ctx);

    // Master chain: a low-pass "muffle" used for microsleeps and blackouts.
    this.muffle = ctx.createBiquadFilter();
    this.muffle.type = 'lowpass'; this.muffle.frequency.value = 18000;
    this.master = ctx.createGain(); this.master.gain.value = 0.9;
    this.out = ctx.createGain(); this.out.gain.value = this.volume * this.volume;
    // A limiter at the very end: the loudest scares hit hard without breaking up into clipping.
    this.limit = ctx.createDynamicsCompressor();
    this.limit.threshold.value = -2; this.limit.knee.value = 0; this.limit.ratio.value = 20;
    this.limit.attack.value = 0.002; this.limit.release.value = 0.2;
    this.muffle.connect(this.master).connect(this.out).connect(this.limit).connect(ctx.destination);
    this.verbIn = ctx.createGain();
    const verb = ctx.createConvolver(); verb.buffer = impulse(ctx);
    this.verbIn.connect(verb).connect(this.muffle);

    const src = () => { const s = ctx.createBufferSource(); s.buffer = this.noise; s.loop = true; s.start(0, Math.random() * 2); return s; };
    const filt = (type, f, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
    const gain = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };

    // Diesel engine: two low saws plus rumble.
    this.engineGain = gain(0.0);
    const engineLp = filt('lowpass', 260, 1.5);
    this.osc1 = ctx.createOscillator(); this.osc1.type = 'sawtooth';
    this.osc2 = ctx.createOscillator(); this.osc2.type = 'sawtooth';
    this.osc1.connect(engineLp); this.osc2.connect(engineLp);
    this.osc1.start(); this.osc2.start();
    engineLp.connect(this.engineGain).connect(this.muffle);
    this.rumbleGain = gain(0);
    src().connect(filt('lowpass', 110)).connect(this.rumbleGain).connect(this.muffle);

    // Tyres on wet road.
    this.roadGain = gain(0);
    src().connect(filt('bandpass', 700, 0.6)).connect(this.roadGain).connect(this.muffle);
    // Gravel when off the edge of the road.
    this.gravelGain = gain(0);
    src().connect(filt('bandpass', 220, 1.2)).connect(this.gravelGain).connect(this.muffle);

    // Rain on the roof and glass; louder with the window open.
    this.rainGain = gain(0);
    src().connect(filt('highpass', 1400)).connect(filt('lowpass', 8000)).connect(this.rainGain).connect(this.muffle);
    this.windGain = gain(0);
    src().connect(filt('bandpass', 380, 0.4)).connect(this.windGain).connect(this.muffle);

    // Ambient drone: two detuned low sines and a fifth, swelling with fatigue.
    this.droneGain = gain(0);
    for (const f of [55, 55.6, 82.4]) {
      const o = ctx.createOscillator(); o.frequency.value = f; o.connect(this.droneGain); o.start();
    }
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
    const lfoAmt = gain(0.015); lfo.connect(lfoAmt).connect(this.droneGain.gain); lfo.start();
    this.droneGain.connect(this.muffle);

    // Radio: static and a faint, distant song (an AM-band chord loop).
    this.radioGain = gain(0);
    const am = filt('bandpass', 1200, 0.9);
    this.staticGain = gain(0.5);
    this.staticSynth = gain(1);
    src().connect(filt('bandpass', 2500, 0.8)).connect(this.staticSynth).connect(this.staticGain).connect(this.radioGain);
    this.music = gain(0.0);
    this.chordOscs = [0, 1, 2].map(() => { const o = ctx.createOscillator(); o.type = 'triangle'; o.connect(this.music); o.start(); return o; });
    this.music.connect(am).connect(this.radioGain);
    this.radioGain.connect(this.muffle);
    this.chordIndex = 0; this.chordTimer = 0;

    // Mains hum of a failing fluorescent tube (heard on foot, near one).
    this.buzzGain = gain(0);
    const hum = ctx.createOscillator(); hum.type = 'sawtooth'; hum.frequency.value = 100;
    hum.connect(filt('bandpass', 1900, 1.2)).connect(this.buzzGain);
    src().connect(filt('bandpass', 5200, 3)).connect(gain(0.25)).connect(this.buzzGain);
    hum.start();
    this.buzzGain.connect(this.muffle);

    this.ready = true;
    this.load();
  }

  // Fetch and decode the clips and the voice lines in the background.
  async load() {
    const get = async (url) => this.ctx.decodeAudioData(await (await fetch(url)).arrayBuffer());
    await Promise.all(SFX.map(async (k) => { try { this.buf[k] = await get(`audio/sfx/${k}.mp3`); } catch (e) { console.warn('sfx', k, e); } }));
    // A recorded shortwave hiss takes over from the synthesised static.
    if (this.buf.static) {
      const s = this.ctx.createBufferSource(); s.buffer = this.buf.static; s.loop = true;
      const g = this.ctx.createGain(); g.gain.value = 1.6;
      s.connect(g).connect(this.staticGain); s.start();
      this.staticSynth.gain.value = 0.25;
    }
    try {
      this.lines = await (await fetch('audio/vo/lines.json')).json();
      await Promise.all(Object.values(this.lines).map(async (l) => { try { this.vo[l.id] = await get(`audio/vo/${l.id}.mp3`); } catch (e) { console.warn('vo', l.id, e); } }));
    } catch (e) { console.warn('voice lines', e); }
  }

  // Play a clip. Returns false (and plays nothing) if it is not loaded, so callers can fall back.
  play(name, { vol = 1, pan = 0, rate = 1, when = 0, offset = 0, dur, lp, hp, verb = 0, buffer } = {}) {
    const b = buffer ?? this.buf[name];
    if (!this.ready || !b) return false;
    const ctx = this.ctx, t = ctx.currentTime + when;
    const s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = rate;
    let n = s;
    if (lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; n = n.connect(f); }
    if (hp) { const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp; n = n.connect(f); }
    const g = ctx.createGain(); g.gain.value = vol; n.connect(g);
    if (dur) { g.gain.setValueAtTime(vol, t + Math.max(0, dur / rate - 0.04)); g.gain.linearRampToValueAtTime(0, t + dur / rate); }
    g.connect(this._out(pan));
    if (verb) { const v = ctx.createGain(); v.gain.value = verb; g.connect(v).connect(this.verbIn); }
    s.start(t, offset, dur ? dur + 0.01 : undefined);
    return b.duration / rate;
  }
  // One footfall (or one push through the grass) cut from a longer foley clip.
  slice(name, o = {}) {
    const sl = SLICES[name];
    if (!sl?.length) return false;
    const [offset, dur] = sl[(Math.random() * sl.length) | 0];
    return this.play(name, { ...o, offset, dur });
  }

  // A voice line, by the exact subtitle text. Returns its length in seconds, or 0 if there is none.
  speak(text, opts = {}) {
    const l = this.lines?.[text];
    const b = l && this.vo[l.id];
    return b ? this.play(null, { buffer: b, vol: 1, ...opts }) || 0 : 0;
  }
  // A whispered line, picked at random, close to one ear.
  whisper(pan = 0.9) {
    const ids = Object.values(this.lines ?? {}).filter((l) => l.who === 'WHISPER' && this.vo[l.id]);
    if (!ids.length) return false;
    let l; do l = ids[(Math.random() * ids.length) | 0]; while (ids.length > 1 && l.id === this.lastWhisper);
    this.lastWhisper = l.id;
    return this.play(null, { buffer: this.vo[l.id], vol: 1.5, pan, verb: 0.12 });
  }

  suspend() { if (this.ready) this.ctx.suspend(); }

  set(param, value, t = 0.1) { param.setTargetAtTime(value, this.ctx.currentTime, t); }

  // Called every frame.
  update(dt, s) {
    if (!this.ready) return;
    const sp = s.speed / 28;
    const rpm = 38 + sp * 40 + s.throttle * 10;
    this.set(this.osc1.frequency, rpm);
    this.set(this.osc2.frequency, rpm * 1.502);
    // On foot the cab is somewhere behind you: its sounds fall away with distance (s.outside
    // is how far, in metres) and the rain is all around.
    const out = s.outside ?? -1, far = out < 0 ? 1 : 1 / (1 + (out * out) / 30);
    this.set(this.engineGain.gain, (0.07 + s.throttle * 0.05) * (out < 0 ? 1 : 0.25 + 0.75 * far));
    this.set(this.rumbleGain.gain, (0.25 + sp * 0.2) * (out < 0 ? 1 : 0.15 + 0.85 * far));
    this.set(this.roadGain.gain, sp * 0.06);
    this.set(this.gravelGain.gain, s.offRoad ? 0.35 * Math.min(1, sp * 2) : 0, 0.05);
    // An open door lets the night in: the rain comes up as it swings (s.doorOpen, 0..1).
    const door = s.doorOpen ?? 0, inRain = s.window ? 0.16 : 0.055;
    // How hard it is raining tonight (s.rain), and how far indoors he is (s.indoor, 0..1): under
    // a roof the rain is a dull drumming overhead.
    const wet = Math.min(1.3, s.rain ?? 1), roof = 1 - 0.8 * (s.indoor ?? 0);
    this.set(this.rainGain.gain, (out >= 0 ? 0.2 : inRain + (0.18 - inRain) * door) * wet * roof, 0.07);
    this.set(this.windGain.gain, (out >= 0 ? 0.035 : Math.max(s.window ? 0.05 + sp * 0.18 : 0, 0.035 * door)) * (0.4 + 0.6 * Math.min(1, wet)) * roof, 0.07);
    this.set(this.droneGain.gain, 0.02 + s.fatigue * 0.07 + s.dread * 0.1, 0.8);
    // A radio that came on by itself (s.radioStatic) is all static, no song.
    this.set(this.radioGain.gain, s.radio ? (s.radioStatic ? 0.13 : 0.09) * (out < 0 ? 1 : 1 / (1 + (out * out) / 6)) : 0, 0.05);
    this.set(this.staticGain.gain, s.radioStatic ? 1 : 0.5, 0.05);
    this.set(this.music.gain, s.radio && !s.voice && !s.radioStatic ? 0.08 : 0.0, 0.3);
    this.set(this.buzzGain.gain, (s.buzz ?? 0) * 0.05, 0.02);
    this.set(this.muffle.frequency, s.muffled ? 350 : 18000, 0.15);

    // Slow chord loop for the radio song (G, D, Em, C).
    this.chordTimer -= dt;
    if (this.chordTimer <= 0) {
      this.chordTimer = 3.2;
      const chords = [[196, 247, 294], [147, 185, 220], [165, 196, 247], [131, 165, 196]];
      const c = chords[this.chordIndex++ % chords.length];
      const wobble = 1 + (s.dread * (Math.random() - 0.5) * 0.06); // songs bend out of tune later
      c.forEach((f, i) => this.set(this.chordOscs[i].frequency, f * wobble, 0.05));
    }
  }

  // pan: -1 hard left .. 1 hard right (0, the default, is centred).
  _out(pan) {
    if (!pan) return this.muffle;
    const p = this.ctx.createStereoPanner(); p.pan.value = pan; p.connect(this.muffle); return p;
  }

  burst({ freq = 400, type = 'lowpass', q = 1, dur = 0.2, vol = 0.5, attack = 0.005, when = 0, pan = 0 }) {
    const ctx = this.ctx, t = ctx.currentTime + when;
    const s = ctx.createBufferSource(); s.buffer = this.noise;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this._out(pan));
    s.loop = true; s.start(t, Math.random() * 2); s.stop(t + dur + 0.05);
  }

  tone({ freq = 200, to = freq, dur = 0.3, vol = 0.2, type = 'sine', when = 0, pan = 0, attack = 0 }) {
    const ctx = this.ctx, t = ctx.currentTime + when;
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain();
    if (attack) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); }
    else g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this._out(pan));
    o.start(t); o.stop(t + dur + 0.05);
  }

  wiperThunk() {
    if (!this.ready) return;
    this.burst({ freq: 180, dur: 0.09, vol: 0.25 });
    this.tone({ freq: 900, to: 600, dur: 0.12, vol: 0.012, type: 'square' });
  }
  // A footstep on wet ground: a dull thud and a splash. `pitch` shifts it (another walker).
  step(vol = 0.3, pitch = 1, gravel = false) {
    if (!this.ready) return;
    if (gravel && this.slice('gravel', { vol: vol * 1.5, rate: pitch })) return;
    if (!gravel) this.slice('gravel', { vol: vol * 0.6, lp: 1200, rate: pitch * 0.85 });   // wet tarmac: grit under a boot
    this.burst({ freq: 190 * pitch, dur: 0.11, vol: vol * 0.9 });
    this.burst({ freq: (gravel ? 1700 : 2600) * pitch, type: 'bandpass', q: gravel ? 0.8 : 1.4, dur: gravel ? 0.2 : 0.14, vol: vol * (gravel ? 0.5 : 0.35), attack: 0.012, when: 0.015 });
  }
  door() {
    if (!this.ready) return;
    this.burst({ freq: 240, dur: 0.22, vol: 0.8 });
    this.tone({ freq: 110, to: 70, dur: 0.18, vol: 0.25 });
    this.burst({ freq: 2200, type: 'bandpass', q: 3, dur: 0.05, vol: 0.2, when: 0.02 });
  }
  // Cardboard: taking the parcel out, pushing it through the slot.
  rustle() { if (this.ready) { this.burst({ freq: 900, type: 'bandpass', q: 0.8, dur: 0.3, vol: 0.25, attack: 0.05 }); this.burst({ freq: 300, dur: 0.12, vol: 0.4, when: 0.22 }); } }
  // The handheld scanner.
  beep() {
    if (!this.ready) return;
    this.tone({ freq: 1760, dur: 0.09, vol: 0.06, type: 'square' });
    this.tone({ freq: 2349, dur: 0.16, vol: 0.06, type: 'square', when: 0.12 });
  }
  click() { if (this.ready) this.burst({ freq: 3000, type: 'highpass', dur: 0.04, vol: 0.25 }); }
  sip() { if (this.ready) { this.burst({ freq: 600, type: 'bandpass', q: 2, dur: 0.35, vol: 0.12, attack: 0.1 }); } }
  knock() {
    if (!this.ready) return;
    if (this.play('knock', { vol: 1, lp: 2200 })) { this.play('knock', { vol: 0.9, lp: 2000, rate: 0.95, when: 0.9 }); return; }
    [0, 0.32, 0.64].forEach((w) => { this.burst({ freq: 140, dur: 0.18, vol: 0.9, when: w }); this.tone({ freq: 90, to: 60, dur: 0.15, vol: 0.3, when: w }); });
  }
  crash() {
    if (!this.ready) return;
    this.burst({ freq: 1500, type: 'lowpass', dur: 1.4, vol: 1.0 });
    this.burst({ freq: 4000, type: 'highpass', dur: 0.6, vol: 0.4 });
    this.tone({ freq: 70, to: 30, dur: 1.2, vol: 0.6 });
  }
  // June in a mirror: a sour chord swells, a breath close by on the mirror's side, then the heart.
  sting(pan = 0) {
    if (!this.ready) return;
    if (this.play('sting', { vol: 1.5, verb: 0.3 })) {
      this.play('breath', { vol: 0.9, pan: pan * 0.8, when: 0.15, offset: 1.9, dur: 1.0 });   // the gasp, on the mirror's side
      this.heartbeat(4, 1.2, 0.6);
      return;
    }
    this.tone({ freq: 311, to: 293, dur: 2.5, vol: 0.1, type: 'sawtooth' });
    this.tone({ freq: 440, to: 415, dur: 2.5, vol: 0.08, type: 'sawtooth' });
    this.burst({ freq: 300, dur: 2.5, vol: 0.2, attack: 0.8 });
    this.burst({ freq: 1300, type: 'bandpass', q: 1.2, dur: 1.1, vol: 0.3, attack: 0.5, pan: pan * 0.8, when: 0.2 });   // a long breath out
    this.heartbeat(4, 1.2);
  }

  // The woman on the verge is gone: a crack of static, a drop in the gut, and the ears ringing.
  vanish() {
    if (!this.ready) return;
    if (this.play('vanish', { vol: 0.9, verb: 0.4 })) {
      this.tone({ freq: 62, to: 26, dur: 1.1, vol: 0.45 });
      this.tone({ freq: 3400, to: 3300, dur: 2.6, vol: 0.018, attack: 0.05 });
      this.heartbeat(5, 0.9, 0.8);
      return;
    }
    this.burst({ freq: 2600, type: 'highpass', dur: 0.28, vol: 0.55 });
    this.burst({ freq: 900, type: 'bandpass', q: 0.8, dur: 0.18, vol: 0.35 });
    this.tone({ freq: 62, to: 26, dur: 1.1, vol: 0.55 });
    this.tone({ freq: 3400, to: 3300, dur: 2.6, vol: 0.022, attack: 0.05 });
    this.heartbeat(5, 0.9, 0.5);
  }

  // Heartbeats: n lub-dubs, starting `gap` seconds apart and slowing as he calms down.
  heartbeat(n = 4, gap = 0.9, when = 0) {
    if (!this.ready) return;
    let t = when;
    for (let i = 0; i < n; i++) {
      const v = 0.5 * (1 - i / (n + 1));
      if (this.play('heartbeat', { vol: v * 1.1, lp: 500, when: t })) { t += gap + i * 0.12; continue; }
      this.tone({ freq: 58, to: 40, dur: 0.16, vol: v, when: t });
      this.burst({ freq: 90, dur: 0.1, vol: v * 0.6, when: t });
      this.tone({ freq: 50, to: 36, dur: 0.14, vol: v * 0.6, when: t + 0.22 });
      t += gap + i * 0.12;
    }
  }

  // The dash electrics stutter while the clock shows 2:47: mains hum and crackles.
  glitchBuzz(seconds) {
    if (!this.ready) return;
    this.tone({ freq: 100, to: 98, dur: seconds, vol: 0.1, type: 'square', attack: 0.05 });
    for (let t = 0; t < seconds; t += 0.05 + Math.random() * 0.35) this.burst({ freq: 3500, type: 'highpass', dur: 0.03, vol: 0.45 + Math.random() * 0.35, when: t });
  }

  // Things that happen on their own on a long empty drive. Called now and then by the game.
  creep(kind) {
    if (!this.ready) return;
    const side = Math.random() < 0.5 ? -1 : 1;
    if (kind === 'knock') {          // something knocking inside the box behind the cab
      if (this.play('knock', { lp: 900, vol: 1.6 })) { this.play('knock', { lp: 800, vol: 1.4, rate: 0.93, when: 1.3 }); [0, 1.3].forEach((w) => this.tone({ freq: 70, to: 50, dur: 0.16, vol: 0.5, when: w })); return; }
      [0, 0.7, 1.4].forEach((w) => { this.burst({ freq: 110, dur: 0.2, vol: 1, when: w }); this.tone({ freq: 70, to: 50, dur: 0.16, vol: 0.634, when: w }); });
    } else if (kind === 'roof') {    // a heavy thud on the cab roof, then something dragging across it
      if (this.play('thud', { lp: 1400, vol: 1 })) { this.tone({ freq: 80, to: 45, dur: 0.3, vol: 0.6 }); this.play('scrape', { lp: 2600, vol: 0.45, rate: 0.75, when: 0.4, pan: side * 0.5 }); return; }
      this.burst({ freq: 160, dur: 0.3, vol: 1 });
      this.tone({ freq: 80, to: 45, dur: 0.3, vol: 0.728 });
      this.burst({ freq: 520, type: 'bandpass', q: 2.5, dur: 1.4, vol: 0.7, attack: 0.5, when: 0.35, pan: side * 0.5 });
    } else if (kind === 'whisper') { // a whisper right at one ear
      if (this.whisper(side * 0.9)) return;
      let t = 0;
      for (let i = 0; i < 7 + Math.random() * 5; i++) {
        const syl = 0.06 + Math.random() * 0.12;
        this.burst({ freq: 2400 + Math.random() * 2200, type: 'bandpass', q: 2.5, dur: syl, vol: 1, attack: 0.02, when: t, pan: side * 0.9 });
        t += syl + (Math.random() < 0.2 ? 0.2 : 0.02);
      }
    } else if (kind === 'wail') {    // far off in the trees, a woman's voice, or the wind
      if (this.play('wail', { lp: 1300, vol: 0.45, rate: 0.85, pan: side * 0.7, verb: 1.2 })) return;
      this.tone({ freq: 880, to: 600, dur: 3.2, vol: 0.238, type: 'triangle', attack: 0.9, pan: side * 0.7 });
      this.tone({ freq: 884, to: 604, dur: 3.2, vol: 0.173, type: 'sine', attack: 1.1, pan: side * 0.7 });
    } else if (kind === 'creak') {   // the cab groans
      if (this.play('creak', { lp: 2500, vol: 0.8, rate: 0.7 })) { this.tone({ freq: 95, to: 72, dur: 1.3, vol: 0.25, type: 'sawtooth', attack: 0.3 }); return; }
      this.tone({ freq: 95, to: 72, dur: 1.3, vol: 0.432, type: 'sawtooth', attack: 0.3 });
      this.burst({ freq: 380, type: 'bandpass', q: 6, dur: 1.2, vol: 0.576, attack: 0.3 });
    }
  }
  // ---- Sounds of the places ----
  // Long grass against his legs and sleeves as he pushes through (or as something else does).
  grass(vol = 0.3, pan = 0, pitch = 1) {
    if (!this.ready) return;
    if (this.slice('grass', { vol: Math.min(1.5, vol * 2.2), pan, rate: pitch })) return;
    this.burst({ freq: 4200 * pitch, type: 'bandpass', q: 0.7, dur: 0.34, vol: vol * 0.55, attack: 0.09, pan });
    this.burst({ freq: 1100 * pitch, type: 'bandpass', q: 1.1, dur: 0.22, vol: vol * 0.3, attack: 0.05, when: 0.05, pan });
  }
  // A boot on old porch boards: hollow, and one of them gives.
  boards(vol = 0.3) {
    if (!this.ready) return;
    if (this.slice('footsteps_wood', { vol: vol * 2.4, rate: 0.9, verb: 0.15 })) {
      if (Math.random() < 0.35) this.play('creak', { vol: vol * 0.6, rate: 1.4, offset: 0.4, dur: 0.5 });
      return;
    }
    this.burst({ freq: 130, dur: 0.16, vol: vol * 1.2 });
    this.tone({ freq: 96, to: 70, dur: 0.14, vol: vol * 0.6 });
    if (Math.random() < 0.35) this.tone({ freq: 620 + Math.random() * 200, to: 540, dur: 0.18, vol: vol * 0.05, type: 'sawtooth', attack: 0.04, when: 0.04 });
  }
  // A door on a dry hinge, moving slowly.
  doorCreak(vol = 0.3, pan = 0, dur = 1.1) {
    if (!this.ready) return;
    if (this.play('doorcreak', { vol: vol * 1.4, pan, rate: Math.min(1.5, Math.max(0.6, 1.88 / dur)), verb: 0.35 })) return;
    const f = 300 + Math.random() * 120;
    this.tone({ freq: f, to: f * 1.5, dur, vol: vol * 0.1, type: 'sawtooth', attack: dur * 0.3, pan });
    this.tone({ freq: f * 2.02, to: f * 2.7, dur: dur * 0.8, vol: vol * 0.04, type: 'square', attack: dur * 0.3, pan, when: dur * 0.15 });
    this.burst({ freq: f * 3, type: 'bandpass', q: 9, dur, vol: vol * 0.5, attack: dur * 0.4, pan });
  }
  // The same door, shut hard, some way off.
  slam(vol = 0.8, pan = 0) {
    if (!this.ready) return;
    if (this.play('slam', { vol, pan, verb: 0.7 })) { this.tone({ freq: 84, to: 44, dur: 0.45, vol: vol * 0.4, pan }); return; }
    this.burst({ freq: 210, dur: 0.5, vol: vol * 1.2, pan });
    this.tone({ freq: 84, to: 44, dur: 0.45, vol: vol * 0.7, pan });
    this.burst({ freq: 1800, type: 'bandpass', q: 2, dur: 0.09, vol: vol * 0.5, pan });
    this.burst({ freq: 500, type: 'bandpass', q: 1, dur: 1.3, vol: vol * 0.12, attack: 0.1, when: 0.1, pan });   // it rings round the empty house
  }
  // A fist, or worse, on the inside of a shut wooden door: the boom of the panel and the rattle
  // of it in its frame.
  // The first blow on the shut door at Ashby: a slam from the other side, the frame cracking, a
  // stinger on top of it and the heart going.
  bangScare(vol = 1, pan = 0) {
    if (!this.ready) return;
    this.play('slam', { vol: vol * 1.4, pan, lp: 2600, rate: 0.85, verb: 0.5 });
    this.bang(vol * 1.3, pan);
    this.tone({ freq: 48, to: 26, dur: 0.7, vol: vol * 0.9, pan });                      // the boom in the chest
    this.burst({ freq: 3200, type: 'bandpass', q: 1.5, dur: 0.35, vol: vol * 0.35, when: 0.01, pan });   // wood splitting
    this.play('sting', { vol: 1.3, verb: 0.3, when: 0.02 });
    this.heartbeat(7, 0.55, 0.3);
  }
  bang(vol = 1, pan = 0, when = 0) {
    if (!this.ready) return;
    if (!this.play('thud', { vol, pan, when, lp: 1100, rate: 0.72, verb: 0.45 })) this.burst({ freq: 150, dur: 0.3, vol, when, pan });
    this.play('knock', { vol: vol * 0.7, pan, when, lp: 1800, rate: 0.62, dur: 0.25 });
    this.play('slam', { vol: vol * 0.5, pan, when, lp: 1500, rate: 1.15, dur: 0.35 });     // the whole door shaking in its frame
    this.tone({ freq: 72, to: 40, dur: 0.28, vol: vol * 0.5, when, pan });
    this.burst({ freq: 2600, type: 'bandpass', q: 3, dur: 0.12, vol: vol * 0.15, when: when + 0.02, pan });   // the latch rattling
  }
  // A footfall on a floor overhead.
  // Something running through long grass on soft ground, off to one side: a heavy, dull footfall
  // with the earth giving under it, placed where it is (Ray's own steps are dead centre).
  runStep(vol = 0.5, pan = 0, when = 0) {
    if (!this.ready) return;
    this.slice('gravel', { vol: vol * 0.9, pan, when, lp: 700, rate: 0.62 });
    this.burst({ freq: 85, dur: 0.14, vol: vol * 1.1, when, pan });
    this.tone({ freq: 70, to: 45, dur: 0.12, vol: vol * 0.45, when, pan });
    this.burst({ freq: 1500, type: 'bandpass', q: 0.9, dur: 0.16, vol: vol * 0.25, attack: 0.02, when: when + 0.01, pan });
  }
  thump(vol = 0.6, pan = 0, when = 0) {
    if (!this.ready) return;
    if (this.slice('footsteps_wood', { vol: vol * 2.2, pan, when, lp: 600, rate: 0.8, verb: 0.3 })) { this.tone({ freq: 66, to: 42, dur: 0.22, vol: vol * 0.4, when, pan }); return; }
    this.burst({ freq: 95, dur: 0.24, vol, when, pan });
    this.tone({ freq: 66, to: 42, dur: 0.22, vol: vol * 0.55, when, pan });
    this.burst({ freq: 700, type: 'bandpass', q: 5, dur: 0.12, vol: vol * 0.08, when: when + 0.05, pan });        // dust, a board settling
  }
  // A light going out (or a telephone receiver lifted): one small hard click.
  lampClick(vol = 0.5) {
    if (!this.ready) return;
    this.burst({ freq: 2400, type: 'bandpass', q: 3, dur: 0.05, vol });
    this.tone({ freq: 120, to: 60, dur: 0.12, vol: vol * 0.3 });
  }
  // One ring of an old telephone bell: two strokes of a clapper on two gongs.
  ring(vol = 0.5, pan = 0) {
    if (!this.ready) return;
    if (this.play('phone', { vol: vol * 0.9, pan, verb: 0.25 })) return;
    for (const start of [0, 0.62]) {
      for (let t = 0; t < 0.42; t += 0.045) {
        this.tone({ freq: 1310, dur: 0.07, vol: vol * 0.085, type: 'triangle', when: start + t, pan });
        this.tone({ freq: 1655, dur: 0.07, vol: vol * 0.07, type: 'triangle', when: start + t + 0.022, pan });
      }
      this.tone({ freq: 2620, to: 2600, dur: 0.6, vol: vol * 0.012, when: start, pan });
    }
  }
  // Down the telephone: an open line, and somebody breathing on it.
  lineBreath(seconds = 2.5) {
    if (!this.ready) return;
    this.burst({ freq: 2100, type: 'bandpass', q: 0.5, dur: seconds + 9, vol: 0.05, attack: 0.3 });            // line noise for the whole call
    for (let t = 0; t < seconds; t += 1.25) {
      this.burst({ freq: 900, type: 'bandpass', q: 1.6, dur: 0.6, vol: 0.3, attack: 0.3, when: t, pan: 0.5 });        // in
      this.burst({ freq: 620, type: 'bandpass', q: 1.4, dur: 0.6, vol: 0.34, attack: 0.2, when: t + 0.6, pan: 0.5 });  // out
    }
  }
  // The line goes dead: a click, the tone, and every lamp on the forecourt with it.
  lineDead() {
    if (!this.ready) return;
    this.burst({ freq: 3000, type: 'highpass', dur: 0.05, vol: 0.5 });
    this.tone({ freq: 425, dur: 1.6, vol: 0.05, type: 'sine', when: 0.1, pan: 0.5 });
    this.tone({ freq: 62, to: 28, dur: 1.4, vol: 0.5, when: 0.25 });
    this.burst({ freq: 300, dur: 0.5, vol: 0.5, when: 0.25 });
  }

  // Muffled radio speech: band-passed noise chopped into syllables. A stand-in until real voice lines exist.
  voice(seconds, pitch = 1) {
    if (!this.ready) return;
    const ctx = this.ctx;
    this.click();
    let t = 0.08;
    while (t < seconds) {
      const syl = 0.08 + Math.random() * 0.14;
      this.burst({ freq: (700 + Math.random() * 500) * pitch, type: 'bandpass', q: 4, dur: syl, vol: 0.32, attack: 0.02, when: t });
      t += syl + (Math.random() < 0.15 ? 0.25 : 0.03);
    }
    setTimeout(() => this.click(), seconds * 1000 + 100);
  }
}

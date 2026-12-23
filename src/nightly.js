// What happens on Nights 2 to 5 that Night 1 never needed: a smear on the glass, a hitchhiker
// and the passenger she becomes, a call that can be answered, a road that repeats itself, the
// thing Ray remembers, and the three ways it ends. Everything hangs off the game state `g`
// (the beats in story2.js call these by name) and is advanced once a frame by g.nightly(dt).
import * as THREE from 'three';
import { roadPoint, roadYaw, roadOpts, addClearZone, START_KM, KM } from './road.js';
import { LAYER_MAIN_ONLY } from './lorry.js';
import { NIGHT, FLAGS } from './night.js';
import { LINES } from './story2.js';
import { RAY } from './story.js';
import { PLACES } from './places.js';

const sOf = (km) => (km - START_KM) * KM;
const clamp = THREE.MathUtils.clamp;

export function installNightly(ctx) {
  const { g, scene, lorry, foot, audio, subs, ui, LANE, $, june, endNight, setFlag, interactables, clockText } = ctx;
  const ticks = [];
  g.nightly = (dt) => { for (const t of ticks) t(dt); };
  g.line = (key, now = false) => {
    const [who, text] = LINES[key];
    if (now) subs.queue.unshift({ who, text }); else subs.say(who, text);
  };
  const driving = () => !g.onFoot && !g.transit;
  const after = (sec, fn) => { let t = sec; const f = (dt) => { if ((t -= dt) <= 0) { ticks.splice(ticks.indexOf(f), 1); fn(); } }; ticks.push(f); };

  // ---------- A full-screen wash of colour (red on the glass; the grey of morning) ----------
  const wash = document.createElement('div');
  wash.style.cssText = 'position:fixed;inset:0;pointer-events:none;opacity:0;z-index:5;';
  document.body.appendChild(wash);

  // ---------- Night 2: the wipers push something red ----------
  g.redWipers = () => {
    g.micro = 1.5; g.dread = Math.max(g.dread, 0.8);
    let shown = false, t = 0;
    const f = (dt) => {
      if (g.micro > 0) return;
      if (!shown) {
        shown = true;
        // Two arcs, the shape a wiper leaves.
        wash.style.background = 'radial-gradient(ellipse 60% 90% at 30% 110%, transparent 55%, rgba(120,8,6,0.85) 58%, rgba(90,4,4,0.5) 66%, transparent 72%), radial-gradient(ellipse 60% 90% at 72% 110%, transparent 55%, rgba(120,8,6,0.8) 58%, rgba(90,4,4,0.45) 67%, transparent 73%)';
        wash.style.transition = 'none'; wash.style.opacity = 1;
        audio.wiperThunk(); audio.ready && audio.play('sting', { vol: 0.5, rate: 0.8 });
      }
      t += dt;
      if (t > 0.7) { wash.style.transition = 'opacity 0.5s'; wash.style.opacity = 0; }
      if (t > 1.3) { ticks.splice(ticks.indexOf(f), 1); g.ray('redWipers', true); }
    };
    ticks.push(f);
  };

  // ---------- The passenger seat ----------
  // A woman sitting very still, hands in her lap, hair over her face. Seen only from the cab.
  const passenger = (() => {
    const f = new THREE.Group();
    const white = new THREE.MeshStandardMaterial({ color: 0xd9d6cc, roughness: 0.9, emissive: 0x2c2c28 });
    const skin = new THREE.MeshStandardMaterial({ color: 0xbfbab0, roughness: 0.8, emissive: 0x24221f });
    const hair = new THREE.MeshStandardMaterial({ color: 0x08080a, roughness: 1 });
    const add = (geo, mat, x, y, z, rx = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.x = rx; f.add(m); return m; };
    add(new THREE.CylinderGeometry(0.15, 0.19, 0.52, 10), white, 0, 0.3, 0);            // body, sitting
    add(new THREE.BoxGeometry(0.36, 0.16, 0.5), white, 0, 0.03, -0.24);                 // lap and knees
    add(new THREE.CylinderGeometry(0.16, 0.2, 0.5, 8), white, 0, -0.26, -0.46);         // the dress falling from her knees
    for (const x of [-0.17, 0.17]) add(new THREE.CapsuleGeometry(0.04, 0.3, 3, 6), skin, x, 0.26, -0.1, 0.5);   // arms, down to her lap
    add(new THREE.SphereGeometry(0.105, 10, 8), skin, 0, 0.7, 0);
    add(new THREE.BoxGeometry(0.25, 0.6, 0.09), hair, 0, 0.47, 0.08);
    add(new THREE.BoxGeometry(0.24, 0.5, 0.05), hair, 0, 0.52, -0.11);                  // over the face
    add(new THREE.SphereGeometry(0.115, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), hair, 0, 0.72, 0);
    f.position.set(-0.55, 1.72, 0.12);
    f.traverse((o) => o.layers.set(LAYER_MAIN_ONLY));
    f.visible = false;
    lorry.group.add(f);
    // The seat after her: dark with water.
    const wet = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.46), new THREE.MeshStandardMaterial({ color: 0x050607, roughness: 0.15, metalness: 0.4, transparent: true, opacity: 0 }));
    wet.position.set(-0.55, 1.74, -0.05);
    wet.layers.set(LAYER_MAIN_ONLY);
    lorry.group.add(wet);
    return { fig: f, wet };
  })();
  g.passenger = null;
  // (With two players the passenger seat is taken: she sits between them.)
  const seatHer = () => { const x = g.net?.live ? 0 : -0.55; passenger.fig.position.x = x; passenger.wet.position.x = x; passenger.fig.visible = true; passenger.wet.material.opacity = 0; };

  // ---------- Night 3: the hitchhiker ----------
  const hiker = (() => {
    const f = new THREE.Group();
    const glow = 0x9a988f;
    const white = new THREE.MeshStandardMaterial({ color: 0xe8e6de, roughness: 0.9, emissive: glow, fog: false });
    const skin = new THREE.MeshStandardMaterial({ color: 0xcfcac0, roughness: 0.8, emissive: new THREE.Color(glow).multiplyScalar(0.7), fog: false });
    const hair = new THREE.MeshStandardMaterial({ color: 0x08080a, roughness: 1, fog: false });
    const blood = new THREE.MeshStandardMaterial({ color: 0x5a0a08, roughness: 0.6, emissive: 0x2a0403, fog: false });
    const part = (geo, mat, x, y, z, parent = f) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
    const skirt = part(new THREE.CylinderGeometry(0.17, 0.32, 1.25, 10), white, 0, 0.66, 0);
    const upper = new THREE.Group(); upper.position.y = 1.26; f.add(upper);
    part(new THREE.CylinderGeometry(0.15, 0.17, 0.32, 10), white, 0, 0.16, 0, upper);
    const arm = (x) => { const p = new THREE.Group(); p.position.set(x, 0.28, 0); upper.add(p); part(new THREE.CapsuleGeometry(0.045, 0.5, 3, 6), skin, 0, -0.29, 0, p); return p; };
    const armL = arm(-0.2), armR = arm(0.2);
    const head = new THREE.Group(); head.position.y = 0.42; upper.add(head);
    part(new THREE.SphereGeometry(0.11, 10, 8), skin, 0, 0, 0, head);
    part(new THREE.BoxGeometry(0.26, 0.75, 0.1), hair, 0, -0.28, 0.07, head);
    part(new THREE.BoxGeometry(0.25, 0.66, 0.05), hair, 0, -0.21, -0.12, head);
    part(new THREE.SphereGeometry(0.12, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), hair, 0, 0.02, 0, head);
    // What the road did to her, shown a little more each time he drives past.
    const scrape = part(new THREE.BoxGeometry(0.02, 0.2, 0.16), blood, 0.105, -0.02, -0.03, head);
    const stain1 = part(new THREE.BoxGeometry(0.2, 0.5, 0.02), blood, 0.05, 0.5, -0.2, f);
    const stain2 = part(new THREE.BoxGeometry(0.12, 0.7, 0.02), blood, -0.08, 0.75, -0.23, f);
    const stain3 = part(new THREE.BoxGeometry(0.3, 0.3, 0.02), blood, 0, 1.35, -0.17, f);
    const haze = new THREE.Sprite(new THREE.SpriteMaterial({ map: (() => {
      const c = document.createElement('canvas'); c.width = c.height = 32;
      const x = c.getContext('2d'), grd = x.createRadialGradient(16, 16, 0, 16, 16, 16);
      grd.addColorStop(0, 'rgba(255,255,255,0.9)'); grd.addColorStop(0.5, 'rgba(255,255,255,0.25)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = grd; x.fillRect(0, 0, 32, 32);
      return new THREE.CanvasTexture(c);
    })(), color: 0xdfe6ea, transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    haze.position.set(0, 1.0, 0); haze.scale.set(2.2, 3.4, 1);
    f.add(haze);
    f.scale.setScalar(1.25);
    f.visible = false;
    scene.add(f);
    const pose = (n) => {
      scrape.visible = n >= 2; stain1.visible = n >= 2; stain2.visible = n >= 3; stain3.visible = n >= 3;
      armL.rotation.set(0, 0, 0); armR.rotation.set(0, 0, 0); upper.rotation.set(0, 0, 0); head.rotation.set(0, 0, 0); skirt.rotation.set(0, 0, 0); skirt.position.set(0, 0.66, 0); f.position.y = 0;
      if (n === 1) armL.rotation.z = -1.35;                                       // thumb out, towards the road
      if (n === 2) { armL.rotation.z = -0.8; upper.rotation.z = 0.12; f.rotation.z = 0; }   // limping, holding it out still
      if (n === 3) { armR.rotation.set(0.5, 0, 1.0); upper.rotation.z = -0.1; head.rotation.z = 0.2; }   // one arm hanging wrong
      if (n === 4) { skirt.rotation.z = 0.2; skirt.position.x = 0.07; upper.rotation.z = -0.16; head.rotation.z = 0.55; armR.rotation.set(0.4, 0, 0.9); f.position.y = -0.1; }
    };
    return { fig: f, head, pose };
  })();
  let sight = null;   // { n, s, d, seen, passed }
  g.hitching = false;
  g.hitch = (n) => {
    if (g.pickedUp || sight) return;
    sight = { n, s: g.s + 215, d: n === 4 ? LANE : -3.9, t: 0 };
    hiker.pose(n);
    g.hitching = n >= 3;
  };
  const endSight = () => { hiker.fig.visible = false; sight = null; };
  g.hitchAhead = () => (sight ? sight.s - g.s : null);   // (for tests)
  const pickUp = () => {
    const n = sight.n;
    endSight();
    g.pickedUp = true; g.hitching = false; setFlag('stopped'); g.knocked = true;
    g.black = true; audio.door(); g.dread = 0.6;
    g.cut = { v: 0 };
    after(0.5, () => audio.rustle());
    after(1.1, () => { g.black = false; g.cut = null; seatHer(); g.passenger = { t: 0, hurt: n }; subs.say('RAY', RAY.hitchIn); g.line('hitchHome'); subs.hint('Drive on.', 6); });
  };
  if (NIGHT === 3) ticks.push((dt) => {
    // The hitchhiker on the verge (or, the last time, in his lane).
    if (sight) {
      const ahead = sight.s - g.s;
      if (!driving()) { hiker.fig.visible = false; return; }
      sight.t += dt;
      if (sight.n === 4 && ahead < 70) sight.d += (g.lat - sight.d) * Math.min(1, dt * 3);   // wherever he steers, she is in front
      const p = roadPoint(sight.s, sight.d);
      hiker.fig.position.x = p.x; hiker.fig.position.z = p.z;
      hiker.fig.rotation.y = roadYaw(sight.s) + Math.PI * (sight.n === 4 ? 1 : 0.92);
      hiker.fig.visible = ahead < 215 && ahead > -45;
      if (sight.n >= 3) hiker.head.rotation.y = clamp(Math.atan2(g.lat - sight.d, Math.max(4, ahead)) * 1.2, -1.2, 1.2);   // she watches him come
      if (!sight.seen && ahead < 150) {
        sight.seen = true; g.dread = Math.max(g.dread, 0.5 + sight.n * 0.12);
        if (audio.ready) { audio.tone({ freq: 46, to: 58, dur: 2.6, vol: 0.32, attack: 1.2 }); audio.tone({ freq: 233, to: 220 - sight.n * 6, dur: 2.4, vol: 0.05, type: 'sawtooth', attack: 1 }); }
        if (sight.n === 1) subs.hint('Someone is thumbing a lift. The card on the dash says: 2. No passengers.', 7);
        if (sight.n === 4) g.ray('hitch4', true);
      }
      // He stops for her.
      if (g.speed < 0.6 && ahead < 30 && ahead > -14 && !g.auto && g.crashT <= 0) { pickUp(); return; }
      // The last time, he does not get to drive past.
      if (sight.n === 4 && ahead < 6.5 && g.speed > 2) {
        endSight();
        g.black = true; g.cut = { v: 11 }; g.dread = 1;
        audio.bang(1.2); audio.ready && audio.play('sting', { vol: 1, verb: 0.3 }); audio.heartbeat(6, 0.6, 0.4);
        after(2.2, () => { g.black = false; g.cut = null; g.hitching = false; g.ray('hitchGone', true); g.clockGlitch(2); });
        return;
      }
      if (ahead < -45) {
        const n = sight.n;
        endSight();
        if (n === 1) { g.line('hitchSeen'); subs.say('RAY', RAY.hitch1); g.rayDone.add('hitch1'); g.line('hitchKeep'); }
        if (n === 2) g.ray('hitch2', true);
        if (n === 3) { g.ray('hitch3', true); g.line('hitchRule'); }
      }
    }
    // The passenger: there while he does not look too hard, then not.
    const ps = g.passenger;
    if (ps && !ps.done) {
      ps.t += dt;
      const looking = g.look.yaw > 0.55;
      if (!ps.gone && ps.t > 16 && g.speed > 8 && !looking && !subs.speaking) {
        ps.gone = true; ps.t = 0; passenger.fig.visible = false; passenger.wet.material.opacity = 0.85;
      } else if (ps.gone && !ps.found && (looking || ps.t > 26)) {
        ps.found = true; ps.t = 0; g.dread = 1;
        if (looking) { audio.ready && audio.play('sting', { vol: 0.55, rate: 0.85 }); g.ray('hitchSeat', true); }
      } else if (ps.found && ps.t > 4.5 && !subs.speaking) {
        ps.done = true; g.line('passLight'); subs.say('RAY', RAY.hitchLight); g.rayDone.add('hitchLight');
      }
    }
  });

  // ---------- Night 3: dispatch calls after 3:00 ----------
  // The phone on the dash rings. Rule 4 says to leave it. Looking at it and pressing E answers.
  const phoneHit = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.12), new THREE.MeshBasicMaterial({ visible: false }));
  phoneHit.position.copy(lorry.navAt);
  phoneHit.layers.set(LAYER_MAIN_ONLY);
  lorry.group.add(phoneHit);
  const ringing = () => g.call?.kind === 'dispatch' && g.call.state === 'ringing';
  interactables.push({ mesh: phoneHit, key: 'E', label: () => 'Answer dispatch', when: ringing, shared: true, use: () => g.fire('answer') });
  g.onFire('answer', () => answer());
  g.dispatchCall = () => {
    // Make the clock say ten past three.
    const [h, m] = clockText().split(':').map(Number);
    g.clockShift += 190 - ((h % 12) * 60 + m);
    g.call = { kind: 'dispatch', who: ['DISPATCH', 'M. Dawes'], sub: 'Halloway Freight', t: 0, rings: 0, state: 'ringing' };
    g.dread = Math.max(g.dread, 0.6);
    subs.hint('Dispatch is calling. Look at the phone and press E to answer. The card says: 4. After 3:00 AM, do not answer.', 10);
  };
  const answer = () => {
    const c = g.call;
    if (!ringing()) return;
    c.state = 'open'; c.t = 0; setFlag('answered');
    audio.lampClick(0.6); lorry.nav.timer = 0; g.dread = 0.9;
    after(0.5, () => audio.lineBreath(1.6));
    after(2.0, () => { g.line(g.pickedUp || FLAGS.stopped ? 'callStopped' : 'callWhy'); c.said = true; });
  };
  if (NIGHT === 3) ticks.push((dt) => {
    const c = g.call;
    if (!c || c.kind !== 'dispatch') return;
    c.t += dt;
    if (c.state === 'ringing') {
      // Four rings, a breath, four more, for as long as it takes him to reach the yard.
      const cycle = c.t % 13;
      if (cycle < 9.6 && Math.floor(cycle / 2.4) !== c.last) { c.last = Math.floor(cycle / 2.4); audio.ring(0.7, -0.25); lorry.nav.timer = 0; }
      if (cycle >= 9.6) c.last = -1;
      if (g.auto?.place.def.end || g.ending) { g.call = null; lorry.nav.timer = 0; }
    } else if (c.said && !subs.speaking && !c.dead) {
      c.dead = true; c.t = 0;
      audio.lineDead(); g.staticBurst(); g.clockGlitch(2.2);
    } else if (c.dead && c.t > 1.6) {
      g.call = null; lorry.nav.timer = 0;
      g.line('callSorry'); subs.say('RAY', RAY.callAfter);
    }
  });

  // ---------- Night 4: the road repeats itself ----------
  if (NIGHT === 4) {
    const STOP = PLACES.find((p) => !p.end).km, LOOP = 0.45;   // the truck stop's real kilometre
    // From kilometre 113 the dashboard counts up to 113 again, and again.
    g.kmShift = (km) => km <= 113 ? km : km >= STOP ? 113 + (km - STOP) : 113 - ((STOP - km) % LOOP);
    roadOpts.kmLabel = (m) => m >= 114 ? null : m;
    const marks = [113, 113 + LOOP, 113 + 2 * LOOP, 113 + 3 * LOOP];
    for (const k of marks.slice(1)) roadOpts.extraPosts.push({ s: sOf(k), label: 113 });
    // The same dead tree a little past each of them, a white rag caught in it.
    const bark = new THREE.MeshStandardMaterial({ color: 0x2a2620, roughness: 1 });
    const rag = new THREE.MeshStandardMaterial({ color: 0xd8d6cc, roughness: 0.9, emissive: 0x55544e, side: THREE.DoubleSide, fog: false });
    const rags = [];
    for (const k of marks) {
      const s = sOf(k) + 22;
      addClearZone({ s0: s - 7, s1: s + 7, d0: -11, d1: -4.5 });
      const t = new THREE.Group(), p = roadPoint(s, -7.6);
      t.position.set(p.x, 0, p.z); t.rotation.y = roadYaw(s) + 0.4;
      const limb = (len, r, x, y, z, rz, rx = 0) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r, len, 6).translate(0, len / 2, 0), bark); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); t.add(m); return m; };
      limb(4.6, 0.22, 0, 0, 0, 0.06);
      limb(2.2, 0.1, 0.1, 2.6, 0, -0.9); limb(1.8, 0.09, 0, 3.3, 0, 0.8, 0.3); limb(1.5, 0.07, 0.15, 4.0, 0, -0.5, -0.4); limb(1.2, 0.06, -0.9, 3.9, 0.3, 1.2);
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1.1, 1, 4).translate(0, -0.55, 0), rag);
      cloth.position.set(1.55, 3.75, 0.05);
      t.add(cloth); rags.push(cloth);
      scene.add(t);
    }
    ticks.push(() => { for (const r of rags) r.rotation.set(0.25 * Math.sin(g.time * 1.3), 0.5 * Math.sin(g.time * 0.7), 0.2 * Math.sin(g.time * 1.9)); });
  }

  // ---------- Night 4: what he remembers ----------
  // After the truck stop he falls asleep at the wheel, and it is that night again: the rain, a
  // white dress in the headlights, the stop, her in the mirror, his hand on the door. Whatever
  // the player presses, he drives away.
  const victim = ctx.makeWoman(0, 0xb0aea4, false);
  victim.visible = false;
  let flash = null;
  g.afterDrop = (d) => { if (NIGHT === 4) g.flashArmed = { s: g.s }; };
  const prompt = (t) => `<b>[E]</b> ${t}`;
  if (NIGHT === 4) ticks.push((dt) => {
    if (g.flashArmed && !flash && driving() && g.s > g.flashArmed.s + 260 && !subs.speaking) {
      flash = { stage: 0, t: 0 }; g.flashArmed = null;
      g.cut = { v: 17 }; g.fatigue = 1; g.micro = 2.4; g.dread = 0.8;
    }
    const f = flash;
    if (!f) return;
    f.t += dt;
    const next = () => { f.stage++; f.t = 0; };
    switch (f.stage) {
      case 0:   // his eyes close...
        if (g.micro <= 0.3) { g.micro = 0; g.black = true; next(); }
        break;
      case 1:   // ...and open a year ago.
        if (f.t > 1.6) {
          g.black = false; g.clockShift += 163 - (ctx.TONIGHT_START + g.clockShift + Math.floor(g.time / 4));   // 2:43
          ctx.rain.mesh.geometry.setDrawRange(0, Infinity);
          if (!lorry.wipersOn) lorry.wipersOn = true;
          g.fatigue = 0.92; g.radio = false; lorry.setRadioLight(false);
          g.cut = { v: 19, look: { yaw: 0, pitch: -0.04, k: 1.5 } };
          f.hitS = g.s + 150;
          next();
        }
        break;
      case 2: { // the road, the rain, his eyes going
        if (g.blinkT <= 0 && Math.random() < dt * 0.9) { g.blinkDur = 0.5 + Math.random() * 0.5; g.blinkT = g.blinkDur; }
        const ahead = f.hitS - g.s;
        const p = roadPoint(f.hitS, LANE + 0.5);
        victim.position.set(p.x, 0, p.z); victim.rotation.y = roadYaw(f.hitS) + Math.PI * 0.6;
        victim.visible = ahead < 34;   // (out of the dark, far too late)
        if (ahead < 34 && !f.saw) { f.saw = true; g.blinkT = 0; audio.ready && audio.play('sting', { vol: 0.8 }); }
        if (ahead < 5) {
          victim.visible = false;
          audio.bang(1.4); audio.thump(1, 0); foot.shake = 0; f.jolt = 1;
          g.cut = { v: 0, brake: 9, gain: 4, look: { yaw: 0, pitch: -0.2, k: 6 } };
          next();
        }
        break;
      }
      case 3:   // stopped. The engine ticking, the wipers.
        if (g.speed < 0.3 && f.t > 2.6) {
          // She is on the road behind, in the mirror, and she is moving.
          g.juneSide = 1;
          june.visible = true; june.rotation.set(-Math.PI / 2, roadYaw(g.s) + 0.5, 0);
          g.cut = { v: 0, look: { yaw: -0.74, pitch: -0.03, k: 2.2 }, fov: 34 };
          g.clockShift += 1; lorry.nav.timer = 0;
          audio.heartbeat(8, 0.8, 0.2);
          next();
        }
        break;
      case 4: { // the mirror
        const p = roadPoint(g.s - 8.2, g.lat + 2.2);
        june.visible = true;
        june.position.set(p.x, 0.16, p.z);
        june.rotation.z = 0.12 * Math.sin(f.t * 2.1) + (f.t > 2 ? 0.22 * Math.max(0, Math.sin((f.t - 2) * 1.6)) : 0);   // trying to lift her arm
        if (f.t > 6) {
          g.cut = { v: 0, look: { yaw: -1.05, pitch: -0.2, k: 2 }, prompt: prompt('OPEN DOOR'), onUse: () => { if (!f.tried) { f.tried = true; f.t = Math.max(f.t, 2.2); audio.click(); } } };
          next();
        }
        break;
      }
      case 5:   // his hand on the door
        if (f.tried || f.t > 9) {
          // ...comes off it.
          g.cut = { v: 0, look: { yaw: 0, pitch: -0.05, k: 1.6 } };
          subs.hint('His hand comes off the handle.', 4);
          audio.ready && audio.burst({ freq: 300, dur: 0.2, vol: 0.3 });
          next();
        }
        break;
      case 6:
        if (f.t > 2.4) { g.cut = { v: 24, look: { yaw: 0, pitch: -0.05, k: 2 } }; june.visible = false; june.rotation.set(0, 0, 0); next(); }
        break;
      case 7:   // he drives away
        if (f.t > 3.6) {
          g.black = true; g.clockGlitch(4); g.dread = 1;
          g.clockShift += 167 - (ctx.TONIGHT_START + g.clockShift + Math.floor(g.time / 4));   // 2:47
          audio.ready && audio.play('sting', { vol: 1, verb: 0.5 });
          next();
        }
        break;
      case 8:   // black
        if (f.t > 3) {
          g.black = false; g.fatigue = 0.5; g.cut = { v: 14 };
          g.ray('flashWake', true); g.line('rest');
          next();
        }
        break;
      case 9:
        if (f.t > 3 && !subs.speaking && !subs.queue.length) { g.ending = { custom: true }; endNight(); flash = null; }
        break;
    }
    // The jolt of it through the cab.
    if (f.jolt > 0.01) { f.jolt *= Math.exp(-dt * 3); g.look.pitch += (Math.random() - 0.5) * 0.08 * f.jolt; g.look.yaw += (Math.random() - 0.5) * 0.08 * f.jolt; }
  });

  // ---------- Night 5: the last delivery ----------
  if (NIGHT === 5) {
    const house = PLACES.find((p) => !p.end);
    const BRIDGE = { s0: sOf(113.3), s1: sOf(113.52) };
    g.withJune = !!(FLAGS.stopped && FLAGS.answered);
    g.calm = true;   // no dozing tonight: nothing is left to keep him from it
    g.fatigue = 0.3;
    if (g.withJune) { seatHer(); g.noStop = true; }
    g.lastParcel = () => {
      subs.hint('One package. To: 41 Harrow Lane. From: R. Cole.', 9);
      g.ray('n5intro');
      if (g.withJune) after(7, () => g.line('stillHere'));
    };
    g.extraTasks = () => g.withJune || g.dropsDone ? [] : ['<li class="step now"><span>Stop the lorry there. Or drive on.</span></li>'];
    g.harrowAhead = () => {
      g.ray('n5sign', true);
      if (g.withJune) g.line('notThere');
      else { g.line('wait'); subs.hint('41 Harrow Lane is coming up on the left, the porch light on. Stop the lorry there, or drive on.', 12); }
    };

    // Kessler Bridge: steel railings over black water, sodium lamps down both sides.
    {
      const len = BRIDGE.s1 - BRIDGE.s0;
      addClearZone({ s0: BRIDGE.s0 - 30, s1: BRIDGE.s1 + 30, d0: -60, d1: 60, lampMargin: 60 });
      const grp = new THREE.Group();
      const steel = new THREE.MeshStandardMaterial({ color: 0x4a4f52, roughness: 0.6, metalness: 0.4 });
      const water = new THREE.MeshStandardMaterial({ color: 0x030608, roughness: 0.08, metalness: 0.6 });
      const lampMat = new THREE.MeshBasicMaterial({ color: 0xffc070, fog: false });
      const halo = new THREE.SpriteMaterial({ map: (() => {
        const c = document.createElement('canvas'); c.width = c.height = 32;
        const x = c.getContext('2d'), grd = x.createRadialGradient(16, 16, 0, 16, 16, 16);
        grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.3, 'rgba(255,255,255,0.35)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
        x.fillStyle = grd; x.fillRect(0, 0, 32, 32);
        return new THREE.CanvasTexture(c);
      })(), color: 0xffa040, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
      const N = Math.floor(len / 4);
      const rails = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.12, 4.1), steel, N * 4);
      const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 1.2, 0.14), steel, N * 2);
      let ri = 0, pi = 0;
      for (let i = 0; i < N; i++) {
        const s = BRIDGE.s0 + i * 4 + 2;
        q.setFromAxisAngle(up, roadYaw(s));
        for (const d of [-5.2, 5.2]) {
          const p = roadPoint(s, d);
          for (const y of [0.62, 1.15]) rails.setMatrixAt(ri++, m4.compose(new THREE.Vector3(p.x, y, p.z), q, one));
          const pp = roadPoint(s - 2, d);
          posts.setMatrixAt(pi++, m4.compose(new THREE.Vector3(pp.x, 0.6, pp.z), q, one));
        }
        if (i % 6 === 0) for (const d of [-5.6, 5.6]) {
          const p = roadPoint(s, d);
          const pole = new THREE.Mesh(new THREE.BoxGeometry(0.16, 7, 0.16), steel); pole.position.set(p.x, 3.5, p.z); grp.add(pole);
          const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.3), lampMat); head.position.set(p.x - Math.sign(d) * 0.5, 7, p.z); grp.add(head);
          const glow = new THREE.Sprite(halo); glow.position.copy(head.position); glow.scale.set(7, 7, 1); grp.add(glow);
        }
      }
      grp.add(rails, posts);
      // The river, a long way down on either side (the land is flat here, so it is drawn as a
      // sheet of black that takes the lamps).
      for (const side of [-1, 1]) {
        const mid = roadPoint((BRIDGE.s0 + BRIDGE.s1) / 2, side * 36);
        const w = new THREE.Mesh(new THREE.PlaneGeometry(60, len + 40).rotateX(-Math.PI / 2), water);
        w.position.set(mid.x, 0.02, mid.z); w.rotation.y = roadYaw((BRIDGE.s0 + BRIDGE.s1) / 2);
        grp.add(w);
      }
      // A sign for it up the road.
      const signTex = (() => {
        const c = document.createElement('canvas'); c.width = 128; c.height = 48;
        const x = c.getContext('2d');
        x.fillStyle = '#1c5a3a'; x.fillRect(0, 0, 128, 48); x.strokeStyle = '#e8eadf'; x.lineWidth = 2; x.strokeRect(3, 3, 122, 42);
        x.fillStyle = '#e8eadf'; x.textAlign = 'center'; x.font = 'bold 15px monospace'; x.fillText('KESSLER BRIDGE', 64, 22); x.font = 'bold 12px monospace'; x.fillText('500 m', 64, 39);
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
      })();
      const sp = roadPoint(BRIDGE.s0 - 500, -6.4);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1), new THREE.MeshStandardMaterial({ map: signTex, emissiveMap: signTex, emissive: 0x333333 }));
      sign.position.set(sp.x, 2.1, sp.z); sign.rotation.y = roadYaw(BRIDGE.s0 - 500);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.7, 0.08), steel); leg.position.set(sp.x, 0.85, sp.z);
      grp.add(sign, leg);
      scene.add(grp);
    }

    // Morning: the black goes to grey, then to the colour before sunrise.
    const hemi = scene.children.find((o) => o.isHemisphereLight);
    const night = scene.background.clone(), dawnSky = new THREE.Color(0x3a4658), dawnLow = new THREE.Color(0x8a6f66);
    let dawn = null;
    const startDawn = (rate = 0.05) => { dawn ??= { k: 0, rate, birds: 0 }; };
    ticks.push((dt) => {
      if (!dawn) return;
      dawn.k = Math.min(1, dawn.k + dt * dawn.rate);
      const k = dawn.k * dawn.k * (3 - 2 * dawn.k);
      scene.background.copy(night).lerp(dawnSky, k);
      scene.fog.color.copy(night).lerp(dawnSky, k * 0.9);
      scene.fog.density = 0.019 - 0.012 * k;
      hemi.intensity = 0.35 + 2.4 * k;
      hemi.color.setHex(0x1c2a36).lerp(new THREE.Color(0x9aa8c0), k);
      hemi.groundColor.setHex(0x050403).lerp(new THREE.Color(0x3a2e2a), k);
      wash.style.transition = 'none';
      wash.style.background = `linear-gradient(to top, rgba(${Math.round(dawnLow.r * 255)},${Math.round(dawnLow.g * 255)},${Math.round(dawnLow.b * 255)},0.5), rgba(120,130,150,0.12) 60%, transparent)`;
      wash.style.opacity = k * 0.5;
      // Birds: two or three notes, here and there.
      dawn.birds -= dt;
      if (k > 0.25 && dawn.birds <= 0 && audio.ready) {
        dawn.birds = 0.5 + Math.random() * 2.2 / k;
        const f0 = 2200 + Math.random() * 1800, pan = Math.random() * 2 - 1, n = 2 + Math.floor(Math.random() * 3);
        for (let i = 0; i < n; i++) audio.tone({ freq: f0 * (1 + 0.12 * i), to: f0 * (1.1 + 0.12 * i), dur: 0.09, vol: 0.035 * k, when: i * 0.13, pan });
      }
    });

    // Ending A: he stops, walks to the door, and leaves what he wrote. (The house's builder,
    // variant 'harrow', calls g.harrowDelivered when the page has been read and left.)
    g.harrowDelivered = () => {
      g.ending = { custom: true, kind: 'A', t: 0, stage: 0 };
      subs.say('RAY', RAY.n5page); subs.say('RAY', RAY.n5sorry);
    };
    // Endings B and C: he drives on, to the bridge.
    let past = false;
    ticks.push((dt) => {
      const e = g.ending;
      if (e?.kind === 'A') {
        e.t += dt;
        const lorryAt = lorry.group.position, facing = foot.forward(new THREE.Vector3());
        const toLorry = Math.atan2(lorryAt.x - foot.pos.x, lorryAt.z - foot.pos.z);
        if (e.stage === 0 && e.t > 5 && !subs.speaking) { e.stage = 1; e.t = 0; startDawn(0.06); }
        // While his back is to the road (or in the blink of an eye, if he never turns it), the lorry goes.
        const near = Math.hypot(lorryAt.x - foot.pos.x, lorryAt.z - foot.pos.z) < 17;
        if (e.stage === 1 && ((e.t > 4 && facing.x * Math.sin(toLorry) + facing.z * Math.cos(toLorry) < 0.2) || near)) { e.stage = 1.5; e.t = 0; g.blinkDur = 0.6; g.blinkT = 0.6; }
        if (e.stage === 1.5 && e.t > 0.25) { e.stage = 2; e.t = 0; lorry.group.position.y = -400; lorry.group.updateMatrixWorld(true); g.lorryGone = true; for (const c of g.drop?.solids?.slice(0, 2) ?? []) c.off = true; }
        if (e.stage === 2 && (e.t > 9 || (e.t > 2.5 && facing.x * Math.sin(toLorry) + facing.z * Math.cos(toLorry) > 0.7))) { e.stage = 3; e.t = 0; g.ray('n5light', true); }
        if (e.stage === 3 && e.t > 7) { e.stage = 4; endNight({ sub: 'Ending A &middot; Stop', note: 'He left it on the porch. When he turned round the lorry was gone, and the sky was getting light.', final: true }); }
        return;
      }
      if (!driving() || g.ending) return;
      if (!past && g.s > house.s + 130 && g.dropsDone === 0) {
        past = true; g.noStop = true; g.taskKey = 'past';
        if (!g.withJune) { g.line('please'); subs.say('RAY', RAY.n5past); }
      }
      if (past && g.s > BRIDGE.s0 - 60) {
        const kind = g.withJune ? 'C' : 'B';
        g.ending = { custom: true, kind, t: 0, stage: 0 };
        g.cut = { v: kind === 'C' ? 20 : 25 };
        if (kind === 'B') g.ray('n5bridge', true);
      }
    });
    ticks.push((dt) => {
      const e = g.ending;
      if (!e || (e.kind !== 'B' && e.kind !== 'C')) return;
      e.t += dt;
      const mid = (BRIDGE.s0 + BRIDGE.s1) / 2;
      if (e.kind === 'B') {
        if (e.stage === 0 && g.s > mid - 30) { e.stage = 1; e.t = 0; g.cut = { v: 26, steer: 0.9 }; audio.ready && audio.play('sting', { vol: 0.9 }); }
        if (e.stage === 1 && g.lat < -4.6) {
          // Through the railing.
          e.stage = 2; e.t = 0; e.vy = 0; e.tilt = 0;
          audio.bang(1.3); audio.crash();
          g.cut = { v: 22, steer: 0 };
        }
        if (e.stage === 2) {
          e.vy += 9.8 * dt; e.tilt = Math.min(0.9, e.tilt + dt * 0.9);
          lorry.group.position.y -= e.vy * dt * 0.5;   // (step() resets y to 0 each frame; see below)
          e.fall = (e.fall ?? 0) + e.vy * dt;
          if (e.t > 1.25) {
            e.stage = 3; e.t = 0; g.black = true; g.cut = { v: 0 };
            if (audio.ready) { audio.burst({ freq: 500, dur: 1.4, vol: 0.9, attack: 0.02 }); audio.burst({ freq: 120, dur: 2.2, vol: 0.8, attack: 0.05 }); }
          }
        }
        if (e.stage === 3 && e.t > 3.2) {
          // The depot, the first night's sheet. Four packages on it now.
          e.stage = 4; e.t = 0;
          $('manifest-meta').textContent = 'Route 9 \u00b7 Night 1 \u00b7 Driver: R. Cole';
          $('manifest-list').innerHTML = ["Lim's Sundry Store", 'Ashby House', 'Calder Petrol Station', '41 Harrow Lane'].map((n, i) => `<li${i === 3 ? ' class="ink"' : ''}><span>${i + 1}. ${n}</span><i>${i === 3 ? '2:47' : ''}</i></li>`).join('');
          $('manifest').hidden = false; $('manifest').style.opacity = 1;
          audio.rustle(); g.clockGlitch(6);
          g.line('welcome');
        }
        if (e.stage === 4 && e.t > 7 && !subs.speaking) {
          e.stage = 5; $('manifest').hidden = true;
          endNight({ sub: 'Ending B &middot; Keep driving', note: 'The clock reads 2:47. The loop starts again.', final: true });
        }
      } else {
        // C: the bridge holds.
        if (e.stage === 0 && g.s > BRIDGE.s1 + 40) { e.stage = 1; e.t = 0; startDawn(0.07); }
        if (e.stage === 1 && e.t > 7) { e.stage = 2; e.t = 0; g.line('thanks'); g.ray('n5light'); }
        if (e.stage === 2 && e.t > 9 && !subs.speaking) { e.stage = 3; endNight({ sub: 'Ending C &middot; Together', note: 'They drove past Harrow Lane together. The bridge held, and the road ran on into the sunrise.', final: true }); }
      }
    });
    // The fall: applied after step() has placed the lorry.
    g.afterPlace = () => {
      const e = g.ending;
      if (e?.kind === 'B' && e.stage >= 2) { lorry.group.position.y = -(e.fall ?? 0); lorry.group.rotation.x = -(e.tilt ?? 0) * 0.6; lorry.group.rotation.z = (e.tilt ?? 0) * 0.5; }
    };
  }
}

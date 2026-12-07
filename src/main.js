// 2:47 — Night 1 driving prototype.
import * as THREE from 'three';
import { Road, roadPoint, roadYaw, lateralOf, kmAt, CHUNK } from './road.js';
import { Lorry, EYE, LAYER_MIRROR_ONLY, LAYER_MAIN_ONLY } from './lorry.js';
import { Rain } from './rain.js';
import { PixelPass, PALETTES } from './pixel.js';
import { Audio } from './audio.js';
import { Traffic } from './traffic.js';
import { BEATS, CRASH_LINES, Subtitles } from './story.js';

const $ = (id) => document.getElementById(id);

// ---------- Renderer and scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(innerWidth, innerHeight);
$('game').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x020405);
scene.fog = new THREE.FogExp2(0x020405, 0.024);
scene.add(new THREE.HemisphereLight(0x1c2a36, 0x050403, 0.35));

const pixel = new PixelPass(renderer, 240);
const road = new Road(scene);
const lorry = new Lorry(scene);
const rain = new Rain(scene);
const traffic = new Traffic(scene);
const audio = new Audio();
const subs = new Subtitles($('who'), $('line'), $('hint'));

// June: a figure in a yellow rain jacket that exists only in the mirrors.
const june = (() => {
  const g = new THREE.Group();
  const jacket = new THREE.MeshStandardMaterial({ color: 0xe0b81c, roughness: 0.5, emissive: 0x9a7400 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x15110e, roughness: 0.9 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.75, 4, 8), jacket); body.position.y = 1.0;
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), jacket); hood.position.y = 1.58;
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), dark); face.position.set(0, 1.56, -0.08);
  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.55, 0.16), dark); legs.position.y = 0.28;
  g.add(body, hood, face, legs);
  g.traverse((o) => o.layers.set(LAYER_MIRROR_ONLY));
  g.visible = false;
  scene.add(g);
  return g;
})();

// ---------- Game state ----------
const LANE = -1.8; // keep left: the left-hand lane (Malaysia / UK)
const START_S = 60;
const g = {
  time: 0, s: START_S, x: 0, z: 0, yaw: 0, speed: 20, steer: 0, throttle: 0,
  lat: LANE, fatigue: 0.15, cups: 3, radio: false, window: false, offRoad: false,
  stoppedTime: 0, stopEvents: 0, knocked: false,
  blinkT: 0, blinkDur: 0, micro: 0, crashT: 0, crashes: 0, glitchT: 0, dread: 0,
  history: [], histTimer: 0, done: new Set(), paused: true, started: false,
  juneT: -1, look: { yaw: 0, pitch: 0 }, drink: -1, drinkTilt: 0, drinkSipped: false,
  startS: START_S,
  get dist() { return this.s - this.startS; },
  get km() { return kmAt(this.s); },
  clockGlitch(sec) { this.glitchT = sec; this.dread = Math.max(this.dread, 0.6); },
  staticBurst() { audio.ready && audio.burst({ freq: 2500, type: 'bandpass', q: 0.6, dur: 1.2, vol: 0.4 }); },
};
function placeOnLane(s) {
  const p = roadPoint(s, LANE);
  g.s = s; g.x = p.x; g.z = p.z; g.yaw = roadYaw(s); g.steer = 0;
}
placeOnLane(START_S);

// ---------- Input ----------
const keys = {};
addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.repeat || !g.started) return;
  switch (e.code) {
    case 'KeyF': toggleWipers(); break;
    case 'KeyR': toggleRadio(); break;
    case 'KeyH': toggleBeams(); break;
    case 'KeyQ': toggleWindow(); break;
    case 'KeyE': if (g.reading) showCard(false); else interact(); break;
    case 'Escape': if (g.reading) showCard(false); break;
    case 'KeyC': drinkCoffee(); break;
    case 'KeyP': cyclePalette(); break;
    case 'Backquote': $('debug').hidden = !$('debug').hidden; break;
  }
  if (e.code === 'Tab') e.preventDefault();
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('mousedown', (e) => {
  if (e.button === 2) keys.Focus = true;
  if (e.button === 0 && g.started && document.pointerLockElement === renderer.domElement) { if (g.reading) showCard(false); else interact(); }
});
addEventListener('mouseup', (e) => { if (e.button === 2) keys.Focus = false; });
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== renderer.domElement) return;
  g.look.yaw = THREE.MathUtils.clamp(g.look.yaw - e.movementX * 0.0022, -2.0, 2.0);
  g.look.pitch = THREE.MathUtils.clamp(g.look.pitch - e.movementY * 0.0022, -0.9, 0.6);
});

function start() {
  audio.start();
  if (!g.started) { g.startS = g.s; g.time = 0; g.speed = 20; }
  g.started = true; g.paused = false;
  $('start').hidden = true; $('pause').hidden = true;
  renderer.domElement.requestPointerLock?.();
}
$('start').addEventListener('click', start);
$('pause').addEventListener('click', start);
renderer.domElement.addEventListener('click', () => { if (g.started) renderer.domElement.requestPointerLock?.(); });
document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement && g.started && !g.noPause) { g.paused = true; $('pause').hidden = false; audio.suspend(); }
});

// Each control is worked by a hand: the effect lands when the hand gets there, and nothing
// happens if both hands are already spoken for.
function toggleWipers() { lorry.act('wipers', () => { lorry.wipersOn = !lorry.wipersOn; audio.click(); }); }
function toggleRadio() { lorry.act('radio', () => { g.radio = !g.radio; lorry.setRadioLight(g.radio); audio.click(); }); }
function toggleBeams() { lorry.act('beams', () => { lorry.setHighBeams(!lorry.highBeams); audio.click(); }); }
function toggleWindow() { lorry.act('window', () => { g.window = !g.window; lorry.sideGlass.visible = !g.window; audio.ready && audio.burst({ freq: 300, type: 'bandpass', q: 1, dur: 0.6, vol: 0.15, attack: 0.2 }); }); }

// Drinking takes a few seconds: the left hand leaves the wheel, brings the paper cup up,
// Ray tips his head back to drink (losing sight of the road), then puts it back.
const DRINK = 3.6;

// Bottom-left status panel: lit lamps for what's on, plus the controls.
let hudKey = '';
function updateHud() {
  const state = [lorry.highBeams, lorry.wipersOn, g.radio, g.window, g.cups, g.drink >= 0, $('start').hidden].join();
  if (state === hudKey) return;
  hudKey = state;
  $('hud').hidden = !$('start').hidden;
  $('hud-beam').classList.toggle('on', !!lorry.highBeams);
  $('hud-wipers').classList.toggle('on', !!lorry.wipersOn);
  $('hud-radio').classList.toggle('on', !!g.radio);
  $('hud-window').classList.toggle('on', !!g.window);
  $('hud-coffee').classList.toggle('on', g.cups > 0 && g.drink < 0);
  $('hud-cups').textContent = g.drink >= 0 ? 'Drinking...' : g.cups ? `Coffee ${g.cups}` : 'Coffee empty';
}
function drinkCoffee() {
  if (g.drink >= 0 || lorry.handsBusy) return;
  if (g.cups <= 0) { subs.hint('The thermos is empty.'); return; }
  g.cups--; g.drink = 0; g.drinkSipped = false;
}
function updateDrink(dt) {
  if (g.drink < 0) { g.drinkTilt = 0; return; }
  g.drink += dt;
  const p = Math.min(1, g.drink / DRINK);
  const ss = THREE.MathUtils.smoothstep;
  g.drinkTilt = ss(p, 0.3, 0.46) * (1 - ss(p, 0.68, 0.86));
  if (!g.drinkSipped && p > 0.5) {
    g.drinkSipped = true;
    g.fatigue = Math.max(0, g.fatigue - 0.3);
    audio.sip();
  }
  lorry.setDrink?.(p);
  if (p >= 1) {
    g.drink = -1; lorry.setDrink?.(0);
    subs.hint(`Lukewarm coffee from the thermos. ${g.cups} ${g.cups === 1 ? 'cup' : 'cups'} left.`, 4);
  }
}

const paletteKeys = Object.keys(PALETTES);
function cyclePalette() {
  const next = paletteKeys[(paletteKeys.indexOf(pixel.paletteKey) + 1) % paletteKeys.length];
  applyPalette(next);
  subs.hint('Palette: ' + PALETTES[next].name, 2);
}
function applyPalette(key) {
  pixel.setPalette(key);
  const c = PALETTES[key].colors;
  const root = document.documentElement.style;
  root.setProperty('--ink', c[0]);
  root.setProperty('--paper', c[c.length - 1]);
  root.setProperty('--mid', c[Math.floor(c.length / 2)]);
}
applyPalette('teal');

// ---------- Looking at things in the cab ----------
// Whatever is under the centre of the view shows a prompt; E or left click uses it.
const interactables = [
  { mesh: lorry.controls.radio, key: 'R', label: () => `CB radio: ${g.radio ? 'on' : 'off'}`, use: () => toggleRadio() },
  { mesh: lorry.controls.wipers, key: 'F', label: () => `Wipers: ${lorry.wipersOn ? 'on' : 'off'}`, use: () => toggleWipers() },
  { mesh: lorry.controls.lights, key: 'H', label: () => `High beams: ${lorry.highBeams ? 'on' : 'off'}`, use: () => toggleBeams() },
  { mesh: lorry.controls.window, key: 'Q', label: () => (g.window ? 'Wind window up' : 'Wind window down'), use: () => toggleWindow() },
  { mesh: lorry.controls.thermos, key: 'C', label: () => (g.cups ? `Coffee (${g.cups} left)` : 'Thermos (empty)'), use: () => drinkCoffee() },
  { mesh: lorry.controls.card, key: 'E', label: () => 'Read the card', use: () => showCard(true) },
  { mesh: lorry.controls.mirrorL, key: 'SPACE', label: () => 'Hold to focus on the mirror', use: null },
  { mesh: lorry.controls.mirrorR, key: 'SPACE', label: () => 'Hold to focus on the mirror', use: null },
];
const raycaster = new THREE.Raycaster();
raycaster.layers.set(LAYER_MAIN_ONLY);
raycaster.far = 3.2;
const centre = new THREE.Vector2(0, 0);
let looking = null;
function updateLook() {
  raycaster.setFromCamera(centre, lorry.camera);
  const hits = raycaster.intersectObjects(interactables.map((i) => i.mesh), false);
  looking = hits.length ? interactables.find((i) => i.mesh === hits[0].object) : null;
  const el = $('prompt');
  if (looking && g.crashT <= 0 && g.micro <= 0) {
    el.innerHTML = `<b>${looking.use ? `[${looking.key}]` : looking.key}</b> ${looking.label()}${looking.use && looking.key !== 'E' ? ' <i>or E / click</i>' : ''}`;
    el.hidden = false;
  } else el.hidden = true;
  $('dot').classList.toggle('on', !!looking);
}
function interact() { if (looking?.use) looking.use(); }
function showCard(on) {
  $('card').hidden = !on;
  g.reading = on;
}

// ---------- Simulation ----------
const tmp = new THREE.Vector3();
function step(dt) {
  g.time += dt;
  const control = g.micro <= 0 && g.crashT <= 0;

  // Crash blackout: the world waits, then puts Ray back on the road.
  if (g.crashT > 0) {
    g.crashT -= dt;
    if (g.crashT <= 0) {
      const back = g.history[Math.max(0, g.history.length - 24)] ?? g.s - 120;
      placeOnLane(back);
      g.speed = 14;
      g.history.length = 0;
      traffic.reset();
      subs.say('MARGE', CRASH_LINES[Math.min(g.crashes - 1, CRASH_LINES.length - 1)]);
    }
    return;
  }

  // Steering: holding A/D turns the wheel gradually; it self-centres when released.
  let target = control ? (keys.KeyA || keys.ArrowLeft ? 1 : 0) - (keys.KeyD || keys.ArrowRight ? 1 : 0) : 0;
  if (g.autopilot && control) { // testing aid only: hold the lane
    const want = roadYaw(g.s + 15) + (g.lat - LANE) * 0.08;
    target = THREE.MathUtils.clamp((want - g.yaw) * 6 - g.steer * 0.5, -1, 1);
  }
  if (target) g.steer = THREE.MathUtils.clamp(g.steer + target * dt * (g.drink >= 0 ? 0.55 : 1.2), -1, 1); // one hand while drinking
  else g.steer -= Math.sign(g.steer) * Math.min(Math.abs(g.steer), dt * 1.8);
  // Fatigue drift: the lorry wanders when Ray is tired.
  const drift = g.fatigue > 0.45 ? Math.sin(g.time * 0.41) * Math.sin(g.time * 0.17 + 1.3) * (g.fatigue - 0.45) * 0.55 : 0;
  const steer = THREE.MathUtils.clamp(g.steer + drift, -1, 1);

  // Throttle and brakes. During a microsleep the foot stays where it was.
  if (control) g.throttle = keys.KeyW || keys.ArrowUp ? 1 : 0;
  const brake = control && (keys.KeyS || keys.ArrowDown) ? 1 : 0;
  let accel = g.throttle * 2.0 * (1 - g.speed / 30) - brake * 6.5 - 0.22 - g.speed * 0.004;
  if (g.offRoad) accel -= 1.2;
  g.speed = Math.max(0, g.speed + accel * dt);

  const delta = (steer * 0.32) / (1 + g.speed / 5);
  const yawRate = (g.speed * Math.tan(delta)) / 5;
  g.yaw += yawRate * dt;
  const fx = -Math.sin(g.yaw), fz = -Math.cos(g.yaw);
  g.x += fx * g.speed * dt;
  g.z += fz * g.speed * dt;
  g.s = -g.z;
  g.lat = lateralOf(g.x, g.z);
  g.offRoad = Math.abs(g.lat) > 3.4; // wheels on the shoulder / gravel

  g.histTimer -= dt;
  if (g.histTimer <= 0) { g.histTimer = 0.25; g.history.push(g.s); if (g.history.length > 60) g.history.shift(); }

  // Crashes: off the road or into another car.
  if (Math.abs(g.lat) > 7 || traffic.collides(g.s, g.lat)) crash();

  // Fatigue.
  let rate = 1 / 360;
  if (g.radio) rate *= 0.7;
  if (g.window) rate *= 0.5;
  g.fatigue += rate * dt;
  if (g.window) g.fatigue -= 0.003 * dt;
  if (g.speed < 0.5) {
    g.stoppedTime += dt;
    if (g.stoppedTime > 3) g.fatigue -= 0.04 * dt;
    if (g.stoppedTime > 4 && g.stoppedTime - dt <= 4) {
      g.stopEvents++;
      if (g.stopEvents === 1) subs.hint('The card on the dash says: 1. Do not stop.', 5);
    }
    if (g.stoppedTime > 9 && !g.knocked && (g.stopEvents === 1 || Math.random() < 0.5)) { g.knocked = true; audio.knock(); g.dread = 0.8; }
  } else { g.stoppedTime = 0; g.knocked = false; }
  g.fatigue = THREE.MathUtils.clamp(g.fatigue, 0, 1);

  // Blinks get longer and more frequent as fatigue rises.
  if (g.blinkT > 0) g.blinkT -= dt;
  else if (g.fatigue > 0.3 && Math.random() < (g.fatigue - 0.25) * 0.35 * dt) { g.blinkDur = 0.18 + g.fatigue * 0.6; g.blinkT = g.blinkDur; }
  // Microsleeps: seconds of road lost.
  if (g.micro > 0) { g.micro -= dt; if (g.micro <= 0) { g.look.pitch += 0.15; audio.ready && audio.tone({ freq: 160, to: 90, dur: 0.25, vol: 0.2 }); } }
  else if (g.fatigue > 0.8 && Math.random() < (g.fatigue - 0.78) * 0.2 * dt) g.micro = 1.6 + Math.random() * 1.2;

  g.glitchT = Math.max(0, g.glitchT - dt);
  g.dread = Math.max(0, g.dread - dt * 0.05);

  // Story beats.
  for (const b of BEATS) {
    if (g.done.has(b.id) || !b.when(g)) continue;
    g.done.add(b.id);
    b.say?.forEach(([who, text]) => subs.say(who, text));
    if (b.hint) subs.hint(b.hint, 8);
    b.run?.(g);
    if (b.after) setTimeout(() => b.after(g), 1000);
  }
  updateJune(dt);

  traffic.update(dt, g.s);
  road.update(g.s, g.time);

  // Place the lorry and its parts.
  lorry.group.position.set(g.x, 0, g.z);
  lorry.group.rotation.y = g.yaw;
  lorry.group.rotation.z = THREE.MathUtils.clamp(-yawRate * 0.05, -0.02, 0.02);
  lorry.wheelInner.rotation.z = g.steer * 2.4;
  updateDrink(dt);
  lorry.updateHands(dt);
  const shake = (g.speed / 28) * 0.004 + (g.offRoad ? 0.025 * Math.min(1, g.speed / 10) : 0);
  lorry.head.position.set(EYE.x + (Math.random() - 0.5) * shake, EYE.y + (Math.random() - 0.5) * shake, EYE.z);
  // Tipping the head back to drink: up and slightly to the side, away from the road.
  lorry.head.rotation.set(g.look.pitch + g.drinkTilt * 0.62, g.look.yaw * (1 - g.drinkTilt * 0.5), g.drinkTilt * 0.08);
  // Focus: hold right mouse or Space to narrow the view (for reading mirrors and signs).
  const fov = keys.Focus || keys.Space ? 30 : 68;
  if (Math.abs(lorry.camera.fov - fov) > 0.1) { lorry.camera.fov += (fov - lorry.camera.fov) * Math.min(1, dt * 8); lorry.camera.updateProjectionMatrix(); }

  updateLook();
  const wiper = lorry.updateGlass(dt, g.speed, 1, yawRate * g.speed);
  if (wiper === 'end' || wiper === 'top') audio.wiperThunk();
  rain.update(dt, lorry.group.position, fx * g.speed, fz * g.speed, fx, fz);

  const clock = g.glitchT > 0 || g.crashT > 0 ? '2:47' : clockText();
  lorry.drawDashboard(dt, { kmh: g.speed * 3.6, clock, clockGlitch: g.glitchT > 0, km: g.km, highBeams: lorry.highBeams, wipers: lorry.wipersOn, radio: g.radio, window: g.window });
}

function clockText() {
  const mins = 72 + Math.floor(g.time / 4); // starts at 1:12, one game minute every 4 seconds
  const h = Math.floor(mins / 60) % 12 || 12, m = mins % 60;
  return `${h}:${String(m).padStart(2, '0')}`;
}

function crash() {
  g.crashT = 2.8; g.crashes++;
  g.speed = 0; g.micro = 0;
  audio.crash();
}

// June appears in a mirror once, the first time Ray checks one after KM 110.1, then is gone.
function updateJune(dt) {
  if (g.juneT === -1 && g.km > 110.1) {
    const lookingRight = g.look.yaw < -0.5, lookingLeft = g.look.yaw > 0.8;
    if (lookingRight || lookingLeft) {
      const p = roadPoint(g.s - 16, lookingRight ? 5.3 : -5.3);
      june.position.set(p.x, 0, p.z);
      june.rotation.y = roadYaw(g.s);
      june.visible = true;
      g.juneT = 0;
      g.dread = 1;
      audio.sting();
    }
  } else if (g.juneT >= 0 && june.visible) {
    g.juneT += dt;
    const stillLooking = g.look.yaw < -0.35 || g.look.yaw > 0.6;
    if ((!stillLooking && g.juneT > 0.6) || g.juneT > 6) june.visible = false;
  }
}

// ---------- Render ----------
function render() {
  const u = pixel.uniforms;
  u.uTime.value = g.time;
  // Eyelids: blink curve, fully shut in a microsleep.
  let lid = 0;
  if (g.blinkT > 0) lid = Math.sin((1 - g.blinkT / g.blinkDur) * Math.PI);
  if (g.micro > 0) lid = 1;
  u.uBlink.value = lid;
  u.uBlack.value = g.crashT > 0 ? 1 : 0;
  // Glare from an oncoming car's headlights.
  let glare = 0;
  if (traffic.active) {
    traffic.lampWorld(tmp);
    const d = tmp.distanceTo(lorry.group.position);
    tmp.project(lorry.camera);
    if (tmp.z < 1 && Math.abs(tmp.x) < 1.2 && Math.abs(tmp.y) < 1.2) {
      glare = Math.pow(THREE.MathUtils.clamp(1 - d / 220, 0, 1), 2) * 0.9;
      u.uGlare.value.set(tmp.x * 0.5 + 0.5, tmp.y * 0.5 + 0.5, glare);
    }
  }
  if (!glare) u.uGlare.value.z = 0;

  lorry.renderMirrors(renderer, scene);
  pixel.render(scene, lorry.camera);
}

function resize() {
  renderer.setSize(innerWidth, innerHeight);
  lorry.camera.aspect = innerWidth / innerHeight;
  lorry.camera.updateProjectionMatrix();
  pixel.setSize(innerWidth, innerHeight);
}
addEventListener('resize', resize);
resize();
road.update(g.s, g.time);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!g.paused) {
    step(dt);
    subs.update(dt, (line, seconds) => {
      if (line.who === 'MARGE') audio.voice(seconds, 1);
      else if (line.who === 'RADIO' && g.radio) audio.voice(seconds, 0.8);
    });
    audio.update(dt, { ...g, speed: g.speed, throttle: g.throttle, offRoad: g.offRoad, muffled: g.micro > 0 || g.crashT > 0, voice: subs.speaking, dread: g.dread });
  } else if (!g.started) {
    // Attract mode behind the title screen: the lorry rolls on by itself.
    g.time += dt;
    g.s += 12 * dt;
    placeOnLane(g.s);
    lorry.group.position.set(g.x, 0, g.z);
    lorry.group.rotation.y = g.yaw;
    road.update(g.s, g.time);
    lorry.updateGlass(dt, 12, 1);
    rain.update(dt, lorry.group.position, -Math.sin(g.yaw) * 12, -Math.cos(g.yaw) * 12, -Math.sin(g.yaw), -Math.cos(g.yaw));
    lorry.drawDashboard(dt, { kmh: 43, clock: '1:12', km: g.km });
  }
  updateHud();
  $('debug').textContent = `km/h ${(g.speed * 3.6).toFixed(0)}  km ${g.km.toFixed(2)}  lane ${g.lat.toFixed(2)}  fatigue ${g.fatigue.toFixed(2)}  cups ${g.cups}  look ${g.look.yaw.toFixed(2)}  chunks ${road.chunks.size}`;
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// For automated testing.
window.__game = { g, keys, start, lorry, pixel, applyPalette, scene, THREE, traffic, placeOnLane, interact, updateLook };

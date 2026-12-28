// 2:47: the drive down Route 9, the night's deliveries, and the walk to each door.
import * as THREE from 'three';
import { Road, roadPoint, roadYaw, lateralOf, kmAt, CHUNK } from './road.js';
import { Lorry, EYE, LAYER_MIRROR_ONLY, LAYER_MAIN_ONLY } from './lorry.js';
import { Rain } from './rain.js';
import { PixelPass, PALETTES } from './pixel.js';
import { Audio } from './audio.js';
import { Traffic } from './traffic.js';
import { BEATS, CRASH_LINES, RAY, Subtitles } from './story.js';
import { Places, PLACES, DROPS_PER_NIGHT } from './places.js';
import { OnFoot } from './onfoot.js';
import { NIGHT, TONIGHT, NIGHTS, FLAGS, setFlag, completeNight, goToNight, reached, resetSave } from './night.js';
import { DONE2, DONE_RAY, SIGN_OFF } from './story2.js';
import { installNightly } from './nightly.js';
import { installCoop } from './coop.js';
import { UI } from './ui.js';

const $ = (id) => document.getElementById(id);

// ---------- Renderer and scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(innerWidth, innerHeight);
$('game').appendChild(renderer.domElement);
// Is the browser drawing with the graphics card, or in software on the CPU? Software renderers
// say so in the renderer name; if it is one of them, the start screen asks for acceleration.
{
  const gl = renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name)) $('gpu-warn').hidden = false;
  window.__gpu = name;
}

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x020405);
scene.fog = new THREE.FogExp2(0x020405, TONIGHT.fog);
scene.add(new THREE.HemisphereLight(0x1c2a36, 0x050403, 0.35));

const pixel = new PixelPass(renderer, 240);
const road = new Road(scene);
const lorry = new Lorry(scene);
const rain = new Rain(scene, TONIGHT.rain);
const traffic = new Traffic(scene);
const places = new Places(scene);
const foot = new OnFoot(scene);
const audio = new Audio();
const subs = new Subtitles($('who'), $('line'), $('hint'));
const ui = new UI();

// June: a woman in a white dress with long black hair hanging over her face. The same figure
// stands on the verge in the headlights, and (as June proper) only ever in the mirrors.
function makeWoman(layer, glow = 0x3a3a36, fog = true) {
  const f = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xe8e6de, roughness: 0.9, emissive: glow, fog });
  const skin = new THREE.MeshStandardMaterial({ color: 0xcfcac0, roughness: 0.8, emissive: new THREE.Color(glow).multiplyScalar(0.7), fog });
  const hair = new THREE.MeshStandardMaterial({ color: 0x08080a, roughness: 1, fog });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); f.add(m); return m; };
  add(new THREE.CylinderGeometry(0.17, 0.32, 1.25, 10), white, 0, 0.66, 0);        // long white dress to the ankles
  add(new THREE.CylinderGeometry(0.15, 0.17, 0.32, 10), white, 0, 1.42, 0);        // shoulders and chest
  for (const x of [-0.2, 0.2]) add(new THREE.CapsuleGeometry(0.045, 0.5, 3, 6), skin, x, 1.15, 0);   // arms hanging straight down
  add(new THREE.SphereGeometry(0.11, 10, 8), skin, 0, 1.68, 0);                     // head
  add(new THREE.BoxGeometry(0.26, 0.75, 0.1), hair, 0, 1.4, 0.07);                  // hair down the back to the waist
  add(new THREE.BoxGeometry(0.25, 0.66, 0.05), hair, 0, 1.47, -0.12);               // hair hanging over the face, to the chest: no face to see
  add(new THREE.SphereGeometry(0.12, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), hair, 0, 1.7, 0);   // crown
  f.traverse((o) => o.layers.set(layer));
  f.userData.ghost = true;
  f.visible = false;
  scene.add(f);
  return f;
}
const june = makeWoman(LAYER_MIRROR_ONLY, 0x8a8880, false);   // (pale in the dark beside the trailer, where no lamp reaches)
june.scale.setScalar(1.06);

// ---------- Game state ----------
const LANE = -1.8; // keep left: the left-hand lane (Malaysia / UK)
const START_S = 60;
const g = {
  time: 0, s: START_S, x: 0, z: 0, yaw: 0, speed: 20, steer: 0, throttle: 0,
  lat: LANE, fatigue: 0.15, cups: 3, radio: false, window: false, windowFresh: 1, offRoad: false,
  stoppedTime: 0, stopEvents: 0, knocked: false,
  blinkT: 0, blinkDur: 0, micro: 0, crashT: 0, crashes: 0, glitchT: 0, dread: 0,
  history: [], histTimer: 0, done: new Set(), paused: true, started: false,
  night: NIGHT, flags: FLAGS, clockShift: 0, kmShift: null, indoor: 0,
  juneT: NIGHT === 1 ? -1 : -2, figureS: 0, gpsGlitchT: 0, creepT: 25, lastCreep: '', look: { yaw: 0, pitch: 0 }, drink: -1, drinkTilt: 0, drinkSipped: false,
  startS: START_S,
  onFoot: false, dropsDone: 0, drop: null, fade: null, auto: null, transit: null, radioStatic: false, scanT: 0, canExit: false,
  get dist() { return this.s - this.startS; },
  get km() { return kmAt(this.s); },
  // What the dashboard and the sat-nav say the kilometre is (on Night 4 they stop agreeing with the road).
  get kmShown() { return this.kmShift ? this.kmShift(this.km) : this.km; },
  mirrorJune() { if (this.juneT === -2 || !june.visible) this.juneT = -1; },
  clockGlitch(sec) { this.glitchT = sec; this.dread = Math.max(this.dread, 0.6); audio.glitchBuzz(sec); },
  // Ray says something, once a night. A reaction (now) goes in ahead of anything still waiting
  // to be said; otherwise he keeps quiet while someone else is talking.
  rayDone: new Set(),
  ray(key, now = false) {
    if (this.rayDone.has(key) || !RAY[key]) return;
    if (!now && (subs.speaking || subs.queue.length)) return;
    this.rayDone.add(key);
    if (now) subs.queue.unshift({ who: 'RAY', text: RAY[key] }); else subs.say('RAY', RAY[key]);
  },
  vergeFigure() { this.figureS = this.s + 165; this.figureSeen = false; },
  gpsGlitch(sec) {
    this.gpsGlitchT = sec; this.dread = Math.max(this.dread, 0.5);
    if (audio.ready) for (let i = 0; i < 3; i++) audio.tone({ freq: 1400, to: 900, dur: 0.12, vol: 0.03, type: 'square', when: i * 0.18 });   // the phone's chime, bent
    lorry.nav.timer = 0;   // redraw now
  },
  staticBurst() { audio.ready && (audio.play('static', { vol: 0.9, offset: Math.random() * 9, dur: 1.2 }) || audio.burst({ freq: 2500, type: 'bandpass', q: 0.6, dur: 1.2, vol: 0.4 })); },
  creep(kind) { audio.creep(kind); this.lastCreep = kind; this.creepT = Math.max(this.creepT, 14); },
  // The Calder payphone, rung and never answered, rings him on the phone on his dash instead.
  phoneCall() { this.call = { t: 0, rings: 0, state: 'ringing' }; this.dread = Math.max(this.dread, 0.7); },
  calderUnanswered: false, call: null, ending: null, deliveredAt: {},
};
function placeOnLane(s) {
  const p = roadPoint(s, LANE);
  g.s = s; g.x = p.x; g.z = p.z; g.yaw = roadYaw(s); g.steer = 0;
}
placeOnLane(START_S);

// ---------- Volume ----------
// One overall volume, set from the start/pause screens or with - and =, remembered between visits.
const volSliders = [...document.querySelectorAll('.vol input')];
function setVolume(pct, announce = false) {
  pct = Math.round(Math.min(100, Math.max(0, pct)) / 5) * 5;
  audio.setVolume(pct / 100);
  for (const el of volSliders) { el.value = pct; el.nextElementSibling.textContent = pct; }
  try { localStorage.setItem('247.volume', pct); } catch {}
  if (announce) subs.hint(`Volume ${pct}%`, 1.5);
}
for (const el of volSliders) {
  el.addEventListener('input', () => setVolume(+el.value));
  // Using the slider shouldn't count as "click to start".
  for (const ev of ['click', 'mousedown', 'pointerdown']) el.parentElement.addEventListener(ev, (e) => e.stopPropagation());
}
setVolume(+(localStorage.getItem('247.volume') ?? 80));

// ---------- Input ----------
const keys = {};
addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'Minus' || e.code === 'Equal') { setVolume(audio.volume * 100 + (e.code === 'Minus' ? -10 : 10), g.started); return; }
  if (ui.open) { ui.key(e); e.preventDefault(); return; }
  if (e.repeat || !g.started) return;
  if (g.onFoot) {   // out of the cab, its switches are out of reach
    switch (e.code) {
      case 'KeyE': interact(); break;
      case 'KeyT': foot.setTorch(!foot.torchOn); audio.click(); break;
      case 'KeyV': takePhoto(); break;
      case 'KeyP': cyclePalette(); break;
      case 'Backquote': $('debug').hidden = !$('debug').hidden; break;
    }
    return;
  }
  // The passenger can reach the dash too: the switch is thrown in the driver's cab (and comes
  // back from there), and the coffee is poured for the driver.
  if (g.guest && ['KeyF', 'KeyR', 'KeyH', 'KeyC'].includes(e.code)) { if (!g.onFoot && g.net?.live) passCtl(e.code); return; }
  if (g.guest && e.code === 'KeyQ') return;   // (the driver's own window)
  switch (e.code) {
    case 'KeyF': toggleWipers(); break;
    case 'KeyR': toggleRadio(); break;
    case 'KeyH': toggleBeams(); break;
    case 'KeyQ': toggleWindow(); break;
    case 'KeyE': if (g.reading) showCard(false); else interact(); break;
    case 'Escape': if (g.reading) showCard(false); break;
    case 'KeyC': drinkCoffee(); break;
    case 'KeyV': takePhoto(); break;
    case 'KeyP': cyclePalette(); break;
    case 'Backquote': $('debug').hidden = !$('debug').hidden; break;
  }
  if (e.code === 'Tab') e.preventDefault();
});
addEventListener('keyup', (e) => { keys[e.code] = false; if (e.code === 'KeyE' && held) { held.release?.(); held = null; } });
addEventListener('mouseup', (e) => { if (e.button === 0 && held) { held.release?.(); held = null; } });
addEventListener('mousedown', (e) => {
  if (e.button === 2) keys.Focus = true;
  if (e.button === 0 && g.started && document.pointerLockElement === renderer.domElement) { if (ui.open) ui.click(); else if (g.reading) showCard(false); else interact(); }
});
addEventListener('mouseup', (e) => { if (e.button === 2) keys.Focus = false; });
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== renderer.domElement) return;
  if (g.transit?.cam) { g.transit.dyaw -= e.movementX * 0.0022; g.transit.dpitch = THREE.MathUtils.clamp(g.transit.dpitch - e.movementY * 0.0022, -0.8, 0.8); return; }
  if (g.onFoot) { foot.look(e.movementX, e.movementY); return; }
  g.look.yaw = THREE.MathUtils.clamp(g.look.yaw - e.movementX * 0.0022, -2.0, 2.0);
  g.look.pitch = THREE.MathUtils.clamp(g.look.pitch - e.movementY * 0.0022, -0.9, 0.6);
});

// The start screen: which night this is, and a row to pick another from.
$('start-sub').innerHTML = `Night ${NIGHT}: ${TONIGHT.title}`;
$('tasks-title').textContent = `Night ${NIGHT} \u00b7 deliveries`;
document.title = `2:47 \u00b7 Night ${NIGHT}`;
for (const n of [1, 2, 3, 4, 5]) {
  const b = document.createElement('button');
  b.textContent = n; b.title = `Night ${n}: ${NIGHTS[n].title}`;
  b.className = n === NIGHT ? 'on' : n > reached() ? 'far' : '';
  b.addEventListener('click', (e) => { e.stopPropagation(); if (n !== NIGHT && !g.guest) goToNight(n, g.roomQuery?.() ?? ''); });
  $('nights').appendChild(b);
}
for (const ev of ['click', 'mousedown', 'pointerdown']) $('nights').addEventListener(ev, (e) => e.stopPropagation());
const CRUISE = 20;   // m/s, 72 km/h
const SETTINGS = { autoDrive: (() => { try { return localStorage.getItem('247-autodrive') === '1'; } catch { return false; } })() };
// Settings on the first screen: auto drive, always on (remembered).
{
  const b = $('set-auto'), show = () => { b.textContent = SETTINGS.autoDrive ? 'ON' : 'OFF'; b.classList.toggle('on', SETTINGS.autoDrive); };
  b.addEventListener('click', () => { SETTINGS.autoDrive = !SETTINGS.autoDrive; try { localStorage.setItem('247-autodrive', SETTINGS.autoDrive ? '1' : '0'); } catch {} show(); });
  for (const ev of ['click', 'mousedown', 'pointerdown']) $('settings').addEventListener(ev, (e) => e.stopPropagation());
  show();
}

function start() {
  if (g.net?.on && !g.started && !g.mayStart()) return;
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
function toggleRadio() { lorry.act('radio', () => { g.radio = !g.radio; g.radioStatic = false; lorry.setRadioLight(g.radio); audio.click(); }); }
function toggleBeams() { lorry.act('beams', () => { lorry.setHighBeams(!lorry.highBeams); audio.click(); }); }
function toggleWindow() {
  lorry.act('window', () => {
    g.window = !g.window;
    lorry.windowTarget = g.window ? 1 : 0;   // the glass winds down (or up) over ~2 s; see lorry.animWindow
    const left = Math.max(0.3, Math.abs(lorry.windowTarget - lorry.windowOpen) * 2.2);
    if (audio.ready) {   // the window motor's hum, then a soft thunk as it stops
      audio.burst({ freq: 220, type: 'bandpass', q: 6, dur: left, vol: 0.08, attack: 0.08 });
      audio.burst({ freq: 140, dur: 0.12, vol: 0.18, when: left });
    }
  });
}

// Drinking takes a few seconds: the left hand leaves the wheel, brings the paper cup up,
// Ray tips his head back to drink (losing sight of the road), then puts it back.
const DRINK = 3.6;

// Bottom-left status panel: lit lamps for what's on, plus the controls.
let hudKey = '';
function updateHud() {
  const state = [lorry.highBeams, lorry.wipersOn, g.radio, g.window, g.cups, g.drink >= 0, $('start').hidden, g.onFoot, foot.torchOn, foot.carrying, g.drop?.stage].join();
  if (state === hudKey) return;
  hudKey = state;
  $('hud').hidden = !$('start').hidden;
  $('hud-cab').hidden = g.onFoot;
  $('hud-foot').hidden = !g.onFoot;
  $('hud-beam').classList.toggle('on', !!lorry.highBeams);
  $('hud-wipers').classList.toggle('on', !!lorry.wipersOn);
  $('hud-radio').classList.toggle('on', !!g.radio);
  $('hud-window').classList.toggle('on', !!g.window);
  $('hud-coffee').classList.toggle('on', g.cups > 0 && g.drink < 0);
  $('hud-cups').textContent = g.drink >= 0 ? 'Drinking...' : g.cups ? `Coffee ${g.cups}` : 'Coffee empty';
  $('hud-torch').classList.toggle('on', foot.torchOn);
  $('hud-parcel').classList.toggle('on', foot.carrying);
  $('hud-task').textContent = !g.drop ? 'Parcel' : g.drop.stage === 'out' ? 'Parcel: in the back' : g.drop.stage === 'carrying' ? `Parcel: to ${g.drop.place.def.dropLabel ?? 'the slot'}` : 'Delivered';
}
// Top left: tonight's deliveries in order, the one in hand broken into steps, and a fatigue bar.
// Places come from PLACES, so a new delivery shows up here by itself. A place may name where its
// parcel goes with `dropLabel` (default "the slot").
const esc = (t) => t.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
let tasksKey = '', fatigueShown = -1;
function updateTasks() {
  const tonight = PLACES.filter((p) => !p.end).sort((a, b) => a.drop - b.drop);
  const stage = g.drop?.place?.def && g.dropsDone < g.drop.place.def.drop ? g.drop.stage : null;
  const key = [$('start').hidden, g.dropsDone, stage, tonight.length, g.taskKey ?? ''].join();
  if (key !== tasksKey) {
    tasksKey = key;
    $('tasks').hidden = !$('start').hidden;
    const items = tonight.map((p) => {
      const done = g.dropsDone >= p.drop, now = !done && tonight.find((q) => g.dropsDone < q.drop) === p;
      let html = `<li class="${done ? 'done' : now ? 'now' : ''}"><span>${esc(p.name)}</span><i>KM ${(p.shownKm ?? p.km).toFixed(p.shownKm ? 0 : 1)}</i></li>`;
      if (now && stage) {
        const steps = [['out', 'Take the parcel from the back'], ['carrying', `Deliver it to ${esc(p.dropLabel ?? 'the slot')}`], ['back', 'Back to the lorry']];
        const at = steps.findIndex(([s]) => s === stage);
        html += steps.map(([, text], i) => `<li class="step${i === at ? ' now' : ''}"${i < at ? ' style="opacity:.35;text-decoration:line-through"' : ''}><span>${text}</span></li>`).join('');
      }
      return html;
    });
    const yard = PLACES.find((p) => p.end);
    if (yard && tonight.length && g.dropsDone >= tonight[tonight.length - 1].drop) items.push(`<li class="now"><span>Back to the north yard. Do not stop.</span><i>KM ${yard.km.toFixed(1)}</i></li>`);
    for (const extra of g.extraTasks?.() ?? []) items.push(extra);
    $('tasks-list').innerHTML = items.join('');
  }
  // Fatigue: pale while awake, amber once he starts drifting, red and flickering near sleep.
  const f = Math.round(g.fatigue * 100);
  if (f !== fatigueShown) {
    fatigueShown = f;
    $('fatigue-fill').style.width = `${f}%`;
    $('fatigue').className = g.fatigue > 0.8 ? 'drowsy' : g.fatigue > 0.45 ? 'tired' : '';
  }
}

// Auto drive: the lorry keeps its lane and its speed by itself, but only while he asks it to:
// holding Space (or the right mouse button), drinking from the thermos, or with "Auto drive"
// switched on in the settings on the first screen. Otherwise the wheel is entirely his: near an
// edge there is a rumble-strip buzz as a warning, and nothing takes the wheel.
const EDGE_START = 2.4, EDGE_FULL = 3.1;   // |lateral| in metres; the shoulder starts at 3.4
function laneAssist(dt) {
  g.latV = g.prevLat === undefined ? 0 : (g.lat - g.prevLat) / Math.max(dt, 1e-3);
  g.prevLat = g.lat;
  if (g.speed < 1 || g.auto || g.transit || g.onFoot) { g.assistK = 0; return { k: 0, steer: 0 }; }
  const ahead = g.lat + THREE.MathUtils.clamp(g.latV, -6, 6) * 1.1;
  const focusing = keys.Focus || keys.Space;
  const edge = THREE.MathUtils.clamp((Math.max(Math.abs(g.lat), Math.abs(ahead)) - EDGE_START) / (EDGE_FULL - EDGE_START), 0, 1);
  const k = g.autoDrive ? 1 : 0;
  // Steer for a point down the road, back toward our lane (the same law the test autopilot uses).
  const want = roadYaw(g.s + 15) + (g.lat - LANE) * 0.08;
  const steer = THREE.MathUtils.clamp((want - g.yaw) * 6 - g.steer * 0.5, -1, 1);
  // Rumble strip: a buzz through the cab while the edge assist is pulling.
  g.rumbleT = (g.rumbleT ?? 0) - dt;
  if (!k && edge > 0.15 && g.rumbleT <= 0 && audio.ready) {
    g.rumbleT = 0.09;
    audio.burst({ freq: 70, dur: 0.07, vol: 0.35 * edge, pan: g.lat < 0 ? -0.6 : 0.6 });
  }
  g.assistK = k;
  return { k, steer };
}

const CTL = { KeyF: () => toggleWipers(), KeyR: () => toggleRadio(), KeyH: () => toggleBeams(), KeyC: () => drinkCoffee() };
let passT = 0;
function passCtl(code) {
  const now = performance.now(); if (now - passT < 500) return; passT = now;
  if (code === 'KeyC') { if ((g.host?.cu ?? 1) <= 0) { subs.hint('The thermos is empty.'); return; } subs.hint('You pour him a coffee.', 3); }
  audio.click();
  g.fire('ctl', code);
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
  { mesh: lorry.controls.radio, key: 'R', label: () => `Radio: ${g.radio ? 'on' : 'off'}`, use: () => toggleRadio() },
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
const PASS = { R: 'KeyR', F: 'KeyF', H: 'KeyH', C: 'KeyC' };
function updateLook() {
  raycaster.setFromCamera(centre, lorry.camera);
  const hits = raycaster.intersectObjects(interactables.map((i) => i.mesh), false);
  looking = hits.length ? interactables.find((i) => i.mesh === hits[0].object) : null;
  // (the passenger works the dash through the driver's cab: see passCtl)
  if (g.guest && looking && !looking.shared) looking = PASS[looking.key] ? { ...looking, label: looking.key === 'C' ? () => 'Pour him a coffee' : looking.label, use: () => passCtl(PASS[looking.key]) } : null;
  const el = $('prompt');
  const awake = g.crashT <= 0 && g.micro <= 0 && !g.fade && !g.transit;
  const focusing = keys.Focus || keys.Space;   // zoomed in on a mirror or sign: keep the view clear
  if (g.cut?.prompt) { el.innerHTML = g.cut.prompt; el.hidden = false; }
  else if (g.guest && g.peerMicro) { el.innerHTML = '<b>[E]</b> Shake him awake!'; el.hidden = false; }
  else if (focusing || g.cut) el.hidden = true;
  else if (looking && awake) {
    if (looking.when && !looking.when()) { el.hidden = true; $('dot').classList.remove('on'); return; }
    el.innerHTML = `<b>${looking.use ? `[${looking.key}]` : looking.key}</b> ${looking.label()}${looking.use && looking.key !== 'E' ? ' <i>or E / click</i>' : ''}`;
    el.hidden = false;
  } else if (g.pullIn && awake && g.speed < 4) {
    // On a forecourt: once the lorry has stopped he can climb down.
    el.innerHTML = g.canExit ? '<b>[E]</b> Get out' : 'Stop the lorry to get out';
    el.hidden = false;
  } else el.hidden = true;
  $('dot').classList.toggle('on', !!looking);
}
// ---------- The passenger's camera ----------
// In a two-player game the passenger carries a camera (V). A photograph of a parcel where it was
// left is proof of delivery; a photograph with her in it is worth more. The points are the
// pair's, kept for the night and shown on the end card.
const SHOT = { DELIVERY: 100, GHOST: 250 };
const photo = { t: 0, n: 0, score: 0, drops: new Set(), ghosts: new Map(), ray: new THREE.Raycaster(), v: new THREE.Vector3(), w: new THREE.Vector3() };
const flashEl = document.createElement('div');
flashEl.style.cssText = 'position:fixed;inset:0;background:#fff;opacity:0;pointer-events:none;z-index:25;';
document.body.appendChild(flashEl);
function inFrame(cam, world, maxDist) {
  const d = cam.getWorldPosition(photo.w).distanceTo(world);
  if (d > maxDist) return 0;
  const n = photo.v.copy(world).project(cam);
  return n.z < 1 && Math.abs(n.x) < 0.8 && Math.abs(n.y) < 0.85 ? d : 0;
}
// Nothing solid between the lens and the point (glass, rain and glows do not count).
function clearTo(cam, world, dist, self) {
  const from = cam.getWorldPosition(photo.w);
  photo.ray.set(from, photo.v.copy(world).sub(from).normalize());
  photo.ray.far = dist - 0.6; photo.ray.layers.mask = cam.layers.mask; photo.ray.camera = cam;
  for (const h of photo.ray.intersectObjects(scene.children, true)) {
    const o = h.object, m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!o.isMesh || !m || m.transparent || m.opacity < 1 || m.blending === THREE.AdditiveBlending) continue;
    let p = o, vis = true, mine = false;
    for (; p; p = p.parent) { if (!p.visible) vis = false; if (p === self || p === lorry.group) mine = true; }
    if (vis && !mine && o.getWorldScale(new THREE.Vector3()).x > 0.01) return false;
  }
  return true;
}
function ghostsInFrame(cam) {
  const out = [];
  scene.traverse((o) => {
    if (!o.userData.ghost) return;
    for (let p = o; p; p = p.parent) if (!p.visible) return;
    if (o.getWorldScale(photo.v).x < 0.3) return;
    let mesh = null, alpha = 0;
    o.traverse((c) => { if (c.isMesh || c.isSprite) { mesh ??= c; alpha = Math.max(alpha, c.material.opacity ?? 1); } });
    if (!mesh || alpha < 0.25 || !cam.layers.test(mesh.layers)) return;
    const at = o.getWorldPosition(new THREE.Vector3()); if (!o.isMesh) at.y += 1.4 * o.getWorldScale(photo.v).y;
    const d = inFrame(cam, at, 90);
    if (d && clearTo(cam, at, d, o)) out.push(o);
  });
  return out;
}
function takePhoto() {
  if (!g.guest || !g.net?.live || g.transit || g.fade || ui.open) return;
  const now = performance.now();
  if (now - photo.t < 1800) return;
  photo.t = now;
  const cam = g.onFoot ? foot.camera : lorry.camera;
  cam.updateMatrixWorld(true);
  if (audio.ready) { audio.click(); audio.burst({ freq: 3200, type: 'highpass', dur: 0.06, vol: 0.5 }); audio.tone({ freq: 2400, to: 5200, dur: 0.9, vol: 0.015, when: 0.1 }); }
  flashEl.style.transition = 'none'; flashEl.style.opacity = '0.85';
  requestAnimationFrame(() => { flashEl.style.transition = 'opacity 0.5s'; flashEl.style.opacity = '0'; });
  let pts = 0; const got = [];
  for (const o of ghostsInFrame(cam)) {
    if (now - (photo.ghosts.get(o.uuid) ?? -1e9) < 20000) { got.push('her again (already on the roll)'); continue; }
    photo.ghosts.set(o.uuid, now); pts += SHOT.GHOST; got.push(`HER +${SHOT.GHOST}`);
  }
  const d = g.drop;
  if (g.onFoot && d && d.stage === 'back' && d.place.slot && !photo.drops.has(d.place.def.id)) {
    const at = d.place.toWorld(d.place.slot.clone());
    if (inFrame(cam, at, 9)) { photo.drops.add(d.place.def.id); pts += SHOT.DELIVERY; got.push(`proof of delivery +${SHOT.DELIVERY}`); }
  }
  g.fire('photo', { pts, what: got.join(', ') });
}
g.photo = photo;
// The night's rating, for two players: what the photographs would prove. Every delivery proven is
// the middle of the scale; anything of her lifts it.
function photoLine() {
  if (!g.net?.on && !photo.n) return '';
  const need = Math.max(1, PLACES.filter((p) => !p.end).length) * SHOT.DELIVERY, sc = photo.score;
  const rating = sc <= 0 ? 'NO EVIDENCE' : sc < need ? 'CIRCUMSTANTIAL' : sc < need + SHOT.GHOST ? 'EVERY DROP ON FILE' : sc < need + SHOT.GHOST * 3 ? 'HARD TO EXPLAIN AWAY' : 'UNDENIABLE';
  const tail = sc <= 0 ? 'Nobody will believe a word of it.' : sc < need ? 'Not every delivery was photographed.' : sc < need + SHOT.GHOST ? 'The round is proven. Nothing else is.' : sc < need + SHOT.GHOST * 3 ? 'There is someone in these photographs.' : 'She is in every frame that matters.';
  return `Photographs: ${photo.n} \u00b7 Evidence: ${sc} points\nRating: ${rating}\n${tail}`;
}

function interact() {
  if (g.cut?.onUse) { g.cut.onUse(); return; }
  if (g.fade || g.transit) return;
  if (g.onFoot) { if (ui.open) return; const t = footTarget; if (t) { t.use(); if (t.hold) held = t; } return; }
  if (g.guest && g.peerMicro) { g.fire('wake'); return; }
  if (looking?.use && (!looking.when || looking.when())) looking.use();
  else if (g.canExit) (g.guest ? g.guestOut() : getOut());
}
function showCard(on) {
  $('card').hidden = !on;
  g.reading = on;
}

// ---------- Simulation ----------
const tmp = new THREE.Vector3();
function step(dt) {
  g.time += dt;
  updateFade(dt);
  if (g.scanT > 0 && (g.scanT -= dt) <= 0) $('scanner').hidden = true;
  if (lorry.updateDoor(dt)) audio.door();   // the thunk as it latches
  if (g.transit?.cam) { stepTransit(dt); return; }
  if (g.onFoot) { stepFoot(dt); return; }
  if (g.transit) updateTransit(dt);
  if (g.auto) g.micro = 0;   // (the pull-in is not the moment to nod off)
  const awake = g.micro <= 0 && g.crashT <= 0 && !g.fade;
  // His hands and feet are his own unless the lorry is being put on a forecourt for him, or
  // he is half out of the door.
  const control = awake && !g.auto && !g.transit && !g.cut && !g.guest && !g.waitPeer;

  // Crash blackout: the world waits, then puts Ray back on the road.
  if (g.crashT > 0) {
    g.crashT -= dt;
    if (g.crashT <= 0) {
      const back = g.history[Math.max(0, g.history.length - 24)] ?? g.s - 120;
      placeOnLane(back);
      g.speed = 14;
      g.history.length = 0;
      traffic.reset();
      if (NIGHT < 5) { subs.say('MARGE', CRASH_LINES[Math.min(g.crashes - 1, CRASH_LINES.length - 1)]); if (g.crashes === 1) subs.say('RAY', RAY.crash); }
    }
    return;
  }

  // Steering: holding A/D turns the wheel gradually; it self-centres when released.
  let target = control ? (keys.KeyA || keys.ArrowLeft ? 1 : 0) - (keys.KeyD || keys.ArrowRight ? 1 : 0) : 0;
  if (g.autopilot && control) { // testing aid only: hold the lane
    const want = roadYaw(g.s + 15) + (g.lat - (g.autoLane ?? LANE)) * 0.08;
    target = THREE.MathUtils.clamp((want - g.yaw) * 6 - g.steer * 0.5, -1, 1);
  }
  // Auto drive, while it is asked for (see laneAssist): the lane is kept for him.
  g.autoDrive = control && !g.auto && (keys.Focus || keys.Space || g.drink >= 0 || SETTINGS.autoDrive);
  const assist = laneAssist(dt);
  if (assist.k > 0 && !g.auto && !g.transit) target = THREE.MathUtils.lerp(target, assist.steer, assist.k);
  // Coming up on a drop: the lorry is pulled in for him (see autoPullIn).
  if (!g.auto && control) {
    const p = places.ahead(g.s, g.dropsDone);
    if (p && !p.def.noAuto && p.park.s - g.s < Math.max(145, (g.speed * g.speed) / (2 * AUTO_BRAKE) + 45)) {
      g.auto = { place: p, s0: g.s, lat0: g.lat, parked: false };
      subs.hint(`Pulling in at ${p.def.name}\u2026`, 7);
    }
  }
  const auto = g.auto && awake && !g.transit ? autoPullIn(g.auto) : null;
  if (auto) target = auto.steer;
  // A scripted stretch (g.cut): the lorry is driven for him, along a lane at a speed.
  const cut = g.cut;
  if (cut) {
    const want = roadYaw(g.s + 15) + (g.lat - (cut.lane ?? LANE)) * 0.08;
    target = cut.steer ?? THREE.MathUtils.clamp((want - g.yaw) * 6 - g.steer * 0.5, -1, 1);
    if (cut.look) { const k = Math.min(1, dt * (cut.look.k ?? 3)); g.look.yaw += (cut.look.yaw - g.look.yaw) * k; g.look.pitch += (cut.look.pitch - g.look.pitch) * k; }
  }
  if (target) g.steer = THREE.MathUtils.clamp(g.steer + target * dt * (g.drink >= 0 && !assist.k ? 0.55 : auto ? 1.5 : assist.k ? 1.5 + 4 * assist.k : 1.2), -1, 1); // one hand while drinking
  else g.steer -= Math.sign(g.steer) * Math.min(Math.abs(g.steer), dt * 1.8);
  // Fatigue drift: the lorry wanders when Ray is tired.
  const drift = (g.auto ? 0 : g.fatigue > 0.45 ? Math.sin(g.time * 0.41) * Math.sin(g.time * 0.17 + 1.3) * (g.fatigue - 0.45) * 0.55 : 0) * (1 - assist.k);
  const steer = THREE.MathUtils.clamp(g.steer + drift, -1, 1);

  // Throttle and brakes. During a microsleep the foot stays where it was.
  if (control) g.throttle = keys.KeyW || keys.ArrowUp ? 1 : 0;
  const brake = control && (keys.KeyS || keys.ArrowDown) ? 1 : 0;
  let accel = g.throttle * 2.0 * (1 - g.speed / 30) - brake * 6.5 - 0.22 - g.speed * 0.004;
  if (g.offRoad) accel -= 1.2;
  // Auto drive holds the speed too, unless he has a foot on a pedal: the speed he was doing when
  // it took over, or (always on) a steady cruise.
  if (g.autoDrive) {
    if (g.cruise === undefined) g.cruise = SETTINGS.autoDrive ? CRUISE : Math.max(g.speed, 8);
    // (Always on: braking to a stand keeps it stood, at a house or for somebody on the verge, until he pulls away.)
    if (SETTINGS.autoDrive) { if (brake && g.speed < 0.6) g.stood = true; if (g.throttle) g.stood = false; g.cruise = g.stood ? 0 : CRUISE; }
    if (g.throttle || brake) { if (!SETTINGS.autoDrive) g.cruise = Math.max(g.speed, 0); }
    else { accel = THREE.MathUtils.clamp((g.cruise - g.speed) * 1.2, -2.5, 1.6); if (g.offRoad) accel -= 1.2; g.throttle = accel > 0.1 ? 0.5 : 0.15; }
  } else g.cruise = undefined;
  if (auto) { accel = auto.accel; g.throttle = accel > 0.2 ? 0.5 : 0; }
  if (cut) { accel = THREE.MathUtils.clamp(((cut.v ?? 0) - g.speed) * (cut.gain ?? 2), -(cut.brake ?? 7), 2.6); g.throttle = accel > 0.2 ? 0.7 : 0; }
  g.speed = Math.max(0, g.speed + accel * dt);
  if (g.transit || (g.auto?.parked) || g.waitPeer) { g.speed = 0; g.throttle = 0; }

  const delta = (steer * 0.32) / (1 + g.speed / 5);
  const yawRate = (g.speed * Math.tan(delta)) / 5;
  g.yaw += yawRate * dt;
  const fx = -Math.sin(g.yaw), fz = -Math.cos(g.yaw);
  g.x += fx * g.speed * dt;
  g.z += fz * g.speed * dt;
  if (g.guest) g.netFollow(dt);   // (the passenger's lorry is wherever the driver's is)
  g.s = -g.z;
  g.lat = lateralOf(g.x, g.z);
  g.offRoad = Math.abs(g.lat) > 3.4; // wheels on the shoulder / gravel

  g.histTimer -= dt;
  if (g.histTimer <= 0) { g.histTimer = 0.25; g.history.push(g.s); if (g.history.length > 60) g.history.shift(); }

  // Delivery places: on a forecourt the verge is somewhere to park, not a ditch.
  const here = places.at(g.s, g.lat);
  const z = here?.zone;
  g.pullIn = here && !here.def.end && !g.noStop && g.dropsDone < here.def.drop && g.s > z.s0 && g.s < z.s1 && g.lat > z.d0 && g.lat < z.d1 ? here : null;
  g.canExit = !!g.pullIn && g.speed < 0.5 && awake && !g.transit && (!g.auto || g.auto.parked) && !lorry.handsBusy && g.drink < 0 && (!g.guest || g.peerParked);

  // Crashes: off the road (or into the shop front), or into another car.
  if (!cut && !g.guest && ((here ? g.lat < -(here.def.crashDepth ?? 13) : Math.abs(g.lat) > 7) || (TONIGHT.traffic && traffic.collides(g.s, g.lat)))) crash();

  // Fatigue.
  let rate = 1 / 150;   // wide awake to asleep in about two and a half minutes
  if (g.radio) rate *= 0.7;
  // The cold air off an open window wakes him up, but he gets used to it within a minute.
  // Closed, the window "recharges" over two minutes, so flapping it gains nothing.
  g.windowFresh = THREE.MathUtils.clamp(g.windowFresh + (g.window ? -dt / 60 : dt / 120), 0, 1);
  const cold = g.window ? g.windowFresh : 0;
  rate *= 1 - 0.5 * cold;
  if (cut || g.calm || g.guest) rate = 0;
  g.fatigue += rate * dt;
  g.fatigue -= 0.003 * cold * dt;
  if (g.speed < 0.5) {
    g.stoppedTime += dt;
    if (g.stoppedTime > 3) g.fatigue -= 0.04 * dt;
    if (here) g.stoppedTime = Math.min(g.stoppedTime, 3.5);   // a drop is the one place he is meant to stop
    if (g.stoppedTime > 4 && g.stoppedTime - dt <= 4) {
      g.stopEvents++;
      if (g.stopEvents === 1) subs.hint('The card on the dash says: 1. Do not stop.', 5);
    }
    if (g.stoppedTime > 9 && !g.knocked && (g.stopEvents === 1 || Math.random() < 0.5)) { g.knocked = true; audio.knock(); g.dread = 0.8; }
  } else { g.stoppedTime = 0; g.knocked = false; }
  g.fatigue = THREE.MathUtils.clamp(g.fatigue, 0, 1);

  // Blinks get longer and more frequent as fatigue rises.
  if (g.blinkT > 0) g.blinkT -= dt;
  else if (!g.guest && g.fatigue > 0.3 && Math.random() < (g.fatigue - 0.25) * 0.35 * dt) { g.blinkDur = 0.18 + g.fatigue * 0.6; g.blinkT = g.blinkDur; }
  // Microsleeps: seconds of road lost.
  if (g.micro > 0) { g.micro -= dt; if (g.micro <= 0) { g.look.pitch += 0.15; audio.ready && audio.tone({ freq: 160, to: 90, dur: 0.25, vol: 0.2 }); } }
  else if (!g.guest && !g.auto && !g.transit && !cut && g.fatigue > 0.8 && Math.random() < (g.fatigue - 0.78) * 0.2 * dt) g.micro = 1.6 + Math.random() * 1.2;

  g.glitchT = Math.max(0, g.glitchT - dt);
  g.dread = Math.max(0, g.dread - dt * 0.05);

  runBeats();
  updateJune(dt);
  updateFigure();
  updateCreeps(dt);
  updateCall(dt);
  updateEnding(dt);

  if (TONIGHT.traffic) traffic.update(dt, g.s);
  road.update(g.s, g.time);
  places.update(g.s, g.time);
  g.nightly?.(dt);

  // Place the lorry and its parts.
  lorry.group.position.set(g.x, 0, g.z);
  lorry.group.rotation.y = g.yaw;
  lorry.group.rotation.z = THREE.MathUtils.clamp(-yawRate * 0.05, -0.02, 0.02);
  lorry.wheelInner.rotation.z = g.steer * 2.4;
  g.afterPlace?.();
  updateDrink(dt);
  lorry.updateHands(dt);
  const shake = (g.speed / 28) * 0.004 + (g.offRoad ? 0.025 * Math.min(1, g.speed / 10) : 0);
  lorry.head.position.set((g.guest ? -EYE.x : EYE.x) + (Math.random() - 0.5) * shake, EYE.y + (Math.random() - 0.5) * shake, EYE.z);
  // Tipping the head back to drink: up and slightly to the side, away from the road.
  lorry.head.rotation.set(g.look.pitch + g.drinkTilt * 0.62, g.look.yaw * (1 - g.drinkTilt * 0.5), g.drinkTilt * 0.08);
  // Focus: hold right mouse or Space to narrow the view (for reading mirrors and signs).
  // (Space is also auto drive, so it only narrows the view when he has looked off the road, at a mirror or a sign.)
  const fov = cut?.fov ?? (keys.Focus || (keys.Space && Math.abs(g.look.yaw) > 0.3) ? 30 : 68);
  if (Math.abs(lorry.camera.fov - fov) > 0.1) { lorry.camera.fov += (fov - lorry.camera.fov) * Math.min(1, dt * 8); lorry.camera.updateProjectionMatrix(); }

  updateLook();
  const wiper = lorry.updateGlass(dt, g.speed, TONIGHT.rain, yawRate * g.speed);
  if (wiper === 'end' || wiper === 'top') audio.wiperThunk();
  g.indoor = 0; rain.mesh.visible = TONIGHT.rain > 0;
  rain.update(dt, lorry.group.position, fx * g.speed, fz * g.speed, fx, fz);

  const clock = g.glitchT > 0 || g.crashT > 0 ? '2:47' : clockText();
  updateNav(dt);
  lorry.drawDashboard(dt, { kmh: g.speed * 3.6, clock, clockGlitch: g.glitchT > 0, km: g.kmShown, highBeams: lorry.highBeams, wipers: lorry.wipersOn, radio: g.radio, window: g.window });
}

function runBeats() {
  for (const b of BEATS) {
    if (g.done.has(b.id) || !b.when(g)) continue;
    g.done.add(b.id);
    b.say?.forEach(([who, text]) => subs.say(who, text));
    if (b.hint) subs.hint(b.hint, 8);
    b.run?.(g);
    if (b.after) setTimeout(() => b.after(g), 1000);
  }
}

// ---------- Delivery stops: pulling in, out of the cab and back ----------
// The pull-in. From a little way up the road the lorry is slowed, steered across onto the
// forecourt and stopped in front of the shop; the player only looks. Returns what the wheel
// and the pedals should do this frame.
const AUTO_BRAKE = 1.8;   // m/s^2: an unhurried stop
const ease = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
function autoPullIn(a) {
  const park = a.place.park, rem = park.s - g.s;
  if (a.parked) return { steer: 0, accel: -6 };
  // The line to follow: settle into the lane, then drift across to the parking line.
  const line = (s) => LANE + (a.lat0 - LANE) * (1 - ease((s - a.s0) / 40))
    + (park.d - LANE) * ease((s - Math.max(a.s0, park.s - 84)) / (park.s - 16 - Math.max(a.s0, park.s - 84)));
  // Steer for a point on that line a little way ahead (pure pursuit), and turn the wheel
  // towards the lock that needs at the rate hands can manage.
  const L = THREE.MathUtils.clamp(g.speed * 1.1, 6, 22);
  const alpha = wrap(roadYaw(g.s + L * 0.5) + Math.atan2(g.lat - line(g.s + L), L) - g.yaw);
  const lock = Math.atan((2 * Math.sin(alpha) / L) * 5) * (1 + g.speed / 5) / 0.32;
  const steer = THREE.MathUtils.clamp((THREE.MathUtils.clamp(lock, -1, 1) - g.steer) * 6, -1, 1);
  // Speed: no faster than a steady stop at the mark allows, creeping the last metre.
  let v = Math.sqrt(2 * AUTO_BRAKE * Math.max(0, rem - 0.3));
  v = Math.min(v, Math.max(g.speed, 9));
  if (rem > 0.35) v = Math.max(v, 0.9); else v = 0;
  const accel = THREE.MathUtils.clamp((v - g.speed) * 2.5, -6.5, 1.4);
  if (rem <= 0.35 && g.speed < 0.15) { a.parked = true; g.speed = 0; }
  return { steer: rem > 0.35 ? steer : 0, accel };
}

// A short dip to black for a change of viewpoint; `then` runs while it is dark. (Kept for
// anything that needs it; getting out and in are done with the door and a camera move.)
function fadeThrough(then, dur = 0.7) { g.fade = { t: 0, dur, then }; }
function updateFade(dt) {
  const f = g.fade;
  if (!f) return;
  f.t += dt;
  if (f.then && f.t >= f.dur / 2) { f.then(); f.then = null; }
  if (f.t >= f.dur) g.fade = null;
}

// Getting out and in. g.transit runs it:
//   out:  reach (hand to the handle) -> swing (door opens, he turns to it) -> climb (camera
//         goes out of the seat, over the step and down) -> on foot
//   in:   climb (up from wherever he stands, into the seat) -> shut (hand pulls the door to)
// The climb uses the walker's camera, moved along a path in the lorry's own frame.
const CLIMB = [new THREE.Vector3().copy(EYE), new THREE.Vector3(1.22, 2.4, 0.06), new THREE.Vector3(1.72, 2.02, 0.22), new THREE.Vector3(2.05, 1.65, 0.3)];
const CLIMB_OUT = 1.8, CLIMB_IN = 1.7;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
function climbPoint(pts, t, out) {
  // Catmull-Rom through the points.
  const n = pts.length - 1, f = Math.min(n - 1e-6, Math.max(0, t * n)), i = Math.floor(f), u = f - i;
  const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n, i + 2)];
  const c = (a, b, c2, d) => 0.5 * (2 * b + (c2 - a) * u + (2 * a - 5 * b + 4 * c2 - d) * u * u + (3 * b - a - 3 * c2 + d) * u * u * u);
  return out.set(c(p0.x, p1.x, p2.x, p3.x), c(p0.y, p1.y, p2.y, p3.y), c(p0.z, p1.z, p2.z, p3.z));
}

function getOut() {
  const place = g.pullIn;
  if (!place || !g.canExit || g.transit) return;
  const tr = g.transit = { kind: 'out', phase: 'reach', t: 0, last: 0, place, cam: false, dyaw: 0, dpitch: 0 };
  $('prompt').hidden = true;
  // His right hand goes to the handle and pulls; the door swings when it gets there.
  lorry.act('door', () => {
    lorry.doorTarget = 1;
    audio.click();
    audio.ready && audio.burst({ freq: 500, dur: 0.16, vol: 0.4 });
    tr.phase = 'swing'; tr.t = 0;
  });
}

function getIn() {
  if (g.transit) return;
  marker.visible = false;
  // From where he stands, up over the step and into the seat.
  const from = lorry.group.worldToLocal(foot.rig.position.clone());
  g.transit = { kind: 'in', phase: 'climb', t: 0, last: 0, cam: true, dyaw: 0, dpitch: 0,
    pts: [from, CLIMB[2].clone().lerp(from, 0.25), CLIMB[1], CLIMB[0]], yaw0: foot.yaw, pitch0: foot.pitch };
  foot.left.visible = false;
  footTarget = null;
  $('prompt').hidden = true; $('dot').classList.remove('on');
}

// The parts of a transit that happen in the seat (the lorry's own camera).
function updateTransit(dt) {
  const tr = g.transit;
  tr.t += dt;
  if (tr.kind === 'out' && tr.phase === 'reach') {
    if (tr.t > 2.5) g.transit = null;   // (the hand never got there)
  } else if (tr.kind === 'out' && tr.phase === 'swing') {
    // He turns towards the opening as it comes.
    g.look.yaw += (-1.0 - g.look.yaw) * Math.min(1, dt * 3.5);
    g.look.pitch += (-0.12 - g.look.pitch) * Math.min(1, dt * 3.5);
    if (lorry.doorOpen > 0.5) {
      // Out of the seat: the walker's camera takes over exactly where his head is.
      tr.phase = 'climb'; tr.t = 0; tr.cam = true;
      tr.yaw0 = g.yaw + g.look.yaw; tr.pitch0 = g.look.pitch;
      g.steer = 0; lorry.wheelInner.rotation.z = 0;
      lorry.group.rotation.z = 0;
      lorry.group.updateMatrixWorld(true);
      lorry.setDriver(false);
      foot.rig.visible = true; foot.right.visible = false; foot.left.visible = false; foot.beam.intensity = 0;
      foot.camera.fov = lorry.camera.fov; foot.camera.updateProjectionMatrix();
      placeClimb(tr, 0);
    }
  } else if (tr.kind === 'in' && tr.phase === 'shut') {
    // Done when the door has latched and his hand is back on the wheel.
    if (tr.t > 2.5 && !tr.pulled) { lorry.doorTarget = 0; tr.pulled = true; }
    if (tr.pulled && lorry.doorOpen === 0 && !lorry.handsBusy) { g.transit = null; backInCab(); }
  }
}

// Put the walker's camera at point t (0..1) of the climb.
const cp = new THREE.Vector3();
function placeClimb(tr, t) {
  const out = tr.kind === 'out';
  const e = ease(t);
  climbPoint(out ? CLIMB : tr.pts, e, cp);
  // Weight coming down on the step, and again on the ground (or pushing up off them).
  cp.y -= 0.05 * Math.sin(Math.PI * Math.min(1, Math.max(0, (e - 0.3) / 0.35))) ** 2 + 0.06 * Math.sin(Math.PI * Math.min(1, Math.max(0, (e - 0.68) / 0.32))) ** 2;
  const roll = 0.035 * Math.sin(e * Math.PI * 2) * (out ? 1 : -1);
  lorry.group.localToWorld(cp);
  // Out: he turns right, through the doorway, to face back along the trailer. In: round towards the road ahead.
  const yaw1 = out ? g.yaw - 2.75 : tr.yaw0 + wrap(g.yaw - 0.5 - tr.yaw0);   // (in: left looking at the door he is about to pull)
  const yaw0 = out ? g.yaw + Math.min(wrap(tr.yaw0 - g.yaw), 0.6) : tr.yaw0;
  const k = ease(out ? (t - 0.3) / 0.7 : (t - 0.25) / 0.75);
  tr.yaw = yaw0 + (yaw1 - yaw0) * k + tr.dyaw;
  tr.pitch = THREE.MathUtils.clamp(tr.pitch0 * (1 - k) + (out ? -0.3 * Math.sin(Math.PI * e) : 0.12 * Math.sin(Math.PI * e)) + tr.dpitch, -1.2, 1.2);
  foot.rig.position.copy(cp);
  foot.rig.rotation.set(tr.pitch, tr.yaw, roll);
  // The torch comes up as his feet reach the ground (and is put away on the way back in).
  const lamp = out ? ease((t - 0.25) / 0.3) : 1 - ease(t / 0.3);
  foot.right.visible = lamp > 0.02;
  foot.right.position.set(0.25, -0.24 - (1 - lamp) * 0.3, -0.46);
  foot.beam.intensity = foot.torchOn ? 90 * lamp : 0;
  foot.syncBeam();
}

// The climb itself, down or up.
function stepTransit(dt) {
  const tr = g.transit, out = tr.kind === 'out';
  tr.t += dt;
  const t = Math.min(1, tr.t / (out ? CLIMB_OUT : CLIMB_IN));
  placeClimb(tr, t);
  // Boots on the step and on the ground.
  for (const [at, vol] of out ? [[0.42, 0.22], [0.86, 0.34]] : [[0.2, 0.25], [0.55, 0.2]]) {
    if (t >= at && tr.last < at) audio.step(vol, 0.9, out && at > 0.8);
  }
  tr.last = t;
  if (!out && t > 0.7 && lorry.doorTarget === 1) lorry.doorTarget = 0.3;   // he draws the door after him

  if (t >= 1) {
    if (out) {
      g.transit = null;
      landOnFoot(tr);
    } else {
      // In the seat. The hand goes to the door and pulls it shut.
      tr.phase = 'shut'; tr.t = 0; tr.cam = false;
      g.onFoot = false;
      foot.leave();
      foot.right.visible = true;
      lorry.setDriver(true);
      g.look.yaw = THREE.MathUtils.clamp(wrap(tr.yaw - g.yaw), -2, 2); g.look.pitch = THREE.MathUtils.clamp(tr.pitch, -0.9, 0.6);
      g.stoppedTime = 0;
      lorry.act('door', () => { lorry.doorTarget = 0; tr.pulled = true; });
    }
  }

  worldIdle(dt, foot.rig.position);
}

function landOnFoot(tr) {
  const place = tr.place;
  g.onFoot = true; g.speed = 0; g.throttle = 0; g.steer = 0; g.canExit = false;
  if (!g.drop || g.drop.place !== place) g.drop = { place, stage: 'out', echo: [], quietT: 0, steps: 0, refYaw: 0 };
  // Solid things, and the edges of the plot, for the walker. The open door is one of them.
  lorry.group.updateMatrixWorld(true);
  const inv = lorry.group.matrixWorld.clone().invert();
  const pInv = place.local.matrixWorld.clone().invert();
  const dm = new THREE.Matrix4().compose(lorry.door.position, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 1.2), new THREE.Vector3(1, 1, 1)).premultiply(lorry.group.matrixWorld);
  g.drop.solids = [{ inv, fwd: lorry.group.matrixWorld.clone(), x0: -1.3, x1: 1.3, z0: -1.3, z1: 11.5 },
    { inv: dm.clone().invert(), fwd: dm, x0: -0.08, x1: 0.1, z0: 0, z1: 2.1 },
    // (each keeps its place's own box as prototype, so a place can move one or switch it off)
    ...place.colliders.map((c) => Object.assign(Object.create(c), { inv: pInv, fwd: place.local.matrixWorld.clone() }))];
  g.drop.bounds = { ...place.bounds, inv: pInv, fwd: place.local.matrixWorld.clone() };
  // (Wherever he stopped, the whole lorry and a walk round it are inside what he may walk on.)
  for (const [lx, lz] of [[-3.6, -4], [3.6, -4], [-3.6, 15.5], [3.6, 15.5]]) {
    v1.set(lx, 0, lz).applyMatrix4(lorry.group.matrixWorld).applyMatrix4(pInv);
    const bb = g.drop.bounds;
    bb.x0 = Math.min(bb.x0, v1.x); bb.x1 = Math.max(bb.x1, v1.x); bb.z0 = Math.min(bb.z0, v1.z); bb.z1 = Math.max(bb.z1, v1.z);
  }
  foot.enter(foot.rig.position.x, foot.rig.position.z, tr.yaw);
  foot.pitch = tr.pitch;
  foot.right.visible = true; foot.left.visible = foot.carrying;
  foot.place();
  $('dot').classList.remove('on');
  g.onLand?.();
  if (g.drop.stage === 'out') subs.hint('The parcel is in the back of the lorry.', 6);
}

// Door shut, hands on the wheel.
function backInCab() {
  const d = g.drop;
  if (d.stage === 'carrying' && !d.peerHas) { d.stage = 'out'; g.onDropEvent?.('return'); }   // the parcel goes back with him
  if (d.stage === 'back') {
    d.stage = 'done';
    g.dropsDone = d.place.def.drop;
    g.auto = null;   // the lorry is his again
    g.dread = Math.max(g.dread, 0.5);
    const def = d.place.def, last = def.drop >= DROPS_PER_NIGHT, next = PLACES.find((p) => p.drop === def.drop + 1);
    subs.hint(last ? (next ? `Night ${def.night} deliveries done. Pull out and drive on to the north yard, KM ${next.km.toFixed(1)}.` : 'Delivered. Pull out and drive on.')
      : `Drop ${def.drop} of ${DROPS_PER_NIGHT} done. Pull out and drive on: ${next ? next.name + `, KM ${next.km.toFixed(1)}` : 'the next one'}.`, 9);
    if (d.place.silentDone) { /* (nobody on the line tonight) */ }
    else for (const line of (NIGHT === 1 ? DONE_LINES : DONE2[NIGHT])[def.drop - 1]?.(g, d) ?? ["Got your scan, hon."]) subs.say('MARGE', line);
    const reply = DONE_RAY[NIGHT]?.[def.drop - 1];
    if (reply) subs.say('RAY', RAY[reply]);
    const extra = d.place.doneLine?.(g);
    if (extra) subs.say('MARGE', extra);
    g.afterDrop?.(d);
  } else subs.hint(`The parcel for ${d.place.def.name} is still in the back.`, 6);
}

// What Marge says as each of the night's scans comes in.
const DONE_LINES = [
  (g) => [g.radioStatic ? "Got your scan, hon. That's one down. ...Lot of static on your end, though. You leave that radio on?" : "Got your scan, hon. One down, two to go.",
    "Next up's the Ashby house, 'bout a kilometre and a half on."],
  () => ["Got your scan, hon. ...Huh. Says here somebody signed for it. That machine's playin' up again.", "One more, then. The old Calder petrol station, 'bout a kilometre and a half on."],
  () => ["Got your scan, hon. That's all three. Now you go easy on the way back, y'hear?"],
];

// The world carrying on around a lorry that is standing with its engine running.
function worldIdle(dt, at, fx = 0, fz = -1) {
  runBeats();
  if (TONIGHT.traffic) traffic.update(dt, g.s);
  road.update(g.s, g.time);
  places.update(g.s, g.time);
  g.nightly?.(dt);
  lorry.updateHands(dt);
  const wiper = lorry.updateGlass(dt, 0, TONIGHT.rain, 0);
  if ((wiper === 'end' || wiper === 'top') && at.distanceTo(lorry.group.position) < 6) audio.wiperThunk();
  rain.update(dt, at, 0, 0, fx, fz);
  const clock = g.glitchT > 0 ? '2:47' : clockText();
  updateNav(dt);
  lorry.drawDashboard(dt, { kmh: 0, clock, clockGlitch: g.glitchT > 0, km: g.kmShown, highBeams: lorry.highBeams, wipers: lorry.wipersOn, radio: g.radio, window: g.window });
}

// Things he can use on foot: [E] works on whichever he is standing at and facing.
let footTarget = null, held = null;
const NOKEYS = {};
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
function footTargets() {
  const d = g.drop, list = [];
  const at = (local, obj) => obj.localToWorld(v1.copy(local)).clone();
  if (d.stage === 'out') list.push({ p: at(new THREE.Vector3(0, 0, 11.4), lorry.group), reach: 2.0, label: 'Take parcel', use: takeParcel });
  if (d.stage === 'carrying' && !d.peerHas) {
    // A place can keep its drop shut until something has been done (a puzzle): `locked` is then
    // what the prompt says instead, and nothing is delivered.
    const locked = d.place.locked?.(d);
    list.push({ p: at(d.place.slot, d.place.local), reach: d.place.slotReach ?? 1.9, label: locked || (d.place.targetLabel ?? 'Scan & deliver'), use: locked ? () => d.place.onLocked?.(footCtx) : deliver, floor: d.place.slotFloor });
  }
  // Anything else the place has to offer just now (a telephone that is ringing).
  for (const t of d.place.targets?.(d) ?? []) list.push({ p: at(t.local, d.place.local), reach: t.reach, label: t.label, floor: t.floor, hold: t.hold, release: t.release && (() => t.release(footCtx)), use: () => t.use(footCtx) });
  if (g.lorryGone) return list;
  if (g.guest) list.push({ p: at(g.guestDoor, lorry.group), reach: 1.7, label: 'Get in', use: g.guestIn });
  else list.push({ p: at(new THREE.Vector3(1.3, 0, 0.1), lorry.group), reach: 1.7, label: 'Get in', use: getIn });
  return list;
}
// Where to go next on foot: a small amber chevron bobbing over it. The back of the lorry for
// the parcel, then the drop, then the cab door. Seen through grass and walls, and the same size
// at any distance; gone once he is close enough to use it.
const marker = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 16;
  const x = c.getContext('2d');
  const chevron = (col, o) => { x.fillStyle = col; x.beginPath(); x.moveTo(2 - o, 4 - o); x.lineTo(14 + o, 4 - o); x.lineTo(8, 13 + o); x.closePath(); x.fill(); };
  chevron('#1a1410', 1.5); chevron('#ffb43a', 0);
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, depthWrite: false, sizeAttenuation: false, fog: false, transparent: true }));
  m.scale.set(0.065, 0.065, 1); m.renderOrder = 10; m.visible = false;
  scene.add(m);
  return m;
})();
function updateMarker() {
  const d = g.drop;
  marker.visible = false;
  if (!d || !g.onFoot || g.fade) return;
  const back = d.stage === 'back' && d.place.waypointBack?.(d, foot);
  const goal = back ? d.place.local.localToWorld(v1.copy(back).setY(d.place.waypointY?.(d, foot) ?? 0)) : d.stage === 'out' ? lorry.group.localToWorld(v1.set(0, 0, 11.4))
    : d.stage === 'carrying' ? d.place.local.localToWorld(v1.copy(d.place.waypoint?.(d, foot) ?? d.place.slot).setY((d.place.waypointY?.(d, foot) ?? 0)))
    : d.stage === 'back' ? lorry.group.localToWorld(v1.set(1.3, 0, 0.1)) : null;
  if (!goal) return;
  const dist = Math.hypot(goal.x - foot.pos.x, goal.z - foot.pos.z);
  if (dist < 2.6 || d.place.noMarker) return;
  marker.position.set(goal.x, goal.y + 1.9 + Math.sin(g.time * 3.2) * 0.12, goal.z);
  marker.visible = true;
}
function takeParcel() {
  g.drop.stage = 'carrying';
  foot.setCarrying(true);
  audio.door(); audio.rustle();
  subs.hint(`Parcel for ${g.drop.place.def.name}. ${g.drop.place.dropHint ?? 'Slot by the shutter.'}`, 6);
  g.onDropEvent?.('take');
}
function deliver() {
  const d = g.drop, def = d.place.def;
  d.stage = 'back'; d.steps = 0; d.refYaw = foot.yaw;
  foot.setCarrying(false);
  audio.rustle(); audio.beep();
  g.deliveredAt[def.drop] = clockText();
  $('scan-text').innerHTML = d.place.scanText?.(clockText()) ?? `<b>Delivered</b>\n${clockText()} AM\n${def.name}\nNight ${def.night} \u00b7 ${def.drop}/${DROPS_PER_NIGHT}`;
  $('scanner').hidden = false;
  g.scanT = 5;
  d.place.onDeliver?.(footCtx);
  g.onDropEvent?.('deliver');
}

function stepFoot(dt) {
  const d = g.drop;
  updateMarker();
  const walking = !g.fade && foot.update(dt, ui.open || g.frozen ? NOKEYS : keys, d.solids, d.bounds);
  const fwd = foot.forward(v2);

  // Prompt for whatever he is standing at and facing.
  footTarget = null;
  for (const t of footTargets()) {
    const dx = t.p.x - foot.pos.x, dz = t.p.z - foot.pos.z, dist = Math.hypot(dx, dz);
    if (t.floor !== undefined && t.floor !== foot.floor) continue;
    // (Of several in reach, the one he is facing most squarely; nearness settles a tie.)
    const facing = (dx * fwd.x + dz * fwd.z) / (dist || 1), score = facing - dist * 0.06;
    if (dist < t.reach && facing > 0.25 && (!footTarget || score > footTarget.score)) footTarget = { ...t, dist, score };
  }
  const el = $('prompt');
  if (ui.open) footTarget = null;
  // Something he was holding (a lever, a switch) is let go when he steps away or looks off it.
  if (held && (!footTarget || footTarget.label !== held.label)) { held.release?.(); held = null; }
  if (footTarget && !g.fade) { el.innerHTML = `<b>[E]</b> ${footTarget.hold ? 'Hold: ' : ''}${footTarget.label}`; el.hidden = false; } else el.hidden = true;
  $('dot').classList.toggle('on', !!footTarget);

  // The walk back. Something keeps pace, a step behind, and stops when he stops. If he turns
  // to look there is nothing there, and for a while no sound either.
  if (d.stage === 'back' && d.place.follow !== false) {
    const turn = Math.atan2(Math.sin(foot.yaw - d.refYaw), Math.cos(foot.yaw - d.refYaw));
    if (d.steps < 3) d.refYaw = foot.yaw;   // (turning away from the slot to set off does not count)
    else if (Math.abs(turn) > 1.5) { d.quietT = 4; d.refYaw = foot.yaw; d.echo.length = 0; g.dread = Math.max(g.dread, 0.7); if (d.place.def.id === 'lims-store') g.ray('limTurn', true); }
    else d.refYaw += turn * Math.min(1, dt * 0.5);
    d.quietT = Math.max(0, d.quietT - dt);
    while (d.echo.length && d.echo[0].t <= g.time) { const e = d.echo.shift(); stepSound(e.ground, e.vol, 0.8, e.gravel); }
    // By the time he reaches the cab, the radio is on. He left it off.
    const cab = lorry.group.localToWorld(v1.set(1.3, 0, 0.1));
    if (!d.radioOn && d.place.def.id === 'lims-store' && d.steps > 3 && Math.hypot(cab.x - foot.pos.x, cab.z - foot.pos.z) < 9) {
      d.radioOn = true;
      g.radio = true; g.radioStatic = true;
      lorry.setRadioLight(true);
      setTimeout(() => g.ray('radioOn', true), 1600);
    }
  }

  // Whatever this place does while he is walking about it (see the builders' tick()).
  if (d.place.tick) {
    d.place.toLocal(v1.copy(foot.pos));
    footCtx.dt = dt; footCtx.d = d; footCtx.lx = v1.x; footCtx.lz = v1.z;
    d.place.tick(footCtx);
  }

  // Cold rain wakes him up a little: fatigue still climbs, but slowly. No microsleeps on his feet.
  g.fatigue = THREE.MathUtils.clamp(g.fatigue + (0.4 / 360) * dt, 0, 1);
  if (g.blinkT > 0) g.blinkT -= dt;
  else if (!g.guest && g.fatigue > 0.3 && Math.random() < (g.fatigue - 0.25) * 0.35 * dt) { g.blinkDur = 0.18 + g.fatigue * 0.6; g.blinkT = g.blinkDur; }
  g.glitchT = Math.max(0, g.glitchT - dt);
  g.dread = Math.max(0, g.dread - dt * 0.05);

  runBeats();
  if (TONIGHT.traffic) traffic.update(dt, g.s);
  road.update(g.s, g.time);
  places.update(g.s, g.time);
  g.nightly?.(dt);

  // The lorry waits with its engine running, lights on, wipers doing whatever they were doing.
  const wiper = lorry.updateGlass(dt, 0, TONIGHT.rain, 0);
  if ((wiper === 'end' || wiper === 'top') && foot.pos.distanceTo(lorry.group.position) < 6) audio.wiperThunk();
  g.indoor = d.place.indoor ? d.place.indoor(footCtx.lx, footCtx.lz, foot.floor) : 0;
  rain.mesh.visible = TONIGHT.rain > 0 && g.indoor < 0.5;
  rain.update(dt, foot.pos, 0, 0, fwd.x, fwd.z);
  const fov = keys.Focus || keys.Space ? 30 : 68;
  if (Math.abs(foot.camera.fov - fov) > 0.1) { foot.camera.fov += (fov - foot.camera.fov) * Math.min(1, dt * 8); foot.camera.updateProjectionMatrix(); }
  const clock = g.glitchT > 0 ? '2:47' : clockText();
  updateNav(dt);
  lorry.drawDashboard(dt, { kmh: 0, clock, clockGlitch: g.glitchT > 0, km: g.kmShown, highBeams: lorry.highBeams, wipers: lorry.wipersOn, radio: g.radio, window: g.window });
  return walking;
}
foot.onStep = () => {
  const d = g.drop;
  if (!d) return;
  const gravel = lateralOf(foot.pos.x, foot.pos.z) < -4.4;
  const ground = d.place.ground ? (d.place.toLocal(v1.copy(foot.pos)), d.place.ground(v1.x, v1.z)) : null;
  stepSound(ground, 0.3, 0.95 + Math.random() * 0.1, gravel);
  if (d.stage === 'back' && d.place.follow !== false && ++d.steps > 2 && d.quietT <= 0) d.echo.push({ t: g.time + 0.34, gravel, ground, vol: Math.min(0.26, 0.07 * (d.steps - 2)) });
};
// A footfall on whatever is underfoot: tarmac or gravel by default; a place may say otherwise.
function stepSound(ground, vol, pitch, gravel) {
  if (ground === 'grass' || ground === 'path') {
    audio.step(vol * 0.55, pitch * 0.8, false);
    audio.grass(vol * (ground === 'grass' ? 1.5 : 0.7), 0, pitch);
  } else if (ground === 'boards') audio.boards(vol);
  else audio.step(vol, pitch, gravel && ground !== 'concrete');
}
// What a place's tick() is handed: the game, the walker, sound and subtitles, where he is in
// the place's own frame (lx, lz), and two questions it can ask about a point in that frame.
const v3 = new THREE.Vector3(), v4 = new THREE.Vector3();
const footCtx = {
  g, foot, audio, subs, ui, dt: 0, d: null, lx: 0, lz: 0,
  // Two-player games: is there a second player, which one is this (0 hosts, 1 joined), and
  // where the other is standing in the place's frame ([{ lx, lz, floor }], empty when alone).
  coop: false, me: 0, others: [],
  // How far away it is, and where it lies from left (-1) to right (1) of the way he faces.
  hear(local) {
    const w = this.d.place.toWorld(v3.copy(local)), dx = w.x - foot.pos.x, dz = w.z - foot.pos.z, dist = Math.hypot(dx, dz) || 1;
    return { dist, pan: (dx * Math.cos(foot.yaw) - dz * Math.sin(foot.yaw)) / dist };
  },
  // Is it near the middle of his view?
  sees(local, cos = 0.8) {
    const w = this.d.place.toWorld(v3.copy(local)).sub(foot.rig.position).normalize();
    return w.dot(foot.camera.getWorldDirection(v4)) > cos;
  },
};

// The phone's sat-nav: where the lorry is, and the night's delivery if it is still to do.
function updateNav(dt, speed = g.speed) {
  const dest = PLACES.find((p) => p.drop > g.dropsDone) || null;
  if (g.gpsGlitchT > 0) {
    // The phone decides the lorry is somewhere else entirely, and has arrived at 41 Harrow Lane.
    g.gpsGlitchT -= dt;
    const s = g.s - 2600, p = roadPoint(s, 0);
    lorry.nav.update(dt, { s, x: p.x, z: p.z, yaw: roadYaw(s) + 2.2, speed: 0, mins: 72 + g.time / 4, dest: { name: '41 Harrow Lane', s: s + 4 }, glitch: true });
    return;
  }
  lorry.nav.update(dt, { s: g.s, x: g.x, z: g.z, yaw: g.yaw, speed, mins: 72 + g.time / 4, dest, call: g.call });
}

// The call. His own phone, on the dash, ringing with the old payphone's bell. Nobody touches
// it; it answers itself. Breathing, then her, then the line goes dead.
function updateCall(dt) {
  const c = g.call;
  if (!c || c.kind) return;   // (a call of another kind is run by whatever made it: see nightly.js)
  const was = c.t; c.t += dt;
  const hit = (at) => was < at && c.t >= at;
  if (c.state === 'ringing') {
    if (c.t >= c.rings * 2.4) { c.rings++; audio.ring(0.7, -0.25); lorry.nav.timer = 0; }
    if (c.rings > 3 && c.t > 8.2) { c.state = 'open'; c.t = 0; audio.lampClick(0.6); g.dread = Math.max(g.dread, 0.8); lorry.nav.timer = 0; }
  } else if (c.state === 'open') {
    if (hit(0.6)) audio.lineBreath(2.4);
    if (hit(3.2)) { subs.say('???', "...why didn't you pick up?"); subs.say('???', '...I can still see your lights.'); }
    if (c.t > 3.6 && !subs.speaking && !c.dead) { c.dead = true; c.t = 0; audio.lineDead(); audio.heartbeat(4, 0.9, 0.5); g.dread = 1; g.gpsGlitch(1.6); }
    if (c.dead && c.t > 0.7) g.ray('dashCall', true);
    if (c.dead && c.t > 1.6) { g.call = null; lorry.nav.timer = 0; }
  }
}

// ---------- The end of the night ----------
// Parked up in the north yard: Marge signs him off, the manifest comes up on its clipboard,
// and while he reads it a fourth line writes itself in. Then black, and the end card.
function updateEnding(dt) {
  if (!g.ending && g.auto?.parked && g.auto.place.def.end) {
    g.ending = { t: 0, stage: 0 };
    subs.say('MARGE', SIGN_OFF[NIGHT] ?? "That's you done, Ray. Leave the keys on the hook and go get some sleep. ...See you tomorrow night.");
  }
  const e = g.ending;
  if (!e || e.custom) return;
  e.t += dt;
  if (e.stage === 0 && e.t > 2 && !subs.speaking) {
    e.stage = 1; e.t = 0;
    const drops = PLACES.filter((p) => !p.end).sort((a, b) => a.drop - b.drop);
    $('manifest-meta').textContent = `Route 9 \u00b7 Night ${NIGHT} \u00b7 Driver: R. Cole`;
    $('manifest-list').innerHTML = drops.map((p) => `<li><span>${p.drop}. ${esc(p.name)}</span><i>\u2713 ${g.deliveredAt[p.drop] ?? ''}</i></li>`).join('');
    $('manifest').hidden = false;
    audio.rustle();
  } else if (e.stage === 1 && e.t > 3.2) {
    // Nobody wrote it. It writes itself.
    e.stage = 2; e.t = 0;
    const list = $('manifest-list');
    if (NIGHT === 2) {
      // Every time on the sheet is struck through and written again, in a hand that is not his.
      for (const li of list.children) { li.querySelector('i').style.textDecoration = 'line-through'; li.insertAdjacentHTML('afterend', '<li class="ink"><span>&nbsp;&nbsp;&nbsp;signed: J. Harrow</span><i>2:47</i></li>'); }
    } else if (NIGHT === 3) {
      list.insertAdjacentHTML('beforeend', FLAGS.stopped ? '<li class="ink"><span>Passenger: 1 (J. Harrow)</span><i>2:47</i></li>' : '<li class="ink"><span>3. 41 Harrow Lane: DID NOT STOP</span><i>2:47</i></li>');
    } else list.insertAdjacentHTML('beforeend', '<li class="ink"><span>4. 41 Harrow Lane</span><i>2:47</i></li>');
    if (audio.ready) { audio.play('sting', { vol: 0.9, verb: 0.4 }); audio.heartbeat(5, 0.9, 1); }
    g.clockGlitch(3.4);
    g.dread = 1;
  } else if (e.stage === 2 && e.t > 1.8 && !e.rayed) {
    e.rayed = true; g.ray(NIGHT === 1 ? 'manifest' : NIGHT === 2 ? 'n2manifest' : FLAGS.stopped ? 'hitchLight' : 'n3manifest', true);
  } else if (e.stage === 2 && e.t > 6.5) {
    e.stage = 3; e.t = 0;
    $('manifest').style.opacity = 0;
  } else if (e.stage === 3 && e.t > 1.4) {
    e.stage = 4;
    $('manifest').hidden = true;
    endNight();
  }
}
// The end card. By default the night is done and the next one is offered; an ending of the
// whole game passes its own words (and `final`, which offers Night 1 again with nothing kept).
function endNight({ sub, note, final = false } = {}, remote = false) {
  if (g.ended) return;
  g.ended = true;
  if (!remote) g.fire?.('end', { sub, note, final });
  $('end-sub').innerHTML = sub ?? `Night ${NIGHT}: ${TONIGHT.title} &middot; End`;
  $('end-note').textContent = note ?? '';
  if (photoLine()) $('end-note').textContent += ($('end-note').textContent ? '\n\n' : '') + photoLine();
  const next = $('next');
  if (final) { resetSave(); next.textContent = 'Drive Night 1 again'; next.onclick = () => goToNight(1, g.roomQuery?.() ?? ''); $('again').hidden = true; }
  else {
    completeNight();
    next.hidden = NIGHT >= 5;
    next.textContent = `Continue: Night ${NIGHT + 1}`;
    next.onclick = () => goToNight(NIGHT + 1, g.roomQuery?.() ?? '');
    $('again').textContent = `Drive Night ${NIGHT} again`;
  }
  if (g.guest && g.net?.on) { next.textContent = 'Waiting for the host to choose\u2026'; next.onclick = null; $('again').hidden = true; }
  $('endcard').hidden = false;
  g.noPause = true;   // (letting go of the mouse is not a pause now)
  document.exitPointerLock?.();
  if (audio.ready) audio.out.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.8);
}
g.endNight = endNight;
$('again').addEventListener('click', () => goToNight(NIGHT, g.roomQuery?.() ?? ''));

function clockText() {
  const mins = TONIGHT.start + g.clockShift + Math.floor(g.time / 4); // one game minute every 4 seconds
  const h = Math.floor(mins / 60) % 12 || 12, m = mins % 60;
  return `${h}:${String(m).padStart(2, '0')}`;
}

function crash() {
  g.fire?.('crash');
  g.crashT = 2.8; g.crashes++;
  g.speed = 0; g.micro = 0; g.auto = null;
  audio.crash();
}

// A woman in white with long black hair on the left verge ahead, lit by the headlights. It is gone
// when Ray gets close, or the moment he blinks.
const figure = makeWoman(0, 0x9a988f, false);   // (pale through the rain, where the fog takes everything else, and brighter still in the headlights)
figure.scale.setScalar(1.3);
{
  // A pale haze about her, in the rain.
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const x = c.getContext('2d'), grd = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  grd.addColorStop(0, 'rgba(255,255,255,0.9)'); grd.addColorStop(0.5, 'rgba(255,255,255,0.25)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = grd; x.fillRect(0, 0, 32, 32);
  const haze = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color: 0xdfe6ea, transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  haze.position.set(0, 1.0, 0); haze.scale.set(2.2, 3.4, 1);   // (seen from far off as a pale smudge on the verge, before she is a shape)
  figure.add(haze);
}
function updateFigure() {
  if (!g.figureS) { figure.visible = false; return; }
  const ahead = g.figureS - g.s;
  if (ahead < 16 || (ahead < 45 && g.blinkT > 0) || g.micro > 0 || g.onFoot) {
    figure.visible = false; g.figureS = 0;
    if (ahead < 60) { g.dread = Math.max(g.dread, 0.7); audio.vanish(); if (g.figureSeen) setTimeout(() => g.ray('verge1', true), 700); }
    return;
  }
  const p = roadPoint(g.figureS, -3.7);   // on the very edge of the road, just past the white line
  figure.position.set(p.x, 0, p.z);
  figure.rotation.y = roadYaw(g.figureS) + Math.PI * 0.92;   // facing the oncoming lorry, a little toward the road
  figure.visible = true;
  // The first moment she is in the lights: a low swell under everything, so the eye goes there.
  if (!g.figureSeen && ahead < 150) {
    g.figureSeen = true;
    g.dread = Math.max(g.dread, 0.5);
    if (audio.ready) { audio.tone({ freq: 46, to: 58, dur: 2.6, vol: 0.32, attack: 1.2 }); audio.tone({ freq: 233, to: 220, dur: 2.4, vol: 0.05, type: 'sawtooth', attack: 1 }); }
  }
}

// Now and then, on the open road, something you can hear but not see: a knock from the box
// behind, a thud on the roof, a whisper at one ear, a wail in the trees, the cab groaning.
// Never during a delivery, and never the same one twice running.
const CREEPS = ['knock', 'roof', 'whisper', 'wail', 'creak'];
function updateCreeps(dt) {
  if (g.dist < 400 || g.auto || g.transit || g.crashT > 0 || g.micro > 0 || g.call || g.dropsDone >= DROPS_PER_NIGHT) return;   // (the drive home is quiet)
  g.creepT -= dt;
  if (g.creepT > 0) return;
  g.creepT = 18 + Math.random() * 22;
  const pick = CREEPS.filter((c) => c !== g.lastCreep);
  g.lastCreep = pick[Math.floor(Math.random() * pick.length)];
  audio.creep(g.lastCreep);
  g.dread = Math.max(g.dread, 0.35);
}

// June appears in a mirror once, the first time Ray checks one after KM 109.15, then is gone.
const JUNE_BEHIND = 8.5, JUNE_NEAR = 5.5, JUNE_SIDE = 2.25;   // beside the trailer, close enough to fill the mirror
function placeJune(behind) {
  const p = roadPoint(g.s - behind, g.lat + g.juneSide * JUNE_SIDE);
  june.position.set(p.x, 0, p.z);
  june.rotation.y = roadYaw(g.s);   // facing the lorry: in the mirror, all hair and no face
}
function updateJune(dt) {
  if (g.juneT === -1 && (NIGHT > 1 || g.km > 109.15)) {
    const lookingRight = g.look.yaw < -0.5, lookingLeft = g.look.yaw > 0.8;
    if (lookingRight || lookingLeft) {
      // Close behind, just off the side of the box body, so she fills the mirror Ray is checking.
      g.juneSide = lookingRight ? 1 : -1;
      placeJune(JUNE_BEHIND);
      june.visible = true;
      g.juneT = 0;
      g.dread = 1;
      audio.sting(lookingRight ? 1 : -1);
      if (NIGHT === 1) setTimeout(() => g.ray('mirror', true), 450);
    }
  } else if (g.juneT >= 0 && june.visible) {
    g.juneT += dt;
    // She comes closer while he looks.
    placeJune(JUNE_BEHIND - (JUNE_BEHIND - JUNE_NEAR) * Math.min(1, g.juneT / 2.5));
    const stillLooking = g.look.yaw < -0.35 || g.look.yaw > 0.6;
    if ((!stillLooking && g.juneT > 0.6) || g.juneT > 6) june.visible = false;
  }
}

// ---------- Render ----------
function render() {
  const u = pixel.uniforms;
  const onFootCam = g.transit ? g.transit.cam : g.onFoot;
  const camera = onFootCam ? foot.camera : lorry.camera;
  u.uTime.value = g.time;
  // Eyelids: blink curve, fully shut in a microsleep.
  let lid = 0;
  if (g.blinkT > 0) lid = Math.sin((1 - g.blinkT / g.blinkDur) * Math.PI);
  if (g.micro > 0) lid = 1;
  u.uBlink.value = lid;
  const dip = g.fade ? Math.min(1, Math.sin((g.fade.t / g.fade.dur) * Math.PI) * 1.6) : 0;
  u.uBlack.value = g.crashT > 0 || g.black ? 1 : dip;
  // Glare from an oncoming car's headlights.
  let glare = 0;
  if (traffic.active) {
    camera.updateMatrixWorld(true);   // project with this frame's head turn, not last frame's
    traffic.lampWorld(tmp);
    const eye = onFootCam ? foot.rig.position : lorry.group.position;
    const d = tmp.distanceTo(eye);
    const seen = lampInSight(eye, tmp);
    tmp.project(camera);
    if (seen && tmp.z < 1 && Math.abs(tmp.x) < 1.2 && Math.abs(tmp.y) < 1.2) {
      glare = Math.pow(THREE.MathUtils.clamp(1 - d / 220, 0, 1), 2) * 0.9;
      u.uGlare.value.x = tmp.x * 0.5 + 0.5; u.uGlare.value.y = tmp.y * 0.5 + 0.5;
    }
  }
  // Ease the glare in and out so it doesn't pop when the car rounds a bend.
  u.uGlare.value.z += (glare - u.uGlare.value.z) * 0.2;

  if (!onFootCam) lorry.renderMirrors(renderer, scene);
  pixel.render(scene, camera);
}
// A place has just been built, out of sight up the road: compile its shaders now, for the
// off-screen target the game draws into, so they are not compiled one by one, mid-drive, as
// each part of it first comes into view.
places.onBuilt = () => {
  const was = renderer.getRenderTarget();
  renderer.setRenderTarget(pixel.rt);
  renderer.compile(scene, lorry.camera);
  renderer.setRenderTarget(was);
};

// Is an oncoming car's lamp actually visible, or hidden by the forest on a bend?
// The road is cut through trees, so if the straight line from us to the lamp strays
// more than a few metres off the road anywhere in between, the trees are in the way.
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
function lampInSight(eye, lamp) {
  const s0 = g.s, s1 = traffic.s;
  for (let i = 1; i < 8; i++) {
    const t = i / 8, si = s0 + (s1 - s0) * t;
    const r = roadPoint(si, 0);
    _a.set(eye.x + (lamp.x - eye.x) * t, 0, eye.z + (lamp.z - eye.z) * t);
    if (Math.hypot(_a.x - r.x, _a.z - r.z) > 9) return false;
  }
  return true;
}

function resize() {
  renderer.setSize(innerWidth, innerHeight);
  for (const c of [lorry.camera, foot.camera]) { c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix(); }
  pixel.setSize(innerWidth, innerHeight);
}
addEventListener('resize', resize);
resize();
road.update(g.s, g.time);
places.update(g.s, g.time);

installCoop({ g, lorry, foot, scene, places, audio, subs, footCtx, $, start, landOnFoot, backInCab, fadeThrough, endNight, marker, keys });
g.onFire('photo', (m, remote) => {
  photo.n++; photo.score += m.pts;
  if (remote) { flashEl.style.transition = 'none'; flashEl.style.opacity = '0.3'; requestAnimationFrame(() => { flashEl.style.transition = 'opacity 0.5s'; flashEl.style.opacity = '0'; }); if (audio.ready) audio.click(); }
  if (!m.pts && !m.what && remote) return;
  subs.hint(m.pts ? `${remote ? 'Your partner\u2019s photograph' : 'Photograph'}: ${m.what}. Evidence: ${photo.score} points.` : m.what ? `Photograph: ${m.what}.` : remote ? '' : 'Photograph: nothing in it worth keeping.', 5);
  if (m.pts >= SHOT.GHOST) g.dread = Math.max(g.dread, 0.7);
});
g.onFire('ctl', (code, remote) => {
  if (!remote || g.guest || g.onFoot) return;
  if (code === 'KeyC' && g.cups > 0 && g.drink < 0) subs.hint('Your partner pours you a coffee.', 3);
  CTL[code]?.();
});
installNightly({ LANE, START_S, TONIGHT_START: TONIGHT.start, g, scene, lorry, foot, audio, subs, ui, road, places, traffic, rain, pixel, keys, renderer, june, makeWoman, placeOnLane, clockText, endNight, interactables, setFlag: (f) => g.fire('flag', f), $ });

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!g.paused) {
    g.coopTick?.(dt);
    for (let i = g.warp ?? 1; i > 0; i--) step(dt);   // (g.warp: a testing aid, several steps a frame)
    // Each subtitle plays its recorded line (the radio only if it is on); the old babble stands in
    // for any line without a recording. Returns the line's length so the subtitle waits for it.
    subs.update(dt, (line, seconds) => {
      if (line.who === 'RADIO' && !g.radio) return 0;
      const real = audio.ready ? audio.speak(line.text) : 0;
      if (real) return real;
      if (line.who === 'MARGE') audio.voice(seconds, 1);
      else if (line.who === 'RADIO') audio.voice(seconds, 0.8);
      return 0;
    });
    // On foot: how far he is from the cab, and how close to anything that hums.
    const live = places.near(g.s);
    const afoot = g.transit ? g.transit.cam : g.onFoot;
    const ear = afoot ? foot.rig.position : lorry.head.getWorldPosition(tmp);
    const buzz = live ? live.buzz / (1 + live.toWorld(v1.copy(live.buzzAt)).distanceToSquared(ear) / (g.onFoot ? 14 : 3)) : 0;
    const outside = afoot ? Math.max(0, lorry.group.localToWorld(v1.set(0.55, 2.45, 0)).distanceTo(foot.rig.position) - 0.9) : -1;
    audio.update(dt, { ...g, speed: g.speed, throttle: g.throttle, offRoad: g.offRoad && !g.onFoot, muffled: g.micro > 0 || g.crashT > 0, voice: subs.speaking, dread: g.dread, outside, buzz, doorOpen: lorry.doorOpen, rain: TONIGHT.rain, indoor: g.indoor });
  } else if (!g.started) {
    // Attract mode behind the title screen: the lorry rolls on by itself.
    g.time += dt;
    g.s += 12 * dt;
    placeOnLane(g.s);
    lorry.group.position.set(g.x, 0, g.z);
    lorry.group.rotation.y = g.yaw;
    road.update(g.s, g.time);
    places.update(g.s, g.time);
    lorry.updateGlass(dt, 12, TONIGHT.rain);
    rain.update(dt, lorry.group.position, -Math.sin(g.yaw) * 12, -Math.cos(g.yaw) * 12, -Math.sin(g.yaw), -Math.cos(g.yaw));
    updateNav(dt, 12);
    lorry.drawDashboard(dt, { kmh: 43, clock: '1:12', km: g.km });
  }
  updateHud();
  updateTasks();
  $('debug').textContent = `km/h ${(g.speed * 3.6).toFixed(0)}  km ${g.km.toFixed(2)}  lane ${g.lat.toFixed(2)}  fatigue ${g.fatigue.toFixed(2)}  cups ${g.cups}  look ${g.look.yaw.toFixed(2)}  chunks ${road.chunks.size}`;
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// For automated testing.
// toDrop(n) puts the lorry on the road a little before the nth place; g.autopilot with
// g.autoLane (a lateral offset) can then drive it onto the forecourt.
function toDrop(n = 1, before = 260) {
  const def = PLACES.find((p) => p.drop === n);
  placeOnLane(def.s - before);
  g.speed = 16; g.history.length = 0; g.dropsDone = n - 1; g.auto = null;
  for (const b of BEATS) if (!b.id.startsWith('drop') || +b.id[4] < n) g.done.add(b.id);   // skip the earlier chatter
  return def;
}
window.__game = { endNight, footCtx, ui, g, keys, start, lorry, pixel, applyPalette, scene, THREE, traffic, placeOnLane, interact, updateLook, places, foot, audio, toDrop, PLACES, footTargets, getOut, getIn, lateralOf, roadPoint, roadYaw };

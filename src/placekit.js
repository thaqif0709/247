// Shared tools for building delivery places (see places.js and the builders it lists).
import * as THREE from 'three';
import { roadPoint } from './road.js';

export function seeded(seed) {
  return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
}
export function texture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  return t;
}
// A flat ribbon that follows the road between s0 and s1, from d0 to d1 metres off the centre line.
export function ribbon(s0, s1, d0, d1, y, step = 3) {
  const n = Math.ceil((s1 - s0) / step), pos = [], uv = [], idx = [];
  const a = {}, b = {};
  for (let i = 0; i <= n; i++) {
    const s = s0 + ((s1 - s0) * i) / n;
    const far = typeof d0 === 'function' ? d0(s) : d0;   // (the far edge may vary along the road)
    roadPoint(s, far, a); roadPoint(s, d1, b);
    pos.push(a.x, y, a.z, b.x, y, b.z);
    uv.push(far / 4, s / 4, d1 / 4, s / 4);
  }
  for (let i = 0; i < n; i++) { const p = i * 2; idx.push(p, p + 1, p + 2, p + 1, p + 3, p + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
export const smooth = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// The usual helpers for a builder: materials, loose boxes (optionally solid to the walker), and
// a list of colliders in the place's own frame.
export function kit(local) {
  const colliders = [];
  const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...extra });
  const box = (w, h, d, m, x, y, z, solid = false) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    local.add(mesh);
    if (solid) colliders.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });
    return mesh;
  };
  const solid = (x0, x1, z0, z1) => colliders.push({ x0, x1, z0, z1 });
  // A flat picture: a canvas texture on a plane that shows a little without any light on it.
  const picture = (w, h, tex, x, y, z, ry = Math.PI / 2, emissive = 0x161616) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive, roughness: 0.9 }));
    m.position.set(x, y, z); m.rotation.y = ry;
    local.add(m);
    return m;
  };
  return { colliders, mat, box, solid, picture };
}

// Lights for places come from a fixed pool made once at the start, and go back to it when the
// place is thrown away. In three.js a change in the number (or kind) of lights in the scene
// recompiles every shader: a stall of half a second. A pooled light is never added, removed or
// hidden; one not in use just has intensity 0.
const pool = { scene: null, free: [], taken: null };
export function initLightPool(scene, n) {
  pool.scene = scene;
  for (let i = 0; i < n; i++) { const l = new THREE.PointLight(0xffffff, 0, 1, 2); l.position.set(0, -50, 0); scene.add(l); pool.free.push(l); }
}
// In a builder, instead of new THREE.PointLight(...). Add it to the place like any light.
export function borrowLight(color, intensity, distance, decay) {
  let l = pool.free.pop();
  if (!l) { console.warn('place light pool is empty: raise its size'); l = new THREE.PointLight(); }
  l.color.set(color); l.intensity = intensity; l.distance = distance; l.decay = decay;
  l.position.set(0, 0, 0);
  pool.taken?.push(l);
  return l;
}
export function collectLights(build) { pool.taken = []; const out = build(); const lights = pool.taken; pool.taken = null; return [out, lights]; }
export function returnLights(lights) {
  for (const l of lights) { l.intensity = 0; pool.scene.add(l); l.position.set(0, -50, 0); pool.free.push(l); }
}

// A soft round glow for sprites.
export function haloTexture(stops = [[0, 1], [0.28, 0.8], [0.62, 0.22], [1, 0]]) {
  const t = texture(32, 32, (g) => {
    const grd = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    for (const [at, a] of stops) grd.addColorStop(at, `rgba(255,255,255,${a})`);
    g.fillStyle = grd; g.fillRect(0, 0, 32, 32);
  });
  t.magFilter = THREE.LinearFilter;
  return t;
}
export function glowSprite(tex, color, opacity, x, y, z, sx, sy, fog = false) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog }));
  s.position.set(x, y, z); s.scale.set(sx, sy, 1);
  return s;
}

// A tapered limb from a to b, as a geometry (for a Batch).
const UP = new THREE.Vector3(0, 1, 0);
export function limbGeo(a, b, r0, r1, sides = 5) {
  const dir = new THREE.Vector3().subVectors(b, a), len = dir.length();
  const geo = new THREE.CylinderGeometry(r1, r0, len, sides).translate(0, len / 2, 0);
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize())).translate(a.x, a.y, a.z);
  return geo;
}

// June close up behind glass (a window, a kiosk): from the waist up, filling the frame. Two flat
// layers: her body, and her head on a pivot at the neck, so it can tilt slowly to one side while
// she is looked at. vanish() takes her away with a flicker, like a bad bulb, instead of all at once.
// w, h: the size of the figure (metres); hands: 'down' or 'glass' (flat on the glass either side).
export function apparition({ w = 0.9, h = 1.3, hands = 'down', tint = 0xffffff } = {}) {
  const group = new THREE.Group();
  group.userData.ghost = true;
  // The body fills the whole frame: hands (when on the glass) beside where her head will be,
  // shoulders a little under halfway down, the dress to the bottom edge.
  const bodyTex = texture(32, 48, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#eeebe0'; g.beginPath(); g.moveTo(4, H); g.lineTo(6, 23); g.quadraticCurveTo(16, 18, 26, 23); g.lineTo(28, H); g.fill();   // shoulders, the dress
    g.fillStyle = 'rgba(120,112,98,0.35)'; for (let x = 9; x < 25; x += 4) g.fillRect(x, 27, 1, H - 27);                       // folds
    g.fillStyle = '#ddd8cc';
    if (hands === 'glass') {
      // Palms flat on the glass either side of her head, fingers spread; forearms down to the elbows.
      for (const x0 of [0, 25]) {
        g.fillRect(x0, 8, 7, 8);
        for (let i = 0; i < 4; i++) g.fillRect(x0 + i * 2, 3, 1, 5);
        g.fillRect(x0 + (x0 ? 2 : 1), 16, 4, 14);
      }
    } else { g.fillRect(3, 24, 3, H - 24); g.fillRect(26, 24, 3, H - 24); }                                                   // arms hanging
  });
  const headTex = texture(16, 28, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#4a4e56';                                                                             // a rim of wet light along her hair, so it shows against the dark
    g.beginPath(); g.ellipse(8, 7, 7, 7, 0, 0, Math.PI * 2); g.fill(); g.fillRect(0, 7, 16, 14);
    for (let x = 0; x < 16; x++) g.fillRect(x, 20, 1, 3 + ((x * 7) % 5) + (x > 2 && x < 13 ? 4 : 0));
    g.fillStyle = '#121418';                                                                             // the hair itself, hanging over her face and down her chest
    g.beginPath(); g.ellipse(8, 7, 6, 6, 0, 0, Math.PI * 2); g.fill(); g.fillRect(1, 7, 14, 13);
    for (let x = 1; x < 15; x++) g.fillRect(x, 19, 1, 2 + ((x * 7) % 5) + (x > 3 && x < 12 ? 4 : 0));
    g.fillStyle = '#2e3238'; for (const x of [3, 6, 11, 13]) g.fillRect(x, 6, 1, 14);                   // strands
    g.fillStyle = '#d4cdc0'; g.fillRect(9, 9, 1, 8); g.fillRect(8, 12, 1, 3);                            // where it parts: a strip of skin, nothing more
  });
  const mat = (map) => new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.5, color: tint, fog: false });
  const headH = h * 0.55, headW = w * 0.5;
  const body = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat(bodyTex));
  const pivot = new THREE.Group();                                   // at the neck
  pivot.position.set(0, h * 0.083, 0.004);
  const head = new THREE.Mesh(new THREE.PlaneGeometry(headW, headH), mat(headTex));
  head.position.y = headH * 0.25;                                    // the hair hangs below the pivot, over the chest
  pivot.add(head);
  group.add(body, pivot);
  group.visible = false;
  let seen = 0, flick = -1, flickNext = 0;
  const api = {
    group,
    get visible() { return group.visible && flick < 0; },
    get flickering() { return flick >= 0; },
    show() { group.visible = true; seen = 0; flick = -1; pivot.rotation.z = 0; },
    hide() { group.visible = false; flick = -1; },
    // While she is being looked at: the head goes over, slowly, as far as a neck should not.
    update(dt, looked) {
      if (flick >= 0) {
        flick += dt;
        if (flick > 0.7) { group.visible = false; flick = -1; return; }
        if (flick >= flickNext) { group.visible = !group.visible; flickNext = flick + 0.03 + Math.random() * 0.09; }
        return;
      }
      if (!group.visible) return;
      if (looked) seen += dt;
      const k = Math.min(1, seen / 2.6);
      pivot.rotation.z = -0.62 * k * k * (3 - 2 * k);
      head.position.x = -0.02 * k;
    },
    // Gone, in a few flickers.
    vanish() { if (group.visible && flick < 0) { flick = 0; flickNext = 0.05; } },
    dispose() { bodyTex.dispose(); headTex.dispose(); },
  };
  return api;
}

// June standing, whole: a white dress to the ankles, long black hair over her face. About 1.8 m
// tall at scale 1 (the builders usually scale her up a little: 1.15 to 1.3 reads well at 240p).
// She faces -z (turn the group with rotation.y, or use face(x, z) to turn her towards a point
// in her parent's frame). Pale without any light on her (`glow`), and not taken by the fog, so
// she shows in the dark at a distance. Returns a THREE.Group, hidden; add it to your `local`.
//   fig.show() / fig.hide() / fig.vanish() (a flicker, like a bad bulb) / fig.update(dt) each frame
//   fig.shown, fig.flickering
// June's body, built into `f` (used by standingFigure and by the figures on the road). A long
// nightdress, wet and torn at the hem and dark down one side; thin arms that hang a little too
// far; bare feet; her head bowed and tipped, and her hair in ropes over her face, with not quite
// enough of a gap to see what is behind it. Returns the head's group.
let juneDress = null;
export function juneBody(f, { glow = 0x8a8880, fog = false } = {}) {
  const rnd = seeded(247);
  juneDress ??= texture(64, 128, (g, w, h) => {
    // v runs hem (bottom of the canvas) to shoulders (top).
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#eceae2'); grad.addColorStop(0.55, '#d9d6cc'); grad.addColorStop(0.85, '#a9a69a'); grad.addColorStop(1, '#6f6c62');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 46; i++) { const x = rnd() * w; g.fillStyle = `rgba(60,62,58,${0.08 + rnd() * 0.16})`; g.fillRect(x, rnd() * h * 0.5, 1 + (rnd() * 2 | 0), h); }   // folds, and the wet running down
    // What is down her left side, from the hip: dried dark, and spread.
    for (let i = 0; i < 90; i++) { const a = rnd() * 6.28, r = rnd() * 15; g.fillStyle = `rgba(52,14,10,${0.25 + rnd() * 0.45})`; g.fillRect(14 + Math.cos(a) * r * 0.7, 62 + Math.sin(a) * r * 1.5 + r, 2 + rnd() * 3, 3 + rnd() * 9); }
    for (let i = 0; i < 7; i++) { g.fillStyle = 'rgba(46,12,9,0.6)'; g.fillRect(8 + rnd() * 14, 70 + rnd() * 10, 1, 20 + rnd() * 38); }
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(40,38,30,${0.2 + rnd() * 0.4})`; g.fillRect(rnd() * w, h - 4 - rnd() * 22, 1 + rnd() * 3, 1 + rnd() * 3); }   // road dirt up from the hem
    // The hem itself: torn away in teeth (cut out by alphaTest).
    g.globalCompositeOperation = 'destination-out';
    for (let x = 0; x < w; x += 2) { const d = 2 + rnd() * 9 + (rnd() < 0.14 ? 12 : 0); g.fillRect(x, h - d, 2, d); }
    g.globalCompositeOperation = 'source-over';
  });
  const em = new THREE.Color(glow);
  const white = new THREE.MeshStandardMaterial({ map: juneDress, color: 0xf0eee6, roughness: 0.95, emissive: em, emissiveMap: juneDress, alphaTest: 0.5, side: THREE.DoubleSide, fog });
  const skin = new THREE.MeshStandardMaterial({ color: 0xc4c2b8, roughness: 0.8, emissive: em.clone().multiplyScalar(0.62), fog });
  // (not quite black: against the night a black head is no head at all)
  const hair = new THREE.MeshStandardMaterial({ color: 0x101114, roughness: 0.75, emissive: em.clone().multiplyScalar(0.045), fog });
  const pit = new THREE.MeshBasicMaterial({ color: 0x020203, fog });
  const add = (geo, mat, x, y, z, parent = f) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };

  // Proportions: a slight woman of nineteen, 1.68 m, seven and a half heads tall (the figure-drawing
  // canon). One head, crown to chin, is HU. Measured down from the crown: chin 1, shoulders 1 1/3,
  // bust 2, waist and elbows 3, crotch and wrists 4, fingertips at mid-thigh, knees about 5.6.
  // Across: shoulders 1.6 heads, waist 1, hips 1.5; the head two-thirds as wide as it is tall.
  const HU = 0.224, Y = (heads) => 1.68 - heads * HU;
  const SH = Y(1.34), WAIST = Y(3), CROTCH = Y(4), KNEE = Y(5.6), CHIN = Y(1);
  // Legs, as much as shows below the hem: shins, ankles, and feet a head long.
  for (const [x, turn] of [[-0.075, 0.2], [0.085, -0.08]]) {
    add(new THREE.CylinderGeometry(0.036, 0.027, 0.3, 7), skin, x, 0.23, 0.01);                              // shin to ankle
    const foot = add(new THREE.BoxGeometry(0.078, 0.045, HU), skin, x, 0.03, -0.055); foot.rotation.y = turn;
    add(new THREE.BoxGeometry(0.07, 0.07, 0.07), skin, x, 0.055, 0.03).rotation.y = turn;                    // the heel
  }
  // The nightdress, over the body under it: off the shoulders, in at the waist, round the hips,
  // and then hanging straight to mid-shin. (Half-widths; she is about 0.62 as deep as she is wide.)
  const prof = [[0.2, 0.2], [0.19, 0.3], [0.178, KNEE], [0.172, CROTCH - 0.06], [0.17, CROTCH + 0.07], [0.135, WAIST - 0.03], [0.118, WAIST + 0.05], [0.14, Y(2.25)], [0.152, Y(2)], [0.15, Y(1.75)], [0.128, SH - 0.02], [0.075, SH + 0.035], [0.046, SH + 0.05]].map(([r, y]) => new THREE.Vector2(r, y));
  const dress = add(new THREE.LatheGeometry(prof, 16), white, 0, 0, 0);
  dress.scale.z = 0.62;
  dress.rotation.z = 0.03;                                    // she stands a little crooked
  add(new THREE.CylinderGeometry(0.04, 0.047, CHIN + 0.03 - SH, 8), skin, 0.003, (CHIN + 0.03 + SH) / 2 + 0.02, 0.012);   // neck: half the width of the head
  // Arms, bare from the shoulder: elbow at the waist, wrist at the crotch, fingertips at mid-thigh.
  const UP = SH - 0.03 - WAIST, FORE = WAIST - CROTCH + 0.01, HAND = HU * 0.76;
  for (const [sx, drop, fwd] of [[-1, 0, 0.045], [1, -0.014, -0.02]]) {
    add(new THREE.SphereGeometry(0.047, 9, 7), skin, sx * 0.158, SH - 0.035 + drop, 0.005).scale.set(0.95, 1.05, 0.95);   // the point of the shoulder
    const arm = new THREE.Group(); arm.position.set(sx * 0.172, SH - 0.03 + drop, 0.005); arm.rotation.set(fwd * 2, 0, sx * 0.07); f.add(arm);
    add(new THREE.CylinderGeometry(0.036, 0.028, UP, 7), skin, 0, -UP / 2, 0, arm);
    const fore = new THREE.Group(); fore.position.set(0, -UP, 0); fore.rotation.set(-0.1 - fwd, 0, -sx * 0.04); arm.add(fore);
    add(new THREE.SphereGeometry(0.029, 7, 6), skin, 0, 0, 0, fore);                                         // elbow
    add(new THREE.CylinderGeometry(0.028, 0.019, FORE, 7), skin, 0, -FORE / 2, 0, fore);
    // The hand: palm, a thumb, four fingers a little curled.
    const hand = new THREE.Group(); hand.position.set(0, -FORE, 0); hand.rotation.set(-0.12, sx * 0.5, 0); fore.add(hand);
    add(new THREE.BoxGeometry(0.058, HAND * 0.5, 0.02), skin, 0, -HAND * 0.25, 0, hand);
    add(new THREE.BoxGeometry(0.014, 0.055, 0.014), skin, -sx * 0.036, -HAND * 0.22, -0.006, hand).rotation.z = -sx * 0.45;
    for (let k = 0; k < 4; k++) { const L = HAND * (0.46 - Math.abs(k - 1.3) * 0.05); const fg = new THREE.Mesh(new THREE.BoxGeometry(0.0115, L, 0.012), skin); fg.geometry.translate(0, -L / 2, 0); fg.position.set(-0.0225 + k * 0.015, -HAND * 0.5, 0); fg.rotation.set(-0.25 - k * 0.06, 0, (k - 1.5) * 0.04); hand.add(fg); }
  }
  // Her head. The group sits at the chin; everything in it is measured up from there. Eyes on
  // the halfway line, the face five eye-widths across, the nose's base halfway from eyes to chin,
  // the mouth a third of the way below that. Then what is wrong with it: the eyes too far out of
  // their sockets and showing white all round, the jaw hanging.
  const head = new THREE.Group(); head.position.set(0.004, CHIN, 0.005); f.add(head);
  const skull = new THREE.Group(); skull.rotation.set(-0.12, 0, 0.21); head.add(skull);      // tipped to one side, a little bowed
  const pale = new THREE.MeshStandardMaterial({ color: 0xd6d4ca, roughness: 0.8, emissive: em.clone().multiplyScalar(0.9), fog });   // (her face has to show without a light on it)
  const grey = new THREE.MeshStandardMaterial({ color: 0x6a6c68, roughness: 0.9, emissive: em.clone().multiplyScalar(0.2), fog });    // the hollows of it
  const eyeW = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, emissive: new THREE.Color(0xd8d8cc), fog });         // (her eyes show in the dark)
  const HW = HU * 0.68 / 2, EYE = HU * 0.5, EW = HW * 2 / 5, FZ = -0.082;                    // half-width; the eye line; one eye-width; the plane of the face
  add(new THREE.SphereGeometry(0.1, 14, 12), pale, 0, HU - 0.1, 0.012, skull).scale.set(HW / 0.1, 1, 0.97);                           // the cranium
  add(new THREE.SphereGeometry(0.07, 12, 10), pale, 0, 0.072, -0.02, skull).scale.set(0.86, 1.05, 0.92);                              // cheeks and upper jaw
  const jaw = add(new THREE.SphereGeometry(0.05, 10, 8), pale, 0, 0.022, -0.03, skull); jaw.scale.set(0.84, 0.82, 0.92);              // the jaw, dropped
  for (const sx of [-1, 1]) {
    add(new THREE.SphereGeometry(EW * 0.78, 8, 6), pit, sx * EW, EYE, FZ + 0.012, skull).scale.set(1.15, 1.1, 0.7);                   // the socket
    add(new THREE.BoxGeometry(EW * 1.5, 0.009, 0.02), pale, sx * EW, EYE + EW * 0.82, FZ + 0.003, skull).rotation.z = sx * 0.14;       // the brow's ridge over it
    add(new THREE.SphereGeometry(0.022, 8, 6), grey, sx * HW * 0.66, EYE - 0.052, FZ + 0.022, skull).scale.set(0.6, 1.5, 0.45);        // a sunken cheek
    const r = EW * (sx < 0 ? 0.62 : 0.56);
    const eye = add(new THREE.SphereGeometry(r, 10, 8), eyeW, sx * EW, EYE + (sx < 0 ? 0.002 : 0), FZ - 0.006, skull);                 // the eye: out of its socket
    add(new THREE.SphereGeometry(r * 0.3, 6, 5), pit, sx < 0 ? r * 0.14 : -r * 0.2, sx < 0 ? -r * 0.08 : r * 0.14, -r * 0.92, eye);     // pin pupils, not quite together
  }
  const NOSE = EYE / 2;                                                                       // its base
  const nose = add(new THREE.BoxGeometry(0.02, EYE - NOSE, 0.022), pale, 0, (EYE + NOSE) / 2 - 0.004, FZ - 0.012, skull); nose.rotation.x = 0.22;
  for (const sx of [-1, 1]) add(new THREE.SphereGeometry(0.0055, 5, 4), pit, sx * 0.007, NOSE + 0.003, FZ - 0.021, skull);
  const MOUTH = NOSE * 0.6;
  const mouth = add(new THREE.SphereGeometry(0.026, 10, 8), pit, 0.002, MOUTH - 0.008, FZ + 0.006, skull); mouth.scale.set(EW * 0.95 / 0.026, 1.25, 0.55);   // open: as wide as from pupil to pupil
  for (let k = 0; k < 6; k++) add(new THREE.BoxGeometry(0.0062, 0.009 + (k % 2) * 0.004, 0.005), eyeW, -0.0185 + k * 0.0074, MOUTH + 0.014, FZ - 0.006, skull);   // upper teeth
  add(new THREE.SphereGeometry(0.104, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), hair, 0, HU - 0.097, 0.02, skull).scale.set(HW / 0.1 + 0.03, 1.02, 1);   // the crown
  // Hair: wet, matted, and all over the place. Ropes of it down her back and sides to the waist;
  // a few thin ones across her face; bits standing off the crown.
  const strand = (a, len, wd, out = 0, lean = 0) => {
    const st = new THREE.Mesh(new THREE.BoxGeometry(wd, len, 0.01 + rnd() * 0.012), hair);
    const r = 0.086 + rnd() * 0.012;
    st.geometry.translate(0, -len / 2, 0);                               // (hangs from its top end)
    st.position.set(Math.cos(a) * r * (HW / 0.1 + 0.08), HU - 0.035 - rnd() * 0.035, Math.sin(a) * r + 0.012);
    st.rotation.set(0, -a - Math.PI / 2, 0);
    st.rotateX(-out - rnd() * 0.07); st.rotateZ(lean + (rnd() - 0.5) * 0.45);
    skull.add(st);
  };
  for (let i = 0; i < 28; i++) strand(Math.PI * (0.02 + rnd() * 0.96) + (rnd() - 0.5) * 0.2, 0.3 + rnd() * 0.42, 0.018 + rnd() * 0.034, rnd() * 0.06);   // the back
  for (const sx of [-1, 1]) for (let i = 0; i < 7; i++) strand(-Math.PI / 2 + sx * (0.98 + rnd() * 0.6), 0.26 + rnd() * 0.4, 0.016 + rnd() * 0.026, 0.02, sx * 0.07);   // the sides, framing the face
  for (const [a, len] of [[-1.95, 0.3], [-1.28, 0.17], [-1.1, 0.36], [-1.64, 0.075]]) strand(a, len, 0.008 + rnd() * 0.006, 0, (rnd() - 0.5) * 0.5);   // across the face: thin, stuck to it
  for (let i = 0; i < 10; i++) {                                          // standing off the crown
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.05 + rnd() * 0.08, 0.007), hair), a = rnd() * 6.28;
    st.position.set(Math.cos(a) * 0.055, HU - 0.005, Math.sin(a) * 0.06 + 0.012); st.rotation.set((rnd() - 0.5) * 1.5, 0, (rnd() - 0.5) * 1.5); skull.add(st);
  }
  return head;
}

export function standingFigure({ glow = 0x8a8880, scale = 1.2 } = {}) {
  const f = new THREE.Group();
  const head = juneBody(f, { glow, fog: false });
  f.scale.setScalar(scale);
  // Kept in the scene and merely made invisible by scale, so showing her compiles no shader.
  let shown = false, flick = 0, next = 0;
  const apply = (on) => { f.visible = true; f.scale.setScalar(on ? scale : 0.0001); };
  apply(false);
  f.userData.ghost = true;   // (the passenger's camera looks for these)
  f.head = head;
  f.face = (x, z) => { f.rotation.y = Math.atan2(-(x - f.position.x), -(z - f.position.z)); };
  f.show = () => { shown = true; flick = 0; apply(true); };
  f.hide = () => { shown = false; flick = 0; apply(false); };
  f.vanish = () => { if (shown && flick <= 0) { flick = 0.7; next = 0; } };
  f.update = (dt) => {
    if (flick <= 0) return;
    flick -= dt; next -= dt;
    if (flick <= 0) { f.hide(); return; }
    if (next <= 0) { next = 0.03 + Math.random() * 0.09; apply(f.scale.x < 0.01); }
  };
  Object.defineProperty(f, 'shown', { get: () => shown });
  Object.defineProperty(f, 'flickering', { get: () => flick > 0 });
  return f;
}

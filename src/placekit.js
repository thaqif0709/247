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
  // Her head: the same face as the whole figure's. Wet hair in ropes down both sides and over one
  // eye; the other eye wide; the smile.
  const headTex = texture(32, 56, (g, W, H) => {
    const rnd = seeded(91);
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#4a4e56';                                                                             // a rim of wet light along her hair, so it shows against the dark
    g.beginPath(); g.ellipse(16, 14, 14, 14, 0, 0, Math.PI * 2); g.fill();
    for (let x = 1; x < 31; x++) g.fillRect(x, 14, 1, 26 + rnd() * 14 + (x > 5 && x < 26 ? 0 : 6));
    g.fillStyle = '#121418';                                                                             // the hair itself
    g.beginPath(); g.ellipse(16, 14, 12.5, 12.5, 0, 0, Math.PI * 2); g.fill();
    for (let x = 3; x < 29; x++) g.fillRect(x, 14, 1, 24 + rnd() * 14 + (x > 6 && x < 25 ? 0 : 6));
    g.fillStyle = '#2e3238'; for (const x of [4, 6, 9, 24, 26, 28]) g.fillRect(x, 10 + rnd() * 4, 1, 26 + rnd() * 10);   // strands
    g.fillStyle = '#d6d3c8'; g.beginPath(); g.ellipse(16.5, 18, 7.5, 11, 0, 0, Math.PI * 2); g.fill();   // her face
    g.fillStyle = '#a9a79c'; g.fillRect(9, 21, 2, 6); g.fillRect(22, 21, 2, 6);                          // hollow cheeks
    g.fillStyle = '#060606'; g.beginPath(); g.ellipse(13, 16, 3.2, 3, 0, 0, 6.3); g.ellipse(20.5, 16, 3.2, 3, 0, 0, 6.3); g.fill();   // sockets
    g.fillStyle = '#b3261c'; g.fillRect(11, 14, 5, 5); g.fillRect(18, 14, 5, 5);                         // bloodshot
    g.fillStyle = '#f6e2d6'; g.fillRect(12, 15, 3, 3); g.fillRect(19, 15, 3, 3);                         // eyes, out of them
    g.fillStyle = '#000000'; g.fillRect(13, 16, 1, 1); g.fillRect(20, 15, 1, 1);
    g.fillStyle = '#8f8d83'; g.fillRect(16, 18, 1, 4);                                                  // nose
    g.fillStyle = '#3d0706'; g.fillRect(8, 24, 17, 7); g.fillRect(11, 31, 11, 12);                       // no jaw: red, down her throat and chest
    g.fillStyle = '#0a0101'; g.fillRect(13, 26, 7, 5);
    g.fillStyle = '#8c1610'; for (const [x, len] of [[9, 4], [12, 9], [15, 14], [18, 7], [21, 11], [23, 3]]) g.fillRect(x, 30, 1, len);
    g.fillStyle = '#e4e1cf'; for (let x = 11; x <= 21; x += 2) if (x !== 17) g.fillRect(x, 23, 1, 2);       // the upper teeth
    g.fillRect(14, 29, 1, 2); g.fillRect(19, 31, 1, 2);                                                  // and two, hanging
    g.fillStyle = '#121418'; g.fillRect(8, 6, 17, 3); for (const [x, len] of [[10, 20], [11, 27], [14, 9], [23, 16], [18, 6]]) g.fillRect(x, 7, 1, len);   // the hairline, and what hangs over her face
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
let juneFace = null, juneEye = null, juneHair = null;
// Her face, laid round the front of the head (the middle of the face is three-quarters of the way
// across; the canvas wraps the whole head). Eyes on the middle line, the nose's base halfway from
// there to the chin, the mouth below it, open.
function paintFace() {
  const rnd = seeded(1947);
  return texture(256, 128, (g, w, h) => {
    const cx = 192;
    g.fillStyle = '#0c0d10'; g.fillRect(0, 0, w, h);                                        // hair, all round the back
    const skin = g.createLinearGradient(cx - 46, 0, cx + 46, 0);
    skin.addColorStop(0, '#55554e'); skin.addColorStop(0.22, '#b9b7ac'); skin.addColorStop(0.5, '#dcdad0'); skin.addColorStop(0.78, '#b9b7ac'); skin.addColorStop(1, '#55554e');
    g.fillStyle = skin; g.fillRect(cx - 46, 0, 92, h);
    const blot = (x, y, rx, ry, col, a) => { const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.save(); g.translate(x, y); g.scale(rx, ry); g.globalAlpha = a; g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, 6.3); g.fill(); g.restore(); };
    for (let i = 0; i < 40; i++) blot(cx - 44 + rnd() * 88, rnd() * h, 3 + rnd() * 6, 3 + rnd() * 6, rnd() < 0.5 ? '#8f948c' : '#a9a294', 0.25);   // mottled
    for (const sx of [-1, 1]) {
      blot(cx + sx * 17, 64, 14, 11, '#000000', 1); blot(cx + sx * 17, 64, 12, 9.5, '#000000', 1);        // the sockets
      blot(cx + sx * 17, 76, 11, 6, '#3a2f38', 0.7);                                                     // under the eyes
      blot(cx + sx * 30, 76, 7, 9, '#2c2e2c', 0.7);                                                    // hollow cheeks
      blot(cx + sx * 5, 72, 3.5, 12, '#55564f', 0.6);                                                    // the sides of the nose
      g.fillStyle = '#17181a'; g.fillRect(cx + sx * 3.5 - 1, 75, 2.5, 2);                                 // nostrils
      g.strokeStyle = '#1a1b1c'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx + sx * 7, 53 + (sx < 0 ? -1 : 1)); g.lineTo(cx + sx * 27, 50 - (sx < 0 ? 3 : 0)); g.stroke();   // brows, up in the middle
    }
    blot(cx, 77.5, 9, 2, '#4a4a44', 0.6);                                                       // under the nose
    // Her jaw is gone. The upper teeth are still there, in what is left of her lip; under them
    // everything is torn and wet, with the skin of her cheeks hanging in rags at the sides.
    g.fillStyle = '#3d0706'; g.fillRect(cx - 50, 85, 100, h - 85);
    for (let i = 0; i < 70; i++) { g.fillStyle = rnd() < 0.5 ? `rgba(12,2,2,${0.4 + rnd() * 0.5})` : `rgba(140,22,16,${0.3 + rnd() * 0.5})`; g.fillRect(cx - 48 + rnd() * 96, 86 + rnd() * 40, 1 + rnd() * 3, 2 + rnd() * 10); }
    g.fillStyle = '#080101'; g.beginPath(); g.ellipse(cx, 100, 13, 12, 0, 0, 6.3); g.fill();   // her throat
    for (let x = cx - 46; x < cx + 46; x += 2) {                                                // the torn edge: skin above, in teeth; longer rags at the cheeks
      const d = Math.abs(x - cx) / 46, len = (d > 0.5 ? 4 + rnd() * 14 : rnd() * 3);
      g.fillStyle = d > 0.5 ? '#9a978c' : '#b9b7ac'; g.fillRect(x, 84, 2, len);
      g.fillStyle = '#6a0f0c'; g.fillRect(x, 84 + len, 2, 1.5);
    }
    for (const sx of [-1, 1]) for (let i = 0; i < 5; i++) { g.fillStyle = `rgba(${110 + rnd() * 40 | 0},12,10,0.9)`; g.fillRect(cx + sx * 17 - 5 + i * 2.4, 71 + rnd() * 3, 1.6, 8 + rnd() * 9); }   // and from her eyes
    g.fillStyle = '#5a0c0a'; g.fillRect(cx - 24, 79, 48, 3);                                    // gum
    g.fillStyle = '#e2dfcc'; for (let k = -5; k <= 5; k++) if (k !== 2 && k !== -4) g.fillRect(cx + k * 4 - 1.5, 80 + Math.abs(k) * 0.3, 3, 5 + (k % 2 ? 0 : 1));   // the upper teeth (two gone)
    for (let i = 0; i < 12; i++) { g.fillStyle = 'rgba(96,12,10,0.85)'; const x = cx - 30 + rnd() * 60; g.fillRect(x, 70 + rnd() * 10, 1, 6 + rnd() * 10); }   // blood up over her lip and cheeks
    g.strokeStyle = 'rgba(40,44,48,0.55)'; g.lineWidth = 1;                                     // veins, from the eyes and the mouth
    for (let i = 0; i < 9; i++) { let x = cx + (rnd() - 0.5) * 60, y = 40 + rnd() * 60; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (rnd() - 0.5) * 9; y += 2 + rnd() * 6; g.lineTo(x, y); } g.stroke(); }
    // The hairline: ragged, and low on one side.
    g.fillStyle = '#0c0d10';
    for (let x = cx - 48; x < cx + 48; x += 2) { const d = Math.abs(x - cx) / 46; g.fillRect(x, 0, 2, 26 + d * d * 34 + rnd() * 7 + (x < cx - 8 ? 5 : 0)); }
    for (let i = 0; i < 7; i++) { const x = cx - 40 + rnd() * 80; g.fillRect(x, 20, 1 + (rnd() < 0.4 ? 1 : 0), 22 + rnd() * 30); }   // strands of it stuck to her forehead
  });
}
// An eyeball (its front is three-quarters of the way across): the white of it, veined, and a dark
// iris small enough that the white shows all the way round.
function paintEye() {
  const rnd = seeded(31);
  return texture(64, 32, (g, w, h) => {
    g.fillStyle = '#b3261c'; g.fillRect(0, 0, w, h);                                           // red right round, where it meets the socket
    const wh = g.createRadialGradient(48, 16, 3, 48, 16, 15); wh.addColorStop(0, '#f3ead8'); wh.addColorStop(0.55, '#f0d9c8'); wh.addColorStop(1, 'rgba(200,60,44,0)');
    g.fillStyle = wh; g.fillRect(28, 0, 40, h);
    g.strokeStyle = 'rgba(176,22,16,0.95)';                                                     // the veins: thick at the edge, forking in to the iris
    for (let i = 0; i < 26; i++) {
      const a = rnd() * 6.28; let x = 48 + Math.cos(a) * 15, y = 16 + Math.sin(a) * 14;
      for (let k = 0; k < 4; k++) { const nx = x + (48 - x) * 0.3 + (rnd() - 0.5) * 4, ny = y + (16 - y) * 0.3 + (rnd() - 0.5) * 4; g.lineWidth = 1.5 - k * 0.3; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = nx; y = ny; }
    }
    for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(150,14,10,0.85)'; g.beginPath(); g.arc(48 + (rnd() - 0.5) * 18, 16 + (rnd() - 0.5) * 16, 1 + rnd() * 1.6, 0, 6.3); g.fill(); }   // where some have burst
    g.fillStyle = '#0a0d0d'; g.beginPath(); g.arc(48, 16, 3.5, 0, 6.3); g.fill();
  });
}
// A sheet of hair: clumps of strands, a little lighter and darker, ending raggedly at different
// lengths. Thin: half of it missing, and what is there of any length.
function paintHair(thin) {
  const rnd = seeded(thin ? 77 : 53);
  return texture(64, 128, (g, w, h) => {
    for (let x = 0; x < w;) {
      const cw = 1 + (rnd() * (thin ? 2 : 3) | 0), c = 10 + (rnd() * 26 | 0);
      if (!(thin && rnd() < 0.52)) {
        const end = h * (thin ? 0.3 + rnd() * 0.7 : 0.62 + rnd() * 0.38);
        g.fillStyle = `rgb(${c},${c + 1},${c + 4})`; g.fillRect(x, 0, cw, end);
        if (!thin && rnd() < 0.16) g.clearRect(x, h * (0.45 + rnd() * 0.2), cw, h);
      }
      x += cw;
    }
    if (thin) { g.fillStyle = '#0e0f12'; g.fillRect(0, 0, w, 5); }
  });
}
let juneDress = null;
export function juneBody(f, { glow = 0x8a8880, fog = false, seated = false } = {}) {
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
    // Down her front, from where her jaw was (the front of her is the middle of the canvas):
    // soaked at the collar, and run from there to her knees.
    g.fillStyle = 'rgba(96,11,9,0.92)'; g.beginPath(); g.moveTo(15, 0); g.lineTo(49, 0); g.lineTo(44, 20); g.lineTo(37, 44); g.lineTo(27, 46); g.lineTo(20, 22); g.fill();
    for (let i = 0; i < 460; i++) { const y = rnd() * rnd() * 100, sp = 19 - y * 0.12; g.fillStyle = `rgba(${90 + rnd() * 50 | 0},10,8,${0.55 + rnd() * 0.4})`; g.fillRect(32 + (rnd() - 0.5) * 2 * sp, y, 1 + rnd() * 3, 2 + rnd() * 7); }
    for (let i = 0; i < 24; i++) { g.fillStyle = `rgba(104,11,9,${0.65 + rnd() * 0.3})`; g.fillRect(18 + rnd() * 28, 8 + rnd() * 24, 1 + (rnd() < 0.4 ? 1 : 0), 34 + rnd() * 70); }
    for (const x0 of [8, 50]) for (let k = 0; k < 4; k++) { g.fillStyle = 'rgba(100,11,9,0.8)'; g.fillRect(x0 + k * 2, 60 + k, 1.5, 12); }   // where her hands have been, at her hips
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
  for (const [x, turn] of seated ? [] : [[-0.075, 0.2], [0.085, -0.08]]) {
    add(new THREE.CylinderGeometry(0.036, 0.027, 0.3, 7), skin, x, 0.23, 0.01);                              // shin to ankle
    const foot = add(new THREE.BoxGeometry(0.078, 0.045, HU), skin, x, 0.03, -0.055); foot.rotation.y = turn;
    add(new THREE.BoxGeometry(0.07, 0.07, 0.07), skin, x, 0.055, 0.03).rotation.y = turn;                    // the heel
  }
  // The nightdress, over the body under it: off the shoulders, in at the waist, round the hips,
  // and then hanging straight to mid-shin. (Half-widths; she is about 0.62 as deep as she is wide.)
  const prof = [[0.2, 0.2], [0.19, 0.3], [0.178, KNEE], [0.172, CROTCH - 0.06], [0.17, CROTCH + 0.07], [0.135, WAIST - 0.03], [0.118, WAIST + 0.05], [0.14, Y(2.25)], [0.152, Y(2)], [0.15, Y(1.75)], [0.128, SH - 0.02], [0.075, SH + 0.035], [0.046, SH + 0.05]].map(([r, y]) => new THREE.Vector2(r, y));
  const plain = new THREE.MeshStandardMaterial({ color: 0xdedbd1, roughness: 0.95, emissive: em, fog });
  const dress = add(new THREE.LatheGeometry(seated ? prof.filter((v) => v.y > CROTCH - 0.065) : prof, 16), seated ? plain : white, 0, 0, 0);
  if (seated) {                                               // sitting: her lap, and the dress falling from her knees
    add(new THREE.BoxGeometry(0.33, 0.15, 0.5), plain, 0, CROTCH + 0.02, -0.24);
    add(new THREE.CylinderGeometry(0.15, 0.19, 0.5, 8), plain, 0, CROTCH - 0.27, -0.46);
    for (const x of [-0.08, 0.08]) add(new THREE.BoxGeometry(0.07, 0.045, HU), skin, x, CROTCH - 0.52, -0.52);
  }
  dress.scale.z = 0.62;
  dress.rotation.z = 0.03;                                    // she stands a little crooked
  add(new THREE.CylinderGeometry(0.04, 0.047, CHIN + 0.03 - SH, 8), skin, 0.003, (CHIN + 0.03 + SH) / 2 + 0.02, 0.012);   // neck: half the width of the head
  // Arms, bare from the shoulder: elbow at the waist, wrist at the crotch, fingertips at mid-thigh.
  const UP = SH - 0.03 - WAIST, FORE = WAIST - CROTCH + 0.01, HAND = HU * 0.76;
  const blood = new THREE.MeshStandardMaterial({ color: 0x520a08, roughness: 0.75, emissive: new THREE.Color(0x300504).multiplyScalar(Math.min(1, em.r / 0.3)), fog });
  const tooth = new THREE.MeshStandardMaterial({ color: 0xe6e3d0, roughness: 0.4, emissive: new THREE.Color(0xa8a696).multiplyScalar(Math.min(1, em.r / 0.3)), fog });
  const arms = [];
  for (const [sx, drop, fwd] of [[-1, 0, 0.045], [1, -0.014, -0.02]]) {
    add(new THREE.SphereGeometry(0.047, 9, 7), skin, sx * 0.158, SH - 0.035 + drop, 0.005).scale.set(0.95, 1.05, 0.95);   // the point of the shoulder
    const arm = new THREE.Group(); arm.position.set(sx * 0.172, SH - 0.03 + drop, 0.005); arm.rotation.set(fwd * 2 + (seated ? 0.42 : 0), 0, sx * 0.07); f.add(arm); arm.userData.base = arm.rotation.clone(); arms.push(arm);
    add(new THREE.CylinderGeometry(0.036, 0.028, UP, 7), skin, 0, -UP / 2, 0, arm);
    const fore = new THREE.Group(); fore.position.set(0, -UP, 0); fore.rotation.set(-0.1 - fwd + (seated ? 0.75 : 0), 0, -sx * 0.04 * (seated ? -4 : 1)); arm.add(fore);
    add(new THREE.SphereGeometry(0.029, 7, 6), skin, 0, 0, 0, fore);                                         // elbow
    add(new THREE.CylinderGeometry(0.028, 0.019, FORE, 7), skin, 0, -FORE / 2, 0, fore);
    // The hand: palm, a thumb, four fingers a little curled.
    const hand = new THREE.Group(); hand.position.set(0, -FORE, 0); hand.rotation.set(-0.12, sx * 0.5, 0); fore.add(hand);
    add(new THREE.BoxGeometry(0.058, HAND * 0.5, 0.02), sx > 0 ? blood : skin, 0, -HAND * 0.25, 0, hand);
    if (sx > 0) add(new THREE.CylinderGeometry(0.024, 0.0205, FORE * 0.45, 7), blood, 0, -FORE * 0.775, 0, fore);   // (she has had that hand to her face)
    add(new THREE.BoxGeometry(0.014, 0.055, 0.014), skin, -sx * 0.036, -HAND * 0.22, -0.006, hand).rotation.z = -sx * 0.45;
    for (let k = 0; k < 4; k++) { const L = HAND * (0.46 - Math.abs(k - 1.3) * 0.05); const fg = new THREE.Mesh(new THREE.BoxGeometry(0.0115, L, 0.012), blood); fg.geometry.translate(0, -L / 2, 0); fg.position.set(-0.0225 + k * 0.015, -HAND * 0.5, 0); fg.rotation.set(-0.25 - k * 0.06, 0, (k - 1.5) * 0.04); hand.add(fg); }
  }
  // Her head. The group sits at the chin; everything in it is measured up from there. The face
  // is painted (juneFace) on a head-shaped mesh, so it has shading instead of parts; only the eyes
  // (which stand out of it), their lids and the nose are modelled. The hair is in sheets cut into
  // strands (juneHair), as hair is done at this size, not in sticks.
  const head = new THREE.Group(); head.position.set(0.004, CHIN, 0.005); f.add(head);
  const skull = new THREE.Group(); skull.rotation.set(-0.1, 0, 0.15); head.add(skull);       // tipped to one side, a little bowed
  const HW = HU * 0.68 / 2, RY = HU / 2.12, RZ = 0.093, EYE = RY * 1.12, EW = HW * 2 / 5;     // half-width; the skull's half-height; its depth; the eye line; one eye-width
  juneFace ??= paintFace(); juneEye ??= paintEye(); juneHair ??= [paintHair(false), paintHair(true)];
  const faceM = new THREE.MeshStandardMaterial({ map: juneFace, roughness: 0.85, emissive: em.clone().multiplyScalar(0.9), emissiveMap: juneFace, fog });   // (her face has to show without a light on it)
  const lidM = new THREE.MeshStandardMaterial({ color: 0x77766e, roughness: 0.9, emissive: em.clone().multiplyScalar(0.3), fog });
  const eyeM = new THREE.MeshStandardMaterial({ map: juneEye, roughness: 0.3, emissive: new THREE.Color(0xd8d8cc).multiplyScalar(Math.min(1, em.r / 0.25)), emissiveMap: juneEye, fog });        // (her eyes show in the dark)
  const hg = new THREE.SphereGeometry(1, 20, 16), hp = hg.attributes.position;
  for (let k = 0; k < hp.count; k++) {
    let x = hp.getX(k) * HW, y = hp.getY(k) * RY, z = hp.getZ(k) * RZ;
    if (y < 0) {                                                // narrowing below the cheeks; and from the upper lip down, no jaw: a stump
      const t = -y / RY, k = Math.max(0, (t - 0.5) / 0.5);
      x *= (1 - 0.3 * Math.pow(t, 1.3)) * (1 - 0.5 * k); z = z * (1 - 0.14 * t) * (1 - 0.55 * k) + 0.012 * k;
      if (k > 0) y = -RY * (0.5 + 0.3 * k);
    }
    hp.setXYZ(k, x, y, z);
  }
  hg.computeVertexNormals();
  add(hg, faceM, 0, EYE, 0, skull);
  for (const sx of [-1, 1]) {
    const r = sx < 0 ? 0.0215 : 0.0195;
    const eye = add(new THREE.SphereGeometry(r, 12, 10), eyeM, sx * EW, EYE + 0.002, -0.08, skull);            // out of its socket
    eye.rotation.set(sx < 0 ? 0.1 : -0.06, sx < 0 ? -0.16 : 0.2, 0);                                          // (not looking quite the same way)
    const lid = add(new THREE.SphereGeometry(r * 1.1, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.36), lidM, sx * EW, EYE + 0.002, -0.081, skull); lid.rotation.x = 0.42;   // the upper lid, pulled right back
  }
  const nose = add(new THREE.CylinderGeometry(0.004, 0.0105, 0.05, 5), faceM.clone(), 0, EYE - 0.03, -RZ - 0.002, skull); nose.material.map = nose.material.emissiveMap = null; nose.material.color.set(0xc9c7bc); nose.rotation.x = 0.3;
  // What hangs where her jaw was: her tongue, and a few teeth on threads of it. And all of it
  // down her neck and the front of her dress.
  const MY = EYE - RY * 0.5;                                                                    // the line it was torn along
  const tongue = add(new THREE.CapsuleGeometry(0.015, 0.1, 3, 6), blood, 0.008, MY - 0.075, -0.05, skull); tongue.rotation.set(0.2, 0, -0.14); tongue.scale.z = 0.55;   // all of it, down past where her chin was
  for (const [x, len, z, wd] of [[-0.046, 0.085, -0.035, 0.016], [-0.036, 0.04, -0.052, 0.011], [0.045, 0.06, -0.038, 0.017], [0.034, 0.1, -0.05, 0.009], [-0.004, 0.035, -0.03, 0.02], [0.018, 0.07, -0.028, 0.012]]) {
    const rag = add(new THREE.BoxGeometry(wd, len, 0.005), Math.abs(x) > 0.04 ? lidM : blood, x, MY - len / 2 + 0.004, z, skull); rag.rotation.set((x * 31) % 0.3, x * 9, (x * 53) % 0.35);   // rags of cheek and what was under it
  }
  for (const [x, len, z] of [[-0.03, 0.035, -0.06], [-0.014, 0.09, -0.068], [0.024, 0.055, -0.064], [0.038, 0.025, -0.052], [0.004, 0.125, -0.06]]) {
    add(new THREE.BoxGeometry(0.0035, len, 0.0035), blood, x, MY - len / 2, z, skull);
    add(new THREE.BoxGeometry(0.011, 0.016, 0.009), tooth, x, MY - len - 0.007, z, skull).rotation.z = (x * 40) % 0.6;
  }
  add(new THREE.CylinderGeometry(0.043, 0.05, CHIN + 0.05 - SH, 8, 1, true, Math.PI * 0.55, Math.PI * 0.9), blood, 0.003, (CHIN + 0.05 + SH) / 2 + 0.02, 0.012);   // down her throat
  // Hair: a sheet of it from the crown down her back and sides to the waist, uneven; a thinner,
  // wilder layer over that; and some of it hanging over one side of her face.
  const hairM = juneHair.map((t) => new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, emissive: em.clone().multiplyScalar(0.09), emissiveMap: t, alphaTest: 0.5, side: THREE.DoubleSide, fog }));
  const sheet = (mat, phi0, len, k, bottom, rough) => {
    const pts = [[0.128, bottom], [0.122, bottom * 0.5], [0.114, -0.02], [0.107, RY * 0.9], [0.1, RY * 1.6], [0.07, RY * 2.0], [0.018, RY * 2.12 + 0.012]].map(([r, y]) => new THREE.Vector2(r * k, y));
    const g = new THREE.LatheGeometry(pts, 22, phi0, len), q = g.attributes.position, n = pts.length;
    for (let a = 0; a <= 22; a++) { const d = (rnd() - 0.5) * rough; for (let b = 0; b < n; b++) { const w = 1 + d * (1 - b / (n - 1)), id = a * n + b; q.setX(id, q.getX(id) * w); q.setZ(id, q.getZ(id) * w); } }   // clumped: in and out, more so lower down
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.scale.x = 0.87; skull.add(m); return m;
  };
  sheet(hairM[0], -Math.PI * 0.7, Math.PI * 1.4, 1, -0.5, 0.2);
  sheet(hairM[1], -Math.PI * 0.74, Math.PI * 1.48, 1.07, -0.58, 0.45);
  sheet(hairM[1], Math.PI * 0.68, Math.PI * 0.29, 1.12, -0.26, 0.2);      // over her face, on one side
  sheet(hairM[1], -Math.PI * 0.86, Math.PI * 0.14, 1.1, -0.2, 0.2);       // and a little on the other
  f.userData.june = { head, arms, dress };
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

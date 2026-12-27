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
export function standingFigure({ glow = 0x8a8880, scale = 1.2 } = {}) {
  const f = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xe8e6de, roughness: 0.9, emissive: glow, fog: false });
  const skin = new THREE.MeshStandardMaterial({ color: 0xcfcac0, roughness: 0.8, emissive: new THREE.Color(glow).multiplyScalar(0.7), fog: false });
  const hair = new THREE.MeshStandardMaterial({ color: 0x08080a, roughness: 1, fog: false });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); f.add(m); return m; };
  add(new THREE.CylinderGeometry(0.17, 0.32, 1.25, 10), white, 0, 0.66, 0);
  add(new THREE.CylinderGeometry(0.15, 0.17, 0.32, 10), white, 0, 1.42, 0);
  for (const x of [-0.2, 0.2]) add(new THREE.CapsuleGeometry(0.045, 0.5, 3, 6), skin, x, 1.15, 0);
  const head = new THREE.Group(); head.position.set(0, 1.58, 0); f.add(head);
  const h = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); head.add(m); };
  h(new THREE.SphereGeometry(0.11, 10, 8), skin, 0, 0.1, 0);
  h(new THREE.BoxGeometry(0.26, 0.75, 0.1), hair, 0, -0.18, 0.07);
  h(new THREE.BoxGeometry(0.25, 0.66, 0.05), hair, 0, -0.11, -0.12);
  h(new THREE.SphereGeometry(0.12, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), hair, 0, 0.12, 0);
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

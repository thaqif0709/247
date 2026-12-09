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

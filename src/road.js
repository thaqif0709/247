// Route 9: an endless road built from chunks that are recycled as the lorry drives.
// Distance along the road is `s` (metres). The lorry drives toward -Z, so s ≈ -z.
import * as THREE from 'three';
import { Scenery } from './scenery.js';

export const LANE_W = 3.6;          // one lane
export const ROAD_HALF = 4.5;       // lane + shoulder
export const CHUNK = 120;           // metres per chunk
export const KM = 1000;
export const START_KM = 108;        // kilometre marker at s = 0
const STEP = 3;                     // ribbon resolution in metres

// Centre line of the road: gentle curves from a sum of sines.
export function roadX(s) {
  return 38 * Math.sin(s * 0.0021) + 22 * Math.sin(s * 0.0047 + 1.3) + 9 * Math.sin(s * 0.0111 + 0.4);
}
export function roadSlope(s) {
  return 38 * 0.0021 * Math.cos(s * 0.0021) + 22 * 0.0047 * Math.cos(s * 0.0047 + 1.3) + 9 * 0.0111 * Math.cos(s * 0.0111 + 0.4);
}
// World point at distance s, offset d metres to the right of the centre line.
export function roadPoint(s, d, out = { x: 0, z: 0 }) {
  const k = roadSlope(s), n = Math.hypot(1, k);
  out.x = roadX(s) + d / n;
  out.z = -s + (d * k) / n;
  return out;
}
// Yaw (rotation.y) that faces along the road in the direction of travel.
export function roadYaw(s) { return -Math.atan(roadSlope(s)); }
// Signed distance of a world point from the centre line (+ = right side).
export function lateralOf(x, z) {
  const s = -z;
  return (x - roadX(s)) / Math.hypot(1, roadSlope(s));
}
export function kmAt(s) { return START_KM + s / KM; }

// Clear zones: stretches of verge that belong to a delivery place (see places.js). Nothing
// is planted inside one. Each is { s0, s1, d0, d1 } in road coordinates (metres along the
// road, metres right of the centre line); `lampMargin` also keeps streetlights away.
const clearZones = [];
export function addClearZone(zone) { clearZones.push(zone); }
export function inClearZone(s, d, margin = 0) {
  for (const z of clearZones) {
    if (s > z.s0 - margin && s < z.s1 + margin && d > z.d0 - margin && d < z.d1 + margin) return z;
  }
  return null;
}
function nearClearZone(s) {
  for (const z of clearZones) if (s > z.s0 - (z.lampMargin ?? 0) && s < z.s1 + (z.lampMargin ?? 0)) return true;
  return false;
}

function rng(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Accumulates flat strips that follow the road into one geometry.
class StripBuilder {
  constructor() { this.pos = []; this.uv = []; this.idx = []; }
  strip(s0, s1, d0, d1, y, step = STEP) {
    const n = Math.max(1, Math.ceil((s1 - s0) / step));
    const base = this.pos.length / 3;
    const a = {}, b = {};
    for (let i = 0; i <= n; i++) {
      const s = s0 + ((s1 - s0) * i) / n;
      roadPoint(s, d0, a); roadPoint(s, d1, b);
      this.pos.push(a.x, y, a.z, b.x, y, b.z);
      this.uv.push(0, s / 6, 1, s / 6);
    }
    for (let i = 0; i < n; i++) {
      const p = base + i * 2;
      this.idx.push(p, p + 1, p + 2, p + 1, p + 3, p + 2);
    }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.idx);
    g.computeVertexNormals();
    return g;
  }
}

function makeAsphaltTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#2a2b2d'; g.fillRect(0, 0, 128, 128);
  const r = rng(7);
  for (let i = 0; i < 900; i++) {
    const v = 30 + r() * 40;
    g.fillStyle = `rgb(${v},${v},${v + 3})`;
    g.fillRect(r() * 128, r() * 128, 1 + r() * 2, 1 + r() * 2);
  }
  // A few cracks and wet patches.
  g.strokeStyle = 'rgba(10,10,12,0.8)';
  for (let i = 0; i < 6; i++) {
    g.beginPath(); let x = r() * 128, y = r() * 128; g.moveTo(x, y);
    for (let j = 0; j < 5; j++) { x += (r() - 0.5) * 30; y += r() * 20; g.lineTo(x, y); }
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// What a night can change about the road's furniture: kmLabel(km) gives the number painted on a
// kilometre post (null for no post); extraPosts are more posts, [{ s, label }].
export const roadOpts = { kmLabel: null, extraPosts: [] };
const signCache = new Map();
// Malaysian-style kilometre post: white plate, black numbers.
function kmSignTexture(km) {
  if (signCache.has(km)) return signCache.get(km);
  const c = document.createElement('canvas');
  c.width = 64; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#e8eadf'; g.fillRect(0, 0, 64, 128);
  g.fillStyle = '#d8a520'; g.fillRect(0, 0, 64, 22);
  g.strokeStyle = '#1a1a1a'; g.lineWidth = 3; g.strokeRect(2, 2, 60, 124);
  g.fillStyle = '#1a1a1a'; g.textAlign = 'center';
  g.font = 'bold 15px monospace'; g.fillText('KM', 32, 50);
  g.font = 'bold 26px monospace'; g.fillText(String(km), 32, 90);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  signCache.set(km, t);
  return t;
}

// Streetlights come in short stretches (a village, a junction), then the road goes dark again.
const BLOCK = 900;
const LAMP_GAP = 45;
const stretchCache = new Map();
export function litStretch(block) {
  if (stretchCache.has(block)) return stretchCache.get(block);
  const r = rng(block * 7919 + 3);
  let st = null;
  if (block === 0) st = { a: 150, b: 420 };              // one early, so the player sees them
  else if (r() < 0.55) { const a = block * BLOCK + 100 + r() * 400; st = { a, b: a + 160 + r() * 220 }; }
  stretchCache.set(block, st);
  return st;
}
function lampState(s) {
  const v = rng(Math.round(s) * 31 + 11)();
  return v < 0.1 ? 'dead' : v < 0.2 ? 'flicker' : 'on';
}

function haloTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.25, 'rgba(255,255,255,0.35)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

const SODIUM = 0xff9a40;
const LIGHT_POOL = 4;
const SEE = 105;         // metres: beyond this the fog hides everything that is not a light
const SEE_BEHIND = 70;   // and this far back is all the mirrors can make out

export class Road {
  constructor(scene) {
    this.scene = scene;
    this.chunks = new Map();
    const asphalt = makeAsphaltTexture();
    asphalt.repeat.set(2, 1);
    this.mat = {
      road: new THREE.MeshStandardMaterial({ color: 0x9a9a9e, map: asphalt, roughness: 0.28, metalness: 0.15 }),
      ground: new THREE.MeshStandardMaterial({ color: 0x1a2414, roughness: 1 }),
      white: new THREE.MeshStandardMaterial({ color: 0xd8d8d0, roughness: 0.5 }),
      centre: new THREE.MeshStandardMaterial({ color: 0xd8d8d0, roughness: 0.5 }),
      post: new THREE.MeshStandardMaterial({ color: 0xbdbdb4, roughness: 0.7 }),
      reflector: new THREE.MeshStandardMaterial({ color: 0xffb040, emissive: 0x3a1c00, roughness: 0.2 }),
    };
    this.geo = {
      post: new THREE.BoxGeometry(0.1, 1.1, 0.1).translate(0, 0.55, 0),
      reflector: new THREE.BoxGeometry(0.12, 0.18, 0.12).translate(0, 0.95, 0),
      signPost: new THREE.BoxGeometry(0.08, 1.4, 0.08).translate(0, 0.7, 0),
      signPlate: new THREE.PlaneGeometry(0.5, 1.0),
      lampPole: new THREE.CylinderGeometry(0.09, 0.12, 8, 6).translate(0, 4, 0),
      lampArm: new THREE.BoxGeometry(2.6, 0.08, 0.08).translate(1.3, 7.9, 0),
      lampHead: new THREE.BoxGeometry(0.7, 0.14, 0.3).translate(2.5, 7.78, 0),
    };
    this.mat.lampOn = new THREE.MeshBasicMaterial({ color: SODIUM });
    this.mat.lampFlicker = new THREE.MeshBasicMaterial({ color: SODIUM });
    this.mat.lampDead = new THREE.MeshStandardMaterial({ color: 0x2a2620, roughness: 0.6 });
    const halo = haloTexture();
    this.mat.halo = new THREE.SpriteMaterial({ map: halo, color: SODIUM, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending });
    this.mat.haloFlicker = this.mat.halo.clone();

    // A fixed pool of real lights moves to whichever lamps are nearest, so the light count never changes.
    this.lights = [];
    for (let i = 0; i < LIGHT_POOL; i++) {
      const l = new THREE.SpotLight(SODIUM, 0, 0, 0.95, 0.7, 1.5);
      scene.add(l, l.target);
      this.lights.push(l);
    }
    this.flicker = 1;
    // Trees, undergrowth, grass and roadside clutter (see scenery.js).
    this.scenery = new Scenery({ roadPoint, roadYaw, inClearZone, CHUNK,
      lampAt: (s) => { const st = litStretch(Math.floor(s / BLOCK)); return !!st && s > st.a - 8 && s < st.b + 8 && Math.abs(s - Math.round(s / LAMP_GAP) * LAMP_GAP) < 8; } });
  }

  // Every lamp position in the chunks that exist right now.
  *lamps() { for (const g of this.chunks.values()) yield* g.userData.lamps; }

  updateLights(s, t) {
    // Flickering lamps buzz on and off in bursts.
    const f = Math.sin(t * 23) * Math.sin(t * 3.7) > -0.2 && Math.sin(t * 0.9) > -0.6 ? 1 : 0.08;
    this.flicker = f;
    this.mat.lampFlicker.color.setHex(f > 0.5 ? SODIUM : 0x3a2a18);
    this.mat.haloFlicker.opacity = f;
    const near = [...this.lamps()]
      .filter((l) => l.state !== 'dead' && l.s > s - 25 && l.s < s + 140)
      .sort((a, b) => Math.abs(a.s - s - 20) - Math.abs(b.s - s - 20))
      .slice(0, LIGHT_POOL);
    this.lights.forEach((light, i) => {
      const l = near[i];
      if (!l) { light.intensity = 0; return; }
      light.position.set(l.hx, 7.7, l.hz);
      light.target.position.set(l.hx, 0, l.hz);
      light.target.updateMatrixWorld();
      light.intensity = 1500 * (l.state === 'flicker' ? f : 1);
    });
  }

  update(s, t = 0) {
    const k0 = Math.floor(s / CHUNK) - 2, k1 = Math.floor(s / CHUNK) + 8;
    for (let k = k0; k <= k1; k++) if (!this.chunks.has(k)) this.chunks.set(k, this.buildChunk(k));
    for (const [k, group] of this.chunks) {
      if (k < k0 || k > k1) { this.disposeChunk(group); this.chunks.delete(k); continue; }
      // The fog has swallowed everything by about 100 m, so the greenery of chunks further
      // off than that (ahead, or behind in the mirrors) is not drawn at all.
      for (const half of group.userData.scenery.children) half.visible = half.userData.s1 > s - SEE_BEHIND && half.userData.s0 < s + SEE;
    }
    this.scenery.setTime(t);
    this.updateLights(s, t);
  }

  buildChunk(k) {
    const s0 = k * CHUNK, s1 = s0 + CHUNK;
    const group = new THREE.Group();
    const r = rng(k * 9973 + 17);
    const own = []; // geometries owned by this chunk

    const add = (geo, mat) => { own.push(geo); const m = new THREE.Mesh(geo, mat); group.add(m); return m; };

    const road = new StripBuilder(); road.strip(s0, s1, -ROAD_HALF, ROAD_HALF, 0);
    add(road.build(), this.mat.road);

    const ground = new StripBuilder();
    ground.strip(s0, s1, -90, -ROAD_HALF, -0.04, 6);
    ground.strip(s0, s1, ROAD_HALF, 90, -0.04, 6);
    add(ground.build(), this.mat.ground);

    const white = new StripBuilder();
    white.strip(s0, s1, -3.62, -3.5, 0.012);
    white.strip(s0, s1, 3.5, 3.62, 0.012);
    add(white.build(), this.mat.white);

    const centre = new StripBuilder(); // dashed white centre line: 3 m on, 9 m off
    for (let d = Math.ceil(s0 / 12) * 12; d < s1; d += 12) centre.strip(d, Math.min(d + 3, s1), -0.07, 0.07, 0.012, 1.5);
    if (centre.pos.length) add(centre.build(), this.mat.centre);

    const p = {};
    const dummy = new THREE.Object3D();

    // Everything that grows: trees, undergrowth, grass; and the ditch along each verge.
    const ditch = new StripBuilder();
    const scenery = this.scenery.build(k, ditch);
    if (ditch.pos.length) add(ditch.build(), this.scenery.ditch);
    group.add(scenery);
    group.userData.scenery = scenery;

    // Reflector posts every 40 m on both sides.
    const postS = [];
    for (let d = Math.ceil(s0 / 40) * 40; d < s1; d += 40) postS.push(d);
    const posts = new THREE.InstancedMesh(this.geo.post, this.mat.post, postS.length * 2);
    const refl = new THREE.InstancedMesh(this.geo.reflector, this.mat.reflector, postS.length * 2);
    postS.forEach((s, i) => {
      [-5.4, 5.4].forEach((d, j) => {
        roadPoint(s, d, p);
        dummy.position.set(p.x, 0, p.z); dummy.rotation.set(0, roadYaw(s), 0); dummy.scale.setScalar(inClearZone(s, d) ? 0 : 1);
        dummy.updateMatrix();
        posts.setMatrixAt(i * 2 + j, dummy.matrix); refl.setMatrixAt(i * 2 + j, dummy.matrix);
      });
    });
    group.add(posts, refl);

    // Kilometre markers: one at each whole kilometre, plus any the night has added (roadOpts).
    const post = (s, label) => {
      if (inClearZone(s, -6.0)) return;
      roadPoint(s, -6.0, p);
      const sign = new THREE.Group();
      sign.position.set(p.x, 0, p.z);
      sign.rotation.y = roadYaw(s);
      sign.add(new THREE.Mesh(this.geo.signPost, this.mat.post));
      const plateMat = new THREE.MeshStandardMaterial({ map: kmSignTexture(label), emissiveMap: kmSignTexture(label), emissive: 0x333333, roughness: 0.4 });
      const plate = new THREE.Mesh(this.geo.signPlate, plateMat);
      plate.position.y = 1.7;
      sign.add(plate);
      group.userData.materials = (group.userData.materials || []).concat(plateMat);
      group.add(sign);
    };
    for (let m = Math.ceil(START_KM + s0 / KM); (m - START_KM) * KM < s1; m++) {
      const label = roadOpts.kmLabel ? roadOpts.kmLabel(m) : m;
      if (label != null) post((m - START_KM) * KM, label);
    }
    for (const e of roadOpts.extraPosts) if (e.s >= s0 && e.s < s1) post(e.s, e.label);

    // Streetlights on the left verge, arms reaching over the lane.
    group.userData.lamps = [];
    for (let ls = Math.ceil(s0 / LAMP_GAP) * LAMP_GAP; ls < s1; ls += LAMP_GAP) {
      const st = litStretch(Math.floor(ls / BLOCK));
      if (!st || ls < st.a || ls > st.b || nearClearZone(ls)) continue;
      const state = lampState(ls);
      roadPoint(ls, -6.6, p);
      const yaw = roadYaw(ls);
      const lamp = new THREE.Group();
      lamp.position.set(p.x, 0, p.z);
      lamp.rotation.y = yaw;
      lamp.add(new THREE.Mesh(this.geo.lampPole, this.mat.post));
      lamp.add(new THREE.Mesh(this.geo.lampArm, this.mat.post));
      const headMat = state === 'on' ? this.mat.lampOn : state === 'flicker' ? this.mat.lampFlicker : this.mat.lampDead;
      lamp.add(new THREE.Mesh(this.geo.lampHead, headMat));
      if (state !== 'dead') {
        const halo = new THREE.Sprite(state === 'on' ? this.mat.halo : this.mat.haloFlicker);
        halo.position.set(2.5, 7.65, 0);
        halo.scale.set(7, 7, 1);
        lamp.add(halo);
      }
      group.add(lamp);
      const h = roadPoint(ls, -6.6 + 2.5, {});
      group.userData.lamps.push({ s: ls, hx: h.x, hz: h.z, state });
    }

    group.userData.own = own;
    this.scene.add(group);
    return group;
  }

  disposeChunk(group) {
    this.scene.remove(group);
    for (const g of group.userData.own) g.dispose();
    for (const m of group.userData.materials || []) m.dispose();
    group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
  }
}

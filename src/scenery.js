// What grows beside Route 9: forest edge, rubber and oil-palm estates, undergrowth, grass,
// ditches and the odd thing left to rust. Everything is instanced per road chunk and placed
// from a seeded RNG, so a chunk always looks the same. Layers, from the tarmac outwards:
// verge grass -> ferns and shrubs -> trees -> a dark tree line -> fog.
import * as THREE from 'three';

// ---------- Building low-poly shapes with vertex colours ----------
class Mesher {
  constructor(seed) { this.pos = []; this.col = []; this.r = rnd(seed); this.c = new THREE.Color(); }
  tri(a, b, c, color, both = false) {
    const k = this.c.set(color);
    this.pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    for (let i = 0; i < 3; i++) this.col.push(k.r, k.g, k.b);
    if (both) this.tri(a, c, b, color);
  }
  quad(a, b, c, d, color, both = false) { this.tri(a, b, c, color, both); this.tri(a, c, d, color, both); }
  // Any three.js geometry, moved by `m`. `shade(y01)` may darken it from top to bottom.
  add(geo, m, color, shade) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const p = g.attributes.position, v = new THREE.Vector3();
    g.computeBoundingBox();
    const y0 = g.boundingBox.min.y, h = g.boundingBox.max.y - y0 || 1;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const k = this.c.set(color);
      if (shade) k.multiplyScalar(shade((v.y - y0) / h));
      v.applyMatrix4(m);
      this.pos.push(v.x, v.y, v.z); this.col.push(k.r, k.g, k.b);
    }
    if (g !== geo) g.dispose();
    geo.dispose();
  }
  // A tapered limb from a to b.
  limb(a, b, r0, r1, sides, color, capped = false) {
    const dir = new THREE.Vector3().subVectors(b, a), len = dir.length();
    const m = new THREE.Matrix4().compose(a, new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize()), ONE);
    this.add(new THREE.CylinderGeometry(r1, r0, len, sides, 1, !capped).translate(0, len / 2, 0), m, color);
  }
  // A lump of foliage: a squashed, turned icosahedron, darker underneath.
  clump(x, y, z, rx, ry, rz, color) {
    const r = this.r;
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 0.6, r() * 6, r() * 0.6)), new THREE.Vector3(rx, ry, rz));
    this.add(new THREE.IcosahedronGeometry(1, 0), m, color, (t) => 0.55 + 0.45 * t);
  }
  // Corners that share a place and a colour become one vertex (the materials are flat-shaded
  // from screen derivatives, so no normals are needed and nothing changes to look at): about
  // a quarter of the vertices to transform.
  build() {
    const seen = new Map(), pos = [], col = [], idx = [];
    for (let i = 0; i < this.pos.length; i += 3) {
      const key = `${Math.round(this.pos[i] * 500)},${Math.round(this.pos[i + 1] * 500)},${Math.round(this.pos[i + 2] * 500)},${Math.round(this.col[i] * 400)},${Math.round(this.col[i + 1] * 400)},${Math.round(this.col[i + 2] * 400)}`;
      let n = seen.get(key);
      if (n === undefined) { n = pos.length / 3; seen.set(key, n); pos.push(this.pos[i], this.pos[i + 1], this.pos[i + 2]); col.push(this.col[i], this.col[i + 1], this.col[i + 2]); }
      idx.push(n);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.userData.tris = idx.length / 3;
    return g;
  }
}
const UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function rnd(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Colours (it is night: these are what the headlights and the torch find).
const LEAF = [0x14241a, 0x1b2e1c, 0x10201c, 0x22341c];
const BARK = 0x1c140e, BARK_GREY = 0x45443c, BARK_PALE = 0x5a554a, BARK_BIG = 0x2c241a, PALM_TRUNK = 0x241c14;

// A trunk that leans and tapers: a few limbs end to end. Returns the top.
function trunk(m, h, r0, r1, lean, sides, color, parts = 3) {
  const r = m.r, a = r() * 6.28;
  let p = V(0, -0.15, 0);
  for (let i = 1; i <= parts; i++) {
    const t = i / parts, bend = lean * t * t * h;
    const q = V(Math.cos(a) * bend + (r() - 0.5) * 0.12 * h * 0.1, h * t, Math.sin(a) * bend + (r() - 0.5) * 0.12 * h * 0.1);
    m.limb(p, q, r0 + (r1 - r0) * ((i - 1) / parts), r0 + (r1 - r0) * t, sides, color);
    p = q;
  }
  return p;
}

// Forest-edge tree: a leaning trunk, a fork or two, foliage in clumps at several heights.
function jungleTree(seed, h, spread) {
  const m = new Mesher(seed), r = m.r;
  const top = trunk(m, h * 0.62, 0.3, 0.16, 0.1 + r() * 0.08, 5, BARK, 2);
  const tips = [top.clone().add(V(0, h * 0.2, 0))];
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + r(), from = V(top.x * 0.7, h * (0.36 + r() * 0.2), top.z * 0.7);
    const to = from.clone().add(V(Math.cos(a) * spread * (0.6 + r() * 0.4), h * (0.14 + r() * 0.12), Math.sin(a) * spread * (0.6 + r() * 0.4)));
    m.limb(from, to, 0.11, 0.05, 3, BARK);
    tips.push(to);
  }
  m.limb(top, tips[0], 0.15, 0.06, 3, BARK);
  tips.forEach((t, i) => m.clump(t.x, t.y + 0.4, t.z, spread * (0.5 + r() * 0.3), h * (0.09 + r() * 0.06), spread * (0.5 + r() * 0.3), LEAF[i % LEAF.length]));
  // A low skirt of leaves where the light reaches at a clearing's edge, and a creeper.
  m.clump((r() - 0.5) * 1.2, h * 0.28, (r() - 0.5) * 1.2, spread * 0.42, h * 0.07, spread * 0.42, LEAF[2]);
  m.limb(V(tips[1].x, tips[1].y, tips[1].z), V(tips[1].x * 0.9, h * 0.08, tips[1].z * 0.9), 0.025, 0.02, 3, 0x18261a);
  return m.build();
}

// Rubber tree: a straight grey trunk with a tapping scar, a sparse high crown.
function rubberTree(seed) {
  const m = new Mesher(seed), r = m.r, h = 9;
  const top = trunk(m, h * 0.7, 0.17, 0.1, 0.035, 5, BARK_GREY, 2);
  m.limb(V(0.02, 1.0, 0.02), V(0.02, 1.5, 0.02), 0.185, 0.175, 5, 0x8a8674);   // the tapping panel
  m.add(new THREE.BoxGeometry(0.12, 0.14, 0.12), new THREE.Matrix4().makeTranslation(0.2, 0.95, 0), 0x1a1a18);   // the cup
  for (let i = 0; i < 4; i++) {
    const a = i * 1.6 + r(), to = top.clone().add(V(Math.cos(a) * (1.3 + r()), 1.4 + r() * 1.6, Math.sin(a) * (1.3 + r())));
    m.limb(top.clone().add(V(0, -r() * 1.2, 0)), to, 0.07, 0.03, 4, BARK_GREY);
    m.clump(to.x, to.y + 0.2, to.z, 0.9 + r() * 0.5, 0.5 + r() * 0.3, 0.9 + r() * 0.5, LEAF[(i + 1) % LEAF.length]);
  }
  return m.build();
}

// One of the giants: a tall pale column on buttress roots, its crown a long way up.
function giantTree(seed) {
  const m = new Mesher(seed), r = m.r, h = 26;
  const top = trunk(m, h * 0.72, 0.62, 0.36, 0.02, 6, BARK_BIG, 3);
  for (let i = 0; i < 4; i++) {   // buttresses: thin fins running out from the foot
    const a = i * 1.57 + r() * 0.5, c = Math.cos(a), s = Math.sin(a), out = 1.7 + r() * 0.7, up = 2.6 + r();
    const t = 0.07;
    const p0 = V(c * 0.45, up, s * 0.45), p1 = V(c * out, -0.1, s * out), p2 = V(c * 0.3, -0.1, s * 0.3);
    const n = V(-s * t, 0, c * t);
    m.tri(p0.clone().add(n), p1.clone().add(n), p2.clone().add(n), BARK_BIG);
    m.tri(p0.clone().sub(n), p2.clone().sub(n), p1.clone().sub(n), BARK_BIG);
    m.quad(p0.clone().add(n), p0.clone().sub(n), p1.clone().sub(n), p1.clone().add(n), 0x3a3024);
  }
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26 + r(), reach = 3.2 + r() * 2.2;
    const to = top.clone().add(V(Math.cos(a) * reach, 2 + r() * 3, Math.sin(a) * reach));
    m.limb(top.clone().add(V(0, -r() * 2, 0)), to, 0.16, 0.06, 4, BARK_BIG);
    m.clump(to.x, to.y + 0.5, to.z, 2.6 + r(), 1.3 + r() * 0.6, 2.6 + r(), LEAF[i % LEAF.length]);
  }
  m.clump(top.x, top.y + 4.2, top.z, 3.2, 1.8, 3.2, LEAF[1]);
  return m.build();
}

// Oil palm: a stout, scarred trunk and a head of long fronds that arch up and droop.
function oilPalm(seed) {
  const m = new Mesher(seed), r = m.r, h = 4.2 + r() * 1.2;
  m.limb(V(0, -0.1, 0), V(0.05, h * 0.5, 0), 0.34, 0.4, 6, PALM_TRUNK);
  m.limb(V(0.05, h * 0.5, 0), V(0.1, h, 0.04), 0.4, 0.3, 6, 0x2c2218);
  const head = V(0.1, h, 0.04);
  m.clump(head.x, head.y - 0.25, head.z, 0.55, 0.4, 0.55, 0x3a2414);   // fruit bunches and old frond bases
  const fronds = 11;
  for (let i = 0; i < fronds; i++) {
    const a = (i / fronds) * 6.28 + r() * 0.4, c = Math.cos(a), s = Math.sin(a);
    const L = 3.6 + r() * 1.0, rise = i % 3 === 0 ? 1.9 : 0.9 + r() * 0.6, droop = i % 3 === 0 ? 1.2 : 2.2 + r() * 0.9;
    const at = (t) => V(head.x + c * L * t, head.y + rise * Math.sin(t * 2.2) - droop * t * t, head.z + s * L * t);
    const w = (t) => 0.5 * Math.sin(Math.min(1, t * 1.6 + 0.12) * Math.PI) * 0.9 + 0.04;
    let p = at(0), pw = w(0);
    for (let j = 1; j <= 4; j++) {
      const t = j / 4, q = at(t), qw = w(t);
      const col = j < 3 ? LEAF[3] : LEAF[1];
      // Leaflets hang either side of the rib: a shallow inverted V.
      const sag = 0.16;
      m.quad(V(p.x - s * pw, p.y - sag, p.z + c * pw), p, q, V(q.x - s * qw, q.y - sag, q.z + c * qw), col, true);
      m.quad(p, V(p.x + s * pw, p.y - sag, p.z - c * pw), V(q.x + s * qw, q.y - sag, q.z - c * qw), q, col, true);
      p = q; pw = qw;
    }
  }
  return m.build();
}

// A dead tree: pale, barkless, a few broken limbs.
function deadTree(seed) {
  const m = new Mesher(seed), r = m.r, h = 6.5 + r() * 3;
  const top = trunk(m, h, 0.26, 0.07, 0.14 + r() * 0.1, 5, BARK_PALE, 3);
  for (let i = 0; i < 4; i++) {
    const t = 0.4 + i * 0.14, a = i * 2.4 + r() * 1.2;
    const from = V(top.x * t * t, h * t, top.z * t * t);
    const elbow = from.clone().add(V(Math.cos(a) * (0.9 + r()), 0.5 + r() * 0.5, Math.sin(a) * (0.9 + r())));
    m.limb(from, elbow, 0.08, 0.05, 4, BARK_PALE);
    m.limb(elbow, elbow.clone().add(V(Math.cos(a + 0.7) * 0.7, 0.8 + r() * 0.9, Math.sin(a + 0.7) * 0.7)), 0.05, 0.015, 3, BARK_PALE);
    if (i % 2) m.limb(elbow, elbow.clone().add(V(Math.cos(a - 0.9) * 0.9, -0.1 + r() * 0.5, Math.sin(a - 0.9) * 0.9)), 0.04, 0.012, 3, BARK_PALE);
  }
  return m.build();
}

// The wall of forest further back: crowns heaped on crowns, a few stems showing.
function treeLine(seed) {
  const m = new Mesher(seed), r = m.r;
  for (let i = 0; i < 5; i++) {
    const x = -10 + i * 5 + r() * 2.5, y = 7 + r() * 9;
    m.clump(x, y, (r() - 0.5) * 3, 4 + r() * 2.2, 3 + r() * 3.5, 2.2, i % 3 ? 0x0c1812 : 0x101e14);
    if (i % 2 === 0) m.limb(V(x + r(), -0.2, r() * 2), V(x + r() * 2 - 1, y, 0), 0.3, 0.15, 3, 0x120e0a);
  }
  for (let i = 0; i < 3; i++) m.clump(-8 + i * 8 + r() * 2, 2.4 + r() * 2, 2 + r() * 2, 4.5 + r(), 2.4 + r(), 1.8, 0x0e1a12);   // understorey
  return m.build();
}

// What a tree comes to in a 64-pixel mirror: a stem and two lumps.
function mirrorTree(seed) {
  const m = new Mesher(seed);
  m.limb(V(0, 0, 0), V(0.3, 6, 0.2), 0.25, 0.12, 3, BARK);
  m.add(new THREE.OctahedronGeometry(1, 0), new THREE.Matrix4().compose(V(0.3, 7.6, 0.2), new THREE.Quaternion(), V(2.6, 2.4, 2.6)), LEAF[0]);
  m.add(new THREE.OctahedronGeometry(1, 0), new THREE.Matrix4().compose(V(-0.6, 5.4, 0.5), new THREE.Quaternion(), V(1.9, 1.5, 1.9)), LEAF[2]);
  return m.build();
}

function shrub(seed) {
  const m = new Mesher(seed), r = m.r;
  m.clump(0, 0.45, 0, 0.75, 0.55, 0.7, LEAF[1]);
  m.clump(0.5, 0.3, 0.25, 0.5, 0.4, 0.5, LEAF[0]);
  m.clump(-0.35, 0.75, -0.2, 0.45, 0.4, 0.45, LEAF[3]);
  for (let i = 0; i < 3; i++) m.limb(V(0, 0, 0), V((r() - 0.5) * 1.4, 1.0 + r() * 0.5, (r() - 0.5) * 1.4), 0.025, 0.01, 3, 0x1a1610);   // twigs poking through
  return m.build();
}

// Fern: fronds that arch out of a crown and tip over.
function fern(seed) {
  const m = new Mesher(seed), r = m.r, n = 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.28 + r() * 0.5, c = Math.cos(a), s = Math.sin(a), L = 0.7 + r() * 0.35, hgt = 0.5 + r() * 0.3;
    const p0 = V(0, 0, 0), p1 = V(c * L * 0.5, hgt, s * L * 0.5), p2 = V(c * L, hgt * 0.55, s * L);
    const w = 0.17;
    m.tri(p0, V(p1.x - s * w, p1.y, p1.z + c * w), V(p1.x + s * w, p1.y, p1.z - c * w), 0x1a2e18);
    m.tri(V(p1.x - s * w, p1.y, p1.z + c * w), p2, V(p1.x + s * w, p1.y, p1.z - c * w), 0x2a4422);
  }
  return m.build();
}

// Grass: a tuft of bent blades, darker at the root. `pale` is lalang: taller, drier, feathery.
function tuft(seed, blades, h, splay, root, tip) {
  const m = new Mesher(seed), r = m.r;
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * 6.28 + r(), c = Math.cos(a), s = Math.sin(a);
    const bh = h * (0.6 + r() * 0.4), out = splay * (0.4 + r() * 0.6), w = 0.035 + r() * 0.02;
    const b = V(c * 0.06, 0, s * 0.06), mid = V(c * out * 0.45, bh * 0.6, s * out * 0.45), top = V(c * out, bh, s * out);
    const l = (p, k) => V(p.x - s * w * k, p.y, p.z + c * w * k), rr = (p, k) => V(p.x + s * w * k, p.y, p.z - c * w * k);
    m.quad(l(b, 1), rr(b, 1), rr(mid, 0.8), l(mid, 0.8), root);
    m.tri(l(mid, 0.8), rr(mid, 0.8), top, tip);
  }
  return m.build();
}

function fallenLog(seed) {
  const m = new Mesher(seed), r = m.r;
  m.limb(V(-2.2, 0.22, 0), V(2.0, 0.3, 0.2), 0.3, 0.22, 6, 0x241c14, true);
  m.limb(V(0.6, 0.35, 0.1), V(1.0, 1.1, -0.5), 0.09, 0.04, 4, 0x2c241a, true);   // a broken branch
  m.limb(V(-1.0, 0.3, 0), V(-1.3, 0.75, 0.6), 0.07, 0.03, 4, 0x2c241a, true);
  m.clump(-2.5, 0.25, 0.1, 0.5, 0.45, 0.5, 0x1a1410);   // the root plate
  m.clump(0.2, 0.42, 0, 0.6, 0.12, 0.3, 0x1c3018);      // moss
  return m.build();
}

// A sign nobody has looked after: a bent post, a plate gone to rust.
function rustySign(seed, diamond) {
  const m = new Mesher(seed);
  m.limb(V(0, -0.1, 0), V(0, 2.3, 0), 0.04, 0.04, 4, 0x6a655c);
  const plate = diamond ? new THREE.BoxGeometry(0.62, 0.62, 0.03).rotateZ(Math.PI / 4) : new THREE.BoxGeometry(0.8, 0.5, 0.03);
  m.add(plate, new THREE.Matrix4().makeTranslation(0, 2.0, 0.05), 0x8a4a22, (t) => 0.55 + 0.6 * t);
  m.add(new THREE.BoxGeometry(0.3, 0.2, 0.012), new THREE.Matrix4().makeTranslation(0.08, 2.06, 0.07), 0xb8b09a);   // what paint is left
  return m.build();
}

// A culvert's concrete headwall with its marker post.
function culvert(seed) {
  const m = new Mesher(seed);
  m.add(new THREE.BoxGeometry(2.2, 0.55, 0.3), new THREE.Matrix4().makeTranslation(0, 0.2, 0), 0x6c6c64, (t) => 0.6 + 0.4 * t);
  m.add(new THREE.BoxGeometry(0.3, 0.4, 1.0), new THREE.Matrix4().makeTranslation(-0.95, 0.12, 0.5), 0x5c5c56);
  m.add(new THREE.BoxGeometry(0.3, 0.4, 1.0), new THREE.Matrix4().makeTranslation(0.95, 0.12, 0.5), 0x5c5c56);
  m.add(new THREE.BoxGeometry(1.4, 0.36, 0.05), new THREE.Matrix4().makeTranslation(0, 0.02, 0.2), 0x050606);   // the pipe mouth
  m.add(new THREE.BoxGeometry(0.1, 0.9, 0.1), new THREE.Matrix4().makeTranslation(1.3, 0.45, 0), 0xc8c8bc);
  m.add(new THREE.BoxGeometry(0.11, 0.2, 0.11), new THREE.Matrix4().makeTranslation(1.3, 0.72, 0), 0x1a1a1a);
  return m.build();
}

// What kind of country a stretch of one side of the road is.
const BIOME_LEN = 3;   // chunks
function biome(k, side) {
  const v = rnd(Math.floor(k / BIOME_LEN) * 131 + (side > 0 ? 7 : 3))();
  return v < 0.6 ? 'forest' : v < 0.76 ? 'rubber' : v < 0.9 ? 'palm' : 'dead';
}

export class Scenery {
  /**
   * @param h  { roadPoint, roadYaw, inClearZone, CHUNK, lampAt(s) -> true if a streetlight stands near s }
   */
  constructor(h) {
    this.h = h;
    this.time = { value: 0 };
    // Two shared materials: solid things, and blades that sway.
    this.solid = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    this.blade = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
    this.blade.onBeforeCompile = (shader) => {
      shader.uniforms.uWind = this.time;
      shader.vertexShader = 'uniform float uWind;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          // Wind and rain: the tops move, the roots stay put. Each tuft has its own phase, and
          // gusts travel along the verge.
          float ph = instanceMatrix[3].x * 0.31 + instanceMatrix[3].z * 0.23;
          float bend = transformed.y * transformed.y;
          float gust = 0.6 + 0.4 * sin(uWind * 0.6 + ph * 0.15);
          transformed.x += (sin(uWind * 1.9 + ph) * 0.16 + sin(uWind * 5.3 + ph * 2.3) * 0.045) * bend * gust;
          transformed.z += cos(uWind * 1.4 + ph * 1.7) * 0.1 * bend * gust;
        #endif`);
    };
    this.ditch = new THREE.MeshStandardMaterial({ color: 0x0a100e, roughness: 0.22, metalness: 0.1 });   // standing water
    this.geo = {
      jungleA: jungleTree(11, 9.5, 2.6), jungleB: jungleTree(23, 13, 3.4), jungleC: jungleTree(37, 7, 3.0),
      rubber: rubberTree(5), giant: giantTree(9), palm: oilPalm(13), dead: deadTree(17), deadB: deadTree(29),
      line: treeLine(3), shrub: shrub(7), fern: fern(19),
      grass: tuft(41, 6, 0.62, 0.3, 0x18240f, 0x4a5e2c), lalang: tuft(43, 9, 1.25, 0.42, 0x2a2e14, 0x8a8650),
      mirror: mirrorTree(2), log: fallenLog(47), sign: rustySign(53, true), signB: rustySign(59, false), culvert: culvert(61),
    };
    this.swaying = new Set(['grass', 'lalang', 'fern']);
    // The mirrors are 64 pixels wide and draw the whole scene twice more, so they get their
    // own cheap wood: layer 1 is drawn by the main cameras only, layer 2 by the mirrors only.
    // The tree line is on layer 0, for both.
    this.heights = { jungleA: 9.5, jungleB: 13, jungleC: 7, rubber: 9, giant: 24, palm: 6.5, dead: 0, deadB: 0 };
    this.dummy = new THREE.Object3D();
    this.tint = new THREE.Color();
  }

  setTime(t) { this.time.value = t; }

  /** Everything that grows or lies in chunk k. Returns a Group (to add to the chunk) and the geometries it owns. */
  build(k, strips) {
    const { roadPoint, roadYaw, inClearZone, CHUNK, lampAt } = this.h;
    const s0 = k * CHUNK, r = rnd(k * 7919 + 101);
    const lists = {};
    const p = {};
    // put(kind, s, d, scale, yaw, [height scale], [tint], [lean])
    const put = (kind, s, d, sc, yaw, sy = 1, tint = 1, lean = 0) => (lists[kind] ||= []).push([s, d, sc, yaw, sy, tint, lean]);
    const clear = (s, d, margin) => !inClearZone(s, d, margin);
    // How thick the undergrowth is here: it comes and goes along the road.
    const thick = (s, side) => 0.55 + 0.45 * Math.sin(s * 0.021 + side * 1.7) * Math.sin(s * 0.0063 + side);

    for (const side of [-1, 1]) {
      const kind = biome(k, side);

      // --- Trees ---
      if (kind === 'rubber' || kind === 'palm') {
        // Estates are planted in rows that follow the road.
        const gapS = kind === 'rubber' ? 7.5 : 9.5, gapD = kind === 'rubber' ? 6.5 : 9, rows = 4;
        for (let row = 0; row < rows; row++) {
          for (let s = Math.ceil(s0 / gapS) * gapS + (row % 2) * gapS * 0.5; s < s0 + CHUNK; s += gapS) {
            const d = side * (11.5 + row * gapD + (r() - 0.5) * 0.8), ss = s + (r() - 0.5) * 0.8, miss = r() < 0.08;
            const sc = 0.85 + r() * 0.3, yaw = r() * 6.28;
            if (miss || !clear(ss, d, 2.5)) continue;
            put(kind, ss, d, sc, yaw, 0.9 + r() * 0.25, 1, kind === 'rubber' ? (r() - 0.5) * 0.12 : 0);
          }
        }
        // Scrub has come up along the estate's edge.
        for (let i = 0; i < 5; i++) { const s = s0 + r() * CHUNK, d = side * (9.2 + r() * 1.5), sc = 0.6 + r() * 0.4, yaw = r() * 6.28; if (clear(s, d, 2.5)) put('jungleC', s, d, sc, yaw); }
      } else {
        const n = kind === 'dead' ? 18 : 28;
        for (let i = 0; i < n; i++) {
          const d = side * (9.3 + Math.pow(r(), 1.4) * 34), s = s0 + r() * CHUNK, v = r(), sc = 0.75 + r() * 0.6, yaw = r() * 6.28, sy = 0.85 + r() * 0.4;
          if (!clear(s, d, 2.5)) continue;
          let type;
          if (kind === 'dead') type = v < 0.6 ? (v < 0.3 ? 'dead' : 'deadB') : v < 0.85 ? 'jungleC' : 'jungleA';
          else type = v < 0.34 ? 'jungleA' : v < 0.6 ? 'jungleB' : v < 0.8 ? 'jungleC' : v < 0.86 ? 'palm' : v < 0.93 ? (v < 0.9 ? 'dead' : 'deadB') : Math.abs(d) > 15 ? 'giant' : 'jungleB';
          put(type, s, d, type === 'giant' ? 0.85 + r() * 0.3 : sc, yaw, sy);
        }
      }
      // --- The dark line of forest behind ---
      const back = kind === 'forest' ? 36 : kind === 'dead' ? 30 : 46;
      for (let s = Math.ceil(s0 / 20) * 20; s < s0 + CHUNK; s += 20) {
        const d = side * (back + r() * 7), ss = s + r() * 6, sc = 0.9 + r() * 0.4, sy = 0.8 + r() * 0.5;
        if (clear(ss, d, 8)) put('line', ss, d, sc, roadYaw(ss) + side * Math.PI / 2 + (r() - 0.5) * 0.3, sy);
      }

      // --- Shrubs and ferns: in clumps, thicker in some stretches than others ---
      const under = kind === 'forest' ? 1 : kind === 'dead' ? 0.5 : 0.65;
      for (let i = 0; i < 9; i++) {
        const cs = s0 + r() * CHUNK, cd = 8.3 + r() * 9, n = Math.round((2 + r() * 5) * thick(cs, side) * under);
        for (let j = 0; j < 7; j++) {
          const s = cs + (r() - 0.5) * 5, d = side * (cd + (r() - 0.5) * 3), sc = 0.7 + r() * 0.9, yaw = r() * 6.28, sy = 0.8 + r() * 0.5;
          if (j < n && Math.abs(d) > 8 && clear(s, d, 1.5)) put('shrub', s, d, sc, yaw, sy, 0.8 + r() * 0.4);
        }
      }
      for (let i = 0; i < 9; i++) {
        const cs = s0 + r() * CHUNK, cd = 8.1 + r() * 8, n = Math.round((2 + r() * 5) * thick(cs + 40, side) * under);
        for (let j = 0; j < 7; j++) {
          const s = cs + (r() - 0.5) * 4, d = side * (cd + (r() - 0.5) * 3), sc = 0.8 + r() * 0.8, yaw = r() * 6.28;
          if (j < n && Math.abs(d) > 7.9 && clear(s, d, 1)) put('fern', s, d, sc, yaw, 1, 0.8 + r() * 0.5);
        }
      }

      // --- Verge grass: sparse at the edge of the tarmac, thick by the ditch and beyond ---
      for (let i = 0; i < 88; i++) {
        const off = Math.pow(r(), 0.65) * 8.5, s = s0 + r() * CHUNK, d = side * (4.95 + off), sc = 0.7 + r() * 0.8, yaw = r() * 6.28, sy = 0.7 + r() * 0.7;
        // The first row or two is what the headlights catch: paler, as if dusty and wet.
        if (clear(s, d, 0.6)) put('grass', s, d, sc, yaw, sy, off < 1.3 ? 1.9 : 0.75 + r() * 0.5);
      }
      // Lalang in long patches.
      for (let i = 0; i < 3; i++) {
        const cs = s0 + r() * CHUNK, cd = 6.2 + r() * 5.5, len = 4 + r() * 7, n = 7 + Math.floor(r() * 7);
        for (let j = 0; j < 13; j++) {
          const s = cs + (r() - 0.5) * len, d = side * (cd + (r() - 0.5) * 2.2), sc = 0.75 + r() * 0.5, yaw = r() * 6.28, sy = 0.8 + r() * 0.5;
          if (j < n && Math.abs(d) > 5.3 && clear(s, d, 0.6)) put('lalang', s, d, sc, yaw, sy, 0.8 + r() * 0.5);
        }
      }

      // --- Things lying about ---
      { const s = s0 + r() * CHUNK, d = side * (8.4 + r() * 4), yaw = roadYaw(s) + Math.PI / 2 + (r() - 0.5) * 1.6, go = r() < 0.45; if (go && clear(s, d, 3)) put('log', s, d, 0.8 + r() * 0.5, yaw); }
      { const s = s0 + 10 + r() * (CHUNK - 20), go = r() < 0.4, tilt = (r() - 0.5) * 0.5; if (go && clear(s, side * 7.5, 2)) put('culvert', s, side * 7.75, 1, roadYaw(s) - side * Math.PI / 2, 1, 1, 0), void tilt; }
    }
    // A rusted sign on the left now and then, facing the traffic, never where a lamp or a place is.
    { const s = s0 + 8 + r() * (CHUNK - 16), go = r() < 0.38, which = r() < 0.5 ? 'sign' : 'signB', lean = (r() - 0.5) * 0.5, twist = (r() - 0.5) * 0.7;
      if (go && clear(s, -6.2, 3) && !lampAt(s)) put(which, s, -6.25, 1, roadYaw(s) + twist, 1, 1, lean); }

    // The ditch: a line of black water along each verge (broken where a place stands).
    for (const side of [-1, 1]) {
      let from = null;
      for (let s = s0; s <= s0 + CHUNK + 0.01; s += 6) {
        const ok = s < s0 + CHUNK && clear(s + 3, side * 7.5, 1);
        if (ok && from === null) from = s;
        if (!ok && from !== null) { strips.strip(from, s, side * 7.1 + (side < 0 ? -0.8 : 0), side * 7.1 + (side < 0 ? 0 : 0.8), -0.025, 6); from = null; }
      }
    }

    // Stand-ins for the mirrors: one for each tree with leaves.
    for (const [kind, list] of Object.entries(lists)) {
      const h = this.heights[kind];
      if (h) for (const [s, d, sc, yaw, sy] of list) (lists.mirror ||= []).push([s, d, (sc * h) / 9, yaw, sy, 1, 0]);
    }

    // Instances, in two halves along the road so that the half behind the lorry (or lost in
    // the fog ahead) need not be drawn. Each half carries its span as userData.s0 / s1.
    const group = new THREE.Group();
    const halves = [0, 1].map((i) => { const g = new THREE.Group(); g.userData.s0 = s0 + (i * CHUNK) / 2; g.userData.s1 = g.userData.s0 + CHUNK / 2; group.add(g); return g; });
    const dummy = this.dummy;
    for (const [kind, all] of Object.entries(lists)) for (const half of [0, 1]) {
      const list = all.filter((e) => (e[0] >= s0 + CHUNK / 2 ? 1 : 0) === half);
      if (!list.length) continue;
      const mesh = new THREE.InstancedMesh(this.geo[kind], this.swaying.has(kind) ? this.blade : this.solid, list.length);
      list.forEach(([s, d, sc, yaw, sy, tint, lean], i) => {
        roadPoint(s, d, p);
        dummy.position.set(p.x, -0.04, p.z);
        dummy.rotation.set(lean * 0.6, yaw, lean);
        dummy.scale.set(sc, sc * sy, sc);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        mesh.setColorAt(i, this.tint.setScalar(tint));
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
      if (kind === 'mirror') mesh.layers.set(2); else if (kind !== 'line') mesh.layers.set(1);
      // Drawn after the cab and the road, nearest layers first, so that whatever is hidden
      // behind the dashboard, the pillars or other greenery is never shaded.
      mesh.renderOrder = kind === 'line' ? 4 : this.heights[kind] !== undefined ? 3 : 2;
      halves[half].add(mesh);
    }
    return group;
  }
}

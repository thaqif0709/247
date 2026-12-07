// Delivery places: set pieces beside Route 9, one for each night's drop. The road is the same
// every night; the place the parcel goes to is not.
//
// A place sits on the left verge at a fixed kilometre (traffic keeps left). It is described in
// two frames:
//   - road coordinates (s metres along the road, d metres right of the centre line) for
//     anything that has to follow the curve: the forecourt, the pull-in zone, the clear zone;
//   - its own flat local frame for the building: origin on the centre line at its kilometre,
//     -z along the direction of travel, +x to the right. The verge is at negative x.
import * as THREE from 'three';
import { roadPoint, roadYaw, addClearZone, START_KM, KM, ROAD_HALF } from './road.js';

const BUILD_AHEAD = 420;    // metres before a place at which it is built
const KEEP_BEHIND = 260;    // metres past it at which it is thrown away

function seeded(seed) {
  return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
}
function texture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  return t;
}
// A flat ribbon that follows the road between s0 and s1, from d0 to d1 metres off the centre line.
function ribbon(s0, s1, d0, d1, y, step = 3) {
  const n = Math.ceil((s1 - s0) / step), pos = [], uv = [], idx = [];
  const a = {}, b = {};
  for (let i = 0; i <= n; i++) {
    const s = s0 + ((s1 - s0) * i) / n;
    roadPoint(s, d0, a); roadPoint(s, d1, b);
    pos.push(a.x, y, a.z, b.x, y, b.z);
    uv.push(0, s / 4, (d1 - d0) / 4, s / 4);
  }
  for (let i = 0; i < n; i++) { const p = i * 2; idx.push(p, p + 1, p + 2, p + 1, p + 3, p + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// ---- Night 1: Lim's Sundry Store ------------------------------------------------------------
// A single-storey sundry shop on its own by the road. Shutter down, one tube light over the
// door, the drinks fridge still running inside.

const FRONT = -14.5;   // local x of the shop front (it faces the road)

function buildLimsStore(place) {
  const local = new THREE.Group();
  const colliders = [];
  const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...extra });
  const box = (w, h, d, m, x, y, z, solid = false) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    local.add(mesh);
    if (solid) colliders.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });
    return mesh;
  };
  const rnd = seeded(116);

  // Forecourt: gravel from the edge of the road to the shop front, following the curve.
  const gravel = texture(64, 64, (g) => {
    g.fillStyle = '#4b473d'; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 700; i++) {
      const v = 50 + rnd() * 70;
      g.fillStyle = `rgb(${v},${v * 0.95},${v * 0.82})`;
      g.fillRect(rnd() * 64, rnd() * 64, 1 + rnd() * 2, 1 + rnd() * 2);
    }
  });
  gravel.wrapS = gravel.wrapT = THREE.RepeatWrapping;
  const { s0, s1 } = place.zone;
  const yard = new THREE.Mesh(ribbon(s0 - 6, s1 + 6, -24, -ROAD_HALF + 0.3, -0.012), mat(0x9a958a, { map: gravel, roughness: 1 }));
  place.group.add(yard);

  // The shophouse: rendered brick, a concrete apron, a tin roof that runs out into an awning.
  const wall = mat(0x77705f);
  const wallDark = mat(0x4c4a42);
  const tin = mat(0x3a3f42, { roughness: 0.6, metalness: 0.3 });
  const wood = mat(0x3d2d20);
  const W = 12, D = 7, H = 3.1;
  box(D, H, W, wall, FRONT - D / 2, H / 2, 0, true);
  box(D + 0.1, 0.5, W + 0.1, wallDark, FRONT - D / 2, 0.25, 0);          // damp at the foot of the walls
  box(1.6, 0.12, W + 1, mat(0x5a5a56), FRONT + 0.8, 0.0, 0);             // apron
  const roof = box(D + 2.6, 0.08, W + 0.8, tin, FRONT - D / 2 + 1.3, H + 0.32, 0);
  roof.rotation.z = -0.1;
  for (const z of [-5.6, 5.6]) box(0.1, 3.0, 0.1, wallDark, FRONT + 2.3, 1.5, z, true);   // awning posts
  box(0.06, 0.2, W + 0.8, wallDark, FRONT + 2.4, 2.95, 0);                                   // awning edge

  // Signboard on the awning, hand-painted a long time ago.
  const sign = texture(256, 40, (g, w, h) => {
    g.fillStyle = '#c9c2a4'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#7d2a20'; g.fillRect(0, 0, w, 4); g.fillRect(0, h - 4, w, 4);
    g.fillStyle = '#8a2c22'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 21px "Trebuchet MS", "Segoe Print", sans-serif';
    g.save(); g.translate(w / 2, h / 2 - 3); g.rotate(-0.012); g.fillText("LIM'S SUNDRY STORE", 0, 0); g.restore();
    g.fillStyle = '#2c4a52'; g.font = 'bold 8px monospace';
    g.fillText('BARANG RUNCIT  ·  MINUMAN SEJUK', w / 2, h - 9);
    // Thirty years of sun and rain.
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(201,194,164,${0.25 + rnd() * 0.5})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 5, 1); }
    for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(60,50,40,0.25)'; g.fillRect(rnd() * w, 0, 1 + rnd() * 2, 8 + rnd() * 30); }
  });
  const board = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 1.2),
    new THREE.MeshStandardMaterial({ map: sign, emissiveMap: sign, emissive: 0x2a2a2a, roughness: 0.9 }));
  board.position.set(FRONT + 2.46, 3.62, 0);
  board.rotation.y = Math.PI / 2;
  local.add(board);
  box(0.06, 1.3, 7.7, wallDark, FRONT + 2.42, 3.62, 0);

  // Rolling shutter, down. A band of open slats at head height lets the fridge show through.
  const shutterTex = texture(64, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) {
      const open = y >= 12 && y < 28;            // the ventilation band
      g.fillStyle = y % 8 ? '#6d7377' : '#5c6266';
      g.fillRect(0, y, w, open ? 2 : 4);
      g.fillStyle = '#3b4043'; g.fillRect(0, y + (open ? 1 : 3), w, 1);
    }
    g.fillStyle = '#4a3a2c';
    for (let i = 0; i < 40; i++) g.fillRect(rnd() * w, 30 + rnd() * 34, 1 + rnd() * 3, 1);   // rust towards the bottom
  });
  const shutter = new THREE.Mesh(new THREE.PlaneGeometry(5, 2.6),
    new THREE.MeshStandardMaterial({ map: shutterTex, alphaTest: 0.5, roughness: 0.5, metalness: 0.4, side: THREE.DoubleSide }));
  shutter.position.set(FRONT + 0.02, 1.3, -1.6);
  shutter.rotation.y = Math.PI / 2;
  local.add(shutter);
  box(0.12, 0.3, 5.2, tin, FRONT + 0.06, 2.75, -1.6);                    // shutter box
  box(0.3, 2.6, 5.0, mat(0x0b0c0c), FRONT - 1.4, 1.3, -1.6);             // the dark of the shop behind it

  // The drinks fridge, still running: a glass-fronted chiller glowing behind the slats.
  const fridgeTex = texture(32, 48, (g, w, h) => {
    g.fillStyle = '#cfeaf0'; g.fillRect(0, 0, w, h);
    for (let row = 0; row < 4; row++) {
      g.fillStyle = '#7fa0a8'; g.fillRect(0, 11 + row * 12, w, 1);
      for (let x = 2; x < w - 2; x += 4) {
        g.fillStyle = ['#2c4a3a', '#5a2a22', '#c9a64a', '#2a3050', '#e6e6dc'][Math.floor(rnd() * 5)];
        if (rnd() > 0.2) g.fillRect(x, 3 + row * 12, 3, 8);
      }
    }
    g.fillStyle = '#1c2224'; g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 1, h); g.fillRect(w - 1, 0, 1, h);
  });
  const fridge = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.0), new THREE.MeshBasicMaterial({ map: fridgeTex, color: 0x9fb4b8 }));
  fridge.position.set(FRONT - 0.7, 1.05, -2.6);
  fridge.rotation.y = Math.PI / 2;
  local.add(fridge);
  box(0.7, 2.1, 1.4, mat(0x1a1d1e), FRONT - 1.06, 1.05, -2.6);
  const chill = new THREE.PointLight(0xbfe6f0, 3, 5, 2);
  chill.position.set(FRONT - 0.3, 1.5, -2.6);
  local.add(chill);

  // The door at the side of the shutter, and the parcel slot between them.
  box(0.08, 2.1, 0.95, wood, FRONT + 0.03, 1.05, 3.6);
  box(0.1, 2.2, 0.08, wallDark, FRONT + 0.04, 1.1, 3.08);
  box(0.1, 2.2, 0.08, wallDark, FRONT + 0.04, 1.1, 4.12);
  box(0.03, 0.04, 0.12, mat(0x8a7a4a, { metalness: 0.6, roughness: 0.4 }), FRONT + 0.09, 1.0, 3.25);
  const slotAt = new THREE.Vector3(FRONT, 1.15, 1.9);
  box(0.05, 0.3, 0.46, mat(0x5e2c22), FRONT + 0.03, slotAt.y, slotAt.z);          // red-painted plate
  box(0.02, 0.07, 0.34, mat(0x0a0a0a), FRONT + 0.06, slotAt.y + 0.02, slotAt.z);  // the slot
  const label = texture(48, 12, (g, w, h) => {
    g.fillStyle = '#d8d2bc'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2a2420'; g.font = 'bold 9px monospace'; g.textAlign = 'center'; g.fillText('PARCELS', w / 2, 9);
  });
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.09), new THREE.MeshStandardMaterial({ map: label, emissiveMap: label, emissive: 0x151515 }));
  tag.position.set(FRONT + 0.065, slotAt.y - 0.09, slotAt.z);
  tag.rotation.y = Math.PI / 2;
  local.add(tag);
  box(0.14, 0.3, 0.24, mat(0x6a1f18), FRONT + 0.09, 1.45, 2.75);                   // letterbox
  box(0.02, 0.03, 0.18, mat(0x0a0a0a), FRONT + 0.165, 1.52, 2.75);

  // The only light: one fluorescent tube over the door, on its way out.
  const tubeMat = new THREE.MeshBasicMaterial({ color: 0xdff4ee });
  box(0.07, 0.07, 1.25, tin, FRONT + 0.12, 2.5, 3.6);
  box(0.035, 0.035, 1.15, tubeMat, FRONT + 0.14, 2.44, 3.6);
  const tube = new THREE.PointLight(0xcfe8e2, 0, 13, 1.6);
  tube.position.set(FRONT + 0.6, 2.35, 3.6);
  local.add(tube);
  // Its glow carries through the rain: from up the road the shop is one cold, stuttering point.
  const glowTex = texture(32, 32, (g) => {
    const grd = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.3, 'rgba(255,255,255,0.3)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 32, 32);
  });
  glowTex.magFilter = THREE.LinearFilter;
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xcfe8e2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  glow.position.set(FRONT + 0.3, 2.44, 3.6);
  glow.scale.set(4, 4, 1);
  local.add(glow);

  // What is left out at night.
  const crate = mat(0x7a2a22);
  box(0.5, 0.32, 0.38, crate, FRONT + 0.5, 0.22, -4.9, true);
  box(0.5, 0.32, 0.38, crate, FRONT + 0.52, 0.54, -4.86);
  box(0.5, 0.32, 0.38, mat(0x2c4a52), FRONT + 0.5, 0.22, -5.4, true);
  box(0.4, 0.05, 1.5, wood, FRONT + 0.45, 0.46, 0.2, true);                       // bench
  for (const z of [-0.45, 0.85]) box(0.36, 0.44, 0.06, wood, FRONT + 0.45, 0.22, z);
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.86, 10), mat(0x2f4a44, { metalness: 0.3, roughness: 0.6 }));
  drum.position.set(FRONT + 0.6, 0.43, 5.3);
  local.add(drum);
  colliders.push({ x0: FRONT + 0.3, x1: FRONT + 0.9, z0: 5.0, z1: 5.6 });
  for (const z of [4.55, 4.9]) {                                                   // gas cylinders, chained
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.62, 8), mat(0x5a6a3c, { roughness: 0.5 }));
    c.position.set(FRONT + 0.25, 0.31, z);
    local.add(c);
  }

  place.local.add(local);
  let buzz = 0;
  return {
    colliders,
    slot: slotAt,
    slotStand: new THREE.Vector3(FRONT + 1.0, 0, slotAt.z),
    // Where the walker may go, in local coordinates.
    bounds: { x0: FRONT + 0.3, x1: 7.5, z0: -(place.def.half + 8), z1: place.def.half + 8 },
    // Local points that hum (for audio): the tube.
    buzzAt: new THREE.Vector3(FRONT + 0.2, 2.5, 3.6),
    get buzz() { return buzz; },
    update(t) {
      // A tube on its way out: mostly on, with stutters and the odd long dropout.
      const stutter = Math.sin(t * 31) * Math.sin(t * 7.3) > 0.55 || Math.sin(t * 0.83 + 1) * Math.sin(t * 0.31) > 0.82;
      const on = stutter ? (Math.sin(t * 97) > 0.3 ? 0.25 : 0) : 1;
      buzz = 0.35 + on * 0.65;
      tube.intensity = 26 * on;
      glow.material.opacity = on;
      tubeMat.color.setHex(on > 0.5 ? 0xdff4ee : on > 0 ? 0x6a7a76 : 0x2a302e);
      chill.intensity = 3 + Math.sin(t * 50) * 0.1;
    },
  };
}

// ---- The list ------------------------------------------------------------------------------

export const PLACES = [
  {
    id: 'lims-store', night: 1, drop: 1, name: "Lim's Sundry Store", km: 116.2,
    half: 26,            // half the length of the forecourt along the road
    depth: 32,           // how far the plot runs back from the centre line
    build: buildLimsStore,
  },
];
export const DROPS_TOTAL = 12;

for (const def of PLACES) {
  def.s = (def.km - START_KM) * KM;
  // Nothing grows on the plot, and the council never put a streetlight near it.
  addClearZone({ s0: def.s - def.half - 6, s1: def.s + def.half + 6, d0: -def.depth, d1: -ROAD_HALF, lampMargin: 150 });
}

export class Places {
  constructor(scene) {
    this.scene = scene;
    this.built = new Map();   // id -> live place
  }

  // Builds places coming up and throws away ones left behind.
  update(s, t) {
    for (const def of PLACES) {
      const near = s > def.s - BUILD_AHEAD && s < def.s + KEEP_BEHIND;
      const live = this.built.get(def.id);
      if (near && !live) this.built.set(def.id, this.build(def));
      else if (!near && live) { this.dispose(live); this.built.delete(def.id); }
      else if (live) live.update(t);
    }
  }

  // The live place whose plot contains road position (s, d), if any.
  at(s, d) {
    for (const p of this.built.values()) if (s > p.zone.s0 - 6 && s < p.zone.s1 + 6 && d < -3 && d > -p.def.depth) return p;
    return null;
  }
  // The nearest live place within `range` metres along the road.
  near(s, range = 80) {
    for (const p of this.built.values()) if (Math.abs(s - p.def.s) < range) return p;
    return null;
  }

  build(def) {
    const place = { def, group: new THREE.Group(), local: new THREE.Group() };
    const o = roadPoint(def.s, 0);
    place.local.position.set(o.x, 0, o.z);
    place.local.rotation.y = roadYaw(def.s);
    place.group.add(place.local);
    // Pull-in zone, in road coordinates: where the lorry (its cab) has to stop.
    place.zone = { s0: def.s - def.half + 4, s1: def.s + def.half - 2, d0: -12.4, d1: -4.7 };
    Object.assign(place, def.build(place));
    this.scene.add(place.group);
    place.group.updateMatrixWorld(true);
    place.toWorld = (v) => place.local.localToWorld(v);
    place.toLocal = (v) => place.local.worldToLocal(v);
    return place;
  }

  dispose(place) {
    this.scene.remove(place.group);
    place.group.traverse((o) => {
      o.geometry?.dispose();
      for (const m of [].concat(o.material || [])) { m.map?.dispose(); m.dispose(); }
      o.dispose?.();
    });
  }
}

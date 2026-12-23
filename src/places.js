import { buildStub } from './stub.js';
// Delivery places: set pieces beside Route 9, one for each of a night's drops. The road is the
// same every night; the places the parcels go to are not. Lim's is built here; the others have
// a file each (house.js, station.js) and share the tools in placekit.js.
//
// A place sits on the left verge at a fixed kilometre (traffic keeps left). It is described in
// two frames:
//   - road coordinates (s metres along the road, d metres right of the centre line) for
//     anything that has to follow the curve: the forecourt, the pull-in zone, the clear zone;
//   - its own flat local frame for the building: origin on the centre line at its kilometre,
//     -z along the direction of travel, +x to the right. The verge is at negative x.
import * as THREE from 'three';
import { roadPoint, roadYaw, addClearZone, START_KM, KM, ROAD_HALF } from './road.js';
import { Batch } from './batch.js';
import { seeded, texture, ribbon, borrowLight, initLightPool, collectLights, returnLights } from './placekit.js';
import { buildAshbyHouse } from './house.js';
import { buildCalderStation } from './station.js';
import { buildDepot } from './depot.js';
import { buildMotel } from './motel.js';
import { buildChapel } from './chapel.js';
import { buildLaundry } from './laundry.js';
import { buildTruckStop } from './truckstop.js';
import { buildFlats } from './flats.js';
import { NIGHT } from './night.js';

const BUILD_AHEAD = 420;    // metres before a place at which it is built
const KEEP_BEHIND = 260;    // metres past it at which it is thrown away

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
  // It opens out gradually from the edge of the road, a long way before the shop, so a lorry
  // can leave the tarmac early, and closes again after it.
  const ss = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const { verge } = place;
  const depth = (s) => -ROAD_HALF - 19.5 * ss(s, verge.s0, s0 - 4) * (1 - ss(s, s1 + 2, verge.s1));
  const yard = new THREE.Mesh(ribbon(verge.s0, verge.s1, depth, -ROAD_HALF + 0.3, -0.012, 2), mat(0x9a958a, { map: gravel, roughness: 1 }));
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
  // Zinc sheets, thirty monsoons old: corrugations running down the slope, rust from every nail.
  const zincTex = texture(64, 64, (g, w, h) => {
    for (let y = 0; y < h; y++) { const v = 70 + Math.round(26 * Math.sin((y / 8) * Math.PI * 2)); g.fillStyle = `rgb(${v},${v + 5},${v + 8})`; g.fillRect(0, y, w, 1); }
    for (let i = 0; i < 46; i++) {
      const x = rnd() * w, y = rnd() * h, r = 2 + rnd() * 7;
      g.fillStyle = `rgba(${110 + rnd() * 50},${52 + rnd() * 24},26,${0.35 + rnd() * 0.4})`;
      g.fillRect(x, y, r * (1.5 + rnd() * 3), r * 0.6);
    }
    g.fillStyle = 'rgba(96,44,22,0.55)'; g.fillRect(w - 9, 0, 9, h);   // the low edge, where the water sits
  });
  zincTex.wrapS = zincTex.wrapT = THREE.RepeatWrapping;
  zincTex.repeat.set(1, 12);
  const zinc = mat(0xb8b4ac, { map: zincTex, roughness: 0.7, metalness: 0.2 });
  const roof = box(D + 2.6, 0.08, W + 0.8, zinc, FRONT - D / 2 + 1.3, H + 0.32, 0);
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
  const chill = borrowLight(0xbfe6f0, 3, 5, 2);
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
  const tube = borrowLight(0xcfe8e2, 0, 13, 1.6);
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

  // ---- What is left out at night ----
  const b = new Batch();
  const solid = (x0, x1, z0, z1) => colliders.push({ x0, x1, z0, z1 });
  const steel = mat(0x7d8286, { roughness: 0.45, metalness: 0.3 });
  const rust = mat(0x5a3a26, { roughness: 0.9 });
  const blackMat = mat(0x0c0c0d);
  const concrete = mat(0x66655f);

  // Drinks crates, stacked for the lorry that collects them.
  const crateTex = texture(32, 16, (g, w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#555'; g.fillRect(0, 0, w, 2); g.fillRect(0, h - 2, w, 2);
    g.fillStyle = '#1a1a1a'; g.fillRect(11, 3, 10, 3);                                   // hand hole
    for (let x = 2; x < w; x += 5) g.fillRect(x, 8, 3, 5);                               // open sides
  });
  const crates = [0x8a2a20, 0x2c5560, 0x9a7a2a].map((c) => mat(c, { map: crateTex }));
  const stack = (z, n, x = FRONT + 0.45) => {
    for (let i = 0; i < n; i++) b.box(0.36, 0.3, 0.5, crates[Math.floor(rnd() * 3)], x + (rnd() - 0.5) * 0.04, 0.21 + i * 0.305, z, [0, (rnd() - 0.5) * 0.16, 0]);
    solid(x - 0.2, x + 0.2, z - 0.27, z + 0.27);
  };
  stack(-2.2, 4); stack(-1.65, 3); stack(-1.72, 1, FRONT + 0.9);
  for (const [x, z] of [[0.36, -1.7], [0.5, -1.56], [0.52, -1.76]]) b.cyl(0.03, 0.035, 0.22, mat(0x2a3a2c, { roughness: 0.3 }), FRONT + x, 1.085, z, 'y', 6);   // empties on top

  // The ice-cream freezer chest, sliding lids, still humming.
  const iceTex = texture(96, 48, (g, w, h) => {
    g.fillStyle = '#c4ccc8'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#9fb6c4'; g.fillRect(0, 0, w, 15);
    g.fillStyle = '#b84a58'; g.textAlign = 'center'; g.font = 'bold 13px "Trebuchet MS", sans-serif'; g.fillText('AIS KRIM', w / 2, 12);
    for (const [x, c] of [[18, '#d98a9a'], [48, '#e8dcb0'], [78, '#8a5a3c']]) {          // three cones
      g.fillStyle = '#b89858'; g.beginPath(); g.moveTo(x - 6, 28); g.lineTo(x + 6, 28); g.lineTo(x, 44); g.fill();
      g.fillStyle = c; g.beginPath(); g.arc(x, 25, 7, 0, Math.PI * 2); g.fill();
    }
    for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(196,204,200,${0.3 + rnd() * 0.5})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 4, 1); }   // sun-bleached
    for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(90,60,40,0.3)'; g.fillRect(rnd() * w, 30 + rnd() * 10, 1, 18); }
  });
  const enamel = mat(0xb4bcb8, { roughness: 0.5 });
  b.box(0.66, 0.74, 1.3, enamel, FRONT + 0.5, 0.45, -3.3);
  b.box(0.68, 0.08, 1.32, blackMat, FRONT + 0.5, 0.04, -3.3);
  b.box(0.68, 0.05, 1.34, steel, FRONT + 0.5, 0.845, -3.3);
  const lids = mat(0x1c3038, { roughness: 0.15, metalness: 0.2, emissive: 0x0a1c22 });
  b.box(0.56, 0.02, 0.6, lids, FRONT + 0.5, 0.875, -3.6); b.box(0.56, 0.02, 0.6, lids, FRONT + 0.5, 0.89, -3.02);
  b.box(0.02, 0.28, 0.4, blackMat, FRONT + 0.835, 0.3, -2.9);                             // compressor vent
  const decal = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), new THREE.MeshStandardMaterial({ map: iceTex, emissiveMap: iceTex, emissive: 0x151515, roughness: 0.6 }));
  decal.position.set(FRONT + 0.835, 0.5, -3.45); decal.rotation.y = Math.PI / 2;
  local.add(decal);
  solid(FRONT + 0.15, FRONT + 0.85, -3.97, -2.63);

  // An old bench: slats gone grey, one of the back rails hanging by a nail.
  b.box(0.4, 0.05, 1.5, wood, FRONT + 0.45, 0.46, 0.2);
  for (const z of [-0.45, 0.85]) { b.box(0.36, 0.44, 0.06, wood, FRONT + 0.45, 0.22, z); b.box(0.05, 0.62, 0.06, wood, FRONT + 0.27, 0.77, z); }
  b.box(0.03, 0.1, 1.5, wood, FRONT + 0.27, 0.98, 0.2);
  b.box(0.03, 0.1, 1.44, wood, FRONT + 0.275, 0.7, 0.17, [0.07, 0, 0]);
  b.box(0.22, 0.012, 0.3, mat(0x9a978a), FRONT + 0.48, 0.492, 0.55, [0, 0.3, 0]);          // yesterday's paper
  b.cyl(0.04, 0.035, 0.07, mat(0x8a8f8a, { metalness: 0.4, roughness: 0.4 }), FRONT + 0.5, 0.52, -0.2, 'y', 8);   // a tin for the ash
  solid(FRONT + 0.2, FRONT + 0.67, -0.55, 0.95);

  // Gas cylinders by the door, chained to the wall.
  const gasCyl = (x, z, m) => {
    b.cyl(0.155, 0.155, 0.5, m, x, 0.31, z, 'y', 10);
    b.add(new THREE.SphereGeometry(0.155, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2), m, x, 0.56, z);
    b.cyl(0.13, 0.15, 0.06, m, x, 0.03, z, 'y', 10);
    b.cyl(0.09, 0.09, 0.1, rust, x, 0.74, z, 'y', 8);                                     // collar
    b.cyl(0.025, 0.025, 0.08, steel, x, 0.73, z, 'y', 6);                                 // valve
  };
  const gasGreen = mat(0x5a6a3c, { roughness: 0.5 });
  gasCyl(FRONT + 0.25, 4.55, gasGreen); gasCyl(FRONT + 0.25, 4.9, gasGreen); gasCyl(FRONT + 0.6, 4.74, mat(0x7a3a2a, { roughness: 0.6 }));
  b.box(0.012, 0.03, 0.78, steel, FRONT + 0.42, 0.52, 4.73);
  solid(FRONT, FRONT + 0.78, 4.38, 5.07);
  // An oil drum that catches the drip from the corner of the roof.
  b.cyl(0.29, 0.29, 0.86, mat(0x2f4a44, { metalness: 0.3, roughness: 0.6 }), FRONT + 0.6, 0.43, 5.5);
  b.cyl(0.3, 0.3, 0.03, rust, FRONT + 0.6, 0.6, 5.5); b.cyl(0.3, 0.3, 0.03, rust, FRONT + 0.6, 0.26, 5.5);
  b.cyl(0.26, 0.26, 0.01, mat(0x06090a, { roughness: 0.1 }), FRONT + 0.6, 0.83, 5.5);     // rainwater
  solid(FRONT + 0.3, FRONT + 0.9, 5.2, 5.8);

  // A bicycle leaning on the wall, where it is left every night.
  {
    const frame = mat(0x23382e, { roughness: 0.6, metalness: 0.2 });
    const M = new THREE.Matrix4().makeTranslation(FRONT + 0.52, 0, -5.0).multiply(new THREE.Matrix4().makeRotationZ(0.21));
    const part = (geo, m) => b.add(geo.applyMatrix4(M), m);
    const tube = (y0, z0, y1, z1, m = frame, r = 0.02, x0 = 0, x1 = 0) => {
      const a = new THREE.Vector3(x0, y0, z0), d = new THREE.Vector3(x1, y1, z1).sub(a), len = d.length();
      const geo = new THREE.CylinderGeometry(r, r, len, 5).translate(0, len / 2, 0);
      geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(a.x, a.y, a.z);
      part(geo.toNonIndexed(), m);
    };
    const R = 0.33, zf = -0.54, zr = 0.52;       // wheel radius; front and rear axles (the front points up the road)
    for (const z of [zf, zr]) {
      part(new THREE.TorusGeometry(R, 0.024, 5, 14).rotateY(Math.PI / 2).translate(0, R, z).toNonIndexed(), blackMat);
      part(new THREE.TorusGeometry(R - 0.035, 0.012, 4, 14).rotateY(Math.PI / 2).translate(0, R, z).toNonIndexed(), steel);
      for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI + 0.3; tube(R - Math.sin(a) * (R - 0.04), z - Math.cos(a) * (R - 0.04), R + Math.sin(a) * (R - 0.04), z + Math.cos(a) * (R - 0.04), steel, 0.006); }
    }
    tube(R, zr, 0.3, 0.05); tube(0.3, 0.05, 0.86, 0.2); tube(R, zr, 0.72, 0.17, frame, 0.014);   // stays, seat tube
    tube(0.3, 0.05, 0.78, -0.4); tube(0.82, 0.19, 0.84, -0.4);                              // down tube, top tube
    tube(R, zf, 1.0, -0.38, frame, 0.018);                                                // fork and head
    tube(1.0, -0.38, 1.0, -0.38, steel, 0.014, -0.26, 0.26);                              // handlebar
    for (const x of [-0.26, 0.26]) tube(1.0, -0.38, 1.0, -0.26, blackMat, 0.02, x, x);    // grips
    part(new THREE.BoxGeometry(0.13, 0.05, 0.26).translate(0, 0.9, 0.22).toNonIndexed(), blackMat);   // saddle
    part(new THREE.BoxGeometry(0.16, 0.02, 0.4).translate(0, 0.72, 0.6).toNonIndexed(), steel);       // rack
    tube(0.72, 0.78, R, zr, steel, 0.008, 0.07, 0.07); tube(0.72, 0.78, R, zr, steel, 0.008, -0.07, -0.07);
    part(new THREE.BoxGeometry(0.3, 0.2, 0.24).translate(0, 0.9, -0.62).toNonIndexed(), mat(0x3a3428, { roughness: 1 }));   // rattan basket
    part(new THREE.BoxGeometry(0.02, 0.16, 0.5).translate(0, 0.68, zr).toNonIndexed(), frame);        // mudguard stay
    solid(FRONT, FRONT + 0.8, -5.9, -4.1);
  }

  // Plastic chairs for sale, hung from the awning beam on raffia.
  {
    const chair = (m, x, y, z, rx, ry) => {
      const M = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')), new THREE.Vector3(1, 1, 1));
      const p = (w, h, d, px, py, pz, r) => { const g = new THREE.BoxGeometry(w, h, d); if (r) g.rotateX(r); b.add(g.translate(px, py, pz).applyMatrix4(M), m); };
      p(0.42, 0.03, 0.4, 0, 0, 0);                                                        // seat (the chair's origin)
      p(0.42, 0.2, 0.03, 0, 0.36, -0.21, -0.1); p(0.42, 0.06, 0.03, 0, 0.14, -0.2);       // back, with a gap
      for (const sx of [-1, 1]) { p(0.04, 0.3, 0.03, sx * 0.19, 0.18, -0.2); for (const sz of [-1, 1]) p(0.04, 0.42, 0.04, sx * 0.2, -0.21, sz * 0.19, sz * -0.1); }
    };
    const redPlastic = mat(0x9a2a22, { roughness: 0.5 }), bluePlastic = mat(0x2a5a7a, { roughness: 0.5 });
    const cord = mat(0xa89a6a);
    for (const [z, m, n] of [[-4.75, redPlastic, 3], [-3.9, bluePlastic, 2]]) {
      for (let i = 0; i < n; i++) chair(m, FRONT + 1.55, 2.02 - i * 0.07, z + i * 0.05, -0.75, Math.PI / 2 + (z > 0 ? 0.4 : -0.1));
      b.box(0.012, 0.62, 0.012, cord, FRONT + 1.55, 2.68, z);
    }
    b.box(0.06, 0.06, W, wallDark, FRONT + 1.55, 3.0, 0);                                 // the beam they hang from
  }

  // The five-foot way: a masonry column under the awning, paint worn off to shoulder height.
  b.box(0.36, 2.95, 0.36, wall, FRONT + 2.2, 1.475, -1.3);
  b.box(0.38, 1.0, 0.38, wallDark, FRONT + 2.2, 0.5, -1.3);
  b.box(0.46, 0.1, 0.46, wall, FRONT + 2.2, 2.9, -1.3);
  solid(FRONT + 2.0, FRONT + 2.4, -1.5, -1.1);

  // The monsoon drain along the front, slabs across it where people step.
  b.box(0.34, 0.02, 13.4, mat(0x030404, { roughness: 0.2 }), FRONT + 1.85, 0.0, 0);
  for (const x of [1.66, 2.04]) b.box(0.07, 0.09, 13.4, concrete, FRONT + x, 0.03, 0);
  for (const [z, len] of [[3.6, 1.5], [-0.2, 1.1], [-4.6, 0.9]]) b.box(0.52, 0.06, len, concrete, FRONT + 1.85, 0.07, z);
  const grate = texture(16, 16, (g) => { g.clearRect(0, 0, 16, 16); g.fillStyle = '#4a4038'; for (let x = 0; x < 16; x += 4) g.fillRect(x, 0, 2, 16); g.fillRect(0, 0, 16, 1); g.fillRect(0, 15, 16, 1); });
  grate.wrapT = THREE.RepeatWrapping; grate.repeat.set(1, 3);
  const grating = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 1.0), new THREE.MeshStandardMaterial({ map: grate, alphaTest: 0.5, roughness: 0.7, metalness: 0.4 }));
  grating.rotation.x = -Math.PI / 2; grating.position.set(FRONT + 1.85, 0.072, 1.9);
  local.add(grating);

  // Plants somebody waters: mother-in-law's tongue by the door, a bush at the corner, tins at the column.
  const terracotta = mat(0x8a4a30), leaf = mat(0x2f5a34, { roughness: 0.7 }), leafPale = mat(0x55783c, { roughness: 0.7 });
  const pot = (x, z, r, h, m = terracotta) => { b.cyl(r, r * 0.75, h, m, x, h / 2, z, 'y', 8); b.cyl(r * 0.9, r * 0.9, 0.01, mat(0x1a140e), x, h - 0.005, z, 'y', 8); };
  const blades = (x, z, y, n, tall) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd(), hgt = tall * (0.6 + rnd() * 0.5), lean = 0.1 + rnd() * 0.22;
      const geo = new THREE.ConeGeometry(0.035, hgt, 4).scale(1, 1, 0.35).translate(0, hgt / 2, 0).rotateZ(lean).rotateY(a);
      b.add(geo, i % 3 ? leaf : leafPale, x + Math.cos(a) * 0.03, y, z - Math.sin(a) * 0.03);
    }
  };
  pot(FRONT + 0.3, 2.92, 0.15, 0.26); blades(FRONT + 0.3, 2.92, 0.24, 8, 0.75);
  pot(FRONT + 2.58, -1.3, 0.13, 0.22, mat(0x6a6e6c, { metalness: 0.3 })); blades(FRONT + 2.58, -1.3, 0.2, 6, 0.5);
  pot(FRONT + 2.2, -0.92, 0.11, 0.2); b.add(new THREE.IcosahedronGeometry(0.17, 0), leafPale, FRONT + 2.2, 0.36, -0.92);
  pot(FRONT + 0.75, 6.45, 0.24, 0.4);
  for (const [dx, dy, dz, r] of [[0, 0.75, 0, 0.3], [0.16, 0.95, 0.1, 0.22], [-0.14, 0.98, -0.08, 0.2]]) b.add(new THREE.IcosahedronGeometry(r, 0), leaf, FRONT + 0.75 + dx, dy, 6.45 + dz);
  b.cyl(0.025, 0.03, 0.4, wood, FRONT + 0.75, 0.55, 6.45, 'y', 5);
  solid(FRONT + 0.5, FRONT + 1.0, 6.2, 6.7);

  // The rubbish bin at the far corner, lid up on what would not fit.
  const binGreen = mat(0x2a4a36, { roughness: 0.6 });
  b.cyl(0.3, 0.24, 0.8, binGreen, FRONT + 0.95, 0.4, -6.6, 'y', 10);
  b.cyl(0.32, 0.32, 0.04, binGreen, FRONT + 0.8, 0.95, -6.6, 'y', 10);
  b.add(new THREE.IcosahedronGeometry(0.26, 0), mat(0x0b0b0c, { roughness: 0.4 }), FRONT + 0.97, 0.84, -6.6);
  b.add(new THREE.IcosahedronGeometry(0.3, 0).scale(1, 0.7, 1), mat(0x0b0b0c, { roughness: 0.4 }), FRONT + 1.45, 0.2, -6.9);
  b.box(0.5, 0.03, 0.4, mat(0x7a6648), FRONT + 0.6, 0.02, -7.25, [0, 0.4, 0]);            // flattened cardboard
  solid(FRONT + 0.63, FRONT + 1.27, -6.92, -6.28);

  // On the walls: what was pasted up and never taken down.
  const paper = (w, h, tw, th, x, y, z, ry, draw, tilt = 0) => {
    const t = texture(tw, th, (g, cw, ch) => {
      draw(g, cw, ch);
      for (let i = 0; i < tw * th / 14; i++) { g.fillStyle = `rgba(170,160,135,${0.15 + rnd() * 0.4})`; g.fillRect(rnd() * cw, rnd() * ch, 1 + rnd() * 3, 1); }   // faded
      for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(70,56,40,0.22)'; g.fillRect(rnd() * cw, 0, 1 + rnd() * 2, ch * (0.3 + rnd() * 0.7)); }                  // rain down the wall
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0x161616, roughness: 0.9 }));
    m.position.set(x, y, z); m.rotation.set(0, ry, tilt, 'YXZ');
    local.add(m);
  };
  const HEAD = 'bold 11px "Trebuchet MS", sans-serif', SMALL = 'bold 7px monospace';
  // Night market.
  paper(0.62, 0.86, 48, 66, FRONT + 0.012, 1.62, 4.86, Math.PI / 2, (g, w, h) => {
    g.fillStyle = '#c9b46a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#7d2a20'; g.fillRect(0, 0, w, 16); g.fillRect(0, h - 9, w, 9);
    g.fillStyle = '#efe6c8'; g.textAlign = 'center'; g.font = HEAD; g.fillText('PASAR', w / 2, 12);
    g.fillStyle = '#7d2a20'; g.font = 'bold 13px "Trebuchet MS", sans-serif'; g.fillText('MALAM', w / 2, 30);
    g.fillStyle = '#2c4a52'; g.font = SMALL; g.fillText('SETIAP SABTU', w / 2, 41); g.fillText('KM 118', w / 2, 51);
    for (let x = 4; x < w - 4; x += 8) { g.fillStyle = ['#8a2c22', '#2c4a52', '#c98a2a'][(x / 8) % 3 | 0]; g.beginPath(); g.moveTo(x, 17); g.lineTo(x + 7, 17); g.lineTo(x + 3.5, 22); g.fill(); }   // bunting
  }, 0.03);
  // Tuition, with the tear-off numbers mostly torn off.
  paper(0.42, 0.56, 36, 48, FRONT + 0.012, 1.5, 5.58, Math.PI / 2, (g, w, h) => {
    g.fillStyle = '#d6d2c0'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1e2a4a'; g.textAlign = 'center'; g.font = 'bold 9px "Trebuchet MS", sans-serif'; g.fillText('KELAS', w / 2, 10); g.fillText('TUISYEN', w / 2, 20);
    g.font = '6px monospace'; g.fillText('MATH · SAINS', w / 2, 29);
    for (let x = 1; x < w; x += 6) if (rnd() > 0.55) { g.fillStyle = '#d6d2c0'; g.strokeStyle = '#555'; g.strokeRect(x + 0.5, 34.5, 5, 13); } else { g.fillStyle = '#77705f'; g.fillRect(x, 34, 6, 14); }
  }, -0.05);
  // A lost cat.
  paper(0.4, 0.52, 36, 46, FRONT + 0.012, 1.55, -5.5, Math.PI / 2, (g, w, h) => {
    g.fillStyle = '#dcd8c8'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#8a2c22'; g.textAlign = 'center'; g.font = 'bold 10px "Trebuchet MS", sans-serif'; g.fillText('HILANG', w / 2, 10);
    g.fillStyle = '#4a4a44'; g.fillRect(7, 13, 22, 18);
    g.fillStyle = '#b8823a'; g.beginPath(); g.arc(18, 24, 6, 0, Math.PI * 2); g.fill(); g.beginPath(); g.moveTo(12, 21); g.lineTo(13, 15); g.lineTo(17, 19); g.fill(); g.beginPath(); g.moveTo(24, 21); g.lineTo(23, 15); g.lineTo(19, 19); g.fill();
    g.fillStyle = '#1a1a1a'; g.fillRect(15, 23, 2, 2); g.fillRect(20, 23, 2, 2);
    g.font = '6px monospace'; g.fillText('"OYEN"', w / 2, 38); g.fillText('KUCING JINGGA', w / 2, 44);
  }, 0.06);
  // Cold drinks, hand-painted on tin.
  paper(0.8, 0.5, 64, 40, FRONT + 0.012, 2.25, -4.9, Math.PI / 2, (g, w, h) => {
    g.fillStyle = '#2c4a52'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c9c2a4'; g.strokeRect(2.5, 2.5, w - 5, h - 5);
    g.fillStyle = '#e6dcb8'; g.textAlign = 'center'; g.font = HEAD; g.fillText('MINUMAN', w / 2 + 6, 16); g.fillText('SEJUK', w / 2 + 6, 30);
    g.fillStyle = '#c98a2a'; g.fillRect(7, 14, 6, 18); g.fillRect(8.5, 8, 3, 7);          // a bottle
  });
  // The calendar: a mountain view over a month of days, crossed off as far as he got.
  paper(0.3, 0.44, 30, 44, FRONT + 0.012, 1.78, 2.34, Math.PI / 2, (g, w, h) => {
    g.fillStyle = '#e4dfcc'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#6a94a4'; g.fillRect(2, 2, w - 4, 14);
    g.fillStyle = '#3c5a44'; g.beginPath(); g.moveTo(2, 16); g.lineTo(10, 6); g.lineTo(16, 12); g.lineTo(22, 5); g.lineTo(w - 2, 16); g.fill();
    g.fillStyle = '#8a2c22'; g.fillRect(2, 17, w - 4, 3);
    for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++) {
      const day = r * 7 + c;
      if (day > 30) break;
      g.fillStyle = c === 0 ? '#8a2c22' : '#2a2a2a'; g.fillRect(3 + c * 3.6, 23 + r * 4, 2, 2);
      if (day < 17) { g.fillStyle = 'rgba(30,40,90,0.75)'; g.fillRect(2.5 + c * 3.6, 24 + r * 4, 3, 0.8); }
    }
  }, -0.02);

  // A dim window in the side wall: the back room, a curtain, a light left on for nobody.
  const backTex = texture(32, 28, (g, w, h) => {
    g.fillStyle = '#6a5a2c'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 4) { g.fillStyle = `rgba(30,22,8,${0.15 + rnd() * 0.3})`; g.fillRect(x, 0, 2, h); }   // folds of the curtain
    g.fillStyle = 'rgba(150,130,70,0.5)'; g.fillRect(19, 0, 2, h);                         // where it does not quite close
    g.fillStyle = '#0c0b08'; for (let y = 4; y < h; y += 5) g.fillRect(0, y, w, 1);        // louvres
    for (let x = 7; x < w; x += 8) g.fillRect(x, 0, 1, h);                                 // bars
  });
  const backWin = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.82), new THREE.MeshBasicMaterial({ map: backTex, color: new THREE.Color(1.5, 1.25, 0.6) }));
  backWin.position.set(FRONT - 4.6, 1.8, W / 2 + 0.012);
  local.add(backWin);
  for (const y of [1.35, 2.25]) b.box(1.1, 0.08, 0.1, wallDark, FRONT - 4.6, y, W / 2 + 0.02);
  for (const x of [-0.52, 0.52]) b.box(0.07, 0.9, 0.08, wallDark, FRONT - 4.6 + x, 1.8, W / 2 + 0.02);
  const backGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xa07a30, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
  backGlow.position.set(FRONT - 4.6, 1.8, W / 2 + 0.25); backGlow.scale.set(2.6, 2.2, 1);
  local.add(backGlow);

  // Rain off the awning: a row of drips along its edge, and the puddles they have worn.
  const DRIPS = 14, EDGE_X = FRONT + 2.52, EDGE_Y = 2.9;
  const drips = new THREE.InstancedMesh(new THREE.BoxGeometry(0.022, 0.13, 0.022), new THREE.MeshBasicMaterial({ color: 0x9fc0c4 }), DRIPS);
  drips.frustumCulled = false;
  const dripAt = Array.from({ length: DRIPS }, (_, i) => ({ z: -6 + (i + 0.2 + rnd() * 0.6) * (12 / DRIPS), period: 0.9 + rnd() * 2.2, phase: rnd() * 3 }));
  local.add(drips);
  const puddle = mat(0x050708, { roughness: 0.08, metalness: 0.3 });
  for (const d of dripAt) if (rnd() > 0.35) b.cyl(0.12 + rnd() * 0.14, 0.12, 0.004, puddle, EDGE_X + (rnd() - 0.5) * 0.1, -0.006, d.z, 'y', 8);
  for (let i = 0; i < 9; i++) b.box(0.02, 0.1 + rnd() * 0.25, 0.05 + rnd() * 0.08, rust, FRONT + 2.435, 2.95 - rnd() * 0.05, -6 + rnd() * 12);   // rust tears on the edge

  b.build(local);

  // A lightbox sign on a pole at the corner of the plot: the one thing that shows from up the
  // road, long before the headlights reach the shop.
  const boxTex = texture(96, 48, (g, w, h) => {
    g.fillStyle = '#efe6c8'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#8a2c22'; g.fillRect(0, 0, w, 3); g.fillRect(0, h - 3, w, 3);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 22px "Trebuchet MS", sans-serif'; g.fillText("LIM'S", w / 2, 16);
    g.fillStyle = '#2c4a52'; g.font = 'bold 10px monospace'; g.fillText('SUNDRY STORE', w / 2, 35);
    for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(70,60,40,0.3)'; g.fillRect(rnd() * w, 0, 1 + rnd() * 2, 6 + rnd() * 30); }   // dirt inside the box
  });
  const haloTex = texture(32, 32, (g) => {
    const grd = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.28, 'rgba(255,255,255,0.8)'); grd.addColorStop(0.62, 'rgba(255,255,255,0.22)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 32, 32);
  });
  haloTex.magFilter = THREE.LinearFilter;
  const POLE = { x: FRONT + 1.9, z: 8.6, h: 5.6 };
  box(0.14, POLE.h, 0.14, wallDark, POLE.x, POLE.h / 2, POLE.z, true);
  box(3.0, 1.5, 0.26, tin, POLE.x, POLE.h + 0.65, POLE.z);
  const lit = new THREE.MeshBasicMaterial({ map: boxTex, color: 0xffc888, fog: false });
  for (const side of [1, -1]) {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 1.4), lit);
    face.position.set(POLE.x, POLE.h + 0.65, POLE.z + side * 0.135);
    if (side < 0) face.rotation.y = Math.PI;
    local.add(face);
  }
  const boxGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: 0xffa040, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  boxGlow.position.set(POLE.x, POLE.h + 0.65, POLE.z);
  boxGlow.scale.set(13, 9, 1);
  local.add(boxGlow);
  const boxLight = borrowLight(0xffe2b0, 22, 15, 1.6);
  boxLight.position.set(POLE.x + 0.6, POLE.h - 0.3, POLE.z - 0.5);
  local.add(boxLight);
  // The shop front's own light hanging in the wet air (it does not fade with the fog).
  const haze = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: 0x9fc4c0, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  haze.position.set(FRONT + 1.2, 2.0, 1.5);
  haze.scale.set(24, 10, 1);
  local.add(haze);

  // An advance sign up the road, for the headlights to find.
  const adv = texture(96, 56, (g, w, h) => {
    g.fillStyle = '#d8d4c0'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#1a1a1a'; g.lineWidth = 2; g.strokeRect(2, 2, w - 4, h - 4);
    g.fillStyle = '#8a2c22'; g.textAlign = 'center';
    g.font = 'bold 13px monospace'; g.fillText("LIM'S SUNDRY", w / 2, 17); g.fillText('STORE', w / 2, 30);
    g.fillStyle = '#1a1a1a'; g.font = 'bold 15px monospace'; g.fillText('300 m', w / 2 + 10, 48);
    g.beginPath(); g.moveTo(10, 43); g.lineTo(22, 36); g.lineTo(22, 50); g.fill(); g.fillRect(22, 41, 10, 4);   // arrow: on the left
  });
  const at = roadPoint(place.def.s - 300, -6.4);
  const board300 = new THREE.Group();
  board300.position.set(at.x, 0, at.z);
  board300.rotation.y = roadYaw(place.def.s - 300);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.05), new THREE.MeshStandardMaterial({ map: adv, emissiveMap: adv, emissive: 0x3a3a3a, roughness: 0.5 }));
  plate.position.y = 1.75;
  board300.add(plate);
  for (const x of [-0.7, 0.7]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.3, 0.07), wallDark); leg.position.set(x, 0.65, -0.04); board300.add(leg); }
  place.group.add(board300);

  place.local.add(local);
  let buzz = 0;
  const dripM = new THREE.Matrix4();
  const FALL = Math.sqrt(EDGE_Y / 4.9);   // seconds for a drop to reach the ground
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
      haze.material.opacity = 0.2 + 0.3 * on;
      tubeMat.color.setHex(on > 0.5 ? 0xdff4ee : on > 0 ? 0x6a7a76 : 0x2a302e);
      chill.intensity = 3 + Math.sin(t * 50) * 0.1;
      // Each drip swells on the edge, lets go, falls, and starts again.
      for (let i = 0; i < DRIPS; i++) {
        const d = dripAt[i], u = (t + d.phase) % d.period - (d.period - FALL);
        if (u > 0) dripM.makeScale(1, 1, 1).setPosition(EDGE_X, EDGE_Y - 4.9 * u * u, d.z);
        else dripM.makeScale(1.3, 0.3, 1.3).setPosition(EDGE_X, EDGE_Y, d.z);
        drips.setMatrixAt(i, dripM);
      }
      drips.instanceMatrix.needsUpdate = true;
    },
  };
}

// ---- The list ------------------------------------------------------------------------------

// Each entry: which night and which drop of that night it is, its name and kilometre, the
// half-length of its pull-in along the road, how far back a lorry may go (`depth`), where the
// parcel goes in a few words (`dropLabel`, for the task list), and its builder. `plot`, if
// given, is the ground kept clear of the roadside planting, as [metres before, metres after,
// d0]; otherwise it is the pull-in's length by `depth`.
const ALL_PLACES = [
  {
    id: 'lims-store', night: 1, drop: 1, name: "Lim's Sundry Store", km: 110.2,
    half: 26,            // half the length of the forecourt along the road
    depth: 32,           // how far the plot runs back from the centre line
    dropLabel: 'the slot',
    build: buildLimsStore,
  },
  {
    // A house a long way back behind a field of uncut grass. The lorry stands on the verge.
    id: 'ashby-house', night: 1, drop: 2, name: 'Ashby House', km: 111.7,
    half: 26, depth: 14, vergeDepth: 12.6,
    plot: [24, 16, -50],
    dropLabel: 'the porch',
    build: buildAshbyHouse,
  },
  {
    id: 'calder-station', night: 1, drop: 3, name: 'Calder Petrol Station', km: 113.2,
    half: 26, depth: 34,
    dropLabel: 'the drop box',
    build: buildCalderStation,
  },
  {
    // Not a delivery: the end of the night. The lorry pulls in and parks, and Night 1 is over.
    id: 'north-yard', night: 1, drop: 4, end: true, name: 'Halloway Freight, north yard', km: 114.6,
    half: 30, depth: 44,
    build: buildDepot,
  },

  // ---- Night 2: Wrong Addresses ----
  {
    // A motel with six rooms. The parcel is for room seven.
    id: 'route9-motel', night: 2, drop: 1, name: 'Route 9 Motel', km: 110.3,
    half: 30, depth: 34, dropLabel: 'room 7', build: buildMotel,
  },
  {
    // The same house as last night, a year emptier: candles and dead flowers on the porch.
    id: 'ashby-memorial', night: 2, drop: 2, name: 'Ashby House', km: 111.7, variant: 'memorial',
    half: 26, depth: 14, vergeDepth: 12.6, plot: [24, 16, -50],
    dropLabel: 'the porch', build: buildAshbyHouse,
  },
  {
    // A block of flats. The lift goes up; the unit is at the far end of the fourth floor.
    id: 'marlow-court', night: 2, drop: 3, name: 'Marlow Court', km: 113.3,
    half: 28, depth: 40, dropLabel: 'unit 407', build: buildFlats,
  },
  { id: 'north-yard-2', night: 2, drop: 4, end: true, name: 'Halloway Freight, north yard', km: 114.6, half: 30, depth: 44, build: buildDepot },
  // ---- Night 3: The Hitchhiker ----
  {
    id: 'st-annes', night: 3, drop: 1, name: "St. Anne's Chapel", km: 110.6,
    half: 28, depth: 40, dropLabel: 'the vestry door', build: buildChapel,
  },
  {
    id: 'sunrise-laundry', night: 3, drop: 2, name: 'Sunrise Coin Laundry', km: 112.3,
    half: 26, depth: 32, dropLabel: 'the counter', build: buildLaundry,
  },
  { id: 'north-yard-3', night: 3, drop: 3, end: true, name: 'Halloway Freight, north yard', km: 115.2, half: 30, depth: 44, build: buildDepot },
  // ---- Night 4: The Loop ----
  {
    // The road says kilometre 113 for the third time, and this is there.
    id: 'truck-stop', night: 4, drop: 1, name: 'Route 9 Truck Stop', km: 114.8, shownKm: 113,
    half: 32, depth: 44, dropLabel: 'the office hatch', build: buildTruckStop,
  },
  // ---- Night 5: The Last Delivery ----
  {
    // The house. The lorry is not pulled in for him here: stopping is the player's to do.
    id: 'harrow-lane', night: 5, drop: 1, name: '41 Harrow Lane', km: 111.9, variant: 'harrow', noAuto: true,
    half: 26, depth: 14, vergeDepth: 12.6, plot: [24, 16, -50],
    dropLabel: 'the porch', build: buildAshbyHouse,
  },
];
// Only tonight's places exist.
const STUB = new URLSearchParams(location.search).has('stub');
export const PLACES = ALL_PLACES.filter((p) => p.night === NIGHT);
export const DROPS_PER_NIGHT = PLACES.filter((p) => !p.end).length;   // tonight's deliveries, in order

for (const def of PLACES) {
  def.s = (def.km - START_KM) * KM;
  // Nothing grows on the plot, and the council never put a streetlight near it.
  const [before, after, d0] = def.plot ?? [def.half + 6, def.half + 6, -def.depth];
  addClearZone({ s0: def.s - before, s1: def.s + after, d0, d1: -ROAD_HALF, lampMargin: 150 });
  // The soft verge either side of it: a strip where a lorry can come off the road without harm.
  def.verge = { s0: def.s - def.half - 70, s1: def.s + def.half + 34 };
  addClearZone({ s0: def.verge.s0 - 4, s1: def.verge.s1 + 4, d0: -(def.vergeDepth ?? 15), d1: -ROAD_HALF });
}

export class Places {
  constructor(scene) {
    this.scene = scene;
    this.built = new Map();   // id -> live place
    initLightPool(scene, 4);  // enough for the busiest place (Lim's has three)
  }

  // Builds places coming up and throws away ones left behind.
  update(s, t) {
    for (const def of PLACES) {
      const near = s > def.s - BUILD_AHEAD && s < def.s + KEEP_BEHIND;
      const live = this.built.get(def.id);
      if (near && !live) { const p = this.build(def); this.built.set(def.id, p); this.onBuilt?.(p); }
      else if (!near && live) { this.dispose(live); this.built.delete(def.id); }
      else if (live) live.update(t, s);
    }
  }

  // The live place whose plot or soft verge contains road position (s, d), if any: ground a
  // lorry may drive on.
  at(s, d) {
    for (const p of this.built.values()) if (s > p.verge.s0 && s < p.verge.s1 && d < (p.def.noAuto ? 0.6 : -3) && d > -p.def.depth) return p;
    return null;
  }
  // The next live place up the road whose drop is still to do (`done` = drops made so far).
  ahead(s, done) {
    for (const p of this.built.values()) if (p.def.drop > done && s < p.park.s - 6 && s > p.park.s - 400) return p;
    return null;
  }
  // The nearest live place within `range` metres along the road.
  near(s, range = 80) {
    for (const p of this.built.values()) if (Math.abs(s - p.def.s) < range) return p;
    return null;
  }

  build(def) {
    const place = { def, group: new THREE.Group(), local: new THREE.Group() };
    // Shared state: anything about the place that both players of a two-player game must agree
    // on (a door that is open, a lift's floor, a puzzle solved). place.set(key, value) changes
    // it here and, through onSet, for the other player; onShared(key, value, remote) is the
    // place's own hook for reacting to a change.
    place.sv = {};
    place.set = (k, v, remote = false) => {
      if (place.sv[k] === v) return;
      place.sv[k] = v;
      place.onShared?.(k, v, remote);
      if (!remote) this.onSet?.(place, k, v);
    };
    const o = roadPoint(def.s, 0);
    place.local.position.set(o.x, 0, o.z);
    place.local.rotation.y = roadYaw(def.s);
    place.group.add(place.local);
    // Pull-in zone, in road coordinates: where the lorry (its cab) has to stop.
    // (Where the lorry is not pulled in for him, stopping in the lane outside will do.)
    place.zone = { s0: def.s - def.half + 4, s1: def.s + def.half - 2, d0: -12.4, d1: def.noAuto ? 0.6 : -4.7 };
    place.verge = def.verge;
    // Where the cab comes to rest when the lorry pulls in: just past the shop, so the trailer
    // lies along the front of it.
    place.park = { s: def.s + 3, d: -8 };
    // (?stub in the address puts the stand-in place everywhere: a testing aid for the nights' own events)
    const [built, lights] = collectLights(() => (STUB && !def.end && !def.variant ? buildStub : def.build)(place));
    Object.assign(place, built);
    place.lights = lights;
    this.scene.add(place.group);
    place.group.updateMatrixWorld(true);
    place.toWorld = (v) => place.local.localToWorld(v);
    place.toLocal = (v) => place.local.worldToLocal(v);
    return place;
  }

  dispose(place) {
    returnLights(place.lights);   // (before the traverse below, so they are not disposed)
    this.scene.remove(place.group);
    place.group.traverse((o) => {
      o.geometry?.dispose();
      for (const m of [].concat(o.material || [])) { m.map?.dispose(); m.dispose(); }
      o.dispose?.();
    });
  }
}

// Night 4, the only drop: Route 9 Truck Stop. A wide gravel lot in the fog under one sodium
// lamp, a shut diner with the chairs up on the tables, two dead diesel pumps. And at the far
// side of the lot, parked askew with its door hanging open and its screen stoved in, a lorry
// he knows: his own. Its box is full of parcels, and every one is for 41 Harrow Lane.
//
// The office hatch wants a vehicle registration number. The only one here is on the dead
// lorry's plates, under a year of mud: they read only while its lights are on, and the lights
// are worked from the stalk in its cab. When the parcel is scanned, the dead lorry answers.
//
// Local frame as for every place (see places.js): the road runs along z at x = 0, travel is
// towards -z, the lot is at negative x and the building faces +x.
import * as THREE from 'three';
import { ROAD_HALF } from './road.js';
import { Batch } from './batch.js';
import { seeded, texture, ribbon, smooth, kit, haloTexture, glowSprite, limbGeo, borrowLight } from './placekit.js';

const FRONT = -30;                 // local x of the building's front wall
const BZ0 = -13, BZ1 = 9;          // the building, along z
const BH = 3.4;                    // its height
const HZ = -6;                     // the office hatch
const POLE = { x: -16, z: -3, h: 9 };       // the sodium lamp
const RIG = { x: -22, z: 11, yaw: 0.3 };    // the dead lorry: where its cab is, and how far it is turned towards the building
const CODE = '2470';
const LIGHTS_FOR = 40;             // seconds the dead lorry's lights stay on for one pull of the stalk (alone)
const HORN_FOR = 3.5;

export function buildTruckStop(place) {
  const local = new THREE.Group();
  const { colliders, mat, box, solid, picture } = kit(local);
  const rnd = seeded(4172);
  const b = new Batch();
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const extraTex = [];             // textures that are not some material's `map` (see dispose)
  const pic = (parent, w, h, tex, x, y, z, ry = 0, emissive = 0x161616, extra = {}) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive, roughness: 0.9, ...extra }));
    m.position.set(x, y, z); m.rotation.y = ry;
    parent.add(m);
    return m;
  };
  const grime = (g, w, h, n, rgb = '34,30,24', a = 0.4) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${rgb},${a * (0.4 + rnd() * 0.6)})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 3 + rnd() * h * 0.5); } };

  // ---- The lot: gravel, oil, standing water ----
  const gravel = texture(64, 64, (g, w, h) => {
    g.fillStyle = '#4d4a42'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { const v = 52 + rnd() * 62; g.fillStyle = `rgb(${v},${v * 0.97},${v * 0.9})`; g.fillRect(rnd() * w, rnd() * h, 1, 1); }
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(20,19,18,${0.12 + rnd() * 0.2})`; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 3, 1 + rnd() * 2); }
    for (let i = 0; i < 3; i++) { g.fillStyle = 'rgba(12,12,14,0.22)'; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 2 + rnd() * 4, 1 + rnd() * 3, rnd() * 3, 0, 6.3); g.fill(); }   // oil
  });
  gravel.wrapS = gravel.wrapT = THREE.RepeatWrapping;
  const { verge } = place, { s0, s1 } = place.zone;
  const depth = (s) => -ROAD_HALF - 35.5 * smooth(s, verge.s0, s0 - 4) * (1 - smooth(s, s1 + 2, verge.s1));
  place.group.add(new THREE.Mesh(ribbon(verge.s0, verge.s1, depth, -ROAD_HALF + 0.3, -0.012, 2), mat(0x8e8a80, { map: gravel, roughness: 1 })));

  const concrete = mat(0x5e5e58), steel = mat(0x7d8286, { roughness: 0.4, metalness: 0.25 }), iron = mat(0x2c2d2e, { roughness: 0.65, metalness: 0.3 });
  const black = mat(0x0d0d0e, { roughness: 0.85 }), dark = mat(0x2c2f31), rust = mat(0x6a3a22, { roughness: 0.85 }), rustDark = mat(0x3c2418);
  const cream = mat(0xb9b29a, { roughness: 0.8 }), white = mat(0xb8b4a6), yellow = mat(0x8a7a2a);
  const puddle = mat(0x0c1012, { roughness: 0.06, metalness: 0.35 });
  for (let i = 0; i < 11; i++) { const r = 0.5 + rnd() * 0.9; b.add(new THREE.CylinderGeometry(r, r, 0.004, 14).scale(1, 1, 0.45 + rnd() * 0.5).rotateY(rnd() * 3), puddle, -11 - rnd() * 17, -0.006, -30 + rnd() * 58); }

  // ---- The building: a low diner with the office at its far end ----
  const BL = BZ1 - BZ0, BZ = (BZ0 + BZ1) / 2, BD = 8;
  const wallTex = texture(64, 64, (g, w, h) => {
    g.fillStyle = '#8f8b7c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 320; i++) { const v = 112 + rnd() * 46; g.fillStyle = `rgba(${v},${v - 4},${v - 18},0.5)`; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 6, 1 + rnd() * 3); }
    g.fillStyle = '#31506a'; g.fillRect(0, 46, w, 6);                                                   // a blue band at the waist
    for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(34,32,24,0.4)'; g.fillRect(rnd() * w, 0, 1 + rnd() * 3, 10 + rnd() * 50); }
    g.fillStyle = 'rgba(26,30,20,0.5)'; g.fillRect(0, 57, w, 7);
  });
  wallTex.wrapS = THREE.RepeatWrapping; wallTex.repeat.set(6, 1);
  box(BD, BH, BL, mat(0xb4b0a4, { map: wallTex }), FRONT - BD / 2, BH / 2, BZ, true);
  b.box(BD + 1.6, 0.24, BL + 0.8, dark, FRONT - BD / 2 + 0.6, BH + 0.12, BZ);                           // flat roof, with a lip over the front
  b.box(2.3, 0.1, BL + 0.6, concrete, FRONT + 1.15, 0.03, BZ);                                          // the walk along the front
  const fasciaTex = texture(608, 16, (g, w, h) => {
    g.fillStyle = '#31506a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d8d2bc'; g.font = 'bold 15px monospace'; g.textAlign = 'center'; g.fillText('R O U T E   9   T R U C K   S T O P', w / 2, 13);
    grime(g, w, h, 60, '20,30,40', 0.6);
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(49,80,106,${0.4 + rnd() * 0.5})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 2); }   // letters flaking
  });
  picture(BL + 0.6, 0.6, fasciaTex, FRONT + 1.41, BH + 0.1, BZ, Math.PI / 2, 0x1c1c1c);
  // Plate glass, unlit: the chairs are up on the tables, the counter runs along the back.
  const dinerTex = (seed) => texture(96, 32, (g, w, h) => {
    const r = seeded(seed);
    g.fillStyle = '#050607'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#0d1013'; g.fillRect(0, 9, w, 2); g.fillRect(0, 11, w, 6);                           // the counter at the back
    for (let x = 6; x < w; x += 11) { g.fillStyle = '#14181c'; g.fillRect(x, 13, 3, 1); g.fillRect(x + 1, 14, 1, 5); }   // stools
    for (let x = 4; x < w - 12; x += 23) {
      const y = 22 + Math.floor(r() * 3);
      g.fillStyle = '#23282e'; g.fillRect(x, y, 15, 1); g.fillRect(x + 7, y + 1, 1, h - y);             // a table
      for (const cx of [x + 2, x + 9]) {                                                                // two chairs upside down on it: seat, legs in the air, the back hanging
        g.fillStyle = '#2e343b'; g.fillRect(cx, y - 2, 5, 2);
        g.fillRect(cx, y - 8, 1, 6); g.fillRect(cx + 4, y - 8, 1, 6);
        g.fillStyle = '#1c2025'; g.fillRect(cx, y + 1, 1, 5); g.fillRect(cx, y + 5, 5, 1);
      }
    }
    for (let i = 0; i < 150; i++) { g.fillStyle = `rgba(120,124,110,${0.03 + r() * 0.09})`; g.fillRect(r() * w, r() * h, 1 + r() * 7, 1); }   // dirt on the glass
    g.fillStyle = 'rgba(150,160,160,0.10)'; g.beginPath(); g.moveTo(w * 0.55, 0); g.lineTo(w * 0.7, 0); g.lineTo(w * 0.4, h); g.lineTo(w * 0.25, h); g.fill();   // a little sky in it
  });
  const frameM = mat(0x3a3d40, { roughness: 0.5, metalness: 0.3 });
  const window_ = (z0, z1, seed) => {
    const w = z1 - z0, z = (z0 + z1) / 2, y = 1.75, h = 1.7;
    const t = dinerTex(seed);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0x3c3c3c, roughness: 0.15, metalness: 0.3 }));
    m.position.set(FRONT + 0.012, y, z); m.rotation.y = Math.PI / 2;
    local.add(m);
    for (const s of [-1, 1]) { b.box(0.1, 0.09, w + 0.2, frameM, FRONT + 0.04, y + s * (h / 2 + 0.04), z); b.box(0.1, h + 0.1, 0.09, frameM, FRONT + 0.04, y, z + s * (w / 2 + 0.04)); }
    b.box(0.08, h, 0.06, frameM, FRONT + 0.04, y, z);
    b.box(0.22, 0.06, w + 0.3, concrete, FRONT + 0.1, y - h / 2 - 0.07, z);
  };
  window_(3.6, 8.2, 31);
  window_(-2.9, 1.3, 77);
  // The door between them, and the sign that used to say so in red.
  const doorTex = texture(32, 64, (g, w, h) => {
    g.fillStyle = '#060809'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#3a3d40'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, w - 3, h - 3);
    g.fillStyle = '#3a3d40'; g.fillRect(0, 34, w, 3);
    g.fillStyle = '#8a8672'; g.fillRect(24, 30, 3, 10);                                                 // the pull
    g.fillStyle = '#c8c2aa'; g.fillRect(7, 12, 18, 12); g.fillStyle = '#31506a'; g.font = 'bold 6px monospace'; g.textAlign = 'center'; g.fillText('SORRY', 16, 17); g.fillText("WE'RE", 16, 23);
    g.fillStyle = '#7d2a22'; g.fillRect(7, 25, 18, 7); g.fillStyle = '#d8d2bc'; g.fillText('SHUT', 16, 31);
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(120,124,110,${0.05 + rnd() * 0.1})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 5, 1); }
  });
  pic(local, 1.0, 2.1, doorTex, FRONT + 0.062, 1.08, 2.45, Math.PI / 2, 0x2a2a2a, { roughness: 0.2 });
  b.box(0.1, 2.25, 1.14, frameM, FRONT + 0.0, 1.12, 2.45);
  const openTex = texture(48, 20, (g, w, h) => {
    g.fillStyle = '#0a0909'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#2a1512'; g.lineWidth = 2; g.strokeRect(2, 2, w - 4, h - 4);
    g.fillStyle = '#5c221c'; g.font = 'bold 14px monospace'; g.textAlign = 'center'; g.fillText('OPEN', w / 2, 15);   // glass tube, no gas in it
    g.fillStyle = '#2a1512'; g.fillRect(8, 16, 32, 1);
  });
  picture(1.35, 0.56, openTex, FRONT + 0.03, 2.2, -0.2, Math.PI / 2, 0x242424);
  b.box(0.03, 0.4, 0.02, iron, FRONT + 0.02, 2.62, -0.7); b.box(0.03, 0.4, 0.02, iron, FRONT + 0.02, 2.62, 0.3);   // the chains it hangs on

  // ---- The office end: the hatch, its keypad, the plate over it, one tube ----
  const SLOT = V(FRONT + 0.05, 1.42, HZ);
  const TUBE = V(FRONT + 0.75, 3.12, HZ);
  const slatTex = texture(32, 32, (g, w, h) => {
    for (let y = 0; y < h; y += 4) { g.fillStyle = '#6c7276'; g.fillRect(0, y, w, 4); g.fillStyle = '#3e4346'; g.fillRect(0, y + 3, w, 1); g.fillStyle = '#8a9094'; g.fillRect(0, y, w, 1); }
    grime(g, w, h, 30, '90,54,30', 0.5);
  });
  b.box(0.1, 1.16, 1.76, frameM, FRONT + 0.0, 1.45, HZ);                                                // the frame
  const hole = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.0, 1.6), new THREE.MeshBasicMaterial({ color: 0x020203 }));
  hole.position.set(FRONT + 0.035, 1.45, HZ);
  local.add(hole);
  const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.0, 1.6), mat(0xb0b4b6, { map: slatTex, roughness: 0.5, metalness: 0.3 }));
  shutter.position.set(FRONT + 0.085, 1.45, HZ);
  local.add(shutter);
  b.box(0.42, 0.05, 1.9, steel, FRONT + 0.2, 0.9, HZ);                                                  // the counter under it
  for (const s of [-1, 1]) b.box(0.3, 0.3, 0.04, iron, FRONT + 0.16, 0.74, HZ + s * 0.8, [0, 0, 0]);
  b.box(0.16, 0.14, 1.8, iron, FRONT + 0.1, 2.06, HZ);                                                  // the roller's box
  const signTex = texture(152, 60, (g, w, h) => {
    g.fillStyle = '#c9c4ac'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#1a1a1a'; g.lineWidth = 2; g.strokeRect(2, 2, w - 4, h - 4);
    g.fillStyle = '#7d2a22'; g.font = 'bold 13px monospace'; g.textAlign = 'center'; g.fillText('DRIVERS:', w / 2, 16);
    g.fillStyle = '#16181a'; g.font = 'bold 12px monospace'; g.fillText('ENTER YOUR VEHICLE', w / 2, 33); g.fillText('REGISTRATION NUMBER', w / 2, 50);
    for (let i = 0; i < 50; i++) { g.fillStyle = `rgba(110,64,30,${0.15 + rnd() * 0.25})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 2); }
  });
  picture(2.3, 0.9, signTex, FRONT + 0.03, 2.62, HZ, Math.PI / 2, 0x2c2c2c);
  // The keypad, on the far side of the hatch.
  const PAD = V(FRONT + 0.06, 1.42, HZ - 1.2);
  b.box(0.08, 0.36, 0.26, mat(0x3a4046, { roughness: 0.5, metalness: 0.3 }), PAD.x - 0.02, PAD.y, PAD.z);
  const padTex = texture(16, 24, (g, w, h) => {
    g.fillStyle = '#22262a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#0c1410'; g.fillRect(2, 2, 12, 4);
    g.fillStyle = '#a8a898'; for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) g.fillRect(2 + c * 4, 8 + r * 4, 3, 3);
  });
  picture(0.22, 0.32, padTex, PAD.x + 0.025, PAD.y, PAD.z, Math.PI / 2, 0x303030);
  const ledMat = new THREE.MeshBasicMaterial({ color: 0xd02a18 });
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.05, 0.05), ledMat);
  led.position.set(PAD.x + 0.03, PAD.y + 0.23, PAD.z);
  local.add(led);
  // The tube over the hatch, on a bracket off the wall.
  b.box(0.8, 0.05, 0.05, iron, FRONT + 0.4, 3.2, HZ - 0.5); b.box(0.8, 0.05, 0.05, iron, FRONT + 0.4, 3.2, HZ + 0.5);
  b.box(0.22, 0.07, 1.5, steel, TUBE.x, 3.2, HZ);
  const tubeMat = new THREE.MeshBasicMaterial({ color: 0xe2f4e6 });
  box(0.05, 0.05, 1.34, tubeMat, TUBE.x, TUBE.y, HZ);
  const tube = borrowLight(0xcfeedd, 0, 13, 1.5);
  tube.position.set(TUBE.x + 0.25, TUBE.y - 0.35, HZ);
  local.add(tube);
  const halo = haloTexture();
  const tubeGlow = glowSprite(halo, 0xcfeedd, 1, TUBE.x, TUBE.y - 0.05, HZ, 3.6, 3.6);
  local.add(tubeGlow);
  // Pinned up beside the hatch: a page of the local paper, gone brown where the rain gets at it.
  const NEWS = V(FRONT + 0.05, 1.55, HZ + 1.55);
  const paperTex = texture(40, 56, (g, w, h) => {
    g.fillStyle = '#b9b29a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#16181a'; g.fillRect(3, 3, w - 6, 5);                                                // masthead
    g.fillRect(3, 11, w - 6, 3); g.fillRect(3, 15, w - 14, 3);                                          // the headline
    g.fillStyle = '#3a3a36'; g.fillRect(3, 21, 15, 12);                                                 // a photograph: a road, a barrier
    g.fillStyle = '#8a8672'; g.fillRect(3, 28, 15, 1);
    g.fillStyle = '#4a4a44'; for (let y = 21; y < h - 4; y += 2) { g.fillRect(20, y, 16 - (y % 6 === 1 ? 5 : 0), 1); if (y > 34) g.fillRect(3, y, 15 - (y % 10 === 5 ? 6 : 0), 1); }
    for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(110,82,44,${0.2 + rnd() * 0.2})`; g.beginPath(); g.ellipse(rnd() * w, h * (0.4 + rnd() * 0.6), 4 + rnd() * 8, 3 + rnd() * 6, 0, 0, 6.3); g.fill(); }   // water
  });
  const news = picture(0.56, 0.78, paperTex, NEWS.x - 0.015, NEWS.y, NEWS.z, Math.PI / 2, 0x2a2a2a);
  news.rotation.z = 0.04;
  b.box(0.02, 0.04, 0.04, mat(0x9a2a20), NEWS.x - 0.01, NEWS.y + 0.36, NEWS.z);                         // a drawing pin
  // The office's own door, further along, and what has been left against the wall.
  b.box(0.08, 2.1, 0.95, mat(0x3a4a52, { roughness: 0.6, metalness: 0.2 }), FRONT + 0.03, 1.05, -9.6);
  b.box(0.1, 2.2, 1.07, frameM, FRONT + 0.0, 1.1, -9.6);
  const officeTex = texture(48, 12, (g, w, h) => { g.fillStyle = '#c9c4ac'; g.fillRect(0, 0, w, h); g.fillStyle = '#16181a'; g.font = 'bold 10px monospace'; g.textAlign = 'center'; g.fillText('OFFICE', w / 2, 10); });
  picture(0.8, 0.2, officeTex, FRONT + 0.03, 2.4, -9.6, Math.PI / 2, 0x242424);
  const drumAt = (x, z, c, lying = false) => {
    const m = mat(c, { metalness: 0.3, roughness: 0.6 });
    if (lying) { b.cyl(0.29, 0.29, 0.86, m, x, 0.29, z, 'z'); solid(x - 0.3, x + 0.3, z - 0.45, z + 0.45); return; }
    b.cyl(0.29, 0.29, 0.86, m, x, 0.43, z); b.cyl(0.3, 0.3, 0.03, rustDark, x, 0.6, z); b.cyl(0.3, 0.3, 0.03, rustDark, x, 0.25, z);
    solid(x - 0.3, x + 0.3, z - 0.3, z + 0.3);
  };
  drumAt(FRONT + 0.7, -11.4, 0x2f4a44); drumAt(FRONT + 1.35, -11.8, 0x6a3a22); drumAt(FRONT + 0.75, -12.3, 0x31506a);
  // A bench under the far window, an ice chest by the door.
  b.box(0.45, 0.06, 2.0, mat(0x4a3a28), FRONT + 0.6, 0.48, 6); for (const z of [5.2, 6.8]) b.box(0.4, 0.45, 0.08, iron, FRONT + 0.6, 0.24, z);
  solid(FRONT + 0.35, FRONT + 0.85, 5, 7);
  b.box(0.7, 0.95, 1.3, white, FRONT + 0.4, 0.5, -3.6); b.box(0.72, 0.06, 1.34, steel, FRONT + 0.4, 1.0, -3.6);
  const iceTex = texture(24, 12, (g, w, h) => { g.fillStyle = '#b8b4a6'; g.fillRect(0, 0, w, h); g.fillStyle = '#31506a'; g.font = 'bold 11px monospace'; g.textAlign = 'center'; g.fillText('ICE', w / 2, 10); });
  picture(0.9, 0.45, iceTex, FRONT + 0.76, 0.55, -3.6, Math.PI / 2, 0x1a1a1a);
  solid(FRONT, FRONT + 0.76, -4.25, -2.95);

  // ---- The sodium lamp: one pool of orange in the middle of the lot ----
  const SODIUM = 0xffa040;
  box(0.24, POLE.h, 0.24, dark, POLE.x, POLE.h / 2, POLE.z, true);
  b.box(0.6, 0.5, 0.6, concrete, POLE.x, 0.25, POLE.z);
  b.box(1.5, 0.12, 0.16, dark, POLE.x + 0.7, POLE.h, POLE.z);
  b.box(0.9, 0.2, 0.5, dark, POLE.x + 1.2, POLE.h - 0.06, POLE.z);
  const lampHead = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.1, 0.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.6, 0.7), fog: false }));
  lampHead.position.set(POLE.x + 1.2, POLE.h - 0.2, POLE.z);
  local.add(lampHead);
  const sodium = borrowLight(SODIUM, 0, 34, 1.35);
  sodium.position.set(POLE.x + 1.2, POLE.h - 0.9, POLE.z);
  local.add(sodium);
  const sodiumGlow = glowSprite(halo, SODIUM, 0.95, POLE.x + 1.2, POLE.h - 0.25, POLE.z, 4.2, 4.2);
  const sodiumHaze = glowSprite(halo, SODIUM, 0.16, POLE.x + 1.2, POLE.h - 3.4, POLE.z, 12, 14);
  local.add(sodiumGlow, sodiumHaze);

  // ---- The sign on its pole by the road: dead, like everything else ----
  const SIGN = { x: -14, z: 30, h: 7.2 };
  const bigSign = texture(96, 80, (g, w, h) => {
    g.fillStyle = '#a8a494'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#31506a'; g.fillRect(0, 0, w, 38);
    g.fillStyle = '#d8d2bc'; g.textAlign = 'center'; g.font = 'bold 19px monospace'; g.fillText('TRUCK', w / 2, 17); g.fillText('STOP', w / 2, 34);
    g.fillStyle = '#16181a'; g.font = 'bold 17px monospace'; g.fillText('DIESEL', w / 2, 56); g.fillText('FOOD', w / 2, 75);
    g.fillStyle = '#7d2a22'; g.fillRect(8, 60, w - 16, 2);
    for (let i = 0; i < 240; i++) { g.fillStyle = `rgba(${90 + rnd() * 40},${50 + rnd() * 20},28,${0.2 + rnd() * 0.4})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 5, 1 + rnd() * 2); }
    g.fillStyle = '#0a0a0a'; g.fillRect(70, 62, 20, 16);                                                // a panel gone
  });
  for (const dx of [-1.2, 1.2]) box(0.18, SIGN.h, 0.18, dark, SIGN.x + dx, SIGN.h / 2, SIGN.z, true);
  box(3.9, 3.3, 0.3, steel, SIGN.x, SIGN.h + 1.4, SIGN.z);
  for (const side of [1, -1]) picture(3.7, 3.1, bigSign, SIGN.x, SIGN.h + 1.4, SIGN.z + side * 0.155, side > 0 ? 0 : Math.PI, 0x343434);

  // ---- The fuel island: two diesel pumps under a small canopy ----
  const IS = { x: -19, z: -20, w: 6.4, l: 7.4, y: 4.3 };
  box(IS.w, 0.45, IS.l, mat(0x77756a), IS.x, IS.y + 0.22, IS.z);
  b.box(IS.w - 0.3, 0.04, IS.l - 0.3, mat(0x9a988c), IS.x, IS.y - 0.02, IS.z);
  const canopyTex = texture(96, 12, (g, w, h) => {
    g.fillStyle = '#b4ae9c'; g.fillRect(0, 0, w, h); g.fillStyle = '#31506a'; g.fillRect(0, 8, w, 4);
    g.fillStyle = '#31506a'; g.font = 'bold 9px monospace'; g.textAlign = 'center'; g.fillText('D I E S E L', w / 2, 8);
    grime(g, w, h, 50, '96,56,30', 0.5);
  });
  for (const side of [1, -1]) {
    picture(IS.l, 0.5, canopyTex, IS.x + side * (IS.w / 2 + 0.012), IS.y + 0.22, IS.z, side * Math.PI / 2, 0x1c1c1c);
    picture(IS.w, 0.5, canopyTex, IS.x, IS.y + 0.22, IS.z + side * (IS.l / 2 + 0.012), side > 0 ? 0 : Math.PI, 0x1c1c1c);
  }
  for (const dz of [-2.6, 2.6]) {
    b.box(0.3, IS.y, 0.3, white, IS.x, IS.y / 2, IS.z + dz); b.box(0.32, 1.1, 0.32, mat(0x31506a), IS.x, 0.7, IS.z + dz);
    solid(IS.x - 0.18, IS.x + 0.18, IS.z + dz - 0.18, IS.z + dz + 0.18);
  }
  b.box(1.4, 0.16, 6.4, concrete, IS.x, 0.07, IS.z); b.box(1.44, 0.05, 6.44, yellow, IS.x, 0.02, IS.z);
  for (const [x, z] of [[1.6, -2.2], [-1.4, 1.8]]) { b.box(0.2, 0.07, 1.3, steel, IS.x + x, IS.y - 0.05, IS.z + z); b.box(0.045, 0.045, 1.2, mat(0x30332f), IS.x + x, IS.y - 0.11, IS.z + z); }   // dead tubes
  const pumpTex = texture(24, 40, (g, w, h) => {
    g.fillStyle = '#9a9684'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#0c1010'; g.fillRect(3, 4, 18, 13);
    g.fillStyle = '#243028'; g.font = 'bold 6px monospace'; g.fillText('0000', 5, 10); g.fillText('00.0', 5, 16);
    g.fillStyle = '#16181a'; g.font = 'bold 6px monospace'; g.textAlign = 'center'; g.fillText('DIESEL', w / 2, 26);
    g.fillStyle = '#31506a'; g.fillRect(0, 30, w, 10);
    grime(g, w, h, 30, '90,60,34', 0.5);
    g.strokeStyle = '#0a0a0a'; g.beginPath(); g.moveTo(4, 5); g.lineTo(12, 11); g.lineTo(9, 17); g.moveTo(12, 11); g.lineTo(20, 8); g.stroke();   // the glass cracked
  });
  const pump = (z, hoseDown) => {
    b.box(0.78, 1.75, 0.5, mat(0x8a8672, { roughness: 0.7 }), IS.x, 1.03, z);
    b.box(0.82, 0.08, 0.54, steel, IS.x, 1.94, z); b.box(0.82, 0.3, 0.54, rust, IS.x, 0.3, z);
    for (const side of [1, -1]) picture(0.6, 1.0, pumpTex, IS.x + side * 0.395, 1.35, z, side * Math.PI / 2, 0x121212);
    const sx = IS.x + 0.41, pts = hoseDown
      ? [V(sx, 1.5, z + 0.15), V(sx + 0.3, 1.0, z + 0.3), V(sx + 0.5, 0.08, z + 0.6), V(sx + 1.1, 0.05, z + 1.3)]
      : [V(sx, 1.5, z + 0.15), V(sx + 0.34, 0.8, z + 0.2), V(sx + 0.24, 0.55, z - 0.02), V(sx + 0.05, 1.1, z - 0.15)];
    for (let i = 0; i < pts.length - 1; i++) b.add(limbGeo(pts[i], pts[i + 1], 0.028, 0.028, 4), black);
    const end = pts[pts.length - 1];
    b.box(0.06, 0.26, 0.08, steel, end.x + (hoseDown ? 0.12 : 0.02), end.y + (hoseDown ? 0 : 0.12), end.z, hoseDown ? [0, 0.6, 1.5] : [0, 0, 0.2]);
    solid(IS.x - 0.42, IS.x + 0.42, z - 0.28, z + 0.28);
  };
  pump(IS.z - 1.3, false); pump(IS.z + 1.3, true);
  drumAt(IS.x - 0.1, IS.z + 3.6, 0x6a3a22); drumAt(IS.x + 0.6, IS.z + 3.9, 0x2f4a44); drumAt(IS.x + 1.6, IS.z + 4.3, 0x31506a, true);
  // Pallets, and tyres off something bigger than a car.
  for (let i = 0; i < 3; i++) b.box(1.2, 0.14, 1.0, mat(0x5a4a34), -27.6, 0.08 + i * 0.16, 11.6 + (i % 2) * 0.08, [0, 0.1 * i, 0]);
  solid(-28.3, -26.9, 11, 12.3);
  const tyreM = mat(0x101012, { roughness: 0.75 });
  for (let i = 0; i < 3; i++) b.add(new THREE.TorusGeometry(0.4, 0.16, 5, 10).rotateX(Math.PI / 2), tyreM, -28.2 + (rnd() - 0.5) * 0.08, 0.17 + i * 0.32, 14.2 + (rnd() - 0.5) * 0.08);
  b.add(new THREE.TorusGeometry(0.4, 0.16, 5, 10).rotateY(0.5).rotateZ(0.45), tyreM, -27.3, 0.4, 14.8);
  solid(-28.8, -27.6, 13.6, 14.8);
  b.build(local);

  // =====================================================================================
  // The dead lorry. Built in its own frame, the same as the player's (lorry.js): cab at -z,
  // the driver's door on +x, the box from z = 1.3 to 11.3; then turned and set down in the lot.
  // =====================================================================================
  const rig = new THREE.Group();
  rig.position.set(RIG.x, 0, RIG.z); rig.rotation.y = RIG.yaw;
  local.add(rig);
  const cs = Math.cos(RIG.yaw), sn = Math.sin(RIG.yaw);
  const toLot = (x, y, z) => V(RIG.x + x * cs + z * sn, y, RIG.z - x * sn + z * cs);
  // Solid to the walker: the colliders are boxes square to the lot, so a turned shape is cut
  // into short slices (a body) or a row of small posts (a door standing open).
  const rigSolid = (x0, x1, z0, z1) => {
    const n = Math.max(1, Math.ceil((z1 - z0) / 0.6));
    for (let i = 0; i < n; i++) {
      const p = z0 + ((z1 - z0) * i) / n, q = z0 + ((z1 - z0) * (i + 1)) / n;
      let X0 = 1e9, X1 = -1e9, Z0 = 1e9, Z1 = -1e9;
      for (const [x, z] of [[x0, p], [x1, p], [x0, q], [x1, q]]) { const v = toLot(x, 0, z); X0 = Math.min(X0, v.x); X1 = Math.max(X1, v.x); Z0 = Math.min(Z0, v.z); Z1 = Math.max(Z1, v.z); }
      solid(X0, X1, Z0, Z1);
    }
  };
  const rigWall = (ax, az, bx, bz) => {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.22);
    for (let i = 0; i <= n; i++) { const v = toLot(ax + ((bx - ax) * i) / n, 0, az + ((bz - az) * i) / n); solid(v.x - 0.06, v.x + 0.06, v.z - 0.06, v.z + 0.06); }
  };
  const rb = new Batch();
  const paint = mat(0x5c1f18, { roughness: 0.6 }), rubber = mat(0x070707, { roughness: 0.95 }), plastic = mat(0x1a1b1e, { roughness: 0.7 });
  const greyBox = mat(0x8c8a80, { roughness: 0.8 }), boxInside = mat(0x3a3934, { roughness: 1 }), seatM = mat(0x121315, { roughness: 1 }), cabDark = mat(0x07080a, { roughness: 1 }), glassDark = mat(0x060809, { roughness: 0.15, metalness: 0.4 });
  const amberOff = mat(0x6a3a0c, { emissive: 0x1c0d02, roughness: 0.4 }), whiteOff = mat(0x6c6c66, { roughness: 0.3 }), redOff = mat(0x4a0e08, { roughness: 0.4 });
  const mud = mat(0x3d3226, { roughness: 1 }), mudDark = mat(0x2a221a, { roughness: 1 });
  // Lamps that can come on: plain colours, faded in update().
  const lensMat = new THREE.MeshBasicMaterial({ color: 0x1c1c1a });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0x2a0604 });
  const indMat = new THREE.MeshBasicMaterial({ color: 0x3a1c04 });

  // -- The cab: lower body, then a shell round the seats so it can be looked into --
  rb.box(2.42, 1.25, 2.2, paint, 0, 0.825, -0.05);
  rb.box(2.42, 1.61, 0.05, paint, 0, 2.255, 1.03);                                                      // back wall
  rb.box(0.05, 0.5, 2.2, paint, -1.185, 1.7, -0.05);                                                    // passenger side
  rb.box(0.03, 1.0, 1.75, glassDark, -1.19, 2.45, -0.05);
  for (const z of [-1.03, 0.93]) rb.box(0.06, 1.1, 0.22, paint, -1.185, 2.5, z);
  rb.box(0.06, 0.1, 2.2, paint, -1.185, 2.98, -0.05);
  rb.box(0.07, 1.62, 0.12, paint, 1.18, 2.26, -1.08); rb.box(0.07, 1.62, 0.16, paint, 1.18, 2.26, 0.97);   // the pillars either side of the open door
  rb.box(2.46, 0.1, 2.3, paint, 0, 3.06, -0.04);                                                        // roof
  rb.box(2.42, 0.16, 0.1, paint, 0, 1.89, -1.2); rb.box(2.42, 0.14, 0.08, paint, 0, 2.99, -1.12);
  for (const s of [-1, 1]) rb.box(0.1, 1.05, 0.06, paint, s * 1.17, 2.45, -1.12);
  rb.box(2.3, 0.02, 2.1, plastic, 0, 1.46, -0.05);                                                      // the floor
  rb.box(2.34, 1.56, 0.02, cabDark, 0, 2.24, 0.995); rb.box(2.34, 0.02, 2.1, cabDark, 0, 3.0, -0.05); rb.box(0.02, 0.5, 2.1, cabDark, -1.15, 1.7, -0.05);   // the lining: dark, whatever shines in
  rb.box(2.3, 0.42, 0.5, plastic, 0, 1.72, -0.86);                                                      // dash
  for (const x of [0.55, -0.55]) { rb.box(0.56, 0.32, 0.56, seatM, x, 1.63, 0.22); rb.box(0.56, 0.95, 0.13, seatM, x, 2.2, 0.56, [0.12, 0, 0]); rb.box(0.3, 0.2, 0.1, seatM, x, 2.78, 0.62); }
  rb.add(new THREE.TorusGeometry(0.21, 0.026, 5, 14).rotateX(-1.05), plastic, 0.55, 2.1, -0.5);         // the wheel
  rb.add(limbGeo(V(0.55, 2.08, -0.52), V(0.55, 1.85, -0.8), 0.035, 0.045, 5), plastic);
  rb.box(0.22, 0.03, 0.03, white, 0.82, 2.02, -0.58, [0, 0.2, 0.25]);                                   // the light stalk
  rb.box(0.22, 0.04, 0.5, iron, 1.3, 0.55, 0.1); rb.box(0.22, 0.04, 0.5, iron, 1.3, 1.02, 0.1);         // the steps up
  // -- The cab's face (as lorry.js builds it) --
  rb.box(2.42, 1.34, 0.12, paint, 0, 1.15, -1.27);
  rb.box(2.42, 0.07, 0.125, cream, 0, 1.53, -1.27);
  rb.box(1.34, 0.6, 0.05, black, 0, 1.12, -1.335);
  for (let i = 0; i < 5; i++) rb.box(1.26, 0.035, 0.03, steel, 0, 0.9 + i * 0.11, -1.365);
  for (const x of [-0.66, 0.66]) rb.box(0.04, 0.62, 0.04, steel, x, 1.12, -1.36);
  rb.box(1.38, 0.04, 0.04, steel, 0, 1.44, -1.36); rb.box(1.38, 0.04, 0.04, steel, 0, 0.8, -1.36);
  rb.box(2.52, 0.3, 0.2, iron, 0, 0.5, -1.4);
  rb.box(2.3, 0.14, 0.1, black, 0, 0.29, -1.33);
  for (const s of [-1, 1]) {
    rb.box(0.5, 0.3, 0.06, black, s * 0.87, 0.98, -1.34);
    rb.box(0.54, 0.03, 0.08, steel, s * 0.87, 1.145, -1.345); rb.box(0.54, 0.03, 0.08, steel, s * 0.87, 0.815, -1.345);
    rb.cyl(0.11, 0.11, 0.03, lensMat, s * 0.95, 0.98, -1.37, 'z', 12);
    rb.cyl(0.085, 0.085, 0.03, lensMat, s * 0.73, 0.98, -1.37, 'z', 12);
    rb.box(0.09, 0.3, 0.07, s > 0 ? indMat : amberOff, s * 1.165, 0.98, -1.335);
    rb.box(0.04, 0.12, 0.08, s > 0 ? indMat : amberOff, s * 1.215, 1.3, -1.27);
    rb.box(0.16, 0.07, 0.04, whiteOff, s * 0.95, 0.5, -1.51);
  }
  const label = (w, h, draw) => texture(w, h, draw);
  const nameTex = label(256, 32, (g, w, h) => {
    g.fillStyle = '#5c1f18'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d9d2bd'; g.font = 'bold 27px monospace'; g.textAlign = 'center'; g.fillText('HALLOWAY', w / 2, 26);
    grime(g, w, h, 40, '60,50,38', 0.5);
  });
  pic(rig, 1.25, 0.16, nameTex, 0, 1.67, -1.332, Math.PI, 0x1a1a1a, { roughness: 0.6 });
  // -- The roof, the deflector, the stack, the mirrors --
  for (const x of [-0.9, -0.45, 0, 0.45, 0.9]) rb.box(0.11, 0.05, 0.07, amberOff, x, 3.135, -1.12);
  {
    const y0 = 3.11, y1 = 3.98, z0 = -0.75, z1 = 1.08, x = 1.12;
    const A = [-x, y0, z0], B = [x, y0, z0], C = [-x, y0, z1], D = [x, y0, z1], E = [-x, y1, z1], F = [x, y1, z1];
    const tris = [A, E, F, A, F, B, C, D, F, C, F, E, A, C, E, B, F, D];
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(tris.length * 2), 2));
    geo.computeVertexNormals();
    rb.add(geo, paint);
  }
  rb.cyl(0.07, 0.07, 2.6, iron, -1.05, 2.5, 1.18); rb.cyl(0.085, 0.085, 0.9, steel, -1.05, 2.3, 1.18);
  for (const s of [-1, 1]) {
    rb.box(0.34, 0.03, 0.03, black, s * 1.38, 2.76, -1.05); rb.box(0.34, 0.03, 0.03, black, s * 1.38, 2.04, -1.05);
    rb.box(0.03, 0.75, 0.03, black, s * 1.54, 2.4, -1.05);
    rb.box(0.2, 0.5, 0.07, black, s * 1.6, 2.42, -1.07);
  }
  // -- Wheels, arches, flaps, what hangs under the box --
  for (const s of [-1, 1]) {
    for (const z of [-0.2, 8.5, 9.9]) {
      rb.cyl(0.5, 0.5, 0.35, rubber, s * 1.15, 0.5, z, 'x', 12);
      rb.cyl(0.3, 0.3, 0.02, steel, s * 1.33, 0.5, z, 'x', 10);
      rb.cyl(0.2, 0.24, 0.05, iron, s * 1.345, 0.5, z, 'x', 8);
      rb.cyl(0.52, 0.52, 0.2, mudDark, s * 1.2, 0.3, z, 'x', 8);                                        // mud packed round the foot of each wheel
    }
    rb.box(0.3, 0.14, 1.6, black, s * 1.16, 1.14, -0.2);
    rb.box(0.4, 0.5, 0.03, rubber, s * 1.14, 0.36, 0.5);
    rb.box(0.52, 0.6, 0.03, rubber, s * 1.0, 0.4, 10.55);
    rb.box(0.56, 0.05, 2.5, iron, s * 1.0, 1.06, 9.2);
    for (const y of [0.52, 0.82]) rb.box(0.04, 0.09, 3.6, steel, s * 1.2, y, 6.2);
    for (const z of [4.6, 6.2, 7.8]) rb.box(0.05, 0.62, 0.05, iron, s * 1.17, 0.78, z);
    for (let z = 2.0; z <= 11; z += 1.8) rb.box(0.03, 0.07, 0.1, amberOff, s * 1.27, 1.15, z);
  }
  rb.box(1.0, 0.3, 10.6, iron, 0, 0.92, 6.0);
  rb.cyl(0.33, 0.33, 1.5, steel, 0.9, 0.68, 3.2, 'z', 10);
  rb.box(0.5, 0.5, 1.0, iron, -0.96, 0.72, 3.1);
  // -- The box: hollow, its doors standing open, the company name down both sides --
  const sideTex = label(512, 128, (g, w, h) => {
    g.fillStyle = '#8c8a80'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 32) { g.fillStyle = 'rgba(40,40,36,0.28)'; g.fillRect(x, 0, 1, h); g.fillStyle = 'rgba(255,255,245,0.12)'; g.fillRect(x + 1, 0, 1, h); }
    g.fillStyle = '#7a3324'; g.fillRect(0, 88, w, 14);
    g.fillStyle = '#c9c2a4'; g.fillRect(0, 104, w, 3);
    g.fillStyle = '#2a2a2a'; g.font = 'bold 46px monospace'; g.textAlign = 'center'; g.fillText('HALLOWAY FREIGHT', w / 2, 66);
    // A year standing in the wet: mud thrown up the lower half, green down from the roof.
    for (let i = 0; i < 2600; i++) { const y = h - rnd() * rnd() * 84; g.fillStyle = `rgba(${50 + rnd() * 16},${40 + rnd() * 12},${28 + rnd() * 8},${0.25 + rnd() * 0.5})`; g.fillRect(rnd() * w, y, 1 + rnd() * 5, 1 + rnd() * 3); }
    for (let i = 0; i < 34; i++) { g.fillStyle = `rgba(52,42,30,${0.5 + rnd() * 0.3})`; g.beginPath(); g.ellipse(rnd() * w, h - rnd() * 22, 6 + rnd() * 18, 4 + rnd() * 9, 0, 0, 6.3); g.fill(); }
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(36,44,30,${0.14 + rnd() * 0.2})`; g.fillRect(rnd() * w, 0, 1 + rnd() * 3, 10 + rnd() * 80); }
  });
  for (const s of [-1, 1]) {
    rb.box(0.05, 3.0, 10, boxInside, s * 1.22, 2.6, 6.3);
    pic(rig, 10, 3.0, sideTex, s * 1.252, 2.6, 6.3, s * Math.PI / 2, 0x161616, { roughness: 0.8 });
    rb.box(0.03, 0.1, 10.04, steel, s * 1.262, 1.05, 6.3); rb.box(0.03, 0.1, 10.04, steel, s * 1.262, 4.07, 6.3);
    for (const z of [1.32, 11.28]) rb.box(0.05, 3.0, 0.06, steel, s * 1.262, 2.6, z);
  }
  rb.box(2.5, 0.06, 10, greyBox, 0, 4.09, 6.3); rb.box(2.5, 0.1, 10, boxInside, 0, 1.13, 6.3); rb.box(2.5, 3.0, 0.06, greyBox, 0, 2.6, 1.33);
  rb.box(2.5, 0.1, 0.03, steel, 0, 4.07, 11.31); rb.box(2.5, 0.08, 0.03, steel, 0, 1.12, 11.31);
  rb.box(2.5, 0.12, 0.3, iron, 0, 1.0, 11.4);                                                           // step / bumper
  // The rear doors, swung out and left: each from its hinge at a corner of the box.
  const rearDoors = [];
  for (const [hx, phi] of [[1.25, 2.0], [-1.25, 2.45]]) {
    const s = Math.sign(hx), dx = -s * Math.cos(phi), dz = Math.sin(phi), r = Math.atan2(-dz, dx);
    rb.box(1.22, 2.9, 0.05, greyBox, hx + dx * 0.61, 2.6, 11.3 + dz * 0.61, [0, r, 0]);
    for (const k of [0.3, 0.9]) rb.box(0.04, 2.7, 0.07, iron, hx + dx * k, 2.6, 11.3 + dz * k, [0, r, 0]);
    rearDoors.push([hx, 11.3, hx + dx * 1.22, 11.3 + dz * 1.22]);
  }
  // What is in it. One wall of parcels across the box, more stacked loose in front of it, and
  // the same white label on every one.
  const labelOn = (g, x, y, w, h) => {
    g.fillStyle = '#e4dfcc'; g.fillRect(x, y, w, h);
    g.fillStyle = '#14161a'; g.font = 'bold 10px monospace'; g.textAlign = 'center';
    g.fillText('41 HARROW', x + w / 2, y + h / 2 - 1); g.fillText('LANE', x + w / 2, y + h / 2 + 8);
    g.fillRect(x + 3, y + h - 4, w - 6, 1);
  };
  const cardboard = (g, x, y, w, h, tone) => {
    g.fillStyle = `rgb(${134 + tone},${104 + tone},${66 + tone * 0.7})`; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(40,28,14,0.55)'; g.fillRect(x, y, w, 1); g.fillRect(x, y, 1, h); g.fillRect(x + w - 1, y, 1, h); g.fillRect(x, y + h - 1, w, 1);
    g.fillStyle = 'rgba(190,170,120,0.5)'; g.fillRect(x + 1, y + 3, w - 2, 2);                          // tape
  };
  const wallTexP = label(192, 216, (g, w, h) => {
    g.fillStyle = '#0a0806'; g.fillRect(0, 0, w, h);
    let y = 0;
    for (const rowH of [50, 58, 52, 56]) {
      let x = 0;
      for (const colW of rowH === 58 ? [70, 62, 60] : rowH === 52 ? [60, 66, 66] : [64, 64, 64]) {
        cardboard(g, x, y, colW, rowH, Math.floor(rnd() * 26) - 13);
        labelOn(g, x + (colW - 60) / 2, y + (rowH - 26) / 2 + 3, 60, 26);
        x += colW;
      }
      y += rowH;
    }
  });
  pic(rig, 2.36, 2.66, wallTexP, 0, 2.52, 10.25, 0, 0x242424);
  const oneTex = label(64, 48, (g, w, h) => { cardboard(g, 0, 0, w, h, 4); labelOn(g, 2, 11, 60, 26); });
  const cardM = mat(0x86683e);
  for (const [x, y, z, w, hh, ry] of [[-0.72, 1.48, 10.85, 0.8, 0.6, 0.08], [0.2, 1.43, 10.95, 0.72, 0.5, -0.12], [0.86, 1.5, 10.8, 0.62, 0.64, 0.05], [-0.55, 2.02, 10.8, 0.7, 0.48, -0.1], [0.3, 1.9, 10.9, 0.6, 0.44, 0.16]]) {
    rb.box(w, hh, 0.5, cardM, x, y, z - 0.26, [0, ry, 0]);
    const p = pic(rig, w, hh, oneTex, x + Math.sin(ry) * 0.004, y, z, ry, 0x242424);
    p.position.z = z - 0.26 + 0.255 * Math.cos(ry); p.position.x = x + 0.255 * Math.sin(ry);
  }
  // One that fell out, on the gravel behind.
  rb.box(0.6, 0.4, 0.5, cardM, 0.5, 0.2, 12.5, [0, 0.5, 0]);
  { const p = pic(rig, 0.6, 0.5, oneTex, 0.5, 0.405, 12.5, 0, 0x242424); p.rotation.set(-Math.PI / 2, 0, 0.5); }
  // -- The rear: dead lamps, and the plate under them --
  for (const s of [-1, 1]) {
    rb.box(0.62, 0.2, 0.08, black, s * 0.9, 0.76, 11.44);
    rb.box(0.24, 0.14, 0.03, tailMat, s * 1.05, 0.76, 11.49);
    rb.box(0.14, 0.14, 0.03, s > 0 ? indMat : amberOff, s * 0.84, 0.76, 11.49);
    rb.box(0.12, 0.14, 0.03, whiteOff, s * 0.69, 0.76, 11.49);
    rb.box(0.14, 0.06, 0.03, redOff, s * 1.1, 4.0, 11.33);
  }
  // -- Mud up the cab: thrown, dried, thrown again --
  for (let i = 0; i < 46; i++) {
    const y = 0.3 + rnd() * rnd() * 1.5, w = 0.12 + rnd() * 0.4, h = 0.08 + rnd() * 0.3, m = rnd() < 0.5 ? mud : mudDark;
    const side = Math.floor(rnd() * 3);
    if (side === 0) rb.box(w, h, 0.012, m, (rnd() - 0.5) * 2.3, Math.min(y, 0.95), -1.335 - (y < 0.66 ? 0.17 : 0));
    else rb.box(0.012, h, w, m, (side === 1 ? -1 : 1) * 1.215, y, -1.0 + rnd() * 1.9);
  }

  // The number plates, front and back: big, and under the mud. The clean plate is only ever
  // seen by its own light (the emissive map), which comes up with the lamps.
  const plateTex = label(128, 32, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#b8b8b0'; g.lineWidth = 2; g.strokeRect(2, 2, w - 4, h - 4);
    g.fillStyle = '#f4f4ea'; g.font = 'bold 24px monospace'; g.textAlign = 'center'; g.fillText('WHF 2470', w / 2, 25);
  });
  const mudTex = label(64, 16, (g, w, h) => {
    g.fillStyle = '#2c241a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 120; i++) { const v = rnd(); g.fillStyle = `rgb(${34 + v * 26},${27 + v * 20},${19 + v * 14})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 5, 1 + rnd() * 3); }
    g.fillStyle = '#16120c'; for (let i = 0; i < 8; i++) g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 6, 1);
  });
  extraTex.push(plateTex);
  const plateMat = new THREE.MeshStandardMaterial({ map: mudTex, emissiveMap: plateTex, emissive: 0x000000, roughness: 1, color: 0x9a9a9a });
  const PLATE_W = 1.2, PLATE_H = 0.3;
  const frontPlate = new THREE.Mesh(new THREE.PlaneGeometry(PLATE_W, PLATE_H), plateMat);
  frontPlate.position.set(0, 0.56, -1.512); frontPlate.rotation.y = Math.PI;
  const rearPlate = new THREE.Mesh(new THREE.PlaneGeometry(PLATE_W, PLATE_H), plateMat);
  rearPlate.position.set(0, 0.74, 11.562);
  rig.add(frontPlate, rearPlate);
  rb.box(PLATE_W + 0.08, PLATE_H + 0.06, 0.03, iron, 0, 0.56, -1.495); rb.box(PLATE_W + 0.08, PLATE_H + 0.06, 0.03, iron, 0, 0.74, 11.545);
  rb.build(rig);

  // The windscreen: crazed from one side to the other, a hole punched through low on the
  // driver's side. (Canvas left is the lorry's right: the pane faces forwards.)
  const screenTex = label(96, 44, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(6,10,12,0.55)'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(90,96,88,${0.1 + rnd() * 0.14})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 8, 1); }
    const hx = 17, hy = 31;
    g.lineWidth = 1;
    for (let i = 0; i < 17; i++) {                                                                      // cracks running out from the hole
      const a = (i / 17) * 6.283 + rnd() * 0.3; let x = hx, y = hy, len = 10 + rnd() * 70;
      g.strokeStyle = `rgba(206,218,216,${0.75 + rnd() * 0.25})`;
      g.beginPath(); g.moveTo(x, y);
      while (len > 0) { const st = 4 + rnd() * 8, aa = a + (rnd() - 0.5) * 0.7; x += Math.cos(aa) * st; y += Math.sin(aa) * st * 0.8; g.lineTo(x, y); len -= st; }
      g.stroke();
    }
    g.strokeStyle = 'rgba(190,204,202,0.8)';
    for (const r of [8, 14, 22, 33]) {                                                                  // and round it, ring on ring
      g.beginPath();
      for (let i = 0; i <= 13; i++) { const a = (i / 13) * 6.283, rr = r * (0.85 + rnd() * 0.3); const x = hx + Math.cos(a) * rr * 1.2, y = hy + Math.sin(a) * rr * 0.8; if (i === 0 || rnd() < 0.22) g.moveTo(x, y); else g.lineTo(x, y); }
      g.stroke();
    }
    g.fillStyle = '#010101'; g.beginPath();                                                             // the hole itself
    for (let i = 0; i <= 9; i++) { const a = (i / 9) * 6.283, rr = 4 + rnd() * 3; g.lineTo(hx + Math.cos(a) * rr * 1.3, hy + Math.sin(a) * rr); }
    g.fill();
    g.strokeStyle = 'rgba(226,236,234,0.95)'; g.stroke();
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.02), new THREE.MeshBasicMaterial({ map: screenTex, color: 0x808080, transparent: true, depthWrite: false, side: THREE.DoubleSide }));   // (unlit: the cracks are a dull grey whatever shines on them, so what is behind them shows)
  screen.position.set(0, 2.45, -1.135); screen.rotation.y = Math.PI;
  rig.add(screen);

  // The driver's door: hinged at its front edge, hanging open, moving a little when the wind
  // gets under it.
  const DOOR_A = 1.45;
  const door = new THREE.Group();
  door.position.set(1.24, 0, -1.08); door.rotation.y = DOOR_A;
  {
    const db = new Batch();
    db.box(0.07, 1.15, 2.05, paint, 0, 1.36, 1.03);
    db.box(0.07, 0.1, 2.05, paint, 0, 2.97, 1.03);
    for (const z of [0.05, 2.0]) db.box(0.07, 1.0, 0.1, paint, 0, 2.43, z);
    db.box(0.02, 0.96, 1.86, glassDark, 0, 2.43, 1.03);
    db.box(0.03, 0.04, 0.16, black, 0.045, 1.75, 1.85);
    db.box(0.05, 0.9, 1.9, plastic, -0.05, 1.4, 1.03);                                                  // the inside trim
    for (let i = 0; i < 12; i++) db.box(0.012, 0.1 + rnd() * 0.3, 0.15 + rnd() * 0.4, rnd() < 0.5 ? mud : mudDark, 0.04, 0.85 + rnd() * rnd() * 0.9, 0.2 + rnd() * 1.6);
    db.build(door);
    const liveryTex = label(256, 112, (g, w, h) => {
      g.fillStyle = '#5c1f18'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#d9d2bd'; g.textAlign = 'center';
      g.font = 'bold 44px monospace'; g.fillText('HALLOWAY', w / 2, 46); g.fillText('FREIGHT', w / 2, 92);
      g.fillRect(14, 100, w - 28, 4);
      grime(g, w, h, 70, '60,48,34', 0.6);
    });
    pic(door, 1.2, 0.5, liveryTex, 0.042, 1.5, 1.2, Math.PI / 2, 0x1c1c1c, { roughness: 0.6 });
    pic(rig, 1.2, 0.5, liveryTex, -1.213, 1.3, 0.2, -Math.PI / 2, 0x1c1c1c, { roughness: 0.6 });
  }
  rig.add(door);
  // The logbook, open on the driver's seat, turned to the door.
  const logTex = label(32, 40, (g, w, h) => {
    g.fillStyle = '#cfc8b0'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#3a342c'; g.fillRect(0, 0, w, 5);
    g.fillStyle = '#4a4a52'; for (let y = 9; y < 28; y += 4) { g.fillRect(3, y, 6, 1); g.fillRect(11, y, 10 + ((y * 7) % 9), 1); }
    g.fillRect(3, 30, 6, 1); g.fillRect(3, 36, 6, 1);                                                   // two times, and nothing written against them
  });
  const log = pic(rig, 0.36, 0.45, logTex, 0.72, 1.92, 0.22, Math.PI / 2, 0x2c2c2c);
  log.rotateX(-0.75);

  // Lamps and light. Two pooled lights make the headlights: one at the bumper (it is what the
  // plate and the gravel in front are seen by), one thrown down the lot the way the lorry faces.
  const head1 = borrowLight(0xfff0d0, 0, 16, 1.5);
  head1.position.set(0, 1.5, -4.0);
  const head2 = borrowLight(0xfff0d0, 0, 30, 1.4);
  head2.position.set(0, 1.7, -10);
  rig.add(head1, head2);
  const headGlow = [-0.87, 0.87].map((x) => { const s = glowSprite(halo, 0xfff0d0, 0, x, 0.98, -1.56, 1, 1); rig.add(s); return s; });
  const headBloom = glowSprite(halo, 0xfff0d0, 0, 0, 0.7, -1.75, 10, 3.2);
  rig.add(headBloom);
  const tailGlow = [-1.05, 1.05].map((x) => { const s = glowSprite(halo, 0xff2a14, 0, x, 0.76, 11.6, 0.9, 0.9); rig.add(s); return s; });
  const indGlow = glowSprite(halo, 0xffa020, 0, 1.3, 1.05, -1.42, 1.5, 1.5);
  rig.add(indGlow);
  // Somebody at the wheel, for as long as the horn sounds.
  // A pale head and shoulders, the head a little to one side. Seen by its own light (it is
  // not lit, so hiding and showing it costs nothing), through the glass.
  const driverTex = label(24, 26, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#d9dcd4';
    g.beginPath(); g.moveTo(1, h); g.lineTo(2, 18); g.quadraticCurveTo(12, 12, 22, 18); g.lineTo(23, h); g.fill();   // shoulders
    g.fillRect(10, 12, 5, 5);                                                                           // neck
    g.save(); g.translate(12.5, 8); g.rotate(0.3);
    g.beginPath(); g.ellipse(0, 0, 4.4, 5.8, 0, 0, 6.3); g.fill();                                      // head
    g.fillStyle = '#060808'; g.fillRect(-3, -2, 2, 2); g.fillRect(1, -2, 2, 2); g.fillRect(-1, 2, 3, 2);   // where a face would be
    g.restore();
  });
  const driver = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.14), new THREE.MeshBasicMaterial({ map: driverTex, transparent: true, alphaTest: 0.5, color: new THREE.Color(2.4, 2.5, 2.4), fog: false }));
  driver.position.set(0.55, 2.46, -0.9); driver.rotation.y = Math.PI; driver.visible = false; driver.userData.ghost = true;
  rig.add(driver);
  const fig = { get visible() { return driver.visible; }, show() { driver.visible = true; }, hide() { driver.visible = false; } };

  // Solid: the body, the open doors.
  rigSolid(-1.3, 1.3, -1.5, 11.45);
  rigWall(1.24, -1.08, 1.24 + Math.sin(DOOR_A) * 2.05, -1.08 + Math.cos(DOOR_A) * 2.05);
  for (const d of rearDoors) rigWall(...d);
  { const v = toLot(0.5, 0, 12.5); solid(v.x - 0.3, v.x + 0.3, v.z - 0.28, v.z + 0.28); }

  // Points in the lot's frame that the script needs.
  const LOG = toLot(0.95, 1.7, 0.7), STALK = toLot(0.95, 1.95, -0.7), CAB_STAND = toLot(1.95, 0, 0.75), STALK_STAND = toLot(1.95, 0, -0.35);
  const PARCELS = toLot(0, 1.9, 11.6), REAR_STAND = toLot(0, 0, 13.4), FRONT_STAND = toLot(0, 0, -3.9), PLATE_F = toLot(0, 0.56, -1.52), PLATE_R = toLot(0, 0.74, 11.57);
  const HORN = toLot(0, 1.6, -1.4), DOORPT = toLot(2.2, 1.6, -0.9), SCREEN = toLot(0.3, 2.45, -1.15), INDPT = toLot(1.3, 1.05, -1.4);
  const LOOKS = [toLot(0, 1.8, 0), toLot(0, 2.4, 5.5), toLot(0, 2.2, 11)];

  place.local.add(local);

  // ---- What happens here ----
  const st = {
    coop: false,                    // (set every tick: two players, so the hatch asks three things)
    lightT: 0,                      // alone: seconds of light left from the last pull
    beam: 0,                        // 0..1 the headlights as the stalk has them
    blaze: 0,                       // 0..1 the headlights as the horn has them
    hornT: -1, spent: false,        // the big scare: its clock; and after it, nothing works again
    creak: -1, creaked: false,      // the small one
    knew: false, readLog: false, readPaper: false,
    heardLights: false, heardOpen: false, heardCut: false,
    openK: 0, lastT: null, on: 1,
    wrong: 0,
  };
  const debug = { st, coop: false, LOG, STALK, CAB_STAND, STALK_STAND, PARCELS, REAR_STAND, FRONT_STAND, PLATE_F, PLATE_R, HORN, SCREEN, NEWS, PAD, SLOT, TUBE, fig, toLot, lights: { sodium, tube, head1, head2 } };
  let buzz = 0;
  const lightsOn = () => place.sv.lights === true && !st.spent && st.hornT < 0;
  const near = (h, k) => 1 / (1 + (h.dist * h.dist) / k);

  // The stalk.
  const pull = (c) => {
    if (place.sv.horn) { c.audio.click(); c.subs.hint('Nothing. Not even a click from the relay.', 4); return; }
    c.audio.click();
    st.lightT = LIGHTS_FOR;
    place.set('lights', true);
    if (!st.toldLights) { st.toldLights = true; c.subs.hint('The headlights are on. They will not stay on for long.', 5); }
  };
  const readLog = (c) => c.ui.read({
    title: "DRIVER'S LOG \u00b7 R. COLE",
    html: '<b>HALLOWAY FREIGHT \u00b7 NIGHT RUN \u00b7 WHF 2470</b>\n'
      + '23:10  Depot. Loaded. Out the gate.\n'
      + '00:40  Drop 1. Signed for.\n'
      + '01:25  Drop 2. Nobody in. Left a card.\n'
      + '02:05  Route 9 stop. Coffee. Diesel.\n'
      + '02:43\n\n\n'
      + '02:47',
    onClose: () => { if (!st.readLog) { st.readLog = true; c.g.ray('logbook', true); c.g.dread = Math.max(c.g.dread, 0.5); } },
  });
  const readPaper = (c) => c.ui.read({
    title: 'ROUTE 9 COURIER',
    html: '<b style="font-size:1.25em;line-height:1.05;">DRIVER, TEEN KILLED ON ROUTE 9</b>\n'
      + '<i>Victim may have survived if driver had stopped</i>\n\n'
      + 'A young woman walking home after her car broke down was struck by a lorry on Route 9 at about 2:43 AM.\n\n'
      + 'Police say the lorry stopped for four minutes, then drove on. Its driver was found the next morning in the river below Kessler Bridge.',
    onClose: () => { if (!st.readPaper) { st.readPaper = true; c.g.ray('paper', true); c.g.dread = Math.max(c.g.dread, 0.6); } },
  });
  const lookParcels = (c) => {
    c.subs.hint(st.coop && place.sv.wb ? `Every label is the same: 41 Harrow Lane. Consignment ${place.sv.wb}. The ink is wet.` : 'Every label is the same: 41 Harrow Lane.', 7);
    c.g.ray('boxes', true);
    c.g.dread = Math.max(c.g.dread, 0.5);
  };
  // The horn: an air horn's two notes, a little sour against each other. (A tone dies away
  // from its first instant, so the blast is the same pair struck again and again under itself.)
  const blast = (c) => {
    const a = c.audio;
    if (!a.ready) return;
    const h = c.hear(HORN), vol = 0.5 * near(h, 900), pan = h.pan * 0.8;
    for (const [f, k] of [[150, 1], [185, 0.9]]) {
      a.tone({ freq: f, to: f * 0.985, dur: 2.2, vol, type: 'sawtooth', pan, attack: 0.03 });
      for (let w = 0.22; w < 2.75; w += 0.26) a.tone({ freq: f * (w > 2.3 ? 0.99 : 1), to: f * 0.99, dur: 0.75, vol: vol * 0.62 * k, type: 'sawtooth', pan, attack: 0.05, when: w });
    }
    a.tone({ freq: 75, to: 73, dur: 2.6, vol: vol * 0.9, type: 'sawtooth', pan, attack: 0.04 });
    a.burst({ freq: 95, dur: 1.4, vol: vol * 2.6, pan });                                               // the low of it, in the chest
    a.burst({ freq: 700, type: 'bandpass', q: 0.7, dur: 3.2, vol: vol * 0.55, attack: 0.04, pan });     // air
    a.heartbeat(7, 0.5, 0.5);
  };

  // Two players: the hatch asks three things, in an order of its own, and the answers are in three
  // places round the dead lorry: its plate (which needs its headlights), the logbook on its seat,
  // and the labels in the back, whose consignment number is written afresh every time the keypad
  // is woken or gets a wrong answer (sv.wb). So one of them types, and the other goes and looks.
  const QS = [
    { hint: 'VEHICLE REGISTRATION NUMBER', ok: (code) => code === CODE },
    { hint: 'DRIVER\u2019S LOG: TIME OF THE LAST ENTRY (four figures)', ok: (code) => code === '0247' },
    { hint: 'CONSIGNMENT NUMBER, FROM THE LABEL ON YOUR LOAD', ok: (code) => code === place.sv.wb },
  ];
  const rollWb = () => { let n; do n = String(1000 + Math.floor(Math.random() * 9000)); while (n === place.sv.wb); place.set('wb', n); };
  const askAll = (c) => {
    const order = [0, 1, 2].sort(() => Math.random() - 0.5);
    rollWb();
    const ask = (i) => {
      let right = false;
      c.ui.keypad({
        title: `OFFICE HATCH \u00b7 ${i + 1} OF 3`, length: 4,
        hint: `${QS[order[i]].hint}<br><span style="opacity:0.6">Your partner can go and look.</span>`,
        onEnter: (code) => {
          if (QS[order[i]].ok(code)) { right = true; if (c.audio.ready) c.audio.beep(); return true; }
          rollWb();
          if (c.audio.ready) c.audio.tone({ freq: 140, to: 120, dur: 0.35, vol: 0.12, type: 'square' });
          return false;
        },
        onClose: () => { if (!right) return; if (i === 2) place.set('open', true); else ask(i + 1); },
      });
    };
    ask(0);
  };

  const api = {
    colliders,
    slot: SLOT,
    slotStand: V(FRONT + 1.25, 0, HZ),
    slotReach: 1.9,
    bounds: { x0: FRONT + 0.36, x1: 7.5, z0: -(place.def.half + 8), z1: place.def.half + 8 },
    buzzAt: TUBE.clone(),
    get buzz() { return buzz; },
    dropHint: 'The office hatch, across the lot.',
    targetLabel: 'Scan & push it through the hatch',
    follow: false,
    ground: (x) => (x < FRONT + 2.3 ? 'concrete' : null),
    debug,

    // The hatch stays down until the keypad has the right number.
    locked: () => (place.sv.open ? null : 'The hatch is shut: use the keypad'),
    onLocked(c) {
      if (st.coop) { askAll(c); return; }
      c.ui.keypad({
        title: 'OFFICE HATCH',
        length: 4,
        hint: 'The plate above it: "DRIVERS: ENTER YOUR VEHICLE REGISTRATION NUMBER"',
        onEnter: (code) => {
          if (code === CODE) { place.set('open', true); return true; }
          st.wrong++;
          if (c.audio.ready) c.audio.tone({ freq: 140, to: 120, dur: 0.35, vol: 0.12, type: 'square' });
          if (st.wrong === 2) c.subs.hint('A registration number. There is only one other vehicle here.', 6);
          return false;
        },
      });
    },

    targets() {
      const list = [
        { local: LOG, reach: 1.7, label: 'Look in the cab', use: readLog },
        { local: PARCELS, reach: 2.3, label: 'Look at the parcels', use: lookParcels },
        { local: NEWS, reach: 1.6, label: 'Read the newspaper', use: readPaper },
      ];
      list.push({ local: STALK, reach: 1.7, label: 'Pull the light stalk', use: pull });
      return list;
    },

    update(t) {
      const real = st.lastT === null ? 0 : Math.min(2, Math.max(0, t - st.lastT));   // for the two clocks (the 40 s, the horn): true time, however slow the frames
      const dt = Math.min(0.1, real);                                               // for everything that eases
      st.lastT = t;
      // The tube over the hatch: on its way out.
      const drop = Math.sin(t * 0.53 + 1) * Math.sin(t * 0.19) > 0.6 || Math.sin(t * 23) * Math.sin(t * 5.3) > 0.72;
      const on = drop ? (Math.sin(t * 83) > 0.5 ? 0.3 : 0) : 0.78 + 0.22 * Math.sin(t * 2.3);
      st.on = on;
      buzz = 0.3 + on * 0.7;
      tube.intensity = 34 * on;
      tubeGlow.material.opacity = on;
      tubeMat.color.setHex(on > 0.5 ? 0xe2f4e6 : on > 0 ? 0x6a7a70 : 0x262a27);
      // The sodium lamp: steady, with the slow breathing those have.
      const so = 0.93 + 0.05 * Math.sin(t * 0.9) + 0.02 * Math.sin(t * 7.3);
      sodium.intensity = 520 * so;
      sodiumGlow.material.opacity = 0.95 * so;

      // The hatch rolling up.
      st.openK = Math.min(1, st.openK + (place.sv.open ? dt / 1.6 : 0));
      const k = st.openK * st.openK * (3 - 2 * st.openK);
      shutter.scale.y = 1 - 0.9 * k; shutter.position.y = 1.45 + 0.45 * k;
      ledMat.color.setHex(place.sv.open ? 0x30d060 : 0xd02a18);

      // The dead lorry's lights, as the stalk has them. Alone, a pull lasts so long and no longer.
      if (st.lightT > 0) { st.lightT -= real; if (st.lightT <= 0) place.set('lights', false); }
      const want = lightsOn() ? 1 : 0;
      st.beam += (want - st.beam) * Math.min(1, dt * (want ? 14 : 1.5));
      if (st.beam < 0.004) st.beam = 0;
      // And as the horn has them: all the way up at once, and out like a switch.
      if (st.hornT >= 0) {
        st.hornT += Math.min(0.25, real);
        if (st.hornT < HORN_FOR - 0.28) st.blaze = 1;
        else if (st.hornT < HORN_FOR) { st.blaze = Math.sin(t * 61) > 0 ? 1 : 0.3; driver.visible = st.blaze === 1; }   // it stutters, going
        else { st.spent = true; st.blaze = Math.max(0, st.blaze - dt * 9); if (st.blaze < 0.02) st.blaze = 0; if (fig.visible) fig.hide(); }
      }
      const sag = 0.86 + 0.1 * Math.sin(t * 2.7) + 0.04 * Math.sin(t * 37);                             // a year-old battery
      const low = st.beam * sag, lvl = Math.max(low * 0.5, st.blaze), read = Math.max(Math.min(1, st.beam * 1.15), st.blaze);
      head1.intensity = 13 * low + 110 * st.blaze;
      head2.intensity = 22 * low + 260 * st.blaze;
      const lens = 0.11 + 0.89 * Math.max(Math.min(1, low * 1.2), st.blaze);
      lensMat.color.setRGB(lens, lens * 0.97, lens * 0.86);
      const hot = 1 + 7 * st.blaze;                                                                     // (past white: the palette pass burns it out)
      for (const s of headGlow) { s.material.opacity = Math.min(1, lvl * 1.5); s.material.color.setRGB(hot, hot * 0.94, hot * 0.8); const z = 1.1 + 1.3 * low + 1.3 * st.blaze; s.scale.set(z, z, 1); }
      headBloom.material.opacity = 0.07 * low + 0.3 * st.blaze;
      plateMat.emissive.setScalar(read);
      tailMat.color.setRGB(0.16 + 0.84 * read, 0.025 + 0.1 * read, 0.015 + 0.06 * read);
      for (const s of tailGlow) s.material.opacity = 0.75 * read;

      // The indicator: two ticks by itself in the small scare; hazards while the horn sounds.
      let ind = 0;
      if (st.creak >= 0) { st.creak += dt; ind = st.creak > 0.5 && st.creak < 1.9 && (st.creak - 0.5) % 0.7 < 0.35 ? 1 : 0; if (st.creak > 4) st.creak = -1; }
      if (st.hornT >= 0 && st.hornT < HORN_FOR) ind = st.hornT % 0.5 < 0.25 ? 1 : 0;
      indMat.color.setHex(ind ? 0xffa020 : 0x3a1c04);
      indGlow.material.opacity = ind * 0.9;
      // The door, in the wind.
      const swing = st.creak >= 0 ? 0.2 * Math.sin(Math.min(1, st.creak / 1.6) * Math.PI) : 0;
      door.rotation.y = DOOR_A + 0.025 * Math.sin(t * 0.8) + 0.012 * Math.sin(t * 2.1) - swing;
    },

    onDeliver() { place.set('horn', true); },

    tick(c) {
      const { d, lx, lz, audio, g } = c;
      st.coop = !!c.coop || !!debug.coop;

      // 1. Out across the lot for the first time: the dead lorry's door moves, and one of its
      //    indicators comes on, twice, by itself.
      if (!st.creaked && lx < -12.5 && d.stage !== 'back') {
        st.creaked = true; st.creak = 0;
        const h = c.hear(DOORPT);
        audio.doorCreak(1.0 * near(h, 260), h.pan * 0.9, 1.7);
        g.dread = Math.max(g.dread, 0.45);
      }
      if (st.creak >= 0 && audio.ready) {
        // (the relay, heard from where he is)
        const beat = Math.floor((st.creak - 0.5) / 0.35);
        if (st.creak > 0.5 && beat !== st.beat && beat < 4) { st.beat = beat; const h = c.hear(INDPT); audio.burst({ freq: beat % 2 ? 1900 : 2600, type: 'bandpass', q: 4, dur: 0.05, vol: 0.5 * near(h, 200), pan: h.pan * 0.9 }); }
      }
      // His own lorry. He knows it as soon as he is close enough to see what it is.
      if (!st.knew) for (const p of LOOKS) if (Math.hypot(lx - p.x, lz - p.z) < 9 && c.sees(p, 0.8)) { st.knew = true; g.ray('ownLorry', true); g.dread = Math.max(g.dread, 0.55); break; }

      // The lights coming on, and going.
      const lit = lightsOn();
      if (lit !== st.heardLights) {
        st.heardLights = lit;
        if (audio.ready && st.hornT < 0) {
          const h = c.hear(HORN), v = near(h, 160), pan = h.pan * 0.8;
          if (lit) { audio.burst({ freq: 2200, type: 'bandpass', q: 3, dur: 0.06, vol: 0.6 * v, pan }); audio.tone({ freq: 96, to: 110, dur: 0.5, vol: 0.05 * v, type: 'sawtooth', pan, attack: 0.05 }); }
          else { audio.tone({ freq: 1500, to: 160, dur: 1.5, vol: 0.07 * v, type: 'sine', pan }); audio.tone({ freq: 110, to: 60, dur: 0.9, vol: 0.05 * v, type: 'sawtooth', pan }); audio.burst({ freq: 2000, type: 'bandpass', q: 3, dur: 0.05, vol: 0.4 * v, pan, when: 0.02 }); }
        }
      }
      // With a few seconds left the lamps start to go: a warning, for someone still reading.
      if (lit && st.lightT < 6 && st.lightT > 0 && !st.warned) { st.warned = true; if (audio.ready) { const h = c.hear(HORN); audio.tone({ freq: 700, to: 500, dur: 0.5, vol: 0.03 * near(h, 160), pan: h.pan * 0.8 }); } }
      if (!lit) st.warned = false;

      // The hatch going up.
      if (place.sv.open && !st.heardOpen) {
        st.heardOpen = true;
        if (audio.ready) {
          const h = c.hear(SLOT), v = near(h, 80), pan = h.pan * 0.8;
          audio.beep();
          for (let i = 0; i < 12; i++) audio.burst({ freq: 900 + (i % 3) * 300, type: 'bandpass', q: 2, dur: 0.09, vol: 0.4 * v, pan, when: 0.25 + i * 0.11 });
          audio.tone({ freq: 70, to: 90, dur: 1.5, vol: 0.12 * v, type: 'sawtooth', pan, when: 0.25, attack: 0.1 });
          audio.burst({ freq: 260, dur: 0.25, vol: 0.7 * v, pan, when: 1.62 });
        }
      }

      // 2. The parcel is scanned. Behind him the dead lorry sounds its horn and puts its
      //    lights on him, and for as long as that lasts there is somebody at the wheel.
      if (place.sv.horn && st.hornT < 0 && !st.spent) {
        st.hornT = 0; st.blaze = 1;
        fig.show();   // (shown here, in the same step as the sting of the horn)
        blast(c);
        c.foot.shake = 1;
        g.dread = 1;
        st.rayT = 0.9;
      }
      if (st.rayT > 0) { st.rayT -= c.dt; if (st.rayT <= 0) g.ray('ownHorn', true); }
      if (st.spent && !st.heardCut) {
        st.heardCut = true;
        audio.lampClick(0.5);
        g.dread = Math.max(g.dread, 0.8);
      }
    },

    dispose() { for (const t of extraTex) t.dispose(); },
  };
  local.dispose = api.dispose;   // (places.js disposes what is in the scene: this is where it will find it)
  return api;
}

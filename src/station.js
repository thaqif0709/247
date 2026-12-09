// Night 1, third drop: Calder Petrol Station. Shut for years: two rusted pumps under a canopy
// with one tube still trying to light, a kiosk with a dark window, a drop box by its door, and
// a payphone on the wall that has no business ringing.
//
// Local frame as for every place (see places.js): the road runs along z at x = 0, the forecourt
// is at negative x, the kiosk faces +x.
import * as THREE from 'three';
import { roadPoint, roadYaw, ROAD_HALF } from './road.js';
import { Batch } from './batch.js';
import { seeded, texture, ribbon, smooth, kit, haloTexture, glowSprite, limbGeo, borrowLight } from './placekit.js';

const KF = -21;            // local x of the kiosk front
const ISLAND = -14.5;      // the pump island, under the middle of the canopy
const CANOPY_Y = 4.5;      // underside of the canopy

export function buildCalderStation(place) {
  const local = new THREE.Group();
  const { colliders, mat, box, solid, picture } = kit(local);
  const rnd = seeded(144);
  const b = new Batch();
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // ---- Forecourt: cracked concrete, oil where the cars stood ----
  const slabTex = texture(64, 64, (g) => {
    g.fillStyle = '#56564e'; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 500; i++) { const v = 62 + rnd() * 48; g.fillStyle = `rgb(${v},${v},${v * 0.93})`; g.fillRect(rnd() * 64, rnd() * 64, 1 + rnd() * 2, 1 + rnd() * 2); }
    g.fillStyle = '#1c1c1a'; g.fillRect(0, 0, 64, 1); g.fillRect(0, 0, 1, 64);                         // slab joints
    g.strokeStyle = 'rgba(14,14,12,0.9)';
    for (let i = 0; i < 4; i++) { g.beginPath(); let x = rnd() * 64, y = rnd() * 64; g.moveTo(x, y); for (let j = 0; j < 5; j++) { x += (rnd() - 0.5) * 26; y += rnd() * 18; g.lineTo(x, y); } g.stroke(); }
    for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(10,10,12,0.5)'; g.beginPath(); g.ellipse(rnd() * 64, rnd() * 64, 3 + rnd() * 6, 2 + rnd() * 4, rnd() * 3, 0, 6.3); g.fill(); }   // oil
    for (let i = 0; i < 14; i++) { g.fillStyle = 'rgba(40,58,30,0.7)'; g.fillRect(rnd() * 64, rnd() < 0.5 ? 0 : rnd() * 64, 1 + rnd() * 3, 1 + rnd() * 2); }                       // weeds in the joints
  });
  slabTex.wrapS = slabTex.wrapT = THREE.RepeatWrapping;
  const { verge } = place, { s0, s1 } = place.zone;
  const depth = (s) => -ROAD_HALF - 23.5 * smooth(s, verge.s0 + 30, s0 - 2) * (1 - smooth(s, s1 + 2, verge.s1 - 6));
  place.group.add(new THREE.Mesh(ribbon(verge.s0 + 30, verge.s1 - 6, depth, -ROAD_HALF + 0.3, -0.012, 2), mat(0x9a9a92, { map: slabTex, roughness: 0.85 })));

  const cream = mat(0x8e8a78), creamDark = mat(0x55524a), steel = mat(0x70757a, { roughness: 0.5, metalness: 0.3 });
  const rust = mat(0x6a3a22, { roughness: 0.85 }), rustDark = mat(0x3c2418), black = mat(0x060708, { roughness: 0.4 });
  const red = mat(0x7d2a22), white = mat(0xb8b4a6), concrete = mat(0x5e5e58);

  // ---- The canopy ----
  const CW = 8.4, CL = 11.5;   // across (x) and along (z)
  const fasciaTex = texture(128, 16, (g, w, h) => {
    g.fillStyle = '#b4ae9c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#8a2c22'; g.fillRect(0, 10, w, 6);
    g.fillStyle = '#8a2c22'; g.font = 'bold 10px "Trebuchet MS", sans-serif'; g.textAlign = 'center'; g.fillText('C A L D E R', w / 2, 9);
    for (let i = 0; i < 200; i++) { g.fillStyle = `rgba(${90 + rnd() * 40},${52 + rnd() * 20},30,${0.25 + rnd() * 0.5})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 5, 1 + rnd() * 2); }
    for (let i = 0; i < 16; i++) { g.fillStyle = 'rgba(40,34,26,0.45)'; g.fillRect(rnd() * w, 0, 1 + rnd() * 2, 4 + rnd() * 12); }
  });
  box(CW, 0.5, CL, mat(0x77756a), ISLAND, CANOPY_Y + 0.25, 0);
  b.box(CW - 0.3, 0.04, CL - 0.3, mat(0x9a988c), ISLAND, CANOPY_Y - 0.02, 0);                           // the soffit, stained
  for (const side of [1, -1]) {
    picture(CL, 0.62, fasciaTex, ISLAND + side * (CW / 2 + 0.012), CANOPY_Y + 0.25, 0, side * Math.PI / 2, 0x1c1c1c);
    picture(CW, 0.62, fasciaTex, ISLAND, CANOPY_Y + 0.25, side * (CL / 2 + 0.012), side > 0 ? 0 : Math.PI, 0x1c1c1c);
  }
  for (const z of [-3.1, 3.1]) {
    b.box(0.34, CANOPY_Y, 0.34, white, ISLAND, CANOPY_Y / 2, z);
    b.box(0.36, 1.1, 0.36, red, ISLAND, 0.7, z);
    b.box(0.36, 0.25, 0.36, rustDark, ISLAND, 0.14, z);
    solid(ISLAND - 0.2, ISLAND + 0.2, z - 0.2, z + 0.2);
  }
  b.box(1.3, 0.16, 8.6, concrete, ISLAND, 0.07, 0);                                                     // the island
  b.box(1.34, 0.05, 8.64, mat(0x8a7a2a), ISLAND, 0.02, 0);                                              // what yellow is left on its kerb
  for (let i = 0; i < 9; i++) b.box(0.03, 0.15 + rnd() * 0.5, 0.05 + rnd() * 0.1, rust, ISLAND + (rnd() < 0.5 ? 1 : -1) * (CW / 2 + 0.02), CANOPY_Y - 0.05 - rnd() * 0.1, -CL / 2 + rnd() * CL);   // rust tears
  b.box(1.4, 0.04, 2.2, mat(0x8e8c80), ISLAND + 2.2, CANOPY_Y - 0.5, -3.6, [0.5, 0.2, 0.1]);            // a soffit panel hanging down
  // Light fittings under it: three; two long dead.
  const tubeMat = new THREE.MeshBasicMaterial({ color: 0xe2f4e6 });
  const TUBE = V(ISLAND + 0.9, CANOPY_Y - 0.1, 0.6);
  for (const [x, z, live] of [[TUBE.x, TUBE.z, true], [ISLAND - 2.2, -3.2, false], [ISLAND - 1.6, 3.6, false]]) {
    b.box(0.2, 0.07, 1.45, steel, x, CANOPY_Y - 0.05, z);
    box(0.045, 0.045, 1.3, live ? tubeMat : mat(0x30332f), x, CANOPY_Y - 0.11, z);
  }
  const tube = borrowLight(0xcfeedd, 0, 24, 1.5);
  tube.position.set(TUBE.x, CANOPY_Y - 0.5, TUBE.z);
  local.add(tube);
  const halo = haloTexture();
  const glow = glowSprite(halo, 0xcfeedd, 1, TUBE.x, CANOPY_Y - 0.15, TUBE.z, 4.5, 4.5);
  const haze = glowSprite(halo, 0x9fc4b0, 0.2, ISLAND, 2.6, 0, 26, 11);
  local.add(glow, haze);

  // ---- The pumps: two, of the kind with a glass globe on top ----
  const dialTex = texture(24, 24, (g, w, h) => {
    g.fillStyle = '#c8c4b0'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1a1a1a'; g.font = 'bold 7px monospace'; g.fillText('0000', 3, 9); g.fillText('00.0', 3, 19);
    g.strokeStyle = '#1a1a1a'; g.strokeRect(1.5, 1.5, w - 3, 9); g.strokeRect(1.5, 12.5, w - 3, 9);
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(90,60,34,0.5)'; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1); }
    g.strokeStyle = '#0a0a0a'; g.beginPath(); g.moveTo(4, 2); g.lineTo(13, 12); g.lineTo(9, 22); g.moveTo(13, 12); g.lineTo(22, 8); g.stroke();   // cracked
  });
  const pump = (z, body, globe, hoseDown) => {
    b.box(0.62, 1.35, 0.46, body, ISLAND, 0.83, z);
    b.box(0.66, 0.5, 0.5, rust, ISLAND, 0.4, z);
    b.box(0.58, 0.44, 0.42, creamDark, ISLAND, 1.72, z);
    b.box(0.64, 0.05, 0.48, steel, ISLAND, 1.96, z);
    for (const side of [1, -1]) picture(0.44, 0.36, dialTex, ISLAND + side * 0.292, 1.72, z, side * Math.PI / 2, 0x101010);
    b.cyl(0.05, 0.07, 0.16, steel, ISLAND, 2.06, z, 'y', 6);
    if (globe) b.add(new THREE.SphereGeometry(0.2, 8, 6), mat(0xa8a898, { roughness: 0.3, emissive: 0x0c0c0a }), ISLAND, 2.3, z);
    else b.add(new THREE.SphereGeometry(0.2, 8, 6, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45), mat(0x8a8a7c, { roughness: 0.3, side: THREE.DoubleSide }), ISLAND, 2.3, z);   // broken: the bottom half only
    // The hose: up out of the side, over, and down to the nozzle (or to the ground).
    const sx = ISLAND + 0.33, pts = hoseDown
      ? [V(sx, 1.3, z + 0.1), V(sx + 0.25, 1.0, z + 0.2), V(sx + 0.45, 0.08, z + 0.5), V(sx + 0.9, 0.05, z + 1.2)]
      : [V(sx, 1.3, z + 0.1), V(sx + 0.3, 0.75, z + 0.16), V(sx + 0.22, 0.5, z - 0.02), V(sx + 0.04, 1.0, z - 0.12)];
    for (let i = 0; i < pts.length - 1; i++) b.add(limbGeo(pts[i], pts[i + 1], 0.022, 0.022, 4), black);
    const end = pts[pts.length - 1];
    b.box(0.05, 0.22, 0.07, steel, end.x + (hoseDown ? 0.1 : 0.02), end.y + (hoseDown ? 0 : 0.1), end.z, hoseDown ? [0, 0.6, 1.5] : [0, 0, 0.2]);
    solid(ISLAND - 0.34, ISLAND + 0.34, z - 0.26, z + 0.26);
  };
  pump(-1.25, mat(0x8a3a2a, { roughness: 0.7 }), true, false);
  pump(1.25, mat(0x8a8672, { roughness: 0.7 }), false, true);
  b.box(0.3, 0.42, 0.02, white, ISLAND, 1.55, 3.29);                                                    // NO SMOKING, more or less
  b.box(0.2, 0.2, 0.022, red, ISLAND, 1.6, 3.295);
  b.cyl(0.2, 0.17, 0.55, rust, ISLAND - 0.1, 0.42, -3.75, 'y', 8);                                      // a sand bucket for fires
  solid(ISLAND - 0.3, ISLAND + 0.1, -3.95, -3.55);

  // ---- The kiosk ----
  const KW = 9, KD = 5, KH = 3.0;
  const wallTex = texture(64, 64, (g, w, h) => {
    g.fillStyle = '#8c8878'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 300; i++) { const v = 110 + rnd() * 50; g.fillStyle = `rgba(${v},${v - 4},${v - 20},0.5)`; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 6, 1 + rnd() * 3); }
    g.fillStyle = '#7d2a22'; g.fillRect(0, 44, w, 5);                                                   // a red band at the waist
    for (let i = 0; i < 26; i++) { g.fillStyle = 'rgba(34,32,24,0.4)'; g.fillRect(rnd() * w, 0, 1 + rnd() * 3, 10 + rnd() * 50); }   // rain down the render
    g.fillStyle = 'rgba(26,30,20,0.5)'; g.fillRect(0, 56, w, 8);
  });
  wallTex.wrapS = THREE.RepeatWrapping; wallTex.repeat.set(3, 1);
  box(KD, KH, KW, mat(0xb4b0a4, { map: wallTex }), KF - KD / 2, KH / 2, 0);
  b.box(KD + 1.3, 0.22, KW + 0.8, mat(0x4a4a44), KF - KD / 2 + 0.45, KH + 0.11, 0);                     // flat roof, with a lip over the front
  b.box(0.08, 0.3, KW + 0.8, red, KF + 1.14, KH + 0.11, 0);
  b.box(1.0, 0.1, KW + 0.4, concrete, KF + 0.5, 0.03, 0);                                               // the step along the front
  // The window: plate glass, filthy; shelves and a till in the dark behind it.
  const WIN = { z0: -3.0, z1: 0.9, y0: 0.95, y1: 2.35 };
  const winZ = (WIN.z0 + WIN.z1) / 2, winW = WIN.z1 - WIN.z0, winY = (WIN.y0 + WIN.y1) / 2, winH = WIN.y1 - WIN.y0;
  const insideTex = texture(64, 24, (g, w, h) => {
    g.fillStyle = '#050607'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#12151a'; for (const y of [6, 13]) g.fillRect(2, y, 38, 1);                          // shelves, bare
    for (let x = 4; x < 38; x += 5) if (rnd() > 0.6) { g.fillStyle = '#1e2226'; g.fillRect(x, 13 - 4, 3, 4); }
    g.fillStyle = '#181b1f'; g.fillRect(46, 12, 12, 12); g.fillRect(48, 8, 8, 4);                       // the till
    g.fillStyle = '#b8b09a'; g.fillRect(24, 3, 13, 7); g.fillStyle = '#7d2a22'; g.font = 'bold 5px monospace'; g.fillText('SHUT', 25, 9);   // a card on a string
    for (let i = 0; i < 110; i++) { g.fillStyle = `rgba(120,124,110,${0.04 + rnd() * 0.1})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 6, 1); }   // dirt on the glass
  });
  const winPane = new THREE.Mesh(new THREE.PlaneGeometry(winW, winH), new THREE.MeshStandardMaterial({ map: insideTex, emissiveMap: insideTex, emissive: 0x3a3a3a, roughness: 0.15, metalness: 0.3 }));
  winPane.position.set(KF + 0.012, winY, winZ); winPane.rotation.y = Math.PI / 2;
  local.add(winPane);
  for (const s of [-1, 1]) { b.box(0.1, 0.09, winW + 0.2, creamDark, KF + 0.04, winY + s * (winH / 2 + 0.04), winZ); b.box(0.1, winH + 0.1, 0.09, creamDark, KF + 0.04, winY, winZ + s * (winW / 2 + 0.04)); }
  b.box(0.08, winH, 0.06, creamDark, KF + 0.04, winY, winZ + 0.6);
  b.box(0.22, 0.06, winW + 0.3, concrete, KF + 0.1, WIN.y0 - 0.07, winZ);
  // She is in there, once, after the telephone: pale, at the glass. (A plane just inside it.)
  const faceTex = texture(16, 28, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#d8d6cc'; g.beginPath(); g.moveTo(2, h); g.lineTo(4, 12); g.lineTo(12, 12); g.lineTo(14, h); g.fill();
    g.fillStyle = '#060608'; g.fillRect(4, 2, 8, 6); g.fillRect(5, 1, 6, 2); g.fillRect(4, 7, 8, 11); g.fillRect(3, 9, 1, 10); g.fillRect(12, 9, 1, 10);
    g.fillStyle = '#e8e6dc'; g.fillRect(0, 9, 3, 4); g.fillRect(13, 9, 3, 4);                             // her hands, flat on the glass
  });
  const watcher = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.4), new THREE.MeshBasicMaterial({ map: faceTex, transparent: true, alphaTest: 0.5, color: 0xb4bab4 }));
  const WATCH = V(KF + 0.02, winY - 0.02, -0.4);
  watcher.position.copy(WATCH); watcher.rotation.y = Math.PI / 2;
  watcher.visible = false;
  local.add(watcher);

  // The door: glass once, plywood now, a chain through the handles.
  const DOOR_Z = 2.3;
  const plyTex = texture(32, 64, (g, w, h) => {
    g.fillStyle = '#6a5a3c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${60 + rnd() * 60},${50 + rnd() * 44},${30 + rnd() * 24},0.5)`; g.fillRect(rnd() * w, rnd() * h, 4 + rnd() * 14, 1); }
    for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(20,18,12,0.4)'; g.fillRect(rnd() * w, 0, 1 + rnd() * 2, h); }
    g.fillStyle = '#1a1a1a'; g.font = 'bold 7px monospace'; g.textAlign = 'center'; g.fillText('CLOSED', w / 2, 20);
    g.fillStyle = '#7d2a22'; g.save(); g.translate(w / 2, 40); g.rotate(-0.2); g.font = 'bold 6px monospace'; g.fillText('KEEP OUT', 0, 0); g.restore();
  });
  picture(0.95, 2.05, plyTex, KF + 0.05, 1.1, DOOR_Z, Math.PI / 2, 0x141414);
  b.box(0.08, 2.15, 1.05, creamDark, KF + 0.01, 1.1, DOOR_Z);
  for (const s of [-1, 1]) b.box(0.03, 0.3, 0.03, steel, KF + 0.1, 1.1, DOOR_Z + s * 0.1);
  b.box(0.035, 0.05, 0.3, rust, KF + 0.12, 1.02, DOOR_Z, [0.3, 0, 0]);                                  // the chain
  b.box(0.04, 0.09, 0.07, mat(0x8a7a4a, { metalness: 0.5, roughness: 0.4 }), KF + 0.13, 0.93, DOOR_Z + 0.06);   // and its padlock

  // The drop box by the door.
  const slotAt = V(KF, 1.15, DOOR_Z + 1.3);
  b.box(0.36, 0.78, 0.56, mat(0x3a4a52, { roughness: 0.5, metalness: 0.3 }), KF + 0.18, 1.05, slotAt.z);
  b.box(0.38, 0.05, 0.6, steel, KF + 0.19, 1.46, slotAt.z, [0, 0, -0.15]);
  b.box(0.02, 0.07, 0.4, black, KF + 0.365, 1.25, slotAt.z);
  b.box(0.03, 0.06, 0.06, steel, KF + 0.37, 0.85, slotAt.z + 0.18);
  const label = texture(48, 20, (g, w, h) => {
    g.fillStyle = '#d8d2bc'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2a2420'; g.font = 'bold 9px monospace'; g.textAlign = 'center'; g.fillText('PARCELS', w / 2, 9);
    g.font = '6px monospace'; g.fillText('HALLOWAY FRT', w / 2, 17);
  });
  picture(0.4, 0.17, label, KF + 0.366, 1.07, slotAt.z, Math.PI / 2, 0x1a1a1a);
  solid(KF, KF + 0.36, slotAt.z - 0.28, slotAt.z + 0.28);

  // The payphone, at the far end of the wall, under a little hood.
  const PHONE = V(KF + 0.22, 1.45, -3.85);
  const phoneBlue = mat(0x26405a, { roughness: 0.5, metalness: 0.2 });
  b.box(0.26, 0.62, 0.36, phoneBlue, KF + 0.13, PHONE.y, PHONE.z);
  b.box(0.5, 0.05, 0.62, steel, KF + 0.25, PHONE.y + 0.52, PHONE.z, [0, 0, -0.12]);                     // hood
  for (const s of [-1, 1]) b.box(0.46, 1.0, 0.03, steel, KF + 0.23, PHONE.y + 0.02, PHONE.z + s * 0.3);
  b.box(0.02, 0.2, 0.2, mat(0x9a9a8c, { metalness: 0.5, roughness: 0.4 }), KF + 0.265, PHONE.y - 0.08, PHONE.z + 0.03);   // keypad
  b.box(0.02, 0.05, 0.1, black, KF + 0.265, PHONE.y + 0.2, PHONE.z + 0.03);                             // coin slot
  b.box(0.07, 0.07, 0.3, black, KF + 0.3, PHONE.y + 0.02, PHONE.z - 0.1, [0, 0, 0]);
  const handset = new THREE.Group();   // on its hook; lifted when he answers, left hanging after
  handset.position.set(KF + 0.31, PHONE.y + 0.02, PHONE.z - 0.12);
  const hsMat = mat(0x0c0c0e, { roughness: 0.4 });
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.26, 0.05), hsMat);
  const ear = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.07), hsMat); ear.position.set(-0.015, 0.11, 0);
  const mouth = ear.clone(); mouth.position.y = -0.11;
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.5, 4).translate(0, 0.25, 0), steel); cord.position.y = -0.13; cord.rotation.x = Math.PI;
  handset.add(grip, ear, mouth, cord);
  local.add(handset);
  const phoneTex = texture(32, 16, (g, w, h) => {
    g.fillStyle = '#26405a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d8d4c0'; g.font = 'bold 7px monospace'; g.textAlign = 'center'; g.fillText('PHONE', w / 2, 8);
    g.fillRect(8, 11, 16, 2); g.fillRect(8, 10, 3, 4); g.fillRect(21, 10, 3, 4);
  });
  picture(0.5, 0.25, phoneTex, KF + 0.02, PHONE.y + 0.85, PHONE.z, Math.PI / 2, 0x242424);

  // ---- What else was left ----
  // The price sign on its pole at the corner of the plot: dead, half its figures fallen out.
  const signTex = texture(64, 96, (g, w, h) => {
    g.fillStyle = '#a8a494'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#8a2c22'; g.fillRect(0, 0, w, 30);
    g.fillStyle = '#d8d2bc'; g.textAlign = 'center'; g.font = 'bold 15px "Trebuchet MS", sans-serif'; g.fillText('CALDER', w / 2, 15);
    g.font = 'bold 9px monospace'; g.fillText('PETROL', w / 2, 26);
    g.fillStyle = '#1a1a1a'; g.font = 'bold 14px monospace'; g.textAlign = 'left';
    g.fillText('4 . 8', 10, 50); g.fillText('  .', 10, 68); g.fillText('DSL', 10, 88);
    g.fillStyle = '#0a0a0a'; g.fillRect(6, 56, 52, 16);                                                 // a panel gone
    for (let i = 0; i < 220; i++) { g.fillStyle = `rgba(${90 + rnd() * 40},${50 + rnd() * 20},28,${0.2 + rnd() * 0.4})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 5, 1 + rnd() * 2); }
  });
  const POLE = { x: -13.2, z: 17.5, h: 5.2 };
  for (const dx of [-0.7, 0.7]) box(0.14, POLE.h, 0.14, creamDark, POLE.x + dx, POLE.h / 2, POLE.z, true);
  box(1.9, 2.7, 0.26, steel, POLE.x, POLE.h + 0.2, POLE.z);
  for (const side of [1, -1]) picture(1.8, 2.6, signTex, POLE.x, POLE.h + 0.2, POLE.z + side * 0.135, side > 0 ? 0 : Math.PI, 0x343434);   // it faces up and down the road
  // A stack of tyres, drums, an air line: against the kiosk's near end.
  const tyreM = mat(0x101012, { roughness: 0.75 });
  for (let i = 0; i < 4; i++) b.add(new THREE.TorusGeometry(0.27, 0.11, 5, 10).rotateX(Math.PI / 2), tyreM, KF + 0.7 + (rnd() - 0.5) * 0.06, 0.13 + i * 0.22, 5.4 + (rnd() - 0.5) * 0.06);
  b.add(new THREE.TorusGeometry(0.27, 0.11, 5, 10).rotateY(0.4).rotateZ(0.5), tyreM, KF + 1.3, 0.28, 5.9);
  solid(KF + 0.3, KF + 1.1, 5.0, 5.8);
  for (const [x, z, c] of [[0.6, -5.3, 0x2f4a44], [1.25, -5.5, 0x6a3a22]]) { b.cyl(0.29, 0.29, 0.86, mat(c, { metalness: 0.3, roughness: 0.6 }), KF + x, 0.43, z); b.cyl(0.3, 0.3, 0.03, rustDark, KF + x, 0.6, z); solid(KF + x - 0.3, KF + x + 0.3, z - 0.3, z + 0.3); }
  b.box(0.3, 1.5, 0.3, red, KF + 0.4, 0.75, 7.2);                                                       // the air tower
  b.cyl(0.16, 0.16, 0.06, white, KF + 0.56, 1.25, 7.2, 'x', 10);
  b.add(limbGeo(V(KF + 0.5, 0.9, 7.2), V(KF + 0.9, 0.05, 7.6), 0.02, 0.02, 4), black);
  solid(KF + 0.25, KF + 0.55, 7.05, 7.35);
  // A car that was left for a repair that never happened: on its rims, bonnet up.
  {
    const cx = KF - 0.8, cz = -9.2, body = mat(0x4a5a5e, { roughness: 0.6, metalness: 0.2 });
    b.box(1.7, 0.55, 4.1, body, cx, 0.52, cz);
    b.box(1.5, 0.5, 2.0, body, cx, 1.05, cz + 0.35);
    b.box(1.52, 0.36, 1.7, black, cx, 1.06, cz + 0.35);
    b.box(1.5, 0.04, 1.1, body, cx, 1.25, cz - 1.75, [0.9, 0, 0]);                                      // the bonnet
    for (const [dx, dz] of [[-0.8, -1.3], [0.8, -1.3], [-0.8, 1.3], [0.8, 1.3]]) b.cyl(0.24, 0.24, 0.2, rustDark, cx + dx, 0.22, cz + dz, 'x', 8);
    for (let i = 0; i < 14; i++) b.box(0.02, 0.2 + rnd() * 0.3, 0.3 + rnd() * 0.5, rust, cx + (rnd() < 0.5 ? 0.86 : -0.86), 0.5 + rnd() * 0.2, cz + (rnd() - 0.5) * 3.8);
    solid(cx - 0.9, cx + 0.9, cz - 2.1, cz + 2.1);
  }
  // Weeds through the concrete, thickest along the kiosk's foot and round the island.
  const leaf = mat(0x2f4a2a, { roughness: 0.8 }), leafPale = mat(0x5a6a38, { roughness: 0.8 });
  for (let i = 0; i < 46; i++) {
    const along = rnd() < 0.5, x = along ? KF + 0.9 + rnd() * 0.5 : ISLAND + (rnd() - 0.5) * 2.2, z = along ? -6 + rnd() * 14 : (rnd() < 0.5 ? -1 : 1) * (4.4 + rnd() * 0.6) + (rnd() - 0.5);
    for (let j = 0; j < 3; j++) { const h = 0.25 + rnd() * 0.5, a = rnd() * 6.28; b.add(new THREE.ConeGeometry(0.04, h, 3).translate(0, h / 2, 0).rotateZ(0.15 + rnd() * 0.4).rotateY(a), j ? leaf : leafPale, x, 0, z); }
  }
  // Puddles under the canopy's edge, where its gutter has gone.
  const puddle = mat(0x050708, { roughness: 0.06, metalness: 0.35 });
  for (let i = 0; i < 7; i++) b.cyl(0.3 + rnd() * 0.5, 0.3, 0.004, puddle, ISLAND + CW / 2 + (rnd() - 0.5) * 0.6, -0.006, -5 + rnd() * 10, 'y', 8);

  b.build(local);

  // An advance board up the road.
  const adv = texture(96, 56, (g, w, h) => {
    g.fillStyle = '#b8b4a0'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#1a1a1a'; g.lineWidth = 2; g.strokeRect(2, 2, w - 4, h - 4);
    g.fillStyle = '#8a2c22'; g.textAlign = 'center';
    g.font = 'bold 14px monospace'; g.fillText('PETROL', w / 2, 20);
    g.fillStyle = '#1a1a1a'; g.font = 'bold 15px monospace'; g.fillText('300 m', w / 2 + 10, 44);
    g.beginPath(); g.moveTo(10, 39); g.lineTo(22, 32); g.lineTo(22, 46); g.fill(); g.fillRect(22, 37, 10, 4);
    for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(${96 + rnd() * 40},${52 + rnd() * 20},28,${0.3 + rnd() * 0.5})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 6, 1 + rnd() * 2); }
  });
  const at = roadPoint(place.def.s - 300, -6.4);
  const board = new THREE.Group();
  board.position.set(at.x, 0, at.z);
  board.rotation.set(0, roadYaw(place.def.s - 300), 0.07);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.05), new THREE.MeshStandardMaterial({ map: adv, emissiveMap: adv, emissive: 0x303030, roughness: 0.6 }));
  plate.position.y = 1.75;
  board.add(plate);
  for (const x of [-0.7, 0.7]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.3, 0.07), creamDark); leg.position.set(x, 0.65, -0.04); board.add(leg); }
  place.group.add(board);

  place.local.add(local);

  // ---- What happens here ----
  const st = {
    power: 1,              // 0 once the lights have gone for good
    blackT: 0, blacked: false,   // the tube dropping out as he walks under it with the parcel
    phone: 'quiet',        // quiet -> ringing -> call -> dead
    phoneT: 0, ringT: 0, answered: false, watcherT: 0, watched: false,
    on: 1,
  };
  let buzz = 0;
  const answer = (c) => {
    st.phone = 'call'; st.phoneT = 0; st.answered = true;
    handset.position.set(KF + 0.55, PHONE.y + 0.12, PHONE.z + 0.05); handset.rotation.set(0.3, 0, 0.5);
    c.audio.lampClick(0.6);
    c.g.dread = Math.max(c.g.dread, 0.7);
  };

  return {
    colliders,
    slot: slotAt,
    slotStand: V(KF + 1.25, 0, slotAt.z),
    bounds: { x0: KF + 0.34, x1: 7.5, z0: -(place.def.half + 8), z1: place.def.half + 8 },
    buzzAt: TUBE.clone(),
    get buzz() { return buzz; },
    dropHint: 'Drop box by the kiosk door.',
    targetLabel: 'Scan & post it in the box',
    follow: false,
    ground: (x) => (x < -5 ? 'concrete' : null),
    debug: { st, PHONE, TUBE, WATCH, KF, ISLAND, watcher },

    update(t) {
      // One tube, on its way out: longer dropouts than Lim's, and a slow fade in each time.
      const drop = Math.sin(t * 0.61 + 2) * Math.sin(t * 0.23) > 0.55 || Math.sin(t * 27) * Math.sin(t * 6.1) > 0.7;
      let on = drop ? (Math.sin(t * 83) > 0.55 ? 0.3 : 0) : 0.75 + 0.25 * Math.sin(t * 2.1);
      if (st.blackT > 0) on = st.blackT < 0.25 && Math.sin(t * 90) > 0 ? 0.4 : 0;
      on *= st.power;
      st.on = on;
      buzz = st.power ? 0.3 + on * 0.7 : 0;
      tube.intensity = 110 * on;
      glow.material.opacity = on;
      haze.material.opacity = 0.05 * st.power + 0.3 * on;
      tubeMat.color.setHex(on > 0.5 ? 0xe2f4e6 : on > 0 ? 0x6a7a70 : 0x262a27);
    },

    onDeliver() { st.phoneT = 0; },

    // Extra things to use on foot.
    targets(d) {
      return st.phone === 'ringing' ? [{ local: PHONE, reach: 1.9, label: 'Answer the phone', use: answer }] : [];
    },

    tick(c) {
      const { dt, d, lx, lz, audio, g, subs } = c;
      // Under the canopy with the parcel, the tube goes out. Completely. For a couple of seconds.
      if (!st.blacked && d.stage === 'carrying' && lx < ISLAND + 2.5) {
        st.blacked = true; st.blackT = 2.6;
        audio.lampClick(0.7);
        g.dread = Math.max(g.dread, 0.6);
      }
      st.blackT = Math.max(0, st.blackT - dt);
      if (d.stage !== 'back') return;

      st.phoneT += dt;
      const h = c.hear(PHONE);
      g.calderUnanswered = st.phone === 'ringing';   // (if he drives off now, it rings him instead)
      if (st.phone === 'quiet' && st.phoneT > 2.4) { st.phone = 'ringing'; st.ringT = 0; g.dread = Math.max(g.dread, 0.5); }
      if (st.phone === 'ringing') {
        st.ringT -= dt;
        if (st.ringT <= 0) { st.ringT = 3; audio.ring(0.75 / (1 + (h.dist * h.dist) / 90), h.pan * 0.85); }
      } else if (st.phone === 'call') {
        // He lifts it. Nothing; then breathing; then her.
        const was = st.phoneT - dt, hit = (s) => was < s && st.phoneT >= s;
        if (hit(1.0)) audio.lineBreath(2.6);
        if (hit(3.4)) { subs.say('???', "...hello? ...please don't hang up."); subs.say('???', '...I can see your lorry from here.'); }
        if (hit(12.5)) {
          // The line goes dead, and so does the station.
          st.phone = 'dead'; st.power = 0;
          handset.position.set(KF + 0.4, PHONE.y - 0.5, PHONE.z - 0.12); handset.rotation.set(0, 0, 0.1);   // left hanging on its cord
          audio.lineDead();
          audio.heartbeat(5, 0.85, 0.6);
          g.dread = 1;
          st.watcherT = 0;
        }
      } else if (st.phone === 'dead' && !st.watched) {
        // Walking back in the dark: if his torch crosses the kiosk window, she is behind the
        // glass. Once. Then she is not.
        st.watcherT += dt;
        const far = Math.hypot(lx - WATCH.x, lz - WATCH.z);
        if (!watcher.visible && st.watcherT > 1.2 && far > 5) watcher.visible = true;
        if (watcher.visible) {
          if (c.sees(WATCH, 0.93) && c.foot.torchOn) st.seenT = (st.seenT || 0) + dt;
          if ((st.seenT || 0) > 0.9 || far < 3.2 || lx > -10.5) {
            watcher.visible = false; st.watched = true;
            if (st.seenT > 0.9) { audio.vanish(); g.dread = 1; }
          }
        }
      }
    },

    // What Marge says when the scan comes in, if anything out of the ordinary happened.
    doneLine() {
      return st.answered ? "A phone? Hon, that station's had no line since the day it shut. ...Just come on home, okay?" : null;
    },
  };
}

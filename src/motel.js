// Night 2, first drop: the Route 9 Motel. One storey, six rooms in a row under a covered
// walkway, an office at the near end with its reception window still lit, a pole sign that
// cannot quite stay on. The parcel is for room seven. There are six rooms. Past six, at the
// dark end of the row, there is one more door anyway: no number, light under it.
//
// Local frame as for every place (see places.js): the road runs along z at x = 0 and he drives
// towards -z. The front wall is at x = FRONT, facing the road; the office is at the +z end (the
// end he reaches first), the doors run 1 to 6 towards -z, and the seventh is beyond them.
//
// The puzzle: the hatch in the seventh door is held shut by a DOOR RELEASE button inside the
// reception window, thirty metres away. Alone, a press holds it open for 45 seconds. With two
// players it is a panel of six switches: the order is blinked on the door lamps, out on the row.
//
// What happens: the row is dark on the way out. After the scan, room 4's door (shut when he
// passed it) stands ajar on a television's light. Once he is past it the door lamps come on one
// after another from room 7's end, towards him, each with a relay's clack. When they reach him
// every light in the place goes out at once, and she is standing under the last one that lit.
import * as THREE from 'three';
import { ROAD_HALF } from './road.js';
import { Batch } from './batch.js';
import { seeded, texture, ribbon, smooth, kit, haloTexture, glowSprite, borrowLight, standingFigure } from './placekit.js';

const FRONT = -16;          // local x of the front wall
const DEEP = 6;             // how far back the building goes
const WALK = 2.6;           // the covered walkway in front of it
const ROOF = 3.0;           // underside of the roof
const DOOR = (n) => 1 - 4 * (n - 1);   // local z of door n: 1, -3, -7, -11, -15, -19 and, for 7, -23
const OFFICE = { z0: 3.4, z1: 11.4 };
const END = -25.6;          // the far end of the building
const HOLD = 45;            // seconds the release stays open after one press (alone)

export function buildMotel(place) {
  const local = new THREE.Group();
  const { colliders, mat, box, solid, picture } = kit(local);
  const rnd = seeded(709);
  const b = new Batch();
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const halo = haloTexture();

  // ---- The car park: gravel, with what is left of the bay lines ----
  const gravelTex = texture(64, 64, (g) => {
    g.fillStyle = '#4c4a42'; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 900; i++) { const v = 52 + rnd() * 62; g.fillStyle = `rgb(${v},${v - 2},${v - 10})`; g.fillRect(rnd() * 64, rnd() * 64, 1 + rnd() * 2, 1 + rnd()); }
    for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(12,12,14,0.45)'; g.beginPath(); g.ellipse(rnd() * 64, rnd() * 64, 3 + rnd() * 7, 2 + rnd() * 4, rnd() * 3, 0, 6.3); g.fill(); }
    for (let i = 0; i < 18; i++) { g.fillStyle = 'rgba(44,60,32,0.7)'; g.fillRect(rnd() * 64, rnd() * 64, 1 + rnd() * 3, 1 + rnd() * 2); }
  });
  gravelTex.wrapS = gravelTex.wrapT = THREE.RepeatWrapping;
  const { verge } = place, { s0, s1 } = place.zone;
  const depth = (s) => -ROAD_HALF - 20.5 * smooth(s, verge.s0 + 26, s0 - 4) * (1 - smooth(s, s1 + 2, verge.s1 - 4));
  place.group.add(new THREE.Mesh(ribbon(verge.s0 + 26, verge.s1 - 4, depth, -ROAD_HALF + 0.3, -0.012, 2), mat(0x9c988a, { map: gravelTex, roughness: 1 })));

  const wallCol = mat(0x8f8a76), trim = mat(0x3f5a56, { roughness: 0.7 }), trimDark = mat(0x26302e);
  const concrete = mat(0x77756b), concreteDark = mat(0x4c4b45), steel = mat(0x777c80, { roughness: 0.5, metalness: 0.3 });
  const white = mat(0xb9b5a6), black = mat(0x07080a, { roughness: 0.5 }), rust = mat(0x6a3a22), rustDark = mat(0x3a2418);
  const wood = mat(0x4f3a28, { roughness: 0.8 }), paint = mat(0x8c8a7c);

  // ---- The building ----
  const wallTex = texture(64, 48, (g, w, h) => {
    g.fillStyle = '#928c78'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 8) for (let x = (y / 8) % 2 ? 0 : 8; x < w; x += 16) { g.fillStyle = 'rgba(40,38,30,0.28)'; g.fillRect(x, y, 1, 8); }   // painted block
    for (let y = 0; y < h; y += 8) { g.fillStyle = 'rgba(40,38,30,0.28)'; g.fillRect(0, y, w, 1); }
    for (let i = 0; i < 240; i++) { const v = 118 + rnd() * 46; g.fillStyle = `rgba(${v},${v - 5},${v - 24},0.4)`; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 6, 1 + rnd() * 2); }
    g.fillStyle = '#3f5a56'; g.fillRect(0, 30, w, 4);                                                    // a band of the motel's green at the waist
    for (let i = 0; i < 22; i++) { g.fillStyle = 'rgba(30,30,22,0.4)'; g.fillRect(rnd() * w, 0, 1 + rnd() * 3, 8 + rnd() * 40); }   // rain down the paint
    g.fillStyle = 'rgba(24,30,20,0.5)'; g.fillRect(0, 42, w, 6);
  });
  wallTex.wrapS = THREE.RepeatWrapping; wallTex.repeat.set(7, 1);
  const roomsLen = OFFICE.z0 - END, roomsMid = (OFFICE.z0 + END) / 2;
  box(DEEP, ROOF, roomsLen, mat(0xb8b4a6, { map: wallTex }), FRONT - DEEP / 2, ROOF / 2, roomsMid);
  // The office: the same block, but its front is a shell with the reception window cut in it.
  const OW = { z0: 5.0, z1: 8.4, y0: 1.0, y1: 2.25 };            // the reception window (open: a hatch)
  const offLen = OFFICE.z1 - OFFICE.z0, offMid = (OFFICE.z0 + OFFICE.z1) / 2, IN = 2.4;   // IN: how deep the room behind the window is
  b.box(DEEP - IN, ROOF, offLen, wallCol, FRONT - IN - (DEEP - IN) / 2, ROOF / 2, offMid);
  b.box(0.2, OW.y0, offLen, wallCol, FRONT - 0.1, OW.y0 / 2, offMid);
  b.box(0.2, ROOF - OW.y1, offLen, wallCol, FRONT - 0.1, (ROOF + OW.y1) / 2, offMid);
  b.box(0.2, OW.y1 - OW.y0, OW.z0 - OFFICE.z0, wallCol, FRONT - 0.1, (OW.y0 + OW.y1) / 2, (OW.z0 + OFFICE.z0) / 2);
  b.box(0.2, OW.y1 - OW.y0, OFFICE.z1 - OW.z1, wallCol, FRONT - 0.1, (OW.y0 + OW.y1) / 2, (OW.z1 + OFFICE.z1) / 2);
  b.box(0.22, 0.3, offLen + 0.02, trim, FRONT - 0.1, 0.92, offMid);                                     // the green band, carried across
  for (const z of [OFFICE.z0 + 0.1, OFFICE.z1 - 0.1]) b.box(IN, ROOF, 0.2, paint, FRONT - IN / 2, ROOF / 2, z);   // the room's side walls
  b.box(IN, 0.1, offLen, concreteDark, FRONT - IN / 2, 0.05, offMid);
  b.box(IN, 0.1, offLen, paint, FRONT - IN / 2, ROOF - 0.05, offMid);
  for (const s of [-1, 1]) { b.box(0.26, 0.08, OW.z1 - OW.z0 + 0.2, trimDark, FRONT - 0.1, (OW.y0 + OW.y1) / 2 + s * ((OW.y1 - OW.y0) / 2 + 0.03), (OW.z0 + OW.z1) / 2); b.box(0.26, OW.y1 - OW.y0, 0.08, trimDark, FRONT - 0.1, (OW.y0 + OW.y1) / 2, (OW.z0 + OW.z1) / 2 + s * ((OW.z1 - OW.z0) / 2 + 0.03)); }
  // What can be seen through it: the back wall, the key board, a clock that has stopped.
  const backTex = texture(96, 36, (g, w, h) => {
    g.fillStyle = '#b9a67c'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 6) { g.fillStyle = 'rgba(96,78,48,0.35)'; g.fillRect(x, 0, 1, h); }      // wood panelling
    g.fillStyle = 'rgba(60,46,28,0.5)'; g.fillRect(0, 26, w, 10);
    g.fillStyle = '#3a2a1c'; g.fillRect(34, 5, 44, 17);                                                 // the key board
    for (let i = 0; i < 7; i++) {
      const x = 37 + i * 6;
      g.fillStyle = '#d8c88c'; g.fillRect(x, 8, 1, 1);
      if (i < 6) { g.fillStyle = '#c9b25e'; g.fillRect(x, 9, 1, 4); g.fillStyle = '#7d2a22'; g.fillRect(x - 1, 13, 3, 5); }   // six keys on their fobs; the seventh hook is bare
    }
    g.fillStyle = '#e4dcc4'; g.beginPath(); g.arc(18, 12, 7, 0, 6.3); g.fill();                         // the clock
    g.strokeStyle = '#1a1612'; g.lineWidth = 1; g.beginPath(); g.arc(18, 12, 7, 0, 6.3); g.stroke();
    g.beginPath(); g.moveTo(18, 12); g.lineTo(21, 14); g.moveTo(18, 12); g.lineTo(13, 10); g.stroke();   // 2:47, more or less
    g.fillStyle = '#d8d2bc'; g.fillRect(84, 6, 9, 13); g.fillStyle = '#7d2a22'; g.fillRect(84, 6, 9, 3);   // a calendar, years out
  });
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(offLen - 0.4, ROOF - 0.1), new THREE.MeshStandardMaterial({ map: backTex, emissiveMap: backTex, emissive: 0x5a5244, roughness: 0.9, fog: false }));
  backWall.position.set(FRONT - IN + 0.01, ROOF / 2, offMid); backWall.rotation.y = Math.PI / 2;
  local.add(backWall);
  // The counter, half in and half out of the window.
  b.box(1.15, 0.07, OW.z1 - OW.z0, wood, FRONT - 0.42, OW.y0 + 0.01, (OW.z0 + OW.z1) / 2);
  b.box(0.9, OW.y0, OW.z1 - OW.z0, mat(0x5a4a34), FRONT - 0.6, OW.y0 / 2, (OW.z0 + OW.z1) / 2);
  // On it: the door release, and the register.
  const BUTTON = V(FRONT - 0.3, 1.14, 7.55), REGISTER = V(FRONT - 0.28, 1.06, 5.75);
  b.box(0.34, 0.12, 0.34, mat(0x9a8420, { roughness: 0.6 }), BUTTON.x, OW.y0 + 0.1, BUTTON.z);
  const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.115, 0.09, 10), new THREE.MeshStandardMaterial({ color: 0xa02418, roughness: 0.4, emissive: 0x300806 }));
  dome.position.set(BUTTON.x, OW.y0 + 0.2, BUTTON.z);
  local.add(dome);
  const placardTex = texture(56, 30, (g, w, h) => {
    g.fillStyle = '#d8d2bc'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#7d2a22'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2);
    g.fillStyle = '#1a1612'; g.textAlign = 'center'; g.font = 'bold 11px monospace';
    g.fillText('DOOR', w / 2, 12); g.fillText('RELEASE', w / 2, 24);
  });
  picture(0.66, 0.36, placardTex, FRONT - 0.62, OW.y0 + 0.26, BUTTON.z, Math.PI / 2, 0x4a4a4a);
  b.box(0.04, 0.4, 0.7, wood, FRONT - 0.645, OW.y0 + 0.24, BUTTON.z);
  const bookTex = texture(32, 24, (g, w, h) => {
    g.fillStyle = '#d6cfb6'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#6a5a44'; g.fillRect(15, 0, 2, h);
    for (let y = 3; y < h - 2; y += 3) { g.fillStyle = y > 16 ? 'rgba(30,30,60,0.2)' : 'rgba(30,30,60,0.55)'; g.fillRect(2, y, 11, 1); if (y < 9) g.fillRect(19, y, 11, 1); }
  });
  b.box(0.42, 0.05, 0.6, mat(0x3a2a22), REGISTER.x, OW.y0 + 0.07, REGISTER.z);
  const book = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.38), new THREE.MeshStandardMaterial({ map: bookTex, emissiveMap: bookTex, emissive: 0x303030, roughness: 0.9 }));
  book.rotation.set(-Math.PI / 2, 0, Math.PI / 2); book.position.set(REGISTER.x, OW.y0 + 0.1, REGISTER.z);
  local.add(book);
  b.cyl(0.07, 0.09, 0.06, steel, FRONT - 0.3, OW.y0 + 0.08, 6.65, 'y', 8);                              // a desk bell
  b.cyl(0.02, 0.02, 0.04, steel, FRONT - 0.3, OW.y0 + 0.13, 6.65, 'y', 5);
  // OFFICE, in a lit box over the window; the office door beside it, shut for the night.
  const officeTex = texture(64, 14, (g, w, h) => {
    g.fillStyle = '#e8dcae'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1c1a16'; g.textAlign = 'center'; g.font = 'bold 12px monospace'; g.fillText('OFFICE', w / 2, 11);
  });
  const officeSign = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.42), new THREE.MeshBasicMaterial({ map: officeTex, fog: false }));
  officeSign.position.set(FRONT + 0.075, 2.62, (OW.z0 + OW.z1) / 2); officeSign.rotation.y = Math.PI / 2;
  local.add(officeSign);
  b.box(0.14, 0.5, 2.0, trimDark, FRONT + 0.0, 2.62, (OW.z0 + OW.z1) / 2);
  const officeDoorTex = texture(24, 52, (g, w, h) => {
    g.fillStyle = '#26302e'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#07090b'; g.fillRect(3, 3, w - 6, 30);                                               // glass, dark
    g.fillStyle = '#d8d2bc'; g.fillRect(6, 12, 12, 8); g.fillStyle = '#7d2a22'; g.font = 'bold 5px monospace'; g.textAlign = 'center'; g.fillText('SHUT', w / 2, 18);
    g.fillStyle = '#8a8474'; g.fillRect(18, 36, 3, 2);
  });
  picture(0.95, 2.05, officeDoorTex, FRONT + 0.012, 1.06, 10.2, Math.PI / 2, 0x161616);

  // ---- The roof, out over the walkway on posts ----
  const roofMid = (END - 0.4 + OFFICE.z1 + 0.4) / 2, roofLen = OFFICE.z1 - END + 0.8;
  box(DEEP + WALK + 0.7, 0.26, roofLen, mat(0x45443e), FRONT - DEEP / 2 + WALK / 2 + 0.05, ROOF + 0.13, roofMid);
  b.box(0.08, 0.34, roofLen, trim, FRONT + WALK + 0.42, ROOF + 0.13, roofMid);                          // the fascia
  b.box(0.06, 0.05, roofLen, white, FRONT + WALK + 0.47, ROOF + 0.06, roofMid);
  b.box(WALK + 0.3, 0.04, roofLen - 0.2, mat(0x8a887c), FRONT + WALK / 2 + 0.1, ROOF - 0.02, roofMid);   // the soffit, stained
  const POSTX = FRONT + WALK;
  const posts = [OFFICE.z1 - 0.1, 7.4, END + 0.3];
  for (let n = 1; n <= 7; n++) posts.push(DOOR(n) + 2);
  for (const z of posts) {
    b.box(0.14, ROOF, 0.14, white, POSTX, ROOF / 2, z);
    b.box(0.2, 0.22, 0.2, concreteDark, POSTX, 0.11, z);
    solid(POSTX - 0.1, POSTX + 0.1, z - 0.1, z + 0.1);
  }
  for (let i = 0; i < 12; i++) b.box(0.03, 0.12 + rnd() * 0.4, 0.05 + rnd() * 0.12, rust, FRONT + WALK + 0.47, ROOF + 0.02 - rnd() * 0.1, END + rnd() * roofLen);   // rust tears on the fascia
  // The walkway: a concrete strip, a step's width proud of the gravel.
  const slabTex = texture(32, 64, (g, w, h) => {
    g.fillStyle = '#67665e'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { const v = 84 + rnd() * 40; g.fillStyle = `rgba(${v},${v},${v - 6},0.5)`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 2); }
    g.fillStyle = '#22221e'; g.fillRect(0, 0, w, 1); g.fillRect(0, 32, w, 1);
    g.strokeStyle = 'rgba(14,14,12,0.8)'; g.beginPath(); g.moveTo(4, 8); g.lineTo(12, 20); g.lineTo(9, 30); g.moveTo(22, 40); g.lineTo(27, 52); g.stroke();
  });
  slabTex.wrapS = slabTex.wrapT = THREE.RepeatWrapping; slabTex.repeat.set(1, roofLen / 4);
  const slab = new THREE.Mesh(new THREE.PlaneGeometry(WALK + 0.25, roofLen), mat(0xa6a498, { map: slabTex, roughness: 0.85 }));
  slab.rotation.x = -Math.PI / 2; slab.position.set(FRONT + (WALK + 0.25) / 2, 0.06, roofMid);
  local.add(slab);
  b.box(0.1, 0.07, roofLen, concreteDark, FRONT + WALK + 0.26, 0.03, roofMid);

  // ---- The doors ----
  const NUMY = 1.66;
  const doorTex = (n) => texture(40, 88, (g, w, h) => {
    g.fillStyle = '#5c2a24'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#4a201c'; for (const [y0, y1] of [[6, 40], [46, 82]]) { g.fillRect(5, y0, w - 10, 1); g.fillRect(5, y1, w - 10, 1); g.fillRect(5, y0, 1, y1 - y0); g.fillRect(w - 6, y0, 1, y1 - y0); }
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${30 + rnd() * 30},${12 + rnd() * 14},${10 + rnd() * 10},0.4)`; g.fillRect(rnd() * w, rnd() * h, 1, 2 + rnd() * 8); }
    g.fillStyle = '#b8a45c'; g.fillRect(31, 46, 4, 3); g.fillRect(32, 49, 2, 3);                        // the handle
    if (n) {
      g.fillStyle = '#e2dcc6'; g.fillRect(10, 8, 20, 20);                                               // the number plate
      g.fillStyle = '#14120e'; g.font = 'bold 21px monospace'; g.textAlign = 'center'; g.fillText(String(n), w / 2 + 0.5, 25.5);
    } else {
      g.fillStyle = '#8a4a40'; g.fillRect(10, 8, 20, 20);                                               // room 7: the paler patch where a plate was
      g.fillStyle = '#2a1210'; g.fillRect(12, 10, 1, 1); g.fillRect(27, 10, 1, 1); g.fillRect(12, 25, 1, 1);   // three empty screw holes
      g.fillStyle = '#1a1a1c'; g.fillRect(8, 49, 24, 16);                                               // the hatch's frame (the flap itself is a separate piece)
    }
  });
  const DW = 0.95, DH = 2.05;
  for (let n = 1; n <= 7; n++) {
    const z = DOOR(n);
    b.box(0.1, DH + 0.14, DW + 0.16, trimDark, FRONT + 0.0, DH / 2 + 0.05, z);                          // the frame
    b.box(0.3, 0.05, DW + 0.3, concreteDark, FRONT + 0.14, 0.085, z);                                   // the step
    if (n === 4) continue;                                                                              // (room 4's door is a leaf on a hinge: below)
    picture(DW, DH, doorTex(n < 7 ? n : 0), FRONT + 0.056, DH / 2 + 0.07, z, Math.PI / 2, n < 7 ? 0x1c1c1c : 0x141414);
  }
  // Room 4's door can stand ajar. It opens outwards a hand's breadth and more; behind it there
  // is only a television's light, with nothing tuned in.
  const D4 = DOOR(4);
  const staticTex = texture(32, 64, (g, w, h) => {
    g.fillStyle = '#0c1014'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) { const v = 60 + rnd() * 195; g.fillStyle = `rgb(${v * 0.82},${v * 0.92},${v})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1); }
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, 'rgba(0,0,0,0.75)'); grd.addColorStop(0.45, 'rgba(0,0,0,0.1)'); grd.addColorStop(1, 'rgba(0,0,0,0.55)');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);                                                          // brightest at the height of a set on a dresser
  });
  staticTex.wrapS = staticTex.wrapT = THREE.RepeatWrapping;
  const tvMat = new THREE.MeshBasicMaterial({ map: staticTex, color: 0x000000 });
  const tvPane = new THREE.Mesh(new THREE.PlaneGeometry(DW, DH), tvMat);
  tvPane.position.set(FRONT + 0.052, DH / 2 + 0.07, D4); tvPane.rotation.y = Math.PI / 2;
  local.add(tvPane);
  const leaf4 = new THREE.Group();                                   // hinged on its +z edge, so the gap faces a man walking back from room 7
  leaf4.position.set(FRONT + 0.075, 0, D4 + DW / 2);
  const leafMat = new THREE.MeshStandardMaterial({ map: doorTex(4), roughness: 0.9, emissive: 0x1c1c1c });
  leafMat.emissiveMap = leafMat.map;
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.045, DH, DW), leafMat);
  leaf.position.set(0, DH / 2 + 0.07, -DW / 2);
  leaf4.add(leaf);
  local.add(leaf4);
  const leafSolid = { x0: FRONT, x1: FRONT + 0.6, z0: D4 - 0.2, z1: D4 + DW / 2 + 0.05, off: true };
  colliders.push(leafSolid);
  const tv = borrowLight(0x9ac4ff, 0, 9, 1.4);
  tv.position.set(FRONT + 0.7, 1.25, D4 - 0.15);
  local.add(tv);
  const tvGlow = glowSprite(halo, 0x9ac4ff, 0, FRONT + 0.25, 1.2, D4 - 0.2, 2.2, 2.6, true);
  local.add(tvGlow);

  // Room 7. No number: a paler square where one was, and the brass seven itself hanging head
  // down from its last screw. A parcel hatch low in the door; light under it.
  const D7 = DOOR(7);
  const sevenTex = texture(20, 20, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#d8bc5a'; g.font = 'bold 22px monospace'; g.textAlign = 'center'; g.fillText('7', w / 2 + 0.5, 18);
  });
  const seven = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.44), new THREE.MeshStandardMaterial({ map: sevenTex, emissiveMap: sevenTex, emissive: 0x4a4028, alphaTest: 0.5, roughness: 0.5, metalness: 0.3 }));
  seven.position.set(FRONT + 0.075, NUMY - 0.36, D7 + 0.1); seven.rotation.set(0, Math.PI / 2, 0); seven.rotateZ(Math.PI + 0.3);
  local.add(seven);
  const slotAt = V(FRONT + 0.06, 0.92, D7);
  const flapHinge = new THREE.Group();
  flapHinge.position.set(FRONT + 0.085, slotAt.y + 0.17, D7);
  const flap = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.32, 0.52), new THREE.MeshStandardMaterial({ color: 0x8a8e90, roughness: 0.45, metalness: 0.4, emissive: 0x101112 }));
  flap.position.y = -0.16;
  flapHinge.add(flap);
  local.add(flapHinge);
  b.box(0.03, 0.035, 0.56, steel, FRONT + 0.09, slotAt.y + 0.19, D7);
  const ledMat = new THREE.MeshBasicMaterial({ color: 0xff2a18 });
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.06, 0.06), ledMat);
  led.position.set(FRONT + 0.09, slotAt.y + 0.3, D7 + 0.2);
  local.add(led);
  const ledGlow = glowSprite(halo, 0xff2a18, 0.8, FRONT + 0.13, slotAt.y + 0.3, D7 + 0.2, 0.42, 0.42, true);
  local.add(ledGlow);
  // The light under the door: a strip of it, and what it throws across the walkway.
  const underMat = new THREE.MeshBasicMaterial({ color: 0xffdca0 });
  const under = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.035, DW - 0.06), underMat);
  under.position.set(FRONT + 0.07, 0.115, D7);
  local.add(under);
  const spillMat = new THREE.MeshBasicMaterial({ map: halo, color: 0xffc878, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.7), spillMat);
  spill.rotation.x = -Math.PI / 2; spill.position.set(FRONT + 0.6, 0.075, D7);
  local.add(spill);

  // ---- Windows (curtains drawn), and a lamp over every door ----
  const curtainTex = texture(36, 28, (g, w, h) => {
    g.fillStyle = '#c8b68a'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 3) { g.fillStyle = `rgba(70,56,34,${0.25 + rnd() * 0.4})`; g.fillRect(x, 0, 1, h); }   // folds
    g.fillStyle = 'rgba(30,24,16,0.85)'; g.fillRect(17, 0, 2, h);                                       // where they meet
    g.fillStyle = '#2a302e'; g.fillRect(0, 0, w, 2); g.fillRect(0, h - 2, w, 2); g.fillRect(0, 0, 2, h); g.fillRect(w - 2, 0, 2, h); g.fillRect(17, 0, 1, 2);   // the frame
  });
  const lamps = [];                                                  // index n - 1
  const pools = new Batch();
  for (let n = 1; n <= 7; n++) {
    const z = DOOR(n), L = { n, z };
    if (n < 7) {
      const wm = new THREE.MeshStandardMaterial({ map: curtainTex, emissiveMap: curtainTex, emissive: 0x0b0b0b, roughness: 0.8 });
      const win = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.2), wm);
      win.position.set(FRONT + 0.012, 1.62, z - 1.6); win.rotation.y = Math.PI / 2;
      local.add(win);
      b.box(0.14, 0.06, 1.7, concrete, FRONT + 0.05, 0.99, z - 1.6);                                    // sill
      L.win = wm;
    }
    b.box(0.16, 0.16, 0.34, trimDark, FRONT + 0.08, 2.5, z);                                            // the fitting
    L.bulb = new THREE.MeshBasicMaterial({ color: 0x24241f });
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.13, 0.26), L.bulb);
    bulb.position.set(FRONT + 0.2, 2.47, z);
    local.add(bulb);
    L.glow = glowSprite(halo, 0xffd9a0, 0, FRONT + 0.3, 2.45, z, 2.6, 2.6);
    local.add(L.glow);
    // Its light on the wall and the walkway, faked: two soft additive patches (no real light per lamp).
    L.pool = new THREE.MeshBasicMaterial({ map: halo, color: 0xffc070, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    pools.add(new THREE.PlaneGeometry(3.6, 3.4).rotateY(Math.PI / 2), L.pool, FRONT + 0.1, 1.55, z);
    pools.add(new THREE.PlaneGeometry(WALK + 0.6, 3.8).rotateX(-Math.PI / 2), L.pool, FRONT + WALK / 2, 0.08, z);
    L.on = 0;
    lamps.push(L);
  }
  // (the halo texture is shared by many materials here: it is disposed once, by any of them)
  for (const m of pools.build(local)) m.renderOrder = 2;
  const front = borrowLight(0xffd9a0, 0, 13, 1.5);                   // the one real light of the wave: it rides at its head
  front.position.set(FRONT + 1.1, 2.3, D7);
  local.add(front);

  // ---- The office's own light ----
  const office = borrowLight(0xffe2b0, 0, 12, 1.5);
  office.position.set(FRONT - 0.9, 2.45, (OW.z0 + OW.z1) / 2);
  local.add(office);
  const officeGlow = glowSprite(halo, 0xffdca0, 0.3, FRONT - 0.2, 1.7, (OW.z0 + OW.z1) / 2, 6, 3.4);
  local.add(officeGlow);

  // ---- The sign: MOTEL on a tall pole, VACANCY under it with the NO long dead ----
  const SIGN = { x: -14.4, z: 16.5, h: 7.6 };
  const motelTex = texture(96, 34, (g, w, h) => {
    g.fillStyle = '#16100e'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#ff9a80'; g.lineWidth = 2; g.strokeRect(2, 2, w - 4, h - 4);
    g.fillStyle = '#ffd0b8'; g.textAlign = 'center'; g.font = 'bold 26px monospace'; g.fillText('MOTEL', w / 2, 26);
  });
  const vacTex = texture(96, 20, (g, w, h) => {
    g.fillStyle = '#100e0e'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffe8c0'; g.textAlign = 'left'; g.font = 'bold 15px monospace'; g.fillText('VACANCY', 29, 15);
  });
  const noTex = texture(24, 20, (g, w, h) => {
    g.fillStyle = '#100e0e'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffe8c0'; g.textAlign = 'left'; g.font = 'bold 15px monospace'; g.fillText('NO', 5, 15);
  });
  const motelMat = new THREE.MeshBasicMaterial({ map: motelTex, fog: false });
  const vacMat = new THREE.MeshBasicMaterial({ map: vacTex, fog: false });
  const noMat = new THREE.MeshBasicMaterial({ map: noTex, fog: false, color: 0x2a2a2a });
  const sb = new Batch();
  for (const side of [1, -1]) {
    const ry = side > 0 ? 0 : Math.PI, flip = side;                  // (so that NO stays left of VACANCY on both faces)
    sb.add(new THREE.PlaneGeometry(4.2, 1.5).rotateY(ry), motelMat, SIGN.x, SIGN.h - 0.75, SIGN.z + side * 0.16);
    sb.add(new THREE.PlaneGeometry(3.4, 0.72).rotateY(ry), vacMat, SIGN.x, SIGN.h - 1.98, SIGN.z + side * 0.16);
    sb.add(new THREE.PlaneGeometry(0.85, 0.72).rotateY(ry), noMat, SIGN.x - flip * 1.27, SIGN.h - 1.98, SIGN.z + side * 0.165);
  }
  sb.build(local);
  b.box(4.4, 1.7, 0.3, trimDark, SIGN.x, SIGN.h - 0.75, SIGN.z);
  b.box(3.6, 0.86, 0.3, trimDark, SIGN.x, SIGN.h - 1.98, SIGN.z);
  box(0.3, SIGN.h - 2.4, 0.3, mat(0x5a5a54, { roughness: 0.6, metalness: 0.2 }), SIGN.x, (SIGN.h - 2.4) / 2, SIGN.z, true);
  b.box(0.7, 0.3, 0.7, concreteDark, SIGN.x, 0.15, SIGN.z);
  const signGlow = glowSprite(halo, 0xff8a6a, 0.5, SIGN.x, SIGN.h - 1.2, SIGN.z, 11, 6.5);
  local.add(signGlow);
  const signLight = borrowLight(0xff9a7a, 0, 24, 1.4);
  signLight.position.set(SIGN.x + 0.4, SIGN.h - 2.9, SIGN.z + 1.2);
  local.add(signLight);

  // ---- What else is here ----
  // The ice machine, between the office and room 1.
  const ICE = { x: FRONT + 0.45, z: 2.5 };
  b.box(0.84, 1.75, 0.92, white, ICE.x, 0.94, ICE.z);
  b.box(0.86, 0.2, 0.94, concreteDark, ICE.x, 0.16, ICE.z);
  b.box(0.04, 0.6, 0.7, steel, ICE.x + 0.43, 0.75, ICE.z);                                              // the bin door
  b.box(0.05, 0.05, 0.3, black, ICE.x + 0.46, 0.98, ICE.z);
  const iceTex = texture(32, 16, (g, w, h) => {
    g.fillStyle = '#1c3a5c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e8f2ff'; g.font = 'bold 15px monospace'; g.textAlign = 'center'; g.fillText('ICE', w / 2, 13);
  });
  const iceFace = picture(0.8, 0.4, iceTex, ICE.x + 0.425, 1.5, ICE.z, Math.PI / 2, 0x6a6a6a);
  solid(FRONT, ICE.x + 0.44, ICE.z - 0.48, ICE.z + 0.48);
  // One car, in front of rooms 1 and 2. It has been here a long time: down on its rims, the
  // screen gone green.
  {
    const cx = FRONT + WALK + 1.25, cz = -1.2, body = mat(0x5a5648, { roughness: 0.6, metalness: 0.2 });
    b.box(1.7, 0.55, 4.1, body, cx, 0.5, cz);
    b.box(1.5, 0.5, 2.1, body, cx, 1.02, cz + 0.3);
    b.box(1.52, 0.36, 1.8, black, cx, 1.03, cz + 0.3);
    for (const [dx, dz] of [[-0.8, -1.3], [0.8, -1.3], [-0.8, 1.3], [0.8, 1.3]]) b.cyl(0.23, 0.23, 0.2, rustDark, cx + dx, 0.2, cz + dz, 'x', 8);
    for (let i = 0; i < 14; i++) b.box(0.02, 0.2 + rnd() * 0.3, 0.3 + rnd() * 0.5, rust, cx + (rnd() < 0.5 ? 0.86 : -0.86), 0.48 + rnd() * 0.2, cz + (rnd() - 0.5) * 3.8);
    b.box(0.5, 0.02, 0.9, mat(0x34442c), cx + 0.2, 0.79, cz - 1.5);                                     // moss on the bonnet
    solid(cx - 0.9, cx + 0.9, cz - 2.1, cz + 2.1);
  }
  // A chair outside room 3; a bin by the office door; bay lines; weeds along the kerb; puddles.
  {
    const cx = FRONT + 0.5, cz = DOOR(3) + 1.1, pl = mat(0x8a8672);
    b.box(0.44, 0.04, 0.44, pl, cx, 0.5, cz); b.box(0.04, 0.5, 0.44, pl, cx - 0.2, 0.76, cz);
    for (const [dx, dz] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) b.box(0.035, 0.44, 0.035, steel, cx + dx, 0.28, cz + dz);
    solid(FRONT, cx + 0.25, cz - 0.25, cz + 0.25);
  }
  b.cyl(0.24, 0.2, 0.7, trimDark, FRONT + 0.35, 0.41, OFFICE.z1 - 0.5, 'y', 8);
  solid(FRONT, FRONT + 0.6, OFFICE.z1 - 0.75, OFFICE.z1 - 0.25);
  const line = mat(0x8e8c80);
  for (let z = END + 1.5; z < OFFICE.z1; z += 3.1) if (rnd() > 0.25) b.box(1.6 + rnd() * 1.6, 0.012, 0.11, line, FRONT + WALK + 1.4 + rnd() * 0.3, 0.002, z, [0, (rnd() - 0.5) * 0.03, 0]);
  const leafG = mat(0x2f4a2a, { roughness: 0.8 }), leafPale = mat(0x5a6a38, { roughness: 0.8 });
  for (let i = 0; i < 40; i++) {
    const x = FRONT + WALK + 0.38 + rnd() * 0.3, z = END - 1 + rnd() * (roofLen + 3);
    for (let j = 0; j < 3; j++) { const h = 0.2 + rnd() * 0.45, a = rnd() * 6.28; b.add(new THREE.ConeGeometry(0.04, h, 3).translate(0, h / 2, 0).rotateZ(0.15 + rnd() * 0.4).rotateY(a), j ? leafG : leafPale, x, 0, z); }
  }
  const puddle = mat(0x050708, { roughness: 0.06, metalness: 0.35 });
  for (let i = 0; i < 8; i++) b.cyl(0.3 + rnd() * 0.6, 0.3, 0.004, puddle, FRONT + WALK + 0.7 + rnd() * 0.5, -0.006, END + rnd() * roofLen, 'y', 8);   // under the roof's drip line
  for (const z of [END + 0.2, OFFICE.z1 + 0.2]) { b.cyl(0.05, 0.05, ROOF, steel, FRONT + 0.1, ROOF / 2, z, 'y', 6); }   // downpipes at the corners

  b.build(local);

  // ---- June ----
  const fig = standingFigure({ glow: 0x9a988e, scale: 1.25 });
  fig.position.set(FRONT + 1.3, 0.06, D7);
  local.add(fig);

  place.local.add(local);

  // ---- What happens here ----
  const st = {
    c: null, coop: false, stage: 'out', lx: 0, lz: 0, tickAt: -1, time: 0, lastT: null,
    power: 1,              // 0 once every light has gone
    relT: 0, mine: false,  // the release, when this player pressed it alone: seconds left
    press: 0, hatch: 0, beepT: 0,
    six: false,            // Ray has counted the doors
    ajar: 0, whispered: false, sawDoor: false, hissT: 0,
    wave: null,            // { n: the next lamp to light, t: seconds to it, lit: how many have }
    waved: false, said: false,
    blink: { i: -1, t: 1.5, on: -1 }, panelT: 0,   // two players: the sequence on the lamps, and the panel's lock-out
    june: null,            // { t, seen } while she is standing there
    after: -1, signBack: 0,   // seconds since she went; the sign coming back on
  };
  const debug = { st, DOOR, BUTTON, REGISTER, SIGN, FRONT, lamps, fig, forceCoop: null };
  const isOpen = () => !!place.sv.open;
  const newSeq = () => { let q = ''; while (q.length < 4) { const d = String(1 + Math.floor(Math.random() * 6)); if (d !== q[q.length - 1]) q += d; } return q === place.sv.seq ? newSeq() : q; };
  const dist = (p) => Math.hypot(p.x - st.lx, p.z - st.lz);
  const near = (p, vol, fall = 60) => vol / (1 + dist(p) ** 2 / fall);
  const pan = (p) => (st.c && st.c.d ? st.c.hear(p).pan * 0.8 : 0);
  const D4AT = V(FRONT + 0.3, 1.3, D4 - 0.25);
  const setLamp = (L, on) => {
    L.on = on;
    L.bulb.color.setHex(on ? 0xffe6b0 : 0x24241f);
    L.glow.material.opacity = on ? 0.95 : 0;
    L.pool.opacity = on ? 0.5 : 0;
    L.win?.emissive.setHex(on ? 0xb89858 : 0x0b0b0b);
  };
  // The relay behind the wall: heard everywhere, loudest at the lamp itself.
  const clack = (L, vol) => {
    const a = st.c?.audio; if (!a) return;
    a.lampClick(vol);
    a.burst({ freq: 900, type: 'bandpass', q: 2, dur: 0.07, vol: vol * 0.7, pan: pan(V(FRONT, 2, L.z)) });
    a.tone({ freq: 96, to: 52, dur: 0.16, vol: vol * 0.35 });
  };
  const blackout = (quiet = false) => {
    const w = st.wave; st.wave = null; st.waved = true; st.power = 0;
    for (const L of lamps) setLamp(L, 0);
    front.intensity = 0;
    if (quiet || !st.c) { st.after = 0; return; }
    const { audio, g, foot } = st.c;
    // She is under the last lamp that lit, facing him.
    const last = lamps[Math.min(6, w.n)];                            // (w.n is the lamp that did not light: the one before it is index n)
    fig.position.set(FRONT + 1.25, 0.06, last.z);
    fig.face(st.lx, st.lz);
    fig.show();
    st.june = { t: 0, seen: 0, at: V(fig.position.x, 1.45, fig.position.z) };
    audio.sting(pan(st.june.at));
    audio.lampClick(1);
    audio.tone({ freq: 60, to: 30, dur: 0.9, vol: 0.5 });
    foot.shake = 1;
    g.dread = 1;
  };

  return {
    colliders,
    slot: slotAt,
    slotStand: V(FRONT + 1.25, 0, D7),
    bounds: { x0: FRONT + 0.32, x1: 7.5, z0: -(place.def.half + 8), z1: place.def.half + 8 },
    // What hums: the office tube; and, while the release is live, the release (here and at the
    // door it holds). Both are kept up to date in update().
    buzzAt: BUTTON.clone(),
    buzz: 0.2,
    dropHint: 'Room 7, at the far end of the row.',
    targetLabel: 'Scan & leave it at the door',
    follow: false,
    ground: (x) => (x < FRONT + WALK + 0.3 ? 'concrete' : null),
    indoor: (x, z) => (x < FRONT + WALK + 0.2 && z > END - 0.4 && z < OFFICE.z1 + 0.4 ? 0.45 : 0),
    debug,

    // The puzzle: the hatch is shut unless the release is live.
    locked: () => (isOpen() ? null : 'The hatch is held shut'),
    onLocked(c) {
      c.audio.burst({ freq: 300, dur: 0.08, vol: 0.5 }); c.audio.burst({ freq: 2200, type: 'bandpass', q: 3, dur: 0.05, vol: 0.2, when: 0.09 });   // it rattles, and holds
      c.subs.hint(st.coop ? 'Held shut. The DOOR RELEASE panel is in the office. It wants the order the door lamps are blinking in: one of you watches the row, one works the panel.' : 'Held shut. There is a DOOR RELEASE in the office, at the other end of the row.', 6);
    },
    waypoint: () => (isOpen() ? slotAt : BUTTON),

    targets(d) {
      const list = [{
        local: REGISTER, reach: 1.7, label: 'Read the guest register',
        use: (c) => c.ui.read({
          title: 'ROUTE 9 MOTEL \u00b7 GUEST REGISTER',
          html: '<div style="font-size:0.82em;line-height:1.3">'
            + '<span style="opacity:0.5">14 Jun 87 \u00b7 R. Oakes \u00b7 Room 2 \u00b7 in 21:10 \u00b7 out 07:30\n'
            + '02 Aug 87 \u00b7 Mr &amp; Mrs Lyle \u00b7 Room 5 \u00b7 in 19:45 \u00b7 out 09:00\n'
            + '19 Nov 87 \u00b7 T. Brandt \u00b7 Room 1 \u00b7 in 23:20 \u00b7 out 06:15\n'
            + '06 Mar 88 \u00b7 D. Pruitt \u00b7 Room 6 \u00b7 in 22:05 \u00b7 out 08:10\n'
            + '27 Mar 88 \u00b7 S. Abel \u00b7 Room 3 \u00b7 in 20:30 \u00b7 out 07:00</span>\n'
            + '<span style="opacity:0.35">\u2014 \u2014 \u2014 \u2014 \u2014 \u2014 \u2014 \u2014 \u2014 \u2014 \u2014 \u2014 \u2014</span>\n'
            + '<b>J. Harrow \u00b7 Room 7 \u00b7 in 02:47 \u00b7 out \u2014</b></div>'
            + '<div style="font-size:0.7em;opacity:0.7;margin-top:8px">The last line is in fresh ink. The printed columns stop at Room 6.</div>',
        }),
      }];
      if (d.stage !== 'carrying') return list;
      if (st.coop) {
        // Two players: the release is a row of six unmarked switches, and it wants four of them in
        // an order. The order is blinked on the lamps over the doors, out on the row, where the
        // one at the panel cannot see it (sv.seq, set by the host; a mistake draws a new one).
        if (!place.sv.open) list.push({
          local: BUTTON, reach: 1.9, label: 'Work the release panel',
          use: (c) => {
            st.c = c;
            if (st.panelT > 0) { c.subs.hint('The panel is dead for a moment. Wait.', 3); return; }
            c.ui.keypad({
              title: 'DOOR RELEASE \u00b7 SIX SWITCHES', length: 4, hint: 'Four switches, 1 to 6, in the order the door lamps blink. Somebody on the row has to call it.',
              onEnter: (code) => {
                if (code === place.sv.seq) { place.set('open', true); c.subs.hint('The hatch at room 7 is released.', 5); return true; }
                place.set('miss', (place.sv.miss || 0) + 1); place.set('seq', newSeq());
                return false;
              },
            });
          },
        });
      } else {
        list.push({
          local: BUTTON, reach: 1.9, label: 'Press the door release',
          use: (c) => {
            st.c = c; st.mine = true; st.relT = HOLD; st.press = 0.3; st.beepT = 0;
            if (place.sv.open) { c.audio.lampClick(0.8); c.audio.tone({ freq: 100, dur: 0.35, vol: 0.12, type: 'square' }); }   // (already live: the clock starts again)
            place.set('open', true);
            c.subs.hint(`The hatch at room 7 is released for ${HOLD} seconds. Go.`, 6);
          },
        });
      }
      return list;
    },

    // A shared variable has changed (here, or for the other player).
    onShared(k, v, remote) {
      const a = st.c?.audio;
      if (k === 'seq') { st.blink = { i: -1, t: 2.5, on: -1 }; return; }
      if (k === 'miss' && v) {
        // Wrong: the panel drops out, and somebody knocks from inside one of the rooms.
        st.panelT = 4;
        const door = V(FRONT + 0.2, 1.3, DOOR(1 + (v * 2) % 6));
        if (a) { a.burst({ freq: 180, dur: 0.25, vol: near(BUTTON, 0.6, 60) }); for (let i = 0; i < 3; i++) a.bang(near(door, 0.9, 90) + 0.05, pan(door), 0.5 + i * 0.22); }
        if (st.stage === 'carrying') st.c?.subs.hint('Wrong. The lamps have started a new order.', 5);
        return;
      }
      if (k === 'open') {
        if (v) {
          if (a) { a.lampClick(near(BUTTON, 1, 120) + 0.15); a.tone({ freq: 100, to: 98, dur: 0.5, vol: near(BUTTON, 0.2, 80), type: 'square' }); a.burst({ freq: 3200, type: 'highpass', dur: 0.4, vol: near(BUTTON, 0.3, 80) }); }
        } else {
          // It clacks shut.
          if (a) { a.lampClick(near(slotAt, 0.9, 200) + 0.2); a.burst({ freq: 200, dur: 0.12, vol: near(slotAt, 0.8, 120) + 0.1 }); }
          if (st.stage === 'carrying' && k === 'open') st.c?.subs.hint('The release has clacked shut. Press it again, in the office.', 6);
        }
      } else if (k === 'ajar' && v) {
        st.ajar = 0.0001; leafSolid.off = false;
      } else if (k === 'wave' && v && !st.wave && !st.waved) {
        st.wave = { n: 6, t: 0.05, lit: 0 };                         // lamps[6] is room 7's
      }
    },

    update(t) {
      const dt = Math.min(0.1, Math.max(0, t - (st.lastT ?? t))); st.lastT = t; st.time = t;
      const p = st.power;
      // The release: alone, it runs down by itself.
      if (st.mine && place.sv.open) {
        st.relT -= dt;
        if (st.relT <= 0) { st.mine = false; place.set('open', false); }
        else if (st.relT < 10 && st.stage === 'carrying') {          // the last ten seconds tick
          st.beepT -= dt;
          if (st.beepT <= 0) { st.beepT = st.relT < 4 ? 0.5 : 1; st.c?.audio.tone({ freq: 1400, dur: 0.05, vol: 0.05, type: 'square' }); }
        }
      }
      const open = isOpen(), live = open && st.stage !== 'back', atDoor = live && dist(slotAt) < dist(BUTTON);
      place.buzzAt.copy(atDoor ? slotAt : BUTTON);
      place.buzz = live ? (atDoor ? 0.7 : 1) : 0.2 * p;
      st.press = Math.max(0, st.press - dt);
      dome.position.y = OW.y0 + 0.2 - (st.press > 0 ? 0.045 : 0);
      // Two players: the order, on the lamps. Each door's lamp in turn, then a long dark gap.
      st.panelT = Math.max(0, st.panelT - dt);
      const q = st.coop && !open && st.stage === 'carrying' && !st.wave && !st.waved ? place.sv.seq : null, bl = st.blink;
      if (q) {
        bl.t -= dt;
        if (bl.t <= 0) {
          if (bl.on >= 0) { setLamp(lamps[bl.on], 0); bl.on = -1; bl.t = bl.i >= 3 ? 3.2 : 0.45; if (bl.i >= 3) bl.i = -1; }
          else { bl.i++; bl.on = +q[bl.i] - 1; setLamp(lamps[bl.on], 1); bl.t = 0.75; if (dist(V(FRONT, 0, lamps[bl.on].z)) < 40) clack(lamps[bl.on], near(V(FRONT, 0, lamps[bl.on].z), 0.5, 60)); }
        }
      } else if (bl.on >= 0) { if (!st.wave && !st.waved) setLamp(lamps[bl.on], 0); bl.on = -1; bl.i = -1; bl.t = 1.5; }
      dome.material.emissive.setHex(open ? 0x7a1408 : 0x300806);
      st.hatch += ((open ? 1 : 0) - st.hatch) * (1 - Math.exp(-dt * (open ? 9 : 30)));
      flapHinge.rotation.z = st.hatch * 1.15;
      const ledOn = open ? 0x48ff70 : Math.sin(t * 5) > -0.6 ? 0xff2a18 : 0x400a06;
      ledMat.color.setHex(ledOn); ledGlow.material.color.setHex(ledOn);
      ledGlow.material.opacity = open ? 1 : Math.sin(t * 5) > -0.6 ? 0.8 : 0.1;
      // Light under room 7's door. Now and then something crosses it.
      const cross = Math.sin(t * 0.43 + 1) > 0.93 ? 0.35 : 1;
      const u = p * cross * (0.9 + 0.1 * Math.sin(t * 13));
      underMat.color.setRGB(1 * u, 0.86 * u, 0.62 * u);
      spillMat.opacity = 0.5 * u;
      // The office: a tube that hums but holds.
      const o = p * (0.92 + 0.08 * Math.sin(t * 31) * Math.sin(t * 7.3));
      office.intensity = 17 * o;
      officeGlow.material.opacity = 0.3 * o;
      officeSign.material.color.setScalar(o);
      backWall.material.emissive.setHex(0x5a5244).multiplyScalar(o);
      iceFace.material.emissive.setHex(0x6a6a6a).multiplyScalar(p * (Math.sin(t * 2.3) * Math.sin(t * 0.7) > 0.5 ? 0.4 : 1));
      // The sign: on, mostly. After the dark it comes back, and the NO with it.
      const stutter = Math.sin(t * 0.9 + 1) * Math.sin(t * 0.37) > 0.6 || Math.sin(t * 31) * Math.sin(t * 5.3) > 0.82;
      let k = stutter ? (Math.sin(t * 70) > 0 ? 0.2 : 0.9) : 0.86 + 0.14 * Math.sin(t * 9);
      if (st.after >= 0) {
        st.after += dt;
        if (st.after > 1.4) st.signBack = Math.min(1, st.signBack + dt * 0.5);
        k *= st.signBack * (st.signBack < 1 && Math.sin(t * 47) > 0.2 ? 0.3 : 1);
      } else k *= p;
      motelMat.color.setScalar(k); vacMat.color.setScalar(k);
      noMat.color.setScalar(st.after >= 0 ? k : 0.14 * p);
      signGlow.material.opacity = 0.5 * k;
      signLight.intensity = 46 * k;
      // Room 4: the door comes open (it is not seen to), and the television plays to nobody.
      if (st.ajar > 0) st.ajar = Math.min(1, st.ajar + dt * 2.5);
      leaf4.rotation.y = -0.62 * st.ajar;
      const fl = st.ajar > 0 ? p * (0.55 + 0.45 * Math.sin(t * 23) * Math.sin(t * 7.1) + (Math.sin(t * 61) > 0.7 ? 0.3 : 0)) : 0;
      tvMat.color.setRGB(0.75 * fl, 0.88 * fl, fl);
      staticTex.offset.set(Math.floor(t * 24) * 0.37 % 1, Math.floor(t * 24) * 0.61 % 1);
      tv.intensity = 9 * fl * st.ajar;
      tvGlow.material.opacity = 0.3 * fl * st.ajar;
      // The wave's own light keeps to its head.
      if (st.wave && st.wave.lit) front.intensity = 34 * (0.9 + 0.1 * Math.sin(t * 40));
      // If he has got into the cab in the middle of it, let it finish without him.
      const gone = st.tickAt >= 0 && t - st.tickAt > 1.2;
      if (st.wave && gone) blackout(true);
      // June: she stands until she has been looked at, or reached, or six seconds are up.
      fig.update(dt);
      if (st.june) {
        st.june.t += dt;
        const far = Math.hypot(st.lx - fig.position.x, st.lz - fig.position.z);
        if (st.june.t > 0.35 && !fig.flickering && (st.june.seen > 1 || far < 4 || st.june.t > 6 || gone)) {
          fig.vanish();
          if (st.june.seen > 0.3 && !gone) { st.c?.audio.vanish(); if (st.c) st.c.g.dread = 1; }
        }
        if (!fig.shown) { st.june = null; st.after = 0; }
      }
    },

    onDeliver(c) {
      st.c = c; st.stage = 'back';
      place.set('ajar', 1);                                          // room 4, behind him
      if (place.sv.open) { st.mine = false; place.set('open', false); }   // the hatch takes it, and shuts
    },

    tick(c) {
      const { dt, d, lx, lz, audio, g } = c;
      st.c = c; st.coop = debug.forceCoop ?? !!c.coop; st.stage = d.stage; st.lx = lx; st.lz = lz; st.tickAt = st.time;
      if (st.coop && !g.guest && !place.sv.seq && d.stage === 'carrying') place.set('seq', newSeq());

      // 1. Carrying it along the row: he counts the doors.
      if (!st.six && d.stage === 'carrying' && lx < FRONT + WALK + 2.5 && Math.abs(lz - DOOR(6)) < 2.6) {
        st.six = true;
        g.ray?.('motelSix', true);
        g.dread = Math.max(g.dread, 0.45);
      }
      if (d.stage !== 'back') return;

      // 2. The walk back: room 4 stands open on its television.
      if (st.ajar > 0 && st.power) {
        const far = dist(D4AT);
        st.hissT -= dt;
        if (st.hissT <= 0 && far < 14) { st.hissT = 0.45; audio.burst({ freq: 5200, type: 'highpass', dur: 0.55, vol: near(D4AT, 0.16, 14), attack: 0.1, pan: pan(D4AT) }); }
        if (!st.whispered && far < 7.5) { st.whispered = true; audio.whisper(pan(D4AT) >= 0 ? 0.85 : -0.85); g.dread = Math.max(g.dread, 0.6); }
        if (!st.sawDoor && far < 15 && c.sees(D4AT, 0.86)) { st.sawDoor = true; g.ray?.('motelDoor', true); g.dread = Math.max(g.dread, 0.65); }
      }

      // 3. Once he is past it: the lamps, one after another, coming up the row behind him.
      if (!place.sv.wave && place.sv.ajar && lz > D4 + 1.2) place.set('wave', 1);
      const w = st.wave;
      if (w) {
        w.t -= dt;
        if (w.t <= 0) {
          const L = lamps[w.n];
          // The first three always light; after that, only those still well behind him (so that
          // she, under the last of them, is a few metres off and not at his shoulder).
          if (L && (w.lit < 3 || L.z < lz - 4.4)) {
            setLamp(L, 1);
            front.position.z = L.z;
            clack(L, 0.55 + 0.09 * w.lit);
            audio.heartbeat(2, Math.max(0.28, 0.62 - 0.07 * w.lit));
            g.dread = Math.max(g.dread, 0.6 + 0.08 * w.lit);
            w.lit++; w.n--;
            w.t = Math.max(0.5, 0.85 - 0.07 * w.lit);                // a quick walk, and quickening
            if (w.lit === 2 && !st.said) { st.said = true; g.ray?.('motelLights', true); }
          } else { w.n++; blackout(); }
        }
      }
      if (st.june && c.sees(st.june.at, 0.9)) st.june.seen += dt;
    },
  };
}

// Marlow Court (Night 2, the last drop): a block of flats with nobody in it. The parcel is for
// unit 407, on the fourth floor, so it is the lobby, the lift, the corridor, the door; and then
// all of that again on the way out.
//
// Storeys are real heights (3.2 m each). The walker's `floor` says which storey's walls stop
// him; the lift carries him between them. What two players must agree on is in place.sv:
//   power   the lift has power
//   been3   (two players) the car has been sent to the third floor once
//   code    the night-service code shown on the lift control box
//   ok      the code has been entered
//   lift    { seq, to }: the lift's latest order (seq counts them; the first one goes wrong)
import * as THREE from 'three';
import { ROAD_HALF } from './road.js';
import { Batch } from './batch.js';
import { kit, ribbon, smooth, borrowLight, texture, haloTexture, glowSprite, standingFigure } from './placekit.js';

const H = 3.2;                       // storey height
const FRONT = -16, BACK = -30;       // the block, front wall to back wall
const HALF = 12;                     // and half its length along the road
const LX0 = -24.1, LX1 = -22;        // lift car, back to door
const LZ = 1.0;                      // half its width
const CX0 = -22, CX1 = -19.7;        // corridor, upstairs
const CZ = 11;                       // half its length
const UP = [3, 4];                   // the storeys that exist upstairs
const RIDE = 2.3;                    // seconds a storey

export function buildFlats(place) {
  const local = new THREE.Group();
  const { colliders, mat, box, picture } = kit(local);
  const b = new Batch();
  const { verge } = place, { s0, s1 } = place.zone;

  // ---------- Outside ----------
  const depth = (s) => -ROAD_HALF - 13 * smooth(s, verge.s0, s0 - 4) * (1 - smooth(s, s1 + 2, verge.s1));
  place.group.add(new THREE.Mesh(ribbon(verge.s0, verge.s1, depth, -ROAD_HALF + 0.3, -0.012, 2), mat(0x3a3a3c, { roughness: 1 })));
  const concrete = mat(0x55565a), dark = mat(0x1c1d20), trim = mat(0x2e3034);
  // The front: a grid of windows, nearly all dark.
  const lit = [[4, 9], [1, 2], [3, 12]];   // [storey, column] of the few that are not
  const facade = (w, cols, seed) => texture(cols * 16, 5 * 20, (g, W, Hh) => {
    g.fillStyle = '#4a4b50'; g.fillRect(0, 0, W, Hh);
    for (let f = 0; f < 5; f++) for (let c = 0; c < cols; c++) {
      const y = Hh - (f + 1) * 20 + 4, x = c * 16 + 3;
      g.fillStyle = '#0b0d12'; g.fillRect(x, y, 10, 11);
      g.fillStyle = '#34363b'; g.fillRect(x, y + 11, 10, 2);
      if ((c * 7 + f * 3 + seed) % 5 === 0) { g.fillStyle = '#15181f'; g.fillRect(x, y, 10, 5); }   // a blind half down
      g.fillStyle = '#3d3f44'; g.fillRect(0, Hh - f * 20 - 1, W, 1);
    }
    // Streaks of damp.
    g.fillStyle = 'rgba(20,22,24,0.35)';
    for (let i = 0; i < cols; i++) g.fillRect((i * 37 + seed * 11) % W, 0, 2, 20 + ((i * 53) % 60));
  });
  const wall = (tex) => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 });
  const fTex = facade(24, 15, 1);
  // Front wall in three pieces, leaving the doorway.
  const DOOR = 0.95;   // half the doorway's width
  for (const [z0, z1] of [[-HALF, -DOOR], [DOOR, HALF]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(z1 - z0, 5 * H), wall(fTex.clone()));
    m.material.map.repeat.set((z1 - z0) / (2 * HALF), 1); m.material.map.offset.set((z0 + HALF) / (2 * HALF), 0); m.material.map.needsUpdate = true;
    m.position.set(FRONT, 2.5 * H, (z0 + z1) / 2); m.rotation.y = Math.PI / 2;
    local.add(m);
    colliders.push({ x0: FRONT - 0.3, x1: FRONT, z0, z1, floor: 0 });
  }
  box(0.3, 5 * H - 2.3, 2 * DOOR, concrete, FRONT - 0.15, 2.3 + (5 * H - 2.3) / 2, 0);
  for (const z of [-HALF, HALF]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(BACK - FRONT, 5 * H), wall(facade(14, 6, 4))); m.position.set((FRONT + BACK) / 2, 2.5 * H, z); m.rotation.y = z > 0 ? 0 : Math.PI; m.material.side = THREE.DoubleSide; local.add(m); }
  colliders.push({ x0: BACK, x1: FRONT - 0.3, z0: -HALF - 0.2, z1: -HALF, floor: 0 }, { x0: BACK, x1: FRONT - 0.3, z0: HALF, z1: HALF + 0.2, floor: 0 });
  b.box(BACK - FRONT, 0.3, 2 * HALF + 0.6, trim, (FRONT + BACK) / 2, 5 * H + 0.15, 0);
  // Lit windows, seen from the road through the fog.
  const glowTex = haloTexture();
  const winMat = new THREE.MeshBasicMaterial({ color: 0xd9b36a, fog: false });
  const wins = lit.map(([f, c]) => {
    const z = -HALF + (c + 0.5) * (2 * HALF / 15), y = f * H + 1.75;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.75), winMat.clone());
    m.position.set(FRONT + 0.03, y, z); m.rotation.y = Math.PI / 2; local.add(m);
    const g = glowSprite(glowTex, 0xffb860, 0.3, FRONT + 0.4, y, z, 4.5, 4.5);
    local.add(g);
    return { m, g, f };
  });
  // Someone at the fourth-floor window, until the lorry is close.
  const watcher = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 1.2), new THREE.MeshBasicMaterial({ color: 0x08080a, fog: false }));
  watcher.position.copy(wins[0].m.position).add(new THREE.Vector3(0.02, -0.27, 0)); watcher.rotation.y = Math.PI / 2;
  local.add(watcher);
  // The name over the door, and a lamp that mostly works.
  const nameTex = texture(160, 24, (g) => { g.fillStyle = '#23252a'; g.fillRect(0, 0, 160, 24); g.fillStyle = '#c9c3ad'; g.font = 'bold 17px monospace'; g.textAlign = 'center'; g.fillText('MARLOW COURT', 80, 18); });
  picture(4.4, 0.66, nameTex, FRONT + 0.05, 2.95, 0, Math.PI / 2, 0x4a4a44).material.fog = false;
  const porchLamp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.5), new THREE.MeshBasicMaterial({ color: 0xffe2b0, fog: false }));
  porchLamp.position.set(FRONT + 0.2, 2.45, 0); local.add(porchLamp);
  const porchGlow = glowSprite(glowTex, 0xffc880, 0.5, FRONT + 0.5, 2.4, 0, 5, 5); local.add(porchGlow);
  b.box(1.6, 0.12, 2.6, trim, FRONT + 0.8, 2.6, 0);                                       // a canopy
  for (const z of [-1.2, 1.2]) b.box(0.1, 2.6, 0.1, trim, FRONT + 1.5, 1.3, z);
  // Steps, bins, a dead car, a path from the road.
  b.box(13 - 0.4, 0.04, 2.4, mat(0x4c4d50), (FRONT + -ROAD_HALF) / 2 - 0.2, 0.0, 0);
  for (const [z, c] of [[-4.6, 0x25352b], [-5.7, 0x2b2b36], [-6.8, 0x25352b]]) { b.box(0.8, 1.1, 0.8, mat(c), FRONT + 0.75, 0.55, z); b.box(0.86, 0.08, 0.86, dark, FRONT + 0.75, 1.14, z); }
  colliders.push({ x0: FRONT, x1: FRONT + 1.2, z0: -7.3, z1: -4.1, floor: 0 });
  { const cx = FRONT + 3.2, cz = 8; b.box(1.8, 0.7, 4.2, mat(0x2a3138, { roughness: 0.5 }), cx, 0.65, cz); b.box(1.6, 0.6, 2.2, mat(0x10141a, { roughness: 0.3 }), cx, 1.25, cz + 0.2); for (const dz of [-1.4, 1.4]) for (const dx of [-0.85, 0.85]) b.cyl(0.32, 0.32, 0.2, dark, cx + dx, 0.32, cz + dz, 'x'); colliders.push({ x0: cx - 0.95, x1: cx + 0.95, z0: cz - 2.15, z1: cz + 2.15, floor: 0 }); }

  // ---------- The lobby (storey 0) ----------
  const LOB = 3.2;                      // half its width
  const tile = texture(32, 32, (g) => { g.fillStyle = '#5b5a52'; g.fillRect(0, 0, 32, 32); g.fillStyle = '#3f3e39'; g.fillRect(0, 0, 16, 16); g.fillRect(16, 16, 16, 16); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(5, 20, 9, 6); });
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping;
  const floorMat = (rx, rz) => { const t = tile.clone(); t.repeat.set(rx, rz); t.needsUpdate = true; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }); };
  const plaster = mat(0x6b6a5e), plasterDark = mat(0x4c4b44), ceilMat = mat(0x3c3c38);
  const slab = (x0, x1, z0, z1, y, m, up = true) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(up ? -Math.PI / 2 : Math.PI / 2), m); p.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); local.add(p); return p; };
  slab(LX1, FRONT, -LOB, LOB, 0.01, floorMat(3, 3.2));
  slab(LX1, FRONT, -LOB, LOB, 3.0, ceilMat, false);
  // Walls are drawn from the inside (planes), and stop the walker (colliders, storey 0).
  const iwall = (x0, z0, x1, z1, y0, y1, m) => {
    const len = Math.hypot(x1 - x0, z1 - z0), p = new THREE.Mesh(new THREE.PlaneGeometry(len, y1 - y0), m);
    p.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); p.rotation.y = Math.atan2(-(z1 - z0), x1 - x0); p.material.side = THREE.DoubleSide;
    local.add(p); return p;
  };
  iwall(LX1, -LOB, FRONT, -LOB, 0, 3, plaster.clone()); iwall(LX1, LOB, FRONT, LOB, 0, 3, plaster.clone());
  iwall(LX1, -LOB, LX1, -LZ + 0.15, 0, 3, plasterDark.clone()); iwall(LX1, LZ - 0.15, LX1, LOB, 0, 3, plasterDark.clone());
  iwall(LX1, -LZ, LX1, LZ, 2.2, 3, plasterDark.clone());
  for (const [z0, z1] of [[-LOB, -DOOR], [DOOR, LOB]]) iwall(FRONT - 0.31, z0, FRONT - 0.31, z1, 0, 3, plaster.clone());
  colliders.push({ x0: LX1, x1: FRONT, z0: -LOB - 0.2, z1: -LOB, floor: 0 }, { x0: LX1, x1: FRONT, z0: LOB, z1: LOB + 0.2, floor: 0 },
    { x0: LX1 - 0.2, x1: LX1, z0: -LOB, z1: -LZ + 0.15, floor: 0 }, { x0: LX1 - 0.2, x1: LX1, z0: LZ - 0.15, z1: LOB, floor: 0 });
  // Letterboxes: rows of them, one name.
  const boxesTex = texture(128, 64, (g) => {
    g.fillStyle = '#2b2d31'; g.fillRect(0, 0, 128, 64);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) {
      const x = c * 16 + 1, y = r * 16 + 1;
      g.fillStyle = '#5d6066'; g.fillRect(x, y, 14, 14); g.fillStyle = '#0c0d0f'; g.fillRect(x + 2, y + 3, 10, 2);
      g.fillStyle = (c * 3 + r * 5) % 4 ? '#b8b29c' : '#8b8676'; g.fillRect(x + 2, y + 1, 4 + ((c * 5 + r * 7) % 6), 3);   // post sticking out
      g.fillStyle = '#c9c3ad'; g.fillRect(x + 3, y + 9, 8, 3);
    }
  });
  picture(3.2, 1.6, boxesTex, -19.4, 1.45, -LOB + 0.03, 0, 0x202020);
  const BOXES = new THREE.Vector3(-19.4, 1.45, -LOB);
  // A notice, and a dead plant.
  const noticeTex = texture(64, 80, (g) => { g.fillStyle = '#d8d2bc'; g.fillRect(0, 0, 64, 80); g.fillStyle = '#26262a'; g.font = 'bold 9px monospace'; g.textAlign = 'center'; g.fillText('NOTICE', 32, 12); g.font = '7px monospace'; ['LIFT AFTER 23:00', 'NIGHT SERVICE', 'CODE ON', 'CONTROL BOX', '', 'MARLOW COURT', 'MGMT.'].forEach((s, i) => g.fillText(s, 32, 26 + i * 8)); });
  picture(0.5, 0.62, noticeTex, -21.95, 1.6, -2.1, Math.PI / 2, 0x2a2a2a);
  b.cyl(0.22, 0.17, 0.4, mat(0x6a4a36), FRONT - 0.9, 0.2, LOB - 0.6); for (let i = 0; i < 5; i++) b.box(0.03, 0.5 + (i % 3) * 0.15, 0.03, mat(0x3a3324), FRONT - 0.9 + (i - 2) * 0.06, 0.6, LOB - 0.6 + ((i * 7) % 5 - 2) * 0.05, [0.2 * (i - 2), 0, 0.15 * ((i * 3) % 5 - 2)]);
  // The lift control box, on the right-hand wall: a handle, and a little green display.
  const CTRL = new THREE.Vector3(-18.2, 1.4, LOB);
  b.box(0.9, 1.1, 0.16, mat(0x55585c, { metalness: 0.4, roughness: 0.5 }), CTRL.x, CTRL.y, LOB - 0.08);
  const ctrlLabel = texture(72, 12, (g) => { g.fillStyle = '#c9b458'; g.fillRect(0, 0, 72, 12); g.fillStyle = '#16160f'; g.font = 'bold 9px monospace'; g.textAlign = 'center'; g.fillText('LIFT CONTROL', 36, 9); });
  picture(0.8, 0.14, ctrlLabel, CTRL.x, CTRL.y + 0.42, LOB - 0.17, Math.PI, 0x555555);
  const lcd = document.createElement('canvas'); lcd.width = 64; lcd.height = 24;
  const lcdTex = new THREE.CanvasTexture(lcd); lcdTex.magFilter = THREE.NearestFilter; lcdTex.colorSpace = THREE.SRGBColorSpace;
  const lcdMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.21), new THREE.MeshBasicMaterial({ map: lcdTex }));
  lcdMesh.position.set(CTRL.x - 0.08, CTRL.y + 0.12, LOB - 0.17); lcdMesh.rotation.y = Math.PI; local.add(lcdMesh);
  const drawLcd = (text, on) => { const g = lcd.getContext('2d'); g.fillStyle = on ? '#0c2a12' : '#060a07'; g.fillRect(0, 0, 64, 24); if (on) { g.fillStyle = '#7dff8a'; g.font = 'bold 20px monospace'; g.textAlign = 'center'; g.fillText(text, 32, 19); } lcdTex.needsUpdate = true; };
  const handle = new THREE.Group(); handle.position.set(CTRL.x + 0.28, CTRL.y - 0.2, LOB - 0.2);
  { const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.4, 0.06), mat(0x8a1c16, { roughness: 0.5 })); arm.position.y = 0.2; handle.add(arm); const knob = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), mat(0x141414)); knob.position.y = 0.42; handle.add(knob); }
  handle.rotation.x = 0.9; local.add(handle);

  // ---------- The lift ----------
  // One car, moved up and down its shaft; a pair of doors on each storey it serves.
  const car = new THREE.Group();
  const steel = mat(0x6d7074, { metalness: 0.5, roughness: 0.45 }), steelDark = mat(0x3a3c40, { metalness: 0.4, roughness: 0.6 });
  const carPart = (geo, m, x, y, z, ry = 0) => { const p = new THREE.Mesh(geo, m); p.position.set(x, y, z); p.rotation.y = ry; car.add(p); return p; };
  const cw = LX1 - LX0, cmid = (LX0 + LX1) / 2;
  carPart(new THREE.PlaneGeometry(cw, 2 * LZ).rotateX(-Math.PI / 2), mat(0x2c2a27), cmid, 0.02, 0);
  carPart(new THREE.PlaneGeometry(cw, 2 * LZ).rotateX(Math.PI / 2), steelDark.clone(), cmid, 2.35, 0);
  carPart(new THREE.PlaneGeometry(2 * LZ, 2.35), steel.clone(), LX0, 1.175, 0, Math.PI / 2);                // back
  carPart(new THREE.PlaneGeometry(cw, 2.35), steel.clone(), cmid, 1.175, -LZ, 0);
  carPart(new THREE.PlaneGeometry(cw, 2.35), steel.clone(), cmid, 1.175, LZ, Math.PI);
  for (const z of [-1, 1]) carPart(new THREE.PlaneGeometry(LZ - 0.7, 2.35), steelDark.clone(), LX1 - 0.02, 1.175, z * (0.7 + (LZ - 0.7) / 2), -Math.PI / 2);   // either side of the door
  // A mirror across the back wall: dark, and it does not show much.
  const mirror = carPart(new THREE.PlaneGeometry(1.5, 1.0), new THREE.MeshStandardMaterial({ color: 0x0c1014, roughness: 0.12, metalness: 0.9 }), LX0 + 0.02, 1.55, 0, Math.PI / 2);
  carPart(new THREE.BoxGeometry(0.03, 1.08, 1.58), steelDark.clone(), LX0 + 0.005, 1.55, 0);
  carPart(new THREE.BoxGeometry(0.05, 0.04, 1.6), mat(0x8a8d90, { metalness: 0.6, roughness: 0.3 }), LX0 + 0.08, 0.95, 0);   // a handrail
  // In the mirror, sometimes: a pale shape standing behind him.
  const refl = carPart(new THREE.PlaneGeometry(0.5, 0.95), new THREE.MeshBasicMaterial({ color: 0xb9b6ab, transparent: true, opacity: 0 }), LX0 + 0.03, 1.52, 0, Math.PI / 2);
  const reflHair = carPart(new THREE.PlaneGeometry(0.3, 0.62), new THREE.MeshBasicMaterial({ color: 0x050506, transparent: true, opacity: 0 }), LX0 + 0.035, 1.7, 0, Math.PI / 2);
  // The lamp in its ceiling, and the panel by the door.
  const carLampMat = new THREE.MeshBasicMaterial({ color: 0xfff2d0 });
  carPart(new THREE.BoxGeometry(0.9, 0.04, 0.5), carLampMat, cmid, 2.33, 0);
  const carLight = borrowLight(0xffe9c0, 5, 5, 1.6); carLight.position.set(cmid, 2.0, 0); car.add(carLight);
  const PANEL = new THREE.Vector3(LX1 - 0.06, 1.3, 0.85);
  const panelTex = texture(24, 48, (g) => { g.fillStyle = '#2a2c30'; g.fillRect(0, 0, 24, 48); g.font = 'bold 9px monospace'; g.textAlign = 'center'; ['4', '3', '2', '1', 'G'].forEach((s, i) => { g.fillStyle = '#0d0e10'; g.beginPath(); g.arc(12, 6 + i * 9, 4, 0, 7); g.fill(); g.fillStyle = '#d8d2bc'; g.fillText(s, 12, 9 + i * 9); }); });
  carPart(new THREE.PlaneGeometry(0.22, 0.44), new THREE.MeshStandardMaterial({ map: panelTex, emissiveMap: panelTex, emissive: 0x555555 }), PANEL.x, PANEL.y, PANEL.z, -Math.PI / 2);
  // The storey it says it is at, over the door.
  const ind = document.createElement('canvas'); ind.width = 32; ind.height = 16;
  const indTex = new THREE.CanvasTexture(ind); indTex.magFilter = THREE.NearestFilter; indTex.colorSpace = THREE.SRGBColorSpace;
  carPart(new THREE.PlaneGeometry(0.4, 0.2), new THREE.MeshBasicMaterial({ map: indTex }), LX1 - 0.03, 2.18, 0, -Math.PI / 2);
  let indShown = null;
  const drawInd = (text) => { if (text === indShown) return; indShown = text; const g = ind.getContext('2d'); g.fillStyle = '#120403'; g.fillRect(0, 0, 32, 16); g.fillStyle = '#ff5a3c'; g.font = 'bold 15px monospace'; g.textAlign = 'center'; g.fillText(text, 16, 13); indTex.needsUpdate = true; };
  local.add(car);
  // The shaft's own walls (they hold him in the car while it moves): no storey, so always solid.
  colliders.push({ x0: LX0 - 0.2, x1: LX0, z0: -LZ, z1: LZ }, { x0: LX0, x1: LX1, z0: -LZ - 0.2, z1: -LZ }, { x0: LX0, x1: LX1, z0: LZ, z1: LZ + 0.2 },
    { x0: LX1 - 0.12, x1: LX1 + 0.08, z0: -LZ, z1: -0.7 }, { x0: LX1 - 0.12, x1: LX1 + 0.08, z0: 0.7, z1: LZ });
  const doorBar = { x0: LX1 - 0.1, x1: LX1 + 0.1, z0: -0.7, z1: 0.7 };   // the doors, when shut (for whoever is looking at them)
  colliders.push(doorBar);
  // Landing doors: two leaves on each storey, slid apart when the car is there and open.
  const leafMat = mat(0x7a7d80, { metalness: 0.5, roughness: 0.4 });
  const doors = {};
  for (const f of [0, ...UP]) {
    const leaves = [-1, 1].map((sd) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.2, 0.7), leafMat); m.position.set(LX1 + 0.02, f * H + 1.1, sd * 0.35); local.add(m); return m; });
    doors[f] = { leaves, open: 0 };
    // A call button beside them.
    b.box(0.04, 0.2, 0.12, steelDark, LX1 + 0.03, f * H + 1.2, 0.95);
  }
  const callLamp = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.05, 0.05), new THREE.MeshBasicMaterial({ color: 0x4a1208 }));
  local.add(callLamp);

  // ---------- The corridors (storeys 3 and 4) ----------
  const carpet = texture(16, 16, (g) => { g.fillStyle = '#3d2a26'; g.fillRect(0, 0, 16, 16); g.fillStyle = '#4a332d'; for (let i = 0; i < 16; i += 4) g.fillRect(i, (i * 3) % 16, 2, 2); g.fillStyle = '#2c1f1c'; g.fillRect(0, 7, 16, 1); });
  carpet.wrapS = carpet.wrapT = THREE.RepeatWrapping; carpet.repeat.set(2, 16);
  const paper = texture(32, 48, (g) => { g.fillStyle = '#6a6550'; g.fillRect(0, 0, 32, 48); g.fillStyle = '#5c5846'; for (let x = 0; x < 32; x += 8) g.fillRect(x, 0, 3, 48); g.fillStyle = '#3c3a30'; g.fillRect(0, 34, 32, 14); g.fillStyle = '#2a2822'; g.fillRect(0, 33, 32, 2); g.fillStyle = 'rgba(30,28,20,0.5)'; g.fillRect(11, 0, 6, 12); g.fillRect(22, 4, 4, 22); });
  paper.wrapS = THREE.RepeatWrapping;
  const paperMat = (len) => { const t = paper.clone(); t.repeat.set(len / 2, 1); t.needsUpdate = true; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, side: THREE.DoubleSide }); };
  const doorTex = (label, damaged) => texture(32, 64, (g) => {
    g.fillStyle = '#3a2c22'; g.fillRect(0, 0, 32, 64); g.fillStyle = '#2c2019'; g.fillRect(3, 4, 26, 24); g.fillRect(3, 32, 26, 28);
    g.fillStyle = '#b39a4a'; g.fillRect(25, 34, 3, 3);                                    // handle
    g.fillStyle = '#16120e'; g.fillRect(9, 40, 14, 3);                                    // letter slot
    g.fillStyle = '#c9b458'; g.fillRect(8, 8, 16, 10); g.fillStyle = '#17150c'; g.font = 'bold 9px monospace'; g.textAlign = 'center'; g.fillText(label, 16, 16);
    if (damaged) { g.strokeStyle = '#1a1410'; g.beginPath(); g.moveTo(4, 50); g.lineTo(14, 44); g.lineTo(10, 58); g.stroke(); }
  });
  // Unit doors: odd numbers on the road side (east), even on the lift's side (west).
  const UNITS = [[1, -9, 1], [3, -5, 1], [5, 4.2, 1], [7, 9, 1], [2, -9, -1], [4, -5, -1], [6, 4.2, -1], [8, 9, -1]];
  const lampMats = {}, signs = {};
  let door405 = null;
  for (const f of UP) {
    const y = f * H;
    slab(CX0, CX1, -CZ, CZ, y + 0.01, new THREE.MeshStandardMaterial({ map: carpet, roughness: 1 }));
    slab(CX0, CX1, -CZ, CZ, y + 2.5, ceilMat, false);
    iwall(CX1, -CZ, CX1, CZ, y, y + 2.5, paperMat(2 * CZ));
    iwall(CX0, -CZ, CX0, -LZ + 0.15, y, y + 2.5, paperMat(CZ - LZ)); iwall(CX0, LZ - 0.15, CX0, CZ, y, y + 2.5, paperMat(CZ - LZ));
    iwall(CX0, -LZ, CX0, LZ, y + 2.2, y + 2.5, plasterDark.clone());
    iwall(CX0, -CZ, CX1, -CZ, y, y + 2.5, paperMat(2.3)); iwall(CX0, CZ, CX1, CZ, y, y + 2.5, paperMat(2.3));
    colliders.push({ x0: CX1, x1: CX1 + 0.2, z0: -CZ, z1: CZ, floor: f }, { x0: CX0 - 0.2, x1: CX0, z0: -CZ, z1: -LZ + 0.15, floor: f }, { x0: CX0 - 0.2, x1: CX0, z0: LZ - 0.15, z1: CZ, floor: f },
      { x0: CX0, x1: CX1, z0: -CZ - 0.2, z1: -CZ, floor: f }, { x0: CX0, x1: CX1, z0: CZ, z1: CZ + 0.2, floor: f });
    for (const [n, z, side] of UNITS) {
      const x = side > 0 ? CX1 - 0.02 : CX0 + 0.02;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 2.05), new THREE.MeshStandardMaterial({ map: doorTex(`${f}0${n}`, (n + f) % 3 === 0), roughness: 0.8 }));
      m.position.set(x, y + 1.03, z); m.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      if (f === 4 && n === 5) {
        // 405 can swing open: hinged at one edge, with nothing lit behind it.
        const hinge = new THREE.Group(); hinge.position.set(x, y + 1.03, z - 0.45); m.position.set(0, 0, 0.45); m.rotation.y = -Math.PI / 2; m.material.side = THREE.DoubleSide;
        hinge.add(m); local.add(hinge);
        const hole = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.05, 0.9), new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide })); hole.position.set(x + 0.66, y + 1.03, z); local.add(hole);
        door405 = { hinge, z, open: 0 };
      } else local.add(m);
    }
    // The storey's number, facing the lift.
    signs[f] = picture(0.5, 0.5, texture(24, 24, (g) => { g.fillStyle = '#d8d2bc'; g.fillRect(0, 0, 24, 24); g.fillStyle = '#1a1a1c'; g.font = 'bold 22px monospace'; g.textAlign = 'center'; g.fillText(String(f), 12, 20); }), CX1 - 0.03, y + 1.7, 0, -Math.PI / 2, 0x3a3a3a);
    // Ceiling lamps down the corridor.
    lampMats[f] = [-8, -3, 3, 8].map((z) => { const lm = new THREE.MeshBasicMaterial({ color: 0x000000 }); const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.25), lm); m.position.set((CX0 + CX1) / 2, y + 2.47, z); local.add(m); return { lm, z }; });
  }
  // The light under 407's door.
  const underDoor = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.05), new THREE.MeshBasicMaterial({ color: 0xffd9a0 }));
  underDoor.position.set(CX1 - 0.04, 4 * H + 0.04, 9); underDoor.rotation.y = -Math.PI / 2; local.add(underDoor);
  // Three lights for whichever storey he is on: the lobby tube, and two for a corridor.
  const lobbyLight = borrowLight(0xd8e4d0, 0, 9, 1.5); lobbyLight.position.set(-19, 2.7, 0); local.add(lobbyLight);
  const lobbyTube = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 0.14), new THREE.MeshBasicMaterial({ color: 0x1a1c1a })); lobbyTube.position.set(-19, 2.96, 0); local.add(lobbyTube);
  const corA = borrowLight(0xffd9a0, 0, 8, 1.5), corB = borrowLight(0xffd9a0, 0, 8, 1.5);
  local.add(corA, corB);

  // June, for the far end of the third floor, the dark of 405, and the corner of the lift.
  const june = standingFigure({ glow: 0x77756e, scale: 1.12 });
  local.add(june);

  b.build(local);
  place.local.add(local);

  // ---------- State ----------
  const sv = place.sv;
  const SLOT = new THREE.Vector3(CX1 - 0.04, 4 * H + 0.95, 9);
  let carY = 0, carAt = 0, ride = null, lastSeq = 0, doorOpen = 1;        // (it stands open in the lobby)
  let inCar = false, me = { lx: 0, lz: 0, floor: 0 };
  let third = null;          // the stop at the wrong floor: { t, stage }
  let riderScare = null;     // the ride down: { t, stage }
  let coop = false, beenWrong = false;
  let seen405 = false, knocked = false, lobbyDead = false, flick = 0;
  const powered = () => !!sv.power;
  let peerIn = false;
  // What the box says the car is carrying: whoever is in it, and on two of its trips one more.
  const load = () => (peerIn || inCar ? 1 : 0) + (ride && (ride.wrong || ride.down) || (third && !third.done) ? 1 : 0);
  const setDoor = (f, k) => { const d = doors[f]; d.open = k; d.leaves[0].position.z = -0.35 - 0.62 * k; d.leaves[1].position.z = 0.35 + 0.62 * k; };
  for (const f of [0, ...UP]) setDoor(f, f === 0 ? 1 : 0);
  drawInd('G'); drawLcd('', false);
  const order = (to) => place.set('lift', { seq: (sv.lift?.seq ?? 0) + 1, to });

  return {
    colliders, slot: SLOT, slotStand: new THREE.Vector3(CX1 - 0.8, 0, 9), slotFloor: 4, slotReach: 1.5,
    bounds: { x0: BACK + 0.5, x1: 7.5, z0: -(place.def.half + 8), z1: place.def.half + 8 },
    buzzAt: new THREE.Vector3(-19, 2.9, 0), get buzz() { return powered() && !lobbyDead ? 0.35 : 0; },
    follow: false,
    dropHint: 'Unit 407, fourth floor. Through the lobby, and up in the lift.',
    targetLabel: 'Scan & post it through the door',
    ground: (lx) => lx < FRONT + 2 ? 'concrete' : null,
    indoor: (lx, lz) => lx < FRONT && Math.abs(lz) < HALF ? 1 : lx < FRONT + 1.6 && Math.abs(lz) < 1.3 ? 0.5 : 0,
    waypoint: (d, foot) => foot.floor === 4 ? SLOT : new THREE.Vector3(LX1 - 0.9, 0, 0),
    waypointBack: (d, foot) => foot.floor !== 0 || inCar ? new THREE.Vector3(LX1 - 0.9, 0, 0) : null,
    waypointY: (d, foot) => foot.floorY + (foot.floor === 4 && d.stage === 'carrying' ? 0.95 : 1.2),
    onShared(k, v) {
      if (k === 'code' || k === 'power') drawLcd(sv.code ?? '', powered());
    },
    targets(d) {
      const list = [];
      
      if (me.floor === 0 && !inCar) {
        // The control box: power, and the code.
        if (coop && sv.power) {
          // Two players: the car is driven from here, blind. The box shows the code the car wants
          // and the load it is carrying, and never where it is; the indicator in the car lies.
          // So the one in the car reads the floor off the wall, and the one here sends it on.
          list.push({ local: new THREE.Vector3(CTRL.x - 0.08, CTRL.y + 0.12, CTRL.z), reach: 1.5, floor: 0, label: 'Read the display', use: (c) => c.subs.hint(sv.ok ? `LOAD: ${load()} ${load() === 1 ? 'PERSON' : 'PERSONS'}. The box does not show where the car is.` : `NIGHT SERVICE CODE: ${sv.code}. The car wants it typed in before it will answer the box.`, 7) });
          if (sv.ok && !ride) {
            const send = (up) => (c) => {
              c.audio.lampClick(0.7);
              let to;
              if (up) to = carAt === 0 ? (sv.been3 ? (Math.random() < 0.5 ? 3 : 4) : 3) : carAt === 3 ? (Math.random() < 0.65 ? 4 : 0) : 4;
              else to = 0;
              if (to === carAt) { c.subs.hint('A relay clicks. Nothing else.', 4); return; }
              if (to === 3) place.set('been3', 1);
              order(to);
              c.subs.hint('Somewhere up the shaft, the car moves.', 4);
            };
            list.push({ local: new THREE.Vector3(CTRL.x - 0.36, CTRL.y - 0.3, CTRL.z), reach: 1.5, floor: 0, label: 'Send the car UP', use: send(true) });
            list.push({ local: new THREE.Vector3(CTRL.x + 0.36, CTRL.y - 0.3, CTRL.z), reach: 1.5, floor: 0, label: 'Send the car DOWN', use: send(false) });
          }
        }
        else if (!sv.power) list.push({ local: CTRL, reach: 1.5, floor: 0, label: 'Pull the lift power handle', use: (c) => { place.set('power', 1); c.audio.lampClick(0.9); c.subs.hint(coop ? `The lift hums. The display reads ${sv.code}. The car is driven from this box: one of you has to ride it.` : `The lift hums. The display on the box reads ${sv.code}.`, 8); } });
        else list.push({ local: CTRL, reach: 1.5, floor: 0, label: 'Read the display', use: (c) => c.subs.hint(`NIGHT SERVICE CODE: ${sv.code}`, 6) });
        list.push({ local: BOXES, reach: 1.6, floor: 0, label: 'Look at the letterboxes', use: (c) => c.ui.read({ title: 'MARLOW COURT · LETTERBOXES', html: '<p>Thirty-two boxes, every one of them choked with post. Final demands. Free papers gone brown.</p><p>The newest postmark you can find is more than a year old.</p><p>407 has no name on it. Somebody has pushed one white envelope in on top of the rest. It is damp, and it is addressed, in pencil, to <b>R. Cole</b>.</p>' }) });
      }
      // In the car: the buttons.
      if (inCar && !ride && carAt === me.floor) {
        const go = (to) => (c) => {
          if (!powered()) { c.audio.click(); c.subs.hint('Nothing. The lift is dead. There is a control box on the lobby wall.', 7); return; }
          if (!sv.ok) {
            c.ui.keypad({ title: 'NIGHT SERVICE · ENTER CODE', length: 4, hint: coop ? 'The code is on the control box in the lobby. Whoever is there can read it out.' : 'The code is on the lift control box in the lobby.', onEnter: (code) => {
              if (code !== String(sv.code)) { c.audio.burst({ freq: 180, dur: 0.25, vol: 0.4 }); return false; }
              place.set('ok', 1); c.audio.beep(); if (coop) c.subs.hint('NIGHT SERVICE. The buttons in here are dead now: the car answers to the control box in the lobby.', 8); else order(to); return true;
            } });
            return;
          }
          c.audio.click();
          if (coop) { c.subs.hint('The button does nothing. The car answers to the control box in the lobby. Tell them what floor the wall says.', 6); return; }
          order(to);
        };
        // (the buttons ride with the car)
        if (carAt !== 4) list.push({ local: new THREE.Vector3(PANEL.x, carAt * H + PANEL.y, PANEL.z), reach: 1.6, label: 'Press 4', use: go(4) });
        if (carAt !== 0) list.push({ local: new THREE.Vector3(PANEL.x, carAt * H + PANEL.y, -PANEL.z), reach: 1.6, label: 'Press G', use: go(0) });
      }
      // On a landing with the car somewhere else: call it.
      if (!inCar && !ride && carAt !== me.floor && (me.floor === 0 || UP.includes(me.floor)))
        list.push({ local: new THREE.Vector3(LX1 + 0.05, me.floor * H + 1.2, 0.95), reach: 1.4, floor: me.floor, label: 'Call the lift', use: (c) => { if (coop && powered()) { c.audio.click(); c.subs.hint('Nothing comes. The car answers to the control box in the lobby.', 5); } else if (powered()) { c.audio.click(); order(me.floor); } else c.subs.hint('The button does nothing. No power.', 4); } });
      return list;
    },
    update(t, s) {
      // The window on the fourth floor: lit, with someone in it, until he is nearly there.
      const near = Math.abs(s - place.def.s) < 75;
      wins[0].m.material.color.setHex(near ? 0x08090b : 0xd9b36a); wins[0].g.material.opacity = near ? 0 : 0.3;
      watcher.scale.setScalar(near ? 0.0001 : 1);
      const fl = Math.sin(t * 31) * Math.sin(t * 2.3) > 0.72 ? 0.25 : 1;
      porchLamp.material.color.setHex(fl < 1 ? 0x4a3a20 : 0xffe2b0); porchGlow.material.opacity = 0.5 * fl;
    },
    tick(c) {
      const { dt, foot, audio, g } = c;
      coop = c.coop;
      peerIn = !!c.others?.some((o) => o.lx < LX1 - 0.02 && o.lx > LX0 && Math.abs(o.lz) < LZ);
      me = { lx: c.lx, lz: c.lz, floor: foot.floor };
      if (sv.code === undefined && c.me === 0) place.set('code', String(1000 + Math.floor(Math.random() * 9000)));
      inCar = c.lx < LX1 - 0.02 && c.lx > LX0 && Math.abs(c.lz) < LZ && (ride && ride.stage !== 'closing' ? ride.aboard : foot.floor === carAt);
      const at = (x, y, z) => c.hear(new THREE.Vector3(x, y, z));

      // ---- Orders for the lift ----
      const o = sv.lift;
      if (o && o.seq !== lastSeq && !ride) {
        lastSeq = o.seq;
        // The first trip to the fourth floor stops a floor short.
        const wrong = coop ? o.to === 3 && carAt === 0 && !beenWrong && inCar : o.to === 4 && carAt === 0 && !beenWrong;
        const to = wrong && !coop ? 3 : o.to;
        if (wrong) beenWrong = true;
        if (to !== carAt) ride = { from: carAt, to, t: 0, stage: 'closing', aboard: inCar, wrong, slow: third && !third.done ? 2.6 : 0, down: o.to === 0 && carAt === 4, lie: 1 + (o.seq % 3) };
        if (ride?.slow) { third.closing = true; g.ray('liftDark', true); }
      }
      // ---- The ride ----
      if (ride) {
        const r = ride, hasPower = powered();
        const closeT = 1.3 + r.slow;
        if (r.stage === 'closing') {
          r.t += dt;
          const k = r.slow ? (r.t < r.slow ? 1 - 0.25 * (r.t / r.slow) - 0.08 * Math.sin(r.t * 9) : Math.max(0, 0.75 - (r.t - r.slow) / 0.5)) : Math.max(0, 1 - r.t / 1.1);
          doorOpen = Math.max(0, k);
          if (r.slow && !r.grind && r.t > 0.2) { r.grind = true; audio.doorCreak(0.5, 0, 2.2); }
          if (r.t >= closeT) { r.stage = 'moving'; r.t = 0; doorOpen = 0; if (inCar || r.aboard) { audio.thump(0.6, 0); } r.aboard = inCar; if (r.aboard) foot.floor = -1; }
        } else if (r.stage === 'moving') {
          if (hasPower) r.t += dt;
          const total = Math.abs(r.to - r.from) * RIDE, k = Math.min(1, r.t / total), e = k * k * (3 - 2 * k);
          carY = (r.from + (r.to - r.from) * e) * H;
          if (r.aboard) {
            // The hum of it, and the indicator counting.
            r.hum = (r.hum ?? 0) - dt;
            if (hasPower && r.hum <= 0) { r.hum = 0.45; audio.burst({ freq: 90, dur: 0.6, vol: 0.14, q: 3 }); audio.tone({ freq: 58, dur: 0.6, vol: 0.05 }); }
            if (!hasPower && !r.stalled) { r.stalled = true; audio.thump(0.9, 0); foot.shake = 0.6; c.subs.hint('The lift stops dead. Someone has let go of the power handle.', 5); }
            if (hasPower) r.stalled = false;
          }
          const shown = Math.round(carY / H);
          // (On the trip that goes wrong it counts all the way to 4.)
          drawInd(coop ? 'G1234'[(shown + r.lie) % 5] : r.wrong ? ['G', '1', '2', '4'][Math.min(3, Math.round(k * 3))] : shown === 0 ? 'G' : String(shown));
          // The ride down: the lamp goes, and comes back.
          if (r.down && r.aboard && !riderScare && k > 0.3) riderScare = { t: 0, stage: 0 };
          if (k >= 1) { r.stage = 'opening'; r.t = 0; carAt = r.to; carY = r.to * H; if (r.aboard) { foot.floor = r.to; audio.tone({ freq: 880, to: 660, dur: 0.5, vol: 0.12 }); } }
        } else {
          r.t += dt;
          doorOpen = Math.min(1, r.t / 1.1);
          if (r.t >= 1.1) {
            if (r.wrong && r.aboard) { third = { t: 0, stage: 0 }; }
            ride = null;
          }
        }
        if (r.aboard && r.stage === 'moving') foot.floorY = carY;
      }
      if (inCar && !ride) foot.floorY = carAt * H;
      car.position.y = carY;
      for (const f of [0, ...UP]) setDoor(f, f === carAt && !(ride && ride.stage === 'moving') ? doorOpen : 0);
      // The doors stop whoever is at them unless the car is there and they are open.
      const here = inCar ? (ride?.stage === 'moving' ? -9 : carAt) : foot.floor;
      doorBar.off = here === carAt && doorOpen > 0.7 && !(ride && ride.stage === 'moving');
      callLamp.position.set(LX1 + 0.06, foot.floor * H + 1.24, 0.95);
      callLamp.material.color.setHex(ride && !inCar ? 0xff4a20 : 0x4a1208);

      // ---- Light, storey by storey ----
      flick -= dt;
      const stutter = flick > 0 ? (Math.random() > 0.5 ? 1 : 0.1) : 1;
      if (Math.random() < dt * 0.25) flick = 0.25;
      const pw = powered() && !lobbyDead ? 1 : 0;
      lobbyLight.intensity = 9 * pw * stutter; lobbyTube.material.color.setHex(pw ? (stutter < 1 ? 0x556055 : 0xdff0dc) : 0x1a1c1a);
      const carDark = riderScare && riderScare.stage === 1 ? 0 : (ride?.stalled ? 0 : 1);
      carLight.intensity = 5 * carDark * (riderScare && riderScare.stage >= 2 ? stutter : 1) * (powered() ? 1 : 0.15);
      carLampMat.color.setHex(carLight.intensity > 2 ? 0xfff2d0 : carLight.intensity > 0.3 ? 0x5a5340 : 0x0c0c0a);
      const cf = UP.includes(foot.floor) ? foot.floor : inCar && UP.includes(carAt) ? carAt : null;
      for (const f of UP) for (const [i, l] of lampMats[f].entries()) {
        // Fourth floor: lit, the far lamp failing. Third floor: one lamp, at the far end.
        const on = f === 4 ? (i === 3 ? (Math.sin(g.time * 23) * Math.sin(g.time * 3.1) > 0.3 ? 0.2 : 1) : i === 1 ? 0 : 1) : (i === 0 ? stutter : 0);
        l.lm.color.setHex(on > 0.5 ? 0xffe2b0 : on > 0 ? 0x4a3f2a : 0x060605);
      }
      if (cf === 4) { corA.position.set(-20.85, cf * H + 2.2, -5.5); corA.intensity = 6; corB.position.set(-20.85, cf * H + 2.2, 5.5); corB.intensity = 5 * (Math.sin(g.time * 23) * Math.sin(g.time * 3.1) > 0.3 ? 0.3 : 1); }
      else if (cf === 3) { corA.position.set(-20.85, cf * H + 2.2, -8); corA.intensity = 4 * stutter; corB.intensity = 0; }
      else { corA.intensity = 0; corB.intensity = 0; }

      // ---- The third floor ----
      if (third && !third.done) {
        const th = third; th.t += dt;
        const far = new THREE.Vector3(-20.85, 3 * H, -8.6);
        if (th.stage === 0) {
          // She is at the far end, under the only lamp.
          th.stage = 1; june.position.copy(far); june.face(-20.85, 0); june.show();
          g.dread = Math.max(g.dread, 0.85); g.ray('liftWrong', true);
          audio.tone({ freq: 49, to: 55, dur: 4, vol: 0.3, attack: 1.5 });
          c.subs.hint((coop ? 'This is not the fourth floor. Tell your partner what the wall says: the car goes where the box sends it.' : 'This is not the fourth floor. Press 4 again.'), 7);
        }
        if (th.stage === 1 && foot.floor === 3) {
          const d = Math.hypot(c.lx - june.position.x, c.lz - june.position.z);
          if (d < 6.5 && june.shown && !june.flickering) { june.vanish(); audio.vanish(); th.gone = true; }
        }
        // The doors will not shut, and she is not at the far end any more.
        if (th.closing && th.stage === 1 && !th.gone) {
          th.stage = 2; june.position.set(-20.85, 3 * H, -3.4); june.face(-20.85, 0);
          audio.sting(-0.4); foot.shake = 0.8; audio.heartbeat(5, 0.42, 0);
        }
        if (th.closing && th.stage === 1 && th.gone) th.stage = 3;
        if (th.stage >= 2 && (!ride || ride.stage !== 'closing')) { th.done = true; june.hide(); }
      }

      // ---- The fourth floor ----
      const d = c.d;
      if (foot.floor === 4 && d.stage === 'back') {
        if (!knocked && Math.abs(c.lz - 9) > 2.2) {
          // From inside 407, behind him.
          knocked = true; audio.knock(); underDoor.material.color.setHex(0x050505); g.dread = Math.max(g.dread, 0.7);
        }
        // 405, which he walked past shut, is open.
        if (door405.open < 1 && c.lz < 8.2) { if (door405.open === 0) audio.doorCreak(0.55, at(CX1, 4 * H + 1, door405.z).pan, 1.4); door405.open = Math.min(1, door405.open + dt * 0.8); door405.hinge.rotation.y = 1.3 * door405.open; }
        if (!seen405 && door405.open > 0.6 && Math.abs(c.lz - door405.z) < 4 && c.sees(new THREE.Vector3(CX1, 4 * H + 1.2, door405.z), 0.75)) {
          seen405 = true; g.dread = 1; g.ray('flatsDoor', true); audio.whisper(at(CX1, 4 * H + 1, door405.z).pan);
        }
      }

      // ---- The ride down ----
      if (riderScare) {
        const rs = riderScare; rs.t += dt;
        if (rs.stage === 0) { rs.stage = 1; rs.t = 0; audio.lampClick(1); g.dread = 1; }                  // dark
        else if (rs.stage === 1 && rs.t > 1.4) {
          // The lamp comes back, and there is someone in the mirror: behind him, in the corner.
          rs.stage = 2; rs.t = 0;
          const fwd = foot.forward(new THREE.Vector3()), inv = place.local.matrixWorld.clone().invert();
          const lf = fwd.clone().transformDirection(inv);
          // The corner of the car furthest behind where he is looking.
          const cx = lf.x > 0 ? LX0 + 0.45 : LX1 - 0.5, cz = lf.z > 0 ? -LZ + 0.4 : LZ - 0.4;
          june.position.set(cx, carY, cz); june.face(c.lx, c.lz); june.show();
          refl.material.opacity = 0.5; reflHair.material.opacity = 0.75;
          audio.lampClick(0.6); audio.whisper(lf.z > 0 ? -0.6 : 0.6); g.ray('liftMirror', true); audio.heartbeat(7, 0.5, 0.2);
        } else if (rs.stage === 2) {
          june.position.y = carY;
          if (!rs.seen && june.shown && c.sees(new THREE.Vector3(june.position.x, carY + 1.5, june.position.z), 0.55)) { rs.seen = true; rs.t = 0; audio.sting(0); foot.shake = 1; }
          if ((rs.seen && rs.t > 0.5) || (!ride && rs.t > 1)) { rs.stage = 3; june.vanish(); audio.vanish(); refl.material.opacity = 0; reflHair.material.opacity = 0; }
        } else if (rs.stage === 3 && !ride && !lobbyDead) {
          // And the lobby has gone dark while he was up there.
          lobbyDead = true; audio.lampClick(0.9);
        }
      }
      june.update(dt);
    },
    get debug() { return { ride, carAt, carY, doorOpen, inCar, third, riderScare, lastSeq }; },
    onDeliver(c) {
      c.g.dread = Math.max(c.g.dread, 0.5);
    },
    scanText: (clock) => `Delivered: unit 407 &middot; ${clock}<br><span style="opacity:.75">signed: (nobody)</span>`,
  };
}

// Night 3, second drop: Sunrise Coin Laundry. The one brightly lit place on the whole road: a
// 24-hour coin laundrette alone by the black road, every tube on, nobody in it. One dryer is
// turning when he arrives. The parcel goes in the staff locker on the counter at the far end;
// its code is the numbers of the washers in use, read left to right.
//
// Local frame as for every place: the road runs along z at x = 0, the shop is at negative x and
// its glass front (x = F) faces the road. The door is at the +z end of the front, the washers
// along the +z end wall, the dryers along the back wall, the counter across the -z end.
import * as THREE from 'three';
import { ROAD_HALF } from './road.js';
import { Batch } from './batch.js';
import { seeded, texture, ribbon, smooth, kit, haloTexture, glowSprite, borrowLight, apparition } from './placekit.js';

const F = -15;               // the glass front
const B = -21.5;             // inside face of the back wall
const Z0 = -4.5, Z1 = 4.5;   // inside faces of the end walls
const H = 3.0;               // ceiling
const DOOR0 = 2.3, DOOR1 = 3.5;      // the door gap in the front
const SILL = 0.45, HEAD = 2.55;      // the glass runs between these heights
const PANES = [-3.3, -1.1, 1.1];     // centres of the three panes of the front
const NW = 8, WPITCH = 0.68;         // washers
const ND = 4, DPITCH = 1.02, RUN = 1; // dryers, and the one that is running

export function buildLaundry(place) {
  const local = new THREE.Group();
  const { colliders, mat, box, solid, picture } = kit(local);
  const rnd = seeded(247);
  const b = new Batch();
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const basic = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, ...extra });
  const halo = haloTexture();

  // ---- The forecourt: wet tarmac, a few bays in worn paint ----
  const tarTex = texture(64, 64, (g) => {
    g.fillStyle = '#26282a'; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 700; i++) { const v = 30 + rnd() * 34; g.fillStyle = `rgb(${v},${v},${v + 3})`; g.fillRect(rnd() * 64, rnd() * 64, 1 + rnd() * 2, 1); }
    for (let i = 0; i < 7; i++) { g.fillStyle = 'rgba(8,10,14,0.55)'; g.beginPath(); g.ellipse(rnd() * 64, rnd() * 64, 4 + rnd() * 8, 2 + rnd() * 5, rnd() * 3, 0, 6.3); g.fill(); }   // standing water
  });
  tarTex.wrapS = tarTex.wrapT = THREE.RepeatWrapping;
  const { verge } = place, { s0, s1 } = place.zone;
  const depth = (s) => -ROAD_HALF - 20 * smooth(s, verge.s0 + 30, s0 - 2) * (1 - smooth(s, s1 + 2, verge.s1 - 6));
  place.group.add(new THREE.Mesh(ribbon(verge.s0 + 30, verge.s1 - 6, depth, -ROAD_HALF + 0.3, -0.012, 2), mat(0x8a8e94, { map: tarTex, roughness: 0.32, metalness: 0.25 })));

  const wallIn = mat(0xd4dccf, { roughness: 0.8 }), wallOut = mat(0x8e8a7c), trim = mat(0x3d5f6e, { roughness: 0.6 });
  const white = mat(0xe4e6e0, { roughness: 0.45 }), steel = mat(0x8a9096, { roughness: 0.4, metalness: 0.4 }), dark = mat(0x0b0c0e, { roughness: 0.3 });
  const cream = mat(0xcfc8ae, { roughness: 0.6 }), wood = mat(0xa08a62, { roughness: 0.7 }), grey = mat(0x5e6266), concrete = mat(0x6a6a64);
  const orange = mat(0xc8642a, { roughness: 0.5 }), blue = mat(0x2f5f8a, { roughness: 0.5 }), yellow = mat(0xc9a83a, { roughness: 0.6 });

  // ---- The shell ----
  const T = 0.2, MZ = (Z0 + Z1) / 2, MX = (F + B) / 2, DEEP = F - B, WIDE = Z1 - Z0;
  box(T, H + 0.5, WIDE + 2 * T, wallIn, B - T / 2, (H + 0.5) / 2, MZ);                                   // back wall
  solid(B - T, B, Z0 - T, Z1 + T);
  for (const z of [Z0 - T / 2, Z1 + T / 2]) { box(DEEP + T, H + 0.5, T, wallIn, MX + T / 2, (H + 0.5) / 2, z); solid(B - T, F + T / 2, z - T / 2, z + T / 2); }
  b.box(DEEP + 2 * T, 0.5, WIDE + 2 * T, mat(0xe2e6e0, { roughness: 0.9 }), MX, H + 0.25, MZ);           // ceiling and roof in one
  b.box(DEEP + 0.8, 0.14, WIDE + 1.0, grey, MX - 0.3, H + 0.57, MZ);                                     // the roof's lip
  // The front: a low sill, three big panes, a header, and the door gap at the +z end.
  box(T, SILL, DOOR0 - Z0, wallOut, F, SILL / 2, (Z0 + DOOR0) / 2);
  box(T, H - HEAD + 0.5, WIDE, wallOut, F, (H + 0.5 + HEAD) / 2, MZ);
  box(T, H, Z1 - DOOR1, wallOut, F, H / 2, (DOOR1 + Z1) / 2);
  for (const z of [Z0 + 0.05, DOOR0 - 0.05]) b.box(T + 0.04, HEAD, 0.1, trim, F, HEAD / 2, z);
  for (const z of [-2.2, 0]) b.box(0.08, HEAD - SILL, 0.07, trim, F, (HEAD + SILL) / 2, z);
  b.box(T + 0.06, 0.07, DOOR0 - Z0, trim, F, SILL + 0.03, (Z0 + DOOR0) / 2);
  b.box(T + 0.06, 0.08, DOOR1 - Z0, trim, F, HEAD + 0.03, (Z0 + DOOR1) / 2);
  solid(F - T / 2, F + T / 2, Z0 - T, DOOR0);
  solid(F - T / 2, F + T / 2, DOOR1, Z1 + T);
  // The glass: barely there, but for the glare of the tubes in it.
  const glareTex = texture(64, 32, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(200,225,255,0.10)'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9; i++) {
      const x = rnd() * w, wd = 1 + rnd() * 3;
      g.fillStyle = `rgba(235,245,255,${0.25 + rnd() * 0.4})`;
      g.beginPath(); g.moveTo(x, h); g.lineTo(x + wd, h); g.lineTo(x + wd + 9, 0); g.lineTo(x + 9, 0); g.fill();
    }
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(220,235,255,${0.1 + rnd() * 0.25})`; g.fillRect(rnd() * w, rnd() * h, 1, 1 + rnd() * 3); }   // rain on it
  });
  const glareMat = basic(0xffffff, { map: glareTex, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide });
  const GW = DOOR0 - 0.1 - (Z0 + 0.1);
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(GW, HEAD - SILL), glareMat);
  pane.position.set(F, (HEAD + SILL) / 2, (Z0 + DOOR0) / 2); pane.rotation.y = Math.PI / 2;
  local.add(pane);
  // The glass door, standing open against the wall outside.
  const doorPane = new THREE.Mesh(new THREE.PlaneGeometry(DOOR1 - DOOR0 - 0.1, HEAD - 0.2), glareMat);
  doorPane.position.set(F + 0.1 + (DOOR1 - DOOR0) / 2, HEAD / 2, DOOR1 + 0.06);
  local.add(doorPane);
  for (const x of [F + 0.12, F + 0.05 + (DOOR1 - DOOR0)]) b.box(0.07, HEAD - 0.1, 0.06, trim, x, HEAD / 2, DOOR1 + 0.06);
  for (const y of [0.06, HEAD - 0.1]) b.box(DOOR1 - DOOR0, 0.09, 0.06, trim, F + 0.08 + (DOOR1 - DOOR0) / 2, y, DOOR1 + 0.06);
  b.box(0.04, 0.4, 0.1, steel, F + 0.9, 1.1, DOOR1 + 0.06);                                              // its handle
  solid(F, F + 0.1 + (DOOR1 - DOOR0), DOOR1 + 0.02, DOOR1 + 0.1);
  b.box(1.0, 0.03, DOOR1 - DOOR0 - 0.1, mat(0x3a2f26), F + 0.7, 0.012, (DOOR0 + DOOR1) / 2);             // the mat

  // ---- Signs ----
  const signTex = texture(256, 32, (g, w, h) => {
    g.fillStyle = '#f4ecd0'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d8562a'; g.fillRect(0, 0, w, 3); g.fillRect(0, h - 3, w, 3);
    g.fillStyle = '#f0a020'; g.beginPath(); g.arc(18, 27, 13, Math.PI, 0); g.fill();                      // the sun coming up
    g.fillStyle = '#16304a'; g.font = 'bold 17px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('SUNRISE COIN LAUNDRY', 124, 17);
    g.fillStyle = '#c03a22'; g.font = 'bold 13px monospace'; g.fillText('24 HRS', 228, 17);
  });
  const signMat = basic(0xffffff, { map: signTex, fog: false });
  box(0.34, 1.16, 8.7, grey, F + 0.28, H + 0.62, MZ);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 1.02), signMat);
  sign.position.set(F + 0.46, H + 0.62, MZ); sign.rotation.y = Math.PI / 2;
  local.add(sign);
  // And one on a pole by the road, for whoever is driving past.
  const poleTex = texture(64, 72, (g, w, h) => {
    g.fillStyle = '#f4ecd0'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f0a020'; g.beginPath(); g.arc(w / 2, 15, 12, Math.PI, 0); g.fill();
    g.fillStyle = '#d8562a'; g.fillRect(4, 15, w - 8, 2);
    g.fillStyle = '#16304a'; g.textAlign = 'center';
    g.font = 'bold 14px monospace'; g.fillText('SUNRISE', w / 2, 30); g.fillText('COIN', w / 2, 42); g.fillText('LAUNDRY', w / 2, 54);
    g.fillRect(0, 57, w, 15);
    g.fillStyle = '#f4ecd0'; g.fillText('24 HRS', w / 2, 69);
  });
  const poleMat = basic(0xffffff, { map: poleTex, fog: false });
  const POLE = { x: -12.6, z: 17.5, h: 4.2, w: 4.0, t: 4.5 };
  for (const dx of [-1.2, 1.2]) box(0.22, POLE.h, 0.22, grey, POLE.x + dx, POLE.h / 2, POLE.z, true);
  box(POLE.w + 0.16, POLE.t + 0.16, 0.3, grey, POLE.x, POLE.h + POLE.t / 2, POLE.z);
  for (const side of [1, -1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(POLE.w, POLE.t), poleMat); m.position.set(POLE.x, POLE.h + POLE.t / 2, POLE.z + side * 0.155); m.rotation.y = side > 0 ? 0 : Math.PI; local.add(m); }
  const poleGlow = glowSprite(halo, 0xffe6b0, 0.2, POLE.x, POLE.h + POLE.t / 2, POLE.z, 13, 13);
  const signGlow = glowSprite(halo, 0xffe6b0, 0.12, F + 0.2, H + 0.6, MZ, 15, 5);
  const haze = glowSprite(halo, 0xcfe4f4, 0.22, F + 0.5, 1.7, MZ - 0.6, 19, 8);                           // the whole front, shining through the rain
  local.add(poleGlow, signGlow, haze);
  // OPEN, on the bit of wall beside the door.
  const openTex = texture(32, 16, (g, w, h) => { g.fillStyle = '#10141a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ff5a3a'; g.strokeRect(1.5, 1.5, w - 3, h - 3); g.fillStyle = '#ff5a3a'; g.font = 'bold 10px monospace'; g.textAlign = 'center'; g.fillText('OPEN', w / 2, 12); });
  const openMat = basic(0xffffff, { map: openTex, fog: false });
  const openSign = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.4), openMat);
  openSign.position.set(F + T / 2 + 0.012, 1.85, (DOOR1 + Z1) / 2 + 0.25); openSign.rotation.y = Math.PI / 2;
  local.add(openSign);

  // Light out of the glass, lying on the wet forecourt.
  const spillTex = texture(16, 16, (g, w, h) => { const grd = g.createLinearGradient(0, 0, w, 0); grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.5, 'rgba(255,255,255,0.4)'); grd.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = grd; g.fillRect(0, 0, w, h); g.clearRect(0, 0, w, 1); g.clearRect(0, h - 1, w, 1); });
  spillTex.magFilter = THREE.LinearFilter;
  const spillMat = basic(0xbfd6e6, { map: spillTex, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending });
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(6.2, DOOR1 - Z0 + 0.6), spillMat);
  spill.rotation.x = -Math.PI / 2; spill.position.set(F + 0.1 + 3.1, 0.016, (Z0 + DOOR1) / 2);
  local.add(spill);

  // ---- Inside: floor, tubes ----
  const linoTex = texture(16, 16, (g) => { g.fillStyle = '#e4e2d4'; g.fillRect(0, 0, 16, 16); g.fillStyle = '#3c6a70'; g.fillRect(0, 0, 8, 8); g.fillRect(8, 8, 8, 8); for (let i = 0; i < 24; i++) { g.fillStyle = 'rgba(60,54,40,0.18)'; g.fillRect(rnd() * 16, rnd() * 16, 1, 1); } });
  linoTex.wrapS = linoTex.wrapT = THREE.RepeatWrapping; linoTex.repeat.set(DEEP / 1.2, WIDE / 1.2);
  const lino = new THREE.Mesh(new THREE.PlaneGeometry(DEEP, WIDE), mat(0xffffff, { map: linoTex, roughness: 0.4 }));
  lino.rotation.x = -Math.PI / 2; lino.position.set(MX, 0.014, MZ);
  local.add(lino);
  b.box(1.3, 0.03, DOOR1 - DOOR0, concrete, F + 0.05, 0.0, (DOOR0 + DOOR1) / 2);                         // the threshold
  const tubeMat = basic(0xf4f9ff);
  const TUBES = [];
  for (const x of [-16.9, -19.6]) for (const z of [-3, 0, 3]) {
    b.box(0.3, 0.06, 1.5, steel, x, H - 0.03, z);
    box(0.13, 0.05, 1.32, tubeMat, x, H - 0.085, z);
    TUBES.push(V(x, H - 0.1, z));
  }
  const lights = [-3, 0, 3].map((z) => { const l = borrowLight(0xe4f0ff, 0, 15, 1.3); l.position.set(-18.2, 2.45, z); local.add(l); return l; });
  const outLight = borrowLight(0xd4e6f6, 0, 13, 1.4);                                                    // what gets out through the glass
  outLight.position.set(F + 2.6, 2.3, -0.6);
  local.add(outLight);

  // ---- The washers: eight along the +z wall, numbered 1 to 8 from the door ----
  const drumTex = texture(32, 32, (g) => {
    g.clearRect(0, 0, 32, 32);
    g.fillStyle = '#7c8288'; g.beginPath(); g.arc(16, 16, 15.5, 0, 6.3); g.fill();
    g.fillStyle = '#2c3034'; for (let r = 4; r < 15; r += 3.4) for (let a = 0; a < 6.28; a += 2.4 / r) g.fillRect(16 + Math.cos(a) * r - 0.5, 16 + Math.sin(a) * r - 0.5, 1, 1);
    g.fillStyle = '#d4d8dc'; for (let k = 0; k < 3; k++) { g.save(); g.translate(16, 16); g.rotate(k * 2.094); g.fillRect(-1.5, 4, 3, 11); g.restore(); }   // the paddles: they show it turning
    g.fillStyle = '#16181a'; g.beginPath(); g.arc(16, 16, 2.5, 0, 6.3); g.fill();
  });
  const washTex = texture(32, 32, (g) => {
    g.clearRect(0, 0, 32, 32);
    const cols = ['#e8e4d8', '#c03a2a', '#e8e4d8', '#3a6ab0', '#e0c040', '#e8e4d8'];
    for (let i = 0; i < 6; i++) { g.fillStyle = cols[i]; g.beginPath(); g.ellipse(16 + Math.cos(i * 1.05) * 6.5, 17 + Math.sin(i * 1.05) * 6, 6, 4, i, 0, 6.3); g.fill(); }
    g.fillStyle = 'rgba(210,230,250,0.85)'; g.fillRect(4, 22, 24, 2);                                    // the water line
  });
  const inUseTex = texture(32, 12, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#300804'; g.font = 'bold 10px monospace'; g.textAlign = 'center'; g.fillText('IN USE', w / 2, 10); });
  const drumMat = mat(0xa4a8ac, { map: drumTex, roughness: 0.5, alphaTest: 0.5 });
  const washMat = mat(0xffffff, { map: washTex, roughness: 0.7, alphaTest: 0.5 });
  const disc = new THREE.CircleGeometry(0.195, 14);
  const washers = [];
  const WZ = Z1 - 0.32, WFRONT = Z1 - 0.64;
  for (let i = 0; i < NW; i++) {
    const x = F - 0.5 - WPITCH / 2 - i * WPITCH;
    b.box(WPITCH - 0.03, 0.92, 0.64, white, x, 0.46, WZ);
    b.box(WPITCH - 0.03, 0.14, 0.03, cream, x, 0.84, WFRONT - 0.012);                                    // the control strip
    b.box(0.1, 0.07, 0.03, dark, x - 0.2, 0.84, WFRONT - 0.02);
    b.cyl(0.035, 0.035, 0.05, steel, x + 0.2, 0.84, WFRONT - 0.03, 'z', 8);
    b.cyl(0.26, 0.26, 0.04, steel, x, 0.46, WFRONT - 0.02, 'z', 14);                                     // the door ring
    b.cyl(0.21, 0.21, 0.05, dark, x, 0.46, WFRONT - 0.022, 'z', 14);
    const drum = new THREE.Mesh(disc, drumMat), wash = new THREE.Mesh(disc, washMat);
    const hub = new THREE.Group();
    hub.position.set(x, 0.46, WFRONT - 0.052); hub.rotation.y = Math.PI;
    wash.position.z = 0.006; wash.scale.setScalar(0.0001);
    hub.add(drum, wash); local.add(hub);
    // Its number, big, on the wall over it; and the lamp under the number.
    const numTex = texture(24, 28, (g, w, h) => { g.fillStyle = '#f0eee2'; g.fillRect(0, 0, w, h); g.strokeStyle = '#16304a'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2); g.fillStyle = '#16304a'; g.font = 'bold 26px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(i + 1), w / 2, h / 2 + 2); });
    picture(0.52, 0.6, numTex, x, 1.72, Z1 - 0.012, Math.PI, 0x1c1c1c);
    const lampMat = basic(0x2a0806, { map: inUseTex });
    const lamp = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.2), lampMat);
    lamp.position.set(x, 1.26, Z1 - 0.045); lamp.rotation.y = Math.PI;
    b.box(0.58, 0.26, 0.03, dark, x, 1.26, Z1 - 0.016);
    const glow = glowSprite(halo, 0xff3a20, 0, x, 1.26, Z1 - 0.07, 0.85, 0.5);
    local.add(lamp, glow);
    washers.push({ x, drum, wash, lampMat, glow, spin: 0, lit: -1 });
  }
  solid(F - 0.5 - NW * WPITCH, F - 0.5, WFRONT, Z1);
  const WASH_MID = V(F - 0.5 - NW * WPITCH / 2, 0.6, WFRONT);
  b.box(0.5, 0.62, 0.4, blue, F - 0.26, 0.31, Z1 - 0.3);                                                 // a bin of lost socks by the door
  solid(F - 0.5, F, Z1 - 0.5, Z1);

  // ---- The dryers: four big ones along the back wall ----
  const DX = B + 0.8, matte = mat(0x07080a, { roughness: 1 });
  const dryZ = (i) => 2.5 - i * DPITCH;
  for (let i = 0; i < ND; i++) {
    const z = dryZ(i);
    b.box(0.8, 2.05, DPITCH - 0.04, cream, B + 0.4, 1.025, z);
    b.box(0.03, 0.3, DPITCH - 0.14, steel, DX + 0.01, 1.84, z);                                          // its panel
    b.box(0.03, 0.12, 0.3, dark, DX + 0.02, 1.86, z + 0.2);
    b.cyl(0.05, 0.05, 0.05, dark, DX + 0.03, 1.84, z - 0.25, 'x', 8);
    b.box(0.03, 0.28, DPITCH - 0.14, grey, DX + 0.01, 0.2, z);
    b.cyl(0.33, 0.33, 0.05, matte, DX + 0.005, 1.15, z, 'x', 16);                                         // the mouth of the drum
    if (i !== RUN) {
      b.add(new THREE.TorusGeometry(0.35, 0.045, 5, 16).rotateY(Math.PI / 2), steel, DX + 0.05, 1.15, z);
      b.box(0.03, 0.14, 0.05, steel, DX + 0.07, 1.15, z + 0.36);
    }
  }
  solid(B, DX, dryZ(ND - 1) - DPITCH / 2, dryZ(0) + DPITCH / 2);
  const DRY = V(DX, 1.15, dryZ(RUN));
  const dryDrum = new THREE.Mesh(new THREE.CircleGeometry(0.31, 16), mat(0x6c7074, { map: drumTex, roughness: 0.6, alphaTest: 0.5 }));
  dryDrum.position.set(DX + 0.034, DRY.y, DRY.z); dryDrum.rotation.y = Math.PI / 2;
  // Something white going round in it.
  const cloth = new THREE.Mesh(new THREE.SphereGeometry(0.13, 7, 5), mat(0xf4f2ea, { roughness: 0.9, emissive: 0x3a3a36 }));
  cloth.scale.set(0.35, 0.8, 1.15);
  // Its round door, on a hinge at the -z side: shut and looked through, until it is not.
  const dryDoor = new THREE.Group();
  dryDoor.position.set(DX + 0.05, DRY.y, DRY.z - 0.37); dryDoor.rotation.y = Math.PI / 2;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.045, 5, 16), steel); ring.position.x = -0.37;
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.33, 16), mat(0x9ab4c4, { transparent: true, opacity: 0.22, roughness: 0.1, metalness: 0.3, side: THREE.DoubleSide, depthWrite: false })); lens.position.x = -0.37;
  const latch = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.03), steel); latch.position.set(-0.73, 0, 0.02);
  dryDoor.add(ring, lens, latch);
  local.add(dryDrum, cloth, dryDoor);

  // ---- Soap, change, and the rest of the back wall ----
  const soapTex = texture(32, 64, (g, w, h) => {
    g.fillStyle = '#2f5f8a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f0eee2'; g.font = 'bold 10px monospace'; g.textAlign = 'center'; g.fillText('SOAP', w / 2, 11);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { g.fillStyle = '#10141a'; g.fillRect(3 + c * 9, 16 + r * 11, 8, 9); g.fillStyle = ['#e0c040', '#c03a2a', '#e8e4d8', '#4a9a5a'][(r + c * 2) % 4]; g.fillRect(4 + c * 9, 18 + r * 11, 6, 7); }
    g.fillStyle = '#10141a'; g.fillRect(4, 52, 24, 8);
  });
  const changeTex = texture(32, 48, (g, w, h) => {
    g.fillStyle = '#b8b4a0'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#16304a'; g.fillRect(0, 0, w, 13); g.fillStyle = '#f0eee2'; g.font = 'bold 8px monospace'; g.textAlign = 'center'; g.fillText('CHANGE', w / 2, 10);
    g.fillStyle = '#10141a'; g.fillRect(6, 18, 20, 5); g.fillRect(10, 36, 12, 8);
    g.fillStyle = '#c03a2a'; g.font = 'bold 6px monospace'; g.fillText('EMPTY', w / 2, 32);
  });
  b.box(0.5, 1.85, 0.8, blue, B + 0.25, 0.925, -1.62);
  picture(0.76, 1.8, soapTex, B + 0.512, 0.93, -1.62, Math.PI / 2, 0x242424);
  b.box(0.36, 1.5, 0.6, grey, B + 0.18, 0.95, -2.42);
  picture(0.56, 1.0, changeTex, B + 0.372, 1.15, -2.42, Math.PI / 2, 0x242424);
  solid(B, B + 0.5, -2.75, -1.2);

  // ---- The folding table, chairs, a trolley ----
  const TB = { x: -17.9, z: 0.5, w: 0.95, l: 2.3 };
  b.box(TB.w, 0.05, TB.l, mat(0xe8e2cc, { roughness: 0.5 }), TB.x, 0.86, TB.z);
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) b.box(0.05, 0.84, 0.05, steel, TB.x + dx * (TB.w / 2 - 0.07), 0.42, TB.z + dz * (TB.l / 2 - 0.1));
  b.box(0.5, 0.26, 0.7, yellow, TB.x + 0.05, 1.02, TB.z + 0.6, [0, 0.2, 0]);                              // a basket
  b.box(0.42, 0.06, 0.6, mat(0xf0eee6), TB.x + 0.05, 1.14, TB.z + 0.6, [0, 0.2, 0]);
  for (let i = 0; i < 4; i++) b.box(0.4, 0.045, 0.3, [white, blue, white, orange][i], TB.x - 0.1, 0.91 + i * 0.047, TB.z - 0.55, [0, (rnd() - 0.5) * 0.3, 0]);   // somebody's towels, folded
  solid(TB.x - TB.w / 2, TB.x + TB.w / 2, TB.z - TB.l / 2, TB.z + TB.l / 2);
  const chair = (x, z, ry, m) => {
    const c = Math.cos(ry), s = Math.sin(ry), at = (dx, dz) => [x + dx * c + dz * s, z - dx * s + dz * c];
    b.box(0.44, 0.05, 0.44, m, x, 0.45, z, [0, ry, 0]);
    const [bx, bz] = at(0, 0.21); b.box(0.44, 0.42, 0.05, m, bx, 0.76, bz, [-0.12, ry, 0]);
    for (const dx of [-0.18, 0.18]) for (const dz of [-0.18, 0.18]) { const [lx, lz] = at(dx, dz); b.box(0.03, 0.44, 0.03, steel, lx, 0.22, lz); }
  };
  for (let i = 0; i < 3; i++) chair(F - 0.5, -3.7 + i * 0.56, Math.PI / 2, i === 1 ? blue : orange);     // a row under the window
  solid(F - 0.78, F - 0.1, -4.0, -2.3);
  chair(TB.x + 0.1, TB.z - TB.l / 2 - 0.4, Math.PI + 0.25, orange);
  solid(TB.x - 0.14, TB.x + 0.34, TB.z - TB.l / 2 - 0.64, TB.z - TB.l / 2 - 0.16);
  {
    const cx = -16.3, cz = -3.9;                                                                          // a wire trolley, parked in the corner
    for (const dx of [-0.3, 0.3]) for (const dz of [-0.42, 0.42]) b.box(0.03, 0.95, 0.03, steel, cx + dx, 0.5, cz + dz);
    b.box(0.64, 0.03, 0.88, steel, cx, 0.42, cz); b.box(0.64, 0.03, 0.88, steel, cx, 0.9, cz);
    for (const dz of [-0.43, 0.43]) b.box(0.62, 0.45, 0.02, steel, cx, 0.66, cz + dz);
    b.box(0.5, 0.2, 0.7, white, cx, 0.54, cz, [0, 0.1, 0.05]);
    solid(cx - 0.33, cx + 0.33, cz - 0.45, cz + 0.45);
  }
  b.box(0.11, 0.03, 0.26, white, -17.0, 0.03, 2.2, [0, 0.7, 0]);                                          // one sock

  // ---- The counter across the far end, and the staff locker in it ----
  const CX0 = B, CX1 = -17.2, CZ0 = -3.55, CZ1 = -2.95, LX = -18.6;
  const counterTex = texture(32, 16, (g, w, h) => { g.fillStyle = '#3d5f6e'; g.fillRect(0, 0, w, h); g.fillStyle = '#2c4854'; for (let x = 0; x < w; x += 8) g.fillRect(x, 0, 1, h); g.fillStyle = '#e4e2d4'; g.fillRect(0, 0, w, 2); });
  counterTex.wrapS = THREE.RepeatWrapping; counterTex.repeat.set(3, 1);
  b.box(CX1 - CX0, 0.9, CZ1 - CZ0, trim, (CX0 + CX1) / 2, 0.45, (CZ0 + CZ1) / 2);
  picture(CX1 - CX0, 0.9, counterTex, (CX0 + CX1) / 2, 0.45, CZ1 + 0.012, 0, 0x101010);
  b.box(CX1 - CX0 + 0.08, 0.06, CZ1 - CZ0 + 0.12, mat(0xe8e2cc, { roughness: 0.4 }), (CX0 + CX1) / 2, 0.93, (CZ0 + CZ1) / 2);
  solid(CX0, CX1, CZ0, CZ1);
  b.box(0.3, 0.2, 0.26, dark, -20.3, 1.06, -3.3); b.box(0.2, 0.12, 0.02, mat(0x30383c, { emissive: 0x0c1410 }), -20.3, 1.2, -3.2, [-0.5, 0, 0]);   // a till, shut
  b.cyl(0.05, 0.05, 0.08, steel, -19.5, 1.0, -3.1, 'y', 8);                                               // a bell
  // Shelves behind: soap powder, a lost-property box.
  for (const y of [1.3, 1.75]) b.box(1.5, 0.04, 0.3, wood, -20.7, y, Z0 + 0.16);
  for (let i = 0; i < 5; i++) b.box(0.2, 0.26 + rnd() * 0.08, 0.16, [orange, blue, yellow, white][i % 4], -21.25 + i * 0.27, 1.45 + (i % 2) * 0.45, Z0 + 0.16);
  // The locker: a steel box bolted to the counter, a keypad on its door.
  const lockerM = mat(0x56636c, { roughness: 0.45, metalness: 0.35 });
  const LZ = -3.24, LW = 0.66, LH = 0.6, LD = 0.5, LY = 0.96;
  b.box(LW, 0.04, LD, lockerM, LX, LY + 0.02, LZ); b.box(LW, 0.04, LD, lockerM, LX, LY + LH - 0.02, LZ);
  for (const dx of [-1, 1]) b.box(0.04, LH, LD, lockerM, LX + dx * (LW / 2 - 0.02), LY + LH / 2, LZ);
  b.box(LW, LH, 0.04, lockerM, LX, LY + LH / 2, LZ - LD / 2 + 0.02);
  b.box(LW - 0.08, LH - 0.08, 0.02, dark, LX, LY + LH / 2, LZ - LD / 2 + 0.05);
  const lockDoor = new THREE.Group();                                                                     // hinged on its -x edge
  lockDoor.position.set(LX - LW / 2 + 0.02, LY + LH / 2, LZ + LD / 2);
  const padTex = texture(16, 20, (g, w, h) => { g.fillStyle = '#14181a'; g.fillRect(0, 0, w, h); g.fillStyle = '#7ad09a'; g.fillRect(2, 2, 12, 4); g.fillStyle = '#c8ccc8'; for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) g.fillRect(2 + c * 4.5, 8 + r * 3, 3, 2); });
  const doorSlab = new THREE.Mesh(new THREE.BoxGeometry(LW - 0.04, LH - 0.02, 0.03), lockerM); doorSlab.position.set((LW - 0.04) / 2, 0, 0);
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.25), new THREE.MeshStandardMaterial({ map: padTex, emissiveMap: padTex, emissive: 0x505050, roughness: 0.6 })); pad.position.set(LW - 0.2, 0.02, 0.017);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.04), steel); handle.position.set(LW - 0.38, 0, 0.035);
  lockDoor.add(doorSlab, pad, handle);
  local.add(lockDoor);
  const slotAt = V(LX, LY + LH / 2, LZ + LD / 2);
  // Its label, on the wall behind, big enough to read from in front of the counter.
  const labelTex = texture(192, 60, (g, w, h) => {
    g.fillStyle = '#f0eee2'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#c03a2a'; g.fillRect(0, 0, w, 20);
    g.fillStyle = '#f0eee2'; g.font = 'bold 17px monospace'; g.textAlign = 'center'; g.fillText('STAFF LOCKER', w / 2, 16);
    g.fillStyle = '#16181c'; g.font = 'bold 14px monospace'; g.fillText('CODE = MACHINES IN USE', w / 2, 37); g.fillText('LEFT TO RIGHT', w / 2, 54);
  });
  picture(3.2, 1.0, labelTex, -18.25, 2.4, Z0 + 0.012, 0, 0x202020);
  // The clock over the shelves: stopped.
  const clockTex = texture(32, 32, (g) => {
    g.clearRect(0, 0, 32, 32);
    g.fillStyle = '#16181c'; g.beginPath(); g.arc(16, 16, 16, 0, 6.3); g.fill();
    g.fillStyle = '#f0eee2'; g.beginPath(); g.arc(16, 16, 13.5, 0, 6.3); g.fill();
    g.fillStyle = '#16181c'; for (let k = 0; k < 12; k++) g.fillRect(16 + Math.sin(k * 0.5236) * 11.5 - 1, 16 - Math.cos(k * 0.5236) * 11.5 - 1, 2, 2);
    g.strokeStyle = '#16181c'; g.lineCap = 'round';
    const hand = (a, len, wd) => { g.lineWidth = wd; g.beginPath(); g.moveTo(16, 16); g.lineTo(16 + Math.sin(a) * len, 16 - Math.cos(a) * len); g.stroke(); };
    hand((2 + 47 / 60) * 0.5236, 6, 2.4); hand(47 * 0.10472, 10.5, 1.6);                                  // 2:47
  });
  const clockFace = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshStandardMaterial({ map: clockTex, emissiveMap: clockTex, emissive: 0x202020, alphaTest: 0.5, roughness: 0.6 }));
  clockFace.position.set(-20.7, 2.56, Z0 + 0.03);
  local.add(clockFace);
  // A noticeboard on the same wall, past the end of the counter.
  const noticeTex = texture(64, 44, (g, w, h) => {
    g.fillStyle = '#8a6a44'; g.fillRect(0, 0, w, h); g.fillStyle = '#a8845a'; g.fillRect(2, 2, w - 4, h - 4);
    const card = (x, y, cw, ch, col, lines, a = 0) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = col; g.fillRect(0, 0, cw, ch); g.fillStyle = '#1c1c1c'; g.font = 'bold 5px monospace'; g.textAlign = 'left'; lines.forEach((l, i) => g.fillText(l, 2, 7 + i * 6)); g.restore(); };
    card(5, 5, 26, 20, '#f0eee2', ['NO DYEING', 'IN THE', 'MACHINES'], -0.04);
    card(35, 4, 25, 15, '#e0c040', ['LOST CAT', 'REWARD'], 0.06);
    card(6, 28, 22, 13, '#f0eee2', ['ROOM TO', 'LET'], 0.03);
    card(33, 22, 27, 19, '#f0eee2', ['MISSING', 'JUNE A.', 'AGE 19'], -0.05);
  });
  picture(1.3, 0.9, noticeTex, -15.95, 1.42, Z0 + 0.012, 0, 0x1c1c1c);

  // ---- Round the outside: the meter cupboard on the -z end wall ----
  const MC = { x: -19.4, z: Z0 - T, y: 1.3 };
  const mcM = mat(0x6e7478, { roughness: 0.5, metalness: 0.3 });
  b.box(0.8, 1.1, 0.04, dark, MC.x, MC.y, MC.z - 0.02);
  for (const dx of [-1, 1]) b.box(0.04, 1.1, 0.24, mcM, MC.x + dx * 0.4, MC.y, MC.z - 0.12);
  for (const dy of [-1, 1]) b.box(0.84, 0.04, 0.24, mcM, MC.x, MC.y + dy * 0.55, MC.z - 0.12);
  b.box(0.04, 1.08, 0.78, mcM, MC.x - 0.44, MC.y, MC.z - 0.6, [0, 0.25, 0]);                              // its door, hanging open
  b.box(0.3, 0.42, 0.1, mat(0x24282a), MC.x - 0.15, MC.y + 0.2, MC.z - 0.08);                             // the meter
  b.box(0.2, 0.08, 0.02, mat(0xb8bcb0, { emissive: 0x181818 }), MC.x - 0.15, MC.y + 0.28, MC.z - 0.14);
  b.box(0.2, 0.5, 0.1, mat(0x2a2e30), MC.x + 0.2, MC.y - 0.08, MC.z - 0.08);                              // the breaker
  b.cyl(0.03, 0.03, 1.6, mcM, MC.x + 0.2, MC.y + 1.35, MC.z - 0.06, 'y', 6);                              // conduit up to the eaves
  const lever = new THREE.Group();
  lever.position.set(MC.x + 0.2, MC.y - 0.08, MC.z - 0.14);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.36, 0.06).translate(0, 0.18, 0), mat(0xc03a2a, { roughness: 0.5, emissive: 0x280806 }));
  const knob = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.08), mat(0x16181a)); knob.position.y = 0.36;
  lever.add(arm, knob);
  local.add(lever);
  const LEVER = V(MC.x + 0.2, MC.y, MC.z - 0.2);
  const mcTex = texture(64, 28, (g, w, h) => { g.fillStyle = '#f0eee2'; g.fillRect(0, 0, w, h); g.fillStyle = '#16181c'; g.font = 'bold 13px monospace'; g.textAlign = 'center'; g.fillText('WASHERS', w / 2, 12); g.fillText('BREAKER', w / 2, 25); });
  picture(1.0, 0.44, mcTex, MC.x, MC.y + 0.82, MC.z - 0.012, Math.PI, 0x484848);
  const bulkMat = basic(0xffe2b0, { fog: false });
  box(0.26, 0.14, 0.1, bulkMat, MC.x, MC.y + 1.25, MC.z - 0.05);
  const bulkGlow = glowSprite(halo, 0xffd9a0, 0.4, MC.x, MC.y + 1.25, MC.z - 0.2, 1.5, 1.5);
  local.add(bulkGlow);

  // ---- Outside odds and ends ----
  b.cyl(0.26, 0.22, 0.8, grey, F + 0.55, 0.4, Z1 - 0.1, 'y', 8);                                         // a litter bin by the door
  solid(F + 0.3, F + 0.8, Z1 - 0.35, Z1 + 0.15);
  for (const z of [-3.2, -0.2]) { b.box(0.16, 0.14, 1.7, concrete, F + 2.3, 0.07, z); }                  // kerb stops
  for (const z of [-4.7, -1.7, 1.3]) b.box(3.4, 0.012, 0.1, mat(0x9a9a8e), F + 3.6, 0.004, z);           // bay lines, mostly gone
  const puddle = mat(0x06080a, { roughness: 0.05, metalness: 0.4 });
  for (let i = 0; i < 6; i++) b.cyl(0.4 + rnd() * 0.6, 0.4, 0.004, puddle, F + 1.2 + rnd() * 4.5, -0.004, -6 + rnd() * 13, 'y', 8);
  b.box(DEEP + 2 * T + 0.1, 0.3, 0.06, trim, MX, 0.9, Z0 - T - 0.02); b.box(DEEP + 2 * T + 0.1, 0.3, 0.06, trim, MX, 0.9, Z1 + T + 0.02);   // a band round the outside walls

  b.build(local);

  // She is outside, once, when the lights come back: pressed to the glass, filling a pane.
  const fig = apparition({ w: 1.55, h: 2.0, hands: 'glass', tint: 0xeef2ee });
  const FIG_Y = SILL + 1.04;
  fig.group.position.set(F + 0.07, FIG_Y, PANES[1]); fig.group.rotation.y = -Math.PI / 2;
  local.add(fig.group);
  const figAt = V(F, 1.75, PANES[1]);
  const figMats = [];
  fig.group.traverse((o) => { if (o.material) figMats.push(o.material); });

  place.local.add(local);

  // ---- What happens here ----
  const sv = place.sv;
  const st = {
    lit: 1,                // how much light there is, 0..1 (and a little over, when the machines surge)
    coop: false, pickT: 0,
    dryT: -1, drySpin: 7, dryAng: 0, door: 0, clunked: false, creaked: false,   // the small scare
    ghost: -1, ghostT: -1, ghostSaid: false,
    T: -1, backAt: -1, dim: 1,   // the big one: seconds since the scan, when the lights came back, and how far
    e: {}, figT: 0, seenT: 0, figDone: false,
    rumbleT: 0, washT: 0, lockDoor: 0, lever: 0, hinted: false, boardT: 0,
  };
  let last = -1, C = null;
  const inside = (x, z) => x < F && x > B && z > Z0 && z < Z1;
  const inUse = (i) => !!sv.use && sv.use.includes(String(i + 1));
  const powered = () => !st.coop || !!sv.power;
  const stutter = (u) => (u < 0.09 ? 1 : u < 0.2 ? 0 : u < 0.3 ? 0.8 : u < 0.44 ? 0 : u < 0.52 ? 1 : u < 0.58 ? 0.15 : 1);
  const NAMES = ['OAKES', 'LYLE', 'BRANDT', 'PRUITT', 'ABEL', 'HARROW', 'COLE', 'MARSH'];
  const pickCode = () => {
    const n = [];
    while (n.length < 3) { const k = 1 + Math.floor(Math.random() * NW); if (!n.includes(k)) n.push(k); }
    place.set('use', n.sort((a, c) => a - c).join(''));
    const order = [0, 1, 2, 3, 4, 5, 6, 7];
    for (let i = 7; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    place.set('brk', order.join(''));
  };
  // The washer that starts up by itself: not one of the three, so the count on the wall stays true.
  const ghostPick = () => { for (const k of [4, 5, 3, 6, 2, 7, 1, 0]) if (!inUse(k)) return k; return 0; };

  place.onShared = (k, v) => {
    if (k === 'miss' && v) {
      // The wrong breakers: one of the empty machines turns over, hard, and the board spits.
      st.boardT = 4; st.ghost = ghostPick(); st.ghostT = 0;
      if (C) { C.audio.burst({ freq: 2400, type: 'highpass', dur: 0.3, vol: 0.5 / (1 + C.hear(LEVER).dist / 6) }); C.subs.hint('Wrong breakers. Something else has started turning.', 5); }
    }
    if (k === 'dry' && v && st.dryT < 0) st.dryT = 0;
    if (k === 'scare' && v && st.T < 0) st.T = 0;
    if (k === 'power' && C && st.T < 0) C.audio.lampClick(0.5 / (1 + C.hear(WASH_MID).dist / 8));
    if (k === 'open' && v && C) { C.audio.lampClick(0.7); C.audio.thump(0.3); }
  };

  return {
    colliders,
    slot: slotAt,
    slotStand: V(LX, 0, CZ1 + 0.75),
    bounds: { x0: B - T + 0.05, x1: 7.5, z0: -(place.def.half + 8), z1: place.def.half + 8 },
    buzzAt: V(-18.2, H - 0.1, 0),
    buzz: 0.5,
    dropHint: 'Inside, on the counter at the back.',
    targetLabel: 'Scan & leave it in the locker',
    follow: false,
    ground: (x) => (x < -5 ? 'concrete' : null),
    indoor: (x, z) => (inside(x, z) ? 1 : 0),
    debug: { st, fig, figAt, washers, DRY, LEVER, WASH_MID, PANES, door: V(F, 0, (DOOR0 + DOOR1) / 2), F, B, Z0, Z1 },

    // The marker leads to the door first, and back out of it afterwards.
    waypoint(d, foot) { const p = place.toLocal(V(0, 0, 0).copy(foot.pos)); return inside(p.x, p.z) ? slotAt : V(F - 0.4, 0, (DOOR0 + DOOR1) / 2); },
    waypointBack(d, foot) { const p = place.toLocal(V(0, 0, 0).copy(foot.pos)); return inside(p.x, p.z) ? V(F + 0.6, 0, (DOOR0 + DOOR1) / 2) : null; },

    locked: () => (sv.open ? null : 'Staff locker: enter the code'),
    onLocked(c) {
      c.ui.keypad({
        title: 'STAFF LOCKER', length: 3, hint: 'CODE = MACHINES IN USE, LEFT TO RIGHT',
        onEnter: (code) => {
          if (sv.use && code === sv.use) { place.set('open', 1); return true; }
          c.audio.tone({ freq: 160, to: 120, dur: 0.25, vol: 0.08, type: 'square' });
          return false;
        },
      });
    },
    // With two, the washers only have power while somebody holds the breaker down, round the side.
    targets() {
      if (!st.coop || sv.power || sv.open || st.T >= 0 || !sv.use || !sv.brk) return [];
      // Two players: the washers are dark until their three breakers are thrown, and the board
      // in the meter cupboard is labelled with customers' names, not machine numbers. The names
      // are on the laundry tickets of the three loaded machines, inside.
      const list = [];
      for (let i = 0; i < NW; i++) if (inUse(i)) list.push({
        local: V(washers[i].x, 0.95, WFRONT + 0.05), reach: 1.5, label: 'Read the laundry ticket',
        use: (c) => c.ui.read({ title: 'SUNRISE COIN LAUNDRY \u00b7 TICKET', html: `<p style="text-align:center">LOAD LEFT IN MACHINE</p><p style="text-align:center;font-size:1.5em"><b>${NAMES[i]}</b></p><p style="font-size:0.75em;opacity:0.7">Collected: <i>never</i>. The paper is soft with damp.</p>` }),
      });
      list.push({
        local: LEVER, reach: 1.8, label: 'Open the breaker board',
        use: (c) => {
          if (st.boardT > 0) { c.subs.hint('The board is still crackling. Wait.', 3); return; }
          const rows = [...sv.brk].map((d, k) => `${k + 1} ${NAMES[+d]}`);
          c.ui.keypad({
            title: 'WASHER BREAKERS', length: 3,
            hint: `<span style="font-size:0.85em;line-height:1.25;display:block;text-align:left;white-space:pre">${rows.slice(0, 4).join('   ')}\n${rows.slice(4).join('   ')}</span>Throw the three with a load in. The tickets are on the machines.`,
            onEnter: (code) => {
              const want = [...sv.brk].map((d, k) => (inUse(+d) ? k + 1 : 0)).filter(Boolean).join('');
              if ([...code].sort().join('') === want) { place.set('power', 1); c.subs.hint('Three breakers home. The washers are turning.', 5); return true; }
              place.set('miss', (sv.miss || 0) + 1);
              return false;
            },
          });
        },
      });
      return list;
    },

    update(t) {
      const dt = last < 0 ? 0 : Math.min(0.1, Math.max(0, t - last));
      last = t;
      // -- The clockwork of the two scares (what is heard is done in tick) --
      if (st.dryT >= 0) st.dryT += dt;
      if (st.ghostT >= 0) st.ghostT += dt;
      st.boardT = Math.max(0, st.boardT - dt);
      if (st.T >= 0) {
        st.T += dt;
        if (st.backAt < 0 && st.T > 6.4) st.backAt = st.T;      // (nobody on foot to see it: they come back anyway)
      }
      const T = st.T;
      // -- The lights --
      let lit = 1;
      if (T >= 0 && T < 2.5) lit = T > 1.9 && Math.sin(T * 75) > 0.2 ? 0.45 : 1.1 + 0.12 * Math.sin(T * 31);
      else if (T >= 2.5) {
        // They come back low while she is at the glass, so she is the brightest thing there.
        const up = st.e.fig && !st.figDone;
        st.dim = up ? 0.6 : Math.min(1, st.dim + dt * 0.5);
        lit = st.backAt < 0 ? 0 : stutter(T - st.backAt) * st.dim;
      }
      st.lit = lit;
      place.buzz = 0.5 * Math.min(1, lit);                     // (the hum of the tubes goes with them)
      const k = Math.min(1.15, lit);
      for (const l of lights) l.intensity = 25 * lit;
      outLight.intensity = 22 * lit;
      if (lit > 0.5) tubeMat.color.setRGB(2.3, 2.45, 2.6); else tubeMat.color.setHex(lit > 0 ? 0x6c747a : 0x0e1012);   // (over 1: the target is half-float)
      const sc = lit > 0.5 ? 1.25 : lit > 0 ? 0.35 : 0.03;
      signMat.color.setScalar(sc); poleMat.color.setScalar(sc); openMat.color.setScalar(sc); bulkMat.color.setRGB(sc, sc * 0.89, sc * 0.69);
      const up = !!st.e.fig && !st.figDone, fb = 0.75 + 1.05 * Math.min(1, lit / 0.6);
      glareMat.opacity = (0.05 + 0.35 * k) * (up ? 0.45 : 1);
      for (const m of figMats) m.color.setRGB(0.93 * fb, 0.95 * fb, 0.93 * fb);
      spillMat.opacity = 0.3 * k;
      haze.material.opacity = 0.22 * k; signGlow.material.opacity = 0.12 * k; poleGlow.material.opacity = 0.2 * k; bulkGlow.material.opacity = 0.5 * k;

      // -- The washers --
      const all = T >= 0 && T < 2.5, dead = T >= 2.5, power = powered();
      for (let i = 0; i < NW; i++) {
        const w = washers[i], use = inUse(i) && power && !dead;
        const ghost = st.ghost === i && st.ghostT >= 0 && st.ghostT < 5.5 && !dead;
        const want = all ? 15 : ghost ? 9 : use ? 4.2 + (i % 3) * 0.5 : 0;
        w.spin += (want - w.spin) * Math.min(1, dt * (want > w.spin ? (all ? 2.2 : 1.6) : dead ? 0.9 : 1.3));
        if (w.spin > 0.02) w.drum.rotation.z = w.wash.rotation.z = w.drum.rotation.z + w.spin * dt * (use && Math.sin(t * 0.35 + i) < -0.6 ? -1 : 1);
        const on = (use || all) && (!all || Math.sin(t * 40 + i * 2) > -0.6) ? 1 : 0;
        if (on !== w.lit) { w.lit = on; w.lampMat.color.setHex(on ? 0xff4a30 : 0x200604); w.glow.material.opacity = on ? 0.4 : 0; }
        const full = inUse(i) && (power || T >= 0) ? 1 : 0.0001;   // (no power, nothing to see through the door: with two, that is the point)
        if (w.wash.scale.x !== full) w.wash.scale.setScalar(full);
      }

      // -- The dryer that is running, until he comes in with the parcel --
      const dryWant = all ? 13 : st.dryT >= 0 || dead ? 0 : 7;
      st.drySpin = st.dryT >= 0 && !all && !dead ? 0 : st.drySpin + (dryWant - st.drySpin) * Math.min(1, dt * (dead ? 0.9 : 2.2));   // (it stops dead)
      st.dryAng += st.drySpin * dt;
      dryDrum.rotation.z = -st.dryAng;
      if (st.drySpin > 0.3) {
        // Carried up the side of the drum, and dropped.
        const a = st.dryAng * 0.55, u = (a % 1.9) / 1.9, ang = -1.9 + u * 3.6, r = 0.17;
        const fall = u > 0.82 ? (u - 0.82) / 0.18 : 0;
        cloth.position.set(DX + 0.075, DRY.y + (fall ? 0.14 - fall * 0.3 : -Math.cos(ang) * r), DRY.z + (fall ? -0.1 + fall * 0.08 : Math.sin(ang) * r));
        cloth.rotation.x = a * 3;
      } else { cloth.position.set(DX + 0.075, DRY.y - 0.21, DRY.z + 0.03); cloth.rotation.x = 1.3; }
      // Its door comes open by itself, half a second after.
      const open = st.dryT < 0.5 ? 0 : smooth(st.dryT, 0.5, 1.7);
      st.door = open;
      dryDoor.rotation.y = Math.PI / 2 + open * 1.85 + (open >= 1 ? Math.sin(t * 1.3) * 0.03 * Math.exp(-(st.dryT - 1.7) * 0.5) : 0);

      // -- The locker, the breaker --
      st.lockDoor += ((sv.open ? 1 : 0) - st.lockDoor) * Math.min(1, dt * 5);
      lockDoor.rotation.y = -st.lockDoor * 1.9;
      st.lever += ((power ? 1 : 0) - st.lever) * Math.min(1, dt * 14);
      lever.rotation.x = -0.75 - st.lever * 1.55;      // up and out when off; pulled down when on
    },

    onDeliver(c) { C = c; place.set('scare', 1); },

    tick(c) {
      const { dt, d, lx, lz, audio, g, foot } = c;
      C = c; st.coop = !!c.coop;
      const isIn = inside(lx, lz), T = st.T, e = st.e;
      const once = (key, when) => (when && !e[key] ? (e[key] = true) : false);
      // Which three are in use is settled once, by whoever gets there first (the host, with two).
      if (!sv.use) { st.pickT += dt; if (!c.coop || c.me === 0 || st.pickT > 2) pickCode(); }
      const near = (p, k = 30) => { const h = c.hear(p); return { v: (isIn ? 1 : 0.4) / (1 + (h.dist * h.dist) / k), pan: h.pan * 0.8 }; };

      // The machines that are running: a steady rumble from the dryer, a slosh from the washers.
      if (audio.ready && T < 0) {
        st.rumbleT -= dt; st.washT -= dt;
        if (st.dryT < 0 && st.rumbleT <= 0) {
          st.rumbleT = 0.42;
          const h = near(DRY);
          audio.burst({ freq: 95, dur: 0.95, vol: 0.9 * h.v, attack: 0.3, pan: h.pan });
          audio.burst({ freq: 420, type: 'bandpass', q: 0.7, dur: 0.8, vol: 0.16 * h.v, attack: 0.3, pan: h.pan });
          if (Math.random() < 0.55) audio.tone({ freq: 58, to: 44, dur: 0.16, vol: 0.3 * h.v, pan: h.pan, when: 0.1 });   // whatever is in it, landing
        }
        const ghost = st.ghostT >= 0 && st.ghostT < 5.2;
        if (st.washT <= 0 && ((sv.use && powered()) || ghost)) {
          st.washT = ghost ? 0.3 : 0.55;
          const h = near(ghost ? V(washers[st.ghost].x, 0.5, WFRONT) : WASH_MID);
          audio.burst({ freq: ghost ? 150 : 130, dur: 0.9, vol: (ghost ? 1.3 : 0.45) * h.v, attack: 0.3, pan: h.pan });
          audio.burst({ freq: 900, type: 'bandpass', q: 0.6, dur: 0.6, vol: (ghost ? 0.2 : 0.1) * h.v, attack: 0.25, pan: h.pan });
        }
      }

      // With two: tell whoever is inside why the washers are dark.
      if (c.coop && !st.hinted && isIn && !sv.power && !sv.open && T < 0 && lx < F - 1.5) { st.hinted = true; c.subs.hint('The washers have no power. Three of them have a load in, with a ticket. The breaker board is in the meter cupboard, round the far side, and it goes by name.', 9); }

      // ---- Small: he comes in with the parcel, and the dryer stops dead ----
      if (!sv.dry && T < 0 && d.stage === 'carrying' && isIn && lx < F - 1.3) place.set('dry', 1);
      if (st.dryT >= 0 && T < 0) {
        if (once('clunk', true)) { const h = near(DRY, 60); audio.thump(0.9 * h.v + 0.15, h.pan); audio.lampClick(0.5); g.dread = Math.max(g.dread, 0.45); }
        if (once('creak', st.dryT > 0.5)) { const h = near(DRY, 60); audio.doorCreak(0.5 * h.v + 0.1, h.pan, 1.2); }
        // A little later, a washer behind him starts up alone.
        if (st.ghostT < 0 && d.stage === 'carrying' && sv.use && ((st.dryT > 3.6 && !c.sees(WASH_MID, 0.35)) || st.dryT > 9)) {
          st.ghost = ghostPick(); st.ghostT = 0;
          const h = near(WASH_MID, 60);
          audio.thump(0.7 * h.v + 0.1, h.pan); audio.tone({ freq: 70, to: 150, dur: 1.4, vol: 0.12 * h.v, type: 'sawtooth', pan: h.pan, attack: 0.3 });
          g.dread = Math.max(g.dread, 0.6);
        }
        if (!st.ghostSaid && st.ghostT > 1.3) { st.ghostSaid = true; g.ray?.('laundryOn', true); }
      }

      // ---- Big: the scan, and everything starts at once ----
      if (T >= 0) {
        if (once('start', true)) {
          audio.burst({ freq: 90, dur: 3.0, vol: 1.6, attack: 1.2 });
          audio.burst({ freq: 240, dur: 2.9, vol: 0.9, attack: 1.6 });
          audio.burst({ freq: 1400, type: 'bandpass', q: 0.8, dur: 2.7, vol: 0.3, attack: 2.0 });
          audio.tone({ freq: 140, to: 1250, dur: 2.6, vol: 0.085, type: 'sawtooth', attack: 0.5 });       // the whine, climbing
          audio.tone({ freq: 47, to: 96, dur: 2.6, vol: 0.4, attack: 0.4 });
          g.dread = Math.max(g.dread, 0.85);
        }
        if (T < 2.5) foot.shake = Math.max(foot.shake, 0.1 + T * 0.1);
        // Every light dies with the breaker; the machines run down in the dark.
        if (once('dark', T >= 2.5)) {
          audio.lampClick(1); audio.bang(0.55); audio.burst({ freq: 2400, type: 'bandpass', q: 2, dur: 0.07, vol: 0.9 });
          audio.tone({ freq: 420, to: 28, dur: 2.6, vol: 0.1, type: 'sawtooth' });
          audio.burst({ freq: 110, dur: 2.8, vol: 0.9 });
          g.dread = 1;
        }
        if (once('who', T >= 3.3)) g.ray?.('laundryDark', true);
        // Three and a half seconds of that. Then the tubes stutter back, and she is at the glass.
        if (once('back', T >= 6.0 && st.backAt < 0)) {
          // In the pane nearest the middle of his view; on the other side of the glass from him.
          const dir = foot.camera.getWorldDirection(V(0, 0, 0));
          let best = -2;
          for (const z of PANES) {
            const w = place.toWorld(V(F, 1.7, z)).sub(foot.rig.position).normalize(), dot = w.dot(dir);
            if (dot > best) { best = dot; figAt.z = z; }
          }
          const out = lx > F;                                    // (he got out in the dark: then she is the one inside)
          fig.group.position.set(F + (out ? -0.07 : 0.07), FIG_Y, figAt.z);
          fig.group.rotation.y = out ? Math.PI / 2 : -Math.PI / 2;
          fig.show();
          st.backAt = st.T; st.figT = 0; st.seenT = 0; e.fig = true;
          audio.sting(c.hear(figAt).pan);
          audio.lampClick(0.8);
          audio.heartbeat(6, 0.75, 4.2);
          foot.shake = 1;
          g.dread = 1;
        }
        if (once('jesus', e.fig && st.figT > 0.45)) g.ray?.('laundryGlass', true);
        if (e.fig && !st.figDone) {
          st.figT += dt;
          const looked = fig.visible && c.sees(figAt, 0.88);
          if (looked) st.seenT += dt;
          fig.update(dt, looked);
          // She stays while he looks, her head going over; then she is not there.
          if (fig.visible && (st.seenT > 3 || st.figT > 8 || (st.figT > 0.7 && Math.abs(lx - F) < 2.5))) {
            fig.vanish(); st.figDone = true;
            if (st.seenT > 0.4) audio.vanish();
          }
        } else if (fig.flickering) fig.update(dt, false);        // (let the flicker finish)
      }
    },

    dispose() { fig.dispose(); },
  };
}

// Night 3, first drop: St. Anne's Chapel. A white wooden chapel set back from the road, a
// graveyard down one side of it, and the parcel is for the vestry door round the back. The
// parcel box there has a combination padlock; the combination is on the hymn board, which can
// be read through the one window with a candle behind it. One grave is new. And somebody is
// standing among the stones who is only ever somewhere else when he is not looking.
//
// Local frame as for every place: the road runs along z at x = 0 (-z is the way the lorry is
// going), the plot is at negative x. The chapel's gable end and tower face the road (+x); the
// graveyard is on its +z side, which is also the side that faces a lorry coming up the road.
import * as THREE from 'three';
import { ROAD_HALF } from './road.js';
import { Batch } from './batch.js';
import { seeded, texture, ribbon, smooth, kit, haloTexture, glowSprite, borrowLight, standingFigure } from './placekit.js';

const FENCE = -14.2;               // the iron fence along the verge
const GATE_Z = -2.5;               // the gate in it
const FRONT = -18, BACK = -31;     // the nave, front and back walls
const ZN = -12, ZS = -5;           // its far wall, and the wall on the graveyard's side
const WALL_H = 4.2, RIDGE = 6.6;
const TOWER = { x: -19.15, z: -8.5, half: 1.35, top: 7.4 };
const WIN_X = -22;                 // the window with the candle behind it
const SPOTS = [[-35, 12], [-30, 10.5], [-25.5, 7.5], [-30.5, 5], [-34.5, 1.2]];   // where she stands, in order
const HIDDEN = 9;                  // `june` while she is nowhere

export function buildChapel(place) {
  const local = new THREE.Group();
  const { colliders, mat, box, solid, picture } = kit(local);
  const rnd = seeded(347);
  const b = new Batch();
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const sv = place.sv;

  // ---- The verge: mud and gravel for the lorry, up to the fence ----
  const mudTex = texture(64, 64, (g) => {
    g.fillStyle = '#3a3428'; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 520; i++) { const v = 36 + rnd() * 60; g.fillStyle = `rgb(${v},${v * 0.9},${v * 0.72})`; g.fillRect(rnd() * 64, rnd() * 64, 1 + rnd() * 2, 1 + rnd() * 2); }
    for (let i = 0; i < 10; i++) { g.fillStyle = 'rgba(12,14,12,0.5)'; g.fillRect(rnd() * 64, rnd() * 64, 4 + rnd() * 10, 2 + rnd() * 3); }
  });
  mudTex.wrapS = mudTex.wrapT = THREE.RepeatWrapping;
  const { verge } = place, { s0, s1 } = place.zone;
  const depth = (s) => -ROAD_HALF - (-FENCE - ROAD_HALF) * smooth(s, verge.s0, s0 - 4) * (1 - smooth(s, s1 + 2, verge.s1));
  place.group.add(new THREE.Mesh(ribbon(verge.s0, verge.s1, depth, -ROAD_HALF + 0.3, -0.012, 2), mat(0x8a8474, { map: mudTex, roughness: 1 })));

  // ---- The churchyard's turf, and the path through it ----
  const turfTex = texture(32, 32, (g) => {
    g.fillStyle = '#1d2a18'; g.fillRect(0, 0, 32, 32);
    for (let i = 0; i < 260; i++) { const v = 26 + rnd() * 44; g.fillStyle = `rgb(${v * 0.75},${v},${v * 0.55})`; g.fillRect(rnd() * 32, rnd() * 32, 1, 1 + rnd() * 2); }
    for (let i = 0; i < 14; i++) { g.fillStyle = 'rgba(8,10,8,0.6)'; g.fillRect(rnd() * 32, rnd() * 32, 2 + rnd() * 3, 2); }
  });
  turfTex.wrapS = turfTex.wrapT = THREE.RepeatWrapping; turfTex.repeat.set(12, 34);
  {
    const turf = new THREE.Mesh(new THREE.PlaneGeometry(26, 72).rotateX(-Math.PI / 2), mat(0x9aa08a, { map: turfTex, roughness: 1 }));
    turf.position.set(FENCE - 13 + 0.1, -0.008, 0);
    local.add(turf);
  }
  const gravelTex = texture(32, 32, (g) => {
    g.fillStyle = '#6c6654'; g.fillRect(0, 0, 32, 32);
    for (let i = 0; i < 300; i++) { const v = 84 + rnd() * 90; g.fillStyle = `rgb(${v},${v * 0.95},${v * 0.8})`; g.fillRect(rnd() * 32, rnd() * 32, 1 + rnd() * 2, 1); }
    for (let i = 0; i < 26; i++) { g.fillStyle = 'rgba(20,20,14,0.6)'; g.fillRect(rnd() * 32, rnd() * 32, 2, 2); }
  });
  gravelTex.wrapS = gravelTex.wrapT = THREE.RepeatWrapping;
  const pathMat = mat(0xb8b29c, { map: gravelTex, roughness: 1, emissive: 0x0a0a08 });
  // A strip of ground along a curve through `pts` ([x, z]...); returns points along it, about 0.4 m apart.
  const strip = (pts, half, y) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => V(x, 0, z)), false, 'catmullrom', 0.5);
    const N = Math.ceil(curve.getLength() / 0.4), pos = [], uv = [], idx = [], out = [];
    for (let i = 0; i <= N; i++) {
      const p = curve.getPointAt(i / N), t = curve.getTangentAt(i / N), w = half + 0.1 * Math.sin(i * 1.3);
      pos.push(p.x - t.z * w, y, p.z + t.x * w, p.x + t.z * w, y, p.z - t.x * w);
      uv.push(0, i * 0.4, 1, i * 0.4);
      out.push([p.x, p.z]);
    }
    for (let i = 0; i < N; i++) { const p = i * 2; idx.push(p, p + 2, p + 1, p + 1, p + 2, p + 3); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    if (geo.attributes.normal.getY(0) < 0) { geo.setIndex(idx.reverse()); geo.computeVertexNormals(); }   // (face up, whichever way the curve runs)
    b.add(geo, pathMat);
    return out;
  };
  // From the gate, along the side of the chapel past the lit window, out round the new grave,
  // and in again to the vestry door. PATH[0] is at the gate.
  const PATH = strip([[FENCE + 0.7, GATE_Z], [-18, -2.8], [WIN_X, -2.8], [-27, -0.8], [-31, -2.0], [-33.1, -3.75]], 0.65, 0.0);
  const SPUR = strip([[-16.4, -2.9], [-17.1, -5.6], [-17.2, -8.3]], 0.55, 0.002);   // and a few steps to the front doors
  // How far a point is from the middle of the path (either of them).
  const LINES = [PATH, SPUR].map((pts) => pts.filter((p, i) => i % 3 === 0 || i === pts.length - 1));
  const offPath = (x, z) => {
    let m = 1e9;
    for (const pts of LINES) for (let i = 1; i < pts.length; i++) {
      const ax = pts[i - 1][0], az = pts[i - 1][1], dx = pts[i][0] - ax, dz = pts[i][1] - az;
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
      m = Math.min(m, (ax + dx * t - x) ** 2 + (az + dz * t - z) ** 2);
    }
    return Math.sqrt(m);
  };

  // ---- The chapel: white-painted boards, a slate roof ----
  const boardTex = texture(16, 16, (g) => {
    g.fillStyle = '#dedcd2'; g.fillRect(0, 0, 16, 16);
    for (let i = 0; i < 26; i++) { const v = 190 + rnd() * 40; g.fillStyle = `rgb(${v},${v},${v * 0.95})`; g.fillRect(rnd() * 16, rnd() * 16, 2 + rnd() * 4, 1); }
    g.fillStyle = '#77756c'; g.fillRect(0, 7, 16, 1); g.fillRect(0, 15, 16, 1);       // the shadow under each board
    g.fillStyle = '#a09e94'; g.fillRect(0, 6, 16, 1); g.fillRect(0, 14, 16, 1);
    for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(96,92,80,0.7)'; g.fillRect(rnd() * 16, rnd() * 16, 1 + rnd() * 2, 1 + rnd() * 2); }   // where the paint has gone
  });
  boardTex.wrapS = boardTex.wrapT = THREE.RepeatWrapping;
  const white = mat(0xffffff, { map: boardTex, emissive: 0x0b0b0a });
  const trim = mat(0xc8c6bc, { emissive: 0x080808 });
  const slate = mat(0x2c3036, { roughness: 0.7 });
  const darkWood = mat(0x2e2218), stone = mat(0x8c8e88), stoneDark = mat(0x6c6f6a), mossy = mat(0x5c6456);
  const iron = mat(0x2c2f33, { roughness: 0.55, metalness: 0.4 });
  const uvScale = (geo, su, sv) => { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); return geo; };
  const wall = (w, h, d, x, y, z) => b.add(uvScale(new THREE.BoxGeometry(w, h, d), Math.max(w, d) / 2, h / 0.44), white, x, y, z);
  const T = 0.2;
  const LEN = FRONT - BACK, WID = ZS - ZN, MID = (ZN + ZS) / 2;
  wall(T, WALL_H, WID, FRONT - T / 2, WALL_H / 2, MID);
  wall(T, WALL_H, WID, BACK + T / 2, WALL_H / 2, MID);
  wall(LEN, WALL_H, T, (FRONT + BACK) / 2, WALL_H / 2, ZN + T / 2);
  // The graveyard wall, with a hole in it for the window he can look through.
  const HOLE = { x0: WIN_X - 0.65, x1: WIN_X + 0.65, y0: 0.85, y1: 2.6 };
  wall(FRONT - HOLE.x1, WALL_H, T, (FRONT + HOLE.x1) / 2, WALL_H / 2, ZS - T / 2);
  wall(HOLE.x0 - BACK, WALL_H, T, (HOLE.x0 + BACK) / 2, WALL_H / 2, ZS - T / 2);
  wall(1.3, HOLE.y0, T, WIN_X, HOLE.y0 / 2, ZS - T / 2);
  wall(1.3, WALL_H - HOLE.y1, T, WIN_X, (WALL_H + HOLE.y1) / 2, ZS - T / 2);
  solid(BACK, FRONT, ZN, ZS);
  // Gables.
  for (const x of [FRONT - 0.01, BACK + 0.01]) {
    const geo = new THREE.BufferGeometry();
    const a = [x, WALL_H, ZN], c = [x, WALL_H, ZS], top = [x, RIDGE, MID], ua = [0, 0], uc = [WID / 2, 0], ut = [WID / 4, (RIDGE - WALL_H) / 0.44];
    geo.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...c, ...top, ...c, ...a, ...top], 3));   // (both faces)
    geo.setAttribute('normal', new THREE.Float32BufferAttribute([1, 0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0], 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([...ua, ...uc, ...ut, ...uc, ...ua, ...ut], 2));
    b.add(geo, white);
  }
  // The roof: two slabs of slate, a ridge board.
  {
    const run = WID / 2 + 0.45, rise = (RIDGE - WALL_H) * (run / (WID / 2)), ang = Math.atan2(RIDGE - WALL_H, WID / 2), len = Math.hypot(run, rise);
    for (const s of [1, -1]) b.box(LEN + 0.8, 0.14, len, slate, (FRONT + BACK) / 2, RIDGE + 0.06 - rise / 2, MID + s * run / 2, [s * ang, 0, 0]);
    b.box(LEN + 0.8, 0.16, 0.22, slate, (FRONT + BACK) / 2, RIDGE + 0.12, MID);
  }
  // Tall narrow windows with pointed heads: dark, all but one.
  const paneTex = texture(16, 48, (g, w, h) => {
    g.fillStyle = '#dedcd2'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#56544a'; g.beginPath(); g.moveTo(0, h); g.lineTo(0, 13); g.lineTo(8, 0); g.lineTo(16, 13); g.lineTo(16, h); g.fill();
    g.fillStyle = '#0a0d12'; g.beginPath(); g.moveTo(2, h - 2); g.lineTo(2, 14); g.lineTo(8, 3); g.lineTo(14, 14); g.lineTo(14, h - 2); g.fill();
    g.fillStyle = '#272c34'; g.fillRect(7, 6, 1, h - 8); for (let y = 14; y < h - 3; y += 8) g.fillRect(2, y, 12, 1);
  });
  const paneMat = new THREE.MeshStandardMaterial({ map: paneTex, emissiveMap: paneTex, emissive: 0x141414, roughness: 0.5 });
  const pane = (w, h, x, y, z, ry) => b.add(new THREE.PlaneGeometry(w, h), paneMat, x, y, z, [0, ry, 0]);
  for (const x of [-25, -28]) pane(0.85, 2.5, x, 2.25, ZS + 0.015, 0);
  for (const x of [-22, -25, -28]) pane(0.85, 2.5, x, 2.25, ZN - 0.015, Math.PI);
  pane(0.85, 2.5, BACK - 0.015, 2.4, MID + 2.2, -Math.PI / 2);
  // The lit one: a plain frame round the hole, a sill, and the pointed head above it glowing.
  for (const s of [-1, 1]) b.box(0.09, HOLE.y1 - HOLE.y0 + 0.1, 0.1, darkWood, WIN_X + s * 0.69, (HOLE.y0 + HOLE.y1) / 2, ZS + 0.02);
  b.box(1.5, 0.08, 0.22, darkWood, WIN_X, HOLE.y0 - 0.03, ZS + 0.05);
  b.box(1.47, 0.08, 0.1, darkWood, WIN_X, HOLE.y1 + 0.03, ZS + 0.02);
  const headTex = texture(24, 16, (g, w, h) => {
    g.fillStyle = '#56544a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#c88a3a'; g.beginPath(); g.moveTo(3, h); g.lineTo(12, 3); g.lineTo(21, h); g.fill();
    g.fillStyle = '#6a4a24'; g.fillRect(11, 3, 1, h); g.fillRect(6, 10, 12, 1);
  });
  const headMat = new THREE.MeshStandardMaterial({ color: 0x000000, map: headTex, emissiveMap: headTex, emissive: 0xffffff, roughness: 1 });
  const headGeo = new THREE.BufferGeometry();
  headGeo.setAttribute('position', new THREE.Float32BufferAttribute([-0.7, 0, 0, 0.7, 0, 0, 0, 0.95, 0], 3));
  headGeo.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  headGeo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2));
  const head = new THREE.Mesh(headGeo, headMat);
  head.position.set(WIN_X, HOLE.y1 + 0.07, ZS + 0.02);
  local.add(head);

  // Inside, as much as the window shows: a board floor, pew ends, and the hymn board on its post.
  b.box(LEN - 0.4, 0.04, WID - 0.4, darkWood, (FRONT + BACK) / 2, 0.02, MID);
  for (let i = 0; i < 5; i++) for (const z of [-7.0, -10.0]) b.box(0.45, 0.95, 2.3, mat(0x3a2c1e), -24.2 - i * 1.3, 0.47, z);
  const BOARD = V(WIN_X + 0.12, 1.72, -6.0);
  b.box(0.12, 2.7, 0.12, darkWood, BOARD.x, 1.35, BOARD.z - 0.1);
  b.box(1.12, 1.5, 0.06, darkWood, BOARD.x, BOARD.y, BOARD.z - 0.04);
  const hymnCanvas = document.createElement('canvas'); hymnCanvas.width = 48; hymnCanvas.height = 64;
  const drawHymns = (text) => {
    const g = hymnCanvas.getContext('2d'), w = 48, h = 64;
    g.fillStyle = '#3a2814'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#5a4020'; g.fillRect(1, 1, w - 2, h - 2);
    g.fillStyle = '#e8d8a0'; g.font = 'bold 10px monospace'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillText('HYMNS', w / 2, 10);
    const rows = (text || '').split(',');
    for (let i = 0; i < 3; i++) {
      const y = 12 + i * 17;
      g.fillStyle = '#f2ead2'; g.fillRect(4, y, w - 8, 15);
      g.fillStyle = '#14100c'; g.font = 'bold 17px monospace';
      g.fillText(rows[i] ?? '', w / 2, y + 13);
    }
  };
  drawHymns('');
  const hymnTex = new THREE.CanvasTexture(hymnCanvas);
  hymnTex.colorSpace = THREE.SRGBColorSpace; hymnTex.magFilter = THREE.NearestFilter;
  const hymnMat = new THREE.MeshStandardMaterial({ color: 0x000000, map: hymnTex, emissiveMap: hymnTex, emissive: 0xffffff, roughness: 1 });   // lit by nothing but itself
  const hymnBoard = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.34), hymnMat);
  hymnBoard.position.copy(BOARD);
  local.add(hymnBoard);
  // Its candle, on a tall iron stick beside it.
  const CANDLE = V(WIN_X - 0.52, 1.52, -5.72);
  b.cyl(0.025, 0.04, 1.3, iron, CANDLE.x, 0.65, CANDLE.z);
  b.cyl(0.09, 0.05, 0.04, iron, CANDLE.x, 1.3, CANDLE.z);
  b.cyl(0.035, 0.035, 0.16, mat(0xe8e0c8, { emissive: 0x3a3020 }), CANDLE.x, 1.4, CANDLE.z);
  const halo = haloTexture();
  const flame = glowSprite(halo, 0xffc060, 1, CANDLE.x, CANDLE.y, CANDLE.z, 0.16, 0.26);
  const winGlow = glowSprite(halo, 0xffa040, 0.4, WIN_X, 1.9, ZS + 0.3, 3.0, 3.6);
  local.add(flame, winGlow);
  const candleLight = borrowLight(0xffa850, 3, 7, 1.5);
  candleLight.position.set(WIN_X - 0.3, 1.75, -5.55);
  local.add(candleLight);

  // The tower over the entrance: square, a belfry open on all four sides, a pyramid cap, a cross.
  {
    const { x, z, half, top } = TOWER, w = half * 2;
    wall(w, top, w, x, top / 2, z);
    solid(x - half, x + half, z - half, z + half);
    b.box(w + 0.24, 0.16, w + 0.24, trim, x, top + 0.02, z);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(0.3, 2.0, 0.3, trim, x + sx * (half - 0.15), top + 1.0, z + sz * (half - 0.15));
    for (const [dx, dz, ww, dd] of [[1, 0, 0.08, w], [-1, 0, 0.08, w], [0, 1, w, 0.08], [0, -1, w, 0.08]]) b.box(ww, 0.5, dd, trim, x + dx * (half - 0.04), top + 0.33, z + dz * (half - 0.04));   // a low rail
    b.box(w + 0.3, 0.2, w + 0.3, trim, x, top + 2.1, z);
    b.box(0.14, 0.14, w - 0.3, darkWood, x, top + 1.92, z);                                            // the beam the bell hangs from
    b.add(new THREE.ConeGeometry(2.15, 2.3, 4).rotateY(Math.PI / 4), slate, x, top + 3.35, z);
    b.box(0.14, 1.3, 0.14, trim, x, top + 5.0, z); b.box(0.14, 0.14, 0.75, trim, x, top + 5.25, z);
    pane(0.7, 1.9, x + half + 0.015, 4.9, z, Math.PI / 2);
  }
  const BELL = V(TOWER.x, TOWER.top + 1.85, TOWER.z);
  const bell = new THREE.Group();
  {
    const brass = mat(0xb08c3c, { metalness: 0.4, roughness: 0.45, emissive: 0x3a2a0c });
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.34, 0.34, 10), brass); crown.position.y = -0.3;
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.6, 0.6, 10), brass); skirt.position.y = -0.77;
    const lip = new THREE.Mesh(new THREE.CylinderGeometry(0.63, 0.63, 0.07, 10), brass); lip.position.y = -1.08;
    const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), mat(0x1c1c1c)); clapper.position.y = -1.18;
    bell.add(crown, skirt, lip, clapper);
    bell.scale.setScalar(1.3);
    bell.position.copy(BELL);
    local.add(bell);
  }
  // The double doors, and their step.
  const doorsTex = texture(32, 48, (g, w, h) => {
    g.fillStyle = '#dedcd2'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#4a483e'; g.beginPath(); g.moveTo(1, h); g.lineTo(1, 16); g.lineTo(16, 0); g.lineTo(31, 16); g.lineTo(31, h); g.fill();
    g.fillStyle = '#3c2a1a'; g.beginPath(); g.moveTo(3, h); g.lineTo(3, 17); g.lineTo(16, 3); g.lineTo(29, 17); g.lineTo(29, h); g.fill();
    g.fillStyle = '#261a10'; for (let x = 6; x < 29; x += 4) g.fillRect(x, 6, 1, h); g.fillRect(15, 3, 2, h);
    g.fillStyle = '#16161a'; for (const y of [22, 40]) { g.fillRect(3, y, 10, 2); g.fillRect(19, y, 10, 2); }
    g.fillStyle = '#8a7a4a'; g.fillRect(13, 31, 2, 3); g.fillRect(17, 31, 2, 3);
  });
  picture(1.8, 2.7, doorsTex, TOWER.x + TOWER.half + 0.02, 1.35, TOWER.z, Math.PI / 2, 0x121212);
  b.box(0.6, 0.14, 2.3, stone, TOWER.x + TOWER.half + 0.3, 0.07, TOWER.z);

  // The vestry: a lean-to on the back, its door round on the graveyard side.
  const VEST = { x0: -34, x1: BACK, z0: -9.5, z1: ZS };
  wall(VEST.x1 - VEST.x0, 2.7, VEST.z1 - VEST.z0, (VEST.x0 + VEST.x1) / 2, 1.35, (VEST.z0 + VEST.z1) / 2);
  b.box(3.5, 0.12, VEST.z1 - VEST.z0 + 0.5, slate, (VEST.x0 + VEST.x1) / 2 - 0.1, 3.18, (VEST.z0 + VEST.z1) / 2, [0, 0, 0.33]);
  solid(VEST.x0, VEST.x1, VEST.z0, VEST.z1);
  const DOOR_X = -32.1;
  const vdoorTex = texture(16, 32, (g, w, h) => {
    g.fillStyle = '#4a483e'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2f3a30'; g.fillRect(1, 1, w - 2, h - 1);
    g.fillStyle = '#1e261f'; for (let x = 4; x < w; x += 4) g.fillRect(x, 1, 1, h);
    g.fillStyle = '#16161a'; g.fillRect(1, 7, w - 2, 1); g.fillRect(1, 24, w - 2, 1);
    g.fillStyle = '#9a8a54'; g.fillRect(3, 16, 2, 3);
  });
  picture(0.95, 2.05, vdoorTex, DOOR_X, 1.03, ZS + 0.02, 0, 0x101010);
  b.box(1.2, 0.1, 0.5, stone, DOOR_X, 0.05, ZS + 0.25);
  // The parcel box on the wall beside it: wood, a lid, a hasp and a padlock.
  const BOX = { x: -33.2, y0: 0.88, y1: 1.44, d: 0.36, w: 0.64 };
  const boxWood = mat(0x7a5830, { roughness: 0.8, emissive: 0x0e0a05 });
  b.box(BOX.w, BOX.y1 - BOX.y0, BOX.d, boxWood, BOX.x, (BOX.y0 + BOX.y1) / 2, ZS + BOX.d / 2);
  for (const y of [BOX.y0 + 0.08, BOX.y1 - 0.08]) b.box(BOX.w + 0.02, 0.05, BOX.d + 0.02, iron, BOX.x, y, ZS + BOX.d / 2);
  b.box(0.07, 0.2, 0.02, iron, BOX.x, BOX.y1 - 0.12, ZS + BOX.d + 0.012);                               // the hasp
  solid(BOX.x - BOX.w / 2, BOX.x + BOX.w / 2, ZS, ZS + BOX.d);
  const lid = new THREE.Group();
  lid.position.set(BOX.x, BOX.y1, ZS + 0.01);
  { const m = new THREE.Mesh(new THREE.BoxGeometry(BOX.w + 0.06, 0.05, BOX.d + 0.06), boxWood); m.position.set(0, 0.025, (BOX.d + 0.04) / 2); lid.add(m); }
  local.add(lid);
  const padlock = new THREE.Group();
  const PAD = V(BOX.x, BOX.y1 - 0.3, ZS + BOX.d + 0.04);
  {
    const brass = mat(0xc09a40, { metalness: 0.5, roughness: 0.35, emissive: 0x1a1404 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.12, 0.05), brass);
    const steel = mat(0x8a8e94, { metalness: 0.6, roughness: 0.35 });
    for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.09, 0.02), steel); leg.position.set(s * 0.04, 0.1, 0); padlock.add(leg); }
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.02), steel); top.position.y = 0.15;
    padlock.add(body, top);
    padlock.position.copy(PAD);
    local.add(padlock);
  }
  const plateTex = texture(64, 30, (g, w, h) => {
    g.fillStyle = '#b89a48'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#5a4818'; g.strokeRect(0.5, 0.5, w - 1, h - 1);
    g.fillStyle = '#1c1608'; g.textAlign = 'center'; g.font = 'bold 12px monospace';
    g.fillText('SEE HYMN', w / 2, 13); g.fillText('BOARD', w / 2, 26);
  });
  picture(0.78, 0.37, plateTex, BOX.x, BOX.y1 + 0.42, ZS + 0.015, 0, 0x242424);
  const slot = V(BOX.x, 1.2, ZS + BOX.d);

  // ---- The fence, the gate, the notice board ----
  const FZ0 = -27, FZ1 = 28, GAP = 0.95;
  for (const [z0, z1] of [[FZ0, GATE_Z - GAP], [GATE_Z + GAP, FZ1]]) {
    const len = z1 - z0, mid = (z0 + z1) / 2;
    for (const y of [0.25, 0.92]) b.box(0.04, 0.05, len, iron, FENCE, y, mid);
    for (let z = z0 + 0.15; z < z1; z += 0.3) b.box(0.03, 1.08, 0.03, iron, FENCE, 0.54, z);
    for (let z = z0; z <= z1 + 0.01; z += len / Math.round(len / 3)) b.box(0.09, 1.25, 0.09, iron, FENCE, 0.62, z);
    solid(FENCE - 0.12, FENCE + 0.12, z0, z1);
  }
  for (const s of [-1, 1]) {
    const hz = GATE_Z + s * GAP;
    box(0.4, 1.55, 0.4, stone, FENCE, 0.775, hz + s * 0.2, true);
    b.box(0.5, 0.1, 0.5, stoneDark, FENCE, 1.6, hz + s * 0.2);
    // A leaf of the gate, standing open into the yard.
    const dx = -0.97, dz = -s * 0.24, ry = Math.atan2(-dz, dx);
    for (const y of [0.2, 0.95]) b.box(0.9, 0.05, 0.035, iron, FENCE + dx * 0.45, y, hz + dz * 0.45, [0, ry, 0]);
    for (let r = 0.1; r < 0.9; r += 0.2) b.box(0.03, 1.1, 0.03, iron, FENCE + dx * r, 0.57, hz + dz * r);
    solid(FENCE - 0.9, FENCE, hz + Math.min(0, dz) - 0.03, hz + Math.max(0, dz) + 0.03);
  }
  const noticeTex = texture(72, 38, (g, w, h) => {
    g.fillStyle = '#e8e4d4'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#1a1a1a'; g.strokeRect(1.5, 1.5, w - 3, h - 3);
    g.fillStyle = '#101010'; g.textAlign = 'center';
    g.font = 'bold 13px monospace'; g.fillText("ST ANNE'S", w / 2, 15);
    g.font = 'bold 17px monospace'; g.fillText('CHAPEL', w / 2, 32);
  });
  {
    const NB = { x: -12.8, z: -15.5 };
    const sign = new THREE.Group();
    sign.position.set(NB.x, 0, NB.z); sign.rotation.y = 0.95;                      // turned to face the traffic
    const add = (geo, m, x, y, z) => { const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, y, z); sign.add(mesh); return mesh; };
    for (const x of [-1.5, 1.5]) add(new THREE.BoxGeometry(0.13, 3.0, 0.13), darkWood, x, 1.5, -0.02);
    add(new THREE.BoxGeometry(3.3, 1.8, 0.08), darkWood, 0, 2.1, 0);
    add(new THREE.BoxGeometry(3.7, 0.1, 0.5), slate, 0, 3.05, 0);
    add(new THREE.PlaneGeometry(3.16, 1.67), new THREE.MeshStandardMaterial({ map: noticeTex, emissiveMap: noticeTex, emissive: 0x424242, roughness: 0.7 }), 0, 2.1, 0.045);
    local.add(sign);
    solid(NB.x - 1.1, NB.x + 1.1, NB.z - 1.3, NB.z + 1.3);
  }

  // ---- The graveyard ----
  // Rows of stones facing the road, as they do: round-headed, square, crosses, an obelisk or two,
  // some leaning, one or two fallen. None on the path, none where she is going to stand.
  const GRAVE = { x: -27.9, z: 1.4, ry: 1.95 };              // the new one: its stone looks back along the path
  const gn = [Math.sin(GRAVE.ry), Math.cos(GRAVE.ry)];
  const stones = [];
  const stoneMats = [stone, stoneDark, mossy];
  const headstone = (x, z, kind, m, rot) => {
    const p = (geo, y, dz = 0) => b.add(geo.translate(0, y, dz), m, x, 0, z, rot);
    if (kind === 0) { p(new THREE.BoxGeometry(0.14, 0.72, 0.6), 0.36); p(new THREE.CylinderGeometry(0.3, 0.3, 0.14, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), 0.72); }
    else if (kind === 1) { p(new THREE.BoxGeometry(0.42, 0.24, 0.52), 0.12); p(new THREE.BoxGeometry(0.14, 1.25, 0.16), 0.86); p(new THREE.BoxGeometry(0.14, 0.16, 0.72), 1.12); }
    else if (kind === 2) { p(new THREE.BoxGeometry(0.16, 0.98, 0.7), 0.49); p(new THREE.BoxGeometry(0.2, 0.08, 0.78), 1.0); }
    else if (kind === 3) { p(new THREE.BoxGeometry(0.52, 0.3, 0.52), 0.15); p(new THREE.CylinderGeometry(0.07, 0.2, 1.5, 4).rotateY(Math.PI / 4), 1.05); }
    else if (kind === 4) { p(new THREE.BoxGeometry(0.14, 0.5, 0.5), 0.25); p(new THREE.BoxGeometry(0.14, 0.14, 0.34), 0.56); }
    else p(new THREE.BoxGeometry(0.95, 0.13, 0.55), 0.065);                                            // one that has gone over
    solid(x - 0.26, x + 0.26, z - 0.36, z + 0.36);
    stones.push([x, z]);
  };
  const clearOf = (x, z) => offPath(x, z) > 1.5 && SPOTS.every(([sx, sz]) => Math.hypot(sx - x, sz - z) > 1.5)
    && Math.hypot(x - (GRAVE.x + gn[0] * 1.0), z - (GRAVE.z + gn[1] * 1.0)) > 2.3;
  for (let x = -17.2; x > -35.6; x -= 3.05) for (let z = 1.6; z < 26.5; z += 2.75) {
    const px = x + (rnd() - 0.5) * 0.5, pz = z + (rnd() - 0.5) * 0.9, keep = rnd(), kind = Math.floor(rnd() * 5), lean = rnd(), a = (rnd() - 0.5), c = (rnd() - 0.5), mi = Math.floor(rnd() * 3);
    if (keep < 0.36 || !clearOf(px, pz)) continue;
    const rot = [lean < 0.35 ? a * 0.5 : a * 0.06, (rnd() - 0.5) * 0.3, lean > 0.75 ? c * 0.45 : c * 0.05];
    headstone(px, pz, keep > 0.95 ? 5 : kind, stoneMats[mi], rot);
  }
  headstone(-25.6, -3.9, 0, mossy, [0.12, 0, 0.05]);                 // two old ones in under the wall
  headstone(-29.2, -4.0, 1, stoneDark, [-0.06, 0.1, -0.14]);

  // The new grave. JUNE HARROW, AGED 19: a pale stone, a mound not yet settled, flowers, a jar candle.
  const graveTex = texture(64, 80, (g, w, h) => {
    g.fillStyle = '#cfcdc1'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { const v = 190 + rnd() * 30; g.fillStyle = `rgb(${v},${v},${v * 0.95})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1); }
    g.strokeStyle = '#6a685e'; g.strokeRect(1.5, 1.5, w - 3, h - 3);
    g.fillStyle = '#0a0a0a'; g.textAlign = 'center';
    g.font = 'bold 25px monospace'; g.fillText('JUNE', w / 2, 24);
    g.font = 'bold 16px monospace'; g.fillText('HARROW', w / 2, 42);
    g.fillRect(20, 48, w - 40, 1);
    g.font = 'bold 15px monospace'; g.fillText('AGED 19', w / 2, 67);
  });
  const grave = new THREE.Group();
  grave.position.set(GRAVE.x, 0, GRAVE.z); grave.rotation.y = GRAVE.ry;
  {
    const add = (geo, m, x, y, z) => { const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, y, z); grave.add(mesh); return mesh; };
    const pale = mat(0xc4c2b6, { emissive: 0x0c0c0b });
    add(new THREE.BoxGeometry(1.16, 1.5, 0.16), pale, 0, 0.75, 0);
    add(new THREE.BoxGeometry(1.36, 0.12, 0.34), pale, 0, 0.06, 0);
    add(new THREE.PlaneGeometry(1.1, 1.375), new THREE.MeshStandardMaterial({ map: graveTex, emissiveMap: graveTex, emissive: 0x262626, roughness: 0.8 }), 0, 0.8, 0.083);
    const earth = mat(0x4a3826, { roughness: 1 });
    add(new THREE.BoxGeometry(0.95, 0.16, 1.9), earth, 0, 0.08, 1.2);
    add(new THREE.BoxGeometry(0.7, 0.1, 1.6), earth, 0, 0.2, 1.2);
    // Flowers laid on it: a bunch in paper, not a day old.
    add(new THREE.BoxGeometry(0.2, 0.06, 0.5), mat(0xd8d2c0), -0.08, 0.28, 0.62).rotation.y = 0.5;
    const stem = mat(0x3a5a2e), petals = [mat(0xe8e4d8, { emissive: 0x242420 }), mat(0xd8c860, { emissive: 0x201c08 }), mat(0xc86a7a, { emissive: 0x200a10 })];
    for (let i = 0; i < 9; i++) {
      const fx = -0.3 + (i % 3) * 0.09 + rnd() * 0.04, fz = 0.5 - Math.floor(i / 3) * 0.08 + rnd() * 0.04;
      add(new THREE.SphereGeometry(0.05, 5, 4), petals[i % 3], fx, 0.32 + rnd() * 0.04, fz);
    }
    add(new THREE.BoxGeometry(0.05, 0.03, 0.34), stem, 0.02, 0.29, 0.72).rotation.y = 0.5;
    // The jar.
    add(new THREE.CylinderGeometry(0.07, 0.07, 0.17, 8), new THREE.MeshStandardMaterial({ color: 0x8a2a1c, roughness: 0.3, emissive: 0x5a1a08 }), 0.72, 0.09, 0.3);
  }
  local.add(grave);
  solid(GRAVE.x - 0.4, GRAVE.x + 0.4, GRAVE.z - 0.55, GRAVE.z + 0.55);
  const JAR = V(GRAVE.x + Math.cos(GRAVE.ry) * 0.72 + gn[0] * 0.3, 0.24, GRAVE.z - Math.sin(GRAVE.ry) * 0.72 + gn[1] * 0.3);
  const jarFlame = glowSprite(halo, 0xffa040, 0.9, JAR.x, JAR.y, JAR.z, 0.3, 0.36);
  local.add(jarFlame);
  const jarLight = borrowLight(0xff9a48, 2.4, 5, 1.6);
  jarLight.position.set(JAR.x + gn[0] * 0.25, 0.45, JAR.z + gn[1] * 0.25);
  local.add(jarLight);

  // Long grass: tufts of a few blades each, thick among the stones, thin behind the chapel.
  {
    const pos = [[], [], []];                                    // dark, green, straw
    const inBuilding = (x, z) => (x < FRONT + 0.3 && x > VEST.x0 - 0.3 && z < ZS + 0.25 && z > ZN - 0.3) || (x < TOWER.x + TOWER.half + 0.9 && x > FRONT && Math.abs(z - TOWER.z) < 1.7);
    for (let x = FENCE - 0.5; x > -39; x -= 0.62) for (let z = -33; z < 34; z += 0.62) {
      const px = x + (rnd() - 0.5) * 0.6, pz = z + (rnd() - 0.5) * 0.6, keep = rnd(), size = 0.26 + rnd() * 0.36;
      const yard = pz > ZS && pz < 27.5 && px > -36.5;
      if (keep > (yard ? 0.62 : px < -36.5 || Math.abs(pz) > 28 ? 0.5 : 0.24)) continue;
      if (inBuilding(px, pz)) continue;
      const off = offPath(px, pz);
      if (off < 0.85) continue;
      if (Math.hypot(px - (GRAVE.x + gn[0] * 1.2), pz - (GRAVE.z + gn[1] * 1.2)) < 1.25) continue;
      const hgt = (off < 1.3 ? 0.5 : 1) * size * (px < -36.5 ? 1.5 : 1), n = 3 + Math.floor(rnd() * 3);
      for (let k = 0; k < n; k++) {
        const a = rnd() * 6.28, w = 0.03 + rnd() * 0.035, la = rnd() * 6.28, lean = 0.12 + rnd() * 0.3, h = hgt * (0.6 + rnd() * 0.7);
        const bx = px + (rnd() - 0.5) * 0.22, bz = pz + (rnd() - 0.5) * 0.22, kind = rnd(), out = pos[kind < 0.2 ? 2 : kind < 0.6 ? 1 : 0];
        const ax = bx - Math.cos(a) * w, az = bz - Math.sin(a) * w, cx = bx + Math.cos(a) * w, cz = bz + Math.sin(a) * w, tx = bx + Math.cos(la) * lean * h, tz = bz + Math.sin(la) * lean * h;
        out.push(ax, 0, az, cx, 0, cz, tx, h, tz, cx, 0, cz, ax, 0, az, tx, h, tz);     // a blade: one triangle, both faces
      }
    }
    [0x243a1e, 0x3a5a2c, 0x6a6a3a].forEach((color, i) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos[i], 3));
      geo.computeVertexNormals();
      local.add(new THREE.Mesh(geo, mat(color, { roughness: 1 })));
    });
  }

  b.build(local);

  // ---- June ----
  const fig = standingFigure({ glow: 0x8a8880, scale: 1.22 });
  local.add(fig);
  place.local.add(local);

  // ---- What happens here ----
  const st = {
    now: 0, tickAt: -1,
    hymnT: 0, waitT: 0,
    seenT: 0, awayT: 0, hidT: 0, was: 0,        // the figure among the stones
    bellT: -1, backT: 0,                        // seconds since the bell; since he had the scan
    bigAt: null, bigT: 0, bigSeenT: 0, stung: false, bigDone: false,
    openT: -1, winNear: 1,
  };
  const fx = [];                                // sounds and the like owed to the next tick: (c) => ...
  const eye = new THREE.Vector3(), tmp = new THREE.Vector3();
  const at = (x, z, y = 1.45) => eye.set(x, y, z);
  const combo = (hymns) => (hymns || '').split(',').map((n) => n[0]).join('');
  const roll = (prev) => {
    for (;;) {
      const rows = [0, 1, 2].map(() => { const d = 1 + Math.floor(Math.random() * 9); return d < 7 && Math.random() < 0.75 ? String(d * 100 + Math.floor(Math.random() * 100)) : String(d * 10 + Math.floor(Math.random() * 10)); });
      const text = rows.join(',');
      if (combo(text) !== combo(prev)) return text;
    }
  };
  const VDOOR = V(DOOR_X, 0, ZS + 1.2);
  const blocked = (x, z) => (x < FRONT + 0.8 && x > VEST.x0 - 0.8 && z < ZS + 0.8 && z > ZN - 0.8) || (x > -10.2 && x < -5.6 && z > -6.5 && z < 12)
    || Math.abs(x - FENCE) < 0.6 || x < -36 || x > 6 || Math.abs(z) > place.def.half + 6;
  // A point on the path about `far` metres back towards the gate from where he is.
  const backAlong = (lx, lz, far) => {
    let best = 0, m = 1e9;
    PATH.forEach(([x, z], i) => { const dd = (x - lx) ** 2 + (z - lz) ** 2; if (dd < m) { m = dd; best = i; } });
    let i = best, run = 0;
    while (i > 0 && (run < far || Math.hypot(PATH[i][0] - lx, PATH[i][1] - lz) < far - 0.6)) { run += Math.hypot(PATH[i][0] - PATH[i - 1][0], PATH[i][1] - PATH[i - 1][1]); i--; }
    return PATH[i];
  };
  const tollBell = (c) => {
    const h = c.hear(BELL), k = 1 / (1 + (h.dist * h.dist) / 1400), pan = h.pan * 0.5, a = c.audio;
    a.burst({ freq: 700, type: 'bandpass', q: 1.2, dur: 0.12, vol: 0.5 * k, pan });                     // the clapper landing
    a.thump(0.45 * k, pan);
    for (const [freq, vol, dur] of [[55, 0.2, 9], [110, 0.34, 8], [110.8, 0.2, 8], [220, 0.2, 6.5], [277, 0.11, 5], [330, 0.09, 4], [554, 0.045, 2.6], [831, 0.02, 1.4]]) a.tone({ freq, to: freq * 0.995, dur, vol: vol * k, pan, attack: 0.012 });
  };

  return {
    colliders,
    slot,
    slotStand: V(BOX.x + 0.2, 0, ZS + 1.7),
    bounds: { x0: -36.4, x1: 7.5, z0: -(place.def.half + 8), z1: place.def.half + 8 },
    buzzAt: V(WIN_X, 1.6, ZS), buzz: 0,
    follow: false,
    dropHint: 'Round the side, through the graveyard, to the vestry door.',
    targetLabel: 'Scan & leave it in the box',
    ground: (x, z) => (x > FENCE ? null : offPath(x, z) < 0.8 ? 'path' : 'grass'),
    debug: { st, SPOTS, PATH, BOARD, GRAVE, BELL, HOLE, WIN_X, fig, bell, padlock, combo, GATE_Z, FENCE },

    // The amber marker leads him in by the gate, and out by it again.
    waypoint(d, foot) { place.toLocal(tmp.copy(foot.pos)); return tmp.x > FENCE + 0.2 ? tmp.set(FENCE, 0, GATE_Z) : slot; },
    waypointBack(d, foot) { place.toLocal(tmp.copy(foot.pos)); return tmp.x < FENCE - 0.4 ? tmp.set(FENCE, 0, GATE_Z) : null; },

    locked: () => (sv.open ? null : 'Padlocked: try the combination'),
    onLocked(c) {
      c.subs.hint('A brass plate: "COMBINATION: SEE HYMN BOARD. First figure of each."', 8);
      c.ui.keypad({
        title: 'PARCEL BOX: PADLOCK', length: 3, hint: 'SEE HYMN BOARD. First figure of each.',
        onEnter: (code) => {
          if (sv.hymns && code === combo(sv.hymns)) { place.set('open', true); return true; }
          c.audio.burst({ freq: 150, dur: 0.16, vol: 0.7 }); c.audio.tone({ freq: 88, to: 58, dur: 0.22, vol: 0.3 });   // a dull clunk
          return false;
        },
      });
    },

    onShared(key, v) {
      if (key === 'hymns') { drawHymns(v); hymnTex.needsUpdate = true; }
      else if (key === 'open') {
        if (!v) return;
        st.openT = 0;
        fx.push((c) => { const h = c.hear(PAD); const k = 1 / (1 + (h.dist * h.dist) / 40); c.audio.burst({ freq: 3000, type: 'highpass', dur: 0.05, vol: 0.4 * k }); c.audio.burst({ freq: 1400, type: 'bandpass', q: 3, dur: 0.08, vol: 0.5 * k, when: 0.42 }); c.audio.thump(0.3 * k, h.pan, 0.42); });
      } else if (key === 'june') {
        st.seenT = 0; st.awayT = 0; st.hidT = 0;
        if (sv.big !== undefined) return;
        if (v === HIDDEN) { fig.vanish(); return; }
        const sp = SPOTS[v];
        if (!sp) return;
        fig.position.set(sp[0], 0, sp[1]); fig.show();
        // A soft low tone as she arrives: felt more than heard, from over where she now is.
        if (v > 0) fx.push((c) => { const h = c.hear(at(sp[0], sp[1])), k = 1 / (1 + (h.dist * h.dist) / 500); c.audio.tone({ freq: 73, to: 61, dur: 1.9, vol: 0.2 * k, attack: 0.3, pan: h.pan * 0.8 }); c.audio.tone({ freq: 110, to: 92, dur: 1.5, vol: 0.07 * k, attack: 0.4, pan: h.pan * 0.8 }); });
        fx.push((c) => fig.face(c.lx, c.lz));
      } else if (key === 'bell') {
        if (!v) return;
        st.bellT = 0;
        fx.push((c) => { tollBell(c); c.g.dread = Math.max(c.g.dread, 0.75); setTimeout(() => c.g.ray?.('chapelBell', true), 1900); });
      } else if (key === 'big') {
        if (v === 'gone') { st.bigDone = true; fig.vanish(); fx.push((c) => { if (st.stung) c.audio.vanish(); }); return; }
        const [x, z] = String(v).split(',').map(Number);
        st.bigAt = V(x, 0, z); st.bigT = 0; st.bigSeenT = 0;
        fig.position.set(x, 0, z); fig.show();
        fx.push((c) => fig.face(c.lx, c.lz));
      }
    },

    update(t) {
      const dt = Math.min(0.1, Math.max(0, t - st.now)); st.now = t;
      if (fx.length && t - st.tickAt > 1.5) fx.length = 0;        // (nobody here on foot to hear them)
      fig.update(dt);
      // Two candles: the one by the hymn board, the one in the jar.
      const f1 = 0.82 + 0.1 * Math.sin(t * 9.3) + 0.08 * Math.sin(t * 23.1 + 1), f2 = 0.78 + 0.14 * Math.sin(t * 11.7 + 2) * Math.sin(t * 3.1) + 0.08 * Math.sin(t * 27.3);
      candleLight.intensity = 3.2 * f1;
      hymnMat.emissive.setRGB(0.95 * f1, 0.8 * f1, 0.58 * f1);
      headMat.emissive.setRGB(f1, 0.9 * f1, 0.75 * f1);
      flame.scale.set(0.15, 0.22 + 0.06 * f1, 1);
      winGlow.material.opacity = 0.42 * f1 * st.winNear;
      jarLight.intensity = 2.6 * f2;
      jarFlame.material.opacity = 0.55 + 0.4 * f2;
      // The bell, once it has been set going: a few slow swings, dying away.
      if (st.bellT >= 0) {
        st.bellT += dt;
        bell.rotation.x = st.bellT < 22 ? 0.5 * Math.exp(-st.bellT / 5.5) * Math.sin(st.bellT * 2.5 + 1.1) : 0;
      }
      // The padlock, once it is open: it drops off the hasp; the lid lifts a hand's width.
      if (st.openT >= 0 && st.openT < 2) {
        st.openT += dt;
        const fall = Math.min(1, Math.max(0, st.openT - 0.12) / 0.42);
        padlock.position.set(PAD.x + 0.1 * fall, PAD.y - (PAD.y - 0.04) * fall * fall, PAD.z + 0.16 * fall);
        padlock.rotation.set(1.4 * fall, 0, 0.7 * fall);
        lid.rotation.x = -0.42 * smooth(st.openT, 0.5, 1.2);
      }
      // If he has gone (driven off) with her still standing on the path, she does not stay.
      if (st.bigAt && !st.bigDone && st.tickAt >= 0 && t - st.tickAt > 6) { st.bigDone = true; fig.vanish(); }
    },

    onDeliver(c) {
      place.set('bell', 1);
      while (fx.length) fx.shift()(c);          // (the bell on the very frame of the scan)
    },

    tick(c) {
      const { dt, d, lx, lz, audio, g } = c;
      st.tickAt = st.now;
      while (fx.length) fx.shift()(c);
      c.foot.drag = lx < FENCE && offPath(lx, lz) >= 0.8 ? 0.86 : 1;                 // the long grass
      st.winNear = 0.25 + 0.75 * smooth(Math.hypot(lx - WIN_X, lz - ZS), 3, 11);   // (close to, the glow would hide the board)

      // The hymn board. Alone the numbers stay as they are; with two they change every twenty
      // seconds, so one of them has to stand at the window and call them out.
      if (!sv.hymns) { st.waitT += dt; if (c.me === 0 || st.waitT > 2) place.set('hymns', roll('')); }
      else if (c.coop && c.me === 0 && !sv.open) { st.hymnT += dt; if (st.hymnT >= 20) { st.hymnT = 0; place.set('hymns', roll(sv.hymns)); } }

      // ---- Among the stones ----
      if (sv.june === undefined && lx < FENCE - 0.6 && d.stage !== 'done') place.set('june', 0);
      const j = sv.june;
      if (sv.big === undefined && j !== undefined) {
        const sp = SPOTS[j];
        if (sp) {
          const dist = Math.hypot(lx - sp[0], lz - sp[1]);
          const inView = c.sees(at(sp[0], sp[1]), 0.55);
          place.set('see' + c.me, inView);
          if (c.coop) { const rd = c.sees(BOARD, 0.8) && Math.hypot(lx - BOARD.x, lz - BOARD.z) < 14; if (!!sv['rd' + c.me] !== rd) place.set('rd' + c.me, rd); }
          if (c.sees(at(sp[0], sp[1]), 0.74) && c.foot.pitch > -0.7) {
            st.seenT += dt;
            if (st.seenT > 0.25) {
              if (sv.juneSeen !== j) { place.set('juneSeen', j); g.dread = Math.max(g.dread, 0.45 + 0.1 * j); }
              if (j >= 1) g.ray('chapelMove', true);                              // "She moved. ...She moved."
            }
          } else st.seenT = 0;
          // She can not be walked up to.
          if (dist < 3.6) {
            st.was = j;
            place.set('june', HIDDEN);
            audio.burst({ freq: 2600, type: 'highpass', dur: 0.22, vol: 0.3 }); audio.tone({ freq: 62, to: 30, dur: 0.8, vol: 0.3 });
            g.dread = Math.max(g.dread, 0.8);
          } else if (c.me === 0 && j < SPOTS.length - 1 && sv.juneSeen === j) {
            // Never while anyone can see her. A little over a second of looking elsewhere, and she
            // is at the next place: nearer the path, nearer the door.
            // (With two players she only moves while one of them has their eyes on the hymn board.)
            st.awayT = sv.see0 || (c.coop && sv.see1) ? 0 : c.coop && !sv.open && !(sv.rd0 || sv.rd1) ? st.awayT : st.awayT + dt;
            const nx = SPOTS[j + 1];
            if (st.awayT > 1.2 && !c.sees(at(nx[0], nx[1]), 0.5) && Math.hypot(lx - nx[0], lz - nx[1]) > 5) { place.set('june', j + 1); if (c.coop && !st.toldRd && !sv.open) { st.toldRd = true; c.subs.hint('Something moved among the stones while the board was being read.', 6); } }
          }
        } else if (j === HIDDEN && c.me === 0) {
          // Gone because he went at her: she is back, further off, once he has stopped looking for her.
          st.hidT += dt;
          if (st.hidT > 4) for (let k = st.was; k >= 0; k--) {
            const p = SPOTS[k];
            if (Math.hypot(lx - p[0], lz - p[1]) > 9 && !c.sees(at(p[0], p[1]), 0.5)) { place.set('juneSeen', -1); place.set('june', k); break; }
          }
        }
      }

      // ---- After the bell: she is on the path, between him and the lorry ----
      if (d.stage === 'back' && sv.bell) st.backT += dt;
      if (sv.big === undefined && sv.bell && d.stage === 'back' && st.backT > 1.5) {
        // Where he is looking, once he has turned from the door to the way back...
        const p = backAlong(lx, lz, 5);
        let spot = null;
        if (Math.hypot(p[0] - lx, p[1] - lz) > 3.8 && c.sees(at(p[0], p[1]), 0.84)) spot = p;
        else if (st.backT > 7 || Math.hypot(lx - VDOOR.x, lz - VDOOR.z) > 6.5) {
          // ...or, if he has gone some other way, or backwards: wherever he is facing.
          for (const far of [5, 4]) {
            place.toLocal(tmp.set(c.foot.pos.x - Math.sin(c.foot.yaw) * far, 0, c.foot.pos.z - Math.cos(c.foot.yaw) * far));
            if (!blocked(tmp.x, tmp.z)) { spot = [tmp.x, tmp.z]; break; }
          }
        }
        if (spot) place.set('big', `${spot[0].toFixed(2)},${spot[1].toFixed(2)}`);
      }
      if (st.bigAt && !st.bigDone) {
        const dist = Math.hypot(lx - st.bigAt.x, lz - st.bigAt.z), seen = c.sees(at(st.bigAt.x, st.bigAt.z), 0.6);
        st.bigT += dt;
        if (seen && !st.stung) {
          st.stung = true;
          const h = c.hear(st.bigAt);
          audio.sting(h.pan); audio.heartbeat(5, 0.75, 5.6);
          c.foot.shake = 1;
          g.dread = 1;
        }
        if (seen) st.bigSeenT += dt;
        if (st.bigSeenT > 1.2 || dist < 3 || st.bigT > 30 || d.stage === 'done') place.set('big', 'gone');
      }
    },
  };
}

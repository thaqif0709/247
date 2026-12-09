// The end of the night: Halloway Freight's north yard. A concrete apron under two sodium
// floodlights, a long shed with the company name on it, trailers parked up for the morning, and
// the dispatch cabin with its light on. The lorry pulls in and parks; the night is over.
//
// No real lights here: the floodlights are glowing lamps and pools of light painted on the
// ground (additive planes), so building the yard never changes the scene's light count.
import * as THREE from 'three';
import { ROAD_HALF } from './road.js';
import { seeded, texture, ribbon, smooth, kit, haloTexture, glowSprite } from './placekit.js';

const SHED_X = -30;     // local x of the shed's front wall (it faces the road)

export function buildDepot(place) {
  const local = new THREE.Group();
  const { colliders, mat, box, picture } = kit(local);
  const rnd = seeded(907);

  // The yard: old concrete in slabs, stained, opening out from the verge well before the gate.
  const slab = texture(64, 64, (g, w, h) => {
    g.fillStyle = '#5d5b55'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) { const v = 70 + rnd() * 40; g.fillStyle = `rgb(${v},${v},${v * 0.95})`; g.fillRect(rnd() * w, rnd() * h, 1, 1); }
    g.fillStyle = '#3b3a36'; g.fillRect(0, 0, w, 1); g.fillRect(0, 0, 1, h);              // the joints
    for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(30,28,24,0.35)'; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 4 + rnd() * 9, 2 + rnd() * 5, rnd() * 3, 0, 7); g.fill(); }   // oil
  });
  slab.wrapS = slab.wrapT = THREE.RepeatWrapping;
  const { verge } = place, { s0, s1 } = place.zone;
  const depth = (s) => -ROAD_HALF - 30 * smooth(s, verge.s0, s0 - 4) * (1 - smooth(s, s1 + 2, verge.s1));
  place.group.add(new THREE.Mesh(ribbon(verge.s0, verge.s1, depth, -ROAD_HALF + 0.3, -0.012, 2), mat(0x8d8a82, { map: slab, roughness: 1 })));

  // The shed: corrugated sides, a shallow roof, three roller doors, the name across the top.
  const corr = texture(64, 64, (g, w, h) => {
    for (let x = 0; x < w; x++) { const v = 64 + Math.round(20 * Math.sin((x / 6) * Math.PI * 2)); g.fillStyle = `rgb(${v},${v + 6},${v + 10})`; g.fillRect(x, 0, 1, h); }
    for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(110,60,30,${0.2 + rnd() * 0.3})`; g.fillRect(rnd() * w, rnd() * h, 1, 4 + rnd() * 14); }
  });
  corr.wrapS = corr.wrapT = THREE.RepeatWrapping; corr.repeat.set(10, 1);
  const shedMat = mat(0x9aa0a4, { map: corr, roughness: 0.75, metalness: 0.2 });
  const dark = mat(0x2c2f31);
  const L = 54, D = 22, H = 8;
  box(D, H, L, shedMat, SHED_X - D / 2, H / 2, -4, true);
  box(D + 1.2, 0.4, L + 1.2, dark, SHED_X - D / 2, H + 0.2, -4);
  const door = texture(32, 64, (g, w, h) => {
    for (let y = 0; y < h; y += 3) { g.fillStyle = y % 6 ? '#55595b' : '#494d4f'; g.fillRect(0, y, w, 3); }
    g.fillStyle = '#c8a028'; for (let x = 0; x < w; x += 8) g.fillRect(x, h - 4, 4, 4);   // hazard paint along the foot
  });
  for (const z of [-20, -6, 8]) {
    picture(7, 5.6, door, SHED_X + 0.03, 2.8, z, Math.PI / 2, 0x0a0a0a);
    box(0.35, 0.4, 7.6, dark, SHED_X + 0.1, 5.8, z);
  }
  const sign = texture(512, 64, (g, w, h) => {
    g.fillStyle = '#16304a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e9edf0'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 40px "Arial Black", Impact, sans-serif'; g.fillText('HALLOWAY FREIGHT', w / 2, h / 2 - 4);
    g.fillStyle = '#d4a52c'; g.fillRect(0, h - 7, w, 7);
    for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(22,48,74,${0.3 + rnd() * 0.5})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 4, 1); }
  });
  picture(22, 2.75, sign, SHED_X + 0.05, H - 1.2, -4, Math.PI / 2, 0x3a3a3a);

  // The dispatch cabin by the gate: a portable office up on blocks, its window lit. Somebody
  // is in there with the radio. The blind is half down.
  const CX = -14, CZ = 21;
  const cabinMat = mat(0x8f8a6e);
  box(3, 2.6, 7, cabinMat, CX - 1.5, 1.6, CZ, true);
  box(3.3, 0.15, 7.3, dark, CX - 1.5, 2.95, CZ);
  for (const dz of [-3, 3]) box(0.4, 0.3, 0.4, mat(0x555555), CX - 1.5, 0.15, CZ + dz);
  const win = texture(32, 24, (g, w, h) => {
    g.fillStyle = '#ffd98a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#c9a050'; for (let y = 0; y < 11; y += 2) g.fillRect(0, y, w, 1);   // the blind
    g.fillStyle = '#6b5530'; g.fillRect(0, 0, w, 1); g.fillRect(0, 11, w, 1);
    g.fillStyle = 'rgba(70,50,30,0.8)'; g.fillRect(18, 14, 7, 10);                       // a chair back, a kettle, a coat
  });
  const lit = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.1), new THREE.MeshBasicMaterial({ map: win, color: new THREE.Color(1.6, 1.4, 1.1) }));
  lit.position.set(CX + 0.02, 1.9, CZ - 1.2); lit.rotation.y = Math.PI / 2;
  local.add(lit);
  const dispatch = texture(128, 24, (g, w, h) => { g.fillStyle = '#d8d2c0'; g.fillRect(0, 0, w, h); g.fillStyle = '#16304a'; g.font = 'bold 15px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('DISPATCH', w / 2, h / 2 + 1); });
  picture(2.2, 0.42, dispatch, CX + 0.03, 2.6, CZ + 1.4, Math.PI / 2, 0x202020);

  // Trailers parked up for the morning run, nose to the shed.
  const trailerMat = mat(0xb9bdbf, { roughness: 0.7 });
  const stripe = mat(0x16304a);
  for (const [z, ang] of [[-24, 0.05], [-16, -0.02], [-8, 0.03]]) {
    const t = new THREE.Group();
    const b = new THREE.Mesh(new THREE.BoxGeometry(12.5, 3.6, 2.5), trailerMat); b.position.y = 2.4; t.add(b);
    const s = new THREE.Mesh(new THREE.BoxGeometry(12.52, 0.35, 2.52), stripe); s.position.y = 1.3; t.add(s);
    for (const x of [3.5, 4.8]) for (const zz of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.35, 10), dark); w.rotation.x = Math.PI / 2; w.position.set(x, 0.5, zz * 1.05); t.add(w); }
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.2, 2.2), dark); leg.position.set(-4, 0.6, 0); t.add(leg);
    t.position.set(SHED_X + 7.5, 0, z); t.rotation.y = ang;
    local.add(t);
    colliders.push({ x0: SHED_X + 1, x1: SHED_X + 14, z0: z - 1.4, z1: z + 1.4 });
  }

  // Chain-link fence round the back and the far end; the gate end is open for the night.
  const mesh = texture(16, 16, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(160,170,170,0.9)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h); g.moveTo(w, 0); g.lineTo(0, h); g.stroke(); });
  mesh.wrapS = mesh.wrapT = THREE.RepeatWrapping;
  const fenceRun = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0), m = mesh.clone(); m.repeat.set(len / 0.5, 2.4 / 0.5); m.needsUpdate = true;
    const f = new THREE.Mesh(new THREE.PlaneGeometry(len, 2.4), new THREE.MeshBasicMaterial({ map: m, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, color: 0x8a9294 }));
    f.position.set((x0 + x1) / 2, 1.2, (z0 + z1) / 2); f.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
    local.add(f);
    for (let i = 0; i <= Math.ceil(len / 3); i++) { const k = i / Math.ceil(len / 3); box(0.08, 2.5, 0.08, dark, x0 + (x1 - x0) * k, 1.25, z0 + (z1 - z0) * k); }
  };
  fenceRun(-6, -40, SHED_X + 1, -40);
  fenceRun(-6, 34, CX + 0.5, 34);

  // Two floodlights on tall poles. Lamps that glow, haze in the rain, pools on the wet concrete.
  const halo = haloTexture(), pool = haloTexture([[0, 0.55], [0.5, 0.22], [1, 0]]);
  const SODIUM = 0xffa748;
  for (const [x, z] of [[-11, -14], [-11, 14]]) {
    box(0.22, 11, 0.22, dark, x, 5.5, z);
    box(1.2, 0.3, 0.6, dark, x + 0.5, 11, z);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(1, 0.12, 0.5), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.7, 0.8) }));
    lamp.position.set(x + 0.5, 10.82, z); local.add(lamp);
    local.add(glowSprite(halo, SODIUM, 0.9, x + 0.5, 10.7, z, 3.4, 3.4));
    local.add(glowSprite(halo, SODIUM, 0.16, x + 1, 6, z, 9, 12, true));
    const p = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), new THREE.MeshBasicMaterial({ map: pool, color: SODIUM, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
    p.rotation.x = -Math.PI / 2; p.position.set(x + 2, 0.03, z); local.add(p);
  }
  place.local.add(local);

  return {
    colliders,
    bounds: { x0: SHED_X + 1, x1: 7.5, z0: -40, z1: 34 },
    buzz: 0, buzzAt: new THREE.Vector3(),
    slot: new THREE.Vector3(), slotStand: new THREE.Vector3(),
    update() {},
  };
}

// Night 1, second drop: Ashby House. A derelict timber house set back from the road behind a
// field of grass nobody has cut in years. The lorry stops on the verge; the parcel is walked
// up a trodden path to the porch.
//
// Everything is in the place's local frame (see places.js): the road runs along z at x = 0,
// the verge is at negative x, and the house front faces +x.
import * as THREE from 'three';
import { ROAD_HALF } from './road.js';
import { Batch } from './batch.js';
import { seeded, texture, ribbon, smooth, kit, haloTexture, glowSprite, limbGeo, apparition, borrowLight, standingFigure } from './placekit.js';

const HF = -38;                    // local x of the front wall
const PORCH = HF + 2.4;            // the porch's front edge
const FENCE = -12.3;               // the picket fence along the back of the verge
const PATH = { x0: -10.6, x1: PORCH + 0.2, z0: 9.5, z1: 1.2 };
const FIELD = { x0: HF - 9, x1: FENCE + 0.5, z0: -13.5, z1: 21.5 };

// The trodden path: where it is (z) at a given x.
export function pathZ(x) {
  const t = Math.min(1, Math.max(0, (PATH.x0 - x) / (PATH.x0 - PATH.x1)));
  return PATH.z0 + (PATH.z1 - PATH.z0) * t + 1.5 * Math.sin(t * Math.PI * 2);
}

// ---- Tall grass ------------------------------------------------------------------------------
// One instanced tuft of long blades. It sways in the wind, and parts round anything that pushes
// through it: `push` holds three such things, each (x, z, radius, strength) in world coordinates.
function tallGrass(spots, rnd) {
  const pos = [], col = [], c = new THREE.Color();
  const tri = (a, b, d, ca, cb, cd) => {
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, d.x, d.y, d.z);
    for (const k of [ca, cb, cd]) { c.set(k); col.push(c.r, c.g, c.b); }
  };
  const ROOT = 0x161c0c, MID = 0x4a5226, TIP = 0xa39f72;
  const BLADES = 7;
  for (let i = 0; i < BLADES; i++) {
    const a = (i / BLADES) * 6.28 + rnd(), cs = Math.cos(a), sn = Math.sin(a);
    const h = 1.5 * (0.62 + rnd() * 0.38), out = 0.36 * (0.3 + rnd() * 0.7), w = 0.05 + rnd() * 0.035;
    const at = (r, y, k) => [new THREE.Vector3(cs * r - sn * w * k, y, sn * r + cs * w * k), new THREE.Vector3(cs * r + sn * w * k, y, sn * r - cs * w * k)];
    const [b0, b1] = at(0.07, 0, 1), [m0, m1] = at(0.07 + out * 0.4, h * 0.58, 0.8);
    const top = new THREE.Vector3(cs * (0.07 + out), h, sn * (0.07 + out));
    tri(b0, b1, m1, ROOT, ROOT, MID); tri(b0, m1, m0, ROOT, MID, MID); tri(m0, m1, top, MID, MID, TIP);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const wind = { value: 0 };
  const push = [new THREE.Vector4(0, 0, 1, 0), new THREE.Vector4(0, 0, 1, 0), new THREE.Vector4(0, 0, 1, 0)];
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWind = wind;
    shader.uniforms.uPush = { value: push };
    shader.vertexShader = 'uniform float uWind;\nuniform vec4 uPush[3];\n' + shader.vertexShader.replace('#include <project_vertex>', `
      vec4 gw = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        gw = instanceMatrix * gw;
        vec3 root = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
      #else
        vec3 root = modelMatrix[3].xyz;
      #endif
      gw = modelMatrix * gw;
      float hh = max(gw.y, 0.0), bend = hh * hh;
      // Wind and rain: the tops move, the roots stay put; gusts travel across the field.
      float ph = root.x * 0.31 + root.z * 0.23;
      float gust = 0.55 + 0.45 * sin(uWind * 0.6 + ph * 0.15);
      gw.x += (sin(uWind * 1.9 + ph) * 0.075 + sin(uWind * 5.3 + ph * 2.3) * 0.02) * bend * gust;
      gw.z += cos(uWind * 1.4 + ph * 1.7) * 0.05 * bend * gust;
      // Pushed aside, and down, by whatever is wading through.
      for (int i = 0; i < 3; i++) {
        vec2 away = root.xz - uPush[i].xy;
        float dist = length(away);
        float k = uPush[i].w * (1.0 - smoothstep(uPush[i].z * 0.3, uPush[i].z, dist));
        gw.xz += (away / max(dist, 0.05)) * k * hh * 0.6;
        gw.y -= k * hh * 0.35;
      }
      vec4 mvPosition = viewMatrix * gw;
      gl_Position = projectionMatrix * mvPosition;`);
  };
  // In bands across the field, so that the ones out of view (or behind him) are not drawn.
  const group = new THREE.Group();
  const dummy = new THREE.Object3D(), tint = new THREE.Color();
  const BANDS = 5, x0 = Math.min(...spots.map((p) => p[0])), x1 = Math.max(...spots.map((p) => p[0])) + 0.01;
  for (let k = 0; k < BANDS; k++) {
    const list = spots.filter((p) => Math.floor(((p[0] - x0) / (x1 - x0)) * BANDS) === k);
    if (!list.length) continue;
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach(([x, z, sc, sy], i) => {
      dummy.position.set(x, -0.03, z);
      dummy.rotation.set(0, rnd() * 6.28, 0);
      dummy.scale.set(sc, sc * sy, sc);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, tint.setScalar(0.7 + rnd() * 0.6));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    mesh.boundingSphere.radius += 1.5;   // (the shader moves the blades about)
    mesh.layers.set(1);                  // not drawn in the mirrors (as for the rest of the greenery)
    mesh.renderOrder = 2;
    group.add(mesh);
  }
  return { mesh: group, wind, push, count: spots.length, tris: spots.length * BLADES * 3 };

}

export function buildAshbyHouse(place) {
  const local = new THREE.Group();
  const { colliders, mat, box, solid, picture } = kit(local);
  const rnd = seeded(113);
  const b = new Batch();
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // ---- The verge: a strip of mud and gravel where a lorry can stand ----
  const mudTex = texture(64, 64, (g) => {
    g.fillStyle = '#3a3428'; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 520; i++) { const v = 36 + rnd() * 60; g.fillStyle = `rgb(${v},${v * 0.9},${v * 0.72})`; g.fillRect(rnd() * 64, rnd() * 64, 1 + rnd() * 2, 1 + rnd() * 2); }
    for (let i = 0; i < 10; i++) { g.fillStyle = 'rgba(12,14,12,0.5)'; g.fillRect(rnd() * 64, rnd() * 64, 4 + rnd() * 10, 2 + rnd() * 3); }   // standing water in the ruts
  });
  mudTex.wrapS = mudTex.wrapT = THREE.RepeatWrapping;
  const { verge } = place, { s0, s1 } = place.zone;
  const depth = (s) => -ROAD_HALF - 7.4 * smooth(s, verge.s0, s0 - 4) * (1 - smooth(s, s1 + 2, verge.s1));
  place.group.add(new THREE.Mesh(ribbon(verge.s0, verge.s1, depth, -ROAD_HALF + 0.3, -0.012, 2), mat(0x8a8474, { map: mudTex, roughness: 1 })));

  // ---- The path, and the field it crosses ----
  const strawTex = texture(32, 32, (g) => {
    g.fillStyle = '#7a7352'; g.fillRect(0, 0, 32, 32);
    for (let i = 0; i < 240; i++) { const v = 110 + rnd() * 90; g.fillStyle = `rgb(${v},${v * 0.92},${v * 0.6})`; g.fillRect(rnd() * 32, rnd() * 32, 1 + rnd() * 4, 1); }
    for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(20,18,12,0.6)'; g.fillRect(rnd() * 32, rnd() * 32, 2, 2); }
  });
  strawTex.wrapS = strawTex.wrapT = THREE.RepeatWrapping;
  {
    const pos = [], uv = [], idx = [], N = 40;
    for (let i = 0; i <= N; i++) {
      const x = PATH.x0 + 1.2 + ((PATH.x1 - PATH.x0 - 1.2) * i) / N, z = pathZ(x), w = 0.55 + 0.12 * Math.sin(i * 1.7);
      pos.push(x, 0.0, z - w, x, 0.0, z + w);
      uv.push(0, i * 0.6, 1, i * 0.6);
    }
    for (let i = 0; i < N; i++) { const p = i * 2; idx.push(p, p + 2, p + 1, p + 1, p + 2, p + 3); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    local.add(new THREE.Mesh(geo, mat(0xc8c0a0, { map: strawTex, roughness: 1, side: THREE.DoubleSide, emissive: 0x0b0b08 })));
  }
  // Tufts on a jittered grid: left off the path, the porch and the house, thinner far from
  // the path where the torch never properly reaches.
  const spots = [];
  const STEP = 0.56;
  for (let x = FIELD.x0; x < FIELD.x1; x += STEP) for (let z = FIELD.z0; z < FIELD.z1; z += STEP) {
    const px = x + (rnd() - 0.5) * STEP, pz = z + (rnd() - 0.5) * STEP, keep = rnd(), sc = 0.85 + rnd() * 0.45, sy = 0.78 + rnd() * 0.42;
    const off = Math.abs(pz - pathZ(px));
    if (px > PATH.x1 - 0.3 && off < 0.78) continue;                              // the path
    if (px < PORCH + 0.25 && px > HF - 8.3 && Math.abs(pz) < 5.3) continue;      // the house and its porch
    if (px < HF + 0.1 && Math.abs(pz) < 4.4) continue;
    if (off > 5 && keep < 0.55) continue;
    if (px < HF - 0.5 && keep < 0.6) continue;                                   // beside and behind the house
    spots.push([px, pz, sc, off < 1.15 ? sy * 0.55 : sy]);                       // beaten down at the path's edges
  }
  const grass = tallGrass(spots, rnd);
  local.add(grass.mesh);

  // ---- The picket fence along the verge, and the gate that no longer shuts ----
  const paint = mat(0xa39f90), paintDark = mat(0x6e6a5e), wood = mat(0x3a3128), woodGrey = mat(0x56524a);
  const rust = mat(0x6a3c22, { roughness: 0.85 }), black = mat(0x050607, { roughness: 0.35 });
  const gateZ = pathZ(FENCE), GATE = [gateZ - 0.85, gateZ + 0.85];
  for (let z = FIELD.z0; z < FIELD.z1; z += 0.24) {
    if (z > GATE[0] && z < GATE[1]) continue;
    const gone = rnd() < 0.16, h = 0.85 + rnd() * 0.25, lean = (rnd() - 0.5) * (rnd() < 0.2 ? 0.7 : 0.12);
    if (gone) continue;
    b.box(0.025, h, 0.09, rnd() < 0.7 ? paint : paintDark, FENCE + (rnd() - 0.5) * 0.03, h / 2 - 0.02, z, [lean, 0, (rnd() - 0.5) * 0.1]);
  }
  for (const [za, zb] of [[FIELD.z0, GATE[0]], [GATE[1], FIELD.z1]]) {
    for (const y of [0.3, 0.72]) b.box(0.04, 0.07, zb - za, woodGrey, FENCE - 0.03, y, (za + zb) / 2, [0, 0, 0]);
    for (let z = za; z <= zb + 0.01; z += (zb - za) / Math.round((zb - za) / 2.6)) b.box(0.1, 1.05, 0.1, woodGrey, FENCE - 0.05, 0.5, z);
    solid(FENCE - 0.12, FENCE + 0.06, za, zb);
  }
  {   // the gate, hanging open on one hinge into the field
    const M = new THREE.Matrix4().makeTranslation(FENCE - 0.05, 0, GATE[1]).multiply(new THREE.Matrix4().makeRotationY(-1.15)).multiply(new THREE.Matrix4().makeRotationX(-0.09));
    const part = (w, h, d, m, x, y, z) => b.add(new THREE.BoxGeometry(w, h, d).translate(x, y, z).applyMatrix4(M), m);
    for (let i = 0; i < 6; i++) part(0.025, 0.95 - (i % 2) * 0.08, 0.09, paint, 0, 0.5, -0.14 - i * 0.24);
    for (const y of [0.3, 0.75]) part(0.04, 0.06, 1.5, woodGrey, -0.03, y, -0.75);
  }
  // The letterbox by the gate: the one thing out here with a name on it.
  {
    const mx = FENCE + 0.75, mz = GATE[1] + 0.75;
    b.box(0.09, 1.15, 0.09, woodGrey, mx, 0.55, mz, [0.06, 0, -0.08]);
    b.box(0.5, 0.24, 0.2, rust, mx + 0.03, 1.2, mz, [0, 0.12, -0.05]);
    b.add(new THREE.CylinderGeometry(0.1, 0.1, 0.5, 8, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), rust, mx + 0.03, 1.31, mz, [0, 0.12, -0.05]);
    b.box(0.02, 0.2, 0.03, mat(0x8a2a20), mx + 0.2, 1.42, mz + 0.12);                    // the flag, up
    b.box(0.02, 0.05, 0.09, mat(0x8a2a20), mx + 0.2, 1.5, mz + 0.15);
    const name = texture(48, 14, (g, w, h) => {
      g.fillStyle = '#7a4a2a'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#d8d0b4'; g.font = 'bold 11px monospace'; g.textAlign = 'center'; g.fillText('ASHBY', w / 2, 11);
      for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(106,60,34,0.7)'; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1); }
    });
    picture(0.4, 0.12, name, mx + 0.29, 1.2, mz + 0.03, Math.PI / 2 + 0.12, 0x2a2a2a);
    solid(mx - 0.1, mx + 0.3, mz - 0.14, mz + 0.14);
  }

  // ---- The house ----
  const W = 10, D = 8, H = 5.4, RISE = 2.3;
  const boards = texture(64, 64, (g, w, h) => {
    g.fillStyle = '#4a463e'; g.fillRect(0, 0, w, h);                              // bare grey weatherboard
    // What paint is left: big flakes of it, more under the eaves than at the foot.
    for (let i = 0; i < 150; i++) {
      const y = Math.pow(rnd(), 1.5) * h, x = rnd() * w, v = 150 + rnd() * 50;
      g.fillStyle = `rgba(${v},${v - 6},${v - 28},${0.55 + rnd() * 0.45})`;
      g.fillRect(x, Math.floor(y / 8) * 8 + 1, 3 + rnd() * 12, 6);
    }
    for (let y = 0; y < h; y += 8) { g.fillStyle = '#17150f'; g.fillRect(0, y, w, 1); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, y + 1, w, 1); }   // the lap of each board
    for (let i = 0; i < 14; i++) { g.fillStyle = 'rgba(24,26,16,0.45)'; g.fillRect(rnd() * w, h * 0.45 + rnd() * h * 0.3, 2 + rnd() * 3, h * 0.5); }      // damp and moss, rising
    for (let i = 0; i < 8; i++) { g.fillStyle = '#0c0b08'; g.fillRect(rnd() * w, Math.floor(rnd() * 8) * 8, 5 + rnd() * 9, 8); }                           // boards gone
  });
  boards.wrapS = boards.wrapT = THREE.RepeatWrapping;
  boards.repeat.set(2.5, 2.2);
  const wall = mat(0xb4b0a4, { map: boards });
  const cx = HF - D / 2;
  box(D, H, W, wall, cx, H / 2, 0);
  b.box(D + 0.16, 0.35, W + 0.16, mat(0x2e2c26), cx, 0.17, 0);                        // the brick footing
  // Gable ends.
  {
    const p = [], n = [];
    for (const z of [-W / 2, W / 2]) {
      const s = Math.sign(z), a = [HF - D, H, z], c = [HF, H, z], top = [cx, H + RISE, z];
      p.push(...(s > 0 ? [...c, ...top, ...a] : [...a, ...top, ...c]));
      for (let i = 0; i < 3; i++) n.push(0, 0, s);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0.5, 0.5, 1, 0, 0, 0, 0.5, 0.5, 1, 0], 2));
    b.add(geo, wall);
  }
  // The roof: slates, a good many slipped, and a hole where the rain has had its way.
  const slateTex = texture(32, 32, (g, w, h) => {
    g.fillStyle = '#2a2c2e'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) for (let x = (y / 4) % 2 * 3; x < w; x += 6) { const v = 34 + rnd() * 26; g.fillStyle = rnd() < 0.1 ? '#0a0a0a' : `rgb(${v},${v + 2},${v + 5})`; g.fillRect(x, y, 5, 3); }
    for (let i = 0; i < 12; i++) { g.fillStyle = 'rgba(40,52,30,0.5)'; g.fillRect(rnd() * w, rnd() * h, 3 + rnd() * 5, 2); }
  });
  slateTex.wrapS = slateTex.wrapT = THREE.RepeatWrapping; slateTex.repeat.set(2, 5);
  const slate = mat(0xb0b0b0, { map: slateTex, roughness: 0.6 });
  const ang = Math.atan(RISE / (D / 2)), SL = Math.hypot(RISE, D / 2) + 0.45;
  for (const side of [1, -1]) {
    const m = box(SL, 0.1, W + 0.9, slate, cx + side * (D / 4 + 0.19), H + RISE / 2 - 0.06, 0);
    m.rotation.z = -side * ang;
  }
  b.box(0.2, 0.14, W + 0.9, mat(0x1c1c1c), cx, H + RISE + 0.06, 0);                    // the ridge
  b.box(1.5, 0.05, 1.9, black, cx + 2.05, H + RISE - 2.05 * Math.tan(ang) + 0.06, -2.7, [0, 0, -ang]);    // the hole
  for (const [dx, dz, r] of [[1.5, -1.8, 0.3], [2.5, -3.5, -0.4], [2.9, -2.2, 0.9]]) b.box(0.5, 0.03, 0.34, slate, cx + dx, H + RISE - dx * Math.tan(ang) + 0.1, dz, [0.2, r, -ang]);   // slipped slates round it
  b.box(0.7, 2.2, 0.7, mat(0x4a3028), cx - 1.2, H + RISE - 0.2, 3.2);                  // chimney
  b.box(0.85, 0.12, 0.85, mat(0x2e2420), cx - 1.2, H + RISE + 0.9, 3.2);
  b.box(0.05, 0.14, W + 0.9, woodGrey, HF + 0.42, H - 0.2, 0, [0.012, 0, 0]);          // the gutter, coming away at one end
  b.box(0.07, 2.6, 0.07, woodGrey, HF + 0.3, H - 1.6, -W / 2 + 0.2, [0.1, 0, 0.16]);   // its downpipe, adrift

  // Windows. Dark glass in pale frames; what is behind them is anyone's guess.
  const glass = mat(0x040506, { roughness: 0.12, metalness: 0.4 });
  const frame = (y, z, w, h) => {
    b.box(0.06, h, w, glass, HF + 0.01, y, z);
    for (const s of [-1, 1]) { b.box(0.1, h + 0.16, 0.1, paint, HF + 0.04, y, z + s * (w / 2 + 0.03)); b.box(0.1, 0.1, w + 0.2, paint, HF + 0.04, y + s * (h / 2 + 0.03), z); }
    b.box(0.07, h, 0.05, paintDark, HF + 0.045, y, z); b.box(0.07, 0.05, w, paintDark, HF + 0.045, y + 0.08, z);
    b.box(0.16, 0.06, w + 0.3, paint, HF + 0.08, y - h / 2 - 0.08, z);                 // sill
  };
  const UP_Y = 4.0, UP_Z = [-2.5, 2.5];
  for (const z of UP_Z) frame(UP_Y, z, 1.0, 1.35);
  frame(1.55, -2.5, 1.15, 1.35);
  frame(1.55, 3.55, 0.8, 1.35);
  for (const [y, r] of [[1.2, 0.14], [1.6, -0.1], [1.95, 0.05]]) b.box(0.03, 0.17, 1.6, woodGrey, HF + 0.1, y, -2.5, [r, 0, 0]);   // one boarded up
  b.box(0.02, 0.9, 0.28, mat(0x8a8474), HF + 0.06, 1.75, 3.3, [0.05, 0, 0]);           // what is left of a curtain
  // A shutter that hangs by one hinge, upstairs.
  b.box(0.04, 1.35, 0.5, paintDark, HF + 0.07, UP_Y - 0.12, UP_Z[0] - 0.86, [0.22, 0, 0]);
  b.box(0.04, 1.35, 0.5, paintDark, HF + 0.07, UP_Y, UP_Z[1] + 0.8);

  // The upstairs window on the right: a light, when there should not be one; later, her.
  const paneTex = (withFigure) => texture(24, 32, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#d8a450'); grd.addColorStop(1, '#8a5a22');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(70,40,12,0.55)'; for (let x = 0; x < 6; x += 2) { g.fillRect(x, 0, 1, h - 6 - x * 2); g.fillRect(w - 1 - x, 0, 1, h - 12 + x); }   // rags of curtain
    if (withFigure) {
      // Close to the glass: white dress, arms down, and long black hair where a face should be.
      g.fillStyle = '#f2efe4'; g.beginPath(); g.moveTo(7, h); g.lineTo(8, 15); g.lineTo(16, 15); g.lineTo(17, h); g.fill();
      g.fillStyle = '#d6d0c4'; g.fillRect(6, 16, 2, 13); g.fillRect(16, 16, 2, 13);
      g.fillStyle = '#060608'; g.fillRect(8, 6, 8, 5); g.fillRect(9, 5, 6, 2); g.fillRect(8, 10, 8, 10); g.fillRect(7, 12, 1, 9); g.fillRect(16, 12, 1, 9);
    }
    g.fillStyle = '#17120a'; g.fillRect(w / 2 - 1, 0, 2, h); g.fillRect(0, 12, w, 2);    // glazing bars
  });
  const litTex = paneTex(false), figTex = paneTex(true);
  const WINDOW = V(HF + 0.06, UP_Y, UP_Z[1]);
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.35), new THREE.MeshBasicMaterial({ map: litTex, color: new THREE.Color(1.5, 1.3, 0.9), fog: false }));
  pane.position.copy(WINDOW); pane.rotation.y = Math.PI / 2;
  local.add(pane);
  pane.dispose = () => { litTex.dispose(); figTex.dispose(); };   // only one is on the material when the place is thrown away
  // Her, close up to the glass, from the waist up: she fills the window.
  const fig = apparition({ w: 0.95, h: 1.3, tint: 0xd8dcd4 });
  fig.group.position.set(WINDOW.x + 0.02, UP_Y - 0.02, UP_Z[1]); fig.group.rotation.y = Math.PI / 2;
  local.add(fig.group);
  const halo = haloTexture();
  const paneGlow = glowSprite(halo, 0xd89040, 0.55, WINDOW.x + 0.3, UP_Y, UP_Z[1], 4.2, 4.2);
  local.add(paneGlow);

  // The porch: boards, four posts (one has let go), a roof that sags to one side.
  const deckTex = texture(32, 32, (g, w, h) => {
    g.fillStyle = '#4e483c'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 4) { g.fillStyle = `rgba(${90 + rnd() * 50},${84 + rnd() * 44},${66 + rnd() * 30},0.5)`; g.fillRect(x, 0, 3, h); g.fillStyle = '#14120e'; g.fillRect(x + 3, 0, 1, h); }
    for (let i = 0; i < 5; i++) { g.fillStyle = '#0a0906'; g.fillRect(Math.floor(rnd() * 8) * 4, rnd() * h, 3, 4 + rnd() * 8); }
  });
  deckTex.wrapS = deckTex.wrapT = THREE.RepeatWrapping; deckTex.repeat.set(1, 4);
  const PZ = 4.2;
  box(PORCH - HF, 0.14, PZ * 2, mat(0xb0a890, { map: deckTex }), (HF + PORCH) / 2, 0.02, 0);
  b.box(0.5, 0.1, 1.5, woodGrey, PORCH + 0.25, -0.01, PATH.z1);                         // the step
  for (const [z, lean] of [[-4.0, 0], [-1.5, 0.03], [3.0, 0.32], [4.05, -0.02]]) {
    const hgt = lean > 0.2 ? 2.2 : 2.62;
    b.box(0.13, hgt, 0.13, paint, PORCH - 0.12 + (lean > 0.2 ? 0.18 : 0), hgt / 2 + 0.05, z, [lean > 0.2 ? 0.14 : 0, 0, lean]);
    solid(PORCH - 0.2, PORCH - 0.04, z - 0.08, z + 0.08);
  }
  for (const z of [-2.75, -0.2]) b.box(0.04, 0.05, 2.4, woodGrey, PORCH - 0.12, 0.95, z + (z > -1 ? 0.9 : 0), [0.03, 0, 0]);   // what rail is left
  for (let z = -3.9; z < -1.6; z += 0.26) if (rnd() > 0.25) b.box(0.03, 0.85, 0.03, paint, PORCH - 0.12, 0.5, z, [(rnd() - 0.5) * 0.2, 0, 0]);
  solid(PORCH - 0.18, PORCH - 0.06, -4.0, -1.5);
  const porchRoof = box(PORCH - HF + 0.5, 0.09, PZ * 2 + 0.7, slate, (HF + PORCH) / 2 + 0.2, 2.72, 0);
  porchRoof.rotation.set(-0.045, 0, -0.16);
  b.box(0.06, 0.2, PZ * 2 + 0.7, paintDark, PORCH + 0.42, 2.5, 0, [-0.045, 0, 0]);
  for (let i = 0; i < 7; i++) b.box(0.03, 0.2 + rnd() * 0.5, 0.06 + rnd() * 0.1, paintDark, PORCH + 0.43, 2.3 - rnd() * 0.15 - i * 0.012, 1.2 + i * 0.45 + rnd() * 0.2);   // fascia hanging in strips
  // Left on the porch a long time ago.
  b.box(0.5, 0.42, 0.5, wood, HF + 0.5, 0.52, -1.0, [0, 0.3, 0]);                       // a chair without its back legs' confidence
  b.box(0.05, 0.9, 0.5, wood, HF + 0.26, 0.85, -1.08, [0, 0.3, 0.12]);
  for (const [dx, dz] of [[0.2, -0.2], [-0.2, 0.2], [0.22, 0.22]]) b.box(0.05, 0.32, 0.05, wood, HF + 0.5 + dx, 0.24, -1.0 + dz);
  solid(HF + 0.2, HF + 0.8, -1.35, -0.65);
  for (let i = 0; i < 5; i++) b.box(0.26, 0.012, 0.19, mat(0x8a8672), HF + 0.5 + rnd() * 1.2, 0.1, 0.1 + rnd() * 2.6, [0, rnd() * 3, 0]);   // post nobody collected
  b.cyl(0.17, 0.13, 0.3, mat(0x6a4630), HF + 0.4, 0.24, 3.6, 'y', 8);                   // a pot, and what died in it
  for (let i = 0; i < 4; i++) b.add(limbGeo(V(0, 0.36, 0), V((rnd() - 0.5) * 0.5, 0.75 + rnd() * 0.35, (rnd() - 0.5) * 0.5), 0.012, 0.004, 3), woodGrey, HF + 0.4, 0, 3.6);

  // The front door: paint gone, standing a little open. The dark of the hall behind it.
  const DOOR_Z = 0.7, DOOR_W = 1.0;
  b.box(0.04, 2.1, DOOR_W, black, HF + 0.012, 1.12, DOOR_Z + DOOR_W / 2);
  for (const z of [DOOR_Z - 0.06, DOOR_Z + DOOR_W + 0.06]) b.box(0.1, 2.25, 0.1, paint, HF + 0.04, 1.15, z);
  b.box(0.1, 0.1, DOOR_W + 0.22, paint, HF + 0.04, 2.25, DOOR_Z + DOOR_W / 2);
  const doorTex = texture(32, 64, (g, w, h) => {
    g.fillStyle = '#3c2c22'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${96 + rnd() * 30},${40 + rnd() * 20},${30 + rnd() * 12},${0.4 + rnd() * 0.5})`; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 5, 2 + rnd() * 7); }   // red, once
    g.strokeStyle = '#17100c'; g.lineWidth = 1; for (const [x, y, ww, hh] of [[4, 5, 10, 20], [18, 5, 10, 20], [4, 30, 10, 28], [18, 30, 10, 28]]) g.strokeRect(x + 0.5, y + 0.5, ww, hh);
    g.fillStyle = '#b8a060'; g.fillRect(26, 30, 3, 2);
    g.fillStyle = '#c8c0a8'; g.fillRect(12, 24, 8, 3);                                  // a brass number plate, unreadable
  });
  const door = new THREE.Group();
  door.position.set(HF + 0.05, 0.1, DOOR_Z);
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.02, DOOR_W).translate(0, 1.01, DOOR_W / 2), mat(0xb0a8a0, { map: doorTex }));
  door.add(leaf);
  local.add(door);
  // Dust and flakes of old paint, shaken down off the lintel each time the door is hit.
  const DUST = 48, dustPos = new Float32Array(DUST * 3), dustVel = new Float32Array(DUST * 3);
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({ color: 0x5a5548, size: 0.018, transparent: true, opacity: 0, depthWrite: false });
  const dust = new THREE.Points(dustGeo, dustMat); dust.frustumCulled = false;   // (always in the scene, at opacity 0 when idle, so its shader is compiled with the rest)
  local.add(dust);
  let dustLife = 0;
  const shakeDust = () => {
    for (let i = 0; i < DUST; i++) {
      dustPos.set([HF + 0.08 + Math.random() * 0.12, 2.18 + Math.random() * 0.08, DOOR_Z - 0.05 + Math.random() * (DOOR_W + 0.1)], i * 3);
      dustVel.set([0.15 + Math.random() * 0.35, Math.random() * 0.3, (Math.random() - 0.5) * 0.3], i * 3);
    }
    dustGeo.attributes.position.needsUpdate = true; dustLife = 1.4;
  };
  const stepDust = (dt) => {
    if (dustLife <= 0) return;
    dustLife -= dt;
    if (dustLife <= 0) { dustMat.opacity = 0; return; }
    for (let i = 0; i < DUST * 3; i += 3) {
      dustVel[i + 1] -= dt * (1.2 + (i % 7) * 0.25);           // flakes flutter, grit drops
      dustVel[i] *= 1 - dt * 2; dustVel[i + 2] *= 1 - dt * 2;
      dustPos[i] += dustVel[i] * dt; dustPos[i + 1] = Math.max(0.12, dustPos[i + 1] + dustVel[i + 1] * dt); dustPos[i + 2] += dustVel[i + 2] * dt;
    }
    dustGeo.attributes.position.needsUpdate = true;
    dustMat.opacity = Math.min(1, dustLife / 0.6) * 0.75;
  };

  // Where the parcel is left: on the boards right in front of the door (clear of its swing).
  const dropAt = V(HF + 0.75, 0.2, DOOR_Z + DOOR_W / 2);
  const parcel = new THREE.Group();
  const card = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.36), mat(0x8a6a45, { roughness: 1 }));
  const tape = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.202, 0.362), mat(0xb9a57a, { roughness: 0.7 }));
  parcel.add(card, tape);
  parcel.position.copy(dropAt); parcel.rotation.y = 0.15;
  parcel.visible = false;
  local.add(parcel);

  // ---- Dead trees, and what hangs from one ----
  const bark = mat(0x5a554a);
  const deadTree = (x, z, h, seed, lean = 0.1) => {
    const r = seeded(seed), a0 = r() * 6.28;
    let p = V(x, -0.1, z), top = p;
    for (let i = 1; i <= 3; i++) {
      const t = i / 3, q = V(x + Math.cos(a0) * lean * t * t * h, h * t, z + Math.sin(a0) * lean * t * t * h);
      b.add(limbGeo(p, q, 0.3 - 0.07 * (i - 1), 0.3 - 0.07 * i, 6), bark); p = q; top = q;
    }
    const tips = [];
    for (let i = 0; i < 5; i++) {
      const t = 0.38 + i * 0.13, a = i * 2.4 + r() * 1.2, from = V(x + (top.x - x) * t * t, h * t, z + (top.z - z) * t * t);
      const elbow = from.clone().add(V(Math.cos(a) * (1.1 + r() * 1.2), 0.5 + r() * 0.6, Math.sin(a) * (1.1 + r() * 1.2)));
      b.add(limbGeo(from, elbow, 0.1, 0.06, 4), bark);
      const tip = elbow.clone().add(V(Math.cos(a + 0.7) * 0.9, 0.9 + r(), Math.sin(a + 0.7) * 0.9));
      b.add(limbGeo(elbow, tip, 0.06, 0.015, 3), bark);
      b.add(limbGeo(elbow, elbow.clone().add(V(Math.cos(a - 0.9) * 1.0, 0.1 + r() * 0.6, Math.sin(a - 0.9) * 1.0)), 0.045, 0.012, 3), bark);
      tips.push(elbow);
    }
    solid(x - 0.3, x + 0.3, z - 0.3, z + 0.3);
    return tips;
  };
  deadTree(HF - 3.4, -8.6, 10.5, 5, 0.08);
  deadTree(HF + 5.2, -9.8, 7.5, 9, 0.14);
  const SWING = { x: -22.5, z: pathZ(-22.5) + 4.6 };
  deadTree(SWING.x, SWING.z, 8.5, 21, 0.06);
  // A bough out over the path side, and a tyre on a rope.
  const bough = V(SWING.x - 0.4, 4.3, SWING.z - 2.3);
  b.add(limbGeo(V(SWING.x, 3.9, SWING.z), bough, 0.13, 0.07, 5), bark);
  const swing = new THREE.Group();
  swing.position.set(bough.x + 0.1, 4.22, bough.z + 0.5);
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 2.9, 4).translate(0, -1.45, 0), mat(0x8a7c58));
  const tyre = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.1, 6, 12).translate(0, -3.2, 0), mat(0x101012, { roughness: 0.7 }));
  swing.add(rope, tyre);
  local.add(swing);

  b.build(local);
  place.local.add(local);

  // ---- What happens here ----
  const st = {
    light: true, lightOut: false,          // the window's light, and whether it has gone out on him
    rippleT: -1, rippleX: 0, rippleZ: 0,   // something going through the grass beside the path
    doorBase: 0.72, door: 0.72, creakT: 4,
    left: -1,                              // seconds since the parcel was left (-1: not yet)
    thumped: false, slammed: false, figure: false, seenT: 0,
    track: [], follow: 0,                  // where he has walked (for what walks after him)
    bangT: 0, kick: 0, kicks: [], quiet: false, scared: false,       // the hammering on the inside of the door, once it is shut
    runT: -1, runX: 0, runZ: 0, runDir: 1, runNext: 2.5,   // things running through the grass beside him
    time: 0,
  };
  const setPane = (on, figure = false) => {
    pane.visible = paneGlow.visible = on;
    pane.material.map = litTex;
    if (on && figure) fig.show(); else fig.hide();
    paneGlow.material.opacity = figure ? 0.4 : 0.55;
    st.light = on; st.figure = on && figure;
  };
  const w4 = new THREE.Vector3();
  const pushAt = (i, x, z, radius, strength) => { place.local.localToWorld(w4.set(x, 0, z)); grass.push[i].set(w4.x, w4.z, radius, strength); };
  const DOOR = V(HF + 0.3, 1.2, DOOR_Z + 0.5), UPSTAIRS = V(HF - 2, 3.4, 0);
  const ground = (x, z) => (x < PORCH && Math.abs(z) < PZ ? 'boards' : x < FENCE + 0.4 ? (Math.abs(z - pathZ(x)) < 0.8 ? 'path' : 'grass') : null);

  const base = {
    colliders,
    slot: dropAt,
    slotStand: V(HF + 1.8, 0, dropAt.z),
    bounds: { x0: HF + 0.38, x1: 7.5, z0: FIELD.z0 + 0.4, z1: FIELD.z1 - 0.4 },
    buzzAt: V(HF, 2, 0),
    buzz: 0,
    dropHint: 'Up the path to the porch.',
    targetLabel: 'Scan & leave it by the door',
    follow: true,
    ground,
    // For tests and screenshots.
    debug: { st, pathZ, WINDOW, PORCH, HF, FENCE, GATE, grass, setPane },

    update(t, s) {
      st.time = t;
      grass.wind.value = t;
      grass.mesh.visible = Math.abs(s - place.def.s) < 120;   // (beyond that the fog has it)
      swing.rotation.set(0.13 * Math.sin(t * 1.25), 0.3 * Math.sin(t * 0.31), 0.05 * Math.sin(t * 1.7 + 1));
      // The door moves in the wind, a hand's width, on a hinge that has not been oiled in years.
      const dt = Math.min(0.1, Math.max(0, t - (st.lastT ?? t))); st.lastT = t;
      st.door += (st.doorBase - st.door) * (1 - Math.exp(-dt * (st.slammed ? 40 : 1.2)));
      // Each blow from inside jumps it in its frame: it gives a crack, rattles, and is shut again.
      st.kick *= Math.exp(-dt * 5);
      door.rotation.y = st.door + (st.slammed ? st.kick * (0.75 + 0.25 * Math.sin(t * 95)) : 0.05 * Math.sin(t * 0.7) * Math.sin(t * 0.23));
      // ...and the whole leaf shudders in the frame.
      door.position.x = HF + 0.05 + st.kick * 0.22 * Math.sin(t * 83);
      door.position.z = DOOR_Z + st.kick * 0.2 * Math.sin(t * 61 + 1);
      stepDust(dt);
    },

    onDeliver() {
      parcel.visible = true;
      st.left = 0;
    },

    // Every frame while he is on foot here.
    tick(c) {
      const { dt, d, lx, lz, audio, g } = c;
      const where = ground(lx, lz);
      c.foot.drag = where === 'grass' ? 0.7 : 1;            // wading, off the path
      const inField = lx < FENCE && lx > PORCH;
      pushAt(0, lx, lz, 1.25, inField ? 1 : 0);

      // The light upstairs goes out as he comes up the path.
      if (st.light && !st.lightOut && d.stage !== 'back' && lx < -22.5) {
        st.lightOut = true; setPane(false);
        audio.lampClick(0.5);
        g.dread = Math.max(g.dread, 0.6);
      }
      // Once, on the way in: something moves off through the grass beside him.
      if (st.rippleT < 0 && !st.rippled && d.stage === 'carrying' && lx < -17 && where !== 'grass') {
        st.rippled = true; st.rippleT = 0;
        st.side = c.hear(V(lx, 0, lz + 1)).pan > 0 ? 1 : -1;   // (whichever side is his left)
        st.rippleX = lx + 1.5; st.rippleZ = pathZ(lx) - st.side * 3.2;
        g.dread = Math.max(g.dread, 0.5);
      }
      if (st.rippleT >= 0) {
        st.rippleT += dt;
        st.rippleX -= dt * 3.4; st.rippleZ -= st.side * dt * 1.1;
        const k = Math.sin(Math.min(1, st.rippleT / 2.6) * Math.PI);
        pushAt(1, st.rippleX, st.rippleZ, 1.5, k);
        if (st.rippleT - dt < 0.05 || Math.floor(st.rippleT / 0.42) !== Math.floor((st.rippleT - dt) / 0.42)) {
          const h = c.hear(V(st.rippleX, 0, st.rippleZ));
          audio.grass(0.55 * k + 0.15, h.pan, 0.85);
        }
        if (st.rippleT > 2.6) { st.rippleT = -1; grass.push[1].w = 0; }
      }

      // The door, creaking, louder the nearer he is.
      const hd = c.hear(DOOR);
      st.creakT -= dt;
      if (st.creakT <= 0 && !st.slammed && hd.dist < 18) {
        st.creakT = 5 + Math.random() * 5;
        audio.doorCreak(0.5 / (1 + (hd.dist * hd.dist) / 60), hd.pan * 0.8);
      }

      if (d.stage !== 'back') return;
      // ---- After the parcel is left ----
      st.left += dt;
      // The door slams the moment the parcel is down, right in front of him.
      if (!st.slammed && st.left > 0.3) {
        st.slammed = true; st.doorBase = 0; st.bangT = 1.2;   // (the stairs, then a breath of nothing: the first blow lands 1.5 s after the drop) st.kick = 0.12; shakeDust();
        audio.slam(1.3 / (1 + hd.dist / 40), hd.pan * 0.7);
        g.dread = 1;
        d.quietT = Math.max(d.quietT, 1.5);
      }
      // Then, behind it, somebody comes down the stairs at a run: overhead, then nearer, faster,
      // louder, until they reach the door and start beating on it.
      if (st.slammed && !st.thumped && st.left > 0.45) {
        st.thumped = true;
        const up = c.hear(UPSTAIRS);
        let when = 0;
        for (let i = 0; i < 7; i++) {
          const k = i / 6;
          audio.thump(0.5 + k * 0.5, THREE.MathUtils.clamp(up.pan * (1 - k) + hd.pan * k, -1, 1), when);
          when += (0.36 - k * 0.14) * 0.47;   // a sprint: down the whole flight in under a second
        }
        g.dread = Math.max(g.dread, 0.85);
      }
      // Then whoever is inside beats on it, over and over, all the way back down the path.
      if (st.slammed && !st.quiet) {
        st.bangT -= dt;
        if (st.bangT <= 0) {
          const loud = 2.2 / (1 + (hd.dist * hd.dist) / 260);
          let n, at = 0;
          if (!st.scared) {
            // The first blow: one almighty one, right in his face, then a frenzy of them.
            st.scared = true;
            st.sayAt = st.left + 2.4;   // (once the frenzy has gone by)
            audio.bangScare(Math.min(2, loud * 1.1), hd.pan * 0.8);
            st.kick = 0.45; shakeDust();
            c.foot.shake = Math.max(c.foot.shake, 1 / (1 + hd.dist / 8));
            g.dread = 1;
            n = 5; at = 0.55;
            for (let i = 0; i < n; i++) { audio.bang(loud, hd.pan * 0.8, at); st.kicks.push(st.left + at); at += 0.17 + Math.random() * 0.05; }
            st.bangT = at + 1.2 + Math.random();
          } else {
            n = 2 + ((Math.random() * 3) | 0);
            for (let i = 0; i < n; i++) {
              audio.bang(loud * (0.85 + Math.random() * 0.3), hd.pan * 0.8, at);
              st.kicks.push(st.left + at);
              at += 0.24 + Math.random() * 0.08;
            }
            st.bangT = n * 0.3 + 0.9 + Math.random() * 1.6;
          }
          g.dread = Math.max(g.dread, 0.9);
        }
        while (st.kicks.length && st.kicks[0] <= st.left) {
          st.kicks.shift(); st.kick = 0.26; shakeDust();
          c.foot.shake = Math.max(c.foot.shake, 0.25 / (1 + hd.dist / 6));
        }
      }
      if (st.sayAt && st.left > st.sayAt) { st.sayAt = 0; g.ray?.('ashbyScare', true); }
      // At the fence it stops. Dead quiet. If he turns round: the parcel has been taken in, the
      // light is on again, and she is at the window.
      if (!st.quiet && st.slammed && lx > -27.5) {
        st.quiet = true;
        parcel.visible = false;
        setPane(true, true);
        d.quietT = Math.max(d.quietT, 2.5);                 // whatever is behind him stops, too
      }
      const looking = c.sees(WINDOW, 0.9);
      fig.update(dt, looking);
      if (st.figure) {
        if (looking) st.seenT += dt;
        if (st.seenT > 1.2) g.ray?.('ashbyWindow', true);
        if (st.seenT > 3.2) {
          // Her head has gone right over. Then she is gone, in flickers, and the light with her.
          fig.vanish(); st.figure = false; st.fading = true; audio.vanish(); g.dread = 1;
        } else if (lx > FENCE + 1.5) setPane(false);          // he never looked
      }
      if (st.fading) {
        pane.visible = paneGlow.visible = fig.group.visible;
        if (!fig.flickering) { st.fading = false; setPane(false); }
      }
      // Out in the long grass, now and then, something runs through it beside him: parallel to
      // the path, a few metres off, there and gone. You hear it and see the grass go down.
      if (inField && !st.quiet || st.runT >= 0) {
        if (st.runT < 0) {
          st.runNext -= dt;
          if (st.runNext <= 0 && inField) {
            const side = Math.random() < 0.5 ? -1 : 1;
            st.runT = 0; st.runDir = Math.random() < 0.6 ? 1 : -1;
            st.runX = lx - st.runDir * 5; st.runZ = pathZ(lx) + side * (3 + Math.random() * 2.5);
            st.runNext = 2.5 + Math.random() * 3;
          }
        } else {
          st.runT += dt;
          st.runX += st.runDir * dt * 6.5;
          const k = Math.sin(Math.min(1, st.runT / 1.7) * Math.PI);
          pushAt(2, st.runX, st.runZ, 1.3, k);
          if (Math.floor(st.runT / 0.24) !== Math.floor((st.runT - dt) / 0.24)) {
            const h = c.hear(V(st.runX, 0, st.runZ));
            const v = (0.45 + 0.55 * k) / (1 + (h.dist * h.dist) / 50);
            audio.grass(v * 1.3, h.pan, 0.9 + Math.random() * 0.2);
            audio.runStep(v * 1.1, h.pan);
          }
          if (st.runT > 1.7) { st.runT = -1; grass.push[2].w = 0; }
        }
      }
      // What walks after him through the grass: a few paces back along his own track, moving
      // while he moves.
      const last = st.track[st.track.length - 1];
      if (!last || Math.hypot(last[0] - lx, last[1] - lz) > 0.4) { st.track.push([lx, lz]); if (st.track.length > 14) st.track.shift(); }
      const walking = c.foot.moving && d.quietT <= 0 && d.steps > 4 && inField;
      st.follow += ((walking ? 1 : 0) - st.follow) * Math.min(1, dt * (walking ? 2.5 : 1.6));
      const behind = st.track[Math.max(0, st.track.length - 12)];
      if (behind) pushAt(1, behind[0], behind[1], 1.2, st.follow);
    },
  };

  // ---- The same house on other nights ----
  const variant = place.def.variant;
  if (!variant) return base;
  const sv = place.sv;
  const june = standingFigure({ glow: 0x8a8880, scale: 1.2 });
  local.add(june);
  const gateZ0 = pathZ(FENCE);
  const common = (c) => {
    // The grass parts round him, and holds him back, as on any night.
    c.foot.drag = ground(c.lx, c.lz) === 'grass' ? 0.7 : 1;
    pushAt(0, c.lx, c.lz, 1.25, c.lx < FENCE && c.lx > PORCH ? 1 : 0);
    june.update(c.dt);
  };

  if (variant === 'memorial') {
    // Night 2. A year's worth of candles down the path, the gate chained, and a parcel that
    // the scanner says was signed for already.
    setPane(false); st.lightOut = true;
    const flameTex = haloTexture([[0, 1], [0.35, 0.7], [1, 0]]);
    const jar = new THREE.MeshStandardMaterial({ color: 0x8a2a20, roughness: 0.4, emissive: 0x2a0c08 });
    const spots = [];
    for (const [x, side] of [[-13.6, 1], [-16.5, -1], [-19.5, 1], [-22.5, -1], [-25.5, 1], [-28.5, -1], [-31.5, 1], [-34, -1]]) spots.push([x, pathZ(x) + side * 0.95]);
    for (const dz of [-0.7, -0.35, 0.1, 0.5, 0.85]) spots.push([PORCH + 0.25 + Math.abs(dz) * 0.2, pathZ(PORCH) + dz, 0.16]);
    const candles = spots.map(([x, z, y = 0]) => {
      const j = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.14, 6), jar); j.position.set(x, y + 0.07, z); local.add(j);
      const f = glowSprite(flameTex, 0xffb050, 1, x, y + 0.2, z, 0.28, 0.4); local.add(f);
      const g = glowSprite(flameTex, 0xff9030, 0.22, x, y + 0.25, z, 1.7, 1.7); local.add(g);
      return { f, g, x, z, ph: x * 7.1 };
    });
    const porchLight = borrowLight(0xff9a40, 5, 7, 1.6); porchLight.position.set(PORCH + 0.4, 0.8, pathZ(PORCH)); local.add(porchLight);
    // Flowers and a photograph on the porch step.
    box(0.34, 0.44, 0.03, mat(0x2a2018), PORCH + 0.55, 0.38, pathZ(PORCH) + 0.2).rotation.set(0, Math.PI / 2, -0.2);
    picture(0.26, 0.36, texture(16, 22, (g) => { g.fillStyle = '#9a958a'; g.fillRect(0, 0, 16, 22); g.fillStyle = '#d6d2c6'; g.fillRect(5, 4, 6, 6); g.fillStyle = '#e6e3da'; g.fillRect(3, 10, 10, 12); g.fillStyle = '#141416'; g.fillRect(4, 3, 8, 3); g.fillRect(3, 5, 2, 9); g.fillRect(11, 5, 2, 9); }), PORCH + 0.53, 0.39, pathZ(PORCH) + 0.2, Math.PI / 2, 0x3a3a36).rotation.z = 0.2;
    for (let i = 0; i < 7; i++) box(0.09, 0.09, 0.09, mat(i % 2 ? 0xd8d2c4 : 0xa83a4a, { emissive: 0x181412 }), PORCH + 0.35 + (i % 3) * 0.1, 0.22, pathZ(PORCH) - 0.9 - i * 0.08);
    // The gate: one more leaf, shut, with a chain and a padlock; and a card tied to the post.
    const leaf = new THREE.Group(); leaf.position.set(FENCE - 0.02, 0, GATE[0]);
    { const wood = mat(0x8a8778); for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.95, 0.1), wood); m.position.set(0, 0.5, 0.1 + i * 0.19); leaf.add(m); } for (const y of [0.3, 0.75]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.07, 1.7), wood); m.position.set(0.02, y, 0.85); leaf.add(m); } }
    local.add(leaf);
    const lock = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.13, 0.1), mat(0xb39a4a, { metalness: 0.6, roughness: 0.4, emissive: 0x2a2208 })); lock.position.set(FENCE + 0.06, 0.78, GATE[1] - 0.12); local.add(lock);
    picture(0.3, 0.2, texture(30, 20, (g) => { g.fillStyle = '#e6e0c8'; g.fillRect(0, 0, 30, 20); g.fillStyle = '#2a2a2e'; for (let i = 0; i < 4; i++) g.fillRect(4, 4 + i * 4, 22 - (i % 2) * 6, 1); }), FENCE + 0.1, 1.0, GATE[0] - 0.2, Math.PI / 2, 0x5a5a52);
    const gateBar = { x0: FENCE - 0.14, x1: FENCE + 0.08, z0: GATE[0], z1: GATE[1] };
    colliders.push(gateBar);
    const LOCK = V(FENCE + 0.1, 0.9, gateZ0), CARD = V(FENCE + 0.1, 1.0, GATE[0] - 0.2);
    // Two players: a second shrine at the far corner of the fence, low in the grass, where it cannot
    // be counted from the gate. How many of its six candles burn is the padlock's fourth figure,
    // and it changes every few seconds (sv.cn, set by the host): one counts, one turns the lock.
    const SHZ = gateZ0 < 4 ? FIELD.z1 - 1.6 : FIELD.z0 + 1.6, SHRINE = V(FENCE - 0.7, 0.3, SHZ);
    const shrine = [0, 1, 2, 3, 4, 5].map((i) => {
      const x = FENCE - 0.55 - (i % 2) * 0.3, z = SHZ + (i - 2.5) * 0.24;
      const j = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.14, 6), jar); j.position.set(x, 0.07, z); j.scale.setScalar(0.0001); local.add(j);
      const f = glowSprite(flameTex, 0xffb050, 0, x, 0.2, z, 0.24, 0.36); local.add(f);
      return { j, f, ph: i * 2.3 };
    });
    let cnT = 0, cnPrev = 0, cnAt = -9, now = 0;
    const CN_EVERY = 9;
    let coop = false, gateK = 0, seenCandles = false;
    let after = null;     // what happens once the parcel is down: { t, stage, n, next }
    const lit = (on) => { for (const k of candles) { k.on = on; } };
    lit(true);
    return {
      ...base, follow: false,
      dropHint: 'Up the path to the porch, same as last night.',
      scanText: (clock) => `<span style="color:#ff9a7a">ALREADY DELIVERED</span><br>41 Harrow Lane &middot; signed: J. Harrow &middot; 2:47`,
      waypoint: () => (gateBar.off ? null : LOCK),
      debug: { ...base.debug, SHRINE, LOCK, CARD },
      targets() {
        const list = [{ local: CARD, reach: 2.6, label: 'Read the card on the gatepost', use: (c) => c.ui.read({ title: 'IN MEMORY', html: '<p style="text-align:center"><b>JUNE HARROW</b></p><p>Taken from us on this road, at 2:47 in the morning. One year ago tonight.</p><p>We keep the gate locked now. Those who loved her know the hour.</p><p style="opacity:.7">Whoever you were: you could have stopped.</p>' + (coop ? '<p style="font-size:.8em">The lock has a fourth wheel now. Its figure is the number of candles burning at the corner post, at the far end of the fence. They do not stay lit. Count them as you turn it.</p>' : '') }) }];
        if (!sv.open) list.push({ local: LOCK, reach: 1.6, label: 'The gate is padlocked: try the combination', use: (c) => c.ui.keypad({ title: coop ? 'PADLOCK · 4 FIGURES' : 'PADLOCK · 3 FIGURES', length: coop ? 4 : 3, hint: coop ? 'The hour, then the candles at the corner post.' : 'Those who loved her know the hour.', onEnter: (code) => { const ok = coop ? code.slice(0, 3) === '247' && (+code[3] === sv.cn || (+code[3] === cnPrev && now - cnAt < 2.5)) : code === '247'; if (!ok) { c.audio.burst({ freq: 200, dur: 0.2, vol: 0.4 }); return false; } place.set('open', 1); c.audio.lampClick(0.8); c.audio.doorCreak(0.5, 0, 1.2); c.g.clockGlitch(1.5); return true; } }) });
        return list;
      },
      update(t, s) {
        base.update(t, s);
        for (const k of candles) {
          const fl = k.on ? 0.8 + 0.2 * Math.sin(t * 11 + k.ph) * Math.sin(t * 3.7 + k.ph * 2) : 0;
          k.f.material.opacity = fl; k.g.material.opacity = 0.22 * fl; k.f.scale.y = 0.4 * (0.85 + 0.3 * fl);
        }
        porchLight.intensity = candles[candles.length - 1].on ? 4.5 + Math.sin(t * 9) * 0.8 : 0;
        const n = coop && !sv.open ? sv.cn || 0 : 0;
        shrine.forEach((k, i) => { k.j.scale.setScalar(coop ? 1 : 0.0001); k.f.material.opacity = i < n ? 0.8 + 0.2 * Math.sin(t * 11 + k.ph) : 0; });
      },
      onShared(k, v) { if (k === 'cn') { cnAt = now; } else if (k === 'cnp') cnPrev = v; },
      onDeliver(c) { parcel.visible = true; after = { t: 0, stage: 0, n: 0, next: 0 }; },
      tick(c) {
        const { dt, lx, lz, audio, g } = c;
        common(c);
        coop = c.coop; now += dt;
        if (coop && !sv.open && !g.guest) {
          cnT -= dt;
          if (cnT <= 0) { cnT = CN_EVERY; let n; do n = 1 + Math.floor(Math.random() * 6); while (n === sv.cn); place.set('cnp', sv.cn || 0); place.set('cn', n); }
        }
        const openNow = !!sv.open;
        gateBar.off = openNow;
        gateK += ((openNow ? 1 : 0) - gateK) * Math.min(1, dt * 3);
        leaf.rotation.y = 1.25 * gateK; lock.scale.setScalar(sv.open ? 0.0001 : 1);
        if (!seenCandles && lx < FENCE + 4) { seenCandles = true; g.ray('ashbyAgain', true); g.dread = Math.max(g.dread, 0.4); }
        const a = after;
        if (!a || a.stage === 9) return;
        a.t += dt;
        const pt = (dist) => { const x = Math.min(FENCE - 1.2, lx + dist); return V(x, 0, pathZ(x)); };
        if (a.stage === 0 && a.t > 1.6) { a.stage = 1; g.ray('ashbySigned', true); }
        // He turns to go, and every candle goes out at once.
        if (a.stage === 1 && (lx > PORCH + 2.5 || a.t > 14)) {
          a.stage = 2; a.t = 0; a.next = 1.5; lit(false);
          audio.burst({ freq: 300, dur: 1.4, vol: 0.5, attack: 0.3, q: 0.6 }); audio.lampClick(0.3);
          g.dread = 1;
        }
        // Then one flame, down the path between him and the road, and someone holding it.
        // It goes out. It is lit again, closer.
        if (a.stage === 2 && a.t > a.next) {
          const dists = [13, 8.5, 5, 2.3];
          if (lx > FENCE - 4.5 || a.n >= dists.length) { a.stage = 3; a.t = 0; }
          else {
            const last = a.n === dists.length - 1, p = pt(dists[a.n]);
            // (the last one is wherever he is looking, so it cannot be missed)
            if (last) { const f = c.foot.forward(new THREE.Vector3()).transformDirection(place.local.matrixWorld.clone().invert()); p.set(lx + f.x * 2.3, 0, lz + f.z * 2.3); }
            june.position.copy(p); june.face(lx, lz); june.show();
            const h = c.hear(p);
            audio.tone({ freq: 196 + a.n * 26, to: 190 + a.n * 26, dur: 1.2, vol: 0.09 + a.n * 0.03, type: 'sawtooth', pan: h.pan, attack: 0.05 });
            audio.lampClick(0.4);
            if (last) { audio.sting(0); c.foot.shake = 1; audio.heartbeat(6, 0.4, 0.1); g.ray('ashbyClose', true); }
            a.lit = last ? 0.9 : 1.0; a.next = a.t + a.lit + 0.9 - a.n * 0.12; a.off = a.t + a.lit; a.n++;
          }
        }
        if (a.stage === 2 && a.off && a.t > a.off) { a.off = 0; if (a.n >= 4) { june.vanish(); audio.vanish(); } else june.hide(); }
        // And then they are all burning again, as if they had never gone out.
        if (a.stage === 3 && a.t > 1.4) { a.stage = 9; june.hide(); lit(true); audio.lampClick(0.3); }
      },
    };
  }

  // Night 5: 41 Harrow Lane, with its porch light on. Nothing here means him harm tonight.
  setPane(true); st.lightOut = true; st.doorBase = 0; st.door = 0;
  const lamp = borrowLight(0xffc27a, 11, 13, 1.5); lamp.position.set(HF + 1.4, 2.5, DOOR_Z + 0.5); local.add(lamp);
  const lampGlow = glowSprite(halo, 0xffb060, 0.7, HF + 0.5, 2.5, DOOR_Z + 0.5, 5, 5); local.add(lampGlow);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe2b0, fog: false })); bulb.position.set(HF + 0.35, 2.5, DOOR_Z + 0.5); local.add(bulb);
  // The number, on a board by the gate, where the headlights find it.
  const numTex = texture(96, 40, (g) => { g.fillStyle = '#e8e4d4'; g.fillRect(0, 0, 96, 40); g.fillStyle = '#1a1a1e'; g.font = 'bold 22px monospace'; g.textAlign = 'center'; g.fillText('41', 48, 19); g.font = 'bold 11px monospace'; g.fillText('HARROW LANE', 48, 34); });
  const board = picture(1.9, 0.8, numTex, FENCE + 1.6, 1.5, GATE[0] - 1.6, Math.PI / 2 + 0.5, 0x777770); board.material.fog = false; board.material.side = THREE.DoubleSide;
  box(0.09, 1.5, 0.09, mat(0x6a675a), FENCE + 1.6, 0.75, GATE[0] - 1.6);
  const PAGE = '<p><b>02:43</b>&nbsp; Hit something. KM 111.9. Stopped.</p><p><b>02:44</b>&nbsp; A girl. White dress. She is on the road behind me. She is moving.</p><p><b>02:45</b>&nbsp; I have my hand on the door.</p><p><b>02:47</b>&nbsp; Drove on.</p><p style="margin-top:1em">It is the page from his own logbook, torn out along the wire. Under the last line, in a different pen, a year newer:</p><p><i>Her name was June. She lived at number 41. I am sorry. I should have stopped.</i></p>';
  let gone = null;
  return {
    ...base, follow: false, silentDone: true,
    dropHint: 'Up the path, to her door.',
    targetLabel: 'Leave it at her door',
    locked: () => (sv.read ? null : 'Open the package'),
    onLocked: (c) => c.ui.read({ title: "DRIVER'S LOG · R. COLE", html: PAGE, onClose: () => place.set('read', 1) }),
    scanText: () => 'Delivered: 41 Harrow Lane<br><span style="opacity:.75">from: R. Cole</span>',
    update(t, s) { base.update(t, s); lamp.intensity = 11 + Math.sin(t * 13) * 0.4; },
    onDeliver(c) {
      parcel.visible = true; place.noMarker = true;
      gone = { t: 0, stage: 0 };
      c.g.harrowDelivered?.();
    },
    tick(c) {
      const { dt, lx, lz, audio } = c;
      common(c);
      if (!gone) return;
      gone.t += dt;
      // The door comes open, slowly, and she is standing in it. She does not come out.
      if (gone.stage === 0 && gone.t > 2.2) { gone.stage = 1; st.doorBase = 1.15; audio.doorCreak(0.6, c.hear(DOOR).pan, 2.2); }
      if (gone.stage === 1 && gone.t > 4.2) { gone.stage = 2; gone.t = 0; june.position.set(HF + 0.35, 0.15, DOOR_Z + 0.5); june.face(lx, lz); june.show(); audio.tone({ freq: 220, to: 330, dur: 3, vol: 0.05, attack: 1.2 }); }
      if (gone.stage === 2) {
        june.face(lx, lz);
        if (gone.t > 7 || Math.hypot(lx - june.position.x, lz - june.position.z) < 2.2) { gone.stage = 3; june.vanish(); setPane(false); }
      }
    },
  };
}

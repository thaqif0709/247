// Ray's hands, gripping the steering wheel at nine and three.
//
// Each hand is sculpted as one continuous skin: the bones (metacarpals, phalanges, thumb,
// wrist) are laid out around the rim as tapered capsules, blended into a single signed
// distance field, pressed against the rim, and then skinned with a surface-nets mesher.
// The sculpt is done once in a canonical "grip" frame and mirrored for the other hand.
import * as THREE from 'three';

const CELL = 0.004;        // mesher resolution (metres)
const RIM_GAP = 0.0012;    // clearance kept between skin and rim

// Fingers, index to pinky: position along the rim (towards the thumb is +), thickness,
// length scale, and how far round the rim the knuckle sits (the grip is slightly oblique,
// so the little finger wraps further than the index).
const FINGERS = [
  { x: 0.031, r: 0.0090, len: 0.94, th: 0.00 },
  { x: 0.0105, r: 0.0094, len: 1.00, th: 0.17 },
  { x: -0.0095, r: 0.0088, len: 0.95, th: 0.30 },
  { x: -0.028, r: 0.0077, len: 0.77, th: 0.40 },
];
const PHALANX = [0.046, 0.028, 0.023]; // proximal, middle, distal of the middle finger
const DRIFT = 0.16;     // fingers slant along the rim as they wrap
// Where the hand sits round whatever it holds. `roll` turns the whole grip round the tube,
// `oblique` is how far the hand is turned across it, `lift` how far the heel of the hand
// stands off, and `thumb` gives the thumb's joints as [angle round the tube before the roll,
// distance from the tube's surface, metres along the tube].
// On the wheel it is a fist round a pole: the palm lies against the outer edge of the rim,
// the fingers go round behind it and come back over the inner edge, and the thumb crosses the
// face towards the driver to meet them. The rim runs diagonally across the palm and the wrist
// leaves towards the driver, in line with the forearm.
const WHEEL_GRIP = {
  roll: 1.62, oblique: 0.66, lift: 0.1,
  thumb: [[-1.16, 0.0135, 0.016], [-2.00, 0.0120, 0.028], [-2.66, 0.0100, 0.040]],
  loose: [[-1.10, 0.0150, 0.018], [-1.30, 0.0150, 0.046], [-1.50, 0.0150, 0.070]],
  // Round a torch the thumb does not wrap: it lies along the barrel towards the head, its pad down on the switch.
  along: [[-0.62, 0.0132, 0.046], [-0.42, 0.0114, 0.068], [-0.32, 0.0098, 0.090]],
};
const CUP_GRIP = {
  roll: 0.55, oblique: 0.42, lift: 0.2,
  thumb: [[-0.60, 0.0135, 0.038], [-1.12, 0.0120, 0.046], [-1.66, 0.0100, 0.050]],
};

// ---- signed distance helpers -------------------------------------------------------------

// Tapered capsule from a (radius r1) to b (radius r2), after Inigo Quilez' sdRoundCone.
function cone(a, b, r1, r2) {
  const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
  const l2 = Math.max(1e-12, bax * bax + bay * bay + baz * baz);
  const rr = r1 - r2;
  return { a, b, bax, bay, baz, l2, rr, a2: l2 - rr * rr, il2: 1 / l2, r1, r2 };
}
function sdCone(c, x, y, z) {
  const pax = x - c.a[0], pay = y - c.a[1], paz = z - c.a[2];
  const yy = pax * c.bax + pay * c.bay + paz * c.baz;
  const zz = yy - c.l2;
  const qx = pax * c.l2 - c.bax * yy, qy = pay * c.l2 - c.bay * yy, qz = paz * c.l2 - c.baz * yy;
  const x2 = qx * qx + qy * qy + qz * qz;
  const y2 = yy * yy * c.l2, z2 = zz * zz * c.l2;
  const k = Math.sign(c.rr) * c.rr * c.rr * x2;
  if (Math.sign(zz) * c.a2 * z2 > k) return Math.sqrt(x2 + z2) * c.il2 - c.r2;
  if (Math.sign(yy) * c.a2 * y2 < k) return Math.sqrt(x2 + y2) * c.il2 - c.r1;
  return (Math.sqrt(x2 * c.a2 * c.il2) + yy * c.rr) * c.il2 - c.r1;
}
function smin(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
function blend(list, k, x, y, z) {
  let d = sdCone(list[0], x, y, z);
  for (let i = 1; i < list.length; i++) d = smin(d, sdCone(list[i], x, y, z), k);
  return d;
}

const add = (p, v, s) => [p[0] + v[0] * s, p[1] + v[1] * s, p[2] + v[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// ---- the sculpt --------------------------------------------------------------------------
// Canonical grip frame: origin on the rim's centre line at the grip, x along the rim towards
// the thumb (12 o'clock), y outwards from the wheel centre, z towards the driver.

function sculpt(R, r, arm, pose) {
  const open = pose === 'open', cup = pose === 'cup', cradle = pose === 'cradle';
  const G = cup ? CUP_GRIP : WHEEL_GRIP;
  const ROLL = G.roll, OBLIQUE = G.oblique, LIFT = G.lift;
  // Point at angle theta round the rim tube (0 = driver side, 90deg = outer edge, 180deg = far
  // side, negative = inner edge), `rad` from the tube centre, `s` metres along the rim.
  const around = (theta, rad, s = 0) => {
    theta += ROLL;
    const phi = s / R, o = rad * Math.sin(theta);
    return [(R + o) * Math.sin(phi), (R + o) * Math.cos(phi) - R, rad * Math.cos(theta)];
  };
  const radial = (theta, s = 0) => {
    theta += ROLL;
    const phi = s / R;
    return [Math.sin(theta) * Math.sin(phi), Math.sin(theta) * Math.cos(phi), Math.cos(theta)];
  };

  // Palm frame: D runs from the knuckles to the wrist, Lt towards the thumb, N out of the back.
  const dy = -Math.cos(OBLIQUE) * Math.cos(LIFT), dz = Math.cos(OBLIQUE) * Math.sin(LIFT);
  const D = norm([-Math.sin(OBLIQUE), dy * Math.cos(ROLL) + dz * Math.sin(ROLL), dz * Math.cos(ROLL) - dy * Math.sin(ROLL)]);
  const Lt = norm(add([1, 0, 0], D, -D[0]));
  const N = cross(D, Lt);
  let hook = null;

  const fingers = [];   // each: list of cones (kept separate so fingers stay distinct)
  const palm = [];
  const nails = [];
  const knuckleRad = r + 0.0125;
  const knuckles = [];

  FINGERS.forEach((f) => {
    const c = r + f.r - 0.0012;            // pads squash a little against the rim
    const L = PHALANX.map((l) => l * f.len);
    const rads = [f.r, f.r * 0.95, f.r * 0.89, f.r * 0.8];
    // Bones are straight, so each phalanx lies tangent to the rim and the joints stand proud.
    let theta = f.th, rho = knuckleRad, s = f.x, travelled = 0;
    const polar = [[theta, rho]];
    for (let j = 0; j < 3; j++) {
      let nextRho, dTheta;
      const a = Math.sqrt(Math.max(0, rho * rho - c * c));
      if (j < 2 && L[j] > a) {
        const rem = L[j] - a;
        nextRho = Math.hypot(c, rem);
        dTheta = Math.atan(a / c) + Math.atan(rem / c);
      } else {
        nextRho = c - 0.0005;              // fingertip pressed onto the rim
        const cs = (rho * rho + nextRho * nextRho - L[j] * L[j]) / (2 * rho * nextRho);
        dTheta = Math.acos(Math.max(-1, Math.min(1, cs)));
      }
      theta += dTheta; rho = nextRho;
      polar.push([theta, rho]);
    }
    if (open) uncurl(polar, L);
    let pts = polar.map(([th, rh], j) => {
      const p = around(th, rh, s + travelled * DRIFT);
      travelled += L[j] || 0;
      return p;
    });
    if (cradle) {
      // Palm up under a box: the knuckles are at its lower edge and the fingers turn up there
      // and lie against its side.
      const bend = [1.36, 1.5, 1.66];
      pts = [pts[0]];
      for (let j = 0; j < 3; j++) pts.push(add(add(pts[j], D, -Math.cos(bend[j]) * L[j]), N, -Math.sin(bend[j]) * L[j]));
      if (f === FINGERS[1]) hook = pts[0];
    }
    const list = [];
    for (let j = 0; j < 3; j++) list.push(cone(pts[j], pts[j + 1], rads[j], rads[j + 1]));
    // Knuckle head and a slight swelling at the middle joint.
    const head = add(pts[0], radial(f.th, f.x), 0.0022);
    list.push(cone(head, head, f.r + 0.0034, f.r + 0.0034));
    list.push(cone(pts[1], pts[1], f.r * 1.04, f.r * 1.04));
    fingers.push(list);
    knuckles.push(pts[0]);
    nails.push({ tip: pts[3], from: pts[2], r: rads[3] });
  });

  const ref = around(0.17, knuckleRad, 0);
  const at = (d, l, n) => add(add(add(ref, D, d), Lt, l), N, n);

  // Metacarpals fan from the wrist out to the knuckles.
  const carpal = [0.017, 0.006, -0.006, -0.017];
  const mcR = [0.0116, 0.0120, 0.0114, 0.0102];
  FINGERS.forEach((f, i) => {
    palm.push(cone(knuckles[i], at(0.066, carpal[i], 0.001), mcR[i], 0.0125));
  });
  // Heel of the hand on the little-finger side.
  palm.push(cone(at(0.064, -0.019, -0.006), at(0.022, -0.026, -0.004), 0.0125, 0.0095));
  if (!cup && !cradle) {
    // Closed round a pole the palm cups it: the pads at the base of the thumb and along the
    // little-finger side fold in until the rim stops them.
    palm.push(cone(at(0.052, 0.012, -0.012), at(0.026, 0.010, -0.008), 0.0135, 0.0105));
    palm.push(cone(at(0.056, -0.012, -0.012), at(0.026, -0.016, -0.008), 0.0125, 0.0100));
  }

  // Thumb: metacarpal from the base of the palm, then two phalanges wrapping the other way
  // round the tube from the fingers.
  const t0 = at(0.064, 0.021, -0.007);
  // The open hand holds it straight so it can come off the rim.
  const TH = open || cradle ? G.loose : pose === 'torch' ? G.along : G.thumb;
  // (Under a box the thumb lies flat beside the palm, pointing the way the fingers started.)
  const t1 = cradle ? at(0.040, 0.036, 0.002) : around(TH[0][0], r + TH[0][1], TH[0][2]);
  const t2 = cradle ? at(0.016, 0.047, 0.003) : around(TH[1][0], r + TH[1][1], TH[1][2]);
  const t3 = cradle ? at(-0.006, 0.052, 0.003) : around(TH[2][0], r + TH[2][1], TH[2][2]);
  palm.push(cone(t0, t1, 0.0150, 0.0116));
  // Web of skin between thumb and index.
  palm.push(cone(add(add(t0, t1, 0.5), t0, -0.5), add(add(knuckles[0], D, 0.022), Lt, 0.002), 0.0085, 0.0085));
  const thumb = [
    cone(t1, t2, 0.0118, 0.0108),
    cone(t2, t3, 0.0108, 0.0092),
    cone(t2, t2, 0.0112, 0.0112),
  ];
  nails.push({ tip: t3, from: t2, r: 0.0092 });

  // Wrist: an oval stub that leaves the palm in the direction of the forearm.
  const A = norm(arm || add(D, [-0.3, 0, 0], 1));
  const wc = at(0.082, -0.001, 0.0005);
  const Lw = norm(add(Lt, A, -dot(Lt, A)));
  for (const sgn of [-1, 1]) {
    const p = add(wc, Lw, sgn * 0.0095);
    palm.push(cone(add(p, A, -0.006), add(p, A, 0.02), 0.0180, 0.0175));
  }
  const wrist = add(wc, A, 0.006);

  const rim = (x, y, z) => Math.hypot(Math.hypot(x, y + R) - R, z) - r;
  const flesh = (x, y, z) => {
    let fd = Infinity;
    for (const list of fingers) fd = Math.min(fd, blend(list, 0.003, x, y, z));
    let d = blend(palm, 0.009, x, y, z);
    d = smin(d, fd, 0.005);
    d = smin(d, blend(thumb, 0.003, x, y, z), 0.006);
    return d;
  };
  // Skin pressed against the rim: never inside it.
  // (The open hand is only shown lifted clear of the rim, so it is left whole.)
  const field = open || cradle ? flesh : (x, y, z) => Math.max(flesh(x, y, z), RIM_GAP - rim(x, y, z));
  const occluder = (x, y, z) => Math.min(flesh(x, y, z), rim(x, y, z));

  // Bounds.
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const c of [...palm, ...thumb, ...fingers.flat()]) {
    for (const [p, rad] of [[c.a, c.r1], [c.b, c.r2]]) {
      for (let i = 0; i < 3; i++) {
        lo[i] = Math.min(lo[i], p[i] - rad - CELL * 2);
        hi[i] = Math.max(hi[i], p[i] + rad + CELL * 2);
      }
    }
  }
  return { field, occluder, lo, hi, wrist, nails: nailPlates(nails, field, R), rim, tip: nails[0].tip, back: N, arm: A, frame: { D, Lt, N, hook }, thumbTip: t3 };
}

// Relaxes a gripping finger into a loose curl for the moment the hand lets go of the rim.
// `polar` holds the joints as [angle round the tube, distance from its centre].
function uncurl(polar, L) {
  const pt = polar.map(([th, rh]) => [rh * Math.sin(th), rh * Math.cos(th)]);
  const dir = [0, 1, 2].map((j) => Math.atan2(pt[j + 1][1] - pt[j][1], pt[j + 1][0] - pt[j][0]));
  const bend = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  const b1 = bend(dir[0], dir[1]), b2 = bend(dir[1], dir[2]);
  const d0 = dir[0] - Math.sign(b1) * 0.45, d1 = d0 + b1 * 0.4, d2 = d1 + b2 * 0.4;
  [d0, d1, d2].forEach((d, j) => {
    pt[j + 1] = [pt[j][0] + Math.cos(d) * L[j], pt[j][1] + Math.sin(d) * L[j]];
    polar[j + 1] = [Math.atan2(pt[j + 1][0], pt[j + 1][1]), Math.hypot(pt[j + 1][0], pt[j + 1][1])];
  });
}

// Fingernails: small plates laid onto the skin over the back of each fingertip.
function nailPlates(nails, field, R) {
  const pos = [], nor = [];
  const RINGS = 3, SEG = 10;
  for (const nl of nails) {
    const along = norm(add(nl.tip, nl.from, -1));
    const c = add(nl.tip, along, -nl.r * 0.25);
    const l = Math.hypot(c[0], c[1] + R) || 1;
    const centre = [c[0] / l * R, (c[1] + R) / l * R - R, 0];   // nearest point of the rim centre line
    let out = add(c, centre, -1);
    out = norm(add(out, along, -dot(out, along)));
    const across = cross(out, along);
    const project = (a, b) => {
      let p = add(add(add(c, across, a), along, b), out, nl.r * 1.6);
      for (let i = 0; i < 12; i++) p = add(p, out, -Math.min(field(p[0], p[1], p[2]), nl.r));
      return add(p, out, 0.0005);
    };
    const grid = [[project(0, 0)]];
    for (let ring = 1; ring <= RINGS; ring++) {
      const row = [];
      for (let k = 0; k < SEG; k++) {
        const ang = (k / SEG) * Math.PI * 2, f = ring / RINGS;
        row.push(project(Math.cos(ang) * nl.r * 0.66 * f, Math.sin(ang) * nl.r * 0.9 * f));
      }
      grid.push(row);
    }
    const tri = (a, b, d) => {
      let n = norm(cross(add(b, a, -1), add(d, a, -1)));
      if (dot(n, out) < 0) { const t = b; b = d; d = t; n = [-n[0], -n[1], -n[2]]; }
      pos.push(...a, ...b, ...d);
      nor.push(...out, ...out, ...out);
    };
    for (let k = 0; k < SEG; k++) {
      const k1 = (k + 1) % SEG;
      tri(grid[0][0], grid[1][k], grid[1][k1]);
      for (let ring = 1; ring < RINGS; ring++) {
        tri(grid[ring][k], grid[ring + 1][k], grid[ring + 1][k1]);
        tri(grid[ring][k], grid[ring + 1][k1], grid[ring][k1]);
      }
    }
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor) };
}

// ---- surface nets ------------------------------------------------------------------------

function mesh(field, occluder, lo, hi) {
  const nx = Math.ceil((hi[0] - lo[0]) / CELL) + 1;
  const ny = Math.ceil((hi[1] - lo[1]) / CELL) + 1;
  const nz = Math.ceil((hi[2] - lo[2]) / CELL) + 1;
  const val = new Float32Array(nx * ny * nz);
  const at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    val[at(i, j, k)] = field(lo[0] + i * CELL, lo[1] + j * CELL, lo[2] + k * CELL);
  }

  // One vertex per cell the surface passes through, at the mean of its edge crossings.
  const cellVert = new Int32Array(nx * ny * nz).fill(-1);
  const pos = [];
  const corner = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const v = new Float64Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0;
    for (let c = 0; c < 8; c++) {
      v[c] = val[at(i + corner[c][0], j + corner[c][1], k + corner[c][2])];
      if (v[c] < 0) mask |= 1 << c;
    }
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of edges) {
      if ((v[a] < 0) === (v[b] < 0)) continue;
      const t = v[a] / (v[a] - v[b]);
      sx += corner[a][0] + (corner[b][0] - corner[a][0]) * t;
      sy += corner[a][1] + (corner[b][1] - corner[a][1]) * t;
      sz += corner[a][2] + (corner[b][2] - corner[a][2]) * t;
      n++;
    }
    cellVert[at(i, j, k)] = pos.length / 3;
    pos.push(lo[0] + (i + sx / n) * CELL, lo[1] + (j + sy / n) * CELL, lo[2] + (k + sz / n) * CELL);
  }

  // Normals straight from the field, and a soft contact shadow where skin meets skin or rim.
  const nv = pos.length / 3;
  const nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3);
  const e = CELL * 0.5;
  for (let i = 0; i < nv; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    let gx = field(x + e, y, z) - field(x - e, y, z);
    let gy = field(x, y + e, z) - field(x, y - e, z);
    let gz = field(x, y, z + e) - field(x, y, z - e);
    const l = Math.hypot(gx, gy, gz) || 1;
    gx /= l; gy /= l; gz /= l;
    nor[i * 3] = gx; nor[i * 3 + 1] = gy; nor[i * 3 + 2] = gz;
    let ao = 0;
    for (const h of [0.004, 0.009]) {
      ao += Math.max(0, Math.min(1, occluder(x + gx * h, y + gy * h, z + gz * h) / h));
    }
    const shade = 0.42 + 0.58 * (ao / 2);
    col[i * 3] = shade; col[i * 3 + 1] = shade; col[i * 3 + 2] = shade;
  }

  // Quads around every grid edge that crosses the surface.
  const idx = [];
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s0 = val[at(i, j, k)] < 0;
    if (s0 !== (val[at(i + 1, j, k)] < 0)) {
      quad(cellVert[at(i, j - 1, k - 1)], cellVert[at(i, j, k - 1)], cellVert[at(i, j, k)], cellVert[at(i, j - 1, k)], !s0);
    }
    if (s0 !== (val[at(i, j + 1, k)] < 0)) {
      quad(cellVert[at(i - 1, j, k - 1)], cellVert[at(i - 1, j, k)], cellVert[at(i, j, k)], cellVert[at(i, j, k - 1)], !s0);
    }
    if (s0 !== (val[at(i, j, k + 1)] < 0)) {
      quad(cellVert[at(i - 1, j - 1, k)], cellVert[at(i, j - 1, k)], cellVert[at(i, j, k)], cellVert[at(i - 1, j, k)], !s0);
    }
  }
  return { pos: new Float32Array(pos), nor, col, idx };
}

// ---- assembly ----------------------------------------------------------------------------

// The hands are inside the cab, but nothing in the scene casts shadows, so far-off point
// lights (the trailer's tail lamp, twelve metres behind) would shine straight through the
// bodywork and stain the skin red. Skin only takes point light from close by.
export function inCab(material) {
  material.onBeforeCompile = (shader) => {
    const call = 'getPointLightInfo( pointLight, geometryPosition, directLight );';
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_begin>',
      THREE.ShaderChunk.lights_fragment_begin.replace(
        call, call + '\n\t\tif ( distance( pointLight.position, geometryPosition ) > 4.0 ) directLight.color = vec3( 0.0 );'),
    );
  };
  material.customProgramCacheKey = () => 'in-cab';
  return material;
}

const cache = new Map();
function canonicalHand(R, r, arm, pose) {
  const key = [R, r, pose, ...(arm || []).map((v) => v.toFixed(2))].join(',');
  if (!cache.has(key)) {
    const s = sculpt(R, r, arm, pose);
    cache.set(key, { ...mesh(s.field, s.occluder, s.lo, s.hi), wrist: s.wrist, nails: s.nails, tip: s.tip, back: s.back, arm: s.arm, frame: s.frame, thumbTip: s.thumbTip });
  }
  return cache.get(key);
}

// Turns a sculpt from the canonical frame into meshes placed by `basis` (which may mirror it).
function skinned(hand, basis, skin, nail) {
  const pose = new THREE.Group();
  const mirrored = basis.determinant() < 0;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(hand.pos.slice(), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(hand.nor.slice(), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(hand.col, 3));
  const idx = hand.idx.slice();
  if (mirrored) for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  geo.setIndex(idx);
  geo.applyMatrix4(basis);
  geo.computeBoundingSphere();
  const mat = inCab(skin.clone());
  mat.vertexColors = true;
  pose.add(new THREE.Mesh(geo, mat));

  if (nail) {
    const ng = new THREE.BufferGeometry();
    const np = hand.nails.pos.slice();
    if (mirrored) { // keep the plates facing outwards after the mirror
      for (let i = 0; i < np.length; i += 9) {
        for (let k = 0; k < 3; k++) { const t = np[i + 3 + k]; np[i + 3 + k] = np[i + 6 + k]; np[i + 6 + k] = t; }
      }
    }
    ng.setAttribute('position', new THREE.BufferAttribute(np, 3));
    ng.setAttribute('normal', new THREE.BufferAttribute(hand.nails.nor.slice(), 3));
    ng.applyMatrix4(basis);
    pose.add(new THREE.Mesh(ng, inCab(nail.clone())));
  }
  return pose;
}

/**
 * The same hand wrapped round an upright cup of the given radius: fingers round the far side,
 * thumb round the near side. Built in the cup's own space: origin on the cup's axis at the
 * middle of the grip, +y up the cup, the palm on the -x side (left hand) and the wrist
 * towards +z.
 * @returns { group, wrist, basis, turn } — basis maps the canonical grip frame into this space;
 *          `turn` (applied first) lines the cup grip up with the grip on the wheel
 */
export function buildCupHand(side, radius, skin, nail) {
  const m = side > 0 ? -1 : 1;
  const basis = new THREE.Matrix4().makeBasis(
    new THREE.Vector3(0, 1, 0), new THREE.Vector3(-0.66 * m, 0, -0.75), new THREE.Vector3(-0.75 * m, 0, 0.66));
  const hand = canonicalHand(1000, radius, null, 'cup');
  const group = skinned(hand, basis, skin, nail);
  const wrist = new THREE.Object3D();
  wrist.position.set(...hand.wrist).applyMatrix4(basis);
  group.add(wrist);
  // Laid over the wheel hand, it has to be turned round the rim as far as that grip is.
  const turn = new THREE.Matrix4().makeRotationX(CUP_GRIP.roll - WHEEL_GRIP.roll);
  return { group, wrist, basis, turn };
}

/**
 * Builds one hand in the steering wheel's own space.
 * @param a      angle of the grip on the rim (radians; 0 = 3 o'clock)
 * @param side   -1 left hand, +1 right hand
 * @param R      rim radius, r: rim tube radius
 * @param armDir optional direction from the wrist towards the elbow, in wheel space
 * @returns { group, wrist, grip, open, basis, reach } — wrist is where the sleeve attaches; `grip` and `open`
 *          are the closed and relaxed poses (show one at a time)
 */
export function buildHand(a, side, R, r, skin, nail, armDir) {
  const group = new THREE.Group();
  const u = new THREE.Vector3(Math.cos(a), Math.sin(a), 0);          // outward from the wheel centre
  const n = new THREE.Vector3(0, 0, 1);                               // towards the driver
  const x = new THREE.Vector3(-Math.sin(a), Math.cos(a), 0).multiplyScalar(side > 0 ? 1 : -1); // towards 12 o'clock
  const basis = new THREE.Matrix4().makeBasis(x, u, n).setPosition(u.clone().multiplyScalar(R));

  // Forearm direction in the canonical grip frame.
  const arm = armDir
    ? [armDir.dot(x), armDir.dot(u), armDir.dot(n)]
    : [-0.8, -0.56, 0.2];
  const grip = canonicalHand(R, r, arm, 'grip');
  const poses = [grip, canonicalHand(R, r, arm, 'open')].map((hand) => {
    const pose = skinned(hand, basis, skin, nail);
    group.add(pose);
    return pose;
  });
  poses[1].visible = false;

  // A frame riding on the open hand, for pointing it at things: origin at the index fingertip,
  // x along the hand from wrist to fingertip, y out of the back of the hand.
  const loose = canonicalHand(R, r, arm, 'open');
  const tip = new THREE.Vector3(...loose.tip).applyMatrix4(basis);
  const along = tip.clone().sub(new THREE.Vector3(...loose.wrist).applyMatrix4(basis)).normalize();
  const back = new THREE.Vector3(...loose.back).transformDirection(basis);
  back.addScaledVector(along, -back.dot(along)).normalize();
  const reach = new THREE.Matrix4().makeBasis(along, back, new THREE.Vector3().crossVectors(along, back)).setPosition(tip);

  const wrist = new THREE.Object3D();
  wrist.position.set(...grip.wrist).applyMatrix4(basis);
  group.add(wrist);
  return { group, wrist, grip: poses[0], open: poses[1], basis, reach };
}

/**
 * A fist closed round a straight handle (a torch): the pole grip from the steering wheel, on
 * a straight tube. Built in the caller's space.
 * @param side    -1 left hand, +1 right hand
 * @param radius  radius of the handle
 * @param origin  point on the handle's axis at the middle of the grip
 * @param axis    unit vector along the handle, towards the thumb end of the fist
 * @param armHint roughly where the forearm should leave towards (it keeps its own angle to
 *                the handle; this only turns the fist round it)
 * @param thumbAlong the thumb lies along the handle instead of wrapping it
 * @returns { group, wrist: Vector3, arm: Vector3, thumb: Vector3 } wrist position, the direction of the forearm, the thumb's tip
 */
export function buildPoleHand(side, radius, origin, axis, armHint, skin, nail, thumbAlong = false) {
  // With the thumb along the handle it is held like a sabre: the handle lies slanted across
  // the palm and the forearm runs back nearly in line with it, off the heel of the hand.
  let arm = null;
  if (thumbAlong) { const D = canonicalHand(1000, radius, null, 'torch').frame.D; arm = norm(add([-1, 0, 0], D, 0.38)); }
  const hand = canonicalHand(1000, radius, arm, thumbAlong ? 'torch' : 'grip');
  const mirror = side > 0 ? -1 : 1;                       // the sculpt is a left hand
  const A = new THREE.Vector3(hand.arm[0], hand.arm[1], hand.arm[2] * mirror);
  const e1 = new THREE.Vector3(1, 0, 0), e2 = A.clone().addScaledVector(e1, -A.x).normalize(), e3 = new THREE.Vector3().crossVectors(e1, e2);
  const f1 = axis.clone().normalize(), f2 = armHint.clone().addScaledVector(f1, -armHint.dot(f1)).normalize(), f3 = new THREE.Vector3().crossVectors(f1, f2);
  const rot = new THREE.Matrix4().makeBasis(f1, f2, f3).multiply(new THREE.Matrix4().makeBasis(e1, e2, e3).transpose());
  const basis = rot.clone().multiply(new THREE.Matrix4().makeScale(1, 1, mirror)).setPosition(origin);
  const group = skinned(hand, basis, skin, nail);
  return { group, wrist: new THREE.Vector3(...hand.wrist).applyMatrix4(basis), arm: A.applyMatrix4(rot).normalize(), thumb: new THREE.Vector3(...hand.thumbTip).applyMatrix4(basis) };
}

/**
 * A left hand, palm up, under the edge of a box: the box rests on the palm and the fingers
 * turn up at the knuckles and lie against its side. Built in the box edge's space: origin on the box's bottom edge under the
 * middle finger, +x out through the side the fingers lie on, +y up, the edge along z (the
 * thumb is towards -z).
 * @returns { group, wrist: Vector3, arm: Vector3 }
 */
export function buildCradleHand(skin, nail, armDir = null) {
  const { D, Lt, N } = canonicalHand(1000, 0.016, null, 'cradle').frame;
  const v = (a, k = 1) => new THREE.Vector3(a[0] * k, a[1] * k, a[2] * k);
  // Finger direction -> +x, palm side -> +y, thumb -> -z.
  const rot = new THREE.Matrix4().makeBasis(v(D, -1), v(N, -1), v(Lt, -1)).transpose();
  // The forearm leaves along the palm, turned a little towards the little-finger side (his
  // elbow is back by his ribs) and dropping slightly.
  const arm = (armDir ? armDir.clone() : new THREE.Vector3(-Math.cos(0.42), -0.1, Math.sin(0.42))).normalize();
  const hand = canonicalHand(1000, 0.016, arm.clone().applyMatrix4(rot.clone().transpose()).toArray(), 'cradle');
  const pad = 0.0098;   // the box's faces lie on the pads of the fingers
  const corner = v(hand.frame.hook).applyMatrix4(rot).add(new THREE.Vector3(-pad, pad, 0));
  const basis = rot.clone().setPosition(corner.multiplyScalar(-1));
  const group = skinned(hand, basis, skin, nail);
  return { group, wrist: new THREE.Vector3(...hand.wrist).applyMatrix4(basis), arm };
}

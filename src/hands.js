// Ray's hands, gripping the steering wheel at ten and two.
// Built anatomically: a palm, four fingers of three joints each curled around the rim,
// and a two-joint thumb hooked around the inside of the wheel.
import * as THREE from 'three';

const Y = new THREE.Vector3(0, 1, 0);

// A rounded limb segment (capsule) from a to b.
function limb(a, b, radius, mat) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(radius, Math.max(0.001, len), 3, 8), mat);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(Y, dir.normalize());
  return m;
}
function ball(p, radius, mat, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(radius, 10, 8), mat);
  m.position.copy(p);
  m.scale.set(sx, sy, sz);
  return m;
}

// Fingers, index to pinky: spread along the rim, thickness, length scale.
const FINGERS = [
  { off: 0.027, r: 0.0092, len: 1.0 },
  { off: 0.009, r: 0.0098, len: 1.08 },
  { off: -0.009, r: 0.0092, len: 1.02 },
  { off: -0.026, r: 0.0080, len: 0.82 },
];
const PHALANX = [0.044, 0.027, 0.021]; // proximal, middle, distal (metres)

/**
 * Builds one hand in the steering wheel's own space.
 * @param a      angle of the grip on the rim (radians; 0 = 3 o'clock)
 * @param side   -1 left hand, +1 right hand
 * @param R      rim radius, r: rim tube radius
 * @returns { group, wrist } — wrist is where the sleeve attaches
 */
export function buildHand(a, side, R, r, skin, nail) {
  const group = new THREE.Group();
  const P = new THREE.Vector3(Math.cos(a) * R, Math.sin(a) * R, 0); // grip point on the rim centre line
  const u = new THREE.Vector3(Math.cos(a), Math.sin(a), 0);         // outward from the wheel centre
  const n = new THREE.Vector3(0, 0, 1);                              // towards the driver
  const t = new THREE.Vector3(-Math.sin(a), Math.cos(a), 0);         // along the rim
  const toTop = side > 0 ? 1 : -1;                                   // index finger sits towards 12 o'clock
  // Point on a circle around the rim tube: theta 0 = driver side, 90° = outer edge, 180° = far side.
  const around = (theta, rad, along = 0) =>
    P.clone().addScaledVector(n, Math.cos(theta) * rad).addScaledVector(u, Math.sin(theta) * rad).addScaledVector(t, along * toTop);

  // Palm: runs from the knuckles (over the rim) back towards the wheel centre and the driver.
  const palmDir = u.clone().multiplyScalar(-0.88).addScaledVector(n, 0.48).normalize();
  const back = u.clone().multiplyScalar(0.48).addScaledVector(n, 0.88).normalize(); // back of the hand
  const knuckleLine = around(0.12, r + 0.013);
  const palmLen = 0.088;
  const palmCentre = knuckleLine.clone().addScaledVector(palmDir, palmLen * 0.5).addScaledVector(back, 0.004);
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), skin);
  palm.position.copy(palmCentre);
  // Orient: x along the rim, y out of the back of the hand, z along the palm.
  const z = new THREE.Vector3().crossVectors(t, back).normalize();
  palm.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(t, back, z));
  palm.scale.set(0.086, 0.03, palmLen + 0.01);
  group.add(palm);

  // Fingers curl over the outer edge of the rim and round behind it.
  FINGERS.forEach((f, i) => {
    const along = f.off;
    const ring = r + f.r + 0.001;
    const knuckle = around(0.12, r + 0.013, along);
    group.add(ball(knuckle, f.r * 1.25, skin));
    let theta = 0.35, prev = knuckle;
    PHALANX.forEach((len, j) => {
      const L = len * f.len;
      theta += L / ring;                       // arc the segment around the rim
      const next = around(theta, ring, along);
      group.add(limb(prev, next, f.r * (1 - j * 0.07), skin));
      if (j < 2) group.add(ball(next, f.r * 1.02, skin)); // joint
      prev = next;
    });
    if (i < 4) group.add(ball(prev, f.r * 0.7, nail, 1, 0.6, 1));
  });

  // Thumb: from the base of the palm on the index side, hooking round the inside of the rim.
  const thumbBase = knuckleLine.clone().addScaledVector(palmDir, palmLen * 0.62).addScaledVector(t, 0.04 * toTop).addScaledVector(back, -0.008);
  group.add(ball(thumbBase, 0.017, skin, 1, 0.8, 1.2)); // the fleshy pad at the base of the thumb
  const thumbMid = around(-0.95, r + 0.012, 0.042);
  const thumbTip = around(-1.75, r + 0.01, 0.036);
  group.add(limb(thumbBase, thumbMid, 0.0105, skin));
  group.add(ball(thumbMid, 0.0108, skin));
  group.add(limb(thumbMid, thumbTip, 0.0098, skin));

  // Wrist: just past the heel of the palm.
  const wristPos = knuckleLine.clone().addScaledVector(palmDir, palmLen + 0.018).addScaledVector(back, -0.004);
  group.add(ball(wristPos, 0.026, skin, 1.35, 0.85, 1));
  const wrist = new THREE.Object3D();
  wrist.position.copy(wristPos);
  group.add(wrist);
  return { group, wrist };
}

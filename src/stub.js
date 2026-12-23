// A stand-in delivery place: a gravel yard, a shed with one lamp over its door, and a slot.
// It is also the smallest complete example of what a place's builder has to return.
import * as THREE from 'three';
import { ROAD_HALF } from './road.js';
import { kit, ribbon, smooth, borrowLight } from './placekit.js';

export function buildStub(place) {
  const local = new THREE.Group();
  const { colliders, mat, box } = kit(local);
  const { verge } = place, { s0, s1 } = place.zone;
  const depth = (s) => -ROAD_HALF - 14 * smooth(s, verge.s0, s0 - 4) * (1 - smooth(s, s1 + 2, verge.s1));
  place.group.add(new THREE.Mesh(ribbon(verge.s0, verge.s1, depth, -ROAD_HALF + 0.3, -0.012, 2), mat(0x4b473d, { roughness: 1 })));
  const FRONT = -14;
  box(6, 3, 9, mat(0x5a584e), FRONT - 3, 1.5, 0, true);
  box(0.08, 2.1, 0.95, mat(0x3d2d20), FRONT + 0.03, 1.05, 2);
  const slot = new THREE.Vector3(FRONT, 1.15, 0.6);
  box(0.05, 0.3, 0.46, mat(0x5e2c22), FRONT + 0.03, slot.y, slot.z);
  const lamp = borrowLight(0xffd9a0, 14, 12, 1.6);
  lamp.position.set(FRONT + 0.8, 2.6, 2);
  local.add(lamp);
  place.local.add(local);
  return {
    colliders, slot, slotStand: new THREE.Vector3(FRONT + 1, 0, slot.z),
    bounds: { x0: FRONT + 0.3, x1: 7.5, z0: -(place.def.half + 8), z1: place.def.half + 8 },
    buzzAt: new THREE.Vector3(FRONT, 2.6, 2), buzz: 0, follow: false,
    update() {},
  };
}

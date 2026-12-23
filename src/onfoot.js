// Ray on foot: a slow first-person walker with a torch in his right hand and, sometimes, a
// parcel under his left arm. Used at delivery stops, when he climbs down from the cab.
import * as THREE from 'three';
import { buildPoleHand, buildCradleHand } from './hands.js';
import { LAYER_MAIN_ONLY, LAYER_OUTSIDE_ONLY } from './lorry.js';

const EYE_HEIGHT = 1.65;
const WALK = 1.75;          // metres per second: he is tired, it is raining
const STRIDE = 0.78;        // metres per footstep
const RADIUS = 0.32;        // body radius for collisions
const TORCH_R = 0.018;      // radius of the torch's barrel

export class OnFoot {
  constructor(scene) {
    this.pos = new THREE.Vector3();
    this.yaw = 0; this.pitch = 0;
    this.shake = 0;   // a flinch: set it to 1 and the head jerks and shudders, then settles
    this.speed = 0;           // current walking speed
    this.phase = 0;           // footsteps walked, fractional
    this.active = false;
    this.torchOn = true;
    this.carrying = false;
    this.onStep = null;       // called with the step count at each footfall
    this.drag = 1;            // below 1 when something slows him (long grass)
    this.floor = 0;           // which storey he is on (a collider with a `floor` only stops him there)
    this.floorY = 0;          // and how high its floor is

    this.rig = new THREE.Object3D();
    this.rig.rotation.order = 'YXZ';
    this.camera = new THREE.PerspectiveCamera(68, 16 / 9, 0.05, 400);
    this.camera.layers.enable(LAYER_MAIN_ONLY);   // the cab's interior, seen through its windows
    this.camera.layers.enable(LAYER_OUTSIDE_ONLY);   // and the glow round its lamps
    this.rig.add(this.camera);
    this.rig.visible = false;
    scene.add(this.rig);

    const skin = new THREE.MeshStandardMaterial({ color: 0x8a6f60, roughness: 0.75 });
    const nail = new THREE.MeshStandardMaterial({ color: 0xa08a80, roughness: 0.4 });
    const sleeve = new THREE.MeshStandardMaterial({ color: 0x2b3440, roughness: 0.95 });
    const cuffMat = new THREE.MeshStandardMaterial({ color: 0x222a34, roughness: 0.9 });
    // A jacket sleeve from the wrist back along the forearm, far enough to leave the view,
    // with a cuff round the wrist. Both ends are closed.
    const forearm = (wrist, dir, len = 0.5, back = -0.012) => {
      const g = new THREE.Group();
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.035, len, 12).translate(0, len / 2 + 0.004, 0), sleeve);
      tube.scale.z = 0.86;   // forearms are not round
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.037, 0.034, 12).translate(0, 0.017, 0), cuffMat);
      cuff.scale.z = 0.86;
      g.add(tube, cuff);
      g.position.copy(wrist).addScaledVector(dir, back);
      g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      return g;
    };

    // Right hand: a fist closed round a rubber torch, held low on the right and pointing
    // where he looks. The forearm comes up to it from the elbow at his side.
    const right = (this.right = new THREE.Group());
    const rubber = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.6 });
    const steel = new THREE.MeshStandardMaterial({ color: 0x4a4e54, roughness: 0.4, metalness: 0.5 });
    const torch = new THREE.Group();          // +y is the way the torch points; the fist is at its origin
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(TORCH_R - 0.0012, TORCH_R - 0.0012, 0.17, 12).translate(0, 0.005, 0), rubber);
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(TORCH_R + 0.001, TORCH_R + 0.001, 0.016, 12).translate(0, -0.086, 0), steel);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.031, TORCH_R - 0.0012, 0.04, 12).translate(0, 0.11, 0), rubber);
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.031, 0.03, 12).translate(0, 0.145, 0), steel);
    this.lens = new THREE.Mesh(new THREE.CircleGeometry(0.028, 12).rotateX(-Math.PI / 2).translate(0, 0.1605, 0), new THREE.MeshBasicMaterial({ color: 0xf2f6ff }));
    torch.add(barrel, tail, neck, head, this.lens);
    const aim = new THREE.Vector3(-0.07, 0.085, -1).normalize();
    torch.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), aim);
    // Overhand: knuckles and the back of the hand up, fingers under the barrel and up its far
    // side, thumb along the top on the switch; the forearm comes in from the lower right.
    const fist = buildPoleHand(1, TORCH_R, new THREE.Vector3(), aim, new THREE.Vector3(0.35, 0.9, 0), skin, nail, true);
    // Rolled about the barrel so that from the eye it is the knuckles that show.
    const roll = new THREE.Quaternion().setFromAxisAngle(aim, -0.6);
    fist.group.applyQuaternion(roll);
    for (const v of [fist.wrist, fist.arm, fist.thumb]) v.applyQuaternion(roll);
    const button = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.006, 0.02), steel);
    button.position.copy(fist.thumb).multiplyScalar(0.93);
    button.quaternion.copy(roll).multiply(torch.quaternion);
    right.add(button);
    // The wrist gives a little, so the forearm still comes up from his hip rather than over the top.
    fist.arm.lerp(new THREE.Vector3(0.3, -0.5, 0.8).normalize(), 0.15).normalize();
    right.add(torch, fist.group, forearm(fist.wrist, fist.arm, 0.5, 0.03));
    right.position.set(0.25, -0.24, -0.46);
    this.camera.add(right);

    // The beam leaves from the lens and goes with the hand. The light itself stays in the scene
    // and is never hidden, only dimmed to 0: in three.js a change in the number of visible lights
    // recompiles every shader, a long stall. It follows two markers in the hand (syncBeam).
    this.beam = new THREE.SpotLight(0xdfe8ff, 0, 38, 0.36, 0.55, 1.6);
    scene.add(this.beam, this.beam.target);
    this.beamFrom = new THREE.Object3D(); this.beamFrom.position.copy(aim).multiplyScalar(0.17);
    this.beamTo = new THREE.Object3D(); this.beamTo.position.copy(aim).multiplyScalar(12);
    right.add(this.beamFrom, this.beamTo);

    // Left arm: the parcel carried on the upturned palm and forearm, against his hip. With
    // nothing to carry the arm hangs out of view.
    const left = (this.left = new THREE.Group());
    const card = new THREE.MeshStandardMaterial({ color: 0x8a6a45, roughness: 1 });
    const tape = new THREE.MeshStandardMaterial({ color: 0xb9a57a, roughness: 0.7 });
    const BOX = { w: 0.3, h: 0.2, d: 0.36 };
    const parcel = new THREE.Mesh(new THREE.BoxGeometry(BOX.w, BOX.h, BOX.d), card);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.05, BOX.h + 0.002, BOX.d + 0.002), tape);
    const labelTex = (() => {
      const c = document.createElement('canvas'); c.width = 32; c.height = 20;
      const g = c.getContext('2d');
      g.fillStyle = '#e4e0d0'; g.fillRect(0, 0, 32, 20);
      g.fillStyle = '#222'; for (let y = 3; y < 12; y += 3) g.fillRect(3, y, 14 + (y * 5) % 9, 1);
      for (let x = 3; x < 29; x += 2) g.fillRect(x, 14, 1, 4);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter;
      return t;
    })();
    const label = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.08).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.9 }));
    label.position.set(-0.07, BOX.h / 2 + 0.002, -0.07);
    parcel.add(strip, label);
    const palm = buildCradleHand(skin, nail, new THREE.Vector3(-0.8, -0.3, 0.5));
    // The hand lies palm up under the box, fingers forward and turned up over its far bottom
    // edge; the forearm runs back under the box to his hip, and the box rests along it.
    const hold = new THREE.Group();
    hold.position.set(0.02, -BOX.h / 2, -BOX.d / 2);
    hold.rotation.y = Math.PI / 2;
    hold.add(palm.group, forearm(palm.wrist, palm.arm, 0.62));
    left.add(parcel, hold);
    left.position.set(-0.2, -0.2, -0.66);
    left.rotation.set(0.1, -0.6, -0.07);
    left.visible = false;
    this.camera.add(left);
  }

  enter(x, z, yaw) {
    this.pos.set(x, 0, z);
    this.yaw = yaw; this.pitch = 0; this.speed = 0;
    this.drag = 1; this.floor = 0; this.floorY = 0;
    this.active = true;
    this.rig.visible = true;
    this.place();
  }
  leave() { this.active = false; this.rig.visible = false; this.beam.intensity = 0; this.setCarrying(false); }
  // Put the beam where the torch in his hand is pointing.
  syncBeam() {
    this.rig.updateMatrixWorld(true);
    this.beam.position.setFromMatrixPosition(this.beamFrom.matrixWorld);
    this.beam.target.position.setFromMatrixPosition(this.beamTo.matrixWorld);
    this.beam.target.updateMatrixWorld();
    if (!this.rig.visible || !this.right.visible) this.beam.intensity = 0;
  }

  look(dx, dy) {
    this.yaw -= dx * 0.0022;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.0022, -1.2, 1.2);
  }
  setTorch(on) { this.torchOn = on; }
  setCarrying(on) { this.carrying = on; this.left.visible = on; }

  // Direction he is facing, on the ground.
  forward(out = new THREE.Vector3()) { return out.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); }

  /**
   * @param keys      the keyboard state
   * @param solids    [{ inv: Matrix4 world->local, fwd: Matrix4 local->world, x0, x1, z0, z1 }]
   * @param bounds    { inv, fwd, x0, x1, z0, z1 }: he is kept inside this box
   */
  update(dt, keys, solids, bounds) {
    this.shake *= Math.exp(-dt * 4);
    const f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
    const r = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    const want = f || r ? WALK * (f < 0 ? 0.7 : 1) * (this.carrying ? 0.9 : 1) * this.drag : 0;
    this.speed += (want - this.speed) * Math.min(1, dt * 9);
    if (f || r) {
      const l = Math.hypot(f, r);
      const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
      this.dirX = (-sin * f + cos * r) / l;
      this.dirZ = (-cos * f - sin * r) / l;
    }
    const from = this.pos.clone();
    if (this.speed > 0.01) {
      this.pos.x += (this.dirX || 0) * this.speed * dt;
      this.pos.z += (this.dirZ || 0) * this.speed * dt;
    }

    // Collisions: pushed out of each solid along its nearest face, kept inside the bounds.
    const p = new THREE.Vector3();
    for (const s of solids) {
      if (s.off || (s.floor !== undefined && s.floor !== this.floor)) continue;
      p.copy(this.pos).applyMatrix4(s.inv);
      const x0 = s.x0 - RADIUS, x1 = s.x1 + RADIUS, z0 = s.z0 - RADIUS, z1 = s.z1 + RADIUS;
      if (p.x <= x0 || p.x >= x1 || p.z <= z0 || p.z >= z1) continue;
      const dx0 = p.x - x0, dx1 = x1 - p.x, dz0 = p.z - z0, dz1 = z1 - p.z;
      const m = Math.min(dx0, dx1, dz0, dz1);
      if (m === dx0) p.x = x0; else if (m === dx1) p.x = x1; else if (m === dz0) p.z = z0; else p.z = z1;
      p.y = 0;
      this.pos.copy(p.applyMatrix4(s.fwd));
    }
    if (bounds) {
      p.copy(this.pos).applyMatrix4(bounds.inv);
      p.x = THREE.MathUtils.clamp(p.x, bounds.x0, bounds.x1);
      p.z = THREE.MathUtils.clamp(p.z, bounds.z0, bounds.z1);
      p.y = 0;
      this.pos.copy(p.applyMatrix4(bounds.fwd));
    }
    this.pos.y = 0;

    // Footsteps follow the ground actually covered, so walking into a wall is silent.
    const moved = Math.hypot(this.pos.x - from.x, this.pos.z - from.z);
    this.moving = moved > 0.4 * WALK * dt && this.speed > 0.3;
    const before = Math.floor(this.phase);
    this.phase += moved / STRIDE;
    if (Math.floor(this.phase) > before) this.onStep?.(Math.floor(this.phase));
    this.place();
    return this.moving;
  }

  place() {
    // Head-bob: a small dip at each footfall and a sway from foot to foot.
    const a = Math.min(1, this.speed / WALK);
    const bob = -Math.abs(Math.sin(this.phase * Math.PI)) * 0.045 * a;
    const sway = Math.sin(this.phase * Math.PI) * 0.018 * a;
    const j = this.shake > 0.01 ? this.shake : 0, r = () => (Math.random() - 0.5) * j;
    this.rig.position.set(this.pos.x + r() * 0.06, this.floorY + EYE_HEIGHT + bob + r() * 0.05 - j * 0.04, this.pos.z + r() * 0.06);
    this.rig.rotation.set(this.pitch + r() * 0.05 + j * 0.06, this.yaw + r() * 0.05, sway * 0.4 + r() * 0.04);
    // The hands lag the bob a little, and the torch dips when he looks steeply up or down.
    this.right.position.set(0.25 - sway, -0.24 - bob * 0.6, -0.46);
    // The parcel is heavier: it dips later and further, and rocks a little from foot to foot.
    const lag = -Math.abs(Math.sin((this.phase - 0.12) * Math.PI)) * 0.045 * a;
    this.left.position.set(-0.2 - sway * 1.3, -0.2 - lag * 0.8, -0.66);
    this.left.rotation.set(0.1 + lag * 0.5, -0.6, -0.07 + sway * 0.9);
    this.beam.intensity = this.torchOn ? 90 : 0;
    this.syncBeam();
    this.lens.material.color.setHex(this.torchOn ? 0xf2f6ff : 0x30343a);
  }
}

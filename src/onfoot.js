// Ray on foot: a slow first-person walker with a torch in his right hand and, sometimes, a
// parcel under his left arm. Used at delivery stops, when he climbs down from the cab.
import * as THREE from 'three';
import { buildCupHand } from './hands.js';
import { LAYER_MAIN_ONLY, LAYER_OUTSIDE_ONLY } from './lorry.js';

const EYE_HEIGHT = 1.65;
const WALK = 1.75;          // metres per second: he is tired, it is raining
const STRIDE = 0.78;        // metres per footstep
const RADIUS = 0.32;        // body radius for collisions
const TORCH_R = 0.021;      // radius of the torch's barrel

export class OnFoot {
  constructor(scene) {
    this.pos = new THREE.Vector3();
    this.yaw = 0; this.pitch = 0;
    this.speed = 0;           // current walking speed
    this.phase = 0;           // footsteps walked, fractional
    this.active = false;
    this.torchOn = true;
    this.carrying = false;
    this.onStep = null;       // called with the step count at each footfall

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
    const arm = (from, to) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.05, 1, 10).translate(0, 0.5, 0), sleeve);
      const dir = new THREE.Vector3().subVectors(to, from);
      m.position.copy(from);
      m.scale.y = dir.length();
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      return m;
    };

    // Right hand: a fist round a rubber torch, held low and pointing where he looks.
    const right = (this.right = new THREE.Group());
    const rubber = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.6 });
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(TORCH_R - 0.003, TORCH_R - 0.003, 0.2, 10), rubber);
    barrel.position.y = 0.02;
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.034, TORCH_R - 0.003, 0.06, 12), rubber);
    head.position.y = 0.15;
    this.lens = new THREE.Mesh(new THREE.CircleGeometry(0.03, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xf2f6ff }));
    this.lens.position.y = 0.181;
    const fist = buildCupHand(1, TORCH_R, skin, nail);
    const torch = new THREE.Group();          // +y is the way the torch points
    torch.add(barrel, head, this.lens, fist.group);
    fist.group.rotation.y = 2.5;              // turn the fist round the barrel: knuckles up and out
    torch.rotation.set(-Math.PI / 2 + 0.06, 0, 0, 'YXZ');
    torch.rotation.y = 0.05;
    right.add(torch);
    right.position.set(0.25, -0.24, -0.46);
    torch.updateMatrixWorld(true);
    right.updateMatrixWorld(true);
    const wristR = fist.wrist.getWorldPosition(new THREE.Vector3()).sub(right.position);
    right.add(arm(wristR, new THREE.Vector3(0.14, -0.36, 0.5)));
    this.camera.add(right);

    this.beam = new THREE.SpotLight(0xdfe8ff, 90, 34, 0.36, 0.55, 1.7);
    this.beam.position.set(0.25, -0.2, -0.6);
    this.beam.target.position.set(0.08, -0.12, -12);
    this.camera.add(this.beam, this.beam.target);

    // Left arm: a cardboard parcel held against his side, the hand gripping its top outer edge.
    const left = (this.left = new THREE.Group());
    const card = new THREE.MeshStandardMaterial({ color: 0x8a6a45, roughness: 1 });
    const tape = new THREE.MeshStandardMaterial({ color: 0xb9a57a, roughness: 0.7 });
    const parcel = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.36), card);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.202, 0.362), tape);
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
    label.position.set(0.05, 0.102, -0.08);
    parcel.add(strip, label);
    const palm = buildCupHand(-1, 0.0378, skin, nail);
    palm.group.rotation.x = Math.PI / 2;      // palm on the box's outer side, fingers over the top edge
    palm.group.position.set(-0.118, 0.066, -0.06);
    left.add(parcel, palm.group);
    left.position.set(-0.27, -0.33, -0.5);
    left.rotation.set(0.12, 0.25, 0.06);
    left.updateMatrixWorld(true);
    const wristL = left.worldToLocal(palm.wrist.getWorldPosition(new THREE.Vector3()));
    left.add(arm(wristL, left.worldToLocal(new THREE.Vector3(-0.2, -0.42, 0.45))));
    left.visible = false;
    this.camera.add(left);
  }

  enter(x, z, yaw) {
    this.pos.set(x, 0, z);
    this.yaw = yaw; this.pitch = 0; this.speed = 0;
    this.active = true;
    this.rig.visible = true;
    this.place();
  }
  leave() { this.active = false; this.rig.visible = false; this.setCarrying(false); }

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
    const f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
    const r = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    const want = f || r ? WALK * (f < 0 ? 0.7 : 1) * (this.carrying ? 0.9 : 1) : 0;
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
    this.rig.position.set(this.pos.x, EYE_HEIGHT + bob, this.pos.z);
    this.rig.rotation.set(this.pitch, this.yaw, sway * 0.4);
    // The hands lag the bob a little, and the torch dips when he looks steeply up or down.
    this.right.position.set(0.25 - sway, -0.24 - bob * 0.6, -0.46);
    this.left.position.set(-0.27 - sway, -0.33 - bob * 0.5, -0.5);
    this.beam.intensity = this.torchOn ? 90 : 0;
    this.lens.material.color.setHex(this.torchOn ? 0xf2f6ff : 0x30343a);
  }
}

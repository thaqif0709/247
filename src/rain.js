// Falling rain: streaks in a box around the lorry, stretched by the lorry's own speed.
import * as THREE from 'three';

const COUNT = 1820;   // (a downpour; steady rain draws about 1300 of them)
const BOX = { x: 22, yTop: 14, zAhead: 45, zBehind: 15 };
const FALL = 11;

export class Rain {
  // `amount`: 1 is steady rain, more is a downpour, 0 is a dry night.
  constructor(scene, amount = 1) {
    this.pos = new Float32Array(COUNT * 6);
    this.drops = new Float32Array(COUNT * 3); // world-relative offsets from the lorry
    for (let i = 0; i < COUNT; i++) this.respawn(i, true);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.mesh = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0x8496a4, transparent: true, opacity: 0.22 * Math.min(1.5, 0.5 + amount * 0.5) }));
    this.mesh.frustumCulled = false;
    this.mesh.layers.enableAll();
    this.mesh.geometry.setDrawRange(0, Math.round(COUNT * Math.min(1, amount / 1.4)) * 2);
    this.mesh.visible = amount > 0;
    scene.add(this.mesh);
  }

  respawn(i, anywhere) {
    const d = this.drops;
    d[i * 3] = (Math.random() * 2 - 1) * BOX.x;
    d[i * 3 + 1] = anywhere ? Math.random() * BOX.yTop : BOX.yTop * (0.7 + Math.random() * 0.3);
    d[i * 3 + 2] = -BOX.zAhead + Math.random() * (BOX.zAhead + BOX.zBehind);
  }

  // vx, vz: lorry velocity in world space. fx, fz: lorry forward direction.
  update(dt, lorryPos, vx, vz, fx, fz) {
    const d = this.drops, p = this.pos;
    this.mesh.position.set(lorryPos.x, 0, lorryPos.z);
    // Streak = fall velocity relative to the moving lorry.
    const rx = vx * 0.02, ry = FALL * 0.03, rz = vz * 0.02;
    for (let i = 0; i < COUNT; i++) {
      let x = d[i * 3] - vx * dt, y = d[i * 3 + 1] - FALL * dt, z = d[i * 3 + 2] - vz * dt;
      // Keep drops in a box aligned to the lorry's heading.
      const along = -(x * fx + z * fz); // + = behind
      if (y < 0 || along > BOX.zBehind || along < -BOX.zAhead || Math.abs(x * fz - z * fx) > BOX.x) {
        const side = (Math.random() * 2 - 1) * BOX.x;
        const ahead = BOX.zAhead * (0.2 + Math.random() * 0.8);
        x = fx * ahead - fz * side;
        z = fz * ahead + fx * side;
        y = y < 0 ? BOX.yTop * Math.random() : y;
      }
      d[i * 3] = x; d[i * 3 + 1] = y; d[i * 3 + 2] = z;
      p[i * 6] = x; p[i * 6 + 1] = y; p[i * 6 + 2] = z;
      p[i * 6 + 3] = x + rx; p[i * 6 + 4] = y + ry; p[i * 6 + 5] = z + rz;
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
  }
}

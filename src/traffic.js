// Rare oncoming cars. Route 9 is supposed to be closed, so each one should feel wrong.
import * as THREE from 'three';
import { roadPoint, roadYaw } from './road.js';

const LANE = 1.9; // oncoming lane: traffic keeps left, so it passes on our right

export class Traffic {
  constructor(scene) {
    this.group = new THREE.Group();
    const body = new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.4, metalness: 0.3 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x050607, roughness: 0.1 });
    const lamp = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const add = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); this.group.add(b); return b; };
    add(1.8, 0.7, 4.4, body, 0, 0.6, 0);
    add(1.6, 0.55, 2.2, glass, 0, 1.2, 0.2);
    // The car drives towards +z in its own space, so its front is at -z here and we rotate it.
    this.lamps = [add(0.3, 0.14, 0.05, lamp, -0.6, 0.7, -2.22), add(0.3, 0.14, 0.05, lamp, 0.6, 0.7, -2.22)];
    this.light = new THREE.SpotLight(0xfff4e0, 0, 0, 0.45, 0.6, 1.4);
    this.light.position.set(0, 0.7, -2.3);
    this.light.target.position.set(0, 0, -40);
    // The spotlight is not in the car's group: hiding the car must not hide a light (that changes
    // the light count, and three.js then recompiles every shader). It follows the car instead.
    scene.add(this.light, this.light.target);
    this.group.visible = false;
    scene.add(this.group);
    this._v = new THREE.Vector3();

    this.active = false;
    this.timer = 55;
    this.s = 0;
    this.speed = 0;
  }

  update(dt, lorryS) {
    if (!this.active) {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.active = true;
        this.s = lorryS + 420;
        this.speed = 18 + Math.random() * 6;
        this.group.visible = true;
        this.light.intensity = 1200;
        this.place();   // put it on the road now, not where the last car vanished
      }
      return;
    }
    this.s -= this.speed * dt;
    this.place();
    if (this.s < lorryS - 60) this.reset();
  }

  place() {
    const p = roadPoint(this.s, LANE);
    this.group.position.set(p.x, 0, p.z);
    this.group.rotation.y = roadYaw(this.s) + Math.PI;
    this.group.updateMatrixWorld(true);   // lamps, spotlight and glare all read this frame's position
    this.light.position.copy(this.group.localToWorld(this._v.set(0, 0.7, -2.3)));
    this.light.target.position.copy(this.group.localToWorld(this._v.set(0, 0, -40)));
    this.light.updateMatrixWorld(); this.light.target.updateMatrixWorld();
  }

  reset() {
    this.active = false;
    this.group.visible = false;
    this.light.intensity = 0;
    this.timer = 60 + Math.random() * 80;
  }

  // Lorry footprint: about 2.5 m wide, 12.5 m long from the cab front backwards.
  collides(lorryS, lorryLat) {
    if (!this.active) return false;
    const ds = this.s - lorryS;
    return ds < 3.5 && ds > -13 && Math.abs(lorryLat - LANE) < 2.15;
  }

  lampWorld(out) {
    return this.group.localToWorld(out.set(0, 0.7, -2.3));
  }
}

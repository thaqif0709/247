// The lorry: cab interior, side mirrors, wipers, rain on the windscreen, dashboard and headlights.
// Lorry space: x right, y up, -z forward. Origin is on the ground under the cab.
import * as THREE from 'three';
import { buildHand } from './hands.js';

export const LAYER_MAIN_ONLY = 1;   // cab interior: seen by the driver, not in mirrors
export const LAYER_MIRROR_ONLY = 2; // things that exist only in the mirrors

// Right-hand drive (Malaysia / UK): the driver sits on the right.
export const EYE = new THREE.Vector3(0.55, 2.45, 0);

function onLayer(obj, layer) { obj.traverse((o) => o.layers.set(layer)); return obj; }

// Windscreen in lorry space.
const WS = { x0: -1.15, x1: 1.15, y0: 1.92, y1: 2.95, z: -1.06 };
const WS_W = WS.x1 - WS.x0, WS_H = WS.y1 - WS.y0;
const WIPER_LEN = 0.8;
const WIPER_REST = 0.06, WIPER_MAX = 2.45;

function box(w, h, d, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}

function canvasTexture(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return { canvas: c, ctx: c.getContext('2d'), tex: t };
}

export class Lorry {
  constructor(scene) {
    this.group = new THREE.Group();
    scene.add(this.group);

    // Driver's head (mouse look) and camera.
    this.head = new THREE.Object3D();
    this.head.position.copy(EYE);
    this.head.rotation.order = 'YXZ';
    this.group.add(this.head);
    this.camera = new THREE.PerspectiveCamera(68, 16 / 9, 0.05, 400);
    this.camera.layers.enable(LAYER_MAIN_ONLY);
    this.head.add(this.camera);

    this.buildCab();
    this.buildCargoBox();
    this.buildMirrors();
    this.buildWipersAndGlass();
    this.buildDashboard();
    this.buildRulesCard();
    this.buildLights();
    this.buildControls();

    this.wiperAngle = WIPER_REST;
    this.wiperPhase = 0;
    this.wipersOn = false;
    this.highBeams = false;
  }

  buildCab() {
    const dark = new THREE.MeshStandardMaterial({ color: 0x24262a, roughness: 0.9 });
    const darker = new THREE.MeshStandardMaterial({ color: 0x131417, roughness: 0.9 });
    const cab = new THREE.Group();
    cab.add(box(2.4, 0.5, 0.75, dark, 0, 1.67, -0.85));        // dashboard
    cab.add(box(2.4, 0.06, 2.3, darker, 0, 2.98, -0.05));       // roof
    cab.add(box(0.1, 1.1, 0.1, darker, -1.18, 2.44, -1.05));    // A-pillars
    cab.add(box(0.1, 1.1, 0.1, darker, 1.18, 2.44, -1.05));
    cab.add(box(2.4, 0.08, 0.08, darker, 0, 2.97, -1.06));      // windscreen header
    cab.add(box(0.06, 0.8, 2.1, dark, -1.2, 1.7, -0.05));       // doors (below windows)
    cab.add(box(0.06, 0.8, 2.1, dark, 1.2, 1.7, -0.05));
    cab.add(box(0.08, 0.95, 0.12, darker, -1.2, 2.52, 0.95));   // B-pillars
    cab.add(box(0.08, 0.95, 0.12, darker, 1.2, 2.52, 0.95));
    cab.add(box(2.4, 1.6, 0.06, darker, 0, 2.2, 1.0));          // back wall
    cab.add(box(0.06, 0.06, 2.1, darker, -1.2, 2.95, -0.05));   // door frame tops
    cab.add(box(0.06, 0.06, 2.1, darker, 1.2, 2.95, -0.05));
    // Sun visor, slightly down on the driver's side.
    const visor = box(0.7, 0.02, 0.3, dark, 0.55, 2.9, -0.8);
    visor.rotation.x = 0.35;
    cab.add(visor);

    // Steering wheel: tilted towards the driver; the inner group turns.
    this.wheel = new THREE.Group();
    this.wheel.position.set(0.55, 1.9, -0.45);
    this.wheel.rotation.x = -1.05;
    const wheelInner = new THREE.Group();
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.6 });
    wheelInner.add(new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.022, 8, 28), rimMat));
    for (const a of [0, 2.1, 4.2]) {
      const spoke = box(0.2, 0.03, 0.02, rimMat, Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0);
      spoke.rotation.z = a;
      wheelInner.add(spoke);
    }
    wheelInner.add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 12).rotateX(Math.PI / 2), rimMat));
    this.wheel.add(wheelInner);
    this.wheelInner = wheelInner;
    cab.add(this.wheel);

    // Ray's hands at ten and two. They ride on the wheel; the sleeves run back to his shoulders.
    const skin = new THREE.MeshStandardMaterial({ color: 0x8a6f60, roughness: 0.75 });
    const nail = new THREE.MeshStandardMaterial({ color: 0xa08a80, roughness: 0.4 });
    const sleeve = new THREE.MeshStandardMaterial({ color: 0x2b3440, roughness: 0.95 });
    const cuff = new THREE.MeshStandardMaterial({ color: 0x1e252e, roughness: 0.95 });
    this.hands = [];
    this.wheel.updateMatrix();
    const toWheel = this.wheel.matrix.clone().invert();
    for (const [a, side] of [[2.45, -1], [0.69, 1]]) {
      const shoulder = new THREE.Vector3(EYE.x + side * 0.24, EYE.y - 0.75, 0.25);
      // Forearm direction as seen from the wheel, so the wrist leaves the hand towards the elbow.
      const armDir = shoulder.clone().applyMatrix4(toWheel)
        .sub(new THREE.Vector3(Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0.04)).normalize();
      const { group, wrist } = buildHand(a, side, 0.22, 0.022, skin, nail, armDir);
      wheelInner.add(group);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.034, 1, 12).translate(0, 0.5, 0), sleeve);
      const armCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.0355, 0.06, 12).translate(0, 0.022, 0), cuff);
      cab.add(arm, armCuff);
      this.hands.push({ wrist, arm, cuff: armCuff, shoulder });
    }

    // Thermos on the dash.
    const thermos = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.24, 10),
      new THREE.MeshStandardMaterial({ color: 0x4a2a1f, roughness: 0.5 }));
    thermos.position.set(-0.25, 2.04, -0.75);
    cab.add(thermos);
    this.thermos = thermos;

    // Faint amber glow from the instruments so the cab isn't pure black.
    const glow = new THREE.PointLight(0xffc890, 0.12, 1.4, 2);
    glow.position.set(0.55, 1.98, -0.5);
    cab.add(glow);

    // A whisper of cold light from the windscreen onto the backs of his hands.
    const spill = new THREE.PointLight(0xa9c2c8, 0.3, 1.1, 2);
    spill.position.set(0.55, 2.4, -0.42);
    cab.add(spill);

    onLayer(cab, LAYER_MAIN_ONLY);
    glow.layers.enableAll();
    spill.layers.enableAll();
    this.group.add(cab);
  }

  buildCargoBox() {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#8c8a80'; g.fillRect(0, 0, 512, 128);
    g.fillStyle = '#7a3324'; g.fillRect(0, 88, 512, 14);
    g.fillStyle = '#2a2a2a'; g.font = 'bold 46px monospace'; g.textAlign = 'center';
    g.fillText('HALLOWAY FREIGHT', 256, 66);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const side = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 });
    const plain = new THREE.MeshStandardMaterial({ color: 0x8c8a80, roughness: 0.8 });
    // BoxGeometry face order: +x, -x, +y, -y, +z, -z
    const cargo = new THREE.Mesh(new THREE.BoxGeometry(2.5, 3.0, 10), [side, side, plain, plain, plain, plain]);
    cargo.position.set(0, 2.6, 6.3);
    this.group.add(cargo);
    // Lower cab exterior, seen in the mirrors.
    const cabBody = box(2.42, 1.6, 2.2, new THREE.MeshStandardMaterial({ color: 0x5c1f18, roughness: 0.6 }), 0, 1.0, -0.05);
    this.group.add(cabBody);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.9 });
    for (const z of [-0.2, 8.5, 9.9]) for (const x of [-1.15, 1.15]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.35, 14).rotateZ(Math.PI / 2), wheelMat);
      w.position.set(x, 0.5, z);
      this.group.add(w);
    }
    // Tail lights wash the road behind in red (visible in the mirrors).
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2010 });
    this.group.add(box(0.25, 0.12, 0.05, tailMat, -1.0, 1.2, 11.32), box(0.25, 0.12, 0.05, tailMat, 1.0, 1.2, 11.32));
    // Amber side marker lights along the trailer: a line of lights in each mirror.
    const marker = new THREE.MeshBasicMaterial({ color: 0xffa020 });
    for (let z = 2.0; z <= 11; z += 1.8) for (const x of [-1.27, 1.27]) this.group.add(box(0.03, 0.07, 0.1, marker, x, 1.15, z));
    const tail = new THREE.PointLight(0xff2a14, 160, 35, 1.5);
    tail.position.set(0, 1.3, 12);
    this.group.add(tail);
  }

  buildMirrors() {
    this.mirrors = [];
    const housingMat = new THREE.MeshStandardMaterial({ color: 0x111113, roughness: 0.7 });
    const specs = [
      { x: -1.5, yaw: Math.PI - 0.09 },
      { x: 1.5, yaw: Math.PI + 0.12 },
    ];
    for (const sp of specs) {
      const pos = new THREE.Vector3(sp.x, 2.4, -0.95);
      const rt = new THREE.WebGLRenderTarget(64, 104, { samples: 0 });
      rt.texture.magFilter = THREE.NearestFilter;
      rt.texture.minFilter = THREE.NearestFilter;
      const cam = new THREE.PerspectiveCamera(34, 0.6, 0.3, 300);
      cam.position.copy(pos).add(new THREE.Vector3(0, 0, 0.12));
      cam.rotation.y = sp.yaw;
      cam.layers.set(0);
      cam.layers.enable(LAYER_MIRROR_ONLY);
      this.group.add(cam);

      const faceGeo = new THREE.PlaneGeometry(0.36, 0.6);
      const uv = faceGeo.attributes.uv; // mirror image: flip horizontally
      for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
      const face = new THREE.Mesh(faceGeo, new THREE.MeshBasicMaterial({ map: rt.texture, color: new THREE.Color(2.4, 2.5, 2.6) }));
      const toEye = EYE.clone().sub(pos);
      const holder = new THREE.Group();
      holder.position.copy(pos);
      holder.rotation.y = Math.atan2(toEye.x, toEye.z);
      holder.add(face);
      const housing = box(0.42, 0.66, 0.07, housingMat, 0, 0, -0.045);
      holder.add(housing);
      const arm = box(Math.abs(sp.x) - 1.2, 0.03, 0.03, housingMat, (sp.x > 0 ? -1 : 1) * (Math.abs(sp.x) - 1.2) / 2, -0.15, 0);
      this.group.add(onLayer(holder, LAYER_MAIN_ONLY));
      const armWorld = arm.clone();
      armWorld.position.add(pos);
      this.group.add(armWorld);
      this.mirrors.push({ cam, rt, face });
    }
  }

  buildWipersAndGlass() {
    // Rain on the windscreen is painted into a canvas; the wipers erase it.
    const W = 288, H = Math.round(288 * WS_H / WS_W);
    const { canvas, ctx, tex } = canvasTexture(W, H);
    tex.magFilter = THREE.NearestFilter;
    this.glass = { canvas, ctx, tex, W, H };
    const glassMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(WS_W, WS_H),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }),
    );
    glassMesh.position.set((WS.x0 + WS.x1) / 2, (WS.y0 + WS.y1) / 2, WS.z);
    glassMesh.renderOrder = 2;
    this.group.add(onLayer(glassMesh, LAYER_MAIN_ONLY));

    // Left side window: faint glass, removed when the window is wound down.
    this.sideGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 0.82),
      new THREE.MeshBasicMaterial({ color: 0x8090a0, transparent: true, opacity: 0.02, depthWrite: false }),
    );
    this.sideGlass.position.set(1.19, 2.52, -0.05);
    this.sideGlass.rotation.y = -Math.PI / 2;
    this.group.add(onLayer(this.sideGlass, LAYER_MAIN_ONLY));

    const bladeMat = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.8 });
    this.wipers = [0.62, -0.42].map((px) => {
      const pivot = new THREE.Group();
      pivot.position.set(px, WS.y0 + 0.02, WS.z + 0.03);
      const blade = box(WIPER_LEN, 0.018, 0.02, bladeMat, -WIPER_LEN / 2, 0, 0);
      pivot.add(blade);
      this.group.add(onLayer(pivot, LAYER_MAIN_ONLY));
      return { pivot, cx: ((px - WS.x0) / WS_W) * W, cy: H - (0.02 / WS_H) * H };
    });
  }

  buildDashboard() {
    const { canvas, ctx, tex } = canvasTexture(256, 96);
    tex.magFilter = THREE.NearestFilter;
    this.dash = { canvas, ctx, tex, timer: 0 };
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.21), new THREE.MeshBasicMaterial({ map: tex }));
    panel.position.set(0.55, 1.99, -0.72);
    panel.rotation.x = -0.35;
    this.group.add(onLayer(panel, LAYER_MAIN_ONLY));
  }

  buildRulesCard() {
    const { ctx, tex } = canvasTexture(256, 192);
    ctx.fillStyle = '#d9d2bd'; ctx.fillRect(0, 0, 256, 192);
    ctx.fillStyle = '#9a2a1e'; ctx.fillRect(0, 0, 256, 26);
    ctx.fillStyle = '#e8e2d0'; ctx.font = 'bold 15px monospace';
    ctx.fillText('HALLOWAY FREIGHT', 10, 18);
    ctx.fillStyle = '#1e1a2a';
    ctx.font = 'italic 17px "Segoe Print","Bradley Hand","Comic Sans MS",cursive';
    ['1. Do not stop.', '2. No passengers.', '3. Never deliver to', '    41 Harrow Lane.', '4. After 3:00 AM, do', '    not answer dispatch.']
      .forEach((line, i) => ctx.fillText(line, 10, 50 + i * 24));
    const card = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.15), new THREE.MeshBasicMaterial({ map: tex, color: 0x9a9488 }));
    card.position.set(0.0, 1.925, -0.68);
    card.rotation.set(-1.25, 0, -0.12);
    this.group.add(onLayer(card, LAYER_MAIN_ONLY));
    this.card = card;
  }

  // Things in the cab the driver can look at and use. Each gets a generous invisible hit box.
  buildControls() {
    const hit = (w, h, d, x, y, z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
      m.position.set(x, y, z);
      this.group.add(onLayer(m, LAYER_MAIN_ONLY));
      return m;
    };
    const plastic = new THREE.MeshStandardMaterial({ color: 0x1a1b1e, roughness: 0.7 });

    // Overhead CB radio with an amber display.
    const radio = new THREE.Group();
    radio.position.set(0.05, 2.9, -0.72);
    radio.rotation.x = 0.5;
    radio.add(box(0.34, 0.09, 0.18, plastic, 0, 0, 0));
    this.radioDisplayMat = new THREE.MeshBasicMaterial({ color: 0x4a2408 });
    radio.add(box(0.14, 0.03, 0.005, this.radioDisplayMat, -0.06, 0.005, 0.092));
    for (let i = 0; i < 2; i++) radio.add(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 8).rotateX(Math.PI / 2), plastic).translateX(0.06 + i * 0.06).translateZ(0.095));
    this.group.add(onLayer(radio, LAYER_MAIN_ONLY));

    // Stalks on the steering column: lights on the right, wipers on the left (right-hand drive).
    const stalk = (side) => {
      const s = box(0.2, 0.022, 0.022, plastic, 0.55 + side * 0.2, 1.84, -0.4);
      s.rotation.z = side * -0.15;
      this.group.add(onLayer(s, LAYER_MAIN_ONLY));
    };
    stalk(-1); stalk(1);

    this.controls = {
      radio: hit(0.42, 0.18, 0.26, 0.05, 2.9, -0.72),
      wipers: hit(0.16, 0.12, 0.14, 0.33, 1.84, -0.4),
      lights: hit(0.16, 0.12, 0.14, 0.77, 1.84, -0.4),
      window: hit(0.05, 0.8, 1.2, 1.2, 2.5, 0.2),
      thermos: hit(0.14, 0.3, 0.14, -0.25, 2.04, -0.75),
      card: hit(0.24, 0.08, 0.2, 0.0, 1.93, -0.68),
      mirrorL: hit(0.5, 0.75, 0.2, -1.5, 2.4, -0.95),
      mirrorR: hit(0.5, 0.75, 0.2, 1.5, 2.4, -0.95),
    };
  }

  // Point each sleeve from the shoulder to its hand on the wheel.
  updateHands() {
    const w = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
    this.group.updateMatrixWorld();
    for (const h of this.hands) {
      h.wrist.getWorldPosition(w);
      this.group.worldToLocal(w);
      dir.subVectors(h.shoulder, w);
      const len = dir.length();
      dir.normalize();
      h.arm.position.copy(w);
      h.arm.quaternion.setFromUnitVectors(up, dir);
      h.arm.scale.set(1, len, 1);
      h.cuff.position.copy(w);
      h.cuff.quaternion.copy(h.arm.quaternion);
    }
  }

  setRadioLight(on) { this.radioDisplayMat.color.setHex(on ? 0xffa040 : 0x4a2408); }

  buildLights() {
    this.headlights = [-0.85, 0.85].map((x) => {
      const l = new THREE.SpotLight(0xfff0d0, 1400, 0, 0.42, 0.55, 1.5);
      l.position.set(x, 1.0, -1.3);
      l.target.position.set(x * 0.4, 0, -40);
      this.group.add(l, l.target);
      return l;
    });
  }

  setHighBeams(on) {
    this.highBeams = on;
    for (const l of this.headlights) {
      l.intensity = on ? 2800 : 1400;
      l.angle = on ? 0.55 : 0.42;
      l.target.position.y = on ? 1.2 : 0;
      l.target.position.z = on ? -70 : -40;
    }
  }

  // Water on the windscreen. Small drops stick where they land; bigger ones slide down
  // in fits and starts, swallowing the small drops in their path and leaving a trail.
  // At speed the wind pushes them up the glass instead. The wipers clear what they sweep.
  // Returns 'top' or 'end' when a wiper reaches the end of its sweep (for the thunk sound).
  // turn: lateral acceleration in m/s² (+ = turning left). Water is thrown to the outside of the turn.
  updateGlass(dt, speed, rainRate, turn = 0) {
    const { ctx, W, H, tex } = this.glass;
    const drops = (this.drops ??= []);
    const MAX = 520;
    let event = null;

    // New drops land: more when driving fast into the rain.
    this.dropAcc = (this.dropAcc ?? 0) + rainRate * (10 + speed * 1.6) * dt;
    while (this.dropAcc >= 1) {
      this.dropAcc--;
      if (drops.length >= MAX) drops.splice(0, 1);
      const big = Math.random() < 0.1;
      drops.push({ x: Math.random() * W, y: Math.random() * H, r: big ? 0.75 + Math.random() * 0.45 : 0.35 + Math.random() * 0.3, slide: big, go: 0, trail: 0, path: [] });
    }

    // Moving drops. Gravity pulls them down; at speed the wind drives them up and out
    // across the glass, fast, leaving a wet streak behind.
    const wind = Math.max(0, speed - 6) * 2.6;  // px/s
    for (const d of drops) {
      // At speed the wind tears even small drops loose.
      const sway = Math.abs(turn) * 6;
      if (!d.slide && (wind > 10 || sway > 12) && Math.random() < (wind + sway) * 0.0016 * dt) d.slide = true;
      if (!d.slide) continue;
      d.go -= dt;
      if (d.go <= 0) d.go = Math.random() < (wind > 10 ? 0.08 : 0.3) ? -(0.05 + Math.random() * 0.3) : 0.3 + Math.random() * 0.9; // brief stick, then run
      if (d.go < 0) continue;
      const gravity = 9 + d.r * 10;
      const vy = gravity - wind * (0.8 + d.r * 0.4);
      const vx = (Math.random() - 0.5) * 4 + ((d.x - W / 2) / W) * wind * 0.9 + turn * 6; // swerve right, water runs left
      const ox = d.x, oy = d.y;
      d.x += vx * dt; d.y += vy * dt;
      const moved = Math.hypot(d.x - ox, d.y - oy);
      d.trail += moved;
      if (d.trail > 1) {
        d.trail = 0;
        d.path.push(ox, oy);
        if (d.path.length > 18) d.path.splice(0, 2);  // streak fades out behind
        if (Math.random() < 0.12 && drops.length < MAX) { drops.push({ x: ox, y: oy, r: 0.3 + Math.random() * 0.15, slide: false, go: 0, trail: 0, path: [] }); d.r = Math.max(0.45, d.r - 0.01); }
      }
      // Swallow small drops in the path.
      for (const e of drops) {
        if (e === d || e.dead || e.slide || e.r >= d.r) continue;
        const dx = e.x - d.x, dy = e.y - d.y;
        if (dx * dx + dy * dy < (d.r + e.r + 0.4) ** 2) { e.dead = true; d.r = Math.min(1.5, Math.sqrt(d.r * d.r + e.r * e.r * 0.5)); }
      }
      if (d.y > H + 6 || d.y < -6 || d.x < -6 || d.x > W + 6) d.dead = true;
    }
    // Streaks dry up slowly once a drop stops.
    for (const d of drops) if (d.path.length && (d.go < 0 || !d.slide) && Math.random() < dt * 4) d.path.splice(0, 2);

    // Wipers.
    const prev = this.wiperAngle;
    if (this.wipersOn || this.wiperPhase > 0) {
      const before = this.wiperPhase;
      this.wiperPhase += dt * (Math.PI * 2) / 1.5;
      if (before < Math.PI && this.wiperPhase >= Math.PI) event = 'top';
      if (this.wiperPhase >= Math.PI * 2) {
        event = 'end';
        this.wiperPhase = this.wipersOn ? this.wiperPhase - Math.PI * 2 : 0;
      }
      this.wiperAngle = WIPER_REST + (WIPER_MAX - WIPER_REST) * (1 - Math.cos(this.wiperPhase)) / 2;
    }
    const cur = this.wiperAngle;
    if (cur !== prev) {
      const L = (WIPER_LEN / WS_W) * W * 1.02, Ly = (WIPER_LEN / WS_H) * H * 1.02;
      const a0 = Math.min(prev, cur) - 0.04, a1 = Math.max(prev, cur) + 0.04;
      for (const w of this.wipers) {
        for (const d of drops) {
          // Blades are mirrored: they park on the left, so angle is measured from -x.
          const dx = (w.cx - d.x) / L, dy = (w.cy - d.y) / Ly;
          if (dx * dx + dy * dy > 1) continue;
          const a = Math.atan2(dy, dx);
          if (a >= a0 && a <= a1) d.dead = true;
        }
      }
    }
    for (const w of this.wipers) w.pivot.rotation.z = -this.wiperAngle;
    if (drops.some((d) => d.dead)) this.drops = drops.filter((d) => !d.dead);

    // Draw: wet streaks first, then the drops.
    ctx.clearRect(0, 0, W, H);
    ctx.lineWidth = 1;
    for (const d of this.drops) {
      const p = d.path;
      if (p.length < 4) continue;
      ctx.strokeStyle = 'rgba(150,175,192,0.11)';
      ctx.beginPath(); ctx.moveTo(p[0], p[1]);
      for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
      ctx.lineTo(d.x, d.y);
      ctx.stroke();
    }
    for (const d of this.drops) {
      ctx.fillStyle = d.slide ? 'rgba(160,182,198,0.4)' : 'rgba(150,172,188,0.26)';
      if (d.r < 0.6) { ctx.fillRect(Math.round(d.x), Math.round(d.y), 1, 1); continue; }
      ctx.beginPath(); ctx.ellipse(d.x, d.y, d.r, d.r * (d.slide ? 1.3 : 1), 0, 0, Math.PI * 2); ctx.fill();
      if (d.r > 0.9) {
        ctx.fillStyle = 'rgba(235,245,255,0.6)';   // highlight
        ctx.fillRect(Math.round(d.x - d.r * 0.4), Math.round(d.y - d.r * 0.6), 1, 1);
      }
    }
    tex.needsUpdate = true;
    return event;
  }

  drawDashboard(dt, info) {
    const d = this.dash;
    d.timer -= dt;
    if (d.timer > 0) return;
    d.timer = 0.1;
    const g = d.ctx;
    g.fillStyle = '#07060a'; g.fillRect(0, 0, 256, 96);
    const amber = '#ff9c33';
    // Speedometer.
    g.strokeStyle = '#3a2410'; g.lineWidth = 4;
    g.beginPath(); g.arc(48, 56, 34, Math.PI * 0.8, Math.PI * 2.2); g.stroke();
    g.strokeStyle = amber; g.lineWidth = 1;
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI * 0.8 + (Math.PI * 1.4 * i) / 8;
      g.beginPath(); g.moveTo(48 + Math.cos(a) * 28, 56 + Math.sin(a) * 28); g.lineTo(48 + Math.cos(a) * 34, 56 + Math.sin(a) * 34); g.stroke();
    }
    const a = Math.PI * 0.8 + Math.PI * 1.4 * Math.min(info.kmh / 120, 1);
    g.strokeStyle = '#ffcc66'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(48, 56); g.lineTo(48 + Math.cos(a) * 30, 56 + Math.sin(a) * 30); g.stroke();
    g.fillStyle = amber; g.font = 'bold 11px monospace'; g.textAlign = 'center';
    g.fillText(String(Math.round(info.kmh)), 48, 80);
    g.font = '7px monospace'; g.fillText('KM/H', 48, 89);
    // Clock.
    g.fillStyle = info.clockGlitch ? '#ff4030' : amber;
    g.font = 'bold 24px monospace';
    g.fillText(info.clock, 150, 46);
    g.font = '8px monospace'; g.fillStyle = amber;
    g.fillText('AM', 150, 58);
    // Odometer and indicators.
    g.fillText('ROUTE 9  KM ' + info.km.toFixed(1), 150, 82);
    g.textAlign = 'left';
    g.fillStyle = info.highBeams ? '#4aa3ff' : '#1a2a3a'; g.fillText('HI', 218, 20);
    g.fillStyle = info.wipers ? '#7fd36b' : '#1a2a1a'; g.fillText('WIPE', 218, 34);
    g.fillStyle = info.radio ? amber : '#2a1a0a'; g.fillText('RADIO', 218, 48);
    g.fillStyle = info.window ? '#e0e0e0' : '#222'; g.fillText('WIN', 218, 62);
    d.tex.needsUpdate = true;
  }

  renderMirrors(renderer, scene) {
    for (const m of this.mirrors) {
      renderer.setRenderTarget(m.rt);
      renderer.render(scene, m.cam);
    }
    renderer.setRenderTarget(null);
  }
}

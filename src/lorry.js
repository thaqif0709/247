// The lorry: cab interior, side mirrors, wipers, rain on the windscreen, dashboard and headlights.
// Lorry space: x right, y up, -z forward. Origin is on the ground under the cab.
import * as THREE from 'three';
import { buildHand, buildCupHand, inCab } from './hands.js';
import { Batch } from './batch.js';
import { PhoneNav } from './gps.js';

export const LAYER_MAIN_ONLY = 1;   // cab interior: seen by the driver, not in mirrors
export const LAYER_MIRROR_ONLY = 2; // things that exist only in the mirrors
export const LAYER_OUTSIDE_ONLY = 3; // seen on foot, never from the driver's seat: lamp halos

// Right-hand drive (Malaysia / UK): the driver sits on the right.
export const EYE = new THREE.Vector3(0.55, 2.45, 0);

const GRIP_RAISE = 0.12;    // hands sit a touch above nine and three (radians)
const REACH_UP = 0.96;      // how far a hand rides with the wheel before it regrips (about 55 degrees)
const REACH_DOWN = 0.6;
const REGRIP_TIME = 0.25;   // seconds for a hand to swing back and take a fresh grip
const UPPER_ARM = 0.31, FOREARM = 0.29;
const POLE = [0.75, -0.6, 0.1];   // which way the elbows point: out to the sides, a little down
const WRIST = [-0.045, 0.046, 0.062];   // roughly where the wrist is on the wheel: up the rim, outwards, towards the driver
const SHOULDER = [0.22, -0.29, 0.09];   // from the eye: half the shoulder width, down, back
const UP = new THREE.Vector3(0, 1, 0);
const CUP_REST = new THREE.Vector3(0.2, 1.957, -0.8);  // grip centre of the cup in its holder
const CUP_LIFT = 0.008;     // the cup's middle sits this far above the middle of the grip
const CUP_LIP = CUP_LIFT + 0.057;   // top of the lid, measured from the grip centre
// What each control needs of a hand: which hand, the point its index fingertip goes to (cab
// space), which way the back of the hand faces there, how long the whole move takes, and the
// touch itself (a twist of the wrist, or a flick of the fingers). `from`, if given, is where
// the forearm seems to come from, relative to the shoulder; otherwise the hand just swings
// about its wrist, as for the column stalks.
const ACTIONS = {
  radio: { side: -1, at: new THREE.Vector3(0.11, 2.845, -0.625), from: [0, -0.12, 0], back: new THREE.Vector3(0, 0.3, 1), time: 1.0, hop: 0, twist: 0.7 },
  window: { side: 1, at: new THREE.Vector3(1.155, 2.125, -0.25), from: [0, -0.12, 0], back: new THREE.Vector3(0, 1, 0.2), time: 0.9, hop: 0.03, flick: new THREE.Vector3(0, -0.008, 0) },
  wipers: { side: -1, at: new THREE.Vector3(0.275, 1.845, -0.385), back: new THREE.Vector3(-1, 0.2, 0.6), time: 0.6, hop: 0, stalk: true, flick: new THREE.Vector3(0, -0.012, 0.006) },
  door: { side: 1, at: new THREE.Vector3(1.15, 2.02, 0.12), from: [0, -0.12, 0], back: new THREE.Vector3(0, 1, 0.2), time: 0.8, hop: 0.02, flick: new THREE.Vector3(0.012, 0, 0.01) },
  beams: { side: 1, at: new THREE.Vector3(0.825, 1.845, -0.385), back: new THREE.Vector3(1, 0.2, 0.6), time: 0.6, hop: 0, stalk: true, flick: new THREE.Vector3(0, -0.012, 0.006) },
};
const CONTACT = 0.45, DWELL = 0.14;   // fractions of an action: when the hand arrives, how long it stays
const ease = (p, a, b) => { const t = Math.min(1, Math.max(0, (p - a) / (b - a))); return t * t * (3 - 2 * t); };

// Two-bone arm: the elbow sits out to the side of the line from shoulder to wrist, and a little below.
function solveElbow(shoulder, wrist, side, out) {
  const axis = new THREE.Vector3().subVectors(wrist, shoulder);
  const dist = axis.length();
  axis.normalize();
  const c = Math.min(dist, (UPPER_ARM + FOREARM) * 0.999);
  const along = (UPPER_ARM * UPPER_ARM - FOREARM * FOREARM + c * c) / (2 * c);
  const drop = Math.sqrt(Math.max(0, UPPER_ARM * UPPER_ARM - along * along));
  const pole = new THREE.Vector3(side * POLE[0], POLE[1], POLE[2]);
  pole.addScaledVector(axis, -pole.dot(axis)).normalize();
  return out.copy(shoulder).addScaledVector(axis, along * dist / c).addScaledVector(pole, drop);
}
// Stretch a unit cylinder (built along +y from its base) between two points.
function bone(mesh, from, to, dir) {
  dir.subVectors(to, from);
  const len = dir.length();
  mesh.position.copy(from);
  mesh.quaternion.setFromUnitVectors(UP, dir.normalize());
  mesh.scale.set(1, len, 1);
}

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
    this.buildPhone();
    this.buildControls();
    this.buildExterior();

    this.wiperAngle = WIPER_REST;
    this.wiperPhase = 0;
    this.wipersOn = false;
    this.setHighBeams(false);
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
    cab.add(box(0.06, 0.8, 2.1, dark, -1.2, 1.7, -0.05));       // passenger door (below the window)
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

    // Ray's hands at nine and three. Each sits on a pivot about the steering axis, so it can ride
    // round with the rim while it grips and be carried back when it lets go; a two-bone arm
    // (shoulder, elbow, wrist) follows it.
    const skin = new THREE.MeshStandardMaterial({ color: 0x8a6f60, roughness: 0.75 });
    const nail = new THREE.MeshStandardMaterial({ color: 0xa08a80, roughness: 0.4 });
    const sleeve = new THREE.MeshStandardMaterial({ color: 0x2b3440, roughness: 0.95 });
    const cuff = new THREE.MeshStandardMaterial({ color: 0x1e252e, roughness: 0.95 });
    this.hands = [];
    this.wheel.updateMatrix();
    const toWheel = this.wheel.matrix.clone().invert();
    for (const [a, side] of [[Math.PI - GRIP_RAISE, -1], [GRIP_RAISE, 1]]) {
      const shoulder = new THREE.Vector3(EYE.x + side * SHOULDER[0], EYE.y + SHOULDER[1], SHOULDER[2]);
      // Roughly where the wrist will be, to find which way the forearm leaves the hand.
      const out = new THREE.Vector3(Math.cos(a), Math.sin(a), 0);
      const wristGuess = out.clone().multiplyScalar(0.22 + WRIST[1])
        .add(new THREE.Vector3(-Math.sin(a), Math.cos(a), 0).multiplyScalar(WRIST[0] * side));
      wristGuess.z = WRIST[2];
      const elbow = solveElbow(shoulder, wristGuess.clone().applyMatrix4(this.wheel.matrix), side, new THREE.Vector3());
      const armDir = elbow.applyMatrix4(toWheel).sub(wristGuess).normalize();
      const { group, wrist, grip, open, basis, reach } = buildHand(a, side, 0.22, 0.022, skin, nail, armDir);
      const pivot = new THREE.Group();
      pivot.add(group);
      this.wheel.add(pivot);
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1, 12).translate(0, 0.5, 0), sleeve);
      const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.034, 1, 12).translate(0, 0.5, 0), sleeve);
      const joint = new THREE.Mesh(new THREE.SphereGeometry(0.0505, 12, 8), sleeve);
      const armCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.0355, 0.06, 12).translate(0, 0.022, 0), cuff);
      cab.add(upper, fore, joint, armCuff);
      this.hands.push({
        side, out, pivot, group, wrist, grip, open, basis, reach, reachInv: reach.clone().invert(), action: null, shoulder, upper, fore, joint, cuff: armCuff,
        phi: 0, moving: false, away: false, t: 0, from: 0, to: 0, dur: REGRIP_TIME,
      });
    }
    // Ray himself, as much as he can see by looking down or round: shoulders, chest and the
    // collar of his jacket, with the arms coming out of them. Main cameras only (never in the
    // mirrors), and all of it behind or below the eye, so it is out of the forward view.
    {
      const body = (this.body = new THREE.Group());
      const E = EYE, sy = SHOULDER[1], sz = SHOULDER[2], half = SHOULDER[0];
      const part = (geo, mat, x, y, z, sx = 1, syy = 1, szz = 1) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, syy, szz); body.add(m); return m; };
      // Chest and back: a barrel that narrows to the waist, the front bellying out a little.
      part(new THREE.CylinderGeometry(1, 0.86, 0.62, 14).translate(0, -0.31, 0), sleeve, 0, sy + 0.03, sz + 0.03, half + 0.015, 1, 0.135);
      // The yoke of the jacket across the shoulders.
      part(new THREE.CapsuleGeometry(0.075, half * 2 - 0.03, 4, 12).rotateZ(Math.PI / 2), sleeve, 0, sy + 0.012, sz + 0.012, 1, 0.92, 1.25);
      // Collar, and what little neck shows inside it.
      part(new THREE.CylinderGeometry(0.068, 0.082, 0.07, 12, 1, true), cuff, 0, sy + 0.1, sz - 0.005, 1, 1, 1.1).material = new THREE.MeshStandardMaterial({ color: 0x1e252e, roughness: 0.95, side: THREE.DoubleSide });
      part(new THREE.CylinderGeometry(0.05, 0.056, 0.1, 10), skin, 0, sy + 0.11, sz, 1, 1, 1.1);
      // Zip down the front.
      part(new THREE.BoxGeometry(0.012, 0.5, 0.01), cuff, 0, sy - 0.26, sz + 0.03 - 0.136);
      // His lap: thighs running forward under the wheel.
      const trousers = new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 1 });
      for (const side of [-1, 1]) {
        const thigh = part(new THREE.CapsuleGeometry(0.092, 0.4, 4, 10).rotateX(Math.PI / 2), trousers, side * 0.094, 1.9 - E.y, -0.2);
        thigh.rotation.y = side * -0.12;
      }
      body.position.set(E.x, E.y, 0);
      cab.add(body);
      // A rounded shoulder on each arm: it rides on the joint, so the sleeve never shows its end.
      for (const h of this.hands) {
        h.cap = new THREE.Mesh(new THREE.SphereGeometry(0.066, 12, 9), sleeve);
        h.cap.scale.set(1, 0.95, 1.1);
        cab.add(h.cap);
      }
    }
    this.wheelAngle = 0;
    this.wheelStill = 0;

    // A paper cup of coffee in a holder on the dash, within a lean of the left hand, and the
    // left hand's grip for it. `carry` is the frame the cup and that hand share while held.
    const paper = inCab(new THREE.MeshStandardMaterial({ color: 0xcfc8b8, roughness: 0.9 }));
    const lidMat = inCab(new THREE.MeshStandardMaterial({ color: 0x3a3430, roughness: 0.6 }));
    const cup = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.034, 0.09, 18), paper);
    body.position.y = CUP_LIFT;
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.042, 0.012, 18), lidMat);
    lid.position.y = CUP_LIFT + 0.051;
    cup.add(body, lid);
    cup.position.copy(CUP_REST);
    const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.056, 0.008, 18), darker);
    holder.position.set(CUP_REST.x, 1.924, CUP_REST.z);
    const carry = new THREE.Group();
    const cupHand = buildCupHand(-1, 0.0378, skin, nail);
    carry.add(cupHand.group);
    carry.visible = false;
    cab.add(cup, holder, carry);
    this.cup = cup;
    this.carry = carry;
    this.carryWrist = cupHand.wrist;
    // Where `carry` would have to be for the cup-grip hand to lie over the left wheel hand.
    this.carryOnWheel = this.hands[0].basis.clone().multiply(cupHand.turn).multiply(cupHand.basis.clone().invert());
    this.drink = 0;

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

    // Courtesy light in the roof: comes on with the driver's door.
    this.domeLight = new THREE.PointLight(0xffb868, 0, 6.5, 1.5);
    this.domeLight.position.set(0.35, 2.82, 0.15);
    cab.add(this.domeLight);
    this.domeLamp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.1), new THREE.MeshBasicMaterial({ color: 0x2a2620 }));
    this.domeLamp.position.set(0.35, 2.94, 0.15);
    cab.add(this.domeLamp);

    onLayer(cab, LAYER_MAIN_ONLY);
    this.domeLight.layers.enableAll();
    glow.layers.enableAll();
    spill.layers.enableAll();
    this.group.add(cab);
  }

  buildCargoBox() {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#8c8a80'; g.fillRect(0, 0, 512, 128);
    for (let x = 0; x < 512; x += 32) { g.fillStyle = 'rgba(40,40,36,0.28)'; g.fillRect(x, 0, 1, 128); g.fillStyle = 'rgba(255,255,245,0.12)'; g.fillRect(x + 1, 0, 1, 128); }   // panel seams
    g.fillStyle = '#7a3324'; g.fillRect(0, 88, 512, 14);
    g.fillStyle = '#c9c2a4'; g.fillRect(0, 104, 512, 3);
    g.fillStyle = '#2a2a2a'; g.font = 'bold 46px monospace'; g.textAlign = 'center';
    g.fillText('HALLOWAY FREIGHT', 256, 66);
    // Road dirt thrown up along the bottom, streaks from the roof.
    let seed = 247;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let i = 0; i < 500; i++) { const y = 128 - rnd() * rnd() * 46; g.fillStyle = `rgba(52,46,38,${0.1 + rnd() * 0.25})`; g.fillRect(rnd() * 512, y, 1 + rnd() * 3, 1 + rnd() * 2); }
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(50,48,42,0.14)'; g.fillRect(rnd() * 512, 0, 1 + rnd() * 2, 10 + rnd() * 60); }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const side = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 });
    const plain = new THREE.MeshStandardMaterial({ color: 0x8c8a80, roughness: 0.8 });
    // BoxGeometry face order: +x, -x, +y, -y, +z, -z
    const cargo = new THREE.Mesh(new THREE.BoxGeometry(2.5, 3.0, 10), [side, side, plain, plain, plain, plain]);
    cargo.position.set(0, 2.6, 6.3);
    this.group.add(cargo);
    // Lower cab exterior, seen in the mirrors.
    // (In pieces, so that the driver's doorway is open down to the cab floor when the door is.)
    const cabPaint = new THREE.MeshStandardMaterial({ color: 0x5c1f18, roughness: 0.6 });
    const FLOOR = 1.3, SILL = 0.62;                            // the cab floor; how far in from the centre the doorway's well begins
    this.group.add(box(2.42, FLOOR - 0.2, 2.2, cabPaint, 0, (FLOOR + 0.2) / 2, -0.05));
    this.group.add(box(1.21 + SILL, 1.8 - FLOOR, 2.2, cabPaint, (SILL - 1.21) / 2, (1.8 + FLOOR) / 2, -0.05));
    for (const z of [-1.1, 1.0]) this.group.add(box(1.21 - SILL, 1.8 - FLOOR, 0.1, cabPaint, (1.21 + SILL) / 2, (1.8 + FLOOR) / 2, z));
    // What shows in that doorway from the ground: the floor and its mat, the seat on its base,
    // the side of the dash, the grab handles, the inside of the door. (On foot only.)
    {
      const m = (color, rough = 0.9) => new THREE.MeshStandardMaterial({ color, roughness: rough });
      const trim = m(0x24262a), deep = m(0x101113), cloth = m(0x1b1c20), mat = m(0x4a1512, 1), bar = m(0x0c0c0d, 0.5);
      const well = new THREE.Group();
      well.add(box(1.2 - SILL, 0.02, 2.0, deep, (1.2 + SILL) / 2, FLOOR + 0.01, -0.05));              // floor
      well.add(box(0.46, 0.012, 1.0, mat, 0.93, FLOOR + 0.026, -0.3));                                // the mat
      well.add(box(0.02, 1.8 - FLOOR, 2.0, deep, SILL + 0.012, (1.8 + FLOOR) / 2, -0.05));            // the side of the well
      well.add(box(1.2 - SILL, 0.5, 0.3, trim, (1.2 + SILL) / 2, FLOOR + 0.25, -0.95));               // under the dash: the kick panel
      well.add(box(0.03, 0.5, 0.75, trim, 1.17, 1.67, -0.85));                                        // the end of the dash
      well.add(box(0.5, 0.32, 0.5, deep, 0.62, 1.5, 0.22), box(0.56, 0.13, 0.56, cloth, 0.6, 1.72, 0.2));   // seat base, cushion
      const back = box(0.54, 0.78, 0.12, cloth, 0.6, 2.14, 0.52); back.rotation.x = 0.12; well.add(back);
      well.add(box(0.26, 0.17, 0.09, cloth, 0.6, 2.62, 0.59));                                        // headrest
      well.add(box(0.06, 0.06, 0.3, deep, 0.9, 1.84, 0.2));                                           // armrest
      for (const z of [-1.0, 0.9]) { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.75, 6), bar); h.position.set(1.15, 2.2, z); well.add(h); }   // grab handles
      well.add(box(0.03, 0.04, 2.02, bar, 1.2, FLOOR + 0.02, -0.05));                                  // the sill's edge
      this.group.add(onLayer(well, LAYER_OUTSIDE_ONLY));
    }
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.9 });
    for (const z of [-0.2, 8.5, 9.9]) for (const x of [-1.15, 1.15]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.35, 16).rotateZ(Math.PI / 2), wheelMat);
      w.position.set(x, 0.5, z);
      this.group.add(w);
    }
    // Tail lights wash the road behind in red (visible in the mirrors).
    // (the lamp clusters themselves are in buildExterior)
    // Amber side marker lights along the trailer: a line of lights in each mirror.
    const marker = new THREE.MeshBasicMaterial({ color: 0xffa020 });
    for (let z = 2.0; z <= 11; z += 1.8) for (const x of [-1.27, 1.27]) this.group.add(box(0.03, 0.07, 0.1, marker, x, 1.15, z));
    // Rear doors: a seam, lock rods and handles, where the parcels come out.
    const iron = new THREE.MeshStandardMaterial({ color: 0x3a3a3a, roughness: 0.6, metalness: 0.4 });
    this.group.add(box(0.03, 2.9, 0.02, iron, 0, 2.6, 11.31));
    for (const x of [-0.35, 0.35]) this.group.add(box(0.04, 2.7, 0.04, iron, x, 2.6, 11.33), box(0.16, 0.05, 0.06, iron, x, 1.75, 11.35));
    this.group.add(box(2.5, 0.12, 0.3, iron, 0, 1.0, 11.4));   // step / bumper
    const tail = new THREE.PointLight(0xff2a14, 160, 35, 1.5);
    tail.position.set(0, 1.3, 12);
    this.group.add(tail);
    this.tailLight = tail;
  }

  // The driver's door: a real door on a hinge at its front edge, so it can swing out when he
  // climbs down. Built in the hinge's frame (x out of the cab, z back along the door).
  buildDoor() {
    const dark = new THREE.MeshStandardMaterial({ color: 0x24262a, roughness: 0.9 });
    const darker = new THREE.MeshStandardMaterial({ color: 0x131417, roughness: 0.9 });
    const plastic = new THREE.MeshStandardMaterial({ color: 0x1a1b1e, roughness: 0.7 });
    const paint = new THREE.MeshStandardMaterial({ color: 0x5c1f18, roughness: 0.6 });
    const door = (this.door = new THREE.Group());
    door.position.set(1.2, 0, -1.1);
    const inside = new THREE.Group();
    inside.add(box(0.06, 0.8, 2.1, dark, 0, 1.7, 1.05));              // trim panel below the window
    inside.add(box(0.03, 0.03, 0.14, plastic, -0.04, 2.0, 1.22));     // handle
    inside.add(box(0.035, 0.016, 0.07, plastic, -0.045, 2.108, 0.85)); // window switch
    inside.add(box(0.05, 0.85, 0.05, darker, 0, 2.52, 0.03));         // window frame, front and top
    inside.add(box(0.05, 0.04, 2.0, darker, 0, 2.91, 1.02));
    inside.add(this.sideGlass);
    door.add(onLayer(inside, LAYER_MAIN_ONLY));
    door.add(box(0.035, 1.75, 2.1, paint, 0.045, 1.225, 1.05));       // outer skin
    door.add(box(0.03, 0.04, 0.16, plastic, 0.075, 1.75, 1.85));      // outside handle
    // From outside: the window's frame and its glass, dark, so the door is a whole door and the
    // cab cannot be seen straight through. (On foot only: from his seat the window is clear.)
    const glassOut = new THREE.MeshStandardMaterial({ color: 0x0a1114, roughness: 0.15, metalness: 0.5, transparent: true, opacity: 0.86 });
    const outside = new THREE.Group();
    outside.add(box(0.05, 0.87, 0.06, paint, 0.045, 2.535, 0.03), box(0.05, 0.87, 0.06, paint, 0.045, 2.535, 2.07), box(0.05, 0.05, 2.1, paint, 0.045, 2.945, 1.05));
    outside.add(box(0.012, 0.82, 1.98, glassOut, 0.045, 2.51, 1.05));
    outside.add(box(0.03, 0.95, 2.06, new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.85 }), 0, 0.83, 1.05));   // the inside of the door, below the trim
    outside.add(box(0.05, 0.12, 0.5, plastic, -0.04, 1.2, 1.0));                                                             // its pocket
    door.add(onLayer(outside, LAYER_OUTSIDE_ONLY));
    // The passenger's side: the same, fixed.
    const near = new THREE.Group();
    near.add(box(0.05, 0.87, 0.06, paint, -1.245, 2.535, -1.07), box(0.05, 0.87, 0.06, paint, -1.245, 2.535, 0.97), box(0.05, 0.05, 2.1, paint, -1.245, 2.945, -0.05));
    near.add(box(0.035, 0.32, 2.1, paint, -1.245, 1.94, -0.05), box(0.012, 0.82, 1.98, glassOut, -1.245, 2.51, -0.05));
    this.group.add(onLayer(near, LAYER_OUTSIDE_ONLY));
    this.group.add(door);
    // Steps up to the cab.
    const iron = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.7, metalness: 0.3 });
    this.group.add(box(0.22, 0.04, 0.5, iron, 1.3, 0.55, 0.1), box(0.22, 0.04, 0.5, iron, 1.3, 1.1, 0.1));
    this.doorOpen = 0;       // 0 shut .. 1 wide open
    this.doorTarget = 0;
  }
  // Swings the door towards open (1) or shut (0); returns true on the frame it latches shut.
  updateDoor(dt) {
    const was = this.doorOpen;
    const speed = this.doorTarget > was ? 1.5 : 2.6;   // pulled shut faster than it is pushed open
    this.doorOpen = Math.max(0, Math.min(1, was + Math.sign(this.doorTarget - was) * Math.min(Math.abs(this.doorTarget - was), speed * dt)));
    const a = this.doorOpen, e = a * a * (3 - 2 * a);
    this.door.rotation.y = e * 1.2;
    this.domeLight.intensity = 26 * Math.min(1, a * 4);
    this.domeLamp.material.color.setHex(a > 0.02 ? 0xffe2b0 : 0x2a2620);
    return was > 0 && this.doorOpen === 0;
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

    // Side window: faint glass with a lit top edge, wound down into the door by a motor.
    // windowOpen eases toward windowTarget (0 shut, 1 fully down); see animWindow.
    this.sideGlass = new THREE.Group();
    const pane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 0.82),
      new THREE.MeshBasicMaterial({ color: 0x8090a0, transparent: true, opacity: 0.04, depthWrite: false }),
    );
    pane.rotation.y = -Math.PI / 2;
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 1.9), new THREE.MeshBasicMaterial({ color: 0x6a7884 }));
    edge.position.y = 0.405;   // the glass's top edge catches the light as it slides
    this.sideGlass.add(pane, edge);
    this.sideGlass.position.set(-0.01, 2.52, 1.05);
    onLayer(this.sideGlass, LAYER_MAIN_ONLY);
    this.sideGlass.traverse((o) => onLayer(o, LAYER_MAIN_ONLY));
    this.windowOpen = 0;
    this.windowTarget = 0;
    this.buildDoor();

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


  // The phone in its holder, on the dash to the right of the wheel: the sat-nav.
  buildPhone() {
    const nav = (this.nav = new PhoneNav());
    const at = new THREE.Vector3(1.01, 2.085, -0.54);
    nav.group.position.copy(at);
    nav.group.lookAt(EYE.x - 0.05, EYE.y - 0.06, EYE.z);   // screen (+z) turned to the driver
    const plastic = new THREE.MeshStandardMaterial({ color: 0x1c1d20, roughness: 0.8 });
    const mount = new THREE.Group();
    // A short stalk from a pad on the dash top to the ball joint behind the phone.
    const foot = new THREE.Vector3(1.03, 1.925, -0.62);
    const ball = new THREE.Vector3(0, 0, -0.03).applyQuaternion(nav.group.quaternion).add(at);
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.011, 1, 8).translate(0, 0.5, 0), plastic);
    bone(stalk, foot, ball, new THREE.Vector3());
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.012, 12), plastic);
    pad.position.copy(foot);
    mount.add(stalk, pad, nav.group);
    this.group.add(onLayer(mount, LAYER_MAIN_ONLY));
    this.navAt = at;
  }

  // Everything that makes it a lorry from the outside: the cab's face and lamps, wheels and
  // arches, tanks, rails, the trailer's trim and rear. Nothing here may show from the driver's
  // seat: it all sits below the line of the dash, above the roof, or behind the cab.
  buildExterior() {
    const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra });
    const paint = std(0x5c1f18, { roughness: 0.6 });
    const cream = std(0xb9b29a, { roughness: 0.8 });
    const black = std(0x0d0d0e, { roughness: 0.85 });
    const steel = std(0x7d8286, { roughness: 0.4, metalness: 0.25 });
    const iron = std(0x2c2d2e, { roughness: 0.65, metalness: 0.3 });
    const rubber = std(0x070707, { roughness: 0.95 });
    const amberOff = new THREE.MeshStandardMaterial({ color: 0x8a4a0c, emissive: 0x4a2204, roughness: 0.4 });
    const amberOn = new THREE.MeshBasicMaterial({ color: 0xffa020 });
    const red = new THREE.MeshBasicMaterial({ color: 0xff2010 });
    const redDim = new THREE.MeshStandardMaterial({ color: 0x7a1408, emissive: 0x3a0603, roughness: 0.4 });
    const whiteOff = new THREE.MeshStandardMaterial({ color: 0x8c8c84, emissive: 0x161614, roughness: 0.3 });
    const b = new Batch();
    const label = (w, h, draw) => {
      const { ctx, tex } = canvasTexture(w, h);
      draw(ctx, w, h);
      return tex;
    };

    // ---- The cab's face ----
    b.box(2.42, 1.34, 0.12, paint, 0, 1.15, -1.27);                   // fascia, stopping short of the dash line
    b.box(2.42, 0.07, 0.125, cream, 0, 1.53, -1.27);                  // company stripe
    b.box(1.34, 0.6, 0.05, black, 0, 1.12, -1.335);                   // grille
    for (let i = 0; i < 5; i++) b.box(1.26, 0.035, 0.03, steel, 0, 0.9 + i * 0.11, -1.365);
    for (const x of [-0.66, 0.66]) b.box(0.04, 0.62, 0.04, steel, x, 1.12, -1.36);
    b.box(1.38, 0.04, 0.04, steel, 0, 1.44, -1.36); b.box(1.38, 0.04, 0.04, steel, 0, 0.8, -1.36);
    b.box(2.52, 0.3, 0.2, iron, 0, 0.5, -1.4);                        // bumper
    b.box(2.3, 0.14, 0.1, black, 0, 0.29, -1.33);                     // valance
    for (const x of [-0.75, 0.75]) b.box(0.07, 0.1, 0.05, steel, x, 0.5, -1.51);   // tow eyes
    const lensLow = (this.lensLow = new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const lensHigh = (this.lensHigh = new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const lens = (r, mat, x, y, z) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.03, 12).rotateX(Math.PI / 2), mat);
      m.position.set(x, y, z);
      this.group.add(m);
    };
    for (const s of [-1, 1]) {
      b.box(0.5, 0.3, 0.06, black, s * 0.87, 0.98, -1.34);            // headlight unit
      b.box(0.54, 0.03, 0.08, steel, s * 0.87, 1.145, -1.345); b.box(0.54, 0.03, 0.08, steel, s * 0.87, 0.815, -1.345);
      lens(0.11, lensLow, s * 0.95, 0.98, -1.37);
      lens(0.085, lensHigh, s * 0.73, 0.98, -1.37);
      b.box(0.09, 0.3, 0.07, amberOff, s * 1.165, 0.98, -1.335);      // indicator, wrapped round the corner
      b.box(0.04, 0.12, 0.08, amberOff, s * 1.215, 1.3, -1.27);        // side repeater
      b.box(0.16, 0.07, 0.04, whiteOff, s * 0.95, 0.5, -1.51);        // fog lamp
    }
    const plateTex = label(128, 32, (g, w, h) => {
      g.fillStyle = '#0a0a0a'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#b8b8b0'; g.lineWidth = 2; g.strokeRect(2, 2, w - 4, h - 4);
      g.fillStyle = '#e8e8e0'; g.font = 'bold 24px monospace'; g.textAlign = 'center'; g.fillText('WHF 2470', w / 2, 25);
    });
    const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, emissiveMap: plateTex, emissive: 0x555555, roughness: 0.5 });
    const frontPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.13), plateMat);
    frontPlate.position.set(0, 0.5, -1.502); frontPlate.rotation.y = Math.PI;
    this.group.add(frontPlate);
    const nameTex = label(256, 32, (g, w, h) => {
      g.fillStyle = '#5c1f18'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#d9d2bd'; g.font = 'bold 27px monospace'; g.textAlign = 'center'; g.fillText('HALLOWAY', w / 2, 26);
    });
    const nameplate = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.16), new THREE.MeshStandardMaterial({ map: nameTex, emissiveMap: nameTex, emissive: 0x1a1a1a, roughness: 0.6 }));
    nameplate.position.set(0, 1.67, -1.332); nameplate.rotation.y = Math.PI;
    this.group.add(nameplate);

    // Halos round the lamps, for whoever is standing in front of them.
    const haloTex = label(64, 64, (g) => {
      const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.18, 'rgba(255,255,255,0.75)'); grd.addColorStop(0.45, 'rgba(255,255,255,0.2)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
    });
    this.halos = [-0.87, 0.87].map((x) => {
      const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: 0xfff0d0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      h.position.set(x, 0.98, -1.46);
      h.layers.set(LAYER_OUTSIDE_ONLY);
      this.group.add(h);
      return h;
    });
    const tailHalo = (x, y, z, size, color) => {
      const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      h.position.set(x, y, z); h.scale.set(size, size, 1);
      h.layers.set(LAYER_OUTSIDE_ONLY);
      this.group.add(h);
    };

    // ---- Upper cab, outside ----
    b.box(2.46, 0.1, 2.3, paint, 0, 3.06, -0.04);                     // roof skin
    for (const x of [-0.9, -0.45, 0, 0.45, 0.9]) b.box(0.11, 0.05, 0.07, amberOn, x, 3.135, -1.12);   // roof marker lamps
    for (const s of [-1, 1]) {
      b.box(0.03, 1.1, 0.065, paint, s * 1.245, 2.44, -1.0775);        // pillar skins, kept out of the driver's sight
      b.box(0.03, 0.9, 0.08, paint, s * 1.255, 2.55, 0.975);
      b.box(0.03, 0.06, 2.1, paint, s * 1.245, 2.98, -0.05);
    }
    b.box(0.1, 1.1, 0.02, paint, -1.18, 2.44, -1.11); b.box(0.1, 1.1, 0.02, paint, 1.18, 2.44, -1.11);
    b.box(2.42, 1.3, 0.04, paint, 0, 2.4, 1.05);                      // back of the cab
    b.box(0.035, 0.31, 2.2, paint, -1.2475, 1.925, -0.05);            // passenger door, up to its window
    // Wind deflector on the roof, up to the height of the box behind.
    {
      const y0 = 3.11, y1 = 3.98, z0 = -0.75, z1 = 1.08, x = 1.12;
      const A = [-x, y0, z0], B = [x, y0, z0], C = [-x, y0, z1], D = [x, y0, z1], E = [-x, y1, z1], F = [x, y1, z1];
      const tris = [A, E, F, A, F, B, C, D, F, C, F, E, A, C, E, B, F, D];
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(tris.length * 2), 2));
      geo.computeVertexNormals();
      b.add(geo, paint);
    }
    b.cyl(0.07, 0.07, 2.6, iron, -1.05, 2.5, 1.18);                   // exhaust stack behind the cab
    b.cyl(0.085, 0.085, 0.9, steel, -1.05, 2.3, 1.18);
    // Mirror arms: a bracket top and bottom and the tube the housing clamps to.
    for (const s of [-1, 1]) {
      b.box(0.34, 0.03, 0.03, black, s * 1.38, 2.76, -1.05); b.box(0.34, 0.03, 0.03, black, s * 1.38, 2.04, -1.05);
      b.box(0.03, 0.75, 0.03, black, s * 1.54, 2.4, -1.05);
    }
    // Company name on the passenger side of the cab (the driver's door carries its own).
    const liveryTex = label(256, 112, (g, w, h) => {
      g.fillStyle = '#5c1f18'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#d9d2bd'; g.textAlign = 'center';
      g.font = 'bold 44px monospace'; g.fillText('HALLOWAY', w / 2, 46);
      g.font = 'bold 44px monospace'; g.fillText('FREIGHT', w / 2, 92);
      g.fillRect(14, 100, w - 28, 4);
    });
    const liveryMat = new THREE.MeshStandardMaterial({ map: liveryTex, emissiveMap: liveryTex, emissive: 0x1c1c1c, roughness: 0.6 });
    const left = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.5), liveryMat);
    left.position.set(-1.213, 1.5, 0.25); left.rotation.y = -Math.PI / 2;
    this.group.add(left);
    const right = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.5), liveryMat);
    right.position.set(0.066, 1.5, 1.2); right.rotation.y = Math.PI / 2;
    this.door.add(right);
    b.box(0.03, 0.04, 0.16, black, -1.225, 1.82, 0.75);               // passenger door handle
    b.box(0.22, 0.04, 0.5, iron, -1.3, 0.55, 0.1); b.box(0.22, 0.04, 0.5, iron, -1.3, 1.1, 0.1);   // steps on the passenger side

    // ---- Wheels, arches, flaps ----
    const arch = (() => {
      const sh = new THREE.Shape();
      sh.absarc(0, 0, 0.74, 0, Math.PI, false); sh.absarc(0, 0, 0.58, Math.PI, 0, true);
      return new THREE.ExtrudeGeometry(sh, { depth: 0.24, bevelEnabled: false, curveSegments: 7 }).rotateY(-Math.PI / 2);   // now spans x 0..-0.24
    })();
    for (const s of [-1, 1]) {
      b.add(arch.clone(), black, s * 1.24 + 0.12, 0.5, -0.2);
      b.cyl(0.6, 0.6, 0.02, rubber, s * 1.215, 0.5, -0.2, 'x', 14);   // the dark of the wheel well
      b.box(0.4, 0.5, 0.03, rubber, s * 1.14, 0.36, 0.5);             // mudflaps
      b.box(0.52, 0.6, 0.03, rubber, s * 1.0, 0.4, 10.55);
      b.box(0.52, 0.06, 0.035, cream, s * 1.0, 0.25, 10.552);
      b.box(0.56, 0.05, 2.5, iron, s * 1.0, 1.06, 9.2);               // rear mudguard
      for (const z of [-0.2, 8.5, 9.9]) {
        b.cyl(0.3, 0.3, 0.02, steel, s * 1.33, 0.5, z, 'x', 12);      // rim
        b.cyl(0.2, 0.24, 0.05, iron, s * 1.345, 0.5, z, 'x', 10);
        b.cyl(0.09, 0.11, 0.1, steel, s * 1.37, 0.5, z, 'x', 8);      // hub
      }
    }
    arch.dispose();

    // ---- Under the box ----
    b.box(1.0, 0.3, 10.6, iron, 0, 0.92, 6.0);                        // chassis rails
    b.cyl(0.33, 0.33, 1.5, steel, 0.9, 0.68, 3.2, 'z', 12);           // fuel tank
    for (const z of [2.75, 3.65]) b.cyl(0.34, 0.34, 0.06, iron, 0.9, 0.68, z, 'z', 12);
    b.cyl(0.05, 0.05, 0.06, black, 1.06, 0.98, 2.9);                  // filler cap
    b.box(0.5, 0.5, 1.0, iron, -0.96, 0.72, 3.1);                     // battery box
    b.box(0.02, 0.4, 0.9, black, -1.215, 0.72, 3.1);
    b.cyl(0.14, 0.14, 0.9, iron, -0.95, 0.62, 4.4, 'z', 8);           // air tank
    for (const s of [-1, 1]) {                                        // side guard rails
      for (const y of [0.52, 0.82]) b.box(0.04, 0.09, 3.6, steel, s * 1.2, y, 6.2);
      for (const z of [4.6, 6.2, 7.8]) b.box(0.05, 0.62, 0.05, iron, s * 1.17, 0.78, z);
    }

    // ---- The box: rails and corner posts ----
    for (const s of [-1, 1]) {
      b.box(0.03, 0.1, 10.04, steel, s * 1.255, 1.05, 6.3); b.box(0.03, 0.1, 10.04, steel, s * 1.255, 4.07, 6.3);
      for (const z of [1.32, 11.28]) b.box(0.05, 3.0, 0.06, steel, s * 1.25, 2.6, z);
    }
    b.box(2.5, 0.1, 0.03, steel, 0, 4.07, 1.29); b.box(2.5, 0.1, 0.03, steel, 0, 4.07, 11.31);
    b.box(2.5, 0.08, 0.03, steel, 0, 1.12, 11.31);

    // ---- The rear ----
    for (const s of [-1, 1]) {
      b.box(0.62, 0.2, 0.08, black, s * 0.9, 0.76, 11.44);            // lamp cluster
      b.box(0.24, 0.14, 0.03, red, s * 1.05, 0.76, 11.49);            // tail
      b.box(0.14, 0.14, 0.03, amberOff, s * 0.84, 0.76, 11.49);       // indicator
      b.box(0.12, 0.14, 0.03, whiteOff, s * 0.69, 0.76, 11.49);       // reverse
      b.box(0.06, 0.24, 0.08, iron, s * 0.9, 0.9, 11.42);
      b.box(0.14, 0.06, 0.03, red, s * 1.1, 4.0, 11.33);              // top markers
      b.box(0.1, 0.1, 0.02, redDim, s * 1.15, 1.3, 11.325);           // reflectors
      tailHalo(s * 1.05, 0.76, 11.56, 0.9, 0xff2a14);
    }
    b.box(0.6, 0.2, 0.03, iron, 0, 0.76, 11.46);                      // plate holder
    const rearPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.13), plateMat);
    rearPlate.position.set(0, 0.76, 11.478);
    this.group.add(rearPlate);
    b.box(0.2, 0.03, 0.05, whiteOff, 0, 0.87, 11.49);                 // plate lamp
    const chevTex = label(128, 8, (g, w, h) => {
      for (let x = -h; x < w; x += 16) {
        g.fillStyle = '#b8261a'; g.beginPath(); g.moveTo(x, h); g.lineTo(x + h, 0); g.lineTo(x + h + 8, 0); g.lineTo(x + 8, h); g.fill();
        g.fillStyle = '#d8d2b8'; g.beginPath(); g.moveTo(x + 8, h); g.lineTo(x + h + 8, 0); g.lineTo(x + h + 16, 0); g.lineTo(x + 16, h); g.fill();
      }
    });
    const chev = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.12), new THREE.MeshStandardMaterial({ map: chevTex, emissiveMap: chevTex, emissive: 0x2a2a2a, roughness: 0.6 }));
    chev.position.set(0, 1.0, 11.553);
    this.group.add(chev);

    b.build(this.group);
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

    // Overhead radio with an amber display.
    const radio = new THREE.Group();
    radio.position.set(0.05, 2.9, -0.72);
    radio.rotation.x = 0.5;
    radio.add(box(0.34, 0.09, 0.18, plastic, 0, 0, 0));
    this.radioDisplayMat = new THREE.MeshBasicMaterial({ color: 0x4a2408 });
    radio.add(box(0.14, 0.03, 0.005, this.radioDisplayMat, -0.06, 0.005, 0.092));
    for (let i = 0; i < 2; i++) radio.add(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 8).rotateX(Math.PI / 2), plastic).translateX(0.06 + i * 0.06).translateZ(0.095));
    this.group.add(onLayer(radio, LAYER_MAIN_ONLY));

    // Stalks on the steering column: lights on the right, wipers on the left (right-hand drive).
    this.stalks = {};
    const stalk = (side) => {
      const s = box(0.2, 0.022, 0.022, plastic, 0.55 + side * 0.2, 1.84, -0.4);
      s.rotation.z = side * -0.15;
      this.group.add(onLayer(s, LAYER_MAIN_ONLY));
      this.stalks[side] = s;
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

  // Hands and arms. A gripping hand turns with the wheel; once it has been carried too far
  // from nine or three it lets go, swings back and takes a fresh grip (push-pull steering).
  // One hand always stays on the wheel.
  updateHands(dt = 1 / 60) {
    const angle = this.wheelInner.rotation.z;
    const turned = angle - this.wheelAngle;
    this.wheelAngle = angle;
    const rate = dt > 0 ? turned / dt : 0;
    this.wheelStill = Math.abs(rate) < 0.25 ? this.wheelStill + dt : 0;

    const drinking = this.drink > 0 && this.drink < 1;
    const left = this.hands[0];
    if (drinking) left.moving = false;
    else if (left.drinking) left.phi = 0;   // back from a coffee: take the wheel at nine o'clock
    left.drinking = drinking;
    for (const h of this.hands) h.away = !!h.action || !!h.drinking;

    for (const h of this.hands) if (!h.moving && !h.away) h.phi += turned;
    for (const h of this.hands) {
      if (h.away || h.moving || this.hands.some((o) => o.moving)) continue;
      // A hand being carried down towards six o'clock lets go sooner than one going up.
      const down = h.phi * h.side < 0;
      const excess = Math.abs(h.phi) - (down ? REACH_DOWN : REACH_UP);
      let to = null;
      if (excess > 0) {
        // Still turning the same way: reach past home so there is a full pull to come.
        const sameWay = Math.abs(rate) > 0.3 && Math.sign(rate) === Math.sign(h.phi);
        to = sameWay ? -Math.sign(h.phi) * (down ? 0.5 : 0.3) : 0;
      } else if (this.wheelStill > 0.45 && Math.abs(h.phi) > 0.14) {
        to = 0;   // wheel held steady: settle back to nine and three
      }
      if (to !== null) {
        h.moving = true; h.t = 0; h.from = h.phi; h.to = to;
        // Quicker when the wheel is spinning fast, so the other hand is not carried too far.
        h.dur = Math.min(REGRIP_TIME, 0.4 / Math.max(Math.abs(rate), 1e-3));
      }
    }

    const w = new THREE.Vector3(), elbow = new THREE.Vector3(), dir = new THREE.Vector3();
    for (const h of this.hands) {
      let lift = 0;
      if (h.moving) {
        h.t += dt / h.dur;
        if (h.t >= 1) { h.moving = false; h.phi = h.to; }
        else {
          const u = h.t * h.t * (3 - 2 * h.t);
          h.phi = h.from + (h.to - h.from) * u;
          lift = Math.pow(Math.sin(Math.PI * h.t), 0.6);
        }
      }
      let shown = true;
      if (h.drinking) {
        // Off for a coffee: let go at the start, come back to nine o'clock at the end.
        const p = this.drink;
        if (p > 0.9) h.phi = 0;
        lift = p < 0.5 ? ease(p, 0, 0.06) : 1 - ease(p, 0.96, 1);
        shown = p < 0.06 || p > 0.96;
      }
      h.grip.visible = shown && !h.moving && !h.away;
      h.open.visible = shown && (h.moving || h.away);
      h.pivot.rotation.z = h.phi;
      // Letting go: the hand comes off the outer edge of the rim, a little towards the driver.
      h.group.position.copy(h.out).multiplyScalar(0.04 * lift);
      h.group.position.z = 0.014 * lift;
      h.group.quaternion.identity();
      if (h.action) this.reachOut(h, dt);
    }

    this.group.updateMatrixWorld();
    if (drinking) this.carryCup(this.drink);
    else if (this.carry.visible) { this.carry.visible = false; this.cup.position.copy(CUP_REST); this.cup.quaternion.identity(); }
    const shoulder = new THREE.Vector3(), lean = new THREE.Vector3();
    for (const h of this.hands) {
      (h.away && this.carry.visible ? this.carryWrist : h.wrist).getWorldPosition(w);
      this.group.worldToLocal(w);
      // Reaching further than the arm goes, he leans: the shoulder follows the hand.
      shoulder.copy(h.shoulder);
      const over = w.distanceTo(shoulder) - (UPPER_ARM + FOREARM) * 0.97;
      if (over > 0) shoulder.addScaledVector(dir.subVectors(w, shoulder).normalize(), over);
      solveElbow(shoulder, w, h.side, elbow);
      bone(h.upper, shoulder, elbow, dir);
      bone(h.fore, w, elbow, dir);
      h.joint.position.copy(elbow);
      h.cuff.position.copy(w);
      h.cuff.quaternion.copy(h.fore.quaternion);
      h.cap.position.copy(shoulder);
      lean.add(shoulder).sub(h.shoulder);
    }
    // His body goes with the shoulder that reaches (radio, coffee): it shifts and tips that way.
    this.body.position.set(EYE.x + lean.x * 0.4, EYE.y + Math.min(0, lean.y) * 0.4, lean.z * 0.4);
    this.body.rotation.set(-lean.z * 0.8, 0, -lean.x * 0.8);
  }

  // With Ray out of the cab there are no hands on the wheel.
  setDriver(present) {
    this.driver = present;
    // Up close on foot the bright tail glow floods the rear doors; keep it to a dim red wash.
    if (this.tailLight) this.tailLight.intensity = present ? 160 : 0.6;
    for (const h of this.hands) {
      h.pivot.visible = present;
      for (const m of [h.upper, h.fore, h.joint, h.cuff, h.cap]) m.visible = present;
    }
    this.body.visible = present;
  }

  get handsBusy() { return this.hands.some((h) => h.action); }

  /**
   * One hand leaves the wheel to work a control and comes back.
   * @param name 'radio' | 'wipers' | 'beams' | 'window' | 'door'
   * @param onContact called once, at the moment the hand touches the control
   * @returns false (and does nothing) if a hand is already off the wheel
   */
  act(name, onContact) {
    const spec = ACTIONS[name];
    if (!spec || this.hands.some((h) => h.away || h.action) || (this.drink > 0 && this.drink < 1)) return false;
    const h = this.hands[spec.side < 0 ? 0 : 1];
    h.moving = false;
    // Where the hand is now and where it has to get to, as poses of its fingertip frame in cab space.
    h.pivot.updateMatrix(); h.group.updateMatrix();
    const toCab = this.wheel.matrix.clone().multiply(h.pivot.matrix);
    const from = toCab.clone().multiply(h.group.matrix).multiply(h.reach);
    const fromP = new THREE.Vector3(), fromQ = new THREE.Quaternion(), s = new THREE.Vector3();
    from.decompose(fromP, fromQ, s);
    const wristNow = h.wrist.position.clone().applyMatrix4(toCab.clone().multiply(h.group.matrix));
    const along = spec.from ? new THREE.Vector3().subVectors(spec.at, new THREE.Vector3(...spec.from).add(h.shoulder)) : new THREE.Vector3().subVectors(spec.at, wristNow);
    along.normalize();
    const back = spec.back.clone().addScaledVector(along, -spec.back.dot(along)).normalize();
    const toQ = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(along, back, new THREE.Vector3().crossVectors(along, back)));
    h.action = { name, spec, onContact, t: 0, done: false, toCab, fromP, fromQ, toP: spec.at.clone(), toQ };
    return true;
  }

  // Carries a hand through its action: out to the control, a touch (twist or flick), and back.
  reachOut(h, dt) {
    const a = h.action, spec = a.spec;
    a.t += dt / spec.time;
    if (a.t >= CONTACT && !a.done) { a.done = true; a.onContact?.(); }
    const k = a.t < 0.5 ? ease(a.t, 0, CONTACT) : 1 - ease(a.t, CONTACT + DWELL, 1);
    const touch = Math.sin(Math.PI * Math.min(1, Math.max(0, (a.t - CONTACT) / DWELL)));   // 0..1..0 while touching
    if (spec.stalk) this.stalks[spec.side].rotation.x = 0.3 * touch;
    if (a.t >= 1) {
      h.action = null; h.away = false;
      h.group.position.set(0, 0, 0); h.group.quaternion.identity();
      h.grip.visible = true; h.open.visible = false;
      return;
    }
    const p = new THREE.Vector3().lerpVectors(a.fromP, a.toP, k);
    p.y += spec.hop * Math.sin(Math.PI * k);
    const q = new THREE.Quaternion().slerpQuaternions(a.fromQ, a.toQ, k);
    if (spec.twist) q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), spec.twist * touch));
    if (spec.flick) p.addScaledVector(spec.flick, touch);
    // Pose of the fingertip frame -> pose of the hand under its pivot.
    const m = new THREE.Matrix4().compose(p, q, new THREE.Vector3(1, 1, 1));
    m.premultiply(a.toCab.clone().invert()).multiply(h.reachInv);
    m.decompose(h.group.position, h.group.quaternion, new THREE.Vector3());
    h.grip.visible = false; h.open.visible = true;
  }

  // Coffee: p runs 0 to 1 over the drink; 0 (or 1) means no drink in progress.
  setDrink(p) { this.drink = p; }

  // Moves the left hand's cup grip (and the cup, once grabbed) for drink progress p:
  // wheel -> holder -> mouth (tipped) -> holder -> wheel.
  carryCup(p) {
    const left = this.hands[0], carry = this.carry;
    carry.visible = p >= 0.06 && p <= 0.96;
    if (!carry.visible) { this.cup.position.copy(CUP_REST); this.cup.quaternion.identity(); return; }

    // The three places the grip can be: over the wheel hand, round the cup in its holder, at the mouth.
    const m = new THREE.Matrix4(), s = new THREE.Vector3();
    const wheelP = new THREE.Vector3(), wheelQ = new THREE.Quaternion();
    left.group.updateWorldMatrix(true, false);
    m.copy(this.group.matrixWorld).invert().multiply(left.group.matrixWorld).multiply(this.carryOnWheel).decompose(wheelP, wheelQ, s);
    const restQ = new THREE.Quaternion().setFromAxisAngle(UP, 0.2);
    // At the mouth the lip of the cup stays put and the cup tips up about it.
    const tip = 1.05 * ease(p, 0.44, 0.54) * (1 - ease(p, 0.62, 0.72));
    const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), tip);
    const mouthP = new THREE.Vector3(0, CUP_LIP, 0.04).applyQuaternion(tilt).negate().add(new THREE.Vector3(-0.005, -0.065, -0.1));
    mouthP.applyQuaternion(this.head.quaternion).add(this.head.position);
    const mouthQ = this.head.quaternion.clone().multiply(tilt).multiply(new THREE.Quaternion().setFromAxisAngle(UP, -1.0));

    let k, hop = 0;
    if (p < 0.28) {            // reach across and take hold
      k = ease(p, 0.06, 0.24); hop = 0.05;
      carry.position.lerpVectors(wheelP, CUP_REST, k); carry.quaternion.slerpQuaternions(wheelQ, restQ, k);
    } else if (p < 0.88) {     // up to the mouth, sip, and back down
      k = ease(p, 0.28, 0.46) * (1 - ease(p, 0.7, 0.88));
      carry.position.lerpVectors(CUP_REST, mouthP, k); carry.quaternion.slerpQuaternions(restQ, mouthQ, k);
    } else {                   // let go, back to the wheel
      k = ease(p, 0.9, 0.96); hop = 0.05;
      carry.position.lerpVectors(CUP_REST, wheelP, k); carry.quaternion.slerpQuaternions(restQ, wheelQ, k);
    }
    carry.position.y += hop * Math.sin(Math.PI * k);
    carry.updateMatrixWorld(true);

    const held = p >= 0.24 && p <= 0.88;
    this.cup.position.copy(held ? carry.position : CUP_REST);
    this.cup.quaternion.copy(held ? carry.quaternion : restQ.identity());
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
    // The lamps themselves, seen from outside: dipped lenses always lit, the inner pair with the mains.
    this.lensLow?.color.setRGB(on ? 3.4 : 2.6, on ? 3.1 : 2.3, on ? 2.5 : 1.7);
    this.lensHigh?.color.setRGB(on ? 3.6 : 0.2, on ? 3.4 : 0.18, on ? 2.9 : 0.13);
    for (const h of this.halos || []) { const k = on ? 2.3 : 1.25; h.scale.set(k * 1.25, k, 1); h.material.opacity = on ? 1 : 0.6; }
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

  /** Slide the side glass toward windowTarget at the motor's pace, about 2.2 s end to end. */
  animWindow(dt) {
    const d = this.windowTarget - this.windowOpen;
    if (!d) return;
    this.windowOpen += Math.sign(d) * Math.min(Math.abs(d), dt / 2.2);
    // Ease the first and last bit so the glass starts and settles rather than snapping.
    const t = this.windowOpen, e = t * t * (3 - 2 * t);
    this.sideGlass.position.y = 2.52 - 0.8 * (0.15 * e + 0.85 * t);
  }

  drawDashboard(dt, info) {
    this.animWindow(dt);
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

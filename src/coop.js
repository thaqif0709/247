// Two players. One hosts and drives; the other joins with the host's room code and rides in
// the passenger seat. On foot both walk about freely, and each sees the other.
//
// Each player's game runs by itself: the same road, the same places, the same story (which is
// set off by where the lorry is, so it happens for both at once). What is sent across:
//   s      ten or so times a second, where each player is and what they are doing; the host's
//          also carries the lorry (the guest's lorry simply follows it)
//   sv     a place's shared variable has changed (place.set: puzzles, doors, held switches)
//   drop   the parcel was taken, delivered, or put back
//   fire   a thing that happens for both at once (see g.fire / g.onFire)
//   hello  which night the host is playing, and start
import * as THREE from 'three';
import { Net, ROOM } from './net.js';
import { LAYER_MAIN_ONLY } from './lorry.js';
import { NIGHT, FLAGS, goToNight, setFlag } from './night.js';
import { haloTexture, glowSprite } from './placekit.js';

export function installCoop(ctx) {
  const { g, lorry, foot, scene, places, audio, subs, footCtx, $, start, landOnFoot, backInCab, fadeThrough, endNight } = ctx;
  const net = new Net();
  g.net = net;
  const fires = {};
  // A thing that should happen on both sides: g.onFire(name, fn) says what, g.fire(name, arg)
  // does it here and tells the other side to do it too.
  g.onFire = (name, fn) => { fires[name] = fn; };
  g.fire = (name, arg) => { fires[name]?.(arg, false); net.send({ t: 'fire', name, arg }); };
  net.handle('fire', (m) => fires[m.name]?.(m.arg, true));
  g.onFire('flag', (f) => setFlag(f));
  g.onFire('wake', (_, remote) => {
    // The passenger shakes the driver awake.
    if (remote && !g.guest && g.micro > 0) { g.micro = 0.01; g.fatigue = Math.max(0, g.fatigue - 0.12); foot.shake = 0.5; }
    audio.rustle();
  });
  g.onFire('crash', (_, remote) => { if (remote) { audio.crash(); g.black = true; setTimeout(() => { g.black = false; }, 2400); g.dread = 1; } });
  g.onFire('end', (opts, remote) => { if (remote) endNight(opts, true); });

  // ---------- The other player, as seen from here ----------
  const peer = { on: false, onFoot: false, x: 0, z: 0, y: 0, floor: 0, yaw: 0, pitch: 0, torch: true, carry: false, tx: 0, tz: 0, ty: 0, tyaw: 0, seen: 0 };
  const avatar = new THREE.Group();
  {
    const jacket = new THREE.MeshStandardMaterial({ color: 0xc8651c, roughness: 0.8, emissive: 0x2a1204 });
    const stripe = new THREE.MeshBasicMaterial({ color: 0xcfd6c8 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.9 });
    const skin = new THREE.MeshStandardMaterial({ color: 0xb9977c, roughness: 0.8 });
    const add = (geo, m, x, y, z, parent = avatar) => { const p = new THREE.Mesh(geo, m); p.position.set(x, y, z); parent.add(p); return p; };
    for (const x of [-0.11, 0.11]) add(new THREE.CapsuleGeometry(0.085, 0.62, 3, 6), dark, x, 0.42, 0);
    add(new THREE.CapsuleGeometry(0.2, 0.42, 3, 8), jacket, 0, 1.15, 0);
    add(new THREE.BoxGeometry(0.43, 0.05, 0.3), stripe, 0, 1.05, 0); add(new THREE.BoxGeometry(0.43, 0.05, 0.3), stripe, 0, 1.25, 0);
    const head = new THREE.Group(); head.position.set(0, 1.62, 0); avatar.add(head);
    add(new THREE.SphereGeometry(0.12, 10, 8), skin, 0, 0, 0, head);
    add(new THREE.CylinderGeometry(0.125, 0.125, 0.07, 10), dark, 0, 0.09, 0, head); add(new THREE.BoxGeometry(0.2, 0.02, 0.14), dark, 0, 0.06, -0.15, head);   // a cap
    add(new THREE.CapsuleGeometry(0.06, 0.4, 3, 6), jacket, -0.27, 1.12, 0);
    // The arm with the torch, and the torch's glare.
    const arm = new THREE.Group(); arm.position.set(0.27, 1.32, 0); avatar.add(arm);
    add(new THREE.CapsuleGeometry(0.06, 0.4, 3, 6).rotateX(Math.PI / 2), jacket, 0, -0.05, -0.25, arm);
    add(new THREE.CylinderGeometry(0.035, 0.03, 0.2, 8).rotateX(Math.PI / 2), dark, 0, -0.05, -0.55, arm);
    const lens = add(new THREE.SphereGeometry(0.04, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff4d0, fog: false }), 0, -0.05, -0.66, arm);
    const glare = glowSprite(haloTexture(), 0xfff0c8, 0.55, 0, -0.05, -0.7, 1.5, 1.5); arm.add(glare);
    // What they are carrying.
    const box = add(new THREE.BoxGeometry(0.42, 0.3, 0.32), new THREE.MeshStandardMaterial({ color: 0x9a7a4e, roughness: 0.9, emissive: 0x15100a }), 0, 1.05, -0.33);
    avatar.userData = { head, arm, lens, glare, box };
    avatar.scale.setScalar(0.0001);
    scene.add(avatar);
  }
  // The same person sitting in the other seat: the passenger's for the host, the driver's for
  // the guest (whose own lorry then shows no first-person body at the wheel).
  // (Cool, dull colours: in the dark of the cab a warm jacket comes out of the palette as flat red.)
  const seated = new THREE.Group();
  {
    const jacket = new THREE.MeshStandardMaterial({ color: 0x4a5a58, roughness: 0.8, emissive: 0x18221f });
    const stripe = new THREE.MeshBasicMaterial({ color: 0x9fb0a4 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.9, emissive: 0x06080a });
    const skin = new THREE.MeshStandardMaterial({ color: 0x8f918a, roughness: 0.8, emissive: 0x2a2c28 });
    const add = (geo, m, x, y, z, parent = seated) => { const p = new THREE.Mesh(geo, m); p.position.set(x, y, z); parent.add(p); return p; };
    add(new THREE.CapsuleGeometry(0.19, 0.4, 3, 8), jacket, 0, 0.32, 0.05);
    for (const y of [0.24, 0.42]) add(new THREE.BoxGeometry(0.41, 0.045, 0.4), stripe, 0, y, 0.05);
    for (const x of [-0.11, 0.11]) { add(new THREE.CapsuleGeometry(0.08, 0.34, 3, 6).rotateX(Math.PI / 2), dark, x, 0.02, -0.25); add(new THREE.CapsuleGeometry(0.07, 0.3, 3, 6), dark, x, -0.2, -0.46); }
    for (const x of [-0.24, 0.24]) add(new THREE.CapsuleGeometry(0.055, 0.34, 3, 6).rotateX(0.9), jacket, x, 0.28, -0.12);
    const head = new THREE.Group(); head.position.set(0, 0.78, 0.03); seated.add(head);
    add(new THREE.SphereGeometry(0.12, 10, 8), skin, 0, 0, 0, head);
    add(new THREE.CylinderGeometry(0.125, 0.125, 0.07, 10), dark, 0, 0.09, 0, head); add(new THREE.BoxGeometry(0.2, 0.02, 0.14), dark, 0, 0.06, -0.15, head);
    seated.userData = { head };
    seated.position.set(-0.55, 1.72, 0.12);
    seated.traverse((o) => o.layers.set(LAYER_MAIN_ONLY));
    seated.scale.setScalar(0.0001);
    lorry.group.add(seated);
  }

  // ---------- Messages ----------
  net.handle('hello', (m) => {
    // The guest plays the host's night, with the host's history.
    if (g.guest && (m.night !== NIGHT || m.flags !== Object.keys(FLAGS).sort().join(','))) { goToNight(m.night, `&flags=${m.flags}&join=${net.code}`); return; }
    if (m.started && wantStart && !g.started) start();
    hostStarted = m.started;
  });
  net.handle('start', () => { hostStarted = true; if (wantStart && !g.started) start(); });
  net.handle('night', (m) => { if (g.guest) goToNight(m.night, `&flags=${m.flags}&join=${net.code}`); });
  let last = null;       // the latest of the other player's reports
  net.handle('s', (m) => { last = m; peer.seen = performance.now(); });
  net.handle('sv', (m) => { const p = places.built.get(m.id); if (p) p.set(m.k, m.v, true); else (pendingSv[m.id] ??= []).push(m); });
  const pendingSv = {};
  net.handle('drop', (m) => applyDrop(m));
  places.onSet = (place, k, v) => net.send({ t: 'sv', id: place.def.id, k, v });
  places.onBuilt = (place) => { for (const m of pendingSv[place.def.id] ?? []) place.set(m.k, m.v, true); delete pendingSv[place.def.id]; };

  // The parcel: one between the two of them.
  const shared = { id: null, stage: 'out' };
  g.onDropEvent = (what) => {
    const d = g.drop; if (!d) return;
    shared.id = d.place.def.id; shared.stage = d.stage;
    net.send({ t: 'drop', id: shared.id, what, at: g.deliveredAt?.[d.place.def.drop] });
  };
  function applyDrop(m) {
    shared.id = m.id; shared.stage = m.what === 'take' ? 'carrying' : m.what === 'deliver' ? 'back' : 'out';
    const d = g.drop;
    if (!d || d.place.def.id !== m.id || d.stage === 'done') return;
    if (m.what === 'take' && d.stage === 'out') { d.stage = 'carrying'; d.peerHas = true; subs.hint('Your partner has the parcel.', 4); }
    else if (m.what === 'return' && d.peerHas) { d.stage = 'out'; d.peerHas = false; }
    else if (m.what === 'deliver' && d.stage !== 'back') {
      d.stage = 'back'; d.peerHas = false; d.steps = 0; d.refYaw = foot.yaw;
      if (m.at) g.deliveredAt[d.place.def.drop] = m.at;
      audio.beep();
      d.place.onDeliver?.(footCtx);
    }
  }
  // Getting out after the other has already been busy: catch up.
  g.onLand = () => {
    const d = g.drop;
    if (!d || shared.id !== d.place.def.id || d.stage !== 'out') return;
    if (shared.stage === 'carrying') { d.stage = 'carrying'; d.peerHas = true; }
    else if (shared.stage === 'back') { d.stage = 'back'; d.place.onDeliver?.(footCtx); }
  };

  // ---------- The guest's way in and out of the cab (the nearside door) ----------
  const SEAT_OUT = new THREE.Vector3(-2.3, 0, 0.7);
  g.guestOut = () => {
    const place = g.pullIn;
    if (!place || g.fade) return;
    audio.click();
    fadeThrough(() => {
      const w = lorry.group.localToWorld(SEAT_OUT.clone());
      foot.rig.position.set(w.x, 1.65, w.z);
      landOnFoot({ place, yaw: g.yaw + Math.PI / 2, pitch: 0 });
      audio.door();
    }, 0.6);
  };
  g.guestIn = () => {
    if (g.fade) return;
    fadeThrough(() => {
      g.onFoot = false; foot.leave(); foot.right.visible = true; ctx.marker.visible = false;
      g.look.yaw = 0; g.look.pitch = 0;
      audio.door();
      backInCab();
    }, 0.6);
  };
  g.guestDoor = new THREE.Vector3(-1.3, 0, 0.1);

  // ---------- Every frame ----------
  let sendT = 0, hostStarted = false, wantStart = false, said = {};
  const tmp = new THREE.Vector3(), lerpA = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
  g.coopTick = (dt) => {
    if (!net.on) return;
    if (g.guest && g.started && !said.cam) { said.cam = true; for (const e of document.querySelectorAll('.cam')) e.hidden = false; setTimeout(() => subs.hint('You have the camera. V takes a photograph: proof of each delivery, and anything else worth proving.', 9), 6000); }
    peer.on = net.live && performance.now() - peer.seen < 4000;
    const m = last;
    // --- what the other player is doing ---
    if (m && peer.on) {
      peer.onFoot = m.f; peer.torch = m.to; peer.carry = m.c; peer.floor = m.fl;
      if (m.f) { peer.tx = m.x; peer.tz = m.z; peer.ty = m.y; peer.tyaw = m.yw; peer.pitch = m.p; }
      if (g.guest && m.l) {
        // The lorry, and what the driver has switched on.
        g.host = m.l;
        if (lorry.wipersOn !== !!m.l.w) lorry.wipersOn = !!m.l.w;
        if (lorry.highBeams !== !!m.l.h) lorry.setHighBeams(!!m.l.h);
        if (g.radio !== !!m.l.r) { g.radio = !!m.l.r; lorry.setRadioLight(g.radio); }
        if (Math.abs(g.time - m.l.t) > 0.6) g.time = m.l.t;
        if (m.l.ss !== undefined) g.startS = m.l.ss;
        g.clockShift = m.l.cs; g.fatigue = m.l.fa;
        if (m.l.dd > g.dropsDone && !g.onFoot) g.dropsDone = m.l.dd;
        if (m.l.cu !== undefined) g.cups = m.l.cu;
        g.peerParked = !!m.l.pk; g.peerMicro = m.l.mi > 0;
        if (lorry.driver !== !m.f && !g.transit) lorry.setDriver(!m.f);
      }
    }
    // --- the avatar ---
    const k = Math.min(1, dt * 12);
    const showFoot = peer.on && peer.onFoot;
    if (showFoot) {
      if (avatar.scale.x < 0.5) { peer.x = peer.tx; peer.z = peer.tz; peer.y = peer.ty; peer.yaw = peer.tyaw; }
      const moved = Math.hypot(peer.tx - peer.x, peer.tz - peer.z);
      peer.x += (peer.tx - peer.x) * k; peer.z += (peer.tz - peer.z) * k; peer.y += (peer.ty - peer.y) * k; peer.yaw = lerpA(peer.yaw, peer.tyaw, k);
      peer.walk = (peer.walk ?? 0) + moved * 9;
      avatar.position.set(peer.x, peer.y + Math.abs(Math.sin(peer.walk)) * 0.03, peer.z);
      avatar.rotation.y = peer.yaw;
      const u = avatar.userData;
      u.head.rotation.x = peer.pitch * 0.7; u.arm.rotation.x = peer.pitch;
      u.lens.scale.setScalar(peer.torch ? 1 : 0.0001); u.glare.material.opacity = peer.torch ? 0.55 : 0;
      u.box.scale.setScalar(peer.carry ? 1 : 0.0001);
    }
    avatar.scale.setScalar(showFoot ? 1 : 0.0001);
    seated.scale.setScalar(peer.on && !peer.onFoot && !(g.guest && g.transit) ? 1 : 0.0001);
    seated.position.x = g.guest ? 0.55 : -0.55;
    if (g.guest && peer.on) { lorry.body.visible = false; for (const h of lorry.hands) { h.pivot.visible = false; for (const mm of [h.upper, h.fore, h.joint, h.cuff, h.cap]) mm.visible = false; } }
    // --- for the places: is there a second player, and where ---
    footCtx.coop = peer.on; footCtx.me = g.guest ? 1 : 0;
    footCtx.others = showFoot && g.drop ? (() => { const v = g.drop.place.toLocal(tmp.set(peer.x, 0, peer.z)); return [{ lx: v.x, lz: v.z, floor: peer.floor }]; })() : [];
    // --- the host waits for a partner who is still out there ---
    g.waitPeer = !g.guest && peer.on && peer.onFoot && !g.onFoot;
    if (g.waitPeer && (ctx.keys.KeyW || ctx.keys.ArrowUp) && !said.wait) { said.wait = true; subs.hint('Your partner is still outside.', 4); setTimeout(() => { said.wait = false; }, 6000); }
    // --- report ---
    sendT -= dt;
    if (sendT <= 0 && net.live) {
      sendT = 0.08;
      const p = foot.pos ?? foot.rig.position;
      const out = { t: 's', f: g.onFoot ? 1 : 0, to: foot.torchOn ? 1 : 0, c: foot.carrying ? 1 : 0, fl: foot.floor };
      if (g.onFoot) { out.x = +p.x.toFixed(2); out.z = +p.z.toFixed(2); out.y = +foot.floorY.toFixed(2); out.yw = +foot.yaw.toFixed(3); out.p = +foot.pitch.toFixed(2); }
      if (!g.guest) out.l = { x: +g.x.toFixed(2), z: +g.z.toFixed(2), yaw: +g.yaw.toFixed(4), v: +g.speed.toFixed(2), st: +g.steer.toFixed(2), t: +g.time.toFixed(2), w: lorry.wipersOn ? 1 : 0, h: lorry.highBeams ? 1 : 0, r: g.radio ? 1 : 0,
        ss: +(g.startS ?? 0).toFixed(1), cs: g.clockShift, fa: +g.fatigue.toFixed(2), dd: g.dropsDone, cu: g.cups, mi: g.micro > 0 ? 1 : 0, pk: g.speed < 0.3 && (!g.auto || g.auto.parked) ? 1 : 0 };
      net.send(out);
    }
  };
  // The guest's lorry: wherever the host's is (called from the driving step in place of the
  // guest's own steering).
  g.netFollow = (dt) => {
    const h = g.host;
    if (!h) { g.speed = 0; return; }
    const k = Math.min(1, dt * 10);
    // Carry the last report forward at its own speed, then ease onto it.
    h.x += -Math.sin(h.yaw) * h.v * dt; h.z += -Math.cos(h.yaw) * h.v * dt;
    const far = Math.hypot(h.x - g.x, h.z - g.z) > 25;
    g.x += (h.x - g.x) * (far ? 1 : k); g.z += (h.z - g.z) * (far ? 1 : k); g.yaw = far ? h.yaw : lerpA(g.yaw, h.yaw, k);
    g.speed = h.v; g.steer += (h.st - g.steer) * k; g.throttle = h.v > 1 ? 0.5 : 0;
  };

  // ---------- The start screen ----------
  const el = { box: $('coop'), host: $('coop-host'), code: $('coop-code'), join: $('coop-join'), status: $('coop-status') };
  const stop = (e) => e.stopPropagation();
  for (const x of [el.box, el.code]) { x.addEventListener('click', stop); x.addEventListener('keydown', stop); x.addEventListener('keyup', stop); }
  const say = (t, cls = '') => { el.status.textContent = t; el.status.className = cls; };
  net.onStatus = (s) => {
    const who = g.guest ? 'the host' : 'your partner';
    if (s === 'connecting') say('Connecting\u2026');
    else if (s === 'waking') say('Waking the server. This can take up to a minute\u2026');
    else if (s === 'room') say(g.guest ? `In room ${net.code}. Waiting for the host\u2026` : `Room code: ${net.code}  \u00b7  give it to your partner. You can start now or wait for them.`, 'code');
    else if (s === 'paired') {
      say(g.guest ? `Connected to the host (room ${net.code}). ${g.started ? '' : 'Click anywhere when you are ready.'}` : `Partner connected (room ${net.code}). Click anywhere to start.`, 'ok');
      if (!g.guest) net.send({ t: 'hello', night: NIGHT, flags: Object.keys(FLAGS).sort().join(','), started: g.started });
      if (g.started) subs.hint(g.guest ? 'Connected to the host.' : 'Your partner has joined.', 5);
      last = null;
    } else if (s === 'alone') { say(`Lost ${who}. Waiting for them to come back\u2026`); if (g.started) subs.hint(`Lost the connection to ${who}.`, 6); }
    else if (s === 'retrying') say('Lost the server. Trying again\u2026');
    else if (s === 'failed') say('Could not reach the two-player server. Check your connection and reload.', 'bad');
    else if (s === 'error') { say(net.error, 'bad'); el.box.classList.remove('busy'); g.guest = false; net.role = null; net.closed = false; }
  };
  const beginHost = (code) => { g.noPause = true; el.box.classList.add('busy'); net.host(code); };
  const beginJoin = (code, wait) => {
    code = (code || '').toUpperCase().replace(/[^A-Z]/g, '');
    if (code.length !== 4) { say('The code is four letters.', 'bad'); return; }
    g.guest = true; g.noPause = true; el.box.classList.add('busy'); net.join(code, wait);
  };
  el.host.addEventListener('click', (e) => { e.stopPropagation(); beginHost(); });
  el.join.addEventListener('click', (e) => { e.stopPropagation(); beginJoin(el.code.value); });
  el.code.addEventListener('keydown', (e) => { if (e.key === 'Enter') beginJoin(el.code.value); });
  if (ROOM.host) beginHost(ROOM.host);
  else if (ROOM.join) beginJoin(ROOM.join, true);
  // Starting: the host whenever they like; the guest once the host has.
  g.mayStart = () => {
    if (!g.guest) { net.send({ t: 'start' }); return true; }
    wantStart = true; audio.start();
    if (hostStarted || g.host) return true;
    say(`Ready. Waiting for the host to start (room ${net.code})\u2026`, 'ok');
    return false;
  };
  // Moving on to the next night takes the room along.
  g.roomQuery = () => (net.on ? (g.guest ? `&join=${net.code}` : `&host=${net.code}`) : '');
  g.tellNight = (night, flags) => net.send({ t: 'night', night, flags });
  return net;
}

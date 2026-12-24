# Building a delivery place

A place is one file in `src/` that exports a builder, `buildX(place)`. It is listed in `ALL_PLACES`
in `src/places.js`, built when the lorry is 420 m away and thrown away 260 m past it.
`src/stub.js` is the smallest complete example; `src/station.js` (Calder) and `src/house.js`
(Ashby) are full ones, with scripted scares. Read `station.js` before writing a new place.

## The look

The game is drawn at 240 pixels tall through a 5-colour palette with dithering. It is night, wet
and almost black; the player has a torch (a spot light, 38 m). So:

- Big, simple shapes. Detail smaller than about 5 cm is lost. Text on signs must be large.
- Things are seen by their own light (a `MeshBasicMaterial`, or `emissive` + `emissiveMap`), by a
  pooled light, or by the torch. A dark-coloured `MeshStandardMaterial` with no light is invisible.
- Anything that must be seen from the road (a sign, a lit window) needs `fog: false` on its
  material and usually a glow sprite (`glowSprite(haloTexture(), ...)`).
- Textures are drawn on small canvases with `texture(w, h, draw)` (nearest-neighbour filtered).

## Frames

- Road coordinates: `s` metres along the road, `d` metres right of the centre line. Traffic keeps
  left, so places are on the left: negative `d`. Use `ribbon(s0, s1, d0, d1, y)` for ground that
  follows the road (the verge, a forecourt). The road surface is 4.5 m either side (`ROAD_HALF`).
- The place's own flat frame (`place.local`): origin on the centre line at the place's kilometre,
  **-z is the direction of travel, +x is to the right**. Buildings go at negative x (for example a
  front wall at x = -14, facing +x, towards the road). y is up, the ground is y = 0.
- The lorry parks with its cab at about (-8, +/-3 along the road past the origin): cab at local z of
  about -3, the trailer running back to z of about +9. The player gets out on the lorry's right
  (the road side, x of about -6) and takes the parcel from the back (z of about +8.5).
- `place.zone`, `place.verge`, `place.def` (`half`, `depth`, `km`, `variant`) are set before the
  builder runs. Nothing grows inside `depth` metres of the road over the place's length; outside
  that the forest starts, so keep everything within about `depth - 4`.

## Tools (`src/placekit.js`, `src/batch.js`)

- `kit(local)` gives `{ colliders, mat, box, solid, picture }`. `box(w, h, d, material, x, y, z, solid)`
  adds a box (and a collider if `solid`); `solid(x0, x1, z0, z1)` adds a collider alone.
- `Batch`: merge many small static meshes into one draw call per material:
  `b.box(w,h,d,mat,x,y,z,rot)`, `b.cyl(r0,r1,len,mat,x,y,z,axis,seg)`, `b.add(geo,mat,x,y,z,rot)`,
  then `b.build(local)` once. Use it for everything that never moves.
- Lights: **only** `borrowLight(color, intensity, distance, decay)` (a pooled `PointLight`). At most
  four per place. Never `new THREE.PointLight`, never add/remove/hide a light, never toggle
  `.visible` on a lit mesh to make it appear: any of these recompiles every shader (a half-second
  freeze). To switch a light off set `intensity = 0`. To make something appear, keep it in the scene
  and change its scale (0.0001) or its material's opacity, as `standingFigure` does.
- June: `standingFigure({ glow, scale })` is the whole figure (white dress, black hair over her
  face); `apparition({ w, h, hands, tint })` is the waist-up flat one for behind glass. Both have
  `show()`, `hide()`, `vanish()` (flicker out), `update(dt)`; call `update` every frame.
- `texture`, `haloTexture`, `glowSprite`, `seeded(n)` (a repeatable random source; use it instead
  of `Math.random` while building), `smooth`, `limbGeo`.

## What the builder returns

```js
return {
  colliders,                 // [{ x0, x1, z0, z1, off?, floor? }] solid boxes, local frame.
                             //   Live: set c.off = true (or move it) at any time, e.g. a door opening.
  bounds: { x0, x1, z0, z1 },// the walker is kept inside this box. x1 is usually 7.5 (across the road).
  slot,                      // Vector3: where the parcel goes (the amber marker points at it)
  slotStand,                 // Vector3: a good place to stand to deliver (used by tests)
  slotReach: 1.9,            // optional: how close he must be
  dropHint: '...',           // shown when he takes the parcel: where to go, in a few words
  targetLabel: '...',        // the [E] prompt at the slot (default 'Scan & deliver')
  follow: false,             // true: footsteps follow him on the walk back (Night 1's trick; usually false)
  buzzAt, buzz,              // Vector3 and loudness 0..1 of something that hums (a tube light); or 0
  ground(lx, lz),            // optional: 'grass' | 'path' | 'boards' | 'concrete' | null, for footsteps
  indoor(lx, lz, floor),     // optional: 0..1, how far under a roof he is (hides the rain, dulls its sound)
  locked(d),                 // optional: while the drop cannot be made yet, the text of its prompt
  onLocked(c),               //   (e.g. 'Locked: needs a code'), and what pressing E on it does
  targets(d),                // optional: other things to use, [{ local: Vector3, reach, label, use(c),
                             //   hold?: true, release?(c), floor? }]. `hold` targets are held with E:
                             //   use(c) when pressed, release(c) when let go or walked away from.
  update(t, s),              // every frame while the place exists (t seconds, s lorry position): animation
  tick(c),                   // every frame while the player is on foot here: the script. See below.
  onDeliver(c),              // the moment the parcel is scanned
  scanText(clock),           // optional: html for the scanner instead of the usual 'Delivered ...'
  doneLine(g),               // optional: one more thing Marge says when he is back in the cab
  waypoint(d, foot),         // optional: where the amber marker should point while carrying, if not `slot`
  waypointBack(d, foot),     //   and on the way back, if not the cab (return null for the cab)
};
```

`d` is the drop: `d.stage` is `'out'` (parcel still in the lorry), `'carrying'`, `'back'` (delivered,
walking back) or `'done'`.

### `tick(c)`: the script

`c` has: `c.dt`, `c.lx`, `c.lz` (where he is, local frame), `c.d` (the drop), `c.g` (game state),
`c.foot` (the walker: `pos`, `yaw`, `pitch`, `torchOn`, `shake`, `floor`, `floorY`), `c.audio`, `c.subs`,
`c.ui`, `c.hear(localVec)` -> `{ dist, pan }` for placing a sound, `c.sees(localVec, cos = 0.8)` ->
is that point near the middle of his view, and for two-player games `c.coop`, `c.me`, `c.others`.

Useful things:

- `c.g.dread = Math.max(c.g.dread, 0.8)` raises the low drone (0..1, decays by itself).
- `c.g.ray('key', true)`: Ray says a line from `RAY`/`RAY2` in the story files, once a night.
- `c.subs.hint('text', seconds)`: a line of instruction at the bottom of the screen.
- `c.foot.shake = 1`: the camera flinches. `c.g.clockGlitch(2)`: every clock shows 2:47.
- `c.ui.read({ title, html })` holds a note up to read; `c.ui.keypad({ title, length, hint,
  onEnter(code) })` a keypad (return true from `onEnter` if the code is right).
- Sound: `audio.play(name, { vol, pan, rate, when, offset, dur, lp, hp, verb })` with samples
  `'sting'`, `'slam'`, `'static'`, ... (see `audio/CREDITS.md`), and synthesised ones:
  `audio.burst({ freq, type, q, dur, vol, attack, when, pan })` (filtered noise),
  `audio.tone({ freq, to, dur, vol, type, when, pan, attack })`, `audio.heartbeat(n, gap, when)`,
  `audio.sting(pan)`, `audio.vanish()`, `audio.bang(vol, pan, when)`, `audio.bangScare(vol, pan)`,
  `audio.slam(vol, pan)`, `audio.thump`, `audio.doorCreak(vol, pan, dur)`, `audio.lampClick(vol)`,
  `audio.ring(vol, pan)`, `audio.knock()`, `audio.whisper(pan)`, `audio.runStep(vol, pan, when)`,
  `audio.click()`, `audio.beep()`, `audio.rustle()`. Scale a sound's volume by distance with
  `c.hear()`: for example `vol / (1 + dist * dist / 60)`.

### A scare, done properly

- Triggered by where he is and what he is doing (`c.lx`, `c.lz`, `c.d.stage`, `c.sees`), never by a
  bare timer from arrival. It must not be missable by looking the wrong way: either wait until
  `c.sees(point)`, or make it a sound with a clear direction, or put it where he has to walk.
- A sting (`audio.sting()` or `play('sting')`) lands on the frame the thing is first visible.
- She is never reachable: she vanishes (`vanish()`) when he comes within a few metres or after
  a few seconds of being looked at.
- One big scare a place, one or two small ones building to it. Each place's big scare must be of
  a different kind from the others' (see the brief you were given).

## Two players, and puzzles

The game can be played by two people. Everything about a place that both must agree on goes
through shared variables: `place.set('key', value)` changes it for both players, `place.sv.key`
reads it, and `onShared(key, value, remote)` on the returned object (optional) is called on both
sides when it changes. Use them for: a puzzle solved, a door or shutter open, a switch held, a
scare that has started (set it to a number or true; both players then run it locally). Do **not**
keep such state only in a local variable. One-shot local effects (a sound, a flinch) are fine.

Each place has one small puzzle that gates the drop (`locked(d)` returns text until it is solved):

- Alone it must be solvable by one person, with what is in the place (a number to find and enter,
  something to switch on, something to hold that then stays on for a while).
- With two (`c.coop`), it must need both, and it must need them to talk: each player sees
  something the other cannot (one reads, counts or watches; the other types or steers, somewhere
  the first cannot see). Not one player standing still holding a switch. What they read should
  change (set by the host, `!c.g.guest`, through a shared variable) so that one person cannot do
  both halves in turn.

## Rules

- Change only your own file. No new assets, no new dependencies.
- No `Math.random()` during building (use `seeded`); it is fine in `tick`.
- Dispose is automatic for geometries, materials and `material.map`. If you make other textures
  (an `emissiveMap` that is not also the `map`), give the returned object a `dispose()`.
- No `console.log` left in, and no errors in the console.

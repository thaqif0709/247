# 2:47

A first-person, story-driven horror game about a night-shift lorry driver on Route 9. It runs in the browser with [Three.js](https://threejs.org) and uses a dithered pixel-art look.

This is the **Night 1 prototype**. It includes the dark looping road, the right-hand-drive cab, rain and wipers, side mirrors, fatigue, rare oncoming traffic, Marge on the radio, the 2:47 clock glitch, June's first appearance, which only shows in a mirror, and the first delivery stop, where you get out and walk a parcel to the door.

Story and design doc: [2:47 — Story Draft](https://claude.ai/artifact/QBPSYGaBjij5VXiriiqLba)

## Run it

The game uses ES modules, so it has to be served over HTTP rather than opened as a file. From the repo folder:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>. There's no build step and nothing to install: Three.js is bundled in `vendor/three/`.

To share it online, turn on GitHub Pages for this repo (Settings → Pages → deploy from the `main` branch, root folder).

## Controls

| Key | Action |
| --- | --- |
| W / S | Accelerate / brake |
| A / D | Steer (hold gently; the wheel self-centres) |
| Mouse | Look around and check the mirrors |
| Right mouse / Space | Focus (zoom in) |
| E / Left click | Use whatever you're looking at (a prompt shows its key); get out of the cab when parked at a drop |
| F | Wipers |
| H | High beams |
| R | Radio |
| Q | Driver's window |
| C | Coffee (3 cups) |
| - / = | Volume down / up (also a slider on the start and pause screens; remembered) |
| P | Switch palette: teal, sepia, ink & cream |
| ` | Debug readout |

On foot, at a delivery stop:

| Key | Action |
| --- | --- |
| W A S D | Walk |
| Mouse | Look |
| E / Left click | Use what you're standing at: take parcel, scan & deliver, get in |
| T | Torch on / off |
| Right mouse / Space | Focus (zoom in) |

The cab's switches (F, H, R, Q, C) do nothing while you're out of the cab.

## How it works

| File | What it does |
| --- | --- |
| `src/main.js` | Game loop: driving, fatigue, crashes, June, delivery stops, rendering |
| `src/road.js` | Endless Route 9 built from recycled 120 m chunks: road, trees, reflector posts, kilometre markers; keeps a place's plot clear |
| `src/places.js` | Delivery places beside the road, one per night (each night has exactly one delivery): built when near, disposed when left behind. Night 1 is Lim's Sundry Store at KM 111.4 |
| `src/onfoot.js` | Ray on foot: first-person walker with collisions, head-bob, a torch in his right hand and a parcel under his left arm |
| `src/lorry.js` | Right-hand-drive cab with a hinged driver's door, mirrors (live render targets), wipers that clear rain painted on the windscreen, dashboard, headlights; the outside of the lorry (cab face and lamps, wheels, tanks, trailer trim and rear) |
| `src/gps.js` | The phone in its holder on the dash: a sat-nav drawn into a canvas from the road maths and the night's place |
| `src/batch.js` | Merges many small static shapes into one mesh per material (used for the lorry's exterior and the shop's clutter) |
| `src/pixel.js` | Pixel-art pass: renders at 240 px tall, Bayer-dithers onto a palette, keeps strong colours as accents; also draws eyelids, blackouts and glare |
| `src/rain.js` | Falling rain streaks |
| `src/traffic.js` | Rare oncoming cars |
| `src/audio.js` | All sound generated with Web Audio: engine, rain, wipers, radio, Marge's voice (placeholder), drone, knocks, footsteps, the shop's buzzing tube, the scanner |
| `src/story.js` | Night 1 script beats and subtitles |
| `src/hands.js` | Ray's hands: one sculpted mesh per hand (bones blended in a distance field, then meshed), fingers wrapped round the rim |
| `fonts/` | Press Start 2P and VT323 pixel fonts (SIL Open Font License) |

### Mechanics in the prototype

- **Fatigue** rises fast: left alone, Ray goes from awake to microsleeps in under two minutes. It causes blinks, then lane drift, then microsleeps where the screen goes black and you lose seconds of road. Coffee (three cups), the radio and an open window help; the window's cold air wears off after about a minute. Stopping helps most, but the card on the dash says *Do not stop*.
- **Crashes** aren't a game over. The screen goes black, the clock reads 2:47, and Marge asks if you drifted off. Then you're put back on the road a few seconds earlier.
- **June** appears once, after KM 109.55, the first time you check a mirror. She's never there when you look directly.
- **On the way to Lim's** (about 2½ minutes at full speed): a woman in white with long black hair stands on the left verge ahead and is gone before you reach it, or the moment you blink; the clock jumps to 2:47; a woman's voice comes over the radio whether it is on or not; and the phone briefly says you have arrived at 41 Harrow Lane.
- **The clock** sticks at 2:47 for a few seconds later in the drive.
- **Sound:** when the woman on the verge vanishes there is a crack of static, a drop in the gut, ringing ears and a heartbeat. June in a mirror brings a sour chord, a breath on that side and a heartbeat. The 2:47 clock comes with electrical hum and crackle. Every 18–40 s on the open road something happens that you only hear: a knock from the box behind, a thud and a drag on the roof, a whisper at one ear, a wail in the trees, or the cab groaning. Never during a delivery, never the same one twice running.
- **Looking around the cab:** the radio overhead, the wiper and light stalks, the driver's window, the thermos, the rules card and the mirrors all show a prompt when you look at them.
- **Windscreen water:** small drops stick; bigger ones slide down in fits and starts, swallowing drops in their path and leaving a trail. At speed the wind pushes them up the glass. The wipers clear what they sweep.
- **Streetlights:** short stretches of orange sodium lamps, some flickering or dead, then darkness again.
- **Hands:** they grip at 9 and 3, and on hard turns they let go one at a time and grip again further round.
- **Coffee:** drinking takes a few seconds. Your left hand brings the paper cup up, you tip your head back, and the road is out of sight for a moment. Steering is slower with one hand.
- **Sat-nav:** a phone in a holder on the dash, to the right of the wheel. It shows a heading-up map of Route 9, the lorry's arrow, a pin for tonight's delivery, the distance left, an ETA and the place's name; with the delivery done it reads *No more stops*. Hold focus (right mouse / Space) on it to read it.
- **Status panel** (bottom left, in the cab): lamps for high beam, wipers, radio and window, cups left, and the main controls.
- **Delivery stops:** each night has exactly one delivery. The road is the same every night, but each night's drop is a different place. Night 1 is Lim's Sundry Store, a shuttered roadside shop on the left at KM 111.4. Its lightbox sign on a pole shows from about 200 m up the road, and a small board 300 m before announces it. You can't miss a drop: about 120 m before the forecourt (earlier if you're going fast) the lorry pulls in by itself. It brakes, steers across onto the gravel and stops in front of the shop, with Ray's hands turning the wheel. You keep the mouse look; steering and pedals do nothing until the drop is done, and fatigue doesn't put you to sleep during the manoeuvre. Once it has stopped, a prompt offers **E: get out**. Pulling back out afterwards is up to you. (The gravel and the soft verge, from about 60 m before the forecourt to a little past it, are safe to drive on: rough and slow, but no crash. Driving into the shop front still is one.)
- **From outside:** the lorry has its headlights (the inner pair lights with the high beams), grille, bumper, plates, roof marker lamps, a wind deflector, fuel tank, side guards and rear lamp clusters. The shop front is cluttered with what Lim leaves out: crates, gas cylinders, an ice-cream freezer, a bench, a bicycle, chairs hung from the awning, a drain, and a dim window in the side wall.
- **Getting out and in:** Ray's right hand pulls the handle, the driver's door swings open on its hinge, the rain gets louder, and the camera climbs down over the step to stand beside the cab (under two seconds, and you can still look around). The door stays open with the cab's courtesy light on. To get back in, press **E** at the open door: he climbs up into the seat and pulls the door shut.
- **On foot:** walk round to the trailer's rear doors and take the parcel, carry it to the slot by the shutter and scan it, then walk back to the driver's door and get in. The engine idles and the headlights stay on. Fatigue still rises, more slowly. You can't crash or fall asleep on foot.
- **The walk back:** listen to the footsteps. And you left the radio off.
- **Status panel on foot:** torch and parcel lamps, and the walking controls.
- **Lanes and units:** the lorry keeps left, Malaysia/UK style, and distances are in kilometres.

### Testing hooks

`window.__game` exposes the game state for automated tests. `__game.toDrop(1)` puts the lorry on the road 260 m before the first drop, and the automatic pull-in takes it from there (`__game.g.auto` while it runs or holds the lorry parked, `__game.g.transit` while Ray is climbing out or in, `__game.lorry.doorOpen` from 0 to 1). `__game.g.autopilot = true` holds the lane elsewhere, and `__game.g.autoLane` sets its lateral offset. `__game.foot` is the walker, `__game.g.drop` the state of the current stop, and `__game.footTargets()` lists what can be used on foot.

# 2:47

A first-person, story-driven horror game about a night-shift lorry driver on Route 9. It runs in the browser with [Three.js](https://threejs.org) and uses a dithered pixel-art look.

All five nights are in, with three endings, and it can be played alone or by two people (one drives, one rides; see *Two players*). The first screen has a row of night buttons; finishing a night unlocks the next and the game remembers where you got to.

Story and design doc: [2:47 — Story Draft](https://claude.ai/artifact/QBPSYGaBjij5VXiriiqLba)

## Run it

The game uses ES modules, so it has to be served over HTTP rather than opened as a file. From the repo folder:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>. There's no build step and nothing to install: Three.js is bundled in `vendor/three/`.

To share it online, turn on GitHub Pages for this repo (Settings → Pages → deploy from the `main` branch, root folder).

## The five nights

| Night | Where it goes | What is new |
|---|---|---|
| 1 · The Route | Lim's Sundry Store, Ashby House, Calder Petrol Station, the north yard | The rules, the road, a fourth parcel on the manifest |
| 2 · Wrong Addresses | Route 9 Motel (room 7 of six), Ashby House again, Marlow Court flats (a lift, a corridor, unit 407) | Places that should not have post. A voice on the CB. Something on the wipers |
| 3 · The Hitchhiker | St. Anne's Chapel, Sunrise Coin Laundry | A woman thumbing a lift, four times, worse each time. Stop for her or do not. After 3:00, dispatch rings |
| 4 · The Loop | Route 9 Truck Stop | Kilometre 113, again and again. His own lorry, already parked. What he remembers |
| 5 · The Last Delivery | 41 Harrow Lane | One package, from R. Cole. Nobody on the radio. Stop the lorry yourself, or drive on |

Endings: **A** stop at the house and leave what he wrote; **B** drive on to Kessler Bridge; **C** (only if, on Night 3, he stopped for her *and* answered the call) drive on with her in the cab.

Every place has one small puzzle before it will take the parcel (a code to find, something to switch on) and its own scare. `?night=3` in the address starts on that night; `?flags=stopped,answered` sets what Night 3 would have.

## Two players

On the first screen one player presses **Host a game** and gets a four-letter room code; the other types it and presses **Join**. The host drives. The guest rides in the passenger seat (and can shake the driver awake when his eyes close); out of the lorry both walk about, each seeing the other and the other's torch. There is one parcel between them.

The passenger carries a camera (V): a photograph of the parcel where it was left is proof of delivery (100 points), and a photograph with her in it is worth 250. The points are the pair's, and are shown on the night's end card. The passenger can also work the radio, wipers and high beams, and pour the driver a coffee (C).

With two players each place's puzzle needs both, and needs them to talk: each sees something the other cannot. One watches the motel's door lamps blink an order while the other works the switches in the office; one counts candles at the far corner of the fence while the other turns the padlock; one rides a lift whose indicator lies while the other drives it blind from the lobby; one reads laundry tickets while the other finds those names on the breaker board outside; one types at the truck stop's hatch while the other goes and looks.

The two browsers talk through a small relay (`server/`, a Node WebSocket server that only pairs two players by code and passes messages between them; it holds no game state). The public one sleeps when idle and can take up to a minute to wake for the first connection. To use your own: `cd server && npm install && npm start`, then add `?relay=ws://localhost:8787` to the game's address.

## Controls

| Key | Action |
| --- | --- |
| W / S | Accelerate / brake |
| A / D | Steer (hold gently; the wheel self-centres) |
| Mouse | Look around and check the mirrors |
| Space (hold) | Auto drive: the lorry keeps its lane and speed while held. It also does while he drinks coffee. "Auto drive" on the first screen keeps it on all the time (brake to stop, W to pull away) |
| Right mouse | Focus (zoom in). Space zooms too when looking at a mirror |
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
| `src/places.js` | Delivery places beside the road, three a night, in order: built when near, disposed when left behind. Holds the list (`PLACES`) and Lim's Sundry Store (KM 110.2) |
| `src/house.js` | Night 1, drop 2: Ashby House (KM 111.7), its field of tall grass (instanced, swaying, parting round whatever walks through it) and what happens there |
| `src/depot.js` | The end of Night 1: Halloway Freight's north yard (KM 114.6): concrete apron, the shed, the dispatch cabin, parked trailers, sodium floodlights |
| `src/station.js` | Night 1, drop 3: Calder Petrol Station (KM 113.2), its failing canopy light and its payphone |
| `src/placekit.js` | Tools the place builders share: canvas textures, road-following ribbons, colliders, glows, and a fixed pool of point lights (see *Performance*) |
| `src/onfoot.js` | Ray on foot: first-person walker with collisions, head-bob, a torch in his right hand and a parcel under his left arm |
| `src/lorry.js` | Right-hand-drive cab with a hinged driver's door, mirrors (live render targets), wipers that clear rain painted on the windscreen, dashboard, headlights; the outside of the lorry (cab face and lamps, wheels, tanks, trailer trim and rear) |
| `src/gps.js` | The phone in its holder on the dash: a sat-nav drawn into a canvas from the road maths and the night's place |
| `src/batch.js` | Merges many small static shapes into one mesh per material (used for the lorry's exterior and the shop's clutter) |
| `src/pixel.js` | Pixel-art pass: renders at 240 px tall, Bayer-dithers onto a palette, keeps strong colours as accents; also draws eyelids, blackouts and glare |
| `src/rain.js` | Falling rain streaks |
| `src/traffic.js` | Rare oncoming cars |
| `src/audio.js` | Sound. Engine, rain, wipers, radio song, drone, the shop's buzzing tube and the scanner are synthesised with Web Audio; scares and foley play recorded clips from `audio/`, falling back to synthesised versions until they load. Also plays the voice lines |
| `audio/sfx/` | Recorded effects (CC0, from Freesound): knocks, roof thud and drag, wail, creaks, jumpscare sting, heartbeat, door creak and slam, footsteps on boards and gravel, long grass, payphone bell, radio static. `slices.js` says where single footfalls start |
| `audio/vo/` | Voice lines made with Chatterbox TTS, one MP3 per subtitle, plus June's whispers. `lines.json` maps each subtitle's text to its clip |
| `audio/CREDITS.md` | Where every sound and voice came from |
| `src/night.js` | Which night it is, what has been reached and decided (saved in the browser), and each night's weather |
| `src/story2.js` | The script for Nights 2 to 5 |
| `src/nightly.js` | What happens on Nights 2 to 5 between the places: the hitchhiker and the passenger, the call, the loop, the memory, Kessler Bridge, morning, the endings |
| `src/motel.js`, `chapel.js`, `laundry.js`, `truckstop.js`, `flats.js` | The later nights' places. `PLACES.md` is the guide to writing one |
| `src/ui.js` | Notes held up to read, and keypads |
| `src/net.js`, `src/coop.js`, `server/` | Two players: the connection, what is shared, and the relay |
| `src/story.js` | Night 1 script beats and subtitles |
| `src/hands.js` | Ray's hands: one sculpted mesh per hand (bones blended in a distance field, then meshed), fingers wrapped round the rim |
| `fonts/` | Press Start 2P and VT323 pixel fonts (SIL Open Font License) |

### Mechanics in the prototype

- **Fatigue** rises fast: left alone, Ray goes from awake to microsleeps in under two minutes. It causes blinks, then lane drift, then microsleeps where the screen goes black and you lose seconds of road. Coffee (three cups), the radio and an open window help; the window's cold air wears off after about a minute. Stopping helps most, but the card on the dash says *Do not stop*.
- **Crashes** aren't a game over. The screen goes black, the clock reads 2:47, and Marge asks if you drifted off. Then you're put back on the road a few seconds earlier.
- **June** appears once, after KM 109.15, the first time you check a mirror. She's never there when you look directly.
- **On the way to Lim's** (about 1½ minutes at full speed): Marge's briefing, the coffee and radio hints, the news on the radio if it is on, a woman in white with long black hair on the left verge ahead who is gone before you reach her, or the moment you blink, and the clock jumping to 2:47.
- **The clock** sticks at 2:47 for a few seconds later in the drive.
- **Voices:** every line is spoken. Marge comes through a dispatch handset, the news through the AM radio, and June's voice, on the radio and on the phone, is a whisper. The subtitle stays up as long as the line lasts.
- **Ray talks:** he answers Marge, and reacts out loud to what happens: the woman on the verge, June in the mirror, the footsteps at Lim's, the radio coming on, the door at Ashby, the payphone, the manifest. Each line at most once a night; a reaction goes ahead of anything still waiting to be said. His lines are in `RAY` in `src/story.js`.
- **Sound:** when the woman on the verge vanishes there is a crack of static, a drop in the gut, ringing ears and a heartbeat. June in a mirror brings a sour chord, a breath on that side and a heartbeat. The 2:47 clock comes with electrical hum and crackle. Every 18–40 s on the open road something happens that you only hear: a knock from the box behind, a thud and a drag on the roof, June whispering at one ear (*Ray...*, *you didn't stop*, *I'm right behind you*), a wail in the trees, or the cab groaning. Never during a delivery, never the same one twice running.
- **Looking around the cab:** the radio overhead, the wiper and light stalks, the driver's window, the thermos, the rules card and the mirrors all show a prompt when you look at them.
- **Windscreen water:** small drops stick; bigger ones slide down in fits and starts, swallowing drops in their path and leaving a trail. At speed the wind pushes them up the glass. The wipers clear what they sweep.
- **Streetlights:** short stretches of orange sodium lamps, some flickering or dead, then darkness again.
- **Hands:** they grip at 9 and 3, and on hard turns they let go one at a time and grip again further round.
- **Coffee:** drinking takes a few seconds. Your left hand brings the paper cup up, you tip your head back, and the road is out of sight for a moment. Steering is slower with one hand.
- **Sat-nav:** a phone in a holder on the dash, to the right of the wheel. It shows a heading-up map of Route 9, the lorry's arrow, a pin for tonight's delivery, the distance left, an ETA and the place's name; with the delivery done it reads *No more stops*. Hold focus (right mouse / Space) on it to read it.
- **Status panel** (bottom left, in the cab): lamps for high beam, wipers, radio and window, cups left, and the main controls.
- **Delivery stops:** each night has three deliveries, done in order, about 1.5 km (a minute's driving) apart. The road is the same every night, but the places are not. Night 1: Lim's Sundry Store (KM 110.2), Ashby House (KM 111.7) and Calder Petrol Station (KM 113.2), all on the left. The task list, the sat-nav and Marge always point at the next one; the scanner counts them (*Night 1 · 2/3*). Lim's is a shuttered roadside shop. Its lightbox sign on a pole shows from about 200 m up the road, and a small board 300 m before announces it. You can't miss a drop: about 120 m before the forecourt (earlier if you're going fast) the lorry pulls in by itself. It brakes, steers across onto the gravel and stops in front of the shop, with Ray's hands turning the wheel. You keep the mouse look; steering and pedals do nothing until the drop is done, and fatigue doesn't put you to sleep during the manoeuvre. Once it has stopped, a prompt offers **E: get out**. Pulling back out afterwards is up to you. (The gravel and the soft verge, from about 60 m before the forecourt to a little past it, are safe to drive on: rough and slow, but no crash. Driving into the shop front still is one.)
- **From outside:** the lorry has its headlights (the inner pair lights with the high beams), grille, bumper, plates, roof marker lamps, a wind deflector, fuel tank, side guards and rear lamp clusters. The shop front is cluttered with what Lim leaves out: crates, gas cylinders, an ice-cream freezer, a bench, a bicycle, chairs hung from the awning, a drain, and a dim window in the side wall.
- **Getting out and in:** Ray's right hand pulls the handle, the driver's door swings open on its hinge, the rain gets louder, and the camera climbs down over the step to stand beside the cab (under two seconds, and you can still look around). The door stays open with the cab's courtesy light on. To get back in, press **E** at the open door: he climbs up into the seat and pulls the door shut.
- **On foot:** walk round to the trailer's rear doors and take the parcel, carry it to where it goes (the slot by Lim's shutter, the porch, the drop box) and scan it, then walk back to the driver's door and get in. The engine idles and the headlights stay on. Fatigue still rises, more slowly. You can't crash or fall asleep on foot.
- **The walk back (Lim's):** listen to the footsteps. And you left the radio off.
- **Ashby House (drop 2):** a derelict two-storey timber house about 30 m back from the road. The lorry stops on a muddy verge beside a broken picket fence; a letterbox marks the gate. From there a trodden path winds through grass that stands chest to head high, sways in the wind and parts round you (leave the path and you wade: slower, louder). The parcel is left on the porch, right in front of the door, which stands ajar and creaks. One upstairs window is lit when you arrive. It goes out as you come up the path. Something moves off through the grass beside you on the way in. After the scan something runs down the stairs inside and the door slams shut. Then it hammers on the inside of the door, loud, in bursts, the whole way back down the path; the door jumps in its frame with each blow. Out in the grass, things run alongside you, a few metres off. At the fence it all stops dead. Turn round and the parcel is gone, the light is on again and she is standing at the window, until you have looked for a second or two. Whatever follows you back through the grass moves when you move.
- **Calder Petrol Station (drop 3):** a closed-down station: a canopy with one tube still flickering, two rusted pumps, a price sign with its figures fallen out, a kiosk with a filthy window and a boarded door, and a drop box beside it. Walk under the canopy with the parcel and the light dies for a couple of seconds. Once the parcel is in the box, the payphone at the far end of the kiosk wall starts to ring. You can answer it (**E**) or walk away; nothing follows you here. If you answer: breathing, a woman's voice, then the line and every light on the forecourt go dead, and on the walk back there is someone behind the kiosk glass, once. Marge has something to say about that phone. If you don't answer, it rings off when you drive away, and calls the phone on the dash a few hundred metres later: the sat-nav shows *CALDER PAYPHONE* ringing, it picks itself up, and she asks why you didn't.
- **Between drops:** on the way to Ashby House there are three knocks from inside the box, Marge sees a door light on her board, and a woman's voice comes over the radio whether it is on or not. On the way to the station the phone briefly says you have arrived at 41 Harrow Lane, and the radio speaks while the clock reads 2:47. Marge calls each place as it comes up. None of this fires during a pull-in or a delivery.
- **Going home:** after the third drop Marge sends you back to the north yard, KM 114.6, on the left. She mentions that her board shows one more drop than her sheet. The lorry pulls in by itself under the floodlights, Marge signs you off, and the night's manifest comes up: three drops ticked with their times, then a fourth line writes itself in, *41 Harrow Lane, 2:47*. Then the end card, with a button to drive Night 1 again.
- **Drop-off marker:** on foot, an amber chevron floats over where to go next: the back of the trailer, then the drop point, then the cab door. It goes when you are close.
- **The woman on the verge** is lit pale, stands a little taller and has a faint haze round her, so she reads from about 150 m. A low swell plays the first time she comes into range.
- **Status panel on foot:** torch and parcel lamps, and the walking controls.
- **Lanes and units:** the lorry keeps left, Malaysia/UK style, and distances are in kilometres.

### Performance

- Three.js recompiles every shader when the number or type of lights in the scene changes, which on a slow GPU is a freeze of a few hundred milliseconds. So the number of lights never changes. Places borrow point lights from a fixed pool (`placekit.js`), and switch them off by setting the intensity to 0, not `visible = false`. The torch and the traffic headlights stay in the scene the whole time for the same reason.
- When a place is built (420 m ahead) its shaders are compiled at once (`renderer.compile`), not on the frame it first comes into view.
- **Hardware acceleration:** the start screen reads the WebGL renderer name. If it is a software renderer (SwiftShader, llvmpipe and the like), it explains how to turn graphics acceleration on in Chrome, Edge, Brave, Opera, Firefox and Safari. You can still click to play.

### Testing hooks

`window.__game` exposes the game state for automated tests. `__game.toDrop(n)` puts the lorry on the road 260 m before the nth drop of the night with the earlier ones marked done, and the automatic pull-in takes it from there (`__game.g.auto` while it runs or holds the lorry parked, `__game.g.transit` while Ray is climbing out or in, `__game.lorry.doorOpen` from 0 to 1). `__game.g.autopilot = true` holds the lane elsewhere, and `__game.g.autoLane` sets its lateral offset. `__game.foot` is the walker, `__game.g.drop` the state of the current stop, and `__game.footTargets()` lists what can be used on foot. A live place's `debug` object (`__game.g.drop.place.debug`) exposes its own state: the house's window, door and grass, the station's lamp and telephone.

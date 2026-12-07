# 2:47

A first-person, story-driven horror game about a night-shift lorry driver on Route 9. It runs in the browser with [Three.js](https://threejs.org) and uses a dithered pixel-art look.

This is the **Night 1 driving prototype**. It includes the dark looping road, the right-hand-drive cab, rain and wipers, side mirrors, fatigue, rare oncoming traffic, Marge on the radio, the 2:47 clock glitch, and June's first appearance, which only shows in a mirror.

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
| E / Left click | Use whatever you're looking at (a prompt shows its key) |
| F | Wipers |
| H | High beams |
| R | Radio |
| Q | Driver's window |
| C | Coffee (3 cups) |
| P | Switch palette: teal, sepia, ink & cream |
| ` | Debug readout |

## How it works

| File | What it does |
| --- | --- |
| `src/main.js` | Game loop: driving, fatigue, crashes, June, rendering |
| `src/road.js` | Endless Route 9 built from recycled 120 m chunks: road, trees, reflector posts, kilometre markers |
| `src/lorry.js` | Right-hand-drive cab, mirrors (live render targets), wipers that clear rain painted on the windscreen, dashboard, headlights |
| `src/pixel.js` | Pixel-art pass: renders at 240 px tall, Bayer-dithers onto a palette, keeps strong colours as accents; also draws eyelids, blackouts and glare |
| `src/rain.js` | Falling rain streaks |
| `src/traffic.js` | Rare oncoming cars |
| `src/audio.js` | All sound generated with Web Audio: engine, rain, wipers, radio, Marge's voice (placeholder), drone, knocks |
| `src/story.js` | Night 1 script beats and subtitles |
| `src/hands.js` | Ray's hands: one sculpted mesh per hand (bones blended in a distance field, then meshed), fingers wrapped round the rim |
| `fonts/` | Press Start 2P and VT323 pixel fonts (SIL Open Font License) |

### Mechanics in the prototype

- **Fatigue** rises over time. It causes blinks, then lane drift, then microsleeps where the screen goes black and you lose seconds of road. Coffee, the radio and an open window help. Stopping helps most, but the card on the dash says *Do not stop*.
- **Crashes** aren't a game over. The screen goes black, the clock reads 2:47, and Marge asks if you drifted off. Then you're put back on the road a few seconds earlier.
- **June** appears once, after KM 110.1, the first time you check a mirror. She's never there when you look directly.
- **The clock** sticks at 2:47 for a few seconds later in the drive.
- **Looking around the cab:** the CB radio overhead, the wiper and light stalks, the driver's window, the thermos, the rules card and the mirrors all show a prompt when you look at them.
- **Windscreen water:** small drops stick; bigger ones slide down in fits and starts, swallowing drops in their path and leaving a trail. At speed the wind pushes them up the glass. The wipers clear what they sweep.
- **Streetlights:** short stretches of orange sodium lamps, some flickering or dead, then darkness again.
- **Hands:** they grip at 9 and 3, and on hard turns they let go one at a time and grip again further round.
- **Coffee:** drinking takes a few seconds. Your left hand brings the paper cup up, you tip your head back, and the road is out of sight for a moment. Steering is slower with one hand.
- **Status panel** (bottom left): lamps for high beam, wipers, radio and window, cups left, and the main controls.
- **Lanes and units:** the lorry keeps left, Malaysia/UK style, and distances are in kilometres.

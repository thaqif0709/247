# Sound credits

## Effects

Recordings from [Freesound](https://freesound.org), all released under CC0 (public domain). No attribution is required; they are listed here so they are easy to find again. They were trimmed, cut into single footfalls where needed, normalised and re-encoded for the game.

| File | Used for | Source |
|---|---|---|
| `sfx/knock.mp3` | knocking inside the box, and at the cab door | [Door Knock - 42.wav](https://freesound.org/people/Ligidium/sounds/193873/) by Ligidium |
| `sfx/thud.mp3` | the thud on the cab roof | [Heavy Metal Thud on Ground](https://freesound.org/people/7of9Designs/sounds/640204/) by 7of9Designs |
| `sfx/scrape.mp3` | something dragging across the roof | [Metal Drag Short.mp3](https://freesound.org/people/belanhud/sounds/543625/) by belanhud |
| `sfx/wail.mp3` | the far-off wail in the trees (filtered, slowed, reverb) | [Banshee Scream Monster 2](https://freesound.org/people/NachtmahrTV/sounds/618111/) by NachtmahrTV |
| `sfx/creak.mp3` | the cab groaning; porch boards giving | [Metallic groan long.wav](https://freesound.org/people/Crinkem/sounds/481787/) by Crinkem |
| `sfx/sting.mp3` | June's mirror jumpscare | [Stingers and Stabs 001.wav](https://freesound.org/people/OverlookHotelRecords/sounds/271945/) by OverlookHotelRecords |
| `sfx/vanish.mp3` | the verge woman vanishing | [Whosh - Reversed/Reverbed breath](https://freesound.org/people/PrdiChlp/sounds/181889/) by PrdiChlp |
| `sfx/heartbeat.mp3` | heartbeats after a scare | [Heartbeat 97 BPM](https://freesound.org/people/Cloud-10/sounds/688735/) by Cloud-10 |
| `sfx/doorcreak.mp3` | the Ashby house door | [Creaky Door Closing Slowly](https://freesound.org/people/Rudmer_Rotteveel/sounds/590950/) by Rudmer_Rotteveel |
| `sfx/slam.mp3` | the Ashby house door slamming | [Door slamming hard](https://freesound.org/people/NachtmahrTV/sounds/571797/) by NachtmahrTV |
| `sfx/footsteps_wood.mp3` | porch boards, footsteps overhead | [Footsteps on Wooden Floor.aif](https://freesound.org/people/ftpalad/sounds/119914/) by ftpalad |
| `sfx/grass.mp3` | pushing through the long grass | [Foley_Movement_High_Grass_Mono.wav](https://freesound.org/people/Nox_Sound/sounds/559082/) by Nox_Sound |
| `sfx/phone.mp3` | the payphone at Calder station | [Telephone Ring (old German W48)](https://freesound.org/people/meisterleise/sounds/332073/) by meisterleise |
| `sfx/static.mp3` | radio static | [Short Wave Radio Noise 1](https://freesound.org/people/zmobie/sounds/257880/) by zmobie |
| `sfx/gravel.mp3` | footsteps on gravel and wet tarmac | [Footsteps on light gravel path stride 2](https://freesound.org/people/Sadiquecat/sounds/688595/) by Sadiquecat |
| `sfx/breath.mp3` | the gasp with June's jumpscare | [Womans breath and shock.wav](https://freesound.org/people/Jorgemaca/sounds/669295/) by Jorgemaca |

## Voices

Every spoken line was generated with [Chatterbox TTS](https://github.com/resemble-ai/chatterbox) (Resemble AI, MIT licence), which copies a voice from a short reference clip. The reference clips are 14-second excerpts of public-domain LibriVox readings:

- Marge: LibriVox *Letters of a Woman Homesteader*, section 03.
- The radio newsreader: LibriVox *Short Story Collection 104*, section 06.
- June (her radio voice and the whispers): LibriVox *Short Story Collection 108*, section 15.
- Ray: LibriVox *Short Story Collection 104*, section 13.
- Kettle (the other driver on the CB, Night 2): LibriVox *Short Story Collection 104*, section 19.
- June in the cab and on the phone (Nights 3 and 5): the same reading as her radio voice.

Each line was then given its channel with ffmpeg: a dispatch handset for Marge, AM radio for the news, a thin warbling signal for June, and a dry, close room for Ray in the cab. Ray's lines are read in four moods (shocked, panicked, uneasy, tired), and his shouts play louder than his mutters. The whispers are June's lines with the pitch taken out (the spectral envelope kept, the phase randomised). Chatterbox adds an inaudible Perth watermark to everything it makes.

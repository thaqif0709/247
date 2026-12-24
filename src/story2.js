// Nights 2 to 5: what is said, and when. (Night 1 is in story.js.) Each beat fires once, when
// its `when` first holds; see runBeats in main.js. The things a beat can make happen (a figure
// on the verge, a call, a loop in the road) are methods on the game state, set up in nightly.js.

// ---- Ray ----
export const RAY2 = {
  // Night 2
  n2intro: "Just read me what you've got, Marge.",
  n2box: "...Yeah. I see it.",
  kettle1: "Kettle? ...Kettle, say again.",
  redWipers: "...It's rain. It's just rain.",
  motelSix: "Four, five, six... There's no seven.",
  motelDoor: "...That one wasn't open.",
  motelLights: "Who's doing that? ...Hey!",
  ashbyAgain: "Candles. ...Somebody's been here.",
  ashbySigned: "It's not even two yet.",
  ashbyClose: "Get back! ...Get back!",
  n2time: "I know what time it is.",
  flatsTold: "They tell you.",
  liftWrong: "...This isn't four.",
  liftDark: "Come on. Come on, close!",
  flatsDoor: "...That was shut. That door was shut.",
  liftMirror: "Don't turn around. ...Don't turn around.",
  flatsNobody: "Nobody. I left it at the door.",
  kettleDead: "...I just talked to him.",
  n2manifest: "That's not my writing.",
  // Night 3
  n3intro: "Wasn't planning to.",
  hitch1: "Girl on the verge. Thumbing a ride, in this.",
  hitch2: "That's her. ...That's the same girl. How'd she get ahead of me?",
  hitch3: "Oh, God. She's hurt. She's hurt bad.",
  hitch4: "No, no, no...!",
  hitchGone: "...There's nobody. There's nobody there.",
  hitchIn: "...Okay. Okay, get in. You're soaked through.",
  hitchSeat: "...Miss? ...Miss?",
  hitchLight: "...No. Not anymore.",
  chapelBell: "...Nobody's ringing that.",
  chapelMove: "She moved. ...She moved.",
  laundryOn: "...I didn't touch that.",
  laundryDark: "Hey! ...Who's there?",
  laundryGlass: "Jesus Christ!",
  callAfter: "...Nothing, Marge. You weren't saying anything.",
  n3manifest: "...I should have stopped.",
  // Night 4
  n4intro: "One-thirteen. Got it.",
  loop1: "One-thirteen. ...Should be right here.",
  loop2: "I know I passed it.",
  loop3: "That's the same tree. That's the same damn tree.",
  ownLorry: "That's my rig. ...That's my plate.",
  ownHorn: "Who's in there?! ...Who's in there?",
  paper: "...'If the driver had stopped.'",
  boxes: "They're all the same. Every one of them.",
  logbook: "Two forty-three. Two forty-seven. ...Where's the rest?",
  flashWake: "...I didn't stop. ...Oh, God. I didn't stop.",
  // Night 5
  n5intro: "...From me.",
  n5quiet: "No Marge tonight. ...No anybody.",
  n5june: "...You're still here.",
  n5sign: "Harrow Lane.",
  n5page: "I wrote it all down. ...I never sent it.",
  n5sorry: "I'm sorry. ...I'm so sorry, June.",
  n5past: "I can't. ...I can't.",
  n5bridge: "No...",
  n5light: "...It's getting light.",
};

const km = (g, a, b = a + 0.3) => g.km >= a && g.km < b && !g.auto;

// ---- Night 2: Wrong Addresses ----
const N2 = [
  {
    id: 'intro', when: (g) => g.time > 3,
    say: [['MARGE', "Evenin', hon. Back on Nine. Three drops again, and I'll be honest with you, tonight's sheet is a mess. Half these addresses don't look right to me."], ['RAY', RAY2.n2intro]],
  },
  {
    id: 'n2-box', when: (g) => g.dist > 330,
    say: [['MARGE', "And somebody's put a fourth box on you again. Label's all scratched out. You leave that one be, y'hear?"], ['RAY', RAY2.n2box]],
    hint: 'C  coffee  ·  R  radio  ·  Space  hold to auto drive',
  },
  {
    // Another driver on the channel. Nobody else hears him.
    id: 'kettle', when: (g) => g.dist > 800 && g.dropsDone === 0 && !g.auto,
    run: (g) => g.staticBurst(),
    say: [['KETTLE', "Ray? ...Ray Cole? That you on the channel?"], ['KETTLE', "You still runnin' Nine? Nobody's run Nine since the bridge."], ['RAY', RAY2.kettle1],
      ['MARGE', "Who're you talkin' to, hon? There's nobody on this channel but you and me."]],
    after: (g) => g.staticBurst(),
  },
  { id: 'n2-figure', when: (g) => g.dist > 1500 && g.dropsDone === 0 && !g.auto, run: (g) => g.vergeFigure() },
  {
    id: 'drop1-near', when: (g) => g.dropsDone === 0 && km(g, 109.88, 110.25),
    say: [['MARGE', "First one's the Route 9 Motel, on your left. Room seven. Just leave it at the door, hon."]],
    hint: 'Night 2 · drop 1 of 3 · Route 9 Motel · on the left',
  },
  {
    // A microsleep, and when his eyes open the wipers are pushing something red.
    id: 'red-wipers', when: (g) => g.dropsDone === 1 && km(g, 110.8, 111.0),
    run: (g) => g.redWipers(),
  },
  {
    id: 'drop2-near', when: (g) => g.dropsDone === 1 && km(g, 111.2, 111.65),
    say: [['MARGE', "Ashby house again, hon. I know, I know. It's on the sheet, so it's on the lorry. Porch, same as last night."]],
    hint: 'Night 2 · drop 2 of 3 · Ashby House · on the left',
  },
  {
    id: 'n2-voice', when: (g) => g.dropsDone === 2 && km(g, 112.3, 112.5),
    run: (g) => { g.staticBurst(); g.clockGlitch(2.5); },
    say: [['???', '...you came back.'], ['???', '...you always come back.']],
    after: (g) => g.staticBurst(),
  },
  { id: 'n2-mirror', when: (g) => g.dropsDone === 2 && km(g, 112.55, 112.7), run: (g) => g.mirrorJune() },
  {
    id: 'drop3-near', when: (g) => g.dropsDone === 2 && km(g, 112.86, 113.25),
    say: [['MARGE', "Last one. Marlow Court, the old flats. Unit four-oh-seven, fourth floor. Lift still works, they tell me."], ['RAY', RAY2.flatsTold]],
    hint: 'Night 2 · drop 3 of 3 · Marlow Court · on the left',
  },
  {
    id: 'home-1', when: (g) => g.dropsDone === 3 && g.km >= 113.75 && !g.auto,
    say: [['MARGE', "Come on home, hon. North yard. You know the way."]],
  },
  {
    id: 'home-2', when: (g) => g.dropsDone === 3 && g.km >= 114.1 && !g.auto,
    say: [['MARGE', "Ray... that name you said. Kettle. I looked him up. Walt Kettle drove Nine for us. Hon, he passed two winters back."], ['RAY', RAY2.kettleDead]],
    hint: 'Halloway Freight, north yard · on the left',
  },
];

// ---- Night 3: The Hitchhiker ----
const N3 = [
  {
    id: 'intro', when: (g) => g.time > 3,
    say: [['MARGE', "Evenin', hon. It's comin' down in sheets out there. Just two drops tonight, then home. And Ray? You don't stop for nobody on that road. Not tonight."], ['RAY', RAY2.n3intro]],
    hint: 'F  wipers  ·  H  high beams',
  },
  { id: 'hitch-1', when: (g) => g.km >= 109.05 && !g.auto, run: (g) => g.hitch(1) },
  {
    id: 'drop1-near', when: (g) => g.dropsDone === 0 && km(g, 110.2, 110.55),
    say: [['MARGE', "First one's St. Anne's chapel, on your left. Parcel's for the vestry door, round the side."]],
    hint: "Night 3 · drop 1 of 2 · St. Anne's Chapel · on the left",
  },
  { id: 'hitch-2', when: (g) => g.dropsDone === 1 && g.km >= 111.15 && !g.auto, run: (g) => g.hitch(2) },
  {
    id: 'drop2-near', when: (g) => g.dropsDone === 1 && km(g, 111.88, 112.25),
    say: [['MARGE', "Laundrette's next, hon. Sunrise Coin Laundry. Open all night, God knows who for. Leave it on the counter."]],
    hint: 'Night 3 · drop 2 of 2 · Sunrise Coin Laundry · on the left',
  },
  { id: 'hitch-3', when: (g) => g.dropsDone === 2 && g.km >= 112.85 && !g.auto, run: (g) => g.hitch(3) },
  { id: 'hitch-4', when: (g) => g.dropsDone === 2 && g.km >= 113.75 && !g.auto, run: (g) => g.hitch(4) },
  { id: 'call-310', when: (g) => g.dropsDone === 2 && g.km >= 114.3 && !g.auto && !g.hitching, run: (g) => g.dispatchCall() },
  {
    id: 'home-2', when: (g) => g.dropsDone === 2 && g.km >= 114.8 && !g.auto,
    hint: 'Halloway Freight, north yard · on the left',
  },
];

// ---- Night 4: The Loop ----
const N4 = [
  {
    id: 'intro', when: (g) => g.time > 3,
    say: [['MARGE', "Evenin', hon. Just the one tonight. The truck stop at kilometre one-thirteen. Easy night."], ['RAY', RAY2.n4intro]],
  },
  {
    id: 'n4-fog', when: (g) => g.dist > 900,
    say: [['MARGE', "Fog's come down thick on Nine. You watch for the markers, hon. Count 'em off."]],
    hint: 'Watch the kilometre posts on the left',
  },
  { id: 'n4-figure', when: (g) => g.km >= 111.3 && !g.auto, run: (g) => g.vergeFigure() },
  { id: 'loop-1', when: (g) => g.km >= 113.02, say: [['RAY', RAY2.loop1]] },
  {
    id: 'loop-2', when: (g) => g.km >= 113.47,
    run: (g) => g.clockGlitch(2),
    say: [['MARGE', "Hon, you passed that marker already."], ['RAY', RAY2.loop2]],
  },
  {
    id: 'loop-3', when: (g) => g.km >= 113.92,
    run: (g) => { g.staticBurst(); g.clockGlitch(3); },
    say: [['RAY', RAY2.loop3], ['MARGE', "Keep drivin', Ray. You always do."]],
  },
  {
    id: 'drop1-near', when: (g) => g.dropsDone === 0 && g.km >= 114.36 && g.km < 114.75,
    say: [['MARGE', "There it is, hon. Truck stop, on your left. Parcel goes to the office hatch."]],
    hint: 'Night 4 · the truck stop · on the left',
  },
];

// ---- Night 5: The Last Delivery ----
const N5 = [
  { id: 'intro', when: (g) => g.time > 4, run: (g) => g.lastParcel() },
  { id: 'n5-quiet', when: (g) => g.dist > 1100, run: (g) => g.ray(g.withJune ? 'n5june' : 'n5quiet') },
  { id: 'n5-sign', when: (g) => g.km >= 111.38 && !g.ending, run: (g) => g.harrowAhead() },
];

export const BEATS2 = { 2: N2, 3: N3, 4: N4, 5: N5 };

// What Marge says as each scan comes in, night by night.
export const DONE2 = {
  2: [
    () => ["Got your scan, hon. ...Room seven? Ray, that motel's only got six rooms.", "Never mind. Ashby house is next, 'bout a kilometre and a half on."],
    () => ["Got your sc... hon, that one's already signed for. J. Harrow. Two forty-seven.", "It ain't even half past one."],
    () => ["Got your scan, hon. ...Four-oh-seven. Says here that buildin's been empty since the spring. Who'd you hand it to?"],
  ],
  3: [
    () => ["Got your scan, hon. One down, one to go."],
    () => ["Got your scan. That's both, hon. Come on in out of it."],
  ],
  4: [
    () => ["Got your scan, hon."],
  ],
  5: [],
};
// Ray's answer to a scan line, if he has one.
export const DONE_RAY = { 2: [null, 'n2time', 'flatsNobody'] };

// The end of each night at the yard: Marge's sign-off, the line that writes itself into the
// manifest (html), and what Ray says to it.
export const SIGN_OFF = {
  2: "That's you done, Ray. Go on home and sleep. Real sleep, y'hear?",
  3: "That's you done, hon. ...You look like you've seen a ghost.",
};

// Lines said by things that happen (nightly.js and the places), by key: g.line(key).
// `voice` marks a line that is not in its speaker's usual voice (for the recordings).
export const LINES = {
  hitchSeen: ['MARGE', "You see somethin', hon? Your speed dipped."],
  hitchKeep: ['MARGE', "...You keep drivin', Ray."],
  hitchRule: ['MARGE', "Ray. Rule two. You don't pick up passengers."],
  hitchHome: ['???', "Just going home. ...Harrow Lane."],
  passLight: ['MARGE', "Ray? Your passenger light's on. You got somebody in that cab with you?"],
  callWhy: ['MARGE', "Why didn't you stop, Ray?", 'june'],
  callStopped: ['MARGE', "You stopped tonight, Ray. ...Why didn't you stop then?", 'june'],
  callSorry: ['MARGE', "Sorry, hon. Bad line. What was I sayin'?"],
  rest: ['MARGE', "Get some rest, hon. One more run."],
  wait: ['MARGE', "I waited for you, Ray. You were so close. ...You can stop now.", 'june'],
  please: ['MARGE', "...Ray. Please.", 'june'],
  notThere: ['JUNE', "Not there. Not tonight. Keep going, Ray."],
  stillHere: ['JUNE', "I'm still here."],
  thanks: ['JUNE', "Thanks for stopping."],
  welcome: ['MARGE', "Evenin', hon. Welcome back."],
};

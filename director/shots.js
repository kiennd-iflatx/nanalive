/**
 * The live view's film director: its shots and its numbers, as data (docs/nana-live/camera-film-research.md §7).
 * Pure: no THREE, no DOM. The rules that use them are ./core.js, the camera maths ./frame.js.
 *
 * A shot is described in screen terms around its subject (Nana, or the guest she talks to), never in world places:
 *   dist    camera distance from the subject's focus point, in person heights (1 = her height, ~1.9 m × her scale; Nana
 *           is a big-headed figure: her head alone is ~0.8 m, so a head-and-shoulders close-up stands ~1.65 heights off)
 *   focusH  the height of the focus point on her body, as a share of her height (0.76 = her eyes, 0.42 = her hands)
 *   pitch   degrees the camera sits above the focus point (0 = eye level, + = looking down)
 *   yaw     camera azimuths to choose from, degrees round her FROM HER FACING (0 = in front of her, 180 = behind her);
 *           a sign is a side: the director keeps the 180° line and the 30° rule by picking among them (both signs tried)
 *   fov     vertical lens in degrees (three.js PerspectiveCamera.fov, zoom 1): long lens for close, wide for establishing
 *   hold    [min, max] seconds on screen. min is a floor (never cut before it, events and place / day changes aside);
 *           a cut point is taken once the shot has held its own target, a seeded pick between min and max
 *   third   where the focus point sits on screen, in normalised device coordinates (-1..1): [x, y]; x is mirrored to
 *           give lead room (space on the side she faces or walks to), y = 1/3 is the upper third line
 *   size    a step on the size ladder (0 establishing … 3 close / insert): two cuts in a row on the same subject change
 *           it by at least one step or by at least 30°, and never by more than two steps (no EST straight to CLOSE)
 *   ahead   (INSERT) the focus point this many metres in front of her: what her hands hold
 *   back, shoulder  (OTS) the camera this far behind the near one and this far to the side of the line, metres
 *   move    'static' | 'pan' (camera still, the aim eases to keep her composed) | 'push' (a slow push-in by `push`
 *           of the distance over the shot) | 'track' (follows her at her pace, `lag` seconds behind)
 */

const DEG = Math.PI / 180;

/** Every shot of the live view, by id. */
export const SHOTS = Object.freeze({
  EST: Object.freeze({ id: 'EST', size: 0, dist: 11, focusH: 0.5, pitch: 24, yaw: [40, 70, 110], fov: 46, hold: [12, 25], third: [0.33, -0.3], move: 'pan',
    use: 'start of a scene, a new place or time of day: the whole yard, Nana small' }),
  WIDE: Object.freeze({ id: 'WIDE', size: 1, dist: 4.6, focusH: 0.5, pitch: 12, yaw: [30, 60, 100, 140], fov: 38, hold: [15, 35], third: [0.33, -0.12], move: 'pan',
    use: 'the master: full body and the room round her' }),
  MED: Object.freeze({ id: 'MED', size: 2, dist: 1.6, focusH: 0.72, pitch: 5, yaw: [35, 50, 70], fov: 31, hold: [10, 25], third: [0.33, 0.33], move: 'push', push: 0.05,
    use: 'waist up, 3/4 from the front: a task (cooking, reading, tending)' }),
  CLOSE: Object.freeze({ id: 'CLOSE', size: 3, dist: 1.65, focusH: 0.76, pitch: 3, yaw: [20, 35, 50], fov: 21, hold: [5, 12], third: [0.28, 0.33], move: 'push', push: 0.03,
    use: 'head and shoulders: a feeling, a line, a reaction' }),
  INSERT: Object.freeze({ id: 'INSERT', size: 3, dist: 1.05, focusH: 0.4, pitch: 45, yaw: [25, 45, 65], fov: 22, hold: [4, 5], third: [0, 0.1], move: 'static', ahead: 0.45,
    use: 'a detail: her hands, the pot, the can, the page (also a cutaway that covers a cut)' }),
  OTS: Object.freeze({ id: 'OTS', size: 2, dist: 1.6, focusH: 0.76, pitch: 4, yaw: [], fov: 27, hold: [4, 7], third: [0.3, 0.3], move: 'static', back: 1.6, shoulder: 1.35,
    use: 'over the shoulder of the one she talks to, alternating (shot / reverse shot), always on one side of the line' }),
  TWO: Object.freeze({ id: 'TWO', size: 2, dist: 2.4, focusH: 0.62, pitch: 4, yaw: [], fov: 30, hold: [6, 12], third: [0, 0.1], move: 'static',
    use: 'the two-shot (visitors): Nana and the one she talks to, both faces three-quarter, on one side of the line' }),
  FOLLOW: Object.freeze({ id: 'FOLLOW', size: 1, dist: 2.9, focusH: 0.55, pitch: 13, yaw: [150, 125], fov: 34, hold: [6, 30], third: [0, -0.1], move: 'track', lag: 0.5,
    use: 'walking from A to B: behind her, 3/4, at her pace' }),
});
export const SHOT_IDS = Object.freeze(Object.keys(SHOTS));

/** What the scene is (from her state): which shots fit it, as weights (0 = never). The idiom of each scene type. */
export const IDIOMS = Object.freeze({
  idle: { EST: 0.5, WIDE: 3, MED: 2, CLOSE: 0.8, INSERT: 0.2, OTS: 0, FOLLOW: 0 },
  task: { EST: 0.35, WIDE: 2, MED: 3, CLOSE: 1, INSERT: 1.8, OTS: 0, FOLLOW: 0 },
  walk: { EST: 0.6, WIDE: 1.6, MED: 0, CLOSE: 0, INSERT: 0, OTS: 0, FOLLOW: 3.5 },
  talk: { EST: 0, WIDE: 0.8, MED: 1.4, CLOSE: 1.1, INSERT: 0.15, OTS: 4.5, TWO: 2, FOLLOW: 0 },
});

/** The brain's mood (director.hint): a bias on the shots, a scale on the holds. */
export const MOODS = Object.freeze({
  calm: { w: { EST: 1.2, WIDE: 1.35, MED: 1.1, CLOSE: 0.7, INSERT: 0.8, OTS: 1, FOLLOW: 1 }, hold: 1.0, fade: 2.4 },
  happy: { w: { EST: 1, WIDE: 1.2, MED: 1, CLOSE: 0.9, INSERT: 1.15, OTS: 1.1, FOLLOW: 1.3 }, hold: 0.85, fade: 1.8 },
  // study-with-me (the brain's study focus): calm desk frames, long holds, no close-ups or busy cuts
  study: { w: { EST: 0.8, WIDE: 1.2, MED: 1.5, CLOSE: 0.3, INSERT: 1.1, OTS: 0.5, FOLLOW: 0.6 }, hold: 1.8, fade: 2.6 },
  emotional: { w: { EST: 0.6, WIDE: 0.75, MED: 1.25, CLOSE: 2.1, INSERT: 0.8, OTS: 1.2, FOLLOW: 0.9 }, hold: 1.1, fade: 2.5 },
});

/** The cut rules' numbers (seconds and metres). */
export const RULES = Object.freeze({
  minGap: 4,            // never two cuts closer than this
  cutDelay: 0.3,        // cut on action: the new shot starts this far into the move that made the cut point
  pointLife: 0.8,       // a cut point stays usable this long (the shot may reach its hold a moment later)
  pastMax: 5,           // no cut point by hold max + this: cut anyway (never while she talks)
  speechGuard: 1.5,     // no cut this long after a line starts
  exitSec: 1,           // the subject out of frame this long: a cut point that may come before the min hold
  hiddenSec: 1.5,       // … and hidden (more than hiddenShare of her) this long, the same
  hiddenShare: 0.6,
  fadeGap: 8,           // a place change this soon after a fade is a cut point, a time-of-day change nothing (no fade after a fade)
  talkHold: [4, 8],     // a talk: the singles and over-the-shoulders hold this (shot / reverse shot at the pace of the lines)
  angleMin: 30,         // the 30° rule (degrees), when the size step does not change
  maxStep: 2,           // the size ladder: at most two steps per cut
  eventWait: 8,         // a surprise waits for a cut point at most this long, then a short shot goes in
  eventEvery: 10,       // at most one event-driven cut per this many seconds (events in between merge)
  shortHold: [4, 5],    // the short shot an event puts in
  fade: [1.5, 2.5],     // place or time-of-day change: dip through dark, this long in all (the cut at the middle)
  black: { out: 1.1, hold: 0.9, in: 1.2 }, // a new day: to black, held, back
  talkM: 3.6,           // a person this near (and talking, or the brain's focus, or facing her) makes a talk scene
  guestM: 5.5,          // the guest of a talk scene; kept while within guestKeepM
  guestKeepM: 7.5,
  arriveM: 12,          // a person this near who was not here for arriveForget s: a guest arriving (a surprise)
  arriveForget: 60,
  lineMinM: 0.35,       // a camera this near the line between the two (either side) is on it: not allowed
  blockMax: 0.25,       // a candidate that hides more of her than this is refused (frame.js blockedShare: one face ray, or two body rays, may be)
  blockMaxNear: 0.2,    // … for the near shots (MED, OTS, CLOSE, INSERT): her face all clear (a body ray may be hidden)
  openSec: 1,           // the dollhouse opens in 0.9 s (building-view.js): a plain cut to a new place waits this long
  fgReach: 10,          // the near-edge test: rays this long (at most half the way to her)
  fgMax: 0.6,           // … a candidate with this much of its near edge filled is refused (less only scores lower)
  retry: 1,             // no clean angle for any shot: keep the shot, look again after this
  camFloor: 0.72,       // the camera never goes lower than this over her feet
  indoorPitch: { EST: 40, WIDE: 26, other: 10 }, // inside (the dollhouse: roof lifted, near walls sunk) the camera looks down at least this much
  openSpan: 55,         // … and stands within this many degrees of the side the house opens to, or inside the room
  roomInset: 0.35,
});

export const deg = d => d * DEG;

/**
 * The video stream's style (owner, PLAN-NANA-LIVE-V2 "Thiết kế máy quay"): a slow, patient film camera. One camera script
 * per kind of job (./scripts.js: opening → wide → medium → hands insert …), cuts on the music's bars, the hands and the
 * work seen during hand work, never her back while she works in place, no head close-ups, no over-the-shoulders.
 * Holds: EST 12–20 s, WIDE 25–50, MED 20–40 (her head and upper body, 3/4 front), INSERT 8–15 (her hands and the work, front side, a little above). Sizes by her share of the picture (minShare); indoors the camera stands in the room or over its sunk near walls.
 * The camera page passes it on ?stream=1 (live.js startDirector({ style: STREAM_STYLE })); labs and tests keep the full grammar.
 */
export const STREAM_STYLE = Object.freeze({
  scripts: true,
  shots: Object.freeze({
    ...SHOTS,
    // `fill`: her size over the picture's height (the camera's distance comes from it: right standing, seated or lying)
    EST: Object.freeze({ ...SHOTS.EST, yaw: [40, 70, 95], hold: [12, 20], fill: 0.16 }),
    WIDE: Object.freeze({ ...SHOTS.WIDE, yaw: [30, 60, 90], hold: [25, 50], fill: 0.42 }),
    // her head and upper body, 3/4 front, her hands at the bottom of the picture (Nana's big head: waist up is most of her)
    MED: Object.freeze({ ...SHOTS.MED, focusH: 0.7, third: [0.3, 0.05], pitch: 8, yaw: [25, 45, 65], hold: [20, 40], fill: 1.35 }),
    // her hands and the work: `frame` metres of picture height round them, the work `work` m ahead of her hands; from the
    // front side, a little above (from above her big head hides her hands)
    // (her hands on the lower third: above them her arms and body, not her legs)
    INSERT: Object.freeze({ ...SHOTS.INSERT, pitch: 30, yaw: [35, 55, 75, 90], fov: 32, hold: [8, 15], frame: 0.85, work: 0.22, third: [0, -0.3] }),
    FOLLOW: Object.freeze({ ...SHOTS.FOLLOW, hold: [6, 30] }),
  }),
  idioms: Object.freeze({
    idle: { EST: 0.3, WIDE: 3, MED: 2, CLOSE: 0, INSERT: 1, OTS: 0, FOLLOW: 0 },
    task: { EST: 0.2, WIDE: 2.5, MED: 3, CLOSE: 0, INSERT: 3, OTS: 0, FOLLOW: 0 },
    walk: { EST: 0.3, WIDE: 2, MED: 0, CLOSE: 0, INSERT: 0, OTS: 0, FOLLOW: 2.5 },
    talk: { EST: 0, WIDE: 1.5, MED: 3, CLOSE: 0, INSERT: 0, OTS: 0, FOLLOW: 0 },
  }),
  rules: Object.freeze({
    hiddenSec: 0.5,   // hidden this long: a hard cut (on the next beat) — never an occluded shot over ~2 s
    lookStep: 0.25,   // the hidden test this often
    backSec: 0.5,     // her back to the lens this long during hand work: a cut on the next bar (≤ 0.5 + one bar < 5 s)
    backDeg: 120,
    exitBarWait: 2.2, // … an empty frame (she walked out of a shot that turns with her): the bar within this
    hardBarWait: 1.2, // a hard cut waits for the bar if it comes within this, else the next beat (hidden: 0.5 + 0.25 + 1.2 < 2 s)
    barBeats: 4,      // 4/4
    robustSteps: [[0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9], [0.6, 0.6], [-0.6, 0.6], [0.6, -0.6], [-0.6, -0.6]], // a candidate must still see her a step or two away …
    robustMax: 0.35,  // … (hidden share at most this)
    liftDeg: 14,      // each side also tried this much higher (over fences and bushes)
    minShare: { EST: 0.08, WIDE: 0.25, MED: 0.45 }, // her height (or length, lying) over the picture's: never less (INSERT: her hands and the work in frame)
    indoorFov: { EST: 50, WIDE: 50, MED: 42, INSERT: 38 }, // the cabin: wider lenses, the camera in the room or over its sunk near walls
    indoorYaw: { EST: [0, 30, 60, 90, 110], WIDE: [0, 25, 50, 75, 100], MED: [0, 20, 40, 60, 80], INSERT: [25, 45, 65, 85] },
    gridSettle: 3.5,  // indoors the sight test counts once the near walls have sunk and the grid was folded again
    handsOutSec: 1.5, // an insert that lost her hands this long: a cut
    estEvery: 240,    // an establishing shot in a job's cycle at most this often …
    estAfterOpen: 60, // … and one that opens a job / place / time of day not within this of the last one
    dissolve: 1.5,    // a calm change (to or from the establishing shot) dissolves this long, starting on the bar
    phaseDissolve: 2, // a new time of day: a dissolve to the establishing shot
  }),
});

/**
 * The stream on the new stage (?stage=v2: the new Nana, 1.46 m with her big head: head 0.72–1.5 m, hands ~0.5 m; her
 * new home): STREAM_STYLE with the medium shot from her hips up (her hands and the work in the picture, never only her
 * face), her hands framed a little wider, the home's camera points per spot preferred (spotCams), and nothing near the
 * lens (a porch post, a fence post, a trunk, a chair back) covering more than coverMax of the picture.
 */
export const STREAM_STYLE_V2 = Object.freeze({
  ...STREAM_STYLE,
  shots: Object.freeze({
    ...STREAM_STYLE.shots,
    // picture from her knees to over her hat: her head, her body, her hands and what they hold (her head is half of her)
    MED: Object.freeze({ ...STREAM_STYLE.shots.MED, focusH: 0.56, third: [0.3, 0], fill: 1.0, push: 0.03, yaw: [20, 35, 50] }),
    WIDE: Object.freeze({ ...STREAM_STYLE.shots.WIDE, fill: 0.4 }),
    // (only the sleep script asks for it: close on her face on the pillow, held like the rest of a sleep)
    CLOSE: Object.freeze({ ...STREAM_STYLE.shots.CLOSE, hold: [16, 28] }),
    FOLLOW: Object.freeze({ ...STREAM_STYLE.shots.FOLLOW, yaw: [125, 110] }),
    // her hands and the work from the side and a little above, her face out of the picture (her chin at most): her big
    // head over her hands hides them from the front-above of the old insert
    // (0.8 m of picture round her hands: a pick, a reach, a scatter keeps both in it)
    // (held 10–18 s: the morning yard test's inserts cut at their 8 s floor pulled the average shot under 15 s)
    INSERT: Object.freeze({ ...STREAM_STYLE.shots.INSERT, frame: 0.8, third: [0, 0.1], pitch: 22, yaw: [50, 70, 90], hold: [10, 18] }),
    // (visitors, docs/VISITORS.md "Camera check") the two-shot and the over-the-shoulder from the visitor to her (a visitor is
    // 0.9 of her size: the lens nearer its shoulder than the game's)
    TWO: Object.freeze({ ...SHOTS.TWO, hold: [8, 14] }),
    OTS: Object.freeze({ ...SHOTS.OTS, fov: 30, back: 1.25, shoulder: 0.75, pitch: 4, hold: [6, 10], third: [0.33, 0.3] }),
  }),
  // a walk: the wide shot panning with her more than the follow from behind (it tracks through the home's things)
  // (and from high up, the establishing shot: it sees her walk over the home's things)
  // (a walk: the steady wide shot with lead room, it holds on when she stops; the follow (a short shot, cut when she
  // stops) rarely, three-quarter behind at most)
  idioms: Object.freeze({ ...STREAM_STYLE.idioms, walk: { EST: 1.2, WIDE: 3, MED: 0, CLOSE: 0, INSERT: 0, OTS: 0, FOLLOW: 0.3 },
    talk: { EST: 0, WIDE: 0.8, MED: 1.5, CLOSE: 0, INSERT: 0, OTS: 1.5, TWO: 3, FOLLOW: 0 } }), // (the two-shot first: the over-the-shoulder is rarer, posts and crops near the lens spoil it more often) // (visitors: she answers one of them)
  rules: Object.freeze({
    ...STREAM_STYLE.rules,
    minShare: { EST: 0.08, WIDE: 0.25, MED: 0.6 },
    medHands: true,     // a medium shot shows both her hands
    headFrameMax: 0.4,  // (seated-acts-view) her head's size over the picture's height at most this when the lens is more than headFrameOff degrees off her face (null = off)
    headFrameOff: 65,
    propOccluder: true, // (fishing-rod-pose) a long thing in her hands (rod, broom) across her head, or a pole nearer than propNear m: that lens is refused
    propNear: 1.6,
    coverMax: 0.15,     // something between the lens and her covers at most this share of the picture …
    coverPick: 0.1,     // … (a new shot at most this: a margin as she moves)
    coverReach: 0.6,    // … (things in the near 60 % of the way: what is near her is the scene, not a cover)
    coverSec: 1,        // … covered longer than this during a shot (a pan swung onto a post): a hard cut
    spotLens: [22, 52], // the lens range a home camera point may use (degrees, vertical)
    spotCamBonus: 1.6,  // a home camera point is preferred by this much (score: over the 30° bonus and the random pick)
    headClear: 0.45,    // the lens at least this far from her (big) head's surface
    bodyClear: 0.45,    // … and from her body's box (bent over the hens, an insert stood in her legs)
    lensClear: true,    // … and not inside a thing (a box, the coop: the cover rays start off the lens)
    lensRoom: 0.3,      // … nor within this of one (camera-solids 20/12: the tree-house's hut, a wall, a roof's eaves)
    lensRoomMove: 0.15, // … (a walk round her, under way: the near plane is 0.15 m)
    seeMin: 0.7,        // the lines from the lens to her head and her hands: at least this share clear
    indoorYaw: { ...STREAM_STYLE.rules.indoorYaw, MED: [0, 20, 35, 50], INSERT: [45, 65, 85] },
    indoorOut: 0.05,    // she is inside: the camera in the house (the establishing shot aside): from outside a cut wall the next wall's end stood across the picture (the night desk test: half the picture a wall)
    // (follow-up 20/12) a hands shot shows her body too: her chest in it, the lens >= minM from her hands and what she holds,
    // that thing <= toolMax of the picture's height and never before her chest / hands (core.js insertBody)
    insertBody: Object.freeze({ minM: 0.9, toolMax: 0.55, chestH: 0.4, edge: 0.92, coverK: 0.8, pitch: 10, plantsAhead: 0.4, lowHands: 0.8 }),
    faceMax: { MED: 60, INSERT: 95 }, // a medium shot sees her face (from further round, her big head is only hair); an insert no further round than her side (the test sheet: her trousers from behind)
    gridSettle: 0,      // (no dollhouse walls sinking on the new stage: the sight test counts at once indoors)
    walkAhead: 12,      // a walk's shot sees her along her path this far ahead (a point a metre) …
    walkLost: 0.2,      // … hidden at no more than this share of the points
    groundClear: 0.35,  // the lens at least this far over the ground under it (a hill's slope)
    faceCone: 65,       // a medium shot sees her face: her face in the picture, and bent over her work the lens within this of where her face looks
    spotCoverReach: 0.85, // a home camera point: nothing covering the picture over most of the way to her (a well post, a bucket mid-picture)
    headHideK: 1.1,     // her head as a ball this much of its half size hides her hands (the hat brim, the hair)
    coverFar: 0.8,      // from afar, the cover counts up to this many metres before her (see core.js coverOf)
    medSideDeg: 95,     // a medium shot that sees her from further round than this (her side, her hair) is cut like her back
    walkInM: 2.5,       // her way passes the lens within this many metres ahead: a cut at once (never the lens in her)
    maxShare: { EST: 0.35, WIDE: 0.65 }, // a wide shot is wide: she fills at most this of the picture's height (no "wide" over her cap)
    massMax: { WIDE: 0.2, EST: 0.2 }, // the house's walls and roofs before her cover at most this share of a wide picture (core.js massOf)
    massGap: 0.6,       // … counted on the way to her up to this many metres before her (the house behind her is the scene)
    orbitSpeed: 20,     // she turns away during a medium / wide shot: the camera walks round her at most this many °/s …
    orbitAcc: 20,       // … eased (°/s gained or lost a second) …
    orbitAt: { MED: [65, 40], WIDE: [80, 45] }, // … starting when it sees her from further round than the first (°), to the second off her face
    orbitBackSec: 9,
    orbitLift: 0.6,     // … a blocked way tried up to this much higher (eased), and the other way round
    behindHeadM: 1.2,   // never the lens within this of her head's surface …
    behindHeadDeg: 110, // … more than this round from her face (the back of her big head: the live sheet 05:06)
    walkBackSec: 4,     // she walks away from the lens longer than this: a cut (a walk away is fine for a moment) …
    walkBackDeg: 135,   // … the lens more than this behind her way
    medHideK: 1.5,      // a new medium shot: her hat's brim counted this wide over her hands (the page's measure saw face-only)
    medLowDeg: 9,       // … and each side also tried this much lower
    lieFeetDeg: 70,     // lying: never the lens within this of her feet's end round her head (her boots big before her face; the bed's foot board across her in a WIDE at 50°)
    lieYaw: [40, 65, 90, 115, 140, 165], // … all round her (her facing is her feet's way), each side
    liePitch: { MED: 30, CLOSE: 34, WIDE: 30 }, // … from higher up onto her face on the pillow
    repeatM: 1.0,       // a shot type again from within this of where it stood last time …
    repeatSec: 300,     // … (within this long) is scored down by repeatK (lying, a sleep of hours: repeatLie, all but never)
    repeatK: 1.2,
    repeatLie: 3,
    // round 7 · the kitchen as one set (live-v2.js SETS): a held master wide from inside the room over all its spots while
    // she moves between them; the spot's own shots (medium, insert) only once she stays at one setSettle s
    setMaster: true,
    setSettle: 6,
    masterMin: 10,      // … the master holds this long at least before the cut to her spot
    masterH: 2.0,       // … its lens this high over her floor (over the table and chairs, never in her way)
    masterBonus: 2,
    masterBackSec: 2,   // … her back on it (at the sink): cut on the bar after this
    masterCoverSec: 3,  // … a chair, the table across her while she walks: the pan follows, cut only after this
    masterHidSec: 1,    // … hidden: cut after this (≤ 2 s with the beat)
    // round 7 · walks planned from her route (start → end): no shot she walks away from before the last walkAwayEnd s
    walkPlan: true,
    walkSpeed: 1.1,     // m/s (the route's time)
    walkAwayEarly: 1,   // s walking away from the lens allowed before the route's last walkAwayEnd s
    walkAwayEnd: 4,
    // the lead wide: ahead of her route's end (along, aside) m, the lens leadH over her feet, panning with her as she comes
    leadAt: [[1.2, 3.2], [2.5, 2.5], [0.5, 4.2], [-1, 4.5], [3.5, 1.5]],
    leadH: 1.7,
    leadMinShare: 0.1,  // (far at the start of a long walk: she grows as she comes)
    leadBonus: 1.2,
    leadClear: 2,       // … her route never nearer the lens than this (passing it she would walk away at its side: behind-head)
    estBackSec: 4,      // her back in the establishing shot (she is small in it): cut after this
    insertPickK: 1.3,   // a new insert: her head (hat brim, hair) counted this wide over her hands (the page saw hid:nana:Head)
    indoorInWide: 0.3,  // an indoor wide stands at least this far inside the walls (the desk WIDE at the cut wall: a third yard)
    nightHighP: 0.4,    // asleep: this share of the night pictures is the high farm view (live-v2.js farmHigh, held 60–90 s)
    overviewEvery: [150, 240], // by day: the whole-farm overview (live-v2.js farmOverview, 20–30 s) every this many seconds, at a natural moment
    // every held shot drifts (core.js holdDrift): deg = the lens turns this many degrees round the picture over the hold, dolly = goes this share of its distance in / out
    holdDrift: { EST: { deg: 8, dolly: 0.08 }, WIDE: { deg: 6, dolly: 0.06 }, MED: { deg: 5, dolly: 0.06 }, CLOSE: { deg: 3, dolly: 0.05 }, INSERT: { deg: 3, dolly: 0.05 } },
    talkHold: [8, 14], // (visitors) a talk's shots hold this long (the game's 4–8 s is too quick for the chill stream)
    talkNeedsFocus: true, // (visitors) a talk scene only while she answers a visitor (the brain's focus) or a visitor speaks (core.js sceneOf)
    otsOntoNana: true,  // … the over-the-shoulder only from the visitor onto her
    otsRule: Object.freeze({ max: 0.25, faceDeg: 65, xMin: 0.12, xMax: 0.6, yMin: -0.15, yMax: 0.6 }), // … the visitor's head and shoulder ≤ a quarter, at one edge; her face clear on a third (frame.js otsCheck)
    otsGrid: Object.freeze({ back: [1.0, 1.3, 1.6, 2.0], shoulder: [1.4, 1.8, 2.2, 2.6], fov: [18, 22, 26] }), // … the lens places tried (m behind / beside the near one, its lens °)
    twoRule: Object.freeze({ faceDeg: 72 }), // … the two-shot: both faces three-quarter (frame.js twoCheck)
    worldHold: [9, 14], // a world beat (the chimney smoke, the washing line): the house / the line framed this long, then back to her
    medHandsSight: true, // … and one hand at least not behind a thing (the desk top from a low lens)    // … while it walks round her, her back is cut only after this long (a blocked way: backSec as before)
  }),
});

# Viewers as visitors in Nana's home (design, for the owner's approval)

Owner's idea (21/12/2026): someone who chats becomes a character who comes into Nana's home, walks around, talks to her
and helps her. Everything below has been discussed with the owner. Defaults are in config and can be changed.

## Decided by the owner
- **The first chat brings them in.** It works the same for YouTube, Twitch, Kick and the :7790 page. Spam bots
  (brain/spam.json) and the channel's own account never come in.
- **At most 10 visitors** (`visitors.max`, config).
- **Stay = last message + X minutes** (`visitors.stayMin`, default 10). When it runs out they wave and walk out of the gate.
- **The look comes from the Zoo player characters** (blocky people). **No spirit beasts.** Each visitor uses the same
  skeleton / IK / pose system as Nana (sit, hands on ropes, carry props).
- **Reuse from Zoo:** holding hands, piggyback, greetings and emotes (client/src/game/duo.js, the emote set), the
  chat bubbles and name tags above heads, crowd rendering (crowd-lod).
- **A visitor helps Nana work or chats with her.** The design is below.
- Language rule: English is the big line; the small line is the viewer's language (existing logic).

## Visitor roles (picked from what they type, no menu)
| Role | When | What they do |
|---|---|---|
| Helper | "help", `!help`, or they arrive while Nana is working | The side part of her job: hold the basket while she picks, scatter grain with her, water the next bed, hold the bucket when she milks, fish beside her |
| Chat | They ask something or tell a story | Sit or stand near Nana (porch steps, bench). She turns to them; the camera shows both |
| Wander | They came in but chat little | Look at the pens, pet the dog or cat, sit on the swing, watch the pond |

Touch and greetings (from Zoo): `!hug`, `!highfive`, `!wave`, `!holdhands` (Nana leads them round the yard),
`!piggyback`. Only one visitor at a time holds hands or rides piggyback; the others queue.

## Where visitors stand: natural spots, not a circle round Nana
- Every place has its list of **visitor spots** (data): porch (steps, rocker, bench, railing), garden (the ends of
  the rows), dining table (the chairs: a tea party), pond (along the jetty), campfire at night (a circle round the
  fire: the only circle).
- A visitor takes a free spot near what Nana is doing. They are never frozen: they look around, sip tea, pet the dog,
  point, yawn at night.
- Only when a visitor chats do they turn towards Nana. When Nana answers someone she walks a few steps towards that
  person; the group is never pulled into a ring round her.

## Talk on screen
- **Visitor:** a short bubble above their head (filtered, cut short, hides after a few seconds). The full text is in
  the platform's chat.
- **Nana:** a short bubble above her head with the name of the person she answers ("@Bin Sure! grab a basket~"), so
  everyone sees who she is talking to. The **subtitle at the bottom stays** (full line, English big plus the small
  line), for phones, the voice and clips.
- Visitor @mentions make them turn to each other. A crowded chat gets grouped answers ("Hi Bin, Mai and Tom!")
  through the existing crowded-room logic.

## Camera with visitors
- Two-shots when Nana talks to a visitor. Visitors never block her.
- New: an **over-the-shoulder shot from a visitor towards Nana**, as if the viewer stands in the yard talking to her.
  It is also good for clips.

### Camera check (owner 21/12: "check kỹ xem đã đẹp hay phù hợp chưa")
These shots are new and must be proven beautiful before they go live:
- Film rules:
  - the 180° line between Nana and the visitor (no jumping across it);
  - headroom and look room;
  - the eye line at the speaker's eye height;
  - a two-shot framing both faces in three-quarter view, never a back.
- **Over-the-shoulder with blocky big heads:** the visitor's head and shoulder may take **at most about a quarter of
  the frame**, at one edge. Nana's face is clear and on a third line. If the visitor's head would cover her, pick
  another angle or fall back to the two-shot.
- Reuse the camera-solids, near-shot and walking checks already in director/ (no lens inside solids, line of sight
  ≥ 70%).
- **Proof before the live:**
  - a node test over many places × visitor positions;
  - a contact sheet of real frames from the dev stack (porch, garden, table, jetty, campfire at night, 1 / 3 / 10
    visitors). The main session reviews it, then the **owner approves it**, before wave 1 goes live.

## Group moments
- Nana dances, so the whole yard dances. A group photo in front of the house. At night, story time round the campfire.
- More than 10: newcomers wait at the gate ("full house, wait at the gate a bit!") and come in when someone leaves.
- At night visitors tiptoe and talk softly. If Nana sleeps, the cat greets them.

## Not in the first wave (owner: drop "vote by standing on side A or B")
- Wave 2: titles next to names ("Head Hen Helper", "Night Owl"); names on garden things they helped make ("Bin planted
  this flower", persisted); visitors help in incidents (chasing hens, mopping milk); `!hat` from the wardrobe; diary
  and records ("most visitors in one night"); campfire story time.
- Later: Zoo game players visiting for real; Twitch channel points; follow events bringing a visitor in with confetti.

## Waves
0. **A separate test stack (dev), before anything else.** A second brain, page and stream on demand: a test page on
   port **:7795**, HLS path `nana-dev`, **no platform pushes and no platform chat**, its own memory. It is turned on
   only while testing, because it renders a second screen (the GPU is at ~43% now; the dev stack may run at 1080p).
   The dev page has a "spawn fake visitors" control (1 / 5 / 10). Flow: a worker finishes, the dev stack goes on,
   the owner and the main session test, then one deploy to the live.
1. **Visitors, first wave:**
   - arrival at the gate and leaving by stay time;
   - Zoo look with a fixed look per viewer (from their id; a returning viewer is recognised);
   - name tag with the platform mark;
   - bubbles;
   - walking with the obstacle and mover rules;
   - the three roles;
   - visitor spots;
   - greetings, emotes, hug, high five, holding hands, piggyback;
   - Nana's bubble with @name;
   - camera two-shot and over-the-shoulder;
   - the dance-along;
   - Nana's feeling stickers;
   - the brain knows the visitors (prompt plus planning) and talks to them by name;
   - footsteps and the gate bell;
   - 30 fps with 10 visitors.
2. Wave 2 list above.

## Open (defaults used unless the owner says otherwise)
- X = 10 minutes.
- The roles and commands as above.

## Crowd measured on TEST (21/12, 1080p, rain, the live running beside it; every visitor drawn every frame = the worst case)
| Visitors | fps of the page | draw calls | GPU |
|---|---|---|---|
| 0 | 53 | 481 | 62 % |
| 10 | 55 | 858 | 56 % |
| 50 | 45 | 2563 | 54 % |
| 100 | 36 | 4814 | 54 % |
| 200 | 20 | 9278 | 42 % |
| 300 | 13 | 13727 | 43 % |

- The limit is one CPU thread (about 45 draw calls a visitor, plus their walking), not the GPU: more than ~100 needs merged / instanced bodies and a lower update rate far away.
- (Before the areas work) the gate jammed: 100 at once, about 20 at a place after 90 s; 300 at once, 288 still at the gate after a minute. Only 38 places existed. See "Areas" below.
- TEST: `visitors.max` 100 (config.dev.json). The live config stays 10 (and off).

### The crowd in one draw (21/12)
All visitors are drawn in one batched call plus one in the shadow pass (`app/src/crowd-batch.js`, after the Zoo's `crowd-instanced.js`): each box
of a body is an instance, its bones go up in a float texture, the material is the same: frozen before / after pictures (noon, night) show the same people; what differs is the leaves, the animals and Nana's own place.
`app/src/visitors-crowd.js` poses each one as often as the picture needs (150 px tall and up: every frame; smaller: 15 / 10 times a second, the
frames between mixed by the shader; out of the picture 7.5), and finds who is near whom with a grid. Its walk is still worked out
in steps of at most 0.04 s (`nana.js` `stepWalkSparse`), at the speed its feet carry it at 30 fps; a walk that gets no nearer its goal for 4 s
stops steering round the others for 3 s (`squeezeStep`). The page's cap `VIS.max` is 300.

Measured in a lab (1080p, rain, the live beside it, everyone put in a block in the open yard before one fixed lens, all in the picture):

| Visitors | fps before → after | draw calls before → after | tick ms before → after | GPU % (whole machine) before → after |
|---|---|---|---|---|
| 0 | 51.5 → 49–56 | 437 → 461 | 0 → 0 | 66 → 58–68 |
| 10 | 45–54 → 51–54 | 937 → 613 | 0.75 → 0.25 | 64 → 58–64 |
| 100 | 20 → 44–51 | 5046 → 687 | 4.5 → 1.0–1.4 | 64 → 64–67 |
| 300 | 8 → 33–38 | 13761 → 701 | 11.6 → 3.3–4.2 | 62 → 60–64 |

(After: two runs. The page's calls go up and down by ~150 by themselves with the rain, the decor and Nana's place; the visitors' own share is 2.)

## Areas: where a crowd stands (owner 21/12: "the home is wide with many areas: the playground, the pens, the tree house... spread them out when there are many")
- **Places:** 236 in 29 areas (`stage/data/visitor-spots.json`, generated from the real layout by `scripts/gen-visitor-spots.mjs`, base = the hand-placed
  places in `scripts/visitor-spots-base.json`): porch 10, porchlawn 7, table 4, garden 8 (+ garden_out 6), front yard 12, backyard 10, east lawn 13, shed 3,
  orchard 13, meadow 10, windmill 5, coop 8, pigs 7, hutch 4, well 5, beehive 4, vegetable rows 5, wheat + scarecrow 10, maize 3, sunflowers 3, stream banks 16,
  bridge ends 2, jetty 6, pond bank 13, playground (swing, seesaw, carousel, bench) 20, tree house 8, gate front yard 13, campfire 8 (night).
  Spots outside a fence look in; groups (`grp`, 2-4 people) face each other; benches are seats; the rocker and the table's chairs are Nana's own and are the last choice.
  Kept free (`keepClear`): path middles, the bridge, the gate, the door, the fire; `pens` = fenced interiors. The old `yard_*` ids moved to the area they belong to, off her spots.
- **Spread by number** (`app/src/visitor-places.js`): an area opens while the capacity of the areas nearer Nana is below `n * 1.4`; of the open ones the least full gets the
  next visitor (a group already begun first). 10 visitors: porch, table, front yard; 100: 18+ areas, 70 % full each. Chat/helpers near her: at most 6 / 3 (`CROWD.chatMax/helperMax`),
  the others listen from their own place and take their turn.
- **More than places:** the rest stroll between areas (`stroll points`: a 1.7 m grid over the reachable yard, clear of paths, pens, gate, bridge, her spots and every place; the least crowded of 8 random).
- **The gate:** visitors wait in a loose queue (3 lanes straight in front of the gate for the first 9, the rest stand beyond the walk grid), one is let in every 0.3 s while fewer than 20 are on the way through; nobody
  is let in while someone is leaving near the gate; each goes straight to a place of its own area; leavers walk straight out on a lane and are gone as they step outside. A visitor who has not got on for 10 s drops that place for 90 s.
- **Nana wins:** every 0.25 s whoever holds a place she walks to / stands at (or stands on her goal) gets up and goes to another (`claimStep`); nobody is offered such a place.
- **Measured (simulated time, real layout; `app/test/visitors-crowd-*.test.js`, picture: `node scripts/visitors-plan.mjs`):**
  | N at once | all through the gate | with a place / strolling | stuck > 20 s | inside anybody / solid |
  |---|---|---|---|---|
  | 10 | 4 s | 10 / 0 | 0 | 0 / 0 |
  | 100 | 81 s (limit 125) | 100 / 0 at 3 min (21 still walking in) | 0 (max 11 s) | 0 / 0 |
  | 300 | 319 s (limit 345) | 228 / 71 at 6 min 40 s | 0 (max 11 s) | 0 / 0 |
- The 300 test takes ~50 s wall (the other O(n^2) parts: movers and separation).

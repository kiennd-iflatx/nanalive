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
- The gate jams: 100 at once, about 20 at a place after 90 s; 300 at once, 288 still at the gate after a minute. Only 38 places exist.
- TEST: `visitors.max` 100 (config.dev.json). The live config stays 10 (and off).

### The crowd in one draw (21/12)
All visitors are drawn in one batched call plus one in the shadow pass (`app/src/crowd-batch.js`, after the Zoo's `crowd-instanced.js`): each box
of a body is an instance, its bones go up in a float texture, the material is the same: frozen before / after pictures (noon, night) show the same people; what differs is the leaves, the animals and Nana's own place.
`app/src/visitors-crowd.js` poses each one as often as the picture needs (150 px tall and up: every frame; smaller: 15 / 10 times a second, the
frames between mixed by the shader; out of the picture 7.5), and finds who is near whom with a grid. The page's cap `VIS.max` is 300.

Measured in a lab (1080p, rain, the live beside it, everyone put in a block in the open yard before one fixed lens, all in the picture):

| Visitors | fps before → after | draw calls before → after | tick ms before → after | GPU % (whole machine) before → after |
|---|---|---|---|---|
| 0 | 51.5 → 49–56 | 437 → 461 | 0 → 0 | 66 → 58–68 |
| 10 | 45–54 → 51–54 | 937 → 613 | 0.75 → 0.25 | 64 → 58–64 |
| 100 | 20 → 44–51 | 5046 → 687 | 4.5 → 1.0–1.4 | 64 → 64–67 |
| 300 | 8 → 33–38 | 13761 → 701 | 11.6 → 3.3–4.2 | 62 → 60–64 |

(After: two runs. The page's calls go up and down by ~150 by themselves with the rain, the decor and Nana's place; the visitors' own share is 2.)

# Film handbook (read THIS, do not search the code)
Everything a worker needs to film a scene. Nothing else has to be read. A scene is data; the kit (`scripts/film/`) does distance of the lens, walking, captions, sound, and says in words what is wrong with a picture.

## Make a scene
```
node scripts/film/shoot.mjs scene.mjs look  --n 1      # 2 small pictures a shot in one sheet + "LOOK AT: …" (about 15 s)
node scripts/film/shoot.mjs scene.mjs look --shots 3,4  # only these
node scripts/film/shoot.mjs scene.mjs video --n 1      # mp4 1920x1080 with sound (about 3.5 s a second of film); run it in the background when over 25 s of film
   --tall: 1080x1920 (Shorts)   --n 0..9: your lane, one Chrome a lane   --out dir
```
Order of work: write all shots -> `look` -> fix the words of LOOK AT first, then what the sheet shows -> `look --shots` of what changed -> `video` once. Look at sheets only, never at single frames, unless a face must be judged.

## The scene file
```js
import { props } from './cast.mjs';
export default { id: 'p1', hour: 9.5, weather: 'clear' /* rain, snow */, props,
  music: [{ file: 'busy-little-hands-a', shot: 0, to: 4, from: 0, gain: .35, stop: .4 }],   // from shot 0 to the end of shot 4; stop: the record is braked at its end (s)
  start: { nana: { at: [2.6, 7], h: 0, face: 'smile' }, dog: { at: [3.6, 7.2], face: 'happy', wag: 1 } },
  shots: [ { d: 2.4, cam: { on: ['nana','dog'], size: 'full' }, do: { nana: { go: [4.6, 8] }, dog: [{ to: 'nana' }, { t: 1.2, face: 'puzzled', jump: .3 }] }, say: 'good boy?', sfx: [[.2, 'pop', .4]], puff: [[.5, 'dog', 14]] } ] };
```
**Actors keep their state from shot to shot.** Who is not in `start`/`do` is not there; `off: true` sends one away.

### do: { actor: change | [changes with t] } (t: seconds into the shot)
| key | meaning |
|---|---|
| `at: [x, z]` or `[x, z, y]` | stands there at once (cuts allow it). `h`: where it looks, degrees: **0 = to the lens (south), 90 = right of the picture, -90 = left, 180 = to the house** |
| `go: [x, z]`, `run: true`, `v`, `sec`, `h` | walks there (faces the way it goes by itself, legs step at the ground's speed); `h`: how it stands at the end; `back: true` backwards on purpose; `slide: true` a slide on purpose (no warning) |
| `to: 'dog'` / `[x,z]` / `'lens'` | turns to it. `look: 'lens' / 'nana' / [x,z,y] / null` : eyes and head only (dog, cat) |
| `face`, `pose`, `clip`, `bones` | see the lists |
| `add: { hz: .4 }` | dog, cat: on top of the pose: `hx` head down(+)/up(-), `hy` turn, `hz` tilt, `nx` neck, `ez` ears, `lu` lids shut 0..1, `br` brows, `jaw` (total with the face **never over .5**: the jaw falls off), `y`, `pitch`, `roll` |
| `wag`, `jump: .3`, `shake: .4`, `bump: -3`, `tumble: 8`, `spin: 6` | tail; one hop (m); trembles (s); squash; rolls over / turns (rad/s) |
| `on: ['nana', up, side, forward]` | a thing or a pet carried: metres from her feet (in her hands: `['nana', .75, 0, .38]`; on her head: 1.5; a sign beside the sheep: `['sheep', 0, .55, .2]`; a hat on the dog: `['dog', .66]`) |
| `rx ry rz`, `scale`, `y`, `off` | lean, size, height, away; `scale` with `sec`: grows/shrinks smoothly over sec (a beast swelling) |
| nana: `wear: 'chef_hat'`, `hat: false`; cow: `hat: true`, `cow: { lid 0..1, moo 0..1, brow -1..1, tongue 0..1, px, py }`; any yard animal: `headRot: [x,y,z]` degrees | |

### cam: { on, size, … } (kept when a shot has none; the lens stands still unless told)
`on`: an actor, a list, or a spot `[x, z, y, height]`. `size`: face, close, mid, full, wide, far. `yaw`: degrees round it (0 = from the south, the house behind; 40 = from the right; `rel: true`: from where it looks). `pitch` 6 (up to 60 = from above; -5 = from below). `push: .8` in, `1.2` out. `arc: 20` round. `follow: true` with somebody who moves. `shake: .05` (`shakeFade`). `fov` 34. `d` its own distance, `dy`, `dx`.
Who walks across shows a cheek, not a face: `yaw: 40` towards the side they go to, or let them stop and `to: 'lens'`.

### the rest of a shot
`say: 'text'` or `[[t, 'text', { big: true, col, until }]]`: short simple English, 1–5 words. `big`: yellow shout at the top. `sfx: [[t, name, gain .2–.9, speed, pan]]`. `puff: [[t, actor | [x,z,y], how many, { cols, speed, up, size }]]`. `flash: t`. `grade: 'brightness(.65) saturate(.8)'` (on the scene or a shot): the porch by night is far too bright without it. `lamps: [[x, z, y, power .3–.85, reach], ['nana', dx, y, dz, power, reach]]` (scene or shot, at most 3): warm lamps for the yard by night, where faces are else black; over 1 burns white. `js`: a line run every frame (S, q seconds, u 0..1) only for what the kit cannot do.

## Lists
- **dog, cat poses:** stand sit lie sleep flop bow stretch scratch petted eat crouch leap fall splay · dog growl · cat arch lick push side
- **dog, cat faces:** neutral happy astonished sulky sideeye sleepy closed blep squint pant cross dizzy puzzled · cat **judge**
- **nana faces:** neutral smile happy laugh think surprised sad sleepy focus wink talk love angry scared shy hum
- **nana big faces (for close shots and shouts):** **scream** (mouth wide open) shock frozen stare suspect pout cross flat smug sly look_l look_r wince worry sorry tears wow yawn asleep calm bright
- **nana poses (stiff, for stunts):** stand ride scream fly star bed. Own: `bones: { Arm: [x,y,z], ForeArm, UpLeg, Leg, Spine, Head }` degrees, both sides (LeftArm… for one); arm up in front: `[-90,0,0]`, over the head `[-165,0,22]`, wide `[0,0,90]`
- **nana clips (alive, prefer them):** idle walk jog walk_carry sit_chair sit_floor sit_edge kneel squat sleep sleep_side stir cook_toss chop knead sweep water sniff show_off nod shake_head write read knit drink_tea sit_tea sit_rock scold_hips stop_fight look_scope wave clap laugh think stretch yawn look_around dance dance_disco cheer sulk shock cover_face bow point wish hold_front carry_front taste run_cover fish peel serve carry_tray dance_twirl
- **yard:** cow · pig pig2 · sheep sheep2 · duck duck2 · hen1…hen8 · rabbit. Heights m: nana 1.66, cow 1.5, sheep 1.1, pig .85, dog .7, cat .64, hen .6, duck .55. They have no faces (the cow has): they act with `headRot` = [tilt, turn, nod (+ up)], `jump`, `shake`, turning, signs.
- **things:** `props: { bread: { parts: [[colour, x, y, z, w, h, d, rx, ry, rz]…], tall }, s1: { sign: 'GUILTY', w, h } }` (metres, y up from its foot; shared ones: the film's `cast.mjs`)
- **sounds:** achoo bark boing bonk box_roll charge cheer clang clap clatter cluck crunch dizzy dook error giggle grumble grunt gust ha heartbeat heavy_thud honk horn howl kazoo meow mock moo baa oink pop poof quack sad_trombone shutter slap slip smack snore splash squeak success sweep thud tick trumpet tummy twinkle whistle whoosh yuck zoom · old UPPER names still work and are now **real recordings** (ElevenLabs, 22/12; the mixer cuts/loops them to the old length): BOOM DUN INHALE WIND FALL CRICKET SCRATCH THUNDER RUMBLE RAIN8 PURR3 TORNADO3 GALLOP1.5 PFFT SCREAM SCREECH TICK2 (files `boom dun inhale wind fall cricket scratch thunder rumble rain purr tornado gallop pfft scream screech tick2`; a missing file falls back to the old buzzy code synth with a WARNING: make it with `sfx-make.mjs`). Prefer the ElevenLabs sounds below and the game's `_a/_b/_c` takes.
- **sounds made for the films (22/12, ElevenLabs, `scripts/film/sfx-make.mjs`):** pug_bark_happy pug_bark_angry pug_snort pug_whine pug_growl pug_pant pug_yawn dog_sneeze cat_meow_annoyed cat_meow_cute cat_hiss cat_trill cat_yowl cat_mrrp cow_moo_surprised cow_moo_lazy hen_panic rooster_crow duck_quack_angry duck_quack_many pig_oink_happy sheep_baa_funny slide_up slide_down tiptoe scramble zip_off idea_ding blink rimshot gulp chomp burp toot kiss squeak_toy ball_bounce spring_boing bonk_head stretch wobble dizzy_birds tada_small sad_violin suspense_sting dragon_roar_baby fire_puff egg_wobble magic_sparkle crowd_aww
- **more sounds (from the game, CC0), each in 3 takes `_a _b _c` (use different takes so a repeat does not sound the same):** bonk box_pop box_stamp cheer chest click coin coin_burst coin_tick egg_crack egg_hatch error fanfare firework heavy_thud hit_burn hit_freeze hit_shock hit_toss kart_thunder kart_zap poof pop shutter skill_hoa_cast skill_hoa_impact (fire) skill_kim_* skill_tho_* skill_thuy_impact slip splash success thud tick whoosh
- **music (`-a` or `-b`):** funny busy-little-hands teapot-polka rooster-jig market-day-musette kitchen-waltz whistle-and-ukulele · sly accordion-lane · warm porch-swing-piano barn-lullaby bread-in-the-oven little-garden-waltz · morning new-day-rising ukulele-breakfast · night quiet-moon-waltz

## Walking (22/12: nobody glides, nobody moonwalks)
- Whoever moves **faces the way it goes** by itself (turns in ≤ .3 s), unless `back: true`. `h` in the `go` = how it stands at the end; an `h`/`to` given after a walk wins at once.
- Nana's step speed **follows her real ground speed** (stride matched): `walk_slow` under .3 m/s, `walk` up to 1.25 m/s, `jog` above (good up to 3 m/s); carrying (`clip: 'carry_front'`, `hold_front`…) she walks with `walk_carry` (up to .95 m/s, faster: jog). `back: true`: the steps run backwards. Defaults: Nana .9 m/s, `run` 2.6; beasts .6, `run` 1.4; the others .95, `run` 3.4. Pets' and yard animals' legs beat with the speed too.
- LOOK AT tells: **glides** (feet step slower/faster than the ground goes, > 25 %; or too fast for the gait: give more `sec`) · **walks backwards** (moves against where it faces without `back: true`) · **slides while standing** (moves in a pose / a `bones` / a clip that does not step, > .15 m/s). Nana in a `pose` or `bones` does not walk: give her a `go` without them.
- She **steps only when she really travels** (a `go` of 30 cm or more). A shorter `go` slides her (LOOK AT says so): give a cut (`at`) instead.
- An `h`/`to` without `at` **turns her** (never at once): small turns rotate her in a moment; more than ~50° standing, she steps round (clip `turn`). A cut (`at` with `h`) snaps.
- Hand clips (`hold_front`, any clip with a mask) are laid over a standing body (`idle`), never over a walk left behind (22/12 evening: she walked in place holding the cob).
- `--old-walk` (shoot.mjs): the walking before 22/12, only to compare.

## Baby beasts (linh thú, `docs/LINH-THU.md`)
Kinds: `dragon` (Hoả Long, .79 m) · `thaothiet` (Thao Thiết, .63) · `nienthu` (Niên Thú, .79) · `kylan` (Kỳ Lân, .80) · `cerberus` (.74) · `kraken` (.72) — about the pug's size (.7); the beast ids (`hoa-long`, `ky-lan`…) work too, `dragon2` for a second one. Loaded only when a scene has one.
- Words: `at`, `h`, `go`/`to`/`run`/`back` (they step by themselves), `look`, `face`, `pose`, `add` (the beasts' channels), `still`, `wag`, `spin`, `on`, `off`, `scale` as the others; and
  `play: 'sneeze' | 'puff' | 'jump' | 'tumble' | 'hide' | 'hello'` ('puff': the failed try, a breath in and a sad little puff of smoke from his nose, 3.3 s, its marks `in` (silent) and `pff` `dragon_pff`) (`hold: true` stays in its last moment; `play: null` stops) · `sneeze: true` · `jump: true` (= play 'jump') · `fire: 2.2` (size of the sneeze's breath; 1 = small) · `flame: .7` (a breath of fire out of his mouth now: a hiccup) · `smoke: 1` (a puff of smoke out of his nose now) · `carry: 'prop'` / `carry: null` (a thing of `props` in its arms, pose `carry`).
- Fire and smoke always come out of HIS mouth / nose (fire.js, wherever his head is), soft round see-through smoke; never a `puff` or particles put at a fixed place for a breath. Smoke anywhere else (soot on a head, after a blast): `js: 'S.smoke(x, y, z, [way], size)'` (y up), the same soft puffs.
- **Faces:** neutral happy proud surprised shocked ashamed crying angry sleepy asleep sly inlove (+ tickled ahh choo yawn). **Poses:** stand sit lie sleep crouch leap wave hide peek point clap carry bottom tickle inhale choo stagger oops shy proud sob.
- **The sneeze** (5.6 s; CHOO at 1.5 s, the breath at 1.6): dragon fire · thaothiet a green burp cloud · nienthu a firecracker · kylan sparkles · cerberus a purple flame · kraken ink. Its marks play sounds by themselves, the sound's burst ON the mark (shoot.mjs moves the sound's start back by its burst time): tickle `beast_sniff`, ah `beast_ah`, ahh `beast_ahh`, choo the beast's own (`dragon_choo thaothiet_burp nienthu_pop kylan_sparkle cerberus_sneeze_flame kraken_ink_squirt`); the dragon's fire its own whoosh when it goes out (`fire_roar`, `fire_puff` for a small flame). Make him swell ON the marks: `{ t: .42, scale: 1.12, sec: .3 }` (ah at .42, ah .80, ahh 1.14, choo 1.50, fire 1.60). Other: `said: { choo: 'name' | ['name', gain] | null, ah: null }`, `said: false` = silent.
- **One head on its own** (Cerberus, 22/12): `heads: { hl: {…}, hr: {…}, head: {…} }` (hl = the silly one with the tongue out, on his left = the picture's right when he faces us; hr = the cross one; head = the middle): `y` turn (+ to its left), `x` nod (+ down, - up), `z` tilt, in degrees on top of its own place; `jaw` 0..1, `lids` 0..1 (its own over the shared face), `tongue` 0..1 (a long licking tongue, Cerberus only); `heads: null` gives them back. Springs, never a cut. A head that barks: `jaw: .8` for .25 s. Example: `s2-three-heads.mjs`.
- `up: .4` (m): a beast in the air, its feet free (flung, thrown); a scene's `js` may move it (`st.cerberus.at`, `.h`, `.up`): it steps or flies by itself, no warning.
- **Their other sounds:** dragon_happy_chirp dragon_sad_whimper dragon_roar_baby · thaothiet_gulp thaothiet_happy · nienthu_growl_cute nienthu_happy · kylan_neigh_cute kylan_whinny_sad · cerberus_bark_triple cerberus_whine · kraken_squish kraken_bubble.
- Lens: `on: 'dragon'` frames it as the pug (small sizes); `size: 'mid'` shows the sneeze and its breath, `close` the face. The breath goes where it faces: turn it across the picture (`h` ±70) to see the flame.

## Places [x, z]
Before the porch (the stage of most scenes): x -5…9, z 6…9.5, house behind; grass and flowers are mown there (elsewhere: `mow: [[x0, x1, z0, z1]]` in the scene). Porch floor z 0.3…2 (posts at x 1.15 z 2.1, a rail from x 1.3 to the right: faces behind it are cut; film there from `yaw` 25–40 or near): rocker `[2.4, 1.03]` (sit_rock, sit_tea), little table `[1.5, 1.3]` (top .38 m), bench `[-2.8, 1.1]`. A Christmas tree at `[6.8, 5.5]`. Wood frames about z 12–13: keep the middle of wide shots at z ≤ 8. Pond `[10, 13.8]`, its bank z 12.2. Vegetable beds x -10.6…-8, z 5…10. Scarecrow `[-9.3, 12.4]`. Coop `[11, 8.6]`. Shed `[-12.6, -6.6]`. Swing tree `[-8.6, -11]`. Gate `[0, 16]`. Indoors (lens inside too, `hour: 21` for lamps): dining table `[-3, -3]`, stove `[-4.2, -6.6]`, armchair `[2.6, -2.5]`, bed `[4.7, -6.6]` (top .35), window seat `[3.9, -.5]`.

## What makes it good
1. First picture = something already happening. No greeting.
2. One idea a shot. Joke shots 0.8–2 s, a look at the lens 1–1.5 s, a sad or warm shot may be 3 s.
3. **Before the punch line everything stops:** music off (`stop`), half a second of nothing, then the sound.
4. After a big thing: the cat, looking at the lens.
5. The eye goes to what moves: one thing moves, the others hold (`still: true`).
6. Never two shots running with the same `on` and `size`. Change by at least two sizes, or 30 degrees.
7. Everybody in the picture does something small: a look, a tilt, a blink.
8. It must be understood without sound and without reading.

## Sound judge (rule: every sound used, 22/12 evening: the old sneeze sounded like a fart and nobody had listened)
`/home/kiennd/FLATX_proj/stable-audio-tools/.venv/bin/python3 scripts/film/sound-judge.py name … [file.wav=name …]`: CLAP (local, no download) scores each sound against what it should be and what it could be mistaken for (a fart, a cough, a burp, white noise…); PASS = its own words ≥ .5 and .2 over the best wrong one. **Use only PASS sounds.** Failed 22/12 (do not use): pfft (fart), inhale (sneeze), clatter thud_a box_stamp_a heavy_thud_a skill_hoa_cast_a (fart/cough), pop_a/b/c, clang, giggle, ha, blink, sad_trombone, achoo achoo_small, dragon_happy_chirp (a scream: use `dragon_roar_baby`), tweet. Sketch 2 (Cerberus): puppy_yip (×1.12 the silly head), pug_bark_happy ×1.25 (the middle one), puppy_bark_grumpy ×.8 (the cross one), pug_whine ×1.3 (a puppy whine), lick_slurp, hay_crash, ball_boing, squeak_ball (×1 only: ×1.1 FAILS), stretch, scramble, dizzy_birds, heavy_thud_b; FAILED: cerberus_whine, ball_bounce, squeak_toy, whirl, thud_b, crowd_aww, tick_a/b/c. Passed and made for it: beast_ah beast_ahh dragon_choo dragon_pff dragon_hiccup dragon_sad_whimper fire_roar match_snap corn_pour popcorn_burst crunch gulp; also chomp boom bonk_head boing cat_meow_annoyed pug_snort twinkle fire_puff tiptoe whistle whoosh_a whoosh_b slide_up cricket idea_ding dragon_roar_baby. New sounds: `sfx-make.mjs --takes 3 --to DIR name`, judge the takes, copy the winner.
A sound that must land on a moment: `sfx: [[t, name, gain, speed, pan, 'hit']]` (its burst on t, not its start). `video` writes `<id>-timing.txt`: every beast mark (its time, the pose on screen, the sound's burst, |d| ≤ 0.08 s) and every sound with the shot's `note` (give each shot a `note`: what it shows).

## Sound check (rule: every finished film)
`python3 scripts/film/sound-check.py film.mp4` (or a folder of wavs, about 2 s for the whole sfx folder): peak/true peak, clipped samples, LUFS, harsh (2–8 kHz noise-like), hf, roughness, crest (squashed), DC, silence at the ends. **Nothing may be flagged on a finished film** (exit code 1 when flagged). On the sfx folder a few flags are normal (noisy by nature: splash, hiss, hit_burn…): only new sounds need to be clean. Mixer: band-limited resample (no aliasing), look-ahead soft limiter at −1 dBFS (no tanh, no clipping); `join.sh` then −14 LUFS.

## Known traps
The same actor twice in one `do`: the later one wins, use a list with `t` · `y: null` forgets the height of `at` · `glow: true` on a thing: it shines by itself · hens' `headRot` = [nod (+ down), turn, tilt] · a bib on a pig: `['pig', .1, 0, .62]` · `clip: 'kneel'`: her face is at .65 m · not every tune has an `-a`: a wrong name is told at the start · `on` of a dog or cat: side/forward go by the world's axes; what a carried dog wears must be put on her · a sign has a pole, its middle .42 + h/2 over the foot (`js: 'obj.NAME.g.children[1].visible=false;'` hides it) · porch rail: pitch 18–22, near things 36 · bridge at x -1…1, z > 11: far shots from x ≥ 1.5 · small puffs near the lens: size .07 · she sits and holds somebody: `bones: { UpLeg: [-88,0,6], Leg: [88,0,0], … }`, y 0 · `y` in `at`, `cam.on`, `puff` is counted from 0, not from the floor (porch floor .3) · `look` farther than 60° turns the whole dog, turn him with `to` · `bones` or `pose` switches the `clip` off · her face in size `face`: `pitch: -3, dy: -.2`, else the cap hides it · lying on her belly: `pose: 'stand', rx: 90, h: 180, y: .16` · things carried while walking: `clip: 'carry_front'` · Jaw over .5 falls to the chest · an actor `on` something moves with it, take it `off` or give `at` to free it · Nana's back is dull: show her face or her hands · two in one another is told in LOOK AT, except on purpose · signs hide small animals: put them beside, not before · captions over a face: use `big` only on size mid or wider · kill only your own pids · always mute (the tool does it).

## Vertical (--tall) safe zone: phones cover the picture (owner 22/12, seen on his phone)
On YouTube Shorts and Facebook Reels the app draws the title, channel name, AI/related-video chips and buttons OVER the
video. No official pixel numbers exist (third-party guides disagree: 984x1500, 888x1500, 900x1400 centred; Facebook
guides: keep the bottom 35% and top 14% clear). Our rule for 1080x1920, the strictest of them:
- **Faces, the key action, the punch: between 14% and 62% of the height** (y 270–1190 px), horizontally inside
  x 90–900 px (the right ~180 px hold like/comment/share buttons).
- **Captions: y 270–520 px** (upper band), never below 62%.
- **Bottom 38% (y > 1190):** only ground, floor, background. Nothing the viewer must read or see.
- Frame characters a little higher than looks natural in the editor: on the phone it ends up right.
- Check: in `look --tall` sheets, draw the zone; the kit should warn when a subject's face centre is outside it.

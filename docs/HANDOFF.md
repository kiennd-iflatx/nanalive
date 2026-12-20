# Hand-over (2026-12-20, morning) — for the next session

Read with `README.md` (parts and owners), `docs/PLAN-NANA-LIVE-V2.md` (the approved plan), `docs/NANA-SCRIPT.md` (her day,
the jobs, the viewer rules) and the skill `nana-ops` (run / restart / check). Written from the code on `dev` (f105024 +
agent/docs-hum) and the NOP files; "not checked" means nobody wrote that it was checked.

## What runs (live on the home machine)
- **v2 is live since 20/12 05:05** (nana-ops): the stream films the app's own page `/?stage=v2&stream=1` = the new Nana
  in her new home. No game server: 3600 is off since the app cutover (rollback steps in nana-ops).
- The chain: **app** `app/server.js` 127.0.0.1:7792 (serves `app/dist`, relays the brain on `/resident`, the page on
  `/page`) ← **brain** `brain/src/main.js` (config `game.url` = :7792; music and `/health` on :7788; the owner's page
  :7790) ; **stream** `stream/launch.js` (Xvfb :99 + Chrome on the GPU + ffmpeg NVENC → MediaMTX, HLS :8888/nana).
  Start order: app, brain, stream with `NANA_PAGE=app NANA_STAGE=v2` (launch.js defaults to v1).
- The page (`app/src/main-v2.js`): stage (`stage/`) + director (`director/live-v2.js`, camera per activity, cuts on the
  music's bars) + body (`body-v2.js`: runs the brain's commands, sends the state with the game `hour`, `night`,
  `weather`) + subtitles + world/diary (`world-v2.js`) + the place's sound (`sound-v2.js`, WebAudio, under the music).
- The brain: behaviour trees on (`config.json` `bt.enabled`), 19 jobs named as in the script + multi-day projects
  (`trees/project-*.json`), viewer protocol §5 in `src/bt/layer.js`. AI only at decision points: next job and chatter
  Haiku 5.5, questions and nightly reflection Sonnet 5.5; daily budget `budget.dailyUsd` 5 USD (then mostly code).
  Cost today: `curl -s http://127.0.0.1:7788/health` (`costToday`).
- Owner's page `http://192.168.1.191:7790`: video + chat box; a typed line goes into the brain as a viewer chat.

## How to run, restart, check
Skill `nana-ops` (`.claude/skills/nana-ops/SKILL.md`): ports, exact-pid kills, logs in `logs/`, health, one frame of the
stream, a test instance on :7793 with a mock brain that does not touch the live.

**URL flags of the v2 page** (test instance only, never on the live URL):
| Flag | What |
|---|---|
| `?stage=v2` | the new stage (without it: the old v1 world, `main.js`) |
| `&stream=1` | full 16:9 for the stream, no UI |
| `&hud=1` | debug overlay |
| `&hour=10` | fixed game hour (light, film look, what the brain reads) |
| `&weather=clear\|rain\|snow` | fixed weather |
| `&season=spring\|summer\|autumn\|winter` | fixed season |
| `&sound=0` | no place sound (the music still plays) |

QA over CDP (:9322 on the live, your own on a test): `window.__nana` = `state()`, `cmd(op, args)`, `director`, `body`,
`stage`, `cutlog`, `beat()`, `shape()`, `camq()` (the picture's own measures), `world`, `sound`.

**Brain → page commands** (`brain/src/protocol.js`): `say act goto face activity music body chatEcho`, and two optional
ones the v2 page runs (`world-v2.js`; an older page answers 'unknown op', harmless):
- `world {season?, project?: {id, day, step}, state?: {key: value}}`: season change (`stage.setSeason`), a project's
  step on the set (`applyProjectStep`, e.g. the snowman), stage states (washing line, eggs, smoke…).
- `diary {text}`: the evening diary line on a faint paper page in a bottom corner, 20–30 s (≤ 160 characters).
Try: `__nana.cmd('diary', {text: '…'})`, `__nana.cmd('world', {season: 'winter'})`.

## How the main session and Claude Duet work together
- Claude Duet (remote, GitHub `kiennd-iflatx/nanalive`, no GPU, no stream, no browser) takes pure-code work testable with
  node tests, CPU renders and labs.
- Inbox: the never-merged draft **PR #1** (branch `duet-inbox`). The main session posts `@duet <task>` comments
  (`gh pr comment 1 --repo kiennd-iflatx/nanalive --body "@duet …"`); Duet answers on the PR.
- Duet works from `dev`, pushes `agent/<task>` with a `docs/<TASK>-NOP.md` (what was done, numbers, what is not done),
  and comments `xong agent/<task> …` with the commit. Questions come as `Duet hỏi: …`.
- The main session checks (watches the GPU/stream), merges into `dev`; only the owner merges/pushes `main`.
- Delivered so far through PR #1: stage-night, app-sound, polish-1, brain-requests, brain-requests2, docs-hum.

## Open work and known issues (from the NOPs; each line names its source)
**Never seen on the GPU / heard on the stream** (Duet checks with CPU renders and numbers only): the night (moonlight,
bed lamp glow, fireflies: `home-lab ?sheet=night`), `life_hum` (`character-lab.html?strip=hum`), the place's sound and
the hum next to the real music (APP-SOUND, POLISH-1, BRAIN-REQUESTS2, DOCS-HUM), camera spots after stage-fix 1–3
(`home-lab ?sheet=cams`).

**Stream / run**
- Start clock race: the watchdog restarts the chain, ~30 s of bad start (HANDOFF 19/12; no NOP says it is fixed).
- Since 20/12 the chain runs under pm2 (`nana-app`, `nana-brain`, `nana-stream`; `ecosystem.config.cjs` has NANA_PAGE=app,
  NANA_STAGE=v2; logs `logs/*.log`; restart = `pm2 restart nana-stream`, see nana-ops). Survives crashes; survives reboot only
  after the owner runs `pm2 startup` (needs sudo) once. `pm2 save` already done.
- YouTube: nothing is pushed until the owner sets `NANA_RTMP_URL`; YouTube chat is not read yet (the brain takes chat
  from the :7790 page; protocol already tags `src: 'youtube'`).

**Brain**
- Live AI replies (open questions, chatter) not yet tried with the real model and real YouTube chat; > 6 s late → a
  ready line (BRAIN-REQUESTS).
- Busy chat: speech budget 3 lines / minute; a reply waiting > 20 s is dropped, so many viewers only see a face
  (slow-rhythm rule, BRAIN-REQUESTS).
- Game day = 90 real minutes: a 5–30 minute job is often cut short at the end of its part of the day (BRAIN-V2).
- Some beats still use a stand-in act where the stage has none (e.g. the flour mill = `home_crank`) (BRAIN-CONTENT,
  BRAIN-ACTS; knitting has its own `life_knit` now).
- Code comment `greetBatchSec` in `brain/src/bt/layer.js` still says "grouped 30-60 s"; the rule is in
  NANA-SCRIPT §5.2 (first greeting at once, then grouped 30 s).

**Stage**
- Stopping at a spot still slides a few cm (max 18 cm in 45 walks); no "sit on the bed's edge, then lie" (STAGE-MOTION2).
- First frames of `walk_slow` after standing up: the hip moves 2–4 cm a frame (STAGE-NIGHT).
- No front 3/4 camera at the sink, bookshelf, tool shed (she faces the wall) (STAGE-FIX1/3).
- Animals are simple: cat and dog do not follow her, hens lay eggs only by `setState` (NANA-HOME, STAGE-LIFE).
- Chibi arms: hands may miss props by a few cm; the cap may hide the face in deep bows (NANA-CHARACTER).

**Sound** (`app/src/sound-v2.js`)
- Synthesized ("toy-like"), not recordings. No sound yet for knitting needles, page turns, the rocking chair, her
  speech lines; rain does not change with what she stands under (APP-SOUND).
- Her hum (docs-hum) keeps the track's beat by its name's bpm (`bpmOf`), not by listening; its key is fixed per session
  and does not follow the track's key (DOCS-HUM-NOP).

## Useful paths
- Game repo (only for reference; Nana no longer runs there): /home/kiennd/Xhouse_proj/ZooOnline.
- Tools (not in git): `bin/mediamtx-v1.22.1/`, `bin/ffmpeg-n8.1/…/bin/ffmpeg` (NVENC; the n9.1 build needs driver ≥ 610).
- Music: `music/*.mp3` (not in git) + `music/catalog.md`; bpm per track name in `director/scripts.js` `BPM`.
- Review renders: `docs/review/<task>/` (ogg + pictures). Research: `docs/camera-film-research.md`, `docs/persona-research.md`.

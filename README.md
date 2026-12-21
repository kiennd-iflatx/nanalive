# Nana Live

A 24/7 chill live channel: Nana (a blocky cozy character) lives in her cottage, cooks, gardens, crafts and talks to
viewers. Drawn once on the home machine's GPU and sent out as video (HLS preview now, YouTube later). **Independent of
the game** (Sở Thú Bất Ổn): no game server, no game account; code that was useful in the game was copied here.

State, how to run it and what is open: `docs/HANDOFF.md`. The approved plan: `docs/PLAN-NANA-LIVE-V2.md`. Nana's day,
jobs and viewer rules: `docs/NANA-SCRIPT.md`.

## Parts
| Folder | What | Who |
|---|---|---|
| `stage/` | **The stage**: Nana (rig, clips, faces, held props, walking, IK) and her home (layout data, named spots, camera spots per spot, time of day, weather, seasons, night, animals; the pug and the exotic shorthair are `src/home/pets/`). A library: `createStage(...)`. Labs: `character-lab.html`, `home-lab.html`, `pets-lab.html` | outside dev (brief `docs/NANA-V2-DEV.md`) and Claude Duet; NOPs `docs/STAGE-*-NOP.md`, `NANA-*-NOP.md` |
| `director/` | The film camera: shots, cut rules, framing (`core.js`, `shots.js`, `frame.js`, `scripts.js`: camera per activity, cuts on the music's bars, `bpmOf`), `live-v2.js` for the v2 page, the film look (`film/`) | main session |
| `app/` | The live page the stream films: stage + director + body runtime (`body-v2.js`) + brain link + subtitles + world/diary (`world-v2.js`) + the place's sound (`sound-v2.js`). `main-v2.js` = v2 (`?stage=v2`), `main.js` = the old v1 world. `server.js` = page server 127.0.0.1:7792 and the brain relay | main session; Duet for sound, world, polish |
| `brain/` | Nana's mind: behaviour trees (`src/bt/`, `trees/`, Behavior3 format) playing the acting with no AI, AI only at decision points; viewer protocol, mood, memory, safety, cost meter; the owner's page :7790 | main session; Duet for requests, content, script |
| `stream/` | Xvfb + Chrome (GPU) + ffmpeg NVENC → MediaMTX (HLS :8888) [+ YouTube], watchdog, `nana` control | main session |
| `music/` | Track list (`catalog.md`); the mp3 files are not in git | owner |
| `docs/` | Plans, briefs, `*-NOP.md` delivery notes, review renders (`review/`), reference pictures (`pictures/`) | all |

Old experiments (not used by the live): `old/` (they import the game repo; kept for reference). `gemini/` holds staged
picture work that is never committed. The root `node_modules` symlink to the game repo stays: `stage/` and `director/`
resolve `three` through it.

## Run (home machine)
The skill `nana-ops` (`.claude/skills/nana-ops/SKILL.md`) has the exact commands, ports, logs and health checks.
Order: app (`npm run app`, :7792) → brain (`npm run brain`) → stream (`NANA_PAGE=app NANA_STAGE=v2 npm run stream`).
Owner's page: `http://192.168.1.191:7790` (video + chat box).

Tests: `cd stage && npm test` · `cd app && npm test` · `cd director && node --test test/*.test.js` ·
`npm run brain:test`.

## Rules
- No secrets in git (`.env`, `brain/data/`, `bin/` are ignored). Never read or print `.env` files.
- Each part talks to the others through the documented functions only (see each folder's README / brief).
- Commit messages end with `Code By Kiennd-FLATX`. `main` is the owner's; work goes to `dev` and `agent/*` branches.

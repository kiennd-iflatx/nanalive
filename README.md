# Nana Live

A 24/7 chill live channel: Nana lives in her cottage, cooks, gardens, crafts, talks to viewers. Rendered once on the home
machine's GPU and sent out as video (YouTube later). **Independent of the game** (Sở Thú Bất Ổn): no game server, no game
account; code that was useful in the game was copied here.

## Parts
| Folder | What | Who |
|---|---|---|
| `stage/` | **The stage**: Nana (character, rig, animations, faces, held props) and her home (data layout, named spots, crop stages, time of day). A library: `createStage(...)` | outside dev, brief `docs/NANA-V2-DEV.md` |
| `director/` | The film camera: shots, cut rules, framing (`core.js`, `shots.js`, `frame.js`, pure) and the film look (`film/`) | main |
| `app/` | The live page: stage + director + Nana's body runtime + brain link + subtitles; the page the streamer films | main |
| `brain/` | Nana's mind: behaviour map (behaviour tree), AI at decision points only, mood, memory, safety, cost meter | main |
| `stream/` | Xvfb + Chrome (GPU) + ffmpeg (NVENC) → MediaMTX (HLS preview :8888) [+ YouTube], watchdog, `nana` control | main |
| `music/` | Track list (`catalog.md`); the mp3 files are not in git | — |
| `docs/` | Plans and briefs (`PLAN-NANA-LIVE-V2.md` first) | — |

Old experiments (not used by the live, moved out of the way): `old/pack/`, `old/viewer/`, `old/scripts/` (they import the game repo; kept for reference). The root `node_modules` symlink to the game repo stays: `stage/` and `director/` resolve `three` through it.

## Run (home machine)
- Brain: `npm run brain:install` once, then `npm run brain` (keys in `.env`, never committed).
- Stream: `npm run stream` (needs `bin/` tools, not in git: MediaMTX, ffmpeg with NVENC).
- Owner's test page: `http://<machine>:7790` (video + chat box).

## Rules
- No secrets in git (`.env`, `brain/data/`, `bin/` are ignored).
- Each part talks to the others through the documented functions only (see each folder's README / brief).
- Commit messages end with `Code By Kiennd-FLATX`.

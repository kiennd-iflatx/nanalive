# Hand-over (2026-12-19, ~22:30) — from the ZooOnline session to the nana-live session

## Where things stand
**Working now (v1, inside the game's test server 3600 — to be replaced by v2):**
- Nana lives on the game test server 3600 as a server body (game plug-in `server/src/resident/` in ZooOnline, branch
  `ui-v2-kit`), the camera page is the game client's `client/src/game/live-view/` with `?stream=1` (full 16:9, subtitle,
  plain stream camera style), the brain (this repo `brain/`) connects to 3600 over socket.io `/resident`.
- Stream: Xvfb :99 + headful Chrome (Vulkan → NVIDIA) + ffmpeg n8.1 NVENC 8 Mbit 1080p30 → MediaMTX (HLS :8888/nana).
  Watchdog restarts the chain when ffmpeg repeats frames (an audio/video clock race at start; happens often, costs ~30 s).
- Owner's page: `http://192.168.1.191:7790` (served by the brain): video + chat box; a typed line goes straight into the
  brain as a viewer chat; short requests ("múa đi") cut the current act and play at once.
- Brain: scene layer from the outside dev (intent → planner → runner → attention), Sonnet 5.5, AI plans every 5 min,
  answers within 6 s; cost today ~0.53 USD (check `curl -s http://127.0.0.1:7788/health`).

**What the owner judged (19-12):** the tech pipeline works, but the SHOW is bad: Nana stands still for minutes
("viết nhật ký" 12 min = standing), acting is stiff, camera framed badly (fixed partly: plain wide/medium shots, no bars,
no chat column). He wants a show like ordinary cozy/slow-living channels (Lý Tử Thất style), slow but always acting.

## Decisions (all in docs/PLAN-NANA-LIVE-V2.md)
1. Nana Live **fully separate from the game**; copy code; later remove Nana code from the game.
2. **Look A:** blocky like the game but as pretty as the Gemini pictures (`docs/pictures/`), humanoid rig + animation
   library (Mixamo / Quaternius CC0) so acting is better than the game's hand-coded poses. No performance saving.
3. **Outside dev:** `docs/NANA-V2-DEV.md` — character + main home in `stage/` (one package), API fixed in §4 of the brief.
4. **Camera = main session's job** (rules in the plan: hands and work visible, slow, cuts on music bars, data-driven
   per activity, no long back shots while working).
5. **Brain = a behaviour map** (behaviour tree, Behavior3 JSON + editor): the map plays the acting second by second with no
   AI; AI only at decision nodes (what next, priority, what to say); interrupts by priority
   (safety > chat answer > visitor > request > weather/animals > current job > idle life). Each job = a list of small
   motions interleaved (see the diary example in the plan). Replace the scene layer's templates.
6. Memory: detailed for N days (config, start 1), measure growth; vector DB later (`docs/MEMORY-DEV.md` parked).
7. Products made by Nana stay in her home when sensible (`docs/CRAFT-DEV.md` parked, UI mockups in `docs/pictures/`).
8. Nana may visit the game's Sở Thú later through a small bridge; players visiting her home later (home as data).

## Next steps (in order)
1. Owner pushes this repo (`git push -u origin master:main`), gives the dev access; dev starts `docs/NANA-V2-DEV.md`.
2. Main: build `app/` standalone (no game server): stage (temporarily the current blocky world/character copied from the
   game, or a simple stand-in until `stage/` lands) + body runtime + `director/` + subtitles + brain link in-process or
   local socket + `stream/` pointing at the app page instead of 3600. Keep the owner's page :7790.
3. Main: the new camera per the plan (camera scripts per activity as data, music-bar cuts, occlusion avoidance).
4. Main: brain v2 = behaviour tree (Behavior3), AI at decision nodes only; measure cost/hour.
5. When `stage/` lands: plug it in, review against the Gemini pictures, fix with the dev.
6. Remove Nana code from the game (ZooOnline): `server/src/resident/`, `client/src/game/live-view/`, `?stream=1`, the
   brainDriven/noMove hook, migrations stay; deploy only when the owner says "deploy" (ZooOnline's own CLAUDE.md and its
   deploy rules apply there).

## Known issues (not fixed)
- Stream start clock race (watchdog restarts, ~30 s bad start).
- Night-time scenes are static; builtin template scenes are dull (to be replaced by the behaviour map).
- Nana's acting limited by the game's hand-coded poses (to be replaced by look A + animation library).
- Seats: swing/seesaw only sit, no swinging.
- Logs of the running processes are in the old session's scratchpad (`/tmp/claude-1000/s/701934761775/scratchpad/*.log`);
  on the next restart write them to `logs/` here (skill `nana-ops`).

## Useful paths
- Game repo: /home/kiennd/Xhouse_proj/ZooOnline (main checkout on branch `ui-v2-kit`, build worktree
  `.claude/worktrees/ui-v2-kit`, test server env file `/home/kiennd/Xhouse_proj/grok-work/the-viec/ui-v2/.env3600` — never print).
- Game test account of Nana on 3600: username `nana` (user id 70), `is_resident` set.
- Outside dev's old repo (game client snapshot, earlier briefs): /home/kiennd/Xhouse_proj/battle_POC (zoobattle on GitHub).
- Tools (not in git): `bin/mediamtx-v1.22.1/mediamtx`, `bin/ffmpeg-n8.1/ffmpeg-n8.1-latest-linux64-gpl-8.1/bin/ffmpeg` (NVENC; the
  n9.1 build needs NVIDIA driver ≥ 610, this machine has 595).
- Music: `music/*.mp3` (Suno, free to use per owner) + `music/catalog.md`.
- Research: `docs/camera-film-research.md`, `docs/persona-research.md`.

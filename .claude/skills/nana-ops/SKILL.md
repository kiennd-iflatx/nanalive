---
name: nana-ops
description: Start, stop, restart and check Nana Live's running pieces on the home machine (the app page server 7792, the brain, the stream chain, the owner's page :7790), their ports, logs and health. Use before touching any running process.
---

# Nana Live operations

**The live chain runs under pm2 (since 20/12): `nana-app` (:7792), `nana-brain`, `nana-stream`, config `ecosystem.config.cjs`
(env NANA_PAGE=app, NANA_STAGE=v2, NANA_CHROME_FLAGS=--lang=vi inside). Do NOT start them by hand with nohup; use:**
```bash
export PATH=$HOME/.nvm/versions/node/v22.19.0/bin:$PATH; cd /home/kiennd/Xhouse_proj/nana-live
pm2 list                          # names nana-*, status, restarts
pm2 restart nana-stream           # after a camera/director/stream change (launcher stops Xvfb/Chrome/ffmpeg/MediaMTX itself)
pm2 restart nana-brain            # after a brain change
npm run build --prefix app && pm2 restart nana-app   # after a change in app/src (pm2 runs app/server.js, it does NOT rebuild)
pm2 logs nana-stream --lines 50 --nostream           # files: logs/app.log, logs/brain.log, logs/stream.log (timestamped)
pm2 stop nana-stream / pm2 start nana-stream         # off / on;  pm2 save after changing the set
```
Switch v1/v2: edit `NANA_STAGE` in `ecosystem.config.cjs` (`'v2'` or remove it for v1; remove `NANA_PAGE` only for the old game page),
then `pm2 restart nana-stream --update-env`. Crash survival: pm2 restarts a dead process with backoff; the launcher itself
restarts a dead ffmpeg/Chrome. Reboot survival needs the owner to run `pm2 startup` (sudo) once, then `pm2 save`.
The nohup recipes below are the OLD way (kept to explain the commands); with pm2 running they would start a second copy.

Node: `export PATH=$HOME/.nvm/versions/node/v22.19.0/bin:$PATH`. Logs: write to `/home/kiennd/Xhouse_proj/nana-live/logs/`.
Kill only exact pids found with `ps -eo pid,cmd | awk '/[n]ode brain\/src\/main.js/'` (bracket trick: never matches your own shell).
Never `pkill -f <pattern>` (it has killed the controlling shell before).

## The TEST stack (dev) — only while testing (docs/VISITORS.md wave 0)
A second brain + app + stream that the platforms never see. ONE place for its numbers: `brain/config.dev.json`
(`NANA_PROFILE=dev` merges it over `brain/config.json`); pm2 file `ecosystem.dev.config.cjs`; script `scripts/dev-stack.js`.
```bash
export PATH=$HOME/.nvm/versions/node/v22.19.0/bin:$PATH; cd /home/kiennd/Xhouse_proj/nana-live
npm run dev:up       # builds the CURRENT working tree into app/dist-dev, pm2 start/restart nana-dev-app, nana-dev-brain, nana-dev-stream
npm run dev:status   # pm2 state + dev ports listening
npm run dev:down     # pm2 delete of the three, checks every dev port free and no dev process left (Xvfb :98, Chrome, MediaMTX)
```
Both are idempotent (`dev:up` again = rebuild + restart the dev three). The live three are never started/stopped/restarted by them.
| | live (prod) | test (dev) |
|---|---|---|
| owner page (video + chat) | :7790 LIVE | **the same :7790, switch LIVE \| TEST** (`/?mode=test`: orange TEST banner; the live brain proxies `/dev/feed`, `/dev/chat`, `/dev/donate` → dev brain 127.0.0.1:7795 and `/dev/hls/nana-dev/*` → 127.0.0.1:8988; 503 + greyed "dev stack off" when down). The dev brain's own page :7795 is localhost only |
| brain /health, /music | :7788 | :7797 |
| app page server (dist) | :7792, `app/dist` | :7796, `app/dist-dev` (working tree; `app/dist` untouched) |
| MediaMTX (own process) | API 9997, RTMP 1935, RTSP 8554, HLS 8888, path `nana` (`stream/mediamtx.yml`) | API 10097, RTMP 2035, RTSP 8654, HLS 127.0.0.1:8988, path `nana-dev` (`stream/mediamtx.dev.yml`) |
| render | 2560x1440 30 fps 16000k, Xvfb :99, sink `nana`, CDP 9322 | 1920x1080 30 fps 6000k, Xvfb :98, sink `nanadev`, CDP 9422 |
| data / logs | `brain/data`, `logs/*.log` | `brain/data-dev`, `logs/dev/*.log` |
| platform chat / pushes | YouTube/Twitch/Kick as config + .env | **all off**; the push URLs are dropped under any NANA_PROFILE (brain/src/config.js loadEnvFile, stream/launch.js) |
Why a second MediaMTX (not path `nana-dev` on the live one): the live one only allows publishing `nana`/`nana-web`; adding a path
means a config reload of the live media server. The dev one is a child of nana-dev-stream and dies with it.
The dev brain refuses to start if it would share the live app, a live port, the live data dir or a platform chat (`profileClashes`).
Its AI calls are real money (own budget in `brain/data-dev`; a fresh data dir runs one reflection at start, ~$0.04).
GPU with both up (21/12): GPU ~52–60 % (live alone ~41 %), NVENC ~40–45 %, live still 30.0 fps dup 10.
The switch needs the live brain to run the code of 21/12 (one `pm2 restart nana-brain`, done by the main session).
Never `pm2 save` while the dev stack is up (a reboot would bring it back). Deploy flow: a worker finishes → `npm run dev:up` → test on
:7790 TEST → `npm run dev:down` → deploy the live once (`npm run build --prefix app && pm2 restart nana-app`, `pm2 restart nana-brain` /
`nana-stream` as needed).

## Two folders (since 21/12): LIVE = `main`, TEST = `dev`
- LIVE runs from `/home/kiennd/Xhouse_proj/nana-live-main` (a git worktree on `main`; pm2 `nana-app`, `nana-brain`, `nana-stream`; its own
  `app/dist`, `logs/`, `brain/data` = Nana's real memory). Never edit code there. `.env` there is a link to this folder's.
- This folder is `dev`: work and the TEST stack (`npm run dev:up`). NEVER `pm2 start ecosystem.config.cjs` here: it would start the live on dev
  code with an old memory (`brain/data` here is only the copy of 21/12 13:50).
- Deploy, only after the owner says so and `main` has the code: in nana-live-main `git pull --ff-only`; new songs: copy them (music/ is not all in
  git); `cd app && npx vite build`; `pm2 restart nana-brain nana-app nana-stream` (each only if its part changed); look at the picture, the
  water, `/health` plan. Roll back: `git checkout --detach <old sha>`, build, restart. `pm2 save` only while the dev stack is down.

## Ports (LAN-visible ones are the only ones the owner should know)
| Port | What | Scope |
|---|---|---|
| 7790 | owner's page: video + chat box (brain) | LAN |
| 8888 | HLS preview `/nana/` (MediaMTX) | LAN |
| 7792 | app server: Nana Live's own page (the stream films it) + brain relay /resident | local |
| 3600 | game test server (v1 only, ZooOnline; stopped since the app cutover) | LAN |
| 3500 | zoosaga PROD — never touch | LAN |
| 7788 | brain: /music, /health | local |
| 1935 / 8554 / 9997 | MediaMTX RTMP / RTSP / API | local |
| 9322 | stream Chrome DevTools | local |
| 7795 / 7796 / 7797 / 8988 | TEST stack (only while `dev:up`): dev brain page / app / brain / HLS `nana-dev`; the owner sees it on :7790 TEST | local |

## Health
```bash
curl -s http://127.0.0.1:7788/health            # brain: link, mind, mood, costToday (USD)
awk '/fps|restart/' logs/stream.log | tail -3   # stream: want "dup" steady (~10), fps ~30, speed ~1x
curl -s http://127.0.0.1:9997/v3/paths/list     # MediaMTX paths ready
```
One frame of the stream (to LOOK at it before reporting):
`bin/ffmpeg-n8.1/ffmpeg-n8.1-latest-linux64-gpl-8.1/bin/ffmpeg -loglevel error -y -i http://127.0.0.1:8888/nana/index.m3u8 -frames:v 1 logs/frame.png`

## The chain now: app (7792) <- brain (config game.url) ; stream films the app page
Order: app, brain, stream. `NANA_PAGE=app` makes the stream skip the game login and open `http://127.0.0.1:7792/?stream=1` (old world).
`NANA_STAGE=v2` films the new stage `/?stage=v2&stream=1` (new Nana + new home, `app/src/main-v2.js`): LIVE since 20/12 05:05 (main session switched it: day sheets no worse than v1, new look)
(yard: camera in her body / in a panel, cuts every ~11 s); default stays v1 until v2 passes a live check.
Test instance without touching the live: `cd app && npx vite build --outDir <tmp>/dist`, `NANA_APP_PORT=7793 NANA_APP_DIST=<tmp>/dist node app/server.js`,
a mock brain `NANA_TEST_PORT=0 node brain/src/main.js --mock --data <tmp> --port 7796 --game http://127.0.0.1:7793`, headless Chrome with
`--use-angle=vulkan --enable-features=Vulkan,DefaultANGLEVulkan,VulkanFromANGLE --disable-vulkan-surface` (without the last flag WebGL fails headless).
```bash
cd /home/kiennd/Xhouse_proj/nana-live
P=$(ss -ltnp | awk '/127.0.0.1:7792 /' | grep -o 'pid=[0-9]*' | cut -d= -f2); [ -n "$P" ] && kill $P   # (after a change in app/src: npm run app rebuilds)
(nohup npm run app > logs/app.log 2>&1 &)         # = build app/dist + node app/server.js ; check: curl -s 127.0.0.1:7792/health
# then the brain (below), then the stream with NANA_PAGE=app (below)
```
Test switches on the v2 page (a daytime test at any hour, on the test instance; never on the live URL): `&hour=10` (fixed game hour:
light, film look, the hour/night the brain reads, so the mock brain picks that hour's jobs), `&weather=clear|rain|snow`,
`&season=spring|summer|autumn|winter`. E.g. `http://127.0.0.1:7793/?stage=v2&stream=1&hour=9&weather=clear`.
QA over CDP: `__nana.camq()` = the picture's own measures (lens inside a thing, metres to her box/head, cover share of the
near 60 %, hands seen, face in frame, back angle), `__nana.cutlog`, `__nana.director.director.stats()`.
`?clock=game` is the only clock (the game day); the body state carries `hour`, `night`, `weather` for the brain. Debug: `/?stream=1&hud=1`; `window.__nana.state()` over CDP :9322.

## After EVERY brain deploy (the AI plan broke silently twice: 20/12 10:52 and 20/12 19:37 -> 21/12)
Adding skills / fields to a schema can make the API refuse it (400); Nana then looks normal but the code picks her jobs.
Wait for 1-2 job changes (~5 min), then all three must hold, else roll back:
```bash
grep -E 'plan refused|ERROR' logs/brain.log | tail -3                 # nothing newer than the restart
grep -E '\[bt\] start' logs/brain.log | tail -8                        # some jobs marked (ai)
curl -s http://127.0.0.1:7788/health                                   # ok, link
```

## Restart the brain
```bash
cd /home/kiennd/Xhouse_proj/nana-live
for p in $(ps -eo pid,cmd | awk '/[n]ode brain\/src\/main.js/{print $1}'); do kill $p; done
(nohup npm run brain > logs/brain.log 2>&1 &)
```
Brain tests: `npm run brain:test` (set `NANA_TEST_PORT=0` if the live brain holds :7790).

## Restart the stream chain
```bash
cd /home/kiennd/Xhouse_proj/nana-live
for p in $(ps -eo pid,cmd | awk '/[n]ode stream\/launch.js/{print $1}'); do kill $p; done   # launcher stops Xvfb/Chrome/ffmpeg/MediaMTX
(NANA_PAGE=app NANA_CHROME_FLAGS="--lang=vi" nohup npm run stream > logs/stream.log 2>&1 &)
```
Wait for a log line with `dup` ≤ ~12; if it says "clock race: restarting", wait one more 30 s cycle.
Env knobs: `NANA_STREAM_MODE` (x11 default | whip), `NANA_PAGE=app` (app page, no game login) | `NANA_PAGE_URL`, `NANA_STAGE` (v1 default | v2), `NANA_ANGLE` (vulkan default), `NANA_BITRATE_K`, `NANA_RTMP_URL` (YouTube, owner sets), `NANA_TWITCH_URL` (Twitch, owner sets: second 1080p 6000k NVENC encode read back from MediaMTX; never logged), `NANA_KICK_URL` (Kick, rtmps://…:443/app/<key>, owner sets: same push as Twitch in its own ffmpeg; never logged; Twitch/Kick/both/neither all work).
Kick chat (read only): `brain/config.json` `kick.enabled` + `chatroomId`; `/health` `.kick`; see `docs/KICK-CHAT-NOP.md` (unofficial path, may break).

## Game test server 3600 (v1 only — OFF since the app cutover; rollback: start it, set brain/config.json game.url back to :3600, restart brain, stream without NANA_PAGE)
```bash
cd /home/kiennd/Xhouse_proj/ZooOnline && git -C .claude/worktrees/ui-v2-kit checkout -q --detach ui-v2-kit
cd .claude/worktrees/ui-v2-kit && npm run build > /home/kiennd/Xhouse_proj/nana-live/logs/build.log 2>&1
P=$(ss -ltnp | awk '/:3600 /' | grep -o 'pid=[0-9]*' | cut -d= -f2); kill $P
# NOTE 20/12: grok-work (and its .env3600) was deleted by the owner; 3600 is off. The owner recreates the env file
# when 3600 is needed again — ask him for its path; never read or print it.
(set -a; . <owner's new .env3600 path>; set +a; nohup node server/src/index.js > /home/kiennd/Xhouse_proj/nana-live/logs/3600.log 2>&1 &)
```
Never print the env file. The game repo has its own rules (ZooOnline/CLAUDE.md): read them before editing there.
After restarting 3600 the brain reconnects by itself; restart the stream so its Chrome reloads the camera page.

## YouTube (the main live)
`curl -s http://127.0.0.1:7788/health` → `youtube.push.up` (the picture goes out), `youtube.page.state` on, `youtube.videoId`. A new unlisted session: type `!!live <link>` in the
chat box of :7790 (LIVE). A brain restart does not touch the picture; a `nana-stream` restart cuts YouTube for ~15 s (it ends a live after ~1 min without a picture). Details: docs/YOUTUBE-CHAT-NOP.md.

# Nana stream

The camera page (the game's resident page) is drawn ONCE on this machine and sent out as video.

Default mode (`NANA_STREAM_MODE=x11`): Xvfb (:99, 1920x1080) -> real Google Chrome, kiosk, on the NVIDIA GPU (ANGLE over Vulkan: `gl` / `gl-egl` fall back to software llvmpipe under Xvfb; launch.js refuses to stream a software WebGL) -> ffmpeg x11grab 30 fps -> h264_nvenc (p5, CBR 8 Mbit, keyframe 2 s) + AAC 160k, through `-f tee` to MediaMTX (RTMP, path `nana`: LL-HLS preview, AAC) and path `nana-web` (RTSP, Opus: the :8889 WebRTC page `/nana-web`) and, with `NANA_RTMP_URL`, YouTube. Chrome's sound goes to a PulseAudio null sink `nana` (loaded and unloaded by launch.js) whose monitor ffmpeg records; with no PulseAudio the track is silent. Uses ONLY the NVENC ffmpeg in `bin/ffmpeg-n8.1/` (the system one has no NVENC). Everything (Xvfb, Chrome, ffmpeg) restarts together when one dies or no frames come for a minute; a status line every 30 s (fps, speed, drops, NVENC/GPU %, cpu). Settings: `NANA_BITRATE_K` (8000), `NANA_NVENC_PRESET` (p5), `NANA_DISPLAY_NUM` (99), `NANA_CHROME_FLAGS`.

Old mode (`NANA_STREAM_MODE=whip`): headless Chrome encodes in the page and publishes with WHIP (the text below).

```
game server  <-- camera-login (key, this machine only) --  launch.js
launch.js: MediaMTX  +  Chrome (cookie set through DevTools, page ?live=1&publish=whip:...)  [+ ffmpeg -> YouTube]
Chrome page: canvas.captureStream + the song  --WHIP-->  MediaMTX path `nana`
```

## Run

```
npm run stream              # MediaMTX + camera page, kept alive (restarts Chrome when it dies, after 24 h, or after a minute without video)
pm2 start ecosystem.config.cjs            # nana-brain + nana-stream   (--only nana-stream for the stream)
npm run nana:status         # brain, stream, Nana's body, pm2
npm run nana:off / nana:on  # Nana leaves / returns to her home (the game server's presence switch; the brain keeps running)
npm run nana:stream:on / :off   # pm2 start / stop nana-stream
```

Needs `RESIDENT_BRIDGE_KEY` (env or `.env`, the same one the brain uses) and the game server (`NANA_GAME_URL`, default http://127.0.0.1:3600).
The server end is `server/src/resident/login.js` + `bridge.js` of the game (event `camera-login`, auth `{ key, login: true }`).

## Watching

- Local preview: `http://<this machine>:8889/nana` (MediaMTX's own page), WHEP `http://<host>:8889/nana/whep`, LL-HLS `http://<host>:8888/nana/index.m3u8`.
- YouTube: set `NANA_RTMP_URL=rtmp://a.rtmp.youtube.com/live2/<key>` in the environment of `nana-stream` (never in a file of the repo). ffmpeg reads the path from MediaMTX (RTSP on 127.0.0.1) and sends x264 1080p30 + AAC. `NANA_PUSH=copy` sends the page's own encode unchanged (it starts at 480p for ~30 s). Unset = nothing is pushed. The key is never logged; note it is in ffmpeg's argument list.

## Settings (env)

`NANA_PORT_OFFSET` (move every port, for a test), `NANA_PAGE_URL` (camera page on another address than the server, e.g. a dev client), `NANA_CHROME`, `NANA_ANGLE` (`gl` default; `gl-egl`, `vulkan`), `NANA_KBPS` (5000), `NANA_FPS` (30), `NANA_SIZE` (1920x1080), `NANA_PUBLISH_QUERY` (e.g. `codec=VP8`), `NANA_RECYCLE_H` (24), `NANA_MTX_BIN`, `NANA_FFMPEG`.

MediaMTX: `stream/mediamtx.yml` (publish and API from 127.0.0.1 only; read from anywhere; WebRTC :8889 / UDP :8189, LL-HLS :8888, RTSP 127.0.0.1:8554; RTMP/SRT off). `webrtcAdditionalHosts` holds the LAN address viewers reach this machine by (192.168.1.191): change it when the address changes.

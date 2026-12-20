---
name: giao-viec
description: How to hand a task to a worker subagent (or write a brief for the outside dev) in Nana Live — one complete task card, exact file:line facts, limits, self-check before reporting. Use before every Agent call that codes or fixes, and before writing a dev brief.
---

# Giao việc

The owner is tired of half-done work. A task is handed over ONCE, complete, and the main session checks the result
itself (watch the video / open the lab) before telling him anything.

## Task card (every line)
```
Repo: /home/kiennd/Xhouse_proj/nana-live (own git, branch master; commit explicit paths only, never gemini/ or secrets).
GOAL (owner's words): …
DONE WHEN (observable, measured): e.g. "10 min of video: no motion held > 15 s, no back shot while working, 'múa đi' → dance within 5 s".
FACTS (file:line, measured by the main session): …
SCOPE: touch only …; do NOT touch … (other work in flight: …).
VERIFY: the tests of what you touched (`npm run brain:test`, the folder's node tests), then ONE look at the real output
  (a frame from the stream, a lab screenshot) — small images, max 4.
LIMITS: stop and report when stuck after 2 tries or past ~80 tool calls; kill only your own pids; leave nothing running
  except what the card says must run.
  Lab Chrome ALWAYS with --mute-audio (or a null sink when measuring sound): never play out of the owner's speakers.
STATUS: none in the project. Test pictures, sheets, recordings, temp servers' files go ONLY to the session scratchpad
  (/tmp/claude-1000/...), never to logs/ or any project folder (owner 20/12: "rác"). logs/ holds only the live's
  app.log, brain.log, stream.log, build.log, app-last-music.json.
REPORT (Vietnamese, ≤ 20 lines): sha, numbers, test lines verbatim, "Đã biết nhưng chưa sửa".
Commit message ends with exactly `Code By Kiennd-FLATX`. No push.
```

## Rules
- At most 2 workers; Sonnet for small tasks, the default model for design-heavy work.
- Never start a worker while the owner is listing bugs or discussing a design; never for a NEW design he has not approved.
- After a worker reports: read the diff, run the check yourself, look at the picture, then merge and restart (skill
  `nana-ops`), then report with what is still missing.

## Outside dev briefs
- One task at a time (he works on a branch, delivers `docs/<NAME>-NOP.md`).
- He has no GPU stream, no game server, no keys: the brief must be checkable with labs (Vite pages) and node tests.
- Fix the interface (function names, data shapes) in the brief so integration is mechanical.
- Reference pictures in `docs/pictures/`; say what "done" looks like.

## Checking the picture cheaply (tokens)
- Numbers first: logs the code writes (cut log: shot, on-bar, behind-angle, occluded, act) + a script computing the % —
  look at pictures only where the numbers fail.
- One contact sheet instead of many frames: `ffmpeg -i <hls or recording> -vf "fps=1/60,scale=480:-1,tile=4x3" -frames:v 1 sheet.png`
  (12 frames in one image). Single frames at 480 px for composition; 960 px only to read small detail.
- Let ffmpeg find black / frozen picture (`blackdetect`, `freezedetect`): numbers, no image.
- Test Chrome instances (headless or not) ALWAYS with `--mute-audio`: an unmuted test page plays through the machine's real
  speakers (the live Chrome has its own null sink `nana`). One test run per task, then stop the test instance (exact pids).

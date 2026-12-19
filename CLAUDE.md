# Nana Live — Claude Code context

Read first: `README.md` (parts and owners), `docs/HANDOFF.md` (state at hand-over, what runs, what is next),
`docs/PLAN-NANA-LIVE-V2.md` (the approved plan). Global rules (address the owner as "chủ nhân", self "đệ tử", Vietnamese;
commit messages end with exactly `Code By Kiennd-FLATX`, no AI attribution) come from `~/.claude/CLAUDE.md`.

## What this is
A 24/7 chill live channel: Nana (a blocky cozy character) lives in her cottage, cooks, gardens, crafts, talks to viewers.
Rendered once on this machine's GPU (RTX 4070) and sent out as video (HLS preview now, YouTube later).
**Independent of the game** (Sở Thú Bất Ổn, repo /home/kiennd/Xhouse_proj/ZooOnline): code that is useful is COPIED here.

## How the owner wants to work (hard rules, learned the hard way)
- **Question / discussion → answer only.** A clear request → do it to the end. A NEW design problem → first a short analysis
  (problem, 2–3 options, pros/cons, recommendation, the questions only he can answer), WAIT for his choice, then write/code.
  Work inside an APPROVED design → just continue, do not ask again.
- **Every report:** short Vietnamese; evidence not adjectives; ALWAYS list what is not done / known issues / next step.
  Never hide a stop-gap. Never make him ask "còn gì không nói tao".
- **Basics before fancy.** The basic picture must be right first: Nana visibly alive and acting smoothly, camera that shows
  what she does, slow chill rhythm. No new features while the basics are broken.
- **Slow rhythm ≠ standing still.** Slow = camera and cuts; Nana always busy with small motions (≤ 10–15 s per motion).
- **Camera:** when she works with her hands the camera must see the hands and the work (not always her face); never a long
  shot of her back while she works in place; virtual camera may stand anywhere if the picture is beautiful.
- **Quality over performance here:** this runs only on this GPU; target 1080p 30 fps.
- **One page for the owner:** `http://192.168.1.191:7790` = video + chat box. Do not multiply pages/ports.
- **Clean up** what you start: processes, ports, temp servers. Kill exact pids only (never `pkill -f` patterns that match
  your own shell).
- **Git:** commit when work is done (explicit paths; never commit `gemini/` staged files or anything secret).
  **Claude may push to `dev` and to `agent/*` / `duet-inbox`** (the shared branches: the main session and Claude Duet
  work together on `dev`; a worker's finished task comes on its own `agent/<task>` with a `*-NOP.md`). **`main` is the
  owner's:** only he merges/pushes it. Never force-push. Branch for the outside dev: `agent/nana-v2`.
- **Claude Duet** (Opus, remote, reads/pushes GitHub `kiennd-iflatx/nanalive`, no GPU/stream): tasks as comments
  `@duet …` on the never-merged draft PR #1 (`gh pr comment 1 --repo kiennd-iflatx/nanalive --body "@duet …"`); it answers
  on the PR. Give it pure-code work testable with node tests / sims / labs.
- **Secrets:** never read/print `.env` files (`/home/kiennd/Xhouse_proj/nana-live/.env`, the game's env files). Keys:
  `CLAUDE_API_KEY`, `RESIDENT_BRIDGE_KEY`, later `NANA_RTMP_URL` (YouTube) — the owner writes them.
- **YouTube channel: hands off** (the owner does everything there; Claude nearly got it locked once).
- **Outside dev:** one task at a time; he cannot run our GPU/stream/game server — briefs must be testable with labs and
  node tests on his machine. Brief file in `docs/`, he delivers on a branch with a `*-NOP.md`.
- **Workers (subagents):** at most 2; Sonnet for small tasks; brief with the `giao-viec` skill; never start workers while
  the owner is listing bugs (list them, wait for "làm"). He is tired of workers that deliver half-done work: check every
  result yourself (watch the video) before reporting.
- **Gemini** (images/mockups): only through the owner's Chrome, skill `gemini-art`; always remove the watermark.
- **Tokens/money:** the brain's AI cost is real money; keep AI to decision points; report the cost (`/health` costToday).

## Parts (see README)
`stage/` outside dev (Nana + home) · `director/` film camera (main) · `app/` live page (main) · `brain/` mind (main) ·
`stream/` Xvfb + Chrome + ffmpeg NVENC → MediaMTX (main) · `docs/` plans, briefs, reference pictures.

## Run / restart / check
Skill `nana-ops`.

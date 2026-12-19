# Nana brain

The brain of Nana, the AI resident of the game streamed as a chill live channel. The game tab
is Nana's body; this program is her mind. They talk only through the bridge protocol
(`the-viec/nana/bridge-protocol.md`): the brain is the WebSocket server at
`ws://127.0.0.1:7788/bridge` and serves the mp3 files of `nana-live/music/` at
`http://127.0.0.1:7788/music/<file>`.

## Start

```bash
npm run brain:install          # once: installs @anthropic-ai/sdk and ws into brain/node_modules
npm run brain                  # real mind (Claude) if CLAUDE_API_KEY is found, else the mock mind
npm run brain -- --mock        # mock mind only (offline, no tokens)
npm run brain -- --port 7790   # another port (default from config.json)
npm run brain:fake-tab -- ws://127.0.0.1:7788/bridge "chào Nana"   # a fake tab: hello -> chat -> commands
npm run brain:replay -- brain/replays/sample.jsonl                   # re-run saved events through gate + mock mind
npm run brain:test             # unit + end-to-end tests (node:test)
```

The key: only the environment variable `CLAUDE_API_KEY`. At start the brain reads it from the
file named by `NANA_ENV_FILE`, else from `nana-live/.env` (only that one variable is taken; it is
never printed or logged; `.env` is git-ignored). No key: the mock mind runs.
Health: `http://127.0.0.1:7788/health` (tab connected, mind, mood, cost today).

## How it works (one agent, sleeping between turns)

- **Inbox** (`data/inbox.jsonl`): every tab event is written before it is handled and acked after;
  duplicates within 30 s are dropped; unacked events come back after a restart.
- **Gate** (`src/gate.js`): decides when to wake the mind: chat batch (5 s after the first line,
  at most 10 s, or 10 lines), a visitor (once per 10 min per person), weather change, khỉa events,
  start (hello), one "idle" turn 45 s after a reactive turn ends, then a "what next" tick every 8 min,
  and the nightly reflection when the game hour reaches 23. Otherwise the mind sleeps and the
  placeholder body walks (`{op:'body', on:true}` after 30 s idle).
- **Mind** (`src/mind/`): one call = fixed system part (persona + rules + skills list, cached) +
  memory block (cached) + this turn (situation, mood, matched lore, events, chat as JSON data).
  The model returns only a JSON list of commands (structured output). `mock.js` = fixed lines +
  rules, used offline, over budget, or with `--mock`.
- **Permissions outside the agent** (`src/commands.js`): every command is checked against the
  allowed ops, acts, faces, tracks, lengths; invalid ones are dropped (logged). If nothing valid
  is left for a chat, Nana says the fixed fallback line.
- **Outbox**: act/goto run one at a time (wait for `done` or a timeout); say/face/activity/music go
  at once. Say limits: 3 s gap, 6 per minute, a quiet start (1 unprompted line in the first 20 s).
- **Safety** (`src/safety.js`): crisis words -> a calm fixed reply with a helpline hint, never
  sent to the model, logged in `data/owner-alerts.jsonl`. Rude words are hidden before the model
  sees a line; numbers/emails/links masked; fair queue (2 lines per person per batch, 6 per 10 min);
  every say is checked again (no blocked words, links or HTML).
- **Mood** (`src/mood.js`): energy, joy, social (0..1), nudged by events, decay to a baseline
  (half-life 20 min; energy baseline low at night); mapped to a face and a word for the mind.
- **Music** (`src/music.js`): tracks from `music/catalog.md`; a small rule picks by hour,
  weather and act (night -> Moonlight Sleep, evening -> Mountain Mist, rain -> Rain on the Paper
  Window…); at most one change per 8 min unless the mind asks.
- **Memory** (`src/memory.js`, `data/memory/`): people (harmless facts only), home notes,
  multi-day projects (goal, steps, progress; seed in `persona/seed-projects.json`), wishes.
  Day journal `data/journal/<day>.jsonl`. Nightly reflection (Sonnet) rewrites the blocks and adds
  a day summary; a dated copy of the memory folder goes to `data/backup/<day>/` once a day.
- **Cost** (`src/cost.js`): tokens and estimated USD per call in `data/cost/calls.jsonl`, per
  day/hour in `data/cost/<day>.json`. Over `budget.dailyUsd`: mostly mock, one real call per 15 min
  for chat.
- **Logs**: every mind call (reasons, inputs summary, outputs, dropped, tokens, ms, USD) in
  `data/calls.jsonl`.

## What the owner edits

| What | File |
|---|---|
| Who Nana is, how she talks, examples | `persona/nana.md` |
| Fixed rules (safety, fairness, honesty) | `persona/rules.md` |
| Lore injected by keyword | `persona/lore/*.md` (`keys:` line, `priority:`, `---`, text) |
| Starting project | `persona/seed-projects.json` (used until `data/memory/projects.json` exists) |
| Models, effort, prices, budget, gate timings, limits, acts, faces, spots, crisis words and reply, blocked words | `config.json` |
| Nana's wish book (skills she wants) | read `data/so-uoc.md` |
| Crisis lines seen | read `data/owner-alerts.jsonl` |

New act in the game: add its name to `acts` in `config.json` (or it already passes if it starts
with `home_`). Known spots: `spots` (empty = any spot id the tab has reported).
Prices for `claude-haiku-5-5` cache read/write in `config.json` are estimates (0.1x / 1.25x input).

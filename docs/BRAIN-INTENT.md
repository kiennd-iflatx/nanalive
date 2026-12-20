# "The AI understands, the code checks": a new flow for viewer chat (design, for the owner's approval)

## Why
At 03:20 on 21/12 a viewer wrote "Đồ khác đi" and Nana only promised to change later (and invented "đồ ngủ").
1. Understanding relied on a **phrase dictionary**. A line outside the table falls through, and as the table grows,
   phrases clash.
2. On the chat path the **AI may only write a line**. It cannot choose an action and does not know what Nana has.

## The new flow, per viewer line
1. **Fast paths in code (kept), with no AI call:**
   - spam;
   - safety (bad words, danger, self-harm);
   - poll votes ("A", "b!!", option words);
   - `!commands` (`!hug`, `!leave`…).
2. **The code builds "what Nana has and can do right now"** from ONE action registry:
   - The registry is generated from the data (perform.json wardrobe and dances, jobs/trees, fun picks, visitors
     commands, cook dishes, stories, polls) and lists each action's args and their allowed values.
   - It is **filtered by the moment**: night, so the animals sleep and there is no milking; seated; already wearing X,
     so only other items are offered; raining; who the visitors are.
   - Small: about 1–2k tokens. The fixed part is **prompt-cached**, so after the first call it costs about 1/10.
3. **One AI call** (quiet room: Sonnet; crowded room: Haiku). It gets the filtered registry, the moment, the viewer's
   thread and the line. It returns, through tool use / a JSON schema:
   `{ intent, args, say, lang, to, later? }`
   - `intent: "chat"` means a reply only.
   - `later` means "after this job", and then the code queues it. No empty promises.
   - Typos, no accents, slang and mixed languages are the AI's job.
4. **The code checks** that the intent exists, the args are allowed values, and the action is possible now (checked
   again at the moment of acting).
   - Valid: do it, plus say the line.
   - Invalid: fix it to the nearest valid choice (e.g. another hat), or drop the action and keep only the line.
   - It never does or promises what is not in the registry.
5. **If the API fails or is slow (> ~6 s):** the old dictionary routes are the fallback, then a canned line.

## Switch and rollout (owner 21/12: "chạy shadow là sai", so no shadow on the live)
- A flag `brain.intent: off | on`.
- Built and turned **on in the dev stack** (the TEST mode on :7790).
- Tested there: the golden set from real log lines, plus the owner typing on TEST (typos, no accents, "đồ khác đi"…).
- When it passes, switched **on in the live** in one deploy. The old dictionary stays only as the fallback when the AI
  fails.

## Cases covered (review of 21/12)
- **Several requests in one line** ("đổi nón rồi múa đi"): the AI returns a list of at most 2–3 actions, done in order.
- **Impossible** ("bay đi", an unknown dish): intent `cannot`, a cute refusal plus a suggestion. Unknown dishes or
  skills go on the study (wish) list that already exists.
- **Ambiguous:** the AI picks a sensible value, or returns `ask_back` with a short question.
- **Conflicting viewers** (straw hat vs wool hat within ~30 s): first come first served, or a quick 1-min poll
  ("Bin vs Mai, vote!").
- **Spam of one request:** per-viewer and room-wide cooldowns per action (config).
- **Cancel** ("thôi khỏi", "cancel"): removes that viewer's queued actions.
- **Timed later** ("5 phút nữa", "tối nay kể chuyện"): `later` with a time, and it expires.
- **Nana asleep:** the cat answers, and the action is queued until she wakes.
- **Targets:** "ôm Mai": a target must be a visitor present now.
- **Injection:** the existing rules stay; the `say` line is filtered too (profanity, length, viewer's language).
- **Knowledge** (recipes, garden): an action `show_recipe` over the known dishes; unknown ones go to the study list.
- **Cost cap per hour:** above it, fall back to the dictionary and canned lines until the next hour.
- **Review loop:** every fix or drop by the validator is logged, and real failures are added to the golden set.
- Already present and wired in: the safety fast path, spam, votes, per-viewer thread, crowded grouping, reply
  language, the cat while asleep, visitors.

## Tests
- **A golden set from real chat lines in the logs** (owner and viewer lines, Vietnamese and English, typos), with the
  expected intent and args.
- The AI answers are recorded once, so the tests run for free. When the registry changes, a few are re-recorded.
- Validator tests: unknown intent, item not in the wardrobe, not possible now, and later → queued.
- Metrics in `/health`: intent hits / fallbacks / fixes, average latency, cost per line.

## Cost and speed
- Still ONE call per line. The quiet room already uses Sonnet, so this adds only the cached registry: about 0.05–0.1
  US cents per line.
- A crowded room uses Haiku and is cheaper.
- Latency is about the same as now.

## Defaults
- Quiet room: Sonnet. Crowded room: Haiku (config; as now).

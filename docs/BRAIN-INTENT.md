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

## Safety switch and migration
- A flag `brain.intent: off | shadow | on`.
- **shadow** for a day: the AI intent runs beside the dictionary and is only logged (what it would have done, and
  where it differs). Nothing changes on the live.
- The main session reviews the differences, then switches to **on**. The dictionary stays as the fallback, and its
  phrases are trimmed over time.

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

## Open questions for the owner
- Start with shadow for ~1 day, then on? (recommended)
- In a crowded room, Haiku for understanding (cheap), or Sonnet always (better, costs more)?

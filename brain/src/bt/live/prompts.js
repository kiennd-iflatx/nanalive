// (lively-1, docs/LIVELY-PROPOSAL.md §4) lines that make the viewers want to type: when the chat has been quiet for a while
// (bt-live.json prompts.quietMin), at most one every everyMin, she throws one light question to the audience: one that fits
// what she is doing (bank key prompt.<tree>, e.g. prompt.bake "guess what I'm baking") or a general one (prompt.any). The
// main line is English and the small line the audience's language (the layer's say does that). Rare on purpose. No model call.
export class Prompts {
  constructor(live) { this.live = live; this.L = live.L; this.S = live.data.prompts || {}; this.lastAt = null; this.startAt = null; }

  step(now) {
    const L = this.L; const S = this.S;
    if (this.startAt == null) this.startAt = now;
    if (L.asleep() || L.crisis() || !L.job || /^(wake|wake-night|sleep|bedtime|story|story-fun|diary|study)$/.test(L.job.tree)) return;
    if (this.live.polls?.isOn?.() || this.live.study?.active?.()) return;
    const lastChat = Math.max(this.live.lastChatAt ?? -Infinity, this.startAt);
    if (now - lastChat < (S.quietMin ?? 25) * 60e3) return;
    if (this.lastAt != null && now - this.lastAt < (S.everyMin ?? 75) * 60e3) return;
    const own = L.lines(`prompt.${L.job.tree}`);
    const key = own.length && L.rand() < (S.ownChance ?? 0.6) ? `prompt.${L.job.tree}` : 'prompt.any';
    const line = L.pickLine(L.lines(key), { kind: 'event' });
    if (!line) { this.lastAt = now; return; }
    if (L.say(line, { kind: 'event' })) { this.lastAt = now; L.journal(now, { kind: 'prompt', key }); }
  }
}

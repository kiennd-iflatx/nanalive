// The audience's language (owner 20/12): the small second subtitle line follows the language the viewers chat in. A rolling
// tally of the chat lines' languages over the last windowMin real minutes; the leader (at least minCount lines) is the
// "subLang"; nobody chatting (or too few) -> the default (Vietnamese). Main line is always English; replies to a viewer
// go out in that viewer's own language only (layer.say: reply + lang).
export class AudienceLang {
  constructor({ windowMin = 30, minCount = 2, fallback = 'vi' } = {}) { this.windowMs = windowMin * 60e3; this.minCount = minCount; this.fallback = fallback; this.rows = []; }
  /** One chat line seen at now (ms) in lang. */
  note(lang, now) { if (lang) this.rows.push([now, lang]); this.prune(now); }
  prune(now) { this.rows = this.rows.filter(([t]) => now - t < this.windowMs); }
  counts(now) { this.prune(now); const c = {}; for (const [, l] of this.rows) c[l] = (c[l] || 0) + 1; return c; }
  /** The language with the most lines (ties: the most recent speaker's), or the fallback. */
  current(now) {
    const c = this.counts(now); let best = null;
    for (const [l, n] of Object.entries(c)) if (n >= this.minCount && (!best || n > c[best])) best = l;
    if (!best) return this.fallback;
    const top = Object.keys(c).filter((l) => c[l] === c[best]);
    if (top.length > 1) for (let i = this.rows.length - 1; i >= 0; i--) if (top.includes(this.rows[i][1])) return this.rows[i][1];
    return best;
  }
}

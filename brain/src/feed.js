// (interact) What the owner's page (:7790) shows under the video: the viewers' lines and Nana's own lines, as they go
// out (a say the body got, from the brain's outbox), numbered, the last few hundred kept in memory. The page asks
// GET /feed?after=<seq> about every 800 ms (server.js). Viewer text is shown as text (never HTML) by the page.
export class Feed {
  constructor(max = 300) {
    this.max = max;
    this.items = [];
    this.seq = 0;
  }

  /** kind 'viewer' | 'nana'; -> the item's seq */
  push(kind, who, text, at = Date.now(), { src = null } = {}) {
    const t = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 300);
    if (!t) return null;
    this.seq += 1;
    this.items.push({ seq: this.seq, at, kind, who: String(who || '').slice(0, 40), text: t, ...(src === 'youtube' || src === 'twitch' || src === 'kick' ? { src } : {}) }); // (youtube-chat / twitch-chat: the page marks it YT / TW)
    if (this.items.length > this.max) this.items.splice(0, this.items.length - this.max);
    return this.seq;
  }

  /** the items after seq (all kept ones when after is 0 or unknown), at most `limit` of the newest */
  since(after = 0, limit = 100) {
    const a = Number.isFinite(after) && after >= 0 && after <= this.seq ? after : 0;
    return { seq: this.seq, items: this.items.filter((x) => x.seq > a).slice(-limit) };
  }
}

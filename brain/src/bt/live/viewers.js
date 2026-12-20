// Returning viewers (live content 7): someone who chatted before and comes back after a while (viewers.goneMin real
// minutes) is greeted by name ("Bin quay lại rồi!") from the bank (greet.back): cheap code lines, no model. The last chat
// time of each viewer is kept in memory (meta.liveSeen, the most recent `keep`), so a restart does not forget them.
const GREETING = /^\s*(chào|chao|xin chào|hello|helo|hi|hí|hế lô|hey|yo|good (morning|afternoon|evening)|morning)\b[^?]{0,40}$/i;

export class Viewers {
  constructor(live) { this.live = live; this.L = live.L; this.S = live.data.viewers; }

  // -> 'back' (greeted by this line) | 'back+greeting' (the line was only a hello: nothing else to answer) | null
  onChat(who, text, now) {
    if (!who || who === 'bạn' || who === 'ai đó') return null;
    const m = this.L.b.memory.meta; m.liveSeen = m.liveSeen || {};
    const prev = m.liveSeen[who];
    m.liveSeen[who] = now;
    const names = Object.keys(m.liveSeen);
    if (names.length > this.S.keep) for (const n of names.sort((a, b) => m.liveSeen[a] - m.liveSeen[b]).slice(0, names.length - this.S.keep)) delete m.liveSeen[n];
    if (prev == null || now - prev < this.S.goneMin * 60e3) return null;
    const L = this.L;
    const line = L.pickLine('greet.back', { vars: { who }, kind: 'reply' });
    if (!line) return null;
    L.say(line, { kind: 'reply', pri: 2, who });
    L.light({ op: 'face', name: 'happy', sec: 5 });
    L.director.sticker('happy', now);
    L.journal(now, { kind: 'viewer_back', who, awayMin: Math.round((now - prev) / 6e4) });
    return GREETING.test(text) ? 'back+greeting' : 'back';
  }
}

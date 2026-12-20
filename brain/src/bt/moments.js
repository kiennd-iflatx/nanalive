// (brain-decide §4) Viewer moments: a birthday, an exam passed, a sad day, a big thank-you, a donation. Code sees them
// (these words), Nana answers with a moment (a skill of skills.js MOMENTS: a flower held up, a candle on a cake, tea…,
// chosen by the model that directs her when it is there, else by code), and keeps it in memory ("sinh nhật 20/12"):
// the next time that person comes (another day) she remembers ("hôm qua sinh nhật vui không?"), and on the day a year
// on she wishes again. Limits: one moment a person a day, ≈ 3 an hour for the whole channel (more at once: one moment
// for all their names), never a question about age or private things; asleep: a whisper now, the moment in the morning.
import { normalize, dayStamp, vnDate } from '../util.js';

// only what the person says about themselves ("nay sinh nhật tui"), not someone else ("sinh nhật mẹ tui": a wish only)
const SELF = /(?<!\p{L})(tui|tôi|mình|em|tớ|tao|mik|mk|me|my)(?!\p{L})/u;
const OTHER = /(?<!\p{L})(mẹ|ba|bố|anh|chị|em gái|em trai|bạn|vợ|chồng|con|ông|bà|cô|chú|dì|cậu)\s+(tui|tôi|mình|em|tớ|tao)(?!\p{L})/u;
export const MOMENT_KINDS = {
  birthday: { re: /(sinh nhật|sinh nhat|(?<!\p{L})sn(?!\p{L})|birthday|bday)/iu, moment: 'cake', sticker: 'laugh', face: 'happy', remember: (d) => `sinh nhật ${d}` },
  exam: { re: /(thi đỗ|thi đậu|đậu rồi|đỗ rồi|đậu đại học|đỗ đại học|trúng tuyển|được học bổng|thi được \d|điểm cao|passed( the)? exam|got (an )?a\b)/iu, moment: 'clap', sticker: 'laugh', face: 'happy', remember: (d) => `thi đỗ ${d}` },
  sad: { re: /(buồn quá|buồn ghê|buồn lắm|chán đời|mệt mỏi quá|thi trượt|thi rớt|bị rớt|chia tay|mất việc|bị đuổi việc|ốm rồi|bị ốm|nhớ nhà|cô đơn quá|khóc|sad today|i'?m sad)/iu, moment: 'tea', sticker: 'loving', face: 'sad', remember: (d) => `${d} có chuyện buồn` },
  thanks: { re: /(cảm ơn nana nhiều|cảm ơn nana rất nhiều|thương nana nhất|nana là nhất|yêu nana nhiều|cảm ơn vì đã ở đây|nhờ nana mà|thank you so much)/iu, moment: 'thanks', sticker: 'loving', face: 'love', remember: null },
  donate: { re: null, moment: 'thanks', sticker: 'loving', face: 'love', remember: null },
};
export const FOLLOW_DAYS = 7;

/** -> { kind } or null. A chat line: a birthday only of the one who writes (today), not someone else's, not Nana's. */
export function momentOf(text) {
  const t = normalize(text);
  for (const [kind, m] of Object.entries(MOMENT_KINDS)) {
    if (!m.re || !m.re.test(t)) continue;
    if (OTHER.test(t)) return null;
    if (kind === 'birthday') {
      if (/sinh nhật (của )?nana|nana.{0,12}sinh nhật/.test(t)) return null; // (asking about hers, wishing her)
      const rest = t.replace(/chúc mừng sinh nhật|chuc mung sinh nhat|happy birthday/g, ' ');
      if (!SELF.test(rest) && !/(nay|hôm nay|hnay|today)/.test(rest)) return null;
    }
    return { kind };
  }
  return null;
}

const dm = (ms) => { const d = vnDate(ms); return `${d.getUTCDate()}/${d.getUTCMonth() + 1}`; };

export class Moments {
  constructor(layer, { perHour = 3 } = {}) {
    this.L = layer;
    this.perHour = perHour;
    this.recent = [];   // ms of the moments played (the channel's limit)
  }
  get meta() { const m = this.L.b.memory.meta; if (!m.moments || typeof m.moments !== 'object') m.moments = {}; return m.moments; }
  get pending() { const m = this.L.b.memory.meta; if (!Array.isArray(m.momentsMorning)) m.momentsMorning = []; return m.momentsMorning; }

  /** May this person's moment of this kind play now? (one a person a day; ≈ 3 an hour for all) */
  allow(who, kind, now) {
    const list = this.meta[who] || [];
    if (list.some((x) => x.kind === kind && x.day === dayStamp(now))) return 'done';
    this.recent = this.recent.filter((t) => now - t < 3600e3);
    if (this.recent.length >= this.perHour) return 'busy';
    return 'ok';
  }
  /** keep it (memory: a dated line for the person, for the model; meta.moments for the follow-up) */
  keep(who, kind, now) {
    const list = (this.meta[who] = (this.meta[who] || []).filter((x) => now - x.at < 400 * 864e5).slice(-6));
    list.push({ kind, day: dayStamp(now), dm: dm(now), at: now, followed: false });
    this.recent.push(now);
    const r = MOMENT_KINDS[kind]?.remember;
    if (r) this.L.b.memory.note(who, r(dm(now)), now);
    this.L.b.memory.save();
  }

  /** a person writes: a moment of an earlier day to follow up (once), or their birthday again a year on -> { kind, line key } */
  followUp(who, now) {
    const list = this.meta[who];
    if (!list?.length) return null;
    const today = dayStamp(now);
    for (const x of list) {
      if (x.kind === 'birthday' && x.day !== today && x.dm === dm(now) && x.wishedYear !== vnDate(now).getUTCFullYear() && now - x.at > 300 * 864e5) {
        x.wishedYear = vnDate(now).getUTCFullYear();
        return { kind: 'birthday', key: 'moment.birthday.year' };
      }
    }
    const due = list.find((x) => !x.followed && x.day !== today && now - x.at < FOLLOW_DAYS * 864e5 && ['birthday', 'exam', 'sad'].includes(x.kind));
    if (!due) return null;
    due.followed = true;
    this.L.b.memory.save();
    return { kind: due.kind, key: `moment.${due.kind}.after` };
  }
}

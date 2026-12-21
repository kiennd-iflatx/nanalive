// (interact, docs/INTERACT-DEV.md) How Nana talks with the chat, beside layer.js:
//   - the crowd: a quiet chat (fewer than crowdPeople people in the last minute) gets a quick answer to every line
//     (words ≤ 5 s, no 20 s gathering, a person's second line not dropped); a crowded one keeps the slow rhythm of
//     NANA-SCRIPT §5.2 (≤ 3 lines a minute) and the light lines (thanks, compliments, bye, a second line…) are answered
//     together in one line with the names (groups).
//   - knowledge: "ghi công thức đi", "cách trồng bí", "vì sao gà gáy"…: what she knows (knowledge/<kind>/<slug>.json)
//     goes into the answer (and on the board for a recipe) with no model; what she does not know goes on the list to
//     learn, and when she is idle she looks it up once (the model's research, web search, a few a day, within the
//     budget), keeps it, and tells the ones who asked. Never looked up: health, law, money, the news, politics, real
//     people.
//   - the board (op board, app/src/board-v2.js): a recipe she cooks from what she knows, a recipe a viewer asks for, a
//     multi-day project (today's step); the step she is on lights up as the job's cards go by.
import path from 'node:path';
import { Knowledge, slugify } from '../scene/knowledge.js';
import { topicIsFit } from '../scene/planner.js';
import { normalize, clip, dayStamp } from '../util.js';
import { BRAIN_DIR } from '../config.js';
import { en, enOf, pairEn } from '../i18n.js';

export const TALK_DEFAULTS = {
  crowdPeople: 4,        // people who wrote in the last crowdWindowSec from which the chat is "crowded"
  crowdLines: 14,        // or lines in that window (one person alone is never a crowd below this)
  crowdWindowSec: 60,    // (interaction-first D) a BUSY room for the reply model: crowdPeople distinct viewers in this window (config bt.talk: 300 = 5 min)
  sparseGapSec: 4,       // a quiet chat: lines ≥ this apart (the subtitle has time to be read)
  sparsePerMin: 10,
  chatterGatherSec: 1.5, // a quiet chat: chatter answered this long after it came (two lines at once: one answer)
  groupWaitSec: 6,       // a crowded chat: light lines gathered this long (or 3 people), then one line with the names
  waitMaxSec: 60,        // a line waiting for its answer longer than this is dropped (a crowded chat)
  crowdHoldSec: 60,      // once crowded, it stays so this long after (the backlog is not rushed out when it calms)
  personGapSec: 6,       // a quiet chat: her lines to the same person ≥ this apart (a fast typist's lines: one answer)
  learnPerDay: 6,        // lookups a real day
  learnGapMin: 10,       // between two lookups
  learnIdleSec: 90,      // no chat for this long, hands free, awake: she may look something up
  learnTries: 2,
  boardKeepSec: 25,      // the board stays this long after the job, every step ticked
  askedBoardSec: 60,     // a recipe a viewer asked for (not the dish on the stove) stays this long
  cardsPerJob: { cook: 16, bake: 15 }, // about how many cards a job shows: the board's step follows that share
};

// --- what a line asks to know (text folded to plain letters, same length, so indexes match the original) ---
const fold = (s) => s.split('').map((c) => (c === 'đ' ? 'd' : c.normalize('NFD')[0])).join('');
const DISH = '(mon|banh|che|xoi|canh|com|sup|chao|kem|mut|goi|pho|bun|tra|nuoc|lau|trung|rau|ga|ca)';
const RECIPE = new RegExp(`\\b(cong thuc|cach nau|cach lam (?=${DISH}\\b)|(chi|day) (minh|tui|toi|em|to|tao|mik|voi|nana)? ?(nau|lam) (?=${DISH}\\b)|nau (kieu gi|the nao|nhu the nao|ra sao)|recipe)\\s*`);
const RECIPE_PRE = new RegExp(`^(nana( oi)?[ ,]*)?(${DISH}( [a-z]+){0,3}) (nau|lam) (sao|the nao|kieu gi|nhu the nao|ra sao)\\b`);
const GROW = /\b(cach|lam sao) (trong|cham|tuoi|bon|uom|gieo)( cay)?\s*/;
const MAKE = /\b(cach (dan|may|khau|theu|dong|xep|gap)|cach lam (?=(cai|con|chiec|vong|thiep|dieu|hop|tui|khan|mu|nen|xa phong|den)\b))\s*/;
const FACT = /\b(vi sao|tai sao|la gi|la con gi|o dau ra|tu dau ra)\b/;
const NATURE_VI = /(?<!\p{L})(gà|mèo|chó|ong|cá|ếch|chim|bò|heo|lợn|vịt|cây|hoa|lá|rau|bí|lúa|nấm|mưa|tuyết|gió|sấm|sét|cầu vồng|ngôi sao|mặt trăng|trăng|mặt trời|mây|đom đóm|sâu|giun|kiến|bướm|chuồn chuồn|ngựa|thỏ|cua|ốc|nhện|sương|biển|sông|đá|trứng|sữa|mật ong)(?!\p{L})/u;
const NATURE_ASCII = /\b(meo|ga|ech|chim|heo|vit|cay|hoa|rau|tuyet|cau vong|dom dom|giun|kien|buom|chuon chuon|ngua|tho|con ong|con ca|con bo|con cho|mat trang|mat troi|troi mua|mat ong)\b/;
// never looked up: health, law, money, the news, politics, real people (a fixed line instead)
export const NO_LOOKUP = /(?<!\p{L})(thuốc|bệnh|chữa|bác sĩ|liều|mang thai|có bầu|luật|kiện|tòa án|toà án|pháp lý|đầu tư|chứng khoán|cổ phiếu|coin|bitcoin|crypto|vay|lãi suất|tiền|giá vàng|bầu cử|chính trị|đảng|tổng thống|thủ tướng|chiến tranh|tin tức|thời sự|địa chỉ|số điện thoại|ca sĩ|diễn viên|người nổi tiếng|rượu|bia|thuốc lá|súng|dao găm)(?!\p{L})/iu;
const NO_LOOKUP_ASCII = /\b(thuoc|benh|bac si|luat su|toa an|dau tu|chung khoan|co phieu|bitcoin|crypto|lai suat|gia vang|bau cu|chinh tri|tong thong|thu tuong|chien tranh|tin tuc|thoi su|dia chi|so dien thoai|ruou|thuoc la)\b/;
// little words around the topic ("công thức bánh flan cho mình đi nha" -> "bánh flan"), dropped at both ends only
const EDGE = new Set(['xin', 'ghi', 'lại', 'chép', 'viết', 'đi', 'nha', 'nhé', 'nhá', 'với', 'được', 'đc', 'không', 'ko', 'hông', 'vậy', 'thế', 'nào', 'giúp', 'dùm', 'giùm', 'nè', 'ạ', 'à', 'là', 'gì', 'đó', 'luôn', 'ơi', 'nana', 'sao', 'hả', 'coi', 'xem', 'món', 'của', 'về', 'ra', 'như', 'di', 'nhe', 'voi', 'duoc', 'dc', 'khong', 'vay', 'the', 'nao', 'giup', 'dum', 'gium', 'ne', 'la', 'gi', 'oi', 'luon', 'mon', 've', 'nhu', 'kiểu', 'kieu', 'cái', 'một', 'mot', 'ạ', 'hen', 'hén', 'nhỉ', 'nhi', 'ha', 'hử', 'đâu']);
const KINDS = ['recipes', 'garden', 'crafts', 'facts'];

function edgeStrip(text) {
  const toks = text.split(/[\s]+/).map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')).filter(Boolean);
  const cut = toks.findIndex((w) => w === 'cho' || w === 'để' || w === 'de');
  const t = cut >= 0 ? toks.slice(0, cut) : toks;
  while (t.length && EDGE.has(t[0])) t.shift();
  while (t.length && EDGE.has(t[t.length - 1])) t.pop();
  return t.join(' ');
}

/** What a line asks to know: { kind: recipes|garden|crafts|facts, topic|null, blocked } or null. */
export function knowAsk(text) {
  const t = normalize(text).replace(/\s+/g, ' ');
  const f = fold(t);
  let kind = null; let m;
  let pre = null;
  if ((pre = RECIPE_PRE.exec(f))) kind = 'recipes';
  else if ((m = RECIPE.exec(f))) kind = 'recipes';
  else if ((m = GROW.exec(f))) kind = 'garden';
  else if ((m = MAKE.exec(f))) kind = 'crafts';
  else if ((m = FACT.exec(f))) {
    const rest = t.slice(0, m.index) + ' '.repeat(m[0].length) + t.slice(m.index + m[0].length);
    if (NATURE_VI.test(rest) || NATURE_ASCII.test(fold(rest))) kind = 'facts';
  }
  if (!kind) return null;
  const blocked = NO_LOOKUP.test(t) || NO_LOOKUP_ASCII.test(f);
  let topic;
  if (kind === 'facts') topic = edgeStrip(t.split(/[?!.]/)[0].replace(/^(nana|nana ơi|nana oi)[ ,]*/, ''));
  else if (pre) topic = edgeStrip(t.slice((pre[1] || '').length, (pre[1] || '').length + pre[3].length));
  else topic = edgeStrip(t.slice(m.index + m[0].length).split(/[?!.,;]/)[0]);
  return { kind, topic: topic && topic.length >= 2 ? clip(topic, 50) : null, blocked };
}

/** "nửa quả bí đỏ" -> { qty: 'nửa quả', name: 'bí đỏ' }; "rau mùi" -> { name: 'rau mùi' } */
export function splitQty(s) {
  const x = String(s).trim();
  const m = /^((\d+([.,/]\d+)?|nửa|một|hai|ba|bốn|năm|vài|ít|chút)\s*(muỗng canh|muỗng cà phê|quả|củ|trái|chén|bát|thìa|muỗng|ly|cốc|gam|kg|ml|lít|g|l|nhánh|tép|cây|bó|nắm|cái|miếng|gói|hộp)?)\s+(\S.*)$/iu.exec(x);
  if (!m || !m[5]) return { name: clip(x, 40) };
  return { qty: clip(m[1].trim(), 20), name: clip(m[5], 40) };
}

const joinNames = (names) => {
  const l = names.length <= 10 ? names : [...names.slice(0, 9), 'mọi người']; // (brain-decide §6: every name in a crowd)
  return l.length === 1 ? l[0] : `${l.slice(0, -1).join(', ')} với ${l[l.length - 1]}`;
};
const lowerFirst = (s) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);
const BOARD_OF_TREE = { cook: 'recipe', bake: 'recipe' };

export class Talk {
  constructor(layer) {
    this.L = layer;
    this.S = { ...TALK_DEFAULTS, ...(layer.cfg.bt?.talk || {}) };
    const base = layer.cfg.paths.knowledge || path.join(BRAIN_DIR, 'knowledge');
    this.know = new Knowledge(base, [path.join(BRAIN_DIR, 'knowledge')]);
    this.lines = [];               // { who, at } of the last minute (the crowd)
    this.groups = new Map();       // kind -> [{ who, at }]
    this.board = null;             // what the board shows now: { key, k, data, hideAt, job }
    this.learning = null;          // a lookup on its way
    this.lastChatAt = -Infinity;
    this.stats = { grouped: 0, groupLines: 0, learned: 0, lookups: 0, boards: 0, knowHits: 0, waitedOut: 0 };
  }

  get meta() { return this.L.b.memory.meta; }
  now() { return this.L.now(); }

  // ---------- the crowd ----------
  noteLine(who, now) {
    this.lines = this.lines.filter((x) => now - x.at < Math.max(60, this.S.crowdWindowSec) * 1000);
    this.lines.push({ who, at: now });
    this.lastChatAt = now;
  }
  people(now = this.now()) { return new Set(this.lines.filter((x) => now - x.at < 60e3).map((x) => x.who)).size; }
  crowded(now = this.now()) {
    const ls = this.lines.filter((x) => now - x.at < 60e3);
    if (new Set(ls.map((x) => x.who)).size >= this.S.crowdPeople || ls.length >= this.S.crowdLines) { this.crowdAt = now; return true; }
    return now - (this.crowdAt ?? -Infinity) < this.S.crowdHoldSec * 1000;
  }

  /** (interaction-first D) the room is busy for the reply model: crowdPeople distinct viewers in crowdWindowSec, or crowded */
  busyRoom(now = this.now()) { return this.crowded(now) || new Set(this.lines.filter((x) => now - x.at < this.S.crowdWindowSec * 1000).map((x) => x.who)).size >= this.S.crowdPeople; }
  /** a light line in a crowded chat: kept for one line with the names */
  group(kind, who, now) {
    const g = this.groups.get(kind) || [];
    if (!g.some((x) => x.who === who)) g.push({ who, at: now });
    this.groups.set(kind, g);
  }
  /** the groups too old are dropped (a line waits a minute at most) */
  expireGroups(now) {
    const keep = this.S.waitMaxSec * 1000;
    for (const [k, g] of this.groups) {
      const fresh = g.filter((x) => now - x.at <= keep);
      if (fresh.length < g.length) this.stats.waitedOut += g.length - fresh.length;
      if (fresh.length) this.groups.set(k, fresh); else this.groups.delete(k);
    }
  }
  /** the group ready to be said (gathered groupWaitSec, or 3 people): { kind, at, pri } — pri 1.5 for several
   *  people (above one person's chatter, below a request and a question), 1 for one */
  readyGroup(now) {
    if (this.L.asleep()) return null;
    const ready = [...this.groups].filter(([, g]) => now - g[0].at >= this.S.groupWaitSec * 1000 || g.length >= 3);
    if (!ready.length) return null;
    const [kind, g] = ready.sort((a, b) => b[1].length - a[1].length || a[1][0].at - b[1][0].at)[0];
    // groups of several kinds (thanks, compliments, a "Nana ơi"…): one line for all of them (a crowd: the most names)
    const all = new Set([...this.groups.values()].flat().map((x) => x.who));
    // (interaction-first) names about to wait out their minute go before the answers: every name is said
    const late = (at) => now - at >= (this.S.waitMaxSec - 20) * 1000;
    if (this.groups.size >= 2 && all.size >= 3) { const at = Math.min(...[...this.groups.values()].map((x) => x[0].at)); return { kind: 'all', at, pri: late(at) ? 3.5 : 1.5 }; }
    return { kind, at: g[0].at, pri: late(g[0].at) ? 3.5 : g.length >= 2 ? 1.5 : 1 };
  }
  /** the group's line (its names), or null; the group is gone either way */
  takeGroup(kind, now) {
    let g;
    if (kind === 'all') { g = [...this.groups.values()].flat().sort((a, b) => a.at - b.at).filter((x, i, l) => l.findIndex((y) => y.who === x.who) === i); this.groups.clear(); }
    else { g = this.groups.get(kind) || []; this.groups.delete(kind); }
    const names = g.map((x) => x.who); this.lastGroup = names; // (whose language the line is in)
    const text = this.L.pickLine(`group.${kind}`, { vars: { names: joinNames(names) }, kind: 'reply' });
    this.L.journal(now, { kind: 'chat_group', what: kind, who: names });
    if (!text) return null;
    this.stats.grouped += names.length; this.stats.groupLines += 1;
    return text;
  }

  // ---------- knowledge ----------
  find(kind, topic) {
    if (!topic) return null;
    return this.know.find(kind, topic)?.entry || null;
  }

  /** What she knows that bears on this chat (the dish on the stove, a kept topic named in the text): for the model. */
  relevant(text, job = this.L.job) {
    const out = [];
    const add = (k) => { if (k && !out.some((x) => x.title === k.title)) out.push(k); };
    if (job?.topic) for (const kind of ['recipes', 'garden', 'crafts']) add(this.find(kind, job.topic));
    const words = `-${slugify(text || '')}-`;
    for (const kind of KINDS) for (const slug of this.know.slugs(kind)) if (slug.length >= 4 && words.includes(`-${slug}-`)) add(this.know.get(kind, slug));
    return out.slice(0, 2).map((k) => ({ title: k.title, summary: k.summary || null, ingredients: (k.ingredients || []).slice(0, 8), steps: (k.steps || []).map((s) => s.text).slice(0, 8) }));
  }

  /** A viewer asks to know something: a line now (what she knows, or a promise to learn it), maybe the board. */
  onAsk(rec, ask, now) {
    const L = this.L; const who = rec.ev.from; const j = L.job;
    L.heard(now);
    if (ask.blocked || (ask.topic && !topicIsFit(ask.topic))) {
      L.say(L.pickLine('learnNo', { vars: { who }, kind: 'reply' }), { kind: 'reply', pri: 3, langWho: who });
      L.journal(now, { kind: 'know_no', who });
      return;
    }
    // "ghi công thức đi" with no dish named: the one on the stove
    const cooking = j && BOARD_OF_TREE[j.tree] && j.topic ? j.topic : null;
    const topic = ask.topic || (ask.kind === 'recipes' ? cooking : null);
    if (!topic) { L.say(L.pickLine('learnWhat', { vars: { who }, kind: 'reply' }), { kind: 'reply', pri: 3, langWho: who }); return; }
    const k = this.find(ask.kind, topic) || (ask.kind === 'garden' ? null : this.find('recipes', topic));
    if (k) {
      this.stats.knowHits += 1; Talk.pairOf(k);
      const sum = clip(k.summary || (k.steps || []).map((s) => s.text).join(', '), 90);
      const key = ask.kind === 'recipes' ? 'knowRecipe' : 'knowHave';
      L.say(L.pickLine(key, { vars: { who, title: lowerFirst(k.title), summary: lowerFirst(sum.replace(/\.$/, '')) }, kind: 'reply' }), { kind: 'reply', pri: 3, langWho: who });
      if ((k.steps || []).length && ask.kind !== 'facts') {
        const same = cooking && this.know.find('recipes', cooking)?.slug === this.know.find(ask.kind, topic)?.slug;
        if (same && this.board && this.board.job === j) { this.board.data = { ...this.board.data, forName: clip(who, 24) }; this.send(this.board.data); }
        else this.showBoard(k, { genre: ask.kind === 'garden' ? 'garden' : ask.kind === 'crafts' ? 'pattern' : 'recipe', forName: who, keepSec: same ? null : this.S.askedBoardSec, job: same ? j : null });
      }
      L.journal(now, { kind: 'know_have', who, topic, what: ask.kind });
      return;
    }
    const list = this.learnList();
    const it = list.find((x) => x.kind === ask.kind && slugify(x.topic) === slugify(topic));
    if (it) { if (!it.who.includes(who)) it.who.push(who); } else list.push({ kind: ask.kind, topic, who: [who], at: now, tries: 0 });
    this.meta.learn = list.slice(-12);
    L.b.memory.save();
    L.say(L.pickLine('learnLater', { vars: { who, topic }, kind: 'reply' }), { kind: 'reply', pri: 3, langWho: who });
    L.journal(now, { kind: 'know_later', who, topic, what: ask.kind });
  }

  learnList() { if (!Array.isArray(this.meta.learn)) this.meta.learn = []; return this.meta.learn; }
  lookupsToday(now) { const d = this.meta.learnDay; return d && d.day === dayStamp(now) ? d.n : 0; }

  /** idle (no chat for a while, awake, hands free, nothing to answer): one lookup with the model, kept for good */
  learnTick(now) {
    const L = this.L; const b = L.b;
    if (this.learning || !this.learnList().length) return;
    if (L.asleep() || L.answering || L.sayQueue.length || L.questions.length || L.chatter.length || !L.canCut()) return;
    if (now - this.lastChatAt < this.S.learnIdleSec * 1000) return;
    if (now - (this.meta.learnLastAt ?? -Infinity) < this.S.learnGapMin * 60e3) return;
    if (this.lookupsToday(now) >= this.S.learnPerDay) return;
    const mind = b.mind;
    if (!mind || mind.kind === 'mock' || typeof mind.research !== 'function' || b.cost.overBudget(now)) return;
    const it = this.learnList()[0];
    this.meta.learnLastAt = now;
    this.meta.learnDay = { day: dayStamp(now), n: this.lookupsToday(now) + 1 };
    this.stats.lookups += 1;
    this.learning = it;
    L.log(`learning "${it.topic}" (${it.kind}) for ${it.who.join(', ')}`);
    const done = (res) => {
      this.learning = null;
      const d = res?.data;
      const ok = d && d.fit !== false && ((Array.isArray(d.steps) && d.steps.length) || (it.kind === 'facts' && d.summary));
      if (!ok) {
        it.tries = (it.tries || 0) + 1;
        if (d?.fit === false || it.tries >= this.S.learnTries) {
          this.drop(it);
          L.say(L.pickLine(d?.fit === false ? 'learnNo' : 'learnFail', { vars: { who: joinNames(it.who), topic: it.topic }, kind: 'reply' }), { kind: 'reply', pri: 2, langWho: it.who });
        }
        b.memory.save();
        L.journal(this.now(), { kind: 'learn_fail', topic: it.topic, why: res?.error || (d?.fit === false ? 'unfit' : 'empty') });
        return;
      }
      const k = this.know.put(it.kind, it.topic, d, this.now()); Talk.pairOf(k, it.topic);
      this.drop(it);
      this.stats.learned += 1;
      const sum = clip(k.summary || k.steps.map((s) => s.text).join(', '), 80);
      L.say(L.pickLine('learnDone', { vars: { who: joinNames(it.who), topic: it.topic, title: lowerFirst(k.title), summary: lowerFirst(sum.replace(/\.$/, '')) }, kind: 'reply' }), { kind: 'reply', pri: 2, langWho: it.who });
      if (k.steps.length && it.kind !== 'facts' && !(L.job && BOARD_OF_TREE[L.job.tree] && this.board?.job === L.job)) {
        this.showBoard(k, { genre: it.kind === 'garden' ? 'garden' : it.kind === 'crafts' ? 'pattern' : 'recipe', forName: joinNames(it.who), keepSec: this.S.askedBoardSec });
      }
      L.journal(this.now(), { kind: 'learned', topic: it.topic, what: it.kind, for: it.who });
      b.memory.save();
    };
    Promise.resolve(mind.research({ kind: it.kind, topic: it.topic, title: it.topic })).then((res) => { L.cost(res, 'research'); done(res); })
      .catch((err) => { L.log(`learn error: ${err.message}`); done(null); });
  }
  drop(it) { this.meta.learn = this.learnList().filter((x) => x !== it); }

  /** the English of what she tells of an entry (its title, its summary as the lines cut it), for the lines' {title} {summary} */
  static pairOf(k, topic = null) {
    if (k.titleEn) { pairEn(k.title, k.titleEn); if (topic) pairEn(topic, lowerFirst(k.titleEn)); }
    const sumEn = k.summaryEn || (k.steps?.length && k.steps.every((s) => s.en) ? k.steps.map((s) => lowerFirst(s.en.replace(/\.$/, ''))).join(', ') : null);
    if (!sumEn) return;
    for (const n of [80, 90]) pairEn(clip(k.summary || (k.steps || []).map((s) => s.text).join(', '), n).replace(/\.$/, ''), clip(sumEn, 110).replace(/\.$/, ''));
  }

  /** the page (re)connected: what the board shows now, or a clear (a board of the brain before a restart stayed: owner 21/12) */
  onHello() { this.send(this.board ? this.board.data : { show: false }); }

  // ---------- the board (op board) ----------
  static boardOf(k, { genre = 'recipe', forName = null, current = 0, done = false } = {}) {
    // (i18n) the English beside each text (the page shows it under the Vietnamese): the entry's own (titleEn, ingredientsEn[i],
    // steps[i].en: the seed data, a learned entry that brought them), else the data dictionary (brain/i18n: projects, dishes),
    // else none (that line stays Vietnamese only)
    const steps = (k.steps || []).map((s) => ({ text: clip(s.text, 80), en: clip(s.en || enOf(s.text) || '', 110) })).filter((s) => s.text).slice(0, 8);
    const ingEn = Array.isArray(k.ingredientsEn) ? k.ingredientsEn : [];
    const materials = (k.ingredients || []).map((x, i) => {
      const m = splitQty(x); if (!m.name) return m;
      const own = typeof ingEn[i] === 'string' && ingEn[i].trim() ? clip(ingEn[i], 50) : '';
      if (own) return { ...m, nameEn: own, qtyEn: '' }; // (the whole English line, its amount inside)
      const nameEn = enOf(m.name) || enOf(String(x)) || '';
      const qtyEn = m.qty && nameEn ? (/^[\d.,/]+\s*(g|kg|ml|l)?$/i.test(m.qty) ? m.qty : en(m.qty) || '') : '';
      return nameEn ? { ...m, nameEn: clip(nameEn, 50), qtyEn: clip(qtyEn, 24) } : m;
    }).filter((x) => x.name).slice(0, 8);
    const title = clip(k.title, 40);
    const titleEn = clip(k.titleEn || enOf(k.title) || '', 60);
    const forNameEn = forName ? clip(en(forName) || String(forName).replace(/ với /g, ' and '), 30) : null;
    return { show: true, genre, title, titleEn, forName: forName ? clip(forName, 24) : null, forNameEn, materials, steps, current: Math.max(0, Math.min(steps.length, current)), done: !!done };
  }
  showBoard(k, { genre, forName = null, current = 0, keepSec = null, job = null }) {
    const data = Talk.boardOf(k, { genre, forName, current });
    if (!data.steps.length) return;
    this.board = { k, data, hideAt: keepSec ? this.now() + keepSec * 1000 : null, job };
    this.stats.boards += 1;
    this.send(data);
  }
  send(data) { this.L.b.queue.push({ op: 'board', ...data }); }
  hideBoard() { if (this.board) { this.board = null; this.send({ show: false }); } }

  /** the job's own board: a dish she knows, or a project's day (null if none) */
  jobBoard(job) {
    if (job.project && !job.requestedBy) {
      const def = (this.L.projectDefs?.projects || []).find((p) => p.id === job.project.id);
      if (def) {
        const k = { title: def.title, titleEn: def.titleEn, ingredients: def.materials || [], ingredientsEn: def.materialsEn, steps: def.days.map((d) => ({ text: d.text, en: d.en })) };
        const day = Math.max(1, job.project.day || 1);
        this.showBoard(k, { genre: def.board || 'garden', current: day - 1, job });
        if (this.board) this.board.project = { day, days: def.days.length };
        return true;
      }
    }
    if (BOARD_OF_TREE[job.tree] && job.topic) {
      const k = this.find('recipes', job.topic);
      if (k) { this.showBoard(k, { genre: 'recipe', forName: job.requestedBy || null, current: this.jobStep(k, job), job }); return true; }
    }
    return false;
  }
  jobStart(job) {
    job.cards = 0;
    if (!this.jobBoard(job) && this.board && !this.board.hideAt) this.hideBoard();
  }
  jobStep(k, job) {
    const n = (k.steps || []).length;
    const per = (this.S.cardsPerJob[job.tree] || 14) / Math.max(1, n);
    return Math.max(0, Math.min(n - 1, Math.floor((job.cards || 0) / per)));
  }
  /** a new card of the job: the board's lit step follows (its share of the job, or a card that names the step) */
  card(text) {
    const j = this.L.job; const bd = this.board;
    if (!j) return;
    j.cards = (j.cards || 0) + 1;
    if (!bd || bd.job !== j || bd.project) return;
    const steps = bd.data.steps;
    let cur = Math.max(bd.data.current, this.jobStep(bd.k, j));
    const words = fold(normalize(text)).split(/[^a-z]+/).filter((w) => w.length >= 3);
    for (let i = cur + 1; i < steps.length; i += 1) {
      const head = fold(normalize(steps[i].text)).split(/[^a-z]+/).filter((w) => w.length >= 3).slice(0, 2);
      if (head.length && head.every((w) => words.includes(w))) cur = i;
    }
    cur = Math.min(steps.length - 1, cur);
    if (cur !== bd.data.current) { bd.data = { ...bd.data, current: cur }; this.send(bd.data); }
  }
  /** the job ends: its card with the steps ticked for a while, then gone */
  jobEnd(job, why) {
    const bd = this.board;
    if (!bd || bd.job !== job) return;
    if (bd.project) {
      const ok = why !== 'failed' && job.projectDone;
      const cur = ok ? bd.project.day : bd.project.day - 1;
      bd.data = { ...bd.data, current: cur, done: cur >= bd.data.steps.length };
    } else bd.data = { ...bd.data, current: bd.data.steps.length, done: why !== 'failed' };
    bd.hideAt = this.now() + this.S.boardKeepSec * 1000;
    bd.job = null;
    this.send(bd.data);
  }

  step(now) {
    this.expireGroups(now);
    if (this.board?.hideAt && now >= this.board.hideAt) {
      this.hideBoard();
      const j = this.L.job; if (j) this.jobBoard(j); // (a recipe a viewer asked for is gone: the dish on the stove again)
    }
    this.learnTick(now);
  }
}

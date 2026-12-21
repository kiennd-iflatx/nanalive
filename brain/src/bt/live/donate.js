// (donate, owner-approved 20/12, docs/DONATE-NOP.md) A donation makes Nana perform. The event `donate {from, amount,
// currency, text, src}` (protocol.js) -> the amount in VND by the rate table (bt-donate.json rates) -> a tier (tiny / small /
// medium / large / huge) -> a show played as a side tree (her job pauses and goes on after it, like a dance a viewer asks for):
// her words (English big line, the small line in the donor's language), body acts, page ops (fx, dance, wear, pet_slap), a dish
// to cook next. Large and huge: the donor chooses by tags in the MESSAGE only (#hat / #scarf / #outfit <item>, #dance [name],
// #cook <dish>). About 1 in 8 (never huge): the "forgot to thank" gag. Close small ones merge into one line; medium and up
// always get their own show; her answers to the chat go first. Records: the donations count and the top fan (total VND);
// tonight's diary names the donors. Safety: a donor's name and words go through the safety filter; the message is never
// spoken (only a dish name from #cook, checked); amounts are sanity-checked and capped. No model call.
import fs from 'node:fs';
import path from 'node:path';
import { plain } from '../replies.js';
import { pairEn, en as toEn } from '../../i18n.js';
import { guessLang } from '../../util.js';
import { topicIsFit } from '../../scene/planner.js';
import { PAGE } from '../perform.js';

const fill = (s, v) => Object.entries(v).reduce((a, [k, x]) => a.split(`{${k}}`).join(String(x)), String(s));
const joinVi = (n) => (n.length <= 1 ? n.join('') : `${n.slice(0, -1).join(', ')} và ${n[n.length - 1]}`);
const joinEn = (n) => (n.length <= 1 ? n.join('') : `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`);
let seq = 0;

/** (live check 20/12: the donate dances happy / robot / hop … were not the page's) the donate dances are the page's own list
 *  (stage/data/perform.json): a bt-donate.json entry of an id the page has not is dropped, a page dance without one gets its
 *  own names as words; withPets is the page's pets flag; the names said fall back to the page's. -> {dances, danceNames} */
export function donateDances(D, pageDances = PAGE.dances) {
  const page = new Map((pageDances || []).map((d) => [d.id, d]));
  const own = new Map((D.dances || []).filter((d) => page.has(d.id)).map((d) => [d.id, d]));
  const dances = [...page.values()].map((p) => ({ id: p.id, words: own.get(p.id)?.words || [plain(p.vi), plain(p.en)].filter(Boolean), withPets: !!p.pets }));
  const danceNames = Object.fromEntries(dances.map(({ id }) => [id, D.danceNames?.[id] || { vi: page.get(id).vi.toLowerCase(), en: page.get(id).en.toLowerCase() }]));
  return { dances, danceNames };
}

/** an amount as the donor gave it: a number, or a string such as "20.000đ", "50k", "$2.5", "2,50 €", "3 USD" */
export function parseAmount(amount, currency = null) {
  let cur = currency ? String(currency).toUpperCase() : null;
  if (typeof amount === 'number') return Number.isFinite(amount) ? { value: amount, currency: cur || 'VND' } : null;
  let s = String(amount ?? '').trim().toLowerCase();
  if (!s) return null;
  const SYM = [['$', 'USD'], ['€', 'EUR'], ['£', 'GBP'], ['¥', 'JPY'], ['₩', 'KRW'], ['₫', 'VND'], ['đồng', 'VND'], ['vnd', 'VND'], ['vnđ', 'VND'], ['đ', 'VND']];
  for (const [k, c] of SYM) if (s.includes(k)) { cur = cur || c; s = s.split(k).join(' '); }
  const code = s.match(/\b([a-z]{3})\b/);
  if (code && !cur) cur = code[1].toUpperCase();
  let k = 1;
  if (/\d\s*(k|nghìn|ngàn)\b/.test(s)) k = 1000;
  else if (/\d\s*(tr|triệu|m)\b/.test(s)) k = 1e6;
  const m = s.match(/\d[\d.,\s]*/);
  if (!m) return null;
  let n = m[0].replace(/\s/g, '');
  if (n.includes('.') && n.includes(',')) n = n.lastIndexOf(',') > n.lastIndexOf('.') ? n.replace(/\./g, '').replace(',', '.') : n.replace(/,/g, '');
  else if (/^\d{1,3}([.,]\d{3})+$/.test(n)) n = n.replace(/[.,]/g, ''); // 20.000 / 20,000: thousands
  else n = n.replace(',', '.');
  const value = Number(n) * k;
  return Number.isFinite(value) ? { value, currency: cur || 'VND' } : null;
}

/** "50.000 đồng" / "50,000 VND" / "$2" / "€2.50" / "3 SGD" */
export function formatAmount(value, currency, lang = 'vi', symbols = {}) {
  const c = String(currency || 'VND').toUpperCase();
  const whole = Math.abs(value - Math.round(value)) < 1e-9;
  const num = (loc) => value.toLocaleString(loc, { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 });
  if (c === 'VND') return lang === 'vi' ? `${num('de-DE')} đồng` : `${num('en-US')} VND`;
  const sym = symbols[c];
  return sym ? `${sym}${num('en-US')}` : `${num('en-US')} ${c}`;
}

export class Donations {
  constructor(live) {
    this.live = live; this.L = live.L;
    this.D = JSON.parse(fs.readFileSync(path.resolve(live.base, live.S.donateFile || 'bt-donate.json'), 'utf8'));
    Object.assign(this.D, donateDances(this.D)); // (the page's dance ids only)
    this.queue = [];       // donations waiting for their show
    this.cur = null;       // the side request of the show playing
    this.stats = { got: 0, shows: 0, merged: 0, gags: 0, refused: 0 };
    this.last = null;      // the last show built (for the tests and the replay)
  }

  /** {value, currency, vnd, capped} or null (no amount we can believe) */
  normalise(amount, currency) {
    const p = parseAmount(amount, currency);
    if (!p || !(p.value > 0)) return null;
    const rate = this.D.rates?.[p.currency];
    if (!(rate > 0)) return null;
    let vnd = Math.round(p.value * rate);
    const capped = vnd > (this.D.maxVnd || 5e7);
    if (capped) vnd = this.D.maxVnd || 5e7;
    return { value: p.value, currency: p.currency, vnd, capped };
  }

  tierOf(vnd) {
    let t = 'tiny';
    for (const x of this.D.tiers || []) if (vnd >= x.from) t = x.id;
    return t;
  }

  /** a name fit to be said: short, safe, nothing private; else null (she says "bạn") */
  cleanName(n) {
    const s = String(n || '').replace(/[#<>@]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24);
    const safety = this.L.b.safety;
    if (!s || /\d{4,}|https?:|www\.|\.(com|vn|net)\b/i.test(s)) return null;
    if (!safety.sayIsSafe(s) || safety.hasPersonalData(s) || safety.hasBlocked(s)) return null;
    return s;
  }

  /** the tags of the MESSAGE (never of the name): {hat?, scarf?, dance?, danceAny?, cook?} */
  parseTags(text) {
    const D = this.D; const out = {};
    const s = String(text || '');
    const lookup = (table, words) => { const w = ` ${plain(words)} `; for (const [k, list] of Object.entries(table || {})) if (list.some((x) => w.includes(` ${x} `))) return k; return null; };
    for (const m of s.matchAll(/#(hat|mu|scarf|khan|outfit|do|dance|nhay|cook|nau)\b([^#\n]{0,40})/giu)) {
      const tag = plain(m[1]); const arg = (m[2] || '').trim();
      if (tag === 'hat' || tag === 'mu') { const h = lookup(D.hats, arg); if (h) out.hat = h; }
      else if (tag === 'scarf' || tag === 'khan') { const c = lookup(D.scarves, arg); if (c) out.scarf = c; }
      else if (tag === 'outfit' || tag === 'do') { const h = lookup(D.hats, arg); const c = lookup(D.scarves, arg); if (h) out.hat = h; if (c) out.scarf = c; if (!h && !c) out.outfitAny = true; }
      else if (tag === 'dance' || tag === 'nhay') { const d = (D.dances || []).find((x) => x.words.some((w) => ` ${plain(arg)} `.includes(` ${w} `))); if (d) out.dance = d.id; else out.danceAny = true; }
      else if (tag === 'cook' || tag === 'nau') { const dish = this.cleanDish(arg); if (dish) out.cook = dish; }
    }
    return out;
  }

  /** a dish named in #cook: a few plain words, safe, a dish she may cook (no digits, links, private data) */
  cleanDish(arg) {
    if (/https?:|www\.|\.(com|vn|net|org)\b|@|\d/i.test(String(arg || ''))) return null;
    const s = String(arg || '').replace(/[^\p{L}\s]/gu, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 4).join(' ');
    const safety = this.L.b.safety;
    if (s.length < 2 || s.length > 30) return null;
    if (!safety.sayIsSafe(s) || safety.hasBlocked(s) || safety.hasPersonalData(s) || !topicIsFit(s)) return null;
    return s.toLowerCase();
  }

  /** the language of the small line: the event's, else the message's, else by the currency */
  langOf(ev, p) {
    if (ev.lang && /^[a-z]{2}$/.test(ev.lang)) return ev.lang;
    if (ev.text && String(ev.text).replace(/#\S+/g, '').trim().length >= 3) return guessLang(ev.text);
    return p?.currency && p.currency !== 'VND' ? 'en' : 'vi';
  }

  // ---------------- a donation comes in ----------------

  onDonate(ev, now) {
    const L = this.L; const D = this.D;
    this.stats.got += 1;
    const name = this.cleanName(ev.from);
    const who = name || 'bạn';
    const p = this.normalise(ev.amount, ev.currency);
    if (!p) this.stats.refused += 1;
    const vnd = p ? p.vnd : 0;
    const tier = p ? this.tierOf(vnd) : 'tiny';
    const safeText = ev.text && !L.b.safety.hasBlocked(ev.text) && !L.b.safety.hasPersonalData(ev.text) ? ev.text : '';
    const tags = ['large', 'huge'].includes(tier) ? this.parseTags(safeText) : {};
    const lang = this.langOf({ ...ev, text: safeText }, p);
    const gag = !(D.gagNever || []).includes(tier) && L.rand() < (D.gagChance ?? 0.125);
    const item = { id: `d${++seq}`, who, named: !!name, vnd, tier, tags, lang, gag, at: now, src: ev.src || 'dev',
      amount: p ? { vi: formatAmount(p.value, p.currency, 'vi', D.symbols), en: formatAmount(p.value, p.currency, 'en', D.symbols) } : null };
    // the records and the diary at once (the show may come later)
    const R = this.live.records;
    let topFan = false;
    if (R && this.live.on('records')) {
      R.inc('donations');
      if (name && vnd > 0) { const before = R.top('topFan')?.name; R.addTotal('topFan', name, vnd); topFan = R.top('topFan')?.name === name.toLowerCase() && before !== name.toLowerCase() && ['large', 'huge'].includes(tier); }
    }
    item.topFan = topFan;
    this.live.noteJournal({ kind: 'donate', who: name, tier });
    L.b.memory.seePerson(who, now);
    L.b.memory.journal(now, { kind: 'donate_show', who, vnd, tier, gag, tags: Object.keys(tags), src: item.src });
    if (L.asleep()) { const l = this.line('asleep', { who }); L.say(l.vi, { kind: 'sleep', en: l.en }); }
    this.queue.push(item);
    L.log(`donate ${who}: ${vnd} VND (${tier}${gag ? ', gag' : ''}${Object.keys(tags).length ? `, tags ${Object.keys(tags).join(' ')}` : ''})`);
    return item;
  }

  // ---------------- the shows, one at a time ----------------

  step(now) {
    const L = this.L; const D = this.D;
    if (this.cur && L.side.request.includes(this.cur)) return;
    this.cur = null;
    if (!this.queue.length || L.asleep() || L.crisis()) return;
    const head = this.queue[0];
    if (now - head.at < (D.settleSec ?? 3) * 1000) return; // (a moment for the chat line that came with it to reach her)
    // her answers to the chat go first (a while at most)
    const chatting = L.answering || L.questions.length || L.chatter.length || L.sayQueue.length;
    if (chatting && now - head.at < (D.chatFirstMaxSec ?? 20) * 1000) return;
    const small = (x) => (x.tier === 'small' || x.tier === 'tiny') && !x.gag && !x.topFan;
    let group = [head];
    if (small(head)) {
      if (now - head.at < (D.mergeSec ?? 6) * 1000) return; // (wait a little: the ones right after it join its line)
      group = this.queue.filter((x) => small(x) && x.at - head.at <= (D.mergeSec ?? 6) * 1000 + 30e3).slice(0, D.mergeMax || 5);
      if (!group.includes(head)) group = [head];
    }
    this.queue = this.queue.filter((x) => !group.includes(x));
    const show = group.length > 1 ? this.mergedShow(group) : this.showOf(head);
    this.play(show, now);
  }

  play(show, now) {
    const L = this.L;
    const name = `donate-${show.id}`;
    L.addTree(name, show.tree);
    const entry = { tree: name, who: show.who, title: show.card, plan: true, show, at: now };
    L.side.request.push(entry);
    this.cur = entry;
    this.last = show;
    this.stats.shows += 1;
    if (show.merged) this.stats.merged += 1;
    if (show.gag) this.stats.gags += 1;
    L.log(`donate show ${show.kind} for ${show.who}: ${show.summary.join(' > ')}`);
  }

  /** a line of the data: {vi, en} filled (vi: the amount in Vietnamese words, en: in English) */
  line(key, v = {}) {
    const list = this.D.lines?.[key] || [];
    const t = list[Math.floor(this.L.rand() * list.length) % Math.max(1, list.length)] || { vi: '', en: '' };
    const vi = fill(t.vi, { ...v, amount: v.amount?.vi ?? '', item: v.item?.vi ?? '', dance: v.dance?.vi ?? '' });
    const en = fill(t.en, { ...v, amount: v.amount?.en ?? '', item: v.item?.en ?? '', dance: v.dance?.en ?? '', names: v.namesEn ?? v.names ?? '' });
    return { vi, en };
  }

  // a show: a list of steps -> a small Behavior3 tree (Activity / Act / Face / Sticker and DonateStep for the words, the page's
  // ops and the code's acts: outfit, a dish to cook); steps = [{card}|{act, sec}|{face}|{sticker}|{say: line}|{op: {...}, hold}|{run: fn}]
  build(kind, who, lang, steps, extra = {}) {
    let id = 0;
    const node = (n, args = {}) => ({ id: String(++id), name: n, desc: '', args, input: [], output: [], children: [] });
    const fns = [];
    const kids = []; const summary = [];
    for (const s of steps) {
      if (s.card) { kids.push(node('Activity', { text: s.card.vi, cam: s.cam || 'MED', mood: s.mood || 'happy' })); pairEn(s.card.vi, s.card.en); }
      else if (s.act) { kids.push(node('Act', { name: s.act, sec: s.sec || 3 })); summary.push(s.act); }
      else if (s.face) kids.push(node('Face', { name: s.face, sec: s.sec || 5 }));
      else if (s.sticker) { kids.push(node('Sticker', { kind: s.sticker })); summary.push(`sticker ${s.sticker}`); }
      else if (s.say || s.op || s.run) {
        fns.push(s);
        kids.push(node('DonateStep', { i: fns.length - 1 }));
        summary.push(s.say ? `say "${s.say.en}"` : s.op ? `${s.op.op} ${JSON.stringify({ ...s.op, op: undefined })}` : s.what || 'run');
      }
    }
    const sid = `${++seq}`;
    return { id: sid, kind, who, lang, steps: fns, summary, card: steps.find((x) => x.card)?.card?.vi || 'Cảm ơn', ...extra,
      tree: { version: '1.0.0', name: `donate-${sid}`, desc: `donate ${kind} ${who}`, root: { ...node('Sequence'), children: kids } } };
  }

  say(line, lang) { return { say: line, lang }; }

  showOf(x) {
    const D = this.D; const v = { who: x.who, amount: x.amount || { vi: '', en: '' } };
    const cards = { vi: `Nana cảm ơn ${x.who}`, en: `Nana thanks ${x.who}` };
    const steps = [];
    const dance = (id, sec, withPets) => ({ op: { op: 'dance', id, sec, ...(withPets ? { with: ['dog', 'cat'] } : {}) }, hold: sec });
    const randomDance = (party = false) => { const list = (D.dances || []).filter((d) => !!d.withPets === party); return (list[Math.floor(this.L.rand() * list.length) % Math.max(1, list.length)] || { id: null }).id; };
    const danceSec = () => { const [a, b] = D.danceSec || [10, 15]; return Math.round(a + (b - a) * this.L.rand()); };
    // the gag: busy 3 s, the pets slap her, she jumps, a sorry line (the double thank-you), an extra dance at the end
    if (x.gag) {
      steps.push({ card: { vi: 'Nana đang mải làm…', en: 'Nana is busy…' }, cam: 'MED', mood: 'calm' }, { say: this.line('gagBusy', v) }, { act: 'home_pick', sec: 3 },
        { op: { op: 'pet_slap', target: 'nana', by: ['cat', 'dog'] }, hold: 1.5 }, { act: 'life_shock', sec: 2 }, { sticker: 'startled' }, { say: this.line('gagOuch', v) });
    }
    steps.push({ face: 'love', sec: 5 }, { sticker: 'loving' });
    if (x.tier === 'tiny' || !x.amount) {
      steps.push({ card: cards, cam: 'MED' }, { say: this.line('tiny', v) }, { act: 'life_wave', sec: 3 });
    } else if (x.tier === 'small') {
      steps.push({ card: cards, cam: 'MED' }, { say: this.line('small', v) }, { act: 'life_wave', sec: 3 }, { op: { op: 'fx', kind: 'hearts', sec: 3 } });
    } else if (x.tier === 'medium') {
      steps.push({ card: { vi: `Nana nhảy tặng ${x.who}`, en: `Nana dances for ${x.who}` }, cam: 'WIDE' }, { say: this.line('medium', v) },
        { op: { op: 'fx', kind: 'confetti', sec: 4 } }, dance(randomDance(), danceSec()), { op: { op: 'fx', kind: 'sparkles', sec: 3 } }, { act: 'life_cheer', sec: 3 });
    } else if (x.tier === 'large') {
      steps.push({ card: { vi: `Quà của ${x.who}`, en: `A gift from ${x.who}` }, cam: 'WIDE' }, { say: this.line('large', v) }, { op: { op: 'fx', kind: 'sparkles', sec: 4 } });
      const t = x.tags || {};
      const chose = t.hat || t.scarf || t.dance || t.danceAny || t.cook;
      if (!chose) { steps.push({ say: this.line('pick', v) }); t.dance = randomDance(); }
      if (t.hat || t.scarf) steps.push(this.outfitStep(x, t, v));
      if (t.dance || t.danceAny) { const id = t.dance || randomDance(); steps.push({ say: this.line('dance', { ...v, dance: D.danceNames?.[id] || { vi: id, en: id } }) }, dance(id, danceSec())); }
      if (t.cook) steps.push(this.cookStep(x, t.cook, v));
      steps.push({ act: 'life_cheer', sec: 3 });
    } else { // huge: the big show
      const t = x.tags || {};
      steps.push({ card: { vi: `Hội lớn cho ${x.who}`, en: `A big party for ${x.who}` }, cam: 'WIDE' }, { say: this.line('huge', v) }, { op: { op: 'fx', kind: 'fireworks', sec: 6 } },
        this.outfitStep(x, { hat: t.hat || 'holiday', scarf: t.scarf || 'red' }, v, true), dance(randomDance(true), 15, true),
        { op: { op: 'fx', kind: 'confetti', sec: 5 } });
      if (t.cook) steps.push(this.cookStep(x, t.cook, v));
      steps.push({ act: 'life_cheer', sec: 3 });
    }
    if (x.topFan) steps.push({ say: this.line('topFan', { who: x.who }) }); // (the top fan's name changes: said once, for a large gift or more)
    if (x.gag) steps.push({ say: this.line('gagMore', v) }, dance(randomDance(), 10));
    return this.build(x.tier, x.who, x.lang, steps, { gag: x.gag, item: x });
  }

  mergedShow(group) {
    const names = group.map((x) => x.who);
    const v = { names: joinVi(names), namesEn: joinEn(names) };
    const steps = [{ face: 'love', sec: 5 }, { sticker: 'loving' }, { card: { vi: `Nana cảm ơn ${joinVi(names)}`, en: `Nana thanks ${joinEn(names)}` }, cam: 'MED' },
      { say: this.line('merge', v) }, { act: 'life_wave', sec: 3 }, { op: { op: 'fx', kind: 'hearts', sec: 4 } }];
    // the small line: the language most of them wrote in
    const langs = group.map((x) => x.lang); const lang = langs.sort((a, b) => langs.filter((y) => y === b).length - langs.filter((y) => y === a).length)[0];
    return this.build('merged', joinVi(names), lang, steps, { merged: true, items: group });
  }

  outfitStep(x, t, v, quiet = false) {
    const D = this.D;
    const item = t.scarf ? D.itemNames?.[t.scarf] : D.itemNames?.[t.hat];
    return { what: `wear ${t.hat || '-'} ${t.scarf || '-'}`, run: () => { this.live.outfit?.vote({ ...(t.hat ? { hat: t.hat } : {}), ...(t.scarf ? { scarf: t.scarf } : {}) }, this.L.now()); return true; },
      ...(quiet ? {} : { sayAfter: this.line('outfit', { ...v, item: item || { vi: 'bộ mới', en: 'a new look' } }) }) };
  }

  cookStep(x, dish, v) {
    return { what: `cook ${dish}`, sayAfter: this.line('cook', { ...v, dish }), run: () => {
      const L = this.L; const h = L.hour();
      const id = h < 13 ? 'cook-lunch' : 'cook-dinner';
      L.planJob({ id, topic: dish, title: `Nấu ${dish} cho ${x.who}`, titleEn: `Cooking ${toEn(dish) || 'a special dish'} for ${x.who}` }, x.who, 'donate');
      return true;
    } };
  }

  /** the DonateStep node: step i of the show of this side request -> 'success' | 'running' */
  runStep(owner, i) {
    const L = this.L; const show = owner?.side?.show; const s = show?.steps?.[i];
    if (!s) return 'success';
    const now = L.now();
    const st = (s.st ||= {});
    if (st.until) return now >= st.until ? 'success' : 'running';
    if (s.run && !st.ran) { st.ran = true; s.run(); if (s.sayAfter) { s.say = s.sayAfter; } }
    if (s.op && !st.sent) { st.sent = true; this.live.send({ ...s.op }); if (s.hold) { st.until = now + s.hold * 1000; return 'running'; } }
    if (s.say && !st.said) {
      st.first ||= now;
      const lang = show.lang || 'vi';
      if (L.say(s.say.vi, { kind: 'event', en: s.say.en, subLang: lang, again: true })) st.said = true;
      else if (now - st.first < 8000) return 'running'; // (no room for words yet: a little later)
    }
    return 'success';
  }
}

// (owner 20/12: "the brain must know the home") Her wardrobe, her dances and her pets as skills the code routes by itself
// (no model call): "đổi nón đi", "thay đồ đi", "mặc áo mưa", "nhảy điệu gà", "vuốt mèo", "ôm chó", "pet the cat",
// "vắt sữa bò", "cho cừu ăn". The page's own lists (stage/data/perform.json: the wardrobe's items and slots, the 10 dances,
// the fx kinds) are the ONLY items and dances there are; the viewers' words are data (bt-perform.json).
// Wear: what she wears is one state here (the layer's `wear`), a slot each (hat, neck, outfit): her own picks of the
// weather (live/outfit.js feeds `auto`), a viewer's choice (holds the live day, kept in memory: a brain restart keeps it)
// and in bed nothing on her head. It is sent to the page as `wear {item, slot}` ops (the page's form, PERFORM-OPS.md),
// three at a time (outfit, hat, neck) whenever it changes, and again on hello (a page reload starts in her own clothes).
import fs from 'node:fs';
import path from 'node:path';
import { BRAIN_DIR } from '../config.js';
import { plain } from './replies.js';
import { liveDate } from './live/flavour.js';
import { normalize, guessLang } from '../util.js';
import { checkPlan } from './skills.js';
import { animalAsleep } from './places.js';

const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
/** the page's list (stage/data/perform.json): wardrobe [{id, slot, vi, en, with}], dances [{id, vi, en, sec}], fx [{kind, sec}] */
export const PAGE = readJson(path.join(BRAIN_DIR, '..', 'stage', 'data', 'perform.json'), { wardrobe: [], dances: [], fx: [] });
/** the viewers' words and the lines (bt-perform.json) */
export const ASKS = readJson(path.join(BRAIN_DIR, 'bt-perform.json'), { wear: { verbs: [], off: [], plain: [], slots: {}, items: {}, pick: {} }, dance: { words: [], ids: {} }, pets: {}, ride: [], farm: [], lines: {} });
export const PERFORM_LINES = ASKS.lines || {};

export const SLOTS = ['outfit', 'hat', 'neck'];
export const ITEMS = new Map(PAGE.wardrobe.map((w) => [w.id, w]));
export const DANCES = new Map(PAGE.dances.map((d) => [d.id, d]));
export const FX = (PAGE.fx || []).map((f) => f.kind);
export const itemName = (id, lang = 'vi') => { const w = ITEMS.get(id); return w ? (lang === 'en' ? w.en : w.vi).toLowerCase() : ''; };
export const danceName = (id, lang = 'vi') => { const d = DANCES.get(id); return d ? (lang === 'en' ? d.en : d.vi) : ''; };

const pad = (s) => ` ${plain(s).replace(/['’]/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim()} `;
const any = (p, list) => (list || []).some((k) => p.includes(` ${k} `));
const alt = (list) => (list || []).map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).sort((a, b) => b.length - a.length).join('|');
const FILL = '(?:cai |bo |mot |sang |qua |lai |len |ra |di |the |a |an |your |on |into |some |nana |chiec |doi |tam )*';
const QUESTION = /(\?\s*$)/;
const Q_END = / (chua|khong|ko|hong|hem|ha|a|sao|nhi|vay|the|ne)\s*$/;
const POLITE = / (di|nha|nhe|nhen|nghen|gium|dum|voi|please|pls|plz|now)\s*$/;
const ASKING = /^ ?(can|could|will|would) you /;
const PET_ANIMAL = { cat: { vi: 'mèo', en: 'cat', job: 'farm-cat' }, dog: { vi: 'cún', en: 'dog', job: 'farm-dog' } };
const FARM_NAME = { cow: { vi: 'bò', en: 'cow', what: 'vắt sữa bò', whatEn: 'milk the cow' }, sheep: { vi: 'cừu', en: 'sheep', what: 'cho cừu ăn', whatEn: 'feed the sheep' } };

/** Is it an ask, not a question about it? */
function asking(raw, p) {
  if (ASKING.test(p)) return true;
  return !(QUESTION.test(String(raw)) || (Q_END.test(p) && !POLITE.test(p)));
}
/** an imperative: "…đi / nha / please", "can you …", or the verb first ("Nana ơi, đổi nón", "wear a hat") */
const LEAD = '(?:(?:nana|oi|chi|be|vay|thi|hay|gio|please|pls|now|ok|okay|lets|let s|di|thu|giup|minh|tui|em) )*';
const imperative = (p, verbs) => POLITE.test(p) || ASKING.test(p) || new RegExp(`^ ${LEAD}(?:${alt(verbs)}) `).test(p);

/**
 * What a viewer's line asks of her wardrobe, her dances or her pets -> null or
 *   { kind: 'wear', item (an id, or null: that slot off), slot, pick?: slot (any item of it but the one on), plain?: true }
 *   { kind: 'dance', id (or null: one of hers) }
 *   { kind: 'pet', animal: 'cat'|'dog', how: 'pet'|'play' }
 *   { kind: 'farm', animal, job? , act? }
 *   { kind: 'ride' }
 */
export function performAsk(text) {
  const raw = String(text || '');
  const n = ` ${normalize(raw).replace(/[^\p{L}\p{N}']+/gu, ' ').trim()} `;
  // (false friends: "thấy áo đẹp" is not "thay áo", "đợi" is not "đổi") the accented words that plain to a verb are taken out first
  const p = pad((ASKS.falseFriends || []).reduce((a, w) => a.replaceAll(` ${w} `, ' _ '), n));
  if (p.trim().length < 2 || !asking(raw, p)) return null;
  const W = ASKS.wear; const P = ASKS.pets || {};
  if (any(p, ASKS.ride)) return { kind: 'ride' };
  for (const f of ASKS.farm || []) if (any(p, f.words) && imperative(p, f.words)) return { kind: 'farm', animal: f.animal, ...(f.job ? { job: f.job } : {}), ...(f.act ? { act: f.act } : {}) };
  // the pets: a verb, little words, the animal ("vuốt con mèo", "ôm bé cún", "pet the cat"); play = their job
  for (const [how, verbs] of [['play', P.play], ['pet', P.verbs]]) {
    const re = new RegExp(` (?:${alt(verbs)}) (?:(?:${alt(P.little)}) )*(${alt([...(P.cat || []), ...(P.dog || [])])}) `);
    const m = re.exec(p);
    if (m && imperative(p, verbs)) return { kind: 'pet', animal: (P.cat || []).includes(m[1]) ? 'cat' : 'dog', how };
  }
  // (owner 20/12 live: "Đồ khác đi" was not routed) "another outfit / different hat": an item of the slot that is not on her now
  {
    const AG = W.again || {};
    const short = p.trim().split(/\s+/).length <= 6;
    const ok = imperative(p, [...W.verbs, ...W.off, 'doi', 'thay']) || short;
    if (ok) {
      if (any(p, AG.hat)) return { kind: 'wear', pick: 'hat', slot: 'hat', again: true };
      if (any(p, AG.outfit)) return { kind: 'wear', pick: 'outfit', slot: 'outfit', again: true };
      if (any(p, AG.any)) return { kind: 'wear', pick: null, slot: null, again: true, any: true }; // (the slot she changed last, decided in onPerformAsk)
    }
  }
  // the wardrobe: a verb right before an item or a slot word ("đổi nón", "mặc áo mưa", "đội mũ len", "thay đồ", "wear a hat")
  const verbs = [...W.verbs, ...W.off];
  if (any(p, W.plain) && imperative(p, [...verbs, ...W.plain])) return { kind: 'wear', item: null, slot: null, plain: true };
  if (imperative(p, verbs)) {
    const items = Object.entries(W.items || {}).filter(([id]) => ITEMS.has(id));
    const itemBy = (vs) => items.find(([, words]) => new RegExp(` (?:${alt(vs)}) ${FILL}(?:${alt(words)}) `).test(p))?.[0] || null;
    const slotBy = (vs) => SLOTS.find((s) => new RegExp(` (?:${alt(vs)}) ${FILL}(?:${alt(W.slots?.[s])}) `).test(p)) || null;
    const id = itemBy(W.verbs);
    if (id) return { kind: 'wear', item: id, slot: ITEMS.get(id).slot };
    const slot = slotBy(W.verbs);
    if (slot) return { kind: 'wear', pick: slot, slot };
    const off = itemBy(W.off);
    if (off && ITEMS.get(off).slot !== 'outfit') return { kind: 'wear', item: null, slot: ITEMS.get(off).slot, was: off };
    const offSlot = slotBy(W.off);
    if (offSlot === 'hat' || offSlot === 'neck') return { kind: 'wear', item: null, slot: offSlot }; // ("cởi đồ": never a route)
  }
  // a dance: one of her dance words (with accents: "mưa" is rain, "nhay" may be a jump), by name or any
  if (any(n, ASKS.dance?.words) && (imperative(p, ASKS.dance.words.map((w) => plain(w))) || / (cho|for) /.test(p))) {
    const named = Object.entries(ASKS.dance.ids || {}).find(([d, words]) => DANCES.has(d) && any(p, words));
    return { kind: 'dance', id: named ? named[0] : null };
  }
  return null;
}

/** an item of the slot for "đổi nón đi": not the one she wears, the rain things only in the rain */
export function pickItem(slot, worn, rand = Math.random) {
  const list = (ASKS.wear.pick?.[slot] || PAGE.wardrobe.filter((w) => w.slot === slot).map((w) => w.id)).filter((id) => ITEMS.has(id) && id !== worn?.[slot]);
  return list.length ? list[Math.floor(rand() * list.length) % list.length] : null;
}

// the weather outfit's old words (live/outfit.js, the polls, the donations) -> the page's items
const HAT_OF = { straw: 'straw_hat', wool: 'wool_hat', holiday: 'santa_hat' };
// (live check 20/12) one scarf a colour (the polls', the donations' and the weather's words: protocol.js WEAR_COLOURS)
const SCARF_OF = { red: 'scarf_red', pink: 'scarf_pink', brown: 'scarf_brown', yellow: 'scarf_yellow', green: 'scarf_green', blue: 'scarf_blue', white: 'scarf_white' };
/** {hat: straw|wool|holiday|none, scarf: colour|none, coat: raincoat|none} -> {outfit, hat, neck} (item ids or null) */
export function itemsOf(set = {}) {
  const sc = SCARF_OF[set.scarf]; // (an older page list without that colour: the red one)
  const out = { outfit: set.coat === 'raincoat' ? 'raincoat' : null, hat: HAT_OF[set.hat] || null, neck: sc ? (ITEMS.has(sc) ? sc : 'scarf_red') : null };
  if (out.outfit === 'raincoat' && !out.hat) out.hat = 'rain_hat';
  return out;
}

/** What she wears: one state, the page told when it changes. */
export class Wear {
  constructor(layer) {
    this.L = layer;
    this.auto = null;   // the weather's set (live/outfit.js), {outfit, hat, neck}
    this.sent = null;
    this.sends = 0;
  }
  get meta() { return this.L.b.memory.meta; }
  /** a viewer's choice of today (the live day), {hat?, neck?, outfit?, who, at} */
  chosen(now = this.L.now()) { const c = this.meta.wear; return c && c.date === liveDate(now) ? c : null; }
  /** the set she wears now: the viewer's choice over the weather's; the raincoat on a rain job; nothing on her head in bed */
  current(now = this.L.now()) {
    const a = this.auto || { outfit: null, hat: null, neck: null };
    const c = this.chosen(now) || {};
    const set = {};
    for (const s of SLOTS) set[s] = s in c ? c[s] : a[s];
    if (a.outfit === 'raincoat') { // (a rain job: the raincoat over her choice while it runs)
      set.outfit = 'raincoat'; if (!('hat' in c) || !c.hat) set.hat = a.hat || 'rain_hat'; }
    if (this.L.asleep()) { set.hat = null; set.outfit = null; }
    for (const s of SLOTS) if (set[s] && !ITEMS.has(set[s])) set[s] = null;
    return set;
  }
  /** the weather outfit (live/outfit.js) */
  setAuto(items) { this.auto = items; this.step(this.L.now()); }
  /** a viewer's (or a donation's) choice: an item (its outfit brings its hat / scarf), or null = that slot off, or plain (her own clothes) */
  choose({ item = null, slot = null, plain: own = false, who = null } = {}, now = this.L.now()) {
    const date = liveDate(now);
    const c = own ? { date, outfit: null, hat: null, neck: null } : { ...(this.chosen(now) || {}), date };
    if (!own && item && ITEMS.has(item)) {
      const w = ITEMS.get(item);
      c[w.slot] = item;
      if (w.slot === 'outfit') for (const x of w.with || []) { const ws = ITEMS.get(x)?.slot; if (ws) c[ws] = x; }
    } else if (!own && slot && SLOTS.includes(slot)) c[slot] = null;
    if (!own) c.last = (item && ITEMS.get(item)?.slot) || slot || c.last || null;
    c.who = who; c.at = now;
    this.meta.wear = c;
    this.L.b.memory.save?.();
    this.step(now);
    return this.current(now);
  }
  step(now) {
    const set = this.current(now);
    const k = JSON.stringify(set);
    if (k === this.sent) return false;
    this.sent = k;
    for (const s of SLOTS) this.L.light({ op: 'wear', item: set[s], slot: s });
    this.sends += 1;
    this.L.log(`wear ${k}`);
    return true;
  }
  onHello() { this.sent = null; this.step(this.L.now()); } // (always all three slots: a page of the brain before a restart may still have a raincoat on)
}

/** the skills list's part for the model (skills.js): short */
export function performSkills(wearing = null) {
  const bySlot = (s) => PAGE.wardrobe.filter((w) => w.slot === s).map((w) => `${w.id} ${w.vi}`).join(', ');
  return {
    wardrobe: { hat: bySlot('hat'), neck: bySlot('neck'), outfit: bySlot('outfit'), note: 'step kind wear, item = id or "none" (her own clothes); a puff hides the change, she spins' },
    dances: PAGE.dances.map((d) => `${d.id} ${d.vi}`).join(', '),
    fx: FX.join(', '),
    ...(wearing ? { wearing } : {}),
  };
}

/**
 * The code's answer to a perform ask (layer.onChat): a line now, the act as a side tree (her job pauses), or a job.
 * -> true when handled.
 */
export function onPerformAsk(L, rec, pa, now) {
  pa = { ...pa };
  const who = rec.ev.from; const text = rec.ev.text || '';
  const en = (L.langOf ? L.langOf(rec) : guessLang(text)) === 'en';
  const say = (key, vars = {}) => {
    const k = en && L.lines(`${key}.en`).length ? `${key}.en` : key;
    return L.say(L.pickLine(k, { vars: { who, ...vars }, kind: 'reply' }), { kind: 'reply', pri: 2, who });
  };
  const D = L.director;
  const run = (raw, trigger) => {
    if (!D.canChange(now) || L.side.request.length >= 2) return false;
    const r = checkPlan(raw, { layer: L, who, allowJob: false, asked: true });
    if (!r.ok) { L.log(`perform plan refused: ${r.why}`); return false; }
    D.reflex(now, { sticker: 'happy' });
    D.run(r.plan, { who, source: 'code', trigger });
    return true;
  };
  L.journal(now, { kind: 'chat_perform', who, what: pa.kind, item: pa.item || pa.id || pa.animal || undefined });
  if (pa.kind === 'dance') {
    // the dance itself is the request's (its limits: one in 10 min, a cheerful no after one, the calm after a crisis)
    const req = { kind: 'perform', title: 'Múa cho người xem', act: 'life_dance', short: true, wish: null, topic: normalize(text), dance: pa.id };
    L.onRequest(rec, req, now);
    return true;
  }
  if (pa.kind === 'wear') {
    const worn = L.wear.current(now);
    const lang = en ? 'en' : 'vi';
    if (pa.plain) { say('wear.plain'); L.wear.choose({ plain: true, who }, now); D.sticker('happy', now); return true; }
    if (pa.item === null && pa.slot) {
      const was = worn[pa.slot];
      if (!was) { say('wear.already', { item: lang === 'en' ? 'my own look' : 'đồ quen' }); return true; }
      say('wear.off', { item: itemName(was, lang) }); L.wear.choose({ item: null, slot: pa.slot, who }, now); return true;
    }
    if (pa.any) { // "cái khác đi": only right after she changed something (else it is not about clothes)
      const c = L.wear.chosen(now);
      if (!c || now - (c.at || 0) > 15 * 60e3) return false;
      pa = { ...pa, pick: c.last || 'outfit', slot: c.last || 'outfit' };
    }
    const item = pa.item || pickItem(pa.pick, worn, L.rand);
    if (!item) return false;
    if (worn[ITEMS.get(item).slot] === item) { say('wear.already', { item: itemName(item, lang) }); D.sticker('smug', now); return true; }
    const line = L.pickLine(en && L.lines('wear.go.en').length ? 'wear.go.en' : 'wear.go', { vars: { who, item: itemName(item, lang) }, kind: 'reply' });
    // on camera: sparkles, a spin, the puff hides the change, confetti, a cheer (her job pauses, goes on after)
    const ok = run({ can: true, say: line, card: `Nana thay đồ cho ${who}`, cardEn: `Nana dresses up for ${who}`, steps: [{ fx: 'sparkles', sec: 3 }, { dance: 'twirl', sec: 4 }, { wear: item }, { fx: 'confetti', sec: 4 }, { act: 'life_cheer', sec: 3, face: 'happy' }, { sticker: 'smug' }] }, 'wear');
    if (!ok) { L.say(line, { kind: 'reply', pri: 2, who }); L.wear.choose({ item, who }, now); } // (busy: changed where she stands)
    return true;
  }
  if (pa.kind === 'pet') {
    const A = PET_ANIMAL[pa.animal];
    if (pa.how === 'play' && L.jobs.some((j) => j.id === A.job)) {
      say('pet.play', { pet: A.vi, petEn: A.en });
      L.planJob({ id: A.job }, who, 'code');
      return true;
    }
    const line = L.pickLine(en && L.lines(`pet.${pa.animal}.en`).length ? `pet.${pa.animal}.en` : `pet.${pa.animal}`, { vars: { who }, kind: 'reply' });
    // (live check 20/12: she hugged air on the porch, the dog was out in the yard) the pet is called to her side first (the
    // page's pet_call: it trots over the walk grid wherever it is), she waits for it, then the hug
    const steps = [{ call: pa.animal }, { act: 'life_hug_pet', sec: 8, face: 'love' }, { sticker: 'loving' }];
    if (!run({ can: true, say: line, card: `Nana vuốt ${A.vi} cho ${who}`, cardEn: `Nana pets the ${pa.animal} for ${who}`, steps }, 'pet')) L.say(line, { kind: 'reply', pri: 2, who });
    return true;
  }
  if (pa.kind === 'farm') {
    const F = FARM_NAME[pa.animal] || { vi: pa.animal, en: pa.animal, what: pa.animal, whatEn: pa.animal };
    if (animalAsleep(L.hour())) { say('farm.ask.asleep', { animal: F.vi, animalEn: F.en }); return true; }
    if (pa.act) {
      const line = L.pickLine(en ? 'farm.ask.pat.en' : 'farm.ask.pat', { vars: { who }, kind: 'reply' });
      if (!run({ can: true, say: line, card: `Nana vuốt ${F.vi} cho ${who}`, steps: [{ act: pa.act, sec: 10, face: 'love' }, { sticker: 'loving' }] }, 'farm')) L.say(line, { kind: 'reply', pri: 2, who });
      return true;
    }
    if (pa.job && L.jobs.some((j) => j.id === pa.job)) { say('farm.ask.go', { what: F.what, whatEn: F.whatEn }); L.planJob({ id: pa.job }, who, 'code'); return true; }
    return false;
  }
  if (pa.kind === 'ride') { // (live pets off: the dog-ride job straight)
    if (!L.jobs.some((j) => j.id === 'dog-ride')) return false;
    say('ride.go'); L.planJob({ id: 'dog-ride' }, who, 'code');
    return true;
  }
  return false;
}

/**
 * (owner 20/12 live: the reply model said "Nana thay liền nè" and nothing was scheduled) A promise in the model's line:
 * "xong ly trà là Nana thay đồ", "chút nữa Nana nhảy cho nè" -> the perform ask it promises ({kind, ...} as performAsk), else null.
 * `bad`: the line names a wardrobe item she does not have ("đồ ngủ"): the layer swaps the line (bt-perform.json lines wear.later).
 * Past / negated / liking lines ("Nana đang mặc", "không thay", "Nana thích mũ len") are no promise.
 */
export function promiseOf(line) {
  const raw = String(line || '');
  const p = pad(raw);
  if (p.trim().length < 4) return null;
  const PR = ASKS.promise || {};
  if (any(p, PR.not)) return null;
  const bad = any(p, ASKS.wear.unknownItems);
  const verb = any(p, ASKS.wear.verbs);
  if (!(any(p, PR.cues) || (bad && verb))) return null;
  const pa = performAsk(`${raw.replace(/[?!]+/g, '.')} đi`);
  if (!pa) return null;
  return { pa, bad: bad && pa.kind === 'wear' };
}

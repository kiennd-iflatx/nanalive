// Fun picks (owner 20/12, "Gà mái bốc quẻ" and the like): a viewer asks a small question ("chọn đáp án A B C hay D", "có
// nên … không", "hôm nay mình may mắn không", "ăn gì bây giờ"), Nana acts it out on camera (a side tree: the hens peck, she
// counts on her fingers, the cat picks, a card from the recipe box) and gives ONE answer, the same for that viewer all day
// (a hash of the viewer, the Vietnam date and the pick). Pre-written funny lines, never serious advice; a serious question
// (health, money, a real decision: data `serious`) goes the normal gentle way. No model call.
// Everything is DATA (bt-picks.json): the trigger phrases (plain, no accents), the choices, the tree, the lines (vi / en).
// Adding a pick = an entry there + its tree (brain/trees/pick-*.json, ending with Say pick.result). Here only the rules.
import fs from 'node:fs';
import path from 'node:path';
import { plain } from '../replies.js';
import { dayAt } from '../../../../app/src/live-clock.js';
import { guessLang } from '../../util.js';

const pad = (s) => ` ${plain(s).replace(/'/g, '').replace(/[^a-z0-9]+/g, ' ').trim()} `;
const hit = (p, words = []) => words.some((w) => p.includes(` ${plain(w).replace(/[^a-z0-9]+/g, ' ').trim()} `));

/** a deterministic 0..1 of a string (FNV-1a) */
export function hash01(s) {
  let h = 2166136261;
  for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967296;
}

export class Picks {
  constructor(live) {
    this.live = live; this.L = live.L;
    const f = path.resolve(live.base, live.S.picksFile || 'bt-picks.json');
    this.data = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : { picks: [], serious: [] };
    this.list = (this.data.picks || []).filter((p) => p.enabled !== false);
  }

  mem() { const m = this.L.b.memory.meta; if (!m.livePicks || typeof m.livePicks !== 'object') m.livePicks = {}; return m.livePicks; }

  /** the choices of a pick: its own list, or the dishes she knows (recipes in knowledge/, the cook / bake jobs' topics) */
  options(pk) {
    if (Array.isArray(pk.options) && pk.options.length) return pk.options;
    if (pk.optionsFrom === 'recipes') {
      const dir = path.resolve(this.L.cfg.paths.knowledge || '', 'recipes');
      const own = fs.existsSync(dir) ? fs.readdirSync(dir).filter((x) => x.endsWith('.json')).map((x) => { try { return JSON.parse(fs.readFileSync(path.join(dir, x), 'utf8')).title; } catch { return null; } }).filter(Boolean) : [];
      const topics = this.L.jobs.filter((j) => /^(cook|bake)$/.test(j.tree)).flatMap((j) => j.topics || []);
      return [...new Set([...own, ...topics].map((x) => String(x).toLowerCase()))].sort();
    }
    return [];
  }

  /** the pick of `who` today for a pick (the same all day) */
  choose(pk, who, now) {
    const opts = this.options(pk);
    if (!opts.length) return null;
    return opts[Math.floor(hash01(`${String(who).toLowerCase()}|${dayAt(now, 'real')}|${pk.id}`) * opts.length) % opts.length];
  }

  /** which pick a line asks for (null: none, or a serious question that goes the gentle way) */
  match(text) {
    const p = pad(text);
    if (hit(p, this.data.serious)) return null;
    return this.list.find((pk) => hit(p, pk.triggers) && !hit(p, pk.notIf)) || null;
  }

  line(pk, slot, lang, vars) {
    const set = pk.lines?.[slot]; if (!set) return null;
    const list = (lang === 'en' && set.en?.length ? set.en : set.vi) || [];
    if (!list.length) return null;
    return this.L.pickLine(list, { vars, kind: 'reply' });
  }

  // a chat line -> true when it was a pick (or its follow-up) and was answered
  onChat(who, text, now) {
    const L = this.L;
    const lang = (L.viewerLang?.(who) || guessLang(text)) === 'en' ? 'en' : 'vi';
    const p = pad(text);
    const mine = this.mem()[who];
    // the next days: "trúng rồi" / "trật rồi" after a pick with a follow-up
    if (mine && now - mine.at < (this.data.followDays || 3) * 864e5) {
      const pk = this.list.find((x) => x.id === mine.id);
      for (const k of ['right', 'wrong']) {
        if (pk?.follow?.[k] && hit(p, pk.follow[k].words)) {
          const set = pk.follow[k]; const list = (lang === 'en' && set.en?.length ? set.en : set.vi) || [];
          L.say(L.pickLine(list, { vars: { who, pick: mine.pick }, kind: 'reply' }), { kind: 'reply', pri: 3, who });
          L.light({ op: 'face', name: k === 'right' ? 'happy' : 'sad', sec: 4 });
          delete this.mem()[who]; L.b.memory.save();
          L.journal(now, { kind: 'pick_follow', who, id: pk.id, how: k });
          if (k === 'right' && pk.tree === 'pick-hens' && this.live.on('records')) this.live.records.inc('henPickCorrect'); // (the viewer says the hen guessed right: a record)
          return true;
        }
      }
    }
    const pk = this.match(text);
    if (!pk) return false;
    return this.play(pk, who, lang, now);
  }
  /** (brain intent) a pick by its id or entry -> true (answered) */
  play(pkOrId, who, lang, now) {
    const L = this.L;
    const pk = typeof pkOrId === 'string' ? this.list.find((x) => x.id === pkOrId) : pkOrId;
    if (!pk) return false;
    const mine = this.mem()[who];
    const pick = this.choose(pk, who, now);
    if (!pick) return false;
    const vars = { who, pick };
    const today = dayAt(now, 'real');
    // the same ask again today: the same answer, no act again ("Gà nói rồi mà…")
    if (mine && mine.id === pk.id && mine.day === today) {
      L.say(this.line(pk, 'again', lang, vars) || this.line(pk, 'result', lang, vars), { kind: 'reply', pri: 3, who });
      L.heard(now);
      L.journal(now, { kind: 'pick_again', who, id: pk.id });
      return true;
    }
    this.mem()[who] = { id: pk.id, pick, day: today, at: now }; L.b.memory.save();
    const ack = this.line(pk, 'ack', lang, vars);
    if (ack) L.say(ack, { kind: 'reply', pri: 3, who });
    L.light({ op: 'face', name: 'happy', sec: 4 });
    // on camera: the pick's tree as a viewer's short request (after the beat in her hands); too many waiting: the words only
    if (pk.tree && L.data.has(pk.tree) && L.side.request.length < 2 && !L.asleep()) {
      L.side.request.push({ tree: pk.tree, who, title: pk.title || pk.id, vars, pick: { id: pk.id, lang }, at: now });
    } else {
      L.say(this.line(pk, 'result', lang, vars), { kind: 'reply', pri: 3, who });
    }
    L.journal(now, { kind: 'pick', who, id: pk.id, pick });
    return true;
  }

  /** the dynamic bank keys of the pick trees: pick.result / pick.cat / pick.offer of the pick being played */
  dynamicLines(key) {
    const item = this.L.side.request[0];
    if (!item?.pick) return null;
    const pk = this.list.find((x) => x.id === item.pick.id);
    if (!pk) return [];
    const slot = key.slice('pick.'.length);
    const set = pk.lines?.[slot];
    if (!set) return [];
    if (slot === 'offer' && this.L.rand() >= (pk.offerChance ?? 0.5)) return [];
    const list = (item.pick.lang === 'en' && set.en?.length ? set.en : set.vi) || [];
    return list;
  }
}

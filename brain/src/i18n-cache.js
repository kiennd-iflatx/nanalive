// Lazy translation cache (owner 20/12): the bank has English for every line but ja/ko/zh/ru/es only on demand. A line shown
// with a sub-language outside {vi, en} is looked up in data/i18n-cache/<lang>.json (key = the Vietnamese source with its
// {placeholders}); a miss shows no sub line now and queues the English template for a cheap-model batch (Haiku, <= batchMax
// lines per call, <= maxCallsPerHour calls, <= dailyUsd a day, and never over the brain's own daily budget). Next time: a hit.
import fs from 'node:fs';
import path from 'node:path';
import { matchSource } from './i18n.js';
import { dayStamp } from './util.js';

const holes = (s) => [...new Set(String(s).match(/\{\w+\}/g) || [])].sort().join();
const fill = (tpl, vals) => Object.entries(vals).reduce((t, [k, v]) => t.replaceAll(`{${k}}`, v), tpl);
export const DEFAULTS = { enabled: true, batchMax: 40, minBatch: 8, maxWaitSec: 90, maxCallsPerHour: 12, dailyUsd: 0.15, queueMax: 400 };

export class TransCache {
  /** opts: { dir, cfg (i18n.translate), cost (CostMeter), mind: () => mind, now: () => ms, log } */
  constructor({ dir, cfg = {}, cost = null, mind = null, now = Date.now, log = () => {} } = {}) {
    this.dir = dir; this.cfg = { ...DEFAULTS, ...cfg }; this.cost = cost; this.mind = mind; this.now = now; this.log = log;
    this.data = {}; this.queue = new Map(); this.calls = []; this.busy = false; this.dirty = new Set();
    this.stats = { hit: 0, miss: 0, calls: 0, usd: 0, stored: 0, rejected: 0, held: 0 };
    this.spent = { day: null, usd: 0 };
  }
  file(lang) { return path.join(this.dir, `${lang}.json`); }
  table(lang) {
    if (!this.data[lang]) { try { this.data[lang] = JSON.parse(fs.readFileSync(this.file(lang), 'utf8')); } catch { this.data[lang] = {}; } }
    return this.data[lang];
  }
  save() {
    if (!this.dir) return;
    fs.mkdirSync(this.dir, { recursive: true });
    for (const l of this.dirty) fs.writeFileSync(this.file(l), JSON.stringify(this.table(l), null, 1));
    this.dirty.clear();
  }
  /** The text in lang, or null (and queued) when not known yet. */
  get(text, lang) {
    if (!this.cfg.enabled || !lang || lang === 'vi' || lang === 'en') return null;
    const m = matchSource(text); if (!m) return null;
    const tpl = this.table(lang)[m.key];
    if (tpl) { this.stats.hit += 1; return fill(tpl, m.vals); }
    this.stats.miss += 1;
    const id = `${lang}\n${m.key}`;
    if (!this.queue.has(id)) {
      if (this.queue.size >= this.cfg.queueMax) this.queue.delete(this.queue.keys().next().value);
      this.queue.set(id, { lang, key: m.key, en: m.en, at: this.now() });
    }
    return null;
  }
  /** Remember a translation the model gave with a line (the AI path): text is the filled Vietnamese, sub its translation. */
  put(text, lang, sub) {
    if (!lang || lang === 'vi' || lang === 'en' || !sub) return;
    const m = matchSource(text); if (!m || Object.keys(m.vals).length) return; // only fixed lines can be stored back without guessing
    this.table(lang)[m.key] = String(sub); this.dirty.add(lang); this.queue.delete(`${lang}\n${m.key}`); this.stats.stored += 1;
  }
  usdToday(now) { const d = dayStamp(now); if (this.spent.day !== d) this.spent = { day: d, usd: 0 }; return this.spent.usd; }
  /** May a call go out now? (the shared daily budget, our own cap, the hourly call count) */
  allowed(now) {
    this.calls = this.calls.filter((t) => now - t < 3600e3);
    if (this.calls.length >= this.cfg.maxCallsPerHour) return false;
    if (this.usdToday(now) >= this.cfg.dailyUsd) return false;
    if (this.cost?.overBudget(now)) return false;
    return true;
  }
  /** One batch when enough lines wait (or the oldest waited long); the language with most waiting goes first. -> a promise or null. */
  pump(now = this.now()) {
    if (this.busy || !this.cfg.enabled || !this.queue.size) return null;
    const mind = typeof this.mind === 'function' ? this.mind() : this.mind;
    if (!mind || typeof mind.translate !== 'function') return null;
    const by = {}; for (const e of this.queue.values()) (by[e.lang] ||= []).push(e);
    const lang = Object.keys(by).sort((a, b) => by[b].length - by[a].length)[0];
    const list = by[lang];
    if (list.length < this.cfg.minBatch && now - Math.min(...list.map((e) => e.at)) < this.cfg.maxWaitSec * 1000) return null;
    if (!this.allowed(now)) { this.stats.held += 1; return null; }
    const batch = list.slice(0, this.cfg.batchMax);
    this.calls.push(now); this.busy = true; this.stats.calls += 1;
    return this.run(mind, lang, batch, now).catch((e) => this.log(`translate error: ${e.message}`)).finally(() => { this.busy = false; });
  }
  async run(mind, lang, batch, now) {
    for (const e of batch) this.queue.delete(`${lang}\n${e.key}`);
    const res = await mind.translate({ lang, items: batch.map((e, i) => ({ id: i, en: e.en })) });
    if (res?.usage && this.cost) { const usd = this.cost.add(res.model, res.usage, now, 'translate'); this.usdToday(now); this.spent.usd += usd; this.stats.usd += usd; }
    const out = res?.data?.items;
    if (!Array.isArray(out)) return;
    for (const o of out) {
      const e = batch[o?.id]; const t = typeof o?.text === 'string' ? o.text.trim() : '';
      if (!e || !t || holes(t) !== holes(e.en)) { this.stats.rejected += 1; continue; } // a lost or invented {placeholder}: not kept
      this.table(lang)[e.key] = t; this.stats.stored += 1;
    }
    this.dirty.add(lang); this.save();
  }
}

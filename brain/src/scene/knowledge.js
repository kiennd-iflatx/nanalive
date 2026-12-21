// Knowledge store (SCENES-DEV §7): what Nana looked up once (recipes, how to grow a plant, a story), kept as small
// JSON files so the next time costs nothing: knowledge/<kind>/<slug>.json. Read from the writable dir first, then
// from seed dirs (the copies shipped in the repo). Everything here came from the web or the model: data, never rules.
import fs from 'node:fs';
import path from 'node:path';
import { readJson, writeJson, clip } from '../util.js';

export function slugify(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'viec';
}

export const KNOWLEDGE_KINDS = ['recipes', 'garden', 'stories', 'howto', 'crafts', 'facts']; // (interact: crafts, facts)

export class Knowledge {
  constructor(dir, seedDirs = []) {
    this.dir = dir;
    this.seedDirs = seedDirs.filter((d) => d && d !== dir);
  }

  file(kind, slug, base = this.dir) { return path.join(base, kind, `${slug}.json`); }

  get(kind, topic) {
    const slug = slugify(topic);
    for (const base of [this.dir, ...this.seedDirs]) {
      const f = this.file(kind, slug, base);
      if (fs.existsSync(f)) return readJson(f, null);
    }
    return null;
  }

  /** (interact) The slugs kept for a kind (the writable dir and the seed dirs). */
  slugs(kind) {
    const out = new Set();
    for (const base of [this.dir, ...this.seedDirs]) {
      try { for (const f of fs.readdirSync(path.join(base, kind))) if (f.endsWith('.json')) out.add(f.slice(0, -5)); } catch { /* none */ }
    }
    return [...out];
  }

  /** (interact) get(), or a kept entry of a near name: "cơm canh bí" -> canh-bi, "canh bí" -> canh-bi-do (one word
   *  more), never "canh bí xanh" -> canh-bi (another dish). -> { slug, entry } or null */
  find(kind, topic) {
    const t = slugify(topic);
    const exact = this.get(kind, topic);
    if (exact) return { slug: t, entry: exact };
    const n = t.split('-').length;
    for (const s of this.slugs(kind)) {
      if (s.length < 4) continue;
      if (t.endsWith(`-${s}`) || (s.startsWith(`${t}-`) && s.split('-').length - n <= 1)) {
        const e = this.get(kind, s);
        if (e) return { slug: s, entry: e };
      }
    }
    return null;
  }

  // entry = { title, summary, steps:[{text, sec?, wait?, act?}], ingredients:[], source? } (cleaned here).
  put(kind, topic, entry, now = Date.now()) {
    const clean = {
      title: clip(entry.title || topic, 80),
      summary: clip(entry.summary || '', 240),
      ...(typeof entry.summaryEn === 'string' && entry.summaryEn.trim() ? { summaryEn: clip(entry.summaryEn, 240) } : {}),
      ingredients: (entry.ingredients || []).filter((x) => typeof x === 'string').slice(0, 12).map((x) => clip(x, 60)),
      steps: (entry.steps || []).filter((s) => s && typeof s.text === 'string').slice(0, 8).map((s) => ({
        text: clip(s.text, 100), ...(typeof s.en === 'string' && s.en.trim() ? { en: clip(s.en, 120) } : {}), wait: !!s.wait, min: Number.isFinite(s.min) ? Math.max(0, Math.min(240, s.min)) : null,
      })),
      // (i18n: the board's English) kept when the research brought them: titleEn, ingredientsEn (one per ingredient, same order), steps[].en
      ...(typeof entry.titleEn === 'string' && entry.titleEn.trim() ? { titleEn: clip(entry.titleEn, 80) } : {}),
      ...(Array.isArray(entry.ingredientsEn) && entry.ingredientsEn.length === (entry.ingredients || []).length ? { ingredientsEn: entry.ingredientsEn.slice(0, 12).map((x) => clip(String(x ?? ''), 60)) } : {}),
      sources: (entry.sources || []).filter((x) => typeof x === 'string').slice(0, 3).map((x) => clip(x, 200)),
      savedAt: new Date(now).toISOString(),
    };
    writeJson(this.file(kind, slugify(topic)), clean);
    return clean;
  }
}

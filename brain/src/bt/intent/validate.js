// (brain intent) The validator: pure code over the model's answer. Every action must be in the registry, its args must be
// allowed values NOW; otherwise it is fixed to the nearest valid value (another hat, the item's own id from its name) or
// dropped, and every fix / drop is logged (the review loop). The code never does or promises what is not in the registry.
// The same check runs again at the moment of acting (a `later` action, a queued one).
import { plain } from '../replies.js';
import { allowedNow, wearSlot } from './registry.js';
import { resolveCountry } from '../countries.js';

export const MAX_ACTIONS = 3;
// an arg the action cannot go without, and the default of an optional one
const NEEDS = { wear: ['item'], job: ['job'], pet: ['animal'], farm: ['animal'], thing: ['thing'], pick: ['pick'], name_animal: ['animal', 'name'], go: ['place'], visitor: ['cmd'], moment: ['kind'], cook: ['dish'], flag: ['country'], poll: [] };
const DEFAULTS = { dance: { dance: 'any' }, pet: { how: 'pet' }, farm: { how: 'job' }, know: { kind: 'recipes' } };

const norm = (s) => plain(String(s ?? '')).replace(/[_-]+/g, ' ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
function lev(a, b) {
  if (a === b) return 0;
  const m = a.length; const n = b.length;
  if (!m || !n) return m || n;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i += 1) {
    const cur = [i];
    for (let j = 1; j <= n; j += 1) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}

/** The nearest of `values` to a raw value: by id, by a label (vi / en names), a typo away (≤ 2), or a label's words inside. */
export function nearest(raw, values, labels = {}) {
  const r = norm(raw);
  if (!r) return null;
  const cands = values.map((v) => ({ v, keys: [norm(v), ...(labels[v] || []).map(norm)].filter(Boolean) }));
  for (const c of cands) if (c.keys.includes(r)) return c.v;
  let best = null; let bestD = Infinity;
  for (const c of cands) for (const k of c.keys) { const d = lev(r, k); if (d < bestD) { bestD = d; best = c.v; } }
  if (best && bestD <= Math.min(2, Math.floor(r.length / 4))) return best;
  const hit = cands.filter((c) => c.keys.some((k) => k.length >= 3 && (` ${r} `.includes(` ${k} `) || ` ${k} `.includes(` ${r} `))));
  return hit.length === 1 ? hit[0].v : null;
}

/** labels for the nearest(): the page's names of items, dances, jobs, things */
export function labelsOf(d) {
  const L = {};
  for (const w of d.wardrobe || []) L[w.id] = [w.vi, w.en];
  for (const x of d.dances || []) L[x.id] = [x.vi, x.en];
  for (const j of d.jobs || []) L[j.id] = [j.title];
  for (const t of d.things || []) L[t.kind] = [t.name, ...(t.kinds || [])];
  for (const p of d.places || []) L[p.id] = [...(L[p.id] || []), p.vi, p.en];
  return L;
}

/** "item=other_hat; topic=x" (the model's compact args; an object is taken as it is) -> { item, topic } ; options a|b|c */
export function parseArgs(a) {
  if (a && typeof a === 'object') return a;
  const out = {};
  for (const part of String(a || '').split(/;|\n/)) {
    const m = /^\s*([a-z_]+)\s*[=:]\s*(.*?)\s*$/i.exec(part);
    if (!m || !m[2]) continue;
    const v = m[2].replace(/^["']|["']$/g, '');
    out[m[1].toLowerCase()] = /^options(_en)?$/.test(m[1].toLowerCase()) ? v.split('|').map((x) => x.trim()).filter(Boolean) : v;
  }
  return out;
}

/** `later` -> { afterJob } | { atMin } | { atClock: 'HH:MM' } | null ("afterJob", "atMin=5", "atClock=20:00" or the object) */
export function normLater(l) {
  if (typeof l === 'string') {
    const t = l.trim(); if (!t || /^(now|none|null)$/i.test(t)) return null;
    if (/^after/i.test(t)) return { afterJob: true };
    const m = /^(atMin|atClock)\s*[=:]\s*(.+)$/i.exec(t);
    if (!m) return null;
    l = /min/i.test(m[1]) ? { atMin: Number(m[2]) } : { atClock: m[2] };
  }
  if (!l || typeof l !== 'object') return null;
  const m = /^\s*(\d{1,2})(?:[:h.](\d{2}))?\s*$/.exec(String(l.atClock ?? ''));
  if (m && +m[1] < 24 && (+m[2] || 0) < 60) return { atClock: `${String(+m[1]).padStart(2, '0')}:${String(+m[2] || 0).padStart(2, '0')}` };
  const n = Number(l.atMin);
  if (Number.isFinite(n) && n >= 1) return { atMin: Math.min(180, Math.round(n)) };
  if (l.afterJob === true || l.afterWake === true) return { afterJob: true };
  return null;
}

/**
 * One action against the registry and the moment -> { ok, action?, fixes: [...], why? }.
 * view = { reg, st, labels, who, textOk(s) }
 */
export function checkAction(raw, view) {
  const { reg, st, labels = {} } = view;
  const fixes = [];
  const name = typeof raw?.intent === 'string' ? raw.intent.trim() : '';
  let a = reg.get(name);
  if (!a) {
    const near = nearest(name, [...reg.keys()]);
    if (!near) return { ok: false, why: `unknown intent "${name}"`, fixes };
    fixes.push(`intent ${name} -> ${near}`); a = reg.get(near);
  }
  // a place that is a thing of the home ("go place=well"): the thing's own action (she uses it there)
  if (a.name === 'go') {
    const p = parseArgs(raw.args).place; const things = reg.get('thing').args.thing.values;
    const t = p && !nearest(p, a.args.place.values, labels) && nearest(p, things, labels);
    if (t) { fixes.push(`go ${p} -> thing ${t}`); a = reg.get('thing'); raw = { ...raw, args: { thing: t } }; }
  }
  const args = { ...(DEFAULTS[a.name] || {}) };
  for (const [k, v] of Object.entries(parseArgs(raw.args))) if (v != null && v !== '' && a.args[k]) args[k] = v;
  for (const [k, spec] of Object.entries(a.args)) {
    if (args[k] == null) continue;
    if (spec.values) {
      const allowed = allowedNow(reg, a.name, k, st) || spec.values;
      let v = String(args[k]);
      if (!spec.values.includes(v)) {
        const near = nearest(v, spec.values, labels);
        if (!near) { if ((NEEDS[a.name] || []).includes(k)) return { ok: false, why: `${a.name}.${k}: "${v}" not in the registry`, fixes }; delete args[k]; fixes.push(`${a.name}.${k} "${v}" dropped`); continue; }
        fixes.push(`${a.name}.${k} "${v}" -> ${near}`); v = near;
      }
      if (!allowed.includes(v)) {
        // not now: the nearest valid choice (the item she wears -> another of that slot), else the action is dropped
        const slot = a.name === 'wear' && !/^(off|other)_/.test(v) ? wearSlot(v) : null;
        if (slot && slot !== 'all' && allowed.includes(`other_${slot}`)) { fixes.push(`wear ${v} is on already -> other_${slot}`); v = `other_${slot}`; }
        else if (a.name === 'dance' && allowed.includes('any')) { fixes.push(`dance ${v} -> any`); v = 'any'; }
        else return { ok: false, why: `${a.name}.${k}=${v} not now${a.valueWhy ? `: ${a.valueWhy(st, v)}` : ''}`, fixes, ...(a.name === 'go' ? { notNow: a.valueWhy(st, v), name: a.name } : {}) };
      }
      args[k] = v;
    } else if (spec.list) {
      const list = (Array.isArray(args[k]) ? args[k] : String(args[k]).split(/,|\/| hay | or /)).map((x) => String(x).trim().slice(0, 24)).filter((x) => x && (!view.textOk || view.textOk(x)));
      args[k] = [...new Set(list)].slice(0, 4);
    } else {
      const t = String(args[k]).replace(/\s+/g, ' ').trim().slice(0, 40);
      if (!t || (view.textOk && !view.textOk(t))) { delete args[k]; fixes.push(`${a.name}.${k} text refused`); } else args[k] = t;
    }
  }
  for (const k of NEEDS[a.name] || []) if (args[k] == null) return { ok: false, why: `${a.name}: no ${k}`, fixes };
  if (a.name === 'poll' && args.options && args.options.length < 2) delete args.options; // (the poll's own defaults / the viewer's lines)
  if (a.name === 'visitor') {
    const t = args.target && !/^(me|minh|tui|toi|em|self)$/.test(norm(args.target)) ? args.target : null;
    if (t) {
      const v = nearest(t, st.visitors || []);
      if (!v) return { ok: false, why: `visitor target "${t}" is not here`, fixes };
      if (v !== t) fixes.push(`target ${t} -> ${v}`);
      args.target = v;
    } else {
      if (!st.viewerVisits) return { ok: false, why: 'the viewer is not visiting', fixes };
      delete args.target;
    }
  }
  if (a.name === 'flag') { // the country the viewer said: one ISO code, else no flag (never a guess; ambiguous / unknown: the line only)
    const r = resolveCountry(args.country);
    if (r.kind !== 'ok') return { ok: false, why: `flag: "${args.country}" is ${r.kind === 'ask' ? 'ambiguous' : 'not a country'}`, fixes };
    args.code = r.code;
  }
  const later = normLater(raw.later);
  if (raw.later && !later && !/^(now|none|null|)$/i.test(String(raw.later).trim())) fixes.push('later unreadable: now');
  const why = a.available(st, args);
  if (why && !later) return { ok: false, why: `${a.name} not now: ${why}`, fixes, notNow: why, name: a.name };
  return { ok: true, action: { intent: a.name, args, ...(later ? { later } : {}) }, fixes };
}

/**
 * The model's whole answer -> { actions, say, lang, askBack, fixes: [...], drops: [{intent, why}] }.
 * chat-only answers give actions []. At most MAX_ACTIONS, no duplicates; cancel goes alone first.
 */
export function validateReply(reply, view) {
  const out = { actions: [], say: '', lang: null, askBack: null, fixes: [], drops: [] };
  if (!reply || typeof reply !== 'object') return out;
  out.say = typeof reply.say === 'string' ? reply.say.trim() : '';
  out.lang = typeof reply.lang === 'string' ? reply.lang.trim().slice(0, 5).toLowerCase() : null;
  out.askBack = typeof reply.ask_back === 'string' && reply.ask_back.trim() && !/^(null|none)$/i.test(reply.ask_back.trim()) ? reply.ask_back.trim() : null;
  const raw = Array.isArray(reply.actions) ? reply.actions : [];
  if (raw.length > MAX_ACTIONS) out.drops.push({ intent: '*', why: `${raw.length} actions: only ${MAX_ACTIONS}` });
  const seen = new Set();
  for (const r of raw) {
    if (r?.intent === 'chat') continue;
    if (out.actions.length >= MAX_ACTIONS) break;
    const c = checkAction(r, view);
    out.fixes.push(...c.fixes);
    if (!c.ok) { out.drops.push({ intent: c.name || r?.intent || '?', why: c.why, notNow: c.notNow || null }); continue; }
    const k = JSON.stringify([c.action.intent, c.action.args]);
    if (seen.has(k)) continue;
    seen.add(k);
    out.actions.push({ ...c.action, fixed: c.fixes.length > 0 });
  }
  if (out.actions.some((x) => x.intent === 'cancel')) out.actions = [out.actions.find((x) => x.intent === 'cancel'), ...out.actions.filter((x) => x.intent !== 'cancel')];
  return out;
}

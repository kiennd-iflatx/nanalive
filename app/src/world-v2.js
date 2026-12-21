/**
 * The living world on the new stage (?stage=v2): what the brain says about the world, shown on the page.
 *   world {season?, project?: {id, day, step: 'start'|'end'}, state?: {key: value}}
 *       -> stage.setSeason / applyProjectStep / setState (the brain is the source: it counts the game days, runs the
 *          projects P1–P5 and the jobs that change things: steam over the pot, the washing on the line, eggs…)
 *   diary {text} -> a page of paper in the bottom corner, faint, 20–30 s, then it fades (never over the subtitles)
 * The game clock's weather is set by main-v2.js itself (weatherAt(worldNow()), the same source as state.weather).
 * Every field is checked here again (the brain's commands are data). No game code: testable in node (test/world-v2.test.js).
 *
 *   const world = createWorldV2({ stage, root, fixedSeason })
 *   world.ops.includes(op) && world.run(raw, done)     world.page (the diary page, or null without a root)
 */
import { PROJECT_STEPS, applyProjectStep } from '../../stage/src/index.js';
import { T, tx, setPair } from './ui-kit.js';

export const WORLD_OPS = ['world', 'diary'];
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
// the stage states the brain may set, with their range (stage/src/index.js setState)
export const WORLD_STATES = {
  steam: [0, 1], laundry: [0, 1], eggs: [0, 4], deskLamp: [0, 1],
  snowman: [0, 3], knit: [0, 1], honey: [0, 3], wheat: [0, 4], flour: [0, 2], bread: [0, 4],
};
export const DIARY_MAX = 160;

/** -> { ok, season?, project?, state? } or { ok: false, why } */
export function checkWorld(raw) {
  const out = {};
  if (raw.season != null) { if (!SEASONS.includes(raw.season)) return { ok: false, why: 'bad season' }; out.season = raw.season; }
  if (raw.project != null) {
    const p = raw.project;
    const steps = p && typeof p.id === 'string' && Object.hasOwn(PROJECT_STEPS, p.id) ? PROJECT_STEPS[p.id] : null;
    if (!steps) return { ok: false, why: 'unknown project' };
    if (!Number.isInteger(p.day) || p.day < 1 || p.day > steps.length) return { ok: false, why: 'bad project day' };
    if (p.step !== 'start' && p.step !== 'end') return { ok: false, why: 'bad project step' };
    out.project = { id: p.id, day: p.day, step: p.step };
  }
  if (raw.state != null) {
    if (typeof raw.state !== 'object' || Array.isArray(raw.state)) return { ok: false, why: 'bad state' };
    const st = {};
    for (const [k, v] of Object.entries(raw.state).slice(0, 12)) {
      const r = Object.hasOwn(WORLD_STATES, k) ? WORLD_STATES[k] : null;
      const n = typeof v === 'boolean' ? Number(v) : v;
      if (!r || typeof n !== 'number' || !Number.isFinite(n) || n < r[0] || n > r[1]) return { ok: false, why: `bad state ${String(k).slice(0, 20)}` };
      st[k] = n;
    }
    out.state = st;
  }
  if (!out.season && !out.project && !out.state) return { ok: false, why: 'empty world' };
  return { ok: true, ...out };
}

/** The diary line: one line of plain text, ≤ 160 characters (or null). */
export function checkDiary(raw) {
  if (typeof raw.text !== 'string') return null;
  const t = raw.text.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, DIARY_MAX);
  return t || null;
}

/** How long the page stays (ms): 20 s, longer for a longer line, at most 30 s. */
export const diaryMs = (text) => Math.min(30000, 20000 + text.length * 80);

// The page of paper: bottom right, narrow (the subtitles are centred and at most 72 % wide: 14–86 %), faint, tilted.
// Handwriting where the machine has such a font (none ships in the repo); else the page's own Nunito, in italics.
function makePage(root) {
  const doc = root.ownerDocument;
  const el = doc.createElement('div');
  el.className = 'diary-page';
  Object.assign(el.style, {
    position: 'absolute', right: '1.6%', bottom: '4%', width: '12%', zIndex: '3', pointerEvents: 'none', opacity: '0',
    padding: '0.9% 1%', boxSizing: 'border-box', transform: 'rotate(-2deg)', borderRadius: '3px',
    background: 'linear-gradient(180deg, rgba(250,244,226,.92), rgba(240,230,205,.92))', boxShadow: '0 3px 10px rgba(0,0,0,.28)',
    color: '#5b4632', font: 'italic 600 calc(min(100vw, 100vh * 16 / 9) * 0.0098)/1.45 "Patrick Hand", "Comic Neue", "Segoe Print", Nunito, cursive',
    transition: 'opacity 1.6s ease',
  });
  const head = doc.createElement('div');
  Object.assign(head.style, { fontSize: '80%', opacity: '0.7', marginBottom: '0.3em' });
  setPair(head, tx(T.diary).vi, T.diary.en, { enSize: '85%' });
  const body = doc.createElement('div');
  el.append(head, body);
  root.append(el);
  let timer = 0;
  return {
    el,
    show(text, ms, en = '') { // (owner 21/12) the English big, the Vietnamese small under it
      setPair(head, tx(T.diary).vi, T.diary.en, { enSize: '85%' });
      setPair(body, text, en, { enSize: '82%' });
      clearTimeout(timer);
      el.style.transition = 'opacity 1.6s ease'; el.style.opacity = '0.86';
      timer = setTimeout(() => { el.style.transition = 'opacity 3s ease'; el.style.opacity = '0'; }, ms);
    },
    get text() { return body.textContent; },
    hide() { clearTimeout(timer); el.style.transition = 'opacity .8s ease'; el.style.opacity = '0'; },
  };
}

export function createWorldV2({ stage, root = null, fixedSeason = null, page = null, log = (m) => console.info(`[world] ${m}`) }) {
  const diaryPage = page || (root ? makePage(root) : null);
  const seen = { season: null, project: null, state: {}, diary: null };

  function world(c) {
    // the test switch ?season= wins over the brain (a daytime test of one season)
    if (c.season && !fixedSeason && c.season !== stage.season) { stage.setSeason(c.season); seen.season = c.season; log(`season ${c.season}`); }
    if (c.project) { applyProjectStep(stage, c.project.id, c.project.day, c.project.step); seen.project = c.project; }
    if (c.state) for (const [k, v] of Object.entries(c.state)) { stage.setState(k, v); seen.state[k] = v; }
  }

  /** A command of the brain (op world or diary); done(ok, why) once. */
  function run(raw, done) {
    try {
      if (raw.op === 'world') {
        const c = checkWorld(raw);
        if (!c.ok) return done(false, c.why);
        world(c);
        return done(true);
      }
      if (raw.op === 'diary') {
        const t = checkDiary(raw);
        if (!t) return done(false, 'bad text');
        seen.diary = t;
        if (diaryPage) diaryPage.show(t, diaryMs(t), typeof raw.en === 'string' ? raw.en.replace(/\s+/g, ' ').trim().slice(0, 200) : '');
        return done(true);
      }
      return done(false, 'unknown op');
    } catch (e) {
      return done(false, String(e.message || e).slice(0, 80));
    }
  }

  return { ops: WORLD_OPS, run, seen, page: diaryPage };
}

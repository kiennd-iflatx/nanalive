/* (interact, docs/INTERACT-DEV.md §6, docs/CRAFT-DEV.md) The board: the recipe / project card at the left edge of the
 * video, over the 1920×1080 frame (HTML, not the 3D stage), in the game's cream-wood look (docs/pictures/
 * 01-live-frame-recipe.png, 02-board-styles.png). The brain sends
 *   { op:'board', show:true, genre, title, forName?, materials:[{name, qty?}], steps:[{text}], current, done }
 *   { op:'board', show:false }
 * Four looks of the same data: recipe (a paper recipe card), garden (a garden notebook), blueprint (blue paper),
 * pattern (sewing paper). The step being done is lit, the ones before it ticked, a progress bar. Left 2 %, from 14 %
 * of the height down (the subtitles are at the bottom centre, the diary page at the bottom right): never over the
 * middle of the picture. Every text of the brain goes in as text (escaped), clipped. Plain CSS (no flex, no var, no
 * min()), so an old engine (wkhtmltoimage: the CPU pictures of docs/review/interact/) draws it the same.
 *   const board = createBoardV2({ root }); board.run(raw, done)     boardHtml(data, { px }) / checkBoard(raw) */
import { pair, T, tx } from './ui-kit.js';
export const BOARD_OPS = ['board'];
export const GENRES = ['recipe', 'garden', 'blueprint', 'pattern'];

const clip = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** The brain's fields, cleaned: { ok:true, show:false } | { ok:true, show:true, genre, title, … } | { ok:false, why } */
export function checkBoard(raw) {
  if (!raw || typeof raw !== 'object') return { ok: false, why: 'no board' };
  if (!raw.show) return { ok: true, show: false };
  // (i18n) the English lines the brain sends: titleEn, forNameEn, materials[].nameEn / qtyEn, steps[].en (or textEn); none -> Vietnamese only
  const stepsIn = (Array.isArray(raw.steps) ? raw.steps : []).map((x) => ({ t: clip(x && x.text, 80), en: clip(x && (x.en ?? x.textEn), 110) })).filter((x) => x.t).slice(0, 8);
  const steps = stepsIn.map((x) => x.t); const stepsEn = stepsIn.map((x) => x.en);
  if (!steps.length) return { ok: false, why: 'no steps' };
  const materials = (Array.isArray(raw.materials) ? raw.materials : []).map((m) => ({ name: clip(m && m.name, 36), qty: clip(m && m.qty, 18), nameEn: clip(m && (m.nameEn ?? m.en), 50), qtyEn: clip(m && m.qtyEn, 24) })).filter((m) => m.name).slice(0, 8);
  const cur = Number(raw.current);
  return {
    ok: true, show: true,
    genre: GENRES.includes(raw.genre) ? raw.genre : 'recipe',
    title: clip(raw.title, 36),
    titleEn: clip(raw.titleEn, 60), forName: clip(raw.forName, 24), forNameEn: clip(raw.forNameEn, 30),
    materials, steps, stepsEn,
    current: Number.isFinite(cur) ? Math.max(0, Math.min(steps.length, Math.round(cur))) : 0,
    done: !!raw.done,
  };
}

// the four looks: paper, ink, the lit row, the bar, the ruled lines
const LOOK = {
  recipe: { paper: '#fbf2dc', paper2: '#f3e4c2', ink: '#5b3a1e', head: '#6b3a17', sub: '#7a5636', lit: '#f9dc8e', litInk: '#4a2c10', tick: '#4f9a3c', bar: '#f2b232', bar0: '#eadbbd', rule: 'rgba(122,82,48,.35)', frame: '#b8773f', grid: '' },
  garden: { paper: '#f1f6e6', paper2: '#e6efd6', ink: '#3f4f2c', head: '#4d6b2a', sub: '#5e7342', lit: '#d3e6bb', litInk: '#2f4618', tick: '#4f9a3c', bar: '#6f9a3a', bar0: '#dfe6cf', rule: 'rgba(77,107,42,.3)', frame: '#b8773f', grid: 'rgba(110,140,80,.13)' },
  blueprint: { paper: '#2f66bd', paper2: '#2a5aa8', ink: '#eaf3ff', head: '#ffffff', sub: '#cfe2ff', lit: '#d9f1ff', litInk: '#16407e', tick: '#bfe6ff', bar: '#a8dcff', bar0: '#5a87cf', rule: 'rgba(230,243,255,.45)', frame: '#b8773f', grid: 'rgba(255,255,255,.12)' },
  pattern: { paper: '#f3e4c8', paper2: '#ead5b0', ink: '#5d3d24', head: '#6e3f20', sub: '#80593a', lit: '#fde1d6', litInk: '#6b2a14', tick: '#4f9a3c', bar: '#e07a5f', bar0: '#e8d3b4', rule: 'rgba(122,82,48,.35)', frame: '#b8773f', grid: '' },
};

/** The board's markup (inline styles only), for a font size px (the live page: 1.05 % of the frame width). */
export function boardHtml(d, { px = 20 } = {}) {
  const L = LOOK[d.genre] || LOOK.recipe;
  const n = d.steps.length;
  const cur = d.done ? n : d.current;
  const pct = Math.round((cur / n) * 100);
  const f = (k) => `${Math.round(px * k * 10) / 10}px`;
  const grid = L.grid ? `background-image:-webkit-linear-gradient(${L.grid} 1px, transparent 1px),-webkit-linear-gradient(left, ${L.grid} 1px, transparent 1px);background-image:linear-gradient(${L.grid} 1px, transparent 1px),linear-gradient(90deg, ${L.grid} 1px, transparent 1px);background-size:${f(1.1)} ${f(1.1)};` : '';
  const inner = d.genre === 'pattern' ? `border:${f(0.1)} dashed ${L.rule};` : d.genre === 'blueprint' ? `border:${f(0.08)} solid ${L.rule};` : '';
  // (i18n) a Vietnamese text with its English line under it (smaller), as the other panels; the mode ?lang=vi|en is the page's (ui-kit pair)
  const bi = (vi, en, k = 0.78, big = '') => pair(vi, en, big).map((l) => (l.en ? `<span style="display:block;font-size:${Math.round(k * 100)}%;font-weight:600;opacity:.82;">${esc(l.text)}</span>` : esc(l.text))).join('');
  const lb = tx(d.genre === 'recipe' ? T.board.ingredients : T.board.materials); const label = bi(lb.vi, lb.en);
  const mats = d.materials.map((m) => `<div style="margin:0 0 ${f(0.08)} 0;padding-left:${f(1.3)};text-indent:-${f(0.9)};"><span style="display:inline-block;width:${f(0.9)};text-indent:0;">•</span>${bi(`${m.qty ? `${m.qty} ` : ''}${m.name}`, m.nameEn ? `${m.qtyEn || ''} ${m.nameEn}`.trim() : '', 0.78, T.board.item.en)}</div>`).join('');
  const steps = d.steps.map((t, i) => {
    const lit = !d.done && i === cur;
    const ticked = i < cur;
    const mark = ticked ? `<span style="display:inline-block;text-indent:0;width:${f(1.15)};color:${L.tick};font-weight:800;">✓</span>` : lit ? `<span style="display:inline-block;text-indent:0;width:${f(1.15)};color:${L.litInk};">▶</span>` : `<span style="display:inline-block;text-indent:0;width:${f(1.15)};"></span>`;
    const box = lit ? `background:${L.lit};color:${L.litInk};border-radius:${f(0.35)};font-weight:700;${d.genre === 'pattern' ? `border:${f(0.08)} dashed ${L.bar};` : ''}` : ticked ? 'opacity:.78;' : '';
    return `<div class="board-step${lit ? ' lit' : ''}${ticked ? ' done' : ''}" style="padding:${f(0.18)} ${f(0.35)} ${f(0.18)} ${f(1.5)};text-indent:-${f(1.15)};margin:0 0 ${f(0.1)} 0;${box}">${mark}${i + 1}. ${bi(t, (d.stepsEn || [])[i], 0.78, tx(T.board.step, { n: i + 1 }).en)}</div>`;
  }).join('');
  return `<div class="board board-${d.genre}" style="box-sizing:border-box;padding:${f(0.45)};background:${L.frame};border-radius:${f(0.7)};box-shadow:0 ${f(0.25)} ${f(0.9)} rgba(0,0,0,.35);font-family:Nunito,'Segoe UI',Arial,'Noto Sans CJK JP','Noto Sans CJK KR','Noto Sans CJK SC',sans-serif;font-size:${f(1)};line-height:1.32;">`
    + `<div style="box-sizing:border-box;padding:${f(0.9)} ${f(1)} ${f(0.8)};background-color:${L.paper};${grid}border-radius:${f(0.35)};color:${L.ink};">`
    + `<div style="${inner}padding:${f(0.4)} ${f(0.5)};">`
    + `<div style="text-align:center;color:${L.head};font-weight:800;font-size:${f(1.35)};letter-spacing:.02em;text-transform:uppercase;">${bi(d.title, d.titleEn, 0.7, (T.board[d.genre] || T.board.recipe).en)}</div>`
    + (d.forName ? `<div style="text-align:center;color:${L.sub};font-size:${f(1.05)};">${(() => { const a = tx(T.board.for, { name: d.forName }), b = tx(T.board.for, { name: d.forNameEn || d.forName }); return bi(a.vi, b.en, 0.85); })()}</div>` : '')
    + `<div style="border-top:${f(0.08)} solid ${L.rule};margin:${f(0.5)} ${f(0.6)} ${f(0.55)};"></div>`
    + (mats ? `<div style="font-weight:700;margin-bottom:${f(0.15)};">${label}</div>${mats}` : '')
    + `<div style="font-weight:700;margin:${f(0.55)} 0 ${f(0.25)};">${(() => { const a = tx(T.board.progress, { a: cur, b: n }); return bi(a.vi, a.en, 0.85); })()}</div>`
    + `<div style="height:${f(0.62)};background:${L.bar0};border-radius:${f(0.4)};overflow:hidden;"><div class="board-bar" style="height:100%;width:${pct}%;background:${L.bar};border-radius:${f(0.4)};"></div></div>`
    + `<div style="border-top:${f(0.08)} solid ${L.rule};margin:${f(0.7)} 0 ${f(0.45)};"></div>`
    + steps
    + '</div></div></div>';
}

export function createBoardV2({ root = null, frame = () => (typeof window === 'undefined' ? 1920 : Math.min(window.innerWidth, (window.innerHeight * 16) / 9)), log = (m) => console.info(`[board] ${m}`) } = {}) {
  const seen = { board: null };
  let el = null;
  function box() {
    if (el || !root) return el;
    el = root.ownerDocument.createElement('div');
    el.className = 'board-v2';
    Object.assign(el.style, { position: 'absolute', left: '2%', top: '14%', width: '21%', maxHeight: '64%', overflow: 'hidden', zIndex: '3', pointerEvents: 'none', opacity: '0', transition: 'opacity .8s ease' });
    root.append(el);
    return el;
  }
  function draw() {
    const b = box();
    if (!b || !seen.board) return;
    b.innerHTML = boardHtml(seen.board, { px: Math.max(11, frame() * 0.0105) });
  }
  if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('resize', draw);
  /** A command of the brain (op board); done(ok, why) once. */
  function run(raw, done = () => {}) {
    const c = checkBoard(raw);
    if (!c.ok) { log(`dropped: ${c.why}`); return done(false, c.why); }
    if (!c.show) {
      seen.board = null;
      if (el) el.style.opacity = '0';
      return done(true);
    }
    const { ok, show, ...data } = c; void ok; void show;
    seen.board = data;
    draw();
    if (el) el.style.opacity = '1';
    return done(true);
  }
  return { ops: BOARD_OPS, run, seen, get el() { return el; } };
}

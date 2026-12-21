/**
 * Name tags over the animals (viewers name them): the brain sends  names {names: {id: name, …}}  (or the pairs at the top
 * level) with the animal ids  cat, dog, hen1…hen5  and the yard's  <species><n>  (cow1, sheep2 …) in the order they stand in
 * the game's yard list. A small game-styled label (the game's .nametag.pet look: paper, edge, ink) over the animal, shown
 * only in wide pictures (the director's EST / WIDE, a world beat), at most 6 at once, the nearest first. Flag: ?names=0.
 *   const tags = createNameTags({ root });  tags.run(raw) -> { ok, why? }
 *   tags.tick({ animals: [{ id, obj }], camera, wide, blocked })   blocked(worldPos, camera) -> true when a wall is between (the tag hides)   (every frame: DOM is written only when a tag moves or changes)
 *   checkNames(raw) (pure, tested)     animalIds(list) -> [{ id, obj }] for the stage's and the yard's animals
 */
import { Vector3 } from 'three';
import { CARD, div, useUnit, clip } from './ui-kit.js';

export const NAME_OPS = ['names'];
const SKIP = new Set(['t', 'op', 'id', 'ts']);
const MAX_TAGS = 6, MIN_D = 4.5, MAX_D = 40;

/** -> { ok:true, names:{id:name} } | { ok:false, why }. An empty name clears that animal's tag. */
export function checkNames(raw) {
  if (!raw || typeof raw !== 'object') return { ok: false, why: 'no names' };
  const src = raw.names && typeof raw.names === 'object' && !Array.isArray(raw.names) ? raw.names : Object.fromEntries(Object.entries(raw).filter(([k]) => !SKIP.has(k)));
  const names = {};
  for (const [k, v] of Object.entries(src).slice(0, 40)) {
    if (!/^[a-z][a-z0-9_]{0,23}$/.test(k)) continue;
    names[k] = clip(v, 16);
  }
  return Object.keys(names).length ? { ok: true, names } : { ok: false, why: 'no names' };
}

/** The animals the tags can sit on: the stage's cat, dog, hens (object3d) and the yard's list (g, type), as { id, obj }. */
export function animalIds({ stageAnimals = null, yardList = [] } = {}) {
  const out = [];
  if (stageAnimals) {
    if (stageAnimals.cat) out.push({ id: 'cat', obj: stageAnimals.cat.object3d, top: stageAnimals.cat.tagTop });
    if (stageAnimals.dog) out.push({ id: 'dog', obj: stageAnimals.dog.object3d, top: stageAnimals.dog.tagTop });
    (stageAnimals.hens || []).forEach((h, i) => out.push({ id: `hen${i + 1}`, obj: h.object3d }));
  }
  const n = {};
  for (const a of yardList) { if (!a || !a.g) continue; const t = String(a.type || 'animal').replace(/[^a-z0-9]/gi, '').toLowerCase(); n[t] = (n[t] || 0) + 1; out.push({ id: `${t}${n[t]}`, obj: a.g, top: a.def && a.def.r ? 0.6 + a.def.r : 0.9 }); }
  return out;
}

export function createNameTags({ root } = {}) {
  const names = {}; const tags = new Map();
  if (!root) return { run: () => ({ ok: false, why: 'no root' }), tick() {}, names };
  const doc = root.ownerDocument;
  useUnit(root);
  const layer = div(doc, 'ui-names', { position: 'absolute', inset: '0', zIndex: '4', pointerEvents: 'none', overflow: 'hidden' }, root);
  const v = new Vector3(); const hid = new Map(); // (id -> { at, blocked }: the wall test is kept 0.4 s)
  const tagOf = (id) => {
    let t = tags.get(id);
    if (!t) {
      const el = div(doc, 'ui-nametag', { ...CARD, position: 'absolute', left: '0', top: '0', padding: '0 calc(var(--u) * 0.6)', borderWidth: 'calc(var(--u) * 0.12)', borderRadius: 'calc(var(--u) * 0.4)', boxShadow: '0 calc(var(--u) * 0.15) 0 rgba(74,51,32,.3)', fontSize: 'calc(var(--u) * 0.95)', whiteSpace: 'nowrap', display: 'none', willChange: 'transform' }, layer);
      t = { el, name: '', shown: false }; tags.set(id, t);
    }
    return t;
  };
  return {
    names, el: layer,
    get any() { return Object.keys(names).length > 0; },
    clear() { for (const k of Object.keys(names)) delete names[k]; },
    run(raw) {
      const c = checkNames(raw);
      if (!c.ok) return c;
      for (const [k, n] of Object.entries(c.names)) { if (n) names[k] = n; else delete names[k]; }
      return c;
    },
    tick({ animals = [], camera = null, wide = false, blocked = null } = {}) {
      const clock = performance.now();
      const want = [];
      if (wide && camera) {
        const w = root.clientWidth || 1280, h = root.clientHeight || 720;
        for (const a of animals) {
          const name = names[a.id]; if (!name || !a.obj || a.obj.visible === false) continue;
          a.obj.getWorldPosition(v); v.y += a.top || 0.75;
          const d = v.distanceTo(camera.position); if (d < MIN_D || d > MAX_D) continue;
          if (blocked) { let c = hid.get(a.id); if (!c || clock - c.at > 400) { c = { at: clock, blocked: !!blocked(v, camera) }; hid.set(a.id, c); } if (c.blocked) continue; }
          const p = v.clone().project(camera); if (p.z > 1 || Math.abs(p.x) > 0.95 || Math.abs(p.y) > 0.95) continue;
          want.push({ id: a.id, name, d, x: (p.x * 0.5 + 0.5) * w, y: (-p.y * 0.5 + 0.5) * h });
        }
        want.sort((a, b) => a.d - b.d); want.length = Math.min(want.length, MAX_TAGS);
      }
      const on = new Set(want.map((x) => x.id));
      for (const [id, t] of tags) if (!on.has(id) && t.shown) { t.shown = false; t.el.style.display = 'none'; }
      for (const x of want) {
        const t = tagOf(x.id);
        if (t.name !== x.name) { t.name = x.name; t.el.textContent = `🐾 ${x.name}`; }
        if (!t.shown) { t.shown = true; t.el.style.display = 'block'; }
        t.el.style.transform = `translate(${Math.round(x.x)}px, ${Math.round(x.y)}px) translate(-50%, -100%)`;
      }
    },
  };
}

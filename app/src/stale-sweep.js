// Nothing of the brain before stays on the screen (owner 21/12: Pumpkin soup's recipe still up while she made tea; 20/12: a poll at
// 00:00 for ever). When a brain (re)connects it says again what is really running (brain onHello); `ms` later everything the page
// still shows that was not said again goes. A brain that is away for goneMs: everything goes.
//   const sweep = createStaleSweep({ items: [{ name, is(raw), shown(), clear(keys) }] })
//   sweep.hello()   at each hello to a brain     sweep.gone()   the brain left     sweep.note(raw)   every command     sweep.tick()
// is(raw): falsy = not about this item, true = said again, a string = one of its keys said again (a visitor's id): clear(keys) drops the others.
export function createStaleSweep({ items = [], ms = 4000, goneMs = 30000, now = () => Date.now(), log = () => {} } = {}) {
  let due = null; let said = new Map();
  return {
    hello() { due = now() + ms; said = new Map(); },
    gone() { due = now() + goneMs; said = new Map(); },
    note(raw) {
      if (due == null || !raw) return;
      for (const it of items) { const k = it.is(raw); if (!k) continue; const s = said.get(it.name) || new Set(); if (typeof k === 'string') s.add(k); else s.all = true; said.set(it.name, s); }
    },
    tick() {
      if (due == null || now() < due) return;
      due = null;
      for (const it of items) {
        const s = said.get(it.name);
        if (s?.all) continue;
        try { if (it.shown()) { it.clear(s || new Set()); log(`${it.name}: left over from the brain before, cleared`); } } catch (e) { log(`${it.name}: ${e.message}`); }
      }
    },
  };
}

/**
 * The live page's overlays in ONE place (owner 20/12: later changes simple, nothing else breaks): main-v2.js calls
 * mountLiveUi once, hands the brain's ops to ui.run, and calls ui.tick every frame. Each panel is its own module
 * with a show/update/hide API and its own URL flag (?info=0 ?study=0 ?poll=0 ?names=0 ?decor=0); add a panel or a
 * holiday by adding a module / a JSON entry here, no other file changes.
 *   info    ui-info.js    time, phase, weather, what she does, the song, the chat hint
 *   study   ui-study.js   op study {phase, endsAt, round}   (director mood 'study' while focusing: calm long holds)
 *   poll    ui-poll.js    op poll {question, options, endsAt, votes} | {off:true}
 *   names   ui-names.js   op names {names:{id:name}}   over the animals, wide pictures only
 *   decor   holiday-decor.js + holidays.json   by the real date
 * The project progress bar is the board (board-v2.js, op board): unchanged.
 *   const ui = mountLiveUi({ root, scene, icon, query, onStudy })
 *   ui.ops.includes(op) && ui.run(raw, done)         ui.tick({ hour, phase, weather, night, doing, music, animals, camera, wide, blocked, t, dt })
 */
import { flagOn } from './ui-kit.js';
import { createInfoStrip } from './ui-info.js';
import { createStudyPanel, STUDY_OPS } from './ui-study.js';
import { createPollPanel, POLL_OPS } from './ui-poll.js';
import { createNameTags, NAME_OPS } from './ui-names.js';
import { createHolidayDecor, activeHoliday } from './holiday-decor.js';

export function mountLiveUi({ root, scene = null, icon = () => null, query = new URLSearchParams(), onStudy = () => {}, onDecor = () => {}, date = () => new Date(), log = (m) => console.info(`[ui] ${m}`) } = {}) {
  const on = (n) => flagOn(query, n);
  const info = on('info') ? createInfoStrip({ root, icon }) : null;
  const study = on('study') ? createStudyPanel({ root }) : null;
  const poll = on('poll') ? createPollPanel({ root }) : null;
  const names = on('names') ? createNameTags({ root }) : null;
  // the holiday decor follows the real date while the page runs (a stream page lives for days: the tree went on standing,
  // and in Nana's way, after Christmas until a reload): checked once a minute; what comes and goes is told to onDecor(on,
  // solids) so the page turns the tree's obstacle on and off with it
  let decor = null; let decorAt = 0;
  const decorFlag = query.get('decor');
  function dropDecor() {
    if (!decor) return;
    const old = decor; decor = null;
    old.group.parent?.remove(old.group);
    old.group.traverse((o) => { o.geometry?.dispose?.(); if (o.material && !Array.isArray(o.material)) o.material.dispose?.(); });
    try { onDecor(false, old.solids || []); } catch (e) { log(`decor off: ${e.message}`); }
    log(`decor ${old.id} off`);
  }
  function checkDecor(now = date()) {
    if (!scene) return;
    const want = activeHoliday(undefined, now, decorFlag);
    if ((want && want.id) === (decor && decor.id)) return;
    dropDecor();
    try { decor = createHolidayDecor({ scene, date: now, flag: decorFlag }); } catch (e) { log(`decor: ${e.message}`); decor = null; }
    if (decor) { try { onDecor(true, decor.solids || []); } catch (e) { log(`decor on: ${e.message}`); } log(`decor ${decor.id} on`); }
  }
  checkDecor();
  const table = { study, poll, names };
  const ops = [...STUDY_OPS, ...POLL_OPS, ...NAME_OPS].filter((op) => table[op]);
  // study and poll share the top-right corner: the poll goes under the study card while that shows
  // (owner 20/12: panels of one column never overlap) the poll 12 px under the study card while that shows; whatever would run off
  // the frame's bottom shrinks (from its top right corner) to fit
  function fit(el, top) {
    const H = root && root.getBoundingClientRect ? root.getBoundingClientRect().height : 0; if (!H || !el) return;
    el.style.transformOrigin = 'top right';
    const room = H * 0.95 - top, h = el.offsetHeight, k = h > room && room > 0 ? Math.max(0.45, room / h) : 1;
    el.style.transform = k < 0.999 ? `scale(${k.toFixed(3)})` : '';
  }
  function stackPanels() {
    if (!poll) return;
    const under = study && study.active && study.el.offsetHeight > 0;
    const top = under ? study.el.offsetTop + study.el.offsetHeight + 12 : null;
    poll.el.style.top = top != null ? `${top}px` : '1.8%';
    if (poll.el.style.opacity !== '0') fit(poll.el, top != null ? top : poll.el.offsetTop);
  }
  let lastInfo = 0, lastPanels = 0, studyOn = false;
  return {
    ops, info, study, poll, names, get decor() { return decor; }, checkDecor,
    /** A command of the brain: done(ok, why) once. */
    run(raw, done) {
      const panel = table[raw.op];
      if (!panel) return done(false, 'unknown op');
      try {
        const r = panel.run(raw);
        if (raw.op === 'study' && r.ok) { const now = !!(study.active === 'focus'); if (now !== studyOn) { studyOn = now; onStudy(now); } }
        if (!r.ok) log(`${raw.op} dropped: ${r.why}`);
        return done(!!r.ok, r.ok ? undefined : r.why);
      } catch (e) { return done(false, String(e.message || e).slice(0, 80)); }
    },
    tick(c = {}) {
      const now = performance.now();
      if (info && now - lastInfo > 1000) { lastInfo = now; info.update(c); }
      if (now - lastPanels > 250) { lastPanels = now; if (study) study.tick(); if (poll) poll.tick(); stackPanels(); }
      if (names) names.tick({ animals: c.animals, camera: c.camera, wide: c.wide, blocked: c.blocked });
      if (now - decorAt > 60000) { decorAt = now; checkDecor(); }
      if (decor) decor.tick(c.dt || 0, c.t || 0, c.night01 || 0);
    },
  };
}

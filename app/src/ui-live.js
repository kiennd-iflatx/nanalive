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
import { createHolidayDecor } from './holiday-decor.js';

export function mountLiveUi({ root, scene = null, icon = () => null, query = new URLSearchParams(), onStudy = () => {}, log = (m) => console.info(`[ui] ${m}`) } = {}) {
  const on = (n) => flagOn(query, n);
  const info = on('info') ? createInfoStrip({ root, icon }) : null;
  const study = on('study') ? createStudyPanel({ root }) : null;
  const poll = on('poll') ? createPollPanel({ root }) : null;
  const names = on('names') ? createNameTags({ root }) : null;
  let decor = null;
  try { if (scene) decor = createHolidayDecor({ scene, flag: query.get('decor') }); } catch (e) { log(`decor: ${e.message}`); }
  const table = { study, poll, names };
  const ops = [...STUDY_OPS, ...POLL_OPS, ...NAME_OPS].filter((op) => table[op]);
  // study and poll share the top-right corner: the poll goes under the study card while that shows
  function stackPanels() {
    if (!study || !poll) return;
    const under = study.active && study.el.offsetHeight > 0;
    poll.el.style.top = under ? `${study.el.offsetTop + study.el.offsetHeight + Math.round(study.el.offsetHeight * 0.1)}px` : '1.8%';
  }
  let lastInfo = 0, lastPanels = 0, studyOn = false;
  return {
    ops, info, study, poll, names, decor,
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
      if (decor) decor.tick(c.dt || 0, c.t || 0, c.night01 || 0);
    },
  };
}

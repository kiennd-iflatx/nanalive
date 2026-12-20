/**
 * Study-with-me panel (top right): a pomodoro card. The brain sends  study {phase:'focus'|'break', endsAt, round, rounds?}
 * (endsAt: ms since 1970, or seconds) and  study {phase:'off'}.  Focus shows the time left with a bar and the round; break
 * says to rest. The count runs on the page's clock (no per-second commands). Feature flag: ?study=0.
 *   const study = createStudyPanel({ root });  study.run(raw) -> { ok, why? }   study.tick(nowMs)   study.hide()
 *   checkStudy(raw) (pure, tested)   study.active -> 'focus'|'break'|null
 */
import { CARD, div, useUnit, mmss, toMs, T, tx, setPair } from './ui-kit.js';

export const STUDY_OPS = ['study'];
export const FOCUS_MS = 25 * 60000, BREAK_MS = 5 * 60000;

/** -> { ok:true, phase:'off' } | { ok:true, phase, endsAt, round, rounds } | { ok:false, why } */
export function checkStudy(raw) {
  if (!raw || typeof raw !== 'object') return { ok: false, why: 'no study' };
  if (raw.phase === 'off') return { ok: true, phase: 'off' };
  if (raw.phase !== 'focus' && raw.phase !== 'break') return { ok: false, why: 'bad phase' };
  const endsAt = toMs(raw.endsAt);
  if (endsAt == null) return { ok: false, why: 'bad endsAt' };
  const round = Number.isInteger(raw.round) && raw.round >= 1 && raw.round <= 99 ? raw.round : 1;
  const rounds = Number.isInteger(raw.rounds) && raw.rounds >= round && raw.rounds <= 99 ? raw.rounds : 0;
  return { ok: true, phase: raw.phase, endsAt, round, rounds };
}

export function createStudyPanel({ root, now = () => Date.now() } = {}) {
  let cur = null, shownKey = '';
  if (!root) return { run: () => ({ ok: false, why: 'no root' }), tick() {}, hide() {}, get active() { return null; } };
  const doc = root.ownerDocument;
  useUnit(root);
  const el = div(doc, 'ui-study', { ...CARD, position: 'absolute', right: '1.2%', top: '1.8%', zIndex: '5', width: '21%', padding: 'calc(var(--u) * 0.7) calc(var(--u) * 0.8)', opacity: '0', transition: 'opacity .8s ease', textAlign: 'center' }, root);
  const title = div(doc, 'ui-study-title', { color: '#6b3a17', fontSize: 'calc(var(--u) * 1.05)', lineHeight: '1.2' }, el); // (as big as the poll and the info strip: owner 20/12)
  const time = div(doc, 'ui-study-time', { fontSize: 'calc(var(--u) * 3.0)', lineHeight: '1.1', fontVariantNumeric: 'tabular-nums', margin: 'calc(var(--u) * 0.1) 0' }, el);
  const barBox = div(doc, 'ui-study-bar', { height: 'calc(var(--u) * 0.6)', background: '#eadbbd', borderRadius: 'calc(var(--u) * 0.3)', overflow: 'hidden' }, el);
  const bar = div(doc, '', { height: '100%', width: '0%', borderRadius: 'calc(var(--u) * 0.4)' }, barBox);
  const sub = div(doc, 'ui-study-sub', { color: '#7a5636', fontWeight: '700', fontSize: 'calc(var(--u) * 0.9)', marginTop: 'calc(var(--u) * 0.25)' }, el);
  function paint() {
    if (!cur) return;
    const total = cur.phase === 'focus' ? FOCUS_MS : BREAK_MS, left = cur.endsAt - now();
    const key = `${cur.phase}|${cur.round}|${cur.rounds}`;
    if (key !== shownKey) {
      shownKey = key;
      const focus = cur.phase === 'focus', ofs = cur.rounds ? `/${cur.rounds}` : '';
      const ti = tx(focus ? T.study.focus : T.study.break), su = tx(focus ? T.study.focusSub : T.study.breakSub, { round: cur.round, of: ofs });
      setPair(title, ti.vi, ti.en, { enSize: '85%' });
      bar.style.background = focus ? '#f2b232' : '#6f9a3a';
      setPair(sub, su.vi, su.en, { enSize: '90%' });
    }
    time.textContent = mmss(left);
    bar.style.width = `${Math.round(Math.max(0, Math.min(1, left / total)) * 100)}%`;
  }
  return {
    el,
    get active() { return cur ? cur.phase : null; },
    /** A command of the brain (op study): { ok, why? } */
    run(raw) {
      const c = checkStudy(raw);
      if (!c.ok) return c;
      if (c.phase === 'off') { cur = null; el.style.opacity = '0'; return c; }
      cur = c; shownKey = ''; paint(); el.style.opacity = '1';
      return c;
    },
    tick() { if (cur) paint(); },
    hide() { cur = null; el.style.opacity = '0'; },
  };
}

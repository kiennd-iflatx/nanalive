/**
 * Poll panel (right, under the study card): the brain sends  poll {question, options:[a,b,(c)], endsAt, votes:{a:n,b:n}}
 * (again with new votes as they come) and  poll {off:true}.  Live counts with bars; the time left when endsAt is sent.
 * Votes are keyed by the option text. Feature flag: ?poll=0.
 *   const poll = createPollPanel({ root });  poll.run(raw) -> { ok, why? }   poll.tick()   poll.hide()
 *   checkPoll(raw) (pure, tested)
 */
import { CARD, div, useUnit, clip, mmss, toMs, T, tx, setPair } from './ui-kit.js';

export const POLL_OPS = ['poll'];
/** (live 20/12: a brain restart left a panel at 00:00 for ever) the panel hides itself this long after endsAt when no end / result came */
export const POLL_GRACE_MS = 6000;

/** -> { ok:true, off:true } | { ok:true, question, options:[{text, votes, pct}], endsAt|null, total } | { ok:false, why } */
export function checkPoll(raw) {
  if (!raw || typeof raw !== 'object') return { ok: false, why: 'no poll' };
  if (raw.off) return { ok: true, off: true };
  const question = clip(raw.question, 70);
  if (!question) return { ok: false, why: 'no question' };
  const optsEn = Array.isArray(raw.optionsEn) ? raw.optionsEn.map((o) => clip(o, 40)) : [];
  // the English question carries the options' English names (the template once left the Vietnamese ones in it: "trà gừng, trà hoa cúc or peach tea")
  let questionEn = clip(raw.questionEn, 100);
  (Array.isArray(raw.options) ? raw.options : []).forEach((o, i) => { const vi = clip(typeof o === 'object' && o ? o.text : o, 32); if (vi && optsEn[i] && optsEn[i] !== vi) questionEn = questionEn.split(vi).join(optsEn[i]); });
  const texts = (Array.isArray(raw.options) ? raw.options : []).map((o) => clip(typeof o === 'object' && o ? o.text : o, 32)).filter(Boolean).slice(0, 3);
  if (texts.length < 2) return { ok: false, why: 'need 2 options' };
  const v = raw.votes && typeof raw.votes === 'object' && !Array.isArray(raw.votes) ? raw.votes : {};
  const counts = texts.map((t) => { const n = Number(Object.hasOwn(v, t) ? v[t] : 0); return Number.isFinite(n) && n > 0 ? Math.min(99999, Math.floor(n)) : 0; });
  const total = counts.reduce((s, n) => s + n, 0);
  return { ok: true, question, questionEn, options: texts.map((text, i) => ({ text, en: optsEn[i] || '', votes: counts[i], pct: total ? Math.round((counts[i] / total) * 100) : 0 })), endsAt: raw.endsAt == null ? null : toMs(raw.endsAt), total };
}

export function createPollPanel({ root, now = () => Date.now() } = {}) {
  let cur = null;
  if (!root) return { run: () => ({ ok: false, why: 'no root' }), tick() {}, hide() {} };
  const doc = root.ownerDocument;
  useUnit(root);
  // (owner 20/12: polls are the channel's first thing: the panel was ~150 px of a 1280 frame, the options ~9 px tall) as big as the
  // info strip: ~21 % of the frame, the question at the strip's title size; each option a big English label, the audience's
  // language small under it, a vote bar and a big count; the time left large
  const el = div(doc, 'ui-poll', { ...CARD, position: 'absolute', right: '1.2%', top: '1.8%', zIndex: '5', width: '21%', padding: 'calc(var(--u) * 0.7) calc(var(--u) * 0.8)', fontSize: 'calc(var(--u) * 1.05)', opacity: '0', transition: 'opacity .8s ease' }, root);
  const q = div(doc, 'ui-poll-q', { color: '#6b3a17', fontSize: 'calc(var(--u) * 1.05)', marginBottom: 'calc(var(--u) * 0.5)', lineHeight: '1.2' }, el);
  const list = div(doc, 'ui-poll-list', {}, el);
  const foot = div(doc, 'ui-poll-foot', { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 'calc(var(--u) * 0.5)', color: '#7a5636', fontWeight: '800', marginTop: 'calc(var(--u) * 0.3)' }, el);
  const footVotes = div(doc, 'ui-poll-votes', { fontSize: 'calc(var(--u) * 0.85)', lineHeight: '1.15' }, foot);
  const footLeft = div(doc, 'ui-poll-left', { fontSize: 'calc(var(--u) * 1.5)', lineHeight: '1', fontVariantNumeric: 'tabular-nums', color: '#6b3a17', whiteSpace: 'nowrap' }, foot);
  function draw() {
    setPair(q, `🗳️ ${cur.question}`, cur.questionEn ? `🗳️ ${cur.questionEn}` : '', { enSize: '78%', big: `🗳️ ${T.poll.ask.en}` });
    list.textContent = '';
    cur.options.forEach((o, i) => {
      const r = div(doc, 'ui-poll-opt', { position: 'relative', minHeight: 'calc(var(--u) * 2.7)', marginBottom: 'calc(var(--u) * 0.4)', background: '#eadbbd', borderRadius: 'calc(var(--u) * 0.55)', overflow: 'hidden' }, list);
      div(doc, '', { position: 'absolute', left: '0', top: '0', bottom: '0', width: `${o.pct}%`, background: ['#f2b232', '#8cbf55', '#ef9277'][i], transition: 'width .6s ease' }, r);
      const t = div(doc, '', { position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'calc(var(--u) * 0.5)', padding: 'calc(var(--u) * 0.3) calc(var(--u) * 0.55)', minHeight: 'calc(var(--u) * 2.7)', boxSizing: 'border-box' }, r);
      const a = doc.createElement('span'); setPair(a, `${'ABC'[i]}. ${o.text}`, o.en ? `${'ABC'[i]}. ${o.en}` : '', { enSize: '72%', big: tx(T.poll.option, { x: 'ABC'[i] }).en });
      Object.assign(a.style, { fontSize: 'calc(var(--u) * 1.05)', lineHeight: '1.12', minWidth: '0', overflowWrap: 'anywhere' });
      const b = doc.createElement('span'); b.textContent = `${o.votes}`; Object.assign(b.style, { fontVariantNumeric: 'tabular-nums', fontSize: 'calc(var(--u) * 1.6)', fontWeight: '900', color: '#4a2c10', flex: 'none' });
      t.append(a, b);
    });
    paintFoot();
  }
  function paintFoot() {
    if (!cur) return;
    const left = cur.endsAt ? cur.endsAt - now() : null;
    const v = tx(T.poll.votes, { n: cur.total }), l = left != null ? tx(T.poll.left, { t: mmss(left) }) : null;
    setPair(footVotes, v.vi, v.en, { enSize: '80%' });
    footLeft.textContent = left != null ? `⏳ ${mmss(left)}` : '';
  }
  return {
    el,
    get active() { return !!cur; },
    run(raw) {
      const c = checkPoll(raw);
      if (!c.ok) return c;
      if (c.off) { cur = null; el.style.opacity = '0'; return c; }
      cur = c; draw(); el.style.opacity = '1';
      return c;
    },
    tick() {
      if (cur && cur.endsAt && now() > cur.endsAt + POLL_GRACE_MS) { cur = null; el.style.opacity = '0'; return; }
      paintFoot();
    },
    hide() { cur = null; el.style.opacity = '0'; },
  };
}

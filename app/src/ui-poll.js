/**
 * Poll panel (right, under the study card): the brain sends  poll {question, options:[a,b,(c)], endsAt, votes:{a:n,b:n}}
 * (again with new votes as they come) and  poll {off:true}.  Live counts with bars; the time left when endsAt is sent.
 * Votes are keyed by the option text. Feature flag: ?poll=0.
 *   const poll = createPollPanel({ root });  poll.run(raw) -> { ok, why? }   poll.tick()   poll.hide()
 *   checkPoll(raw) (pure, tested)
 */
import { CARD, div, useUnit, clip, mmss, toMs, T, tx, setPair } from './ui-kit.js';

export const POLL_OPS = ['poll'];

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
  const el = div(doc, 'ui-poll', { ...CARD, position: 'absolute', right: '1.2%', top: '1.8%', zIndex: '5', width: '12.5%', padding: 'calc(var(--u) * 0.5) calc(var(--u) * 0.6)', fontSize: 'calc(var(--u) * 0.72)', opacity: '0', transition: 'opacity .8s ease' }, root);
  const q = div(doc, 'ui-poll-q', { color: '#6b3a17', fontSize: 'calc(var(--u) * 0.75)', marginBottom: 'calc(var(--u) * 0.35)', lineHeight: '1.15' }, el);
  const list = div(doc, 'ui-poll-list', {}, el);
  const foot = div(doc, 'ui-poll-foot', { color: '#7a5636', fontWeight: '700', fontSize: 'calc(var(--u) * 0.62)', marginTop: 'calc(var(--u) * 0.2)' }, el);
  function draw() {
    setPair(q, `🗳️ ${cur.question}`, cur.questionEn ? `🗳️ ${cur.questionEn}` : '', { enSize: '85%' });
    list.textContent = '';
    cur.options.forEach((o, i) => {
      const r = div(doc, 'ui-poll-opt', { position: 'relative', minHeight: 'calc(var(--u) * 1.6)', marginBottom: 'calc(var(--u) * 0.3)', background: '#eadbbd', borderRadius: 'calc(var(--u) * 0.5)', overflow: 'hidden' }, list);
      div(doc, '', { position: 'absolute', left: '0', top: '0', bottom: '0', width: `${o.pct}%`, background: ['#f2b232', '#6f9a3a', '#e07a5f'][i], transition: 'width .6s ease' }, r);
      const t = div(doc, '', { position: 'absolute', left: 'calc(var(--u) * 0.4)', right: 'calc(var(--u) * 0.4)', top: '0', bottom: '0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'calc(var(--u) * 0.5)', whiteSpace: 'nowrap' }, r);
      const a = doc.createElement('span'); setPair(a, `${'ABC'[i]}. ${o.text}`, o.en && o.en !== o.text ? `${'ABC'[i]}. ${o.en}` : '', { enSize: '75%' }); a.style.overflow = 'hidden'; a.style.textOverflow = 'ellipsis'; a.style.lineHeight = '1.05';
      const b = doc.createElement('span'); b.textContent = `${o.votes}`; b.style.fontVariantNumeric = 'tabular-nums';
      t.append(a, b);
    });
    paintFoot();
  }
  function paintFoot() {
    if (!cur) return;
    const left = cur.endsAt ? cur.endsAt - now() : null;
    const v = tx(T.poll.votes, { n: cur.total }), l = left != null ? tx(T.poll.left, { t: mmss(left) }) : null;
    setPair(foot, `${v.vi}${l ? ` · ${l.vi}` : ''}`, `${v.en}${l ? ` · ${l.en}` : ''}`, { enSize: '90%' });
  }
  return {
    el,
    run(raw) {
      const c = checkPoll(raw);
      if (!c.ok) return c;
      if (c.off) { cur = null; el.style.opacity = '0'; return c; }
      cur = c; draw(); el.style.opacity = '1';
      return c;
    },
    tick() { paintFoot(); },
    hide() { cur = null; el.style.opacity = '0'; },
  };
}

/**
 * The song show's words on the picture: the opening card in the middle, the lyric lines at the bottom, the thin film bars, the darker edge. English big,
 * the small line in the viewer's language (docs/TEXT-LANGUAGES.md). All driven by the show's clock (no CSS animation: the offline render steps it).
 * A tall picture (9:16) keeps every word inside the middle that the apps leave free.
 */
const el = (cls, css, parent) => { const d = document.createElement('div'); d.className = cls; Object.assign(d.style, css); parent.append(d); return d; };
const S = (x) => { const u = Math.min(1, Math.max(0, x)); return u * u * (3 - 2 * u); };

/** The blurred edge of a hiding place (the 'secret' style: she is filmed from behind leaves / a curtain): two soft masses at the sides, never in the middle. */
function hide(kind, side) {
  const r = (i, k) => { const x = Math.sin(i * 12.9898 + side * 7 + k * 78.233) * 43758.5453; return x - Math.floor(x); }; let g = '';
  if (kind === 'curtain') for (let i = 0; i < 4; i += 1) g += `<rect x="${i * 22 - 6}" y="-10" width="26" height="220" fill="${i % 2 ? '#7a4a3a' : '#96604a'}"/>`;
  else for (let i = 0; i < 26; i += 1) { const x = r(i, 1) ** 1.6 * 78; const y = r(i, 2) * 210 - 5; const s = 14 + r(i, 3) * 20; g += `<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) rotate(${(r(i, 4) * 360).toFixed(0)})"><path d="M0 ${-s} Q${(s * 0.62).toFixed(0)} 0 0 ${s} Q${(-s * 0.62).toFixed(0)} 0 0 ${-s}Z" fill="${['#2f5c2a', '#3f7a33', '#27502a', '#5b9a3c'][i % 4]}"/></g>`; }
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 200" preserveAspectRatio="none">${side > 0 ? `<g transform="translate(100 0) scale(-1 1)">${g}</g>` : g}</svg>`)}")`;
}

/** (owner 22/12) English only by default: the page turns the small second line on with ?ui=both. */
export const songSecond = { on: false };

export function createSongUi({ root, bars = true, front = null, tone = '#ffe08a' }) {
  const tall = root.clientHeight > root.clientWidth; const u = (tall ? root.clientWidth * 1.5 : root.clientWidth) / 100;
  const box = el('song-ui', { position: 'absolute', inset: '0', pointerEvents: 'none', zIndex: '4', overflow: 'hidden', fontFamily: 'inherit' }, root);
  const edge = el('song-edge', { position: 'absolute', inset: '0', background: 'radial-gradient(ellipse at 50% 48%, rgba(10,8,30,0) 52%, rgba(10,8,30,0.62) 118%)', opacity: '0' }, box);
  const hides = front ? [-1, 1].map((s) => { const d = el(`song-hide${s}`, { position: 'absolute', top: '-6%', height: '112%', width: tall ? '30%' : '26%', [s < 0 ? 'left' : 'right']: '-4%', background: hide(front, s), backgroundSize: '100% 100%', filter: `blur(${(u * 0.75).toFixed(1)}px)`, opacity: '0', willChange: 'transform' }, box); return d; }) : []; let hideK = 0;
  const veil = el('song-veil', { position: 'absolute', inset: '0', background: '#0a0818', opacity: '0' }, box);
  const barCss = { position: 'absolute', left: '0', right: '0', height: '6.2%', background: '#07060d', opacity: bars && !tall ? '1' : '0' };
  const top = el('song-bar', { ...barCss, top: '0', transform: 'translateY(-101%)' }, box); const bot = el('song-bar', { ...barCss, bottom: '0', transform: 'translateY(101%)' }, box);
  const card = el('song-card', { position: 'absolute', left: '50%', top: tall ? '30%' : '40%', transform: 'translate(-50%,-50%)', textAlign: 'center', color: '#fff', opacity: '0', textShadow: `0 0 ${u * 1.6}px rgba(20,10,40,.8), 0 ${u * 0.12}px ${u * 0.5}px rgba(0,0,0,.6)`, width: tall ? '78%' : '70%' }, box);
  const cTop = el('song-card-a', { fontSize: `${u * 1.25}px`, letterSpacing: `${u * 0.22}px`, textTransform: 'uppercase', opacity: '.9' }, card); const cBig = el('song-card-b', { fontSize: `${u * 3.5}px`, fontWeight: '800', lineHeight: '1.15', margin: `${u * 0.5}px 0` }, card);
  const cWhy = el('song-card-c', { fontSize: `${u * 1.7}px`, fontWeight: '600' }, card); const cSub = el('song-card-d', { fontSize: `${u * 1.2}px`, opacity: '.85', marginTop: `${u * 0.4}px` }, card);
  const lyr = el('song-lyr', { position: 'absolute', left: '50%', bottom: tall ? '27%' : '9.5%', transform: 'translateX(-50%)', textAlign: 'center', color: '#fff', fontWeight: '800', fontSize: `${u * 2.5}px`, lineHeight: '1.25', width: tall ? '80%' : '66%', textShadow: `0 0 ${u * 0.8}px rgba(20,10,40,.85), 0 ${u * 0.1}px ${u * 0.3}px rgba(0,0,0,.7)`, opacity: '0' }, box);
  const hint = el('song-hint', { position: 'absolute', right: '2.2%', bottom: tall ? '27%' : '9%', color: '#fff', textAlign: 'right', fontSize: `${u * 1.25}px`, fontWeight: '700', textShadow: '0 1px 6px rgba(0,0,0,.7)', opacity: '0' }, box); const hintSub = el('song-hint-b', { fontSize: '78%', opacity: '.85' }, hint);
  const names = Array.from({ length: 12 }, () => el('song-name', { position: 'absolute', left: '0', top: '0', color: '#fff3d0', fontWeight: '800', fontSize: `${u * 1.05}px`, whiteSpace: 'nowrap', textShadow: '0 0 6px rgba(120,50,10,.9), 0 1px 3px rgba(0,0,0,.6)', opacity: '0' }, box));
  hint.prepend(document.createTextNode('')); let line = null; const was = new Map();
  const set = (o, k, v) => { const key = o.className + k; if (was.get(key) !== v) { was.set(key, v); o.style[k] = v; } };
  // (the words' own times: each lights up as it is sung, the one being sung in the show's colour and a little up; a line without them stands as it is)
  const sung = []; const write = (l) => { sung.length = 0; lyr.textContent = '♪ '; if (!l.w) { lyr.append(l.text); return; } let at = 0; for (const w of l.w) { if (w[2] > at) lyr.append(l.text.slice(at, w[2])); const d = document.createElement('span'); d.textContent = l.text.slice(w[2], w[3]); d.style.display = 'inline-block'; lyr.append(d); sung.push({ d, t0: w[0], t1: w[1], k: '' }); at = w[3]; } };
  const light = (t) => { for (const w of sung) { const u = Math.min(1, Math.max(0, (t - w.t0 + 0.05) / 0.1)); const on = t < Math.max(w.t1, w.t0 + 0.22); const k = u <= 0 ? 'to come' : on ? `on ${u.toFixed(1)}` : 'done'; if (k === w.k) continue; w.k = k; w.d.style.opacity = u <= 0 ? '0.5' : (0.5 + 0.5 * u).toFixed(2); w.d.style.color = u > 0 && on ? tone : '#fff'; w.d.style.transform = u > 0 && on ? `translateY(${(-0.09 * u).toFixed(3)}em)` : ''; } };
  return {
    el: box,
    card({ over = '', big = '', why = '', sub = '' }) { cTop.textContent = over; cBig.textContent = big; cWhy.textContent = why; cSub.textContent = songSecond.on ? sub : ''; },
    /** The names on the lanterns: L = [{ name, x, y (0..1 of the picture), k }]. */
    names(L) { names.forEach((d, i) => { const n = L[i]; const o = n && n.k > 0.02 ? n.k : 0; if (n && d.textContent !== n.name) d.textContent = n.name; const q = o.toFixed(2); if (d.style.opacity !== q) d.style.opacity = q; if (o) d.style.transform = `translate(${(n.x * root.clientWidth).toFixed(1)}px, ${(n.y * root.clientHeight).toFixed(1)}px) translate(-50%, 0) scale(${(n.s || 1).toFixed(2)})`; }); },
    hint(en, sub) { hint.firstChild.textContent = en; hintSub.textContent = songSecond.on ? (sub || '') : ''; },
    /** o: { k: the show's fade 0..1, card: 0..1, line: { text, w? } | null, lineK, t: the song's time, hint: 0..1, veil: 0..1 } */
    tick(o) {
      const b = S(o.k); set(top, 'transform', `translateY(${(-101 * (1 - b)).toFixed(1)}%)`); set(bot, 'transform', `translateY(${(101 * (1 - b)).toFixed(1)}%)`); set(edge, 'opacity', b.toFixed(2)); set(veil, 'opacity', (o.veil || 0).toFixed(2));
      if (hides.length) { hideK += ((o.front || 0) - hideK) * (o.front && hideK < 0.02 ? 1 : Math.min(1, (o.dt || 0.03) * 12)); hides.forEach((d, i) => { set(d, 'opacity', (0.96 * hideK).toFixed(2)); set(d, 'transform', `translate(${((i ? 1 : -1) * 6 + (o.shift || 0) * 26).toFixed(2)}%, ${(Math.sin((o.shift || 0) * 9) * 0.8).toFixed(2)}%) rotate(${(Math.sin((o.shift || 0) * 7 + i) * 1.2).toFixed(2)}deg)`); set(d, 'filter', `blur(${(u * 0.75).toFixed(1)}px) brightness(${(1 - 0.72 * (o.night || 0)).toFixed(2)})`); }); }
      set(card, 'opacity', S(o.card || 0).toFixed(2)); set(hint, 'opacity', S(o.hint || 0).toFixed(2));
      if (o.line && o.line !== line) { line = o.line; write(line); } if (sung.length) light(o.t); set(lyr, 'opacity', S(o.lineK || 0).toFixed(2));
    },
    dispose() { box.remove(); },
  };
}

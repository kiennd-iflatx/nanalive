/**
 * Over the visitors' heads (docs/VISITORS.md): a name tag (the country flag if the viewer set one with !flag, then the platform's mark: YouTube red, Twitch purple, Kick green, then the name)
 * and a short chat bubble; over Nana a short bubble "@name …" when she answers one of them (the subtitle at the bottom
 * stays as it is). The look is the Zoo game's head tags (ZooOnline client/src/styles/hud/nametags.css: .nametag on a dark
 * translucent plate, white heavy text; .bubble on paper with an ink edge, at most 3 lines, a pop), sized for the stream
 * with the page's unit (--u, ./ui-kit.js). DOM only: written when something moves or changes.
 *
 *   const ui = createVisitorsUi({ root });  ui.tick({ visitors, nana, nanaBubble, camera, blocked })
 */
import { Vector3 } from 'three';
import { div, useUnit } from './ui-kit.js';

/** "JP" -> the flag emoji (two regional indicators); anything else: nothing */
export const flagEmoji = (code) => (/^[A-Z]{2}$/.test(code || '') ? String.fromCodePoint(...[...code].map((c) => 0x1F1E6 + c.charCodeAt(0) - 65)) : '');
export const MARKS = { yt: { bg: '#ff0033', fg: '#fff', t: '▶' }, tw: { bg: '#9146ff', fg: '#fff', t: 'T' }, kick: { bg: '#53fc18', fg: '#0b0b0b', t: 'K' }, dev: { bg: '#8a8f98', fg: '#fff', t: '•' } };
const MAX_D = 26; const BUBBLE_D = 34;
const FONT = "var(--font, Nunito, 'Noto Sans CJK JP', 'Noto Sans CJK KR', 'Noto Sans CJK SC', sans-serif)";
const POP = [{ transform: 'scale(.7) translateY(4px)', opacity: 0 }, { transform: 'none', opacity: 1 }];

export function createVisitorsUi({ root } = {}) {
  if (!root) return { tick() {} };
  const doc = root.ownerDocument;
  useUnit(root);
  const layer = div(doc, 'visitor-tags', { position: 'absolute', inset: '0', zIndex: '4', pointerEvents: 'none', overflow: 'hidden' }, root);
  const seen = new Set(); const RAYS = 8;
  const tags = new Map(); // id -> { el, tag, bubble, name, text, shown, hid }
  const v3 = new Vector3(); const p3 = new Vector3(); let rays = 0; let rayMs = 400;
  function make(id) {
    const el = div(doc, 'headtag', { position: 'absolute', left: '0', top: '0', display: 'none', flexDirection: 'column', alignItems: 'center', willChange: 'transform' }, layer);
    const bubble = div(doc, 'bubble', {
      position: 'relative', maxWidth: 'calc(var(--u) * 15)', width: 'max-content', marginBottom: 'calc(var(--u) * 0.35)', padding: 'calc(var(--u) * 0.3) calc(var(--u) * 0.6)',
      font: `700 calc(var(--u) * 0.95)/1.3 ${FONT}`, color: 'var(--ink, #4a3320)', background: 'var(--paper, #fff8e7)', border: 'calc(var(--u) * 0.12) solid var(--edge, #4a3320)',
      borderRadius: 'calc(var(--u) * 0.45)', boxShadow: '0 calc(var(--u) * 0.18) 0 rgba(74,51,32,.35)', overflowWrap: 'anywhere', display: 'none',
      WebkitBoxOrient: 'vertical', WebkitLineClamp: '3', overflow: 'hidden', textAlign: 'left',
    }, el);
    const tag = div(doc, 'nametag', { display: id === 'nana' ? 'none' : 'flex', alignItems: 'center', gap: 'calc(var(--u) * 0.3)', padding: 'calc(var(--u) * 0.08) calc(var(--u) * 0.45)', borderRadius: 'calc(var(--u) * 0.3)', whiteSpace: 'nowrap',
      font: `800 calc(var(--u) * 0.78)/1.2 ${FONT}`, color: '#fff', background: 'rgba(58,40,26,.72)', textShadow: '0 1px 0 rgba(0,0,0,.35)' }, el);
    const flag = div(doc, 'flag', { display: 'none', alignItems: 'center', justifyContent: 'center', height: 'calc(var(--u) * 0.95)', font: `400 calc(var(--u) * 0.82)/1 "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif`, textShadow: 'none' }, tag); // (the emoji flag: before the platform mark; nothing without one)
    const mark = div(doc, 'mark', { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 'calc(var(--u) * 0.95)', height: 'calc(var(--u) * 0.95)', borderRadius: 'calc(var(--u) * 0.22)', font: `900 calc(var(--u) * 0.6)/1 ${FONT}` }, tag);
    const name = div(doc, 'name', {}, tag);
    const t = { el, tag, flag, mark, nameEl: name, flagCode: '', bubble, name: '', text: '', plat: '', shown: false, hid: { at: -1e9, v: true } }; // (hid: nothing shown before its first look)
    tags.set(id, t); return t;
  }
  function place(id, obj, head, top, { name = '', platform = 'dev', flag = '', bubble = null, soft = false, camera, blocked, clock, w, h }) {
    const t = tags.get(id) || make(id);
    head.getWorldPosition(v3); v3.y += top;
    const d = v3.distanceTo(camera.position);
    let ok = obj.visible !== false && d < (bubble ? BUBBLE_D : MAX_D) && d > 0.6;
    let p = null;
    if (ok) { p = p3.copy(v3).project(camera); ok = p.z < 1 && Math.abs(p.x) < 0.98 && p.y < 1.05 && p.y > -0.95; }
    // (a wall before the head: a ray on the home, only for a tag in the picture; a crowd: a few rays a frame, each head less often)
    if (ok && blocked) { if (clock - t.hid.at > rayMs && rays > 0) { rays -= 1; t.hid.at = clock; t.hid.v = !!blocked(v3, camera); } ok = !t.hid.v; }
    if (!ok) { if (t.shown) { t.shown = false; t.el.style.display = 'none'; } return; }
    if (t.name !== name && id !== 'nana') { t.name = name; t.nameEl.textContent = name; }
    if (t.plat !== platform && id !== 'nana') { t.plat = platform; const m = MARKS[platform] || MARKS.dev; Object.assign(t.mark.style, { background: m.bg, color: m.fg }); t.mark.textContent = m.t; }
    if (t.flagCode !== flag && id !== 'nana') { t.flagCode = flag; t.flag.textContent = flagEmoji(flag); t.flag.style.display = flag ? 'inline-flex' : 'none'; }
    const text = bubble || '';
    if (t.soft !== soft) { t.soft = soft; t.bubble.style.opacity = soft ? '0.72' : '1'; t.bubble.style.fontSize = soft ? 'calc(var(--u) * 0.78)' : 'calc(var(--u) * 0.95)'; } // (her sleep: a quiet bubble)
    if (t.text !== text) {
      t.text = text; t.bubble.textContent = text; t.bubble.style.display = text ? '-webkit-box' : 'none';
      if (text && t.bubble.animate) t.bubble.animate(POP, { duration: 220, easing: 'ease-out' });
    }
    if (id === 'nana' && !text) { if (t.shown) { t.shown = false; t.el.style.display = 'none'; } return; }
    if (!t.shown) { t.shown = true; t.el.style.display = 'flex'; }
    // nearer = a little bigger (the Zoo tags shrink as the camera pulls back), never past the plain size
    const k = Math.max(0.72, Math.min(1, 9 / Math.max(1, d)));
    t.el.style.transform = `translate(${Math.round((p.x * 0.5 + 0.5) * w)}px, ${Math.round((-p.y * 0.5 + 0.5) * h)}px) translate(-50%, -100%) scale(${k.toFixed(2)})`;
    t.el.style.transformOrigin = '50% 100%';
  }
  return {
    el: layer,
    tick({ visitors = [], nana = null, nanaBubble = null, camera = null, blocked = null, slow = 1 } = {}) { // (slow: the wall checks this much rarer, frame-budget.js)
      if (!camera) return;
      const w = root.clientWidth || 1280; const h = root.clientHeight || 720; const clock = performance.now();
      seen.clear(); rays = visitors.length <= 24 ? 99 : Math.ceil(RAYS / slow); rayMs = Math.max(400, visitors.length * 5) * slow;
      for (const v of visitors) {
        if (!v.inScene) continue;
        const head = v.nana.model.bones.HeadTop_End || v.nana.model.bones.Head; if (!head) continue;
        seen.add(v.id);
        place(v.id, v.nana.object3d, head, 0.22, { name: v.name, platform: v.platform, flag: v.flag || '', bubble: v.bubble ? v.bubble.text : null, soft: !!(v.bubble && v.bubble.soft), camera, blocked, clock, w, h });
      }
      if (nana) {
        const head = nana.model.bones.HeadTop_End || nana.model.bones.Head;
        seen.add('nana');
        if (head) place('nana', nana.object3d, head, 0.3, { bubble: nanaBubble ? `@${nanaBubble.name} ${nanaBubble.text}` : null, camera, blocked, clock, w, h });
      }
      for (const [id, t] of tags) if (!seen.has(id)) { t.el.remove(); tags.delete(id); }
    },
  };
}

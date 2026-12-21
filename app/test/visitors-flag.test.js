// The viewer's country flag on the visitor's name tag (brain: !flag vn; the enter op carries flag:'VN'): the op is checked (an old brain
// sends none, a wrong code is dropped), the fake crowd of the dev page has flags for about half, the tag draws the emoji BEFORE the
// platform mark, nothing without one, and a second enter updates it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera } from 'three';
import { checkVisitorCmd } from '../src/visitors.js';
import { createVisitorsUi, flagEmoji } from '../src/visitors-ui.js';

test('the enter op: a valid ISO code is kept, anything else is dropped, an old brain (no flag) still works', () => {
  const enter = (extra) => checkVisitorCmd({ op: 'visitor', action: 'enter', vid: 'v1', name: 'Bin', platform: 'yt', look: 1, ...extra });
  assert.equal(enter({ flag: 'JP' }).args.flag, 'JP');
  for (const bad of ['jp', 'JPN', '🇯🇵', 5, '<b>', null, '']) assert.equal(enter({ flag: bad }).args.flag, '', String(bad));
  assert.equal(enter({}).ok, true); assert.equal(enter({}).args.flag, '');
});

test('flagEmoji: the two regional indicators of the code, nothing for anything else', () => {
  assert.equal(flagEmoji('VN'), '🇻🇳'); assert.equal(flagEmoji('br'), ''); assert.equal(flagEmoji(''), ''); assert.equal(flagEmoji(undefined), '');
});

function fakeDoc() {
  const doc = { createElement() { const e = { style: { setProperty() {} }, children: [], textContent: '', parent: null, append(...k) { this.children.push(...k); }, appendChild(k) { this.children.push(k); k.parent = this; return k; }, remove() { if (this.parent) this.parent.children = this.parent.children.filter((x) => x !== this); }, setAttribute() {}, animate() {}, classList: { add() {} } }; e.ownerDocument = doc; return e; } };
  return doc;
}
const walk = (e, f) => { f(e); for (const c of e.children || []) walk(c, f); };

test('the name tag: flag (the emoji) first, then the platform mark, then the name; nothing for a viewer without one; a change updates it', () => {
  const doc = fakeDoc(); const root = doc.createElement('div'); root.clientWidth = 1280; root.clientHeight = 720;
  const ui = createVisitorsUi({ root });
  const cam = new PerspectiveCamera(50, 16 / 9, 0.1, 100); cam.position.set(0, 1.5, 6); cam.lookAt(0, 1.5, 0); cam.updateMatrixWorld(true);
  const person = (id, extra) => ({ id, name: id, platform: 'yt', inScene: true, bubble: null, ...extra, nana: { object3d: { visible: true }, model: { bones: { Head: { getWorldPosition: (v) => v.set(id === 'a' ? -1 : 1, 1.6, 0) } } } } });
  const a = person('a', { flag: 'JP' }); const b = person('b', {});
  ui.tick({ visitors: [a, b], camera: cam });
  const tags = []; walk(ui.el, (e) => { if (e.children && e.children.some((c) => c.textContent === 'a' || c.textContent === 'b')) tags.push(e); });
  assert.equal(tags.length, 2, 'two name tags');
  const tagA = tags.find((t) => t.children.some((c) => c.textContent === 'a')); const tagB = tags.find((t) => t.children.some((c) => c.textContent === 'b'));
  assert.equal(tagA.children.length, 3, 'flag, mark, name');
  assert.equal(tagA.children[0].textContent, '🇯🇵'); assert.equal(tagA.children[0].style.display, 'inline-flex');
  assert.equal(tagA.children[1].textContent, '▶'); assert.equal(tagA.children[2].textContent, 'a');
  assert.equal(tagB.children[0].style.display, 'none', 'no flag: nothing shown, no space');
  a.flag = 'BR'; b.flag = 'VN'; ui.tick({ visitors: [a, b], camera: cam });
  assert.equal(tagA.children[0].textContent, '🇧🇷'); assert.equal(tagB.children[0].textContent, '🇻🇳'); assert.equal(tagB.children[0].style.display, 'inline-flex');
  a.flag = ''; ui.tick({ visitors: [a, b], camera: cam });
  assert.equal(tagA.children[0].style.display, 'none');
});

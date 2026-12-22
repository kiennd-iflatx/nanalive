// interact: the board (op board) on the page: the brain's fields checked and clipped, every text escaped, the lit
// step / the ticks / the bar follow `current`, four looks, show:false hides; placed at the left edge, not the middle.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { setLangMode } from '../src/ui-kit.js';
import { createBoardV2, checkBoard, boardHtml, GENRES } from '../src/board-v2.js';

setLangMode('both'); // (these checks read the Vietnamese lines: the old pair mode; the default is English only, see ui-live.test.js)
const CANH_BI = JSON.parse(fs.readFileSync(new URL('../../brain/knowledge/recipes/canh-bi.json', import.meta.url), 'utf8'));
const raw = (over = {}) => ({ op: 'board', show: true, genre: 'recipe', title: CANH_BI.title, forName: 'Bin', materials: [{ qty: 'nửa quả', name: 'bí đỏ' }, { qty: '1 củ', name: 'hành tím' }, { name: 'rau mùi' }], steps: CANH_BI.steps.map((s) => ({ text: s.text })), current: 2, done: false, ...over });

// the smallest DOM the board needs
function fakeRoot() {
  const kids = [];
  const doc = { createElement: () => ({ style: {}, innerHTML: '', className: '' }) };
  return { ownerDocument: doc, append: (e) => kids.push(e), kids };
}

test('the fields: checked and clipped; no steps = not shown; an unknown look = recipe', () => {
  const c = checkBoard(raw({ genre: 'weird', title: 'x'.repeat(90), current: 99 }));
  assert.equal(c.genre, 'recipe'); assert.ok(c.title.length <= 36); assert.equal(c.current, 5);
  assert.deepEqual(checkBoard({ show: true, steps: [] }), { ok: false, why: 'no steps' });
  assert.deepEqual(checkBoard({ show: false }), { ok: true, show: false });
});

test('the markup: the asker, the materials with quantities, the steps numbered, the lit one, the ticks, the bar; text escaped', () => {
  const h = boardHtml(checkBoard(raw()));
  assert.ok(h.includes('Cho Bin') && h.includes('nửa quả bí đỏ') && h.includes('Nguyên liệu:') && h.includes('Tiến độ: 2/5'));
  assert.equal((h.match(/board-step lit/g) || []).length, 1);
  assert.ok(/board-step lit[^>]*>.*3\. Step 3<span[^>]*>Cho bí vào đảo/.test(h), 'the 3rd step lit');
  assert.equal((h.match(/✓/g) || []).length, 2, 'two ticked');
  assert.ok(/width:40%/.test(h), 'the bar at 2/5');
  const all = boardHtml(checkBoard(raw({ current: 5, done: true })));
  assert.equal((all.match(/✓/g) || []).length, 5); assert.ok(!/board-step lit/.test(all)); assert.ok(/width:100%/.test(all));
  const bad = boardHtml(checkBoard(raw({ title: '<img src=x onerror=alert(1)>', forName: '"><script>', steps: [{ text: '<b>x</b>' }] })));
  assert.ok(!/<img|<script|<b>/.test(bad), 'no markup from the brain');
  for (const g of GENRES) assert.ok(boardHtml(checkBoard(raw({ genre: g }))).includes(`board-${g}`), g);
  assert.ok(boardHtml(checkBoard(raw({ genre: 'garden' }))).includes('Vật liệu:'));
});

test('on the page: drawn at the left edge (2 %, from 14 % down, 21 % wide: not the middle, not the subtitles), shown, then hidden', () => {
  const root = fakeRoot();
  const b = createBoardV2({ root, frame: () => 1920, log: () => {} });
  const res = [];
  b.run(raw(), (ok, why) => res.push([ok, why]));
  assert.deepEqual(res[0], [true, undefined]);
  const el = root.kids[0];
  assert.equal(el.style.left, '2%'); assert.equal(el.style.top, '14%'); assert.equal(el.style.width, '21%'); assert.equal(el.style.opacity, '1');
  assert.ok(parseFloat(el.style.top) + parseFloat(el.style.maxHeight) <= 80, 'ends above the subtitles (bottom 7 %)');
  assert.ok(el.innerHTML.includes('CANH') || el.innerHTML.includes('Canh bí đỏ'));
  assert.equal(b.seen.board.current, 2);
  b.run({ op: 'board', show: false }, (ok) => res.push([ok]));
  assert.equal(el.style.opacity, '0'); assert.equal(b.seen.board, null);
  b.run({ op: 'board', show: true, steps: 'x' }, (ok, why) => res.push([ok, why]));
  assert.deepEqual(res.at(-1), [false, 'no steps']);
});

test('main-v2 hands op board to the board (before the game\'s check) and keeps it on window.__nana', () => {
  const src = fs.readFileSync(new URL('../src/main-v2.js', import.meta.url), 'utf8');
  assert.ok(/import \{ createBoardV2 \} from '\.\/board-v2\.js'/.test(src));
  assert.ok(src.indexOf('board.run(raw, done)') < src.indexOf('checkCmd(String(raw.op'));
  assert.ok(/window\.__nana\.board = board/.test(src));
});

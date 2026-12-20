// (interact) CPU pictures of the board (no GPU, no browser): the board's own markup (src/board-v2.js boardHtml) on a
// 1920×1080 frame at the live page's place and size, drawn by wkhtmltoimage (apt wkhtmltopdf). The frame is a plain
// warm background with the subtitle box at its live place (bottom 7 %, centre, ≤ 72 % wide) to show they never meet.
//   node scripts/board-pics.mjs <out dir>   -> board-start.png, board-mid.png, board-done.png, board-looks.png
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { boardHtml, checkBoard } from '../src/board-v2.js';

const out = path.resolve(process.argv[2] || '../docs/review/interact');
fs.mkdirSync(out, { recursive: true });
const k = JSON.parse(fs.readFileSync(new URL('../../brain/knowledge/recipes/canh-bi.json', import.meta.url), 'utf8'));
const split = (s) => { const m = /^((\d+([.,/]\d+)?|nửa|một|chút)\s*(quả|củ)?)\s+(\S.*)$/u.exec(s); return m ? { qty: m[1], name: m[5] } : { name: s }; };
const base = { show: true, genre: 'recipe', title: k.title, forName: 'Bin', materials: k.ingredients.map(split), steps: k.steps.map((s) => ({ text: s.text })) };
const PX = 1920 * 0.0105;
const frame = (inner, sub) => `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;width:1920px;height:1080px;overflow:hidden;font-family:Nunito,'DejaVu Sans',sans-serif}
.f{position:relative;width:1920px;height:1080px;background:-webkit-linear-gradient(top,#8a6a4a,#4b3424);background:linear-gradient(#8a6a4a,#4b3424)}
.mid{position:absolute;left:35%;top:30%;width:30%;height:40%;border:3px dashed rgba(255,255,255,.35);color:rgba(255,255,255,.6);text-align:center;font-size:30px;padding-top:180px;box-sizing:border-box}
.sub{position:absolute;left:14%;width:72%;bottom:7%;text-align:center;font-size:34px;color:#3b2a1a;background:rgba(255,248,236,.92);border-radius:16px;padding:14px 20px;box-sizing:border-box}
.b{position:absolute;left:2%;top:14%;width:21%}</style></head><body><div class="f"><div class="mid">giữa hình (Nana)</div>${inner}${sub ? `<div class="sub">${sub}</div>` : ''}</div></body></html>`;
const shot = (name, html, w = 1920, h = 1080) => {
  const f = path.join(out, `${name}.html`);
  fs.writeFileSync(f, html);
  execFileSync('wkhtmltoimage', ['-q', '--width', String(w), '--height', String(h), '--disable-smart-width', f, path.join(out, `${name}.png`)]);
  fs.unlinkSync(f);
  console.log(path.join(out, `${name}.png`));
};
const at = (cur, done = false, over = {}) => `<div class="b">${boardHtml(checkBoard({ ...base, ...over, current: cur, done }), { px: PX })}</div>`;
shot('board-start', frame(at(0), 'Nana: "Bin ơi, Nana ghi lên bảng cho Bin rồi nè: canh bí đỏ!"'));
shot('board-mid', frame(at(2), 'Nana: "Cho bí vào đảo sơ cho thấm nè~"'));
shot('board-done', frame(at(5, true), 'Nana: "Xong rồi nè, mời Bin một bát canh bí~"'));
const looks = [['recipe', 'Canh bí đỏ', 'Bin', 2], ['garden', 'Luống hoa', null, 3], ['blueprint', 'Nhà chim gỗ', 'Lan', 4], ['pattern', 'Khăn len', 'Ken', 1]];
const cards = looks.map(([genre, title, forName, cur], i) => `<div style="position:absolute;top:60px;left:${30 + i * 475}px;width:440px">${boardHtml(checkBoard({ ...base, genre, title, forName, current: cur, materials: genre === 'recipe' ? base.materials : [{ qty: '2 cuộn', name: 'len sợi to' }, { qty: '1 đôi', name: 'kim đan 8mm' }], steps: genre === 'recipe' ? base.steps : ['Chuẩn bị', 'Bước hai', 'Bước ba', 'Bước bốn', 'Bước năm', 'Hoàn thành'].map((text) => ({ text })) }), { px: 21 })}</div>`).join('');
shot('board-looks', `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;background:#f6efe2;width:1960px;height:900px;font-family:Nunito,'DejaVu Sans',sans-serif}</style></head><body>${cards}</body></html>`, 1960, 900);

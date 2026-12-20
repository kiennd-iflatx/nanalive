// Merges numbered English chunk files (N. english) with the numbered extract (all.json) into brain/i18n/<name>.en.json.
// Usage: node scripts/i18n-merge.js <dir with all.json and en*.txt>   (the one-off used when the data was translated)
import fs from 'node:fs';
import path from 'node:path';
const dir = process.argv[2];
const all = JSON.parse(fs.readFileSync(path.join(dir, 'all.json'), 'utf8'));
const out = {};
for (const f of fs.readdirSync(dir).filter((x) => /^en\d+\.txt$/.test(x)).sort()) {
  for (const line of fs.readFileSync(path.join(dir, f), 'utf8').split('\n')) {
    const m = /^(\d+)\. (.+)$/.exec(line); if (!m) continue;
    const i = Number(m[1]); if (!all[i]) { console.error('bad index', i); continue; }
    out[all[i]] = m[2];
  }
}
const miss = all.filter((s) => !out[s]); console.log('translated', Object.keys(out).length, 'of', all.length, 'missing', miss.length, miss.slice(0, 5));
fs.writeFileSync(path.join(process.cwd(), 'i18n', 'all.en.json'), JSON.stringify(out, null, 1) + '\n');

import { buildBox, outwardFailures } from '../viewer/bevel-box.js';

function tris(g) { return g.position.length / 9; }

let failed = 0;
function check(name, cond, detail) {
  if (!cond) { failed++; console.error('FAIL', name, detail || ''); }
  else console.log('ok', name);
}

for (const bevel of [0, 0.02, 0.08]) {
  const g = buildBox(0.4, 0.5, 0.3, bevel);
  const bad = outwardFailures(g);
  check(`outward bevel=${bevel}`, bad.length === 0, bad.slice(0, 8));
  check(`tris bevel=${bevel}`, bevel === 0 ? tris(g) === 12 : tris(g) === 6 * 6 + 12 * 2 + 8, tris(g));
  let maxX = 0, maxY = 0, maxZ = 0;
  for (let i = 0; i < g.position.length; i += 3) {
    maxX = Math.max(maxX, Math.abs(g.position[i]));
    maxY = Math.max(maxY, Math.abs(g.position[i + 1]));
    maxZ = Math.max(maxZ, Math.abs(g.position[i + 2]));
  }
  check(`bounds bevel=${bevel}`, Math.abs(maxX - 0.2) < 1e-6 && Math.abs(maxY - 0.25) < 1e-6 && Math.abs(maxZ - 0.15) < 1e-6, [maxX, maxY, maxZ]);
}

// Front tag is the −z face: every front vertex has z near −hz and a −z normal.
const g = buildBox(0.4, 0.5, 0.3, 0);
let front = 0, frontBad = 0;
for (let i = 0; i < g.tag.length; i++) {
  if (g.tag[i] !== 5) continue;
  front++;
  if (g.position[i * 3 + 2] > -0.14 || g.normal[i * 3 + 2] > -0.9) frontBad++;
}
check('front tag is −z', front === 6 && frontBad === 0, { front, frontBad });

if (failed) { console.error(failed, 'failed'); process.exit(1); }
console.log('bevel self-test passed');

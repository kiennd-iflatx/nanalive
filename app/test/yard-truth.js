// The yard's standing pieces in the stage's frame (shared by the walk and the dog-ride tests).
import { YARD_DATA, yardSolids, toStage } from '../src/zoo-layout.js';

/** Every piece of the yard that stands up, in the stage's frame: { id, x, z, w, d } boxes (axis-aligned) or { id, x, z, r } rounds. */
export function yardTruth() {
  const out = [];
  for (const s of yardSolids(YARD_DATA, true)) {
    if (s.rect) { const [x1, z1, x2, z2] = s.rect; const a = toStage(x1, z1); const b = toStage(x2, z2); out.push({ id: s.id, x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), z0: Math.min(a.z, b.z), z1: Math.max(a.z, b.z), water: !!s.water }); } else { const c = toStage(s.x, s.z); out.push({ id: s.id, x: c.x, z: c.z, r: s.r }); }
  }
  const round = (id, X, Z, r) => { const c = toStage(X, Z); out.push({ id, x: c.x, z: c.z, r }); };
  for (const p of YARD_DATA.pieces) {
    if (p.kind === 'scarecrow') round(p.id, p.x, p.z, 0.3);
    if (p.kind === 'telescope') round(p.id, p.x, p.z, 0.35);
    if (p.kind === 'birdhouse') round(p.id, p.x, p.z, 0.2);
    if (p.kind === 'sign') round(p.id, p.x, p.z, 0.25);
    if (p.kind === 'logs' && !p.solid) round(p.id, p.x, p.z, 0.55);
    if (p.kind === 'laundry') { round(`${p.id}:a`, p.x, p.z - p.len / 2, 0.12); round(`${p.id}:b`, p.x, p.z + p.len / 2, 0.12); }
    if (p.kind === 'gate') { round(`${p.id}:a`, p.x, p.z - p.w / 2 - 0.1, 0.15); round(`${p.id}:b`, p.x, p.z + p.w / 2 + 0.1, 0.15); }
  }
  return out;
}

// What grows in a bed, stage by stage (NANA-V2-DEV §3: đất, mầm, cây non, ra hoa, có quả): stage.setCrop(bedId, i).
// Boxes in the bed's own frame (vegBed: 1.0 × 2.0 m, top of the soil at 0.17; flowerBed: 2.2 × 0.8, soil at 0.15).
export const CROP_STAGES = ['đất', 'mầm', 'cây non', 'ra hoa', 'có quả'];

const B = (w, h, d, c, x, y, z, rot) => (rot ? [w, h, d, c, x, y, z, rot] : [w, h, d, c, x, y, z]);
const FRUIT = { carrot: 'orange', cabbage: 'leafLight', pumpkin: 'orange', beet: 'redDark', tomato: 'red', lettuce: 'leafLight' };

function plant(crop, s, x, z, y0) {
  const out = [];
  if (s === 0) { out.push(B(0.12, 0.03, 0.12, 'soilDark', x, y0 + 0.01, z)); return out; }
  if (s === 1) { out.push(B(0.03, 0.06, 0.03, 'leaf', x, y0 + 0.03, z), B(0.08, 0.02, 0.03, 'leafLight', x, y0 + 0.06, z, [0, 0.6, 0])); return out; }
  const big = s >= 3 ? 1 : 0.7;
  if (crop === 'tomato') { // a stake, a leafy plant, then yellow flowers, then red fruit
    out.push(B(0.03, 0.6, 0.03, 'woodLight', x + 0.08, y0 + 0.3, z), B(0.18 * big, 0.36 * big, 0.18 * big, 'leaf', x, y0 + 0.18 * big, z), B(0.12 * big, 0.12, 0.12 * big, 'leafDark', x, y0 + 0.4 * big, z));
  } else if (crop === 'pumpkin') {
    out.push(B(0.3 * big, 0.06, 0.24 * big, 'leaf', x, y0 + 0.05, z), B(0.16 * big, 0.08, 0.2 * big, 'leafDark', x + 0.1, y0 + 0.08, z - 0.06), B(0.3, 0.02, 0.02, 'leafDark', x, y0 + 0.03, z + 0.12, [0, 0.4, 0]));
  } else if (crop === 'cabbage' || crop === 'lettuce') {
    out.push(B(0.2 * big, 0.08 * big, 0.2 * big, crop === 'cabbage' ? 'leafDark' : 'leafLight', x, y0 + 0.04 * big, z), B(0.12 * big, 0.1 * big, 0.12 * big, 'leaf', x, y0 + 0.08 * big, z));
  } else { // carrot, beet: a tuft of leaves
    out.push(B(0.04, 0.2 * big, 0.04, 'leaf', x, y0 + 0.1 * big, z), B(0.04, 0.16 * big, 0.04, 'leafDark', x + 0.04, y0 + 0.08 * big, z + 0.02, [0, 0, -0.4]), B(0.04, 0.16 * big, 0.04, 'leafLight', x - 0.04, y0 + 0.08 * big, z - 0.02, [0, 0, 0.4]));
  }
  if (s === 3) out.push(B(0.05, 0.05, 0.05, crop === 'cabbage' || crop === 'lettuce' ? 'yellow' : crop === 'beet' ? 'white' : 'yellow', x + 0.03, y0 + (crop === 'tomato' ? 0.42 : 0.2), z + 0.02));
  if (s === 4) {
    const c = FRUIT[crop] || 'red';
    if (crop === 'carrot' || crop === 'beet') out.push(B(0.07, 0.05, 0.07, c, x, y0 + 0.02, z)); // the shoulder of the root
    else if (crop === 'pumpkin') out.push(B(0.2, 0.15, 0.2, c, x - 0.06, y0 + 0.075, z + 0.08), B(0.03, 0.05, 0.03, 'trunk', x - 0.06, y0 + 0.17, z + 0.08));
    else if (crop === 'cabbage' || crop === 'lettuce') out.push(B(0.16, 0.14, 0.16, c, x, y0 + 0.1, z));
    else out.push(B(0.06, 0.06, 0.06, c, x + 0.05, y0 + 0.3, z + 0.05), B(0.06, 0.06, 0.06, c, x - 0.05, y0 + 0.4, z - 0.035), B(0.05, 0.05, 0.05, c, x, y0 + 0.22, z - 0.06));
  }
  return out;
}

// -> boxes for a vegetable bed (8 plants in 2 rows) at stage s (0..4)
export function vegBedCrop(crop, s) {
  const out = [];
  for (const x of [-0.25, 0.25]) for (const z of [-0.72, -0.24, 0.24, 0.72]) out.push(...plant(crop, s, x, z, 0.17));
  return out;
}

// -> boxes for the flower bed (2 × 6 flowers) at stage s (0..4: soil, shoots, leaves, buds, in bloom)
export function flowerBedCrop(s) {
  const out = [];
  const colours = ['rose', 'yellow', 'purple', 'white', 'orange', 'red'];
  for (let i = 0; i < 6; i += 1) for (const z of [-0.18, 0.18]) {
    const x = -0.85 + i * 0.34; const y0 = 0.15;
    if (s === 0) { out.push(B(0.1, 0.02, 0.1, 'soilDark', x, y0 + 0.01, z)); continue; }
    const h = [0, 0.06, 0.18, 0.26, 0.3][s];
    out.push(B(0.03, h, 0.03, 'leafDark', x, y0 + h / 2, z));
    if (s >= 2) out.push(B(0.1, 0.03, 0.05, 'leaf', x, y0 + h * 0.5, z, [0, 0.8, 0]));
    if (s === 3) out.push(B(0.05, 0.06, 0.05, 'leafLight', x, y0 + h + 0.02, z));
    if (s === 4) out.push(B(0.14, 0.08, 0.14, colours[(i + (z > 0 ? 3 : 0)) % 6], x, y0 + h + 0.03, z), B(0.05, 0.05, 0.05, 'yellow', x, y0 + h + 0.075, z));
  }
  return out;
}

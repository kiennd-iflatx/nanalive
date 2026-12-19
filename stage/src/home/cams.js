// Camera points for each spot (1–3), for the director: { shot, pos: [x, y, z], look: [x, y, z], through? }.
// Given ones come from data/home.json (through windows, the stove…); the rest are made here: in front of her face
// (MED), a 3/4 view on either side (MED34), close on her hands (INSERT), a wide one outdoors (WIDE). Indoors a point
// must be inside the house (the wall behind her is cut away by cutaway.js only if the camera is inside or looks in),
// and never inside furniture.
const D2R = Math.PI / 180;

export function spotCams(spot, { house, blocked, given = [] }) {
  const out = given.map((c) => ({ ...c }));
  const inHouse = (x, z) => x > house.x0 + 0.35 && x < house.x1 - 0.35 && z > house.z0 + 0.35 && z < house.z1 - 0.35;
  const ok = (x, z) => (!spot.indoor || inHouse(x, z)) && !blocked(x, z);
  const f = spot.facing || 0;
  const eye = spot.lie ? 0.55 : spot.seat ? 0.62 : 0.85; // where her face is
  const hands = spot.lie ? 0.45 : spot.seat ? 0.48 : 0.58;
  const at = (ang, dist) => ({ x: spot.x + Math.sin(f + ang * D2R) * dist, z: spot.z + Math.cos(f + ang * D2R) * dist });
  const want = [
    ['MED', [0, 25, -25, 40, -40], [2.0, 1.7, 1.4], eye + 0.2, eye],
    // (facing a wall, a shelf: from the side, over the shoulder)
    ['MED34', [45, -45, 60, -60, 30, -30, 80, -80, 100, -100, 125, -125], [1.9, 1.5, 1.2], eye + 0.25, eye - 0.05],
    ['INSERT', [25, -25, 40, -40, 15, -15, 70, -70, 110, -110, 140, -140], [1.1, 0.9], hands + 0.45, hands],
  ];
  if (!spot.indoor) want.push(['WIDE', [20, -20, 35, -35], [5.5, 4.5], 1.6, eye]);
  for (const [shot, angs, dists, y, ly] of want) {
    if (out.length >= 3 || out.some((c) => c.shot === shot)) continue;
    let done = false;
    for (const d of dists) {
      for (const a of angs) {
        const p = at(a, d);
        if (!ok(p.x, p.z)) continue;
        const lookX = shot === 'INSERT' ? spot.x + Math.sin(f) * 0.3 : spot.x; const lookZ = shot === 'INSERT' ? spot.z + Math.cos(f) * 0.3 : spot.z;
        out.push({ shot, pos: [+p.x.toFixed(2), +((spot.y || 0) + y).toFixed(2), +p.z.toFixed(2)], look: [+lookX.toFixed(2), +((spot.y || 0) + ly).toFixed(2), +lookZ.toFixed(2)] });
        done = true; break;
      }
      if (done) break;
    }
  }
  return out.slice(0, 3);
}

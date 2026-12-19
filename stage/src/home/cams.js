// Camera points for each spot (1–3), for the director: { shot, pos: [x, y, z], look: [x, y, z], through? }.
// Given ones come from data/home.json (through windows, the stove…); the rest are made here: in front of her face
// (MED), a 3/4 view on either side (MED34), close on her hands (INSERT), a wide one outdoors (WIDE). Indoors a point
// must be inside the house (the wall behind her is cut away by cutaway.js only if the camera is inside or looks in),
// and never inside furniture.
const D2R = Math.PI / 180;

// Where her face and her hands are above the spot's floor (measured on the model: the eyes of the standing Nana are at
// ~1.02 m, the big head with the cap goes to 1.52 m; seated 0.86; lying on the bed ~0.5 over the mattress). stage-fix1:
// the eye was 0.85 before (her chest), the cameras looked at her body, not her face.
// low: work bent over the ground (a vegetable or flower bed, stage-fix2): her face ~0.62 m
export const EYE = { stand: 1.02, seat: 0.86, lie: 0.24, low: 0.62 }; // (lying: her face up on the pillow, 0.62 m behind the spot)
export const LIE_HEAD = 0.62;
export const HANDS = { stand: 0.66, seat: 0.48, lie: 0.4, low: 0.3 };
const pose = (spot) => (spot.lie ? 'lie' : spot.seat ? 'seat' : spot.low ? 'low' : 'stand');

// The angle of a camera point round her, from her front (0 = straight in front, ±90 = beside her, 180 = behind).
export function camAngle(spot, c) {
  const f = spot.facing || 0; const back = spot.lie ? LIE_HEAD : 0; // (lying: round her face on the pillow)
  let a = (Math.atan2(c.pos[0] - (spot.x - Math.sin(f) * back), c.pos[2] - (spot.z - Math.cos(f) * back)) - f) / D2R;
  a = ((a % 360) + 540) % 360 - 180;
  return a;
}

// open: (x, z) -> a camera may stand there though she cannot walk there (over the pond); default: never
export function spotCams(spot, { house, blocked, open = () => false, seen = ALWAYS, given = [] }) {
  const y0 = spot.y || 0;
  const eye = EYE[pose(spot)]; const hands = HANDS[pose(spot)];
  // the given points (data/home.json: through a window, by the stove) keep their place; their aim follows her height
  // (a given point from behind her, more than 110° round, is left out: no long shot of her back while she works)
  const out = given.filter((c) => Math.abs(camAngle(spot, c)) <= 110).map((c) => {
    const q = { ...c, pos: [...c.pos], look: [...c.look] };
    if (q.shot === 'MED' || q.shot === 'MED34') { q.look[1] = Math.max(q.look[1], +(y0 + eye - 0.08).toFixed(2)); q.pos[1] = Math.max(q.pos[1], +(q.look[1] + 0.08).toFixed(2)); }
    if (q.shot === 'WIDE') q.look[1] = Math.max(q.look[1], +(y0 + eye * 0.75).toFixed(2));
    return q;
  });
  const inHouse = (x, z) => x > house.x0 + 0.35 && x < house.x1 - 0.35 && z > house.z0 + 0.35 && z < house.z1 - 0.35;
  const okAt = (x, z) => (spot.indoor ? inHouse(x, z) && !blocked(x, z) : !blocked(x, z) || open(x, z));
  const f = spot.facing || 0;
  // the point the cameras turn round and look at: her face (lying: on the pillow, behind the spot, stage-fix2)
  const cx = spot.x - (spot.lie ? Math.sin(f) * LIE_HEAD : 0); const cz = spot.z - (spot.lie ? Math.cos(f) * LIE_HEAD : 0);
  const at = (ang, dist) => ({ x: cx + Math.sin(f + ang * D2R) * dist, z: cz + Math.cos(f + ang * D2R) * dist });
  // her face from a little above (MED), a 3/4 view from the front (MED34: never from beside or behind her, stage-fix1),
  // close on her hands from the front-side, looking down at the work (INSERT), a wide one outdoors (WIDE).
  // (lying: from higher up, looking down at the pillow; 3/4 views wider than 45° show the side buns of her hair, not
  // her face, so they are not made; the hands from a little farther and lower, so her big head is not in the way)
  const up = spot.lie ? 0.8 : 0.14;
  // (bent low over a bed: the camera low too, ~0.6 m, looking a little up at her face, not down on her cap)
  const camY = spot.low ? eye - 0.02 : eye + up; const lookY = spot.low ? eye + 0.1 : eye - 0.04;
  const want = [
    ['MED', [0, 15, -15, 25, -25, 35, -35], spot.lie ? [1.5, 1.3, 1.1] : [2.0, 1.7, 1.4, 1.2], camY, lookY], // (lying: closer, her face on the pillow fills more)
    ['MED34', [40, -40, 35, -35, 45, -45, 30, -30], spot.lie ? [1.4, 1.2, 1.0] : [1.9, 1.6, 1.3, 1.1], camY + 0.02, lookY - 0.02],
    ['INSERT', [25, -25, 35, -35, 15, -15, 45, -45, 55, -55], [1.4, 1.2, 1.0, 0.85], hands + 0.4, hands],
  ];
  if (!spot.indoor) want.push(['WIDE', [20, -20, 30, -30, 40, -40], [5.5, 4.5, 3.6], 1.55, eye * 0.8]);
  const has = (shot) => out.some((c) => c.shot === shot);
  // indoors, facing a wall with a window (the sink, the window seat): from outside, through the glass, at her face
  if (spot.indoor && house.windows && !out.some((c) => c.through)) {
    const face = [cx, y0 + eye - 0.04, cz];
    for (const d of [1.8, 2.2, 2.6]) { // (stage-fix2: close to the glass, so she fills the frame, not the window bars)
      const a = [0, 12, -12, 22, -22].find((g) => { const p = at(g, d); return !inHouse(p.x, p.z) && !blocked(p.x, p.z) && throughWindow(house, [p.x, y0 + eye + 0.12, p.z], face) && clearFace([p.x, y0 + eye + 0.12, p.z], face, seen, 'window'); });
      if (a == null) continue;
      const p = at(a, d);
      out.unshift({ shot: 'MED', pos: [+p.x.toFixed(2), +(y0 + eye + 0.12).toFixed(2), +p.z.toFixed(2)], look: face.map((v) => +v.toFixed(2)), through: 'window' });
      break;
    }
  }
  for (const [shot, angs, dists, y, ly] of want) {
    if (out.length >= 3 || has(shot)) continue;
    let done = false;
    for (const d of dists) {
      for (const a of angs) {
        const p = at(a, d);
        if (!okAt(p.x, p.z)) continue;
        const lookX = shot === 'INSERT' ? spot.x + Math.sin(f) * 0.3 : cx; const lookZ = shot === 'INSERT' ? spot.z + Math.cos(f) * 0.3 : cz;
        // (her whole face clear, not just its middle: a well's posts, a bucket, a window bar; the hands: the middle)
        if (shot === 'INSERT' ? !seen([p.x, y0 + y, p.z], [lookX, y0 + ly, lookZ], 'hands') : !clearFace([p.x, y0 + y, p.z], [lookX, y0 + ly, lookZ], seen, 'face')) continue;
        out.push({ shot, pos: [+p.x.toFixed(2), +(y0 + y).toFixed(2), +p.z.toFixed(2)], look: [+lookX.toFixed(2), +(y0 + ly).toFixed(2), +lookZ.toFixed(2)] });
        done = true; break;
      }
      if (done) break;
    }
  }
  // facing a wall or a shelf (nothing free in front), or seen from the room only through a window (the desk): from
  // beside her in the room, never from behind
  const roomFace = out.some((c) => !c.through && (c.shot === 'MED' || c.shot === 'MED34'));
  if (out.length < 2 || !roomFace) {
    for (const d of [1.5, 1.2, 1.0]) {
      const a = [55, -55, 60, -60, 70, -70, 80, -80, 90, -90, 100, -100].find((g) => { const p = at(g, d); return okAt(p.x, p.z) && clearFace([p.x, y0 + eye + 0.16, p.z], [cx, y0 + eye - 0.06, cz], seen); });
      if (a == null) continue;
      const p = at(a, d);
      out.splice(roomFace ? out.length : Math.min(1, out.length), 0, { shot: 'MED34', pos: [+p.x.toFixed(2), +(y0 + eye + 0.16).toFixed(2), +p.z.toFixed(2)], look: [cx, +(y0 + eye - 0.06).toFixed(2), cz] });
      break;
    }
  }
  // every spot keeps a 3/4 front view (stage-fix1): when the three places were already taken and none of them is a
  // front view within 65°, the 3/4 one replaces the last made one
  const front = (c) => Math.abs(camAngle(spot, c)) <= 65 && c.shot !== 'WIDE';
  if (!out.slice(0, 3).some(front)) {
    const [, angs, dists, y, ly] = want[1];
    for (const d of dists) {
      const a = angs.find((g) => { const p = at(g, d); return okAt(p.x, p.z) && seen([p.x, y0 + y, p.z], [cx, y0 + ly, cz]); });
      if (a == null) continue;
      const p = at(a, d);
      const c = { shot: 'MED34', pos: [+p.x.toFixed(2), +(y0 + y).toFixed(2), +p.z.toFixed(2)], look: [cx, +(y0 + ly).toFixed(2), cz] };
      if (out.length >= 3) out.splice(2, out.length - 2, c); else out.push(c);
      break;
    }
  }
  // nothing seen clear from anywhere (a cramped corner): the points as before, without the look-through check
  if (!out.length && seen !== ALWAYS) return spotCams(spot, { house, blocked, open, seen: ALWAYS, given });
  return out.slice(0, 3);
}
const ALWAYS = () => true;

// her whole face, not just its middle (a window's bars and shutters): three rays, the middle and 0.2 m to each side
function clearFace(C, F, seen, what = 'face') {
  const dx = F[0] - C[0]; const dz = F[2] - C[2]; const l = Math.hypot(dx, dz) || 1; const sx = -dz / l * 0.2; const sz = dx / l * 0.2;
  return [[0, 0], [sx, sz], [-sx, -sz]].every(([ox, oz]) => seen(C, [F[0] + ox, F[1] - 0.12, F[2] + oz], what) && seen(C, [F[0] + ox, F[1] + 0.1, F[2] + oz], what));
}

// Does the line from a camera outside to a point inside cross the house wall through a window (inside its frame)?
export function throughWindow(house, C, T) {
  const walls = [['front', 'z', house.z1], ['back', 'z', house.z0], ['left', 'x', house.x0], ['right', 'x', house.x1]];
  for (const [name, ax, v] of walls) {
    const i = ax === 'x' ? 0 : 2;
    if ((C[i] - v) * (T[i] - v) >= 0) continue; // not across this wall
    const t = (v - C[i]) / (T[i] - C[i]);
    const P = C.map((c, k) => c + (T[k] - c) * t);
    const u = ax === 'x' ? P[2] : P[0];
    const lo = ax === 'x' ? house.z0 : house.x0; const hi = ax === 'x' ? house.z1 : house.x1;
    if (u < lo || u > hi) continue;
    return (house.windows || []).some((w) => w.wall === name && Math.abs(u - w.at) < w.w / 2 - 0.12 && P[1] > (w.sill ?? 0) + 0.1 && P[1] < (w.sill ?? 0) + w.h - 0.1);
  }
  return false;
}

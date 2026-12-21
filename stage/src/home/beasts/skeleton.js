// The skeleton every "standing baby beast" has: two feet, two arms with hands of three fingers, a big head with a whole
// face, a tail, and, when the beast's measures have them, two wings and side spikes (ears). From measures (metres, rest
// pose: standing, the arms hanging straight down) -> bones [name, parent, x, y, z] (../pets/build.js makes them).
//   m.hips spine chest neck head: [x, y, z]     m.H: the head's middle     m.half: its half size
//   m.eye { x, y, w, h } (from H; w h: the whole eye), m.brow y, m.snout [y, z], m.jaw [y, z], m.corner [x, y, z], m.blush [x, y]
//   m.arm { x, z, top, elbow, wrist, fingers: [y, dx] }   m.leg { x, z, top, knee, ankle }   m.tail: [[x, y, z]…] (links + 1)
//   m.wing { root, mid } | null    m.ear { root, mid } | null
export function standing(m) {
  const [hx, hy, hz] = m.H; const F = hz + m.half[2]; const o = [
    ['hips', null, ...m.hips], ['spine', 'hips', ...m.spine], ['chest', 'spine', ...m.chest], ['neck', 'chest', ...m.neck], ['head', 'neck', ...m.head],
    ['snout', 'head', hx, hy + m.snout[0], F + m.snout[1]], ['jaw', 'head', hx, hy + m.jaw[0], F + m.jaw[1]], ['maw', 'head', hx, hy + m.jaw[0], F]];
  for (const [s, k] of [['L', 1], ['R', -1]]) {
    const ex = k * m.eye.x; const ey = hy + m.eye.y; const e = m.eye;
    o.push([`eye${s}`, 'head', ex, ey, F], [`pupil${s}`, `eye${s}`, ex, ey, F], [`heart${s}`, `eye${s}`, ex, ey, F], [`tear${s}`, `eye${s}`, ex, ey - e.h / 2, F],
      [`lidU${s}`, `eye${s}`, ex, ey + e.h / 2, F], [`lidD${s}`, `eye${s}`, ex, ey - e.h / 2, F], [`drop${s}`, 'head', ex + k * 0.008, ey - e.h / 2, F],
      [`brow${s}`, 'head', ex, hy + m.brow, F], [`corner${s}`, 'head', k * m.corner[0], hy + m.corner[1], F + m.corner[2]],
      [`blush${s}`, 'head', k * m.blush[0], hy + m.blush[1], F], [`flush${s}`, 'head', k * m.blush[0], hy + m.blush[1], F]);
    if (m.ear) o.push([`ear${s}1`, 'head', k * m.ear.root[0], hy + m.ear.root[1], hz + m.ear.root[2]], [`ear${s}2`, `ear${s}1`, k * m.ear.mid[0], hy + m.ear.mid[1], hz + m.ear.mid[2]]);
    const a = m.arm; o.push([`arm${s}`, 'chest', k * a.x, a.top, a.z], [`fore${s}`, `arm${s}`, k * a.x, a.elbow, a.z], [`hand${s}`, `fore${s}`, k * a.x, a.wrist, a.z]);
    for (let i = 0; i < 3; i += 1) o.push([`fing${s}${i + 1}`, `hand${s}`, k * (a.x + (i - 1) * a.fingers[1]), a.fingers[0], a.z]); // (1: the inner one, 3: the outer one)
    const l = m.leg; o.push([`leg${s}`, 'hips', k * l.x, l.top, l.z], [`shin${s}`, `leg${s}`, k * l.x, l.knee, l.z], [`foot${s}`, `shin${s}`, k * l.x, l.ankle, l.z]);
    if (m.wing) o.push([`wing${s}1`, 'chest', k * m.wing.root[0], m.wing.root[1], m.wing.root[2]], [`wing${s}2`, `wing${s}1`, k * m.wing.mid[0], m.wing.mid[1], m.wing.mid[2]]);
  }
  m.tail.slice(0, -1).forEach((p, i) => o.push([`tail${i + 1}`, i ? `tail${i}` : 'hips', ...p]));
  return o;
}

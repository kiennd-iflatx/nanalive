// Where she can walk: a grid over the yard (0.2 m cells) with the house walls (the door open), the furniture, fences
// (their gates open), trees, the pond; A* on it, then the path pulled straight where nothing is in the way.
// nana.walkTo goes through these points, so she leaves the house by the door and goes round the table.

export function createNav({ bounds, walls = [], obstacles = [], fences = [], passes = [], cell = 0.2, radius = 0.22 }) {
  const { x0, z0, x1, z1 } = bounds;
  const W = Math.ceil((x1 - x0) / cell); const H = Math.ceil((z1 - z0) / cell);
  const grid = new Uint8Array(W * H);
  const ix = (x) => Math.floor((x - x0) / cell); const iz = (z) => Math.floor((z - z0) / cell);
  const cx = (i) => x0 + (i + 0.5) * cell; const cz = (j) => z0 + (j + 0.5) * cell;
  const mark = (fn) => { for (let j = 0; j < H; j += 1) for (let i = 0; i < W; i += 1) if (!grid[j * W + i] && fn(cx(i), cz(j))) grid[j * W + i] = 1; };
  // a thin wall from (ax, az) to (bx, bz), thickness t, with gaps [{ u0, u1 }] along it (0..len)
  const segment = (ax, az, bx, bz, t, gaps = []) => {
    const len = Math.hypot(bx - ax, bz - az); const ux = (bx - ax) / len; const uz = (bz - az) / len;
    const r = t / 2 + radius + (t > 0.12 ? 0.15 : 0); // (the house walls get a berth: she cuts corners and clipped into the log wall)
    mark((x, z) => {
      const u = (x - ax) * ux + (z - az) * uz; const v = -(x - ax) * uz + (z - az) * ux;
      if (u < -r || u > len + r || Math.abs(v) > r) return false;
      return !gaps.some((g) => u > g.u0 + radius && u < g.u1 - radius);
    });
  };
  for (const w of walls) segment(w.ax, w.az, w.bx, w.bz, w.t ?? 0.16, w.gaps);
  // things that come and go (stage-polish: the snowman, the standing wheat) are kept apart: setObstacle(id, on)
  const dyn = new Uint8Array(W * H);
  const toggles = new Map(); // id -> { cells, on }
  for (const o of obstacles) {
    // (seats: she walks onto them to sit. Outside the house a seat is in the way too, owner 20/12 "xuyên nhiều thứ": she
    // walked through the porch rocker; a path to it ends at its front itself (path(): the nearest free cell, the last step in).
    // Inside, the chairs stay open: the kitchen's way between the table and the counter is narrow)
    if (o.sit && !o.blockSit) continue;
    const c = Math.cos(o.rot || 0); const s = Math.sin(o.rot || 0);
    const inside = (x, z) => { const dx = x - o.x; const dz = z - o.z; const u = dx * c - dz * s; const v = dx * s + dz * c; const m = radius + (o.pad || 0) - (o.sit ? 0.08 : 0); return Math.abs(u) <= o.w / 2 + m && Math.abs(v) <= o.d / 2 + m; }; // (a seat: a narrower berth) // (pad: a wider berth: she cuts a corner by up to half a metre)
    if (o.toggle) {
      const cells = [];
      for (let j = 0; j < H; j += 1) for (let i = 0; i < W; i += 1) if (inside(cx(i), cz(j))) cells.push(j * W + i);
      toggles.set(o.id, { cells, on: false });
      continue;
    }
    mark(inside);
  }
  function setObstacle(id, on) {
    const t = toggles.get(id);
    if (!t || t.on === !!on) return !!t;
    t.on = !!on;
    for (const k of t.cells) dyn[k] += on ? 1 : -1;
    return true;
  }
  for (const f of fences) {
    const gaps = (f.gates || []).map(([gx, gz, gw]) => ({ gx, gz, gw }));
    const side = (ax, az, bx, bz) => {
      const len = Math.hypot(bx - ax, bz - az); const ux = (bx - ax) / len; const uz = (bz - az) / len;
      const g = gaps.filter((p) => Math.abs(-(p.gx - ax) * uz + (p.gz - az) * ux) < 0.3).map((p) => { const u = (p.gx - ax) * ux + (p.gz - az) * uz; return { u0: u - p.gw / 2, u1: u + p.gw / 2 }; });
      segment(ax, az, bx, bz, 0.1, g);
    };
    side(f.x0, f.z0, f.x1, f.z0); side(f.x1, f.z0, f.x1, f.z1); side(f.x1, f.z1, f.x0, f.z1); side(f.x0, f.z1, f.x0, f.z0);
  }
  // passes (a bridge): walkable whatever is under them (the fixed grid only)
  for (const o of passes) {
    const c = Math.cos(o.rot || 0); const s = Math.sin(o.rot || 0);
    for (let j = 0; j < H; j += 1) for (let i = 0; i < W; i += 1) {
      const dx = cx(i) - o.x; const dz = cz(j) - o.z; const u = dx * c - dz * s; const v = dx * s + dz * c;
      if (Math.abs(u) <= o.w / 2 && Math.abs(v) <= Math.max(cell, o.d / 2 - 0.12)) grid[j * W + i] = 0;
    }
  }
  const free = (i, j) => i >= 0 && j >= 0 && i < W && j < H && !grid[j * W + i] && !dyn[j * W + i];
  const blocked = (x, z) => !free(ix(x), iz(z));

  // the nearest free cell to (x, z)
  function nearestFree(x, z, maxR = 2.5) {
    const i0 = ix(x); const j0 = iz(z);
    if (free(i0, j0)) return { i: i0, j: j0 };
    for (let r = 1; r <= Math.ceil(maxR / cell); r += 1) {
      let best = null; let bd = Infinity;
      for (let j = j0 - r; j <= j0 + r; j += 1) for (let i = i0 - r; i <= i0 + r; i += 1) {
        if (Math.max(Math.abs(i - i0), Math.abs(j - j0)) !== r || !free(i, j)) continue;
        const d = (cx(i) - x) ** 2 + (cz(j) - z) ** 2; if (d < bd) { bd = d; best = { i, j }; }
      }
      if (best) return best;
    }
    return null;
  }
  // straight line clear (sampled every half cell)?
  function clear(ax, az, bx, bz) {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / (cell * 0.5));
    for (let k = 0; k <= n; k += 1) { const t = k / Math.max(1, n); if (blocked(ax + (bx - ax) * t, az + (bz - az) * t)) return false; }
    return true;
  }
  // -> [{ x, z }, …] ending at (tx, tz) itself (the last step may go into a seat or beside a bed); null if no way
  function path(fx, fz, tx, tz) {
    const s = nearestFree(fx, fz); const g = nearestFree(tx, tz);
    if (!s || !g) return null;
    const N = W * H; const gs = new Float32Array(N).fill(Infinity); const from = new Int32Array(N).fill(-1); const closed = new Uint8Array(N);
    const heap = []; const push = (n, f) => { heap.push([f, n]); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
    const pop = () => { const top = heap[0]; const last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1; const r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
    const start = s.j * W + s.i; const goal = g.j * W + g.i;
    const hh = (n) => Math.hypot((n % W) - g.i, Math.floor(n / W) - g.j);
    gs[start] = 0; push(start, hh(start));
    const D = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
    let found = false;
    while (heap.length) {
      const [, n] = pop();
      if (closed[n]) continue; closed[n] = 1;
      if (n === goal) { found = true; break; }
      const i = n % W; const j = Math.floor(n / W);
      for (const [di, dj, c] of D) {
        const a = i + di; const b = j + dj;
        if (!free(a, b) || (di && dj && (!free(i + di, j) || !free(i, j + dj)))) continue;
        const m = b * W + a; const ng = gs[n] + c;
        if (ng < gs[m]) { gs[m] = ng; from[m] = n; push(m, ng + hh(m)); }
      }
    }
    if (!found) return null;
    const cells = [];
    for (let n = goal; n !== -1; n = from[n]) cells.push({ x: cx(n % W), z: cz(Math.floor(n / W)) });
    cells.reverse();
    // pull the string: keep a point only where the straight line to the next kept one is blocked
    const pts = [{ x: fx, z: fz }, ...cells.slice(1)];
    const out = [];
    let k = 0;
    while (k < pts.length - 1) {
      let far = k + 1;
      for (let m = pts.length - 1; m > k + 1; m -= 1) if (clear(pts[k].x, pts[k].z, pts[m].x, pts[m].z)) { far = m; break; }
      out.push(pts[far]); k = far;
    }
    const end = out.at(-1);
    if (!end || Math.hypot(end.x - tx, end.z - tz) > 1e-3) out.push({ x: tx, z: tz });
    return out;
  }
  return { cell, size: [W, H], bounds, blocked, path, clear, setObstacle, obstacleOn: (id) => !!toggles.get(id)?.on, nearestFree: (x, z) => { const c = nearestFree(x, z); return c && { x: cx(c.i), z: cz(c.j) }; } };
}

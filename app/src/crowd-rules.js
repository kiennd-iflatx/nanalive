/**
 * The pure half of the visitors' batch (./crowd-batch.js; no three, no DOM: test/crowd.test.js). The pools are the Zoo's
 * (ZooOnline client/src/game/crowd-instanced-rules.js, copied): chunks of one shared buffer, rows of one data texture.
 * What differs from the Zoo: a visitor here is nothing but boxes (stage/src/nana/model.js bake), so the pool holds BOXES
 * (one instance each), not vertices, and a row holds the whole skeleton, not five limbs.
 */

/** Floats of one box in the pool: centre xyz + colour, half size xyz + ref, turn xyzw (its bone's frame). */
export const BOX_F = 12;
/** Boxes per chunk (a face piece is 1–12 boxes, a body ~90). */
export const CHUNK = 4;
/** The most a visitor needs: the body (≤ 103), the face shown (≤ 26), a thing in each hand (≤ 7), the zZ or the notes: rounded up to chunks. */
export const BOXES_EACH = 176;

/** The bones that carry boxes, parents first; then a thing in each hand, then the three rising zZ / notes. */
export const PART_NODES = ['Hips', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand',
  'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'];
export const PROP_NODE = { Right: PART_NODES.length, Left: PART_NODES.length + 1 };
export const EXTRA_NODE = PART_NODES.length + 2; export const EXTRAS = 3;
export const NODES = EXTRA_NODE + EXTRAS;
/**
 * A visitor's row of the data texture, RGBA float texels: 0–2 its own matrix (affine rows), 3 (mix, bank, 0, 0), then two
 * banks of NODES × 3 texels: the matrix of every node in the visitor's frame, the pose before and the pose now. `bank` is
 * the one now; the shader mixes the two by `mix` (a visitor posed only a few times a second still moves on every frame).
 */
export const HEAD_T = 4;
export const TEXELS = HEAD_T + 2 * NODES * 3;
export const nodeTexel = (bank, node) => HEAD_T + (bank * NODES + node) * 3;

/** row + node + flags in one float (exact below 2^24). Row 0 is nobody: its matrix stays zero, a free box points at it. */
export const ROW_MAX = 1024;
export const CASTS = 1, TAKES = 2; // flags: throws a shadow, takes one
export const packRef = (row, node, flags) => row + node * 1024 + flags * 65536;
export const unpackRef = (f) => ({ row: f & 1023, node: (f >> 10) & 63, flags: f >> 16 });
export const packColour = (r, g, b) => Math.round(r * 255) * 65536 + Math.round(g * 255) * 256 + Math.round(b * 255);

/** A pool cut into equal chunks (the Zoo's): any `n` free ones, lowest first, so the drawn range stays short. */
export class ChunkPool {
  constructor(chunks) { this.size = chunks; this.used = new Uint8Array(chunks); this.count = 0; this.top = 0; this.low = 0; }
  /** `n` free chunks put into `out` (its length becomes n); false (nothing taken) when the pool has fewer free. */
  alloc(n, out) {
    out.length = 0;
    if (n > this.size - this.count) return false;
    let i = this.low;
    for (; out.length < n; i += 1) if (!this.used[i]) { this.used[i] = 1; out.push(i); }
    this.low = i; this.count += n;
    if (i > this.top) this.top = i;
    return true;
  }
  free(list) {
    for (const i of list) if (this.used[i]) { this.used[i] = 0; this.count -= 1; if (i < this.low) this.low = i; }
    while (this.top > 0 && !this.used[this.top - 1]) this.top -= 1;
  }
}
/** Row numbers 1…n: lowest free first (the Zoo's Rows). */
export class Rows {
  constructor(n) { this.used = new Uint8Array(n + 1); this.used[0] = 1; this.top = 0; }
  take() { const i = this.used.indexOf(0); if (i < 0) return -1; this.used[i] = 1; if (i > this.top) this.top = i; return i; }
  give(i) { this.used[i] = 0; while (this.top > 0 && !this.used[this.top]) this.top -= 1; }
}
export const chunksFor = (n, size = CHUNK) => Math.ceil(n / size);

/**
 * How often a visitor is posed (seconds between two poses), by its height in the picture (pixels of a 1080-line picture).
 * Every frame when it is big enough to read its limbs; the small ones a few times a second, the frames between mixed by
 * the shader; out of the picture the slowest. `keep`: a tier is left only past this margin (no going to and fro).
 */
export const POSE = Object.freeze({ tiers: [{ px: 150, sec: 0 }, { px: 75, sec: 0.066 }, { px: 0, sec: 0.1 }], out: 0.133, keep: 0.12 });
/** The tier (index of POSE.tiers; tiers.length = out of the picture) for `px`, from the tier it has now (-1: none yet). */
export function poseTier(px, now, inside = true, P = POSE) {
  const n = P.tiers.length;
  if (!inside) return n;
  let t = 0; while (t < n - 1 && px < P.tiers[t].px) t += 1;
  if (now >= 0 && now < n && t !== now) {
    // (one step past the edge only counts once it is `keep` beyond it)
    if (t > now && px > P.tiers[now].px * (1 - P.keep)) return now;
    if (t < now && px < P.tiers[now - 1].px * (1 + P.keep)) return now;
  }
  return t;
}
export const poseSec = (tier, P = POSE) => (tier < 0 ? 0 : tier >= P.tiers.length ? P.out : P.tiers[tier].sec);
/** Frames between two poses at this frame time (1 = every frame). */
export const poseEvery = (sec, dt) => (sec <= 0 || dt <= 0 ? 1 : Math.max(1, Math.round(sec / dt)));

/**
 * Who stands near whom, without asking everybody: points in square cells, rebuilt each tick in place (typed arrays that
 * only grow). `near(x, z, r)` fills `hits` (count in the return) with the points within r, in ascending order.
 */
export class NearGrid {
  constructor(cell = 0.8, buckets = 1024) { this.cell = cell; this.mask = buckets - 1; this.head = new Int32Array(buckets); this.n = 0; this.grow(64); }
  grow(cap) {
    this.cap = cap; const x = this.x, z = this.z;
    this.x = new Float64Array(cap); this.z = new Float64Array(cap); this.next = new Int32Array(cap); this.hits = new Int32Array(cap);
    if (x) { this.x.set(x); this.z.set(z); }
  }
  reset() { this.n = 0; }
  put(x, z) { if (this.n === this.cap) this.grow(this.cap * 2); this.x[this.n] = x; this.z[this.n] = z; this.n += 1; }
  key(cx, cz) { return ((Math.imul(cx, 73856093) ^ Math.imul(cz, 19349663)) >>> 0) & this.mask; }
  build() {
    this.head.fill(-1);
    for (let i = this.n - 1; i >= 0; i -= 1) { const k = this.key(Math.floor(this.x[i] / this.cell), Math.floor(this.z[i] / this.cell)); this.next[i] = this.head[k]; this.head[k] = i; }
  }
  near(x, z, r) {
    const c = this.cell, x0 = Math.floor((x - r) / c), x1 = Math.floor((x + r) / c), z0 = Math.floor((z - r) / c), z1 = Math.floor((z + r) / c), H = this.hits, r2 = r * r; let k = 0;
    for (let cx = x0; cx <= x1; cx += 1) for (let cz = z0; cz <= z1; cz += 1) {
      for (let i = this.head[this.key(cx, cz)]; i >= 0; i = this.next[i]) {
        const px = this.x[i], pz = this.z[i];
        if (Math.floor(px / c) !== cx || Math.floor(pz / c) !== cz) continue; // (another cell in the same bucket)
        if ((px - x) * (px - x) + (pz - z) * (pz - z) > r2) continue;
        let j = k; while (j > 0 && H[j - 1] > i) { H[j] = H[j - 1]; j -= 1; } H[j] = i; k += 1;
      }
    }
    return k;
  }
}

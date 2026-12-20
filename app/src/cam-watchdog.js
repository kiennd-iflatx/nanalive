/**
 * The picture's watchdog (camera-solids 20/12, owner "cam soi hơi lạ": up on the tree-house the whole frame was one flat
 * orange for a long time, only the info strip and the subtitle over it). The page samples its own frame a few times a
 * second (a tiny downscaled copy of the canvas, ./main-v2.js); a frame nearly ONE colour for longer than `sec` is a lens
 * in a thing (a wall, a roof, a hut, a crown): the director is asked to re-cut at once (director/core.js recut: that lens
 * place is thrown away, the verified wide shot if no other) and the case is logged with the shot and her place.
 * Pure (no DOM): node-tested (app/test/camera-solids.test.js).
 *
 *   const wd = createWatchdog({ recut: (why) => director.recut(why), log: (line) => … })
 *   wd.sample(rgba, w, h, tSec, { shot, place })   -> true when it asked for a re-cut
 *   wd.count, wd.log                               the re-cuts so far
 */

/** How flat the picture is: the spread of its brightness (0–255: sd, and the 5–95 % range) over an RGBA array. */
export function flatness(px, w, h) {
  const n = w * h; if (!n) return { sd: 0, range: 0 };
  const L = new Float32Array(n);
  let sum = 0;
  for (let i = 0; i < n; i += 1) { const v = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2]; L[i] = v; sum += v; }
  const mean = sum / n; let q = 0;
  for (let i = 0; i < n; i += 1) q += (L[i] - mean) ** 2;
  const s = Array.from(L).sort((a, b) => a - b);
  // (colour too: a flat orange and a flat green of the same brightness are both flat; a picture of two colours is not)
  let cs = 0; for (let i = 0; i < n; i += 1) cs += Math.abs(px[i * 4] - px[0]) + Math.abs(px[i * 4 + 1] - px[1]) + Math.abs(px[i * 4 + 2] - px[2]);
  return { sd: Math.sqrt(q / n), range: s[Math.floor(n * 0.95)] - s[Math.floor(n * 0.05)], hue: cs / (3 * n), mean };
}

export function createWatchdog({ recut, log = () => {}, sec = 1, sd = 5, range = 14 } = {}) {
  let flatT = 0, lastT = null, count = 0, last = null;
  const lines = [];
  return {
    sample(px, w, h, t, info = {}) {
      const f = flatness(px, w, h); last = f; const dt = lastT == null ? 0 : Math.max(0, Math.min(1, t - lastT)); lastT = t;
      const flat = f.sd < sd && f.range < range && f.hue < range;
      flatT = flat ? flatT + dt : 0;
      if (flatT <= sec) return false;
      flatT = 0; count += 1;
      const line = `flat frame ${sec}s+ (sd ${f.sd.toFixed(1)}, mean ${Math.round(f.mean)}) shot ${info.shot || '?'} at ${info.place || '?'}${info.cam ? ` lens ${info.cam}` : ''}`;
      lines.push({ t, line }); if (lines.length > 50) lines.shift();
      log(line);
      try { if (recut) recut(`watchdog:flat`); } catch (e) { log(`recut failed: ${e.message}`); }
      return true;
    },
    get count() { return count; },
    get last() { return last; }, // (the last sample's flatness: QA)
    get log() { return lines.slice(); },
  };
}

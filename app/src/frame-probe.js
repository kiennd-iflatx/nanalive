/**
 * A tiny copy of the picture without waiting for the GPU (perf 21/12): the watchdog (./cam-watchdog.js) drew the canvas into a
 * 32 x 18 2D canvas and called getImageData four times a second: the page's one thread stood still each time until the GPU had
 * finished its frame ("GPU stall due to ReadPixels"): 60-100 ms at the live's 5116 x 2878, the picture's hitches.
 * Here the tiny copy stays on the GPU (an OffscreenCanvas, the same drawImage: the same sampling) and goes as an ImageBitmap to a
 * worker, which reads it: the waiting is the worker's. The numbers come back a few frames later.
 * (A WebGL pixel buffer behind a fence is no way out: Chrome 156's getBufferSubData still blocked 15-58 ms after its fence had
 * passed, measured on the live's case.)
 *  - one copy in flight; `tag` (whose shot it is) comes back with it: the caller drops one that belongs to a shot already cut;
 *  - one that never comes back (a dead worker, a lost context) is given up after `lostMs` and the next starts with a new worker;
 *    after LOST_MAX in a row `ok` turns false: the caller goes back to its old way, the watchdog is never dead.
 *
 *   const probe = createFrameProbe({ canvas })
 *   probe.take(now, tag)   right after the draw    probe.poll(now) -> { px, tag } | null, each frame
 */
export const LOST_MAX = 3;

const READER = `let c = null;
onmessage = (e) => {
  const { id, bitmap: b } = e.data;
  if (!c) c = new OffscreenCanvas(b.width, b.height).getContext('2d', { willReadFrequently: true });
  c.clearRect(0, 0, b.width, b.height); c.drawImage(b, 0, 0);
  const px = c.getImageData(0, 0, b.width, b.height).data; b.close();
  postMessage({ id, px }, [px.buffer]);
};`;
function startReader() {
  const url = URL.createObjectURL(new Blob([READER], { type: 'text/javascript' }));
  const w = new Worker(url); const free = w.terminate.bind(w);
  w.terminate = () => { free(); URL.revokeObjectURL(url); };
  return w;
}

/** `worker`, `surface`: the reader's thread and the tiny canvas (a test's own). */
export function createFrameProbe({ canvas, w = 32, h = 18, lostMs = 2000, worker = startReader, surface = (a, b) => new OffscreenCanvas(a, b), has = typeof Worker === 'function' && typeof OffscreenCanvas === 'function' } = {}) {
  const stats = { taken: 0, got: 0, lost: 0 };
  let ok = !!(canvas && has), row = 0, id = 0;
  let reader = null, tiny = null, ctx = null;
  let fly = null, came = null; // fly: { id, tag, at }; came: its pixels

  /** The copy in flight is given up, with its reader. */
  function lose() {
    fly = came = null; if (reader) { reader.onmessage = reader.onerror = null; reader.terminate(); } reader = tiny = ctx = null;
    stats.lost += 1; if ((row += 1) >= LOST_MAX) ok = false;
  }
  /** The picture just drawn into the canvas (same task as the draw): false when one is still on its way, or there is no way. */
  function take(now, tag = null) {
    if (!ok || fly) return false;
    try {
      if (!reader) { reader = worker(); reader.onmessage = (e) => { if (fly && e.data.id === fly.id) came = e.data.px; }; reader.onerror = () => { if (fly) fly.bad = true; }; }
      if (!ctx) { tiny = surface(w, h); ctx = tiny.getContext('2d', { alpha: false }); }
      ctx.drawImage(canvas, 0, 0, w, h);
      const bitmap = tiny.transferToImageBitmap();
      fly = { id: (id += 1), tag, at: now, bad: false }; came = null;
      reader.postMessage({ id, bitmap }, [bitmap]);
    } catch { lose(); return false; }
    stats.taken += 1;
    return true;
  }
  /** The copy once it is back, never waiting: { px, tag }, else null. */
  function poll(now) {
    if (!fly) return null;
    if (!came) { if (fly.bad || now - fly.at > lostMs) lose(); return null; }
    const got = { px: came, tag: fly.tag }; fly = came = null; row = 0; stats.got += 1;
    return got;
  }
  return { take, poll, stats, get ok() { return ok; }, get busy() { return !!fly; }, w, h };
}

/**
 * The watchdog's eyes: a copy every `every` ms while the picture is shown, judged when it comes in at the time it was taken.
 * One that comes in after its shot was cut (cut() no longer what it was), or under a fade, is nobody's and is dropped.
 *   const watch = createWatch({ probe, watchdog, cut: () => id of the shot, shown: () => bool, info: () => {…}, slow: (w, h) => rgba })
 *   watch(now)   right after the draw, each frame. slow: the old way (waits for the GPU), only when the probe has none.
 */
export function createWatch({ probe, watchdog, cut, shown, info, slow, every = 250 }) {
  let at = 0;
  return function watch(now) {
    try {
      const got = probe.poll(now);
      if (got && shown() && got.tag.cut === cut()) watchdog.sample(got.px, probe.w, probe.h, got.tag.t, got.tag.info);
      if (now < at) return;
      at = now + every;
      if (!shown()) return;
      if (probe.ok) probe.take(now, { cut: cut(), t: now / 1000, info: info() });
      else watchdog.sample(slow(probe.w, probe.h), probe.w, probe.h, now / 1000, info());
    } catch (e) { at = now + 5000; }
  };
}

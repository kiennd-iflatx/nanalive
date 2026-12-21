/**
 * How big what floats over a head (name tag, bubble, sticker) must be for the head's size in the picture (owner 21/12: "khi quay
 * gần bảng tên bị bé"). The head's size is the distance AND the lens: a 25° lens at 6 m is as close as a 50° one at 3 m.
 * 1 = the plain size (9 m with the usual 40° lens); further it shrinks a little (min), nearer it grows, slower than the head does
 * (power 0.6: a tag as large as the face would hide the picture), up to max.
 */
const REF = 1 / (2 * Math.tan((40 * Math.PI) / 360) * 9);
export function lensScale(camera, d, { min = 0.72, max = 2.6 } = {}) {
  if (!camera || !camera.isPerspectiveCamera) return 1;
  const r = (camera.zoom || 1) / (2 * Math.tan((camera.fov * Math.PI) / 360) * Math.max(0.3, d)) / REF;
  return Math.max(min, Math.min(max, r <= 1 ? r : r ** 0.6));
}
/** The text is laid out at 1, 1.5, 2 or 2.6 times (a layer blown up past its own pixels is blurred) and the transform does the rest; `was`: no flicker between two steps */
export function textStep(k, was = 1) {
  if (k <= was && k > was - 0.6) return was;
  return k <= 1 ? 1 : k <= 1.5 ? 1.5 : k <= 2 ? 2 : 2.6;
}

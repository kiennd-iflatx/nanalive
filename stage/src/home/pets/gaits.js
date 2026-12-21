// How four legs go, as data (feet in the order hind left, hind right, fore left, fore right). off: when in the cycle each
// foot comes down (0..1), duty: the part of the cycle a foot stands, reach: the most ground one stance may pass under the
// body (m, × the pet's leg), fMin: the slowest cycle (1/s), then how the body goes with it: low (m, how much lower it runs), bob (m, `per` times a cycle),
// roll and yaw (rad, once a cycle: the waddle), pitch and bend (rad: the gallop's rocking and the back's opening and closing).
export const FEET = ['HL', 'HR', 'FL', 'FR'];
export const GAITS = {
  walk: { off: [0, 0.5, 0.25, 0.75], duty: 0.64, reach: 0.17, fMin: 1.0, lift: 0.045, bob: 0.006, per: 2, roll: 0.045, yaw: 0.05, pitch: 0, bend: 0, low: 0 }, // (4 beats: HL FL HR FR)
  soft: { off: [0, 0.5, 0.25, 0.75], duty: 0.68, reach: 0.18, fMin: 0.95, lift: 0.04, bob: 0.004, per: 2, roll: 0.02, yaw: 0.06, pitch: 0, bend: 0, low: 0 }, // (the cat's: low, even, the hips swaying)
  trot: { off: [0, 0.5, 0.5, 0], duty: 0.5, reach: 0.18, fMin: 1.9, lift: 0.055, bob: 0.014, per: 2, roll: 0.085, yaw: 0.075, pitch: 0, bend: 0, low: 0 }, // (the diagonal pairs; the pug's waddle)
  gallop: { off: [0, 0.12, 0.5, 0.62], duty: 0.3, reach: 0.21, fMin: 2.3, lift: 0.075, bob: 0.022, per: 1, roll: 0.02, yaw: 0.0, pitch: 0.11, bend: 0.32, low: 0.014 }, // (hind, hind, fore, fore, the legs gathered in the air)
};
/** Which gait at which speed (m/s), with a little room so it never flickers between two. */
export const BY_SPEED = { dog: [['walk', 0.45], ['trot', 1.35], ['gallop', Infinity]], cat: [['soft', 0.8], ['trot', 1.25], ['gallop', Infinity]] };
export function gaitFor(kind, v, now = null) {
  const L = BY_SPEED[kind]; const i0 = L.findIndex(([n]) => n === now); let i = L.findIndex(([, top]) => v < top);
  if (i0 >= 0 && Math.abs(i - i0) === 1) { const edge = L[Math.min(i, i0)][1]; if (Math.abs(v - edge) < edge * 0.1) i = i0; }
  return L[i][0];
}
/** Cycles a second at speed v: no stance longer than the leg reaches. */
export const cadence = (g, v) => Math.max(g.fMin, (v * g.duty) / g.reach);

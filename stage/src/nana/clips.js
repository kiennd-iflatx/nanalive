// Nana's motion library: key poses on the humanoid skeleton (rig.js names), played and blended by animator.js.
// Authored for Nana here (CC0, like the Quaternius library it stands in for: quaternius.com was not reachable from the
// dev machine). A ready-made library (Quaternius UAL, Mixamo) loads through retarget.js and is used by the same names.
//
// A clip: { name, dur (s), loop, keys: [[t, pose]...], root?: [[t, [dx, dy, dz]]...] (the hips' offset, drawing units),
//   mask? (bone names: a hand motion layered on the body's, nana.layer), prop? ({ name, hand }), face?, then? ('hold' =
//   keep the last pose, default for loops; 'back' = fade back to the body motion that was playing), group, vi }.
// A pose: { Bone: [x°, y°, z°] } (Euler XYZ in the bone's rest frame, rig.js conventions); a bone not named is at rest.
// Left and right: L(...) writes the left side, mirror() gives the right.

import { DANCE_CLIPS } from './dances.js';

const SIDE = { Left: 'Right', Right: 'Left' };
export function mirror(pose) {
  const out = {};
  for (const [k, v] of Object.entries(pose)) {
    const m = k.match(/^(Left|Right)(.*)$/);
    const name = m ? SIDE[m[1]] + m[2] : k;
    out[name] = m || !/^(Hips|Spine|Spine1|Spine2|Neck|Head)$/.test(k) ? [v[0], -v[1], -v[2]] : [v[0], -v[1], -v[2]];
  }
  return out;
}
const merge = (...ps) => Object.assign({}, ...ps);
const both = (pose) => merge(pose, mirror(pose));          // a left-side pose done on both sides
// one arm / one leg, the values as they are on that side (right arm out = -z, left arm out = +z)
const arm = (side, a, f = [0, 0, 0], h = [0, 0, 0]) => {
  const s = side === 'L' ? 'Left' : 'Right';
  return { [`${s}Arm`]: a, [`${s}ForeArm`]: f, [`${s}Hand`]: h };
};
const leg = (side, u, l = [0, 0, 0], f = [0, 0, 0]) => {
  const s = side === 'L' ? 'Left' : 'Right';
  return { [`${s}UpLeg`]: u, [`${s}Leg`]: l, [`${s}Foot`]: f };
};
// a loop: n poses spread over dur, the first again at the end
const cycle = (dur, poses) => poses.map((p, i) => [(dur * i) / poses.length, p]).concat([[dur, poses[0]]]);

// ---------- stances ----------
const REST_ARMS = both({ LeftArm: [2, 0, 13], LeftForeArm: [-8, 0, 0] }); // arms a little out (~13°), as the turnaround
const STAND = merge(REST_ARMS);
const SIT_LEGS = merge(leg('L', [-88, 0, 4], [86, 0, 0], [2, 0, 0]), leg('R', [-88, 0, -4], [86, 0, 0], [2, 0, 0]));
const SIT = merge(REST_ARMS, SIT_LEGS, { Spine: [4, 0, 0] });
const SIT_Y = -0.52;                                          // the hips' drop on a chair
const FLOOR_LEGS = merge(leg('L', [-84, 0, 10], [6, 0, 0], [-10, 0, 0]), leg('R', [-84, 0, -10], [6, 0, 0], [-10, 0, 0]));
const FLOOR_Y = -1.22;
const KNEEL_LEGS = merge(leg('L', [-4, 0, 6], [94, 0, 0], [40, 0, 0]), leg('R', [-4, 0, -6], [94, 0, 0], [40, 0, 0]));
const KNEEL_Y = -0.8;
const SQUAT_LEGS = merge(leg('L', [-112, 0, 14], [128, 0, 0], [-18, 0, 0]), leg('R', [-112, 0, -14], [128, 0, 0], [-18, 0, 0]));
const SQUAT_Y = -0.74;
const LIE = { Hips: [-90, 0, 0], ...both({ LeftArm: [0, 0, 12], LeftForeArm: [-10, 0, 0] }) };
const LIE_Y = [0, -1.12, 0];
// hands in front of the chest, elbows bent (holding something)
const HOLD = both({ LeftArm: [-45, 0, -12], LeftForeArm: [-50, 0, -20], LeftHand: [10, 0, 0] });
const HOLD_LOW = both({ LeftArm: [-10, 0, 6], LeftForeArm: [-58, 0, -10] });

// ---------- the library ----------
const C = [];
const clip = (name, vi, group, dur, keys, o = {}) => C.push({ name, vi, group, dur, keys, loop: !!o.loop, ...o });

// --- base: standing, walking, turning (NANA-V2-DEV §2.3 "Nền")
// standing straight: breathing (chest and head rise a little) and a slow, light shift of weight from foot to foot
const shift = (k) => merge({ Hips: [0, 0, 2.5 * k], Spine: [0, 0, -2 * k], Head: [0, 0, -1 * k] },
  leg('L', [0, 0, -2.5 * k], [k > 0 ? 0 : 4, 0, 0], [0, 0, 2.5 * k]), leg('R', [0, 0, -2.5 * k], [k < 0 ? 0 : 4, 0, 0], [0, 0, 2.5 * k]));
clip('idle', 'đứng thở, đổi trọng tâm nhẹ', 'base', 6.4, cycle(6.4, [
  merge(STAND, { Spine: [1, 0, 0], Spine2: [-1, 0, 0] }),
  merge(STAND, shift(1), { Spine2: [-2, 0, 0], Head: [-2, 0, 0] }, both({ LeftArm: [2, 0, 15] })),
  merge(STAND, { Spine: [1, 0, 0], Spine2: [-1, 0, 0] }),
  merge(STAND, shift(-1), { Spine2: [-2, 0, 0], Head: [-2, 0, 0] }, both({ LeftArm: [2, 0, 15] })),
]), { loop: true, root: cycle(6.4, [[0, 0, 0], [0.03, 0.012, 0], [0, 0, 0], [-0.03, 0.012, 0]]) });
clip('idle_look', 'đứng nhìn quanh', 'base', 6, [
  [0, merge(STAND)], [1.2, merge(STAND, { Head: [0, 32, 0], Neck: [0, 10, 0], Spine2: [0, 6, 0] })],
  [2.6, merge(STAND, { Head: [0, 30, 0], Neck: [0, 10, 0] })], [3.6, merge(STAND, { Head: [-6, -30, 0], Neck: [0, -10, 0], Spine2: [0, -6, 0] })],
  [5, merge(STAND, { Head: [-4, -28, 0], Neck: [0, -8, 0] })], [6, merge(STAND)]], { loop: true });
clip('idle_shift', 'đứng đổi chân', 'base', 4, cycle(4, [
  merge(STAND, { Hips: [0, 0, 4], Spine: [0, 0, -5], Head: [0, 0, 3] }, leg('R', [-6, 0, 0], [10, 0, 0])),
  merge(STAND, { Hips: [0, 0, -4], Spine: [0, 0, 5], Head: [0, 0, -3] }, leg('L', [-6, 0, 0], [10, 0, 0])),
]), { loop: true, root: cycle(4, [[0.04, 0, 0], [-0.04, 0, 0]]) });

const bob = (dur, h) => cycle(dur, [[0, 0, 0], [0, h, 0], [0, 0, 0], [0, h, 0]]);
// stage-motion: a walk built from the gait cycle (per leg: heel down at 0, foot flat, mid-stance, heel off, toe off at
// 0.6, the swing with the knee bent most at 0.75 so the foot clears the ground, the leg reaching forward at 0.9; the
// other leg half a cycle later): both feet are down around each heel strike (no shuffling foot), the standing foot
// goes back under her at an even pace (so the planted foot carries her steadily), the arms swing against the legs.
// k: the hip's swing (deg), knee: the swing's knee bend, armS / fore: the arms, lean: forward, n keys a cycle.
const GAIT = (knee) => [ // phase, hip (× k: - = forward), knee (deg), foot (+ = toes down)
  [0, -1, 4, -6], [0.1, -0.72, 14, 0], [0.3, -0.12, 7, 0], [0.5, 0.62, 9, 8], [0.6, 0.86, 30, 18],
  [0.75, 0.15, knee, 4], [0.9, -0.92, knee * 0.35, -8], [1, -1, 4, -6]];
// stage-motion2: the jog: a shorter stance (to 0.4), a flight (neither foot down) around 0.45 and 0.95, the knee
// bent more through the stance (it takes the landing) and much more in the swing
const JOG = (knee) => [
  [0, -1, 12, -6], [0.08, -0.62, 30, 0], [0.2, 0.05, 22, 2], [0.34, 0.72, 20, 16], [0.42, 0.82, 52, 26],
  [0.62, -0.05, knee, 6], [0.82, -0.98, knee * 0.45, -4], [1, -1, 12, -6]];
const gaitAt = (ph, knee, table = GAIT) => {
  const G = table(knee);
  ph = ((ph % 1) + 1) % 1;
  let i = 0; while (i < G.length - 2 && ph >= G[i + 1][0]) i += 1;
  const [a, b] = [G[i], G[i + 1]]; const u = (ph - a[0]) / (b[0] - a[0]);
  return a.slice(1).map((x, j) => x + (b[j + 1] - x) * u);
};
const gaitPose = ({ k, knee, armS, fore, lean = 2, twist = 4, table = GAIT }, ph) => {
  const side = (p) => { const [h, kn, f] = gaitAt(p, knee, table); return [h * k, kn, f]; };
  const [hL, kL, fL] = side(ph); const [hR, kR, fR] = side(ph + 0.5);
  const c = Math.cos(ph * 2 * Math.PI);
  return merge(leg('L', [hL, 0, 0], [kL, 0, 0], [fL, 0, 0]), leg('R', [hR, 0, 0], [kR, 0, 0], [fR, 0, 0]),
    arm('L', [(hR / k) * armS, 0, 7], [fore * (1.3 - 0.3 * c), 0, 0]), arm('R', [(hL / k) * armS, 0, -7], [fore * (1.3 + 0.3 * c), 0, 0]),
    { Spine: [lean, -twist * c, 0], Spine2: [0, twist * 1.5 * c, 0], Hips: [0, 0, 1.5 * Math.cos(ph * 2 * Math.PI)] });
};
const gaitKeys = (dur, o, n = 12) => Array.from({ length: n + 1 }, (_, i) => [(dur * i) / n, gaitPose(o, i / n)]);
// the hips: lowest just after each heel strike (both feet down, knees giving a little), back up over the standing foot
const gaitBob = (dur, h) => Array.from({ length: 9 }, (_, i) => [(dur * i) / 8, [0, -h * 0.5 * (1 + Math.cos(((i / 8) * 4 - 0.2) * Math.PI)), 0]]);
// (speed: m/s at rate 1, the stance foot's speed measured on the skeleton: walkTo plays faster or slower to match)
clip('walk', 'đi', 'base', 1.0, gaitKeys(1.0, { k: 24, knee: 62, armS: 20, fore: -14 }), { loop: true, root: gaitBob(1.0, 0.05), speed: 0.8 });
clip('walk_slow', 'đi chậm', 'base', 1.4, gaitKeys(1.4, { k: 16, knee: 52, armS: 11, fore: -10, twist: 2 }), { loop: true, root: gaitBob(1.4, 0.03), speed: 0.35 });
clip('jog', 'chạy nhẹ', 'base', 0.66, gaitKeys(0.66, { k: 34, knee: 100, armS: 30, fore: -72, lean: 9, twist: 6, table: JOG }, 16), { loop: true,
  root: Array.from({ length: 9 }, (_, i) => [(0.66 * i) / 8, [0, -0.09 * 0.5 * (1 + Math.cos(((i / 8) * 4 - 0.6) * Math.PI)), 0]]), speed: 2.2 }); // (lowest at mid-stance, up in the flight)
clip('walk_carry', 'đi mang đồ', 'base', 1.1, gaitKeys(1.1, { k: 20, knee: 56, armS: 0, fore: 0, twist: 1 }).map(([t, p]) => [t, merge(p, HOLD)]), { loop: true, root: gaitBob(1.1, 0.04), speed: 0.45, prop: { name: 'basket', hand: 'Right' } });
clip('turn', 'quay người (bước tại chỗ)', 'base', 0.8, cycle(0.8, [
  merge(STAND, leg('L', [-20, 0, 0], [40, 0, 0]), { Spine: [0, 6, 0] }), merge(STAND), merge(STAND, leg('R', [-20, 0, 0], [40, 0, 0]), { Spine: [0, -6, 0] }), merge(STAND)]), { loop: true, root: bob(0.8, 0.02) });

// --- sitting, getting up, the floor, kneeling, lying
clip('sit_chair', 'ngồi ghế', 'base', 3.6, cycle(3.6, [merge(SIT, { Spine2: [-1, 0, 0] }), merge(SIT, { Spine2: [2, 0, 0], Head: [-2, 0, 0] })]), { loop: true, root: [[0, [0, SIT_Y, -0.05]]] });
clip('sit_down', 'ngồi xuống', 'base', 0.9, [[0, STAND], [0.45, merge(SIT, { Spine: [24, 0, 0] }, leg('L', [-50, 0, 4], [60, 0, 0]), leg('R', [-50, 0, -4], [60, 0, 0]))], [0.9, SIT]],
  { root: [[0, [0, 0, 0]], [0.45, [0, -0.3, -0.1]], [0.9, [0, SIT_Y, -0.05]]], then: 'hold', next: 'sit_chair' });
clip('stand_up', 'đứng lên', 'base', 0.9, [[0, SIT], [0.4, merge(SIT, { Spine: [30, 0, 0] }, leg('L', [-60, 0, 4], [70, 0, 0]), leg('R', [-60, 0, -4], [70, 0, 0]))], [0.9, STAND]],
  { root: [[0, [0, SIT_Y, -0.05]], [0.4, [0, -0.34, 0.05]], [0.9, [0, 0, 0]]], then: 'hold', next: 'idle' });
clip('sit_floor', 'ngồi bệt', 'base', 4, cycle(4, [merge(FLOOR_LEGS, both({ LeftArm: [24, 0, 16], LeftForeArm: [-10, 0, 0] }), { Spine: [-6, 0, 0] }),
  merge(FLOOR_LEGS, both({ LeftArm: [24, 0, 16], LeftForeArm: [-10, 0, 0] }), { Spine: [-4, 0, 0], Head: [0, 0, 4] })]), { loop: true, root: [[0, [0, FLOOR_Y, -0.1]]] });
clip('sit_edge', 'ngồi mép, chân đung đưa', 'base', 2.4, cycle(2.4, [
  merge(SIT, leg('L', [-86, 0, 4], [60, 0, 0]), leg('R', [-86, 0, -4], [100, 0, 0]), both({ LeftArm: [-20, 0, 10], LeftForeArm: [-20, 0, 0] })),
  merge(SIT, leg('L', [-86, 0, 4], [100, 0, 0]), leg('R', [-86, 0, -4], [60, 0, 0]), both({ LeftArm: [-20, 0, 10], LeftForeArm: [-20, 0, 0] }))]), { loop: true, root: [[0, [0, SIT_Y, -0.05]]] });
clip('stand_up_floor', 'đứng dậy từ ngồi bệt', 'base', 1.2, [[0, merge(FLOOR_LEGS, { Spine: [-4, 0, 0] })],
  [0.6, merge(KNEEL_LEGS, both({ LeftArm: [-30, 0, 10], LeftForeArm: [-20, 0, 0] }), { Spine: [30, 0, 0] })], [1.2, STAND]],
{ root: [[0, [0, FLOOR_Y, -0.1]], [0.6, [0, KNEEL_Y, -0.2]], [1.2, [0, 0, 0]]], then: 'hold', next: 'idle' });
// stage-motion: down onto the floor from standing (the way back of stand_up_floor: a knee down, then the seat)
clip('sit_floor_down', 'ngồi bệt xuống', 'base', 1.3, [[0, STAND],
  [0.65, merge(KNEEL_LEGS, both({ LeftArm: [-30, 0, 10], LeftForeArm: [-20, 0, 0] }), { Spine: [28, 0, 0] })], [1.3, merge(FLOOR_LEGS, { Spine: [-4, 0, 0] })]],
{ root: [[0, [0, 0, 0]], [0.65, [0, KNEEL_Y, -0.2]], [1.3, [0, FLOOR_Y, -0.1]]], then: 'hold' });
clip('kneel', 'quỳ', 'base', 3, cycle(3, [merge(KNEEL_LEGS, REST_ARMS, { Spine: [4, 0, 0] }), merge(KNEEL_LEGS, REST_ARMS, { Spine: [6, 0, 0], Head: [4, 0, 0] })]), { loop: true, root: [[0, [0, KNEEL_Y, -0.4]]] });
clip('squat', 'ngồi xổm', 'base', 3, cycle(3, [merge(SQUAT_LEGS, both({ LeftArm: [-30, 0, 8], LeftForeArm: [-30, 0, 0] }), { Spine: [22, 0, 0], Head: [-14, 0, 0] }),
  merge(SQUAT_LEGS, both({ LeftArm: [-32, 0, 8], LeftForeArm: [-34, 0, 0] }), { Spine: [24, 0, 0], Head: [-10, 0, 0] })]), { loop: true, root: [[0, [0, SQUAT_Y, -0.1]]] });
clip('sleep', 'nằm ngủ', 'base', 5, cycle(5, [merge(LIE), merge(LIE, { Spine2: [-3, 0, 0], Head: [3, 0, 0] })]), { loop: true, root: [[0, LIE_Y]], face: 'sleepy' });
clip('sleep_side', 'nằm nghiêng ngủ', 'base', 5, cycle(5, [
  merge({ Hips: [-90, 0, 70] }, leg('L', [-30, 0, 0], [40, 0, 0]), leg('R', [-40, 0, 0], [50, 0, 0]), both({ LeftArm: [-40, 0, 0], LeftForeArm: [-60, 0, 0] }), { Head: [0, 0, 10] }),
  merge({ Hips: [-90, 0, 70] }, leg('L', [-30, 0, 0], [40, 0, 0]), leg('R', [-40, 0, 0], [50, 0, 0]), both({ LeftArm: [-40, 0, 0], LeftForeArm: [-60, 0, 0] }), { Head: [3, 0, 10] })]),
{ loop: true, root: [[0, [0.1, -1.0, 0]]], face: 'sleepy' });
clip('sleep_turn', 'trở mình khi ngủ', 'base', 2.4, [[0, merge(LIE)], [0.8, merge(LIE, { Hips: [-90, 0, 30] }, leg('R', [-20, 0, 0], [30, 0, 0]))], [1.6, merge({ Hips: [-90, 0, 64] }, leg('L', [-30, 0, 0], [40, 0, 0]), leg('R', [-40, 0, 0], [50, 0, 0]), both({ LeftArm: [-40, 0, 0], LeftForeArm: [-60, 0, 0] }))], [2.4, merge(LIE)]],
  { root: [[0, LIE_Y], [1.2, [0.05, -1.05, 0]], [2.4, LIE_Y]], face: 'sleepy', next: 'sleep' });
clip('sit_up_bed', 'ngồi dậy trên giường', 'base', 1.6, [[0, merge(LIE)], [0.8, merge({ Hips: [-45, 0, 0] }, FLOOR_LEGS, { Spine: [10, 0, 0] })], [1.6, merge(FLOOR_LEGS, { Spine: [-4, 0, 0] })]],
  { root: [[0, LIE_Y], [0.8, [0, -1.2, -0.2]], [1.6, [0, FLOOR_Y, -0.1]]], next: 'sit_floor' });
clip('lie_down', 'nằm xuống', 'base', 1.6, [[0, merge(FLOOR_LEGS, { Spine: [-4, 0, 0] })], [0.8, merge({ Hips: [-45, 0, 0] }, FLOOR_LEGS)], [1.6, merge(LIE)]],
  { root: [[0, [0, FLOOR_Y, -0.1]], [0.8, [0, -1.2, -0.2]], [1.6, LIE_Y]], next: 'sleep' });

// --- stage-night: the bed's edge, into bed and out of it, the blanket, the curtains (bed.js plays them in turn: the
// slide of her place and heading over the bed is nana.driveTo, under lie_in and bed_out)
// sitting on the bed's edge: hands on the mattress beside her hips
const SIT_BED = merge(SIT, both({ LeftArm: [10, 0, 24], LeftForeArm: [-14, 0, 0] }), { Spine: [2, 0, 0] });
clip('sit_bed', 'ngồi mép giường', 'base', 4, cycle(4, [SIT_BED, merge(SIT_BED, { Spine2: [2, 0, 0], Head: [-3, 0, 2] })]), { loop: true, root: [[0, [0, SIT_Y, -0.05]]] });
// leaning over to her left (the nightstand there): the left hand free for the lamp or the hat (the IK takes it), the
// right one on the mattress
const SIT_LEAN = merge(SIT, arm('R', [8, 0, -6], [-14, 0, 0]), arm('L', [-30, 0, 20], [-30, 0, 0]), { Spine: [10, -12, -10], Spine1: [3, -3, -4], Spine2: [3, -3, -4], Head: [-4, 8, 8] });
// her hat: the head tipped to her left and bowed a little, so its rim comes down to her raised left hand (short arms)
const SIT_HAT = merge(SIT, arm('R', [8, 0, -10], [-14, 0, 0]), arm('L', [-60, 0, 60], [-80, 0, 0]), { Spine: [2, 0, -4], Neck: [4, 0, -8], Head: [6, 0, -18] });
clip('sit_bed_hat', 'ngồi mép giường, nghiêng đầu (cởi / đội mũ)', 'base', 3, cycle(3, [SIT_HAT, merge(SIT_HAT, { Head: [6, 0, -28] })]), { loop: true, root: [[0, [0, SIT_Y, -0.05]]] });
clip('sit_bed_lean', 'ngồi mép giường, nghiêng với tay', 'base', 3, cycle(3, [SIT_LEAN, merge(SIT_LEAN, { Head: [-2, -6, 8] })]), { loop: true, root: [[0, [0, SIT_Y, -0.05]]] });
// from the edge to lying: she tips back onto the bed while her legs come up off the floor onto it (the thighs stay
// level), turning round (driveTo) so that she lies along the bed, her head on the pillow
const LIE_IN = [[0, SIT_BED],
  [0.8, merge({ Hips: [-28, 0, 0], Spine: [-4, 0, 0] }, leg('L', [-70, 0, 4], [70, 0, 0]), leg('R', [-70, 0, -4], [70, 0, 0]), arm('R', [22, 0, -30], [-22, 0, 0]), arm('L', [10, 0, 30], [-12, 0, 0]))],
  [1.6, merge({ Hips: [-64, 0, 0], Spine: [-4, 0, 0], Head: [6, 0, 0] }, leg('L', [-30, 0, 6], [32, 0, 0]), leg('R', [-28, 0, -6], [36, 0, 0]), both({ LeftArm: [6, 0, 18], LeftForeArm: [-14, 0, 0] }))],
  [2.4, merge(LIE)]];
const LIE_IN_ROOT = [[0, [0, SIT_Y, -0.05]], [0.8, [0, -0.68, -0.12]], [1.6, [0, -0.98, -0.1]], [2.4, LIE_Y]];
clip('lie_in', 'nằm vào giường (xoay người lên giường)', 'base', 2.4, LIE_IN, { root: LIE_IN_ROOT, face: 'sleepy', then: 'hold' });
// the way back: up from lying to sitting on the edge, her legs going down off the bed
clip('bed_out', 'ngồi dậy ra mép giường', 'base', 2.4, LIE_IN.map(([t, p]) => [2.4 - t, p]).reverse(), { root: LIE_IN_ROOT.map(([t, p]) => [2.4 - t, p]).reverse(), face: 'sleepy', then: 'hold' });
// the blanket: both hands from her waist up to her chest (the stage pulls it up with them), resting there a moment
clip('pull_blanket', 'kéo chăn lên ngực', 'base', 1.8, [[0, merge(LIE)], [0.5, merge(LIE, both({ LeftArm: [-24, 0, 16], LeftForeArm: [-46, 0, -6] }))],
  [1.1, merge(LIE, both({ LeftArm: [-44, 0, 6], LeftForeArm: [-112, 0, -10] }))], [1.8, merge(LIE, both({ LeftArm: [-30, 0, 8], LeftForeArm: [-104, 0, -14] }))]],
{ root: [[0, LIE_Y]], face: 'sleepy', beats: [[0.45, 'blanket', 1]], next: 'sleep' });
// waking: the hands on her chest push the blanket down to her waist
clip('push_blanket', 'đẩy chăn xuống', 'base', 1.3, [[0, merge(LIE)], [0.4, merge(LIE, both({ LeftArm: [-34, 0, 8], LeftForeArm: [-110, 0, -10] }))],
  [0.9, merge(LIE, both({ LeftArm: [-18, 0, 14], LeftForeArm: [-40, 0, -4] }))], [1.3, merge(LIE)]],
{ root: [[0, LIE_Y]], face: 'sleepy', beats: [[0.45, 'blanket', 0]], then: 'hold' });
// a stretch sitting on the bed's edge: both arms up, back and head back, then hands down on the mattress again
clip('stretch_sit', 'vươn vai (ngồi mép giường)', 'base', 3.2, [[0, SIT_BED],
  [1.0, merge(SIT, both({ LeftArm: [-168, 0, -8], LeftForeArm: [-6, 0, 0] }), { Spine: [-10, 0, 0], Head: [-16, 0, 0] })],
  [2.1, merge(SIT, both({ LeftArm: [-172, 0, -14], LeftForeArm: [-4, 0, 0] }), { Spine: [-12, 0, 0], Spine2: [-4, 0, 0], Head: [-18, 0, 0] })], [3.2, SIT_BED]],
{ root: [[0, [0, SIT_Y, -0.05]]], face: 'sleepy', then: 'back' });
// the curtains: both hands up to them in the middle of the window, then apart (open) or from the sides together (draw)
const CURT_MID = both({ LeftArm: [-112, 0, -14], LeftForeArm: [-22, 0, 0] }); const CURT_SIDE = both({ LeftArm: [-100, 0, 44], LeftForeArm: [-16, 0, 0] });
clip('curtains_open', 'mở rèm', 'chore', 2.6, [[0, STAND], [0.6, merge(STAND, CURT_MID, { Spine: [-4, 0, 0], Head: [-10, 0, 0] })], [1.7, merge(STAND, CURT_SIDE, { Spine: [-4, 0, 0], Head: [-8, 0, 0] })], [2.1, merge(STAND, CURT_SIDE)], [2.6, STAND]],
  { beats: [[0.7, 'curtains', 0]], then: 'back' });
clip('curtains_close', 'kéo rèm lại', 'chore', 2.6, [[0, STAND], [0.6, merge(STAND, CURT_SIDE, { Spine: [-4, 0, 0], Head: [-8, 0, 0] })], [1.7, merge(STAND, CURT_MID, { Spine: [-4, 0, 0], Head: [-10, 0, 0] })], [2.1, merge(STAND, CURT_MID)], [2.6, STAND]],
  { beats: [[0.7, 'curtains', 1]], then: 'back' });

// --- chores (§2.3 "Sinh hoạt" + NANA-SCRIPT §6.1)
const lean = (d) => ({ Spine: [d * 0.5, 0, 0], Spine1: [d * 0.3, 0, 0], Spine2: [d * 0.2, 0, 0] });
clip('stir', 'khuấy', 'chore', 1.2, cycle(1.2, [
  merge(STAND, lean(5), arm('L', [-50, 0, -18], [-10, 0, 0]), arm('R', [-58, 0, 22], [-4, 0, 0])),
  merge(STAND, lean(5), arm('L', [-50, 0, -18], [-10, 0, 0]), arm('R', [-66, 0, 30], [-6, 0, 0])),
  merge(STAND, lean(5), arm('L', [-50, 0, -18], [-10, 0, 0]), arm('R', [-58, 0, 38], [-4, 0, 0])),
  merge(STAND, lean(5), arm('L', [-50, 0, -18], [-10, 0, 0]), arm('R', [-50, 0, 30], [-2, 0, 0])),
]), { loop: true, prop: { name: 'ladle' }, layerable: true,
  // with a pot on the stage (hooks 'pot', 'pot.handle'): the ladle's bowl goes round inside it, the left hand holds the pot
  reach: [{ hand: 'Right', target: 'pot', tip: 'ladle.bowl', circle: [0.04, 1.2] }, { hand: 'Left', target: 'pot.handle' }] });
clip('cook_toss', 'đảo chảo', 'chore', 0.9, cycle(0.9, [
  merge(STAND, lean(8), arm('R', [-40, 0, -6], [-50, 0, 0], [-10, 0, 0]), arm('L', [-14, 0, 6], [-50, 0, 0])),
  merge(STAND, lean(8), arm('R', [-52, 0, -6], [-70, 0, 0], [20, 0, 0]), arm('L', [-14, 0, 6], [-50, 0, 0])),
]), { loop: true, prop: { name: 'pan' }, layerable: true });
clip('chop', 'thái rau', 'chore', 0.5, cycle(0.5, [
  merge(STAND, lean(16), arm('L', [-20, 0, -4], [-64, 0, -16]), arm('R', [-26, 0, -6], [-74, 0, 0], [-20, 0, 0]), { Head: [14, 0, 0] }),
  merge(STAND, lean(16), arm('L', [-20, 0, -4], [-64, 0, -16]), arm('R', [-32, 0, -6], [-52, 0, 0], [10, 0, 0]), { Head: [14, 0, 0] }),
]), { loop: true, prop: { name: 'knife' }, layerable: true });
clip('knead', 'nhào bột', 'chore', 1.2, cycle(1.2, [
  merge(STAND, lean(22), both({ LeftArm: [-36, 0, 2], LeftForeArm: [-40, 0, -10] }), { Head: [10, 0, 0] }),
  merge(STAND, lean(30), both({ LeftArm: [-50, 0, 2], LeftForeArm: [-12, 0, -6] }), { Head: [12, 0, 0] }),
]), { loop: true, root: cycle(1.2, [[0, 0, 0], [0, -0.03, 0.04]]) });
clip('wash', 'rửa', 'chore', 1.0, cycle(1.0, [
  merge(STAND, lean(26), arm('L', [-34, 6, -2], [-34, 0, -14]), arm('R', [-30, -6, -8], [-40, 0, 14]), { Head: [14, 0, 0] }),
  merge(STAND, lean(26), arm('L', [-30, -6, -8], [-40, 0, -14]), arm('R', [-34, 6, -2], [-34, 0, 14]), { Head: [14, 0, 0] }),
]), { loop: true });
clip('wipe', 'lau bàn', 'chore', 1.4, cycle(1.4, [
  merge(STAND, lean(24), arm('R', [-50, 28, -10], [-20, 0, 0], [-20, 0, 0]), arm('L', [-10, 0, 10], [-30, 0, 0]), { Head: [16, 10, 0] }),
  merge(STAND, lean(24), arm('R', [-50, -24, 12], [-20, 0, 0], [-20, 0, 0]), arm('L', [-10, 0, 10], [-30, 0, 0]), { Head: [16, -10, 0] }),
]), { loop: true, prop: { name: 'rag' } });
clip('sweep', 'quét nhà', 'chore', 1.2, cycle(1.2, [
  merge(STAND, lean(6), arm('R', [-34, 0, 14], [-20, 0, 0]), arm('L', [-62, 0, -34], [-40, 0, 0]), { Spine: [4, 8, 0], Head: [-2, -6, 0] }),
  merge(STAND, lean(6), arm('R', [-30, 0, -4], [-20, 0, 0]), arm('L', [-58, 0, -24], [-40, 0, 0]), { Spine: [4, -8, 0], Head: [-2, 6, 0] }),
]), { loop: true, prop: { name: 'broom' },
  // two hands, the broom close: the right low on the shaft, the left on top at her chest; the head sweeps back and
  // forth on the floor by her right foot
  reach: [{ hand: 'Right', target: { local: [-0.38, 0.02, 0.28] }, tip: 'broom.head', circle: [0.06, 1.2, 0.1] }, { hand: 'Left', target: 'broom.top' }] });
clip('water', 'tưới cây', 'chore', 2.2, cycle(2.2, [
  merge(STAND, lean(8), arm('R', [-36, 0, -6], [-10, 0, 0], [-30, 0, 0]), arm('L', [-4, 0, 8], [-14, 0, 0]), { Head: [12, -6, 0] }),
  merge(STAND, lean(10), arm('R', [-40, 10, -6], [-10, 0, 0], [-40, 0, 0]), arm('L', [-4, 0, 8], [-14, 0, 0]), { Head: [14, -2, 0] }),
]), { loop: true, prop: { name: 'watering_can' } });
clip('pull_weeds', 'cúi nhổ cỏ', 'chore', 1.6, cycle(1.6, [
  merge(SQUAT_LEGS, { Spine: [34, 0, 0], Head: [-6, 0, 0] }, arm('R', [-50, 0, -6], [-6, 0, 0]), arm('L', [-30, 0, 10], [-50, 0, 0])),
  merge(SQUAT_LEGS, { Spine: [24, 0, 0], Head: [-10, 0, 0] }, arm('R', [-20, 0, -30], [-60, 0, 0]), arm('L', [-30, 0, 10], [-50, 0, 0])),
]), { loop: true, root: [[0, [0, SQUAT_Y, -0.1]]] });
clip('plant', 'trồng cây', 'chore', 1.4, cycle(1.4, [
  merge(KNEEL_LEGS, { Spine: [36, 0, 0], Head: [-8, 0, 0] }, both({ LeftArm: [-56, 0, -4], LeftForeArm: [-14, 0, 0] })),
  merge(KNEEL_LEGS, { Spine: [32, 0, 0], Head: [-8, 0, 0] }, both({ LeftArm: [-48, 0, -4], LeftForeArm: [-30, 0, 0] })),
]), { loop: true, root: [[0, [0, KNEEL_Y, -0.4]]] });
clip('pick_fruit', 'hái quả', 'chore', 2.2, [
  [0, merge(STAND, { Head: [-20, 0, 0] })],
  [0.7, merge(STAND, arm('R', [-172, 0, -18], [0, 0, 0]), arm('L', [-20, 0, 8], [-60, 0, 0]), { Spine: [-2, 0, 0], Head: [-16, 0, 0] }, both({ LeftFoot: [16, 0, 0] }))],
  [1.2, merge(STAND, arm('R', [-160, 0, -16], [-10, 0, 0]), arm('L', [-20, 0, 8], [-60, 0, 0]), { Head: [-20, 0, 0] })],
  [1.7, merge(STAND, arm('R', [-40, 0, -6], [-90, 0, 0]), arm('L', [-26, 0, 8], [-70, 0, 0]), { Head: [14, 0, 0] })], [2.2, merge(STAND, { Head: [-20, 0, 0] })]],
{ loop: true, root: [[0, [0, 0, 0]], [0.7, [0, 0.05, 0]], [1.2, [0, 0.02, 0]], [1.7, [0, 0, 0]]] });
clip('pick_low', 'cúi nhặt đồ', 'chore', 2.0, [[0, STAND],
  [0.8, merge(leg('L', [-50, 0, 6], [70, 0, 0]), leg('R', [-50, 0, -6], [70, 0, 0]), { Spine: [46, 0, 0], Head: [-10, 0, 0] }, arm('R', [-40, 0, -4], [-6, 0, 0]), arm('L', [-20, 0, 10], [-20, 0, 0]))],
  [1.2, merge(leg('L', [-50, 0, 6], [70, 0, 0]), leg('R', [-50, 0, -6], [70, 0, 0]), { Spine: [42, 0, 0] }, arm('R', [-36, 0, -4], [-40, 0, 0]), arm('L', [-20, 0, 10], [-20, 0, 0]))],
  [2.0, merge(STAND, arm('R', [-20, 0, -4], [-70, 0, 0]))]],
{ root: [[0, [0, 0, 0]], [0.8, [0, -0.34, -0.2]], [1.2, [0, -0.3, -0.2]], [2.0, [0, 0, 0]]], then: 'back' });
clip('feed_hens', 'cho gà ăn (rải thóc)', 'chore', 1.4, cycle(1.4, [
  merge(STAND, arm('L', [-22, 0, 2], [-70, 0, -14]), arm('R', [-30, 0, 10], [-70, 0, -20]), { Spine: [4, 10, 0] }),
  merge(STAND, arm('L', [-22, 0, 2], [-70, 0, -14]), arm('R', [-70, 0, -50], [-14, 0, 0], [-20, 0, 0]), { Spine: [6, -14, 0], Head: [10, -16, 0] }),
]), { loop: true, prop: { name: 'feed_scoop', hand: 'Left' } });
clip('hug_pet', 'ôm thú', 'chore', 2.4, cycle(2.4, [
  merge(KNEEL_LEGS, { Spine: [24, 0, 0], Head: [10, 0, 6] }, both({ LeftArm: [-54, 0, -6], LeftForeArm: [-40, 0, -40] })),
  merge(KNEEL_LEGS, { Spine: [26, 6, 0], Head: [12, 4, -6] }, both({ LeftArm: [-56, 0, -8], LeftForeArm: [-46, 0, -44] })),
]), { loop: true, root: [[0, [0, KNEEL_Y, -0.4]]], face: 'love' });
// (bugs 20/12 evening: the cow and the sheep were only looked at) milking: squatting at the cow's flank, both hands under her,
// pulling in turn; feeding a sheep: bent forward, the hay held out low to its mouth, a little shake now and then
clip('milk_cow', 'vắt sữa bò (ngồi xổm, hai tay vắt luân phiên)', 'chore', 0.9, cycle(0.9, [
  merge(SQUAT_LEGS, { Spine: [20, 0, 0], Head: [6, 0, 0] }, arm('L', [-74, 0, 8], [-34, 0, 0]), arm('R', [-52, 0, -8], [-8, 0, 0])),
  merge(SQUAT_LEGS, { Spine: [20, 0, 0], Head: [6, 2, 0] }, arm('R', [-74, 0, -8], [-34, 0, 0]), arm('L', [-52, 0, 8], [-8, 0, 0])),
]), { loop: true, root: [[0, [0, SQUAT_Y, -0.12]]], face: 'focus' });
clip('feed_sheep', 'cho cừu ăn (chìa nắm cỏ khô)', 'chore', 2.0, cycle(2.0, [
  merge(leg('L', [-30, 0, 6], [44, 0, 0]), leg('R', [-30, 0, -6], [44, 0, 0]), { Spine: [28, 0, 0], Head: [-8, 0, 0] }, arm('R', [-62, 0, -6], [-22, 0, 0]), arm('L', [-18, 0, 12], [-56, 0, 0])),
  merge(leg('L', [-30, 0, 6], [44, 0, 0]), leg('R', [-30, 0, -6], [44, 0, 0]), { Spine: [30, 0, 0], Head: [-6, 6, 0] }, arm('R', [-56, 0, -10], [-30, 0, 0]), arm('L', [-18, 0, 12], [-56, 0, 0])),
]), { loop: true, root: [[0, [0, -0.2, -0.1]]], prop: { name: 'sheaf' }, face: 'happy' });
clip('carry', 'bê đồ', 'chore', 3, cycle(3, [merge(STAND, HOLD, { Spine: [-3, 0, 0] }), merge(STAND, HOLD, { Spine: [-4, 0, 0], Head: [3, 0, 0] })]), { loop: true, prop: { name: 'basket' } });
clip('put_down', 'đặt đồ xuống', 'chore', 1.4, [[0, merge(STAND, HOLD)],
  [0.7, merge(leg('L', [-40, 0, 6], [60, 0, 0]), leg('R', [-40, 0, -6], [60, 0, 0]), { Spine: [40, 0, 0] }, both({ LeftArm: [-50, 0, 6], LeftForeArm: [-30, 0, -6] }))],
  [1.4, STAND]], { root: [[0, [0, 0, 0]], [0.7, [0, -0.26, -0.16]], [1.4, [0, 0, 0]]], then: 'back', dropsProp: 0.75 });
clip('open_door', 'mở cửa', 'chore', 1.6, [[0, STAND], [0.5, merge(STAND, arm('R', [-66, 0, -4], [-20, 0, 0]), { Spine: [8, 0, 0] })],
  [1.0, merge(STAND, arm('R', [-50, 0, -30], [-40, 0, 0]), { Spine: [-4, -16, 0] }, leg('L', [10, 0, 0], [10, 0, 0]))], [1.6, STAND]], { then: 'back' });
clip('close_door', 'đóng cửa', 'chore', 1.4, [[0, STAND], [0.5, merge(STAND, arm('R', [-40, 0, -30], [-50, 0, 0]), { Spine: [0, -12, 0] })],
  [0.9, merge(STAND, arm('R', [-80, 0, -4], [-6, 0, 0]), { Spine: [12, 0, 0] }, leg('R', [-14, 0, 0], [10, 0, 0]))], [1.4, STAND]], { then: 'back' });
clip('pour', 'rót', 'chore', 2.6, [[0, merge(STAND, HOLD)],
  [0.8, merge(STAND, arm('R', [-36, 0, -4], [-66, 0, 0], [0, 0, 0]), arm('L', [-24, 0, 4], [-74, 0, -24]), lean(8))],
  [1.8, merge(STAND, arm('R', [-36, 0, -4], [-66, 0, 0], [0, 0, 54]), arm('L', [-24, 0, 4], [-74, 0, -24]), lean(8), { Head: [12, 0, 0] })],
  [2.6, merge(STAND, arm('R', [-36, 0, -4], [-66, 0, 0], [0, 0, 0]), arm('L', [-24, 0, 4], [-74, 0, -24]))]], { prop: { name: 'kettle' }, then: 'back', layerable: true });
clip('well_crank', 'kéo nước giếng (quay tời)', 'chore', 1.2, cycle(1.2, [
  merge(STAND, lean(10), both({ LeftArm: [-54, 0, -6], LeftForeArm: [-30, 0, 0] })),
  merge(STAND, lean(14), both({ LeftArm: [-70, 0, -6], LeftForeArm: [-10, 0, 0] })),
  merge(STAND, lean(12), both({ LeftArm: [-50, 0, -6], LeftForeArm: [-56, 0, 0] })),
  merge(STAND, lean(8), both({ LeftArm: [-36, 0, -6], LeftForeArm: [-60, 0, 0] })),
]), { loop: true, root: cycle(1.2, [[0, 0, 0], [0, -0.02, 0.03], [0, 0, 0], [0, 0.01, -0.02]]) });
clip('sniff', 'ngửi (hoa, món ăn)', 'chore', 2.4, [[0, STAND], [0.8, merge(STAND, arm('R', [-108, 0, 28], [-12, 0, 0]), { Head: [8, 0, 0] })],
  [1.7, merge(STAND, arm('R', [-112, 0, 28], [-10, 0, 0]), { Head: [-6, 0, 0], Spine2: [-4, 0, 0] })], [2.4, STAND]], { prop: { name: 'flower' }, face: 'smile', then: 'back' });
clip('show_off', 'giơ đồ khoe', 'expr', 2.2, [[0, STAND], [0.6, merge(STAND, both({ LeftArm: [-80, 0, -30], LeftForeArm: [-40, 0, 0] }), { Head: [-6, 0, 0] })],
  [1.1, merge(STAND, both({ LeftArm: [-96, 0, -30], LeftForeArm: [-14, 0, 0] }), { Head: [-8, 0, 4] })], [1.6, merge(STAND, both({ LeftArm: [-80, 0, -30], LeftForeArm: [-40, 0, 0] }))], [2.2, STAND]],
{ root: [[0, [0, 0, 0]], [1.1, [0, 0.05, 0]], [1.6, [0, 0, 0]]], face: 'happy', then: 'back' });
clip('sway', 'đung đưa, ngân nga khi chờ', 'base', 3, cycle(3, [
  merge(STAND, both({ LeftArm: [-10, 0, -10], LeftForeArm: [-40, 0, -30] }), { Hips: [0, 0, 4], Spine: [0, 0, -6], Head: [0, 0, 8] }),
  merge(STAND, both({ LeftArm: [-10, 0, -10], LeftForeArm: [-40, 0, -30] }), { Hips: [0, 0, -4], Spine: [0, 0, 6], Head: [0, 0, -8] })]), { loop: true, face: 'smile' });
// humming a song for the viewers (brain-requests2, life_hum): hands clasped at her chest, a slow sway side to side
// with a little bob, the head tilting with it (the face: eyes closed, a round mouth; the notes rise: nana.js)
clip('hum', 'ngân nga hát', 'expr', 2.4, cycle(2.4, [
  merge(STAND, both({ LeftArm: [-18, 0, -16], LeftForeArm: [-62, 0, -38] }), { Hips: [0, 0, 5], Spine: [2, 4, -7], Spine2: [0, 0, -3], Head: [-6, 6, 12] }),
  merge(STAND, both({ LeftArm: [-18, 0, -16], LeftForeArm: [-62, 0, -38] }), { Hips: [0, 0, -5], Spine: [2, -4, 7], Spine2: [0, 0, 3], Head: [-6, -6, -12] })]), { loop: true, face: 'hum', root: [[0, [0, 0, 0]], [0.6, [0, -0.02, 0]], [1.2, [0, 0, 0]], [1.8, [0, -0.02, 0]], [2.4, [0, 0, 0]]] });
clip('nod', 'gật đầu', 'expr', 1.0, [[0, {}], [0.25, { Head: [16, 0, 0] }], [0.5, { Head: [0, 0, 0] }], [0.75, { Head: [14, 0, 0] }], [1.0, {}]], { mask: ['Neck', 'Head'], then: 'back', layerable: true });
clip('shake_head', 'lắc đầu', 'expr', 1.0, [[0, {}], [0.25, { Head: [0, 18, 0] }], [0.5, { Head: [0, -18, 0] }], [0.75, { Head: [0, 14, 0] }], [1.0, {}]], { mask: ['Neck', 'Head'], then: 'back', layerable: true });
clip('ring_bell', 'kéo chuông', 'chore', 1.0, cycle(1.0, [merge(STAND, arm('R', [-160, 0, -6], [-10, 0, 0]), { Head: [-16, 0, 0] }), merge(STAND, arm('R', [-118, 0, -6], [-30, 0, 0]), { Head: [-10, 0, 0] })]), { loop: true });

// --- sitting work (§2.3 "Ngồi làm việc"): seated and standing versions
const sitting = (p) => merge(SIT, p);
const SIT_ROOT = [[0, [0, SIT_Y, -0.05]]];
const READ_ARMS = both({ LeftArm: [-55, 0, 0], LeftForeArm: [-22, 0, -40], LeftHand: [10, 0, 0] });
clip('read', 'đọc sách (đứng)', 'work', 4, cycle(4, [merge(STAND, READ_ARMS, { Head: [18, 0, 0] }), merge(STAND, READ_ARMS, { Head: [20, 4, 0] })]), { loop: true, prop: { name: 'book' }, face: 'focus' });
clip('sit_read', 'ngồi đọc sách', 'work', 4, cycle(4, [sitting(merge(READ_ARMS, { Head: [18, 0, 0] })), sitting(merge(READ_ARMS, { Head: [20, 4, 0] }))]), { loop: true, root: SIT_ROOT, prop: { name: 'book' }, face: 'focus' });
clip('turn_page', 'lật trang', 'work', 1.0, [[0, arm('R', [-20, 0, -4], [-66, 0, 16])], [0.4, arm('R', [-26, -20, 10], [-70, 0, 30])], [0.7, arm('R', [-26, 20, -14], [-70, 0, 0])], [1.0, arm('R', [-20, 0, -4], [-66, 0, 16])]],
  { mask: ['RightArm', 'RightForeArm', 'RightHand'], then: 'back', layerable: true });
const WRITE = merge(arm('L', [-14, 0, -2], [-58, 0, -30]), { Spine: [14, 0, 0], Head: [22, 0, 0] });
clip('write', 'viết (đứng, sổ trên tay)', 'work', 1.2, cycle(1.2, [merge(STAND, WRITE, arm('R', [-26, 0, -6], [-70, 0, 10])), merge(STAND, WRITE, arm('R', [-28, 0, -2], [-74, 0, 16]))]), { loop: true, prop: { name: 'diary_pen' }, face: 'focus' });
// (stage-fix3: seated at the desk she bent so low the cameras saw only her cap: the back straighter, the head 12° down,
// the eyes do the rest)
const SIT_WRITE = merge(WRITE, { Spine: [6, 0, 0], Head: [12, 0, 0] });
clip('sit_write', 'ngồi viết', 'work', 1.2, cycle(1.2, [sitting(merge(SIT_WRITE, arm('R', [-34, 0, -6], [-50, 0, 10]))), sitting(merge(SIT_WRITE, arm('R', [-36, 0, -2], [-54, 0, 18])))]), { loop: true, root: SIT_ROOT, prop: { name: 'diary_pen' }, face: 'focus', reach: [{ hand: 'Right', target: 'paper', near: 0.9 }, { hand: 'Left', target: 'deskLeft', near: 0.9 }] });
clip('sew', 'may', 'work', 1.6, cycle(1.6, [
  sitting(merge(arm('L', [-18, 0, 2], [-64, 0, -20]), arm('R', [-20, 0, -4], [-64, 0, 20]), { Head: [20, 0, 0] })),
  sitting(merge(arm('L', [-18, 0, 2], [-64, 0, -20]), arm('R', [-40, 0, -40], [-80, 0, 0]), { Head: [16, -10, 0] }))]), { loop: true, root: SIT_ROOT, prop: { name: 'needle' }, face: 'focus' });
clip('knit', 'đan len', 'work', 0.8, cycle(0.8, [
  sitting(merge(arm('L', [-20, 0, 0], [-66, 0, -20]), arm('R', [-22, 0, -2], [-62, 0, 24]), { Head: [18, 0, 0] })),
  sitting(merge(arm('L', [-22, 0, -2], [-62, 0, -24]), arm('R', [-20, 0, 0], [-66, 0, 20]), { Head: [18, 0, 0] }))]), { loop: true, root: SIT_ROOT, prop: { name: 'knitting' }, face: 'focus', reach: [{ hand: 'Left', target: 'sewLeft', near: 0.9 }, { hand: 'Right', target: 'sewRight', near: 0.9 }] });
const CUP = arm('R', [-45, 0, 12], [-50, 0, 20]);
const SIP = (h) => [[0, CUP], [0.8, arm('R', [-112, 0, 30], [-12, 0, 0])], [1.6, merge(arm('R', [-118, 0, 30], [-8, 0, 0]), { Head: [-8, 0, 0] })], [2.4, CUP], [h, CUP]];
clip('drink_tea', 'uống trà (đứng)', 'work', 3.4, SIP(3.4).map(([t, p]) => [t, merge(STAND, arm('L', [-45, 0, -12], [-50, 0, -20]), p)]), { loop: true, prop: { name: 'teacup' } });
clip('sit_tea', 'ngồi uống trà', 'work', 3.4, SIP(3.4).map(([t, p]) => [t, sitting(merge(arm('L', [-45, 0, -12], [-50, 0, -20]), p))]), { loop: true, root: SIT_ROOT, prop: { name: 'teacup' } });
clip('sit_rock', 'ngồi ghế bập bênh', 'base', 3.2, cycle(3.2, [sitting({ Hips: [-5, 0, 0] }), sitting({ Hips: [5, 0, 0] })]), { loop: true, root: cycle(3.2, [[0, SIT_Y, -0.08], [0, SIT_Y, 0.02]]) });

// --- the yard's rides (the swing, the seesaw, the wooden horses of the Zoo yard) and the telescope: on a seat as sit_chair (the hips
// 0.24 m under the seat), the hands on the ropes / the bar / the pole
const ROPES = both({ LeftArm: [-142, 0, 8], LeftForeArm: [-14, 0, 0] });
// (bugs 20/12 evening: the game's swing posture: legs out in front, the body leaning back a little, the hands up on the ropes
// (the app's IK puts them on the ropes); the legs pump gently once a swing (2π / 2.2 rad/s, the game's SWING_RATE), never folded
// under the seat (owner: "chân kẹt trong khung"))
clip('sit_swing', 'ngồi xích đu, tay nắm dây', 'base', 2.856, cycle(2.856, [
  sitting(merge(ROPES, leg('L', [-74, 0, 4], [8, 0, 0]), leg('R', [-74, 0, -4], [8, 0, 0]), { Spine: [-10, 0, 0], Head: [-4, 0, 0] })),
  sitting(merge(ROPES, leg('L', [-86, 0, 4], [30, 0, 0]), leg('R', [-86, 0, -4], [30, 0, 0]), { Spine: [-4, 0, 0], Head: [0, 0, 0] }))]), { loop: true, root: SIT_ROOT, face: 'happy' });
const BAR = both({ LeftArm: [-62, 0, 12], LeftForeArm: [-34, 0, 0] });
clip('sit_seesaw', 'ngồi bập bênh, tay nắm tay vịn', 'base', 2.4, cycle(2.4, [
  sitting(merge(BAR, leg('L', [-84, 0, 4], [70, 0, 0]), leg('R', [-96, 0, -4], [40, 0, 0]), { Head: [-2, 0, 0] })),
  sitting(merge(BAR, leg('L', [-96, 0, 4], [40, 0, 0]), leg('R', [-84, 0, -4], [70, 0, 0]), { Head: [2, 0, 0] }))]), { loop: true, root: SIT_ROOT, face: 'happy' });
const HORSE_ARMS = both({ LeftArm: [-52, 0, 8], LeftForeArm: [-40, 0, 0] });
clip('ride_horse', 'cưỡi ngựa gỗ vòng quay', 'base', 2.0, cycle(2.0, [
  sitting(merge(HORSE_ARMS, leg('L', [-70, 0, 26], [60, 0, 0]), leg('R', [-70, 0, -26], [60, 0, 0]), { Spine: [-3, 0, 0] })),
  sitting(merge(HORSE_ARMS, leg('L', [-76, 0, 28], [66, 0, 0]), leg('R', [-76, 0, -28], [66, 0, 0]), { Spine: [2, 0, 0] }))]), { loop: true, root: SIT_ROOT, face: 'happy' });
// (owner 20/12 "nana có thể cưỡi chó chạy vòng vòng") on the big dog's back: legs down both flanks, bent forward, both hands on
// the back of its neck (the app's IK holds them there), a sway with its gallop
const DOG_ARMS = both({ LeftArm: [-58, 0, 10], LeftForeArm: [-36, 0, 0] });
clip('ride_dog', 'cưỡi chó chạy vòng vòng', 'base', 1.2, cycle(1.2, [
  sitting(merge(DOG_ARMS, leg('L', [-58, 0, 30], [64, 0, 0]), leg('R', [-58, 0, -30], [64, 0, 0]), { Spine: [7, 0, 0], Head: [-10, 0, 0] })),
  sitting(merge(DOG_ARMS, leg('L', [-64, 0, 32], [72, 0, 0]), leg('R', [-64, 0, -32], [72, 0, 0]), { Spine: [10, 0, 0], Head: [-12, 0, 0] }))]), { loop: true, root: SIT_ROOT, face: 'laugh' });
// hands on her hips, scolding the dog (a lean at it, a shake of the head, a nod)
const AKIMBO = both({ LeftArm: [14, 30, 50], LeftForeArm: [-100, 0, 0], LeftHand: [0, 0, 20] });
clip('scold_hips', 'chống nạnh mắng yêu', 'expr', 2.4, cycle(2.4, [
  merge(AKIMBO, { Spine: [8, 0, 0], Head: [6, 14, 0] }), merge(AKIMBO, { Spine: [10, 0, 0], Head: [8, -14, 0] }),
  merge(AKIMBO, { Spine: [8, 0, 0], Head: [4, 10, 0] }), merge(AKIMBO, { Spine: [4, 0, 0], Head: [12, 0, 0] })]), { loop: true, face: 'angry' });
// running over to two squabbling pets, both hands up and waving: "hey hey, stop it!"
clip('stop_fight', 'can chó mèo (vẫy hai tay)', 'expr', 0.8, cycle(0.8, [
  merge(both({ LeftArm: [-118, 0, 22], LeftForeArm: [-18, 0, 0] }), { Spine: [6, 0, 0], Head: [-4, 0, 0] }),
  merge(both({ LeftArm: [-130, 0, 40], LeftForeArm: [-8, 0, 0] }), { Spine: [8, 0, 0], Head: [-2, 0, 0] })]), { loop: true, face: 'surprised' });
const SCOPE = both({ LeftArm: [-112, 0, -10], LeftForeArm: [-92, 0, 0] });
clip('look_scope', 'nhìn kính thiên văn', 'work', 5, cycle(5, [merge(STAND, SCOPE, { Head: [4, 0, 0], Spine: [8, 0, 0] }), merge(STAND, SCOPE, { Head: [2, 6, 0], Spine: [8, 4, 0] }), merge(STAND, SCOPE, { Head: [4, -4, 0], Spine: [8, -3, 0] })]), { loop: true, face: 'focus' });

// --- body expressions (§2.3 "Biểu cảm thân")
clip('wave', 'vẫy tay', 'expr', 2.1, [[0, STAND],
  [0.6, merge(STAND, arm('R', [-30, 0, -130], [-10, 0, 40]))], [0.9, merge(STAND, arm('R', [-30, 0, -130], [-10, 0, 10]))],
  [1.2, merge(STAND, arm('R', [-30, 0, -130], [-10, 0, 44]))], [1.5, merge(STAND, arm('R', [-30, 0, -130], [-10, 0, 10]))], [2.1, STAND]],
{ face: 'smile', then: 'back', layerable: true, maskWhenLayered: ['RightShoulder', 'RightArm', 'RightForeArm', 'RightHand'] });
const CLAP_OPEN = both({ LeftArm: [-50, 0, 10], LeftForeArm: [-60, 0, -20] });
const CLAP_SHUT = both({ LeftArm: [-50, 0, -6], LeftForeArm: [-60, 0, -40] });
clip('clap', 'vỗ tay', 'expr', 2.0, [[0, STAND], ...[0.3, 0.55, 0.8, 1.05, 1.3, 1.55].map((t, i) => [t, merge(STAND, i % 2 ? CLAP_SHUT : CLAP_OPEN)]), [2.0, STAND]], { face: 'happy', then: 'back' });
clip('laugh', 'cười', 'expr', 2.0, [[0, STAND], [0.3, merge(STAND, both({ LeftArm: [-20, 0, -10], LeftForeArm: [-60, 0, -30] }), { Spine: [-8, 0, 0], Head: [-12, 0, 0] })],
  [0.6, merge(STAND, both({ LeftArm: [-24, 0, -10], LeftForeArm: [-66, 0, -30] }), { Spine: [8, 0, 0], Head: [4, 0, 0] })], [0.9, merge(STAND, both({ LeftArm: [-20, 0, -10], LeftForeArm: [-60, 0, -30] }), { Spine: [-6, 0, 0], Head: [-10, 0, 0] })],
  [1.3, merge(STAND, both({ LeftArm: [-24, 0, -10], LeftForeArm: [-66, 0, -30] }), { Spine: [6, 0, 0] })], [2.0, STAND]], { face: 'laugh', then: 'back' });
clip('think', 'nghĩ (tay chống cằm)', 'expr', 3.6, cycle(3.6, [
  merge(STAND, arm('R', [-100, 0, 40], [-20, 0, 0]), arm('L', [-46, 0, -30], [-60, 0, -20]), { Head: [-6, 0, 8], Hips: [0, 0, 3] }),
  merge(STAND, arm('R', [-102, 0, 40], [-22, 0, 0]), arm('L', [-46, 0, -30], [-60, 0, -20]), { Head: [-10, 8, 10], Hips: [0, 0, 3] })]), { loop: true, face: 'think' });
clip('stretch', 'vươn vai', 'expr', 3.0, [[0, STAND], [1.0, merge(STAND, both({ LeftArm: [-170, 0, -6], LeftForeArm: [-4, 0, 0] }), { Spine: [-8, 0, 0], Head: [-14, 0, 0] }, both({ LeftFoot: [26, 0, 0] }))],
  [1.9, merge(STAND, both({ LeftArm: [-176, 0, 6], LeftForeArm: [0, 0, 0] }), { Spine: [-10, 0, 6], Head: [-16, 0, 0] }, both({ LeftFoot: [28, 0, 0] }))], [3.0, STAND]],
{ root: [[0, [0, 0, 0]], [1.0, [0, 0.07, 0]], [1.9, [0, 0.08, 0]], [3.0, [0, 0, 0]]], face: 'happy', then: 'back' });
clip('yawn', 'ngáp', 'expr', 2.6, [[0, STAND], [0.8, merge(STAND, arm('R', [-112, 0, 30], [-10, 0, 0]), arm('L', [-10, 0, 30], [-10, 0, 0]), { Head: [-14, 0, 0], Spine2: [-6, 0, 0] })],
  [1.8, merge(STAND, arm('R', [-116, 0, 30], [-8, 0, 0]), arm('L', [-10, 0, 34], [-10, 0, 0]), { Head: [-16, 0, 4], Spine2: [-6, 0, 0] })], [2.6, STAND]], { face: 'sleepy', then: 'back' });
clip('look_around', 'nhìn quanh', 'expr', 4, [[0, STAND], [1, merge(STAND, { Head: [0, 46, 0], Spine2: [0, 14, 0] })], [2.2, merge(STAND, { Head: [-6, -46, 0], Spine2: [0, -14, 0] })], [3.2, merge(STAND, { Head: [-10, 0, 0] })], [4, STAND]], { then: 'back' });
// (bugs 20/12 evening: the old keys crossed one arm high-out and the other low: half way, both arms stood straight out at the
// shoulders for a third of every beat, a T-pose in a still frame (owner 12:28). Now the arms swing up in FRONT with the elbows
// bent, the high hand by the head, the low one at the hip: never both out level)
clip('dance', 'múa 1 (bước sang hai bên)', 'expr', 1.0, cycle(1.0, [
  merge(arm('L', [-118, 0, 34], [-46, 0, 20]), arm('R', [-18, 0, -16], [-74, 0, 0]), leg('L', [-24, 0, 10], [30, 0, 0]), { Hips: [0, 0, -6], Head: [0, 0, -8] }),
  merge(arm('R', [-118, 0, -34], [-46, 0, -20]), arm('L', [-18, 0, 16], [-74, 0, 0]), leg('R', [-24, 0, -10], [30, 0, 0]), { Hips: [0, 0, 6], Head: [0, 0, 8] }),
]), { loop: true, root: cycle(1.0, [[0.12, 0.04, 0], [-0.12, 0.04, 0]]), face: 'happy' });
clip('dance_2', 'múa 2 (tay vòng, nhún)', 'expr', 1.6, cycle(1.6, [
  merge(both({ LeftArm: [-90, 0, 40], LeftForeArm: [-40, 0, 0] }), { Spine: [0, 14, 0] }, both({ LeftUpLeg: [-10, 0, 0], LeftLeg: [20, 0, 0] })),
  merge(both({ LeftArm: [-150, 0, 20], LeftForeArm: [-20, 0, 0] }), { Spine: [-4, 0, 0] }),
  merge(both({ LeftArm: [-90, 0, 40], LeftForeArm: [-40, 0, 0] }), { Spine: [0, -14, 0] }, both({ LeftUpLeg: [-10, 0, 0], LeftLeg: [20, 0, 0] })),
  merge(both({ LeftArm: [-40, 0, 60], LeftForeArm: [-60, 0, 0] }), { Spine: [-4, 0, 0] }),
]), { loop: true, root: cycle(1.6, [[0, -0.06, 0], [0, 0.04, 0], [0, -0.06, 0], [0, 0.04, 0]]), face: 'laugh' });
// (the spin's arms: rounded in front, elbows bent, not straight out at the shoulders: that read as a T-pose)
const SPIN_ARMS = both({ LeftArm: [-44, 0, 40], LeftForeArm: [-64, 0, -26] });
clip('dance_spin', 'xoay một vòng', 'expr', 1.6, [[0, merge(STAND, REST_ARMS)], [0.4, merge({ Hips: [0, 90, 0] }, SPIN_ARMS)], [1.06, merge({ Hips: [0, 240, 0] }, SPIN_ARMS)], [1.6, merge({ Hips: [0, 359, 0] }, REST_ARMS)]],
  { face: 'laugh', then: 'back', root: [[0, [0, 0, 0]], [0.8, [0, 0.06, 0]], [1.6, [0, 0, 0]]] });
// (the arms go up and down by the front, elbows bent: rising out sideways they stood level at the shoulders, a T, every cheer)
const CHEER_UP = both({ LeftArm: [-96, 0, 26], LeftForeArm: [-46, 0, 0] });
clip('cheer', 'reo vui (nhảy, hai tay giơ)', 'expr', 1.4, [[0, STAND], [0.2, merge(STAND, CHEER_UP)], [0.4, merge(both({ LeftArm: [-158, 0, 30], LeftForeArm: [-10, 0, 0] }), both({ LeftUpLeg: [-20, 0, 0], LeftLeg: [40, 0, 0] }))],
  [0.7, merge(both({ LeftArm: [-166, 0, 34], LeftForeArm: [-6, 0, 0] }))], [1.0, merge(both({ LeftArm: [-158, 0, 30], LeftForeArm: [-10, 0, 0] }))], [1.2, merge(STAND, CHEER_UP)], [1.4, STAND]],
{ root: [[0, [0, 0, 0]], [0.4, [0, -0.1, 0]], [0.7, [0, 0.22, 0]], [1.0, [0, 0, 0]]], face: 'laugh', then: 'back' });
const CROSS = both({ LeftArm: [-30, 0, -6], LeftForeArm: [-92, 0, -50] });
clip('sulk', 'phụng phịu (khoanh tay)', 'expr', 2.4, cycle(2.4, [merge(CROSS, { Head: [10, 26, 0], Spine: [0, 8, 0] }), merge(CROSS, { Head: [12, 30, 4], Spine: [0, 10, 0] })]), { loop: true, face: 'angry' });
clip('shock', 'giật mình', 'expr', 1.3, [[0, STAND], [0.15, merge(both({ LeftArm: [-54, 0, 30], LeftForeArm: [-100, 0, 0] }), { Spine: [-12, 0, 0], Head: [-10, 0, 0] })],
  [0.8, merge(both({ LeftArm: [-50, 0, 26], LeftForeArm: [-96, 0, 0] }), { Spine: [-8, 0, 0] })], [1.3, STAND]],
{ root: [[0, [0, 0, 0]], [0.15, [0, 0.1, -0.12]], [0.4, [0, 0, -0.14]], [1.3, [0, 0, 0]]], face: 'surprised', then: 'back' });
clip('cover_face', 'che mặt (ngượng)', 'expr', 2.2, [[0, STAND], [0.6, merge(both({ LeftArm: [-126, 0, -14], LeftForeArm: [-4, 0, -16] }), { Head: [14, 0, 0], Spine: [8, 0, 0] })],
  [1.6, merge(both({ LeftArm: [-128, 0, -14], LeftForeArm: [-2, 0, -16] }), { Head: [16, 6, 0], Spine: [10, 0, 0] })], [2.2, STAND]], { face: 'shy', then: 'back' });
clip('bow', 'cúi chào', 'expr', 1.8, [[0, STAND], [0.7, merge(both({ LeftArm: [-20, 0, -14], LeftForeArm: [-30, 0, -20] }), { Spine: [30, 0, 0], Spine1: [10, 0, 0], Head: [10, 0, 0] })], [1.2, merge(both({ LeftArm: [-20, 0, -14] }), { Spine: [30, 0, 0], Spine1: [10, 0, 0] })], [1.8, STAND]], { face: 'smile', then: 'back' });
clip('balloon', 'thả bóng bay', 'expr', 3.0, [[0, STAND], [0.8, merge(STAND, arm('R', [-150, 0, -8], [-10, 0, 0]), { Head: [-20, 0, 0] })], [2.2, merge(STAND, arm('R', [-160, 0, -8], [-4, 0, 0]), { Head: [-30, 0, 0] })], [3.0, STAND]],
  { prop: { name: 'balloon' }, face: 'happy', then: 'back', dropsProp: 2.3 });
clip('point', 'chỉ tay', 'expr', 2.0, [[0, STAND], [0.5, merge(STAND, arm('R', [-120, 0, -6], [-6, 0, 0]), { Head: [-14, 0, 0] })], [1.5, merge(STAND, arm('R', [-122, 0, -6], [-6, 0, 0]), { Head: [-14, 0, 0] })], [2.0, STAND]], { then: 'back', layerable: true });
clip('wish', 'chắp tay ước', 'expr', 3.0, [[0, STAND], [0.8, merge(both({ LeftArm: [-50, 0, -20], LeftForeArm: [-50, 0, -40] }), { Head: [12, 0, 0] })], [2.2, merge(both({ LeftArm: [-52, 0, -20], LeftForeArm: [-52, 0, -40] }), { Head: [14, 0, 0] })], [3.0, STAND]], { face: 'sleepy', then: 'back' });
clip('hold_front', 'cầm đồ trước ngực (lớp tay)', 'layer', 2, cycle(2, [HOLD, merge(HOLD, both({ LeftForeArm: [-54, 0, -20] }))]), { loop: true, mask: ['LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand'], layerable: true });
// stage-motion2: carrying while she walks (the arms still, the walk's swing gone): a tray level in both hands
clip('carry_front', 'bê khay khi đi (lớp tay)', 'layer', 2, cycle(2, [both({ LeftArm: [-36, 0, -10], LeftForeArm: [-70, 0, -14], LeftHand: [-10, 0, 0] }), both({ LeftArm: [-37, 0, -10], LeftForeArm: [-69, 0, -14], LeftHand: [-10, 0, 0] })]),
  { loop: true, mask: ['LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand'], layerable: true });
const ARMS = ['LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand'];
// a bucket: the hand that holds it hangs still a little out from her side, the other arm held out for balance (no swing)
clip('carry_bucket', 'xách xô khi đi, tay phải (lớp tay)', 'layer', 2, cycle(2, [merge(arm('R', [-4, 0, -16], [-8, 0, 0]), arm('L', [4, 0, 26], [-16, 0, 0])), merge(arm('R', [-4, 0, -17], [-9, 0, 0]), arm('L', [4, 0, 27], [-17, 0, 0]))]), { loop: true, mask: ARMS, layerable: true });
// (bugs 20/12 evening: "vác cần ra cầu tàu" she walked empty-handed) the fishing rod on her right shoulder: the hand at her
// chest, the elbow bent, the rod back over the shoulder ~30° up; the left arm swings a little as she walks
clip('carry_rod', 'vác cần câu trên vai (lớp tay)', 'layer', 2, cycle(2, [merge(arm('R', [-40, 0, -8], [-112, 0, 0]), arm('L', [8, 0, 14], [-12, 0, 0])), merge(arm('R', [-41, 0, -8], [-111, 0, 0]), arm('L', [-8, 0, 14], [-16, 0, 0]))]), { loop: true, mask: ARMS, layerable: true });
clip('carry_bucket_left', 'xách xô khi đi, tay trái (lớp tay)', 'layer', 2, cycle(2, [merge(arm('L', [-4, 0, 16], [-8, 0, 0]), arm('R', [4, 0, -26], [-16, 0, 0])), merge(arm('L', [-4, 0, 17], [-9, 0, 0]), arm('R', [4, 0, -27], [-17, 0, 0]))]), { loop: true, mask: ARMS, layerable: true });
clip('hold_low', 'xách đồ bên hông (lớp tay)', 'layer', 2, cycle(2, [arm('R', [-6, 0, -12], [-10, 0, 0]), arm('R', [-6, 0, -13], [-12, 0, 0])]), { loop: true, mask: ['RightShoulder', 'RightArm', 'RightForeArm', 'RightHand'], layerable: true });
// --- more from NANA-SCRIPT §6.1 (#11–#20): wash face, taste, fold, brush hair, run for cover, fishing
clip('wash_face', 'rửa mặt ở chậu', 'chore', 1.6, cycle(1.6, [
  merge(STAND, lean(30), both({ LeftArm: [-60, 0, -14], LeftForeArm: [-20, 0, -10] }), { Head: [20, 0, 0] }),
  merge(STAND, lean(20), both({ LeftArm: [-124, 0, -14], LeftForeArm: [-6, 0, -16] }), { Head: [10, 0, 0] }),
]), { loop: true, face: 'sleepy' });
clip('taste', 'nếm (muỗng lên miệng)', 'chore', 2.4, [[0, merge(STAND, arm('R', [-45, 0, 12], [-50, 0, 20]))], [0.7, merge(STAND, arm('R', [-114, 0, 30], [-10, 0, 0]), { Head: [-4, 0, 0] })],
  [1.3, merge(STAND, arm('R', [-110, 0, 30], [-10, 0, 0]), { Head: [-8, 0, 0] })], [2.4, merge(STAND, arm('R', [-45, 0, 12], [-50, 0, 20]))]], { prop: { name: 'spoon' }, face: 'happy', then: 'back' });
clip('fold', 'gấp đồ', 'chore', 1.8, cycle(1.8, [
  merge(STAND, lean(16), both({ LeftArm: [-50, 0, 20], LeftForeArm: [-20, 0, 0] }), { Head: [16, 0, 0] }),
  merge(STAND, lean(16), both({ LeftArm: [-50, 0, -20], LeftForeArm: [-50, 0, -40] }), { Head: [16, 0, 0] }),
]), { loop: true, prop: { name: 'cloth' } });
clip('brush_hair', 'chải tóc', 'chore', 1.4, cycle(1.4, [
  merge(STAND, arm('R', [-156, 0, 16], [-50, 0, 0]), { Head: [6, 0, -8] }),
  merge(STAND, arm('R', [-140, 0, 20], [-60, 0, 0]), { Head: [8, 0, -10] }),
]), { loop: true, prop: { name: 'comb' }, face: 'smile' });
clip('run_cover', 'chạy lúp xúp (che đầu, trú mưa)', 'base', 0.5, cycle(0.5, [
  merge(both({ LeftArm: [-126, 0, -14], LeftForeArm: [-30, 0, -16] }), leg('L', [-40, 0, 0], [30, 0, 0]), leg('R', [20, 0, 0], [40, 0, 0]), { Spine: [14, 0, 0] }),
  merge(both({ LeftArm: [-126, 0, -14], LeftForeArm: [-30, 0, -16] }), leg('R', [-40, 0, 0], [30, 0, 0]), leg('L', [20, 0, 0], [40, 0, 0]), { Spine: [14, 0, 0] }),
]), { loop: true, speed: 1.8, root: cycle(0.5, [[0, 0.03, 0], [0, -0.02, 0]]), face: 'surprised' });
clip('fish', 'ngồi câu cá', 'work', 4, cycle(4, [
  sitting(merge(both({ LeftArm: [-36, 0, -20], LeftForeArm: [-74, 0, -30] }), { Head: [8, 0, 0] })),
  sitting(merge(both({ LeftArm: [-40, 0, -20], LeftForeArm: [-76, 0, -30] }), { Head: [10, 4, 0] })),
]), { loop: true, root: SIT_ROOT, prop: { name: 'rod' }, face: 'focus' });
// (fishing-rod-pose) the rod per step: baiting = the rod laid low out over the water, head down on the hook; reeling = a pull, the tip
// up at 45 degrees; none points up the camera's line (the rod follows the forearm: arm + forearm bend = its angle above the floor)
clip('fish_bait', 'mắc mồi (cần nằm thấp, chĩa ra nước)', 'work', 3, cycle(3, [
  sitting(merge(both({ LeftArm: [-22, 0, -14], LeftForeArm: [-54, 0, -26] }), { Head: [24, 0, 0] })),
  sitting(merge(both({ LeftArm: [-24, 0, -14], LeftForeArm: [-58, 0, -30] }), { Head: [28, 6, 0] })),
]), { loop: true, root: SIT_ROOT, prop: { name: 'rod' }, face: 'focus' });
clip('fish_reel', 'kéo cần (đầu cần chếch lên ngoài nước)', 'work', 1.2, cycle(1.2, [
  sitting(merge(both({ LeftArm: [-48, 0, -16], LeftForeArm: [-62, 0, -26] }), { Spine: [-6, 0, 0], Head: [4, 0, 0] })),
  sitting(merge(both({ LeftArm: [-40, 0, -16], LeftForeArm: [-70, 0, -26] }), { Spine: [4, 0, 0], Head: [8, 0, 0] })),
]), { loop: true, root: SIT_ROOT, prop: { name: 'rod' }, face: 'focus' });
clip('fish_cast', 'quăng cần câu', 'work', 1.6, [[0, sitting(both({ LeftArm: [-36, 0, -20], LeftForeArm: [-74, 0, -30] }))],
  [0.6, sitting(merge(both({ LeftArm: [-104, 0, -20], LeftForeArm: [-26, 0, -20] }), { Spine: [-8, 0, 0] }))],
  [1.0, sitting(merge(both({ LeftArm: [-70, 0, -20], LeftForeArm: [-10, 0, -20] }), { Spine: [8, 0, 0] }))], [1.6, sitting(both({ LeftArm: [-36, 0, -20], LeftForeArm: [-74, 0, -30] }))]],
{ root: SIT_ROOT, prop: { name: 'rod' }, then: 'hold', next: 'fish' });
// --- stage-polish: the brain's new jobs (BRAIN-CONTENT: snow, P3 lúa thành bánh, P4 khăn len, P5 mật ong)
// knitting: a look at the work now and then (the needles held up, head tilted), seated
clip('knit_check', 'giơ khăn lên ngắm', 'work', 2.4, [[0, sitting(merge(arm('L', [-20, 0, 0], [-66, 0, -20]), arm('R', [-22, 0, -2], [-62, 0, 24]), { Head: [18, 0, 0] }))],
  [0.8, sitting(merge(both({ LeftArm: [-70, 0, -10], LeftForeArm: [-40, 0, -24] }), { Head: [-4, 0, 8], Spine: [-4, 0, 0] }))],
  [1.6, sitting(merge(both({ LeftArm: [-72, 0, -10], LeftForeArm: [-38, 0, -24] }), { Head: [-2, 0, -8], Spine: [-4, 0, 0] }))],
  [2.4, sitting(merge(arm('L', [-20, 0, 0], [-66, 0, -20]), arm('R', [-22, 0, -2], [-62, 0, 24]), { Head: [18, 0, 0] }))]],
{ root: SIT_ROOT, prop: { name: 'knitting' }, face: 'smile', then: 'back' });
// shovelling snow: push the blade in low, lift, turn and toss to her right (the shovel in the right hand, the left on
// the shaft)
const SHOVEL_KNEES = merge(leg('L', [-30, 0, 4], [40, 0, 0]), leg('R', [-12, 0, -4], [26, 0, 0]));
clip('shovel_snow', 'xúc tuyết (xẻng)', 'chore', 2.0, cycle(2.0, [
  merge(SHOVEL_KNEES, lean(26), arm('R', [-26, 0, -8], [-14, 0, 0]), arm('L', [-56, 0, -26], [-34, 0, 0]), { Head: [10, 0, 0] }),
  merge(SHOVEL_KNEES, lean(32), arm('R', [-38, 0, -8], [-8, 0, 0]), arm('L', [-62, 0, -24], [-26, 0, 0]), { Head: [12, 0, 0] }),
  merge(leg('L', [-14, 0, 4], [16, 0, 0]), lean(8), arm('R', [-64, 0, -12], [-40, 0, 0]), arm('L', [-80, 0, -28], [-46, 0, 0]), { Spine: [6, -14, 0], Head: [2, -10, 0] }),
  merge(lean(4), arm('R', [-58, 0, -46], [-26, 0, 0]), arm('L', [-74, 0, -44], [-40, 0, 0]), { Spine: [4, -34, 0], Head: [0, -20, 0] }),
]), { loop: true, prop: { name: 'shovel' }, root: cycle(2.0, [[0, -0.12, 0.06], [0, -0.16, 0.1], [0, -0.04, 0], [0, 0, -0.02]]),
  reach: [{ hand: 'Left', target: 'shovel.shaft' }] });
// rolling a snowball: bent low, both hands on the ball, pushing it ahead a little and drawing back
clip('roll_snow', 'lăn cầu tuyết', 'chore', 1.8, cycle(1.8, [
  merge(leg('L', [-40, 0, 6], [50, 0, 0]), leg('R', [-10, 0, -6], [40, 0, 0]), lean(46), both({ LeftArm: [-58, 0, -10], LeftForeArm: [-20, 0, -10] }), { Head: [-14, 0, 0] }),
  merge(leg('L', [-24, 0, 6], [30, 0, 0]), leg('R', [-30, 0, -6], [56, 0, 0]), lean(52), both({ LeftArm: [-74, 0, -10], LeftForeArm: [-6, 0, -10] }), { Head: [-16, 0, 0] }),
]), { loop: true, prop: { name: 'snowball' }, root: cycle(1.8, [[0, -0.26, -0.04], [0, -0.3, 0.1]]), face: 'happy' });
// pouring honey: a pot tipped in the right hand over a jar held in the left (the honey runs slowly: a long hold)
clip('pour_honey', 'rót mật ong', 'chore', 3.6, cycle(3.6, [
  merge(STAND, lean(10), arm('R', [-46, 0, -2], [-62, 0, 0], [0, 0, 8]), arm('L', [-30, 0, 4], [-74, 0, -22]), { Head: [16, 0, 0] }),
  merge(STAND, lean(12), arm('R', [-50, 0, 2], [-64, 0, 0], [0, 0, 62]), arm('L', [-32, 0, 4], [-76, 0, -24]), { Head: [20, 0, 0] }),
  merge(STAND, lean(12), arm('R', [-50, 0, 2], [-64, 0, 0], [0, 0, 66]), arm('L', [-32, 0, 6], [-76, 0, -24]), { Head: [20, 4, 0] }),
]), { loop: true, prop: { name: 'honey_pot' }, face: 'focus' });
// kneading dough on the counter: push with the heels of the hands, fold back, a quarter turn
clip('knead_dough', 'nhào bột (đẩy, gấp, xoay)', 'chore', 2.4, cycle(2.4, [
  merge(STAND, lean(30), both({ LeftArm: [-52, 0, 0], LeftForeArm: [-14, 0, -8], LeftHand: [30, 0, 0] }), { Head: [12, 0, 0] }),
  merge(STAND, lean(20), both({ LeftArm: [-34, 0, 2], LeftForeArm: [-46, 0, -10] }), { Head: [14, 0, 0] }),
  merge(STAND, lean(22), arm('R', [-60, 0, 10], [-60, 0, 10], [40, 0, 0]), arm('L', [-34, 0, 2], [-46, 0, -10]), { Head: [14, 0, 0] }),
  merge(STAND, lean(24), both({ LeftArm: [-40, 0, 2], LeftForeArm: [-40, 0, -10] }), { Spine: [0, 10, 0], Head: [14, -6, 0] }),
]), { loop: true, root: cycle(2.4, [[0, -0.04, 0.05], [0, 0, 0], [0, -0.01, 0.02], [0, 0, 0]]), face: 'focus' });
// reaping with a sickle: bent low, the left hand gathers a handful of stalks, the right cuts from out to in
const REAP_LEGS = merge(leg('L', [-56, 0, 10], [74, 0, 0]), leg('R', [-40, 0, -10], [66, 0, 0]));
clip('reap', 'gặt lúa (liềm)', 'chore', 1.6, cycle(1.6, [
  merge(REAP_LEGS, lean(44), arm('L', [-62, 0, 14], [-16, 0, 0]), arm('R', [-46, 0, -44], [-30, 0, 0], [0, 0, -20]), { Head: [-10, 0, 0] }),
  merge(REAP_LEGS, lean(46), arm('L', [-58, 0, 10], [-24, 0, 0]), arm('R', [-56, 0, 14], [-26, 0, 0], [0, 0, 30]), { Spine: [0, 8, 0], Head: [-10, 6, 0] }),
  merge(REAP_LEGS, lean(40), arm('L', [-40, 0, 6], [-52, 0, -10]), arm('R', [-40, 0, -20], [-40, 0, 0]), { Head: [-6, 0, 0] }),
]), { loop: true, prop: { name: 'sickle' }, root: [[0, [0, -0.34, -0.14]]], face: 'focus' });
// tying a sheaf: the bundle held against her front, the hands twist the straw band round it, a pat at the end
clip('bundle_wheat', 'bó lúa', 'chore', 2.0, cycle(2.0, [
  merge(STAND, lean(18), arm('R', [-50, 0, -14], [-50, 0, -20]), arm('L', [-40, 0, 20], [-70, 0, -36]), { Head: [16, 0, 0] }),
  merge(STAND, lean(18), arm('R', [-38, 0, 10], [-74, 0, -40]), arm('L', [-52, 0, -10], [-48, 0, -16]), { Head: [16, 6, 0] }),
  merge(STAND, lean(20), arm('R', [-52, 0, -16], [-46, 0, -18]), arm('L', [-40, 0, 22], [-72, 0, -38]), { Head: [16, -6, 0] }),
  merge(STAND, lean(14), both({ LeftArm: [-48, 0, -6], LeftForeArm: [-56, 0, -30] }), { Head: [10, 0, 0] }),
]), { loop: true, prop: { name: 'sheaf' }, face: 'focus' });
// --- acts-kitchen: the kitchen and the house chores (NANA-SCRIPT §6.1 #3 #11 #12 #16 #17 #20). Hands go to the board,
// the basin, the pot by IK when she is at them (reach … near: metres), else the pose alone shows.
// chopping on the board: the knife up and down, the left hand holding the vegetable on the board
clip('chop_board', 'thái rau trên thớt', 'chore', 0.6, cycle(0.6, [
  merge(STAND, lean(8), arm('L', [-24, 0, -6], [-60, 0, -18]), arm('R', [-24, 0, -4], [-80, 0, 0], [-24, 0, 0]), { Head: [9, 0, 0] }),
  merge(STAND, lean(8), arm('L', [-24, 0, -6], [-60, 0, -18]), arm('R', [-30, 0, -4], [-56, 0, 0], [12, 0, 0]), { Head: [9, 0, 0] }),
]), { loop: true, prop: { name: 'knife' }, reach: [{ hand: 'Left', target: 'board', near: 0.9 }] });
// peeling: the vegetable in the left hand, the knife strokes toward her thumb, a turn of the vegetable now and then
clip('peel', 'gọt vỏ', 'chore', 1.6, cycle(1.6, [
  merge(STAND, lean(10), arm('L', [-40, 0, -8], [-66, 0, -26]), arm('R', [-36, 0, -2], [-74, 0, 18], [0, 0, -10]), { Head: [11, 0, 0] }),
  merge(STAND, lean(10), arm('L', [-40, 0, -8], [-66, 0, -26]), arm('R', [-40, 0, -8], [-66, 0, 30], [10, 0, 20]), { Head: [11, 0, 0] }),
  merge(STAND, lean(10), arm('L', [-42, 0, -8], [-64, 0, -30], [0, 30, 0]), arm('R', [-34, 0, -2], [-74, 0, 18]), { Head: [11, -4, 0] }),
]), { loop: true, prop: { name: 'knife' }, face: 'focus' });
// rinsing rice / washing greens in the basin: both hands in the water, swirling
clip('rinse', 'vo gạo, rửa rau ở chậu', 'chore', 1.4, cycle(1.4, [
  merge(STAND, lean(7), both({ LeftArm: [-42, 0, -6], LeftForeArm: [-34, 0, -12] }), { Head: [9, 0, 0] }),
  merge(STAND, lean(13), arm('L', [-46, 6, -2], [-28, 0, -16]), arm('R', [-38, -6, -10], [-40, 0, 10]), { Head: [9, 4, 0] }),
  merge(STAND, lean(7), arm('L', [-38, -6, -10], [-40, 0, -10]), arm('R', [-46, 6, -2], [-28, 0, 16]), { Head: [9, -4, 0] }),
]), { loop: true, reach: [{ hand: 'Right', target: 'water', circle: [0.06, 1.4], near: 0.9 }] });
// washing the dishes: a plate scrubbed in the basin (the right hand turns it, the left scrubs)
clip('wash_dishes', 'rửa bát', 'chore', 1.2, cycle(1.2, [
  merge(STAND, lean(11), arm('R', [-40, 0, -4], [-46, 0, 10], [0, 0, 20]), arm('L', [-42, 10, -4], [-40, 0, -24]), { Head: [9, 0, 0] }),
  merge(STAND, lean(11), arm('R', [-40, 0, -4], [-46, 0, 10], [0, 0, -10]), arm('L', [-36, -10, -14], [-50, 0, -10]), { Head: [9, 0, 0] }),
]), { loop: true, prop: { name: 'plate' }, reach: [{ hand: 'Right', target: 'water', near: 0.9 }] });
// a washed bowl turned upside down on the rack beside her (a one-shot now and then while she washes)
clip('stack_bowl', 'úp bát lên giá', 'chore', 1.6, [[0, merge(STAND, lean(11), arm('R', [-40, 0, -4], [-46, 0, 10]), { Head: [9, 0, 0] })],
  [0.6, merge(STAND, lean(10), arm('R', [-70, 0, -40], [-30, 0, 0], [0, 0, 170]), { Spine: [0, -18, 0], Head: [10, -20, 0] })],
  [1.0, merge(STAND, lean(7), arm('R', [-60, 0, -44], [-30, 0, 0], [0, 0, 180]), { Spine: [0, -20, 0], Head: [12, -22, 0] })],
  [1.6, merge(STAND, lean(11), arm('R', [-40, 0, -4], [-46, 0, 10]), { Head: [9, 0, 0] })]], { prop: { name: 'plate' }, then: 'back' });
// seasoning and tasting: a pinch over the pot, a stir, the spoon up to her mouth, a nod
clip('season_taste', 'nêm, nếm (thìa lên miệng)', 'chore', 3.2, [
  [0, merge(STAND, lean(8), arm('R', [-50, 0, -4], [-40, 0, 0]), arm('L', [-60, 0, -10], [-50, 0, -10], [20, 0, 0]))],
  [0.6, merge(STAND, lean(8), arm('R', [-50, 0, -4], [-40, 0, 0]), arm('L', [-64, 0, -10], [-44, 0, -10], [-10, 0, 0]))],
  [1.3, merge(STAND, lean(8), arm('R', [-56, 0, 10], [-30, 0, 0]), arm('L', [-14, 0, 8], [-20, 0, 0]))],
  [2.0, merge(STAND, arm('R', [-110, 0, 30], [-12, 0, 0]), arm('L', [-14, 0, 8], [-30, 0, 0]), { Head: [-6, 0, 0] })],
  [2.6, merge(STAND, arm('R', [-106, 0, 30], [-14, 0, 0]), arm('L', [-14, 0, 8], [-30, 0, 0]), { Head: [10, 0, 0] })],
  [3.2, merge(STAND, lean(8), arm('R', [-50, 0, -4], [-40, 0, 0]), arm('L', [-60, 0, -10], [-50, 0, -10], [20, 0, 0]))]],
{ loop: true, prop: { name: 'spoon' }, face: 'happy' });
// ladling the soup into a bowl (the bowl in the left hand, the ladle in the right: from the pot over to the bowl)
clip('serve', 'múc ra bát', 'chore', 2.2, cycle(2.2, [
  merge(STAND, lean(7), arm('R', [-58, 0, 24], [-20, 0, 0]), arm('L', [-40, 0, -6], [-64, 0, -30]), { Head: [8, 10, 0] }),
  merge(STAND, lean(10), arm('R', [-64, 0, 4], [-40, 0, 0], [0, 0, 20]), arm('L', [-40, 0, -6], [-64, 0, -30]), { Head: [9, 0, 0] }),
  merge(STAND, lean(10), arm('R', [-56, 0, -10], [-50, 0, 0], [0, 0, 60]), arm('L', [-42, 0, -8], [-66, 0, -30]), { Head: [10, -6, 0] }),
]), { loop: true, prop: { name: 'ladle' }, reach: [{ hand: 'Right', target: 'pot', tip: 'ladle.bowl', near: 0.9 }] });
// carrying a tray (or bowls) in front with both hands, level, a little bounce
clip('carry_tray', 'bê khay', 'chore', 2.4, cycle(2.4, [
  merge(STAND, both({ LeftArm: [-36, 0, -10], LeftForeArm: [-70, 0, -14], LeftHand: [-10, 0, 0] }), { Spine: [-4, 0, 0], Head: [8, 0, 0] }),
  merge(STAND, both({ LeftArm: [-38, 0, -10], LeftForeArm: [-68, 0, -14], LeftHand: [-10, 0, 0] }), { Spine: [-5, 0, 0], Head: [6, 0, 0] }),
]), { loop: true, prop: { name: 'tray' }, root: cycle(2.4, [[0, 0, 0], [0, 0.01, 0]]) });
// watering with a dipper from a bucket: the bucket in the left hand, scoop, a sweep of water over the bed
clip('water_dipper', 'tưới bằng gáo', 'chore', 2.0, cycle(2.0, [
  merge(STAND, lean(10), arm('R', [-24, 0, 26], [-40, 0, 0], [20, 0, 0]), arm('L', [-6, 0, 10], [-20, 0, 0]), { Head: [9, 10, 0] }),
  merge(STAND, lean(10), arm('R', [-56, 0, 10], [-36, 0, 0], [0, 0, 20]), arm('L', [-6, 0, 10], [-20, 0, 0]), { Head: [10, 0, 0] }),
  merge(STAND, lean(12), arm('R', [-66, 0, -40], [-20, 0, 0], [0, 0, 80]), arm('L', [-6, 0, 10], [-20, 0, 0]), { Spine: [0, -14, 0], Head: [8, -14, 0] }),
]), { loop: true, prop: { name: 'dipper' } });
// sweeping indoors with a small hand broom: bent, quick short strokes, the left hand on her knee
clip('sweep_small', 'quét nhà (chổi nhỏ)', 'chore', 0.8, cycle(0.8, [
  merge(leg('L', [-36, 0, 6], [44, 0, 0]), leg('R', [-26, 0, -6], [36, 0, 0]), lean(40), arm('R', [-50, 0, 20], [-10, 0, 0]), arm('L', [-34, 0, 4], [-40, 0, 0]), { Head: [-8, 0, 0] }),
  merge(leg('L', [-36, 0, 6], [44, 0, 0]), leg('R', [-26, 0, -6], [36, 0, 0]), lean(40), arm('R', [-46, 0, -16], [-14, 0, 0]), arm('L', [-34, 0, 4], [-40, 0, 0]), { Head: [-8, 0, 0] }),
]), { loop: true, prop: { name: 'small_broom' }, root: [[0, [0, -0.2, -0.06]]] });
// hanging the washing: shake the cloth out, reach up to the line, peg it, step along
clip('hang_laundry', 'phơi đồ (với lên dây)', 'chore', 3.0, [
  [0, merge(STAND, both({ LeftArm: [-40, 0, -10], LeftForeArm: [-50, 0, -20] }))],
  [0.5, merge(STAND, both({ LeftArm: [-60, 0, -14], LeftForeArm: [-20, 0, -10] }), { Head: [4, 0, 0] })],
  [1.0, merge(STAND, both({ LeftArm: [-44, 0, -12], LeftForeArm: [-40, 0, -14] }))],
  [1.8, merge(STAND, both({ LeftArm: [-150, 0, -16], LeftForeArm: [-14, 0, -10] }), { Head: [-22, 0, 0] }, both({ LeftFoot: [18, 0, 0] }))],
  [2.4, merge(STAND, arm('L', [-152, 0, -16], [-14, 0, -10]), arm('R', [-140, 0, -24], [-30, 0, 0]), { Head: [-20, 0, 0] }, both({ LeftFoot: [18, 0, 0] }))],
  [3.0, merge(STAND, both({ LeftArm: [-40, 0, -10], LeftForeArm: [-50, 0, -20] }))]],
{ loop: true, prop: { name: 'cloth' }, root: [[0, [0, 0, 0]], [1.8, [0, 0.05, 0]], [2.4, [0, 0.05, 0]], [3.0, [0, 0, 0]]] });
// feeding the stove: crouched at its door, a stick of wood pushed in, a poke
clip('stoke_fire', 'nhóm bếp (cho củi)', 'chore', 2.0, cycle(2.0, [
  merge(SQUAT_LEGS, { Spine: [22, 0, 0], Head: [-6, 0, 0] }, arm('R', [-40, 0, -10], [-40, 0, 0]), arm('L', [-20, 0, 20], [-60, 0, 0])),
  merge(SQUAT_LEGS, { Spine: [28, 0, 0], Head: [-4, 0, 0] }, arm('R', [-70, 0, -4], [-6, 0, 0]), arm('L', [-20, 0, 20], [-60, 0, 0])),
  merge(SQUAT_LEGS, { Spine: [26, 0, 0], Head: [-6, 0, 0] }, arm('R', [-60, 0, -4], [-20, 0, 0]), arm('L', [-24, 0, 20], [-56, 0, 0])),
]), { loop: true, prop: { name: 'firewood' }, root: [[0, [0, SQUAT_Y, -0.1]]], face: 'focus' });
// blowing on the fire: knelt low, hands cupped by her mouth, leaning in to blow and back to breathe
clip('blow_fire', 'thổi lửa', 'chore', 2.2, cycle(2.2, [
  merge(KNEEL_LEGS, { Spine: [30, 0, 0], Head: [10, 0, 0] }, both({ LeftArm: [-60, 0, -20], LeftForeArm: [-70, 0, -40] })),
  merge(KNEEL_LEGS, { Spine: [42, 0, 0], Head: [16, 0, 0] }, both({ LeftArm: [-70, 0, -22], LeftForeArm: [-64, 0, -42] })),
  merge(KNEEL_LEGS, { Spine: [28, 0, 0], Head: [6, 0, 0] }, both({ LeftArm: [-56, 0, -20], LeftForeArm: [-72, 0, -40] })),
]), { loop: true, root: cycle(2.2, [[0, KNEEL_Y, -0.4], [0, KNEEL_Y - 0.04, -0.34], [0, KNEEL_Y, -0.42]]), face: 'focus' });
void HOLD_LOW;

C.push(...DANCE_CLIPS); // (donations: the dances, one clip each: dances.js)
export const CLIPS = Object.fromEntries(C.map((c) => [c.name, { then: c.loop ? 'hold' : c.then || 'back', ...c }]));
// (owner 21/12: "đứng ngáp, đọc sách, làm đi làm lại") what she can do IN her seat: seated, only these bones move (act-map.js act());
// a standing motion that is not here gets her up. A new act for a seated job: add its clip here (stage/test/seated-acts.test.js).
const UP_HEAD = ['Spine2', 'Neck', 'Head']; const UP_ARMS = ['LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand'];
export const SEATED = { yawn: [...UP_HEAD, 'RightArm', 'RightForeArm', 'RightHand'], stretch: [...UP_HEAD, ...UP_ARMS], look_around: UP_HEAD, hum: [...UP_HEAD, ...UP_ARMS], sulk: [...UP_HEAD, ...UP_ARMS],
  fold: [...UP_HEAD, ...UP_ARMS], peel: [...UP_HEAD, ...UP_ARMS], season_taste: [...UP_HEAD, ...UP_ARMS], pour_honey: [...UP_HEAD, ...UP_ARMS] };
for (const [n, mask] of Object.entries(SEATED)) Object.assign(CLIPS[n], { layerable: true, maskWhenLayered: mask });
export const CLIP_NAMES = Object.keys(CLIPS);

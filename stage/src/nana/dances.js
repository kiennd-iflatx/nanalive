// Nana's dances (donations make her perform, owner 20/12: "làm thêm điệu múa vào"): each dance is ONE hand-keyed body
// clip of 10–15 s (clips.js style: Euler degrees per bone, rig.js conventions), a little choreography of a few moves on a
// steady beat, starting and ending at rest so a loop joins. The page plays one by id (op {op:'dance', id, sec}); the brain
// reads the list from stage/data/perform.json (DANCES below, written out by app/test/perform-v2.test.js's check).
// Rules (app/test/act-clips.test.js): no T-pose (both arms straight out level at the shoulders for > 10 % of a clip):
// arms go up in front or overhead with the elbows bent, or one up and one down, never both out flat.
//
// rig.js: spine/head +x bend forward, +y turn to her left, +z lean right; arm -x raise in front, left arm +z out to the
// side (right -z); forearm -x bends the elbow; up leg -x lifts the knee; leg +x bends the knee; foot -x toes up.

const SIDE = { Left: 'Right', Right: 'Left' };
const mirror = (pose) => {
  const out = {};
  for (const [k, v] of Object.entries(pose)) { const m = k.match(/^(Left|Right)(.*)$/); out[m ? SIDE[m[1]] + m[2] : k] = [v[0], -v[1], -v[2]]; }
  return out;
};
const merge = (...ps) => Object.assign({}, ...ps);
const both = (p) => merge(p, mirror(p));
// an arm in LEFT-side values (z + = out to her side); R() mirrors it onto the right arm
const AL = (a, f = [0, 0, 0], h = [0, 0, 0]) => ({ LeftArm: a, LeftForeArm: f, LeftHand: h });
const AR = (a, f, h) => mirror(AL(a, f, h));
const LL = (u, l = [0, 0, 0], f = [0, 0, 0]) => ({ LeftUpLeg: u, LeftLeg: l, LeftFoot: f });
const LR = (u, l, f) => mirror(LL(u, l, f));
const KNEES = (d) => both(LL([-d, 0, 0], [d * 2, 0, 0], [-d, 0, 0])); // both knees bent d° (the feet stay flat)
const KNEE_Y = (d) => -1.2 * (1 - Math.cos((d * Math.PI) / 180)); // the hips' drop for KNEES(d) (thigh + shin 1.2 drawing units)

const REST = both({ LeftArm: [2, 0, 13], LeftForeArm: [-8, 0, 0] });

// a dance: moves on a beat. steps: [pose, beats, root?] — the pose is reached at the step's time and held to the next;
// the clip starts and ends at REST (one beat in, one beat out).
function dance(name, vi, beat, steps, o = {}) {
  const keys = [[0, REST]]; const root = [[0, [0, 0, 0]]];
  let t = beat;
  for (const [pose, n, r] of steps) {
    keys.push([t, pose]); root.push([t, r || [0, 0, 0]]);
    t += n * beat;
  }
  // (after a full turn the hips stay at 360: back to 0 would spin her back the other way)
  const turned = (steps.at(-1)[0].Hips || [0, 0, 0])[1];
  keys.push([t, Math.abs(turned) >= 359 ? merge(REST, { Hips: [0, turned, 0] }) : REST]); root.push([t, [0, 0, 0]]);
  return { name, vi, group: 'dance', dur: Math.round(t * 1000) / 1000, keys, root, loop: true, face: o.face || 'happy', ...o };
}
const rep = (n, list) => Array.from({ length: n }, () => list).flat();

// ---------- moves (reused across dances)
const CLAP_OPEN = both({ LeftArm: [-62, 0, 14], LeftForeArm: [-58, 0, -18] });
const CLAP_SHUT = both({ LeftArm: [-62, 0, -4], LeftForeArm: [-62, 0, -40] });
const UP_V = both({ LeftArm: [-162, 0, 16], LeftForeArm: [-14, 0, 0] });                        // both arms up, a V
const HIPS_HANDS = both({ LeftArm: [16, -40, 30], LeftForeArm: [-78, 0, 0], LeftHand: [0, 0, 10] }); // hands on the hips
const step = (s, d = 30) => merge(s > 0 ? LL([-d, 0, 6], [d * 1.6, 0, 0]) : LR([-d, 0, 6], [d * 1.6, 0, 0]), { Hips: [0, 0, -6 * s], Spine: [0, 0, 4 * s], Head: [0, 0, -6 * s] });

// 1. step-touch and clap: side steps, a clap on each landing, then arms up and a turn
const STEP_CLAP = dance('dance_step_clap', 'bước nhún vỗ tay', 0.5, [
  ...rep(4, [[merge(step(1), CLAP_OPEN), 1, [0.1, -0.03, 0]], [merge(KNEES(10), CLAP_SHUT), 1, [0, KNEE_Y(10), 0]], [merge(step(-1), CLAP_OPEN), 1, [-0.1, -0.03, 0]], [merge(KNEES(10), CLAP_SHUT), 1, [0, KNEE_Y(10), 0]]]),
  [merge(UP_V, { Hips: [0, 90, 0], Head: [-10, 0, 0] }), 1, [0, 0.06, 0]], [merge(UP_V, { Hips: [0, 200, 0] }), 1, [0, 0.1, 0]],
  [merge(UP_V, { Hips: [0, 300, 0] }), 1, [0, 0.06, 0]], [merge(UP_V, { Hips: [0, 360, 0], Head: [-12, 0, 0] }), 2, [0, 0, 0]],
  [merge(KNEES(12), CLAP_SHUT, { Hips: [0, 360, 0] }), 1, [0, KNEE_Y(12), 0]], [merge(CLAP_OPEN, { Hips: [0, 360, 0] }), 1],
], { face: 'laugh' });

// 2. arms waving overhead (a concert crowd), the body swaying with them, knees bouncing
const sway = (s, k = 1) => merge(AL([-160, 0, 20 + 14 * s], [-18, 0, 0]), AR([-160, 0, 20 - 14 * s], [-18, 0, 0]), { Spine: [0, 0, 10 * s * k], Spine2: [0, 0, 6 * s * k], Head: [-8, 0, 8 * s * k], Hips: [0, 0, -5 * s * k] }, KNEES(6));
const ARMS_WAVE = dance('dance_arms_wave', 'vẫy tay trên cao', 0.6, [
  ...rep(6, [[sway(1), 1, [0.06, KNEE_Y(6), 0]], [sway(-1), 1, [-0.06, KNEE_Y(6), 0]]]),
  [merge(UP_V, KNEES(14), { Head: [-14, 0, 0] }), 1, [0, KNEE_Y(14), 0]], [merge(UP_V, { Head: [-18, 0, 0] }, both({ LeftFoot: [24, 0, 0] })), 1, [0, 0.14, 0]],
  [merge(UP_V, KNEES(14)), 1, [0, KNEE_Y(14), 0]], [merge(UP_V, { Head: [-18, 0, 0] }, both({ LeftFoot: [24, 0, 0] })), 1, [0, 0.14, 0]],
], { face: 'laugh' });

// 3. the chicken: elbows flapping (hands tucked at the armpits), the head pecking, a little stamp, a turn round
const WING = (k) => both({ LeftArm: [-8, -50, 30 + 40 * k], LeftForeArm: [-118, 0, 0], LeftHand: [0, 0, 0] });
const peck = (k, s) => merge(WING(k), KNEES(12), { Head: [14 * k, 0, 0], Neck: [10 * k, 0, 0], Spine: [10, 0, 0] }, s ? (s > 0 ? LL([-30, 0, 0], [50, 0, 0]) : LR([-30, 0, 0], [50, 0, 0])) : {});
const CHICKEN = dance('dance_chicken', 'điệu gà con', 0.45, [
  ...rep(3, [[peck(1, 1), 1, [0, KNEE_Y(12), 0.04]], [peck(0, 0), 1, [0, KNEE_Y(12), 0]], [peck(1, -1), 1, [0, KNEE_Y(12), 0.04]], [peck(0, 0), 1, [0, KNEE_Y(12), 0]]]),
  [merge(WING(1), { Hips: [0, 90, 0] }, LL([-30, 0, 0], [50, 0, 0])), 1, [0, 0.02, 0]], [merge(WING(0), { Hips: [0, 180, 0] }, LR([-30, 0, 0], [50, 0, 0])), 1, [0, 0.02, 0]],
  [merge(WING(1), { Hips: [0, 270, 0] }, LL([-30, 0, 0], [50, 0, 0])), 1, [0, 0.02, 0]], [merge(WING(0), { Hips: [0, 360, 0] }), 1],
  ...rep(2, [[merge(peck(1, 1), { Hips: [0, 360, 0] }), 1, [0, KNEE_Y(12), 0.04]], [merge(peck(0, 0), { Hips: [0, 360, 0] }), 1, [0, KNEE_Y(12), 0]]]),
  [merge(UP_V, { Hips: [0, 360, 0], Head: [-12, 0, 0] }), 2, [0, 0.06, 0]],
], { face: 'laugh' });

// 4. the twist: knees bent, the hips twisting one way, the shoulders and the bent arms the other, going down and up
const twist = (s, low) => merge(KNEES(low), { Hips: [0, 28 * s, 0], Spine: [6, -24 * s, 0], Spine2: [0, -12 * s, 0], Head: [0, 20 * s, 0] },
  AL([-46 + 20 * s, 0, 18], [-80, 0, 0]), AR([-46 - 20 * s, 0, 18], [-80, 0, 0]));
const TWIST = dance('dance_twist', 'điệu twist', 0.4, [
  ...rep(3, [[twist(1, 16), 1, [0, KNEE_Y(16), 0]], [twist(-1, 16), 1, [0, KNEE_Y(16), 0]]]),
  ...rep(3, [[twist(1, 34), 1, [0, KNEE_Y(34), 0]], [twist(-1, 34), 1, [0, KNEE_Y(34), 0]]]),
  ...rep(3, [[twist(1, 16), 1, [0, KNEE_Y(16), 0]], [twist(-1, 16), 1, [0, KNEE_Y(16), 0]]]),
  [merge(CLAP_SHUT, KNEES(8)), 1, [0, KNEE_Y(8), 0]], [merge(UP_V, { Head: [-12, 0, 0] }), 2, [0, 0.08, 0]],
  ...rep(3, [[twist(1, 22), 1, [0, KNEE_Y(22), 0]], [twist(-1, 22), 1, [0, KNEE_Y(22), 0]]]),
], { face: 'laugh' });

// 5. disco: one hand points up across, the other on the hip, then down to the other side; a hip bump
const POINT_UP = (s) => merge(s > 0 ? AL([-150, 0, 34], [-6, 0, 0]) : AR([-150, 0, 34], [-6, 0, 0]),
  s > 0 ? AR([16, -40, 30], [-78, 0, 0]) : AL([16, -40, 30], [-78, 0, 0]), { Hips: [0, 0, 8 * s], Spine: [0, 0, -10 * s], Head: [-14, 12 * s, -6 * s] }, s > 0 ? LR([-8, 0, -10], [14, 0, 0]) : LL([-8, 0, 10], [14, 0, 0]));
const POINT_DOWN = (s) => merge(s > 0 ? AL([-26, 0, -18], [-10, 0, 0]) : AR([-26, 0, -18], [-10, 0, 0]),
  s > 0 ? AR([16, -40, 30], [-78, 0, 0]) : AL([16, -40, 30], [-78, 0, 0]), { Hips: [0, 0, -6 * s], Spine: [8, 0, 8 * s], Head: [10, -10 * s, 0] }, KNEES(10));
const DISCO = dance('dance_disco', 'disco chỉ tay', 0.5, [
  ...rep(3, [[POINT_UP(1), 1, [0.06, 0.02, 0]], [POINT_DOWN(1), 1, [0, KNEE_Y(10), 0]]]),
  ...rep(3, [[POINT_UP(-1), 1, [-0.06, 0.02, 0]], [POINT_DOWN(-1), 1, [0, KNEE_Y(10), 0]]]),
  [merge(HIPS_HANDS, { Hips: [0, 0, 12], Spine: [0, 0, -8] }), 1, [0.12, 0, 0]], [merge(HIPS_HANDS, { Hips: [0, 0, -12], Spine: [0, 0, 8] }), 1, [-0.12, 0, 0]],
  [merge(HIPS_HANDS, { Hips: [0, 0, 12], Spine: [0, 0, -8] }), 1, [0.12, 0, 0]], [merge(HIPS_HANDS, { Hips: [0, 0, -12], Spine: [0, 0, 8] }), 1, [-0.12, 0, 0]],
  [merge(POINT_UP(1), { Hips: [0, 120, 8] }), 1, [0, 0.04, 0]], [merge(POINT_UP(1), { Hips: [0, 240, 8] }), 1, [0, 0.04, 0]], [merge(POINT_UP(1), { Hips: [0, 360, 8] }), 2],
], { face: 'happy' });

// 6. bunny hops: paws up at the chest, little hops forward and back, a wiggle
// (her arms are short and her head big: hands overhead stay beside the head, so the bunny is its paws: hands up at the
// chest, the wrists drooping, flicking on each hop)
const EARS = (k) => both({ LeftArm: [-58 - 14 * k, 0, -2], LeftForeArm: [-74, 0, -12], LeftHand: [50 + 20 * k, 0, 0] });
const crouch = merge(KNEES(26), { Spine: [8, 0, 0] });
const BUNNY = dance('dance_bunny', 'thỏ con nhảy', 0.45, [
  ...rep(2, [[merge(EARS(0), crouch), 1, [0, KNEE_Y(26), 0]], [merge(EARS(1), both({ LeftFoot: [30, 0, 0] })), 1, [0, 0.26, 0.2]],
    [merge(EARS(0), crouch), 1, [0, KNEE_Y(26), 0.3]], [merge(EARS(1), both({ LeftFoot: [30, 0, 0] })), 1, [0, 0.26, 0.15]],
    [merge(EARS(0), crouch), 1, [0, KNEE_Y(26), 0]], [merge(EARS(1), both({ LeftFoot: [30, 0, 0] })), 1, [0, 0.26, -0.15]],
    [merge(EARS(0), crouch), 1, [0, KNEE_Y(26), -0.2]], [merge(EARS(1), both({ LeftFoot: [30, 0, 0] })), 1, [0, 0.26, -0.1]]]),
  ...rep(3, [[merge(EARS(1), { Hips: [0, 0, 10], Spine: [0, 0, -14], Head: [0, 0, 12] }), 1, [0.06, 0, 0]], [merge(EARS(0), { Hips: [0, 0, -10], Spine: [0, 0, 14], Head: [0, 0, -12] }), 1, [-0.06, 0, 0]]]),
  [merge(EARS(0), crouch), 1, [0, KNEE_Y(26), 0]], [merge(UP_V, both({ LeftFoot: [30, 0, 0] }), { Head: [-14, 0, 0] }), 2, [0, 0.3, 0]],
], { face: 'laugh' });

// 7. swimming on dry land: front-crawl strokes with a bob, then pinching her nose and sinking down with a wiggle
const STROKE = (s) => merge(s > 0 ? AL([-170, 0, 10], [-10, 0, 0]) : AR([-170, 0, 10], [-10, 0, 0]), s > 0 ? AR([-30, 0, 20], [-50, 0, 0]) : AL([-30, 0, 20], [-50, 0, 0]),
  { Spine: [14, 10 * s, 0], Head: [-6, -16 * s, 0] }, KNEES(8));
const NOSE = merge(AL([-80, 0, -24], [-100, 0, -36]), AR([-150, 0, 16], [-20, 0, 0]));
const SWIM = dance('dance_swim', 'bơi trên cạn', 0.55, [
  ...rep(4, [[STROKE(1), 1, [0, KNEE_Y(8), 0]], [STROKE(-1), 1, [0, KNEE_Y(8), 0]]]),
  [merge(NOSE, { Head: [-10, 0, 0] }), 1, [0, 0.06, 0]], [merge(NOSE, KNEES(30), { Hips: [0, 0, 8] }), 1, [0, KNEE_Y(30), 0]],
  [merge(NOSE, KNEES(44), { Hips: [0, 0, -8] }), 1, [0, KNEE_Y(44), 0]], [merge(NOSE, KNEES(44), { Hips: [0, 0, 8] }), 1, [0, KNEE_Y(44), 0]],
  [merge(NOSE, KNEES(30), { Hips: [0, 0, -8] }), 1, [0, KNEE_Y(30), 0]], [merge(UP_V, { Head: [-14, 0, 0] }), 2, [0, 0.12, 0]],
  ...rep(2, [[STROKE(1), 1, [0, KNEE_Y(8), 0]], [STROKE(-1), 1, [0, KNEE_Y(8), 0]]]),
], { face: 'happy' });

// 8. the twirl: a ballerina's turns, one arm curved over her head, the other rounded in front, a curtsy at the end
const BALLET = merge(AL([-158, 0, -4], [-38, 0, 0]), AR([-48, 0, 6], [-58, 0, -24]), LL([-10, 0, 0], [20, 0, 0], [30, 0, 0]));
const BALLET2 = merge(AR([-158, 0, -4], [-38, 0, 0]), AL([-48, 0, 6], [-58, 0, -24]), LR([-10, 0, 0], [20, 0, 0], [30, 0, 0]));
const CURTSY = merge(both({ LeftArm: [-14, 0, 30], LeftForeArm: [-30, 0, 0] }), LR([20, 0, 0], [40, 0, 0]), LL([-20, 0, 0], [40, 0, 0]), { Spine: [16, 0, 0], Head: [12, 0, 0] });
const TWIRL = dance('dance_twirl', 'xoay múa ba lê', 0.55, [
  [merge(BALLET, { Head: [-8, 20, 0] }), 1, [0, 0.04, 0]], [merge(BALLET, { Hips: [0, 120, 0] }), 1, [0, 0.12, 0]], [merge(BALLET, { Hips: [0, 240, 0] }), 1, [0, 0.12, 0]], [merge(BALLET, { Hips: [0, 360, 0] }), 1, [0, 0.04, 0]],
  [merge(CLAP_OPEN, KNEES(10), { Hips: [0, 360, 0] }), 2, [0, KNEE_Y(10), 0]],
  [merge(BALLET2, { Hips: [0, 360, 0], Head: [-8, -20, 0] }), 1, [0, 0.04, 0]], [merge(BALLET2, { Hips: [0, 240, 0] }), 1, [0, 0.12, 0]], [merge(BALLET2, { Hips: [0, 120, 0] }), 1, [0, 0.12, 0]], [merge(BALLET2, { Hips: [0, 0, 0] }), 1, [0, 0.04, 0]],
  [merge(CLAP_OPEN, KNEES(10)), 2, [0, KNEE_Y(10), 0]],
  [merge(BALLET, { Hips: [0, 90, 0] }), 1, [0, 0.1, 0]], [merge(BALLET, { Hips: [0, 180, 0] }), 1, [0, 0.12, 0]], [merge(BALLET, { Hips: [0, 270, 0] }), 1, [0, 0.12, 0]], [merge(BALLET, { Hips: [0, 360, 0] }), 1, [0, 0.1, 0]],
  [merge(CURTSY, { Hips: [0, 360, 0] }), 3, [0, -0.12, -0.04]],
], { face: 'happy' });

// 9. heart hands: hands framing her cheeks, then a heart in front of her chest, swaying; a kiss blown at the end
// (hands framing her cheeks: over her head they would hide behind it)
const HEART_UP = both({ LeftArm: [-74, 0, -4], LeftForeArm: [-104, 0, -26], LeftHand: [-16, 0, 0] });
const HEART_CHEST = both({ LeftArm: [-54, 0, -6], LeftForeArm: [-70, 0, -46], LeftHand: [-10, 0, 0] });
const hsway = (pose, s) => merge(pose, { Hips: [0, 0, -6 * s], Spine: [0, 0, 8 * s], Head: [0, 0, 10 * s] }, s > 0 ? LL([-8, 0, 0], [16, 0, 0]) : LR([-8, 0, 0], [16, 0, 0]));
const KISS = merge(AR([-120, 0, -20], [-110, 0, -10]), AL([-10, 0, 14], [-20, 0, 0]), { Head: [6, 0, 0] });
const KISS_OUT = merge(AR([-110, 0, 30], [-14, 0, 0]), AL([-10, 0, 14], [-20, 0, 0]), { Head: [-6, 0, 0] });
const HEART = dance('dance_heart', 'tay trái tim', 0.6, [
  ...rep(3, [[hsway(HEART_UP, 1), 1, [0.05, 0, 0]], [hsway(HEART_UP, -1), 1, [-0.05, 0, 0]]]),
  ...rep(3, [[hsway(HEART_CHEST, 1), 1, [0.05, 0, 0]], [hsway(HEART_CHEST, -1), 1, [-0.05, 0, 0]]]),
  [KISS, 1], [KISS_OUT, 1, [0, 0.04, 0]], [merge(HEART_CHEST, KNEES(10)), 1, [0, KNEE_Y(10), 0]], [merge(HEART_UP, { Head: [-12, 0, 0] }), 2, [0, 0.06, 0]],
], { face: 'love' });

// 10. with the pets: a slow bounce patting her knees, pointing down to the dog and the cat on each side, clapping, a
// little hop together (the page makes the dog and the cat hop beside her: app/src/perform-v2.js)
const PAT = (k) => merge(KNEES(22 + 6 * k), both({ LeftArm: [-40, 0, 6], LeftForeArm: [-30 - 10 * k, 0, 0] }), { Spine: [18, 0, 0], Head: [-10, 0, 0] });
const POINT_PET = (s) => merge(s > 0 ? AL([-60, 0, 26], [-6, 0, 0]) : AR([-60, 0, 26], [-6, 0, 0]), s > 0 ? AR([-40, 0, -10], [-80, 0, -30]) : AL([-40, 0, -10], [-80, 0, -30]),
  { Spine: [16, 22 * s, 0], Head: [16, 24 * s, 0] }, KNEES(12));
const PETS = dance('dance_pets', 'nhảy cùng chó mèo', 0.5, [
  ...rep(3, [[PAT(1), 1, [0, KNEE_Y(28), 0]], [PAT(0), 1, [0, KNEE_Y(22), 0]]]),
  [POINT_PET(1), 2, [0, KNEE_Y(12), 0]], [POINT_PET(-1), 2, [0, KNEE_Y(12), 0]],
  ...rep(2, [[merge(CLAP_OPEN, step(1)), 1, [0.1, -0.03, 0]], [merge(CLAP_SHUT, KNEES(10)), 1, [0, KNEE_Y(10), 0]], [merge(CLAP_OPEN, step(-1)), 1, [-0.1, -0.03, 0]], [merge(CLAP_SHUT, KNEES(10)), 1, [0, KNEE_Y(10), 0]]]),
  [merge(UP_V, KNEES(20)), 1, [0, KNEE_Y(20), 0]], [merge(UP_V, both({ LeftFoot: [26, 0, 0] }), { Head: [-14, 0, 0] }), 1, [0, 0.24, 0]],
  [merge(UP_V, KNEES(20)), 1, [0, KNEE_Y(20), 0]], [merge(UP_V, both({ LeftFoot: [26, 0, 0] }), { Head: [-14, 0, 0] }), 1, [0, 0.24, 0]],
], { face: 'laugh' });

export const DANCE_CLIPS = [STEP_CLAP, ARMS_WAVE, CHICKEN, TWIST, DISCO, BUNNY, SWIM, TWIRL, HEART, PETS];

// The list the brain picks from: id (the op's), the clip, the seconds of one round, names, the camera (full body; 'wide':
// she moves about), pets: the dog and the cat come and hop beside her.
export const DANCES = [
  { id: 'step_clap', clip: 'dance_step_clap', vi: 'Bước nhún vỗ tay', en: 'Step and clap', cam: 'full' },
  { id: 'arms_wave', clip: 'dance_arms_wave', vi: 'Vẫy tay trên cao', en: 'Hands in the air', cam: 'full' },
  { id: 'chicken', clip: 'dance_chicken', vi: 'Điệu gà con', en: 'Chicken dance', cam: 'full' },
  { id: 'twist', clip: 'dance_twist', vi: 'Điệu twist', en: 'The twist', cam: 'full' },
  { id: 'disco', clip: 'dance_disco', vi: 'Disco chỉ tay', en: 'Disco point', cam: 'full' },
  { id: 'bunny', clip: 'dance_bunny', vi: 'Thỏ con nhảy', en: 'Bunny hop', cam: 'wide' },
  { id: 'swim', clip: 'dance_swim', vi: 'Bơi trên cạn', en: 'Swimming on land', cam: 'full' },
  { id: 'twirl', clip: 'dance_twirl', vi: 'Xoay múa ba lê', en: 'Ballet twirl', cam: 'full' },
  { id: 'heart', clip: 'dance_heart', vi: 'Tay trái tim', en: 'Heart hands', cam: 'full' },
  { id: 'pets', clip: 'dance_pets', vi: 'Nhảy cùng chó mèo', en: 'Dance with the pets', cam: 'wide', pets: true },
].map((d) => ({ ...d, sec: DANCE_CLIPS.find((c) => c.name === d.clip).dur }));
export const DANCE_IDS = DANCES.map((d) => d.id);

// Nana the singer's gestures (the song show, docs/SONG-SHOW.md): hand-keyed like clips.js / dances.js, but keyed by where the
// HANDS are, not by joint angles: a gesture is read by its hands. performer.js puts them on the beat, joins them into one
// line of motion and works the joints out (arms, legs with the feet planted).
//
// A key: { at (beats from the hit; the first is 0: the pose the gesture lands on), L, R: the fists [x, y, z] in her chest's frame
//   (drawing units of rig.js: her left +x, up +y, front +z; shoulders at ±0.7, 2.12; her chest's front z 0.3; her face z 0.63, y 2.4-3.4;
//   an arm reaches 0.97), Lp / Rp: where the elbow points (default out, down and back), Lw / Rw: the wrist's turn in degrees,
//   sp: [bend forward, turn to her left, lean right] of the whole spine, hd: the same for neck + head, hp: the hips' shift
//   [x, y, z], yaw: her whole body's turn (deg), hop: off the ground }.  What a key leaves out is the soft singing stance.
// A gesture: { id, vi, feel: [from, to] (0 tender … 1 lively), hands: 'one' | 'both' | 'body', keys, hold (beats it may stay), pre (beats
//   on the way in), trail: which hands leave light ('R', 'L', 'LR', 'F' feet), long: made for a held note, gap: for a pause of the
//   voice, wow: the show's one big moment, gaze: 'lens' | 'far' | 'sky' | 'hand' | 'down', w: how often }.
// Rules (stage/test/sing.test.js): never a T-pose (both arms straight out level), no hand inside her chest or head.

/** The soft singing stance: hands alive, a little up in front of her. */
export const SOFT = { L: [0.86, 1.36, 0.34], R: [-0.86, 1.36, 0.34], Lp: [0.7, -0.6, -0.5], Rp: [-0.7, -0.6, -0.5], Lw: [-8, 0, 0], Rw: [-8, 0, 0], sp: [0, 0, 0], hd: [0, 0, 0], hp: [0, 0, 0], yaw: 0, hop: 0 };

export const GESTURES = [
  // ---- tender
  { id: 'heart', vi: 'tay đặt lên tim', feel: [0, 0.7], hands: 'one', hold: 6, pre: 2, gaze: 'lens', keys: [
    { at: 0, R: [0.04, 1.93, 0.5], Rp: [-0.9, -0.5, 0.1], Rw: [0, 20, 0], L: [0.8, 1.3, 0.28], sp: [3, 4, -2], hd: [4, -3, 5] },
    { at: 3, R: [0.06, 1.96, 0.5], Rp: [-0.9, -0.5, 0.1], Rw: [0, 20, 0], L: [0.84, 1.34, 0.32], sp: [-2, 3, 1], hd: [-5, 0, -3] }] },
  { id: 'both_heart', vi: 'hai tay ôm lấy tim', feel: [0, 0.55], hands: 'both', hold: 6, pre: 2, long: true, gaze: 'down', keys: [
    { at: 0, R: [0.02, 1.98, 0.5], L: [-0.02, 1.84, 0.54], Rp: [-0.9, -0.4, 0], Lp: [0.9, -0.4, 0], sp: [6, 0, 0], hd: [8, 0, 4] },
    { at: 3, R: [-0.02, 2.04, 0.52], L: [0.02, 1.9, 0.56], Rp: [-0.9, -0.3, 0], Lp: [0.9, -0.3, 0], sp: [-4, 0, 0], hd: [-9, 0, -3] }] },
  { id: 'reach_out', vi: 'đưa tay về phía người xem', feel: [0, 0.8], hands: 'one', hold: 4, pre: 2, trail: 'R', gaze: 'lens', w: 1.4, keys: [
    { at: 0, R: [-0.42, 2.12, 0.92], Rp: [-0.6, -0.8, 0], Rw: [-20, 0, 0], L: [0.8, 1.34, 0.26], sp: [5, 8, 0], hd: [-2, -6, 2], hp: [0, 0, 0.12] },
    { at: 2.5, R: [-0.6, 2.2, 0.88], Rp: [-0.6, -0.8, 0], Rw: [-30, 0, 0], L: [0.84, 1.36, 0.3], sp: [3, 4, 2], hd: [-4, -3, -3], hp: [0, 0, 0.1] }] },
  { id: 'draw_across', vi: 'kéo tay chậm ngang trước mặt', feel: [0, 0.75], hands: 'one', hold: 2, pre: 2, trail: 'R', gaze: 'hand', w: 1.3, keys: [
    { at: 0, R: [0.18, 2.3, 0.86], Rp: [-0.5, -0.9, 0], Rw: [0, 30, 0], L: [0.8, 1.32, 0.24], sp: [0, 14, 0], hd: [0, 10, 0] },
    { at: 2, R: [-0.62, 2.42, 0.86], Rp: [-0.5, -0.9, 0], Rw: [0, 0, 0], L: [0.82, 1.32, 0.28], sp: [0, 0, 0], hd: [-3, -2, 0] },
    { at: 4, R: [-1.36, 2.2, 0.5], Rp: [-0.4, -0.9, -0.2], Rw: [0, -20, 0], L: [0.84, 1.34, 0.3], sp: [-2, -14, 3], hd: [-5, -10, 4] }] },
  { id: 'hug_self', vi: 'tự ôm mình', feel: [0, 0.45], hands: 'both', hold: 6, pre: 2.5, long: true, gaze: 'down', keys: [
    { at: 0, L: [-0.24, 1.86, 0.5], R: [0.22, 1.7, 0.56], Lp: [0.7, -0.6, 0.3], Rp: [-0.7, -0.6, 0.3], sp: [7, 0, 5], hd: [9, 0, 9] },
    { at: 4, L: [-0.26, 1.9, 0.5], R: [0.24, 1.74, 0.56], Lp: [0.7, -0.6, 0.3], Rp: [-0.7, -0.6, 0.3], sp: [4, 0, -5], hd: [2, 0, -8] }] },
  { id: 'cheek', vi: 'tay bên má, nghiêng đầu', feel: [0, 0.6], hands: 'one', hold: 4, pre: 2, gaze: 'lens', keys: [
    { at: 0, L: [0.74, 2.4, 0.66], Lp: [0.5, -0.9, 0.1], Lw: [-10, 0, 0], R: [0.1, 1.6, 0.48], Rp: [-0.9, -0.3, 0.1], sp: [2, 0, -4], hd: [2, 0, -11] }] },
  { id: 'look_sky', vi: 'ngước nhìn trời, tay với lên', feel: [0, 0.8], hands: 'one', hold: 5, pre: 2.5, trail: 'L', long: true, gaze: 'sky', w: 1.2, keys: [
    { at: 0, L: [1.02, 2.92, 0.42], Lp: [0.8, -0.3, 0.2], Lw: [-15, 0, 0], R: [-0.02, 1.92, 0.5], Rp: [-0.9, -0.5, 0.1], sp: [-8, 6, -4], hd: [-15, 6, -4], hp: [0, 0.02, 0] },
    { at: 3, L: [1.12, 2.98, 0.34], Lp: [0.8, -0.3, 0.2], Lw: [-25, 0, 0], R: [-0.02, 1.96, 0.5], Rp: [-0.9, -0.5, 0.1], sp: [-10, 9, -5], hd: [-17, 8, -5], hp: [0, 0.03, 0] }] },
  { id: 'let_go', vi: 'thả tay như buông gió', feel: [0, 0.6], hands: 'one', hold: 2, pre: 2, trail: 'L', gaze: 'hand', keys: [
    { at: 0, L: [0.5, 2.36, 0.88], Lp: [0.6, -0.8, 0], Lw: [30, 0, 0], R: [-0.8, 1.32, 0.26], sp: [0, -6, 0], hd: [-3, 5, 0] },
    { at: 1.5, L: [0.86, 2.5, 0.8], Lp: [0.6, -0.8, 0], Lw: [-30, 0, 0], sp: [-2, 2, 0], hd: [-7, 8, 0] },
    { at: 3.5, L: [1.3, 1.86, 0.62], Lp: [0.6, -0.8, 0], Lw: [0, 0, 0], sp: [1, 8, 2], hd: [1, 10, 3] }] },
  { id: 'clasp', vi: 'chắp hai tay trước ngực', feel: [0, 0.5], hands: 'both', hold: 5, pre: 2, gaze: 'lens', keys: [
    { at: 0, L: [0.09, 2.0, 0.6], R: [-0.09, 2.0, 0.6], Lp: [0.8, -0.7, 0], Rp: [-0.8, -0.7, 0], sp: [3, 0, 0], hd: [0, 0, 6] },
    { at: 3, L: [0.09, 2.1, 0.66], R: [-0.09, 2.1, 0.66], Lp: [0.8, -0.7, 0], Rp: [-0.8, -0.7, 0], sp: [-3, 0, 0], hd: [-8, 0, -4] }] },
  { id: 'bow_head', vi: 'cúi đầu lắng lại', feel: [0, 0.55], hands: 'body', hold: 3, pre: 2, gap: true, gaze: 'down', keys: [
    { at: 0, L: [0.7, 1.3, 0.44], R: [-0.7, 1.3, 0.44], sp: [9, 0, 0], hd: [15, 0, 0], hp: [0, -0.03, 0] }] },
  // ---- warm, both
  { id: 'open_arms', vi: 'mở rộng hai tay', feel: [0.2, 1], hands: 'both', hold: 5, pre: 2, trail: 'LR', long: true, gaze: 'lens', w: 1.5, keys: [
    { at: 0, L: [1.38, 2.0, 0.5], R: [-1.38, 2.0, 0.5], Lp: [0.3, -1, -0.1], Rp: [-0.3, -1, -0.1], Lw: [-20, 0, 0], Rw: [-20, 0, 0], sp: [-6, 0, 0], hd: [-8, 0, 0], hp: [0, 0.02, 0.05] },
    { at: 3, L: [1.4, 2.24, 0.42], R: [-1.4, 2.24, 0.42], Lp: [0.3, -1, -0.1], Rp: [-0.3, -1, -0.1], Lw: [-28, 0, 0], Rw: [-28, 0, 0], sp: [-9, 0, 0], hd: [-12, 0, 0], hp: [0, 0.03, 0.05] }] },
  { id: 'gather', vi: 'gom vào lòng rồi trao đi', feel: [0, 0.85], hands: 'both', hold: 2, pre: 2, trail: 'LR', gaze: 'lens', keys: [
    { at: 0, L: [0.08, 1.92, 0.5], R: [-0.08, 1.92, 0.5], Lp: [0.9, -0.5, 0], Rp: [-0.9, -0.5, 0], sp: [6, 0, 0], hd: [6, 0, 0] },
    { at: 2, L: [0.42, 2.06, 0.94], R: [-0.42, 2.06, 0.94], Lp: [0.7, -0.8, 0], Rp: [-0.7, -0.8, 0], Lw: [-25, 0, 0], Rw: [-25, 0, 0], sp: [3, 0, 0], hd: [-4, 0, 0], hp: [0, 0, 0.12] },
    { at: 4, L: [1.0, 1.9, 0.78], R: [-1.0, 1.9, 0.78], Lp: [0.6, -0.9, 0], Rp: [-0.6, -0.9, 0], sp: [-3, 0, 0], hd: [-6, 0, 0], hp: [0, 0, 0.08] }] },
  { id: 'step_forward', vi: 'bước tới, tay mời', feel: [0.2, 0.95], hands: 'both', hold: 3, pre: 2, trail: 'L', gaze: 'lens', keys: [
    { at: 0, L: [0.62, 2.06, 0.88], R: [-0.94, 1.5, 0.3], Lp: [0.6, -0.8, 0], sp: [6, -8, 0], hd: [-2, 5, 0], hp: [0.04, 0, 0.42] },
    { at: 3, L: [0.9, 2.2, 0.72], R: [-0.92, 1.46, 0.34], Lp: [0.6, -0.8, 0], sp: [2, -2, -2], hd: [-5, 2, -3], hp: [0.02, 0, 0.36] }] },
  { id: 'point_far', vi: 'chỉ về phía xa', feel: [0.15, 0.9], hands: 'one', hold: 4, pre: 2, trail: 'L', gaze: 'far', keys: [
    { at: 0, L: [1.12, 2.46, 0.72], Lp: [0.4, -1, 0], R: [-0.04, 1.8, 0.5], Rp: [-0.9, -0.4, 0.1], sp: [0, 16, -2], hd: [-6, 18, -3], hp: [0.05, 0, 0.04] },
    { at: 3, L: [1.3, 2.4, 0.56], Lp: [0.4, -1, 0], R: [-0.04, 1.8, 0.5], Rp: [-0.9, -0.4, 0.1], sp: [-2, 22, -2], hd: [-7, 20, -4], hp: [0.05, 0, 0.02] }] },
  { id: 'wave_high', vi: 'vẫy tay trên cao', feel: [0.45, 1], hands: 'one', hold: 1, pre: 1.5, trail: 'R', gaze: 'lens', keys: [
    { at: 0, R: [-1.3, 2.84, 0.4], Rp: [-0.9, -0.3, 0.1], L: [0.72, 1.5, 0.14], Lp: [1, 0, -0.4], sp: [-3, 0, 7], hd: [-6, 0, 5], hp: [-0.08, 0, 0] },
    { at: 1, R: [-0.86, 3.0, 0.5], Rp: [-0.9, -0.3, 0.1], L: [0.72, 1.5, 0.14], Lp: [1, 0, -0.4], sp: [-3, 0, -5], hd: [-6, 0, -5], hp: [0.08, 0, 0] },
    { at: 2, R: [-1.3, 2.84, 0.4], Rp: [-0.9, -0.3, 0.1], L: [0.72, 1.5, 0.14], Lp: [1, 0, -0.4], sp: [-3, 0, 7], hd: [-6, 0, 5], hp: [-0.08, 0, 0] },
    { at: 3, R: [-0.86, 3.0, 0.5], Rp: [-0.9, -0.3, 0.1], L: [0.72, 1.5, 0.14], Lp: [1, 0, -0.4], sp: [-3, 0, -5], hd: [-6, 0, -5], hp: [0.08, 0, 0] }] },
  { id: 'arms_up', vi: 'hai tay vươn cao', feel: [0.45, 1], hands: 'both', hold: 4, pre: 1.5, trail: 'LR', long: true, gaze: 'sky', w: 1.2, keys: [
    { at: 0, L: [1.12, 2.94, 0.4], R: [-1.12, 2.94, 0.4], Lp: [0.9, -0.2, 0.2], Rp: [-0.9, -0.2, 0.2], Lw: [-20, 0, 0], Rw: [-20, 0, 0], sp: [-8, 0, 0], hd: [-12, 0, 0], hp: [0, 0.05, 0] },
    { at: 2.5, L: [1.28, 2.82, 0.4], R: [-1.28, 2.82, 0.4], Lp: [0.9, -0.2, 0.2], Rp: [-0.9, -0.2, 0.2], Lw: [-28, 0, 0], Rw: [-28, 0, 0], sp: [-9, 0, 0], hd: [-13, 0, 0], hp: [0, 0.03, 0] }] },
  { id: 'fist', vi: 'nắm tay lên ngực, quyết tâm', feel: [0.35, 1], hands: 'one', hold: 3, pre: 1, gaze: 'lens', keys: [
    { at: 0, R: [-0.2, 2.02, 0.56], Rp: [-0.8, -0.8, 0], L: [0.96, 1.4, 0.2], sp: [7, 5, 0], hd: [6, -3, 0], hp: [0, -0.06, 0.05] },
    { at: 1, R: [-0.26, 2.1, 0.62], Rp: [-0.8, -0.8, 0], L: [0.98, 1.42, 0.22], sp: [-3, 3, 0], hd: [-5, 0, 0], hp: [0, 0, 0.04] }] },
  { id: 'hip_sway', vi: 'tay chống hông, đưa hông', feel: [0.5, 1], hands: 'one', hold: 1, pre: 1, gaze: 'lens', keys: [
    { at: 0, L: [0.72, 1.5, 0.14], Lp: [1, 0, -0.4], R: [-1.16, 2.2, 0.62], Rp: [-0.4, -0.9, 0], sp: [0, 0, -7], hd: [0, 0, 7], hp: [0.14, -0.03, 0] },
    { at: 2, L: [0.72, 1.5, 0.14], Lp: [1, 0, -0.4], R: [-0.8, 2.36, 0.78], Rp: [-0.4, -0.9, 0], sp: [0, 0, 7], hd: [0, 0, -7], hp: [-0.14, -0.03, 0] }] },
  { id: 'clap', vi: 'vỗ tay theo nhịp', feel: [0.6, 1], hands: 'both', hold: 0, pre: 1, gap: true, gaze: 'lens', keys: [
    { at: 0, L: [0.1, 2.16, 0.82], R: [-0.1, 2.16, 0.82], sp: [2, 0, 4], hd: [3, 0, 5], hp: [-0.07, -0.05, 0] }, { at: 0.5, L: [0.52, 2.2, 0.76], R: [-0.52, 2.2, 0.76], sp: [0, 0, 0], hd: [-3, 0, 0], hp: [0, 0.01, 0] },
    { at: 1, L: [0.1, 2.16, 0.82], R: [-0.1, 2.16, 0.82], sp: [2, 0, -4], hd: [3, 0, -5], hp: [0.07, -0.05, 0] }, { at: 1.5, L: [0.52, 2.2, 0.76], R: [-0.52, 2.2, 0.76], sp: [0, 0, 0], hd: [-3, 0, 0], hp: [0, 0.01, 0] },
    { at: 2, L: [0.1, 2.16, 0.82], R: [-0.1, 2.16, 0.82], sp: [2, 0, 4], hd: [3, 0, 5], hp: [-0.07, -0.05, 0] }, { at: 2.5, L: [0.52, 2.2, 0.76], R: [-0.52, 2.2, 0.76], sp: [0, 0, 0], hd: [-3, 0, 0], hp: [0, 0.01, 0] },
    { at: 3, L: [0.1, 2.2, 0.82], R: [-0.1, 2.2, 0.82], sp: [2, 0, -4], hd: [3, 0, -5], hp: [0.07, -0.05, 0] }] },
  { id: 'hop', vi: 'nhún nhảy lên', feel: [0.65, 1], hands: 'both', hold: 1, pre: 1, trail: 'LR', gaze: 'lens', keys: [
    { at: -0.65, L: [1.14, 2.02, 0.62], R: [-1.14, 2.02, 0.62], Lp: [0.9, -0.4, 0.1], Rp: [-0.9, -0.4, 0.1], sp: [9, 0, 0], hd: [4, 0, 0], hp: [0, -0.2, 0], hop: 0 },
    { at: 0, L: [1.16, 2.8, 0.45], R: [-1.16, 2.8, 0.45], Lp: [0.9, -0.2, 0.2], Rp: [-0.9, -0.2, 0.2], sp: [-6, 0, 0], hd: [-8, 0, 0], hp: [0, 0, 0], hop: 0.42 },
    { at: 0.6, L: [1.22, 2.35, 0.5], R: [-1.22, 2.35, 0.5], Lp: [0.8, -0.5, 0], Rp: [-0.8, -0.5, 0], sp: [5, 0, 0], hd: [2, 0, 0], hp: [0, -0.14, 0], hop: 0 }] },
  // ---- turning
  { id: 'half_turn', vi: 'quay nghiêng rồi ngoái lại', feel: [0, 0.8], hands: 'body', hold: 3, pre: 2, trail: 'R', gap: true, gaze: 'lens', keys: [
    { at: 0, R: [-1.2, 1.9, 0.5], L: [0.3, 1.8, 0.56], Lp: [0.9, -0.5, 0], sp: [0, -10, 0], hd: [0, 22, 0], yaw: -58, hp: [0, 0, 0.05] },
    { at: 3, R: [-1.24, 2.0, 0.44], L: [0.3, 1.84, 0.56], Lp: [0.9, -0.5, 0], sp: [-2, -4, 0], hd: [-3, 28, -4], yaw: -48, hp: [0, 0, 0.05] }] },
  { id: 'spin', vi: 'xoay tròn dang tay', feel: [0.25, 1], hands: 'body', hold: 2, pre: 1, trail: 'LR', gap: true, wow: true, gaze: 'far', turn: 360, keys: [
    { at: -0.6, L: [-0.1, 1.9, 0.6], R: [-0.95, 1.7, 0.4], Lp: [0.8, -0.6, 0], sp: [2, -16, 0], hd: [2, -10, 0], yaw: -24, hp: [0, -0.08, 0] },
    { at: 0, L: [1.3, 2.1, 0.44], R: [-1.3, 1.9, 0.44], Lp: [0.3, -1, -0.1], Rp: [-0.3, -1, -0.1], sp: [-4, 0, 0], hd: [-6, 10, 0], yaw: 90, hp: [0, 0.03, 0] },
    { at: 1.4, L: [1.34, 2.44, 0.4], R: [-1.34, 2.2, 0.4], Lp: [0.3, -1, -0.1], Rp: [-0.3, -1, -0.1], sp: [-6, 0, 0], hd: [-8, 8, 0], yaw: 290, hp: [0, 0.03, 0] },
    { at: 2.2, L: [1.2, 2.78, 0.4], R: [-1.3, 2.1, 0.5], Lp: [0.9, -0.3, 0.2], Rp: [-0.3, -1, -0.1], sp: [-5, 0, -3], hd: [-7, 0, -4], yaw: 360, hp: [0, 0, 0.04] }] },
  { id: 'last_reach', vi: 'câu cuối: tay đưa ra rồi về tim', feel: [0, 1], hands: 'one', hold: 4, pre: 2, trail: 'R', w: 0, last: true, gaze: 'lens', keys: [
    { at: 0, R: [-0.44, 2.16, 0.92], Rp: [-0.6, -0.8, 0], Rw: [-20, 0, 0], L: [0.02, 1.86, 0.52], Lp: [0.9, -0.5, 0], sp: [0, 5, 0], hd: [-5, -3, 0], hp: [0, 0, 0.1] },
    { at: 4, R: [0.04, 2.02, 0.54], Rp: [-0.9, -0.5, 0.1], L: [0.0, 1.84, 0.54], Lp: [0.9, -0.5, 0], sp: [3, 0, 0], hd: [5, 0, 4], hp: [0, 0, 0] }] },
];
export const GESTURE = Object.fromEntries(GESTURES.map((g) => [g.id, g]));
const flip = (v) => v && [-v[0], v[1], v[2]]; const flipR = (v) => v && [v[0], -v[1], -v[2]];
/** A key seen in a mirror (the other hand leads). */
export function mirrorKey(k) {
  const o = { ...k, L: flip(k.R), R: flip(k.L), Lp: flip(k.Rp), Rp: flip(k.Lp), Lw: flipR(k.Rw), Rw: flipR(k.Lw), sp: flipR(k.sp), hd: flipR(k.hd), hp: flip(k.hp), ...(k.yaw != null ? { yaw: -k.yaw } : {}) };
  for (const n of Object.keys(o)) if (o[n] === undefined) delete o[n];
  return o;
}
export const mirrorTrail = (t) => (t ? t.replace(/[LR]/g, (c) => (c === 'L' ? 'R' : 'L')) : t);

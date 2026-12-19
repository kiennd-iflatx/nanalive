// stage-season: what the home shows for each step of the brain's multi-day projects (brain/bt-projects.json,
// BRAIN-CONTENT-NOP) and for the season's jobs (bt-jobs.json): for the app (body) to call when the brain's card says
// "<project> · Ngày n/N" (the job's start) and when that job ends.
//   PROJECT_STEPS[projectId][day - 1] = { start: { crop?: { bed: stage }, state?: { name: value } }, end: { … } }
//   JOB_STATES[jobId] = { start: …, end: … }
// applyProjectStep(stage, projectId, day, 'start' | 'end') does it (unknown project or day: nothing, false).
export const PROJECT_STEPS = {
  // P1 luống hoa (spring, summer): the flower bed from bare soil to flowers in a vase
  'luong-hoa': [
    { start: { crop: { flowers: 0 } }, end: { crop: { flowers: 0 } } }, // Dọn cỏ chỗ luống hoa
    { start: { crop: { flowers: 0 } }, end: { crop: { flowers: 0 } } }, // Xới đất, tưới ướt
    { start: { crop: { flowers: 0 } }, end: { crop: { flowers: 1 } } }, // Gieo hạt hoa
    { start: { crop: { flowers: 1 } }, end: { crop: { flowers: 2 } } }, // Tưới, mầm nhú lên
    { start: { crop: { flowers: 3 } }, end: { crop: { flowers: 4 } } }, // Hoa nở, hái một bông cắm bình
  ],
  // P2 bí đỏ: the pumpkin bed (bed_3)
  'bi-do': [
    { start: { crop: { bed_3: 2 } }, end: { crop: { bed_3: 3 } } }, // Bấm ngọn dây bí
    { start: { crop: { bed_3: 3 } }, end: { crop: { bed_3: 4 } } }, // Kê trái bí lên rơm
    { start: { crop: { bed_3: 4 } }, end: { crop: { bed_3: 2 } } }, // Hái trái bí to nhất
    { start: {}, end: {} }, // Nấu canh bí
  ],
  // P3 lúa thành bánh (autumn): the wheat field, the sheaves on the line, the flour sack, the bread
  'lua-banh': [
    { start: { state: { wheat: 1 } }, end: { state: { wheat: 2 } } }, // Gặt lúa vàng
    { start: { state: { wheat: 2 } }, end: { state: { wheat: 3 } } }, // Phơi bó lúa
    { start: { state: { wheat: 3 } }, end: { state: { wheat: 4, flour: 1 } } }, // Xay lúa thành bột
    { start: { state: { flour: 1, bread: 0 } }, end: { state: { flour: 2, bread: 2 } } }, // Nhồi bột
    { start: { state: { bread: 2 } }, end: { state: { bread: 4, flour: 0 } } }, // Nướng bánh, chia vụn cho gà (the loaf on the table)
  ],
  // P4 khăn len (winter): the scarf on the desk, longer each day; done: on the peg by the door
  'khan-len': [
    { start: { state: { knit: 0 } }, end: { state: { knit: 0.3 } } }, // Đan đoạn khăn đầu
    { start: { state: { knit: 0.3 } }, end: { state: { knit: 0.6 } } }, // Khăn dài một nửa
    { start: { state: { knit: 0.6 } }, end: { state: { knit: 1 } } }, // Đan xong, buộc tua
    { start: { state: { knit: 1 } }, end: { state: { knit: 1 } } }, // Quàng khăn đi dạo
  ],
  // P5 mật ong (summer): a frame of comb out, a jar filled at the hive, the jars on the kitchen counter
  'mat-ong': [
    { start: { state: { honey: 0 } }, end: { state: { honey: 0 } } }, // Thăm tổ ong
    { start: { state: { honey: 1 } }, end: { state: { honey: 2 } } }, // Thu khung mật
    { start: { state: { honey: 2 } }, end: { state: { honey: 3 } } }, // Rót mật vào hũ, pha trà mật ong
  ],
};

export const JOB_STATES = {
  snowman: { start: { state: { snowman: 1 } }, end: { state: { snowman: 3 } } }, // (2 in the middle of it, by the app's clock)
};

function apply(stage, what) {
  if (!what) return false;
  for (const [bed, i] of Object.entries(what.crop || {})) stage.setCrop(bed, i);
  for (const [k, v] of Object.entries(what.state || {})) stage.setState(k, v);
  return true;
}
export function applyProjectStep(stage, projectId, day, when = 'start') {
  const step = PROJECT_STEPS[projectId]?.[day - 1];
  return step ? apply(stage, step[when]) : false;
}
export function applyJobState(stage, jobId, when = 'start') { return apply(stage, JOB_STATES[jobId]?.[when]); }

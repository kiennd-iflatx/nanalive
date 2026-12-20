// Motion strips (stage-motion): one row of 8 frames per motion, to see that it flows (character-lab.html?strip=walk,
// sit,stand,pick,arrive,jog,carry on the GPU, scripts/snap.js strip:… on the CPU). Each frame is a fresh Nana run
// from the start to that moment (the same run each time: rand fixed), then moved back to the middle of her cell.
import { sheetSet } from './sheets.js';
import { seatReach } from '../nana/nana.js';

// a run: what starts it (frame 0 = t 0), when the 8 frames are taken (s), the camera, a set, what she holds first
export const STRIPS = {
  // walking off, two and a half metres, stopping: the first steps, the even ones, the closing step
  walk: { label: 'đi', times: [0.2, 0.55, 0.9, 1.6, 2.6, 3.6, 4.2, 4.9], camYaw: 65, dist: 5.2, run: (n, t, i) => { if (i === 3) n.walkTo({ x: 0, z: 2.5 }, { speed: 0.6 }); } },
  // standing in front of a stool, then tea on it: her feet stay, her hips go back onto the seat; the cup comes out
  sit: { label: 'ngồi xuống', set: 'stool', front: true, times: [0.05, 0.3, 0.5, 0.7, 0.9, 1.15, 1.5, 2.2], camYaw: 75, run: (n, t, i) => { if (i === 0) n.actor.act('home_tea'); } },
  // sitting with tea, then sweeping: up off the stool (feet staying), one step out, the cup in, the broom out
  stand: { label: 'đứng lên', set: 'stool', front: true, times: [0.1, 0.35, 0.6, 0.85, 1.2, 1.6, 2.1, 2.8], camYaw: 75, before: (n) => n.actor.act('home_tea'), beforeSecs: 3, run: (n, t, i) => { if (i === 0) n.actor.act('life_sweep'); } },
  // coming to a spot and turning to face back: the last steps, the closing step, the turn round the planted foot
  arrive: { label: 'tới nơi', times: [1.4, 1.9, 2.3, 2.6, 2.9, 3.3, 3.8, 4.6], camYaw: 40, dist: 5, run: (n, t, i) => { if (i === 0) n.walkTo({ x: 0, z: 1.2, facing: Math.PI }, { speed: 0.6 }); } },
  // a jog: a stride in 8 frames, once she is up to speed (the flight between the feet)
  jog: { label: 'chạy', times: [1.6, 1.68, 1.76, 1.84, 1.92, 2.0, 2.08, 2.16], camYaw: 90, dist: 5, run: (n, t, i) => { if (i === 0) n.walkTo({ x: 0, z: 9 }, { speed: 2.0 }); } },
  // walking with a tray: both hands keep it level, the arms do not swing
  carry: { label: 'bê khay đi', times: [0.4, 0.8, 1.2, 1.6, 2.0, 2.4, 2.8, 3.6], camYaw: 60, dist: 5, before: (n) => { n.hold('tray'); n.model.props.settle(); }, beforeSecs: 0.1, run: (n, t, i) => { if (i === 0) n.walkTo({ x: 0, z: 2.5 }, { speed: 0.6 }); } },
  // humming a song (brain-requests2, life_hum): the sway, the eyes closed, the round mouth, the notes rising
  hum: { label: 'ngân nga hát', times: [0.3, 0.9, 1.5, 2.1, 2.7, 3.3, 3.9, 4.5], camYaw: 20, dist: 3.4, run: (n, t, i) => { if (i === 0) n.actor.act('life_hum'); } },
  // stirring with the ladle, then sweeping: the ladle goes into her hand, the broom comes out (the hand dips)
  pick: { label: 'đổi đồ cầm', times: [0.0, 0.08, 0.16, 0.24, 0.32, 0.4, 0.5, 0.75], camYaw: 35, dist: 3.6, before: (n) => n.actor.act('home_stir'), beforeSecs: 2.5, run: (n, t, i) => { if (i === 0) n.actor.act('life_sweep'); } },
};

const DT = 1 / 30;
// let the acts' promise steps run between frames (as the browser does between animation frames)
const flush = async () => { for (let k = 0; k < 6; k += 1) await null; };

// -> [{ label, nana, camYaw, dist }] (8), each Nana posed at its moment
export async function stripItems(createNana, name, { look = 'ranger' } = {}) {
  const S = STRIPS[name];
  if (!S) throw new Error(`no strip "${name}": ${Object.keys(STRIPS).join(' ')}`);
  const out = [];
  for (const t of S.times) {
    const nana = createNana({ look, rand: () => 0.5 });
    if (S.set) { const st = sheetSet(S.set); nana.sheetSet = st.group; Object.assign(nana.hooks, st.hooks); }
    if (S.front) nana.position.z = seatReach('sit_down'); // (stage-motion2: standing in front of the seat, where her feet will be)
    if (S.before) { S.before(nana); for (let i = 0; i < Math.round(S.beforeSecs / DT); i += 1) { await flush(); nana.update(DT); } }
    const n = Math.round(t / DT);
    for (let i = 0; i <= n; i += 1) { S.run(nana, i * DT, i); await flush(); nana.update(DT); }
    nana.model.face.blinking = false; nana.model.face.refresh();
    // (in her cell's middle; the set stays where it was, under her seat)
    if (!S.set) { nana.position.x = 0; nana.position.z = 0; }
    out.push({ label: `${S.label} ${t.toFixed(2)} s`, nana, camYaw: S.camYaw, dist: S.dist, fov: 26 });
  }
  return out;
}

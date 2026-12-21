// (owner 21/12: English is the main, big line everywhere) One live day of the brain, fast-forward, everything on: visitors, polls,
// picks, incidents, donations, the wardrobe, go-to-place, the home's things, study, stories, animal names, holiday jobs (the date
// is in Christmas), rain and snow, a call at night, a page reload; and a mock mind that words titles, lines and cards in Vietnamese
// and forgets the English in some answers. Every command that reaches the page is checked (src/i18n-guard.js gapsOf).
// Used by english-first.test.js.
import { makeSim, CostedMind } from '../src/scene/sim.js';
import { vnHourAt } from '../src/bt/clock.js';
import { gapsOf } from '../src/i18n-guard.js';
import { MAP, HOME_THINGS } from './home-things-data.js';

const VN = (y, mo, d, h, mi = 0) => Date.UTC(y, mo - 1, d, h - 7, mi);
const TITLES = [['Nana đang pha trà nghỉ tay', 'Nana is making tea for a break'], ['Nana đang hái rau trong vườn', null], ['Nana đang thong thả dọn góc nhà', 'Nana is slowly tidying a corner'], ['Nana dang nau canh bi nong', null], ['Nana đang lo cho đàn gà', '  ']];
const OPENS = [['Để Nana làm việc này cho ấm nhà nha.', null], ['Trời đẹp vầy mà ngồi không thì uổng ghê.', 'Such a pretty day, it would be a waste to just sit.']];

/** The model that forgets: a Vietnamese title / card / line every time, its English only now and then. */
export class ForgetfulMind extends CostedMind {
  constructor(cfg, o) { super(cfg, o); this.n = 0; this.asked = []; }
  async direct(input) {
    const r = await super.direct(input); if (!r.data) return r;
    this.n += 1; this.asked.push(input);
    const [vi, en] = TITLES[this.n % TITLES.length]; const [o, oEn] = OPENS[this.n % OPENS.length];
    if (input.trigger === 'next') return { ...r, data: { ...r.data, title: vi, titleEn: en, say: this.n % 3 ? null : o, sayEn: this.n % 3 ? null : oEn, close: this.n % 4 ? null : 'Xong việc này rồi, nghỉ tay chút nha.', closeEn: null } };
    return { ...r, data: { ...r.data, sayEn: this.n % 2 ? 'Here you go~' : null } };
  }
  async decide(input) { const r = await super.decide(input); if (!r.data) return r; this.n += 1; const [vi, en] = TITLES[this.n % TITLES.length]; return { ...r, data: { ...r.data, title: vi, titleEn: en } }; }
}

const vi = [
  'chào Nana', 'Nana đang làm gì vậy?', 'Nana múa đi', 'ghi công thức canh bí đi', 'chọn đáp án A B C hay D đây Nana', 'mặc áo mưa đi', 'ra vườn đi', 'đi xích đu đi', 'tạo bình chọn: phở, bún bò, cơm tấm',
  'hôm nay sinh nhật mình nè', 'kể chuyện đi', 'cưỡi chó đi', 'đặt tên bé bò là Mơ nha', 'nấu canh chua cá lóc đi', 'Nana dễ thương quá', 'đổi nón khác đi', 'học cùng Nana đi', 'cho gà ăn đi', 'hôm nay ăn gì bây giờ', 'cảm ơn Nana nha', 'nhảy điệu gà đi',
  'cách trồng cà rốt', 'bình chọn đi', 'vuốt mèo đi', 'đan khăn cho mình đi', 'Nana ơi mình buồn quá', 'vào nhà đi', 'pha trà gừng đi',
];
const en = [
  'hello Nana', 'what are you doing?', 'dance please', 'can you go on the swing please', 'go to the garden', 'make a poll: tea or coffee or milk', 'wear a straw hat please', 'tell me a story', 'how do you make pumpkin soup?', 'thank you Nana, you are so cute',
  'cook some soup please', 'it is my birthday today', 'pet the cat please', 'read a book please', 'good night Nana', 'go to the pond', '!hug', 'ride the dog please',
];
const VI_WHO = ['Bin', 'Mai', 'Tú', 'Kha', 'Hương']; const EN_WHO = ['Tom', 'Lily', 'Kai'];

/** -> { sim, gaps: [{ at, op, field, text }], count: { op: n } } */
export async function runDay({ seed = 1, hours = 24, stepMs = 500, mind = (cfg) => new ForgetfulMind(cfg, { seed }) } = {}) {
  const start = VN(2026, 12, 21, 5, 0);
  const sim = makeSim({ layer: 'bt', mind, seed, stepMs, start, cfgOverrides: { live: { enabled: true }, visitors: { enabled: true }, donate: { enabled: true } } });
  const L = sim.brain.bt;
  await sim.start();
  const page = () => sim.send({ t: 'state', place: 'home', hour: sim.hour(), weather: sim.weather, spot: sim.spot, people: [], spots: MAP(), things: HOME_THINGS });
  page();
  const inc = Object.keys(L.live.incidents.D.incidents || {});
  let k = seed;
  for (let m = 0; m < hours * 60; m += 10) {
    const h = vnHourAt(sim.now());
    sim.weather = (h >= 14 && h < 15) || (h >= 2 && h < 2.5) ? 'rain' : h >= 16 && h < 17 ? 'snow' : 'clear';
    k += 1;
    if (h >= 6 && h < 23.5) {
      if (m % 30 === 0) sim.chat(EN_WHO[k % 3], en[Math.floor(k / 3) % en.length]);
      else if (m % 30 === 10) sim.chat(VI_WHO[k % 5], vi[Math.floor(k / 2) % vi.length]);
    } else if (m % 60 === 20) sim.chat(k % 2 ? 'Tom' : 'Bin', k % 2 ? 'are you sleeping Nana?' : 'Nana ơi ngủ chưa');
    if (m % 90 === 40) { const it = L.live.polls.pickItem(sim.now()); if (it && !L.live.polls.isOn() && !L.asleep()) L.live.polls.startItem(it, sim.now()); }
    if (m % 120 === 60 && !L.asleep() && inc.length) L.live.incidents.start(inc[(m / 120 + seed) % inc.length | 0], sim.now(), inc[(m / 120 + seed) % inc.length | 0] === 'fish_catch' ? { size: 'small' } : {});
    if (m % 240 === 90) sim.send({ t: 'event', kind: 'donate', from: k % 2 ? 'Kha' : 'Tom', amount: [20000, 60000, 250000][k % 3], currency: 'VND', text: k % 2 ? 'cho Nana nè #nau canh bí' : 'for you Nana', src: 'dev' });
    if (m === 8 * 60) { sim.send({ t: 'hello', who: 'nana' }); page(); }
    await sim.advance(10 * 60e3);
  }
  const names = [...VI_WHO, ...EN_WHO, 'Mơ'];
  const gaps = []; const count = {};
  for (const { at, cmd } of sim.out) { count[cmd.op] = (count[cmd.op] || 0) + 1; for (const g of gapsOf(cmd, { names })) gaps.push({ at, op: cmd.op, ...g }); }
  return { sim, L, gaps, count };
}

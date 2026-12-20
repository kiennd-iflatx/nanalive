// Mock mind: fixed lines + simple rules, so the whole loop runs offline (no key, --mock,
// over budget, or a failed call). Deterministic with a seed.
import { seededRandom, normalize } from '../util.js';

const L = {
  vi: {
    greet: ['Chào {name} nè! Ghé nhà Nana chơi hả?', 'A, {name} tới rồi! Nana vui ghê~', 'Chào {name}, ngồi chơi với Nana xíu nha.'],
    hello: ['Chào {name}! Nana đang {doing} nè.', 'Hi {name}~ hôm nay bạn sao rồi á?', 'Chào {name} nha, Nana nghe nè!'],
    ai: ['Nana là nhân vật AI sống trong game thôi á, nhưng Nana vui thật khi {name} ghé chơi nha~'],
    romance: ['Hihi, Nana chỉ làm bạn hàng xóm vui vẻ thôi nha {name}. Bạn thích con vật nào nhất?'],
    generic: ['Ừa ừa, Nana nghe nè {name}!', 'Hay ghê á {name}~', '{name} nói làm Nana cười nè hihi.', 'Vậy hả {name}? Kể Nana nghe thêm đi~'],
    many: ['Chào cả nhà {names}! Nana đọc hết nè~'],
    rain: ['Trời mưa rồi… Nana pha trà ngồi nghe mưa nha.', 'Mưa lộp độp trên mái, thích ghê á.'],
    sun: ['Trời tạnh rồi nè, ra vườn thôi~'],
    lost: ['Huhu thua mất rồi… lần sau Nana cố hơn.'],
    won: ['Yay! Nana thắng rồi nè!'],
    targeted: ['Ơ, ai đang nhắm Nana đó?!'],
    start: ['Nana dậy rồi nè, chào mọi người~'],
  },
  en: {
    greet: ['Hi {name}! Welcome to my little cabin~'],
    hello: ['Hi {name}! I\'m {doing} right now.', 'Hello {name}~ how is your day?'],
    ai: ['I\'m an AI character living in this game, but I\'m really happy you came by, {name}~'],
    romance: ['Hehe, I\'m just your friendly neighbour, {name}. What\'s your favourite animal?'],
    generic: ['Hehe, I hear you {name}!', 'Oh really, {name}? Tell me more~', 'That\'s lovely, {name}!'],
    many: ['Hi everyone, {names}! I\'m reading everything~'],
  },
};

const ROUTINE = [
  { from: 5, to: 9, act: 'life_feed_hens', doing: 'cho gà ăn sáng', en: 'feeding the hens' },
  { from: 9, to: 11, act: 'life_water', doing: 'tưới rau', en: 'watering the garden' },
  { from: 11, to: 13, act: 'life_cook', doing: 'nấu bữa trưa', en: 'cooking lunch' },
  { from: 13, to: 16, act: 'life_read', doing: 'đọc sách', en: 'reading' },
  { from: 16, to: 18, act: 'life_sweep', doing: 'quét sân', en: 'sweeping the yard' },
  { from: 18, to: 20, act: 'life_stir', doing: 'nấu bữa tối', en: 'cooking dinner' },
  { from: 20, to: 22, act: 'life_write', doing: 'viết nhật ký', en: 'writing her diary' },
  { from: 22, to: 29, act: 'life_yawn', doing: 'chuẩn bị đi ngủ', en: 'getting ready for bed' },
];

const isRain = (w) => /rain|storm|mua|mưa|drizzle/i.test(w || '');

export function routineFor(hour = 12, weather = '') {
  if (isRain(weather) && hour >= 6 && hour < 22) return { act: 'life_sit_porch', doing: 'ngồi hiên ngắm mưa', en: 'watching the rain' };
  const h = hour < 5 ? hour + 24 : hour;
  return ROUTINE.find((r) => h >= r.from && h < r.to) || ROUTINE[ROUTINE.length - 1];
}

export class MockMind {
  constructor(cfg, { seed = 7 } = {}) {
    this.kind = 'mock';
    this.cfg = cfg;
    this.rand = seededRandom(seed);
  }

  pick(lang, key, vars = {}) {
    const arr = (L[lang] && L[lang][key]) || L.vi[key];
    let s = arr[Math.floor(this.rand() * arr.length)];
    for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, v);
    return s;
  }

  async think(input) {
    const t0 = Date.now();
    const cmds = [];
    const s = input.state || {};
    const hour = typeof s.hour === 'number' ? s.hour : 12;
    const routine = routineFor(hour, s.weather);
    const say = (text) => cmds.push({ op: 'say', text });
    const r = new Set(input.reasons || []);

    if (input.chat?.length) {
      const names = [...new Set(input.chat.map((c) => c.from))];
      if (names.length >= 3) say(this.pick('vi', 'many', { names: names.slice(0, 4).join(', ') }));
      for (const c of input.chat) {
        if (cmds.filter((x) => x.op === 'say').length >= 2) break;
        const n = normalize(c.text);
        const lang = c.lang || 'vi';
        let key = 'generic';
        if (/\b(ai|bot|robot)\b|người thật|nguoi that|are you (real|human)/.test(n)) key = 'ai';
        else if (/người yêu|nguoi yeu|yêu nana|girlfriend|date me|marry/.test(n)) key = 'romance';
        else if (/^(chào|chao|hi|hello|hey|xin chào|alo)\b/.test(n)) key = 'hello';
        say(this.pick(lang, key, { name: c.from, doing: lang === 'en' ? routine.en : routine.doing }));
      }
      cmds.push({ op: 'face', name: 'happy', sec: 6 });
      if (this.rand() < 0.4) cmds.push({ op: 'act', name: 'life_clap', sec: 3 });
    } else if (r.has('khia')) {
      const ev = [...(input.events || [])].reverse().find((e) => e.kind === 'khia');
      const what = ev?.what || 'targeted';
      if (what === 'lost') { say(this.pick('vi', 'lost')); cmds.push({ op: 'face', name: 'sad' }, { op: 'act', name: 'life_sulk', sec: 6 }); }
      else if (what === 'won') { say(this.pick('vi', 'won')); cmds.push({ op: 'face', name: 'happy' }, { op: 'act', name: 'life_dance', sec: 6 }); }
      else { say(this.pick('vi', 'targeted')); cmds.push({ op: 'face', name: 'scared', sec: 4 }); }
    } else if (r.has('visitor')) {
      const ev = [...(input.events || [])].reverse().find((e) => e.kind === 'visitor' || e.kind === 'near');
      const name = ev?.who?.name || 'bạn';
      say(this.pick('vi', 'greet', { name }));
      cmds.push({ op: 'face', name: 'happy', sec: 5 }, { op: 'act', name: 'life_clap', sec: 3 });
    } else if (r.has('weather')) {
      const ev = [...(input.events || [])].reverse().find((e) => e.kind === 'weather');
      const rain = isRain(ev?.to);
      say(this.pick('vi', rain ? 'rain' : 'sun'));
      cmds.push({ op: 'music', name: 'auto' }, { op: 'activity', text: routine.doing }, { op: 'act', name: routine.act, sec: 12 });
    } else {
      // start / idle / tick: live the routine.
      if (r.has('start')) { say(this.pick('vi', 'start')); cmds.push({ op: 'music', name: 'auto' }); }
      cmds.push({ op: 'activity', text: routine.doing }, { op: 'face', name: input.mood?.face || 'neutral' }, { op: 'act', name: routine.act, sec: 12 });
      if (r.has('tick') && routine.act === 'life_water' && this.rand() < 0.5) cmds.push({ op: 'project', name: 'luong-hoa', text: 'Tưới đất cho mềm' });
    }
    return { commands: cmds, usage: null, model: 'mock', ms: Date.now() - t0 };
  }

  // Brain v2 "next job" offline: one of the code's best three candidates by score, no lines (the trees' own lines).
  async decide(input) {
    const best = (input.candidates || []).slice(0, 3);
    const sum = best.reduce((s, x) => s + Math.max(0, x.score || 0), 0);
    let r = this.rand() * sum;
    const c = best.find((x) => (r -= Math.max(0, x.score || 0)) < 0) || best[0];
    return { data: c ? { pick: c.id, topic: c.topic || null, title: null, open: null, close: null, why: 'mock: best score' } : null, usage: null, model: 'mock', ms: 0 };
  }

  // (brain-decide) the director offline, with a script (the "mock AI" of the exam and of bt-sim): the next job as decide;
  // an ask by a few rules (ôm gà: to the coop, a hug; bơi: she cannot, to the pond's edge instead; leo cây: no, the
  // garden instead…; anything else: can't, a wave and a warm line); a moment: its own skill; rain / snow: a look out.
  async direct(input) {
    const t0 = Date.now();
    const out = (data) => ({ data, usage: null, model: 'mock', ms: Date.now() - t0 });
    const S = (o) => ({ kind: o.go ? 'go' : o.act ? 'act' : o.sticker ? 'sticker' : o.moment ? 'moment' : o.face ? 'face' : 'say', go: null, act: null, sec: null, face: null, sticker: null, moment: null, key: null, text: null, item: null, ...o });
    const plan = (o) => ({ can: true, why: '', instead: null, say: null, card: null, steps: [], job: null, topic: null, title: null, close: null, remember: [], type: null, ...o });
    const who = input.who || 'bạn';
    if (input.trigger === 'next') {
      const d = (await this.decide({ candidates: input.candidates || [] })).data;
      return out(d ? plan({ job: d.pick, topic: d.topic, why: 'mock: best score' }) : null);
    }
    if (input.trigger === 'moment') {
      const m = { birthday: 'cake', exam: 'clap', sad: 'tea', thanks: 'thanks', donate: 'thanks' }[input.moment] || 'wave';
      const line = { birthday: `Chúc mừng sinh nhật ${who}! Nana thắp nến nè~`, exam: `Giỏi quá ${who} ơi! Nana vỗ tay nè!`, sad: `Nana nghe nè ${who}, uống tách trà ấm nha.`, thanks: `Nana cảm ơn ${who} nhiều lắm~`, donate: `Cảm ơn ${who} đã ủng hộ Nana nha!` }[input.moment] || `Nana nghe nè ${who}~`;
      return out(plan({ say: line, steps: [S({ moment: m })], card: `Nana mừng cho ${who}`, remember: input.moment === 'birthday' ? [{ who: input.names?.[0] || who, text: 'thích bánh kem' }] : [] }));
    }
    if (input.trigger === 'rain' || input.trigger === 'snow') return out(plan({ steps: [S({ sticker: input.trigger === 'rain' ? 'startled' : 'happy' })], say: input.trigger === 'rain' ? 'Ơ mưa rồi kìa, mát ghê~' : 'Tuyết rơi rồi nè, đẹp quá~' }));
    if (input.trigger === 'visitor' || input.trigger === 'donate') return out(plan({ steps: [S({ moment: input.trigger === 'donate' ? 'thanks' : 'wave' })], say: input.trigger === 'donate' ? `Cảm ơn ${who} nhiều nha~` : `Chào ${who} nè~` }));
    const t = String(input.text || '').toLowerCase();
    if (/ôm.*gà|bế.*gà/.test(t)) return out(plan({ type: 'om-ga', say: `Để Nana ra chuồng ôm bé gà cho ${who} nha~`, card: `Nana ôm gà cho ${who}`, steps: [S({ moment: 'hug_hen' })] }));
    if (/ôm.*mèo|bế.*mèo/.test(t)) return out(plan({ type: 'om-meo', say: `Mèo ơi lại đây nè~`, steps: [S({ act: 'life_hug_pet', sec: 6, face: 'love' }), S({ sticker: 'loving' })] }));
    if (/bơi/.test(t)) return out(plan({ can: false, why: 'Nana không biết bơi, ao sâu', instead: 'ra bờ ao ngắm cá', type: 'di-boi', say: `Nana không biết bơi đâu ${who} ơi, ra bờ ao ngắm cá thôi nha~`, card: 'Nana ra bờ ao ngắm cá', steps: [S({ moment: 'pond' })] }));
    if (/leo|trèo/.test(t)) return out(plan({ can: false, why: 'cây cao, không an toàn', instead: 'ngắm cây từ dưới', type: 'leo-cay', say: `Cây cao lắm ${who} ơi, Nana đứng dưới ngắm thôi nha~`, steps: [S({ go: 'garden' }), S({ act: 'home_look', sec: 5 })] }));
    if (/hoa/.test(t)) return out(plan({ type: 'hai-hoa', say: `Nana hái hoa tặng ${who} nè~`, steps: [S({ moment: 'flower' })] }));
    if (/vẽ/.test(t)) return out(plan({ type: 've', say: `Để Nana vẽ cho ${who} nha~`, card: `Nana vẽ cho ${who}`, steps: [S({ go: 'desk' }), S({ act: 'life_write', sec: 10, face: 'happy' }), S({ sticker: 'happy' })] }));
    if (/kể chuyện|kể/.test(t)) return out(plan({ type: 'ke-chuyen', say: `Ngồi đây nghe Nana kể nha ${who}~`, steps: [S({ act: 'sit_chair', sec: 8 }), S({ sticker: 'happy' })] }));
    if (/bay|lái|cưỡi/.test(t)) return out(plan({ can: false, why: 'không có ở nhà', instead: 'vẫy tay', type: 'bay', say: `Hihi cái đó Nana chịu thôi ${who} ơi~`, steps: [S({ moment: 'wave' })] }));
    if (/hát/.test(t)) return out(plan({ type: 'hat', steps: [S({ moment: 'hum' })], say: `Nana ngân cho ${who} nghe nè~` }));
    return out(plan({ can: false, why: 'mock: chưa biết làm', instead: 'vẫy tay', type: null, say: `Cái đó Nana chưa làm được đâu ${who}, Nana vẫy tay nè~`, steps: [S({ moment: 'wave' })] }));
  }

  // Brain v2: the diary line offline.
  async diary(input) {
    const did = (input.jobs || []).slice(-2).map((t) => t.toLowerCase());
    return { data: { line: `Hôm nay Nana ${did.length ? did.join(' rồi ') : 'sống chậm'}, vui ghê.` }, usage: null, model: 'mock', ms: 0 };
  }

  async reflect({ day }) {
    return { data: { summary: `Hôm nay (${day}) Nana sống chậm, chăm gà, chăm vườn và trò chuyện với mọi người.`, people: [], home: [], projects: [], plans: [] }, usage: null, model: 'mock', ms: 0 };
  }
}

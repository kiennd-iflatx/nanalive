// brain-requests: what a viewer's line is, when code knows it well enough to answer by itself (no model, at once):
// a laugh or emoji (a face, no words), thanks, goodbye, good night, how are you, a compliment, a feeling (sad, bored,
// tired: a soft face and a kind word), a question about her or the moment (the time, the weather, what she is doing,
// her age, her home, a sweetheart, whether she has eaten, her phone or name), a call with nothing in it ("Nana ơi"),
// a mild insult (rude: the §5.3 way), and a request for something her home does not have (swim, drive…: a soft no and
// what she can do instead). Everything else (real questions, chatter) goes on to the model as before.
// Matching is done on the line without its accents too, so teencode works ("an com chua", "nana oiii").
import { normalize } from '../util.js';
import { petsAnswer } from './home-facts.js';

/** The line lower-case without accents (đ -> d), spaces squeezed. */
export const plain = (s) => normalize(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/\s+/g, ' ').trim();
const has = (p, re) => re.test(` ${p} `);
const W = (s) => new RegExp(`[^a-z0-9](${s})[^a-z0-9]`); // (a whole word or phrase of the plain line)

const LAUGH = /^((h[aeiou]|hj|k|=|:|x)+[)d]*|lo+l|lmao|kk+|=+\)+|:+\)+|:d+|xd+|\^\^)[\s!.~]*$/;
const CALL = /^(chi |be |ban )?nana( oi+| ui+| a+| oiii+| nha)?[\s!.~?]*$/;
const ASKS = /(\?| (a|ha|hả|khong|ko|chua|hong|hem|ne|vay|sao|the nao|nhi|raining) [\s!.~]*$)/; // (a weather line that asks, not one that says)
const POLITE_END = / (di+|nha+|nhe+|nhe|nha|giup|dum|gium|duoc khong|dc ko|di ma|please|pls)[\s!.~]*$/;

// rude without the blocked list's words: a mild insult to her (no face, no repeat, §5.3)
// (with its accents: 'điên' is not 'điện', 'ngu' is not 'ngủ'; plain only where it cannot be read another way)
export const INSULT_VI = /(^|[^\p{L}])(ngu|đồ ngu|ngốc|khùng|điên|dở hơi|óc chó|xấu xí|xấu quá|xấu hoắc|vô duyên|nhảm|câm|cút)([^\p{L}]|$)/u;
export const INSULT = W('do ngu|oc cho|stupid|idiot|ugly|dumb|shut up');

// requests her home cannot do -> what she can do instead
const CANT = [
  [W('di boi|boi|tam bien|lan'), 'ra ao ngắm cá'],
  [W('lai xe|lai oto|lai o to|di xe|chay xe|drive'), 'đi dạo quanh vườn'],
  [W('di cho|di sieu thi|mua sam|shopping'), 'ra vườn hái rau'],
  [W('choi game|game|da bong|da banh|choi bong'), 'chơi với bé mèo'],
  [W('di hoc|di lam|lam bai tap|hoc bai'), 'đọc sách'],
  [W('bay|nhay du|leo nui'), 'lên đồi ngắm trời'],
  [W('nau mi|an mi|order|ship|goi do an'), 'nấu món ngon'],
];

/**
 * -> null (not one of these) or { kind, … }. kind: laugh, thanks, bye, night, how, compliment, feel (mood: sad | bored
 * | tired), fact (what: time | weather | doing | age | home | love | ate | contact | name), call, insult, cant (alt).
 * A request (parseRequest) is checked before this (scene/attention.js); a greeting too.
 */
export function understand(text) {
  const raw = String(text || '');
  const p = plain(raw);
  if (!/[a-z0-9]/.test(p)) return raw.trim() ? { kind: 'laugh', emoji: true } : null; // (emoji, hearts, punctuation only)
  if (LAUGH.test(p)) return { kind: 'laugh' };
  if (has(p, INSULT) || INSULT_VI.test(normalize(raw))) return { kind: 'insult' };
  if (has(p, W('cam on|camon|thank you|thanks|thank|thx|tks|ty'))) return { kind: 'thanks' };
  if (has(p, W('ngu ngon|good night|goodnight|chuc ngu ngon|di ngu day|ngu thoi|gn'))) return { kind: 'night' };
  if (has(p, W('tam biet|bye|bai bai|bye bye|goodbye|good bye|bb|pp|di day|out day|ve day|off day|hen gap lai|see you'))) return { kind: 'bye' };
  if (has(p, W('buon chan|chan qua|chan ghe|chan that|chan qua di|chan wa|boring|so bored|bored'))) return { kind: 'feel', mood: 'bored' };
  if (has(p, W('buon|co don|khoc|that tinh|bi la|bi mang|ap luc|stress|tuyet vong|sad|lonely|nho nha'))) return { kind: 'feel', mood: 'sad' };
  if (has(p, W('met|met qua|met moi|ba mat|kiet suc|buon ngu|tired|exhausted'))) return { kind: 'feel', mood: 'tired' };
  if (has(p, W('may gio|gio roi|bay gio la may|what time'))) return { kind: 'fact', what: 'time' };
  if (has(p, W('troi mua|mua khong|mua a|co mua|con mua|troi nang|troi dep|troi lanh|troi nong|thoi tiet|weather|is it raining')) && ASKS.test(` ${p} `)) return { kind: 'fact', what: 'weather' };
  if (has(p, W('dang lam gi|lam gi vay|lam gi do|lam gi the|hom nay lam gi|nay lam gi|dang lam chi|lam chi vay|what are you doing|whatcha doing'))) return { kind: 'fact', what: 'doing' };
  if (has(p, W('may tuoi|bao nhieu tuoi|nhieu tuoi|how old|tuoi gi'))) return { kind: 'fact', what: 'age' };
  if (has(p, W('nguoi yeu|ny chua|co ny|boyfriend|girlfriend|crush'))) return { kind: 'fact', what: 'love' };
  if (has(p, W('nha o dau|song o dau|o dau vay|o dau the|que o dau|where do you live|where are you'))) return { kind: 'fact', what: 'home' };
  if (has(p, W('thu cung|nhung con gi|co con gi|con gi o nha|con vat|dong vat|nuoi (con|cho|meo)|co (nuoi )?(cho|cun|meo|shiba|pug)|nha co (cho|meo|cun)|pet|pets|your pet|do you have a (dog|cat)|co thu'))) return { kind: 'fact', what: 'pets', p };
  if (has(p, W('an com chua|an chua|an gi chua|an sang chua|an trua chua|an toi chua|da an|have you eaten'))) return { kind: 'fact', what: 'ate' };
  if (has(p, W('sdt|so dien thoai|so dt|zalo|facebook|fb|insta|instagram|tiktok|phone number|email'))) return { kind: 'fact', what: 'contact' };
  if (has(p, W('ten gi|ten la gi|your name|ban ten'))) return { kind: 'fact', what: 'name' };
  if (has(p, W('how are you|khoe khong|khoe ko|co khoe|khoe hong|on khong|sao roi|the nao roi|how r u'))) return { kind: 'how' };
  if (has(p, W('xinh|de thuong|dang yeu|cute|nana dep|dep qua nana|ban dep|gioi qua|gioi ghe|ngoan|iu nana|yeu nana|thuong nana|love you|love nana|i love|thich nana'))) return { kind: 'compliment' };
  if (CALL.test(p)) return { kind: 'call' };
  if (POLITE_END.test(` ${p}`)) { for (const [re, alt] of CANT) if (has(p, re)) return { kind: 'cant', alt }; }
  return null;
}

const pick = (arr, rand) => arr[Math.floor(rand() * arr.length) % arr.length];
const fill = (s, v) => Object.entries(v).reduce((a, [k, x]) => a.replaceAll(`{${k}}`, x ?? ''), s);
const partOf = (h) => (h >= 5 && h < 11 ? 'sáng' : h >= 11 && h < 13.5 ? 'trưa' : h >= 13.5 && h < 18 ? 'chiều' : h >= 18 && h < 22 ? 'tối' : 'khuya');
const clock = (h) => { const H = Math.floor(h); const m = Math.round((h - H) * 60 / 5) * 5; const hh = ((H + (m === 60 ? 1 : 0)) % 24); const h12 = hh % 12 === 0 ? 12 : hh % 12; return `${h12} giờ${m && m !== 60 ? ` ${m}` : ''} ${partOf(hh + 0.01)}`; };

export const LINES = {
  thanks: ['Hihi không có gì nè {who}~', 'Dạ, Nana cảm ơn {who} ghé chơi nha~'],
  thanksEn: ['You\'re welcome, {who}~', 'Anytime, {who}! The ducks give you a round of applause.'],
  bye: ['Tạm biệt {who} nha, mai ghé Nana chơi nữa nè~', 'Bye {who}, đi đường cẩn thận nha~'],
  byeEn: ['Bye bye {who}, come back soon~'],
  night: ['{who} ngủ ngon nha, mơ đẹp nè~', 'Chúc {who} ngủ ngon nha~'],
  nightEn: ['Good night {who}, sweet dreams~'],
  how: ['Nana khỏe nè, đang {doing} á. {who} hôm nay sao rồi?', 'Nana ổn lắm nè {who}, còn bạn thì sao?'],
  howEn: ['I\'m good, {who}! Just {doingEn}~ How about you?', 'Doing great, {who}! My battery\'s at 100%, the cat\'s at 2%.'],
  compliment: ['Hihi {who} nói làm Nana ngại ghê~', 'Cảm ơn {who} nha, Nana vui lắm á~'],
  complimentEn: ['Aww, thank you {who}~', 'Oh my, {who}, now I\'m confident enough to go fishing. The fish never believe in me though.'],
  sad: ['Thương {who} ghê. Ngồi đây với Nana xíu nha, uống miếng trà cho ấm.', 'Nana nghe nè {who}. Hôm nay cứ chậm lại chút cũng được nha.'],
  bored: ['Chán hả {who}? Coi Nana {doing} đi, kịch tính hơn phim đó.', 'Hay {who} kể Nana nghe chuyện gì vui đi, Nana nghe nè.'],
  tired: ['{who} mệt rồi thì nghỉ xíu nha, uống miếng nước nè.', 'Vất vả cho {who} rồi, thả lỏng chút nha~'],
  sadEn: ['I\'m here, {who}. Take it slow today, okay?'],
  time: ['Ở nhà Nana đang {clock} nè {who}.'],
  timeEn: ['It\'s {clockEn} here at Nana\'s, {who}.'],
  weatherRain: ['Ừa đang mưa nè {who}, lộp độp trên mái nghe vui tai lắm.'],
  weatherSnow: ['Tuyết đang rơi nè {who}, ngoài sân trắng hết rồi.'],
  weatherClear: ['Không mưa đâu {who}, trời {part} nay dễ chịu lắm.'],
  weatherSnowYard: ['Không mưa không tuyết đâu {who}, mà sân còn phủ tuyết trắng xóa nè, đẹp lắm.'],
  weatherRainEn: ['Yes it\'s raining, {who}, the drops on the roof sound lovely.'],
  weatherSnowEn: ['Snow is falling, {who}, the yard is all white.'],
  weatherClearEn: ['No rain, {who}, the weather is lovely this {part}.'],
  weatherSnowYardEn: ['No rain or snow now, {who}, but the yard is still covered in white. So pretty.'],
  doing: ['Nana đang {doing} nè {who}!', 'Nana đang {doing} nè {who}. Chưa ai cảm ơn, mà Nana cảm nhận được vibe biết ơn rồi.'],
  doingNone: ['Nana đang nghĩ xem làm gì tiếp nè {who}.'],
  doingEn: ['I\'m {doingEn}, {who}!'],
  doingNoneEn: ['Deciding what to do next, {who}. Big boss decisions.'],
  // (owner 20/12) the age joke names her maker (an origin question): lão kiennd, the useless old man
  age: ['18 tuổi nè {who}! Còn tuổi lão kiennd thì cấm Nana nói, chỉ biết là gấp mấy lần.', 'Nana 18 tuổi nè {who}. Tuổi của cây chổi thì Nana không dám hỏi.'],
  ageEn: ['I\'m 18, {who}! kiennd\'s age is classified. All I know is it\'s a few times mine.', 'I\'m 18, {who}. The broom\'s age? I\'d never dare ask.'],
  home: ['Nhà Nana là căn nhà gỗ với cái sân rộng này nè {who}, có vườn rau, ao vịt, đàn gà, bé mèo với bé chó.'],
  pets: ['{pets}'],
  love: ['Nana chưa có đâu {who}, có bé mèo, bé chó với đàn gà là vui rồi hihi.', 'Chưa có đâu {who}, Nana ký hợp đồng trọn đời với cây chổi rồi hihi.'],
  loveEn: ['Not yet, {who}. I signed a lifetime contract with my broom, hehe.'],
  ateYes: ['Nana ăn rồi nè {who}, còn bạn ăn chưa?', 'Ăn rồi nè {who}, no căng như bé capybara. Bạn ăn chưa?'],
  ateYesEn: ['Ate already, {who}! Full like a capybara. Did you eat?'],
  ateNot: ['Chưa nè {who}, lát nữa Nana nấu ăn á. Bạn ăn chưa?', 'Nồi cháo đang loading 87% nè {who}. Bạn ăn chưa, hay cũng đang loading?'],
  ateNotEn: ['My porridge is loading, 87%, {who}. Did you eat, or are you loading too?'],
  contact: ['Nana không cho số đâu {who}, điện thoại toàn bị bé mèo cam mượn đặt pizza à.'],
  contactEn: ['No numbers, {who}! The orange cat keeps borrowing my phone to order pizza anyway.'],
  name: ['Nana nè {who}~', 'Nana nè {who}, tên ngắn cho dễ gọi lúc gà chạy mất.'],
  nameEn: ['It\'s Nana, {who}! Short, so it\'s easy to shout when the hens run off.'],
  call: ['Dạ, Nana nghe nè {who}~', 'Ơi, Nana đây nè {who}!'],
  cant: ['Ở nhà Nana không có cái đó á {who}, hay Nana {alt} nha?', 'Cái đó Nana chưa làm được ở đây đâu {who}, Nana {alt} nha~', 'Cái đó vượt level của Nana rồi {who}, hay Nana {alt} nha?'],
};

/**
 * What she does for it: { face, faceSec, line (or null: a face only), wave (a wave if her hands are free) }.
 * ctx: { who, lang, hour, weather, doing, ate, choose? }
 */
export function quickReply(u, ctx, rand = Math.random) {
  const en = ctx.lang === 'en';
  const v = { who: ctx.who, doing: ctx.doing || 'nghỉ ngơi', doingEn: ctx.doingEn || 'taking it easy', clock: clock(ctx.hour ?? 12), clockEn: clockEn(ctx.hour ?? 12), part: partOf(ctx.hour ?? 12), alt: u.alt || 'pha trà', pets: petsAnswer(u.p || '', ctx.who, en ? 'en' : 'vi') };
  const k = (key) => (en && LINES[`${key}En`] ? `${key}En` : key);
  // (brain-lines) ctx.choose(key, lines, fill): the layer's pick (its bank first, not said in the last 2 hours)
  const say = (key) => (ctx.choose ? ctx.choose(k(key), LINES[k(key)], (x) => fill(x, v)) : fill(pick(LINES[k(key)], rand), v));
  switch (u.kind) {
    case 'laugh': return { face: u.emoji ? 'love' : 'happy', faceSec: 4, line: null };
    case 'thanks': return { face: 'happy', faceSec: 5, line: say('thanks') };
    case 'bye': return { face: 'happy', faceSec: 5, line: say('bye'), wave: true };
    case 'night': return { face: 'happy', faceSec: 5, line: say('night'), wave: true };
    case 'how': return { face: 'happy', faceSec: 5, line: say('how') };
    case 'compliment': return { face: 'love', faceSec: 5, line: say('compliment') };
    case 'feel': return { face: u.mood === 'bored' ? 'neutral' : 'sad', faceSec: 3, then: 'neutral', line: en ? say('sad') : say(u.mood) };
    case 'call': return { face: 'happy', faceSec: 4, line: say('call') };
    case 'cant': return { face: 'neutral', faceSec: 3, line: say('cant') };
    case 'insult': return { face: null, line: null };
    case 'fact': {
      const w = String(ctx.weather || '');
      const key = { time: 'time', age: 'age', home: 'home', pets: 'pets', love: 'love', contact: 'contact', name: 'name' }[u.what]
        || (u.what === 'weather' ? (/rain|mưa|storm/i.test(w) ? 'weatherRain' : /snow|tuyết/i.test(w) ? 'weatherSnow' : ctx.ground === 'snow' ? 'weatherSnowYard' : 'weatherClear')
          : u.what === 'doing' ? (ctx.doing ? 'doing' : 'doingNone')
            : u.what === 'ate' ? (ctx.ate ? 'ateYes' : 'ateNot') : 'call');
      return { face: 'happy', faceSec: 4, line: say(key) };
    }
    default: return null;
  }
}
const clockEn = (h) => { const H = Math.floor(h) % 24; const m = Math.round((h - Math.floor(h)) * 60 / 5) * 5 % 60; const h12 = H % 12 === 0 ? 12 : H % 12; return `${h12}:${String(m).padStart(2, '0')} ${H < 12 ? 'am' : 'pm'}`; };

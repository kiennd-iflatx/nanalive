import { en as toEn, pairEn } from '../i18n.js';
// The cat on night watch: while Nana sleeps, a viewer's line is answered by the cat (code only, no model): a short cat
// line, a game feeling bubble over its head, the line in the subtitle and the chat column as "Mèo". It never pretends
// to be Nana and says nothing it cannot know (it may say the time, the weather, what Nana does now). What people write
// is remembered for the morning (layer.js: catSaw -> morningThanks).
import { understand, plain } from './replies.js';

const CAT_LINES = {
  hi: ['Meo~ {who} ghé hả, Nana đang ngủ nè, nhỏ tiếng thôi nha.', 'Meo~ chào {who}, Mèo trực đêm đây.', 'Meo meo, {who} tới chơi hả~'],
  thanks: ['Meo~ không có chi {who} ơi.', 'Meo, {who} dễ thương ghê.'],
  night: ['Meo~ {who} ngủ ngon nha, Mèo canh nhà cho.', 'Ngủ ngon {who} nè, meo~'],
  bye: ['Meo~ {who} về nha, mai ghé nữa nhé.', 'Tạm biệt {who}, meo meo~'],
  feel: ['Meo~ {who} ngồi đây với Mèo xíu nha, đêm yên lắm.', 'Meo… Mèo nằm cạnh {who} nè, rồi sẽ ổn thôi.'],
  compliment: ['Meo~ {who} khen Nana hả, Mèo kể Nana sáng mai nha.', 'Prừ prừ~ cảm ơn {who} nha.'],
  request: ['Meo~ Nana đang ngủ, Mèo nhắn Nana sáng mai nha {who}.', 'Mèo nhớ rồi {who}, sáng mai Mèo nhắn Nana nha~', 'Meo, để Mèo nhắn lại, sáng mai Nana làm cho {who} nha.'],
  wake: ['Meo… Nana ngủ say lắm {who} ơi, để Mèo nhắn sáng mai nha.', 'Mèo không dám đánh thức Nana đâu {who}, sáng mai nha~'],
  doing: ['Meo~ Nana đang ngủ nè {who}, Mèo canh giấc cho cô ấy.'],
  time: ['Meo~ giờ này là {clock} nè {who}.'],
  rainy: ['Meo, ngoài trời đang mưa nè {who}, nghe lộp độp trên mái.'],
  clear: ['Meo~ ngoài trời không mưa {who} ơi, yên ắng lắm.'],
  other: ['Meo~ {who} nói gì Mèo nghe nè, nhưng Mèo chỉ biết kêu meo thôi.', 'Meo? Mèo nghe rồi, sáng mai Nana đọc lại cho nha {who}.', 'Prừ~ Mèo ngáp xíu, {who} cứ nói tiếp đi.'],
  group: ['Meo meo~ chào {names}, Nana đang ngủ nên Mèo tiếp nha.', 'Meo~ {names} ghé hả, Mèo trực đêm nè, nhỏ tiếng thôi.'],
  // (interaction-first §3) a viewer's line wakes her: the cat goes to call her
  calling: ['Meo~ Nana đang ngủ, để Mèo gọi Nana dậy nha {who}…', 'Meo meo! {who} chờ xíu, Mèo đi lay Nana dậy nè~', 'Prừ~ {who} tới hả, để Mèo nhảy lên giường gọi Nana nha.'],
  callingGroup: ['Meo meo~ {names} tới đông vui ghê, để Mèo gọi Nana dậy nha!', 'Meo~ chào {names}, chờ Mèo lay Nana dậy xíu nè~'],
};
const FEELING = { calling: 'happy', callingGroup: 'happy', hi: 'happy', thanks: 'loving', night: 'sleepy', bye: 'happy', feel: 'loving', compliment: 'loving', request: 'happy', wake: 'sleepy', doing: 'sleepy', time: 'puzzled', rainy: 'sad', clear: 'happy', other: 'puzzled', group: 'happy' };
const GREET = /(^| )(chao|xin chao|hello|helo|hi|hey|yo|alo)( |$)/;
const WAKE = /(day di|day nao|thuc day|day chua|danh thuc|nana dau|wake up|wake)/;
const clock = (h) => { const H = Math.floor(h) % 24; const m = Math.round((h - Math.floor(h)) * 60 / 5) * 5 % 60; return `${H} giờ${m ? ` ${m}` : ''}`; };

/** -> { kind, text, feeling }; never throws. ctx: { who, names?, hour, weather, isRequest, waking (her line wakes her: the cat calls her) } */
export function catReply(text, ctx, rand = Math.random) {
  const p = plain(text);
  const u = understand(text);
  let kind = 'other';
  if (ctx.names && ctx.names.length > 1) kind = 'group';
  else if (u?.kind === 'insult') kind = 'other';
  else if (WAKE.test(p)) kind = 'wake';
  else if (ctx.isRequest) kind = 'request';
  else if (u?.kind === 'thanks') kind = 'thanks';
  else if (u?.kind === 'night') kind = 'night';
  else if (u?.kind === 'bye') kind = 'bye';
  else if (u?.kind === 'feel') kind = 'feel';
  else if (u?.kind === 'compliment') kind = 'compliment';
  else if (u?.kind === 'fact' && u.what === 'time') kind = 'time';
  else if (u?.kind === 'fact' && u.what === 'weather') kind = /rain|mưa|storm/i.test(String(ctx.weather || '')) ? 'rainy' : 'clear';
  else if (u?.kind === 'fact' && u.what === 'doing') kind = 'doing';
  else if (u?.kind === 'call' || u?.kind === 'how' || GREET.test(` ${p} `)) kind = 'hi';
  if (ctx.waking && u?.kind !== 'insult') kind = kind === 'group' ? 'callingGroup' : 'calling';
  const list = CAT_LINES[kind];
  const names = (ctx.names || [ctx.who]).join(', ').replace(/, ([^,]*)$/, ' với $1');
  const line = list[Math.floor(rand() * list.length) % list.length].replaceAll('{who}', ctx.who).replaceAll('{names}', names).replaceAll('{clock}', clock(ctx.hour ?? 0));
  return { kind, text: line, feeling: FEELING[kind] };
}
export const CAT_BANK = CAT_LINES;

/** The morning words from what the cat saw: [{ who, requests: [title] }] -> lines for Nana (≥ 2 variants); the English of each is
 *  registered at the same time (i18n pairEn), built from the English of the request titles. */
export function catMorning(saw) {
  if (!saw.length) return [];
  const list = (a, and) => (a.length === 1 ? a[0] : `${a.slice(0, -1).join(', ')} ${and} ${a[a.length - 1]}`);
  const who3 = saw.slice(0, 3).map((s) => s.who);
  const names = list(who3, 'với'), namesEn = list(who3, 'and');
  const asked = saw.filter((s) => s.requests.length).slice(0, 2);
  if (asked.length) {
    const what = list(asked.map((s) => `${s.who} muốn ${s.requests[0]}`), 'với');
    const whatEn = list(asked.map((s) => `${s.who} wants ${toEn(s.requests[0]) || s.requests[0]}`), 'and');
    return [
      pairEn(`Mèo bảo hồi đêm ${names} ghé, ${what}. Cảm ơn nha, để Nana làm liền~`, `The cat says ${namesEn} dropped by last night, ${whatEn}. Thank you, I'll do it right away~`),
      pairEn(`Dậy rồi nè! Mèo bảo hồi đêm ${names} ghé, ${what}, Cảm ơn nha, Nana làm liền.`, `I'm up! The cat says ${namesEn} dropped by last night, ${whatEn}. Thank you, doing it right away.`),
    ];
  }
  return [
    pairEn(`Mèo bảo hồi đêm ${names} ghé thăm, cảm ơn nha~`, `The cat says ${namesEn} visited last night, thank you~`),
    pairEn(`Dậy rồi nè, Mèo bảo hồi đêm có ${names} ghé, cảm ơn nha~`, `I'm up! The cat says ${namesEn} dropped by last night, thank you~`),
  ];
}

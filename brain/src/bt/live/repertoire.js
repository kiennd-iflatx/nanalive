// What Nana can sing, in words (docs/SONG-SHOW.md "Kho bài và lời mời"). Pure: the library (show.js readLibrary) -> her songs, each once (the takes "(A)" and "(B)" are
// one song), the short block the models read, what a line asks for (a language, a title, some other topic), a plain yes / no in many languages. show.js decides with it.
import { plain } from '../replies.js';

const norm = (s) => plain(s).replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); // (any script)
const pad = (s) => ` ${norm(s)} `;
/** "Muddy Boots (A)" -> "Muddy Boots" */
export const songName = (title) => String(title || '').replace(/\s*\((?:[A-Z]|\d{1,2})\)\s*$/, '').trim() || String(title || '');
/** The library -> [{ title, lang, mood, themes[], slugs[] }], each song once, in a fixed order. */
export function repertoire(lib) {
  const by = new Map();
  for (const s of [...lib].sort((a, b) => (a.slug < b.slug ? -1 : 1))) {
    const title = songName(s.title); const k = `${norm(title)}|${s.lang}`; const g = by.get(k); if (!g) by.set(k, { title, lang: s.lang, mood: s.mood, themes: [...s.themes], slugs: [s.slug] });
    else { g.slugs.push(s.slug); for (const t of s.themes) if (!g.themes.includes(t)) g.themes.push(t); }
  }
  return [...by.values()];
}
/** A song of this theme? (a cheerful song is a happy one, whatever it is about) */
export const hasTheme = (s, theme) => s.themes.includes(theme) || s.mood === theme;
/** The song a title (or slug) means, or null. */
export function songOf(R, title) { const t = norm(title); if (!t) return null; return R.find((s) => norm(s.title) === t || s.slugs.includes(String(title).trim())) || R.find((s) => { const n = norm(s.title); return Math.min(n.length, t.length) >= 6 && (n.startsWith(t) || t.startsWith(n)); }) || null; }
/** Is the song's title said in this text? */
export const names = (text, song) => pad(text).includes(pad(song.title)) || (/[^\u0000-\u024f\u1e00-\u1eff]/.test(song.title) && norm(text).includes(norm(song.title)));

const hits = (p, raw, list) => list.some((w) => (/[^\x00-\x7f]/.test(w) ? raw.includes(w) : p.includes(` ${w} `)));
/** The language a line wants the song in (bt-show.json langWords), or null. */
export function langIn(text, langWords) { const p = pad(text); const raw = String(text || '').toLowerCase().normalize('NFC'); for (const [l, ws] of Object.entries(langWords)) if (hits(p, raw, ws)) return l; return null; }
/** "about cats", "về con mèo", a genre: a wish outside the themes the library speaks of. */
export function otherIn(text, genres) { const p = pad(text); return genres.some((g) => p.includes(` ${g} `)) || / about (?!any|what|you like|something |it |that )\p{L}/u.test(p) || / (?:bai|hat|nhac)(?: hat)?(?: gi)? ve (?!gi |sao |dau |di )\p{L}/u.test(p); }

/* ── yes / no to her offer: only a line that is nothing else (more words: the model reads it) ── */
const W = (s) => new Set(s.split(' '));
const YES = W('yes yeah yep yup yea ya sure ok oke okay okey okela okie oki co u um uh oui ouais si vale dale claro sim ja gerne iya boleh absolutely definitely volontiers');
const GO = W('da duoc muon hat nghe sing play want love like would d ll quiero canta cantala chante mau nyanyi go ahead course accord vas y bueno'); // (alone: yes; beside a no: the no)
const NO = W('no nope nah non nein nao khong ko hong hok hem thoi khoi tidak nggak gak');
const FILL = W('nana please pls plz thanks thank thx you i m to it that one a the song hear of not now can di nha nhe nhen luon lien ne a oi roi chu bai do nay cam on minh ban em chi can s il te plait merci por favor gracias me la obrigado danke bitte terima kasih let us cho toi tui voi hay very much');
const YES_CJK = ['はい', 'うん', 'ええ', 'お願い', 'おねがい', '聴きたい', '聞きたい', 'ききたい', '歌って', '네', '넵', '예', '응', '어', '좋아', '듣고싶어', '불러줘', '그래', '好', '好的', '好啊', '好呀', '好吧', '要', '想', '想听', '想聽', '可以', '行', '唱吧', '来吧', 'да', 'давай', 'конечно', 'хочу', 'ใช่', 'ได้', 'เอา', 'อยากฟัง', 'نعم'];
const NO_CJK = ['いいえ', 'いや', 'いらない', '結構', 'けっこう', 'やめて', '大丈夫', '아니', '아뇨', '아니오', '괜찮아', '됐어', '不', '不要', '不用', '不用了', '不了', '算了', '没关系', 'нет', 'неспасибо', 'ไม่', 'ไม่เอา', 'لا'];
const tail = (s) => s.replace(/^(?:ナナ|나나|娜娜|nana)|(?:ナナ|나나|娜娜|nana)$/g, '').replace(/(?:です|ます|します|ください|ちゃん|요|ครับ|ค่ะ|คะ|谢谢|謝謝|ありがとう|고마워)+$/g, '');
/** 'yes' | 'no' | null */
export function yesNo(text) {
  const s = String(text || '').toLowerCase().normalize('NFC'); const up = /[👍👌🙆]|🆗/u.test(s); const down = /👎|🙅/u.test(s); const w = norm(s).split(' ').filter(Boolean); if (!w.length) return up && !down ? 'yes' : down && !up ? 'no' : null;
  if (/[^\u0000-\u024f\u0300-\u036f\u1e00-\u1eff]/.test(norm(s))) { const P = s.split(/[^\p{L}\p{M}]+/u).map((c) => { const t = tail(c); return !t ? '' : YES_CJK.includes(c) || YES_CJK.includes(t) ? 'yes' : NO_CJK.includes(c) || NO_CJK.includes(t) ? 'no' : '?'; }).filter(Boolean); return P.length && P.every((x) => x === P[0]) && P[0] !== '?' ? P[0] : null; }
  if (w.length > 7 || w.some((x) => !YES.has(x) && !GO.has(x) && !NO.has(x) && !FILL.has(x))) return /^why not$/.test(w.join(' ')) ? 'yes' : null;
  const yes = w.some((x) => YES.has(x)); if (w.some((x) => NO.has(x)) || / not /.test(` ${w.join(' ')} `)) return yes ? null : 'no'; return yes || w.some((x) => GO.has(x)) ? 'yes' : null;
}

/* ── the block for the models ── */
const count = (R, f) => { const n = {}; for (const s of R) for (const k of [f(s)].flat()) if (k) n[k] = (n[k] || 0) + 1; return n; };
const LN = new Intl.DisplayNames(['en'], { type: 'language' }); const tongue = (l) => { try { return `${LN.of(l)} (${l})`; } catch { return l; } }; // (named: she once said "in ja, zh, fr")
const one = (s) => `${s.title} | ${tongue(s.lang)} | ${s.themes.slice(0, 3).join(', ') || s.mood || 'song'}`;
/** All her songs, or (more than `max`) the counts and the few nearest to what is asked (score(song): higher = nearer). Short whatever the library holds. */
export function songsBlock(R, { max = 12, near = 6, score = () => 0, offered = null, notNow = null } = {}) {
  const more = { ...(offered ? { you_offered_this_viewer: offered } : {}), ...(notNow ? { no_song_for_this_viewer_now: notNow } : {}) };
  if (!R.length) return JSON.stringify({ learned: 0, note: 'no song learned yet, she only hums a little tune' });
  if (R.length <= max) return JSON.stringify({ learned: R.length, songs: R.map(one), ...more });
  return JSON.stringify({ learned: R.length, by_language: count(R, (s) => tongue(s.lang)), by_theme: count(R, (s) => s.themes.slice(0, 3)), nearest_to_this_line: [...R].sort((a, b) => score(b) - score(a)).slice(0, near).map(one), ...more });
}

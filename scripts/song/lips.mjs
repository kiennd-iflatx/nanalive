// What her lips do on a song's words (owner 21/12: "lipsync chưa khớp lắm": the mouth used to follow the loudness of the voice's band in the mix, and the drums
// and the accordion opened it as well as she did). Now: the letters and their times (words.json `letters`, ElevenLabs) -> the sounds they stand for, by language
// -> 50 pictures a second of { open 0..9, shape }. Pure; scripts/song/words.mjs lays it into score.json (`mouth`, mouthFrom 'words').
//   shapes: a open · e half open, wide · i narrow, wide · o round · u small, round · m lips together (m b p) · f teeth on the lip (f v) · - no word here
export const FPS = 50; const LEAD = 0.045; // (s: lips are on their way before the sound is heard)
const OPEN = { a: 1, e: 0.68, i: 0.42, o: 0.8, u: 0.42, m: 0, f: 0.16, l: 0.26 }; const VOWEL = 'aeiou';
const letter = (c) => /[\p{L}\p{N}]/u.test(c); const bare = (c) => c.normalize('NFD').replace(/\p{M}/gu, '');

/* ── letters -> sounds. A rule: [letters, sounds, '^' only at the word's start | '$' only at its end | '~' not before a vowel]. A reading: [[how many letters, sounds]…]; '' = silent (its time goes to the sound before) ── */
const CONS = { m: 'm', b: 'm', p: 'm', f: 'f', v: 'f', w: 'u', y: 'i', h: '' }; const cons = (c) => CONS[c] ?? 'l';
function byRules(w, rules, one) { const out = []; let i = 0; while (i < w.length) { const r = rules.find(([p, , at]) => w.startsWith(p, i) && (at !== '$' || i + p.length === w.length) && (at !== '^' || i === 0) && (at !== '~' || !/^[aeiouy]/.test(bare(w.slice(i + p.length))))); if (r) { out.push([r[0].length, r[1]]); i += r[0].length; } else { out.push([1, one(w[i], i, w)]); i += 1; } } return out; }

const EN_WORDS = { could: [[1, 'l'], [3, 'u'], [1, 'l']], you: [[1, 'i'], [2, 'u']], through: [[3, 'l'], [4, 'u']], two: [[2, 'l'], [1, 'u']], one: [[1, 'u'], [1, 'a'], [1, 'l']], know: [[2, 'l'], [2, 'ou']], the: [[2, 'l'], [1, 'e']], i: [[1, 'ai']], ive: [[1, 'ai'], [2, 'f']], ill: [[1, 'ai'], [2, 'l']], me: [[1, 'm'], [1, 'i']], my: [[1, 'm'], [1, 'ai']], move: [[1, 'm'], [1, 'u'], [2, 'f']], groove: [[2, 'l'], [2, 'u'], [2, 'f']], come: [[1, 'l'], [1, 'a'], [2, 'm']], where: [[2, 'u'], [3, 'e']], hair: [[1, ''], [3, 'e']], here: [[1, ''], [3, 'i']], am: [[1, 'e'], [1, 'm']], said: [[1, 'l'], [2, 'e'], [1, 'l']], wont: [[1, 'u'], [1, 'o'], [2, 'l']], dont: [[1, 'l'], [1, 'o'], [2, 'l']], shh: [[3, 'u']], key: [[1, 'l'], [2, 'i']], we: [[1, 'u'], [1, 'i']], tiptoe: [[1, 'l'], [1, 'i'], [1, 'm'], [1, 'l'], [2, 'ou']], so: [[1, 'l'], [1, 'ou']], no: [[1, 'l'], [1, 'ou']], go: [[1, 'l'], [1, 'ou']], she: [[2, 'l'], [1, 'i']], he: [[1, ''], [1, 'i']], be: [[1, 'm'], [1, 'i']] };
const EN = [['eigh', 'ei'], ['igh', 'ai'], ['oo', 'u'], ['ou', 'au'], ['ow', 'au'], ['ee', 'i'], ['ea', 'i'], ['aw', 'o'], ['au', 'o'], ['all', 'ol'], ['ai', 'ei'], ['ay', 'ei'], ['ey', 'ei'], ['oy', 'oi'], ['oi', 'oi'], ['oa', 'ou'], ['er', 'e'], ['ir', 'e'], ['ur', 'e'], ['ate', 'eil', '$'], ['ake', 'eil', '$'], ['ame', 'eim', '$'], ['ine', 'ail', '$'], ['ike', 'ail', '$'], ['ime', 'aim', '$'], ['ome', 'oum', '$'], ['one', 'oul', '$'], ['ph', 'f'], ['sh', 'l'], ['ch', 'l'], ['th', 'l'], ['ck', 'l'], ['wh', 'u'], ['ed', 'l', '$'], ['le', 'l', '$'], ['e', '', '$'], ['y', 'i', '$'], ['u', 'a']];
const FR = [['eaux', 'o', '$'], ['eau', 'o'], ['aux', 'o', '$'], ['au', 'o'], ['ou', 'u'], ['où', 'u'], ['oi', 'ua'], ['ain', 'e', '~'], ['ein', 'e', '~'], ['oin', 'ue', '~'], ['ien', 'ie', '~'], ['ent', '', '$'], ['on', 'o', '~'], ['om', 'o', '~'], ['an', 'a', '~'], ['en', 'a', '~'], ['em', 'a', '~'], ['in', 'e', '~'], ['un', 'e', '$'], ['euh', 'u'], ['eu', 'u'], ['ai', 'e'], ['ei', 'e'], ['est', 'e', '^'], ['et', 'e', '$'], ['er', 'e', '$'], ['ez', 'e', '$'], ['qu', 'l'], ['ch', 'l'], ['gn', 'l'], ['ph', 'f'], ['ille', 'i'], ['es', '', '$'], ['s', '', '$'], ['t', '', '$'], ['d', '', '$'], ['x', '', '$'], ['z', '', '$'], ['p', '', '$'], ['h', '']];
const FR_WORDS = { les: [[1, 'l'], [2, 'e']], des: [[1, 'l'], [2, 'e']], mes: [[1, 'm'], [2, 'e']], cest: [[1, 'l'], [3, 'e']], tous: [[1, 'l'], [3, 'u']], même: [[1, 'm'], [1, 'e'], [2, 'm']], dans: [[1, 'l'], [3, 'a']] };
const VI = [['ngh', 'l'], ['ng', 'l'], ['nh', 'l'], ['ch', 'l'], ['tr', 'l'], ['th', 'l'], ['kh', 'l'], ['gh', 'l'], ['ph', 'f'], ['qu', 'u'], ['gi', 'l', '^']];
const ES = [['qu', 'l'], ['gue', 'le'], ['gui', 'li'], ['ll', 'i'], ['ch', 'l'], ['h', '']];
const vi1 = (c) => { const b = bare(c); if (c === 'đ') return 'l'; if (b === 'o' && c.normalize('NFD').includes('\u031b')) return 'e'; if (b === 'u' && c.normalize('NFD').includes('\u031b')) return 'i'; return 'aeou'.includes(b) ? b : b === 'i' || b === 'y' ? 'i' : cons(b); };
const roman1 = (y = 'i') => (c, i, w) => { const b = bare(c); if ('aeiou'.includes(b)) return b; if (b === 'y') return i ? y : 'i'; if (c === 'é' || c === 'è') return 'e'; return i && w[i - 1] === c ? '' : cons(b); };

const KANA = [['アカサタナハラガザダャヤ', 'a'], ['イキシチニヒリギジヂ', 'i'], ['ウクスツヌルグズヅュユ', 'u'], ['エケセテネヘレゲゼデ', 'e'], ['オコソトノホロゴゾドョヨヲ', 'o'], ['マバパ', 'ma'], ['ミビピ', 'mi'], ['ムブプ', 'mu'], ['メベペ', 'me'], ['モボポ', 'mo'], ['ワ', 'ua'], ['フ', 'fu'], ['ンッ', 'l']]; const kana = new Map(KANA.flatMap(([s, v]) => [...s].map((c) => [c, 'アイウエオ'.includes(c) || 'ンッワフマミムメモバビブベボパピプペポ'.includes(c) || 'ャュョヤユヨ'.includes(c) ? v : `l${v}`])));
const KANJI = { 朝: 'アサ', 先: 'セン', 頭: 'トウ', 水: 'ミズ' }; const kata = (c) => { const k = c.codePointAt(0); return k >= 0x3041 && k <= 0x3096 ? String.fromCodePoint(k + 0x60) : c; };
const ja1 = (c) => (KANJI[c] ? [...KANJI[c]].map((k) => kana.get(k) || 'a').join('') : c === 'ー' ? '' : kana.get(kata(c)) || 'a');

// (the Chinese songs' letters in pinyin, no tones; one that is not here is an open mouth: add it)
const PINYIN = Object.fromEntries('一yi上shang下xia不bu乖guai也ye了le二er你ni先xian再zai凳deng出chu别bie前qian南nan卜bo卡ka去qu口kou呢ne味wei咕gu咦yi唱chang噜lu土tu在zai地di坐zuo多duo大da太tai好hao子zi家jia小xiao忙mang快kuai急ji慢man我wo排pai推tui放fang方fang是shi最zui来lai板ban歌ge水shui汤tang没mei洗xi滚gun火huo烧shao狗gou猪zhu猫mao瓜gua着zhe碗wan站zhan端duan算suan糖tang肚du胖pang胡hu萝luo说shuo谁shei豆dou起qi跑pao跳tiao都dou里li门men问wen队dui饿e香xiang鸡ji鸭ya'.match(/[\u3400-\u9fff][a-z]+/g).map((x) => [x[0], x.slice(1)]));
const zh1 = (c) => { const p = PINYIN[c]; if (!p) return 'a'; const m = /^(zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?(.*)$/.exec(p); const v = m[2].replace('ao', 'au').replace(/ng?$/, '').replace(/r$/, '').replace('ei', 'ei'); return `${m[1] ? cons(m[1][0]) : ''}${v}`; };
const JUNG = ['a', 'e', 'ia', 'ie', 'o', 'e', 'io', 'ie', 'o', 'ua', 'ue', 'ue', 'io', 'u', 'uo', 'ue', 'ui', 'iu', 'i', 'i', 'i'];
const ko1 = (c) => { const k = c.codePointAt(0) - 0xac00; if (k < 0 || k > 11171) return 'a'; const cho = Math.floor(k / 588); const jong = k % 28; return `${[6, 7, 8, 17].includes(cho) ? 'm' : cho === 11 || cho === 18 ? '' : 'l'}${JUNG[Math.floor((k % 588) / 28)]}${[16, 17, 18, 26].includes(jong) ? 'm' : jong ? 'l' : ''}`; };

/** The sounds of a word's letters: [[letters, sounds]…]. */
export function soundsOf(word, lang) {
  const w = word.toLowerCase(); const each = (f) => [...w].map((c) => [1, f(c)]); if (/[\u3040-\u30ff]/.test(w) || (lang === 'ja' && /[\u3400-\u9fff]/.test(w))) return each(ja1); if (/[\u3400-\u9fff]/.test(w)) return each(zh1); if (/[\uac00-\ud7a3]/.test(w)) return each(ko1);
  if (lang === 'vi') return byRules(w, VI, vi1); if (lang === 'es') return byRules(w, ES, (c, i, a) => (c === 'v' ? 'm' : roman1()(c, i, a))); if (lang === 'fr') return FR_WORDS[w] || byRules(w, FR, (c, i, a) => (c === 'e' && i === a.length - 1 && a.length > 2 ? '' : roman1()(c, i, a))); if (/^\d+$/.test(w)) return each(() => 'a');
  return EN_WORDS[w] || byRules(w, EN, roman1('ai'));
}

/** lines: words.json's; letters: [[from, sec]…] in hundredths, all the lyrics' letters in order. -> [{ t0, t1, s }]: the sounds of the song in time, word by word. */
export function soundTrack(lines, letters, lang) {
  const words = []; let k = 0;
  for (const l of lines) for (const [t0, t1, a, b] of l.w) { const w = [...l.text.slice(a, b)].filter(letter).join(''); let T = letters.slice(k, k + w.length).map(([s, d]) => [s / 100, (s + d) / 100]); k += w.length; if (!w) continue; if (T.length < w.length || T[0][0] < t0 - 0.06 || T.at(-1)[1] > t1 + 0.3) T = [...w].map((_, i) => [t0 + ((t1 - t0) * i) / w.length, t0 + ((t1 - t0) * (i + 1)) / w.length]); words.push({ w, T }); }
  return words.map(({ w, T }, n) => {
    const next = words[n + 1] ? words[n + 1].T[0][0] : Infinity; const out = []; let i = 0; const end = Math.min(next, Math.max(T.at(-1)[1], T.at(-1)[0] + (/[\u3040-\ud7a3]/.test(w) ? 0.2 : 0.09)));
    for (const [n1, s] of soundsOf(w, lang)) { const from = T[Math.min(i, T.length - 1)][0]; i += n1; const to = i < T.length ? T[i][0] : end; if (!s) { if (out.length) out.at(-1).t1 = to; else out.push({ t0: from, t1: to, s: 'l' }); continue; } const c = [...s]; const W = c.map((x) => (VOWEL.includes(x) ? 1 : 0.45)); const sum = W.reduce((a, b) => a + b, 0); let t = from; c.forEach((x, q) => { const d = ((to - from) * W[q]) / sum; out.push({ t0: t, t1: t + d, s: x }); t += d; }); }
    return out;
  });
}

/** voice: '0'..'9' fifty times a second (voice.py), or nothing: how wide she sings and how long a last note is held. -> { fps, open: '0123…', shape: '-ae…' } for score.json. */
export function lipsOf(lines, letters, lang, dur, voice = '') {
  const N = Math.ceil(dur * FPS) + 1; const open = new Float32Array(N); const shape = new Array(N).fill('-'); const words = soundTrack(lines, letters, lang); const lev = (t) => (voice ? (voice.charCodeAt(Math.round(t * FPS)) || 48) - 48 : 0);
  // (the letters' times end with the letter; a note is held as long as the voice goes on, at most to the next word)
  if (voice) words.forEach((W, n) => { const last = W.findLast((x) => VOWEL.includes(x.s)); if (!last) return; const to = Math.min(words[n + 1] ? words[n + 1][0].t0 : dur, W.at(-1).t1 + 2); let t = W.at(-1).t1; const from = t; while (t < to && lev(t) >= 2) t += 1 / FPS; const d = t - from; if (d < 0.04) return; for (let i = W.indexOf(last); i < W.length; i += 1) { if (i > W.indexOf(last)) W[i].t0 += d; W[i].t1 += d; } });
  const at = (t) => Math.max(0, Math.min(N - 1, Math.round((t - LEAD) * FPS)));
  words.forEach((W, n) => {
    const gap = words[n + 1] ? words[n + 1][0].t0 - W.at(-1).t1 : 9; const vow = W.filter((x) => VOWEL.includes(x.s));
    W.forEach((x, i) => { // (a consonant other than the lips' own is said inside the vowel beside it)
      const near = VOWEL.includes(x.s) ? x : W.slice(i + 1).find((y) => VOWEL.includes(y.s)) || vow.at(-1) || { s: 'e' }; const d = x.t1 - x.t0; const v = x.s === 'l' ? Math.min(OPEN[near.s] * (d < 0.07 ? 0.72 : 0.5), 0.45) : OPEN[x.s] * (VOWEL.includes(x.s) && d < 0.07 ? 0.85 : 1);
      for (let k = at(x.t0); k < Math.max(at(x.t0) + 1, at(x.t1)); k += 1) { open[k] = v; shape[k] = x.s === 'l' ? near.s : x.s; }
    });
    // (between two words sung on one breath the lips do not fall shut; else they close, softly)
    const a = at(W.at(-1).t1); const s = shape[Math.max(0, a - 1)]; const v = open[Math.max(0, a - 1)]; if (gap < 0.16) for (let k = a; k < a + Math.round(gap * FPS) && k < N; k += 1) { open[k] = Math.min(v, 0.25); shape[k] = s; } else for (let k = a; k < a + 4 && k < N; k += 1) { open[k] = v * (1 - (k - a + 1) / 5); shape[k] = s; }
  });
  // softened by a picture to each side; then the lips' own sounds again, never shorter than the eye (and 30 pictures a second) can see
  const soft = open.map((x, i) => 0.25 * (open[i - 1] ?? 0) + 0.5 * x + 0.25 * (open[i + 1] ?? 0)); let was = -9;
  for (const W of words) for (const x of W) if (x.s === 'm' || x.s === 'f') { const c = at((x.t0 + x.t1) / 2); const h = Math.max(2, Math.round(((x.t1 - x.t0) * FPS) / 2)); const from = c - Math.min(h, 4); if (from < was) continue; const to = c + Math.min(h, 4); for (let k = Math.max(0, from); k < to && k < N; k += 1) { soft[k] = OPEN[x.s]; shape[k] = x.s; } was = to + 2; }
  // as wide as the voice is loud, shut where it is silent (a tenth of a second and more: the letters' times are not that exact)
  if (voice) for (let i = 0; i < N; i += 1) { if (!soft[i]) continue; let s = 0; let top = 0; for (let k = -2; k <= 4; k += 1) { const v = lev(i / FPS + k / FPS); s += v; top = Math.max(top, v); } soft[i] *= top === 0 ? 0 : 0.6 + 0.4 * Math.min(1, s / 7 / 6.5); if (top === 0 && shape[i] !== 'm') shape[i] = '-'; }
  return { fps: FPS, open: [...soft].map((x) => Math.round(Math.max(0, Math.min(1, x)) * 9)).join(''), shape: shape.join('') };
}

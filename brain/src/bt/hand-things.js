// What her job works with and what is in her hands (layer.js: "Đợi Nana đặt {thing} xuống"); the English: brain/i18n/nouns.en.json
export const THINGS = { cook: 'nồi', bake: 'bát bột', tea: 'ấm trà', rainwatch: 'ấm trà', water: 'bình tưới' };
// (brain-requests) what is in her hands, by the beat she is in: "Đợi Nana đặt {thing} xuống"
export const HAND_THINGS = [[/chop|peel/, 'dao'], [/stir|cook|serve|taste/, 'nồi'], [/rinse|wash_dishes/, 'rổ'], [/pour_honey/, 'hũ mật'], [/knead/, 'bột'], [/water/, 'bình tưới'], [/stoke|blow_fire/, 'củi'], [/carry_tray/, 'khay'], [/tea/, 'tách trà'], [/sweep/, 'chổi'], [/knit/, 'kim đan']];
export const HAND_WORDS = [...Object.values(THINGS), ...HAND_THINGS.map(([, w]) => w), 'đồ', 'việc này'];

// (brain-home) What Nana knows of her home, place by place and animal by animal (owner 20/12: "nhà có gì não phải biết, thậm
// chí biết nhiều hơn, chi tiết hơn: giếng, khu vui chơi có gì, khi nào nên chơi, lúc nào chill"). Data + code rules only (no
// model call): the things of the page (state.things, things.js) say WHERE and WHAT SHE CAN DO; this says WHAT IT IS and WHEN
// IT FITS (the hours of the game clock, the weather, the mood: play / chill / work / rest / watch). pickThing (things.js)
// prefers what fits now, the model's skill list says what does not fit now, checkPlan refuses playing outside at night or in
// rain and snow. Whenever the home changes (docs/HOME-THINGS.md) a place or an animal is added HERE, in the same commit.
//
// A place: { what, mood, hours: [from, to] it fits at all, best: [from, to] it fits best, outdoor (night: ok in the dark), rain: ok in rain (a roof:
// the porch, the window), snow: ok in snow, seasons: only then (default all), why: one short Vietnamese reason }.
const DAY = [6, 18.5];

export const PLACES = {
  // ---- the play area (the Zoo yard's toys): by day, dry; never at night, in rain or in snow
  swing: { what: 'xích đu ngoài sân chơi, đu cao thấy cả sân', mood: 'play', hours: [9.5, 18], best: [14, 17], outdoor: true, why: 'chơi ngoài sân: ban ngày, trời khô' },
  seesaw: { what: 'bập bênh trong khu vui chơi (đầu kia để trống)', mood: 'play', hours: [9.5, 18], best: [14, 17], outdoor: true, why: 'chơi ngoài sân: ban ngày, trời khô' },
  carousel: { what: 'vòng ngựa gỗ quay trong khu vui chơi', mood: 'play', hours: [9.5, 18], best: [14, 17], outdoor: true, why: 'chơi ngoài sân: ban ngày, trời khô' },
  treehouse: { what: 'nhà cây trên đồi phía bắc, sàn cao 3 m nhìn ra cả trại', mood: 'play', hours: [9.5, 18], best: [14, 17.5], outdoor: true, why: 'leo cao: ban ngày, trời khô' },
  telescope: { what: 'kính thiên văn trên sàn nhà cây, ngắm xa ban ngày, ngắm sao ban đêm', mood: 'chill', hours: [8, 24], best: [19.5, 23.5], outdoor: true, night: true, why: 'ngắm sao: tối trời quang; ban ngày ngắm xa cũng được' },
  // ---- chill: a seat, a view, quiet
  rocker: { what: 'ghế bập bênh trên hiên (có mái, mưa vẫn ngồi được)', mood: 'chill', hours: [6, 22], best: [16, 20.5], rain: true, snow: true, why: 'hiên có mái: lúc nào chill cũng ngồi được' },
  bench: { what: 'bậc thềm / ghế dài ở hiên và vườn, ngồi nghỉ chân', mood: 'chill', hours: [6, 21], best: [16.5, 20], rain: true, why: 'nghỉ chân sau việc' },
  windowseat: { what: 'ghế cửa sổ trong nhà, ngồi ngắm sân, nghe mưa', mood: 'chill', hours: [0, 24], best: [6, 22], rain: true, snow: true, why: 'trong nhà: lúc nào cũng được, mưa tuyết thì càng hợp' },
  armchair: { what: 'ghế bành cạnh bàn trà, đọc sách đan len', mood: 'chill', hours: [9, 23], best: [17, 22], rain: true, snow: true, why: 'trong nhà, chill buổi tối' },
  table: { what: 'bàn ăn: uống trà, ăn cơm, đọc, viết', mood: 'chill', hours: [0, 24], best: [9, 21], rain: true, snow: true, why: 'trong nhà' },
  sewingtable: { what: 'bàn may khâu vá', mood: 'chill', hours: [12, 22], best: [13, 17], rain: true, snow: true, why: 'trong nhà, việc nhẹ' },
  bookshelf: { what: 'kệ sách', mood: 'chill', hours: [0, 24], best: [13, 22], rain: true, snow: true, why: 'trong nhà' },
  desk: { what: 'bàn viết nhật ký', mood: 'chill', hours: [17, 24], best: [19, 23], rain: true, snow: true, why: 'viết nhật ký buổi tối' },
  bed: { what: 'giường: ngủ đêm, vuốt chăn', mood: 'rest', hours: [0, 24], best: [21.5, 29.4], rain: true, snow: true, why: 'đi ngủ từ 21:30 đến 5:20' },
  pond: { what: 'ao có cá, ba con vịt, sen và sậy; bờ ao mát', mood: 'chill', hours: [8, 19.5], best: [15, 19], outdoor: true, why: 'ngắm ao chiều mát, trời khô' },
  jetty: { what: 'cầu tàu gỗ ra ao, ngồi câu cá, có chiếc thuyền nhỏ', mood: 'chill', hours: [14, 19.5], best: [15, 19], outdoor: true, why: 'câu cá chiều, trời khô' },
  bridge: { what: 'cầu gỗ cong bắc qua suối, tựa lan can nghe nước chảy', mood: 'chill', hours: DAY, best: [8, 17], outdoor: true, why: 'đi dạo ban ngày' },
  sunflowers: { what: 'luống hướng dương và hoa dại cạnh ruộng', mood: 'watch', hours: [7, 18], best: [8, 16], outdoor: true, why: 'ngắm hoa ban ngày' },
  windmill: { what: 'cối xay gió cánh quay chậm phía tây, cạnh đồng cỏ', mood: 'watch', hours: DAY, best: [9, 17], outdoor: true, why: 'ngắm ban ngày, có gió càng đẹp' },
  lamp: { what: 'cột đèn đường: sáng lên khi tối, thành vệt sáng ấm trên đường', mood: 'watch', hours: [17, 24], best: [18, 22], outdoor: true, night: true, why: 'đèn chỉ sáng lúc chiều tối' },
  scarfhook: { what: 'móc treo khăn len cạnh cửa (nhà không có tủ quần áo riêng: Nana thay đồ ngay chỗ đứng, xoay một vòng là xong)', mood: 'chill', hours: [0, 24], best: [6, 22], rain: true, snow: true, why: 'trong nhà' },
  // ---- work: she does it with her trees (jobs), the hours are the job's
  well: { what: 'giếng ở giữa sân gần cổng đông: kéo nước tưới luống, hứng gáo nước', mood: 'work', hours: [6, 18], best: [6, 10], outdoor: true, why: 'kéo nước tưới: sáng sớm và chiều mát; mưa thì khỏi tưới' },
  coop: { what: 'chuồng gà có ổ trứng: cho gà ăn sáng, nhặt trứng chiều', mood: 'work', hours: [5, 18.5], best: [5, 10], outdoor: true, why: 'gà ăn sáng, nhặt trứng chiều' },
  cookstove: { what: 'bếp lò trong nhà: nấu trưa, nấu chiều, nướng bánh', mood: 'work', hours: [6, 21], best: [10, 13], rain: true, snow: true, why: 'nấu bữa trưa (10-13) và bữa chiều (17-20)' },
  counter: { what: 'quầy bếp: thái, gọt, bày món', mood: 'work', hours: [6, 21], best: [10, 13], rain: true, snow: true, why: 'khi nấu' },
  cuttingboard: { what: 'thớt trên quầy bếp', mood: 'work', hours: [6, 21], best: [10, 13], rain: true, snow: true, why: 'khi nấu' },
  basin: { what: 'chậu rửa: rửa rau, rửa chén', mood: 'work', hours: [6, 21], best: [10, 14], rain: true, snow: true, why: 'sau khi nấu' },
  workbench: { what: 'bàn nhồi bột làm bánh', mood: 'work', hours: [8, 19], best: [14, 17], rain: true, snow: true, why: 'làm bánh buổi chiều' },
  wheatpatch: { what: 'ruộng lúa mì nhỏ: gặt và bó lúa', mood: 'work', hours: [7, 17], best: [8, 16], outdoor: true, why: 'gặt ban ngày, khô ráo' },
  laundry: { what: 'dây phơi đồ: phơi buổi sáng nắng, thu buổi chiều', mood: 'work', hours: [8, 17.5], best: [8, 11], outdoor: true, why: 'phơi khi nắng; mưa là chạy thu đồ' },
  beehive: { what: 'tổ ong: đứng xa ngắm ong, rót mật khi có', mood: 'watch', hours: [8, 17], best: [10, 16], outdoor: true, why: 'ong bay ban ngày lúc ấm; không đến gần khi tối hay mưa' },
  scarecrow: { what: 'bù nhìn giữa ruộng, mũ rơm', mood: 'watch', hours: DAY, best: [8, 17], outdoor: true, why: 'ngắm ban ngày' },
  shed: { what: 'nhà kho dụng cụ ở góc vườn tây', mood: 'watch', hours: DAY, best: [8, 17], outdoor: true, why: 'ghé ban ngày' },
  snowman: { what: 'người tuyết nhỏ đắp ở bãi cỏ cạnh suối', mood: 'play', hours: [8, 17], best: [9, 16], outdoor: true, snow: true, seasons: ['winter'], why: 'mùa đông, ban ngày' },
  // ---- the animals' places (docs/HOME-THINGS.md: the game's own animals, they sleep by night as in the Zoo)
  hutch: { what: 'chuồng thỏ ở phía đông nam, hai con thỏ và hai con capybara hiền ở cạnh', mood: 'chill', hours: [7, 19], best: [7, 10], outdoor: true, why: 'thỏ thức ban ngày; tối chúng ngủ, đừng đánh thức' },
  pigpen: { what: 'chuồng heo có máng ăn, hai con heo', mood: 'watch', hours: [7, 19], best: [7, 9.5], outdoor: true, why: 'heo ăn sáng, tối chúng ngủ' },
  cowfield: { what: 'đồng cỏ phía tây có một con bò đốm gặm cỏ: vắt sữa bò', mood: 'watch', hours: [7, 19], best: [7, 10], outdoor: true, why: 'bò gặm cỏ ban ngày, tối nằm ngủ' },
  sheepfold: { what: 'vườn táo phía tây bắc: hai con cừu (cho ăn cỏ khô, vuốt lông), ba con gà và hai con thỏ nhỏ', mood: 'watch', hours: [7, 19], best: [16, 19], outdoor: true, why: 'chiều mát ra thăm; tối chúng ngủ' },
};
// the kinds that the same place goes by on the page (things.js THING_INFO kinds)
const SAME = { rockingchair: 'rocker', windowbench: 'windowseat', window: 'windowseat', merrygoround: 'carousel', stove: 'cookstove', sink: 'basin', diningtable: 'table', henhouse: 'coop', hive: 'beehive', laundryline: 'laundry', lamppost: 'lamp', plankbridge: 'bridge', flowerbed: 'sunflowers', rockchair: 'rocker' };
const key = (k) => String(k || '').toLowerCase().replace(/[^a-z0-9]/g, '');
export const placeInfo = (kind) => PLACES[SAME[key(kind)] || key(kind)] || null;

// ---------- where a viewer can send her ("ra vườn đi", "vào nhà đi", "go to the pond"): the intent action `go` ----------
// vi / en: the name in a line. kind: the PLACES entry it is (its outdoor and roof flags); an area with no entry says it here.
// words: how a viewer names it (plain; the old dictionary, things.js goAsk). spots: the first one the page has. acts: her small motions there. rainJob: the job (bt-jobs.json, rainGear) that IS going
// there in the rain. The hours only shape her own picks: a viewer's ask is honoured whenever she is awake (owner 20/12).
export const GO_PLACES = {
  house: { words: 'nha|trong nha|inside|the house', vi: 'trong nhà', en: 'the house', indoor: true, spots: ['armchair', 'teaSouth', 'doorInside'], acts: ['sit_chair', 'life_hum', 'home_stretch'] },
  porch: { words: 'hien|hien nha|the porch', vi: 'hiên nhà', en: 'the porch', roof: true, spots: ['porch', 'steps'], acts: ['home_look', 'home_stretch', 'life_hum'] },
  yard: { words: 'san|ngoai san|outside|the yard', vi: 'sân', en: 'the yard', spots: ['spawn', 'yard', 'doorOutside'], acts: ['home_stretch', 'home_look', 'life_hum'], rainJob: 'rain-round' },
  garden: { words: 'vuon|vuon rau|the garden', vi: 'vườn rau', en: 'the garden', spots: ['vegRows', 'bedCabbage', 'gardenGate'], acts: ['home_look', 'home_pick', 'home_stretch'], rainJob: 'rain-garden' },
  pens: { words: 'chuong trai|the pens', vi: 'chuồng trại', en: 'the animal pens', kind: 'coop', spots: ['coopGate', 'coop'], acts: ['home_look', 'life_wipe', 'home_stretch'], rainJob: 'rain-round' },
  pond: { words: 'ao|bo ao|the pond', vi: 'bờ ao', en: 'the pond', kind: 'pond', spots: ['pond'], acts: ['home_look', 'home_stretch', 'life_hum'] },
  bridge: { vi: 'cầu gỗ', en: 'the wooden bridge', kind: 'bridge', spots: ['bridge'], acts: ['home_look', 'life_hum', 'home_stretch'] },
  flowers: { vi: 'luống hoa', en: 'the flower bed', kind: 'sunflowers', spots: ['sunflowers', 'flowers'], acts: ['home_look', 'home_pick', 'home_stretch'] },
  orchard: { vi: 'vườn táo', en: 'the orchard', kind: 'sheepfold', spots: ['appleTree', 'orchard'], acts: ['home_look', 'home_pick', 'life_hum'] },
  meadow: { vi: 'đồng cỏ', en: 'the meadow', kind: 'cowfield', spots: ['meadow'], acts: ['home_look', 'home_stretch', 'life_hum'] },
  hill: { words: 'doi|the hill', vi: 'ngọn đồi', en: 'the hill', kind: 'treehouse', spots: ['hillTop'], acts: ['home_look', 'home_stretch', 'life_hum'] },
};
/** out in the open: wet in the rain (the raincoat), no place to be in a thunderstorm */
export const goOutside = (id) => { const g = GO_PLACES[id]; return !!g && !g.indoor && !g.roof && !(g.kind && !PLACES[g.kind].outdoor); };
/** the page's spot of a place (the first one it has), or null: no such place in this home */
export function goSpot(L, id) {
  const known = L.vocab.knownSpots(); const { spots } = GO_PLACES[id];
  return spots.find((s) => known.has(s) && !L.failedSpots?.has(s)) || L.spotOf(spots[0]);
}

/** The animals of the home (the game's own: homestead.json animals, in their pens; hens of the coop are the stage's, in
 *  the game's look). where: the spot she goes to; acts: what she REALLY can do there (the body plays these: life_feed_hens,
 *  life_hug_pet, home_pick, home_look, life_milk_cow, life_feed_sheep, life_pat_sheep); watch: only looks. sleeps: the hours they sleep (the game's sleepChance: from about 20:30 to 5:30). */
export const ANIMALS = {
  hen: { name: 'gà', n: 8, where: 'coop', also: ['orchard'], doing: 'mổ thóc, bới đất, ấp ổ', acts: ['life_feed_hens', 'life_hug_pet'], eats: 'thóc sáng sớm', produce: 'trứng ở ổ coopNest (việc nhặt trứng chiều 14-18)', sleeps: [20.5, 5.5] },
  rabbit: { name: 'thỏ', n: 5, where: 'hutch', also: ['coop', 'orchard'], doing: 'nhảy, gặm cỏ', acts: ['life_hug_pet', 'home_pick'], eats: 'cỏ, rau', sleeps: [20.5, 5.5] },
  sheep: { name: 'cừu', n: 2, where: 'orchard', doing: 'gặm cỏ, đi lang thang dưới vườn táo', acts: ['life_feed_sheep', 'life_pat_sheep', 'home_look'], eats: 'nắm cỏ khô Nana chìa tận miệng', sleeps: [20.5, 5.5] },
  cow: { name: 'bò', n: 1, where: 'meadow', doing: 'gặm cỏ', acts: ['life_milk_cow', 'home_look'], produce: 'sữa (Nana ngồi xổm bên hông bò vắt sữa vào xô, ở đồng cỏ)', sleeps: [20.5, 5.5] },
  pig: { name: 'heo', n: 2, where: 'pigPen', doing: 'ủi đất, ăn ở máng', acts: ['life_hug_pet', 'home_look'], eats: 'rau củ ở máng', sleeps: [20.5, 5.5] },
  duck: { name: 'vịt', n: 2, where: 'pond', doing: 'bơi trên ao', acts: ['life_feed_hens', 'home_look'], eats: 'ném hạt xuống ao', sleeps: [20.5, 5.5] },
  capybara: { name: 'capybara', n: 2, where: 'hutch', doing: 'nằm thư giãn, đi chậm', acts: ['home_look'], watch: true, sleeps: [20.5, 5.5] },
};
export const animalAsleep = (hour) => hour >= 20.5 || hour < 5.5;

const inH = (h, [a, b]) => (a <= b ? h >= a && h < b : h >= a || h < b) || (b > 24 && (h >= a || h < b - 24));
/** The state of the world a place is judged by (the layer's own: game hour, weather, season). */
export function nowOf(L) {
  const w = String(L.b?.state?.weather || '');
  return { hour: L.hour(), rain: !!L.raining(), snow: /snow|tuyết/i.test(w), night: !!L.night(), season: L.season?.() || null };
}
/**
 * How well a place fits now: 0 = no (never play outside at night or in rain or snow; the pond at midnight; the hens' pen
 * when they sleep…), 1 = it can be, 2 = it fits well now. `mood` wanted (play / chill / work / rest / watch) adds a step.
 */
export function placeFit(kind, now, mood = '') {
  const p = placeInfo(kind);
  if (!p) return 1; // a thing she knows nothing of: as before
  if (p.seasons && now.season && !p.seasons.includes(now.season) && !now.snow) return 0;
  if (p.outdoor && ((now.night && !p.night) || (now.rain && !p.rain) || (now.snow && !p.snow))) return 0;
  if (now.rain && !p.rain && p.mood === 'play') return 0;
  if (!inH(now.hour, p.hours)) return 0;
  let f = inH(now.hour, p.best) ? 2 : 1;
  if (mood && p.mood === mood) f += 1;
  return f;
}
/** the short reason a place does not fit now (for the model's list), or '' when it fits */
export function whyNot(kind, now) {
  const p = placeInfo(kind);
  if (!p || placeFit(kind, now) > 0) return '';
  if (p.outdoor && now.night && !p.night) return 'ban đêm, tối ngoài sân';
  if (p.outdoor && now.rain && !p.rain) return 'đang mưa';
  if (p.outdoor && now.snow && !p.snow) return 'đang tuyết';
  return `chưa hợp giờ (${p.why})`;
}
/** one line of what a place is and when it fits, for the model: only places the page has */
export const placeLine = (kind) => { const p = placeInfo(kind); return p ? `${p.what}; ${p.mood}; ${p.why}` : ''; };

// What Nana knows of her home, for the CHAT side (the model's prompt and the keyed lore) and for code replies. One source of
// truth: PLACES / ANIMALS of places.js (the planning side) plus the three pets of the stage (cat, dog, hens). Whenever the home
// changes, change places.js (and HOME-THINGS.md); this follows by itself.
import { PLACES, ANIMALS } from './places.js';

// the pets of the stage (stage/src/home/animals.js): not in ANIMALS (those are the Zoo yard's farm animals)
export const PETS = {
  cat: 'mèo cam trắng mặt tịt, mắt tròn xoe (giống exotic), chảnh, hay giật mình, hay phán xét, hay ngủ trên giường Nana, ban đêm khi Nana ngủ thì mèo trả lời chat giúp',
  dog: 'chó pug màu kem, mặt đen, mắt lồi, đuôi xoắn, ngố, đi lạch bạch, ngủ ngáy, lúc nào cũng đói, nằm ở hiên, vẫy đuôi khi Nana lại gần hay cho gà ăn, hay đi dạo quanh sân',
};

const short = (what) => String(what).split(/[:;,(]/)[0].trim();

/** All the animals, one line each: "bò 1 (đồng cỏ phía tây), …" */
export function animalsLine() {
  const farm = Object.values(ANIMALS).map((a) => `${a.name} ${a.n}`).join(', ');
  return `mèo cam 1, chó pug 1, ${farm}`;
}

/** The short home summary put in the model's fixed prompt (cached): who lives there and the places. */
export function homeSummary() {
  const MINOR = new Set(['counter', 'cuttingboard', 'basin', 'workbench', 'table', 'sewingtable', 'armchair', 'bookshelf', 'desk', 'bed', 'windowseat', 'lamp', 'scarecrow', 'shed', 'snowman', 'laundry', 'sunflowers', 'bench', 'rocker', 'hutch', 'pigpen', 'cowfield', 'sheepfold', 'coop', 'cookstove']);
  const places = Object.entries(PLACES).filter(([k]) => !MINOR.has(k)).map(([k]) => (PLACE_KEYS[k] || k).split(',')[0]);
  return [
    'Nana lives in her own house + big yard (kitchen, bed, bookshelf, porch), not a cabin, not "in a game". True facts, never deny them:',
    `Animals: mèo cam trắng mặt tịt (ngủ trên giường Nana, chảnh), chó pug màu kem (nằm hiên, ngố, ham ăn), ${ANIMALS.hen.n} gà, bò, 2 cừu, 2 heo, 2 vịt ao, thỏ, 2 capybara.`,
    `Places: ${places.join('; ')}; hiên có ghế bập bênh, chuồng gà/thỏ/heo, vườn táo, đồng cỏ.`,
  ].join('\n');
}

// the keys (with and without accents: viewers type both) -> the places they ask about
const PLACE_KEYS = {
  swing: 'xích đu, xich du, swing', seesaw: 'bập bênh, bap benh, seesaw', carousel: 'ngựa gỗ, vòng quay, ngua go, vong quay, carousel',
  treehouse: 'nhà cây, nha cay, treehouse', telescope: 'kính thiên văn, kinh thien van, telescope', rocker: 'ghế bập bênh, ghe bap benh, hiên, hien, porch',
  bench: 'ghế dài, ghe dai, bench', pond: 'ao, cá, ca, ao cá, pond, sen', jetty: 'cầu tàu, cau tau, câu cá, cau ca, thuyền, thuyen, jetty',
  bridge: 'cầu, cau, suối, suoi, bridge', sunflowers: 'hướng dương, huong duong, hoa, sunflower', windmill: 'cối xay gió, coi xay gio, windmill',
  lamp: 'đèn đường, den duong, cột đèn', well: 'giếng, gieng, well', coop: 'chuồng gà, chuong ga, coop', cookstove: 'bếp, bep, nấu, stove, kitchen',
  wheatpatch: 'lúa mì, lua mi, ruộng, ruong, wheat', laundry: 'dây phơi, day phoi, phơi đồ, laundry', beehive: 'tổ ong, to ong, ong, mật, mat, beehive, bee',
  scarecrow: 'bù nhìn, bu nhin, scarecrow', shed: 'nhà kho, nha kho, shed', snowman: 'người tuyết, nguoi tuyet, snowman',
  hutch: 'chuồng thỏ, chuong tho, hutch', pigpen: 'chuồng heo, chuong heo', cowfield: 'đồng cỏ, dong co, meadow', sheepfold: 'vườn táo, vuon tao, orchard',
};
const ANIMAL_KEYS = {
  hen: 'gà, ga, hen, chicken, trứng, trung, egg', rabbit: 'thỏ, tho, rabbit, bunny', sheep: 'cừu, cuu, sheep', cow: 'bò, bo, cow, sữa, sua',
  pig: 'heo, lợn, lon, pig', duck: 'vịt, vit, duck', capybara: 'capybara, chuột lang',
};

/** Lore entries (the shape of lore.js: { name, keys, priority, content }) built from the home data. */
export function homeLore() {
  const norm = (s) => s.split(',').map((k) => k.trim().toLowerCase().normalize('NFC')).filter(Boolean);
  const out = [];
  const add = (name, keys, priority, content) => out.push({ name, keys: norm(keys), priority, content });
  add('home-pets', 'thú cưng, thu cung, thú, thu, pet, pets, chó, cho, cún, cun, dog, mèo, meo, cat, kitten, con gì, con gi, con vật, con vat, động vật, dong vat, animal, animals, những con, nhà có gì, nha co gi, nhà nana có, nuôi, nuoi', 8,
    `Nana's pets: a ${PETS.cat}; a ${PETS.dog}; ${ANIMALS.hen.n} hens at the coop. Yes, she HAS a dog and a cat. The yard's farm animals: ${Object.values(ANIMALS).filter((a) => a.name !== 'gà').map((a) => `${a.name} ${a.n} (${a.doing})`).join('; ')}. All animals sleep from about 20:30 to 5:30.`);
  // (owner 20/12) her clothes: no wardrobe cabinet in the house, a scarf hook by the door; she changes where she stands
  add('home-wardrobe', 'tủ đồ, tủ quần áo, tu do, tu quan ao, wardrobe, closet, chỗ thay đồ, cho thay do, phòng thay đồ, móc khăn, changing room', 6,
    `No wardrobe cabinet or changing room in the house (only ${PLACES.scarfhook.what.split(' (')[0]}): Nana changes right where she stands, on camera, with a spin and a sparkle puff (her clothes are cute and all-ages). She has hats, scarves and outfits (see wardrobe).`);
  for (const [k, keys] of Object.entries(ANIMAL_KEYS)) {
    const a = ANIMALS[k];
    add(`home-${k}`, keys, 6, `Nana's ${a.name} (${a.n}): ${a.doing}${a.eats ? `; eats ${a.eats}` : ''}${a.produce ? `; ${a.produce}` : ''}. Where: ${a.where}. ${a.watch ? 'She only watches them.' : 'She can feed or pet them.'}`);
  }
  for (const [k, keys] of Object.entries(PLACE_KEYS)) {
    const p = PLACES[k];
    if (p) add(`home-${k}`, keys, 5, `${p.what}. Mood: ${p.mood}. Best time: ${p.why}.`);
  }
  return out;
}

/** A code answer for "what pets / animals do you have?" and "do you have a dog / cat…" (lang 'en': in English). */
export function petsAnswer(plainText, who = '', lang = 'vi') {
  const p = ` ${plainText} `;
  const w = who ? ` ${who}` : '';
  if (lang === 'en') {
    const wc = who ? `, ${who}` : '';
    if (/ cho | cun | dog | shiba | pug /.test(p)) return `Yes${wc}! There's a goofy little pug lying on the porch, snoring or wagging his curly tail all day. And an orange cat and a flock of hens too~`;
    if (/ meo | cat | kitten /.test(p)) return `Yes${wc}, an orange cat with a flat, always shocked face who sleeps on my bed, and at night when I sleep the cat watches the chat for me~`;
    return `At my place there's an orange cat, a hungry little pug, ${ANIMALS.hen.n} hens, and a cow, sheep, pigs, ducks, rabbits and capybaras too${wc}~`;
  }
  if (/ cho | cun | dog | shiba | pug /.test(p)) return `Có chứ${w}, nhà Nana có bé chó pug mặt đen nằm ở hiên, ngáy khò khò, vẫy cái đuôi xoắn hoài à. Còn có mèo cam với đàn gà nữa nè~`;
  if (/ meo | cat | kitten /.test(p)) return `Có nè${w}, bé mèo cam mặt tịt hay ngủ trên giường Nana, đêm Nana ngủ thì mèo trực chat giùm á~`;
  return `Nhà Nana có bé mèo cam, bé chó pug, ${ANIMALS.hen.n} bạn gà, rồi bò, cừu, heo, vịt, thỏ với capybara nữa${w} nè~`;
}

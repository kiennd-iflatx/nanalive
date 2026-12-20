// (lively-1) writes the new job trees (trees/farm.json craft.json rainout.json errand.json concert.json balloon.json
// chores.json flowers.json) from the short lists below, in the Behavior3 file format the other trees use, and puts the
// feeding hints (FeedReact) after the feeds of hens.json and walk.json. Run again after a change of a list:
//   node scripts/lively-trees.mjs
// A beat = [card, cam, act, sec, secMax?, extra?]: one Activity (the card "Nana đang…" and the camera) + one Act (≤ 15 s);
// extra: { goto: spot, say: [key, chance], face, feed: animal (FeedReact after the act), busy }.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'trees');
let ID = 0;
const N = (name, args = {}, children = [], desc = '') => ({ id: String(++ID), name, desc, args, input: [], output: [], children });
const beat = ([card, cam, act, sec, secMax, x = {}]) => {
  const kids = [];
  if (x.goto) kids.push(N('Goto', { spot: x.goto }));
  kids.push(N('Activity', { text: card, cam, mood: x.mood || 'calm' }));
  if (x.face) kids.push(N('Face', { name: x.face, sec: Math.max(4, Math.round(sec)) }));
  kids.push(N('Act', { name: act, sec, ...(secMax ? { secMax } : {}), ...(x.busy ? { busy: true } : {}) }));
  if (x.feed) kids.push(N('FeedReact', { animal: x.feed, p: x.p ?? 0.25 }));
  if (x.say) kids.push(N('Say', { key: x.say[0], chance: x.say[1] }));
  return N('Sequence', {}, kids, card);
};
// a job (or one variant of a job): open beats, a loop of shuffled beats (minMin..maxMin real minutes), close beats
const part = ({ variant, title, cam = 'WIDE', music = 'calm', say, open = [], loop = [], loopMin = [2, 3.5], close = [], mood = 'calm' }) => {
  const head = [];
  if (variant) head.push(N('Variant', { is: variant }));
  head.push(N('Activity', { text: title, cam, mood }), N('Music', { mood: music }));
  if (say) head.push(N('Say', { key: say, chance: 0.7 }));
  const kids = [N('Sequence', {}, [...head, ...open.map(beat)], 'mở'),
    // two shuffled halves one after the other: a beat never comes twice in a row (its card would not be sent again)
    N('Loop', { minMin: loopMin[0], maxMin: loopMin[1] }, [N('Sequence', {}, [N('Shuffle', { wrap: true }, loop.slice(0, Math.ceil(loop.length / 2)).map(beat), 'nhịp A'), N('Shuffle', { wrap: true }, loop.slice(Math.ceil(loop.length / 2)).map(beat), 'nhịp B')], 'vòng')], 'vòng lặp'),
    N('Sequence', {}, [...close.map(beat), ...(say ? [N('Say', { key: say, chance: 0.4 })] : [])], 'kết')];
  return N('Sequence', {}, kids, variant || title);
};
const tree = (name, desc, parts) => {
  ID = 0;
  const root = parts.length === 1 ? part(parts[0]) : N('Selector', {}, parts.map(part), 'biến thể');
  return { version: '1.0.0', name, desc, group: ['Nana'], root: N('Sequence', {}, [root], name) };
};
const write = (name, desc, parts) => { fs.writeFileSync(path.join(DIR, `${name}.json`), JSON.stringify(tree(name, desc, parts), null, 2) + '\n'); console.log(`trees/${name}.json`); };

// ---------- the animals: every one of the yard has a daily job (owner 20/12: "use every animal we have") ----------
write('farm', '(lively-1) Chăm từng bé thú mỗi ngày: bò, cừu, heo, vịt, thỏ, capybara, cún, mèo (biến thể = con vật). Gà ở hens. Cho ăn: FeedReact (khoảng 1/4 lần các bé chen nhau / đớp).', [
  { variant: 'cow', title: 'Vắt sữa cô bò', music: 'bright', say: 'farm.cow',
    open: [['Lấy xô và ghế đẩu', 'MED', 'life_carry_tray', 4, 5, { goto: 'shed' }]],
    loop: [['Vắt sữa bò', 'MED', 'life_milk_cow', 12, 15, { goto: 'meadow', busy: true }], ['Vắt tiếp, sữa đầy dần', 'INSERT', 'life_milk_cow', 10, 13, { busy: true }],
      ['Vuốt cổ cô bò', 'MED', 'life_hug_pet', 6, 8, { face: 'love' }], ['Ôm bó cỏ khô cho bò', 'MED', 'life_bundle_wheat', 6, 8]],
    close: [['Xách xô sữa về bếp', 'FOLLOW', 'life_carry_tray', 4, 5], ['Rót sữa sang bình', 'INSERT', 'life_pour_honey', 6, 8, { goto: 'counter' }]] },
  { variant: 'sheep', title: 'Cho cừu ăn', music: 'bright', say: 'farm.sheep',
    open: [['Ôm bó cỏ khô', 'MED', 'life_bundle_wheat', 5, 6, { goto: 'shed' }]],
    loop: [['Chìa cỏ tận miệng cừu', 'MED', 'life_feed_sheep', 10, 12, { goto: 'orchard', feed: 'sheep' }], ['Vuốt lông cừu', 'CLOSE', 'life_pat_sheep', 8, 10, { face: 'love' }],
      ['Gỡ cỏ khô trên lông cừu', 'INSERT', 'life_pat_sheep', 6, 8], ['Vỗ tay gọi cừu lại', 'WIDE', 'life_clap', 4, 5]],
    close: [['Phủi tay, về hiên', 'WIDE', 'home_stretch', 4, 5, { goto: 'steps' }]] },
  { variant: 'pigs', title: 'Cho heo ăn', music: 'bright', say: 'farm.pigs',
    open: [['Xách xô rau củ', 'FOLLOW', 'life_carry_tray', 4, 5, { goto: 'compost' }]],
    loop: [['Đổ rau củ vào máng', 'MED', 'life_pour_honey', 7, 9, { goto: 'pigPen', feed: 'pig', p: 0.3 }], ['Gãi lưng chú heo', 'CLOSE', 'life_hug_pet', 6, 8, { face: 'happy' }],
      ['Thay nước máng', 'INSERT', 'life_water_dipper', 7, 9], ['Cào rơm mới vào chuồng', 'WIDE', 'life_sweep', 8, 10]],
    close: [['Rửa tay bên giếng', 'MED', 'home_crank', 5, 6, { goto: 'well' }]] },
  { variant: 'ducks', title: 'Cho vịt ăn bên ao', music: 'bright', say: 'farm.ducks',
    open: [['Vốc một nắm thóc', 'INSERT', 'home_pick', 4, 5, { goto: 'coopGate' }]],
    loop: [['Rắc thóc xuống ao', 'MED', 'life_feed_hens', 8, 10, { goto: 'pond', feed: 'duck', p: 0.3 }], ['Vỗ tay gọi vịt', 'WIDE', 'life_clap', 4, 5],
      ['Múc nước thay chậu cho vịt', 'INSERT', 'life_water_dipper', 7, 9], ['Ngồi bờ ao xem vịt bơi', 'EST', 'home_look', 6, 8]],
    close: [['Vẫy tay chào bầy vịt', 'WIDE', 'life_wave', 3, 4]] },
  { variant: 'rabbits', title: 'Cho thỏ ăn rau', music: 'bright', say: 'farm.rabbits',
    open: [['Hái mấy lá cải', 'INSERT', 'home_pick', 5, 6, { goto: 'bedCabbage' }]],
    loop: [['Rải lá cải cho thỏ', 'CLOSE', 'life_feed_hens', 7, 9, { goto: 'hutch', feed: 'rabbit' }], ['Ôm thỏ vuốt lông', 'CLOSE', 'life_hug_pet', 8, 10, { face: 'love' }],
      ['Thay rơm trong chuồng', 'MED', 'life_sweep_in', 8, 10], ['Lau máng nước', 'INSERT', 'life_wipe', 6, 8]],
    close: [['Đóng cửa chuồng thỏ', 'MED', 'home_crank', 3, 4]] },
  { variant: 'capy', title: 'Tắm cho capybara', music: 'calm', say: 'farm.capy',
    open: [['Xách xô nước', 'FOLLOW', 'life_carry_tray', 4, 5, { goto: 'well' }]],
    loop: [['Múc nước dội capybara', 'MED', 'life_water_dipper', 8, 10, { goto: 'hutch' }], ['Gãi cằm capybara', 'CLOSE', 'life_hug_pet', 7, 9, { face: 'happy' }],
      ['Bóc cam chia cho capybara', 'INSERT', 'life_peel', 7, 9, { feed: 'capybara' }], ['Vươn vai thư giãn cùng capybara', 'WIDE', 'home_stretch', 5, 6]],
    close: [['Lau khô tay', 'MED', 'life_wipe', 4, 5]] },
  { variant: 'dog', title: 'Chơi với cún', music: 'bright', say: 'farm.dog',
    open: [['Gọi cún lại', 'WIDE', 'life_wave', 4, 5, { goto: 'porch' }]],
    loop: [['Xoa đầu cún', 'CLOSE', 'life_hug_pet', 7, 9, { face: 'love' }], ['Đổ hạt vào bát cún', 'INSERT', 'life_pour_honey', 6, 8, { feed: 'dog' }],
      ['Nhặt que dưới sân', 'MED', 'home_pick', 3, 4, { goto: 'steps' }], ['Ném que, cún chạy theo', 'WIDE', 'life_cheer', 5, 6, { mood: 'happy' }], ['Chải lông cho cún', 'CLOSE', 'life_hug_pet', 8, 10]],
    close: [['Ngồi bậc thềm cạnh cún', 'WIDE', 'life_sit_porch', 6, 8]] },
  { variant: 'cat', title: 'Chơi với mèo', music: 'calm', say: 'farm.cat',
    open: [['Bế mèo lên', 'CLOSE', 'life_hug_pet', 5, 6, { goto: 'rocker' }]],
    loop: [['Ngồi ghế bập bênh vuốt mèo', 'MED', 'life_rock_chair', 10, 13], ['Đùa sợi len cho mèo vờn', 'CLOSE', 'life_knit', 8, 10, { face: 'happy' }],
      ['Rót sữa cho mèo', 'INSERT', 'life_pour_honey', 6, 8, { feed: 'cat' }], ['Gãi tai cho mèo', 'CLOSE', 'life_hug_pet', 7, 9]],
    close: [['Đặt mèo xuống ghế', 'MED', 'home_stretch', 4, 5]] },
  { variant: 'treats', title: 'Đi phát quà cho các bé', music: 'bright', say: 'farm.treats', loopMin: [3, 4.5],
    open: [['Xách giỏ quà vặt', 'FOLLOW', 'life_carry_tray', 4, 5, { goto: 'counter' }]],
    loop: [['Rải cà rốt thái cho thỏ', 'CLOSE', 'life_feed_hens', 7, 9, { goto: 'hutch', feed: 'rabbit', p: 0.4 }], ['Chìa táo cho cừu', 'MED', 'life_feed_sheep', 8, 10, { goto: 'orchard', feed: 'sheep', p: 0.4 }],
      ['Đổ bí ngô vào máng heo', 'MED', 'life_pour_honey', 7, 9, { goto: 'pigPen', feed: 'pig', p: 0.4 }], ['Rắc bánh vụn cho vịt', 'MED', 'life_feed_hens', 8, 10, { goto: 'pond', feed: 'duck', p: 0.4 }]],
    close: [['Phủi giỏ, vỗ tay', 'WIDE', 'life_clap', 4, 5, { goto: 'steps' }]] },
]);

// ---------- rain: handwork indoors, and out in the raincoat a while (owner 20/12: "both") ----------
write('craft', '(lively-1) Việc tay trong nhà (mưa hay sương thì hay làm): sửa đồ ở bàn mộc, khâu đan, ngồi bên cửa sổ.', [
  { variant: 'bench', title: 'Sửa đồ ở bàn mộc', cam: 'MED', say: 'craft.bench',
    open: [['Lấy hộp đồ nghề', 'INSERT', 'home_pick', 4, 5, { goto: 'workbench' }]],
    loop: [['Vặn chặt ốc chân ghế', 'INSERT', 'home_crank', 8, 10, { busy: true }], ['Chà giấy nhám mặt gỗ', 'CLOSE', 'life_wipe', 8, 10],
      ['Nhào cục keo gỗ', 'INSERT', 'life_knead', 6, 8], ['Thổi mùn cưa', 'CLOSE', 'life_blow_fire', 3, 4, { face: 'happy' }], ['Ướm thử chân ghế', 'MED', 'home_pick', 5, 6]],
    close: [['Lau bàn, cất đồ nghề', 'MED', 'life_wipe', 5, 6]] },
  { variant: 'sew', title: 'Khâu vá, đan len', cam: 'MED', say: 'craft.sew',
    open: [['Mở giỏ len chỉ', 'INSERT', 'home_pick', 4, 5, { goto: 'sewing' }]],
    loop: [['Đan từng mũi len', 'CLOSE', 'life_knit', 12, 15], ['Khâu lại chiếc áo sứt chỉ', 'INSERT', 'life_knit', 10, 13],
      ['Cắt chỉ thừa', 'INSERT', 'life_peel', 4, 5], ['Gấp vải ướm thử', 'MED', 'life_fold', 6, 8], ['Ngân nga khi đan', 'MED', 'life_hum', 6, 8]],
    close: [['Cất kim chỉ', 'MED', 'life_fold', 4, 5]] },
  { variant: 'window', title: 'Ngồi bên cửa sổ', cam: 'OTS', say: 'craft.window',
    open: [['Ôm chăn ra bên cửa sổ', 'MED', 'life_fold', 4, 5, { goto: 'window' }]],
    loop: [['Ngồi bên cửa sổ nhìn ra vườn', 'OTS', 'sit_window', 12, 15], ['Vẽ lên kính mờ hơi nước', 'INSERT', 'life_write', 8, 10, { face: 'happy' }],
      ['Nhấp ngụm trà ấm', 'CLOSE', 'home_tea', 7, 9], ['Đọc vài trang sách', 'MED', 'life_read', 12, 15], ['Ngân nga theo tiếng mưa', 'MED', 'life_hum', 6, 8]],
    close: [['Gấp chăn lại', 'MED', 'life_fold', 4, 5]] },
]);
write('rainout', '(lively-1) Mặc áo mưa ra ngoài một lát (rainGear: trang mặc áo mưa, việc không bị mưa cắt): đi xem chuồng trại, khơi rãnh cho vườn.', [
  { variant: 'round', title: 'Mặc áo mưa đi xem chuồng trại', cam: 'FOLLOW', music: 'rain', say: 'rainout.round', loopMin: [2.5, 4],
    open: [['Mặc áo mưa ở hiên', 'MED', 'home_stretch', 4, 5, { goto: 'porch' }]],
    loop: [['Lau nước đọng cửa chuồng gà', 'MED', 'life_wipe', 7, 9, { goto: 'coopGate' }], ['Kéo bạt che máng heo', 'MED', 'life_fold', 7, 9, { goto: 'pigPen' }],
      ['Lót thêm rơm khô cho thỏ', 'MED', 'life_sweep_in', 8, 10, { goto: 'hutch' }], ['Vỗ về cô bò ướt mưa', 'CLOSE', 'life_hug_pet', 6, 8, { goto: 'meadow' }],
      ['Nhảy qua vũng nước', 'WIDE', 'life_cheer', 4, 5, { face: 'happy', mood: 'happy' }]],
    close: [['Về hiên giũ áo mưa', 'MED', 'home_stretch', 4, 5, { goto: 'porch' }]] },
  { variant: 'garden', title: 'Mặc áo mưa ra khơi rãnh', cam: 'WIDE', music: 'rain', say: 'rainout.garden',
    open: [['Lấy xẻng ở kho', 'INSERT', 'home_pick', 4, 5, { goto: 'shed' }]],
    loop: [['Khơi rãnh thoát nước', 'MED', 'life_shovel_snow', 10, 13, { goto: 'vegRows', busy: true }], ['Che bạt cho luống cải', 'MED', 'life_fold', 7, 9, { goto: 'bedCabbage' }],
      ['Tát nước đọng ở gốc bí', 'INSERT', 'life_water_dipper', 8, 10, { goto: 'bedPumpkin' }], ['Hứng nước mưa vào lu', 'MED', 'life_carry_tray', 5, 6, { goto: 'well' }]],
    close: [['Cất xẻng, về hiên', 'FOLLOW', 'home_stretch', 4, 5, { goto: 'porch' }]] },
]);

// ---------- the day's flavours (bt-live.json flavours): their own jobs ----------
write('errand', '(lively-1) Việc ra cổng: chợ phiên (hương vị ngày "market"), dã ngoại dưới gốc táo (hương vị "picnic").', [
  { variant: 'market', title: 'Ra cổng đón xe chợ phiên', cam: 'FOLLOW', music: 'bright', say: 'errand.market',
    open: [['Xách giỏ ra cổng', 'FOLLOW', 'life_carry_tray', 4, 5, { goto: 'gate' }]],
    loop: [['Rung chuông cổng', 'MED', 'home_ring', 4, 5], ['Vẫy chào xe chợ', 'WIDE', 'life_wave', 4, 5, { face: 'happy' }],
      ['Chọn rau quả', 'INSERT', 'home_pick', 6, 8, { goto: 'gateSign' }], ['Nếm thử trái dâu', 'CLOSE', 'life_taste', 4, 5]],
    close: [['Xách giỏ hàng về', 'FOLLOW', 'life_carry_tray', 5, 6], ['Bưng giỏ đồ chợ vào bếp', 'INSERT', 'life_carry_tray', 6, 8, { goto: 'counter' }]] },
  { variant: 'picnic', title: 'Dã ngoại dưới gốc táo', cam: 'WIDE', music: 'bright', say: 'errand.picnic',
    open: [['Xách giỏ dã ngoại', 'FOLLOW', 'life_carry_tray', 4, 5, { goto: 'appleTree' }]],
    loop: [['Trải khăn dã ngoại', 'INSERT', 'life_fold', 6, 8], ['Ngồi ăn bánh', 'CLOSE', 'life_taste', 6, 8, { face: 'happy' }],
      ['Nhấp trà dưới bóng cây', 'MED', 'home_tea', 7, 9], ['Đọc sách dưới gốc táo', 'MED', 'life_read', 12, 15], ['Ngân nga theo gió', 'WIDE', 'life_hum', 6, 8]],
    close: [['Gấp khăn, xách giỏ về', 'FOLLOW', 'life_fold', 4, 5]] },
]);
write('concert', '(lively-1) Hương vị ngày "concert": hòa nhạc buổi tối trên hiên (hát, nhảy, vỗ tay, cúi chào).', [
  { title: 'Hòa nhạc buổi tối trên hiên', cam: 'WIDE', music: 'bright', say: 'concert.open', mood: 'happy',
    open: [['Bước ra giữa hiên', 'WIDE', 'life_wave', 4, 5, { goto: 'porch', face: 'happy' }]],
    loop: [['Hát một bài', 'MED', 'life_hum', 10, 13, { face: 'happy' }], ['Nhảy theo nhạc', 'WIDE', 'life_dance', 12, 15, { mood: 'happy' }],
      ['Vỗ tay theo nhịp', 'MED', 'life_clap', 6, 8], ['Giơ tay hò reo', 'WIDE', 'life_cheer', 4, 5]],
    close: [['Vẫy chào khán giả', 'MED', 'life_wave', 3, 4, { face: 'happy' }]] },
]);
write('balloon', '(lively-1) Trời có gió: thả bóng bay trên đồi.', [
  { title: 'Thả bóng bay trong gió', cam: 'WIDE', music: 'bright', say: 'balloon.open', mood: 'happy',
    open: [['Cầm bóng bay lên đồi', 'FOLLOW', 'life_balloon', 4, 5, { goto: 'hillTop' }]],
    loop: [['Giữ dây bóng bay trong gió', 'WIDE', 'life_balloon', 12, 15, { face: 'happy' }], ['Chạy theo bóng bay', 'WIDE', 'life_balloon', 10, 12],
      ['Reo lên khi bóng bay cao', 'MED', 'life_cheer', 4, 5]],
    close: [['Vẫy chào bóng bay', 'WIDE', 'life_wave', 4, 5]] },
]);
write('chores', '(lively-1) Hương vị ngày "big-clean": tổng vệ sinh nhà cửa.', [
  { title: 'Tổng vệ sinh nhà cửa', cam: 'MED', music: 'bright', say: 'chores.open', loopMin: [3, 4.5],
    open: [['Xắn tay áo', 'MED', 'home_stretch', 4, 5, { goto: 'doorInside' }]],
    loop: [['Lau bàn ăn', 'INSERT', 'life_wipe', 8, 10, { goto: 'diningTable' }], ['Rửa chồng bát', 'INSERT', 'life_wash_dishes', 10, 12, { goto: 'sink' }],
      ['Lau bụi kệ sách', 'MED', 'life_wipe', 8, 10, { goto: 'bookshelf' }], ['Quét trong nhà', 'WIDE', 'life_sweep_in', 10, 12, { goto: 'doorInside' }],
      ['Gấp chăn gối', 'MED', 'life_fold', 8, 10, { goto: 'bedSide' }]],
    close: [['Vươn vai, nhà sạch bong', 'WIDE', 'home_stretch', 4, 5, { face: 'happy' }]] },
]);
write('flowers', '(lively-1) Hương vị ngày "garden-day": chăm hoa, bó hoa cắm bàn.', [
  { title: 'Chăm hoa, bó một bó hoa', cam: 'MED', music: 'bright', say: 'flowers.open',
    open: [['Lấy kéo và bình tưới', 'INSERT', 'home_pick', 4, 5, { goto: 'shed' }]],
    loop: [['Tỉa cành hoa hướng dương', 'INSERT', 'life_reap', 8, 10, { goto: 'sunflowers' }], ['Tưới gốc hoa', 'MED', 'home_water', 8, 10],
      ['Bó một bó hoa', 'CLOSE', 'life_bundle_wheat', 7, 9, { face: 'happy' }], ['Ngửi hoa', 'CLOSE', 'home_look', 4, 5]],
    close: [['Cắm hoa vào lọ trên bàn', 'INSERT', 'home_pick', 6, 8, { goto: 'diningTable' }]] },
]);

// ---------- the feeding hints after the feeds of the old trees ----------
for (const [file, act, animal] of [['hens', 'life_feed_hens', 'hen'], ['walk', 'life_feed_hens', 'duck']]) {
  const f = path.join(DIR, `${file}.json`); const t = JSON.parse(fs.readFileSync(f, 'utf8'));
  let max = 0; const ids = (n) => { max = Math.max(max, Number(n.id) || 0); (n.children || []).forEach(ids); }; ids(t.root);
  let added = 0;
  const walk = (n) => {
    const kids = n.children || [];
    for (let i = 0; i < kids.length; i += 1) {
      const c = kids[i];
      if (c.name === 'Act' && c.args.name === act && kids[i + 1]?.name !== 'FeedReact') { kids.splice(i + 1, 0, { id: String(++max), name: 'FeedReact', desc: '(lively-1) khoảng 1/4 lần các bé chen nhau / đớp', args: { animal, p: 0.25 }, input: [], output: [], children: [] }); added += 1; }
      walk(c);
    }
  };
  walk(t.root);
  if (added) { fs.writeFileSync(f, JSON.stringify(t, null, 2) + '\n'); console.log(`trees/${file}.json: ${added} FeedReact`); }
}

// ---------- the walk: the places no job went to (proposal #7): the scarecrow, the wheat, the apple tree, the mailbox, the lamp at dusk ----------
{
  const f = path.join(DIR, 'walk.json'); const t = JSON.parse(fs.readFileSync(f, 'utf8'));
  let max = 0; const ids = (n) => { max = Math.max(max, Number(n.id) || 0); (n.children || []).forEach(ids); }; ids(t.root);
  const M = (name, args = {}, children = [], desc = '') => ({ id: String(++max), name, desc, args, input: [], output: [], children });
  const shuffle = (() => { let s = null; const w = (n) => { if (!s && n.name === 'Shuffle' && n.desc === 'các điểm dừng') s = n; (n.children || []).forEach(w); }; w(t.root); return s; })();
  const stop = (desc, spot, beats, hours) => {
    const seq = [M('Goto', { spot }), ...beats.map(([card, cam, act, sec, secMax]) => M('Sequence', {}, [M('Activity', { text: card, cam, mood: 'calm' }), M('Act', { name: act, sec, ...(secMax ? { secMax } : {}) })], card))];
    return hours ? M('AlwaysSuccess', {}, [M('Sequence', {}, [M('Hour', { from: hours[0], to: hours[1] }), ...seq], desc)], desc) : M('Sequence', {}, seq, desc);
  };
  const add = [
    stop('điểm dừng: bù nhìn (lively-1)', 'scarecrow', [['Chỉnh lại áo cho bù nhìn', 'MED', 'life_fold', 6, 8], ['Chào bù nhìn một cái', 'WIDE', 'life_wave', 3, 4]]),
    stop('điểm dừng: ruộng lúa mì (lively-1)', 'wheat', [['Vuốt tay qua bông lúa mì', 'INSERT', 'life_bundle_wheat', 6, 8], ['Hít hương lúa chín', 'WIDE', 'home_stretch', 4, 5]]),
    stop('điểm dừng: gốc táo (lively-1)', 'appleTree', [['Tựa lưng gốc táo nghỉ', 'WIDE', 'life_sit_porch', 8, 10], ['Ngân nga dưới tán táo', 'MED', 'life_hum', 6, 8]]),
    stop('điểm dừng: hộp thư (lively-1)', 'gateSign', [['Mở hộp thư xem có gì', 'INSERT', 'home_pick', 4, 5], ['Đọc tấm bưu thiếp', 'CLOSE', 'life_read', 8, 10]]),
    stop('điểm dừng: cột đèn lúc chạng vạng (lively-1)', 'lamp', [['Vặn bấc ngọn đèn đầu ngõ', 'MED', 'home_crank', 6, 8], ['Ngắm đèn vàng ấm', 'WIDE', 'home_look', 4, 5]], [16.5, 22]),
  ].filter((n) => !shuffle.children.some((c) => c.desc === n.desc));
  if (add.length) { shuffle.children.splice(shuffle.children.length - 2, 0, ...add); fs.writeFileSync(f, JSON.stringify(t, null, 2) + '\n'); console.log(`trees/walk.json: ${add.length} new stops`); }
}

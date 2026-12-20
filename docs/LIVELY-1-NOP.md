# LIVELY-1: làm live bớt nhàm (đợt 1) — NOP

Nhánh `agent/lively-1`, từ `dev` b0b4835. Chỉ brain + dữ liệu + test node (không đụng app/stage/director/stream/music/persona).
Theo `docs/LIVELY-PROPOSAL.md` và 7 câu trả lời của chủ nhân (PR #1, comment 7885050286).

## Kết quả đo (mô phỏng 3 ngày giờ thật, `node brain/scripts/lively-sim.js --seed N`)

Ngày 1 nắng, ngày 2 mưa (7–13 h, 15:30–19 h, 22–23:30 h), ngày 3 sương sáng + gió chiều. Bắt đầu 06/01/2027 05:00.
So với `dev` b0b4835 (cùng kịch bản, seed 1):

| Số đo (seed 1, ngày 1 / 2 / 3) | dev | lively-1 |
|---|---|---|
| Số loại việc trong ngày | 42 / 39 / 42 | 53 / 51 / 54 |
| Việc lặp nhiều nhất | walk 17, rainwatch 28, walk 17 | walk 12, tea 18, tea 13 |
| Lần lặp cách nhau < 90 phút / tổng lần lặp | 138/152, 151/173, 137/154 | 58/106, 92/130, 66/113 |
| Trung vị khoảng cách lặp | 39 / 31 / 42 phút | 86 / 66 / 72 phút |
| Act nhìn/nhặt (home_look + home_pick) | 37,7% / 34,0% / 37,4% | 12,2% / 13,3% / 12,7% |
| Ngắm mưa / thời gian mưa | 45% | 22% |
| Con vật có việc riêng trong ngày (bò, cừu, heo, vịt, thỏ, capybara, chó, mèo) | 0 con | cả 8 con, mỗi con ≥ 1 lần/ngày (chó, mèo 2) + gà 2 |
| Gợi ý feed_react / ngày | 0 | 36–54 |

Seed 2 và 3 cho cùng kiểu số: lặp < 90 phút 44–94 lần/ngày, trung vị 61–93 phút, nhìn/nhặt 11,5–13,3%, ngắm mưa 20–22%, đủ 9 con vật mỗi ngày.

Cùng giờ, ngày 1 so với ngày 2 (seed 1): 9:00 cho vịt ăn → đọc thơ; 14:00 đi dạo → cho heo ăn; 20:00 chill tối → chill tối;
1:00 đọc bên bếp lửa → xích đu ngắm sao. Trên dev: 9:00 hái rau ở cả ngày 1 lẫn ngày 3, 14:00 chill trưa ở cả hai.

Tiền AI: không thêm lần gọi mô hình nào (hương vị ngày, áo, câu mời gõ, feed_react đều là code + dữ liệu). Mô phỏng: 211–225 lần
`direct` / 3 ngày so với 272 trên dev (ít việc hơn vì việc dài hơn).

## Đã làm

1. **Giãn lặp ≥ 90 phút**: `gapMin` ≥ 90 cho mọi việc lặp (bt-jobs.json). Chọn việc (layer.js `candidates`) có thêm một lượt
   "gap 2/3" trước khi buông; lượt buông chỉ lấy việc đã làm lâu nhất; `perDay` nhỏ (≤ 4) giữ cả khi buông. `loopX` (dữ liệu) cho
   việc chậm dài hơn (walk, read, chill, music…), ban đêm 1:00–5:30 việc dài ×1,6 (`bt.nightLoopScale`).
2. **Mưa**: rainwatch w 2,5, `maxRainShare` 0,25 (≤ 25% thời gian mưa của ngày, lần đầu ngắm ngay). Trong nhà: `craft-bench`
   (sửa ghế ở bàn mộc), `craft-sew` (khâu đan), `window-seat` (ngồi cửa sổ, vẽ lên kính). Ra ngoài mặc áo mưa: `rain-round`
   (xem chuồng trại), `rain-garden` (khơi rãnh, che bạt), và cho vịt ăn trong mưa. Cờ mới `rainGear`: mưa không cắt việc, không hạ điểm.
3. **Act tay thật**: thay 38 node nhìn/nhặt trong garden, harvest, walk, night-round, sweep, tea, read, chill, hens,
   animals, idle-house, play, night-scope bằng act có sẵn (reap, bundle_wheat, carry_tray, water_dipper, wipe, taste, hum, fold,
   crank…), đã soát đồ cầm tay (ACT_PROPS) cho hợp: không cầm dao gỡ cỏ, không cầm muôi chìa rau.
4. **Mọi con vật có việc hằng ngày** (cây mới `trees/farm.json`): vắt sữa bò, cho cừu ăn và vuốt, cho heo ăn, cho vịt ăn bên ao,
   cho thỏ ăn rau, tắm capybara, chơi với cún, chơi với mèo (+ "phát quà" ngày của các bé). Act thiếu: không có act riêng cho
   heo/vịt/thỏ/capybara/chó/mèo, dùng act gần nhất (pour_honey = đổ thức ăn, feed_hens = rải, hug_pet, water_dipper).
5. **feed_react** (ý 4): nút `FeedReact` sau mỗi lần cho ăn (gà, vịt, heo, thỏ, cừu, capybara, chó, mèo), khoảng 1/4 lần gửi
   `{op:'feed_react', animal, kind:'jostle'|'snap'}`. Trang chưa làm (phiên chính).
6. **Hương vị ngày ngẫu nhiên** (ý 1): `bt-live.json flavours`, rút theo ngày (cùng ngày cùng vị, không trùng hai ngày liền,
   15% ngày thường): làm bánh, tổng vệ sinh, chợ phiên, hòa nhạc tối, làm vườn, ngày của các bé thú, ở nhà ấm áp, dã ngoại.
   Mỗi vị đổi trọng số và mở 1 việc riêng (`bake-more`, `deep-clean`, `market`, `concert`, `garden-flowers`, `animal-treats`,
   `picnic`). Sáng nói một câu "hôm nay là ngày…".
7. **Trọng số thời tiết** (`weatherWeights`): nắng → ngoài trời ×1,3; mưa → đồ tay ×3, đọc, nướng bánh; sương → ngồi cửa sổ ×3,
   trà; gió → `balloon` (thả bóng bay trên đồi, chỉ khi gió).
8. **Pin xoay**: truyện vui ban ngày 13:30 / 14:30 / 15:30 (dayMod 3), buổi sáng 10:30 / 11:12 (dayMod 2).
9. **Chỗ bị quên**: đi dạo ghé bù nhìn, ruộng lúa mì, gốc táo, hộp thư (gateSign), cột đèn lúc chạng vạng (16:30–22).
10. **Áo mặc** (ý 6): lệnh mới `wear {hat, scarf, coat}` (luôn gửi cả bộ, như `names`): lạnh (mùa đông, tháng 12–2, tuyết) → mũ len
    + khăn; nắng ban ngày → mũ rơm; lễ → mũ đỏ + khăn đỏ; việc `rainGear` khi mưa → áo mưa. Ba thăm dò mới: khăn màu gì, mũ nào,
    màu khăn (chiều); người thắng mặc tới hết ngày.
11. **Đêm đầy đủ** (ý 7): việc đêm lặp được nhiều hơn (perDay), mèo/khâu/cửa sổ có tới khuya, việc đêm dài hơn. 1:00–5:30 xoay
    khoảng 10 việc (xem `--rows`).
12. **Câu mời gõ** (§4): 15 câu (9 câu đề xuất + 6 câu thêm) trong `bt-live-lines.json` `prompt.*`, nói khi chat im ≥ 25 phút, tối đa
    1 câu / 75 phút, ưu tiên câu hợp việc đang làm. Dòng lớn tiếng Anh, dòng nhỏ tiếng khán giả (say của layer).

## Giao thức cho trang (phiên chính làm phía trang)

- `wear {hat: none|straw|wool|holiday, scarf: none|red|yellow|blue|green|white|pink|brown, coat: none|raincoat}`: cả bộ, gửi khi
  đổi và lại khi `hello`. Trang cũ trả `unknown op`, vô hại (OPTIONAL_OPS).
- `feed_react {animal: hen|duck|pig|rabbit|sheep|cow|capybara|dog|cat, kind: jostle|snap}`: gợi ý, gửi ngay sau act cho ăn.
  Gợi ý dùng `app/game-copy/client/src/game/feed-react.js`.
- Định nghĩa: `brain/src/protocol.js` (CMD_OPS, OPTIONAL_OPS, WEAR_*, FEED_*).

## Test

- `TZ=Asia/Ho_Chi_Minh NANA_TEST_PORT=0 npm run brain:test`: **211/211 qua** (dev: 205/205). 6 test mới `brain/test/lively.test.js`
  (giao thức, hương vị ngày, áo + áo mưa + phiếu, feed_react ≈ 1/4, câu mời gõ, một ngày mưa và một ngày nắng 24 giờ).
- Không đặt TZ (máy UTC): dev đỏ 21, nhánh này đỏ 18, toàn lỗi có sẵn do giờ máy (test dùng `new Date(2026, 11, 19, 10)` giờ máy).
- Test cũ sửa (đều vì hành vi mới, đã ghi lý do trong dòng): thăm dò có lựa chọn `wear` thay vì việc (live, interaction-first);
  ngủ đêm: việc đêm đang làm cũng tính; trà sau khủng hoảng luôn là trà (code, không còn may rủi); thẻ cùng nhịp với act
  (activity-labels); act bắt đầu đúng tick câu chat không phải "cắt ngang" (bt-script); bước "ra ao" khi đã đứng ở ao (decide-exam).

## Chưa làm / vấn đề biết

- **Lặp < 90 phút vẫn còn khoảng một nửa số lần lặp** (trung vị 61–93 phút). Một ngày thật cần khoảng 160 việc; khi mọi việc
  đều đang trong khoảng cách, code phải buông (lượt 2/3 rồi lượt buông). Muốn giữ chặt 90 phút cần thêm loại việc nữa hoặc việc
  dài hơn (`bt.loopScale` 3 → 4 là quyết định của chủ nhân). Ngày mưa tệ nhất (ít việc trong nhà): tea 16–18 lần.
- Act cho heo, vịt, thỏ, capybara, chó, mèo: chưa có act riêng (cho ăn vào máng, bế thỏ, ném que…), đang dùng act gần nhất.
- Trang chưa có `wear` (áo mưa, mũ, khăn) và `feed_react`: chưa xem được trên hình.
- Chưa xem video: các act mới (pour_honey đổ thức ăn, carry_tray xách xô, shovel_snow khơi rãnh) có thể trông lạ, cần chủ nhân xem.
- `workbench`, `sewing` thêm vào `config.json spots` để kiểm cây; trang đã có hai chỗ này (home.json).
- Câu thoại mới (160 câu `bt-lines.json`, 39 câu `bt-live-lines.json`) đề xuất, có tiếng Anh ở `i18n/lively.en.json`; không đụng persona.
- Mùa: `season()` vẫn theo đếm ngày game (7 ngày một mùa); áo lạnh dùng thêm tháng thật 12–2.

## Tệp

Code: `brain/src/bt/layer.js`, `nodes.js` (FeedReact, nightLoopScale, loopX), `live/index.js`, `live/polls.js`, mới
`live/flavour.js`, `live/outfit.js`, `live/prompts.js`, `src/protocol.js`, `src/scene/vocab.js` (nhãn home_nod).
Dữ liệu: `bt-jobs.json` (+21 việc), `bt-live.json` (flavours, weatherWeights, outfit, prompts, 3 thăm dò, pin xoay),
`bt-lines.json`, `bt-live-lines.json`, `i18n/lively.en.json`, `config.json`. Cây mới: `trees/farm craft rainout errand concert
balloon chores flowers.json` (sinh bởi `brain/scripts/lively-trees.mjs`), cây sửa: garden harvest walk night-round sweep tea read
chill hens animals idle-house play night-scope. Mô phỏng: `brain/scripts/lively-sim.js`. Test: `brain/test/lively.test.js`.

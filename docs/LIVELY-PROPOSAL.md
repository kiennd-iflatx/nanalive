# Làm cho live sống động: đề xuất (nghiên cứu, không code)

Nhánh `agent/lively-proposal`, từ `dev` 3fe193e. Câu hỏi của chủ nhân: "hôm nay, ngày mai sẽ ra sao, có nhàm có chán không?"
Trả lời ngắn: **có, sẽ nhàm** khi chuyển sang giờ thật, trừ khi đổi vài con số và thêm việc. Bằng chứng ở dưới.
Không đề xuất lại những thứ đang làm: interaction-first, cưỡi chó, mèo đánh chó, nhật ký, sự cố ngẫu nhiên (đã duyệt).

## 1. Một ngày của người xem (giờ thật VN, 10 phút mỗi mốc)

Nền: hôm nay 152 việc / 82 tên khác nhau / trung bình 4,0 phút (log 07:33–17:15). Khi một ngày game = 90 phút
(`brain/src/bt/clock.js` PHASES) thì việc "một lần mỗi ngày" lặp 16 lần một ngày thật, nên "Cho gà ăn sáng" 9 lần.
Sang giờ thật (`docs/INTERACTION-FIRST.md`), việc một lần mỗi ngày chỉ còn 1 lần, nhưng khoảng trống giữa chúng
sẽ do **khoảng 9 việc lặp được** lấp: tea, sweep, walk, read, music, play, chill, rainwatch, idle-house
(`brain/bt-jobs.json` 209, 220, 337, 262, 432, 418, 380, 325, 565). 4 phút mỗi việc thì **mỗi việc quay lại khoảng 40 phút
một lần**, tức 15 đến 20 lần tea/quét/đi dạo một ngày.

| Giờ | Người xem thấy | Chỗ nhàm |
|---|---|---|
| **9:00** | Gà đã cho ăn xong (pin animals-morning 7:00, bt-live.json:351), đang tưới/làm vườn/phơi đồ (bt-jobs 74, 87). | garden 12/14 act là `home_look`/`home_pick`: camera thấy cùng một cúi nhìn, nhặt suốt vài phút. Tưới, vườn, thu hoạch trông giống nhau trên hình. |
| **14:00** | Chill trưa, đọc sách, chơi xích đu/bập bênh (PickThing), có thể nướng bánh. 14:30 truyện vui (pin 371). | Đọc sách (`life_read` 24 node) là ngồi yên. Truyện vui cố định 14:30 mỗi ngày. Nếu mưa: rainwatch w4, không giới hạn lần (bt-jobs 325), dễ chiếm hàng giờ ngồi nhìn mưa. |
| **20:00** | Nấu tối xong, chill tối, 20:24 viết nhật ký (pin 377), 21:00 truyện ngủ (pin 384), ngắm sao nếu trời quang (404). | Ổn nhất trong ngày vì có pin. Nhưng người xem hằng ngày thấy **đúng một thứ tự ở đúng giờ** mỗi tối. |
| **1:00** | Theo INTERACTION-FIRST: thức sau giấc ngắn, việc đêm (đèn lồng, kính viễn vọng, đọc bên bếp lửa…). | Phần lớn việc đêm chưa có cây; nếu chỉ còn read-night + stargaze thì 1:00 đến 6:00 xoay 2 việc. |

Người quay lại cùng giờ mỗi ngày sẽ thấy lại: 7:00 gà, 14:30 truyện vui, 20:24 nhật ký, 21:00 truyện ngủ (bt-live.json 348–390)
và cùng nhóm việc ở cùng giờ vì khung giờ việc cố định (vd hens 5–10, cook-lunch 10–13, fish 15–19).
Không có gì phụ thuộc ngày trong tuần (không có code weekday trong `brain/src/bt`).

## 2. Kiểm kê: đồ có sẵn mà ít hoặc chưa dùng (rẻ nhất)

**Act** (đếm 429 node Act trong `brain/trees/*.json`): `home_look` 82 + `home_pick` 80 = 37%.
- Chưa dùng trong cây nào: `life_milk_cow`, `life_feed_sheep`, `life_pat_sheep`, `home_ring`, `home_nod`, tư thế nhảy, câu cá dạng ngồi.
  Đã có trong `stage/src/act-map.js` 34, 94–96 (milk_cow có `animal:'cow'`, feed_sheep có bó cỏ).
- Chỉ 1 node: `life_balloon`, `pour_honey`, `reap`, `bundle_wheat`, `chop`, `peel`, `serve`, `carry_tray`, `water_dipper`, `blow_fire`, `fish_reel`, `curtains_open/close`.
- Cây nghèo act nhất (act nhìn/nhặt / tổng): garden 12/14, harvest 10/14, project-luong-hoa 10/13, stargaze 9/13, walk 12/23, hens 8/15.
  Cây tốt: cook 17 act khác nhau / 20, bake 15/20.

**Chỗ** (`stage/data/home.json`, 60 spot): chưa cây nào ghé `workbench`, `sewing`, `armchair`, `windowInside`, `porch_rocker`,
`porch_table`, `porchStepsSeat`, `flowers`, `tree_1..3`, `feedBin`, `mailbox`, `gate`, `lampPost`, `beehiveView`, `scarecrow`,
`wheatField`, `bed_1..6`, `laundryLine`, `diningTableS`.

**Con vật**: số thẻ chữ trong cây: gà 26, cá 9, heo 8, ong 5, mèo 1, chó 0, bò 0, cừu 0, capybara 0.
Nhà có bò 1, cừu 2, heo 2, vịt 2, capybara 2, thỏ 5 (`app/game-copy/shared/game-data/homestead.json` animals).
Cây `animals.json` chỉ là: ra cổng, chọn một thứ, nhìn, ngồi hiên.

**Tính năng game copy dùng lại được** (`app/game-copy/client/src/game/`):
- `feed-react.js`: khoảng 1/4 lần cho ăn có phản ứng hài (con vật nhảy đớp, đồ ăn bay trúng con bên cạnh bị tát).
- `comedy/comedy.js`: tát, phạt, gag (rơi, ngỗng, lưới, bạt nhún, quạt).
- `pet-strokes.js`, `pet-train.js`: vuốt ve, dạy thú.
- `wear.js`: đổi màu quần áo, mũ. `mounts.js`: tư thế cưỡi.
- `homestead/young.js`: gà con đi theo gà mẹ. `crops.js`: hái và mọc lại. `chimney-smoke.js`. `sky-life.js`: đom đóm.
- `shared/game-data/moment.json` "moment.kinds": diễu hành chim cánh cụt, khỉ và vỏ chuối, voi phun nước, đom đóm.
  Mẫu dữ liệu tốt cho sự cố và đoàn vịt đã duyệt.

## 3. Đề xuất, xếp theo tác động / chi phí

D = chỉ sửa dữ liệu (json). C = cần code. Test chung: `node brain/scripts/bt-sim.js 24 --live` (và `--seed N`, `--season winter --snow`),
`NANA_TEST_PORT=0 npm run brain:test`.

1. **Giãn lặp việc** (D+C nhỏ). Người xem thấy: cùng một việc không quay lại trong 2 giờ. Thêm `gapMin` vào job lặp
   (tea, sweep, walk, music, play, read, chill-*: 90–150 phút); layer.js:1039 bỏ ứng viên còn trong gap. Code khoảng 5 dòng,
   giá trị trong bt-jobs.json. Test: sim 24h, đếm khoảng cách giữa 2 lần cùng job ≥ gap.
2. **Mưa không nuốt cả buổi** (D). rainwatch: w4 xuống 1,5, thêm `gapMin` 120, và mưa thì tăng read/bake/music/sewing trong nhà.
   Test: sim với mưa, rainwatch ≤ 25% thời gian mưa.
3. **Đổi act nhìn/nhặt bằng act có thật** (D). garden/harvest/walk/hens: thay một nửa `home_look`/`home_pick` bằng
   `reap`, `bundle_wheat`, `water_dipper`, `carry_tray`, `chop`, `pour_honey`. Người xem thấy tay làm việc khác nhau.
   Test: script đếm act, tỷ lệ look/pick < 20%; xem video một vòng.
4. **Việc cho bò, cừu, capybara, chó, mèo** (D). 4 job mới dùng act sẵn có: vắt sữa bò (`life_milk_cow`, sáng), cho cừu ăn rồi
   vuốt (`life_feed_sheep`, `life_pat_sheep`), tắm capybara ở ao, chải lông mèo trên hiên (`porch_rocker`). Mỗi job oncePerDay,
   thẻ chữ trong bt-lines. Test: sim 3 ngày, mỗi con xuất hiện ít nhất 1 lần/ngày.
5. **Lịch theo ngày trong tuần** (C nhỏ + D). `bt-live.json` thêm `weekday: {"0": {"weights": {...}, "pins": [...]}}`.
   Ví dụ: Thứ 2 làm bánh, Thứ 4 chợ phiên (đi cổng, `mailbox`), Thứ 6 tối hòa nhạc, Chủ nhật dọn nhà lớn + giặt.
   Người quay lại mỗi ngày thấy ngày khác nhau mà vẫn học được lịch. Test: sim với ngày giả 7 ngày, so danh sách việc.
6. **Pin xoay vòng** (D). Truyện vui 14:30 thành 13:30 / 14:30 / 15:30 theo ngày (`dayMod` đã có ở pin gà, bt-live.json:354).
   Test: sim 3 ngày, giờ truyện khác nhau.
7. **Ghé các chỗ bị bỏ quên** (D). Thêm vào cây walk / chill các điểm `flowers`, `tree_1..3`, `scarecrow`, `wheatField`,
   `beehiveView`, `lampPost` (tối: thắp đèn), `mailbox` (sáng: xem thư, đọc to "thư" từ người xem). Test: sim, đếm spot ghé.
8. **Việc tay trong nhà** (D, cần kiểm act ngồi). `workbench` (sửa đồ), `sewing` (khâu: nối với dự án khăn len),
   `armchair` + `windowInside` (ngồi cửa sổ khi mưa). Test: sim mưa, thấy 3 chỗ này.
9. **Cho ăn có phản ứng hài** (C, copy). Dùng `feed-react.js` trong hens/animals: 1/4 lần cho ăn có con nhảy đớp hoặc tranh nhau.
   Rất hợp chuyện "camera thấy tay và việc". Test: lab trang, đếm phản ứng trong 20 lần cho ăn.
10. **Trời và mùa đổi nhịp** (D). `bt-seasons.json` đã có weights theo mùa; thêm trọng số theo thời tiết hôm nay
    (nắng: ra ngoài nhiều, sương mù sáng: trà bên cửa sổ, gió: thả bóng bay `life_balloon`). Test: sim từng loại trời.
11. **Thăm dò nhiều hơn và đáng gõ hơn** (D). Ngoài việc nâng lên ≥30 câu (đang có worker làm), thêm loại câu
    "chọn mũ hôm nay", "đặt tên bánh mới", "con nào được tắm trước". Test: brain:test cho polls schema.
12. **Đồ mặc theo ngày / theo phiếu** (C, copy `wear.js`). Mũ len khi lạnh, mũ rơm khi nắng, áo đỏ ngày lễ; người xem chọn
    màu khăn. Test: lab nhìn hình.
13. **Gà con theo mẹ, khói bếp, đom đóm** (C nhỏ: đã import một phần). `young.js` và `sky-life.js` đã được app import
    (grep `app/src`); cần bật trong cảnh nhà và nối giờ: gà con buổi sáng, khói khi nấu, đom đóm 20:00–23:00. Test: xem video.
14. **Dự án nhiều ngày hiện trên hình** (D + một ít C). Dự án đã có (`trees/project-*.json`); cho người xem thấy tiến độ:
    hàng rào/luống hoa lớn dần mỗi ngày. Test: sim 5 ngày, bước dự án tăng.

Năm việc đầu (1, 2, 3, 4, 6) gần như chỉ là dữ liệu và trả lời đúng câu "ngày mai có nhàm không".

## 4. Những câu làm người xem muốn gõ

Quy tắc: dòng lớn tiếng Anh, dòng nhỏ tiếng của khán giả.

- Đoán: "Guess what I'm baking. First right guess names it!" / "Đoán xem mình nướng gì, ai đoán trúng thì đặt tên!"
- Chọn: "Which hen gets the first grain? Type A, B, C or D" / "Con gà nào được ăn trước? Gõ A, B, C hay D"
- Kể: "What did you eat today? I'll cook the same tonight" / "Hôm nay bạn ăn gì? Tối mình nấu y vậy"
- Giúp: "Help! The sheep won't come. Call her name in chat!" / "Cứu! Cừu không chịu về. Gọi tên nó trong chat đi!"
- Thư: "Any letter for me today? Write one, I'll read it at the mailbox" / "Hôm nay có thư không? Viết đi, mình đọc ở hộp thư"
- Đặt tên: "This cow has no name yet…" / "Bò này chưa có tên…"
- Chúc ngủ: "Say good night and I'll put your name in my diary" / "Chúc ngủ ngon đi, mình ghi tên bạn vào nhật ký"
- Thời tiết nơi bạn: "Is it raining where you are?" / "Chỗ bạn có mưa không?" (trả lời làm Nana mặc áo mưa hay không)
- Thách: "Bet I can catch a fish in 3 tries. Yes or no?" / "Cá là 3 lần mình câu được cá. Có hay không?"

## 5. Câu hỏi chỉ chủ nhân trả lời được

1. Lịch theo ngày trong tuần: chủ nhân muốn mỗi thứ có "chủ đề" cố định (người xem học được) hay ngẫu nhiên hoàn toàn?
2. Một việc được lặp tối đa mấy lần mỗi ngày thật thì chủ nhân thấy ổn (đề xuất: việc lặp cách nhau ≥ 90 phút)?
3. Mưa cả ngày: Nana ở trong nhà làm đồ tay, hay vẫn mặc áo mưa ra vườn một lúc?
4. Phản ứng hài khi cho ăn (con vật tát nhau): hợp kênh chill hay quá ồn?
5. Thêm con vật vào việc hằng ngày: chủ nhân ưu tiên con nào (bò, cừu, capybara, chó, mèo)?
6. Đồ mặc do người xem chọn: được phép, hay Nana tự mặc theo trời?
7. 1:00 đến 6:00 khi ít người xem: giữ việc đêm đầy đủ hay cho nghỉ dài hơn để tiết kiệm tiền AI?

## Chưa làm / giới hạn

- Đây là đọc code và log, chưa chạy sim 3 ngày trên giờ thật (nhánh interaction chưa vào dev). Con số "40 phút một lần" là ước tính
  từ 9 việc lặp × 4 phút.
- Chưa kiểm từng act mới (mục 3, 4, 8) có clip đẹp trên hình; cần xem video sau khi đổi.
- Chưa đo chi phí AI của các đề xuất; hầu hết không thêm lần gọi AI.

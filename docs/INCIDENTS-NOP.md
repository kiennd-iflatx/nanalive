# INCIDENTS: chuyện bất ngờ + câu được cá — NOP

Nhánh `agent/incidents`, từ `dev` b8e4750. Chỉ brain + dữ liệu + test node. Không đụng app/stage/director/stream/music/persona.
Theo việc giao trên PR #1 (comment 7886389170).

## Kết quả

- `TZ=Asia/Ho_Chi_Minh NANA_TEST_PORT=0 npm run brain:test`: **233/233 đạt** (dev 224 + 9 test incidents; sửa 1 dòng
  trong test cũ diary-records, xem dưới).
- `node --test brain/test/incidents.test.js`: 9/9 đạt.
- Mô phỏng 3 ngày giờ thật: `TZ=Asia/Ho_Chi_Minh node brain/scripts/incidents-sim.js --seed N` với seed 1, 2, 3.
  Cả ba seed đạt mọi kiểm tra, mã thoát 0.
- Tiền AI: **không thêm lần gọi mô hình nào** (code + dữ liệu `brain/bt-incidents.json`).

| Seed | Ngày 1 nắng | Ngày 2 tuyết phủ cả ngày | Ngày 3 nắng, tuyết tan 11:00 | Câu được cá |
|---|---|---|---|---|
| 1 | 5 vụ | 6 (có người tuyết, bò đá) | 5 (người tuyết tan 11:30) | 0 |
| 2 | 6 + 1 cá (tí hon) | 5 (có người tuyết) + 1 cá (to) | 5 | 2 |
| 3 | 5 | 6 (có người tuyết, bò đá) | 6 (bò đá) | 0 |

Kiểm tra trong mô phỏng (mỗi ngày): 4–8 vụ; không hai vụ cách nhau dưới 30 phút (gần nhất 102 phút; sau một lần câu được cá đúng 30 phút); người tuyết chỉ khi
tuyết phủ sân; bò đá chỉ trong lúc vắt sữa hoặc ngay sau; không vụ nào khi Nana ngủ.

Ví dụ (seed 2, ngày 1): 06:25 bò đá xô sữa, 08:07 gà xổng chuồng, 10:32 mèo kẹt mái, 12:58 cún đuổi bướm, 15:22 câu được cá
tí hon, 15:52 vịt diễu hành, 17:46 cún đuổi bướm. Nhật ký tối đọc: "At home today: I caught a fish, the hens escaped once
and the cow kicked the milk bucket once."

## Cách chạy (brain)

Module `brain/src/bt/live/incidents.js`, cờ `live.incidents` (mặc định bật), dữ liệu `brain/bt-incidents.json`.

- **Lịch trong ngày**: mỗi ngày live có 4–6 "khe" giờ ngẫu nhiên (theo ngày, rải đều 7:00–21:30). Tới khe, nếu Nana rảnh thì
  chọn một sự cố theo trọng số trong số những cái hợp lúc đó. Khe không tìm được lúc rảnh trước khe sau thì bỏ.
- **Rảnh nghĩa là**:
  - thức, không crisis;
  - không đang trả lời chat, không có dòng chat nào trong 60 s;
  - không có màn nào đang chạy (donate, pick, dance…), không poll, không giờ học;
  - đang làm việc của mình: không phải việc người xem nhờ, không anchor, không việc live (cưỡi chó, cãi nhau, nhật ký, kể chuyện).
- **Giãn cách**: không hai vụ trong 30 phút; mỗi loại có `gapMin` và trần mỗi ngày; cả ngày tối đa 8.
- **Điều kiện từng loại** (dữ liệu): giờ, thời tiết (`dry` = không mưa/tuyết rơi), tuyết phủ sân, con vật còn thức
  (gà/vịt/bò ngủ 20:30–5:30; chó mèo luôn có), đi theo việc nào.
- **Bò đá**: không theo khe. Trong một lần vắt sữa (`farm-cow`), sau 60 s tung xúc xắc một lần (40%). Nếu trúng, bò đá ngay
  khi Nana rảnh, trong 6 phút.
- **Màn diễn** chạy như side tree (việc đang làm tạm dừng rồi làm tiếp): câu nói (dòng to tiếng Anh, dòng nhỏ theo khán giả),
  act của Nana, op `incident` cho trang.
- **Người xem trước**: nếu một yêu cầu của người xem (pick, nhảy, màn donate…) xếp hàng sau màn đang chạy, màn bị cắt ngay
  (gửi `phase:'end'` để trang đóng lại), yêu cầu của người xem chạy tiếp.
- **Nhờ chat giúp** (theo `askChance`): Nana nói "Help! Type "cluck" so the hen comes back!". Nếu gà đã có tên do người xem
  đặt thì gõ tên gà. Người đầu tiên có chữ đúng trong 45 s được cảm ơn tên. Không ai gõ thì Nana tự lo. Tên bẩn, số điện
  thoại, link → "bạn".
- **Câu được cá**: việc câu (`fish`, `fish-night`) kết thúc bình thường (`done`, không bị cắt vì đi ngủ hay vì yêu cầu) thì
  có xác suất câu được: 6%, nhân 3 lúc bình minh 5–7:30 và hoàng hôn 17–19:30; không câu được 23:30–0:45.
  - Cỡ cá: tí hon 50%, nhỏ 35%, to 15% (cá tí hon là vui nhất).
  - Gọi `records.catchFish()` (chuỗi "ngày liền cần câu chưa câu được cá" về 0) và `records.inc('fishCaught')`.
  - Không tính vào 4–8 vụ của ngày, nhưng sau đó 30 phút cũng không có vụ khác.
- **Người tuyết**:
  - Chỉ khi tuyết phủ sân (`cover > 0.25`), 8–17 h. Đắp 3 bước ở một chỗ (`snowman`, `plot`, `stones`, `orchard`, chỉ chỗ
    trang có).
  - Trạng thái lưu (`memory.meta.liveSnowman`). Trang tải lại thì nhận lại người tuyết. Hết tuyết 30 phút thì tan.
  - Việc cũ "Đắp người tuyết nhỏ" (lúc tuyết đang rơi) cũng tính là một người tuyết đứng tới khi tan, nên không đắp hai cái
    một ngày.
- **Records** (`bt-records.json`): `incidents`, `hensEscaped`, `duckParades`, `cowKicks`, `catRoof`, `dogButterflies`,
  `snowmen`, `fishCaught`.
- **Nhật ký tối**: một dòng về chuyện hôm nay, tối đa 3 loại, loại hiếm trước, kèm tên người đã giúp. Ví dụ "Hôm nay nhộn
  nhịp ghê: gà xổng chuồng 2 lần và mèo kẹt trên mái. Bin còn giúp Nana gọi các bé nữa."
- Xúc xắc riêng (`seededRandom`): không làm lệch chuỗi ngẫu nhiên của layer.

## Op xuống trang: `incident` (trong OPTIONAL_OPS, trang cũ bỏ qua)

Trường: `kind`, `phase` (`start` | `step` | `end`), và tuỳ loại `n` (1–5), `i` (0–5), `step` (0–3), `sec` (1–30),
`size` (`tiny` | `small` | `big`), `spot`, `what` (`ladder` | `knock` | `release` | `keep`). Kind lạ thì `makeCmd` ném lỗi.

| kind | Op gửi | Trang cần hiện |
|---|---|---|
| `hens_escape` | `start {n}` → `step {i}` cho từng con → `end {n}` | Cửa chuồng mở, n con gà chạy tán loạn quanh sân. Mỗi `step i`: con thứ i về chuồng (Nana `home_pick` 3 s trước mỗi con). `end`: đóng cửa chuồng. |
| `duck_parade` | `start {sec:18}` → `end` | Vịt đi hàng một từ ao băng qua sân rồi về ao, khoảng sec giây. Máy quay rộng. |
| `cow_kick` | `start` → `end` | Bò hất chân, xô sữa đổ, vũng sữa trên cỏ. Nana `life_shock`, `life_sulk`, rồi `life_wipe` 8 s lau. `end`: vũng sữa biến mất, xô dựng lại. |
| `cat_roof` | `start` → `step {what:'ladder'}` → `end` | Mèo đứng trên mái nhà kêu meo (âm thanh). `ladder`: cái thang dựng vào tường. `end`: mèo tự nhảy xuống đất đẹp như diễn viên, cất thang. |
| `dog_butterfly` | `start {sec:12}` → (`step {what:'knock'}`) → `end` | Một con bướm bay, cún phóng theo vòng vòng. `knock`: cún làm đổ một đồ nhỏ (chậu, thúng). `end`: bướm bay mất, cún về chỗ Nana (`life_hug_pet`). |
| `snowman` | `step {step:1,spot}` → `step {step:2,spot}` → `step {step:3,spot}`; lúc trang tải lại: `step {step:3,spot}`; tan: `end {step:0,spot}` | Bước 1 thân, 2 đầu, 3 mặt + mũi cà rốt + khăn, đứng ở `spot`. Giữ tới khi nhận `end`. Nana đi tới spot (`goto`), `life_roll_snow`. |
| `fish_catch` | `start {size}` → `end {size, what:'release'\|'keep'}` | Con cá theo cỡ giãy trên dây câu (Nana `life_fish_reel`). Tí hon/nhỏ: `release` thả về hồ. To: `keep`, Nana `life_cheer` khoe. |

Card camera: WIDE cho gà, vịt, mèo, cún; MED cho bò đá, người tuyết, câu cá (thấy tay). Act Nana dùng đều là act đã có:
`home_pick`, `home_look`, `life_clap`, `life_cheer`, `life_shock`, `life_sulk`, `life_wipe`, `life_hug_pet`, `life_roll_snow`,
`life_fish_reel`; sticker `startled`, `breathless`, `worried`, `puzzled`, `laugh`, `happy`, `smug`.

## Test mới (`brain/test/incidents.test.js`, 9 test)

1. Điều kiện:
   - giờ, mưa (gà ở trong, vịt thích mưa), tuyết phủ, con vật ngủ (chó luôn có), trần, giãn cách;
   - lịch 4–6 khe/ngày trong giờ, khác nhau theo ngày;
   - khe không bao giờ chọn bò đá hay người tuyết khi không có tuyết;
   - bò đá chỉ theo vắt sữa (không theo việc khác, không theo lần vắt hỏng), đá ngay trong lúc vắt.
2. Trần + giãn cách: một ngày thật 4–8 vụ, không hai vụ dưới 30 phút, mỗi loại trong trần. Chặn bởi `gap` và `cap`.
3. Không khi đang chat (chat trong 60 s, đang trả lời), một giờ chat liên tục thì không vụ nào; đang ngủ thì chặn, không câu
   được cá.
4. Nhờ chat:
   - nói chữ cần gõ, người đầu tiên được cảm ơn tên, người thứ hai không;
   - dòng không liên quan không bị lấy;
   - số điện thoại không bao giờ được đọc;
   - không ai giúp thì màn vẫn xong.
5. Records + nhật ký: đếm, "gà xổng chuồng 2 lần" / "hens escaped twice", tên người giúp, 1 lần không kèm số.
6. Câu cá: câu bị cắt ngang không được cá; bình minh/hoàng hôn cao hơn trưa; hiếm (< 20%); cỡ cá (tí hon nhiều nhất);
   chuỗi ngày không cá về 0; `fishCaught` +1; không tính vào số vụ của ngày.
7. Người tuyết: chỉ khi tuyết phủ, 3 bước cùng spot, lưu, trang tải lại thì gửi lại, tan sau `meltMin` (không tan ngay), việc
   đắp người tuyết cũ cũng tính.
8. Op trang: kẹp giá trị, chặn chữ lạ trong spot, kind lạ ném lỗi; mọi kind đều có start và end, có dòng tiếng Anh.
9. Người xem trước: yêu cầu của người xem đến giữa màn thì màn bị cắt, trang nhận `end`, yêu cầu chạy tiếp.

## Đổi trong code cũ

- `brain/src/protocol.js`: op `incident` (+ `INCIDENT_KINDS`, `INCIDENT_PHASES`, `INCIDENT_WHAT`, `FISH_SIZES`).
- `brain/src/bt/nodes.js`: node `IncidentStep` (đã chạy `node scripts/bt-nodes.js`).
- `brain/src/bt/live/index.js`: tạo, `step`, `onChat` (ngay sau phiếu bầu), `onHello`, `noteJournal`.
- `brain/src/bt/live/diary.js`: ghi chuyện + người giúp trong ngày, một dòng nhật ký.
- `brain/src/scene/sim.js`: `sim.cover` (tuyết phủ) gửi trong state, cho test và mô phỏng.
- `brain/test/diary-records.test.js`: test cũ giả một ngày câu cá rồi chờ chuỗi "không cá" thành 1. Giờ câu xong có thể
  câu được, nên test đặt `fish.base = 0` cho ngày đó.

## Chưa làm / vấn đề biết

- **Phía trang chưa làm**: app/stage chưa vẽ gì cho op `incident` (bảng trên là việc của session chính). Hiện trang cũ bỏ qua
  op này. Nana vẫn nói, làm act, card camera, nhưng chưa có gà chạy, thang, người tuyết, con cá.
- Giờ các khe chỉ theo ngày (không theo seed), nên ba seed trong mô phỏng có giờ khe giống nhau; loại sự cố thì khác.
- Chat dày (dưới 60 s một dòng) thì không có sự cố nào: đúng luật "không khi đang trả lời chat", nhưng ngày đông khách có thể
  ít hơn 4 vụ.
- Người tuyết chỉ thử với chỗ có trong bản đồ test (`snowman`, `plot`, `stones`, `orchard`); trang thật cần có ít nhất một chỗ
  trong danh sách (nếu không có thì vẫn gửi tên đầu danh sách).
- Bò đá trong lúc vắt sữa dựa vào thời gian chạy việc (60 s), không bám đúng nhịp act vắt sữa của cây `farm`.
- Test phụ thuộc múi giờ như các test khác: chạy với `TZ=Asia/Ho_Chi_Minh`.

## Câu đề xuất cho persona (không sửa `brain/persona/**`)

- "Nhà Nana lâu lâu có chuyện bất ngờ lắm: gà vượt ngục, mèo leo mái, cún đuổi bướm… mọi người nhớ giúp Nana gọi các bé nha."
- "Cần câu của Nana nổi tiếng là không câu được cá. Mà câu được thì toàn cá bé xíu."

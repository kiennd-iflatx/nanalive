# BRAIN-DECIDE-NOP: nộp việc `docs/BRAIN-DECIDE-DEV.md` (nhánh `agent/brain-decide`)

Lớp quyết định: AI làm đạo diễn, cây là kỹ năng, sticker trên đầu, khoảnh khắc người xem, tự học kỹ năng.
Làm từ `dev` 0b6070d. Đã gộp `dev` 3 lần: b294438 (âm thanh), a777d87 (bản đầu đã gộp + đồ chơi + `docs/HOME-THINGS.md`), **07f929e** ("dùng lại đồ của game": sticker của game qua `stage.nana.sticker` → `feel()`, 18 act `sticker_<feeling>`).

- Xung đột ở `brain/src/scene/vocab.js`: giữ cách lọc `acts` của brain, nâng giới hạn lên 30 như dev.
- Xung đột ở `stage/src/act-map.js`: lấy bản của dev.
- **`stage/` và `app/` giờ y hệt `dev`** (không xoá act `sticker_<feeling>`).

**Bổ sung sau 3 comment trên PR #1 (7879114443, 7879150142, 7879170834):**
- **Sticker:** dùng bong bóng cảm xúc của game, theo cách app đang xử lý.
  - Brain gửi **act phủ `sticker_<feeling>`**. App map act này sang `stage.nana.sticker` → `feel()` của game.
  - `feeling` đúng tên game.
- **Đồ trong nhà:**
  - Thêm act mới theo hợp đồng.
  - Có việc "Ra sân chơi", ghế bập bênh khi đọc, kính khi ngắm sao, lời nhờ "đi xích đu đi".
  - Mọi `thing` trong `state.things` có ít nhất một việc dùng tới.
  - AI chỉ thấy đồ có thật.

Phạm vi: `brain/` (+ NOP). So với `dev`: `stage/`, `app/`, `director/` không đổi gì.

## Số đo (máy Duet, không GPU, đồng hồ ảo, AI giả có kịch bản)

| Thứ | Kết quả |
|---|---|
| `npm run brain:test` | **126/126** (102 cũ + 17 nhóm thi + 7 test đồ trong nhà) |
| `cd stage && npm test` | **123/123** (stage y như dev) |
| `cd app && npm test` + `npm run build` | **37/37**, build OK (app y như dev, trừ việc bỏ sticker) |
| `cd director && node --test test/*.test.js` | **33/33** (không đổi gì ở đây) |
| Bộ thi `brain/test/decide-exam.test.js` | **35 tình huống, 17/17 nhóm đạt** (bảng dưới) |
| bt-sim 24 h (seed 7, 3, 11, đông + tuyết) | thức: im lâu nhất **15,0 s** cả 4 lần; cùng cây 2 lần liền **0**; câu lặp trong 2 h **0** |
| Đổi việc | 379–394 việc/24 h (~16/giờ tính cả đêm); AI chọn việc kế **204–228 lần/ngày** (~9/giờ), code chọn phần còn lại (đêm, lời nhờ) |
| Chi phí (ước, Haiku) | **0,12–0,13 USD/ngày** (trần 5), ~210 lần gọi `direct`/ngày |
| Test đồ trong nhà `brain/test/home-things.test.js` | **7/7**, đọc thẳng bảng `docs/HOME-THINGS.md` (31 đồ) + 2 đồ lạ |
| bt-sim 24 h `--things` (đồ thật, seed 7, 3, 11, đông) | im lâu nhất khi thức **15,0 s**; lặp cây **0**; câu lặp **0**; "Ra sân chơi" **6–12 lần/ngày**; sửa chỗ đi (goto fix) **0** |
| Nói | tối đa 3 câu/phút khi đông (đông + tuyết: 4/phút lúc vắng, giới hạn vắng là 10) |

### Bộ thi (phản xạ = mặt / gật đầu / sticker đầu tiên; "im" = khoảng dài nhất không lệnh thân)

| # | Tình huống | Phản xạ | Im lâu nhất | Kết quả |
|---|---|---|---|---|
| 1 | "ôm gà đi" (làm được) | 0,25 s | 15,0 s | ra chuồng, `life_hug_pet`, sticker loving, rồi **về lại chỗ làm** |
| 2 | "đi bơi đi" (không được) | 0,25 s | 6,3 s | "Nana không biết bơi đâu Bin ơi, ra bờ ao ngắm cá thôi nha~", ra ao |
| 3 | "leo cây đi" | 0,25 s | 15,0 s | không leo, đứng ngắm cây |
| 4 | "hái hoa tặng mình đi" | 0,25 s | 13,0 s | hái, sticker loving |
| 5 | "vẽ cho mình con mèo đi" | 0,25 s | 10,0 s | ra bàn viết, sticker happy |
| 6 | "kể chuyện đi" | 0,25 s | 15,0 s | ngồi ghế, 1 câu (kế hoạch tối đa 2 câu) |
| 7 | "bay lên trời đi" | 0,25 s | 15,0 s | không được, vẫy tay |
| 8 | "nay sinh nhật tui nè" | 0,5 s (sticker laugh) | 14,0 s | Sonnet; bánh + hát + vỗ tay; nhớ "sinh nhật 19/12"; cùng ngày nói lại: 1 câu ấm, không lần 2 |
| 9 | Hôm sau quay lại | 0,5 s | 6,0 s | "Nana nhớ sinh nhật Bin đó, thổi nến chưa nè?" (1 lần) |
| 10–13 | Thi đỗ / buồn / cảm ơn / donate | 0,25 s | 13,0 s | laugh + vỗ tay / trà + loving / loving / loving |
| 14–15 | Giới hạn khoảnh khắc | 0,5 s | 13,0 s | 1 người 1 ngày; kênh 3/giờ, người thứ 4 chỉ 1 câu chúc |
| 16 | Sinh nhật lúc ngủ | không mặt | - | thì thầm "(thì thầm) Sinh nhật Bin hả… sáng mai Nana chúc nha…", sáng làm khoảnh khắc |
| 17 | "ghi công thức bánh chuối" | 0,25 s | 5,8 s | hứa, không gọi đạo diễn, học lúc rảnh (interact) |
| 18 | Mưa khi đọc trong nhà | 0,75 s | 6,0 s | kế hoạch: nhìn, sticker startled |
| 19 | Mưa khi tưới ngoài vườn | không (đường cũ) | 10,0 s | vào hiên như cũ |
| 20 | Tuyết | 0,75 s | 6,0 s | sticker happy, 1 câu |
| 21 | 12 người cùng lúc | 12/12 | - | 6 câu, tối đa 3/phút, **12/12 tên** được gọi |
| 22 | Câu thô lỗ | không mặt (cố ý) | 6,0 s | đổi chủ đề, 0 lần gọi AI |
| 23 | Khủng hoảng | 0,25 s | 11,8 s | câu cố định, **không bao giờ** qua AI |
| 24–27 | Kế hoạch sai chỗ / có link / lỗi gọi / trễ > 6 s | 0,25 s | 5,8 s | đường cũ trả lời, kế hoạch trễ bị bỏ |
| 28–29 | Hết ngân sách / AI giả (mock) | 0,25 s | 7,0 s | y như trước: cây cũ, 0 kế hoạch |
| 30 | 5 lời nhờ trong 20 s | 0,25 s | 6,3 s | ≤ 3 kế hoạch/phút, còn lại đường cũ |
| 31 | Việc kế | - | - | AI chọn trong 10 việc hợp giờ; AI chọn việc không hợp: code chọn |
| 32 | Tự học | 0,25 s | 6,5–11,5 s | "ôm gà" 2 lần → mẫu đêm → lần 3, 4 chạy mẫu **0 lần gọi AI**, gọi đúng tên người mới → "kept" |
| 33 | Khách tới | - | 4,5 s | AI nhận điều đã nhớ ("thích gà"), vẫy chào |
| 34 | Bản đồ mới | - | - | chỗ không có trên trang: null, không dùng tọa độ sân cũ |
| 35 | Tay bận (dao) | 0,25 s | 6,8 s | phản xạ ngay; kế hoạch chờ hết nhịp; đặt đồ xuống trước |

## Đã làm gì

1. **AI đạo diễn** (`brain/src/bt/director.js`, `skills.js`): ở mỗi điểm quyết định (việc kế, lời nhờ lạ, khoảnh khắc, mưa/tuyết bắt đầu, khách, donate) AI nhận toàn cảnh (việc, chỗ, giờ, buổi, thời tiết, mùa, chỗ trong nhà + mô tả, danh sách kỹ năng: việc, khoảnh khắc, động tác, sticker, mặt; trí nhớ về người; chat gần đây; dự án; điều đã biết) và trả kế hoạch có cấu trúc (`DIRECT_SCHEMA`). Haiku cho đa số, Sonnet cho khoảnh khắc và donate.
2. **Code kiểm mọi kế hoạch** (`checkPlan`): kỹ năng/động tác/chỗ phải có thật, ≤ 8 bước, ≤ 2 câu, ≤ 60 s, câu an toàn, không link, không dữ liệu riêng, không ngủ ban ngày, việc phải hợp giờ; không ghi nhớ tuổi/trường/địa chỉ/số điện thoại. Sai → đường cũ. ≤ 3 kế hoạch/phút, ≤ 40 lần gọi/giờ. Chờ: 6 s (12 s cho khoảnh khắc/donate), trễ thì bỏ. Trong lúc chờ việc đang làm vẫn chạy.
3. **Phản xạ** trong code, trước AI: mặt, gật đầu, sticker ≤ 2 s.
4. **Sticker = bong bóng cảm xúc của game** (`skills.js` STICKERS), tối đa 1 lần / 3 s.
   - Brain gửi act phủ `sticker_<kind>`: app đang có trong `act-map` (dev 742fa12). Act không làm cô ngừng việc đang làm.
   - Lệnh `sticker {kind}` vẫn có trong protocol, bật bằng `cfg.bt.stickerVia: 'op'`.
   - `kind` là 12 tên của Nana: laugh, mischievous, startled, scared, holdbreath, smug, happy, sad, cross, sleepy, hungry, loving.
   - Thêm 6 tên chung: worried, puzzled, cry, sheepish, suspicious, breathless.
   - Map theo comment:
     - chào/khen → happy, loving (đôi khi smug);
     - sinh nhật, thi đỗ → laugh; buồn → sad;
     - lời nhờ lạ, câu khó → puzzled;
     - mưa ập tới → startled; buồn ngủ, chúc ngủ ngon → sleepy;
     - hỏi "ăn chưa" → hungry; chán → mischievous;
     - thô lỗ → cross (30%, cùng lượt với câu đổi chủ đề).
   - AI cũng được dặn map này.
5. **Khoảnh khắc người xem** (`moments.js`): sinh nhật, thi đỗ, buồn, cảm ơn, donate. Không bắt "sinh nhật mẹ tui" hay "chúc mừng sinh nhật Nana". 1/người/ngày, ~3/giờ cả kênh, đông thì gom tên, ngủ thì thì thầm và làm vào sáng. Ghi nhớ (`Bin: sinh nhật 19/12`), hôm sau nhắc 1 lần, năm sau nhắc lại. Không hỏi tuổi hay chuyện riêng.
6. **Tự học**: lời nhờ lạ AI đã xử được ghi lại; đêm (cùng lần gọi suy ngẫm) loại gặp ≥ 2 lần thành mẫu (dữ liệu, code kiểm, tên người thành `{who}`); thử, được 2 lần thì giữ, hỏng 2 lần thì bỏ. Danh sách cho chủ nhân: `data/bt/learned-plans.md` (cập nhật mỗi đêm).
7. **Sửa §6**:
   - Đông người: câu trả lời nhanh giờ mang tên người, nên khi chờ lâu được gộp vào câu gọi tên. Từ 11/12 lên **12/12**.
   - Bản đồ mới: **protocol cũ vứt `state.spots`** nên cả lớp cũ lẫn lớp cây chưa bao giờ nhận bản đồ của trang. Giờ protocol giữ `spots`/`things`, brain đưa cho cả hai lớp; khi đã có bản đồ trang thì không bao giờ dùng `homestead-spots.json`. Đã đối chiếu: 46 chỗ cây dùng đều có trong danh sách trang gửi.
8. **Đồ trong nhà** (`brain/src/bt/things.js`). Đã gộp `dev` mới: thợ đã đưa đồ chơi lên trang và có `docs/HOME-THINGS.md`.
   - **Act mới** vào `config.json`: `life_swing`, `life_carousel`, `life_seesaw`, `life_rock_chair`, `life_telescope`, `life_treehouse`, và `sit_window` (tư thế ngồi).
   - **Đầu vào:** protocol giữ `state.things` `{id, kind, spot, acts}`. Chỉ dùng act **trang tự ghi**.
     - Act không phải của cô bị bỏ: `fishing` của cầu câu, đồ lạ.
     - Trang cũ không gửi `acts` thì không có act mới nào được gửi đi.
   - **Mỗi đồ có đúng một cách dùng** (đối chiếu đủ 31 đồ của bảng):
     - **Chơi (7)**: xích đu, bập bênh, vòng ngựa, nhà cây, kính thiên văn, ghế bập bênh, ghế cửa sổ. Dùng trong việc mới **"Ra sân chơi"** (`trees/play.json`, 14–18 h, trời không mưa, chỉ khi trang có đồ chơi).
       - Nút mới `PickThing` chọn đồ lâu chưa chơi nhất, rồi đi tới, chơi 10–13 s.
       - Ngoài ra: đọc sách ở ghế bập bênh có nhịp `life_rock_chair`; ngắm sao dùng `life_telescope`.
     - **Việc riêng (13)**: bếp lò, quầy, chậu rửa, bàn ăn, ghế bành, kệ sách, bàn viết, giường, ruộng lúa mì, giếng, chuồng gà, tổ ong, chuồng thỏ. Có cây việc đi tới chỗ của nó (test kiểm từng chỗ).
     - **Ghé khi đi dạo (11)**: thớt, bàn nhồi bột, bàn may, người tuyết, dây phơi, cối xay gió, cầu, nhà kho, bù nhìn, bậc thềm, cầu câu. Cây đi dạo thêm 1 điểm dừng: tới đó làm act của đồ, hoặc chỉ ngắm khi act là việc bếp/ruộng (không thái rau giữa lúc đi dạo).
   - **Lời nhờ:**
     - "đi xích đu đi", "chơi vòng ngựa nha", "lên nhà cây đi", "ngồi ghế bập bênh đi", "ra giếng đi"… → code tự làm (0 lần gọi AI): câu có tên, đi tới đồ, act, sticker.
     - Lời nhờ nấu nướng/việc đã có kỹ năng riêng thì vẫn theo đường cũ.
     - Đồ nhà không có → AI trả lời và biết đồ đó không có; không có AI thì "Nhà Nana chưa có {đồ} á {who}…".
   - **Không bịa đồ:**
     - AI nhận đúng danh sách đồ trang gửi (`skills.things`, tên Việt, chỗ, act).
     - Act chơi chỉ hiện khi có đồ đó.
     - Code từ chối kế hoạch dùng act của đồ không có. Có đồ thì tự chèn bước đi tới đồ trước.
9. Kế hoạch làm cô đi chỗ khác khi đang làm việc: đặt đồ xuống, làm, rồi **đi về chỗ làm** (trước đó cô đọc sách luôn ở chuồng gà).

Sửa test cũ (ghi rõ để soát):
- `brain/test/requests-table.js`:
  - câu "buồn" nhận thêm câu của khoảnh khắc (không phân biệt hoa thường, thêm "ngồi đây", "nhẹ");
  - lúc ngủ cho phép câu thì thầm;
  - mặt lúc ngủ không tính mặt của chính cây ngủ.
- `brain/bt-lines.json` `promiseSwitch`: câu "Được luôn {who}, cho Nana làm nốt {doing} đã." không nhắc người ta nhờ gì. Đổi thành "…làm nốt {doing} rồi tới {topic} nha."
  - Câu này lộ ra khi thứ tự ngẫu nhiên đổi, làm test "vừa múa xong" hỏng.
- `brain/test/bt.test.js`: 24 h cho phép loại gọi `direct`; test nút quyết định cũ tắt `direct` để thử đường `decide` cũ.

## Còn chưa làm / vấn đề biết

1. **5 tình huống AI thật chưa chạy** (ở đây không có key). Phiên chính chạy: `node brain/scripts/decide-exam-live.mjs` (đọc key như brain, không in; vài cent). `--dry` kiểm chính script, đã chạy đạt.
2. **Độ trễ thật chưa đo.** Ask/việc kế chờ 6 s, khoảnh khắc 12 s; quá là đường cũ. Nếu Haiku thật hay > 6 s thì phần lớn lời nhờ lạ sẽ về câu cũ: cần số từ mục 1.
3. **Chi phí thật chưa đo.** 0,12 USD/ngày là ước theo token giả định (vào ~3,2k, đọc cache ~4,3k, ra ~350). Prompt toàn cảnh khá dài; số thật xem `/health` costToday sau khi chạy.
4. **Bản đồ trang giờ thật sự vào brain**: đổi hành vi đi lại trên trang thật (chỗ lạ được nắn về chỗ gần nhất thay vì body báo "unknown spot"). Chưa xem trên stream (không GPU). Nên xem vài phút đầu có lỗi goto không.
5. **Sticker:** app đã có `sticker_<feeling>`, nhưng chưa xem trên stream (không GPU).
6. "Kể chuyện": kế hoạch tối đa 2 câu, nên chưa kể chuyện dài.
7. Mẫu tự học chỉ đổi tên người nhờ thành `{who}`; nếu AI suy ngẫm tự viết tên khác vào mẫu thì code chưa lọc.
8. Donate: đã chuẩn bị (`event donate`), YouTube chưa nối. Danh sách kỹ năng học được chỉ nằm trong file, chưa gửi đi đâu.
9. bt-sim không có lời nhờ lạ, nên số kế hoạch "ask" trong 24 h = 0; phần đó chỉ đo bằng bộ thi.
10. Chỗ của đồ trong test và bt-sim: tên mới của bản đồ (`carousel`, `seesaw`, `kitchenCounter`, `workbench`, `sewing`, `snowman`, `laundryLine`) được đặt tọa độ tạm. Trên trang thật dùng tọa độ của trang. Chưa xem trên stream (không GPU).
11. Ghé đồ khi đi dạo dùng act của đồ: bàn may thì `life_knit`, người tuyết thì `life_roll_snow`, bậc thềm thì `sit_chair`. Đồ có act là việc bếp/ruộng/phơi đồ thì chỉ ngắm.
12. Việc "Ra sân chơi" chọn như mọi việc khác (trọng số 1,3). Trong bt-sim có đồ thật: 6–12 lần/ngày, mỗi lần 2–3,5 phút. Chủ nhân muốn nhiều/ít hơn thì đổi `w` trong `bt-jobs.json`.

## Cách thử

```
NANA_TEST_PORT=0 npm run brain:test
cd brain && NANA_TEST_PORT=0 node --test test/decide-exam.test.js     # in số từng tình huống
cd brain && NANA_TEST_PORT=0 node --test test/home-things.test.js     # đồ trong nhà (state.things giả)
node brain/scripts/bt-sim.js 24 [--things] [--seed 3] [--season winter --snow]   # --things: đồ thật của HOME-THINGS.md
node brain/scripts/decide-exam-live.mjs [--dry]                         # 5 tình huống AI thật (cần key)
```
Cấu hình (`cfg.bt.director`): `enabled`, `planMaxSec` 6, `planMaxSecImportant` 12, `perMin` 3, `callsPerHour` 40, `momentsPerHour` 3, `nextByAI` true. Tắt AI đạo diễn: `enabled: false` (lời nhờ, việc kế, mưa, khách về như trước; khoảnh khắc và sticker vẫn chạy bằng code, không gọi AI).

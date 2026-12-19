# Brain v2: bản đồ diễn xuất (cây hành vi) — phiếu giao việc cho Claude Duet

Repo `kiennd-iflatx/nanalive`. Làm từ nhánh `dev`, giao trên nhánh **`agent/brain-v2`** + file **`docs/BRAIN-V2-NOP.md`**,
đẩy nhánh lên, rồi comment trên PR #1: `xong agent/brain-v2`. Không gộp vào `dev`/`main` (phiên chính kiểm rồi gộp).
Commit message kết thúc đúng một dòng `Code By Kiennd-FLATX` (không dòng AI nào khác). Không force-push.

## Mục tiêu (lời chủ nhân)
Kênh live 24/7 slow-living: Nana sống trong nhà gỗ, nấu ăn, làm vườn, làm đồ, nói chuyện với người xem. **Nhịp chậm ≠
đứng yên**: chậm là máy quay và nhịp cắt; Nana luôn đang làm một cử động nhỏ, **không cử động nào giữ quá 10–15 s**.
Hiện tại (lớp cảnh `brain/src/scene/`, bạn làm trước đây) chủ nhân chê: "viết nhật ký" 12 phút = đứng im; cảnh mẫu nhạt;
ban đêm đứng yên. Plan đã duyệt: `docs/PLAN-NANA-LIVE-V2.md` (đọc mục "Nhịp chậm ≠ đứng yên" và "Thứ tự" bước 3).

**Brain v2 = cây hành vi (Behavior3).** Cây chạy phần diễn từng giây **bằng code, không token**. **AI chỉ gọi ở nút quyết
định**: chọn việc tiếp theo, đáp chat, câu nói khi cần. Tác nhân mới chen vào theo ưu tiên:
**an toàn > đáp chat > chào khách > lời nhờ (vd "múa đi") > thời tiết/thú > việc đang làm > sinh hoạt nền.**

## Làm gì
1. **Lõi cây** `brain/src/bt/`: định dạng **Behavior3 JSON** (mở/sửa được bằng trình sửa Behavior3 — ghi rõ trình nào,
   phiên bản nào trong NOP). Dùng thư viện có sẵn nếu còn sống và nhỏ; nếu không, tự viết bộ chạy nhỏ đọc đúng định
   dạng đó. Nút chuẩn (Sequence, Priority/Selector, Parallel nếu cần, Random/Weighted, Repeat, Cooldown, Wait) + nút lá
   của Nana: `Goto(spot)`, `Act(name, sec)`, `Face(name)`, `Say(text|key)`, `Activity(text, cam, mood)`, `Music(mood)`,
   `AskAI(kind)` (nút quyết định), điều kiện (`Hour`, `Weather`, `HasChat`, `HasRequest`, `Near(spot)`…).
2. **Cây cho từng việc** `brain/trees/*.json`: tối thiểu nấu ăn, tưới vườn, cho gà ăn, quét sân, pha trà/uống trà, đọc
   sách, viết nhật ký, làm đồ thủ công (ngồi bàn), ngắm trời ở hiên, đi ngủ / ngủ (đêm **không** đứng im: trở mình, dậy
   uống nước, ngắm trăng…), sinh hoạt nền. Mỗi việc = **chuỗi cử động nhỏ xen ngẫu nhiên** như ví dụ trong plan ("viết
   nhật ký": ngồi xuống → mở sổ → viết → dừng nghĩ nhìn cửa sổ → mỉm cười → viết tiếp → nhấp trà → lật trang → vươn vai →
   gấp sổ cất lên kệ), có mở đầu và kết thúc, dài 5–30 phút, đổi chỗ đứng / góc trong việc.
3. **Gắn vào brain** sau cờ `config.json` `bt.enabled` (mặc định **true** trên nhánh của bạn); lớp cảnh cũ vẫn chọn được
   bằng cờ (không xoá). Đường ra cho thân **giữ nguyên** (xem "Giao diện cố định").
4. **AI ở nút quyết định**: chọn việc tiếp (từ danh sách cây, theo giờ, thời tiết, tâm trạng, dự án nhiều ngày, lời nhờ),
   đáp chat (≤ 6 s), câu nói mở/đóng việc. Giữ an toàn (`src/safety.js`), giới hạn nói (`src/commands.js`), đo tiền
   (`src/cost.js`), mock khi không có khoá. Trần tiền: `budget.dailyUsd` (đang 5; mục tiêu thực ≤ 2 USD/ngày).
5. **Mô phỏng 24 h** `brain/scripts/bt-sim.js` (tua nhanh, thân giả trả `done` theo thời gian thật của act/goto):
   in ra số đo ở "Xong khi".

## Giao diện cố định (đừng đổi)
- Brain nói với thân bằng lệnh v1 như hiện nay (`src/protocol.js` `makeCmd`): `say`, `act {name, sec}`, `goto {spot}`,
  `face {name}`, `activity {text, cam, mood}`, `music {url,title,volume}`, `body {on}`, `chatEcho`. Thân trả `done
  {id, ok, why}` và `state` mỗi 2 s; `state` đầu tiên có `spots` và `things` của sân.
- Thân bây giờ là trang app (`app/src/body.js`, đọc để biết act chạy thế nào: `act` giữ `sec` giây rồi tự làm cử động
  nhỏ; `goto` đi theo lưới; `sit_chair` chỉ ngồi được trên ghế thật trong 4 m, không có thì đứng `home_look`).
- **Act có thật** (game-data `resident.acts` + `postures`, trong `app/game-copy/shared/game-data/resident.json`):
  home_look, home_water, home_stretch, home_tea, home_sleep, home_pick, home_stir, home_crank, home_ring, life_wave,
  life_yawn, life_cheer, life_clap, life_read, life_sweep, life_sit_porch, life_dance, life_cook, life_write,
  life_hug_pet, life_feed_hens, life_water, life_stir, life_balloon, life_sulk, life_shock, life_cover_face;
  postures sit_chair, sleep, dance. `act.sec` 0,5–60. Mặt: neutral happy angry sad love scared sleepy.
  Thiếu cử động nào cho cây thì vẫn viết cây bằng act gần nhất và **ghi vào NOP một danh sách "cần thêm động tác"**
  (nhân vật mới của dev ngoài sẽ có kho Mixamo; tên act là dữ liệu, đổi được).
- **Chỗ** (spots): `brain/src/scene/homestead-spots.json` / `state.spots` (porch, stove, bedSide, teaNorth, bench,
  bedPumpkin, coop, well, …). Góc máy gợi ý (`cam`): EST WIDE MED CLOSE INSERT OTS FOLLOW; `mood`: calm happy emotional.

## Xong khi (đo bằng bt-sim + node test, ghi số trong NOP)
- 24 h mô phỏng: **không cử động nào giữ > 15 s** (đo khoảng giữa hai lệnh act/goto/face/say liên tiếp tới thân, trừ
  ngủ ban đêm thì ≤ 60 s nhưng vẫn có cử động); không việc nào lặp lại liền nhau; ≥ 10 việc khác nhau trong ngày.
- Chat "múa đi" giữa một việc → lệnh `act life_dance` (hoặc `dance`) đi ra **trong 5 s**, xong thì quay lại việc dở.
- Chat hỏi → câu trả lời `say` trong 6 s (mock và thật).
- **Phần diễn không gọi AI**: số lần gọi AI/giờ và USD/ngày ước tính (giá trong `config.json`), mục tiêu ≤ 2 USD/ngày.
- `npm run brain:test` xanh (test cũ + test mới của cây). Ghi nguyên văn dòng kết quả test vào NOP.

## Giới hạn
- Chỉ sửa trong `brain/` và `docs/BRAIN-V2-NOP.md`. Không đụng `app/`, `director/`, `stream/`, `stage/`.
- Không có khoá API, GPU, stream ở máy bạn: mọi thứ kiểm bằng mock + mô phỏng + node test. Phiên chính sẽ chạy thật.
- Kẹt quá 2 lần một chỗ → ghi vào NOP và hỏi trên PR #1 (comment bắt đầu bằng `Duet hỏi:`).

## NOP (≤ 40 dòng, tiếng Việt)
sha, cách chạy, số đo ở "Xong khi", dòng test nguyên văn, danh sách "cần thêm động tác", "Đã biết nhưng chưa sửa".

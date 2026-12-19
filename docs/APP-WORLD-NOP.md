# Nộp: agent/app-world (nối thế giới sống vào app v2)

Nhánh `agent/app-world` từ `dev` (f5e352f), đã gộp `dev` mới nhất (5ca8091) trước khi nộp. Sửa `brain/`, thêm `app/src/world-v2.js`, **4 dòng** trong `app/src/main-v2.js` (không đụng `body-v2.js`, `director/`).

## Đã làm

### 1. Thời tiết
- Đã có sẵn trên `dev` (8b49d17): `main-v2.js` `applyWeather()` gọi `stage.setWeather` theo `weatherAt(worldNow())` + `windAt`, mỗi 5 s khi đổi; `state.weather` gửi brain lấy từ cùng hàm `weatherNow()` (`clock.weather` của body-v2). Đệ tử không sửa phần này.

### 2. Mùa + dự án + trạng thái: lệnh `world`
- Brain (`brain/src/bt/world.js`, `protocol.js`, `bt/layer.js`):
  - `world {season?, project?: {id, day, step: 'start'|'end'}, state?: {key: value}}` trong `CMD_OPS` và `OPTIONAL_OPS` (thân cũ trả `unknown op` thì không tính là lỗi, như `diary`). Kiểm bằng `validateWorld`: mùa trong 4 mùa, id dự án, ngày 1–20, state chỉ các khoá + khoảng: steam 0–1, laundry 0–1, eggs 0–4, deskLamp 0–1, snowman 0–3, knit 0–1, honey 0–3, wheat 0–4, flour 0–2, bread 0–4.
  - **Mùa**: gửi khi `season()` đổi (từ ngày game).
  - **Dự án**: `step: 'start'` khi bước dự án bắt đầu chạy (cây `project-*`), `'end'` khi xong bước.
  - **Việc** (`JOB_WORLD`): nấu trưa/tối, làm bánh, pha trà → steam 1 lúc bắt đầu, 0 lúc xong; giặt phơi xong → laundry 1; thu đồ / chạy cất đồ khi mưa → laundry 0; nhặt trứng → eggs 3 lúc bắt đầu, 0 lúc xong; đắp người tuyết → snowman 1 / 3; viết nhật ký → deskLamp 1 / 0. Việc hỏng thì chỉ gửi phần tắt (hơi nước tắt, không treo đồ).
  - **Trang mở lại** (`hello`): gửi lại mùa, bước xong cuối của mỗi dự án đang dở/đã xong, laundry 1 nếu đồ còn phơi.
- App (`app/src/world-v2.js`): kiểm lại từng trường (dữ liệu của brain vẫn là dữ liệu), rồi `stage.setSeason` (chỉ khi khác mùa đang có) → `applyProjectStep(stage, id, day, step)` → `stage.setState(k, v)`. Công tắc thử `?season=` thắng lệnh của brain.
- `main-v2.js` (4 dòng): import; `const world = createWorldV2({ stage, root: stageEl, fixedSeason: FIX_SEASON })`; trong `onCmd` sau giới hạn tốc độ, trước `checkCmd` của game (không biết world/diary): `if (world.ops.includes(raw.op)) return world.run(raw, done);`; `window.__nana.world = world` (QA).

### 3. Nhật ký
- `diary {text}`: trang giấy (nền kem, nghiêng −2°, bóng nhẹ) góc **phải dưới** (`right 1,6 %`, `bottom 4 %`, rộng 12 %: phụ đề ở giữa rộng tối đa 72 % tức 14–86 %, nên không chồng), mờ lên 1,6 s tới 0,86, giữ 20 s + 0,08 s/ký tự (≤ 30 s), mờ đi 3 s. Tiêu đề nhỏ "Nhật ký của Nana". Dòng ≤ 160 ký tự, bỏ ký tự điều khiển.
- Chữ viết tay: **repo không có font nào** (không có .woff/.ttf). Dùng `"Patrick Hand", "Comic Neue", "Segoe Print"` nếu máy có sẵn, không thì Nunito nghiêng.

## Số liệu
- Brain `npm test` **72/72** (thêm `test/bt-world.test.js` 4 test: kiểm lệnh; gửi lại khi trang mở lại; 24 h đồng hồ game: mùa chỉ gửi khi đổi, bước dự án start trước end, steam bật/tắt khớp, trứng, đồ phơi; thân cũ `unknown op` không lỗi).
- App `npm test` **15/15** (thêm `test/world-v2.test.js` 5 test với stage thật trong node: kiểm trường, danh sách brain = app, mùa/dự án/trạng thái lên stage, `?season=` thắng, main-v2 chỉ ≤ 5 dòng gọi world). `npm run build` ok. Stage 78/78.
- `bt-sim 24` (mặc định / `--season winter --snow` / `--season summer` / `--rain-after-wash`): việc 385 / 393 / 383 / 384, khác nhau 28, lặp liền 0, dừng thức 15,0 s, ngủ ≤ 60 s, 0,16–0,17 USD/ngày; bản đông giống hệt trước khi sửa (393 việc, 0,17 USD).
- Lệnh `world` trong 24 h (mặc định, 16 ngày game): 305 lệnh: mùa 3 (xuân, hạ, thu), bước dự án 25 start + 25 end, steam 98 bật / 98 tắt, laundry 7 / 7, deskLamp 16 / 16, eggs 5 / 5. Không tốn AI (code).

## Chưa làm / biết rồi
- **Trang nhật ký chưa xem bằng mắt**: máy này không có trình duyệt/GPU. Cần mở `/?stage=v2&hud=1` rồi `__nana.cmd('diary', {text: '…'})` và `__nana.cmd('world', {season: 'winter'})` để xem.
- Người tuyết: chỉ 1 → 3 (bắt đầu/xong); bước 2 ở giữa chưa gửi (JOB_STATES của stage nói "app's clock" làm, chưa có).
- `setSeason` của stage đặt lại luống rau/hoa/lúa theo mùa: khi đổi mùa giữa dự án, cảnh dự án bị đặt lại theo mùa (bước sau của dự án đặt lại đúng).
- Phần brain của acts-kitchen chưa có trên `dev` (anh giữ lại): nhánh này không gồm nó; khi gộp cả hai cần chạy lại test brain (cả hai đều sửa `bt/layer.js` ở chỗ khác nhau).
- Lệnh `world`/`diary` đi qua hàng đợi brain như lệnh nhẹ; trước mỗi lệnh brain vẫn gửi `body {on:false}` như với `diary` (hành vi có sẵn).

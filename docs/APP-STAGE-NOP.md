# APP-STAGE — nộp: gắn `stage/` (Nana mới + nhà mới) vào app live, sau cờ `?stage=v2`

Nhánh `agent/app-stage` (từ `dev` e85237f; lúc nộp `dev` chưa có commit mới nào của thợ máy quay để gộp).

## Chạy
- Mặc định **không đổi**: `http://…:7790/` vẫn là thế giới cũ (`app/src/main.js`, game-copy).
- Thế giới mới: thêm `?stage=v2` (stream: `/?stage=v2&stream=1`, xem chạy gì: `&hud=1`, dòng HUD bắt đầu bằng `v2 ·`).
  Phiên chính đổi stream bằng một dòng: URL trang trong `stream/`.
- Kiểm (không GPU): `cd stage && npm install` (một lần, test app nạp stage), rồi `cd app && npm test` (8 test),
  `cd app && npm run build` (qua), `cd brain && npm test` (57/57), `node --test director/test/*.test.js` (10/10),
  `cd stage && npm test` (50/50).

## Đã làm
1. **Cờ URL**: `app/index.html` nạp `src/entry.js` (mới), file này nạp `main.js` (cũ, không sửa dòng nào) hoặc
   `main-v2.js` khi `?stage=v2`. Hai thế giới không dính nhau: v2 không dựng World, homestead, personModel của game.
2. **`app/src/main-v2.js`**: `createStage` trên một canvas WebGL trong `#stage`, nạp `stage/src/live-look.js` đầu tiên
   (màu, đèn, toon như live); giờ trong ngày = đồng hồ game (`hourOfDayT(timeOfDay(worldNow()).t)` →
   `stage.setTimeOfDay`, 5 s một lần, chuyển mượt). Phụ đề, nhạc (và tiếng câm cho stream), lệnh brain, dissolve, nhật
   ký cắt, HUD, `window.__nana` chép từ `main.js` (khi bỏ thế giới cũ thì xoá `main.js`, giữ file này).
   Thời tiết: stage chưa có mưa/tuyết nên chưa vẽ; `state.weather` vẫn gửi từ đồng hồ game như cũ.
3. **Thân `app/src/body-v2.js`** (file riêng; `body.js` của thế giới cũ chỉ thêm bảng tên mới → chỗ thay cũ):
   - Chỗ, đường đi, ghế lấy từ `stage.spots` + `nana.walkTo` (qua cửa, vòng đồ đạc). Đang ngồi/nằm thì đứng dậy
     (`stand_up` / `sit_up_bed` → `stand_up_floor`) rồi mới đi.
   - `act` / tư thế qua `act-map.js` (`nana.actor.act`); động tác ngồi/nằm: đang ở chỗ ngồi thì ngồi tại chỗ, không thì
     đi tới ghế/giường gần nhất trong `seatReachM` (4 m) rồi làm; không có ghế thì làm bản đứng (trà → uống đứng, đọc →
     đọc đứng, viết → viết đứng, `sit_chair` → `sitFallback`). `face` → `nana.face`, `say` → `nana.talk` trong lúc
     phụ đề hiện.
   - Luật và số giữ như thân cũ (`resident`): vòng nhàn khi brain im `idleSec`, việc nhỏ giữa hai lệnh, `gotoMaxSec`,
     `stateEverySec`, chỗ hiện ra `spawnSpots`.
   - **Giao thức giữ nguyên**: các trường `state` như cũ (`spot`, `x`, `z`, `hour`, `night`, `weather`, `act`, `doing`…);
     `done` một lần cho mỗi lệnh (`unknown spot`, `replaced`, `no route`, `timeout`, `unknown op` như cũ);
     `describe()` trả `spots` (57 tên sân cũ + tên riêng của nhà mới, dạng `[x, z]`) và `things` (đồ trong nhà mới đổi
     sang loại brain biết: xích đu, ghế đu, ghế dài, giếng, ống nhòm, chuồng gà, tổ ong, bù nhìn, dây phơi, cột đèn, cầu,
     kho, luống hoa). `state.spot` gọi theo tên brain đã dùng để đi tới (đi `teaNorth` thì báo `teaNorth`, không báo
     `diningTable`). Brain không phải đổi.
4. **Máy quay**: `director/live-v2.js` (mới, không đụng `live.js`) đọc Nana mới cho đạo diễn: vị trí, hướng (đổi từ hướng
   stage sang hướng game: h = a − π/2; lấy theo mặt, như bản cũ lấy theo tấm mặt), hộp người (chỉ thân, không đồ cầm),
   2 bàn tay, đầu, đang nằm, act của brain; trong nhà/ngoài sân theo khung nhà. Trong nhà: `room` và `openAz` để trống,
   vì tường phía máy bị cắt (`stage.render(camera)`), máy đứng phía nào cũng được. Kiểm khuất (sight) chỉ tính đồ đạc,
   không tính tường + mái. `director/scripts.js`: thêm tên chỗ của nhà mới vào JOBS (bếp, chậu rửa, bàn viết, kệ sách,
   giường, luống…) để kịch bản máy theo việc vẫn đúng. Góc máy gợi ý của từng chỗ (`home.json` cams) đi kèm state
   (`spotCams`) nhưng `core.js` chưa dùng: cần sửa core, mà core đang được thợ khác sửa.
5. **brain/trees**: 15 chỗ thay đổi sang tên thật: `sink` (rửa mặt ×2, đổ nước vào ấm, rửa chén), `window` (đóng cửa
   sổ, nhìn ra cửa sổ, mở cửa sổ), `desk` (thắp đèn bàn, chỗ viết), `bookshelf` (lấy sách, cất sổ, xếp đồ),
   `compost` (xách cỏ ra đống ủ), `counter` (cắt bánh, mang trứng về bếp), `diningTable` (ngồi ăn).
   `brain/src/scene/homestead-spots.json` thêm 7 tên đó **ở chỗ của chỗ thay cũ**, nên: brain test vẫn kiểm được cây;
   chạy với thế giới cũ, brain dẫn tên mới về chỗ cũ (chỗ gần nhất), và `app/src/body.js` cũng nhận thẳng tên mới
   (`OLD_YARD`); chạy với v2 thì là chỗ thật.

## Test mới (node, stage thật, không GPU)
- `app/test/body-v2.test.js`: goto tới **đủ mọi spot brain dùng** (57 tên sân cũ + mọi tên trong cây), mỗi lệnh `done`
  đúng một lần, tới đúng chỗ, `state.spot` đúng tên đã gọi, đi lâu nhất < 45 s; spot lạ / op lạ / lệnh bị thay; mọi
  act + tư thế brain được phép có trong act-map và chạy; trà ở bàn ăn thì ngồi ghế, trên đồi thì đứng; ngủ thì nằm trên
  giường; từ giường đi bếp được; face về lại; trường `state` đủ; `describe()` đúng dạng; để yên thì tự sống.
- `app/test/stage-v2.test.js`: đổi hướng đúng; state đạo diễn: sân/nhà, chiều cao 1.2–1.7 m, 2 tay, đầu, hướng mặt,
  góc máy của chỗ, nằm.

## Chưa làm / biết còn
- **Chưa chạy trên GPU, chưa có brain thật nối vào** (Duet không có trình duyệt): build qua, test node qua. Phiên chính
  cần mở `/?stage=v2&hud=1`, xem máy cắt, nhìn bằng mắt các cảnh trong nhà (cắt tường theo máy), ánh đèn tối.
- Đạo diễn: khoảng cách các cỡ cảnh vẫn chỉnh cho người game cao 1.9 m; Nana mới cao 1.46 m (đạo diễn đọc chiều cao từ
  hộp người, nhưng nếu cảnh hơi xa thì cần chỉnh trong `shots.js`). Góc máy gợi ý của nhà mới chưa vào `core.js`.
- Thời tiết (mưa, tuyết) chưa vẽ ở v2.
- Không có khách (như thân cũ ở app). Mèo, chó, gà chạy tự do, không theo lệnh brain.
- Thợ máy quay (vòng 2) chưa đẩy gì mới lên `dev` lúc nộp; khi họ đẩy, `main.js` của họ không đụng file v2. Nếu họ thêm gì
  cho đạo diễn trong `main.js` (ví dụ trường mới trong `read`), v2 cần chép sang `main-v2.js` / `director/live-v2.js`.
- `main-v2.js` chép phần phụ đề/nhạc/lệnh của `main.js` (trùng lặp có chủ đích cho tới khi bỏ thế giới cũ).

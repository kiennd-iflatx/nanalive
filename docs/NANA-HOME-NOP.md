# NANA-HOME — nộp: phần B, ngôi nhà chính (NANA-V2-DEV §3, §4, §5)

Nhánh `agent/nana-home` (từ `dev` 5440597). Chỉ sửa `stage/` + file này. Không đụng `brain/`, `stream/`, `director/`, `app/`.

Chạy (trong `stage/`): `npm install`, `npm test` (50 test, đều đạt), `npm run build` (đạt), `npm run dev` →
`http://127.0.0.1:5201/home-lab.html`. Ảnh kiểm nhanh không cần GPU: `node scripts/snap-home.js sheet /tmp/home.png`.

## Sửa kèm: bóng mũ/tóc trên mặt
Khối đầu (mặt, tai) và các mảnh mặt (mắt, miệng, má) **không nhận bóng** (`receiveShadow = false`, đánh dấu
`userData.noSelfShadow`); tóc, mũ, thân vẫn đổ bóng và nhận bóng như cũ, nên bóng Nana trên sàn/đồ đạc không đổi.
`createStage` giữ dấu này khi bật bóng cho cả người. Test: `the face does not take the shadow of her own hat and hair`.

## Đã làm
- **Dữ liệu nhà** `stage/data/home.json`: 86 món (mỗi món `{id, kind, at:[x,z], rot}`), 57 điểm, 69 tên phụ.
  Nhà một tầng 12 × 8.6 m, cửa trước rộng 1.1 m, 8 cửa sổ to, mái hai dốc + ống khói, hiên 9.2 × 2.3 m có mái.
  Mét, y lên, mặt trước nhà nhìn +z (ra sân, ra cổng).
- **Trong nhà**: bếp củi đứng giữa (Nana đứng sau bếp, máy đứng trước thấy mặt và tay), quầy + thớt, chậu rửa, kệ gia vị,
  giá treo nồi, bàn ăn 2 ghế, 3 đèn treo; góc làm đồ (bàn thợ, giá dụng cụ, bàn may + đẩu, kệ len); góc ngồi (ghế bành,
  thảm, đèn cây, bàn nhỏ, kệ sách, ghế cửa sổ); bàn viết dưới cửa sổ sau + đèn bàn; giường, tủ đầu giường, đèn ngủ,
  chăn gấp, thảm; cây trong chậu.
- **Ngoài**: hiên (ghế đu, bàn trà, 2 đèn lồng, chậu cây, ghế dài), 6 luống rau (cà rốt, bắp cải, bí, củ dền, cà chua,
  xà lách) + luống hoa, 3 cây ăn quả, cây lớn có xích đu, giếng, chuồng gà có sân rào, thùng thóc, dây phơi 2 cột, ao có
  cầu ván, tổ ong, đống ủ, kho, bù nhìn, đồi thấp (5 bậc, ống nhòm + ghế), hộp thư, cột đèn, cổng, hàng rào gỗ quanh
  vườn, đá lát, đồi xa + bãi cỏ 140 m.
- **Mã**: `src/home/kinds.js` (56 loại đồ: hộp khối, móc tay, đèn, chỗ ngồi/nằm, phần đổi trạng thái), `build.js` (dựng
  từ dữ liệu, tường thành 4 nhóm riêng có lỗ cửa), `crops.js`, `nav.js` (lưới 0.2 m, A*, kéo thẳng đường), `cutaway.js`,
  `cams.js`, `animals.js`; `src/index.js` mới.
- **Luống theo lệnh**: `stage.setCrop(bedId, 0..4)`, 5 giai đoạn `CROP_STAGES` = đất, mầm, cây non, ra hoa, có quả.
  Nhận `bed_1..bed_6`, `flowers`, tên brain (`bedCarrot`, `bedPumpkin`, `vegRows`…) và `bed1`. Mặc định: rau 2, hoa 4.
- **Con vật**: 5 gà đi, mổ, nghỉ trong sân rào; `stage.feedHens(point?)` gà chạy tới chỗ rắc thóc; 1 mèo + 1 chó đi lang
  thang ở sân trước, tránh đồ.
- **Ánh sáng theo giờ**: đèn trời/nắng/hemi của live (`live-light.js`, như vòng 3). Đèn trong nhà (3 đèn treo, đèn cây,
  đèn ngủ), đèn lồng hiên, cột đèn: tắt ban ngày, sáng dần 17:36 → 18:18, tắt dần 05:54 → 06:36; kính cửa sổ phát ánh
  ấm khi đèn bật (cửa sổ sáng từ ngoài nhìn vào). Lửa bếp luôn có ánh nhẹ. `setTimeOfDay(h)` chuyển mượt ~3 s (đi đường
  ngắn qua nửa đêm), `{ instant: true }` nhảy ngay.
- **Trạng thái**: `stage.setState(name, value)`: `laundry` 0/1 (quần áo trên dây), `eggs` 0..4 (trứng trong ổ), `steam`
  0/1 (hơi bốc từ nồi), `deskLamp` 0/1, `lamps` `'auto'`/0/1.
- **Đi lại**: `nana.walkTo(spot)` đi theo đường của nhà (qua cửa trước, vòng quanh bàn ghế, vào sân gà qua cổng rào,
  qua cầu ao), không dừng ở góc rẽ. Chân theo mặt đất (bậc đồi, cầu); tới chỗ ngồi/nằm thì người nâng đúng độ cao chỗ đó
  (giường 0.32 m). `nana.atSpot` = tên chỗ đang đứng. Thử 28 chỗ liên tiếp: đều tới nơi (porch → bếp 12 s, xa nhất 35 s).

## Phim trường (yêu cầu 4)
- Phòng rộng, đồ đặt cách tường để máy đứng **trước mặt** Nana ở bếp, bàn viết, giường, bàn may, ghế bành, bàn ăn.
- **Cắt tường theo máy**: `stage.render(camera, target?)` (hoặc `stage.cutaway(camera, target)` rồi tự render) ẩn bức
  tường nằm giữa máy và Nana (mặc định đầu Nana) khi máy hoặc Nana ở trong nhà; máy nhìn qua lỗ cửa sổ/cửa thì tường giữ
  nguyên (thấy khung cửa sổ). Mái + mái hiên ẩn khi máy ở trong nhà, hoặc máy cao hơn tường mà nhìn vào trong. Nana ở
  ngoài, máy ở ngoài: không cắt gì (nhà nguyên mái).

## Điểm cho brain và máy quay (yêu cầu 3)
Mỗi điểm: `{ name, x, z, y, facing, indoor, seat|lie, item, cams }`. `cams`: 1–3 điểm đặt máy
`{ shot: MED|MED34|INSERT|WIDE, pos:[x,y,z], look:[x,y,z], through? }`; trong nhà đều nằm trong nhà, không vướng đồ;
`desk` có 1 góc **qua cửa sổ sau** (từ ngoài nhìn vào thấy mặt Nana). `stage.cams('stove')`.

Mọi tên brain đang dùng đều còn (test đọc thẳng `brain/src/scene/homestead-spots.json`, `brain/trees/*.json`,
`SPOT_ALIAS` trong `brain/src/scene/vocab.js`): 57 tên homestead + tên trong cây + đích alias đều ra một điểm.

Điểm mới (§3 + NANA-SCRIPT §6.2): `stove counter kitchenCounter sink basin table diningTable armchair bookshelf window
windowInside workbench sewing desk bed bedSideSpot room doorInside doorOutside porch porch_rocker porch_table
porchStepsSeat steps bed_1..bed_6 flowers tree_1..tree_3 coop coopGate coopNest feedBin well pond bridge swing laundry
laundryLine laundryA laundryB compost shed gate mailbox beehiveView hillTop telescope yard path scarecrow lampPost`.

Tên cũ → điểm (cái không có trong nhà mới thì về chỗ gần nghĩa nhất):

| tên brain | điểm | ghi chú |
|---|---|---|
| teaNorth | diningTable | trước là chỗ thay bàn viết + bàn ăn; giờ có `desk` thật |
| teaSouth | armchair | trước là chỗ thay kệ sách; giờ có `bookshelf` thật |
| bedSide | bedSideSpot | cạnh giường |
| bedCarrot, bedCabbage, bedPumpkin, bedBeet, vegRows, plot | bed_1 … bed_6 | |
| gardenGate | bed_1 | |
| wellFront | well | |
| plotLogs | compost | đống ủ có thật |
| pigPen | feedBin | không có chuồng heo |
| hutch | coop | không có chuồng thỏ |
| windmill, windmillDoor, meadow | hillTop | không có cối xay gió |
| wheat, wheatB, maize | scarecrow | góc bù nhìn cạnh vườn |
| sunflowers | flowers | |
| jetty, jettyEnd | bridge | cầu ván qua ao |
| boat | pond | |
| treehouse | swing | |
| orchard, appleTree / orchardBench, appleTree2 | tree_1 / tree_2 | |
| spawn | yard | |
| stones | path | |
| lamp | lampPost | |
| eastGate | gate | |
| gateSign, gateBell | mailbox | |
| rocker | porch_rocker | |
| bench | porchStepsSeat | |
| shedDoor | shed | |
| coopDoor | coopGate | |

Gợi ý cho phiên chính (không làm ở đây vì chỉ sửa `stage/`): các cây brain đang dùng chỗ thay
(BRAIN-SCRIPT-NOP: đống ủ → shed, cửa sổ → doorInside, chậu rửa → stove, bàn viết → teaNorth, kệ sách → teaSouth) nay
đổi được sang tên thật: `compost`, `window`, `sink`, `desk`, `bookshelf`.

## API thêm (ngoài §4)
`stage.render(camera, target?)`, `stage.cutaway(camera, target?)`, `stage.setCutTarget(p)`, `stage.cams(spot)`,
`stage.setState(name, v)`, `stage.feedHens(p?)`, `stage.animals`, `stage.heightAt(x, z)`, `stage.nav.path(...)`,
`stage.home` (phần đã dựng: tường, mái, đồ, đèn), `stage.data` (home.json), `HOME_DATA`, `CROP_STAGES`,
`resolveSpots(data, built, nav)`. `createStage(…, { home: false })` hoặc `home: { spots, obstacles }` (không có `house`):
nền trống như phần A. `nana.planner`, `nana.atSpot`.

## home-lab.html
Kéo xoay, lăn gần xa, chuột phải dời; nút giờ (sáng, trưa, chiều, tối, đêm) + thanh trượt; danh sách góc có sẵn;
chọn chỗ → Đi bộ / Chạy / Đặt luôn, rồi các nút góc máy của chỗ đó (MED, MED34, INSERT, WIDE); chọn luống + giai đoạn;
phơi đồ, nồi bốc hơi, đèn bàn, số trứng, đèn (theo giờ / bật / tắt), cho gà ăn; "máy theo Nana", "cắt tường".
`?view=<tên>&time=<giờ>`: góc cố định. Tên góc (`src/lab/home-views.js`): `wide back kitchen kitchen34 sink table craft
sewing desk reading window bed inside porch garden coop pond swing`.

## Chụp ảnh ghép (phiên chính chạy trên GPU)
```
cd stage && npm install && npm run dev        # cổng 5201; dừng bằng đúng pid của vite khi xong
# trang vẽ xong thì document.title = "sheet ready", window.__sheetReady = true (trang tự nạp UAL như live; &ual=0 để bỏ)
chrome --headless=new --use-angle=vulkan --virtual-time-budget=15000 --window-size=1600,1125 --screenshot=/tmp/home-sheet.png "http://127.0.0.1:5201/home-lab.html?sheet=home"
#  20 ô 400×225: nhà 08:00 / 16:30 / 18:42 / 22:30; bếp sáng + bếp tối; góc làm đồ; bàn may; vườn; gà; hiên chiều + tối;
#  trong phòng tối; ghế bành đêm; bàn viết (qua cửa sổ); giường đêm; ghế cửa sổ; bàn ăn sáng; ao; đồi chiều
# vài góc, một giờ:   …/home-lab.html?sheet=kitchen,craft,garden,porch,inside&time=19
# một góc to để xem:  …/home-lab.html?view=kitchen&time=7     (cửa sổ 1600×900)
```
Nếu ảnh chụp ra trống: thêm `--virtual-time-budget` lớn hơn (UAL 7.6 MB nạp trước khi vẽ).

## Số đo
- Dựng nhà + nav trong node: ~140 ms. `createStage` không có renderer chạy được trong node (test, brain).
- Lưới đi 0.2 m, bán kính Nana 0.22 m; tìm đường xa nhất (cổng → xích đu) ~18 ms.
- Đèn điểm: 10 (3 đèn treo, đèn cây, đèn ngủ, đèn bàn, 2 đèn lồng hiên, cột đèn, lửa bếp) + nắng có bóng (bản đồ 4096, hộp ±22 m).
- Bundle: `src-*.js` 737 kB (194 kB gzip), gồm three.

## Chưa làm / biết còn
- **Chưa xem trên GPU**: máy này không có trình duyệt; tự kiểm bằng ảnh CPU (`scripts/snap-home.js`: bố cục, cắt tường,
  góc máy; không có bóng, đèn, kính, sương). Trang `home-lab` mới chỉ build qua, chưa mở. Màu đêm, ánh đèn qua cửa sổ,
  độ đậm bóng trong nhà cần phiên chính xem ảnh GPU.
- Bàn viết: động tác `sit_write` cúi đầu, góc qua cửa sổ thấy nhiều mũ hơn mặt; có góc MED34 trong phòng.
- Ghế cửa sổ: Nana ngồi quay vào phòng (lưng về kính), nên góc đẹp là từ trong phòng (nắng sau lưng); góc "qua cửa sổ"
  thấy mặt là bàn viết.
- Cầu ao: đi được và chân trên ván (0.18 m) nhưng là một mặt phẳng, chưa cong theo ván.
- Gà, mèo, chó là khối đơn giản (đi, mổ, nghỉ, chạy tới thóc), chưa có động tác riêng như ngủ, gáy.
- Dây phơi, trứng, hơi nồi: đổi bằng lệnh; brain chưa gọi (`setState`).
- Mèo, chó chưa đi theo Nana.
- Các cây brain vẫn dùng tên cũ (đều chạy được nhờ tên phụ); đổi sang tên thật là việc của phiên chính.

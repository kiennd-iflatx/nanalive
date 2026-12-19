# STAGE-LIFE — nộp: sân sống động + thời tiết (chỉ `stage/`)

Nhánh `agent/stage-life` (từ `dev` 25f0be0). Không sửa `app/`, `director/`, `brain/`.

Chạy (trong `stage/`): `npm test` (57 test, đều đạt; thêm `test/life.test.js` 7 test), `npm run build` (đạt),
`npm run dev` → `http://127.0.0.1:5201/home-lab.html` (mục Thời tiết, Gọi chó, Gọi mèo, Cho gà ăn).
Ảnh kiểm CPU (bố cục, không đèn/trong suốt): `node scripts/snap-home.js life /tmp/life.png`.

## Vòng 2 (ảnh GPU `docs/review/stage-life-r1/life-sheet.png`, PR #1 comment 7873223629)
1. **Mưa thấy rõ**: vệt dài 0.62 m, dày 2.2 cm, vật liệu không bóng (sáng trên nền trời xám và tường tối; tối đi theo
   giờ nên đêm không phát sáng), mật độ dày gần máy và thưa dần (không có hạt trong 1.6 m sát ống kính để vệt không cắt
   ngang hình); **nước bắn** trắng nhỏ nơi hạt chạm đất gần máy (≤ 9 m); gợn trên ao/vũng là **vòng vuông rỗng** to
   hơn, nhiều hơn; **vệt nước chảy trên kính** mọi cửa sổ (4 vệt mỗi cửa, mặt ngoài); **sân tối và ướt** (một lớp cỏ
   đậm 72% phủ cả bãi cỏ 140 m, không có mép) + 8 vũng nước lớn dần.
2. **Tuyết trắng thật**: lớp tuyết sân giờ là mặt đục, vật liệu lambert (không qua bộ "nén trắng" của toon nên trắng thật,
   tối theo đèn), phủ cả bãi cỏ 140 m, màu đi từ cỏ sang trắng khi tuyết dày; **luống rau, luống hoa, đá lát, đống ủ có
   lớp tuyết trên mặt**; **ao đóng băng** (mặt băng xanh nhạt, tuyết không phủ mặt nước); **mái trắng đều** (đục, không
   còn hồng xám); bông tuyết 7.5 cm (to gấp ~1.7), trắng không bóng, thấy trên nền trời.
3. **Ảnh ghép**: thêm 2 ô cận MED, Nana ngoài sân (`rainMed` 14:00 mưa, `snowMed` 10:30 tuyết): `?sheet=life` giờ 22 ô
   (6 hàng), cửa sổ chụp **1600×1350**.

## API mới (để phiên chính nối từ app/body)
- `stage.setWeather({ kind: 'clear' | 'rain' | 'snow', intensity: 0..1, wind: 0..1 })`: chuyển mượt (~4 s cho mưa,
  tuyết, gió, trời; lớp tuyết dày lên ~90 s khi tuyết rơi hết cỡ, tan ~4 phút; vũng nước khô ~5 phút).
  Thêm `instant: true` (có ngay, dùng cho ảnh ghép), `cover`, `wet` (đặt tay độ phủ tuyết / độ ướt 0..1).
  Kind lạ → lỗi. `stage.weather` → `{ kind, intensity, rain, snow, wind, cover, wet, clouds }`.
  Gợi ý nối: mỗi lần app đọc `weatherAt(worldNow()).kind` thì gọi `stage.setWeather({ kind, intensity: 0.7 })`.
- `stage.event(name, opts)` → `true` nếu sân phản ứng:
  - `'feed_hens'` `{ point? }`: gà chạy tới chỗ rắc (mặc định góc chuồng gần), mổ lâu hơn, gật cục tác; chó vẫy đuôi.
  - `'pet'` (hoặc `'pet_cat'`): mèo tới sát Nana, nằm cạnh.
  - `'call_dog'` (hoặc `'pet_dog'`): chó chạy tới cạnh Nana, vẫy đuôi.
  - **Tự động, không cần nối**: khi act `life_feed_hens` bắt đầu thì gà chạy tới chỗ trước mặt Nana 1.2 m; act
    `life_hug_pet` thì mèo tới. Body v2 đang gọi act qua `nana.actor` nên đã có.
- `stage.life` (`state.smoke/fireflies/butterflies`), `stage.animals` (`hens`, `cat`, `dog`, `arrive(a)`, `dogHome()`
  cho ảnh ghép).

## Đã làm
1. **Thời tiết** (`src/home/weather.js`):
   - Mưa: ~1400 hạt quanh máy quay (hoặc quanh Nana khi không có máy), nghiêng theo gió, **không rơi vào trong nhà và
     dưới mái hiên**; gợn tròn trên ao và 6 vũng nước (vũng hiện dần khi ướt); giọt nhỏ từ mép mái nhà và mái hiên; trời
     xám, nắng còn ~45%, đêm mưa tối hơn (sửa trên ánh sáng live, cùng `lookAt(giờ)`).
   - Tuyết: ~900 bông rơi chậm, lượn; lớp trắng mỏng trên sân và trên mái (mái cắt theo máy thì lớp tuyết cũng ẩn theo).
   - Gió: cây (3 cây quả, cây lớn + xích đu) lắc theo cơn, rau/hoa trên luống nghiêng nhẹ, quần áo trên dây phơi đung
     đưa quanh dây, lá bay khỏi ngọn cây rồi nằm trên cỏ một lúc.
2. **Thú sống** (`src/home/animals.js`):
   - Gà: đi, mổ; **19:12 → 05:48 và khi mưa to (> 0.6) về cửa chuồng rồi vào** (ẩn); sáng ra dần từng con.
   - Mèo: lang thang; khi Nana đứng/ngồi yên > 4 s thì tới bên cạnh (tránh chỗ vướng), **nằm cạnh khi Nana ngồi hoặc
     ngủ** (Nana ngồi xuống sau thì mèo cũng nằm xuống), thỉnh thoảng **liếm lông** (10–25 s một lần); Nana đi xa thì
     đứng dậy đi tiếp; mưa thì ra hiên. Đuôi ve vẩy chậm.
   - Chó: chỗ quen trên hiên (cạnh ghế dài, nhìn ra sân), nằm ở đó phần lớn thời gian, thỉnh thoảng đi một vòng sân;
     **vẫy đuôi** khi Nana trong 3 m, khi cho gà ăn, khi được gọi.
   - Đi theo đường của nhà (qua cửa, vòng đồ đạc). Nằm xuống: thân hạ, chân gập.
3. **Chi tiết sống** (`src/home/life.js`): **khói ống khói** khi nấu (`setState('steam', 1)`, theo gió); **đom đóm**
   36 con từ ~19:30 tới ~05:00 quanh vườn, ao, cây (nhấp nháy, không bị đèn ảnh hưởng); **bướm** 6 con ban ngày
   (08:00–17:30) bay giữa luống hoa và luống rau, đậu nghỉ; không có đom đóm/bướm khi mưa, tuyết; gió to thì ít đi.
   Lá rơi khi gió (ở mục 1).
4. **home-lab**: mục Thời tiết (nắng/mưa/tuyết, độ mạnh, gió, nút Ngay), Gọi chó, Gọi mèo, Cho gà ăn; ảnh ghép
   `?sheet=life`: 20 ô.

## Chụp ảnh ghép (phiên chính, GPU)
```
cd stage && npm run dev        # cổng 5201; dừng bằng đúng pid của vite khi xong
chrome --headless=new --use-angle=vulkan --virtual-time-budget=20000 --window-size=1600,1350 --screenshot=/tmp/stage-life.png "http://127.0.0.1:5201/home-lab.html?sheet=life"
#  hàng 1 mưa: nhà, hiên, ao (gợn), ghế cửa sổ; hàng 2 tuyết: nhà, vườn, chuồng gà, đồi; hàng 3: dây phơi trong gió,
#  xích đu gió, bướm ở luống hoa, khói bếp 18:00; hàng 4: cho gà ăn, chó nằm hiên, mèo cạnh giường (đêm), đom đóm vườn;
#  hàng 5: nhà đêm, gà đã vào chuồng, đọc sách có mèo, ao đêm; hàng 6: mưa cận, tuyết cận (Nana ngoài sân)
# xem động (mưa rơi, gió, thú đi): …/home-lab.html?view=wide&time=10 rồi chọn Thời tiết trong bảng
```

## Số đo
- Mỗi khung: 1 lưới instance mưa + 1 tuyết + giọt mái + gợn + lá (5 draw call cho thời tiết), 16 cục khói, 36 đom đóm,
  6 bướm; trời quang thì mưa/tuyết đếm 0 (không vẽ).
- Test chạy trong node (stage thật, không GPU): ~2 s cho cả 57 test.

## Chưa làm / biết còn
- **Chưa xem trên GPU** (Duet không có trình duyệt): ảnh CPU chỉ kiểm bố cục; độ trong của mưa/tuyết/khói/vũng nước,
  ánh đom đóm, trời xám cần phiên chính xem ảnh GPU. Nếu đom đóm quá sáng/tối thì chỉnh `flyMat` trong `life.js`.
- Lớp tuyết trên mái là bản sao mái nâng 6 cm (vòng 2): mép mái dày hơn một chút.
- Lớp tuyết sân là một tấm phẳng (luống, đá lát có nắp tuyết riêng); hàng rào, cầu, giếng chưa có tuyết trên mặt.
- Vòng 2 vẫn chưa xem trên GPU: ảnh CPU không có ánh sáng thật (tuyết, vệt mưa hiện xám trên CPU).
- App chưa gọi `setWeather` (không sửa `app/` theo yêu cầu): phiên chính nối như gợi ý ở trên.
- Mèo chưa leo lên giường (nằm dưới sàn cạnh giường). Gà chưa đẻ trứng tự động (vẫn `setState('eggs', n)`).
- Gió chưa có hướng đổi theo thời gian (thổi từ đồi về phía ao, mạnh yếu theo cơn).

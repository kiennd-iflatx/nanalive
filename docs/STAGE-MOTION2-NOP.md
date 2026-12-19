# Nộp: agent/stage-motion2 (ngồi/đứng không lê chân, dừng ở đích, chạy, cầm đồ khi đi)

Nhánh `agent/stage-motion2` từ `dev` (78cd036). Chỉ sửa `stage/` (và tài liệu này, ảnh trong `docs/review/stage-motion2/`).

## Đã làm
1. **Ngồi xuống / đứng lên không lê chân**
   - **Không đổi `home.json`**. Mỗi chỗ ngồi (`seat`) và giường (`lie`) giữ nguyên vị trí đã duyệt (chỗ hông khi ngồi, góc máy giữ nguyên). Nana đi tới **chỗ đứng trước ghế**, cách ghế đúng quãng bàn chân ra trước hông khi ngồi: đo trên chân cô (`seatReach`): ghế 0,18 m, ngồi đất / giường 0,37 m.
   - Khi ngồi xuống, đứng lên, ngồi bệt xuống, đứng dậy từ đất (`nana.lockSeat`): **chân đứng yên, hông lùi lên ghế** (rồi tiến lại khi đứng). `hipShift` là quãng hông lệch khỏi chỗ của cô. Tới nơi thì chỗ của cô (`position`) là chính cái ghế, thân đứng trước ghế (`hipShift` +0,18). Ngồi xong `hipShift` ≈ 0, tức hông ở đúng chỗ ghế; app vẫn thấy `position` ở chỗ đó như cũ. `nana.hipPoint()` cho vị trí hông. Stage chỉ nâng cô lên độ cao ghế khi hông đã ở trên ghế (≤ 8 cm).
   - **Đứng lên rồi làm act đứng tại chỗ**: thêm **một bước ra 0,3 m** (đi bằng chân, `STEP_OUT` trong `act-map.js`). Nếu sau đó là đi tiếp thì không cần bước này (app gọi `stand_up` rồi đi).
   - Giường: tới trước giường 0,37 m, ngồi bệt xuống (chân đứng yên, hông lùi lên giường), nằm xuống. Cô vẫn đứng trên mặt giường trước khi ngồi như cũ.
   - Kiểm trên stage thật, 7 ghế: hông cách chỗ ghế 0,2–1,9 cm, đúng độ cao ghế; giường 0,8 cm.
2. **Dừng ở đích**
   - Dáng đi UAL tới **0,9 m cuối thì chuyển sang dáng tự soạn** (trộn 0,45 s, cùng chân đang trụ). Bước khép và quay mặt dùng dáng tự soạn, vốn hợp chân Nana hơn.
   - Dừng trên chân trước. Đã tới đích mà chân trụ còn ở sau thì đi thêm một bước. Lúc khép bước, thân được lùi về trên chân trụ (trước đây cấm lùi nên chân bị kéo). Bước khép nhấc chân cao hơn.
3. **Chạy tự soạn** (`jog`) làm lại theo chu kỳ bước như dáng đi: trụ ngắn (tới 0,4), **có lúc bay** (không chân nào chạm đất), gối co để đỡ khi chạm, vung gối cao, hông thấp nhất giữa trụ. Tốc độ đo trên chân cô: 1,78 m/s ở tốc độ phát 1.
4. **Cầm đồ khi đi, tay không vung**: lớp tay theo đồ đang cầm lúc bắt đầu đi (`carryLayer` trong `nana.js`) và bỏ khi tới nơi.
   - Khay, đĩa: `carry_front`, hai tay giữ khay ngang ngực.
   - Giỏ, bát, bó lúa, củi, hũ mật, khăn, cầu tuyết: `hold_front`.
   - Xô: `carry_bucket` / `carry_bucket_left`, tay cầm buông bên hông, tay kia dang nhẹ giữ thăng bằng.
   - `walkTo({ carry })` vẫn dùng `walk_carry` như cũ.
5. **Kiểm**
   - `motion-report.js` thêm các lượt `jog`, `tray`, `bucket`, `arrive` (tới nơi rồi quay mặt), `sit_table`, và cột `armSwing` (độ vung tay khi đi).
   - `motion.js` thêm `armSwing`. Một bước chạm đất được tính từ 0,06 s (trước 0,1 s), để đếm được bước chạy.
   - Chuỗi khung: **`character-lab.html?strip=sit,stand,arrive,jog,carry`** (`walk` và `pick` vẫn có). CPU: `node stage/scripts/snap.js strip:sit,stand,arrive,jog,carry [--ual]`.

## Số liệu (dev 78cd036 → nhánh này, cùng thước đo; trượt chân TB / lớn nhất, cm)
| lượt | dáng tự soạn | thư viện UAL nạp |
|---|---|---|
| ngồi uống trà | 7,7 / 8,2 → **0,6 / 0,9** | như bên trái |
| đứng lên đi quét | 6,5 / 9,5 → **0,7 / 1,1** | như bên trái |
| tới nơi rồi quay mặt | 1 / 13,7 → **0,1 / 0,9** | 1,9 / 6,3 → **0,2 / 0,8** |
| quay lại 180° rồi đi | 0,8 / 10,3 → **0,1 / 0,9** | như bên trái |
| đi chậm 2,5 m | 0,6 / 7,8 → **0,2 / 2** | 0,3 / 1,9 → 0,7 / 4 |
| chạy 7 m | 5,4 / 17 → **0 / 0** | (2 m/s: dáng tự soạn) |
| bê khay / xách xô | 0,7 / 14 → **0,4 / 7,9** | 1,3 / 13,6 → **0,8 / 5** |
| 45 lượt đi (bước > 5 cm / lớn nhất) | 39/684, 17,3 → **16/675, 18,1** | 100/678, 24,6 → **12/442, 17,4** |

- **Tay vung khi đi** (độ lệch lớn nhất của cánh tay): tay không 36°; bê khay 36° → **1°**; xách xô 36° → **1°**; giỏ 0°.
- 45/45 lượt tới nơi, đúng chỗ ≤ 5 mm, đúng hướng.
- Test: stage **108/108** (thêm `test/motion2.test.js` 5 test). Sửa test cũ có lý do:
  - chờ lâu hơn vì đứng lên có thêm bước ra: `act-map`, `ual`;
  - `walkTo` tới bếp: chờ 260 khung;
  - `fix3b`: xương đầu so với mặt ≤ 4,5° vì nhịp thở làm cổ gật nhẹ, pha thở ngẫu nhiên nên trước đó test chạy lúc qua lúc hỏng;
  - `motion`: 45 lượt ≤ 6 % bước trượt > 5 cm (trước ≤ 10 %).
  Build ok. App 16/16, director 25/25.
- Ảnh CPU: `docs/review/stage-motion2/strips-cpu.png` (5 hàng × 8 khung: ngồi, đứng lên + bước ra, tới nơi + quay, chạy, bê khay), `strips-ual-cpu.png` (tới nơi, chạy, bê khay khi có UAL).

## Chưa làm / biết rồi
- **Chưa xem GPU**: cần chụp `?strip=sit,stand,arrive,jog,carry` và xem stream (ngồi trên ghế thật trong nhà, bước ra, khay khi đi).
- **Giường**: chưa có động tác ngồi mép giường rồi xoay người nằm. Cô vẫn đứng trên mặt giường rồi ngồi bệt xuống, chỉ là giờ chân không lê.
- Chỗ ngồi bậc hiên (`porchStepsSeat`, `floor`) tính quãng như ngồi đất (0,37 m). Nếu ngồi kiểu ghế ở đó (`sit_chair`) thì hông lệch 18 cm. Hiện cây brain không dùng chỗ này.
- **Dừng ở đích còn lướt vài cm**: dừng đúng chân cần hụt dư tới nửa bước, phần dư được lướt vào (≤ 0,25 m/s), có khi lướt lùi. 45 lượt: lớn nhất 18 cm, 16/675 bước > 5 cm. Muốn hết hẳn phải chỉnh độ dài 1–2 bước cuối (chưa làm).
- Với UAL, thước đo đếm được ít bước hơn (442 so với 678), vì bàn chân UAL khi trụ không sát điểm thấp nhất như dáng tự soạn. Số > 5 cm nên đọc kèm số bước.
- Tới nơi chậm hơn một chút: bước thêm khi chân trụ ở sau, bước khép, lướt nốt.
- Cầm đồ khi đi: lớp tay chọn theo đồ lúc bắt đầu đi. Đổi đồ giữa đường thì không đổi lớp tay.

# Nộp: agent/stage-fix1 (sửa stage sau lần thử live v2 10 phút)

Nhánh `agent/stage-fix1` nối tiếp `agent/acts-kitchen` (0aeaf50). Chỉ sửa `stage/`.

## Đã làm

### 1. Ban đêm ngoài sân sáng hơn, Nana luôn thấy rõ
- `LOOK` của game giữ nguyên từng chữ (test `live-look` vẫn so với game). Stage thêm `STAGE_NIGHT` + `stageLookAt(h)` trong `src/live-light.js`: theo `nightness(h)` (0 ban ngày, lên dần từ 19 h tới 20,5 h, xuống dần 4,5–6 h) nâng đêm về ánh trăng xanh nhạt:
  - trời (hemi) 0,36 → 0,52, màu 0x7a8cc4 → 0x8c9ed6, đất 0x343c52 → 0x4a5674
  - trăng (sun) 0,24 → 0,44, màu 0xa9bcff → 0xb8cbf4
  - ban ngày không đổi (test so với `lookAt`).
- Cột đèn: 1,1 / tầm 7 m → 1,6 / 10 m. Đèn lồng hiên: 0,8 / 4,5 m → 1,2 / 6,5 m.
- Đèn phụ cho Nana (`nana-fill`, PointLight 0xdde6ff, tầm 3,6 m): chỉ bật về đêm, đặt về phía máy quay vừa vẽ (lệch 25°, cao 1,35 m, cách 1,1 m); ngoài trời 1,0, trong nhà 0,45 (trong nhà có đèn rồi).

### 2. Mắt máy `spotCams` theo chiều cao Nana
- Đo trên model: mắt khi đứng ~1,02 m (đầu cả mũ tới 1,52 m), ngồi 0,86 m, nằm ~0,5 m trên mặt giường (`EYE`, `HANDS` trong `src/home/cams.js`). Trước đây 0,85 m (ngang ngực).
- MED: máy cao hơn mắt 0,14 m, nhìn vào mắt; nằm: máy cao hơn 0,55 m nhìn xuống gối. INSERT: lùi ra 1,0–1,4 m, cao hơn tay 0,4 m (trước là 0,9–1,1 m, cái đầu to che tay).
- Góc cho sẵn trong `data/home.json` (bếp, bàn viết…) giữ chỗ, chỉ nâng điểm nhìn lên mặt; góc cho sẵn từ sau lưng (> 110°) bị bỏ (góc 146° ở chậu rửa).
- Kiểm tra không bị che: tia từ máy tới mặt (hoặc tay với INSERT) không trúng đồ đạc; tường và mái không tính (cutaway cắt đi), góc qua cửa sổ thì tính cả khung, cửa chớp, 6 tia quanh mặt.
- Ghế ngồi cửa sổ, bàn thợ, bàn may, cạnh giường: thêm góc từ ngoài nhìn qua kính vào mặt Nana.
- Máy được đứng trên mặt ao (cầu, đầu cầu câu cá có góc trước mặt).

### 3. Sân chuồng gà thoáng hơn
- Rào chuồng gà: cột cách 1,6 m (trước 0,8 m), cao 0,5 m (trước 0,7 m), 1 thanh ngang (trước 2); cánh cổng thấp nằm gọn dọc rào (trước là tấm ván tối 1,2 × 0,9 m dựng chéo ngay lối). Số khối 40 → 23.
- Chỗ `coop` (cho gà ăn): lùi ra (9,6; 7,6) → (9,4; 7,0) và quay mặt vào sân gà (facing π) thay vì dí mặt vào vách chuồng. Giờ có góc chính diện: mặt Nana, chuồng đỏ phía sau.

### 4. Góc ¾ trước mặt
- MED34 chỉ trong ±30–45° (rộng hơn thì chỉ thấy búi tóc hai bên, như sau lưng). INSERT ±15–55°.
- Mọi chỗ đều có ít nhất một góc trước mặt ≤ 45°, trừ 4 chỗ quay mặt vào tường/kệ: `sink`/`basin` (chậu rửa), `bookshelf`, `shed`. Ở đó dùng góc bên 70–80° (không phải sau lưng).
- Thêm: nghiêng người trong các clip bếp của acts-kitchen giảm khoảng một nửa (thái, gọt, vo, rửa bát, múc, gáo) vì cúi sâu thì máy chỉ thấy đỉnh mũ.

## Số liệu
- `npm test` stage: **78/78** (thêm `test/fix1.test.js` 5 test: mắt máy ≥ mặt − 0,12 m, không góc nào > 110°, góc trước ≤ 45° ở mọi chỗ trừ 4 chỗ trên, đêm/ngày, đèn phụ, rào gà). `npm run build` ok.
- Ảnh CPU (không có đèn, chỉ để xem khung hình): `docs/review/stage-fix1/cams-cpu.png` (12 chỗ làm việc × góc của chỗ đó; tạo lại bằng `node scripts/snap-cams.js`), `coop-before-cpu.png` / `coop-after-cpu.png` (rào chuồng gà, ảnh "after" chụp trước khi dời chỗ đứng).

## Chưa làm / biết rồi
- **Đêm chưa xem được**: ảnh CPU không vẽ đèn. Số liệu ánh sáng là từ code, chưa nhìn trên GPU/stream. Cần xem `home-lab` lúc 22 h và vài phút stream đêm; có thể phải chỉnh lại cường độ đèn phụ (1,0) và trăng (0,44).
- Chậu rửa, kệ sách, kho dụng cụ: không có góc ¾ trước mặt vì Nana quay mặt vào tường/kệ. Muốn có thì phải dời đồ hoặc chỗ đứng (chủ nhân chọn), hoặc cho máy "đứng trong tường" có cắt tường.
- INSERT ở luống rau (Nana cúi hái thấp) vẫn gần và bị thân che trong ảnh CPU; director tự canh lại theo tay thật, nhưng chưa xem trên stream.
- Chưa sửa `director/` (ngoài phạm vi); định dạng `spotCams` giữ nguyên (`through: 'window'` là giá trị mới).
- Chuồng gà chỉ đổi rào; cột chân chuồng, cầu thang, hộp đẻ giữ nguyên.

## Bổ sung (comment sau: đồ cầm nhỏ + ảnh ghép)
- Đồ cầm có trường `scale` mới (`PropRig` nhân lưới, các điểm móc IK theo luôn): dao, kim, kim đan (cả cuộn len), liềm **×1,5**. Ảnh CPU `docs/review/stage-fix1/props-1.5x-cpu.png` (đan, gặt ×2, thái, gọt).
- Tờ mới `home-lab.html?sheet=cams` (GPU) / `node scripts/snap-home.js cams` (CPU): 16 chỗ làm việc, mỗi chỗ 1 ô, Nana đúng tư thế việc đó, máy là góc `spotCams` trước mặt ≤ 45° (`cam: 'spot:front'`, không có thì góc đầu). Bản CPU `cams-sheet-cpu.png`; tờ `?sheet=home` bản CPU `home-sheet-cpu.png`.
- Thấy trong tờ cams (CPU), chưa sửa:
  - chậu rửa, kệ sách: góc bên (đã nói ở trên);
  - bàn viết: góc cho sẵn qua cửa sổ sau, khung cửa che một phần mặt;
  - luống rau (`pick_low`): Nana cúi sát đất, máy ngang mặt đứng chỉ thấy đỉnh mũ: việc cúi thấp cần máy thấp hơn (chỗ đứng chưa biết tư thế);
  - đồi: đất dốc che nửa dưới người Nana;
  - thớt: Nana nhìn xuống thớt, mặt bị vành mũ che một phần.
- Tờ GPU chưa chụp (máy này không có GPU).

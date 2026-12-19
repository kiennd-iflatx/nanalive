# Nộp: agent/stage-fix3 (3 chỗ máy quay còn lỗi trên tờ GPU sau fix2)

Nhánh `agent/stage-fix3` từ `dev` (409caa9). Chỉ sửa `stage/`.

## Đã làm
1. **Chậu rửa**: chậu về lại dưới cửa sổ trái, giữa ô kính dưới (`basin` (−5,55; −5,5)), **bỏ tấm gương** trên chậu (nó che mặt khi nhìn từ ngoài vào); Nana đứng (−5,0; −5,5) nhìn ra cửa sổ.
   - Góc ngoài cửa sổ nhìn vào, thẳng 0°, 1,8 m (tự tìm, kiểm 6 tia quanh mặt không vướng khung).
   - Góc trong phòng ¾ trước 43°, **máy 1,02 m**, nhìn mặt 0,92 m (cô nhìn xuống chậu): máy đứng ngoài tường trái, tường bị cắt (cutaway: không đi qua ô cửa sổ nên tường ẩn). Đánh dấu `cut: 'wall'` trong `data/home.json`.
   - INSERT tay ở chậu như cũ.
2. **Bàn viết**: clip `sit_write` bớt cúi: lưng 14° → 6°, đầu 22° → 12° (mắt nhìn xuống, mặt thấy được). Góc:
   - qua cửa sổ sau (tự tìm, 1,8 m);
   - ¾ trước trong phòng 45°, **máy 0,95 m** (đứng ngoài tường sau, tường cắt, `cut: 'wall'`);
   - INSERT tay phải + sổ từ bên phải 70°, máy 0,95 m.
   Clip `write` đứng giữ nguyên.
3. **Giếng**: bỏ góc nhìn xuyên qua giếng (cột, thùng, xô chắn khung). 3 góc cho sẵn: MED34 hai bên ở 55° (qua mép giếng, không qua cột) + INSERT tay ở tay quay từ phía trước phải.

## Số liệu
- Stage `npm test` **87/87** (thêm `test/fix3.test.js` 4 test; `fix1`: chỗ không có góc ≤ 45° giờ là kho dụng cụ và giếng (giếng 55° hai bên); `home.test`: điểm máy trong nhà được đứng ngoài khi `cut`). Build ok. App 15/15, director 20/20.
- Ảnh CPU: `docs/review/stage-fix3/cams-sheet-cpu.png` (tờ cams), `sink-desk-well-cpu.png` (đủ 3 góc của mỗi chỗ).

## Chưa làm / biết rồi
- Chưa xem GPU (`home-lab ?sheet=cams`). Tờ cams chọn góc trước ≤ 45° đầu tiên: chậu rửa và bàn viết là góc qua cửa sổ; góc ¾ trong phòng là góc thứ 2.
- Góc qua cửa sổ ở chậu: khi cô cúi rửa bát, thanh ngang cửa sổ nằm ngang mũ; mặt thấy ở ô kính dưới.
- Góc "tường cắt" (`cut`) dựa vào cutaway của stage; director có luật riêng về tường (houseBlocker) nên có thể loại góc này: cần xem trên stream.
- Giếng: cột mái giếng vẫn nằm ở mép phải khung INSERT (~15 %).
- Kho dụng cụ vẫn chỉ có góc bên.

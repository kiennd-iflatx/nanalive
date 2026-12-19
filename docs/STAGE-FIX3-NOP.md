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

## Bổ sung (ghi thêm từ thợ máy quay)
4. **Xương đầu ở `jettyEnd` khi `home_look`**: kiểm rồi, **xương đầu đúng với mặt vẽ**: hướng +z của xương Head so với mặt (tâm mắt so với tâm đầu) lệch ≤ 2° suốt `look_around`, `idle_look`, `idle_shift` (và `ual_idle`, có nạp UAL), đặt Nana ở jettyEnd quay 90°. Nên không sửa xương.
   - Nguyên nhân hình "lưng": `look_around` quay đầu +60° rồi −50° trong khoảng 1,2 s (Head 46° + Spine2 14°): đọc xương lúc đầu ngoảnh bên này thì chọn ¾, một giây sau mặt đã sang bên kia, cách máy hơn 100°.
   - Thêm cho director: `nana.headSpan(clip?)` → `{ min, max, mid, swing }` (radian, + = sang trái như `heading`): đầu quay bao xa trong **cả** clip, tính từ thân. `look_around` ±60° (swing 120°), `idle_look` ±47°, đứng yên 0. Gợi ý: hướng mặt cho cả cảnh ≈ `walkHeading + mid`; swing > ~60° thì đặt máy theo thân, đừng theo xương lúc đó.
5. **Mái trước ống kính**: mái nhà, mái hiên, mái chuồng gà, mái kho, mái giếng **mờ dần** (`src/home/roofs.js`, chạy trong `stage.cutaway`, `stage.render` tự gọi):
   - mái nằm giữa máy và cô (tia tới đầu, ngực, tay): mờ xuống 0,12 (gần) đến 0,4 (xa 6 m);
   - mái chiếm khung ngay trước ống kính (8 tia khung, chỉ khi gần hơn cô): 0,4 m gần như mất, 3 m giữ nguyên;
   - lướt 0,12 mỗi khung khi máy trượt, cắt cảnh thì đổi ngay; bóng mái giữ nguyên; vật liệu chung không bị đụng (mỗi mái một bản sao mờ);
   - `cutaway()` trả thêm `roofs: { house, porch, shed, well, coop }` (độ đậm); `stage.roofFade.enabled = false` để xem như cũ.
   - Mái chuồng gà, kho, giếng tách thành mesh riêng `item:<id>:roof` (hình không đổi). Không thu ngắn mái chìa (giữ hình đã duyệt).
   - 292 góc có sẵn của mọi chỗ: **không góc nào bị mờ mái** (góc đã chọn sạch, và `seen()` vẫn coi mái là vật chắn nên góc tự tìm không đổi: so JSON trước/sau giống hệt).
   - Lab: `home-lab.html?sheet=roofCoop,roofCoopEave,roofPorch,roofWell` (GPU); CPU: `node scripts/snap-roofs.js` → `docs/review/stage-fix3/roofs-before-after-cpu.png` (trái như cũ, phải đã mờ; CPU không vẽ trong suốt: dưới 0,5 bỏ hẳn).

### Số liệu bổ sung
- Stage `npm test` **92/92** (thêm `test/fix3b.test.js` 5 test: xương = mặt ≤ 3° ở jettyEnd; headSpan; mái là mesh riêng; mái che/sát ống kính mờ ≤ 0,2, mọi góc có sẵn không mờ, ảnh rộng không mờ; lướt ≤ 0,12/khung, cắt cảnh đổi ngay, vật liệu chung không đổi, tắt được). Build ok. App 15/15, director 20/20.

### Chưa làm / biết rồi (bổ sung)
- Chưa xem GPU: độ trong suốt thật (CPU chỉ vẽ có/không). Mái mờ vẽ sau vật đặc, không ghi chiều sâu: cần xem có lóa viền không.
- Director chưa dùng `headSpan` (phần của director); stage chỉ đưa số.
- Chỉ mái mờ, thân chuồng gà thì không: góc `roofCoop` (máy cao sau chuồng) vẫn bị trần trắng của chuồng che cô; góc đó director phải tránh (`seen`).
- Nhà: mái nhà vẫn ẩn hẳn khi máy trong nhà hoặc trên cao sát nhà như cũ; mờ dần chỉ thêm cho các trường hợp còn lại.

# Nộp: agent/stage-fix2 (máy quay 5 chỗ lỗi trên tờ spotCams GPU)

Nhánh `agent/stage-fix2` từ `dev` (5ca8091), đã gộp `dev` 120ab4c. Sửa `stage/`; người tuyết bước 2 ở `brain/` (theo comment).

## Đã làm
1. **Chậu rửa (sink/basin)**: chậu đứng tách tường, ra giữa bếp (`basin` (−5,55; −4,9) → (−4,7; −4,9), quay về phía tường); Nana đứng phía tường (−5,3; −4,9), **quay mặt vào phòng** (cửa sổ trái sau lưng). Góc ¾ trước mặt ở 35° trong phòng. Móc `water` đi theo chậu.
2. **Kệ sách**: Nana đứng ở đầu kệ (5,15; −1,75), quay chéo vào kệ (facing 2,47): có MED 25° và MED34 40° trong phòng.
3. **Bàn viết**: bỏ góc cho sẵn qua cửa sổ sau (2,7 m, Nana nhỏ); góc qua kính giờ tự tìm, gần kính hơn (1,8–2,6 m). Thêm luật: chỗ nào chỉ thấy mặt qua cửa sổ thì có thêm một góc trong phòng (bên cạnh 55–100°, không sau lưng): bàn viết có MED34 60° trong phòng.
4. **Giếng (và mọi góc thấy mặt)**: góc MED/MED34 phải thấy **cả khuôn mặt**: 6 tia (giữa, ±0,2 m hai bên, trên/dưới) không trúng đồ vật (trước chỉ 1 tia giữa, lọt qua giữa hai cột giếng). Giếng: MED 15°, MED34 40°.
5. **Luống rau, luống hoa** (đồ loại `vegBed`, `flowerBed` → chỗ `low`): máy thấp **0,6 m**, nhìn hơi lên vào mặt ~0,72 m (không nhìn xuống đỉnh mũ khi cô cúi).
6. **Đồi**: lỗi gốc là **ngọn đồi vẽ cao hơn 1,1 m** (đồ tạo mặt đất `floors` lại được đặt lên chính đỉnh của nó, nên Nana đứng chìm trong đồi). Giờ đồ có `floors` đứng trên mặt đất (`build.js`). Đồi có MED 0°, MED34 40°.

7. **Giường** (bổ sung): máy xoay quanh **mặt Nana trên gối** (0,62 m sau chỗ đứng, mặt ngửa ~0,24 m trên đệm), không quanh giữa giường; đứng gần hơn (MED 1,1–1,5 m, MED34 1,0–1,4 m), cao hơn mặt ~0,8 m nhìn xuống. Ảnh CPU: thấy rõ mặt ngủ.
8. **Người tuyết bước 2** (bổ sung, `brain/`): việc đắp người tuyết gửi `world {state: {snowman: 2}}` ở nhịp "Đặt đầu lên thân" (một lần mỗi việc; `JOB_WORLD.snowman.mid`), nên trang thấy 1 → 2 → 3. Test `bt-world.test.js` thứ 5 (thứ tự 1, 2, 3).

## Số liệu
- Stage `npm test` **84/84** (thêm `test/fix2.test.js` 6 test; `fix1.test.js` cập nhật: chỗ không có góc ¾ trước giờ chỉ còn **kho dụng cụ (shed)**). Build ok.
- App `npm test` 15/15 (body-v2 đi tới mọi chỗ, kể cả chỗ chậu/kệ mới). Director 20/20 (gồm `camera-v2-safety`). Brain 73/73. Đã gộp `dev` mới nhất (120ab4c).
- Ảnh CPU tờ cams: `docs/review/stage-fix2/cams-sheet-cpu.png` (`node scripts/snap-home.js cams`).

## Chưa làm / biết rồi
- **Chưa xem trên GPU** (`home-lab ?sheet=cams`).
- Bàn viết qua kính: Nana ngồi viết cúi xuống nên vẫn thấy nhiều mũ; góc trong phòng là góc bên 60°.
- Chậu rửa: góc cho sẵn cũ (từ (−3,5; −3,9)) giờ thành góc −29° phía trước; trong ảnh CPU thấy nghiêng mặt nhìn xuống chậu.
- Chỗ `low` dùng cho mọi việc ở luống (cả tưới đứng): khi cô đứng thì máy thấp nhìn lên; chưa chia theo tư thế.
- Kho dụng cụ vẫn chỉ có góc bên 70°.
- Đồi giờ thấp hơn 1,1 m trong mọi cảnh (khớp với chỗ chân Nana đứng; các ảnh cũ có đồi cao hơn).
- Người tuyết: bước 2 gắn với chữ của nhịp trong cây `snow` ("Đặt đầu lên thân"); đổi chữ nhịp đó thì phải đổi cả `JOB_WORLD`.

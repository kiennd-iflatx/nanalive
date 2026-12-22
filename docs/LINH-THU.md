# Linh thú con (stage/src/home/beasts)

Linh thú vẽ lại cho kênh: đứng hai chân, cùng một bộ xương, **mỗi con một file dữ liệu**. Con đầu tiên: Hoả Long con (`hoa-long.js`).
Trang live KHÔNG tải gì ở đây (test canh); ai cần thì tự `import()`.

| File | Việc |
|---|---|
| `skeleton.js` | bộ xương chung từ số đo `m` (hông, lưng, cổ, đầu, mõm, hàm, mắt, mí, mày, tay 3 ngón, chân, cánh 2 khớp, tai/gai má, đuôi) |
| `parts.js` | đồ nghề vẽ: đối xứng `pair`, tranh pixel `pix`, gai `spike`/`fin`, thanh `bar`, da lốm đốm `dapple`, khối tròn bậc thang `blob` (một dải phẳng cho mặt + các vòng nhỏ dần trên/dưới, mỗi vòng là chữ thập 2 hộp: tròn cả khi nhìn từ trên) |
| `poses.js` | tư thế + nét mặt dùng chung (tay đi tới *điểm* của từng con: `mouth`, `eye`, `belly`…) |
| `plays.js` | màn diễn: `sneeze`, `jump`, `tumble`, `hide`, `hello` |
| `beast.js` / `fire.js` / `index.js` | máy chuyển động / lửa pixel (màu riêng từng con: `look.breath`) / `createBeast` |
| `face.js` | khuôn mặt chung cho các con sau con rồng (mắt, mí, mày, nước mắt, tim, má hồng, khoé miệng, miệng trong): gọi `face({ PX, F, m, … })` |

## Dùng
```js
const { createBeast } = await import('…/stage/src/home/beasts/index.js');
const b = createBeast('hoa-long', { ground: (x, z) => y, said: (name) => {} }); scene.add(b.object3d); // (cha không xoay)
b.dir = { pose: 'shy', face: 'ashamed', look: { x, y, z }, rate: 1, add: { hx: 0.1 } };
b.sneeze(); b.play('jump'); b.play('sneeze', { hold: true }); b.carry(object); b.update(dt); b.dispose();
```
Dời `b.object3d.position` thì nó tự bước theo. `said` báo các mốc để ghép tiếng: `tickle, ah, ah, ahh, choo, end`.
Trang đã build (live, máy quay Shorts) chưa có lối gọi vào: khi cần, thêm một dòng ở `stage/src/index.js`:
`export const loadBeasts = () => import('./home/beasts/index.js');` (Vite tách thành file riêng, chỉ tải khi gọi), rồi đưa nó ra `__nana`.

## Thêm con tiếp theo
1. Có ảnh ba mặt (trước, bên, sau) trong `docs/pictures/linh-thu/`. Đo: đỉnh đầu = 0,70 m → 1 px bằng bao nhiêu mét.
2. Chép `hoa-long.js` thành `<id>.js`, sửa `m` (số đo), `palette`, `shapes`, `points` (cổ tay đặt ở đâu khi che miệng, che mắt…), `mouthAt`. Không có cánh / tai: `m.wing` / `m.ear` = `null`.
3. Thêm một dòng vào `BEASTS` trong `index.js`. Tư thế, nét mặt, đi, chạy, màn diễn có sẵn. Riêng con nào cần khác thì ghi `poses` / `faces` trong file của nó.
4. Nhỏ hơn số đo của nó: `scale` trong dữ liệu (vd `0.82`): cả con vẽ nhỏ lại, xương, tư thế, bước chân vẫn tính theo số đo gốc (`index.js`). Con rồng: không có `scale` (= 1).
5. Xem `stage/beast-lab.html?beast=<id>` (`&sheet=views | faces | poses | sneeze | porch | lineup`; porch nhận `&pose=…&face=…`; lineup: cả sáu con xếp hàng giữa chó pug và mèo), rồi `node --test stage/test/beasts.test.js`: test tự chạy cho mọi con trong `BEASTS`. (Test đòi có cánh và tai: con không có thì nới dòng đó.)

## Các con đã có
| id | Tên | Riêng của nó |
|---|---|---|
| `hoa-long` | Hoả Long con | cánh, tai vây; hắt hơi ra lửa |
| `thao-thiet` | Thao Thiết con | bụng tròn như nồi, miệng rất to (`m.gape` 1,9: hàm rơi xa; mặt thường vẫn há), sừng vàng, hoa văn vàng hai bên; tư thế ngồi / nằm riêng (nằm lên bụng); "hắt hơi" = ợ ra mây xanh nhạt |
| `nien-thu` | Niên Thú con | bờm đỏ gai tua tủa quanh mặt (lưng bờm chấm cam), hai sừng kem nhỏ, mào đỏ, tai mèo, mõm kem có hai răng nanh, đuôi có chùm lửa; ngủ / nằm: tay đặt xa ra khỏi bờm; hắt hơi = pháo nổ (trắng, vàng, đỏ); bờm tròn sau mặt nên nằm / ngủ miệng cao hơn một chút (`lowJaw` 0,075) |
| `ky-lan` | Kỳ Lân con | ngựa con trắng đứng hai chân sau (như ảnh), bờm vàng xoăn (mũ trên đầu, lọn trước trán, xoã sau gáy và một bên), sừng vàng xoắn 3 tầng, tai nhọn hồng trong, mõm hồng to, mi dài, móng vàng (tay là móng); hắt hơi = bụi lấp lánh (trắng, vàng, hồng, tím, xanh) |
| `cerberus` | Cerberus con | ba đầu chó con, tai cụp, mõm nhạt mũi đen; đầu giữa là đầu chính (tay tới nó), hai đầu bên là `m.heads` (`skeleton.js` chép xương + `twin()` chép hình): cùng nét mặt với đầu giữa, quay ra hai bên, mỗi đầu tự lắc nhẹ, không bao giờ chui xuống đất (`beast.js moreHeads`); mỗi đầu bên có nét riêng: `h.brow` (lông mày xoay thêm: đầu phải cau có + răng, đầu trái ngố + lè lưỡi); vai rộng cho ba cổ; hắt hơi = lửa tím |
| `kraken` | Kraken con | đầu là một khối hộp hồng lớn (cũng là thân), mặt thấp trên khối, miệng tròn nhỏ; 8 xúc tu: 2 là chân (bước đi), 2 là tay (che mặt, vẫy), 4 là `m.chains` (`beast.js moreTails`: nằm trên đất theo hướng của nó, đung đưa, cong ở đầu, không chui xuống đất); không có đuôi (xương đuôi có, không vẽ gì); nằm / ngủ: lún xuống trên xúc tu, đầu hơi cúi (không úp mặt) — miệng vẫn cao (`lowJaw`, test nới cho riêng con này), ngồi thì đầu là chỗ thấp nhất (`sitHead`); hắt hơi = phụt mực |

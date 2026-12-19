# Nana v2: nhân vật mới + ngôi nhà chính (yêu cầu cho dev)

Repo **`nanalive`** (git@github.com:kiennd-iflatx/nanalive.git). Giao trên nhánh **`agent/nana-v2`**, kèm `docs/NANA-V2-NOP.md`. **Một gói trọn: nhân vật + nhà.** Làm hết rồi mới nộp.

## 0. Bối cảnh (đọc trước)
Live của Nana **tách khỏi game**: một app riêng chỉ có **Nana và ngôi nhà của Nana**, vẽ trên máy chủ có GPU mạnh (RTX 4070), rồi phát video lên YouTube.
Vì vậy **không phải tiết kiệm hiệu năng** (chủ chốt): đẹp là trên hết. Nhân vật và nhà dùng bao nhiêu khối, bao nhiêu chi tiết cũng được; ánh sáng thật, bóng mềm, vật liệu chi tiết, hậu kỳ (AO, bloom) đều được. Chỉ cần đủ **30 khung/giây ở 1080p trên RTX 4070**.
Bên chủ làm máy quay, bộ não và phát video. **Bạn làm phần "sân khấu": nhân vật Nana và ngôi nhà**, thành một thư viện độc lập để app live dùng.

**Mục tiêu hình ảnh: đẹp như ảnh Gemini** trong `docs/pictures/01-live-frame-recipe.png`, `docs/pictures/03-skip-and-reveal.png`, `docs/pictures/turnaround.png`, `docs/pictures/expressions.png`, `docs/pictures/kitchen-cutaway.png`, `docs/pictures/home-layout.png`.
Vẫn **kiểu khối vuông** như game (chủ chốt), nhưng: mặt chi tiết và nhiều biểu cảm, tóc và áo có nhiều khối hơn, ánh sáng ấm, bóng mềm, đồ vật chi tiết.

## 1. Đặt code ở đâu
Thư mục **`stage/`** của repo này (xem `README.md`): một thư viện + trang thử Vite + Three.js **độc lập với game**.
Repo game không có ở đây. Cần mẫu code của game (bảng màu, cách dựng khối, nhân vật khối, đồ vật…) thì lấy từ repo
zoobattle bạn đã có (`client/src/game/…`), **chép sang** `stage/src/` và ghi nguồn trong NOP.
Không dùng server, không cần đăng nhập. `cd stage && npm install && npm run dev` là chạy.
Đừng sửa `brain/`, `stream/`, `director/`, `app/` (bên chủ đang làm).

## 2. Phần A: nhân vật Nana (gấp nhất)
1. **Ngoại hình** như các ảnh trên: Nana khối vuông, tóc xanh ngọc buộc hai bên, mũ rơm, áo yếm xanh, má hồng, mắt to. Nhân vật **đẹp hơn hẳn** Nana trong game hiện tại.
2. **Bộ xương người chuẩn (humanoid)**, đặt tên xương theo chuẩn Mixamo hoặc VRM để **dùng được kho động tác có sẵn**. Mỗi khối gắn vào một xương (rigid), không cần da mềm.
3. **Kho động tác:** dùng kho miễn phí cho thương mại, ví dụ **Quaternius Universal Animation Library (CC0)** hoặc Mixamo. Ghi rõ nguồn và giấy phép trong NOP. Retarget sang bộ xương Nana. Tối thiểu:
   - **Nền:** đứng thở (2–3 kiểu), đi, đi chậm, chạy nhẹ, quay người, ngồi ghế, ngồi bệt, đứng lên, nằm ngủ.
   - **Sinh hoạt:** nấu (đảo, khuấy), rửa, lau bàn, quét nhà, tưới cây, cúi nhổ cỏ, trồng cây, hái quả, cho gà ăn, ôm thú, bê đồ, đặt đồ xuống, mở cửa.
   - **Ngồi làm việc:** đọc sách, lật trang, viết, may, đan, uống trà.
   - **Biểu cảm thân:** vẫy tay, vỗ tay, cười, nghĩ (tay chống cằm), vươn vai, ngáp, nhìn quanh, khoe đồ (giơ lên trước ngực), múa (2 kiểu).
4. **Trộn và chuyển tiếp mượt:** đổi động tác mờ dần 0,3–0,5 s, không giật. Đi tới một điểm thì quay người mượt rồi đi. Động tác tay (cầm, khuấy) chồng được lên động tác thân (đứng, ngồi).
5. **Mặt:** ít nhất 10 biểu cảm (vui, cười tươi, mỉm cười, nghĩ, ngạc nhiên, buồn, ngủ zZ, tập trung, nháy mắt, nói). Mắt chớp tự động, **miệng mấp máy khi nói** (theo lệnh nói bật/tắt).
6. **Nhìn:** đầu và mắt nhìn được về một điểm (máy quay, khách, đồ vật).
7. **Đồ cầm tay** gắn vào tay: bình tưới, chổi, muôi, bát, sách, bút, kim chỉ, tách trà, giỏ, xẻng.

## 3. Phần B: ngôi nhà chính (bạn dựng theo danh sách dưới, bố cục bạn đề xuất)
Nhà là **phim trường**: mọi góc phải đẹp khi máy quay nhìn vào, đủ chỗ cho máy quay đứng. Không cần giống nhà người chơi trong game. **Không** chuồng Linh Thú hay đồ chơi game.

**Trong nhà** (một tầng, mở, rộng rãi, trần cao vừa; có chế độ cắt tường hoặc mái khi máy quay ở trong):
- **Bếp:** bếp củi hoặc lò, quầy bếp, bồn rửa, kệ hũ gia vị, treo nồi chảo, bàn ăn gỗ 2 ghế.
- **Góc ngồi:** ghế bành, thảm, kệ sách, đèn đứng, cửa sổ có chỗ ngồi.
- **Góc làm đồ:** bàn làm việc, bàn may, kệ len vải, giá treo dụng cụ.
- **Góc ngủ:** giường, đèn ngủ, tủ đầu giường, chăn gấp.
- Cửa sổ lớn để ánh sáng chiếu vào, đèn treo ấm, chậu cây trong nhà.

**Ngoài nhà:**
- **Hiên:** ghế bập bênh, bàn trà, đèn lồng, chậu cây.
- **Vườn rau:** 6 luống. **Mỗi luống có các giai đoạn cây** (đất, mầm, cây non, ra hoa, có quả) đổi được bằng lệnh.
- Luống hoa, 2–3 cây ăn quả.
- **Chuồng gà** có sân rào, 4–6 con gà biết đi lại, mổ thóc. Thêm 1 con mèo và 1 con chó.
- Giếng, lối đi đá, hàng rào gỗ, ao nhỏ có cầu ván, xích đu treo cây, dây phơi đồ, hộp thư, cột đèn.
- Xa xa: đồi, cây, trời (cho cảnh rộng đẹp).

**Bố cục bằng dữ liệu:** `stage/data/home.json` liệt kê từng món và vị trí (để sau đặt máy quay và đổi đồ không phải sửa code).
**Điểm có tên** (spots) trong dữ liệu, mỗi điểm có vị trí và hướng đứng: `stove, counter, sink, table, armchair, bookshelf, workbench, sewing, bed, porch_rocker, porch_table, bed_1..bed_6, flowers, tree_1.., coop, well, pond, swing, laundry, gate`.

**Ánh sáng theo giờ:** sáng, trưa, chiều vàng, tối (đèn trong nhà ấm, cửa sổ sáng), đêm. Hàm đặt giờ, chuyển mượt.

## 4. Giao diện cho app live (chốt tên, bên chủ sẽ gọi đúng các hàm này)
```js
const stage = await createStage(canvasOrRenderer, { home: homeJson, timeOfDay: 9.5 });
stage.spots                          // { stove: { x, z, facing }, ... }
stage.setTimeOfDay(hours)            // 0..24, chuyển mượt
stage.setCrop(bedId, stageIndex)     // giai đoạn cây của luống
const nana = stage.nana;
nana.play(name, { loop, fade })      // động tác (tên trong kho), trả Promise khi xong nếu không loop
nana.layer(name)                     // động tác tay chồng lên (khuấy, cầm), name=null để bỏ
nana.walkTo(spotOrPoint, { speed })  // đi tới, tự né đồ, trả Promise
nana.face(expression)  nana.talk(on)  nana.lookAt(point|null)  nana.hold(prop|null)
nana.position  nana.heading          // để máy quay đọc
stage.update(dt)                     // gọi mỗi khung
```
Hàm nào bạn thấy cần đổi tên hoặc thêm thì ghi rõ trong NOP.

## 5. Trang thử (bạn tự kiểm bằng mắt)
- `stage/character-lab.html`: chọn động tác, biểu cảm, đồ cầm; xem chuyển tiếp giữa 2 động tác; xoay 360°.
- `stage/home-lab.html`: bay quanh nhà, vào trong (cắt tường), đổi giờ, đổi giai đoạn luống rau, cho Nana đi giữa các điểm.
- Chụp ảnh ghép (≤ 1600 px): Nana 8 hướng, 10 biểu cảm, 12 động tác; nhà sáng, chiều, tối; bếp, góc làm đồ, vườn, hiên. Đặt cạnh ảnh Gemini để so.

## 6. Nộp `NANA-V2-NOP.md`
Danh sách động tác (tên, nguồn, giấy phép), biểu cảm, đồ cầm; bố cục nhà và danh sách điểm; ảnh ghép; số đo (khung hình/giây ở 1080p, số lệnh vẽ, số tam giác); những gì chưa làm được; những gì bên chủ phải làm khi ghép vào app live.
Tự kiểm bằng trang thử trên máy bạn. Không cần server hay GPU giống máy chủ.

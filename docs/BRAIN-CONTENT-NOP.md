# BRAIN-CONTENT — nộp: nội dung còn thiếu của kịch bản (dự án P3–P5, mùa, thời tiết, nhật ký)

Nhánh `agent/brain-content` (từ `dev` 8084d63), chỉ sửa `brain/` + file này. Chạy: `npm run brain:test`,
`npm --prefix brain run bt:sim` (thêm cờ mới bên dưới).

## Đã làm
1. **Dự án P3–P5** (`bt-projects.json`, `trees/project-lua-banh.json`, `project-khan-len.json`, `project-mat-ong.json`), như
   P1/P2: mỗi ngày game 1 bước gắn vào việc thường, thẻ "Lúa thành bánh · Ngày 2/5: …", kết quả để lại nhà.
   - P3 **Lúa thành bánh** (thu, 5 ngày): gặt lúa (harvest) → phơi bó lúa (laundry) → xay bột (walk) → nhồi bột (bake) →
     nướng bánh, chia vụn cho gà (bake). Để lại "Ổ bánh mì trên bàn ăn".
   - P4 **Khăn len** (đông, 4 ngày): đan 3 ngày (write) → quàng khăn đi dạo (walk). Để lại "Khăn len đỏ treo cạnh cửa".
   - P5 **Mật ong** (hạ, 3 ngày): thăm tổ ong (walk) → thu khung mật (harvest) → rót hũ, pha trà mật ong (tea). Để lại
     "Hũ mật ong trên kệ bếp".
   - Gắn `RunProject` thêm vào cây `laundry`, `walk`, `bake`, `write`, `tea` (khối mở). Vẫn tối đa 2 dự án cùng lúc.
   - Dự án theo mùa (`seasons`): chỉ **bắt đầu** trong mùa của nó; đã bắt đầu thì làm tới xong dù sang mùa. Thứ tự: dự án
     đang dở trước, rồi dự án ít mùa hơn (hạ: mật ong trước luống hoa). P1 luống hoa: xuân + hạ; P2 bí đỏ: xuân, hạ, thu.
2. **Mùa §2.4** (`bt-seasons.json`): **chọn 7 ngày game / mùa** (≈ 10.5 giờ thật; 1 vòng 4 mùa ≈ 42 giờ thật), thứ tự xuân →
   hạ → thu → đông, ngày game 0 = đầu xuân, tính từ `memory.meta.btGameDay`. Nếu thân gửi `state.season` (spring | summer |
   autumn | winter, hoặc xuân / hạ / hè / thu / đông, "mùa thu"…) thì brain theo thân (`protocol.js` đã nhận trường này).
   Mùa đổi: trọng số việc theo cây (đông: vườn ×0.4, trà ×1.4, nấu ×1.3…; thu: quét ×1.6, hái ×1.4; hạ: tưới, câu ×1.4…),
   món / đồ uống theo mùa (75 % lấy danh sách mùa: đông cháo gà, trà gừng, cacao nóng; hạ chè, trà mật ong…), câu đổi
   mùa 1 lần ("Vào đông rồi, Nana đan khăn len thôi."), câu buổi sáng theo mùa ~60 % số sáng, trước 10 giờ game, qua hạn
   mức câu nói. Lần chạy đầu tiên không nói câu đổi mùa. Mùa có trong input chọn việc AI và input nhật ký.
3. **Thời tiết**:
   - Việc mới cây `snow`: **xúc tuyết trước hiên** (7–17 h) và **đắp người tuyết nhỏ** (9–16 h), chỉ khi `weather=snow`,
     1 lần / ngày game.
   - **Chạy cất đồ phơi khi mưa bắt đầu** (trước đây chỉ có khi mưa lúc đang phơi): đồ đang phơi (đã giặt, chưa thu) mà mưa
     tới → 1 câu "Ơ mưa rồi! Chạy cất đồ phơi thôi.", việc đang làm khép lại (việc người xem nhờ thì làm xong trước), việc
     kế là `laundry-rain` (cây laundry, nhánh thu đồ), chiều không thu lại nữa.
   - Câu khi đổi thời tiết ≤ 1 câu / lần đổi, cách nhau ≥ 2 phút: tuyết rơi / tạnh tuyết (mới), mưa / tạnh mưa (đã có).
   - Thêm: **đồ phơi không để qua đêm**: 16.3 h game mà đồ còn trên dây thì code cho thu ngay (trước đây AI hay chọn việc
     khác, bt-sim cũ: phơi 1 lần, thu 0).
4. **Nhật ký**: lệnh mới `diary {text}` (`protocol.js` CMD_OPS + `OPTIONAL_OPS`, `commands.js validateDiary`: 1 dòng, ≤ 160
   ký tự, qua kiểm an toàn). Mỗi tối dòng nhật ký (AI hoặc code) gửi ra `diary`; thẻ activity "Nhật ký: …" cũ vẫn giữ.
   Thân cũ trả `done ok:false 'unknown op'` cho `diary` → brain chỉ ghi log, **không** tính lỗi (không đổi mood, việc chạy
   tiếp). Test có giả thân cũ (`makeSim({ unknownOps: ['diary'] })`).
5. Sửa 1 lỗi cũ tìm thấy khi chạy bt-sim: lời nhờ của người xem phải chờ tạnh mưa thì AI chọn việc bị gọi lại liên tục và
   bỏ kết quả (5 phút không có việc, số lần gọi chọn việc 494 thay vì ~215). Giờ chỉ bỏ quyết định AI khi lời nhờ làm được
   ngay.

## Số đo
`npm run brain:test`: **68/68 xanh** (57 cũ + 11 mới trong `test/bt-content.test.js`).

bt-sim 24 h, đồng hồ game (16 ngày game):

| chạy | việc | việc khác nhau | lặp liền | đứng im thức / ngủ | USD/ngày | ghi chú |
|---|---|---|---|---|---|---|
| mặc định (seed 7) | 385 | 28 | 0 | 15.0 s / 60.0 s | 0.17 | phơi 2, thu 2; câu mùa 12; diary 16 lệnh |
| seed 3 | 381 | 28 | 0 | 15.0 s / 59.5 s | 0.16 | 1 lần chạy cất đồ khi mưa |
| `--season winter --snow` | 393 | 28 | 0 | 15.0 s / 60.0 s | 0.17 | khăn len xong 3 vụ; 1 việc tuyết; phơi 7, thu 7 |
| `--season summer --rain-after-wash` | 380 | 28 | 0 | 15.0 s / 59.5 s | 0.17 | mật ong xong 3 vụ; chạy cất đồ 2 |
| `--season autumn` | 383 | 28 | 0 | 15.0 s / 60.0 s | 0.17 | lúa thành bánh xong vụ 1 (5 bước), vụ 2 đang làm |

Câu nói mọi lần chạy: tối đa 3 / phút, khoảng cách ngắn nhất ≥ 11 s. Act dài nhất: thức 15 s, ngủ 60 s.
Cờ mới của bt-sim: `--season X` (thân gửi mùa), `--snow` (tuyết 10–12 h thật), `--rain-after-wash` (mưa khi đồ đang phơi).

## Chưa làm / biết lỗi
- **Thân chưa gửi `state.season`**: brain đang tự tính mùa từ ngày game. Khi thân gửi, mùa của thân thắng; hai bên cần
  cùng một quy ước (7 ngày game / mùa, ngày 0 = xuân) nếu muốn khớp cảnh (lá vàng, tuyết…).
- **Trang chưa hiện `diary`**: thân/app hiện tại sẽ trả 'unknown op' (vô hại). Khi trang hiện được dòng mờ trên trang giấy,
  có thể bỏ thẻ activity "Nhật ký: …" ở `layer.diary()` để khỏi hiện 2 lần.
- Act thay thế (chưa có act riêng): đan len = `life_write`, xúc tuyết = `life_sweep`, lăn cầu tuyết = `home_pick`, xay bột =
  `home_crank`. Người tuyết chưa có vật thể trên sân (cần stage). Tuyết trong bt-sim ít (2 giờ thật/ngày) nên mới 1 việc tuyết.
- Thử test mưa cũ trong `test/bt.test.js` sửa nhẹ: chuỗi ngẫu nhiên đổi (chọn món theo mùa) nên có lúc Nana đã ở hiên khi
  mưa tới, không cần `goto porch`; test giờ chấp nhận trường hợp đó.
- Câu đổi mùa / câu sáng chỉ 2 câu mỗi loại mỗi mùa, dễ lặp; muốn phong phú hơn thì thêm vào `bt-seasons.json` (không cần code).

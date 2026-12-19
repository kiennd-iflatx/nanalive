# BRAIN-ACTS — nộp: brain dùng 7 act mới của stage (chỉ `brain/`)

Nhánh `agent/brain-acts` (từ `dev` 9397a5e). Act mới lấy từ `stage/src/act-map.js` `NEW_ACTS` (nhánh `agent/stage-polish`).

## Đã làm
- `config.json` `acts`: thêm `life_knit`, `life_shovel_snow`, `life_roll_snow`, `life_pour_honey`, `life_knead`,
  `life_reap`, `life_bundle_wheat` (brain được phép gửi; `checkTrees` nhận).
- Cây dùng act mới thay act tạm:
  - `snow.json`: xúc tuyết / xúc một xẻng / hất tuyết → `life_shovel_snow`; lăn quả cầu to / quả nhỏ → `life_roll_snow`.
  - `project-lua-banh.json`: gặt lúa → `life_reap`; bó lúa → `life_bundle_wheat`; nhồi bột / nhào tiếp → `life_knead`.
  - `project-khan-len.json`: 3 nhịp đan → `life_knit`.
  - `project-mat-ong.json`: rót mật vào hũ → `life_pour_honey`.
  - `bake.json` không đổi: là làm bánh ngọt (đánh trứng, rây bột, khuấy), không có nhịp nhào; nhào bột bánh mì nằm trong dự án lúa → bánh.
- `src/scene/vocab.js`: từ khoá → act mới (đan len, xúc tuyết/xẻng, người tuyết/lăn cầu, mật ong/rót mật, nhào/nhồi,
  gặt/liềm, bó lúa) đứng trước các luật cũ; đồ cầm theo act (`knitting`, `shovel`, `snowball`, `honey_pot`, `sickle`, `sheaf`).
- Test mới trong `test/bt-content.test.js`: act mới được phép, có trong cây, từ khoá ra đúng act; nếu `stage/` trong cùng
  checkout có `NEW_ACTS` thì so khớp danh sách.

## Số đo
- `npm test`: **69/69 xanh**.
- bt-sim 24 h (16 ngày game), mặc định / đông + tuyết / thu / hạ: 383–393 việc, 28 việc khác nhau, 0 lặp liền, đứng im
  thức 15.0 s, ngủ ≤ 60 s, 0.16–0.17 USD/ngày.
- 6 ngày game sim: đông gửi `life_shovel_snow` 65, `life_roll_snow` 4, `life_knit` 3; thu `life_reap` 1, `life_bundle_wheat` 1,
  `life_knead` 2; hạ `life_pour_honey` 1.

## Chưa làm / biết còn
- **Thân cũ (game v1, `NANA_STAGE=v1`) không biết 7 act này** → trả act lỗi (brain coi là act_failed, đổi mood nhẹ, cây làm
  tiếp). Chỉ dùng an toàn khi app body đã gộp stage-polish (phiên chính nói sẽ gộp).
- Các act tạm khác ngoài 4 cây trên (vd. `cook` gọt vỏ dùng `life_stir`) chưa đổi: stage chưa có động tác riêng cho chúng.

# STAGE-SEASON — nộp: mùa + đồ cho các việc mới của brain (chỉ `stage/`)

Nhánh `agent/stage-season` (từ `origin/agent/stage-life` 2b0fe53). Không sửa `app/`, `director/`, `brain/`.

Chạy (trong `stage/`): `npm test` (**65 test, đều đạt**; thêm `test/season.test.js` 8 test), `npm run build` (đạt),
`npm run dev` → `http://127.0.0.1:5201/home-lab.html` (mục "Mùa và đồ của dự án").
Ảnh kiểm CPU (bố cục, không đèn thật): `node scripts/snap-home.js season /tmp/season.png` → ảnh đi kèm
`docs/review/stage-season/season-cpu.png` (24 ô).

## API mới
- `stage.setSeason('spring' | 'summer' | 'autumn' | 'winter' | null, { instant?, crops? })`: chuyển mượt (~6 s tới 95 %,
  hết hẳn ~9 s; `instant: true` có ngay). `null` = màu gốc của nhà (như trước). Tên lạ → lỗi. `stage.season` → mùa hiện tại.
  - **Xuân**: lá xanh non, **hoa hồng/trắng trên tán** 3 cây quả và cây lớn, chưa có quả.
  - **Hạ**: xanh đậm, có quả, **bướm 14 con** (thường 6).
  - **Thu**: tán vàng/cam/đỏ, **lá rơi cả khi không gió** (màu thu), **lá nằm quanh gốc cây và trên sân** (260 lá), cỏ và
    đồi ngả vàng, bướm 3.
  - **Đông**: cây trơ cành (tán tắt, còn vài chùm lá khô nâu), quả hết, cỏ xám, đồi nhạt, bướm 0. Tuyết vẫn do
    `setWeather` (lớp nước ướt và lớp tuyết trên sân theo màu cỏ của mùa).
  - Cây xa quanh nhà và đồi sau nhà đổi theo (cây xa mùa đông còn thân).
  - Luống theo mùa (trừ khi `crops: false`): rau xuân 1 (mầm), hạ 3, thu 4 (có quả), đông 0; luống hoa 3 / 4 / 2 / 0;
    ruộng lúa 0 xanh / 0 / 1 chín / 4 gốc rạ (`SEASON_CROPS`).
- **Đồ mới** (`stage.setState(tên, giá trị)`), đặt trong `data/home.json`:

  | trạng thái | giá trị | ở đâu |
  |---|---|---|
  | `snowman` | 0 không có, 1 quả cầu to, 2 hai quả, 3 đủ đầu (mắt, mũi cà rốt, mũ, khăn đỏ, tay que) | sân, chéo phải trước chỗ `yard`/`spawn` (2.9, 6.6) |
  | `knit` | 0..1 (6 bước): len + kim đan, khăn đỏ sọc kem dài dần rủ qua mép bàn; 1 = khăn xong **treo trên móc cạnh cửa** (trong nhà) | bàn viết (desk) + móc cạnh cửa |
  | `honey` | 0 tổ đóng, 1 mở nắp, khung mật dựa bên tổ, 2 khung trên thùng gỗ + hũ đang rót nửa, 3 **2 hũ mật trên bàn bếp** | tổ ong (13, 0.6), bàn bếp |
  | `wheat` | 0 lúa xanh, 1 chín vàng, 2 gặt: gốc rạ + 3 bó đứng, 3 gốc rạ + **3 bó phơi trên dây phơi**, 4 gốc rạ | ruộng lúa nhỏ cạnh bù nhìn (-12.6, 13.2), dây phơi |
  | `flour` | 0 không, 1 bao bột, 2 bao mở + muỗng + ít bột | sàn cạnh bàn bếp |
  | `bread` | 1 bột trong bát, 2 ổ bột nặn trên khay, 3 bánh nướng trên thớt (bàn bếp), 4 **ổ bánh trên bàn ăn**, cắt 2 lát | bàn bếp, bàn ăn |

  Một trạng thái có thể hiện ở nhiều món (knit, honey, wheat, bread): `stage.home.parts[tên].sets` (mỗi món 1 bộ),
  `steps`, `value`, `unit` (knit 0..1). `parts.laundry.meshes` giữ như cũ.
- Chỗ mới: `wheatField` (đứng trước ruộng lúa) và `snowman`; **alias `wheat`, `wheatB` của brain giờ trỏ về ruộng lúa**
  (trước là góc bù nhìn). Góc máy gợi ý: `wheatField` WIDE / MED34 / INSERT, `snowman` WIDE / MED (+1 tự tính).
- `PROJECT_STEPS` + `applyProjectStep(stage, projectId, day, 'start'|'end')`: 5 dự án của brain (P1–P5) từng ngày →
  setCrop/setState (vd. `lua-banh` ngày 5 kết thúc: `bread 4`, `flour 0`; `khan-len` ngày 3: `knit 1`; `mat-ong` ngày 3:
  `honey 3`; `luong-hoa` ngày 5: luống hoa 4). `JOB_STATES.snowman` + `applyJobState` cho việc đắp người tuyết
  (bắt đầu 1, xong 3). Để phiên chính nối khi thẻ brain "<dự án> · Ngày n/N" bắt đầu / việc kết thúc.
- home-lab: chọn mùa (mượt / Ngay), 6 ô số cho đồ mới; ảnh ghép `?sheet=season`.

## Ảnh ghép `?sheet=season` (24 ô, 1600×1350 với `cell=400`)
```
cd stage && npm run dev        # cổng 5201; dừng đúng pid của vite khi xong
chrome --headless=new --use-angle=vulkan --virtual-time-budget=20000 --window-size=1600,1350 --screenshot=/tmp/stage-season.png "http://127.0.0.1:5201/home-lab.html?sheet=season"
#  hàng 1: nhà toàn cảnh xuân, hạ, thu, đông (tuyết); hàng 2: cây ăn quả + vườn 4 mùa;
#  hàng 3: luống hoa xuân (bướm), hạ, vườn rau thu (lá rụng), cây lớn đông; hàng 4: đắp người tuyết, người tuyết xong,
#  đan khăn ở bàn, khăn treo cạnh cửa; hàng 5: khung mật, rót hũ, hũ mật bàn bếp, ruộng lúa chín;
#  hàng 6: gặt xong + bó lúa, phơi bó lúa, bao bột + nhồi bột, ổ bánh trên bàn ăn
```

## Số đo
- Đổi mùa: chỉ tính lại khi đang chuyển (~0.5 ms/khung trên node); xong thì không tốn gì. Thêm 4 lưới hoa + 4 lưới cành
  (cây trong sân) + 1 lưới lá rụng 260 lá; bướm 14 con tạo sẵn (ẩn bớt theo mùa).
- `npm test`: 65/65 (~2.5 s). Build: đạt.

## Chưa làm / biết còn
- **Chưa xem trên GPU** (Duet không có trình duyệt): ảnh CPU chỉ kiểm bố cục và màu phẳng; độ đẹp của hoa trên tán, lá
  rụng, màu thu dưới ánh đèn live cần phiên chính chụp `?sheet=season` trên GPU.
- **App/body chưa gọi** `setSeason` và `applyProjectStep` (không sửa `app/`): brain chỉ gửi `state.season` khi có; gợi ý
  nối: mùa từ brain (`memory.meta.btGameDay`, 7 ngày game / mùa, ngày 0 = xuân) hoặc của app, gọi `setSeason` 1 lần khi đổi;
  khi thẻ activity của brain có "· Ngày n/N" thì `applyProjectStep(stage, id, n, 'start')`, việc xong thì `'end'`.
- Người tuyết vẫn đứng khi trời hết tuyết (app tự `setState('snowman', 0)` khi sang mùa khác). Món trên sân (người tuyết,
  ruộng lúa) là vật cản cố định cho đường đi, kể cả khi người tuyết đang ẩn (0).
- Đông: cành trơ là vài que gỗ trong tán (đơn giản); chưa có tuyết đọng trên cành. Cây trong chậu và cỏ quanh ao không đổi mùa.
- Nana chưa có động tác riêng: đan (dùng ngồi viết), xúc tuyết, lăn cầu tuyết, rót mật (dùng act có sẵn của brain).
- Ô `hiveFrame` / `hiveJar`: Nana đứng ở rìa trái khung (máy đặt phía bên kia tổ để thấy khung mật).

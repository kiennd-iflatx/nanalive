# Nộp: agent/acts-kitchen (bộ động tác bếp + việc nhà)

Nhánh `agent/acts-kitchen` = `origin/agent/stage-polish` + gộp `origin/agent/brain-acts`, rồi thêm việc này. Sửa `stage/` + `brain/`.

## Đã làm

### Stage: 14 động tác mới (act-map `NEW_ACTS`, 7 cũ + 14 mới = 21)

| act | clip | tay phải | tay trái | IK |
|---|---|---|---|---|
| `life_chop` thái rau trên thớt | `chop_board` | dao | rau | tay trái lên `board` (chỉ khi đứng ≤ 0,9 m) |
| `life_peel` gọt vỏ | `peel` | dao | rau | |
| `life_rinse` vo gạo / rửa rau ở chậu | `rinse` | | | tay phải vòng tròn ở `water` (≤ 0,9 m) |
| `life_wash_dishes` rửa bát | `wash_dishes` (+ chèn `stack_bowl` úp bát 7–12 s) | đĩa | | `water` (≤ 0,9 m) |
| `life_taste` nêm / nếm (thìa lên miệng) | `season_taste` | thìa | | mặt vui |
| `life_serve` múc ra bát | `serve` | muôi | bát | muôi vào `pot` (≤ 0,9 m) |
| `life_carry_tray` bê khay | `carry_tray` | khay (2 tay) | | |
| `life_wipe` lau bàn | `wipe` | giẻ | | |
| `life_water_dipper` tưới bằng gáo | `water_dipper` | gáo | xô | |
| `life_sweep_in` quét nhà (chổi nhỏ) | `sweep_small` | chổi nhỏ | | |
| `life_fold` gấp quần áo | `fold` | vải | | |
| `life_hang_laundry` phơi đồ (với lên dây) | `hang_laundry` | vải | | |
| `life_stoke` nhóm bếp (cho củi) | `stoke_fire` | củi | | ngồi xổm |
| `life_blow_fire` thổi lửa | `blow_fire` | | | quỳ, chúi tới |

- Đồ mới: `veg`, `plate`, `tray`, `dipper`, `small_broom`, `firewood`.
- `nana.syncReach`: reach của clip có `near` thì bỏ qua khi mục tiêu xa hơn `near` mét (đứng xa thớt thì không vươn tay 4 m tới thớt, chỉ giữ dáng của clip).
- Act có `hand: 'Left'` (rau, bát, xô): tay trái cầm đồ của act, tay phải cầm đồ của clip.
- Ảnh ghép `character-lab ?sheet=clips3` (16 ô). Bản CPU: `docs/review/acts-kitchen/clips3-cpu.png`.

### Brain

- `config.json` acts +14; `vocab.js`: `ACT_NEAREST` (thái, gọt, vo gạo/rửa rau, rửa bát/úp bát, nếm/nêm, múc, bê/bưng/khay, lau, gáo, quét nhà/chổi nhỏ, gấp đồ, phơi, nhóm bếp/củi, thổi lửa; đặt trước các từ chung để "quét sân" vẫn ra `life_sweep`, "khuấy" vẫn `life_stir`), `ACT_PROPS` 12 act mới. `prop('spoon')`: khi nếm là thìa thật, khi khuấy vẫn là muôi như cũ.
- Thay act tạm trong cây (theo nhịp `docs/NANA-SCRIPT.md`):

| cây | nhịp | trước → sau |
|---|---|---|
| cook | Rửa rau trong chậu | home_water → life_rinse |
| cook | Gọt vỏ | life_stir → life_peel |
| cook | Thái miếng trên thớt | life_cook → life_chop |
| cook | Nhóm lửa bếp | home_pick → life_stoke |
| cook | **Thổi lửa cho bén** (nhịp mới, 4 s, ngay sau nhóm lửa) | — → life_blow_fire |
| cook | Lau bàn (chờ nồi) | life_sweep → life_wipe |
| cook | Nếm bằng muỗng, gật gù | home_tea → life_taste |
| cook | Múc ra bát | life_stir → life_serve |
| bake | Chấm ngón tay nếm thử | home_tea → life_taste |
| bake | Rửa bát (chờ bánh) | home_water → life_wash_dishes |
| bake | Lau bàn | life_sweep → life_wipe |
| bake | Mang đĩa bánh ra hiên | home_look → life_carry_tray |
| tea | Thêm củi, đặt ấm lên bếp (đổi chữ) | home_pick → life_stoke |
| tea | Rửa chén, úp lên giá | home_water → life_wash_dishes |
| laundry | Thu thêm mấy chiếc khăn / Phơi lên dây / Phơi chiếc khăn | home_stretch → life_hang_laundry |
| laundry | Gấp đồ vào giỏ | home_pick → life_fold |
| laundry | Vò đồ trong chậu | life_stir → life_rinse |
| sweep | Quét hiên bằng chổi nhỏ (đổi chữ) | life_sweep → life_sweep_in |
| water | Múc gáo tưới luống bắp cải (đổi chữ) | home_water → life_water_dipper |
| wake | Gấp chăn | home_pick → life_fold |
| idle-house | Quét nhà bằng chổi nhỏ (đổi chữ, thêm ngoài danh sách vì đây là chỗ quét trong nhà duy nhất) | life_sweep → life_sweep_in |

- Sửa lỗi lộ ra khi nhịp dài thêm vài giây: việc được chọn trước (lúc việc cũ đang kết) có thể bắt đầu khi giờ của nó đã hết (bt.test: "Quét sân started at game 17.03, hours 7–17"). `layer.takeDecision` giờ bỏ quyết định cũ đó và hỏi lại.
- Test `bt-script` "job không vắt qua buổi": việc ngắn hơn 1 phút lấy giờ bắt đầu thay cho (kết − 60 s), trước đó tính ra giờ trước lúc bắt đầu.

## Số liệu

- Stage `npm test`: **73/73** (thêm `test/kitchen.test.js` 3 test: 14 act đúng clip + đồ 2 tay, clip có chuyển động, tay chỉ lên thớt khi đứng gần). `npm run build` ok.
- Brain `npm test`: **70/70** (thêm 1 test trong `bt-content.test.js`: act được phép, 22 nhịp đúng act mới, từ → act, act ≤ 15 s, mọi `NEW_ACTS` của stage nằm trong config).
- `bt-sim 24` (mặc định / `--season winter --snow` / `--season summer` / `--rain-after-wash`): việc 384 / 392 / 382 / 382; việc khác nhau 28 / 30 / 28 / 28; lặp liên tiếp 0; dừng lâu nhất thức 15,0 s, ngủ ≤ 60 s; USD/ngày 0,16 / 0,17 / 0,16 / 0,16; tree check ok.
- Số lần gửi act mới trong 24 h (mặc định): chop 32, peel 32, rinse 35, wash_dishes 78, taste 43, serve 32, carry_tray 11, wipe 102, water_dipper 51, sweep_in 53, fold 20, hang_laundry 25, stoke 88, blow_fire 32.

## Chưa làm / biết rồi

- **Chưa xem trên GPU / video thật**, chỉ ảnh CPU. Cần chủ nhân hoặc phiên chính xem `?sheet=clips3` và vài nhịp bếp trên stream.
- Thân v1 (game cũ) chưa biết 14 act mới; ở đó dùng tên cũ.
- `bedtime` không đổi: không nhịp nào hợp act mới (rửa mặt, chải tóc, tắt đèn).
- Dao nhỏ (dùng chung với clip cũ, không đổi cỡ); vải khi phơi gần như khuất trên đầu ở góc ảnh ghép.
- `cook` "Bưng bát ra bàn, ngồi ăn" vẫn `sit_chair` (đi tới bàn rồi ngồi; chưa có bê bát khi đi).
- IK tới `board` / `water` / `pot` chỉ chạy khi đứng ≤ 0,9 m; nếu spot của cây đứng xa hơn thì chỉ thấy dáng clip. Chưa đo khoảng cách spot bếp thật trên GPU.
- `life_rinse` ở giếng (vò đồ): giếng không có hook `water` gần thì chỉ dáng clip.

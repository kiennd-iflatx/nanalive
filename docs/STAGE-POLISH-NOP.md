# STAGE-POLISH — nộp: động tác riêng cho việc mới, người tuyết tan, tuyết trên cành (chỉ `stage/`)

Nhánh `agent/stage-polish` (từ `origin/agent/stage-season` 31bc874). Không sửa `app/`, `director/`, `brain/`.

Chạy (trong `stage/`): `npm test` (**70 test, đều đạt**; thêm `test/polish.test.js` 5 test), `npm run build` (đạt).
Ảnh kiểm CPU: `node scripts/snap.js clips2 /tmp/clips2.png` → `docs/review/stage-polish/clips2-cpu.png`;
mùa đông (cành tuyết, người tuyết đang tan) → `docs/review/stage-polish/winter-cpu.png`.

## Act mới cho brain (tên giữ nguyên cũ, thêm tên mới)
| act mới | động tác (clip) | cầm | thay cho act tạm |
|---|---|---|---|
| `life_knit` | ngồi đan len, hai kim (`knit`), thỉnh thoảng giơ khăn lên ngắm (`knit_check`) | `knitting` | `life_write` (P4 khăn len) |
| `life_shovel_snow` | xúc tuyết: đẩy xẻng sát đất, nhấc, xoay người hất sang phải; tay trái nắm cán (`shovel_snow`) | `shovel` | `life_sweep` |
| `life_roll_snow` | cúi lăn cầu tuyết, hai tay đẩy tới rồi lùi (`roll_snow`) | `snowball` | `home_pick` |
| `life_pour_honey` | nghiêng hũ mật tay phải, tay trái đỡ hũ hứng, rót chậm (`pour_honey`) | `honey_pot` | `home_tea` |
| `life_knead` | nhào bột: đẩy bằng gót tay, gấp lại, xoay (`knead_dough`; biến thể `knead` cũ) | (bột trên thớt: `bread 1`) | `life_cook` |
| `life_reap` | ngồi thấp, tay trái nắm bó lúa, tay phải đưa liềm từ ngoài vào (`reap`) | `sickle` | `home_pick` |
| `life_bundle_wheat` | ôm bó lúa trước ngực, hai tay quấn lạt, vỗ nhẹ (`bundle_wheat`) | `sheaf` | `home_pick` |

Danh sách cho brain: `NEW_ACTS` trong `src/act-map.js`. Đều bắt đầu bằng `life_` nên qua được bộ lọc act của brain
(tiền tố). Brain cần đổi act trong cây `snow.json`, `project-*.json` (việc của phiên chính / một việc brain sau).

## Đã làm thêm
1. **Người tuyết tan dần**: khi trời không còn tuyết rơi (`weather.snow < 0.05`), người tuyết thấp và gầy dần theo **giờ
   game** (đồng hồ của stage, `setTimeOfDay`), hết hẳn sau **3 giờ game** (~11 phút thật) rồi tự về `snowman 0`. Tuyết
   rơi lại thì ngừng tan. `stage.states.snowmanMelt` (0..1), đặt tay được bằng `setState('snowmanMelt', x)`;
   `setState('snowman', n)` đắp lại từ đầu (tan = 0).
2. **Tuyết đọng trên cành** mùa đông: dải trắng trên mỗi cành trơ + cục tuyết ở đầu cành, hiện khi mùa đông và sân đã
   trắng (`cover > 0.3`), cùng vật liệu sáng như lớp tuyết.
3. **Vật cản chỉ khi hiện**: đường đi (nav) có vật cản bật/tắt (`nav.setObstacle(id, on)`, `nav.obstacleOn(id)`):
   người tuyết cản khi `snowman > 0`; ruộng lúa cản khi còn cây/bó đứng (`wheat 0..2`), gốc rạ (`3, 4`) thì đi qua được.
4. Sửa nhỏ: chó về hiên (`dogHome`, cho ảnh ghép) nằm yên đủ 1 phút, không bỏ đi ngay (test cũ hỏng vì chuỗi ngẫu nhiên
   đổi khi người tuyết không còn là vật cản cố định).
5. `?sheet=clips2` (character-lab, 12 ô): đan len, giơ khăn ngắm, xúc tuyết (đẩy / hất), lăn cầu tuyết (2 lúc), rót mật,
   nhào bột (đẩy / gấp), gặt (nắm lúa / đưa liềm), bó lúa. GPU:
   `chrome --headless=new --use-angle=vulkan --virtual-time-budget=20000 --window-size=1440,1080 --screenshot=/tmp/clips2.png "http://127.0.0.1:5201/character-lab.html?sheet=clips2"`

## Số đo
- `npm test`: 70/70 (~2.6 s). Build: đạt.
- Mỗi động tác mới: vòng lặp 1.6–3.6 s, ≥ 3 tư thế khác nhau; xúc tuyết dùng IK tay trái lên cán xẻng (như chổi).

## Chưa làm / biết còn
- **Chưa xem trên GPU** (ảnh CPU chỉ kiểm tư thế thô, không đèn). Cần phiên chính chụp `?sheet=clips2` xem tay/đồ cầm có
  đúng chỗ không (cầu tuyết và bó lúa cầm tay phải, đã dịch vào giữa người; liềm hơi nhỏ).
- Các động tác là tư thế tự làm (không có trong thư viện UAL); nhào bột không có đồ trên tay (bột nằm trên thớt).
- Brain chưa dùng tên act mới (không sửa `brain/`).
- Người tuyết tan theo giờ của stage: nếu app không chạy giờ game (`setTimeOfDay`) thì không tan.

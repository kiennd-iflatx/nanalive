# Nana làm ra đồ vật: một khung chung cho mọi thể loại (yêu cầu cho dev)

Giao trên nhánh **`agent/nana-craft`**, kèm file nộp `CRAFT-NOP.md`. Đây là **một gói trọn**. Làm hết các mục rồi mới nộp.
Bạn đã làm `NANA-ASSETS.md`, `NANA-LIVE-DEV.md`, `nana-brain/SCENES-DEV.md`, nên dùng lại đúng những thứ đó, đừng làm hệ mới.

## 1. Mục tiêu (chủ đã chốt)

Live của Nana nên giống những video "cozy / làm đồ" đang hot: đẹp, dễ hiểu, tắt tiếng vẫn theo được. Nhưng **không chỉ nấu ăn**:
nấu ăn, làm vườn, đóng đồ gỗ / xây nhỏ, may vá… và sau này còn nhiều thể loại nữa. Vì vậy cần **một khung chung**:
mọi thể loại đều là **"Dự án làm ra một thứ"**. **Thêm thể loại mới chỉ là thêm dữ liệu, không viết code mới.**
**Thành phẩm để lại trong nhà Nana** (chủ chốt), nếu hợp lý (mục 6).

Đợt này làm 4 thể loại để chứng minh khung chạy: **nấu ăn, làm vườn, đóng đồ gỗ, may vá**. Thể loại thứ 4 (may vá) phải thêm **chỉ bằng dữ liệu**, sau khi 3 thể loại kia chạy. Đó là phép thử của khung.

## 2. Dạng chung (hợp đồng dữ liệu, giữ đúng tên trường)

File mới `shared/game-data/crafts.json` (nối vào game-data như các file khác: xem `shared/game-data.ts`):

```json
{ "crafts": {
  "verbs": {            // động từ trong công thức  → động tác game + đồ cầm (nếu có)
    "mix":    { "act": "life_stir",  "tool": "whisk" },
    "cut":    { "act": "craft_cut",  "tool": "knife" },
    "hammer": { "act": "craft_hammer", "tool": "hammer" },
    "saw":    { "act": "craft_saw",  "tool": "saw" },
    "sew":    { "act": "craft_sew",  "tool": "needle" },
    "pour":   { "act": "craft_pour", "tool": "jug" },
    "dig":    { "act": "craft_dig",  "tool": "shovel" },
    "plant":  { "act": "home_pick" },
    "water":  { "act": "life_water", "tool": "watering_can" },
    "carry":  { "act": "carry", "tool": null }
  },
  "tools": { "whisk": { "name": "Phới lồng" }, "...": {} },
  "genres": {           // thể loại: kiểu bảng trên video + chỗ làm mặc định
    "cook":   { "name": "Nấu ăn",   "board": "recipe",    "spot": "kitchen" },
    "garden": { "name": "Làm vườn", "board": "garden",    "spot": "bedPumpkin" },
    "wood":   { "name": "Đồ gỗ",    "board": "blueprint", "spot": "porch" },
    "sew":    { "name": "May vá",   "board": "pattern",   "spot": "bench" }
  },
  "products": {         // thành phẩm: các giai đoạn hình + cách để lại trong nhà
    "sponge_cake": { "genre": "cook",  "name": "Bánh bông lan", "stages": ["bowl_batter", "cake_raw", "cake_baked"], "keep": { "kind": "food", "place": "table", "hours": 6 } },
    "birdhouse":   { "genre": "wood",  "name": "Nhà chim",      "stages": ["bh_base", "bh_walls", "bh_roof"],          "keep": { "kind": "deco", "place": "yard" } },
    "scarf":       { "genre": "sew",   "name": "Khăn len",      "stages": ["fabric", "scarf_cut", "scarf_done"],       "keep": { "kind": "deco", "place": "indoor_wall" } },
    "flower_pot":  { "genre": "garden","name": "Chậu hoa",      "stages": ["pot_soil", "pot_sprout", "pot_flower"],    "keep": { "kind": "deco", "place": "porch" } }
  },
  "keepMax": { "food": 2, "deco": 12 }
} }
```
Phần ghi chú trong khung trên chỉ để giải thích, file thật là JSON hợp lệ. Tên act/tool mới bạn được tự đặt, nhưng phải ghi lại đầy đủ trong NOP.
Số (giờ, giới hạn) **chỉ nằm trong file này**, code đọc lúc dùng, không chép ra hằng số trong module.

## 3. Phần game (client + shared). Bạn làm

1. **Động tác chung mới** (theo mẫu `life-acts.js`, thêm nút trong character-lab): `craft_cut`, `craft_hammer`, `craft_saw`, `craft_sew`, `craft_pour`, `craft_dig`, `craft_knead` (nhào bột), `craft_measure` (đo), `craft_taste` (nếm), `craft_show` (giơ thành phẩm lên khoe). Mỗi động tác lặp mượt, chạy được trên Nana và người thường.
2. **Đồ cầm mới** (theo cách đồ cầm ở `NANA-LIVE-DEV.md` mục 2 bạn đã làm): `whisk, knife, hammer, saw, needle, jug, shovel, rolling_pin, bowl, basket`. Đồ đi theo động tác qua bảng `verbs`.
3. **Thành phẩm nhiều giai đoạn**: mỗi `stages[i]` là một hàm dựng mô hình theo kiểu `furniture-kit.js` (khối, `paint.js`, toon, gộp ít lệnh vẽ). Đợt này làm đủ 12 hình cho 4 sản phẩm trên, và thêm **bàn bếp/bếp lò** nếu bếp chưa có chỗ đặt (`bowl`/`oven` đang nằm trong sổ ước của bộ não).
4. **Đồ ở chỗ làm**: hàm `placeStage(home, productId, stageIndex, spot)` đặt hoặc đổi hình thành phẩm tại chỗ làm, đặt ở **chỗ trống cạnh spot**, không chắn đường, không chồng lên đồ khác. Chuyển giai đoạn có hiệu ứng nhỏ (puff), dùng helper có sẵn `fxPuffs`.
5. **Lớp chữ trên video** (trang máy quay `client/src/game/live-view/`, chỉ trang live, người chơi thường không tải):
   - **Bảng dự án** ở mép trái, không che giữa hình: tên + "cho <tên người nhờ>", vật liệu kèm định lượng, các bước đánh số; **bước đang làm sáng lên**, bước xong có ✓, thanh tiến độ. 4 kiểu theo `genres.board`: `recipe` (thẻ giấy công thức), `garden` (sổ vườn), `blueprint` (giấy bản vẽ xanh), `pattern` (giấy rập may). Cùng một dữ liệu, chỉ khác giao diện. Phong cách UI kem-gỗ của game (`ui-packs/v1`), chữ to dễ đọc ở 1080p.
   - **Phụ đề** lời Nana ở mép dưới: 1–2 dòng, chữ to, hiện theo câu `said`, tắt sau vài giây.
   - **Thẻ nhảy thời gian**: "30 phút sau…" khi bộ não nén thời gian (nhịp `wait`).
   - **Màn khoe cuối**: tên thành phẩm + "Xong rồi!" vài giây, kèm hiệu ứng nhỏ.
   - Hai thứ tiếng: mọi chữ mới có khoá vi + en (`shared/i18n/`), không viết chữ Việt trần trong code.
6. **Trang thử `client/craft-lab.html`**: chọn sản phẩm → bấm qua từng giai đoạn; chọn động tác + đồ cầm; xem bảng 4 kiểu với dữ liệu giả, bước chạy tới, phụ đề, thẻ nhảy thời gian, màn khoe. Đây là chỗ chủ và bạn kiểm bằng mắt.

## 4. Hợp đồng lệnh với server (bên chủ làm server, bạn làm 2 đầu)

Bộ não gửi qua kênh `/resident` như các lệnh khác, mỗi lệnh trả `done {ok, err}`:
```
{ op:'board', show:true, genre, title, forName?, materials:[{name, qty?}], steps:[{text}], current, done:false }
{ op:'board', show:false }                                   // tắt bảng
{ op:'stage', product, stage, spot }                         // đặt / đổi giai đoạn thành phẩm ở chỗ làm
{ op:'keep',  product, place }                               // xong: để lại trong nhà (server lưu)
{ op:'skip',  text, sec }                                    // thẻ "30 phút sau…"
```
Trang máy quay nhận các trường này trong `show` (MSG.RESIDENT t:'show', gộp từng phần như hiện nay). Phụ đề lấy từ `said` có sẵn.
Bạn làm phía client: nhận `show.board / show.stage / show.skip` và vẽ ra. Làm thêm một **bộ giả** trong craft-lab phát đúng các trường đó để thử.
Server lưu đồ và cho khách cùng thấy là việc bên chủ (mục 7). Bạn không cần server để test.

## 5. Phần bộ não (`nana-brain/`). Bạn làm

1. **Chuẩn hoá hiểu biết**: kết quả tra web của mọi thể loại về **một dạng**: `{ genre, product, title, materials:[{name, qty}], tools:[], steps:[{verb, text, sec, tip?}] }`. Lưu `knowledge/<genre>/<slug>.json` (đã có kho từ SCENES). `verb` phải nằm trong `crafts.verbs`. Không khớp thì lấy verb gần nhất và ghi `wish`.
2. **Kế hoạch**: mỗi bước thành một nhịp: `act`/tool từ `verbs`, gửi `stage` khi tới mốc giai đoạn, `board current` tăng dần, nhịp chờ thành `skip`. Cuối việc: `craft_show` + `keep`.
3. **Thể loại mới bằng dữ liệu**: may vá phải chạy **chỉ nhờ** `crafts.json` + kho hiểu biết, không thêm code riêng cho may.
4. **Để lại trong nhà**: chọn chỗ theo `keep.place`. Đầy (`keepMax`) thì Nana "cất bớt" (cũ nhất) hoặc "tặng" (một câu nói). Đồ ăn hết `hours` thì "ăn hết / mời khách". Ghi vào trí nhớ ("hôm qua Nana đóng nhà chim cho Bin").
5. Test (`node --test`, không mạng, không khoá): đủ 4 thể loại, chạy từ đầu tới `keep`, đúng thứ tự lệnh `board/stage/act/skip/keep`; may vá không có nhánh code riêng; đầy chỗ thì cất hoặc tặng; nhờ món lạ thì `wish`.

## 6. "Để lại trong nhà": luật hợp lý (đã chốt với chủ)

- Đồ dùng, trang trí: ở lại (sân, hiên, tường trong nhà).
- Đồ ăn: để trên bàn `hours` giờ rồi hết.
- Có giới hạn `keepMax`. Không chắn đường, không chồng đồ, không che cửa.

## 7. Bên chủ làm (để bạn biết, **đừng làm**)

Server: nhận và kiểm các lệnh mục 4, chuyển cho trang máy quay; **lưu đồ để lại** trong nhà Nana (database), cho khách cùng thấy; cho phép act mới; kiểm dữ liệu `crafts.json` lúc khởi động. Gộp và chạy thử ở server test, chạy với Claude API thật.

## 8. Nộp `CRAFT-NOP.md`

Danh sách id mới (act, tool, stage, kiểu bảng); ảnh chụp craft-lab (ghép ≤ 1600 px: 12 giai đoạn, 4 kiểu bảng, phụ đề, thẻ nhảy thời gian, màn khoe); số lệnh vẽ của mỗi thành phẩm; test đã chạy (dán kết quả); file nào sửa ngoài phạm vi và lý do; những gì cần bên chủ làm thêm.
Tự kiểm bằng lab và test thuần trên máy bạn. Phần cần server, database hay GPU, bên chủ kiểm khi gộp.

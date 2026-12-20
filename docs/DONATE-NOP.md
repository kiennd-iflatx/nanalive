# DONATE: ủng hộ làm Nana biểu diễn — NOP

Nhánh `agent/donate`, từ `dev` dc77aba, đã gộp `agent/lively-1` (cần chung op `wear`; nếu lively-1 vào dev trước thì
gộp lại không xung đột). Chỉ brain + dữ liệu + test node. Không đụng app/stage/director/stream/music/persona.
Theo việc giao trên PR #1 (comment 7885608258).

## Kết quả

- `TZ=Asia/Ho_Chi_Minh NANA_TEST_PORT=0 npm run brain:test`: **219/219 đạt** (dev: 205, lively-1: 211, +8 test donate).
- `node brain/test/donate.test.js`: 8/8 đạt.
- Mô phỏng `TZ=Asia/Ho_Chi_Minh node brain/scripts/donate-sim.js` (6 lượt ủng hộ lúc 15:01): 5 màn diễn, 1 lần gộp,
  1 lần bị vả; records donations 6, top fan Kha 600.000.
- Tiền AI: **không thêm lần gọi mô hình nào**. Toàn bộ là code + dữ liệu (`bt-donate.json`).

## Sự kiện vào

`{t:'event', kind:'donate', from, amount, currency, text, src, lang?}`
- `src`: `dev` | `qr-vn` | `kofi` | `youtube` (lạ → `dev`).
- `amount`: số, hoặc chuỗi ≤ 20 ký tự ("20.000đ", "250k", "1tr", "$3", "€2,50").
- `currency`: 3 chữ cái. Thiếu thì đoán từ chuỗi; không đoán được thì là VND.

Quy đổi ra VND bằng bảng `rates` trong `brain/bt-donate.json` (VND, USD, EUR, GBP, JPY, KRW, CNY, TWD, THB, SGD, AUD, CAD,
PHP, IDR). Nana nói số tiền theo tiền của người ủng hộ ("50.000 đồng", "$3", "¥2,000", "€2.50"). Số lớn hơn
`maxVnd` (50 triệu) bị chặn ở mức đó. Tiền lạ không có trong bảng thì bỏ qua (stats.refused).

## Mức

| Mức | Từ (VND) | Nana làm |
|---|---|---|
| tiny | < 10.000 | cảm ơn ngắn + tim, gộp chung với small |
| small | 10.000 | cảm ơn, vẫy tay, fx hearts, tên vào nhật ký |
| medium | 50.000 | + điệu nhảy 10–15 s, cảnh toàn thân (WIDE), confetti/sparkles |
| large | 200.000 | + người ủng hộ chọn bằng tag; không tag thì Nana tự chọn |
| huge | 500.000 | đổi đồ, nhảy cùng chó mèo, pháo hoa, "Top fan" |

Tag (chỉ đọc trong lời nhắn, mức large trở lên): `#hat` / `#mu` [rơm, len, noel, bỏ],
`#scarf` / `#khan` [đỏ, vàng, xanh, xanh lá, trắng, hồng, nâu], `#outfit` / `#do`, `#dance` / `#nhay` [happy, robot,
twirl, hop, wave, party], `#cook` / `#nau` <món>. Món nấu qua lọc an toàn + `topicIsFit`, tối đa 4 chữ, không link/số/@.
Món được chọn → `planJob` cook-lunch (trước 13 h) hoặc cook-dinner.

**Trò vả** (≈ 1/8, `gagChance` 0.125; không bao giờ ở mức huge/tiny): Nana mải làm ~3 s, mèo + chó vả (`pet_slap`), Nana
giật mình kêu "Á!", cảm ơn gấp đôi, nhảy thêm một điệu xin lỗi.

**Ngôn ngữ**: dòng to là tiếng Anh, dòng nhỏ là tiếng của người ủng hộ: `ev.lang`, không có thì đoán từ lời nhắn (bỏ tag),
không đoán được thì theo tiền (VND → vi, còn lại → en). Câu có sẵn vi + en trong `bt-donate.json`.

**Hàng đợi**: small/tiny đến gần nhau (trong `mergeSec` 6 s, tối đa 5 tên) gộp thành một câu đủ tên; medium trở lên mỗi
người một màn riêng. Trả lời chat đi trước: màn diễn chờ khi Nana đang trả lời/còn câu hỏi/còn câu chờ nói, tối đa
`chatFirstMaxSec` 20 s. Màn chạy như một side tree (`L.side.request`), việc đang làm tạm dừng rồi làm tiếp. Đang ngủ: thì
thầm cảm ơn ngay, màn diễn chờ tới khi Nana thức. Đang khủng hoảng (crisis): chờ.

**Records + nhật ký**: `donations` (đếm, mốc 10/25/50/100/250/500) và `topFan` (kiểu mới `total`, cộng dồn theo người, lưu
xuống đĩa như các record khác). "Top fan" chỉ nói khi người đó vừa lên đầu bảng VÀ màn là large/huge. Nhật ký ghi tên người
ủng hộ trong ngày, tối đa 5 tên (`facts.donors` / `facts.donorsMany` trong `bt-diary.json`).

## Op gửi xuống trang (app/stage cần làm)

| Op | Trường | Ghi chú |
|---|---|---|
| `fx` | `{kind, sec}` | kind: `hearts` \| `confetti` \| `sparkles` \| `fireworks`; sec 1–10 (mặc định 3) |
| `dance` | `{id, sec, with?}` | id: `happy` `robot` `twirl` `hop` `wave` `party` (chữ a-z0-9_-); sec 3–15 (mặc định 12); `with`: `['dog','cat']` cho mức huge |
| `wear` | `{hat, scarf, coat}` | cùng op của lively-1 (hat: straw/wool/holiday/none) |
| `pet_slap` | `{target:'nana', by:['cat','dog']}` | chó mèo chạy tới vả nhẹ, Nana phát act `life_shock` sau 1,5 s |
| (nấu) | không có op mới | đi qua đường việc có sẵn: `planJob('cook-lunch'/'cook-dinner')` |

Cả ba op mới nằm trong `OPTIONAL_OPS`: trang cũ không biết thì bỏ qua, không lỗi. Ngoài ra màn diễn dùng op có sẵn:
`act`, `face`, `card` (cam MED/WIDE), `say`.

## Trang test :7790 (chỉ dev)

`brain/src/server.js`: thêm khung "Giả ủng hộ" (tên, số tiền, tiền tệ, lời nhắn) và `POST /donate` (JSON). Số tiền phải là
số > 0 và ≤ 1e9, sự kiện đi qua `parseTabMessage` như mọi sự kiện thật, `src` luôn là `dev`. Tắt bằng
`brain/config.json` → `"donate": { "fakeInput": false }` (khi đó trả 404). Khi lên YouTube thật nên đặt false.

## An toàn

- Tên người ủng hộ qua lọc an toàn; tên bẩn, có số dài hoặc link → "bạn". Feed trên trang che tên/lời bẩn
  (`[tên ẩn]`, `[lời thô ẩn]`).
- Lời nhắn tự do của người ủng hộ **không bao giờ được đọc lên**. Chỉ tag được đọc, và tag chỉ chọn trong danh sách có sẵn
  (riêng món nấu: qua lọc + topicIsFit). Lời nhắn có chữ bẩn thì bỏ hết tag.
- Số tiền bị chặn (`maxVnd`), chuỗi số tiền tối đa 20 ký tự.

## Kết quả mô phỏng (rút gọn)

```
 6.0  say  "Thank you Bin and Lan, you're all so sweet!"  small[vi] "Cảm ơn Bin và Lan nha, cả nhà dễ thương ghê!"
 9.0  fx {hearts 4}
13.0  pet_slap {nana, [cat, dog]} → 14.5 life_shock → 16.5 "Ah! The cat and the dog slapped me! Thank you Tom, I forgot!!"
20.5  "Tom sent $3! …" fx confetti, dance hop 14 s → 37.5 "An extra dance to say sorry!" dance hop 10 s
47.8  Mai 250k: sparkles, wear {wool, blue, none} "the blue scarf for Mai", dance robot 12 s, "Mai is now my number one fan!"
71.0  Yuki ¥2,000: "Okay, bánh flan for Yuki, cooking it next!" → cook-dinner đã xếp lịch
83.0  Kha 600k: fireworks 6 s, wear {holiday, red}, dance party 15 s with [dog, cat], confetti, top fan
105.0 về lại việc đang làm (tỉa hoa hướng dương)
stats {got 6, shows 5, merged 1, gags 1, refused 0}
```

## Test mới (`brain/test/donate.test.js`, 8 test)

1. Quy đổi + mức (đ/k/tr, $, €, JPY, số lớn bị chặn, tiền lạ bị từ chối).
2. Tag (#hat/#scarf/#dance/#cook, chữ Việt không dấu, món bẩn/link bị bỏ).
3. Trò vả: tỉ lệ ≈ 1/8 trên 800 lượt, không bao giờ ở huge/tiny.
4. Hàng đợi: small gần nhau gộp một câu đủ tên; medium có màn riêng; trả lời chat đi trước màn diễn.
5. Records + nhật ký (đếm, top fan lưu, tên trong nhật ký ≤ 5).
6. An toàn + đang ngủ (tên bẩn/số điện thoại/link → "bạn", lời nhắn có chữ bẩn thì không đọc tag nào, ngủ thì thì thầm, thức dậy mới diễn).
7. Op xuống trang (`makeCmd` kẹp giá trị fx/dance/pet_slap).
8. `POST /donate` trên trang test (hợp lệ 200, số tiền sai 400, `fakeInput:false` → 404).

## Chưa làm / vấn đề biết

- **Phía trang chưa làm**: app/stage chưa vẽ `fx`, `dance`, `pet_slap` (op tuỳ chọn nên trang hiện tại bỏ qua; Nana vẫn nói
  và làm act cũ). Clip điệu nhảy do trang lo; brain chỉ gửi id + thời lượng.
- **Dòng nhỏ tiếng Nhật/Hàn/… trống trong mô phỏng**: câu chỉ có sẵn vi/en; tiếng khác lấy qua bộ dịch có sẵn
  (`trans.get`), lần đầu chưa có bản dịch thì dòng nhỏ để trống (như mọi câu khác cho khán giả nói tiếng lạ).
- **Đường cũ**: khi `live.donate` tắt (hoặc live tắt), sự kiện donate vẫn đi đường cũ trong decide (gọi mô hình reply, không
  đọc số tiền). Test cũ `decide-exam` 10-13 vẫn đạt vì chạy ở chế độ đó. Trên kênh thật (live bật) thì đi đường mới.
- Bảng tỉ giá cố định trong `bt-donate.json`, chưa tự cập nhật.
- Chưa nối nguồn thật (QR VN, Ko-fi, YouTube Super Chat): chỉ có `src` và trang test.
- Test phụ thuộc múi giờ như các test khác: chạy với `TZ=Asia/Ho_Chi_Minh`.
- Nhánh chứa commit gộp `agent/lively-1`.

## Câu đề xuất cho persona (không sửa `brain/persona/**`)

Nếu muốn Nana tự nhắc tới việc ủng hộ trong lúc nói chuyện thường:
- "Ai ủng hộ là Nana nhảy liền đó nha, có tag #dance là chọn điệu luôn!"
- "Cún với mèo nhà Nana hay vả Nana lắm, mải làm là bị vả liền á."

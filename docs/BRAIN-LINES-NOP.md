# BRAIN-LINES — nộp: Nana không nói lặp

Nhánh `agent/brain-lines` (từ `dev` 8fe6a07). Chỉ sửa `brain/` (và một dòng `docs/NANA-SCRIPT.md` §1, file này).

## Đã làm
- **Kho câu `brain/bt-lines.json`**: 110 khoá, 839 câu (33 câu có thẻ). Có tất cả 75 câu `Say` trong cây (đổi từ `text` sang `key`:
  `cook.open`, `hens.mid`, `hens.egg`, `sweep.wind`…) và các bảng dùng chung (chào, cảm ơn, thời tiết, trả lời nhanh, hứa
  việc, từ chối vui…). Mỗi khoá **≥ 8 câu ở bất kỳ mùa / thời tiết / giờ nào**. Riêng câu một ngày dự án (21 khoá):
  **4 câu**, vì mỗi bước chỉ tới một lần mỗi vụ, và hai vụ cách nhau ≥ 3 ngày game (4,5 giờ thật).
- **Thẻ** ở đầu câu: `[xuân hạ thu đông]`, `[nắng mưa tuyết]`, `[sáng trưa chiều tối khuya]` (giờ game), `|` = hoặc.
  Ví dụ: `"[đông] Lạnh ghê, uống trà nóng cho ấm."`, `"[trưa] Trưa rồi, nấu ăn thôi."`. Câu theo mùa buổi sáng
  (`bt-seasons.json`): ≥ 8 mỗi mùa (trước là 2), câu đổi mùa 3 mỗi mùa (trước là 1).
- **Chống lặp** (`src/bt/lines.js` + `layer.pickLine` / `layer.say`):
  - Không nói lại **cùng chữ** (bỏ qua hoa thường, dấu câu, emoji) trong **2 giờ thật** (`bt.repeatMin` 120).
  - Hai câu liền không cùng **2 chữ đầu**.
  - Hết câu mới: câu tự nói thì **im lặng**. Câu đáp người xem thì lấy câu nói **lâu nhất** rồi. Nếu câu đó vẫn trùng
    trong 2 giờ (ví dụ AI viết lại đúng câu cũ), Nana **gật về máy** thay lời.
  - Câu cố định vẫn được lặp: câu khủng hoảng, câu nhắc giữ thông tin riêng, câu "là AI".
  - Bộ nhớ lưu trong `data/memory/meta.json` (`saidLines`, `lastOpening`), nên **nhớ qua khởi động lại**.
  - Câu do AI viết (mở việc, đóng việc, trả lời) cũng được ghi nhớ và chặn lặp như vậy.
- Trả lời nhanh (`replies.js`: cảm ơn, tạm biệt, ngủ ngon, khen, gọi, thời tiết…) lấy từ kho câu qua `ctx.choose`.
  Chào gộp lấy `greetGroup` (câu nào cũng có "chào" và tên).
- Không thêm lời gọi AI nào.

## Số đo
`npm --prefix brain run bt:sim` (24 h, hạt giống 7; dòng mới `lines:` và `most said:` trong `scripts/bt-sim.js`):

| | trước (`dev`) | sau |
|---|---|---|
| câu nói / 24 h | 278 | 278 |
| câu khác nhau | 130 | 212 |
| **câu trùng trong 2 h** | **50** | **0** |
| 2 câu liền cùng mở đầu | 2 | 0 |
| USD / ngày (ước tính, giá thật theo loại lời gọi) | 0,08 | 0,07 |

Hạt giống 3 và 11, và mùa đông có tuyết (`--season winter --snow`): đều 0 câu trùng, 0 lần cùng mở đầu.

10 câu hay gặp nhất trong 24 h (mỗi câu 3 lần, cách nhau > 2 giờ):
"Mời mọi người ăn với Nana nha~", "Vậy là xong vườn rau.", "Dạo xong rồi, về làm việc tiếp.", "Ngủ ngon nha cả nhà~",
"Sáng ra thấy ai đó ghé hồi tối, vui ghê, cảm ơn nha.", "Đọc nhiều mỏi mắt ghê.", "Bé mèo ngồi cạnh Nana nè.",
"Tắt đèn thôi, ngủ ngon mọi người.", "Vậy hả Bin? Kể Nana nghe thêm đi~" (câu của não giả), "Mọi người cũng uống ngụm nước đi nha.".
Trước khi sửa, câu hay gặp nhất là "Tưới xong rồi, mai rau lớn thêm xíu." 10 lần.

## Test (`brain/test/bt-lines.test.js`, +4; brain 90/90)
- Mọi `Say` trong cây có khoá trong kho; mỗi khoá ≥ 8 câu ở mọi tổ hợp mùa × thời tiết × buổi (dự án ≥ 4); câu < 120 ký tự;
  thẻ hợp lệ; không câu đôi; câu mùa ≥ 8 / mùa.
- Cách chọn: thẻ, không lặp 2 giờ, không cùng mở đầu, hết câu thì im (tự nói) hoặc câu cũ nhất (trả lời).
- Khởi động lại: não mới nhớ các câu đã nói.
- 24 h như bt-sim: 0 câu trùng trong 2 h, 0 lần cùng mở đầu, ≥ 200 câu, ≤ 0,2 USD.
- Test cũ chỉnh theo câu mới, nghĩa không đổi:
  - Bảng lời người xem: regex nhận các biến thể cùng nghĩa (chào có tên, cảm ơn, tạm biệt…).
  - Câu cảm ơn buổi sáng: tìm theo tên và chữ "cảm ơn".
  - Đếm múa: theo bảng `danceNow`.

## Chưa làm / còn biết
- **Câu AI viết** (mở việc / đóng việc của Haiku, trả lời câu hỏi) không thể bắt khác đi. Nếu trùng trong 2 giờ thì bị
  chặn: câu tự nói thì im, câu trả lời thì gật. Chưa đo trên AI thật xem bị chặn bao nhiêu
  (`stats.repeatsHeld` đếm; trong sim là 0).
- Câu một ngày dự án chỉ có 4 câu (lý do ở trên). Muốn đủ 8 thì chỉ cần thêm vào kho, không phải sửa code.
- **"Cùng mở đầu"** = 2 chữ đầu giống nhau. Câu bắt đầu bằng tên người xem ("Bin ơi…") là khác nhau theo tên.
- Câu tiếng Anh của trả lời nhanh (`*En`) vẫn ít (1 câu). Lặp thì Nana gật thay lời.
- Mỗi câu nói ghi `meta.json` một lần (khoảng 12 lần / giờ), rất nhẹ.
- Chưa sửa: `scene/` (lớp cảnh cũ, đang tắt khi `bt.enabled`) vẫn dùng bảng `LINES` cũ.

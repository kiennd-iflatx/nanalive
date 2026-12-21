# Chữ nào lên hình, bằng tiếng gì

Luật của chủ nhân (nhắc nhiều lần, chốt 21/12):
1. **Tiếng Anh là dòng chính, TO, ở mọi chỗ trên hình.**
2. Dòng nhỏ bên dưới là tiếng của khán giả (`subLang`, mặc định `vi`).
3. Ngoại lệ duy nhất: câu trả lời một người xem (`reply: true` + `lang`) chỉ hiện bằng tiếng của người đó; lời của chính người xem (bong bóng, tên) giữ nguyên.

## Bảng kê

| Chỗ trên hình | Lệnh / trường | Ai viết chữ | Tiếng Anh từ đâu | Không có tiếng Anh thì dòng to là |
|---|---|---|---|---|
| Bảng góc trái: giờ, thời tiết, gợi ý chat | (trang) | `ui-text.json` | cùng chỗ | (luôn có, test) |
| Bảng góc trái: việc đang làm | `activity` job + jobEn; chưa có việc: text + en | AI (`DIRECT`/`DECIDE` title + titleEn), code (`layer.titlesOf`), người xem nhờ (`requestJob`, `planJob`) | cùng câu trả lời AI / `brain/i18n` / ghép mẫu "… for Bin" | tên cố định của loại việc (bt-jobs + i18n), chữ Việt xuống dòng nhỏ; trang: "At home with Nana" |
| Bảng góc trái: bài hát | `music` title | `music/catalog.md` | tên bài vốn tiếng Anh (test) | |
| Phụ đề: Nana tự nói | `say` text + en + sub | ngân hàng câu, AI (say + sayEn, close + closeEn, textEn) | `brain/i18n/*.en.json`; AI cùng câu trả lời | câu AI thiếu tiếng Anh: không nói (cây việc có câu riêng); trang: chỉ còn dòng nhỏ |
| Phụ đề + bong bóng "@tên": trả lời người xem | `say` reply + lang (+ to) | ngân hàng câu, AI | tiếng của người xem (`layer.viewerLang`, `replyIn`) | người xem tiếng Anh: một câu ngắn tiếng Anh, không bao giờ tiếng Việt |
| Câu của mèo | `pet_say` text + en, hoặc lang | `cat.js`, bt-picks, bt-visitors | i18n / cùng dữ liệu | chỉ còn dòng nhỏ |
| Bình chọn | `poll` questionEn, optionsEn | bt-live.json, người xem, đặt tên thú | dữ liệu; bình chọn của người xem: AI (`options_en`) | "Chat, you choose!", "Option B" |
| Bảng học chung | `study` (chỉ số) | `ui-text.json` | cùng chỗ | |
| Bảng công thức / vườn / bản vẽ / may đan | `board` titleEn, forNameEn, materials[].nameEn, steps[].en | `brain/knowledge`, bt-projects, AI tra cứu | cùng dữ liệu; tra cứu: titleEn, summaryEn, ingredientsEn, steps[].en trong cùng câu trả lời | "Recipe" / "Garden notes" / …, "Step 3" |
| Trang nhật ký | `diary` text + en | AI (line + lineEn), code | cùng câu trả lời / ghép mẫu | chỉ còn dòng nhỏ |
| Tên thú, tên khách, bong bóng của khách | `names`, `visitor` name / say | người xem | (lời của họ, giữ nguyên) | |
| Chuyện bất ngờ, donate, kỷ lục | `say`, `activity` | bt-incidents, bt-donate, bt-records | mỗi câu có vi + en trong dữ liệu | |
| Chữ nổ khi chó mèo cãi nhau | (trang) `pet-show.js` | code | BOP! POW! BONK! BAM! | |
| Hình chờ khi mất sóng | `stream/slate.png` | `make-slate.py` | tiếng Anh | |

Trang cũ `app/src/main.js` (không có `?stage=v2`) không lên sóng; phụ đề của nó cũng lấy `en` trước.

## Thêm chữ mới thì làm gì
- Câu trong dữ liệu: thêm tiếng Anh vào `brain/i18n/*.en.json` (hoặc `{vi, en}` ngay trong dữ liệu). Đồ vật, chỗ, áo mũ, điệu nhảy, món ăn: `brain/i18n/nouns.en.json`.
- Chữ code ghép có tên người / đồ / chỗ: `pairEn(vi, en)` (i18n.js) lúc ghép; các câu có `{title}`, `{thing}`… tự lấy theo.
- Chữ AI viết: thêm trường `…En` bắt buộc ("" = không có) trong cùng schema, không gọi AI thêm lần nào.
- Kiểm: `brain/test/english-first.test.js` chạy 24 giờ với mọi thứ bật (2 seed) và liệt kê chữ nào dòng to còn tiếng Việt; `app/test/english-first.test.js` kiểm từng bảng của trang.
- Lúc chạy thật: log `[i18n] no English: <lệnh> <chữ>` (mỗi chữ một lần), đếm ở `/health` → `i18n.missing`, `i18n.last`.

## Không để lại chữ cũ
Brain nối lại (khởi động lại, rớt mạng): brain nói lại ngay cái đang chạy (việc, bảng, học, bình chọn, tên thú, đồ mặc, khách, người tuyết) hoặc lệnh tắt; 4 s sau trang tự dọn mọi thứ brain mới không nhắc lại (`app/src/stale-sweep.js`). Brain mất hẳn 30 s: dọn hết.

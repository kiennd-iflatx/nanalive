# INTERACT-NOP: nộp việc `docs/INTERACT-DEV.md` (nhánh `agent/interact`)

Duet làm trọn 7 mục của INTERACT-DEV.md trong một lần nộp. Phạm vi: `brain/` (cả trang :7790 trong `brain/src/server.js`),
file mới `app/src/board-v2.js`, **4 dòng** trong `app/src/main-v2.js`. Không đụng `stage/`, `director/`, phần khác của `app/`
(chỉ thêm file mới: `app/test/board-v2.test.js`, `app/scripts/board-pics.mjs` để chụp ảnh bảng bằng CPU).

## Số đo (máy Duet, không GPU, đồng hồ ảo, mock / mind thử)

| Điều kiện "xong khi" | Kết quả |
|---|---|
| 1 người gửi 10 câu thường (cách 6–10 s) | 10/10 có mặt ≤ 2 s; lời sau 0,3–2,0 s (max 2,0 s); không câu nào mất. Đúng cả khi Nana rảnh tay (đọc sách) lẫn đang nấu (`test/interact.test.js`) |
| 12 người cùng lúc | ≤ 3 câu/phút; 12/12 có phản ứng (mặt hoặc gật ≤ 2 s); câu gộp có tên: "Nana thấy Tú, Kha, Mia, Bơ, Gấu với mọi người rồi nè, cảm ơn nha~"; 9/12 tên được gọi trong 2,6 phút (câu chờ quá 60 s thì bỏ) |
| "Ghi công thức đi" khi đang nấu canh bí | lời sau **0,3 s**: "Bin ơi, canh bí đỏ làm vầy nè: …"; bảng `board` canh bí đỏ từ `knowledge/recipes/canh-bi.json`, "Cho Bin", 4 nguyên liệu có định lượng, 5 bước; bước sáng đi theo việc: 0 → 0 → 1 → 2 → 3 → 4 → 5 (xong, tick hết), rồi tắt hoặc nhường bảng cho việc sau |
| Món lạ "bánh chuối" | câu hứa ngay ≤ 5 s ("Bin ơi, bánh chuối thì Nana chưa rành, để Nana tìm hiểu nha."); khi rảnh (≥ 90 s không chat, tay rảnh, không ngủ) tra **1 lần** (mind thử), lưu `knowledge/recipes/banh-chuoi.json`, báo đúng tên cả hai người hỏi ("Bin với Mây ơi, Nana tìm hiểu bánh chuối rồi nè: …") + bảng; lần sau "công thức bánh chuối" → trả lời từ sổ, **0 lần gọi AI**, 0 USD |
| Ảnh CPU bảng công thức | `docs/review/interact/board-start.png`, `board-mid.png`, `board-done.png` (khung 1920×1080 đúng chỗ thật, có hộp phụ đề) + `board-looks.png` (4 kiểu recipe / garden / blueprint / pattern) |
| Trang :7790 hiện lời Nana | `GET /feed?after=n`, trang hỏi mỗi 800 ms; câu người xem + câu Nana (tên "Nana", nền hồng), cả câu Nana tự nói; test HTTP thật (`test/feed.test.js`) |
| Test | `npm run brain:test` **102/102** (90 cũ + 12 mới); `cd app && npm test` **36/36** (sau khi gộp `dev` e96b85f map-zoo; 4 test bảng mới); `npm run build` OK; stage 121/121, director 33/33 (không đổi) |
| bt-sim 24 h | khoảng trống lúc thức max **15,0 s**; lặp câu trong 2 h: **0**; USD **0,08/ngày**; seed 3, 11, đông+tuyết: cùng kết quả (15,0 s, 0 lặp, 0,08 USD) |

Bảng 46 dòng (`test/requests-table.js`): vẫn 46/46 ở cả 3 trạng thái + lúc ngủ, **siết hạn**: lời ≤ 5 s (trước 6 s, chat vu vơ
trước 25 s và không kiểm), chào ≤ 6 s (trước 35 s).

## Đã làm gì

1. **Trả lời nhanh khi chat thưa** (`brain/src/bt/talk.js` + `layer.js`). "Đông" = ≥ 4 người hoặc ≥ 14 dòng trong 60 s,
   giữ trạng thái đông thêm 60 s (để lúc vắng lại không xả dồn hàng chờ). Thưa: câu cách nhau ≥ 4 s, ≤ 10 câu/phút; câu hỏi
   trả lời ngay, chuyện phiếm gom 1,5 s; không còn mẻ 20 s; không bỏ câu thứ hai trong 2 phút (một người gõ nhanh: các câu gộp
   vào một câu trả lời, câu của Nana cho cùng một người cách ≥ 6 s); quá suất AI 6 câu/10 phút thì một câu của code, không im.
   Câu AI trùng câu đã nói trong 2 h thì thay bằng câu kho (`chatAck` / `canned`), không để trống. `answerMaxSec` 6 → 4,5 s.
   Mỗi dòng: mặt ≤ 1,5 s một lần + gật về camera ≤ 6 s một lần (`home_nod`, act phủ, việc tay vẫn chạy).
2. **Chat đông**: giữ §5.2 (≤ 3 câu/phút, cách ≥ 10 s, một câu riêng/người/2 phút); câu nhẹ (cảm ơn, khen, chào về, ngủ ngon,
   hỏi thăm, gọi tên) và câu thứ hai → gộp một câu có tên (`group.*`, `group.all`); hàng chờ ưu tiên câu hỏi (3) > lời nhờ (2)
   > câu gộp nhiều người (1,5) > chuyện phiếm (1); chờ > 60 s thì bỏ (`replyKeepSec` 20 → 60). Câu AI khi đông có tên người
   hỏi ở đầu nếu chưa có ("Mây ơi, …") để phụ đề cho biết trả lời ai. Spam: khi chặn, các câu đang chờ của người đó bỏ luôn.
3. **Lời Nana trên :7790**: `brain/src/feed.js` (giữ 300 dòng, có số thứ tự); `Brain.sendNow` ghi câu `say` lúc nó ra khỏi
   hàng, `onEvent` ghi câu người xem; `server.js` thêm `GET /feed`, `POST /chat` trả về `seq` (trang không hiện 2 lần);
   POST /chat dùng đồng hồ của brain (trước dùng `Date.now()`).
4. **Player :7790** (`brain/static/player.js`, phục vụ ở `/player.js`): hls.js lowLatency, `liveSyncDuration` 2,5; tự bắt kịp:
   trễ > 3 s chạy 1,08×, về 1× khi ≤ 2,5 s; trễ > 8 s nhảy về mép live − 2,5 s. Dự phòng điện thoại: hls.js (cần MediaSource)
   → HLS của máy (`video.src = .m3u8`) → khung iframe `:8888/nana/`; chỉ đổi cách khi lỗi 3 lần, không đổi vì mạng chậm.
   Hình đứng: nạp lại chờ 10 / 20 / 40 / 60 s (mô phỏng mạng chậm 10 phút: ≤ 12 lần thay vì 60); offline thì không nạp;
   phát đều 60 s thì đếm lại. Có hình mà không chạy (điện thoại chặn tự phát) → nút "▶ Bấm để xem Nana" thay câu "mất điện".
5. **Học khi rảnh + dùng knowledge/**: nhận câu hỏi công thức / cách trồng / cách làm đồ / "vì sao…" về con vật, cây, thời tiết
   (`knowAsk`, có dấu hay không dấu). Biết rồi → câu code + bảng, 0 AI. Chưa biết → câu hứa, vào danh sách học
   (`memory.meta.learn`, ≤ 12, gộp người hỏi cùng món). Rảnh → `mind.research` 1 lần (Haiku + web search), lưu
   `knowledge/<recipes|garden|crafts|facts>/<slug>.json`, báo người hỏi theo tên. Giới hạn: `learnPerDay` 6, cách nhau
   ≥ 10 phút, trong ngân sách, không khi ngủ / đang trả lời / tay bận. Không tra: thuốc, bệnh, luật, tiền, đầu tư, chính trị,
   tin tức, địa chỉ, người thật, rượu, súng → câu cố định `learnNo`. Câu trả lời AI có khối `<knowledge>` (món đang nấu, món
   được nhắc tên) và lệnh "không nói nấu theo cảm tính". `Knowledge.find` khớp tên gần ("cơm canh bí" → canh-bi, không khớp
   "canh bí xanh").
6. **Bảng công thức trên video**: lệnh `board` (protocol: `CMD_OPS` + `OPTIONAL_OPS`, body cũ trả 'unknown op' không sao).
   Brain gửi khi bắt đầu nấu/làm bánh món đã biết, khi người xem hỏi công thức (`forName` = người hỏi, 60 s nếu không phải
   món đang nấu), khi học xong một món, và ngày của dự án nhiều ngày (`bt-projects.json` thêm `board`: luong-hoa/bi-do/mat-ong
   garden, lua-banh recipe, khan-len pattern). Bước sáng theo phần việc đã qua (số thẻ hoạt động) và theo chữ của thẻ (thẻ
   "Phi hành…" sáng bước "Phi thơm hành…"); cuối việc tick hết, 25 s sau tắt. App: `app/src/board-v2.js` (HTML trên khung,
   trái 2 %, từ 14 % xuống, rộng 21 %, cao ≤ 64 % → không che giữa, không chạm phụ đề và trang nhật ký; chữ = 1,05 % bề
   ngang khung; mọi chữ đều escape; CSS thường để wkhtmltoimage vẽ giống). `main-v2.js` +4 dòng.
7. Bảng 46 dòng + test mới (xem trên). 2 test cũ "chat đông" (bt-script §5.4, requests "cả bảng cùng lúc") nay đo từ lúc
   chat thành đông (người thứ 4, ~24–30 s): nửa phút đầu là chat thưa nên trả lời nhanh theo luật mới.

## Còn chưa làm / vấn đề biết

- **Chưa chạy trên GPU/stream thật**: chưa xem bảng trên video thật, chưa đo độ trễ HLS thật trên :7790 và điện thoại
  (player chỉ test phần logic trong node). Phiên chính cần xem: bảng có đè thẻ "Nana is…"/HUD không, cỡ chữ ở 1080p.
- Ảnh CPU dùng font sẵn có của máy Duet (máy không có Nunito); viền gỗ/giấy là CSS phẳng, chưa có ảnh nền ui-packs/v1,
  chưa có hình trang trí (thìa, cây) như ảnh mẫu 02. Kiểu garden/blueprint/pattern mới thử bằng dữ liệu giả trong ảnh.
- Tra cứu thật (`research` web search) chưa chạy với key thật: chỉ test bằng mind thử. Chi phí thật mỗi lần tra chưa đo.
- Chat đông 12 người: 3/12 tên không được gọi trong 2,6 phút (câu gộp hiện tối đa 6 tên rồi "mọi người"; câu chờ > 60 s bỏ).
  Tất cả 12 đều có mặt/gật.
- Khi thưa: có thể tới 10 câu/phút (bt-sim thấy max 4 câu/phút, khoảng cách ngắn nhất 3,8 s) — đúng luật mới nhưng nhịp
  nhanh hơn trước. `limits.sayPerMin` 6 → 10 cho khớp (bộ chặn của brain sẽ bỏ câu nếu vẫn 6).
- Câu "vì sao/là gì" chỉ nhận khi có từ về con vật/cây/thời tiết; các câu khác vẫn đi đường AI như cũ. "cách làm quen bạn"
  không bị coi là đồ thủ công (cố ý).
- `/feed` không có khóa: ai trong LAN mở :7790 cũng xem được chat (như trang cũ).
- Một bảng do người xem hỏi (không phải món đang nấu) che bảng của việc đang làm 60 s rồi bảng của việc quay lại.
- Câu ngắn "mock" trong sim vẫn lặp ý (vd "Bin nói làm Nana cười nè hihi") — với AI thật thì không; chống lặp 2 h đã thay
  bằng câu kho.

## Cách thử

```
npm run brain:test                      # 102 test
cd app && npm test && npm run build     # 36 test
node brain/scripts/bt-sim.js 24         # 24 h: awake gap, lặp câu, USD
cd app && node scripts/board-pics.mjs ../docs/review/interact   # cần: apt install wkhtmltopdf
```
Trên máy thật: mở http://192.168.1.191:7790, gõ "Ghi công thức đi" khi Nana nấu canh bí; gõ "cách làm bánh chuối", để yên
~2 phút (cần key thật để tra); thử trên điện thoại (Safari / Chrome) xem có hình và nút "Bấm để xem".

Ghi chú gộp: nhánh đã gộp `origin/dev` (e96b85f map-zoo) — đụng `app/src/main-v2.js` chỗ tạo camera/engine; giữ bản
`dev` nguyên vẹn, chỉ thêm dòng `createBoardV2`. Sau gộp: brain 102, app 36, stage 121, director 33 đều xanh, build OK.

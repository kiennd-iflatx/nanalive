# Tương tác người xem — phiếu cho Claude Duet (20/12)

Nhánh `agent/interact` từ `dev`, nộp `docs/INTERACT-NOP.md`, xong comment `xong agent/interact` trên PR #1.
**Một lần làm trọn, tự kiểm kỹ trước khi nộp** (chủ nhân thấy tốn token vì nhiều vòng sửa). Phạm vi: `brain/` (kể cả trang
chủ `brain/src/server.js` TEST_PAGE), file mới `app/src/board-v2.js` + **≤ 6 dòng** ở `app/src/main-v2.js`. **Không đụng
`stage/`, `director/`, phần khác của `app/`** — một thợ khác đang ghép bản đồ ở đó.

## Lỗi chủ nhân thấy khi test (số đo của phiên chính)
- "Đang làm món gì vậy" → đáp 1,7 s (tốt). "Ghi công thức cho mình đi" (08:11:34) → **không đáp** (luật mỗi người ≤ 1 câu
  / 2 phút bỏ luôn). "Ghi công thức đi" (08:13:21) → đáp sau **~20 s** (chuyện phiếm gom 20 s), AI trả lời "nấu theo cảm tính"
  dù `brain/knowledge/recipes/canh-bi.json` có sẵn → **kiến thức không vào câu trả lời**.
- Trang :7790 chỉ hiện dòng người gõ; **câu Nana đáp không hiện** (chỉ là phụ đề trong video, video trễ 4–5 s).
- Video trên trang: trang vừa mở trễ ~3,3 s đệm; **để lâu tụt tới ~48 s**, không tự đuổi. Một trình duyệt trên điện thoại
  không phát được (hiện mãi câu "mất điện"), trình duyệt khác thì được.
- Brain v2 (`src/bt/`) **không còn tra cứu/đọc `knowledge/`** (lớp cảnh cũ có: tra web 1 lần/công thức).

## Làm
1. **Đáp nhanh**: mọi dòng chat có phản ứng ≤ 2 s (mặt + nhìn/gật về máy); lời đáp ≤ 3–5 s khi ít người (1–3 người/phút);
   bỏ gom 20 s cho chuyện phiếm khi chat thưa; câu thứ hai của cùng người trong 2 phút **không bị bỏ** (gộp/đáp ngắn);
   ngân sách 3 câu/phút chỉ áp khi chat đông.
2. **Chat đông**: đáp gộp nhiều người một câu (có tên), câu chờ > 60 s thì bỏ, ưu tiên khủng hoảng > câu hỏi > lời nhờ >
   phiếm; tên người được đáp có trong phụ đề.
3. **Câu Nana đáp hiện ngay trong khung chat của trang :7790** (đẩy từ brain, SSE hoặc poll ≤ 1 s), có tên Nana, kể cả câu tự nói.
4. **Trình phát trang :7790**: hls.js chế độ trễ thấp, tự đuổi (trễ > 3 s tăng tốc nhẹ, > 8 s nhảy về mép live), mục tiêu
   2–3 s; điện thoại: nếu MSE/hls.js lỗi thì dùng HLS gốc của trình duyệt (`video.src = m3u8`), không được nữa thì iframe
   `:8888/nana/`. Bộ dò "hình đứng" không được tự tải lại liên tục khi mạng chậm.
5. **Nana học khi rảnh** (chủ nhân duyệt nguyên tắc): hỏi/nhờ thứ chưa biết (công thức, cách trồng cây, cách làm đồ, kiến
   thức ngắn về con vật/cây/thời tiết) → đáp ngay câu đúng vai ("để Nana tìm hiểu nha") + đưa vào **danh sách cần học**;
   lúc rảnh (không chat, không bận tay, không ngủ) → AI (Haiku, có web search nếu có) tra **1 lần**, lưu có cấu trúc vào
   `knowledge/` (recipes / garden / crafts / facts); xong → báo lại người đã hỏi (gọi tên). Tối đa N lần tra/ngày (config),
   trong trần tiền. Không tra: y tế, pháp luật, tiền, thời sự, chính trị, thông tin riêng của người thật → câu cố định.
   **Kiến thức đã có phải vào câu trả lời** (món đang nấu, việc đang làm, đồ trong nhà).
6. **Bảng công thức / dự án trên video** theo `docs/CRAFT-DEV.md` (mục bảng, lệnh `board`) và ảnh mẫu `docs/pictures/`
   (`01-live-frame-recipe.png`, `02-board-styles.png`): mép trái, không che giữa hình, tên món + "cho <tên>", nguyên liệu
   kèm định lượng, bước đánh số, **bước đang làm sáng**, ✓ bước xong, thanh tiến độ; kiểu `recipe` trước (sổ vườn/bản vẽ
   sau nếu kịp). Brain gửi `board {…}` khi: người xem xin công thức, Nana nấu/làm bánh theo công thức, dự án nhiều ngày
   (bước hôm nay). Bảng trong `app/src/board-v2.js` (HTML/CSS trên khung 1920×1080, chữ to đọc được ở 1080p, phong cách
   kem-gỗ), thân cũ bỏ qua lệnh lạ như `diary`.
7. Bảng 46 lời của `brain-requests` vẫn đúng (sửa kỳ vọng thời gian theo luật mới) + test mới cho 1–6.

## Xong khi (ghi số trong NOP)
- Test: 1 người chat 10 dòng thường (câu hỏi, phiếm, nhờ) → mỗi dòng có phản ứng ≤ 2 s và lời ≤ 5 s, không dòng nào bị bỏ;
  12 người cùng lúc → ≤ 3 câu/phút, ai cũng có phản ứng, câu gộp có tên.
- "Ghi công thức đi" lúc nấu canh bí → lời ≤ 5 s + `board` canh bí từ `canh-bi.json`, bước đang làm sáng theo nhịp.
- Món chưa có (vd "bánh chuối") → câu hẹn ngay; mô phỏng lúc rảnh → 1 lần tra (mock), lưu `knowledge/recipes/banh-chuoi.json`,
  lần sau dùng lại 0 lần AI.
- Ảnh CPU bảng công thức (3 trạng thái) để phiên chính so trên GPU; trang :7790 hiện câu Nana đáp.
- `npm run brain:test`, `cd app && npm test` xanh; bt-sim 24 h vẫn đạt (thức ≤ 15 s, 0 lặp, USD/ngày ≤ 0,3).

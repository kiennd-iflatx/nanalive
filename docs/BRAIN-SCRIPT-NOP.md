# BRAIN-SCRIPT — nộp: đổ kịch bản (docs/NANA-SCRIPT.md) vào cây hành vi

Nhánh `agent/brain-script` (từ `dev` + vòng 2 của brain v2). Chạy: `npm run brain:test`, `npm --prefix brain run bt:sim`.

## Đã làm
- **19 việc = 19 cây** đặt đúng tên kịch bản (`trees/wake.json` … `sleep.json`): mở / vòng lặp các nhóm A/B/W xáo thứ tự /
  kết. Mỗi dòng bảng nhịp = `Activity(thẻ, máy quay của dòng)` + `Act` (cột "act hiện có", ≤ 15 s; ngủ ≤ 60 s), ★ = nhịp
  hiếm 6–15 %. Biến thể: nhặt trứng chiều, thu đồ chiều, đọc trên giường. Nhịp tay bận (rót, dao, nồi) đánh dấu `busy`.
- **Nhịp ngày §2** (giữ đồng hồ game 90 phút): việc neo do code chọn, không gọi AI (wake → hens, trưa, chiều, bedtime →
  sleep); việc không bao giờ vượt buổi Sáng/Chiều/Tối/Đêm (`src/bt/clock.js`), chỉ chọn việc còn đủ phút thật; đổi buổi
  thì làm hết nhịp → khối kết (nấu/bánh vẫn múc ra bát). Thời tiết §2.3: mưa (ngoài trời ×0.25, bỏ tưới/phơi/câu/dạo,
  `rainwatch` mạnh, đang phơi thì chạy cất đồ), bão chỉ trong nhà + nhịp sấm, nắng ×1.3 phơi/tưới, tạnh mưa ×1.5 dạo.
- **Giao thức §5.1–5.3** (`src/bt/layer.js`): ≤ 3 câu/phút, cách ≥ 10 s, câu tự nói ≤ 1 / 4 phút (đêm 2 phút); chào gộp
  30 s một câu nhiều tên + vẫy; múa ≤ 1 lần/10 phút (lần 2: từ chối vui); tay bận thì "đợi Nana đặt nồi xuống" rồi
  mới làm; mỗi người ≤ 1 câu đáp / 2 phút, câu hỏi 1 / 20 s; AI quá 6 s → câu soạn sẵn, câu AI tới sau bị bỏ; thô lỗ /
  tán tỉnh: không đổi mặt, không nhắc lại, ≤ 1 câu đổi chủ đề / người / 10 phút; "bỏ luật": im; thông tin riêng: 1 câu
  nhắc. **Ngủ: không dậy vì chat** (thẻ "Nana đang ngủ… zzz" ≤ 1 / 5 phút, lời nhờ dài để sáng, sáng có 1 câu cảm ơn
  gộp tên). Khủng hoảng: dòng hỗ trợ cố định + 1 câu dịu (ngủ: thì thầm, ngồi dậy khẽ rồi nằm lại), đứng yên 60 s, 3 phút
  không múa, việc kế là trà.
- **Dự án §4** (`bt-projects.json`, `trees/project-*.json`): P1 luống hoa 5 ngày, P2 bí đỏ 4 ngày, mỗi ngày game 1 bước
  gắn vào việc thường (`RunProject`), thẻ "Luống hoa · Ngày 2/5: …", mưa thì hẹn mai, tiến độ + ngày game lưu trong
  memory (`meta.btProjects`, `meta.btGameDay`), kết quả để lại nhà (home notes), xong thì 3 ngày sau làm vụ mới.
- **§7**: P1+P2 trước; tên gà Bông/Mướp/Đậu, mèo ở hiên; phụ đề + ngân nga; dòng nhật ký AI 1 lần/ngày game (Haiku).

## Số đo (bt-sim 24 h, đồng hồ game, seed 7; seed 3 gần như y hệt)
- 384 việc, **28 việc khác nhau** (20 cây), **0 lặp liền**; đủ việc neo đúng thứ tự mọi ngày game (test).
- Đứng im lâu nhất: **thức 15.0 s, ngủ 60.0 s**. Act dài nhất: thức 15 s, ngủ 60 s.
- "múa đi": phản ứng (đặt đồ, vỗ tay) 2.3 s, múa xong sau 28.3 s, quay lại đúng nhịp đang dở (test: đúng luống đang tưới).
- Chat lúc ngủ 8 lần: dậy 0, nói 0, thẻ "đang ngủ" 8. Câu nói: tối đa 3/phút, khoảng cách ngắn nhất 11 s.
- AI: 10.6 lần/giờ (chọn việc Haiku 211, đáp 28, nhật ký 16) ≈ **0.16 USD/ngày** (yêu cầu ≤ 2, trần 5).
- `npm run brain:test`: **57/57 xanh** (thêm `test/bt-script.test.js`: 7 bài §5.4 + nhịp ngày + mưa + dự án).

## Chưa làm / biết lỗi
- Mùa §2.4, tuyết thành xúc tuyết: chưa (state không có mùa). Bão/gió/sương: app chỉ gửi `weather` clear/rain/snow; brain
  đã đọc `state.storm`, `state.wind`, `state.fog` nếu `app/src/body.js` gửi thêm (việc của phần app).
- Động tác/chỗ thiếu (§6) dùng act thay thế; chỗ thay: đống ủ → `shed`, cửa sổ → `doorInside`, chậu rửa → `stove`, bàn
  viết/bàn bếp → `teaNorth`, kệ sách → `teaSouth`. Khách ở cổng: nhìn + chào + vẫy, chưa đi ra cổng.
- Dòng nhật ký lưu `memory.meta.diary` + journal, hiện trên thẻ hoạt động (cắt 60 ký tự); trang chưa có chỗ hiện mờ.
  Hậu tố thẻ "Nana đọc hết chat…" không vừa 60 ký tự: nên để trang hiện cố định. Câu cảm ơn buổi sáng: code, không AI.
- AI đáp > 6 s thì mất câu AI (đúng §5.1); nếu Sonnet hay chậm thì nới `bt.answerMaxSec`. Máy cắt theo chat là việc của
  director (brain chỉ gửi gợi ý máy mỗi nhịp, ~5 thẻ/phút). P3–P5 chưa làm. Số chi phí là ước tính sim, chưa đo thật.

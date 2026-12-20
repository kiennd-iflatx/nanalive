# Brain: lớp quyết định — phiếu cho Claude Duet (20/12, chủ nhân đã duyệt)

Nhánh `agent/brain-decide` từ `dev`, nộp `docs/BRAIN-DECIDE-NOP.md`, xong comment `xong agent/brain-decide` trên PR #1.
**Một lần làm trọn, tự kiểm kỹ** (chủ nhân nhắc tốn token vì nhiều vòng). Phạm vi: `brain/` + phần sticker nhỏ ở `stage/`
(+ ≤ 6 dòng `app/src/body-v2.js` nếu cần cho lệnh sticker). Không đụng `director/`, `app/src/main-v2.js`, `app/src/sound-v2.js`.

## Vì sao (lời chủ nhân)
"Đã là não mà cứng nhắc… bộ não lại là AI, hoàn toàn hiểu hoàn cảnh nên làm hay không, làm được hay không, không làm được
thì thế nào… đã dùng AI mà không làm được thì phí." Hiện AI chỉ chọn 1 trong 5 việc code đưa ra và viết câu; lời nhờ lạ
code tự từ chối.

## Làm
1. **AI làm đạo diễn, cây là kỹ năng.** Mỗi điểm quyết định (đổi việc, lời nhờ/câu chat không tầm thường, sự kiện: khách,
   mưa/tuyết bắt đầu, sinh nhật, donate…) AI nhận **toàn cảnh** (việc đang làm, chỗ, giờ/buổi/thời tiết/mùa, đồ & chỗ trong
   nhà kèm mô tả ngắn, **danh sách kỹ năng** = 19+ cây việc + phản ứng + act đơn có mô tả, trí nhớ về người liên quan, chat
   gần đây, dự án đang dở, kiến thức liên quan) và trả về **kế hoạch có cấu trúc**: các bước từ kỹ năng/act/chỗ có thật,
   câu nói (key trong kho câu hoặc câu mới), sticker, có làm được không + lý do, nếu không thì làm gì thay. Haiku cho phần
   lớn, Sonnet cho lúc quan trọng (khoảnh khắc người xem, câu hỏi khó).
2. **Code kiểm mọi kế hoạch** (kỹ năng/act/chỗ có thật, thời lượng, an toàn câu nói, ngân sách nói/múa, không đổi kế
   hoạch quá N lần/phút); sai → **lùi về cách cũ** (cây + chọn 1/5). Chờ AI thì code giữ cử động nhỏ (không đứng im);
   **phản xạ nhanh** (mặt, nhìn/gật về máy, sticker ≤ 2 s) vẫn do code, trước khi AI trả lời.
3. **Sticker trên đầu Nana** (mục 14): lệnh mới `sticker {kind}` (❤️ 🎂 ❓ 💡 zZ 🎵 😊 …) → stage vẽ bong bóng nhỏ trên đầu
   1,5–3 s; dùng cho phản xạ nhanh; thân cũ bỏ qua lệnh lạ.
4. **Khoảnh khắc người xem** (mục 15): sinh nhật, thi đỗ, buồn/tin xấu, cảm ơn/khen, donate (chuẩn bị, YouTube chưa nối):
   code nhận ra + AI chọn khoảnh khắc từ kỹ năng (hái hoa giơ lên máy, thắp nến bánh, rót trà, ngân, vỗ tay…), **ghi trí nhớ**
   (vd `Bin: sinh nhật 20/12`), lần sau người đó vào thì Nana nhớ; giới hạn (mỗi tên 1 lần/ngày, toàn kênh ~3/giờ, gom
   khi đông, đang ngủ thì thì thầm + sáng làm lại). Không hỏi tuổi/thông tin riêng.
5. **Tự học kỹ năng** (mục 16): tin/lời nhờ lạ AI đã xử lý được ghi lại; mỗi đêm (lúc tóm tắt, cùng 1 lần gọi) AI gom loại
   gặp ≥ 2 lần thành **kế hoạch mẫu** (dữ liệu, không code) → code kiểm → dùng thử → giữ/bỏ; danh sách tuần cho chủ nhân.
6. Sửa còn lại: chat đông gọi tên đủ người (đang 9/12); `brain/src/scene/homestead-spots.json` toạ độ sân cũ → lấy theo
   `state.spots` của trang (bản đồ mới: sân Sở Thú + nhà mới), không dùng toạ độ cũ.

## Xong khi (số trong NOP)
- Bộ "thi" ≥ 30 tình huống (mock AI có kịch bản + 5 tình huống chạy với AI thật nếu có khoá thì ghi, không thì để phiên
  chính chạy): "ôm gà đi" (làm được → làm), "đi bơi đi" (không → ra ao, câu hợp vai), "nay sinh nhật tui" (khoảnh khắc +
  nhớ), quay lại hôm sau (nhớ), "ghi công thức bánh chuối" (học khi rảnh), mưa bắt đầu giữa việc, 12 người chat, câu thô lỗ,
  khủng hoảng (đường cố định, không qua AI)… — mỗi tình huống: phản xạ ≤ 2 s, kế hoạch hợp lệ, không đứng im > 15 s.
- bt-sim 24 h: thức ≤ 15 s, 0 lặp liền, số lần đổi kế hoạch/giờ, **USD/ngày ước ≤ 1,5** (trần 5).
- Tắt AI (mock/over budget) → mọi thứ chạy như hiện tại (lùi về cây).
- `npm run brain:test`, `cd stage && npm test`, `cd app && npm test` xanh.

# Lỗi live chủ nhân báo (gom lại, sửa 1 lượt)

- 20-12: Nana đi trên mặt nước (ao/kênh cạnh cầu) — đường đi của Nana không tránh nước (solids water của sân Zoo / nav).
- 20-12 (đã sửa 718dc0d..): chưa — máy quay góc cao mái che (Opus đang làm); trời xa ngang trống + mái tuyết nhấp nháy (Sonnet đang làm).
- 20-12: 6 bài Suno ngân suốt bài (prompt ghi humming trong Styles) — chờ chủ nhân cho tạo lại.
- 20-12: Nana đi xuyên cánh cửa đang mở (cửa nhà chính); lâu lâu đi xuyên giếng và xuyên thú (thú Zoo mới chưa là vật cản cho Nana; giếng thiếu/thiếu solid trên đường đi).
- 20-12: mái nhà nhấp nháy ở CẠNH MÁI khi có tuyết (đã giao thợ trời xa kiêm sửa).
- 20-12: sticker cảm xúc trên đầu Nana hiện xấu: nhỏ, sai vị trí (lệch xa đầu), mờ.
- 20-12: chat 12:24 từ tên thô 'con c…' ('tên mình đẹp ko') không được trả lời và KHÔNG có dòng nào trong brain.log → tìm vì sao chat không tới/không xử lý; thêm lọc TÊN (safety.hasBlocked(name)): vẫn trả lời nhưng không gọi tên, nhắc nhẹ đặt tên dễ thương.
- 20-12 (máy quay, c7c0608 đã lên live): cảnh rộng phòng ngủ không thấy Nana (chăn trùm kín, stage/src/home/night.js từ 76d3d18); cảnh chuồng gà đêm bị hàng rào che; cảnh "sky" phần lớn trời trống; ở giếng Zoo (-7.4,19.3) máy quay cắt 'covered' mỗi 4 s; bồn rửa: WIDE sau lưng 4 s; đom đóm bay trong phòng ngủ.
- 20-12: trời xa — đồi khối phẳng (64b7906) đã gỡ; làm lại theo đúng cái game Zoo nhìn thấy từ nhà riêng (phần còn lại của bản đồ?). Mái tuyết nhấp nháy cạnh mái: bản sửa polygonOffset nằm trong 64b7906 đã gỡ → làm lại.
- 20-12: mái tuyết nhấp nháy ở CẠNH HÔNG mái (mép hồi chạy theo đầu hồi tam giác, nơi bản sao tuyết snowRoof chồng lên mép ván mái) — ảnh chủ nhân 12:4x.
- 20-12 12:28: live frame — Nana đứng trên hiên dang thẳng 2 tay ngang (có thể T-pose do act thiếu clip, hoặc động tác thật) → kiểm tra act lúc đó.
- 20-12: TRONG NHÀ rực cam một màu (tường/sàn/đồ cùng màu gỗ cam + nắng chiều ngoài trời rọi vào vì mái ẩn) — báo nhiều lần, chưa sửa tận gốc → dùng ánh sáng/màu trong nhà của game (interior.js, building-view.js), tách màu tường/sàn/đồ.

## Đợt sửa 20/12 (worker bug-batch)
- ĐÃ SỬA: Nana đi trên nước (nav: nước không còn bến lội, +0,25 m lề; 0/1976 đường qua nước, chỉ cầu qua được); xuyên cánh cửa (cánh cửa mở là vật cản), giếng (lề 0,2 m), tường nhà (lề 0,15 m), thú Zoo (Nana là agent đứng yên trong space của thú, game separate đẩy thú ra).
- ĐÃ SỬA: sticker trên đầu (neo xương đầu, 1,5x ô atlas theo dpr, vị trí tròn pixel).
- ĐÃ SỬA: chat tên thô (vẫn trả lời, gọi "bạn", nhắc đặt tên đẹp 1 lần/10 phút, mọi dòng chat ghi brain.log, tên thô che). Nguyên nhân im lặng: câu trả lời chứa tên thô bị sayIsSafe chặn.
- ĐÃ SỬA: chăn phòng ngủ (đầu hiện trên gối), bỏ khung sky + coop đêm, đom đóm không vào nhà, cắt sớm khi mèo trả lời + ẩn thẻ "đang ngủ" khi mèo nói, trí nhớ sinh nhật theo giờ VN, planMaxSec 6→8 (bt.director), sticker reflex "happy".
- CHƯA XONG: giếng Zoo vẫn có vài lần 'covered' (10 -> 3 lần/50 s); bồn rửa WIDE sau lưng; T-pose 12:28 (không clip nào dang tay 1,3 m: nghi lúc tải lại trang 12:27); mục 9 (ánh sáng cam trong nhà).

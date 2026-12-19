# Brain v2 — NOP (Claude Duet), vòng 2

Nhánh `agent/brain-v2` (từ `dev`, đã gộp `54fe880`). Code vòng 2: `1004fbd` (vòng 1: `23afea5`). Chỉ sửa `brain/` + file này.

## Cách chạy
- `npm run brain:install` (thêm devDeps behavior3, esbuild) rồi `npm run brain:test`. Mô phỏng: `cd brain && npm run bt:sim [-- 24 --seed N --log]`.
- Thật: `npm run brain`. Cờ `bt.enabled` (mặc định true; false = lớp cảnh cũ). Sửa cây: Behavior3 Editor (VS Code
  `codetypess.vscode-behavior3`), mở `brain/trees/`; danh sách nút `trees/nana-nodes.b3-setting` (`npm run bt:nodes`).

## Thư viện (lý do chọn)
`behavior3` 3.0.0 (npm, codetypess/behavior3-ts, MIT, cập nhật 11/2026) = đúng runtime của Behavior3 Editor, có Selector
ưu tiên với điều kiện abort lower. Không tự viết lõi. Đã xem mistreevous (không đọc được file Behavior3), behaviortree,
behavior3js (cũ từ 2016). Vướng: gói npm chứa decorator `@registerNode`, Node 22 không chạy được (mọi bản 1.x–3.0) →
`scripts/vendor-behavior3.js` dịch một lần bằng esbuild ra `brain/vendor/behavior3.mjs` (có commit, kèm LICENSE).
Lõi của mình chỉ còn 3 nút thư viện không có: Weighted, Shuffle, Loop.

## Thiết kế ngắn
Gốc `trees/nana.json` = miệng ‖ thân. Thân: an toàn > chào khách > lời nhờ > mưa khi làm ngoài trời > khịa > việc >
bắt đầu việc đã chọn > nền. Việc = mở → Loop cử động nhỏ (≤ 12 s) → đóng, chạy trong Tree riêng: bị chen thì chạy tiếp
đúng chỗ dở. Giờ = `state.hour` (giờ game); hết buổi của việc thì việc kết thúc gọn, chọn việc hợp giờ mới; "một lần
mỗi ngày" tính theo ngày game. Ngủ: vào nhà → bedSide → nằm, trở mình ≤ 55 s; thức đêm ở trong nhà (uống nước, ngắm trăng qua cửa sổ).
**Lời nhờ lúc ngủ (tôi chọn):** nói nhỏ "khuya rồi, mai Nana múa nhé" + ngồi dậy dụi mắt rồi nằm lại; không múa, không giữ lời nhờ tới sáng.
Model: chọn việc + đáp chuyện phiếm = Haiku; đáp câu hỏi = Sonnet; suy ngẫm cuối ngày = Sonnet. Đêm và khi hết tiền: code chọn.

## Số đo (bt-sim 24 h thật = 16 ngày game, seed 7)
- Cử động giữ lâu nhất: **thức 12,0 s**, **ngủ 55,0 s**. 126 việc, **23 việc khác nhau**, **0 lần lặp liền**; 43 việc kết thúc gọn vì hết buổi.
- "múa đi" lúc thức → life_dance **0,3 s**, quay lại việc dở. Lúc ngủ → câu nói + cử động **0,3 s** (9/9 lần).
- Câu hỏi → say ≤ 0,8 s (mock); AI chậm → câu giữ chỗ giây thứ 5 (test).
- AI 4,9 lần/giờ (chọn việc 91, đáp 27). Ước/lần: Haiku 0,0003, Sonnet 0,0062 USD → **≈ 0,12 USD/ngày** với
  34 dòng chat/ngày; mỗi câu hỏi thêm ≈ 0,006 USD. Trần `budget.dailyUsd` = 5.

**Test (nguyên văn):** `# tests 47` / `# pass 47` / `# fail 0`

## Cần thêm động tác
ngồi viết / ngồi đọc / ngồi uống trà (act khi đang ngồi làm Nana đứng dậy), trở mình khi ngủ, ngồi dậy dụi mắt, mở/gấp
sổ, lật trang, thái rau, nhào bột, rót nước, kéo nước giếng, khâu/đan, hái hoa, cầm chổi, khoe đồ, hát, câu cá.

## Đã biết nhưng chưa sửa
- Test nhạc cũ bỏ qua phần nhạc khi máy không có mp3 (máy GPU có thì chạy đủ).
- Mô phỏng coi đi bộ 6 s; đi xa thật (≤ 45 s) thì khoảng giữa 2 lệnh dài hơn 15 s (đang đi, không đứng).
- Ngày game 90 phút: việc 5–30 phút thường bị cắt gọn vì hết buổi (ví dụ bữa sáng chỉ ~5–9 phút).
- Chưa chạy với khoá API, GPU, stream thật. Lời nhờ lúc ngủ không được nhớ tới sáng.

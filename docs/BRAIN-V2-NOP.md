# Brain v2 — NOP (Claude Duet)

Nhánh `agent/brain-v2` (từ `dev` ddf909c). Code: commit `23afea5`. Chỉ sửa trong `brain/` + file này.

## Cách chạy
- `npm run brain:test` — toàn bộ test (cũ + `brain/test/bt.test.js`).
- `cd brain && npm run bt:sim` (= `node scripts/bt-sim.js 24 [--seed N]`) — mô phỏng 24 h, in số đo bên dưới.
- Thật: `npm run brain` như cũ. Cờ `config.json` `bt.enabled` (mặc định true); `false` = lớp cảnh cũ.
- Sửa cây: Behavior3 Editor (VS Code, `codetypess.vscode-behavior3`, định dạng của npm `behavior3` 3.0.0, file `version 1.0.0`),
  mở `brain/trees/`, danh sách nút `trees/nana-nodes.b3-setting`. Việc nào giờ nào: `brain/bt-jobs.json`.
  Không dùng thư viện `behavior3` (còn sống nhưng 160 KB, ngữ nghĩa khác): tự viết bộ chạy nhỏ `src/bt/core.js` đọc đúng định dạng đó.

## Thiết kế ngắn
Gốc `trees/nana.json` = miệng ‖ thân. Thân theo ưu tiên: an toàn > chào khách > lời nhờ > mưa/khịa > việc đang làm >
chọn việc tiếp > sinh hoạt nền. Miệng: đáp câu hỏi > đáp chuyện phiếm (vừa nói vừa làm tay). Mỗi việc = mở → `Loop` cử
động nhỏ chọn ngẫu nhiên theo trọng số (≤ 12 s mỗi act, đổi chỗ/góc) → đóng. Lời nhờ ngắn chen vào thì việc tạm dừng rồi
chạy tiếp đúng chỗ dở. AI chỉ ở `AskAI`: chọn việc tiếp (mở + đóng câu nói, chọn trong 5 ứng viên code chấm điểm) và đáp chat.
Ban đêm (23–5 h) và khi vượt ngân sách: code chọn, không gọi AI.

## Số đo (bt-sim 24 h, seed 7; seed 1–3 cho số gần như nhau)
- Cử động giữ lâu nhất (khoảng giữa 2 lệnh act/goto/face/say): **thức 12,0 s**, **ngủ 55,0 s** (vẫn trở mình).
- 127 việc, **26 việc khác nhau** (14 cây), **0 lần lặp liền**; việc tự chọn chạy hết: 5,3–30,0 phút.
- "múa đi" giữa việc → `act life_dance` sau **0,3 s**; xong múa quay lại đúng việc dở (test).
- Câu hỏi → `say`: mock 0,8 s; AI thật giả lập ≤ 6 s; AI chậm → câu giữ chỗ ở giây thứ 5, câu trả lời theo sau (test).
- AI: 104 lần chọn việc + 36 lần đáp = **5,8 lần/giờ**, phần diễn 0 lần. Ước (Sonnet 5.5, giá config): 0,0059 USD/lần
  chọn, 0,0062 USD/lần đáp → **≈ 0,84 USD/ngày** (mục tiêu ≤ 2).
- Lệnh tới thân ≈ 450/giờ, câu nói ≈ 27/giờ (gồm đáp chat), thẻ activity ≈ 95/giờ.

**Test (nguyên văn):** `# tests 46` / `# pass 46` / `# fail 0`

## Cần thêm động tác (cây đang dùng act gần nhất)
ngồi viết / ngồi đọc / ngồi uống trà (act khi đang ngồi làm Nana đứng dậy), trở mình khi ngủ, mở/gấp sổ, lật trang,
thái rau, nhào bột, rót nước, kéo nước giếng (đang dùng home_crank), khâu/đan/quấn len, hái hoa, cầm chổi, khoe đồ, hát, câu cá.

## Đã biết nhưng chưa sửa
- Test cũ "mock loop": máy này không có mp3 trong `music/` nên phần nhạc bị bỏ qua (có ghi diagnostic); máy GPU có mp3 thì chạy đủ.
- Mô phỏng coi đi bộ 6 s; đi xa thật (tới 45 s) thì khoảng giữa 2 lệnh dài hơn 15 s (nhưng là đang đi, không đứng).
- `sit_chair` chỉ ngồi được gần ghế thật (4 m); act kế tiếp làm Nana đứng dậy — cần nhân vật mới / động tác ngồi.
- Câu nói trong cây là câu mẫu (chọn ngẫu nhiên); AI chỉ viết câu mở/đóng việc. Dự án nhiều ngày: chỉ gắn vào "tưới vườn buổi sáng".
- Chưa chạy với khoá API thật, GPU, stream (phiên chính chạy). Giá Sonnet trong config là ước.

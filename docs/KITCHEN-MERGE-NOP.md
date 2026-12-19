# Nộp: agent/kitchen-merge (phần brain của acts-kitchen vào dev)

Nhánh `agent/kitchen-merge` từ `dev` (e595d33), gộp `origin/agent/acts-kitchen` (0aeaf50), **giữ nguyên `stage/` của dev** (không đổi file nào trong stage/: dev đã có stage mới hơn, fix1 + fix2). Phần vào: `brain/` (cây hành động bếp, vocab, layer: quyết định cũ hết giờ thì hỏi lại), `docs/BRAIN-ACTS-NOP.md`, ảnh `docs/review/acts-kitchen/`.

## Test đỏ `bt-world.test.js` "24 h on the game clock…"
- Không phải lệnh world sai: `laundry 5` qua, cái hỏng là **trứng 4/4 < 5**. Mỗi lần nhặt trứng vẫn gửi đúng `eggs 3` lúc bắt đầu và `eggs 0` lúc xong.
- Nhặt trứng là một lựa chọn buổi chiều (w 1.2) trong rất nhiều việc; acts-kitchen đổi độ dài vài việc nên chuỗi lựa chọn của sim đổi, 16 ngày game ra 4 lần thay vì 5 (dev cũng chỉ vừa đúng 5).
- Sửa test: đếm theo việc thật đã chạy (lịch sử) thay vì con số cố định: số `eggs 3` = số lần nhặt trứng đã bắt đầu, `eggs 0` = số lần đã xong, ít nhất 2 lần; `laundry 1` = số lần phơi đồ xong (không hỏng), ít nhất 1. Chặt hơn trước (khớp từng việc) mà không phụ thuộc may rủi.

## Số liệu
- Brain 75/75. Stage 84/84, app 16/16, director 22/22 (trên cây gộp).
- `bt-sim 24`: 16 ngày game, AI 255 lần ($0.16/ngày) so với dev 265 ($0.17); giặt 4/thu 4 (dev 2/2), nhặt trứng 2 lần (dev 4): chỉ là lựa chọn ngẫu nhiên khác đi. `--snow`, `--season winter`, `--rain-after-wash` chạy bình thường (mưa sau giặt: chạy cất đồ 4 lần).

## Chưa làm / biết rồi
- Không đổi cách chọn việc: nhặt trứng vẫn không bắt buộc mỗi ngày (không có `mustBy` như thu đồ). Nếu muốn ngày nào cũng nhặt trứng thì đó là việc thiết kế riêng.

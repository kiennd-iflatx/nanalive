# Kế hoạch: Nana "làm ra đồ vật" cho mọi thể loại (ghi chú chốt 19-12)

## Đã chốt với chủ nhân
- Live học theo video "cozy / làm đồ" đang hot: đẹp, dễ hiểu, tắt tiếng vẫn theo được, và làm hơn vì có live và AI (người xem nhờ, bình chọn, dự án dài ngày, Nana nhớ).
- **Một khung chung "Dự án làm ra một thứ"** cho mọi thể loại: vật liệu + dụng cụ + các bước (động từ → động tác) + thành phẩm nhiều giai đoạn. Thể loại mới = thêm dữ liệu.
- **Thành phẩm để lại trong nhà Nana** nếu hợp: đồ dùng và trang trí ở lại; đồ ăn có hạn; có giới hạn chỗ; không chắn đường.
- Trí nhớ: nhớ chi tiết theo số ngày cấu hình (bắt đầu 1 ngày), đo độ phình. Vector để sau (`MEMORY-DEV.md` cất sẵn, chưa giao).

## Chia việc
| Ai | Việc |
|---|---|
| **Dev ngoài** (gói `CRAFT-DEV.md`, nhánh `agent/nana-craft`) | `crafts.json` (động từ, dụng cụ, thể loại, thành phẩm); 10 động tác + 10 đồ cầm; 12 hình giai đoạn của 4 thành phẩm; đặt thành phẩm ở chỗ làm; lớp chữ trên video (bảng 4 kiểu, phụ đề, thẻ "30 phút sau", màn khoe); craft-lab; bộ não: chuẩn hoá hiểu biết, kế hoạch phát lệnh `board/stage/skip/keep`, để lại trong nhà, test. May vá chỉ bằng dữ liệu |
| **Máy này** (sau khi dev nộp) | Server: nhận và kiểm các lệnh `board/stage/keep/skip`, chuyển cho máy quay, **lưu đồ để lại** (DB), khách cùng thấy, cho phép act mới, kiểm `crafts.json`; gộp, chạy 3600, chạy API thật |
| **Máy này (ngay, không chờ dev)** | Gộp lớp diễn (đang chạy); sửa ghế; 4 lỗi hình phát (chữ tiếng Anh, máy quay quá gần + viền đen dày, bảng Google Dịch, hạt phim); trí nhớ theo số ngày |

## Thứ tự
1. Bản live đầu: lớp diễn + phát video NVENC + sửa ghế. Chủ nhân xem và đánh giá.
2. Dev làm gói CRAFT (một gói trọn), cùng lúc máy này làm trí nhớ theo ngày và 4 lỗi hình.
3. Dev nộp → máy này làm server + gộp → chủ nhân xem nấu ăn, làm vườn, đồ gỗ, may vá trên live.
4. Sau đó mới tính: giọng nói (TTS), tự cắt Shorts, bình chọn, đọc chat YouTube.

## Còn chờ chủ nhân
- Duyệt gói `CRAFT-DEV.md` trước khi push cho dev.

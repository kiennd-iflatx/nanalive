# Nana Live v2: kế hoạch (chờ chủ nhân duyệt)

## Đã chốt
- **Tách riêng hoàn toàn khỏi game.** App Nana Live nằm trong `nana-live`. Code cần thì **chép** sang, không dùng chung. Sau đó gỡ phần Nana khỏi game.
- **Ngoại hình A:** khối vuông như game nhưng **đẹp như ảnh Gemini** (mặt chi tiết, biểu cảm, ánh sáng ấm, bóng mềm) + **bộ xương người chuẩn** để dùng kho động tác có sẵn (Mixamo). Diễn phải hơn game thường.
- **Nhịp chậm**, hợp nhạc chill. Máy quay là camera ảo, đặt ở đâu cũng được, miễn video đẹp.
- **Bộ não = bản đồ diễn xuất (cây hành vi, Behavior3).** Bản đồ chạy phần diễn từng giây, không tốn token. AI chỉ quyết ở các nút chọn (làm gì tiếp, ưu tiên gì, nói gì). Tác nhân mới (chat, khách, mưa) chen vào theo mức ưu tiên.
- Nhà và map làm lại, nhưng phần nào chưa gấp thì để sau.

## Nhịp chậm ≠ đứng yên (chủ nhân nhấn mạnh)
Chậm là **máy quay và nhịp cắt** chậm, còn **Nana luôn đang làm gì đó**. Mỗi việc là một chuỗi cử động nhỏ nối nhau, không có động tác nào lặp quá 10–15 s. Ví dụ "viết nhật ký":
ngồi xuống → mở sổ → chấm bút → viết vài dòng → dừng nghĩ, nhìn ra cửa sổ → mỉm cười → viết tiếp → nhấp trà → lật trang → vươn vai → gấp sổ, đặt lên kệ.
Mỗi việc trong bản đồ diễn xuất phải có danh sách cử động như vậy (dữ liệu), chạy xen ngẫu nhiên. Cử động lấy từ kho động tác của nhân vật A.

## Ai làm gì
| Ai | Việc |
|---|---|
| **Đệ tử (máy này)** | Tách app; **thiết kế máy quay**; bộ não bản đồ diễn xuất; phát video; gỡ phần Nana khỏi game |
| **Dev ngoài, việc 1 (gấp)** | Nhân vật A: Nana khối vuông đẹp như ảnh Gemini, bộ xương chuẩn, nạp và trộn động tác Mixamo (đi, đứng thở, ngồi, nấu, quét, tưới, cúi nhặt, cho gà ăn, đọc, viết, vẫy, múa, khoe đồ…), chuyển tiếp mượt, mặt nhiều biểu cảm, đồ cầm tay. Trang thử nhân vật |
| **Dev ngoài, việc 2 (sau việc 1)** | Thiết kế lại nhà chính và sân, làm như phim trường: phòng rộng cho máy quay, bếp, bàn làm đồ, vườn, chuồng gà, hiên; mô tả bằng dữ liệu |
| Để sau | Gói "làm ra đồ vật" (CRAFT-DEV, đã có mẫu UI), trí nhớ theo ngày, chuyến đi Sở Thú, giọng nói |

## Thứ tự (gấp trước)
1. **Tách app** (đệ tử): Nana Live chạy riêng với nhà hiện tại chép sang, Nana hiện tại chép sang, thân Nana chạy trong app, phát video như bây giờ, trang thử :7790. Không cần server game.
2. **Máy quay mới** (đệ tử): theo mục dưới.
3. **Bộ não bản đồ diễn xuất** (đệ tử): Behavior3. Các nhánh theo ưu tiên: an toàn > đáp chat > chào khách > lời nhờ > phản ứng thời tiết/thú > việc đang làm > sinh hoạt nền. Mỗi việc là một cây con chạy mượt không cần AI; AI chọn việc tiếp và câu nói.
4. Song song: **dev ngoài làm nhân vật A**. Xong thì gắn vào app.
5. Dev ngoài làm **nhà mới**. Xong thì gắn vào, đặt máy quay cho nhà mới.
6. Gỡ phần Nana khỏi game (`resident`, `live-view`, `?stream=1`); deploy khi chủ nhân nói.

## Thiết kế máy quay (đệ tử làm)
**Tinh thần:** phim chậm kiểu slow living / Lý Tử Thất: để người xem cảm, không giải thích. Máy như người quay phim đứng xa, kiên nhẫn.

1. **Khi Nana làm việc bằng tay, máy phải thấy tay và việc đang làm** (không phải luôn soi mặt). Góc được dùng: ngang hông, chéo trước, từ trên xuống vào tay/nồi/luống rau, cảnh rộng xa (Nana nhỏ trong khung cảnh), qua cửa sổ nhìn vào. **Không đứng sau lưng lâu khi Nana làm việc tại chỗ.** Sau lưng chỉ dùng ngắn khi hợp cảnh: Nana đi xa dần vào khung cảnh, đứng ở hiên ngắm mưa.
2. **Cỡ cảnh (nhịp chậm):**
   - **Toàn cảnh** (nhà, vườn, trời): mở đầu mỗi việc, đổi giờ trong ngày. 15–25 s, máy trôi rất chậm.
   - **Rộng:** thấy cả người và chỗ làm. Cảnh chính. 25–60 s, đẩy hoặc lia rất chậm.
   - **Trung:** nửa người trên, chéo trước mặt. Khi làm việc có tay. 20–40 s.
   - **Cận tay / vật:** nồi bốc khói, nước tưới, kim chỉ, quả hái. 8–15 s. Đây là cảnh "đẹp" nhất của slow living.
   - Không cận đầu kiểu phỏng vấn.
3. **Cắt cảnh theo nhịp nhạc:** cắt hoặc hoà cảnh (dissolve 1–2 s) **trúng đầu ô nhịp** của bài đang phát. Không cắt khi Nana đang nói dở.
4. **Bố cục:** Nana ở đường một phần ba, chừa chỗ phía Nana nhìn hoặc đi tới, khoảng trống trên đầu vừa phải, đường chân trời không cắt ngang đầu.
5. **Né vật cản:** máy không đặt sau tường hay đồ. Nếu bị che thì tự dịch hoặc chọn góc khác.
6. **Chuyển chỗ:** Nana đi từ bếp ra vườn thì máy bám nhẹ hoặc cắt sang cảnh rộng chỗ mới chờ Nana bước vào khung.
7. **Theo giờ trong ngày:** sáng thì ánh nắng xiên, khói bếp; chiều vàng; tối đèn ấm trong nhà, cảnh cửa sổ.
8. **Dữ liệu, không code cứng:** mỗi loại việc (nấu, tưới, cho gà ăn, đọc, may…) có **một "kịch bản máy quay"** bằng dữ liệu: cảnh mở → rộng → trung → cận tay → rộng. Máy quay chọn trong đó theo luật trên.
9. Không viền đen, không hạt phim. Màu ấm, dịu, tương phản nhẹ.

## Kiểm thế nào (trước khi báo chủ nhân)
- Đệ tử tự xem video 10 phút: không đoạn nào quá 30 s đứng một động tác, không cảnh nào nhìn lưng khi làm việc, không cảnh bị tường che.
- Gõ "múa đi" ở trang :7790: trong 5 s Nana phản ứng.
- Đo token: phần diễn không gọi AI. AI chỉ gọi khi chọn việc hoặc đáp chat. Ghi số tiền mỗi giờ.

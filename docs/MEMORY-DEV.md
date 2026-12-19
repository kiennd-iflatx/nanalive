# Nana: trí nhớ lớn dần, không bao giờ gửi cả trí nhớ lên API (yêu cầu cho dev)

Làm cùng `SCENES-DEV.md`, trên cùng nhánh `agent/nana-scenes` (hoặc nhánh riêng `agent/nana-memory`).

## Vấn đề hiện tại (`src/memory.js`)

Trí nhớ đang bị **cắt cụt**: tối đa 40 người quen, mỗi người 5 điều, 12 ghi chú về nhà, 3 ngày tóm tắt gần nhất.
Số token gửi lên không tăng, nhưng chuyện cũ mất hẳn. Chủ muốn Nana **nhớ mãi và nhớ nhiều dần** theo năm tháng,
trong khi mỗi lần gọi API vẫn chỉ gửi một phần nhỏ, cỡ cố định.

## Mục tiêu (đo được)

1. Không xoá gì. Mọi chuyện đã qua đều lưu lại và tìm lại được: người xem, cuộc trò chuyện, việc đã làm, công thức, chuyện trong game.
2. Mỗi lần gọi API, phần trí nhớ gửi kèm **≤ 1.500 token** (đặt trong `config.json`), dù trí nhớ có 10 người hay 100.000 người.
3. Lấy ra **đúng thứ liên quan**: ai đang chat, đang nói chuyện gì, đang làm việc gì, giờ nào, mùa nào.
4. **Tìm kiếm chạy trên máy nhà, miễn phí:** không gọi API nhúng (embedding) trả tiền. Máy có GPU RTX 4070 và 24 nhân.
5. Nana nhớ như người: chuyện quan trọng, nhắc nhiều, gần đây thì dễ nhớ. Chuyện vặt lâu ngày thì mờ dần, nhưng **có ai nhắc là nhớ lại được**.

## Thiết kế: 4 tầng (theo MemGPT/Letta, Generative Agents, Mem0)

| Tầng | Chứa gì | Gửi lên API? | Cỡ |
|---|---|---|---|
| **Lõi** | Nana là ai, nhà có gì, dự án đang làm, 5–10 điều quan trọng nhất | Luôn gửi, có cache | Cố định, ~800 token |
| **Hôm nay** | Tóm tắt ngắn những gì đã xảy ra từ sáng | Luôn gửi | ≤ 300 token |
| **Kho chuyện** (episodic) | Mọi sự kiện, cuộc trò chuyện, việc đã làm. Mỗi mục có: thời gian, ai, chuyện gì, cảm xúc, **độ quan trọng 1–10**, số lần được nhắc lại | Chỉ gửi vài mục **được tìm ra** | Không giới hạn |
| **Kho hiểu biết** (semantic) | Hồ sơ từng người xem (tên, sở thích, chuyện đã kể, lần cuối gặp), công thức, cách làm, sự thật về game | Chỉ gửi phần **được tìm ra** | Không giới hạn |

### Tìm ra cái gì (mỗi lần gọi)
- **Theo người:** ai đang chat thì lấy hồ sơ người đó, cộng 2–3 chuyện gần nhất với họ.
- **Theo nội dung:** tìm trong kho chuyện và kho hiểu biết những mục giống câu chat hoặc việc đang làm.
  Dùng **tìm từ khoá** (SQLite FTS5, có tách dấu tiếng Việt) **cộng với tìm theo nghĩa** (vector từ một model nhúng nhỏ chạy cục bộ, đa ngôn ngữ, hiểu tiếng Việt; chạy được bằng CPU, có GPU thì nhanh hơn). Lưu trong SQLite (ví dụ `sqlite-vec`) hoặc LanceDB: một file, không cần máy chủ.
- **Chấm điểm** mỗi mục = mới gần đây × độ quan trọng × độ liên quan, + điểm cộng nếu đã được nhắc lại nhiều lần. Lấy từ trên xuống cho tới khi hết ngân sách token.
- Không tìm thấy gì liên quan thì không gửi gì thêm. Nana được phép nói "để Nana nhớ xem…", hoặc hỏi lại người xem.

### Ghi vào
- Sau mỗi lần gọi AI, ghi các sự kiện vào kho chuyện. Độ quan trọng: lần gọi AI đó tự chấm luôn, không tốn thêm lần gọi nào.
- **Ngẫm đêm** (đã có, Sonnet): gộp các chuyện vặt trong ngày thành vài mục tóm tắt; cập nhật hồ sơ người xem; nâng chuyện quan trọng lên tầng Lõi, đưa chuyện hết quan trọng xuống. **Không xoá**: bản gốc vẫn nằm trong kho, chỉ có điểm thấp đi.
- Cuối tuần, cuối tháng: tóm tắt tuần và tháng ("tháng 12 Nana trồng xong vườn bí, Bin hay ghé…") để trả lời được câu "hồi trước…".

### An toàn và riêng tư
- Chỉ nhớ thứ người xem tự nói công khai trong chat. Không lưu thông tin nhạy cảm (đã có `safety.factIsSafe`; áp cho cả kho).
- Người xem bảo "quên mình đi" thì xoá hồ sơ người đó và các chuyện gắn với họ. Có lệnh cho chủ chạy tay.
- Sao lưu kho mỗi ngày (đã có thư mục `data/backup`).

## Bàn giao

1. `src/memory/` (thay `memory.js`): `store.js` (SQLite: chuyện, hiểu biết, vector), `embed.js` (model nhúng cục bộ, tự tải lần đầu, ghi rõ tên model và dung lượng trong NOP), `recall.js` (tìm và chấm điểm, cắt theo ngân sách token), `consolidate.js` (ngẫm đêm, tóm tắt tuần và tháng).
2. Chuyển dữ liệu cũ (people/home/projects/wishes/journal) sang kho mới, không mất gì.
3. Test (`node --test`, không cần mạng và khoá; model nhúng có bản giả cho test):
   - 10.000 chuyện giả, 1.000 người xem giả → phần trí nhớ mỗi lần gọi ≤ ngân sách, thời gian tìm < 50 ms;
   - "Bin" quay lại sau 30 ngày → hồ sơ Bin và chuyện làm bánh với Bin được lấy ra;
   - hỏi "Nana còn nhớ món bánh hôm trước không?" → tìm ra chuyện làm bánh;
   - "quên mình đi" → không còn tìm ra người đó.
4. `MEMORY-NOP.md`: số đo (token mỗi lần gọi, thời gian tìm, dung lượng kho sau 10.000 chuyện, RAM, model nhúng dùng gì).

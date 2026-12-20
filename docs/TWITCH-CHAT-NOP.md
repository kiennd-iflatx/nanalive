# TWITCH-CHAT: đọc chat Twitch vào brain — NOP

Nhánh `agent/twitch-chat`, từ `dev` 6dc9749. Chỉ brain + test node. Không đụng app/stage/director/stream/music/persona.
Theo việc giao trên PR #1 (comment 7888879983). **Chỉ đọc**: Nana không gửi gì vào chat Twitch. Không cần khoá, không
cần đăng nhập.

## Kết quả

- `TZ=Asia/Ho_Chi_Minh NANA_TEST_PORT=0 npm run brain:test`: **261/261 đạt** (dev 254 + 7 test mới).
- Test YouTube vẫn 9/9 sau khi tách phần chung.
- `node --test brain/test/twitch-chat.test.js`: 7/7, ~3 s, **không gọi mạng**. Server IRC giả dùng `ws`, gói đã có sẵn
  trong `brain/node_modules`, đi kèm socket.io.
- Mặc định **tắt** (`twitch.enabled: false`, `twitch.channel: null`).
- Tiền AI: module không gọi mô hình. Nhưng chat Twitch đi vào brain như chat :7790, nên Nana trả lời tốn tiền như mọi chat
  (xem phần theo dõi).

## Cách chạy

Module mới `brain/src/twitch-chat.js`, tạo trong `brain/src/main.js` (`brain.twitch`). Phần chung với YouTube tách ra
`brain/src/platform-chat.js`: `uid` băm, tên trùng thêm dấu ·xx, tạo sự kiện chat/donate. YouTube dùng lại, hành vi y như
cũ.

- **Kết nối**
  - WebSocket `wss://irc-ws.chat.twitch.tv:443` (WebSocket có sẵn của Node 22, không thêm gói).
  - Gửi: `CAP REQ :twitch.tv/tags twitch.tv/commands` (tài liệu Twitch: muốn tags phải xin cả commands), `PASS SCHMOOPIIE`,
    `NICK justinfan<số ngẫu nhiên>`, `JOIN #<kênh>`.
  - **Lưu ý:** tài liệu chính thức của Twitch chỉ mô tả cách đăng nhập bằng token, và khuyên dùng EventSub thay IRC. Cách
    ẩn danh `justinfan` là cách cộng đồng (tmi.js…) dùng lâu nay để chỉ đọc, chưa có xác nhận chính thức từ Twitch.
- **Mỗi PRIVMSG** thành sự kiện chat giống YouTube / :7790:
  - `{from: display-name, text, src: 'twitch', uid ('tw-' + user-id băm), lang, isOwner (chủ kênh), isModerator}`;
  - qua đường an toàn / chữ tục của brain;
  - chữ emote (Kappa…) bị bỏ theo vị trí trong tag `emotes`, đếm theo ký tự Unicode nên emoji đứng trước không làm lệch;
  - dòng chỉ có emote: chỉ hiện trên feed :7790, không vào Nana;
  - mỗi dòng giữ 2 s, bị xoá trong lúc đó (`CLEARMSG`, `CLEARCHAT`) thì không tới Nana.
- **Chat dồn dập** (lúc raid):
  - tối đa `ratePerSec` = 2 dòng/giây vào brain (`burst` 5), hàng chờ tối đa 20 dòng, dòng mới nhất được giữ;
  - dòng tràn vẫn hiện trên feed :7790 nên chủ nhân thấy đủ;
  - brain gom đám đông bằng logic phòng đông đã có.
- **Raid** (`USERNOTICE msg-id=raid`): Nana nói câu chào, dòng to tiếng Anh, ví dụ "Welcome raiders from CozyStreamer!
  Come on in!" (3 câu thay nhau), mặt vui. Tên kênh raid qua kiểm tra an toàn.
- **Bits và sub** thành `donate` **chỉ khi `donate.enabled`** (hiện tắt). Tắt thì ghi log rồi bỏ. Quy ra USD:
  - 1 bit = 0,01 USD;
  - sub theo gói: 1000 = 4,99; 2000 = 9,99; 3000 = 24,99; Prime không tính tiền;
  - tặng nhiều sub = số sub × giá;
  - chữ "Cheer500" không bị đọc lên.
- **Giữ kết nối**: trả `PONG` cho `PING`. `RECONNECT` thì nối lại ngay. Mất kết nối hoặc 6 phút im lặng thì nối lại, chờ tăng
  dần 1, 2, 4 … tối đa 60 s.
- **Trang :7790**: dòng Twitch có dấu tím **TW**.
- **`/health`** có thêm `twitch: {on, connected, channel, msgsToday, queued, dropped, raids, reconnects, lastError}`.

## Các bước cho chủ nhân

1. `brain/config.json`, mục `twitch`: `"enabled": true, "channel": "<tên kênh Twitch, chữ thường, không có #>"`.
2. Khởi động lại brain (skill `nana-ops`). Log có dòng `twitch: joined #<kênh>`.
3. Vào kênh Twitch gõ thử một dòng. Trên :7790 thấy dòng có dấu **TW** và Nana trả lời.

## Theo dõi khi thử tải

- `/health` → `twitch`:
  - `connected: true`;
  - `msgsToday`: số dòng đã vào Nana;
  - `queued` và `dropped`: dòng chờ và dòng chỉ lên feed khi chat dồn;
  - `reconnects`: nếu tăng liên tục là mạng chập chờn hoặc Twitch chặn;
  - `lastError`.
- `/health` → `costToday`: **tiền AI thật**. Phòng vắng thì mỗi dòng chat có thể đi qua mô hình trả lời; phòng đông thì
  phần lớn trả lời bằng code. Nên xem `costToday` trước và sau buổi thử.
- Nếu Nana bị ngợp: giảm `twitch.ratePerSec`, ví dụ 1. Dòng tràn vẫn hiện trên :7790.

## Test mới (`brain/test/twitch-chat.test.js`, 7 test, server IRC giả)

1. Đọc dòng IRC: tags và ký tự thoát (`\s`, `\:`, `\\`, `\` lẻ cuối), prefix, lệnh, phần chữ có dấu `:`; bỏ emote đúng vị
   trí khi có emoji đứng trước.
2. Tắt / không có kênh: không kết nối.
3. Vào kênh ẩn danh:
   - gửi `CAP REQ`, `NICK justinfan…`, `JOIN #nanachill` (chữ thường), không bao giờ gửi `PRIVMSG`;
   - `PING` → `PONG`;
   - sự kiện đúng hình, có emoji, có tiếng Việt;
   - chủ kênh và mod được đánh dấu;
   - dòng chỉ có emote chỉ lên feed;
   - dòng bị `CLEARMSG` không tới Nana.
4. Chat dồn 60 dòng: không quá `ratePerSec` mỗi giây, đúng thứ tự; dòng tràn (≥ 40) đều có trên feed.
5. Đứt kết nối: nối lại và vào kênh lại. `RECONNECT`: nối lại ngay. Dòng sau đó vẫn tới.
6. Bits 500, resub, tặng 5 sub:
   - tắt donate: không có `donate`, ghi log;
   - bật donate: 5 USD, 4,99 USD, 24,95 USD;
   - chữ "Cheer500" không vào câu chat.
7. Vào brain thật (sim): raid có câu chào tiếng Anh, dòng Twitch lên feed với `src: 'twitch'`, trang có dấu TW, `/health`
   đúng.

## Đổi trong code cũ

- `brain/src/platform-chat.js` (mới): phần chung. `brain/src/youtube-chat.js` dùng lại (`hashUid` vẫn như cũ).
- `brain/src/protocol.js`: chat có `src` `youtube` hoặc `twitch` (`CHAT_SRC`); `DONATE_SRC` thêm `twitch`.
- `brain/src/feed.js`: giữ `src` twitch. `brain/src/server.js`: dấu TW, `/health.twitch`.
- `brain/src/main.js`: tạo và dừng `brain.twitch`. `brain/config.json`: mục `twitch` (tắt).

## Chưa làm / vấn đề biết

- **Chưa thử với Twitch thật** (không gọi mạng ở đây). Lần bật đầu tiên sẽ xác nhận đăng nhập ẩn danh.
- Đăng nhập ẩn danh không có trong tài liệu chính thức. Nếu Twitch bỏ cách này thì phải chuyển sang token + EventSub (cần
  tài khoản và khoá, là việc sau).
- Câu chào raid đang nằm trong code (3 câu), chưa đưa vào file dữ liệu dòng thoại.
- Giá sub quy USD là giá niêm yết, không phải tiền thật về tay. Chỉ dùng để chọn mức màn cảm ơn khi bật donate.
- Brain vẫn nhớ người xem theo tên hiển thị. `uid` đi kèm sự kiện (giống YouTube).

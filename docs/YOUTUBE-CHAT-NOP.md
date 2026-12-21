# YOUTUBE-CHAT: đọc chat YouTube live vào brain — NOP

Nhánh `agent/youtube-chat`, từ `dev` b31b092. Chỉ brain + test node. Không đụng app/stage/director/stream/music/persona.
Theo việc giao trên PR #1 (comment 7886952443). **Chỉ đọc**: không ghi gì lên YouTube, không dùng OAuth, không đụng kênh.

## Kết quả

- `TZ=Asia/Ho_Chi_Minh NANA_TEST_PORT=0 npm run brain:test`: **250/250 đạt** (dev 241 + 9 test mới).
- `node --test brain/test/youtube-chat.test.js`: 9/9, chạy 5 lần liền đều đạt, khoảng 1,2 s, **không gọi mạng** (server YouTube giả
  bằng node http).
- Mặc định **tắt** (`youtube.enabled: false`). Khi tắt thì không có gì chạy, không gọi mạng.
- Tiền AI: không thêm. Chat YouTube đi vào brain như chat :7790.

## Cách chạy

Module mới `brain/src/youtube-chat.js`, tạo trong `brain/src/main.js` (`brain.youtube`), khoá `YT_API_KEY` lấy từ `.env`
qua `loadEnvFile()`.

1. **Tìm live**
   - `youtube.videoId` có giá trị: gọi `videos.list` (1 đơn vị) để lấy `activeLiveChatId`. Dùng khi thử bằng live **Không
     công khai**.
   - Không có `videoId`: lấy theo kênh `youtube.channelId` (đã điền UCvXcblJntElEchHUYbKpbgw):
     - danh sách video tải lên của kênh (`playlistItems.list` 1 đơn vị + `videos.list` 1 đơn vị), mỗi 2 phút khi chưa thấy live;
     - thỉnh thoảng (10 phút một lần, tối đa 24 lần/ngày) gọi thêm `search.list eventType=live` phòng khi danh sách tải lên
       chậm cập nhật.
2. **Đọc chat**
   - Dùng `liveChatMessages.streamList` (GET `/youtube/v3/liveChat/messages/stream`). Đây là luồng server: mỗi lần mở chỉ
     ~10 giây, 5 đơn vị một lần.
   - Gọi lại liên tục với `nextPageToken` cuối cùng nên **không mất tin, không lặp tin**. Id tin cũng được nhớ để lọc trùng.
   - Phản hồi được đọc dần từng object (mảng JSON chảy dần; NDJSON và SSE cũng đọc được).
   - Chế độ `youtube.mode: "list"` dùng `liveChatMessages.list` (5 đơn vị) và chờ đúng `pollingIntervalMillis`.
3. **Ngân sách quota**
   - Các lần gọi được giãn ra để phần dành cho chat (`quotaPerDay × chatShare`, mặc định 10.000 × 0,85 = 8.500) dùng vừa đủ
     tới nửa đêm giờ Thái Bình Dương (lúc quota reset, khoảng 14–15 giờ chiều Việt Nam).
   - Còn ít thì đọc thưa hơn. Hết thì chờ tới lúc reset.
4. **Mỗi tin chữ** thành sự kiện chat giống hệt đường :7790:
   - `{from, text (≤ 140 ký tự), src: 'youtube', uid, lang}`, thêm `isOwner` / `isModerator`;
   - `uid` = mã kênh của người gõ, băm (`yt-` + 16 ký tự hex), không lộ mã kênh. Hai người trùng tên thì người sau thành
     "Bin ·3f" để trí nhớ theo người không lẫn;
   - qua đường an toàn / chữ tục của brain như mọi tin chat;
   - bỏ: tin bị xoá (mỗi tin giữ lại 3 s, xoá trong lúc đó là không tới brain), tin trước lúc brain khởi động hơn 60 s
     (khỏi trả lời lại chat cũ sau khi khởi động lại), tin cũ hơn 5 phút.
5. **Super Chat / Super Sticker / thành viên mới, mốc thành viên, tặng thành viên**: thành sự kiện `donate {from, amount,
   currency, text, src:'youtube'}`, **chỉ khi `donate.enabled`** (hiện đang tắt). Khi tắt thì ghi log rồi bỏ.
6. **Trang :7790**: tin YouTube hiện trong ô chat với dấu đỏ nhỏ **YT** (feed có thêm `src: 'youtube'`).
7. **`/health`** có thêm `youtube: {on, state, liveChatId, videoId, connected, msgsToday, quotaUsedToday, quotaChat,
   quotaFind, lastError}`. `state` là một trong: `off`, `searching`, `connected`, `paused`, `budget`.
8. **Lỗi**
   - Lỗi thường: chờ lại tăng dần 2, 4, 8 … tối đa 300 s.
   - `quotaExceeded`: dừng tới nửa đêm giờ Thái Bình Dương.
   - Live kết thúc (`offlineAt`, `chatEndedEvent`, `liveChatEnded`, `liveChatNotFound`): quay lại tìm live.
9. **Khoá**
   - Gửi bằng header `x-goog-api-key`, không bao giờ nằm trong URL.
   - Mọi dòng log đi qua hàm che khoá (`***`), kể cả thông báo lỗi Google trả về.
   - Không in khoá ra `/health`.

## Quota một ngày (theo bảng quota hiện tại của Google)

Trang "Quota Calculator" của Google hiện ghi:
- `liveChatMessages.streamList` và `list`: 5 đơn vị một lần;
- `videos.list`, `playlistItems.list`: 1 đơn vị;
- `search.list`: 1 đơn vị một lần, có hạn mức riêng 100 lần/ngày (việc giao ghi 100 đơn vị; nếu Google tính 100 thì sửa
  `youtube.costs.search` thành 100, ngân sách tìm vẫn đủ vì chỉ tối đa 24 lần/ngày).

| Tình huống | Dùng mỗi ngày |
|---|---|
| Đọc chat, live 24/7 | 8.500 đơn vị (cả phần chat): khoảng 1.700 lần đọc, **cứ ~50 giây một lần**, mỗi lần nhận tin của ~10 s mở luồng + tin dồn từ lúc trước (không mất tin) |
| Chưa có live, tìm theo kênh | ~1.440 (2 đơn vị mỗi 2 phút) + tối đa 24 lần tìm |
| Có `videoId` | 1 đơn vị mỗi 2 phút khi chưa thấy live |

**Điểm cần biết:** với 10.000 đơn vị/ngày và live 24/7, Nana thấy tin chat **chậm tới khoảng 50 giây**, vì mỗi lần gọi 5
đơn vị và luồng chỉ mở ~10 s. Muốn gần tức thì thì xin Google tăng quota (miễn phí, đơn "YouTube API Services: Audit and
Quota Extension" trong Google Cloud). Có quota mới thì sửa `youtube.quotaPerDay` theo đúng số đó. Ví dụ 50.000/ngày thì
khoảng 10 s một lần, gần như liên tục.

## Các bước cho chủ nhân

1. Vào Google Cloud Console (console.cloud.google.com) bằng tài khoản Google của chủ nhân, tạo project mới, ví dụ `nana-live`.
2. **APIs & Services → Library**: tìm **YouTube Data API v3**, bấm **Enable**.
3. **APIs & Services → Credentials → Create credentials → API key**. Rồi bấm vào khoá vừa tạo, phần **API restrictions**
   chọn **Restrict key**, chỉ tick **YouTube Data API v3**, Save.
   - Có thể thêm **Application restrictions → IP addresses** bằng IP công khai của máy stream. Nếu IP nhà đổi thì khoá sẽ
     bị từ chối, khi đó bỏ giới hạn IP hoặc sửa IP.
4. Mở file `.env` của nana-live (`/home/kiennd/Xhouse_proj/nana-live/.env`), thêm một dòng `YT_API_KEY=<khoá>`. Đệ tử
   không đọc file này.
5. `brain/config.json`: `"youtube": { "enabled": true, ... }`. `channelId` đã điền sẵn. Khởi động lại brain (skill
   `nana-ops`).
6. **Thử bằng live Không công khai (Unlisted), không phải Riêng tư (Private)**: chat của live Riêng tư cần OAuth, khoá API
   không đọc được.
   - Mở live Không công khai trong YouTube Studio, lấy id video (phần sau `watch?v=` hoặc `youtu.be/`), ghi vào
     `youtube.videoId`, khởi động lại brain.
   - Gõ thử trong chat YouTube. Trên :7790 sẽ thấy dòng có dấu **YT** và Nana trả lời. `/health` có
     `youtube.connected: true` và `msgsToday` tăng.
7. Thử xong thì để `youtube.videoId: null`: brain tự tìm live công khai của kênh.

## Test mới (`brain/test/youtube-chat.test.js`, 9 test, server YouTube giả)

1. Bộ đọc luồng JSON: mảng JSON đến từng mẩu, NDJSON, SSE, chuỗi có dấu ngoặc; ngày và nửa đêm giờ Thái Bình Dương;
   `uid` băm ổn định.
2. Tắt / thiếu khoá / thiếu kênh: không chạy, không gọi mạng.
3. streamList tìm qua danh sách tải lên của kênh, đúng hình sự kiện, bỏ tin cũ và tin bị xoá, đánh dấu chủ kênh, phân biệt hai
   người trùng tên; không gọi search khi danh sách tải lên đã thấy.
4. Đứt kết nối giữa luồng: lần sau tiếp tục từ `p4`, đủ 14 tin, đúng thứ tự, không trùng; đếm quota đúng
   (5 × số lần đọc + 1 × videos.list); khoá không bao giờ có trong URL.
5. Chế độ list: chờ đúng `pollingIntervalMillis`; ngân sách còn ít thì đọc thưa hơn (đúng công thức).
6. `quotaExceeded`: dừng tới nửa đêm giờ Thái Bình Dương, không gọi thêm. Khoá có trong thông báo lỗi của server giả nhưng
   **không xuất hiện trong dòng log nào** và cả `/health`. Lỗi thường thì chờ 2, 4, 8, 16 s.
7. Super Chat (5 USD), Super Sticker, thành viên mới: thành `donate` chỉ khi `donate.enabled`, tắt thì bỏ và ghi log.
8. Live kết thúc (`offlineAt`): quay lại tìm; live mới chưa có trong danh sách tải lên thì `search.list` tìm ra và đọc tiếp.
9. Vào brain thật (sim): tin YouTube thành chat của người xem, Nana trả lời, feed :7790 có `src: 'youtube'`, trang có dấu YT.

## Đổi trong code cũ

- `brain/src/protocol.js`: chat có `src: 'youtube'` thì giữ thêm `uid`, `lang`, `isOwner`, `isModerator` (đã kiểm định
  dạng).
- `brain/src/feed.js` + `brain/src/brain.js`: dòng feed có `src`. `brain/src/server.js`: dấu YT trên trang :7790,
  `/health.youtube`.
- `brain/src/config.js`: `loadEnvFile` lấy thêm `YT_API_KEY`. `brain/src/main.js`: tạo và dừng `brain.youtube`.
- `brain/config.json`: mục `youtube` (tắt).

## Chưa làm / vấn đề biết

- **Chưa thử với YouTube thật**: đệ tử không có khoá, không gọi mạng thật. Cách ghi dữ liệu chảy về của streamList qua REST
  không ghi rõ trong tài liệu (tài liệu chỉ có ví dụ gRPC). Code đọc được mảng JSON chảy dần, NDJSON và SSE. Lần thử
  Không công khai đầu tiên sẽ xác nhận.
- Độ trễ tới ~50 s khi live 24/7 với quota 10.000 (xem phần quota). Ngân sách chia đều tới nửa đêm giờ Thái Bình Dương:
  live ngắn thì dùng chưa hết quota.
- Live Riêng tư, live chỉ cho thành viên, live trả phí: cần OAuth, không đọc được bằng khoá API.
- Tin bị xoá sau hơn 3 s thì đã tới brain rồi, không rút lại được.
- `uid` mới được gửi kèm sự kiện. Trí nhớ theo người của brain vẫn theo tên hiển thị (đã tách hai người trùng tên bằng dấu
  ·xx). Muốn dùng `uid` sâu hơn thì là việc sau.
- Super Chat vào `donate` còn phụ thuộc cờ tổng `donate.enabled` (đang tắt).


## 21/12/2026 (evening): the main live must come back by itself
- **Two readers.** `brain/src/youtube-page.js`: the public chat window in a small Chrome of its own (nobody signed in, Xvfb :97), ~1.5 s from typed to the brain. The
  official API is the net: it looks every `backupSec`, brings what the window missed, reads alone when the window fails. `/health` youtube: `pace`, `page`, `lagMs`, `from`.
- **A new session (new video id).** While the window is read, `checkLive()` asks every `statusSec` whether the live is still on and every `newerSec` whether the channel has a
  newer one. A PUBLIC new live is found by itself (about a minute). An UNLISTED one is on no public list: on the owner's page (:7790, LIVE) type `!!live <link>`.
  The live read last is kept in `brain/data/youtube-live.json` (a new `youtube.videoId` in the config wins over it).
- **API away / quota used up:** the window is opened from the id alone, she still hears. The network was away: the window is opened afresh.
- **The picture:** `stream/push.js`: YouTube has its own ffmpeg (`-c copy` of the finished path), opened again after 1, 2, 4, 8, 10, 10 … s; no byte for 10 s = killed and opened
  again. Status: `logs/youtube-push.json`, `/health` youtube.push, and `YouTube on | NOT ON AIR` in stream.log.

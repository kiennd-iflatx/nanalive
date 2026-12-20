# Kick chat vào brain (đọc thôi, không đăng nhập, không bao giờ gửi)

**Cách làm:** `brain/src/kick-chat.js` nối vào chat web của Kick (websocket Pusher công khai), subscribe kênh `chatrooms.<id>.v2`, nhận `App\Events\ChatMessageEvent`.
Mỗi dòng thành chat event `{from, text, src:'kick', uid, lang}` qua bộ lọc an toàn + SPAM (`brain/spam.json`) như Twitch/YouTube. :7790 hiện nhãn xanh "KICK".
Thẻ emote `[emote:123:tên]` bị cắt; tin bị xoá, sub/quà bị bỏ (chỉ thành `donate` khi `donate.enabled`, hiện đang tắt). Flood: tối đa 2 dòng/giây vào brain, dư chỉ hiện trên feed.

**Bật / tắt:** `brain/config.json` mục `kick`: `enabled: true|false`, `channel: "nanalifefarm"`, `chatroomId: 146243779`. Sau khi sửa phải restart brain (pm2). Xem `/health` -> `kick: {on, connected, channel, chatroomId, msgsToday, lastError}`.

**Chatroom id:** lấy từ `https://kick.com/api/v2/channels/nanalifefarm` -> `chatroom.id` (146243779). Đã điền sẵn trong config; để `null` thì brain tự hỏi lúc khởi động. Nếu Cloudflare chặn (403), điền tay vào `chatroomId`.
**Khoá Pusher:** brain hỏi `POST https://web.kick.com/api/v1/realtime/channels/<id>/chat/connection` (chỉ nhận provider pusher) để lấy `app_key`/`cluster` hiện tại (21/12: `34bf7a0ff419a2a775b9`, `us2`); lỗi thì dùng `kick.appKey`/`kick.cluster` trong config.

**Rủi ro:** đây là đường KHÔNG chính thức. Kick đã chuyển web của họ sang Centrifugo (Pusher vẫn trả lời khi mình chỉ nhận pusher), có thể tắt Pusher, đổi tên kênh/sự kiện hoặc chặn bằng Cloudflare bất cứ lúc nào. Khi đó `/health.kick.connected=false` / `lastError` có chữ, chat Kick im; các phần khác không ảnh hưởng. Cách chính thức (OAuth + webhook của Kick) cần đăng nhập, chưa làm. Chỉ dùng cho load test.

# DIARY-RECORDS-NOP: nộp việc "Nana đọc nhật ký cuối ngày + bảng kỷ lục" (nhánh `agent/diary-records`)

Việc: comment 7884709606 trên PR #1. Làm từ `dev` 3fe193e. Chỉ code brain + dữ liệu + test node; không gọi AI; không cần GPU.

## Số đo

| Thứ | Kết quả |
|---|---|
| `NANA_TEST_PORT=0 npm run brain:test` | **196/196** (192 cũ + 4 test mới ở `brain/test/diary-records.test.js`) |
| Test nhật ký từ một ngày giả | 3–5 dòng; mỗi dòng có vi + en (en không còn dấu tiếng Việt); ≤ 5 tên; tên có số điện thoại/email bị bỏ; câu người xem gõ không bao giờ vào nhật ký |
| Test kỷ lục | đếm, đếm tên khác nhau, chuỗi ngày + kỷ lục cũ + reset, mốc chỉ nói 1 lần, ghi xuống đĩa rồi đọc lại đúng |
| Test hook | bình chọn, kể chuyện, chào người xem, ngày câu cá trắng tay; `inc('catDogFights')`, `inc('henPickCorrect')`; truyện ngủ chờ nhật ký đọc xong |
| `node brain/scripts/bt-sim.js 24 --live` (seed 7 và 3, 16 ngày game) | đọc nhật ký **15/16 ngày**, **không ngày nào 2 lần**, luôn **trước** truyện ngủ. Nhật ký giờ game 20.53–20.99, truyện 21.02–21.19. Mỗi lần 5 dòng. Im lâu nhất khi thức 15,0 s. |
| Ngày thiếu (1/16) | Một người xem nhờ "đọc sách" chạy 20.1–21.3, che hết khung giờ nhật ký. Đúng luật: việc người xem nhờ không bị cắt ngang. |

Mẫu từ mô phỏng (dòng lớn tiếng Anh, dòng nhỏ tiếng Việt theo người xem):
- "Nhật ký thân mến, Nana kể nghe nè." [Dear diary, let me tell you.]
- "Bình chọn xong là có nghe nhạc nhảy, vui ghê." [After the vote we got dance music. So much fun.]
- "Chuyện "Vì sao biển mặn" hôm nay hơi lạ, nhưng vui nha." [Today's story, "Why the sea is salty", was a bit strange, but fun.]
- "Bin và Mia chat với Nana cả buổi, cảm ơn nha!" [Bin and Mia chatted with me today. Thank you!]
- "Bảng kỷ lục: 10 lần cả nhà bình chọn." [The record board says: 10 chat polls.]

## Các file

Mới:
- `brain/src/bt/live/diary.js`: dựng nhật ký từ dữ kiện hôm nay và cắm lịch đọc.
- `brain/src/bt/live/records.js`: bảng kỷ lục, API `inc / add / streakDay / reset / catchFish`.
- `brain/bt-diary.json`: thời điểm đọc, số dòng, số tên, mọi mẫu câu vi + en.
- `brain/bt-records.json`: 6 kỷ lục, mốc, câu nói.
- `brain/trees/diary.json`: việc "Đọc nhật ký" (ra bàn, ngồi, đọc từng dòng, gấp lại).
- `brain/i18n/diary.en.json`: tiếng Anh cho tên việc và thẻ của cây.
- `brain/test/diary-records.test.js`.

Sửa (hook ngắn):
- `brain/src/bt/live/index.js` (~10 dòng):
  - tạo `this.records`, `this.diary`;
  - `noteJournal` chuyển journal cho records/diary;
  - `step` gọi `diary.step`, `records.step`;
  - `dynamicLines('diary.line')`;
  - `NOT_BUSY` thêm `diary`, để truyện ngủ chờ nhật ký đọc xong.
- `brain/src/bt/live/polls.js` (1 dòng): journal `poll_end` thêm `who` (tên người bình chọn, ≤ 12), để nhật ký cảm ơn đúng người.
- `brain/src/bt/live/nodes.js` + `brain/src/bt/nodes.js`: nút điều kiện `DiaryLeft` (còn dòng thì đọc, hết thì bỏ nhịp). `trees/nana-nodes.b3-setting` sinh lại.
- `brain/bt-jobs.json`: việc `diary` (w 0, `live`, mỗi ngày 1 lần).
- `brain/config.json`: `live.diary`, `live.records` (cờ tắt/mở).
- `brain/bt-lines.json`: `diary.line`, 8 câu dự phòng (test bảng câu đòi key; bình thường câu dựng động thay).
- `brain/scripts/bt-sim.js`: cờ `--live` (bật nội dung live trong mô phỏng), in nhật ký từng ngày và các kỷ lục.
- `brain/test/live.test.js`: test lịch cũ chạy với `diary: false`. Khi nhật ký đọc to đang bật, nó thay pin viết nhật ký lặng lẽ (`write`), đúng ý; test cũ vẫn kiểm pin `write` khi tắt.

**Không đụng** `schedule.js` (thợ khác đang sửa đồng hồ) và mảng `schedule.pins` trong `bt-live.json`. Cũng không đụng `app/`, `stage/`, `director/`, `stream/`, `music/`, `brain/persona/**`, `brain/src/mind/**`, `brain/src/bt/talk.js`.

## Cách chạy

**Thời điểm**
- `bt-diary.json` `pin`: `{ before: "story", offset: 0.5, window: 0.45, replacesPin: "write" }`.
- Nhật ký bắt đầu `offset` giờ **trước** pin của việc `story` trong `bt-live.json` `schedule.pins`, kéo dài `window` giờ, cùng đơn vị với các pin.
- Khi đồng hồ đổi sang giờ Việt Nam thật và pin truyện ngủ dời đi, nhật ký dời theo. Không có giờ cố định nào trong code.
- Ngày có nhật ký thì pin `write` cũ được đánh dấu đã chạy, nên không chen vào. Việc `write` vẫn có thể được chọn bình thường.

**Dữ kiện trong ngày** (`meta.diaryDay`, giữ qua restart):
- Thời tiết đã thấy (tuyết > mưa > nắng > khác).
- Bình chọn và người bầu (journal `poll_end`).
- Truyện vui đã kể (journal `story`, tên truyện tiếng Anh từ `bt-stories-fun.json`).
- Việc đã làm và việc người xem nhờ (`history.rows` của ngày game hôm nay, bỏ thức/ngủ/kể chuyện/nhật ký/viết nhật ký).
- Người đã chat hôm nay (`meta.liveSeen` từ đầu ngày).
- Một kỷ lục mới nhích hôm nay (`records.cite`).

**Dựng dòng** (`build`):
- Thứ tự: câu mở, các dữ kiện (bình chọn, lời nhờ, truyện, kỷ lục, việc), thời tiết nếu còn chỗ, người đã chat, câu đóng nếu còn chỗ.
- Tổng `minLines`..`maxLines` (3..5). Ngày yên ắng thì dùng câu "quiet".
- Tối đa `maxNames` (5) tên trong cả nhật ký. Đông người thì dùng mẫu "và nhiều bạn nữa".
- Tên chỉ lấy từ tên chat, bỏ tên có ≥ 4 chữ số liền, `@`, link, hoặc bị `safety` chặn. Không bao giờ lấy nội dung chat.
- Không nhắc khoảnh khắc riêng (buồn, sinh nhật…).
- Không lặp mẫu của hôm qua khi còn mẫu khác.

**Lúc đọc**
- Mỗi dòng nói bằng `say(kind: 'event', en)`. `pairEn(vi, en)` lưu cặp câu, nên dòng lớn là tiếng Anh, dòng nhỏ theo ngôn ngữ người xem. Ngôn ngữ ngoài vi/en đi qua cache dịch lười như mọi câu khác.
- Câu mở/đóng của cây là thẻ hoạt động (có tiếng Anh trong `i18n/diary.en.json`).

**Kỷ lục** (`records.js`, `data/memory/records.json`):
- `count`: `polls` tự tăng theo `poll_end`, `stories` theo `story`, `catDogFights` và `henPickCorrect` chỉ có hook.
- `distinct`: `viewersGreeted`, theo journal `greet` và `viewer_back`; tên không phân biệt hoa thường; bỏ "bạn", "mọi người".
- `streak`: `fishNoCatch`. Ngày nào có câu cá mà không có `catchFish()` thì sang ngày sau chuỗi +1.
- Qua mốc thì xếp 1 câu (vi + en), nói khi được phép, không nói khi ngủ. Chuỗi phá kỷ lục cũ thì dùng câu `streakBest`.
- Thỉnh thoảng (`mentionEveryMin` 70 phút thật, `mentionChance` 0,5, giờ 8–20, chỉ trong việc của chính cô) nhắc 1 kỷ lục đã đủ `mentionMin`.
- Mô phỏng 24 h nói 13–14 câu kỷ lục (cả mốc lẫn nhắc).

## Thêm một kỷ lục / một mẫu câu (chỉ sửa dữ liệu)

- **Mẫu nhật ký:** thêm `{ "vi": "...", "en": "..." }` vào nhóm trong `bt-diary.json`.
  - Nhóm: `opening`, `weather.*`, `facts.pollWin|pollWinAll|request|story|jobs|quiet`, `chatters`, `chattersMany`, `closing`.
  - Chỗ trống: `{who} {names} {winner}/{winnerEn} {title}/{titleEn} {story}/{storyEn} {jobs}/{jobsEn}`.
- **Kỷ lục mới:** thêm 1 mục vào `bt-records.json` `records`: `id`, `kind` (`count`, `distinct`, `streak`), `vi`, `en`, `milestones`, `mentionMin`, và nếu muốn `lines.milestone` riêng.
  - Tính năng mới chỉ cần 1 dòng gọi: `layer.live.records.inc('<id>')`, hoặc `add('<id>', name)`, `streakDay('<id>', true|false)`, `reset('<id>')`.
- **Đổi giờ đọc:** sửa `pin.offset`, `pin.window` hoặc `pin.before` trong `bt-diary.json`. Tắt: `config.json` `live.diary: false` / `live.records: false`.

## Chưa làm / vấn đề biết

1. **Bảng (board op) không dùng.** Board hiện dành cho công thức/dự án (thẻ trái màn hình); dùng cho nhật ký sẽ đè thẻ đó. Nhật ký chỉ lên phụ đề + thẻ hoạt động "Đọc nhật ký". Muốn trang giấy nhật ký thì op `diary` sẵn có (dòng mờ trên trang giấy) có thể nhận 1 dòng tóm tắt; chưa làm vì cần quyết định giao diện.
2. **Hook cat-vs-dog và hen-pick** chỉ là API (`inc`). Tính năng kia gọi khi xong. Chưa có sự kiện "câu được cá": `catchFish()` chờ tính năng câu cá có kết quả. Hiện mọi ngày câu cá đều là "trắng tay" (mô phỏng: 13–14 ngày liền).
3. **Một ngày có thể không có nhật ký** khi việc người xem nhờ che hết khung giờ (mô phỏng 1/16). Muốn chắc chắn mỗi ngày thì nới `window` (truyện ngủ sẽ chờ nhật ký) hoặc cho nhật ký đọc ngay sau việc đó; chưa làm, chờ chủ nhân chọn.
4. **Chưa xem trên stream** (không GPU): tốc độ đọc 9–11 s mỗi dòng, máy quay CLOSE ở bàn viết.
5. Lặp câu trong mô phỏng `--live` là câu cũ, không phải của nhật ký: câu hỏi bình chọn "Sáng nay Nana trồng gì…" sau 90 phút; hai câu truyện "cậu bé chăn cừu" cùng mở đầu.
6. Đếm `stories` gồm cả truyện vui lẫn truyện ngủ. Muốn tách thì thêm kỷ lục riêng và đổi 1 dòng trong `records.onJournal`.

## Đề xuất câu cho persona (không sửa `brain/persona/**`, chủ nhân duyệt rồi thêm)

- `nana.md`, đoạn tính cách: "Mỗi tối trước giờ kể chuyện, Nana đọc nhật ký: kể vụng về của mình một cách vui (làm cháy một góc bánh, câu cả tuần chưa được con cá nào), cảm ơn người xem bằng tên, không bao giờ kể chuyện riêng của ai."
- `nana.md`, đoạn thói quen: "Nana có 'bảng kỷ lục' và thích khoe con số ngớ ngẩn (số ngày câu không được cá, số lần chó mèo cãi nhau)."

## Cách thử

```
NANA_TEST_PORT=0 npm run brain:test
cd brain && NANA_TEST_PORT=0 node --test test/diary-records.test.js     # in các dòng nhật ký của 3 ngày
node brain/scripts/bt-sim.js 24 --live [--seed 3]                         # dòng "diary game day N" + "diary: … records: …"
```

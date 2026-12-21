# Màn hát của Nana (song show)

Nana viết rồi hát một đoạn 45–60 s của một bài hát thật: diễn, nhảy, miệng mở theo giọng hát, máy quay điện ảnh, vệt sáng theo tay. Một bài cho ba màn: `v1`, `v2`, `chorus`.
Bài hát CHỈ lấy từ kho của chủ nhân (`music/songs/`), không gọi dịch vụ tạo nhạc nào. Không dựng gì thêm trên bản đồ: chỉ có hiệu ứng tạm, hết màn là mất.

## Bật / tắt
`brain/config.json` → `songShow.enabled`. **false** (mặc định, live): không có gì của tính năng này, "hát đi" vẫn là ngân nga như trước. **true**: có bài trong kho thì hát thật; kho trống thì ngân nga.
TEST đã bật sẵn (`brain/config.dev.json`). Các số và lời nói: `brain/bt-show.json` (khóa nào ghi trong `songShow` của config thì đè lên).

| Khóa (`bt-show.json`) | Nghĩa | Mặc định |
|---|---|---|
| `sources` | ai được khởi động: `request` (khách xin), `self` (Nana tự hứng), `donate` | true, true, **false** |
| `chatLights` | tim, vỗ tay trong chat thắp sáng sân khấu | true |
| `countdown` | bảng góc trái đếm ngược "Nana sings in 1:30" | true |
| `leadSec`, `usualLeadSec` | từ lúc nhận tới nốt đầu: ít nhất, nhiều nhất, thường | 60–150, 100 |
| `gapMin`, `perViewerMin`, `queueMax` | nghỉ giữa hai màn, mỗi khách một bài trong, hàng chờ | 10 phút, 120 phút, 3 |
| `self` | mấy màn tự hứng mỗi ngày, cách nhau, lúc nào (hoàng hôn, trăng, mưa) | ≤ 3, 90 phút |
| `volume`, `nightVolume` | âm lượng bài hát, ban đêm | 1, 0.6 |
| `mouthLeadMs` | miệng đi trước tiếng (ms). Hình trễ hơn tiếng: tăng | 35 |

## Thêm bài hát
```
npm run song:add -- "/đường/dẫn/bai.mp3" --title "Tên bài" --themes love,moon --lang en [--lyrics loi.txt] [--mood tender]
```
- Nhận mp3, m4a, wav… Tạo `music/songs/<slug>/`: `song.m4a` (không vào git), `info.json` (sửa tay được), `score.json` (nhịp, câu hát, miệng, ba đoạn). Bài 4 phút mất khoảng 1 phút.
- Không ghi `--themes`, `--mood`, `--lang` thì máy đoán; mở `info.json` xem lại. Chủ đề: `birthday love breakup encourage missing friendship thanks goodnight moon rain home christmas happy calm`.
- Có file lời (`--lyrics`, mỗi câu một dòng) thì lời hiện dưới màn hình. Chưa có mô hình nghe lời trên máy: thời điểm từng câu được chia theo câu hát, có thể lệch.
- Đoạn chọn chưa hay: thêm vào `info.json` `"parts": {"chorus": [171.0, 222.5]}` (giây), rồi chạy lại `npm run song:add -- music/songs/<slug>/song.m4a --slug <slug>`.
- Tạm cất một bài: `"off": true` trong `info.json`. Brain tự thấy bài mới sau tối đa 1 phút.
- Lời bài hát không có tên khách: Nana nói tên trước khi hát, và tên hiện trên màn hình.

## Xem thử, xuất clip dọc
```
npm run song:render -- <slug> --part chorus --size 1080x1920 --clean --out clip.mp4            # clip dọc, sạch chữ
npm run song:render -- <slug> --part v1 --style intimate --place jetty --hour 20.5 --for Mai   # bản ngang
npm run song:render -- <slug> --part chorus --strip 12 --out strip.jpg                         # một tấm 12 hình
```
Dựng từng khung hình nên không giật. Tùy chọn: `--seed --style --opening --place --palette --outfit --hour --weather --crowd --hearts 0..3 --fps 60 --from --sec --lyrics`.
Cùng seed và cùng lựa chọn thì ra cùng một màn. Mỗi màn trên live được ghi một dòng trong `brain/data/song-shows.jsonl` (seed, bài, đoạn, kiểu, chỗ, giờ; không có tên khách): lấy các số đó dựng lại thành clip dọc.
Trên trang thử: `?stage=v2&song=<slug>&part=chorus&place=porch&for=Tom&style=…&hearts=3&crowd=6&songs=<địa chỉ kho>`.

## Đa dạng
Một màn = đoạn × kiểu quay × chỗ × giờ × màu × đồ mặc × ai đứng xem × mở màn, tất cả là danh sách trong `stage/data/song-show.json`, chọn theo tâm trạng bài bằng seed, tránh những gì 4 màn gần nhất đã dùng.
- 6 kiểu quay: `one_take` (một cú máy không cắt), `beat_cut`, `intimate`, `circling`, `secret` (nhìn lén qua lá), `poem` (toàn cảnh).
- 8 mở màn: `hand_light eyes_open spin_on back_turn butterfly feet_beat silhouette lantern`.
- Chỗ hát: `porch meadow sunflowers campfire lawn grove jetty hill greens window` (`window` khi mưa hay tuyết).
- Thêm một kiểu, mở màn, màu hay chỗ = thêm một dòng trong file đó. Chỗ mới: chạy thêm `node scripts/song/tufts.mjs` (đọc các bụi cỏ quanh chỗ đó, để ống kính không chui vào cỏ).

## Một màn diễn ra thế nào
khách xin → (chưa nói về gì: Nana hỏi một lần, chờ tối đa 60 s) → viết bài ở bàn, bảng góc trái đếm ngược → đi tới chỗ hát, khách và chó mèo tới → lời mở đầu → hát → cảm ơn → quay lại việc đang làm.
Khi hát: nhạc nền và tiếng cảnh nhỏ lại, chat để dành trả lời sau (không gọi AI), bình chọn và chuyện bất ngờ chờ. Lời kêu cứu của khách: dừng hát ngay. Người xin gõ "stop" / "dừng hát": dừng.
Mỗi bước có giờ hết hạn; hỏng ở đâu cũng về một lối ra (`end()`): máy quay, nhạc, quần áo, khách, đèn trở lại như cũ.
Theo dõi: `/health` → `show {state, today, queue, library, shows, dropped, hearts, last}`; log `song show: …`, và trên trang `[song] …`.

## Miệng trễ hay sớm
Đo: `python3 scripts/song/lag.py bai.wav score.json --video clip.mp4 --t0 <giây bắt đầu đoạn>` (âm = miệng sớm, nên trong khoảng −80 … −40 ms). Chỉnh cả kho: `mouthLeadMs`.
Trên live, chỉnh thêm cho đường hình và tiếng của luồng phát cũng ở khóa đó.

## Mã nguồn
| Phần | File |
|---|---|
| Bài hát → bản phổ | `scripts/song-add.js`, `scripts/song/score.py` |
| Diễn, thân, mặt, phim, chọn màn (thuần tính toán) | `stage/src/song/`, `stage/src/nana/sing-clips.js`, `sing-face.js` |
| Trang: chạy màn, hiệu ứng, chữ, khán giả | `app/src/song/` |
| Máy quay theo kịch bản, có giờ hết hạn | `director/live.js` `script()` |
| Não | `brain/src/bt/live/show.js`, `brain/bt-show.json` |
| Chỗ nối cho donate sau này | `show.donate({who, theme})`, mở bằng `sources.donate` |
| Chỗ nối cho nguồn bài khác | chỉ cần thư mục đúng dạng trong `music/songs/` |

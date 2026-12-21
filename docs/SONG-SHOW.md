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
| `leadSec`, `usualLeadSec` | từ lúc nhận tới nốt đầu: ít nhất, nhiều nhất, thường | 45–150, 55 |
| `gapMin`, `perViewerMin`, `queueMax` | nghỉ giữa hai màn, mỗi khách một bài trong, hàng chờ | 5 phút, 30 phút, 3 |
| `nearest`, `writeNearM` | khách xin: hát ở chỗ gần nơi Nana đang đứng nhất; bàn viết xa hơn `writeNearM` mét thì viết đứng tại chỗ. Màn tự hứng vẫn chọn chỗ theo xúc xắc | true, 9 |
| `self` | mấy màn tự hứng mỗi ngày, cách nhau, lúc nào (hoàng hôn, trăng, mưa) | ≤ 3, 90 phút |
| `volume`, `nightVolume` | âm lượng bài hát, ban đêm | 1, 0.6 |
| `mouthLeadMs` | miệng đi trước tiếng (ms). Hình trễ hơn tiếng: tăng | 35 |
| `whole` | hát cả bài (true) hay một trong ba đoạn (false) | true |

## Thêm bài hát
```
npm run song:add -- "/đường/dẫn/bai.mp3" --title "Tên bài" --themes love,moon --lang en [--lyrics loi.txt] [--mood tender]
```
- Nhận mp3, m4a, wav… Tạo `music/songs/<slug>/`: `song.m4a` (không vào git), `info.json` (sửa tay được), `score.json` (nhịp, câu hát, miệng, ba đoạn). Bài 4 phút mất khoảng 1 phút.
- Không ghi `--themes`, `--mood`, `--lang` thì máy đoán; mở `info.json` xem lại. Chủ đề: `birthday love breakup encourage missing friendship thanks goodnight moon rain home christmas happy calm`.
- Có file lời (`--lyrics`, mỗi câu một dòng) thì chạy thêm `npm run song:words -- <slug>` (hay `--all`): gửi bài và lời lên ElevenLabs một lần (khoảng 0,4 cent một bài, key `ELEVENLABS_API_KEY` trong `.env.song`), nhận giờ của TỪNG CHỮ, giữ ở `words.json`. Lời hiện dưới hình, chữ sáng theo giọng hát. Chưa chạy thì giờ chỉ là chia đều (`linesFrom: spread`) và lời không hiện.
- Miệng đọc theo lời (`scripts/song/lips.mjs`, chạy trong `song:words`): giờ từng chữ cái (`words.json` `letters`) → âm theo tiếng của bài (`soundsOf`; chữ Hán phải có trong bảng `PINYIN`, chữ Hán của tiếng Nhật trong `KANJI`) → 50 hình một giây trong `score.json` `mouth` (`mouthFrom: words`). Nên có thêm `voice` (giọng đã tách khỏi nhạc: mở rộng theo độ to, nốt cuối ngân tới lúc dứt hơi): `<python có demucs> scripts/song/voice.py music/songs/<slug>/song.m4a music/songs/<slug>` (khoảng 1,5 phút một bài, chạy bằng CPU) rồi `npm run song:words -- <slug>`. Test: `app/test/song-lips.test.js`.
- Đoạn chọn chưa hay: thêm vào `info.json` `"parts": {"chorus": [171.0, 222.5]}` (giây), rồi chạy lại `npm run song:add -- music/songs/<slug>/song.m4a --slug <slug>`.
- Tạm cất một bài: `"off": true` trong `info.json`. Brain tự thấy bài mới sau tối đa 1 phút.
- Lời bài hát không có tên khách: Nana nói tên trước khi hát, và tên hiện trên màn hình.

## Kho bài và lời mời
Nana chỉ biết những bài có trong `music/songs/`: tên, chủ đề, tâm trạng, tiếng đọc từ `info.json`. Không ghi vào trí nhớ hay persona; thêm một thư mục là tối đa 1 phút sau Nana biết. "Tên bài (A)" và "Tên bài (B)" tính là một bài (hộp hát thử trên TEST vẫn hiện đủ hai).
- **Có bài hợp** (chủ đề, tiếng, tên bài): hát như trước.
- **Chưa có** (chủ đề, thể loại, tiếng, tên bài, bài của ca sĩ khác; hoặc khách không nói gì thêm mà kho chưa có bài tiếng của họ): Nana nói thật là đang tập, mới được mấy bài, nêu bài gần nhất và HỎI có muốn nghe không. Chưa hát gì.
- Lời mời riêng cho từng khách, giữ `offerSec` (90 giây). "có / yes / はい / 네 / oui / sí / 好" thì hát, "không / no" thì thôi, im lặng thì lời mời tự hết; từ chối hay hết giờ không mất lượt. Trả lời gọn như vậy do code hiểu, không gọi AI.
- Router AI bật: khối `<songs>` (`show.block()`) đi cùng câu của khách trong lần gọi AI sẵn có, nằm ở phần thay đổi nên không hỏng cache. Tới 12 bài thì liệt kê; nhiều hơn thì số bài theo tiếng, theo chủ đề và 6 bài gần nhất. AI viết câu trả lời; code kiểm tên bài, sai thì dùng câu của code.
- Router tắt hoặc lỗi: câu trong `bt-show.json` → `lines` (`missTheme missLang missOther own offer know knowLang known yes no`, Việt + Anh), và `in` (câu ngắn tiếng Nhật, Hàn, Trung, Pháp, Tây Ban Nha). Nhận ra tiếng, thể loại: `langWords`, `genres`.
- Mã: `brain/src/bt/live/repertoire.js` (thuần), `show.js` `request → wish → propose → accept / refuse`. `/health` → `show.offered`, `show.accepted`.

## Kịch bản theo lời bài hát
Mỗi BÀI (các bản A, B dùng chung) có thể có một kịch bản viết MỘT lần từ lời: chữ nào thì Nana, chó mèo, thú trong sân, máy quay và hiệu ứng làm gì. Code đặt nó lên giờ của từng chữ trong bản đang hát. Không gọi AI lúc hát. Bài chưa có kịch bản diễn y như trước.
- File: `stage/data/song-scripts/<bài>.json`, thêm một dòng import trong `stage/src/song/scripts.js`, rồi build trang. Nằm trong bản build vì server kho nhạc chỉ phát `song.m4a`, `info.json`, `score.json`.
- Trường `of` là hash của lời (`hashOf(cleanLyrics(lyrics.txt))` trong `scripts/song/words.mjs`). Sửa lời thì kịch bản tự rời ra, phải xem lại rồi ghi hash mới. Lời chưa có giờ từng chữ (`linesFrom: spread`): không có kịch bản.
- `lines["12"]` = dòng 12 của `lyrics.txt` (đếm từ 0, bỏ dòng trống và `[...]`), là danh sách việc. `[[…], […]]` = hai cách, seed chọn một. `gaps["28"]` = lúc nhạc nghỉ giữa dòng 28 và 29, `at` từ 0 tới 1; nghỉ dưới 1,5 giây thì bỏ.

| Khóa | Nghĩa |
|---|---|
| `at`, `by` | chữ: số thứ tự, `"stomp"`, `"stomp#2"` (lần hai), `"end"`; lệch mấy giây |
| `do`, `flip`, `sec`, `go` | động tác (`ACTS` hay `GESTURES` trong `sing-clips.js`), làm bên kia, giữ bao lâu, đi thêm `[x, z]` |
| `face`, `faceSec` | mặt (`SING_FACE` trong `sing-face.js`); miệng vẫn theo giọng hát |
| `dog`, `cat` | tên một trò trong `bits.js`, hay một dáng `{pose, face, look: "lens"/"her"/"other", c, osc, up, bump, still, sec}` |
| `cow`, `sheep`, `pig` | con vật thật trong sân đứng yên cho máy quay (kèm `cam` cùng tên) |
| `duck`, `chicken` | vịt, gà thật tới đứng cạnh Nana đúng bấy nhiêu giây (`duck: 40`), hiện và biến trong một nhúm lông, nhún theo nhịp, nhảy lên ở mỗi lần gọi; hết màn về chỗ cũ. Cú máy của gà cũng là `duck` |
| `cam` | cú máy trong `camera.js` `MOVES`, hay `{move, side, sec, by, k}`; vẫn qua `clearShots` |
| `fx` | hiệu ứng theo chữ (`WORD_FX` trong `script.js`); chữ to: `{kind: "text", text, on, x, up, size, sec}` |

- **Đồ vật của câu chuyện** đi kèm một hiệu ứng: `{"kind": "sparkle", "thing": "pot"}`; gọi lại thì nó vẫn ở đó, nên nhắc lại ở vài dòng (đoạn `v2`, `chorus` bắt đầu giữa bài). Có: `pot` (nồi canh, `as: "empty"`: hết canh), `bread` (ổ bánh trên thùng gỗ, `as: "gone"`: còn vụn), `hat` (mũ rơm trên đầu bò, `on: "cow"`), `crumbs` (vụn bánh trên miệng Nana), `boot` (ủng đỏ của gà). `off: true`: cất. Gối tự hiện khi làm `hug_pillow`. `turn: 150` trên hiệu ứng `on: "duck"`: con vật quay lưng. Thêm một món = một dòng trong `THINGS` (`acts.js`).
- Tiếng Trung, Nhật: mỗi chữ là một "word"; dùng số thứ tự. Bản A và B đếm chữ như nhau.
- `do`, `face`, `cam` có thể là danh sách: seed chọn. Tên lạ thì bỏ, ghi log `[song] script, left out: …`. `stamp: "mud"` hay `"dust"`: mỗi cú giậm văng bùn hay bụi. `bow: false`: hết bài không tung cánh hoa.
- Động tác dậm chân: chân chạm đất đúng đầu chữ (test đo trên xương, lệch dưới 0,08 giây).
- Kiểm: `cd stage && node --test test/song-script.test.js`: mọi chữ có trong cả hai bản, dòng nào cũng có việc riêng, điệp khúc lặp lại không trùng hình, hai bài chung dưới 15 % động tác, không giật khớp.

| Bài (đủ 7) | Chuyện | Kết | Động tác riêng |
|---|---|---|---|
| Muddy Boots | khoe ủng bùn cả buổi sáng | vừa lau nhà xong lại dậm | `stomp` |
| アヒルの行進 | vịt xếp hàng, đi đầu là mèo, đi lạc về đúng nhà mình | bụng réo: quên bữa sáng | `waddle`, `salute` |
| 咕噜咕噜汤 | cả nhà quanh nồi canh, rửa bát thì chạy | nồi trống trơn | `stir` |
| La vache a mon chapeau | tìm mũ khắp nơi, bò đang đội | thôi, bò đội đẹp hơn | `hands_face` |
| 누가 먹었어? | thám tử tìm kẻ ăn bánh, ai cũng chối | vụn bánh ở miệng Nana | `wag_no`, `point_you` |
| Ò Ó O, Dậy Đi Thôi | làm gà trống gọi cả nhà, gối thắng | năm phút nữa nha | `crow`, `hug_pillow` |
| ¡Pío, pío, a bailar! | gà mang ủng đỏ, nghe đàn là chân tự nhảy | xin lại ủng, gà quay lưng | `clap`, `hop`, `hip_sway` |

## Hiệu ứng theo tâm trạng
`song-show.json` → `effects`: `lively` (như cũ), `tender`, `dreamy`, `sad`, chọn theo `mood` trong `info.json` (không có mood thì theo chủ đề). Bộ `sad`: không xoay, không sao, không bướm, không cánh hoa; mưa mỏng, vài đom đóm, một đèn ấm, máy quay chậm. Thử: `npm run song:render -- <slug> --mood sad …`.

## Cả bài
`--part full` (hay `show.part: "full"`): từ đầu tới hết bài, dựng từ `score.json`, không ghi thêm vào đó. Brain chưa tự chọn `full`.

## Xem thử, xuất clip dọc
```
npm run song:render -- <slug> --part chorus --size 1080x1920 --clean --out clip.mp4            # clip dọc, sạch chữ
npm run song:render -- <slug> --part v1 --style intimate --place jetty --hour 20.5 --for Mai   # bản ngang
npm run song:render -- <slug> --part chorus --strip 12 --out strip.jpg                         # một tấm 12 hình
```
Dựng từng khung hình nên không giật. Tùy chọn: `--seed --style --opening --place --palette --outfit --hour --weather --crowd --hearts 0..3 --fps 60 --from --sec --lyrics --mood --part full`.
Cùng seed và cùng lựa chọn thì ra cùng một màn. Mỗi màn trên live được ghi một dòng trong `brain/data/song-shows.jsonl` (seed, bài, đoạn, kiểu, chỗ, giờ; không có tên khách): lấy các số đó dựng lại thành clip dọc.
Trên trang thử: `?stage=v2&song=<slug>&part=chorus&place=porch&for=Tom&style=…&hearts=3&crowd=6&songs=<địa chỉ kho>`.

## Đa dạng
Một màn = đoạn × kiểu quay × chỗ × giờ × màu × đồ mặc × ai đứng xem × mở màn, tất cả là danh sách trong `stage/data/song-show.json`, chọn theo tâm trạng bài bằng seed, tránh những gì 4 màn gần nhất đã dùng.
- 6 kiểu quay: `one_take` (một cú máy không cắt), `beat_cut`, `intimate`, `circling`, `secret` (nhìn lén qua lá), `poem` (toàn cảnh).
- 8 mở màn: `hand_light eyes_open spin_on back_turn butterfly feet_beat silhouette lantern`.
- Chỗ hát: `porch meadow sunflowers campfire lawn grove jetty hill greens window` (`window` khi mưa hay tuyết).
- Thêm một kiểu, mở màn, màu hay chỗ = thêm một dòng trong file đó. Chỗ mới: chạy thêm `node scripts/song/tufts.mjs` (đọc các bụi cỏ quanh chỗ đó, để ống kính không chui vào cỏ).

## Một màn diễn ra thế nào
khách xin → (chưa có bài hợp: nói thật và mời bài gần nhất, chờ khách gật) → (chưa nói về gì: Nana hỏi một lần, chờ tối đa 60 s) → viết bài ở bàn, bảng góc trái đếm ngược → đi tới chỗ hát, khách và chó mèo tới → lời mở đầu → hát → cảm ơn → quay lại việc đang làm.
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
| Kịch bản theo lời | `stage/data/song-scripts/`, `stage/src/song/script.js` (đặt lên giờ), `scripts.js` (danh sách), `app/src/song/acts.js` (chạy trên trang) |
| Trang: chạy màn, hiệu ứng, chữ, khán giả | `app/src/song/` |
| Máy quay theo kịch bản, có giờ hết hạn | `director/live.js` `script()` |
| Não | `brain/src/bt/live/show.js`, `brain/bt-show.json` |
| Chỗ nối cho donate sau này | `show.donate({who, theme})`, mở bằng `sources.donate` |
| Chỗ nối cho nguồn bài khác | chỉ cần thư mục đúng dạng trong `music/songs/` |

# DOCS-HUM — nộp: tiếng ngân khi Nana hát (`life_hum`) + tài liệu cho phiên sau

Nhánh `agent/docs-hum` (từ `dev` f105024). Sửa `app/` (âm thanh) và `docs/`, `README.md`.

## 1. Tiếng ngân (`app/src/sound-v2.js`)
- Khi stage chạy clip `hum` (act `life_hum`), không đi, không nói: planner phát một câu ngân **5–8 nốt** trên thang 5 âm
  (`HUM_LADDER`, từ một quãng bốn dưới tới một quãng tám trên chủ âm), mỗi nốt **1 phách** (thỉnh thoảng 2 nốt nửa phách),
  nốt cuối giữ **2 phách** và về chủ âm (hoặc nốt ba); nghỉ 1 phách rồi câu mới. Giọng nữ khoảng **196–440 Hz**
  (chủ âm C4..D#4, chọn một lần mỗi phiên).
- **Theo nhịp bài đang phát:** `main-v2.js` đưa `beatNow()` (vị trí phách + bpm theo tên bài, `bpmOf` của director) vào
  `startSound({ beat })`. Mỗi câu bắt đầu đúng phách của bài; bài nhanh (> 110 bpm) thì ngân nửa nhịp; không có nhạc
  thì tự đi 66 bpm.
- **Khớp miệng:** âm thanh đọc miệng của stage (`face.talkFrame`, stage mở/khép 0,35–0,7 s): miệng khép = **"mm"** (chỉ phần
  trầm qua mũi, lọc thấp 380 Hz), miệng mở = **"la"** (formant chữ a 800 / 1150 / 2900 Hz, formant đầu đi lên từ "l").
  Đo FFT bản nghe: khép thì nốt gốc mạnh hơn bồi âm 2 khoảng 18 dB; mở thì bồi âm 2–4 lên trên nốt gốc (697/1049/1395 Hz).
- **Nhỏ hơn nhạc:** `LEVEL.hum = -27 dB`, xa gần theo máy quay như các tiếng khác, qua tường thì nhỏ và đục. Đo ở cảnh
  trung (máy cách đầu ~1,9 m): ngân một mình **-27,8 LUFS**, tiếng nền chiều xuân **-22,3 LUFS**. Nhạc ở volume 0,6
  ước khoảng -18 LUFS (APP-SOUND-NOP), nên ngân thấp hơn nhạc khoảng 10 dB. Muốn to/nhỏ hơn: đổi `LEVEL.hum`.
- Rung giọng (vibrato 5,3 Hz, ±1,2 %) chỉ vào ở nốt giữ dài; giữa hai nốt có một nhịp hạ nhẹ để nghe rõ từng nốt.

### Bản nghe 20 s (`docs/review/docs-hum/`)
`node app/scripts/sound-wav.mjs hum-20s.wav --hum`: stage thật, Nana ở hiên chiều xuân, act `life_hum` từ giây 1,5, máy
quay cảnh trung bên cạnh, phách của "drifting into moonlight" (70 bpm) như bài phát từ giây 0.
- `hum-20s.ogg`: tiếng nền + ngân. `hum-20s-alone.ogg`: chỉ tiếng ngân. `hum-spectrum.png`: phổ 0–3000 Hz của bản ngân.
- Kết quả in ra: 17 nốt, 3 câu (5 / 5 / 7 nốt), mọi nốt đúng phách 2.0, 3.0 … (nốt nửa phách ở 10.5); miệng mở 17 lần
  trong ~18,5 s; đỉnh -14,3 dBFS; không có tiếng tách (phần trên 3,5 kHz không vọt ở chỗ nào).

### Test (`app/test/sound-v2.test.js`, +1 test, app 27/27)
Ở 84 bpm trong 40 s: 7 câu, mỗi câu 5–8 nốt, nốt cuối 2 phách, mọi nốt đúng phách hoặc nửa phách, câu bắt đầu đúng
phách, cao độ trong khoảng giọng, câu về chủ âm/nốt ba; miệng theo stage; không ngân khi nói, khi đi, khi làm việc
khác; dừng hát thì tắt; voices giả chạy được `humNote` và nghỉ.

## 2. Tài liệu
- `README.md`: viết lại các phần + ai làm (stage / director / app / brain / stream / music / docs), cách chạy trỏ về
  `nana-ops`, lệnh test.
- `docs/HANDOFF.md`: viết lại theo trạng thái 20/12 sáng: live chạy v2 (app + stage + director + brain cây hành vi),
  chuỗi app → brain → stream, cờ URL, `__nana`, lệnh `world` / `diary`, luồng phiên chính ↔ Duet qua PR #1, việc còn mở
  và lỗi đã biết (mỗi dòng ghi NOP nguồn).
- `docs/NANA-SCRIPT.md` §5.2 / §5.3 / §5.4: luật chào mới (người đầu được chào ngay ≤ 6 s, ai chào trong 30 s sau thì
  gộp một câu; 5 tên trong 30 s = 2 câu chào), đúng như `brain/test/bt-script.test.js`.

## Chạy lại
stage 121/121, app 27/27, director 33/33, brain 86/86, `npm run build` (app) qua.

## Chưa làm / còn biết
- **Chưa nghe trên stream thật, chưa nghe cạnh nhạc thật** (ở đây không có mp3, không có GPU/Chrome). Mức "thấp hơn nhạc
  10 dB" là ước tính. Phiên chính nên ghi 60 s stream lúc Nana hát rồi nghe.
- Ngân theo **bpm ghi theo tên bài**, không nghe nhạc thật; bài nào `bpmOf` không biết thì 60 bpm. Độ trễ giữa thẻ
  `<audio>` và WebAudio (vài chục ms) chưa bù.
- **Giọng không theo giọng (key) của bài**: chủ âm cố định mỗi phiên (C4..D#4), thang 5 âm nên ít nghịch tai, nhưng có
  thể lệch với bài.
- Miệng do stage mở/khép ngẫu nhiên, âm thanh theo miệng (mm/la), chứ nốt không đổi theo lúc mở miệng. Muốn miệng mở
  đúng đầu nốt thì stage phải đọc nhịp (việc của `stage/`).
- Giọng tổng hợp vẫn kiểu "đồ chơi", không phải giọng người thật.
- Hình phổ của ffmpeg (`showspectrumpic`) ở máy này vẽ trục tần số lệch, nên `hum-spectrum.png` vẽ bằng numpy.
- Code comment `greetBatchSec` trong `brain/src/bt/layer.js` vẫn ghi "grouped 30-60 s" (không sửa vì việc 2 chỉ là docs).

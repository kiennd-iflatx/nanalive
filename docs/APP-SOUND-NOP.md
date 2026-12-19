# Nộp: agent/app-sound (âm thanh nền ASMR slow-living)

Nhánh `agent/app-sound` từ `dev` (bbc289d).
- File mới: `app/src/sound-v2.js`, `app/test/sound-v2.test.js`, `app/scripts/sound-wav.mjs`.
- `app/src/main-v2.js` thêm 4 dòng: import, `startSound`, `sound?.update(dt)` trong khung hình, `__nana.sound`.
- **Không tải file âm thanh nào**: mọi tiếng tổng hợp bằng WebAudio (nhiễu trắng/hồng/nâu lọc, envelope, hạt ngắn). Vòng dế cũng tính ra bằng code.

## Đã làm
1. **Nền theo giờ, mùa, thời tiết**:
   - chim buổi sáng (5–9 h dày nhất, trưa thưa, tối tắt), có cu gáy buổi sớm;
   - dế đêm (hè mạnh, xuân/thu vừa, đông không), ếch gần ao (xuân/hè, mưa thì nhiều hơn);
   - gió theo `wind` của thời tiết, có cơn gió lên xuống;
   - mưa: máy quay trong nhà thì mưa trên mái (trầm, giọt "tộc"), ngoài sân thì mưa trên lá (sáng hơn, giọt lách tách), to nhỏ theo cường độ;
   - tuyết: im lặng mềm (tắt chim, tắt dế, một tiếng hush trầm rất nhỏ, cả bản tối và mềm đi).
2. **Theo việc và đồ vật**:
   - bếp lò: lửa luôn lách tách nhỏ, to hơn khi nồi `steam` hoặc khi cô cho củi, thổi lửa;
   - nồi sôi: bọt lục bục khi `steam`;
   - dao thái "cộc cộc": đúng điểm thấp nhất mỗi nhát tay phải (`chop_board`, `chop`), 0,6 s một nhát;
   - nước chảy, bắn nước khi vo gạo, rửa bát, tưới, múc nước;
   - chổi: tiếng to nhỏ theo tốc độ tay;
   - bước chân: đúng chân stage vừa đặt xuống (cả bước khép). Mặt sàn: gỗ (trong nhà, hiên, cầu), đá (đá lát), cỏ, tuyết (lạo xạo), cỏ ướt khi mưa;
   - gà: cục tác khi được cho ăn, thỉnh thoảng "tục tục" khẽ từ con gần nhất;
   - mèo: kêu khẽ 4–9 phút một lần, ban đêm nhỏ hơn.
3. **Âm lượng**:
   - Xa gần theo máy quay: đủ to trong 1,5 m, cứ xa gấp đôi thì nhỏ 6 dB, hết hẳn ở 32 m. Cách một bức tường (máy trong nhà, tiếng ngoài sân hoặc ngược lại) thì nhỏ 9 dB và đục.
   - Lệch trái phải nhẹ theo hướng máy.
   - Không chói: cắt bớt dải cao (-4 dB từ 6 kHz, lọc 11 kHz), lọc ù dưới 45 Hz, limiter ở cuối.
   - Tắt bằng `?sound=0`.
   - Trên trang thường, âm thanh bắt đầu sau lần chạm hoặc bấm phím đầu tiên (luật autoplay). Trên stream thì chạy ngay.

## Số đo
**Bản ghi 60 s** (OfflineAudioContext trên stage thật trong node, máy quay cạnh Nana; độ to theo chuẩn ITU BS.1770):

| đoạn | độ to | đỉnh | có gì |
|---|---|---|---|
| 0–19 s sáng xuân ngoài sân, cho gà ăn, đi vào bếp | -28,6 LUFS | -10,9 dBFS | 18 tiếng chim + 9 cu gáy, 18 cục tác, 46 bước |
| 19–38 s thái rau, nồi sôi, bếp lửa | -27,4 | -12,0 | 27 nhát dao, 213 bọt sôi, 113 tiếng lách tách |
| 38–50 s đi tới chậu, vo gạo | -31,0 | -15,0 | phần lớn là đi bộ trong nhà, 13 tiếng nước |
| 50–55 s đêm mưa, trong nhà | -29,2 | -17,8 | mưa trên mái, 59 giọt |
| 55–60 s đêm mưa, ngoài hiên | -29,2 | -20,8 | mưa trên lá, ếch |
| cả bản | **-28,8 LUFS** | **-10,9 dBFS** | |

**Test** (`app/test/sound-v2.test.js`, 8 test):
- chim/s: sáng 1,18, trưa 0,27, mưa 0,13, tuyết 0;
- dế đêm hè 1,0, ếch 0,77/s, giọt mưa 13,6/s;
- bước chân: 33 bước khi đi từ lối đá vào nhà, 31 bước rơi đúng lúc chân chạm đất (±2 khung), có đủ đá, cỏ, gỗ;
- dao: 12 nhát trong 8 s, cách nhau đúng 0,60 s, mỗi nhát ở điểm thấp nhất của tay;
- bếp 3 s render thật: đỉnh -12,4 dBFS, RMS -26,7 dBFS.

Test toàn bộ: app 24/24 (thêm 8), build ok.

## Nghe, xem
- `docs/review/app-sound/ambience-60s.ogg`: chính bản render đó, nén OGG để repo nhẹ.
- `docs/review/app-sound/ambience-60s-spectrum.png`: phổ của bản đó.
- Tự tạo lại WAV:
  ```
  cd app && npm i --no-save node-web-audio-api && node scripts/sound-wav.mjs ambience-60s.wav
  ```
  Trên Linux cần thêm gói `libpipewire-0.3-0`.
- Trên trang live: `http://192.168.1.191:7790/?stage=v2` (thêm `&hour=7`, `&weather=rain` để thử; `&sound=0` để tắt). Đọc trạng thái bằng `__nana.sound`.

## Chưa làm / còn biết
- **Chưa nghe trên stream thật** (ở đây không có Chrome, không có GPU). Phiên chính cần ghi từ stream để nghe:
  ```
  ffmpeg -i <đường stream> -t 60 -vn nana-sound.wav
  ```
- **Chưa so với nhạc thật.** Mức -24..-30 LUFS ở trên là tiếng nền đứng một mình. Nhạc phát bằng thẻ `<audio>` ở volume 0,6, nên nếu bài nhạc master -14 LUFS thì ra loa khoảng -18 LUFS. Nếu nghe nền vẫn to, chỉnh `MASTER` trong `sound-v2.js`.
- Tiếng tổng hợp nên kiểu "đồ chơi", không thật như thu âm. Chim, gà, mèo, ếch là giọng giả đơn giản.
- Bước chân dựa vào `nana.plant` (chân stage đang trụ). Nếu stage đổi cách đặt chân thì phải sửa theo.
- Chưa có tiếng cho: gõ kim đan, lật sách, ghế đu, dòng `say` (cô nói). Mưa chưa đổi tiếng theo vật cô đang đứng dưới (hiên, cây).
- Bên stage-night còn hai điểm nhỏ, chưa sửa trong nhánh này: ô "rèm đã kéo" chỉ là khối tối, đèn ngủ chưa sáng rõ. Đó là việc của `stage/`, cần mắt GPU; có thể làm thành việc riêng.

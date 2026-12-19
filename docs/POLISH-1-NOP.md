# Nộp: agent/polish-1 (làm mịn: đêm, chữ activity, âm thanh)

Nhánh `agent/polish-1` từ `dev` (09b6e8b). Sửa `stage/`, `app/src/sound-v2.js` (cùng test và script), `brain/`. Không thêm tính năng mới.

## Đã làm
1. **Đêm** (`stage/src/home/night.js`, `build.js`, `kinds.js`, `index.js`)
   - **Đèn ngủ sáng rõ**:
     - Lỗi chính: khi đèn nhà tắt (lúc đi ngủ), đèn có công tắc riêng (đèn ngủ, đèn bàn) chỉ sáng 40 %. Nay cô bật là sáng đủ.
     - Công suất 0,5 → 1,1, tầm 2,4 → 3,2 m.
     - Chụp đèn sáng ấm từ trong ra; quầng sáng mềm quanh chụp; vũng sáng trên mặt tủ; vệt ấm trên tường sau đèn (bức tường gần nhất). Tất cả theo đèn: tắt là mất, mờ dần trong khoảng 0,1 s.
   - **Rèm kéo không còn là khối tối**:
     - 10 nếp vải (nếp sâu tối hơn), có viền trên và gấu dưới. Khi gom lại, nếp sâu gấp 2,6 lần.
     - Khi kéo kín còn khe 3 cm ở giữa. Đêm thì có ánh sáng lọt qua khe và quanh mép, kèm một vệt sáng mảnh trên sàn.
     - Vải hắt sáng nhẹ từ phía sau (ánh xanh của đêm), theo độ sâu của đêm và mây. Ban ngày không có gì.
   - **Chăn bớt hình hộp**: mép dọc hai bên, mép cuối và mép gấp đều tròn. Khi chăn kéo lên người cô thì có gò người mềm; chăn trải phẳng thì không.
2. **Chữ activity** (`brain/src/scene/vocab.js` `ACT_LABELS`, `bt/nodes.js`, `bt/layer.js`, `scene/runner.js`)
   - Mỗi act việc (bếp, việc nhà, đêm, dự án; 42 act) có một câu ngắn kiểu "Nana thái rau", "Nana kéo rèm lại", "Nana rót mật ong".
   - Cây não vẫn dùng chữ riêng của nó trước. Câu ngắn chỉ hiện khi một act không có thẻ mới:
     - act thứ hai dưới cùng một thẻ;
     - một nhịp cảnh mà AI quên ghi activity (trước đây hiện tên cả cảnh).
   - Phản ứng (vẫy tay, giật mình…) và lúc ngủ không có câu, để giữ thẻ đang hiện ("Nana đang ngủ… zzz").
   - Đo trên não thật 3 giờ (giờ ảo): 315 act việc, act nào cũng có thẻ. Trong đó 54 act trước đây không có thẻ mới, nay hiện câu ngắn.
3. **Âm thanh bớt "đồ chơi"** (`app/src/sound-v2.js`)
   - Thêm `voice()`: nguồn âm đi theo đường cao độ, có bồi âm, vibrato, rung biên độ, formant chuyển động và hơi thở.
   - Chim, mỗi loài 3 con sống quanh nhà, mỗi con hót lại câu riêng của nó như chim thật:
     - **chích chòe**: câu huýt 5–9 nốt trong dải 1,8–4,4 kHz, có luyến, có láy;
     - **sẻ**: "chíp chíp" ngắn, hơi rè;
     - **chào mào**: 3–4 nốt tròn, nốt giữa cao nhất;
     - một bầy sẻ ríu rít;
     - **cu gáy**: "cúc cu… cù" trầm, có hơi.
     - Sáng sớm chích chòe hót nhiều nhất, ban ngày sẻ nhiều nhất.
   - **Ếch đồng**: "ộp ộp" là chuỗi xung trầm qua cộng hưởng cổ họng; thỉnh thoảng có ếch cây "kéc kéc".
   - **Gà**: "tộc tộc" trầm khi gà thong thả; "cục cục… cục tác" lúc được cho ăn.
   - **Mèo**: "mi-ao", miệng mở dần (i → a → o), cao độ lên rồi xuống.
   - Bước chân, nước, lửa giữ nguyên.

## Số đo
- **Bản nghe 60 s** (cùng kịch bản app-sound, render offline trên stage thật):

  | đoạn | độ to | đỉnh |
  |---|---|---|
  | sân sáng | -27,9 LUFS | -15,7 dBFS (trước -10,9) |
  | thái rau, nồi sôi | -27,7 | -12,3 |
  | đi tới chậu vo gạo | -31,9 | -15,1 |
  | mưa trong nhà | -29,2 | -19,3 |
  | mưa ngoài hiên | -29,2 | -20,8 |
  | cả bản | **-28,8 LUFS** | **-12,3 dBFS** |

  Đỉnh ở sân giảm 4,8 dB vì tiếng chim và gà cũ chói.
- **Từng con vật ở mức đủ** (đỉnh): chích chòe -18, sẻ -18, chào mào -17, cu gáy -21, ếch -22, gà -24, mèo -22 dBFS.
- **Test**:
  - stage 119/119 (thêm 3 test đêm: đèn, rèm, chăn);
  - app 25/25 (thêm test chọn loài chim);
  - brain 77/77 (thêm `activity-labels.test.js`, 2 test);
  - director 28/28;
  - build stage ok.

## Nghe, xem
- `docs/review/polish-1/ambience-60s.ogg`: bản 60 s.
- `docs/review/polish-1/creatures.ogg` và `creatures-spectrum.png`: từng con vật lần lượt. Bản này phát to gấp 3 để dễ nghe: chích chòe, sẻ, chào mào, bầy sẻ, cu gáy, ếch đồng, ếch cây, gà tộc tộc, gà cục cục, gà cục tác, mèo.
- `docs/review/polish-1/night-cpu.png`: 8 góc đêm vẽ bằng CPU. Ảnh này không có quầng sáng hay vải hắt sáng, vì CPU không vẽ được các thứ đó; ô rèm vẫn thấy nếp và khe sáng.
- Tạo lại bản nghe:
  ```
  cd app && npm i --no-save node-web-audio-api && node scripts/sound-wav.mjs out.wav
  node scripts/sound-wav.mjs out.wav --creatures
  ```
- GPU: `home-lab.html?sheet=night`.

## Chưa làm / còn biết
- **Chưa xem trên GPU**: quầng đèn, vải hắt sáng, khe sáng và gò chăn cần xem `?sheet=night`. Độ đậm của quầng (`0.45`) và của vải hắt sáng (`0.32`) chỉnh được trong `night.js`.
- **Chưa nghe bằng tai**: đệ tử chỉ kiểm bằng phổ và số đo. Chim tổng hợp vẫn khác chim thu âm thật.
- Đèn bàn làm việc (`deskLamp`) cũng được sửa cùng lỗi: bật là sáng đủ.
- Chăn vẫn ghép từ khối; chỉ mép và gò người là tròn.
- Câu ngắn của activity chỉ là chữ dự phòng; chữ riêng của từng cây não vẫn giữ nguyên, chưa viết lại.

# Nộp: agent/stage-night (đi ngủ, dậy, ánh đêm, ngủ sống, góc máy đêm)

Nhánh `agent/stage-night` từ `dev` (921e4ab). Sửa `stage/`, hai cây `brain/trees/bedtime.json` và `wake.json` (cho nhịp), tài liệu này, ảnh trong `docs/review/stage-night/`.

## Đã làm
1. **Đi ngủ** (`stage/src/nana/bed.js`, `intoBed`). Một act nằm (`sleep`…) khi đang ở giường chạy cả chuỗi:
   - ngồi mép giường (`sit_bed`);
   - trời tối thì với tay bật đèn ngủ (`setState('bedLamp')`, công tắc trên đèn);
   - cởi mũ (`sit_bed_hat`, nắm vành mũ), nghiêng người đặt mũ lên tủ đầu giường (`sit_bed_lean`, móc `nightstand.hat`);
   - tắt đèn, xoay người nằm (`lie_in`, thân trượt từ mép vào chỗ nằm);
   - kéo chăn lên (`pull_blanket`, chăn có trạng thái `made` / 0 / 1).
2. **Dậy** (`outOfBed`, act mới `home_wake`):
   - đẩy chăn (`push_blanket`), ngồi dậy ra mép (`bed_out`), vươn vai (`stretch_sit`);
   - trời tối thì bật đèn ngủ, lấy mũ trên tủ, đội lại;
   - đứng lên, bước ra.
   - Đường dậy của app (`sit_up_bed` rồi `stand_up_floor` rồi đi) cũng đi theo chuỗi này, có đội mũ.
3. **Rèm có trạng thái**: rèm vải ở mọi cửa sổ (không ở cửa đi), mở/đóng mượt. Act mới `home_curtains_open` / `home_curtains_close`: Nana tới cửa sổ gần nhất, quay mặt vào cửa, kéo rèm. `setState('curtains', 0|1)`.
4. **Ánh đêm** (`stage/src/home/night.js`):
   - đèn ngủ `bedLamp` theo nhịp, `'auto'` thì theo đèn nhà;
   - trăng: SpotLight xanh nhạt qua cửa sổ phòng ngủ thành vệt sáng trên giường/sàn, có cột sáng mờ, có đĩa trăng trên trời;
   - đom đóm: thêm 9 con ngay ngoài cửa sổ phòng ngủ, nhìn thấy từ trong.
   - Bàn tủ đầu giường và đèn ngủ mới, thêm cửa sổ sau phòng ngủ.
5. **Ngủ sống**:
   - trở mình 40–60 s (đã có);
   - mèo: khi Nana nằm, mèo đi tới chân giường, nhảy lên, cuộn tròn ở cuối giường; cô dậy thì mèo nhảy xuống;
   - nói mơ mỗi 40–80 s, 1,6–2,4 s, miệng mấp máy, chữ `zZ` bay lên cạnh đỉnh đầu (nhanh hơn khi nói mơ), mặt ngủ có má hồng.
6. **Góc máy đêm** (`home.json` `cams.bed`): qua cửa sổ nhìn vào giường có trăng (`through:'window'`), cận mặt ngủ, cận mèo.
7. **Nhịp não**: `bedtime.json` thêm "Đóng cửa sổ, kéo rèm", "Ngồi mép giường, cởi mũ…" (act sleep 12–13 s); `wake.json` thêm "Đẩy chăn, ngồi dậy…" (`home_wake` 13–14 s), "Kéo rèm, mở cửa sổ đón nắng".
8. **Kiểm**:
   - **`home-lab.html?strip=bedtime,wake`** (chuỗi khung) và **`home-lab.html?sheet=night`** (8 ô đêm). `character-lab.html?strip=bedtime,wake` chuyển sang home-lab.
   - CPU (không GPU): `node stage/scripts/snap-home.js strip:bedtime,wake out.png` và `… night out.png`, có ánh sáng đơn giản (`scripts/night-light.js`).
   - Test mới `stage/test/night.test.js` (8 test).

## Số liệu (stage thật, 30 khung/giây)
- Đi ngủ: tới lúc ngủ ~10,7 s. Dậy: tới lúc đứng ~13 s. Đường dậy của app: 8,4 s.
- Hông nhảy lớn nhất mỗi khung < 4 cm, hướng < 4° (đi ngủ: không khung nào nhảy).
- Khi ngồi/đứng ở mép giường, bàn chân trượt < 1,5 cm.
- Mũ tự đi (phần tay không với tới): 5,3 / 0,7 / 0 / 5,3 cm.
- Đèn ngủ khi đi ngủ ban đêm: bật rồi tắt (1 → 0).
- Vệt trăng trên gối (ảnh CPU): độ sáng ~1,35 so với ~0,55 của phòng.
- Mèo: tới giường ~27 s sau khi cô nằm, nằm ở độ cao 0,63 m (mặt chăn), nhảy xuống khi cô ra mép.
- Test: stage **116/116**, app 16/16, director 25/25, brain 75/75, build ok.
- Sửa test cũ có lý do: `fix2` bỏ kiểm "máy gần" cho góc qua cửa sổ; `home` kiểm chỗ của cô là giường, hông ở trước mép, rồi nằm.

## Ảnh
- `docs/review/stage-night/strips-cpu.png`: hàng trên đi ngủ, hàng dưới dậy (CPU, không bóng).
- `docs/review/stage-night/night-cpu.png`: 8 góc đêm (CPU).

## Chưa làm / còn biết
- **Chưa xem trên GPU** (không có GPU ở đây). Ánh trăng, bóng, đom đóm thật cần xem `?sheet=night`.
- Tay chibi ngắn nên mũ tự đi nốt tối đa ~5 cm khi cởi/đội.
- Bước ra sau khi đứng lên (có từ stage-motion2, ghế cũng vậy): đầu `walk_slow` hông đi nhanh 2–4 cm/khung vài khung. Test đêm chỉ kiểm phần giường.
- Ảnh CPU không có bóng Nana, đầu giường không chắn sáng.
- Mèo cần ~27 s mới lên giường.
- Cây não: khủng hoảng "ngồi dậy khẽ" giờ cho cô dậy hẳn (đi qua chuỗi dậy).
- Góc qua cửa sổ thấy song cửa trong khung.
- Chăn là các khối hộp.
- Dòng Activity trên app chưa có chữ riêng cho các act mới.

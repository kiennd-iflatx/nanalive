# Nộp: agent/stage-motion (Nana cử động mượt hơn)

Nhánh `agent/stage-motion` từ `dev` (5c2e36c). Chỉ sửa `stage/` (và tài liệu này, ảnh trong `docs/review/stage-motion/`).

## Đã làm
1. **Đi**
   - **Chân chạm đất đứng yên** (`nana.lockFeet`, lớp `Planter`): sau mỗi khung, thân được dời đúng bằng quãng chân trụ lẽ ra trượt, nên chân trụ không trượt. Chân trụ là chân thấp hơn; chân đang vung tới chưa thay trụ cho tới khi chạm đất hoặc bắt đầu lùi (gót chạm). Không bao giờ kéo lùi thân.
   - **Dáng đi tự soạn làm lại theo chu kỳ bước thật** (`gaitKeys` trong `clips.js`): gót chạm 0, bàn chân phẳng, giữa trụ, nhấc gót, rời mũi 0,6, gối co nhất 0,75 (chân nhấc khỏi đất), với chân 0,9; chân kia lệch nửa chu kỳ. Hai chân cùng chạm đất lúc gót chạm, hông thấp nhất ngay sau gót chạm, tay đánh ngược chân. Áp cho `walk`, `walk_slow`, `walk_carry` (`jog` giữ nguyên, live dùng `ual_jog`).
   - **Tốc độ đo trên chân Nana** (`gaitSpeed`): `walk` 0,70 m/s, `walk_slow` 0,37, `walk_carry` 0,55, `ual_walk` 0,46 (số cũ ghi tay: 0,8 / 0,35 / 0,45 / 0,4). Tốc độ phát clip = tốc độ muốn ÷ tốc độ đo (0,45–1,35 lần). `ual_walk` vẫn được chọn khi tốc độ muốn ≤ 0,62 m/s, nhanh hơn thì dùng dáng tự soạn.
   - **Bắt đầu/dừng**: tăng tốc 1,1 m/s², giảm tốc 0,9 m/s² theo quãng còn lại. Dừng trên chân đang trụ khi quãng còn lại bằng chỗ chân trụ đứng; chân kia **bước khép** (nhấc lên một vòng cung 0,5 s, không lê). Vài cm cuối trôi vào ở 0,25 m/s.
   - **Quay**: góc ≤ 92° thì vừa đi vừa quay (đi vòng cung), lớn hơn mới quay tại chỗ bằng bước (`turn`, chân nhấc cao hơn: đùi 20°, gối 40°). Tốc độ quay tăng/giảm dần (tối đa 2,6 rad/s, gia tốc 7 rad/s²); quay tại chỗ quay quanh **chân đang chạm đất**. Quay mặt cuối cùng chờ bước khép xong.
2. **Chuyển động tác**
   - **Mọi động tác tự soạn đi qua các khóa liền mạch** (`animator.compile/sample`): đường cong bậc ba đơn điệu theo từng góc (Fritsch–Carlson). Khớp giữ tốc độ khi đi qua một khóa cùng chiều, chỉ dừng ở chỗ đổi chiều hay chỗ giữ; không vọt quá; vòng lặp nối hai đầu. Trước đây mỗi khóa đều dừng hẳn (kiểu rô-bốt). `clip.interp = 'ease'` để giữ kiểu cũ; clip thư viện UAL nội suy thẳng giữa các mẫu.
   - **Trộn có làm mềm hai đầu** (smoothstep trên trọng số, cả lớp tay và IK). Đổi tư thế lớn thì trộn lâu hơn: không khớp nào quay nhanh quá khoảng 300°/s (tối đa 0,9 s).
   - **Ngồi bệt xuống** (`sit_floor_down`, 1,3 s, quỳ một gối rồi ngồi): dùng khi từ đứng/ngồi ghế sang ngồi đất hoặc nằm. Ngủ giờ là đứng → ngồi bệt xuống → nằm xuống → ngủ. Ngồi ghế, đứng lên, ngồi dậy, đứng dậy từ đất dùng các clip đã có.
   - **Đồ cầm không biến mất tức thì** (`PropRig`): đồ cũ thu nhỏ vào tay trong 0,22 s, đồ mới lớn ra từ tay trong 0,3 s; trong lúc đó **tay hạ về phía hông** (cánh tay 10°, khuỷu 24°, hình chuông 0,52 s) như cất đi và lấy ra. IK bám móc của đồ vẫn tính theo kích thước thật khi đồ đang lớn/nhỏ. Tờ ảnh và góc lab hiện đồ ngay (`props.settle()`).
3. **Sống khi đứng yên**
   - **Thở luôn**: ngực lên xuống 1,1° chu kỳ 3,8 s (ngủ 1,8°, 5,2 s), cả lúc làm việc, ngồi, ngủ.
   - **Liếc nhìn** (`nana.stepGlance`): đứng/ngồi nghỉ thì 3,5–7,5 s một lần, liếc 1,4–2,8 s, đầu quay tối đa 0,9 rad (~50°); đang làm việc thì 8–16 s một lần, ngắn hơn, tối đa 0,5 rad. Nhìn gà, mèo, chó gần (≤ 7 m, trong ±110°), **máy quay 12 %** khi ở gần (stage tự đưa vị trí camera lần vẽ cuối), còn lại nhìn quanh. Không liếc khi đi, ngủ, đang ngồi xuống/đứng lên, khi tay đang với (mắt theo tay), hay khi đã được bảo nhìn đâu. Quay đầu chậm hơn khi liếc (k 3,2).
   - Chớp mắt (2–5 s) và đổi trọng tâm (`idle`) như cũ.
4. **Kiểm bằng số và ảnh**
   - `src/lab/motion.js`: `record` (chạy Nana từng khung trong node), `footSlide` (cm chân trượt khi đang chạm đất, ngưỡng 1,2 cm trên điểm thấp nhất), `jerk` (gia tốc góc lớn nhất của khớp, °/s²), `stillness` (đoạn dài nhất không khớp nào quay > 0,5°/s), `props` (thời gian đồ đi/đến).
   - `node stage/scripts/motion-report.js [--ual]`: bảng số của các lượt cố định + 45 lượt đi.
   - Chuỗi khung: `character-lab.html?strip=walk,sit,stand,pick` (GPU, 8 khung/chuỗi, `&cell=200`), CPU: `node stage/scripts/snap.js strip:walk,sit,stand,pick [out.png] [--ual]`.

## Số liệu (cùng thước đo, dev 5c2e36c → nhánh này; dáng tự soạn, `--ual` ghi riêng)
| lượt | trượt chân TB / lớn nhất (cm) | gia tốc khớp khi đổi act (°/s²) | đứng yên lâu nhất (s) | đồ cầm |
|---|---|---|---|---|
| đi 4 m | 6,7 / 9,1 → **0,2 / 2,7** | | 0,13 → 0 | |
| đi chậm 2,5 m | 8,5 / 17,2 → **0,6 / 7,8** (UAL 3,4 / 7,4 → 0,2 / 1,9) | | | |
| đi chéo 3 m | 7 / 15 → **0 / 0** | | | |
| quay lại 180° + đi | 13,6 / 22,2 → **0,9 / 10,3** | | | |
| mang giỏ | 7 / 20,9 → **0,8 / 10,8** | | | +giỏ 0 → 0,27 s |
| ngồi uống trà | 7,1 / 7,2 → 7,7 / 8,2 | 4416 → 4321 | 1 → 0,23 | +tách 0 → 0,27 s |
| đứng lên đi quét | 6,3 / 7,9 → 9,5 / 9,5 | 5290 → **3342** | 0,67 → 0 | −tách 1 khung → 0,23 s; +chổi 0 → 0,27 s |
| đi ngủ | 0 | 8460 → **1862** | 0,4 → 0 | |
| 6 act liền nhau | 0 | 8942 → **5729** | 0 | mỗi lần đổi: 1 khung → 0,23 s đi + 0,27 s đến |
| 45 lượt đi (0,3–6 m; 0/60/150°; 0,4/0,6/1 m/s; quay mặt cuối) | bước > 5 cm: 187/557 → **37/570**; lớn nhất 25 → 17,3 (UAL 160/513 → 99/605; 26,6 → 24,6) | | | tới nơi 45/45, đúng chỗ ≤ 5 mm, đúng hướng |

- Bước đi đều (giữa đường) **0 cm** trượt ở cả dáng tự soạn lẫn UAL; trượt còn lại nằm ở bước khép và quay tại chỗ.
- Test: stage **103/103** (thêm `test/motion.test.js` 10 test; `act-map.test`: chờ 110 khung thay 60 vì đi ngủ giờ qua ngồi bệt). Build ok. App 16/16, director 22/22.
- Ảnh CPU: `docs/review/stage-motion/strips-cpu.png` (4 hàng × 8 khung: đi, ngồi xuống, đứng lên, đổi đồ cầm), `strip-walk-ual-cpu.png` (đi bằng UAL).

## Chưa làm / biết rồi
- **Chưa xem GPU**: cần phiên chính chụp `character-lab.html?strip=walk,sit,stand,pick` và xem stream (bước đi, bước khép, đồ thu/lấy, liếc).
- **Ngồi xuống/đứng lên vẫn lê chân ~8–10 cm**: đùi quay 90° đưa bàn chân ra trước mà hông không lùi. Sửa đúng thì phải dời hông lùi ra sau lúc ngồi, tức đổi chỗ đứng của mọi ghế trong `home.json`. Chưa làm vì đụng vị trí các chỗ đã duyệt. Đứng lên xong cô vẫn đứng ngay chỗ ghế như cũ.
- **Dừng và quay tại chỗ với dáng UAL còn trượt nhiều hơn** (45 lượt: 99/605 bước > 5 cm, lớn nhất 24,6 cm); dáng tự soạn 37/570. Chủ yếu ở bước khép của UAL và lúc quay mặt 150° ở đích.
- **Liếc và máy quay**: director đọc hướng mặt từ xương đầu, nên một cái liếc (≤ 50°, 1,4–2,8 s) có thể làm director đổi góc. Gợi ý cho director: lấy `walkHeading` + `nana.headSpan().mid`, hoặc bỏ qua khi `nana.glance` đang có (`{ kind: 'hen'|'cat'|'dog'|'camera'|'about' }`).
- Nhịp liếc, độ thở, thời gian thu/lấy đồ đặt bằng mắt trên CPU; có thể cần chỉnh sau khi xem GPU.
- Thêm thời gian: đi ngủ dài hơn 1,3 s (ngồi bệt xuống trước). Đến đích có thể chậm hơn tới 1 s (bước khép, quay mặt từ tốn).
- `jog` tự soạn chưa làm lại theo chu kỳ (live dùng `ual_jog`).

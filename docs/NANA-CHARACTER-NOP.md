# NANA-CHARACTER — nộp: nhân vật A (Nana mới), phần A của NANA-V2-DEV

Nhánh `agent/nana-character` (từ `dev`). Phạm vi: §2 (nhân vật) + §4 (phần `stage.nana`, `createStage` tối thiểu) + §5
trang `character-lab`. Phần B (nhà, `home-lab`, `setCrop` vẽ thật) để việc sau. Không sửa `brain/`, `stream/`, `director/`, `app/`.

Chạy (trong `stage/`): `npm install`, `npm test`, `npm run build`, `npm run dev` → `http://127.0.0.1:5201/character-lab.html`.

Đã làm theo 3 chỉnh trên PR #1 (comment 7871832899, 7871906714, 7871952788): mặc định `ranger`; kho UAL (CC0) nạp lên
xương Nana và được ưu tiên khi có clip hợp; IK hai tay `nana.reach` + mục thử trong lab.

## Vòng 3 (ảnh vòng 2 quá tối, PR #1 comment 7872514308; hình dáng giữ nguyên)
- **Trang thử vẽ như app live**: `src/live-look.js` (nạp ĐẦU TIÊN trong trang) chép từ game các luật vẽ: tắt colour
  management, đèn theo đơn vị r128 (×π, `engine/look.js`), shader toon nén màu trắng + cuộn sáng (`TAME`, `SHOULDER` của
  `engine/kit.js`, có chốt chỉ vá 1 lần); `src/live-light.js` (không tác dụng phụ, thư viện dùng được): `LOOK` của
  `game/ambience.js` y nguyên (ban ngày: trời 0xe8ecd2, nắng 0xffeed8 × 0.5, hemi 0xf6f6ff / 0xe0e0d0 × 0.69), hướng
  nắng (28, 30, 12) và renderer như `engine/engine.js` (xuất linear, không tone mapping, bóng PCF).
- **Nana dùng vật liệu toon của live** (`kit.js` toonMat + màu đỉnh: 3 dải nắng 0.45 / 0.78 / 1, flat shading) thay cho
  MeshStandardMaterial (nguyên nhân tối: Standard + xuất linear + đèn không ×π).
- **Ảnh ghép**: nền màu trời của live, đèn `LOOK.day`, bóng trên sàn; `&light=warm|golden|dawn|dusk|night` để xem giờ
  khác. `createStage` đổi giờ bằng chính các khoá `LOOK` (giờ → khoá: đêm, rạng sáng 6, ngày 8, chiều 15, vàng 17.5,
  hoàng hôn 19, đêm 20.5), renderer như live khi colour management tắt.
- **Bảng màu ranger lấy mẫu từ `turnaround.png`** (mặt sáng): da 0xf6cfac, tóc 0x8e5e3e, gilê + mũ 0x84a05e, áo
  0xf4e9ca, short 0xd9c9a2, ủng 0x986b48. Dưới nắng ngày của live, mặt trước ra ≈ ×1.03 màu bảng (nên ≈ ảnh mẫu).
- Test thêm `test/live-look.test.js`: đèn = `ambience.js` LOOK từng số (đọc file game), luật shader bật và chỉ vá 1 lần,
  Nana dùng toon, màu không bị đổi sRGB → linear. Ảnh phác CPU cũng tính theo đèn ngày của live.

## Vòng 2 (sửa theo ảnh GPU `docs/review/nana-character-r1/`, PR #1 comment 7872355742)
1. **Tóc**: bỏ hai búi vuông xoay (nhìn như cánh); ranger có **hai búi tròn** (3 khối chồng chéo + đỉnh sáng) ở phía trên
   hai bên đầu, trên tai, cạnh mũ; mái lởm chởm nâng lên cho thấy mắt + lông mày; tóc mai rủ hai bên mặt giữ nguyên.
2. **Mũ lưỡi trai**: chóp + nút đỉnh + **lưỡi trước** (1.0 × 0.5, chúc xuống 7°), huy hiệu chân thú ở mặt trước chóp;
   bỏ lưỡi rộng bằng cả đầu.
3. **Thân**: rộng 0.96 → 1.06 và dày 0.56 → 0.74 (nhìn ngang); vai, cánh tay dời ra (xương tay x 0.64 → 0.70, chân
   0.25 → 0.27); áo sơ mi **kem cộc tay** lộ giữa **gilê xanh mở** (2 vạt trước, 2 bên, lưng, nắp túi), **còi bạc** trên
   dây xám, quần **short be** (màu riêng, không chung màu áo), tất kem, ủng nâu; **tay dang ~13°** khi đứng.
4. **Mắt**: to hơn (0.30 × 0.40), viền nâu đậm, tròng nâu sáng ở nửa dưới, 2 đốm sáng, mi trên + đuôi mi; **lông mày
   ở mọi mặt** (mặt nào chưa có thì thêm lông mày mềm).
5. **Động tác**:
   - `idle` tự soạn: đứng thẳng, thở, **chuyển trọng tâm nhẹ** trái/phải (hông lệch 2.5°, gối chân thả lỏng chùng 4°),
     chu kỳ 6.4 s. **Bỏ UAL cho idle và ngồi ghế** (`ual_idle` là thế đứng chéo chân, xoay người; ngồi UAL trông như quỳ):
     UAL chỉ còn cho đi / chạy; `ual_idle`, `ual_sit`… vẫn gọi được bằng tên.
   - `sit_chair` tự soạn trên **ghế đẩu** (ảnh ghép + trang thử có ghế, mặt ghế 0.24 m).
   - `pick_fruit`: thân bớt nghiêng (lưng -6° → -2°, đầu -22° → -16°, kiễng 30° → 16°).
   - `stir`: có **bếp + nồi ngang ngực** (miệng nồi 0.67 m) trong ảnh ghép và trang thử; khi sân khấu có móc `pot`,
     **IK đưa lòng muôi vào trong nồi, khuấy vòng 4 cm**, tay trái giữ quai nồi (`pot.handle`); thân bớt cúi.
   - `sweep`: **hai tay cầm chổi**, chổi sát người: tay phải thấp trên cán, IK đưa đầu chổi quét tới lui trên sàn cạnh
     chân phải, tay trái nắm đầu cán (`broom.top`) ở ngực; thân bớt vặn (18° → 8°), bớt cúi.
   - IK mới: `reach(…, { tip: 'ladle.bowl' })` đưa **đầu đồ cầm** (không chỉ nắm tay) tới đích; `circle: [rx, chu kỳ, rz]`
     (khuấy, quét); đích `{ local: [x, y, z] }` theo khung của Nana; động tác có thể tự khai `reach` (bật khi động tác
     chạy, thả khi đổi; thiếu móc thì bỏ qua). Mặt phẳng gập khuỷu cố định (ra ngoài, xuống, ra sau) cho khỏi lật;
     đầu nhìn theo tay tối đa cúi 14°, quay 29° (đầu to che mặt).
6. **Trang ảnh ghép**: ánh sáng ấm (trời 0xfff3e2, nắng 0xffdcae thấp phía trước-trái), **bóng mềm** trên sàn (PCF soft,
   bán kính 6), màu như live (tắt colour management, xuất linear, không tone mapping như `engine/look.js` của game);
   `createStage` cũng xuất như vậy khi colour management tắt.

## Đã làm
- **Khung xương** (`src/nana/rig.js`): 25 xương tên Mixamo (bỏ tiền tố `mixamorig`), có bảng tên VRM; tư thế nghỉ đứng
  tay buông, nhìn +z, trái nhân vật = +x; mỗi xương một hộp cứng (107 hộp, 1 vật liệu, màu theo đỉnh).
- **Ngoại hình** (`look.js`, nguồn: `app/game-copy/.../characters/nana.js`): **`ranger` mặc định** (tóc nâu 2 búi to ở
  góc mũ, mũ lưỡi trai xanh huy hiệu chân thú, gilê xanh, còi, short be, như `turnaround.png` + `expressions.png`);
  `farm` là bộ phụ (tóc teal, nón rơm, yếm xanh). Đổi: `nana.setLook('farm')`, `nana.setHat(false)`. Mắt to hơn game (mống mắt + 2 đốm sáng + mi).
- **15 biểu cảm** (`faces.js`, chép bộ mặt của game, ghi nguồn): neutral, smile, happy, laugh, think, surprised, sad,
  sleepy (zZ), focus, wink, talk, love, angry, scared, shy; tên Việt qua `FACE_ALIAS` (vui, cười tươi, mỉm cười, nghĩ,
  ngạc nhiên, buồn, ngủ, tập trung, nháy mắt, nói…). Tự chớp mắt 2–5 s; `talk(true)` miệng đổi 3 khung 0.08–0.16 s.
- **26 đồ cầm** (`props.js`), 13 món có **móc** cho IK (book.corner/page/spine, watering_can.spout/handle, kettle.spout/
  handle/lid, teacup.handle/rim, pan.handle/rim, ladle, bowl.rim, broom.shaft, shovel.shaft, basket, bucket, rod, knitting): đủ 10 món của phiếu (bình tưới, chổi, muôi, bát, sách, bút, kim, tách, giỏ, xẻng) + chảo,
  dao, muỗng, ấm, đan len, xúc thóc, trứng, hoa, đèn, bóng bay, giẻ, bột, cần câu, lược, khăn, xô. Mỗi động tác tự cầm
  đồ của nó; `nana.hold(tên | null, 'Right'|'Left')` ghi đè.
- **84 động tác** (`clips.js`), tự viết (CC0, không nguồn ngoài), nhóm: cơ bản 24, việc nhà 26, biểu cảm thân 21, ngồi
  làm việc 11, lớp tay 2. Đủ danh sách bắt buộc (test liệt kê từng dòng, `test/clips.test.js` `REQUIRED`):
  - §2.3: idle ×3, walk, walk_slow, jog, turn, sit_chair, sit_floor, stand_up, sleep; cook_toss, stir, wash, wipe, sweep,
    water, pull_weeds, plant, pick_fruit, feed_hens, hug_pet, carry, put_down, open_door; read, turn_page, write, sew,
    knit, drink_tea; wave, clap, laugh, think, stretch, yawn, look_around, show_off, dance, dance_2.
  - NANA-SCRIPT §6.1 top 10: walk_carry, nod / shake_head, pour, show_off, kneel / squat, open_door / close_door,
    sit_floor / sit_edge, sway, sniff, turn_page.
  - Thêm theo việc: sit_write, sit_read, sit_tea, sleep_turn, chop, knead, well_crank, sew, knit.
  - Thêm từ §6.1 #11–20: wash_face, taste, fold, brush_hair, run_cover (chạy che đầu), fish + fish_cast, sit_rock,
    pick_low, sleep_side, lie_down, sit_up_bed, stand_up_floor, dance_spin, cheer, sulk, shock, cover_face, bow,
    balloon, point, wish, ring_bell.
- **Bộ trộn** (`animator.js`): crossfade 0.35–0.4 s (slerp có trọng số), động tác 1 lần tự về vòng lặp trước, `next`
  nối (sit_down → sit_chair), lớp tay theo mặt nạ xương, `play()` trả Promise (1 lần: khi xong; vòng lặp: khi bị thay).
- **Điều khiển** (`nana.js`): đúng §4: `play, layer, walkTo, face, talk, lookAt, hold, position, heading, update`.
  `walkTo`: quay tại chỗ (động tác `turn`) nếu lệch > 40°, rồi đi; tốc độ chọn dáng (< 0.8 đi chậm, > 1.7 chạy); né vật
  cản (vòng tròn `{x,z,r}`), chậm lại khi rẽ gắt, tới nơi quay theo `facing` của điểm. `lookAt`: cổ 40 % + đầu 60 %.
- **Bảng nối** `src/act-map.js`: 27 act của `resident.json` + 3 posture + `fishing` (planner) → động tác + đồ + mặt +
  biến thể + động tác rắc thêm (lật trang khi đọc, gật khi ngồi hiên…). `nana.actor.act(tên, { mood, hold })` tự ngồi
  xuống / đứng lên / nằm / ngồi dậy trước khi vào act; đang ngồi mà vẫy thì chỉ tay vẫy; act 1 lần xong về tư thế nghỉ
  (không quay lại act cũ). `nana.actor.react('yes'|'no')` = gật / lắc đầu chồng lên khi tay bận.
- **createStage** (`src/index.js`): đúng chữ ký §4; tạm có nền cỏ, ánh sáng theo giờ (đổi mượt ~3 s, qua nửa đêm đi đường
  ngắn), `spots` mặc định 9 điểm (ghi đè bằng `home.spots`), `home.obstacles`; `setCrop` chỉ lưu số (phần B vẽ).
- **Kho UAL** (`ual.js` + `retarget.js`, file `assets/ual/UAL1_Standard.glb` trên `dev` 534bd73, CC0): 19 trong 43 clip
  nạp lên xương Nana (bảng tên Unreal → Mixamo: pelvis, spine_01..03, neck_01, Head, clavicle/upperarm/lowerarm/hand,
  thigh/calf/foot/ball; cũng nhận tên Mixamo và VRM). Chuyển theo hướng xương trong không gian thế giới (T-pose của UAL
  về I-pose của Nana), hông dịch theo tỉ lệ chiều cao hông. `createStage` nạp sẵn trong trình duyệt (`library: false` để
  tắt); `nana.useLibrary = false` để dùng toàn đồ tự soạn. Tốc độ đi của từng clip đo bằng tốc độ bàn chân chống trên
  xương Nana (không trượt chân): đồ tự soạn walk 0.8, walk_slow 0.35, jog 2.2, walk_carry 0.45 m/s; UAL đi 0.4, chạy 1.7.
- **IK hai tay** (`ik.js`): `nana.reach('Left'|'Right', đích | null, { blend })`, đích = điểm `{x,y,z}`, một Object3D (đi
  theo), móc của đồ đang cầm (`'book.page'`, `'watering_can.spout'`) hoặc móc của sân khấu (`stage.addHook('door.handle',
  obj)`). Giải 2 xương (cánh tay + cẳng tay, cổ tay giữ của động tác) bằng định lý cos trong không gian thế giới, khuỷu giữ
  mặt phẳng gập của động tác, trộn vào/ra theo `blend` (0.35 s); đồ cầm gắn tay nên đi theo; đầu tự nhìn theo tay nếu chưa
  `lookAt`. Promise = true khi tay tới (< 3 cm). **Tầm với chỉ ~0.37 m từ vai** (tay chibi ngắn): điểm đứng phải sát đồ.
- **Trang thử** `character-lab.html`: chọn động tác A, B (cả clip UAL), "A rồi B" với thời gian trộn; chạy act của
  brain; gật / lắc; biểu cảm; đồ cầm; lớp tay; **với tay (IK)**: chọn tay + đích (nồi trên ghế đẩu, nắm cửa, kệ, móc của
  đồ đang cầm) → "Với tới" / "Thả", hiện độ lệch cm; ngoại hình + nón; xoay 360°; nói; nhìn máy; bật/tắt UAL; tốc độ
  0.1–2×; đi quanh; đổi giờ. Kéo chuột để xoay.

## Động tác nào dùng UAL / tự soạn / IK
- **UAL** (khi đã nạp, `LIBRARY_PREFER` trong `act-map.js`, vòng 2): đi `walk` / `walk_slow`→`ual_walk` (khi xin ≤ 0.56 m/s),
  chạy `jog`→`ual_jog`; múa: `ual_dance` là một biến thể của `life_dance`; `talk(true)` khi đang ở `ual_idle` / `ual_sit`
  → `ual_idle_talk` / `ual_sit_talk`. Đứng chờ và ngồi ghế dùng đồ tự soạn (vòng 2).
  Có sẵn để dùng tay: `ual_walk_formal`, `ual_crouch`, `ual_crouch_walk`, `ual_fix_kneel`, `ual_interact`, `ual_pickup`,
  `ual_push`, `ual_raise` (+`_hold`, `_end`).
- **Tự soạn** (UAL bản miễn phí không có): mọi việc nhà (nấu, khuấy, thái, nhào, rửa, lau, quét, tưới, nhổ cỏ, trồng, hái,
  cho gà, ôm thú, bê, đặt, mở/đóng cửa, rót, quay tời, ngửi, kéo chuông, rửa mặt, nếm, gấp, chải tóc), ngồi làm việc (đọc,
  lật trang, viết, may, đan, trà, câu cá), biểu cảm thân (vẫy, vỗ tay, cười, nghĩ, vươn vai, ngáp, nhìn quanh, khoe, múa,
  reo, dỗi, giật mình, che mặt, cúi chào, bóng bay, chỉ, ước, gật, lắc), nằm / ngủ / trở mình, quỳ, ngồi xổm, ngồi bệt,
  ngồi mép, đi chậm, đi mang đồ, chạy che đầu, quay người.
- **IK**: `stir` (muôi vào nồi + tay trái giữ quai, khi có móc `pot`), `sweep` (đầu chổi trên sàn + tay trái đầu cán) tự
  bật; còn lại gọi `nana.reach` khi cần: quai nồi / nắm cửa / góc sách (`reach('Left', 'book.corner')` khi tay phải cầm
  sách) / vòi bình tưới. Phần B thêm móc của nhà (bếp, cửa, kệ) thì các act tự chạm đúng đồ.

## Thêm / đổi so với §4 (bên chủ cần biết)
- Thêm: `nana.reach`, `stage.hooks` + `stage.addHook`, `nana.hooks`, `nana.useLibrary`, `createStage(…, { library })`,
  `loadUAL()`.
- Thêm: `stage.scene`, `stage.renderer`, `stage.render(camera)` (app giữ máy quay), `stage.obstacles`, `stage.dispose()`,
  `stage.timeOfDay`, `stage.crops`; `createStage(null)` chạy không GPU (test). `createStage` nhận thêm `look`.
- Thêm: `nana.actor` (bảng nối act), `nana.walkTo(…, { carry: 'bucket' | true })` đi mang đồ, `nana.motion`,
  `nana.setLook`, `nana.setHat`, `nana.object3d`, `nana.hold(prop, hand)` có tay. `nana.face(null)` = mặt theo động tác.
- Tên đổi: không.

## Chụp ảnh ghép (phiên chính chạy trên GPU)
```
cd stage && npm install && npm run dev        # cổng 5201 (strictPort); dừng bằng đúng pid của vite khi xong
# mỗi trang vẽ xong thì document.title = "sheet ready"
chrome --headless=new --use-angle=vulkan --window-size=1440,800  --screenshot=/tmp/nana-turn.png  "http://127.0.0.1:5201/character-lab.html?sheet=turn"   # 8 hướng
chrome --headless=new --use-angle=vulkan --window-size=1500,1000 --screenshot=/tmp/nana-faces.png "http://127.0.0.1:5201/character-lab.html?sheet=faces"  # 15 biểu cảm
chrome --headless=new --use-angle=vulkan --window-size=1440,1140 --screenshot=/tmp/nana-clips.png "http://127.0.0.1:5201/character-lab.html?sheet=clips"  # 12 động tác
chrome --headless=new --use-angle=vulkan --window-size=1500,1300 --screenshot=/tmp/nana-ual.png   "http://127.0.0.1:5201/character-lab.html?sheet=ual"    # 19 clip UAL
chrome --headless=new --use-angle=vulkan --window-size=1568,2380 --screenshot=/tmp/nana-all.png   "http://127.0.0.1:5201/character-lab.html?sheet=all"    # cả 84 tự soạn
# trang ảnh ghép tự nạp UAL như live (&ual=0: chỉ đồ tự soạn); &look=farm: bộ phụ; ?sheet=wave,stir,sit_tea để chụp vài động tác bất kỳ
```
Mọi ảnh ≤ 1600 px ngang (all: 8 × 196). Đặt cạnh `docs/pictures` (Gemini) để so. Bản phác CPU (không GPU, dùng để đệ tử tự
kiểm tư thế): `node scripts/snap.js turn|faces|clips|ual|all [out.png] [--ual]`.

## Số đo
- `npm test`: **39/39 xanh** (9 file, vòng 3): đủ tên động tác bắt buộc; mỗi clip đúng xương / thời gian / mặt / đồ; vòng lặp
  khép (lệch < 2° ở chỗ nối); ≥ 10 mặt; trộn không giật (< 20°/khung ở 30 fps; không trộn thì 40–130°); Promise của
  động tác 1 lần + về vòng lặp; lớp tay chỉ đổi xương trong mặt nạ (khác 0.00°); `walkTo` quay trước rồi đi, tới đúng
  < 7 cm, nhìn đúng hướng; né vật cản (cách tâm > 0.5 m); chớp ≥ 2 lần / 12 s; miệng đổi khung khi nói; đồ cầm; lookAt;
  bảng nối: mọi act/posture/micro của resident.json + mọi `act:` trong `brain/src` có tên, mọi tên tồn tại, mỗi act vào
  đúng động tác; retarget T-pose → I-pose (tay đúng chỗ < 2 cm, hông dịch đúng tỉ lệ); createStage + đổi giờ mượt; **UAL**: 19 clip nạp,
  bàn chân không xuống đất, vòng lặp khép (< 6°), có UAL thì đứng/đi/nói dùng UAL và mọi act vẫn vào đúng; **IK**: nắm tay
  tới điểm với tới được lệch < 1 mm (4 động tác × 2 tay × 4 điểm, Nana xoay và dời chỗ), trộn vào không giật, thả ra trả
  đúng động tác, tay trái tới góc sách tay phải đang cầm, móc của sân khấu + đầu nhìn theo tay.
- `npm run build`: qua (trang 685 kB JS, chủ yếu là three; + file UAL 7.6 MB).
- Kiểm bằng mắt: chỉ ảnh phác CPU (ảnh flat shading). Đã sửa theo ảnh: tay chạm cằm (think), miệng (drink_tea, yawn,
  taste), mũi (sniff), che mặt (cover_face), sách trước mặt (read), khuấy nồi trước bụng (stir).

## Chưa làm / biết lỗi
- **Vòng 3 chưa xem trên GPU** (chỉ ảnh phác CPU, màu gần ảnh mẫu). Trắng (áo kem) bị luật `TAME` của live nén xuống
  ~0.78 nên trông ngà hơn ảnh mẫu: đúng như live, không sửa riêng.
- Vòng 1: Tư thế tay đo bằng toán (tay chibi ngắn: phải
  giơ cánh tay ~120° mới chạm mặt) nhưng có thể còn xuyên áo / lệch vài cm. Đệ tử chờ ảnh của phiên chính để sửa.
- 84 động tác tự soạn là chuyển động khối, ít khung, dễ thấy "rô bốt" hơn mocap UAL; nên xem cạnh nhau trên GPU.
- UAL trên Nana: tay chibi ngắn nên động tác UAL đưa tay lên mặt sẽ không chạm; mũ lưỡi trai che mặt khi UAL cúi sâu
  (`ual_crouch`, `ual_fix_kneel`). Vòng 2: chỉ còn dùng UAL cho đi / chạy.
- Vòng 2 chưa xem GPU: búi tóc nhìn thẳng vẫn có thể giống vành mũ (búi nằm ngay cạnh chóp mũ); thân dày hơn nên vài
  tư thế tay ôm trước ngực (vỗ tay, khoanh tay, ước) có thể xuyên vào gilê; quét nhà: tay trái đôi lúc thiếu 2–4 cm tới
  đầu cán (tay chibi), đồ cầm biến mất ngay khi đổi động tác (chưa có động tác đặt xuống tự động).
- Đi UAL chỉ 0.4 m/s trên chân Nana (tua tối đa 1.4× = 0.56 m/s): `walkTo` < 0.8 m/s dùng đi UAL, nhanh hơn 0.56 thì
  về `walk` tự soạn (0.8 m/s, tua tới 1.12). Brain xin 1 m/s sẽ thấy dáng đi tự soạn; phiên chính xem GPU rồi chốt tốc độ.
- IK: tầm với ~0.37 m; ngoài tầm thì tay duỗi hết về phía đích (không cúi người, không bước tới). Chưa có IK chân.
- `brush_hair` (lược khuất sau đầu ở góc 3/4), `fish` (cần câu ngắn 0.8 m), `dance_spin` (xoay cả hông 360°, crossfade
  cuối có thể quay ngược nhanh) cần nhìn GPU.
- Né vật cản là lái tránh đơn giản (không tìm đường): vật cản to chắn kín lối thì có thể kẹt; phần B (nhà) cần lưới đi.
- `setCrop` chỉ lưu giá trị; nền cỏ, 9 điểm mặc định là tạm cho đến phần B.
- Lần sau: phần B (nhà, móc cho IK, ghế cho `ual_sit`), sửa theo ảnh GPU.

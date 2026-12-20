# Lỗi live chủ nhân báo (gom lại, sửa 1 lượt)

- 20-12: Nana đi trên mặt nước (ao/kênh cạnh cầu) — đường đi của Nana không tránh nước (solids water của sân Zoo / nav).
- 20-12 (đã sửa 718dc0d..): chưa — máy quay góc cao mái che (Opus đang làm); trời xa ngang trống + mái tuyết nhấp nháy (Sonnet đang làm).
- 20-12: 6 bài Suno ngân suốt bài (prompt ghi humming trong Styles) — chờ chủ nhân cho tạo lại.
- 20-12: Nana đi xuyên cánh cửa đang mở (cửa nhà chính); lâu lâu đi xuyên giếng và xuyên thú (thú Zoo mới chưa là vật cản cho Nana; giếng thiếu/thiếu solid trên đường đi).
- 20-12: mái nhà nhấp nháy ở CẠNH MÁI khi có tuyết (đã giao thợ trời xa kiêm sửa).
- 20-12: sticker cảm xúc trên đầu Nana hiện xấu: nhỏ, sai vị trí (lệch xa đầu), mờ.
- 20-12: chat 12:24 từ tên thô 'con c…' ('tên mình đẹp ko') không được trả lời và KHÔNG có dòng nào trong brain.log → tìm vì sao chat không tới/không xử lý; thêm lọc TÊN (safety.hasBlocked(name)): vẫn trả lời nhưng không gọi tên, nhắc nhẹ đặt tên dễ thương.
- 20-12 (máy quay, c7c0608 đã lên live): cảnh rộng phòng ngủ không thấy Nana (chăn trùm kín, stage/src/home/night.js từ 76d3d18); cảnh chuồng gà đêm bị hàng rào che; cảnh "sky" phần lớn trời trống; ở giếng Zoo (-7.4,19.3) máy quay cắt 'covered' mỗi 4 s; bồn rửa: WIDE sau lưng 4 s; đom đóm bay trong phòng ngủ.
- 20-12: trời xa — đồi khối phẳng (64b7906) đã gỡ; làm lại theo đúng cái game Zoo nhìn thấy từ nhà riêng (phần còn lại của bản đồ?). Mái tuyết nhấp nháy cạnh mái: bản sửa polygonOffset nằm trong 64b7906 đã gỡ → làm lại.
- 20-12: mái tuyết nhấp nháy ở CẠNH HÔNG mái (mép hồi chạy theo đầu hồi tam giác, nơi bản sao tuyết snowRoof chồng lên mép ván mái) — ảnh chủ nhân 12:4x.
- 20-12 12:28: live frame — Nana đứng trên hiên dang thẳng 2 tay ngang (có thể T-pose do act thiếu clip, hoặc động tác thật) → kiểm tra act lúc đó.
- 20-12: TRONG NHÀ rực cam một màu (tường/sàn/đồ cùng màu gỗ cam + nắng chiều ngoài trời rọi vào vì mái ẩn) — báo nhiều lần, chưa sửa tận gốc → dùng ánh sáng/màu trong nhà của game (interior.js, building-view.js), tách màu tường/sàn/đồ.

## Đợt sửa 20/12 (worker bug-batch)
- ĐÃ SỬA: Nana đi trên nước (nav: nước không còn bến lội, +0,25 m lề; 0/1976 đường qua nước, chỉ cầu qua được); xuyên cánh cửa (cánh cửa mở là vật cản), giếng (lề 0,2 m), tường nhà (lề 0,15 m), thú Zoo (Nana là agent đứng yên trong space của thú, game separate đẩy thú ra).
- ĐÃ SỬA: sticker trên đầu (neo xương đầu, 1,5x ô atlas theo dpr, vị trí tròn pixel).
- ĐÃ SỬA: chat tên thô (vẫn trả lời, gọi "bạn", nhắc đặt tên đẹp 1 lần/10 phút, mọi dòng chat ghi brain.log, tên thô che). Nguyên nhân im lặng: câu trả lời chứa tên thô bị sayIsSafe chặn.
- ĐÃ SỬA: chăn phòng ngủ (đầu hiện trên gối), bỏ khung sky + coop đêm, đom đóm không vào nhà, cắt sớm khi mèo trả lời + ẩn thẻ "đang ngủ" khi mèo nói, trí nhớ sinh nhật theo giờ VN, planMaxSec 6→8 (bt.director), sticker reflex "happy".
- CHƯA XONG: giếng Zoo vẫn có vài lần 'covered' (10 -> 3 lần/50 s); bồn rửa WIDE sau lưng; T-pose 12:28 (không clip nào dang tay 1,3 m: nghi lúc tải lại trang 12:27); mục 9 (ánh sáng cam trong nhà).
- 20-12 12:51: tuyết rơi ban ngày gần như không thấy (chấm game nhỏ nhạt trên trời sáng) → to/dày hơn cho live ban ngày.
- 20-12: thời tiết đổi quá nhanh: game clock weatherAt cho đợt tuyết 5–7 phút, cách 10–15 phút (quang↔tuyết liên tục) → live cần đợt dài 20–40 phút, thưa hơn (chỉnh riêng cho live, không đụng game).
- 20-12: Nana nói "Chiều nay nắng đẹp quá" khi sân đầy tuyết → não cần biết lớp tuyết phủ (cover), không chỉ "đang rơi gì".
- 20-12: trong nhà Nana đứng XUYÊN bàn ăn (bàn của nhà mới/stage chưa là vật cản hoặc act ngồi bàn đặt sai chỗ); máy quay sát sau đầu. (đã giao thợ trong nhà)
- 20-12: bồn rửa trong bếp nhấp nháy (mặt nước xanh z-fight với mặt trong/trên bồn) — giao thợ trong nhà, kiểm luôn đồ phẳng trùng mặt khác.

## Đợt sửa 20/12 (nội thất + máy quay)
- ĐÃ SỬA (trong nhà rực cam): app/src/zoo-world.js indoorLight (máy quay trong nhà: nắng ngoài trời giảm còn 40%, màu nắng/trời kéo về trắng ấm; mượt khi cắt); build.js: tường trong kem nhạt, sàn nâu đậm, đồ nội thất màu riêng (bếp sơn kem, xưởng óc chó, bàn ăn mật ong, phòng ngủ gỗ anh đào). Game không có ánh sáng trong nhà riêng để chép (chỉ ban ngày/đêm): ảnh đối chiếu cabin game ban đêm chụp không dùng được.
- ĐÃ SỬA: bồn rửa (nước trùng mặt với thành bồn) nâng 5 mm; giá sách (lưng trùng mặt cạnh) mỏng đi.
- ĐÃ SỬA: Nana ngồi xuyên bàn ăn/bàn viết/bàn may: ghế + điểm ngồi lùi 0,2-0,26 m (home.json), có khoảng hở giữa ngực và mặt bàn.
- ĐÃ SỬA (chưa xem trên live): bồn rửa, cảnh WIDE sau lưng khi đang rửa: director/core.js không còn miễn luật 'her back' cho master wide khi Nana đã có act.
- CHƯA XÁC NHẬN: giếng Zoo INSERT:covered (không dựng lại được: ở bản thử Nana không tới giếng); T-pose 12:28 (không dựng lại: sau tải trang Nana đứng ở hiên tư thế bình thường, không clip nào giữ 2 tay ngang; chỉ dance/cheer/shovel_snow lướt qua 2 khung).
- 20-12 13:36: cảnh trong nhà ngang tầm mắt bị khoét mất mái (thấy trời, cây, chòi cây phía trên tường) — giữ mái/trần khi máy ở trong nhà, chỉ ẩn phần chắn giữa máy và Nana (giao thợ máy quay).
- 20-12: thanh thông tin hiện chữ bước nội bộ của cây (vd 'Quỳ xuống bên luống' — desc của bước trong trees/garden.json) → hiện TÊN VIỆC dễ hiểu (vd 'Chăm luống cà rốt'), bước chỉ là dòng phụ nếu tự nhiên.
- 20-12 14:2x: câu cá bước 'Mắc mồi': cần câu dựng đứng trước người, máy quay sau trục cần → cần to như cột che nửa khung/mặt Nana. Sửa: tư thế cầm cần từng bước (chĩa ra nước / đặt xuống khi mắc mồi) + director coi prop trên tay là vật chắn.

## Đợt sửa 20/12 (worker fish-seat-poll)
- ĐÃ SỬA (câu cá): cây fish.json mỗi bước có tư thế cần riêng: ngồi chờ = life_fish_wait (clip fish), MẮC MỒI = life_fish_bait (cần nằm thấp chĩa ra nước, đầu cúi), kéo cần = life_fish_reel (đầu cần chếch 45 độ), quăng cần = life_fish_cast (đỉnh cú quăng hạ từ thẳng đứng xuống ~40 độ); act mới nằm trong stage/src/act-map.js + brain/config.json. Máy quay: vật cầm dài (cần, chổi, xẻng) là vật che: director/frame.js propHides + core.js (cờ rules.propOccluder, propNear 1,6 m) bỏ ống kính mà vật đó cắt qua mặt hoặc là cột sát ống kính; live-v2.js stageShape đo vật cầm. Test director/test/prop-occluder.test.js.
- ĐÃ SỬA (phần lớn, CHƯA dựng lại được lỗi gốc): bàn ăn/ghế — máy sát sau đầu: thêm luật core.js headFrameMax 0,4 (đầu Nana > 40% chiều cao khung khi ống kính lệch > 65° khỏi mặt thì bỏ). Chạy giả lập director thật trên stage (bàn ăn 2 phía + bàn viết, 6 seed x 240 s) KHÔNG thấy cảnh sau đầu ở cả hai cờ → chưa biết nguyên nhân thật của ảnh chủ nhân (nghi hướng đầu khi cúi ăn). Cần xem lại trên live.
- KHÔNG PHẢI THẢM: ô xanh dưới bàn viết là cỏ sân sót lại (thảm của nhà chỉ ở (3,-2,4) và (3,4,-6,6), màu hồng/đỏ). 4874df8 đã cắt; kiểm bằng trang thật: 0 mảnh thấp trong nhà (cả instanced). Không đổi thêm.
- ĐÃ SỬA: bình chọn thắng khi Nana đang việc cố định (nấu cơm, ngủ…): xếp hàng, nói "Xong việc này Nana làm liền nha!", làm ngay sau việc đó (tối đa 40 phút; ngủ/giờ ngủ thì bỏ). Cờ config live.pollQueue (mặc định bật). Test brain/test/live.test.js. Dòng nói còn nằm trong code (polls.js, mặc định) — worker song ngữ cần thêm bản Anh/ngân hàng dòng.
- ĐÃ SỬA: 4 bài Somnia chuẩn hóa loudnorm 2 lượt về -20 LUFS (đo lại -20,3..-20,5; mp3 192k); catalog.md cập nhật ô LUFS; bản gốc ở scratchpad ngoài repo.
- ĐÃ SỬA: sàn hiên dưới mái hiên + đồ trên hiên không phủ tuyết (zoo-world.js uPorch, cờ PORCH_NO_SNOW); xem ảnh ngày tuyết: sàn hiên màu gỗ, tuyết chỉ ngoài mái.
- Đã biết nhưng chưa sửa: act ở cầu ao (cầu vòm của Zoo) — Nana ngồi giữa đỉnh cầu, lan can che khi máy từ bên; bước "Vác cần ra cầu tàu"/"Vác cần về" vẫn tay không (không có clip vác cần); hạ/phục hồi nhịp 'Quăng cần' chỉ phát cú quăng khi mới ngồi xuống.

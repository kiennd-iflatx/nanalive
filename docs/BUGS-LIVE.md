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
- 20-12 15:3x: Nana ngồi xích đu bị RUNG/GIẬT, không mượt như Zoo (game homestead/swing.js chạy mượt) — kiểm tra cách gắn Nana vào ghế xích đu (cập nhật vị trí theo frame của game vs của body, thứ tự update, nội suy); kiểm luôn mọi đồ chơi/ghế: bập bênh, vòng ngựa, ghế bập bênh hiên, nhà cây, ghế dài. Ảnh: dáng ngồi cũng lệch (chân kẹt trong khung xích đu).
- 20-12: bảng bình chọn/học đặt GÓC TRÊN PHẢI, gọn ~2/3; dòng EN câu hỏi poll còn sót chữ Việt ("trà gừng, trà hoa cúc or peach tea").
- 20-12: xích đu: Nana ngồi LỆCH khỏi ghế (ghế đỏ bên cạnh/sau lưng, Nana lơ lửng phía trước, tay không nắm dây). Nghi: code xích đu game đặt gốc người chơi (rig game) vào điểm ngồi; Nana là rig khác (gốc ở chân, chiều cao hông khác) + body-v2 tự đặt vị trí riêng song song với nhịp đu của game → lệch + giật. Cần: Nana gắn làm con của ghế xích đu (cùng transform với ghế mỗi frame), hông khớp mặt ghế, tay IK lên dây.
- 20-12: ngựa gỗ (vòng ngựa): Nana bị GIẬT lên xuống khi cưỡi (cùng gốc lỗi xích đu: không gắn vào yên ngựa theo transform mỗi frame); camera cảnh ngựa gỗ chủ nhân khen đẹp — giữ nguyên camera.

## Đợt sửa 20/12 (worker weather-music-i18n)
- ĐÃ SỬA: thời tiết live riêng (app/src/live-weather.js, 1 khối số LIVE_WEATHER): 4 khe/ngày, 60% có đợt, mỗi đợt 20-40 phút, mờ 1,5 phút; trang đọc, brain nhận qua state (weather/cover/wet). Game không đổi. Mô phỏng 4 ngày tháng 12: 2-3 đợt tuyết/ngày, 21-37 phút; ngày hè 1 đợt mưa 30'.
- ĐÃ SỬA: brain biết tuyết phủ sân/đất ướt (state.cover, wet; layer.ground()): tag dòng mới [tuyếtphủ]/[ướt], dòng [nắng] không nói khi sân trắng, trả lời "trời thế nào" có câu "sân còn phủ tuyết", scene cho model có ground.
- ĐÃ SỬA: nhạc nhận .m4a/.wav (catalog + server /music); `npm run music:add -- <file>`; thêm 4 bài (kitchen-waltz.m4a -14.4 LUFS 3:22; cottage-christmas-eve.m4a -13.7 3:33; cottage-christmas-eve-b.mp3 -12.8 3:48 — KHÁC bản m4a nên giữ cả hai; fjord-snowfall.mp3 -15.1 4:48 night snow). File gốc đã nằm trong Thùng rác nên đã copy từ đó.
- ĐÃ SỬA: i18n: catMorning, petsAnswer (en), câu xếp hàng poll, câu hỏi poll dựng EN từ tên EN của lựa chọn ("canh chua" thêm từ điển); test bắt template; say trả lời người xem = reply+lang, không có en; say tự nói có subLang/sub (AudienceLang, 30 phút, tối thiểu 2 dòng, mặc định vi).
- Đã biết nhưng chưa sửa: bản dịch ja/ko/zh/ru/es của cả kho dòng (brain/i18n/*.<lang>.json) CHƯA viết (sub chỉ có khi lang=vi); model chưa được hỏi sub; trang chưa vẽ subLang/sub/reply.lang; cat (Mèo) trả lời vẫn tiếng Việt cho khách nước ngoài.

## Đợt sửa 20/12 (worker page: xích đu/đồ chơi, bảng, tuyết, song ngữ)
- ĐÃ SỬA (xích đu, vòng ngựa, bập bênh): Nana được đặt lên ghế SAU khi game di chuyển đồ chơi trong frame (main-v2.js gọi body.followRide() lần nữa sau zw.update; trước đó chậm 1 frame so với ghế -> rung); xích đu lấy đúng điểm ghế thật (dây 1,55 m, không dùng 2,0 m của người chơi game) qua ma trận nhóm dây; hông lùi 0,05 m theo gốc clip ngồi. Ảnh xích đu/ngựa gỗ: Nana ngồi trên ghế/yên. Camera ngựa gỗ giữ nguyên. Ghế dài/ghế hiên/chòi cây là ghế tĩnh (không có bộ cập nhật mỗi frame) nên không có độ trễ.
- ĐÃ SỬA: bảng bình chọn + học đặt góc trên phải, ~2/3 cỡ, xếp chồng (poll dưới thẻ học); dòng EN câu hỏi thay tên lựa chọn Việt bằng optionsEn (ui-poll.js checkPoll).
- ĐÃ SỬA: tuyết ban ngày dày/to/trắng hơn (zoo-world.js LIVE_SNOW: 900/màn, 6-10 px, đêm co lại như cũ).
- ĐÃ SỬA (song ngữ, quyết định chủ nhân): dòng LỚN = tiếng Anh, dòng NHỎ = ngôn ngữ khán giả (subLang, mặc định vi); trả lời người xem (reply:true / pet_say có lang) chỉ ngôn ngữ họ; ui-text.json có ja ko zh ru es; font fallback CJK. Bảng công thức nhận titleEn, forNameEn, materials[].nameEn, steps[].en (brain CHƯA gửi: hiện còn tiếng Việt).
- Đã biết nhưng chưa sửa: tay Nana chưa IK lên dây xích đu (chỉ clip tay giơ); Nana không nghiêng theo dây; chưa chụp bập bênh/ghế bập bênh hiên sau sửa; bảng công thức chờ brain gửi trường EN; sub ja/ko/zh/ru/es của lời nói chờ brain.
- 20-12 15:4x: xích đu vẫn chưa như Zoo: ghế đu lên nhưng NGƯỜI KHÔNG NGHIÊNG theo (chỉ đi theo vị trí, không theo góc quay của ghế); TAY không bám dây (cần IK 2 tay lên 2 dây ở độ cao vai); dáng ngồi chưa giống Zoo (game: chân duỗi trước, người hơi ngả). Sửa: gắn Nana làm con của ghế (theo cả vị trí + góc), tư thế ngồi xích đu của game, IK tay lên dây; kiểm luôn ngựa gỗ/bập bênh theo góc.

## Đợt sửa 20/12 tối (worker gom bug)
- ĐÃ SỬA xích đu / bập bênh / ngựa gỗ: Nana là con của bộ phận chuyển động (zoo-yard.js toys.place/grips: điểm ngồi trên nhóm dây, đòn bập bênh, con ngựa): theo cả vị trí + góc (rotation 'YXZ'), 2 tay IK lên 2 dây / tay vịn / cột; dáng xích đu của game (chân duỗi trước, ngả nhẹ). Đo 5 s: xích đu nghiêng -0,55..+0,45 rad, bập bênh ±0,27, ngựa y 0,70-0,89; sai số tay 0 mm; gia tốc y lớn nhất 0,76 / 0,62 / 0,13 mm/khung² (không giật).
- ĐÃ SỬA T-pose: nguyên nhân = khóa tay của dance / dance_spin / cheer đi qua thế 2 tay dang ngang 30 % thời gian; làm lại (tay trước ngực, khuỷu gập). Act/clip lạ -> idle (actor + animator). Test app/test/act-clips.test.js: mọi tên act của brain/cây/trang có clip; không clip nào dang ngang > 10 %.
- ĐÃ SỬA câu cá: vác cần (life_carry_rod + lớp carry_rod khi đi, cây fish.json), quăng cần lặp 10-15 s khi chờ, "Quăng cần" là cú quăng thật; đi xa không còn hết giờ giữa đường (45 s cố định -> theo quãng đường: trước đây dừng trên đỉnh cầu vòm và câu ở đó); ghế đẩu ở đầu cầu tàu (spot là ghế).
- ĐÃ SỬA thú: vắt sữa bò (ngồi xổm bên hông, xô sữa), cho cừu ăn cỏ khô, vuốt cừu (act life_milk_cow / life_feed_sheep / life_pat_sheep; con thú đứng yên, cừu quay về Nana); thú nằm/ngủ đứng dậy tránh Nana, không ngủ trong 3,5 m quanh Nana (luật người chơi của game). Đo 4 s: 0 khung chồng.
- ĐÃ SỬA bảng công thức + bảng dự án tiếng Anh: protocol.js đã cắt mất titleEn/nameEn/en -> giữ lại; dữ liệu EN trong knowledge/*.json và bt-projects.json.
- ĐÃ SỬA trong nhà 17:00: chỉnh trung tính mạnh hơn + áp dụng cả khi máy ở ngoài nhìn Nana trong nhà.
- ĐÃ SỬA cây thông: hết lễ thì cây + vật cản gỡ (kiểm ngày mỗi phút).
- ĐÃ SỬA bảng: dòng việc EN xuống 2 dòng, cắt theo từ; bảng bình chọn + học to bằng 21 % khung; các bảng cùng cột xếp chồng (bảng công thức dưới thanh thông tin, co lại nếu dài).
- Đã biết nhưng chưa sửa: mô hình nghiên cứu (brain/src/mind) chưa xin titleEn/ingredientsEn/steps[].en cho công thức mới học (chỗ lưu đã nhận); cần câu vác chếch lên trước chứ chưa gác hẳn trên vai; nhịp đạp chân xích đu không khớp pha dây; chưa xem trên live.
- 20-12 17:1x (lần thứ 5–7): Nana ĐỨNG XUYÊN bàn ăn lúc "Pha trà mật ong nghỉ tay". Gốc (main session dò): spot teaNorth → alias diningTable (zoo-layout.js:119) = chính cái bàn; act đứng (home_tea, đọc, nhật ký) đặt vào tâm bàn. Các lần trước chỉ lùi ghế/điểm ngồi. Sửa tận gốc: spot đồ đạc → điểm tiếp cận (ghế/điểm đứng trước mép); chốt chặn runtime (thân Nana chồng vật cản → đẩy ra điểm trống + log); test duyệt MỌI spot × act không chồng đồ.
- 20-12 17:2x: tưới vườn — bình tưới KHÔNG nằm trong tay (nghiêng sai, tay trống bên cạnh); máy quay cận cảnh macro chỉ thấy bình, mất Nana. (giao thợ cưỡi chó, sau bàn ăn: chuôi bình vào lòng bàn tay, kiểm mọi đồ cầm tay ≤ 3 cm; khung tay phải có thân + cây)
- 20-12 17:3x: đi XUYÊN cầu vòm (chân lọt trong mặt cầu/lan can), "xuyên nhiều thứ" (cửa, giếng, thú như các báo trước). Gốc cần sửa 1 lần: mọi đường đi lập trên lưới vật cản đủ mọi vật rắn (+ thú động), cầu/cầu tàu là MẶT ĐI có độ cao, test đi giữa mọi cặp chỗ không chồng vật cản, chốt chặn runtime. (giao thợ cưỡi chó, ngay sau bàn ăn)

## Đợt sửa 20/12 tối (worker dogride: bàn ăn, đi xuyên, bình tưới, chim, thú)
- ĐÃ SỬA GỐC (dd3d970) đứng xuyên bàn ăn (job trà): ngồi ghế bàn ăn rồi act ĐỨNG (home_look) → actor stand_up + bước tới 0,3 m = giữa bàn (-3.00,-3.03). Giờ: act đứng tại chỗ ngồi → điểm tiếp cận cạnh ghế; bước ra khỏi ghế không vào vật cản; guard runtime đẩy ra + log '[body] guard'. Test app/test/furniture-access.test.js (mọi spot brain × mọi kiểu act).
- ĐÃ SỬA GỐC (b0b4835) đi xuyên cầu/đồ: cả mặt cầu kể cả lan can là "đi được", đường kéo thẳng chạy dọc lan can; nhiều đồ của game không có khối đặc (bù nhìn, kính thiên văn, cột phơi đồ, cột cổng, ghế dài, gỗ, chòi chim, biển). Giờ: dải giữa cầu, lan can là khối đặc, thêm khối đặc, ghế ngoài hiên chặn đường; guard khi đi '[body] walk guard'. Test app/test/walk-solids.test.js.
- ĐÃ SỬA (76776ab) bình tưới: nằm ngửa, vòi chĩa trời, quai lệch tay → xoay 1,65 rad, quai trong nắm tay, vòi chúc xuống luống; đồ tay trái của act trước (xô) không còn dính qua câu cá/đọc sách. Test stage/test/prop-grip.test.js.
- ĐÃ SỬA (6a5c527) thú là vật cản động: nhìn trước 1,5 m, bước vòng / chờ; thú sân stage nhường đường. Test stage/test/animal-movers.test.js.
- ĐÃ SỬA (0f37477, 7c4e1c9) chim: -8 dB, hót từ cây, tắt trong nhà / gần nhà ≤ 6 m; tiếng thú trại từ chuồng.
- CHƯA LÀM: cưỡi chó, chó mèo cắn nhau, gợi ý chat to ở giữa trên (hết ngân sách worker); máy quay cận bình tưới (macro che mất Nana) chưa sửa; chó khi cưỡi dùng luật vật cản (chưa có cưỡi chó).
- Đã biết: stage mặc định (không phải layout live) vẫn đi qua giếng/ao (chỉ log); thú sân game (bò, cừu…) chỉ được né + tự nhường theo game, không bị đẩy.

# Nana live — nhạc: MỘT bảng này là nguồn duy nhất (brain đọc lại mỗi vài phút, không cần khởi động lại)

Thêm bài = thêm 1 dòng vào bảng + bỏ file mp3 vào thư mục này. Không sửa gì khác. Đo LUFS bằng `ffmpeg -i f.mp3 -af ebur128 -f null -` (dòng "I:" ở Summary).
Cột: **Scenes** = các cảnh bài hợp (cách nhau dấu cách): morning day garden kitchen chill sunset evening night sleep rain snow study christmas.
**E** = năng lượng 1 (êm phẳng) – 3 (sôi). **LUFS** = độ ồn đo được (brain tự chỉnh volume theo cột này để mọi bài ra cùng mức). **Fav** = 1: bài chủ nhân thích, được ưu tiên lúc hoàng hôn / xích đu / hiên.
**Set** = nghệ sĩ hay bộ bài: không phát 2 bài liền cùng Set. Số liệu chọn bài (giờ, thời tiết, nghỉ im lặng, lễ) ở `brain/config.json` mục `music`.
Suno: tải 19–20/12 từ suno.com/me. Cột Scenes/E do đệ tử chấm theo tên + thể loại + độ ồn (chưa nghe từng bài): sửa tay nếu thấy lệch.

| File | Title | Set | License | Scenes | E | LUFS | Dur | Fav | Notes |
|---|---|---|---|---|---|---|---|---|---|
| rain-paper-window-1-835de7e3.mp3 | Rain on the Paper Window | suno-rain-window | Suno (của chủ nhân) | rain | 1 | -15.3 | 5:59 |  | shakuhachi, drone ấm, chuông chùa xa, nam hum trầm hoà sáo, 56 BPM, trang nghiêm yên; camera: cận tay/mặt, giữ lâu |
| rain-paper-window-2-3a8870d1.mp3 | Rain on the Paper Window | suno-rain-window | Suno (của chủ nhân) | rain | 1 | -16.2 | 5:59 |  | như trên, reverb sương rộng; camera: như trên |
| rain-paper-window-3-252fc55e.mp3 | Rain on the Paper Window | suno-rain-window | Suno (của chủ nhân) | rain | 1 | -16.5 | 5:59 |  | như trên, nam hum crooning legato, điệp khúc đôi giọng; camera: trung cảnh, đẩy chậm |
| rain-paper-window-4-4d321096.mp3 | Rain on the Paper Window | suno-rain-window | Suno (của chủ nhân) | rain | 2 | -16.6 | 5:59 |  | nam hum ngắt nhịp staccato, thì thầm giữa câu; camera: cận đồ vật |
| rain-paper-window-5.mp3 | Rain on the Paper Window | suno-rain-window | Suno (của chủ nhân) | rain | 1 | -16.1 | 5:59 |  | (bản nữ: koto dẫn, shakuhachi đáp xa, mưa, pad ấm, nữ hum, 60 BPM) — chưa đối chiếu id; camera: toàn cảnh nhà búp bê ↔ cận |
| voice-mountain-mist-1-c0035abe.mp3 | Voice in the Mountain Mist | suno-mist | Suno (của chủ nhân) | night evening sleep | 1 | -14.9 | 5:59 |  | đêm, sương núi, nữ vocalise xa giọng trầm, huyền bí, buồn ngủ, 58 BPM; camera: toàn cảnh rộng, xoay chậm |
| drifting-moonlight-sleep-1-22b22cb6.mp3 | Drifting Into Moonlight Sleep | suno-moonlight | Suno (của chủ nhân) | sleep night | 1 | -14.3 | 3:43 |  | điện ảnh: shakuhachi + string pad, cello vào giữa bài rồi tắt, nữ hum cao, 70 BPM; camera: đẩy máy rất chậm, mờ dần tối |
| garden-nocturne-1-edd3fa4a.mp3 | Garden Nocturne | suno-garden-nocturne | Suno (của chủ nhân) | sunset evening rain snow chill | 2 | -14.1 | 4:49 | 1 | new age/neoclassical: violin solo da diết, piano, đàn dây, sáo low whistle, 66 BPM, buồn rồi ấm, cao trào mềm (chủ nhân chọn bản 4:49); camera: rộng, trôi chậm, trời chiều |
| kitchen-waltz.m4a | Kitchen Waltz | suno-kitchen-waltz | Suno (của chủ nhân) | kitchen day morning | 2 | -14.4 | 3:22 |  | waltz bếp vui (Opus trong m4a); chủ nhân tải 20-12 |
| cottage-christmas-eve.m4a | Cottage Christmas Eve | suno-cottage-christmas | Suno (của chủ nhân) | christmas evening | 1 | -13.7 | 3:33 |  | Giáng sinh ấm (m4a Opus) |
| cottage-christmas-eve-b.mp3 | Cottage Christmas Eve | suno-cottage-christmas | Suno (của chủ nhân) | christmas evening | 1 | -12.8 | 3:48 |  | bản mp3 khác (3:47 vs 3:32 của m4a: không phải cùng bản); chưa nghe đối chiếu |
| fjord-snowfall.mp3 | Fjord Snowfall | suno-fjord | Suno (của chủ nhân) | night snow | 1 | -15.1 | 4:48 |  | có hum xuyên suốt: ưu tiên thấp, chỉ đêm/tuyết |
| accordion-lane-a.m4a | Accordion Lane | suno-accordion-lane | Suno (của chủ nhân) | day kitchen garden | 2 | -14.2 | 2:45 |  | accordion vui |
| accordion-lane-b.m4a | Accordion Lane | suno-accordion-lane | Suno (của chủ nhân) | day kitchen garden | 2 | -14.2 | 2:37 |  | accordion vui |
| amber-sky-a.m4a | Amber Sky | suno-amber-sky | Suno (của chủ nhân) | sunset evening chill | 2 | -13.3 | 4:54 |  | violin điện ảnh hoàng hôn |
| amber-sky-b.m4a | Amber Sky | suno-amber-sky | Suno (của chủ nhân) | sunset evening chill | 2 | -13.1 | 4:47 |  | violin điện ảnh hoàng hôn |
| amber-violin-road-a.m4a | Amber Violin Road | suno-amber-violin-road | Suno (của chủ nhân) | sunset evening chill | 2 | -12.8 | 4:60 |  | violin kiểu Garden Nocturne, cao trào mềm |
| amber-violin-road-b.m4a | Amber Violin Road | suno-amber-violin-road | Suno (của chủ nhân) | sunset evening chill | 2 | -12.8 | 4:47 |  | violin kiểu Garden Nocturne, cao trào mềm |
| bamboo-breeze-morning-a.m4a | Bamboo Breeze Morning | suno-bamboo-breeze-morning | Suno (của chủ nhân) | morning day | 2 | -13.0 | 3:43 |  | dizi + guzheng, trống tay nhẹ |
| bamboo-breeze-morning-b.m4a | Bamboo Breeze Morning | suno-bamboo-breeze-morning | Suno (của chủ nhân) | morning day | 2 | -13.1 | 3:42 |  | dizi + guzheng, trống tay nhẹ |
| bamboo-dawn-a.m4a | Bamboo Dawn | suno-bamboo-dawn | Suno (của chủ nhân) | morning chill | 1 | -14.1 | 2:60 |  | bình minh tre |
| bamboo-dawn-b.m4a | Bamboo Dawn | suno-bamboo-dawn | Suno (của chủ nhân) | morning chill | 1 | -13.6 | 3:07 |  | bình minh tre |
| bansuri-fields-a.m4a | Bansuri Fields | suno-bansuri-fields | Suno (của chủ nhân) | day garden chill | 1 | -14.0 | 4:08 |  | bansuri + tabla nhẹ |
| bansuri-fields-b.m4a | Bansuri Fields | suno-bansuri-fields | Suno (của chủ nhân) | day garden chill | 1 | -14.6 | 4:08 |  | bansuri + tabla nhẹ |
| barn-lullaby-a.m4a | Barn Lullaby | suno-barn-lullaby | Suno (của chủ nhân) | night sleep | 1 | -14.0 | 3:43 |  | ru, harp + celesta |
| barn-lullaby-b.m4a | Barn Lullaby | suno-barn-lullaby | Suno (của chủ nhân) | night sleep | 1 | -14.0 | 3:52 |  | ru, harp + celesta |
| bread-in-the-oven-a.m4a | Bread in the Oven | suno-bread-in-the-oven | Suno (của chủ nhân) | kitchen day | 2 | -14.0 | 2:34 |  | guitar + piano, vui ấm |
| bread-in-the-oven-b.m4a | Bread in the Oven | suno-bread-in-the-oven | Suno (của chủ nhân) | kitchen day | 2 | -13.6 | 3:10 |  | guitar + piano, vui ấm |
| busy-little-hands-a.m4a | Busy Little Hands | suno-busy-little-hands | Suno (của chủ nhân) | day kitchen garden | 3 | -14.8 | 2:42 |  | storybook vui, việc nhà |
| busy-little-hands-b.m4a | Busy Little Hands | suno-busy-little-hands | Suno (của chủ nhân) | day kitchen garden | 3 | -14.4 | 2:14 |  | storybook vui, việc nhà |
| cello-by-the-window-a.m4a | Cello by the Window | suno-cello-by-the-window | Suno (của chủ nhân) | evening chill study | 1 | -13.8 | 3:13 |  | cello |
| cello-by-the-window-b.m4a | Cello by the Window | suno-cello-by-the-window | Suno (của chủ nhân) | evening chill study | 1 | -13.9 | 3:18 |  | cello |
| celtic-twilight-air-a.m4a | Celtic Twilight Air | suno-celtic-twilight-air | Suno (của chủ nhân) | evening sunset chill | 1 | -13.7 | 5:09 |  | uilleann pipes + harp |
| celtic-twilight-air-b.m4a | Celtic Twilight Air | suno-celtic-twilight-air | Suno (của chủ nhân) | evening sunset chill | 1 | -12.8 | 4:53 |  | uilleann pipes + harp |
| cottage-christmas-eve.m4a | Cottage Christmas Eve | suno-cottage-christmas-eve | Suno (của chủ nhân) | christmas evening | 1 | -12.8 | 3:48 |  | Giáng sinh |
| deep-night-drift-a.m4a | Deep Night Drift | suno-deep-night-drift | Suno (của chủ nhân) | night sleep | 1 | -13.7 | 5:20 |  | hum suốt bài: ưu tiên thấp; drone khuya |
| deep-night-drift-b.m4a | Deep Night Drift | suno-deep-night-drift | Suno (của chủ nhân) | night sleep | 1 | -13.6 | 6:46 |  | hum suốt bài: ưu tiên thấp; drone khuya |
| erhu-at-dusk-a.m4a | Erhu at Dusk | suno-erhu-at-dusk | Suno (của chủ nhân) | sunset evening | 1 | -13.6 | 4:28 |  | erhu hoàng hôn |
| erhu-at-dusk-b.m4a | Erhu at Dusk | suno-erhu-at-dusk | Suno (của chủ nhân) | sunset evening | 1 | -13.3 | 4:28 |  | erhu hoàng hôn |
| first-snow-a.m4a | First Snow | suno-first-snow | Suno (của chủ nhân) | snow evening chill | 1 | -13.9 | 4:38 |  | celesta, hộp nhạc |
| first-snow-b.m4a | First Snow | suno-first-snow | Suno (của chủ nhân) | snow evening chill | 1 | -13.7 | 4:15 |  | celesta, hộp nhạc |
| fjord-snowfall.m4a | Fjord Snowfall | suno-fjord-snowfall | Suno (của chủ nhân) | night snow | 1 | -13.0 | 4:34 |  | hum suốt bài: ưu tiên thấp |
| garden-nocturne.m4a | Garden Nocturne | suno-garden-nocturne | Suno (của chủ nhân) | sunset evening rain snow chill | 2 | -13.0 | 5:04 |  | bản tải 2 |
| garden-rows-folk-a.m4a | Garden Rows Folk | suno-garden-rows-folk | Suno (của chủ nhân) | garden day | 2 | -14.0 | 2:47 |  | folk guitar + mandolin |
| garden-rows-folk-b.m4a | Garden Rows Folk | suno-garden-rows-folk | Suno (của chủ nhân) | garden day | 2 | -13.9 | 2:60 |  | folk guitar + mandolin |
| gayageum-garden-a.m4a | Gayageum Garden | suno-gayageum-garden | Suno (của chủ nhân) | day garden chill | 1 | -13.5 | 4:17 |  | đàn gayageum Hàn |
| gayageum-garden-b.m4a | Gayageum Garden | suno-gayageum-garden | Suno (của chủ nhân) | day garden chill | 1 | -13.0 | 4:00 |  | đàn gayageum Hàn |
| golden-courtyard-a.m4a | Golden Courtyard | suno-golden-courtyard | Suno (của chủ nhân) | day sunset chill | 1 | -13.8 | 3:25 |  | sân vàng |
| golden-courtyard-b.m4a | Golden Courtyard | suno-golden-courtyard | Suno (của chủ nhân) | day sunset chill | 1 | -13.6 | 3:27 |  | sân vàng |
| green-hills-rising-a.m4a | Green Hills Rising | suno-green-hills-rising | Suno (của chủ nhân) | morning day | 3 | -13.0 | 4:28 |  | Celtic có cao trào |
| green-hills-rising-b.m4a | Green Hills Rising | suno-green-hills-rising | Suno (của chủ nhân) | morning day | 3 | -13.0 | 4:27 |  | Celtic có cao trào |
| harp-and-flute-pastorale-a.m4a | Harp and Flute Pastorale | suno-harp-and-flute-pastorale | Suno (của chủ nhân) | morning day garden | 2 | -13.4 | 3:20 |  | sáo + harp |
| harp-and-flute-pastorale-b.m4a | Harp and Flute Pastorale | suno-harp-and-flute-pastorale | Suno (của chủ nhân) | morning day garden | 2 | -13.7 | 3:18 |  | sáo + harp |
| hum-while-cooking-a.m4a | Hum While Cooking | suno-hum-while-cooking | Suno (của chủ nhân) | kitchen day | 2 | -13.7 | 2:04 |  | có ngân |
| hum-while-cooking-b.m4a | Hum While Cooking | suno-hum-while-cooking | Suno (của chủ nhân) | kitchen day | 2 | -14.0 | 1:52 |  | có ngân |
| hum-on-the-porch-a.m4a | Hum on the Porch | suno-hum-on-the-porch | Suno (của chủ nhân) | evening chill sunset | 1 | -14.2 | 2:03 |  | có ngân (file gốc "Porchp") |
| hum-on-the-porch-b.m4a | Hum on the Porch | suno-hum-on-the-porch | Suno (của chủ nhân) | evening chill sunset | 1 | -13.9 | 2:50 |  | có ngân (file gốc "Porchp") |
| humming-at-the-window-a.m4a | Humming at the Window | suno-humming-at-the-window | Suno (của chủ nhân) | chill evening | 1 | -14.2 | 1:53 |  | có ngân |
| humming-at-the-window-b.m4a | Humming at the Window | suno-humming-at-the-window | Suno (của chủ nhân) | chill evening | 1 | -13.8 | 1:45 |  | có ngân |
| kalimba-snow-window-a.m4a | Kalimba Snow Window | suno-kalimba-snow-window | Suno (của chủ nhân) | snow morning chill | 1 | -14.3 | 3:02 |  | kalimba, hộp nhạc |
| kalimba-snow-window-b.m4a | Kalimba Snow Window | suno-kalimba-snow-window | Suno (của chủ nhân) | snow morning chill | 1 | -14.8 | 3:26 |  | kalimba, hộp nhạc |
| kalimba-sunrise-a.m4a | Kalimba Sunrise | suno-kalimba-sunrise | Suno (của chủ nhân) | morning day | 2 | -14.0 | 1:35 |  | kalimba sáng |
| kalimba-sunrise-b.m4a | Kalimba Sunrise | suno-kalimba-sunrise | Suno (của chủ nhân) | morning day | 2 | -13.8 | 1:50 |  | kalimba sáng |
| kitchen-waltz.m4a | Kitchen Waltz | suno-kitchen-waltz | Suno (của chủ nhân) | kitchen day morning | 2 | -14.2 | 3:26 |  | waltz bếp |
| lantern-lullaby-a.m4a | Lantern Lullaby | suno-lantern-lullaby | Suno (của chủ nhân) | night sleep | 1 | -14.1 | 5:29 |  | ru đêm |
| lantern-lullaby-b.m4a | Lantern Lullaby | suno-lantern-lullaby | Suno (của chủ nhân) | night sleep | 1 | -14.3 | 4:43 |  | ru đêm |
| lantern-pavilion-a.m4a | Lantern Pavilion | suno-lantern-pavilion | Suno (của chủ nhân) | evening night chill | 1 | -13.2 | 4:29 |  | hum suốt bài: ưu tiên thấp |
| lantern-pavilion-b.m4a | Lantern Pavilion | suno-lantern-pavilion | Suno (của chủ nhân) | evening night chill | 1 | -13.2 | 4:12 |  | hum suốt bài: ưu tiên thấp |
| little-garden-waltz-a.m4a | Little Garden Waltz | suno-little-garden-waltz | Suno (của chủ nhân) | garden day kitchen | 2 | -13.4 | 2:56 |  | waltz vườn |
| little-garden-waltz-b.m4a | Little Garden Waltz | suno-little-garden-waltz | Suno (của chủ nhân) | garden day kitchen | 2 | -13.7 | 2:50 |  | waltz vườn |
| little-steps-forward-a.m4a | Little Steps Forward | suno-little-steps-forward | Suno (của chủ nhân) | day morning | 3 | -12.6 | 3:04 |  | động lực, guitar strum |
| little-steps-forward-b.m4a | Little Steps Forward | suno-little-steps-forward | Suno (của chủ nhân) | day morning | 3 | -12.3 | 3:15 |  | động lực, guitar strum |
| market-day-musette-a.m4a | Market Day Musette | suno-market-day-musette | Suno (của chủ nhân) | kitchen day | 2 | -13.9 | 3:11 |  | accordion musette |
| market-day-musette-b.m4a | Market Day Musette | suno-market-day-musette | Suno (của chủ nhân) | kitchen day | 2 | -13.9 | 3:06 |  | accordion musette |
| misty-pavilion-hum-a.m4a | Misty Pavilion Hum | suno-misty-pavilion-hum | Suno (của chủ nhân) | evening night chill | 1 | -13.7 | 4:52 |  | guofeng, có ngân |
| misty-pavilion-hum-b.m4a | Misty Pavilion Hum | suno-misty-pavilion-hum | Suno (của chủ nhân) | evening night chill | 1 | -13.0 | 4:16 |  | guofeng, có ngân |
| moonlit-shakuhachi-a.m4a | Moonlit Shakuhachi | suno-moonlit-shakuhachi | Suno (của chủ nhân) | night sleep | 1 | -13.1 | 4:24 |  | shakuhachi đêm |
| moonlit-shakuhachi-b.m4a | Moonlit Shakuhachi | suno-moonlit-shakuhachi | Suno (của chủ nhân) | night sleep | 1 | -13.7 | 4:59 |  | shakuhachi đêm |
| morning-dew-hum-a.m4a | Morning Dew Hum | suno-morning-dew-hum | Suno (của chủ nhân) | morning | 1 | -13.2 | 3:35 |  | Nhật, có ngân |
| morning-dew-hum-b.m4a | Morning Dew Hum | suno-morning-dew-hum | Suno (của chủ nhân) | morning | 1 | -13.6 | 3:43 |  | Nhật, có ngân |
| morning-garden-rounds-a.m4a | Morning Garden Rounds | suno-morning-garden-rounds | Suno (của chủ nhân) | morning garden | 2 | -14.6 | 3:35 |  | hum suốt bài: ưu tiên thấp |
| morning-garden-rounds-b.m4a | Morning Garden Rounds | suno-morning-garden-rounds | Suno (của chủ nhân) | morning garden | 2 | -14.4 | 3:42 |  | hum suốt bài: ưu tiên thấp |
| morning-meadow-fiddle-a.m4a | Morning Meadow Fiddle | suno-morning-meadow-fiddle | Suno (của chủ nhân) | morning day garden | 3 | -13.5 | 3:19 |  | fiddle Celtic |
| morning-meadow-fiddle-b.m4a | Morning Meadow Fiddle | suno-morning-meadow-fiddle | Suno (của chủ nhân) | morning day garden | 3 | -12.9 | 2:47 |  | fiddle Celtic |
| nana-morning-porch-a.m4a | Nana Morning Porch | suno-nana-morning-porch | Suno (của chủ nhân) | morning day chill | 1 | -14.8 | 2:05 |  | hiên sáng |
| nana-morning-porch-b.m4a | Nana Morning Porch | suno-nana-morning-porch | Suno (của chủ nhân) | morning day chill | 1 | -15.1 | 2:25 |  | hiên sáng |
| new-day-rising-a.m4a | New Day Rising | suno-new-day-rising | Suno (của chủ nhân) | morning day | 3 | -13.1 | 3:25 |  | động lực, cao trào |
| new-day-rising-b.m4a | New Day Rising | suno-new-day-rising | Suno (của chủ nhân) | morning day | 3 | -13.2 | 2:60 |  | động lực, cao trào |
| northern-lights-drift-a.m4a | Northern Lights Drift | suno-northern-lights-drift | Suno (của chủ nhân) | night snow sleep | 1 | -12.8 | 4:60 |  | ambient Bắc Âu |
| northern-lights-drift-b.m4a | Northern Lights Drift | suno-northern-lights-drift | Suno (của chủ nhân) | night snow sleep | 1 | -13.3 | 4:33 |  | ambient Bắc Âu |
| paper-lantern-evening-a.m4a | Paper Lantern Evening | suno-paper-lantern-evening | Suno (của chủ nhân) | evening sunset | 1 | -13.3 | 4:19 |  | Nhật chiều tối |
| paper-lantern-evening-b.m4a | Paper Lantern Evening | suno-paper-lantern-evening | Suno (của chủ nhân) | evening sunset | 1 | -12.9 | 4:22 |  | Nhật chiều tối |
| porch-swing-piano-a.m4a | Porch Swing Piano | suno-porch-swing-piano | Suno (của chủ nhân) | evening sunset chill | 1 | -14.8 | 3:59 |  | hợp xích đu/hiên |
| porch-swing-piano-b.m4a | Porch Swing Piano | suno-porch-swing-piano | Suno (của chủ nhân) | evening sunset chill | 1 | -13.8 | 3:54 |  | hợp xích đu/hiên |
| quiet-desk-a.m4a | Quiet Desk | suno-quiet-desk | Suno (của chủ nhân) | study chill | 1 | -14.2 | 3:44 |  | học cùng Nana |
| quiet-desk-b.m4a | Quiet Desk | suno-quiet-desk | Suno (của chủ nhân) | study chill | 1 | -13.9 | 3:39 |  | học cùng Nana |
| quiet-garden-hum-a.m4a | Quiet Garden Hum | suno-quiet-garden-hum | Suno (của chủ nhân) | garden chill day | 1 | -14.2 | 4:37 |  | có ngân |
| quiet-garden-hum-b.m4a | Quiet Garden Hum | suno-quiet-garden-hum | Suno (của chủ nhân) | garden chill day | 1 | -13.4 | 4:25 |  | có ngân |
| quiet-moon-waltz-a.m4a | Quiet Moon Waltz | suno-quiet-moon-waltz | Suno (của chủ nhân) | night evening sleep | 1 | -13.9 | 5:02 |  | waltz đêm |
| quiet-moon-waltz-b.m4a | Quiet Moon Waltz | suno-quiet-moon-waltz | Suno (của chủ nhân) | night evening sleep | 1 | -13.9 | 5:12 |  | waltz đêm |
| quiet-moon-waltz-c.m4a | Quiet Moon Waltz | suno-quiet-moon-waltz | Suno (của chủ nhân) | night evening sleep | 1 | -13.9 | 5:02 |  | waltz đêm |
| rain-on-felt-piano.m4a | Rain on Felt Piano | suno-rain-on-felt-piano | Suno (của chủ nhân) | rain | 1 | -14.4 | 3:57 |  | CÓ TIẾNG MƯA trong nhạc: chỉ khi mưa |
| rain-on-the-porch-roof-a.m4a | Rain on the Porch Roof | suno-rain-on-the-porch-roof | Suno (của chủ nhân) | rain | 1 | -13.5 | 4:18 |  | CÓ TIẾNG MƯA trong nhạc: chỉ khi mưa |
| rain-on-the-porch-roof-b.m4a | Rain on the Porch Roof | suno-rain-on-the-porch-roof | Suno (của chủ nhân) | rain | 1 | -13.7 | 4:10 |  | CÓ TIẾNG MƯA trong nhạc: chỉ khi mưa |
| rainy-cafe-lofi-a.m4a | Rainy Cafe Lofi | suno-rainy-cafe-lofi | Suno (của chủ nhân) | rain chill study | 2 | -14.3 | 1:25 |  | lofi quán mưa (chưa rõ có mưa trong nhạc: đang để rain chill study) |
| rainy-cafe-lofi-b.m4a | Rainy Cafe Lofi | suno-rainy-cafe-lofi | Suno (của chủ nhân) | rain chill study | 2 | -14.9 | 1:52 |  | lofi quán mưa (chưa rõ có mưa trong nhạc: đang để rain chill study) |
| rainy-window-strings-a.m4a | Rainy Window Strings | suno-rainy-window-strings | Suno (của chủ nhân) | rain | 1 | -14.1 | 4:03 |  | CÓ TIẾNG MƯA trong nhạc: chỉ khi mưa |
| rainy-window-strings-b.m4a | Rainy Window Strings | suno-rainy-window-strings | Suno (của chủ nhân) | rain | 1 | -13.7 | 3:59 |  | CÓ TIẾNG MƯA trong nhạc: chỉ khi mưa |
| river-lullaby-a.m4a | River Lullaby | suno-river-lullaby | Suno (của chủ nhân) | night evening sleep | 1 | -13.6 | 4:22 |  | hum suốt bài: ưu tiên thấp; ru kiểu Việt |
| river-lullaby-b.m4a | River Lullaby | suno-river-lullaby | Suno (của chủ nhân) | night evening sleep | 1 | -13.7 | 4:41 |  | hum suốt bài: ưu tiên thấp; ru kiểu Việt |
| riverside-noon-a.m4a | Riverside Noon | suno-riverside-noon | Suno (của chủ nhân) | day garden | 2 | -13.8 | 4:17 |  | đàn tranh, sáo trúc |
| riverside-noon-b.m4a | Riverside Noon | suno-riverside-noon | Suno (của chủ nhân) | day garden | 2 | -13.9 | 4:07 |  | đàn tranh, sáo trúc |
| rooster-jig-a.m4a | Rooster Jig | suno-rooster-jig | Suno (của chủ nhân) | morning day | 3 | -13.4 | 2:58 |  | jig Celtic sôi nổi |
| rooster-jig-b.m4a | Rooster Jig | suno-rooster-jig | Suno (của chủ nhân) | morning day | 3 | -13.2 | 2:58 |  | jig Celtic sôi nổi |
| slack-key-afternoon-a.m4a | Slack Key Afternoon | suno-slack-key-afternoon | Suno (của chủ nhân) | day chill garden | 2 | -14.5 | 3:51 |  | Hawaii, trưa nắng |
| slack-key-afternoon-b.m4a | Slack Key Afternoon | suno-slack-key-afternoon | Suno (của chủ nhân) | day chill garden | 2 | -14.6 | 3:36 |  | Hawaii, trưa nắng |
| sleepy-fireflies-a.m4a | Sleepy Fireflies | suno-sleepy-fireflies | Suno (của chủ nhân) | night | 1 | -15.4 | 3:60 |  | CÓ TIẾNG DẾ trong nhạc: chỉ đêm |
| sleepy-fireflies-b.m4a | Sleepy Fireflies | suno-sleepy-fireflies | Suno (của chủ nhân) | night | 1 | -14.9 | 4:38 |  | CÓ TIẾNG DẾ trong nhạc: chỉ đêm |
| snowflake-polka-a.m4a | Snowflake Polka | suno-snowflake-polka | Suno (của chủ nhân) | snow day | 2 | -14.1 | 2:45 |  | polka tuyết vui |
| snowflake-polka-b.m4a | Snowflake Polka | suno-snowflake-polka | Suno (của chủ nhân) | snow day | 2 | -15.2 | 2:04 |  | polka tuyết vui |
| starlit-felt-piano-a.m4a | Starlit Felt Piano | suno-starlit-felt-piano | Suno (của chủ nhân) | night sleep | 1 | -14.3 | 4:15 |  | felt piano ru |
| starlit-felt-piano-b.m4a | Starlit Felt Piano | suno-starlit-felt-piano | Suno (của chủ nhân) | night sleep | 1 | -14.4 | 4:34 |  | felt piano ru |
| sunny-orchard-violin.m4a | Sunny Orchard Violin | suno-sunny-orchard-violin | Suno (của chủ nhân) | day garden morning | 2 | -12.6 | 4:37 |  | violin vườn cây |
| sunrise-kalimba-steps-a.m4a | Sunrise Kalimba Steps | suno-sunrise-kalimba-steps | Suno (của chủ nhân) | morning day | 2 | -13.9 | 3:05 |  | kalimba vui sáng |
| sunrise-kalimba-steps-b.m4a | Sunrise Kalimba Steps | suno-sunrise-kalimba-steps | Suno (của chủ nhân) | morning day | 2 | -13.4 | 2:50 |  | kalimba vui sáng |
| sunrise-kalimba-steps-c.m4a | Sunrise Kalimba Steps | suno-sunrise-kalimba-steps | Suno (của chủ nhân) | morning day | 2 | -13.8 | 3:05 |  | kalimba vui sáng |
| teapot-polka-a.m4a | Teapot Polka | suno-teapot-polka | Suno (của chủ nhân) | kitchen day | 3 | -14.6 | 2:37 |  | polka bếp vui |
| teapot-polka-b.m4a | Teapot Polka | suno-teapot-polka | Suno (của chủ nhân) | kitchen day | 3 | -14.1 | 2:34 |  | polka bếp vui |
| temple-mist-hum-a.m4a | Temple Mist Hum | suno-temple-mist-hum | Suno (của chủ nhân) | night evening chill | 1 | -13.9 | 4:44 |  | Nhật, có ngân |
| temple-mist-hum-b.m4a | Temple Mist Hum | suno-temple-mist-hum | Suno (của chủ nhân) | night evening chill | 1 | -13.5 | 4:28 |  | Nhật, có ngân |
| temple-morning-light-a.m4a | Temple Morning Light | suno-temple-morning-light | Suno (của chủ nhân) | morning chill | 1 | -13.1 | 4:29 |  | hum suốt bài: ưu tiên thấp |
| temple-morning-light-b.m4a | Temple Morning Light | suno-temple-morning-light | Suno (của chủ nhân) | morning chill | 1 | -13.7 | 4:05 |  | hum suốt bài: ưu tiên thấp |
| ukulele-breakfast.m4a | Ukulele Breakfast | suno-ukulele-breakfast | Suno (của chủ nhân) | morning kitchen day | 2 | -14.2 | 1:54 |  | ukulele bữa sáng |
| whistle-and-ukulele-a.m4a | Whistle and Ukulele | suno-whistle-and-ukulele | Suno (của chủ nhân) | day garden morning | 2 | -13.7 | 2:31 |  | huýt sáo + ukulele |
| whistle-and-ukulele-b.m4a | Whistle and Ukulele | suno-whistle-and-ukulele | Suno (của chủ nhân) | day garden morning | 2 | -13.8 | 2:40 |  | huýt sáo + ukulele |
| twilight-orchard-hymn-a.m4a | Twilight Orchard Hymn | suno-twilight-orchard-hymn | Suno (của chủ nhân) | sunset evening night | 1 | -12.7 | 4:45 |  | kiểu Garden Nocturne, ngân nhẹ 2 đoạn (20-12 tối) |
| twilight-orchard-hymn-b.m4a | Twilight Orchard Hymn | suno-twilight-orchard-hymn | Suno (của chủ nhân) | sunset evening night | 1 | -13.0 | 4:59 |  | kiểu Garden Nocturne, ngân nhẹ 2 đoạn (20-12 tối) |
| snow-on-the-rose-garden-a.m4a | Snow on the Rose Garden | suno-snow-on-the-rose-garden | Suno (của chủ nhân) | snow evening night | 1 | -13.7 | 5:05 |  | kiểu Garden Nocturne, ngân nhẹ 2 đoạn (20-12 tối) |
| snow-on-the-rose-garden-b.m4a | Snow on the Rose Garden | suno-snow-on-the-rose-garden | Suno (của chủ nhân) | snow evening night | 1 | -12.6 | 4:45 |  | kiểu Garden Nocturne, ngân nhẹ 2 đoạn (20-12 tối) |
| moonlit-garden-path-a.m4a | Moonlit Garden Path | suno-moonlit-garden-path | Suno (của chủ nhân) | evening night chill sunset | 1 | -12.7 | 4:50 |  | kiểu Garden Nocturne, ngân nhẹ 2 đoạn (20-12 tối) |
| moonlit-garden-path-b.m4a | Moonlit Garden Path | suno-moonlit-garden-path | Suno (của chủ nhân) | evening night chill sunset | 1 | -12.8 | 4:44 |  | kiểu Garden Nocturne, ngân nhẹ 2 đoạn (20-12 tối) |
| garden-at-first-light-a.m4a | Garden at First Light | suno-garden-at-first-light | Suno (của chủ nhân) | morning garden day | 1 | -13.7 | 4:44 |  | kiểu Garden Nocturne, ngân nhẹ 2 đoạn (20-12 tối) |
| garden-at-first-light-b.m4a | Garden at First Light | suno-garden-at-first-light | Suno (của chủ nhân) | morning garden day | 1 | -13.6 | 4:23 |  | kiểu Garden Nocturne, ngân nhẹ 2 đoạn (20-12 tối) |
| lantern-over-the-hedges-a.m4a | Lantern Over the Hedges | suno-lantern-over-the-hedges | Suno (của chủ nhân) | evening sunset chill | 1 | -13.1 | 5:04 |  | kiểu Garden Nocturne, ngân nhẹ 2 đoạn (20-12 tối) |
| lantern-over-the-hedges-b.m4a | Lantern Over the Hedges | suno-lantern-over-the-hedges | Suno (của chủ nhân) | evening sunset chill | 1 | -13.0 | 4:34 |  | kiểu Garden Nocturne, ngân nhẹ 2 đoạn (20-12 tối) |


Chưa tải (hết lượt): Rain on the Paper Window bản 6, Voice in the Mountain Mist bản 2, Mother's Lullaby by the River ×2 (ru kiểu Việt: đàn bầu, sáo trúc, nữ hum như mẹ ru — hợp ru thú ngủ, ngồi bờ sông), Drifting Into Moonlight Sleep bản 2–3.

## Kế hoạch tạo nhạc mới (chốt với chủ nhân 20-12)

Suno v6.1, gói Pro, workspace **RelaxingOK**. Đa dạng nhiều thể loại, không chọn 1 style. Không cần chỉ tập trung nhạc ngủ:
bài ngày/chiều được có cao trào (build → climax → lắng), trống tay nhẹ được; chỉ bộ khuya (22h–5h) giữ êm phẳng.
Luôn: không lời (chỉ ngân/hum nữ nếu có), không jazz, không EDM/rap/trap/distortion/heavy drums; bỏ cello, koto.

| # | Thể loại | Nhạc cụ chính | Hợp lúc |
|---|---|---|---|
| 1 | Celtic pastoral / Celtic folk | harp, tin whistle, đàn dây nhẹ, bodhran nhẹ khi build | sáng, vườn |
| 2 | Japanese ambient | harp, shakuhachi, chuông chùa xa, nữ ngân | mọi lúc |
| 3 | Cottage piano | piano mộc kiểu phim hoạt hình, ấm | cả ngày |
| 4 | Fingerstyle folk | guitar nylon, ấm, chậm | trưa, bếp |
| 5 | Kalimba / music box | kalimba, marimba mềm, glockenspiel | sáng, tuyết |
| 6 | Nordic folk ambient | sáo gỗ, đàn dây trầm, nữ ngân xa | chiều, tuyết |
| 7 | Handpan ambient | handpan, pad ấm | chiều, hoàng hôn |
| 8 | Felt piano + mưa | felt piano, tiếng mưa nền | mưa, đêm |
| 9 | Slack-key Hawaii | guitar mộc, ukulele rất nhẹ | trưa nắng |
| 10 | Drone ngủ sâu (bộ khuya, giữ phẳng) | pad, gió, harp thưa | khuya |

**Cài đặt Suno:** Advanced · Duration **Custom 6:00** (tối đa; thực tế ra 4:27–5:08) · ô lời chỉ thẻ cấu trúc:
`[Intro] [Instrumental] [Verse] … [Build] [Climax] [Interlude] … [Calm] [Outro] [Fade Out] [End]` (thêm đoạn không làm bài dài hơn) ·
Exclude: `vocals, EDM, synth lead, distortion, rap, trap, heavy drums, jazz, cello, koto` (bộ khuya thêm `drums, percussion, loud climax`).
Gõ prompt bằng tay hay rớt chữ → đặt giá trị ô thẳng (form_input), rồi đọc lại.

**Mẫu prompt có cao trào (bài thử "Green Hills Rising", 4:27/4:28, chủ nhân: "tạm được"):**
> Celtic folk, cinematic and heartfelt, Celtic harp arpeggios, tin whistle lead with a memorable melody, warm soft strings, light hand drum and bodhran entering in the build, emotional build to a soaring but gentle climax with full strings, then settles back to calm harp, green hills at sunrise, hopeful and warm, 76 BPM, instrumental

Bài thử êm phẳng "Meadow Long Test" (4:35/5:08): chủ nhân thấy "bình bình, chưa cao trào".

**Tải về:** Pro = 20 bài/tháng (MP3 + WAV cùng bài = 1 lượt; tải lại không mất lượt), lượt mới ngày 20 mỗi tháng (tới 20-1-27).
File phát trên web bị mã hoá → không lấy trực tiếp. Studio (xuất không giới hạn) chỉ Premier; Pro mở Studio chỉ "Preview / Upgrade to edit".
Cách làm: tạo nhiều, chủ nhân nghe chọn 20 bài hay nhất/tháng, tải WAV. 38 bài cũ (17 prompt ×2 + 2 bài thử ×2) để nguyên trên Suno, chưa tải.

## Prompt nguyên văn các bài đang phát

**Voice in the Mountain Mist** (c0035abe, V6, 5:59)
- Styles: `Night ambient, spacious deep reverb over a warm sustained drone; distant female wordless vocalise in a low, dark register, airy and breathy with clipped, rhythmic staccato phrasing; slow 58 BPM, serene, mysterious, sleepy, with soft stable dynamics; breathy shakuhachi melody, delicate koto touches, faint distant temple bell, ‑lyrics, ‑words, ‑pop vocals, ‑belting, ‑rap, ‑drums, ‑percussion, ‑sudden changes, ‑loud climax, ‑synth lead`
- Lyrics: `[Intro] [Instrumental, shakuhachi solo]` / `[Interlude] [Distant airy female vocalise] Aah... ooh...` / `[Verse] [Instrumental, koto and flute]` / `[Bridge] [Distant airy female vocalise, very soft] Ooh... aah...` / `[Outro] [Temple bell, fade out]`

**Quiet Garden Hum** (20-12, v6.1, 2 bản; bài ngân nga đầu tiên theo công thức đã tìm hiểu)
- Styles: `Japanese healing ambient, warm felt piano, soft shakuhachi, gentle harp, warm pad, slow 64 BPM, peaceful and tender, soft female alto humming, breathy, buried low in the mix, supporting role, long reverb, gentle emotional swell in the middle then settles back to calm, instrumental focus`
- Lyrics: `[Intro: instrumental, felt piano only]` / `[Verse: piano and shakuhachi]` / `[Interlude: soft female humming, low in the mix] (mmm... mmm~)` / `[Instrumental: harp and piano]` / `[Build: strings and pad swell gently]` / `[Climax: soft female humming over full warm pad] (mmm~ ooh...)` / `[Calm: piano and shakuhachi]` / `[Outro: instrumental, fade out]` / `[End]`
- Exclude: `choir, opera, harmonies, layered vocals, spoken words, lyrics, rap, EDM, heavy drums, distortion, jazz, cello, koto`
- Vocal Gender Female · Duration 6:00 · Max Mode Off · Weirdness 35 · Style Influence 70 · Variety Off

**Green Hills Rising** (20-12, 4:27/4:28): Styles như mẫu ở trên; Lyrics `[Intro] [Instrumental] [Verse] [Instrumental] [Verse] [Instrumental] [Build] [Instrumental] [Climax] [Instrumental] [Interlude] [Instrumental] [Verse] [Instrumental] [Build] [Instrumental] [Climax] [Instrumental] [Calm] [Instrumental] [Outro] [Fade Out] [End]`; Exclude `vocals, EDM, synth lead, distortion, rap, trap, heavy drums, jazz, cello, koto`; Duration 6:00, còn lại mặc định (Weirdness 50, Style Influence 50).
**Meadow Long Test** (20-12, 4:35/5:08): Styles `Celtic pastoral ambient, soft Celtic harp arpeggios, gentle tin whistle melody with long pauses, warm soft strings, morning meadow, calm and airy, steady 68 BPM, no drums, instrumental, even quiet dynamics, slow long fade out`; Exclude `drums, percussion, vocals, EDM, synth lead, distortion, loud climax, jazz, cello, koto`; Duration 6:00.

### Loạt 9 bài 20-12 (workspace "Nana Live Moi"; chung: Female, Duration 6:00, Weirdness 35, Style Influence 70, Variety Off, Max Mode Off)
Exclude có ngân: `choir, opera, harmonies, layered vocals, spoken words, lyrics, rap, EDM, heavy drums, distortion, jazz, cello, koto`
Exclude không lời (#2, #7, #8): `vocals, humming, choir, spoken words, lyrics, rap, EDM, heavy drums, distortion, jazz, cello, koto`
1. **Lantern Pavilion** (guofeng, ngân): `Chinese guofeng ambient, gentle dizi bamboo flute melody, soft erhu, light pipa plucks, warm pad, pentatonic, slow 66 BPM, misty pavilion at dusk, tender and nostalgic, distant soft female humming, breathy, buried low in the mix, supporting role, long reverb, gentle swell in the middle then settles back to calm` · Lyrics: Intro pipa+pad / Verse dizi / Interlude humming `(mmm... ooh~)` / Instrumental erhu+pipa / Build / Climax humming+dizi `(ooh~ mmm...)` / Calm / Outro fade / End
2. **Tea by the Stream** (guqin, không lời): `Chinese guqin meditation, solo guqin with slow resonant notes and harmonics, soft xiao flute, gentle mountain stream, sparse and spacious, pentatonic, slow 58 BPM, zen tea ceremony, calm and pure, instrumental` · Lyrics: Intro guqin / Verse guqin+stream / Interlude xiao / Verse / Bridge guqin+xiao / Calm harmonics / Outro / End
3. **River Lullaby** (Việt ru, ngân): `Vietnamese folk lullaby, dan bau monochord gliding melody, soft bamboo flute, gentle dan tranh zither, warm pad, slow 60 BPM, riverside evening in the countryside, tender motherly warmth, soft female lullaby humming, breathy, low in the mix, supporting role, long reverb, gentle swell then calm` · Lyrics như #1 với đàn bầu/sáo/đàn tranh, `(mmm... mmm~)` / `(ooh~ mmm...)`
4. **Temple Morning Light** (Nhật, vocalise cao): `Japanese film score ambient, soft harp arpeggios, sparse shakuhachi phrases, faint distant temple bell, warm pad, slow 62 BPM, dawn light over a mountain temple, serene and hopeful, wordless female soprano vocalise, airy, distant, supporting role, long reverb, gentle swell then calm` · `(aah... ooh~)` / `(ooh~ aah...)`
5. **Morning Garden Rounds** (cozy farming, ngân đáp sáo): `cozy farming acoustic folk, warm acoustic guitar fingerpicking, light ukulele, glockenspiel sparkles, wooden flute melody, light hand percussion, cheerful and gentle, 80 BPM, sunny morning in the vegetable garden, soft female humming answers the flute, breathy, low in the mix, supporting role` · `(mmm~ mm-mm...)` / `(ooh~ mmm...)`
6. **Fjord Snowfall** (Nordic, ngân): `Nordic folk ambient, soft wooden flute, felt piano, glockenspiel, low bowed strings, icy airy pad, slow 64 BPM, quiet snowy fjord village, wistful and warm, distant soft female humming, breathy, buried low in the mix, supporting role, long reverb, gentle swell then calm`
7. **Kalimba Snow Window** (không lời): `kalimba and music box lullaby, soft marimba, gentle glockenspiel, warm pad, playful and cozy, 72 BPM, snowy morning by the window, light and sweet, gentle swell then calm, instrumental`
8. **Rain on Felt Piano** (không lời): `felt piano solo, intimate and warm, soft gentle rain in the background, very soft distant thunder, warm low pad, slow 60 BPM, rainy afternoon indoors by the window, reflective and calm, gentle swell then calm, instrumental`
9. **Deep Night Drift** (khuya, ngân rất xa): `deep sleep ambient drone, warm slowly evolving pad, soft night wind, sparse slow harp notes, very distant faint female humming deep in the mix, slow 50 BPM, still winter night, soft stable dynamics, no climax, long reverb, very long fade` · Exclude: `choir, opera, harmonies, layered vocals, spoken words, lyrics, rap, EDM, drums, percussion, loud climax, sudden changes, distortion, jazz, cello, koto`

**Garden Nocturne** (20-12, v6.1, workspace Nana Live Moi; phong cách new age/neoclassical kiểu Secret Garden, không ghi tên nghệ sĩ)
- Styles: `neoclassical new age, emotional solo violin lead with long singing phrases, gentle grand piano, soft string ensemble, Celtic and Nordic folk feel, distant low whistle, slow 66 BPM, melancholic then hopeful, cinematic gentle swell, instrumental`
- Lyrics: `[Intro: instrumental, solo grand piano]` / `[Verse: solo violin melody over gentle piano]` / `[Interlude: low whistle, soft strings]` / `[Verse: violin and piano together]` / `[Build: string ensemble swells gently]` / `[Climax: violin soars over full strings and piano]` / `[Calm: piano alone, violin answers softly]` / `[Outro: instrumental, fade out]` / `[End]`
- Exclude: `vocals, humming, choir, drums, EDM, synth lead, distortion, jazz, cello, koto` · Duration 6:00 · Weirdness 36 · Style Influence 70 · Variety Off
- 20-12: chủ nhân khen **Garden Nocturne bản 4:49** ("bản này hay nè"); bản 5:04 kém hơn. Hợp: hoàng hôn/chiều tối, mưa/tuyết nhẹ, ngồi hiên/xích đu, an ủi. Chưa tải.

### Bộ nhạc theo cảnh live (20-12, workspace Nana Live Moi; chung: Duration 6:00, Weirdness 36, Style Influence 70, Variety Off; ô lời chỉ thẻ [..] nhạc cụ, không ngân)
Exclude mặc định: `vocals, humming, choir, drums, EDM, synth lead, distortion, jazz, cello, koto` (bài ngày dùng `heavy drums` thay `drums`; bài đêm/học thêm `percussion, loud climax, sudden changes`)
| Bài | Cảnh | Styles |
|---|---|---|
| Morning Meadow Fiddle | sáng nắng nông trại | `uplifting Celtic folk, bright fiddle melody, tin whistle, warm acoustic guitar, gentle harp, light bodhran, soft strings, sunny morning on a farm, cheerful and tender, 84 BPM, cinematic, instrumental` |
| Kitchen Waltz | nấu ăn trong bếp | `cozy kitchen waltz, playful pizzicato strings, warm piano, light violin melody, glockenspiel sparkles, soft plucked guitar, homely and cheerful, gentle 3/4 waltz, 92 BPM, cinematic storybook, instrumental` |
| Amber Sky | hoàng hôn | `cinematic new age, emotional solo violin, warm grand piano, lush soft strings, harp glissandos, distant low whistle, golden sunset over a quiet farm, nostalgic and moving, slow 64 BPM, gentle swell to a heartfelt climax, instrumental` |
| First Snow | tuyết rơi | `magical winter new age, soft violin melody, celesta, music box, harp, gentle bells, warm piano, soft strings, first snow falling on a quiet farm, wonder and calm, slow 70 BPM, gentle swell, instrumental` |
| Rain on the Porch Roof | mưa | `rainy day new age, wistful violin melody, soft felt piano, warm strings, gentle rain on the window in the background, cozy and reflective, slow 62 BPM, tender swell, instrumental` |
| Lantern Lullaby | đêm ngủ | `gentle night lullaby, slow soft piano, harp, very soft distant violin, warm string pad, peaceful starry night over a sleeping farm, soothing and still, slow 56 BPM, soft stable dynamics, no climax, instrumental` |
| Quiet Desk | học cùng Nana | `calm study piano, soft felt piano motif, warm pad, very gentle violin, quiet cozy room, focused and peaceful, steady 68 BPM, minimal and repetitive in a soothing way, soft stable dynamics, no climax, instrumental` |
| Cottage Christmas Eve | Giáng sinh | `cozy Christmas eve instrumental, warm violin melody, celesta, soft sleigh bells, music box, harp, fireside piano, soft strings, snowy cottage with twinkling lights, festive and heartwarming, 76 BPM, gentle swell, instrumental, original melody` |

### Thử trụ A (20-12, cách viết đã sửa: Styles chỉ nhạc cụ + "mostly instrumental"; ngân CHỈ trong lời ở 2 Interlude)
Chung: Female · Duration 6:00 · Weirdness 35 · Style Influence 70 · Exclude `choir, opera, harmonies, layered vocals, spoken words, lyrics, rap, EDM, drums, distortion, jazz, cello, koto`
- **Temple Mist Hum** (Nhật; cdcf9964, fdebe13a): `Japanese ambient, soft harp arpeggios, sparse shakuhachi, distant temple bell, warm felt piano, gentle pad, slow 60 BPM, serene and tender, mostly instrumental, gentle swell then calm` · Lyrics: Intro harp+bell / Verse shakuhachi+piano / Instrumental harp / `[Interlude: soft distant female humming, very low in the mix] (mmm... ooh~)` / Instrumental / Build / `[Interlude: soft distant female humming] (ooh~ mmm...)` / Outro / End
- **Misty Pavilion Hum** (Trung; 79601d98, f504f13d): `Chinese guofeng ambient, gentle guzheng plucks, soft dizi bamboo flute, light erhu phrases, warm pad, pentatonic, slow 64 BPM, misty mountain pavilion, tender and nostalgic, mostly instrumental, gentle swell then calm` · Lyrics tương tự (guzheng/dizi/erhu)

### Loạt 32 lần tạo (64 bài) theo bản đồ nhạc, 20-12 chiều (workspace Nana Live Moi; Female, 6:00, Weirdness 35, Style Influence 70, Variety Off)
Khung lời: LI= Intro/Verse/Interlude/Verse/Bridge gentle swell/Outro, all instrumental; LN= Intro soft/Verse/Interlude very soft/Verse/Outro very long fade, instrumental; LC= Intro/Verse main melody/Chorus full and joyful/Verse/Bridge/Chorus/Outro, instrumental; LU= Intro soft piano/Verse hopeful/Build strings rise/Chorus uplifting/Verse/Build/Chorus soaring/Outro; LH= Intro/Verse/[Interlude: soft distant female humming, very low in the mix] (mmm... ooh~)/Instrumental/Build/[Interlude: soft distant female humming] (ooh~ mmm...)/Outro; LB= Intro solo piano/Verse solo violin/Interlude harp/Verse violin+piano/Build/Climax violin soars/Calm piano/Outro
Exclude: EI= vocals, humming, choir, drums, EDM, synth lead, distortion, jazz, cello, koto; EN= + percussion, loud climax; EC= vocals, humming, choir, heavy drums, EDM, synth lead, distortion, jazz, rap, cello, koto; EH= choir, opera, harmonies, layered vocals, spoken words, lyrics, rap, EDM, drums, distortion, jazz, cello, koto
| Bài | Cảnh | Lời | Exclude | Styles |
|---|---|---|---|---|
| Moonlit Shakuhachi | đêm/ngủ | LH | EH | `Japanese night ambient, slow shakuhachi, soft harp, distant temple bell, warm pad, slow 56 BPM, calm and dreamy, mostly instrumental, no climax` |
| Starlit Felt Piano | đêm/ngủ | LN | EN | `felt piano lullaby, soft string pad, gentle music box, slow 58 BPM, starry night, tender, instrumental` |
| Guqin Night Rain | đêm, CHỈ khi mưa | LN | EN | `Chinese guqin night meditation, soft xiao flute, gentle rain in the background, slow 54 BPM, still and pure, instrumental` |
| Northern Lights Drift | đêm/tuyết | LN | EN | `Nordic ambient, airy pad, soft glockenspiel, distant bowed strings, slow 52 BPM, wide and peaceful, instrumental` |
| Sleepy Fireflies | đêm (có dế) | LN | EN | `soft kalimba and harp lullaby, crickets in the background, slow 60 BPM, warm summer night, instrumental` |
| Quiet Moon Waltz | đêm | LN | EN | `slow piano waltz in 3/4, soft violin, gentle and dreamy, 58 BPM, moonlit, instrumental` |
| Barn Lullaby | đêm/ngủ | LH | EH | `gentle lullaby, harp and celesta, warm soft pad, very slow 55 BPM, cozy farm at night, mostly instrumental, no climax` |
| Morning Dew Hum | sáng | LH | EH | `Japanese morning ambient, soft harp, kalimba, shakuhachi phrases, fresh and hopeful, 68 BPM, mostly instrumental` |
| Bamboo Breeze Morning | sáng | LH | EH | `Chinese morning ambient, dizi flute, guzheng, light hand drum, fresh and bright, 76 BPM, mostly instrumental` |
| Riverside Noon | ngày | LH | EH | `Vietnamese folk, dan tranh zither, bamboo flute, dan bau, gentle hand percussion, warm and peaceful, 80 BPM, mostly instrumental` |
| Gayageum Garden | ngày | LH | EH | `Korean traditional ambient, gayageum, daegeum flute, soft pad, calm and bright, 70 BPM, mostly instrumental` |
| Paper Lantern Evening | chiều tối | LH | EH | `Japanese evening ambient, shakuhachi, soft piano, warm strings, lanterns at dusk, nostalgic, 62 BPM, mostly instrumental, gentle swell` |
| Erhu at Dusk | hoàng hôn | LH | EH | `Chinese evening ambient, erhu melody, guzheng, warm strings, sunset, tender and moving, 62 BPM, mostly instrumental, gentle swell` |
| Sunrise Kalimba Steps | sáng vui | LC | EC | `bright morning kalimba, marimba, acoustic guitar, light shaker, cheerful and uplifting, 88 BPM, sunny farm morning, instrumental` |
| Rooster Jig | sáng sôi nổi | LC | EC | `lively Celtic jig, fiddle, tin whistle, light bodhran, acoustic guitar, joyful and energetic, 112 BPM, morning farm chores, instrumental` |
| Whistle and Ukulele | ngày vui | LC | EC | `warm ukulele, glockenspiel, whistled melody, light percussion, happy and gentle, 96 BPM, sunny day, instrumental` |
| Garden Rows Folk | làm vườn | LC | EC | `cozy acoustic folk, fingerpicked guitar, mandolin, soft accordion, light percussion, cheerful, 92 BPM, gardening, instrumental` |
| Busy Little Hands | việc nhà | LC | EC | `playful storybook orchestra, pizzicato strings, clarinet, bassoon, glockenspiel, cheerful chores, 100 BPM, instrumental` |
| Slack Key Afternoon | trưa nắng | LC | EC | `Hawaiian slack key guitar, soft ukulele, gentle, sunny and lazy, 84 BPM, instrumental` |
| Teapot Polka | bếp | LC | EC | `cheerful kitchen polka, accordion, pizzicato strings, glockenspiel, light woodblock, playful, 104 BPM, instrumental` |
| Bread in the Oven | bếp | LC | EC | `warm acoustic guitar and piano, glockenspiel, light claps, homely and happy, 90 BPM, cozy kitchen, instrumental` |
| Market Day Musette | bếp/ngày | LC | EC | `French musette accordion, acoustic guitar, light tambourine, cheerful and cozy, 98 BPM, instrumental` |
| Snowflake Polka | tuyết vui | LC | EC | `cheerful winter music box, celesta, sleigh bells, pizzicato strings, playful snow day, 100 BPM, original melody, instrumental` |
| New Day Rising | sáng, động lực | LU | EC | `inspiring cinematic piano, rising strings, soft percussion build, hopeful and motivating, 78 BPM, sunrise over the farm, uplifting climax, instrumental` |
| Little Steps Forward | ngày, động lực | LU | EC | `uplifting acoustic folk, bright guitar strumming, piano, glockenspiel, light claps, motivating and warm, 100 BPM, keep going feeling, instrumental` |
| Sunny Orchard Violin | ngày | LI | EI | `neoclassical new age, warm violin melody, piano, soft strings, sunny orchard, hopeful, 72 BPM, gentle swell, instrumental` |
| Bansuri Fields | trưa | LI | EI | `Indian bansuri flute, tanpura drone, light tabla, peaceful fields at noon, 72 BPM, instrumental` |
| Rainy Window Strings | CHỈ khi mưa | LI | EI | `soft rain ambience, gentle string quartet, warm piano, cozy rainy afternoon, 66 BPM, instrumental` |
| Porch Swing Piano | chiều, xích đu | LI | EI | `warm piano and acoustic guitar duet, soft strings, relaxed porch evening, 70 BPM, instrumental` |
| Harp and Flute Pastorale | sáng/ngày | LI | EI | `pastoral chamber music, flute and harp duet, light strings, sunny meadow, graceful and bright, 80 BPM, instrumental` |
| Amber Violin Road | hoàng hôn (kiểu Garden Nocturne) | LB | EI | `cinematic new age, emotional solo violin, warm piano, lush strings, harp, golden sunset over fields, heartfelt and hopeful, 64 BPM, gentle swell to a moving climax, instrumental` |
| Celtic Twilight Air | chiều tối | LB | EI | `slow Celtic air, soft uilleann pipes, harp, low whistle, warm strings, twilight, emotional, 60 BPM, instrumental` |

### Bộ "kiểu Garden Nocturne" có ngân (20-12 tối, v6.1, workspace Nana Live Moi; chủ nhân: "tạo thêm nhiều bài style giống Garden Nocturne, có ngân nga càng hay", 5 prompt = 10 bài)
Chung: Duration 6:00 · Weirdness 36 · Style Influence 70 · Variety Off · Vocal Female · Exclude `choir, male vocals, drums, EDM, synth lead, distortion, jazz, koto, rap`
Lyrics (chung): `[Intro: instrumental, solo grand piano]` / `[Verse: solo violin melody over gentle piano]` / `[Interlude: soft distant female humming, very low in the mix]` `(mmm... ooh~)` / `[Verse: violin and piano together, soft strings]` / `[Build: string ensemble swells gently]` / `[Climax: violin soars over full strings and piano]` / `[Interlude: soft distant female humming, very low in the mix]` `(mmm... ahh~)` / `[Calm: piano alone, violin answers softly]` / `[Outro: instrumental, fade out]` / `[End]`
| Bài | Styles |
|---|---|
| Moonlit Garden Path | neoclassical new age, emotional solo violin lead with long singing phrases, gentle grand piano, soft string ensemble, Celtic and Nordic folk feel, distant low whistle, slow 66 BPM, melancholic then hopeful, cinematic gentle swell, mostly instrumental |
| Lantern Over the Hedges | neoclassical new age, emotional solo violin lead, concert harp arpeggios, gentle grand piano, warm string ensemble, Celtic folk feel, slow 64 BPM, tender and nostalgic, soft cinematic swell, mostly instrumental |
| Snow on the Rose Garden | neoclassical new age, emotional solo violin lead with long phrases, soft felt piano, gentle string ensemble, celesta sparkles, Nordic winter feel, slow 62 BPM, quiet and wistful then warm, mostly instrumental |
| Twilight Orchard Hymn | neoclassical new age, solo violin and low whistle duet over gentle grand piano, soft string ensemble, Nordic folk hymn feel, slow 60 BPM, solemn then hopeful, cinematic gentle swell, mostly instrumental |
| Garden at First Light | neoclassical new age, emotional solo violin lead, bright gentle grand piano, light string ensemble, soft tin whistle, Celtic folk feel, 70 BPM, hopeful dawn, gentle swell, mostly instrumental |

## Không phát nữa (chủ nhân 21/12: tiếng rẹt rẹt của dây đàn guqin). Muốn phát lại thì đưa dòng lên bảng trên
> | guqin-night-rain-a.m4a | Guqin Night Rain | suno-guqin-night-rain | Suno (của chủ nhân) | rain | 1 | -13.9 | 4:51 |  | CÓ TIẾNG MƯA trong nhạc: chỉ khi mưa |
> | guqin-night-rain-b.m4a | Guqin Night Rain | suno-guqin-night-rain | Suno (của chủ nhân) | rain | 1 | -13.8 | 4:25 |  | CÓ TIẾNG MƯA trong nhạc: chỉ khi mưa |
> | tea-by-the-stream-a.m4a | Tea by the Stream | suno-tea-by-the-stream | Suno (của chủ nhân) | study chill day | 1 | -13.8 | 5:20 |  | guqin, suối nền |
> | tea-by-the-stream-b.m4a | Tea by the Stream | suno-tea-by-the-stream | Suno (của chủ nhân) | study chill day | 1 | -14.1 | 5:02 |  | guqin, suối nền |

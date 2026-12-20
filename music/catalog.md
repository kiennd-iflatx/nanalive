# Nana live — nhạc (Suno, của chủ nhân, dùng tự do, mọi version cùng tên đều dùng được)

Tải 19-12 từ suno.com/me (gói Free: hết lượt tải sau 7 bản). Tất cả: ambient thiền/đêm, chậm 56–70 BPM, không lời (chỉ ngân/hum), không trống, động lực ổn định.

| File | Bài | Chất nhạc | Hợp với Nana đang… | Camera | Không khí |
|---|---|---|---|---|---|
| rain-paper-window-1-835de7e3.mp3 | Rain on the Paper Window | shakuhachi, drone ấm, chuông chùa xa, nam hum trầm hoà sáo, 56 BPM, trang nghiêm yên | ngồi bên cửa sổ ngắm mưa, pha trà, thiền | cận tay/mặt, giữ lâu | mưa, êm |
| rain-paper-window-2-3a8870d1.mp3 | Rain on the Paper Window | như trên, reverb sương rộng | như trên | như trên | êm, mưa |
| rain-paper-window-3-252fc55e.mp3 | Rain on the Paper Window | như trên, nam hum crooning legato, điệp khúc đôi giọng | viết nhật ký, đọc sách | trung cảnh, đẩy chậm | tập trung, êm |
| rain-paper-window-4-4d321096.mp3 | Rain on the Paper Window | nam hum ngắt nhịp staccato, thì thầm giữa câu | dọn dẹp nhẹ, nấu trà | cận đồ vật | tập trung, sáng vui |
| rain-paper-window-5.mp3 | Rain on the Paper Window | (bản nữ: koto dẫn, shakuhachi đáp xa, mưa, pad ấm, nữ hum, 60 BPM) — chưa đối chiếu id | đêm mưa trong nhà, cho thú ăn, ngủ gật | toàn cảnh nhà búp bê ↔ cận | mưa, đêm |
| voice-mountain-mist-1-c0035abe.mp3 | Voice in the Mountain Mist | đêm, sương núi, nữ vocalise xa giọng trầm, huyền bí, buồn ngủ, 58 BPM | đi dạo đêm, ngắm trăng/sao trên đồi | toàn cảnh rộng, xoay chậm | đêm, êm |
| drifting-moonlight-sleep-1-22b22cb6.mp3 | Drifting Into Moonlight Sleep | điện ảnh: shakuhachi + string pad, cello vào giữa bài rồi tắt, nữ hum cao, 70 BPM | chuẩn bị ngủ, tắt đèn, ngủ | đẩy máy rất chậm, mờ dần tối | đêm |
| garden-nocturne-1-edd3fa4a.mp3 | Garden Nocturne | new age/neoclassical: violin solo da diết, piano, đàn dây, sáo low whistle, 66 BPM, buồn rồi ấm, cao trào mềm (chủ nhân chọn bản 4:49) | hoàng hôn/chiều tối, ngồi hiên/xích đu, mưa tuyết nhẹ, an ủi người buồn | rộng, trôi chậm, trời chiều | êm, mưa, đêm |

Cột **Không khí** (êm / mưa / đêm / sáng vui / tập trung) do lớp diễn dùng để chọn nhạc theo không khí của việc (`src/music.js` moodTags). Chưa có bài nào thật sự "sáng vui": tạm dùng bản staccato số 4.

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

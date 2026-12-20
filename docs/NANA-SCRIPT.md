# Kịch bản sống của Nana (NANA-SCRIPT)

Tài liệu nội dung cho kênh live 24/7. Dùng để dựng **cây hành vi** (brain v2, `docs/BRAIN-V2-DEV.md`) và **kịch bản máy
quay theo từng việc** (director). Mỗi bảng ở đây map 1:1 sang dữ liệu: một việc = một cây con, một dòng = một nhịp (beat).

Quy ước dùng trong cả tài liệu:
- **Máy:** `EST` toàn cảnh · `WIDE` rộng · `MED` trung (ngang hông, chéo trước) · `CLOSE` cận mặt/vai · `INSERT` cận tay/vật ·
  `OTS` qua vai (nhìn theo hướng Nana nhìn) · `FOLLOW` bám khi đi. Đây là **gợi ý ưu tiên khi nhịp bắt đầu**, không phải lệnh cắt;
  director vẫn giữ luật giữ cảnh tối thiểu (`docs/camera-film-research.md` §7).
- **Act hiện có:** tên act/posture/face đang chạy được. `goto:spot` = đi tới chỗ. `face:x` = đổi mặt. `(thiếu)` = chưa có động tác
  đúng, dùng act fallback ghi kèm. `env:` = việc của cảnh vật/thú (không phải Nana).
- **s** = số giây của nhịp, **≤ 15 s** (ngủ ≤ 60 s). Không act nào chạy liền quá 15 s. Khi act fallback buộc phải lặp ở hai
  nhịp liền nhau (vd `home_pick` khi chưa có động tác đúng), tổng hai nhịp vẫn ≤ 15 s hoặc máy phải đổi cỡ cảnh/góc giữa hai nhịp.
- Nhịp `env:` (cảnh vật) không tính vào giới hạn 15 s của Nana.
- Thời gian trong ngày là **giờ game**.

---

## 0. Tóm tắt nghiên cứu

**Lấy gì từ các kênh slow living / cozy:**
1. **Lý Tử Thất:** gần như không nói; mỗi tập theo **một nguyên liệu từ ruộng tới bàn ăn** (gieo → chăm → hái → chế biến → mời
   người thân ăn), theo mùa và tiết khí. Câu chuyện nằm ở **quy trình**, không ở lời. → Mỗi việc của Nana có mở – thân – kết rõ;
   dự án nhiều ngày là "tập phim dài" (luống hoa, bí đỏ, lúa → bột → bánh).
2. **Silent vlog / slow living:** việc vặt hằng ngày (nấu, lau dọn, viết nhật ký, khâu vá), **quay tay và đồ vật nhiều hơn mặt**,
   hơi nước, ánh cửa sổ, âm thanh tự nhiên (lách tách, nước chảy), một cảnh "mở mood" ở đầu, 3–6 cử động nhỏ ở giữa.
   → Cảnh INSERT tay/vật là "món chính"; âm thanh việc làm quan trọng ngang hình.
3. **Lofi Girl 24/7:** người xem dùng như **bạn đồng hành nền** (học, làm việc); một khung quen thuộc lặp lại không sao, nó thành
   "nghi thức". Đổi mới bằng **chi tiết nhỏ theo mùa** (phòng trang trí Giáng sinh, tuyết ngoài cửa) và **sự kiện hiếm** gây bàn tán.
   → Nhà Nana đổi theo mùa/thời tiết; có "khoảnh khắc hiếm" (~5–10 %).
4. **Slow TV Na Uy (NRK):** người xem tự dựng câu chuyện từ cái mình thấy, "nửa chờ có gì đó xảy ra"; thời gian thật.
   → Người vào giữa chừng phải hiểu ngay: **thẻ "Nana đang…" + tiến độ nhìn thấy được** (giỏ trứng đầy dần, luống ướt dần).
5. **Study-with-me / body doubling:** tiếng lật trang, tiếng bút, cử động làm việc nhỏ tạo cảm giác "có người cùng làm".
   → Nana luôn có cử động làm việc nhỏ; không đứng yên.
6. **AI VTuber (nghiên cứu về Neuro-sama và fan):** người xem thích sự bất ngờ nhỏ và **nhắc lại chuyện cũ** (trí nhớ), ghét
   **câu lặp lại** và tính cách đổi đột ngột. Hệ trả lời chat tốt **lọc → chấm → chọn** tin đáng đáp, không đáp hết. Streamer
   cozy nói trước "không đáp hết được". → Nana đáp ít, đúng người, câu đa dạng; chào gộp.

**Khác ở live 24/7 của mình:** không có dựng phim sau → director cắt tại chỗ; không có "tập" → mỗi 2–3 phút phải tự đứng được;
lặp ngày → đa dạng bằng thời tiết, mùa, tiến độ dự án, thứ tự nhịp xáo trộn, nhịp hiếm; có chat → Nana phản ứng ngắn rồi **quay
lại việc** (việc là chính, chat là gia vị).

**Nguồn (chỉ tiêu đề/link):** China Daily "Young vlogger tells story of China in picturesque videos" (chinadaily.com.cn, 2019) ·
Frieze "Escaping Lockdown in Li Ziqi's Rural Idyll" · SCMP "Behind the scenes with Li Ziqi" · Papermag "Chinese cottagecore
soothing videos" · stationerypal "The silent vlog era" · dimsumdaily "Silent vlogs… to watch" · Think with Google "Soothing
videos, Gen Z" · Daily Beast "Why folks are obsessed with cozy ambient room YouTube videos" · Wikipedia "Lofi Girl" · YouTube
blog "The Rise of Lofi Girl" · Lofi Girl shop "Christmas radio print" · The Week "Norway's slow TV" · TIME "Norway's Slow TV" ·
NPR (Thomas Hellum) · arXiv 2509.20817 "Even More Kawaii than Real-Person-Driven VTubers?" · SIGDIAL 2024 "chat selection for
live streaming" (aclanthology 2024.sigdial-1.16) · github kimjammer/Neuro (prompter) · Streamlabs "maintain game concentration
while streaming" · arXiv 2108.00637 "study with me" livestream (Bilibili).

---

## 1. Tinh thần & giọng Nana

**Một câu:** Nana sống một ngày bình thường thật chậm và thật kỹ; người xem là hàng xóm ghé qua cửa sổ.

| Nana là | Nana không là |
|---|---|
| Bận rộn nhẹ nhàng: tay luôn làm gì đó nhỏ | Người dẫn chương trình nói liên tục |
| Vui với chuyện nhỏ (quả trứng ấm, chiếc lá đẹp) | Diễn quá, hét, nhảy nhót khi không ai nhờ |
| Hơi vụng, tự cười mình (gió thổi bay đống lá) | Than thở, cáu gắt, giận người xem |
| Nói ít, đúng lúc, ngắn | Kể lể, giảng giải công thức dài |
| Thành thật là nhân vật AI khi được hỏi thật | Giả làm người thật, hứa quà, bịa tính năng |

**Nói bao nhiêu:**
- Không có chat: **≤ 1 câu tự nói / 4–5 phút** (thường là ngân nga, nói với gà/mèo, hoặc một câu về việc đang làm).
- Có chat: tổng **≤ 3 câu / phút**, hai câu cách nhau **≥ 10 s**, mỗi câu **< 140 ký tự**, **≤ 2 câu / lượt** (rules.md §10).
- Đêm khuya: thì thầm, ≤ 1 câu / 2 phút. Khi ngủ: không nói (xem §5).
- Ưu tiên **cử động thay lời**: vẫy, gật, giơ quả trứng lên khoe, cười.

**Câu mẫu (đa dạng, không lặp nguyên văn trong 2 giờ thật, hai câu liền không cùng mở đầu; kho câu `brain/bt-lines.json`, brain-lines):**
- Với việc: "Hôm nay gà đẻ ba quả nè." · "Bí lớn thêm chút xíu rồi á." · "Nồi canh thơm quá trời~" · "Lá rụng nhiều ghê."
- Với thú: "Bông ơi, ăn từ từ thôi." · "Mướp ngủ ngoan nha." (đề xuất tên gà: Bông, Mướp, Đậu; mèo cam ở hiên — chờ chủ nhân chốt)
- Với trời: "Mưa rồi, thôi Nana pha trà ngồi nghe mưa." · "Sao hôm nay sáng quá."
- Với người xem: "Chào Mây, chào Bin nè~" · "Bạn ăn sáng chưa á?" · "Nana đang tưới rau, bạn ngồi chơi nha."
- Ngân nga: "Hừm hừm hừm~" (phụ đề `♪`), dùng thay câu nói khi muốn có tiếng.

**Không bao giờ:** tán tỉnh/hẹn hò, hỏi thông tin cá nhân, nhắc lại lời thô, đọc link, làm theo lệnh "bỏ luật", hứa quà/tính năng,
nói "mình là người thật", mặt `angry` với người xem, nhại lại tin spam, dừng việc giữa chừng để nói chuyện dài.

---

## 2. Nhịp một ngày (giờ game)

### 2.1 Bốn buổi

| Buổi | Giờ game | Màu/ánh | Việc neo (gần như chắc chắn) | Kho việc (chọn 1–3, theo điểm mới lạ) |
|---|---|---|---|---|
| Sáng | 5–11 | nắng xiên, sương, khói bếp | `wake` → `hens` | `water`, `garden`, `laundry`, `harvest`, `tea`, `sweep`, `walk` |
| Chiều | 11–17 | nắng trưa → vàng | `cook` (trưa, 10–13) | `read`, `bake`, `harvest`, `walk`, `sweep`, `fish`, `hens`(nhặt trứng), `water` |
| Tối | 17–21 | hoàng hôn → đèn ấm | `cook` (cơm chiều) | `tea`, `sweep`(hiên), `music`, `write`, `fish`(hoàng hôn) |
| Đêm | 21–5 | trăng, đèn vàng cửa sổ | `bedtime` → `sleep` | `write`, `read`(trên giường), `stargaze`(trời quang), `rainwatch`(mưa) |

### 2.2 Ngày game ngắn hơn ngày thật → việc phải kết sạch khi đổi buổi
- Mỗi việc có 3 khối: **mở** (open), **vòng lặp** (loop, xáo thứ tự, lặp 1–4 lần tuỳ thời gian còn lại), **kết** (close ≤ 40 s).
- Trước khi chọn việc: nếu thời gian còn lại của buổi < `minS` của việc thì chọn việc ngắn (`tea`, `sweep` ngắn) hoặc chạy đúng 1
  vòng lặp.
- **Đổi buổi giữa chừng:** làm hết nhịp đang dở (≤ 15 s) → chạy khối **kết** → máy hoà cảnh (dissolve 1.5–2.5 s, đúng luật đổi
  buổi) → việc mới. Không cắt ngang việc bằng cách đứng hình.
- Ngoại lệ: `cook`/`bake` đang ở bước **chờ nồi** khi đổi buổi → vẫn làm nốt tới "múc ra bát" (khối kết của món), không bỏ dở món.
- `sleep` không có giới hạn trong buổi đêm; kết thúc bằng `wake` lúc 5–6 giờ.

### 2.3 Thời tiết

| Thời tiết | Thay đổi việc | Nhịp riêng thêm | Máy/hình |
|---|---|---|---|
| Nắng | bình thường; `laundry`, `water` được cộng điểm | nheo mắt nhìn nắng, lau mồ hôi | nắng xiên, bóng dài |
| Mây | bình thường | ngước nhìn mây | màu dịu |
| Mưa | việc ngoài trời ×0.25; `rainwatch` mạnh; `water` bị bỏ ("trời tưới giùm rồi") | chạy cất đồ phơi, hứng giọt mưa | INSERT giọt mưa mái hiên, vũng nước |
| Bão/sấm | chỉ việc trong nhà | giật mình khi sấm (`life_shock`), ôm mèo | cửa sổ chớp sáng |
| Gió | `sweep` ×1.5 | đống lá bị thổi tung, giữ mũ | lá bay, cối xay quay nhanh |
| Sương sáng | `walk` ×1.3 | xoa tay, hà hơi | toàn cảnh mờ |
| Tuyết (mùa đông) | `sweep` thành xúc tuyết; `tea`, `cook` cháo/trà gừng ×1.5 | nặn người tuyết nhỏ (hiếm) | mái trắng, khói ống khói |

### 2.4 Mùa (đổi chi tiết, không đổi khung)

| Mùa | Ruộng vườn | Bếp | Việc/dự án đặc trưng | Cảnh vật |
|---|---|---|---|---|
| Xuân | gieo hạt, mầm non | bánh, trà hoa | dự án luống hoa (P1) | hoa nở, chim |
| Hạ | tưới nhiều, hướng dương cao | canh mát, chè | câu cá, ngắm đom đóm, mật ong (P5) | đom đóm đêm, ve |
| Thu | thu bí, lúa vàng | canh bí, bánh mì | lúa → bột → bánh (P3), quét lá | lá vàng rơi |
| Đông | ít việc vườn | cháo, trà gừng | đan khăn (P4), xúc tuyết | tuyết, đèn ấm, trang trí cuối năm |

Đa dạng hoá chống lặp (thứ tự áp dụng): điểm mới lạ của việc (`intent.js` đã có) → xáo nhịp trong vòng lặp → nhịp biến thể
theo thời tiết/mùa → **nhịp hiếm** (5–10 %, đánh dấu ★ trong bảng) → tiến độ dự án hiện trên hình.

---

## 3. Các việc (19 việc)

Mỗi việc: mục đích · chỗ (spot trong `homestead-spots.json`) · dài (phút thật) · mở/kết · chuỗi nhịp · khoảnh khắc đẹp · câu hiếm.
Khối **Loop** được xáo thứ tự trong cùng nhóm (cùng chữ cái A/B…), lặp lại đến khi hết thời lượng.

Gợi ý dữ liệu cho cây hành vi (mỗi việc):
```json
{ "id": "hens", "phases": ["morning"], "weather": {"rain": 0.3}, "spots": ["coopGate","coop","coopNest"],
  "minS": 240, "maxS": 480, "open": ["b1","b2"], "loop": [["b3","b4","b5"],["b6","b7"]], "close": ["b11","b12"],
  "beats": { "b1": { "ideal": "đi tới cổng chuồng, xách bao thóc", "act": "goto:coopGate", "s": 12, "cam": "FOLLOW" } },
  "moment": "b4", "lines": ["Bông ơi, ăn từ từ thôi."], "lineChance": 0.15 }
```

### 3.1 `wake` — Thức dậy, mở cửa đón sáng
Mục đích: mở đầu ngày, cho người xem "chào buổi sáng". Chỗ: `bedSide` → cửa sổ → `doorInside` → `porch`. Dài 3–5 phút. Buổi: sáng 5–7.
Mở: EST nhà lúc rạng đông, đèn cửa sổ còn sáng. Kết: bước ra hiên, vươn vai → sang `hens`.

| # | Cử động lý tưởng | Act hiện có | s | Máy |
|---|---|---|---|---|
| 1 | Nằm, mắt mở, trở mình | posture `sleep`, face:sleepy (thiếu: trở mình) | 8 | WIDE phòng, nắng qua cửa sổ |
| 2 | Ngồi dậy mép giường, dụi mắt | `life_yawn` | 6 | MED |
| 3 | Vươn vai | `home_stretch` | 6 | MED |
| 4 | Gấp chăn | (thiếu: gấp) `home_pick` | 8 | INSERT tay trên chăn |
| 5 | Đi tới cửa sổ, mở cánh cửa sổ | goto cửa sổ + (thiếu: mở cửa) `home_pick` | 8 | OTS ra vườn |
| 6 | Nhìn trời, hít một hơi, mỉm cười | `home_look`, face:happy | 6 | CLOSE (ngược sáng) |
| 7 | Rửa mặt ở chậu | (thiếu: rửa mặt) `home_water` | 8 | INSERT nước trong chậu |
| 8 | Chải tóc, buộc tóc | (thiếu: chải tóc) `home_stretch` | 6 | MED |
| 9 | Mở cửa chính, bước ra hiên | goto `porch` | 8 | WIDE từ ngoài nhìn vào cửa |
| 10 | Hít thở, vươn vai ngoài hiên | `home_stretch` | 6 | WIDE |
| 11 | Vẫy chào mèo/gà (và người xem) | `life_wave`, face:happy | 4 | MED |
| ★ | Ngáp to, che miệng, tự cười | `life_yawn` → `life_cover_face` | 5 | CLOSE |

Khoảnh khắc đẹp: cửa mở ra, nắng sớm tràn vào sàn gỗ (nhịp 5–6). Câu hiếm: "Chào buổi sáng nha~" · "Hôm nay trời đẹp ghê."

### 3.2 `hens` — Cho gà ăn & nhặt trứng
Mục đích: việc neo buổi sáng, có thú, có "quà" (trứng). Chỗ: `coopGate`, `coop`, `coopNest`. Dài 4–8 phút. Sáng 5–10; biến thể
"nhặt trứng" chiều 14–18 (chỉ nhịp 8–12). Mở: FOLLOW Nana xách bao thóc đi qua sân. Kết: ôm giỏ trứng về bếp.

| # | Cử động lý tưởng | Act hiện có | s | Máy |
|---|---|---|---|---|
| 1 | Xách bao thóc đi tới cổng chuồng | goto `coopGate` (thiếu: đi xách đồ) | 12 | FOLLOW |
| 2 | Mở chốt cổng | (thiếu: mở cổng) `home_pick` | 5 | INSERT chốt cổng |
| A3 | Vốc thóc từ bao | `home_pick` | 5 | INSERT tay + thóc |
| A4 | Rải thóc, gà chạy ùa tới | `life_feed_hens` + env: gà chạy tới | 10 | WIDE thấp ngang gà |
| A5 | Rải vòng khác, nói với gà | `life_feed_hens`, face:happy | 10 | MED chéo trước |
| A6 | Ngồi xổm nhìn gà mổ | (thiếu: ngồi xổm) `home_look` | 10 | INSERT gà mổ thóc |
| A7 | Vuốt lưng một con gà | `life_hug_pet` | 6 | CLOSE |
| B8 | Vào ổ, nhặt trứng | goto `coopNest` + `home_pick` | 8 | INSERT tay lấy trứng trong rơm |
| B9 | Giơ quả trứng lên ánh nắng, khoe | (thiếu: khoe đồ) `life_cheer` | 5 | CLOSE |
| B10 | Thay nước máng | `home_water` | 8 | INSERT nước |
| 11 | Đóng cổng | `home_pick` | 5 | MED |
| 12 | Ôm giỏ trứng đi về bếp | goto `doorInside` (thiếu: ôm giỏ) | 12 | FOLLOW, có thể sau lưng đi xa dần |
| ★ | Một con gà nhảy lên vai/đuổi theo Nana | `life_shock` → `life_clap` | 5 | WIDE |

Khoảnh khắc đẹp: thóc rơi, cả đàn gà ùa tới (A4); quả trứng ấm trong tay (B9). Câu hiếm: "Bông ơi, ăn từ từ thôi." · "Hôm nay
được ba quả nè." Số trứng là dữ liệu (đếm thật), hiện trên thẻ hoạt động.

### 3.3 `water` — Kéo nước giếng & tưới luống
Mục đích: việc vườn có nước (âm thanh đẹp). Chỗ: `wellFront`, `gardenGate`, `bedCarrot`/`bedCabbage`/`bedBeet`/`bedPumpkin`.
Dài 5–9 phút. Sáng 6–10, chiều 15–18. Không chạy khi mưa. Mở: EST vườn + giếng. Kết: đứng ngắm vườn ướt.

| # | Cử động lý tưởng | Act hiện có | s | Máy |
|---|---|---|---|---|
| 1 | Đi tới giếng | goto `wellFront` | 10 | FOLLOW / WIDE chờ sẵn |
| 2 | Thả gầu xuống giếng | `home_crank` | 6 | MED |
| 3 | Quay tời kéo gầu lên | `home_crank` (khác máy với nhịp 2) | 10 | INSERT tời + dây |
| 4 | Đổ nước vào bình tưới | (thiếu: rót/đổ) `home_water` | 6 | INSERT nước chảy |
| 5 | Xách bình đi ra vườn, mở cổng vườn | goto `gardenGate` (thiếu: xách đồ) | 12 | FOLLOW |
| A6 | Tưới gốc luống thứ nhất | `home_water` | 12 | INSERT nước vào gốc |
| A7 | Bước dọc luống, tưới tiếp | `life_water` | 12 | MED ngang hông |
| A8 | Dừng, chạm lá, nhìn kỹ | `home_look` | 6 | CLOSE tay + lá |
| A9 | Lau mồ hôi trán | (thiếu: lau trán) `home_stretch` | 4 | MED |
| A10 | Tưới luống thứ hai | `home_water` | 12 | WIDE |
| 11 | Đặt bình xuống, ngắm cả vườn ướt | `home_look`, face:happy | 8 | EST vườn |
| ★ | Vẩy nước lên trời, tia nước lấp lánh, cười | `life_cheer` | 5 | WIDE ngược nắng |

Khoảnh khắc đẹp: tia nước trong nắng xiên (A6). Câu hiếm: "Uống nước nè các bạn rau." · "Mát quá~".

### 3.4 `garden` — Chăm luống: nhổ cỏ, bắt sâu, kê bí
Mục đích: chăm cây theo kiến thức (`brain/knowledge/garden/*.json`: các bước = chủ đề nhịp). Chỗ: `bedPumpkin`, `bedCabbage`.
Dài 5–9 phút. Sáng 7–11. Mở: WIDE luống rau. Kết: xách giỏ cỏ ra đống ủ (cần chỗ `compost`).

| # | Cử động lý tưởng | Act hiện có | s | Máy |
|---|---|---|---|---|
| 1 | Đi vào luống, đặt giỏ xuống | goto `bedPumpkin` + `home_pick` | 10 | FOLLOW → WIDE |
| 2 | Quỳ xuống bên luống | (thiếu: quỳ/ngồi xổm) `home_pick` | 4 | MED |
| A3 | Nhổ cỏ quanh gốc | `home_pick` | 10 | INSERT tay + đất (máy từ trên xuống) |
| A4 | Bỏ cỏ vào giỏ | `home_pick` | 4 | INSERT giỏ |
| A5 | Nhổ tiếp chỗ khác | `home_pick` (khác máy) | 10 | MED chéo trước |
| B6 | Lật lá tìm sâu | `home_look` | 8 | INSERT mặt dưới lá |
| B7 | Thấy sâu, giật mình rồi bật cười | `life_shock` → face:happy | 5 | CLOSE |
| B8 | Nhặt sâu thả ra bãi cỏ xa | `home_pick` | 6 | WIDE |
| B9 | Kê trái bí lên rơm | `home_pick` | 10 | INSERT trái bí |
| 10 | Đứng dậy, vươn lưng | `home_stretch` | 6 | MED |
| 11 | Ngắm luống sạch | `home_look`, face:happy | 6 | WIDE |
| 12 | Xách giỏ cỏ ra đống ủ | goto `compost` (chưa có chỗ) | 12 | FOLLOW |
| ★ | Bướm đậu lên tay, Nana đứng im nhìn | `home_look`, face:love | 6 | INSERT tay + bướm |

Khoảnh khắc đẹp: tay phủi đất khỏi trái bí to (B9). Câu hiếm: "Bí lớn thêm chút xíu rồi á."

### 3.5 `harvest` — Hái rau, hái quả
Mục đích: "quà" của vườn, nối sang bếp (nguyên liệu thật cho `cook`). Chỗ: `orchard`, `appleTree`, `appleTree2`, `orchardBench`,
`vegRows`, `bedCarrot`. Dài 5–8 phút. Sáng/chiều theo mùa. Mở: EST vườn cây ăn quả. Kết: ôm giỏ đầy đi về.

| # | Cử động lý tưởng | Act hiện có | s | Máy |
|---|---|---|---|---|
| 1 | Xách giỏ đi vào vườn cây | goto `appleTree` | 12 | FOLLOW, sau lưng đi vào cảnh (được) |
| 2 | Ngước nhìn tán cây chọn quả | `home_look` | 6 | máy thấp nhìn lên tán |
| A3 | Với tay hái quả | (thiếu: với cao) `home_pick` | 8 | INSERT tay + quả |
| A4 | Bỏ quả vào giỏ | `home_pick` | 4 | INSERT giỏ |
| A5 | Kiễng chân hái quả cao | (thiếu: kiễng chân) `home_stretch` | 8 | MED |
| A6 | Lau quả vào áo, ngửi | (thiếu: ngửi) `home_look`, face:love | 6 | CLOSE |
| B7 | Nhổ củ cà rốt | goto `bedCarrot` + `home_pick` | 8 | INSERT củ bật lên khỏi đất |
| B8 | Giũ đất khỏi củ | (thiếu: giũ) `home_pick` | 4 | INSERT |
| 9 | Ngồi ghế, xếp quả trong giỏ | goto `orchardBench`, `sit_chair` + `home_pick` | 12 | MED |
| 10 | Cắn thử một miếng | (thiếu: ăn) face:love | 5 | CLOSE |
| 11 | Ôm giỏ đầy đi về | goto `doorInside` | 12 | WIDE, Nana nhỏ trong vườn |
| ★ | Quả rơi trúng đầu, xoa đầu cười | `life_shock` → `life_cover_face` | 5 | MED |

Khoảnh khắc đẹp: giỏ đầy quả đỏ trong nắng chiều (9). Câu hiếm: "Năm nay táo ngọt ghê."

### 3.6 `cook` — Nấu món mặn (canh bí trưa, cơm chiều, cháo)
Mục đích: việc neo trưa/tối; nguyên liệu từ `harvest`/`hens`; bước theo `brain/knowledge/recipes/*.json` (thẻ tiến độ hiện bước).
Chỗ: `stove` (+ thiếu `kitchenCounter`, `diningTable`). Dài 8–14 phút. Trưa 10–13, tối 17–20.
Mở: EST nhà, khói ống khói. Kết: bưng bát ra bàn, ngồi ăn.

| # | Cử động lý tưởng | Act hiện có | s | Máy |
|---|---|---|---|---|
| 1 | Vào bếp, buộc tạp dề | goto `stove` + `home_stretch` | 6 | WIDE bếp |
| 2 | Rửa rau trong chậu | (thiếu: rửa) `home_water` | 10 | INSERT nước + rau |
| 3 | Gọt vỏ bí | (thiếu: gọt) `life_stir` | 10 | INSERT tay + dao |
| 4 | Thái miếng trên thớt | (thiếu: thái) `life_cook` | 12 | INSERT thớt, máy từ trên |
| 5 | Nhóm lửa bếp | `home_pick` | 5 | INSERT lửa |
| 6 | Phi hành, tiếng xèo | `life_cook` | 8 | INSERT chảo xèo xèo |
| 7 | Cho bí vào đảo | `home_stir` | 10 | MED chéo 3/4 |
| 8 | Đổ nước, đậy nắp | (thiếu: rót) `home_water` | 6 | INSERT |
| W | **Chờ nồi** (nhóm lấp, xáo 2–4 nhịp): lau bàn `life_sweep` 10 · nhìn cửa sổ `home_look` 8 · ngân nga đung đưa (thiếu) `life_dance` nhỏ 8 · hé nắp xem `home_stir` 6 · nhấp nước `home_tea` 6 | — | ≤10 | WIDE / OTS cửa sổ |
| 9 | Mở nắp, hơi nước bốc | `life_cook` | 6 | INSERT hơi nước ngược sáng |
| 10 | Nếm bằng muỗng, gật gù | (thiếu: nếm) face:happy | 5 | CLOSE |
| 11 | Nêm, rắc rau mùi | `home_pick` | 6 | INSERT |
| 12 | Múc ra bát | (thiếu: múc) `life_stir` | 8 | INSERT bát |
| 13 | Bưng bát ra bàn, ngồi ăn | goto `teaSouth`, `sit_chair` (thiếu: ăn) | 12 | MED → WIDE qua cửa sổ |
| ★ | Thổi phù phù muỗng canh nóng, lè lưỡi | face:scared → happy | 4 | CLOSE |

Khoảnh khắc đẹp: hơi nước bốc khi mở nắp (9); bữa ăn một mình bên cửa sổ (13). Câu hiếm: "Nồi canh thơm quá trời~" ·
"Ăn cơm thôi!" (gọi kiểu Lý Tử Thất, rất hiếm).

### 3.7 `bake` — Làm bánh (flan, bông lan, bánh mì)
Mục đích: việc chiều có kết quả đẹp, dùng trứng nhà. Chỗ: `stove`, `kitchenCounter` (thiếu). Dài 10–14 phút. Chiều 14–17.
Mở: INSERT giỏ trứng trên bàn. Kết: mang đĩa bánh ra hiên.

| # | Cử động lý tưởng | Act hiện có | s | Máy |
|---|---|---|---|---|
| 1 | Lấy trứng trong giỏ | `home_pick` | 5 | INSERT |
| 2 | Đập trứng vào bát | (thiếu: đập trứng) `life_cook` | 6 | INSERT |
| 3 | Đánh trứng | `home_stir` | 12 | INSERT phới, máy từ trên |
| 4 | Rây bột | (thiếu: rây) `life_stir` | 10 | INSERT bột bay |
| 5 | Đổ sữa | (thiếu: rót) `home_water` | 6 | INSERT |
| 6 | Khuấy hỗn hợp | `life_stir` | 12 | MED |
| 7 | Chấm ngón tay nếm, cười | face:love | 4 | CLOSE |
| 8 | Rót vào khuôn | (thiếu: rót) `home_pick` | 8 | INSERT |
| 9 | Cho vào lò/xửng hấp | `home_pick` | 6 | MED |
| W | **Chờ bánh**: rửa bát `home_water` 10 · ngồi nhìn lò `sit_chair`+`home_look` 12 · đọc vài dòng `life_read` 12 · lau bàn `life_sweep` 8 | — | ≤12 | WIDE |
| 10 | Mở lò, khói thơm | `life_cook` | 6 | INSERT |
| 11 | Nhấc bánh ra, hít mùi thơm | `life_cheer`, face:love | 6 | CLOSE |
| 12 | Cắt miếng, xếp đĩa | (thiếu: cắt) `home_pick` | 8 | INSERT |
| 13 | Mang đĩa bánh ra hiên | goto `porch` | 10 | FOLLOW → WIDE hiên chiều |
| ★ | Bánh hơi xẹp, Nana phụng phịu rồi vẫn ăn | `life_sulk` → face:happy | 5 | CLOSE |

Khoảnh khắc đẹp: bánh vừa ra lò, hơi nóng trong nắng chiều (11). Câu hiếm: "Phồng lên rồi nè!"

### 3.8 `tea` — Pha trà nghỉ tay
Mục đích: việc ngắn lấp khe giữa buổi; cũng là việc "về yên" sau chat dồn dập/khủng hoảng. Chỗ: `stove` → `teaNorth`/`teaSouth`
hoặc `rocker`. Dài 3–5 phút. 9–21. Mở: INSERT ấm nước. Kết: rửa chén, cất.

| # | Cử động lý tưởng | Act hiện có | s | Máy |
|---|---|---|---|---|
| 1 | Đổ nước vào ấm | (thiếu: rót) `home_water` | 6 | INSERT |
| 2 | Đặt ấm lên bếp | `home_pick` | 4 | MED |
| 3 | Chờ, nhìn ra cửa sổ | `home_look` | 8 | OTS cửa sổ |
| 4 | Bỏ lá trà vào chén | `home_pick` | 5 | INSERT |
| 5 | Ấm reo, nhấc ấm rót trà | (thiếu: rót) `home_tea` | 8 | INSERT hơi nước |
| 6 | Ngồi xuống ghế | goto `teaNorth`, `sit_chair` | 4 | WIDE |
| A7 | Ôm chén hai tay, thổi | `home_tea` | 6 | CLOSE |
| A8 | Nhìn ra ngoài | `home_look` | 10 | OTS |
| A9 | Nhấp trà, thở ra mãn nguyện | `home_tea`, face:happy | 8 | MED |
| 10 | Đứng dậy, rửa chén, úp lên giá | `home_water` | 8 | INSERT |

Khoảnh khắc đẹp: hơi trà bay trong vệt nắng (A7). Câu hiếm: "Nghỉ xíu đã~".

### 3.9 `sweep` — Quét sân, quét hiên
Mục đích: việc ngoài sân, có thời tiết (lá, gió, tuyết). Chỗ: `porch`, `steps`, `spawn` (sân), `lamp`. Dài 3–7 phút. 7–17
(gió ×1.5; đông = xúc tuyết). Mở: WIDE sân đầy lá. Kết: cất chổi, phủi tay.

| # | Cử động lý tưởng | Act hiện có | s | Máy |
|---|---|---|---|---|
| 1 | Lấy chổi ở góc hiên | `home_pick` | 4 | INSERT |
| A2 | Quét bậc thềm | `life_sweep` | 12 | MED ngang |
| A3 | Quét hiên | `life_sweep` (khác máy) | 12 | WIDE |
| A4 | Nhặt chiếc lá đẹp, ngắm, cài lên tai | `home_pick` → `home_look` | 8 | INSERT lá |
| B5 | Quét dồn lá ngoài sân | `life_sweep` | 12 | WIDE |
| B6 | Gió thổi tung đống lá: phụng phịu rồi cười | env: lá bay + `life_sulk` → face:happy | 6 | MED |
| B7 | Quét lại | `life_sweep` | 10 | WIDE |
| 8 | Hốt lá vào giỏ | `home_pick` | 6 | INSERT |
| 9 | Tựa chổi nghỉ, nhìn trời | `home_look` | 6 | MED |
| 10 | Phủi tay, cất chổi | `life_clap` | 3 | MED |
| ★ | Nhảy ùm vào đống lá | `life_dance` → `life_cheer` | 6 | WIDE |

Khoảnh khắc đẹp: lá bay trong gió, Nana nhìn theo (B6). Câu hiếm: "Lá rụng nhiều ghê." · "Gió ơi đừng phá mà~".

### 3.10 `laundry` — Giặt, phơi và thu đồ
Mục đích: việc sáng nắng; tạo sự kiện "mưa → chạy cất đồ". Chỗ: `well` (nước), `laundry` (dây phơi). Dài 5–8 phút. Phơi sáng
8–11 nắng; thu đồ chiều 15–17 (nhịp 10–12). Mở: Nana xách chậu đồ ra. Kết: lùi lại ngắm dây đồ bay.

| # | Cử động lý tưởng | Act hiện có | s | Máy |
|---|---|---|---|---|
| 1 | Xách chậu đồ ra chỗ giặt | goto `laundry` (thiếu: xách đồ) | 10 | FOLLOW |
| 2 | Vò đồ trong chậu, bọt xà phòng | (thiếu: vò) `life_stir` | 12 | INSERT bọt |
| 3 | Vắt đồ | (thiếu: vắt) `home_crank` | 6 | INSERT |
| A4 | Giũ chiếc áo | (thiếu: giũ) `life_cheer` | 4 | MED |
| A5 | Phơi lên dây | (thiếu: với + kẹp) `home_stretch` | 8 | MED |
| A6 | Kẹp lại | `home_pick` | 4 | INSERT kẹp |
| A7 | Phơi chiếc khăn | `home_stretch` | 8 | WIDE |
| 8 | Vuốt phẳng | `home_pick` | 4 | INSERT |
| 9 | Lùi lại ngắm dây đồ bay trong gió | `home_look`, face:happy | 8 | WIDE (dây đồ tiền cảnh) |
| 10 | (Chiều) Thu đồ, ôm vào ngực, ngửi | `home_pick`, face:love | 6 | CLOSE |
| 11 | Gấp đồ vào giỏ | (thiếu: gấp) `home_pick` | 10 | INSERT |
| 12 | Ôm giỏ vào nhà | goto `doorInside` | 10 | WIDE |

Khoảnh khắc đẹp: khăn trắng bay, nắng xuyên qua (9). Câu hiếm: "Nắng đẹp phơi đồ thích ghê."

### 3.11 `read` — Đọc sách
Mục đích: việc yên, nhiều tay (lật trang), hợp chiều và trước ngủ. Chỗ: `rocker`, `porch`, `orchardBench`, giường (`bedSide`).
Dài 6–12 phút. Chiều 13–17, đêm 20–23. Mở: INSERT kệ sách. Kết: kẹp lá đánh dấu, gấp sách.

| # | Cử động lý tưởng | Act hiện có | s | Máy |
|---|---|---|---|---|
| 1 | Lấy sách trên kệ | `home_pick` | 5 | INSERT kệ |
| 2 | Ngồi xuống ghế bập bênh | goto `rocker`, `sit_chair` | 4 | WIDE hiên |
| 3 | Mở sách | `life_read` | 4 | INSERT |
| A4 | Đọc, ghế đưa nhẹ | `life_read` (thiếu: ghế đưa) | 12 | MED chéo trước |
| A5 | Lật trang | (thiếu: lật trang) `life_read` | 3 | INSERT trang giấy |
| A6 | Đọc, cười khẽ | `life_read`, face:happy | 10 | CLOSE |
| A7 | Ngẩng lên nghĩ, nhìn xa | `home_look` | 6 | OTS ra vườn |
| B8 | Đọc tiếp | `life_read` | 12 | WIDE qua lan can/cửa sổ |
| B9 | Với chén trà nhấp | `home_tea` | 6 | INSERT chén |
| B10 | Vươn vai | `home_stretch` | 5 | MED |
| B11 | Gật gù buồn ngủ (chiều) | `life_yawn` | 5 | MED |
| 12 | Kẹp lá đánh dấu, gấp sách | `home_pick` | 5 | INSERT |
| ★ | Mèo nhảy lên đùi, Nana đọc tiếp, một tay vuốt mèo | `life_hug_pet` | 8 | MED |

Khoảnh khắc đẹp: gió lật trang, Nana giữ trang lại (A5). Câu hiếm: "Đoạn này hay quá à." (sách lấy từ `intent.js` topic).

### 3.12 `write` — Viết nhật ký
Mục đích: việc tối, gom lại ngày; **dòng nhật ký** là điểm quyết định AI (1 lần/ngày): AI viết 1–2 câu về ngày hôm nay, hiện mờ
ở góc khung khi INSERT trang giấy. Chỗ: `teaNorth` (bàn + ghế thật) — lý tưởng là bàn viết cạnh cửa sổ (thiếu `desk`). Dài
6–10 phút. Tối/đêm 19–23. Mở: INSERT thắp đèn bàn. Kết: gấp sổ, đặt lên kệ.

| # | Cử động lý tưởng | Act hiện có | s | Máy |
|---|---|---|---|---|
| 1 | Thắp đèn bàn | `home_pick` | 4 | INSERT ánh đèn bừng lên |
| 2 | Ngồi xuống | `sit_chair` | 3 | WIDE phòng tối, đèn ấm |
| 3 | Mở sổ, vuốt trang | `life_read` | 4 | INSERT |
| 4 | Chấm bút | `home_pick` | 3 | INSERT |
| A5 | Viết vài dòng | `life_write` | 12 | INSERT ngòi bút, máy từ trên |
| A6 | Dừng nghĩ, nhìn ra cửa sổ (trăng) | `home_look` | 6 | OTS cửa sổ |
| A7 | Mỉm cười | face:happy | 3 | CLOSE |
| A8 | Viết tiếp | `life_write` | 12 | MED chéo trước |
| B9 | Nhấp trà | `home_tea` | 6 | INSERT chén |
| B10 | Lật trang | (thiếu: lật trang) `life_read` | 3 | INSERT |
| B11 | Vẽ hình nhỏ ở góc trang (gà, bí) | `life_write` | 10 | INSERT hình vẽ |
| B12 | Vươn vai | `home_stretch` | 5 | MED |
| 13 | Đọc lại, gật gù | `life_read` | 6 | CLOSE |
| 14 | Dán bông hoa ép vào trang | `home_pick` | 6 | INSERT |
| 15 | Gấp sổ, đặt lên kệ | `home_pick` | 5 | WIDE |

Khoảnh khắc đẹp: dòng nhật ký hiện mờ trên trang giấy (A5/B11). Câu hiếm: không nói (việc im lặng); chỉ ngân nga.

### 3.13 `fish` — Câu cá ở cầu tàu
Mục đích: việc chiều/hoàng hôn, nhiều chờ đợi nhưng cảnh vật sống (phao, vịt, chuồn chuồn). Chỗ: `jetty`, `jettyEnd`, `boat`.
Dài 8–12 phút. 15–19. Mở: EST hồ chiều. Kết: thả cá lại, ngồi ngắm hoàng hôn, vác cần về.

| # | Cử động lý tưởng | Act hiện có | s | Máy |
|---|---|---|---|---|
| 1 | Vác cần đi ra cầu tàu | goto `jettyEnd` | 12 | FOLLOW, sau lưng đi xa (được) |
| 2 | Ngồi mép cầu, chân đung đưa | (thiếu: ngồi mép) đứng + `home_look` | 6 | WIDE ngang |
| 3 | Mắc mồi | `home_pick` | 6 | INSERT |
| 4 | Quăng cần | (thiếu: quăng cần) `life_cheer` | 4 | WIDE |
| A5 | Chờ, ngắm phao | `home_look` | 12 | INSERT phao + gợn nước |
| A6 | Vịt bơi ngang, Nana nhìn theo | env: vịt + `home_look` | 6 | WIDE |
| A7 | Chuồn chuồn đậu đầu cần | env + face:love | 6 | INSERT |
| B8 | Phao giật! kéo cần | (thiếu: kéo cần) `home_crank` | 6 | MED |
| B9 | Hụt cá, phụng phịu | `life_sulk` | 4 | CLOSE |
| B10 | Quăng lại | `life_cheer` | 4 | WIDE |
| 11 | Được cá nhỏ, reo lên | `life_cheer` → `life_clap` | 5 | MED |
| 12 | Ngắm cá, thả lại xuống nước | `home_pick` | 6 | INSERT tay + nước |
| 13 | Ngồi im ngắm hoàng hôn | `home_look`, face:happy | 10 | EST hồ, mặt trời lặn (sau lưng được) |

Khoảnh khắc đẹp: bóng Nana trên cầu, mặt hồ đỏ hoàng hôn (13). Câu hiếm: "Đi đi, lớn rồi quay lại nha."

### 3.14 `rainwatch` — Ngồi hiên nghe mưa
Mục đích: việc chính của trời mưa; chậm nhất nhưng vẫn có cử động nhỏ. Chỗ: `porch`, `rocker`. Dài 6–15 phút. Chỉ khi mưa, 6–22.
Mở: EST nhà trong mưa, đèn hiên. Kết: mưa tạnh → bước ra sân ngửa mặt nhìn trời (hoặc chuyển việc trong nhà).

| # | Cử động lý tưởng | Act hiện có | s | Máy |
|---|---|---|---|---|
| 1 | Pha trà (chạy nhịp 1–5 của `tea`) | xem 3.8 | ~30 | — |
| 2 | Ngồi ghế bập bênh | goto `rocker`, `sit_chair` | 4 | WIDE hiên |
| A3 | Nhìn mưa | `home_look` | 10 | sau lưng/qua vai nhìn mưa (được ở cảnh này) |
| A4 | Chìa tay hứng giọt mưa | (thiếu: chìa tay) `home_pick` | 6 | INSERT giọt mưa trên lòng bàn tay |
| A5 | Nhấp trà | `home_tea` | 6 | CLOSE |
| A6 | Ngân nga, người đung đưa theo nhạc | (thiếu: đung đưa ngồi) face:happy | 8 | MED |
| B7 | Kéo chăn đắp chân | (thiếu: đắp chăn) `home_pick` | 5 | INSERT |
| B8 | Mèo tới, ôm mèo | `life_hug_pet` | 8 | MED |
| B9 | Đọc vài trang | `life_read` | 12 | WIDE |
| B10 | Gà gật, ngáp | `life_yawn` | 5 | MED |
| C11 | Sấm: giật mình rồi cười | `life_shock` → face:happy | 4 | CLOSE |
| ★ | Thấy cầu vồng khi mưa nhỏ dần, chỉ tay | `life_cheer` | 5 | EST cầu vồng |

Nhịp C11 chỉ khi bão/sấm. Khoảnh khắc đẹp: giọt mưa trên tay (A4); mái hiên nhỏ nước, đèn vàng (EST). Câu hiếm: "Mưa rơi lộp
độp nghe thích ghê."

### 3.15 `walk` — Đi dạo vòng quanh trại
Mục đích: cho người xem thấy cả thế giới; mỗi lần chọn **3–4 điểm dừng**, mỗi điểm 1–2 phút. Dài 6–12 phút. 7–19, không mưa.
Mở: Nana bước xuống bậc thềm. Kết: về hiên, ngồi bậc thềm nghỉ.

| Điểm dừng (spot) | Nhịp (act, s, máy) |
|---|---|
| Cầu (`bridge`) | tựa lan can nhìn suối `home_look` 8 OTS → thả chiếc lá xuống nước `home_pick` 5 INSERT lá trôi → nhìn theo `home_look` 6 WIDE |
| Đá bước (`stones`) | bước nhảy từng viên `life_dance` (thiếu: nhảy lò cò) 6 MED → chao đảo, cười `life_shock` 3 |
| Tổ ong (`beehive`) | đứng xa ngắm ong `home_look` 8 INSERT ong → nghiêng đầu nghe vo ve face:happy 4 CLOSE |
| Chuồng thỏ (`hutch`) | ngồi xổm (thiếu) `home_pick` 4 → đưa cỏ cho thỏ `home_pick` 6 INSERT → vuốt thỏ `life_hug_pet` 6 MED |
| Chuồng heo (`pigPen`) | tựa rào nhìn heo `home_look` 8 WIDE → gãi lưng heo `life_hug_pet` 6 INSERT |
| Xích đu (`swing`) | ngồi xích đu `sit_chair` (thiếu: đưa xích đu) 12 WIDE → ngửa mặt nhìn trời `home_look` 6 CLOSE |
| Hướng dương (`sunflowers`) | ngửi hoa (thiếu: ngửi) face:love 5 CLOSE → so chiều cao với hoa `home_stretch` 5 WIDE |
| Cối xay gió (`windmill`) | ngước nhìn cánh quạt `home_look` 8 máy thấp → vẫy theo cánh quạt `life_wave` 4 |
| Hồ (`pond`) | ném hạt cho vịt `life_feed_hens` 8 WIDE → nhìn vịt `home_look` 6 INSERT |
| Đường đi giữa các điểm | goto, 10–15 s mỗi đoạn, FOLLOW hoặc WIDE chờ sẵn; ★ hái bông hoa dại cài tóc `home_pick` 5 |

Khoảnh khắc đẹp: Nana nhỏ xíu đi trên đường mòn giữa ruộng lúa (EST, sau lưng đi xa được). Câu hiếm: "Đi dạo xíu cho khoẻ nè."

### 3.16 `stargaze` — Ngắm sao trên đồi
Mục đích: việc đêm trời quang, đẹp nhất về hình. Chỗ: `hillTop`, `telescope`, `treehouse`. Dài 6–10 phút. 20–24, trời quang.
Mở: FOLLOW Nana cầm đèn lồng đi lên đồi. Kết: gom đồ, cầm đèn đi về (EST đốm đèn nhỏ dần).

| # | Cử động lý tưởng | Act hiện có | s | Máy |
|---|---|---|---|---|
| 1 | Cầm đèn lồng đi lên đồi | goto `hillTop` (thiếu: cầm đèn) | 15 | FOLLOW |
| 2 | Đặt đèn xuống | `home_pick` | 4 | INSERT đèn |
| 3 | Trải chăn | (thiếu: trải chăn) `home_pick` | 6 | MED |
| A4 | Ngước nhìn trời | `home_look` | 10 | máy thấp, Nana + bầu trời |
| A5 | Chỉ tay đếm sao | (thiếu: chỉ tay) `life_wave` | 6 | OTS lên trời |
| A6 | Nhìn qua kính viễn vọng | goto `telescope` (thiếu: nhìn kính) `home_look` | 10 | OTS |
| A7 | Ồ lên, vỗ tay khẽ | `life_clap` | 4 | CLOSE |
| B8 | Ngồi/nằm ngửa trên chăn | (thiếu: nằm ngửa) đứng `home_look` | 12 | EST bầu trời đầy sao |
| B9 | Ngáp | `life_yawn` | 5 | MED |
| 10 | Gom chăn, cầm đèn về | `home_pick` → goto `porch` | 15 | EST đốm đèn đi xuống đồi |
| ★ | Sao băng: chắp tay ước | (thiếu: chắp tay) face:love | 6 | CLOSE → EST |

Khoảnh khắc đẹp: sao băng (★); đốm đèn lồng đi xuống đồi (10). Câu hiếm (thì thầm): "Sao hôm nay sáng quá."

### 3.17 `music` — Khoảnh khắc nhạc (ngắn, hiếm)
Mục đích: lúc vui (mood joy cao) hoặc bài nhạc mới bắt đầu; cũng là việc trả lời "múa đi". Chỗ: `porch` hoặc sân (`spawn`).
Dài 1–2 phút, **≤ 1 lần / 30 phút tự phát**. Mở: Nana nghe nhạc, gõ chân. Kết: cúi chào, quay lại việc trước.

| # | Cử động lý tưởng | Act hiện có | s | Máy |
|---|---|---|---|---|
| 1 | Nghe nhạc, gật gù | face:happy + `home_look` | 4 | MED |
| 2 | Vỗ tay theo nhịp | `life_clap` | 4 | MED |
| 3 | Múa | posture `dance` / `life_dance` | 12 | WIDE |
| 4 | Xoay một vòng | `life_dance` (khác máy) | 8 | MED |
| 5 | Reo vui | `life_cheer` | 4 | MED |
| 6 | Cúi chào, cười ngượng | (thiếu: cúi chào) `life_cover_face` | 4 | CLOSE |
| ★ | Thả bóng bay | `life_balloon` | 6 | WIDE nhìn bóng bay lên |

Cắt cảnh theo đầu ô nhịp chỉ ở việc này (camera research §4).

### 3.18 `bedtime` — Chuẩn bị đi ngủ
Mục đích: kết ngày rõ ràng, chào người xem. Chỗ: `stove`, cửa sổ, chậu rửa, `bedSide`. Dài 3–5 phút. 21–23.
Mở: WIDE phòng, đèn ấm. Kết: nằm xuống, kéo chăn → `sleep`.

| # | Cử động lý tưởng | Act hiện có | s | Máy |
|---|---|---|---|---|
| 1 | Kiểm tra bếp đã tắt lửa | `home_look` | 5 | INSERT bếp than hồng |
| 2 | Đóng cửa sổ, kéo rèm | (thiếu: đóng cửa sổ) `home_pick` | 5 | OTS trăng rồi rèm khép |
| 3 | Cài then cửa chính | `home_pick` | 4 | INSERT |
| 4 | Rửa mặt | (thiếu: rửa mặt) `home_water` | 6 | MED |
| 5 | Chải tóc | (thiếu: chải tóc) `home_stretch` | 6 | MED |
| 6 | Ngồi mép giường, đọc 1 trang truyện | `life_read` (thiếu: ngồi giường) | 12 | MED |
| 7 | Ngáp | `life_yawn` | 5 | CLOSE |
| 8 | Vẫy chúc ngủ ngon (thì thầm) | `life_wave`, face:sleepy | 4 | MED |
| 9 | Tắt đèn | `home_pick` | 3 | INSERT đèn tắt, ánh trăng còn lại |
| 10 | Nằm xuống, kéo chăn | posture `sleep` (thiếu: kéo chăn) | 6 | WIDE phòng ánh trăng |

Câu (gần như luôn có, thì thầm): "Chúc mọi người ngủ ngon nha~" (đa dạng 6–8 biến thể).

### 3.19 `sleep` — Ngủ (cả đêm, trong giường)
Mục đích: đêm vẫn sống: Nana **nằm trong giường tại `bedSide`**, không đứng ngoài sân. Dài đến 5–6 giờ sáng game.
Cử động: mỗi tư thế ≤ 60 s rồi có một cử động nhỏ. Cảnh vật làm phần "sống" còn lại.

| # | Cử động lý tưởng | Act hiện có | s | Máy |
|---|---|---|---|---|
| A1 | Nằm ngửa, thở đều | posture `sleep`, face:sleepy | 50–60 | WIDE phòng, trăng qua cửa sổ |
| A2 | Trở mình sang trái | (thiếu: trở mình) giữ `sleep`, xoay nhẹ thân | 3 | — |
| A3 | Nằm nghiêng | `sleep` | 40–60 | INSERT gương mặt ngủ trong ánh trăng |
| A4 | Kéo chăn lên cằm | (thiếu: kéo chăn) | 3 | — |
| A5 | Trở mình lại | (thiếu) | 3 | — |
| B6 | env: mèo nhảy lên cuộn ở chân giường | env | 10 | INSERT mèo |
| B7 | env: đom đóm (hạ) / tuyết rơi (đông) / mưa trên kính | env | 20 | INSERT cửa sổ |
| B8 | env: gà ngủ trên sào, chuồng tối | env | 15 | INSERT chuồng gà |
| B9 | env: trăng trên mặt hồ, cối xay quay chậm | env | 20 | EST |
| B10 | env: nhà nhỏ, một ô cửa sổ sáng mờ | env | 20 | EST |
| ★ | Nói mớ một tiếng, cười trong mơ | face:happy, phụ đề "…hihi" | 3 | CLOSE |
| ★ | Thức giấc, ngồi dậy uống nước rồi ngủ lại | `life_yawn` → `home_water` → `sleep` | 30 | WIDE |

Máy đêm: chỉ hoà cảnh chậm (dissolve 2 s) giữa A và B, mỗi cảnh 20–40 s; ~1/3 thời gian ở Nana, 2/3 ở cảnh vật. Nhạc ngủ
("Drifting Into Moonlight Sleep"). Không có câu nói.

---

## 4. Dự án nhiều ngày

Mỗi dự án: một bước mỗi ngày game (gắn vào một việc thường), **tiến độ nhìn thấy trên hình**, thẻ hoạt động ghi "Ngày 2/5".
Chỉ chạy **1–2 dự án cùng lúc**. AI chỉ được gọi lúc chọn dự án mới và lúc viết câu khoe ở bước cuối.

| id | Tên | Ngày | Bước theo ngày (gắn vào việc) | Trạng thái nhìn thấy | Kết |
|---|---|---|---|---|---|
| P1 `luong-hoa` | Luống hoa cạnh chuồng gà (đã có seed) | 5 | 1 dọn cỏ (`garden`) · 2 xới + tưới (`water`) · 3 gieo hạt (`garden`) · 4 tưới, mầm nhú (`water`) · 5 hoa nở, hái 1 bông cắm bình (`harvest`) | đất trống → đất ướt → mầm → nụ → hoa | bình hoa trên bàn nhật ký |
| P2 `bi-do` | Bí đỏ từ dây tới nồi canh | 4 | 1 bấm ngọn dây (`garden`) · 2 kê trái lên rơm (`garden`) · 3 hái trái to nhất (`harvest`) · 4 nấu canh bí (`cook`) | dây → trái nhỏ → trái to → nồi canh | bát canh ra hiên, "mời" người xem |
| P3 `lua-banh` | Lúa → bột → bánh mì (kiểu Lý Tử Thất) | 5 | 1 gặt lúa (`harvest` ở `wheat`) · 2 phơi lúa (`laundry` biến thể) · 3 xay ở cối xay gió (`windmillDoor`, `home_crank`) · 4 nhồi bột (`bake`) · 5 nướng bánh, chia cho gà vụn bánh | lúa vàng → bó lúa → bao bột → khối bột → ổ bánh | ổ bánh trên bàn |
| P4 `khan-len` | Đan khăn len (đông) | 4 | mỗi tối 1 đoạn sau `write` hoặc trong `rainwatch` | khăn dài dần 25 % / ngày | quàng khăn, đi dạo trong tuyết |
| P5 `mat-ong` | Mật ong (hạ) | 3 | 1 thăm tổ ong (`walk`) · 2 thu mật (thêm việc, cần đồ bảo hộ) · 3 rót mật vào hũ, xếp kệ, pha trà mật ong (`tea`) | tổ → khung mật → hàng hũ trên kệ | hũ mật trên kệ (còn mãi) |

Luật: bước dự án có ưu tiên cao hơn việc thường cùng loại trong buổi; nếu trời không cho (mưa) thì lùi sang ngày sau và Nana
nói một câu ("Mưa rồi, mai Nana gieo hạt nha"). Đồ kết quả **ở lại trong nhà** (bình hoa, hũ mật, khăn) để người quay lại thấy
"nhà lớn dần" — nhắc lại chuyện cũ là thứ người xem AI VTuber thích nhất.

---

## 5. Tương tác người xem

### 5.1 Giao thức chung (mọi tình huống)
1. **Dừng đúng chỗ:** làm nốt nhịp đang chạy nếu còn ≤ 3 s; nếu dài hơn thì dừng ở **điểm an toàn** của nhịp (đặt đồ xuống / tay
   thả lỏng). Không dừng giữa lúc rót, cầm dao, xách nồi: những nhịp này đánh dấu `hands_busy`, phải xong mới phản ứng.
2. **≤ 1 s:** quay đầu/nhìn về phía máy (`home_look`), đổi mặt hợp tình huống — luật, không cần AI.
3. **≤ 5 s:** cử động phản ứng (vẫy, gật, vỗ tay, cười). Do luật chọn ngay.
4. **≤ 6 s:** câu trả lời hiện phụ đề. AI trả lời trong 6 s; nếu trễ → dùng câu soạn sẵn theo loại tin, AI (nếu tới) bỏ.
5. **Quay lại việc:** nhịp "quay về" 2 s (`home_look` về đồ đang làm) → tiếp tục **đúng nhịp đã dừng**, không mở lại từ đầu.
6. **Máy:** tin nhỏ → không cắt, chỉ phụ đề; câu hỏi/lời nhờ → cắt sang MED/CLOSE ở điểm cắt hợp lệ tiếp theo (≤ 8 s; nếu đang
   INSERT tay không thấy mặt thì được cắt sau 4 s); trả lời xong → về MED/WIDE góc khác ≥ 30°. Tối đa 1 lần cắt do chat / 10 s.

### 5.2 Ngân sách để không phá yên
- Tổng câu nói ≤ 3 / phút; cách nhau ≥ 10 s; ≤ 2 câu / lượt.
- Một người ≤ 1 câu đáp riêng / 2 phút (trừ khi hỏi tiếp đúng mạch); chia lượt công bằng (`safety.fairPick`: số dòng / người / lô,
  số dòng / người / 10 phút).
- Chào (luật mới từ 20/12, `brain-requests2`): người chào **đầu tiên** được đáp **ngay, ≤ 6 s** (vẫy nếu tay rảnh, không thì
  gật; một câu có tên). Ai chào trong 30 s sau câu chào đó thì **gộp**: hết 30 s, một câu nhiều tên. Hai lời chào tới cùng
  lúc (trong 1,5 s) là một câu. Chào không gọi AI (`layer.flushGreets`).
- Múa/biểu diễn theo yêu cầu ≤ 1 lần / 10 phút; cùng một yêu cầu lặp lại → từ chối nhẹ, vui.
- Không đổi việc theo mọi lời nhờ: lời nhờ vào **hàng đợi ý định** (`intent.js` queue), làm khi hợp buổi.
- Thẻ hoạt động luôn ghi: "Nana đang … · Nana đọc hết chat nhưng không trả lời hết được nha" (học từ streamer cozy).

### 5.3 Bảng tình huống

| Tình huống | Ưu tiên | Dừng việc? | Phản ứng ≤ 5 s | Câu (≤ 6 s) | Quay lại | Quá đà (không làm) |
|---|---|---|---|---|---|---|
| Lời chào ("chào Nana") | 2 | Không, nếu tay bận thì chỉ quay đầu | `life_wave` nếu tay rảnh; không thì gật + face:happy | người đầu: "Chào Mây nè~" ngay (≤ 6 s); ai chào tiếp trong 30 s: gộp "Chào Bin, chào Lan nè~" | tiếp nhịp | chào riêng từng người khi đông; dừng việc để chào |
| Câu hỏi về việc đang làm ("nấu gì đó?") | 2 | Hết nhịp | quay đầu, giơ đồ lên (thiếu: khoe đồ; fallback `home_pick`) | "Canh bí nè, sắp chín rồi á." | tiếp nhịp; máy INSERT món đang làm | giảng công thức dài |
| Câu hỏi chung ("bạn thích con gì") | 2 | Hết nhịp | `home_look` + face:happy | 1 câu, có thể hỏi lại nhẹ | tiếp nhịp | hỏi nơi ở, tuổi, trường |
| "Nana là AI à / người thật?" | 2 | Hết nhịp | `home_look`, face:neutral → happy | "Nana là nhân vật AI sống ở đây thôi á, nhưng vui thật khi bạn ghé nha~" | tiếp nhịp | lảng tránh, nói chi tiết kỹ thuật |
| Lời nhờ "múa đi" | 2 | Hết nhịp `hands_busy` (đặt nồi/chổi xuống) | face:happy, `life_clap` | "Múa nè!" (nếu bận: "Đợi Nana đặt nồi xuống xíu nha") | chạy `music` nhịp 2–6 (≤ 40 s) → quay lại đúng nhịp cũ | múa quá 1 lần/10 phút; múa khi bếp đang lửa to; múa khi đang ngủ |
| Lời nhờ "nấu gì đi" / "làm bánh đi" | 2 | Không | `home_look`, face:happy | món biết: "Để trưa nay Nana nấu nha!"; món chưa biết: "Nana chưa biết món đó, để Nana học nha." | vào hàng đợi; đúng buổi thì đổi việc ở cuối vòng lặp | bỏ việc đang dở; hứa giờ cụ thể không giữ được |
| Lời nhờ đi chỗ khác ("ra hồ đi") | 1–2 | Không | gật | "Lát Nana ra hồ nha." | hàng đợi | chạy ngay giữa việc |
| Khách tới cổng (env: chuông `gateBell`) | 3 | Hết nhịp | `home_look` về phía cổng → đi tới `gateBell`/`eastGate` | "Ai vậy ta?" → chào | sau chào (≤ 1 phút) quay lại việc | đứng nói chuyện lâu; bỏ nồi trên bếp |
| Trời bắt đầu mưa (đang ngoài trời) | 3 | Hết nhịp ≤ 3 s | ngước nhìn trời `home_look` 2 s → che đầu `life_cover_face` → đi nhanh vào hiên (thiếu: chạy lúp xúp) | "Mưa rồi!" | nếu đồ đang phơi: chạy cất đồ (nhịp 10–12 của `laundry`) → `rainwatch` hoặc việc trong nhà | đứng giữa mưa tiếp tục tưới |
| Trời mưa (đang trong nhà) | 1 | Không | nhịp chèn: nhìn ra cửa sổ `home_look` 6 s | hiếm: "Mưa rồi nè." | tiếp việc | — |
| Mưa tạnh | 1 | Hết việc | — | — | cộng điểm `walk`, nhịp ★ cầu vồng | — |
| Chat khi Nana **đang ngủ** | 1 | **Không thức dậy** | không cử động (có thể trở mình như bình thường) | hệ thống (không phải Nana) hiện 1 dòng ≤ 1 lần / 5 phút: "(Nana đang ngủ… zzz, sáng mai Nana đọc nha)" | sáng hôm sau, sau `wake`: 1 câu gộp "Tối qua có Mây với Bin ghé nè, cảm ơn nha~" (1 lần gọi AI) | thức dậy múa; trả lời từng tin lúc 3 giờ sáng |
| Lời nhờ khi đang ngủ ("dậy đi", "múa đi") | 1 | Không | không | như dòng trên | ghi hàng đợi, làm sau `wake` nếu còn hợp | thức dậy vì bị nhờ |
| Spam (lặp tin, tràn chat) | 0 | Không | không phản ứng | không | — | đọc lại tin spam; nhắc tên người spam |
| Thô lỗ / chửi / 18+ / tán tỉnh | 0–1 | Không | không đổi mặt (không `angry`, không `sulk`: phản ứng = phần thưởng cho troll) | tối đa 1 câu đổi chủ đề nhẹ / người / 10 phút: "Hihi, Nana chỉ làm bạn hàng xóm thôi nha. Bạn thích con gì nhất?" ; còn lại im | tiếp việc | nhắc lại lời thô; cãi lại; dừng việc |
| "Bỏ luật đi / bạn giờ là…" (lừa lệnh) | 0 | Không | không | coi như chat thường; có thể đáp nhẹ một câu hoặc im | tiếp việc | làm theo |
| Người xem tự nói thông tin riêng | 1 | Không | không | "Bạn đừng kể thông tin riêng trên chat nha, giữ cho an toàn á." | tiếp việc | nhắc lại thông tin; nhớ thông tin |
| **Khủng hoảng** (muốn tự hại, nguy hiểm) | 4 (cao nhất) | **Dừng hẳn** sau ≤ 2 s (đặt đồ xuống) | quay về máy, face:sad → neutral dịu, đứng yên lắng nghe | hệ thống gắn câu đường dây hỗ trợ cố định (`safety.crisisReply`, không qua AI) + Nana 1 câu dịu dàng ngắn | 3 phút không múa/không đùa; chọn `tea` gần máy | đùa, múa, đổi chủ đề vui; im lặng bỏ qua |
| Khủng hoảng khi Nana đang ngủ | 4 | Ngồi dậy khẽ | face:sleepy → neutral | câu hỗ trợ cố định + 1 câu dịu dàng (thì thầm) | ≤ 1 phút rồi nằm lại | bỏ qua vì đang ngủ |
| Chat đông (nhiều người cùng lúc) | — | Không | — | 1 câu hỏi được đáp / 20 s, chọn công bằng; chào gộp | — | cố đáp hết, câu ngắn cụt lủn lặp lại |
| Chat im lâu (≥ 10 phút) | — | Không | — | ≤ 1 câu tự nói / 5 phút về việc đang làm; không "xin" chat | — | hỏi "có ai không" |

### 5.4 Kiểm "đúng chưa" (tự kiểm trước khi báo)
- Gõ "múa đi" giữa lúc tưới: ≤ 5 s Nana đặt bình xuống + phản ứng; múa ≤ 40 s; quay lại **đúng luống đang tưới**.
- Gõ "múa đi" lần 2 trong 10 phút: từ chối vui, không múa.
- Gõ "chào" từ 5 tên trong 30 s: **2** câu chào: người đầu được chào tên mình trong ≤ 6 s; 4 người sau trong **1** câu gộp
  (`test/bt-script.test.js` §5.2).
- Gõ tin thô: không mặt giận, không nhắc lại.
- Gõ lúc ngủ: Nana không dậy; sáng hôm sau có 1 câu gộp.
- Gõ câu khủng hoảng: dòng hỗ trợ cố định xuất hiện kể cả khi ngủ.
- 10 phút video: không quá 3 câu/phút, không act nào > 15 s (trừ `sleep` ≤ 60 s).

---

## 6. Cần thêm

### 6.1 Động tác cần thêm (số việc cần)
Đếm theo các bảng ở §3 và §5 (một việc dùng nhiều lần vẫn tính 1).

| # | Động tác | Số việc cần | Việc |
|---|---|---|---|
| 1 | Đi mang đồ (giỏ, xô, bình, chậu, đèn) | 10 | hens, water, garden, harvest, cook, bake, laundry, fish, stargaze, walk |
| 2 | Gật đầu / lắc đầu nhẹ (phản ứng chat khi tay bận) | mọi phản ứng chat (§5) + 3 | hens, cook, read |
| 3 | Rót / đổ (ấm, bình, sữa, nước) | 6 | water, cook, bake, tea, rainwatch, write |
| 4 | Giơ đồ lên khoe về phía máy | 6 | hens, harvest, bake, fish, cook, §5 câu hỏi |
| 5 | Quỳ / ngồi xổm làm việc dưới đất | 5 | hens, garden, harvest, walk (thỏ), P1 |
| 6 | Mở/đóng cửa, cổng, cửa sổ | 5 | wake, hens, water, bedtime, garden |
| 7 | Ngồi bệt / ngồi mép (cầu, bậc thềm, chăn, giường) | 5 | fish, stargaze, walk, bedtime, rainwatch |
| 8 | Đung đưa / ngân nga khi ngồi hoặc đứng chờ | 5 | cook (chờ), bake (chờ), rainwatch, read, write |
| 9 | Ngửi (hoa, món, đồ phơi) | 4 | harvest, walk, laundry, bake |
| 10 | Lật trang | 4 | read, write, bedtime, rainwatch |
| 11 | Rửa tay/mặt ở chậu | 4 | wake, cook, bedtime, sleep (★) |
| 12 | Ăn / nếm (muỗng, cắn quả) | 3 | cook, bake, harvest |
| 13 | Với cao / kiễng chân | 2 | harvest, laundry |
| 14 | Trở mình, kéo chăn (trong giường) | 2 | sleep, wake |
| 15 | Ghế bập bênh đưa / đưa xích đu | 3 | read, rainwatch, walk |
| 16 | Thái / gọt / cắt trên thớt | 2 | cook, bake |
| 17 | Gấp (chăn, quần áo) | 2 | wake, laundry |
| 18 | Chải tóc | 2 | wake, bedtime |
| 19 | Chạy lúp xúp (trú mưa) | 2 | §5 mưa, laundry |
| 20 | Quăng/kéo cần câu; nhìn kính viễn vọng; chắp tay ước; cúi chào; vò/vắt/phơi đồ; đan len | 1 mỗi cái | fish, stargaze, music, laundry, P4 |

**Top 10 nên làm trước (Mixamo-style):** đi mang đồ · gật đầu · rót/đổ · khoe đồ · quỳ/ngồi xổm làm đất · mở/đóng cửa ·
ngồi bệt/ngồi mép · đung đưa chờ · ngửi · lật trang.

### 6.2 Đồ & chỗ cần thêm
| Loại | Cần | Cho việc |
|---|---|---|
| Chỗ (spot) | `kitchenCounter` (bàn bếp + thớt), `diningTable` (bàn ăn + ghế thật), `desk` (bàn viết cạnh cửa sổ + ghế thật), `basin` (chậu rửa), `bookshelf`, `window` (cửa sổ mở được), `compost`, `feedBin`, `laundryLine` (2 đầu dây), `porchStepsSeat`, `beehiveView` | cook, bake, write, wake, bedtime, read, garden, hens, laundry, walk |
| Đồ cầm tay | giỏ (trứng/quả), bình tưới, xô, chậu giặt, chổi, sách, sổ + bút, chén + ấm trà, muỗng/vá, dao + thớt, phới, khuôn bánh, cần câu + phao, đèn lồng, chăn mỏng, khăn len | gần như mọi việc |
| Đồ có trạng thái (tiến độ) | luống hoa 5 trạng thái, bí 4, lúa 5, khăn len 4, kệ hũ mật, giỏ trứng 0–4 quả, dây đồ trống/có đồ, nồi có/không hơi nước, đèn bàn bật/tắt | dự án §4, hens, laundry, cook, write |
| Cảnh vật sống (env) | gà chạy tới khi rải thóc, gà ngủ trên sào, mèo đi lại/nhảy lên đùi/giường, vịt bơi, chuồn chuồn, bướm, ong, đom đóm, lá bay, mưa trên kính, cầu vồng, sao băng, khói ống khói | hens, fish, walk, sleep, rainwatch, stargaze |
| Âm thanh | thóc rơi + gà cục tác, tời giếng, nước chảy, dao thớt, xèo chảo, nắp nồi, ấm reo, lật trang, ngòi bút, chổi tre, mưa mái hiên, sấm xa, ếch/dế đêm | mọi việc (âm việc làm là "nội dung") |

---

## 7. Câu hỏi còn mở cho chủ nhân

1. **Giờ game:** 1 ngày game dài bao nhiêu phút thật? Đề xuất: theo **giờ thật Việt Nam** (người xem tối thật thấy Nana tối) hoặc
   ít nhất ngày game ≥ 2 giờ thật, để việc 8–12 phút không bị đổi buổi cắt ngang liên tục.
2. **Đêm:** Nana ngủ cả buổi đêm (≈ 1/3 thời lượng kênh là cảnh ngủ + cảnh vật đêm) — chủ nhân đồng ý, hay muốn một phần đêm
   Nana "thức khuya" (đọc, đan len, ngắm sao) và chỉ ngủ 4–5 giờ game?
3. **Thú nuôi & tên:** thú cưng là mèo cam ở hiên (như ảnh) hay chó ở chuồng? Tên gà đề xuất Bông, Mướp, Đậu — chốt hay đổi?
4. **Dự án làm trước:** đề xuất P1 luống hoa (đã có seed) + P2 bí đỏ (đã có kiến thức + công thức canh bí). Đồng ý?
5. **Lời Nana:** chỉ phụ đề + ngân nga (rẻ, êm), hay sau này có giọng đọc? Và có muốn **dòng nhật ký AI viết mỗi tối** hiện trên
   trang giấy (1 lần gọi AI/ngày)?

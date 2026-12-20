# FIX-ROUTES — nộp: "goto sink failed (no route)" trên live

Nhánh `agent/fix-routes` (từ `dev` b2402c4). Sửa `stage/src/act-map.js` (1 hàm), `app/src/body-v2.js` (2 dòng), thêm test ở
`app/test/body-v2.test.js`.

## Nguyên nhân (không phải lưới đi)
- **Lưới đi không hở.** Đo bằng lưới mà `nana.walkTo` đi theo (`stage.nav`, dựng từ `stage/data/home.json`).
  - Từ mọi spot brain dùng (tên sân cũ + mọi `Goto`/`Near` trong cây, 65 spot) tới mọi spot khác đều có đường, và đường dừng đúng spot.
  - Mọi spot đứng đều cách ô đi được ≤ 0,3 m. `sink` cách 0,10 m.
  - Đi thật trên stage từ bếp lò, quầy, cửa, hiên, bàn ăn, giường tới `sink`: đều tới, 6–15 s.
- **Lỗi thật là tranh chấp giữa hai việc.**
  - Brain gửi một act có "đường vào" (ra khỏi giường, quay ra cửa sổ kéo rèm, ngồi xuống…), rồi gửi ngay `goto`.
  - Body bắt đầu đi, nhưng chuỗi bước còn lại của act trước vẫn chạy. Bước kế tiếp gọi `nana.play(...)` hoặc `nana.walkTo(...)`, làm dừng bước đi.
  - Lúc đó body nhận "đi không thành", báo `no route`.
- Cây `wake` làm đúng chuỗi đó: ngủ → `home_curtains_open` (đang ra khỏi giường) → `Goto sink` (rửa mặt). Nên trên live
  thấy ở `sink` vào buổi sáng. Cây `bedtime` và `tea` cũng có `Goto sink` ngay sau một act.

## Sửa
- `stage/src/act-map.js`: `actor.cancel()` bỏ phần còn lại của đường vào act hiện tại (`run = null`). Mọi bước trong
  chuỗi vốn đã kiểm `run?.clip === clip` trước khi chạy, nên khi bị huỷ thì chúng tự dừng.
- `app/src/body-v2.js` `walkTo`: trước khi đi, gọi `nana.actor.cancel()` và `nana.bedTok += 1` (chuỗi lên/xuống giường của
  stage-night cũng tự dừng). Sau đó vẫn đứng dậy như cũ (`stand_up`, hoặc ra khỏi giường theo lối của giường) rồi mới đi.

## Test (`app/test/body-v2.test.js`, +2; app 29/29)
- `fix-routes: a way on the walk grid…`: kiểm mọi cặp trong 65 spot brain dùng có đường trên lưới, đường dừng đúng
  spot, và spot đứng nằm cạnh ô đi được.
- `fix-routes: a goto right after any act…`: kiểm mọi act và tư thế brain có thể gửi (cấu hình brain + resident, 52 act),
  từ 2 trạng thái: đứng ở bàn trà, và vừa ngủ trên giường. Gửi act, chờ 0,4 s hoặc 1,5 s, rồi `goto` (porch / sink).
  Tổng 208 lần: **trước khi sửa 57 lần "no route", sau khi sửa 0**. Test này đỏ trên code cũ.

Chạy lại: stage 121/121, app 29/29, director 33/33, brain 90/90, build app qua.

## Chưa làm / còn biết
- **Chưa xem trên GPU / live.** Sau khi gộp, nên xem một buổi sáng (cây `wake`): đi từ giường ra chậu không còn
  `no route` trong `logs/brain.log`.
- Khi brain gửi `goto` lúc Nana đang ra khỏi giường giữa chừng (ngồi mép giường), giờ Nana đứng dậy ngay bằng `stand_up`
  từ mép giường rồi đi. Chuỗi ra giường bị cắt ngắn nên có thể thấy hơi gấp. Mũ được đội lại khi bắt đầu đi (`leaveBedNow`).
- Act đang dở bị bỏ, nên Nana không làm nốt act trước. Brain đã coi act đó xong khi gửi `goto`, nên không đổi gì phía brain.

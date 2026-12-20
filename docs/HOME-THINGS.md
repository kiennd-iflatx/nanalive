# Đồ dùng trong nhà và sân (body v2 `describe().things`)

Bản tin `state` đầu tiên của body gửi cho brain: mỗi món là `{ id, kind, spot, acts }`. Sinh bằng `body-v2.js describe()`; `acts` là việc nên làm ở đó (cơ thể tự đi tới chỗ trước; xe/đu/bập bênh/vòng ngựa do cơ thể lái). Món có `ride` (đu, bập bênh, vòng ngựa) chạy bằng rig của game (`toys.js`, `swing.js`).

| id | kind | spot | acts |
|---|---|---|---|
| stove | cookstove | stove | life_cook, life_stir, life_stoke, life_blow_fire |
| counter | counter | counter | life_chop, life_peel, life_serve, life_taste |
| cuttingBoard | cuttingBoard | kitchenCounter | life_chop |
| basin | basin | sink | life_rinse, life_wash_dishes, life_water_dipper |
| diningTable | table | diningTable | sit_chair, home_tea, life_read, life_write |
| workbench | workbench | workbench | life_knead |
| sewingTable | sewingTable | sewing | life_knit |
| armchair | armchair | teaSouth | sit_chair, life_read, life_knit |
| bookshelf | bookshelf | bookshelf | life_read |
| windowSeat | windowSeat | window | sit_window, life_read |
| desk | desk | desk | life_write, life_read |
| bed | bed | bedSide | sleep |
| rocker | rocker | rocker | life_rock_chair, sit_chair |
| snowman | snowman | snowman | life_roll_snow |
| wheatField | wheatPatch | wheat | life_reap, life_bundle_wheat |
| yard_swing | swing | swing | life_swing |
| yard_seesaw | seesaw | seesaw | life_seesaw |
| yard_carousel | carousel | carousel | life_carousel |
| yard_treehouse | treehouse | treehouse | life_treehouse |
| yard_telescope | telescope | telescope | life_telescope |
| yard_well | well | well | home_crank |
| yard_coop | coop | coop | life_feed_hens |
| yard_beehive | beehive | beehive | life_pour_honey |
| yard_laundryLine | laundry | laundryLine | life_hang_laundry |
| yard_windmill | windmill | windmill | home_look |
| yard_bridge | bridge | bridge | home_look |
| yard_shed | shed | shed | home_look |
| yard_scarecrow | scarecrow | scarecrow | home_look |
| yard_bench | bench | bench | sit_chair |
| yard_jetty | jetty | jetty | fishing |
| yard_hutch | hutch | hutch | life_hug_pet |
| yard_pond | pond | pond | home_look |
| yard_pigPen | pigpen | pigPen | life_hug_pet, home_look |
| yard_meadow | cowfield | meadow | home_look |
| yard_orchard | sheepfold | orchard | home_look |

## Sân thiếu / chưa có

- Cầu trượt, nhà chơi khác: sân Sở Thú không có (chỉ đu, bập bênh, vòng ngựa, nhà cây + kính thiên văn trên sàn y=3 m).
- `life_telescope` = tư thế đứng `look_scope` (tay ôm ống) tại spot `telescope`; `life_treehouse` = `look_around` tại spot `treehouse` (cả hai đứng trên sàn nhà cây).
- Ghế dài ở vườn cây (`orchardBench`) chưa có điểm ngồi; ghế ngồi được ở sân là bậc thềm (`bench` = `porchStepsSeat`).
- Bập bênh: đầu kia để trống (cơ thể đánh dấu có người để thanh gỗ vẫn nhấp nhô); xích đu/vòng ngựa như game.

## Não biết gì về từng chỗ (`brain/src/bt/places.js`, PLACES) — khi nhà đổi, sửa cả hai nơi trong CÙNG một commit

Mỗi chỗ có: nó là gì (`what`), giờ hợp (`hours`), giờ hợp nhất (`best`), ngoài trời (`outdoor`; `rain`/`snow`/`night`: vẫn dùng được khi mưa/tuyết/tối), mùa, tâm trạng (`mood`: play / chill / work / rest / watch), lý do ngắn (`why`). Giờ là giờ game. Luật (code, không gọi AI): `pickThing` chỉ chọn chỗ hợp lúc này, hợp nhất trước, rồi chỗ lâu chưa dùng; `checkPlan` từ chối đồ chơi ngoài sân lúc tối / mưa / tuyết; danh sách kỹ năng cho model có `when` (chỗ này là gì, khi nào hợp) và `not` (vì sao chưa hợp lúc này); người xem xin "đi xích đu đi" vào ban đêm: Nana nói vì sao chưa chơi được.

- Khu vui chơi (xích đu, bập bênh, vòng ngựa, nhà cây): chơi 9:30-18 (hợp nhất 14-17), trời khô; KHÔNG chơi ban đêm, mưa, tuyết. Công việc `play` 10-18.
- Chill: ghế bập bênh trên hiên 6-22 (có mái, mưa vẫn ngồi; hợp nhất 16-20:30), bậc thềm / ghế dài 6-21, ghế cửa sổ cả ngày (mưa tuyết càng hợp), ghế bành 17-22, ao 8-19:30 và cầu tàu câu cá 14-19:30 (chiều khô), cầu gỗ ban ngày, kính thiên văn: ban đêm trời quang (19:30-23:30) ngắm sao, ban ngày ngắm xa. Công việc `chill-noon` 12:30-15 và `chill-evening` 18-21:30 (cây `trees/chill.json`).
- Việc nặng: giếng (kéo nước sáng 6-10 và chiều 15-18, mưa thì khỏi), chuồng gà (cho ăn sáng 5-10, nhặt trứng 14-18), bếp (nấu 10-13 và 17-20), dây phơi (phơi sáng, thu chiều), ruộng lúa mì 7-17.
- Chỉ ngắm: tổ ong 8-17 (đứng xa), cối xay gió, bù nhìn, nhà kho, hướng dương ban ngày; cột đèn sáng từ chiều tối. Người tuyết: mùa đông / lúc tuyết, ban ngày.

## Các bé thú (game Sở Thú, đủ như trong game; KHÔNG có linh thú)

Sân nuôi thú của game (`homestead.animals`) vẽ và chạy bằng code game (`app/src/zoo-animals.js`: AnimalAI đi, gặm, nghỉ, ngủ theo giờ và thời tiết; bong bóng 💤 khi ngủ). Chúng ngủ từ khoảng 20:30 đến 5:30 (sleepChance của game) và thức giấc nếu Nana đến gần dưới 3,5 m lúc đang ngủ. Não biết (`places.js`, ANIMALS):
- Gà: 5 con của chuồng gà (gà của stage, kiểu game) + 3 con ở vườn táo. Cho ăn: `life_feed_hens` ở `coop`; vuốt: `life_hug_pet`; trứng: việc nhặt trứng chiều (home_pick ở `coopNest`).
- Thỏ: 1 trong sân gà, 2 ở `hutch`, 2 ở vườn táo. Vuốt: `life_hug_pet` ở `hutch`; đưa cỏ: `home_pick`.
- Capybara: 2 con cạnh `hutch`, hiền, chỉ ngắm (`home_look`).
- Heo: 2 con ở `pigPen`, gãi lưng `life_hug_pet`, ngắm.
- Bò: 1 con ở `meadow`, chỉ NGẮM. Game có việc vắt sữa (`milk_cow` ở đồng cỏ) nhưng bản live chưa có trạng thái sữa nên đánh dấu "ngắm", não không nói là đã vắt sữa.
- Cừu: 2 con ở vườn táo `orchard`, chỉ ngắm.
- Vịt: 2 con ở `pond`; ném hạt `life_feed_hens`, ngắm.
- Công việc `animals-morning` (7-10) và `animals-evening` (16:30-19), không mưa, cây `trees/animals.json`: ghé 2-3 chuồng, chỗ hợp giờ và lâu chưa ghé trước.

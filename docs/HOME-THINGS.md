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

## Sân thiếu / chưa có

- Cầu trượt, nhà chơi khác: sân Sở Thú không có (chỉ đu, bập bênh, vòng ngựa, nhà cây + kính thiên văn trên sàn y=3 m).
- `life_telescope` = tư thế đứng `look_scope` (tay ôm ống) tại spot `telescope`; `life_treehouse` = `look_around` tại spot `treehouse` (cả hai đứng trên sàn nhà cây).
- Ghế dài ở vườn cây (`orchardBench`) chưa có điểm ngồi; ghế ngồi được ở sân là bậc thềm (`bench` = `porchStepsSeat`).
- Bập bênh: đầu kia để trống (cơ thể đánh dấu có người để thanh gỗ vẫn nhấp nhô); xích đu/vòng ngựa như game.

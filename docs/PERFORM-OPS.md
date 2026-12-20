# Donation ops: what the live page can do (for the brain / Duet)

The page side is done (`app/src/perform-v2.js`, `app/src/donate-fx.js`, `stage/src/nana/dances.js`, `stage/src/nana/wardrobe.js`).
The brain sends these as page commands (`{t:"cmd", id, op, ...}`); the page answers `done` ok / err as for every op.
**Machine-readable list: `stage/data/perform.json`** (written from the code by `node app/scripts/perform-list.mjs`; `app/test/perform-v2.test.js` fails if it drifts). This page is a copy for reading.

## Ops
- `{op:"fx", kind, sec?}`: sec 2–30 (default per kind below). Asked again while it runs: it lasts longer. Fireworks also take the camera (a low shot with her and the sky; brighter and more rockets at night).
- `{op:"dance", dance? (the dance id; `id` is the command id on the wire), sec?}`: no id or `"random"`: one not danced last time (never `pets` by chance). sec 4–45 (default: one round = the sec below; longer loops it). She stops what she does (it is her act for sec, then her life goes on); the camera takes her whole body.
- `{op:"wear", item, slot?}`: puts an item on (its slot's old item off); an outfit brings its hat / scarf ("with"). `item:null` or `"default"`: everything off (her own cap and clothes); `{item:null, slot:"hat"}`: only that slot off. A puff and glints hide the change; a hat pops in. Stays on until changed; a page reload starts in her own clothes (the brain sends it again if it wants).

## fx kinds
| kind | default sec |
|---|---|
| `hearts` | 6 |
| `confetti` | 5 |
| `sparkles` | 6 |
| `fireworks` | 12 |

## Dances
| id | name | sec (one round) | camera |
|---|---|---|---|
| `step_clap` | Bước nhún vỗ tay / Step and clap | 12 | full |
| `arms_wave` | Vẫy tay trên cao / Hands in the air | 10.2 | full |
| `chicken` | Điệu gà con / Chicken dance | 10.35 | full |
| `twist` | Điệu twist / The twist | 11.2 | full |
| `disco` | Disco chỉ tay / Disco point | 10.5 | full |
| `bunny` | Thỏ con nhảy / Bunny hop | 11.7 | wide |
| `swim` | Bơi trên cạn / Swimming on land | 11 | full |
| `twirl` | Xoay múa ba lê / Ballet twirl | 11 | full |
| `heart` | Tay trái tim / Heart hands | 10.8 | full |
| `pets` | Nhảy cùng chó mèo / Dance with the pets | 11.5 | wide, the dog and the cat come and hop |

## Wardrobe
| id | slot | name | with |
|---|---|---|---|
| `straw_hat` | hat | Mũ rơm / Straw hat |  |
| `wool_hat` | hat | Mũ len / Wool hat |  |
| `santa_hat` | hat | Mũ Noel / Santa hat |  |
| `rain_hat` | hat | Mũ đi mưa / Rain hat |  |
| `flower_crown` | hat | Vòng hoa / Flower crown |  |
| `party_hat` | hat | Mũ tiệc / Party hat |  |
| `crown` | hat | Vương miện / Crown |  |
| `chef_hat` | hat | Mũ đầu bếp / Chef's hat |  |
| `cat_ears` | hat | Băng đô tai mèo / Cat ears |  |
| `bunny_ears` | hat | Băng đô tai thỏ / Bunny ears |  |
| `scarf_red` | neck | Khăn len đỏ / Red scarf |  |
| `scarf_green` | neck | Khăn len xanh / Green scarf |  |
| `raincoat` | outfit | Áo mưa vàng / Yellow raincoat | rain_hat |
| `holiday_red` | outfit | Đồ Noel đỏ / Red holiday outfit | santa_hat |
| `winter_sweater` | outfit | Áo len mùa đông / Winter sweater | wool_hat, scarf_green |
| `sailor` | outfit | Đồ thủy thủ / Sailor outfit |  |
| `party_dress` | outfit | Đồ tiệc hồng / Pink party outfit | party_hat |

Lab: the v2 page with `&try=dance:twist,fx:fireworks,wear:raincoat` (4 s apart). Pictures: `docs/review/perform/`.

# What viewers can type to Nana (taken from the code and the data, 21/12/2026)

"Visitors" = `visitors.enabled` in brain/config.json (OFF on the live today, ON in config.dev.json). The touch commands and
`!leave` / `!help` only do something when visitors are on: with them off the line is plain chat (she may answer it, nothing
else happens). Everything else works now.

## `!` commands (typed exactly, whole line starts with the word)
| Command | What happens | Needs visitors |
|---|---|---|
| `!flag vn`, `!flag japan`, `!flag nhật bản`, `!flag 🇧🇷` | Sets the viewer's own country flag (shown on their name tag; she welcomes it once, in the viewer's language). ISO code, English or Vietnamese name (with or without accents), the flag emoji; one small typo is forgiven. An ambiguous word (korea, congo, guinea, "my") makes her ask which one. | the tag only; the command, the memory and her answer work without |
| `!flag off` (none, clear, remove) | Removes the flag | same |
| `!flag` alone / an unknown country | One short how-to line (at most once per viewer in 10 min). Never a wrong flag. | no |
| `!hug` | A hug emote with Nana and a warm line | yes |
| `!highfive` (`!hi5`) | A high five | yes |
| `!wave` | A wave back | yes |
| `!holdhands` | Nana leads them round the yard by the hand (20 s; one at a time, the others wait their turn, 5 min at most) | yes |
| `!piggyback` | A piggyback ride (10 s; same queue) | yes |
| `!dance` | Nana dances with them (at most one dance per few minutes; else only they dance) and then the whole yard dances | yes |
| `!help` | They come to help with what she is doing (hold the basket, water, fish beside her) | yes |
| `!leave` (`!bye`, `!out`) | They wave and walk out of the gate at once | yes |

The same touches work in plain words (Vietnamese and English, only short lines, visitors on): "hug me", "ôm Nana", "high five", "dap tay",
"hold my hand", "nắm tay", "carry me", "cõng mình", "dance with me", "nhảy với mình", "let me help", "giúp Nana".
With the intent router on (`brain.intent`), the `!` words stay code and the plain words are understood by the model.

## Votes
- During a poll (every ~40 min, or when asked): type the letter or the words of the option: `A`, `b!!`, `C`, `D`, "canh chua".
  One vote each; the bar fills on the video.

## Natural-language asks (Vietnamese or English, no `!`; most work with visitors off)
| Ask | Examples | What happens |
|---|---|---|
| Change clothes | "đổi nón đi", "đồ khác đi", "wear the straw hat", "put on a scarf", "take off the hat" | She changes on camera (22 items: hats, scarves, coat, outfits). Not while asleep; one slot at a time. |
| Dance | "múa đi", "nhảy disco", "dance" | A dance (ids: step & clap, hands in the air, chicken, twist, disco, bunny, swim, twirl, heart, dance with the pets). At most one every ~10 min. |
| Sing | "sing me a song about …", "hát tặng mình bài về …", "sing for my friend's birthday", "sing in Korean", "what songs do you know?" | She writes a song for you, then sings it like a real singer (song show on; one song per person in 2 hours). No song like that yet: she says so, names her closest one and asks; answer "yes" / "có" / "はい" within 90 s to hear it, "no" is fine too. Off, or no songs: she hums a little song. |
| Light up her song | ❤️ 👏 🔥 while she sings | Your visitor lifts a light stick; many hearts light up the whole stage. |
| Small shows | "vẫy tay", "vỗ tay", "cổ vũ", "thả bóng bay", "wave", "clap" | A short act. |
| Pets | "vuốt mèo", "pet the cat", "chơi với cún", "ôm cừu" | She cuddles or plays with the cat, dog or sheep. |
| Dog ride | "cưỡi chó đi", "ride the dog" | She rides the big dog round the yard (not in rain). |
| Farm | "vắt sữa bò", "milk the cow", "cho cừu ăn", "feed the sheep" | The farm job (not at night: animals sleep). |
| Jobs | "câu cá đi", "nấu gì đi", "tưới vườn", "fish", "bake a cake", "water the garden" | The job comes next (many jobs; some only in rain or at certain hours). |
| Recipes, garden, crafts | "công thức bánh flan", "how do I grow tomatoes" | A card on the left of the video; unknown ones she looks up. |
| Story | "kể chuyện đi", "tell me a story" | A funny story. |
| Study with her | "học cùng Nana", "study with me", "pomodoro" | A study session (focus and break) with a timer. |
| Poll | "bình chọn", "poll", "cho tui vote" | A 1-minute chat poll. |
| Name the animals | "đặt tên bé mèo là Mơ" | Viewers' names are collected, the winner is the animal's name. |
| Hen fortune | "đáp án A B C hay D?" | The hen picks a letter (picks `exam`). |
| Other small picks | "hôm nay may mắn không?" (lucky cat), "ăn gì bây giờ?" (food card), "có nên … không?" (yes / no) | One answer acted out on camera. |
| Her moments | "hôm nay sinh nhật mình", "mình đậu rồi", "buồn quá" | A warm reaction. |
| Where she is | "ra vườn đi", "vào nhà", "go to the pond" | She goes there. |
| Things of the home | "ngồi xích đu", "use the well" | She goes to the thing. |
| `@name` hugs etc. with others | "ôm Mai" (a visitor's name) | Visitors on: the touch goes to that visitor. |

Safety, spam and rude lines are handled before all of this (a blocked word never reaches a command). The channel's own names never come in.

## Paste-ready text for the channel description (English; 694 characters with the visitors lines, 527 without; the limit is 900)
(Visitors are on in the live since 21/12: every line works.)

```
Welcome to Nana's cozy farm, a live that never closes! 🌾
Just chat and Nana answers. You can ask her things:
• change her clothes: "wear the straw hat"
• "dance" or "sing a song"
• "tell me a story" or "study with me"
• "ride the dog", "milk the cow", "pet the cat"
• what to cook, fish, garden, or "poll" for a chat vote
• when a poll runs, type A, B, C or D
Show your country: type !flag vn, !flag japan, !flag brazil or a flag emoji. !flag off removes it.
When you chat you walk into her yard as a little person with your name:
!hug  !highfive  !wave  !holdhands  !piggyback  !dance  !help (lend a hand)  !leave (walk out)
Nana sleeps at night and loves a good morning. Be kind, have fun! 💛
```

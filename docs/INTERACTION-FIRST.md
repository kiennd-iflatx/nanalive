# Interaction first (approved by the owner, 20/12/2026)

> "Người ngoài vào xem là xem nana. mà nana ngủ suốt ko tương tác thì kì. còn nghe nhạc ko thì họ ko vào kênh này đâu.
> Nên có lẽ phần tương tác nên là ưu tiên chính."

People come to see Nana and talk to her. Music is only the background. When there is a trade-off, choose what makes Nana
visible, awake and responding.

## 1. Clock: real Vietnam time
- The sky, the light, the info strip and the brain's day follow real time in Asia/Ho_Chi_Minh (UTC+7). One live day is
  24 real hours. Today one game day lasts 90 minutes (app/game-copy/shared/world-clock.ts phases, and the same numbers in
  brain/src/bt/clock.js `PHASES`).
- The clock is stated in ONE place, as data. The page and the brain both read it. A flag lets us go back to the game clock.
- Weather spells stay as they are (20–40 min, about 40% winter rain).

## 2. Sleep: short
- One sleep a day, 0:00–0:30. Nana is awake the rest of the night.
- Night jobs (new, 6–8 of them, each with small motions of at most 10–15 s, lantern in hand where it fits): the lantern
  round of the pens and the coop (are the animals OK?), sitting on the swing looking at the stars, the telescope, a late
  snack in the kitchen, reading by the stove, the diary, quiet night fishing, tidying the porch.
- The camera's night rules stay. The picture must be beautiful in the dark: lamps, string lights, stars, moon, snow.

## 3. Woken by chat
- A viewer writes while she sleeps. The cat answers first, in the viewer's language, with one line ("Nana đang ngủ, để
  mèo gọi…"). After about 20–30 s she rubs her eyes, sits up and answers sleepily, then stays awake and plays.
  With no chat, she sleeps until the end of her sleep.

## 4. Chat beats every job
- Studying, cooking or fishing: a viewer line is answered at once. She answers while working, or stops and turns to the
  camera. No answer waits for a job to finish.

## 5. No chat: she starts things
- Funny stories (brain/bt-stories-fun.json), light questions to the audience, polls, talking about what she does.

## 6. Polls at the centre
- The winning choice is done AT ONCE and the camera shows it ("Nấu gì tối nay?", flan wins, she goes to make flan).
- More kinds of poll: which story (folk / sky / sea), where to go (swing / fishing / telescope), what to wear or which
  hat, which animal to feed first, tonight stars or a book.
- The pace follows the chat. With busy chat, a poll every 15–20 min. With a quiet room, they are rare and she lives her day.
  Each poll lasts 2–3 min, so people see the result quickly.
- She names the voters: "Bin với Mai chọn bánh flan, vậy làm bánh flan nha!"

## Sound (decided the same day)
- No synthetic wind bed. Wind is heard only in real windy weather.
- Crickets stay on at night in every season, also while she sleeps.
- While she sleeps: sleep music only, no silence breaks.

## Done when
- A 24 h brain sim on the real clock: asleep only 0:00–0:30, no motion held over 15 s, every night job used, no job
  repeated more than its share.
- Chat at 0:10: the cat answers within 5 s, and Nana is awake and answering within 40 s.
- Chat during study, cooking or fishing: answered within 10 s.
- A poll's winner is acted out within 1 min, on camera.
- Night frames from the live stream at 1:00 and 3:00 look good.
- The brain's AI cost per hour is no higher than today (`/health` costToday).

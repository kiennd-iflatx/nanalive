---
name: thongso
description: Read the channel's numbers (YouTube Shorts, live, subscribers) without opening Chrome and summarise them in Vietnamese for the owner. Use when the owner types /thongso or asks for the channel/clip statistics ("thông số", "số liệu", "bao nhiêu view").
---

# Thông số kênh

1. Run (node from `$HOME/.nvm/versions/node/v22.19.0/bin`):
   `cd /home/kiennd/Xhouse_proj/nana-live && node scripts/yt-stats.mjs 7`
   - "NOW" lines = public counters right now (views, likes, comments per upload; subscribers).
   - The lines after = YouTube Analytics (lags 1–2 days): engaged views (stayed), avg view seconds, avg %, subs gained,
     Shorts-feed share. Empty for clips younger than ~2 days: say so, do not invent.
   - Secrets: `.env.youtube-oauth-*.json` are read by the script only; never print or open them.
   - If the token fails (revoked/expired: testing-mode refresh tokens can expire after 7 days), say so and offer to
     re-run `node scripts/yt-stats.mjs auth` (needs a click in the owner's Chrome).
2. Compare with the last report if one is in the conversation (or in /tmp/claude-1000/thongso-last.txt): what grew, what
   stalled. Save this run's raw output to /tmp/claude-1000/thongso-last.txt.
3. Answer the owner in Vietnamese, short: a small table (clip, views now, change since last check), subscribers, the
   live's views, 1–3 lines of what it means. Facebook Reels numbers are not in this tool yet (say so if asked).
4. The "ở lại xem / vuốt đi" % of a new Short is only in Studio; open Studio only if the owner asks for it.

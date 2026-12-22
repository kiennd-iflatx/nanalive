// YouTube numbers without opening Studio (owner 22/12).
//   node scripts/yt-stats.mjs auth            one time: prints a Google consent URL, waits for the answer on 127.0.0.1
//   node scripts/yt-stats.mjs [days=3]        per video: views, engaged views, avg view s, avg %, likes, subs, Shorts-feed share
//   node scripts/yt-stats.mjs live            the 24/7 live: same numbers + traffic sources
// Secrets stay in git-ignored files, never printed: .env.youtube-oauth-client.json (Google Cloud "nana-live", Desktop client)
// and .env.youtube-oauth-token.json (refresh token, written by `auth`).
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLIENT = path.join(ROOT, '.env.youtube-oauth-client.json'), TOKEN = path.join(ROOT, '.env.youtube-oauth-token.json');
const SCOPES = 'https://www.googleapis.com/auth/yt-analytics.readonly https://www.googleapis.com/auth/youtube.readonly';
const client = () => JSON.parse(fs.readFileSync(CLIENT, 'utf8')).installed;
const hide = (s) => String(s).replace(/"(access_token|refresh_token|client_secret)":\s*"[^"]*"/g, '"$1":"***"');

async function auth() {
  const c = client();
  const srv = http.createServer(); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const redirect = `http://127.0.0.1:${srv.address().port}`;
  const url = `${c.auth_uri}?${new URLSearchParams({ client_id: c.client_id, redirect_uri: redirect, response_type: 'code', scope: SCOPES, access_type: 'offline', prompt: 'consent' })}`;
  fs.writeFileSync('/tmp/claude-1000/yt-auth-url.txt', url); console.log('open the URL in /tmp/claude-1000/yt-auth-url.txt, waiting…');
  const code = await new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('no answer in 5 min')), 300000);
    srv.on('request', (q, s) => { const u = new URL(q.url, redirect); const k = u.searchParams.get('code'); s.end(k ? 'OK, you can close this tab.' : 'No code.'); if (k) { clearTimeout(t); res(k); } }); });
  srv.close();
  const r = await fetch(c.token_uri, { method: 'POST', body: new URLSearchParams({ code, client_id: c.client_id, client_secret: c.client_secret, redirect_uri: redirect, grant_type: 'authorization_code' }) });
  const j = await r.json(); if (!j.refresh_token) throw new Error('no refresh token: ' + hide(JSON.stringify(j)));
  fs.writeFileSync(TOKEN, JSON.stringify({ refresh_token: j.refresh_token, scope: j.scope }), { mode: 0o600 }); console.log('saved', path.basename(TOKEN));
}
async function access() {
  const c = client(), t = JSON.parse(fs.readFileSync(TOKEN, 'utf8'));
  const r = await fetch(c.token_uri, { method: 'POST', body: new URLSearchParams({ client_id: c.client_id, client_secret: c.client_secret, refresh_token: t.refresh_token, grant_type: 'refresh_token' }) });
  const j = await r.json(); if (!j.access_token) throw new Error('token refresh failed: ' + hide(JSON.stringify(j))); return j.access_token;
}
const day = (d) => new Date(Date.now() + 7 * 3600e3 - d * 86400e3).toISOString().slice(0, 10);
async function get(tok, url) { const r = await fetch(url, { headers: { authorization: `Bearer ${tok}` } }); const j = await r.json(); if (j.error) throw new Error(j.error.message); return j; }
async function report(tok, q) { return get(tok, `https://youtubeanalytics.googleapis.com/v2/reports?${new URLSearchParams({ ids: process.env.YT_CHANNEL ? 'channel=='+process.env.YT_CHANNEL : 'channel==MINE', ...q })}`); }
async function titles(tok, ids) {
  const out = {}; for (let i = 0; i < ids.length; i += 50) { const j = await get(tok, `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics&id=${ids.slice(i, i + 50).join(',')}`);
    for (const v of j.items || []) out[v.id] = { title: v.snippet.title, at: v.snippet.publishedAt, views: v.statistics.viewCount }; } return out;
}
async function main() {
  const arg = process.argv[2] || '3'; if (arg === 'auth') return auth();
  const tok = await access(); const days = arg === 'live' ? 7 : Number(arg) || 3;
  const base = { startDate: day(days), endDate: day(0) };
  let metrics = 'views,engagedViews,averageViewDuration,averageViewPercentage,likes,subscribersGained', rep;
  try { rep = await report(tok, { ...base, metrics, dimensions: 'video', sort: '-views', maxResults: '50' }); }
  catch (e) { metrics = metrics.replace('engagedViews,', ''); rep = await report(tok, { ...base, metrics, dimensions: 'video', sort: '-views', maxResults: '50' }); console.log('(engagedViews not available: ' + e.message + ')'); }
  const cols = rep.columnHeaders.map((h) => h.name), rows = rep.rows || [];
  // live counters now (Data API): every upload of the channel, newest first
  const ch = await get(tok, 'https://www.googleapis.com/youtube/v3/channels?part=contentDetails,statistics&mine=true');
  const up = ch.items[0].contentDetails.relatedPlaylists.uploads, st = ch.items[0].statistics;
  const pl = await get(tok, `https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&maxResults=50&playlistId=${up}`);
  const ids = pl.items.map((i) => i.contentDetails.videoId);
  const now = await get(tok, `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics&id=${ids.join(',')}`);
  console.log(`NOW: subscribers ${st.subscriberCount}, channel views ${st.viewCount}`);
  for (const v of now.items) console.log(`  ${v.snippet.publishedAt.slice(5, 16).replace('T', ' ')}Z  ${v.snippet.title.slice(0, 40).padEnd(40)} views ${String(v.statistics.viewCount).padStart(5)} likes ${v.statistics.likeCount ?? 0} comments ${v.statistics.commentCount ?? 0}`);
  const meta = await titles(tok, rows.map((r) => r[0]));
  let src = {}; try { const s = await report(tok, { ...base, metrics: 'views', dimensions: 'video,insightTrafficSourceType', maxResults: '200', sort: '-views', filters: `video==${rows.map((r) => r[0]).join(',')}` });
    for (const [v, type, n] of s.rows || []) { (src[v] ||= {})[type] = n; } } catch { src = null; }
  console.log(`YouTube ${base.startDate} → ${base.endDate} (Analytics lags ~1–2 days; "pub" = public counter now)`);
  for (const r of rows) {
    const o = Object.fromEntries(cols.map((c, i) => [c, r[i]])), m = meta[o.video] || {}, s = src?.[o.video];
    const tot = s ? Object.values(s).reduce((a, b) => a + b, 0) : 0, feed = s && tot ? Math.round(100 * (s.SHORTS || 0) / tot) + '%' : '-';
    const stay = o.engagedViews != null && o.views ? Math.round(100 * o.engagedViews / o.views) + '%' : '-';
    console.log(`${(m.title || o.video).slice(0, 34).padEnd(34)} pub ${String(m.views ?? '-').padStart(5)} | views ${String(o.views).padStart(5)} engaged ${String(o.engagedViews ?? '-').padStart(5)} (${stay}) avg ${o.averageViewDuration}s ${Math.round(o.averageViewPercentage)}% like ${o.likes} subs ${o.subscribersGained} shortsFeed ${feed}`);
  }
}
main().catch((e) => { console.error(hide(e.message)); process.exit(1); });

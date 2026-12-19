// The operator's small CLI: `npm run nana:status | nana:stream:on | nana:stream:off`.
//   status          the app server (:7792 /health), the brain (:7788 /health), the media server's path nana, pm2's view of the programs
//   stream on|off   start / stop the stream program under pm2 (nana-stream, ecosystem.config.cjs); the brain is left alone
// (The old `on | off` presence switch talked to the game server and is gone: Nana lives in the app now.)
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = process.env, OFF = Number(env.NANA_PORT_OFFSET) || 0;
const brainUrl = env.NANA_BRAIN_URL || 'http://127.0.0.1:7788';
const appUrl = env.NANA_APP_URL || 'http://127.0.0.1:7792';
const out = (k, v) => console.log(`${k.padEnd(9)} ${v}`);
const get = async (url) => { try { const r = await fetch(url, { signal: AbortSignal.timeout(3000) }); return r.ok ? await r.json() : null; } catch { return null; } };
const pm2 = (...a) => execFileSync('pm2', a, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

async function status() {
  const a = await get(`${appUrl}/health`);
  out('app', a ? `up ${JSON.stringify(a).slice(0, 100)}` : 'DOWN (no answer)');
  const b = await get(`${brainUrl}/health`);
  out('brain', b ? `up, mind ${b.mind}, link ${b.link ? 'to the app' : 'DOWN'}, cost today ${b.costToday ?? '?'}` : 'DOWN (no answer)');
  const p = await get(`http://127.0.0.1:${9997 + OFF}/v3/paths/get/nana`);
  out('stream', p ? `${p.ready ? 'LIVE' : 'path there, no publisher'} (${(p.tracks || []).join('+') || '-'}, ${(p.readers || []).length} reader(s), ${Math.round((p.inboundBytes || 0) / 1e6)} MB in)` : 'media server DOWN');
  try { const list = JSON.parse(pm2('jlist')).filter((x) => /^nana-/.test(x.name)); out('pm2', list.length ? list.map((x) => `${x.name} ${x.pm2_env.status}`).join(', ') : 'nothing started'); } catch { out('pm2', 'not available'); }
}

const [cmd, sub] = process.argv.slice(2);
try {
  if (cmd === 'status') await status();
  else if (cmd === 'stream' && (sub === 'on' || sub === 'off')) {
    const text = sub === 'on' ? pm2('start', 'ecosystem.config.cjs', '--only', 'nana-stream') : pm2('stop', 'nana-stream');
    out('stream', sub === 'on' ? 'started under pm2 (nana-stream)' : 'stopped'); if (process.env.NANA_VERBOSE) console.log(text);
  } else { console.log('usage: nana status | stream on | stream off'); process.exitCode = 2; }
} catch (e) { console.error(e.message); process.exitCode = 1; }

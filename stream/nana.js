// The operator's small CLI: `npm run nana:status | nana:on | nana:off | nana:stream:on | nana:stream:off`.
//   status          the brain (its /health), the media server's path nana, Nana's body (presence, visitors), pm2's view of both programs
//   on | off        Nana is in her home or not (the game server's presence switch; saved there); does not touch the brain program
//   stream on|off   start / stop the stream program under pm2 (nana-stream, ecosystem.config.cjs); the brain is left alone
// The game server's door is the bridge namespace /resident with auth { key, login: true } (this machine only, never replaces the brain).
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnvFile } from '../brain/src/config.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { io } = createRequire(path.join(ROOT, 'brain', 'package.json'))('socket.io-client');
loadEnvFile();
const env = process.env, OFF = Number(env.NANA_PORT_OFFSET) || 0;
const game = (env.NANA_GAME_URL || 'http://127.0.0.1:3600').replace(/\/+$/, '');
const brainUrl = env.NANA_BRAIN_URL || 'http://127.0.0.1:7788';
const out = (k, v) => console.log(`${k.padEnd(9)} ${v}`);

function control(msg) {
  return new Promise((resolve, reject) => {
    if (!env.RESIDENT_BRIDGE_KEY) return reject(new Error('RESIDENT_BRIDGE_KEY is not set'));
    const s = io(`${game}/resident`, { auth: { key: env.RESIDENT_BRIDGE_KEY, login: true }, transports: ['websocket'], reconnection: false, timeout: 5000 });
    const done = (fn, v) => { s.close(); fn(v); };
    s.on('connect_error', (e) => done(reject, new Error(`game server: ${e.message}`)));
    s.on('connect', () => s.timeout(8000).emit('control', msg, (err, r) => (err ? done(reject, new Error('game server: no answer')) : r && r.ok ? done(resolve, r) : done(reject, new Error(`game server: ${(r && r.err) || 'refused'}`)))));
  });
}
const get = async (url) => { try { const r = await fetch(url, { signal: AbortSignal.timeout(3000) }); return r.ok ? await r.json() : null; } catch { return null; } };
const pm2 = (...a) => execFileSync('pm2', a, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

async function status() {
  const b = await get(`${brainUrl}/health`);
  out('brain', b ? `up, mind ${b.mind}, link ${b.link ? 'to the game' : 'DOWN'}, ${JSON.stringify(b.mood || {}).slice(0, 80)}` : 'DOWN (no answer)');
  const p = await get(`http://127.0.0.1:${9997 + OFF}/v3/paths/get/nana`);
  out('stream', p ? `${p.ready ? 'LIVE' : 'path there, no publisher'} (${(p.tracks || []).join('+') || '-'}, ${(p.readers || []).length} reader(s), ${Math.round((p.inboundBytes || 0) / 1e6)} MB in)` : 'media server DOWN');
  try { const r = await control({ op: 'state' }); const s = r.state; out('nana', s.present ? `at home${s.body ? '' : ' (no body yet)'}, ${s.visitors || 0} visitor(s)` : 'away (presence off)'); } catch (e) { out('nana', e.message); }
  try { const list = JSON.parse(pm2('jlist')).filter((x) => /^nana-/.test(x.name)); out('pm2', list.length ? list.map((x) => `${x.name} ${x.pm2_env.status}`).join(', ') : 'nothing started'); } catch { out('pm2', 'not available'); }
}

const [cmd, sub] = process.argv.slice(2);
try {
  if (cmd === 'status') await status();
  else if (cmd === 'on' || cmd === 'off') { await control({ op: 'presence', on: cmd === 'on' }); out('nana', cmd === 'on' ? 'in her home' : 'away'); }
  else if (cmd === 'stream' && (sub === 'on' || sub === 'off')) {
    const text = sub === 'on' ? pm2('start', 'ecosystem.config.cjs', '--only', 'nana-stream') : pm2('stop', 'nana-stream');
    out('stream', sub === 'on' ? 'started under pm2 (nana-stream)' : 'stopped'); if (process.env.NANA_VERBOSE) console.log(text);
  } else { console.log('usage: nana status | on | off | stream on | stream off'); process.exitCode = 2; }
} catch (e) { console.error(e.message); process.exitCode = 1; }

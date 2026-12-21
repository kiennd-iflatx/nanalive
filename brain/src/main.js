// Entry: npm run brain [-- --mock] [-- --config path] [-- --port N] [-- --game http://127.0.0.1:3600]
import path from 'node:path';
import { loadConfig, loadEnvFile, profileClashes } from './config.js';
import { Brain } from './brain.js';
import { startServer } from './server.js';
import { MockMind } from './mind/mock.js';
import { ensureDir } from './util.js';

const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };

const overrides = {};
if (opt('--port')) overrides.port = Number(opt('--port'));
if (opt('--data')) overrides.dataDir = opt('--data');
if (opt('--game')) process.env.NANA_GAME_URL = opt('--game'); // (beats the config's game.url)
const cfg = loadConfig(opt('--config'), overrides);
ensureDir(cfg.paths.data);

const stamp = () => new Date().toTimeString().slice(0, 8);
const log = (s) => console.log(`${stamp()} ${s}`);

loadEnvFile(); // the secrets file: RESIDENT_BRIDGE_KEY (the link) and CLAUDE_API_KEY (the mind); never printed
if (cfg.profile !== 'prod') { // (dev stack) a test brain refuses to start on anything of the live's
  const clash = profileClashes(cfg);
  if (clash.length) { log(`profile ${cfg.profile}: refusing to start: ${clash.join('; ')}`); process.exit(1); }
  log(`profile ${cfg.profile}: own ports (brain ${cfg.port}, page ${process.env.NANA_TEST_PORT || cfg.testPort}), data ${cfg.paths.data}, no platform chat, no push`);
}
let mind = null;
if (!flag('--mock')) {
  if (process.env.CLAUDE_API_KEY) {
    const { ClaudeMind } = await import('./mind/claude.js');
    const { loadCatalog } = await import('./music.js');
    mind = new ClaudeMind(cfg, loadCatalog(cfg.paths.music));
  } else {
    log('no CLAUDE_API_KEY found: running the mock mind');
  }
}
const brain = new Brain({ cfg, mind: mind || new MockMind(cfg), log });
// (youtube-chat) the YouTube live chat, read only: off unless config youtube.enabled and YT_API_KEY (never printed)
const { YouTubeChat } = await import('./youtube-chat.js');
brain.youtube = new YouTubeChat({ cfg, brain, key: process.env.YT_API_KEY, log, quotaFile: path.join(path.dirname(brain.memory.dir), 'youtube-quota.json'), liveFile: path.join(path.dirname(brain.memory.dir), 'youtube-live.json') });
brain.youtube.start();
// (twitch-chat) the Twitch chat, read only, anonymous (no secret): off unless config twitch.enabled and twitch.channel
const { TwitchChat } = await import('./twitch-chat.js');
brain.twitch = new TwitchChat({ cfg, brain, log });
brain.twitch.start();
// (kick-chat) the Kick chat, read only, no login (unofficial web path, docs/KICK-CHAT-NOP.md): off unless config kick.enabled
const { KickChat } = await import('./kick-chat.js');
brain.kick = new KickChat({ cfg, brain, log });
brain.kick.start();
let srv;
try {
  srv = await startServer({ cfg, brain, log });
} catch (err) {
  log(err.code === 'EADDRINUSE' ? `port ${cfg.port} is already in use (another brain running?). Use --port N or stop the other one.` : `cannot start: ${err.message}`);
  process.exit(1);
}
log(`Nana brain: game ${process.env.NANA_GAME_URL || cfg.game.url}/resident  music: http://${cfg.host}:${srv.port}/music/  mind: ${brain.mind.kind}${brain.mind.kind === 'claude' ? ` (${cfg.models.reply})` : ''}`);

const stop = async () => { log('stopping'); await brain.youtube?.stop(); await brain.twitch?.stop(); await brain.kick?.stop(); brain.memory.save(); await srv.close(); process.exit(0); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

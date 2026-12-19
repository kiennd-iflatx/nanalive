// Entry: npm run brain [-- --mock] [-- --config path] [-- --port N]
import { loadConfig, loadEnvFile } from './config.js';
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
const cfg = loadConfig(opt('--config'), overrides);
ensureDir(cfg.paths.data);

const stamp = () => new Date().toTimeString().slice(0, 8);
const log = (s) => console.log(`${stamp()} ${s}`);

let mind = null;
if (!flag('--mock')) {
  loadEnvFile();
  if (process.env.CLAUDE_API_KEY) {
    const { ClaudeMind } = await import('./mind/claude.js');
    const { loadCatalog } = await import('./music.js');
    mind = new ClaudeMind(cfg, loadCatalog(cfg.paths.music));
  } else {
    log('no CLAUDE_API_KEY found: running the mock mind');
  }
}
const brain = new Brain({ cfg, mind: mind || new MockMind(cfg), log });
let srv;
try {
  srv = await startServer({ cfg, brain, log });
} catch (err) {
  log(err.code === 'EADDRINUSE' ? `port ${cfg.port} is already in use (another brain running?). Use --port N or stop the other one.` : `cannot start: ${err.message}`);
  process.exit(1);
}
log(`Nana brain listening: ws://${cfg.host}:${srv.port}/bridge  music: http://${cfg.host}:${srv.port}/music/  mind: ${brain.mind.kind}${brain.mind.kind === 'claude' ? ` (${cfg.models.reply})` : ''}`);

const stop = async () => { log('stopping'); brain.memory.save(); await srv.close(); process.exit(0); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

// Loads brain/config.json and resolves paths relative to the brain folder.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

export const BRAIN_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// (dev stack) The profile: NANA_PROFILE unset or 'prod' = the live; any other name (dev) = a test stack. A test profile merges
// config.<profile>.json (beside config.json) over config.json: its own ports, data dir, no platform chats; it never pushes.
export const PUSH_KEYS = ['NANA_RTMP_URL', 'NANA_TWITCH_URL', 'NANA_KICK_URL'];
export function profileName(env = process.env) {
  const p = String(env.NANA_PROFILE || '').trim();
  return p && p !== 'prod' ? p : '';
}

export function loadConfig(file = path.join(BRAIN_DIR, 'config.json'), overrides = {}, { profile = profileName() } = {}) {
  let raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  const base = path.dirname(path.resolve(file));
  if (profile) {
    if (!/^[a-z0-9-]+$/i.test(profile)) throw new Error(`bad NANA_PROFILE: ${profile}`);
    const over = path.join(base, `config.${profile}.json`);
    if (!fs.existsSync(over)) throw new Error(`NANA_PROFILE=${profile}: ${over} is missing`);
    raw = deepMerge(raw, JSON.parse(fs.readFileSync(over, 'utf8')));
  }
  const cfg = deepMerge(raw, overrides);
  cfg.profile = profile || 'prod';
  cfg.paths = {
    brain: BRAIN_DIR,
    music: path.resolve(base, cfg.musicDir),
    data: path.resolve(base, cfg.dataDir),
    persona: path.resolve(base, cfg.personaDir),
    knowledge: path.resolve(base, cfg.knowledgeDir || 'knowledge'),
  };
  return cfg;
}

export function deepMerge(a, b) {
  if (!b || typeof b !== 'object' || Array.isArray(b)) return b === undefined ? a : b;
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) {
    out[k] = v && typeof v === 'object' && !Array.isArray(v) && a && typeof a[k] === 'object' ? deepMerge(a[k], v) : v;
  }
  return out;
}

// Loads the secrets file into process.env (CLAUDE_API_KEY, RESIDENT_BRIDGE_KEY, YT_API_KEY: the YouTube chat, read only). A key is never printed or logged.
// A test profile (NANA_PROFILE=dev): the push addresses (YouTube / Twitch / Kick) and NANA_GAME_URL (the live app) are neither
// taken from the file nor kept from the environment, so a test stack can never push to a platform or join the live app.
export function loadEnvFile({ env = process.env, profile = profileName(env) } = {}) {
  const skip = profile ? new Set([...PUSH_KEYS, 'NANA_GAME_URL']) : new Set();
  if (profile) for (const k of PUSH_KEYS) delete env[k];
  const file = env.NANA_ENV_FILE || path.resolve(BRAIN_DIR, '..', '.env');
  if (!fs.existsSync(file)) return false;
  try {
    // Only the variables we need are taken from the file; nothing is printed.
    const vars = parseEnv(fs.readFileSync(file, 'utf8'));
    for (const k of ['CLAUDE_API_KEY', 'RESIDENT_BRIDGE_KEY', 'NANA_GAME_URL', 'YT_API_KEY', ...PUSH_KEYS]) if (!skip.has(k) && vars[k] && !env[k]) env[k] = vars[k];
    return !!env.CLAUDE_API_KEY;
  } catch { return false; }
}

// (dev stack) What a test profile must never share with the live: its ports, its data dir, the live app. [] = safe.
export function profileClashes(cfg, live = loadConfig(undefined, {}, { profile: '' }), gameUrl = process.env.NANA_GAME_URL || cfg.game?.url) {
  if (!cfg.profile || cfg.profile === 'prod') return [];
  const out = [];
  const norm = (u) => String(u || '').replace(/\/+$/, '').replace('localhost', '127.0.0.1');
  if (norm(gameUrl) === norm(live.game?.url)) out.push(`game url ${gameUrl} is the live app`);
  if (cfg.port === live.port) out.push(`port ${cfg.port} is the live brain's`);
  if (Number(process.env.NANA_TEST_PORT ?? cfg.testPort) === Number(live.testPort)) out.push(`test page port ${cfg.testPort} is the live page's`);
  if (cfg.paths.data === live.paths.data) out.push(`data dir ${cfg.paths.data} is the live one`);
  for (const k of ['youtube', 'twitch', 'kick']) if (cfg[k]?.enabled) out.push(`${k} chat is on`);
  return out;
}

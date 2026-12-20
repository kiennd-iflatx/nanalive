// (brain intent) Records the real model's answers to the golden set ONCE (test/intent-golden/cases.js ->
// test/intent-golden/recorded.json), so test/intent-golden.test.js replays them for free. Real money: stops at --cap USD
// (default 0.9). Only the cases not recorded yet, unless --all or ids are given. The key is loaded from the env file by the
// brain's own loader (never printed).
//   node brain/scripts/intent-record.js [--all] [--cap 0.9] [--model claude-sonnet-5-5] [id ...]
import fs from 'node:fs';
import path from 'node:path';
import Anthropic from '@anthropic-ai/sdk';
import { loadConfig, loadEnvFile, BRAIN_DIR } from '../src/config.js';
import { ClaudeMind } from '../src/mind/claude.js';
import { callCost } from '../src/cost.js';
import { guessLang } from '../src/util.js';
import { intentSystem } from '../src/mind/prompt.js';
import { registryData, buildRegistry, staticText, availText } from '../src/bt/intent/registry.js';
import { CASES, sceneOf } from '../test/intent-golden/cases.js';

const args = process.argv.slice(2);
const flag = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args.splice(i, 2)[1] : d; };
const cap = Number(flag('--cap', '0.9'));
const all = args.includes('--all'); if (all) args.splice(args.indexOf('--all'), 1);
const cfg = loadConfig();
const model = flag('--model', cfg.models.reply);
if (!loadEnvFile()) { console.error('no CLAUDE_API_KEY in the env file'); process.exit(1); }
const FILE = path.join(BRAIN_DIR, 'test', 'intent-golden', 'recorded.json');
const rec = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { meta: {}, cases: {} };

const d = registryData(null); const reg = buildRegistry(d);
const regText = staticText(reg, d);
const system = intentSystem(cfg, regText);
const mind = new ClaudeMind(cfg, []);
const client = new Anthropic({ apiKey: process.env.CLAUDE_API_KEY });
const count = async (text) => (await client.messages.countTokens({ model, system: [{ type: 'text', text }], messages: [{ role: 'user', content: '.' }] })).input_tokens;
const regTokens = await count(regText); const sysTokens = await count(system);
console.log(`registry block: ${regText.length} chars, ${regTokens} tokens; whole cached system: ${sysTokens} tokens`);

const todo = CASES.filter(([id]) => (args.length ? args.includes(id) : all || !rec.cases[id]));
let usd = 0; let n = 0;
for (const [id, who, text, scene, , thread] of todo) {
  if (usd >= cap) { console.log(`cap $${cap} reached: stop`); break; }
  const input = { system, avail: availText(reg, sceneOf(scene)), chat: [{ from: who, text, lang: guessLang(text) }], thread: thread ? { lines: thread, room: [] } : null, queued: [], person: null, model, effort: cfg.intent?.effort || 'low', maxTokens: 1500 };
  const res = await mind.intent(input);
  const c = res.usage ? callCost(cfg.prices, res.model, res.usage) : 0;
  usd += c; n += 1;
  rec.cases[id] = { data: res.data || null, error: res.error || null, usage: res.usage || null, ms: res.ms, model: res.model, usd: Math.round(c * 1e6) / 1e6 };
  console.log(`${id} ${res.ms} ms $${c.toFixed(5)} ${text} -> ${JSON.stringify(res.data?.actions || res.error)} | ${res.data?.say || ''}`);
  fs.writeFileSync(FILE, `${JSON.stringify(rec, null, 1)}\n`);
}
rec.meta = { model, at: new Date().toISOString(), registryTokens: regTokens, systemTokens: sysTokens, lastRunUsd: Math.round(usd * 1e4) / 1e4, totalUsd: Math.round(Object.values(rec.cases).reduce((a, x) => a + (x.usd || 0), 0) * 1e4) / 1e4, regChars: regText.length };
fs.writeFileSync(FILE, `${JSON.stringify(rec, null, 1)}\n`);
console.log(`recorded ${n} cases, $${usd.toFixed(4)} this run, $${rec.meta.totalUsd} in all`);

// (owner 21/12) the YouTube push comes back by itself: ended, hung, refused; the key is in no log line. A fake ffmpeg (a shell script).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Push, buildCopyArgs, hide, nextWait } from '../push.js';

const URL_ = 'rtmp://a.rtmp.youtube.com/live2/abcd-SECRET-key1'; const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'push-'));
const fake = (name, body) => { const f = path.join(dir, name); fs.writeFileSync(f, `#!/bin/bash\n${body}\n`, { mode: 0o755 }); return f; };
const make = (ffmpeg, o = {}) => { const logs = []; const kids = new Set(); const p = new Push({ name: 'YouTube', ffmpeg, srcUrl: 'rtmp://127.0.0.1:1935/nana', url: URL_, log: (s) => logs.push(s), kids, waitsSec: [0.05, 0.1], stallSec: 0.6, startSec: 0.6, okSec: 0.5, ...o }); return { p, logs, kids }; };

test('it sends the same bytes on: no second encode', () => { const a = buildCopyArgs({ srcUrl: 'rtmp://127.0.0.1:1935/nana', url: URL_ }); assert.equal(a[a.indexOf('-c') + 1], 'copy'); assert.equal(a.at(-1), URL_); assert.ok(!a.some((x) => /nvenc|x264/.test(x))); });

test('refused or cut: opened again and again; nothing of the key in the log', async () => {
  const { p, logs } = make(fake('refused', 'echo "Error opening output $' + '{@: -1}: Input/output error" >&2; exit 1')); p.run(); await sleep(900); p.stop();
  assert.ok(p.opens >= 4, `${p.opens} tries`); assert.ok(logs.length && logs.every((l) => !/SECRET|a\.rtmp/.test(l)), logs.join('|')); assert.equal(p.status().up, false);
  assert.ok(!/SECRET/.test(hide(`x ${URL_} y abcd-SECRET-key1`, URL_)));
});

test('it hangs without a word: killed, opened again, no child left', async () => {
  const { p, logs, kids } = make(fake('hang', 'echo total_size=60000; exec sleep 60')); p.run(); await sleep(2600); assert.ok(p.opens >= 2, `${p.opens}`); assert.ok(logs.some((l) => /nothing sent/.test(l)), logs.join('|')); p.stop(); await sleep(300); assert.equal(kids.size, 0);
});

test('a healthy run: up, and the waits start small again after it', async () => {
  const { p } = make(fake('ok', 'for i in 1 2 3 4 5 6 7 8; do echo total_size=$((i*60000)); sleep 0.1; done')); p.run(); await sleep(400); assert.equal(p.status().up, true); await sleep(2000); assert.ok(p.opens >= 2); assert.ok(p.fails <= 1); p.stop();
  assert.deepEqual([0, 1, 2, 3, 4, 50].map((n) => nextWait(n)), [1000, 2000, 4000, 8000, 10000, 10000]);
});

test('no picture on this machine: it waits, opens nothing', async () => { const { p } = make(fake('no', 'exit 0'), { ready: async () => false }); p.run(); await sleep(300); assert.equal(p.opens, 0); p.stop(); });

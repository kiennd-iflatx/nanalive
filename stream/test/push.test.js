import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPushJobs } from '../twitch.js';
const base = { rtspUrl: 'rtsp://127.0.0.1:8554/nana', fps: 30 };
test('only Twitch / only Kick / both', () => {
  assert.deepEqual(buildPushJobs({ ...base, twitchUrl: 'rtmp://t/app/SECRET1' }).map((j) => j.name), ['Twitch']);
  assert.deepEqual(buildPushJobs({ ...base, kickUrl: 'rtmps://k:443/app/SECRET2' }).map((j) => j.name), ['Kick']);
  assert.deepEqual(buildPushJobs({ ...base, twitchUrl: 'rtmp://t/app/SECRET1', kickUrl: 'rtmps://k:443/app/SECRET2' }).map((j) => j.name), ['Twitch', 'Kick']);
  assert.equal(buildPushJobs(base).length, 0);
});
test('each job ends with its own url, 1080p 6000k', () => {
  const [t, k] = buildPushJobs({ ...base, twitchUrl: 'rtmp://t/app/SECRET1', kickUrl: 'rtmps://k:443/app/SECRET2' });
  assert.equal(t.args.at(-1), 'rtmp://t/app/SECRET1'); assert.equal(k.args.at(-1), 'rtmps://k:443/app/SECRET2');
  assert.ok(k.args.includes('6000k') && k.args.some((a) => a.startsWith('scale_cuda=1920:1080')));
});
test('log strings never contain the key', () => {
  const src = readFileSync(new URL('../launch.js', import.meta.url), 'utf8');
  assert.ok(src.includes('l.split(job.url).join'));
  assert.ok(!/log\([^)]*cfg\.(kick|twitch)\b/.test(src));
});
import { readFileSync } from 'node:fs';

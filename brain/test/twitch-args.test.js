import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTwitchArgs, nextTwitchWait } from '../../stream/twitch.js';

test('twitch args: 1080p 6000k cbr, 2 s keyframes, aac 160k', () => {
  const a = buildTwitchArgs({ rtspUrl: 'rtsp://127.0.0.1:8554/nana', twitchUrl: 'rtmp://x/app/k' });
  const v = (f) => a[a.indexOf(f) + 1];
  assert.equal(v('-b:v'), '6000k'); assert.equal(v('-maxrate'), '6000k'); assert.equal(v('-bufsize'), '12000k');
  assert.equal(v('-g'), '60'); assert.equal(v('-bf'), '3'); assert.equal(v('-preset'), 'p7'); assert.equal(v('-multipass'), 'fullres');
  assert.match(v('-vf'), /^scale_cuda=1920:1080/); assert.equal(v('-b:a'), '160k'); assert.equal(v('-ar'), '48000');
  assert.equal(a.at(-1), 'rtmp://x/app/k'); assert.equal(a.at(-2), 'flv');
});
test('twitch backoff', () => {
  assert.equal(nextTwitchWait(5000, 1000), 10000);
  assert.equal(nextTwitchWait(40000, 1000), 60000);
  assert.equal(nextTwitchWait(60000, 120000), 5000);
});

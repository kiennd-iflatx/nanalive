// Fake tab client: hello -> state -> one chat line, answers every command with done,
// prints what the brain sends, exits 0 once a "say" came back after the chat.
// Usage: node scripts/fake-tab.js [ws://127.0.0.1:7788/bridge] ["chat text"]
import WebSocket from 'ws';

const url = process.argv[2] || 'ws://127.0.0.1:7788/bridge';
const chat = process.argv[3] || 'chào Nana, hôm nay Nana làm gì đó?';
const ws = new WebSocket(url);
const t0 = Date.now();
let chatSentAt = null;
const timer = setTimeout(() => { console.log('FAIL: no say after the chat within 60 s'); process.exit(1); }, 60_000);

ws.on('open', () => {
  console.log('connected');
  ws.send(JSON.stringify({ t: 'hello', who: 'nana', build: 'fake-tab', lang: 'vi' }));
  ws.send(JSON.stringify({ t: 'state', at: Date.now(), place: 'home', spot: 'porch', x: 1, z: 2, act: null, moving: false, riding: false, weather: 'clear', hour: 9, night: false, people: [{ id: 'p1', name: 'Bin', dist: 3, bot: false }], khia: null }));
  setTimeout(sendChat, 10_000); // in case the start turn sends no act
});

// The chat goes once the start turn is over, so any later "say" is the answer to it.
function sendChat() {
  if (chatSentAt) return;
  chatSentAt = Date.now();
  ws.send(JSON.stringify({ t: 'event', kind: 'chat', from: 'Bin', text: chat, src: 'dev' }));
  console.log(`chat sent: ${chat}`);
}

ws.on('message', (data) => {
  const cmd = JSON.parse(data.toString());
  console.log(`${((Date.now() - t0) / 1000).toFixed(1)}s cmd ${JSON.stringify(cmd)}`);
  const delay = cmd.op === 'act' ? Math.min(cmd.sec || 2, 3) * 1000 : 200;
  setTimeout(() => ws.send(JSON.stringify({ t: 'event', kind: 'done', id: cmd.id, ok: true })), delay);
  if (cmd.op === 'act' && !chatSentAt) setTimeout(sendChat, 1000);
  if (cmd.op === 'say' && chatSentAt && Date.now() > chatSentAt) {
    console.log(`PASS: hello -> chat -> commands (say after ${((Date.now() - chatSentAt) / 1000).toFixed(1)} s)`);
    clearTimeout(timer);
    setTimeout(() => { ws.close(); process.exit(0); }, 1500);
  }
});
ws.on('error', (e) => { console.log(`FAIL: ${e.message}`); process.exit(1); });

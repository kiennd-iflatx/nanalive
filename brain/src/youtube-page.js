// The live chat as any viewer sees it (owner's decision 21/12: the official API reads fast for ~4 h a day only, docs/YOUTUBE-CHAT-NOP.md): the public chat window
// of the live, open in a real Chrome of its own on a small virtual screen: nobody signed in, no cookie of the channel, nothing ever typed or clicked but the
// "all messages" view. YouTube's own page keeps its own pace; a line that appears there is handed over at once. ONE page, never more. The official API stays the
// safety net (youtube-chat.js): it looks every few minutes while this works, and reads alone as before the moment this does not. Off: config youtube.page false.
//   const p = new YouTubePage({ log, onMessage }); p.open(videoId); p.ok(); p.close();   onMessage({ id, name, text, usec, channelId, owner, mod })
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
export const PAGE_DEFAULTS = { display: 97, chrome: '/usr/bin/google-chrome', xvfb: 'Xvfb', beatSec: 8, reloadHours: 6, backoffSec: [10, 600] };
/** Runs in the page: every line of the chat, those there and those to come, through the binding `nanaChat`. true = the chat is there. */
export function watcher() {
  const list = document.querySelector('yt-live-chat-item-list-renderer #items'); if (!list) return false; if (window.__nanaChat) return true; window.__nanaChat = true;
  const words = (el) => [...(el ? el.childNodes : [])].map((n) => (n.nodeType === 3 ? n.data : n.tagName === 'IMG' ? n.alt || '' : words(n))).join('');
  const send = (el) => {
    if (!el.matches || !el.matches('yt-live-chat-text-message-renderer')) return; const d = el.data || (el.polymerController && el.polymerController.data) || {}; const type = el.getAttribute('author-type') || '';
    window.nanaChat(JSON.stringify({ id: d.id || el.id, name: words(el.querySelector('#author-name')).trim(), text: words(el.querySelector('#message')).trim(), usec: Number(d.timestampUsec) || 0, channelId: d.authorExternalChannelId || '', owner: type === 'owner', mod: type === 'moderator' }));
  };
  list.querySelectorAll('yt-live-chat-text-message-renderer').forEach(send);
  new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) requestAnimationFrame(() => send(n)); }).observe(list, { childList: true }); // (a frame later: its words are filled in by then)
  return true;
}

export class YouTubePage {
  constructor({ log = () => {}, onMessage = () => {}, pidFile = null, ...o } = {}) { this.o = { ...PAGE_DEFAULTS, ...o }; this.log = log; this.onMessage = onMessage; this.pidFile = pidFile; this.videoId = null; this.state = 'off'; this.fails = 0; this.beatAt = 0; this.kids = []; this.tok = 0; this.starts = 0; this.onExit = () => this.kill(); }
  /** It works now: the chat was there at the last beats. */
  ok() { return this.state === 'on' && Date.now() - this.beatAt < this.o.beatSec * 3500; }
  open(videoId) { if (this.videoId === videoId) return; this.close(); this.videoId = videoId; const my = ++this.tok; process.on('exit', this.onExit); this.clean(); this.loop(my).catch((e) => this.log(`page: ${e.message}`)); }
  close() { this.tok += 1; this.videoId = null; this.state = 'off'; this.kill(); process.off('exit', this.onExit); }
  /** Something is wrong with what it hands over (the API saw a line it did not): start again. */
  distrust(why) { this.log(`page: ${why}: started again`); this.state = 'bad'; this.kill(); }
  kill() { try { this.ws?.close(); } catch { /* */ } this.ws = null; for (const k of this.kids) try { k.kill('SIGKILL'); } catch { /* gone */ } this.kids = []; if (this.profile) { const p = this.profile; this.profile = null; try { fs.rmSync(p, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 }); } catch { /* (the next start's clean) */ } } if (this.pidFile) try { fs.rmSync(this.pidFile, { force: true }); } catch { /* */ } }
  /** What a killed brain left behind: only our own (the pid file, and the command line must be ours). */
  clean() {
    let pids = []; try { pids = JSON.parse(fs.readFileSync(this.pidFile, 'utf8')); } catch { return; }
    for (const { pid, mark } of pids) try { if (fs.readFileSync(`/proc/${pid}/cmdline`, 'utf8').includes(mark)) process.kill(pid, 'SIGKILL'); } catch { /* gone */ }
  }
  async loop(my) {
    while (this.tok === my) {
      const t0 = Date.now();
      try { await this.run(my); } catch (e) { if (this.tok === my) this.log(`page: ${String(e.message).slice(0, 160)}`); }
      if (this.tok !== my) return; this.state = 'bad'; this.kill(); if (Date.now() - t0 > 10 * 60e3) this.fails = 0;
      const [a, b] = this.o.backoffSec; const ms = Math.min(b, a * 2 ** this.fails) * 1000; this.fails += 1; await sleep(ms);
    }
  }
  async run(my) {
    this.state = 'starting'; this.starts += 1; const env = { PATH: process.env.PATH, HOME: os.tmpdir(), LANG: 'en_US.UTF-8', DISPLAY: `:${this.o.display}` }; // (none of the brain's keys)
    const x = spawn(this.o.xvfb, [`:${this.o.display}`, '-screen', '0', '420x720x24', '-nolisten', 'tcp'], { stdio: 'ignore', env }); x.on('error', () => {}); this.kids.push(x); await sleep(700);
    this.profile = fs.mkdtempSync(path.join(os.tmpdir(), 'nana-ytchat-')); const prof = this.profile;
    const c = spawn(this.o.chrome, ['--remote-debugging-port=0', `--user-data-dir=${prof}`, '--ozone-platform=x11', '--disable-gpu', '--mute-audio', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-sync', '--disable-component-update', '--disable-background-networking', '--disable-features=Translate,MediaRouter,OptimizationHints', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--password-store=basic', '--blink-settings=imagesEnabled=false', '--window-size=420,720', '--window-position=0,0', '--lang=en-US', 'about:blank'], { stdio: 'ignore', env });
    c.on('error', () => {}); this.kids.push(c); if (this.pidFile) try { fs.writeFileSync(this.pidFile, JSON.stringify([{ pid: x.pid, mark: `:${this.o.display}` }, { pid: c.pid, mark: prof }])); } catch { /* */ }
    let port = 0; for (let i = 0; i < 60 && !port; i += 1) { await sleep(250); try { port = Number(fs.readFileSync(path.join(prof, 'DevToolsActivePort'), 'utf8').split('\n')[0]); } catch { /* not yet */ } } if (!port) throw new Error('Chrome did not start');
    const t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((q) => q.type === 'page'); const ws = this.ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('no DevTools')); });
    let n = 0; const wait = new Map(); const send = (method, params = {}) => new Promise((ok, no) => { const id = ++n; const w = setTimeout(() => { wait.delete(id); no(new Error(`${method}: no answer`)); }, 15000); wait.set(id, (r) => { clearTimeout(w); ok(r); }); ws.send(JSON.stringify({ id, method, params })); });
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { wait.get(m.id)?.(m.result || {}); wait.delete(m.id); } else if (m.method === 'Runtime.bindingCalled' && m.params.name === 'nanaChat' && this.tok === my) { try { this.onMessage(JSON.parse(m.params.payload)); } catch (err) { this.log(`page: ${err.message}`); } } };
    const ev = async (s) => (await send('Runtime.evaluate', { expression: s, returnByValue: true, awaitPromise: true })).result?.value;
    await send('Runtime.enable'); await send('Page.enable'); await send('Runtime.addBinding', { name: 'nanaChat' });
    const begun = Date.now(); let miss = 0; await send('Page.navigate', { url: `https://www.youtube.com/live_chat?is_popout=1&v=${encodeURIComponent(this.videoId)}` });
    for (let i = 0; i < 40 && this.tok === my; i += 1) { await sleep(500); if (await ev(`!!document.querySelector('yt-live-chat-item-list-renderer #items')`)) break; }
    // all the messages, not only YouTube's "top" ones (the page's own menu; it opens the other list in place)
    await ev(`(async()=>{const S=(ms)=>new Promise(r=>setTimeout(r,ms));const m=document.querySelector('#view-selector tp-yt-paper-button, #view-selector #trigger, #view-selector button');if(!m)return 0;m.click();await S(600);const a=[...document.querySelectorAll('#view-selector a, tp-yt-paper-listbox a')];if(a[1]){a[1].click();await S(1500);return 1}return 0})()`).catch(() => 0);
    while (this.tok === my && this.state !== 'bad') {
      const there = await ev(`(${watcher})()`); if (this.tok !== my) return;
      if (there) { if (this.state !== 'on') { this.state = 'on'; this.onSince = Date.now(); this.log('page: the chat window is read'); } this.beatAt = Date.now(); miss = 0; } else if (++miss >= 3) throw new Error(`no chat in the window (${String(await ev('document.body.innerText.slice(0,80)')).replace(/\s+/g, ' ')})`);
      if (Date.now() - begun > this.o.reloadHours * 36e5) { this.fails = 0; this.log('page: fresh start'); return; }
      await sleep(this.o.beatSec * 1000);
    }
  }
}

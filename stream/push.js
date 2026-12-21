// The push to YouTube (owner 21/12: "Youtube là live chính hơn": it must come back by itself). Its own ffmpeg: it reads the finished path
// from MediaMTX on this machine and sends the same bytes on (-c copy: no second encode, the picture is the main encoder's). Before, YouTube was
// one output of the camera's own ffmpeg (tee, onfail=ignore): a connection that broke once was never opened again, and the log still said
// 30 fps. Now:
//   - the connection breaks, YouTube refuses, the network is away: opened again after 1, 2, 4, 8, then every 10 s, for ever. YouTube may end a live
//     about a minute after the picture stops, so the first minute has many tries;
//   - it hangs (the network is gone without a word: ffmpeg waits for ever): no byte sent for stallSec -> killed and opened again;
//   - the camera starts again: MediaMTX goes from the camera to the slate and back, the push follows (a second or two each).
// The address holds the stream key: never logged (hide()), ffmpeg's lines are scrubbed of it.
import { spawn as spawnReal } from 'node:child_process';

const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
export const PUSH_DEFAULTS = { stallSec: 10, startSec: 20, waitsSec: [1, 2, 4, 8, 10], okSec: 30 };

export function buildCopyArgs({ srcUrl, url }) {
  return ['-hide_banner', '-loglevel', 'warning', '-nostats', '-progress', 'pipe:1', '-stats_period', '1', '-fflags', '+genpts', '-rw_timeout', '10000000', '-i', srcUrl,
    '-map', '0:v:0', '-map', '0:a:0', '-c', 'copy', '-flvflags', 'no_duration_filesize', '-f', 'flv', url];
}

/** The key and the address never show, whatever ffmpeg wrote. */
export function hide(line, url) {
  const key = String(url).split('/').pop();
  let s = String(line).split(url).join('<hidden>');
  if (key && key.length > 3) s = s.split(key).join('<key>');
  return s.replace(/rtmps?:\/\/(?!127\.0\.0\.1)\S+/g, 'rtmp://<hidden>').slice(0, 180);
}

/** The wait before try n+1 (n = tries in a row that did not hold). */
export const nextWait = (n, waits = PUSH_DEFAULTS.waitsSec) => waits[Math.min(n, waits.length - 1)] * 1000;

export class Push {
  /** ready(): is there a picture on this machine to send. kids: a Set the launcher kills at its end. */
  constructor({ name, ffmpeg, srcUrl, url, env = process.env, ready = async () => true, kids = new Set(), log = () => {}, spawn = spawnReal, ...o }) {
    this.o = { ...PUSH_DEFAULTS, ...o }; Object.assign(this, { name, ffmpeg, srcUrl, url, env, ready, kids, log, spawn });
    this.running = false; this.up = false; this.upAt = null; this.downAt = null; this.opens = 0; this.fails = 0; this.sent = 0; this.lastWhy = null;
  }

  status() { return { up: this.up, since: this.up ? this.upAt : this.downAt, opens: this.opens, fails: this.fails, mb: Math.round(this.sent / 1e5) / 10, last: this.lastWhy }; }

  async run() {
    this.running = true; this.downAt = Date.now();
    while (this.running) {
      if (!(await this.ready())) { await sleep(500); continue; }
      const t0 = Date.now(); const why = await this.once();
      if (!this.running) break;
      const held = Date.now() - t0 > this.o.okSec * 1000; if (held) this.fails = 0;
      const ms = nextWait(this.fails, this.o.waitsSec); this.fails += 1; this.lastWhy = why;
      this.log(`${this.name}: the push stopped (${why}), opened again in ${ms / 1000} s`);
      await sleep(ms);
    }
  }

  /** One connection, until it ends. -> why it ended */
  once() {
    return new Promise((done) => {
      this.opens += 1; let last = ''; let why = ''; let bytes = 0; let buf = ''; const t0 = Date.now(); let movedAt = t0;
      const p = this.spawn(this.ffmpeg, buildCopyArgs({ srcUrl: this.srcUrl, url: this.url }), { env: this.env, stdio: ['ignore', 'pipe', 'pipe'] });
      this.child = p; this.kids.add(p);
      p.stdout.on('data', (d) => { buf += d; const ls = buf.split('\n'); buf = ls.pop(); for (const l of ls) { const m = /^total_size=(\d+)/.exec(l); if (!m) continue; const n = Number(m[1]); if (n > bytes) { this.sent += n - bytes; bytes = n; movedAt = Date.now(); if (!this.up && n > 50000) { this.up = true; this.upAt = Date.now(); this.log(`${this.name}: the picture goes out (${this.downAt ? `${((Date.now() - this.downAt) / 1000).toFixed(1)} s without` : 'first time'})`); } } } });
      p.stderr.on('data', (d) => { for (const l of String(d).split('\n')) if (l.trim()) last = hide(l.trim(), this.url); });
      const watch = setInterval(() => { const idle = Date.now() - movedAt; if (idle > (bytes ? this.o.stallSec : this.o.startSec) * 1000) { why = `nothing sent for ${Math.round(idle / 1000)} s`; try { p.kill('SIGKILL'); } catch { /* gone */ } } }, 500);
      let over = false; const end = (code) => { if (over) return; over = true; clearInterval(watch); this.kids.delete(p); this.child = null; if (this.up || !this.downAt) this.downAt = Date.now(); this.up = false; done(why || (code === 0 ? 'the picture here changed' : last || `ffmpeg ${code}`)); };
      p.on('error', (e) => { last = `ffmpeg: ${e.code || e.message}`; end(-1); }); p.on('exit', (c) => end(c));
    });
  }

  stop() { this.running = false; try { this.child?.kill('SIGTERM'); } catch { /* gone */ } }
}

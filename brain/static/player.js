/* (interact, docs/INTERACT-DEV.md §4) The owner's page player (:7790): MediaMTX's live stream (port 8888, path nana)
 * close to live. hls.js in low-latency mode, plus our own catch-up: more than 3 s behind the live edge -> play a
 * little faster (1.08x) until 2.5 s; more than 8 s behind -> jump to the edge (2.5 s before it). Target 2-3 s.
 * Phones: hls.js needs MediaSource; without it (older iPhones) the phone's own HLS (video.src = .m3u8); if that fails
 * too, MediaMTX's own player page in a frame (:8888/nana/). A frozen picture reloads, but with a growing wait
 * (10, 20, 40, 60 s) so a slow network is not reloaded again and again; nothing reloads while the browser is offline.
 * No picture: a warm line in Nana's voice; a picture ready but not playing (a phone that blocks autoplay): a tap
 * button. The pure parts (NanaPlayer.decide / reloadWait / pickMode) are tested in node (brain/test/feed.test.js). */
(function (root) {
  'use strict';
  var P = {
    TARGET: 2.5, SLOW: 3, JUMP: 8, RATE: 1.08,
    WAITS: [10, 20, 40, 60],
    /** what to do for a lag (s) behind the live edge, at the current rate: { seek?: true, rate } */
    decide: function (lag, rate) {
      if (!(lag >= 0)) return { rate: 1 };
      if (lag > P.JUMP) return { seek: true, rate: 1 };
      if (lag > P.SLOW) return { rate: P.RATE };
      if (rate > 1 && lag > P.TARGET) return { rate: rate };
      return { rate: 1 };
    },
    /** seconds to wait before the n-th reload in a row (0-based) */
    reloadWait: function (n) { return P.WAITS[Math.min(Math.max(0, n | 0), P.WAITS.length - 1)]; },
    /** which way to play: 'hls' (hls.js + MediaSource), 'native' (the browser's own HLS), 'iframe' (MediaMTX's page) */
    pickMode: function (env, failed) {
      failed = failed || {};
      if (env.hlsjs && env.mse && !failed.hls) return 'hls';
      if (env.native && !failed.native) return 'native';
      return 'iframe';
    },
  };
  root.NanaPlayer = P;
  if (typeof document === 'undefined' || root.NANA_PLAYER_AUTO === false) return;

  // (owner 21/12: English is the big line everywhere, Vietnamese the small one)
  var LINES = [
    ["The power is out at Nana's house… she is looking for a candle, hang on 🕯️", 'Nhà Nana đang mất điện một chút… Nana đi tìm nến, chờ xíu nha'],
    ["The wind shook Nana's antenna, the picture is coming back 📡", 'Gió to làm rung ăng-ten nhà Nana rồi, sắp có hình lại nè'],
    ['Nana is lighting the stove again, just a moment 🔥', 'Nana đang nhóm lại bếp, đợi Nana một lát nhé'],
    ['Nana is making hot tea while the lights come back ☕', 'Nana pha tách trà nóng trong lúc chờ nhà sáng lại nha'],
    ["The neighbour's cat bit through the cable, Nana is fixing it 🐈", 'Mèo nhà bên làm đứt dây điện rồi, Nana nối lại liền đây'],
    ['Hold on, Nana is dusting the screen to make it brighter ✨', 'Chờ Nana xíu, Nana đang quét bụi cho màn hình sáng hơn'],
  ];
  P.start = function (o) {
    var v = o.video, off = o.off, msg = o.msg, box = o.box, tap = o.tap;
    var name = o.path || 'nana'; // (dev stack: nana-dev, always through the brain's relay: o.proxy)
    var proxy = o.proxy === true || location.port !== '7790' || /[?&]hls=proxy\b/.test(location.search); // tunnel (ngrok): only 7790 is reachable, the brain relays /hls/*
    var host = o.hlsBase ? location.protocol + '//' + location.host + o.hlsBase // (the live page's TEST mode: /dev/hls, the dev MediaMTX through this port)
      : proxy ? location.protocol + '//' + location.host + '/hls' : location.protocol + '//' + location.hostname + ':8888';
    var src = host + '/' + name + '/index.m3u8';
    function say(l) { msg.textContent = l[0]; var b = document.createElement('div'); b.style.cssText = 'font-size:.62em;font-weight:600;opacity:.8;margin-top:.4em'; b.textContent = l[1]; msg.appendChild(b); }
    var li = Math.floor(Math.random() * LINES.length);
    say(LINES[li]);
    setInterval(function () { li = (li + 1) % LINES.length; say(LINES[li]); }, 8000);
    var hls = null, recovered = false, mode = null, failed = {}, fails = 0, reloads = 0, timer = 0, last = -1, lastAt = Date.now(), goodSince = 0, frame = null;
    function show(on) { off.classList.toggle('hide', !on); }
    function env() {
      return { hlsjs: !!(root.Hls && root.Hls.isSupported && root.Hls.isSupported()), mse: !!(root.MediaSource || root.ManagedMediaSource), native: !!v.canPlayType('application/vnd.apple.mpegurl') };
    }
    function stop() { clearTimeout(timer); if (hls) { hls.destroy(); hls = null; } v.removeAttribute('src'); }
    function fail(why, frozen) {
      if (!frozen) fails += 1;
      if (fails >= 3 && mode !== 'iframe') { failed[mode] = true; fails = 0; } // this way does not work here: the next one
      // (a frozen picture on a slow network is not a reason to change the way: only errors are)
      show(true);
      var w = P.reloadWait(reloads);
      reloads += 1;
      clearTimeout(timer);
      timer = setTimeout(load, w * 1000);
      if (root.console) console.log('[player] ' + why + ', again in ' + w + ' s');
    }
    function load() {
      stop();
      if (navigator.onLine === false) { show(true); timer = setTimeout(load, 5000); return; }
      mode = P.pickMode(env(), failed);
      if (mode === 'iframe') {
        v.style.display = 'none';
        if (!frame) { frame = document.createElement('iframe'); frame.src = host + '/' + name + '/'; frame.allow = 'autoplay; fullscreen'; frame.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0'; box.appendChild(frame); }
        show(false);
        return;
      }
      if (mode === 'hls') {
        recovered = false;
        hls = new root.Hls({ lowLatencyMode: true, liveSyncDuration: P.TARGET, liveMaxLatencyDuration: P.JUMP + 2, maxLiveSyncPlaybackRate: 1.1, backBufferLength: 10, manifestLoadingMaxRetry: 2, levelLoadingMaxRetry: 3, fragLoadingMaxRetry: 4 });
        hls.on(root.Hls.Events.ERROR, function (e, d) {
          if (!d.fatal) return;
          if (d.type === root.Hls.ErrorTypes.MEDIA_ERROR && !recovered) { recovered = true; hls.recoverMediaError(); return; }
          fail('hls.js ' + d.type + ' ' + d.details);
        });
        hls.loadSource(src); hls.attachMedia(v);
      } else {
        v.src = src;
        v.onerror = function () { fail('native hls error'); };
      }
      var p = v.play(); if (p && p.catch) p.catch(function () {});
    }
    v.addEventListener('playing', function () { show(false); fails = 0; goodSince = Date.now(); tap.classList.add('gone'); });
    tap.addEventListener('click', function () { v.play(); tap.classList.add('gone'); });
    setInterval(function () {
      if (mode === 'iframe') return;
      var now = Date.now();
      // close to live: our own catch-up over hls.js's
      if (v.seekable && v.seekable.length && !v.paused) {
        var edge = v.seekable.end(v.seekable.length - 1), lag = edge - v.currentTime, d = P.decide(lag, v.playbackRate);
        if (d.seek) v.currentTime = Math.max(0, edge - P.TARGET);
        if (v.playbackRate !== d.rate) v.playbackRate = d.rate;
      }
      if (goodSince && now - goodSince > 60000) reloads = 0; // a minute of smooth playing: the waits start over
      // a picture there but not playing (a phone that blocks autoplay): a tap, not the outage message
      if (v.paused && v.readyState >= 2) { tap.classList.remove('gone'); show(false); return; }
      if (v.currentTime !== last) { last = v.currentTime; lastAt = now; return; }
      if (!v.paused && now - lastAt > Math.max(10, P.reloadWait(reloads)) * 1000) { lastAt = now; goodSince = 0; fail('frozen picture', true); }
    }, 1000);
    if (root.Hls) load();
    else { var sc = document.createElement('script'); sc.src = '/hls.min.js'; sc.onload = load; sc.onerror = load; document.head.appendChild(sc); }
    return { mode: function () { return mode; } };
  };
})(typeof window !== 'undefined' ? window : globalThis);

/* TEST only: the songs with words of her library and one button that has her sing it at once (owner 21/12, to check a song quickly).
 * It talks to the TEST brain through the page's own /dev/feed and /dev/chat (server.js: songs, "!!sing <slug>"). */
(function () {
  if (typeof document === 'undefined') return;
  function start() {
    var test = /[?&]mode=test/.test(location.search), api = test ? '/dev' : '', at = document.getElementById('mus') || document.getElementById('tb') || document.getElementById('sw');
    if (!test || !at) return;
    var d = document.createElement('div'); d.id = 'sing'; d.style.cssText = 'display:none;gap:10px;align-items:center;margin:0 0 8px;flex-wrap:wrap';
    var s = document.createElement('select'); s.style.cssText = 'min-height:48px;min-width:240px;max-width:100%;padding:8px 12px;font-size:17px;border-radius:10px;border:2px solid #7a5230;background:#2a1f16;color:#fff';
    var b = document.createElement('button'); b.type = 'button'; b.textContent = '🎤 Hát'; b.style.cssText = 'min-height:48px;min-width:110px;padding:10px 18px;font-size:18px;border:2px solid #b25600;border-radius:10px;background:#f07c12;color:#fff;font-weight:800;cursor:pointer';
    var n = document.createElement('span'); n.style.cssText = 'color:#e8d8c0;font-size:14px'; d.appendChild(s); d.appendChild(b); d.appendChild(n); at.parentNode.insertBefore(d, at.nextSibling);
    var had = '', hold = 0, seq = 0, PART = { chorus: 'điệp khúc', v1: 'đoạn đầu', v2: 'đoạn sau' };
    function look() {
      fetch(api + '/feed?after=' + seq, { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (j) {
        if (!j || !j.songs || !j.songs.length) { d.style.display = 'none'; return; } d.style.display = 'flex'; seq = j.seq || 0; var key = JSON.stringify(j.songs);
        if (key !== had) { had = key; var was = s.value; s.textContent = ''; j.songs.forEach(function (x) { var o = document.createElement('option'); o.value = x.slug; o.textContent = x.title; s.appendChild(o); }); if (was) s.value = was; if (!s.value) s.selectedIndex = 0; }
        if (Date.now() > hold) n.textContent = j.song ? (j.song.st === 'singing' ? 'đang hát: ' : 'chuẩn bị: ') + j.song.title + (PART[j.song.part] ? ' (' + PART[j.song.part] + ')' : '') : 'bấm lại cùng bài: đoạn khác của bài';
      });
    }
    b.addEventListener('click', function () {
      if (!s.value) return; b.disabled = true; hold = Date.now() + 9000; n.textContent = 'Nana ra chỗ hát, vài giây nữa thấy…';
      fetch(api + '/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ from: 'owner', text: '!!sing ' + s.value }) }).then(function (r) { return r.json(); }).then(function (j) { if (!j.ok) n.textContent = 'chưa hát được: ' + (j.err || 'lỗi'); }).catch(function () { n.textContent = 'lỗi, thử lại'; }).then(function () { setTimeout(function () { b.disabled = false; }, 2500); });
    });
    look(); setInterval(look, 3000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

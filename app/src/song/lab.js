/** The song show without a brain (lab, the offline render): ?song=<slug>&part=chorus&place=porch&style=&opening=&palette=&seed=&for=Tom&why=for his birthday&crowd=6 (&songs=<base url>). */
export function songLab({ Q, song, visitors, stage }) {
  const want = {}; for (const k of ['part', 'place', 'style', 'opening', 'palette', 'company', 'mood']) if (Q.get(k)) want[k] = Q.get(k); if (Q.has('outfit')) want.outfit = Q.get('outfit') || null; want.seed = Number(Q.get('seed')) || 1;
  const n = Math.min(30, Number(Q.get('crowd')) || 0); const name = Q.get('for') || ''; const off = Q.get('offline') === '1';
  const go = () => { const first = visitors.list[0]; if (name && first) first.name = name; song.run({ op: 'song', action: 'prepare', now: off, url: `${Q.get('songs') || '/songs'}/${Q.get('song')}`, show: want, for: name || undefined, forId: first ? first.id : null, why: Q.get('why') ? { en: Q.get('why') } : undefined }, (ok, why) => { console.info(`[song] lab ready: ${ok ? 'ok' : why}`); window.__songReady = ok ? 1 : -1; if (ok && !off) song.run({ op: 'song', action: 'start' }, () => {}); }); };
  // (offline: everybody let in at the gate first, then put at once where they will stand)
  window.__songGo = () => { const i = setInterval(() => { if (visitors.list.some((v) => v.queued)) return; clearInterval(i); for (const v of visitors.list) { v.tok += 1; v.nana.stopWalk(); v.phase = 'stay'; v.busy = false; } go(); }, 100); };
  if (n) visitors.fake(n);
  void stage; if (!off) setTimeout(go, n ? 9000 : 2500);
}

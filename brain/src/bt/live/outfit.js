// (lively-1, owner 20/12: "she dresses for the weather, and sometimes viewers vote") her outfit: the whole set {hat, scarf,
// coat}, given to the layer's wear state (bt/perform.js Wear: the page's items, a viewer's choice over it) when it changes. Rules (bt-live.json outfit): cold (the season, the real
// month or snow) -> a wool hat and a scarf; sun in the daytime -> the straw hat; a holiday -> the red holiday hat and a
// red scarf; a job in the rain with rainGear (bt-jobs.json) -> the raincoat while it runs. A viewers' vote (a poll option
// with wear: {hat?, scarf?}) holds for the rest of the live day (the raincoat still comes with the rain). No model call.
import { liveDate } from './flavour.js';
import { itemsOf } from '../perform.js';

export class Outfit {
  constructor(live) {
    this.live = live; this.L = live.L;
    this.S = live.data.outfit || {};
    this.sent = null;   // the last set sent (JSON)
    this.voted = null;  // { date, hat?, scarf? }
  }

  cold() {
    const L = this.L;
    const month = Number(liveDate(L.now()).slice(5, 7));
    return L.weatherIs('snow') || (this.S.coldSeasons || ['winter']).includes(L.season?.()) || (this.S.coldMonths || []).includes(month);
  }

  /** the set she should wear now */
  want(now = this.L.now()) {
    const L = this.L; const S = this.S;
    const h = L.hour();
    const day = h >= (S.dayHours?.[0] ?? 6) && h < (S.dayHours?.[1] ?? 18);
    const set = { hat: 'none', scarf: 'none', coat: 'none' };
    const cold = this.cold();
    if (cold) { set.hat = 'wool'; set.scarf = S.coldScarf || 'red'; }
    const sunny = L.weatherIs('clear') && !L.foggy() && day && !L.night();
    if (!cold && sunny) set.hat = 'straw'; // (the whole sunny daytime: not on and off at every job)
    if ((L.live.holidays?.active?.() || []).length && L.live.on('holidays')) { set.hat = 'holiday'; set.scarf = 'red'; }
    const v = this.voted?.date === liveDate(now) ? this.voted : null;
    if (v?.scarf) set.scarf = v.scarf;
    if (v?.hat && day) set.hat = v.hat;
    const out = L.sideInst?.request ? L.side.request[0] : null; // (a viewer sent her out in the rain: director.js onPlace)
    if ((L.job?.rainGear || out?.rainGear) && L.raining()) set.coat = 'raincoat';
    if (L.asleep()) { set.hat = 'none'; set.coat = 'none'; } // (in bed)
    return set;
  }

  /** a viewers' vote: {hat?, scarf?} for the rest of the live day */
  vote(w, now) {
    const date = liveDate(now);
    const v = this.voted?.date === date ? this.voted : { date };
    if (w?.hat) v.hat = String(w.hat);
    if (w?.scarf) v.scarf = String(w.scarf);
    this.voted = v;
    this.step(now);
  }

  step(now) {
    const set = this.want(now);
    const k = JSON.stringify(set);
    if (k === this.sent) return;
    this.sent = k;
    // (owner 20/12) the page's items: the layer's one wear state (bt/perform.js Wear) sends them; a viewer's choice wins
    if (this.L.wear) this.L.wear.setAuto(itemsOf(set));
  }

  onHello(now) { this.sent = null; this.step(now); }
}

// Nana Live's own day clock (copied idea from the game's shared/world-clock.ts, no game import): the four phases of a
// day as shares of it, for the film grade. The live app sets the hour itself (stage.setTimeOfDay), so `nowHour` is a
// plain value the app writes, not a server clock.
const LIST = [{ id: 'morning', minutes: 20 }, { id: 'afternoon', minutes: 20 }, { id: 'evening', minutes: 20 }, { id: 'night', minutes: 30 }];
const total = LIST.reduce((s, p) => s + p.minutes, 0);
let at = 0;
export const PHASES = Object.freeze(LIST.map((p) => { const start = at; at += p.minutes / total; return Object.freeze({ id: p.id, minutes: p.minutes, start, end: at }); }));

/**
 * The donation ops' lists and checks, pure (node tests, the brain's list stage/data/perform.json): ./perform-v2.js runs them.
 */
import { DANCES, DANCE_IDS } from '../../stage/src/nana/dances.js';
import { WARDROBE, isWearItem } from '../../stage/src/nana/wardrobe.js';

export const FX_KINDS = ['hearts', 'confetti', 'sparkles', 'fireworks'];
// seconds when the op gives none, and the bounds
export const FX_SEC = { hearts: 6, confetti: 5, sparkles: 6, fireworks: 12 };
export const FX_SEC_MIN = 2, FX_SEC_MAX = 30;
export const fxSec = (kind, sec) => { const s = Number(sec); return Number.isFinite(s) && s > 0 ? Math.min(FX_SEC_MAX, Math.max(FX_SEC_MIN, s)) : FX_SEC[kind]; };

export const PERFORM_OPS = ['fx', 'dance', 'wear'];
/** (live check 20/12: one outfit change is 3 wear ops, one a slot: 3 smoke puffs on top of each other) the ops of one change
 *  come together: one puff for all that come within WEAR_PUFF_GAP_MS of the last puff. -> true: puff now */
export const WEAR_PUFF_GAP_MS = 1500;
export const wearPuffDue = (lastAt, now, gap = WEAR_PUFF_GAP_MS) => !(Number.isFinite(lastAt) && now - lastAt >= 0 && now - lastAt < gap);
export const DANCE_SEC_MIN = 4, DANCE_SEC_MAX = 45;

/** Check an op's args (pure: the test runs it). -> { ok, args } | { ok: false, why } */
export function parsePerform(raw) {
  const op = raw && raw.op;
  if (op === 'fx') {
    if (!FX_KINDS.includes(raw.kind)) return { ok: false, why: `fx kind: ${FX_KINDS.join('|')}` };
    return { ok: true, args: { kind: raw.kind, sec: fxSec(raw.kind, raw.sec) } };
  }
  if (op === 'dance') {
    // the brain's wire: {t:'cmd', id: <the command's own id>, op:'dance', dance?: <dance id>}; the lab / older form {op, id: <dance id>} still works
    const want = raw.t === 'cmd' ? raw.dance : (raw.dance ?? raw.id);
    const id = want == null || want === '' || want === 'random' ? null : String(want).replace(/^dance_/, '');
    if (id && !DANCE_IDS.includes(id)) return { ok: false, why: `dance id: ${DANCE_IDS.join('|')}` };
    const s = Number(raw.sec);
    return { ok: true, args: { id, sec: Number.isFinite(s) && s > 0 ? Math.min(DANCE_SEC_MAX, Math.max(DANCE_SEC_MIN, s)) : null } };
  }
  if (op === 'wear') {
    const item = raw.item == null ? null : String(raw.item);
    if (!isWearItem(item)) return { ok: false, why: `no item "${item}"` };
    const slot = ['hat', 'neck', 'outfit'].includes(raw.slot) ? raw.slot : null;
    return { ok: true, args: { item, slot } };
  }
  return { ok: false, why: 'not a perform op' };
}


/** What the brain may send (stage/data/perform.json is this, written out; app/test/perform-v2.test.js keeps them equal). */
export function performList() {
  return {
    _doc: 'Donation ops the live page runs (app/src/perform-v2.js). fx {op:"fx", kind, sec?}; dance {op:"dance", id? (none or "random": one not danced last, never "pets" by chance), sec? (default: one round)}; wear {op:"wear", item (null | "default": all off), slot? (with item null: only that slot off)}. An outfit brings its hat / scarf ("with").',
    fx: FX_KINDS.map((kind) => ({ kind, sec: FX_SEC[kind] })), fxSec: [FX_SEC_MIN, FX_SEC_MAX],
    dances: DANCES.map(({ id, vi, en, sec, cam, pets }) => ({ id, vi, en, sec, cam, ...(pets ? { pets } : {}) })), danceSec: [DANCE_SEC_MIN, DANCE_SEC_MAX],
    wardrobe: WARDROBE,
  };
}

/**
 * The resident bridge's pure rules (server/src/resident/bridge.js is the socket.io namespace /resident; the brain program
 * is the client; messages are the v1 JSON of MSG.RESIDENT: { t: 'cmd', id, op, … } in, { t: 'event' | 'state', … } out).
 * No sockets, no game state: tested in shared/__tests__/resident-bridge.test.ts. Moved and adapted from the live view's
 * client/src/game/live-view/bridge-rules.js (step 3b deletes that copy). Numbers: game-data `resident`.
 * What may come in (a message read safely, its op, each field checked, an `ok:false` reason for the `done` event) and
 * the token bucket that holds a flooding brain back.
 */
import gameData from './game-data.ts';

export interface ResidentData {
  sayMax: number; nameMax: number; chatFromMax: number; chatRate: { perSec: number; burst: number };
  actSec: { min: number; max: number; dflt: number }; faceSec: { min: number; max: number };
  acts: string[]; postures: string[]; cams: string[]; moods: string[]; thingKinds: string[]; rate: { perSec: number; burst: number };
}
const R = (): ResidentData => (gameData as unknown as { resident: ResidentData }).resident;

export const FACE_NAMES: readonly string[] = Object.freeze(['neutral', 'happy', 'angry', 'sad', 'love', 'scared', 'sleepy']);
export const OPS: readonly string[] = Object.freeze(['say', 'act', 'goto', 'face', 'activity', 'music', 'body', 'chatEcho', 'presence']);
const MSG_MAX = 8000; // a message whose JSON is longer than this is bad

const HIDDEN = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]/g;
/** One line of text, no control or hidden characters, at most `max` characters (shown as text only, never HTML). */
export function cleanText(text: unknown, max: number = R().sayMax): string {
  if (typeof text !== 'string') return '';
  const flat = text.replace(HIDDEN, ' ').replace(/\s+/g, ' ').trim();
  return Array.from(flat).slice(0, max).join('').trim();
}

export type Parsed = { kind: 'cmd'; id: string | number; op: string; raw: Record<string, unknown> } | { kind: 'ignore' } | { kind: 'bad'; why: string };

/** A message from the brain (a JSON text or an already parsed object), read safely. */
export function parseMessage(raw: unknown): Parsed {
  let m: unknown = raw;
  if (typeof raw === 'string') {
    if (raw.length > MSG_MAX) return { kind: 'bad', why: 'too long' };
    try { m = JSON.parse(raw); } catch { return { kind: 'bad', why: 'not json' }; }
  } else if (raw && typeof raw === 'object') {
    let n = 0;
    try { n = JSON.stringify(raw).length; } catch { return { kind: 'bad', why: 'not json' }; }
    if (n > MSG_MAX) return { kind: 'bad', why: 'too long' };
  } else return { kind: 'bad', why: 'not text' };
  if (!m || typeof m !== 'object' || Array.isArray(m)) return { kind: 'bad', why: 'not an object' };
  const o = m as Record<string, unknown>;
  if (o.t !== 'cmd') return { kind: 'ignore' };
  const id = o.id;
  const idOk = (typeof id === 'string' && id.length > 0 && id.length <= 64) || (typeof id === 'number' && Number.isFinite(id));
  if (!idOk) return { kind: 'bad', why: 'no id' };
  return { kind: 'cmd', id: id as string | number, op: typeof o.op === 'string' ? o.op : '', raw: o };
}

const NAME = /^[A-Za-z0-9_]{1,40}$/; // a spot (homestead ids are camelCase) or an act: letters, digits, _; at most nameMax
const num = (v: unknown, lo: number, hi: number, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const nameOk = (v: unknown): v is string => typeof v === 'string' && v.length <= R().nameMax && NAME.test(v);

export type Checked = { ok: true; args: Record<string, unknown> } | { ok: false; why: string };

/** A command's fields checked. Anything wrong → a `why` for the `done` event. */
export function checkCmd(op: string, c: Record<string, unknown>): Checked {
  const D = R();
  switch (op) {
    case 'say': { const text = cleanText(c.text, D.sayMax); return text ? { ok: true, args: { text } } : { ok: false, why: 'no text' }; }
    case 'act':
      if (!nameOk(c.name)) return { ok: false, why: 'bad act name' };
      if (!D.acts.includes(c.name) && !D.postures.includes(c.name)) return { ok: false, why: 'unknown act' };
      return { ok: true, args: { name: c.name, sec: num(c.sec, D.actSec.min, D.actSec.max, D.actSec.dflt) } };
    case 'goto': return nameOk(c.spot) ? { ok: true, args: { spot: c.spot } } : { ok: false, why: 'bad spot' };
    case 'face':
      return typeof c.name === 'string' && FACE_NAMES.includes(c.name)
        ? { ok: true, args: { name: c.name, sec: c.sec == null ? 0 : num(c.sec, D.faceSec.min, D.faceSec.max, 0) } }
        : { ok: false, why: 'unknown face' };
    case 'activity': { // + a soft hint for the camera: `cam` (a shot id) and `mood`; a wrong one is dropped, never an error
      if (typeof c.text !== 'string') return { ok: false, why: 'no text' };
      const args: Record<string, unknown> = { text: cleanText(c.text, 200) };
      if (typeof c.cam === 'string' && D.cams.includes(c.cam)) args.cam = c.cam;
      if (typeof c.mood === 'string' && D.moods.includes(c.mood)) args.mood = c.mood;
      return { ok: true, args };
    }
    case 'music': {
      if (c.url == null) return { ok: true, args: { url: null, title: '', volume: 0 } };
      if (typeof c.url !== 'string' || c.url.length > 400 || !/^https?:\/\/[^\s]+$/i.test(c.url)) return { ok: false, why: 'bad url' };
      return { ok: true, args: { url: c.url, title: cleanText(c.title, 120), volume: num(c.volume, 0, 1, 0.6) } };
    }
    case 'body':
    case 'presence': return typeof c.on === 'boolean' ? { ok: true, args: { on: c.on } } : { ok: false, why: 'on must be true or false' };
    case 'chatEcho': {
      const text = cleanText(c.text, 300);
      return text ? { ok: true, args: { name: cleanText(c.name, 40), text } } : { ok: false, why: 'no text' };
    }
    default: return { ok: false, why: 'unknown op' };
  }
}

/**
 * A line typed in the camera page's chat box (C→S on the main namespace, { t: 'event', kind: 'chat', from, text }), checked:
 * one line ≤ sayMax, the sender's name ≤ chatFromMax. null = not a chat line or empty (dropped).
 */
export function checkChat(m: unknown): { from: string; text: string } | null {
  if (!m || typeof m !== 'object' || Array.isArray(m)) return null;
  const o = m as Record<string, unknown>;
  if (o.t !== 'event' || o.kind !== 'chat') return null;
  const text = cleanText(o.text, R().sayMax);
  return text ? { from: cleanText(o.from, R().chatFromMax), text } : null;
}

/** A token bucket: `allow(nowMs)` is false past `perSec` commands a second (a burst of `burst` first). */
export function makeLimiter(perSec: number = R().rate.perSec, burst: number = R().rate.burst) {
  let tokens = burst, at: number | null = null;
  return {
    allow(nowMs: number): boolean {
      if (at != null) tokens = Math.min(burst, tokens + Math.max(0, nowMs - at) / 1000 * perSec);
      at = nowMs;
      if (tokens < 1) return false;
      tokens -= 1;
      return true;
    },
  };
}

// (twitch-chat) What the chat readers of the platforms share (youtube-chat.js, twitch-chat.js): a viewer's stable id (the
// platform's user id, hashed: short, not the id itself), the display names (two people with one name: the second gets a
// short mark, so the brain's per-viewer memory does not mix them), and the chat event the brain takes, exactly like the
// owner's :7790 box (protocol.js parseTabMessage: cut, checked; src = the platform).
import crypto from 'node:crypto';
import { parseTabMessage } from './protocol.js';

/** 'yt' + 'UC…' -> 'yt-<16 hex>' (null without an id) */
export const platformUid = (prefix, id) => (id ? `${prefix}-${crypto.createHash('sha256').update(String(id)).digest('hex').slice(0, 16)}` : null);

/** a display name per person: the first one with a name keeps it, another person with the same name gets " ·xx" */
export class NameBook {
  constructor() { this.names = new Map(); } // lower-case name -> uid
  nameFor(display, uid) {
    const base = String(display || 'Khách').replace(/\s+/g, ' ').trim().slice(0, 30) || 'Khách';
    const owner = this.names.get(base.toLowerCase());
    if (!owner || !uid) { if (uid && !owner) this.names.set(base.toLowerCase(), uid); return base; }
    if (owner === uid) return base;
    return `${base} ·${uid.slice(uid.indexOf('-') + 1, uid.indexOf('-') + 3)}`;
  }
}

/** a viewer's line -> the brain's chat event (or null when it is not a valid one) */
export function chatEvent({ from, text, src, uid = null, lang = null, isOwner = false, isModerator = false }) {
  const p = parseTabMessage({ t: 'event', kind: 'chat', from, text, src, lang, uid, isOwner, isModerator });
  return p.ok ? p.msg : null;
}

/** a gift -> the brain's donate event (or null) */
export function donateEvent({ from, amount, currency, text, src, lang = '' }) {
  const p = parseTabMessage({ t: 'event', kind: 'donate', from, amount, currency, text, src, lang });
  return p.ok ? p.msg : null;
}

/**
 * The page's line to the brain: socket.io namespace /page of this page's own server (../server.js), which relays to and
 * from the brain (namespace /resident, the same v1 messages the game server spoke). One page is the body at a time: a newer
 * page takes over and the old one is told `replaced` (it stops answering and does not reconnect).
 *   connectLink({ onCmd(cmd), onOpen() }) → { send(msg), up() }
 */
import { io } from 'socket.io-client';

export function connectLink({ onCmd, onOpen }) {
  const sock = io('/page', { transports: ['websocket'], reconnection: true, reconnectionDelay: 1000, reconnectionDelayMax: 10000 });
  let replaced = false;
  sock.on('connect', () => { if (!replaced && onOpen) onOpen(); });
  sock.on('resident', (m) => {
    if (replaced) return;
    if (m && m.t === 'replaced') { replaced = true; sock.disconnect(); console.warn('[nana] another page is the body now'); return; }
    if (m && m.t === 'brain') { if (onOpen) onOpen(); return; } // (a brain (re)connected: it wants hello + the full state)
    try { onCmd(m); } catch (e) { console.error('[nana] cmd:', e); }
  });
  return {
    send(msg) { if (sock.connected && !replaced) sock.emit('resident', msg); },
    up: () => sock.connected && !replaced,
  };
}

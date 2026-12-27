// Rooms between real phones, over public Nostr relays. Every message is sealed (AES-GCM, the phone's own) with a key made from the room code and
// sent through all the relays at once; the first copy to arrive counts. Phones never talk to each other directly, so a
// room works wherever the internet does and no player sees another's address.
import { schnorr, sha256, bytesToHex as hex, utf8ToBytes as utf, randomBytes } from '../vendor/noble.min.js';

const KIND = 21077, APP = 'room/2|';                                      // an ephemeral kind: relays pass it on and keep nothing
const RELAYS = ['bucket.coracle.social', 'nostr.overmind.lol', 'nos.lol', 'fanfares.nostr1.com', 'relay.snort.social', 'relay.primal.net'].map((h) => 'wss://' + h);
const b64 = (u8) => btoa(String.fromCharCode(...u8)), un64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export const createOpen = ({ Socket, urls = RELAYS, beat = 8000, gone = 26000, retry = 1500, wait = 10000 }) => async (code, { low = false } = {}) => {
  const topic = hex(sha256(utf(APP + 'topic|' + code))).slice(0, 32), key = await crypto.subtle.importKey('raw', sha256(utf(APP + 'key|' + code)), 'AES-GCM', false, ['encrypt', 'decrypt']);
  let secret, pubkey, tries = 0; do { secret = schnorr.utils.randomSecretKey(); pubkey = hex(schnorr.getPublicKey(secret)); } while (low && !pubkey.startsWith('00') && ++tries < 1500);   // the lowest id is the host
  const self = pubkey.slice(0, 16);
  const on = new Map(), socks = new Map(), here = new Map(), latest = new Map(), had = new Set(); let seq = 0, queue = Promise.resolve(), closed = false, muted = false, tick = Date.now(), ready;
  const tell = (type, data, from) => { for (const fn of on.get(type) ?? []) fn(data, from); };
  const inTurn = (fn) => { queue = queue.then(fn).catch(() => {}); };           // sealing takes a moment: everything leaves and arrives in order
  const send = (type, data, to) => { if (muted) return; const text = utf(JSON.stringify([type, data ?? 0, to ?? '', ++seq])); inTurn(() => post(text)); };
  async function post(plain) {
    const iv = randomBytes(12), sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain)), content = b64(iv) + b64(sealed);
    const e = { pubkey, created_at: Math.floor(Date.now() / 1000), kind: KIND, tags: [['t', topic]], content }, id = sha256(utf(JSON.stringify([0, e.pubkey, e.created_at, e.kind, e.tags, e.content])));
    const text = JSON.stringify(['EVENT', { ...e, id: hex(id), sig: hex(schnorr.sign(id, secret)) }]); for (const s of socks.values()) if (s.live) try { s.send(text); } catch { /* it will come back */ }
  }
  async function hear(text) {
    let from, m; try { const d = JSON.parse(text); if (d[0] !== 'EVENT') return; const e = d[2]; from = String(e.pubkey).slice(0, 16); if (from === self || had.has(e.id)) return; if (e.content.length > 16000) return;
      m = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(e.content.slice(0, 16)) }, key, un64(e.content.slice(16))))); had.add(e.id); if (had.size > 2000) had.delete(had.values().next().value); } catch { return; }
    const [type, data, to, n] = m; if (to && to !== self) return;
    const slot = from + type; if (!(n > (latest.get(slot) ?? 0))) return; latest.set(slot, n);     // an older picture that took a slower way
    if (type === '+bye') { if (here.delete(from)) tell('peers'); return; }
    const known = here.has(from); here.set(from, Date.now()); if (!known) { send('+in', 0, from); tell('peers'); } if (type[0] !== '+') tell(type, data, from);
  }
  function dial(url, pause = retry) {
    if (closed) return; let s; try { s = new Socket(url); } catch { return; } socks.set(url, s);
    s.onopen = () => { if (closed) return s.close(); s.live = true; pause = retry; s.send(JSON.stringify(['REQ', 'r', { kinds: [KIND], '#t': [topic], since: Math.floor(Date.now() / 1000) - 5 }])); send('+in'); ready?.(); };
    s.onmessage = (m) => { inTurn(() => closed || hear(m.data)); }; s.onerror = () => {};
    s.onclose = () => { if (closed || socks.get(url) !== s) return; socks.delete(url); setTimeout(() => dial(url, Math.min(pause * 2, 20000)), pause); };
  }
  function pulse() {
    const t = Date.now(); if (t - tick > beat * 1.5) for (const p of here.keys()) here.set(p, t);   // it was this phone that slept, not the others
    tick = t; let left = false; for (const [p, at] of here) if (t - at > gone) { here.delete(p); left = true; }
    send('+in'); tell('beat'); if (left) tell('peers');
  }
  const close = () => { if (closed) return; send('+bye'); closed = true; clearInterval(timer); globalThis.removeEventListener?.('pagehide', close); for (const s of socks.values()) setTimeout(() => s.close(), 50); };
  const timer = setInterval(pulse, beat); globalThis.addEventListener?.('pagehide', close);
  await new Promise((yes, no) => { const t = setTimeout(() => { close(); no(new Error('no relay answered')); }, wait); ready = () => { clearTimeout(t); ready = null; yes(); }; for (const u of urls) dial(u); });
  setTimeout(() => tell('peers'));
  return { self, peers: () => [...here.keys()], send, on: (type, fn) => { on.set(type, [...(on.get(type) ?? []), fn]); }, close, mute: () => { muted = true; } };
};
export const open = (code, how) => createOpen({ Socket: WebSocket })(code, how);

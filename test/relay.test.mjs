import test from 'node:test';
import assert from 'node:assert/strict';
import { createOpen } from '../www/js/net/relay.js';
import { createRoom, V } from '../www/js/room.js';

const LEVEL = { letters: 'TACRS', words: [['CAT', 0, 0, 0], ['CAR', 0, 0, 1], ['TAR', 2, 0, 1], ['RAT', 2, 2, 0]] }, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// pretend relays: they pass events on to whoever asked for the topic, and lose some on the way
function world({ urls = ['a', 'b'], lose = 0, dead = [] } = {}) {
  const socks = new Set(), seen = []; let n = 0;
  class Sock {
    constructor(url) { this.url = url; this.subs = null; setTimeout(() => { if (dead.includes(url)) return this.onclose?.(); this.up = true; socks.add(this); this.onopen?.(); }, 1); }
    send(text) { const [kind, a, b] = JSON.parse(text); if (kind === 'REQ') this.topic = b['#t'][0]; if (kind !== 'EVENT') return; seen.push(a);
      for (const s of socks) if (s.url === this.url && s.topic === a.tags[0][1]) { if (lose && ((n = n * 1103515245 + 12345 & 0x7fffffff) >> 8) % lose === 0) continue; setTimeout(() => s.up && s.onmessage?.({ data: JSON.stringify(['EVENT', 'r', a]) }), 1); } }
    close() { if (!this.up) return; this.up = false; socks.delete(this); this.onclose?.(); }
  }
  const open = createOpen({ Socket: Sock, urls, beat: 40, gone: 160, retry: 10 });
  return { open, seen, socks, drop: () => { for (const s of [...socks]) s.close(); }, room: async (code, name) => { const link = await open(code), r = createRoom(link, { now: Date.now, isWord: (w) => w.length === 3, me: { name, piece: '' } }); r.link = link; return r; } };
}
const until = async (ok, ms = 3000) => { for (const t = Date.now(); Date.now() - t < ms; await sleep(5)) if (ok()) return; assert.fail('never happened: ' + ok); };

test('two phones meet over the relays, share a board, and a goodbye is heard at once', async () => {
  const w = world(), a = await w.room('KLMN', 1), b = await w.room('KLMN', 2), other = await w.room('ZZZZ', 3); await until(() => a.state.players.length === 2 && b.state.players.length === 2); assert.equal(other.state.players.length, 1, 'another code is another room');
  const host = a.state.host === a.state.self ? a : b, guest = host === a ? b : a; host.setMode('together'); host.start(LEVEL); await until(() => guest.state.phase === 'play'); guest.found('CAT'); await until(() => host.state.words.has('CAT'));
  b.leave(); await until(() => a.state.players.filter((p) => !p.left).length === 1, 100); a.leave(); other.leave();
});
test('what a relay passes on can not be read, and carries no name', async () => {
  const w = world(), a = await w.room('KLMN', 1), b = await w.room('KLMN', 2); await until(() => b.state.players.length === 2); assert.ok(w.seen.length > 2); for (const e of w.seen) { assert.doesNotMatch(JSON.stringify(e), /KLMN|piece|"hi"|lily|word/i); assert.match(e.sig, /^[0-9a-f]{128}$/); } a.leave(); b.leave();
});
test('lost messages heal: everyone still ends on the same board', async () => {
  const w = world({ urls: ['a'], lose: 3 }), rooms = [await w.room('KLMN', 1), await w.room('KLMN', 2), await w.room('KLMN', 3)]; await until(() => rooms.every((r) => r.state.players.length === 3));
  const host = rooms.find((r) => r.state.host === r.state.self); await until(() => !host.state.blocked); host.setMode('together'); assert.equal(host.start(LEVEL), true); await until(() => rooms.every((r) => r.state.phase === 'play')); ['CAT', 'CAR', 'TAR', 'RAT'].forEach((x, i) => rooms[i % 3].found(x)); await until(() => rooms.every((r) => r.state.phase === 'done')); rooms.forEach((r) => r.leave());
});
test('a phone that falls silent is let go; dropped connections come back', async () => {
  const w = world(), a = await w.room('KLMN', 1), b = await w.room('KLMN', 2); await until(() => a.state.players.length === 2); w.drop(); await sleep(60); await until(() => w.socks.size === 4); a.setMode('race'); assert.equal(a.state.players.length, 2);
  b.link.mute(); await until(() => a.state.players.length === 1); a.leave(); b.leave();
});
test('one dead relay does not matter; with none at all the room does not open', async () => {
  const w = world({ dead: ['a'] }), a = await w.room('KLMN', 1), b = await w.room('KLMN', 2); await until(() => a.state.players.length === 2); a.leave(); b.leave();
  await assert.rejects(createOpen({ Socket: class { constructor() { setTimeout(() => this.onclose?.()); } close() {} }, urls: ['a'], wait: 60, retry: 10 })('KLMN'));
});
test("messages are sealed with the phone's own AES, not with a cipher the app brings along", async (t) => {
  const w = world(), a = await w.room('KLMN', 1), b = await w.room('KLMN', 2); t.after(() => { a.leave(); b.leave(); }); await until(() => b.state.players.length === 2);
  const { createHash, webcrypto } = await import('node:crypto'), { readFileSync } = await import('node:fs'), key = await webcrypto.subtle.importKey('raw', createHash('sha256').update('room/2|key|KLMN').digest(), 'AES-GCM', false, ['decrypt']);
  const raw = Buffer.from(w.seen[0].content, 'base64'), text = Buffer.from(await webcrypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.subarray(0, 12) }, key, raw.subarray(12))).toString(); assert.equal(JSON.parse(text).length, 4);
  assert.doesNotMatch(readFileSync(new URL('../tools/noble.js', import.meta.url), 'utf8'), /cipher/);
});
test('a browser asks for a low id, so it is the host and can pick a board it has', async () => {
  const w = world(); let a = await w.open('KLMN', { low: true }); if (!a.self.startsWith('00')) { a.close(); a = await w.open('KLMN', { low: true }); }   // 1,500 tries miss about once in 350
  const b = await w.open('KLMN'), ids = [a.self, b.self]; a.close(); b.close(); assert.match(ids[0], /^00/); assert.equal(ids[1].length, 16);
});

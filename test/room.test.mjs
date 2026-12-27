import test from 'node:test';
import assert from 'node:assert/strict';
import { createRoom, NAMES, newCode, cleanCode, V, okLevel } from '../www/js/room.js';
import { createFake } from '../www/js/net/fake.js';

const LEVEL = { letters: 'TACRS', words: [['CAT', 0, 0, 0], ['CAR', 0, 0, 1], ['TAR', 2, 0, 1], ['RAT', 2, 2, 0]] }, REAL = new Set(['CAT', 'CAR', 'TAR', 'RAT', 'ACT', 'ARC']);
function table(ids, { v = {} } = {}) {
  const net = createFake(); let t = 0; const rooms = {};
  const join = (id) => (rooms[id] = createRoom(net.open('KLMN', id), { now: () => t, isWord: (w) => REAL.has(w), me: { name: id.charCodeAt(0) % 32, piece: 'place-1-1' }, v: v[id] ?? V }));
  for (const id of ids) join(id); net.flush(); return { net, rooms, join, pass: (ms) => { t += ms; } };
}
const words = (r) => [...r.state.words].map(([w, by]) => w + by).sort();

test('everyone sees everyone, and the lowest id is the host', () => {
  const { net, rooms: { a, b, c } } = table(['b', 'a', 'c']);
  for (const r of [a, b, c]) { assert.equal(r.state.host, 'a'); assert.deepEqual(r.state.players.map((p) => p.id), ['a', 'b', 'c']); }
  a.setMode('race'); net.flush(); assert.equal(c.state.mode, 'race'); b.setMode('together'); net.flush(); assert.equal(c.state.mode, 'race', 'only the host chooses');
  a.leave(); net.flush(); assert.equal(b.state.host, 'b'); assert.equal(c.state.host, 'b'); assert.equal(c.state.players.length, 2);
});
test('start needs 2 players, the host, and the same version on every phone', () => {
  const one = table(['a']); assert.equal(one.rooms.a.state.blocked, 'alone'); assert.equal(one.rooms.a.start(LEVEL), false);
  const two = table(['a', 'b']); assert.equal(two.rooms.b.start(LEVEL), false); assert.equal(two.rooms.a.state.blocked, null);
  const old = table(['a', 'b'], { v: { b: V + 1 } }); assert.equal(old.rooms.a.state.blocked, 'version'); assert.equal(old.rooms.b.state.blocked, 'version'); assert.equal(old.rooms.a.start(LEVEL), false);
});
test('Together: one board, each word with its finder, and it ends for everyone at once', () => {
  const { net, rooms: { a, b } } = table(['a', 'b']); a.setMode('together'); assert.equal(a.start(LEVEL), true); net.flush();
  assert.equal(b.state.phase, 'play'); assert.deepEqual(b.state.level, LEVEL);
  a.found('CAT'); b.found('RAT'); net.flush(); assert.deepEqual(words(a), ['CATa', 'RATb']); assert.deepEqual(words(b), words(a));
  b.tool(['0,1', '0,2']); net.flush(); assert.equal(a.state.phase, 'play'); assert.ok(a.state.open.has('0,1')); assert.equal(a.state.open.get('0,1'), 'b');
  a.found('TAR'); net.flush(); assert.equal(a.state.phase, 'done'); assert.equal(b.state.phase, 'done'); assert.deepEqual(b.state.players.map((p) => p.n), [2, 1]);
});
test('Together comes back into one after the link is cut, even when both found the same word', () => {
  const { net, rooms: { a, b, c } } = table(['a', 'b', 'c']); a.setMode('together'); a.start(LEVEL); net.flush();
  net.cut('a', 'b'); net.cut('a', 'c'); net.flush(); assert.equal(b.state.host, 'b'); a.found('CAT'); b.found('CAT'); c.found('CAR'); net.flush(); assert.notDeepEqual(words(a), words(b));
  net.heal(); net.flush(); for (const r of [a, b, c]) assert.deepEqual(words(r), ['CARc', 'CATa']);
});
test('the host may leave in the middle: the round goes on', () => {
  const { net, rooms: { a, b, c } } = table(['a', 'b', 'c']); a.setMode('race'); a.start(LEVEL); net.flush(); a.found('CAT'); net.flush(); a.leave(); net.flush();
  for (const w of ['CAT', 'CAR', 'TAR', 'RAT']) { b.found(w); c.found(w); } net.flush(); assert.equal(b.state.phase, 'done'); assert.deepEqual(b.state.ranks.map((r) => [r.id, r.left]), [['b', false], ['c', false], ['a', true]]);
  b.back(); c.back(); net.flush(); assert.equal(b.start(LEVEL), true); net.flush(); assert.equal(c.state.phase, 'play'); assert.equal(c.state.players.length, 2, 'a new round forgets who left');
});
test('somebody who joins late gets the board, the words so far and the clock', () => {
  const g = table(['b', 'c']); g.rooms.b.setMode('together'); g.rooms.b.start(LEVEL); g.net.flush(); g.rooms.c.found('RAT'); g.net.flush();
  const a = g.join('a'); g.net.flush(); assert.equal(a.state.phase, 'play'); assert.deepEqual(words(a), ['RATc']); assert.equal(a.state.host, 'a');
  const r = table(['b', 'c']); r.rooms.b.setMode('race'); r.rooms.b.start(LEVEL); r.net.flush(); r.pass(40000); const d = r.join('d'); r.net.flush(); assert.equal(d.state.elapsed(), 40000); assert.equal(d.state.words.size, 0);
});
test('Race ranks by time, and each tool adds 15 seconds', () => {
  const { net, rooms: { a, b }, pass } = table(['a', 'b']); a.setMode('race'); a.start(LEVEL); net.flush();
  pass(20000); a.tool(['1,0']); for (const w of ['CAT', 'CAR', 'TAR']) a.found(w); net.flush(); assert.equal(a.state.phase, 'play'); a.found('RAT'); net.flush(); assert.equal(a.state.phase, 'done'); assert.equal(b.state.phase, 'play'); assert.equal(b.state.words.size, 0, 'a race keeps each board to itself');
  pass(10000); for (const w of ['CAT', 'CAR', 'TAR', 'RAT']) b.found(w); net.flush();
  for (const r of [a, b]) assert.deepEqual(r.state.ranks.map((x) => [x.id, x.ms]), [['b', 30000], ['a', 35000]]);
});
test('a word finished by its crossings counts, in a race too', () => {
  const { net, rooms: { a, b } } = table(['a', 'b']); a.setMode('race'); a.start(LEVEL); net.flush(); for (const w of ['CAT', 'CAR', 'TAR']) a.found(w); net.flush(); assert.equal(b.state.players[0].n, 3); a.tool(['3,2', '4,2']); assert.equal(a.state.phase, 'done');
});
test('a fifth player is told the room is full', () => {
  const g = table(['b', 'c', 'd', 'e']), a = g.join('a'); g.net.flush(); assert.equal(a.state.phase, 'full'); for (const id of 'bcde') assert.equal(g.rooms[id].state.players.length, 4); assert.equal(g.rooms.b.state.host, 'b');
});
test('reactions arrive, not faster than one a second, and anyone can be hidden', () => {
  const { net, rooms: { a, b }, pass } = table(['a', 'b']), got = []; b.on((kind, d) => kind === 'react' && got.push([d.id, d.i])); a.react(2); a.react(3); net.flush(); assert.deepEqual(got, [['a', 2]]);
  pass(1100); b.hide('a'); a.react(4); a.react(99); net.flush(); assert.equal(got.length, 1); b.hide('a'); pass(1100); a.react(5); net.flush(); assert.equal(got.length, 2);
});
test('nothing strange gets in from outside', () => {
  const { net, rooms: { a, b } } = table(['a', 'b']), raw = net.open('KLMN', 'z'); raw.send('hi', { v: V, name: 9999, piece: '<img>', round: 0 }); net.flush();
  const z = a.state.players.find((p) => p.id === 'z'); assert.ok(z.name < 32); assert.equal(z.piece, '');
  for (const junk of [null, 7, 'x', [], {}, { round: 1e99 }, { round: 5, by: 'z', mode: 'race', at: 0, level: { letters: 'ABC', words: [['<B>', 0, 0, 0]] } }]) for (const t of ['hi', 'go', 'me', 'react', 'full']) raw.send(t, junk);
  net.flush(); assert.equal(b.state.phase, 'lobby'); assert.equal(okLevel({ letters: 'TACRS', words: [['CAT', 0, 0, 0], ['CAR', 0, 0, 1]] }, (w) => REAL.has(w)), true);
  assert.equal(okLevel({ letters: 'TACRS', words: [['CAT', 0, 0, 0], ['RAT', 0, 0, 1]] }, (w) => REAL.has(w)), false, 'crossings must agree'); assert.equal(okLevel({ letters: 'TACRS', words: [['CATS', 0, 0, 0]] }, (w) => REAL.has(w)), false);
});
test('names and codes', () => {
  assert.equal(NAMES.length, 32); assert.equal(new Set(NAMES).size, 32); const seen = new Set(Array.from({ length: 200 }, () => newCode())); assert.ok(seen.size > 190); for (const c of seen) { assert.match(c, /^[B-DF-HJ-NP-TV-XZ]{4}$/); assert.equal(cleanCode(c.toLowerCase() + ' '), c); }
  assert.equal(cleanCode('K-l m1n9'), 'KLMN');
});
const ALL = ['CAT', 'CAR', 'TAR', 'RAT'];
test('a friend who joins between rounds waits in the lobby, and can start the next one', () => {
  for (const mode of ['race', 'together']) {
    const g = table(['b', 'c']), { b, c } = g.rooms; b.setMode(mode); b.start(LEVEL); g.net.flush(); for (const w of ALL) { b.found(w); c.found(w); } g.net.flush(); b.back(); c.back(); g.net.flush();
    const a = g.join('a'); g.net.flush(); assert.equal(a.state.phase, 'lobby', mode); assert.equal(a.state.host, 'a'); assert.equal(a.state.blocked, null);
    assert.equal(a.start(LEVEL), true); g.net.flush(); for (const r of [a, b, c]) { assert.equal(r.state.phase, 'play', mode); assert.equal(r.state.round, 2); }
  }
});
test('a player who left in the middle does not keep the room busy', () => {
  const { net, rooms: { a, b, c } } = table(['a', 'b', 'c']); a.setMode('race'); a.start(LEVEL); net.flush(); c.leave(); net.flush(); for (const w of ALL) { a.found(w); b.found(w); } net.flush();
  assert.equal(a.state.phase, 'done'); assert.equal(a.state.blocked, null);
});
test('only real album pieces and a calm number of reactions get in', () => {
  const { net, rooms: { a }, pass } = table(['a']), raw = net.open('KLMN', 'z'), got = []; a.on((k) => k === 'react' && got.push(k)); const piece = (id) => { raw.send('hi', { v: V, name: 1, piece: id, round: 0 }); net.flush(); return a.state.players.find((p) => p.id === 'z').piece; };
  assert.equal(piece('place-99-1'), ''); assert.equal(piece('place-12-5'), 'place-12-5'); assert.equal(piece('week-2900'), 'week-2900'); assert.equal(piece('holiday-13'), '');
  for (let i = 0; i < 50; i++) raw.send('react', { i: 1 }); net.flush(); assert.equal(got.length, 1); pass(1100); raw.send('react', { i: 1 }); net.flush(); assert.equal(got.length, 2);
});
test('a late joiner gets the board even when the others say hello first', () => {
  const g = table(['b', 'c']), { b } = g.rooms; b.setMode('race'); b.start(LEVEL); g.net.flush(); const raw = g.net.open('KLMN', 'z'), boards = []; raw.on('go', (d) => boards.push(d.round)); g.net.flush();
  raw.send('hi', { v: V, name: 1, piece: '', round: 0, by: '', last: 1, ids: ['b', 'c'] }); g.net.flush(); assert.ok(boards.length > 0); assert.equal(boards[0], 1);
});

// a player in the browser has only the free boards. The app of 1.0.0 knows nothing of it, so version 1 has to stay
const FREE = { letters: 'NWO', words: [['NOW', 0, 0, 0], ['WON', 2, 0, 1]] }, mixed = (ids, web) => {
  const net = createFake(), rooms = {}, told = []; const join = (id) => { const w = web.includes(id); rooms[id] = createRoom(net.open('KLMN', id), { now: () => 0, isWord: () => true, me: { name: 1, piece: '', ...(w && { web: true }) }, ...(w && { allow: (l) => l.letters === 'NWO' }) }); rooms[id].on((k) => k === 'shut' && told.push(id)); };
  ids.forEach(join); net.flush(); return { net, rooms, told, join };
};
test('everyone in the room knows who plays in the browser, on the wire of version 1', () => {
  const { rooms: { a, b } } = mixed(['a', 'b'], ['b']); assert.equal(V, 1); for (const r of [a, b]) { assert.deepEqual(r.state.players.map((p) => p.web), [false, true]); assert.equal(r.state.free, true); }
  assert.equal(mixed(['a', 'b'], []).rooms.a.state.free, false);
});
test('the browser plays a free board, and sits out one from the full game after saying so once', () => {
  const g = mixed(['a', 'b', 'c'], ['b']), { net, rooms: { a, b, c } } = g; a.setMode('race'); a.start(LEVEL); net.flush();
  assert.equal(b.state.phase, 'lobby'); assert.equal(c.state.phase, 'play'); b.setMode('race'); c.found('CAT'); net.flush(); a.setMode('race'); net.flush(); assert.deepEqual(g.told, ['b']);
  for (const w of ['CAT', 'CAR', 'TAR', 'RAT']) { a.found(w); c.found(w); } net.flush(); a.back(); c.back(); net.flush(); assert.equal(a.start(FREE), true); net.flush(); assert.equal(b.state.phase, 'play'); assert.deepEqual(b.state.level, FREE);
});
test('a browser that sat out can start the next round, and everyone follows', () => {
  const { net, rooms: { a, b, c } } = mixed(['a', 'b', 'c'], ['b']); a.start(LEVEL); net.flush(); for (const w of ['CAT', 'CAR', 'TAR', 'RAT']) { a.found(w); c.found(w); } net.flush();
  a.leave(); net.flush(); c.back(); net.flush(); assert.equal(b.state.host, 'b'); assert.equal(b.start(FREE), true); net.flush(); assert.equal(c.state.phase, 'play'); assert.deepEqual(c.state.level, FREE);
});
test('a browser that comes in the middle of a full board waits for the next one', () => {
  const g = mixed(['a', 'b'], []); g.rooms.a.start(LEVEL); g.net.flush();
  const late = createRoom(g.net.open('KLMN', 'd'), { now: () => 0, isWord: () => true, me: { name: 2, piece: '', web: true }, allow: (l) => l.letters === 'NWO' }); g.net.flush(); assert.equal(late.state.phase, 'lobby'); assert.equal(late.state.blocked, 'busy'); assert.equal(g.rooms.a.state.free, true);
});
test('a newcomer with the lowest id becomes the host and keeps the way of playing the room had chosen', () => {
  const g = table(['b', 'c']); g.rooms.b.setMode('together'); g.net.flush(); const a = g.join('a'); g.net.flush(); for (const r of [a, g.rooms.b, g.rooms.c]) { assert.equal(r.state.host, 'a'); assert.equal(r.state.mode, 'together'); }
  a.setMode('race'); g.net.flush(); for (const r of [a, g.rooms.b, g.rooms.c]) assert.equal(r.state.mode, 'race');
  const alone = table(['a']); alone.rooms.a.setMode('together'); alone.join('b'); alone.net.flush(); assert.equal(alone.rooms.a.state.mode, 'together');
});

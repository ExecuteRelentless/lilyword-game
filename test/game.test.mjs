import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../www/js/game.js';

// CAT across, CAR down sharing the C; ART is a bonus word
const level = { letters: 'CATR', words: [['CAT', 0, 0, 0], ['CAR', 0, 0, 1]] };
const bonus = new Set(['ART', 'RAT']);
const game = (saved) => createGame(level, (w) => bonus.has(w), saved);

test('a grid word is found once, then reported as a repeat', () => {
  const g = game();
  assert.equal(g.guess('CAT').kind, 'word');
  assert.equal(g.guess('CAT').kind, 'repeat');
  assert.equal(g.done, false);
});
test('finding every word finishes the level', () => {
  const g = game(); g.guess('CAT');
  assert.equal(g.guess('CAR').done, true);
});
test('a real word outside the grid is a bonus, once', () => {
  const g = game();
  assert.equal(g.guess('ART').kind, 'bonus');
  assert.equal(g.guess('ART').kind, 'repeat');
});
test('nonsense and short words are wrong', () => {
  const g = game();
  assert.equal(g.guess('TCA').kind, 'wrong');
  assert.equal(g.guess('CA').kind, 'short');
});
test('a found word opens its cells, including the shared one', () => {
  const g = game(); g.guess('CAT');
  assert.deepEqual([...g.open].sort(), ['0,0', '1,0', '2,0']);
});
test('Drop opens one hidden square at a time and can finish the level', () => {
  const g = game(); g.guess('CAT');
  const a = g.tool('drop'); assert.equal(g.open.size, 4); assert.equal(a.cells.length, 1); assert.equal(a.words.length, 0);
  const b = g.tool('drop'); assert.deepEqual(b.words, ['CAR']); assert.equal(b.done, true);
  assert.equal(g.tool('drop'), null);
});
test('Nib opens the chosen square, never an open one', () => {
  const g = game();
  assert.deepEqual(g.tool('nib', '0,2').cells, ['0,2']);
  assert.equal(g.tool('nib', '0,2'), null); assert.equal(g.tool('nib', '5,5'), null);
});
// six words that never meet, so each square belongs to one word
const six = { letters: 'ABC', words: ['ABC', 'BCA', 'CAB', 'ACB', 'BAC', 'CBA'].map((w, i) => [w, 0, i * 2, 0]) };
test('Sweep opens one square in each of 5 unfinished words', () => {
  const g = createGame(six, () => false), r = g.tool('sweep');
  assert.equal(r.cells.length, 5); assert.equal(new Set(r.cells.map((c) => c.split(',')[1])).size, 5);
  const h = createGame(six, () => false); for (const w of ['ABC', 'BCA', 'CAB', 'ACB']) h.guess(w); assert.equal(h.tool('sweep').cells.length, 2);
});
test('Birds open the first letter of 3 words that still hide it', () => {
  const g = createGame(six, () => false); g.guess('ABC');
  assert.deepEqual(g.tool('birds').cells, ['0,2', '0,4', '0,6']); assert.deepEqual(g.tool('birds').cells, ['0,8', '0,10']); assert.equal(g.tool('birds'), null);
});
test('a word completed by other words opening its cells counts as found', () => {
  const g = game(); g.tool('nib', '0,0'); g.tool('nib', '0,1');
  assert.deepEqual(g.tool('nib', '0,2').words, ['CAR']);
});
test('progress survives a save and reload', () => {
  const g = game(); g.guess('CAT'); g.guess('ART'); g.tool('nib', '0,1');
  const h = game(JSON.parse(JSON.stringify(g.save())));
  assert.equal(h.guess('CAT').kind, 'repeat');
  assert.equal(h.guess('ART').kind, 'repeat');
  assert.equal(h.open.has('0,1'), true);
});
test('a board saved under an older or damaged level never blocks this one', () => {
  const g = game({ found: ['OLD', 'GONE'], bonus: 5, open: ['9,9', '0,0'] });
  assert.equal(g.done, false); assert.equal(g.found.size, 0); assert.equal(g.open.size, 0);
  g.guess('CAT'); assert.equal(g.guess('CAR').done, true);
  assert.equal(game({ found: 5 }).done, false);
});
test('a board whose cells are all open counts as finished on return', () => {
  assert.equal(game({ open: ['0,0', '1,0', '2,0', '0,1', '0,2'] }).done, true);
});
import { markCells } from '../www/js/game.js';
test('glass tiles are picked up when their square opens, once each, and stay picked up after a reload', () => {
  const g = createGame(level, () => false, {}, { marks: ['1,0', '0,2', '9,9'] });
  assert.deepEqual(g.guess('CAT').glass, ['1,0']); assert.deepEqual(g.tool('nib', '0,1').glass, []);
  const h = createGame(level, () => false, g.save(), { marks: ['1,0', '0,2'] }); assert.deepEqual([...h.glass], ['0,2']);
  assert.deepEqual(h.guess('CAR').glass, ['0,2']);
});
test('the same seed always marks the same squares', () => {
  const a = markCells(six, 77, 3); assert.equal(new Set(a).size, 3); assert.deepEqual(markCells(six, 77, 3), a); assert.notDeepEqual(markCells(six, 78, 3), a);
});
test('words and squares from another player join the board, once', () => {
  const g = createGame(level, () => false); assert.deepEqual(g.merge({ found: ['CAT', 'NOPE'], open: ['9,9'] }), { cells: ['0,0', '1,0', '2,0'], done: false }); assert.deepEqual(g.merge({ found: ['CAT'], open: [] }).cells, []);
  assert.deepEqual(g.merge({ found: [], open: ['0,1'] }).cells, ['0,1']); assert.equal(g.guess('CAT').kind, 'repeat');
  assert.equal(g.merge({ found: [...g.spots.keys()], open: [] }).done, true);
});

test('a board remembers that a tool was used, after it is closed and opened again', async () => {
  const { load } = await import('../www/js/economy.js'), level = { letters: 'TACR', words: [['CAT', 0, 0, 0], ['CAR', 0, 0, 1]] };
  const a = createGame(level, () => false); assert.equal(a.helped, false); a.tool('drop'); assert.equal(a.helped, true);
  assert.equal(createGame(level, () => false, load(JSON.stringify({ board: a.save() })).board).helped, true);
});
test('a gift letter opens 1 square, never finishes the board and does not count as help', () => {
  const l = { letters: 'NWO', words: [['NOW', 0, 0, 0], ['WON', 2, 0, 1]] }, g = createGame(l, () => false), got = [];
  for (let r; (r = g.gift()); ) { assert.equal(r.cells.length, 1); got.push(...r.cells); assert.equal(g.done, false); }
  assert.equal(got.length, 4, '5 squares: the last one stays for the player'); assert.equal(g.helped, false); assert.equal(g.found.size < 2, true);
});
test('a gift letter prefers the start of a word that has nothing open yet', () => {
  const l = { letters: 'NWO', words: [['NOW', 0, 0, 0], ['WON', 2, 0, 1]] }, g = createGame(l, () => false); assert.ok(['0,0', '2,0'].includes(g.gift().cells[0]));
});
test('a half-finished save from another board starts this one clean, and gives no squares away', () => {
  const level = { letters: 'NWO', words: [['NOW', 0, 0, 0], ['WON', 2, 0, 1]] };
  const g = createGame(level, () => true, { found: ['HAT'], open: ['0,0', '1,0'], bonus: ['OWN'], hints: 2, helped: true }); assert.equal(g.open.size, 0); assert.equal(g.found.size, 0); assert.equal(g.bonus.size, 0); assert.equal(g.hints, 0);
  assert.equal(createGame(level, () => true, { found: [], open: ['0,0', '7,7'] }).open.size, 0, 'a square this board does not have');
  assert.equal(createGame(level, () => true, { found: ['NOW'], open: ['0,0'] }).found.size, 1, 'its own save is kept');
});

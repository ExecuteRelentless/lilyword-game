import test from 'node:test';
import assert from 'node:assert/strict';
import { shareCard, shareLink, roomLink, roomCode } from '../www/js/share.js';
const level = { letters: 'NWO', words: [['NOW', 0, 0, 0], ['WON', 2, 0, 1]] }, day = Math.round(Date.UTC(2026, 11, 23) / 864e5);
test('the card tells the day, the streak and how it went, and never shows a letter of the puzzle', () => {
  const c = shareCard({ level, day, streak: 7, tools: 0, bonus: 3, name: 'Lilyword' });
  assert.equal(c.date, 'December 23'); assert.deepEqual(c.lines, ['2 words, no help', '3 bonus words', '7 days in a row']); assert.equal(c.cells.length, 5); assert.equal(c.cols, 3); assert.equal(c.rows, 3);
  assert.ok(!JSON.stringify(c).includes('NOW') && !JSON.stringify(c).includes('WON'));
  assert.equal(c.text, 'Lilyword, December 23. 2 words, no help. 3 bonus words. 7 days in a row.');
});
test('help, a single bonus word and a first day read well', () => {
  assert.deepEqual(shareCard({ level, day, streak: 1, tools: 1, bonus: 1, name: 'X' }).lines, ['2 words, 1 hint', '1 bonus word']); assert.deepEqual(shareCard({ level, day, streak: 0, tools: 4, bonus: 0, name: 'X' }).lines, ['2 words, 4 hints']);
});
test('a link is added once the game has a store page', () => assert.match(shareCard({ level, day, streak: 1, tools: 0, bonus: 0, name: 'X', link: 'https://games.aretebase.com/lilyword/' }).text, / https:\/\/games\.aretebase\.com\/lilyword\/$/));
test('a result shared from the browser opens the game itself, and one from the apps opens its page', () => {
  assert.equal(shareLink('https://x.test/lily/', { free: 20 }), 'https://x.test/lily/play/'); assert.equal(shareLink('https://x.test/lily/', null), 'https://x.test/lily/');
});
test('an invite opens the browser game in the room, and nothing else in the address does', () => {
  assert.equal(roomLink('https://x.test/lily/', 'KLMN'), 'https://x.test/lily/play/#room-KLMN'); assert.equal(roomCode('#room-klmn'), 'KLMN');
  for (const bad of ['', '#', '#room-', '#room-KLM', '#room-KLMNP', '#room-KAMN', '#today', undefined]) assert.equal(roomCode(bad), null, bad);
});

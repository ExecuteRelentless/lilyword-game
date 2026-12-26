import test from 'node:test';
import assert from 'node:assert/strict';
import { createStuck } from '../www/js/pace.js';
const secs = (s, n) => { let at = 0; for (let i = 1; i <= n; i++) if (s.second()) { at ||= i; } return at; };
test('a player who tries and finds nothing for a minute gets a letter', () => { const s = createStuck(); s.tried(); assert.equal(secs(s, 200), 60); });
test('a player already on easier boards waits less', () => { const s = createStuck(-1); s.tried(); assert.equal(secs(s, 200), 40); });
test('finding a word starts the wait again', () => { const s = createStuck(); s.tried(); secs(s, 50); s.found(); s.tried(); assert.equal(secs(s, 100), 60); });
test('a phone left on the table gets nothing', () => assert.equal(secs(createStuck(), 900), 0));
test('after a gift the player has to try again first, and a board gives 3 at most', () => {
  const s = createStuck(); let gifts = 0; for (let r = 0; r < 6; r++) { s.tried(); for (let i = 0; i < 200; i++) if (s.second()) gifts++; } assert.equal(gifts, 3);
});

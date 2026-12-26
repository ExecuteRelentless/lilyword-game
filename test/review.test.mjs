import test from 'node:test';
import assert from 'node:assert/strict';
import { played, reviewDue, noteAsk, storePage } from '../www/js/review.js';
import { fresh, load } from '../www/js/economy.js';
const MIN = 60000, DAY = 1440 * MIN, T = Date.UTC(2027, 0, 5);
const play = (p, from, min) => { for (let t = from; t <= from + min * MIN; t += 10000) played(p, t); return from + min * MIN; };

test('the store is asked after 5 minutes of real play, not before', () => {
  const p = fresh(); let t = play(p, T, 4.5); assert.equal(reviewDue(p, t), false); t = play(p, t, 1); assert.equal(reviewDue(p, t), true);
});
test('a phone left lying does not count as play', () => { const p = fresh(); played(p, T); played(p, T + 60 * MIN); assert.equal(reviewDue(p, T + 60 * MIN), false); });
test('then 30 days of peace, and at most 3 times in a year', () => {
  const p = fresh(); let t = play(p, T, 6); noteAsk(p, t); assert.equal(reviewDue(p, t + 29 * DAY), false); assert.equal(reviewDue(p, t + 31 * DAY), true);
  noteAsk(p, t + 31 * DAY); noteAsk(p, t + 62 * DAY); assert.equal(reviewDue(p, t + 100 * DAY), false); assert.equal(reviewDue(p, t + 366 * DAY), true);
});
test('it survives the save, and an older save starts at 0', () => {
  const p = fresh(); const t = play(p, T, 6); noteAsk(p, t); const q = load(JSON.stringify(p)); assert.equal(reviewDue(q, t + DAY), false); assert.equal(reviewDue(q, t + 31 * DAY), true);
  assert.equal(reviewDue(load('{"v":2,"level":80}'), T), false);
});
test('the row in settings opens the review page of the right store, and only once there is one', () => {
  assert.equal(storePage('ios', { ios: '', android: 'com.x' }), null); assert.equal(storePage('web', { ios: '1', android: 'com.x' }), null);
  assert.equal(storePage('ios', { ios: '123', android: '' }), 'https://apps.apple.com/app/id123?action=write-review'); assert.equal(storePage('android', { ios: '', android: 'com.x' }), 'https://play.google.com/store/apps/details?id=com.x');
});

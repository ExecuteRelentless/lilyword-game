import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, load } from '../www/js/economy.js';
import { lane, tick, aid, settle } from '../www/js/pace.js';
// one board from start to finish: n words, seconds of thought before each, tools used
function play(p, key, { secs = 8, words = 8, tools = 0, letters = 6 } = {}, clock = { t: 1e12 }) {
  const at = lane(p, key, null); tick(p, clock.t); for (let i = 0; i < words; i++) for (let s = secs; s > 0; s -= 10) tick(p, clock.t += Math.min(s, 10) * 1000);
  for (let i = 0; i < tools; i++) aid(p); settle(p, { words, letters }); return at;
}
test('a new player starts on the ordinary boards', () => assert.equal(lane(fresh(), 'j9', null), 0));
test('two quick boards in a row without tools bring a harder one, and no board climbs more than one step', () => {
  const p = fresh(); play(p, 'j10'); assert.equal(lane(p, 'j11', null), 0); play(p, 'j11'); assert.equal(lane(p, 'j12', null), 1); play(p, 'j12'); assert.equal(lane(p, 'j13', null), 1);
});
test('one hard fight brings an easier board at once: slow, or leaning on tools', () => {
  const slow = fresh(); play(slow, 'j10', { secs: 40 }); assert.equal(lane(slow, 'j11', null), -1);
  const helped = fresh(); play(helped, 'j10', { tools: 3 }); assert.equal(lane(helped, 'j11', null), -1);
});
test('an ordinary board, or a single tool, changes nothing', () => { const p = fresh(); play(p, 'j10', { secs: 18 }); play(p, 'j11', { tools: 1 }); assert.equal(lane(p, 'j12', null), 0); });
test('after a struggle the next board without one goes back up, so nobody is left on easy boards', () => {
  const p = fresh(); play(p, 'j10', { secs: 40 }); play(p, 'j11', { secs: 40 }); assert.equal(lane(p, 'j12', null), -2);
  play(p, 'j12', { secs: 18 }); assert.equal(lane(p, 'j13', null), -1); play(p, 'j13', { secs: 18, tools: 1 }); assert.equal(lane(p, 'j14', null), 0); play(p, 'j14', { secs: 18 }); assert.equal(lane(p, 'j15', null), 0, 'and no further without quick play');
});
test('an ordinary board between 2 quick ones does not cost the first, a struggle does', () => {
  const p = fresh(); play(p, 'j10'); play(p, 'j11', { secs: 18 }); play(p, 'j12'); assert.equal(lane(p, 'j13', null), 1);
  const q = fresh(); play(q, 'j10'); play(q, 'j11', { secs: 40 }); play(q, 'j12', { secs: 18 }); play(q, 'j13'); assert.equal(lane(q, 'j14', null), 0);
});
test('it never goes past 2 steps either way', () => {
  const p = fresh(); for (let i = 0; i < 20; i++) play(p, 'j' + (i + 10)); assert.equal(lane(p, 'j99', null), 2); for (let i = 0; i < 20; i++) play(p, 'k' + i, { tools: 4 }); assert.equal(lane(p, 'j100', null), -2);
});
test('a board already begun keeps its step, also after the app was closed, and a board from an older save is an ordinary one', () => {
  let p = fresh(); play(p, 'j10'); play(p, 'j11'); assert.equal(lane(p, 'j12', null), 1); p.pace.step = -2; p = load(JSON.stringify(p)); assert.equal(lane(p, 'j12', { found: ['CAT'] }), 1);
  const old = fresh(); old.pace.step = 2; assert.equal(lane(old, 'j40', { found: ['CAT'] }), 0);
});
test('leaving and coming back does not wipe out the time already spent', () => {
  const p = fresh(); let t = 1e12; lane(p, 'j10', null); tick(p, t); for (let i = 0; i < 30; i++) tick(p, t += 10000); lane(p, 'j10', null); settle(p, { words: 8, letters: 6 }); assert.equal(lane(p, 'j11', null), -1);
});
test('time away from the phone is not struggling', () => { const p = fresh(); let t = 1e12; lane(p, 'j10', null); tick(p, t); tick(p, t += 3600e3); for (let i = 0; i < 8; i++) tick(p, t += 8000); settle(p, { words: 8, letters: 6 }); assert.equal(p.pace.step, 0); });
test('the first 5 levels teach and are the same for everyone', () => { const p = fresh(); p.pace.step = 2; assert.equal(lane(p, 'j4', null, false), 0); });
test('switched off, every new board is an ordinary one', () => { const p = fresh(); play(p, 'j10'); play(p, 'j11'); p.set.pace = false; assert.equal(lane(p, 'j12', null), 0); });
test('settle says which way the next board goes', () => { const p = fresh(); play(p, 'j10'); lane(p, 'j11', null); for (let i = 0, t = 2e12; i < 9; i++) tick(p, t += 5000); assert.equal(settle(p, { words: 8, letters: 6 }), 1); });
test('a damaged save falls back to an ordinary start', () => assert.deepEqual(load('{"pace":{"step":9,"lane":"x","ms":-4,"key":7}}').pace, fresh().pace));

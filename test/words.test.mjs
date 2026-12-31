// Which words count when a player swipes them: words.txt (never reordered: the words a player knows are kept by line) and more.txt after it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createKnown } from '../www/js/known.js';
const read = (f) => readFileSync(new URL('../www/data/' + f, import.meta.url), 'utf8').trim().split('\n'), old = read('words.txt'), more = read('more.txt'), all = new Set([...old, ...more]);
const has = (s) => s.split(' ').filter((w) => !all.has(w.toUpperCase()));

test('everyday words count, also those that never stand on a board', () => {
  assert.deepEqual(has('axe die died war gun pain steal stolen hate evil dead blood knife cruel god beer wine ale gin pot ill lame scar riot poison prison jail stupid jerk tramp loser weed drug bra womb hell damn'), []);
});
test('British spellings count beside the American ones', () => {
  assert.deepEqual(has('grey colour odour fibre litre metre mould cosy tyre kerb axe ochre lustre learnt spelt spilt mum mums flyer aeon tsar'), []);
});
test('newer words count', () => { assert.deepEqual(has('app apps vlog wifi vape matcha aioli noob emoji selfie'), []); });
test('slurs, crude words, abbreviations and numerals never count', () => {
  const bad = 'shit fuck cunt nigger faggot spic kike wog coon slut whore rape raped raping porn anus penis arse arses shat shits kaffir jew abo skag etc inc ltd vii xiv ids hes'.split(' ').filter((w) => all.has(w.toUpperCase()));
  assert.deepEqual(bad, []);
});
test('the added words are clean lines that words.txt does not have', () => {
  const was = new Set(old); assert.equal(new Set(more).size, more.length);
  assert.deepEqual(more.filter((w) => !/^[A-Z]{3,7}$/.test(w) || was.has(w)), []);
});
test('the words a player already knew stay known when words are added at the end', () => {
  const before = createKnown(old); before.add([old[0], old[7], old.at(-1)]);
  const after = createKnown([...old, ...more], before.text(), old.length);
  assert.equal(after.size, 3); assert.equal(after.add([old[7]]), 0); assert.equal(after.add([more[0], more.at(-1)]), 2);
  const again = createKnown([...old, ...more], after.text(), old.length); assert.equal(again.size, 5);
});
test('a list of any other length still starts again', () => { assert.equal(createKnown([...old, ...more], '1:12:/w==', old.length).size, 0); });

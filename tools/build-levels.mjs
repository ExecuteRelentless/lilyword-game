// Builds www/data: daily.json (366), holiday.json (12 x 12), open.json (the
// letter sets that Open water, the Night run and rooms arrange while playing) and words.txt (the bonus-word dictionary).
// From SCOWL v1. Deterministic. No letter set is used twice. node tools/build-levels.mjs [path to scowl-2020.12.07/final]
// A word is [WORD, x, y, down]. Grid words are common (SCOWL 10-20, or up to 35 for 5+ letters later on).
import { readFileSync, writeFileSync } from 'node:fs';
import { arrange, random, shuffled } from '../www/js/layout.js';
import HOLIDAYS from './holidays.mjs';

const FINAL = process.argv[2] ?? 'scowl/final';
const OUT = new URL('../www/data/', import.meta.url);

const rnd = random(20261223), shuffle = (a) => shuffled(a, rnd);

const blocked = new Set(readFileSync(new URL('blocklist.txt', import.meta.url), 'utf8').split('\n').flatMap((l) => l.replace(/#.*/, '').split(/\s+/)).filter(Boolean));
const size = new Map();
for (const s of [10, 20, 35, 40, 50, 55, 60, 70]) for (const kind of ['english', 'american'])
  for (const w of readFileSync(`${FINAL}/${kind}-words.${s}`, 'latin1').split('\n'))
    if (/^[a-z]{3,7}$/.test(w) && !size.has(w) && !blocked.has(w) && !(w.length > 3 && w.endsWith('s') && blocked.has(w.slice(0, -1)))) size.set(w, s);
writeFileSync(new URL('words.txt', OUT), [...size.keys()].map((w) => w.toUpperCase()).sort().join('\n'));

const key = (w) => [...w].sort().join('');
const fits = (w, pool) => { for (const c of w) { const i = pool.indexOf(c); if (i < 0) return false; pool = pool.slice(0, i) + pool.slice(i + 1); } return true; };
const stemOf = (w) => w.endsWith('s') ? w.slice(0, -1) : null;
const everyday = [...size].filter(([, s]) => s <= 20).map(([w]) => w);
// the longest word may be a step rarer later on, but never a clumsy form like BUMMEST
const bases = [everyday, [...size].filter(([w, s]) => s <= 20 || (s <= 35 && w.length >= 6 && !/(est|er|ness|ers|ings|ed|ing|men|ae)$/.test(w))).map(([w]) => w)].map((l) => l.filter((w) => !((size.get(stemOf(w)) ?? 99) <= 40)));   // and never just a plural

const used = new Set();
// the everyday words inside a base word; a word and its -s form are dull together, so a plural stays only when its stem is not there, bar one
function inside(base) { let plurals = 0; const sub = shuffle(everyday.filter((w) => w !== base && fits(w, base))); return sub.filter((w) => !(sub.includes(stemOf(w)) || stemOf(w) === base) || plurals++ < 1); }
function build(base, target) {
  const sub = inside(base); if (sub.length < target - 1) return null;
  const words = arrange(base, sub, target, rnd); if (!words) return null;
  used.add(key(base)); let letters; do letters = shuffle([...base]).join(''); while (size.has(letters));
  return { letters: letters.toUpperCase(), words };
}
function make(n, target, hard) {
  for (const base of shuffle(bases[hard ? 1 : 0].filter((w) => w.length === n && !used.has(key(w))))) { const l = build(base, target); if (l) return l; }
  throw new Error(`no level for ${n} letters, ${target} words`);
}
const save = (f, data) => writeFileSync(new URL(f, OUT), JSON.stringify(data));

// a first draft of the journey, never saved: it settles which letters the daily puzzles and Open water get, so they come
// out as they always did. The real journey is build-journey.mjs, run after this one
const journey = [
  { letters: 'NWO', words: [['NOW', 0, 0, 0], ['WON', 2, 0, 1]] },
  { letters: 'ETA', words: [['TEA', 0, 0, 0], ['EAT', 1, 0, 1]] },
];
// holidays first, so their theme words are still free; two holidays may share a word such as LANTERN, on different boards
const holiday = {}, seasonal = new Set();
for (const [id, list] of Object.entries(HOLIDAYS)) {
  holiday[id] = []; used.clear();
  for (const w of list.split(' ')) if (holiday[id].length < 12 && size.has(w) && !used.has(key(w))) { const l = build(w, w.length + 1) ?? build(w, w.length) ?? build(w, 5); if (l) holiday[id].push(l); }
  if (holiday[id].length < 12) throw new Error(`${id}: only ${holiday[id].length} levels`);
  for (const k of used) seasonal.add(k);
}
for (const k of seasonal) used.add(k); used.add(key('now')).add(key('tea'));
for (let i = 2; i < 600; i++) {
  const p = i / 599, wave = (i % 10) / 9;                     // each set of ten climbs, then eases off
  let n, t;
  if (i < 5) [n, t] = [4, 3]; else if (i < 14) [n, t] = [4, 4]; else if (i < 20) [n, t] = [5, 4];
  else {
    const r = rnd();
    n = i < 80 ? (r < .7 ? 5 : 6) : i < 200 ? (r < .3 ? 5 : 6) : i < 300 ? (r < .85 ? 6 : 7) : (r < .5 ? 6 : 7);
    t = Math.round(5 + p * 3.5 + wave * 1.6 + (n - 6) * .8);
  }
  journey.push(make(n, t, i > 150));
}
const daily = Array.from({ length: 366 }, (_, i) => make(i % 3 ? 6 : 7, 7 + (i % 3), true));
// voyages 2 to 4: 6 and 7 letters, a little fuller each time round
for (let i = 600; i < 2400; i++) { const wave = (i % 10) / 9; journey.push(make(rnd() < .35 ? 6 : 7, Math.round(7 + Math.floor(i / 600) * .7 + wave * 2), true)); }
const open = [];
for (const base of shuffle(bases[1].filter((w) => w.length >= 6 && !used.has(key(w))))) { if (open.length === 1000) break; const sub = inside(base); if (used.has(key(base)) || sub.length < 9 || !arrange(base, sub, 8, rnd)) continue; used.add(key(base)); open.push([base, ...sub].join(' ')); }
if (open.length < 700) throw new Error(`only ${open.length} open sets`);
save('daily.json', daily); save('holiday.json', holiday); save('open.json', open);
console.log('dictionary', size.size, 'words; levels', journey.length, 'daily', daily.length, 'open', open.length, 'letter sets', used.size);
for (const i of [0, 2, 20, 150, 400, 599, 1500, 2399]) console.log(i + 1, journey[i].letters, journey[i].words.map((w) => w[0]).join(' '));
for (const id in holiday) console.log(id, holiday[id].map((l) => l.words[0][0]).join(' '));

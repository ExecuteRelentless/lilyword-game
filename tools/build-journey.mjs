// Builds the journey: www/data/v0.json ... v3.json and, for each level, 2 easier and 2 harder boards (v0-easiest.json ...
// v3-hardest.json). Reads daily, holiday, open, words and defs and never changes them. Deterministic.
// All 5 boards of a level stand on the SAME letters and share their words, so easier means a word or two fewer and
// never a smaller wheel, and a word met on any of them stays away for the next GAP levels on all of them.
// node tools/build-journey.mjs [path to scowl-2020.12.07/final] [folder to write to]
import { readFileSync, writeFileSync } from 'node:fs';
import { arrange, random, shuffled } from '../www/js/layout.js';
const FINAL = process.argv[2] ?? 'scowl/final', DATA = new URL('../www/data/', import.meta.url), OUT = process.argv[3] ? new URL(`file://${process.argv[3]}/`) : DATA;
export const LANES = { easiest: -2, easy: -1, '': 0, hard: 1, hardest: 2 };
// a short word stays away for GAP levels, one of 5 letters or more for GAP x LONG; where the words run out, a little less
const GAP = 30, LEVELS = 2400, LOOK = 40, SPARE = 14, LONG = 6, json = (f) => JSON.parse(readFileSync(new URL(f, DATA), 'utf8')), rnd = random(20261226), key = (w) => [...w.toLowerCase()].sort().join('');

// the way up. Letters and words between two stops grow evenly, and a fraction is paid out over the levels: 6.3 = 3 in 10 have 7
const LETTERS = [[4, 4], [9, 4], [20, 5], [120, 6], [1200, 6.7], [2000, 7], [2399, 7]], WORDS = [[4, 3], [9, 4], [30, 5], [90, 6], [320, 7], [1000, 8], [2399, 8.7]];
const along = (stops, i) => { const b = stops.findIndex(([at]) => at >= i), [x1, y1] = stops[b], [x0, y0] = stops[Math.max(0, b - 1)]; return x1 === x0 ? y1 : y0 + (y1 - y0) * (i - x0) / (x1 - x0); };
const dealer = (stops) => { let owed = .5; return (i) => { owed += along(stops, i); const n = Math.floor(owed + 1e-9); const give = Math.min(Math.ceil(along(stops, i) - 1e-9), Math.max(Math.floor(along(stops, i) + 1e-9), n)); owed -= give; return give; }; };

const blocked = new Set(readFileSync(new URL('blocklist.txt', import.meta.url), 'utf8').split('\n').flatMap((l) => l.replace(/#.*/, '').split(/\s+/)).filter(Boolean));
const dict = new Set(readFileSync(new URL('words.txt', DATA), 'utf8').toLowerCase().split('\n')), meant = new Set(Object.keys(json('defs.json')).map((w) => w.toLowerCase())), size = new Map();
for (const s of [10, 20, 35]) for (const kind of ['english', 'american']) for (const w of readFileSync(`${FINAL}/${kind}-words.${s}`, 'latin1').split('\n')) if (!size.has(w) && dict.has(w) && meant.has(w) && !blocked.has(w)) size.set(w, s);
const fits = (w, pool) => { for (const c of w) { const i = pool.indexOf(c); if (i < 0) return false; pool = pool.slice(0, i) + pool.slice(i + 1); } return true; }, stem = (w) => (w.endsWith('s') ? w.slice(0, -1) : null);
const subs = new Map(), inside = (base) => {                               // of a word and its -s form only one
  if (!subs.has(base)) { const all = [...size.keys()].filter((w) => w !== base && w.length <= base.length && fits(w, base)), set = new Set([base, ...all]); subs.set(base, all.filter((w) => !set.has(stem(w)) && w !== base + 's' && stem(base) !== w)); }
  return subs.get(base);
};
const taken = new Set([...json('daily.json'), ...Object.values(json('holiday.json')).flat()].map((l) => key(l.letters)).concat(key('now'), key('tea')));
// Open water begins after the journey, so its letter sets may stand on the first 1,800 levels: 600 levels lie between
const open = new Set(json('open.json').map((s) => key(s.split(' ')[0]))), LAST_SHARED = 1800;
const bases = {}; for (const w of shuffled([...size.keys()], rnd)) if (w.length >= 4 && !(stem(w) && size.has(stem(w))) && !(size.get(w) > 20 && /(est|er|ness|ers|ings|ed|ing|men|ae)$/.test(w))) { const k = key(w); if (!taken.has(k)) { taken.add(k); (bases[w.length] ??= []).push(w); } }

const ids = new Map([...size.keys()].map((w, n) => [w, n])), last = new Int32Array(ids.size).fill(-1e6), times = new Map(), long = Uint8Array.from(size.keys(), (w) => (w.length > 4 ? LONG : 1)), rested = (w, i, gap) => i - last[ids.get(w)] > gap * long[ids.get(w)];
const slots = new Map(), room = (b, i, gap) => { if (!slots.has(b)) slots.set(b, Int32Array.from(inside(b), (w) => ids.get(w))); let n = 0; for (const w of slots.get(b)) if (i - last[w] > gap * long[w]) n++; return n; };
const see = (words, i) => { for (const w of words) { last[ids.get(w)] = i; times.set(w, (times.get(w) ?? 0) + 1); } };
const first = [{ letters: 'NWO', words: [['NOW', 0, 0, 0], ['WON', 2, 0, 1]] }, { letters: 'ETA', words: [['TEA', 0, 0, 0], ['EAT', 1, 0, 1]] }];
first.forEach((l, i) => see(l.words.map(([w]) => w.toLowerCase()), i));
const out = Object.fromEntries(Object.keys(LANES).map((k) => [k, [...first]])), gaps = {};
const lettersAt = dealer(LETTERS), wordsAt = dealer(WORDS);

// the most words a letter set can hold on a grid, found once
const holds = new Map(), most = (b) => { if (!holds.has(b)) { let n = 11; while (n > 3 && (inside(b).length < n - 1 || !arrange(b, inside(b), n, rnd, 12))) n--; holds.set(b, n); } return holds.get(b); };

// the 5 boards of one level, from the words that are rested; the everyday ones stand on the easier boards
function level(base, ready, t, extra) {
  const pool = shuffled(ready, rnd).sort((a, b) => size.get(a) - size.get(b) + ((times.get(a) ?? 0) - (times.get(b) ?? 0)) * 6), made = {}; let words = pool.slice(0, t + extra + SPARE);
  for (const [name, d] of Object.entries(LANES).reverse()) {              // the fullest first, then each easier one from the words of the one before
    const want = Math.max(3, t + Math.min(d, extra)), grid = arrange(base, words, want, rnd, 8); if (!grid) return null;
    made[name] = grid; words = grid.map(([w]) => w.toLowerCase()).filter((w) => w !== base); }
  return made;
}
for (let i = 2; i < LEVELS; i++) {
  const n = i < 5 ? 4 : lettersAt(i), t = i < 5 ? 3 : Math.min(n + 2, wordsAt(i)); let best = null, gap = GAP, extra = LANES.hardest;
  search: for (; ; gap -= 5) {
    if (gap < 5) throw new Error(`level ${i + 1}: no board with ${n} letters and ${t} words`);
    for (extra = LANES.hardest; extra >= 1; extra--) {   // small wheels may not hold 2 more words
      const good = []; for (const b of bases[n]) { if (!rested(b, i, gap) || (i >= LAST_SHARED && open.has(key(b)))) continue; if (most(b) >= t + extra && room(b, i, gap) >= t + extra - 1) good.push([b, 0, most(b) * 100 + inside(b).length]); }
      // Open water's sets first, as the last levels may not use them; then those that hold least, so the rich ones are left
      for (const [b] of good.sort((x, y) => open.has(key(y[0])) - open.has(key(x[0])) || x[2] - y[2]).slice(0, LOOK)) { const made = level(b, inside(b).filter((w) => rested(w, i, gap)), i < 5 ? 3 : t, extra); if (made) { best = [b, made]; break search; } }
    }
  }
  const [base, made] = best; bases[n].splice(bases[n].indexOf(base), 1); gaps[gap] = (gaps[gap] ?? 0) + 1;
  let letters; do letters = shuffled([...base], rnd).join(''); while (dict.has(letters));
  for (const k in LANES) out[k].push({ letters: letters.toUpperCase(), words: made[i < 5 ? '' : k] });   // the lessons are the same for everyone
  see(new Set(Object.values(made).flatMap((g) => g.map(([w]) => w.toLowerCase()))), i);
}
for (const [k, list] of Object.entries(out)) for (let v = 0; v < 4; v++) writeFileSync(new URL(`v${v}${k && '-' + k}.json`, OUT), JSON.stringify(list.slice(v * 600, v * 600 + 600)));
console.log('levels', LEVELS, '| a word rests at least this many levels:', JSON.stringify(gaps));

// Builds the easier and harder boards for each journey level: www/data/v0-easiest.json ... v3-hardest.json. Reads the
// ordinary boards (v0 to v3) and never changes them. Deterministic. Every word has a meaning in defs.json.
// node tools/build-lanes.mjs [path to scowl-2020.12.07/final]
import { readFileSync, writeFileSync } from 'node:fs';
import { arrange, random, shuffled } from '../www/js/layout.js';
const FINAL = process.argv[2] ?? 'scowl/final', DATA = new URL('../www/data/', import.meta.url);
const json = (f) => JSON.parse(readFileSync(new URL(f, DATA), 'utf8')), rnd = random(20261224), key = (w) => [...w.toLowerCase()].sort().join('');
const blocked = new Set(readFileSync(new URL('blocklist.txt', import.meta.url), 'utf8').split('\n').flatMap((l) => l.replace(/#.*/, '').split(/\s+/)).filter(Boolean));
const dict = new Set(readFileSync(new URL('words.txt', DATA), 'utf8').toLowerCase().split('\n')), meant = new Set(Object.keys(json('defs.json')).map((w) => w.toLowerCase())), size = new Map();
for (const s of [10, 20, 35]) for (const kind of ['english', 'american']) for (const w of readFileSync(`${FINAL}/${kind}-words.${s}`, 'latin1').split('\n')) if (!size.has(w) && dict.has(w) && meant.has(w) && !blocked.has(w)) size.set(w, s);
const fits = (w, pool) => { for (const c of w) { const i = pool.indexOf(c); if (i < 0) return false; pool = pool.slice(0, i) + pool.slice(i + 1); } return true; }, stem = (w) => (w.endsWith('s') ? w.slice(0, -1) : null);
// a lane: letters and words more or fewer than the ordinary board, and how rare its words may be
const LANES = { easiest: [-2, -3, 20], easy: [-1, -2, 20], hard: [1, 1, 35], hardest: [2, 4, 35] };
const subs = new Map();                                                    // the words inside a base; of a word and its -s form only one
function inside(base, rare) {
  const id = base + rare; if (!subs.has(id)) { const all = [...size].filter(([w, s]) => s <= rare && w !== base && w.length <= base.length && fits(w, base)).map(([w]) => w), set = new Set([base, ...all]); subs.set(id, all.filter((w) => !set.has(stem(w)) && w !== base + 's' && stem(base) !== w)); }
  return subs.get(id);
}
const groups = (rare) => { const by = {}; for (const [w, s] of size) if (w.length >= 4 && w.length <= 7 && s <= rare && !(stem(w) && size.has(stem(w))) && !(s > 20 && /(est|er|ness|ers|ings|ed|ing|men|ae)$/.test(w))) (by[w.length] ??= []).push(w); return by; };
const journey = [0, 1, 2, 3].flatMap((v) => json(`v${v}.json`)), used = new Map();   // letters: the levels they stand on
const near = (k, i, gap) => (used.get(k) ?? []).some((j) => Math.abs(i - j) < gap), take = (k, i) => used.set(k, [...(used.get(k) ?? []), i]);
journey.forEach((l, i) => take(key(l.letters), i));
for (const [name, [dn, dt, rare]] of Object.entries(LANES)) {
  const by = groups(rare), out = [], turn = {};
  for (let i = 0; i < journey.length; i++) {
    if (i < 5) { out.push(journey[i]); continue; }                          // the lessons are the same for everyone
    const L = journey[i], n = Math.max(4, Math.min(7, L.letters.length + dn)), most = Math.min(14, Math.max(3, L.words.length + dt));
    let made = null;
    for (let gap = 200, t = most, tries = 0; !made; ) {
      const list = (turn[n] ??= { at: 0, words: shuffled(by[n], rnd) }), base = list.words[list.at++ % list.words.length], k = key(base), sub = inside(base, rare);
      if (sub.length >= t - 1 && !near(k, i, gap)) { const words = arrange(base, sub, t, rnd, 12); if (words) { take(k, i); let letters; do letters = shuffled([...base], rnd).join(''); while (size.has(letters)); made = { letters: letters.toUpperCase(), words }; } }
      if (++tries % (dt > 0 ? 40 : list.words.length) === 0) { if (t > 3 && dt > 0) t--; else if (gap > 40) gap -= 40; else if (t > 3) t--; else throw new Error(`${name} ${i}`); }
    }
    out.push(made);
  }
  for (let v = 0; v < 4; v++) writeFileSync(new URL(`v${v}-${name}.json`, DATA), JSON.stringify(out.slice(v * 600, v * 600 + 600)));
  const avg = (a, b) => { const s = out.slice(a, b); return `${(s.reduce((x, l) => x + l.letters.length, 0) / s.length).toFixed(1)} letters ${(s.reduce((x, l) => x + l.words.length, 0) / s.length).toFixed(1)} words`; };
  console.log(name.padEnd(8), '| 20-80:', avg(20, 80), '| 150-600:', avg(150, 600), '| 600-2400:', avg(600, 2400));
}

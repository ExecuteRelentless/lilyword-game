// Builds www/data/more.txt, the words that count as a bonus but never stand on a board. It is read after words.txt, which
// must keep its order: the words a player knows are saved by line. Once released, more.txt may only grow at its end.
//   everyday and rarer words that blocklist.txt keeps off the boards, British, Canadian and Australian spellings, SCOWL's size 80
//   where WordNet has the word or its base form, and a few newer words. Never what refuse.txt lists or WordNet marks as offensive.
// node tools/build-more.mjs [path to scowl-2020.12.07/final]
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
const FINAL = process.argv[2] ?? 'scowl/final', DATA = new URL('../www/data/', import.meta.url), DICT = new URL('../node_modules/wordnet-db/dict/', import.meta.url);
const lines = (f, base) => readFileSync(new URL(f, base), 'utf8').split('\n'), wordsIn = (f) => new Set(lines(f, import.meta.url).flatMap((l) => l.replace(/#.*/, '').split(/\s+/)).filter(Boolean));
const NEW = 'app apps vlog vlogs vlogger wifi vape vapes vaped vaping aioli matcha noob noobs emoji emojis selfie selfies'.split(' ');
const have = new Set(lines('words.txt', DATA).map((w) => w.trim().toLowerCase())), refuse = wordsIn('refuse.txt');

// WordNet: which words it has, and which it calls offensive in every sense it gives them
const senses = new Map();
for (const f of ['noun', 'verb', 'adj', 'adv']) for (const l of lines('data.' + f, DICT)) {
  if (!l || l[0] === ' ') continue; const [head, gloss] = l.split(' | '), p = head.split(' '), n = parseInt(p[3], 16);
  const rude = /\b(offensive|obscene|vulgar|disparaging|derogatory|ethnic slur|insulting terms?)\b/i.test(gloss);
  for (let i = 0; i < n; i++) { const w = p[4 + i * 2].replace(/\(.*/, ''); if (/^[a-z]+$/.test(w)) { const s = senses.get(w) ?? senses.set(w, [0, 0]).get(w); s[0]++; if (rude) s[1]++; } }
}
function bases(w) {
  const out = [w], cut = (n, add = '') => out.push(w.slice(0, -n) + add);
  if (/[^s]s$/.test(w)) { cut(1); if (/es$/.test(w)) cut(2); if (/ies$/.test(w)) cut(3, 'y'); }
  for (const end of ['ed', 'ing', 'er', 'est']) if (w.endsWith(end)) { const n = end.length, s = w.slice(0, -n); cut(n); cut(n, 'e'); if (s.at(-1) === s.at(-2)) cut(n + 1); if (s.endsWith('i')) cut(n + 1, 'y'); }
  return out;
}
const crude = (w) => bases(w).some((b) => refuse.has(b)) || bases(w).some((b) => { const s = senses.get(b); return s && s[1] === s[0]; });
const more = new Set(NEW), rude = [];
for (const s of [10, 20, 35, 40, 50, 55, 60, 70, 80]) for (const kind of ['english', 'american', 'british', 'british_z', 'canadian', 'australian', 'variant_1', 'british_variant_1', 'canadian_variant_1', 'australian_variant_1']) {
  const f = `${FINAL}/${kind}-words.${s}`; if (!existsSync(f)) continue;
  for (const w of readFileSync(f, 'latin1').split('\n')) {
    if (!/^[a-z]{3,7}$/.test(w) || have.has(w) || more.has(w) || (s === 80 && !bases(w).some((b) => senses.has(b)))) continue;
    if (crude(w)) rude.push(w); else more.add(w);
  }
}
for (const w of more) if (have.has(w)) more.delete(w);
writeFileSync(new URL('more.txt', DATA), [...more].map((w) => w.toUpperCase()).sort().join('\n'));
console.log(more.size, 'more words;', rude.length, 'refused:', rude.join(' '));

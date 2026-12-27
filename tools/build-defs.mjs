// Builds www/data/defs.json, a short meaning for every word that can stand on a board, from WordNet 3.1 (dev dependency
// wordnet-db) and tools/defs-own.mjs for what WordNet leaves out. { WORD: [part of speech, meaning, base form?] }
import { readFileSync, writeFileSync } from 'node:fs';
import { OWN, IRREGULAR, NONE } from './defs-own.mjs';
const DICT = new URL('../node_modules/wordnet-db/dict/', import.meta.url), DATA = new URL('../www/data/', import.meta.url), read = (f) => readFileSync(new URL(f, DICT), 'utf8').split('\n');
const json = (f) => JSON.parse(readFileSync(new URL(f, DATA), 'utf8'));
// the words that have a meaning already keep it: build-journey.mjs picks its words from them
const words = [...new Set([...[0, 1, 2, 3].flatMap((v) => json(`v${v}.json`)), ...json('daily.json'), ...Object.values(json('holiday.json')).flat()].flatMap((l) => l.words.map((w) => w[0])).concat(json('open.json').flatMap((s) => s.toUpperCase().split(' '))).concat(Object.keys(json('defs.json'))))].sort();

export const blocked = new Set(readFileSync(new URL('blocklist.txt', import.meta.url), 'utf8').split('\n').flatMap((l) => l.replace(/#.*/, '').split(/\s+/)).filter(Boolean));
const AWKWARD = /\b(sex\w*|genital\w*|copulat\w*|coit\w*|prostitut\w*|vagina\w*|penis|penile|scrot\w*|testic\w*|semen|vulva|breasts?|nipples?|anus|anal|rectum|buttocks|feces|fecal|faeces|excrement|urin\w*|defecat\w*|narcotic\w*|heroin|cocaine|marijuana|cannabis|slave\w*|negro\w*|suicid\w*|murder\w*|erotic\w*|nud\w*|naked|lust\w*|offensive|vulgar|obscene|slang|disparaging|ethnic slur|intercourse|homosexual\w*|lesbian\w*|drug|drugs|drunk\w*|intoxicat\w*|raped?|incest\w*|menstru\w*|abortion|castrat\w*)\b/i;
const clean = (t) => !AWKWARD.test(t) && !t.toLowerCase().split(/[^a-z]+/).some((w) => blocked.has(w));

const FILES = { 1: ['noun', 'noun'], 2: ['verb', 'verb'], 3: ['adj', 'adjective'], 4: ['adv', 'adverb'], 5: ['adj', 'adjective'] }, gloss = {};
for (const f of ['noun', 'verb', 'adj', 'adv']) for (const l of read('data.' + f)) { if (l[0] === ' ' || !l) continue; const [head, g] = l.split(' | '), n = parseInt(head.slice(14, 16), 16), names = head.slice(17).split(' ').filter((_, i) => i % 2 === 0).slice(0, n); gloss[f + head.slice(0, 8)] = [names.map((x) => x.replace(/\(\w+\)$/, '')), g]; }
const senses = new Map();
for (const l of read('index.sense')) { const m = l.match(/^([a-z]+)%(\d)\S* (\d+) (\d+) (\d+)/); if (m) { if (!senses.has(m[1])) senses.set(m[1], []); senses.get(m[1]).push({ kind: +m[2], at: m[3], no: +m[4], tags: +m[5] }); } }

function short(g) {
  let t = g.split(/;\s*"/)[0].split(/;|: /)[0].replace(/^\s*(\([^)]*\)\s*)+/, '').replace(/\s*\([^)]*\)/g, '').replace(/`/g, '').replace(/\s+/g, ' ').trim();
  if (t.length > 112) { const cut = t.slice(0, 104), at = Math.max(cut.lastIndexOf(', '), cut.lastIndexOf(' that '), cut.lastIndexOf(' which '), cut.lastIndexOf(' and ')); t = at > 32 ? cut.slice(0, at) : ''; }
  return (t.split("'").length % 2 ? t : t.replace(/'$/, '')).replace(/[,:.\s]+$/, '');
}
function look(lemma, kinds) {
  return (senses.get(lemma) ?? []).filter((s) => !kinds || kinds.includes(s.kind)).map((s) => { const [file, pos] = FILES[s.kind], [names, g] = gloss[file + s.at]; return { ...s, pos, text: names.includes(lemma) ? short(g) : '' }; })
    .filter((s) => s.text.length > 5 && clean(s.text)).sort((a, b) => b.tags - a.tags || a.no - b.no)[0];
}
const PLURAL = /men$|^(feet|geese|teeth|mice|children|media|spectra|stimuli|nuclei|indices|optima|termini|lives|leaves)$/;
const POS = { 1: 'noun', 2: 'verb', 3: 'adjective', 5: 'adjective' };
// the forms a word may come from: [base, parts of speech]
function bases(w) {
  const out = IRREGULAR[w] ? [[IRREGULAR[w], PLURAL.test(w) ? [1] : [2]]] : [], add = (b, k) => { if (b.length > 1 && b !== w) out.push([b, k]); };
  if (/s$/.test(w) && !/ss$/.test(w)) { add(w.slice(0, -1), [1, 2]); if (/es$/.test(w)) add(w.slice(0, -2), [1, 2]); if (/ies$/.test(w)) add(w.slice(0, -3) + 'y', [1, 2]); if (/ves$/.test(w)) { add(w.slice(0, -3) + 'f', [1]); add(w.slice(0, -3) + 'fe', [1]); } }
  for (const end of ['ed', 'ing']) if (w.endsWith(end)) { const s = w.slice(0, -end.length); add(s + 'e', [2]); add(s, [2]); if (s.at(-1) === s.at(-2)) add(s.slice(0, -1), [2]); if (end === 'ed' && s.endsWith('i')) add(s.slice(0, -1) + 'y', [2]); }
  for (const end of ['er', 'est']) if (w.endsWith(end)) { const s = w.slice(0, -end.length); add(s, [3, 5]); add(s + 'e', [3, 5]); if (s.at(-1) === s.at(-2)) add(s.slice(0, -1), [3, 5]); if (s.endsWith('i')) add(s.slice(0, -1) + 'y', [3, 5]); }
  return out;
}
const out = {}, missing = [];
for (const W of words) {
  const w = W.toLowerCase(); if (OWN[w]) { const [pos, text, of] = OWN[w].split('|'); out[W] = of ? [pos, text, of] : [pos, text]; continue; }
  const own = bases(w).map(([b, k]) => [b, k, OWN[b]?.split('|')]).find(([, k, o]) => o && !o[2] && k.some((x) => POS[x] === o[0])); if (own) { out[W] = [own[2][0], own[2][1], own[0]]; continue; }
  const self = look(w), via = bases(w).map(([b, k]) => { const s = look(b, k); return s && { ...s, of: b }; }).filter(Boolean).sort((a, b) => b.tags - a.tags)[0];
  const best = via && (!self || IRREGULAR[w] || via.tags > self.tags) ? via : self;
  if (best) out[W] = best.of ? [best.pos, best.text, best.of] : [best.pos, best.text]; else if (!NONE.has(w)) missing.push(w);
}
// the meaning itself is the game's own, written for the base word; WordNet only decides which base and part of speech
const MEANING = JSON.parse(readFileSync(new URL('meanings.json', import.meta.url), 'utf8')), stale = [];
for (const [W, d] of Object.entries(out)) { const own = MEANING[`${d[2] ?? W.toLowerCase()}|${d[0]}`]; if (own) d[1] = own; else stale.push(W); }
if (stale.length) console.log(stale.length, 'still in WordNet words:', stale.join(' '));
writeFileSync(new URL('defs.json', DATA), JSON.stringify(out));
writeFileSync(new URL('WORDNET-LICENSE.txt', DATA), read('data.noun').slice(0, 29).map((l) => l.replace(/^\s+\d+ ?/, '').trimEnd()).join('\n').trim() + '\n');
console.log(words.length, 'words,', Object.keys(out).length, 'with a meaning,', missing.length, 'missing:\n' + missing.join(' '));

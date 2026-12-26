// Every board in the game by name. read(file) fetches a data file; each is fetched once, when first needed.
//   { kind: 'journey', i, lane }  { kind: 'daily', day }  { kind: 'holiday', id, i }  { kind: 'open', n, lane }  { kind: 'run', day, step }  { kind: 'room', level }
import { arrange, random, shuffled } from './layout.js';
import { PER_VOYAGE } from './economy.js';

// lane: -2 to 2, how far a board leans to easy or hard for this player (see pace.js); 0 is the ordinary board
const LANE = { '-2': '-easiest', '-1': '-easy', 0: '', 1: '-hard', 2: '-hardest' };

export function createLevels(read) {
  const files = new Map(), get = (f) => { if (!files.has(f)) { const p = read(f); files.set(f, p); p.catch(() => files.delete(f)); } return files.get(f); };
  // a board made on the spot from one of 1,000 letter sets, walked in a fixed scattered order so none comes back early
  async function made(n, target) {
    const sets = await get('open.json'), [base, ...subs] = sets[(n * 387 + 113) % sets.length].split(' '), rnd = random(n * 7919 + 17);
    let words = null; for (let t = Math.min(target, subs.length); !words; t--) words = arrange(base, subs, t, rnd);
    return { letters: shuffled([...base.toUpperCase()], rnd).join(''), words };
  }
  const KINDS = {
    journey: async ({ i, lane = 0 }) => (await get(`v${Math.floor(i / PER_VOYAGE)}${LANE[lane]}.json`))[i % PER_VOYAGE],
    daily: async ({ day }) => { const d = await get('daily.json'); return d[day % d.length]; },
    holiday: async ({ id, i }) => (await get('holiday.json'))[id][i],
    open: ({ n, lane = 0 }) => made(n, 8 + (n % 3) + lane * 2),
    run: ({ day, step }) => made(day * 5 + step + 331, 6 + step),            // the Night run climbs from 6 words to 10
    room: async ({ level }) => level,
  };
  return { levelFor: (ref) => KINDS[ref.kind](ref) };
}

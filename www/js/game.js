// The rules of one level, with no screen in sight. level = { letters, words: [[WORD, x, y, down]] }
import { random, shuffled } from './layout.js';
export const cellsOf = ([w, x, y, d]) => [...w].map((_, i) => (d ? `${x},${y + i}` : `${x + i},${y}`));

// n squares of a level that carry a glass tile, always the same for the same seed
export const markCells = (level, seed, n) => shuffled([...new Set(level.words.flatMap(cellsOf))], random(seed)).slice(0, n);

export function createGame(level, isWord, saved = {}, { rnd = Math.random, marks = [] } = {}) {
  const spots = new Map(level.words.map((w) => [w[0], cellsOf(w)]));
  const cells = [...new Set([...spots.values()].flat())];
  // an update may put another board under the same number: a save with a word or a square this one lacks is not its own
  const strange = (list, ok) => Array.isArray(list) && list.some((x) => !ok(x)); if (strange(saved.found, (w) => spots.has(w)) || strange(saved.open, (c) => cells.includes(c))) saved = {};
  const kept = (list, ok) => new Set(Array.isArray(list) ? list.filter(ok) : []);   // a save may be older than this level
  const found = kept(saved.found, (w) => spots.has(w)), bonus = kept(saved.bonus, isWord), open = kept(saved.open, (c) => cells.includes(c));
  for (const w of found) spots.get(w).forEach((c) => open.add(c));
  const done = () => found.size === spots.size;
  // words whose every cell is now open (by tools or by the words crossing them) count as found
  function settle() {
    const fresh = [];
    for (const [w, at] of spots) if (!found.has(w) && at.every((c) => open.has(c))) { found.add(w); fresh.push(w); }
    return fresh;
  }
  settle(); let hints = Number.isInteger(saved.hints) ? saved.hints : 0, helped = saved.helped === true;                             // a tool was used on this board
  const glass = new Set(marks.filter((c) => cells.includes(c) && !open.has(c)));   // still waiting on the board
  const pickUp = () => { const got = [...glass].filter((c) => open.has(c)); got.forEach((c) => glass.delete(c)); return got; };
  const any = (list) => list[Math.floor(rnd() * list.length)], hidden = (list) => list.filter((c) => !open.has(c));
  const unfinished = () => [...spots].filter(([w]) => !found.has(w)).map(([, at]) => at);
  // which squares each tool opens
  const TOOLS = {
    drop: () => [any(hidden(cells))],
    nib: (cell) => hidden(cells).filter((c) => c === cell),
    sweep() { const pick = []; for (const at of unfinished().sort(() => rnd() - .5)) { const c = any(hidden(at).filter((x) => !pick.includes(x))); if (c && pick.length < 5) pick.push(c); } return pick; },
    birds: () => [...new Set(hidden(unfinished().map((at) => at[0])))].slice(0, 3),
  };
  return {
    cells, found, bonus, open, spots, glass,
    get done() { return done(); }, get helped() { return helped; }, get hints() { return hints; },
    guess(w) {
      if (w.length < 3) return { kind: 'short' };
      if (found.has(w) || bonus.has(w)) return { kind: 'repeat', cells: spots.get(w) };
      if (spots.has(w)) {
        found.add(w); const at = spots.get(w); at.forEach((c) => open.add(c));
        return { kind: 'word', cells: at, also: settle(), glass: pickUp(), done: done() };
      }
      if (isWord(w)) { bonus.add(w); return { kind: 'bonus' }; }
      return { kind: 'wrong' };
    },
    // drop, nib (with a cell), sweep or birds; null when there is nothing for it to open
    tool(kind, cell) {
      const opened = TOOLS[kind](cell).filter(Boolean); if (!opened.length) return null; helped = true; hints++;
      opened.forEach((c) => open.add(c));
      return { cells: opened, words: settle(), glass: pickUp(), done: done() };
    },
    // a free letter for a player who is stuck: the start of a word with nothing open, and never the last square
    gift() {
      const left = hidden(cells); if (left.length < 2) return null;
      const starts = unfinished().filter((at) => at.every((c) => !open.has(c))).map((at) => at[0]), k = any(starts.length ? starts : left);
      open.add(k); hints++; return { cells: [k], words: settle(), glass: pickUp(), done: done() };
    },
    // what the others in a room have found and opened; answers with the squares that are new here
    merge(they) {
      const was = new Set(open); for (const w of they.found) if (spots.has(w)) { found.add(w); spots.get(w).forEach((c) => open.add(c)); }
      for (const c of they.open) if (cells.includes(c)) open.add(c); settle(); return { cells: [...open].filter((c) => !was.has(c)), done: done() };
    },
    save: () => ({ found: [...found], bonus: [...bonus], open: [...open], ...(helped && { helped }), ...(hints && { hints }) }),
  };
}

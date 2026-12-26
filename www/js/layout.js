// Arranges words into a crossword. Shared by the level builder and by the boards made while playing.
const MAX = 8;
// a seeded random: the same seed always gives the same board
export const random = (seed) => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const shuffled = (a, rnd) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// one attempt: place words where they cross, never touching another word sideways and never lying on top of one
function attempt(words, target, rnd) {
  const cells = new Map(), placed = [], at = (x, y) => cells.get(x + ',' + y);
  let x0 = 0, y0 = 0, x1 = 0, y1 = 0, crossings = 0;
  const put = (w, x, y, d) => { [...w].forEach((c, i) => { const k = d ? `${x},${y + i}` : `${x + i},${y}`; if (cells.has(k)) crossings++; cells.set(k, c); }); placed.push([w, x, y, d]); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, d ? x : x + w.length - 1); y1 = Math.max(y1, d ? y + w.length - 1 : y); };
  put(words[0], 0, 0, rnd() < .5 ? 1 : 0);
  for (const w of words.slice(1)) {
    if (placed.length === target) break;
    let best = null;
    for (const [k, c] of cells) for (let i = 0; i < w.length; i++) if (w[i] === c) for (const d of [0, 1]) {
      const [cx, cy] = k.split(',').map(Number), x = d ? cx : cx - i, y = d ? cy - i : cy, dx = d ? 0 : 1, dy = d ? 1 : 0;
      if (at(x - dx, y - dy) || at(x + dx * w.length, y + dy * w.length)) continue;
      let hits = 0, ok = true, last = false;
      for (let j = 0; j < w.length && ok; j++) {
        const px = x + dx * j, py = y + dy * j, h = at(px, py);
        if (h) { ok = h === w[j] && !last; hits++; } else if (at(px + dy, py + dx) || at(px - dy, py - dx)) ok = false;
        last = !!h;
      }
      if (!ok) continue;
      const W = Math.max(x1, x + dx * (w.length - 1)) - Math.min(x0, x) + 1, H = Math.max(y1, y + dy * (w.length - 1)) - Math.min(y0, y) + 1;
      if (W > MAX || H > MAX) continue;
      const score = hits * 6 - W * H * .35 - Math.abs(W - H) * .5 + rnd();
      if (!best || score > best.score) best = { score, x, y, d };
    }
    if (best) put(w, best.x, best.y, best.d);
  }
  return { words: placed.map(([w, x, y, d]) => [w.toUpperCase(), x - x0, y - y0, d]), score: placed.length * 10 + crossings * 2 - (x1 - x0 + 1) * (y1 - y0 + 1) * .2 };
}
// base first, then `target` words in all from `words`, longer ones preferred; null when they do not fit together
export function arrange(base, words, target, rnd, tries = 24) {
  let best = null;
  for (let t = 0; t < tries; t++) {
    const l = attempt([base, ...shuffled(words, rnd).sort((a, b) => (b.length - a.length) + (rnd() - .5) * 2.5)], target, rnd);
    if (l.words.length === target && (!best || l.score > best.score)) best = l;
  }
  return best?.words ?? null;
}

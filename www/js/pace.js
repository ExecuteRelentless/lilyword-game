// Boards that follow the player. A step is 1 word more or fewer on the same letters, so nothing ever turns simple: 2 quick
// boards bring a step up (ordinary ones between them do not matter), a struggle a step down, and below 0 every board without a struggle leads back up.
// Steps run from -2 (easiest) to 2. Only the journey and Open water move; a daily or a race is the same for everyone.
const SIDE = 2, AWAY = 45000, UP_AFTER = 2;
// seconds a word may take: under the first is quick, over the second is a struggle; more letters take longer
const quick = (letters) => 8 + letters, slow = (letters) => 16 + letters * 2;

// the step for the board called key; a board already begun keeps the one it was dealt with
export function lane(p, key, board, moves = true) {
  const s = p.pace; if (s.key === key) return s.lane;
  Object.assign(s, { key, lane: board || !moves || !p.set.pace ? 0 : s.step, ms: 0, tools: 0, at: 0 }); return s.lane;
}
export function tick(p, now) { const s = p.pace, gap = now - s.at; if (s.at && gap > 0) s.ms += gap > 10 * 60000 ? 0 : Math.min(gap, AWAY); s.at = now; }
export function aid(p) { p.pace.tools++; }
// the board is done: 1 when the next one is harder, -1 when it is easier, else 0
export function settle(p, { words, letters }) {
  const s = p.pace, each = s.ms / 1000 / words, was = s.step;
  if (s.tools > 1 || each > slow(letters)) { s.step = Math.max(-SIDE, s.step - 1); s.hot = 0; }
  else if (s.step < 0) { s.step++; s.hot = 0; }
  else if (!s.tools && each < quick(letters)) { if (++s.hot >= UP_AFTER) { s.step = Math.min(SIDE, s.step + 1); s.hot = 0; } }
  return s.step - was;
}

// One board's patience: a player who keeps trying and finds nothing gets a free letter. second() is called for every
// second of play and answers true when it is time. Whoever has not tried since the last word or letter is away, not stuck.
const PATIENCE = 60, PATIENCE_EASY = 40, GIFTS = 3;
export function createStuck(step = 0) {
  let waited = 0, tried = false, left = GIFTS; const again = () => { waited = 0; tried = false; };
  return { tried: () => { tried = true; }, found: again, second() { if (!left || ++waited < (step < 0 ? PATIENCE_EASY : PATIENCE) || !tried) return false; again(); left--; return true; } };
}

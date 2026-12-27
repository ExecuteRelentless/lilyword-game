// Everything the player owns, and every number that pays or costs. Nothing here knows about the screen or the clock.
export const LEVELS = 2400, PER_HOUR = 10, PER_PLACE = 50, PER_VOYAGE = 600;
const START = 150, PRICE = { drop: 25, nib: 50, sweep: 90 }, PAY = { level: 5, hour: 30, place: 100, bonus: 1, jar: 10, daily: 30, streak: 3 }, JAR = 10, STREAK_CAP = 7,
  GIFT = 15, GIFT_7 = 50, GOAL = 15;
export const MONTH_TIERS = [15, 30, 45, 60];

export const fresh = () => ({
  v: 2, rev: 0, level: 0, board: null, open: { n: 0, board: null }, ink: START, birds: 0, words: 0, jar: 0,
  dailies: {}, lastDaily: -1, streak: 0, best: 0, gift: { day: -1, run: 0 }, goals: { day: -1, list: [] },
  review: { ms: 0, at: 0, asks: [] }, run: { day: -1, step: 0, strikes: 0, over: false, board: null }, months: {}, weekend: { wk: -1, n: 0, best: [] },
  events: {}, pieces: {}, avatar: '', name: -1, hide: [], told: [], pace: { step: 0, hot: 0, key: '', lane: 0, ms: 0, tools: 0, at: 0 },
  set: { sound: true, haptics: true, calm: false, defs: true, pace: true, help: true, sky: false },
});

// ---------- the save: every field is checked on its own, anything else is dropped
const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
const int = (min = 0, max = 1e9) => (v, f) => (Number.isInteger(v) && v >= min && v <= max ? v : f);
const bool = (v, f) => (typeof v === 'boolean' ? v : f);
const text = (re) => (v, f) => (typeof v === 'string' && re.test(v) ? v : f);
const list = (ok, max) => (v, f) => (Array.isArray(v) ? v.filter(ok).slice(0, max) : f);
const shape = (fields) => (v, f) => (isObj(v) ? Object.fromEntries(Object.entries(fields).map(([k, fn]) => [k, fn(v[k], f[k])])) : f);
const map = (key, value, blank) => (v, f) => (isObj(v) ? Object.fromEntries(Object.entries(v).filter(([k, x]) => key.test(k) && (blank ? isObj(x) : value(x) !== undefined)).map(([k, x]) => [k, value(x, blank)])) : f);
const word = (w) => typeof w === 'string' && /^[A-Z]{3,8}$/.test(w), whole = (n) => Number.isInteger(n) && n >= 0;
const board = (v) => (isObj(v) ? { found: list(word, 40)(v.found, []), bonus: list(word, 400)(v.bonus, []), open: list((c) => typeof c === 'string' && /^\d{1,2},\d{1,2}$/.test(c), 100)(v.open, []), ...(v.helped === true && { helped: true }), ...(whole(v.hints) && v.hints > 0 && { hints: Math.min(v.hints, 99) }) } : null);
const day = int(-1);
const SAVE = shape({
  v: () => 2, rev: int(), level: int(0, LEVELS), board, open: shape({ n: int(), board }), ink: int(), birds: int(), words: int(), jar: int(0, JAR - 1),
  dailies: map(/^\d{1,6}$/, shape({ live: bool, board }), { live: false, board: null }), lastDaily: day, streak: int(), best: int(), gift: shape({ day, run: int() }),
  goals: shape({ day, list: list((g) => isObj(g) && typeof g.k === 'string' && whole(g.n), 3) }),
  review: shape({ ms: int(), at: int(0, 4e12), asks: list(whole, 3) }), run: shape({ day, step: int(0, 5), strikes: int(0, 3), over: bool, board }), months: map(/^\d{4}-\d{2}$/, shape({ days: int(0, 2 ** 31 - 1), n: int(0, 200) }), { days: 0, n: 0 }),
  weekend: shape({ wk: day, n: int(), best: list(whole, 3) }), events: map(/^[a-z]+-\d+$/, shape({ n: int(), claimed: list(whole, 12), board, started: day }), { n: 0, claimed: [], board: null, started: -1 }),
  pieces: map(/^[a-z]+(-\d+)+$/, int()), avatar: text(/^[a-z]+(-\d+)+$/), name: int(-1, 31), hide: list((s) => typeof s === 'string' && s.length < 24, 20), told: list((s) => typeof s === 'string' && s.length < 24, 20),
  pace: shape({ step: int(-2, 2), hot: int(0, 1), key: text(/^[a-z]\d{1,9}$/), lane: int(-2, 2), ms: int(), tools: int(), at: int(0, 4e12) }),
  set: shape({ sound: bool, haptics: bool, calm: bool, defs: bool, pace: bool, help: bool, sky: bool }),
});
export function load(raw) { let p; try { p = JSON.parse(raw); } catch { /* unreadable: start fresh */ } return SAVE(p, fresh()); }

// the save is kept twice (web storage and the phone's own preferences); take the newest copy that can be read
export function newest(a, b) {
  const rev = (raw) => { try { const p = JSON.parse(raw); return isObj(p) ? p.rev || 0 : -1; } catch { return -1; } };
  return rev(b) > rev(a) ? b : rev(a) >= 0 ? a : null;
}

// ---------- earning and spending
export const price = (tool) => PRICE[tool] ?? 0;
export const canUse = (p, tool) => (tool === 'birds' ? p.birds > 0 : p.ink >= price(tool));
export function spend(p, tool) { if (!canUse(p, tool)) return false; if (tool === 'birds') p.birds--; else p.ink -= price(tool); return true; }
// a piece of glass is kept with the day it was found; finding it again changes nothing
export function earn(p, { ink = 0, birds = 0, piece, day = 0 }) { p.ink += ink; p.birds += birds; if (piece) p.pieces[piece] ??= Math.max(0, day); return ink; }

export const where = (i) => ({ voyage: Math.floor(i / PER_VOYAGE), place: Math.floor(i / PER_PLACE) % 12, hour: Math.floor((i % PER_PLACE) / PER_HOUR), step: i % PER_HOUR });
// returns the ink earned; only the level the player is on pays
export function winLevel(p, i, day = 0) {
  if (i !== p.level || i >= LEVELS) return 0;
  p.level++; p.board = null; if (p.level % PER_HOUR === 0 && p.level <= PER_VOYAGE) { const { place, hour } = where(i); earn(p, { piece: `place-${place + 1}-${hour + 1}`, day }); }
  return earn(p, { ink: PAY.level + (p.level % PER_HOUR ? 0 : PAY.hour) + (p.level % PER_PLACE ? 0 : PAY.place) });
}
export function winOpen(p, n) {                                            // after the journey the boards never end
  if (n !== p.open.n) return 0;
  p.open = { n: n + 1, board: null }; return earn(p, { ink: PAY.level + (p.open.n % PER_HOUR ? 0 : PAY.hour) });
}
export function addBonus(p) { const full = ++p.jar === JAR; if (full) p.jar = 0; return earn(p, { ink: full ? PAY.jar : PAY.bonus }); }

// ---------- the daily
export const dayNumber = (d) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
// a day or two "behind" the last solve is a time zone, not a new puzzle
export const dailyDone = (p, today) => p.lastDaily >= today && p.lastDaily - today <= 2;
export const dateOf = (day) => { const d = new Date(day * 864e5), month = d.getUTCMonth() + 1; return { ym: `${d.getUTCFullYear()}-${String(month).padStart(2, '0')}`, month, d: d.getUTCDate() }; };
export const monthOf = (p, ym) => { const { days, n } = p.months[ym] ?? { days: 0, n: 0 }; return { n, solved: (d) => !!(days & (1 << (d - 1))) }; };
const month = (p, ym) => (p.months[ym] ??= { days: 0, n: 0 });
// a daily that is not finished waits with its own board; live: it was begun on its own day
export const dailyOf = (p, day) => p.dailies[day] ?? { live: false, board: null };
export function keepDaily(p, day, today, board) {
  p.dailies[day] = { live: dailyOf(p, day).live || day === today, board }; for (const d in p.dailies) if (today - d > 400) delete p.dailies[d];
}
// any day can be solved once; the streak moves for today's puzzle, and for yesterday's when it was begun in time
export function winDaily(p, day, today = day, live = false) {
  const { ym, d } = dateOf(day); if (monthOf(p, ym).solved(d) || (day === today && dailyDone(p, today))) return 0;
  month(p, ym).days |= 1 << (d - 1); delete p.dailies[day]; if (day !== today && !(live && day === today - 1 && p.lastDaily < day)) return earn(p, { ink: PAY.daily });
  p.streak = p.lastDaily === day - 1 ? p.streak + 1 : 1; p.best = Math.max(p.best, p.streak); p.lastDaily = day;
  return earn(p, { ink: PAY.daily + PAY.streak * Math.min(p.streak, STREAK_CAP) });
}
// glass tiles found in a daily count for its month; answers with the pieces they complete
export function collect(p, day, n) {
  const { ym, month: no } = dateOf(day), m = month(p, ym), was = m.n; m.n = Math.min(200, was + n);
  return MONTH_TIERS.flatMap((t, i) => { const piece = `month-${no}-${i + 1}`; if (was >= t || m.n < t || piece in p.pieces) return []; earn(p, { piece, day }); return [piece]; });
}
export const streakNow = (p, today) => (p.lastDaily >= today - 1 ? p.streak : 0);

// ---------- the first open of a day, and the day's goals
export function claimGift(p, today) {
  const { day, run } = p.gift; if (day >= today && day - today <= 2) return null;
  p.gift = { day: today, run: day === today - 1 ? run + 1 : 1 }; const seventh = p.gift.run % 7 === 0, got = { ink: seventh ? GIFT_7 : GIFT, birds: seventh ? 1 : 0 }; earn(p, got); return got;
}
const GOALS = { word: [25, 'Find 25 words'], level: [3, 'Finish 3 levels'], bonus: [5, 'Find 5 bonus words'], daily: [1, 'Solve today’s puzzle'], clean: [1, 'Finish a level without tools'], long: [3, 'Find 3 words of 6 letters or more'] };
const see = ({ k, n }) => ({ k, n, of: GOALS[k][0], text: GOALS[k][1] });
export function goalsOn(p, today) {
  if (p.goals.day !== today || p.goals.list.some((g) => !GOALS[g.k])) {
    const pool = Object.keys(GOALS).filter((k) => k !== 'long' || p.level >= 80), list = [];
    for (let h = today * 2654435761 >>> 0; list.length < 3; h = Math.imul(h ^ (h >>> 15), 2246822519) + 1 >>> 0) list.push({ k: pool.splice(h % pool.length, 1)[0], n: 0 });
    p.goals = { day: today, list };
  }
  return p.goals.list.map(see);
}
export function goal(p, today, kind, n = 1) {
  goalsOn(p, today); const g = p.goals.list.find((x) => x.k === kind), of = GOALS[kind]?.[0]; if (!g || g.n >= of) return { ink: 0, birds: 0 };
  g.n = Math.min(of, g.n + n); if (g.n < of) return { ink: 0, birds: 0 };
  const got = { ink: GOAL, birds: p.goals.list.every((x) => x.n >= GOALS[x.k][0]) ? 1 : 0, text: GOALS[kind][1] }; earn(p, got); return got;
}

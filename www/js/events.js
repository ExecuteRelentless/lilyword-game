// What the events ask for and what they pay. The calendar says what is on; this keeps score in the save.
import { earn } from './economy.js';
import { HOLIDAYS, eventsOn, weekNo } from './calendar.js';

const blank = () => ({ n: 0, claimed: [], board: null, started: -1 }), NONE = Object.freeze({ ink: 0 });
export const RUN = 12;                                                   // levels in a holiday
export const progressOf = (p, e) => p.events[e.id] ?? blank();
// the event's own record in the save, made when it is first played
export const recordOf = (p, e, day = -1) => (p.events[e.id] ??= { ...blank(), started: day });

const KINDS = {
  // 12 levels of the holiday, in order: 5 ink each, and 200 with the holiday's piece at the end
  holiday(p, e, { level, day }) {
    const r = recordOf(p, e, day); if (level !== r.n || r.n >= RUN) return NONE;
    r.n++; r.board = null; const last = r.n === RUN, got = { ink: 5 + (last ? 200 : 0), ...(last && { piece: `holiday-${HOLIDAYS[e.holiday].no}` }) };
    earn(p, { ...got, day }); return got;
  },
  // glass tiles on journey boards
  hunt(p, e, { glass }) {
    if (!glass) return NONE; const r = recordOf(p, e); r.n += glass; let ink = 0;
    HUNT.forEach(([at, pay], i) => { if (r.n >= at && !r.claimed.includes(i)) { r.claimed.push(i); ink += pay; } }); earn(p, { ink }); return { ink };
  },
  // a piece of the picture for every 2 levels
  mosaic(p, e, { finished, day }) {
    if (!finished) return NONE; const r = recordOf(p, e); if (r.n >= MOSAIC * 2) return NONE; r.n++;
    if (r.n < MOSAIC * 2) return { ink: 0, step: r.n % 2 === 0 }; const got = { ink: 150, piece: `week-${e.wk}` }; earn(p, { ...got, day }); return got;
  },
  // words found, against the player's own best 3 weekends
  tally(p, e, { word }) {
    if (!word) return NONE; const { marks } = weekend(p, e.wk); p.weekend.n++; const ink = marks.reduce((s, m, i) => s + (p.weekend.n === m + (p.weekend.best.includes(m) ? 1 : 0) ? TALLY[i] : 0), 0); earn(p, { ink }); return { ink };
  },
};
export const HUNT = [[15, 30], [35, 60], [60, 120]], MOSAIC = 12;
const TALLY = [20, 30, 50], STARTERS = [90, 60, 30];                       // marks to pass before there are 3 weekends to beat
function weekend(p, wk) {
  if (p.weekend.wk !== wk) p.weekend = { wk, n: 0, best: [...p.weekend.best, ...(p.weekend.n ? [p.weekend.n] : [])].sort((a, b) => b - a).slice(0, 3) };
  const { n, best } = p.weekend; return { n, marks: [...best, ...STARTERS.slice(0, 3 - best.length)].sort((a, b) => a - b) };
}
export const tallyOf = (p, date) => weekend(p, weekNo(date));
// every weekly event hears what happened: { word }, { glass: n } or { finished }
export const tell = (p, date, action) => eventsOn(date).filter((e) => e.kind !== 'holiday').map((event) => ({ event, got: advance(p, event, action) }));
export function dropOld(p, date) { for (const id in p.events) { const [kind, n] = id.split('-'); if (!HOLIDAYS[kind] && +n < weekNo(date)) delete p.events[id]; } }

// ---------- the Night run: 5 boards once a day, no tools, 3 misses on a board and it is over
const NIGHT = [5, 10, 15, 20, 40], TRIES = 3;
export function nightRun(p, day) { if (p.run.day !== day) p.run = { day, step: 0, strikes: 0, over: false, board: null }; return p.run; }
export function runWin(p, day, step) {
  const r = nightRun(p, day); if (r.over || step !== r.step) return 0;
  r.step++; r.strikes = 0; r.board = null; r.over = r.step === NIGHT.length; return earn(p, { ink: NIGHT[step] });
}
// answers with the misses still allowed on this board
export function runMiss(p, day) { const r = nightRun(p, day); if (r.over) return 0; r.strikes++; if (r.strikes >= TRIES) r.over = true; return TRIES - r.strikes; }

// tell an event what just happened; answers with what it paid
export const advance = (p, event, action) => KINDS[event.kind](p, event, action);

// holidays the player began and did not finish, once their days are over
export function unfinished(p, date) {
  return Object.entries(p.events).flatMap(([id, r]) => {
    const [holiday, year] = id.split('-'), h = HOLIDAYS[holiday]; if (!h?.scene || p.hide.includes(holiday) || !r.n && !r.board || r.n >= RUN) return [];
    if (eventsOn(date).some((e) => e.id === id)) return [];
    return [{ id, kind: 'holiday', holiday, name: `${h.name} ${year}`, scene: h.scene, over: true, daysLeft: 0 }];
  });
}

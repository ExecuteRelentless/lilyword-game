// What kind of board is being played: where it is, what it is called, where its half-finished state is kept, and what
// winning it does. play.js draws every board the same way and asks here for the rest.
import { app, count, today, now, say } from '../app.js';
import { PLACES, HOURS, HOLIDAY_HOUR } from '../places.js';
import { where, winLevel, winDaily, dailyOf, keepDaily, winOpen, collect, goal, earn, LEVELS, PER_HOUR } from '../economy.js';
import { markCells } from '../game.js';
import { advance, recordOf, progressOf, tell, nightRun, runWin, runMiss, RUN, HUNT } from '../events.js';
import { eventsOn } from '../calendar.js';
import { lane } from '../pace.js';
import { leaning } from '../sky.js';
import { WEB, shut } from '../edition.js';

const at = (place, hour, step = 0) => ({ place, scene: PLACES[place], hour: leaning(HOURS, hour, step), h: hour });
const journeySpot = (i) => { const w = where(Math.min(i, LEVELS - 1)); return { ...at(w.place, w.hour, w.step), step: w.step }; };
const openSpot = (n) => ({ ...at((Math.floor(n / PER_HOUR) * 7) % 12, Math.floor(n / PER_HOUR) % 5, n % PER_HOUR), step: n % PER_HOUR });

// while the Glass hunt is on, every new journey board carries 3 glass tiles
const hunting = () => { if (WEB) return false; const e = eventsOn(now()).find((x) => x.kind === 'hunt'); return e && progressOf(app.P, e).claimed.length < HUNT.length; };
const huntMarks = (seed) => ({ marks: (level) => (hunting() ? markCells(level, seed, 3) : []), found: (n) => { hear({ glass: n }); return []; } });

// counts: false for a replay, which is for fun and changes nothing
const KIND = {
  journey: (c, P) => ({
    spot: journeySpot(c.i), sub: `Level ${c.i + 1}`, counts: c.i === P.level, saved: c.i === P.level ? P.board : null, keep: (b) => { if (c.i === P.level) P.board = b; },
    win: () => { const had = Object.keys(P.pieces).length, ink = winLevel(P, c.i, today()); return { ink, line: Object.keys(P.pieces).length > had && !WEB ? 'and more of your album' : shut(WEB, c.i + 1) ? 'and the last free level' : '' }; }, line: `Level ${c.i + 1}`, ten: [`l${c.i - c.i % PER_HOUR}`, c.i % PER_HOUR],
    next: shut(WEB, c.i + 1) ? null : c.i + 1 < LEVELS ? { kind: 'journey', i: c.i + 1 } : { kind: 'open', n: P.open.n }, travels: true, ...(c.i === P.level && huntMarks(c.i)),
  }),
  open: (c, P) => ({
    spot: openSpot(c.n), title: 'Open water', sub: `Board ${c.n + 1}`, counts: true, saved: P.open.board, keep: (b) => { P.open.board = b; },
    win: () => ({ ink: winOpen(P, c.n) }), line: `Board ${c.n + 1}`, ten: [`o${c.n - c.n % PER_HOUR}`, c.n % PER_HOUR], next: { kind: 'open', n: c.n + 1 }, travels: true, ...huntMarks(c.n + 5000),
  }),
  daily: (c, P) => { const { live: begun, board } = dailyOf(P, c.day), live = begun || c.day === today(); return {
    spot: at((c.day * 5) % 12, c.day % 5), title: c.day === today() ? 'Today' : 'Daily puzzle', sub: new Date(c.day * 864e5).toLocaleDateString(undefined, { month: 'long', day: 'numeric', timeZone: 'UTC' }), counts: true,
    saved: board, keep: (b) => { if (live) P.dailies[c.day] ??= { live, board: b }; keepDaily(P, c.day, today(), b); },
    marks: (level) => markCells(level, c.day, 2 + c.day % 2), found: (n) => collect(P, c.day, n).map(() => 'A new piece of glass for this month'),
    win: () => { const ink = winDaily(P, c.day, today(), live), counted = ink > 0 && P.lastDaily === c.day; if (counted) track('daily'); return { ink, line: counted ? `Daily streak: ${count(P.streak, 'day')}` : '' }; }, line: 'Solved', share: c.day,
  }; },
  holiday: (c, P) => { const { n, board } = progressOf(P, c.event), mine = c.i === n; return {
    spot: { scene: c.event.scene, hour: HOLIDAY_HOUR, step: c.i }, title: c.event.name, sub: `Level ${c.i + 1} of ${RUN}`, counts: mine, saved: mine ? board : null,
    keep: (b) => { if (mine) recordOf(P, c.event, today()).board = b; }, win: () => { const r = advance(P, c.event, { level: c.i, day: today() }); return { ...r, line: r.piece ? 'and its card for your album' : '' }; },
    line: `Level ${c.i + 1} of ${RUN}`, ten: [c.event.holiday, c.i, RUN], next: c.i + 1 < RUN ? { ...c, i: c.i + 1 } : null,
  }; },
  run: (c, P) => { const r = nightRun(P, c.day); return {
    spot: { ...at((c.day * 7 + 3) % 12, 4), step: c.step }, title: 'Night run', sub: `Board ${c.step + 1} of 5`, counts: true, bare: true, saved: r.board, keep: (b) => { nightRun(P, c.day).board = b; },
    miss: () => runMiss(P, c.day), left: 3 - r.strikes, win: () => ({ ink: runWin(P, c.day, c.step) }), line: `Night run, board ${c.step + 1} of 5`, ten: ['n', c.step, 5], next: c.step < 4 ? { ...c, step: c.step + 1 } : null,
  }; },
  room: (c, P) => { const s = [...c.level.letters].reduce((n, ch) => n * 31 + ch.charCodeAt(0) >>> 0, 7); return {
    sky: 0, spot: at(s % 12, (s >>> 4) % 5), title: app.room.state.mode === 'race' ? 'Race' : 'Together', counts: true, keep: () => {}, win: () => ({ ink: earn(P, { ink: 10 }) }), next: null, ...app.board(),
  }; },
};
export const modeOf = (c) => KIND[c.kind](c, app.P);
// the two endless roads follow the player: the board that comes next leans easier or harder. The first 5 levels only teach
export const paced = (c) => (c.kind === 'journey' ? c.i === app.P.level && c.i > 4 : c.kind === 'open' && c.n === app.P.open.n);
export const dealt = (c) => (paced(c) ? { ...c, lane: c.kind === 'journey' ? lane(app.P, 'j' + c.i, app.P.board) : lane(app.P, 'o' + c.n, app.P.open.board) } : c);
// the board that Continue opens
export const ahead = () => (shut(WEB, app.P.level) ? { kind: 'daily', day: today() } : app.P.level < LEVELS ? { kind: 'journey', i: app.P.level } : { kind: 'open', n: app.P.open.n });

// the weekly events hear what happened, and say so when they pay
function hear(action) { if (WEB) return; for (const { event, got } of tell(app.P, now(), { ...action, day: today() })) if (got.piece) say(`Mosaic finished. ${got.ink} ink and an album card`, 4000); else if (got.ink) say(`${event.name}: ${got.ink} ink`); }
// and so do the day's goals
export function track(kind, n = 1) {
  if (kind === 'word') hear({ word: 1 }); if (kind === 'level') hear({ finished: true });
  const r = goal(app.P, today(), kind, n); if (r.ink) say(`${r.text}: done. ${r.ink} ink${r.birds ? ' and 1 Birds' : ''}`);
}

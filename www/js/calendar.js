// What is on, by the calendar on the wall. No screen, no save: a date in, events out.
import { HOLIDAY_SCENES } from './places.js';

const at = (y, m, d) => new Date(y, m - 1, d), plus = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const days = (a, b) => Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5);

// month and day for 2027 to 2032 (sources in test/calendar.test.mjs); a year outside the table has no such holiday
const table = (...list) => (y) => { const e = list[y - 2027]; return e ? at(y, Math.floor(e / 100), e % 100) : null; };
function easter(y) {                                                      // the Gregorian rule (Butcher)
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, g = Math.floor((8 * b + 13) / 25), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
  return at(y, Math.floor(n / 31), n % 31 + 1);
}
const thanksgiving = (y) => { const first = at(y, 11, 1).getDay(); return at(y, 11, 1 + (4 - first + 7) % 7 + 21); };

// Named after the painting, never after a feast: the days are the familiar ones, the wording is for everyone
// span: how many days before and after the anchor it is on
const RULES = {
  newyear: ['New Year', (y) => at(y, 1, 1), 5, 1], lunar: ['Red lanterns', table(206, 126, 213, 203, 123, 211)], valentine: ['Rose garden', (y) => at(y, 2, 14)],
  clover: ['Green hills', (y) => at(y, 3, 17)], spring: ['Spring bloom', easter], crescent: ['Courtyard lights', table(309, 226, 214, 204, 124, 114)], summer: ['Summer nights', (y) => at(y, 7, 4), 6, 1],
  halloween: ['Pumpkin moon', (y) => at(y, 10, 31)], diwali: ['River of lights', table(1029, 1017, 1105, 1026, 1114, 1102)], harvest: ['Golden harvest', thanksgiving],
  hanukkah: ['Snowy village', table(1224, 1212, 1201, 1220, 1209, 1127), 0, 7], christmas: ['Winter lights', (y) => at(y, 12, 25), 12, 1],
};
// no: its place in the year, and the number of its piece in the album
export const HOLIDAYS = Object.fromEntries(Object.entries(RULES).map(([id, [name]], i) => [id, { id, no: i + 1, name, scene: HOLIDAY_SCENES[id] }]));
export const anchorOf = (id, year) => RULES[id][1](year);

// the week, Monday first: [first day, last day]
const WEEK = { hunt: ['Glass hunt', 0, 2], mosaic: ['Mosaic', 3, 6], tally: ['Long weekend', 5, 6] };
export const weekNo = (d) => Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5 + 3) / 7);
// what each day of the week brings, Monday to Sunday
export const weekPlan = () => Array.from({ length: 7 }, (_, i) => Object.values(WEEK).filter(([, a, b]) => i >= a && i <= b).map(([name]) => name));

// everything on that day, the one ending soonest first; hidden = holiday ids the player does not want to see
export function eventsOn(date, hidden = []) {
  const y = date.getFullYear(), list = [];
  for (const [id, h] of Object.entries(HOLIDAYS)) if (h.scene && !hidden.includes(id)) for (const year of [y, y + 1]) {
    const [, , before = 6, after = 1] = RULES[id], anchor = anchorOf(id, year); if (!anchor) continue;
    const start = plus(anchor, -before), end = plus(anchor, after);
    if (days(start, date) >= 0 && days(date, end) >= 0) list.push({ id: `${id}-${year}`, kind: 'holiday', holiday: id, name: h.name, start, end, daysLeft: days(date, end), scene: h.scene });
  }
  const wd = (date.getDay() + 6) % 7, wk = weekNo(date);
  for (const [kind, [name, a, b]] of Object.entries(WEEK)) if (wd >= a && wd <= b) list.push({ id: `${kind}-${wk}`, kind, wk, name, start: plus(date, a - wd), end: plus(date, b - wd), daysLeft: b - wd });
  return list.sort((a, b) => a.daysLeft - b.daysLeft);
}
export const left = (e) => (e.daysLeft === 0 ? 'last day' : `${e.daysLeft} ${e.daysLeft === 1 ? 'day' : 'days'} left`);

import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, load } from '../www/js/economy.js';
import { eventsOn } from '../www/js/calendar.js';
import { advance, progressOf, unfinished } from '../www/js/events.js';
const day = (y, m, d) => new Date(y, m - 1, d, 12), christmas = eventsOn(day(2026, 12, 23)).find((e) => e.kind === 'holiday');

test('the 12 holiday levels pay their ink and one piece at the twelfth, once', () => {
  const p = fresh();
  for (let i = 0; i < 11; i++) { const r = advance(p, christmas, { level: i }); assert.equal(r.ink, 5); assert.equal(r.piece, undefined); }
  const r = advance(p, christmas, { level: 11 }); assert.equal(r.ink, 205); assert.equal(r.piece, 'holiday-12'); assert.ok('holiday-12' in p.pieces);
  assert.equal(p.ink, 150 + 11 * 5 + 205);
  assert.equal(advance(p, christmas, { level: 11 }).ink, 0); assert.equal(advance(p, christmas, { level: 3 }).ink, 0); assert.equal(progressOf(p, christmas).n, 12);
});
test('a started holiday can be finished after it is over; one never started cannot', () => {
  const p = fresh(); assert.deepEqual(unfinished(p, day(2026, 12, 30)), []);
  advance(p, christmas, { level: 0 }); assert.deepEqual(unfinished(p, day(2026, 12, 23)), [], 'still live');
  const u = unfinished(p, day(2027, 1, 20)); assert.equal(u.length, 1); assert.equal(u[0].holiday, 'christmas'); assert.equal(u[0].id, 'christmas-2026'); assert.ok(u[0].over);
  for (let i = 1; i < 12; i++) advance(p, u[0], { level: i }); assert.deepEqual(unfinished(p, day(2027, 1, 20)), []);
});
test('event progress survives the save', () => { const p = fresh(); advance(p, christmas, { level: 0 }); assert.equal(progressOf(load(JSON.stringify(p)), christmas).n, 1); });

import { tell, tallyOf, nightRun, runWin, runMiss, dropOld } from '../www/js/events.js';
const kinds = (y, m, d) => eventsOn(day(y, m, d)).map((e) => e.kind).filter((k) => k !== 'holiday').sort();
const only = (p, date, action) => tell(p, date, action).map((r) => r.got);
test('the week: Glass hunt Monday to Wednesday, Mosaic Thursday to Sunday, Long weekend on Saturday and Sunday', () => {
  assert.deepEqual(kinds(2026, 12, 22), ['hunt']); assert.deepEqual(kinds(2026, 12, 23), ['hunt']); assert.deepEqual(kinds(2026, 12, 24), ['mosaic']); assert.deepEqual(kinds(2026, 12, 26), ['mosaic', 'tally']); assert.deepEqual(kinds(2026, 12, 27), ['mosaic', 'tally']); assert.deepEqual(kinds(2026, 12, 28), ['hunt']);
  const sat = eventsOn(day(2026, 12, 26)), mon = eventsOn(day(2026, 12, 21)).find((e) => e.kind === 'hunt'), wed = eventsOn(day(2026, 12, 23)).find((e) => e.kind === 'hunt');
  assert.equal(mon.id, wed.id); assert.equal(mon.daysLeft, 2); assert.equal(wed.daysLeft, 0); assert.notEqual(eventsOn(day(2026, 12, 28)).find((e) => e.kind === 'hunt').id, wed.id); assert.equal(sat.find((e) => e.kind === 'tally').daysLeft, 1);
});
test('Glass hunt pays 30, 60 and 120 at 15, 35 and 60 tiles, each once', () => {
  const p = fresh(), tue = day(2026, 12, 22);
  assert.equal(only(p, tue, { glass: 14 })[0].ink, 0); assert.equal(only(p, tue, { glass: 2 })[0].ink, 30); assert.equal(only(p, tue, { glass: 1 })[0].ink, 0);
  assert.equal(only(p, tue, { glass: 50 })[0].ink, 180); assert.equal(only(p, tue, { glass: 60 })[0].ink, 0); assert.equal(p.ink, 150 + 210);
});
test('Mosaic sets a piece every 2 levels; the twelfth pays 150 and the piece of the week, once', () => {
  const p = fresh(), fri = day(2026, 12, 25); let ink = 0, piece;
  for (let i = 0; i < 24; i++) for (const r of only(p, fri, { finished: true })) { ink += r.ink; piece ??= r.piece; }
  assert.equal(ink, 150); assert.match(piece, /^week-\d+$/); assert.ok(piece in p.pieces); for (const r of only(p, fri, { finished: true })) assert.equal(r.ink, 0);
});
test('Long weekend counts words against the 3 best weekends before it', () => {
  const p = fresh(), play = (d, n) => { let ink = 0; for (let i = 0; i < n; i++) for (const r of only(p, day(2026, 12, d), { word: 1 })) ink += r.ink; return ink; };
  assert.deepEqual(tallyOf(p, day(2026, 12, 5)), { n: 0, marks: [30, 60, 90] });
  assert.equal(play(5, 100), 100); assert.equal(play(5, 5), 0);
  play(12, 40); assert.deepEqual(tallyOf(p, day(2026, 12, 19)), { n: 0, marks: [40, 90, 105] });
  assert.equal(play(19, 40), 0); assert.equal(play(20, 1), 20, 'one more than the third best'); assert.equal(tallyOf(load(JSON.stringify(p)), day(2026, 12, 20)).n, 41);
});
test('the Night run: 5 boards a day pay 5, 10, 15, 20 and 40; the third miss on a board ends it', () => {
  const p = fresh(); assert.deepEqual([0, 1, 2, 3, 4].map((s) => runWin(p, 500, s)), [5, 10, 15, 20, 40]); assert.equal(nightRun(p, 500).over, true); assert.equal(runWin(p, 500, 4), 0);
  assert.equal(nightRun(p, 501).step, 0); assert.equal(runMiss(p, 501), 2); assert.equal(runMiss(p, 501), 1); runWin(p, 501, 0); assert.equal(runMiss(p, 501), 2, 'a new board, 3 new tries'); runMiss(p, 501); assert.equal(runMiss(p, 501), 0);
  assert.equal(nightRun(p, 501).over, true); assert.equal(runWin(p, 501, 1), 0); assert.equal(nightRun(load(JSON.stringify(p)), 501).over, true); assert.equal(nightRun(p, 502).over, false);
});
test('old weeks are cleared out of the save, holidays stay', () => {
  const p = fresh(); tell(p, day(2026, 12, 1), { glass: 3 }); advance(p, christmas, { level: 0 }); dropOld(p, day(2026, 12, 22)); assert.deepEqual(Object.keys(p.events), ['christmas-2026']);
});

test('a holiday the player hides does not come back as an unfinished one', async () => {
  const { fresh } = await import('../www/js/economy.js'), { unfinished } = await import('../www/js/events.js');
  const p = fresh(); p.events['christmas-2026'] = { n: 3, claimed: [], board: null, started: 1 }; const later = new Date(2027, 1, 20);
  assert.equal(unfinished(p, later).length, 1); p.hide = ['christmas']; assert.equal(unfinished(p, later).length, 0);
});

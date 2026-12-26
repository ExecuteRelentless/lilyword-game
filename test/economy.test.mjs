import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, load, newest, where, winLevel, winDaily, dailyDone, streakNow, addBonus, price, spend, earn, dayNumber } from '../www/js/economy.js';

test('level 1 is the first place at the first hour; every 10 levels the hour moves, every 50 the place', () => {
  assert.deepEqual(where(0), { voyage: 0, place: 0, hour: 0, step: 0 });
  assert.deepEqual(where(10), { voyage: 0, place: 0, hour: 1, step: 0 });
  assert.deepEqual(where(50), { voyage: 0, place: 1, hour: 0, step: 0 });
  assert.deepEqual(where(599), { voyage: 0, place: 11, hour: 4, step: 9 });
});
test('winning the current level moves on and clears its board; a replay changes nothing', () => {
  const p = fresh(); p.board = { found: ['X'] };
  assert.equal(winLevel(p, 0), 5); assert.equal(p.level, 1); assert.equal(p.board, null); assert.equal(p.ink, 155);
  p.board = { found: ['Y'] };
  assert.equal(winLevel(p, 0), 0); assert.equal(p.level, 1); assert.ok(p.board); assert.equal(p.ink, 155);
});
test('an hour finished pays 30 more, a place 100 more on top', () => {
  const p = fresh(); p.level = 9; assert.equal(winLevel(p, 9), 35);
  p.level = 49; assert.equal(winLevel(p, 49), 135);
});
test('a bonus word pays 1 ink, the tenth pays 10', () => {
  const p = fresh(); assert.deepEqual(Array.from({ length: 11 }, () => addBonus(p)), [1, 1, 1, 1, 1, 1, 1, 1, 1, 10, 1]);
  assert.equal(p.ink, 150 + 20); assert.equal(p.jar, 1);
});
test('tools have their price and ink cannot be overspent', () => {
  assert.deepEqual(['drop', 'nib', 'sweep'].map(price), [25, 50, 90]);
  const p = fresh(); assert.equal(spend(p, 'sweep'), true); assert.equal(p.ink, 60); assert.equal(spend(p, 'sweep'), false); assert.equal(p.ink, 60);
  assert.equal(spend(p, 'birds'), false); earn(p, { birds: 1, ink: 7 }); assert.equal(p.ink, 67); assert.equal(spend(p, 'birds'), true); assert.equal(p.birds, 0);
});
test('the daily pays 30 and 3 for each day running, 7 at most, once a day; a gap starts over', () => {
  const p = fresh();
  assert.equal(winDaily(p, 100), 33); assert.equal(p.streak, 1);
  assert.equal(winDaily(p, 100), 0); assert.equal(p.streak, 1);
  assert.equal(winDaily(p, 101), 36); assert.equal(streakNow(p, 102), 2); assert.equal(streakNow(p, 103), 0);
  for (let d = 102; d < 110; d++) winDaily(p, d); assert.equal(p.streak, 10); assert.equal(winDaily(p, 110), 51);
  winDaily(p, 112); assert.equal(p.streak, 1); assert.equal(p.best, 11);
});
test('flying west does not cost the streak or pay twice', () => {
  const p = fresh(); winDaily(p, 100); winDaily(p, 101); const ink = p.ink;
  assert.equal(dailyDone(p, 100), true); assert.equal(winDaily(p, 100), 0); assert.equal(p.streak, 2); assert.equal(p.ink, ink);
  assert.equal(dailyDone(p, 102), false); assert.equal(dailyDone(p, 60), false, 'a clock once set far ahead must not lock the daily');
});
test('the day follows the local calendar, also across a clock change', () => {
  assert.equal(dayNumber(new Date(2027, 2, 15, 0, 5)) - dayNumber(new Date(2027, 2, 13, 23, 55)), 2);
});
test('a junk save loads as fresh, field by field, and unknown fields are dropped', () => {
  assert.deepEqual(load('{oops'), fresh()); assert.deepEqual(load(null), fresh()); assert.deepEqual(load('[]'), fresh());
  assert.deepEqual(load('{"level":"x","ink":-4,"birds":1.5,"hide":9,"pieces":[1],"events":{"x":"y"},"set":{"sound":"loud"},"evil":1,"__proto__":{"a":1}}'), fresh());
  const p = load('{"level":42,"set":{"sound":false}}'); assert.equal(p.level, 42); assert.equal(p.ink, 150); assert.equal(p.set.sound, false); assert.equal(p.set.haptics, true);
});
test('a full save comes back exactly', () => {
  const p = { ...fresh(), level: 61, ink: 9, birds: 2, board: { found: ['CAT'], bonus: ['ACT'], open: ['0,0'] }, pieces: { 'place-0-1': 20810 }, events: { 'hunt-2973': { n: 4, claimed: [0], board: null, started: 1 } } };
  assert.deepEqual(load(JSON.stringify(p)), p);
});
test('the newest readable save wins, whichever copy holds it', () => {
  const a = '{"level":10,"rev":5}', b = '{"level":42,"rev":9}';
  assert.equal(newest(a, b), b); assert.equal(newest(b, a), b);
  assert.equal(newest('{"level":4', b), b); assert.equal(newest(a, null), a); assert.equal(newest(null, null), null);
});

import { winOpen, LEVELS } from '../www/js/economy.js';
test('the journey is 2,400 levels in 4 voyages; after it Open water pays 5, and 30 more every tenth board', () => {
  assert.equal(LEVELS, 2400); assert.deepEqual(where(2399), { voyage: 3, place: 11, hour: 4, step: 9 }); assert.deepEqual(where(600), { voyage: 1, place: 0, hour: 0, step: 0 });
  const p = fresh(); p.level = 2399; assert.equal(winLevel(p, 2399), 135); assert.equal(p.level, 2400); assert.equal(winLevel(p, 2400), 0);
  p.open.board = { found: [] }; assert.equal(winOpen(p, 0), 5); assert.equal(p.open.n, 1); assert.equal(p.open.board, null); assert.equal(winOpen(p, 0), 0);
  p.open.n = 9; assert.equal(winOpen(p, 9), 35);
});

import { dateOf, collect, monthOf, claimGift, goalsOn, goal } from '../www/js/economy.js';
const D = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / 864e5);
test('a solved day is kept in its month; a past day pays its 30 ink once and leaves the streak alone', () => {
  const p = fresh(), today = D(2026, 12, 23);
  assert.deepEqual(dateOf(today), { ym: '2026-12', month: 12, d: 23 });
  winDaily(p, today); assert.equal(p.streak, 1);
  assert.equal(winDaily(p, D(2026, 12, 20), today), 30); assert.equal(p.streak, 1); assert.equal(p.lastDaily, today); assert.equal(winDaily(p, D(2026, 12, 20), today), 0);
  assert.deepEqual([19, 20, 22, 23].map((d) => monthOf(p, '2026-12').solved(d)), [false, true, false, true]);
  assert.equal(winDaily(p, D(2026, 12, 31), today), 30); assert.ok(monthOf(p, '2026-12').solved(31)); assert.ok(monthOf(load(JSON.stringify(p)), '2026-12').solved(31));
});
test('glass tiles of a month give a piece at 15, 30, 45 and 60, each once', () => {
  const p = fresh(), day = D(2026, 12, 5);
  assert.deepEqual(collect(p, day, 14), []); assert.deepEqual(collect(p, day, 2), ['month-12-1']); assert.deepEqual(collect(p, day, 3), []);
  assert.deepEqual(collect(p, day, 26), ['month-12-2', 'month-12-3']); assert.equal(monthOf(p, '2026-12').n, 45);
  assert.deepEqual(collect(p, day, 15), ['month-12-4']); assert.deepEqual(collect(p, day, 40), []); assert.equal(Object.keys(p.pieces).length, 4);
  assert.deepEqual(collect(p, D(2027, 1, 2), 15), ['month-1-1']);
});
test('the tide gift: 15 on the first open of a day, 50 and Birds on every seventh day running', () => {
  const p = fresh(); assert.deepEqual(claimGift(p, 100), { ink: 15, birds: 0 }); assert.equal(claimGift(p, 100), null); assert.equal(claimGift(p, 99), null, 'flying west');
  for (let d = 101; d < 106; d++) assert.equal(claimGift(p, d).ink, 15);
  assert.deepEqual(claimGift(p, 106), { ink: 50, birds: 1 }); assert.equal(p.ink, 150 + 6 * 15 + 50); assert.equal(p.birds, 1);
  assert.equal(claimGift(p, 108).ink, 15); assert.equal(p.gift.run, 1);
});
test('3 goals a day pay 15 ink each, and Birds when all are done', () => {
  const p = fresh(), list = goalsOn(p, 200); assert.equal(list.length, 3); assert.equal(new Set(list.map((g) => g.k)).size, 3);
  assert.ok(!list.some((g) => g.k === 'long'), 'no 6 letter words asked of someone on 3 letter boards');
  let ink = 0, birds = 0; for (const g of list) for (let i = 0; i < g.of; i++) { const r = goal(p, 200, g.k); ink += r.ink; birds += r.birds; if (i < g.of - 1) assert.equal(r.ink, 0); }
  assert.equal(ink, 45); assert.equal(birds, 1); assert.equal(p.birds, 1); assert.equal(goal(p, 200, list[0].k).ink, 0);
  assert.ok(goalsOn(p, 201).every((g) => g.n === 0)); assert.deepEqual(goalsOn(fresh(), 200).map((g) => g.k), list.map((g) => g.k));
});

import { dailyOf, keepDaily } from '../www/js/economy.js';
test('every unfinished daily keeps its own board, through a save and past midnight', () => {
  let p = fresh(); const A = { found: ['CAT'], bonus: ['ACT'], open: ['0,0'] }, B = { found: ['DOG'], bonus: [], open: [] };
  keepDaily(p, 100, 105, A); keepDaily(p, 101, 105, B); p = load(JSON.stringify(p));
  assert.deepEqual(dailyOf(p, 100).board, A); assert.deepEqual(dailyOf(p, 101).board, B); assert.equal(dailyOf(p, 102).board, null);
  winDaily(p, 100, 105); assert.equal(dailyOf(p, 100).board, null, 'a solved day needs no board');
  keepDaily(p, 900, 900, B); assert.equal(dailyOf(p, 101).board, null, 'days long gone are dropped');
});
test('a daily begun on its day and finished after midnight still counts for the streak', () => {
  const p = fresh(); winDaily(p, 100); winDaily(p, 101); keepDaily(p, 102, 102, { found: [], bonus: [], open: [] });
  assert.equal(dailyOf(p, 102).live, true); assert.equal(winDaily(p, 102, 103, true), 39); assert.equal(p.streak, 3); assert.equal(winDaily(p, 103, 103, true), 42); assert.equal(p.streak, 4);
  assert.equal(winDaily(p, 98, 103, true), 30, 'days later it is a past day'); assert.equal(p.streak, 4); assert.equal(p.lastDaily, 103);
});

// Glass tiles, badges and the album: a won tile is filled, one still to win is its outline.
import { MONTH_TIERS } from './economy.js';
import { HOLIDAYS } from './calendar.js';
import { PLACES, HOURS } from './places.js';

export const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h ^ (h >>> 13)) >>> 0; };

// one piece as markup; state = 'on' earned, 'new' just earned, '' not yet
export const pieceSvg = (id, color, state = '', size = 24) =>
  `<svg class="piece ${state}" viewBox="0 0 24 24" style="width:${size}px;height:${size}px;--c:${color}" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/></svg>`;

// ---------- which pieces there are, and their colours
const MONTH_COLORS = ['#7fa8c9', '#b4637a', '#6fa37c', '#c58fa8', '#8fb569', '#4fa3a5', '#d9a441', '#d07a4a', '#a8763e', '#b4552f', '#7d6b91', '#4c7f77'];
const HOUR_WORDS = ['at first light', 'in the morning', 'at golden hour', 'at dusk', 'by moonlight'], TILES = MONTH_TIERS;
const holiday = (no) => Object.values(HOLIDAYS)[no - 1], run = (n) => Array.from({ length: n }, (_, i) => i + 1);
const day = (d, o) => new Date(d * 864e5).toLocaleDateString(undefined, { ...o, timeZone: 'UTC' }), monthName = (m) => day(Date.UTC(2024, m - 1, 1) / 864e5, { month: 'long' });

export function colorOf(id) {
  const [kind, a, b = 1] = id.split('-');
  if (kind === 'month') return MONTH_COLORS[(+a - 1 + (b - 1) * 5) % 12];
  if (kind === 'place') return b % 2 ? PLACES[a - 1].accent : MONTH_COLORS[(+a * 5 + +b) % 12];
  if (kind === 'holiday') return holiday(a).scene.accent;
  return MONTH_COLORS[hash(id) % 12];
}
// the album in order; the weeks have no end, so they are asked for with weeksIn
export const ALBUM = [
  { name: 'Places', ids: run(12).flatMap((p) => run(5).map((h) => `place-${p}-${h}`)) },
  { name: 'Months', ids: run(12).flatMap((m) => run(4).map((t) => `month-${m}-${t}`)) },
  { name: 'Seasons', ids: run(12).map((n) => `holiday-${n}`) },
];
const REAL = new Set(ALBUM.flatMap((s) => s.ids));
export const isPiece = (id) => REAL.has(id) || /^week-\d{1,5}$/.test(id);
export const weeksIn = (p) => Object.keys(p.pieces).filter((id) => id.startsWith('week-')).sort((a, b) => b.slice(5) - a.slice(5));
// what a piece is called and how it is earned
export function about(id) {
  const [kind, a, b] = id.split('-');
  if (kind === 'place') return { title: `${PLACES[a - 1].name}, ${HOURS[b - 1].name.toLowerCase()}`, how: `Finish the 10 levels at ${PLACES[a - 1].name} ${HOUR_WORDS[b - 1]}` };
  if (kind === 'month') return { title: `${monthName(a)}, ${b} of 4`, how: `Find ${TILES[b - 1]} glass tiles in the daily puzzles of ${monthName(a)}` };
  if (kind === 'holiday') return { title: holiday(a).name, how: 'Finish its 12 levels' };
  return { title: `Mosaic, week of ${day(a * 7 - 3, { month: 'long', day: 'numeric' })}`, how: 'Finish the Mosaic of that week' };
}
const PARTS = { place: 5, month: 4, holiday: 1, week: 1 };
export const mosaicPlace = (wk) => PLACES[(wk * 7 + 3) % 12];
// the picture a piece belongs to; the months have none
export function artOf(id) { const [kind, a] = String(id).split('-'); return kind === 'place' ? PLACES[a - 1].thumb : kind === 'holiday' ? holiday(a).scene.thumb : kind === 'week' ? mosaicPlace(+a).thumb : null; }
// the album as the player sees it: one card for each place, season, month and finished mosaic
export function shelves(p) {
  const card = (kind, a) => {
    const ids = PARTS[kind] > 1 ? run(PARTS[kind]).map((b) => `${kind}-${a}-${b}`) : [`${kind}-${a}`], won = ids.filter((id) => id in p.pieces), next = ids.find((id) => !(id in p.pieces));
    const title = kind === 'place' ? PLACES[a - 1].name : kind === 'month' ? monthName(a) : kind === 'week' ? day(a * 7 - 3, { month: 'long', day: 'numeric' }) : holiday(a).name;
    return { key: `${kind}-${a}`, title, art: artOf(ids[0]), color: colorOf(ids[0]), n: won.length, of: ids.length, next: next ? about(next).how : null, day: next ? 0 : Math.max(...won.map((id) => p.pieces[id])), badge: won.at(-1) ?? null };
  };
  const all = (name, kind) => ({ name, cards: run(12).map((a) => card(kind, a)) }), weeks = weeksIn(p);
  return [all('Places', 'place'), all('Seasons', 'holiday'), all('Months', 'month'), ...(weeks.length ? [{ name: 'Mosaics', cards: weeks.map((id) => card('week', id.slice(5))) }] : [])];
}
// a player's badge: the picture they chose in a ring of their colour, or a plain disc
export const badge = (id, color, size, gone = false) => { const art = id && artOf(id); return `<span class="badge${gone ? ' gone' : ''}" aria-hidden="true" style="width:${size}px;height:${size}px;--c:${color};${art ? `background-image:url(${art})` : ''}"></span>`; };
export const earnedOn = (d) => day(d, { month: 'long', day: 'numeric', year: 'numeric' });

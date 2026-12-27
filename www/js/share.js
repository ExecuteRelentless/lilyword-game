// What the picture of a solved daily puzzle says. It shows the board's outline and never one of its letters.
import { cellsOf } from './game.js';
import { dateOf } from './economy.js';
import { cleanCode } from './room.js';
// where a shared result leads: straight into the game from the browser edition, to the game's page from the apps
export const shareLink = (site, web) => (web ? site + 'play/' : site);
// an invite: the browser game, straight into the room. Anyone can open it, with or without the app
export const roomLink = (site, code) => `${site}play/#room-${code}`;
export const roomCode = (hash) => { const m = /^#room-([a-z]{4})$/i.exec(hash ?? ''), code = m && cleanCode(m[1]); return code?.length === 4 ? code : null; };
const n = (k, one, many = one + 's') => `${k} ${k === 1 ? one : many}`;
export function shareCard({ level, day, streak, tools, bonus, name, link }) {
  const { month, d } = dateOf(day), date = `${new Date(Date.UTC(2024, month - 1, 1)).toLocaleDateString('en', { month: 'long', timeZone: 'UTC' })} ${d}`;
  const cells = [...new Set(level.words.flatMap(cellsOf))].map((k) => k.split(',').map(Number));
  const lines = [`${n(level.words.length, 'word')}, ${tools ? n(tools, 'hint') : 'no help'}`, bonus ? n(bonus, 'bonus word') : '', streak > 1 ? `${streak} days in a row` : ''].filter(Boolean);
  return { name, date, lines, cells, cols: Math.max(...cells.map((c) => c[0])) + 1, rows: Math.max(...cells.map((c) => c[1])) + 1, text: `${name}, ${date}. ${lines.join('. ')}.${link ? ' ' + link : ''}` };
}

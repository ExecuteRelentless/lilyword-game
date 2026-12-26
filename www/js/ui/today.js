// The Today sheet: the month as a grid of glass, its 4 pieces, and the day's 3 goals.
import { $, app, make, icon, count, today, save } from '../app.js';
import { monthOf, dateOf, dailyDone, streakNow, goalsOn, MONTH_TIERS } from '../economy.js';
import { pieceSvg, colorOf } from '../collection.js';
import { sfx, wake } from '../audio.js';
import { openSheet, closeAll } from './sheet.js';
import { begin } from './play.js';
import { WEB, fullGame } from '../edition.js';

const fmt = (o) => new Intl.DateTimeFormat(undefined, { ...o, timeZone: 'UTC' });
const firstDay = (() => { try { const l = new Intl.Locale(navigator.language); return (l.getWeekInfo?.() ?? l.weekInfo).firstDay % 7; } catch { return 0; } })();
let view = null;                                                          // the first of the month on show, as a day number
export function openToday() { const t = today(); view = t - dateOf(t).d + 1; draw(); }
const play = (day) => { wake(); sfx.tap(); closeAll(); begin({ kind: 'daily', day }, { fromHome: true }); };

function draw() {
  const { P } = app, t = today(), { ym, month } = dateOf(view), m = monthOf(P, ym), first = new Date(view * 864e5), size = new Date(Date.UTC(first.getUTCFullYear(), month, 0)).getUTCDate(), thisMonth = t - view < size, color = colorOf(`month-${month}-1`), done = monthOf(P, dateOf(t).ym).solved(dateOf(t).d) || dailyDone(P, t);
  const flip = (dir) => { const to = new Date(Date.UTC(first.getUTCFullYear(), month - 1 + dir, 1)); view = to / 864e5; sfx.tap(); draw(); };
  openSheet('today', 'Today', (el) => {
    el.replaceChildren(make(`<div class="turn"><button class="icon" aria-label="Month before" ${t - view > 360 ? 'disabled' : ''}>${icon('back')}</button><h3>${fmt({ month: 'long', year: 'numeric' }).format(first)}</h3><button class="icon next" aria-label="Month after" ${thisMonth ? 'disabled' : ''}>${icon('back')}</button></div>`),
      make(`<div class="month">${Array.from({ length: 7 }, (_, i) => `<span class="dow">${fmt({ weekday: 'narrow' }).format(new Date(Date.UTC(2023, 0, 1 + firstDay + i)))}</span>`).join('')}</div>`),
      make(`<div class="tally"><p>${m.n} of ${MONTH_TIERS.at(-1)} glass tiles</p><span class="pieces">${MONTH_TIERS.map((_, i) => { const id = `month-${month}-${i + 1}`; return pieceSvg(id, colorOf(id), id in P.pieces ? 'on' : '', 32); }).join('')}</span></div>`),
      make('<h3>Goals for today</h3>'), ...goalsOn(P, t).map((g) => make(`<div class="row"><span>${g.text}</span><span class="muted">${g.n >= g.of ? 'Done' : `${g.n} of ${g.of}`}</span></div>`)), make('<p class="muted after">15 ink each, and 1 Birds when all 3 are done</p>'));
    const grid = $('.month', el), [back, next] = el.querySelectorAll('.turn button'); back.onclick = () => flip(-1); next.onclick = () => flip(1);
    for (let i = 0; i < (first.getUTCDay() - firstDay + 7) % 7; i++) grid.append(make('<span></span>'));
    for (let d = 1; d <= size; d++) {
      const day = view + d - 1, solved = m.solved(d), b = make(`<button class="${day === t ? 'now' : ''}" ${day > t || solved || (WEB && day !== t) ? 'disabled' : ''} aria-label="${fmt({ month: 'long', day: 'numeric' }).format(new Date(day * 864e5))}${solved ? ', solved' : ''}">${day > t ? '' : pieceSvg('d' + day, color, solved ? 'on' : '', 36)}<span>${d}</span></button>`);
      b.classList.toggle('solved', solved); b.onclick = () => play(day); grid.append(b);
    }
    const go = make(`<button class="primary" id="play-today" ${done ? 'disabled' : ''}>${done ? 'Solved. A new one tomorrow' : 'Play today’s puzzle'}</button>`); go.onclick = () => play(t); grid.after(go);
    if (WEB) el.append(make(fullGame()));
    const streak = streakNow(P, t); if (streak && thisMonth) go.after(make(`<p class="muted after">Daily streak: ${count(streak, 'day')}. Longest: ${P.best}</p>`));
  });
  save();
}

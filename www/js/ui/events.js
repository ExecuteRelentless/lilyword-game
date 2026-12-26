// The events sheet: what is on now, one wide crop of its scene each, and what the player can still finish.
import { WEB } from '../edition.js';
import { $, app, make, now, today, count } from '../app.js';
import { eventsOn, left, weekPlan } from '../calendar.js';
import { progressOf, unfinished, tallyOf, nightRun, RUN, HUNT, MOSAIC } from '../events.js';
import { PLACES } from '../places.js';
import { ahead } from './modes.js';
import { pieceSvg, mosaicPlace } from '../collection.js';
import { sfx, wake } from '../audio.js';
import { openSheet, closeAll } from './sheet.js';
import { begin } from './play.js';

export const liveNow = () => WEB ? [] : eventsOn(now(), app.P.hide);
const row = (id, color, n, of, size = 20) => `<span class="pieces" aria-hidden="true">${Array.from({ length: of }, (_, i) => pieceSvg(id + i, color, i < n ? 'on' : '', size)).join('')}</span>`;
const when = (e) => (e.daysLeft ? left(e) : 'Last day');
const go = (el, ref) => { const b = $('.here', el); b.onclick = () => { wake(); sfx.tap(); closeAll(); begin(ref); }; return el; };
// one live event: a wide crop of a scene, its pieces, and a line on what it asks and pays
const card = (name, when, thumb, pieces, line, { done = false, over = '' } = {}) => make(`<article class="event"><button class="here" style="background-image:url(${thumb})" ${done ? 'disabled' : ''}>${over}<b>${name}</b><span>${when}</span></button><div class="line">${pieces}</div><p class="muted">${line}</p></article>`);

const CARDS = {
  holiday(e) {
    const { n } = progressOf(app.P, e), done = n >= RUN;
    return go(card(e.name, e.over ? 'Yours to finish' : when(e), e.scene.thumb, row(e.holiday, e.scene.accent, n, RUN), done ? 'All 12 levels done. Its card in your album is complete' : `Level ${n + 1} of 12. The last one brings its album card and 200 ink`, { done }), { kind: 'holiday', id: e.holiday, event: e, i: n });
  },
  hunt(e) {
    const { n, claimed } = progressOf(app.P, e), next = HUNT.find((_, i) => !claimed.includes(i)), p = PLACES[(e.wk * 5) % 12];
    return go(card(e.name, when(e), p.thumb, row('hunt', p.accent, claimed.length, 3, 24), next ? `${n} of ${next[0]} glass tiles, for ${next[1]} ink. They lie on your journey boards` : 'All 3 finds paid. The next hunt is on Monday'), ahead());
  },
  mosaic(e) {
    const { n } = progressOf(app.P, e), set = Math.floor(n / 2), p = mosaicPlace(e.wk);
    const over = `<span class="mosaic" aria-hidden="true">${Array.from({ length: MOSAIC }, (_, i) => `<i class="${(i * 5 + e.wk) % MOSAIC < set ? 'set' : ''}"></i>`).join('')}</span>`;
    return go(card(e.name, when(e), p.thumb, '', set < MOSAIC ? `${set} of 12 pieces set, 1 for every 2 levels. The whole picture pays 150 ink and an album card` : 'The picture is whole. Its card in your album is complete', { over }), ahead());
  },
  tally(e) {
    const { n, marks } = tallyOf(app.P, now()), next = marks.find((m) => n <= m), p = PLACES[(e.wk * 11 + 6) % 12], best = app.P.weekend.best;
    return go(card(e.name, when(e), p.thumb, row('tally', p.accent, marks.filter((m) => n > m).length, 3, 24), `${count(n, 'word')} this weekend. ${next ? `Next mark ${next}` : 'Past all 3 marks'}${best.length ? `. Your best ${best.length === 1 ? 'weekend' : `${best.length} weekends`}: ${best.join(', ')}` : ''}`), ahead());
  },
};
function night() {
  const t = today(), r = nightRun(app.P, t), b = make(`<button class="row" id="night" ${r.over ? 'disabled' : ''}><span>${r.over ? (r.step === 5 ? 'All 5 boards done tonight' : `Over after ${count(r.step, 'board')}. Another tomorrow`) : r.step || r.board ? 'Go on with the run' : 'Start the run'}</span>${row('n', '#7d8fc0', r.step, 5)}</button>`);
  b.onclick = () => { wake(); sfx.tap(); closeAll(); begin({ kind: 'run', day: t, step: r.step }); };
  return [make('<h3>Night run</h3>'), make('<p class="muted">5 boards, once a day, without tools. 3 misses on a board and it is over. They pay 5, 10, 15, 20 and 40 ink</p>'), b];
}
function week() {
  const wd = (now().getDay() + 6) % 7, name = (i) => new Date(2024, 0, 1 + i).toLocaleDateString(undefined, { weekday: 'long' });
  return [make('<h3>The week</h3>'), ...weekPlan().map((list, i) => make(`<div class="row ${i === wd ? 'now' : ''}"><span>${name(i)}</span><span>${list.join(', ')}</span></div>`))];
}
export function openEvents() {
  const live = liveNow().sort((a, b) => (b.kind === 'holiday') - (a.kind === 'holiday')), rest = unfinished(app.P, now());
  openSheet('events', 'Events', (el) => el.replaceChildren(...[...live, ...rest].map((e) => CARDS[e.kind](e)), ...night(), ...week()));
}

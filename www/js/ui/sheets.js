// The journey and the settings.
import { STORE, SITE, FORECAST } from '../config.js';
import { storePage } from '../review.js';
import { $, app, save, forgetKnown, calm, count, make, onMotion, followSky } from '../app.js';
import { PLACES, HOURS } from '../places.js';
import { fresh, where, LEVELS, PER_HOUR, PER_PLACE, PER_VOYAGE } from '../economy.js';
import { pieceSvg } from '../collection.js';
import { HOLIDAYS } from '../calendar.js';
import { setAudio, sfx, wake } from '../audio.js';
import { setHaptics, platform } from '../native.js';
import { openSheet, closeAll } from './sheet.js';
import { begin } from './play.js';
import { ahead, modeOf } from './modes.js';
import { WEB, shut, fullGame } from '../edition.js';

// ---------- the journey: a route from place to place, the open one with its hours
let look = null;                                                          // { voyage, place, hour } the player has opened
export function openJourney() { const at = where(Math.min(app.P.level, LEVELS - 1)); look = { ...at, hour: null }; drawJourney(); $('#journey .here')?.scrollIntoView({ block: 'center' }); }
function drawJourney() {
  const at = where(Math.min(app.P.level, LEVELS - 1)), L = app.P.level;
  openSheet('journey', 'Journey', (el) => el.replaceChildren(voyages(at.voyage), ...PLACES.flatMap((p, k) => {
    const i = look.voyage * 12 + k; if (i > at.voyage * 12 + at.place) return [make(`<div class="shut"><b>${p.name}</b><span>Level ${(i * PER_PLACE + 1).toLocaleString()}</span></div>`)];
    if (k !== look.place) { const b = make(`<button class="strip" style="background-image:linear-gradient(90deg,rgb(11 15 22 / .56),rgb(11 15 22 / .08)),url(${p.thumb})"><b>${p.name}</b></button>`); b.onclick = () => { sfx.tap(); look = { ...look, place: k, hour: null }; drawJourney(); }; return [b]; }
    const hours = make('<div class="hours"></div>');
    HOURS.forEach((h, n) => {
      const first = i * PER_PLACE + n * PER_HOUR, b = make(`<button class="hour" aria-expanded="${look.hour === n}" ${first > L || shut(WEB, first) ? 'disabled' : ''}><span>${h.name}</span><span>${Array.from({ length: PER_HOUR }, (_, j) => pieceSvg(`l${first + j}`, p.accent, first + j < L ? 'on' : '', 16)).join('')}</span></button>`);
      b.onclick = () => { sfx.tap(); look.hour = look.hour === n ? null : n; drawJourney(); }; hours.append(b);
      if (look.hour === n) hours.append(levels(first, L));
    });
    return [...(WEB ? [make(fullGame())] : []), make(`<div class="here" style="background-image:url(${p.thumb})"><b>${p.name}</b></div>`), hours];
  })));
}
// the same coast is travelled 4 times, with fuller boards each time
function voyages(furthest) {
  const row = make('<div class="tabs" role="group" aria-label="Voyage"></div>');
  for (let v = 0; v < LEVELS / PER_VOYAGE; v++) { const b = make(`<button aria-pressed="${v === look.voyage}" ${v > furthest ? 'disabled' : ''}>Voyage ${v + 1}</button>`); b.onclick = () => { sfx.tap(); const at = where(Math.min(app.P.level, LEVELS - 1)); look = { voyage: v, place: v === at.voyage ? at.place : 0, hour: null }; drawJourney(); }; row.append(b); }
  return row;
}
function levels(first, L) {
  const box = make('<div class="levels"></div>');
  for (let l = first; l < first + PER_HOUR; l++) {
    const b = make(`<button class="${l === L ? 'now' : ''}" aria-label="Level ${l + 1}${l < L ? ', solved' : l > L ? ', locked' : ''}" ${l > L ? 'disabled' : ''}>${l + 1}</button>`);
    b.onclick = () => { wake(); sfx.tap(); closeAll(); begin({ kind: 'journey', i: l }, { fromHome: modeOf({ kind: 'journey', i: l }).spot.scene === modeOf(ahead()).spot.scene }); }; box.append(b);
  }
  return box;
}

// ---------- settings
export const SENT = 'For the weather, your rough position, within about 11 km, goes to MET Norway';
const SWITCHES = [['Levels', [['pace', 'Levels adjust to how you play'], ['help', 'A free letter when you are stuck']]], ['Sound', [['sound', 'Sounds']]], ['Comfort', [['sky', FORECAST ? 'Sky follows your time and weather' : 'Sky follows your time of day'], ['calm', 'Calmer motion'], ['haptics', 'Vibration'], ['defs', 'Meanings when you tap a found word']]]];
export function applySettings() { setAudio(app.P.set); setHaptics(app.P.set.haptics); app.scene?.calm(calm()); document.documentElement.classList.toggle('calm', calm()); }
onMotion(applySettings);
let onReset = () => {}, onHolidays = () => {}; export const setReset = (fn) => { onReset = onHolidays = fn; };
export function openSettings() {
  const { P } = app, rate = storePage(platform(), STORE);
  openSheet('settings', 'Settings', (el) => {
    el.innerHTML = SWITCHES.map(([title, list]) => `<h3>${title}</h3>${list.map(([k, name]) => `<label class="row"><span>${name}</span><input type="checkbox" role="switch" data-set="${k}" ${P.set[k] ? 'checked' : ''}></label>${k === 'sky' && FORECAST ? `<p class="muted">${SENT}</p>` : ''}`).join('')}`).join('')
      + (WEB ? '' : `<h3>Seasons</h3><p class="muted">The ones you keep here get their own painting and 12 levels when they come round</p><div class="kept">${Object.values(HOLIDAYS).filter((h) => h.scene).map((h) => `<label class="row"><span>${h.name}</span><input type="checkbox" role="switch" data-holiday="${h.id}" ${P.hide.includes(h.id) ? '' : 'checked'}></label>`).join('')}</div>`)
      + `<h3>So far</h3><p class="muted">${count(P.words, 'word')} found, ${app.known.size.toLocaleString()} different. Longest daily streak ${count(P.best, 'day')}</p>${rate ? `<a class="row" id="rate" href="${rate}" target="_blank" rel="noopener">Rate this game</a>` : ''}<a class="row" href="${SITE}support/" target="_blank" rel="noopener">Help</a><a class="row" href="${SITE}privacy/" target="_blank" rel="noopener">Privacy policy</a><button class="text warn" id="reset">Start the journey over</button>
      <details><summary>Credits</summary><p class="muted">Word list: SCOWL, copyright 2000-2018 Kevin Atkinson, used with permission. Typefaces: Libre Caslon and Cabin, SIL Open Font License.</p><button class="text" data-notice="data/SCOWL-LICENSE.txt">Full notice for the word list</button><pre hidden></pre><p class="muted">Meanings: written for this game, with parts of speech and base forms from WordNet 3.1, copyright 2011 Princeton University.</p><button class="text" data-notice="data/WORDNET-LICENSE.txt">Full notice for the meanings</button><pre hidden></pre><p class="muted">Weather: forecast by <a href="https://www.met.no/en" target="_blank" rel="noopener">MET Norway</a>, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>, turned into light, clouds and rain by this game. MET Norway is not responsible for how it looks here.</p><p class="muted">Rooms: noble cryptography, copyright Paul Miller, MIT License.</p><button class="text" data-notice="js/vendor/NOBLE-LICENSE.txt">Full notice for rooms</button><pre hidden></pre></details>`;
    for (const i of el.querySelectorAll('[data-set]')) i.onchange = () => { sfx.tap(); if (i.dataset.set === 'sky') { followSky(i.checked); if (app.mode === 'home') onHolidays(); return; } P.set[i.dataset.set] = i.checked; save(); applySettings(); };
    for (const i of el.querySelectorAll('[data-holiday]')) i.onchange = () => { const id = i.dataset.holiday; P.hide = i.checked ? P.hide.filter((x) => x !== id) : [...P.hide, id]; save(); sfx.tap(); if (app.mode === 'home') onHolidays(); };
    $('#reset', el).onclick = (e) => { const sure = 'Tap again to erase all progress'; if (e.target.textContent !== sure) { e.target.textContent = sure; return; } app.P = { ...fresh(), set: P.set, hide: P.hide, review: P.review }; save(); forgetKnown([...app.words]); closeAll(); onReset(); };
    for (const b of el.querySelectorAll('[data-notice]')) b.onclick = async () => { const t = b.nextElementSibling; t.textContent ||= await (await fetch(b.dataset.notice)).text(); t.hidden = !t.hidden; };
  });
}

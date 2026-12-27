// The first screen: the painting, the name, where you are and one button.
import { $, app, make, dress, today, save, outside, askWeather, followSky } from '../app.js';
import { NAME } from '../config.js';
import { claimGift, dailyDone } from '../economy.js';
import { WEB, shut, fullGame } from '../edition.js';
import { openToday } from './today.js';
import { wake, sfx } from '../audio.js';
import { begin, leave, setHome, mayLeave } from './play.js';
import { ahead, modeOf } from './modes.js';
import { openEvents, liveNow } from './events.js';
import { openAlbum } from './album.js';
import { openFriends, setRoomHome } from './friends.js';
import { left } from '../calendar.js';
import { HOLIDAY_HOUR } from '../places.js';
import { FORECAST } from '../config.js';
import { openJourney, openSettings, SENT } from './sheets.js';

export function home(opts) {
  leave(); app.mode = 'home'; const { P } = app, { spot, title, sub } = modeOf(ahead());
  if (opts?.fresh !== false) askWeather().then((got) => { const o = outside(); if (got && app.mode === 'home' && (o?.words !== real?.words || o?.hour !== real?.hour)) home({ fresh: false }); });
  $('#home-level').textContent = title ? `${title}, ${ahead().kind === 'daily' ? sub : sub.toLowerCase()}` : sub; $('#play').textContent = P.level || P.board ? 'Continue' : 'Begin';
  if (shut(WEB, P.level)) { const done = dailyDone(P, today()); $('#play').textContent = done ? 'Solved. A new one tomorrow' : 'Play today’s puzzle'; $('#play').disabled = done; } else $('#play').disabled = false;
  const live = liveNow(), feasts = live.filter((e) => e.kind === 'holiday'), event = feasts[today() % feasts.length] ?? live[0],   // two at once take turns by the day
     line = $('#home-event'); line.hidden = !event; if (event) line.textContent = `${event.name}, ${left(event)}`;
  const real = outside(), hour = real?.hour ?? spot.hour; $('#home-place').textContent = [spot.scene.name, event?.scene && real?.words ? '' : hour.name.toLowerCase(), real?.words].filter(Boolean).join(', ');
  $('#ask-sky').hidden = !FORECAST || P.level < 5 || P.set.sky || P.told.includes('sky');   // asked once, after the first 5 levels
  const gift = claimGift(P, today()), note = $('#home-gift'); note.hidden = !gift; if (gift) { save(); note.textContent = `${gift.ink} ink came in with the tide${gift.birds ? ', and 1 Birds' : ''}`; }
  $('#home').hidden = false; void $('#home').offsetWidth; $('#home').classList.remove('off'); $('#game').classList.add('off'); setTimeout(() => { if (app.mode === 'home') $('#game').hidden = true; }, 340);
  app.scene?.reveal(false); return event?.scene ? dress({ scene: event.scene, hour: HOLIDAY_HOUR }, { ...opts, sky: 1 }) : dress({ ...spot, hour }, { ...opts, sky: 1 });   // a holiday paints the first screen while it lasts, at its own hour
}
setHome(home); setRoomHome(home);
if (WEB) { for (const id of ['#open-events', '#open-album']) $(id).hidden = true; for (const at of ['#home-main', '#win']) $(at).append(make(fullGame())); }
const tap = (id, fn) => { $(id).onclick = () => { wake(); sfx.tap(); fn(); }; };
tap('#back', () => mayLeave() && home());
tap('#play', () => begin(ahead(), { fromHome: true }));
tap('#open-today', openToday);
$('#ask-sky p').textContent = `Let this sky follow your time and weather? ${SENT}`;
for (const [i, b] of [...document.querySelectorAll('#ask-sky button')].entries()) b.onclick = () => { wake(); sfx.tap(); followSky(!i); home(); };
tap('#open-album', openAlbum);
tap('#open-friends', openFriends);
tap('#home-event', openEvents); tap('#open-events', openEvents); tap('#open-journey', openJourney); tap('#open-settings', openSettings);
$('#title').textContent = document.title = NAME;

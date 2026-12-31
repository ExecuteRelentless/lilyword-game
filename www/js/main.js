// Boot: load the words and the levels, show the first painting, and listen to the device.
import { $, app, now, openKnown } from './app.js';
import { onInactive, onActive, onBack, exitApp } from './native.js';
import { createLevels } from './levels.js';
import { createDefs } from './defs.js';
import { dropOld } from './events.js';
import { wake, sleep } from './audio.js';
import { topSheet, closeSheet } from './ui/sheet.js';
import { applySettings, setReset } from './ui/sheets.js';
import { dropSwipe, mayLeave } from './ui/play.js';
import { home } from './ui/home.js';
import { WEB } from './edition.js';
import { roomCode } from './share.js';
import { joinRoom } from './ui/friends.js';

app.levels = createLevels((f) => fetch('data/' + f).then((r) => r.json()));
app.defs = createDefs(() => fetch('data/defs.json').then((r) => r.json()));
// more.txt = words that count but never stand on a board. They come last: the known words are kept by line
const wordsIn = (f) => fetch('data/' + f).then((r) => r.text()).then((t) => t.trim().split('\n'));
const [list, more] = await Promise.all([wordsIn('words.txt'), wordsIn('more.txt'), document.fonts.ready]);
const every = [...list, ...more]; app.words = new Set(every); openKnown(every, list.length);

setReset(home);
onBack(() => { if (topSheet()) closeSheet(); else if (app.mode === 'game') mayLeave() && home(); else exitApp(); });
onInactive(() => { dropSwipe(); if (document.hidden) sleep(); }); onActive(() => { if (!document.hidden) { wake(); if (app.mode === 'home') home(); } });
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('deviceorientation', (e) => { if (e.gamma != null) app.scene?.tilt(Math.max(-1, Math.min(1, e.gamma / 28)), Math.max(-1, Math.min(1, (e.beta - 42) / 34))); });

dropOld(app.P, now()); applySettings(); await home({ instant: true });
$('#scene').classList.add('on'); document.body.dataset.ready = '1';
const invited = () => { const code = WEB && roomCode(location.hash); if (!code) return; history.replaceState(null, '', location.pathname + location.search); joinRoom(code); };
invited(); addEventListener('hashchange', invited);

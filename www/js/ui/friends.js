// Friends: opening a room, joining one, and what happens around the board while a room plays.
import { $, app, make, icon, count, save, say, calm, EASE } from '../app.js';
import { NAME, SITE } from '../config.js';
import { WEB, FREE, freeBoards, boardKey } from '../edition.js';
import { roomLink } from '../share.js';
import { createRoom, newCode, cleanCode, NAMES } from '../room.js';
import { open } from '../net/transport.js';
import { badge, hash } from '../collection.js';
import { sfx, wake } from '../audio.js';
import { haptic } from '../native.js';
import { openSheet, closeAll, topSheet } from './sheet.js';
import { begin, arrive } from './play.js';

const REACT = [['smile', 'Hello'], ['heart', 'Lovely'], ['star', 'Well found'], ['glass', 'Hurry'], ['rain', 'Oh no'], ['ask', 'Stuck']];
const HUES = ['#8fd3bf', '#e2906b', '#dcb653', '#a893d6'];                 // you are always the first
let wanted = null, waited = false, waitT, busy = false;                    // wanted: { code, joining } while a room is open or being looked for
const seats = new Map(), freeBoard = freeBoards();
const hueOf = (id) => { if (!seats.has(id)) seats.set(id, HUES[seats.size % 4]); return seats.get(id); };
const face = (p, size) => badge(p.piece, hueOf(p.id), size, p.left);
const myName = () => { const { P } = app; if (P.name < 0) { P.name = Math.floor(Math.random() * NAMES.length); save(); } return NAMES[P.name]; };
const clock = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

export const openFriends = () => draw(true);
function draw(show) { if (show || topSheet()?.id === 'friends') openSheet('friends', 'Friends', (el) => el.replaceChildren(...(app.room ? lobby() : wanted ? looking() : door()))); }

// ---------- before a room: who you are, and the two ways in
function door() {
  const you = make(`<div class="row"><span class="who">${badge(app.P.avatar, HUES[0], 32)}<b>${myName()}</b></span><button class="text">Another name</button></div>`);
  $('button', you).onclick = () => { app.P.name = (app.P.name + 1 + Math.floor(Math.random() * (NAMES.length - 1))) % NAMES.length; save(); sfx.tap(); draw(); };
  const host = make('<button class="primary" id="room-open">Open a room</button>'); host.onclick = () => enter(newCode(), false);
  const form = make('<form class="join"><h3><label for="room-code">Join with a code</label></h3><div><input id="room-code" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="go" maxlength="8" aria-label="Room code, 4 letters"><button class="text" id="room-join" disabled>Join</button></div></form>'), box = $('input', form), join = $('button', form);
  box.oninput = () => { box.value = cleanCode(box.value); join.disabled = box.value.length < 4; }; form.onsubmit = (e) => { e.preventDefault(); box.blur(); if (box.value.length === 4) enter(box.value, true); };
  return [you, ...(WEB ? [] : [make('<p class="muted after">Pick your badge in the album</p>')]), host, form, make(`<p class="muted foot">2 to 4 players. ${WEB ? `Free, with boards from the first ${FREE} levels. ` : ''}What you play is scrambled and passed on by public servers. There is no account and no chat</p>`)];
}
async function enter(code, joining) {
  wake(); sfx.tap(); if (!navigator.onLine) return say('Rooms need the internet'); if (busy) return;
  busy = true; const my = (wanted = { code, joining }); waited = false; seats.clear(); draw();
  clearTimeout(waitT); waitT = setTimeout(() => { waited = true; draw(); }, 12000);
  let link, mine; try { if (WEB) mine = new Set((await Promise.all(Array.from({ length: FREE }, (_, i) => app.levels.levelFor({ kind: 'journey', i })))).map(boardKey)); link = await open(code, { low: !!WEB }); } catch { if (wanted === my) { wanted = null; say('The room could not be opened. Try again', 4000); draw(); } return; } finally { busy = false; }
  if (wanted !== my) return link.close();
  hueOf(link.self); const room = createRoom(link, { now: Date.now, isWord: (w) => app.words.has(w), me: { name: app.P.name, piece: app.P.avatar, ...(WEB && { web: true }) }, ...(mine && { allow: (l) => mine.has(boardKey(l)) }) }); room.code = code; room.joining = joining; app.room = room; room.on(heard); draw();
}
// an invite was opened: #room-KLMN
export function joinRoom(code) {
  if (app.room?.code === code) return openFriends(); if (app.room || wanted) { openFriends(); return say('Leave this room first', 4000); }
  if (busy) return setTimeout(joinRoom, 300, code);                       // a room that was just left is still closing
  if (app.mode === 'game') goHome(); openFriends(); enter(code, true);
}
function quit() { clearTimeout(waitT); app.room?.leave(); app.room = null; wanted = null; }
const looking = () => [make('<p class="muted">Connecting</p>'), leaveButton()];
function leaveButton() { const b = make('<button class="text warn" id="room-leave">Leave the room</button>'); b.onclick = () => { sfx.tap(); if (app.mode === 'game') goHome(); quit(); draw(); }; return b; }

// ---------- the room
function lobby() {
  const { room } = app, { state: S } = room, players = S.players, mine = S.host === S.self, alone = players.length < 2, name = (id) => NAMES[players.find((p) => p.id === id)?.name ?? 0];
  if (S.phase === 'full') return [make('<p>This room has 4 players already</p>'), leaveButton()];
  if (alone && room.joining && !room.met) {
    const code = make(`<p class="code">${room.code}</p>`); if (!waited) return [code, make('<p class="muted">Looking for the room</p>'), leaveButton()];
    const again = make('<button class="primary">Try again</button>'); again.onclick = () => { quit(); enter(room.code, true); }; return [code, make('<p>Nobody answered. Check the code, and that your friend still has the room open</p>'), again, leaveButton()];
  }
  if (!alone) room.met = true;
  const share = make('<button class="text">Share the code</button>'); share.onclick = async () => { sfx.tap(); const text = `Play ${NAME} with me. Join free at ${roomLink(SITE, room.code)} or type ${room.code} in the app`; try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); say('Copied'); } } catch { /* closed the share sheet */ } };
  const top = make(`<div class="turn code-line"><p class="code" aria-label="Room code ${[...room.code].join(' ')}">${room.code}</p></div>`); top.append(share);
  const rows = players.map((p) => {
    const row = make(`<div class="row"><span class="who">${face(p, 32)}<b>${NAMES[p.name]}</b></span><span class="muted">${p.old ? 'Has another version' : p.busy ? 'Still playing' : p.id === S.self ? 'You' : 'Ready'}</span></div>`);
    if (p.id !== S.self) { const off = S.hidden.has(p.id), b = make(`<button class="icon ${off ? 'off' : ''}" aria-pressed="${off}" aria-label="Hide reactions from ${NAMES[p.name]}">${icon(off ? 'mute' : 'smile')}</button>`); b.onclick = () => { sfx.tap(); room.hide(p.id); say(off ? `Reactions from ${NAMES[p.name]} are shown` : `Reactions from ${NAMES[p.name]} are hidden`); }; row.append(b); }
    return row;
  });
  const modes = make('<div class="modes" role="group" aria-label="How to play"></div>');
  for (const [id, label, line] of [['race', 'Race', 'The same board for everyone. The fastest time wins, and each tool adds 15 seconds'], ['together', 'Together', 'One board for all of you. Every word shows who found it']]) { const b = make(`<button aria-pressed="${S.mode === id}" ${mine ? '' : 'disabled'}><b>${label}</b><span>${line}</span></button>`); b.onclick = () => { sfx.tap(); room.setMode(id); }; modes.append(b); }
  const why = { alone: 'Waiting for a friend to join', version: 'Update to play together', busy: 'A board is still being played' }[S.blocked], start = make(`<button class="primary" id="room-start" ${S.blocked ? 'disabled' : ''}>Start</button>`);
  start.onclick = async () => { if (busy) return; busy = true; try { room.start(await app.levels.levelFor(S.free ? freeBoard() : { kind: 'open', n: Math.floor(Math.random() * 1e6) })); } finally { busy = false; } };
  const web = !WEB && players.find((p) => p.web), hint = web ? [make(`<p class="muted after">${NAMES[web.name]} plays in the browser, so boards come from the first ${FREE} levels</p>`)] : [];
  return [top, ...rows, modes, ...hint, ...(mine ? [start] : []), ...(why || !mine ? [make(`<p class="muted after">${why ?? `${name(S.host)} starts the board`}</p>`)] : []), leaveButton()];
}

// ---------- what the room says while a board is up
function heard(kind, d) {
  const { room } = app; if (!room) return; const { state: S } = room;
  if (kind === 'go') { closeAll(); begin({ kind: 'room', level: S.level, round: S.round }, { fromHome: true }); return; }
  if (kind === 'shut') return say(`Your friends are on a board from the full game. Rooms in the browser play the first ${FREE} levels`, 7000);
  if (kind === 'board') arrive();
  if (kind === 'react') return float(d.id, d.i);
  if (app.mode === 'game') { strip(); ranks(); } draw();
}
// the strip under the title: in a race the pieces slide along a line, together each has a count
let shownFor = '';
function strip() {
  const box = $('#rivals'), S = app.room?.state; box.hidden = !S || app.mode !== 'game' || !S.level; if (box.hidden) { shownFor = ''; return; }
  const ps = S.players, key = S.mode + ps.map((p) => p.id + p.left + p.piece); box.className = S.mode;
  if (key !== shownFor) { shownFor = key; box.replaceChildren(...ps.map((p) => make(`<span data-p="${hash(p.id)}">${face(p, 24)}<b></b></span>`))); }
  ps.forEach((p, i) => { const e = box.children[i], q = S.total ? p.n / S.total : 0; e.style.setProperty('--q', q); e.style.setProperty('--hue', hueOf(p.id)); e.lastChild.textContent = p.n; e.ariaLabel = `${NAMES[p.name]}, ${count(p.n, 'word')}${p.left ? ', left' : ''}`; });
}
function float(id, i) {
  const from = $(`#rivals [data-p="${hash(id)}"]`) ?? (topSheet() ? null : $('#where')), p = app.room.state.players.find((x) => x.id === id), [ic, label] = REACT[i]; $('#say').textContent = `${NAMES[p?.name ?? 0]}: ${label}`;
  if (!from || app.mode !== 'game') return say(`${NAMES[p?.name ?? 0]}: ${label}`); const r = from.getBoundingClientRect(), el = make(`<div class="float" style="left:${r.x + r.width / 2 - 24}px;top:${r.bottom + 4}px;color:${hueOf(id)}">${icon(ic)}</div>`); $('#fly').append(el); haptic('light');
  el.animate(calm() ? [{ opacity: 1 }, { opacity: 1, offset: .8 }, { opacity: 0 }] : [{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'none', offset: .12 }, { opacity: 1, transform: 'translateY(8px)', offset: .8 }, { opacity: 0, transform: 'translateY(16px)' }], { duration: 2200, easing: EASE }).finished.then(() => el.remove(), () => {});
}
// the result: times in a race, words when it was played together. Kept up to date while the others finish
function ranks() {
  const box = $('#ranks'), S = app.room?.state; box.hidden = !S || $('#win').hidden || !S.level; if (box.hidden) return; const race = S.mode === 'race';
  box.replaceChildren(...S.ranks.map((p, i) => make(`<li><span class="who"><i>${race && p.ms !== null ? i + 1 : ''}</i>${face(p, 24)}<b>${NAMES[p.name]}${p.id === S.self ? ', you' : ''}</b></span><span>${race && p.ms !== null ? clock(p.ms) : p.left ? 'Left' : race ? `${p.n} of ${S.total}` : count(p.n, 'word')}</span></li>`)));
}
// what a room board does differently; modes.js and play.js ask for these through app, as they are loaded first
app.board = () => {
  const { room } = app, S = room.state, race = S.mode === 'race';
  return { room, line: race ? 'Finished' : 'Solved together', sub: race ? 'Each tool adds 15 seconds' : 'Any word helps everyone', saved: race && !S.words.size ? null : { found: [...S.words.keys()], open: [...S.open.keys()] },
    tint: (k) => (race ? null : hueOf(S.open.get(k) ?? S.self)), after: () => { room.back(); goHome(); openFriends(); } };
};
app.strip = strip; app.ranks = ranks;
let goHome = () => {}; export const setRoomHome = (fn) => { goHome = fn; };

$('#react').onclick = () => { const r = $('#reacts'); r.hidden = !r.hidden; sfx.tap(); };
$('#reacts').replaceChildren(...REACT.map(([ic, label], i) => { const b = make(`<button class="icon" aria-label="${label}">${icon(ic)}</button>`); b.onclick = () => { $('#reacts').hidden = true; if (app.room?.react(i)) float(app.room.state.self, i); }; return b; }));

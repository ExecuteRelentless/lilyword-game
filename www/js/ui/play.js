// The board, the wheel and everything that moves between them. Rules live in game.js and economy.js.
import { $, app, save, learn, calm, wait, say, dress, icon, count, make, EASE, FLIGHT } from '../app.js';
import { PLACES } from '../places.js';
import { createGame } from '../game.js';
import { addBonus, price, canUse, spend, earn, PER_HOUR } from '../economy.js';
import { pieceSvg } from '../collection.js';
import { haptic, askReview, copyText, sharePicture } from '../native.js';
import { played, reviewDue, noteAsk } from '../review.js';
import { tick, aid, settle, createStuck } from '../pace.js';
import { shareCard, shareLink } from '../share.js';
import { drawCard } from './card.js';
import { NAME, SITE, STORE } from '../config.js';
import { WEB } from '../edition.js';
import { wake, sfx } from '../audio.js';
import { topSheet } from './sheet.js';
import { modeOf, track, paced, dealt } from './modes.js';

let cur = null, M = null, G = null, order = [], picked = [], pointer = null, run = 0, geo = {}, picking = false, landing = Promise.resolve(), won = false, goHome = () => {}, stuck = createStuck(), board = null;
const wheelEl = $('#wheel'), letterAt = (i) => wheelEl.children[i].textContent;
// what each tool does, told once before it is first used
const TOOLS = { drop: ['Drop', 'opens 1 square'], nib: ['Nib', 'opens the square you choose'], sweep: ['Sweep', 'opens 1 square in up to 5 words'], birds: ['Birds', 'open the first letter of 3 words and bring 5 ink each'] };

// ---------- layout: the board above (or left of) the wheel, everything sized from the screen
const probe = make('<div style="position:fixed;visibility:hidden;padding:var(--t) var(--r) var(--b) var(--l)"></div>'); document.body.append(probe);
function layout() {
  if (!cur) return;
  const W = innerWidth, H = innerHeight, cs = getComputedStyle(probe), [st, sr, sb, sl] = ['Top', 'Right', 'Bottom', 'Left'].map((k) => parseFloat(cs['padding' + k]) || 0);
  const wide = W > H * 1.05, head = M?.room ? 104 : 64, big = Math.min(W, H) > 700, n = order.length;
  const R = Math.round(wide ? Math.min(H * .30, W * .19, 210) : Math.min(W * .35, H * .175, 215));
  const cx = wide ? W - sr - R - 80 : W / 2, cy = wide ? H * .58 : H - sb - R - 32;
  const rule = cy - R - (wide ? 24 : 20);                                   // where the typed word sits
  const area = wide ? { x: sl + 24, y: st + head, w: cx - R - 72 - sl - 24, h: H - st - sb - 16 - head } : { x: 16, y: st + head, w: W - 32, h: rule - 56 - st - head };
  const xy = G.cells.map((k) => k.split(',').map(Number)), cols = Math.max(...xy.map((p) => p[0])) + 1, rows = Math.max(...xy.map((p) => p[1])) + 1;
  const gap = big ? 6 : 4, s = Math.floor(Math.min((area.w + gap) / cols, (area.h + gap) / rows, (big ? 84 : 56) + gap)) - gap;
  const bx = area.x + (area.w - cols * (s + gap) + gap) / 2, by = area.y + (area.h - rows * (s + gap) + gap) / 2, rad = s * .14;
  geo = { R, cx, cy, s, rad, rects: new Map(G.cells.map((k, i) => [k, { x: bx + xy[i][0] * (s + gap), y: by + xy[i][1] * (s + gap), s }])) };
  const B = $('#board'); B.style.setProperty('--fs', s * .64 + 'px'); B.style.setProperty('--rad', rad + 'px');
  for (const el of B.children) { const r = geo.rects.get(el.dataset.k); el.style.cssText = `left:${r.x}px;top:${r.y}px;width:${s}px;height:${s}px`; }
  app.scene?.board([...geo.rects.values()], rad); app.scene?.wheel({ x: cx, y: cy, r: R });
  wheelEl.style.cssText = `left:${cx - R}px;top:${cy - R}px;width:${R * 2}px;height:${R * 2}px;--wf:${R * (n > 5 ? .42 : .48)}px;opacity:${wheelEl.style.opacity}`;
  geo.lr = R * (n > 6 ? .245 : n > 5 ? .27 : .29); placeLetters();
  const put = (el, x, y) => { if (el) { el.style.left = x + 'px'; el.style.top = y + 'px'; } }, off = wide ? R + 36 : Math.min(W / 2 - 40, R + 56), dy = R * .8;
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b], i) => put($('#tools').children[i], cx + a * off - 28, cy + b * dy - (b < 0 ? 24 : 40)));
  put($('#shuffle'), cx - 24, cy - 24); put($('#bonus'), wide ? cx - R - 56 : 16 + sl, rule - 46);
  put($('#react'), wide ? cx + R + 8 : W - 64 - sr, rule - 46); put($('#preview'), cx - 92, rule - 44); put($('#coach'), wide ? cx - R : 24, rule - 36); $('#coach').style.right = '24px';
  const m = $('#meaning').style; m.bottom = H - rule - 8 + 'px'; m.left = wide ? cx - R - 32 + 'px' : '24px'; m.right = wide ? sr + 24 + 'px' : '24px';
}
function placeLetters() {
  const n = order.length, { R, lr } = geo; geo.at = [];
  order.forEach((id, slot) => {
    const a = -Math.PI / 2 + slot / n * Math.PI * 2, d = R - lr - R * .075, x = R + Math.cos(a) * d, y = R + Math.sin(a) * d, el = wheelEl.children[id];
    geo.at[id] = { x: geo.cx - R + x, y: geo.cy - R + y }; el.style.width = el.style.height = lr * 2 + 'px'; el.style.transform = `translate(${x - lr}px, ${y - lr}px)`;
  });
}

// ---------- starting a level
export async function begin(c, { fromHome = false } = {}) {
  const my = ++run, before = M?.spot; clearSwipe(); hush(); setPicking(false); const level = await app.levels.levelFor(dealt(c)); if (my !== run) return;
  cur = c; M = modeOf(c); won = false; board = level; stuck = createStuck(paced(c) ? app.P.pace.lane : 0); const { spot } = M; if (!M.room && app.room) { app.room.leave(); app.room = null; say('You left the room'); }
  G = createGame(level, (w) => app.words.has(w), M.saved ?? {}, { marks: M.marks?.(level) ?? [] });
  app.mode = 'game'; $('#win').hidden = true; $('#win').classList.add('off'); $('#ranks').hidden = true; $('#game').classList.remove('won'); $('#fly').replaceChildren(); for (const el of [wheelEl, $('#board')]) el.getAnimations().forEach((a) => a.cancel());
  order = [...level.letters].map((_, i) => i);
  $('#board').replaceChildren(...G.cells.map((k) => { const e = make(`<div class="cell" data-k="${k}" role="img"></div>`); e.ariaLabel = whereIs(k, G.glass.has(k) ? 'empty, with a glass tile' : 'empty'); if (G.glass.has(k)) e.innerHTML = pieceSvg('g' + k, spot.scene.accent, 'on'); return e; }));
  wheelEl.replaceChildren(...[...level.letters].map((ch) => make(`<div class="letter" role="button" aria-label="${ch}"><b>${ch}</b></div>`)));
  $('#where b').textContent = M.title ?? spot.scene.name; subtitle(); $('#game').classList.toggle('bare', !!M.bare); $('#game').classList.toggle('roomy', !!M.room); $('#reacts').hidden = true; app.strip?.();
  $('#home').classList.add('off'); $('#game').hidden = false; void $('#game').offsetWidth; $('#game').classList.remove('off'); setTimeout(() => { if (app.mode === 'game') $('#home').hidden = true; }, 340);
  $('#board').style.opacity = 0; wheelEl.style.opacity = 0; purse(); layout();
  const newPlace = !fromHome && (!before || before.scene !== spot.scene), newHour = !fromHome && M.travels && (newPlace || before.h !== spot.h);
  const shown = dress(spot, { sky: M.sky }); $('#game').classList.toggle('arriving', newHour);
  if (newHour) { titleCard(spot.scene.name, spot.hour.name); if (newPlace) sfx.arrive(); await wait(newPlace ? 1900 : 1100); }
  else if (fromHome) await Promise.race([shown, wait(320)]);
  if (my !== run) return;
  $('#game').classList.remove('arriving'); for (const k of G.open) lay(k, true);
  $('#board').style.opacity = 1; wheelEl.style.opacity = 1; app.scene?.reveal(true);
  if (!calm()) for (const [el, delay] of [[$('#board'), 160], [wheelEl, 240]]) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, delay, easing: EASE, fill: 'backwards' });
  if (G.done) return finish();
  coach();
  const far = PLACES[(spot.place + 1) % 12]; if (c.kind === 'journey' && spot.h === 4) new Image().src = far.art;
}
const misses = (n) => `${n} ${n === 1 ? 'miss' : 'misses'} left`;
function subtitle(left = M.left) { $('#where span').textContent = M.sub + (left === undefined ? '' : `, ${misses(left)}`); }
export function titleCard(big, small) {
  const c = $('#card'); c.children[0].textContent = big; c.children[1].textContent = small; c.getAnimations().forEach((a) => a.cancel());
  c.animate([{ opacity: 0, transform: calm() ? 'none' : 'translateY(8px)' }, { opacity: 1, transform: 'none', offset: .16 }, { opacity: 1, transform: 'none', offset: .78 }, { opacity: 0, transform: 'none' }], { duration: 2600, easing: 'ease' });
}
let shownInk = null, inkT;                                                // the count rolls to its new value
function purse() {
  const { P } = app, el = $('#purse b'), from = shownInk ?? P.ink, t0 = performance.now(); shownInk = P.ink; cancelAnimationFrame(inkT);
  const roll = (ms) => { const t = calm() ? 1 : Math.min(1, (ms - t0) / 320); el.textContent = Math.round(P.ink + (from - P.ink) * (1 - t) ** 3); if (t < 1) inkT = requestAnimationFrame(roll); }; roll(from === P.ink ? t0 + 400 : t0);
  $('#purse').setAttribute('aria-label', `${P.ink} ink`); $('#bonus span').textContent = G?.bonus.size || '';
  for (const k in TOOLS) { const b = $('#' + k); b.classList.toggle('poor', !canUse(P, k)); b.lastChild.textContent = k === 'birds' ? `${P.birds} left` : price(k); b.ariaLabel = `${TOOLS[k][0]}, ${TOOLS[k][1]}, ${k === 'birds' ? P.birds + ' left' : price(k) + ' ink'}`; }
}
function keep() { M.keep(G.save()); save(); }

// ---------- letters landing on the board
const whereIs = (k, what) => { const [x, y] = k.split(','); return `Row ${+y + 1}, column ${+x + 1}: ${what}`; };
const cell = (k) => $(`.cell[data-k="${k}"]`);
const charAt = (k) => { for (const [w, at] of G.spots) { const i = at.indexOf(k); if (i >= 0) return w[i]; } };
function lay(k, quiet) {
  const c = cell(k); if (!c || $('.tile', c)) return; const t = make(`<div class="tile">${charAt(k)}</div>`); const hue = M.tint?.(k); if (hue) { t.style.setProperty('--hue', hue); t.classList.add('by'); } c.append(t); c.classList.add('open'); c.ariaLabel = whereIs(k, t.textContent);
  if (!quiet && !calm()) t.animate([{ transform: 'scale(1.06)' }, { transform: 'none' }], { duration: 200, easing: EASE });
}
const mid = (k) => { const r = geo.rects.get(k); return { x: r.x + r.s / 2, y: r.y + r.s / 2 }; };
function nudge(cells) { cells.forEach((k, i) => { if (!calm()) $('.tile', cell(k))?.animate([{ transform: 'none' }, { transform: 'translateY(-4px)' }, { transform: 'none' }], { duration: 320, delay: i * 32, easing: 'ease-in-out' }); }); }

// words and squares the others in the room have found
export function arrive() {
  if (!M?.room || !G || cur.round !== M.room.state.round || won) return; const S = M.room.state, { cells, done } = G.merge({ found: [...S.words.keys()], open: [...S.open.keys()] });
  cells.forEach((k, i) => setTimeout(() => { if (M?.room && cell(k)) { lay(k); if (i % 3 === 0) { const m = mid(k); app.scene?.ripple(m.x, m.y, .35); } } }, calm() ? 0 : i * 48)); if (cells.length) { sfx.land(cells.length); if (done) finish(); }
}

// a glass tile under an opened square lifts off, and is counted
function pickUp(cells, at) {
  if (!cells.length) return; const lines = M.found(cells.length); if (M.counts) track('glass', cells.length);
  setTimeout(() => { for (const k of cells) { const g = $('.piece', cell(k)); if (!g) continue; sfx.bonus(); if (calm()) { g.remove(); continue; } g.classList.add('off'); g.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-56px) rotate(20deg)', opacity: 1, offset: .6 }, { transform: 'translateY(-88px) rotate(28deg)', opacity: 0 }], { duration: 900, easing: EASE }).finished.then(() => g.remove(), () => {}); } }, calm() ? 0 : at);
  if (lines.length) setTimeout(() => say(lines[0], 4000), at + 500);
}

// a letter leaves the wheel, rides a curve, and lands as a tile
function flyTo(from, k, delay, i) {
  const my = run; if (calm()) { lay(k); return Promise.resolve(); }
  const to = mid(k), s = geo.s, el = make(`<div class="tile" style="inset:auto;left:${-s / 2}px;top:${-s / 2}px;width:${s}px;height:${s}px;--fs:${s * .64}px;--rad:${geo.rad}px">${charAt(k)}</div>`);
  const side = (to.x - from.x) * .2 + (i % 2 ? 32 : -32), c = { x: (from.x + to.x) / 2 + side, y: (from.y + to.y) / 2 }, frames = [];
  for (let q = 0; q <= 14; q++) { const t = q / 14, u = 1 - t, x = u * u * from.x + 2 * u * t * c.x + t * t * to.x, y = u * u * from.y + 2 * u * t * c.y + t * t * to.y; frames.push({ transform: `translate(${x}px, ${y}px) rotate(${Math.sin(t * Math.PI) * (i % 2 ? 6 : -6)}deg) scale(${.8 + .2 * t})`, opacity: Math.min(1, t * 6) }); }
  $('#fly').append(el);
  return el.animate(frames, { duration: 520, delay, easing: FLIGHT, fill: 'both' }).finished.then(() => {
    el.remove(); if (my !== run) return; const had = $('.tile', cell(k)); lay(k, true); if (had) nudge([k]);
    if (i % 3 === 0) app.scene?.ripple(to.x, to.y, .35); sfx.land(i); haptic('light');
  }, () => {});
}

function submit() {
  const ids = picked, w = ids.map(letterAt).join(''), pre = $('#preview'); clearSwipe(true);
  if (won || w.length < 2) { pre.classList.remove('show'); return; }
  const r = G.guess(w), P = app.P; if (r.kind === 'word') stuck.found(); else stuck.tried(); $('#say').textContent = r.kind === 'word' ? `${w}, found` : r.kind === 'bonus' ? `${w}, bonus word` : '';
  if (r.kind === 'word') {
    pre.classList.remove('show'); P.words++; if (M.counts) { track('word'); if (w.length > 5) track('long'); } pickUp(r.glass, 560); stopCoach(); sfx.word(w.length); haptic('medium');
    M.room?.found(w); app.strip?.();
    const flights = r.cells.map((k, i) => flyTo(geo.at[ids[i]], k, i * 48 - i * i * 1.600, i));
    landing = Promise.all([landing, ...flights]); app.scene?.ripple(geo.cx, geo.cy, .8); keep(); if (r.done) finish();
  } else if (r.kind === 'bonus') {
    const gift = M.counts ? (P.words++, track('bonus'), addBonus(P)) : 0; keep();
    sfx.bonus(); haptic('light'); toBonus(gift);
  } else if (r.kind === 'repeat') { pre.classList.remove('show'); sfx.repeat(); if (r.cells) nudge(r.cells); else say('Already found'); }
  else {
    if (M.miss && w.length > 2) { const n = M.miss(); save(); subtitle(n); if (!n) return ended(); }
    sfx.wrong(); haptic('error'); if (!calm()) pre.firstChild.animate([0, -6, 6, -4, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 280, easing: 'ease-out' }); setTimeout(() => { if (!picked.length) pre.classList.remove('show'); }, 280); }
}
// a free letter drifts down when a player keeps trying and finds nothing; never in a race, a room or the Night run
setInterval(() => {
  if (!G || won || app.mode !== 'game' || !app.P.set.help || !M?.counts || M.room || M.bare || pointer || document.hidden || topSheet() || !stuck.second()) return;
  const r = G.gift(); if (!r) return; keep(); pickUp(r.glass, 300); say('A letter to help you along'); sfx.hint(); haptic('light');
  for (const k of r.cells) { lay(k); const m = mid(k); app.scene?.ripple(m.x, m.y, .5); } for (const w of r.words) nudge(G.spots.get(w));
}, 1000);
function toBonus(gift) {                                                 // the word itself flies into the star
  const pre = $('#preview'), a = pre.getBoundingClientRect(), b = $('#bonus').getBoundingClientRect(), my = run;
  const land = () => { if (my !== run) return; purse(); if (gift > 1) say(`${gift} ink for a full jar of bonus words`); };
  pre.classList.remove('show'); if (calm()) return land();
  const g = make(`<div class="ghost">${pre.textContent}</div>`); $('#fly').append(g); const w = g.offsetWidth, x = a.x + a.width / 2 - w / 2, y = a.y + 6;
  g.animate([{ transform: `translate(${x}px, ${y}px)`, opacity: 1 }, { transform: `translate(${b.x + 12 - w / 2}px, ${b.y + 8}px) scale(.3)`, opacity: .2 }], { duration: 420, easing: FLIGHT }).finished.then(() => { g.remove(); land(); }, () => {});
}

// ---------- the win: the tiles lift off, the glass melts and the view opens up
async function finish() {
  if (won) return; won = true; hush(); learn([...G.found, ...G.bonus]); setPicking(false); stopCoach(); const my = run, m = M; if (m.counts) { track('level'); if (!G.helped) track('clean'); } const lean = paced(cur) ? settle(app.P, { words: G.spots.size, letters: order.length }) : 0, got = m.win();   // banked now, so quitting mid-celebration loses nothing
  save(); purse(); await landing; if (my !== run) return; await wait(180); if (my !== run) return;
  $('#game').classList.add('won'); sfx.win(); haptic('success');
  const rs = [...geo.rects.values()], mx = rs.reduce((s, r) => s + r.x, 0) / rs.length + geo.s / 2, my2 = rs.reduce((s, r) => s + r.y, 0) / rs.length + geo.s / 2;
  app.scene?.ripple(mx, Math.max(my2, innerHeight * .6), 1.4); app.scene?.ripple(geo.cx, geo.cy, 1.2);
  const tiles = [...document.querySelectorAll('.cell .tile')], far = (t) => { const r = geo.rects.get(t.parentNode.dataset.k); return Math.hypot(r.x + geo.s / 2 - mx, r.y + geo.s / 2 - my2); };
  wheelEl.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'forwards' }); app.scene?.reveal(false);
  if (calm()) $('#board').style.opacity = 0;
  else {
    tiles.forEach((t) => { const d = far(t) * .8 + Math.random() * 100, sway = (Math.random() - .5) * 48; t.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${sway * .5}px, -72px) rotate(${sway * .12}deg)`, opacity: .9, offset: .45 }, { transform: `translate(${sway}px, ${-200 - Math.random() * 80}px) rotate(${sway * .3}deg) scale(.8)`, opacity: 0 }], { duration: 1300, delay: d, easing: 'cubic-bezier(.4,0,.5,1)', fill: 'forwards' }); });
    await wait(520); if (my !== run) return;
  }
  showWin(m, [m.line, count(G.found.size, 'word'), G.bonus.size ? `${G.bonus.size} bonus` : '', got.ink ? `${got.ink} ink` : '', got.line, lean > 0 ? 'and a bigger board is next' : ''], m.next);
  if (!m.room && m.counts) setTimeout(() => { if (my !== run || !won || app.mode !== 'game' || topSheet() || document.hidden || !reviewDue(app.P, Date.now())) return; noteAsk(app.P, Date.now()); save(); askReview(); }, 1400);
}
function showWin(m, line, next) {
  const w = $('#win'), [id, at, of = PER_HOUR] = m.ten ?? [];
  $('.ten').innerHTML = m.ten ? Array.from({ length: of }, (_, i) => pieceSvg(id + i, m.spot.scene.accent, i < at ? 'on' : i === at && !m.lost ? 'new' : '', of > 10 ? 20 : 24)).join('') : '';
  $('#win-line').textContent = line.filter(Boolean).join(', '); M.next = next; $('#next').textContent = next ? 'Next' : m.after ? 'Back to the room' : 'Done';
  $('#share').hidden = m.share === undefined || !!m.lost; w.hidden = false; app.ranks?.(); void w.offsetWidth; w.classList.remove('off'); $('#next').focus({ preventScroll: true });
}
// the Night run is over before its last board: the board steps back and says so
function ended() {
  won = true; hush(); learn([...G.found, ...G.bonus]); clearSwipe(); sfx.repeat(); haptic('error'); $('#game').classList.add('won'); app.scene?.reveal(false);
  for (const el of [$('#board'), wheelEl]) el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 320, easing: EASE, fill: 'forwards' });
  M.lost = true; showWin(M, [`The run ends after ${count(cur.step, 'board')}. Another starts tomorrow`], null);
}
// the solved daily as a picture: the outline of the board on its painting, and no letters
$('#share').onclick = async () => {
  const b = $('#share'), m = M, day = m.share; sfx.tap(); b.disabled = true;
  try {
    const c = shareCard({ level: board, day, streak: day === app.P.lastDaily ? app.P.streak : 0, tools: G.hints, bonus: G.bonus.size, name: NAME, link: STORE.ios || STORE.android ? shareLink(SITE, WEB) : '' });
    if (!await sharePicture(await drawCard(c, m.spot.scene), `${NAME.toLowerCase()}-${c.date.toLowerCase().replace(' ', '-')}.jpg`, c.text)) say(await copyText(c.text) ? 'Result copied. Paste it to a friend' : 'Sharing is not available on this device');
  } catch { say('The picture could not be made. Try again'); } finally { b.disabled = false; }
};
$('#next').onclick = () => { sfx.tap(); if (M.next) begin(M.next); else if (M.after) M.after(); else goHome(); };

// ---------- the swipe
let tapping = false, tapTold = false;                                      // tapping: spelling letter by letter instead of swiping
const ribbon = (pts, w = .072, color = getComputedStyle(document.documentElement).getPropertyValue('--accent')) => app.fx.ribbon(pts, color, geo.R * w);
function draw() { ribbon([...picked.map((i) => geo.at[i]), ...(pointer?.x ? [pointer] : [])]); }
function show() {
  $('#preview div').replaceChildren(...picked.map((id) => make(`<span>${letterAt(id)}</span>`)));
  $('#preview').classList.toggle('show', picked.length > 0); $('#coach').classList.toggle('off', picked.length > 0); [...wheelEl.children].forEach((e, i) => e.classList.toggle('on', picked.includes(i)));
}
function take(id) {
  if (picked.at(-2) === id) { picked.pop(); sfx.undo(picked.length); } else if (!picked.includes(id)) { picked.push(id); sfx.letter(picked.length - 1); haptic('light'); } else return;
  show();
}
// a fast swipe skips pixels, so test the whole stroke since the last event, in the order the finger crossed the letters
function sweep(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy || 1;
  geo.at.map((p, id) => { const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L2)); return { id, t, d: Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y) }; })
    .filter((h) => h.d < geo.lr * .86 && h.id !== picked.at(-1)).sort((m, n) => m.t - n.t).forEach((h) => take(h.id));
}
export function clearSwipe(keepWord) { pointer = null; tapping = false; $('#preview').classList.remove('enter'); picked = []; app.fx.drop(); app.scene?.press(false); for (const e of wheelEl.children) e.classList.remove('on'); if (!keepWord) $('#preview').classList.remove('show'); }
export const dropSwipe = () => { if (pointer) clearSwipe(); };
wheelEl.addEventListener('pointerdown', (e) => {
  if (pointer || won || app.mode !== 'game') return; played(app.P, Date.now()); if (paced(cur)) tick(app.P, Date.now()); hush(); wake(); if (picking) setPicking(false);
  if (picked.length && !tapping) clearSwipe();
  const at = { x: e.clientX, y: e.clientY }, near = geo.at.findIndex((p) => Math.hypot(p.x - at.x, p.y - at.y) < geo.lr * 1.15); if (near < 0) return clearSwipe();
  if (tapping && picked.at(-1) === near) return submit();
  wheelEl.setPointerCapture(e.pointerId); pointer = { ...at, id: e.pointerId, from: at, still: true }; app.scene?.press(true); take(near); draw();
});
wheelEl.addEventListener('pointermove', (e) => { if (!pointer || e.pointerId !== pointer.id) return; const to = { ...pointer, x: e.clientX, y: e.clientY }; if (Math.hypot(to.x - to.from.x, to.y - to.from.y) > geo.lr * .6) to.still = false; sweep(pointer, to); pointer = to; draw(); });
wheelEl.addEventListener('pointerup', (e) => { if (pointer && e.pointerId === pointer.id) { if (pointer.still && (tapping || picked.length === 1)) hold(); else submit(); } });
wheelEl.addEventListener('pointercancel', (e) => { if (pointer && e.pointerId === pointer.id) clearSwipe(); });
function hold() { pointer = null; tapping = true; app.scene?.press(false); if (!picked.length) return clearSwipe(); draw(); $('#preview').classList.add('enter'); if (!tapTold && picked.length === 2) { tapTold = true; say('Tap the last letter again to enter the word'); } }
$('#preview').onclick = () => { if (tapping) submit(); };
wheelEl.addEventListener('click', (e) => { const id = [...wheelEl.children].indexOf(e.target.closest('.letter')); if (e.detail || id < 0 || won) return; if (tapping && picked.at(-1) === id) return submit(); take(id); hold(); });   // screen readers press without a pointer
addEventListener('keydown', (e) => {                                     // iPad keyboards and desktops can type
  if (app.mode !== 'game' || won || pointer || e.metaKey || e.ctrlKey || e.altKey || topSheet()) return; const k = e.key.toUpperCase();
  if (/^[A-Z]$/.test(k)) { hush(); const id = order.find((i) => letterAt(i) === k && !picked.includes(i)); if (id !== undefined) { wake(); take(id); draw(); } }
  else if (k === 'BACKSPACE' && picked.length) { picked.pop(); if (!picked.length) clearSwipe(); else { show(); draw(); } } else if (k === 'ENTER' && picked.length) { e.preventDefault(); submit(); } else if (k === 'ESCAPE') clearSwipe();
});
$('#shuffle').onclick = () => { if (won || pointer) return; clearSwipe(); const was = order.join(); do { for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; } } while (order.join() === was); placeLetters(); sfx.shuffle(); haptic('light'); };

// ---------- the tools
function setPicking(v) { picking = v; $('#board').classList.toggle('picking', v); $('#nib')?.classList.toggle('on', v); if (v) say('Tap a square to open it'); }
function use(kind, k) {
  const { P } = app; if (won) return; if (!canUse(P, kind)) return say(kind === 'birds' ? 'Birds come with daily goals and gifts' : `${TOOLS[kind][0]} costs ${price(kind)} ink. Levels and bonus words bring more`);
  if (!P.told.includes(kind)) { P.told.push(kind); save(); return say(`${TOOLS[kind][0]} ${TOOLS[kind][1]}. Tap again to use it`, 4200); }
  if (kind === 'nib' && !k) return setPicking(!picking);
  const r = G.tool(kind, k); if (!r) return say('Every first letter is open already'); spend(P, kind); if (paced(cur)) aid(P); if (kind === 'birds') earn(P, { ink: 5 * r.cells.length }); setPicking(false); M.room?.tool(r.cells); app.strip?.(); pickUp(r.glass, 300); purse(); keep(); sfx.hint(); haptic('medium');
  r.cells.forEach((c, i) => { const m = mid(c); setTimeout(() => { if (cell(c)) lay(c); app.scene?.ripple(m.x, m.y, .5); }, calm() ? 0 : i * 70 - i * i * 6); }); for (const w of r.words) nudge(G.spots.get(w)); if (r.done) finish();
}
$('#tools').replaceChildren(...Object.keys(TOOLS).map((k) => { const b = make(`<button class="tool ui" id="${k}">${icon(k)}<span></span></button>`); b.onclick = () => use(k); return b; }));
$('#board').onclick = (e) => { const k = e.target.closest('.cell')?.dataset.k; if (picking && k && !G.open.has(k)) use('nib', k); else if (k && !picking && !won) explain(k); };

// a tap on a found word brings its meaning up under the board; a second tap on a crossing asks for the other word
let told = '';
export const hush = () => { told = ''; $('#meaning').classList.add('off'); $('#game').classList.remove('telling'); };
async function explain(k) {
  const here = [...G.spots].filter(([w, at]) => G.found.has(w) && at.includes(k)).map(([w]) => w), w = here[(here.indexOf(told) + 1) % here.length]; if (!w || !app.P.set.defs) return hush();
  if (w === told) return hush(); clearSwipe(); told = w; sfx.tap(); nudge(G.spots.get(w)); const d = await app.defs.define(w).catch(() => null); if (told !== w) return;
  $('#meaning').replaceChildren(make(`<b>${w.toLowerCase()}</b>`), d ? ` ${d.pos}${d.of ? `, from ${d.of}` : ''}. ${d.text[0].toUpperCase()}${d.text.slice(1)}` : ' has no meaning on file'); $('#meaning').classList.remove('off'); $('#game').classList.add('telling');
}
$('#bonus').onclick = () => { say(G.bonus.size ? `Bonus words here: ${[...G.bonus].join(', ')}` : 'Real words that are not on the board count as bonus words'); };

// the very first level shows the gesture itself: a light traces the word until the player finds one
let coachT;
function coach() {
  stopCoach(); if (cur.kind !== 'journey' || cur.i !== 0 || app.P.level !== 0) return; $('#coach').hidden = false; const my = run;
  const word = [...'NOW'].map((ch) => [...wheelEl.children].findIndex((e) => e.textContent === ch)); let t0;
  if (calm()) return ribbon(word.map((n) => geo.at[n]), .05, 'rgba(255,255,255,.75)');   // drawn once, nothing moves
  const step = (ms) => { if (my !== run || $('#coach').hidden) return; coachT = requestAnimationFrame(step); t0 ??= ms; if (pointer || picked.length) { t0 = ms + 1500; return; } const t = (ms - t0) / 1000; if (t < 0) return; const q = t % 3.4;
    if (q > 2.1) { if (geo.demo) app.fx.drop(); geo.demo = false; return; } geo.demo = true; const f = Math.min(q / 1.6, 1) * 2, i = Math.min(Math.floor(f), 1), e = f - i, k = e * e * (3 - 2 * e), a = geo.at[word[i]], b = geo.at[word[i + 1]];
    ribbon([...word.slice(0, i + 1).map((n) => geo.at[n]), { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }], .05, 'rgba(255,255,255,.75)'); };
  coachT = requestAnimationFrame(step);
}
function stopCoach() { cancelAnimationFrame(coachT); if (!$('#coach').hidden) { $('#coach').hidden = true; if (!pointer) app.fx.drop(); } }

// a room in the middle of a board is not left by one stray tap
let warned = -1e9;
export function mayLeave() { if (M?.room?.state.phase !== 'play' || performance.now() - warned < 4000) return true; warned = performance.now(); say('Go back once more to leave the room', 4000); return false; }
export function leave() { if (M?.room) { const { room } = M; if (room.state.phase === 'play') { room.leave(); app.room = null; say('You left the room'); } else room.back(); } if (G && cur) learn([...G.found, ...G.bonus]); hush(); run++; stopCoach(); clearSwipe(); cur = M = null; app.mode = 'home'; app.strip?.(); $('#card').getAnimations().forEach((a) => a.cancel()); }
export const setHome = (fn) => { goHome = fn; };
addEventListener('resize', layout);
['#where', '#purse', '#shuffle', '#bonus', '#react', '#rivals', '#preview'].forEach((s) => $(s).classList.add('ui'));

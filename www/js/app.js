// What every screen shares: the player's save, the scenery, the clock and a few small helpers.
import { createScene } from './scene.js';
import { createFx } from './fx.js';
import { createStorage } from './storage.js';
import { load, newest, dayNumber } from './economy.js';
import { createKnown } from './known.js';
import { preferences } from './native.js';
import { setKey } from './audio.js';
import { createWeather } from './weather.js';
import { hourAt, look, words } from './sky.js';
import { HOURS } from './places.js';
import { locate, httpGet } from './native.js';
import { FORECAST } from './config.js';

export const $ = (s, el = document) => el.querySelector(s);
export const make = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
export const icon = (n) => `<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`;
export const count = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

const KEY = 'wordjourney.v2';
let web = null; try { web = localStorage; } catch { /* blocked: play on without saving */ }
const store = createStorage(web, preferences());
const KNOWN = 'wordjourney.known';
await store.restore(KEY, newest); await store.restore(KNOWN, (a, b) => ((b?.length ?? 0) > (a?.length ?? 0) || !a ? b : a));

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
export const app = { P: load(store.getItem(KEY)), mode: 'home' };          // mode: home or game
export const save = () => { app.P.rev++; store.setItem(KEY, JSON.stringify(app.P)); };
// words the player has found, counted when a level is won or left
export const openKnown = (list, first) => { app.known = createKnown(list, store.getItem(KNOWN), first); };
export const learn = (words) => { if (app.known.add(words)) store.setItem(KNOWN, app.known.text()); };
export const forgetKnown = (list) => { store.setItem(KNOWN, ''); openKnown(list); };
export const calm = () => app.P.set.calm || reduced.matches;
export const onMotion = (fn) => reduced.addEventListener('change', fn);
export const wait = (ms) => new Promise((r) => setTimeout(r, calm() ? Math.min(ms, 150) : ms));

// tests on this machine may choose the day: ?now=2026-12-25
const local = globalThis.location?.hostname === '127.0.0.1', asked = local && new URLSearchParams(location.search).get('now'), shift = asked ? new Date(asked + 'T12:00') - Date.now() : 0;
export const now = () => new Date(Date.now() + shift);
export const today = () => dayNumber(now());

export const EASE = 'cubic-bezier(.22,1,.36,1)', FLIGHT = 'cubic-bezier(.77,0,.175,1)';
app.scene = createScene($('#scene'), { calm: calm() }); app.fx = createFx($('#ribbon'));

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
// the colours, the key of the word sounds and the painting all follow the place
// the sky outside, when the player asked for it. ?sky=rain chooses it for tests
const FAKE = local && new URLSearchParams(location.search).get('sky'), DAY_ = { cloud: .3, rain: 0, snow: 0, fog: 0, wind: .3, storm: 0 },
  MADE = { clear: { cloud: 0 }, cloudy: { cloud: 1 }, drizzle: { cloud: .8, rain: .35 }, rain: { cloud: 1, rain: 1 }, snow: { cloud: .9, snow: .8 }, fog: { cloud: .9, fog: 1 }, storm: { cloud: 1, rain: 1, wind: 1, storm: 1 } };
const weather = createWeather({ store: createStorage(web, null), locate, get: httpGet, now: () => now().getTime() });
export const outside = () => { if (!app.P.set.sky) return null; const s = FAKE ? { ...DAY_, ...MADE[FAKE] } : FORECAST ? weather.sample() : null; return { hour: HOURS[hourAt(now(), FORECAST && !FAKE ? weather.sun() : null)], sample: s, words: words(s) }; };
export const askWeather = () => (app.P.set.sky && FORECAST && !FAKE ? weather.refresh() : Promise.resolve(false));
// the switch: off forgets the forecast; on says so when only the clock can be followed
export async function followSky(on) {
  app.P.set.sky = on; if (!app.P.told.includes('sky')) app.P.told.push('sky'); save(); if (!on) return weather.forget();
  if (FORECAST && !FAKE && !await weather.refresh() && app.P.set.sky) say('The sky follows your clock. Weather needs your location and the internet', 4200);
}
// sky = how much of the weather shows: all of it on the first screen, a little less behind a board, none in a room
export function dress({ scene, hour }, { sky = .85, ...opts } = {}) {
  app.scene?.sky(look(outside()?.sample, { strength: sky, calm: calm() }), opts.instant ? 0 : 4000);
  const s = document.documentElement.style; s.setProperty('--ink', scene.ink); s.setProperty('--accent', scene.accent); setKey(scene.root);
  app.scene?.glow(rgb(scene.accent)); return app.scene?.show(scene, hour, opts);
}

let toastT;
export function say(text, ms = 2800) { const e = $('#toast'); e.textContent = text; e.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('show'), ms); }

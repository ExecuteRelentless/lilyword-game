// Sheets rise from the bottom and stop short of the top, so the painting stays alive above them with the title on it.
import { $, app, icon, make } from '../app.js';
import { sfx } from '../audio.js';

const stack = [];                                                          // [{ el, opener }], the last one is in front
const settle = () => {
  const top = stack.at(-1)?.el; document.body.classList.toggle('sheeted', !!top);
  for (const e of document.querySelectorAll('.screen, .sheet')) e.inert = !!top && e !== top;
};
export const topSheet = () => stack.at(-1)?.el;

// render(body) fills it; opening one that is already open only refreshes it
export function openSheet(id, title, render) {
  let el = document.getElementById(id);
  if (!el) {
    el = make(`<section class="sheet off" id="${id}" role="dialog" aria-modal="true" hidden><header><h2></h2><button class="icon close" aria-label="Close">${icon('x')}</button></header><div class="panel"><div class="body"></div></div></section>`);
    $('#sheets').append(el); $('.close', el).onclick = () => { sfx.tap(); closeSheet(el); }; drag(el);
    el.addEventListener('transitionend', (e) => { if (e.target === $('.panel', el) && el.classList.contains('off')) el.hidden = true; });
  }
  const body = $('.body', el), scroll = $('.panel', el), y = scroll.scrollTop, fresh = topSheet() !== el;
  $('h2', el).textContent = title; el.setAttribute('aria-label', title); render(body); scroll.scrollTop = fresh ? 0 : y;
  if (!fresh) return el;
  stack.push({ el, opener: document.activeElement }); app.scene?.dim(true);
  el.hidden = false; $('.panel', el).style.transform = ''; void el.offsetWidth; el.classList.remove('off'); settle(); $('.close', el).focus({ preventScroll: true });
  return el;
}
export function closeSheet(el = topSheet()) {
  const i = stack.findIndex((s) => s.el === el); if (i < 0) return;
  const [{ opener }] = stack.splice(i, 1); $('.panel', el).style.transform = ''; el.classList.add('off'); settle(); if (!stack.length) app.scene?.dim(false);
  opener?.focus?.({ preventScroll: true }); setTimeout(() => { if (el.classList.contains('off')) el.hidden = true; }, 460); el.onclosed?.();
}
export const closeAll = () => { while (stack.length) closeSheet(); };

// pull the title down to put the sheet away: it follows the finger, and a flick is enough
function drag(el) {
  const head = $('header', el), panel = $('.panel', el); let from = null;
  head.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; from = { y: e.clientY, t: performance.now(), id: e.pointerId, was: new DOMMatrix(getComputedStyle(panel).transform).m42 }; head.setPointerCapture(e.pointerId); el.classList.add('held'); });
  head.addEventListener('pointermove', (e) => { if (from?.id !== e.pointerId) return; const d = from.was + e.clientY - from.y; from.d = d < 0 ? d * .2 : d; panel.style.transform = `translateY(${from.d}px)`; });
  const end = (e) => { if (from?.id !== e.pointerId) return; const d = from.d ?? 0, v = d / (performance.now() - from.t); from = null; el.classList.remove('held'); void panel.offsetWidth; if (d > 140 || (d > 24 && v > .4)) closeSheet(el); else panel.style.transform = ''; };
  head.addEventListener('pointerup', end); head.addEventListener('pointercancel', end);
}

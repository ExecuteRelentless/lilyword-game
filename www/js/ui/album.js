// The album: a picture for every place, season, month and mosaic. Grey until something of it is won.
import { $, app, make, save } from '../app.js';
import { shelves, earnedOn } from '../collection.js';
import { sfx } from '../audio.js';
import { openSheet } from './sheet.js';

let picked = null;
export function openAlbum() { picked = null; draw(); }
const state = (c) => (c.of === 1 ? (c.n ? 'Collected' : 'Not yet') : c.n === c.of ? 'Complete' : `${c.n} of ${c.of}`);
function draw() {
  const all = shelves(app.P), count = all.slice(0, 3).flatMap((s) => s.cards).filter((c) => c.n === c.of).length;
  openSheet('album', 'Album', (el) => {
    el.replaceChildren(make('<p class="muted lead">Your collection. Finish the levels of a place or a season, or play the daily puzzles of a month, and its card fills in. Tap a card to see what is left</p>'),
      make(`<p class="tallies"><span><b>${count} of 36</b> cards complete</span><span><b>${app.known.size.toLocaleString()}</b> words known</span></p>`),
      ...all.flatMap(({ name, cards }) => {
        const box = make('<div class="shelf"></div>');
        for (const c of cards) {
          const b = make(`<button class="card${c.n ? ' on' : ''}${c.art ? '' : ' plain'}" data-card="${c.key}" aria-pressed="false" style="--c:${c.color}"><span class="pic" ${c.art ? `style="background-image:url(${c.art})"` : ''}><i style="transform:scaleX(${c.n / c.of})"></i></span><b>${c.title}</b><span class="muted">${state(c)}</span></button>`);
          b.onclick = () => { sfx.tap(); picked = picked?.key === c.key ? null : c; for (const x of el.querySelectorAll('.card')) x.ariaPressed = String(x.dataset.card === picked?.key); caption(el); }; box.append(b);
        }
        return [make(`<h3>${name}</h3>`), box];
      }), make('<div class="about" role="status" hidden></div>'));
  });
}
// the card that was tapped, along the foot of the sheet
function caption(el) {
  const { P } = app, box = $('.about', el); box.hidden = !picked; if (!picked) return; const { title, next, day, badge: id } = picked, mine = id && P.avatar === id;
  box.innerHTML = `<div><b>${title}</b><p class="muted">${next ?? (day ? `Completed ${earnedOn(day)}` : 'Complete')}</p></div>${id ? `<button class="text" ${mine ? 'disabled' : ''}>${mine ? 'Your badge' : 'Use as badge'}</button>` : ''}`;
  const b = $('button', box); if (b) b.onclick = () => { P.avatar = id; save(); sfx.tap(); caption(el); };
}

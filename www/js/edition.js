// The browser edition plays the first levels and today's puzzle, and points to the full game in the stores.
// tools/build-web.mjs marks its page with data-edition="web"; the store apps have no mark, so there WEB is null.
export const FREE = 20, LESSONS = 5;                                       // the first 5 teach, so rooms leave them out
const STORES = [['ios', 'the App Store', 'badge-appstore.svg'], ['android', 'Google Play', 'badge-googleplay.png']];
export function editionOf(data) {
  if (data?.edition !== 'web') return null;
  const stores = STORES.filter(([k]) => data[k]).map(([k, name, img]) => ({ href: data[k], name, img: 'img/' + img })), next = STORES.filter(([k]) => !data[k]).map(([, name]) => name);
  return { free: FREE, stores, line: `The full game has 2,400 levels and no ads, for $2.99 once${next.length ? `. Coming to ${next.join(' and ')}` : ''}` };
}
// is level i (from 0) only in the full game?
export const shut = (web, i) => !!web && i >= web.free;
// rooms with a browser player draw their boards from the free levels, each once before one comes back
export function freeBoards() { let bag = []; return () => { if (!bag.length) bag = Array.from({ length: FREE - LESSONS }, (_, i) => LESSONS + i); return { kind: 'journey', i: bag.splice(Math.floor(Math.random() * bag.length), 1)[0] }; }; }
export const boardKey = (l) => l.letters + JSON.stringify(l.words);
export const WEB = editionOf(globalThis.document?.documentElement.dataset);
export const fullGame = (web = WEB) => `<div class="full"><p>${web.line}</p>${web.stores.length ? `<div>${web.stores.map((s) => `<a href="${s.href}" target="_blank" rel="noopener"><img src="${s.img}" height="48" alt="Get Lilyword on ${s.name}"></a>`).join('')}</div>` : ''}</div>`;

// A room of 2 to 4 friends, over any transport. No server and no judge: every phone keeps the same few facts, each message
// is a full picture of what its sender knows, and pictures merge the same way in any order, so a dropped link heals itself.
//   hi  { v, name, piece, web, mode, busy, round, by, last, ids }   who I am, if I play in the browser, which round I am in, the latest I know of, who is here
//   go  { round, by, mode, level, at }              the board, and how long the round has run
//   me  { round, by, words, cells, ms }             what I know of the round
import { cellsOf } from './game.js';
import { isPiece } from './collection.js';

export const V = 1, SEATS = 4, PENALTY = 15000, REACTIONS = 6;
export const NAMES = 'Heron,Otter,Puffin,Marlin,Pebble,Willow,Juniper,Lantern,Harbor,Saffron,Clover,Falcon,Maple,Coral,Ember,Fern,Gannet,Hazel,Indigo,Kelp,Lark,Moss,Nutmeg,Osprey,Pepper,Quartz,Rowan,Sorrel,Tern,Umber,Walnut,Wren'.split(',');
const ALPHA = 'BCDFGHJKLMNPQRSTVWXZ';                                      // no vowels, so a code never spells anything
export const newCode = () => [...crypto.getRandomValues(new Uint32Array(4))].map((n) => ALPHA[n % 20]).join('');
export const cleanCode = (s) => [...String(s).toUpperCase()].filter((c) => ALPHA.includes(c)).join('').slice(0, 4);

const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o), whole = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;
export function okLevel(l, isWord) {
  if (!isObj(l) || !/^[A-Z]{3,7}$/.test(l.letters) || !Array.isArray(l.words) || !l.words.length || l.words.length > 24) return false; const at = new Map();
  return l.words.every((w) => {
    if (!Array.isArray(w) || typeof w[0] !== 'string' || !isWord(w[0]) || !whole(w[1], 24) || !whole(w[2], 24) || !whole(w[3], 1)) return false;
    const left = [...l.letters]; return cellsOf(w).every((c, i) => { const ch = w[0][i], j = left.indexOf(ch); if (j < 0 || (at.has(c) && at.get(c) !== ch)) return false; left.splice(j, 1); at.set(c, ch); return true; });
  });
}

export function createRoom(link, { now, isWord, me, v = V, allow = () => true }) {      // allow: the boards this player has
  const self = link.self, people = new Map([[self, { v, ...me, busy: false }]]), away = new Map(), hidden = new Set(), subs = [], heardAt = new Map();
  let phase = 'lobby', mode = 'race', R = null, reacted = -1e9, last = 0, refused = '', settled = false;                 // last: the latest round anyone here has heard of
  // R, the round: { round, by, mode, level, t0, tools, words: Map word -> finder, cells: Map square -> who opened it, others: Map id -> { n, ms } }
  const tell = (kind, d) => { for (const fn of subs) fn(kind, d); };
  const here = () => [self, ...link.peers().filter((p) => people.has(p))].sort(), host = () => here()[0];
  const hi = (to) => link.send('hi', { v, ...me, mode, busy: phase === 'play', round: R?.round ?? 0, by: R?.by ?? '', last: Math.max(last, R?.round ?? 0), ids: here() }, to);
  const go = (to) => link.send('go', { round: R.round, by: R.by, mode: R.mode, level: R.level, at: elapsed() }, to);
  const mine = (to) => R && link.send('me', { round: R.round, by: R.by, words: [...R.words], cells: [...R.cells], ms: R.ms, n: count() }, to);
  const elapsed = () => (R ? Math.max(0, now() - R.t0) : 0);
  const opened = () => { const o = new Map(R.cells); for (const [w, by] of R.words) for (const c of R.at.get(w)) if (!o.has(c) || by < o.get(c)) o.set(c, by); return o; };
  const count = () => { const o = opened(); return [...R.at.values()].filter((at) => at.every((c) => o.has(c))).length; };
  // positive when round a beats round b: the later one, and of two started at once the one by the lower id
  const beats = (a, b) => a.round > b.round || (a.round === b.round && a.by < b.by);
  const state = {
    self, hidden, get phase() { return phase; }, get host() { return host(); }, get mode() { return R && phase !== 'lobby' ? R.mode : mode; }, get level() { return R?.level; }, get round() { return R?.round ?? 0; }, elapsed,
    get words() { return R?.words ?? new Map(); }, get open() { return R ? opened() : new Map(); }, get total() { return R?.at.size ?? 0; },
    get players() {
      const ids = new Set(here()); if (R && phase !== 'lobby') for (const id of away.keys()) ids.add(id);
      return [...ids].sort().map((id) => {
        const p = people.get(id) ?? away.get(id), left = !people.has(id), o = R?.others.get(id);
        const n = !R ? 0 : R.mode === 'together' ? [...R.words.values()].filter((by) => by === id).length : id === self ? count() : o?.n ?? 0;
        return { id, name: p.name, piece: p.piece, web: !!p.web, old: p.v !== v, busy: id === self ? phase === 'play' : p.busy, left, n, ms: id === self ? R?.ms ?? null : o?.ms ?? null };
      });
    },
    get free() { return state.players.some((p) => p.web && !p.left); },      // a browser player is here: only free boards
    // finished first, by time; then the ones still playing; then the ones who left
    get ranks() { return state.players.sort((a, b) => (a.ms === null) - (b.ms === null) || a.ms - b.ms || a.left - b.left || b.n - a.n || (a.id < b.id ? -1 : 1)); },
    get blocked() { const p = state.players.filter((x) => !x.left); return p.some((x) => x.old) ? 'version' : p.length < 2 ? 'alone' : p.some((x) => x.busy) ? 'busy' : null; },
  };
  function begin(g) {
    R = { round: g.round, by: g.by, mode: g.mode, level: g.level, t0: now() - g.at, tools: 0, ms: null, words: new Map(), cells: new Map(), others: new Map(), at: new Map(g.level.words.map((w) => [w[0], cellsOf(w)])) };
    mode = g.mode; away.clear(); phase = 'play'; hi(); tell('go');
  }
  function check() {                                                       // a round ends when every square is open
    if (phase !== 'play' || count() < R.at.size) return; R.ms = Math.round(elapsed()) + R.tools * PENALTY; phase = 'done'; hi(); mine(); tell('end');
  }
  const merge = (map, id, list, ok) => { let more = false; for (const e of Array.isArray(list) ? list.slice(0, 200) : []) { if (!Array.isArray(e)) continue; const [k, by] = e; if (!ok(k) || typeof by !== 'string' || by.length > 80) continue; if (!map.has(k) || by < map.get(k)) { map.set(k, by); more = true; } } return more; };

  const HEAR = {
    hi(d, from) {
      const known = people.has(from);
      if (Array.isArray(d.ids) && d.ids.length >= SEATS && !d.ids.includes(self) && !R) { phase = 'full'; link.close(); return tell('change'); }                 // they are 4 already
      if (!known && here().length >= SEATS) return hi(from);
      people.set(from, { v: whole(d.v, 1e6) ? d.v : 0, name: whole(d.name, NAMES.length - 1) ? d.name : 0, piece: isPiece(d.piece) ? d.piece : '', web: d.web === true, busy: d.busy === true }); away.delete(from);
      if (whole(d.last, 1e5)) last = Math.max(last, d.last);
      if (!known) hi(from);
      if (d.mode === 'race' || d.mode === 'together') { const news = !settled && d.mode !== mode; if (from === host() || !settled) mode = d.mode; settled = true; if (news && host() === self) hi(); }   // a newcomer takes over what the room had chosen, and as the host says it on
      if (R && d.v === v) { const their = { round: whole(d.round, 1e6) ? d.round : 0, by: String(d.by) }; if (phase === 'play' && beats(R, their)) go(from); if (!known || beats(R, their)) mine(from); }
      tell('change');
    },
    go(d, from) {
      if (people.get(from)?.v !== v || !whole(d.round, 1e6) || !d.round || typeof d.by !== 'string' || !['race', 'together'].includes(d.mode) || !(d.at >= 0 && d.at < 864e5) || !okLevel(d.level, isWord)) return;
      if (!allow(d.level)) { last = Math.max(last, d.round); const key = d.round + d.by; if (key !== refused) { refused = key; tell('shut'); } return; }
      if (!R || beats(d, R)) begin(d);
    },
    me(d, from) {
      if (!R || d.round !== R.round || d.by !== R.by || !people.has(from)) return;
      if (R.mode === 'together') { const was = opened(), a = merge(R.words, from, d.words, (w) => R.at.has(w)), b = merge(R.cells, from, d.cells, (c) => [...R.at.values()].some((at) => at.includes(c))); if (a || b) tell('board', [...opened().keys()].filter((c) => !was.has(c))); check(); }
      R.others.set(from, { n: whole(d.n, 99) ? d.n : 0, ms: whole(d.ms, 864e5) ? d.ms : null }); tell('change');
    },
    react(d, from) { if (!people.has(from) || hidden.has(from) || !whole(d.i, REACTIONS - 1) || now() - (heardAt.get(from) ?? -1e9) < 800) return; heardAt.set(from, now()); tell('react', { id: from, i: d.i }); },
  };
  for (const type in HEAR) link.on(type, (d, from) => { if (isObj(d) && phase !== 'full') HEAR[type](d, from); });
  link.on('beat', () => { if (phase !== 'full' && link.peers().length) { hi(); mine(); } });   // said again now and then, in case a message was lost
  let seen = new Set();
  link.on('peers', () => {
    if (phase === 'full') return; const now = new Set(link.peers());
    for (const p of now) if (!seen.has(p)) hi(p);
    for (const p of [...people.keys()]) if (p !== self && !now.has(p)) { if (R) away.set(p, people.get(p)); people.delete(p); }
    seen = now; tell('change');
  });
  return {
    state, on: (fn) => { subs.push(fn); },
    setMode(m) { if (host() !== self) return; mode = m; settled = true; hi(); tell('change'); },
    start(level) { if (host() !== self || state.blocked || phase === 'full') return false; begin({ round: Math.max(last, R?.round ?? 0) + 1, by: self, mode, level, at: 0 }); go(); return true; },
    found(w) { if (phase !== 'play' || !R.at.has(w) || R.words.has(w)) return; R.words.set(w, self); mine(); check(); tell('change'); },
    tool(cells) { if (phase !== 'play') return; R.tools++; for (const c of cells) if (!opened().has(c)) R.cells.set(c, self); mine(); check(); tell('change'); },
    back() { if (phase !== 'done') return; phase = 'lobby'; hi(); tell('change'); },
    react(i) { if (now() - reacted < 1000) return false; reacted = now(); link.send('react', { i }); return true; },
    hide(id) { if (!hidden.delete(id)) hidden.add(id); tell('change'); },
    leave() { link.close(); },
  };
}

// A pretend network for tests. Messages wait until flush(), links can be cut and healed.
//   open(code, id) -> { self, peers(), send(type, data, to), on(type, fn), close() }, the shape every transport has.
// 'peers' is told whenever somebody comes or goes.
export function createFake() {
  const links = new Map(), cuts = new Set(), queue = [], pair = (a, b) => [a, b].sort().join('|'), linked = (a, b) => links.has(a) && links.has(b) && links.get(a).code === links.get(b).code && !cuts.has(pair(a, b));
  const tell = (id, type, data, from) => { for (const fn of links.get(id)?.on.get(type) ?? []) fn(data, from); };
  const everyone = () => { for (const id of links.keys()) queue.push(() => tell(id, 'peers')); };
  return {
    open(code, id) {
      const on = new Map(); links.set(id, { code, on }); everyone(); const peers = () => [...links.keys()].filter((p) => p !== id && linked(id, p));
      return {
        self: id, peers, on: (type, fn) => { on.set(type, [...(on.get(type) ?? []), fn]); },
        send: (type, data, to) => { const text = JSON.stringify(data); for (const p of to ? [to] : peers()) queue.push(() => { if (linked(id, p)) tell(p, type, JSON.parse(text), id); }); },
        close: () => { links.delete(id); everyone(); },
      };
    },
    cut(a, b) { cuts.add(pair(a, b)); everyone(); }, heal() { cuts.clear(); everyone(); },
    flush() { for (let i = 0; queue.length; i++) { if (i > 1e5) throw new Error('the room never goes quiet'); queue.shift()(); } },
  };
}

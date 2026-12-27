// Rooms between two tabs of one browser, for the end-to-end tests on this machine. Same shape as every transport.
export function open(code, { low = false } = {}) {
  const id = (low ? '00' : 'a') + Math.random().toString(36).slice(2, 10);
  const ch = new BroadcastChannel('room-' + code), on = new Map(), here = new Set(), tell = (type, data, from) => { for (const fn of on.get(type) ?? []) fn(data, from); };
  ch.onmessage = ({ data: [type, data, from, to] }) => {
    if (to && to !== id) return; if (type === '+bye') { if (here.delete(from)) tell('peers'); return; }
    if (!here.has(from)) { here.add(from); ch.postMessage(['+hi', 0, id, from]); tell('peers'); } if (type[0] !== '+') tell(type, data, from);
  };
  const close = () => { try { ch.postMessage(['+bye', 0, id]); ch.close(); } catch { /* closed already */ } here.clear(); };
  addEventListener('pagehide', close); setTimeout(() => { try { ch.postMessage(['+hi', 0, id]); } catch { /* left at once */ } });
  return { self: id, peers: () => [...here], send: (type, data, to) => { try { ch.postMessage([type, data, id, to]); } catch { /* closed */ } }, on: (type, fn) => { on.set(type, [...(on.get(type) ?? []), fn]); }, close };
}

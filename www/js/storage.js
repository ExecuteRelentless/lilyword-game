// The save's storage: localStorage first (guarded), mirrored to Capacitor Preferences when the app runs natively,
// so an OS clean of web storage loses nothing. Both are injected (prefs is null on the web).
export function createStorage(ls, prefs) {
  let pending = Promise.resolve();
  const quiet = (p) => { pending = Promise.resolve(p).catch(() => {}); return pending; };
  return {
    getItem: (k) => { try { return ls.getItem(k); } catch { return null; } },
    setItem: (k, v) => {
      try { ls.setItem(k, v); } catch { /* full or blocked: the mirror still keeps it */ }
      if (prefs) quiet(prefs.set({ key: k, value: v }));
    },
    removeItem: (k) => { try { ls.removeItem(k); } catch {} },
    // on boot: put back whichever copy `choose(local, mirror)` prefers
    async restore(k, choose) {
      if (!prefs) return;
      try {
        const { value } = await prefs.get({ key: k }), local = ls.getItem(k), best = choose(local, value);
        if (best && best !== local) ls.setItem(k, best);
      } catch { /* nothing to restore */ }
    },
    // a fresh start clears both
    async forget(k) {
      try { ls.removeItem(k); } catch {}
      if (prefs) await quiet(prefs.remove({ key: k }));
    },
    flushed: () => pending,
  };
}

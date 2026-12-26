// All sound is made here, live: glassy plucks for letters, chords for words, and quiet water behind them.
// No music.
let ctx, out, bed, fx, verb, water, key = 0, on = { sound: true };
const SCALE = [0, 2, 4, 7, 9];                                          // major pentatonic: any two notes sit well together
const hz = (step, oct = 0) => 261.63 * 2 ** ((key + SCALE[((step % 5) + 5) % 5] + 12 * (Math.floor(step / 5) + oct)) / 12);

export function wake() {
  if (ctx) { if (ctx.state !== 'running' && !document.hidden) ctx.resume(); return; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  out = ctx.createDynamicsCompressor(); out.threshold.value = -14; out.connect(ctx.destination);
  bed = ctx.createGain(); fx = ctx.createGain(); verb = ctx.createConvolver();
  const n = ctx.sampleRate * 3.2, ir = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const k = i / n; lp += ((Math.random() * 2 - 1) - lp) * (.65 - k * .5); d[i] = lp * (1 - k) ** 3.2; } }
  verb.buffer = ir; const wet = ctx.createGain(); wet.gain.value = .55; verb.connect(wet).connect(out);
  for (const b of [bed, fx]) { b.connect(out); b.connect(verb); }
  const nb = ctx.createBuffer(1, ctx.sampleRate * 6, ctx.sampleRate), nd = nb.getChannelData(0); let br = 0;
  for (let i = 0; i < nd.length; i++) { br = (br + .03 * (Math.random() * 2 - 1)) / 1.02; nd[i] = br * 3; }
  for (let i = 0; i < 4000; i++) { const k = i / 4000; nd[i] = nd[i] * k + nd[nd.length - 4000 + i] * (1 - k); }
  const src = ctx.createBufferSource(); src.buffer = nb; src.loop = true; src.loopEnd = 6 - 4000 / ctx.sampleRate; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 620; water = ctx.createGain(); water.gain.value = .10;
  const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = .09; lg.gain.value = .05; lfo.connect(lg).connect(water.gain); lfo.start();
  src.connect(lp).connect(water).connect(bed); src.start();
  apply();
}
export function sleep() { ctx?.suspend(); }
export function setAudio(o) { on = { ...on, ...o }; apply(); }
export function setKey(k) { key = k > 6 ? k - 12 : k; }
function apply() { if (!ctx) return; const t = ctx.currentTime; bed.gain.setTargetAtTime(on.sound ? .8 : 0, t, .4); fx.gain.setTargetAtTime(on.sound ? .9 : 0, t, .02); }

function pluck(f, { at = 0, vol = .2, len = 1.4, bus = fx, bright = 1 } = {}) {
  const t = ctx.currentTime + at, g = ctx.createGain(); g.connect(bus);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  for (const [m, a, l] of [[1, 1, len], [2.005, .26 * bright, len * .5], [5.4, .11 * bright, .09]]) {
    const o = ctx.createOscillator(), og = ctx.createGain(); o.frequency.value = f * m; og.gain.setValueAtTime(a, t); og.gain.exponentialRampToValueAtTime(.0001, t + l);
    o.connect(og).connect(g); o.start(t); o.stop(t + len + .05);
  }
}
const play = (fn) => { if (ctx && ctx.state === 'running' && on.sound) fn(); };
export const sfx = {
  letter: (i) => play(() => pluck(hz(i + 2), { vol: .13, len: .8 })),
  undo: (i) => play(() => pluck(hz(i + 1), { vol: .07, len: .4 })),
  land: (i) => play(() => pluck(hz(i + 3, 1), { vol: .07, len: .9 })),
  word: (n) => play(() => [0, 2, 4, ...(n > 4 ? [6] : [])].forEach((s, i) => pluck(hz(s + 2), { at: i * .06, vol: .13, len: 1.9 }))),
  bonus: () => play(() => [4, 7, 9].forEach((s, i) => pluck(hz(s), { at: i * .07, vol: .10, len: 1.2, bright: 1.6 }))),
  repeat: () => play(() => pluck(hz(2), { vol: .07, len: .5 })),
  wrong: () => play(() => { pluck(hz(-3), { vol: .11, len: .28, bright: .2 }); pluck(hz(-4), { at: .08, vol: .10, len: .32, bright: .2 }); }),
  hint: () => play(() => [5, 8, 10, 12].forEach((s, i) => pluck(hz(s), { at: i * .045, vol: .06, len: 1.4 }))),
  shuffle: () => play(() => [0, 3, 1, 4].forEach((s, i) => pluck(hz(s, 1), { at: i * .035, vol: .045, len: .4 }))),
  tap: () => play(() => pluck(hz(5), { vol: .05, len: .25 })),
  win: () => play(() => [0, 2, 4, 5, 7, 9, 12].forEach((s, i) => pluck(hz(s), { at: i * .085, vol: .13, len: 2.8 }))),
  arrive: () => play(() => [-5, 0, 2, 4, 9].forEach((s, i) => pluck(hz(s), { at: i * .16, vol: .12, len: 3.6 }))),
};

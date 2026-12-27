// The forecast for where the player is, from MET Norway. Only called while the switch in Settings is on.
// The position is rounded before it leaves this file and is never kept; the last 3 hours of forecast are.
import { coarse, parse, sunTimes, skyAt, due } from './sky.js';
export const KEY = 'wordjourney.sky';
const URL_ = 'https://api.met.no/weatherapi/locationforecast/2.0/compact', HOUR = 3600e3, DAY = 24 * HOUR;

export function createWeather({ store, locate, get, now }) {
  let turn = 0, busy = null, tried = -Infinity;
  const read = () => { try { const k = JSON.parse(store.getItem(KEY)); return k?.v === 1 && Array.isArray(k.samples) && k.at > 0 ? k : null; } catch { return null; } };
  const head = (r, name) => Object.entries(r.headers ?? {}).find(([k]) => k.toLowerCase() === name)?.[1];
  async function ask() {
    const my = turn, kept = read(), at = now(); if (!due(kept, at) || at < tried + HOUR) return !!kept;
    const here = await locate().catch(() => null); if (!here || my !== turn) return false;
    tried = at; const [lat, lon] = coarse(here.lat, here.lon), sun = sunTimes(lat, lon, new Date(at)), keep = (o) => { if (my === turn) store.setItem(KEY, JSON.stringify({ v: 1, ...o, at, sun })); return true; };
    const again = kept?.samples.some((s) => s.t > at) && kept.modified;                                  // "not changed" only helps while we still hold hours ahead
    const r = await get(`${URL_}?lat=${lat}&lon=${lon}`, again ? { 'If-Modified-Since': kept.modified } : {}).catch(() => null), until = Date.parse(r && head(r, 'expires')) || at + HOUR;
    if (r?.status === 200) { const samples = parse(r.data).length ? parse({ properties: { timeseries: r.data.properties.timeseries.filter((s) => Date.parse(s.time) > at - HOUR) } }) : []; if (samples.length) return keep({ until, modified: head(r, 'last-modified'), samples }); }
    return kept ? keep({ ...kept, until: r?.status === 304 ? until : at + HOUR }) : false;               // busy, blocked or offline: the old forecast until it runs out
  }
  return {
    refresh: () => busy ??= ask().finally(() => { busy = null; }),
    sample: () => skyAt(read(), now()),
    sun: () => { const k = read(); return k?.sun && now() < k.at + DAY / 2 ? k.sun : null; },
    forget() { turn++; tried = -Infinity; busy = null; store.removeItem(KEY); },
  };
}

// What the sky outside does to a painting. Pure: a forecast goes in, a few numbers for scene.js come out.
const HOUR = 3600e3, DAY = 24 * HOUR, KEPT = 3, clamp = (v) => Math.min(1, Math.max(0, Number(v) || 0));
const lerp = (a, b, t) => a + (b - a) * t;

// 1 decimal is about 11 km: enough for the weather, too little to find anybody
export const coarse = (lat, lon) => [lat, lon].map((v) => Math.round(v * 10) / 10 + 0);

// the forecast service's own words (MET Norway, locationforecast) as numbers from 0 to 1
export function parse(json) {
  const list = Array.isArray(json?.properties?.timeseries) ? json.properties.timeseries : [];
  return list.map((s) => {
    const now = s?.data?.instant?.details, next = s?.data?.next_1_hours, code = String(next?.summary?.symbol_code ?? '').replace(/_.*/, '');
    if (!now) return null;
    const heavy = code.startsWith('heavy') ? 1 : code.startsWith('light') ? .35 : .65, sleet = code.includes('sleet'), falls = Math.max(heavy, clamp(next?.details?.precipitation_amount / 5));
    return { t: Date.parse(s.time), cloud: clamp(now.cloud_area_fraction / 100), rain: code.includes('rain') ? falls : sleet ? falls * .6 : 0, snow: code.includes('snow') ? falls : sleet ? falls * .5 : 0, fog: +(code === 'fog'), wind: clamp(now.wind_speed / 14), storm: +code.includes('thunder') };
  }).filter((s) => s && s.t > 0).slice(0, KEPT);
}

// sunrise and sunset around a moment, good to a few minutes. { up } alone where the sun does not cross the horizon that day
export function sunTimes(lat, lon, date) {
  const rad = Math.PI / 180, J = DAY, n = Math.round((date.getTime() - Date.UTC(2000, 0, 1, 12)) / J + lon / 360), noon = n - lon / 360, M = (357.5291 + .98560028 * noon) * rad,
    C = 1.9148 * Math.sin(M) + .02 * Math.sin(2 * M) + .0003 * Math.sin(3 * M), L = M + (C + 180 + 102.9372) * rad, tilt = Math.asin(Math.sin(L) * Math.sin(23.44 * rad)),
    mid = Date.UTC(2000, 0, 1, 12) + (noon + .0053 * Math.sin(M) - .0069 * Math.sin(2 * L)) * J, cos = (Math.sin(-.833 * rad) - Math.sin(lat * rad) * Math.sin(tilt)) / (Math.cos(lat * rad) * Math.cos(tilt));
  if (Math.abs(cos) > 1) return { up: cos < 0 };
  const half = Math.acos(cos) / (2 * Math.PI) * J; return { rise: Math.round(mid - half), set: Math.round(mid + half) };
}

// which of the 5 hours of a place it is outside: by the sun, or by the clock alone
export function hourAt(date, sun) {
  if (sun && 'up' in sun) return sun.up ? 1 : 4;
  if (!sun) { const h = date.getHours(); return h < 6 || h >= 21 ? 4 : h < 9 ? 0 : h < 17 ? 1 : h < 19 ? 2 : 3; }
  const t = date.getTime(), m = 60e3; return t < sun.rise - 45 * m || t >= sun.set + 60 * m ? 4 : t < sun.rise + 75 * m ? 0 : t < sun.set - 90 * m ? 1 : t < sun.set + 5 * m ? 2 : 3;
}

// a kept forecast: { at, until, samples }
export const skyAt = (kept, ms) => { const i = (kept?.samples ?? []).findLastIndex((s) => s.t <= ms), s = kept?.samples?.[Math.max(i, 0)]; return s && ms < s.t + HOUR && ms > s.t - HOUR ? s : null; };
export const due = (kept, ms) => !kept || (ms >= kept.at + HOUR && ms >= kept.until);

// what scene.js paints. grade = rgb and saturation; sun, glint and sway multiply the place's own; the rest is added
export const NONE = { grade: [1, 1, 1, 1], sun: 1, glint: 1, sway: 1, cloud: 0, fog: 0, wet: 0, rain: 0, snow: 0, storm: 0 };
export function look(s, { strength = 1, calm = false } = {}) {
  if (!s || !strength) return NONE;
  const k = strength, [cloud, rain, snow, fog, wind, storm] = ['cloud', 'rain', 'snow', 'fog', 'wind', 'storm'].map((n) => clamp(s[n]) * k), grey = Math.max(cloud, rain, snow, fog), dark = Math.min(.12, grey * .10 + rain * .04 + storm * .03);
  return { grade: [1 - dark, 1 - dark * .85, 1 - dark * .5, 1 - grey * .36], sun: 1 - grey * .85, glint: 1 - grey * .6, sway: calm ? 1 : 1 + wind * 1.2, cloud, fog, wet: calm ? 0 : rain, rain: calm ? 0 : rain, snow: calm ? 0 : snow, storm: calm ? 0 : storm };
}

// far light inside the clouds: 1.6 s up, 4.4 s down, once in 48 s or more. Never a flash
export function glowAt(t) {
  const n = Math.floor(t / 60), x = t - n * 60 - (n * 7 % 5) * 2.4; if (x <= 0 || x >= 6) return 0;
  const e = x < 1.6 ? x / 1.6 : 1 - (x - 1.6) / 4.4; return e * e * (3 - 2 * e);
}

export const words = (s) => !s ? '' : s.storm ? 'thunder' : s.snow > s.rain ? 'snow' : s.rain ? (s.rain < .5 ? 'light rain' : 'rain') : s.fog ? 'fog' : s.cloud > .8 ? 'cloudy' : s.cloud > .3 ? 'some cloud' : 'clear';

// over the 10 levels of an hour the light drifts up to a third of the way to the next one
export function leaning(hours, h, step) {
  const a = hours[h], b = hours[h + 1], k = step / 9 * .33; if (!b || !k) return a;
  return { ...a, tint: a.tint.map((c, i) => lerp(c, b.tint[i], k)), sat: lerp(a.sat, b.sat, k), stars: lerp(a.stars ?? 0, b.stars ?? 0, k) };
}

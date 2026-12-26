// When to let the store ask for a review, by itself, after a few minutes of play. The store
// decides whether its sheet really shows, so nothing in the game may wait for it or speak of it.
const MIN = 60000, DAY = 1440 * MIN, REVIEW = { play: 5 * MIN, gap: 30 * DAY, year: 3, pause: 20000 };
// every touch of the wheel: the time since the last one counts, unless the player was away
export function played(p, now) { const r = p.review, gap = now - r.at; if (gap > 0 && gap <= REVIEW.pause) r.ms += gap; r.at = now; }
export function reviewDue({ review: { ms, asks } }, now) {
  return ms >= REVIEW.play && !asks.some((t) => now - t < REVIEW.gap) && asks.filter((t) => now - t < 365 * DAY).length < REVIEW.year;
}
export function noteAsk(p, now) { p.review.asks = [...p.review.asks, now].slice(-REVIEW.year); }
export const storePage = (platform, ids) => (platform === 'ios' && ids.ios ? `https://apps.apple.com/app/id${ids.ios}?action=write-review` : platform === 'android' && ids.android ? `https://play.google.com/store/apps/details?id=${ids.android}` : null);

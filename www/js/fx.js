// The swipe ribbon, on its own canvas under the letters. Sleeps when idle.
export function createFx(canvas) {
  const c = canvas.getContext('2d'); let W, H, k, running = false, ribbon = null, fade = [], last = 0;
  const size = () => { k = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; canvas.width = W * k; canvas.height = H * k; };
  addEventListener('resize', size); size();
  const run = () => { if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } };
  function line({ pts, color, width }, a) {
    if (pts.length < 2) return;
    c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(pts[0].x, pts[0].y); for (const p of pts.slice(1)) c.lineTo(p.x, p.y);
    c.globalAlpha = a; c.strokeStyle = color; c.lineWidth = width; c.stroke();
  }
  function frame(ms) {
    const dt = Math.min(ms - last, 50) / 1000; last = ms; c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, W, H);
    fade = fade.filter((f) => (f.a -= dt * 5) > 0); for (const f of fade) line(f, f.a);
    if (ribbon) line(ribbon, 1);
    if (ribbon || fade.length) requestAnimationFrame(frame); else running = false;
  }
  return {
    ribbon(pts, color, width) { ribbon = { pts, color, width }; run(); },
    drop() { if (ribbon) fade.push({ ...ribbon, a: 1 }); ribbon = null; },
  };
}

// Draws the picture a player shares: the day's painting, the outline of the board, and how it went.
const W = 1080, H = 1350, PAD = 80;
const picture = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
export async function drawCard({ name, date, lines, cells, cols, rows }, scene) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), css = getComputedStyle(document.documentElement), color = (k) => css.getPropertyValue(k).trim(), font = getComputedStyle(document.body).fontFamily;
  c.width = W; c.height = H; const art = await picture(scene.art), k = Math.max(W / art.width, H / art.height); await document.fonts.ready;
  g.drawImage(art, (W - art.width * k) / 2, (H - art.height * k) / 2, art.width * k, art.height * k);
  const text = 48 * lines.length + 252, shade = g.createLinearGradient(0, H - text - 260, 0, H); shade.addColorStop(0, 'rgb(11 15 22 / 0)'); shade.addColorStop(.45, 'rgb(11 15 22 / .72)'); shade.addColorStop(1, 'rgb(11 15 22 / .88)'); g.fillStyle = shade; g.fillRect(0, 0, W, H);
  const room = H - text - PAD * 2, s = Math.min((W - PAD * 2) / cols, room / rows, 104), gap = s * .08, x0 = (W - cols * s) / 2, y0 = PAD + (room - rows * s) / 2;
  g.shadowColor = 'rgb(11 15 22 / .4)'; g.shadowBlur = 16; g.shadowOffsetY = 4; g.fillStyle = color('--paper');
  for (const [x, y] of cells) { g.beginPath(); g.roundRect(x0 + x * s + gap / 2, y0 + y * s + gap / 2, s - gap, s - gap, s * .14); g.fill(); }
  g.shadowColor = 'transparent'; g.textBaseline = 'alphabetic'; let y = H - text + 40;
  const line = (t, size, weight, alpha, face = font) => { g.globalAlpha = alpha; g.font = `${weight} ${size}px ${face}`; g.fillText(t, PAD, y); };
  line(date, 40, 400, .84); y += 92; line(name, 80, 500, 1, color('--display')); y += 72; for (const l of lines) { line(l, 36, 400, .92); y += 48; }
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('no picture'))), 'image/jpeg', .9));
}

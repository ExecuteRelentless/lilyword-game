// The look, held to its tokens: one curve, two weights, a few sizes, radii and steps.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
const www = new URL('../www/', import.meta.url), css = readFileSync(new URL('css/style.css', www), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const files = (d) => readdirSync(new URL(d, www), { withFileTypes: true }).flatMap((f) => f.name === 'vendor' ? [] : f.isDirectory() ? files(d + f.name + '/') : f.name.endsWith('.js') ? [d + f.name] : []);
const js = files('js/').map((f) => [f, readFileSync(new URL(f, www), 'utf8')]);
const values = (prop) => [...css.matchAll(new RegExp(`(?:^|[;{\\s])(?:${prop})\\s*:\\s*([^;}]+)`, 'g'))].map((m) => m[1].trim());
const px = (v) => [...v.replace(/env\([^)]*\)/g, '').matchAll(/(-?[\d.]+)px/g)].map((m) => Math.abs(+m[1]));

test('nothing bounces, loops or shines', () => {
  assert.doesNotMatch(css, /--spring|infinite|gradient\([^)]*#fff/);
  assert.doesNotMatch(css, /inset 0 -?[\d.]+px[^;}]*(#fff|255 255 255)/);
  for (const m of [css, ...js.map((f) => f[1])].join('\n').matchAll(/cubic-bezier\(([^)]+)\)/g)) { const [, a, , b] = m[1].split(',').map(Number); assert.ok(a <= 1 && b <= 1 && a >= 0 && b >= 0, 'overshoot ' + m[0]); }
});
test('weights are 400 and 500', () => {
  for (const m of css.replace(/@font-face\s*{[^}]*}/g, '').matchAll(/font(?:-weight)?\s*:\s*(\d{3})\b/g)) assert.ok(['400', '500'].includes(m[1]), m[0]);
});
test('type sizes come from the scale', () => {
  for (const v of [...values('font-size'), ...values('font')]) if (!/var|clamp/.test(v)) for (const n of px(v)) assert.ok([12, 14, 16, 20, 24, 28, 32, 40, 44].includes(n), v);
});
test('radii come from the scale', () => { for (const v of values('border-radius')) for (const n of px(v)) assert.ok([0, 6, 10, 14, 20].includes(n), v); });
test('spacing comes from the scale', () => {
  for (const v of values('padding|padding-\\w+|margin|margin-\\w+|gap|row-gap|column-gap')) for (const n of px(v)) assert.ok([0, 1, 2, 4, 8, 12, 16, 24, 32, 48, 64].includes(n), v);
});
test('copy is plain: no long dashes, no exclamation marks', () => {
  const html = readFileSync(new URL('index.html', www), 'utf8').replace(/<!--[\s\S]*?-->|<!DOCTYPE[^>]*>|<script[\s\S]*?<\/script>/g, '');
  assert.doesNotMatch(html, /—|–|!/);
  for (const [f, s] of js) for (const m of s.replace(/\/\/.*$/gm, '').matchAll(/'((?:[^'\\\n]|\\.)*)'/g)) if (/[a-z] [a-z]/i.test(m[1]) && !/[{}<>=]/.test(m[1])) assert.doesNotMatch(m[1], /[—–]|\w!/, `${f}: ${m[1]}`);
});
test('the faces are Libre Caslon and Cabin, named once, and ship with their licences', () => {
  const faces = [...css.matchAll(/@font-face\s*{[^}]*}/g)].map((m) => m[0]);
  assert.deepEqual(faces.map((f) => f.match(/font-family:\s*([^;]+)/)[1]).sort(), ['Cabin', 'LibreCaslon']);
  assert.deepEqual(readdirSync(new URL('fonts/', www)).sort(), ['OFL-Cabin.txt', 'OFL-LibreCaslon.txt', 'cabin.woff2', 'caslon.woff2']);
  const rest = css.replace(/@font-face\s*{[^}]*}/g, '').replace(/--(display|body):[^;]+;/g, '');
  for (const s of [rest, ...js.map((f) => f[1].replace(/Typefaces:[^<']*/g, ''))]) assert.doesNotMatch(s, /Overlock|LibreCaslon|Cabin|Fraunces|Figtree|Georgia/);
  for (const [, s] of js) assert.doesNotMatch(s, /Fraunces|Figtree/);
});

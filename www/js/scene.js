// The living backdrop. One full-screen WebGL2 pass paints the current place: moving water, light shafts, mist, flowing
// falls and aurora, the hour's colour grade, the dissolve between places, and the glass (letter wheel + board squares)
// that bends and frosts what is behind it. A second pass draws drifting petals, leaves, snow, fireflies or motes, and
// a third the rain or snow of the real weather (sky.js), which also greys the light and fills the open sky.
import { NONE, glowAt } from './sky.js';
const VERT = `#version 300 es
in vec2 a; out vec2 p; void main(){ p = vec2(a.x, 1.-a.y); gl_Position = vec4(a*2.-1., 0, 1); }`;

const FRAG = `#version 300 es
precision highp float;
in vec2 p; out vec4 o;
uniform vec2 uRes; uniform float uT, uMix, uZoom, uDim, uReveal, uImg;
uniform sampler2D uA, uB, uMask;
uniform vec2 uTilt;
uniform vec4 uLine[2]; uniform float uLineEnd[2];   // where the water begins
uniform vec4 uBank[2]; uniform float uBankEnd[2];   // and where it ends again
uniform vec4 uWater[2];   // wave strength, glint, foliage sway, flowing-sky strength
uniform vec4 uSun[2];     // x, y, strength, twinkle of small lights
uniform vec3 uSunC[2];
uniform vec4 uMist[2];    // y, height, strength, unused
uniform vec3 uMistC[2];
uniform vec4 uFall[2];    // x0, x1, y0, y1 of falling water (x1 = 0: none)
uniform vec4 uTint[2];    // rgb, saturation
uniform vec4 uRip[6];     // x, y (px), age, strength
uniform vec4 uWheel;      // x, y, r (px), pressed
uniform vec3 uGlow;
uniform vec4 uSky;       // clouds, rain on the water, fog, storm light
uniform vec4 uTop[2]; uniform vec3 uTopEnd[2];   // where the open sky ends; then: its last point, 1 = painted at night, stars

float hash(vec2 q){ q = fract(q*vec2(123.34, 456.21)); q += dot(q, q+45.32); return fract(q.x*q.y); }
float noise(vec2 q){ vec2 i = floor(q), f = fract(q); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 q){ return noise(q)*.55 + noise(q*2.1+7.3)*.29 + noise(q*4.3+3.1)*.16; }

float along(vec4 L, float end, float x){ float t = clamp(x, 0., 1.)*4.;
  return t < 1. ? mix(L.x, L.y, t) : t < 2. ? mix(L.y, L.z, t-1.) : t < 3. ? mix(L.z, L.w, t-2.) : mix(L.w, end, t-3.); }

vec3 tap(sampler2D s, vec2 uv, float lod){
  if (lod <= 0.) { vec2 t = vec2(textureSize(s, 0)); float a = uRes.x/uRes.y;      // the level is worked out, not left to the GPU: at the rim of the glass its own guess is undefined and leaves notches
    return textureLod(s, uv, max(log2((a < .5625 ? t.y/uRes.y : t.x/uRes.x)/uZoom), 0.)).rgb; }
  vec2 e = exp2(lod)*.75/vec2(uImg, uImg*16./9.);
  return textureLod(s, uv, lod).rgb*.28 + (textureLod(s, uv+e*vec2(1,.4), lod).rgb + textureLod(s, uv-e*vec2(1,.4), lod).rgb
    + textureLod(s, uv+e*vec2(-.4,1), lod).rgb + textureLod(s, uv-e*vec2(-.4,1), lod).rgb)*.18;
}

vec3 place(sampler2D s, int i, vec2 q, float lod){
  float a = uRes.x/uRes.y, ai = .5625;
  vec2 c = q-.5; c /= uZoom;
  vec2 uv = a < ai ? vec2(.5+c.x*a/ai, .5+c.y) : vec2(.5+c.x, .54+c.y*ai/a);
  float sh = along(uLine[i], uLineEnd[i], uv.x), bank = along(uBank[i], uBankEnd[i], uv.x), below = uv.y-sh, near = clamp(below/(1.-sh), 0., 1.);
  uv += uTilt*mix(.25, 1., near)*.012;                                   // nearer things lean further
  float w = smoothstep(.0, .035, below)*smoothstep(.0, .02, bank-uv.y), glint = 0.;
  if (w > 0.) {
    float z = near+.09; vec2 g = vec2((uv.x-.5)/z, 1./z);
    float n1 = noise(g*vec2(5., 7.)+vec2(uT*.35, uT*.9)), n2 = noise(g*vec2(9., 15.)-vec2(uT*.5, -uT*1.3));
    float h = n1*.62+n2*.38-.5;
    uv += vec2(h*.012, (n2-.5)*.017)*w*uWater[i].x*mix(.3, 1., near);
    if (lod <= 0.) {                                                      // thin broken lines of light, small and only in the middle distance
      float g1 = noise(vec2(uv.x*46./(z+.35)+uT*.25, 26./z+uT*1.1)), g2 = noise(vec2(uv.x*17.-uT*.3, 11./z-uT*.8));
      glint = smoothstep(.62, .92, g1*.6+g2*.42)*smoothstep(.62, .06, near)*uWater[i].y*w; }
  }
  float ring = 0.;
  for (int k = 0; k < 6; k++) { vec4 r = uRip[k]; if (r.w <= 0.) continue;   // rings from play spread over the water
    vec2 d = (q*uRes-r.xy)/uRes.x; d.y *= 1.9; float l = length(d), front = r.z*.42;
    float amp = r.w*exp(-r.z*1.5)*smoothstep(.16, 0., abs(l-front))*mix(.25, 1., w);
    float s2 = sin((l-front)*72.)*amp; uv += normalize(d+1e-4)*s2*.013; ring += s2; }
  if (uSky.y > 0. && w > 0. && lod <= 0.) {                               // rain: small rings, one to a cell, each at its own moment
    float z = near+.12; vec2 g = vec2((uv.x-.5)/z*11., 8./z); g.x += hash(vec2(floor(g.y), 4.))*7.; vec2 c0 = floor(g), f = fract(g)-.5; float h = hash(c0+1.3), t = fract(uT*(.55+h*.5)+h*7.);
    float l = length((f-(vec2(hash(c0+3.1), hash(c0+5.7))-.5)*.52)); ring += smoothstep(.10, 0., abs(l-t*.23))*(1.-t)*(1.-t)*step(h, uSky.y*.8)*w*.5*smoothstep(0., .12, near); }
  float edge = smoothstep(.28, .5, abs(uv.x-.5))*(1.-w);                 // leaves at the sides stir in the wind
  uv.x += (noise(vec2(uv.y*9., uT*.55))-.5)*.012*edge*uWater[i].z;
  uv.y += (noise(vec2(uv.x*11., uT*.7))-.5)*.006*edge*uWater[i].z;
  float fl = 0.;
  if (uFall[i].y > 0.) { vec4 f = uFall[i];
    fl = smoothstep(f.x, f.x+.04, uv.x)*smoothstep(f.y, f.y-.04, uv.x)*smoothstep(f.z, f.z+.04, uv.y)*smoothstep(f.w, f.w-.05, uv.y);
    float v = noise(vec2(uv.x*70., uv.y*9.-uT*2.6)); uv += vec2((v-.5)*.006, (v-.5)*.022)*fl; fl *= v; }
  vec3 col = tap(s, clamp(uv, .002, .998), lod);
  float lum = dot(col, vec3(.3, .59, .11));
  col += col*(fl-.0)*.42*step(.001, fl);
  if (uSun[i].w > 0. && lod <= 0.) {                                     // lamps, candles and fireworks flicker
    float spark = max(lum-dot(textureLod(s, uv, 4.).rgb, vec3(.3, .59, .11))-.06, 0.); col += spark*(noise(uv*vec2(70., 110.)+uT*1.3)*2.4-.85)*uSun[i].w*vec3(1., .84, .58); }
  if (uWater[i].w > 0.) {                                                // aurora curtains and stars
    float f = fbm(vec2(uv.x*3.2+uT*.05, uv.y*1.3-uT*.04)); col *= 1.+(f-.45)*1.7*uWater[i].w*smoothstep(.08, .4, lum+.12);
    if (lod <= 0. && w <= 0.) { float star = max(lum-dot(textureLod(s, uv, 3.).rgb, vec3(.3, .59, .11))-.05, 0.); col += star*(noise(uv*60.+uT*1.6)*2.6-.9)*uWater[i].w; } }
  if (uSky.x+uTopEnd[i].z > 0.) {                                          // the open sky: slow clouds, and stars between them at night
    float up = smoothstep(.0, .05, along(uTop[i], uTopEnd[i].x, uv.x)-uv.y);
    if (up > 0.) { up *= max(smoothstep(.55, .75, dot(textureLod(s, uv, 2.).rgb, vec3(.3, .59, .11))), uTopEnd[i].y);   // leaves in front of the sky are dark by day
      float c = uSky.x > 0. ? smoothstep(.62-uSky.x*.46, .92-uSky.x*.30, fbm(vec2(uv.x*2.6-uT*.012, uv.y*6.5+uT*.003)+3.))*uSky.x : 0.;
      col = mix(col, vec3(dot(col, vec3(.3, .59, .11)))*mix(vec3(.60, .63, .69)+.22*fbm(vec2(uv.x*3.4-uT*.02, uv.y*9.)+9.), vec3(.9, 1., 1.15), uTopEnd[i].y), c*up*.88);
      if (uTopEnd[i].z > 0. && lod <= 0.) { vec2 g = uv*vec2(26., 46.), c0 = floor(g); float h = hash(c0+.7);
        float d = length(fract(g)-.5-(vec2(hash(c0+2.3), hash(c0+8.9))-.5)*.7); col += step(.72, h)*smoothstep(.055+.05*fract(h*31.), 0., d)*(.55+.45*sin(uT*(.5+h)+h*90.))*uTopEnd[i].z*up*(1.-c)*vec3(1.1, 1.05, .95)*1.5; } } }
  col += (glint*(.35+lum)+max(ring, 0.)*.5)*uSunC[i]*(lod > 0. ? .4 : 1.);
  if (uSun[i].z > 0.) { vec2 d = (uv-uSun[i].xy)*vec2(1., 1.6); float an = atan(d.y, d.x), l = length(d);
    float r = smoothstep(.25, .85, noise(vec2(an*4.5+uT*.04, uT*.05)))*(.6+.4*noise(vec2(an*11.-uT*.05, 4.+uT*.03)));
    col += uSunC[i]*(r*.62*smoothstep(1.1, .0, l)*smoothstep(.0, .16, l)+.34*exp(-l*3.6))*uSun[i].z; }
  float m = exp(-pow((uv.y-uMist[i].x)/uMist[i].y, 2.))*uMist[i].z;
  if (m > .004) col = mix(col, uMistC[i], clamp(m*smoothstep(.28, .78, fbm(vec2(uv.x*2.6-uT*.022, uv.y*7.+uT*.012))), 0., .85));
  if (uSky.z > 0.) col = mix(col, uMistC[i]*mix(.85, 1., uv.y), uSky.z*(.46-near*.30));
  col *= uTint[i].rgb; lum = dot(col, vec3(.3, .59, .11));
  return max(mix(vec3(lum), col, uTint[i].a), 0.);
}

vec3 world(vec2 q, float lod){
  if (uMix <= 0.) return place(uA, 0, q, lod);
  if (uMix >= 1.) return place(uB, 1, q, lod);
  vec2 c = (q-vec2(.5, .62))*uRes/uRes.y; float f = length(c)*.75+fbm(q*vec2(4., 7.)+uT*.1)*.45, e = uMix*1.65-.15;
  float m = smoothstep(f-.14, f+.14, e), rim = m*(1.-m)*4.;
  vec2 bend = normalize(c+1e-4)*rim*.02;
  return mix(place(uA, 0, q+bend, lod), place(uB, 1, q-bend, lod), m)+rim*.16*uSunC[1];
}

void main(){
  vec2 px = p*uRes; vec3 col;
  vec3 mk = texture(uMask, p).rgb;
  float dist = length((px-uWheel.xy*1.)/uRes.y);
  float on = clamp(uReveal*1.9-length((p-vec2(.5, .36))*vec2(1., uRes.y/uRes.x))*1.0, 0., 1.);
  float R = max(uWheel.z, .001), d = length(px-uWheel.xy)/R; vec2 dir = (px-uWheel.xy)/(d*R+1e-4);
  if (uWheel.z > 1. && d < 1.) {
    float lens = pow(d, 7.);
    vec2 q = (uWheel.xy+dir*d*R*(1.-.42*lens))/uRes;                     // the rim bends the view inward, like a thick lens
    vec3 b = world(q, 3.3), sharp = world(q, 1.2);
    col = mix(b, sharp, smoothstep(.72, 1., d)*.7);
    float dark = 1.-dot(b, vec3(.3, .59, .11)); col = mix(col, mix(b, vec3(1.), .72), clamp(.16+dark*.72, 0., .80)*smoothstep(1.02, .80, d))+.03+.04*uWheel.w;   // the darker the view, the milkier the glass: letters always read
    float rim = smoothstep(1.-5./R*uRes.x/390., 1., d), lit = dot(dir, normalize(vec2(-.55, -.85)));
    col += rim*(.10+.75*pow(max(lit, 0.), 2.)+.32*pow(max(-lit, 0.), 3.));
    col += smoothstep(1., .0, length((px-uWheel.xy)/R-vec2(-.25, -.55)))*.10;
    col += uGlow*uWheel.w*pow(d, 3.)*.10;
    col = mix(world(p, 0.)*.74, col, smoothstep(1., 1.-2.2/R, d));
  } else {
    float t = mk.r*on;
    if (t < .99) col = world(p, 0.)*(1.-mk.b*.34*on);
    if (t > .01) col = mix(col, mix(world(p, 3.6), vec3(1.), .26)+mk.g*.34*on, t);
    if (uWheel.z > 1.) { float lum = dot(col, vec3(.3, .59, .11)); col *= 1.-.46*on*smoothstep(2., 1.1, d)*smoothstep(.32, .8, lum); }   // bright water calms down around the wheel, so the prices beside it read
    if (uWheel.z > 1.) col *= 1.-.26*exp(-max(length(px-uWheel.xy-vec2(0., R*.06))/R-1., 0.)*9.);
  }
  col *= 1.-uDim*.42;
  col *= 1.-.24*smoothstep(.22, .0, p.y)-.10*smoothstep(.55, 1.1, length((p-.5)*vec2(1., 1.05))*1.4);
  col += uSky.w*vec3(.05, .055, .07)*smoothstep(.75, 0., p.y);
  col = col/(1.+max(col-.86, 0.)*.75);                                   // soft shoulder, highlights never clip hard
  o = vec4(col+(hash(px+fract(uT))-.5)/255., 1.);
}`;

const PVERT = `#version 300 es
in vec4 s; uniform float uT, uKind, uWind, uDpr, uAmt; uniform vec2 uRes, uTilt; out vec4 v; out float k;
void main(){
  float z = .35+s.z*s.z*1.15, t = uT*(.6+s.w*.8)+s.w*60.; vec2 q = s.xy; float size = 5., a = 1.;
  if (uKind < 0.5) { q.y -= t*.012*z; q.x += sin(t*.23+s.w*9.)*.05+uWind*.15*z; size = mix(3., 9., s.z); a = .5+.5*sin(t*.9+s.w*20.); a *= .55; }
  else if (uKind < 2.5) { q.y += t*.045*z; q.x += t*.018*z+sin(t*.8+s.w*20.)*.035*z+uWind*z; size = mix(9., 27., s.z); a = .92; }
  else if (uKind < 3.5) { q.y += t*.040*z; q.x += sin(t*.5+s.w*30.)*.03+uWind*.7*z; size = mix(3., 15., s.z*s.z); a = mix(.85, .4, s.z); }
  else if (uKind < 4.5) { q += vec2(sin(t*.31+s.w*40.), cos(t*.27+s.w*23.))*.09; q.y = .42+fract(q.y)*.56; size = mix(8., 20., s.z); a = pow(.5+.5*sin(t*1.5+s.w*50.), 3.); }
  else if (uKind < 5.5) { q.y -= t*.03*z; q.x += sin(t*.4+s.w*17.)*.06; size = mix(3., 8., s.z); a = .30; }
  else { q.y += t*.72*z; q.x += t*.09*z+uWind*z; size = mix(20., 46., s.z); a = mix(.24, .42, s.z); }
  q = fract(q)*1.16-.08+uTilt*.03*z; float e = smoothstep(-.08, .0, q.y)*smoothstep(1.08, 1., q.y);
  gl_Position = vec4(q.x*2.-1., 1.-q.y*2., 0, 1); gl_PointSize = size*uDpr*clamp(uRes.x/uDpr/390., 1., 1.7);
  v = vec4(t*(.7+s.w), s.w*6.28, s.z, a*e*uAmt); k = s.w;
}`;
const PFRAG = `#version 300 es
precision highp float; in vec4 v; in float k; uniform float uKind; uniform vec3 uC1, uC2; out vec4 o;
void main(){
  vec2 q = gl_PointCoord*2.-1.; float a; vec3 c = mix(uC1, uC2, k);
  if (uKind > .5 && uKind < 2.5) {                                      // petals and leaves tumble in 3D
    float r = v.y+v.x*.5, cs = cos(r), sn = sin(r); q = mat2(cs, -sn, sn, cs)*q;
    float f = cos(v.x*1.3); q.y /= max(abs(f), .16); float soft = mix(.10, .42, smoothstep(.7, 1., v.z));
    float d = uKind < 1.5 ? length(q*vec2(1.05, 1.55)+vec2(0., .22*q.x*q.x))-.05*smoothstep(.0, 1., q.x) : abs(q.y)*1.9+q.x*q.x*1.05+.08*sin(q.x*16.)*step(.1, abs(q.y));
    a = smoothstep(.92, .92-soft, d); c *= .80+.28*f+.16*q.x; if (uKind > 1.5) c *= 1.-.28*smoothstep(.10, .0, abs(q.y));
    a *= v.a*mix(1., .62, smoothstep(.75, 1., v.z)); o = vec4(c*a, a);
  } else if (uKind > 5.5) { a = smoothstep(.055, .0, abs(q.x-q.y*.14))*smoothstep(1., .1, abs(q.y))*v.a; o = vec4(c*a, a*.4); }
  else { float l = length(q); a = uKind > 3.5 && uKind < 4.5 ? smoothstep(.22, .0, l)+.42*pow(max(1.-l, 0.), 2.5) : pow(max(1.-l, 0.), 1.5);
    a *= v.a; o = vec4(c*a, uKind > 2.5 && uKind < 3.5 ? a : 0.); }
}`;

const NO_BANK = [2, 2, 2, 2, 2], NO_SKY = [-1, -1, -1, -1, -1], RAIN = 6, SNOW = 3, WHITE = [.93, .96, 1];
const lerp = (a, b, t) => a + (b - a) * t;
const inOut = (t) => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
const out = (t) => 1 - (1 - t) ** 4;

export function createScene(canvas, { calm = false } = {}) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => location.reload());   // every move is already saved
  const program = (vs, fs) => {
    const pr = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(pr, s);
    }
    gl.linkProgram(pr); const u = {};
    for (let i = 0; i < gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(pr, i).name; u[n.replace('[0]', '')] = gl.getUniformLocation(pr, n); }
    return { pr, u };
  };
  const main = program(VERT, FRAG), dust = program(PVERT, PFRAG);
  const vao = (pr, name, data, n) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); const l = gl.getAttribLocation(pr, name); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 0, 0); return v; };
  const quad = vao(main.pr, 'a', [0, 0, 2, 0, 0, 2], 2);
  const COUNT = 160, specks = vao(dust.pr, 's', Array.from({ length: COUNT * 4 }, Math.random), 4);

  const texture = (mips) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
  const blank = texture(false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
  const mask = texture(false), maskCv = document.createElement('canvas'), mc = maskCv.getContext('2d');
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
  let imgW = 1440;
  async function loadPlace(place) {
    const img = new Image(); img.src = place.art; await img.decode(); imgW = img.naturalWidth;
    const t = texture(true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
    return t;
  }

  const full = Math.min(devicePixelRatio || 1, 1.75); let W = 1, H = 1, scale = full;
  const start = performance.now(), now = () => (performance.now() - start) / 1000;
  const tweens = new Map(), val = { zoom: 1.12, dim: 0, reveal: 0, wheel: 0, press: 0, grade: 1, mix: 0, sky: 1 };
  // every animated number runs through here; starting a new move picks up from where the last one is
  function to(name, target, ms, ease = out, done) { if (calm && name === 'zoom') return; tweens.set(name, { from: val[name], target, t0: performance.now(), ms, ease, done }); }
  let A = null, B = null, tint = [1, 1, 1, 1, 0], tintFrom = tint, tintTo = tint, tintB = tint;
  let ripples = [], tilt = [0, 0], tiltTo = [0, 0], wheel = { x: 0, y: 0, r: 0 }, wind = 0, glow = [1, 1, 1], ticket = 0, lastInput = 0, steered = 0;

  const gradeOf = (place, hour) => { const k = place.night ? .3 : 1; return [...hour.tint.map((c) => lerp(1, c, k)), lerp(1, hour.sat, k) * (place.sat ?? 1), place.night ? 0 : hour.stars ?? 0]; };   // 5th: stars, painted places of the night have their own
  // the weather is one list of numbers that drifts to its next value like everything else
  const flat = (l) => [...l.grade, l.sun, l.glint, l.sway, l.cloud, l.fog, l.wet, l.rain, l.snow, l.storm]; let air = flat(NONE), airFrom = air, airTo = air;
  const QUIET = 40, nextRing = () => performance.now() + (QUIET + Math.random() * 50) * 1000; let ringAt = nextRing();
  function finishMix() { if (!B) return; gl.deleteTexture(A.tex); A = B; B = null; val.mix = 0; tweens.delete('mix'); tint = tintFrom = tintTo = tintB; val.grade = 1; }

  function resize() {
    W = innerWidth; H = innerHeight; canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
  }
  const vec = (pick, n) => { const a = pick(A.place), b = pick((B ?? A).place); return new Float32Array([...a, ...b].slice(0, n * 2)); };

  let frames = 0, slowSum = 0, last = 0, skip = false, was = 0, settled = false;
  function frame(ms) {
    requestAnimationFrame(frame);
    if (!A || document.hidden) { last = ms; return; }
    const dt = Math.min(ms - last, 100); 
    const idle = ms - lastInput > 15000 && !tweens.size && !ripples.length;
    if (idle && (skip = !skip)) return;                                 // half rate when nobody is touching it: cooler phone
    last = ms;
    if (!idle && dt < 100) { slowSum += dt; if (++frames === 50) { const avg = slowSum / 50; frames = slowSum = 0; 
      // slow phone: draw fewer pixels. If that did not help (Low Power Mode caps the rate), give the pixels back and stop.
      if (was && avg > was * .9) { scale = full; was = 0; settled = true; resize(); } else if (!settled && avg > 21 && scale > .8) { was = avg; scale = Math.max(.8, scale * .82); resize(); } else was = 0; } }
    for (const [k, w] of tweens) { const t = Math.min(1, (ms - w.t0) / w.ms); val[k] = lerp(w.from, w.target, w.ease(Math.max(0, t))); if (t >= 1) { tweens.delete(k); w.done?.(); } }
    const T = calm ? now() * .25 : now(), s = scale;
    tint = tintFrom.map((c, i) => lerp(c, tintTo[i], val.grade)); air = airFrom.map((c, i) => lerp(c, airTo[i], val.sky));
    const [r1, g1, b1, sat, sunny, shine, sway, cloud, fog, wet, rain, snow, storm] = air, gust = calm ? 0 : Math.max(0, Math.sin(T * .13) * .6 + Math.sin(T * .047 + 1) * .6 - .25), slow = scale < full * .9;   // now and then a gust: leaves stir and everything adrift moves with them
    if (!calm && ms > ringAt) { ringAt = nextRing(); const q = (B ?? A).place, y0 = Math.max(...q.shore) + .05, y1 = Math.min(.97, ...(q.bank ?? NO_BANK)); if (y1 > y0) ripples.push({ x: W * (.15 + Math.random() * .7), y: H * lerp(y0, y1, Math.random()), k: .4, t: now() }); }   // a fish, once a minute or so
    if (!calm && ms > steered) tiltTo = [Math.sin(T * .21) * .8, Math.cos(T * .16) * .5];                // a slow breath of camera drift
    tilt = tilt.map((v, i) => v + (tiltTo[i] - v) * Math.min(1, dt * .003)); wind += dt * .00001 * (sway + gust * 2 + Math.sin(T * .3) + Math.sin(T * .11) * .8);
    ripples = ripples.filter((r) => now() - r.t < 3.2);
    gl.viewport(0, 0, canvas.width, canvas.height); gl.disable(gl.BLEND);
    const { pr, u } = main; gl.useProgram(pr); gl.bindVertexArray(quad);
    [[A.tex, u.uA], [(B ?? A).tex, u.uB], [mask, u.uMask]].forEach(([t, l], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(l, i); });
    gl.uniform2f(u.uRes, canvas.width, canvas.height); gl.uniform1f(u.uT, T); gl.uniform1f(u.uMix, B ? val.mix : 0); gl.uniform1f(u.uImg, imgW);
    gl.uniform1f(u.uZoom, val.zoom + (calm ? 0 : Math.sin(T * .07) * .012)); gl.uniform1f(u.uDim, val.dim); gl.uniform1f(u.uReveal, val.reveal); gl.uniform2f(u.uTilt, ...tilt);
    gl.uniform4fv(u.uLine, vec((q) => q.shore.slice(0, 4), 4)); gl.uniform1fv(u.uLineEnd, vec((q) => [q.shore[4]], 1));
    gl.uniform4fv(u.uBank, vec((q) => (q.bank ?? NO_BANK).slice(0, 4), 4)); gl.uniform1fv(u.uBankEnd, vec((q) => [(q.bank ?? NO_BANK)[4]], 1));
    gl.uniform4fv(u.uWater, vec(({ water: [a, b, c, d] }) => [a, b * shine, c * sway * (1 + gust * .8), d * (1 - cloud * .6)], 4)); gl.uniform4fv(u.uSun, vec((q) => [q.sun[0], q.sun[1], q.sun[2] * sunny, q.lights ?? 0], 4)); gl.uniform3fv(u.uSunC, vec((q) => q.light, 3));
    gl.uniform4fv(u.uMist, vec((q) => [...q.mist, 0], 4)); gl.uniform3fv(u.uMistC, vec((q) => q.mistColor, 3)); gl.uniform4fv(u.uFall, vec((q) => q.fall ?? [0, 0, 0, 0], 4));
    gl.uniform4fv(u.uTint, new Float32Array([tint, tintB].flatMap((t) => [t[0] * r1, t[1] * g1, t[2] * b1, t[3] * sat])));
    gl.uniform4f(u.uSky, cloud, slow ? 0 : wet, fog, storm * glowAt(T)); gl.uniform4fv(u.uTop, vec((q) => (q.skyline ?? NO_SKY).slice(0, 4), 4));
    const top = (q, t) => [(q.skyline ?? NO_SKY)[4], q.night ? 1 : 0, q.skyline ? t[4] * (1 - cloud * .85) : 0]; gl.uniform3fv(u.uTopEnd, new Float32Array([...top(A.place, tint), ...top((B ?? A).place, B ? tintB : tint)]));
    const rip = new Float32Array(24); ripples.slice(-6).forEach((r, i) => rip.set([r.x * s, r.y * s, now() - r.t, r.k], i * 4)); gl.uniform4fv(u.uRip, rip);
    gl.uniform4f(u.uWheel, wheel.x * s, wheel.y * s, wheel.r * s * val.wheel, val.press); gl.uniform3f(u.uGlow, ...glow);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const q = B && val.mix > .5 ? B.place : A.place, d = dust.u; gl.useProgram(dust.pr); gl.bindVertexArray(specks);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform1f(d.uT, T); gl.uniform1f(d.uKind, q.air.kind); gl.uniform1f(d.uWind, wind); gl.uniform1f(d.uDpr, s); gl.uniform2f(d.uRes, canvas.width, canvas.height); gl.uniform2f(d.uTilt, ...tilt);
    gl.uniform1f(d.uAmt, (B ? Math.abs(val.mix * 2 - 1) : 1) * (1 - Math.max(rain, snow) * .75)); gl.uniform3f(d.uC1, ...q.air.a); gl.uniform3f(d.uC2, ...q.air.b);
    gl.drawArrays(gl.POINTS, 0, q.air.n);
    for (const [kind, much] of [[RAIN, rain], [SNOW, snow]]) if (much > .01) {
      gl.uniform1f(d.uKind, kind); gl.uniform1f(d.uAmt, Math.min(1, much * 2) * (kind === SNOW ? 1.5 : 1)); gl.uniform3f(d.uC1, ...WHITE); gl.uniform3f(d.uC2, 1, 1, 1); gl.drawArrays(gl.POINTS, 0, Math.round(COUNT * (.35 + much * .65) * (slow ? .5 : 1))); }
  }
  addEventListener('resize', resize); resize(); requestAnimationFrame(frame);
  document.addEventListener('visibilitychange', () => { settled = false; was = frames = slowSum = 0; });
  addEventListener('pointermove', (e) => { lastInput = performance.now(); if (e.pointerType === 'mouse' && !calm) steered = performance.now() + 4000, tiltTo = [(e.clientX / W - .5) * 1.6, (e.clientY / H - .5) * 1.2]; }, { passive: true });
  addEventListener('pointerdown', () => { lastInput = performance.now(); }, { passive: true });

  return {
    // paint a place at an hour: dissolve when the place changes, drift the light when only the hour does
    async show(place, hour, { instant = false } = {}) {
      const my = ++ticket, g = gradeOf(place, hour); lastInput = performance.now();
      finishMix();
      if (A?.place === place) { tintFrom = [...tint]; tintTo = g; val.grade = instant ? 1 : 0; if (!instant) to('grade', 1, 2600, inOut); return; }
      const tex = await loadPlace(place);
      if (my !== ticket) { gl.deleteTexture(tex); return; }
      if (!A || instant) { if (A) gl.deleteTexture(A.tex); A = { tex, place }; tint = tintFrom = tintTo = g; val.grade = 1; return; }
      B = { tex, place }; tintB = g; val.mix = 0; lastInput = performance.now();
      await new Promise((done) => { to('mix', 1, calm ? 700 : 2400, inOut, () => { finishMix(); done(); }); });
    },
    // the weather: a look from sky.js
    sky(l, ms = 4000) { const to_ = flat(l); if (to_.every((v, i) => v === airTo[i])) return; airFrom = [...air]; airTo = to_; val.sky = ms ? 0 : 1; if (ms) to('sky', 1, ms, inOut); else { tweens.delete('sky'); air = airTo; } },
    // the frosted squares of the board, in CSS pixels
    board(rects, radius) {
      const k = Math.min(devicePixelRatio || 1, 2); maskCv.width = W * k; maskCv.height = H * k; mc.setTransform(k, 0, 0, k, 0, 0);
      mc.fillStyle = '#000'; mc.fillRect(0, 0, W, H); mc.globalCompositeOperation = 'lighter';
      const path = (r, i) => { mc.beginPath(); mc.roundRect(r.x + i, r.y + i, r.s - i * 2, r.s - i * 2, radius - i); };
      mc.shadowColor = '#00f'; mc.shadowBlur = 14 * k; mc.shadowOffsetX = 5000 * k; mc.shadowOffsetY = 5 * k; mc.fillStyle = '#00f';
      for (const r of rects) { path({ ...r, x: r.x - 5000 }, 0); mc.fill(); }
      mc.shadowColor = 'transparent';
      for (const r of rects) { path(r, 0); mc.fillStyle = '#f00'; mc.fill(); const g = mc.createLinearGradient(0, r.y, 0, r.y + r.s); g.addColorStop(0, '#0f0'); g.addColorStop(.4, '#010'); g.addColorStop(1, '#050'); path(r, .75); mc.strokeStyle = g; mc.lineWidth = 1.5; mc.stroke(); }
      mc.globalCompositeOperation = 'source-over'; gl.bindTexture(gl.TEXTURE_2D, mask); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, maskCv);
    },
    wheel(w) { wheel = w; },
    glow(c) { glow = c; },
    reveal(on, ms = on ? 1100 : 600) { to('reveal', on ? 1 : 0, ms, on ? inOut : out); to('wheel', on ? 1 : 0, on ? 700 : 450, out); to('zoom', on ? 1.12 : 1.035, on ? 1600 : 3200, inOut); },
    press(on) { to('press', on ? 1 : 0, on ? 160 : 420); },
    dim(on) { to('dim', on ? 1 : 0, 400); },
    ripple(x, y, k = 1) { if (!calm) { ripples.push({ x, y, k, t: now() }); lastInput = performance.now(); } },
    tilt(x, y) { if (!calm) { tiltTo = [x, y]; steered = performance.now() + 1000; } },
    calm(v) { calm = v; if (v) tiltTo = [0, 0]; },
    get stats() { return { scale, A: A?.place.id, mix: val.mix, sky: airTo.every((v, i) => v === flat(NONE)[i]) ? null : airTo }; },
  };
}

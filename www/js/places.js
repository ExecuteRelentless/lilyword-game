// The 12 places and 5 hours of the journey, and the 12 holiday scenes. Numbers are fractions of the painting (0 = top/left, 1 = bottom/right).
//   shore  waterline height at 5 points from left to right (1.2 = no water)
//   skyline  where the open sky ends, at the same 5 points; clouds and stars stay above it, and only on the bright parts
//   water  [wave strength, glint, foliage sway, flowing sky]   sun [x, y, strength]   light = its colour
//   bank   where the water ends again below, at the same 5 points (none = the water runs off the picture)
//   lights how much small lights twinkle
//   mist   [height, thickness, strength]   fall = falling water [x0, x1, y0, y1]
//   air    what drifts: 0 motes, 1 petals, 2 leaves, 3 snow, 4 fireflies, 5 spray; n = how many; a, b = colours
//   ink    letter colour on found tiles, accent = swipe trail and lit letters
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const MOTES = 0, PETALS = 1, LEAVES = 2, SNOW = 3, FIREFLIES = 4, SPRAY = 5;
const air = (kind, n, a, b) => ({ kind, n, a: rgb(a), b: rgb(b) });

const withArt = (p) => ({ ...p, art: `art/${p.id}.webp`, thumb: `art/${p.id}-s.webp` });

export const HOURS = [
  { name: 'First light', tint: [1.04, .98, 1.03], sat: 1.10 },
  { name: 'Morning', tint: [1.05, 1.05, 1.03], sat: 1.16 },
  { name: 'Golden hour', tint: [1.09, 1.0, .89], sat: 1.14 },
  { name: 'Dusk', tint: [.86, .76, .98], sat: 1.14 },
  { name: 'Moonlight', tint: [.46, .60, .92], sat: .82, stars: 1 },
];

export const PLACES = [
  { id: '01-stillmere', name: 'Stillmere', sat: 1.12, shore: [.525, .512, .508, .512, .525], skyline: [.25, .30, .34, .33, .26], water: [1, .5, .5, 0], sun: [.62, .28, .22], light: rgb('#ffd9c4'), mist: [.50, .06, .8], mistColor: rgb('#e6e3ee'), air: air(MOTES, 34, '#ffe9d6', '#ffffff'), ink: '#2c4263', accent: '#4f7fc4', root: 0 },
  { id: '02-lavender', name: 'Violet Hills', sat: 1.12, shore: [.85, .79, .74, .77, .84], skyline: [.39, .40, .40, .40, .38], water: [.8, .5, 0, 0], sun: [1.0, .30, .40], light: rgb('#ffd59a'), mist: [.44, .05, .7], mistColor: rgb('#ffe2bd'), air: air(MOTES, 44, '#ffe2a8', '#fff4d8'), ink: '#4c3568', accent: '#8a5cc0', root: 2 },
  { id: '03-blossom', name: 'Petal River', sat: 1.06, shore: [.685, .61, .57, .58, .655], skyline: [.18, .20, .33, .29, .26], water: [.9, .45, 1, 0], sun: [.5, .30, .15], light: rgb('#fff0ea'), mist: [.50, .06, .6], mistColor: rgb('#fbeef0'), air: air(PETALS, 34, '#ffc3d6', '#fff0f4'), ink: '#7a2f4e', accent: '#e0719a', root: 5 },
  { id: '04-lagoon', name: 'Glass Lagoon', shore: [.515, .50, .50, .50, .51], skyline: [.29, .38, .36, .30, .23], water: [1, 1, .8, 0], sun: [.7, .04, .20], light: rgb('#ffffff'), mist: [.48, .04, .3], mistColor: rgb('#eaf7fb'), air: air(MOTES, 22, '#ffffff', '#e2ffff'), ink: '#0d5566', accent: '#13a0b0', root: 7 },
  { id: '05-amberwood', name: 'Amberwood', shore: [.725, .68, .65, .66, .69], skyline: [.36, .36, .37, .36, .36], water: [.8, .4, .8, 0], sun: [.62, .22, .42], light: rgb('#ffd38a'), mist: [.52, .08, .6], mistColor: rgb('#ffe0b0'), air: air(LEAVES, 26, '#e8792b', '#f2b63d'), ink: '#75330f', accent: '#d9691e', root: 9 },
  { id: '06-veilfalls', name: 'Veil Falls', shore: [.765, .745, .695, .705, .71], skyline: [.05, .16, .20, .14, .05], water: [1.1, .5, .7, 0], sun: [.5, .0, .40], light: rgb('#e8ffe0'), mist: [.62, .09, .9], mistColor: rgb('#e4f3ea'), fall: [.45, .59, .34, .69], air: air(SPRAY, 70, '#ffffff', '#dff8ee'), ink: '#17503c', accent: '#2f9a6f', root: 4 },
  { id: '07-redcanyon', name: 'Ember Canyon', shore: [.70, .665, .64, .57, .56], skyline: [.30, .32, .33, .32, .31], water: [.9, .5, 0, 0], sun: [.62, .33, .28], light: rgb('#ffb679'), mist: [.50, .05, .4], mistColor: rgb('#ffcfa8'), air: air(MOTES, 40, '#ffb36b', '#ffe0b8'), ink: '#7c2c14', accent: '#dc5a2c', root: 2 },
  { id: '08-aurora', name: 'Aurora Fjord', night: true, shore: [.655, .655, .655, .655, .655], skyline: [.44, .50, .55, .50, .44], water: [.8, .35, 0, 1], sun: [.5, .2, 0], light: rgb('#a8ffdc'), mist: [.56, .05, .4], mistColor: rgb('#5fa89a'), air: air(SNOW, 60, '#ffffff', '#dcecff'), ink: '#1d3a5c', accent: '#2fb98f', root: 9 },
  { id: '09-bamboo', name: 'Jade Hollow', shore: [.785, .74, .675, .72, .765], skyline: [0, .10, .30, .20, 0], water: [.8, .35, 1, 0], sun: [.5, .25, .32], light: rgb('#f2ffd9'), mist: [.50, .12, .8], mistColor: rgb('#eaf3dc'), air: air(LEAVES, 14, '#8fae4b', '#c6d889'), ink: '#2f4a1f', accent: '#6d9a36', root: 7 },
  { id: '10-whitecoast', name: 'Coral Coast', shore: [.60, .59, .565, .52, .52], skyline: [.38, .39, .44, .47, .48], water: [1.1, .7, .8, 0], sun: [.85, .47, .40], light: rgb('#ffc58f'), mist: [.54, .03, .3], mistColor: rgb('#ffd9c0'), air: air(PETALS, 14, '#ec4f8f', '#ff8fb8'), ink: '#7b2f47', accent: '#e8655a', root: 0 },
  { id: '11-glowbay', name: 'Glow Bay', night: true, shore: [.75, .57, .545, .545, .54], skyline: [.46, .48, .49, .49, .49], water: [.8, .25, 0, .7], sun: [.5, .3, 0], light: rgb('#7fe9ff'), mist: [.55, .04, .3], mistColor: rgb('#2f6a8c'), air: air(FIREFLIES, 40, '#7df3ff', '#c4fff4'), ink: '#143a5e', accent: '#1fa3cf', root: 4 },
  { id: '12-highmeadow', name: 'High Meadow', shore: [.745, .70, .69, .70, .73], skyline: [.40, .37, .355, .38, .40], water: [.4, .4, .5, 0], sun: [.85, .08, .25], light: rgb('#fff6da'), mist: [.44, .05, .4], mistColor: rgb('#eef4fb'), air: air(MOTES, 44, '#fff3b8', '#ffffff'), ink: '#2d4a68', accent: '#d9503f', root: 5 },
].map(withArt);

// holiday scenes keep the light they were painted in
export const HOLIDAY_HOUR = { name: '', tint: [1, 1, 1], sat: 1.06 };
export const HOLIDAY_SCENES = Object.fromEntries([
  { id: 'h01-newyear', shore: [.64, .64, .64, .64, .64], bank: [.79, .805, .825, .85, .86], water: [.8, .5, 0, 0], sun: [.5, .16, 0], light: rgb('#ffe2ac'), lights: 1, mist: [.62, .03, .3], mistColor: rgb('#4a5f86'), air: air(SNOW, 44, '#ffffff', '#ffe9c4'), ink: '#1d3358', accent: '#a87a2c', root: 7 },
  { id: 'h02-lunar', shore: [.60, .585, .575, .585, .60], water: [.9, .4, .6, 0], sun: [.5, .3, 0], light: rgb('#ffb08a'), lights: .5, mist: [.53, .07, .7], mistColor: rgb('#9aa3cc'), air: air(PETALS, 26, '#ffb9cc', '#fff0f4'), ink: '#6f1f26', accent: '#c8372e', root: 4 },
  { id: 'h03-valentine', shore: [.84, .68, .565, .65, .81], water: [.7, .35, .7, 0], sun: [.5, .30, .22], light: rgb('#ffd2bd'), mist: [.44, .05, .4], mistColor: rgb('#ffdccd'), air: air(PETALS, 30, '#f58ea6', '#ffe0e4'), ink: '#7b2440', accent: '#c2466b', root: 5 },
  { id: 'h04-clover', shore: [.655, .655, .655, .665, .655], bank: [.69, .84, .895, .87, .83], water: [.8, .4, .4, 0], sun: [.55, .12, .22], light: rgb('#f4ffe8'), mist: [.44, .05, .6], mistColor: rgb('#e9f1ec'), air: air(MOTES, 26, '#f2ffe0', '#ffffff'), ink: '#1d4a2c', accent: '#2f8048', root: 7 },
  { id: 'h05-spring', shore: [.79, .745, .69, .605, .60], bank: [2, 2, 1, .82, .69], water: [.7, .4, .8, 0], sun: [.75, .30, .28], light: rgb('#fff3cf'), mist: [.50, .04, .5], mistColor: rgb('#f3f1ea'), air: air(PETALS, 28, '#fff1f3', '#ffd5e0'), ink: '#5a3b78', accent: '#9560b4', root: 2 },
  { id: 'h06-crescent', shore: [.71, .62, .575, .615, .71], bank: [.905, .905, .905, .905, .905], water: [.6, .3, 0, 0], sun: [.61, .16, 0], light: rgb('#ffd59a'), lights: .7, mist: [.54, .03, .3], mistColor: rgb('#54607e'), air: air(MOTES, 34, '#ffd59a', '#fff0d0'), ink: '#1f4350', accent: '#2f7d84', root: 9 },
  { id: 'h07-summer', shore: [.78, .77, .76, .61, .615], water: [.9, .45, .5, 0], sun: [.5, .15, 0], light: rgb('#ffcf9e'), lights: 1, mist: [.57, .04, .5], mistColor: rgb('#a78fb2'), air: air(FIREFLIES, 30, '#ffe08a', '#fff4c8'), ink: '#472a52', accent: '#b9474f', root: 0 },
  { id: 'h08-halloween', shore: [.84, .77, .66, .645, .66], water: [.7, .35, .8, 0], sun: [.66, .46, .22], light: rgb('#ffb066'), lights: .5, mist: [.56, .08, .9], mistColor: rgb('#8a78b4'), air: air(LEAVES, 16, '#a85a24', '#d98a3a'), ink: '#3a2358', accent: '#bf5a16', root: 9 },
  { id: 'h09-diwali', shore: [.775, .645, .51, .545, .63], water: [.7, .4, 0, 0], sun: [.5, .4, 0], light: rgb('#ffc36a'), lights: 1, mist: [.48, .05, .5], mistColor: rgb('#4a4658'), air: air(MOTES, 44, '#ffc36a', '#ffe6b0'), ink: '#6a2a12', accent: '#b8611a', root: 2 },
  { id: 'h10-harvest', shore: [.65, .65, .66, .745, .82], water: [.7, .4, .5, 0], sun: [.6, .26, .36], light: rgb('#ffe0a4'), mist: [.40, .06, .6], mistColor: rgb('#ffe3b8'), air: air(LEAVES, 16, '#d08a34', '#efc263'), ink: '#6b3a12', accent: '#b4661c', root: 5 },
  { id: 'h11-hanukkah', shore: [.80, .775, .71, .69, .66], bank: [.86, .98, .87, .74, .675], water: [.4, .35, 0, 0], sun: [.5, .3, 0], light: rgb('#ffd79a'), lights: .8, mist: [.36, .05, .4], mistColor: rgb('#8fa6cc'), air: air(SNOW, 40, '#ffffff', '#dfe9ff'), ink: '#1d3a68', accent: '#2f66ad', root: 4 },
  { id: 'h12-christmas', shore: [.80, .775, .725, .64, .635], bank: [.885, .93, 1.2, 2, 2], water: [.8, .4, .3, 0], sun: [.31, .50, .10], light: rgb('#ffdf9e'), lights: 1, mist: [.56, .05, .5], mistColor: rgb('#7f9cc4'), air: air(SNOW, 70, '#ffffff', '#e3eeff'), ink: '#1b3a5e', accent: '#b23a36', root: 5 },
].map((p) => [p.id.slice(4), withArt(p)]));

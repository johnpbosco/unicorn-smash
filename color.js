/* Unicorn Smash -- color.js
   The coloring book. A picker of line-art pages (37 drawn here, plus
   "Color MY pony", made from any pony in the stable), a canvas with
   tap-to-fill, crayons, magic brushes, stamps and stickers, a gallery,
   and rewards. Registers US.addView({id:'color'}).

   How the canvas works
   - Every page is an SVG of white shapes with ink outlines (painter's order
     hides what is behind). It is rasterised once at R x R; the white turns
     transparent and the ink stays, so the LINE layer sits over the PAINT
     layer and every fill and stroke lands underneath the lines.
   - The same raster gives a WALL mask (ink pixels). Fill floods the
     non-wall pixels of a slightly DILATED wall mask (so a small gap does
     not leak), then grows back under the lines by the same radius.
   - Fill animates: the region's pixels are bucketed by distance from the
     tap and revealed ring by ring, with a light wave front.
   - Undo keeps only the changed rectangle of each action.
   - "Color MY pony" renders the pony a second time in flat ID colours;
     each part's pixels vote on the colour she painted, and the result can
     be saved back onto the real pony with US.stable.update. */
(function () {
'use strict';
const US = window.US, $ = US.$, esc = US.esc;
const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const INK = '#4a3566', INK_RGB = [0x4a, 0x35, 0x66];
const TAU = Math.PI * 2, D2R = Math.PI / 180;
const f = v => Math.round(v * 10) / 10;

/* ============================================================ state */
function CS() {
  const s = US.state;
  if (!s.color || typeof s.color !== 'object') s.color = {};
  const c = s.color;
  if (!Array.isArray(c.gallery)) c.gallery = [];
  if (!Array.isArray(c.open)) c.open = [];
  if (!Array.isArray(c.done)) c.done = [];
  if (typeof c.pics !== 'number') c.pics = 0;
  if (!c.got || typeof c.got !== 'object') c.got = {};
  return c;
}
const GALLERY_MAX = 30, GALLERY_BYTES = 1400000, THUMB = 320;

/* ============================================================ colour helpers */
function hex2rgb(h) { h = String(h).replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function rgb2hex(r, g, b) { return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join(''); }
function lut(stops, n) {
  n = n || 256; const c = stops.map(hex2rgb), out = new Uint8Array(n * 3);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1) * (c.length - 1), k = Math.min(c.length - 2, Math.floor(t)), u = t - k;
    for (let j = 0; j < 3; j++) out[i * 3 + j] = c[k][j] + (c[k + 1][j] - c[k][j]) * u;
  }
  return out;
}
const LUT = {
  rainbow: lut(['#ff6f9f', '#ffa94d', '#ffe066', '#7be08f', '#5fc8ff', '#9d7bff', '#ff7fd0']),
  gold: lut(['#fff3b8', '#ffd84d', '#f0b020', '#ffe68a', '#e09a12', '#fff1a6']),
  galaxy: lut(['#8b5ce6', '#5a34a8', '#35206e', '#22144d']),
};

/* ============================================================ palette */
const COLORS = [
  ['#ff4f5e', 'Red'], ['#ff9a3c', 'Orange'], ['#ffd93d', 'Yellow'], ['#b5e655', 'Lime green'], ['#3cc88e', 'Green'], ['#2ec8c8', 'Teal'], ['#5fb4ff', 'Sky blue'], ['#3d6bff', 'Blue'], ['#9a5cff', 'Purple'],
  ['#ff7eb6', 'Pink'], ['#ffc9a8', 'Peach'], ['#fff3a0', 'Light yellow'], ['#9ff0cf', 'Mint'], ['#bfe6ff', 'Baby blue'], ['#e6d4ff', 'Lavender'], ['#ffd0e6', 'Light pink'], ['#c9a6ff', 'Lilac'], ['#e25cff', 'Magenta'],
  ['#a0673c', 'Brown'], ['#e0b07a', 'Tan'], ['#2e8b57', 'Dark green'], ['#a9a3b8', 'Gray'], ['#3a2f4a', 'Black'], ['#ffffff', 'White'],
];
const SPECIALS = [
  { id: 'rainbow', name: 'Rainbow', code: 1, css: 'conic-gradient(#ff6f9f,#ffa94d,#ffe066,#7be08f,#5fc8ff,#9d7bff,#ff6f9f)' },
  { id: 'gold', name: 'Gold', code: 2, css: 'linear-gradient(135deg,#fff3b8,#ffd84d 35%,#e09a12 60%,#ffe68a 80%,#f0b020)', pics: 2 },
  { id: 'galaxy', name: 'Galaxy', code: 3, css: 'radial-gradient(circle at 35% 30%,#fff 0 3%,transparent 4%),radial-gradient(circle at 70% 65%,#fff 0 2.5%,transparent 3.5%),radial-gradient(circle at 60% 25%,#ffd0f0 0 2%,transparent 3%),radial-gradient(circle,#8b5ce6,#35206e 70%,#22144d)', pics: 4 },
];
const SPEC_BY_CODE = { 1: 'rainbow', 2: 'gold', 3: 'galaxy' };
const specialOwned = s => !s.pics || CS().pics >= s.pics;

/* ============================================================ SVG drawing kit (line art) */
/* transform every "x,y" pair of a path written in unit space */
function T(d, tx, ty, s, rot) {
  const c = Math.cos((rot || 0) * D2R), sn = Math.sin((rot || 0) * D2R);
  return d.replace(/(-?\d*\.?\d+),(-?\d*\.?\d+)/g, (m, a, b) => { const x = +a * s, y = +b * s; return f(tx + x * c - y * sn) + ',' + f(ty + x * sn + y * c); });
}
const P = (d, a) => `<path d="${d}"${a ? ' ' + a : ''}/>`;
const Ci = (x, y, r, a) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}"${a ? ' ' + a : ''}/>`;
const El = (x, y, rx, ry, rot, a) => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}"${rot ? ` transform="rotate(${f(rot)} ${f(x)} ${f(y)})"` : ''}${a ? ' ' + a : ''}/>`;
const IF = `fill="${INK}" stroke="none"`, NF = 'fill="none"';
const Rp = (x0, y0, x1, y1) => `M${x0},${y0} L${x1},${y0} L${x1},${y1} L${x0},${y1} Z`;
function cr(pts, closed) {
  const n = pts.length; if (n < 2) return '';
  const Q = i => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
  let d = `M${f(pts[0][0])},${f(pts[0][1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p0 = Q(i - 1), p1 = Q(i), p2 = Q(i + 1), p3 = Q(i + 2);
    d += ` C${f(p1[0] + (p2[0] - p0[0]) / 6)},${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)},${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])},${f(p2[1])}`;
  }
  return closed ? d + ' Z' : d;
}
function starD(x, y, R, r, rot) { r = r || R * .5; rot = rot || 0; const p = []; for (let i = 0; i < 10; i++) { const a = (-90 + rot + i * 36) * D2R, rr = i % 2 ? r : R; p.push(`${f(x + Math.cos(a) * rr)},${f(y + Math.sin(a) * rr)}`); } return 'M' + p.join(' L') + ' Z'; }
const sparkD = (x, y, r) => `M${f(x)},${f(y - r)} Q${f(x)},${f(y)} ${f(x + r)},${f(y)} Q${f(x)},${f(y)} ${f(x)},${f(y + r)} Q${f(x)},${f(y)} ${f(x - r)},${f(y)} Q${f(x)},${f(y)} ${f(x)},${f(y - r)} Z`;
const HEART = 'M0,0.92 C-1.45,0 -0.95,-1.12 0,-0.38 C0.95,-1.12 1.45,0 0,0.92 Z';
const heart = (x, y, s, rot) => P(T(HEART, x, y, s, rot));
const star = (x, y, R, rot) => P(starD(x, y, R, R * .5, rot));
const spark = (x, y, r) => P(sparkD(x, y, r));
const face = (x, y, s) => Ci(x - 9 * s, y, 3.4 * s, IF) + Ci(x + 9 * s, y, 3.4 * s, IF) + P(`M${f(x - 5 * s)},${f(y + 6 * s)} Q${f(x)},${f(y + 11 * s)} ${f(x + 5 * s)},${f(y + 6 * s)}`, NF + ` stroke-width="3.5"`);
const CLOUD = 'M-52,18 C-77,18 -79,-13 -54,-15 C-57,-43 -20,-51 -6,-29 C4,-55 47,-53 46,-18 C73,-21 77,18 50,18 Z';
const cloud = (x, y, s, withFace) => P(T(CLOUD, x, y, s)) + (withFace ? face(x, y - 2 * s, s * .9) : '');
function sun(x, y, r, noFace) {
  let s = '';
  for (let i = 0; i < 10; i++) {
    const a = (i * 36 - 90) * D2R, b = 11 * D2R;
    s += P(`M${f(x + Math.cos(a - b) * (r + 6))},${f(y + Math.sin(a - b) * (r + 6))} L${f(x + Math.cos(a) * (r + 30))},${f(y + Math.sin(a) * (r + 30))} L${f(x + Math.cos(a + b) * (r + 6))},${f(y + Math.sin(a + b) * (r + 6))} Z`);
  }
  s += Ci(x, y, r);
  if (!noFace) s += El(x - r * .33, y - r * .1, r * .09, r * .14, 0, IF) + El(x + r * .33, y - r * .1, r * .09, r * .14, 0, IF) +
    P(`M${f(x - r * .32)},${f(y + r * .22)} Q${f(x)},${f(y + r * .55)} ${f(x + r * .32)},${f(y + r * .22)}`, NF) + Ci(x - r * .58, y + r * .2, r * .13) + Ci(x + r * .58, y + r * .2, r * .13);
  return s;
}
function moon(x, y, r) {
  return P(`M${f(x)},${f(y - r)} A${f(r)},${f(r)} 0 1 0 ${f(x)},${f(y + r)} A${f(r * 1.25)},${f(r * 1.25)} 0 0 1 ${f(x)},${f(y - r)} Z`) +
    P(`M${f(x - r * .86)},${f(y - r * .16)} Q${f(x - r * .74)},${f(y - r * .02)} ${f(x - r * .6)},${f(y - r * .16)}`, NF + ' stroke-width="4"') +
    P(`M${f(x - r * .84)},${f(y + r * .2)} Q${f(x - r * .72)},${f(y + r * .34)} ${f(x - r * .58)},${f(y + r * .24)}`, NF + ' stroke-width="4"');
}
function rainbow(cx, cy, R, bw, n) {
  let s = '';
  for (let i = 0; i < n; i++) { const ro = R - i * bw, ri = ro - bw; s += P(`M${f(cx - ro)},${f(cy)} A${f(ro)},${f(ro)} 0 0 1 ${f(cx + ro)},${f(cy)} L${f(cx + ri)},${f(cy)} A${f(ri)},${f(ri)} 0 0 0 ${f(cx - ri)},${f(cy)} Z`); }
  return s;
}
const grass = (x, y, s) => P(T('M-10,0 L-5,-14 L0,0 M0,0 L5,-17 L10,0', x, y, s || 1), NF + ' stroke-width="4"');
function flower(x, y, r, n, rot) {
  n = n || 5; let s = '';
  for (let i = 0; i < n; i++) s += El(x, y - r * .6, r * .36, r * .52, 0, `transform="rotate(${f((rot || 0) + i * 360 / n)} ${f(x)} ${f(y)})"`);
  return s + Ci(x, y, r * .36);
}
/* a hollow stem you can colour: thick ink, thinner white inside */
const stem = (d, w) => P(d, `${NF} stroke-width="${w || 15}"`) + P(d, `${NF} stroke="#fff" stroke-width="${(w || 15) - 10}"`);
const leaf = (x, y, s, rot) => P(T('M0,0 C8,-12 26,-14 36,-4 C26,6 10,8 0,0 Z', x, y, s, rot)) + P(T('M4,-1 L26,-4', x, y, s, rot), NF + ' stroke-width="3"');
function stemFlower(x, yb, h, r, n, lean) {
  lean = lean || 0;
  const tx = x + lean, ty = yb - h;
  return stem(`M${f(x)},${f(yb + 20)} C${f(x)},${f(yb - h * .4)} ${f(tx)},${f(yb - h * .7)} ${f(tx)},${f(ty)}`) + leaf(x + 2, yb - h * .35, .9, -30) + leaf(x - 2, yb - h * .55, .8, 205) + flower(tx, ty, r, n);
}
const TULIP = 'M-18,-4 C-21,-28 -15,-38 -11,-42 L-5,-27 L0,-44 L5,-27 L11,-42 C15,-38 21,-28 18,-4 C13,8 -13,8 -18,-4 Z';
function tulip(x, yb, h, s) {
  return stem(`M${f(x)},${f(yb + 20)} C${f(x)},${f(yb - h * .5)} ${f(x)},${f(yb - h * .8)} ${f(x)},${f(yb - h)}`) + leaf(x + 3, yb - h * .3, 1, -40) + P(T(TULIP, x, yb - h + 6, s || 1));
}
function sunflower(x, yb, h, r) {
  let s = stem(`M${f(x)},${f(yb + 20)} C${f(x - 6)},${f(yb - h * .5)} ${f(x + 4)},${f(yb - h * .8)} ${f(x)},${f(yb - h)}`, 17) + leaf(x + 4, yb - h * .38, 1.3, -25) + leaf(x - 4, yb - h * .6, 1.2, 200);
  const y = yb - h;
  for (let i = 0; i < 12; i++) s += El(x, y - r * .72, r * .2, r * .42, 0, `transform="rotate(${i * 30} ${f(x)} ${f(y)})"`);
  s += Ci(x, y, r * .45);
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, d = i ? r * .24 : 0; s += Ci(x + Math.cos(a) * d, y + Math.sin(a) * d, r * .045, IF); }
  return s;
}
function butterfly(x, y, s, rot) {
  const t = d => T(d, x, y, s, rot);
  const rp = (px, py) => { const c = Math.cos((rot || 0) * D2R), n = Math.sin((rot || 0) * D2R); return [x + (px * c - py * n) * s, y + (px * n + py * c) * s]; };
  let o = P(t('M0,-2 C10,-28 42,-34 40,-9 C38,4 14,4 0,0 Z')) + P(t('M0,-2 C-10,-28 -42,-34 -40,-9 C-38,4 -14,4 0,0 Z')) +
    P(t('M0,2 C14,4 32,10 25,27 C17,35 4,22 0,4 Z')) + P(t('M0,2 C-14,4 -32,10 -25,27 C-17,35 -4,22 0,4 Z'));
  [[22, -14, 6], [-22, -14, 6], [14, 15, 4], [-14, 15, 4]].forEach(([a, b, r]) => { const [px, py] = rp(a, b); o += Ci(px, py, r * s); });
  const [bx, by] = rp(0, 4); o += El(bx, by, 4.5 * s, 17 * s, rot || 0);
  o += P(t('M-2,-11 C-6,-22 -10,-26 -15,-28 M2,-11 C6,-22 10,-26 15,-28'), NF + ' stroke-width="3.5"');
  const [l1, l2] = rp(-15, -28), [r1, r2] = rp(15, -28); o += Ci(l1, l2, 3 * s, IF) + Ci(r1, r2, 3 * s, IF);
  return o;
}
function fish(x, y, s, flip) {
  const k = flip ? -1 : 1, t = d => T(d.replace(/(-?\d*\.?\d+),/g, (m, a) => (+a * k) + ','), x, y, s);
  return P(t('M-27,0 L-50,-19 C-45,-6 -45,6 -50,19 Z')) + P(t('M-6,-19 C-2,-32 12,-32 17,-20 Z')) +
    P(t('M-30,0 C-20,-23 20,-25 35,0 C20,25 -20,23 -30,0 Z')) + P(t('M4,-21 C-2,-8 -2,8 4,21'), NF + ' stroke-width="4"') +
    Ci(x + 20 * s * k, y - 5 * s, 6 * s) + Ci(x + 21.5 * s * k, y - 5 * s, 3 * s, IF) + P(t('M26,8 Q30,11 33,7'), NF + ' stroke-width="3"');
}
const bubble = (x, y, r) => Ci(x, y, r) + P(`M${f(x - r * .55)},${f(y - r * .05)} Q${f(x - r * .5)},${f(y - r * .5)} ${f(x - r * .08)},${f(y - r * .58)}`, NF + ' stroke-width="3"');
function seaweed(x, yb, h, ph) {
  const N = 9, L = [], Rr = [];
  for (let i = 0; i <= N; i++) { const t = i / N, cx = x + Math.sin(t * TAU * 1.1 + ph) * 13 * (.3 + t), y = yb - t * h, w = (1 - t * .75) * 18; L.push([cx - w / 2, y]); Rr.push([cx + w / 2, y]); }
  const tip = [x + Math.sin(TAU * 1.1 + ph) * 17, yb - h - 10];
  return P(cr(L.concat([tip], Rr.reverse()), true));
}
const SHELL = 'M-24,0 C-27,-20 -12,-34 0,-34 C12,-34 27,-20 24,0 C14,6 -14,6 -24,0 Z';
const shell = (x, y, s) => P(T(SHELL, x, y, s)) + P(T('M-8,4 L-6,12 L6,12 L8,4 Z', x, y, s)) + P(T('M0,2 L0,-31 M-11,3 L-15,-25 M11,3 L15,-25', x, y, s), NF + ' stroke-width="3.5"');
const starfish = (x, y, R, rot) => P(starD(x, y, R, R * .52, rot)) + Ci(x - R * .2, y - R * .08, R * .07, IF) + Ci(x + R * .2, y - R * .08, R * .07, IF) + P(`M${f(x - R * .14)},${f(y + R * .12)} Q${f(x)},${f(y + R * .25)} ${f(x + R * .14)},${f(y + R * .12)}`, NF + ' stroke-width="3"');
function pine(x, yb, h, snow) {
  let s = P(Rp(f(x - h * .07), f(yb - h * .16), f(x + h * .07), f(yb)));
  for (let i = 0; i < 3; i++) {
    const base = yb - h * .14 - i * h * .25, top = base - h * .4, hw = h * .34 * (1 - i * .2);
    s += P(`M${f(x - hw)},${f(base)} Q${f(x)},${f(base + h * .05)} ${f(x + hw)},${f(base)} L${f(x)},${f(top)} Z`);
    if (snow) s += P(`M${f(x - hw * .42)},${f(top + h * .16)} Q${f(x - hw * .2)},${f(top + h * .22)} ${f(x)},${f(top + h * .15)} Q${f(x + hw * .2)},${f(top + h * .22)} ${f(x + hw * .42)},${f(top + h * .16)} L${f(x)},${f(top)} Z`);
  }
  return s;
}
function snowflake(x, y, r) {
  let d = '';
  for (let i = 0; i < 3; i++) {
    const a = i * 60 * D2R, c = Math.cos(a), s = Math.sin(a);
    d += `M${f(x - c * r)},${f(y - s * r)} L${f(x + c * r)},${f(y + s * r)} `;
    [-1, 1].forEach(e => { const bx = x + e * c * r * .55, by = y + e * s * r * .55; [-1, 1].forEach(w => { const b = a + (e > 0 ? 0 : Math.PI) + w * 40 * D2R; d += `M${f(bx)},${f(by)} L${f(bx + Math.cos(b) * r * .35)},${f(by + Math.sin(b) * r * .35)} `; }); });
  }
  return P(d, NF + ' stroke-width="4"');
}
function snowman(x, yb, s) {
  const r1 = 48 * s, r2 = 35 * s, r3 = 25 * s, y1 = yb - r1, y2 = y1 - r1 - r2 + 8 * s, y3 = y2 - r2 - r3 + 6 * s;
  let o = P(`M${f(x - r2 * .8)},${f(y2)} L${f(x - r2 - 40 * s)},${f(y2 - 28 * s)} M${f(x - r2 - 28 * s)},${f(y2 - 20 * s)} L${f(x - r2 - 34 * s)},${f(y2 - 38 * s)} M${f(x + r2 * .8)},${f(y2)} L${f(x + r2 + 40 * s)},${f(y2 - 30 * s)} M${f(x + r2 + 28 * s)},${f(y2 - 22 * s)} L${f(x + r2 + 40 * s)},${f(y2 - 12 * s)}`, NF + ' stroke-width="6"');
  o += Ci(x, y1, r1) + Ci(x, y2, r2) + Ci(x, y3, r3);
  o += P(`M${f(x - r2 * .9)},${f(y2 - r2 * .62)} Q${f(x)},${f(y2 - r2 * .3)} ${f(x + r2 * .9)},${f(y2 - r2 * .62)} L${f(x + r2 * .85)},${f(y2 - r2 * .95)} Q${f(x)},${f(y2 - r2 * .65)} ${f(x - r2 * .85)},${f(y2 - r2 * .95)} Z`);
  o += P(`M${f(x + r2 * .4)},${f(y2 - r2 * .55)} L${f(x + r2 * .55)},${f(y2 + r2 * .4)} L${f(x + r2 * .85)},${f(y2 + r2 * .3)} L${f(x + r2 * .75)},${f(y2 - r2 * .6)} Z`);
  o += P(Rp(f(x - r3 * 1.15), f(y3 - r3 * .7), f(x + r3 * 1.15), f(y3 - r3 * .5))) + P(Rp(f(x - r3 * .75), f(y3 - r3 * 1.7), f(x + r3 * .75), f(y3 - r3 * .7)));
  o += Ci(x - r3 * .38, y3 - r3 * .05, r3 * .12, IF) + Ci(x + r3 * .38, y3 - r3 * .05, r3 * .12, IF) + P(`M${f(x)},${f(y3 + r3 * .12)} L${f(x + r3 * .9)},${f(y3 + r3 * .3)} L${f(x)},${f(y3 + r3 * .42)} Z`);
  [0, 1, 2].forEach(i => { o += Ci(x, y2 + r2 * .05 + i * r2 * .3, r2 * .08, IF); });
  return o;
}
function tree(x, yb, s) {
  return P(`M${f(x - 16 * s)},${f(yb)} C${f(x - 10 * s)},${f(yb - 40 * s)} ${f(x - 12 * s)},${f(yb - 70 * s)} ${f(x - 10 * s)},${f(yb - 96 * s)} L${f(x + 10 * s)},${f(yb - 96 * s)} C${f(x + 12 * s)},${f(yb - 70 * s)} ${f(x + 10 * s)},${f(yb - 40 * s)} ${f(x + 16 * s)},${f(yb)} Z`) +
    P(T('M-60,10 C-92,8 -96,-34 -64,-42 C-70,-80 -26,-98 -4,-76 C14,-102 66,-92 62,-52 C96,-46 94,6 60,10 C40,26 -40,26 -60,10 Z', x, yb - 120 * s, s)) +
    Ci(x - 34 * s, yb - 140 * s, 8 * s) + Ci(x + 22 * s, yb - 170 * s, 8 * s) + Ci(x + 40 * s, yb - 122 * s, 8 * s) + Ci(x - 8 * s, yb - 110 * s, 8 * s);
}
function fence(x0, x1, yt, yb) {
  let s = P(Rp(x0, yt + 20, x1, yt + 36)) + P(Rp(x0, yt + 56, x1, yt + 72));
  for (let x = x0 + 20; x < x1; x += 50) s += P(`M${x - 13},${yb} L${x - 13},${yt + 12} L${x},${yt - 2} L${x + 13},${yt + 12} L${x + 13},${yb} Z`);
  return s;
}
function castle(x, yb, s) {
  const t = d => T(d, x, yb, s);
  const cren = (x0, x1, yt, ybb, n, h) => { const m = (x1 - x0) / n; let d = `M${x0},${ybb} L${x0},${yt - h}`; for (let i = 0; i < n; i++) { const a = x0 + i * m, b = a + m; d += i % 2 ? ` L${f(a)},${yt} L${f(b)},${yt} L${f(b)},${yt - h}` : ` L${f(b)},${yt - h} L${f(b)},${yt}`; } return d.replace(/ L[^ ]+$/, '') + ` L${x1},${yt - h} L${x1},${ybb} Z`; };
  const arch = (x0, x1, yb2, yt) => { const w = x1 - x0, ys = yt + w * .5; return `M${x0},${yb2} L${x0},${f(ys)} C${x0},${f(ys - w * .66)} ${x1},${f(ys - w * .66)} ${x1},${f(ys)} L${x1},${yb2} Z`; };
  const flag = (fx, fy) => P(t(`M${fx},${fy} L${fx},${fy - 34}`), NF + ' stroke-width="4"') + P(t(`M${fx},${fy - 34} L${fx + 30},${fy - 26} L${fx},${fy - 16} Z`));
  let o = '';
  o += P(t(cren(-36, 36, -236, -140, 5, 16))) + P(t('M-48,-236 L0,-326 L48,-236 Z')) + flag(0, -326);
  o += P(t(cren(-92, 92, -150, 0, 9, 18)));
  o += P(t(cren(-150, -92, -214, 0, 3, 16))) + P(t(cren(92, 150, -214, 0, 3, 16)));
  o += P(t('M-160,-214 L-121,-300 L-82,-214 Z')) + P(t('M82,-214 L121,-300 L160,-214 Z')) + flag(-121, -300) + flag(121, -300);
  o += P(t(arch(-32, 32, 0, -92))) + P(t('M0,0 L0,-76'), NF + ' stroke-width="4"') + Ci(x - 8 * s, yb - 36 * s, 3.5 * s, IF) + Ci(x + 8 * s, yb - 36 * s, 3.5 * s, IF);
  o += P(t(arch(-132, -110, -120, -170))) + P(t(arch(110, 132, -120, -170))) + P(t(arch(-70, -48, -70, -118))) + P(t(arch(48, 70, -70, -118)));
  o += heart(x, yb - 192 * s, 15 * s);
  o += P(t('M-80,-30 L-60,-30 M-130,-40 L-112,-40 M112,-60 L130,-60 M60,-36 L78,-36'), NF + ' stroke-width="3.5"');
  return o;
}
function present(x, yb, w, h) {
  const top = yb - h - 16;
  return P(Rp(x - w / 2, yb - h, x + w / 2, yb)) + P(Rp(x - w / 2 - 6, top, x + w / 2 + 6, yb - h)) + P(Rp(x - 9, top, x + 9, yb)) +
    P(`M${x},${top} C${x - 34},${top - 34} ${x - 40},${top + 4} ${x},${top} Z`) + P(`M${x},${top} C${x + 34},${top - 34} ${x + 40},${top + 4} ${x},${top} Z`) + Ci(x, top, 7);
}
function balloon(x, y, r, tx, ty) {
  return P(`M${f(x)},${f(y + r * 1.15)} C${f(x - 14)},${f(y + r * 1.15 + (ty - y) * .3)} ${f(tx + 18)},${f(ty - (ty - y) * .35)} ${f(tx)},${f(ty)}`, NF + ' stroke-width="3.5"') +
    El(x, y, r, r * 1.16) + P(`M${f(x - 7)},${f(y + r * 1.24)} L${f(x)},${f(y + r * 1.1)} L${f(x + 7)},${f(y + r * 1.24)} Z`) + P(`M${f(x - r * .55)},${f(y - r * .35)} Q${f(x - r * .45)},${f(y - r * .75)} ${f(x - r * .05)},${f(y - r * .85)}`, NF + ' stroke-width="4"');
}
function cake(x, yb, s) {
  let o = El(x, yb, 150 * s, 20 * s);
  const tier = (w, h, y) => {
    const x0 = x - w / 2, x1 = x + w / 2, yt = y - h; let d = `M${f(x0)},${f(yt)} L${f(x1)},${f(yt)} L${f(x1)},${f(yt + 16 * s)}`; const n = 5, seg = w / n;
    for (let i = n - 1; i >= 0; i--) { const xa = x0 + (i + 1) * seg, xb = x0 + i * seg, mid = (xa + xb) / 2, dp = (i % 2 ? 30 : 20) * s; d += ` C${f(xa - seg * .15)},${f(yt + 16 * s)} ${f(mid + seg * .32)},${f(yt + dp)} ${f(mid)},${f(yt + dp)} C${f(mid - seg * .32)},${f(yt + dp)} ${f(xb + seg * .15)},${f(yt + 16 * s)} ${f(xb)},${f(yt + 16 * s)}`; }
    return P(Rp(f(x0), f(yt), f(x1), f(y))) + P(d + ' Z');
  };
  const h1 = 84 * s, h2 = 72 * s, h3 = 60 * s, y1 = yb - 6 * s, y2 = y1 - h1, y3 = y2 - h2, y4 = y3 - h3;
  o += tier(224 * s, h1, y1) + tier(172 * s, h2, y2) + tier(120 * s, h3, y3);
  [-1, 0, 1].forEach(i => { o += heart(x + i * 64 * s, y1 - 30 * s, 13 * s); });
  [-1, 1].forEach(i => { o += star(x + i * 44 * s, y2 - 28 * s, 13 * s); }); o += Ci(x, y2 - 28 * s, 10 * s);
  [-32, 0, 32].forEach(dx => {
    const cx = x + dx * s;
    o += P(Rp(f(cx - 7 * s), f(y4 - 44 * s), f(cx + 7 * s), f(y4))) + P(`M${f(cx - 7 * s)},${f(y4 - 14 * s)} L${f(cx + 7 * s)},${f(y4 - 24 * s)} M${f(cx - 7 * s)},${f(y4 - 30 * s)} L${f(cx + 7 * s)},${f(y4 - 40 * s)}`, NF + ' stroke-width="3"');
    o += P(T('M0,0 C-9,-6 -9,-17 0,-30 C9,-17 9,-6 0,0 Z', cx, y4 - 48 * s, s));
  });
  return o;
}
function bunting(y, sag) {
  let o = P(`M-10,${y} C180,${y + sag} 420,${y + sag} 610,${y}`, NF + ' stroke-width="4"');
  const pt = t => { const a = [-10, y], b = [180, y + sag], c = [420, y + sag], d = [610, y], u = 1 - t; return [u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0], u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1]]; };
  for (let i = 1; i < 10; i++) { const [px, py] = pt(i / 10); o += P(`M${f(px - 20)},${f(py - 2)} L${f(px + 20)},${f(py - 2)} L${f(px)},${f(py + 40)} Z`); }
  return o;
}
const ladybug = (x, y, s) => Ci(x + 17 * s, y, 9 * s, IF) + El(x, y, 19 * s, 16 * s) + P(`M${f(x + 17 * s)},${f(y)} L${f(x - 19 * s)},${f(y)}`, NF + ' stroke-width="3.5"') + Ci(x - 6 * s, y - 7 * s, 3.5 * s) + Ci(x + 6 * s, y - 8 * s, 3 * s) + Ci(x - 5 * s, y + 7 * s, 3.5 * s) + Ci(x + 7 * s, y + 8 * s, 3 * s);
function mushroom(x, yb, s) {
  return P(`M${f(x - 12 * s)},${f(yb)} C${f(x - 14 * s)},${f(yb - 20 * s)} ${f(x - 12 * s)},${f(yb - 30 * s)} ${f(x - 10 * s)},${f(yb - 36 * s)} L${f(x + 10 * s)},${f(yb - 36 * s)} C${f(x + 12 * s)},${f(yb - 30 * s)} ${f(x + 14 * s)},${f(yb - 20 * s)} ${f(x + 12 * s)},${f(yb)} Z`) +
    P(`M${f(x - 34 * s)},${f(yb - 34 * s)} C${f(x - 34 * s)},${f(yb - 72 * s)} ${f(x + 34 * s)},${f(yb - 72 * s)} ${f(x + 34 * s)},${f(yb - 34 * s)} Z`) + Ci(x - 14 * s, yb - 50 * s, 6 * s) + Ci(x + 12 * s, yb - 54 * s, 5 * s) + Ci(x + 2 * s, yb - 40 * s, 4 * s);
}
const rock = (x, y, w, h) => P(cr([[x - w / 2, y], [x - w * .42, y - h * .7], [x - w * .1, y - h], [x + w * .3, y - h * .86], [x + w / 2, y - h * .2], [x + w * .2, y + 4], [x - w * .2, y + 4]], true));
const hill = (d) => P(d);

/* ============================================================ the pony as line art */
/* Turn the app's own coloured pony SVG into clean white-and-ink line art.
   k scales every line (pony units). Returns an <svg> string in a 256 box. */
function ponyLineSVG(pony, o) {
  o = o || {};
  const p = US.pony.norm(Object.assign(US.clone(pony || {}), { coat: 'solid', aura: 'none' }));
  const src = US.pony.svg(p, { pose: o.pose || 'stand', frame: o.frame || 0, aura: false, shadow: false, size: 256 });
  const doc = new DOMParser().parseFromString(src, 'image/svg+xml');
  const root = doc.documentElement;
  if (!root || root.nodeName !== 'svg') return '';
  const k = o.k || 1.4;
  const rm = el => { if (el && el.parentNode) el.parentNode.removeChild(el); };
  [...root.querySelectorAll('defs, clipPath')].forEach(rm);
  [...root.querySelectorAll('[clip-path]')].forEach(e => e.removeAttribute('clip-path'));
  if (o.noTail) { const t = root.querySelector('.p-tail'); if (t) rm(t.parentNode); }
  if (o.noLegs) [...root.querySelectorAll('.p-legs, .p-legs-far')].forEach(rm);
  /* the emblem: thinner lines so it stays a picture, not a blob */
  [...root.querySelectorAll('g[transform^="translate(74 156)"] *')].forEach(e => e.setAttribute('data-e', '1'));
  /* eyes: white, outlined iris, a solid ink pupil and its white shines */
  [...root.querySelectorAll('.p-eye')].forEach(g => {
    let ell = 0;
    [...g.children].forEach(el => {
      el.setAttribute('data-k', '1');
      const tag = el.nodeName, fl = el.getAttribute('fill');
      if (tag === 'ellipse') {
        ell++;
        if (ell === 1) { el.setAttribute('fill', '#fff'); el.setAttribute('stroke', INK); el.setAttribute('stroke-width', f(2.2 * k)); }
        else if (ell === 2) { el.setAttribute('fill', '#fff'); el.setAttribute('stroke', INK); el.setAttribute('stroke-width', f(1.5 * k)); }
        else if (ell === 3) { el.setAttribute('fill', INK); el.removeAttribute('stroke'); }
        else rm(el);
      } else if (tag === 'circle' || (fl && /^#fff/i.test(fl))) { el.setAttribute('fill', '#fff'); el.removeAttribute('stroke'); }
      else if (el.getAttribute('stroke')) { el.setAttribute('stroke', INK); el.setAttribute('stroke-width', f((+el.getAttribute('stroke-width') || 2) * Math.min(k, 1.6) * .9)); }
    });
  });
  const isWhite = c => !!c && /^#fff(fff)?$/i.test(c.trim());
  const strokeUp = el => { for (let e = el; e && e !== root; e = e.parentNode) { const s = e.getAttribute && e.getAttribute('stroke'); if (s && s !== 'none') return true; } return false; };
  [...root.querySelectorAll('*')].forEach(el => {
    if (!root.contains(el) || el.getAttribute('data-k')) return;
    const em = el.getAttribute('data-e') ? .5 : 1;
    const op = el.getAttribute('opacity'); if (op !== null && +op < .9) { rm(el); return; }
    const sop = el.getAttribute('stroke-opacity'); if (sop !== null && +sop < .9) { rm(el); return; }
    let st = el.getAttribute('stroke'), fl = el.getAttribute('fill');
    if (isWhite(st)) { rm(el); return; }
    if (isWhite(fl) && el.nodeName !== 'g' && !strokeUp(el)) { rm(el); return; }
    const fop = el.getAttribute('fill-opacity'); if (fop !== null && +fop < .9) { el.setAttribute('fill', 'none'); el.removeAttribute('fill-opacity'); fl = 'none'; }
    if (st && st !== 'none') {
      const sw = +el.getAttribute('stroke-width') || 1;
      if (sw >= 8) { // a stroke used as a shape (legs, scarf): outer = ink, inner = white
        const nx = el.nextElementSibling, geo = e => e && (e.getAttribute('points') || e.getAttribute('d'));
        const nw = nx ? +nx.getAttribute('stroke-width') || 0 : 0;
        if (nx && geo(nx) === geo(el) && nw < sw) { el.setAttribute('stroke', INK); el.setAttribute('stroke-width', f(nw + (sw - nw) * k)); }
        else el.setAttribute('stroke', '#fff');
      } else { el.setAttribute('stroke', INK); el.setAttribute('stroke-width', f(Math.max(sw * k * em, 1.4))); }
    }
    if (fl && fl !== 'none') {
      el.setAttribute('fill', '#fff');
      if (el.nodeName !== 'g' && !strokeUp(el)) { el.setAttribute('stroke', INK); el.setAttribute('stroke-width', f(1.7 * k * em)); el.setAttribute('stroke-linejoin', 'round'); }
    }
  });
  [...root.querySelectorAll('*')].forEach(el => { el.removeAttribute('class'); el.removeAttribute('style'); el.removeAttribute('data-k'); el.removeAttribute('data-e'); });
  root.removeAttribute('class'); root.removeAttribute('role'); root.removeAttribute('aria-label');
  root.setAttribute('overflow', 'visible');
  let out = new XMLSerializer().serializeToString(root);
  if (o.extra) out = out.replace(/<\/svg>\s*$/, o.extra + '</svg>');
  return out;
}
/* place a pony on a 600 page: x,y = top-left of its 256 box, s = scale */
function pony(look, x, y, s, o) {
  o = o || {};
  const lw = o.lw || 4.6, k = lw / s / (2.6 * .9);
  const svg = ponyLineSVG(Object.assign({ name: 'Pony', power: 'star', mane: ['#f6a', '#a6f', '#6af'] }, look), Object.assign({}, o, { k, extra: o.extra ? o.extra(lw / s) : '' }));
  const tr = o.flip ? `translate(${f(x + 256 * s)} ${f(y)}) scale(${f(-s)} ${f(s)})` : `translate(${f(x)} ${f(y)}) scale(${f(s)})`;
  return `<g transform="${tr}" stroke="none" fill="#fff">${svg}</g>`;
}
/* the pony in flat ID colours, one per part, for reading her colours back */
const IDC = { body: '#e02424', m0: '#22b822', m1: '#2a2ae6', m2: '#e6e020', t0: '#20dede', t1: '#e020e0', t2: '#8a5a1a', eye: '#ff8a00', horn: '#7a00ff', wing: '#00ff90', acc: '#ff0090' };
const IDL = Object.keys(IDC).map(k => [k, hex2rgb(IDC[k])]);
function ponyIdSVG(p0, o) {
  const p = US.pony.norm(Object.assign(US.clone(p0), { coat: 'solid', aura: 'none', body: IDC.body, mane: [IDC.m0, IDC.m1, IDC.m2], tailColors: [IDC.t0, IDC.t1, IDC.t2], eye: IDC.eye, hornColor: IDC.horn, wingColor: IDC.wing, accColor: IDC.acc }));
  const doc = new DOMParser().parseFromString(US.pony.svg(p, { pose: 'stand', frame: 0, aura: false, shadow: false, size: 256 }), 'image/svg+xml');
  const root = doc.documentElement;
  [...root.querySelectorAll('*')].forEach(el => {
    if (!root.contains(el)) return;
    const op = el.getAttribute('opacity'), st = el.getAttribute('stroke'), fl = el.getAttribute('fill'), so = el.getAttribute('stroke-opacity');
    if ((op !== null && +op < .9) || (so !== null && +so < .9) || (st && /^#fff/i.test(st)) || (fl && /^#fff/i.test(fl) && el.nodeName !== 'g')) { if (el.parentNode) el.parentNode.removeChild(el); }
  });
  if (o && o.noTail) { const t = root.querySelector('.p-tail'); if (t && t.parentNode) t.parentNode.parentNode.removeChild(t.parentNode); }
  return new XMLSerializer().serializeToString(root);
}

/* ============================================================ the pages */
const PW = 600;
function pageSVG(inner) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PW} ${PW}" width="${PW}" height="${PW}"><defs><clipPath id="pg"><rect x="8" y="8" width="584" height="584" rx="30"/></clipPath></defs><rect width="600" height="600" fill="#fff"/>` +
    `<g fill="#fff" stroke="${INK}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"><g clip-path="url(#pg)">${inner}</g><rect x="8" y="8" width="584" height="584" rx="30" fill="none" stroke-width="7"/></g></svg>`;
}
const LOOK = {
  uni: { horn: 'spiral', maneStyle: 'flowing', tailStyle: 'flowing', power: 'heart' },
  uni2: { horn: 'swirl', maneStyle: 'curly', tailStyle: 'curly', acc: ['bow'], power: 'star' },
  peg: { wings: 'feather', maneStyle: 'flowing', tailStyle: 'flowing', power: 'cloud' },
  ali: { horn: 'spiral', wings: 'feather', maneStyle: 'flowing', tailStyle: 'swirl', acc: ['crown'], power: 'moon' },
  meadow: { maneStyle: 'puffy', tailStyle: 'puffy', acc: ['bow'], power: 'sun' },
  castle: { horn: 'spiral', maneStyle: 'bob', tailStyle: 'curly', power: 'rainbow' },
  sea: { horn: 'spiral', maneStyle: 'flowing', tailStyle: 'flowing', acc: ['starclip'], power: 'ocean' },
  snow: { horn: 'spiral', maneStyle: 'puffy', tailStyle: 'puffy', acc: ['scarf'], power: 'snow' },
  night: { horn: 'star', wings: 'feather', maneStyle: 'flowing', tailStyle: 'flowing', power: 'star' },
  garden: { horn: 'spiral', maneStyle: 'flowing', tailStyle: 'curly', acc: ['flowercrown'], power: 'flower' },
  cloud: { wings: 'feather', maneStyle: 'curly', tailStyle: 'swirl', power: 'cloud' },
  balloon: { horn: 'swirl', maneStyle: 'ponytail', tailStyle: 'flowing', power: 'heart' },
  party: { horn: 'star', maneStyle: 'curly', tailStyle: 'curly', acc: ['crown'], power: 'music' },
  mer: { horn: 'spiral', maneStyle: 'flowing', tailStyle: 'flowing', acc: ['necklace'], power: 'ocean' },
  mom: { horn: 'spiral', maneStyle: 'flowing', tailStyle: 'flowing', acc: ['flowercrown'], power: 'heart' },
  baby: { horn: 'spiral', maneStyle: 'puffy', tailStyle: 'puffy', acc: ['bow'], power: 'star' },
  bridge: { horn: 'swirl', wings: 'feather', maneStyle: 'flowing', tailStyle: 'flowing', power: 'rainbow' },
  bfly: { wings: 'butterfly', maneStyle: 'ponytail', tailStyle: 'flowing', power: 'butterfly' },
  scoop: { horn: 'swirl', maneStyle: 'ponytail', tailStyle: 'curly', acc: ['bow'], power: 'heart' },
  dance: { horn: 'spiral', maneStyle: 'bob', tailStyle: 'flowing', acc: ['starclip'], power: 'music' },
  kite: { wings: 'feather', maneStyle: 'flowing', tailStyle: 'swirl', power: 'rainbow' },
  beach: { horn: 'spiral', maneStyle: 'flowing', tailStyle: 'flowing', acc: ['flower'], power: 'sun' },
  fall: { maneStyle: 'puffy', tailStyle: 'curly', acc: ['scarf'], power: 'flower' },
  tea: { horn: 'spiral', maneStyle: 'flowing', tailStyle: 'flowing', acc: ['crown', 'necklace'], power: 'heart' },
  falls: { horn: 'swirl', maneStyle: 'flowing', tailStyle: 'flowing', power: 'rainbow' },
  candy: { horn: 'swirl', maneStyle: 'curly', tailStyle: 'curly', acc: ['bow'], power: 'heart' },
  space: { horn: 'star', wings: 'star', maneStyle: 'flowing', tailStyle: 'swirl', power: 'star' },
  pup: { maneStyle: 'ponytail', tailStyle: 'puffy', acc: ['flower'], power: 'sun' },
  air: { horn: 'spiral', maneStyle: 'curly', tailStyle: 'curly', acc: ['scarf'], power: 'cloud' },
  drag: { horn: 'crystal', maneStyle: 'flowing', tailStyle: 'flowing', power: 'crystal' },
  fairy: { horn: 'spiral', wings: 'butterfly', maneStyle: 'flowing', tailStyle: 'flowing', acc: ['flowercrown'], power: 'butterfly' },
  bday: { maneStyle: 'curly', tailStyle: 'curly', acc: ['necklace'], power: 'music' },
  swing: { horn: 'spiral', maneStyle: 'ponytail', tailStyle: 'flowing', acc: ['bow'], power: 'sun' },
  sleep: { horn: 'spiral', wings: 'feather', maneStyle: 'flowing', tailStyle: 'flowing', power: 'moon' },
  bunny: { horn: 'spiral', maneStyle: 'puffy', tailStyle: 'puffy', acc: ['flowercrown'], power: 'flower' },
  pj: { horn: 'spiral', maneStyle: 'curly', tailStyle: 'puffy', acc: ['bow'], power: 'moon' },
  pj2: { wings: 'feather', maneStyle: 'flowing', tailStyle: 'curly', acc: ['flower'], power: 'star' },
};
const GROUND = y => hill(`M-10,${y} C150,${y - 14} 450,${y - 10} 610,${y} L610,610 L-10,610 Z`);
const ponyAt = (look, cx, feet, s, o) => pony(look, cx - 128 * s, feet - 242 * s, s, o);
const MP = { cx: 300, feet: 550, s: 2.3 }; // the stable pony's page
/* the mermaid tail, drawn in the pony's own 256 box over the place the legs were */
const MERTAIL = w => `<g data-extra="1" fill="#fff" stroke="${INK}" stroke-width="${f(w)}" stroke-linejoin="round" stroke-linecap="round">` +
  `<path d="M160,182 C170,210 160,236 132,244 C104,252 76,246 58,232 C46,222 40,208 38,194 C26,186 12,172 8,156 C22,160 34,168 42,176 C40,160 44,144 54,134 C56,152 54,170 52,184 C56,196 66,204 78,204 Q86,190 98,196 Q108,186 120,194 Q130,184 142,192 Q150,182 160,182 Z"/>` +
  `<path d="M84,216 Q94,226 104,216 M104,216 Q114,226 124,216 M124,216 Q134,226 144,216 M94,230 Q104,240 114,230 M114,230 Q124,240 134,230 M36,184 L18,163 M46,178 L50,148" fill="none" stroke-width="${f(w * .7)}"/></g>`;
/* a pony extra (drawn in her own 256 box, over her): w = the line width in pony units */
const PX = (w, inner) => `<g data-extra="1" fill="#fff" stroke="${INK}" stroke-width="${f(w)}" stroke-linejoin="round" stroke-linecap="round">${inner}</g>`;
const TUTU = w => PX(w, `<path d="M84,134 Q126,146 170,130 L200,168 Q190,182 176,174 Q168,190 152,180 Q140,196 124,184 Q110,198 96,184 Q80,194 72,178 Q54,182 50,166 Z"/>` +
  `<path d="M80,146 Q126,158 176,140" fill="none" stroke-width="${f(w * .7)}"/>`);
const PARTYHAT = w => PX(w, `<path d="M134,84 L174,8 L206,72 Q172,94 134,84 Z"/><path d="M150,52 L192,44" fill="none" stroke-width="${f(w * .7)}"/><circle cx="174" cy="2" r="13"/>`);

/* ---------- more line-art pieces for the newer pages */
const shapeT = (d, x, y, s, rot) => P(T(d, x, y, s, rot));
/* an ice cream cone: y = the rim of the cone, n scoops */
function cone(x, y, s, n) {
  let o = shapeT('M-30,0 L30,0 L0,92 Z', x, y, s) + P(T('M-18,14 L8,62 M14,10 L-6,52', x, y, s), NF + ' stroke-width="4"');
  const SC = 'M-38,6 C-44,-44 44,-44 38,6 C32,16 24,4 16,14 C9,22 1,8 -7,15 C-15,22 -26,6 -38,6 Z';
  for (let i = 0; i < (n || 2); i++) o += shapeT(SC, x, y - i * 34 * s, s * (1 - i * .1));
  const ty = y - ((n || 2) - 1) * 34 * s - 32 * s;
  return o + P(`M${f(x)},${f(ty - 8 * s)} Q${f(x + 4 * s)},${f(ty - 26 * s)} ${f(x + 14 * s)},${f(ty - 30 * s)}`, NF + ' stroke-width="4"') + Ci(x, ty - 4 * s, 11 * s);
}
/* a striped awning with a scalloped edge */
function awning(x0, x1, y, n, h) {
  const w = (x1 - x0) / n; let o = '';
  for (let i = 0; i < n; i++) { const a = x0 + i * w, b = a + w; o += P(`M${f(a)},${f(y)} L${f(b)},${f(y)} L${f(b)},${f(y + h)} A${f(w / 2)},${f(w / 2)} 0 0 1 ${f(a)},${f(y + h)} Z`); }
  return P(Rp(x0 - 6, y - 26, x1 + 6, y)) + o;
}
function kite(x, y, s, rot, tail) {
  let o = '';
  if (tail) {
    const pts = [[0, 70], [-18, 110], [10, 150], [-14, 190], [6, 230]];
    o += P(T(cr(pts.map(p => [p[0], p[1]]), false), x, y, s, rot), NF + ' stroke-width="4"');
    [1, 2, 3].forEach(i => { o += P(T(T('M0,0 L-22,-15 L-22,15 Z M0,0 L22,-15 L22,15 Z', pts[i][0], pts[i][1], 1), x, y, s, rot)); });
  }
  return o + shapeT('M0,-64 L44,-6 L0,72 L-44,-6 Z', x, y, s, rot) + P(T('M0,-64 L0,72 M-44,-6 L44,-6', x, y, s, rot), NF + ' stroke-width="4"');
}
function umbrella(x, yb, s) {
  const t = d => T(d, x, yb, s);
  let o = P(t('M0,0 L0,-170'), NF + ' stroke-width="7"');
  o += P(t('M-120,-150 C-110,-230 110,-230 120,-150 A30,30 0 0 0 60,-150 A30,30 0 0 0 0,-150 A30,30 0 0 0 -60,-150 A30,30 0 0 0 -120,-150 Z'));
  o += P(t('M0,-226 L0,-150 M0,-226 C-40,-210 -58,-180 -60,-150 M0,-226 C40,-210 58,-180 60,-150'), NF + ' stroke-width="4"') + Ci(x, yb - 232 * s, 8 * s);
  return o;
}
function sandcastle(x, yb, s) {
  const t = d => T(d, x, yb, s);
  const tower = (x0, x1, top) => `M${x0},0 L${x0},${top} L${x0 + (x1 - x0) * .2},${top} L${x0 + (x1 - x0) * .2},${top - 14} L${x0 + (x1 - x0) * .4},${top - 14} L${x0 + (x1 - x0) * .4},${top} L${x0 + (x1 - x0) * .6},${top} L${x0 + (x1 - x0) * .6},${top - 14} L${x0 + (x1 - x0) * .8},${top - 14} L${x0 + (x1 - x0) * .8},${top} L${x1},${top} L${x1},0 Z`;
  let o = P(t(tower(-90, 90, -70)));
  o += P(t(tower(-110, -50, -120))) + P(t(tower(50, 110, -120)));
  o += P(t('M0,-150 L0,-210'), NF + ' stroke-width="4"') + P(t('M0,-210 L34,-200 L0,-188 Z')) + P(t(tower(-34, 34, -150)));
  o += P(t('M-20,0 L-20,-30 C-20,-58 20,-58 20,-30 L20,0 Z')) + Ci(x - 80 * s, yb - 86 * s, 9 * s) + Ci(x + 80 * s, yb - 86 * s, 9 * s);
  return o;
}
function bucket(x, yb, s) {
  return P(T('M-34,-60 L34,-60 L26,0 L-26,0 Z', x, yb, s)) + P(T('M-34,-56 C-34,-110 34,-110 34,-56', x, yb, s), NF + ' stroke-width="4"') + P(T('M-31,-38 L31,-38', x, yb, s), NF + ' stroke-width="4"');
}
function pumpkin(x, yb, r, smile) {
  const y = yb - r * .82;
  let o = P(`M${f(x)},${f(y - r * .7)} C${f(x - 4)},${f(y - r * 1.05)} ${f(x + 8)},${f(y - r * 1.2)} ${f(x + r * .3)},${f(y - r * 1.18)} L${f(x + r * .32)},${f(y - r * .98)} C${f(x + 14)},${f(y - r)} ${f(x + 12)},${f(y - r * .8)} ${f(x + r * .14)},${f(y - r * .66)} Z`);
  o += El(x - r * .55, y, r * .6, r * .8) + El(x + r * .55, y, r * .6, r * .8) + El(x, y, r * .55, r * .84);
  o += leaf(x - r * .1, y - r * .78, r / 60, 200);
  if (smile) o += Ci(x - r * .2, y - r * .1, r * .07, IF) + Ci(x + r * .2, y - r * .1, r * .07, IF) + P(`M${f(x - r * .22)},${f(y + r * .2)} Q${f(x)},${f(y + r * .4)} ${f(x + r * .22)},${f(y + r * .2)}`, NF + ' stroke-width="4"');
  return o;
}
const MAPLE = 'M0,44 L6,22 C16,28 26,30 34,28 C30,20 28,14 30,8 C38,4 44,-2 48,-10 C40,-12 34,-14 30,-18 C34,-28 36,-36 36,-44 C26,-38 18,-36 12,-38 C10,-48 6,-56 0,-62 C-6,-56 -10,-48 -12,-38 C-18,-36 -26,-38 -36,-44 C-36,-36 -34,-28 -30,-18 C-34,-14 -40,-12 -48,-10 C-44,-2 -38,4 -30,8 C-28,14 -30,20 -34,28 C-26,30 -16,28 -6,22 Z';
const mapleLeaf = (x, y, s, rot) => shapeT(MAPLE, x, y, s, rot) + P(T('M0,40 L0,60', x, y, s, rot), NF + ' stroke-width="5"');
const OAK = 'M0,-46 C10,-40 14,-34 10,-26 C22,-28 26,-18 16,-10 C28,-8 30,4 18,10 C28,16 24,28 10,26 C10,36 4,40 0,44 C-4,40 -10,36 -10,26 C-24,28 -28,16 -18,10 C-30,4 -28,-8 -16,-10 C-26,-18 -22,-28 -10,-26 C-14,-34 -10,-40 0,-46 Z';
const oakLeaf = (x, y, s, rot) => shapeT(OAK, x, y, s, rot) + P(T('M0,44 L0,60', x, y, s, rot), NF + ' stroke-width="5"');
const acorn = (x, y, s) => shapeT('M-16,0 C-18,22 -6,34 0,38 C6,34 18,22 16,0 Z', x, y, s) + shapeT('M-20,2 C-22,-16 22,-16 20,2 Z', x, y, s) + P(T('M0,-12 L3,-22', x, y, s), NF + ' stroke-width="5"');
function teacup(x, yb, s) {
  const t = d => T(d, x, yb, s);
  return El(x, yb - 4 * s, 46 * s, 11 * s) + P(t('M28,-46 C50,-50 52,-20 26,-18'), NF + ' stroke-width="7"') + P(t('M-34,-50 L34,-50 C32,-22 20,-8 0,-8 C-20,-8 -32,-22 -34,-50 Z')) + heart(x, yb - 30 * s, 9 * s);
}
function teapot(x, yb, s) {
  const t = d => T(d, x, yb, s);
  return P(t('M48,-60 C80,-70 86,-110 100,-118 L108,-112 C96,-96 90,-60 56,-34 Z')) + P(t('M-50,-90 C-96,-96 -96,-30 -54,-36'), NF + ' stroke-width="9"') +
    P(t('M-58,-4 C-80,-30 -76,-86 -40,-100 L40,-100 C76,-86 80,-30 58,-4 Z')) + P(t('M-40,-100 C-36,-130 36,-130 40,-100 Z')) + Ci(x, yb - 132 * s, 10 * s) + P(t('M-66,-50 L66,-50'), NF + ' stroke-width="4"');
}
function cupcake(x, yb, s, candle) {
  const t = d => T(d, x, yb, s);
  let o = '';
  if (candle) o += P(Rp(f(x - 8 * s), f(yb - 170 * s), f(x + 8 * s), f(yb - 118 * s))) + shapeT('M0,0 C-11,-8 -11,-20 0,-34 C11,-20 11,-8 0,0 Z', x, yb - 174 * s, s);
  o += P(t('M-54,-60 L54,-60 L40,0 L-40,0 Z')) + P(t('M-22,-60 L-16,0 M22,-60 L16,0'), NF + ' stroke-width="4"');
  o += P(t('M-64,-56 C-84,-60 -80,-92 -56,-92 C-62,-118 -30,-130 -14,-116 C-6,-140 30,-138 34,-114 C56,-124 80,-104 64,-86 C86,-80 82,-54 62,-56 Z'));
  o += P(t('M-50,-80 C-20,-70 20,-70 52,-80'), NF + ' stroke-width="4"');
  if (!candle) o += Ci(x, yb - 138 * s, 13 * s);
  return o;
}
function lollipop(x, yb, h, r) {
  const y = yb - h;
  return P(Rp(f(x - 6), f(y), f(x + 6), f(yb))) + Ci(x, y, r) + Ci(x, y, r * .64) + Ci(x, y, r * .3);
}
function candyCane(x, yb, h) {
  const top = yb - h;
  let o = stem(`M${f(x)},${f(yb)} L${f(x)},${f(top + 30)} C${f(x)},${f(top - 12)} ${f(x + 60)},${f(top - 12)} ${f(x + 60)},${f(top + 22)}`, 30);
  for (let y = yb - 30; y > top + 34; y -= 34) o += P(`M${f(x - 10)},${f(y + 8)} L${f(x + 10)},${f(y - 8)}`, NF + ' stroke-width="4"');
  return o;
}
const gumdrop = (x, yb, r) => P(`M${f(x - r)},${f(yb)} C${f(x - r)},${f(yb - r * 1.5)} ${f(x + r)},${f(yb - r * 1.5)} ${f(x + r)},${f(yb)} Z`) + P(`M${f(x - r * .5)},${f(yb - r * .7)} Q${f(x - r * .4)},${f(yb - r * .95)} ${f(x - r * .1)},${f(yb - r * 1.05)}`, NF + ' stroke-width="4"');
function wrappedCandy(x, y, s, rot) {
  return shapeT('M-30,0 L-58,-20 L-54,0 L-58,20 Z', x, y, s, rot) + shapeT('M30,0 L58,-20 L54,0 L58,20 Z', x, y, s, rot) + El(x, y, 34 * s, 22 * s, rot);
}
function planet(x, y, r, ring) {
  let o = '';
  if (ring) o += El(x, y, r * 1.9, r * .56, -14) + El(x, y, r * 1.3, r * .24, -14);
  o += Ci(x, y, r);
  if (ring) {
    const c = Math.cos(-14 * D2R), sn = Math.sin(-14 * D2R), pt = (px, py) => `${f(x + px * c - py * sn)},${f(y + px * sn + py * c)}`;
    o += P(`M${pt(-r * 1.9, 0)} A${f(r * 1.9)},${f(r * .56)} -14 0 0 ${pt(r * 1.9, 0)} L${pt(r * 1.3, 0)} A${f(r * 1.3)},${f(r * .24)} -14 0 1 ${pt(-r * 1.3, 0)} Z`);
  }
  return o;
}
function rocket(x, y, s, rot) {
  const t = d => T(d, x, y, s, rot);
  return P(t('M-16,50 C-26,70 -10,84 0,100 C10,84 26,70 16,50 Z')) + P(t('M-26,10 L-50,54 L-24,44 Z')) + P(t('M26,10 L50,54 L24,44 Z')) +
    P(t('M-26,50 L-26,-20 C-26,-56 -10,-76 0,-90 C10,-76 26,-56 26,-20 L26,50 Z')) + P(t('M-24,-40 C-14,-52 14,-52 24,-40'), NF + ' stroke-width="4"') +
    Ci(x + 8 * Math.sin((rot || 0) * D2R) * s, y - 8 * Math.cos((rot || 0) * D2R) * s, 13 * s);
}
const ZED = 'M0,0 L44,0 L44,13 L18,39 L44,39 L44,52 L0,52 L0,39 L26,13 L0,13 Z';
const zed = (x, y, s, rot) => shapeT(ZED, x, y, s, rot);
function puppy(x, yb, s) {
  const t = d => T(d, x, yb, s);
  let o = P(t('M44,-62 C62,-74 70,-100 60,-118 C76,-108 80,-74 52,-50 Z'));
  const LEG = (a, b) => P(t(`M${a},-40 L${a},-8 Q${a},2 ${(a + b) / 2},2 Q${b},2 ${b},-8 L${b},-40 Z`));
  o += LEG(30, 50) + LEG(-36, -16);
  o += El(x + 4 * s, yb - 56 * s, 58 * s, 30 * s) + El(x + 22 * s, yb - 62 * s, 18 * s, 13 * s, 10);
  o += LEG(14, 36) + LEG(-52, -30);
  o += P(t('M-74,-74 L-30,-84 L-26,-70 L-70,-60 Z')) + Ci(x - 48 * s, yb - 62 * s, 7 * s);
  o += Ci(x - 54 * s, yb - 110 * s, 36 * s);
  o += El(x - 84 * s, yb - 106 * s, 13 * s, 28 * s, 18) + El(x - 24 * s, yb - 106 * s, 13 * s, 28 * s, -18);
  o += El(x - 56 * s, yb - 92 * s, 20 * s, 14 * s) + El(x - 56 * s, yb - 100 * s, 8 * s, 5.5 * s, 0, IF) + Ci(x - 68 * s, yb - 118 * s, 4.5 * s, IF) + Ci(x - 42 * s, yb - 118 * s, 4.5 * s, IF);
  o += P(t('M-64,-88 Q-56,-80 -48,-88'), NF + ' stroke-width="3.5"');
  return o;
}
function bunny(x, yb, s, flip) {
  const k = flip ? -1 : 1, t = d => T(d.replace(/(-?\d*\.?\d+),/g, (m, a) => (+a * k) + ','), x, yb, s);
  let o = El(x + 34 * s * k, yb - 26 * s, 14 * s, 14 * s);
  o += El(x, yb - 44 * s, 42 * s, 44 * s) + El(x, yb - 40 * s, 24 * s, 28 * s);
  o += El(x - 26 * s, yb - 5 * s, 22 * s, 10 * s) + El(x + 26 * s, yb - 5 * s, 22 * s, 10 * s);
  o += El(x - 17 * s, yb - 144 * s, 13 * s, 38 * s, -10) + El(x + 17 * s, yb - 144 * s, 13 * s, 38 * s, 10);
  o += El(x - 17 * s, yb - 140 * s, 6 * s, 26 * s, -10) + El(x + 17 * s, yb - 140 * s, 6 * s, 26 * s, 10);
  o += Ci(x, yb - 98 * s, 34 * s);
  o += Ci(x - 12 * s, yb - 102 * s, 4.5 * s, IF) + Ci(x + 12 * s, yb - 102 * s, 4.5 * s, IF) + heart(x, yb - 92 * s, 5 * s) + P(t('M-6,-84 Q0,-78 6,-84'), NF + ' stroke-width="3"');
  return o;
}
const carrot = (x, y, s, rot) => P(T('M0,0 C-8,-18 -2,-30 0,-34 M0,0 C4,-20 14,-28 18,-30 M0,0 C-10,-14 -22,-20 -26,-20', x, y, s, rot), NF + ' stroke-width="5"') + shapeT('M-16,0 C-16,-6 16,-6 16,0 L2,66 C1,70 -1,70 -2,66 Z', x, y, s, rot) + P(T('M-11,18 L-2,18 M4,34 L10,34', x, y, s, rot), NF + ' stroke-width="3.5"');
function dragon(x, yb, s) {
  const t = d => T(d, x, yb, s);
  let o = heart(x - 124 * s, yb - 122 * s, 24 * s, 180) + P(t('M-30,-26 C-96,-14 -138,-44 -134,-100 C-132,-114 -116,-116 -114,-100 C-114,-64 -88,-50 -30,-54 Z'));
  o += P(t('M-10,-140 C-20,-200 -40,-250 -60,-276 C-92,-266 -128,-246 -154,-208 C-134,-204 -120,-194 -114,-180 C-102,-194 -84,-196 -76,-182 C-66,-196 -48,-196 -40,-178 C-30,-174 -20,-160 -10,-140 Z')) + P(t('M-60,-276 L-76,-182 M-60,-276 L-114,-180'), NF + ' stroke-width="4"');
  [[-46, -146, -48], [-66, -104, -72], [-72, -62, -90], [-62, -24, -106]].forEach(([a, b, r]) => { o += shapeT('M-18,0 L0,-30 L18,0 Z', x + a * s, yb + b * s, s, r); });
  o += P(t(cr([[-58, -6], [-78, -60], [-64, -126], [-24, -168], [18, -160], [46, -112], [56, -50], [44, -6]], true)));
  o += El(x + 2 * s, yb - 78 * s, 34 * s, 58 * s) + P(t('M-28,-106 Q2,-96 32,-106 M-32,-74 Q2,-64 36,-74 M-30,-42 Q2,-32 34,-42'), NF + ' stroke-width="4"');
  o += El(x - 36 * s, yb - 4 * s, 34 * s, 15 * s) + El(x + 34 * s, yb - 4 * s, 34 * s, 15 * s);
  o += El(x + 46 * s, yb - 112 * s, 13 * s, 30 * s, -40);
  o += shapeT('M-6,-226 L-14,-270 L14,-238 Z', x, yb, s) + shapeT('M22,-236 L24,-280 L44,-240 Z', x, yb, s);
  o += P(t(cr([[-24, -214], [16, -248], [66, -238], [108, -214], [112, -186], [84, -170], [30, -164], [-10, -178]], true)));
  o += Ci(x + 40 * s, yb - 214 * s, 14 * s) + Ci(x + 44 * s, yb - 212 * s, 7 * s, IF) + Ci(x + 98 * s, yb - 206 * s, 3.5 * s, IF);
  o += P(t('M58,-184 Q78,-170 98,-184'), NF + ' stroke-width="4"') + Ci(x + 18 * s, yb - 196 * s, 8 * s);
  return o;
}
function hotAirBalloon(x, y, R) {
  const t = d => T(d, x, y, R / 100);
  return P(t('M0,-100 C78,-100 112,-40 90,10 C76,44 46,70 34,96 L-34,96 C-46,70 -76,44 -90,10 C-112,-40 -78,-100 0,-100 Z')) +
    P(t('M0,-100 C-30,-70 -30,40 -14,96 M0,-100 C30,-70 30,40 14,96 M0,-100 C-70,-80 -80,20 -50,72 M0,-100 C70,-80 80,20 50,72'), NF + ' stroke-width="4"') +
    P(t('M-96,-8 C-40,10 40,10 96,-8'), NF + ' stroke-width="4"') + P(Rp(f(x - 36 * R / 100), f(y + 94 * R / 100), f(x + 36 * R / 100), f(y + 106 * R / 100)));
}
function mushroomHouse(x, yb, s) {
  const t = d => T(d, x, yb, s);
  return P(t('M-50,0 C-56,-50 -50,-90 -44,-110 L44,-110 C50,-90 56,-50 50,0 Z')) + P(t('M0,0 L0,-40 C0,-66 36,-66 36,-40 L36,0 Z')) + Ci(x + 28 * s, yb - 22 * s, 3.5 * s, IF) + Ci(x - 26 * s, yb - 56 * s, 11 * s) +
    P(t('M-110,-100 C-110,-220 110,-220 110,-100 C80,-86 -80,-86 -110,-100 Z')) +
    [[-52, -150, 16], [26, -172, 14], [66, -136, 11], [-8, -130, 10], [-84, -124, 9]].map(([a, b, r]) => Ci(x + a * s, yb + b * s, r * s)).join('');
}
function pillow(x, y, w, h, rot) {
  const a = w / 2, b = h / 2;
  return P(T(cr([[-a - 4, -b - 3], [0, -b + 2], [a + 4, -b - 3], [a - 1, 0], [a + 4, b + 3], [0, b - 2], [-a - 4, b + 3], [-a + 1, 0]], true), x, y, 1, rot)) + Ci(x, y, 5, IF);
}
function lights(x0, x1, y, sag, n) {
  let o = P(`M${x0},${y} Q${(x0 + x1) / 2},${y + sag * 2} ${x1},${y}`, NF + ' stroke-width="4"');
  for (let i = 1; i < n; i++) { const t = i / n, px = x0 + (x1 - x0) * t, py = (1 - t) * (1 - t) * y + 2 * (1 - t) * t * (y + sag * 2) + t * t * y; o += P(Rp(f(px - 6), f(py), f(px + 6), f(py + 10))) + El(px, py + 26, 11, 16); }
  return o;
}
function swingTree(x, yb, s) {
  const t = d => T(d, x, yb, s);
  return P(t('M-30,0 C-20,-120 -24,-320 -20,-470 L20,-470 C26,-320 28,-120 36,0 Z')) + P(t('M0,-466 C100,-500 260,-500 410,-486 L410,-462 C260,-474 100,-474 10,-436 Z')) +
    P(T('M-170,-480 C-230,-500 -220,-590 -160,-590 C-170,-660 -60,-690 -30,-630 C10,-690 120,-670 110,-600 C170,-600 180,-520 120,-500 C80,-460 -120,-460 -170,-480 Z', x - 20 * s, yb + 40 * s, .85 * s)) +
    [[-20, -470], [62, -462], [98, -410], [4, -394]].map(([a, b]) => Ci(x + a * s, yb + b * s, 12 * s)).join('');
}
/* a big pattern page: radial spokes, clipped to a shape */
function rays(id, clipD, cx, cy, angles, L) {
  const d = angles.map(g => `M${f(cx)},${f(cy)} L${f(cx + Math.cos(g * D2R) * L)},${f(cy + Math.sin(g * D2R) * L)}`).join(' ');
  return `<clipPath id="${id}"><path d="${clipD}"/></clipPath><g clip-path="url(#${id})">${P(d, NF + ' stroke-width="5"')}</g>`;
}
const spokes = (id, clipD, cx, cy, n, rot, L) => rays(id, clipD, cx, cy, Array.from({ length: n }, (v, i) => rot + i * 360 / n), L);

const PAGES = [
  { id: 'unicorns', name: 'Unicorns', say: 'Two unicorns!', art: () =>
      sun(86, 92, 36) + cloud(262, 82, .95) + cloud(470, 120, .8, true) +
      hill('M-10,430 C70,330 210,330 310,430 Z') + hill('M290,430 C380,340 520,320 610,350 L610,430 Z') +
      hill('M-10,432 C120,402 230,410 320,428 C420,448 520,414 610,404 L610,610 L-10,610 Z') +
      ponyAt(LOOK.uni, 156, 448, 1.38) + ponyAt(LOOK.uni2, 462, 444, 1.2, { flip: 1 }) +
      heart(318, 190, 26) + heart(292, 132, 12, -15) + heart(346, 116, 9, 15) +
      stemFlower(60, 540, 60, 22) + stemFlower(170, 576, 40, 18, 6) + stemFlower(452, 566, 56, 22, 5, -8) + stemFlower(556, 540, 44, 17) +
      grass(110, 500) + grass(250, 520) + grass(380, 498) + grass(520, 590) },
  { id: 'pegasus', name: 'Pegasus', say: 'A flying pegasus!', art: () =>
      cloud(96, 108, .75, true) + cloud(500, 92, .95) + star(70, 250, 17) + star(548, 262, 13, 12) + star(526, 392, 10) + spark(232, 70, 13) + spark(380, 56, 10) + spark(60, 390, 11) +
      hill('M-10,478 C30,424 92,432 112,458 C132,410 212,410 232,452 C262,416 334,420 348,456 C372,414 452,410 472,452 C502,420 582,424 610,452 L610,610 L-10,610 Z') +
      cloud(160, 540, .9) + cloud(440, 552, 1.0, true) +
      ponyAt(LOOK.peg, 300, 468, 1.85, { pose: 'fly', frame: 2 }) },
  { id: 'meadow', name: 'Meadow', say: 'A pony in the meadow!', art: () =>
      sun(506, 92, 38) + cloud(150, 86, .8) + cloud(330, 128, .6, true) +
      hill('M-10,400 C110,340 260,352 360,410 Z') + hill('M300,410 C400,350 520,340 610,372 L610,420 Z') +
      fence(-10, 620, 360, 470) + tree(78, 470, 1.05) +
      GROUND(452) + ponyAt(LOOK.meadow, 300, 470, 1.36) + butterfly(470, 250, .9, 15) +
      stemFlower(46, 560, 50, 20) + tulip(130, 590, 60) + stemFlower(420, 590, 66, 22, 6) + tulip(520, 570, 70, 1.1) + stemFlower(575, 560, 40, 16) +
      grass(250, 520) + grass(320, 580) + grass(470, 500) },
  { id: 'castle', name: 'Castle', say: 'A castle with a rainbow!', art: () =>
      rainbow(300, 370, 272, 25, 5) + cloud(70, 370, 1.15, true) + cloud(530, 370, 1.15) + spark(300, 40, 14) + spark(90, 150, 11) + spark(510, 150, 12) +
      GROUND(470) + castle(300, 474, .92) +
      P('M272,474 C268,520 232,560 212,610 L388,610 C368,560 332,520 328,474 Z') +
      pony(LOOK.castle, 22, 392, .66, { lw: 3.8 }) + stemFlower(470, 560, 40, 18) + stemFlower(540, 586, 50, 20, 6) + tulip(420, 600, 48) + grass(150, 590) + grass(560, 500) },
  { id: 'garden', name: 'Flowers', say: 'A flower garden!', art: () =>
      sun(92, 88, 36) + cloud(300, 74, .75) + cloud(500, 110, .8, true) +
      hill('M-10,440 C150,420 450,424 610,440 L610,610 L-10,610 Z') +
      sunflower(512, 500, 300, 56) + tulip(570, 520, 180, 1.3) +
      ponyAt(LOOK.garden, 246, 474, 1.38) +
      sunflower(50, 600, 210, 40) + tulip(150, 610, 90, 1.2) + stemFlower(250, 610, 70, 26, 6) + stemFlower(360, 600, 80, 22) + tulip(440, 610, 70, 1.1) +
      ladybug(320, 470, 1) + butterfly(380, 170, .75, -12) + mushroom(470, 590, .9) },
  { id: 'balloon', name: 'Balloon', say: 'A heart balloon!', art: () =>
      cloud(110, 84, .8) + cloud(300, 60, .6) + sun(520, 76, 30, true) +
      P('M440,210 C420,270 380,310 362,366', NF + ' stroke-width="3.5"') + heart(440, 138, 72) + P('M432,212 L440,198 L448,212 Z') + P('M400,96 Q390,120 400,140', NF + ' stroke-width="5"') +
      balloon(96, 190, 36, 40, 330) + balloon(170, 150, 30, 40, 330) + balloon(52, 260, 26, 40, 330) +
      GROUND(470) + ponyAt(LOOK.balloon, 261, 476, 1.3) +
      stemFlower(70, 560, 48, 20) + stemFlower(470, 570, 60, 22, 6) + tulip(550, 590, 60) + grass(260, 540) + grass(380, 580) },
  { id: 'underwater', name: 'Under the Sea', say: 'Under the sea!', art: () =>
      P('M-10,-10 L610,-10 L610,64 C580,50 550,50 520,64 C490,78 460,78 430,64 C400,50 370,50 340,64 C310,78 280,78 250,64 C220,50 190,50 160,64 C130,78 100,78 70,64 C40,50 20,50 -10,64 Z') +
      seaweed(40, 520, 250, 0) + seaweed(86, 520, 180, 2) + seaweed(530, 520, 230, 1) + seaweed(574, 520, 170, 3) +
      hill('M-10,500 C100,480 200,506 300,492 C400,480 500,500 610,488 L610,610 L-10,610 Z') + rock(480, 512, 90, 56) + rock(120, 520, 70, 40) +
      fish(130, 170, 1.0) + fish(476, 150, .82, 1) + fish(500, 330, .7) +
      bubble(250, 120, 14) + bubble(270, 88, 9) + bubble(420, 250, 12) + bubble(436, 220, 7) + bubble(150, 300, 10) +
      ponyAt(LOOK.sea, 304, 462, 1.42, { pose: 'jump', frame: 3 }) +
      shell(170, 566, 1) + starfish(440, 560, 28, 10) + shell(560, 576, .8) + starfish(300, 580, 20, -12) },
  { id: 'family', name: 'Mom and Baby', say: 'A baby unicorn and her mom!', art: () =>
      cloud(110, 86, .8, true) + cloud(330, 70, .65) + sun(520, 92, 34) +
      hill('M-10,420 C110,350 250,360 340,420 Z') + hill('M300,420 C420,350 540,346 610,380 L610,430 Z') +
      GROUND(456) + ponyAt(LOOK.mom, 158, 456, 1.45) + ponyAt(LOOK.baby, 470, 458, .86, { flip: 1, lw: 4 }) +
      heart(338, 262, 22) + heart(370, 214, 12, 12) + heart(310, 210, 9, -12) +
      stemFlower(40, 570, 40, 18) + stemFlower(300, 590, 56, 22, 6) + tulip(420, 600, 56) + stemFlower(560, 560, 46, 20) + grass(200, 590) + grass(500, 520) },
  { id: 'starry', name: 'Starry Night', say: 'A starry night!', lock: { pics: 2 }, art: () =>
      moon(150, 116, 64) + star(320, 60, 16) + star(470, 90, 22, 10) + star(560, 210, 13) + star(40, 260, 12) + star(260, 160, 10, -8) + star(540, 360, 11) + spark(400, 40, 10) + spark(80, 40, 9) + spark(520, 300, 9) +
      P('M372,160 L430,128 M380,176 L436,146 M392,190 L438,164', NF + ' stroke-width="4"') + star(452, 140, 18, 20) +
      cloud(90, 300, .6) +
      hill('M-10,500 C100,450 220,460 320,500 Z') + hill('M260,500 C380,440 520,440 610,470 L610,520 Z') + hill('M-10,520 C200,500 400,506 610,520 L610,610 L-10,610 Z') +
      pine(540, 520, 120) + pine(60, 520, 90) +
      ponyAt(LOOK.night, 318, 482, 1.55, { pose: 'fly', frame: 4 }) },
  { id: 'snowy', name: 'Snowy Day', say: 'A snowy day!', lock: { pics: 3 }, art: () =>
      snowflake(80, 80, 24) + snowflake(300, 56, 18) + snowflake(520, 90, 26) + snowflake(200, 170, 14) + snowflake(430, 200, 16) + snowflake(560, 260, 12) +
      cloud(170, 70, .7) + Ci(250, 110, 6) + Ci(380, 120, 7) + Ci(120, 210, 6) + Ci(500, 170, 5) + Ci(40, 300, 6) +
      hill('M-10,420 C100,360 240,370 330,430 Z') + hill('M280,430 C400,360 530,360 610,390 L610,440 Z') +
      pine(60, 450, 150, 1) + pine(540, 430, 130, 1) +
      GROUND(462) + snowman(486, 560, .95) + ponyAt(LOOK.snow, 206, 486, 1.32) +
      Ci(60, 560, 7) + Ci(250, 590, 6) + Ci(370, 520, 6) },
  { id: 'party', name: 'Cake Party', say: 'A cake party!', lock: { pics: 4 }, art: () =>
      bunting(40, 60) + balloon(560, 160, 28, 540, 300) + star(140, 140, 12) + star(330, 130, 10, 15) + spark(250, 180, 10) + P('M30,180 q10,-14 20,0 t20,0', NF + ' stroke-width="4"') +
      P('M-10,520 L610,520 L610,610 L-10,610 Z') + P('M-10,560 L610,560', NF + ' stroke-width="4"') +
      cake(430, 520, .92) + ponyAt(LOOK.party, 152, 508, 1.2) + present(120, 560, 70, 50) + present(240, 576, 54, 40) },
  { id: 'butterflies', name: 'Butterflies', say: 'A butterfly garden!', lock: { pics: 6 }, art: () =>
      sun(520, 86, 34) + cloud(220, 74, .7) +
      butterfly(90, 120, 1.1, -15) + butterfly(330, 150, .8, 12) + butterfly(530, 250, .9, 20) + butterfly(70, 330, .7, -25) + butterfly(470, 380, .6, 10) +
      GROUND(470) + ponyAt(LOOK.bfly, 290, 478, 1.36) +
      stemFlower(40, 600, 90, 24) + tulip(120, 600, 60) + stemFlower(310, 610, 60, 22, 6) + stemFlower(420, 600, 80, 26) + tulip(500, 610, 70, 1.2) + stemFlower(570, 600, 50, 20, 6) },
  { id: 'alicorn', name: 'Alicorn', say: 'A royal alicorn!', lock: { gems: 8 }, art: () =>
      moon(500, 110, 54) + star(120, 80, 18) + star(300, 60, 12, 10) + star(80, 220, 11) + star(560, 260, 13) + spark(230, 140, 10) + spark(400, 200, 11) + spark(40, 360, 9) +
      hill('M-10,470 C150,420 430,420 610,470 L610,610 L-10,610 Z') +
      ponyAt(LOOK.ali, 296, 466, 1.6) + stemFlower(60, 580, 56, 20) + stemFlower(530, 570, 60, 22, 6) + tulip(460, 610, 56) + grass(200, 560) + grass(370, 590) },
  { id: 'clouds', name: 'Cloud Kingdom', say: 'The cloud kingdom!', lock: { gems: 10 }, art: () =>
      sun(80, 80, 30) + star(560, 60, 12) + spark(500, 140, 10) + spark(150, 190, 9) +
      castle(330, 340, .66) +
      P('M150,350 C130,316 170,296 196,314 C206,280 256,280 270,310 C290,284 340,286 352,312 C372,282 430,286 438,318 C470,300 512,318 500,350 C520,376 488,398 462,386 C440,410 390,410 372,388 C346,412 296,410 280,388 C252,410 200,404 196,384 C162,396 134,376 150,350 Z') +
      cloud(500, 470, 1.1, true) + cloud(90, 520, 1.0) + cloud(330, 560, .9) +
      ponyAt(LOOK.cloud, 150, 548, 1.15, { pose: 'fly', frame: 2 }) },
  { id: 'mermaid', name: 'Mermaid Unicorn', say: 'A mermaid unicorn!', lock: { gems: 12 }, art: () =>
      P('M-10,-10 L610,-10 L610,74 C570,58 540,58 500,74 C460,90 430,90 390,74 C350,58 320,58 280,74 C240,90 210,90 170,74 C130,58 100,58 60,74 C30,86 10,86 -10,74 Z') +
      seaweed(40, 540, 230, 1) + seaweed(560, 540, 260, 0) + bubble(470, 150, 14) + bubble(490, 116, 9) + bubble(110, 180, 12) + bubble(90, 150, 7) + fish(512, 430, .7, 1) +
      hill('M-10,520 C120,500 260,524 360,510 C460,498 540,512 610,506 L610,610 L-10,610 Z') + rock(130, 530, 120, 70) +
      ponyAt(LOOK.mer, 300, 452, 1.6, { noLegs: 1, noTail: 1, extra: w => MERTAIL(w) }) +
      shell(470, 568, 1) + starfish(560, 566, 24, 14) + shell(260, 580, .8) },
  { id: 'bridge', name: 'Rainbow Bridge', say: 'A rainbow bridge!', lock: { gems: 15 }, art: () =>
      star(80, 80, 15) + star(520, 70, 18, 12) + spark(300, 30, 10) + spark(180, 150, 9) + spark(430, 160, 10) + star(560, 200, 10) + star(40, 200, 10) +
      hill('M-10,560 C120,520 240,540 300,560 C380,540 480,520 610,550 L610,610 L-10,610 Z') +
      rainbow(300, 570, 290, 22, 5) + cloud(60, 548, 1.25, true) + cloud(540, 548, 1.25) +
      ponyAt(LOOK.bridge, 304, 286, 1.1, { pose: 'walk', frame: 1, lw: 4.2 }) },

  /* ---- the newer pages (free ones first, then the rest earned by pictures or gems) */
  { id: 'icecream', name: 'Ice Cream', say: 'Ice cream for a pony!', art: () =>
      Ci(104, 220, 52) + P('M52,220 L156,220 M104,168 L104,272', NF + ' stroke-width="5"') + heart(250, 200, 18, -12) + spark(560, 196, 12) +
      P('M-10,500 L610,500 L610,610 L-10,610 Z') + P('M120,500 L90,610 M260,500 L250,610 M400,500 L420,610', NF + ' stroke-width="4"') +
      cone(390, 326, .86, 2) + cone(476, 318, .96, 3) + cone(556, 330, .8, 1) +
      P(Rp(330, 380, 620, 620)) + P(Rp(316, 364, 620, 388)) + heart(420, 470, 28) + heart(530, 470, 28) +
      awning(-10, 610, 40, 8, 54) +
      ponyAt(LOOK.scoop, 172, 564, 1.42) },
  { id: 'ballet', name: 'Ballet', say: 'A pony ballerina!', art: () =>
      P('M-10,480 L610,480 L610,610 L-10,610 Z') + P('M-10,530 L610,530', NF + ' stroke-width="4"') + El(300, 500, 190, 22) +
      P('M-10,-10 L150,-10 C120,120 96,250 112,330 C120,400 140,450 150,500 C90,510 40,506 -10,500 Z') + P('M50,-10 C40,150 40,300 60,500 M100,-10 C80,150 70,320 100,500', NF + ' stroke-width="4"') +
      P('M610,-10 L450,-10 C480,120 504,250 488,330 C480,400 460,450 450,500 C510,510 560,506 610,500 Z') + P('M550,-10 C560,150 560,300 540,500 M500,-10 C520,150 530,320 500,500', NF + ' stroke-width="4"') +
      P('M-10,-10 L610,-10 L610,40 C570,80 530,80 490,40 C450,80 410,80 370,40 C330,80 270,80 230,40 C190,80 150,80 110,40 C70,80 30,80 -10,40 Z') +
      star(206, 150, 18) + star(398, 130, 14, 12) + spark(300, 110, 13) +
      P('M190,236 L190,196 L214,190 L214,230', NF + ' stroke-width="4"') + El(182, 238, 11, 8, -20) + El(206, 232, 11, 8, -20) +
      heart(248, 112, 12, -12) +
      ponyAt(LOOK.dance, 300, 486, 1.45, { pose: 'jump', frame: 3, extra: w => TUTU(w) }) +
      flower(160, 560, 22) + flower(450, 566, 20, 6) + flower(520, 552, 16) },
  { id: 'beach', name: 'Beach', say: 'A day at the beach!', art: () =>
      sun(90, 92, 36) + cloud(300, 80, .7) + cloud(500, 130, .75, true) +
      P('M-10,300 C60,286 120,314 190,300 C260,286 320,314 390,300 C460,286 520,314 610,300 L610,430 L-10,430 Z') + P('M40,350 Q70,336 100,350 M220,370 Q250,356 280,370 M460,350 Q490,336 520,350', NF + ' stroke-width="4"') +
      P('M420,296 L500,296 L486,316 L432,316 Z') + P('M460,292 L460,214 L500,286 Z') + P('M456,292 L456,226 L428,286 Z') +
      P('M-10,420 C150,404 450,430 610,410 L610,610 L-10,610 Z') +
      umbrella(486, 500, .8) + ponyAt(LOOK.beach, 172, 556, 1.4) +
      sandcastle(410, 586, .7) + bucket(552, 596, .72) + starfish(64, 566, 28, 8) + shell(236, 580, .85) },
  { id: 'puppy', name: 'Puppy', say: 'A pony and a puppy!', art: () =>
      sun(520, 88, 34) + cloud(130, 84, .8, true) + cloud(320, 120, .6) +
      hill('M-10,420 C110,350 250,360 340,420 Z') + hill('M300,420 C420,350 540,346 610,380 L610,430 Z') +
      GROUND(450) + ponyAt(LOOK.pup, 196, 492, 1.28) + puppy(456, 562, 1.32) +
      heart(330, 250, 22) + heart(362, 208, 11, 14) +
      Ci(322, 568, 24) + P('M300,562 Q322,574 344,562', NF + ' stroke-width="4"') +
      stemFlower(40, 590, 40, 18) + tulip(560, 600, 56) + grass(250, 590) + grass(560, 470) },
  { id: 'bunnies', name: 'Bunnies', say: 'Bunnies in the garden!', art: () =>
      sun(88, 88, 34) + cloud(300, 80, .7, true) + cloud(510, 120, .7) +
      fence(-10, 620, 340, 450) + GROUND(440) +
      ponyAt(LOOK.bunny, 304, 522, 1.46) +
      bunny(84, 574, 1.1) + bunny(520, 580, 1.0, true) + carrot(196, 528, .85, -12) + carrot(424, 536, .85, 12) +
      tulip(40, 420, 60) + tulip(560, 420, 56) + grass(300, 590) + butterfly(150, 230, .8, -12) },
  { id: 'hotair', name: 'Hot Air Balloon', say: 'Up, up in a balloon!', art: () =>
      cloud(90, 110, .8, true) + cloud(520, 220, .75) + sun(520, 70, 26, true) + P('M70,300 q12,-12 24,0 q12,-12 24,0 M450,380 q10,-10 20,0 q10,-10 20,0', NF + ' stroke-width="4"') +
      hill('M-10,560 C100,520 200,530 300,560 C400,530 500,520 610,550 L610,610 L-10,610 Z') + cloud(150, 520, .8) + cloud(470, 560, .9) +
      hotAirBalloon(300, 148, 130) + P('M256,286 L218,440 M344,286 L382,440 M286,288 L274,440 M314,288 L326,440', NF + ' stroke-width="4"') +
      ponyAt(LOOK.air, 304, 508, 1.06) +
      P('M210,440 L390,440 L376,546 L224,546 Z') + P(Rp(198, 428, 402, 452)) + P('M218,496 L382,496', NF + ' stroke-width="4"') },
  { id: 'candy', name: 'Candy Land', say: 'A candy land!', art: () =>
      rainbow(300, 400, 250, 20, 4) + wrappedCandy(90, 70, .8, -20) + wrappedCandy(510, 64, .7, 15) +
      hill('M-10,420 C100,370 220,380 300,430 Z') + hill('M280,430 C380,370 520,370 610,400 L610,440 Z') +
      GROUND(450) + lollipop(70, 540, 230, 56) + lollipop(536, 530, 200, 50) +
      gumdrop(190, 452, 30) + gumdrop(486, 470, 26) +
      ponyAt(LOOK.candy, 300, 548, 1.48) +
      candyCane(118, 596, 150) + gumdrop(250, 586, 28) + wrappedCandy(430, 560, .8, 15) + gumdrop(556, 586, 30) },
  { id: 'bigheart', name: 'Big Heart', say: 'A big heart!', art: () => {
      const H = T(HEART, 300, 300, 300), H2 = T(HEART, 300, 306, 196);
      return heart(56, 56, 20, -15) + heart(544, 56, 20, 15) + spark(300, 56, 16) + star(60, 540, 16) + star(540, 540, 16) +
        P(H) + rays('bhc', H, 300, 330, [8, 48, 90, 132, 172, 214, 326], 420) + P(H2) + rays('bhc2', H2, 300, 330, [30, 90, 150, 218, 322], 300) +
        P(T(HEART, 300, 318, 100)) + face(300, 300, 1.5);
    } },
  { id: 'kites', name: 'Kites', say: 'Kites in the sky!', lock: { pics: 1 }, art: () =>
      cloud(400, 62, .62, true) + spark(560, 70, 12) +
      kite(96, 124, 1.0, -18, 1) + kite(500, 200, 1.1, 14, 1) + kite(262, 110, .72, 4, 0) +
      P('M118,192 C180,270 250,300 300,340 M481,287 C440,330 380,350 330,380 M264,162 C270,230 290,280 300,330', NF + ' stroke-width="3"') +
      hill('M-10,470 C120,430 220,440 320,480 C420,440 520,430 610,460 L610,610 L-10,610 Z') +
      ponyAt(LOOK.kite, 290, 500, 1.5, { pose: 'fly', frame: 2 }) +
      stemFlower(60, 590, 50, 20) + tulip(170, 610, 50) + stemFlower(470, 600, 56, 22, 6) + tulip(560, 600, 60) },
  { id: 'pumpkins', name: 'Pumpkins', say: 'A pumpkin patch!', lock: { pics: 5 }, art: () =>
      sun(510, 86, 34) + cloud(140, 86, .8, true) +
      hill('M-10,400 C110,340 260,352 360,410 Z') + hill('M300,410 C400,350 520,340 610,372 L610,420 Z') +
      fence(-10, 620, 350, 460) + GROUND(446) +
      ponyAt(LOOK.fall, 300, 530, 1.48) +
      pumpkin(92, 590, 72, 1) + pumpkin(500, 596, 80) + pumpkin(560, 470, 34) + pumpkin(40, 466, 30) +
      mapleLeaf(360, 190, .7, 20) + oakLeaf(150, 230, .7, -25) + mapleLeaf(470, 270, .6, -15) },
  { id: 'swing', name: 'Swing', say: 'Swing up high!', lock: { pics: 7 }, art: () =>
      cloud(520, 64, .7, true) + cloud(320, 40, .5) +
      hill('M-10,530 C150,500 450,504 610,530 L610,610 L-10,610 Z') +
      swingTree(70, 596, 1) +
      P('M252,122 L238,470 M436,118 L444,470', NF + ' stroke-width="6"') +
      ponyAt(LOOK.swing, 340, 468, 1.3) + P(Rp(208, 466, 474, 490)) +
      butterfly(540, 300, .8, 15) + stemFlower(520, 610, 50, 20) + tulip(580, 610, 56) + stemFlower(250, 610, 40, 18, 6) + grass(350, 590) },
  { id: 'autumn', name: 'Fall Leaves', say: 'Falling leaves!', lock: { pics: 8 }, art: () =>
      sun(520, 70, 28, true) + tree(84, 500, 1.4) + tree(536, 470, 1.15) +
      mapleLeaf(250, 110, 1.1, 20) + oakLeaf(380, 70, 1.0, -30) + mapleLeaf(400, 210, .9, -20) + oakLeaf(220, 250, .9, 40) +
      GROUND(470) + ponyAt(LOOK.fall, 300, 530, 1.45) +
      hill('M400,610 C410,550 450,530 510,536 C560,530 600,550 610,570 L610,610 Z') + mapleLeaf(470, 566, .8, -10) + oakLeaf(560, 566, .8, 30) +
      acorn(60, 548, 1.2) + acorn(140, 576, 1) },
  { id: 'fairy', name: 'Fairy Forest', say: 'A fairy forest!', lock: { pics: 9 }, art: () =>
      tree(520, 450, 1.3) + pine(330, 440, 210) + spark(80, 60, 14) + spark(400, 40, 11) + spark(250, 130, 10) + Ci(170, 90, 7) + Ci(450, 120, 6) +
      GROUND(440) + mushroomHouse(150, 556, 1.2) +
      El(250, 586, 30, 13) + El(300, 548, 24, 11) +
      ponyAt(LOOK.fairy, 430, 548, 1.3) +
      mushroom(560, 606, 1.1) + mushroom(36, 606, .9) + mushroom(296, 470, .7) +
      butterfly(120, 200, .8, -14) + spark(570, 300, 10) + Ci(250, 260, 7) },
  { id: 'teaparty', name: 'Tea Party', say: 'A royal tea party!', lock: { pics: 10 }, art: () =>
      bunting(36, 50) + P(Rp(50, 136, 190, 276)) + P('M120,136 L120,276 M50,206 L190,206', NF + ' stroke-width="4"') + heart(500, 200, 22) + spark(440, 150, 11) +
      P('M-10,500 L610,500 L610,610 L-10,610 Z') +
      ponyAt(LOOK.tea, 286, 484, 1.45) +
      P('M90,560 L90,610 M510,560 L510,610', NF + ' stroke-width="10"') +
      P('M40,440 L560,440 L572,550 C548,570 528,550 504,566 C478,580 458,558 434,570 C408,582 388,560 364,572 C338,584 318,562 294,572 C270,584 248,562 224,570 C198,580 178,558 154,568 C128,580 108,560 84,570 C66,576 46,566 28,550 Z') +
      teapot(128, 444, .8) + teacup(290, 444, .86) + cupcake(516, 444, .6) },
  { id: 'birthday', name: 'Birthday', say: 'Happy birthday, pony!', lock: { pics: 12 }, art: () =>
      bunting(36, 50) + balloon(70, 190, 34, 100, 330) + balloon(140, 150, 28, 100, 330) + star(330, 160, 13) + spark(250, 200, 10) + star(560, 180, 10) +
      P('M-10,520 L610,520 L610,610 L-10,610 Z') +
      ponyAt(LOOK.bday, 196, 548, 1.42, { extra: w => PARTYHAT(w) }) +
      cupcake(466, 548, 1.42, 1) + present(330, 586, 64, 44) + present(560, 586, 44, 34) },
  { id: 'pajama', name: 'Pajama Party', say: 'A pajama party!', lock: { pics: 14 }, art: () =>
      lights(-10, 610, 40, 30, 8) + P(Rp(220, 120, 380, 270)) + P('M300,120 L300,270 M220,195 L380,195', NF + ' stroke-width="4"') + moon(258, 154, 24) + star(342, 234, 13) + star(342, 156, 9) +
      P('M-10,470 L610,470 L610,610 L-10,610 Z') + pillow(300, 486, 84, 44, -6) +
      ponyAt(LOOK.pj, 158, 560, 1.34) + ponyAt(LOOK.pj2, 444, 562, 1.3, { flip: 1 }) +
      [[-28, -8], [-8, -18], [14, -16], [30, -6], [2, -32]].map(([a, b]) => Ci(300 + a, 560 + b, 14)).join('') + P('M248,556 L352,556 C346,600 254,600 248,556 Z') + heart(300, 576, 10) },
  { id: 'waterfall', name: 'Waterfall', say: 'A rainbow waterfall!', lock: { gems: 6 }, art: () =>
      rainbow(300, 240, 230, 20, 5) + cloud(70, 240, .9, true) + cloud(530, 240, .9) +
      P('M196,170 L404,170 L404,470 L196,470 Z') + P('M238,170 C230,260 246,380 238,470 M280,170 C272,260 288,380 280,470 M320,170 C312,260 328,380 320,470 M362,170 C354,260 370,380 362,470', NF + ' stroke-width="4"') +
      P('M-10,300 C40,280 120,270 200,170 C210,260 200,380 220,470 L-10,470 Z') + P('M610,300 C560,280 480,270 400,170 C390,260 400,380 380,470 L610,470 Z') +
      GROUND(520) + El(330, 500, 210, 44) + bubble(260, 482, 13) + bubble(400, 488, 12) + bubble(330, 470, 10) +
      ponyAt(LOOK.falls, 140, 586, 1.18) + stemFlower(500, 606, 50, 20) + tulip(570, 606, 54) + rock(410, 588, 80, 40) },
  { id: 'dragon', name: 'Dragon', say: 'A friendly dragon!', lock: { gems: 9 }, art: () =>
      sun(300, 70, 30) + cloud(480, 90, .7) +
      hill('M-10,300 L90,180 L170,280 L260,170 L360,300 Z') + hill('M300,300 L430,190 L520,280 L560,220 L610,260 L610,320 Z') +
      GROUND(470) + dragon(176, 540, 1.02) +
      ponyAt(LOOK.drag, 456, 562, 1.3, { flip: 1 }) +
      heart(300, 300, 22) + heart(330, 250, 11, 14) +
      stemFlower(30, 600, 40, 18) + tulip(330, 610, 50) + stemFlower(580, 600, 40, 18, 6) },
  { id: 'space', name: 'Space', say: 'A unicorn in space!', lock: { gems: 11 }, art: () =>
      planet(482, 118, 52, 1) + planet(90, 500, 64) + Ci(70, 470, 14) + Ci(116, 530, 11) + Ci(90, 556, 7) + Ci(548, 520, 34) + Ci(538, 510, 9) + Ci(560, 536, 6) +
      rocket(110, 160, .8, 30) + star(300, 60, 14) + star(560, 300, 12) + star(240, 560, 12) + star(420, 560, 10) + spark(200, 240, 10) + spark(560, 420, 9) + spark(340, 470, 8) +
      ponyAt(LOOK.space, 290, 510, 1.5, { pose: 'fly', frame: 3 }) },
  { id: 'sleepy', name: 'Sleepy', say: 'Sleepy unicorn. Shh!', lock: { gems: 13 }, art: () =>
      moon(110, 110, 60) + star(300, 60, 14) + star(560, 280, 12) + star(40, 300, 11) + spark(230, 150, 10) + spark(560, 420, 9) +
      zed(392, 200, .85, -8) + zed(446, 118, 1.05, -8) + zed(512, 30, 1.2, -8) +
      ponyAt(LOOK.sleep, 296, 510, 1.42, { frame: 7 }) +
      P(T(CLOUD, 300, 530, 2.8)) + cloud(80, 560, .9) + cloud(530, 570, .8) },
  { id: 'bigstar', name: 'Big Star', say: 'A big star!', lock: { gems: 16 }, art: () => {
      const S = starD(300, 326, 288, 158), S2 = starD(300, 326, 168, 92);
      return heart(56, 556, 20) + heart(544, 556, 20) + spark(60, 66, 16) + spark(540, 66, 16) + Ci(150, 60, 9) + Ci(450, 60, 9) +
        P(S) + rays('bsc', S, 300, 326, [-54, 18, 90, 162, 234], 420) + P(S2) + rays('bsc2', S2, 300, 326, [-54, 18, 90, 162, 234], 300) +
        Ci(300, 326, 62) + face(300, 322, 1.5);
    } },
];
/* free pages first, then by what opens them: pictures, then gems (sort is stable) */
const lockRank = pg => !pg.lock ? 0 : pg.lock.pics ? 1000 + pg.lock.pics : 2000 + pg.lock.gems;
PAGES.sort((a, b) => lockRank(a) - lockRank(b));
const PAGE = {}; PAGES.forEach(p => { PAGE[p.id] = p; });
/* the stable pony as a page */
function myPonyArt(p) {
  return sun(90, 84, 30) + heart(530, 76, 22) + spark(560, 200, 14) + spark(60, 230, 12) + star(520, 330, 12) + star(78, 380, 11) +
    GROUND(MP.feet) + ponyAt(p, MP.cx, MP.feet, MP.s, { lw: 5.4 }) + stemFlower(52, 600, 34, 18) + stemFlower(548, 600, 34, 18);
}
const SVG_CACHE = {};
function svgFor(id) {
  if (SVG_CACHE[id]) return SVG_CACHE[id];
  let s;
  if (id.indexOf('pony:') === 0) { const p = US.stable.get(id.slice(5)); s = p ? pageSVG(myPonyArt(p)) : ''; }
  else s = pageSVG(PAGE[id].art());
  if (id.indexOf('pony:') !== 0) SVG_CACHE[id] = s;
  return s;
}
const dataURL = svg => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
const THUMBS = {};
function thumbFor(id) { if (!THUMBS[id] || id.indexOf('pony:') === 0) THUMBS[id] = dataURL(svgFor(id)); return THUMBS[id]; }
US.on('pony:update', p => { if (p) delete THUMBS['pony:' + p.id]; });

/* ============================================================ locks and rewards */
function pageLocked(pg) {
  if (!pg.lock) return false;
  const c = CS();
  if (pg.lock.pics) return c.pics < pg.lock.pics;
  if (pg.lock.gems) return !c.open.includes(pg.id);
  return false;
}
function milestones(pics) {
  /* returns the extra rewards for reaching this many pictures */
  const out = [];
  PAGES.forEach(pg => { if (pg.lock && pg.lock.pics === pics) out.push({ toast: 'New picture: ' + pg.name + '!', say: 'You opened a new picture! ' + pg.say }); });
  SPECIALS.forEach(s => { if (s.pics === pics) out.push({ toast: 'New color: ' + s.name + '!', say: 'You got ' + s.name + ' color!' }); });
  if (pics === 3) out.push({ item: 'acc:starclip' });
  if (pics === 8) out.push({ item: 'aura:hearts' });
  if (pics === 5) out.push({ pony: 'rare', say: 'Five pictures! A new pony friend!' });
  if (pics === 12) out.push({ pony: 'epic', say: 'Twelve pictures! An Epic pony friend!' });
  return out;
}

/* ============================================================ icons */
const IC = {
  back: `<svg viewBox="0 0 40 40"><rect x="5" y="5" width="13" height="13" rx="4" fill="#ffd0e6" stroke="#ff6fae" stroke-width="2.6"/><rect x="22" y="5" width="13" height="13" rx="4" fill="#d9c8ff" stroke="#8f6bff" stroke-width="2.6"/><rect x="5" y="22" width="13" height="13" rx="4" fill="#c4ecff" stroke="#4aa8ff" stroke-width="2.6"/><rect x="22" y="22" width="13" height="13" rx="4" fill="#c6f3df" stroke="#3cc88e" stroke-width="2.6"/></svg>`,
  fill: c => `<svg viewBox="0 0 40 40"><path d="M8 17l12-11 13 13-12 12z" fill="#fff" stroke="#5a3a86" stroke-width="2.8" stroke-linejoin="round"/><path d="M8 17l25 2-12 12z" fill="${c}" stroke="#5a3a86" stroke-width="2.8" stroke-linejoin="round"/><path d="M20 6l-6-3" stroke="#5a3a86" stroke-width="2.8" stroke-linecap="round"/><path d="M34 24c-3 5-4 7-4 9a4 4 0 0 0 8 0c0-2-1-4-4-9z" fill="${c}" stroke="#5a3a86" stroke-width="2.4"/></svg>`,
  crayon: c => `<svg viewBox="0 0 40 40"><g transform="rotate(45 20 20)"><rect x="14" y="10" width="12" height="24" rx="2" fill="${c}" stroke="#5a3a86" stroke-width="2.6"/><path d="M14 10l6-8 6 8z" fill="${c}" stroke="#5a3a86" stroke-width="2.6" stroke-linejoin="round"/><path d="M14 16h12M14 28h12" stroke="#5a3a86" stroke-width="2.2"/><rect x="16.5" y="19" width="7" height="6" rx="1.5" fill="#fff" opacity=".7"/></g></svg>`,
  rainbow: `<svg viewBox="0 0 40 40"><g fill="none" stroke-linecap="round" stroke-width="4"><path d="M5 30a15 15 0 0 1 30 0" stroke="#ff6f9f"/><path d="M10 30a10 10 0 0 1 20 0" stroke="#ffd34d"/><path d="M15 30a5 5 0 0 1 10 0" stroke="#5fc8ff"/></g><circle cx="7" cy="31" r="4" fill="#fff" stroke="#c9a6ff" stroke-width="2"/><circle cx="33" cy="31" r="4" fill="#fff" stroke="#c9a6ff" stroke-width="2"/></svg>`,
  glitter: `<svg viewBox="0 0 40 40"><path d="M15 4Q15 15 26 15Q15 15 15 26Q15 15 4 15Q15 15 15 4Z" fill="#ffd34d" stroke="#e0a21a" stroke-width="1.6" stroke-linejoin="round"/><path d="M29 20Q29 27 36 27Q29 27 29 34Q29 27 22 27Q29 27 29 20Z" fill="#ff8fc8" stroke="#d8478c" stroke-width="1.4" stroke-linejoin="round"/><circle cx="10" cy="32" r="2.6" fill="#a46bff"/><circle cx="32" cy="9" r="2" fill="#5fc8ff"/></svg>`,
  stars: `<svg viewBox="0 0 40 40"><path d="M20 3l5 11 12 1.4-9 8.2 2.6 11.8L20 29.6 9.4 35.4 12 23.6 3 15.4 15 14z" fill="#ffd34d" stroke="#e0a21a" stroke-width="2.4" stroke-linejoin="round"/><circle cx="16" cy="19" r="1.8" fill="#5a3a86"/><circle cx="24" cy="19" r="1.8" fill="#5a3a86"/><path d="M17 24q3 2.5 6 0" stroke="#5a3a86" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>`,
  hearts: `<svg viewBox="0 0 40 40"><path d="M20 35C6 25 3 17 7 11c3.6-5 10-4 13 1 3-5 9.4-6 13-1 4 6 1 14-13 24z" fill="#ff6fae" stroke="#d8478c" stroke-width="2.4"/><ellipse cx="13" cy="14" rx="3.4" ry="2.2" fill="#fff" opacity=".75" transform="rotate(-30 13 14)"/></svg>`,
  sticker: `<svg viewBox="0 0 40 40"><path d="M6 6h28v18L24 34H6z" fill="#fff" stroke="#8f6bff" stroke-width="2.6" stroke-linejoin="round"/><path d="M24 34V24h10" fill="#e6d4ff" stroke="#8f6bff" stroke-width="2.6" stroke-linejoin="round"/><path d="M16 9l2.6 5.4 6 .8-4.3 4.2 1 6-5.3-2.8-5.3 2.8 1-6-4.3-4.2 6-.8z" fill="#ffd34d" stroke="#e0a21a" stroke-width="1.6" stroke-linejoin="round"/></svg>`,
  eraser: `<svg viewBox="0 0 40 40"><g transform="rotate(-35 20 20)"><rect x="6" y="13" width="28" height="14" rx="4" fill="#ff9fc4" stroke="#5a3a86" stroke-width="2.6"/><path d="M20 13v14" stroke="#5a3a86" stroke-width="2.6"/><rect x="21.5" y="14.5" width="11" height="11" rx="3" fill="#bfe6ff"/></g><path d="M8 35h24" stroke="#c9a6ff" stroke-width="3" stroke-linecap="round" stroke-dasharray="2 5"/></svg>`,
  undo: `<svg viewBox="0 0 40 40"><path d="M13 15H25a9 9 0 0 1 0 18H16" fill="none" stroke="#4aa8ff" stroke-width="5" stroke-linecap="round"/><path d="M15 6L5 15l10 9z" fill="#4aa8ff" stroke="#4aa8ff" stroke-width="2" stroke-linejoin="round"/></svg>`,
  done: `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="#3cc88e" stroke="#fff" stroke-width="2.5"/><path d="M11 21l6 6 12-13" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  size: n => `<svg viewBox="0 0 40 40">${[[8, 3], [19, 5], [32, 7.5]].map(([x, r], i) => `<circle cx="${x}" cy="20" r="${r}" fill="${i === n ? '#ff6fae' : '#e6d4ff'}" stroke="${i === n ? '#d8478c' : '#c9a6ff'}" stroke-width="1.6"/>`).join('')}</svg>`,
  trash: `<svg viewBox="0 0 40 40"><path d="M9 12h22l-2 22H11z" fill="#ffd0e6" stroke="#d8478c" stroke-width="2.8" stroke-linejoin="round"/><path d="M6 11h28M16 11V6h8v5" fill="none" stroke="#d8478c" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M16 17v12M24 17v12" stroke="#d8478c" stroke-width="2.6" stroke-linecap="round"/></svg>`,
  frame: `<svg viewBox="0 0 40 40"><rect x="4" y="6" width="32" height="28" rx="5" fill="#fff3b8" stroke="#e0a21a" stroke-width="2.8"/><rect x="9" y="11" width="22" height="18" rx="2" fill="#bfe6ff"/><path d="M9 29l7-8 5 5 4-4 6 7z" fill="#7be08f"/><circle cx="25" cy="15" r="2.6" fill="#ffd34d"/></svg>`,
  palette: `<svg viewBox="0 0 40 40"><path d="M20 4C11 4 4 11 4 19c0 7 6 10 10 8 3-1 5 1 4 4-1 3 2 5 5 4 9-2 14-8 14-16C37 11 29 4 20 4z" fill="#fff6e8" stroke="#d6a26a" stroke-width="2.5"/><circle cx="12" cy="16" r="3.4" fill="#ff6fae"/><circle cx="19" cy="10" r="3.4" fill="#ffd34d"/><circle cx="27" cy="12" r="3.4" fill="#5fd6a0"/><circle cx="30" cy="20" r="3.4" fill="#5fb4ff"/></svg>`,
};
/* full-colour sticker art */
const STICK_ART = {
  star: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="${starD(50, 54, 44, 21)}" fill="#ffd84d" stroke="#e8a417" stroke-width="5" stroke-linejoin="round"/><circle cx="40" cy="52" r="4.5" fill="#5a3a86"/><circle cx="60" cy="52" r="4.5" fill="#5a3a86"/><path d="M43 62q7 6 14 0" fill="none" stroke="#5a3a86" stroke-width="3.5" stroke-linecap="round"/><ellipse cx="33" cy="60" rx="5" ry="3" fill="#ff8fb5" opacity=".7"/><ellipse cx="67" cy="60" rx="5" ry="3" fill="#ff8fb5" opacity=".7"/><path d="M40 28l4 8" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".8"/></svg>`,
  heart: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="${T(HEART, 50, 56, 44)}" fill="#ff6fae" stroke="#d8478c" stroke-width="5" stroke-linejoin="round"/><ellipse cx="34" cy="40" rx="8" ry="5" fill="#fff" opacity=".7" transform="rotate(-35 34 40)"/></svg>`,
  flower: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${[0, 72, 144, 216, 288].map(r => `<ellipse cx="50" cy="28" rx="16" ry="22" transform="rotate(${r} 50 50)" fill="#ff9ad0" stroke="#d8478c" stroke-width="4"/>`).join('')}<circle cx="50" cy="50" r="15" fill="#ffd84d" stroke="#e8a417" stroke-width="4"/><circle cx="45" cy="46" r="4" fill="#fff" opacity=".8"/></svg>`,
  rainbow: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="none" stroke-width="9"><path d="M10 70a40 40 0 0 1 80 0" stroke="#ff6f9f"/><path d="M19 70a31 31 0 0 1 62 0" stroke="#ffd84d"/><path d="M28 70a22 22 0 0 1 44 0" stroke="#7be08f"/><path d="M37 70a13 13 0 0 1 26 0" stroke="#5fc8ff"/></g><path d="${T(CLOUD, 16, 72, .3)}" fill="#fff" stroke="#c9a6ff" stroke-width="3"/><path d="${T(CLOUD, 84, 72, .3)}" fill="#fff" stroke="#c9a6ff" stroke-width="3"/></svg>`,
  butterfly: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g stroke="#6646d6" stroke-width="3.5" stroke-linejoin="round"><path d="${T('M0,-2 C10,-28 42,-34 40,-9 C38,4 14,4 0,0 Z', 50, 48, 1.15)}" fill="#b28cff"/><path d="${T('M0,-2 C-10,-28 -42,-34 -40,-9 C-38,4 -14,4 0,0 Z', 50, 48, 1.15)}" fill="#b28cff"/><path d="${T('M0,2 C14,4 32,10 25,27 C17,35 4,22 0,4 Z', 50, 48, 1.15)}" fill="#ff9ad0"/><path d="${T('M0,2 C-14,4 -32,10 -25,27 C-17,35 -4,22 0,4 Z', 50, 48, 1.15)}" fill="#ff9ad0"/></g><circle cx="74" cy="32" r="6" fill="#fff" opacity=".8"/><circle cx="26" cy="32" r="6" fill="#fff" opacity=".8"/><ellipse cx="50" cy="53" rx="5" ry="19" fill="#5a3a86"/><path d="M48 36c-4-10-8-13-13-15M52 36c4-10 8-13 13-15" fill="none" stroke="#5a3a86" stroke-width="3" stroke-linecap="round"/></svg>`,
  crown: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M16 74L12 30l20 18 18-28 18 28 20-18-4 44z" fill="#ffd84d" stroke="#e09a12" stroke-width="5" stroke-linejoin="round"/><rect x="16" y="70" width="68" height="12" rx="4" fill="#ffc23d" stroke="#e09a12" stroke-width="4"/><circle cx="50" cy="56" r="7" fill="#ff6fae"/><circle cx="30" cy="60" r="5" fill="#5fc8ff"/><circle cx="70" cy="60" r="5" fill="#5fc8ff"/></svg>`,
};
const STICK_SAY = { star: 'Star!', heart: 'Heart!', flower: 'Flower!', rainbow: 'Rainbow!', butterfly: 'Butterfly!', crown: 'Crown!' };

/* ============================================================ CSS */
const CSS = `
#v-color { padding: 0; overflow: hidden; }
#v-color.mode-pick, #v-color.mode-gal { overflow-y: auto; padding: calc(var(--bar) + 6px) max(16px, env(safe-area-inset-right)) max(24px, env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left)); }
.cb-pick h2.head { margin-top: 0; }
.cb-row { display: flex; gap: 14px; justify-content: center; flex-wrap: wrap; margin: 0 auto 16px; max-width: 1100px; }
.cb-big { flex: 1 1 260px; max-width: 520px; min-height: 120px; border-radius: 30px; background: var(--card); box-shadow: var(--shadow); display: flex; align-items: center; gap: 14px; padding: 10px 18px; font-size: clamp(24px, 3.4vw, 34px); position: relative; overflow: hidden; transition: transform .3s var(--bounce); }
.cb-big::before { content: ""; position: absolute; inset: 0; z-index: -1; background: var(--tb); }
.cb-big .im { width: 104px; height: 104px; flex: none; border-radius: 22px; background: #fff; display: grid; place-items: center; overflow: hidden; box-shadow: 0 3px 0 #0000000d; }
.cb-big .im img, .cb-big .im svg { width: 100%; height: 100%; object-fit: cover; }
.cb-big .n { min-width: 46px; height: 46px; border-radius: 23px; background: #fff; display: grid; place-items: center; font-size: 24px; margin-left: auto; padding: 0 10px; box-shadow: 0 3px 0 #0000000d; }
.cb-big:active { transform: scale(.94); }
.cb-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(200px, 40vw), 1fr)); gap: clamp(10px, 2.4vw, 16px); max-width: 1100px; margin: 0 auto; }
.cb-tile { position: relative; border-radius: 28px; background: #fff; box-shadow: var(--shadow); padding: 10px 10px 8px; display: flex; flex-direction: column; align-items: center; gap: 4px;
  animation: cbIn .6s var(--bounce) both, cbBob 2.6s ease-in-out infinite alternate; animation-delay: calc(min(var(--i), 16) * 45ms), calc(var(--i) * -0.41s); }
.cb-tile img { width: 100%; aspect-ratio: 1; border-radius: 18px; display: block; background: #fff; }
.cb-tile .lbl { font-size: clamp(17px, 2.2vw, 22px); line-height: 1.1; text-align: center; min-height: 1.1em; }
.cb-tile.lk img { filter: grayscale(.2) opacity(.55); }
.cb-tile .lock { position: absolute; left: 50%; top: 40%; transform: translate(-50%, -50%); background: #fff; border-radius: 26px; padding: 6px 14px 6px 8px; display: flex; align-items: center; gap: 4px; font-size: 26px; box-shadow: var(--shadow); white-space: nowrap; }
.cb-tile .lock svg { width: 38px; height: 38px; }
.cb-tile .donemark { position: absolute; top: 4px; right: 4px; width: 40px; height: 40px; filter: drop-shadow(0 2px 0 #0002); }
.cb-tile.pop { animation: cbPop .6s var(--bounce); }
.cb-tile:active { transform: scale(.92); }
@keyframes cbIn { from { opacity: 0; transform: translateY(40px) scale(.7); } }
@keyframes cbBob { from { translate: 0 0; rotate: -1.2deg; } to { translate: 0 -7px; rotate: 1.2deg; } }
@keyframes cbPop { 0% { scale: 1; } 30% { scale: 1.12 .9; } 60% { scale: .95 1.08; } 100% { scale: 1; } }

.cb-draw { position: absolute; left: max(10px, env(safe-area-inset-left)); right: max(10px, env(safe-area-inset-right)); top: calc(var(--bar) + 4px); bottom: max(10px, env(safe-area-inset-bottom));
  display: grid; gap: 10px; touch-action: none; grid-template-columns: auto minmax(0, 1fr) auto; grid-template-areas: "tools stage pal"; align-items: center; }
.cb-tools { grid-area: tools; display: grid; grid-template-columns: repeat(2, var(--tb)); gap: 8px; align-content: center; --tb: min(66px, calc((100vh - var(--bar) - 70px) / 6 - 8px)); }
.cb-tools button { width: var(--tb); height: var(--tb); border-radius: 22px; background: #fff; box-shadow: 0 4px 0 #0000001a, 0 6px 14px #7a4fa822; display: grid; place-items: center; transition: transform .25s var(--bounce), background .2s; position: relative; }
.cb-tools button svg { width: 72%; height: 72%; }
.cb-tools button.on { background: #fff3fa; box-shadow: 0 0 0 4px #ff8fc8, 0 4px 0 #0000001a; transform: scale(1.06); }
.cb-tools button:active { transform: scale(.86); }
.cb-tools button.done { background: linear-gradient(180deg, #8ff0c4, #3cc88e); }
.cb-tools button[disabled] { opacity: .4; }
.cb-stagecell { grid-area: stage; position: relative; width: 100%; height: 100%; display: grid; place-items: center; min-height: 0; }
.cb-stage { position: relative; border-radius: 26px; background: #fff; box-shadow: 0 8px 0 #00000012, 0 14px 34px #7a4fa833; overflow: hidden; touch-action: none; }
.cb-stage canvas { position: absolute; inset: 0; width: 100%; height: 100%; touch-action: none; display: block; }
.cb-stage .ld { position: absolute; inset: 0; display: grid; place-items: center; }
.cb-stage .ld i { width: 60px; height: 60px; animation: cbSpin 1s linear infinite; }
@keyframes cbSpin { to { transform: rotate(360deg); } }
.cb-pal { grid-area: pal; display: grid; grid-template-columns: repeat(3, var(--sw)); gap: 6px; align-content: center; --sw: min(58px, calc((100vh - var(--bar) - 60px) / 9 - 6px)); }
.cb-pal .sw { width: var(--sw); height: var(--sw); border-radius: 50%; border: 4px solid #fff; box-shadow: 0 3px 0 #0000001c; transition: transform .25s var(--bounce); position: relative; }
.cb-pal .sw.on { transform: scale(1.16); box-shadow: 0 0 0 4px #5a3a86, 0 3px 0 #0000001c; z-index: 1; }
.cb-pal .sw .lk { position: absolute; inset: 18%; }
.cb-pal .sw.locked { filter: saturate(.4); }
.cb-pal .st { width: var(--sw); height: var(--sw); border-radius: 18px; background: #fff; box-shadow: 0 3px 0 #0000001c; display: grid; place-items: center; padding: 3px; }
.cb-pal .st img, .cb-pal .st svg { width: 100%; height: 100%; }
.cb-pal .st.on { box-shadow: 0 0 0 4px #ff8fc8, 0 3px 0 #0000001c; }
@media (orientation: portrait) {
  .cb-draw { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr) auto; grid-template-areas: "tools" "stage" "pal"; }
  .cb-tools { display: flex; flex-wrap: wrap; justify-content: center; --tb: min(64px, calc((100vw - 40px) / 6 - 8px)); }
  .cb-pal { grid-template-columns: repeat(9, var(--sw)); justify-content: center; --sw: min(60px, calc((100vw - 44px) / 9 - 6px)); }
}
@media (orientation: portrait) and (min-width: 700px) { .cb-tools { --tb: min(64px, calc((100vw - 40px) / 12 - 8px)); } }
.cb-cele { position: fixed; inset: 0; z-index: 84; display: grid; place-items: center; pointer-events: none; }
.cb-cele .rays { position: absolute; width: 150vmax; height: 150vmax; background: repeating-conic-gradient(#fff6 0 10deg, transparent 10deg 20deg); animation: cbSpin 8s linear infinite, cbFade 2.6s ease-in-out both; }
.cb-cele .fr { position: relative; width: min(64vmin, 520px); padding: 16px; border-radius: 30px; background: linear-gradient(135deg, #fff3b8, #ffd84d 40%, #ffb3d6 70%, #c9a6ff); box-shadow: 0 20px 60px #5a3a8660; animation: cbFrame 2.6s var(--bounce) both; }
.cb-cele .fr img { width: 100%; display: block; border-radius: 18px; background: #fff; }
@keyframes cbFade { 0% { opacity: 0; } 15%, 80% { opacity: 1; } 100% { opacity: 0; } }
@keyframes cbFrame { 0% { transform: scale(.2) rotate(-12deg); opacity: 0; } 18% { transform: scale(1.08) rotate(3deg); opacity: 1; } 28% { transform: scale(1) rotate(0); } 82% { transform: scale(1); opacity: 1; } 100% { transform: translateY(-40vh) scale(.25) rotate(10deg); opacity: 0; } }
.cb-gal .cb-grid .cb-tile img { border-radius: 16px; }
.cb-view { text-align: center; }
.cb-view img { width: min(100%, 560px); border-radius: 22px; box-shadow: var(--shadow); display: block; margin: 8px auto 18px; }
.cb-q { text-align: center; font-size: clamp(30px, 5vw, 44px); }
.cb-q img { width: 160px; border-radius: 18px; box-shadow: var(--shadow); display: block; margin: 6px auto 14px; }
.cb-q .row .btn { min-width: 150px; }
.cb-ponyq { display: flex; gap: 10px; align-items: center; justify-content: center; }
.cb-ponyq .us-pony { width: min(38vw, 220px); height: auto; }
.cb-ponyq .arrow { font-size: 44px; }
.cb-pick-ponies { display: grid; grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); gap: 12px; margin-top: 10px; }
.cb-pick-ponies button { background: #fff7fc; border-radius: 24px; box-shadow: var(--shadow); padding: 6px; font-size: 18px; }
.cb-pick-ponies .us-pony { width: 100%; height: auto; }
@media (prefers-reduced-motion: reduce) { .cb-tile { animation: none; } }
`;

/* ============================================================ view */
let EL = null, MODE = 'pick';
function viewHTML() { return `<style>${CSS}</style><div id="cbRoot"></div>`; }
function setMode(m) { MODE = m; if (EL) { EL.classList.remove('mode-pick', 'mode-draw', 'mode-gal'); EL.classList.add('mode-' + m); EL.scrollTop = 0; } }

/* ---------- picker */
function renderPicker(popId) {
  stopDraw();
  setMode('pick');
  const c = CS(), root = $('#cbRoot', EL);
  const ap = US.stable.active();
  const gal = c.gallery;
  root.innerHTML = `<div class="cb-pick"><h2 class="head">Color</h2>
    <div class="cb-row">
      ${ap ? `<button class="cb-big tap" id="cbMine" style="--tb:linear-gradient(160deg,#ffe0ec,#fff)" data-say="Color my pony!" aria-label="My Pony"><div class="im"><img alt="" src="${thumbFor('pony:' + ap.id)}"></div><span>My Pony</span></button>` : ''}
      <button class="cb-big tap" id="cbGal" style="--tb:linear-gradient(160deg,#fff3c4,#fff)" data-say="My pictures!" aria-label="My Pictures"><div class="im">${gal.length ? `<img alt="" src="${gal[gal.length - 1].img}">` : IC.frame}</div><span>My Pictures</span><span class="n">${gal.length}</span></button>
    </div>
    <div class="cb-grid">${PAGES.map((pg, i) => {
      const lk = pageLocked(pg);
      return `<button class="cb-tile tap${lk ? ' lk' : ''}" data-pg="${pg.id}" style="--i:${i}" aria-label="${esc(pg.name)}"><img alt="" src="${thumbFor(pg.id)}" loading="lazy"><span class="lbl">${esc(pg.name)}</span>${lk ? `<span class="lock">${US.icon('lock')}${pg.lock.gems ? US.gemSVG('#ff6fae') + pg.lock.gems : US.icon('star') + pg.lock.pics}</span>` : ''}${c.done.includes(pg.id) ? `<span class="donemark">${US.icon('star')}</span>` : ''}</button>`;
    }).join('')}</div></div>`;
  $$('.cb-tile', root).forEach(b => b.onclick = () => tapPage(b));
  const mine = $('#cbMine', root); if (mine) mine.onclick = pickMyPony;
  $('#cbGal', root).onclick = () => renderGallery();
  if (popId) { const t = root.querySelector(`[data-pg="${popId}"]`); if (t) { t.classList.add('pop'); t.scrollIntoView({ block: 'center' }); } }
}
function tapPage(b) {
  const pg = PAGE[b.dataset.pg]; if (!pg) return;
  b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
  if (!pageLocked(pg)) { US.say(pg.say); openPage(pg.id); return; }
  US.sfx('boop');
  if (pg.lock.pics) {
    const need = pg.lock.pics - CS().pics;
    US.say(`Finish ${need} more ${need === 1 ? 'picture' : 'pictures'} to open this one!`);
    return;
  }
  const cost = pg.lock.gems, can = US.state.gems >= cost;
  US.sheet(`<div class="cb-q"><img alt="" src="${thumbFor(pg.id)}"><div>${esc(pg.name)}</div><div class="row" style="margin-top:14px">
      <button class="btn big mint" id="cbBuy"${can ? '' : ' disabled style="opacity:.5"'}>${US.icon('lock')} ${US.gemSVG('#fff')} ${cost}</button></div></div>`, (body, close) => {
    $('#cbBuy', body).onclick = () => {
      if (!US.spend(cost)) { US.say(`You need ${cost} gems! Play games to get more gems!`); return; }
      const c = CS(); if (!c.open.includes(pg.id)) c.open.push(pg.id); US.save();
      close(); US.sfx('unlock'); US.celebrate('small'); US.say('Yay! ' + pg.say);
      renderPicker(pg.id);
    };
  }, { say: can ? `Open ${pg.name} for ${cost} gems?` : `${pg.name} needs ${cost} gems. You have ${US.state.gems}. Play games to get more gems!` });
}
function pickMyPony() {
  const list = US.stable.list();
  if (!list.length) return;
  if (list.length === 1) { openPage('pony:' + list[0].id); return; }
  US.sheet(`<div class="cb-q">Which pony?</div><div class="cb-pick-ponies">${list.map(p => `<button class="tap" data-id="${p.id}" data-say="${esc(p.name)}!">${US.pony.svg(p, { size: 120, aura: false })}<div>${esc(p.name.split(' ')[0])}</div></button>`).join('')}</div>`, (body, close) => {
    $$('[data-id]', body).forEach(b => b.onclick = () => { close(); US.stable.setActive(b.dataset.id); openPage('pony:' + b.dataset.id); });
  }, { say: 'Which pony do you want to color?' });
}

/* ---------- gallery */
function renderGallery() {
  stopDraw();
  setMode('gal');
  const c = CS(), root = $('#cbRoot', EL);
  const items = c.gallery.slice().reverse();
  root.innerHTML = `<div class="cb-gal"><h2 class="head">My Pictures</h2>
    <div class="cb-row"><button class="btn big alt" id="cbBackPick" data-say="Pictures!">${IC.palette} Color</button></div>
    ${items.length ? `<div class="cb-grid">${items.map((g, i) => `<button class="cb-tile tap" data-g="${g.id}" style="--i:${i}" aria-label="Picture"><img alt="" src="${g.img}"></button>`).join('')}</div>`
      : `<div class="soon-bubble" style="display:block;width:fit-content;margin:30px auto">${IC.frame.replace('<svg', '<svg style="width:90px;height:90px;margin:auto"')}</div>`}</div>`;
  $('#cbBackPick', root).onclick = () => renderPicker();
  $$('[data-g]', root).forEach(b => b.onclick = () => viewPicture(b.dataset.g));
}
function viewPicture(id) {
  const c = CS(), g = c.gallery.find(x => x.id === id); if (!g) return;
  US.sfx('pop');
  US.sheet(`<div class="cb-view"><img alt="" src="${g.img}"><div class="row"><button class="btn big" id="cbDel" style="background:linear-gradient(180deg,#ff9fb0,#ff5f7e);box-shadow:0 6px 0 #c93a5a">${IC.trash}</button></div></div>`, (body, close) => {
    $('#cbDel', body).onclick = () => { close(); confirmDelete(g); };
  }, { say: 'So pretty!' });
}
function confirmDelete(g) {
  US.sheet(`<div class="cb-q"><img alt="" src="${g.img}"><div>Throw away?</div><div class="row" style="margin-top:16px">
      <button class="btn big mint" id="cbNo" aria-label="Keep it">${US.icon('heart')} Keep</button>
      <button class="btn big" id="cbYes" aria-label="Throw away" style="background:linear-gradient(180deg,#ff9fb0,#ff5f7e);box-shadow:0 6px 0 #c93a5a">${IC.trash}</button></div></div>`, (body, close) => {
    $('#cbNo', body).onclick = () => { close(); US.say('Keep it!'); };
    $('#cbYes', body).onclick = () => {
      const c = CS(); c.gallery = c.gallery.filter(x => x.id !== g.id); US.saveNow();
      close(); US.sfx('whoosh'); US.say('All gone!'); renderGallery();
    };
  }, { say: 'Throw away this picture? Tap the heart to keep it.', sticky: true });
}

/* ============================================================ the drawing screen */
let D = null; // the open page's drawing state
const WIP = new Map(); // pageId -> {paint canvas, smap, stickers, twinkles}

function openPage(id) {
  setMode('draw');
  const root = $('#cbRoot', EL);
  root.innerHTML = `<div class="cb-draw" id="cbDraw">
    <div class="cb-tools" id="cbTools"></div>
    <div class="cb-stagecell" id="cbCell"><div class="cb-stage" id="cbStage"><div class="ld"><i>${US.icon('sparkle', '#ff8fc8')}</i></div></div></div>
    <div class="cb-pal" id="cbPal"></div></div>`;
  const dpr = Math.min(2.5, window.devicePixelRatio || 1);
  const R = Math.max(900, Math.min(1400, Math.round(Math.max(innerWidth, innerHeight) * .78 * dpr)));
  D = { id, R, tool: 'fill', color: '#ff7eb6', special: null, size: 1, sticker: 'star', undo: [], undoBytes: 0, stickers: [], twinkles: [], parts: [], anim: null, actions: 0, act: 0, ready: false, pointer: null };
  paintTools(); paintPalette();
  const stage = $('#cbStage', root);
  const mk = cls => { const c = document.createElement('canvas'); c.width = c.height = R; c.className = cls; stage.appendChild(c); return c; };
  D.paint = mk('paint'); D.line = mk('line'); D.stk = mk('stk'); D.fx = mk('fx');
  D.pctx = D.paint.getContext('2d', { willReadFrequently: true });
  D.lctx = D.line.getContext('2d'); D.sctx = D.stk.getContext('2d'); D.fctx = D.fx.getContext('2d');
  D.snap = document.createElement('canvas'); D.snap.width = D.snap.height = R; D.snapCtx = D.snap.getContext('2d', { willReadFrequently: true });
  D.pctx.fillStyle = '#fff'; D.pctx.fillRect(0, 0, R, R);
  D.smap = new Uint8Array(R * R);
  fitStage();
  D.ro = window.ResizeObserver ? new ResizeObserver(fitStage) : null;
  if (D.ro) D.ro.observe($('#cbCell', root)); else window.addEventListener('resize', fitStage);
  bindPointer(D.fx);
  loadLineArt(id).then(() => {
    if (!D || D.id !== id) return;
    const ld = stage.querySelector('.ld'); if (ld) ld.remove();
    const w = WIP.get(id);
    if (w) { D.pctx.drawImage(w.paint, 0, 0); D.smap.set(w.smap); D.stickers = w.stickers; D.twinkles = w.twinkles; D.actions = w.actions; redrawStickers(); }
    D.ready = true; startLoop();
  });
}
function fitStage() {
  if (!D) return;
  const cell = $('#cbCell'), st = $('#cbStage'); if (!cell || !st) return;
  const r = cell.getBoundingClientRect(), side = Math.max(120, Math.floor(Math.min(r.width, r.height)));
  st.style.width = st.style.height = side + 'px';
}
function stopDraw() {
  if (!D) return;
  finishFill();
  if (D.ready && D.actions > 0) { // keep the picture for this session
    const c = document.createElement('canvas'); c.width = c.height = D.R; c.getContext('2d').drawImage(D.paint, 0, 0);
    WIP.delete(D.id); WIP.set(D.id, { paint: c, smap: D.smap.slice(), stickers: D.stickers, twinkles: D.twinkles, actions: D.actions });
    while (WIP.size > 3) WIP.delete(WIP.keys().next().value);
  }
  if (D.ro) D.ro.disconnect(); else window.removeEventListener('resize', fitStage);
  cancelAnimationFrame(D.raf);
  D = null;
}

/* ---------- tools and palette */
const TOOLS = [
  { id: 'back', say: 'Pictures!', icon: () => IC.back },
  { id: 'fill', say: 'Fill!', icon: () => IC.fill(curCss()) },
  { id: 'crayon', say: 'Crayon!', icon: () => IC.crayon(curCss()) },
  { id: 'rainbow', say: 'Rainbow brush!', icon: () => IC.rainbow },
  { id: 'glitter', say: 'Glitter!', icon: () => IC.glitter },
  { id: 'stars', say: 'Stars!', icon: () => IC.stars },
  { id: 'hearts', say: 'Hearts!', icon: () => IC.hearts },
  { id: 'sticker', say: 'Stickers!', icon: () => IC.sticker },
  { id: 'eraser', say: 'Eraser!', icon: () => IC.eraser },
  { id: 'size', say: '', icon: () => IC.size(D.size) },
  { id: 'undo', say: 'Undo!', icon: () => IC.undo },
  { id: 'done', say: '', icon: () => IC.done },
];
const SIZE_SAY = ['Small!', 'Medium!', 'Big!'];
function curCss() { if (!D) return '#ff7eb6'; if (D.special) return D.special === 'gold' ? '#ffd84d' : D.special === 'galaxy' ? '#5a34a8' : '#ff8fc8'; return D.color; }
function paintTools() {
  const host = $('#cbTools'); if (!host || !D) return;
  host.innerHTML = TOOLS.map(t => `<button class="tap${D.tool === t.id ? ' on' : ''}${t.id === 'done' ? ' done' : ''}" data-t="${t.id}"${t.say ? ` data-say="${t.say}"` : ''} aria-label="${t.id}"${t.id === 'undo' && !D.undo.length ? ' disabled' : ''}>${t.icon()}</button>`).join('');
  $$('button', host).forEach(b => b.onclick = () => toolTap(b.dataset.t, b));
}
function toolTap(t, b) {
  if (!D) return;
  if (t === 'back') { renderPicker(); return; }
  if (t === 'undo') { doUndo(); return; }
  if (t === 'done') { doDone(b); return; }
  if (t === 'size') { D.size = (D.size + 1) % 3; US.say(SIZE_SAY[D.size]); paintTools(); return; }
  const wasSticker = D.tool === 'sticker';
  D.tool = t; paintTools();
  if (t === 'sticker' || wasSticker) paintPalette();
  if ((t === 'fill' || t === 'crayon') && !D.saidPick) { D.saidPick = true; setTimeout(() => US.say('Pick a color!'), 700); }
}
function paintPalette() {
  const host = $('#cbPal'); if (!host || !D) return;
  if (D.tool === 'sticker') {
    const ponies = US.stable.list().slice(-6);
    const items = Object.keys(STICK_ART).map(k => ({ k, html: `<img alt="" src="${dataURL(STICK_ART[k])}">`, say: STICK_SAY[k] }))
      .concat(ponies.map(p => ({ k: 'pony:' + p.id, html: US.pony.svg(p, { size: 64, aura: false, shadow: false }), say: p.name + '!' })));
    host.innerHTML = items.map(it => `<button class="st tap${D.sticker === it.k ? ' on' : ''}" data-k="${it.k}" data-say="${esc(it.say)}" aria-label="sticker">${it.html}</button>`).join('');
    $$('.st', host).forEach(b => b.onclick = () => { D.sticker = b.dataset.k; $$('.st', host).forEach(x => x.classList.toggle('on', x === b)); });
    return;
  }
  host.innerHTML = COLORS.map(([c, n]) => `<button class="sw tap${!D.special && D.color === c ? ' on' : ''}" data-c="${c}" data-say="${n}!" style="background:${c}" aria-label="${n}"></button>`).join('') +
    SPECIALS.map(s => { const lk = !specialOwned(s); return `<button class="sw tap${D.special === s.id ? ' on' : ''}${lk ? ' locked' : ''}" data-s="${s.id}" style="background:${s.css}" aria-label="${s.name}">${lk ? `<span class="lk">${US.icon('lock')}</span>` : ''}</button>`; }).join('');
  $$('.sw', host).forEach(b => b.onclick = () => {
    if (b.dataset.s) {
      const s = SPECIALS.find(x => x.id === b.dataset.s);
      if (!specialOwned(s)) { const need = s.pics - CS().pics; US.sfx('boop'); US.say(`Finish ${need} more ${need === 1 ? 'picture' : 'pictures'} to get ${s.name}!`); return; }
      D.special = s.id; US.say(s.name + '!'); US.sfx('sparkle');
    } else { D.special = null; D.color = b.dataset.c; }
    $$('.sw', host).forEach(x => x.classList.toggle('on', x === b));
    if (['sticker', 'eraser'].includes(D.tool)) D.tool = 'fill';
    paintTools();
  });
}

/* ---------- the line art: raster, ink layer, wall masks */
function loadImage(src) { return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; }); }
function loadLineArt(id) {
  const R = D.R, svg = svgFor(id);
  return loadImage(dataURL(svg)).then(im => {
    if (!D) return;
    const c = document.createElement('canvas'); c.width = c.height = R; const x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#fff'; x.fillRect(0, 0, R, R); x.drawImage(im, 0, 0, R, R);
    const src = x.getImageData(0, 0, R, R), s = src.data, n = R * R;
    const out = D.lctx.createImageData(R, R), o = out.data, wall = new Uint8Array(n);
    for (let i = 0, j = 0; i < n; i++, j += 4) {
      const lum = (s[j] * 299 + s[j + 1] * 587 + s[j + 2] * 114) / 1000;
      let a = (255 - lum) * 1.38; a = a > 255 ? 255 : a < 0 ? 0 : a;
      o[j] = INK_RGB[0]; o[j + 1] = INK_RGB[1]; o[j + 2] = INK_RGB[2]; o[j + 3] = a;
      if (lum < 205) wall[i] = 1;
    }
    D.lctx.putImageData(out, 0, 0);
    D.wall = wall;
    D.gap = Math.max(2, Math.round(R / 600 * 1.4));
    D.dil = dilate(wall, R, D.gap);
    D.visit = new Uint32Array(n); D.gen = 1;
    D.Q = new Int32Array(n);
    if (id.indexOf('pony:') === 0) D.ponyId = id.slice(5);
  });
}
function dilate(m, R, g) {
  const n = R * R, h = new Uint8Array(n), out = new Uint8Array(n);
  for (let y = 0; y < R; y++) { // horizontal max filter by running count
    const row = y * R; let cnt = 0;
    for (let x = 0; x < Math.min(g, R); x++) cnt += m[row + x];
    for (let x = 0; x < R; x++) { if (x + g < R) cnt += m[row + x + g]; if (x - g - 1 >= 0) cnt -= m[row + x - g - 1]; h[row + x] = cnt > 0 ? 1 : 0; }
  }
  for (let x = 0; x < R; x++) {
    let cnt = 0;
    for (let y = 0; y < Math.min(g, R); y++) cnt += h[y * R + x];
    for (let y = 0; y < R; y++) { if (y + g < R) cnt += h[(y + g) * R + x]; if (y - g - 1 >= 0) cnt -= h[(y - g - 1) * R + x]; out[y * R + x] = cnt > 0 ? 1 : 0; }
  }
  return out;
}

/* ---------- pointer input */
function toCanvas(e) {
  const r = D.fx.getBoundingClientRect();
  return [(e.clientX - r.left) * D.R / r.width, (e.clientY - r.top) * D.R / r.height];
}
function bindPointer(cv) {
  cv.addEventListener('pointerdown', e => {
    if (!D || !D.ready || D.pointer != null) return;
    e.preventDefault();
    try { cv.setPointerCapture(e.pointerId); } catch (er) {}
    D.pointer = e.pointerId;
    finishFill();
    const [x, y] = toCanvas(e);
    begin(x, y, e);
  });
  const move = e => {
    if (!D || e.pointerId !== D.pointer) return;
    e.preventDefault();
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    (evs.length ? evs : [e]).forEach(ev => { const [x, y] = toCanvas(ev); drag(x, y); });
  };
  cv.addEventListener('pointermove', move);
  const up = e => { if (!D || e.pointerId !== D.pointer) return; D.pointer = null; end(); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('contextmenu', e => e.preventDefault());
}
const SIZES = [9, 20, 38]; // page units
function unit() { return D.R / PW; }
function begin(x, y, e) {
  const t = D.tool;
  D.act++;
  if (t === 'fill') { D.stroke = null; fillAt(x, y, e); return; }
  if (t === 'sticker') { placeSticker(x, y); return; }
  // brushes, stamps, eraser: snapshot first so undo keeps only the changed box
  D.snapCtx.clearRect(0, 0, D.R, D.R); D.snapCtx.drawImage(D.paint, 0, 0);
  const w = SIZES[D.size] * unit() * (t === 'eraser' ? 1.5 : 1);
  D.stroke = { t, x, y, w, minx: x, miny: y, maxx: x, maxy: y, dist: 0, hue: Math.random() * 360, lastStamp: -1e9, removed: [] };
  if (t === 'glitter') US.sfx('sparkle');
  if (t === 'eraser') eraseStickers(x, y, w);
  dab(x, y, x, y);
  burst(x, y, 6, t === 'glitter' ? 'gold' : null);
}
function drag(x, y) {
  const s = D.stroke;
  if (D.dragSticker) { D.dragSticker.x = x; D.dragSticker.y = y; redrawStickers(); return; }
  if (!s) return;
  const dx = x - s.x, dy = y - s.y, d = Math.hypot(dx, dy);
  if (d < .6) return;
  dab(s.x, s.y, x, y);
  if (s.t === 'eraser') eraseStickers(x, y, s.w);
  s.dist += d; s.x = x; s.y = y;
}
function end() {
  if (D.dragSticker) { const st = D.dragSticker; D.dragSticker = null; pushUndo({ added: [st] }); US.sfx('pop'); burst(st.x, st.y, 10); D.actions++; return; }
  const s = D.stroke; if (!s) return; D.stroke = null;
  const pad = s.w + 6 * unit();
  const bx = Math.max(0, Math.floor(s.minx - pad)), by = Math.max(0, Math.floor(s.miny - pad));
  const bw = Math.min(D.R, Math.ceil(s.maxx + pad)) - bx, bh = Math.min(D.R, Math.ceil(s.maxy + pad)) - by;
  if (bw > 0 && bh > 0) pushUndo({ patch: { x: bx, y: by, data: D.snapCtx.getImageData(bx, by, bw, bh) }, removed: s.removed, tw: D.act });
  if (s.t !== 'eraser') D.actions++;
}
/* one segment of whatever the brush is */
function dab(x0, y0, x1, y1) {
  const s = D.stroke, c = D.pctx, w = s.w;
  s.minx = Math.min(s.minx, x0, x1); s.miny = Math.min(s.miny, y0, y1); s.maxx = Math.max(s.maxx, x0, x1); s.maxy = Math.max(s.maxy, y0, y1);
  c.save(); c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = w;
  if (s.t === 'crayon' || s.t === 'eraser') {
    c.strokeStyle = s.t === 'eraser' ? '#ffffff' : crayonPaint();
    seg(c, x0, y0, x1, y1);
  } else if (s.t === 'rainbow') {
    const len = Math.hypot(x1 - x0, y1 - y0), steps = Math.max(1, Math.ceil(len / (w * .25)));
    for (let i = 0; i < steps; i++) {
      const a = i / steps, b = (i + 1) / steps;
      c.strokeStyle = `hsl(${(s.hue + (s.dist + len * a) / unit() * 1.1) % 360},95%,66%)`;
      seg(c, x0 + (x1 - x0) * a, y0 + (y1 - y0) * a, x0 + (x1 - x0) * b, y0 + (y1 - y0) * b);
    }
  } else if (s.t === 'glitter') {
    c.globalAlpha = .55; c.strokeStyle = solidOf(); seg(c, x0, y0, x1, y1); c.globalAlpha = 1;
    const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(len / (w * .18)));
    for (let i = 0; i < n; i++) {
      const a = Math.random(), px = x0 + (x1 - x0) * a + (Math.random() - .5) * w, py = y0 + (y1 - y0) * a + (Math.random() - .5) * w;
      const r = (1 + Math.random() * 2.2) * unit();
      c.fillStyle = ['#ffffff', '#fff3a6', '#ffd84d', '#ffc6ec', lighten(solidOf(), .45)][Math.floor(Math.random() * 5)];
      if (Math.random() < .25) sparkPath(c, px, py, r * 2.4); else { c.beginPath(); c.arc(px, py, r, 0, TAU); c.fill(); }
      if (Math.random() < .08 && D.twinkles.length < 260) D.twinkles.push({ x: px, y: py, s: (4 + Math.random() * 6) * unit(), ph: Math.random() * TAU, act: D.act });
    }
  } else if (s.t === 'stars' || s.t === 'hearts') {
    const gap = w * 2.1, len = Math.hypot(x1 - x0, y1 - y0);
    const total = s.dist + len;
    if (s.lastStamp < -1e8) { stamp(c, x0, y0, s); s.lastStamp = 0; }
    while (s.lastStamp + gap <= total) {
      s.lastStamp += gap; const a = len ? (s.lastStamp - s.dist) / len : 0;
      stamp(c, x0 + (x1 - x0) * a, y0 + (y1 - y0) * a, s);
    }
    s.minx -= w * 1.2; s.miny -= w * 1.2; s.maxx += w * 1.2; s.maxy += w * 1.2;
  }
  c.restore();
}
function seg(c, x0, y0, x1, y1) { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1 + (x0 === x1 && y0 === y1 ? .01 : 0), y1); c.stroke(); }
const PAT = new Map();
function crayonPaint() {
  if (D.special) return specialPattern(D.special);
  const key = D.color + D.R; if (PAT.has(key)) return PAT.get(key);
  const t = document.createElement('canvas'), n = 96; t.width = t.height = n; const x = t.getContext('2d');
  x.fillStyle = D.color; x.fillRect(0, 0, n, n);
  const [r, g, b] = hex2rgb(D.color);
  for (let i = 0; i < 900; i++) { const lt = Math.random() < .7; x.fillStyle = lt ? 'rgba(255,255,255,.28)' : `rgba(${r * .7 | 0},${g * .7 | 0},${b * .7 | 0},.22)`; x.fillRect(Math.random() * n, Math.random() * n, 1 + Math.random() * 2.2, 1 + Math.random()); }
  const p = D.pctx.createPattern(t, 'repeat'); PAT.set(key, p); return p;
}
function specialPattern(id) {
  const key = id + D.R; if (PAT.has(key)) return PAT.get(key);
  const n = 256, t = document.createElement('canvas'); t.width = t.height = n; const x = t.getContext('2d'), im = x.createImageData(n, n), L = LUT[id];
  for (let yy = 0; yy < n; yy++) for (let xx = 0; xx < n; xx++) {
    const j = (yy * n + xx) * 4; const [r, g, b] = specialAt(id, xx / n, yy / n, xx, yy, L);
    im.data[j] = r; im.data[j + 1] = g; im.data[j + 2] = b; im.data[j + 3] = 255;
  }
  x.putImageData(im, 0, 0); const p = D.pctx.createPattern(t, 'repeat'); PAT.set(key, p); return p;
}
function solidOf() { return D.special ? (D.special === 'gold' ? '#ffcc33' : D.special === 'galaxy' ? '#6a3cc0' : `hsl(${(Date.now() / 8) % 360},90%,65%)`) : D.color; }
function lighten(hex, t) { if (hex[0] !== '#') return '#fff'; const [r, g, b] = hex2rgb(hex); return rgb2hex(r + (255 - r) * t, g + (255 - g) * t, b + (255 - b) * t); }
function sparkPath(c, x, y, r) { c.beginPath(); c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r); c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); c.fill(); }
function heartPath(c, x, y, s) { c.beginPath(); c.moveTo(x, y + s * .92); c.bezierCurveTo(x - s * 1.45, y, x - s * .95, y - s * 1.12, x, y - s * .38); c.bezierCurveTo(x + s * .95, y - s * 1.12, x + s * 1.45, y, x, y + s * .92); c.closePath(); }
function starPath(c, x, y, R, rot) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + rot + i * Math.PI / 5, r = i % 2 ? R * .48 : R; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.closePath(); }
function stamp(c, x, y, s) {
  const R = s.w * (.85 + Math.random() * .35), rot = (Math.random() - .5) * .9;
  let col;
  if (D.special === 'rainbow') col = `hsl(${(s.hue += 47) % 360},92%,64%)`;
  else if (D.special === 'gold') col = '#ffcc33'; else if (D.special === 'galaxy') col = '#6a3cc0'; else col = D.color;
  c.save(); c.lineJoin = 'round'; c.fillStyle = col; c.strokeStyle = D.special ? '#ffffff' : shadeCss(col); c.lineWidth = Math.max(2, R * .12);
  if (s.t === 'stars') starPath(c, x, y, R, rot); else { c.translate(x, y); c.rotate(rot); heartPath(c, 0, 0, R * .9); c.setTransform(1, 0, 0, 1, 0, 0); }
  c.fill(); c.stroke();
  c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.ellipse(x - R * .3, y - R * .28, R * .16, R * .1, -.6, 0, TAU); c.fill();
  c.restore();
  if (D.special === 'galaxy') { c.fillStyle = '#fff'; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(x + (Math.random() - .5) * R, y + (Math.random() - .5) * R * .8, R * .06, 0, TAU); c.fill(); } }
  US.sfx('pop'); burst(x, y, 4);
}
function shadeCss(hex) { if (hex[0] !== '#') return '#fff'; const [r, g, b] = hex2rgb(hex); return rgb2hex(r * .72, g * .72, b * .78); }

/* ---------- tap-to-fill with a ripple */
function specialAt(id, u, v, x, y, L) {
  L = L || LUT[id];
  if (id === 'rainbow') { const i = Math.floor(((u * .62 + v * .38) % 1) * 255) * 3; return [L[i], L[i + 1], L[i + 2]]; }
  if (id === 'gold') { const t = Math.max(0, Math.min(1, v * .75 + .25 * (Math.sin(u * 9 + v * 4) * .5 + .5))); const i = Math.floor(t * 255) * 3; return [L[i], L[i + 1], L[i + 2]]; }
  // galaxy: deep purple swirl with stars
  const du = u - .5, dv = v - .5, rr = Math.min(1, Math.sqrt(du * du + dv * dv) * 1.6 + .12 * Math.sin(Math.atan2(dv, du) * 3 + rr0(u, v)));
  const i = Math.floor(Math.max(0, rr) * 255) * 3; let r = L[i], g = L[i + 1], b = L[i + 2];
  const cs = 5, hx = Math.floor(x / cs), hy = Math.floor(y / cs), h = hash(hx, hy);
  if (h < .018) { const cx = hx * cs + cs / 2, cy = hy * cs + cs / 2, d = Math.hypot(x - cx, y - cy); if (d < 1.9 + h * 60) { const k = h < .006 ? [255, 214, 245] : [255, 255, 255]; r = k[0]; g = k[1]; b = k[2]; } }
  const neb = Math.sin(u * 7.1 + v * 3.3) * Math.sin(v * 5.7 - u * 2.1); if (neb > .55) { const t = (neb - .55) * 1.4; r += (255 - r) * t * .35; g += (120 - g) * t * .2; b += (230 - b) * t * .3; }
  return [r, g, b];
}
const rr0 = (u, v) => u * 4 + v * 2;
function hash(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function fillAt(fx0, fy0, e) {
  const R = D.R, wall = D.dil, Q = D.Q, V = D.visit;
  let sx = Math.round(fx0), sy = Math.round(fy0);
  sx = Math.max(0, Math.min(R - 1, sx)); sy = Math.max(0, Math.min(R - 1, sy));
  let seed = sy * R + sx;
  if (wall[seed]) { // tapped on a line: find the nearest open pixel
    let best = -1, bd = 1e9; const rad = Math.round(14 * unit());
    for (let dy = -rad; dy <= rad; dy += 1) for (let dx = -rad; dx <= rad; dx += 1) {
      const x = sx + dx, y = sy + dy; if (x < 0 || y < 0 || x >= R || y >= R) continue;
      const d = dx * dx + dy * dy; if (d < bd && !wall[y * R + x]) { bd = d; best = y * R + x; }
    }
    if (best < 0) { US.sfx('boop'); return; }
    seed = best; sx = seed % R; sy = (seed / R) | 0;
  }
  const gen = ++D.gen; if (gen > 4e9) { V.fill(0); D.gen = 1; }
  let n = 0, head = 0; Q[n++] = seed; V[seed] = gen;
  let minx = sx, maxx = sx, miny = sy, maxy = sy;
  while (head < n) {
    const i = Q[head++], x = i % R, y = (i - x) / R;
    if (x < minx) minx = x; else if (x > maxx) maxx = x;
    if (y < miny) miny = y; else if (y > maxy) maxy = y;
    if (x > 0) { const j = i - 1; if (V[j] !== gen && !wall[j]) { V[j] = gen; Q[n++] = j; } }
    if (x < R - 1) { const j = i + 1; if (V[j] !== gen && !wall[j]) { V[j] = gen; Q[n++] = j; } }
    if (y > 0) { const j = i - R; if (V[j] !== gen && !wall[j]) { V[j] = gen; Q[n++] = j; } }
    if (y < R - 1) { const j = i + R; if (V[j] !== gen && !wall[j]) { V[j] = gen; Q[n++] = j; } }
  }
  const core = n, NN = R * R;
  // grow back under the lines (into dilated-wall pixels only) by gap+2 steps
  let from = 0, to = n;
  for (let step = 0; step < D.gap + 2; step++) {
    for (let q = from; q < to; q++) {
      const i = Q[q], x = i % R; let j;
      if (x > 0) { j = i - 1; if (V[j] !== gen && wall[j]) { V[j] = gen; Q[n++] = j; } }
      if (x < R - 1) { j = i + 1; if (V[j] !== gen && wall[j]) { V[j] = gen; Q[n++] = j; } }
      j = i - R; if (j >= 0 && V[j] !== gen && wall[j]) { V[j] = gen; Q[n++] = j; }
      j = i + R; if (j < NN && V[j] !== gen && wall[j]) { V[j] = gen; Q[n++] = j; }
    }
    from = to; to = n;
  }
  for (let q = core; q < n; q++) { const i = Q[q], x = i % R, y = (i - x) / R; if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y; }
  const bx = minx, by = miny, bw = maxx - minx + 1, bh = maxy - miny + 1;
  // distance buckets from the tap: the reveal order
  const dist = new Uint16Array(n); let maxD = 0;
  for (let q = 0; q < n; q++) { const i = Q[q], x = i % R, y = (i - x) / R, d = Math.sqrt((x - sx) * (x - sx) + (y - sy) * (y - sy)) | 0; dist[q] = d; if (d > maxD) maxD = d; }
  const cnt = new Uint32Array(maxD + 2); for (let q = 0; q < n; q++) cnt[dist[q] + 1]++;
  for (let d = 1; d < cnt.length; d++) cnt[d] += cnt[d - 1];
  const order = new Int32Array(n), pos = cnt.slice(0, maxD + 1);
  for (let q = 0; q < n; q++) order[pos[dist[q]]++] = Q[q];
  // colour for every region pixel, written into the box
  const img = D.pctx.getImageData(bx, by, bw, bh), before = new ImageData(new Uint8ClampedArray(img.data), bw, bh);
  const smapBefore = new Uint8Array(bw * bh);
  for (let yy = 0; yy < bh; yy++) smapBefore.set(D.smap.subarray((by + yy) * R + bx, (by + yy) * R + bx + bw), yy * bw);
  const sp = D.special, code = sp ? SPECIALS.find(s => s.id === sp).code : 0;
  const solid = sp ? null : hex2rgb(D.color), L = sp ? LUT[sp] : null;
  pushUndo({ patch: { x: bx, y: by, data: before, smap: smapBefore } });
  US.sfx('pop'); setTimeout(() => US.sfx('sparkle'), 90);
  burst(sx, sy, 14, sp);
  D.actions++;
  const ms = 260 + Math.min(420, maxD / unit() * 1.1);
  D.anim = { img, order, cnt, maxD, done: 0, start: performance.now(), ms, bx, by, bw, bh, solid, sp, L, code, front: Math.round(10 * unit()), edge: 0 };
  startLoop();
}
function colorFor(a, i) {
  const R = D.R, x = i % R, y = (i - x) / R;
  if (a.solid) return a.solid;
  return specialAt(a.sp, (x - a.bx) / Math.max(1, a.bw), (y - a.by) / Math.max(1, a.bh), x, y, a.L);
}
function stepFill(now) {
  const a = D.anim; if (!a) return;
  const t = Math.min(1, (now - a.start) / a.ms), e = 1 - Math.pow(1 - t, 2.2);
  const r = t >= 1 ? a.maxD + a.front + 1 : Math.floor(a.maxD * e);
  const R = D.R, d = a.img.data, bw = a.bw;
  // pixels behind the front get their final colour
  const fin = Math.max(0, Math.min(a.maxD + 1, r - a.front));
  const finEnd = a.cnt[Math.min(fin, a.maxD + 1)];
  for (let q = a.done; q < finEnd; q++) {
    const i = a.order[q], x = i % R, y = (i - x) / R, j = ((y - a.by) * bw + (x - a.bx)) * 4, c = colorFor(a, i);
    d[j] = c[0]; d[j + 1] = c[1]; d[j + 2] = c[2]; d[j + 3] = 255; D.smap[i] = a.code;
  }
  a.done = Math.max(a.done, finEnd);
  // the wave front: a bright band
  const frEnd = a.cnt[Math.min(Math.max(0, r), a.maxD + 1)];
  for (let q = a.done; q < frEnd; q++) {
    const i = a.order[q], x = i % R, y = (i - x) / R, j = ((y - a.by) * bw + (x - a.bx)) * 4, c = colorFor(a, i);
    d[j] = c[0] + (255 - c[0]) * .6; d[j + 1] = c[1] + (255 - c[1]) * .6; d[j + 2] = c[2] + (255 - c[2]) * .6; d[j + 3] = 255;
  }
  D.pctx.putImageData(a.img, a.bx, a.by);
  if (t >= 1 && a.done >= a.order.length) D.anim = null;
}
function finishFill() { if (D && D.anim) { D.anim.start = -1e9; stepFill(performance.now()); D.anim = null; } }

/* ---------- stickers */
const STK_IMG = {};
function stickerImage(k) {
  if (STK_IMG[k]) return STK_IMG[k];
  if (k.indexOf('pony:') === 0) {
    const p = US.stable.get(k.slice(5)); if (!p) return null;
    const c = US.pony.canvas(p, { size: 384, aura: false, shadow: false });
    if (!c.loaded && c.ready) c.ready.then(() => { if (D) redrawStickers(); });
    STK_IMG[k] = c; return c;
  }
  const im = new Image(); im.onload = () => { if (D) redrawStickers(); }; im.src = dataURL(STICK_ART[k].replace('<svg ', '<svg width="300" height="300" '));
  STK_IMG[k] = im; return im;
}
function placeSticker(x, y) {
  const k = D.sticker, pony = k.indexOf('pony:') === 0;
  const s = (pony ? 150 : 74) * [.7, 1, 1.4][D.size] * unit();
  const st = { k, x, y, s, r: pony ? 0 : (Math.random() - .5) * .5, born: performance.now() };
  stickerImage(k);
  D.stickers.push(st); D.dragSticker = st;
  US.sfx('boop'); startLoop(); redrawStickers();
}
function redrawStickers() {
  if (!D) return;
  const c = D.sctx, now = performance.now(); c.clearRect(0, 0, D.R, D.R);
  D.stickers.forEach(st => {
    const im = stickerImage(st.k); if (!im) return;
    if (im instanceof HTMLImageElement && !im.complete) return;
    const age = (now - (st.born || 0)) / 420, sc = age >= 1 ? 1 : popEase(age);
    c.save(); c.translate(st.x, st.y); c.rotate(st.r); c.scale(sc, sc);
    c.shadowColor = 'rgba(90,58,134,.25)'; c.shadowBlur = st.s * .06; c.shadowOffsetY = st.s * .03;
    c.drawImage(im, -st.s / 2, -st.s / 2, st.s, st.s); c.restore();
  });
}
const popEase = t => { const c1 = 1.70158 * 1.6, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
function eraseStickers(x, y, w) {
  for (let i = D.stickers.length - 1; i >= 0; i--) {
    const st = D.stickers[i]; if (Math.hypot(st.x - x, st.y - y) < st.s * .4 + w * .5) { D.stickers.splice(i, 1); D.stroke.removed.push(st); US.sfx('pop'); burst(st.x, st.y, 8); }
  }
  for (let i = D.twinkles.length - 1; i >= 0; i--) { const t = D.twinkles[i]; if (Math.hypot(t.x - x, t.y - y) < w * .6) D.twinkles.splice(i, 1); }
  redrawStickers();
}

/* ---------- undo */
function pushUndo(u) {
  D.undo.push(u);
  if (u.patch) D.undoBytes += u.patch.data.data.length;
  while (D.undo.length > 30 || D.undoBytes > 90e6) { const o = D.undo.shift(); if (o.patch) D.undoBytes -= o.patch.data.data.length; }
  const b = $('#cbTools [data-t="undo"]'); if (b) b.disabled = false;
}
function doUndo() {
  finishFill();
  const u = D.undo.pop();
  if (!u) { US.say('Nothing to undo!'); return; }
  US.sfx('whoosh');
  if (u.patch) {
    D.undoBytes -= u.patch.data.data.length;
    D.pctx.putImageData(u.patch.data, u.patch.x, u.patch.y);
    if (u.patch.smap) { const p = u.patch, w = p.data.width; for (let yy = 0; yy < p.data.height; yy++) D.smap.set(p.smap.subarray(yy * w, yy * w + w), (p.y + yy) * D.R + p.x); }
  }
  if (u.added) u.added.forEach(st => { const i = D.stickers.indexOf(st); if (i >= 0) D.stickers.splice(i, 1); });
  if (u.removed && u.removed.length) D.stickers.push(...u.removed);
  if (u.tw) D.twinkles = D.twinkles.filter(t => t.act !== u.tw);
  D.actions = Math.max(0, D.actions - 1);
  redrawStickers();
  const b = $('#cbTools [data-t="undo"]'); if (b) b.disabled = !D.undo.length;
}

/* ---------- FX: sparkle bursts, twinkling glitter, the fill animation */
function burst(x, y, n, kind) {
  if (!D) return;
  const cols = kind === 'gold' ? ['#fff', '#ffe066', '#ffd84d', '#fff3b8'] : kind === 'galaxy' ? ['#fff', '#d9b8ff', '#ff9ae6'] : ['#fff', '#ffe066', '#ff9ad0', '#b9a0ff', '#8fd6ff'];
  D.parts = D.parts || [];
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, sp = (2 + Math.random() * 5) * unit();
    D.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - unit(), life: 0, max: 26 + Math.random() * 18, s: (5 + Math.random() * 7) * unit(), c: cols[i % cols.length], r: Math.random() * TAU });
  }
  startLoop();
}
function startLoop() {
  if (!D || D.looping) return;
  D.looping = true;
  const tick = now => {
    if (!D) return;
    if (D.anim) stepFill(now);
    const c = D.fctx, R = D.R;
    c.clearRect(0, 0, R, R);
    let busy = !!D.anim;
    if (D.stickers.some(st => now - (st.born || 0) < 450)) { redrawStickers(); busy = true; }
    for (let i = D.parts.length - 1; i >= 0; i--) {
      const p = D.parts[i]; p.life++; p.x += p.vx; p.y += p.vy; p.vx *= .93; p.vy = p.vy * .93 + .08 * unit(); p.r += .12;
      if (p.life > p.max) { D.parts.splice(i, 1); continue; }
      c.globalAlpha = Math.min(1, (p.max - p.life) / 12); c.fillStyle = p.c;
      const s = p.s * (1 - p.life / p.max * .4);
      c.save(); c.translate(p.x, p.y); c.rotate(p.r); sparkPath(c, 0, 0, s); c.restore();
    }
    if (D.parts.length) busy = true;
    if (D.twinkles.length) {
      busy = true;
      const t = now / 1000;
      D.twinkles.forEach(w => {
        const k = Math.max(0, Math.sin(t * 3.2 + w.ph)); if (k < .05) return;
        c.globalAlpha = k; c.fillStyle = '#fff';
        c.save(); c.translate(w.x, w.y); c.rotate(t + w.ph); sparkPath(c, 0, 0, w.s * (.5 + k * .6)); c.restore();
        c.globalAlpha = k * .5; c.fillStyle = '#fff3a6'; c.beginPath(); c.arc(w.x, w.y, w.s * .25, 0, TAU); c.fill();
      });
    }
    c.globalAlpha = 1;
    if (busy && US.current() === 'color') D.raf = requestAnimationFrame(tick); else D.looping = false;
  };
  D.raf = requestAnimationFrame(tick);
}

/* ---------- done: save to the gallery, celebrate, reward */
function composite(size) {
  const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d');
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
  x.drawImage(D.paint, 0, 0, size, size); x.drawImage(D.line, 0, 0, size, size); x.drawImage(D.stk, 0, 0, size, size);
  return c;
}
function coverage() {
  const R = D.R, d = D.pctx.getImageData(0, 0, R, R).data; let painted = 0, tot = 0;
  for (let i = 0; i < R * R; i += 7) { if (D.wall[i]) continue; tot++; const j = i * 4; if (d[j] < 248 || d[j + 1] < 248 || d[j + 2] < 248) painted++; }
  return tot ? painted / tot : 0;
}
function doDone(btn) {
  if (!D || !D.ready) return;
  finishFill();
  const cov = coverage() + D.stickers.length * .02;
  if (D.actions < 2 || cov < .04) { US.sfx('boop'); US.say('Color some more!'); if (btn) { btn.classList.remove('on'); void btn.offsetWidth; } return; }
  const c = CS();
  // the thumbnail: small JPEG, kept under budget
  let q = .74, img = composite(THUMB).toDataURL('image/jpeg', q);
  while (img.length > 60000 && q > .4) { q -= .1; img = composite(THUMB).toDataURL('image/jpeg', q); }
  c.gallery.push({ id: 'g' + Date.now().toString(36), pg: D.id, t: Date.now(), img });
  let bytes = c.gallery.reduce((a, g) => a + g.img.length, 0);
  while (c.gallery.length > GALLERY_MAX || (bytes > GALLERY_BYTES && c.gallery.length > 1)) { bytes -= c.gallery[0].img.length; c.gallery.shift(); }
  c.pics++;
  const pageId = D.id.indexOf('pony:') === 0 ? null : D.id;
  if (pageId && !c.done.includes(pageId)) c.done.push(pageId);
  US.saveNow();
  // the pony page: read her colours now, while the paint is here
  const ponyId = D.ponyId, newLook = ponyId ? readPonyColors(ponyId) : null;
  const big = composite(720).toDataURL('image/jpeg', .9);
  WIP.delete(D.id); D.actions = 0;
  celebrateSave(big);
  const r = btn ? btn.getBoundingClientRect() : null;
  setTimeout(() => {
    US.award({ gems: c.pics === 1 ? 5 : 3, reason: c.pics === 1 ? 'Your first picture! So pretty!' : 'So pretty!', from: r ? { x: r.left + r.width / 2, y: r.top } : null });
    let delay = 2600;
    milestones(c.pics).forEach(m => {
      setTimeout(() => {
        if (m.item) US.award({ item: m.item });
        if (m.pony) US.award({ pony: m.pony, reason: m.say });
        else if (m.say) { US.toast(m.toast, 'sparkle'); US.sfx('unlock'); US.say(m.say); }
      }, delay);
      delay += 2600;
    });
    setTimeout(() => { if (US.current() === 'color' && MODE === 'draw') renderPicker(pageId); }, 1900);
    if (newLook) setTimeout(() => { if (US.current() === 'color') askApplyPony(ponyId, newLook); }, Math.max(2200, delay - 200));
  }, 500);
}
function celebrateSave(src) {
  const el = document.createElement('div'); el.className = 'cb-cele';
  el.innerHTML = `<div class="rays"></div><div class="fr"><img alt="" src="${src}"></div>`;
  document.body.appendChild(el);
  US.celebrate('big');
  setTimeout(() => el.remove(), 2700);
}

/* ---------- "Color MY pony": read the colours back */
function readPonyColors(ponyId) {
  const p = US.stable.get(ponyId); if (!p) return null;
  const R = D.R, s = MP.s * R / PW, x0 = (MP.cx - 128 * MP.s) * R / PW, y0 = (MP.feet - 242 * MP.s) * R / PW;
  return { pony: p, R, paint: D.pctx.getImageData(0, 0, R, R).data, smap: D.smap.slice(),
    run: () => loadImage(dataURL(ponyIdSVG(p))).then(im => {
      const c = document.createElement('canvas'); c.width = c.height = R; const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(im, x0, y0, 256 * s, 256 * s);
      return { id: ctx.getImageData(0, 0, R, R).data };
    }) };
}
function voteColors(look, idData) {
  const { paint, smap, R } = look, votes = {}, tot = {};
  for (let i = 0; i < R * R; i += 3) {
    const j = i * 4; if (idData[j + 3] < 200) continue;
    const r = idData[j], g = idData[j + 1], b = idData[j + 2];
    let best = null, bd = 95 * 95;
    for (let k = 0; k < IDL.length; k++) { const c = IDL[k][1], d = (r - c[0]) ** 2 + (g - c[1]) ** 2 + (b - c[2]) ** 2; if (d < bd) { bd = d; best = IDL[k][0]; } }
    if (!best) continue;
    tot[best] = (tot[best] || 0) + 1;
    const pr = paint[j], pg = paint[j + 1], pb = paint[j + 2];
    if (pr > 247 && pg > 247 && pb > 247) continue;
    let key;
    if (smap[i]) key = 'S' + smap[i];
    else { let nb = null, nd = 46 * 46; COLORS.forEach(([hx]) => { const c = hex2rgb(hx), d = (pr - c[0]) ** 2 + (pg - c[1]) ** 2 + (pb - c[2]) ** 2; if (d < nd) { nd = d; nb = hx; } }); key = nb || rgb2hex(pr & 0xf0, pg & 0xf0, pb & 0xf0); }
    const v = votes[best] || (votes[best] = {}); v[key] = (v[key] || 0) + 1;
  }
  const out = {};
  Object.keys(votes).forEach(part => {
    let bk = null, bn = 0; Object.keys(votes[part]).forEach(k => { if (votes[part][k] > bn) { bn = votes[part][k]; bk = k; } });
    if (bk && bn >= (tot[part] || 1) * .15) out[part] = bk;
  });
  return out;
}
function applyLook(p, got) {
  const n = US.clone(p);
  const spec = k => k && k[0] === 'S' ? SPEC_BY_CODE[k.slice(1)] : null;
  const solidSpec = id => id === 'rainbow' ? '#ff8fc8' : id === 'gold' ? '#ffd34d' : '#6a3cc0';
  const hairCol = k => { const s = spec(k); if (!s) return k; return US.owns('color:' + s) ? s : solidSpec(s); };
  const plain = k => { const s = spec(k); return s ? solidSpec(s) : k; };
  if (got.body) {
    const s = spec(got.body);
    if (s && s !== 'gold' && US.owns('coat:' + s)) n.coat = s;
    else { n.body = s ? solidSpec(s) : got.body; if (n.coat === 'rainbow' || n.coat === 'galaxy' || n.coat === 'gold') n.coat = 'solid'; }
  }
  const hair = (keys, orig) => {
    const base = (orig || []).slice(); const res = [];
    keys.forEach((k, i) => { const c = got[k] ? hairCol(got[k]) : (base[i] || null); if (c) res.push(c); });
    const uniq = res.filter((c, i) => res.indexOf(c) === i);
    return uniq.length ? uniq.slice(0, 3) : null;
  };
  if (got.m0 || got.m1 || got.m2) n.mane = hair(['m0', 'm1', 'm2'], p.mane) || p.mane;
  if (got.t0 || got.t1 || got.t2) { const t = hair(['t0', 't1', 't2'], p.tailColors || p.mane); n.tailColors = t && JSON.stringify(t) !== JSON.stringify(n.mane) ? t : null; }
  if (got.eye) n.eye = plain(got.eye);
  if (got.horn && p.horn !== 'none') n.hornColor = plain(got.horn);
  if (got.wing && p.wings !== 'none') n.wingColor = plain(got.wing);
  if (got.acc && p.acc && p.acc.length) n.accColor = plain(got.acc);
  return n;
}
function askApplyPony(ponyId, look) {
  look.run().then(({ id }) => {
    const got = voteColors(look, id);
    const old = US.stable.get(ponyId); if (!old || !Object.keys(got).length) return;
    const nw = applyLook(old, got);
    if (JSON.stringify(US.pony.norm(nw)) === JSON.stringify(US.pony.norm(old))) return;
    US.sheet(`<div class="cb-q">${esc(old.name.split(' ')[0])}?</div><div class="cb-ponyq">${US.pony.svg(old, { size: 220, aura: false })}<span class="arrow">&#10140;</span><div id="cbNewP"></div></div>
      <div class="row" style="margin-top:14px"><button class="btn big" id="cbPNo" style="background:linear-gradient(180deg,#d9c8ff,#a98bff);box-shadow:0 6px 0 #7a5cd6">${US.icon('close').replace(/#a46bff/g, '#fff')}</button><button class="btn big mint" id="cbPYes">${US.icon('check')} Yes!</button></div>`, (body, close) => {
      const np = US.ponyEl(nw, { size: 220 }); $('#cbNewP', body).appendChild(np); setTimeout(() => US.hop(np), 300);
      $('#cbPNo', body).onclick = () => { close(); US.say('Okay! Your picture is saved!'); };
      $('#cbPYes', body).onclick = () => {
        const saved = US.stable.update(Object.assign({}, nw, { id: ponyId }));
        close();
        US.celebrate('big', { colors: [saved.body, ...(saved.mane || []).filter(c => c[0] === '#'), '#fff'] });
        US.say(`Wow! ${saved.name} looks so pretty!`);
        renderPicker();
      };
    }, { say: `Make ${old.name} look like your picture?`, sticky: true });
  }).catch(() => {});
}

/* ============================================================ register */
US.addView({
  id: 'color', label: 'Color', icon: 'palette',
  html: viewHTML,
  say: "Let's color! Pick a picture!",
  onShow: (el) => { EL = el; CS(); renderPicker(); },
  onHide: () => { stopDraw(); },
});
US.color = Object.assign(US.color || {}, { book: { pages: PAGES, svgFor, ponyLineSVG, open: id => { if (US.current() !== 'color') US.show('color', { quiet: true }); openPage(id); }, state: CS } });
})();

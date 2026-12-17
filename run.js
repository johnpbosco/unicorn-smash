/* Unicorn Smash -- run.js: RAINBOW RUN
   A side-scrolling runner with her active pony. Tap = jump (tap again in the air
   = double jump), hold = sprint, or FLY for winged ponies. A Power button fires
   the pony's own runAbility. 5 worlds, 19 short levels, a world map, rewards.
   Everything is drawn into one canvas from sprites pre-rendered at device scale,
   so a frame is only drawImage calls. Progress lives in US.state.run. */
(function () {
'use strict';
const US = window.US; if (!US) return;
const $ = US.$, esc = US.esc;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = t => 1 - Math.pow(1 - t, 3);
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pickR = (r, a) => a[Math.floor(r() * a.length)];
const RB = ['#ff6fae', '#ffa94d', '#ffd93d', '#5fd6a0', '#5fb4ff', '#a46bff'];
const GEMC = ['#ff6fae', '#a46bff', '#4aa8ff', '#3cc88e', '#ffb52e'];

/* ============================================================ worlds */
const WORLDS = [
  { id: 'candy', name: 'Candy Meadow', n: 4, speed: 280, dur: [46, 56], sp: 'candy', ob: ['puddle', 'log', 'mushroom'], col: '#ff7eb6',
    sky: ['#ffc2e1', '#ffe2f0', '#fff4e6', '#fff4e6'], reward: { pony: 'rare', item: 'color:candy' }, mid: 'acc:starclip', cd: 8 },
  { id: 'caves', name: 'Crystal Caves', n: 4, speed: 292, dur: [50, 62], sp: 'heart', ob: ['crystal', 'mushroom', 'puddle'], col: '#a46bff',
    sky: ['#24164c', '#3e2a78', '#6c4cae', '#3a2a6a'], reward: { pony: 'rare', item: 'horn:crystal' }, mid: 'acc:necklace', cd: 9, gaps: 1, plats: 1 },
  { id: 'clouds', name: 'Cloud Kingdom', n: 4, speed: 300, dur: [55, 68], sp: 'note', ob: ['puff', 'mushroom'], col: '#4aa8ff',
    sky: ['#6fbfff', '#a9dcff', '#e6f6ff', '#bfe4ff'], reward: { pony: 'epic', item: 'wing:butterfly' }, mid: 'tail:swirl', cd: 9, gaps: 1, plats: 1, bounce: 1, fly: 1 },
  { id: 'night', name: 'Starry Night', n: 4, speed: 310, dur: [60, 72], sp: 'flake', ob: ['bush', 'log', 'puddle'], col: '#6f7dff',
    sky: ['#0f1544', '#252a72', '#4f4398', '#6a5cb8'], reward: { pony: 'epic', item: 'coat:starry' }, mid: 'acc:scarf', cd: 10, gaps: 1, roll: 1 },
  { id: 'rainbow', name: 'Rainbow Bridge', n: 3, speed: 318, dur: [66, 82], sp: 'mix', ob: ['puff', 'bush', 'crystal', 'mushroom'], col: '#ff9a3c',
    sky: ['#ffa8cb', '#ffd2ae', '#d4eaff', '#e9d9ff'], reward: { pony: 'legendary', item: 'aura:rainbow' }, mid: 'color:rainbow', cd: 10, gaps: 1, plats: 1, bounce: 1, roll: 1, fly: 1 },
];
const NLEV = WORLDS.reduce((a, w) => a + w.n, 0);
const gIndex = (wi, li) => WORLDS.slice(0, wi).reduce((a, w) => a + w.n, 0) + li;

/* ============================================================ save */
function SV() {
  const s = US.state; if (!s.run || typeof s.run !== 'object') s.run = {};
  const r = s.run; r.stars = r.stars || {}; r.worlds = r.worlds || {}; r.best = r.best || {};
  r.tips = r.tips || {}; r.plays = r.plays || 0;
  return r;
}
const key = (w, l) => w + '-' + l;
const starsOf = (w, l) => SV().stars[key(w, l)] || 0;
const worldDone = w => { for (let l = 0; l < WORLDS[w].n; l++) if (!starsOf(w, l)) return false; return true; };
const isOpen = (w, l) => l === 0 ? (w === 0 || worldDone(w - 1)) : starsOf(w, l - 1) > 0;
function nextOpen() {
  for (let w = 0; w < WORLDS.length; w++) for (let l = 0; l < WORLDS[w].n; l++) if (isOpen(w, l) && !starsOf(w, l)) return [w, l];
  return [WORLDS.length - 1, WORLDS[WORLDS.length - 1].n - 1];
}

/* ============================================================ sound: a little synth on top of US.sfx */
let AG = null;
function snd(fn) {
  if (!US.state.settings.sound) return;
  const ac = US.audio && US.audio(); if (!ac) return;
  if (ac.state === 'suspended') ac.resume();
  if (!AG) { AG = ac.createGain(); AG.gain.value = .3; AG.connect(ac.destination); }
  try { fn(ac, ac.currentTime + .005); } catch (e) {}
}
function blip(f0, f1, dur, vol, type) {
  snd((ac, t) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g); g.connect(AG); o.start(t); o.stop(t + dur + .05); });
}
function ding(n, vol) {
  const f = 440 * Math.pow(2, (n - 69) / 12);
  snd((ac, t) => { [[1, 1, .55], [2, .35, .32], [3.01, .14, .2]].forEach(([m, a, d]) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f * m;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime((vol || .2) * a, t + .005); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g); g.connect(AG); o.start(t); o.stop(t + d + .05); }); });
}
function thump(vol) {
  snd((ac, t) => { const len = Math.ceil(ac.sampleRate * .12), b = ac.createBuffer(1, len, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = ac.createBufferSource(); s.buffer = b; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; const g = ac.createGain(); g.gain.value = vol || .25; s.connect(f); f.connect(g); g.connect(AG); s.start(t); });
}
function splash() { snd((ac, t) => { const len = Math.ceil(ac.sampleRate * .35), b = ac.createBuffer(1, len, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
  const s = ac.createBufferSource(); s.buffer = b; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(2400, t); f.frequency.exponentialRampToValueAtTime(700, t + .3); const g = ac.createGain(); g.gain.value = .35; s.connect(f); f.connect(g); g.connect(AG); s.start(t); }); }
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];

/* ============================================================ drawing helpers */
function mk(wl, hl, k) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(wl * k)); c.height = Math.max(1, Math.ceil(hl * k)); const x = c.getContext('2d'); x.setTransform(c.width / wl, 0, 0, c.height / hl, 0, 0); c.lw = wl; c.lh = hl; return [c, x]; }
function hexA(h, a) { if (h[0] !== '#') return h; if (h.length === 4) h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3]; return `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},${a})`; }
function vg(c, y0, y1, cols) { const g = c.createLinearGradient(0, y0, 0, y1); cols.forEach((k, i) => g.addColorStop(i / Math.max(1, cols.length - 1), k)); return g; }
function rg(c, x, y, r, cols) { const g = c.createRadialGradient(x, y, 0, x, y, r); cols.forEach((k, i) => g.addColorStop(i / Math.max(1, cols.length - 1), k)); return g; }
function circle(c, x, y, r, f) { c.beginPath(); c.arc(x, y, Math.max(.1, r), 0, TAU); c.fillStyle = f; c.fill(); }
function ell(c, x, y, rx, ry, f) { c.beginPath(); c.ellipse(x, y, Math.max(.1, rx), Math.max(.1, ry), 0, 0, TAU); c.fillStyle = f; c.fill(); }
function rrPath(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function rrect(c, x, y, w, h, r, f) { c.beginPath(); rrPath(c, x, y, w, h, r); if (f) { c.fillStyle = f; c.fill(); } }
function spark4(c, x, y, s, f) { c.beginPath(); c.moveTo(x, y - s); c.quadraticCurveTo(x, y, x + s, y); c.quadraticCurveTo(x, y, x, y + s); c.quadraticCurveTo(x, y, x - s, y); c.quadraticCurveTo(x, y, x, y - s); c.fillStyle = f; c.fill(); }
function star5(c, x, y, R, r) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r : R; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); }
function heartP(c, x, y, s) { c.beginPath(); c.moveTo(x, y + s * .9); c.bezierCurveTo(x - s * 1.55, y - s * .1, x - s * .85, y - s * 1.25, x, y - s * .45); c.bezierCurveTo(x + s * .85, y - s * 1.25, x + s * 1.55, y - s * .1, x, y + s * .9); c.closePath(); }
function cloudP(c, x, y, w, h) {
  c.beginPath();
  [[.2, .64, .34], [.4, .4, .46], [.63, .44, .42], [.82, .64, .32]].forEach(([bx, by, br]) => { c.moveTo(x + bx * w + br * h, y + by * h); c.arc(x + bx * w, y + by * h, br * h, 0, TAU); });
  rrPath(c, x + w * .08, y + h * .5, w * .84, h * .5, h * .25);
}
function cloud(c, x, y, w, h, col, shade, hi) {
  if (shade) { c.save(); c.translate(0, h * .12); cloudP(c, x, y, w, h); c.fillStyle = shade; c.fill(); c.restore(); }
  cloudP(c, x, y, w, h); c.fillStyle = col; c.fill();
  if (hi) { ell(c, x + w * .36, y + h * .26, w * .09, h * .08, hi); ell(c, x + w * .6, y + h * .3, w * .05, h * .05, hi); }
}
function wrap(TW, x, m, fn) { fn(x); if (x + m > TW) fn(x - TW); if (x - m < 0) fn(x + TW); }
function face(c, x, y, s, mood) {
  c.save(); c.strokeStyle = '#5a3a86'; c.lineWidth = s * .12; c.lineCap = 'round';
  const ex = s * .32;
  if (mood === 'sleepy' || mood === 'happy') [-1, 1].forEach(k => { c.beginPath(); if (mood === 'happy') c.arc(x + k * ex, y + s * .05, s * .13, Math.PI * 1.1, Math.PI * 1.9); else c.arc(x + k * ex, y - s * .04, s * .13, Math.PI * .1, Math.PI * .9); c.stroke(); });
  else [-1, 1].forEach(k => { circle(c, x + k * ex, y, s * .13, '#5a3a86'); circle(c, x + k * ex - s * .04, y - s * .05, s * .05, '#fff'); });
  c.beginPath(); if (mood === 'grump') c.arc(x, y + s * .42, s * .14, Math.PI * 1.2, Math.PI * 1.8); else c.arc(x, y + s * .1, s * .17, Math.PI * .18, Math.PI * .82); c.stroke();
  ell(c, x - ex * 1.5, y + s * .22, s * .14, s * .08, 'rgba(255,110,165,.5)'); ell(c, x + ex * 1.5, y + s * .22, s * .14, s * .08, 'rgba(255,110,165,.5)');
  c.restore();
}
/* a smooth hill line that wraps seamlessly over TW (integer frequencies); returns its height function */
function ridge(c, TW, H, base, amp, r, fill, n) {
  const comps = []; for (let i = 0; i < (n || 3); i++) comps.push([1 + i + Math.floor(r() * 3), (r() * .6 + .4) / (i + 1), r() * TAU]);
  const sum = comps.reduce((a, q) => a + q[1], 0);
  const f = x => { let y = 0; for (const q of comps) y += q[1] * Math.sin(TAU * q[0] * x / TW + q[2]); return base - amp * (y / sum * .5 + .5); };
  c.beginPath(); c.moveTo(-4, H + 40); for (let x = -4; x <= TW + 4; x += 6) c.lineTo(x, f(x)); c.lineTo(TW + 4, H + 40); c.closePath(); c.fillStyle = fill; c.fill();
  return f;
}
function lolli(c, x, y, h, rad, col) {
  rrect(c, x - 5, y - h, 10, h + 6, 5, '#fff7fb');
  c.save(); c.beginPath(); rrPath(c, x - 5, y - h, 10, h + 6, 5); c.clip(); c.strokeStyle = '#ff9cc9'; c.lineWidth = 4; for (let yy = y - h; yy < y + 10; yy += 14) { c.beginPath(); c.moveTo(x - 8, yy); c.lineTo(x + 8, yy + 8); c.stroke(); } c.restore();
  circle(c, x, y - h, rad + 3, 'rgba(255,255,255,.9)'); circle(c, x, y - h, rad, col);
  c.save(); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = rad * .16; c.lineCap = 'round'; c.beginPath();
  for (let a = 0; a < TAU * 2.6; a += .15) { const q = rad * .9 * a / (TAU * 2.6); c.lineTo(x + Math.cos(a) * q, y - h + Math.sin(a) * q); } c.stroke(); c.restore();
  ell(c, x - rad * .35, y - h - rad * .4, rad * .25, rad * .14, 'rgba(255,255,255,.6)');
}
function crystal(c, x, y, h, w, col, lite, dark) {
  c.beginPath(); c.moveTo(x - w / 2, y); c.lineTo(x - w / 2, y - h * .7); c.lineTo(x, y - h); c.lineTo(x + w / 2, y - h * .7); c.lineTo(x + w / 2, y); c.closePath(); c.fillStyle = col; c.fill();
  c.beginPath(); c.moveTo(x - w / 2, y); c.lineTo(x - w / 2, y - h * .7); c.lineTo(x, y - h); c.lineTo(x - w * .1, y); c.closePath(); c.fillStyle = lite; c.fill();
  c.beginPath(); c.moveTo(x + w / 2, y); c.lineTo(x + w / 2, y - h * .7); c.lineTo(x + w * .15, y - h * .6); c.lineTo(x + w * .2, y); c.closePath(); c.fillStyle = dark; c.fill();
  c.beginPath(); c.moveTo(x - w * .3, y - h * .62); c.lineTo(x - w * .3, y - h * .2); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = Math.max(1.5, w * .08); c.lineCap = 'round'; c.stroke();
}
function castle(c, x, y, s, wall, roof, flag) {
  const T = [[-46, 70, 18], [-20, 104, 22], [16, 90, 20], [44, 62, 16]];
  rrect(c, x - 56 * s, y - 50 * s, 112 * s, 56 * s, 4 * s, wall);
  T.forEach(([dx, h, w]) => {
    rrect(c, x + (dx - w / 2) * s, y - h * s, w * s, h * s, 3 * s, wall);
    c.beginPath(); c.moveTo(x + (dx - w / 2 - 4) * s, y - h * s + 2); c.lineTo(x + dx * s, y - (h + w * 1.4) * s); c.lineTo(x + (dx + w / 2 + 4) * s, y - h * s + 2); c.closePath(); c.fillStyle = roof; c.fill();
    if (flag) { c.fillStyle = flag; c.beginPath(); c.moveTo(x + dx * s, y - (h + w * 1.4) * s); c.lineTo(x + (dx + 12) * s, y - (h + w * 1.4 - 4) * s); c.lineTo(x + dx * s, y - (h + w * 1.4 - 8) * s); c.fill(); }
  });
  c.fillStyle = 'rgba(255,255,255,.5)'; [-20, 16].forEach(dx => rrect(c, x + (dx - 4) * s, y - 70 * s, 8 * s, 12 * s, 4 * s, 'rgba(120,90,170,.25)'));
  rrect(c, x - 9 * s, y - 26 * s, 18 * s, 28 * s, 9 * s, 'rgba(120,90,170,.25)');
}
function pine(c, x, y, h, col, snow) {
  rrect(c, x - 5, y - h * .2, 10, h * .24, 3, '#6b4f7a');
  for (let i = 0; i < 3; i++) { const yy = y - h * .15 - i * h * .26, w = h * (.42 - i * .1); c.beginPath(); c.moveTo(x - w, yy); c.lineTo(x, yy - h * .42); c.lineTo(x + w, yy); c.closePath(); c.fillStyle = col; c.fill();
    c.beginPath(); c.moveTo(x - w * .55, yy - h * .17); c.lineTo(x, yy - h * .42); c.lineTo(x + w * .55, yy - h * .17); c.quadraticCurveTo(x, yy - h * .1, x - w * .55, yy - h * .17); c.fillStyle = snow; c.fill(); }
}

/* ============================================================ scenery painters
   Layer canvases are TW wide; ground-anchored layers have the ground line at H. */
const TOPM = 14; // ground tiles start this far above the ground line (tufts, bumps)
const PAINT = {
  candy: {
    layers: [{ k: 'sky', f: .03, full: 1, res: .5 }, { k: 'far', f: .12, h: 470, res: .7 }, { k: 'mid', f: .3, h: 330, res: .9 }, { k: 'near', f: .6, h: 190, res: 1 }],
    sky(c, TW, H, r) {
      const sy = Math.max(80, H - 460), sx = TW * .74;
      c.fillStyle = rg(c, sx, sy, 210, ['rgba(255,250,215,.95)', 'rgba(255,240,205,.35)', 'rgba(255,240,205,0)']); c.fillRect(sx - 220, sy - 220, 440, 440);
      circle(c, sx, sy, 50, '#fff7c9');
      for (let i = 0; i < 9; i++) { const w = 130 + r() * 160, x = r() * TW, y = H - 250 - r() * Math.min(H - 280, 560); wrap(TW, x, w, xx => cloud(c, xx, y, w, w * .42, 'rgba(255,255,255,.95)', 'rgba(255,200,228,.75)', 'rgba(255,255,255,1)')); }
    },
    far(c, TW, H, r) {
      const f = ridge(c, TW, H, H - 140, 170, r, vg(c, H - 320, H, ['#e5cfff', '#f7dcff']), 3);
      let bx = 0, by = 1e9; for (let x = 120; x < TW - 120; x += 10) { const y = f(x); if (y < by) { by = y; bx = x; } }
      castle(c, bx, by + 10, 1.05, '#fbefff', '#f0b8e2', '#ff8fc8');
      ridge(c, TW, H, H - 60, 100, r, vg(c, H - 170, H, ['#fcc6e5', '#ffe1f1']), 3);
    },
    mid(c, TW, H, r) {
      const f = ridge(c, TW, H, H - 30, 120, r, vg(c, H - 160, H, ['#b2f2c8', '#8de2b2']), 3);
      const n = 8; for (let i = 0; i < n; i++) { const x = (i + .2 + r() * .6) * TW / n, h = 70 + r() * 60, rad = 22 + r() * 14, col = pickR(r, ['#ff8fc8', '#b28bff', '#7fd0ff', '#ffcf5c', '#ff9f7a']); wrap(TW, x, 60, xx => lolli(c, xx, f(x) + 8, h, rad, col)); }
    },
    near(c, TW, H, r) {
      const n = 11; for (let i = 0; i < n; i++) {
        const x = (i + r()) * TW / n, w = 70 + r() * 70, h = 44 + r() * 46, col = pickR(r, ['#ff9fd0', '#c6a2ff', '#8fe0ff', '#ffd76e', '#9ff0b8']), dots = []; for (let j = 0; j < 9; j++) dots.push([(r() - .5) * w * .7, -r() * h * .8]);
        wrap(TW, x, w, xx => { c.beginPath(); c.ellipse(xx, H + 4, w / 2, h, 0, Math.PI, 0); c.closePath(); c.fillStyle = col; c.fill();
          c.beginPath(); c.ellipse(xx - w * .12, H - h * .55, w * .13, h * .22, -.5, 0, TAU); c.fillStyle = 'rgba(255,255,255,.55)'; c.fill(); dots.forEach(([dx, dy]) => circle(c, xx + dx, H + dy, 2.2, 'rgba(255,255,255,.8)')); });
      }
      for (let i = 0; i < 4; i++) { const x = r() * TW, h = 70 + r() * 40, fl = r() < .5 ? 1 : -1; wrap(TW, x, 40, xx => { c.save(); c.lineCap = 'round'; c.lineWidth = 12; c.strokeStyle = '#fff'; c.beginPath(); c.moveTo(xx, H + 4); c.lineTo(xx, H - h); c.arc(xx + fl * 16, H - h, 16, Math.PI, fl > 0 ? 0 : Math.PI * 2, fl < 0); c.stroke(); c.lineCap = 'butt'; c.lineWidth = 10; c.setLineDash([8, 8]); c.strokeStyle = '#ff5f9e'; c.stroke(); c.restore(); }); }
      for (let i = 0; i < 26; i++) { const x = r() * TW, y = H - 4 - r() * 18, col = pickR(r, ['#fff', '#ffe066', '#ff8fc8', '#b9a0ff']); wrap(TW, x, 10, xx => { for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; circle(c, xx + Math.cos(a) * 5, y + Math.sin(a) * 5, 4, col); } circle(c, xx, y, 3.5, '#ffcf3d'); }); }
    },
    ground(c, TW, H, r) {
      const T = TOPM;
      c.fillStyle = vg(c, T, H, ['#ffd0e1', '#f8a9c8', '#ea8cb6']); c.fillRect(0, T + 10, TW, H);
      for (let i = 0; i < 80; i++) { const x = r() * TW, y = T + 40 + r() * Math.max(10, H - T - 50), a = r() * TAU, col = pickR(r, ['#fff', '#ffe066', '#7fd6ff', '#a98bff', '#7fe3a8']); wrap(TW, x, 8, xx => { c.save(); c.translate(xx, y); c.rotate(a); rrect(c, -6, -2, 12, 4.4, 2.2, col); c.restore(); }); }
      c.fillStyle = '#5fc584'; c.fillRect(0, T, TW, 22); for (let x = 0; x < TW; x += 24) circle(c, x + 12, T + 22, 12, '#5fc584');
      c.fillStyle = '#86e6a3'; c.fillRect(0, T - 2, TW, 15); for (let x = 0; x < TW; x += 24) circle(c, x + 12, T + 13, 10, '#86e6a3');
      c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(0, T - 2, TW, 3);
      for (let x = 10; x < TW - 10; x += 26 + Math.floor(r() * 30)) { c.fillStyle = '#86e6a3'; c.beginPath(); c.moveTo(x - 6, T); c.quadraticCurveTo(x - 6, T - 8, x - 9, T - 12); c.quadraticCurveTo(x - 1, T - 7, x, T - 13); c.quadraticCurveTo(x + 2, T - 7, x + 9, T - 11); c.quadraticCurveTo(x + 6, T - 6, x + 6, T); c.fill(); }
    },
    plat(c, w, h) { rrect(c, 0, 6, w, h - 6, 12, '#f0c08a'); c.save(); c.beginPath(); rrPath(c, 0, 6, w, h - 6, 12); c.clip(); c.strokeStyle = '#d99f62'; c.lineWidth = 2; for (let x = 10; x < w; x += 18) { c.beginPath(); c.moveTo(x, 6); c.lineTo(x, h); c.stroke(); } c.restore();
      c.beginPath(); c.moveTo(4, 12); for (let x = 4; x <= w - 4; x += 20) { c.quadraticCurveTo(x + 5, 26, x + 10, 14); c.quadraticCurveTo(x + 15, 6, x + 20, 12); } c.lineTo(w - 4, 2); c.lineTo(4, 2); c.closePath(); c.fillStyle = '#ff9fcf'; c.fill(); rrect(c, 2, 0, w - 4, 10, 5, '#ffb3da'); rrect(c, 10, 2, w * .4, 3, 2, 'rgba(255,255,255,.7)'); },
  },
  caves: {
    layers: [{ k: 'sky', f: .03, full: 1, res: .5 }, { k: 'far', f: .12, h: 560, res: .7 }, { k: 'mid', f: .3, h: 300, res: .9 }, { k: 'near', f: .6, h: 170, res: 1 }, { k: 'ceil', f: .42, top: 1, h: 190, res: .9 }],
    sky(c, TW, H, r) {
      for (let i = 0; i < 70; i++) { const x = r() * TW, y = r() * H, s = 1.2 + r() * 2.4, col = pickR(r, ['255,190,240', '150,255,235', '200,170,255']); wrap(TW, x, 14, xx => { c.fillStyle = rg(c, xx, y, s * 5, ['rgba(' + col + ',.55)', 'rgba(' + col + ',0)']); c.fillRect(xx - s * 5, y - s * 5, s * 10, s * 10); circle(c, xx, y, s * .7, '#fff'); }); }
    },
    far(c, TW, H, r) {
      const f = ridge(c, TW, H, H - 170, 180, r, vg(c, H - 360, H, ['#3a2670', '#4c3388']), 4);
      for (let i = 0; i < 9; i++) { const x = r() * TW, h = 90 + r() * 140, w = 22 + r() * 18; wrap(TW, x, 60, xx => { c.fillStyle = rg(c, xx, f(x) - h * .5, h * .9, ['rgba(190,150,255,.35)', 'rgba(190,150,255,0)']); c.fillRect(xx - h, f(x) - h * 1.5, h * 2, h * 2); crystal(c, xx, f(x) + 20, h, w, 'rgba(176,140,255,.55)', 'rgba(230,210,255,.45)', 'rgba(110,80,200,.4)'); }); }
      ridge(c, TW, H, H - 70, 90, r, vg(c, H - 160, H, ['#2c1c5c', '#3a2770']), 3);
    },
    mid(c, TW, H, r) {
      const f = ridge(c, TW, H, H - 30, 70, r, vg(c, H - 100, H, ['#2a1a58', '#24164c']), 3);
      const cols = [['#7ff0e0', '#d5fff8', '#3fb8b0'], ['#ff9fd8', '#ffe0f4', '#d0609f'], ['#b28bff', '#ece0ff', '#7a50d8']];
      for (let i = 0; i < 7; i++) { const x = (i + .2 + r() * .6) * TW / 7, cc = pickR(r, cols), hs = [60 + r() * 70, 90 + r() * 90, 50 + r() * 60];
        wrap(TW, x, 90, xx => { const y = f(x) + 12; c.fillStyle = rg(c, xx, y - 70, 150, ['rgba(' + (cc[0] === '#7ff0e0' ? '127,240,224' : cc[0] === '#ff9fd8' ? '255,159,216' : '178,139,255') + ',.35)', 'rgba(0,0,0,0)']); c.fillRect(xx - 150, y - 220, 300, 300);
          c.save(); c.translate(xx - 26, y); c.rotate(-.35); crystal(c, 0, 0, hs[0], 26, cc[0], cc[1], cc[2]); c.restore(); c.save(); c.translate(xx + 24, y); c.rotate(.3); crystal(c, 0, 0, hs[2], 24, cc[0], cc[1], cc[2]); c.restore(); crystal(c, xx, y, hs[1], 34, cc[0], cc[1], cc[2]); }); }
    },
    near(c, TW, H, r) {
      for (let i = 0; i < 9; i++) { const x = r() * TW, h = 26 + r() * 30, s = .7 + r() * .6, col = pickR(r, ['#5ff0d8', '#ff8fd8', '#9fd0ff']);
        wrap(TW, x, 50, xx => { c.fillStyle = rg(c, xx, H - h, 60 * s, [col + '66', col + '00']); c.fillRect(xx - 60 * s, H - h - 60 * s, 120 * s, 120 * s); rrect(c, xx - 6 * s, H - h, 12 * s, h + 4, 5 * s, '#f3e6ff');
          c.beginPath(); c.ellipse(xx, H - h, 26 * s, 18 * s, 0, Math.PI, 0); c.closePath(); c.fillStyle = col; c.fill(); [[-10, -8], [6, -12], [14, -4]].forEach(([dx, dy]) => circle(c, xx + dx * s, H - h + dy * s, 3 * s, 'rgba(255,255,255,.8)')); }); }
      for (let i = 0; i < 12; i++) { const x = r() * TW, h = 20 + r() * 30, col = pickR(r, [['#c9a6ff', '#f2e8ff', '#8a5cff'], ['#7ff0e0', '#e0fffa', '#30b0a0']]); wrap(TW, x, 20, xx => crystal(c, xx, H + 6, h, 14 + h * .2, col[0], col[1], col[2])); }
    },
    ceil(c, TW, H, r) {
      c.beginPath(); c.moveTo(-4, -4); const tips = [];
      for (let x = -4; x <= TW + 4; x += 8) c.lineTo(x, 40 + 18 * Math.sin(TAU * 3 * x / TW) + 10 * Math.sin(TAU * 7 * x / TW + 1));
      c.lineTo(TW + 4, -4); c.closePath(); c.fillStyle = '#1c1040'; c.fill();
      for (let i = 0; i < 16; i++) { const x = (i + r()) * TW / 16, len = 50 + r() * 110, w = 14 + r() * 16; tips.push([x, len]);
        wrap(TW, x, w, xx => { c.beginPath(); c.moveTo(xx - w, 30); c.quadraticCurveTo(xx - w * .2, len * .6, xx, len); c.quadraticCurveTo(xx + w * .2, len * .6, xx + w, 30); c.closePath(); c.fillStyle = '#24164c'; c.fill();
          c.beginPath(); c.moveTo(xx - w * .6, 34); c.quadraticCurveTo(xx - w * .3, len * .5, xx - 2, len * .9); c.strokeStyle = 'rgba(160,120,255,.35)'; c.lineWidth = 3; c.stroke(); }); }
      tips.forEach(([x, len], i) => { if (i % 2) return; const col = pickR(r, [['#b28bff', '#ece0ff', '#7a50d8'], ['#7ff0e0', '#d5fff8', '#3fb8b0']]); wrap(TW, x, 30, xx => { c.fillStyle = rg(c, xx, len, 40, [col[0] + '88', col[0] + '00']); c.fillRect(xx - 40, len - 40, 80, 80); c.save(); c.translate(xx, len - 6); c.rotate(Math.PI); crystal(c, 0, 0, 24, 12, col[0], col[1], col[2]); c.restore(); }); });
    },
    ground(c, TW, H, r) {
      const T = TOPM;
      c.fillStyle = vg(c, T, H, ['#6a52a8', '#47338a', '#2e2060']); c.fillRect(0, T + 8, TW, H);
      for (let i = 0; i < 40; i++) { const x = r() * TW, y = T + 40 + r() * Math.max(10, H - T - 50), s = 5 + r() * 9, col = pickR(r, [['#c9a6ff', '#f2e8ff', '#8a5cff'], ['#7ff0e0', '#e0fffa', '#30b0a0'], ['#ff9fd8', '#ffe0f4', '#d0609f']]); wrap(TW, x, 12, xx => crystal(c, xx, y, s * 2, s, col[0], col[1], col[2])); }
      for (let i = 0; i < 50; i++) { const x = r() * TW, y = T + 26 + r() * Math.max(10, H - T - 30); wrap(TW, x, 4, xx => circle(c, xx, y, 2 + r() * 3, 'rgba(30,15,70,.35)')); }
      c.fillStyle = '#9b80dc'; c.fillRect(0, T, TW, 16); for (let x = 0; x < TW; x += 32) ell(c, x + 16, T + 16, 17, 9, '#9b80dc');
      c.fillStyle = '#b9a2f0'; c.fillRect(0, T - 1, TW, 8); for (let x = 0; x < TW; x += 32) ell(c, x + 16, T + 7, 14, 5, '#b9a2f0');
      c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(0, T - 1, TW, 2.5);
    },
    plat(c, w, h) { rrect(c, 0, 8, w, h - 8, 12, '#5b4594'); rrect(c, 0, 0, w, 14, 7, '#b9a2f0'); rrect(c, 8, 2, w * .5, 3, 2, 'rgba(255,255,255,.6)'); for (let x = 22; x < w; x += 46) crystal(c, x, h + 10, 16, 10, '#7ff0e0', '#e0fffa', '#30b0a0'); },
  },
  clouds: {
    layers: [{ k: 'sky', f: .03, full: 1, res: .5 }, { k: 'far', f: .1, h: 360, res: .7 }, { k: 'mid', f: .28, h: 240, res: .9 }, { k: 'near', f: .55, h: 320, res: 1 }],
    sky(c, TW, H, r) {
      const sy = Math.max(80, H - 480), sx = TW * .2;
      c.fillStyle = rg(c, sx, sy, 230, ['rgba(255,255,230,.95)', 'rgba(255,250,220,.3)', 'rgba(255,250,220,0)']); c.fillRect(sx - 240, sy - 240, 480, 480); circle(c, sx, sy, 46, '#fffbe0');
      for (let i = 0; i < 12; i++) { const w = 90 + r() * 140, x = r() * TW, y = H - 300 - r() * Math.min(H - 320, 700); wrap(TW, x, w, xx => cloud(c, xx, y, w, w * .4, 'rgba(255,255,255,.7)', null)); }
    },
    far(c, TW, H, r) {
      const xs = [TW * (.2 + r() * .1), TW * (.62 + r() * .1)];
      xs.forEach((x, i) => wrap(TW, x, 120, xx => castle(c, xx, H - 120 + i * 20, 1.2 - i * .2, '#fff6fd', '#ffb3d9', '#ffd34d')));
      for (let x = -40; x < TW + 40; x += 46) { const rr = 46 + 22 * Math.sin(TAU * 4 * x / TW) + 14 * Math.sin(TAU * 9 * x / TW + 2); circle(c, x, H - 110 + 40 - rr * .4, rr, '#e6eeff'); }
      c.fillStyle = '#e6eeff'; c.fillRect(0, H - 90, TW, 120);
      for (let x = -40; x < TW + 40; x += 46) { const rr = 40 + 18 * Math.sin(TAU * 5 * x / TW + 1); circle(c, x, H - 60 + 30 - rr * .4, rr, '#f6f9ff'); }
      c.fillStyle = '#f6f9ff'; c.fillRect(0, H - 40, TW, 80);
    },
    mid(c, TW, H, r) {
      for (let pass = 0; pass < 2; pass++) for (let x = -60; x < TW + 60; x += 58) { const rr = 62 + 28 * Math.sin(TAU * 3 * x / TW + 1.3) + 16 * Math.sin(TAU * 8 * x / TW); circle(c, x, H - 70 + (pass ? 0 : 14) + 50 - rr * .5, rr, pass ? '#ffffff' : '#cfdcff'); }
      c.fillStyle = '#ffffff'; c.fillRect(0, H - 50, TW, 90);
      for (let i = 0; i < 18; i++) { const x = r() * TW, y = H - 120 + r() * 60; wrap(TW, x, 30, xx => ell(c, xx, y, 26, 10, 'rgba(255,255,255,.9)')); }
    },
    near(c, TW, H, r) {
      for (let i = 0; i < 6; i++) { const w = 110 + r() * 120, x = r() * TW, y = H - 60 - r() * (H - 120); wrap(TW, x, w, xx => cloud(c, xx, y, w, w * .42, '#ffffff', '#d6e2ff', '#ffffff')); }
      const ax = r() * TW; wrap(TW, ax, 130, xx => { c.save(); c.lineWidth = 9; c.globalAlpha = .55; RB.forEach((col, i) => { c.beginPath(); c.arc(xx, H + 10, 120 - i * 9, Math.PI, 0); c.strokeStyle = col; c.stroke(); }); c.restore(); cloud(c, xx - 160, H - 60, 90, 40, '#fff', '#d6e2ff'); cloud(c, xx + 70, H - 60, 90, 40, '#fff', '#d6e2ff'); });
    },
    ground(c, TW, H, r) {
      const T = TOPM;
      c.fillStyle = vg(c, T, H, ['#ffffff', '#e8efff', '#c8d6f7']); c.fillRect(0, T + 6, TW, H);
      for (let x = 0; x < TW; x += 40) { circle(c, x + 20, T + 40, 22, 'rgba(200,214,247,.5)'); }
      for (let i = 0; i < 30; i++) { const x = r() * TW, y = T + 50 + r() * Math.max(10, H - T - 60); wrap(TW, x, 26, xx => ell(c, xx, y, 22 + r() * 14, 9, 'rgba(255,255,255,.6)')); }
      for (let x = 0; x < TW; x += 32) circle(c, x + 16, T + 8, 15, '#ffffff');
      for (let x = 0; x < TW; x += 32) ell(c, x + 12, T + 1, 6, 3, 'rgba(190,215,255,.5)');
    },
    plat(c, w, h) { c.save(); c.translate(0, 0); cloud(c, -8, -10, w + 16, h + 18, '#ffffff', '#cddcff', '#ffffff'); c.restore(); },
  },
  night: {
    layers: [{ k: 'sky', f: .02, full: 1, res: .5 }, { k: 'far', f: .1, h: 360, res: .7 }, { k: 'mid', f: .28, h: 300, res: .9 }, { k: 'near', f: .58, h: 170, res: 1 }],
    sky(c, TW, H, r) {
      c.save(); c.globalAlpha = .35; for (let k = 0; k < 2; k++) { const y0 = Math.max(60, H - 520) + k * 70; c.lineWidth = 60 - k * 20; c.lineCap = 'round'; const g = c.createLinearGradient(0, 0, TW, 0); g.addColorStop(0, '#5fffd0'); g.addColorStop(.3, '#ff8fe0'); g.addColorStop(.6, '#7fd8ff'); g.addColorStop(1, '#5fffd0'); c.strokeStyle = g; c.beginPath(); for (let x = 0; x <= TW; x += 10) c.lineTo(x, y0 + 30 * Math.sin(TAU * 2 * x / TW + k)); c.stroke(); } c.restore();
      for (let i = 0; i < 160; i++) { const x = r() * TW, y = r() * H * .95, s = .6 + r() * 1.6; wrap(TW, x, 3, xx => circle(c, xx, y, s, 'rgba(255,255,255,' + (.5 + r() * .5).toFixed(2) + ')')); }
      for (let i = 0; i < 16; i++) { const x = r() * TW, y = r() * H * .85, s = 5 + r() * 6; wrap(TW, x, 20, xx => { c.fillStyle = rg(c, xx, y, s * 2.4, ['rgba(255,240,200,.6)', 'rgba(255,240,200,0)']); c.fillRect(xx - s * 3, y - s * 3, s * 6, s * 6); spark4(c, xx, y, s, '#fff8e0'); }); }
      const mx = TW * .78, my = Math.max(90, H - 470);
      c.fillStyle = rg(c, mx, my, 160, ['rgba(255,248,210,.55)', 'rgba(255,248,210,0)']); c.fillRect(mx - 170, my - 170, 340, 340);
      c.save(); c.beginPath(); c.rect(mx - 60, my - 60, 120, 120); c.arc(mx + 22, my - 12, 40, 0, TAU); c.clip('evenodd'); circle(c, mx, my, 46, '#fff6d2'); c.restore();
    },
    far(c, TW, H, r) {
      const n = 6; for (let i = 0; i < n + 1; i++) { const x = (i + r() * .5) * TW / n, h = 160 + r() * 140, w = 150 + r() * 90;
        wrap(TW, x, w, xx => { c.beginPath(); c.moveTo(xx - w, H + 4); c.lineTo(xx, H - h); c.lineTo(xx + w, H + 4); c.closePath(); c.fillStyle = vg(c, H - h, H, ['#4b5aa8', '#2e3a7c']); c.fill();
          c.beginPath(); c.moveTo(xx - w * .3, H - h * .7); c.lineTo(xx, H - h); c.lineTo(xx + w * .3, H - h * .7); c.lineTo(xx + w * .15, H - h * .74); c.lineTo(xx, H - h * .66); c.lineTo(xx - w * .14, H - h * .74); c.closePath(); c.fillStyle = '#e8f0ff'; c.fill(); }); }
      ridge(c, TW, H, H - 40, 60, r, vg(c, H - 100, H, ['#6b7fc8', '#4d5fa6']), 3);
    },
    mid(c, TW, H, r) {
      const f = ridge(c, TW, H, H - 30, 70, r, vg(c, H - 100, H, ['#a9bdf0', '#8ba2e0']), 3);
      for (let i = 0; i < 14; i++) { const x = (i + r()) * TW / 14, h = 90 + r() * 90; wrap(TW, x, 50, xx => pine(c, xx, f(x) + 10, h, '#2b4a86', '#e6efff')); }
    },
    near(c, TW, H, r) {
      for (let i = 0; i < 4; i++) { const x = (i + .5) * TW / 4 + r() * 60; wrap(TW, x, 60, xx => { rrect(c, xx - 3, H - 88, 6, 92, 3, '#3a3f78'); c.fillStyle = rg(c, xx, H - 92, 60, ['rgba(255,214,122,.65)', 'rgba(255,214,122,0)']); c.fillRect(xx - 60, H - 152, 120, 120); rrect(c, xx - 11, H - 106, 22, 22, 6, '#ffd77a'); rrect(c, xx - 13, H - 110, 26, 6, 3, '#3a3f78'); }); }
      for (let i = 0; i < 10; i++) { const x = r() * TW, w = 60 + r() * 60, h = 34 + r() * 26; wrap(TW, x, w, xx => { c.beginPath(); c.ellipse(xx, H + 4, w / 2, h, 0, Math.PI, 0); c.closePath(); c.fillStyle = '#3d5ea0'; c.fill(); c.beginPath(); c.ellipse(xx, H - h * .6, w * .42, h * .45, 0, Math.PI, 0); c.closePath(); c.fillStyle = '#eef4ff'; c.fill(); }); }
    },
    ground(c, TW, H, r) {
      const T = TOPM;
      c.fillStyle = vg(c, T, H, ['#e6eeff', '#c3d2fb', '#93a8e0']); c.fillRect(0, T + 6, TW, H);
      for (let i = 0; i < 60; i++) { const x = r() * TW, y = T + 30 + r() * Math.max(10, H - T - 40), s = 1 + r() * 2; wrap(TW, x, 6, xx => { circle(c, xx, y, s, 'rgba(255,255,255,.9)'); }); }
      for (let i = 0; i < 8; i++) { const x = r() * TW, y = T + 40 + r() * Math.max(10, H - T - 60); wrap(TW, x, 8, xx => spark4(c, xx, y, 5, '#ffffff')); }
      c.fillStyle = 'rgba(140,160,220,.35)'; for (let x = 0; x < TW; x += 40) ell(c, x + 20, T + 20, 22, 7, 'rgba(140,160,220,.35)');
      for (let x = 0; x < TW; x += 40) ell(c, x + 20, T + 6, 24, 12, '#f7faff');
      c.fillStyle = '#f7faff'; c.fillRect(0, T, TW, 8);
    },
    plat(c, w, h) { rrect(c, 0, 8, w, h - 8, 10, '#8a6a9a'); c.strokeStyle = '#6b4f7a'; c.lineWidth = 2; c.beginPath(); c.moveTo(8, h * .62); c.lineTo(w - 8, h * .62); c.stroke(); for (let x = 0; x < w; x += 26) ell(c, x + 13, 8, 15, 9, '#f7faff'); rrect(c, 0, 2, w, 10, 5, '#f7faff'); },
  },
  rainbow: {
    layers: [{ k: 'sky', f: .02, full: 1, res: .5 }, { k: 'far', f: .1, h: 440, res: .7 }, { k: 'mid', f: .28, h: 220, res: .9 }, { k: 'near', f: .55, h: 300, res: 1 }],
    sky(c, TW, H, r) {
      const cx = TW * .5, cy = H + 40, R = Math.min(H * .95, 720);
      c.save(); c.globalAlpha = .38; c.lineWidth = R * .05; RB.forEach((col, i) => { c.beginPath(); c.arc(cx, cy, R - i * R * .05, Math.PI, 0); c.strokeStyle = col; c.stroke(); }); c.restore();
      const sx = TW * .82, sy = Math.max(80, H - 440); c.fillStyle = rg(c, sx, sy, 200, ['rgba(255,250,220,.95)', 'rgba(255,240,210,.3)', 'rgba(255,240,210,0)']); c.fillRect(sx - 210, sy - 210, 420, 420); circle(c, sx, sy, 44, '#fffbe6');
      for (let i = 0; i < 30; i++) { const x = r() * TW, y = r() * H * .8, s = 3 + r() * 5; wrap(TW, x, 10, xx => spark4(c, xx, y, s, 'rgba(255,255,255,.85)')); }
    },
    far(c, TW, H, r) {
      for (let i = 0; i < 4; i++) { const x = (i + .3 + r() * .4) * TW / 4, y = H - 140 - r() * 160, w = 110 + r() * 80, cas = i % 2 === 0;
        wrap(TW, x, w + 20, xx => { c.beginPath(); c.moveTo(xx - w, y); c.quadraticCurveTo(xx - w * .4, y + w * .9, xx, y + w * 1.1); c.quadraticCurveTo(xx + w * .4, y + w * .9, xx + w, y); c.closePath(); c.fillStyle = 'rgba(214,180,240,.75)'; c.fill(); rrect(c, xx - w, y - 12, w * 2, 18, 9, 'rgba(190,240,200,.9)'); if (cas) castle(c, xx, y - 8, .8, 'rgba(255,246,253,.95)', '#ffb3d9', '#ffd34d'); }); }
    },
    mid(c, TW, H, r) {
      for (let pass = 0; pass < 2; pass++) for (let x = -60; x < TW + 60; x += 56) { const rr = 56 + 24 * Math.sin(TAU * 3 * x / TW + .3) + 14 * Math.sin(TAU * 7 * x / TW); circle(c, x, H - 60 + (pass ? 0 : 12) + 46 - rr * .5, rr, pass ? '#fff0f6' : '#ffc9dd'); }
      c.fillStyle = '#fff0f6'; c.fillRect(0, H - 40, TW, 80);
    },
    near(c, TW, H, r) {
      for (let i = 0; i < 6; i++) { const w = 90 + r() * 120, x = r() * TW, y = H - 50 - r() * (H - 100); wrap(TW, x, w, xx => cloud(c, xx, y, w, w * .42, '#ffffff', '#ffd3e6', '#ffffff')); }
      for (let i = 0; i < 14; i++) { const x = r() * TW, y = r() * H * .9, s = 4 + r() * 6, col = pickR(r, RB); wrap(TW, x, 12, xx => { c.save(); star5(c, xx, y, s, s * .45); c.fillStyle = col; c.globalAlpha = .7; c.fill(); c.restore(); }); }
    },
    ground(c, TW, H, r) {
      const T = TOPM;
      c.fillStyle = vg(c, T, H, ['#fff', '#f6e8ff', '#e2d2f8']); c.fillRect(0, T + 30, TW, H);
      for (let x = 0; x < TW; x += 40) circle(c, x + 20, T + 50, 22, '#ffffff');
      for (let i = 0; i < 20; i++) { const x = r() * TW, y = T + 80 + r() * Math.max(10, H - T - 90); wrap(TW, x, 8, xx => spark4(c, xx, y, 4 + r() * 3, 'rgba(255,190,230,.8)')); }
      RB.forEach((col, i) => { c.fillStyle = col; c.fillRect(0, T + i * 7, TW, 7.5); });
      c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(0, T, TW, 3);
      for (let x = 12; x < TW; x += 48) { circle(c, x, T + 3, 2.2, '#fff'); }
    },
    plat(c, w, h) { RB.forEach((col, i) => { rrect(c, 0, i * (h / 6), w, h / 6 + 1, 0, col); }); c.save(); c.globalCompositeOperation = 'destination-in'; rrect(c, 0, 0, w, h, 12, '#000'); c.restore(); rrect(c, 8, 2, w * .5, 3, 2, 'rgba(255,255,255,.75)'); },
  },
};

/* ============================================================ sprites: obstacles, pickups, effects */
const OB = { puddle: [114, 16], log: [90, 46], mushroom: [66, 60], crystal: [64, 66], bush: [88, 58], snowball: [62, 62], puff: [90, 54], bouncy: [126, 42] };
const PAD = 14;
function paintOb(c, type, w, h, wid) {
  const x0 = PAD, y0 = PAD, B = y0 + h; // bottom
  if (type === 'puddle') {
    const col = { candy: ['#c6f0ff', '#6fc8ff'], caves: ['#9ff6ea', '#3fc8c0'], night: ['#e0f2ff', '#9fc8ff'], clouds: ['#c8e6ff', '#7fbfff'], rainbow: ['#c8e6ff', '#7fbfff'] }[wid] || ['#c8e6ff', '#7fbfff'];
    ell(c, x0 + w / 2, B - h / 2, w / 2, h / 2, 'rgba(90,58,134,.15)'); c.fillStyle = vg(c, B - h, B, col); c.beginPath(); c.ellipse(x0 + w / 2, B - h / 2 - 1, w / 2 - 2, h / 2 - 1, 0, 0, TAU); c.fill();
    ell(c, x0 + w * .36, B - h * .62, w * .18, h * .14, 'rgba(255,255,255,.85)'); ell(c, x0 + w * .64, B - h * .45, w * .07, h * .1, 'rgba(255,255,255,.7)');
    c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 2; c.beginPath(); c.ellipse(x0 + w * .5, B - h * .5, w * .32, h * .22, 0, 0, TAU); c.stroke();
  } else if (type === 'log') {
    const snow = wid === 'night', choc = wid === 'candy';
    const bark = choc ? '#a8643c' : '#c38a5c', dark = choc ? '#7d4526' : '#956238';
    rrect(c, x0 + 6, B - h, w - 6, h, h / 2, bark);
    c.strokeStyle = dark; c.lineWidth = 2.5; c.lineCap = 'round'; [.35, .65].forEach(t => { c.beginPath(); c.moveTo(x0 + w * .3, B - h * t); c.lineTo(x0 + w * .85, B - h * t + 2); c.stroke(); });
    if (choc) { c.beginPath(); c.moveTo(x0 + w * .25, B - h + 2); for (let x = w * .25; x < w - 10; x += 14) c.quadraticCurveTo(x0 + x + 7, B - h + 18, x0 + x + 14, B - h + 4); c.lineTo(x0 + w - 12, B - h); c.closePath(); c.fillStyle = '#ffb3da'; c.fill(); }
    if (snow) { rrect(c, x0 + 14, B - h - 6, w - 22, 14, 7, '#f7faff'); }
    ell(c, x0 + h / 2 + 2, B - h / 2, h / 2 - 1, h / 2, '#f3cf9a'); c.strokeStyle = '#d7a86c'; c.lineWidth = 2; [.72, .45, .2].forEach(q => { c.beginPath(); c.ellipse(x0 + h / 2 + 2, B - h / 2, (h / 2 - 1) * q, h / 2 * q, 0, 0, TAU); c.stroke(); });
    face(c, x0 + h / 2 + 2, B - h / 2 - 2, 20, 'sleepy');
    if (!snow) { circle(c, x0 + w * .7, B - h - 4, 6, '#ff8fc8'); circle(c, x0 + w * .7, B - h - 4, 2.5, '#ffe066'); }
  } else if (type === 'mushroom') {
    const cap = { candy: ['#ff8fb8', '#ff5f97'], caves: ['#8ff6e8', '#3cc8bc'], clouds: ['#ffb3d9', '#ff7fbf'], rainbow: ['#c9a6ff', '#9a6bff'] }[wid] || ['#ff8fb8', '#ff5f97'];
    if (wid === 'caves') { c.fillStyle = rg(c, x0 + w / 2, B - h * .6, w, ['rgba(127,240,224,.45)', 'rgba(127,240,224,0)']); c.fillRect(0, 0, w + PAD * 2, h + PAD * 2); }
    rrect(c, x0 + w * .3, B - h * .5, w * .4, h * .5, 10, '#fff3e6'); face(c, x0 + w / 2, B - h * .26, 16, 'happy');
    c.beginPath(); c.ellipse(x0 + w / 2, B - h * .5, w / 2, h * .5, 0, Math.PI, 0); c.closePath(); c.fillStyle = vg(c, B - h, B - h * .5, cap); c.fill();
    [[.3, .78, .1], [.62, .86, .12], [.48, .66, .07], [.8, .62, .06]].forEach(([fx, fy, fr]) => circle(c, x0 + w * fx, B - h * fy, w * fr, 'rgba(255,255,255,.92)'));
  } else if (type === 'crystal') {
    const cc = wid === 'rainbow' ? ['#ffb3e6', '#fff0fa', '#e070b8'] : ['#c49cff', '#f2e8ff', '#8a5cff'];
    c.fillStyle = rg(c, x0 + w / 2, B - h / 2, w, [cc[0] + '77', cc[0] + '00']); c.fillRect(0, 0, w + PAD * 2, h + PAD * 2);
    c.save(); c.translate(x0 + w * .25, B); c.rotate(-.35); crystal(c, 0, 0, h * .7, w * .32, cc[0], cc[1], cc[2]); c.restore();
    c.save(); c.translate(x0 + w * .76, B); c.rotate(.35); crystal(c, 0, 0, h * .62, w * .3, cc[0], cc[1], cc[2]); c.restore();
    crystal(c, x0 + w / 2, B, h, w * .44, cc[0], cc[1], cc[2]); face(c, x0 + w / 2 + 1, B - h * .36, 15, 'normal');
  } else if (type === 'bush') {
    const g = wid === 'night' ? ['#3f8a7a', '#2c6a62'] : ['#7fd68f', '#4fb070'];
    for (let i = 0; i < 12; i++) { const a = Math.PI + i / 11 * Math.PI; const tx = x0 + w / 2 + Math.cos(a) * w * .52, ty = B - h * .45 + Math.sin(a) * h * .62; c.beginPath(); c.moveTo(tx - Math.sin(a) * 5, ty + Math.cos(a) * 5); c.lineTo(tx + Math.cos(a) * 9, ty + Math.sin(a) * 9); c.lineTo(tx + Math.sin(a) * 5, ty - Math.cos(a) * 5); c.fillStyle = '#ff9fc8'; c.fill(); }
    [[.28, .56, .3], [.55, .4, .36], [.76, .58, .28], [.5, .7, .34]].forEach(([fx, fy, fr]) => circle(c, x0 + w * fx, B - h * (1 - fy) - h * .05, w * fr, g[1]));
    [[.3, .52, .26], [.55, .36, .31], [.75, .55, .23]].forEach(([fx, fy, fr]) => circle(c, x0 + w * fx, B - h * (1 - fy) - h * .08, w * fr, g[0]));
    [[.25, .42], [.7, .3], [.82, .62]].forEach(([fx, fy]) => circle(c, x0 + w * fx, B - h * (1 - fy), 4.5, '#ff5f8f'));
    if (wid === 'night') rrect(c, x0 + w * .2, B - h - 2, w * .6, 12, 6, '#f2f7ff');
    face(c, x0 + w * .52, B - h * .42, 16, 'normal');
  } else if (type === 'snowball') {
    const r0 = w / 2; circle(c, x0 + r0, B - r0, r0, '#ffffff'); c.fillStyle = rg(c, x0 + r0 * 1.3, B - r0 * .6, r0 * 1.3, ['rgba(160,190,240,0)', 'rgba(160,190,240,.55)']); c.beginPath(); c.arc(x0 + r0, B - r0, r0, 0, TAU); c.fill();
    ell(c, x0 + r0 * .7, B - r0 * 1.45, r0 * .3, r0 * .18, 'rgba(255,255,255,.95)'); face(c, x0 + r0 * .9, B - r0 * 1.02, 22, 'normal');
  } else if (type === 'puff') {
    cloud(c, x0, y0 + 4, w, h - 6, '#b9b4d8', '#9a94c2', 'rgba(255,255,255,.6)'); face(c, x0 + w * .5, y0 + h * .55, 18, 'grump');
    c.strokeStyle = '#7fbfff'; c.lineWidth = 3; c.lineCap = 'round'; [.3, .55, .78].forEach(fx => { c.beginPath(); c.moveTo(x0 + w * fx, B + 4); c.lineTo(x0 + w * fx - 2, B + 10); c.stroke(); });
  } else if (type === 'bouncy') {
    c.save(); c.globalAlpha = .9; RB.forEach((col, i) => rrect(c, x0 + 8, B - 14 + i * 2.4, w - 16, 3, 1.5, col)); c.restore();
    cloud(c, x0, y0, w, h - 6, '#ffffff', '#ffc6e2', '#ffffff'); face(c, x0 + w / 2, y0 + h * .58, 16, 'happy');
    c.fillStyle = '#ff7eb6'; c.beginPath(); c.moveTo(x0 + w / 2, y0 - 6); c.lineTo(x0 + w / 2 - 9, y0 + 4); c.lineTo(x0 + w / 2 + 9, y0 + 4); c.fill();
  }
}
function paintGem(c, s, col) {
  const k = s / 40; c.save(); c.scale(k, k);
  c.beginPath(); c.moveTo(10, 6); c.lineTo(30, 6); c.lineTo(38, 16); c.lineTo(20, 36); c.lineTo(2, 16); c.closePath(); c.fillStyle = col; c.fill(); c.lineWidth = 3; c.strokeStyle = '#fff'; c.lineJoin = 'round'; c.stroke();
  c.beginPath(); c.moveTo(2, 16); c.lineTo(38, 16); c.moveTo(10, 6); c.lineTo(15, 16); c.lineTo(20, 6); c.lineTo(25, 16); c.lineTo(30, 6); c.moveTo(15, 16); c.lineTo(20, 36); c.lineTo(25, 16); c.strokeStyle = 'rgba(255,255,255,.65)'; c.lineWidth = 1.6; c.stroke();
  c.beginPath(); c.moveTo(11, 8); c.lineTo(15, 15); c.lineTo(5, 15); c.closePath(); c.fillStyle = 'rgba(255,255,255,.55)'; c.fill();
  c.restore();
}
function paintPick(c, kind, S, arg) {
  const m = S / 2;
  c.fillStyle = rg(c, m, m, m, [kind === 'refill' ? 'rgba(255,170,220,.7)' : 'rgba(255,255,255,.75)', 'rgba(255,255,255,0)']); c.fillRect(0, 0, S, S);
  const s = S * .6, o = (S - s) / 2;
  c.save(); c.translate(o, o);
  if (kind === 'gem') paintGem(c, s, arg);
  else if (kind === 'star') { star5(c, s / 2, s * .54, s * .5, s * .23); c.fillStyle = '#ffd34d'; c.fill(); c.lineWidth = s * .07; c.strokeStyle = '#fff'; c.lineJoin = 'round'; c.stroke(); face(c, s / 2, s * .56, s * .26, 'happy'); ell(c, s * .36, s * .34, s * .07, s * .04, 'rgba(255,255,255,.8)'); }
  else if (kind === 'candy') { c.fillStyle = '#ff6fae'; c.beginPath(); c.moveTo(s * .3, s * .5); c.lineTo(s * .04, s * .28); c.lineTo(s * .04, s * .72); c.closePath(); c.fill(); c.beginPath(); c.moveTo(s * .7, s * .5); c.lineTo(s * .96, s * .28); c.lineTo(s * .96, s * .72); c.closePath(); c.fill();
    circle(c, s / 2, s / 2, s * .28, '#fff'); c.save(); c.beginPath(); c.arc(s / 2, s / 2, s * .28, 0, TAU); c.clip(); c.strokeStyle = '#ff6fae'; c.lineWidth = s * .09; for (let i = -3; i < 4; i++) { c.beginPath(); c.moveTo(s / 2 + i * s * .16 - s * .3, s * .2); c.lineTo(s / 2 + i * s * .16 + s * .3, s * .8); c.stroke(); } c.restore();
    c.beginPath(); c.arc(s / 2, s / 2, s * .28, 0, TAU); c.lineWidth = s * .05; c.strokeStyle = '#fff'; c.stroke(); }
  else if (kind === 'heart') { heartP(c, s / 2, s * .55, s * .36); c.fillStyle = '#ff5f9e'; c.fill(); c.lineWidth = s * .07; c.strokeStyle = '#fff'; c.stroke(); ell(c, s * .34, s * .38, s * .08, s * .05, 'rgba(255,255,255,.85)'); }
  else if (kind === 'note') { c.strokeStyle = '#a46bff'; c.lineWidth = s * .1; c.lineJoin = 'round'; c.beginPath(); c.moveTo(s * .38, s * .78); c.lineTo(s * .38, s * .14); c.lineTo(s * .84, s * .04); c.lineTo(s * .84, s * .68); c.stroke(); ell(c, s * .26, s * .8, s * .17, s * .13, '#a46bff'); ell(c, s * .72, s * .7, s * .17, s * .13, '#a46bff'); c.strokeStyle = '#ff8fe0'; c.lineWidth = s * .07; c.beginPath(); c.moveTo(s * .38, s * .3); c.lineTo(s * .84, s * .2); c.stroke(); }
  else if (kind === 'flake') { c.save(); c.translate(s / 2, s / 2); c.strokeStyle = '#ffffff'; c.lineCap = 'round'; for (let i = 0; i < 6; i++) { c.rotate(TAU / 6); c.lineWidth = s * .12; c.strokeStyle = '#7fb8ff'; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -s * .44); c.stroke(); c.lineWidth = s * .07; c.strokeStyle = '#fff'; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -s * .44); c.moveTo(0, -s * .26); c.lineTo(-s * .1, -s * .36); c.moveTo(0, -s * .26); c.lineTo(s * .1, -s * .36); c.stroke(); } circle(c, 0, 0, s * .1, '#fff'); c.restore(); }
  else if (kind === 'refill') { spark4(c, s / 2, s / 2, s * .5, '#ffffff'); spark4(c, s / 2, s / 2, s * .4, '#ff7eb6'); spark4(c, s / 2, s / 2, s * .18, '#fff'); }
  else if (kind === 'feather') { c.save(); c.translate(s / 2, s / 2); c.rotate(-.6); c.beginPath(); c.moveTo(0, -s * .5); c.quadraticCurveTo(s * .32, -s * .1, 0, s * .42); c.quadraticCurveTo(-s * .32, -s * .1, 0, -s * .5); c.fillStyle = '#ffffff'; c.fill(); c.strokeStyle = '#8fc8ff'; c.lineWidth = s * .05; c.stroke(); c.beginPath(); c.moveTo(0, -s * .4); c.lineTo(0, s * .5); c.strokeStyle = '#4aa8ff'; c.lineWidth = s * .06; c.stroke(); c.restore(); }
  c.restore();
}
function paintPart(c, kind, S, col) {
  const m = S / 2;
  if (kind === 'spark') { c.fillStyle = rg(c, m, m, m, [hexA(col, .66), hexA(col, 0)]); c.fillRect(0, 0, S, S); spark4(c, m, m, m * .8, col); spark4(c, m, m, m * .35, '#fff'); }
  else if (kind === 'dot') { c.fillStyle = rg(c, m, m, m, [hexA(col, 1), hexA(col, 0)]); c.fillRect(0, 0, S, S); }
  else if (kind === 'puff') { circle(c, m, m, m * .92, col); ell(c, m * .75, m * .7, m * .3, m * .2, 'rgba(255,255,255,.6)'); }
  else if (kind === 'heart') { heartP(c, m, m * 1.05, m * .62); c.fillStyle = col; c.fill(); }
  else if (kind === 'note') { c.strokeStyle = col; c.lineWidth = S * .1; c.beginPath(); c.moveTo(m * 1.1, m * 1.5); c.lineTo(m * 1.1, m * .25); c.lineTo(m * 1.6, m * .45); c.stroke(); ell(c, m * .8, m * 1.55, m * .35, m * .26, col); }
  else if (kind === 'flake') { c.save(); c.translate(m, m); c.strokeStyle = col; c.lineWidth = S * .09; c.lineCap = 'round'; for (let i = 0; i < 6; i++) { c.rotate(TAU / 6); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -m * .85); c.stroke(); } c.restore(); }
  else if (kind === 'petal') { c.beginPath(); c.ellipse(m, m, m * .9, m * .45, .5, 0, TAU); c.fillStyle = col; c.fill(); ell(c, m * .8, m * .85, m * .3, m * .12, 'rgba(255,255,255,.6)'); }
  else if (kind === 'shard') { crystal(c, m, m * 1.8, m * 1.6, m * .8, col, 'rgba(255,255,255,.7)', 'rgba(0,0,0,.15)'); }
  else if (kind === 'star') { star5(c, m, m * 1.05, m * .9, m * .42); c.fillStyle = col; c.fill(); }
  else if (kind === 'conf') { rrect(c, m * .3, m * .6, m * 1.4, m * .8, m * .2, col); }
  else if (kind === 'bfly') { c.fillStyle = col; c.beginPath(); c.ellipse(m * .62, m * .7, m * .42, m * .3, -.6, 0, TAU); c.ellipse(m * 1.38, m * .7, m * .42, m * .3, .6, 0, TAU); c.fill(); c.beginPath(); c.ellipse(m * .7, m * 1.25, m * .3, m * .22, .5, 0, TAU); c.ellipse(m * 1.3, m * 1.25, m * .3, m * .22, -.5, 0, TAU); c.fill(); rrect(c, m * .9, m * .5, m * .2, m * 1.1, m * .1, '#6b4aa0'); }
}
function paintGate(c, W, H) {
  const cx = W / 2, cy = H - 30, R = W / 2 - 16;
  c.fillStyle = rg(c, cx, cy - R * .6, R * 1.4, ['rgba(255,255,255,.65)', 'rgba(255,255,255,0)']); c.fillRect(0, 0, W, H);
  c.lineCap = 'butt'; RB.forEach((col, i) => { c.beginPath(); c.arc(cx, cy, R - i * 13, Math.PI, 0); c.lineWidth = 14; c.strokeStyle = col; c.stroke(); });
  c.beginPath(); c.arc(cx, cy, R + 6, Math.PI, 0); c.lineWidth = 4; c.strokeStyle = 'rgba(255,255,255,.9)'; c.stroke();
  for (let i = 0; i < 9; i++) { const a = Math.PI + (i + .5) / 9 * Math.PI; spark4(c, cx + Math.cos(a) * (R + 22), cy + Math.sin(a) * (R + 22), 7, '#fff'); }
  star5(c, cx, cy - R - 26, 22, 10); c.fillStyle = '#ffd34d'; c.fill(); c.lineWidth = 4; c.strokeStyle = '#fff'; c.lineJoin = 'round'; c.stroke();
}
function paintGateFront(c, W, H) { cloud(c, 0, H - 64, 110, 64, '#ffffff', '#e8dcff', '#fff'); cloud(c, W - 110, H - 64, 110, 64, '#ffffff', '#e8dcff', '#fff'); }
function paintFlag(c, up) {
  rrect(c, 22, 10, 7, 140, 3.5, '#ffffff'); rrect(c, 24, 12, 3, 136, 1.5, '#d9c8f0');
  circle(c, 25.5, 10, 7, up ? '#ffd34d' : '#e6dcf2');
  c.beginPath(); const y = up ? 18 : 92; c.moveTo(29, y); c.quadraticCurveTo(60, y + 6, 82, y + 18); c.quadraticCurveTo(60, y + 30, 29, y + 40); c.closePath(); c.fillStyle = up ? '#ff7eb6' : '#d8cce8'; c.fill();
  if (up) { star5(c, 50, y + 20, 9, 4); c.fillStyle = '#fff'; c.fill(); }
  ell(c, 25, 150, 18, 5, 'rgba(90,58,134,.2)');
}

/* ============================================================ the view, layout and state */
const PS = 168;           // pony sprite box, logical units
const PH = { JV: 640, JV2: 930, G: 2400 }; // a lower first jump so the double jump is the big one
const HB = { l: -32, r: 36, t: -96, b: -4 }; // pony hitbox from the feet
let EL = null, CV = null, CTX = null;
const V = { cssW: 0, cssH: 0, dpr: 1, s: 1, k: 1, vw: 0, vh: 0, gy: 0, gb: 0, ceil: -300 };
let G = null;       // the running level
let ART = null;     // pre-rendered art for the current world/size
let SPR = {};       // sprite cache for the current k
let PONY = null;    // pony sprites { run:[..], ... }
let RAF = 0, LAST = 0;
const FPS = { frames: 0, t: 0, fps: 0, samples: [] };

function layout() {
  if (!CV) return;
  // clientWidth/Height, NOT getBoundingClientRect: the view slides in with scale(.94) and a bounce,
  // and a rect read mid-animation sized the whole game to the shrunken box, then CSS stretched it (the "zoomed in" bug)
  const r = { width: CV.clientWidth, height: CV.clientHeight }; if (!r.width || !r.height) return false;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const portrait = r.height > r.width * 1.1, narrow = r.width < 560;
  const s = Math.max(.42, Math.min(r.height / 540, r.width / (narrow ? 540 : portrait ? 620 : 740)));
  // a fresh canvas (the view is rebuilt when she comes back to Run) starts at 300x150, so check the canvas too
  const changed = Math.abs(r.width - V.cssW) > .5 || Math.abs(r.height - V.cssH) > .5 || dpr !== V.dpr || CV.width !== Math.round(r.width * dpr) || CV.height !== Math.round(r.height * dpr);
  Object.assign(V, { cssW: r.width, cssH: r.height, dpr, s, k: s * dpr, vw: r.width / s, vh: r.height / s });
  V.gb = Math.max(96, V.vh * (V.vh > V.vw * 1.1 ? .3 : .2)); V.gy = V.vh - V.gb;
  V.ceil = -Math.min(430, V.gy - 150);
  if (changed) { CV.width = Math.round(r.width * dpr); CV.height = Math.round(r.height * dpr); }
  return changed;
}

/* build the scenery tiles for one world at a given scale */
function buildArt(wi, k, vw, vh, gy) {
  const W = WORLDS[wi], P = PAINT[W.id];
  const TW = Math.max(1100, Math.ceil(vw * 1.08));
  const r = rng(4242 + wi * 977);
  const art = { wi, TW, k, vw, vh, gy, layers: [] };
  const [sky, sc] = mk(4, vh, Math.min(k, 1)); sc.fillStyle = vg(sc, 0, gy, W.sky.slice(0, 3)); sc.fillRect(0, 0, 4, gy + 1); sc.fillStyle = vg(sc, gy, vh, [W.sky[2], W.sky[3]]); sc.fillRect(0, gy, 4, vh - gy); art.sky = sky;
  P.layers.forEach(L => {
    if (L.full) {
      const res = Math.min(1, k) * .65, w = Math.ceil(TW * k * res), h = Math.ceil(vh * k * res);
      const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { alpha: false }); x.setTransform(w / TW, 0, 0, h / vh, 0, 0); c.lw = TW; c.lh = vh;
      x.drawImage(sky, 0, 0, TW, vh); P[L.k](x, TW, gy + 20, rng(r() * 1e9));
      art.skyTile = c; art.skyF = L.f; return;
    }
    const H = L.h;
    const [c, x] = mk(TW, H + (L.top || L.full ? 0 : 30), k * L.res);
    if (!L.top && !L.full) { x.save(); P[L.k](x, TW, H, rng(r() * 1e9)); x.restore(); }
    else P[L.k](x, TW, H, rng(r() * 1e9));
    art.layers.push({ f: L.f, img: c, h: H, top: !!L.top, full: !!L.full });
  });
  const GW = 480, GH = Math.min(260, Math.max(60, vh - gy)) + TOPM;
  const [gc, gx] = mk(GW, GH, k); P.ground(gx, GW, GH, rng(99 + wi)); art.ground = gc; art.GW = GW; art.GH = GH;
  const gd = gx.getImageData(2, gc.height - 2, 1, 1).data; art.groundBottom = `rgb(${gd[0]},${gd[1]},${gd[2]})`;
  return art;
}
function sprite(name, wl, hl, paint) {
  let c = SPR[name]; if (c) return c;
  const [cv, x] = mk(wl, hl, V.k); paint(x); SPR[name] = cv; return cv;
}
function obSprite(type, wid) { const [w, h] = OB[type]; return sprite('ob:' + type + wid, w + PAD * 2, h + PAD * 2, c => paintOb(c, type, w, h, wid)); }
function pickSprite(kind, arg) { return sprite('pk:' + kind + (arg || ''), 64, 64, c => paintPick(c, kind, 64, arg)); }
function partSprite(kind, col) { return sprite('pt:' + kind + col, 24, 24, c => paintPart(c, kind, 24, col)); }
function platSprite(wid) { return sprite('pl:' + wid, 200, 30, c => PAINT[wid].plat(c, 200, 30)); }

function loadPony(pony) {
  const size = Math.round(PS * V.k / 8) * 8;
  const poses = ['run', 'jump', 'fly', 'cast', 'stand'];
  const set = { size };
  const all = [];
  poses.forEach(p => { set[p] = []; for (let i = 0; i < 8; i++) { const c = US.pony.canvas(pony, { pose: p, frame: i, size, shadow: false }); set[p].push(c); all.push(c.ready); } });
  set.ready = Promise.all(all);
  return set;
}

/* ============================================================ level generator */
function buildLevel(wi, li, canFly) {
  const W = WORLDS[wi], d = gIndex(wi, li) / (NLEV - 1);
  const r = rng(7919 * (wi + 1) + 131 * (li + 1) + (canFly ? 7 : 0));
  const speed = W.speed + li * 5;
  const dur = lerp(W.dur[0], W.dur[1], W.n > 1 ? li / (W.n - 1) : 0);
  const L = Math.round(speed * dur / 10) * 10;
  const ents = [], gaps = [], plats = [], rollers = [];
  let gc = 0, total = 0;
  const gem = (x, y) => { ents.push({ k: 'gem', x, y, c: gc++ % 5 }); total++; };
  const star = (x, y) => { ents.push({ k: 'star', x, y }); total++; };
  const sp = (x, y) => { ents.push({ k: 'sp', x, y, s: W.sp === 'mix' ? ['candy', 'heart', 'note', 'flake'][gc++ % 4] : W.sp }); total++; };
  const ob = (type, x, y) => { const [w, h] = OB[type]; const o = { k: 'ob', type, x, y: y || 0, w, h, x0: x }; if (type === 'snowball') rollers.push(o); else ents.push(o); return o; };
  const T = 2 * PH.JV / PH.G;
  const arc = (cx, n, item) => { const half = speed * T / 2; for (let i = 0; i < n; i++) { const u = (i + 1) / (n + 1), t = u * T, h = PH.JV * t - PH.G * t * t / 2; (item || gem)(cx - half + u * 2 * half, -(h + 58)); } };
  const obs = W.ob;
  let tut = wi === 0 && li === 0 ? 2 : 0;
  const C = {
    gems: x => { const n = 5 + Math.floor(r() * 3), wave = r() < .5; for (let i = 0; i < n; i++) gem(x + i * 54, -56 - (wave ? Math.sin(i / (n - 1) * Math.PI) * 60 : 0)); if (!tut) { const t = pickR(r, obs.filter(q => q !== 'puff')) || 'log'; ob(t, x + n * 27 - OB[t][0] / 2); } return x + n * 54; },
    hop: x => { const t = tut ? pickR(r, ['puddle', 'log']) : pickR(r, obs); const o = ob(t, x + 140); if (tut > 0) { o.tut = 1; tut--; } arc(o.x + o.w / 2, 5);
      if (!tut && !(wi === 0 && li === 0) && r() < .45 + d * .35) { const t2 = pickR(r, obs), o2 = ob(t2, o.x + o.w + speed * T * 1.25 + 40); arc(o2.x + o2.w / 2, 4); return o2.x + o2.w + 60; }
      return o.x + o.w + 60; },
    hop2: x => { const g = speed * T * 1.3 + 60; const a = ob(pickR(r, obs), x + 120), b = ob(pickR(r, obs), a.x + a.w + g); arc(a.x + a.w / 2, 4); arc(b.x + b.w / 2, 4); return b.x + b.w + 60; },
    sky: x => { for (let i = 0; i < 4; i++) gem(x + 60 + i * 58, -110 - i * 42); star(x + 330, -300); for (let i = 0; i < 3; i++) gem(x + 400 + i * 58, -250 + i * 58); return x + 560; },
    special: x => { for (let i = 0; i < 4; i++) sp(x + 40 + i * 72, -70 - Math.sin(i / 3 * Math.PI) * 70); if (!tut && r() < .7) { const t = pickR(r, obs.filter(q => q !== 'puff')) || 'log'; ob(t, x + 148 - OB[t][0] / 2); } return x + 330; },
    gap: x => { const w = Math.round(lerp(100, 165, Math.min(1, d * 1.15)) + r() * 20); gaps.push([x + 120, x + 120 + w]); arc(x + 120 + w / 2, 5); return x + 120 + w + 80; },
    plat: x => { let xx = x + 90; [-120, -200, -130].forEach(h => { plats.push({ x: xx, w: 200, y: h }); for (let j = 0; j < 3; j++) gem(xx + 40 + j * 60, h - 58); xx += 290; }); if (r() < .6) { const t = pickR(r, obs); if (t !== 'puff') ob(t, x + 420); } return xx + 40; },
    bounce: x => { const o = ob('bouncy', x + 100), v = 1250, Tb = 2 * v / PH.G; for (let i = 1; i < 8; i++) { const t = i / 8 * Tb, h = v * t - PH.G * t * t / 2; (i === 4 ? star : gem)(o.x + o.w / 2 + speed * t, -(h + 60)); } return o.x + speed * Tb + 140; },
    roll: x => { const o = ob('snowball', x + 600); o.vx = -105; for (let i = 0; i < 3; i++) gem(x + 120 + i * 54, -150); return x + 380; },
    // three in a row, each one jump apart
    trio: x => { let xx = x + 120; for (let i = 0; i < 3; i++) { const t = pickR(r, obs.filter(q => q !== 'puff')) || 'log', o = ob(t, xx); arc(o.x + o.w / 2, 3); xx = o.x + o.w + speed * T * 1.15 + 50; } return xx; },
    // low steps to hop up, with something to jump over underneath
    steps: x => { let xx = x + 100; [-70, -125, -180].forEach((h, i) => { plats.push({ x: xx, w: 150, y: h }); for (let j = 0; j < 2; j++) gem(xx + 45 + j * 60, h - 58); if (i === 1) { const t = pickR(r, obs.filter(q => q !== 'puff')) || 'log'; ob(t, xx + 10); } xx += 210; }); return xx + 60; },
    // grumpy clouds hanging low: stay on the ground and run under them
    duck: x => { const n = 2 + (r() < .5 ? 1 : 0); let xx = x + 140; for (let i = 0; i < n; i++) { const o = ob('puff', xx, -112); o.hi = 1; xx += OB.puff[0] + 70; } for (let j = 0; j < n * 3; j++) gem(x + 150 + j * 52, -40); return xx + 40; },
    skyrun: x => { let xx = x; if (!canFly) { ents.push({ k: 'feather', x: x + 30, y: -86 }); xx += 140; } const n = 12; for (let i = 0; i < n; i++) gem(xx + 150 + i * 62, -210 - Math.sin(i / (n - 1) * Math.PI) * 90); star(xx + 150 + n * 62 + 30, -250); return xx + 150 + n * 62 + 140; },
  };
  const wts = [['gems', 2], ['hop', 7], ['special', .8], ['sky', .7]];
  if (!(wi === 0 && li === 0)) { wts.push(['hop2', 1.6 + d * 2.6], ['trio', 1.4 + d * 2], ['steps', 1.3], ['duck', 1 + d]); }
  if (W.gaps) wts.push(['gap', 1.1 + d * 1.6]);
  if (W.plats) wts.push(['plat', 1.1]);
  if (W.bounce) wts.push(['bounce', 1.6]);
  if (W.roll) wts.push(['roll', 2.6]);
  if (W.fly) wts.push(['skyrun', 1.5]);
  const tot = wts.reduce((a, q) => a + q[1], 0);
  const pickC = () => { let x = r() * tot; for (const [n, w] of wts) { x -= w; if (x < 0) return n; } return 'gems'; };
  let x = 650, last = '', last2 = '', ci = 0;
  while (x < L - 700) {
    ci++;
    let c = tut > 0 && x > 900 ? 'hop' : W.fly && ci % 6 === 2 ? 'skyrun' : W.gaps && ci % 7 === 4 ? 'gap' : W.roll && ci % 6 === 5 ? 'roll' : pickC();
    if (!tut && (c === last && (c === last2 || r() < .6))) continue;
    x = C[c](x); last2 = last; last = c;
    x += lerp(230, 130, d) + r() * 90;
  }
  const solid = xx => !gaps.some(g => xx > g[0] - 40 && xx < g[1] + 40);
  const cps = [L / 3, 2 * L / 3].map(v => { v = Math.round(v); while (!solid(v)) v += 40; return v; });
  [.42, .78].forEach(f => { let v = Math.round(L * f); ents.push({ k: 'refill', x: v, y: -150 }); });
  ents.sort((a, b) => a.x - b.x);
  return { wi, li, W, d, L, speed, ents, gaps, plats, rollers, cps, total };
}

/* ============================================================ game */
function newGame(wi, li) {
  const pony = US.stable.active() || US.pony.norm(US.pony.random());
  const kind = US.pony.kind(pony);
  const winged = kind === 'Pegasus' || kind === 'Alicorn';
  const lev = buildLevel(wi, li, winged);
  const pw = US.powers.get(pony.power);
  G = Object.assign(lev, {
    pony, winged, pw, ab: pw.runAbility,
    state: 'ready', t: 0, camX: -V.vw * .27, gems: 0, got: 0, value: 0,
    p: { x: 0, y: 0, vy: 0, vx: 0, ground: true, jumps: 0, coyote: 0, buffer: 0, sx: 1, sy: 1, sqv: 0, bonk: 0, inv: 0, sparkles: 3, bubble: false,
      feather: 0, flyT: 0, anim: 0, landT: 0, castT: 0, rescue: null, dustT: 0, prevY: 0, trail: [] },
    hold: 0, holdT: 0, keys: {}, ptrs: new Set(),
    power: { on: false, t: 0, cd: 1, max: W_CD(wi) }, slowT: 0,
    parts: [], pops: [], flash: 0, shake: 0, cp: 0, cpHit: [false, false], i0: 0, combo: 0, comboT: 0,
    tutOn: null, said: {}, finishT: 0, oops: null,
  });
  G.p.x = 0;
  PONY = loadPony(pony);
  return G;
}
const W_CD = wi => WORLDS[wi].cd;

function solidAt(x) { for (const g of G.gaps) if (x > g[0] + 10 && x < g[1] - 10) return false; return true; }
function gapAt(x) { for (const g of G.gaps) if (x > g[0] + 10 && x < g[1] - 10) return g; return null; }
function elevated() { const t = G.power.on ? G.ab.type : ''; return t === 'bridge' ? -135 : t === 'surf' ? -112 : t === 'float' ? -178 + Math.sin(G.t * 3) * 8 : null; }

/* input */
function press(id) {
  if (!G) return;
  if (G.state === 'ready') { startPlay(); return; }
  if (G.state !== 'play' || G.oops) return;
  if (id != null) G.ptrs.add(id);
  G.holdT = 0;
  jump();
}
function release(id) { if (!G) return; if (id != null) G.ptrs.delete(id); }
const holding = () => G && G.ptrs.size > 0;

function jump() {
  const p = G.p; if (p.rescue) return;
  if (G.tutOn) { G.tutOn.done = true; G.tutOn = null; hint(null); }
  const ev = elevated();
  if (p.ground || p.coyote > 0 || ev != null && p.y >= ev - 4) {
    p.vy = -PH.JV; p.ground = false; p.coyote = 0; p.jumps = 1; p.sx = .82; p.sy = 1.2; p.sqv = 0;
    blip(320, 760, .18, .16); dust(p.x - 10, p.y, 5);
  } else if (p.jumps < 2 || (G.power.on && G.ab.type === 'doubleJump')) {
    p.vy = -PH.JV2; p.jumps++; p.sx = .85; p.sy = 1.18;
    blip(520, 1100, .18, .14); ding(91, .08);
    burst(p.x, p.y - 20, 8, 'spark', ['#fff', '#ffd34d', '#ff8fc8'], 220);
    if (G.power.on && G.ab.type === 'doubleJump') puffCloud(p.x, p.y);
  } else { p.buffer = .14; }
}
function usePower() {
  if (!G || G.state !== 'play' || G.oops) return;
  const P = G.power; if (P.on || P.cd < 1) { US.sfx('boop'); return; }
  const a = G.ab, p = G.p;
  P.on = true; P.t = a.duration || 0; P.cd = 0; p.castT = .45;
  US.say(a.name + '!'); US.sfx('magic');
  burst(p.x, p.y - 60, 22, 'spark', G.pw.colors.concat('#ffffff'), 420);
  G.flash = .35;
  if (a.type === 'life') { p.bubble = true; P.on = false; }
  if (a.type === 'glide' || a.type === 'float') { if (p.ground) { p.vy = -760; p.ground = false; p.jumps = 1; } }
  if (a.type === 'slow') G.slowT = a.duration;
  paintPower();
}

/* particles */
function part(o) { if (G.parts.length > 380) G.parts.shift(); G.parts.push(o); }
function burst(x, y, n, kind, cols, sp, o) {
  o = o || {};
  for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = sp * (.35 + Math.random() * .75); part({ img: partSprite(kind, cols[i % cols.length]), x, y, vx: Math.cos(a) * v + (o.vx || 0), vy: Math.sin(a) * v - (o.up || 60), g: o.g != null ? o.g : 500, t: 0, max: .5 + Math.random() * .5, s: (o.s || 18) * (.6 + Math.random() * .7), rot: Math.random() * TAU, vr: (Math.random() - .5) * 8, grow: o.grow || 0 }); }
}
function dust(x, y, n) { for (let i = 0; i < n; i++) part({ img: partSprite('puff', G.W.id === 'caves' ? '#d8c8ff' : G.W.id === 'night' ? '#ffffff' : '#fff4fa'), x: x + (Math.random() - .5) * 30, y: y - 4, vx: -60 - Math.random() * 90, vy: -30 - Math.random() * 50, g: 0, t: 0, max: .45 + Math.random() * .2, s: 14 + Math.random() * 10, rot: 0, vr: 0, grow: 1.6, fade: 1 }); }
function puffCloud(x, y) { for (let i = 0; i < 7; i++) part({ img: partSprite('puff', '#ffffff'), x: x + (i - 3) * 9, y: y + 6, vx: (i - 3) * 30, vy: 20, g: 0, t: 0, max: .55, s: 22, rot: 0, vr: 0, grow: 1.2, fade: 1 }); }

/* collisions and the world step */
function hitPony(o, kind) {
  const p = G.p;
  const t = G.power.on ? G.ab.type : '';
  if (t === 'invincible' || t === 'speed') { knock(o, true); return; }
  if (t === 'shield') { knock(o, false); burst(o.x + o.w / 2, -o.h / 2, 10, 'petal', ['#ffb3da', '#ff8fc8', '#fff'], 300); return; }
  if (p.inv > 0) return;
  if (p.bubble) { p.bubble = false; p.inv = 1.2; burst(p.x, p.y - 60, 16, 'heart', ['#ff7fa8', '#ffd1e3'], 320); ding(84, .15); knock(o, false); return; }
  p.sparkles--; p.inv = 1.7; p.bonk = .75; p.vy = Math.min(p.vy, -480); p.ground = false; p.vx *= .3;
  G.shake = .25; US.sfx('boop'); if (kind === 'puddle') splash();
  burst(p.x + 20, p.y - 80, 10, 'star', ['#ffd34d', '#fff'], 260);
  if (o) o.hitT = .4;
  paintHearts(true);
  if (!G.said.oops || G.t - G.said.oops > 6) { G.said.oops = G.t; US.say(p.sparkles > 0 ? pickR(Math.random, ['Oopsie!', 'Bonk!', 'Oops!']) : 'Oopsie!'); }
  if (p.sparkles <= 0) setTimeout(() => G && G.state === 'play' && startOops(), 650);
}
function knock(o, smash) {
  if (!o || o.gone) return; o.gone = true;
  if (smash) { burst(o.x + o.w / 2, o.y - o.h / 2, 14, G.W.id === 'caves' ? 'shard' : 'spark', ['#ffffff', '#ffd34d', '#c9a6ff', '#ff8fc8'], 380); ding(96, .12); }
  else { o.fly = { vx: 420, vy: -520, rot: 0 }; thump(.2); }
}
function collect(e) {
  e.got = true; G.got++;
  const val = e.k === 'gem' ? 1 : e.k === 'star' ? 5 : e.k === 'sp' ? 2 : 0;
  G.value += val;
  const img = e.k === 'gem' ? pickSprite('gem', GEMC[e.c]) : e.k === 'star' ? pickSprite('star') : e.k === 'sp' ? pickSprite(e.s) : pickSprite(e.k);
  G.pops.push({ img, x: e.x, y: e.y, t: 0 });
  const col = e.k === 'gem' ? GEMC[e.c] : e.k === 'star' ? '#ffd34d' : '#ff8fc8';
  burst(e.x, e.y, e.k === 'star' ? 14 : 6, 'spark', [col, '#ffffff'], e.k === 'star' ? 300 : 200, { g: 200, up: 30 });
  if (e.k === 'star') { US.sfx('chime'); }
  else { G.combo = G.comboT > 0 ? Math.min(G.combo + 1, PENTA.length - 1) : 0; G.comboT = .55; ding(79 + PENTA[G.combo], .17); }
  paintGems();
}
function startOops() {
  G.oops = { t: 0 }; US.say("Let's try again!"); US.sfx('whoosh');
}
function doOopsReset() {
  const p = G.p; const back = G.cpHit[1] ? G.cps[1] : G.cpHit[0] ? G.cps[0] : 200;
  p.x = back; p.y = 0; p.vy = 0; p.ground = true; p.sparkles = 3; p.inv = 2; p.bonk = 0; p.rescue = null; p.vx = 0; p.trail.length = 0;
  G.ents.forEach(e => { if (e.k === 'ob' && e.x > back - 50) { e.gone = false; e.fly = null; } });
  G.rollers.forEach(o => { o.x = o.x0; o.gone = false; o.fly = null; o.live = false; });
  G.i0 = 0; G.camX = p.x - V.vw * .27; paintHearts();
}

function step(dt) {
  const p = G.p, P = G.power;
  G.t += dt;
  // tutorial slow-motion: wait for the tap
  let ts = 1;
  if (G.slowT > 0) ts = .55;
  if (G.tutOn) ts = Math.max(.12, 1 - (G.t - G.tutOn.t0) * 2.2);
  const sdt = dt * ts;

  // power timers run in real time
  if (P.on) {
    P.t -= dt;
    const t = G.ab.type;
    if (P.t <= 0) {
      if ((t === 'bridge' || t === 'surf' || t === 'float' || t === 'speed') && !solidAt(p.x)) P.t = .05; // never end over a gap
      else { P.on = false; P.t = 0; if (t === 'slow') G.slowT = 0; }
    }
  } else if (P.cd < 1) { P.cd = Math.min(1, P.cd + dt / P.max); if (P.cd >= 1) { burst(p.x, p.y - 60, 10, 'spark', G.pw.colors, 200); if (!G.said.ready || G.t - G.said.ready > 25) { G.said.ready = G.t; US.say('Magic ready!'); } } }
  if (G.slowT > 0) G.slowT -= dt;
  if (p.feather > 0) p.feather -= dt;
  if (G.comboT > 0) G.comboT -= dt;
  if (p.castT > 0) p.castT -= dt;

  if (G.oops) {
    G.oops.t += dt;
    if (G.oops.t > .55 && !G.oops.reset) { G.oops.reset = true; doOopsReset(); }
    if (G.oops.t > 1.2) G.oops = null;
    return;
  }
  if (G.state === 'finish') { finishStep(dt); return; }

  // hold: sprint or fly
  const hold = holding() || G.keys.jump;
  if (hold) G.holdT += dt; else G.holdT = 0;
  const canFly = G.winged || p.feather > 0;
  const flying = canFly && hold && !p.ground && !p.rescue;
  const sprint = !canFly && hold && G.holdT > .2;
  p.sprint = sprint; p.flying = flying;
  if (flying) p.flyT = .35; else if (p.flyT > 0) p.flyT -= dt;

  // speed
  // the pace builds through the level: a touch slower at the start, about 1.5x by the gate
  const ramp = .92 + .58 * clamp(p.x / G.L, 0, 1);
  let target = G.speed * ramp * (sprint ? 1.42 : 1) * (flying ? 1.15 : 1) * (P.on && G.ab.type === 'speed' ? 1.75 : 1);
  if (p.bonk > 0) { target *= .35; p.bonk -= dt; }
  if (p.rescue) target = 0;
  p.vx += (target - p.vx) * Math.min(1, sdt * (p.vx < target ? 3 : 6));
  if (!p.rescue) p.x += p.vx * sdt;

  // vertical
  p.prevY = p.y;
  if (p.rescue) {
    const R = p.rescue; R.t += dt / 1.1; const u = easeOut(Math.min(1, R.t));
    p.x = lerp(R.x0, R.x1, u); p.y = lerp(R.y0, R.y1, u) - Math.sin(u * Math.PI) * 120; p.vy = 0;
    if (R.t >= 1) { p.rescue = null; p.inv = 1.2; p.jumps = 1; }
  } else {
    const ev = elevated();
    const t = P.on ? G.ab.type : '';
    let g = PH.G, maxFall = 1100;
    if (t === 'glide') { g = 650; maxFall = hold ? 60 : 120; }
    if (flying) { p.vy += (-360 - p.vy) * Math.min(1, sdt * 5); g = 0; }
    else if (p.flyT > 0 || (canFly && !p.ground && p.vy > 0)) { g = 1300; maxFall = 460; }
    p.vy = Math.min(maxFall, p.vy + g * sdt);
    p.y += p.vy * sdt;
    if (p.y < V.ceil) { p.y = V.ceil; if (p.vy < 0) p.vy *= .3; }
    // floors: elevated road, platforms, ground
    let floor = Infinity;
    if (ev != null) floor = ev;
    else {
      if (solidAt(p.x) || (t === 'speed')) floor = 0;
      if (p.vy >= 0) for (const pl of G.plats) { if (p.x > pl.x - 8 && p.x < pl.x + pl.w + 8 && p.prevY <= pl.y + 2 && p.y >= pl.y) { floor = Math.min(floor, pl.y); } }
    }
    const was = p.ground;
    if (ev == null && t !== 'speed' && p.y > 22) { const gq = G.gaps.find(q => p.x > q[0] - 30 && p.x < q[1] + 30); if (gq) { p.x = clamp(p.x, gq[0] + 14, gq[1] - 14); floor = Infinity; } }
    if (floor !== Infinity && ev == null && p.prevY > floor + 30) floor = Infinity; // below the edge: keep falling, no pop-up
    if (ev != null && p.y > ev && p.vy >= 0) { p.y = Math.max(ev, p.y - 500 * sdt); if (p.y <= ev + 2) { p.y = ev; p.vy = 0; p.ground = true; p.jumps = 0; } else p.ground = false; }
    else if (p.y >= floor && p.vy >= 0) {
      if (!was && p.vy > 380) { p.sx = 1.22; p.sy = .76; p.sqv = 0; p.landT = .12; dust(p.x - 6, floor, 6); thump(.18); }
      p.y = floor; p.vy = 0; p.ground = true; p.jumps = 0; p.coyote = .12;
      if (p.buffer > 0) { p.buffer = 0; jump(); }
    } else {
      p.ground = false;
      if (was) p.coyote = .12;
    }
    if (!p.ground && p.coyote > 0) p.coyote -= sdt;
    if (p.buffer > 0) p.buffer -= sdt;
    // stepped off a platform edge
    if (p.ground && p.y < -1 && ev == null) { const on = G.plats.some(pl => p.x > pl.x - 8 && p.x < pl.x + pl.w + 8 && Math.abs(p.y - pl.y) < 3); if (!on) { p.ground = false; p.coyote = .12; } }
    // fell into a gap
    if (p.y > 230) {
      const g2 = gapAt(p.x) || G.gaps.find(q => p.x > q[0] - 60 && p.x < q[1] + 60) || [p.x, p.x];
      if (t === 'invincible') { p.vy = -1350; p.y = 220; burst(p.x, 0, 12, 'shard', ['#c9a6ff', '#fff'], 300); }
      else {
        p.rescue = { t: 0, x0: p.x, y0: p.y, x1: g2[1] + 90, y1: -40 };
        US.sfx('whee');
        if (p.bubble) { p.bubble = false; } else { p.sparkles--; paintHearts(true); }
        if (!G.said.bubble || G.t - G.said.bubble > 8) { G.said.bubble = G.t; US.say('Up you go!'); }
        if (p.sparkles <= 0) { p.rescue = null; startOops(); }
      }
    }
  }
  // squash and stretch spring
  const kx = 220, damp = 16;
  p.sqv += ((1 - p.sy) * kx - p.sqv * damp) * dt; p.sy += p.sqv * dt; p.sx = 1 + (1 - p.sy) * .9;
  if (p.inv > 0) p.inv -= dt;
  if (p.landT > 0) p.landT -= dt;
  p.anim += sdt * (p.vx / 300) * (sprint ? 16 : 13);

  // trails and dust
  const trailOn = sprint || flying || p.flyT > 0 || (P.on && (G.ab.type === 'speed' || G.ab.type === 'glide'));
  if (trailOn) { p.trail.push({ x: p.x - 28, y: p.y - 58 }); if (p.trail.length > 40) p.trail.shift(); }
  else if (p.trail.length) { p.trail.shift(); if (p.trail.length) p.trail.shift(); }
  if (p.ground && p.vx > 50 && !p.rescue) { p.dustT -= sdt; if (p.dustT <= 0) { p.dustT = sprint ? .06 : .14; dust(p.x - 30, p.y, sprint ? 2 : 1); } }
  if (!p.ground && Math.random() < sdt * 14) part({ img: partSprite('spark', pickR(Math.random, G.pw.colors.concat('#ffffff'))), x: p.x - 40 + Math.random() * 30, y: p.y - 40 - Math.random() * 50, vx: -80, vy: 20, g: 0, t: 0, max: .6, s: 10 + Math.random() * 8, rot: 0, vr: 2, fade: 1 });
  if (P.on) powerFx(sdt);

  // entities
  const hx0 = p.x + HB.l, hx1 = p.x + HB.r, hy0 = p.y + HB.t, hy1 = p.y + HB.b;
  const pcx = p.x + 2, pcy = p.y - 52;
  const magnet = P.on && G.ab.type === 'magnet';
  while (G.i0 < G.ents.length && G.ents[G.i0].x < G.camX - 400) G.i0++;
  const xMax = G.camX + V.vw + 300;
  const noHit = elevated() != null || !!p.rescue;
  for (let i = G.i0; i < G.ents.length; i++) {
    const e = G.ents[i]; if (e.x > xMax) break;
    if (e.k === 'ob') {
      if (e.fly) { e.fly.vy += 1400 * sdt; e.x += e.fly.vx * sdt; e.y += e.fly.vy * sdt; e.fly.rot += 8 * sdt; continue; }
      if (e.gone) continue;
      if (e.hitT > 0) e.hitT -= sdt;
      if (e.sq > 0) e.sq -= sdt * 4;
      let oy1 = e.y, oy0 = e.y - e.h;
      if (e.type === 'puff' && e.hi) { const b = Math.sin(G.t * 2.4 + e.x * .01) * 6; oy1 = e.y + b; oy0 = oy1 - e.h; e.by = oy1; }
      else if (e.type === 'puff') { const b = Math.sin(G.t * 2.4 + e.x * .01) * 12; oy1 = -26 + b; oy0 = oy1 - e.h; e.by = oy1; }
      if (e.tut && !e.done && !G.tutOn && e.x - p.x < 230 && e.x - p.x > 0 && p.ground) { G.tutOn = e; e.t0 = G.t; hint('jump'); US.say('Jump!'); }
      if (noHit) continue;
      const ox0 = e.x + 8, ox1 = e.x + e.w - 8, top = oy0 + 8;
      if (hx1 > ox0 && hx0 < ox1 && hy1 > top && hy0 < oy1) {
        if (e.type === 'bouncy') { if (p.vy >= -100) { p.vy = -1250; p.ground = false; p.jumps = 1; p.sy = 1.25; p.sqv = 0; e.sq = 1; US.sfx('whee'); burst(e.x + e.w / 2, top, 10, 'spark', RB, 260); } continue; }
        if (e.type === 'puddle') { if (p.y > -8 && !(G.power.on && G.ab.type !== 'life')) { hitPony(e, 'puddle'); burst(p.x, 0, 12, 'dot', ['#bfe6ff', '#ffffff'], 260); e.gone = false; } else if (p.y > -8) hitPony(e, 'puddle'); continue; }
        // stomp: falling onto the top bounces off
        if (p.vy > 0 && p.prevY <= top + 16) { p.vy = e.type === 'mushroom' ? -1050 : -820; p.y = top; p.jumps = 1; p.sy = 1.22; p.sqv = 0; e.sq = 1; thump(.2); blip(300, 900, .16, .15); burst(p.x, top, 8, 'spark', ['#fff', '#ffd34d'], 220); continue; }
        hitPony(e, e.type);
      }
    } else if (!e.got) {
      let ex = e.x, ey = e.y;
      if (magnet) { const dx = pcx - ex, dy = pcy - ey, dd = Math.hypot(dx, dy); if (dd < 380) { e.mx = (e.mx || 0) + dx * Math.min(1, sdt * 7); e.my = (e.my || 0) + dy * Math.min(1, sdt * 7); e.x += dx * Math.min(1, sdt * 7); e.y += dy * Math.min(1, sdt * 7); ex = e.x; ey = e.y; } }
      const rr = e.k === 'star' ? 66 : 58;
      if (Math.abs(ex - pcx) < rr && Math.abs(ey - pcy) < rr + 14) {
        if (e.k === 'refill') { e.got = true; G.pops.push({ img: pickSprite('refill'), x: e.x, y: e.y, t: 0 }); if (p.sparkles < 3) { p.sparkles++; paintHearts(); US.say('Sparkle!'); } else if (!p.bubble) { p.bubble = true; } burst(e.x, e.y, 14, 'heart', ['#ff7eb6', '#ffd1e3'], 260); ding(88, .18); continue; }
        if (e.k === 'feather') { e.got = true; G.pops.push({ img: pickSprite('feather'), x: e.x, y: e.y, t: 0 }); p.feather = 9; US.say(SV().tips.fly ? 'Fly!' : 'Hold to fly!'); SV().tips.fly = 1; US.sfx('whee'); burst(e.x, e.y, 16, 'spark', ['#ffffff', '#9fd8ff'], 280); continue; }
        collect(e);
      }
    }
  }
  // rollers
  for (const o of G.rollers) {
    if (o.gone && !o.fly) continue;
    if (o.fly) { o.fly.vy += 1400 * sdt; o.x += o.fly.vx * sdt; o.y += o.fly.vy * sdt; o.fly.rot += 8 * sdt; continue; }
    if (!o.live && o.x - G.camX < V.vw + 60) o.live = true;
    if (!o.live) continue;
    o.x += o.vx * sdt; o.rot = (o.rot || 0) + o.vx * sdt / 31;
    if (!solidAt(o.x + o.w / 2)) { o.gone = true; burst(o.x + o.w / 2, -20, 12, 'flake', ['#ffffff'], 240); continue; }
    if (noHit) continue;
    if (hx1 > o.x + 8 && hx0 < o.x + o.w - 8 && hy1 > -o.h + 10 && hy0 < 0) {
      if (p.vy > 0 && p.prevY <= -o.h + 24) { p.vy = -860; p.jumps = 1; p.sy = 1.2; p.sqv = 0; o.gone = true; burst(o.x + o.w / 2, -o.h / 2, 16, 'flake', ['#ffffff', '#cfe6ff'], 320); thump(.2); continue; }
      hitPony(o, 'snowball'); if (!o.fly) { o.gone = true; burst(o.x + o.w / 2, -o.h / 2, 16, 'flake', ['#ffffff', '#cfe6ff'], 320); }
    }
  }
  // checkpoints
  G.cps.forEach((cx, i) => { if (!G.cpHit[i] && p.x > cx) { G.cpHit[i] = true; G.cp = i + 1; ding(84, .15); ding(91, .1); burst(cx + 50, -110, 14, 'spark', RB, 260); } });
  // finish
  if (p.x >= G.L) { G.state = 'finish'; G.finishT = 0; onFinish(); }

  // particles
  for (let i = G.parts.length - 1; i >= 0; i--) { const q = G.parts[i]; q.t += dt; if (q.t > q.max) { G.parts.splice(i, 1); continue; } q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.rot += q.vr * dt; }
  for (let i = G.pops.length - 1; i >= 0; i--) { G.pops[i].t += dt; if (G.pops[i].t > .32) G.pops.splice(i, 1); }

  // camera
  const ahead = V.vw * .27;
  G.camX += ((p.x - ahead) - G.camX) * Math.min(1, dt * 12);
  if (Math.abs(p.x - ahead - G.camX) > 260) G.camX = p.x - ahead;
  if (G.shake > 0) G.shake -= dt;
  if (G.flash > 0) G.flash -= dt;
}
function powerFx(dt) {
  const p = G.p, t = G.ab.type, cols = G.pw.colors;
  const rate = { magnet: 10, shield: 8, slow: 5, glide: 6, float: 8, invincible: 10, speed: 18, bridge: 6, surf: 14, doubleJump: 3 }[t] || 4;
  if (Math.random() < dt * rate) {
    const kind = t === 'shield' ? 'petal' : t === 'slow' ? 'note' : t === 'glide' ? 'bfly' : t === 'invincible' ? 'shard' : t === 'surf' ? 'dot' : t === 'float' ? 'star' : 'spark';
    const col = t === 'surf' ? '#ffffff' : pickR(Math.random, cols.concat('#ffffff'));
    part({ img: partSprite(kind, col), x: p.x + (Math.random() - .5) * 120, y: p.y - 60 + (Math.random() - .5) * 110, vx: t === 'slow' ? -30 : -140, vy: t === 'slow' ? -60 : -20, g: 0, t: 0, max: .9, s: 14 + Math.random() * 10, rot: 0, vr: 3, fade: 1 });
  }
}
function finishStep(dt) {
  const p = G.p; G.finishT += dt;
  const stopX = G.L + 230;
  if (p.x < stopX) { p.vx = Math.max(60, Math.min(p.vx, (stopX - p.x) * 3)); p.x += p.vx * dt; }
  else p.vx = 0;
  // happy hops at the end
  p.vy += PH.G * dt; p.y += p.vy * dt; if (p.y >= 0) { p.y = 0; if (p.x >= stopX - 4 && G.finishT < 3.4) { p.vy = -620; p.sy = 1.15; p.sqv = 0; } else p.vy = 0; p.ground = p.vy === 0; } else p.ground = false;
  const kx = 220, damp = 16; p.sqv += ((1 - p.sy) * kx - p.sqv * damp) * dt; p.sy += p.sqv * dt; p.sx = 1 + (1 - p.sy) * .9;
  p.anim += dt * 10;
  if (p.trail.length) p.trail.shift();
  if (Math.random() < dt * 9) { const gx = G.L + 0; burst(gx + (Math.random() - .5) * 260, -120 - Math.random() * 220, 12, Math.random() < .5 ? 'star' : 'conf', RB.concat('#ffffff'), 260, { g: 300 }); }
  for (let i = G.parts.length - 1; i >= 0; i--) { const q = G.parts[i]; q.t += dt; if (q.t > q.max) { G.parts.splice(i, 1); continue; } q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.rot += q.vr * dt; }
  for (let i = G.pops.length - 1; i >= 0; i--) { G.pops[i].t += dt; if (G.pops[i].t > .32) G.pops.splice(i, 1); }
  const camT = Math.min(p.x - V.vw * .27, G.L - V.vw * .42);
  G.camX += (camT - G.camX) * Math.min(1, dt * 4);
  if (G.finishT > 2.4 && !G.resultsShown) { G.resultsShown = true; showResults(); }
}

/* ============================================================ render */
const PROF = { on: false, t: {} };
const pt = (k, t0) => { if (PROF.on) PROF.t[k] = (PROF.t[k] || 0) + performance.now() - t0; return performance.now(); };
function draw() {
  let T0 = performance.now();
  const c = CTX, k = V.k, vw = V.vw, vh = V.vh, gy = V.gy;
  const shake = G.shake > 0 ? (Math.random() - .5) * 10 * G.shake / .25 : 0;
  c.setTransform(k, 0, 0, k, 0, 0);
  c.imageSmoothingEnabled = true;
  const camX = G.camX + shake;
  { const TW = ART.TW; let off = (camX * ART.skyF) % TW; if (off < 0) off += TW; c.drawImage(ART.skyTile, -off, 0, TW, vh); if (TW - off < vw) c.drawImage(ART.skyTile, -off + TW, 0, TW, vh); }
  T0 = pt('sky', T0);
  for (const L of ART.layers) {
    const TW = ART.TW; let off = (camX * L.f) % TW; if (off < 0) off += TW;
    const y = L.top ? 0 : L.full ? 0 : gy - L.h;
    const h = L.img.lh;
    c.drawImage(L.img, -off, y, TW, h);
    if (TW - off < vw) c.drawImage(L.img, -off + TW, y, TW, h);
    T0 = pt('layer' + ART.layers.indexOf(L), T0);
  }
  // ground with gaps
  drawGround(c, camX);
  T0 = pt('ground', T0);
  // world objects
  const sx = x => x - camX, sy = y => gy + y;
  const wid = G.W.id;
  // checkpoints
  G.cps.forEach((cx, i) => { const X = sx(cx); if (X > -100 && X < vw + 50) { const img = sprite('flag' + (G.cpHit[i] ? 1 : 0), 100, 160, q => paintFlag(q, G.cpHit[i])); c.drawImage(img, X, sy(-150), 100, 160); } });
  // gate (back)
  const gateW = 300, gateH = 330, gX = sx(G.L) - gateW / 2;
  if (gX < vw + 50 && gX > -gateW - 50) c.drawImage(sprite('gate', gateW, gateH, q => paintGate(q, gateW, gateH)), gX, sy(-gateH + 26), gateW, gateH);
  // platforms
  for (const pl of G.plats) { const X = sx(pl.x); if (X > vw + 20 || X + pl.w < -20) continue; c.drawImage(platSprite(wid), X, sy(pl.y), pl.w, 30); }
  // obstacles + pickups
  const x0 = camX - 200, x1 = camX + vw + 150;
  for (let i = G.i0; i < G.ents.length; i++) {
    const e = G.ents[i]; if (e.x > x1) break; if (e.x < x0 - 200) continue;
    if (e.k === 'ob') drawOb(c, e, sx, sy, wid);
    else if (!e.got) {
      const img = e.k === 'gem' ? pickSprite('gem', GEMC[e.c]) : e.k === 'star' ? pickSprite('star') : e.k === 'sp' ? pickSprite(e.s) : pickSprite(e.k);
      const bob = Math.sin(G.t * 3.2 + e.x * .013) * 5, S = e.k === 'star' ? 70 : e.k === 'refill' || e.k === 'feather' ? 68 : 58;
      const shim = e.k === 'star' ? .88 + .12 * Math.sin(G.t * 5 + e.x) : 1;
      c.drawImage(img, sx(e.x) - S * shim / 2, sy(e.y + bob) - S / 2, S * shim, S);
    }
  }
  for (const o of G.rollers) { if (o.gone && !o.fly) continue; if (o.x > x1 || o.x < x0) continue; drawOb(c, o, sx, sy, wid); }
  T0 = pt('ents', T0);
  // pops
  for (const q of G.pops) { const u = q.t / .32, S = 58 * (1 + u * .9); c.globalAlpha = 1 - u; c.drawImage(q.img, sx(q.x) - S / 2, sy(q.y - u * 30) - S / 2, S, S); }
  c.globalAlpha = 1;
  // power effects under the pony
  drawPowerBack(c, sx, sy);
  // trail
  drawTrail(c, sx, sy);
  // pony
  T0 = pt('trail', T0);
  drawPony(c, sx, sy);
  T0 = pt('pony', T0);
  drawPowerFront(c, sx, sy);
  // gate front clouds
  if (gX < vw + 50 && gX > -gateW - 50) c.drawImage(sprite('gatef', gateW, 80, q => paintGateFront(q, gateW, 80)), gX, sy(-54), gateW, 80);
  // particles
  for (const q of G.parts) {
    const u = q.t / q.max, S = q.s * (1 + (q.grow || 0) * u);
    c.globalAlpha = q.fade ? (1 - u) * .9 : Math.min(1, (1 - u) * 2.5);
    if (q.rot) { c.save(); c.translate(sx(q.x), sy(q.y)); c.rotate(q.rot); c.drawImage(q.img, -S / 2, -S / 2, S, S); c.restore(); }
    else c.drawImage(q.img, sx(q.x) - S / 2, sy(q.y) - S / 2, S, S);
  }
  c.globalAlpha = 1;
  T0 = pt('parts', T0);
  // slow-time tint, flash, oops fade
  if (G.slowT > 0) { c.fillStyle = 'rgba(255,140,230,.10)'; c.fillRect(0, 0, vw, vh); }
  if (G.flash > 0) { c.fillStyle = 'rgba(255,255,255,' + (G.flash / .35 * .45).toFixed(3) + ')'; c.fillRect(0, 0, vw, vh); }
  if (G.oops) { const u = G.oops.t < .55 ? G.oops.t / .55 : Math.max(0, 1 - (G.oops.t - .55) / .65); c.fillStyle = 'rgba(255,240,250,' + u.toFixed(3) + ')'; c.fillRect(0, 0, vw, vh); if (u > .3) { c.globalAlpha = u; for (let i = 0; i < 8; i++) { const a = G.t * 2 + i / 8 * TAU; c.drawImage(partSprite('spark', RB[i % 6]), vw / 2 + Math.cos(a) * 90 - 16, vh * .45 + Math.sin(a) * 90 - 16, 32, 32); } c.globalAlpha = 1; } }
}
function drawGround(c, camX) {
  const gy = V.gy, vw = V.vw, GW = ART.GW, GH = ART.GH;
  const vis = G.gaps.filter(g => g[1] > camX - 40 && g[0] < camX + vw + 40);
  const tiles = () => {
    let off = camX % GW; if (off < 0) off += GW;
    for (let x = -off; x < vw; x += GW) c.drawImage(ART.ground, x, gy - TOPM, GW, GH);
    if (gy - TOPM + GH < V.vh) { c.fillStyle = ART.groundBottom; c.fillRect(0, gy - TOPM + GH - 1, vw, V.vh - (gy - TOPM + GH) + 2); }
  };
  if (!vis.length) { tiles(); return; }
  let a = camX - 60;
  const ranges = [];
  vis.sort((p, q) => p[0] - q[0]).forEach(g => { ranges.push([a, g[0]]); a = g[1]; });
  ranges.push([a, camX + vw + 60]);
  for (const [r0, r1] of ranges) {
    if (r1 - r0 < 2) continue;
    c.save(); c.beginPath(); rrPath(c, r0 - camX, gy - TOPM + 4, r1 - r0, V.vh - gy + TOPM + 40, 18); c.clip(); tiles(); c.restore();
  }
  // a soft shadow into each gap so it reads as a drop
  for (const g of vis) { const X = g[0] - camX, w = g[1] - g[0]; c.fillStyle = vg(c, gy, V.vh, ['rgba(255,255,255,.0)', 'rgba(255,255,255,.35)']); c.fillRect(X + 4, gy, w - 8, V.vh - gy);
    for (let i = 0; i < 4; i++) { const tw = .5 + .5 * Math.sin(G.t * 3 + i * 1.7 + g[0]); c.globalAlpha = tw; c.drawImage(partSprite('spark', '#ffffff'), X + w * (.2 + i * .2) - 8, gy + 40 + ((i * 53) % 90), 16, 16); } c.globalAlpha = 1; }
}
function drawOb(c, e, sx, sy, wid) {
  const img = obSprite(e.type, wid);
  let X = sx(e.x) - PAD, Y = sy(e.y - e.h) - PAD;
  if (e.type === 'puff') Y = sy((e.by != null ? e.by : -26) - e.h) - PAD;
  const W = e.w + PAD * 2, H = e.h + PAD * 2;
  if (e.fly) { c.save(); c.translate(X + W / 2, Y + H / 2); c.rotate(e.fly.rot); c.globalAlpha = .9; c.drawImage(img, -W / 2, -H / 2, W, H); c.restore(); c.globalAlpha = 1; return; }
  if (e.type === 'snowball') { c.save(); c.translate(X + W / 2, Y + H / 2); c.rotate(e.rot || 0); c.drawImage(img, -W / 2, -H / 2, W, H); c.restore(); return; }
  const sq = e.sq > 0 ? Math.sin(e.sq * Math.PI) * .3 : 0, wob = e.hitT > 0 ? Math.sin(e.hitT * 40) * .08 : 0;
  if (sq || wob) { c.save(); c.translate(X + W / 2, Y + H - PAD); c.rotate(wob); c.scale(1 + sq * .6, 1 - sq); c.drawImage(img, -W / 2, -H + PAD, W, H); c.restore(); }
  else c.drawImage(img, X, Y, W, H);
}
const TRAIL_RGB = RB.map(h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
function drawTrail(c, sx, sy) {
  const tr = G.p.trail; if (tr.length < 3) return;
  const n = tr.length, head = tr[n - 1], tail = tr[0];
  c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = 6.5;
  for (let i = 0; i < 6; i++) {
    const off = (i - 2.5) * 6;
    const g = c.createLinearGradient(sx(tail.x), 0, sx(head.x), 0); const [r, gg, b] = TRAIL_RGB[i];
    g.addColorStop(0, `rgba(${r},${gg},${b},0)`); g.addColorStop(1, `rgba(${r},${gg},${b},.85)`);
    c.strokeStyle = g; c.beginPath();
    for (let j = 0; j < n; j++) { const q = tr[j]; c.lineTo(sx(q.x) + (j - n) * 2.2, sy(q.y) + off); }
    c.stroke();
  }
}
const JLIFT = [0, 10, 30, 38, 30, 14, 0, 0];
function drawPony(c, sx, sy) {
  const p = G.p; if (!PONY) return;
  const X = sx(p.x), Y = sy(p.y);
  // shadow on whatever is underneath
  let fy = null; const ev = elevated();
  if (ev != null) fy = ev; else { if (solidAt(p.x)) fy = 0; for (const pl of G.plats) if (p.x > pl.x && p.x < pl.x + pl.w && pl.y >= p.y - 2 && (fy == null || pl.y < fy)) fy = pl.y; }
  if (fy != null && !p.rescue) { const hgt = Math.max(0, fy - p.y), q = Math.max(.25, 1 - hgt / 400); c.globalAlpha = .9 * q; c.drawImage(sprite('shadow', 100, 24, x => { x.fillStyle = rg(x, 50, 12, 50, ['rgba(90,58,134,.35)', 'rgba(90,58,134,0)']); x.save(); x.scale(1, .24); x.beginPath(); x.arc(50, 50, 50, 0, TAU); x.restore(); x.fill(); }), X - 52 * q, sy(fy) - 12 * q, 104 * q, 24 * q); c.globalAlpha = 1; }
  let pose = 'run', fr = Math.floor(p.anim) % 8, lift = 0;
  const flyPose = (p.flying || p.flyT > 0 || (G.power.on && G.ab.type === 'glide' && !p.ground)) && !p.ground;
  if (G.state === 'ready') { pose = 'stand'; fr = Math.floor(G.t * 8) % 8; }
  else if (G.state === 'finish' && p.vx < 5) { if (p.ground) { pose = 'stand'; fr = Math.floor(G.t * 8) % 8; } else { pose = 'jump'; fr = p.vy < -200 ? 2 : p.vy < 150 ? 3 : 5; lift = JLIFT[fr]; } }
  else if (p.castT > 0 && p.ground) { pose = 'cast'; fr = Math.floor((.45 - p.castT) / .45 * 8) % 8; }
  else if (flyPose || (p.feather > 0 && !p.ground)) { pose = 'fly'; fr = Math.floor(G.t * (p.flying ? 16 : 9)) % 8; lift = 26; }
  else if (!p.ground || p.rescue) { pose = 'jump'; fr = p.vy < -520 ? 2 : p.vy < -140 ? 3 : p.vy < 260 ? 4 : 5; lift = JLIFT[fr]; }
  else if (p.landT > 0) { pose = 'jump'; fr = 6; }
  const img = PONY[pose][fr];
  const ok = img && img.loaded ? img : (PONY.run[0].loaded ? PONY.run[0] : null);
  if (!ok) return;
  let rot = 0;
  if (p.bonk > 0) rot = -Math.sin(p.bonk / .75 * Math.PI) * .35;
  else if (!p.ground && pose === 'jump') rot = clamp(p.vy / 2400, -.18, .22);
  if (p.inv > 0 && p.bonk <= 0 && Math.floor(p.inv * 10) % 2 === 0) c.globalAlpha = .5;
  // feather cloud under hooves
  if (p.feather > 0 && !G.winged && !p.ground) { const a = Math.min(1, p.feather); c.globalAlpha *= a; c.drawImage(sprite('nimbus', 120, 50, x => cloud(x, 4, 4, 112, 42, '#ffffff', '#cfe0ff', '#fff')), X - 60, Y - 18, 120, 50); c.globalAlpha = p.inv > 0 && Math.floor(p.inv * 10) % 2 === 0 ? .5 : 1; }
  c.save(); c.translate(X, Y); c.rotate(rot); c.scale(p.sx, p.sy);
  const off = lift * PS / 256;
  c.drawImage(ok, -PS * .5, -PS * .945 + off, PS, PS);
  c.restore(); c.globalAlpha = 1;
  // bonk stars around the head
  if (p.bonk > 0) { for (let i = 0; i < 3; i++) { const a = G.t * 9 + i / 3 * TAU; c.drawImage(partSprite('star', '#ffd34d'), X + 30 + Math.cos(a) * 26 - 9, Y - 128 + Math.sin(a) * 8 - 9, 18, 18); } }
  // rescue bubble / heart bubble
  if (p.rescue || p.bubble) { const R = 86 + Math.sin(G.t * 5) * 3; c.drawImage(sprite('bubble' + (p.bubble && !p.rescue ? 'h' : ''), 200, 200, x => { x.fillStyle = rg(x, 100, 100, 96, ['rgba(255,255,255,0)', 'rgba(255,255,255,0.05)', p.bubble && !p.rescue ? 'rgba(255,140,190,.45)' : 'rgba(170,220,255,.55)']); x.beginPath(); x.arc(100, 100, 96, 0, TAU); x.fill(); x.lineWidth = 3; x.strokeStyle = 'rgba(255,255,255,.8)'; x.stroke(); ell(x, 66, 56, 22, 12, 'rgba(255,255,255,.75)'); if (p.bubble && !p.rescue) { heartP(x, 150, 150, 14); x.fillStyle = '#ff6f9f'; x.fill(); } }), X - R, Y - 62 - R, R * 2, R * 2); }
}
function drawPowerBack(c, sx, sy) {
  if (!G.power.on) return;
  const p = G.p, t = G.ab.type, X = sx(p.x), Y = sy(p.y), cols = G.pw.colors, a = Math.min(1, G.power.t * 2);
  c.globalAlpha = a;
  if (t === 'bridge') {
    const y = sy(-135); c.lineCap = 'round';
    RB.forEach((col, i) => { c.strokeStyle = col; c.lineWidth = 7; c.beginPath(); c.moveTo(-20, y + i * 6.5); c.lineTo(X + 340, y + i * 6.5); c.stroke(); });
    c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(-20, y - 4, X + 360, 3);
    for (let i = 0; i < 5; i++) { const xx = ((i * 140 - G.camX * 1) % 700 + 700) % 700 - 20; if (xx < X + 330) c.drawImage(partSprite('spark', '#ffffff'), xx, y + 8, 18, 18); }
  } else if (t === 'surf') {
    const g0 = sy(0) + 6, top0 = sy(-112) + 22, xe = X + 200;
    const yAt = x => { const crest = Math.exp(-Math.pow((x - X) / 110, 2)) * 26, wob = Math.sin(x * .05 + G.t * 6) * 5; let y = top0 - crest + wob; if (x > X + 60) { const u = clamp((x - X - 60) / (xe - X - 60), 0, 1), e = u * u * (3 - 2 * u); y = lerp(y, g0, e); } return y; };
    c.beginPath(); c.moveTo(-20, g0);
    for (let x = -20; x <= xe; x += 10) c.lineTo(x, yAt(x));
    c.lineTo(xe, g0); c.closePath(); c.fillStyle = vg(c, top0 - 30, g0, ['rgba(130,215,255,.95)', 'rgba(70,160,235,.85)']); c.fill();
    for (let x = -20; x <= X + 120; x += 24) circle(c, x, yAt(x), 8 + 2 * Math.sin(x + G.t * 4), 'rgba(255,255,255,.88)');
  } else if (t === 'glide') {
    const flap = Math.sin(G.t * 14) * .35 + .65; c.save(); c.translate(X - 10, Y - 92); c.scale(1, flap);
    [[-1, cols[0]], [1, cols[1]]].forEach(([k, col]) => { c.save(); c.rotate(k * .25 - .3); c.drawImage(partSprite('bfly', col), -70, -70, 140, 140); c.restore(); });
    c.restore();
  }
  c.globalAlpha = 1;
}
function drawPowerFront(c, sx, sy) {
  const p = G.p, X = sx(p.x), Y = sy(p.y) - 62;
  if (!G.power.on) return;
  const t = G.ab.type, cols = G.pw.colors, a = Math.min(1, G.power.t * 2);
  c.globalAlpha = a;
  if (t === 'shield') { for (let i = 0; i < 8; i++) { const ang = G.t * 3 + i / 8 * TAU; c.save(); c.translate(X + Math.cos(ang) * 86, Y + Math.sin(ang) * 80); c.rotate(ang); c.drawImage(partSprite('petal', i % 2 ? cols[0] : '#ffffff'), -14, -14, 28, 28); c.restore(); } }
  else if (t === 'magnet') { for (let i = 0; i < 3; i++) { const u = ((G.t * 1.4 + i / 3) % 1); c.beginPath(); c.arc(X, Y, 40 + u * 160, 0, TAU); c.strokeStyle = `rgba(255,211,77,${(1 - u) * .7})`; c.lineWidth = 4; c.stroke(); } }
  else if (t === 'invincible' || t === 'float') { const R = 92 + Math.sin(G.t * 6) * 4; const key = 'aurab' + t; c.drawImage(sprite(key, 200, 200, x => { x.fillStyle = rg(x, 100, 100, 96, [t === 'float' ? 'rgba(200,190,255,0)' : 'rgba(220,200,255,0)', t === 'float' ? 'rgba(220,210,255,.25)' : 'rgba(200,160,255,.2)', t === 'float' ? 'rgba(190,175,255,.6)' : 'rgba(180,120,255,.7)']); x.beginPath(); x.arc(100, 100, 96, 0, TAU); x.fill(); x.lineWidth = 3; x.strokeStyle = 'rgba(255,255,255,.85)'; x.stroke(); ell(x, 64, 58, 24, 12, 'rgba(255,255,255,.8)'); if (t === 'float') { x.fillStyle = '#fff6c2'; x.beginPath(); x.arc(150, 54, 14, 0, TAU); x.fill(); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(157, 49, 12, 0, TAU); x.fill(); } }), X - R, Y - R, R * 2, R * 2);
    if (t === 'invincible') { c.save(); c.translate(X, Y); c.rotate(G.t * 2); for (let i = 0; i < 6; i++) { c.rotate(TAU / 6); c.drawImage(partSprite('shard', i % 2 ? '#c9a6ff' : '#ffffff'), 84, -10, 20, 20); } c.restore(); } }
  else if (t === 'speed') { for (let i = 0; i < 6; i++) { const yy = Y - 50 + i * 22, len = 60 + ((G.t * 900 + i * 97) % 120); c.strokeStyle = i % 2 ? cols[0] : 'rgba(255,255,255,.9)'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(X - 70, yy); c.lineTo(X - 70 - len, yy); c.stroke(); } }
  else if (t === 'slow') { c.beginPath(); c.arc(X, Y, 110, 0, TAU); c.strokeStyle = 'rgba(255,143,224,.35)'; c.lineWidth = 6; c.stroke(); }
  c.globalAlpha = 1;
}

/* ============================================================ loop */
function frame(now) {
  RAF = requestAnimationFrame(frame);
  if (!G || !CV) return;
  let dt = LAST ? (now - LAST) / 1000 : 1 / 60; LAST = now;
  FPS.frames++; FPS.t += dt; if (FPS.t >= .5) { FPS.fps = FPS.frames / FPS.t; FPS.samples.push(FPS.fps); if (FPS.samples.length > 40) FPS.samples.shift(); FPS.frames = 0; FPS.t = 0; }
  dt = Math.min(dt, 1 / 30);
  if (G.paused) { return; }
  if (G.state === 'ready') { G.t += dt; G.camX = G.p.x - V.vw * .27; }
  else if (G.state === 'play' || G.state === 'finish') step(dt);
  else if (G.state === 'done') { G.t += dt; finishStep(dt); }
  if (!ART) return;
  const tf = performance.now();
  draw();
  if (PROF.on) { PROF.t.draw = (PROF.t.draw || 0) + performance.now() - tf; if (PROF.flush) { const t1 = performance.now(); CTX.getImageData(0, 0, 1, 1); PROF.t.flush = (PROF.t.flush || 0) + performance.now() - t1; } PROF.n = (PROF.n || 0) + 1; }
  if ((FPS.frames & 3) === 0) paintProgress();
}
function startLoop() { if (RAF) cancelAnimationFrame(RAF); LAST = 0; RAF = requestAnimationFrame(frame); }
function stopLoop() { if (RAF) cancelAnimationFrame(RAF); RAF = 0; }

/* ============================================================ DOM: styles, map, HUD, overlays */
const CSS = `
#v-run{padding:0!important;overflow:hidden!important}
#v-run .rr-map{position:absolute;inset:0;overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;padding:calc(var(--bar) + 4px) max(14px,env(safe-area-inset-right)) max(40px,env(safe-area-inset-bottom)) max(14px,env(safe-area-inset-left))}
.rr-top{display:flex;align-items:center;justify-content:center;gap:12px 18px;flex-wrap:wrap;max-width:980px;margin:0 auto 14px}
.rr-top h1.title{margin:0;font-size:clamp(40px,8.5vw,78px)}
.rr-me{display:flex;align-items:center;gap:6px;background:#fff;border-radius:44px;padding:4px 18px 4px 4px;box-shadow:var(--shadow);font-size:22px;color:var(--ink)}
.rr-me .hd{width:62px;height:62px;border-radius:50%;background:linear-gradient(160deg,#ffe3f3,#e8dcff);overflow:hidden}
.rr-me .hd svg{width:100%;height:100%}
.rr-worlds{max-width:980px;margin:0 auto;display:flex;flex-direction:column;gap:20px}
.rr-world{position:relative;height:clamp(236px,31vw,270px);border-radius:32px;overflow:hidden;border:5px solid #fff;box-shadow:0 8px 0 #0000001a,0 16px 32px #7a4fa833;background:#fff}
.rr-world canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.rr-world.locked canvas{filter:grayscale(.8) brightness(1.1) contrast(.75)}
.rr-wname{position:absolute;left:12px;top:10px;z-index:3;background:#fffffff2;border-radius:26px;padding:5px 18px 5px 6px;font-size:clamp(19px,3.3vw,27px);display:flex;align-items:center;gap:8px;box-shadow:0 4px 0 #0000001a;color:var(--ink)}
.rr-wname .ic{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;background:var(--wc);color:#fff;font-size:22px}
.rr-wname .ic svg{width:30px;height:30px}
.rr-path{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1}
.rr-node{--ns:clamp(58px,9.5vw,80px);position:absolute;z-index:2;width:var(--ns);height:var(--ns);margin:calc(var(--ns) / -2) 0 0 calc(var(--ns) / -2);border-radius:50%;background:#fff;border:5px solid var(--wc);font-size:calc(var(--ns) * .46);font-weight:900;color:var(--ink);display:grid;place-items:center;box-shadow:0 6px 0 #00000026,0 10px 18px #0000001f;transition:transform .25s var(--bounce)}
.rr-node:active{transform:scale(.86)}
.rr-node.done{background:linear-gradient(180deg,#fff 30%,#fff1b8)}
.rr-node.open{background:linear-gradient(180deg,#fff 30%,#ffd9ee);animation:rrPulse 1.3s ease-in-out infinite}
.rr-node.locked{background:#efe8f7;border-color:#d8cce8;color:#b9a7cf;box-shadow:0 5px 0 #00000014}
.rr-node.locked svg{width:58%;height:58%}
.rr-node .st{position:absolute;left:50%;bottom:calc(var(--ns) * -.34);transform:translateX(-50%);display:flex;gap:0}
.rr-node .st svg{width:calc(var(--ns) * .33);height:calc(var(--ns) * .33);filter:drop-shadow(0 2px 0 #0002)}
.rr-node .who{position:absolute;left:50%;bottom:78%;width:calc(var(--ns) * 1.15);height:calc(var(--ns) * 1.15);transform:translateX(-50%);animation:rrBob 1.1s ease-in-out infinite;pointer-events:none}
.rr-node .who svg{width:100%;height:100%}
.rr-gift{position:absolute;right:12px;top:10px;z-index:3;width:clamp(56px,8vw,70px);height:clamp(56px,8vw,70px);border-radius:50%;background:#fffffff2;display:grid;place-items:center;box-shadow:0 4px 0 #0000001a}
.rr-gift svg{width:78%;height:78%}
.rr-gift.got{background:linear-gradient(180deg,#fff,#d9ffe9)}
.rr-gift .ok{position:absolute;right:-4px;bottom:-4px;width:28px;height:28px;border-radius:50%;background:#3cc88e;display:grid;place-items:center;border:3px solid #fff}
.rr-gift .ok svg{width:18px;height:18px}
.rr-lock{position:absolute;inset:0;z-index:4;display:grid;place-items:center}
.rr-lock span{background:#fffffff0;border-radius:50%;width:84px;height:84px;display:grid;place-items:center;box-shadow:var(--shadow)}
.rr-lock svg{width:54px;height:54px}
@keyframes rrPulse{0%,100%{transform:scale(1);box-shadow:0 6px 0 #00000026,0 0 0 0 #ff7eb688}50%{transform:scale(1.1);box-shadow:0 6px 0 #00000026,0 0 0 14px #ff7eb600}}
@keyframes rrBob{0%,100%{transform:translate(-50%,0)}50%{transform:translate(-50%,-7px)}}
.rr-game{position:absolute;inset:0;display:none;touch-action:none;overflow:hidden;background:#ffe3f3;-webkit-user-select:none;user-select:none}
.rr-game.on{display:block}
.rr-cv{position:absolute;inset:0;width:100%;height:100%;display:block}
.rr-hud{position:absolute;left:0;right:0;top:0;display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:max(10px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) 0 max(12px,env(safe-area-inset-left));pointer-events:none;z-index:3}
.rr-hud > *{pointer-events:auto}
.rr-pause{width:60px;height:60px;flex:none}
.rr-pause svg{width:30px;height:30px}
.rr-hearts{display:flex;gap:2px;background:#ffffffe0;border-radius:32px;padding:6px 10px;box-shadow:var(--shadow);flex:none}
.rr-hearts i{width:40px;height:40px;display:block;transition:transform .3s var(--bounce),opacity .3s,filter .3s}
.rr-hearts i svg{width:100%;height:100%}
.rr-hearts i.lost{opacity:.28;filter:grayscale(1);transform:scale(.78)}
.rr-hearts i.pop{animation:rrLose .55s ease-out}
.rr-hearts i.gain{animation:rrGain .5s var(--bounce)}
@keyframes rrLose{0%{transform:scale(1.5) rotate(20deg)}100%{transform:scale(.78)}}
@keyframes rrGain{0%{transform:scale(.3)}100%{transform:scale(1)}}
.rr-prog{flex:1;min-width:140px;padding:0 30px 0 34px}
.rr-track{position:relative;height:18px;border-radius:12px;background:#ffffffc0;box-shadow:inset 0 2px 5px #0002,0 3px 0 #0000000d}
.rr-track .fill{position:absolute;left:0;top:0;bottom:0;border-radius:12px;background:linear-gradient(90deg,#ff6fae,#ffa94d,#ffd93d,#5fd6a0,#5fb4ff,#a46bff);width:0}
.rr-track .hd{position:absolute;top:50%;left:0;width:54px;height:54px;margin:-30px 0 0 -27px;border-radius:50%;background:#fff;box-shadow:0 3px 0 #0002;overflow:hidden}
.rr-track .hd svg{width:100%;height:100%}
.rr-track .gt{position:absolute;right:-30px;top:50%;width:46px;height:46px;margin-top:-26px}
.rr-track .cp{position:absolute;top:50%;width:12px;height:12px;margin:-6px 0 0 -6px;border-radius:50%;background:#fff;border:3px solid #d8cce8}
.rr-track .cp.on{border-color:#ff7eb6;background:#ffd34d}
.rr-gems{display:flex;align-items:center;gap:6px;height:60px;border-radius:30px;background:#fff;box-shadow:var(--shadow);padding:0 18px 0 10px;font-size:30px;color:var(--ink);flex:none;transition:transform .2s var(--bounce)}
.rr-gems svg{width:40px;height:40px}
.rr-gems.bump{animation:bump .35s var(--bounce)}
@media (max-width:620px){.rr-prog{order:5;flex-basis:100%;padding:6px 34px 0 28px}.rr-hearts i{width:34px;height:34px}.rr-gems{height:54px;font-size:26px}.rr-pause{width:54px;height:54px}}
.rr-btn{position:absolute;z-index:3;bottom:max(18px,env(safe-area-inset-bottom));border-radius:50%;display:grid;place-items:center;touch-action:none;transition:transform .12s}
.rr-jump{right:max(18px,env(safe-area-inset-right));width:clamp(100px,16vmin,140px);height:clamp(100px,16vmin,140px);background:radial-gradient(circle at 38% 30%,#fff 0,#ffd6ea 38%,#ff86bd 100%);border:6px solid #fff;box-shadow:0 8px 0 #d8478c,0 16px 28px #ff6fae66}
.rr-jump svg{width:58%;height:58%}
.rr-jump.dn{transform:translateY(6px) scale(.94);box-shadow:0 2px 0 #d8478c,0 6px 12px #ff6fae66}
.rr-power{left:max(18px,env(safe-area-inset-left));width:clamp(92px,14.5vmin,128px);height:clamp(92px,14.5vmin,128px);padding:8px;background:conic-gradient(var(--pc) calc(var(--p) * 1turn),#ffffffa8 0);box-shadow:0 8px 0 #0000002a,0 14px 24px #7a4fa840}
.rr-power .in{width:100%;height:100%;border-radius:50%;background:radial-gradient(circle at 40% 35%,#fff 30%,var(--pcl,#fff) 100%);display:grid;place-items:center;transition:filter .3s,background .3s}
.rr-power .in svg{width:62%;height:62%;filter:drop-shadow(0 2px 1.5px rgba(90,58,134,.45))}
.rr-power.cool .in{filter:grayscale(.85) opacity(.6)}
.rr-power.ready{animation:rrGlow 1.1s ease-in-out infinite}
.rr-power.on .in{background:radial-gradient(circle,#fff 30%,var(--pc) 140%);animation:rrSpin 1.2s linear infinite}
.rr-power.dn{transform:translateY(6px) scale(.94)}
@keyframes rrGlow{0%,100%{box-shadow:0 8px 0 #0000002a,0 0 0 0 var(--pc)}50%{box-shadow:0 8px 0 #0000002a,0 0 0 16px transparent;transform:scale(1.06)}}
@keyframes rrSpin{to{transform:rotate(360deg)}}
.rr-hint{position:absolute;z-index:4;right:max(30px,env(safe-area-inset-right));bottom:calc(max(18px,env(safe-area-inset-bottom)) + clamp(100px,16vmin,140px) + 10px);display:none;flex-direction:column;align-items:center;pointer-events:none}
.rr-hint.on{display:flex;animation:rrHint .9s ease-in-out infinite}
.rr-hint b{background:#fff;border-radius:24px;padding:6px 18px;font-size:34px;color:#ff5fa0;box-shadow:var(--shadow)}
.rr-hint svg{width:74px;height:74px;margin-top:4px;transform:rotate(180deg)}
@keyframes rrHint{0%,100%{transform:translateY(0)}50%{transform:translateY(12px)}}
.rr-over{position:absolute;inset:0;z-index:6;display:none;align-items:center;justify-content:center;padding:20px;background:radial-gradient(circle at 50% 45%,#ffffff55,#5a3a8655)}
.rr-over.on{display:flex}
.rr-card{background:#fff;border-radius:36px;box-shadow:0 10px 0 #0000001a,0 24px 50px #5a3a8644;padding:22px 26px 26px;text-align:center;max-width:min(560px,94vw);width:100%;animation:rrCard .5s var(--bounce) both;border:5px solid #fff;position:relative}
@keyframes rrCard{from{transform:scale(.6) translateY(40px);opacity:0}to{transform:none;opacity:1}}
.rr-card h2{margin:4px 0 6px;font-size:clamp(34px,7vw,54px);color:var(--ink);text-shadow:0 3px 0 #fff}
.rr-card .lv{font-size:clamp(22px,4vw,30px);color:var(--ink-soft)}
.rr-card .pony{width:min(220px,46vw);height:min(220px,46vw);margin:-6px auto -10px}
.rr-card .pony svg{width:100%;height:100%}
.rr-card .row{display:flex;gap:14px;justify-content:center;flex-wrap:wrap;margin-top:14px}
.rr-card .btn svg{width:42px;height:42px}
.rr-stars{display:flex;justify-content:center;gap:8px;margin:6px 0 2px}
.rr-stars i{width:clamp(70px,15vw,100px);height:clamp(70px,15vw,100px);display:block;transform:scale(0)}
.rr-stars i:nth-child(2){margin-top:-18px}
.rr-stars i svg{width:100%;height:100%;filter:drop-shadow(0 4px 0 #0002)}
.rr-stars i.in{animation:rrStar .7s var(--bounce) both}
@keyframes rrStar{0%{transform:scale(0) rotate(-200deg)}60%{transform:scale(1.35) rotate(12deg)}100%{transform:scale(1) rotate(0)}}
.rr-got{display:inline-flex;align-items:center;gap:8px;font-size:34px;background:#fff6fb;border-radius:30px;padding:4px 20px 4px 10px;margin-top:6px;color:var(--ink)}
.rr-got svg{width:44px;height:44px}
.rr-go{animation:rrPulse 1.2s ease-in-out infinite}
.rr-ready-bg{position:absolute;inset:0;background:radial-gradient(circle at 50% 45%,#ffffffaa,#ffffff00 70%)}
#v-run .rr-game.res .rr-hud,#v-run .rr-game.res .rr-btn{opacity:0;pointer-events:none;transition:opacity .3s}
body.rr-playing #bar{opacity:0;transform:translateY(-110%);pointer-events:none}
body.rr-playing #bar > *{pointer-events:none!important}
#bar{transition:opacity .3s,transform .35s var(--bounce)}
`;
function injectCSS() { if ($('#rr-css')) return; const s = document.createElement('style'); s.id = 'rr-css'; s.textContent = CSS; document.head.appendChild(s); }

const ICO = {
  sparkle: (on) => `<svg viewBox="0 0 40 40"><path d="M20 2Q22 18 38 20Q22 22 20 38Q18 22 2 20Q18 18 20 2Z" fill="${on ? '#ff7eb6' : '#d8cce8'}" stroke="#fff" stroke-width="3" stroke-linejoin="round"/><path d="M20 15Q20.6 19.4 25 20Q20.6 20.6 20 25Q19.4 20.6 15 20Q19.4 19.4 20 15Z" fill="#fff" opacity=".9"/></svg>`,
  star: (on) => `<svg viewBox="0 0 40 40"><path d="M20 3l5 11 12 1.4-9 8.2 2.6 11.8L20 29.6 9.4 35.4 12 23.6 3 15.4 15 14z" fill="${on ? '#ffd34d' : '#ece4f5'}" stroke="${on ? '#fff' : '#d8cce8'}" stroke-width="2.6" stroke-linejoin="round"/>${on ? '<ellipse cx="15" cy="15" rx="3" ry="2" fill="#fff" opacity=".8"/>' : ''}</svg>`,
  pause: () => `<svg viewBox="0 0 40 40"><rect x="9" y="7" width="8" height="26" rx="4" fill="#a46bff"/><rect x="23" y="7" width="8" height="26" rx="4" fill="#a46bff"/></svg>`,
  play: () => `<svg viewBox="0 0 40 40"><path d="M12 7l22 13-22 13z" fill="#fff" stroke="#fff" stroke-width="4" stroke-linejoin="round"/></svg>`,
  again: () => `<svg viewBox="0 0 40 40"><path d="M30 14a12 12 0 1 0 2 10" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M33 5v11H22z" fill="#fff" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg>`,
  map: () => `<svg viewBox="0 0 40 40"><path d="M4 9l10-4 12 4 10-4v26l-10 4-12-4-10 4z" fill="#fff" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/><path d="M14 5v26M26 9v26" stroke="#a46bff" stroke-width="2.5"/><circle cx="20" cy="18" r="3" fill="#ff6fae"/></svg>`,
  next: () => `<svg viewBox="0 0 40 40"><path d="M8 20h20M20 10l10 10-10 10" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  up: () => `<svg viewBox="0 0 40 40"><path d="M20 6L8 20h7v12h10V20h7z" fill="#fff" stroke="#fff" stroke-width="3" stroke-linejoin="round"/></svg>`,
  hand: () => `<svg viewBox="0 0 40 40"><path d="M16 36V18a3 3 0 0 1 6 0v6l8 2c2 .5 3 2 2.6 4L31 36z" fill="#fff" stroke="#ff7eb6" stroke-width="2.5" stroke-linejoin="round"/><path d="M19 12V4" stroke="#ff7eb6" stroke-width="3" stroke-linecap="round"/><path d="M12 8l3 3M26 8l-3 3" stroke="#ffd34d" stroke-width="3" stroke-linecap="round"/></svg>`,
  egg: (col) => `<svg viewBox="0 0 40 40"><path d="M20 3C11 3 6 17 6 24a14 14 0 0 0 28 0C34 17 29 3 20 3z" fill="#fff" stroke="${col}" stroke-width="3"/><path d="M7 22l6-4 5 5 5-5 5 5 5-4" fill="none" stroke="${col}" stroke-width="3" stroke-linejoin="round"/><circle cx="14" cy="30" r="2.5" fill="${col}"/><circle cx="25" cy="31" r="2" fill="${col}"/><path d="M17 11q-4 2-5 7" stroke="#fff" stroke-width="2" opacity=".8" fill="none"/></svg>`,
  rainbow: () => `<svg viewBox="0 0 40 40">${RB.map((c, i) => `<path d="M${4 + i * 2.6} 32a${16 - i * 2.6} ${16 - i * 2.6} 0 0 1 ${32 - i * 5.2} 0" fill="none" stroke="${c}" stroke-width="2.8"/>`).join('')}</svg>`,
};
const WICON = { candy: 'candy', caves: 'crystal', clouds: 'cloud', night: 'moon', rainbow: 'rainbow' };

function viewHTML() {
  return `<div class="rr-map"></div>
  <div class="rr-game">
    <canvas class="rr-cv"></canvas>
    <div class="rr-hud">
      <button class="round rr-pause" data-quiet aria-label="Pause">${ICO.pause()}</button>
      <div class="rr-hearts" data-say="Sparkles!"><i></i><i></i><i></i></div>
      <div class="rr-prog"><div class="rr-track"><b class="fill"></b><i class="cp"></i><i class="cp"></i><span class="gt">${ICO.rainbow()}</span><span class="hd"></span></div></div>
      <div class="rr-gems" data-say="Gems!">${US.gemSVG('#ff6fae')}<span>0</span></div>
    </div>
    <button class="rr-btn rr-power" data-quiet aria-label="Power"><span class="in"></span></button>
    <button class="rr-btn rr-jump" data-quiet aria-label="Jump">${ICO.up()}</button>
    <div class="rr-hint"><b>Tap!</b>${ICO.hand()}</div>
    <div class="rr-over"></div>
  </div>`;
}

/* ---------- map */
function paintMap() {
  const host = $('.rr-map', EL); if (!host) return;
  const pony = US.stable.active();
  const nx = nextOpen();
  const pts = n => { const a = []; for (let i = 0; i < n; i++) { const fx = n === 1 ? .5 : .12 + i / (n - 1) * .76; a.push([fx, i % 2 ? .5 : .76]); } return a; };
  host.innerHTML = `<div class="rr-top"><h1 class="title">Rainbow Run</h1>${pony ? `<button class="rr-me" data-say="${esc(pony.name)}!"><span class="hd">${US.pony.svg(pony, { view: 'head', size: 62, pose: 'stand' })}</span>${esc(pony.name.split(' ')[0])}</button>` : ''}</div>
  <div class="rr-worlds">${WORLDS.map((W, wi) => {
    const open = isOpen(wi, 0), P = pts(W.n), done = worldDone(wi), got = SV().worlds[wi];
    const rc = US.rarity.info[W.reward.pony].color;
    return `<section class="rr-world${open ? '' : ' locked'}" style="--wc:${W.col}" data-w="${wi}">
      <canvas></canvas>
      <div class="rr-wname" data-say="${esc(W.name)}!"><span class="ic">${WICON[W.id] === 'rainbow' ? ICO.rainbow() : WICON[W.id] === 'candy' ? US.emblem('heart', 30) : US.emblem(WICON[W.id], 30)}</span>${esc(W.name)}</div>
      <div class="rr-gift${got ? ' got' : ''}" data-say="${got ? 'You got a pony!' : 'Finish them all to get a ' + esc(US.rarity.info[W.reward.pony].label) + ' pony!'}">${ICO.egg(rc)}${got ? `<span class="ok">${US.icon('check')}</span>` : ''}</div>
      <svg class="rr-path" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="${P.map((q, i) => (i ? 'L' : 'M') + (q[0] * 100).toFixed(1) + ' ' + (q[1] * 100).toFixed(1)).join(' ')}" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" opacity=".9"/><path d="${P.map((q, i) => (i ? 'L' : 'M') + (q[0] * 100).toFixed(1) + ' ' + (q[1] * 100).toFixed(1)).join(' ')}" fill="none" stroke="${W.col}" stroke-width="3" stroke-dasharray="2 10" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>
      ${P.map((q, li) => { const st = starsOf(wi, li), op = isOpen(wi, li), cur = nx[0] === wi && nx[1] === li && op;
        return `<button class="rr-node ${st ? 'done' : op ? 'open' : 'locked'}" style="left:${(q[0] * 100).toFixed(1)}%;top:${(q[1] * 100).toFixed(1)}%" data-w="${wi}" data-l="${li}" data-quiet aria-label="Level ${li + 1}">${op ? (li + 1) : US.icon('lock')}${st ? `<span class="st">${[1, 2, 3].map(n => ICO.star(n <= st)).join('')}</span>` : ''}${cur && pony ? `<span class="who">${US.pony.svg(pony, { view: 'head', size: 90, pose: 'stand' })}</span>` : ''}</button>`; }).join('')}
      ${open ? '' : `<div class="rr-lock"><span>${US.icon('lock')}</span></div>`}
    </section>`; }).join('')}</div>`;
  host.querySelectorAll('.rr-node').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation();
    const wi = +b.dataset.w, li = +b.dataset.l;
    if (!isOpen(wi, li)) { US.sfx('boop'); US.say(li === 0 ? 'Finish ' + WORLDS[wi - 1].name + ' first!' : 'Finish level ' + li + ' first!'); return; }
    US.sfx('pop'); startLevel(wi, li);
  }));
  host.querySelectorAll('.rr-world.locked').forEach(s => s.addEventListener('click', () => { const wi = +s.dataset.w; US.sfx('boop'); US.say('Finish ' + WORLDS[wi - 1].name + ' first!'); }));
  const me = $('.rr-me', host); if (me) me.addEventListener('click', () => US.show('stable'));
  requestAnimationFrame(() => paintPreviews(host));
}
const PREV = {};
function paintPreviews(host) {
  host.querySelectorAll('.rr-world').forEach(sec => {
    const wi = +sec.dataset.w, cv = $('canvas', sec), r = sec.getBoundingClientRect(); if (!r.width) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1), s = r.height / 400, vw = r.width / s, vh = 400, gy = 318;
    const keyP = wi + ':' + Math.round(r.width) + 'x' + Math.round(r.height) + '@' + dpr;
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    let img = PREV[keyP];
    if (!img) {
      const art = buildArt(wi, Math.min(1.4, s * dpr), vw, vh, gy);
      const [c, x] = mk(vw, vh, s * dpr);
      { const off = (300 * art.skyF) % art.TW; x.drawImage(art.skyTile, -off, 0, art.TW, vh); if (art.TW - off < vw) x.drawImage(art.skyTile, -off + art.TW, 0, art.TW, vh); }
      art.layers.forEach(L => { const y = L.top || L.full ? 0 : gy - L.h, off = (300 * L.f + wi * 170) % art.TW; x.drawImage(L.img, -off, y, art.TW, L.img.lh); if (art.TW - off < vw) x.drawImage(L.img, -off + art.TW, y, art.TW, L.img.lh); });
      for (let gx2 = 0; gx2 < vw; gx2 += art.GW) x.drawImage(art.ground, gx2, gy - TOPM, art.GW, art.GH);
      if (gy - TOPM + art.GH < vh) { x.fillStyle = art.groundBottom; x.fillRect(0, gy - TOPM + art.GH - 1, vw, vh); }
      img = PREV[keyP] = c;
    }
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
  });
  const cur = host.querySelector('.rr-node.open') || host.querySelector('.rr-node.done:last-of-type');
  if (cur && !host.dataset.scrolled) { host.dataset.scrolled = 1; const sec = cur.closest('.rr-world'); if (sec && sec.offsetTop > host.clientHeight * .5) host.scrollTop = sec.offsetTop - 120; }
}

/* ---------- HUD */
function paintHearts(lost) {
  const h = $('.rr-hearts', EL); if (!h || !G) return;
  const n = G.p.sparkles;
  h.querySelectorAll('i').forEach((el, i) => {
    const on = i < n, was = !el.classList.contains('lost') && el.innerHTML;
    el.innerHTML = ICO.sparkle(on);
    el.classList.toggle('lost', !on);
    el.classList.remove('pop', 'gain'); void el.offsetWidth;
    if (!on && was && lost) el.classList.add('pop');
    if (on && el.dataset.was === '0') el.classList.add('gain');
    el.dataset.was = on ? '1' : '0';
  });
}
function paintGems() { const g = $('.rr-gems', EL); if (!g || !G) return; $('span', g).textContent = G.value; g.classList.remove('bump'); void g.offsetWidth; g.classList.add('bump'); }
function paintProgress() {
  const tr = $('.rr-track', EL); if (!tr || !G) return;
  const u = clamp(G.p.x / G.L, 0, 1);
  $('.fill', tr).style.width = (u * 100).toFixed(1) + '%'; $('.hd', tr).style.left = (u * 100).toFixed(1) + '%';
  tr.querySelectorAll('.cp').forEach((c, i) => { c.style.left = (G.cps[i] / G.L * 100).toFixed(1) + '%'; c.classList.toggle('on', !!G.cpHit[i]); });
  paintPower(true);
}
function paintPower(light) {
  const b = $('.rr-power', EL); if (!b || !G) return;
  const P = G.power, p = P.on ? Math.max(0, P.t / (G.ab.duration || 1)) : P.cd;
  b.style.setProperty('--p', p.toFixed(3));
  const st = P.on ? 'on' : P.cd >= 1 ? 'ready' : 'cool';
  if (b.dataset.st !== st) { b.dataset.st = st; b.classList.remove('on', 'ready', 'cool'); b.classList.add(st); }
  if (!light) { b.style.setProperty('--pc', G.pw.color); b.style.setProperty('--pcl', hexA(G.pw.color, .5)); $('.in', b).innerHTML = US.emblem(G.pw.id, 64); }
}
function hint(kind) { const h = $('.rr-hint', EL); if (!h) return; h.classList.toggle('on', !!kind); }

/* ---------- overlays */
function over(html, cls) { const o = $('.rr-over', EL); o.innerHTML = html; o.className = 'rr-over on ' + (cls || ''); return o; }
function closeOver() { const o = $('.rr-over', EL); if (o) { o.className = 'rr-over'; o.innerHTML = ''; } }

function showReady() {
  const W = G.W;
  const o = over(`<div class="rr-card"><div class="lv">${esc(W.name)}</div><h2>Level ${G.li + 1}</h2>
    <div class="pony">${US.pony.svg(G.pony, { pose: 'run', animated: true, size: 220 })}</div>
    <div class="rr-stars" style="margin-top:0">${[1, 2, 3].map(n => `<i class="in" style="transform:none;width:44px;height:44px;margin:0">${ICO.star(n <= starsOf(G.wi, G.li))}</i>`).join('')}</div>
    <div class="row"><button class="btn alt" data-act="map" data-say="Map">${ICO.map()}</button><button class="btn big rr-go" data-act="go" data-quiet>${ICO.play()} Go!</button></div></div>`, 'ready');
  o.querySelector('[data-act=go]').addEventListener('click', e => { e.stopPropagation(); startPlay(); });
  o.querySelector('[data-act=map]').addEventListener('click', e => { e.stopPropagation(); toMap(); });
}
function startPlay() {
  if (!G || G.state !== 'ready') return;
  closeOver(); G.state = 'play'; G.t = 0; US.sfx('whee');
  SV().plays++; US.save();
  if (G.wi === 0 && G.li === 0 && !SV().tips.tap) { SV().tips.tap = 1; setTimeout(() => US.say('Tap to jump!'), 300); }
  else if (G.W.fly && G.winged && !SV().tips.hold) { SV().tips.hold = 1; setTimeout(() => US.say('Hold to fly!'), 300); }
}
function pause() {
  if (!G || G.state !== 'play' || G.paused) return;
  G.paused = true; G.ptrs.clear(); G.keys = {};
  const o = over(`<div class="rr-card"><h2>Rest</h2><div class="pony">${US.pony.svg(G.pony, { pose: 'stand', animated: true, size: 220 })}</div>
    <div class="row"><button class="btn mint big" data-act="play" data-say="Play">${ICO.play()}</button><button class="btn sky" data-act="again" data-say="Again">${ICO.again()}</button><button class="btn alt" data-act="map" data-say="Map">${ICO.map()}</button></div></div>`);
  o.querySelector('[data-act=play]').onclick = e => { e.stopPropagation(); closeOver(); G.paused = false; LAST = 0; };
  o.querySelector('[data-act=again]').onclick = e => { e.stopPropagation(); startLevel(G.wi, G.li, true); };
  o.querySelector('[data-act=map]').onclick = e => { e.stopPropagation(); toMap(); };
}
function onFinish() {
  hint(null); G.ptrs.clear();
  US.sfx('fanfare');
  const gx = (G.L - G.camX) * V.s, gyy = (V.gy - 160) * V.s; const r = CV.getBoundingClientRect();
  setTimeout(() => US.celebrate('big', { x: r.left + gx, y: r.top + gyy }), 150);
  burst(G.L, -160, 40, 'conf', RB.concat('#ffffff'), 520, { g: 600 });
}
function showResults() {
  const pct = G.total ? G.got / G.total : 1;
  const stars = pct >= .72 ? 3 : pct >= .42 ? 2 : 1;
  const sv = SV(), k2 = key(G.wi, G.li), first = !sv.stars[k2];
  const prevWorld = worldDone(G.wi);
  sv.stars[k2] = Math.max(sv.stars[k2] || 0, stars);
  sv.best[k2] = Math.max(sv.best[k2] || 0, G.value);
  US.save();
  const award = Math.max(3, Math.ceil(G.value / (first ? 4 : 8)));
  document.body.classList.remove('rr-playing'); $('.rr-game', EL).classList.add('res');
  const hasNext = G.li + 1 < G.W.n || (G.wi + 1 < WORLDS.length);
  const o = over(`<div class="rr-card"><h2>${stars === 3 ? 'Super!' : 'Great job!'}</h2>
    <div class="rr-stars">${[1, 2, 3].map(n => `<i>${ICO.star(n <= stars)}</i>`).join('')}</div>
    <div class="rr-got">${US.gemSVG('#ff6fae')}${G.value}</div>
    <div class="row"><button class="btn alt" data-act="map" data-say="Map">${ICO.map()}</button><button class="btn sky" data-act="again" data-say="Again">${ICO.again()}</button>${hasNext ? `<button class="btn big rr-go" data-act="next" data-say="Next">${ICO.next()}</button>` : ''}</div></div>`, 'res');
  const st = o.querySelectorAll('.rr-stars i');
  st.forEach((el, i) => setTimeout(() => { el.classList.add('in'); if (i < stars) { ding(84 + PENTA[i * 2 + 2], .22); US.burst(el, { r: 70, n: 10 }); } else blip(500, 400, .12, .06); }, 350 + i * 380));
  setTimeout(() => {
    US.award({ gems: award, reason: stars === 3 ? 'Super! Three stars!' : stars === 2 ? 'Great job! Two stars!' : 'Great job!', from: (() => { const g = o.querySelector('.rr-got').getBoundingClientRect(); return { x: g.left + g.width / 2, y: g.top + g.height / 2 }; })() });
    if (first && G.li === 2 && G.W.mid) setTimeout(() => US.award({ item: G.W.mid }), 900);
  }, 1550);
  const wi = G.wi, li = G.li;
  o.querySelector('[data-act=map]').onclick = e => { e.stopPropagation(); toMap(); };
  o.querySelector('[data-act=again]').onclick = e => { e.stopPropagation(); startLevel(wi, li, true); };
  const nb = o.querySelector('[data-act=next]'); if (nb) nb.onclick = e => { e.stopPropagation(); const nxt = li + 1 < WORLDS[wi].n ? [wi, li + 1] : [wi + 1, 0]; if (isOpen(nxt[0], nxt[1])) startLevel(nxt[0], nxt[1]); else toMap(); };
  if (!prevWorld && worldDone(wi) && !sv.worlds[wi]) setTimeout(() => worldReward(wi), 3600);
  G.state = 'done';
}
function worldReward(wi) {
  const W = WORLDS[wi], sv = SV(); if (sv.worlds[wi]) return;
  sv.worlds[wi] = true; US.save();
  const res = US.award({ pony: W.reward.pony });
  const pony = res.pony; if (W.reward.item) setTimeout(() => US.award({ item: W.reward.item }), 2600);
  const info = US.rarity.info[pony ? pony.rarity : W.reward.pony];
  US.sheet(`<div style="text-align:center"><h2 class="head" style="margin:0">${esc(W.name)}</h2><div class="rr-stars" style="margin:0">${[1, 2, 3].map(() => `<i class="in" style="width:46px;height:46px">${ICO.star(true)}</i>`).join('')}</div>
    <div id="rrRewardPony" style="width:min(260px,60vw);height:min(260px,60vw);margin:0 auto"></div>
    <div style="margin:4px 0 10px">${US.rarity.badge(info.id)}</div><div style="font-size:30px">${pony ? esc(pony.name) : ''}</div>
    <div class="row" style="margin-top:14px"><button class="btn big" data-say="Yay!" id="rrRewardOk">${US.icon('check')}</button></div></div>`, (body, close) => {
    if (pony) { const el = US.ponyEl(pony, { pose: 'jump', size: 260 }); body.querySelector('#rrRewardPony').appendChild(el); }
    body.querySelector('#rrRewardOk').onclick = () => close('ok');
  }, { say: 'Wow! You did it! You got ' + (info ? info.say : 'a new pony') + '! ' + (pony ? pony.name + '!' : '') });
}

/* ---------- flow */
function startLevel(wi, li, quiet) {
  closeOver(); US.closeSheet && US.closeSheet();
  $('.rr-map', EL).style.display = 'none';
  const game = $('.rr-game', EL); game.classList.add('on'); game.classList.remove('res');
  document.body.classList.add('rr-playing');
  layout();
  newGame(wi, li);
  const need = !ART || ART.wi !== wi || ART.k !== V.k || ART.vw !== V.vw || ART.vh !== V.vh;
  if (need) { SPR = {}; ART = buildArt(wi, V.k, V.vw, V.vh, V.gy); }
  $('.rr-track .hd', EL).innerHTML = US.pony.svg(G.pony, { view: 'head', size: 54, pose: 'stand' });
  paintHearts(); $('.rr-gems span', EL).textContent = '0'; paintPower(); hint(null);
  // warm the sprite caches so the first frames do not stutter
  ['gem', 'star'].forEach(k => GEMC.forEach(c => pickSprite(k, k === 'gem' ? c : undefined)));
  WORLDS[wi].ob.concat(['bouncy', 'snowball']).forEach(t => obSprite(t, WORLDS[wi].id));
  showReady();
  US.say((li === 0 ? WORLDS[wi].name + '! ' : '') + 'Level ' + (li + 1) + '!');
  startLoop();
}
function toMap() {
  stopLoop(); closeOver(); hint(null);
  document.body.classList.remove('rr-playing');
  const game = $('.rr-game', EL); if (game) game.classList.remove('on');
  G = null;
  const m = $('.rr-map', EL); m.style.display = ''; delete m.dataset.scrolled;
  paintMap();
}

/* ---------- input wiring */
function wire() {
  const game = $('.rr-game', EL);
  const jb = $('.rr-jump', EL), pb = $('.rr-power', EL);
  const down = e => { if (e.target.closest('.rr-over, .rr-pause, .rr-power, .rr-hearts, .rr-gems')) return; e.preventDefault(); if (jb.contains(e.target)) jb.classList.add('dn'); press(e.pointerId); };
  game.addEventListener('pointerdown', down);
  pb.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); pb.classList.add('dn'); usePower(); });
  pb.addEventListener('pointerup', () => pb.classList.remove('dn')); pb.addEventListener('pointerleave', () => pb.classList.remove('dn'));
  $('.rr-pause', EL).addEventListener('click', e => { e.stopPropagation(); pause(); });
  game.addEventListener('contextmenu', e => e.preventDefault());
}
let winWired = false;
let RO = null, RT2 = 0;
function wireWindow() {
  if (winWired) return; winWired = true;
  const up = e => { release(e.pointerId); const jb = EL && $('.rr-jump', EL); if (jb && (!G || !G.ptrs.size)) jb.classList.remove('dn'); };
  window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  window.addEventListener('keydown', e => {
    if (US.current() !== 'run' || !G) return;
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') { e.preventDefault(); if (!G.keys.jump) { G.keys.jump = true; press(null); } }
    else if (e.code === 'KeyP' || e.code === 'ShiftLeft' || e.code === 'KeyE') usePower();
    else if (e.code === 'Escape') pause();
  });
  window.addEventListener('keyup', e => { if (!G) return; if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') G.keys.jump = false; });
  let rt = 0;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(onResize, 180); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
}
function onResize() {
  if (US.current() !== 'run' || !EL) return;
  if (G) { if (layout()) { SPR = {}; ART = buildArt(G.wi, V.k, V.vw, V.vh, V.gy); const old = PONY; const nw = loadPony(G.pony); nw.ready.then(() => { if (PONY === old) PONY = nw; }); } }
  else { const m = $('.rr-map', EL); if (m) paintPreviews(m); }
}

/* ============================================================ register */
injectCSS();
US.addView({
  id: 'run', label: 'Run', icon: 'run',
  say: () => 'Rainbow Run! Pick a level!',
  html: () => viewHTML(),
  onShow(el) {
    EL = el; CV = $('.rr-cv', el); CTX = CV.getContext('2d', { alpha: false });
    // the canvas can change size without a window resize (iPad toolbars, the view's entrance animation): watch it directly
    if (window.ResizeObserver) { if (RO) RO.disconnect(); RO = new ResizeObserver(() => { clearTimeout(RT2); RT2 = setTimeout(onResize, 120); }); RO.observe(CV); }
    wire(); wireWindow();
    G = null; ART = null; SPR = {};
    paintMap();
  },
  onHide() {
    stopLoop(); document.body.classList.remove('rr-playing'); hint(null);
    if (G) G.paused = true;
    G = null;
  },
});

/* for tests and the grown-up corner */
US.runGame = {
  worlds: WORLDS, buildLevel, PROF, get G() { return G; }, get V() { return V; }, fps: FPS,
  start: (w, l) => startLevel(w, l), go: () => startPlay(), press, release, power: usePower, pause, toMap,
  isOpen, starsOf, unlockAll: () => { const sv = SV(); WORLDS.forEach((W, wi) => { for (let l = 0; l < W.n; l++) sv.stars[key(wi, l)] = sv.stars[key(wi, l)] || 1; }); US.save(); },
};
})();

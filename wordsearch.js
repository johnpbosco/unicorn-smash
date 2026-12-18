/* Unicorn Smash -- wordsearch.js
   Word Search: find the hidden words in a grid of letters. Drag a finger
   in a straight line (or tap the first letter, then the last). Each word
   in the list has a picture and is read aloud when tapped; a found word
   gets a rainbow band. Five levels (US.lv, three puzzles open the next):
   5x5 across/down -> 6x6 with diagonals -> 7x7 backwards too ->
   8x8 longer words, picture fading -> 8x8 more and longer words, no
   pictures. Saved under US.state.wsearch. */
(function () {
'use strict';
const US = window.US, $ = US.$, esc = US.esc;
const KEY = 'wsearch', NEED = 3;
const R = [0, 1], D = [1, 0], DR = [1, 1], UR = [-1, 1], L = [0, -1], U = [-1, 0], UL = [-1, -1], DL = [1, -1];
const ALL = [R, D, DR, UR, L, U, UL, DL];
const LEVELS = [
  { n: 5, words: 3, min: 3, max: 4, dirs: [R, D], pic: 1 },
  { n: 6, words: 4, min: 3, max: 4, dirs: [R, D, DR, UR], must: [DR, UR], pic: 1 },
  { n: 7, words: 5, min: 3, max: 5, dirs: ALL, must: [L, U, UL, DL], pic: 1 },
  { n: 8, words: 6, min: 4, max: 6, dirs: ALL, must: [L, U, UL, DL], pic: .4 },
  { n: 8, words: 7, min: 4, max: 7, dirs: ALL, must: [L, U, UL, DL], pic: 0 },
];
const NL = LEVELS.length;
const W = s => s.trim().split(/\s+/);
const THEMES = [
  { id: 'pony', say: 'Pony words!', words: W('pony horn wing star moon heart magic cake pink bow gem crown unicorn rainbow castle fairy') },
  { id: 'sky', say: 'Sky words!', words: W('sun moon star sky rain snow cloud kite storm rainbow night sunny') },
  { id: 'food', say: 'Yummy words!', words: W('cake pie egg milk corn apple candy pizza grape lemon bread juice honey cookie cupcake carrot banana berry jam') },
  { id: 'pets', say: 'Animal words!', words: W('cat dog pig cow hen fox owl bee duck fish frog bear lion goat horse sheep tiger zebra snake whale bunny puppy panda koala mouse turtle monkey kitten') },
  { id: 'color', say: 'Color words!', words: W('red pink blue green purple yellow orange gold tan') },
  { id: 'home', say: 'Words at home!', words: W('bed cup box hat door book ball toy sock bell lamp key clock spoon chair') },
];
const BAND = ['#ff6fae', '#ffb347', '#ffd93d', '#5fd6a0', '#5fb4ff', '#a46bff', '#ff8fc8'];

const CSS = `
#v-wsearch { overflow:hidden; }
.ws { display:flex; flex-direction:column; gap:12px; height:100%; }
.ws-body { flex:1; min-height:0; display:flex; flex-direction:column; align-items:center; gap:14px; }
.ws.land .ws-body { flex-direction:row; justify-content:center; gap:26px; }
.ws-grid { position:relative; width:var(--gs); height:var(--gs); background:#fff; border-radius:26px; box-shadow:var(--shadow); padding:var(--gp); flex:none; touch-action:none; }
.ws-cells { position:relative; display:grid; grid-template-columns:repeat(var(--n), 1fr); width:100%; height:100%; z-index:1; }
.ws-c { display:grid; place-items:center; font-family:'Lilita One',var(--font); font-weight:400; font-size:calc(var(--cs) * .58); color:var(--ink); border-radius:50%; transition:transform .2s var(--bounce); pointer-events:none; }
.ws-c.anchor { background:#ffe27a; transform:scale(1.1); }
.ws-c.pop { animation:wsPop .5s var(--bounce); }
@keyframes wsPop { 40% { transform:scale(1.3); } }
.ws-bands { position:absolute; left:var(--gp); top:var(--gp); width:calc(100% - var(--gp) * 2); height:calc(100% - var(--gp) * 2); z-index:0; pointer-events:none; overflow:visible; }
.ws-bands line { stroke-linecap:round; }
.ws-bands .cur { opacity:.45; }
.ws-bands .bad { animation:wsFade .5s forwards; }
@keyframes wsFade { to { opacity:0; } }
.ws-list { display:flex; flex-wrap:wrap; gap:10px; justify-content:center; align-content:center; max-width:100%; }
.ws.land .ws-list { flex-direction:column; flex-wrap:wrap; max-height:100%; width:var(--lw); }
.ws-w { display:flex; align-items:center; gap:10px; background:#fff; border-radius:24px; box-shadow:0 4px 0 #0000001a; padding:6px 16px 6px 8px; min-height:var(--wh); position:relative; transition:transform .25s var(--bounce); }
.ws-w:active { transform:scale(.92); }
.ws-w .pic { width:var(--wp); height:var(--wp); display:grid; place-items:center; font-size:calc(var(--wp) * .8); flex:none; }
.ws-w .pic .us-pony, .ws-w .pic .wpic-p svg { width:100%; height:100%; }
.ws-w .tx { font-family:'Lilita One',var(--font); font-weight:400; font-size:var(--wf); letter-spacing:2px; }
.ws-w.found { background:var(--bc); color:#fff; box-shadow:0 4px 0 #0002; }
.ws-w.found .tx { text-decoration:line-through; text-decoration-thickness:3px; }
.ws-w.found::after { content:""; position:absolute; right:-8px; top:-8px; width:30px; height:30px; border-radius:50%; background:#3cc88e url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'%3E%3Cpath d='M10 21l7 7 13-15' fill='none' stroke='%23fff' stroke-width='5.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center/80% no-repeat; box-shadow:0 2px 0 #22a06c; }
.ws-next { display:flex; justify-content:center; }
`;
function injectCSS() { if ($('#ws-style')) return; const s = document.createElement('style'); s.id = 'ws-style'; s.textContent = CSS; document.head.appendChild(s); }

let EL = null, G = null;
const st = () => { const g = US.lv.st(KEY); if (!g.recent || typeof g.recent !== 'object') g.recent = {}; g.lvl = Math.min(g.lvl, NL); g.max = Math.min(g.max, NL); return g; };
const LV = () => LEVELS[G.lvl - 1];
const rnd = n => Math.floor(Math.random() * n);
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------- build a puzzle */
function count(grid, n, w) {
  let k = 0;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) for (const [dr, dc] of ALL) {
    let ok = true;
    for (let i = 0; i < w.length && ok; i++) { const rr = r + dr * i, cc = c + dc * i; ok = rr >= 0 && cc >= 0 && rr < n && cc < n && grid[rr][cc] === w[i]; }
    if (ok) k++;
  }
  return k;
}
function place(grid, n, w, dirs) {
  for (let t = 0; t < 300; t++) {
    const [dr, dc] = dirs[rnd(dirs.length)], r = rnd(n), c = rnd(n);
    const er = r + dr * (w.length - 1), ec = c + dc * (w.length - 1);
    if (er < 0 || ec < 0 || er >= n || ec >= n) continue;
    let ok = true;
    for (let i = 0; i < w.length && ok; i++) { const x = grid[r + dr * i][c + dc * i]; ok = !x || x === w[i]; }
    if (!ok) continue;
    for (let i = 0; i < w.length; i++) grid[r + dr * i][c + dc * i] = w[i];
    return { w, r, c, dr, dc };
  }
  return null;
}
function build(lvl) {
  const lv = LEVELS[lvl - 1], g = st(), rec = g.recent[lvl] || [];
  const themes = shuffle(THEMES.filter(t => t.words.filter(w => w.length >= lv.min && w.length <= lv.max && w.length <= lv.n).length >= lv.words && t.id !== rec[0]));
  for (const th of themes) {
    const pool = th.words.filter(w => w.length >= lv.min && w.length <= lv.max && w.length <= lv.n && US.words.hasPic(w));
    for (let attempt = 0; attempt < 40; attempt++) {
      // the higher levels lean on the long words
      const picks = shuffle(pool.slice()).sort((a, b) => lvl >= 4 ? b.length - a.length + (Math.random() - .5) * 3 : 0).slice(0, lv.words);
      if (picks.length < lv.words) break;
      // no word inside another (cat / cattle), so each find is clean
      if (picks.some(a => picks.some(b => a !== b && b.includes(a)))) continue;
      const grid = Array.from({ length: lv.n }, () => Array(lv.n).fill(''));
      const order = picks.slice().sort((a, b) => b.length - a.length);
      const out = []; let ok = true;
      order.forEach((w, i) => {
        if (!ok) return;
        // the first word uses the level's new trick, so every puzzle has one
        const dirs = i === 0 && lv.must ? lv.must : lv.dirs;
        const p = place(grid, lv.n, w, dirs); if (!p) ok = false; else out.push(p);
      });
      if (!ok) continue;
      const letters = (picks.join('') + picks.join('') + 'aeioustnrlmpdh').split('');
      for (let f = 0; f < 60; f++) {
        const gg = grid.map(row => row.map(x => x || letters[rnd(letters.length)]));
        if (picks.every(w => count(gg, lv.n, w) === 1)) {
          g.recent[lvl] = [th.id]; US.save();
          return { theme: th, grid: gg, words: picks.map(w => out.find(p => p.w === w)) };
        }
      }
    }
  }
  return null;
}
function newGame(lvl) {
  const g = st(); lvl = Math.min(lvl || g.lvl, g.max); if (g.lvl !== lvl) { g.lvl = lvl; US.save(); }
  const P = build(lvl);
  if (!P) { console.warn('word search: no puzzle'); return; }
  G = { lvl, n: LEVELS[lvl - 1].n, grid: P.grid, words: P.words, theme: P.theme, found: [], anchor: null, drag: null, done: false };
  paint();
  setTimeout(() => US.say(`${P.theme.say} Find ${G.words.length} words!`), 350);
}

/* ---------- paint */
function paint() {
  const lv = LV();
  EL.innerHTML = `<div class="ws" id="wsRoot">${US.lv.bar(st(), NL, NEED)}
    <div class="ws-body"><div class="ws-grid" id="wsGrid" style="--n:${G.n}"><svg class="ws-bands" id="wsBands" viewBox="0 0 ${G.n} ${G.n}" preserveAspectRatio="none"></svg>
      <div class="ws-cells">${G.grid.map((row, r) => row.map((ch, c) => `<div class="ws-c" data-rc="${r},${c}">${esc(ch.toUpperCase())}</div>`).join('')).join('')}</div></div>
    <div class="ws-list" id="wsList">${G.words.map((p, i) => {
      const pic = lv.pic ? US.words.pic(p.w) : '';
      return `<button class="ws-w" data-i="${i}" aria-label="${esc(p.w)}">${pic ? `<span class="pic" style="opacity:${lv.pic};filter:${lv.pic < 1 ? 'blur(2px)' : 'none'}">${pic}</span>` : ''}<span class="tx">${esc(p.w.toUpperCase())}</span></button>`;
    }).join('')}</div></div></div>`;
  US.lv.wire(EL, st(), NEED, l => newGame(l));
  EL.querySelectorAll('.ws-w').forEach(b => b.onclick = () => { const p = G.words[+b.dataset.i]; US.say(p.w, { rate: .85 }); });
  wireGrid($('#wsGrid', EL));
  drawBands(); fit();
}
function fit() {
  const root = $('#wsRoot', EL); if (!root || !G) return;
  const cs = getComputedStyle(EL);
  const Wd = EL.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const H = EL.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  const land = Wd > H * 1.15 && Wd >= 700;
  root.classList.toggle('land', land); root.style.height = H + 'px';
  const set = (k, v) => root.style.setProperty(k, Math.max(1, Math.floor(v)) + 'px');
  const small = Wd < 500;
  set('--wp', small ? 34 : 50); set('--wf', small ? 22 : 30); set('--wh', small ? 46 : 62);
  const lvH = root.querySelector('.lv').offsetHeight, bodyH = H - lvH - 12;
  let gs;
  if (land) { set('--lw', Math.min(320, Wd * .3)); gs = Math.min(bodyH, Wd - Math.min(320, Wd * .3) - 40, 760); }
  else {
    const list = $('#wsList', EL); list.style.width = Wd + 'px';
    const lh = list.offsetHeight;
    gs = Math.min(Wd, bodyH - lh - 14, 800);
  }
  const gp = Math.max(8, gs * .025);
  set('--gs', gs); set('--gp', gp); set('--cs', (gs - gp * 2) / G.n);
}
function drawBands() {
  const svg = $('#wsBands', EL); if (!svg) return;
  const line = (a, b, col, cls) => `<line x1="${a[1] + .5}" y1="${a[0] + .5}" x2="${b[1] + .5}" y2="${b[0] + .5}" stroke="${col}" stroke-width=".78" class="${cls || ''}" opacity="${cls ? '' : .62}"/>`;
  let h = G.found.map((i, k) => { const p = G.words[i], e = [p.r + p.dr * (p.w.length - 1), p.c + p.dc * (p.w.length - 1)]; return line([p.r, p.c], e, BAND[k % BAND.length]); }).join('');
  if (G.drag && G.drag.end) h += line(G.drag.start, G.drag.end, '#c9a6ff', 'cur');
  svg.innerHTML = h;
}

/* ---------- touch: drag a line, or tap the first then the last letter */
function cellAt(grid, x, y) {
  const b = $('#wsBands', EL).getBoundingClientRect();
  const c = Math.floor((x - b.left) / b.width * G.n), r = Math.floor((y - b.top) / b.height * G.n);
  return [Math.max(0, Math.min(G.n - 1, r)), Math.max(0, Math.min(G.n - 1, c))];
}
/* snap any end point onto the nearest of the eight straight lines */
function snap(s, e) {
  const dr = e[0] - s[0], dc = e[1] - s[1];
  if (!dr && !dc) return s.slice();
  const a = Math.round(Math.atan2(dr, dc) / (Math.PI / 4)) * (Math.PI / 4);
  const ur = Math.round(Math.sin(a)), uc = Math.round(Math.cos(a));
  let len = Math.max(Math.abs(dr), Math.abs(dc));
  while (len > 0) { const r = s[0] + ur * len, c = s[1] + uc * len; if (r >= 0 && c >= 0 && r < G.n && c < G.n) return [r, c]; len--; }
  return s.slice();
}
function wireGrid(grid) {
  grid.addEventListener('pointerdown', e => {
    if (!G || G.done) return;
    e.preventDefault(); try { grid.setPointerCapture(e.pointerId); } catch (x) {}
    const at = cellAt(grid, e.clientX, e.clientY);
    G.drag = { start: at, end: at, id: e.pointerId, moved: false };
    US.sfx('tap'); drawBands();
  });
  grid.addEventListener('pointermove', e => {
    if (!G || !G.drag || G.drag.id !== e.pointerId) return;
    const end = snap(G.drag.start, cellAt(grid, e.clientX, e.clientY));
    if (end[0] !== G.drag.end[0] || end[1] !== G.drag.end[1]) { G.drag.end = end; G.drag.moved = true; drawBands(); }
  });
  const up = e => {
    if (!G || !G.drag || G.drag.id !== e.pointerId) return;
    const d = G.drag; G.drag = null;
    if (d.end[0] === d.start[0] && d.end[1] === d.start[1]) {
      // a tap: first tap marks the start, the next tap the end
      if (G.anchor && (G.anchor[0] !== d.start[0] || G.anchor[1] !== d.start[1])) { const a = G.anchor; setAnchor(null); tryLine(a, snap(a, d.start)); }
      else setAnchor(G.anchor ? null : d.start);
      drawBands(); return;
    }
    setAnchor(null); tryLine(d.start, d.end);
  };
  grid.addEventListener('pointerup', up);
  grid.addEventListener('pointercancel', e => { if (G && G.drag) { G.drag = null; drawBands(); } });
}
function setAnchor(a) {
  G.anchor = a;
  EL.querySelectorAll('.ws-c.anchor').forEach(c => c.classList.remove('anchor'));
  if (a) { const c = EL.querySelector(`.ws-c[data-rc="${a[0]},${a[1]}"]`); if (c) c.classList.add('anchor'); }
}
function cellsOf(s, e) {
  const n = Math.max(Math.abs(e[0] - s[0]), Math.abs(e[1] - s[1])), ur = Math.sign(e[0] - s[0]), uc = Math.sign(e[1] - s[1]);
  const out = []; for (let i = 0; i <= n; i++) out.push([s[0] + ur * i, s[1] + uc * i]); return out;
}
function tryLine(s, e) {
  const cells = cellsOf(s, e), str = cells.map(([r, c]) => G.grid[r][c]).join(''), rev = str.split('').reverse().join('');
  const i = G.words.findIndex((p, k) => !G.found.includes(k) && (p.w === str || p.w === rev));
  if (i < 0) {
    const svg = $('#wsBands', EL);
    if (svg && cells.length > 1) { svg.insertAdjacentHTML('beforeend', `<line x1="${s[1] + .5}" y1="${s[0] + .5}" x2="${e[1] + .5}" y2="${e[0] + .5}" stroke="#c9b6ff" stroke-width=".7" stroke-linecap="round" class="bad" opacity=".5"/>`); setTimeout(drawBands, 520); }
    else drawBands();
    if (cells.length > 1) US.sfx('boop');
    return false;
  }
  found(i, cells);
  return true;
}
function found(i, cells) {
  const k = G.found.length; G.found.push(i);
  const col = BAND[k % BAND.length], p = G.words[i];
  drawBands();
  cells.forEach(([r, c], j) => { const el = EL.querySelector(`.ws-c[data-rc="${r},${c}"]`); if (el) setTimeout(() => { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }, j * 70); });
  const chip = EL.querySelector(`.ws-w[data-i="${i}"]`);
  if (chip) { chip.classList.add('found'); chip.style.setProperty('--bc', col); }
  US.sfx('sparkle');
  const mid = cells[cells.length >> 1], ce = EL.querySelector(`.ws-c[data-rc="${mid[0]},${mid[1]}"]`);
  if (ce) US.burst(ce, { r: 80 });
  if (G.found.length === G.words.length) return allFound(p.w);
  US.say(`${p.w}! ${['Yay!', 'You found it!', 'Great job!', 'Super!'][k % 4]}`);
}
function allFound(last) {
  G.done = true;
  US.say(`${last}! You found every word!`);
  US.celebrate('big');
  const g = st(), up = US.lv.win(g, NL, NEED);
  setTimeout(() => {
    US.award({ gems: 2 + G.lvl, stars: 1, reason: 'Word Search hero!' });
    const bar = EL.querySelector('.lv'); if (bar) { bar.outerHTML = US.lv.bar(g, NL, NEED); US.lv.wire(EL, g, NEED, l => newGame(l)); }
    const list = $('#wsList', EL);
    if (list) { list.insertAdjacentHTML('beforeend', `<div class="ws-next" style="width:100%"><button class="btn big mint" id="wsNext" data-say="Next puzzle!">${US.icon('star')} Next</button></div>`); $('#wsNext', EL).onclick = () => newGame(); fit(); }
    if (up) setTimeout(() => US.lv.levelUp(up, 'Word Search', to => { g.lvl = to; US.save(); newGame(to); }), 2600);
  }, 1700);
}
window.addEventListener('resize', () => { if (US.current() === KEY && G) fit(); });

US.addView({
  id: KEY, label: 'Word Search',
  html: () => '',
  say: '',
  onShow: el => { injectCSS(); US.lv.css(); EL = el; newGame(st().lvl); },
});
/* for tests: find a word by its placement */
US.wsearch = { get G() { return G; }, LEVELS, newGame, build, tryLine, count,
  solve: i => { const p = G.words[i]; return tryLine([p.r, p.c], [p.r + p.dr * (p.w.length - 1), p.c + p.dc * (p.w.length - 1)]); } };
})();

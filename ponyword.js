/* Unicorn Smash -- ponyword.js
   Pony Word: guess the secret word (Wordle for a five-year-old).
   A picture clue and a speaker that reads the word; tiles turn green
   (right spot), yellow (in the word) or gray (not in it). Six levels:
   3-letter CVC -> 3-letter sight words -> 4 letters -> 4 with blends ->
   5 letters -> 5 letters with no picture. Guesses drop from 6 to 5 at
   level 4 and the picture fades away at the top. Three wins open the
   next level (US.lv). Saved under US.state.ponyword. */
(function () {
'use strict';
const US = window.US, $ = US.$, esc = US.esc;
const KEY = 'ponyword', NEED = 3;
const W = s => s.trim().split(/\s+/);
const LEVELS = [
  { len: 3, tries: 6, pic: 1, words: W('cat dog sun pig hat bed cup bus fox hen bug box net pen web van bat cap nut rat mug leg bag jet pan hug map log') },
  { len: 3, tries: 6, pic: 1, words: W('red big run hop sit two six ten yes hot wet fun sky egg bee cow owl toy pie see ice car ear boy one zoo key tea bow gem') },
  { len: 4, tries: 6, pic: 1, words: W('cake fish moon bear ball book duck kite ring rain tree milk sock pink blue five nine bell boat corn lion door hand leaf rose nose baby bird home bike king horn wing pony goat lamp') },
  { len: 4, tries: 5, pic: .5, words: W('frog star swim crab drum flag snow clap sled ship shoe swan tent nest gift plug fork grin drop stop') },
  { len: 5, tries: 5, pic: .22, words: W('horse heart happy candy cloud apple train green smile sheep tiger zebra pizza house plant music crown snake juice grape shell clock spoon sleep beach whale snail bunny puppy lemon bread') },
  { len: 5, tries: 5, pic: 0, words: W('magic fairy party light storm ocean night panda koala mouse chick robot piano truck berry sweet sunny teeth shark honey dance skate') },
];
const N = LEVELS.length;
LEVELS.forEach(l => US.words.add(l.words));
const ROWS = ['ABCDEFG', 'HIJKLMN', 'OPQRSTU', 'VWXYZ'];
const CUE = {
  g: 'Green means yes! Right letter, right spot!',
  y: 'Yellow means the letter is in the word, in a different spot!',
  x: 'Gray means that letter is not in the word.',
};

const CSS = `
#v-ponyword { overflow:hidden; }
.pw { display:flex; flex-direction:column; gap:12px; height:100%; }
.pw-body { flex:1; display:flex; flex-direction:column; gap:12px; min-height:0; }
.pw.land .pw-body { flex-direction:row; align-items:center; justify-content:center; gap:22px; }
.pw-main { display:flex; align-items:center; justify-content:center; gap:16px; flex:1; min-height:0; }
.pw.land .pw-main { flex:0 0 auto; }
.pw-clue { width:var(--cw); display:flex; flex-direction:column; align-items:center; gap:10px; flex:none; }
.pw-pic { width:var(--cw); height:var(--cw); border-radius:28px; background:#fff; box-shadow:var(--shadow); display:grid; place-items:center; font-size:calc(var(--cw) * .66); position:relative; overflow:hidden; transition:opacity .4s, filter .4s; }
.pw-pic > * { pointer-events:none; }
.pw-pic .us-pony, .pw-pic .wpic-p svg { width:94%; height:94%; }
.pw-pic .hop { width:100%; height:100%; pointer-events:auto; }
.pw-pic .q { font-family:'Lilita One',var(--font); font-size:calc(var(--cw) * .5); color:#c9b6ff; }
.pw-ear { width:var(--eb); height:var(--eb); }
.pw-ear svg { width:60%; height:60%; }
.pw-board { display:grid; gap:var(--g); }
.pw-row { display:grid; grid-template-columns:repeat(var(--len), var(--t)); gap:var(--g); }
.pw-row.shake { animation:pwShake .45s; }
@keyframes pwShake { 20%,60% { transform:translateX(-10px); } 40%,80% { transform:translateX(10px); } }
.pw-t { width:var(--t); height:var(--t); border-radius:calc(var(--t) * .22); background:#ffffffcc; border:4px solid #e7dcf5; display:grid; place-items:center;
  font-family:'Lilita One',var(--font); font-weight:400; font-size:calc(var(--t) * .6); color:var(--ink); text-transform:uppercase; transition:transform .2s; }
.pw-t.fill { border-color:#ff9fcc; background:#fff; animation:pwPop .18s; }
.pw-row.cur .pw-t:not(.fill) { border-color:#d4c2ef; border-style:dashed; }
@keyframes pwPop { 50% { transform:scale(1.12); } }
.pw-t.g, .pw-t.y, .pw-t.x { color:#fff; border-color:transparent; text-shadow:0 2px 0 #0002; }
.pw-t.g { background:#3cc88e; } .pw-t.y { background:#ffbf2e; } .pw-t.x { background:#b4aac4; }
.pw-t.flip { animation:pwFlip .5s ease both; }
@keyframes pwFlip { 0% { transform:rotateX(0); } 50% { transform:rotateX(90deg); } 100% { transform:rotateX(0); } }
.pw-t.win { animation:pwWin .7s var(--bounce) both; }
@keyframes pwWin { 40% { transform:translateY(-30%) scale(1.1); } }
.pw-keys { display:flex; flex-direction:column; align-items:center; gap:var(--kg); flex:none; }
.pw-kr { display:flex; gap:var(--kg); justify-content:center; }
.pw-k { width:var(--kw); height:var(--kh); border-radius:calc(var(--kh) * .28); background:#fff; box-shadow:0 5px 0 #d9cdea; font-family:'Lilita One',var(--font); font-weight:400;
  font-size:calc(var(--kh) * .55); color:var(--ink); transition:transform .2s var(--bounce); }
.pw-k:active { transform:scale(.88); box-shadow:0 2px 0 #d9cdea; }
.pw-k.g { background:#3cc88e; color:#fff; box-shadow:0 5px 0 #22a06c; } .pw-k.y { background:#ffbf2e; color:#fff; box-shadow:0 5px 0 #db8b10; } .pw-k.x { background:#d6d0de; color:#fff; box-shadow:0 5px 0 #b4aac4; }
.pw-k.act { width:calc(var(--kw) * 3.4 + var(--kg) * 2.4); display:inline-flex; align-items:center; justify-content:center; gap:8px; font-size:calc(var(--kh) * .45); }
.pw-k.del { background:linear-gradient(180deg,#b9a0ff,#8f6bff); color:#fff; box-shadow:0 5px 0 #6646d6; }
.pw-k.go { background:linear-gradient(180deg,#8ff0c4,#3cc88e); color:#fff; box-shadow:0 5px 0 #22a06c; }
.pw-k svg { width:calc(var(--kh) * .5); height:calc(var(--kh) * .5); }
.pw-next { display:flex; flex-direction:column; align-items:center; justify-content:center; gap:14px; flex:none; }
.pw-ans { display:flex; gap:8px; }
`;
function injectCSS() { if ($('#pw-style')) return; const s = document.createElement('style'); s.id = 'pw-style'; s.textContent = CSS; document.head.appendChild(s); }

const DEL = `<svg viewBox="0 0 40 40"><path d="M14 8h20a3 3 0 0 1 3 3v18a3 3 0 0 1-3 3H14L3 20z" fill="#fff"/><path d="M19 15l10 10M29 15L19 25" stroke="#8f6bff" stroke-width="4" stroke-linecap="round"/></svg>`;
const GO = US.icon('check');

let EL = null, G = null, keyOn = false;
const st = () => { const g = US.lv.st(KEY); if (!g.recent || typeof g.recent !== 'object') g.recent = {}; if (!g.told || typeof g.told !== 'object') g.told = {}; g.lvl = Math.min(g.lvl, N); g.max = Math.min(g.max, N); return g; };
const L = () => LEVELS[G.lvl - 1];

function pick(lvl) {
  const g = st(), words = LEVELS[lvl - 1].words, rec = g.recent[lvl] || [];
  const pool = words.filter(w => !rec.includes(w));
  const w = (pool.length ? pool : words)[Math.floor(Math.random() * (pool.length || words.length))];
  g.recent[lvl] = rec.concat(w).slice(-Math.min(12, words.length - 3)); US.save();
  return w;
}
function newGame(lvl) {
  const g = st(); lvl = Math.min(lvl || g.lvl, g.max); if (g.lvl !== lvl) { g.lvl = lvl; US.save(); }
  G = { lvl, ans: pick(lvl), rows: [], marks: [], cur: '', done: false, won: false, keys: {}, busy: false };
  paint();
  setTimeout(() => US.say(G.lvl >= 6 ? `Find the secret word! It has ${L().len} letters.` : 'What is the secret word? Tap the speaker to hear it!'), 350);
}

/* ---------- paint */
function paint() {
  const lv = L();
  EL.innerHTML = `<div class="pw" id="pwRoot">${US.lv.bar(st(), N, NEED)}
    <div class="pw-body"><div class="pw-main">
      <div class="pw-clue"><button class="pw-pic tap" id="pwPic" aria-label="Picture clue">${picHTML()}</button>
        <button class="round pw-ear" id="pwEar" aria-label="Hear the word">${US.icon('voice')}</button></div>
      <div class="pw-board" id="pwBoard" style="--len:${lv.len}"></div></div>
      <div class="pw-keys" id="pwKeys"></div></div></div>`;
  US.lv.wire(EL, st(), NEED, l => newGame(l));
  $('#pwEar', EL).onclick = hear;
  $('#pwPic', EL).onclick = () => { if (G.won) { const h = $('#pwPic .hop', EL); if (h) US.hop(h); } else hear(); };
  board(); keys(); fit();
}
function picHTML() {
  const lv = L(), p = US.words.pic(G.ans);
  if (!lv.pic || !p) return '<span class="q">?</span>';
  return `<span style="display:grid;place-items:center;width:100%;height:100%;opacity:${lv.pic};filter:${lv.pic < 1 ? `blur(${Math.round((1 - lv.pic) * 6)}px)` : 'none'}">${p}</span>`;
}
function hear() { US.say(G.ans, { rate: .8 }); }
function board() {
  const lv = L(), b = $('#pwBoard', EL); if (!b) return;
  let h = '';
  for (let r = 0; r < lv.tries; r++) {
    const word = r < G.rows.length ? G.rows[r] : r === G.rows.length && !G.done ? G.cur : '';
    const m = G.marks[r];
    h += `<div class="pw-row${r === G.rows.length && !G.done ? ' cur' : ''}" data-r="${r}">`;
    for (let i = 0; i < lv.len; i++) { const c = word[i] || ''; h += `<div class="pw-t${c ? ' fill' : ''}${m ? ' ' + m[i] : ''}">${esc(c)}</div>`; }
    h += '</div>';
  }
  b.innerHTML = h;
}
function keys() {
  const k = $('#pwKeys', EL); if (!k) return;
  if (G.done) {
    const ans = G.ans.split('').map(c => `<div class="pw-t g" style="--t:calc(var(--kh) * 1.1)">${esc(c)}</div>`).join('');
    k.innerHTML = `<div class="pw-next">${G.won ? '' : `<div class="pw-ans" id="pwAns">${ans}</div>`}
      <button class="btn big mint" id="pwNext" data-say="Next word!">${US.icon('star')} Next</button></div>`;
    $('#pwNext', k).onclick = () => newGame();
    if (!G.won) { const a = $('#pwAns', k); a.onclick = hear; }
    return;
  }
  k.innerHTML = ROWS.map(r => `<div class="pw-kr">${r.split('').map(c => `<button class="pw-k${G.keys[c] ? ' ' + G.keys[c] : ''}" data-k="${c}" data-quiet>${c}</button>`).join('')}</div>`).join('')
    + `<div class="pw-kr"><button class="pw-k act del" data-k="DEL" aria-label="Delete">${DEL}</button><button class="pw-k act go" data-k="GO" aria-label="Go">${GO}</button></div>`;
  k.querySelectorAll('[data-k]').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); press(b.dataset.k); }));
}
/* size everything from the space we really have */
function fit() {
  const root = $('#pwRoot', EL); if (!root || !G) return;
  const cs = getComputedStyle(EL);
  const W = EL.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const H = EL.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  const lv = L(), land = W > H * 1.15 && W >= 700;
  root.classList.toggle('land', land);
  root.style.height = H + 'px';
  const lvH = root.querySelector('.lv').offsetHeight;
  const bodyH = H - lvH - 12;
  const set = (k, v) => root.style.setProperty(k, Math.max(1, Math.floor(v)) + 'px');
  const g = W < 500 ? 5 : 8, kg = W < 500 ? 5 : 8;
  let cw, t, kw, kh;
  if (land) {
    const keysW = W * .44;
    kw = Math.min(88, keysW / 7 - kg); kh = Math.min(kw * 1.1, bodyH / 5 - kg, 92);
    const leftW = W - keysW - 22;
    cw = Math.min(190, leftW * .3);
    t = Math.min((leftW - cw - 16) / lv.len - g, bodyH / lv.tries - g, 96);
  } else {
    kw = Math.min(104, (W - 4) / 7 - kg); kh = Math.min(84, Math.max(44, H * (W < 500 ? .06 : .072)));
    const keysH = 5 * (kh + kg) + 6;
    const mainH = bodyH - keysH - 12;
    cw = Math.min(200, W * .26);
    t = Math.min((W - cw - 16) / lv.len - g, mainH / lv.tries - g, 92);
  }
  set('--cw', cw); set('--t', t); set('--g', g); set('--kw', kw); set('--kh', kh); set('--kg', kg); set('--eb', Math.min(72, Math.max(54, cw * .4)));
}

/* ---------- play */
function press(k) {
  if (!G || G.done || G.busy) return;
  const lv = L();
  if (k === 'DEL') { if (G.cur) { G.cur = G.cur.slice(0, -1); US.sfx('boop'); board(); } return; }
  if (k === 'GO') return guess();
  if (G.cur.length >= lv.len) { US.sfx('boop'); return; }
  G.cur += k.toLowerCase(); US.sfx('tap');
  US.say(k.toLowerCase(), { rate: 1 });
  board();
}
function shake(line) {
  const r = $(`.pw-row[data-r="${G.rows.length}"]`, EL);
  if (r) { r.classList.remove('shake'); void r.offsetWidth; r.classList.add('shake'); }
  US.sfx('boop'); US.say(line);
}
function score(guess, ans) {
  const m = Array(ans.length).fill('x'), left = {};
  for (let i = 0; i < ans.length; i++) { if (guess[i] === ans[i]) m[i] = 'g'; else left[ans[i]] = (left[ans[i]] || 0) + 1; }
  for (let i = 0; i < ans.length; i++) if (m[i] !== 'g' && left[guess[i]]) { m[i] = 'y'; left[guess[i]]--; }
  return m;
}
function guess() {
  const lv = L(), w = G.cur;
  if (w.length < lv.len) return shake(`Use ${lv.len} letters!`);
  if (w !== G.ans && !US.words.has(w)) return shake('Try a real word!');
  const m = score(w, G.ans), r = G.rows.length;
  G.rows.push(w); G.marks.push(m); G.cur = ''; G.busy = true;
  const rank = { x: 1, y: 2, g: 3 };
  w.split('').forEach((c, i) => { const K = c.toUpperCase(); if (!G.keys[K] || rank[m[i]] > rank[G.keys[K]]) G.keys[K] = m[i]; });
  const won = w === G.ans, out = !won && G.rows.length >= lv.tries;
  if (won || out) { G.done = true; G.won = won; }
  // reveal: blank tiles flip one by one into their colours
  board();
  const tiles = [...EL.querySelectorAll(`.pw-row[data-r="${r}"] .pw-t`)];
  tiles.forEach(t => t.classList.remove('g', 'y', 'x'));
  tiles.forEach((t, i) => setTimeout(() => { t.classList.add('flip'); setTimeout(() => { t.classList.add(m[i]); }, 250); US.sfx(m[i] === 'g' ? 'pop' : 'tap'); }, i * 260));
  const after = lv.len * 260 + 350;
  setTimeout(() => {
    G.busy = false;
    keys();
    if (won) return win(r);
    if (out) return lose();
    // the first time she sees a colour, say what it means
    const g = st(); const fresh = ['g', 'y', 'x'].find(c => m.includes(c) && !g.told[c]);
    if (fresh) { g.told[fresh] = 1; US.save(); US.say(CUE[fresh]); }
    else if (m.every(c => c === 'x')) US.say('No letters match. Try other letters!');
    else US.say(w);
  }, after);
}
function win(r) {
  const tiles = [...EL.querySelectorAll(`.pw-row[data-r="${r}"] .pw-t`)];
  tiles.forEach((t, i) => { t.classList.remove('flip'); setTimeout(() => t.classList.add('win'), i * 90); });
  US.say(`${G.ans}! You got it!`);
  const p = US.stable.active(), pic = $('#pwPic', EL);
  if (p && pic) {
    pic.style.opacity = 1; pic.style.filter = 'none';
    pic.innerHTML = ''; const el = US.ponyEl(p, { pose: 'stand', onTap: pp => US.say(`${pp.name} says: ${G.ans}!`) }); pic.appendChild(el);
    [200, 1100, 2000].forEach(d => setTimeout(() => US.hop(el), d));
  }
  const pr = pic ? pic.getBoundingClientRect() : null;
  US.celebrate('big', pr ? { x: pr.left + pr.width / 2, y: pr.top + pr.height / 2 } : {});
  const g = st(), up = US.lv.win(g, N, NEED);
  const gems = 1 + G.lvl + (L().tries - G.rows.length >= 2 ? 1 : 0);
  setTimeout(() => {
    US.award({ gems, stars: 1, reason: 'Great reading!', from: pr ? { x: pr.left + pr.width / 2, y: pr.top } : null });
    // refresh the dots
    const bar = EL.querySelector('.lv'); if (bar) { bar.outerHTML = US.lv.bar(g, N, NEED); US.lv.wire(EL, g, NEED, l => newGame(l)); }
    if (up) setTimeout(() => US.lv.levelUp(up, 'Pony Word', to => { g.lvl = to; US.save(); newGame(to); }), 2600);
  }, 1700);
}
function lose() {
  US.sfx('boop');
  US.say(`Good try! The word was ${G.ans}. ${G.ans.split('').join(', ')}. ${G.ans}!`);
  const pic = $('#pwPic', EL); if (pic) { pic.style.opacity = 1; pic.style.filter = 'none'; const p = US.words.pic(G.ans); if (p) pic.innerHTML = p; }
}

/* a real keyboard works too (handy for grown-ups and tests) */
document.addEventListener('keydown', e => {
  if (US.current() !== KEY || !G || $('#sheet.on')) return;
  if (/^[a-z]$/i.test(e.key)) press(e.key.toUpperCase());
  else if (e.key === 'Backspace') press('DEL');
  else if (e.key === 'Enter') { if (G.done) newGame(); else press('GO'); }
});
window.addEventListener('resize', () => { if (US.current() === KEY) fit(); });

US.addView({
  id: KEY, label: 'Pony Word',
  html: () => '',
  say: '',
  onShow: el => { injectCSS(); US.lv.css(); EL = el; const g = st(); newGame(g.lvl); },
  onHide: () => {},
});
US.ponyword = { get G() { return G; }, LEVELS, press, newGame, score };
})();

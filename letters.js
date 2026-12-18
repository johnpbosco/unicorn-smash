/* Unicorn Smash -- letters.js
   Letter Sounds: a sound is spoken and she taps the matching letter treat
   to feed her pony. Seven levels (US.lv; a round is 8 treats, a round with
   6 or more right counts, three of those open the next level):
   1 easy sounds m s t a p n, 2 choices -> 2 more letters, 3-4 choices ->
   3 short vowels -> 4 first sound of a picture -> 5 last sound ->
   6 sh / ch / th -> 7 blend c-a-t and tap the picture.
   Speech engines mangle a bare "b", so every sound is said as a short
   spelling ("buh", "mmm") together with a word that starts with it.
   Saved under US.state.letters. */
(function () {
'use strict';
const US = window.US, $ = US.$, esc = US.esc;
const KEY = 'letters', NEED = 3, ROUND = 8, PASS = 6;
const W = s => s.trim().split(/\s+/);
/* how each sound is spoken, and a word that starts with it */
const SND = {
  m: ['mmm', 'moon'], s: ['sss', 'sun'], t: ['tuh', 'tree'], a: ['ah', 'apple'], p: ['puh', 'pig'], n: ['nnn', 'nest'],
  c: ['kuh', 'cat'], b: ['buh', 'ball'], d: ['duh', 'dog'], f: ['fff', 'fish'], g: ['guh', 'goat'], h: ['huh', 'hat'],
  l: ['luh', 'lion'], r: ['ruh', 'rain'], j: ['juh', 'juice'], v: ['vvv', 'van'], w: ['wuh', 'web'], z: ['zzz', 'zebra'],
  e: ['eh', 'egg'], i: ['ih', 'insect'], o: ['aw', 'octopus'], u: ['uh', 'umbrella'],
  sh: ['shh', 'ship'], ch: ['chuh', 'chick'], th: ['thh', 'thumb'], k: ['kuh', 'key'],
};
[['octopus', '🐙'], ['umbrella', '☂️'], ['insect', '🐞'], ['three', '3️⃣'], ['think', '🤔'], ['thread', '🧵'], ['hog', '🐗'], ['jug', '🫙']].forEach(([w, e]) => US.words.addPic(w, e));
const EASY = W('m s t a p n'), MORE = W('m s t a p n c b d f g h l r'), VOW = W('a e i o u');
const FIRST = W('moon mug mop map milk sun sock six tent ten tiger tree pig pen pie pizza nest net nose nut nine cat cup cake cow corn bus bed bat bee bear ball dog duck door drum fox fish frog goat gift gum hat hen hand horse house lion leaf lamp log leg lemon rat rain ring rose robot jet juice van vet web wave wig zebra zoo zip');
const LAST = W('cat dog sun pig bed cup bus hen bug map net pen web van log bat cap nut rat mug leg bag jet pan hug ram cub gum tub lid pot mop pup dig wig bun hut kid mom');
const DIG = { sh: W('ship shoe shell sheep shark'), ch: W('chick chair cheese chip chin'), th: W('thumb three think thread') };
const BLEND = W('cat bat rat hat cap map pan van pig wig dig bed hen pen ten net jet leg dog log hog mop pot sun bun nut bug mug hug rug cup pup bus tub cub');
const LEVELS = [
  { kind: 'snd', set: EASY, ch: 2 },
  { kind: 'snd', set: MORE, ch: 3, ch2: 4 },
  { kind: 'snd', set: VOW, ch: 3 },
  { kind: 'first', ch: 3, ch2: 4 },
  { kind: 'last', ch: 3 },
  { kind: 'dig', ch: 4 },
  { kind: 'blend', ch: 3 },
];
const NL = LEVELS.length;
const rnd = n => Math.floor(Math.random() * n);
const pickOne = a => a[rnd(a.length)];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const sndOf = l => SND[l] ? SND[l][0] : l;
const nameOf = l => l.toUpperCase().split('').join(' ');

const CSS = `
#v-letters { overflow:hidden; }
.ls { display:flex; flex-direction:column; gap:10px; height:100%; }
.ls-stage { flex:1; min-height:0; display:flex; align-items:center; justify-content:center; gap:clamp(10px,3vw,40px); }
.ls-pony { width:var(--ps); height:var(--ps); position:relative; flex:none; }
.ls-pony .hop, .ls-pony .us-pony { width:100%; height:100%; }
.ls-ask { display:flex; flex-direction:column; align-items:center; gap:12px; }
.ls-pic { width:var(--qs); height:var(--qs); border-radius:30px; background:#fff; box-shadow:var(--shadow); display:grid; place-items:center; font-size:calc(var(--qs) * .68); }
.ls-pic .us-pony, .ls-pic .wpic-p svg { width:92%; height:92%; }
.ls-ear { width:84px; height:84px; }
.ls-ear svg { width:54px; height:54px; }
.ls-ear.pulse { animation:lsPulse 1.2s ease-in-out infinite; }
@keyframes lsPulse { 50% { transform:scale(1.12); box-shadow:0 0 0 10px #ff9fcc55, var(--shadow); } }
.ls-hearts { display:flex; gap:6px; justify-content:center; }
.ls-hearts i { width:30px; height:30px; display:block; transition:transform .3s var(--bounce); }
.ls-hearts i svg { width:100%; height:100%; }
.ls-hearts i.off svg { filter:grayscale(1); opacity:.25; }
.ls-hearts i.miss svg { filter:grayscale(1) brightness(1.2); opacity:.6; }
.ls-hearts i.got { transform:scale(1.25); }
.ls-choices { display:flex; gap:clamp(10px,2.4vw,26px); justify-content:center; flex-wrap:nowrap; flex:none; padding-bottom:8px; }
.ls-card { width:var(--cs); height:var(--cs); border-radius:calc(var(--cs) * .26); background:linear-gradient(180deg,#fff,#fff3fa); box-shadow:0 8px 0 #f0c4dc, 0 14px 24px #ff6fae33;
  font-family:'Lilita One',var(--font); font-weight:400; font-size:calc(var(--cs) * .58); color:#a046d6; display:grid; place-items:center; transition:transform .25s var(--bounce), opacity .3s; position:relative; }
.ls-card.dg { font-size:calc(var(--cs) * .46); }
.ls-card.pc { font-size:calc(var(--cs) * .62); }
.ls-card:active { transform:scale(.9); }
.ls-card.no { animation:lsNo .5s; opacity:.35; pointer-events:none; }
@keyframes lsNo { 20%,60% { transform:translateX(-12px) rotate(-4deg); } 40%,80% { transform:translateX(12px) rotate(4deg); } }
.ls-card.show { animation:lsShow 1s ease-in-out infinite; box-shadow:0 8px 0 #22a06c, 0 0 0 8px #8ff0c4, 0 14px 30px #3cc88e66; }
@keyframes lsShow { 50% { transform:scale(1.1); } }
.ls-card.yes { background:linear-gradient(180deg,#8ff0c4,#3cc88e); color:#fff; box-shadow:0 8px 0 #22a06c; }
.ls-fly { position:fixed; z-index:84; pointer-events:none; font-family:'Lilita One',var(--font); color:#a046d6; display:grid; place-items:center; transition:transform .65s cubic-bezier(.5,-0.2,.6,1), opacity .65s; }
.ls-end { display:flex; flex-direction:column; align-items:center; gap:14px; }
.ls-end .msg { font-size:clamp(28px,5vw,44px); text-align:center; }
`;
function injectCSS() { if ($('#ls-style')) return; const s = document.createElement('style'); s.id = 'ls-style'; s.textContent = CSS; document.head.appendChild(s); }

let EL = null, G = null;
const st = () => { const g = US.lv.st(KEY); g.lvl = Math.min(g.lvl, NL); g.max = Math.min(g.max, NL); return g; };
const LV = () => LEVELS[G.lvl - 1];

/* ---------- questions */
function question(lvl, i, prev) {
  const lv = LEVELS[lvl - 1], n = lv.ch2 && i >= ROUND / 2 ? lv.ch2 : lv.ch;
  const notPrev = (arr, f) => { const a = arr.filter(x => (f ? f(x) : x) !== prev); return a.length ? a : arr; };
  if (lv.kind === 'snd') {
    const ans = pickOne(notPrev(lv.set));
    return { kind: 'snd', ans, key: ans, choices: shuffle([ans].concat(shuffle(lv.set.filter(x => x !== ans)).slice(0, n - 1))) };
  }
  if (lv.kind === 'first' || lv.kind === 'last') {
    const list = lv.kind === 'first' ? FIRST : LAST;
    const word = pickOne(notPrev(list.filter(w => US.words.hasPic(w)))), ans = lv.kind === 'first' ? word[0] : word[word.length - 1];
    const pool = MORE.concat(W('j v w z')).filter(x => x !== ans && !(ans === 'c' && x === 'k') && !VOW.includes(x));
    return { kind: lv.kind, word, ans, key: word, choices: shuffle([ans].concat(shuffle(pool).slice(0, n - 1))) };
  }
  if (lv.kind === 'dig') {
    const ans = pickOne(Object.keys(DIG)), word = pickOne(notPrev(DIG[ans]));
    return { kind: 'dig', word, ans, key: word, choices: shuffle(['sh', 'ch', 'th', ans[0]]) };
  }
  // blend: the other pictures share letters with the answer, so she has to hear every sound
  const word = pickOne(notPrev(BLEND));
  const near = BLEND.filter(w => w !== word && (w[0] === word[0] || w.slice(1) === word.slice(1) || w[1] === word[1]));
  const others = shuffle(near.length >= n - 1 ? near : BLEND.filter(w => w !== word)).slice(0, n - 1);
  return { kind: 'blend', word, ans: word, key: word, choices: shuffle([word].concat(others)) };
}
function promptLine(q) {
  if (q.kind === 'snd') { const [s, w] = SND[q.ans]; return `${s}... like ${w}. Which letter says ${s}?`; }
  if (q.kind === 'first' || q.kind === 'dig') return `${q.word}! What sound does ${q.word} start with?`;
  if (q.kind === 'last') return `${q.word}! What sound does ${q.word} end with?`;
  return `${q.word.split('').map(sndOf).join('... ')}. What word is that?`;
}
function rightLine(q) {
  if (q.kind === 'snd') return `Yes! ${nameOf(q.ans)} says ${sndOf(q.ans)}!`;
  if (q.kind === 'first' || q.kind === 'dig') return `Yes! ${q.word} starts with ${sndOf(q.ans)}!`;
  if (q.kind === 'last') return `Yes! ${q.word} ends with ${sndOf(q.ans)}!`;
  return `Yes! ${q.word}!`;
}
function helpLine(q, tapped) {
  if (q.kind === 'blend') return `That one is ${tapped}. Listen: ${q.word.split('').map(sndOf).join('... ')}. ${q.word}! Tap ${q.word}.`;
  const that = `That is ${nameOf(tapped)}, ${sndOf(tapped)}.`;
  if (q.kind === 'snd') return `${that} This one says ${sndOf(q.ans)}, like ${SND[q.ans][1]}. Tap it!`;
  if (q.kind === 'last') return `${that} ${q.word} ends with ${sndOf(q.ans)}. Tap it!`;
  return `${that} ${q.word} starts with ${sndOf(q.ans)}. Tap it!`;
}

/* ---------- a round */
function newRound(lvl) {
  const g = st(); lvl = Math.min(lvl || g.lvl, g.max); if (g.lvl !== lvl) { g.lvl = lvl; US.save(); }
  G = { lvl, i: 0, res: [], q: null, missed: false, busy: false, done: false };
  paint(); next();
}
function next() {
  G.q = question(G.lvl, G.i, G.q && G.q.key); G.missed = false; G.busy = false;
  paintAsk();
  const me = G; setTimeout(() => { if (G === me) ask(); }, 300);
}
function ask() { if (G && G.q) US.say(promptLine(G.q), { rate: .88 }); }

function paint() {
  EL.innerHTML = `<div class="ls" id="lsRoot">${US.lv.bar(st(), NL, NEED)}
    <div class="ls-stage"><div class="ls-pony" id="lsPony"></div><div class="ls-ask" id="lsAsk"></div></div>
    <div class="ls-hearts" id="lsHearts"></div>
    <div class="ls-choices" id="lsChoices"></div></div>`;
  US.lv.wire(EL, st(), NEED, l => newRound(l));
  const p = US.stable.active() || US.pony.random();
  const pe = US.ponyEl(p, { pose: 'stand', onTap: () => ask() });
  $('#lsPony', EL).appendChild(pe);
  fit();
}
function hearts() {
  const h = $('#lsHearts', EL); if (!h) return;
  let s = ''; for (let i = 0; i < ROUND; i++) s += `<i class="${i < G.res.length ? (G.res[i] ? 'got' : 'miss') : 'off'}">${US.icon('heart')}</i>`;
  h.innerHTML = s;
}
function paintAsk() {
  const q = G.q, a = $('#lsAsk', EL), c = $('#lsChoices', EL); if (!a || !c) return;
  const pic = q.kind !== 'snd' && q.kind !== 'blend' ? `<button class="ls-pic tap" id="lsPic" aria-label="${esc(q.word)}">${US.words.pic(q.word)}</button>` : '';
  a.innerHTML = `${pic}<button class="round ls-ear pulse" id="lsEar" aria-label="Hear it again">${US.icon('voice')}</button>`;
  $('#lsEar', a).onclick = ask; const pb = $('#lsPic', a); if (pb) pb.onclick = ask;
  c.innerHTML = q.choices.map(x => q.kind === 'blend'
    ? `<button class="ls-card pc" data-v="${esc(x)}" aria-label="${esc(x)}" data-quiet>${US.words.pic(x)}</button>`
    : `<button class="ls-card${x.length > 1 ? ' dg' : ''}" data-v="${esc(x)}" aria-label="${esc(x)}" data-quiet>${esc(x)}</button>`).join('');
  c.querySelectorAll('.ls-card').forEach(b => b.addEventListener('click', () => tap(b)));
  hearts(); fit();
}
function fit() {
  const root = $('#lsRoot', EL); if (!root) return;
  const cs = getComputedStyle(EL);
  const Wd = EL.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const H = EL.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  root.style.height = H + 'px';
  const n = G && G.q ? G.q.choices.length : 3, gap = Math.min(26, Math.max(10, Wd * .024));
  const lvH = root.querySelector('.lv').offsetHeight;
  const card = Math.min(210, (Wd - gap * (n - 1) - 8) / n, H * .24);
  const stageH = H - lvH - card - 30 - 50 - 20;
  const hasPic = G && G.q && G.q.kind !== 'snd' && G.q.kind !== 'blend';
  const qs = Math.min(stageH * .75, Wd * .34, 260);
  const ps = Math.min(stageH, Wd - (hasPic ? qs : 84) - 3 * Math.min(40, Wd * .03) - 10, 420);
  const set = (k, v) => root.style.setProperty(k, Math.max(1, Math.floor(v)) + 'px');
  set('--cs', card); set('--ps', ps); set('--qs', qs);
}

function tap(b) {
  if (!G || G.busy || G.done) return;
  const q = G.q, v = b.dataset.v;
  if (v !== q.ans) {
    US.sfx('boop');
    b.classList.add('no');
    if (!G.missed) { G.missed = true; }
    const right = EL.querySelector(`.ls-card[data-v="${q.ans}"]`); if (right) right.classList.add('show');
    US.say(helpLine(q, v), { rate: .9 });
    return;
  }
  G.busy = true;
  b.classList.remove('show'); b.classList.add('yes');
  US.sfx('pop');
  feed(b);
  G.res.push(!G.missed); hearts();
  US.say(rightLine(q), { rate: .92 });
  G.i++;
  const me = G;
  setTimeout(() => { if (G !== me) return; if (G.i >= ROUND) endRound(); else next(); }, 2300);
}
/* the treat flies into the pony's mouth; the pony hops */
function feed(b) {
  const pony = $('#lsPony', EL), r = b.getBoundingClientRect(), pr = pony.getBoundingClientRect();
  const f = document.createElement('div'); f.className = 'ls-fly'; f.innerHTML = b.innerHTML;
  Object.assign(f.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', fontSize: getComputedStyle(b).fontSize });
  document.body.appendChild(f);
  const tx = pr.left + pr.width * .84 - (r.left + r.width / 2), ty = pr.top + pr.height * .42 - (r.top + r.height / 2);
  requestAnimationFrame(() => requestAnimationFrame(() => { f.style.transform = `translate(${tx}px, ${ty}px) scale(.15) rotate(300deg)`; f.style.opacity = '.4'; }));
  setTimeout(() => { f.remove(); const h = pony.querySelector('.hop'); if (h) US.hop(h); US.burst({ x: pr.left + pr.width * .8, y: pr.top + pr.height * .35 }, { colors: ['#ff6fae', '#ff9fcc', '#ffd34d', '#ffffff'] }); US.sfx('sparkle'); }, 680);
}
function endRound() {
  G.done = true;
  const right = G.res.filter(Boolean).length, good = right >= PASS, g = st();
  const up = good ? US.lv.win(g, NL, NEED) : 0;
  const c = $('#lsChoices', EL), a = $('#lsAsk', EL);
  if (a) a.innerHTML = '';
  if (c) {
    c.innerHTML = `<div class="ls-end"><div class="msg">${right} / ${ROUND}</div><button class="btn big mint" id="lsNext" data-say="Let's play again!">${US.icon('star')} ${good ? 'Next' : 'Again'}</button></div>`;
    $('#lsNext', c).onclick = () => newRound();
  }
  const bar = EL.querySelector('.lv'); if (bar) { bar.outerHTML = US.lv.bar(g, NL, NEED); US.lv.wire(EL, g, NEED, l => newRound(l)); }
  fit();
  if (good) {
    US.celebrate(right === ROUND ? 'big' : 'small');
    const h = EL.querySelector('#lsPony .hop'); [0, 900].forEach(d => setTimeout(() => h && US.hop(h), d));
    US.award({ gems: 2 + Math.ceil(G.lvl / 2) + (right === ROUND ? 2 : 0), stars: 1, reason: right === ROUND ? 'Every one right! Your pony is so happy!' : 'Yum! Your pony is full and happy!' });
    if (up) setTimeout(() => US.lv.levelUp(up, 'Letter Sounds', to => { g.lvl = to; US.save(); newRound(to); }), 2800);
  } else {
    US.award({ gems: 1 });
    US.say(`You got ${right}! Let's practice again. You can do it!`);
  }
}
window.addEventListener('resize', () => { if (US.current() === KEY && G) fit(); });

US.addView({
  id: KEY, label: 'Letter Sounds',
  html: () => '',
  say: '',
  onShow: el => { injectCSS(); US.lv.css(); EL = el; newRound(st().lvl); },
  onHide: () => { G = null; },
});
US.letters = { get G() { return G; }, LEVELS, SND, newRound, question, promptLine,
  answer: () => { const b = EL.querySelector(`.ls-card[data-v="${G.q.ans}"]`); if (b) b.click(); return !!b; } };
})();

/* Unicorn Smash -- maker.js
   Make a new pony, or dress up one from the stable. Big swatches, picture
   pickers, a live preview that hops on every change. Locked items show a lock
   and say how to earn them. */
(function () {
'use strict';
const US = window.US, $ = US.$, esc = US.esc, RAR = US.rarity, PAL = US.palette;

let D = null, editId = null, origin = null, tab = 'body', slot = 0, starter = false;

const TABS = [
  { id: 'body', label: 'Body', say: 'Body color!' },
  { id: 'mane', label: 'Hair', say: 'Hair!' },
  { id: 'tail', label: 'Tail', say: 'Tail!' },
  { id: 'eyes', label: 'Eyes', say: 'Eyes!' },
  { id: 'horn', label: 'Horn', say: 'Horn!' },
  { id: 'wings', label: 'Wings', say: 'Wings!' },
  { id: 'extras', label: 'Extras', say: 'Pretty things!' },
  { id: 'magic', label: 'Magic', say: 'Magic and name!' },
];
const TAB_ICON = {
  body: `<svg viewBox="0 0 40 40"><path d="M20 4C11 4 4 11 4 19c0 7 6 10 10 8 3-1 5 1 4 4-1 3 2 5 5 4 9-2 14-8 14-16C37 11 29 4 20 4z" fill="#fff6e8" stroke="#d6a26a" stroke-width="2.5"/><circle cx="12" cy="16" r="3.4" fill="#ff6fae"/><circle cx="19" cy="10" r="3.4" fill="#ffd34d"/><circle cx="27" cy="12" r="3.4" fill="#5fd6a0"/><circle cx="30" cy="20" r="3.4" fill="#5fb4ff"/></svg>`,
  mane: `<svg viewBox="0 0 40 40"><path d="M8 30C4 18 10 6 22 6c8 0 12 6 12 12-4-5-9-6-13-3 3 0 5 2 5 5-4-3-9-2-11 2 0 3 1 6-7 8z" fill="#ff8fc8" stroke="#c94a7a" stroke-width="2.4" stroke-linejoin="round"/><path d="M14 12c3-3 8-4 12-2" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>`,
  tail: `<svg viewBox="0 0 40 40"><path d="M30 6C18 6 8 14 10 26c1 7 8 10 13 7-6 0-9-4-8-9 1-7 8-12 15-12z" fill="#b9a0ff" stroke="#6646d6" stroke-width="2.4" stroke-linejoin="round"/></svg>`,
  eyes: `<svg viewBox="0 0 40 40"><ellipse cx="20" cy="22" rx="11" ry="14" fill="#fff" stroke="#3a2a5a" stroke-width="2.4"/><ellipse cx="21" cy="23" rx="8" ry="11" fill="#8a5cff"/><ellipse cx="21.5" cy="24" rx="4.5" ry="6.5" fill="#2a1a4a"/><circle cx="17.5" cy="18" r="3.4" fill="#fff"/><path d="M9 16Q12 6 26 7M11 11L6 6M15 8l-2-6M20 7l1-6" stroke="#3a2a5a" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>`,
  horn: `<svg viewBox="0 0 40 40"><path d="M14 36L28 4l2 33z" fill="#fff4b8" stroke="#d9a21a" stroke-width="2.4" stroke-linejoin="round"/><path d="M17 30l11-3M19 23l9-3M22 16l7-2" stroke="#d9a21a" stroke-width="2"/></svg>`,
  wings: `<svg viewBox="0 0 40 40"><path d="M34 30C33 16 24 6 6 6Q2 10 8 12Q2 16 10 17Q5 22 13 22Q10 28 18 27Q18 32 34 30z" fill="#fff" stroke="#8f6bff" stroke-width="2.4" stroke-linejoin="round"/></svg>`,
  extras: `<svg viewBox="0 0 40 40"><path d="M20 20C12 10 4 13 5 19s9 6 15 1zM20 20c8-10 16-7 15-1s-9 6-15 1z" fill="#ff6fae" stroke="#c94a7a" stroke-width="2.2"/><path d="M18 21l-5 13 4-2 2 4zM22 21l5 13-4-2-2 4z" fill="#ff8fc8" stroke="#c94a7a" stroke-width="2"/><circle cx="20" cy="20" r="4" fill="#ffb3d6" stroke="#c94a7a" stroke-width="2"/></svg>`,
  magic: `<svg viewBox="0 0 40 40"><path d="M20 3l4.5 10.5L36 15l-8.5 7.6L30 34l-10-6-10 6 2.5-11.4L4 15l11.5-1.5z" fill="#ffd34d" stroke="#e0a21a" stroke-width="2.4" stroke-linejoin="round"/></svg>`,
};

const CSS = `
.mk { display:grid; grid-template-columns: minmax(280px, 1fr) 1.25fr; gap:16px; max-width:1180px; margin:0 auto; align-items:start; }
.mk .prev { position:sticky; top:0; background:var(--card); border-radius:40px; box-shadow:var(--shadow); padding:10px 10px 14px; text-align:center; overflow:hidden; }
.mk .prev .stagep { width:100%; aspect-ratio:1; position:relative; }
.mk .prev .stagep > .hop { width:100%; height:100%; }
.mk .prev .stagep .us-pony { width:100%; height:100%; }
.mk .prev .nm { font-size:clamp(24px,3.6vw,34px); min-height:42px; }
.mk .prev .kind { font-size:18px; color:var(--ink-soft); display:flex; gap:8px; align-items:center; justify-content:center; flex-wrap:wrap; }
.mk .tabs { display:grid; grid-template-columns:repeat(8, 1fr); gap:8px; margin-bottom:12px; }
.mk .tabs button { min-height:84px; border-radius:24px; background:#fff; box-shadow:0 4px 0 #0000000f; display:flex; flex-direction:column; align-items:center; justify-content:center; font-size:15px; gap:2px; transition: transform .3s var(--bounce); }
.mk .tabs button svg { width:44px; height:44px; }
.mk .tabs button.on { background: linear-gradient(180deg,#ffd0e6,#ffb3d6); transform: translateY(-4px) scale(1.04); box-shadow:0 6px 0 #ff6fae55; }
.mk .panel { background:var(--card); border-radius:36px; box-shadow:var(--shadow); padding:16px; min-height:300px; }
.mk .panel h4 { margin:6px 4px 10px; font-size:22px; display:flex; align-items:center; gap:8px; }
.sw { display:flex; flex-wrap:wrap; gap:12px; margin-bottom:14px; }
.sw .c { width:68px; height:68px; border-radius:50%; box-shadow: inset 0 -5px 0 #0000001a, 0 4px 0 #0000000f; border:4px solid #fff; position:relative; transition: transform .3s var(--bounce); }
.sw .c.on { transform: scale(1.14); box-shadow: 0 0 0 4px var(--pink), 0 6px 10px #ff6fae55; }
.sw .c.on::after { content:""; position:absolute; inset:18px; border-radius:50%; background:#fff8; }
.picks { display:grid; grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); gap:12px; margin-bottom:14px; }
.pick { position:relative; aspect-ratio:1; border-radius:26px; background:#fff; box-shadow:0 4px 0 #0000000f; display:flex; flex-direction:column; align-items:center; justify-content:flex-end; overflow:hidden; transition: transform .3s var(--bounce); font-size:15px; padding-bottom:6px; }
.pick .th { position:absolute; inset:0 0 18px 0; display:grid; place-items:center; }
.pick .th svg { width:100%; height:100%; }
.pick.on { box-shadow: 0 0 0 5px var(--pink), 0 6px 12px #ff6fae55; transform: scale(1.04); }
.pick.locked .th { filter: grayscale(.6) opacity(.55); }
.pick .lk { position:absolute; right:6px; top:6px; width:36px; height:36px; }
.pick .rdot { position:absolute; left:8px; top:8px; width:14px; height:14px; border-radius:50%; background:var(--c); box-shadow: 0 0 0 3px #fff; }
.pick.shake, .c.shake { animation: shake .45s; }
@keyframes shake { 20% { transform: translateX(-8px) rotate(-4deg); } 40% { transform: translateX(8px) rotate(4deg); } 60% { transform: translateX(-5px); } 80% { transform: translateX(4px); } }
.slots { display:flex; gap:10px; align-items:center; margin:0 0 12px; flex-wrap:wrap; }
.slots .s { width:74px; height:74px; border-radius:24px; border:4px solid #fff; box-shadow:0 4px 0 #0000000f; display:grid; place-items:center; font-size:26px; color:#fff; text-shadow:0 2px 0 #0003; }
.slots .s.on { box-shadow: 0 0 0 5px var(--pink); }
.slots .s.add { background:#fff; color:var(--ink); font-size:40px; text-shadow:none; }
.powers { display:grid; grid-template-columns: repeat(6, 1fr); gap:10px; }
.powers button { aspect-ratio:1; border-radius:24px; background:#fff; box-shadow:0 4px 0 #0000000f; display:grid; place-items:center; transition: transform .3s var(--bounce); }
.powers button svg { width:70%; height:70%; }
.powers button.on { background: var(--pc); box-shadow: 0 0 0 5px #fff, 0 0 0 9px var(--pc); transform: scale(1.06); }
.namebox { display:flex; gap:10px; align-items:center; flex-wrap:wrap; margin:16px 0 6px; }
.namebox .n { flex:1; min-width:200px; font-size:30px; background:#fff; border-radius:26px; padding:12px 18px; box-shadow: inset 0 3px 0 #0000000d; }
.namebox input { font: inherit; color: inherit; border:0; outline:0; width:100%; background:transparent; }
.mk-actions { display:flex; gap:12px; justify-content:center; margin-top:12px; flex-wrap:wrap; }
@media (max-width: 860px), (orientation: portrait) {
  .mk { grid-template-columns: 1fr; }
  .mk .prev { position:relative; display:grid; grid-template-columns: 46% 1fr; align-items:center; text-align:left; padding:6px 10px; border-radius:30px; }
  .mk .prev .info { padding-left:6px; }
  .mk .prev .kind { justify-content:flex-start; }
  .mk .prev .stagep { max-height:38vh; }
}
@media (max-width: 860px) {
  .mk .tabs { grid-template-columns:repeat(4, 1fr); }
  .powers { grid-template-columns: repeat(4, 1fr); }
  .mk-actions .btn.big { min-height:80px; font-size:28px; padding:10px 26px; }
}
@media (max-width: 420px) { .sw .c { width:64px; height:64px; } .picks { grid-template-columns: repeat(3, 1fr); } }
`;

/* ---------- ownership */
const itemFor = (kind, val) => US.items.find(kind, val);
const isLocked = (kind, val) => { const it = itemFor(kind, val); return !!(it && !US.owns(it.id)); };
function lockedSay(el) {
  US.sfx('boop');
  if (el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
  US.say('That one is locked! Play games to get gems! Then open a Gift Box!');
}
/* the rarity a made pony earns: the rarest thing it wears */
function rarityOf(p) {
  let r = 'common';
  const check = (kind, val) => { const it = itemFor(kind, val); if (it) r = RAR.max(r, it.rarity); };
  check('maneStyle', p.maneStyle); check('tailStyle', p.tailStyle); check('coat', p.coat); check('horn', p.horn); check('wings', p.wings); check('aura', p.aura);
  (p.mane || []).concat(p.tailColors || []).forEach(c => check('maneColor', c));
  (p.acc || []).forEach(a => check('acc', a));
  return r;
}

/* ---------- screen */
function html(o) {
  return `<style>${CSS}</style><div class="mk">
    <div class="prev"><div class="stagep" id="mkPrev"></div><div class="info"><div class="nm" id="mkName"></div><div class="kind" id="mkKind"></div>
      <div class="mk-actions"><button class="round" id="mkDice" data-say="Surprise!" aria-label="Surprise">${US.icon('dice')}</button><button class="btn big mint" id="mkSave">${US.icon('heart')} <span>${editId ? 'Done' : 'Save'}</span></button></div></div></div>
    <div><div class="tabs" id="mkTabs">${TABS.map(t => `<button data-tab="${t.id}" data-say="${t.say}" aria-label="${t.label}">${TAB_ICON[t.id]}<span>${t.label}</span></button>`).join('')}</div>
    <div class="panel" id="mkPanel"></div></div></div>`;
}
let prevNode = null;
function paintPreview(react) {
  const host = $('#mkPrev'); if (!host) return;
  host.innerHTML = '';
  prevNode = US.ponyEl(D, { onTap: p => { US.hop(prevNode); US.ponyHello(p); }, tap: true });
  host.appendChild(prevNode);
  $('#mkName').textContent = D.name;
  $('#mkKind').innerHTML = `${RAR.badge(starter ? RAR.max('rare', rarityOf(D)) : (D.special ? D.rarity : rarityOf(D)))}<span>${US.pony.kind(D)}</span>`;
  if (react) { requestAnimationFrame(() => { prevNode.classList.add('go'); US.burst(prevNode, { at: .5, r: 120, n: 10 }); }); }
}
function changed(sfx) { paintPreview(true); US.sfx(sfx || 'pop'); }

function swatches(colors, cur, onPick, opts) {
  opts = opts || {};
  return `<div class="sw">${colors.map(c => {
    const special = US.palette.maneSpecial.includes(c);
    const locked = special && isLocked('maneColor', c);
    const bg = special ? `linear-gradient(135deg, ${({ rainbow: '#ff8fb8,#ffd36b,#8ff0a4,#8cc8ff,#c29bff', gold: '#fff1b0,#ffd34d,#e8a417', galaxy: '#2b1a5e,#a24bd6,#ff7ad9', sunset: '#ff8a9e,#ffb36b,#ffe07a', ocean: '#7fe3ff,#4aa8ff,#6f7dff', candy: '#ffb3e0,#c9b3ff,#a8f0ff' })[c]})` : c;
    return `<button class="c tap${c === cur ? ' on' : ''}" data-c="${c}" style="background:${bg}" aria-label="${special ? c : 'color'}" data-say="${special ? c : ''}">${locked ? `<span class="lk" style="position:absolute;inset:14px">${US.icon('lock')}</span>` : ''}</button>`;
  }).join('')}</div>`;
}
function wireSwatches(root, onPick) {
  root.querySelectorAll('.sw .c').forEach(b => b.onclick = () => {
    const c = b.dataset.c;
    if (US.palette.maneSpecial.includes(c) && isLocked('maneColor', c)) return lockedSay(b);
    onPick(c); root.querySelectorAll('.sw .c').forEach(x => x.classList.toggle('on', x === b));
  });
}
function picks(kind, vals, cur, thumb, multi) {
  return `<div class="picks">${vals.map(v => {
    const it = itemFor(kind, v), locked = it && !US.owns(it.id);
    const on = multi ? (cur || []).includes(v) : cur === v;
    return `<button class="pick tap${on ? ' on' : ''}${locked ? ' locked' : ''}" data-v="${v}" data-say="${esc(it ? it.label : v)}" aria-label="${esc(it ? it.label : v)}"><div class="th">${thumb(v)}</div>${it && it.rarity !== 'common' ? `<span class="rdot" style="--c:${RAR.info[it.rarity].color}"></span>` : ''}${locked ? `<span class="lk">${US.icon('lock')}</span>` : ''}<span>${esc(it ? it.label : v)}</span></button>`;
  }).join('')}</div>`;
}
function wirePicks(root, kind, onPick) {
  root.querySelectorAll('.pick').forEach(b => b.onclick = () => {
    const v = b.dataset.v;
    if (isLocked(kind, v)) return lockedSay(b);
    onPick(v, b);
  });
}
const thumbHead = over => v => US.pony.svg(Object.assign({}, D, over(v)), { view: 'head', size: 110, aura: false, shadow: false });
const thumbFull = over => v => US.pony.svg(Object.assign({}, D, over(v)), { size: 110, aura: false, shadow: false });

function paintPanel() {
  const P = $('#mkPanel'); if (!P) return;
  $$('#mkTabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  let h = '';
  if (tab === 'body') {
    h = `<h4>Color</h4>${swatches(PAL.body, D.body)}<h4>Shine</h4>${picks('coat', ['solid', 'starry', 'pearl', 'rainbow', 'galaxy'], D.coat, thumbFull(v => ({ coat: v })))}`;
    P.innerHTML = h;
    wireSwatches(P, c => { D.body = c; if (D.coat === 'galaxy' || D.coat === 'rainbow') D.coat = 'solid'; changed(); paintPanel(); });
    wirePicks(P, 'coat', v => { D.coat = v; changed('sparkle'); paintPanel(); });
  } else if (tab === 'mane' || tab === 'tail') {
    const isMane = tab === 'mane';
    const cols = isMane ? D.mane : (D.tailColors || D.mane);
    slot = Math.min(slot, cols.length - 1);
    const styles = isMane ? ['curly', 'flowing', 'puffy', 'bob', 'ponytail'] : ['curly', 'flowing', 'puffy', 'swirl'];
    const sw = c => ({ rainbow: '#ffb36b', gold: '#ffd34d', galaxy: '#7b4fd6', sunset: '#ff9a7a', ocean: '#4aa8ff', candy: '#d9b3ff' })[c] || c;
    h = `<h4>Style</h4>${picks(isMane ? 'maneStyle' : 'tailStyle', styles, isMane ? D.maneStyle : D.tailStyle, isMane ? thumbHead(v => ({ maneStyle: v })) : thumbFull(v => ({ tailStyle: v })))}
      <h4>Colors</h4><div class="slots">${cols.map((c, i) => `<button class="s tap${i === slot ? ' on' : ''}" data-slot="${i}" style="background:${sw(c)}" data-say="Color ${i + 1}">${i + 1}</button>`).join('')}${cols.length < 3 ? `<button class="s add tap" data-add="1" data-say="Add a color">+</button>` : ''}${cols.length > 1 ? `<button class="s add tap" data-del="1" data-say="Take away a color">&minus;</button>` : ''}
      ${!isMane ? `<button class="btn white" data-same="1" data-say="Same as hair" style="font-size:20px;min-height:64px">Same as hair</button>` : ''}</div>
      ${swatches(PAL.mane.concat(PAL.maneSpecial), cols[slot])}`;
    P.innerHTML = h;
    wirePicks(P, isMane ? 'maneStyle' : 'tailStyle', v => { if (isMane) D.maneStyle = v; else D.tailStyle = v; changed('whoosh'); paintPanel(); });
    const setCols = arr => { if (isMane) D.mane = arr; else D.tailColors = arr; };
    P.querySelectorAll('[data-slot]').forEach(b => b.onclick = () => { slot = +b.dataset.slot; paintPanel(); });
    const add = P.querySelector('[data-add]'); if (add) add.onclick = () => { const a = cols.slice(); a.push(PAL.mane[(PAL.mane.indexOf(a[a.length - 1]) + 4) % PAL.mane.length] || '#ffffff'); setCols(a); slot = a.length - 1; changed(); paintPanel(); };
    const del = P.querySelector('[data-del]'); if (del) del.onclick = () => { const a = cols.slice(0, -1); setCols(a); slot = Math.min(slot, a.length - 1); changed(); paintPanel(); };
    const same = P.querySelector('[data-same]'); if (same) same.onclick = () => { D.tailColors = null; changed(); paintPanel(); };
    wireSwatches(P, c => { const a = cols.slice(); a[slot] = c; setCols(a); changed(); paintPanel(); });
  } else if (tab === 'eyes') {
    h = `<h4>Eye color</h4>${swatches(PAL.eye, D.eye)}`;
    P.innerHTML = h + `<div style="max-width:260px;margin:0 auto">${US.pony.svg(D, { view: 'head', size: 260, aura: false, shadow: false })}</div>`;
    wireSwatches(P, c => { D.eye = c; changed('sparkle'); paintPanel(); });
  } else if (tab === 'horn') {
    h = `<h4>Horn</h4>${picks('horn', ['none', 'spiral', 'swirl', 'crystal', 'star'], D.horn, thumbHead(v => ({ horn: v })))}${D.horn !== 'none' ? `<h4>Color</h4>${swatches(PAL.horn, D.hornColor)}` : ''}`;
    P.innerHTML = h;
    wirePicks(P, 'horn', v => { D.horn = v; changed(v === 'none' ? 'pop' : 'magic'); paintPanel(); if (v !== 'none') US.say(US.pony.kind(D) + '!'); });
    wireSwatches(P, c => { D.hornColor = c; changed(); paintPanel(); });
  } else if (tab === 'wings') {
    h = `<h4>Wings</h4>${picks('wings', ['none', 'feather', 'butterfly', 'crystal', 'star'], D.wings, thumbFull(v => ({ wings: v })))}${D.wings !== 'none' ? `<h4>Color</h4>${swatches(PAL.wing, D.wingColor)}` : ''}`;
    P.innerHTML = h;
    wirePicks(P, 'wings', v => { D.wings = v; changed(v === 'none' ? 'pop' : 'whoosh'); paintPanel(); if (v !== 'none') US.say(US.pony.kind(D) + '!'); });
    wireSwatches(P, c => { D.wingColor = c; changed(); paintPanel(); });
  } else if (tab === 'extras') {
    const accs = ['bow', 'flowercrown', 'flower', 'glasses', 'starclip', 'necklace', 'scarf', 'crown'];
    h = `<h4>Wear</h4>${picks('acc', accs, D.acc, v => US.pony.svg(Object.assign({}, D, { acc: [v] }), { view: v === 'necklace' || v === 'scarf' ? null : 'head', size: 110, aura: false, shadow: false }), true)}
      <h4>Color</h4>${swatches(PAL.acc, D.accColor)}<h4>Sparkles</h4>${picks('aura', ['none', 'sparkle', 'hearts', 'stars', 'rainbow'], D.aura, thumbFull(v => ({ aura: v })))}`;
    P.innerHTML = h;
    wirePicks(P.querySelectorAll('.picks')[0], 'acc', v => { const a = D.acc.slice(); const i = a.indexOf(v); if (i >= 0) a.splice(i, 1); else { a.push(v); if (a.length > 3) a.shift(); } D.acc = a; changed('chime'); paintPanel(); });
    P.querySelectorAll('.picks')[1] && wirePicks(P.querySelectorAll('.picks')[1], 'aura', v => { D.aura = v; changed('sparkle'); paintPanel(); });
    wireSwatches(P, c => { D.accColor = c; changed(); paintPanel(); });
  } else if (tab === 'magic') {
    h = `<h4>Magic power</h4><div class="powers">${US.powers.list.map(p => `<button class="tap${p.id === D.power ? ' on' : ''}" data-p="${p.id}" style="--pc:${p.color}" aria-label="${esc(p.name)}" data-say="${esc(p.name)}!">${US.emblem(p.id, 60)}</button>`).join('')}</div>
      <div class="namebox"><div class="n" id="mkNameBox">${esc(D.name)}</div><button class="round" id="mkNameDice" data-say="New name!" aria-label="New name">${US.icon('dice')}</button><button class="round" id="mkNameType" data-say="Type a name" aria-label="Type a name">${US.icon('pencil')}</button></div>`;
    P.innerHTML = h;
    P.querySelectorAll('[data-p]').forEach(b => b.onclick = () => {
      const old = D.power; D.power = b.dataset.p;
      if (!D.special && (D.name === '' || isGenerated(D.name, old))) D.name = US.names.make(D.power);
      changed('magic'); paintPanel();
      setTimeout(() => US.say(`${US.powers.get(D.power).name}! Hi, ${D.name}!`), 50);
    });
    $('#mkNameDice').onclick = () => { D.name = US.names.make(D.power); changed('sparkle'); paintPanel(); setTimeout(() => US.say(D.name + '!'), 30); };
    $('#mkNameType').onclick = () => {
      const box = $('#mkNameBox');
      box.innerHTML = `<input id="mkIn" maxlength="24" value="${esc(D.name)}" aria-label="Pony name" autocomplete="off">`;
      const inp = $('#mkIn'); inp.focus(); inp.select();
      const done = () => { const v = inp.value.replace(/\s+/g, ' ').trim(); if (v) { D.name = v; } paintPreview(true); paintPanel(); US.say(D.name + '!'); };
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') inp.blur(); });
      inp.addEventListener('blur', done, { once: true });
    };
  }
}
const isGenerated = (name, power) => { const L = US.names.lists[power]; if (!L) return false; const [a] = name.split(' '); return L[0].some(f => name.indexOf(f + ' ') === 0) || L[0].includes(a); };
const $$ = (s, r) => [...(r || document).querySelectorAll(s)];

function save() {
  const S = US.state;
  if (editId) {
    const keep = US.stable.get(editId);
    const upd = Object.assign({}, D, { id: editId });
    if (!keep.special) upd.rarity = RAR.max(keep.rarity || 'common', rarityOf(D));
    US.stable.update(upd);
    US.celebrate('small');
    US.say(`${D.name} looks so pretty!`);
    setTimeout(() => US.show('stable'), 900);
    return;
  }
  const p = Object.assign({}, D);
  p.rarity = starter ? RAR.max('rare', rarityOf(D)) : rarityOf(D);
  const added = US.stable.add(p, { makeActive: true });
  S.stats.made++; US.save();
  US.celebrate('big');
  US.say(`Hooray! ${added.name} lives in your stable now!`);
  const wasStarter = starter; starter = false;
  setTimeout(() => { if (wasStarter) US.emit('starter:made', added); else US.show('stable'); }, 1600);
}

US.addView({
  id: 'make', label: 'Make',
  say: o => (o && o.edit) ? 'Dress up time! Pick something new!' : (o && o.starter) ? 'Make your very own pony! Tap the pictures!' : 'Make a new pony! Tap the pictures to change her!',
  html: o => {
    editId = o && o.edit && US.stable.get(o.edit) ? o.edit : null;
    starter = !!(o && o.starter);
    if (editId) { D = US.clone(US.stable.get(editId)); origin = US.clone(D); }
    else { D = US.pony.random(); D.acc = []; D.coat = 'solid'; D.aura = starter ? 'sparkle' : 'none'; }
    tab = 'body'; slot = 0;
    return html(o);
  },
  onShow: el => {
    paintPreview(false); paintPanel();
    $$('#mkTabs button', el).forEach(b => b.onclick = () => { tab = b.dataset.tab; slot = 0; paintPanel(); });
    $('#mkSave', el).onclick = save;
    $('#mkSave', el).dataset.say = editId ? 'All done!' : 'Save to my stable!';
    $('#mkDice', el).onclick = () => {
      const keepName = editId || starter ? null : null;
      const r = US.pony.random();
      // only owned things
      ['maneStyle', 'tailStyle'].forEach(k => { if (isLocked(k, r[k])) r[k] = 'curly'; });
      Object.assign(D, { body: r.body, mane: r.mane, tailColors: null, maneStyle: r.maneStyle, tailStyle: r.tailStyle, eye: r.eye, horn: r.horn, hornColor: r.hornColor, wings: r.wings, wingColor: r.wingColor, accColor: r.accColor });
      if (!D.special && !editId) { D.power = r.power; D.name = r.name; }
      changed('magic'); paintPanel();
    };
  },
});
US.maker = { rarityOf };
})();

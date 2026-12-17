/* Unicorn Smash -- eggs.js
   Spend gems: Magic Egg and Wish Star hatch a pony (rarity-weighted),
   Gift Box opens a new cosmetic item. Each rarity has its own reveal. */
(function () {
'use strict';
const US = window.US, $ = US.$, esc = US.esc, RAR = US.rarity;

const SHOP = [
  { id: 'egg', label: 'Magic Egg', cost: 30, kind: 'pony', odds: { common: 60, rare: 28, epic: 10, legendary: 2 }, say: 'Magic Egg! It hatches a pony friend!' },
  { id: 'wish', label: 'Wish Star', cost: 90, kind: 'pony', odds: { rare: 58, epic: 32, legendary: 10 }, say: 'Wish Star! A super special pony!' },
  { id: 'gift', label: 'Gift Box', cost: 15, kind: 'item', odds: { common: 0, rare: 64, epic: 28, legendary: 8 }, say: 'Gift Box! Something new to wear!' },
];

/* a pony of the given rarity: an unowned special first, else a made-up one dressed to match */
function rollPony(rarity) {
  rarity = RAR.order.includes(rarity) ? rarity : 'common';
  if (rarity !== 'common') {
    const pool = US.specials.byRarity(rarity);
    const fresh = pool.filter(s => !US.stable.has(s.special));
    const pick = (fresh.length ? fresh : pool)[Math.floor(Math.random() * (fresh.length ? fresh.length : pool.length))];
    if (pick && (fresh.length || Math.random() < .5)) return US.clone(pick);
    const p = US.pony.random();
    p.rarity = rarity;
    if (rarity === 'rare') { p.aura = 'sparkle'; p.coat = Math.random() < .5 ? 'starry' : 'solid'; }
    if (rarity === 'epic') { p.coat = 'pearl'; p.aura = 'stars'; p.horn = 'swirl'; }
    if (rarity === 'legendary') { p.coat = Math.random() < .5 ? 'galaxy' : 'rainbow'; p.mane = ['rainbow', '#ffffff']; p.aura = 'rainbow'; p.horn = 'star'; p.wings = 'star'; p.wingColor = '#ffd0e6'; }
    return p;
  }
  const p = US.pony.random(); p.rarity = 'common'; return p;
}
function rollItem(odds) {
  const locked = US.items.list.filter(i => !US.owns(i.id));
  if (!locked.length) return null;
  for (let tries = 0; tries < 6; tries++) {
    const r = RAR.roll(odds); const pool = locked.filter(i => i.rarity === r);
    if (pool.length) return pool[Math.floor(Math.random() * pool.length)];
  }
  return locked[Math.floor(Math.random() * locked.length)];
}
US.eggs = { shop: SHOP, rollPony, rollItem };

/* ---------- art */
const EGG = (id, cls) => id === 'wish'
  ? `<svg viewBox="0 0 120 120" class="${cls || ''}"><defs><radialGradient id="wsg" cx=".4" cy=".35"><stop offset="0" stop-color="#fff9c4"/><stop offset=".6" stop-color="#ffd34d"/><stop offset="1" stop-color="#ffa83d"/></radialGradient></defs><path d="M60 6l15 33 36 4-27 24 8 36-32-19-32 19 8-36L9 43l36-4z" fill="url(#wsg)" stroke="#e08a12" stroke-width="4" stroke-linejoin="round"/><circle cx="48" cy="58" r="5" fill="#5a3a86"/><circle cx="72" cy="58" r="5" fill="#5a3a86"/><circle cx="46.5" cy="56" r="1.8" fill="#fff"/><circle cx="70.5" cy="56" r="1.8" fill="#fff"/><path d="M52 70q8 7 16 0" stroke="#5a3a86" stroke-width="3.5" fill="none" stroke-linecap="round"/><ellipse cx="40" cy="68" rx="5" ry="3" fill="#ff8fb5" opacity=".6"/><ellipse cx="80" cy="68" rx="5" ry="3" fill="#ff8fb5" opacity=".6"/></svg>`
  : id === 'gift'
  ? `<svg viewBox="0 0 120 120" class="${cls || ''}"><rect x="16" y="50" width="88" height="60" rx="10" fill="#9fd8ff" stroke="#3d8bff" stroke-width="4"/><rect x="10" y="34" width="100" height="22" rx="8" fill="#c4e8ff" stroke="#3d8bff" stroke-width="4" class="lid"/><rect x="52" y="34" width="16" height="76" fill="#ff8fc8" stroke="#d8478c" stroke-width="3"/><path d="M60 34C40 8 22 22 34 32c6 4 18 3 26 2zM60 34C80 8 98 22 86 32c-6 4-18 3-26 2z" fill="#ff8fc8" stroke="#d8478c" stroke-width="3.5" class="lid"/><circle cx="34" cy="80" r="4" fill="#fff" opacity=".8"/><circle cx="86" cy="90" r="3" fill="#fff" opacity=".8"/></svg>`
  : `<svg viewBox="0 0 120 120" class="${cls || ''}"><defs><linearGradient id="egg-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff6fd"/><stop offset=".55" stop-color="#ffe0f3"/><stop offset="1" stop-color="#e6d4ff"/></linearGradient></defs><path d="M60 6C36 6 20 46 20 70c0 24 18 42 40 42s40-18 40-42C100 46 84 6 60 6z" fill="url(#egg-g)" stroke="#d68ad6" stroke-width="4"/><path d="M22 62q9.5-9 19 0t19 0 19 0 19 0" fill="none" stroke="#ff8fc8" stroke-width="7" stroke-linecap="round"/><path d="M26 84q8.5-7 17 0t17 0 17 0 17 0" fill="none" stroke="#9fd8ff" stroke-width="6" stroke-linecap="round"/><circle cx="46" cy="36" r="6" fill="#fff07a"/><circle cx="74" cy="42" r="7" fill="#b9a0ff"/><circle cx="60" cy="100" r="5" fill="#9ff0cf"/><ellipse cx="44" cy="22" rx="8" ry="4" fill="#fff" transform="rotate(-35 44 22)"/><g class="cracks" fill="none" stroke="#a46bd6" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path class="c1" d="M60 30l-6 10 8 6-6 10"/><path class="c2" d="M36 52l10 4 4-8 10 6"/><path class="c3" d="M62 56l10-6 6 8 12-4"/></g></svg>`;

/* ---------- the shop screen */
const CSS = `
.shop { display:grid; grid-template-columns:repeat(3,1fr); gap:20px; max-width:980px; margin:0 auto; }
.shop .item { background:var(--card); border-radius:36px; box-shadow:var(--shadow); padding:18px 12px 20px; display:flex; flex-direction:column; align-items:center; gap:8px; transition:transform .3s var(--bounce); }
.shop .item svg { width:clamp(140px,20vh,250px); height:clamp(140px,20vh,250px); animation: eggBob 2.6s ease-in-out infinite; }
.shop .item:nth-child(2) svg { animation-delay:-.8s; } .shop .item:nth-child(3) svg { animation-delay:-1.6s; }
.shop .lbl { font-size:clamp(24px,3vh,36px); }
.shop .cost { display:flex; align-items:center; gap:4px; font-size:30px; background:#fff; border-radius:30px; padding:6px 18px 6px 8px; box-shadow:0 4px 0 #0001; }
.shop .cost svg { width:40px; height:40px; animation:none; }
.shop .need { font-size:18px; color:var(--ink-soft); min-height:24px; }
.shop .item.poor { filter:saturate(.55); }
@keyframes eggBob { 0%,100% { transform: translateY(0) rotate(-3deg); } 50% { transform: translateY(-10px) rotate(3deg); } }
@media (max-width:760px) { .shop { grid-template-columns:1fr; gap:14px; } .shop .item { flex-direction:row; justify-content:space-around; } .shop .item svg { width:110px; height:110px; } .shop .item > div { display:flex; flex-direction:column; align-items:center; gap:6px; } }
.odds { display:flex; gap:6px; flex-wrap:wrap; justify-content:center; }
.odds i { width:16px; height:16px; border-radius:50%; background:var(--c); display:inline-block; box-shadow: inset 0 -2px 0 #0002; }
#hatch { position:fixed; inset:0; z-index:75; display:flex; flex-direction:column; align-items:center; justify-content:center; background:radial-gradient(circle at 50% 45%, #fff 0, #f5e8ff 40%, #e6d4ff 100%); overflow:hidden; }
#hatch .rays { position:absolute; left:50%; top:45%; width:240vmax; height:240vmax; margin:-120vmax 0 0 -120vmax; opacity:0; transform:scale(.2); transition: opacity .6s, transform 1.2s var(--bounce);
  background: repeating-conic-gradient(var(--ray) 0 8deg, transparent 8deg 20deg); -webkit-mask: radial-gradient(circle, #000 0, #0008 22%, transparent 55%); mask: radial-gradient(circle, #000 0, #0008 22%, transparent 55%); }
#hatch.reveal .rays { opacity:1; transform:scale(var(--rs,1)); animation: spinRays 14s linear infinite; }
@keyframes spinRays { to { rotate: 360deg; } }
#hatch .stage { position:relative; width:min(420px,80vw); height:min(420px,80vw); display:grid; place-items:center; }
#hatch .egg { width:70%; height:70%; position:absolute; transform-origin:50% 90%; cursor:pointer; }
#hatch .egg svg { width:100%; height:100%; overflow:visible; }
#hatch .egg .cracks path { stroke-dasharray:60; stroke-dashoffset:60; transition: stroke-dashoffset .35s; }
#hatch .egg.k1 .c1, #hatch .egg.k2 .c1, #hatch .egg.k2 .c2, #hatch .egg.k3 .c1, #hatch .egg.k3 .c2, #hatch .egg.k3 .c3 { stroke-dashoffset:0; }
#hatch .egg.wob { animation: wobble .55s ease-in-out; }
#hatch .egg.wob2 { animation: wobble2 .6s ease-in-out; }
#hatch .egg.idle { animation: eggIdle 1.6s ease-in-out infinite; }
#hatch .egg.gone { animation: eggGone .5s ease-in forwards; }
@keyframes eggIdle { 0%,100% { transform: rotate(-4deg); } 50% { transform: rotate(4deg) translateY(-6px); } }
@keyframes wobble { 0%,100% { transform:rotate(0); } 20% { transform:rotate(-14deg) scale(1.04,.96); } 45% { transform:rotate(12deg); } 70% { transform:rotate(-7deg); } 85% { transform:rotate(4deg); } }
@keyframes wobble2 { 0%,100% { transform:rotate(0); } 15% { transform:rotate(-20deg) scale(1.1,.9); } 35% { transform:rotate(18deg) scale(.95,1.06); } 55% { transform:rotate(-14deg); } 75% { transform:rotate(9deg); } }
@keyframes eggGone { 0% { transform: scale(1.15, .85); } 40% { transform: scale(1.3); opacity:1; } 100% { transform: scale(1.8); opacity:0; } }
#hatch .flash { position:absolute; left:50%; top:45%; width:40px; height:40px; margin:-20px; border-radius:50%; background:#fff; opacity:0; pointer-events:none; box-shadow:0 0 80px 40px #fff; }
#hatch .flash.go { animation: flash .9s ease-out forwards; }
@keyframes flash { 0% { transform:scale(.2); opacity:1; } 60% { opacity:.95; } 100% { transform:scale(60); opacity:0; } }
#hatch .shell { position:absolute; width:35%; height:35%; opacity:0; pointer-events:none; }
#hatch .shell.go.l { animation: shellL 1s ease-out forwards; } #hatch .shell.go.r { animation: shellR 1s ease-out forwards; }
@keyframes shellL { 0% { opacity:1; transform: translate(-10%, 0); } 100% { opacity:0; transform: translate(-160%, 90%) rotate(-140deg); } }
@keyframes shellR { 0% { opacity:1; transform: translate(10%, 0); } 100% { opacity:0; transform: translate(160%, 90%) rotate(150deg); } }
#hatch .newpony { position:absolute; inset:0; display:grid; place-items:center; opacity:0; transform: scale(.1); }
#hatch .newpony.go { animation: ponyPop 1.1s var(--bounce) forwards; }
#hatch .newpony .us-pony { width:100%; height:100%; }
@keyframes ponyPop { 0% { opacity:1; transform: translateY(20%) scale(.1) rotate(-360deg); } 60% { transform: translateY(-8%) scale(1.15) rotate(10deg); opacity:1; } 80% { transform: scale(.95, 1.05); } 100% { opacity:1; transform: none; } }
#hatch .info { position:relative; text-align:center; min-height:150px; opacity:0; transform: translateY(30px); transition: all .5s var(--bounce); }
#hatch.reveal .info { opacity:1; transform:none; }
#hatch .info .nm { font-size:clamp(30px,6vw,50px); margin:8px 0; text-shadow:0 3px 0 #fff; }
#hatch .tapme { position:absolute; bottom:8%; left:0; right:0; text-align:center; font-size:30px; animation: eggIdle 1.2s infinite; }
#hatch.reveal .tapme { display:none; }
#hatch.r-legendary { background: radial-gradient(circle at 50% 45%, #fffbe6 0, #ffe9f7 35%, #d9c8ff 70%, #a68cff 100%); }
`;
function paintShop(el) {
  const S = US.state;
  $('#shopList', el).innerHTML = SHOP.map(it => {
    const poor = S.gems < it.cost;
    const odds = RAR.order.filter(r => it.odds[r]).map(r => `<i style="--c:${RAR.info[r].color}" title="${RAR.info[r].label}"></i>`).join('');
    return `<button class="item tap${poor ? ' poor' : ''}" data-buy="${it.id}" aria-label="${it.label}">${EGG(it.id)}<div><span class="lbl">${it.label}</span><span class="cost">${US.gemSVG('#ff6fae')}${it.cost}</span><span class="odds">${odds}</span><span class="need">${poor ? 'Need ' + (it.cost - S.gems) + ' more' : ''}</span></div></button>`;
  }).join('');
  el.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => buy(SHOP.find(s => s.id === b.dataset.buy), b));
}
US.addView({
  id: 'eggs', label: 'Eggs',
  say: () => `Magic eggs! You have ${US.state.gems} gems. Tap one!`,
  html: () => `<style>${CSS}</style><div class="wrap" style="min-height:calc(100vh - var(--bar) - 40px);display:flex;flex-direction:column;justify-content:center"><h2 class="head">Magic Eggs</h2><div class="shop" id="shopList"></div></div>`,
  onShow: el => paintShop(el),
});
US.on('gems', () => { if (US.current() === 'eggs') paintShop(US.views.eggs.el); });
US.on('award', () => { if (US.current() === 'eggs') setTimeout(() => paintShop(US.views.eggs.el), 800); });

function buy(it, btn) {
  const S = US.state;
  if (S.gems < it.cost) {
    btn.classList.remove('go'); btn.style.animation = 'none'; void btn.offsetWidth; btn.style.animation = 'wobble .5s';
    US.sfx('boop');
    US.say(`${it.label} needs ${it.cost} gems. You have ${S.gems}. Play games to get more gems!`);
    return;
  }
  if (it.kind === 'item' && !US.eggs.rollItem(it.odds)) { US.say('Wow! You have every single thing already!'); return; }
  US.spend(it.cost);
  if (it.kind === 'pony') hatch(it); else gift(it);
}

/* ---------- the hatch: wobble, crack, burst, pop, spin */
function overlay(rarity, inner) {
  const ov = document.createElement('div'); ov.id = 'hatch'; ov.className = 'r-' + rarity;
  const rayCol = { common: '#ffffffcc', rare: '#8fd0ff', epic: '#d49bff', legendary: '#ffd34d' }[rarity];
  ov.style.setProperty('--ray', rayCol);
  ov.style.setProperty('--rs', { common: .7, rare: .9, epic: 1.15, legendary: 1.5 }[rarity]);
  ov.innerHTML = `<style>${CSS}</style><div class="rays"></div><div class="flash"></div><div class="stage">${inner}</div><div class="info"></div><div class="tapme">Tap! Tap! Tap!</div>`;
  document.body.appendChild(ov);
  return ov;
}
function hatch(it) {
  const rarity = RAR.roll(it.odds);
  const pony = rollPony(rarity); pony.rarity = rarity;
  const ov = overlay(rarity, `<div class="egg idle tap" data-quiet>${EGG(it.id === 'wish' ? 'wish' : 'egg')}</div><div class="shell l">${EGG('egg')}</div><div class="shell r">${EGG('egg')}</div><div class="newpony"></div>`);
  const egg = $('.egg', ov);
  let k = 0, auto = 0, opened = false;
  US.say('Tap the egg! Tap tap tap!');
  US.sfx('magic');
  const crack = () => {
    if (opened) return;
    clearTimeout(auto);
    k++;
    egg.classList.remove('idle', 'wob', 'wob2'); void egg.offsetWidth;
    egg.classList.add(k >= 2 ? 'wob2' : 'wob', 'k' + Math.min(3, k));
    US.sfx('crack');
    if (k === 1) US.say('Ooh!'); if (k === 2) US.say('It is cracking!');
    if (k >= 3) { opened = true; setTimeout(open, 600); }
    else auto = setTimeout(crack, 2600);
  };
  egg.addEventListener('click', crack);
  auto = setTimeout(crack, 2800);
  function open() {
    US.sfx('hatch');
    egg.classList.add('gone');
    $('.flash', ov).classList.add('go');
    $$('.shell', ov).forEach(s => s.classList.add('go'));
    const np = $('.newpony', ov);
    np.appendChild(US.ponyEl(pony, { pose: 'stand', onTap: p => US.ponyHello(p) }));
    setTimeout(() => {
      np.classList.add('go'); ov.classList.add('reveal');
      const added = US.stable.add(pony);
      US.state.stats.hatched++; US.save();
      const lvl = rarity === 'legendary' ? 'huge' : rarity === 'epic' ? 'big' : rarity === 'rare' ? 'big' : 'small';
      const cols = rarity === 'legendary' ? ['#ffd34d', '#ff6fae', '#a46bff', '#5fb4ff', '#5fd6a0', '#fff'] : rarity === 'epic' ? ['#c27bff', '#ff8fd0', '#ffd34d', '#fff'] : rarity === 'rare' ? ['#6fc2ff', '#9ff0ff', '#fff', '#ffd34d'] : null;
      US.celebrate(lvl, { colors: cols });
      if (rarity === 'legendary') { setTimeout(() => US.celebrate('huge', { colors: cols }), 1300); setTimeout(() => US.sfx('sparkle'), 2200); }
      const pw = US.powers.get(pony.power);
      const wow = { common: 'Yay!', rare: 'Wow! A Rare pony!', epic: 'Amazing! An Epic pony!', legendary: 'WOW WOW WOW! A LEGENDARY pony!' }[rarity];
      const kt = US.pony.kindTip(pony), kn = kt.kind === 'Pony' ? 'a pony' : kt.kind === 'Alicorn' ? 'an alicorn' : 'a ' + kt.kind.toLowerCase();
      US.say(`${wow} Meet ${pony.name}! She is ${kn}! Her magic is ${pw.name}!`);
      $('.info', ov).innerHTML = `${RAR.badge(rarity)}<div class="nm">${esc(pony.name)}</div><div style="margin:2px 0 10px">${US.kindTipHTML ? US.kindTipHTML(pony) : ''}</div><div class="row"><button class="btn big" id="hPlay" data-say="Play with me!">${US.icon('heart')} Play</button><button class="btn big alt" id="hOk" data-say="Yay!">${US.icon('check')} Yay!</button></div>`;
      $('#hPlay', ov).onclick = () => { US.stable.setActive(added.id); close(); US.show('home'); };
      $('#hOk', ov).onclick = () => close();
    }, 380);
  }
  function close() { ov.remove(); if (US.current() === 'eggs') paintShop(US.views.eggs.el); }
}
const $$ = (s, r) => [...(r || document).querySelectorAll(s)];

/* ---------- gift: shake, lid pops, the item shown ON her pony */
function gift(it) {
  const item = rollItem(it.odds); if (!item) return;
  const rarity = item.rarity === 'common' ? 'rare' : item.rarity;
  const ov = overlay(rarity, `<div class="egg idle tap" data-quiet>${EGG('gift')}</div><div class="newpony"></div>`);
  const egg = $('.egg', ov);
  US.say('Tap the present!');
  let opened = false;
  const open = () => {
    if (opened) return; opened = true;
    egg.classList.remove('idle'); egg.classList.add('wob2'); US.sfx('crack');
    setTimeout(() => {
      egg.classList.add('gone'); $('.flash', ov).classList.add('go'); US.sfx('hatch');
      US.unlock(item.id); US.state.stats.gifts++; US.save();
      const base = US.stable.active() || US.pony.random();
      const show = US.clone(base);
      if (item.kind === 'acc') show.acc = [item.val]; else if (item.kind === 'maneColor') show.mane = [item.val, ...(base.mane || []).slice(0, 1)]; else show[item.kind] = item.val;
      if (item.kind === 'horn' && item.val !== 'none') show.horn = item.val;
      const np = $('.newpony', ov); np.appendChild(US.ponyEl(show, { pose: item.kind === 'wings' ? 'fly' : 'stand' }));
      setTimeout(() => {
        np.classList.add('go'); ov.classList.add('reveal');
        US.celebrate(rarity === 'legendary' ? 'huge' : 'big');
        US.say(`You got new ${item.label}! Try it in Make or Dress Up!`);
        $('.info', ov).innerHTML = `${RAR.badge(item.rarity)}<div class="nm">New ${esc(item.label)}!</div><div class="row"><button class="btn big alt" id="hOk" data-say="Yay!">${US.icon('check')} Yay!</button></div>`;
        $('#hOk', ov).onclick = () => { ov.remove(); if (US.current() === 'eggs') paintShop(US.views.eggs.el); };
      }, 350);
    }, 650);
  };
  egg.addEventListener('click', open);
  setTimeout(open, 3200);
}
US.eggs.hatch = it => hatch(it || SHOP[0]);
})();

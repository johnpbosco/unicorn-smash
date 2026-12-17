/* Unicorn Smash -- stable.js
   A cozy meadow by the barn where her ponies live: parallax clouds, swaying
   flowers, ponies that wander with a walk cycle, blink, and hop when tapped. */
(function () {
'use strict';
const US = window.US, $ = US.$, esc = US.esc, RAR = US.rarity;
let PAGE = 6;
let page = 0, raf = 0, actors = [], selected = null;

const CSS = `
#v-stable { padding-left:0; padding-right:0; padding-bottom:0; overflow:hidden; }
.meadow { position:absolute; inset:0; overflow:hidden; z-index:0; background: linear-gradient(180deg, #bfe6ff 0%, #e4f4ff 38%, #fff3fb 56%); }
.meadow .sun { position:absolute; right:7%; top:calc(var(--bar) + 2%); width:120px; height:120px; border-radius:50%; background: radial-gradient(circle, #fff7c2 0 45%, #ffe07a 46% 60%, #ffe07a00 61%); animation: sunPulse 5s ease-in-out infinite; }
@keyframes sunPulse { 50% { transform: scale(1.08) rotate(10deg); } }
.meadow .cloudL { position:absolute; left:0; width:200%; height:120px; will-change:transform; }
.meadow .cloudL svg { position:absolute; top:0; height:100%; width:auto; }
.meadow .cl1 { top:calc(var(--bar) + 1%); animation: drift 90s linear infinite; opacity:.95; }
.meadow .cl2 { top:calc(var(--bar) + 10%); animation: drift 55s linear infinite; height:90px; opacity:.8; }
.meadow .cl3 { top:calc(var(--bar) + 18%); animation: drift 140s linear infinite; height:70px; opacity:.6; }
@keyframes drift { from { transform: translateX(0); } to { transform: translateX(-50%); } }
.meadow .hills { position:absolute; left:0; right:0; bottom:44%; height:22%; }
.meadow .hills svg { width:100%; height:100%; }
.meadow .grass { position:absolute; left:0; right:0; bottom:0; height:48%; background: linear-gradient(180deg, #b6f0b0, #8fdc93 60%, #7fd18a); border-radius: 50% 50% 0 0 / 30px 30px 0 0; }
.meadow .barn { position:absolute; left:3%; bottom:41%; width:min(30vw, 34vh, 320px); }
.meadow .fence { position:absolute; right:0; bottom:44%; width:46%; height:60px; }
.meadow .flower { position:absolute; width:34px; height:52px; transform-origin:50% 100%; animation: sway 3.4s ease-in-out infinite; }
.meadow .flower svg { width:100%; height:100%; }
@keyframes sway { 0%,100% { transform: rotate(-7deg); } 50% { transform: rotate(7deg); } }
.meadow .bfly { position:absolute; width:36px; height:36px; animation: flyAbout 16s ease-in-out infinite; }
.meadow .bfly svg { width:100%; height:100%; animation: flapB .3s ease-in-out infinite alternate; transform-origin:50% 50%; }
@keyframes flapB { to { transform: scaleX(.35); } }
@keyframes flyAbout { 0% { transform: translate(0,0); } 25% { transform: translate(30vw,-6vh); } 50% { transform: translate(55vw,4vh); } 75% { transform: translate(20vw,10vh); } 100% { transform: translate(0,0); } }
.field { position:absolute; left:0; right:0; bottom:0; height:46%; }
.actor { position:absolute; left:0; top:0; will-change:transform; cursor:pointer; }
.actor .flip { transition: transform .35s var(--bounce); }
.actor .flip.l { transform: scaleX(-1); }
.actor .glow { position:absolute; left:15%; right:15%; bottom:2%; height:16%; border-radius:50%; background: radial-gradient(closest-side, var(--rg), transparent); opacity:.75; animation: glowP 2.4s ease-in-out infinite; }
.actor.r-common .glow { opacity:0; }
.actor.r-legendary .glow { background: radial-gradient(closest-side, #ffd34d, #ff8fd0aa 55%, transparent); opacity:.95; }
@keyframes glowP { 50% { transform: scale(1.15); opacity:1; } }
.actor .gemb { position:absolute; right:8%; top:8%; width:34px; height:34px; filter: drop-shadow(0 2px 2px #0002); }
.actor .crown { position:absolute; left:50%; top:-4%; width:46px; height:46px; margin-left:-23px; animation: crownB 1.6s ease-in-out infinite; }
@keyframes crownB { 50% { transform: translateY(-8px) rotate(6deg); } }
.actor .tag { position:absolute; left:50%; bottom:-6px; transform:translateX(-50%); background:#fff; border-radius:16px; padding:2px 12px; font-size:15px; white-space:nowrap; box-shadow:0 3px 0 #0001; }
.stable-ui { position:absolute; left:0; right:0; bottom:max(10px, env(safe-area-inset-bottom)); display:flex; justify-content:center; padding:0 12px; z-index:4; pointer-events:none; }
.stable-ui > * { pointer-events:auto; }
.pcard { background:#fff; border-radius:34px; box-shadow:var(--shadow); padding:12px 14px; display:flex; gap:12px; align-items:center; max-width:760px; width:100%; flex-wrap:wrap; justify-content:center; animation: popIn .45s var(--bounce) both; }
.pcard .who { display:flex; flex-direction:column; align-items:center; min-width:150px; }
.pcard .who b { font-size:24px; }
.pcard .pw { display:flex; align-items:center; gap:6px; font-size:18px; color:var(--ink-soft); }
.pcard .pw svg { width:30px; height:30px; }
.pager { position:absolute; top:50%; z-index:4; }
.pager.l { left:12px; } .pager.r { right:12px; }
.st-title { position:absolute; left:0; right:0; top:calc(var(--bar) - 2px); text-align:center; z-index:3; pointer-events:none; }
.st-title .head { margin:0; }
.st-count { display:inline-block; background:#fff; border-radius:20px; padding:2px 14px; font-size:18px; box-shadow:0 3px 0 #0001; }
`;
const CLOUD = `<svg viewBox="0 0 220 110"><g fill="#fff"><circle cx="70" cy="62" r="34"/><circle cx="112" cy="46" r="40"/><circle cx="152" cy="64" r="30"/><rect x="40" y="62" width="146" height="40" rx="20"/></g><path d="M86 40a30 30 0 0 1 40-14" stroke="#fff" stroke-width="0" fill="none"/><ellipse cx="112" cy="96" rx="70" ry="6" fill="#d8ecff" opacity=".6"/></svg>`;
/* a strip twice the screen wide holding the same clouds twice, so the drift loops seamlessly */
const cloudStrip = xs => xs.map(x => `<span style="position:absolute;left:${x / 2}%;top:0;height:100%">${CLOUD.replace('<svg ', '<svg style="height:100%;width:auto" ')}</span><span style="position:absolute;left:${50 + x / 2}%;top:0;height:100%">${CLOUD.replace('<svg ', '<svg style="height:100%;width:auto" ')}</span>`).join('');
const flower = (c) => `<svg viewBox="0 0 34 52"><path d="M17 52V20" stroke="#5cbf6c" stroke-width="3.5" stroke-linecap="round"/><path d="M17 38c-6-6-12-4-12 0 4 2 8 2 12 0z" fill="#6fd27f"/>${[0, 72, 144, 216, 288].map(r => `<ellipse cx="17" cy="9" rx="5" ry="7" fill="${c}" transform="rotate(${r} 17 16)"/>`).join('')}<circle cx="17" cy="16" r="4.5" fill="#ffe066"/></svg>`;
const BARN = `<svg viewBox="0 0 300 240"><path d="M30 110L150 30l120 80v120H30z" fill="#ff9fb6" stroke="#c94a7a" stroke-width="6" stroke-linejoin="round"/><path d="M14 118L150 22l136 96" fill="none" stroke="#fff" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/><path d="M14 118L150 22l136 96" fill="none" stroke="#c94a7a" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><rect x="100" y="140" width="100" height="90" rx="8" fill="#fff3d6" stroke="#c94a7a" stroke-width="6"/><path d="M100 140l100 90M200 140l-100 90" stroke="#ffb3c6" stroke-width="7"/><circle cx="150" cy="88" r="22" fill="#fff3d6" stroke="#c94a7a" stroke-width="6"/><path d="M150 80c-7-6-15 2-8 8l8 8 8-8c7-6-1-14-8-8z" fill="#ff6fae"/><rect x="44" y="140" width="40" height="36" rx="6" fill="#bfe6ff" stroke="#c94a7a" stroke-width="5"/><rect x="216" y="140" width="40" height="36" rx="6" fill="#bfe6ff" stroke="#c94a7a" stroke-width="5"/><path d="M40 230h220" stroke="#c94a7a" stroke-width="6"/></svg>`;
const FENCE = `<svg viewBox="0 0 400 60" preserveAspectRatio="none">${Array.from({ length: 9 }, (_, i) => `<rect x="${i * 48 + 6}" y="6" width="14" height="54" rx="6" fill="#fff" stroke="#e7c9e8" stroke-width="2"/>`).join('')}<rect x="0" y="18" width="400" height="10" rx="5" fill="#fff" stroke="#e7c9e8" stroke-width="2"/><rect x="0" y="38" width="400" height="10" rx="5" fill="#fff" stroke="#e7c9e8" stroke-width="2"/></svg>`;
const HILLS = `<svg viewBox="0 0 400 100" preserveAspectRatio="none"><path d="M0 70 Q60 20 130 55 T260 45 T400 50 V100 H0Z" fill="#cdf3c8"/><path d="M0 85 Q90 45 190 75 T400 70 V100 H0Z" fill="#b2eaae"/></svg>`;
const BFLY = c => `<svg viewBox="0 0 24 24"><path d="M12 11C9 4 2.5 3 2.5 7.5S7 13 12 12.5M12 11c3-7 9.5-8 9.5-3.5S17 13 12 12.5" fill="${c}"/><path d="M12 12.5c-4 0-7.5 2-6.5 5s4.5 1.6 6.5-3.5c2 5.1 5.5 6.5 6.5 3.5s-2.5-5-6.5-5z" fill="#fff"/></svg>`;
const CROWN = `<svg viewBox="0 0 40 40"><path d="M6 30L4 10l9 8 7-12 7 12 9-8-2 20z" fill="#ffd34d" stroke="#e0a21a" stroke-width="2.5" stroke-linejoin="round"/><circle cx="20" cy="24" r="3" fill="#ff6fae"/></svg>`;

function sceneHTML() {
  const fl = ['#ff8fc8', '#ffd34d', '#b9a0ff', '#7fd0ff', '#ffffff', '#ff9a3c'];
  let flowers = '';
  for (let i = 0; i < 14; i++) flowers += `<div class="flower" style="left:${(3 + i * 7 + (i % 3) * 2) % 98}%;bottom:${(4 + (i * 13) % 36)}%;animation-delay:${(-i * .37).toFixed(2)}s;scale:${(.8 + (i % 4) * .12).toFixed(2)}">${flower(fl[i % fl.length])}</div>`;
  return `<style>${CSS}</style><div class="meadow">
    <div class="sun"></div>
    <div class="cloudL cl3">${cloudStrip([10, 55, 85])}</div>
    <div class="cloudL cl1">${cloudStrip([0, 40, 72])}</div>
    <div class="cloudL cl2">${cloudStrip([22, 62])}</div>
    <div class="hills">${HILLS}</div>
    <div class="fence">${FENCE}</div>
    <div class="grass"></div>
    <div class="barn">${BARN}</div>
    ${flowers}
    <div class="bfly" style="left:10%;top:40%">${BFLY('#ff8fc8')}</div>
    <div class="bfly" style="left:40%;top:30%;animation-delay:-7s;animation-duration:21s">${BFLY('#b9a0ff')}</div>
    <div class="field" id="field"></div>
  </div>
  <div class="st-title"><h2 class="head">My Stable</h2><span class="st-count" id="stCount"></span></div>
  <button class="round pager l" id="pgL" data-say="Back" aria-label="Back"><svg viewBox="0 0 40 40"><path d="M25 8L13 20l12 12" fill="none" stroke="#a46bff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
  <button class="round pager r" id="pgR" data-say="More friends" aria-label="More"><svg viewBox="0 0 40 40"><path d="M15 8l12 12-12 12" fill="none" stroke="#a46bff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
  <div class="stable-ui" id="stUI"></div>`;
}

/* ---------- actors */
function placeActors(el) {
  const field = $('#field', el); field.innerHTML = '';
  actors = [];
  PAGE = innerWidth < 600 ? 4 : 6;
  const list = US.stable.list();
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  page = Math.min(page, pages - 1);
  $('#pgL', el).style.display = pages > 1 ? '' : 'none';
  $('#pgR', el).style.display = pages > 1 ? '' : 'none';
  $('#stCount', el).textContent = list.length + (list.length === 1 ? ' pony' : ' ponies');
  const show = list.slice(page * PAGE, page * PAGE + PAGE);
  const W = field.clientWidth || innerWidth, H = field.clientHeight || innerHeight * .46;
  show.forEach((p, i) => {
    const lane = i % 3, size = Math.round(Math.min(W / 2.7, H * .7) * (0.8 + lane * .1));
    const a = { p, size, x: (W - size) * ((i + .5) / Math.max(1, show.length)), y: H * (.0 + lane * .14) - size * .05, dir: Math.random() < .5 ? 1 : -1, state: 'idle', until: performance.now() + 800 + Math.random() * 2500, tx: 0, speed: 38 + Math.random() * 20, pose: 'stand' };
    const node = document.createElement('div');
    node.className = 'actor r-' + (p.rarity || 'common'); node.style.width = node.style.height = size + 'px'; node.style.zIndex = 10 + lane;
    node.innerHTML = `<div class="glow"></div><div class="hop"><div class="flip${a.dir < 0 ? ' l' : ''}">${US.pony.svg(p, { pose: 'stand', animated: true, size })}</div></div>${p.id === US.state.active ? `<div class="crown">${CROWN}</div>` : ''}${p.rarity && p.rarity !== 'common' ? `<div class="gemb">${US.gemSVG(RAR.info[p.rarity].color, 1)}</div>` : ''}<div class="tag">${esc(p.name.split(' ')[0])}</div>`;
    node.querySelector('svg.us-pony').style.setProperty('--blink', (-Math.random() * 5).toFixed(2) + 's');
    node.addEventListener('click', e => { e.stopPropagation(); tapActor(a); });
    field.appendChild(node);
    a.node = node; a.flip = node.querySelector('.flip'); a.hop = node.querySelector('.hop');
    actors.push(a);
  });
  if (!list.length) field.innerHTML = `<div style="position:absolute;left:0;right:0;top:20%;text-align:center"><button class="btn big" onclick="US.show('make')" data-say="Make a pony!">Make a pony!</button></div>`;
}
function setPose(a, pose) {
  if (a.pose === pose) return; a.pose = pose;
  a.flip.innerHTML = US.pony.svg(a.p, { pose, animated: true, size: a.size });
}
function loop(now) {
  const field = $('#field'); if (!field) return;
  const W = field.clientWidth;
  const dt = Math.min(.05, (now - (loop.t || now)) / 1000); loop.t = now;
  actors.forEach(a => {
    if (a.state === 'idle' && now > a.until && a !== selected) {
      a.state = 'walk'; a.tx = Math.max(0, Math.min(W - a.size, a.x + (Math.random() - .5) * W * .7));
      a.dir = a.tx > a.x ? 1 : -1; a.flip.classList.toggle('l', a.dir < 0); setPose(a, 'walk');
    }
    if (a.state === 'walk') {
      const step = a.speed * dt * a.dir; a.x += step;
      if ((a.dir > 0 && a.x >= a.tx) || (a.dir < 0 && a.x <= a.tx) || a === selected) { a.state = 'idle'; a.until = now + 2000 + Math.random() * 4000; setPose(a, 'stand'); }
    }
    a.node.style.transform = `translate3d(${a.x.toFixed(1)}px, ${a.y.toFixed(1)}px, 0)`;
  });
  raf = requestAnimationFrame(loop);
}
function tapActor(a) {
  selected = a;
  if (a.state === 'walk') { a.state = 'idle'; setPose(a, 'stand'); }
  a.until = performance.now() + 5000;
  US.hop(a.hop);
  US.ponyHello(a.p);
  showCard(a.p);
}
const TIPI = {
  horn: '<svg viewBox="0 0 40 40"><path d="M14 36L28 4l2 33z" fill="#fff4b8" stroke="#d9a21a" stroke-width="2.4" stroke-linejoin="round"/><path d="M17 30l11-3M19 23l9-3M22 16l7-2" stroke="#d9a21a" stroke-width="2"/></svg>',
  wings: '<svg viewBox="0 0 40 40"><path d="M34 30C33 16 24 6 6 6Q2 10 8 12Q2 16 10 17Q5 22 13 22Q10 28 18 27Q18 32 34 30z" fill="#fff" stroke="#8f6bff" stroke-width="2.4" stroke-linejoin="round"/></svg>',
};
US.kindTipHTML = (p, id) => {
  const t = US.pony.kindTip(p), ic = (t.add.length ? t.add : ['horn', 'wings']).map(k => TIPI[k]).join('');
  return `<button class="kindtip"${id ? ` id="${id}"` : ''} data-say="${t.say}"><span class="ki">${ic}</span><span class="kk">${t.kind}</span>${t.short}</button>`;
};
function showCard(p) {
  const ui = $('#stUI'); if (!ui) return;
  const pw = US.powers.get(p.power), isActive = p.id === US.state.active;
  ui.innerHTML = `<div class="pcard">
    <div class="who"><b>${esc(p.name)}</b><span class="pw">${US.emblem(p.power, 30)} ${esc(pw.name)}</span>${RAR.badge(p.rarity || 'common')}</div>
    <button class="btn${isActive ? ' white' : ''}" id="cPick" data-say="${isActive ? 'This is your pony!' : 'Pick me!'}">${US.icon('heart')} ${isActive ? 'My pony' : 'Pick me'}</button>
    <button class="btn alt" id="cDress" data-say="Dress up!">${US.icon('pencil')} Dress up</button>
    ${US.kindTipHTML(p, 'cTip')}
    <button class="round" id="cX" data-say="Close" aria-label="Close">${US.icon('close')}</button></div>`;
  $('#cPick').onclick = () => { if (US.state.active !== p.id) { US.stable.setActive(p.id); US.sfx('chime'); US.say(`Yay! ${p.name} will play with you!`); US.burst($('#cPick')); placeActors(US.views.stable.el); showCard(p); } };
  $('#cDress').onclick = () => US.show('make', { edit: p.id });
  // the tip speaks itself (data-say); for a pony that can still change, it also opens Dress Up
  $('#cTip').onclick = () => { if (US.pony.kindTip(p).add.length) setTimeout(() => US.show('make', { edit: p.id }), 2600); };
  $('#cX').onclick = () => { ui.innerHTML = ''; selected = null; };
}

US.addView({
  id: 'stable', label: 'Stable',
  say: () => { const n = US.state.ponies.length; if (!n) return 'Your stable is empty. Make a pony!';
    const tip = (US.state.stats.stableVisits = (US.state.stats.stableVisits || 0) + 1) % 3 === 1 ? ' Tip! Add a horn or wings in Dress Up!' : '';
    return `Welcome to your stable! You have ${n} ${n === 1 ? 'pony' : 'ponies'}. Tap a pony to say hi!${tip}`; },
  html: sceneHTML,
  onShow: el => {
    selected = null;
    $('#pgL', el).onclick = () => { const pages = Math.ceil(US.stable.list().length / PAGE); page = (page - 1 + pages) % pages; placeActors(el); US.sfx('whoosh'); };
    $('#pgR', el).onclick = () => { const pages = Math.ceil(US.stable.list().length / PAGE); page = (page + 1) % pages; placeActors(el); US.sfx('whoosh'); };
    requestAnimationFrame(() => { placeActors(el); cancelAnimationFrame(raf); loop.t = 0; raf = requestAnimationFrame(loop); });
  },
  onHide: () => { cancelAnimationFrame(raf); actors = []; },
});
window.addEventListener('resize', () => { if (US.current() === 'stable') placeActors(US.views.stable.el); });
})();

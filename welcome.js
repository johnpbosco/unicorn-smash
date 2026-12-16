/* Unicorn Smash -- welcome.js
   First time: tap to start (unlocks sound on iPad), pick a free Rare starter
   or make one, then learn about gems and get a few to begin. */
(function () {
'use strict';
const US = window.US, $ = US.$, esc = US.esc;
const START_GEMS = 30;
let step = 'start', chosen = null;

const CSS = `
#v-welcome { text-align:center; }
.wl { max-width:1100px; margin:0 auto; min-height:calc(100vh - var(--bar) - 40px); display:flex; flex-direction:column; justify-content:center; align-items:center; }
.wl > * { width:100%; } .wl > .btn { width:auto; }
.wl .hero { width:min(50vh,82vw); height:min(50vh,82vw); margin:0 auto; }
.wl .hero .us-pony { width:100%; height:100%; }
.starters { display:grid; grid-template-columns:repeat(3,1fr); gap:16px; margin:10px 0 18px; }
.starter { background:var(--card); border-radius:36px; box-shadow:var(--shadow); padding:8px 8px 16px; display:flex; flex-direction:column; align-items:center; gap:8px; transition: transform .3s var(--bounce); }
.starter .pv { width:100%; aspect-ratio:1; }
.starter .pv .us-pony { width:100%; height:100%; }
.starter .txt { display:flex; flex-direction:column; align-items:center; gap:8px; }
.starter b { font-size:clamp(20px,2.4vh,30px); }
.starter.on { box-shadow: 0 0 0 6px var(--pink), var(--shadow); transform: translateY(-6px); }
.bigGem { width:min(30vh,50vw); height:min(30vh,50vw); margin:0 auto; animation: gemSpin 3s ease-in-out infinite; }
.bigGem svg { width:100%; height:100%; filter: drop-shadow(0 10px 18px #ff6fae66); }
@keyframes gemSpin { 0%,100% { transform: rotate(-8deg) scale(1); } 50% { transform: rotate(8deg) scale(1.08) translateY(-10px); } }
.eggLine { display:flex; align-items:center; justify-content:center; gap:16px; font-size:46px; margin:10px 0 24px; }
.eggLine > span:not(:nth-child(2)) { width:min(16vh,120px) !important; height:min(16vh,120px) !important; } .eggLine svg { width:100%; height:100%; }
@media (max-width:640px) { .starters { grid-template-columns:1fr; } .starter { flex-direction:row; padding:6px 14px; } .starter .pv { width:44%; } .starter .txt { flex:1; display:flex; flex-direction:column; gap:8px; align-items:center; } }
`;
function render(el) {
  let h = `<style>${CSS}</style><div class="wl">`;
  if (step === 'start') {
    h += `<h1 class="title" style="margin-top:2vh">Unicorn<br>Smash</h1><div class="hero" id="wlHero"></div>
      <button class="btn big" id="wlGo" style="min-width:260px">${US.icon('heart')} Start!</button>`;
  } else if (step === 'pick') {
    h += `<h2 class="head">Pick a friend!</h2><div class="starters">${US.specials.starters.map((id, i) => { const s = US.specials.get(id); return `<div class="starter" data-i="${i}"><div class="pv" data-pv="${i}"></div><div class="txt"><b>${esc(s.name)}</b><button class="btn" data-pick="${i}" data-say="Pick ${esc(s.name)}!">${US.icon('heart')} Pick</button></div></div>`; }).join('')}</div>
      <button class="btn big alt" id="wlMake" data-say="Make my own pony!">${US.icon('pencil')} Make my own</button>`;
  } else if (step === 'gems') {
    h += `<h2 class="head">Gems!</h2><div class="bigGem">${US.gemSVG('#ff6fae')}</div>
      <div class="eggLine"><span style="width:110px;height:110px">${US.gemSVG('#a46bff')}</span><span>=</span><span style="width:110px;height:110px">${US.homeArt.eggs}</span></div>
      <button class="btn big mint" id="wlDone" data-say="Let's go!">${US.icon('check')} Let's go!</button>`;
  }
  el.innerHTML = h + '</div>';
  if (step === 'start') {
    const hero = $('#wlHero', el); const p = US.specials.get('stella');
    hero.appendChild(US.ponyEl(p, { onTap: () => US.say('Hi! Tap Start!') }));
    $('#wlGo', el).onclick = () => { US.sfx('magic'); step = 'pick'; render(el); US.say('Hi! Welcome to Unicorn Smash! Pick your first pony friend! Tap a pony to say hi.'); };
  } else if (step === 'pick') {
    US.specials.starters.forEach((id, i) => {
      const s = US.specials.get(id);
      $(`[data-pv="${i}"]`, el).appendChild(US.ponyEl(s, { onTap: p => { US.ponyHello(p); select(el, i); } }));
    });
    el.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => choose(el, +b.dataset.pick));
    $('#wlMake', el).onclick = () => US.show('make', { starter: true });
  } else if (step === 'gems') {
    $('#wlDone', el).onclick = finish;
  }
}
function select(el, i) { el.querySelectorAll('.starter').forEach(s => s.classList.toggle('on', +s.dataset.i === i)); }
function choose(el, i) {
  const s = US.clone(US.specials.get(US.specials.starters[i]));
  chosen = US.stable.add(s, { makeActive: true });
  select(el, i);
  US.celebrate('big');
  US.say(`Yay! ${chosen.name} is your friend!`);
  setTimeout(() => gemsStep(), 2200);
}
function gemsStep() {
  step = 'gems';
  US.show('welcome', { quiet: true });
  US.award({ gems: START_GEMS });
  setTimeout(() => US.say(`Here are ${START_GEMS} gems! Play games to get more gems. Use gems to hatch magic eggs and get new ponies!`), 900);
}
function finish() {
  US.state.welcomed = true; US.save();
  step = 'start';
  US.show('home');
}
US.on('starter:made', p => { chosen = p; gemsStep(); });

US.addView({
  id: 'welcome', label: 'Welcome',
  html: '',
  onShow: el => { if (US.state.welcomed) step = 'start'; render(el); },
});
US.welcome = { restart: () => { step = 'start'; US.show('welcome', { quiet: true }); } };
})();

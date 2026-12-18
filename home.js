/* Unicorn Smash -- home.js
   Home screen, the "Coming soon" placeholders for game modules, and the
   grown-up corner (hold for 3 seconds). */
(function () {
'use strict';
const US = window.US, $ = US.$, esc = US.esc;

/* ---------- picture icons for the home tiles (our own simple drawings) */
const ART = {
  stable: `<svg viewBox="0 0 100 100"><path d="M8 92h84" stroke="#7bd88f" stroke-width="8" stroke-linecap="round"/><path d="M14 46L50 14l36 32v44H14z" fill="#ff9fb6" stroke="#c94a7a" stroke-width="4" stroke-linejoin="round"/><path d="M6 50L50 10l44 40" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path d="M6 50L50 10l44 40" fill="none" stroke="#c94a7a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><rect x="34" y="56" width="32" height="34" rx="4" fill="#fff3d6" stroke="#c94a7a" stroke-width="4"/><path d="M34 56l32 34M66 56L34 90" stroke="#ffb3c6" stroke-width="4"/><circle cx="50" cy="36" r="8" fill="#fff3d6" stroke="#c94a7a" stroke-width="4"/><path d="M50 32c-3.5-2.6-6 1-3.4 3.4L50 39l3.4-3.6C56 33 53.5 29.4 50 32z" fill="#ff6fae"/></svg>`,
  make: `<svg viewBox="0 0 100 100"><path d="M22 84L64 42" stroke="#a46bff" stroke-width="12" stroke-linecap="round"/><path d="M22 84L64 42" stroke="#d9c8ff" stroke-width="5" stroke-linecap="round"/><path d="M70 10l6 14 15 2-11 10 3 15-13-8-13 8 3-15-11-10 15-2z" fill="#ffd34d" stroke="#e0a21a" stroke-width="3.5" stroke-linejoin="round"/><path d="M22 30q0-8 8-8-8 0-8-8 0 8-8 8 8 0 8 8z" fill="#ff8fc8"/><path d="M84 66q0-6 6-6-6 0-6-6 0 6-6 6 6 0 6 6z" fill="#7fd0ff"/><path d="M40 20q0-4 4-4-4 0-4-4 0 4-4 4 4 0 4 4z" fill="#a46bff"/></svg>`,
  eggs: `<svg viewBox="0 0 100 100"><ellipse cx="50" cy="90" rx="30" ry="5" fill="#a46bff" opacity=".2"/><path d="M50 8C30 8 18 40 18 58c0 18 14 30 32 30s32-12 32-30C82 40 70 8 50 8z" fill="#fff0fa" stroke="#d68ad6" stroke-width="4"/><path d="M20 52q10-8 20 0t20 0 20 0" fill="none" stroke="#ff8fc8" stroke-width="6" stroke-linecap="round"/><circle cx="38" cy="32" r="5" fill="#9fd8ff"/><circle cx="62" cy="38" r="6" fill="#fff07a"/><circle cx="50" cy="72" r="6" fill="#b9a0ff"/><circle cx="30" cy="68" r="4" fill="#9ff0cf"/><circle cx="70" cy="66" r="4" fill="#ffc9a8"/><ellipse cx="38" cy="22" rx="6" ry="3.5" fill="#fff" transform="rotate(-35 38 22)"/></svg>`,
  music: `<svg viewBox="0 0 100 100"><path d="M36 74V24l44-10v50" fill="none" stroke="#a46bff" stroke-width="7" stroke-linejoin="round"/><path d="M36 36l44-10" stroke="#ff6fae" stroke-width="7"/><ellipse cx="26" cy="76" rx="13" ry="10" fill="#ff6fae" stroke="#c94a7a" stroke-width="3"/><ellipse cx="70" cy="66" rx="13" ry="10" fill="#7fd0ff" stroke="#2a80d6" stroke-width="3"/><path d="M14 30q0-6 6-6-6 0-6-6 0 6-6 6 6 0 6 6z" fill="#ffd34d"/><path d="M90 86q0-5 5-5-5 0-5-5 0 5-5 5 5 0 5 5z" fill="#ffd34d"/></svg>`,
  color: `<svg viewBox="0 0 100 100"><path d="M50 10C26 10 8 28 8 48c0 18 14 26 24 22 8-3 12 2 10 10-2 8 6 12 14 10 22-4 36-20 36-40C92 28 74 10 50 10z" fill="#fff6e8" stroke="#d6a26a" stroke-width="4"/><circle cx="30" cy="40" r="8" fill="#ff6fae"/><circle cx="48" cy="26" r="8" fill="#ffd34d"/><circle cx="68" cy="30" r="8" fill="#5fd6a0"/><circle cx="76" cy="50" r="8" fill="#5fb4ff"/><circle cx="64" cy="68" r="8" fill="#a46bff"/></svg>`,
  battle: `<svg viewBox="0 0 100 100"><path d="M50 6l10 24 26-6-14 22 20 16-26 4 2 26-18-18-18 18 2-26-26-4 20-16-14-22 26 6z" fill="#ffd34d" stroke="#e0a21a" stroke-width="4" stroke-linejoin="round"/><path d="M50 30c-9-7-20 2-12 12l12 12 12-12c8-10-3-19-12-12z" fill="#ff6fae" stroke="#fff" stroke-width="3"/></svg>`,
  ponyword: `<svg viewBox="0 0 100 100"><g font-family="Lilita One, Arial Rounded MT Bold, sans-serif" font-size="24" text-anchor="middle" fill="#fff"><rect x="4" y="34" width="28" height="30" rx="7" fill="#3cc88e"/><text x="18" y="58">C</text><rect x="36" y="34" width="28" height="30" rx="7" fill="#ffbf2e"/><text x="50" y="58">A</text><rect x="68" y="34" width="28" height="30" rx="7" fill="#b4aac4"/><text x="82" y="58">T</text></g><g fill="none" stroke="#e7dcf5" stroke-width="3"><rect x="5.5" y="70" width="25" height="25" rx="6"/><rect x="37.5" y="70" width="25" height="25" rx="6"/><rect x="69.5" y="70" width="25" height="25" rx="6"/></g><path d="M50 4l4.5 9 10 1.3-7.3 7 1.8 9.8L50 26.4l-9 4.7 1.8-9.8-7.3-7 10-1.3z" fill="#ffd34d" stroke="#e0a21a" stroke-width="2.5" stroke-linejoin="round"/></svg>`,
  search: `<svg viewBox="0 0 100 100"><rect x="6" y="6" width="74" height="74" rx="14" fill="#fff" stroke="#c9b6ff" stroke-width="4"/><path d="M20 22L66 64" stroke="#ff9fcc" stroke-width="15" stroke-linecap="round" opacity=".75"/><path d="M20 66h46" stroke="#9fd8ff" stroke-width="15" stroke-linecap="round" opacity=".8"/><g font-family="Lilita One, Arial Rounded MT Bold, sans-serif" font-size="15" text-anchor="middle" fill="#5a3a86"><text x="20" y="27">S</text><text x="43" y="27">K</text><text x="66" y="27">B</text><text x="20" y="49">O</text><text x="43" y="49">U</text><text x="66" y="49">M</text><text x="20" y="71">S</text><text x="43" y="71">U</text><text x="66" y="71">N</text></g><circle cx="74" cy="74" r="15" fill="#fff8" stroke="#a46bff" stroke-width="6"/><path d="M85 85l9 9" stroke="#a46bff" stroke-width="8" stroke-linecap="round"/></svg>`,
  letters: `<svg viewBox="0 0 100 100"><rect x="8" y="40" width="40" height="44" rx="12" fill="#fff3fa" stroke="#ff9fcc" stroke-width="4"/><text x="28" y="74" font-family="Lilita One, Arial Rounded MT Bold, sans-serif" font-size="34" text-anchor="middle" fill="#a046d6">b</text><rect x="52" y="22" width="40" height="44" rx="12" fill="#fff3fa" stroke="#9fd8ff" stroke-width="4" transform="rotate(8 72 44)"/><text x="72" y="56" font-family="Lilita One, Arial Rounded MT Bold, sans-serif" font-size="34" text-anchor="middle" fill="#ff6fae" transform="rotate(8 72 44)">a</text><path d="M14 10q6 6 0 12M22 6q10 10 0 20" fill="none" stroke="#a46bff" stroke-width="4" stroke-linecap="round"/><path d="M70 92c-7-4.6-9-8-7-11 1.7-2.4 5-1.9 7 .8 2-2.7 5.3-3.2 7-.8 2 3 0 6.4-7 11z" fill="#ff6fae"/></svg>`,
};
US.homeArt = ART;

const TILES = [
  { id: 'stable', label: 'Stable', say: 'Stable! Visit your ponies!', tb: 'linear-gradient(160deg,#ffe0ec,#fff)' },
  { id: 'make', label: 'Make', say: 'Make a new pony!', tb: 'linear-gradient(160deg,#efe2ff,#fff)' },
  { id: 'eggs', label: 'Eggs', say: 'Magic eggs!', tb: 'linear-gradient(160deg,#fff3c4,#fff)' },
  { id: 'run', label: 'Run', say: 'Run!', tb: 'linear-gradient(160deg,#dff3ff,#fff)', pony: 'run' },
  { id: 'music', label: 'Music', say: 'Music!', tb: 'linear-gradient(160deg,#ffe3f7,#fff)' },
  { id: 'color', label: 'Color', say: 'Color!', tb: 'linear-gradient(160deg,#e2fff0,#fff)' },
  { id: 'battle', label: 'Battle', say: 'Magic battle!', tb: 'linear-gradient(160deg,#fff0e0,#fff)', pony: 'cast' },
  { id: 'ponyword', label: 'Pony Word', say: 'Pony Word! Guess the secret word!', tb: 'linear-gradient(160deg,#e4ffe9,#fff)' },
  { id: 'wsearch', label: 'Word Search', say: 'Word Search! Find the hidden words!', tb: 'linear-gradient(160deg,#e3eeff,#fff)', art: 'search' },
  { id: 'letters', label: 'Sounds', say: 'Letter sounds! Feed your pony!', tb: 'linear-gradient(160deg,#fff0f7,#fff)' },
];
US.GAME_VIEWS = ['run', 'music', 'color', 'battle', 'ponyword', 'wsearch', 'letters'];

function homeHTML() {
  return `<div class="wrap home-layout">
    <div class="home-left">
      <h1 class="title logo" aria-label="Unicorn Smash"><span class="lw w1" data-t="Unicorn"><b>Unicorn</b></span><span class="lw w2" data-t="Smash"><b>Smash</b></span><i class="ls s1"></i><i class="ls s2"></i><i class="ls s3"></i></h1>
      <div class="home-top"><div class="home-pony" id="homePony"></div></div>
    </div>
    <div class="tiles">${TILES.map((t, i) => `<button class="tile${i < 1 ? '' : ''}" data-go="${t.id}" data-say="${esc(t.say)}" style="--tb:${t.tb}" aria-label="${t.label}"><div class="ic">${t.pony ? '' : ART[t.art || t.id]}</div><span>${t.label}</span>${US.views[t.id] && US.views[t.id].placeholder ? '<span class="soon">SOON</span>' : ''}</button>`).join('')}
      <button class="tile" id="grownBtn" aria-label="Grown-ups" style="font-size:20px;color:#8b6bb5;--tb:linear-gradient(160deg,#f3eefa,#fff)"><div class="ring"></div><span style="width:56px;height:56px;opacity:.7">${US.icon("gear")}</span><span>Grown-ups</span></button>
    </div></div>`;
}
function paintHomePony(el) {
  const host = $('#homePony', el); if (!host) return;
  const p = US.stable.active();
  host.innerHTML = '';
  if (!p) return;
  const node = US.ponyEl(p, { onTap: pp => US.ponyHello(pp) });
  host.appendChild(node);
  const nm = document.createElement('div'); nm.className = 'nm'; nm.textContent = p.name; host.appendChild(nm);
  // mini ponies on the Run and Battle tiles
  el.querySelectorAll('.tile[data-go]').forEach(b => {
    const t = TILES.find(x => x.id === b.dataset.go);
    if (t && t.pony) b.querySelector('.ic').innerHTML = US.pony.svg(p, { pose: t.pony, frame: 2, size: 96, aura: false, shadow: false });
  });
}
US.addView({
  id: 'home', label: 'Home', html: homeHTML,
  say: () => { const p = US.stable.active(); return p ? `Hi! Let's play with ${p.name}! What do you want to do?` : 'Hi! What do you want to do?'; },
  onShow: el => {
    paintHomePony(el);
    el.querySelectorAll('[data-go]').forEach(b => b.onclick = () => US.show(b.dataset.go));
    grownHold($('#grownBtn', el));
  },
});
US.on('active', () => { if (US.current() === 'home') paintHomePony(US.views.home.el); });

/* ---------- placeholders for the next modules */
function placeholder(id, label, line) {
  return {
    id, label, placeholder: true,
    say: line,
    html: () => {
      const p = US.stable.active();
      return `<div class="soon-wrap"><h2 class="head">${esc(label)}</h2><div id="soonPony"></div><div class="soon-bubble">Coming soon!</div><div class="row" style="margin-top:26px"><button class="btn big" data-say="Home" onclick="US.show('home')">${US.icon('home')} Home</button></div></div>`;
    },
    onShow: el => {
      const p = US.stable.active(); const host = $('#soonPony', el);
      if (p && host) host.appendChild(US.ponyEl(p, { pose: id === 'run' ? 'walk' : id === 'battle' ? 'cast' : 'stand', onTap: pp => US.say(`${pp.name} says: ${label} is coming soon!`) }));
    },
  };
}
US.on('boot', () => {
  [['run', 'Run', 'Run is coming soon! Your pony is getting ready!'], ['music', 'Music', 'Music is coming soon!'], ['color', 'Color', 'Coloring is coming soon!'], ['battle', 'Battle', 'Magic battle is coming soon!']]
    .forEach(([id, label, line]) => { if (!US.views[id]) US.addView(placeholder(id, label, line)); });
});

/* ---------- the grown-up corner: hold for 3 seconds */
function grownHold(btn) {
  if (!btn) return;
  let t0 = 0, raf = 0, done = false;
  const ring = btn.querySelector('.ring');
  const stop = () => { cancelAnimationFrame(raf); t0 = 0; if (ring) ring.style.setProperty('--p', 0); };
  const tick = () => {
    const p = Math.min(1, (performance.now() - t0) / 3000);
    if (ring) ring.style.setProperty('--p', p.toFixed(3));
    if (p >= 1) { stop(); done = true; openGrown(); return; }
    raf = requestAnimationFrame(tick);
  };
  btn.addEventListener('pointerdown', e => { e.preventDefault(); done = false; t0 = performance.now(); raf = requestAnimationFrame(tick); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => btn.addEventListener(ev, () => { if (t0 && !done) US.say('This is for grown-ups. Hold for three seconds.'); stop(); }));
  btn.addEventListener('contextmenu', e => e.preventDefault());
}
function openGrown() {
  const S = US.state, M = US.music.track;
  US.sfx('chime');
  US.sheet(`<div class="gu">
    <h3>Grown-up corner</h3>
    <div class="line"><span>Voice (read everything aloud)</span><button class="tog${S.settings.voice ? ' on' : ''}" id="gVoice" aria-label="Voice"></button></div>
    <div class="line"><span>Sound effects</span><button class="tog${S.settings.sound ? ' on' : ''}" id="gSound" aria-label="Sound"></button></div>
    <div class="line"><span>Music volume</span><input type="range" min="0" max="1" step="0.05" value="${S.settings.music}" id="gMusic" aria-label="Music volume"></div>
    <div class="line"><span>Gems: <b>${S.gems}</b> &nbsp; Ponies: <b>${S.ponies.length}</b> &nbsp; Items: <b>${S.unlocked.length}</b></span><button class="btn sun" id="gGems">+50 gems</button></div>
    <div class="line"><span>Backup to a file</span><button class="btn sky" id="gBackup">Save backup</button></div>
    <div class="line"><span>Restore from a file</span><label class="btn alt" style="position:relative">Open backup<input type="file" id="gRestore" accept=".json,application/json" style="position:absolute;inset:0;opacity:0"></label></div>
    <div class="line"><span>Start over (removes all ponies and gems)</span><button class="btn" id="gReset">Hold to reset</button></div>
    <p class="small">Music: "${esc(M.title)}" by ${esc(M.artist)} (<a href="${M.url}" target="_blank" rel="noopener">incompetech.com</a>), licensed under <a href="${M.licenseUrl}" target="_blank" rel="noopener">${esc(M.license)}</a>. Sound effects, ponies and art are made in the app.<br>Everything is saved on this device only. Unicorn Smash works offline once loaded; add it to the Home Screen from the Share menu.</p>
  </div>`, (root, close) => {
    const tog = (id, key, after) => { const b = $(id, root); b.onclick = () => { S.settings[key] = !S.settings[key]; b.classList.toggle('on', S.settings[key]); US.save(); after && after(); }; };
    tog('#gVoice', 'voice', () => { const vb = $('#voiceBtn'); vb && vb.classList.toggle('off', !S.settings.voice); if (S.settings.voice) US.say('Voice on!'); else US.hush(); });
    tog('#gSound', 'sound', () => S.settings.sound && US.sfx('chime'));
    $('#gMusic', root).oninput = e => US.music.setVolume(+e.target.value);
    $('#gGems', root).onclick = () => { US.award({ gems: 50 }); };
    $('#gBackup', root).onclick = () => {
      US.saveNow();
      const blob = new Blob([JSON.stringify({ app: 'unicornsmash', v: 1, saved: new Date().toISOString(), state: US.state }, null, 1)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'unicorn-smash-backup-' + new Date().toISOString().slice(0, 10) + '.json';
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
      US.toast('Backup saved', 'check');
    };
    $('#gRestore', root).onchange = e => {
      const f = e.target.files && e.target.files[0]; if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        try {
          const j = JSON.parse(r.result); const st = j.state || j;
          if (!st || !Array.isArray(st.ponies)) throw new Error('not a Unicorn Smash backup');
          if (!confirm(`Restore ${st.ponies.length} ponies and ${st.gems || 0} gems? This replaces what is on this device.`)) return;
          US.replaceState(st); location.reload();
        } catch (err) { alert('That file is not a Unicorn Smash backup.'); }
      };
      r.readAsText(f);
    };
    // reset needs a 2-second hold, so a child cannot do it by accident
    const rb = $('#gReset', root); let t = 0;
    rb.addEventListener('pointerdown', () => { rb.textContent = 'Keep holding...'; t = setTimeout(() => { localStorage.removeItem(US.KEY); US.replaceState({}); location.reload(); }, 2000); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => rb.addEventListener(ev, () => { clearTimeout(t); rb.textContent = 'Hold to reset'; }));
  });
}
US.openGrownups = openGrown;
})();

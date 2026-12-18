/* Unicorn Smash -- core.js
   window.US: state, views, speech, sound, music, rewards, the stable, modals.
   Game modules (run.js, song.js, color.js, battle.js) load after the core
   files and call US.addView({...}). See README section at the bottom. */
(function () {
'use strict';
const US = window.US || (window.US = {});
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
US.$ = $; US.$$ = $$; US.esc = esc;
const clone = o => JSON.parse(JSON.stringify(o));
US.clone = clone;

/* ============================================================ events */
const HANDLERS = {};
US.on = (name, fn) => { (HANDLERS[name] = HANDLERS[name] || []).push(fn); return () => US.off(name, fn); };
US.off = (name, fn) => { HANDLERS[name] = (HANDLERS[name] || []).filter(f => f !== fn); };
US.emit = (name, data) => { (HANDLERS[name] || []).slice().forEach(fn => { try { fn(data); } catch (e) { console.error(e); } }); };

/* ============================================================ state */
const KEY = 'unicornsmash.v1';
const BASE = { v: 1, gems: 0, stars: 0, ponies: [], active: null, unlocked: [], welcomed: false,
  settings: { voice: true, sound: true, music: .3 }, stats: { hatched: 0, made: 0, gifts: 0, gemsEarned: 0 }, t: 0 };
let S = clone(BASE);
try {
  const v = JSON.parse(localStorage.getItem(KEY));
  if (v && typeof v === 'object') S = Object.assign(clone(BASE), v, { settings: Object.assign({}, BASE.settings, v.settings || {}), stats: Object.assign({}, BASE.stats, v.stats || {}) });
} catch (e) { /* first run or private mode */ }
US.state = S;
let saveT = 0;
US.save = () => { S.t = Date.now(); clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }, 120); };
US.saveNow = () => { clearTimeout(saveT); S.t = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
window.addEventListener('pagehide', () => US.saveNow());
US.replaceState = obj => { const n = Object.assign(clone(BASE), obj || {}); Object.keys(S).forEach(k => delete S[k]); Object.assign(S, n); US.saveNow(); };
US.KEY = KEY;

/* ============================================================ rarity */
const RAR = {
  order: ['common', 'rare', 'epic', 'legendary'],
  info: {
    common: { id: 'common', label: 'Common', color: '#7fb8f0', glow: '#ffffff', say: 'a sweet pony' },
    rare: { id: 'rare', label: 'Rare', color: '#3d8bff', glow: '#6fc2ff', say: 'a Rare pony' },
    epic: { id: 'epic', label: 'Epic', color: '#9a4dff', glow: '#c27bff', say: 'an Epic pony' },
    legendary: { id: 'legendary', label: 'Legendary', color: '#ffb347', glow: '#ffd34d', say: 'a LEGENDARY pony' },
  },
  rank: r => Math.max(0, RAR.order.indexOf(r)),
  max: (...rs) => rs.reduce((a, b) => RAR.rank(b) > RAR.rank(a) ? b : a, 'common'),
  /* table {common: 60, rare: 30, ...} -> one rarity id */
  roll: table => { const tot = Object.values(table).reduce((a, b) => a + b, 0); let x = Math.random() * tot; for (const k of RAR.order) { if (!table[k]) continue; x -= table[k]; if (x < 0) return k; } return 'common'; },
  of: pony => (pony && pony.rarity) || 'common',
  badge: (r, small) => `<span class="rbadge r-${r}">${GEM_SVG(RAR.info[r].color, 1)}${small ? '' : RAR.info[r].label}</span>`,
};
US.rarity = RAR;

/* ============================================================ little icons */
function GEM_SVG(c, small) {
  c = c || '#ff6fae';
  return `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M10 6h20l8 10-18 20L2 16z" fill="${c}" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/><path d="M2 16h36M10 6l5 10 5-10 5 10 5-10M15 16l5 20 5-20" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.6" stroke-linejoin="round"/>${small ? '' : '<path d="M12 9l-3 5" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>'}</svg>`;
}
const ICON = {
  gem: () => GEM_SVG('#ff6fae'),
  star: () => `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 3l5 11 12 1.4-9 8.2 2.6 11.8L20 29.6 9.4 35.4 12 23.6 3 15.4 15 14z" fill="#ffd34d" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/><circle cx="15" cy="16" r="2.4" fill="#fff" opacity=".8"/></svg>`,
  home: () => `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M5 20L20 6l15 14" fill="none" stroke="#ff6fae" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M9 18v15h22V18" fill="#ffd0e6" stroke="#ff6fae" stroke-width="3.5" stroke-linejoin="round"/><path d="M20 30c-5-3.4-6.5-6-5-8.2 1.3-1.8 3.8-1.4 5 .6 1.2-2 3.7-2.4 5-.6 1.5 2.2 0 4.8-5 8.2z" fill="#ff6fae"/></svg>`,
  voice: () => `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M7 15h6l9-7v24l-9-7H7z" fill="#a46bff" stroke="#a46bff" stroke-width="2" stroke-linejoin="round"/><g class="wave" fill="none" stroke="#ff6fae" stroke-width="3.2" stroke-linecap="round"><path d="M27 14c2.6 3.4 2.6 8.6 0 12"/><path d="M31.5 10c4.8 5.8 4.8 14.2 0 20"/></g></svg>`,
  close: () => `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M12 12l16 16M28 12L12 28" stroke="#a46bff" stroke-width="5" stroke-linecap="round"/></svg>`,
  lock: () => `<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="8" y="17" width="24" height="19" rx="6" fill="#b9a0ff" stroke="#fff" stroke-width="2.5"/><path d="M13 17v-4a7 7 0 0 1 14 0v4" fill="none" stroke="#b9a0ff" stroke-width="4.5"/><circle cx="20" cy="26" r="3" fill="#fff"/></svg>`,
  heart: () => `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 35C6 25 3 17 7 11c3.6-5 10-4 13 1 3-5 9.4-6 13-1 4 6 1 14-13 24z" fill="#ff6fae" stroke="#fff" stroke-width="2.5"/><ellipse cx="13" cy="14" rx="3.4" ry="2.2" fill="#fff" opacity=".7" transform="rotate(-30 13 14)"/></svg>`,
  check: () => `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M9 21l7 7 15-16" fill="none" stroke="#fff" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  dice: () => `<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="5" y="5" width="30" height="30" rx="8" fill="#fff" stroke="#a46bff" stroke-width="3"/><g fill="#ff6fae"><circle cx="13" cy="13" r="3"/><circle cx="27" cy="13" r="3"/><circle cx="20" cy="20" r="3"/><circle cx="13" cy="27" r="3"/><circle cx="27" cy="27" r="3"/></g></svg>`,
  pencil: () => `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M8 32l2-8L26 8l6 6-16 16z" fill="#ffd34d" stroke="#a46bff" stroke-width="2.6" stroke-linejoin="round"/><path d="M8 32l2-8 6 6z" fill="#ffc9a8"/><path d="M23 11l6 6" stroke="#a46bff" stroke-width="2.6"/></svg>`,
  gear: () => `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 4l3 5 6-1 1 6 5 3-3 5 3 5-5 3-1 6-6-1-3 5-3-5-6 1-1-6-5-3 3-5-3-5 5-3 1-6 6 1z" fill="#c9b6ff" stroke="#fff" stroke-width="2" stroke-linejoin="round"/><circle cx="20" cy="20" r="6" fill="#fff"/></svg>`,
  sparkle: c => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1Q12 12 23 12Q12 12 12 23Q12 12 1 12Q12 12 12 1Z" fill="${c || '#fff'}"/></svg>`,
};
US.icon = (name, arg) => (ICON[name] ? ICON[name](arg) : '');
US.gemSVG = GEM_SVG;

/* ============================================================ speech */
const synth = window.speechSynthesis;
let VOICE = null;
const PREF = ['Samantha', 'Ava', 'Allison', 'Susan', 'Zoe', 'Nicky', 'Joelle', 'Google US English', 'Microsoft Aria', 'Microsoft Jenny', 'Microsoft Michelle', 'Microsoft Zira', 'Karen', 'Moira', 'Tessa'];
function pickVoice() {
  if (!synth) return null;
  const vs = synth.getVoices() || [];
  for (const n of PREF) { const v = vs.find(v => v.name.indexOf(n) >= 0 && /en[-_]US/i.test(v.lang)); if (v) return v; }
  for (const n of PREF) { const v = vs.find(v => v.name.indexOf(n) >= 0); if (v) return v; }
  return vs.find(v => /en[-_]US/i.test(v.lang) && /female|woman|girl/i.test(v.name)) || vs.find(v => /en[-_]US/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang)) || null;
}
if (synth) { VOICE = pickVoice(); if ('onvoiceschanged' in synth) synth.onvoiceschanged = () => { VOICE = pickVoice(); }; }
US.spoken = []; // the last lines, for tests and the grown-up corner
let sayTimer = 0, VOICE_OK = false, VOICE_BAD = false, speakT = 0;
/* iPad: speech stays blocked for the whole visit unless the FIRST utterance starts inside a tap.
   Most lines here are said a moment after the tap (setTimeout), so prime it with a silent one. */
function primeSpeech() {
  if (!synth || VOICE_OK) return;
  try { synth.resume(); const u = new SpeechSynthesisUtterance(' '); u.volume = 0; u.onstart = () => { VOICE_OK = true; }; synth.speak(u); } catch (e) {}
}
document.addEventListener('pointerdown', primeSpeech, { capture: true });
document.addEventListener('touchend', primeSpeech, { capture: true });
US.say = (text, o) => {
  o = o || {};
  if (!text) return;
  text = String(text);
  US.spoken.push(text); if (US.spoken.length > 60) US.spoken.shift();
  US.emit('say', text);
  if (!S.settings.voice || !synth) return;
  try {
    const u = new SpeechSynthesisUtterance(text);
    if (!VOICE) VOICE = pickVoice();
    if (VOICE && !VOICE_BAD) u.voice = VOICE;
    u.lang = 'en-US'; u.rate = o.rate || .96; u.pitch = o.pitch || 1.18; u.volume = 1;
    let started = false;
    u.onstart = () => { started = true; VOICE_OK = true; bubble(text, true); };
    u.onend = u.onerror = () => bubble('', false);
    /* a chosen voice that never starts (some iPad voices are listed but not installed): drop it and use the default */
    if (u.voice && !VOICE_OK) setTimeout(() => { if (!started && !VOICE_BAD && !synth.speaking) { VOICE_BAD = true; US.say(text, o); } }, 1500);
    /* WebKit drops an utterance queued in the same tick as cancel(), so only cancel when something is playing, then wait a beat */
    clearTimeout(speakT);
    if (synth.speaking || synth.pending) { synth.cancel(); speakT = setTimeout(() => { synth.resume(); synth.speak(u); }, 60); }
    else { synth.resume(); synth.speak(u); }
    bubble(text, true);
    clearTimeout(sayTimer); sayTimer = setTimeout(() => bubble('', false), 1200 + text.length * 90);
  } catch (e) {}
};
US.hush = () => { try { synth && synth.cancel(); } catch (e) {} bubble('', false); };
function bubble(text, on) {
  const b = $('#sayBubble'); if (!b) return;
  if (on) { $('.txt', b).textContent = text; b.classList.add('on'); duck(true); } else { b.classList.remove('on'); duck(false); }
}

/* ============================================================ sound effects (WebAudio, synthesized) */
let AC = null, MASTER = null, REVERB = null, WET = null;
function audio() {
  if (AC) return AC;
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
  AC = new C();
  MASTER = AC.createGain(); MASTER.gain.value = .55; MASTER.connect(AC.destination);
  // a soft hall: decaying noise impulse
  REVERB = AC.createConvolver(); const len = AC.sampleRate * 2.2, ir = AC.createBuffer(2, len, AC.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
  REVERB.buffer = ir; WET = AC.createGain(); WET.gain.value = .32; REVERB.connect(WET); WET.connect(MASTER);
  return AC;
}
US.audio = audio;
const N = n => 440 * Math.pow(2, (n - 69) / 12); // midi -> Hz
/* a bell: inharmonic partials, each with its own decay */
function bell(t, freq, dur, vol, bright) {
  const parts = [[1, 1, 1], [2.0, .5, .7], [3.01, .25, .45], [4.2, .14 * (bright || 1), .3], [5.43, .08 * (bright || 1), .2]];
  parts.forEach(([m, a, dk]) => {
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = 'sine'; o.frequency.value = freq * m;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * a, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + dur * dk + .05);
    o.connect(g); g.connect(MASTER); g.connect(REVERB); o.start(t); o.stop(t + dur + .1);
  });
}
function tone(t, freq, dur, vol, type, glideTo, filt) {
  const o = AC.createOscillator(), g = AC.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
  if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  let node = o;
  if (filt) { const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filt; f.Q.value = .7; o.connect(f); node = f; }
  node.connect(g); g.connect(MASTER); g.connect(REVERB); o.start(t); o.stop(t + dur + .05);
}
function noise(t, dur, vol, f0, f1, q) {
  const len = Math.ceil(AC.sampleRate * dur), b = AC.createBuffer(1, len, AC.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const s = AC.createBufferSource(); s.buffer = b;
  const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q || 1.2; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = AC.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + dur * .3); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(MASTER); g.connect(REVERB); s.start(t); s.stop(t + dur);
}
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const SFX = {
  tap: t => { bell(t, N(84 + [0, 4, 7][Math.floor(Math.random() * 3)]), .5, .16); },
  pop: t => { tone(t, 520, .12, .35, 'sine', 1300); tone(t + .02, 1600, .08, .08, 'triangle'); },
  chime: t => { [76, 83, 88].forEach((n, i) => bell(t + i * .09, N(n), 1.4, .2)); },
  sparkle: t => { for (let i = 0; i < 8; i++) bell(t + i * .055 + Math.random() * .02, N(84 + PENTA[Math.floor(Math.random() * 7) + 2]), .7, .1, 1.6); },
  whoosh: t => { noise(t, .55, .35, 300, 3200, .9); noise(t + .1, .5, .15, 2400, 600, 1.5); },
  gem: t => { bell(t, N(83), .8, .22); bell(t + .1, N(88), 1.2, .22); bell(t + .2, N(95), 1, .08, 2); },
  magic: t => { for (let i = 0; i < 10; i++) bell(t + i * .045, N(72 + PENTA[i]), .9, .11, 1.3); },
  boop: t => { tone(t, N(67), .18, .22, 'sine', N(64)); tone(t + .16, N(64), .25, .18, 'sine'); },
  whee: t => { tone(t, 400, .35, .2, 'sine', 1200); bell(t + .3, N(91), .6, .08); },
  crack: t => { noise(t, .09, .7, 2500, 900, 2.5); noise(t + .05, .14, .35, 1200, 400, 1.5); tone(t, 180, .1, .2, 'triangle', 90); },
  unlock: t => { SFX.chime(t); SFX.sparkle(t + .25); },
  fanfare: (t, big) => {
    const brass = (tt, n, d, v) => { tone(tt, N(n), d, v, 'sawtooth', null, 1800); tone(tt, N(n) * 1.003, d, v * .6, 'triangle'); };
    const seq = [[0, 72, .14], [.15, 76, .14], [.3, 79, .14], [.45, 84, .5]];
    seq.forEach(([d, n, l]) => brass(t + d, n, l + .15, .09));
    [72, 76, 79, 84].forEach(n => tone(t + .45, N(n), 1.3, .05, 'triangle', null, 2200));
    for (let i = 0; i < (big ? 14 : 7); i++) bell(t + .5 + i * .07, N(84 + PENTA[i % 9]), 1, .08, 1.4);
    if (big) { [[1.3, 77], [1.45, 81], [1.6, 84], [1.75, 89]].forEach(([d, n]) => brass(t + d, n, .5, .08)); [77, 81, 84, 89].forEach(n => tone(t + 1.75, N(n), 1.8, .05, 'triangle', null, 2400)); }
  },
  hatch: t => { noise(t, .35, .5, 3000, 500, 1.2); SFX.magic(t + .1); },
};
US.sfx = (name, opt) => {
  if (!S.settings.sound) return;
  const ac = audio(); if (!ac || !SFX[name]) return;
  if (ac.state === 'suspended') ac.resume();
  try { SFX[name](ac.currentTime + .01, opt); } catch (e) {}
};
US.sfx.names = Object.keys(SFX);

/* ============================================================ music */
const MUSIC = { el: null, started: false, synth: null, failed: false };
const TRACK = 'music/carefree.mp3';
let ducked = false;
function musicVol() { return Math.max(0, Math.min(1, S.settings.music)) * (ducked ? .35 : 1); }
function duck(on) { ducked = on; if (MUSIC.el) MUSIC.el.volume = musicVol(); if (MUSIC.synth) MUSIC.synth.gain.gain.value = musicVol() * .5; }
function startMusic() {
  if (MUSIC.started || S.settings.music <= 0) return;
  MUSIC.started = true;
  const a = new Audio(); a.src = TRACK; a.loop = true; a.preload = 'auto'; a.volume = musicVol();
  a.addEventListener('error', () => { MUSIC.failed = true; MUSIC.el = null; synthTune(); });
  MUSIC.el = a;
  const p = a.play(); if (p && p.catch) p.catch(() => { MUSIC.started = false; });
}
/* fallback: a gentle generated music-box waltz that loops */
function synthTune() {
  const ac = audio(); if (!ac || MUSIC.synth) return;
  const g = ac.createGain(); g.gain.value = musicVol() * .5; g.connect(MASTER);
  const mel = [76, 79, 84, 83, 79, 76, 74, 76, 79, 77, 74, 71, 72, 76, 79, 84, 86, 84, 83, 79, 81, 79, 76, 72];
  const bass = [48, 55, 53, 55, 48, 55, 53, 43];
  const beat = .34; let next = ac.currentTime + .1, i = 0;
  const box = (t, f, v) => { [[1, 1], [3, .12]].forEach(([m, a]) => { const o = ac.createOscillator(), e = ac.createGain(); o.frequency.value = f * m; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(v * a, t + .01); e.gain.exponentialRampToValueAtTime(.0001, t + 1.2); o.connect(e); e.connect(g); o.start(t); o.stop(t + 1.3); }); };
  const timer = setInterval(() => {
    while (next < ac.currentTime + .6) {
      box(next, N(mel[i % mel.length]), .16);
      if (i % 3 === 0) box(next, N(bass[(i / 3 | 0) % bass.length]), .12);
      next += beat; i++;
    }
  }, 120);
  MUSIC.synth = { gain: g, timer };
}
US.music = {
  start: startMusic,
  stop: () => { if (MUSIC.el) MUSIC.el.pause(); if (MUSIC.synth) { clearInterval(MUSIC.synth.timer); MUSIC.synth.gain.disconnect(); MUSIC.synth = null; } MUSIC.started = false; },
  setVolume: v => { S.settings.music = v; US.save(); if (v <= 0) US.music.stop(); else if (!MUSIC.started) startMusic(); duck(ducked); },
  get playing() { return MUSIC.started; },
  track: { title: 'Carefree', artist: 'Kevin MacLeod', url: 'https://incompetech.com', license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/' },
};
/* iPad: audio and speech only start inside a tap */
/* and with Silent Mode on, iPadOS mutes Web Audio (every sound effect) unless the page says it is real playback */
try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
let unlocked = false;
/* an AudioContext can come back 'interrupted' or 'suspended' after the iPad sleeps or switches apps */
document.addEventListener('pointerdown', () => { if (AC && AC.state !== 'running') AC.resume().catch(() => {}); }, { capture: true });
function firstTap() {
  if (unlocked) return; unlocked = true;
  const ac = audio(); if (ac && ac.state !== 'running') ac.resume();
  startMusic();
  US.emit('firsttap');
}
document.addEventListener('pointerdown', firstTap, { capture: true });
document.addEventListener('keydown', firstTap, { capture: true });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (MUSIC.el) MUSIC.el.pause(); US.hush(); } else if (MUSIC.el && MUSIC.started) MUSIC.el.play().catch(() => {}); });

/* ============================================================ views */
const VIEWS = {}; const ORDER = [];
let CUR = null;
US.views = VIEWS;
US.addView = v => {
  if (!v || !v.id) throw new Error('addView needs an id');
  const old = VIEWS[v.id];
  VIEWS[v.id] = Object.assign({ label: v.id, icon: '' }, v);
  if (!old) ORDER.push(v.id);
  if (old && old.el) { old.el.remove(); }
  mount(VIEWS[v.id]);
  if (CUR === v.id) { CUR = null; US.show(v.id, { quiet: true }); }
  US.emit('views', v.id);
  return VIEWS[v.id];
};
function mount(v) {
  const host = $('#views'); if (!host) return;
  const el = document.createElement('section'); el.className = 'view'; el.id = 'v-' + v.id; el.dataset.view = v.id;
  host.appendChild(el); v.el = el; v.rendered = false;
}
US.show = (id, o) => {
  o = o || {};
  const v = VIEWS[id]; if (!v) { console.warn('no view', id); return; }
  const prev = CUR && VIEWS[CUR];
  if (prev && prev !== v) {
    try { prev.onHide && prev.onHide(prev.el); } catch (e) { console.error(e); }
    const pe = prev.el; pe.classList.remove('enter', 'on'); pe.classList.add('leave');
    setTimeout(() => pe.classList.remove('leave'), 280);
  }
  CUR = id;
  if (!v.rendered || typeof v.html === 'function') { v.el.innerHTML = typeof v.html === 'function' ? v.html(o) : (v.html || ''); v.rendered = true; }
  v.el.classList.remove('leave'); v.el.classList.add('on'); v.el.scrollTop = 0;
  if (prev !== v && !o.instant) { v.el.classList.remove('enter'); void v.el.offsetWidth; v.el.classList.add('enter'); }
  const hb = $('#homeBtn'); if (hb) hb.classList.toggle('hide', id === 'home' || id === 'welcome');
  try { v.onShow && v.onShow(v.el, o); } catch (e) { console.error(e); }
  if (!o.quiet) { const line = typeof v.say === 'function' ? v.say(o) : v.say; if (line) setTimeout(() => US.say(line), prev ? 250 : 0); }
  if (prev !== v && !o.quiet) US.sfx('whoosh');
  US.emit('view', id);
};
US.current = () => CUR;

/* ============================================================ the stable */
const uid = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
US.stable = {
  list: () => S.ponies,
  get: id => S.ponies.find(p => p.id === id) || null,
  active: () => S.ponies.find(p => p.id === S.active) || S.ponies[0] || null,
  setActive: id => { if (!US.stable.get(id)) return; S.active = id; US.save(); US.emit('active', US.stable.active()); },
  add: (pony, o) => {
    o = o || {};
    const p = US.pony.norm(clone(pony)); p.id = uid(); p.born = Date.now();
    if (!p.rarity) p.rarity = 'common';
    S.ponies.push(p);
    if (!S.active || o.makeActive) S.active = p.id;
    US.save(); US.emit('pony:add', p); updateCounters();
    return p;
  },
  update: pony => { const i = S.ponies.findIndex(p => p.id === pony.id); if (i < 0) return null; S.ponies[i] = US.pony.norm(Object.assign({}, S.ponies[i], pony)); US.save(); US.emit('pony:update', S.ponies[i]); if (S.active === pony.id) US.emit('active', S.ponies[i]); return S.ponies[i]; },
  remove: id => { S.ponies = S.ponies.filter(p => p.id !== id); if (S.active === id) S.active = S.ponies[0] ? S.ponies[0].id : null; US.save(); US.emit('pony:remove', id); },
  has: specialId => S.ponies.some(p => p.special === specialId),
  count: () => S.ponies.length,
};

/* ============================================================ unlocks */
US.owns = itemId => { const it = US.items && US.items.get(itemId); return !!(it && it.free) || S.unlocked.includes(itemId); };
US.unlock = item => {
  const id = typeof item === 'string' ? item : (item && (item.id || (item.kind && US.items.find(item.kind, item.val) || {}).id));
  const it = id && US.items.get(id); if (!it) return false;
  if (US.owns(id)) return false;
  S.unlocked.push(id); US.save();
  US.toast('New ' + it.label + '!', 'sparkle');
  US.emit('unlock', it);
  return true;
};

/* ============================================================ rewards */
function updateCounters() {
  const g = $('#gemCount'); if (g) g.textContent = S.gems;
  const s = $('#starCount'); if (s) s.textContent = S.stars;
}
US.updateCounters = updateCounters;
US.spend = n => { if (S.gems < n) return false; S.gems -= n; US.save(); updateCounters(); US.emit('gems', S.gems); return true; };
US.award = (a) => {
  a = a || {};
  const gems = Math.max(0, a.gems | 0), stars = Math.max(0, a.stars | 0);
  if (gems) { S.gems += gems; S.stats.gemsEarned += gems; flyGems(Math.min(gems, 8), a.from); setTimeout(() => { updateCounters(); bumpEl('#gemBox'); }, 700); US.sfx('gem'); }
  if (stars) { S.stars += stars; setTimeout(() => { updateCounters(); bumpEl('#starBox'); }, 400); }
  if (gems || stars) US.toast((gems ? '+' + gems + ' ' : '') + (stars ? (gems ? ' ' : '+') + stars + ' stars' : ''), gems ? 'gem' : 'star');
  if (a.reason) US.say(a.reason + (gems ? ' You got ' + gems + (gems === 1 ? ' gem!' : ' gems!') : ''));
  let pony = null;
  if (a.pony) { pony = US.stable.add(typeof a.pony === 'object' ? a.pony : US.eggs ? US.eggs.rollPony(a.pony) : US.pony.random()); US.celebrate(pony.rarity === 'legendary' ? 'huge' : 'big'); }
  if (a.item) US.unlock(a.item);
  US.save();
  US.emit('award', { gems, stars, reason: a.reason, pony, item: a.item });
  return { gems: S.gems, stars: S.stars, pony };
};
function bumpEl(sel) { const e = $(sel); if (!e) return; e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); }
function flyGems(n, from) {
  const box = $('#gemBox'); if (!box) return;
  const tr = box.getBoundingClientRect();
  const fx = from && from.x != null ? from.x : innerWidth / 2, fy = from && from.y != null ? from.y : innerHeight / 2;
  for (let i = 0; i < n; i++) {
    const g = document.createElement('div'); g.className = 'flygem'; g.innerHTML = GEM_SVG(['#ff6fae', '#a46bff', '#4aa8ff', '#3cc88e', '#ffb52e'][i % 5]);
    g.style.left = (fx - 22 + (Math.random() - .5) * 120) + 'px'; g.style.top = (fy - 22 + (Math.random() - .5) * 80) + 'px';
    document.body.appendChild(g);
    setTimeout(() => { const r = g.getBoundingClientRect(); g.style.transform = `translate(${tr.left + 20 - r.left}px, ${tr.top + 10 - r.top}px) scale(.6) rotate(200deg)`; g.style.opacity = '.3'; }, 30 + i * 70);
    setTimeout(() => g.remove(), 950 + i * 70);
  }
}

/* ============================================================ toast */
US.toast = (text, icon, o) => {
  o = o || {};
  const host = $('#toasts'); if (!host) return;
  const t = document.createElement('div'); t.className = 'toast';
  t.innerHTML = (icon ? (ICON[icon] ? ICON[icon]('#ffb52e') : icon) : '') + '<span>' + esc(text) + '</span>';
  host.appendChild(t);
  if (o.say) US.say(o.say === true ? text : o.say);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 320); }, o.ms || 2200);
};

/* ============================================================ sheet (modal) */
let sheetClose = null;
US.sheet = (html, cb, o) => {
  o = o || {};
  const sh = $('#sheet');
  sh.innerHTML = `<div class="card${o.cls ? ' ' + o.cls : ''}"><button class="round x" data-say="Close" aria-label="Close">${ICON.close()}</button><div class="body">${html}</div></div>`;
  sh.classList.add('on');
  const close = (why) => { if (!sh.classList.contains('on')) return; sh.classList.remove('on'); sh.innerHTML = ''; sheetClose = null; o.onClose && o.onClose(why); };
  sheetClose = close;
  $('.x', sh).onclick = () => close('x');
  sh.onclick = e => { if (e.target === sh && !o.sticky) close('backdrop'); };
  if (cb) cb($('.body', sh), close);
  if (o.say) US.say(o.say);
  return close;
};
US.closeSheet = () => sheetClose && sheetClose('code');

/* ============================================================ celebrate: confetti, sparkles, fanfare */
let fxRun = null;
US.celebrate = (level, o) => {
  level = level || 'big'; o = o || {};
  const big = level === 'big' || level === 'huge', huge = level === 'huge';
  US.sfx('fanfare', huge); if (big) setTimeout(() => US.sfx('sparkle'), 600);
  const cv = $('#fx'); if (!cv) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
  const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cols = o.colors || ['#ff6fae', '#ffd34d', '#5fd6a0', '#5fb4ff', '#a46bff', '#ff9a3c', '#ffffff'];
  const P = fxRun ? fxRun.P : [];
  const n = level === 'small' ? 50 : big ? (huge ? 260 : 150) : 80;
  const W = innerWidth, H = innerHeight;
  for (let i = 0; i < n; i++) {
    const fromSide = i % 2 ? 0 : W, burst = level === 'small' || i % 3 === 0;
    const x = burst ? (o.x != null ? o.x : W / 2) : fromSide, y = burst ? (o.y != null ? o.y : H * .45) : H * .75;
    const a = burst ? Math.random() * Math.PI * 2 : (fromSide ? -Math.PI * .5 - Math.random() * .6 - .25 : -Math.PI * .5 + Math.random() * .6 + .25);
    const sp = burst ? 4 + Math.random() * (huge ? 12 : 8) : 10 + Math.random() * 9;
    P.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: Math.random() * 6.28, vr: (Math.random() - .5) * .3, s: 6 + Math.random() * 8,
      c: cols[i % cols.length], k: ['rect', 'star', 'heart', 'spark', 'rect', 'circle'][i % 6], life: 0, max: 120 + Math.random() * 80 });
  }
  if (fxRun) return;
  fxRun = { P };
  const star = (s) => { ctx.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? s * .45 : s, a = -Math.PI / 2 + i * Math.PI / 5; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); };
  const heart = s => { ctx.beginPath(); ctx.moveTo(0, s * .8); ctx.bezierCurveTo(-s * 1.4, 0, -s * .8, -s, 0, -s * .3); ctx.bezierCurveTo(s * .8, -s, s * 1.4, 0, 0, s * .8); ctx.fill(); };
  const spark = s => { ctx.beginPath(); ctx.moveTo(0, -s); ctx.quadraticCurveTo(0, 0, s, 0); ctx.quadraticCurveTo(0, 0, 0, s); ctx.quadraticCurveTo(0, 0, -s, 0); ctx.quadraticCurveTo(0, 0, 0, -s); ctx.fill(); };
  const step = () => {
    ctx.clearRect(0, 0, W, H);
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i]; p.life++; p.vy += .22; p.vx *= .985; p.vy *= .985; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      const al = Math.min(1, (p.max - p.life) / 30);
      if (p.life > p.max || p.y > H + 40) { P.splice(i, 1); continue; }
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.globalAlpha = al; ctx.fillStyle = p.c;
      if (p.k === 'rect') { ctx.scale(1, Math.cos(p.life * .2)); ctx.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * .66); }
      else if (p.k === 'star') star(p.s * .8); else if (p.k === 'heart') heart(p.s * .7); else if (p.k === 'spark') spark(p.s); else { ctx.beginPath(); ctx.arc(0, 0, p.s * .4, 0, 6.29); ctx.fill(); }
      ctx.restore();
    }
    if (P.length) requestAnimationFrame(step); else { ctx.clearRect(0, 0, W, H); fxRun = null; }
  };
  requestAnimationFrame(step);
};
/* a quick ring of sparkles at an element or point */
US.burst = (target, o) => {
  o = o || {};
  let x, y, host = document.body;
  if (target && target.getBoundingClientRect) { const r = target.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height * (o.at || .45); } else { x = target.x; y = target.y; }
  const b = document.createElement('div'); b.className = 'burst'; b.style.position = 'fixed'; b.style.left = x + 'px'; b.style.top = y + 'px';
  const cols = o.colors || ['#ffd34d', '#ff6fae', '#ffffff', '#a46bff', '#5fb4ff'];
  const n = o.n || 12;
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, d = (o.r || 90) * (.7 + Math.random() * .5); const s = document.createElement('i'); s.style.setProperty('--x', Math.cos(a) * d + 'px'); s.style.setProperty('--y', Math.sin(a) * d + 'px'); s.innerHTML = ICON.sparkle(cols[i % cols.length]); s.style.animationDelay = (Math.random() * .08) + 's'; b.appendChild(s); }
  host.appendChild(b); setTimeout(() => b.remove(), 1100);
};

/* ============================================================ pony helpers for screens */
/* a live, animated pony that hops and talks when tapped */
US.ponyEl = (pony, o) => {
  o = o || {};
  const wrap = document.createElement('div'); wrap.className = 'hop' + (o.cls ? ' ' + o.cls : '');
  wrap.innerHTML = US.pony.svg(pony, { pose: o.pose || 'stand', animated: true, size: o.size || 256 });
  const svgEl = wrap.firstChild; svgEl.style.setProperty('--blink', (-Math.random() * 5).toFixed(2) + 's');
  if (o.tap !== false) wrap.addEventListener('click', e => { e.stopPropagation(); US.hop(wrap); if (o.onTap) o.onTap(pony, wrap); else US.ponyHello(pony); });
  return wrap;
};
US.hop = el => { el.classList.remove('go'); void el.offsetWidth; el.classList.add('go'); US.sfx('whee'); US.burst(el, { at: .4, r: 110 }); };
US.ponyHello = pony => {
  const pw = US.powers.get(pony.power);
  US.say(`Hi! I'm ${pony.name}! My magic is ${pw.name}!`);
};

/* ============================================================ the shell */
function buildShell() {
  const sky = document.createElement('div'); sky.id = 'sky';
  let s = '';
  for (let i = 0; i < 22; i++) s += `<i class="c${i % 4}" style="left:${(Math.random() * 100).toFixed(1)}%;top:${(10 + Math.random() * 85).toFixed(1)}%;--s:${(10 + Math.random() * 18).toFixed(0)}px;--d:${(5 + Math.random() * 6).toFixed(1)}s;--dl:${(-Math.random() * 10).toFixed(1)}s"></i>`;
  sky.innerHTML = s; document.body.prepend(sky);
  const bar = $('#bar');
  bar.innerHTML = `<button class="round hide" id="homeBtn" aria-label="Home" data-say="Home">${ICON.home()}</button>
    <div class="grow"></div>
    <button class="counter" id="starBox" aria-label="Stars">${ICON.star()}<span id="starCount">0</span></button>
    <button class="counter" id="gemBox" aria-label="Gems">${ICON.gem()}<span id="gemCount">0</span></button>
    <button class="round${S.settings.voice ? '' : ' off'}" id="voiceBtn" aria-label="Voice on or off">${ICON.voice()}</button>`;
  $('#homeBtn').onclick = () => US.show('home');
  $('#gemBox').onclick = () => US.say(`You have ${S.gems} ${S.gems === 1 ? 'gem' : 'gems'}! Play games to get more gems!`);
  $('#starBox').onclick = () => US.say(`You have ${S.stars} ${S.stars === 1 ? 'star' : 'stars'}! Great job!`);
  $('#voiceBtn').onclick = () => { S.settings.voice = !S.settings.voice; US.save(); $('#voiceBtn').classList.toggle('off', !S.settings.voice); if (S.settings.voice) US.say('Voice on!'); else US.hush(); };
  $('#sayBubble').onclick = () => US.hush();
  updateCounters();
}
/* every element with data-say speaks when tapped; buttons chime softly */
document.addEventListener('click', e => {
  const el = e.target.closest && e.target.closest('[data-say]');
  if (el && !el.disabled) US.say(el.dataset.say);
}, true);
document.addEventListener('pointerdown', e => {
  const el = e.target.closest && e.target.closest('button, .tap');
  if (el && !el.hasAttribute('data-quiet')) US.sfx('tap');
}, true);

US.boot = () => {
  buildShell();
  ORDER.forEach(id => { if (!VIEWS[id].el) mount(VIEWS[id]); });
  US.emit('boot');
  if (!S.welcomed && VIEWS.welcome) US.show('welcome', { quiet: true, instant: true });
  else US.show('home', { quiet: true, instant: true });
  US.booted = true;
};
document.addEventListener('DOMContentLoaded', () => setTimeout(US.boot, 0));
})();

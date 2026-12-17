/* Unicorn Smash -- song.js
   MUSIC: two games behind one view ('music').
   1. Finish the Song: the pony plays the start of a tune, she finishes it on
      big rainbow note bars. Glow (follow the glowing note), Think (from
      memory) and Beat (falling notes, in rhythm).
   2. Build My Song: a pentatonic step grid with a drum row; save, name and
      replay her songs (US.state.song.mine).
   Every instrument is synthesized here with WebAudio (no sample files):
   soft piano, music box, FM bells, Karplus-Strong harp, breathy flute,
   xylophone, plus boom / clap / sparkle drums, through a generated hall. */
(function () {
'use strict';
const US = window.US; if (!US) return;
const $ = US.$, $$ = US.$$, esc = US.esc;

/* ============================================================ data */
const PAL = [ // [main, light, dark]
  ['#ff6b8b', '#ffb1c3', '#d93a63'],
  ['#ff9f45', '#ffd09a', '#d8741a'],
  ['#ffd23f', '#fff09a', '#cf9d00'],
  ['#3fd28a', '#a4f0c9', '#1d9e62'],
  ['#4aa8ff', '#aad6ff', '#2a7cd6'],
  ['#a46bff', '#d6bcff', '#7743d6'],
  ['#2fc9bd', '#a6efe8', '#14958b'], // teal and magenta: only songs with 7 or 8 notes use them
  ['#f45fd0', '#ffc0ee', '#c42f9f'],
];
const PAL_ICON = ['heart', 'flower', 'star', 'butterfly', 'moon', 'gem', 'sparkle', 'cloud'];

/* songs: [midi, beats]. bar = beats per bar, beat = dance beat, split = where she takes over.
   New songs are written as tunes: 'E4/.5 G4 | C5/2' = note + octave, /beats (default 1), | marks a bar
   (checked: every bar must add up). groove = the drum beat that fits it; gOn = beat on by default.
   pop = an original Unicorn Smash song (no borrowed melodies), shown with a sparkle. */
const NN = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function tune(str) {
  const notes = [], bars = []; let sum = 0;
  str.trim().split(/\s+/).forEach(tok => {
    if (tok === '|') { bars.push(sum); sum = 0; return; }
    const m = /^([A-G])(#?)(\d)(?:\/([\d.]+))?$/.exec(tok);
    if (!m) { console.error('song.js: bad note', tok); return; }
    const len = m[4] ? +m[4] : 1;
    notes.push([12 * (+m[3] + 1) + NN[m[1]] + (m[2] ? 1 : 0), len]); sum += len;
  });
  bars.push(sum); notes.bars = bars;
  return notes;
}
const SONGS = [
  { id: 'hcb', name: 'Hot Cross Buns', em: '🧁', bpm: 100, bar: 4, split: 6, groove: 'pop',
    notes: [[64, 1], [62, 1], [60, 2], [64, 1], [62, 1], [60, 2], [60, .5], [60, .5], [60, .5], [60, .5], [62, .5], [62, .5], [62, .5], [62, .5], [64, 1], [62, 1], [60, 2]] },
  { id: 'bubble', name: 'Bubblegum Beat', em: '🍬', pop: true, gOn: true, groove: 'hiphop', bpm: 112, bar: 4, split: 8,
    notes: tune('E4 E4/.5 D4 C4/1.5 | D4/.5 D4/.5 E4 C4/2 | E4 E4/.5 G4 A4/1.5 | G4/.5 E4/.5 D4 C4/2') },
  { id: 'twinkle', name: 'Twinkle Twinkle', em: '⭐', bpm: 100, bar: 4, split: 7, groove: 'lullaby',
    notes: [[60, 1], [60, 1], [67, 1], [67, 1], [69, 1], [69, 1], [67, 2], [65, 1], [65, 1], [64, 1], [64, 1], [62, 1], [62, 1], [60, 2]] },
  { id: 'moon', name: 'Moonlight Lullaby', em: '🌙', pop: true, gOn: true, groove: 'lullaby', bpm: 84, bar: 3, split: 7,
    notes: tune('E4/2 G4 | C5/2 A4 | G4/2 E4 | D4/3 | E4/2 G4 | A4/2 G4 | E4 D4 E4 | C4/3') },
  { id: 'mary', name: 'Mary Had a Little Lamb', em: '🐑', bpm: 112, bar: 4, split: 13, groove: 'pop',
    notes: [[64, 1], [62, 1], [60, 1], [62, 1], [64, 1], [64, 1], [64, 2], [62, 1], [62, 1], [62, 2], [64, 1], [67, 1], [67, 2],
      [64, 1], [62, 1], [60, 1], [62, 1], [64, 1], [64, 1], [64, 1], [64, 1], [62, 1], [62, 1], [64, 1], [62, 1], [60, 4]] },
  { id: 'glitter', name: 'Glitter Groove', em: '💎', pop: true, gOn: true, groove: 'hiphop', bpm: 104, bar: 4, split: 9,
    notes: tune('C4/1.5 A3/.5 C4 D4 | E4/.5 D4/.5 C4/.5 A3/.5 G3/2 | C4/1.5 A3/.5 C4 D4 | E4/.5 D4/.5 E4/.5 D4/.5 C4/2') },
  { id: 'wheels', name: 'Wheels on the Bus', em: '🚌', gOn: true, groove: 'pop', bpm: 116, bar: 4, pickup: 1, split: 16,
    notes: tune('G3 | C4 C4/.5 C4/.5 C4 E4 | G4 E4 C4/2 | D4 B3 G3/2 | G4 E4 C4 G3 | C4 C4/.5 C4/.5 C4 E4 | G4 E4 C4/2 | D4/2 G3 G3 | C4/4') },
  { id: 'rainbow', name: 'Rainbow Dance', em: '🌈', pop: true, gOn: true, groove: 'dance', bpm: 112, bar: 4, split: 11,
    notes: tune('C4/.5 E4/.5 G4/.5 C5 A4/.5 G4 | A4/.5 G4/.5 E4/.5 C4/.5 D4/2 | C4/.5 E4/.5 G4/.5 C5 A4/.5 G4 | A4/.5 G4/.5 E4/.5 D4/.5 C4/2') },
  { id: 'row', name: 'Row Your Boat', em: '⛵', bpm: 104, bar: 3, beat: 1.5, split: 10, groove: 'lullaby',
    notes: [[60, 1.5], [60, 1.5], [60, 1], [62, .5], [64, 1.5], [64, 1], [62, .5], [64, 1], [65, .5], [67, 3],
      [72, .5], [72, .5], [72, .5], [67, .5], [67, .5], [67, .5], [64, .5], [64, .5], [64, .5], [60, .5], [60, .5], [60, .5], [67, 1], [65, .5], [64, 1], [62, .5], [60, 3]] },
  { id: 'unipop', name: 'Unicorn Pop', em: '🦄', pop: true, gOn: true, groove: 'pop', bpm: 118, bar: 4, split: 11,
    notes: tune('G4/.5 G4/.5 G4/.5 C5/1.5 A4/.5 G4/.5 | E4/.5 E4/.5 E4/.5 G4/1.5 D4 | G4/.5 G4/.5 G4/.5 C5/1.5 A4/.5 G4/.5 | E4/.5 D4/.5 E4 C4/2') },
  { id: 'bday', name: 'Happy Birthday', em: '🎂', gOn: true, groove: 'pop', bpm: 100, bar: 3, pickup: 1, split: 12,
    notes: tune('G3/.5 G3/.5 | A3 G3 C4 | B3/2 G3/.5 G3/.5 | A3 G3 D4 | C4/2 G3/.5 G3/.5 | G4 E4 C4 | B3 A3 F4/.5 F4/.5 | E4 C4 D4 | C4/3') },
  { id: 'cupcake', name: 'Cupcake Bounce', em: '🍰', pop: true, gOn: true, groove: 'pop', bpm: 116, bar: 4, split: 10,
    notes: tune('C4/.5 G4/.5 C4/.5 G4/.5 A4 G4 | G4/.5 E4/.5 D4 C4/2 | C4/.5 G4/.5 C4/.5 G4/.5 A4 C5 | A4/.5 G4/.5 E4/.5 D4/.5 C4/2') },
  { id: 'london', name: 'London Bridge', em: '🌉', bpm: 108, bar: 4, split: 13, groove: 'march',
    notes: [[67, 1.5], [69, .5], [67, 1], [65, 1], [64, 1], [65, 1], [67, 2], [62, 1], [64, 1], [65, 2], [64, 1], [65, 1], [67, 2],
      [67, 1.5], [69, .5], [67, 1], [65, 1], [64, 1], [65, 1], [67, 2], [62, 2], [67, 2], [64, 1], [60, 3]] },
  { id: 'pony', name: 'Dance Like a Pony', em: '🐴', pop: true, gOn: true, groove: 'dance', bpm: 104, bar: 3, beat: 1.5, split: 12,
    notes: tune('C4 C4/.5 E4 E4/.5 | G4 G4/.5 E4/1.5 | A4 A4/.5 G4 E4/.5 | D4/3 | C4 C4/.5 E4 E4/.5 | G4 A4/.5 G4 E4/.5 | D4 E4/.5 D4/1.5 | C4/3') },
  { id: 'oldmac', name: 'Old MacDonald', em: '🐮', bpm: 112, bar: 4, split: 12, groove: 'pop',
    notes: [[60, 1], [60, 1], [60, 1], [55, 1], [57, 1], [57, 1], [55, 2], [64, 1], [64, 1], [62, 1], [62, 1], [60, 3],
      [55, 1], [60, 1], [60, 1], [60, 1], [55, 1], [57, 1], [57, 1], [55, 2], [64, 1], [64, 1], [62, 1], [62, 1], [60, 4]] },
  { id: 'butterfly', name: 'Butterfly Bop', em: '🦋', pop: true, gOn: true, groove: 'pop', bpm: 112, bar: 4, split: 10,
    notes: tune('G4/.5 A4/.5 G4/.5 E4/1.5 C4 | D4/.5 E4/.5 D4/.5 C4/.5 A3/2 | G4/.5 A4/.5 G4/.5 E4/1.5 C4 | A3/.5 C4/.5 D4 C4/2') },
  { id: 'weasel', name: 'Pop Goes the Weasel', em: '🐒', gOn: true, groove: 'pop', bpm: 104, bar: 3, beat: 1.5, split: 14,
    notes: tune('C4 C4/.5 D4 D4/.5 | E4/.5 G4/.5 E4/.5 C4/1.5 | C4 C4/.5 D4 D4/.5 | E4/1.5 C4/1.5 | C4 C4/.5 D4 D4/.5 | E4/.5 G4/.5 E4/.5 C4/1.5 | A4/1.5 D4 F4/.5 | E4/1.5 C4/1.5') },
  { id: 'sparkle', name: 'Sparkle Party', em: '🥳', pop: true, gOn: true, groove: 'dance', bpm: 116, bar: 4, split: 25,
    notes: tune('E4/.5 G4/.5 G4 E4/.5 G4/1.5 | A4/.5 G4/.5 E4/.5 D4/.5 C4/2 | E4/.5 G4/.5 G4 E4/.5 G4/1.5 | A4/.5 C5/.5 A4/.5 G4/.5 G4/2 | A4 A4/.5 G4/.5 E4 C4 | D4/.5 E4/.5 D4/.5 C4/.5 D4/2 | E4/.5 G4/.5 G4 E4/.5 G4/1.5 | A4/.5 G4/.5 E4/.5 D4/.5 C4/2') },
  { id: 'itsy', name: 'Itsy Bitsy Spider', em: '🕷️', bpm: 104, bar: 3, beat: 1.5, pickup: .5, split: 13, groove: 'lullaby',
    notes: [[55, .5], [60, 1], [60, .5], [60, 1], [62, .5], [64, 1.5], [64, 1], [64, .5], [62, 1], [60, .5], [62, 1], [64, .5], [60, 3],
      [64, 1.5], [64, 1], [65, .5], [67, 1.5], [67, 1.5], [65, 1], [64, .5], [65, 1], [67, .5], [64, 3]] },
  { id: 'icecream', name: 'Ice Cream Wiggle', em: '🍦', pop: true, gOn: true, groove: 'pop', bpm: 112, bar: 4, split: 11,
    notes: tune('E4/.5 F4/.5 E4/.5 D4/.5 C4 G3 | A3/.5 C4/.5 D4/.5 E4/.5 D4/2 | E4/.5 F4/.5 E4/.5 D4/.5 C4 G3 | G3/.5 A3/.5 D4 C4/2') },
  { id: 'yankee', name: 'Yankee Doodle', em: '🎩', gOn: true, groove: 'march', bpm: 132, bar: 4, split: 14,
    notes: tune('C4 C4 D4 E4 | C4 E4 D4 G3 | C4 C4 D4 E4 | C4/2 B3/2 | C4 C4 D4 E4 | F4 E4 D4 C4 | B3 G3 A3 B3 | C4/2 C4/2') },
  { id: 'parade', name: 'Pony Parade', em: '🎠', pop: true, gOn: true, groove: 'march', bpm: 112, bar: 4, split: 14,
    notes: tune('G4/1.5 G4/.5 C5 G4 | A4/1.5 A4/.5 G4/2 | E4/1.5 E4/.5 G4 E4 | E4/1.5 D4/.5 D4/2 | G4/1.5 G4/.5 C5 G4 | A4/1.5 A4/.5 G4/2 | E4 G4 D4 E4 | C4/4') },
  { id: 'ode', name: 'Ode to Joy', em: '🎉', bpm: 116, bar: 4, split: 15, groove: 'rock',
    notes: [[64, 1], [64, 1], [65, 1], [67, 1], [67, 1], [65, 1], [64, 1], [62, 1], [60, 1], [60, 1], [62, 1], [64, 1], [64, 1.5], [62, .5], [62, 2],
      [64, 1], [64, 1], [65, 1], [67, 1], [67, 1], [65, 1], [64, 1], [62, 1], [60, 1], [60, 1], [62, 1], [64, 1], [62, 1.5], [60, .5], [60, 2]] },
  { id: 'star', name: 'Shooting Star', em: '🌠', pop: true, gOn: true, groove: 'rock', bpm: 100, bar: 4, split: 10,
    notes: tune('C5/.5 A4/.5 G4/.5 E4/.5 D4 C4 | D4/.5 E4/.5 G4 A4/2 | E4/.5 G4/.5 A4 C5/.5 A4/.5 G4 | C5/.5 A4/.5 G4/.5 E4/.5 D4 E4 | D4/.5 C4/.5 D4 C4/2') },
  { id: 'jingle', name: 'Jingle Bells', em: '🔔', bpm: 120, bar: 4, split: 11, groove: 'pop',
    notes: [[64, 1], [64, 1], [64, 2], [64, 1], [64, 1], [64, 2], [64, 1], [67, 1], [60, 1.5], [62, .5], [64, 4],
      [65, 1], [65, 1], [65, 1], [65, 1], [65, 1], [64, 1], [64, 1], [64, .5], [64, .5], [67, 1], [67, 1], [65, 1], [62, 1], [60, 4]] },
];
const START_SONGS = 4, OPEN_PER_SONG = 2; // finishing a new song opens two more
const INSTS = [
  { id: 'piano', name: 'Piano', need: 0 },
  { id: 'musicbox', name: 'Music Box', need: 0 },
  { id: 'bells', name: 'Bells', need: 1 },
  { id: 'harp', name: 'Harp', need: 2 },
  { id: 'xylo', name: 'Xylophone', need: 3 },
  { id: 'flute', name: 'Flute', need: 4 },
];
const MAGIC_AT = 5; // different songs finished -> Music Magic pony
const MODES = [
  { id: 'glow', label: 'Glow', say: 'Follow the glow!' },
  { id: 'think', label: 'Think', say: 'Play it from memory!' },
  { id: 'beat', label: 'Beat', say: 'Play to the beat! Tap when the note lands!' },
];
/* Build My Song */
const ROWS = [72, 69, 67, 64, 62, 60];       // C major pentatonic, high to low
const ROW_PAL = [5, 4, 3, 2, 1, 0];
const DRUMS = ['', 'boom', 'clap', 'sparkle'];
const TEMPO = { turtle: 84, pony: 104, bunny: 126 };
const TEMPO_UI = [['turtle', '🐢', 'Slow turtle!', 'Slow'], ['pony', '🦄', 'Pony speed!', 'Medium'], ['bunny', '🐰', 'Fast bunny!', 'Fast']];
/* ---- the drum beat: kick k, snare s, clap c, closed hat h, open hat o, shaker t, rim r.
   One bar of sixteenths per meter: b4 = 4/4, b3 = waltz, b6 = 6/8 (bar of 3 with a 1.5 beat).
   X loud, x normal, o soft, . rest. */
const BEATS = [
  { id: 'off', em: '🤫', name: 'No Beat', say: 'No beat. Shh!' },
  { id: 'pop', em: '🎤', name: 'Pop', say: 'Pop beat!',
    b4: { k: 'X.......X.x.....', s: '....X.......X...', c: '....o.......o...', h: 'x.o.x.o.x.o.x.o.' },
    b3: { k: 'X...........', s: '....x...x...', h: 'x.o.x.o.x.o.' },
    b6: { k: 'X.....o.....', s: '......X.....', h: 'x.o.o.x.o.o.' } },
  { id: 'dance', em: '💃', name: 'Dance', say: 'Dance beat!',
    b4: { k: 'X...X...X...X...', c: '....X.......X...', o: '..x...x...x...x.', t: 'o.o.o.o.o.o.o.o.' },
    b3: { k: 'X...X...X...', c: '....x...x...', o: '..x...x...x.' },
    b6: { k: 'X.....X.....', c: '......X.....', o: '..x.x...x.x.' } },
  { id: 'hiphop', em: '😎', name: 'Hip Hop', say: 'Hip hop beat!',
    b4: { k: 'X......x..X.....', s: '....X.......X...', h: 'x.x.x.x.x.x.x.xo' },
    b3: { k: 'X......x....', s: '....X.......', h: 'x.x.x.x.x.x.' },
    b6: { k: 'X....x......', s: '......X.....', h: 'x.x.x.x.x.x.' } },
  { id: 'rock', em: '🎸', name: 'Rock', say: 'Rock beat!',
    b4: { k: 'X.....x.X.......', s: '....X.......X...', h: 'x.x.x.x.x.x.x.o.' },
    b3: { k: 'X.......x...', s: '....X...X...', h: 'x.x.x.x.x.x.' },
    b6: { k: 'X...x.......', s: '......X.....', h: 'x.x.x.x.x.x.' } },
  { id: 'lullaby', em: '🌙', name: 'Sleepy', say: 'Sleepy beat!',
    b4: { k: 'o.......o.......', r: '....o.......o...', t: '..o...o...o...o.' },
    b3: { k: 'o...........', r: '....o...o...', t: '..o...o...o.' },
    b6: { k: 'o...........', r: '......o.....', t: '..o.o...o.o.' } },
  { id: 'march', em: '🥁', name: 'March', say: 'Marching beat!',
    b4: { k: 'X...x...X...x...', s: '....X.x.....X.xx' },
    b3: { k: 'X...x...x...', s: '....x.x.x.xx' },
    b6: { k: 'X.....X.....', s: '..x.x...x.xx' } },
];
const beatById = id => BEATS.find(b => b.id === id) || BEATS[0];
const VEL = { X: 1, x: .75, o: .45 };
BEATS.forEach(b => ['b4', 'b3', 'b6'].forEach(mt => {
  if (!b[mt]) return;
  const out = {}; for (const v in b[mt]) out[v] = [...b[mt][v]].map(ch => VEL[ch] || 0); b[mt] = out;
}));
const PICS = [['🦄', 'Unicorn'], ['🌈', 'Rainbow'], ['⭐', 'Star'], ['🌸', 'Flower'], ['🦋', 'Butterfly'], ['🍭', 'Candy'],
  ['🎀', 'Bow'], ['🐱', 'Kitty'], ['🐶', 'Puppy'], ['🌙', 'Moon'], ['🍓', 'Berry'], ['🎂', 'Cake']];

/* precompute note starts and auto-harmony (C, F or G per bar) */
SONGS.forEach(s => {
  s.beat = s.beat || 1; s.pickup = s.pickup || 0;
  s.meter = s.bar === 4 ? 'b4' : s.beat === 1.5 ? 'b6' : 'b3';
  // a tune's bars must each add up (the first may be a pickup); tests read barErr
  const bs = s.notes.bars; s.barErr = bs ? bs.map((v, i) => (Math.abs(v - (i === 0 && s.pickup ? s.pickup : s.bar)) > 1e-6 ? i : -1)).filter(i => i >= 0) : [];
  if (s.barErr.length) console.error('song.js: bars do not add up in', s.id, s.barErr);
  let b = 0; s.starts = s.notes.map(n => { const st = b; b += n[1]; return st; }); s.len = b;
  s.keys = [...new Set(s.notes.map(n => n[0]))].sort((a, c) => a - c);
  const shift = s.pickup ? s.bar - s.pickup : 0;
  s.barOf = beat => Math.floor((beat + shift + 1e-6) / s.bar);
  s.barStart = i => i * s.bar - shift;
  const nb = s.barOf(s.len - .01) + 1, score = [];
  for (let i = 0; i < nb; i++) score.push({ C: 0, F: 0, G: 0 });
  const CH = { C: [0, 4, 7], F: [5, 9, 0], G: [7, 11, 2] };
  s.notes.forEach((n, i) => {
    const bi = s.barOf(s.starts[i]), w = n[1] * (Math.abs(s.starts[i] - s.barStart(bi)) < 1e-6 ? 1.6 : 1);
    for (const k in CH) if (CH[k].includes(n[0] % 12)) score[bi][k] += w;
  });
  s.chords = score.map(sc => (sc.C >= sc.G && sc.C >= sc.F) ? 'C' : sc.G >= sc.F ? 'G' : 'F');
  s.chords[nb - 1] = 'C';
});

/* ============================================================ state */
function st() {
  const S = US.state;
  if (!S.song || typeof S.song !== 'object') S.song = {};
  const m = S.song;
  if (!m.done || typeof m.done !== 'object') m.done = {};
  if (!Array.isArray(m.mine)) m.mine = [];
  if (!INSTS.some(i => i.id === m.inst)) m.inst = 'piano';
  if (!MODES.some(x => x.id === m.mode)) m.mode = 'glow';
  if (!TEMPO[m.tempo]) m.tempo = 'turtle';
  if (!m.beatOn || typeof m.beatOn !== 'object') m.beatOn = {};
  if (!m.draft || !Array.isArray(m.draft.g) || m.draft.g.length !== 7) m.draft = { g: blankGrid(), steps: 8 };
  // a draft from before the beat picker gets Pop (or none if the grown-up turned the music off)
  if (!BEATS.some(b => b.id === m.draft.beat)) m.draft.beat = musicOn() ? 'pop' : 'off';
  return m;
}
const blankGrid = () => Array.from({ length: 7 }, () => new Array(16).fill(0));
const doneCount = () => Object.keys(st().done).length;
const songsOpen = () => Math.min(SONGS.length, START_SONGS + doneCount() * OPEN_PER_SONG);
// a song she has finished never locks again, even if the list order changes
const songOpen = s => SONGS.indexOf(s) < songsOpen() || !!st().done[s.id];
const musicOn = () => !(US.state.settings.music <= 0);
/* the finish-the-song beat: her choice per song, else on for the new beat songs */
const beatOnFor = s => { const m = st(); return s.id in m.beatOn ? !!m.beatOn[s.id] : !!s.gOn && musicOn(); };
const instOpen = i => doneCount() >= i.need;
const instById = id => INSTS.find(i => i.id === id) || INSTS[0];
const activePony = () => US.stable.active() || US.pony.DEFAULT;

/* ============================================================ audio engine */
const A = { ac: null, bus: null, beat: null, cache: {}, waves: {}, stats: {} };
const BEAT_LVL = .3;
const soundOn = () => US.state.settings.sound !== false;
function eng() {
  if (A.ac) { if (A.ac.state === 'suspended') A.ac.resume(); return A.ac; }
  const ac = US.audio && US.audio(); if (!ac) return null;
  A.ac = ac; if (ac.state === 'suspended') ac.resume();
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 3.5; comp.attack.value = .004; comp.release.value = .25;
  const master = ac.createGain(); master.gain.value = .9; master.connect(comp); comp.connect(ac.destination);
  const rev = ac.createConvolver(); rev.buffer = impulse(ac, 2.6);
  const pre = ac.createDelay(.1); pre.delayTime.value = .018;
  const wet = ac.createGain(); wet.gain.value = .26;
  pre.connect(rev); rev.connect(wet); wet.connect(master);
  A.bus = ac.createGain(); A.bus.gain.value = .85; A.bus.connect(master); A.bus.connect(pre);
  // the beat: mostly dry (a drum in a big hall turns to mush), a touch of room, under the melody
  A.beat = ac.createGain(); A.beat.gain.value = BEAT_LVL; A.beat.connect(master);
  const bsend = ac.createGain(); bsend.gain.value = .1; A.beat.connect(bsend); bsend.connect(pre);
  return ac;
}
/* a soft hall: stereo noise, exponential decay, getting darker as it fades */
function impulse(ac, secs) {
  const sr = ac.sampleRate, len = Math.floor(sr * secs), b = ac.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch); let lp = 0;
    for (let i = 0; i < len; i++) {
      const k = i / len, a = .55 - .45 * k; // one-pole lowpass closing over time
      lp += a * ((Math.random() * 2 - 1) - lp);
      d[i] = lp * Math.pow(1 - k, 2.4) * (i < sr * .004 ? i / (sr * .004) : 1);
    }
  }
  return b;
}
function wave(name, amps) {
  if (A.waves[name]) return A.waves[name];
  const re = new Float32Array(amps.length + 1), im = new Float32Array(amps.length + 1);
  amps.forEach((a, i) => { im[i + 1] = a; });
  return (A.waves[name] = A.ac.createPeriodicWave(re, im));
}
function noiseBuf() {
  if (A.cache.noise) return A.cache.noise;
  const ac = A.ac, len = ac.sampleRate, b = ac.createBuffer(1, len, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return (A.cache.noise = b);
}
function noiseHit(t, out, type, freq, q, peak, tau, len) {
  const ac = A.ac, s = ac.createBufferSource(); s.buffer = noiseBuf();
  const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + .002); g.gain.setTargetAtTime(0, t + .003, tau);
  s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * .5); s.stop(t + (len || tau * 8) + .05);
}
function osc(t, end, freq, out, type) {
  const o = A.ac.createOscillator(); if (typeof type === 'object') o.setPeriodicWave(type); else o.type = type || 'sine';
  o.frequency.value = freq; o.connect(out); o.start(t); o.stop(end); return o;
}
const hz = m => 440 * Math.pow(2, (m - 69) / 12);

const VOICES = {
  /* soft piano: two slightly detuned strings, filter closing as the note decays */
  piano(t, m, dur, v, out) {
    const ac = A.ac, f = hz(m), g = ac.createGain(), lp = ac.createBiquadFilter();
    lp.type = 'lowpass'; lp.Q.value = .4;
    lp.frequency.setValueAtTime(Math.min(f * 7, 7500), t); lp.frequency.exponentialRampToValueAtTime(Math.max(f * 1.7, 520), t + 1.4);
    const w = wave('piano', [1, .5, .28, .16, .1, .06, .04, .025, .015]);
    const rt = t + Math.max(dur, .14), end = rt + .9;
    [-4, 3].forEach(det => { const o = osc(t, end, f, lp, w); o.detune.value = det; });
    lp.connect(g); g.connect(out);
    const pk = v * .17, dk = Math.max(.5, 2.4 - (m - 48) * .045);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(pk, t + .005);
    g.gain.setTargetAtTime(pk * .4, t + .01, .14);
    if (rt > t + .3) g.gain.setTargetAtTime(.0001, t + .3, dk / 2.2);
    g.gain.setTargetAtTime(.0001, rt, .11);
    noiseHit(t, out, 'bandpass', Math.min(f * 4, 5000), .9, v * .035, .012);
  },
  /* music box: a tine an octave up with a little inharmonic ping */
  musicbox(t, m, dur, v, out) {
    const ac = A.ac, f = hz(m + 12);
    [[1, 1, .55], [3, .14, .12], [5.95, .05, .04]].forEach(([mul, a, tau]) => {
      const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a * .26, t + .002);
      g.gain.setTargetAtTime(0, t + .003, tau); g.connect(out); osc(t, t + tau * 9 + .1, f * mul, g);
    });
  },
  /* FM bell (glockenspiel register): modulation index falls, so it starts bright and rings pure */
  bells(t, m, dur, v, out) {
    const ac = A.ac, f = hz(m + 12), g = ac.createGain(), mg = ac.createGain();
    const end = t + 3.2;
    const car = osc(t, end, f, g);
    const mod = osc(t, end, f * 3.5, mg); mg.connect(car.frequency);
    mg.gain.setValueAtTime(f * 2.4, t); mg.gain.exponentialRampToValueAtTime(f * .08, t + 1.4);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * .2, t + .002); g.gain.setTargetAtTime(0, t + .004, .7);
    g.connect(out);
    const g2 = ac.createGain(); g2.gain.setValueAtTime(0, t); g2.gain.linearRampToValueAtTime(v * .07, t + .003); g2.gain.setTargetAtTime(0, t + .004, .35);
    g2.connect(out); osc(t, t + 2.2, f * .5, g2);
    void mod;
  },
  /* plucked harp: Karplus-Strong, tuned exactly with playbackRate */
  harp(t, m, dur, v, out) {
    const ac = A.ac, f = hz(m), k = ks(m), s = ac.createBufferSource();
    s.buffer = k.buf; s.playbackRate.value = f * (k.N + .5) / ac.sampleRate;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.min(f * 6, 6500); lp.Q.value = .3;
    const g = ac.createGain(); g.gain.value = v * .5;
    s.connect(lp); lp.connect(g); g.connect(out); s.start(t); s.stop(t + 3);
    const g2 = ac.createGain(); g2.gain.setValueAtTime(0, t); g2.gain.linearRampToValueAtTime(v * .06, t + .004); g2.gain.setTargetAtTime(0, t + .005, .5);
    g2.connect(out); osc(t, t + 2.5, f, g2);
  },
  /* flute: soft harmonics, breath noise, delayed vibrato */
  flute(t, m, dur, v, out) {
    const ac = A.ac, f = hz(m + 12), g = ac.createGain(), lp = ac.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = Math.min(f * 5, 7000);
    const rt = t + Math.max(dur, .18), end = rt + .5;
    const o = osc(t, end, f, lp, wave('flute', [1, .3, .1, .04, .015]));
    const lfo = ac.createOscillator(); lfo.frequency.value = 5.2; lfo.start(t); lfo.stop(end);
    const vg = ac.createGain(); vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * .006, t + .4);
    lfo.connect(vg); vg.connect(o.frequency);
    lp.connect(g); g.connect(out);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * .2, t + .06); g.gain.linearRampToValueAtTime(v * .16, t + .2);
    g.gain.setValueAtTime(v * .16, rt); g.gain.setTargetAtTime(0, rt, .07);
    const s = ac.createBufferSource(); s.buffer = noiseBuf(); s.loop = true;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f * 1.5; bp.Q.value = 1.4;
    const ng = ac.createGain(); ng.gain.setValueAtTime(0, t); ng.gain.linearRampToValueAtTime(v * .06, t + .03); ng.gain.linearRampToValueAtTime(v * .014, t + .22);
    ng.gain.setValueAtTime(v * .014, rt); ng.gain.setTargetAtTime(0, rt, .05);
    s.connect(bp); bp.connect(ng); ng.connect(out); s.start(t); s.stop(end);
  },
  /* xylophone: bright wooden bar, quick decay, mallet tick */
  xylo(t, m, dur, v, out) {
    const ac = A.ac, f = hz(m + 12);
    [[1, 1, .2], [3, .22, .05], [6.2, .07, .02]].forEach(([mul, a, tau]) => {
      const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a * .32, t + .0015);
      g.gain.setTargetAtTime(0, t + .002, tau); g.connect(out); osc(t, t + tau * 9 + .1, f * mul, g);
    });
    noiseHit(t, out, 'bandpass', 3200, 1, v * .05, .006);
  },
};
/* Karplus-Strong buffer per pitch, cached */
function ks(m) {
  const key = 'ks' + m; if (A.cache[key]) return A.cache[key];
  const ac = A.ac, sr = ac.sampleRate, f = hz(m), N = Math.max(4, Math.floor(sr / f - .5));
  const len = Math.floor(sr * 2.8), b = ac.createBuffer(1, len, sr), d = b.getChannelData(0);
  const ring = new Float32Array(N); let mean = 0;
  for (let i = 0; i < N; i++) { const tri = 1 - 2 * Math.abs((i / N) * 2 - 1); ring[i] = .55 * (Math.random() * 2 - 1) + .6 * tri; mean += ring[i]; }
  mean /= N; for (let i = 0; i < N; i++) ring[i] -= mean;
  for (let p = 0; p < 2; p++) { let prev = ring[N - 1]; for (let i = 0; i < N; i++) { const c = ring[i]; ring[i] = (c + prev) * .5; prev = c; } }
  const T60 = Math.max(.9, 2.2 - (m - 60) * .05), rho = Math.exp(-6.9 / (T60 * f)); // one update per period
  let idx = 0, peak = 0;
  for (let i = 0; i < len; i++) {
    const a = ring[idx], nb = ring[(idx + 1) % N];
    d[i] = a; if (i < N * 4 && Math.abs(a) > peak) peak = Math.abs(a);
    ring[idx] = rho * .5 * (a + nb); idx = (idx + 1) % N;
  }
  const sc = .8 / (peak || 1); for (let i = 0; i < len; i++) d[i] *= sc;
  return (A.cache[key] = { buf: b, N });
}
const DRUM = {
  boom(t, v, out) {
    const ac = A.ac, g = ac.createGain(), o = ac.createOscillator();
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(46, t + .28);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v * .7, t + .005); g.gain.setTargetAtTime(.0001, t + .02, .13);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + .9);
    noiseHit(t, out, 'lowpass', 1800, .5, v * .07, .008);
  },
  clap(t, v, out) {
    [0, .011, .022].forEach(d => noiseHit(t + d, out, 'bandpass', 1250, 1.1, v * .32, .007, .04));
    noiseHit(t + .03, out, 'bandpass', 1100, .9, v * .22, .055);
  },
  sparkle(t, v, out) {
    [96, 100, 103, 108].forEach((m, i) => {
      const g = A.ac.createGain(), tt = t + i * .032;
      g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(v * .05, tt + .002); g.gain.setTargetAtTime(0, tt + .003, .14);
      g.connect(out); osc(tt, tt + 1.2, hz(m), g);
    });
    noiseHit(t, out, 'highpass', 7000, .7, v * .05, .03);
  },
};
function play(inst, t, m, dur, v, out) {
  if (!soundOn() || !eng()) return;
  try { (VOICES[inst] || VOICES.piano)(t, m, dur, v, out || A.bus); } catch (e) { console.warn(e); }
}
function drum(kind, t, v, out) {
  if (!soundOn() || !eng() || !DRUM[kind]) return;
  try { DRUM[kind](t, v, out || A.bus); } catch (e) { console.warn(e); }
}
/* the beat kit: synthesized, no samples. v = velocity 0-1 */
const KIT = {
  k(t, v, out) { // kick: a sine thump falling from 150 to 48 Hz, plus a soft click
    const ac = A.ac, g = ac.createGain(), o = ac.createOscillator();
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(48, t + .11);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v * .8, t + .004); g.gain.setTargetAtTime(.0001, t + .03, .09);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + .55);
    noiseHit(t, out, 'lowpass', 2400, .5, v * .05, .004);
  },
  s(t, v, out) { // snare: a short tone body and a burst of bright noise
    const ac = A.ac, g = ac.createGain(), o = ac.createOscillator(); o.type = 'triangle';
    o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(160, t + .08);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * .22, t + .002); g.gain.setTargetAtTime(0, t + .004, .035);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + .3);
    noiseHit(t, out, 'highpass', 1500, .7, v * .26, .045, .3);
  },
  c(t, v, out) { // clap: three quick slaps and a tail
    [0, .01, .02].forEach(d => noiseHit(t + d, out, 'bandpass', 1300, 1.2, v * .26, .006, .03));
    noiseHit(t + .028, out, 'bandpass', 1150, .9, v * .18, .05);
  },
  h(t, v, out) { noiseHit(t, out, 'highpass', 7500, .8, v * .09, .014, .12); },  // closed hat
  o(t, v, out) { noiseHit(t, out, 'highpass', 6500, .8, v * .08, .09, .5); },    // open hat
  t(t, v, out) { // shaker: a soft swish with a little attack
    const ac = A.ac, s = ac.createBufferSource(); s.buffer = noiseBuf();
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 6200; f.Q.value = 1.1;
    const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * .07, t + .012); g.gain.setTargetAtTime(0, t + .014, .025);
    s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * .5); s.stop(t + .25);
  },
  r(t, v, out) { // rim / finger snap: a wooden tick
    const ac = A.ac, g = ac.createGain(), o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = 1750;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * .12, t + .001); g.gain.setTargetAtTime(0, t + .002, .012);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + .15);
    noiseHit(t, out, 'bandpass', 2600, 1.4, v * .1, .01);
  },
};
/* every drum of a style at one sixteenth of the bar; returns true if the kick plays (for the pulse) */
function grooveHit(style, meter, idx, t, out, gain) {
  const b = beatById(style), pat = b[meter] || b.b4; if (!pat || !soundOn() || !A.ac || !out) return false;
  let kick = false;
  for (const v in pat) {
    const vel = pat[v][idx % pat[v].length]; if (!vel) continue;
    try { KIT[v](t, vel * (gain || 1), out); } catch (e) { console.warn(e); }
    if (v === 'k') kick = true;
  }
  if (A.stats) A.stats[style] = (A.stats[style] || 0) + 1;
  return kick;
}
/* one or two bars of a beat on its own, to hear a style when it is picked */
let PV = null;
function previewGroove(style, meter, spb, bars) {
  if (!eng() || !soundOn() || style === 'off') return;
  if (PV) { const old = PV; old.gain.setTargetAtTime(0, A.ac.currentTime, .03); setTimeout(() => { try { old.disconnect(); } catch (e) {} }, 300); }
  const g = A.ac.createGain(); g.connect(A.beat); PV = g;
  const per = meter === 'b4' ? 16 : 12, t0 = A.ac.currentTime + .06;
  for (let i = 0; i < per * (bars || 1); i++) grooveHit(style, meter, i % per, t0 + i * spb / 4, g, .9);
  grooveHit(style, meter, 0, t0 + per * (bars || 1) * spb / 4, g, .9); // land on the one
  setTimeout(() => { if (PV === g) PV = null; try { g.disconnect(); } catch (e) {} }, (per * (bars || 1) * spb / 4 + 1.5) * 1000);
}
const now = () => (eng() ? A.ac.currentTime : 0);
const CHORD = { C: { bass: 48, tri: [55, 60, 64] }, F: { bass: 53, tri: [57, 60, 65] }, G: { bass: 43, tri: [55, 59, 62] } };
function chordHit(ch, t, v, out, bass) {
  const c = CHORD[ch] || CHORD.C;
  if (bass !== false) play('piano', t, c.bass, .9, .5 * v, out);
  c.tri.forEach(m => play('piano', t + (bass === false ? 0 : 0), m, .7, .2 * v, out));
}

/* ============================================================ icons */
const IC = {
  heart: c => `<path d="M20 35C6 25 3 17 7 11c3.6-5 10-4 13 1 3-5 9.4-6 13-1 4 6 1 14-13 24z" fill="#fff"/><ellipse cx="13" cy="14" rx="3.2" ry="2" fill="${c}" opacity=".35" transform="rotate(-30 13 14)"/>`,
  flower: c => `<g fill="#fff"><circle cx="20" cy="10.5" r="7"/><circle cx="29" cy="17" r="7"/><circle cx="25.6" cy="27.6" r="7"/><circle cx="14.4" cy="27.6" r="7"/><circle cx="11" cy="17" r="7"/></g><circle cx="20" cy="20" r="5.5" fill="${c}"/>`,
  star: () => `<path d="M20 3l5 11 12 1.4-9 8.2 2.6 11.8L20 29.6 9.4 35.4 12 23.6 3 15.4 15 14z" fill="#fff" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>`,
  butterfly: c => `<g fill="#fff"><path d="M19 19C15 9 4 5 3.5 12c-.4 5 4 8 11 8.5C8 22 5 27 8 31c3 3.5 9-1 11-8z"/><path d="M21 19c4-10 15-14 15.5-7 .4 5-4 8-11 8.5 6.5 1.5 9.5 6.5 6.5 10.5-3 3.5-9-1-11-8z"/></g><rect x="18.4" y="11" width="3.2" height="20" rx="1.6" fill="${c}"/><path d="M19 11l-3-5M21 11l3-5" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`,
  moon: c => `<path d="M26 4a16 16 0 1 0 10 25A13 13 0 0 1 26 4z" fill="#fff"/><circle cx="16" cy="22" r="2.2" fill="${c}" opacity=".4"/><circle cx="21" cy="29" r="1.6" fill="${c}" opacity=".4"/>`,
  gem: c => `<path d="M10 7h20l8 10-18 19L2 17z" fill="#fff" stroke="#fff" stroke-width="2" stroke-linejoin="round"/><path d="M2 17h36M10 7l5 10 5-10 5 10 5-10M15 17l5 19 5-19" fill="none" stroke="${c}" stroke-opacity=".5" stroke-width="1.6" stroke-linejoin="round"/>`,
  boom: c => `<ellipse cx="20" cy="13" rx="14" ry="6" fill="#fff"/><path d="M6 13v13c0 3.3 6.3 6 14 6s14-2.7 14-6V13c0 3.3-6.3 6-14 6S6 16.3 6 13z" fill="#fff"/><path d="M8 20l6 10M20 20v11M32 20l-6 10" stroke="${c}" stroke-width="2" opacity=".55"/><path d="M27 2l-5 9M33 4l-8 8" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`,
  clap: c => `<g transform="rotate(-20 14 22)"><rect x="7" y="9" width="13" height="24" rx="6.5" fill="#fff"/></g><g transform="rotate(20 26 22)"><rect x="20" y="9" width="13" height="24" rx="6.5" fill="#fff"/></g><path d="M6 6l3 3M20 2v4M34 6l-3 3" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><path d="M20 14v14" stroke="${c}" stroke-width="2" opacity=".4"/>`,
  sparkle: () => `<path d="M18 3Q18 18 33 18Q18 18 18 33Q18 18 3 18Q18 18 18 3Z" fill="#fff"/><path d="M32 25Q32 31 38 31Q32 31 32 37Q32 31 26 31Q32 31 32 25Z" fill="#fff"/>`,
  cloud: c => `<path d="M11 31a7 7 0 0 1-1-14 9 9 0 0 1 17-3.4A7.5 7.5 0 0 1 30 31z" fill="#fff"/><circle cx="15" cy="23" r="1.8" fill="${c}" opacity=".5"/><circle cx="25" cy="23" r="1.8" fill="${c}" opacity=".5"/><path d="M17.5 26.5q2.5 2 5 0" stroke="${c}" stroke-opacity=".5" stroke-width="1.8" fill="none" stroke-linecap="round"/>`,
  drum: c => `<path d="M7 16v13c0 3.3 5.8 6 13 6s13-2.7 13-6V16" fill="${c}"/><ellipse cx="20" cy="16" rx="13" ry="5.5" fill="#fff"/><path d="M8.5 22l5 9M20 23v11M31.5 22l-5 9" stroke="#fff" stroke-width="2.2" opacity=".8"/><path d="M14 3l5 10M27 3l-5 10" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle cx="13.5" cy="3" r="2.6" fill="#fff"/><circle cx="27.5" cy="3" r="2.6" fill="#fff"/>`,
};
const icon = (name, c) => `<svg viewBox="0 0 40 40" aria-hidden="true">${IC[name](c || '#a46bff')}</svg>`;
const NOTE_SVG = c => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 17.5V5l11-2.5v12.5" fill="none" stroke="${c}" stroke-width="2.6" stroke-linejoin="round"/><ellipse cx="6.5" cy="17.8" rx="3.6" ry="2.8" fill="${c}"/><ellipse cx="17.5" cy="15.3" rx="3.6" ry="2.8" fill="${c}"/><path d="M9 8.5l11-2.5" stroke="${c}" stroke-width="2.4"/></svg>`;
const NOTE1_SVG = c => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 18V3c2 3 7 3.5 7 8" fill="none" stroke="${c}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="8.5" cy="18.2" rx="4" ry="3.1" fill="${c}"/></svg>`;
const UI = {
  back: () => `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M24 8L11 20l13 12" fill="none" stroke="#a46bff" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  play: () => `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M12 7l22 13-22 13z" fill="#fff" stroke="#fff" stroke-width="3" stroke-linejoin="round"/></svg>`,
  stop: () => `<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="9" y="9" width="22" height="22" rx="5" fill="#fff"/></svg>`,
  trash: () => `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M9 12h22l-2 22H11z" fill="#fff"/><rect x="6" y="7" width="28" height="5" rx="2.5" fill="#fff"/><rect x="16" y="3" width="8" height="5" rx="2" fill="#fff"/><path d="M16 17v12M24 17v12" stroke="#4aa8ff" stroke-width="2.6" stroke-linecap="round"/></svg>`,
  save: () => `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 35C6 25 3 17 7 11c3.6-5 10-4 13 1 3-5 9.4-6 13-1 4 6 1 14-13 24z" fill="#fff"/><path d="M20 14v12M14 20h12" stroke="#ff6fae" stroke-width="3.4" stroke-linecap="round"/></svg>`,
  again: () => `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M31 20a11 11 0 1 1-4-8.5" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round"/><path d="M29 4v9h-9" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  next: () => `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M8 20h22M21 10l10 10-10 10" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  grid: () => `<svg viewBox="0 0 40 40" aria-hidden="true"><g fill="#fff"><rect x="5" y="5" width="13" height="13" rx="4"/><rect x="22" y="5" width="13" height="13" rx="4"/><rect x="5" y="22" width="13" height="13" rx="4"/><rect x="22" y="22" width="13" height="13" rx="4"/></g></svg>`,
  ear: () => `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M7 15h6l9-7v24l-9-7H7z" fill="#fff" stroke="#fff" stroke-width="2" stroke-linejoin="round"/><g fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round"><path d="M27 14c2.6 3.4 2.6 8.6 0 12"/><path d="M31.5 10c4.8 5.8 4.8 14.2 0 20"/></g></svg>`,
  arrow: c => `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 36L6 18h8V4h12v14h8z" fill="${c}" stroke="#fff" stroke-width="3" stroke-linejoin="round"/></svg>`,
  modeglow: () => `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17" fill="#fff3a6" opacity=".9"/><path d="M20 6l4 9 10 1.2-7.5 6.8 2.2 9.8L20 28l-8.7 4.8 2.2-9.8L6 16.2 16 15z" fill="#ffc21a" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg>`,
  modethink: () => `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M11 27a7 7 0 0 1-1-14 9 9 0 0 1 17-3 7 7 0 0 1 4 13 6 6 0 0 1-7 4z" fill="#fff" stroke="#a46bff" stroke-width="2.6" stroke-linejoin="round"/><circle cx="11" cy="32" r="2.6" fill="#a46bff"/><circle cx="6" cy="37" r="1.6" fill="#a46bff"/><path d="M20 10l1.8 4 4.2.4-3.2 2.8 1 4.2-3.8-2.2-3.8 2.2 1-4.2-3.2-2.8 4.2-.4z" fill="#ff6fae"/></svg>`,
  modebeat: () => `<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="4" y="3" width="9" height="34" rx="4.5" fill="#ffd0e6"/><rect x="15.5" y="3" width="9" height="34" rx="4.5" fill="#fff09a"/><rect x="27" y="3" width="9" height="34" rx="4.5" fill="#aad6ff"/><circle cx="8.5" cy="12" r="4.5" fill="#ff6b8b"/><circle cx="20" cy="22" r="4.5" fill="#ffb100"/><circle cx="31.5" cy="31" r="4.5" fill="#4aa8ff"/></svg>`,
  lock: () => US.icon('lock'),
  drum: () => `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M6 18v11c0 3.6 6.3 6.5 14 6.5S34 32.6 34 29V18" fill="#ff8fc8" stroke="#d84f96" stroke-width="2"/><path d="M9 24l4 9M20 25v10M31 24l-4 9" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><ellipse cx="20" cy="18" rx="14" ry="6" fill="#fff6fb" stroke="#d84f96" stroke-width="2"/><path d="M12 3l6 12M28 3l-6 12" stroke="#a0703a" stroke-width="3" stroke-linecap="round"/><circle cx="11.5" cy="3.5" r="3" fill="#a46bff"/><circle cx="28.5" cy="3.5" r="3" fill="#a46bff"/><path class="slash" d="M5 5l30 30" stroke="#a46bff" stroke-width="4.5" stroke-linecap="round"/></svg>`,
};
const INST_ART = {
  piano: `<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="5" y="13" width="54" height="38" rx="8" fill="#fff" stroke="#a46bff" stroke-width="3.5"/><rect x="5" y="13" width="54" height="9" rx="4" fill="#d6bcff"/><g stroke="#d6bcff" stroke-width="2"><path d="M16 22v29M27 22v29M38 22v29M49 22v29"/></g><g fill="#5a3a86"><rect x="13" y="22" width="6" height="16" rx="2"/><rect x="24" y="22" width="6" height="16" rx="2"/><rect x="35" y="22" width="6" height="16" rx="2"/><rect x="46" y="22" width="6" height="16" rx="2"/></g></svg>`,
  musicbox: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M8 27l7-13h32l7 13z" fill="#ffd0e6" stroke="#d93a7a" stroke-width="3" stroke-linejoin="round"/><rect x="8" y="27" width="46" height="27" rx="5" fill="#ff9fcc" stroke="#d93a7a" stroke-width="3"/><path d="M31 48c-6-4-7.5-7-6-9.4 1.4-2 4.2-1.6 6 .6 1.8-2.2 4.6-2.6 6-.6 1.5 2.4 0 5.4-6 9.4z" fill="#fff"/><path d="M54 40h5v-9" stroke="#a46bff" stroke-width="3.2" fill="none" stroke-linecap="round"/><circle cx="59" cy="29" r="3.6" fill="#a46bff"/><path d="M14 8l2 3M22 5v4" stroke="#ffd23f" stroke-width="3" stroke-linecap="round"/></svg>`,
  bells: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 9c-10 0-15 8-15 18v9l-6 9h42l-6-9v-9c0-10-5-18-15-18z" fill="#ffd23f" stroke="#cf9d00" stroke-width="3" stroke-linejoin="round"/><circle cx="32" cy="50" r="5.5" fill="#cf9d00"/><path d="M25 19c-3 2-4 6-4 10" stroke="#fff" stroke-width="3.4" stroke-linecap="round" fill="none"/><path d="M32 9c-5-6-12-5-11 0 1 3 7 1 11 0 4 1 10 3 11 0 1-5-6-6-11 0z" fill="#ff6b8b" stroke="#d93a63" stroke-width="2" stroke-linejoin="round"/></svg>`,
  harp: `<svg viewBox="0 0 64 64" aria-hidden="true"><g stroke-width="2.2" stroke-linecap="round"><path d="M21 15v39" stroke="#ff6b8b"/><path d="M27 19v35" stroke="#ff9f45"/><path d="M33 25v29" stroke="#ffc21a"/><path d="M39 31v23" stroke="#3fd28a"/><path d="M45 36v18" stroke="#4aa8ff"/></g><path d="M14 57V9c11 1 17 10 23 18s12 12 18 12v18z" fill="none" stroke="#d49a2a" stroke-width="5.5" stroke-linejoin="round"/><circle cx="14" cy="9" r="4" fill="#ffd23f" stroke="#d49a2a" stroke-width="2"/></svg>`,
  xylo: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M5 22l54-6M5 46l54 6" stroke="#c9a6ff" stroke-width="4" stroke-linecap="round"/><g stroke="#fff" stroke-width="1.5"><rect x="7" y="13" width="8" height="40" rx="3" fill="#ff6b8b"/><rect x="17.5" y="15" width="8" height="36" rx="3" fill="#ff9f45"/><rect x="28" y="17" width="8" height="32" rx="3" fill="#ffd23f"/><rect x="38.5" y="19" width="8" height="28" rx="3" fill="#3fd28a"/><rect x="49" y="21" width="8" height="24" rx="3" fill="#4aa8ff"/></g><path d="M18 4l12 16M46 4L34 20" stroke="#a0703a" stroke-width="3" stroke-linecap="round"/><circle cx="17" cy="3.5" r="4" fill="#a46bff"/><circle cx="47" cy="3.5" r="4" fill="#a46bff"/></svg>`,
  flute: `<svg viewBox="0 0 64 64" aria-hidden="true"><g transform="rotate(-32 32 34)"><rect x="2" y="29" width="60" height="11" rx="5.5" fill="#cfe8ff" stroke="#4aa8ff" stroke-width="3"/><rect x="2" y="29" width="10" height="11" rx="4" fill="#aad6ff"/><g fill="#2a7cd6"><circle cx="24" cy="34.5" r="2.4"/><circle cx="32" cy="34.5" r="2.4"/><circle cx="40" cy="34.5" r="2.4"/><circle cx="48" cy="34.5" r="2.4"/></g></g><path d="M46 7v12c0 2-3 3-4.5 2.2" stroke="#a46bff" stroke-width="2.8" fill="none" stroke-linecap="round"/><ellipse cx="42" cy="20" rx="3.6" ry="2.8" fill="#a46bff"/></svg>`,
};

/* ============================================================ styles */
const CSS = `
#v-music { padding-bottom: max(14px, env(safe-area-inset-bottom)); }
.ms { max-width: 1180px; margin: 0 auto; }
.ms-screen { min-height: calc(100vh - var(--bar) - 40px); min-height: calc(100dvh - var(--bar) - 40px); display: flex; flex-direction: column; }
.ms button { touch-action: manipulation; }
.ms-head { display: flex; align-items: center; gap: 12px; margin: 0 0 12px; min-height: 64px; }
.ms-head h2 { flex: 1; margin: 0; text-align: center; font-size: clamp(30px, 5.4vw, 50px); text-shadow: 0 3px 0 #fff; }
.ms-head .spacer { width: 64px; flex: none; }
.ms-back { flex: none; }
/* ---------- menu */
.ms-menu h1.title { margin-top: -4px; }
.ms-menu-main { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; }
.ms-stagebig { position: relative; width: min(36vh, 66vw, 360px); height: min(36vh, 66vw, 360px); }
.ms-floaty { position: absolute; inset: -6% -24%; pointer-events: none; }
.ms-floaty i { position: absolute; width: var(--s); height: var(--s); left: var(--x); top: var(--y); opacity: 0; animation: msFloat var(--d) ease-in-out infinite; animation-delay: var(--dl); }
.ms-floaty i svg { width: 100%; height: 100%; filter: drop-shadow(0 3px 0 #fff); }
@keyframes msFloat { 0% { transform: translateY(30px) rotate(-14deg) scale(.6); opacity: 0; } 20% { opacity: 1; } 80% { opacity: 1; } 100% { transform: translateY(-70px) rotate(16deg) scale(1.05); opacity: 0; } }
.ms-bigtiles { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; width: 100%; max-width: 760px; }
.ms-bigtile { position: relative; border-radius: 36px; background: var(--card); box-shadow: var(--shadow); padding: 14px 10px 16px; display: flex; flex-direction: column; align-items: center; gap: 4px;
  font-size: clamp(28px, 4.2vw, 42px); transition: transform .3s var(--bounce); overflow: hidden; }
.ms-bigtile::before { content: ""; position: absolute; inset: 0; z-index: -1; background: var(--tb); }
.ms-bigtile .art { width: clamp(96px, 15vh, 170px); height: clamp(96px, 15vh, 170px); }
.ms-bigtile .art svg { width: 100%; height: 100%; }
.ms-bigtile:active { transform: scale(.92); }
.ms-bigtile .art { animation: msWobble 3.4s ease-in-out infinite; }
.ms-bigtile:nth-child(2) .art { animation-delay: -1.7s; }
@keyframes msWobble { 0%, 100% { transform: rotate(-4deg) translateY(0); } 50% { transform: rotate(4deg) translateY(-6px); } }
.ms-shelf { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; margin: 14px auto 0; max-width: 820px; }
.ms-inst { position: relative; width: clamp(66px, 11vw, 104px); aspect-ratio: 1; border-radius: 26px; background: #fff; box-shadow: var(--shadow); display: grid; place-items: center; transition: transform .3s var(--bounce); }
.ms-inst svg { width: 72%; height: 72%; }
.ms-inst.on { box-shadow: 0 0 0 5px var(--pink), var(--shadow); transform: translateY(-4px); }
.ms-inst.locked { background: #efe7f8; }
.ms-inst.locked > svg { opacity: .28; filter: grayscale(1); }
.ms-inst .lk { position: absolute; right: -4px; bottom: -4px; width: 38%; height: 38%; }
.ms-inst .lk svg { width: 100%; height: 100%; }
.ms-inst .lkn { position: absolute; left: -4px; top: -6px; min-width: 30px; height: 30px; border-radius: 15px; background: #fff; box-shadow: 0 3px 0 #0001; display: grid; place-items: center; font-size: 17px; color: var(--ink); padding: 0 6px; }
.ms-inst:active { transform: scale(.88); }
.ms-goal { display: flex; align-items: center; justify-content: center; gap: 8px; margin: 14px auto 4px; background: #ffffffb0; border-radius: 40px; padding: 8px 14px; box-shadow: var(--shadow); width: fit-content; }
.ms-goal .slot { width: clamp(30px, 5vw, 44px); height: clamp(30px, 5vw, 44px); border-radius: 50%; background: #efe7f8; display: grid; place-items: center; }
.ms-goal .slot svg { width: 70%; height: 70%; }
.ms-goal .slot.on { background: linear-gradient(180deg, #ff9fcc, #a46bff); animation: msPop .5s var(--bounce) both; }
.ms-goal .gp { width: clamp(54px, 8vw, 72px); height: clamp(54px, 8vw, 72px); }
.ms-goal .gp svg { width: 100%; height: 100%; }
.ms-goal .gp.hid svg { filter: brightness(0) invert(.82) sepia(.4) hue-rotate(220deg); opacity: .7; }
.ms-goal .arr { font-size: 26px; color: var(--ink-soft); }
@media (orientation: landscape) and (min-width: 900px) {
  .ms-menu-main { display: grid; grid-template-columns: auto 1fr; gap: 26px; align-items: center; justify-items: center; }
  .ms-stagebig { width: min(46vh, 36vw, 400px); height: min(46vh, 36vw, 400px); }
  .ms-bigtiles { grid-template-columns: 1fr 1fr; }
}
/* ---------- dancer */
.ms-dancer { position: relative; }
.ms-dz { position: absolute; inset: 0; }
.ms-bob, .ms-flip, .ms-ly { position: absolute; inset: 0; }
.ms-bob { transform-origin: 50% 94%; will-change: transform; }
.ms-flip { transition: transform .35s var(--bounce); }
.ms-flip.left { transform: scaleX(-1); }
.ms-ly svg { width: 100%; height: 100%; }
.ms-ly-jump, .ms-ly-cast { opacity: 0; }
.ms-dz.L-jump .ms-ly-stand, .ms-dz.L-cast .ms-ly-stand { opacity: 0; }
.ms-dz.L-jump .ms-ly-jump { opacity: 1; }
.ms-dz.L-cast .ms-ly-cast { opacity: 1; }
.ms-dancer .ms-tapz { position: absolute; inset: 10% 15%; border-radius: 50%; cursor: pointer; }
/* ---------- song picker */
.ms-modes { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; margin: 0 auto 16px; background: #ffffffa8; padding: 8px; border-radius: 44px; box-shadow: var(--shadow); width: fit-content; }
.ms-mode { min-height: 64px; border-radius: 34px; padding: 6px 20px 6px 8px; display: flex; align-items: center; gap: 8px; font-size: 24px; background: #fff; transition: transform .3s var(--bounce), background .2s; }
.ms-mode svg { width: 48px; height: 48px; }
.ms-mode.on { background: linear-gradient(180deg, #ff9fcc, #ff6fae); color: #fff; box-shadow: 0 5px 0 #d8478c; text-shadow: 0 2px 0 #0002; }
.ms-mode:active { transform: scale(.9); }
.ms-songs { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(46%, 170px), 1fr)); gap: 16px; width: 100%; }
.ms-song { position: relative; border-radius: 32px; background: var(--card); box-shadow: var(--shadow); padding: 12px 8px 12px; display: flex; flex-direction: column; align-items: center; gap: 2px; transition: transform .3s var(--bounce); overflow: hidden; animation: msPop .5s var(--bounce) both; animation-delay: calc(var(--i) * 45ms); }
.ms-song::before { content: ""; position: absolute; inset: 0; background: linear-gradient(170deg, var(--c1), #fff 70%); z-index: -1; }
.ms-song .em { font-size: clamp(54px, 8vw, 76px); line-height: 1.15; filter: drop-shadow(0 4px 0 #fff); }
.ms-song .nm { font-size: clamp(16px, 2.2vw, 21px); text-align: center; line-height: 1.15; min-height: 2.3em; display: flex; align-items: center; }
.ms-song .sts { display: flex; gap: 2px; }
.ms-song .sts svg { width: 28px; height: 28px; }
.ms-song .sts svg.off { opacity: .22; filter: grayscale(1); }
.ms-song.locked { background: #efe7f8; }
.ms-song.locked .em { filter: grayscale(1) opacity(.35); }
.ms-song.locked .nm { opacity: .5; }
.ms-song .lk { position: absolute; top: 10px; right: 10px; width: 40px; height: 40px; }
.ms-song.new::after { content: "NEW"; position: absolute; top: 12px; left: -30px; transform: rotate(-35deg); background: #ff6fae; color: #fff; font-size: 13px; padding: 3px 34px; letter-spacing: 1px; }
.ms-song:active { transform: scale(.9); }
.ms-song.pop::before { background: linear-gradient(170deg, #ffd3f0, #e6d6ff 38%, #d8f3ff 62%, #fff 88%); }
.ms-song.pop { box-shadow: 0 0 0 3px #fff, 0 0 0 6px #ffb3e2, var(--shadow); }
.ms-song .spk { position: absolute; top: 6px; right: 8px; font-size: 30px; line-height: 1; filter: drop-shadow(0 2px 0 #fff); animation: msTwinkle 2.4s ease-in-out infinite; animation-delay: calc(var(--i) * -170ms); }
@keyframes msTwinkle { 0%, 100% { transform: scale(.85) rotate(-10deg); } 50% { transform: scale(1.15) rotate(12deg); } }
/* beat on / off in a song */
.ms-beatbtn { flex: none; transition: transform .3s var(--bounce); }
.ms-beatbtn svg { width: 44px; height: 44px; }
.ms-beatbtn .slash { opacity: 0; transition: opacity .2s; }
.ms-beatbtn.off { background: #efe7f8; }
.ms-beatbtn.off svg { filter: grayscale(.85); opacity: .75; }
.ms-beatbtn.off .slash { opacity: 1; }
.ms-beatbtn:not(.off) { box-shadow: 0 0 0 4px #ff9fcc, var(--shadow); }
@keyframes msPop { from { transform: scale(.5); opacity: 0; } to { transform: none; opacity: 1; } }
/* ---------- play */
.ms-play { height: calc(100vh - var(--bar) - 36px); height: calc(100dvh - var(--bar) - 36px); min-height: 440px; position: relative; }
.ms-ptop { display: flex; align-items: center; gap: 10px; flex: none; }
.ms-ptop .em { font-size: 44px; line-height: 1; flex: none; filter: drop-shadow(0 3px 0 #fff); }
.ms-track { position: relative; flex: 1; height: 38px; border-radius: 19px; background: #fff; box-shadow: var(--shadow); overflow: hidden; }
.ms-fill { position: absolute; inset: 0; transform-origin: 0 50%; transform: scaleX(0); transition: transform .4s var(--bounce);
  background: linear-gradient(90deg, #ff6b8b, #ff9f45, #ffd23f, #3fd28a, #4aa8ff, #a46bff); }
.ms-dots { position: absolute; inset: 0 44px 0 12px; display: flex; align-items: center; justify-content: space-between; }
.ms-dots i { width: 9px; height: 9px; border-radius: 50%; background: #e5d8f6; transition: transform .3s var(--bounce), background .2s; flex: none; }
.ms-dots i.h { width: 13px; height: 13px; background: #d6c3f3; }
.ms-dots i.on { background: #fff; transform: scale(1.35); box-shadow: 0 0 0 2px #ffffff80; }
.ms-dots.tiny i { width: 5px; height: 5px; } .ms-dots.tiny i.h { width: 7px; height: 7px; }
.ms-ptop .ms-dancer.mini { position: relative; width: 62px; height: 62px; flex: none; margin: -8px -4px -8px -6px; }
.ms-goalstar { position: absolute; right: 4px; top: 50%; width: 34px; height: 34px; margin-top: -17px; transition: transform .5s var(--bounce); }
.ms-goalstar svg { width: 100%; height: 100%; }
.ms-goalstar.win { animation: msSpin 1.2s var(--bounce) both; }
@keyframes msSpin { 0% { transform: scale(1) rotate(0); } 50% { transform: scale(1.7) rotate(200deg); } 100% { transform: scale(1.2) rotate(360deg); } }
.ms-stage { position: relative; flex: 1; min-height: 140px; margin: 8px 0 10px; }
.ms-stage .ms-dancer { position: absolute; left: 50%; top: 50%; width: min(100%, 360px); aspect-ratio: 1; max-height: 100%; transform: translate(-50%, -50%); }
.ms-stage .ms-dancer { height: auto; }
.ms-cue { position: absolute; left: 50%; top: 4px; transform: translateX(-50%) scale(0); background: #fff; border-radius: 40px; box-shadow: var(--shadow); padding: 8px 22px 8px 10px; display: flex; align-items: center; gap: 8px;
  font-size: clamp(22px, 3.4vw, 32px); white-space: nowrap; transition: transform .4s var(--bounce); z-index: 4; }
.ms-cue.on { transform: translateX(-50%) scale(1); }
.ms-cue .ci { width: 44px; height: 44px; border-radius: 50%; display: grid; place-items: center; background: linear-gradient(180deg, #ff9fcc, #ff6fae); font-size: 26px; }
.ms-cue .ci svg { width: 30px; height: 30px; }
.ms-count { position: absolute; left: 50%; top: 42%; width: 0; height: 0; z-index: 5; pointer-events: none; }
.ms-count b { position: absolute; left: 0; top: 0; transform: translate(-50%, -50%); font-size: clamp(80px, 16vh, 150px); color: #ff6fae; -webkit-text-stroke: 5px #fff; paint-order: stroke fill; text-shadow: 0 6px 0 #a46bff55, 0 10px 30px #a46bff66; animation: msCount .7s var(--bounce) both; }
@keyframes msCount { 0% { transform: translate(-50%, -50%) scale(.2); opacity: 0; } 40% { transform: translate(-50%, -50%) scale(1.15); opacity: 1; } 100% { transform: translate(-50%, -50%) scale(.9); opacity: 0; } }
.ms-keys { flex: none; display: flex; justify-content: center; align-items: flex-end; gap: clamp(6px, 1.5vw, 16px); height: clamp(120px, 27vh, 250px); padding: 0 2px; }
.ms-key { position: relative; flex: 0 1 150px; height: var(--h); min-width: 0; border-radius: clamp(18px, 3vw, 30px); background: linear-gradient(180deg, var(--cl) 0%, var(--c) 38%, var(--c) 100%);
  box-shadow: inset 0 -8px 0 var(--cd), inset 0 4px 0 #ffffff70, 0 8px 18px color-mix(in srgb, var(--c) 45%, transparent); display: flex; align-items: center; justify-content: center; touch-action: none; }
.ms-key::before { content: ""; position: absolute; inset: -9px; border-radius: clamp(24px, 3.6vw, 38px); box-shadow: 0 0 0 6px #fff, 0 0 34px 14px var(--c); opacity: 0; pointer-events: none; }
.ms-key::after { content: ""; position: absolute; left: 50%; width: 9px; height: 9px; margin-left: -4.5px; border-radius: 50%; background: #ffffffa0; top: 10px; box-shadow: 0 calc(var(--hpx, 120px) - 30px) 0 #ffffffa0; }
.ms-key .ms-kin { width: min(78%, 92px); aspect-ratio: 1; display: block; pointer-events: none; }
.ms-key .ms-kin svg { width: 100%; height: 100%; filter: drop-shadow(0 3px 0 var(--cd)); }
.ms-key .ms-flash { position: absolute; inset: 0; border-radius: inherit; background: #fff; opacity: 0; pointer-events: none; }
.ms-key .ms-arrow { position: absolute; left: 50%; bottom: calc(100% + 14px); width: clamp(34px, 6vw, 56px); height: clamp(34px, 6vw, 56px); margin-left: calc(clamp(34px, 6vw, 56px) / -2); opacity: 0; pointer-events: none; }
.ms-key .ms-arrow svg { width: 100%; height: 100%; filter: drop-shadow(0 4px 6px #0002); }
.ms-key.next::before { animation: msGlow 1s ease-in-out infinite; }
.ms-key.next .ms-kin { animation: msBounce .9s var(--bounce) infinite; }
.ms-play.mode-glow .ms-key.next .ms-arrow, .ms-key.next.hinted .ms-arrow { opacity: 1; animation: msArrow .9s ease-in-out infinite; }
@keyframes msGlow { 0%, 100% { opacity: .45; transform: scale(.97); } 50% { opacity: 1; transform: scale(1.04); } }
@keyframes msBounce { 0%, 100% { transform: translateY(0) scale(1); } 40% { transform: translateY(-14%) scale(1.08); } 60% { transform: translateY(0) scale(.96, 1.04); } }
@keyframes msArrow { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(10px); } }
.ms-play.listening .ms-key { filter: saturate(.75); }
/* falling-note lanes */
.ms-lanes { position: absolute; inset: 0; display: none; justify-content: center; gap: clamp(6px, 1.5vw, 16px); padding: 0 2px; }
.ms-play.mode-beat .ms-lanes { display: flex; }
.ms-lane { position: relative; flex: 0 1 150px; min-width: 0; border-radius: 26px; background: linear-gradient(180deg, transparent, color-mix(in srgb, var(--c) 16%, transparent)); overflow: hidden; }
.ms-lane .ring { position: absolute; left: 50%; bottom: 6px; width: var(--ns); height: var(--ns); margin-left: calc(var(--ns) / -2); border-radius: 50%; border: 4px dashed var(--c); opacity: .65; background: #ffffff80; }
.ms-fall { position: absolute; left: 50%; top: 0; width: var(--ns); height: var(--ns); margin-left: calc(var(--ns) / -2); border-radius: 50%; will-change: transform;
  background: radial-gradient(circle at 35% 30%, var(--cl), var(--c) 60%); box-shadow: 0 0 0 4px #fff, 0 6px 16px color-mix(in srgb, var(--c) 60%, transparent); display: grid; place-items: center; }
.ms-fall svg { width: 64%; height: 64%; }
.ms-fall.miss { opacity: .35; transition: opacity .3s; }
.ms-play.mode-beat .ms-stage .ms-dancer { left: 0; top: 0; width: clamp(90px, 16vh, 150px); transform: none; z-index: 3; }
.ms-play.mode-beat .ms-cue { top: 8px; }
@media (orientation: landscape) and (min-width: 900px) {
  .ms-play.mode-beat .ms-stage .ms-dancer { top: 50%; width: clamp(110px, calc((100vw - 40px - var(--nk) * 166px) / 2 - 16px), 300px); transform: translateY(-50%); }
}
/* end card */
.ms-end { position: absolute; inset: 0; display: none; align-items: center; justify-content: center; z-index: 20; background: #ffffff40; border-radius: 30px; }
.ms-end.on { display: flex; }
.ms-endcard { background: #fff; border-radius: 40px; box-shadow: 0 20px 60px #5a3a8640; padding: 22px 24px 26px; text-align: center; width: min(560px, 100%); animation: msPop .55s var(--bounce) both; }
.ms-endstars { display: flex; justify-content: center; gap: 6px; }
.ms-endstars svg { width: clamp(64px, 12vw, 100px); height: clamp(64px, 12vw, 100px); animation: msStar .6s var(--bounce) both; }
.ms-endstars svg:nth-child(2) { animation-delay: .18s; margin-top: -18px; } .ms-endstars svg:nth-child(3) { animation-delay: .36s; }
.ms-endstars svg.off { filter: grayscale(1); opacity: .25; }
@keyframes msStar { from { transform: scale(0) rotate(-120deg); } to { transform: none; } }
.ms-endtxt { font-size: clamp(40px, 7vw, 64px); margin: 4px 0 14px; background: linear-gradient(90deg, #ff6fae, #ffb347, #5fd6a0, #5fb4ff, #a46bff); -webkit-background-clip: text; background-clip: text; color: transparent; filter: drop-shadow(0 3px 0 #fff); }
.ms-endbtns { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; }
.ms-endbtns .btn { min-width: 84px; padding: 10px 18px; }
.ms-endbtns .btn .em { font-size: 34px; line-height: 1; }
/* flying notes */
.ms-fly { position: fixed; left: 0; top: 0; width: 46px; height: 46px; pointer-events: none; z-index: 60; will-change: transform, opacity; }
.ms-fly svg { width: 100%; height: 100%; filter: drop-shadow(0 2px 0 #fff); }
/* ---------- build */
.ms-build { gap: 10px; }
.ms-btop { display: flex; align-items: center; gap: 12px; }
.ms-btop h2 { flex: 1; margin: 0; text-align: center; font-size: clamp(30px, 5vw, 48px); text-shadow: 0 3px 0 #fff; }
.ms-btop .ms-dancer { width: clamp(76px, 12vh, 120px); height: clamp(76px, 12vh, 120px); flex: none; margin: -10px 0 -14px; }
.ms-bmain { display: flex; flex-direction: column; gap: 12px; align-items: center; }
.ms-gridwrap { display: flex; flex-direction: column; gap: 12px; align-items: center; background: #ffffffa0; border-radius: 30px; padding: clamp(6px, 1.4vw, 10px); box-shadow: var(--shadow); max-width: 100%; }
.ms-gblock { position: relative; display: grid; gap: var(--gap); touch-action: none; }
.ms-cell { position: relative; border-radius: calc(var(--cs) * .28); background: color-mix(in srgb, var(--c) 17%, #fff); display: grid; place-items: center; transition: background .15s; }
.ms-cell.q { background: color-mix(in srgb, var(--c) 26%, #fff); }
.ms-cell .ci { width: 66%; height: 66%; opacity: .2; transform: scale(.55); transition: transform .3s var(--bounce), opacity .15s; pointer-events: none; }
.ms-cell .ci svg { width: 100%; height: 100%; }
.ms-cell.on { background: linear-gradient(180deg, var(--cl), var(--c) 45%); box-shadow: inset 0 -5px 0 var(--cd); }
.ms-cell.on .ci { opacity: 1; transform: scale(1); }
.ms-cell.drum { --c: #ff8fc8; --cl: #ffd0e6; --cd: #d84f96; }
.ms-cell.drum.d1 { --c: #b07cff; --cl: #e0ccff; --cd: #7a43d6; }
.ms-cell.drum.d2 { --c: #ff9f45; --cl: #ffd09a; --cd: #d8741a; }
.ms-cell.drum.d3 { --c: #3cc8d8; --cl: #b8f1f7; --cd: #1c97a6; }
.ms-cell.drumrow0 { margin-top: calc(var(--gap) * 1.5); }
.ms-ph { position: absolute; left: 0; top: -5px; bottom: -5px; width: var(--cs); border-radius: calc(var(--cs) * .32); border: 4px solid #fff; background: #ffffff38; box-shadow: 0 0 18px #ffffff, 0 0 0 2px #ff9fcc80; pointer-events: none; opacity: 0; will-change: transform; z-index: 2; transition: opacity .2s; }
.ms-build.playing .ms-ph { opacity: 1; }
.ms-side { display: flex; flex-direction: column; gap: 12px; align-items: center; width: 100%; }
.ms-ctrl { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; align-items: center; }
.ms-ctrl .btn { padding: 8px 18px; min-width: 76px; }
.ms-ctrl .btn .em { font-size: 34px; line-height: 1; }
.ms-pill { display: flex; background: #fff; border-radius: 38px; padding: 5px; gap: 4px; box-shadow: var(--shadow); }
.ms-pill button { min-width: 62px; height: 62px; border-radius: 31px; font-size: 34px; display: grid; place-items: center; padding: 0 10px; transition: transform .3s var(--bounce), background .2s; }
.ms-pill button.on { background: linear-gradient(180deg, #ffe27a, #ffb52e); box-shadow: 0 4px 0 #db8b10; }
.ms-pill button b { font-size: 24px; }
.ms-pill button:active { transform: scale(.88); }
.ms-playbtn.on { background: linear-gradient(180deg, #ffb0b0, #ff6b6b); box-shadow: 0 6px 0 #d64545, 0 12px 22px #ff6b6b55; }
.ms-clear { display: flex; align-items: center; gap: 10px; padding: 8px 24px; min-height: 62px; font-size: 22px; font-weight: 800; color: #fff; text-shadow: 0 2px 0 #0002; background: linear-gradient(180deg, #ffa3c4, #ff6f9e); box-shadow: 0 6px 0 #d64578, 0 12px 22px #ff6f9e55; }
.ms-clear svg { width: 34px; height: 34px; } .ms-clear svg path[stroke] { stroke: #ff6f9e; }
.ms-clear.sure { animation: msShake .4s ease-in-out 2; background: linear-gradient(180deg, #ffb0b0, #ff6b6b); box-shadow: 0 6px 0 #d64545; }
@keyframes msShake { 25% { transform: rotate(-6deg); } 75% { transform: rotate(6deg); } }
.ms-build .ms-shelf { margin: 0; }
.ms-build .ms-inst { width: clamp(58px, 9vw, 84px); border-radius: 22px; }
.ms-mine { width: 100%; }
.ms-mine h3 { margin: 6px 0 8px; text-align: center; font-size: 26px; display: flex; align-items: center; justify-content: center; gap: 8px; }
.ms-mine h3 svg { width: 34px; height: 34px; }
.ms-minelist { display: flex; gap: 12px; overflow-x: auto; padding: 6px 4px 14px; scroll-snap-type: x proximity; -webkit-overflow-scrolling: touch; justify-content: safe center; }
.ms-mycard { position: relative; flex: none; width: 118px; border-radius: 28px; background: #fff; box-shadow: var(--shadow); padding: 8px 6px 10px; display: flex; flex-direction: column; align-items: center; scroll-snap-align: start; transition: transform .3s var(--bounce); }
.ms-mycard .em { font-size: 52px; line-height: 1.2; }
.ms-mycard .nm { font-size: 15px; text-align: center; line-height: 1.1; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ms-mycard.playing { box-shadow: 0 0 0 5px #3cc88e, var(--shadow); }
.ms-mycard.fresh { animation: msPop .6s var(--bounce) both; }
.ms-mycard .del { position: absolute; top: -8px; right: -8px; width: 38px; height: 38px; border-radius: 50%; background: #fff; box-shadow: 0 3px 8px #0002; display: grid; place-items: center; }
.ms-mycard .del svg { width: 22px; height: 22px; }
.ms-mycard .del.sure { background: #ff6b6b; animation: msShake .4s ease-in-out 2; }
.ms-mycard .del.sure svg path { stroke: #fff; }
.ms-empty { text-align: center; color: var(--ink-soft); font-size: 20px; padding: 6px; }
.ms-empty .em { font-size: 40px; }
@media (orientation: landscape) and (min-width: 900px) {
  .ms-bmain { display: grid; grid-template-columns: auto minmax(260px, 340px); align-items: start; justify-content: center; gap: 20px; }
  .ms-side { padding-top: 4px; }
  .ms-side .ms-ctrl .btn { padding: 8px 12px; min-width: 68px; }
  .ms-side .ms-ctrl .btn.big { min-height: 84px; }
  .ms-side .ms-shelf { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
}
.ms-beats { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; align-items: center; background: #fff; border-radius: 34px; padding: 6px 8px; box-shadow: var(--shadow); max-width: 100%; }
.ms-beatlbl { width: 46px; height: 46px; display: grid; place-items: center; }
.ms-beatlbl svg { width: 40px; height: 40px; } .ms-beatlbl .slash { display: none; }
.ms-bt { width: 58px; height: 58px; border-radius: 50%; font-size: 32px; line-height: 1; display: grid; place-items: center; background: #f6f0ff; transition: transform .3s var(--bounce), background .2s; }
.ms-bt.on { background: linear-gradient(180deg, #ffd0ec, #ff8fc8); box-shadow: 0 4px 0 #d84f96; }
.ms-bt:active { transform: scale(.86); }
@media (orientation: landscape) and (min-width: 900px) {
  .ms-side .ms-beats { display: grid; grid-template-columns: repeat(4, 58px); padding: 8px 12px; border-radius: 30px; }
}
@media (max-width: 420px) { .ms-bt { width: 50px; height: 50px; font-size: 28px; } .ms-beatlbl { display: none; } }
/* save sheet */
.ms-save { text-align: center; }
.ms-save h3 { font-size: 34px; margin: 4px 0 10px; display: flex; align-items: center; justify-content: center; gap: 10px; }
.ms-save h3 .em { font-size: 54px; line-height: 1; }
.ms-pics { display: grid; grid-template-columns: repeat(6, 1fr); gap: 10px; margin: 8px 0 14px; }
.ms-pics button { aspect-ratio: 1; border-radius: 22px; background: #f6f0ff; font-size: clamp(30px, 6vw, 44px); display: grid; place-items: center; transition: transform .3s var(--bounce); }
.ms-pics button.on { background: #ffe0f0; box-shadow: 0 0 0 5px var(--pink); transform: scale(1.06); }
.ms-save input { width: 100%; font: inherit; font-size: 26px; color: var(--ink); text-align: center; border: 3px solid #eadcff; border-radius: 24px; padding: 12px; margin-bottom: 16px; background: #fff; -webkit-user-select: text; user-select: text; }
@media (max-width: 520px) { .ms-pics { grid-template-columns: repeat(4, 1fr); } .ms-mode { padding: 4px 14px 4px 6px; font-size: 20px; } .ms-mode svg { width: 40px; height: 40px; } .ms-bigtiles { gap: 12px; } }
.ms-cue { transition: transform .4s var(--bounce), opacity .2s; }
@media (prefers-reduced-motion: reduce) {
  .ms-floaty i, .ms-bigtile .art { animation-duration: 10s; }
  .ms-key.next .ms-kin { animation-duration: 1.8s; }
}
`;
function injectCSS() {
  if (document.getElementById('ms-style')) return;
  const s = document.createElement('style'); s.id = 'ms-style'; s.textContent = CSS; document.head.appendChild(s);
}

/* ============================================================ helpers */
let ROOT = null, SCREEN = 'menu';
const T = []; // view-level timers
function later(fn, ms) { const id = setTimeout(fn, ms); T.push(id); return id; }
function clearLater() { T.splice(0).forEach(clearTimeout); }
const STAR = (off) => US.icon('star').replace('<svg', `<svg class="${off ? 'off' : ''}"`);
/* key i of n -> palette index; 7 and 8 notes slot teal (and magenta) into the rainbow */
const palFor = (i, n) => n <= 1 ? 2 : n === 7 ? [0, 1, 2, 3, 6, 4, 5][i] : n >= 8 ? [0, 1, 2, 3, 6, 4, 5, 7][Math.min(i, 7)] : Math.round(i * 5 / (n - 1));
function anim(el, frames, o) { if (!el || !el.animate) return null; try { return el.animate(frames, o); } catch (e) { return null; } }
function centerOf(el) { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, r }; }

/* a note glyph flies up from an element, spinning and fading */
let flyN = 0;
function flyNote(fromEl, color, toEl) {
  if (!fromEl || flyN > 14) return;
  const a = centerOf(fromEl); let tx, ty;
  if (toEl) { const b = centerOf(toEl); tx = b.x - a.x + (Math.random() - .5) * b.r.width * .5; ty = b.y - a.y - b.r.height * .2; }
  else { tx = (Math.random() - .5) * 160; ty = -140 - Math.random() * 120; }
  const d = document.createElement('div'); d.className = 'ms-fly';
  d.innerHTML = (Math.random() < .5 ? NOTE_SVG : NOTE1_SVG)(color);
  document.body.appendChild(d); flyN++;
  const x0 = a.x - 23, y0 = a.y - 23 - a.r.height * .2, rot = (Math.random() - .5) * 120;
  const an = anim(d, [
    { transform: `translate(${x0}px,${y0}px) scale(.4) rotate(0deg)`, opacity: 0 },
    { transform: `translate(${x0 + tx * .3}px,${y0 + ty * .35 - 30}px) scale(1.25) rotate(${rot * .4}deg)`, opacity: 1, offset: .25 },
    { transform: `translate(${x0 + tx}px,${y0 + ty}px) scale(.7) rotate(${rot}deg)`, opacity: 0 },
  ], { duration: 950, easing: 'cubic-bezier(.2,.7,.4,1)' });
  const done = () => { d.remove(); flyN--; };
  if (an) an.onfinish = done; else setTimeout(done, 950);
}

/* ============================================================ the dancing pony */
function makeDancer(host, o) {
  o = o || {};
  const p = activePony();
  host.innerHTML = `<div class="ms-dz"><div class="ms-bob"><div class="ms-flip">
    <div class="ms-ly ms-ly-stand">${US.pony.svg(p, { pose: 'stand', animated: true, size: 256 })}</div>
    <div class="ms-ly ms-ly-jump">${US.pony.svg(p, { pose: 'jump', frame: 3, size: 256 })}</div>
    <div class="ms-ly ms-ly-cast">${US.pony.svg(p, { pose: 'cast', frame: 4, size: 256 })}</div>
  </div></div></div><div class="ms-tapz"></div>`;
  const dz = $('.ms-dz', host), bob = $('.ms-bob', host), flip = $('.ms-flip', host);
  let layerT = 0, n = 0;
  const layer = (name, ms) => { clearTimeout(layerT); dz.classList.remove('L-jump', 'L-cast'); if (name) { dz.classList.add('L-' + name); layerT = setTimeout(() => dz.classList.remove('L-' + name), ms); } };
  const D = {
    el: host,
    hop(ms) {
      ms = Math.max(280, Math.min(560, ms || 480));
      anim(bob, [
        { transform: 'translateY(0) scale(1,1)' },
        { transform: 'translateY(0) scale(1.1,.88)', offset: .14 },
        { transform: 'translateY(-15%) scale(.95,1.07)', offset: .45 },
        { transform: 'translateY(0) scale(1.08,.92)', offset: .82 },
        { transform: 'translateY(0) scale(1,1)' },
      ], { duration: ms, easing: 'ease-out' });
      setTimeout(() => layer('jump', ms * .62), ms * .12);
    },
    sway(dir, ms) {
      ms = Math.max(260, Math.min(620, ms || 480));
      anim(bob, [{ transform: 'none' }, { transform: `translateX(${dir * 5}%) rotate(${dir * 8}deg) scale(1.03,.97)`, offset: .45 }, { transform: 'none' }], { duration: ms, easing: 'ease-in-out' });
    },
    cast() { layer('cast', 520); anim(bob, [{ transform: 'none' }, { transform: 'translateY(-4%) scale(1.04)', offset: .4 }, { transform: 'none' }], { duration: 520, easing: 'ease-out' }); },
    turn() { flip.classList.toggle('left'); },
    beat(ms) {
      const k = n++ % 8;
      if (k === 0 || k === 4) D.hop(ms); else if (k === 2) D.sway(-1, ms); else if (k === 6) D.sway(1, ms);
      else D.sway(k % 2 ? .4 : -.4, ms * .8);
      if (n % 16 === 0) D.turn();
    },
    party() { D.hop(520); setTimeout(() => D.cast(), 560); setTimeout(() => D.hop(520), 1120); setTimeout(() => { D.turn(); D.hop(520); }, 1680); setTimeout(() => D.turn(), 2300); },
  };
  $('.ms-tapz', host).addEventListener('click', e => {
    e.stopPropagation(); D.hop(520); US.burst(host, { at: .4, r: 100 });
    const lines = ['La la la!', 'I love music!', "Let's dance!", 'Yay!'];
    US.say(`${p.name}: ${lines[Math.floor(Math.random() * lines.length)]}`);
  });
  return D;
}

/* ============================================================ rewards */
const AQ = []; let aqBusy = false;
function queueAward(a) { AQ.push(a); if (!aqBusy) setTimeout(runAQ, 1700); aqBusy = true; }
function runAQ() { const a = AQ.shift(); if (!a) { aqBusy = false; return; } try { US.award(a); } catch (e) { console.error(e); } setTimeout(runAQ, a.pony ? 3600 : 2500); }
function magicPony() {
  const sp = US.specials && US.specials.get('lyric');
  if (sp && !US.stable.has('lyric')) return US.clone(sp);
  return 'epic';
}

/* ============================================================ screens */
function go(screen, o) {
  stopRun(); seqStop(); clearLater();
  SCREEN = screen; ROOT.scrollTop = 0; const host = ROOT;
  if (screen === 'menu') renderMenu(host);
  else if (screen === 'songs') renderSongs(host);
  else if (screen === 'play') renderPlay(host, o.song);
  else if (screen === 'build') renderBuild(host);
  const v = US.views.music; if (v && v.el) v.el.scrollTop = 0;
}
const backBtn = (to, say) => `<button class="round ms-back" data-go="${to}" data-say="${esc(say || 'Back')}" aria-label="Back">${UI.back()}</button>`;
function wireBack(host) { $$('[data-go]', host).forEach(b => b.addEventListener('click', () => go(b.dataset.go))); }

function instShelf(sel) {
  const m = st(), dc = doneCount();
  return `<div class="ms-shelf">${INSTS.map(i => {
    const open = instOpen(i);
    return `<button class="ms-inst${open ? '' : ' locked'}${m.inst === i.id && open ? ' on' : ''}" data-inst="${i.id}" data-quiet aria-label="${esc(i.name)}">${INST_ART[i.id]}${open ? '' : `<span class="lk">${UI.lock()}</span><span class="lkn">${i.need - dc}</span>`}</button>`;
  }).join('')}</div>`;
}
function wireShelf(host, onPick) {
  $$('.ms-inst', host).forEach(b => b.addEventListener('click', () => {
    const i = instById(b.dataset.inst), m = st();
    if (!instOpen(i)) {
      const left = i.need - doneCount();
      anim(b, [{ transform: 'rotate(0)' }, { transform: 'rotate(-10deg)' }, { transform: 'rotate(10deg)' }, { transform: 'rotate(0)' }], { duration: 400 });
      US.say(`Finish ${left} more ${left === 1 ? 'song' : 'songs'} to get the ${i.name}!`); return;
    }
    m.inst = i.id; US.save();
    $$('.ms-inst', host).forEach(x => x.classList.toggle('on', x === b));
    US.say(i.name + '!');
    const t = now() + .05; [60, 64, 67, 72].forEach((n, k) => play(i.id, t + k * .13, n, .4, .9));
    flyNote(b, PAL[INSTS.indexOf(i) % 6][0]);
    if (onPick) onPick(i);
  }));
}

/* ---------------- menu */
function renderMenu(host) {
  const dc = doneCount(), m = st();
  const fl = [];
  for (let i = 0; i < 7; i++) fl.push(`<i style="--x:${[4, 86, 14, 78, 46, 92, 0][i]}%;--y:${[20, 30, 64, 70, 6, 56, 44][i]}%;--s:${28 + (i % 3) * 10}px;--d:${4 + (i % 4) * .8}s;--dl:${-i * .9}s">${(i % 2 ? NOTE_SVG : NOTE1_SVG)(PAL[i % 6][0])}</i>`);
  const goalPony = US.specials && US.specials.get('lyric');
  const slots = []; for (let i = 0; i < MAGIC_AT; i++) slots.push(`<span class="slot${i < dc ? ' on' : ''}" style="animation-delay:${i * 80}ms">${NOTE1_SVG(i < dc ? '#fff' : '#cdbbea')}</span>`);
  host.innerHTML = `<div class="ms-screen ms-menu">
    <h1 class="title">Music</h1>
    <div class="ms-menu-main">
      <div class="ms-stagebig"><div class="ms-floaty">${fl.join('')}</div><div class="ms-dancer" style="position:absolute;inset:0"></div></div>
      <div style="width:100%;display:flex;flex-direction:column;align-items:center">
        <div class="ms-bigtiles">
          <button class="ms-bigtile" data-act="songs" style="--tb:linear-gradient(160deg,#ffe0f0,#fff 70%)" data-say="Finish the song!">
            <span class="art">${playArt()}</span><b>Play</b></button>
          <button class="ms-bigtile" data-act="build" style="--tb:linear-gradient(160deg,#dff0ff,#fff 70%)" data-say="Make your own song!">
            <span class="art">${makeArt()}</span><b>Make</b></button>
        </div>
        ${instShelf()}
        ${m.magic ? '' : `<div class="ms-goal" data-act="goal">${slots.join('')}<span class="arr">→</span><span class="gp hid">${goalPony ? US.pony.svg(goalPony, { view: 'head', size: 72 }) : ''}</span></div>`}
      </div>
    </div>
  </div>`;
  const D = makeDancer($('.ms-dancer', host));
  wireShelf(host, () => D.hop());
  $$('[data-act]', host).forEach(b => b.addEventListener('click', () => {
    const a = b.dataset.act;
    if (a === 'songs') go('songs'); else if (a === 'build') go('build');
    else if (a === 'goal') { const left = MAGIC_AT - doneCount(); US.say(`Finish ${left} more ${left === 1 ? 'song' : 'songs'} to get a Music Magic pony!`); D.cast(); }
  }));
  // a little idle dance in the menu
  let k = 0; const idle = () => { if (SCREEN !== 'menu') return; if (k++ % 2) D.sway(k % 4 ? 1 : -1, 700); later(idle, 1600); };
  later(idle, 1200);
}
function playArt() {
  return `<svg viewBox="0 0 120 120"><circle cx="60" cy="62" r="50" fill="#fff" opacity=".7"/>
    <g transform="translate(14 22)">${[0, 1, 2, 3, 4].map(i => `<rect x="${i * 18}" y="${44 - i * 6}" width="15" height="${46 + i * 6 - 0}" rx="7" fill="${PAL[i][0]}" stroke="${PAL[i][2]}" stroke-width="2"/>`).join('')}</g>
    <g transform="translate(60 8) scale(1.9)">${'<path d="M9 17.5V5l11-2.5v12.5" fill="none" stroke="#a46bff" stroke-width="2.6"/><ellipse cx="6.5" cy="17.8" rx="3.6" ry="2.8" fill="#ff6fae"/><ellipse cx="17.5" cy="15.3" rx="3.6" ry="2.8" fill="#4aa8ff"/><path d="M9 8.5l11-2.5" stroke="#a46bff" stroke-width="2.4"/>'}</g>
    <path d="M18 16q0-6 6-6-6 0-6-6 0 6-6 6 6 0 6 6z" fill="#ffd23f"/></svg>`;
}
function makeArt() {
  let s = '';
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
    const on = [[0, 3], [1, 2], [2, 1], [3, 0], [1, 1], [2, 3]].some(([a, b]) => a === c && b === r);
    const col = PAL[[5, 4, 3, 0][r]];
    s += `<rect x="${14 + c * 24}" y="${18 + r * 24}" width="20" height="20" rx="6" fill="${on ? col[0] : col[1]}" opacity="${on ? 1 : .55}"/>`;
    if (on) s += `<circle cx="${24 + c * 24}" cy="${28 + r * 24}" r="4" fill="#fff"/>`;
  }
  return `<svg viewBox="0 0 120 120"><rect x="6" y="10" width="108" height="104" rx="22" fill="#fff" opacity=".75"/>${s}<path d="M104 10q0-6 6-6-6 0-6-6 0 6-6 6 6 0 6 6z" fill="#ffd23f" transform="translate(0 6)"/></svg>`;
}

/* ---------------- song picker */
function renderSongs(host) {
  const m = st();
  host.innerHTML = `<div class="ms-screen">
    <div class="ms-head">${backBtn('menu')}<h2>Songs</h2><span class="spacer"></span></div>
    <div class="ms-modes">${MODES.map(x => `<button class="ms-mode${m.mode === x.id ? ' on' : ''}" data-mode="${x.id}" data-say="${esc(x.say)}">${UI['mode' + x.id]()}<span>${x.label}</span></button>`).join('')}</div>
    <div class="ms-songs">${SONGS.map((s, i) => {
      const d = m.done[s.id], ok = songOpen(s), stars = d ? d.stars : 0;
      return `<button class="ms-song${ok ? '' : ' locked'}${ok && s.pop ? ' pop' : ''}${ok && !d && i >= START_SONGS ? ' new' : ''}" data-song="${s.id}" style="--i:${i};--c1:${PAL[i % 6][1]}" aria-label="${esc(s.name)}">
        <span class="em">${s.em}</span><span class="nm">${esc(s.name)}</span>
        <span class="sts">${[1, 2, 3].map(k => STAR(k > stars)).join('')}</span>${ok ? (s.pop ? '<span class="spk" aria-hidden="true">✨</span>' : '') : `<span class="lk">${UI.lock()}</span>`}</button>`;
    }).join('')}</div>
  </div>`;
  wireBack(host);
  $$('.ms-mode', host).forEach(b => b.addEventListener('click', () => {
    m.mode = b.dataset.mode; US.save(); $$('.ms-mode', host).forEach(x => x.classList.toggle('on', x === b));
  }));
  $$('.ms-song', host).forEach(b => b.addEventListener('click', () => {
    const s = SONGS.find(x => x.id === b.dataset.song);
    if (!songOpen(s)) {
      anim(b, [{ transform: 'rotate(0)' }, { transform: 'rotate(-5deg)' }, { transform: 'rotate(5deg)' }, { transform: 'rotate(0)' }], { duration: 400 });
      US.say('Finish a song to open a new one!'); return;
    }
    go('play', { song: s });
  }));
}

/* ============================================================ FINISH THE SONG */
let R = null;  // the current timed run (audio + timers + raf)
let G = null;  // game state for the song on screen
function newRun() {
  stopRun();
  const ac = eng();
  R = { alive: true, timers: [], raf: 0, bus: null, beat: null };
  if (ac) {
    R.bus = ac.createGain(); R.bus.connect(A.bus);
    R.beat = ac.createGain(); R.beat.gain.value = G && beatOnFor(G.song) ? 1 : 0; R.beat.connect(A.beat);
  }
  return R;
}
function stopRun() {
  if (!R) return;
  const r = R; R = null; r.alive = false; r.timers.forEach(clearTimeout); cancelAnimationFrame(r.raf);
  [r.bus, r.beat].forEach(bus => { if (bus && A.ac) { try { bus.gain.cancelScheduledValues(A.ac.currentTime); bus.gain.setTargetAtTime(0, A.ac.currentTime, .04); setTimeout(() => { try { bus.disconnect(); } catch (e) {} }, 400); } catch (e) {} } });
}
/* the song's drum beat under song beats [b0, b1), song beat b0 landing at t0. It always gets
   scheduled (into R.beat), and the drum button just opens or closes that bus, so turning the
   beat on mid-song comes in on the very next sixteenth. Bars follow the song's own bar grid. */
function grooveSpan(r, b0, b1, t0, spb) {
  const s = G.song; if (!r.beat || !s.groove || s.groove === 'off') return;
  const shift = -s.barStart(0), per = s.bar * 4;
  let k = Math.ceil((b0 + shift) * 4 - 1e-6);
  // a short look-ahead pump rather than hundreds of drum nodes queued at once
  const pump = () => {
    if (!r.alive) return;
    const horizon = now() + .35;
    for (; k / 4 - shift < b1 - 1e-6; k++) {
      const x = k / 4 - shift, t = t0 + (x - b0) * spb;
      if (t > horizon) break;
      if (t >= now() - .01) grooveHit(s.groove, s.meter, ((k % per) + per) % per, t, r.beat, .9);
    }
    if (k / 4 - shift < b1 - 1e-6) r.timers.push(setTimeout(pump, 120));
  };
  pump();
}
function at(r, t, fn) {
  const ms = Math.max(0, (t - now()) * 1000);
  r.timers.push(setTimeout(() => { if (r.alive) fn(); }, ms));
}

function renderPlay(host, song) {
  const m = st(), mode = m.mode, n = song.notes.length;
  G = { song, mode, idx: song.split, misses: 0, hints: 0, phase: 'intro', lastTap: 0, wrongRun: 0, hits: 0, taps: [] };
  const keys = song.keys.map((midi, i) => {
    const pi = palFor(i, song.keys.length), c = PAL[pi], h = 100 - (song.keys.length > 1 ? i * 26 / (song.keys.length - 1) : 0);
    return `<button class="ms-key" data-k="${i}" data-quiet aria-label="note ${i + 1}" style="--c:${c[0]};--cl:${c[1]};--cd:${c[2]};--h:${h}%"><span class="ms-kin">${icon(PAL_ICON[pi], c[0])}</span><span class="ms-flash"></span><span class="ms-arrow">${UI.arrow(c[0])}</span></button>`;
  }).join('');
  const lanes = song.keys.map((midi, i) => { const c = PAL[palFor(i, song.keys.length)]; return `<div class="ms-lane" data-k="${i}" style="--c:${c[0]};--cl:${c[1]}"><span class="ring"></span></div>`; }).join('');
  const dots = song.notes.map((x, i) => `<i class="${i >= song.split ? 'h' : 'p'}"></i>`).join('');
  host.innerHTML = `<div class="ms-screen ms-play mode-${mode}" style="--nk:${song.keys.length}">
    <div class="ms-ptop">${backBtn('songs')}<span class="em" data-say="${esc(song.name)}">${song.em}</span>
      <div class="ms-track"><div class="ms-fill"></div><div class="ms-dots">${dots}</div><div class="ms-goalstar">${US.icon('star')}</div></div>
      ${song.groove ? `<button class="round ms-beatbtn${beatOnFor(song) ? '' : ' off'}" data-quiet aria-label="Beat" aria-pressed="${beatOnFor(song)}">${UI.drum()}</button>` : ''}</div>
    <div class="ms-stage"><div class="ms-lanes">${lanes}</div><div class="ms-dancer"></div><div class="ms-cue"></div><div class="ms-count"></div></div>
    <div class="ms-keys">${keys}</div>
    <div class="ms-end"></div>
  </div>`;
  wireBack(host);
  G.el = $('.ms-play', host); G.keys = $$('.ms-key', host); G.dots = $$('.ms-dots i', host); G.fill = $('.ms-fill', host);
  G.lanes = $$('.ms-lane', host); G.cue = $('.ms-cue', host);
  if (mode === 'beat' && innerWidth < 760) {
    const dEl = $('.ms-stage .ms-dancer', host), em = $('.ms-ptop .em', host);
    dEl.classList.add('mini'); em.replaceWith(dEl);
  }
  G.dancer = makeDancer($('.ms-dancer', host));
  const dw = $('.ms-dots', host).getBoundingClientRect().width;
  if (dw / n < 15) $('.ms-dots', host).classList.add('tiny');
  sizeKeys();
  const bb = $('.ms-beatbtn', host);
  if (bb) bb.addEventListener('click', () => {
    const on = !beatOnFor(song); m.beatOn[song.id] = on; US.save();
    bb.classList.toggle('off', !on); bb.setAttribute('aria-pressed', on);
    anim(bb, [{ transform: 'scale(1)' }, { transform: 'scale(1.25) rotate(-8deg)' }, { transform: 'scale(1)' }], { duration: 360, easing: 'ease-out' });
    US.say(on ? beatById(song.groove).say : 'No beat.');
    if (G) G.dancer.hop();
    if (R && R.alive && R.beat && A.ac) { R.beat.gain.cancelScheduledValues(A.ac.currentTime); R.beat.gain.setTargetAtTime(on ? 1 : 0, A.ac.currentTime, .02); }
    else if (on) previewGroove(song.groove, song.meter, spbOf(song, mode), 1);
  });
  $('.ms-keys', host).addEventListener('pointerdown', e => {
    const b = e.target.closest('.ms-key'); if (!b) return;
    e.preventDefault(); keyTap(+b.dataset.k);
  });
  const go1 = () => {
    if (mode === 'think') watchThenListen(); else listen();
  };
  US.say(song.name + '! ' + (mode === 'think' ? 'Watch!' : 'Listen!'));
  later(go1, 1300);
}
function sizeKeys() {
  if (!G || !G.keys) return;
  G.keys.forEach(k => k.style.setProperty('--hpx', k.getBoundingClientRect().height + 'px'));
  const ln = G.lanes[0]; if (ln) { const w = ln.getBoundingClientRect().width; G.el.style.setProperty('--ns', Math.max(34, Math.min(w * .82, 78)) + 'px'); }
}
function cue(html, ms) {
  if (!G) return; G.cue.innerHTML = html; G.cue.classList.add('on');
  if (ms) later(() => G && G.cue.classList.remove('on'), ms);
}
const CUE = {
  listen: () => `<span class="ci">${UI.ear()}</span>Listen`,
  watch: () => `<span class="ci">👀</span>Watch`,
  turn: () => `<span class="ci">👆</span>Your turn!`,
  beat: () => `<span class="ci">🎵</span>Your turn!`,
};
const keyOf = midi => G.song.keys.indexOf(midi);
const keyColor = k => PAL[palFor(k, G.song.keys.length)][0];
function flashKey(k, strong) {
  const b = G.keys[k]; if (!b) return;
  anim($('.ms-flash', b), [{ opacity: strong ? .75 : .55 }, { opacity: 0 }], { duration: 380, easing: 'ease-out' });
  anim(b, [{ transform: 'translateY(0) scale(1)' }, { transform: 'translateY(6px) scale(.95,.92)', offset: .25 }, { transform: 'translateY(-4px) scale(1.03,1.05)', offset: .6 }, { transform: 'none' }], { duration: 340, easing: 'ease-out' });
}
function markDot(i) {
  const d = G.dots[i]; if (d) d.classList.add('on');
  const played = G.dots.filter(x => x.classList.contains('on')).length;
  G.fill.style.transform = `scaleX(${played / G.dots.length})`;
}
function setNext() {
  G.keys.forEach(b => b.classList.remove('next', 'hinted'));
  if (G.phase !== 'turn' || G.idx >= G.song.notes.length) return;
  const k = keyOf(G.song.notes[G.idx][0]);
  if (G.mode === 'glow') G.keys[k].classList.add('next');
}
function hintNext() {
  if (!G || G.phase !== 'turn' || G.idx >= G.song.notes.length) return;
  const k = keyOf(G.song.notes[G.idx][0]);
  if (!G.keys[k].classList.contains('next')) { G.keys[k].classList.add('next', 'hinted'); G.hints++; }
}
const spbOf = (s, mode) => 60 / (s.bpm * (mode === 'beat' ? .8 : 1));

/* schedule notes [from, to) starting at t0; keys light, dots fill, pony dances */
function scheduleSpan(r, from, to, t0, o) {
  const s = G.song, spb = o.spb, b0 = s.starts[from], b1 = s.starts[to - 1] + s.notes[to - 1][1], inst = st().inst;
  for (let i = from; i < to; i++) {
    const [midi, len] = s.notes[i], t = t0 + (s.starts[i] - b0) * spb;
    play(inst, t, midi, len * spb * .92, o.vol || .95, r.bus);
    at(r, t, () => { const k = keyOf(midi); flashKey(k); if (o.dots !== false) markDot(i); if (Math.random() < .7) flyNote(G.keys[k], keyColor(k), $('.ms-dancer', G.el)); });
  }
  accompany(r, b0, b1, t0, spb);
  grooveSpan(r, b0, b1, t0, spb);
  for (let b = Math.ceil(b0 / s.beat) * s.beat; b < b1 - 1e-6; b += s.beat) at(r, t0 + (b - b0) * spb, () => G.dancer.beat(s.beat * spb * 1000 * .9));
  return t0 + (b1 - b0) * spb;
}
/* oom-pah chords under a span of beats */
function accompany(r, b0, b1, t0, spb) {
  const s = G.song, pat = s.bar === 3 ? [[0, 1], [1.5, 0]] : [[0, 1], [1, 0], [2, 1], [3, 0]];
  for (let bi = s.barOf(b0); bi <= s.barOf(b1 - .01); bi++) {
    const bs = s.barStart(bi);
    pat.forEach(([off, bass]) => {
      const b = bs + off; if (b < b0 - 1e-6 || b >= b1 - 1e-6) return;
      const t = t0 + (b - b0) * spb, c = CHORD[s.chords[bi]];
      if (bass) play('piano', t, c.bass, spb * 1.6, .42, r.bus);
      else c.tri.forEach(mm => play('piano', t, mm, spb * .8, .14, r.bus));
    });
  }
}
function listen(then) {
  const r = newRun(), s = G.song; G.phase = 'listen'; G.el.classList.add('listening');
  cue(CUE.listen());
  const t0 = now() + .15, spb = spbOf(s, G.mode);
  const end = scheduleSpan(r, 0, s.split, t0, { spb });
  if (G.mode === 'beat') { beatTurn(r, end, spb); return; }
  at(r, end + .15, () => (then || yourTurn)());
}
function watchThenListen() {
  const r = newRun(), s = G.song; G.phase = 'watch'; G.el.classList.add('listening');
  cue(CUE.watch());
  const t0 = now() + .15, spb = spbOf(s, 'glow');
  const end = scheduleSpan(r, s.split, s.notes.length, t0, { spb, dots: false });
  at(r, end + .5, () => { US.say('Listen!'); later(() => listen(), 900); });
}
function yourTurn() {
  if (!G) return;
  G.phase = 'turn'; G.el.classList.remove('listening'); G.lastTap = performance.now();
  cue(CUE.turn());
  US.say(G.mode === 'think' ? 'Your turn! Play it from memory!' : 'Your turn! Tap the glowing note!');
  setNext(); idleWatch();
}
function idleWatch() {
  if (!G || G.phase !== 'turn') return;
  const idle = performance.now() - G.lastTap;
  if (G.mode === 'think' && idle > 4500) hintNext();
  if (idle > 9000) { G.lastTap = performance.now(); US.say(G.mode === 'think' ? 'Need help? Tap the glowing note!' : 'Tap the glowing note!'); if (G.mode === 'think') hintNext(); }
  later(idleWatch, 500);
}
function keyTap(k) {
  if (!G) return;
  const s = G.song, midi = s.keys[k], inst = st().inst;
  if (G.phase === 'beat') return beatTap(k);
  if (G.phase !== 'turn') { play(inst, now() + .005, midi, .5, .5); flashKey(k); return; }
  G.lastTap = performance.now();
  const want = s.notes[G.idx][0], t = now() + .005;
  if (midi === want) {
    const i = G.idx, len = s.notes[i][1], spb = spbOf(s, G.mode);
    play(inst, t, midi, Math.max(.3, len * spb), 1);
    // harmony follows her: a soft chord on the first note of each bar
    const bi = s.barOf(s.starts[i]);
    if (i === s.split || s.barOf(s.starts[i - 1]) !== bi) { const c = CHORD[s.chords[bi]]; play('piano', t, c.bass, 1.2, .38); c.tri.forEach(mm => play('piano', t + .02, mm, .9, .12)); }
    flashKey(k, true); markDot(i); flyNote(G.keys[k], keyColor(k), $('.ms-dancer', G.el)); flyNote(G.keys[k], keyColor(k));
    if (i % 4 === 3) { G.dancer.cast(); US.burst(G.dancer.el, { at: .35, r: 90, n: 8 }); } else G.dancer.beat(380);
    G.wrongRun = 0; G.idx++;
    if (G.idx >= s.notes.length) { G.phase = 'done'; setNext(); later(() => finishSong(), 450); return; }
    setNext();
  } else {
    play(inst, t, midi, .35, .45);
    flashKey(k);
    G.misses++; G.wrongRun++;
    const wk = keyOf(want);
    if (G.mode === 'think') hintNext();
    anim(G.keys[wk], [{ transform: 'scale(1)' }, { transform: 'scale(1.1)' }, { transform: 'scale(.97)' }, { transform: 'scale(1)' }], { duration: 420, easing: 'ease-out' });
    if (G.wrongRun === 2 || G.wrongRun % 5 === 0) US.say('Tap the glowing note!');
  }
}

/* -------- Beat mode: notes fall into the lanes in time */
function beatTurn(r, ponyEnd, spb) {
  const s = G.song, gapBeats = s.bar, herT0 = ponyEnd + gapBeats * spb, b0 = s.starts[s.split], inst = st().inst;
  const laneH = G.lanes[0] ? G.lanes[0].clientHeight : 500;
  const FALL = Math.max(1.2, Math.min(2.4, laneH / 290)); // keep notes far enough apart to read
  G.fall = FALL; G.notesB = [];
  // count-in
  const ticks = s.bar === 3 ? 3 : 4;
  for (let i = 0; i < ticks; i++) {
    const t = ponyEnd + i * (gapBeats * spb / ticks);
    drum(i === ticks - 1 ? 'sparkle' : 'clap', t, beatOnFor(s) ? .14 : .25, r.bus);
    at(r, t, () => { const c = $('.ms-count', G.el); if (!c) return; c.innerHTML = `<b>${ticks - i > 3 ? '♪' : ticks - i}</b>`; });
  }
  at(r, ponyEnd, () => { G.phase = 'beat'; G.el.classList.remove('listening'); cue(CUE.beat(), 2400); });
  for (let i = s.split; i < s.notes.length; i++) {
    const [midi, len] = s.notes[i], t = herT0 + (s.starts[i] - b0) * spb, k = keyOf(midi);
    // a soft guide voice the pony sings; it steps aside when she hits the note
    let g = null;
    if (R && R.bus && soundOn()) { g = A.ac.createGain(); g.gain.value = .28; g.connect(R.bus); play(inst, t, midi, len * spb * .9, 1, g); }
    const el = document.createElement('div'); el.className = 'ms-fall'; el.style.display = 'none';
    const c = PAL[palFor(k, s.keys.length)]; el.style.setProperty('--c', c[0]); el.style.setProperty('--cl', c[1]);
    el.innerHTML = icon(PAL_ICON[palFor(k, s.keys.length)], c[0]);
    G.lanes[k].appendChild(el);
    G.notesB.push({ i, t, k, el, g, len, done: false });
  }
  const end = herT0 + (s.len - b0) * spb;
  accompany(r, b0, s.len, herT0, spb);
  grooveSpan(r, b0, b0 + gapBeats, ponyEnd, spb); // the count-in bar: one more bar of the song's grid
  grooveSpan(r, b0, s.len, herT0, spb);
  for (let b = Math.ceil(b0 / s.beat) * s.beat; b < s.len - 1e-6; b += s.beat) at(r, herT0 + (b - b0) * spb, () => G.dancer.beat(s.beat * spb * 900));
  G.beatEnd = end;
  const frame = () => {
    if (!R || !R.alive || !G) return;
    const tn = now();
    for (const nb of G.notesB) {
      if (nb.done) continue;
      const dt = nb.t - tn;
      if (dt > FALL) continue;
      const lane = G.lanes[nb.k], H = lane.clientHeight, ns = nb.el.offsetWidth || 60;
      if (nb.el.style.display === 'none') nb.el.style.display = '';
      const yHit = H - 6 - ns; // top of the hit ring
      const y = yHit * (1 - dt / FALL) - (1 - dt / FALL < 0 ? 0 : 0);
      nb.el.style.transform = `translate3d(0,${Math.min(y, H + 40)}px,0)`;
      if (tn > nb.t + .32) { nb.done = true; nb.el.classList.add('miss'); const e2 = nb.el; setTimeout(() => e2.remove(), 400); G.misses++; }
    }
    if (tn > end + .6 && G.phase === 'beat') { G.phase = 'done'; finishSong(); return; }
    R.raf = requestAnimationFrame(frame);
  };
  R.raf = requestAnimationFrame(frame);
}
function beatTap(k) {
  const s = G.song, tn = now(), inst = st().inst;
  let best = null, bd = 1e9;
  for (const nb of G.notesB) { if (nb.done || nb.k !== k) continue; const d = Math.abs(nb.t - tn); if (d < bd) { bd = d; best = nb; } }
  if (best && (tn - best.t < .32) && (best.t - tn < .36)) {
    best.done = true; G.hits++;
    if (best.g) { best.g.gain.cancelScheduledValues(tn); best.g.gain.setTargetAtTime(0, tn, .015); }
    play(inst, tn + .003, s.keys[k], Math.max(.3, best.len * spbOf(s, 'beat')), 1);
    markDot(best.i); flashKey(k, true);
    const el = best.el; US.burst(el, { r: 70, n: 8 }); flyNote(el, keyColor(k), $('.ms-dancer', G.el));
    anim(el, [{ transform: el.style.transform + ' scale(1)', opacity: 1 }, { transform: el.style.transform + ' scale(1.6)', opacity: 0 }], { duration: 260, easing: 'ease-out' });
    setTimeout(() => el.remove(), 250);
    if (G.hits % 4 === 0) G.dancer.cast();
  } else {
    play(inst, tn + .003, s.keys[k], .3, .4); flashKey(k);
  }
}

/* -------- the end of a song */
function finishSong() {
  if (!G) return;
  const s = G.song, m = st(), mode = G.mode, n = s.notes.length - s.split;
  let stars;
  if (mode === 'beat') { const r = G.hits / n; stars = r >= .8 ? 3 : r >= .5 ? 2 : 1; }
  else { const e = G.misses + G.hints * (mode === 'think' ? 1 : 0); stars = e <= 1 ? 3 : e <= 4 ? 2 : 1; }
  const before = doneCount(), prev = m.done[s.id], first = !prev;
  const firstMode = !prev || !(prev.modes || {})[mode];
  m.done[s.id] = { stars: Math.max(prev ? prev.stars : 0, stars), plays: (prev ? prev.plays : 0) + 1, modes: Object.assign({}, prev && prev.modes, { [mode]: Math.max(stars, ((prev && prev.modes) || {})[mode] || 0) }) };
  m.plays = (m.plays || 0) + 1;
  US.save();
  // fireworks
  stopRun();
  $$('.ms-fall', G.el).forEach(e => e.remove());
  G.keys.forEach(b => b.classList.remove('next'));
  G.fill.style.transform = 'scaleX(1)'; G.dots.forEach(d => d.classList.add('on'));
  $('.ms-goalstar', G.el).classList.add('win');
  const t = now() + .05; [60, 64, 67, 72, 76, 79, 84].forEach((mm, i) => play('bells', t + i * .07, mm, .6, .5));
  US.celebrate('big');
  G.dancer.party();
  cue(`<span class="ci">🎉</span>Yay!`);
  US.say('You did it!');
  const after = doneCount();
  later(() => showEnd(stars), 900);
  // rewards: gems, stars, unlocks
  queueAward({ gems: first ? 5 : 2, stars, reason: first ? 'You finished the song!' : null });
  if (firstMode && mode !== 'glow') queueAward({ gems: 3, reason: mode === 'beat' ? 'You played to the beat!' : 'You played it from memory!' });
  if (first) {
    const fresh = SONGS.slice(Math.min(SONGS.length, START_SONGS + before * OPEN_PER_SONG), Math.min(SONGS.length, START_SONGS + after * OPEN_PER_SONG)).filter(x => !m.done[x.id]);
    if (fresh.length) queueAward({ gems: 3, reason: fresh.length > 1 ? `New songs! ${fresh.map(x => x.name).join(' and ')}!` : `A new song! ${fresh[0].name}!` });
    INSTS.forEach(i => { if (i.need > before && i.need <= after) queueAward({ gems: 5, stars: 1, reason: `You got the ${i.name}!` }); });
    if (after >= MAGIC_AT && !m.magic) { m.magic = true; US.save(); queueAward({ pony: magicPony(), reason: 'A Music Magic pony!' }); }
  }
}
function showEnd(stars) {
  if (!G || SCREEN !== 'play') return;
  const s = G.song, i = SONGS.indexOf(s), nx = SONGS[i + 1], nextOk = nx && songOpen(nx);
  const end = $('.ms-end', G.el);
  end.innerHTML = `<div class="ms-endcard">
    <div class="ms-endstars">${[1, 2, 3].map(k => STAR(k > stars)).join('')}</div>
    <div class="ms-endtxt">You did it!</div>
    <div class="ms-endbtns">
      <button class="btn sky" data-e="hear" data-say="Hear the whole song!" aria-label="Hear it">${UI.ear()}</button>
      <button class="btn mint" data-e="again" data-say="Again!" aria-label="Again">${UI.again()}</button>
      ${nextOk ? `<button class="btn" data-e="next" data-say="${esc(nx.name)}!" aria-label="Next song"><span class="em">${nx.em}</span>${UI.next()}</button>` : ''}
      <button class="btn alt" data-e="songs" data-say="Songs" aria-label="Songs">${UI.grid()}</button>
    </div></div>`;
  end.classList.add('on');
  $$('[data-e]', end).forEach(b => b.addEventListener('click', () => {
    const e = b.dataset.e;
    if (e === 'again') go('play', { song: s });
    else if (e === 'next') go('play', { song: nx });
    else if (e === 'songs') go('songs');
    else if (e === 'hear') hearAll(end);
  }));
}
function hearAll(end) {
  end.classList.remove('on');
  const r = newRun(), s = G.song;
  G.dots.forEach(d => d.classList.remove('on')); G.fill.style.transform = 'scaleX(0)';
  cue(CUE.listen());
  const e = scheduleSpan(r, 0, s.notes.length, now() + .2, { spb: spbOf(s, 'glow') });
  at(r, e + .4, () => { G.dancer.party(); end.classList.add('on'); G.cue.classList.remove('on'); });
}

/* ============================================================ BUILD MY SONG */
const SEQ = { playing: false, step: 0, next: 0, timer: 0, bus: null };
let B = null; // build screen refs
function draft() { return st().draft; }
function renderBuild(host) {
  const m = st(), d = draft();
  if (!INSTS.some(i => i.id === d.inst)) d.inst = m.inst;
  host.innerHTML = `<div class="ms-screen ms-build">
    <div class="ms-btop">${backBtn('menu')}<h2>Make</h2><div class="ms-dancer"></div></div>
    <div class="ms-bmain">
      <div class="ms-gridwrap"></div>
      <div class="ms-side">
        <div class="ms-ctrl">
          <button class="btn mint big ms-playbtn" data-b="play" aria-label="Play">${UI.play()}</button>
          <button class="btn sun" data-b="dice" data-say="Magic song!" aria-label="Magic song">${US.icon('dice')}</button>
          <button class="btn" data-b="save" data-say="Save my song!" aria-label="Save">${UI.save()}</button>
        </div>
        <button class="btn ms-clear" data-b="clear" aria-label="Clear all">${UI.trash()}<span>Clear All</span></button>
        <div class="ms-ctrl">
          <div class="ms-pill" role="group" aria-label="Speed">
            ${TEMPO_UI.map(([id, em, say, lbl]) => `<button data-tempo="${id}" data-say="${esc(say)}" aria-label="${lbl}">${em}</button>`).join('')}
          </div>
          <div class="ms-pill" role="group" aria-label="Length">
            <button data-len="8" data-say="Short song" aria-label="Short"><b>8</b></button>
            <button data-len="16" data-say="Long song" aria-label="Long"><b>16</b></button>
          </div>
        </div>
        <div class="ms-beats" role="group" aria-label="Beat">
          <span class="ms-beatlbl" data-say="Pick a beat!" aria-hidden="true">${UI.drum()}</span>
          ${BEATS.map(b => `<button class="ms-bt" data-beat="${b.id}" data-quiet data-say="${esc(b.say)}" aria-label="${esc(b.name)}">${b.em}</button>`).join('')}
        </div>
        ${instShelf()}
      </div>
    </div>
    <div class="ms-mine"></div>
  </div>`;
  wireBack(host);
  B = { host, el: $('.ms-build', host), wrap: $('.ms-gridwrap', host), dancer: makeDancer($('.ms-btop .ms-dancer', host)), playBtn: $('.ms-playbtn', host) };
  wireShelf(host, i => { draft().inst = i.id; US.save(); });
  $$('[data-b]', host).forEach(b => b.addEventListener('click', () => buildAct(b.dataset.b, b)));
  $$('[data-tempo]', host).forEach(b => b.addEventListener('click', () => { m.tempo = b.dataset.tempo; d.tempo = m.tempo; US.save(); syncPills(); B.dancer.hop(); }));
  $$('[data-len]', host).forEach(b => b.addEventListener('click', () => { d.steps = +b.dataset.len; US.save(); syncPills(); drawGrid(); }));
  $$('[data-beat]', host).forEach(b => b.addEventListener('click', () => {
    draft().beat = b.dataset.beat; US.save(); syncPills();
    anim(b, [{ transform: 'scale(1)' }, { transform: 'scale(1.25) rotate(-8deg)', offset: .4 }, { transform: 'scale(1)' }], { duration: 380, easing: 'ease-out' });
    if (b.dataset.beat === 'off') { B.dancer.sway(-1); return; }
    B.dancer.hop();
    if (!SEQ.playing) previewGroove(b.dataset.beat, 'b4', stepDur() * 2, 1); // playing: it switches on the next sixteenth
  }));
  syncPills(); drawGrid(); drawMine();
}
function syncPills() {
  const m = st(), d = draft();
  $$('[data-tempo]', B.host).forEach(b => b.classList.toggle('on', b.dataset.tempo === m.tempo));
  $$('[data-len]', B.host).forEach(b => b.classList.toggle('on', +b.dataset.len === (d.steps || 8)));
  $$('[data-beat]', B.host).forEach(b => { const on = b.dataset.beat === d.beat; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  $$('.ms-inst', B.host).forEach(b => b.classList.toggle('on', b.dataset.inst === st().inst && instOpen(instById(b.dataset.inst))));
}
function gridLayout() {
  const d = draft(), steps = d.steps || 8, W = innerWidth, H = innerHeight;
  const wide = W >= 900 && W > H;
  const availW = Math.min(1180, W) - 32 - (W < 600 ? 12 : 20) - (wide ? 350 : 0);
  const two = steps === 16 && !wide && availW < 16 * 46;
  const cols = two ? 8 : steps, rows = two ? 14 : 7;
  const gap = W < 520 ? 4 : 7;
  const availH = H - 76 - 12 - 80 - (wide ? 78 : 500) - (two ? 20 : 0);
  let cs = Math.floor((availW - gap * (cols - 1)) / cols);
  if (!two && W >= 600) cs = Math.min(cs, Math.floor((availH - gap * (rows - 1) - 14) / rows));
  cs = Math.max(34, Math.min(cs, 104));
  return { steps, cols, two, gap, cs };
}
function drawGrid() {
  const d = draft(), L = gridLayout(), blocks = L.two ? [[0, 8], [8, 16]] : [[0, L.steps]];
  B.L = L;
  B.wrap.innerHTML = blocks.map(([a, z], bi) => {
    let h = `<div class="ms-gblock" data-blk="${bi}" style="--cs:${L.cs}px;--gap:${L.gap}px;grid-template-columns:repeat(${z - a},${L.cs}px);grid-auto-rows:${L.cs}px"><div class="ms-ph"></div>`;
    for (let r = 0; r < 7; r++) for (let c = a; c < z; c++) {
      const v = d.g[r][c], q = Math.floor(c / 4) % 2 === 1 ? ' q' : '';
      if (r < 6) { const p = PAL[ROW_PAL[r]]; h += `<div class="ms-cell${q}${v ? ' on' : ''}" data-r="${r}" data-c="${c}" style="--c:${p[0]};--cl:${p[1]};--cd:${p[2]}"><span class="ci">${icon(PAL_ICON[ROW_PAL[r]], p[0])}</span></div>`; }
      else h += `<div class="ms-cell drum drumrow0${q}${v ? ' on d' + v : ''}" data-r="6" data-c="${c}"><span class="ci">${icon(v ? DRUMS[v] : 'boom', '#d84f96')}</span></div>`;
    }
    return h + '</div>';
  }).join('');
  B.cells = {}; $$('.ms-cell', B.wrap).forEach(e => { B.cells[e.dataset.r + ',' + e.dataset.c] = e; });
  $$('.ms-gblock', B.wrap).forEach(wireGrid);
}
function wireGrid(blk) {
  let paint = null;
  const apply = (cell, first) => {
    if (!cell || !cell.dataset) return;
    const r = +cell.dataset.r, c = +cell.dataset.c, g = draft().g;
    if (first) {
      if (r === 6) paint = { r: 6, v: (g[6][c] + 1) % 4 };
      else paint = { r: -1, v: g[r][c] ? 0 : 1 };
    }
    if (r === 6 && paint.r !== 6) return;
    if (r !== 6 && paint.r === 6) return;
    if (g[r][c] === paint.v) return;
    g[r][c] = paint.v; US.save();
    paintCell(cell, r, c);
    if (paint.v) { previewCell(r, c); anim(cell, [{ transform: 'scale(.7)' }, { transform: 'scale(1.18)', offset: .5 }, { transform: 'scale(1)' }], { duration: 320, easing: 'ease-out' }); if (Math.random() < .5) flyNote(cell, r === 6 ? '#ff8fc8' : PAL[ROW_PAL[r]][0]); }
  };
  blk.addEventListener('pointerdown', e => {
    const cell = e.target.closest('.ms-cell'); if (!cell) return;
    e.preventDefault(); try { blk.setPointerCapture(e.pointerId); } catch (x) {}
    apply(cell, true);
  });
  blk.addEventListener('pointermove', e => {
    if (!paint) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const cell = el && el.closest && el.closest('.ms-cell');
    if (cell && blk.contains(cell)) apply(cell, false);
  });
  const end = () => { paint = null; };
  blk.addEventListener('pointerup', end); blk.addEventListener('pointercancel', end);
}
function paintCell(cell, r, c) {
  const v = draft().g[r][c];
  if (r === 6) { cell.className = cell.className.replace(/\s?d[123]\b/g, '').replace(/\son\b/, ''); if (v) cell.classList.add('on', 'd' + v); $('.ci', cell).innerHTML = icon(v ? DRUMS[v] : 'boom', '#d84f96'); }
  else cell.classList.toggle('on', !!v);
}
function previewCell(r, c) {
  const t = now() + .005;
  if (r === 6) drum(DRUMS[draft().g[6][c]], t, .8);
  else play(st().inst, t, ROWS[r], .45, .8);
}
function stepDur() { return 60 / TEMPO[st().tempo] / 2; }
function seqStart() {
  if (!eng()) return;
  SEQ.playing = true; SEQ.step = 0; SEQ.next = now() + .08;
  SEQ.bus = A.ac.createGain(); SEQ.bus.connect(A.bus);
  SEQ.beatBus = A.ac.createGain(); SEQ.beatBus.connect(A.beat);
  B.el.classList.add('playing'); B.playBtn.classList.add('on'); B.playBtn.innerHTML = UI.stop(); B.playBtn.setAttribute('aria-label', 'Stop');
  clearInterval(SEQ.timer); SEQ.timer = setInterval(seqTick, 25); seqTick();
}
function seqStop() {
  if (!SEQ.playing) return;
  SEQ.playing = false; clearInterval(SEQ.timer); SEQ.vis && SEQ.vis.forEach(clearTimeout); SEQ.vis = [];
  [SEQ.bus, SEQ.beatBus].forEach(b => { if (b && A.ac) { b.gain.setTargetAtTime(0, A.ac.currentTime, .05); setTimeout(() => { try { b.disconnect(); } catch (e) {} }, 500); } });
  if (B && B.el) { B.el.classList.remove('playing'); B.playBtn.classList.remove('on'); B.playBtn.innerHTML = UI.play(); B.playBtn.setAttribute('aria-label', 'Play'); $$('.ms-mycard.playing', B.host).forEach(x => x.classList.remove('playing')); }
}
function seqTick() {
  if (!SEQ.playing) return;
  const d = draft(), steps = d.steps || 8, sd = stepDur(), inst = st().inst;
  while (SEQ.next < now() + .12) {
    const c = SEQ.step % steps, t = SEQ.next;
    const on = []; for (let r = 0; r < 6; r++) if (d.g[r][c]) on.push(r);
    const v = on.length ? .9 / Math.sqrt(on.length) : 0;
    on.forEach(r => play(inst, t, ROWS[r], sd * 1.7, v, SEQ.bus));
    if (d.g[6][c]) drum(DRUMS[d.g[6][c]], t, .8, SEQ.bus);
    // the beat: one bar = 8 steps, so it loops with an 8 or a 16 step song
    let kick = false;
    if (d.beat && d.beat !== 'off') {
      const j = (SEQ.step % 8) * 2;
      kick = grooveHit(d.beat, 'b4', j, t, SEQ.beatBus);
      grooveHit(d.beat, 'b4', j + 1, t + sd / 2, SEQ.beatBus);
    }
    const ms = Math.max(0, (t - now()) * 1000);
    (SEQ.vis = SEQ.vis || []).push(setTimeout(() => stepVisual(c, sd, kick), ms));
    if (SEQ.vis.length > 40) SEQ.vis.splice(0, 20);
    SEQ.next += sd; SEQ.step++;
  }
}
function stepVisual(c, sd, kick) {
  if (!SEQ.playing || !B || !B.L) return;
  if (kick) { const bt = $('.ms-bt.on', B.host); if (bt) anim(bt, [{ transform: 'scale(1)' }, { transform: 'scale(1.14)', offset: .25 }, { transform: 'scale(1)' }], { duration: 220, easing: 'ease-out' }); }
  const L = B.L, bi = L.two ? (c >= 8 ? 1 : 0) : 0, col = L.two ? c % 8 : c;
  $$('.ms-gblock', B.wrap).forEach((blk, i) => {
    const ph = $('.ms-ph', blk);
    if (i === bi) { ph.style.opacity = ''; ph.style.transform = `translateX(${col * (L.cs + L.gap)}px)`; }
    else ph.style.opacity = '0';
  });
  for (let r = 0; r < 7; r++) {
    const cell = B.cells[r + ',' + c];
    if (cell && draft().g[r][c]) {
      anim(cell, [{ transform: 'scale(1)' }, { transform: 'scale(1.2) rotate(-4deg)', offset: .35 }, { transform: 'scale(1)' }], { duration: Math.min(360, sd * 1000 * 1.4), easing: 'ease-out' });
      if (Math.random() < .25) flyNote(cell, r === 6 ? '#ff8fc8' : PAL[ROW_PAL[r]][0]);
    }
  }
  if (c % 2 === 0) B.dancer.beat(sd * 2000 * .9);
}
let clearSure = 0;
function buildAct(a, btn) {
  const d = draft(), m = st();
  if (a === 'play') { if (SEQ.playing) seqStop(); else seqStart(); return; }
  if (a === 'clear') {
    if (!clearSure) { clearSure = 1; btn.classList.add('sure'); US.say('Tap again to clear!'); later(() => { clearSure = 0; btn.classList.remove('sure'); }, 2600); return; }
    clearSure = 0; btn.classList.remove('sure');
    if (SEQ.playing) seqStop();
    $$('.ms-cell.on', B.wrap).forEach((cell, i) => anim(cell, [{ transform: 'scale(1)', opacity: 1 }, { transform: `translateY(-30px) scale(.2) rotate(${(i % 2 ? 1 : -1) * 90}deg)`, opacity: 0 }], { duration: 380, delay: i * 12, easing: 'ease-in' }));
    US.sfx('whoosh');
    US.say('All clear!');
    setTimeout(() => { d.g = blankGrid(); d.beat = 'off'; d.steps = 8; US.save(); if (SCREEN === 'build') { syncPills(); drawGrid(); } }, 420);
    return;
  }
  if (a === 'dice') {
    const steps = d.steps || 8, g = blankGrid(); let r = 2 + Math.floor(Math.random() * 3);
    for (let c = 0; c < 16; c++) {
      if (c % 8 === 7 && Math.random() < .5) continue;
      if (Math.random() < .82) { r = Math.max(0, Math.min(5, r + [-2, -1, -1, 0, 1, 1, 2][Math.floor(Math.random() * 7)])); g[r][c] = 1; if (c % 4 === 0 && Math.random() < .5) g[Math.min(5, r + 2)][c] = 1; }
      g[6][c] = c % 4 === 0 ? 1 : c % 4 === 2 ? 2 : (c % 8 === 7 && Math.random() < .6 ? 3 : 0);
    }
    g[5][0] = 1; for (let r2 = 0; r2 < 5; r2++) g[r2][steps - 1] = 0; g[5][steps - 1] = 1;
    d.g = g; US.save(); drawGrid(); US.sfx('magic'); B.dancer.cast();
    $$('.ms-cell.on', B.wrap).forEach((cell, i) => anim(cell, [{ transform: 'scale(0) rotate(-90deg)' }, { transform: 'scale(1.2)', offset: .6 }, { transform: 'scale(1)' }], { duration: 420, delay: i * 18, easing: 'ease-out', fill: 'backwards' }));
    if (!SEQ.playing) setTimeout(() => SCREEN === 'build' && seqStart(), 500);
    return;
  }
  if (a === 'save') { saveSheet(); return; }
}
function gridEmpty(g) { return g.every(row => row.every(v => !v)); }
function saveSheet() {
  const d = draft(), m = st();
  if (gridEmpty(d.g)) { US.say('Tap the squares to make music first!'); anim(B.wrap, [{ transform: 'scale(1)' }, { transform: 'scale(1.03)' }, { transform: 'scale(1)' }], { duration: 400 }); return; }
  let pic = 0;
  const nameFor = i => { const base = PICS[i][1] + ' Song'; const same = m.mine.filter(x => x.name === base || x.name.indexOf(base + ' ') === 0).length; return same ? `${base} ${same + 1}` : base; };
  US.sheet(`<div class="ms-save"><h3><span class="em">${PICS[0][0]}</span><span>My Song</span></h3>
    <div class="ms-pics">${PICS.map((p, i) => `<button class="${i ? '' : 'on'}" data-pic="${i}" data-say="${esc(p[1])}!" aria-label="${esc(p[1])}">${p[0]}</button>`).join('')}</div>
    <input id="msName" maxlength="24" value="${esc(nameFor(0))}" aria-label="Song name">
    <button class="btn big mint" id="msSave" data-say="Saved!">${UI.save()} Save</button></div>`, (body, close) => {
    const inp = $('#msName', body); let typed = false;
    inp.addEventListener('input', () => { typed = true; });
    $$('[data-pic]', body).forEach(b => b.addEventListener('click', () => {
      pic = +b.dataset.pic; $$('[data-pic]', body).forEach(x => x.classList.toggle('on', x === b));
      $('h3 .em', body).textContent = PICS[pic][0]; if (!typed) inp.value = nameFor(pic);
    }));
    $('#msSave', body).addEventListener('click', () => {
      const name = (inp.value || '').trim().slice(0, 24) || nameFor(pic);
      const song = { id: 's' + Date.now().toString(36), name, pic: PICS[pic][0], inst: st().inst, tempo: st().tempo, beat: d.beat || 'off', steps: d.steps || 8, g: US.clone(d.g), t: Date.now() };
      m.mine.unshift(song); if (m.mine.length > 40) m.mine.length = 40;
      const firstSave = !m.saved; m.saved = (m.saved || 0) + 1; US.save();
      close('save');
      drawMine(song.id);
      US.celebrate('small');
      B.dancer.party();
      queueAward(firstSave ? { gems: 5, stars: 1, reason: 'You made your own song!' } : { gems: 1, reason: 'Song saved!' });
    });
  }, { say: 'Pick a picture for your song!' });
}
function drawMine(freshId) {
  const m = st(), host = $('.ms-mine', B.host); if (!host) return;
  host.innerHTML = `<h3>${US.icon('heart')}My Songs</h3>` + (m.mine.length ? `<div class="ms-minelist">${m.mine.map(s => `
    <div class="ms-mycard${s.id === freshId ? ' fresh' : ''}" data-id="${s.id}" role="button" tabindex="0" aria-label="${esc(s.name)}">
      <span class="em">${esc(s.pic)}</span><span class="nm">${esc(s.name)}</span>
      <button class="del" data-del="${s.id}" aria-label="Delete">${'<svg viewBox="0 0 40 40"><path d="M12 12l16 16M28 12L12 28" stroke="#a46bff" stroke-width="5" stroke-linecap="round"/></svg>'}</button>
    </div>`).join('')}</div>` : `<div class="ms-empty"><span class="em">🎶</span><br>Make a song and save it!</div>`);
  $$('.ms-mycard', host).forEach(card => card.addEventListener('click', e => {
    const del = e.target.closest('.del');
    if (del) {
      e.stopPropagation();
      if (!del.classList.contains('sure')) { del.classList.add('sure'); US.say('Tap again to throw it away.'); setTimeout(() => del.classList.remove('sure'), 2600); return; }
      m.mine = m.mine.filter(x => x.id !== del.dataset.del); US.save(); US.sfx('pop');
      anim(card, [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(0)', opacity: 0 }], { duration: 260 });
      setTimeout(() => drawMine(), 260); return;
    }
    loadMine(card.dataset.id);
  }));
}
function loadMine(id) {
  const m = st(), s = m.mine.find(x => x.id === id); if (!s) return;
  seqStop();
  const g = blankGrid(); (s.g || []).forEach((row, r) => row.forEach((v, c) => { if (r < 7 && c < 16) g[r][c] = v | 0; }));
  m.draft = { g, steps: s.steps === 16 ? 16 : 8, beat: BEATS.some(b => b.id === s.beat) ? s.beat : 'off' }; // songs saved before beats had none
  if (instOpen(instById(s.inst))) m.inst = s.inst;
  if (TEMPO[s.tempo]) m.tempo = s.tempo;
  US.save(); syncPills(); drawGrid();
  US.say(s.name + '!');
  setTimeout(() => { if (SCREEN !== 'build') return; seqStart(); const card = $(`.ms-mycard[data-id="${id}"]`, B.host); if (card) card.classList.add('playing'); }, 600);
}

/* ============================================================ the view */
let resizeT = 0;
function onResize() {
  clearTimeout(resizeT);
  resizeT = setTimeout(() => {
    if (US.current() !== 'music') return;
    if (SCREEN === 'build' && B) { const L = gridLayout(); if (!B.L || L.cs !== B.L.cs || L.two !== B.L.two) drawGrid(); }
    if (SCREEN === 'play') sizeKeys();
  }, 150);
}
US.addView({
  id: 'music', label: 'Music',
  say: () => 'Music time! Play a song, or make your own!',
  html: '<div class="ms" id="msRoot"></div>',
  onShow(el, opts) {
    injectCSS(); st();
    try { US.music.stop(); } catch (e) {}
    ROOT = $('#msRoot', el);
    eng();
    go((opts && opts.screen) || 'menu', opts || {});
    window.addEventListener('resize', onResize);
  },
  onHide() {
    stopRun(); seqStop(); clearLater(); G = null;
    window.removeEventListener('resize', onResize);
    try { if (US.state.settings.music > 0) US.music.start(); } catch (e) {}
  },
});
/* backgrounded: stop the grid; a timed song restarts when she comes back */
let resumeSong = null;
document.addEventListener('visibilitychange', () => {
  if (US.current() !== 'music') return;
  if (document.hidden) {
    seqStop();
    if (SCREEN === 'play' && G && /listen|watch|beat/.test(G.phase)) { resumeSong = G.song; stopRun(); }
  } else if (resumeSong) { const s = resumeSong; resumeSong = null; if (SCREEN === 'play') go('play', { song: s }); }
});
/* for tests and the grown-up corner */
US.song = { SONGS, INSTS, BEATS, play, drum, go: (s, o) => go(s, o || {}), state: st, stats: () => Object.assign({}, A.stats),
  /* render a beat offline under a melody and measure both (tests): {beat, melody, mix} each {peak, rms} */
  measureBeat(style, o) {
    o = o || {};
    const bpm = o.bpm || 104, spb = 60 / bpm, bars = o.bars || 2, secs = bars * 4 * spb + 1, sr = 44100;
    const live = { ac: A.ac, bus: A.bus, beat: A.beat, cache: A.cache, waves: A.waves };
    const tw = [60, 60, 67, 67, 69, 69, 67, 67, 65, 65, 64, 64, 62, 62, 60, 60];
    const one = (withBeat, withMel) => {
      const oc = new OfflineAudioContext(1, Math.floor(sr * secs), sr);
      A.ac = oc; A.cache = {}; A.waves = {};
      A.bus = oc.createGain(); A.bus.gain.value = .85; A.bus.connect(oc.destination);
      A.beat = oc.createGain(); A.beat.gain.value = BEAT_LVL; A.beat.connect(oc.destination);
      try {
        if (withMel) tw.slice(0, bars * 4 * 2).forEach((m, i) => VOICES[o.inst || 'piano'](.05 + i * spb / 2, m, spb / 2 * .9, .9, A.bus));
        if (withBeat) for (let i = 0; i < bars * 16; i++) grooveHit(style, 'b4', i % 16, .05 + i * spb / 4, A.beat);
      } finally { Object.assign(A, live); }
      return oc.startRendering().then(b => { const d = b.getChannelData(0); let pk = 0, ss = 0, bad = false; for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (!(v < 10)) bad = true; if (v > pk) pk = v; ss += d[i] * d[i]; } return { peak: +pk.toFixed(3), rms: +Math.sqrt(ss / d.length).toFixed(4), nan: bad }; });
    };
    return Promise.all([one(true, false), one(false, true), one(true, true)]).then(([beat, melody, mix]) => ({ beat, melody, mix }));
  },
  /* render one voice offline and measure it (tests): {peak, rms, tail} */
  measure(inst, midi, secs) {
    const live = A.ac, liveBus = A.bus, liveCache = A.cache, liveWaves = A.waves;
    const oc = new OfflineAudioContext(1, Math.floor(44100 * (secs || 2)), 44100);
    A.ac = oc; A.bus = oc.destination; A.cache = {}; A.waves = {};
    try { if (DRUM[inst]) DRUM[inst](0.01, .8, oc.destination); else VOICES[inst](0.01, midi || 60, .5, 1, oc.destination); }
    finally { A.ac = live; A.bus = liveBus; A.cache = liveCache; A.waves = liveWaves; }
    return oc.startRendering().then(b => { const d = b.getChannelData(0); let pk = 0, ss = 0, tail = 0; for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > pk) pk = v; ss += d[i] * d[i]; if (i > d.length * .9) tail = Math.max(tail, v); } return { peak: +pk.toFixed(3), rms: +Math.sqrt(ss / d.length).toFixed(4), tail: +tail.toFixed(4), nan: d.some(x => isNaN(x)) }; });
  },
};
})();

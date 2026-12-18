/* Unicorn Smash -- words.js
   Shared by the word games (Pony Word, Word Search, Letter Sounds):
   - US.words.pic(word): a picture clue for a word (emoji, a paint swatch for
     a colour, or our own drawings: the active pony, a horn, a wing).
   - US.words.has(word): is this a real word we know (for guesses).
   - US.lv: levels that unlock as she wins. Each game keeps
     {lvl, max, wins:{level:n}} under its own US.state key; a row of level
     pills, dots toward the next level, and a big level-up with a reward. */
(function () {
'use strict';
const US = window.US, esc = US.esc;

/* ============================================================ pictures */
const E = {
  cat: '🐱', dog: '🐶', sun: '☀️', pig: '🐷', hat: '👒', bed: '🛏️', cup: '🥤', bus: '🚌', fox: '🦊', hen: '🐔', bug: '🐛', map: '🗺️',
  box: '📦', net: '🥅', pen: '🖊️', web: '🕸️', van: '🚐', log: '🪵', bat: '🦇', cap: '🧢', nut: '🥜', rat: '🐀', mug: '☕', leg: '🦵',
  bag: '👜', jet: '✈️', pan: '🍳', hug: '🤗', big: '🐘', run: '🏃‍♀️', hop: '🐇', sit: '🪑', two: '2️⃣', six: '6️⃣', ten: '🔟', yes: '👍',
  hot: '🔥', wet: '💦', fun: '🎉', sky: '🌤️', egg: '🥚', bee: '🐝', cow: '🐮', owl: '🦉', toy: '🧸', pie: '🥧', see: '👀', ice: '🧊',
  car: '🚗', ear: '👂', boy: '👦', one: '1️⃣', zoo: '🦒', key: '🔑', tea: '🍵', bow: '🎀', gem: '💎', ant: '🐜', mop: '🧹', jam: '🍓',
  cake: '🎂', fish: '🐟', moon: '🌙', bear: '🐻', ball: '⚽', book: '📖', duck: '🦆', kite: '🪁', ring: '💍', rain: '🌧️', tree: '🌳',
  milk: '🥛', sock: '🧦', five: '5️⃣', nine: '9️⃣', bell: '🔔', boat: '⛵', corn: '🌽', lion: '🦁', door: '🚪', hand: '✋', leaf: '🍃',
  rose: '🌹', nose: '👃', baby: '👶', bird: '🐦', sing: '🎤', home: '🏡', bike: '🚲', wave: '👋', king: '🤴', lamp: '💡', goat: '🐐',
  frog: '🐸', star: '⭐', swim: '🏊‍♀️', crab: '🦀', drum: '🥁', flag: '🚩', snow: '❄️', clap: '👏', sled: '🛷', ship: '🚢', shoe: '👟',
  swan: '🦢', tent: '⛺', nest: '🪺', gift: '🎁', plug: '🔌', fork: '🍴', grin: '😁', drop: '💧', stop: '🛑', chin: '🧔', shell: '🐚',
  horse: '🐴', heart: '💖', happy: '😊', candy: '🍬', cloud: '☁️', apple: '🍎', train: '🚂', smile: '😃', sheep: '🐑', tiger: '🐯',
  zebra: '🦓', pizza: '🍕', house: '🏠', plant: '🪴', music: '🎵', crown: '👑', snake: '🐍', juice: '🧃', grape: '🍇', skate: '⛸️',
  clock: '⏰', spoon: '🥄', sleep: '😴', beach: '🏖️', whale: '🐳', snail: '🐌', bunny: '🐰', puppy: '🐶', lemon: '🍋', bread: '🍞',
  dance: '💃', magic: '✨', fairy: '🧚', party: '🥳', light: '💡', storm: '⛈️', ocean: '🌊', night: '🌃', panda: '🐼', koala: '🐨',
  mouse: '🐭', chick: '🐤', robot: '🤖', piano: '🎹', truck: '🚚', berry: '🍓', sweet: '🍭', sunny: '🌞', teeth: '🦷', shark: '🦈',
  honey: '🍯', rainbow: '🌈', flower: '🌸', unicorn: '🦄', castle: '🏰', kitten: '🐈', cookie: '🍪', cupcake: '🧁', carrot: '🥕',
  banana: '🍌', turtle: '🐢', monkey: '🐵', rocket: '🚀', chair: '🪑', cheese: '🧀', thumb: '👍', bath: '🛁', moth: '🦋', shop: '🛍️',
  chip: '🍟', fan: '🪭', pot: '🍲', bun: '🍔', lip: '👄', pin: '📌', kid: '🧒', mom: '👩', dad: '👨', sad: '😢', top: '🔝', mud: '🟤',
  wig: '💇', vet: '🩺', zip: '🤐', yak: '🐂', gum: '🍬', tub: '🛁', ram: '🐏', pup: '🐶', cub: '🐻', pet: '🐾', lid: '🫙', man: '👨',
  tap: '🚰', dig: '⛏️', sip: '🥤', jug: '🏺', rug: '🧶', fin: '🦈', cot: '🛏️', hut: '🛖', ox: '🐂', sub: '🥪',
};
const COLORS = { red: '#ff4d5e', pink: '#ff7eb6', blue: '#4aa8ff', green: '#3cc88e', purple: '#a46bff', yellow: '#ffd34d', orange: '#ff9a3c', tan: '#d8b48a', gold: '#f0b020' };
const SWATCH = c => `<svg viewBox="0 0 100 100" class="wpic-s"><path d="M50 8c22 0 40 14 40 34 0 14-10 20-20 20-8 0-10 6-6 12 4 7-2 18-16 18C26 92 10 72 10 50 10 26 28 8 50 8z" fill="${c}" stroke="#fff" stroke-width="5"/><ellipse cx="34" cy="30" rx="10" ry="6" fill="#fff" opacity=".45" transform="rotate(-30 34 30)"/></svg>`;
const DRAW = {
  horn: `<svg viewBox="0 0 100 100" class="wpic-s"><path d="M30 92L72 8 70 92z" fill="#ffe27a" stroke="#e0a21a" stroke-width="4" stroke-linejoin="round"/><path d="M33 80l36-10M40 64l31-9M47 48l25-7M55 32l18-5" stroke="#ff8fc8" stroke-width="5" stroke-linecap="round"/><path d="M80 20q0-6 6-6-6 0-6-6 0 6-6 6 6 0 6 6z" fill="#a46bff"/></svg>`,
  wing: `<svg viewBox="0 0 100 100" class="wpic-s"><path d="M14 78C20 40 50 14 90 12 82 22 84 28 76 34c8 0 8 4 2 10 6 2 4 8-4 12 4 4 0 8-8 10-12 6-30 8-52 2z" fill="#fff" stroke="#a46bff" stroke-width="4" stroke-linejoin="round"/><path d="M26 70c14-4 30-14 44-28M22 60c16-10 32-26 46-38" fill="none" stroke="#c9b6ff" stroke-width="4" stroke-linecap="round"/></svg>`,
};
let PONY = null;
function ponyArt() {
  const p = (US.stable && US.stable.active()) || PONY || (PONY = US.pony.random());
  return US.pony.svg(p, { pose: 'stand', size: 160, aura: false, shadow: false });
}
/* picture for a word: '' if we have none */
function pic(w) {
  w = String(w || '').toLowerCase();
  if (w === 'pony') return `<span class="wpic-p">${ponyArt()}</span>`;
  if (COLORS[w]) return SWATCH(COLORS[w]);
  if (DRAW[w]) return DRAW[w];
  if (E[w]) return `<span class="wpic-e">${E[w]}</span>`;
  return '';
}
const hasPic = w => { w = String(w || '').toLowerCase(); return w === 'pony' || !!(COLORS[w] || DRAW[w] || E[w]); };

/* ============================================================ real words (for guesses) */
const COMMON = (`the and you are was for not but can had her his him has its our out day get see one all any new now old way who boy did let put say she too use yes
yet ago air arm art ask bad bag bat bit bow box bun cab cot cut dad den dig dim dip dot dry end eat fan far fat fed few fig fin fit fix fly fog fur gap gas got gum
guy ham hid hit hog hum ice ink jam jar jaw job jog joy kit lap lay led lid lie lit lot low mad man mat men met mix mom mop mud nap net nod oak odd off oil own pad
pal paw pay pea pet pin pit pod pop pot pup rag ram ran raw ray rib rid rim rip rod row rub rug sad sat saw set sew shy sip son spy sum tab tag tan tap tin tip
toe ton top toy tub tug van vet wag wax web win won yak yam zap zip zoo bin fun kid lip hip how why may two big run red hop sit six ten hot wet sky egg bee cow owl
pie car ear key tea gem ant hen pig dog cat sun hat bed cup bus fox bug map pen log cap nut rat mug leg jet pan hug
that with have this will your from they know want been good much some time very when come here just like long make many more only over such take than them well
were what said look play jump down find help away blue call came does each four give goes gold grow hold into keep kind land last left live made mine must name near
next nice open pull ride road room rope same seen show side slow soon stay talk tall tell then told took toys walk warm wash went west wide wind wish word work
yard year bake bark barn bath bean best bird blow boat bone bump bush busy card care cave chin chop club coat coin cold cone cook cool cows crib cube cute dark
deer desk dice dish dive doll dots dove draw drip duck dust ears easy fall farm fast feet fell felt fill fine fire fish flap flat flip flow fold food foot fort
frog full gate girl glad glow glue goat gray grab grin hair half hall hats hear heat hide high hill hole hook hope hops hose huge hugs hunt hurt jeep join joke
kick kiss knee knot lake lamp lane lick lift lime line lips list lock loud luck mail mask meal meat mice mint miss mole moon nail neat neck nest news nose note
oven owls pack page pail pair palm park path paws peek pets pick pile pine pins pipe plan plus poke pond pool pots pups push race rake rest ring rock roll roof
rose rugs safe sail salt sand save seal seed shed shop shut sick sign skin slip snap soap sofa soft song soup spin spot step suit swap tail tape team test tide
tile toad toes tops town trap tube tune twin vase vest wall wave wink wipe wise wolf wood yarn yawn zero zoom cake ball book kite rain tree milk sock pink five
nine bell corn lion door hand leaf baby sing home bike king star swim crab drum flag snow clap sled ship shoe swan tent gift plug fork drop stop pony horn wing
mane tail hoof love
about after again could every first found great green house large learn never other place plant point right small sound spell still study their there these
thing think three water where which world would write apple beach bears black block bloom board brave bread brick bring brown brush build bunch candy chair
chalk cheek chess chest child chips clean clear climb close cloth cloud clown crane crash crawl cream cross crowd crown dance daisy dream dress drink drive eagle
earth fairy feast field fifty flame float floor flour fresh frost fruit funny giant glass globe grape grass happy heart honey horse hotel juice jelly kitty
knock laugh lemon light lucky lunch magic mango match melon money month mouse mouth music night noise north ocean onion paint panda paper party peach pearl
penny phone piano pilot pizza plane plate plums porch puppy queen quiet quick quilt radio river robin robot round royal salad scarf scoop seven shade shake
shape share shark sheep shelf shell shine shiny shirt shoes short shout skate skirt sleep slide smell smile snack snail snake socks south space spoon stamp
stand start steam stick stone stool storm story stove sugar sunny sweet swing table teeth thank tiger toast today tooth towel tower train treat truck tulip
twins uncle wagon watch whale wheel white woman yummy zebra bunny sunny berry chick koala unicorn`).split(/\s+/).filter(Boolean);
const DICT = new Set(COMMON.concat(Object.keys(E), Object.keys(COLORS), Object.keys(DRAW)));
const has = w => DICT.has(String(w || '').toLowerCase());
const add = list => list.forEach(w => DICT.add(String(w).toLowerCase()));

const addPic = (w, emoji) => { E[String(w).toLowerCase()] = emoji; };
US.words = { pic, hasPic, has, add, addPic, COLORS };

/* ============================================================ levels */
const CSS = `
.lv { display:flex; align-items:center; justify-content:center; gap:10px 14px; flex-wrap:wrap; }
.lv-pills { display:flex; gap:8px; flex-wrap:wrap; justify-content:center; }
.lv-pill { width:54px; height:54px; border-radius:50%; background:#fff; box-shadow:0 4px 0 #0000001a; font-size:26px; color:var(--ink-soft); display:grid; place-items:center; transition:transform .25s var(--bounce); position:relative; }
.lv-pill.on { background:linear-gradient(180deg,#ff9fcc,#ff6fae); color:#fff; box-shadow:0 4px 0 #d8478c; transform:scale(1.12); }
.lv-pill.lock { background:#efe8f7; box-shadow:none; }
.lv-pill.lock svg { width:30px; height:30px; opacity:.75; }
.lv-pill:active { transform:scale(.88); }
.lv-dots { display:flex; gap:6px; align-items:center; background:#fff; border-radius:28px; padding:6px 14px; box-shadow:0 4px 0 #0000001a; min-height:50px; }
.lv-dots i { width:30px; height:30px; display:block; }
.lv-dots i svg { width:100%; height:100%; }
.lv-dots i.off svg { filter:grayscale(1); opacity:.28; }
.lv-dots b { font-size:22px; margin-left:4px; }
.lv-up { text-align:center; }
.lv-up .lvt { font-size:clamp(44px,9vw,80px); font-family:'Lilita One',var(--font); font-weight:400; color:#ff6fae; text-shadow:0 4px 0 #fff, 0 6px 0 #d8478c33; margin:4px 0 6px; }
.lv-up .sub { font-size:26px; margin-bottom:12px; }
.lv-up .pz { width:140px; height:140px; margin:0 auto 10px; }
.lv-up .pz .us-pony { width:100%; height:100%; }
@media (max-width: 520px) { .lv-pill { width:44px; height:44px; font-size:22px; } .lv-pills { gap:6px; } .lv-dots { min-height:42px; padding:4px 12px; } .lv-dots i { width:24px; height:24px; } }
.wpic-e { font-size:1em; line-height:1; display:block; font-family:"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif; }
.wpic-s, .wpic-p svg { width:1em; height:1em; display:block; }
.wpic-p { display:block; }
`;
function css() { if (document.getElementById('lv-style')) return; const s = document.createElement('style'); s.id = 'lv-style'; s.textContent = CSS; document.head.appendChild(s); }

/* st(key, n): the saved progress for a game with n levels */
function st(key) {
  const S = US.state;
  if (!S[key] || typeof S[key] !== 'object') S[key] = {};
  const g = S[key];
  if (!(g.lvl >= 1)) g.lvl = 1;
  if (!(g.max >= 1)) g.max = 1;
  if (!g.wins || typeof g.wins !== 'object') g.wins = {};
  return g;
}
/* pills for every level plus dots toward the next one */
function bar(g, n, need) {
  css();
  let h = '<div class="lv"><div class="lv-pills">';
  for (let i = 1; i <= n; i++) {
    const open = i <= g.max;
    h += `<button class="lv-pill${i === g.lvl ? ' on' : ''}${open ? '' : ' lock'}" data-lv="${i}" aria-label="Level ${i}${open ? '' : ' locked'}">${open ? i : US.icon('lock')}</button>`;
  }
  h += '</div>';
  const w = g.wins[g.lvl] || 0;
  if (g.lvl === g.max && g.max < n) {
    h += `<div class="lv-dots" aria-label="${Math.min(w, need)} of ${need} to the next level">`;
    for (let i = 0; i < need; i++) h += `<i class="${i < w ? '' : 'off'}">${US.icon('star')}</i>`;
    h += '</div>';
  } else h += `<div class="lv-dots" aria-label="${w} wins">${US.icon('star').replace('<svg', '<svg style="width:30px;height:30px"')}<b>${w}</b></div>`;
  return h + '</div>';
}
/* wire the pills: pick an open level, or hear how to open a locked one */
function wire(root, g, need, onPick) {
  root.querySelectorAll('.lv-pill').forEach(b => b.onclick = () => {
    const i = +b.dataset.lv;
    if (i > g.max) { US.sfx('boop'); US.say(`Level ${i} is locked. Win level ${g.max} ${need} times to open it!`); return; }
    if (i === g.lvl) { US.say(`Level ${i}!`); return; }
    g.lvl = i; US.save(); US.say(`Level ${i}!`); onPick(i);
  });
}
/* a win: returns the newly opened level, or 0 */
function win(g, n, need) {
  g.wins[g.lvl] = (g.wins[g.lvl] || 0) + 1;
  let up = 0;
  if (g.lvl === g.max && g.max < n && g.wins[g.lvl] >= need) { g.max++; up = g.max; }
  US.save();
  return up;
}
/* the big level-up: confetti, a fanfare, gems and something new to wear */
function levelUp(to, game, onPlay) {
  css();
  US.celebrate('huge');
  const p = US.stable && US.stable.active();
  const gems = 5 + to * 3;
  let item = null;
  try { item = US.eggs && US.eggs.rollItem({ common: 30, rare: 45, epic: 20, legendary: 5 }); } catch (e) {}
  US.sheet(`<div class="lv-up"><div class="pz" id="lvPony"></div><div class="lvt">Level ${to}!</div><div class="sub">${esc(game)}</div>
    <div class="row"><button class="btn big mint" id="lvGo" data-say="Let's go!">${US.icon('star')} Play</button></div></div>`, (body, close) => {
    if (p) { const el = US.ponyEl(p, { pose: 'stand' }); body.querySelector('#lvPony').appendChild(el); setTimeout(() => US.hop(el), 300); }
    body.querySelector('#lvGo').onclick = () => { close('go'); onPlay && onPlay(to); };
  }, { onClose: why => { if (why !== 'go') onPlay && onPlay(to); } });
  setTimeout(() => {
    US.award({ gems, reason: `Level up! Level ${to} is open!`, from: { x: innerWidth / 2, y: innerHeight / 2 } });
    if (item) setTimeout(() => US.award({ item: item.id }), 1400);
  }, 500);
}
US.lv = { st, bar, wire, win, levelUp, css };
})();

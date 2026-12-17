/* Unicorn Smash -- ponies.js
   The pony model, the layered-SVG renderer, powers, names, special ponies
   and the cosmetic catalogue. Loaded after core.js; adds US.pony, US.powers,
   US.names, US.specials, US.items, US.palette, US.emblem.

   Every pony is OUR OWN design: drawn from parameters, side view facing right.
   Drawing space is a 256 x 256 box; the feet stand on y = 240 * K + offset
   (see FEET below), centred on x = 128. */
(function () {
'use strict';
const US = window.US || (window.US = {});
const TAU = Math.PI * 2, D2R = Math.PI / 180;
const f = v => Math.round(v * 10) / 10;

/* ------------------------------------------------------------ colour */
function hex2rgb(h) { h = String(h).replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function rgb2hex(r, g, b) { return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join(''); }
function rgb2hsl(r, g, b) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0; const l = (mx + mn) / 2; if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; } return [h, s, l]; }
function hsl2rgb(h, s, l) { if (!s) return [l * 255, l * 255, l * 255]; const q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q; const k = t => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < .5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; }; return [k(h + 1 / 3) * 255, k(h) * 255, k(h - 1 / 3) * 255]; }
function shade(hex, dl, ds) { if (!hex || hex[0] !== '#') return hex; const [h, s, l] = rgb2hsl(...hex2rgb(hex)); return rgb2hex(...hsl2rgb(h, Math.max(0, Math.min(1, s + (ds || 0))), Math.max(0, Math.min(1, l + dl)))); }
function mix(a, b, t) { const A = hex2rgb(a), B = hex2rgb(b); return rgb2hex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t); }
const INK = '#5a3a86';
function outlineOf(c) { return mix(shade(c, -.28, .12), INK, .42); }
US.color = { shade, mix, outlineOf };

/* special colour keywords that become gradients */
const SPECIAL_COLORS = {
  rainbow: ['#ff8fb8', '#ffc36b', '#fff07a', '#8ff0a4', '#8cc8ff', '#c29bff'],
  galaxy: ['#2b1a5e', '#5b2ca0', '#a24bd6', '#ff7ad9'],
  gold: ['#fff1b0', '#ffd34d', '#e8a417', '#ffe58a'],
  sunset: ['#ff8a9e', '#ffb36b', '#ffe07a'],
  ocean: ['#7fe3ff', '#4aa8ff', '#6f7dff'],
  candy: ['#ffb3e0', '#c9b3ff', '#a8f0ff'],
};
const solidOf = c => SPECIAL_COLORS[c] ? SPECIAL_COLORS[c][1] : c;

/* ------------------------------------------------------------ geometry */
function cr(pts, closed) {
  const n = pts.length; if (n < 2) return '';
  const P = i => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
  let d = `M${f(pts[0][0])},${f(pts[0][1])}`;
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)},${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)},${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])},${f(p2[1])}`;
  }
  return closed ? d + 'Z' : d;
}
/* a lock of hair: a tapered ribbon whose direction bends with s^3 into a curl */
function lockShape(x, y, ang, len, w, curl, wave, ph, taper) {
  const N = 18, ds = len / N, C = [];
  let px = x, py = y;
  taper = taper == null ? .86 : taper;
  for (let i = 0; i <= N; i++) {
    const s = i / N;
    const th = ang * D2R + curl * Math.pow(s, 2.2) + wave * Math.sin(s * TAU * .85 + ph) * s;
    C.push([px, py, th, s]);
    px += Math.cos(th) * ds; py += Math.sin(th) * ds;
  }
  const L = [], R = [];
  C.forEach(([cx, cy, th, s]) => {
    const ww = w * .5 * (1 - taper * Math.pow(s, 1.25));
    const nx = -Math.sin(th), ny = Math.cos(th);
    L.push([cx + nx * ww, cy + ny * ww]); R.push([cx - nx * ww, cy - ny * ww]);
  });
  { // round the tip and the root so no lock ends in a square cut
    const [ex, ey, et] = C[N], ew = w * .5 * (1 - taper);
    L.push([ex + Math.cos(et) * ew * .9, ey + Math.sin(et) * ew * .9]);
    const [rx, ry, rt] = C[0];
    R.unshift([rx - Math.cos(rt) * w * .42, ry - Math.sin(rt) * w * .42]);
  }
  const hl = C.slice(2, Math.round(N * .62)).map(([cx, cy, th, s]) => { const ww = w * .2 * (1 - taper * s); return [cx - Math.sin(th) * ww, cy + Math.cos(th) * ww]; });
  return { d: cr(L.concat(R.reverse()), true), hl: cr(hl, false), tip: C[N] };
}
const sparkle = (x, y, r) => `M${f(x)},${f(y - r)}Q${f(x)},${f(y)} ${f(x + r)},${f(y)}Q${f(x)},${f(y)} ${f(x)},${f(y + r)}Q${f(x)},${f(y)} ${f(x - r)},${f(y)}Q${f(x)},${f(y)} ${f(x)},${f(y - r)}Z`;
function star5(x, y, R, r, rot) { r = r || R * .45; rot = rot || 0; const p = []; for (let i = 0; i < 10; i++) { const a = (-90 + rot + i * 36) * D2R, rr = i % 2 ? r : R; p.push(`${f(x + Math.cos(a) * rr)},${f(y + Math.sin(a) * rr)}`); } return 'M' + p.join('L') + 'Z'; }
const heartPath = (x, y, s) => `M${f(x)},${f(y + s * .9)}C${f(x - s * 1.4)},${f(y)} ${f(x - s * .9)},${f(y - s * 1.1)} ${f(x)},${f(y - s * .35)}C${f(x + s * .9)},${f(y - s * 1.1)} ${f(x + s * 1.4)},${f(y)} ${f(x)},${f(y + s * .9)}Z`;
const rnd = seed => { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; };

/* ------------------------------------------------------------ emblems (24 x 24 icons) */
const EMBLEMS = {
  moon: (a, b) => `<path d="M15.5 2.5a9.5 9.5 0 1 0 6 16.2A8 8 0 0 1 15.5 2.5z" fill="${a}"/><path d="${star5(17.5, 7.5, 3.2)}" fill="${b}"/>`,
  rainbow: (a, b) => `<g fill="none" stroke-linecap="round"><path d="M3 17a9 9 0 0 1 18 0" stroke="#ff7eb0" stroke-width="3"/><path d="M6.2 17a5.8 5.8 0 0 1 11.6 0" stroke="#ffd34d" stroke-width="3"/><path d="M9.3 17a2.7 2.7 0 0 1 5.4 0" stroke="#6fc8ff" stroke-width="3"/></g><circle cx="4.5" cy="18.5" r="2.6" fill="#fff"/><circle cx="19.5" cy="18.5" r="2.6" fill="#fff"/>`,
  flower: (a, b) => `<g fill="${a}">${[0, 72, 144, 216, 288].map(r => `<ellipse cx="12" cy="6.5" rx="3.8" ry="5" transform="rotate(${r} 12 12)"/>`).join('')}</g><circle cx="12" cy="12" r="3.6" fill="${b}"/>`,
  snow: (a, b) => `<g stroke="${a}" stroke-width="2.2" stroke-linecap="round" fill="none">${[0, 60, 120].map(r => `<g transform="rotate(${r} 12 12)"><path d="M12 2.5v19M12 6l-2.6-2.4M12 6l2.6-2.4M12 18l-2.6 2.4M12 18l2.6 2.4"/></g>`).join('')}</g><circle cx="12" cy="12" r="2.2" fill="${b}"/>`,
  star: (a, b) => `<path d="${star5(12, 12.8, 10.5, 4.6)}" fill="${a}"/><path d="${sparkle(19.5, 4.5, 3)}" fill="${b}"/>`,
  heart: (a, b) => `<path d="${heartPath(12, 12.5, 8.4)}" fill="${a}"/><ellipse cx="8.6" cy="9.4" rx="2" ry="1.3" fill="#fff" opacity=".7" transform="rotate(-35 8.6 9.4)"/><path d="${sparkle(19, 4.5, 2.6)}" fill="${b}"/>`,
  ocean: (a, b) => `<path d="M2 14c2.5-3 5-3 7.5 0s5 3 7.5 0 3.5-2.4 5 0v6H2z" fill="${a}"/><path d="M12 2.5c2.6 3.4 4 5.6 4 7.4a4 4 0 0 1-8 0c0-1.8 1.4-4 4-7.4z" fill="${b}"/>`,
  sun: (a, b) => `<g stroke="${b}" stroke-width="2.2" stroke-linecap="round">${[0, 45, 90, 135, 180, 225, 270, 315].map(r => `<path d="M12 1.8v3" transform="rotate(${r} 12 12)"/>`).join('')}</g><circle cx="12" cy="12" r="6.2" fill="${a}"/>`,
  cloud: (a, b) => `<path d="M6.5 19a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.5-1.2A4.6 4.6 0 0 1 18 19z" fill="${a}"/><path d="${sparkle(19, 4.5, 2.8)}" fill="${b}"/>`,
  crystal: (a, b) => `<path d="M6 3h12l4 6-10 13L2 9z" fill="${a}"/><path d="M2 9h20M6 3l3 6 3-6 3 6 3-6M9 9l3 13 3-13" fill="none" stroke="${b}" stroke-width="1.2" stroke-linejoin="round"/>`,
  music: (a, b) => `<path d="M9 17.5V5l11-2.5v12.5" fill="none" stroke="${a}" stroke-width="2.4" stroke-linejoin="round"/><ellipse cx="6.5" cy="17.8" rx="3.4" ry="2.7" fill="${a}"/><ellipse cx="17.5" cy="15.3" rx="3.4" ry="2.7" fill="${a}"/><path d="M9 8.5l11-2.5" stroke="${b}" stroke-width="2.2"/>`,
  butterfly: (a, b) => `<path d="M12 11C9 4 2.5 3 2.5 7.5S7 13 12 12.5M12 11c3-7 9.5-8 9.5-3.5S17 13 12 12.5" fill="${a}"/><path d="M12 12.5c-4 0-7.5 2-6.5 5s4.5 1.6 6.5-3.5c2 5.1 5.5 6.5 6.5 3.5s-2.5-5-6.5-5z" fill="${b}"/><rect x="11.2" y="8" width="1.6" height="10" rx=".8" fill="#6b4aa0"/>`,
};

/* ------------------------------------------------------------ powers */
const POWERS = [
  { id: 'moon', name: 'Moon Glow', emblem: 'moon', color: '#9d8cff', colors: ['#b7a8ff', '#fff0a6'], cheer: 'Moon Glow!',
    runAbility: { id: 'moonFloat', name: 'Moon Float', type: 'float', duration: 4, desc: 'Floats softly over gaps and bumps for a few seconds.' },
    battleMove: { id: 'moonBeam', name: 'Moon Beam', type: 'status', effect: 'sleep', power: 1, desc: 'A silver beam that makes the other side sleepy, so they skip a turn.' } },
  { id: 'rainbow', name: 'Rainbow Burst', emblem: 'rainbow', color: '#ff7eb0', colors: ['#ff9ac4', '#ffd34d'], cheer: 'Rainbow Burst!',
    runAbility: { id: 'rainbowBridge', name: 'Rainbow Bridge', type: 'bridge', duration: 5, desc: 'A rainbow path appears over every gap.' },
    battleMove: { id: 'rainbowBurst', name: 'Rainbow Burst', type: 'attack', power: 3, desc: 'A big bright burst of every color.' } },
  { id: 'flower', name: 'Flower Bloom', emblem: 'flower', color: '#ff8fc8', colors: ['#ffa6d6', '#ffe066'], cheer: 'Flower Bloom!',
    runAbility: { id: 'petalShield', name: 'Petal Shield', type: 'shield', duration: 5, desc: 'Soft petals bounce bumps out of the way.' },
    battleMove: { id: 'bloomHeal', name: 'Bloom Heal', type: 'heal', power: 3, desc: 'Flowers grow and make your pony feel all better.' } },
  { id: 'snow', name: 'Snow Sparkle', emblem: 'snow', color: '#7fd0ff', colors: ['#9fdcff', '#ffffff'], cheer: 'Snow Sparkle!',
    runAbility: { id: 'snowSlide', name: 'Snow Slide', type: 'speed', duration: 4, desc: 'Slides super fast on a sparkly snow trail.' },
    battleMove: { id: 'snowSparkle', name: 'Snow Sparkle', type: 'status', effect: 'freeze', power: 1, desc: 'Gentle snow makes the other side slow and chilly for a turn.' } },
  { id: 'star', name: 'Star Shine', emblem: 'star', color: '#ffc93d', colors: ['#ffd84d', '#ffffff'], cheer: 'Star Shine!',
    runAbility: { id: 'starMagnet', name: 'Star Magnet', type: 'magnet', duration: 6, desc: 'Pulls every gem and star close.' },
    battleMove: { id: 'starShower', name: 'Star Shower', type: 'multi', power: 1, hits: 3, desc: 'Lots of little stars twinkle down, three hits.' } },
  { id: 'heart', name: 'Heart Hug', emblem: 'heart', color: '#ff6f9f', colors: ['#ff7fa8', '#ffd1e3'], cheer: 'Heart Hug!',
    runAbility: { id: 'heartBubble', name: 'Heart Bubble', type: 'life', duration: 0, desc: 'One extra heart: the next bump does not count.' },
    battleMove: { id: 'heartHug', name: 'Heart Hug', type: 'heal', power: 2, cheer: true, desc: 'A big warm hug that heals and cheers.' } },
  { id: 'ocean', name: 'Ocean Wave', emblem: 'ocean', color: '#3fb8e8', colors: ['#5cc8f0', '#c8f4ff'], cheer: 'Ocean Wave!',
    runAbility: { id: 'waveRide', name: 'Wave Ride', type: 'surf', duration: 4, desc: 'Surfs a wave right over the bumps.' },
    battleMove: { id: 'splashWave', name: 'Splash Wave', type: 'attack', power: 2, push: true, desc: 'A splashy wave that pushes the other side back.' } },
  { id: 'sun', name: 'Sun Flare', emblem: 'sun', color: '#ffa53d', colors: ['#ffc24d', '#ff8a5c'], cheer: 'Sun Flare!',
    runAbility: { id: 'sunDash', name: 'Sun Dash', type: 'speed', duration: 3, desc: 'A warm golden dash, super fast.' },
    battleMove: { id: 'sunFlare', name: 'Sun Flare', type: 'attack', power: 3, desc: 'A bright sunny flash.' } },
  { id: 'cloud', name: 'Cloud Hop', emblem: 'cloud', color: '#8fb8ff', colors: ['#ffffff', '#a9c8ff'], cheer: 'Cloud Hop!',
    runAbility: { id: 'cloudHop', name: 'Cloud Hop', type: 'doubleJump', duration: 6, desc: 'Jump again in the air off a fluffy cloud.' },
    battleMove: { id: 'cloudCushion', name: 'Cloud Cushion', type: 'shield', power: 1, desc: 'A fluffy cloud catches the next hit.' } },
  { id: 'crystal', name: 'Crystal Shield', emblem: 'crystal', color: '#b07cff', colors: ['#c9a6ff', '#ffffff'], cheer: 'Crystal Shield!',
    runAbility: { id: 'crystalShield', name: 'Crystal Shield', type: 'invincible', duration: 4, desc: 'A shiny crystal bubble; nothing can bump you.' },
    battleMove: { id: 'crystalWall', name: 'Crystal Wall', type: 'shield', power: 2, desc: 'A sparkly wall that blocks a lot.' } },
  { id: 'music', name: 'Music Magic', emblem: 'music', color: '#ff7ad9', colors: ['#ff8fe0', '#8ad8ff'], cheer: 'Music Magic!',
    runAbility: { id: 'happyTune', name: 'Happy Tune', type: 'slow', duration: 5, desc: 'A happy song makes everything slow down.' },
    battleMove: { id: 'danceParty', name: 'Dance Party', type: 'status', effect: 'dance', power: 1, desc: 'Everyone dances! The other side forgets its move.' } },
  { id: 'butterfly', name: 'Butterfly Breeze', emblem: 'butterfly', color: '#5fd6b0', colors: ['#7fe0c0', '#ffc6e8'], cheer: 'Butterfly Breeze!',
    runAbility: { id: 'butterflyGlide', name: 'Butterfly Glide', type: 'glide', duration: 5, desc: 'Glides far and slow like a butterfly.' },
    battleMove: { id: 'breezeDodge', name: 'Breeze Dodge', type: 'dodge', power: 1, desc: 'A soft breeze: dodge the next move.' } },
];
const POWER = {}; POWERS.forEach(p => { POWER[p.id] = p; });
US.powers = { list: POWERS, get: id => POWER[id] || POWERS[0], ids: POWERS.map(p => p.id) };

function emblemInner(id, color) {
  const p = POWER[id] || POWER.star;
  return (EMBLEMS[p.emblem] || EMBLEMS.star)(color || p.colors[0], p.colors[1]);
}
/* a stand-alone emblem icon for buttons */
US.emblem = (id, size) => `<svg viewBox="0 0 24 24" width="${size || 48}" height="${size || 48}" aria-hidden="true">${emblemInner(id)}</svg>`;

/* ------------------------------------------------------------ names (all original; checked against a blocklist) */
const NAMES = {
  moon: [['Luma', 'Moonbeam', 'Nightsong', 'Lunette', 'Silvie', 'Dreamy', 'Selka', 'Noctie', 'Hushabye'], ['Starwhisper', 'Twinkle', 'Dreamglow', 'Moonpetal', 'Silverhush', 'Nightbell', 'Softshine', 'Moonsilk']],
  rainbow: [['Prisma', 'Rainy', 'Spectra', 'Kaleida', 'Arcy', 'Brightie', 'Colorette', 'Huey'], ['Colorburst', 'Prismtwirl', 'Rainsong', 'Huejump', 'Brightswirl', 'Arcwhirl', 'Glowstripe']],
  flower: [['Petunia', 'Daisy Mae', 'Lilybell', 'Rosie', 'Tulip', 'Poppy', 'Marigold', 'Violetta', 'Clover'], ['Gardenhug', 'Petalpuff', 'Meadowsweet', 'Sunpetal', 'Rosewhirl', 'Budblossom', 'Posyprance']],
  snow: [['Flurrie', 'Icicle', 'Glacie', 'Snowdrop', 'Frostine', 'Sleetie', 'Mittens', 'Wintry'], ['Snowtwirl', 'Frostkiss', 'Icewhisper', 'Glitterfrost', 'Coldcuddle', 'Snowsparkle', 'Flakewhirl']],
  star: [['Stella', 'Nova', 'Astra', 'Starla', 'Comet', 'Gleamy', 'Vega', 'Wishie'], ['Starshower', 'Brightwish', 'Glowtail', 'Wishsparkle', 'Skybright', 'Cometswirl', 'Twinklehoof']],
  heart: [['Cuddles', 'Amora', 'Lovey', 'Sugarplum', 'Hugsy', 'Darla', 'Bellamy', 'Cherie'], ['Heartsong', 'Snugglewhirl', 'Hugglebee', 'Lovelight', 'Cuddlecloud', 'Kindheart', 'Warmhug']],
  ocean: [['Marina', 'Coralie', 'Pearl', 'Wavely', 'Shelly', 'Lagoona', 'Tidelle', 'Aquabelle'], ['Seaspray', 'Wavedancer', 'Shellsong', 'Bubblefin', 'Tidewhisper', 'Coralkiss', 'Splashwhirl']],
  sun: [['Solara', 'Goldie', 'Sola', 'Honey', 'Dawnie', 'Amber', 'Saffie', 'Buttercup'], ['Sunflare', 'Goldenglow', 'Brightbeam', 'Warmwhirl', 'Dayshine', 'Honeyglow', 'Sunskip']],
  cloud: [['Puffy', 'Nimbi', 'Fluffy', 'Billow', 'Cirra', 'Wispy', 'Skye', 'Mallow'], ['Cloudhop', 'Skyskip', 'Puffbounce', 'Fluffwhirl', 'Breezyhop', 'Softcloud', 'Driftfeather']],
  crystal: [['Gemma', 'Opalina', 'Ruby', 'Jewel', 'Sapphie', 'Amethya', 'Quartzy', 'Glinty'], ['Shieldshine', 'Gemheart', 'Crystalwing', 'Glitterguard', 'Prismshield', 'Sparklestone', 'Jewelhoof']],
  music: [['Lyric', 'Chime', 'Jingle', 'Sonata', 'Trilla', 'Tunie', 'Ditty', 'Carol'], ['Songbird', 'Tunewhistle', 'Chimebell', 'Hummingheart', 'Lullasong', 'Jinglehoof', 'Dancetune']],
  butterfly: [['Wingly', 'Papilla', 'Monarcha', 'Breezy', 'Silkie', 'Azura', 'Pipsqueak', 'Flittie'], ['Breezewing', 'Silkwing', 'Wingwhisper', 'Floatabout', 'Twirlwind', 'Dancewing', 'Petalwing']],
};
/* names a cartoon franchise already owns -- never generate these */
const BLOCK = ['twilight', 'sparkle twilight', 'rarity', 'applejack', 'fluttershy', 'pinkie', 'rainbow dash', 'celestia', 'luna', 'cadance', 'cadence', 'starlight glimmer', 'trixie', 'sunset shimmer', 'spike', 'sweetie belle', 'scootaloo', 'apple bloom', 'derpy', 'lyra', 'bon bon', 'vinyl', 'octavia', 'cheerilee', 'zecora', 'discord', 'flurry heart', 'tempest', 'izzy', 'moonbow', 'pipp', 'zipp', 'sunny starscout', 'misty', 'opaline', 'hitch', 'moondancer', 'minuette', 'twinkleshine', 'spitfire', 'soarin', 'cloudchaser', 'starshine', 'starflower', 'firefly', 'cotton candy', 'bluebelle', 'blossom', 'butterscotch', 'minty', 'wysteria', 'skywishes', 'star catcher', 'sweetberry', 'toola', 'medley', 'melody', 'sundance', 'moonstone', 'snowflake', 'glory', 'sparkler'];
const blocked = n => { const l = n.toLowerCase(); return BLOCK.some(b => l === b || l.split(' ').includes(b) || l.indexOf(b + ' ') === 0); };
function makeName(power, rand) {
  rand = rand || Math.random;
  const L = NAMES[power] || NAMES.star;
  for (let i = 0; i < 20; i++) { const n = L[0][Math.floor(rand() * L[0].length)] + ' ' + L[1][Math.floor(rand() * L[1].length)]; if (!blocked(n)) return n; }
  return 'Sparkle Friend';
}
US.names = { make: makeName, lists: NAMES, blocked };

/* ------------------------------------------------------------ palettes */
const PAL = {
  body: ['#fff6fb', '#ffd0e6', '#ffb8d6', '#e6d4ff', '#cdb8ff', '#c4e3ff', '#a9d4ff', '#c6f3df', '#d8f6b4', '#fff2a8', '#ffdcbc', '#ffc2c2', '#bff0ef', '#c3c9ff', '#f3e6d6', '#e6e1f2'],
  mane: ['#ff5fa8', '#ff8fc8', '#e25cff', '#a06bff', '#6f7dff', '#4aa8ff', '#2ec8c8', '#44d68f', '#b5e655', '#ffd33d', '#ff9a3c', '#ff6b7f', '#ffffff', '#8c6bd6', '#ffc0dd', '#9be7ff'],
  maneSpecial: ['rainbow', 'gold', 'galaxy', 'sunset', 'ocean', 'candy'],
  eye: ['#8a5cff', '#3e8bff', '#19b3b3', '#2fbf71', '#ff5fa8', '#ffb020', '#c04dff', '#ff6b6b', '#6a4bd6', '#7a5638'],
  horn: ['#fff4b8', '#ffd34d', '#ffc6e0', '#d9c8ff', '#bfeaff', '#ffffff', '#c6f3df', '#ffb38a'],
  wing: ['#ffffff', '#ffd0e6', '#e6d4ff', '#c4e3ff', '#c6f3df', '#fff2a8', '#ff9ad0', '#9fd8ff', '#c9a6ff'],
  acc: ['#ff5fa8', '#ff8fc8', '#a06bff', '#4aa8ff', '#2ec8c8', '#ffd33d', '#ff6b7f', '#44d68f', '#ffffff'],
};
US.palette = PAL;

/* ------------------------------------------------------------ cosmetics catalogue */
/* every choice that can be locked. Free items are owned from the start. */
const ITEMS = [
  // mane styles
  { id: 'mane:curly', kind: 'maneStyle', val: 'curly', label: 'Curly', rarity: 'common', free: true },
  { id: 'mane:flowing', kind: 'maneStyle', val: 'flowing', label: 'Long', rarity: 'common', free: true },
  { id: 'mane:puffy', kind: 'maneStyle', val: 'puffy', label: 'Puffy', rarity: 'common', free: true },
  { id: 'mane:bob', kind: 'maneStyle', val: 'bob', label: 'Short', rarity: 'rare' },
  { id: 'mane:ponytail', kind: 'maneStyle', val: 'ponytail', label: 'Ponytail', rarity: 'rare' },
  // tails
  { id: 'tail:curly', kind: 'tailStyle', val: 'curly', label: 'Curly', rarity: 'common', free: true },
  { id: 'tail:flowing', kind: 'tailStyle', val: 'flowing', label: 'Long', rarity: 'common', free: true },
  { id: 'tail:puffy', kind: 'tailStyle', val: 'puffy', label: 'Puffy', rarity: 'common', free: true },
  { id: 'tail:swirl', kind: 'tailStyle', val: 'swirl', label: 'Swirl', rarity: 'rare' },
  // special mane colours
  { id: 'color:rainbow', kind: 'maneColor', val: 'rainbow', label: 'Rainbow', rarity: 'rare' },
  { id: 'color:candy', kind: 'maneColor', val: 'candy', label: 'Candy', rarity: 'rare' },
  { id: 'color:sunset', kind: 'maneColor', val: 'sunset', label: 'Sunset', rarity: 'rare' },
  { id: 'color:ocean', kind: 'maneColor', val: 'ocean', label: 'Ocean', rarity: 'epic' },
  { id: 'color:gold', kind: 'maneColor', val: 'gold', label: 'Gold', rarity: 'epic' },
  { id: 'color:galaxy', kind: 'maneColor', val: 'galaxy', label: 'Galaxy', rarity: 'legendary' },
  // coats
  { id: 'coat:solid', kind: 'coat', val: 'solid', label: 'Soft', rarity: 'common', free: true },
  { id: 'coat:starry', kind: 'coat', val: 'starry', label: 'Starry', rarity: 'rare' },
  { id: 'coat:pearl', kind: 'coat', val: 'pearl', label: 'Pearl', rarity: 'epic' },
  { id: 'coat:rainbow', kind: 'coat', val: 'rainbow', label: 'Rainbow', rarity: 'legendary' },
  { id: 'coat:galaxy', kind: 'coat', val: 'galaxy', label: 'Galaxy', rarity: 'legendary' },
  // horns
  { id: 'horn:none', kind: 'horn', val: 'none', label: 'None', rarity: 'common', free: true },
  { id: 'horn:spiral', kind: 'horn', val: 'spiral', label: 'Horn', rarity: 'common', free: true },
  { id: 'horn:swirl', kind: 'horn', val: 'swirl', label: 'Swirl', rarity: 'rare' },
  { id: 'horn:crystal', kind: 'horn', val: 'crystal', label: 'Crystal', rarity: 'epic' },
  { id: 'horn:star', kind: 'horn', val: 'star', label: 'Star', rarity: 'epic' },
  // wings
  { id: 'wing:none', kind: 'wings', val: 'none', label: 'None', rarity: 'common', free: true },
  { id: 'wing:feather', kind: 'wings', val: 'feather', label: 'Wings', rarity: 'common', free: true },
  { id: 'wing:butterfly', kind: 'wings', val: 'butterfly', label: 'Butterfly', rarity: 'rare' },
  { id: 'wing:crystal', kind: 'wings', val: 'crystal', label: 'Crystal', rarity: 'epic' },
  { id: 'wing:star', kind: 'wings', val: 'star', label: 'Star', rarity: 'legendary' },
  // accessories
  { id: 'acc:bow', kind: 'acc', val: 'bow', label: 'Bow', rarity: 'common', free: true },
  { id: 'acc:flowercrown', kind: 'acc', val: 'flowercrown', label: 'Flowers', rarity: 'common', free: true },
  { id: 'acc:glasses', kind: 'acc', val: 'glasses', label: 'Glasses', rarity: 'common', free: true },
  { id: 'acc:flower', kind: 'acc', val: 'flower', label: 'Flower', rarity: 'common', free: true },
  { id: 'acc:starclip', kind: 'acc', val: 'starclip', label: 'Star', rarity: 'rare' },
  { id: 'acc:necklace', kind: 'acc', val: 'necklace', label: 'Necklace', rarity: 'rare' },
  { id: 'acc:scarf', kind: 'acc', val: 'scarf', label: 'Scarf', rarity: 'rare' },
  { id: 'acc:crown', kind: 'acc', val: 'crown', label: 'Crown', rarity: 'epic' },
  // auras
  { id: 'aura:none', kind: 'aura', val: 'none', label: 'None', rarity: 'common', free: true },
  { id: 'aura:sparkle', kind: 'aura', val: 'sparkle', label: 'Sparkle', rarity: 'common', free: true },
  { id: 'aura:hearts', kind: 'aura', val: 'hearts', label: 'Hearts', rarity: 'rare' },
  { id: 'aura:stars', kind: 'aura', val: 'stars', label: 'Stars', rarity: 'epic' },
  { id: 'aura:rainbow', kind: 'aura', val: 'rainbow', label: 'Rainbow', rarity: 'legendary' },
];
const ITEM = {}; ITEMS.forEach(i => { ITEM[i.id] = i; });
US.items = { list: ITEMS, get: id => ITEM[id], find: (kind, val) => ITEMS.find(i => i.kind === kind && i.val === val) };

/* ------------------------------------------------------------ the pony model */
const DEFAULT = { name: 'Pony', power: 'star', body: '#ffd0e6', coat: 'solid', mane: ['#ff5fa8', '#a06bff'], tailColors: null, maneStyle: 'curly', tailStyle: 'curly', eye: '#8a5cff', horn: 'none', hornColor: '#fff4b8', wings: 'none', wingColor: '#ffffff', acc: [], accColor: '#ff5fa8', aura: 'none', emblem: null, rarity: 'common' };
function norm(p) {
  const o = Object.assign({}, DEFAULT, p || {});
  if (!Array.isArray(o.mane) || !o.mane.length) o.mane = DEFAULT.mane.slice();
  o.mane = o.mane.slice(0, 3);
  if (o.tailColors && !o.tailColors.length) o.tailColors = null;
  if (!Array.isArray(o.acc)) o.acc = [];
  return o;
}
/* the tip for what a pony can turn into: horn = unicorn, wings = pegasus, both = alicorn */
const kindTip = p => {
  const k = kindOf(p);
  if (k === 'Pony') return { kind: k, short: 'Add a horn or wings!', say: 'Tip! Add a horn to make a unicorn. Add wings to make a pegasus. Add both to make an alicorn!', add: ['horn', 'wings'] };
  if (k === 'Unicorn') return { kind: k, short: 'Add wings!', say: 'Tip! Add wings to make an alicorn! An alicorn has a horn and wings!', add: ['wings'] };
  if (k === 'Pegasus') return { kind: k, short: 'Add a horn!', say: 'Tip! Add a horn to make an alicorn! An alicorn has a horn and wings!', add: ['horn'] };
  return { kind: k, short: 'Horn and wings!', say: 'She has a horn and wings! She is an alicorn!', add: [] };
};
const kindOf = p => { const h = p.horn && p.horn !== 'none', w = p.wings && p.wings !== 'none'; return h && w ? 'Alicorn' : h ? 'Unicorn' : w ? 'Pegasus' : 'Pony'; };
function randomPony(opts) {
  opts = opts || {}; const R = opts.rand || Math.random; const pick = a => a[Math.floor(R() * a.length)];
  const power = opts.power || pick(US.powers.ids);
  const nm = R() < .4 ? 1 : R() < .7 ? 2 : 3;
  const base = pick(PAL.mane); const mane = [base];
  while (mane.length < nm) { const c = pick(PAL.mane); if (!mane.includes(c)) mane.push(c); }
  const kinds = R();
  return norm({
    name: makeName(power, R), power, body: pick(PAL.body), mane, maneStyle: pick(['curly', 'flowing', 'puffy']), tailStyle: pick(['curly', 'flowing', 'puffy']),
    eye: pick(PAL.eye), horn: kinds < .45 ? 'spiral' : 'none', hornColor: pick(PAL.horn), wings: kinds > .3 && kinds < .75 ? 'feather' : 'none', wingColor: pick(PAL.wing),
    acc: R() < .5 ? [pick(['bow', 'flowercrown', 'flower', 'glasses'])] : [], accColor: pick(PAL.acc), aura: R() < .3 ? 'sparkle' : 'none', rarity: 'common',
  });
}

/* ------------------------------------------------------------ the rig: pose + frame -> joint values */
const FRAMES = { stand: 8, walk: 8, run: 8, fly: 8, jump: 8, cast: 8 };
const HIP = { nb: [86, 186], fb: [98, 184], nf: [138, 186], ff: [150, 184] };
function rig(pose, t) {
  const R = { y: 0, x: 0, rot: 0, sx: 1, sy: 1, head: 0, legs: { nb: [0, 0], fb: [0, 0], nf: [0, 0], ff: [0, 0] }, mane: 0, tail: 0, wing: 0, wingS: 1, eyes: 'open', mouth: 'smile', ear: 0, glow: 0, breathe: 0, stream: 0 };
  const s = Math.sin(TAU * t), c = Math.cos(TAU * t);
  if (pose === 'stand') {
    R.breathe = s; R.mane = s * 2.5; R.tail = Math.sin(TAU * t + 1) * 5; R.wing = s * 3;
    if (t >= .85 && t < .99) R.eyes = 'blink';
    if (t >= .35 && t < .5) R.ear = -10;
  } else if (pose === 'walk' || pose === 'run') {
    const run = pose === 'run';
    const A = run ? 38 : 20, off = run ? { nf: 0, ff: .1, nb: .5, fb: .6 } : { nb: 0, nf: .25, fb: .5, ff: .75 };
    for (const k in off) {
      const th = TAU * (t + off[k]), front = k[1] === 'f';
      const a1 = A * Math.sin(th);
      const lift = Math.max(0, Math.cos(th));
      const a2 = front ? -(run ? 85 : 45) * lift : (run ? 55 : 30) * lift * -1 + (run ? 18 : 0) * Math.max(0, -Math.cos(th));
      R.legs[k] = [front ? a1 : a1 * .9, a2];
    }
    R.y = run ? -5 * Math.abs(Math.sin(TAU * t)) - 2 : -1.5 * Math.abs(Math.sin(TAU * t * 2));
    R.rot = run ? 3 + 2 * Math.sin(TAU * t) : 0;
    R.head = run ? 2 * Math.sin(TAU * t + .6) : Math.sin(TAU * t * 2) * 1.5;
    R.stream = run ? 18 : 6; R.mane = (run ? 5 : 2) * Math.sin(TAU * t * 2); R.tail = (run ? 7 : 4) * Math.sin(TAU * t * 2 + .5);
    R.wing = run ? -6 + 4 * s : 0; R.mouth = run ? 'open' : 'smile';
  } else if (pose === 'fly') {
    const flap = Math.cos(TAU * t); // 1 = up
    R.y = -26 + 5 * Math.sin(TAU * t + 1.2); R.rot = -4;
    R.legs = { nf: [42, -80], ff: [36, -72], nb: [-38, 30], fb: [-32, 26] };
    R.wing = -flap * 38 + 4; R.wingS = .72 + .28 * Math.abs(flap);
    R.stream = 14; R.mane = 4 * s; R.tail = 6 * Math.sin(TAU * t + 1); R.mouth = 'open';
  } else if (pose === 'jump') {
    // 0 crouch, 1 launch, 2-4 up, 5 down, 6 land, 7 recover
    const fr = Math.round(t * 8) % 8;
    const Y = [0, -10, -30, -38, -30, -14, 0, 0][fr];
    const SQ = [[1.12, .86], [.9, 1.14], [.96, 1.05], [1, 1], [1, 1], [.96, 1.06], [1.14, .84], [1.03, .97]][fr];
    R.y = Y; R.sx = SQ[0]; R.sy = SQ[1];
    const tuck = [0, 0, 1, 1, 1, .6, 0, 0][fr];
    R.legs = { nf: [30 * tuck, -90 * tuck], ff: [24 * tuck, -80 * tuck], nb: [-26 * tuck, 40 * tuck], fb: [-20 * tuck, 34 * tuck] };
    if (fr === 0 || fr === 6) R.legs = { nf: [-8, 16], ff: [-8, 16], nb: [10, -16], fb: [10, -16] };
    R.rot = [0, -6, -4, 0, 3, 5, 0, 0][fr]; R.head = [4, -6, -5, 0, 2, 3, 3, 0][fr];
    R.eyes = fr >= 2 && fr <= 4 ? 'happy' : 'open'; R.mouth = fr >= 1 && fr <= 5 ? 'open' : 'smile';
    R.mane = [-4, 8, 10, 2, -6, -10, -6, 0][fr]; R.tail = [-6, 12, 14, 4, -8, -14, -8, 0][fr];
    R.wing = [10, -30, -38, 20, -30, 10, 14, 0][fr];
  } else if (pose === 'cast') {
    R.head = -9 + 1.5 * s; R.legs.nf = [34, -70]; R.rot = -2; R.y = -2 * Math.abs(s);
    R.glow = .65 + .35 * Math.sin(TAU * t); R.mane = 3 * s; R.tail = 5 * Math.sin(TAU * t + 1); R.mouth = 'open';
    R.wing = -14 + 8 * s; R.eyes = t < .5 ? 'happy' : 'open';
  }
  return R;
}

/* ------------------------------------------------------------ parts */
function legSVG(hip, a, colors, far) {
  const [hx, hy] = hip, U = 15, L = 17;
  const a1 = a[0] * D2R, a2 = (a[0] + a[1]) * D2R;
  const kx = hx + U * Math.sin(a1), ky = hy + U * Math.cos(a1);
  const ex = kx + L * Math.sin(a2), ey = ky + L * Math.cos(a2);
  const h0x = kx + L * .62 * Math.sin(a2), h0y = ky + L * .62 * Math.cos(a2);
  const pts = `${f(hx)},${f(hy)} ${f(kx)},${f(ky)} ${f(ex)},${f(ey)}`;
  return `<polyline points="${pts}" fill="none" stroke="${colors.out}" stroke-width="24.5" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<polyline points="${pts}" fill="none" stroke="${far ? colors.far : colors.leg}" stroke-width="19" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<line x1="${f(h0x)}" y1="${f(h0y)}" x2="${f(ex)}" y2="${f(ey)}" stroke="${far ? shade(colors.hoof, -.08) : colors.hoof}" stroke-width="19" stroke-linecap="round"/>` +
    (far ? '' : `<path d="M${f(hx + 4)},${f(hy + 6)} L${f(kx + 4)},${f(ky)}" stroke="#fff" stroke-opacity=".28" stroke-width="3.5" stroke-linecap="round" fill="none"/>`);
}

/* mane and tail: explicit locks [x, y, angle, length, width, curl] in head space.
   angle 0 = right, 90 = down; curl is the total bend (radians) toward the tip. */
const MANES = {
  curly:    { w: 1, wave: .2, taper: .72, locks: [[172, 47, 196, 40, 30, -3.0], [154, 44, 188, 52, 32, -3.3], [136, 53, 160, 58, 32, -3.0], [124, 74, 128, 60, 30, 3.4], [120, 98, 108, 58, 30, -3.6], [122, 120, 98, 52, 28, 3.6]], fore: [176, 48, 24, 38, 27, 2.4, 0] },
  flowing:  { w: 1, wave: .35, taper: .7, locks: [[172, 47, 194, 46, 28, -2.2], [154, 44, 186, 62, 30, -2.4], [136, 53, 150, 78, 30, -1.2], [124, 76, 118, 84, 28, -.8], [120, 100, 104, 84, 28, -.6], [122, 122, 96, 74, 26, -.5]], fore: [176, 48, 26, 40, 26, 1.6, .3] },
  puffy:    { w: 1, wave: 0, taper: .45, locks: [[172, 45, 200, 26, 36, -3.6], [150, 42, 190, 30, 38, -3.6], [132, 54, 160, 32, 38, -3.6], [120, 76, 130, 32, 38, -3.4], [116, 100, 110, 32, 38, -3.4], [118, 124, 100, 30, 36, -3.4], [122, 146, 96, 22, 30, -3.2]], fore: [176, 47, 22, 30, 32, 2.8, 0] },
  bob:      { w: 1, wave: .1, taper: .7, cap: 1, locks: [[172, 47, 196, 36, 30, -3.2], [152, 44, 184, 46, 32, -3.4], [134, 54, 150, 48, 32, -2.6], [122, 76, 112, 44, 30, -2.6], [120, 98, 96, 36, 28, -2.4]], fore: [176, 48, 28, 34, 26, 2.4, 0] },
  ponytail: { w: 1, wave: .4, taper: .8, cap: 1, pony: 1, locks: [[124, 70, 150, 50, 24, -2.4], [122, 66, 205, 74, 32, -3.8]], fore: [176, 48, 24, 28, 22, 2.2, 0] },
};
const TAILS = {
  curly:   { taper: .72, wave: .2, locks: [[140, 52, 26, -3.0], [165, 66, 30, 3.4], [205, 60, 30, -4.2]] },
  flowing: { taper: .7, wave: .35, locks: [[145, 70, 24, -.8], [170, 84, 28, -1.2], [200, 74, 28, -2.6]] },
  puffy:   { taper: .45, wave: 0, locks: [[135, 36, 34, -3.4], [165, 40, 38, -3.6], [200, 36, 38, -3.6]] },
  swirl:   { taper: .8, wave: .1, locks: [[135, 40, 20, -3], [160, 46, 24, 3.0], [200, 84, 36, -6.0]] },
};
const streamed = (ang, k) => ang + (180 - ang) * Math.max(-1, Math.min(1, k));

function paintOf(col, gid) { return SPECIAL_COLORS[col] ? `url(#${gid}-${col})` : col; }

function hornSVG(style, col, gid, glow) {
  if (!style || style === 'none') return '';
  const bx = 183, by = 55, ang = -66 * D2R, len = style === 'star' ? 36 : 40, w = 13;
  const dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy, ny = dx;
  const tip = [bx + dx * len, by + dy * len];
  const L = [bx + nx * w / 2, by + ny * w / 2], R = [bx - nx * w / 2, by - ny * w / 2];
  const out = outlineOf(col);
  let s = '';
  if (glow) s += `<circle cx="${f(tip[0])}" cy="${f(tip[1])}" r="${f(26 + glow * 14)}" fill="url(#${gid}-glow)" opacity="${f(.55 + glow * .45)}"/>`;
  const cone = `M${f(L[0])},${f(L[1])}Q${f(bx + dx * len * .55 + nx * 4.5)},${f(by + dy * len * .55 + ny * 4.5)} ${f(tip[0])},${f(tip[1])}Q${f(bx + dx * len * .55 - nx * 4.5)},${f(by + dy * len * .55 - ny * 4.5)} ${f(R[0])},${f(R[1])}Z`;
  if (style === 'crystal') {
    s += `<path d="${cone}" fill="${col}" stroke="${out}" stroke-width="2.5" stroke-linejoin="round"/>`;
    s += `<path d="M${f(bx)},${f(by)}L${f(tip[0])},${f(tip[1])}L${f(R[0])},${f(R[1])}Z" fill="#fff" opacity=".45"/>`;
    for (let i = 1; i < 4; i++) { const k = i / 4, cx = bx + dx * len * k, cy = by + dy * len * k, ww = w / 2 * (1 - k) + .5; s += `<path d="M${f(cx + nx * ww)},${f(cy + ny * ww)}L${f(cx - nx * ww)},${f(cy - ny * ww)}" stroke="${out}" stroke-width="1.2" opacity=".6"/>`; }
  } else {
    s += `<clipPath id="${gid}-hc"><path d="${cone}"/></clipPath><path d="${cone}" fill="${col}" stroke="${out}" stroke-width="2.5" stroke-linejoin="round"/><g clip-path="url(#${gid}-hc)">`;
    const n = style === 'swirl' ? 5 : 4;
    for (let i = 0; i < n; i++) {
      const k = (i + .6) / (n + .2), cx = bx + dx * len * k, cy = by + dy * len * k;
      s += style === 'swirl'
        ? `<path d="M${f(cx + nx * 9 - dx * 2)},${f(cy + ny * 9 - dy * 2)}Q${f(cx + dx * 4)},${f(cy + dy * 4)} ${f(cx - nx * 9 + dx * 5)},${f(cy - ny * 9 + dy * 5)}" stroke="#fff" stroke-width="3" fill="none" opacity=".75"/>`
        : `<path d="M${f(cx + nx * 9 - dx * 3)},${f(cy + ny * 9 - dy * 3)}L${f(cx - nx * 9 + dx * 4)},${f(cy - ny * 9 + dy * 4)}" stroke="${out}" stroke-width="1.8" opacity=".55"/><path d="M${f(cx + nx * 9 - dx * 1)},${f(cy + ny * 9 - dy * 1)}L${f(cx - nx * 9 + dx * 6)},${f(cy - ny * 9 + dy * 6)}" stroke="#fff" stroke-width="2" opacity=".7"/>`;
    }
    s += `<path d="M${f(L[0] - dx)},${f(L[1] - dy)}L${f(tip[0])},${f(tip[1])}" stroke="#fff" stroke-width="2.6" opacity=".55"/></g>`;
    if (style === 'star') s += `<path d="${star5(tip[0], tip[1] - 2, 10, 4.4, 8)}" fill="#ffe066" stroke="#e0a21a" stroke-width="1.6" stroke-linejoin="round"/><path d="${sparkle(tip[0] - 2.5, tip[1] - 4.5, 2.4)}" fill="#fff"/>`;
  }
  return `<g class="p-horn">${s}</g>`;
}

function wingSVG(style, col, far, R, gid) {
  if (!style || style === 'none') return '';
  const bx = far ? 126 : 116, by = far ? 142 : 148;
  const c = far ? shade(col, -.1) : col, out = outlineOf(col), hi = shade(col, .06);
  const rot = (far ? -6 : 0) + R.wing, sc = R.wingS * (far ? .92 : 1);
  let s = '';
  if (style === 'feather') {
    const P = (x, y) => `${f(bx + x)},${f(by + y)}`;
    const back = `M${P(2, 2)}C${P(-2, -30)} ${P(-28, -58)} ${P(-66, -58)}Q${P(-74, -46)} ${P(-60, -38)}Q${P(-68, -24)} ${P(-50, -22)}Q${P(-54, -8)} ${P(-36, -8)}Q${P(-34, 6)} ${P(-16, 6)}Z`;
    s += `<path d="${back}" fill="${c}" stroke="${out}" stroke-width="2.6" stroke-linejoin="round"/>`;
    s += `<path d="M${P(-4, -6)}C${P(-8, -28)} ${P(-24, -44)} ${P(-46, -46)}Q${P(-50, -34)} ${P(-38, -30)}Q${P(-42, -18)} ${P(-26, -16)}Q${P(-24, -4)} ${P(-10, -2)}Z" fill="${hi}" stroke="${out}" stroke-width="2" stroke-linejoin="round" opacity=".95"/>`;
    s += `<path d="M${P(-8, -14)}C${P(-12, -30)} ${P(-26, -42)} ${P(-44, -44)}" stroke="#fff" stroke-width="3.2" fill="none" stroke-linecap="round" opacity=".75"/>`;
  } else if (style === 'butterfly') {
    const up = cr([[bx, by], [bx - 18, by - 30], [bx - 30, by - 62], [bx - 6, by - 70], [bx + 18, by - 48], [bx + 10, by - 14]], true);
    const lo = cr([[bx - 2, by], [bx - 34, by - 12], [bx - 46, by - 34], [bx - 28, by - 42], [bx - 8, by - 22]], true);
    s += `<path d="${lo}" fill="${mix(c, '#ffffff', .2)}" stroke="${out}" stroke-width="2.4"/><path d="${up}" fill="url(#${gid}-bw${far ? 'f' : ''})" stroke="${out}" stroke-width="2.4"/>`;
    s += `<circle cx="${bx - 6}" cy="${by - 52}" r="7" fill="#fff" opacity=".75"/><circle cx="${bx + 6}" cy="${by - 36}" r="4" fill="#fff" opacity=".6"/><circle cx="${bx - 28}" cy="${by - 28}" r="5" fill="#fff" opacity=".6"/>`;
  } else if (style === 'crystal') {
    const sh = [[[0, 0], [-40, -50], [-26, -14]], [[0, 0], [-18, -66], [-4, -16]], [[0, 0], [4, -58], [8, -10]], [[0, 0], [-48, -24], [-20, -4]]];
    sh.forEach(pts => { s += `<path d="M${pts.map(p => f(bx + p[0]) + ',' + f(by + p[1])).join('L')}Z" fill="url(#${gid}-cw)" stroke="${out}" stroke-width="2" stroke-linejoin="round" opacity=".92"/>`; });
    s += `<path d="M${bx},${by}L${bx - 18},${by - 66}M${bx},${by}L${bx - 40},${by - 50}" stroke="#fff" stroke-width="1.6" opacity=".8"/>`;
  } else if (style === 'star') {
    const shape = cr([[bx + 6, by], [bx - 26, by - 4], [bx - 50, by - 30], [bx - 30, by - 30], [bx - 40, by - 56], [bx - 18, by - 46], [bx - 12, by - 72], [bx + 2, by - 46], [bx + 14, by - 20]], true);
    s += `<path d="${shape}" fill="url(#${gid}-sw)" stroke="${out}" stroke-width="2.4" stroke-linejoin="round"/>`;
    [[-50, -30], [-40, -56], [-12, -72]].forEach(([x, y]) => { s += `<path d="${star5(bx + x, by + y, 7, 3)}" fill="#ffe066" stroke="#e0a21a" stroke-width="1.2"/>`; });
    [[-22, -22, 3], [-8, -38, 2.5], [-30, -14, 2]].forEach(([x, y, r]) => { s += `<path d="${sparkle(bx + x, by + y, r * 1.6)}" fill="#fff"/>`; });
  }
  return `<g transform="rotate(${f(rot)} ${bx} ${by}) translate(${bx} ${by}) scale(1 ${f(sc)}) translate(${-bx} ${-by})"><g class="p-wing${far ? ' far' : ''}" style="transform-origin:${bx}px ${by}px">${s}</g></g>`;
}

function accSVG(id, col, gid) {
  const out = outlineOf(col);
  switch (id) {
    case 'crown': return `<g transform="rotate(-14 158 46)"><path d="M140,52 L138,30 L148,40 L158,24 L168,40 L178,30 L176,52 Z" fill="url(#${gid}-gold)" stroke="#c98a12" stroke-width="2" stroke-linejoin="round"/><circle cx="158" cy="44" r="3.6" fill="${col}"/><circle cx="146" cy="47" r="2.4" fill="#7fd6ff"/><circle cx="170" cy="47" r="2.4" fill="#7fd6ff"/><circle cx="158" cy="24" r="2.6" fill="#fff6c0"/></g>`;
    case 'bow': return `<g transform="rotate(-20 132 68)"><path d="M132,68 C116,52 108,64 112,74 C116,84 126,76 132,68Z" fill="${col}" stroke="${out}" stroke-width="2"/><path d="M132,68 C146,52 156,62 152,72 C148,84 138,76 132,68Z" fill="${col}" stroke="${out}" stroke-width="2"/><path d="M130,70 L122,90 L128,88 L131,94Z M134,70 L140,90 L135,88 L133,94Z" fill="${shade(col, -.06)}" stroke="${out}" stroke-width="1.6"/><circle cx="132" cy="68" r="5" fill="${shade(col, .08)}" stroke="${out}" stroke-width="2"/></g>`;
    case 'flowercrown': {
      let s = `<path d="${cr([[184, 54], [168, 46], [150, 48], [136, 58]], false)}" stroke="#58c27d" stroke-width="3" fill="none"/>`;
      const fl = [[182, 52, col], [168, 45, '#fff0a0'], [153, 47, '#ff9ad0'], [139, 56, col]];
      fl.forEach(([x, y, c], i) => { s += `<g transform="rotate(${i * 20} ${x} ${y})">${[0, 72, 144, 216, 288].map(r => `<ellipse cx="${x}" cy="${y - 4.2}" rx="3.4" ry="4.4" transform="rotate(${r} ${x} ${y})" fill="${c}" stroke="${outlineOf(c)}" stroke-width="1"/>`).join('')}<circle cx="${x}" cy="${y}" r="2.6" fill="#ffd34d"/></g>`; });
      [[160, 44], [145, 51]].forEach(([x, y]) => { s += `<ellipse cx="${x}" cy="${y}" rx="4" ry="2" fill="#7bd88f" transform="rotate(-30 ${x} ${y})"/>`; });
      return s;
    }
    case 'starclip': return `<path d="${star5(190, 62, 9, 4.2, 10)}" fill="#ffe066" stroke="#d99a16" stroke-width="1.8" stroke-linejoin="round"/><path d="${sparkle(187, 59, 2.4)}" fill="#fff"/>`;
    case 'glasses': return `<g fill="#fff" fill-opacity=".18" stroke="${col}" stroke-width="3.4"><path d="${heartPath(187, 98, 15)}"/></g><path d="M171,92 L150,90" stroke="${col}" stroke-width="3" stroke-linecap="round"/><path d="${heartPath(187, 98, 15)}" fill="none" stroke="#fff" stroke-width="1" opacity=".6" transform="translate(0 -1.5)"/>`;
    case 'flower': return `<g>${[0, 60, 120, 180, 240, 300].map(r => `<ellipse cx="142" cy="44" rx="5" ry="7" transform="rotate(${r} 142 51)" fill="${col}" stroke="${out}" stroke-width="1.4"/>`).join('')}<circle cx="142" cy="51" r="4.6" fill="#ffe066" stroke="#e0a21a" stroke-width="1.2"/></g>`;
    case 'necklace': {
      const pts = []; for (let i = 0; i <= 10; i++) { const k = i / 10; pts.push([134 + 42 * k, 146 + 22 * Math.sin(Math.PI * k) - 10 * k]); }
      return `<path d="${cr(pts, false)}" stroke="${shade(col, .1)}" stroke-width="2" fill="none"/>` + pts.map(([x, y]) => `<circle cx="${f(x)}" cy="${f(y)}" r="2.6" fill="#fff" stroke="${out}" stroke-width=".8"/>`).join('') + `<path d="${heartPath(156, 167, 6)}" fill="${col}" stroke="${out}" stroke-width="1.4"/>`;
    }
    case 'scarf': return `<path d="M128,144 C140,162 166,162 180,136" stroke="${out}" stroke-width="17" fill="none" stroke-linecap="round"/><path d="M128,144 C140,162 166,162 180,136" stroke="${col}" stroke-width="13" fill="none" stroke-linecap="round"/><path d="M136,152 C134,166 128,176 120,182 L130,186 C138,178 144,168 146,156Z" fill="${col}" stroke="${out}" stroke-width="2" stroke-linejoin="round"/><path d="M134,148 C146,160 162,158 172,146" stroke="#fff" stroke-width="2.4" fill="none" stroke-dasharray="3 5" opacity=".7"/>`;
  }
  return '';
}

function auraSVG(kind, color, t, animated, gid) {
  if (!kind || kind === 'none') return '';
  const r = rnd(7), items = [];
  const N = kind === 'sparkle' ? 7 : 9;
  for (let i = 0; i < N; i++) {
    const a = r() * TAU + t * TAU * .15, rad = 78 + r() * 34;
    const x = 128 + Math.cos(a) * rad * 1.08, y = 140 + Math.sin(a) * rad * .82, sz = 4 + r() * 5;
    const tw = animated ? 1 : .55 + .45 * Math.sin(TAU * (t + i / N));
    const c = kind === 'rainbow' ? SPECIAL_COLORS.rainbow[i % 6] : kind === 'hearts' ? '#ff7fb0' : kind === 'stars' ? '#ffe066' : '#ffffff';
    const shape = kind === 'hearts' ? heartPath(x, y, sz * .9) : kind === 'stars' ? star5(x, y, sz * 1.2) : sparkle(x, y, sz * 1.3);
    items.push(`<path class="p-tw" style="animation-delay:${f(-i * .37)}s;transform-origin:${f(x)}px ${f(y)}px" d="${shape}" fill="${c}" stroke="${kind === 'sparkle' ? color : 'none'}" stroke-width="1" opacity="${f(tw)}"/>`);
  }
  return `<ellipse cx="128" cy="140" rx="112" ry="96" fill="url(#${gid}-aura)"/>${items.join('')}`;
}

/* ------------------------------------------------------------ the renderer */
let UID = 0;
function coatPaint(p, gid) {
  if (p.coat === 'rainbow') return `url(#${gid}-coat)`;
  if (p.coat === 'galaxy') return `url(#${gid}-coat)`;
  if (p.coat === 'pearl') return `url(#${gid}-coat)`;
  return `url(#${gid}-coat)`;
}
function bodyBase(p) { return p.coat === 'galaxy' ? '#4a2c8c' : p.coat === 'rainbow' ? '#ffd0e6' : p.coat === 'gold' ? '#ffd34d' : p.body; }

function svg(pony, o) {
  o = o || {};
  const p = norm(pony);
  const pose = FRAMES[o.pose] ? o.pose : 'stand';
  const frames = o.frames || FRAMES[pose];
  const t = ((o.frame || 0) % frames) / frames;
  const A = !!o.animated;
  const R = rig(pose, A && pose === 'stand' ? 0 : t);
  const gid = 'u' + (++UID).toString(36);
  const base = bodyBase(p);
  const out = p.coat === 'galaxy' ? '#2a1660' : outlineOf(base);
  const C = { leg: coatPaint(p, gid), far: p.coat === 'galaxy' ? '#3a2276' : shade(base, -.07), out, hoof: p.coat === 'galaxy' ? '#a98bff' : mix(base, outlineOf(base), .28) };
  const maneCols = p.mane, tailCols = p.tailColors || p.mane;
  const maneOut = outlineOf(solidOf(maneCols[0]));
  const tailOut = outlineOf(solidOf(tailCols[0]));
  const power = US.powers.get(p.power);
  const emb = p.emblem || p.power;

  /* --- defs */
  let defs = '';
  const coatStops = p.coat === 'rainbow' ? SPECIAL_COLORS.rainbow.map((c, i) => `<stop offset="${f(i / 5)}" stop-color="${mix(c, '#ffffff', .25)}"/>`).join('')
    : p.coat === 'galaxy' ? `<stop offset="0" stop-color="#7b4fd6"/><stop offset=".55" stop-color="#4a2c8c"/><stop offset="1" stop-color="#2b1a5e"/>`
    : p.coat === 'pearl' ? `<stop offset="0" stop-color="#ffffff"/><stop offset=".35" stop-color="${mix(base, '#ffd6f0', .4)}"/><stop offset=".7" stop-color="${mix(base, '#cfe8ff', .5)}"/><stop offset="1" stop-color="${mix(base, '#e6d4ff', .4)}"/>`
    : `<stop offset="0" stop-color="${shade(base, .06)}"/><stop offset=".6" stop-color="${base}"/><stop offset="1" stop-color="${shade(base, -.06)}"/>`;
  defs += p.coat === 'rainbow' || p.coat === 'pearl'
    ? `<linearGradient id="${gid}-coat" gradientUnits="userSpaceOnUse" x1="60" y1="60" x2="220" y2="230">${coatStops}</linearGradient>`
    : `<radialGradient id="${gid}-coat" gradientUnits="userSpaceOnUse" cx="160" cy="80" r="190">${coatStops}</radialGradient>`;
  const usedSpecial = new Set(maneCols.concat(tailCols).filter(c => SPECIAL_COLORS[c]));
  usedSpecial.forEach(k => {
    const st = SPECIAL_COLORS[k];
    defs += `<linearGradient id="${gid}-${k}" gradientUnits="userSpaceOnUse" x1="40" y1="40" x2="200" y2="230">${st.map((c, i) => `<stop offset="${f(i / (st.length - 1))}" stop-color="${c}"/>`).join('')}</linearGradient>`;
  });
  const glowCol = power.color;
  defs += `<radialGradient id="${gid}-glow"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="${glowCol}" stop-opacity=".8"/><stop offset="1" stop-color="${glowCol}" stop-opacity="0"/></radialGradient>`;
  const auraCol = p.aura === 'rainbow' ? '#ffb3e0' : p.aura === 'hearts' ? '#ffb3cf' : p.aura === 'stars' ? '#ffe680' : glowCol;
  defs += `<radialGradient id="${gid}-aura"><stop offset=".25" stop-color="${auraCol}" stop-opacity=".4"/><stop offset=".7" stop-color="${auraCol}" stop-opacity=".14"/><stop offset="1" stop-color="${auraCol}" stop-opacity="0"/></radialGradient>`;
  defs += `<linearGradient id="${gid}-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset=".5" stop-color="#ffd34d"/><stop offset="1" stop-color="#e8a417"/></linearGradient>`;
  defs += `<linearGradient id="${gid}-iris" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${shade(p.eye, -.22)}"/><stop offset=".55" stop-color="${p.eye}"/><stop offset="1" stop-color="${shade(p.eye, .22, .1)}"/></linearGradient>`;
  if (p.wings === 'butterfly') { const w = p.wingColor; defs += `<linearGradient id="${gid}-bw" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${w}"/><stop offset="1" stop-color="${shade(w, -.1, .2)}"/></linearGradient><linearGradient id="${gid}-bwf" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${shade(w, -.1)}"/><stop offset="1" stop-color="${shade(w, -.2, .2)}"/></linearGradient>`; }
  if (p.wings === 'crystal') defs += `<linearGradient id="${gid}-cw" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="${p.wingColor}"/><stop offset="1" stop-color="${mix(p.wingColor, '#a6e3ff', .5)}"/></linearGradient>`;
  if (p.wings === 'star') defs += `<linearGradient id="${gid}-sw" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${p.wingColor}"/><stop offset=".6" stop-color="${mix(p.wingColor, '#c9a6ff', .5)}"/><stop offset="1" stop-color="#6f5ce0"/></linearGradient>`;

  /* --- tail */
  const tailRoot = [70, 156];
  const TS = TAILS[p.tailStyle] || TAILS.curly;
  const tailLocks = TS.locks.map((L, i) => {
    const sway = R.tail * (1 + i * .3);
    const lk = lockShape(tailRoot[0] + 2, tailRoot[1] - 2 + i * 3, streamed(L[0], R.stream / 30) - sway, L[1], L[2], L[3], TS.wave, i, TS.taper);
    const col = tailCols[i % tailCols.length];
    return `<g class="p-sway s${i % 3}" style="transform-origin:${tailRoot[0]}px ${tailRoot[1]}px;animation-delay:${f(-i * .3)}s"><path d="${lk.d}" fill="${paintOf(col, gid)}" stroke="${tailOut}" stroke-width="2.6" stroke-linejoin="round"/><path d="${lk.hl}" stroke="#fff" stroke-opacity=".45" stroke-width="${f(L[2] * .14)}" fill="none" stroke-linecap="round"/></g>`;
  }).join('');
  const tailG = `<g transform="rotate(${f(R.tail * .4)} ${tailRoot[0]} ${tailRoot[1]})"><g class="p-tail" style="transform-origin:${tailRoot[0]}px ${tailRoot[1]}px">${tailLocks}</g></g>`;

  /* --- mane */
  const M = MANES[p.maneStyle] || MANES.curly;
  let maneBack = '', fore = '';
  M.locks.slice().reverse().forEach((L, ri) => {
    const i = M.locks.length - 1 - ri;
    const [x, y, ang, len, w, curl] = L;
    const sway = R.mane * (1 + i * .15);
    const lk = lockShape(x, y, streamed(ang, R.stream / 40) + sway, len, w * 1.15, curl, M.wave, i * 1.3, M.taper);
    const col = maneCols[i % maneCols.length];
    maneBack += `<g class="p-sway s${i % 3}" style="transform-origin:${f(x)}px ${f(y)}px;animation-delay:${f(-i * .25)}s"><path d="${lk.d}" fill="${paintOf(col, gid)}" stroke="${maneOut}" stroke-width="2.6" stroke-linejoin="round"/><path d="${lk.hl}" stroke="#fff" stroke-opacity=".45" stroke-width="${f(w * .13)}" fill="none" stroke-linecap="round"/></g>`;
  });
  const capFill = paintOf(maneCols[0], gid);
  const mass = M.pony ? '' : `<path d="M184,54 C178,38 152,32 136,42 C120,52 112,74 112,98 C112,120 116,140 124,156 C130,162 140,160 142,150 C136,132 136,110 142,94 C150,76 166,64 186,60Z" fill="${capFill}" stroke="${maneOut}" stroke-width="2.6" stroke-linejoin="round"/>`;
  const cap = M.cap ? `<path d="M186,56 C182,40 164,34 148,38 C132,42 122,54 118,70 C116,82 118,92 122,100 L132,96 C130,84 134,72 142,64 C152,56 168,54 186,58Z" fill="${capFill}" stroke="${maneOut}" stroke-width="2.6" stroke-linejoin="round"/><path d="M152,44 C140,48 130,56 126,68" stroke="#fff" stroke-opacity=".45" stroke-width="4" fill="none" stroke-linecap="round"/>` : '';
  const band = M.pony ? `<ellipse cx="124" cy="68" rx="6.5" ry="9.5" transform="rotate(25 124 68)" fill="${p.accColor}" stroke="${outlineOf(p.accColor)}" stroke-width="2"/>` : '';
  {
    const [fx, fy, fa, fl, fw, fc, fwv] = M.fore;
    const lk = lockShape(fx, fy, fa + R.mane * .6 - R.stream * .4, fl, fw, fc, fwv, 0, M.taper);
    const col = maneCols[maneCols.length > 1 ? 1 : 0];
    fore = `<g class="p-sway s1" style="transform-origin:${fx}px ${fy}px"><path d="${lk.d}" fill="${paintOf(col, gid)}" stroke="${maneOut}" stroke-width="2.6" stroke-linejoin="round"/><path d="${lk.hl}" stroke="#fff" stroke-opacity=".5" stroke-width="3" fill="none" stroke-linecap="round"/></g>`;
    if (p.maneStyle !== 'ponytail') {
      const l2 = lockShape(fx - 12, fy - 2, fa + 8 + R.mane * .5 - R.stream * .4, fl * .75, fw * .85, fc * 1.1, 0, 0, M.taper);
      fore = `<g class="p-sway s2" style="transform-origin:${fx - 12}px ${fy - 2}px"><path d="${l2.d}" fill="${paintOf(maneCols[maneCols.length - 1 > 1 ? 2 : 0], gid)}" stroke="${maneOut}" stroke-width="2.6" stroke-linejoin="round"/></g>` + fore;
    }
  }

  /* --- head */
  const eyeOpen = R.eyes === 'open';
  let eye;
  if (R.eyes === 'happy') eye = `<path d="M172,98 Q185,80 199,96" stroke="${shade(p.eye, -.45)}" stroke-width="4.5" fill="none" stroke-linecap="round"/><path d="M175,90 Q170,84 166,84 M178,86 Q175,79 171,77" stroke="${shade(p.eye, -.45)}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
  else if (R.eyes === 'blink') eye = `<path d="M171,98 Q185,106 199,97" stroke="${shade(p.eye, -.45)}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M173,99 Q167,98 163,95 M176,101 Q171,103 167,103" stroke="${shade(p.eye, -.45)}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
  if (!eye || eyeOpen) {
    const lash = shade(p.eye, -.5, -.2);
    eye = `<g class="p-eye" style="transform-origin:186px 97px">` +
      `<ellipse cx="186" cy="97" rx="13.5" ry="18" transform="rotate(-6 186 97)" fill="#fff" stroke="${lash}" stroke-width="2"/>` +
      `<ellipse cx="189" cy="99" rx="11" ry="15" transform="rotate(-6 189 99)" fill="url(#${gid}-iris)"/>` +
      `<ellipse cx="190" cy="101" rx="6.3" ry="9" transform="rotate(-6 190 101)" fill="${shade(p.eye, -.42, -.1)}"/>` +
      `<ellipse cx="190" cy="108" rx="7" ry="3.2" fill="${shade(p.eye, .3, .1)}" opacity=".7"/>` +
      `<circle cx="184.5" cy="91" r="5" fill="#fff"/><circle cx="193.5" cy="106" r="2.4" fill="#fff"/><path d="${sparkle(191, 93, 2.6)}" fill="#fff"/>` +
      `<path d="M171.5,92 C174,78 190,74 200,86" stroke="${lash}" stroke-width="4" fill="none" stroke-linecap="round"/>` +
      `<path d="M174,85 Q167,81 162,82 M177,80 Q172,73 166,72 M182,77 Q180,69 175,64" stroke="${lash}" stroke-width="2.8" fill="none" stroke-linecap="round"/>` +
      `</g>`;
  }
  const mouth = R.mouth === 'open'
    ? `<path d="M201,126 Q209,138 218,125 Q210,129 201,126Z" fill="#ff7f9e" stroke="${out}" stroke-width="2" stroke-linejoin="round"/>`
    : `<path d="M202,127 Q209,133 217,126" stroke="${out}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
  const earG = (dx, dy, far) => {
    const e = `<path d="M${146 + dx},${62 + dy} C${139 + dx},${44 + dy} ${143 + dx},${31 + dy} ${152 + dx},${22 + dy} C${163 + dx},${33 + dy} ${171 + dx},${45 + dy} ${172 + dx},${56 + dy}Z" fill="${far ? C.far : C.leg}" stroke="${out}" stroke-width="2.6" stroke-linejoin="round"/>` +
      (far ? '' : `<path d="M${151 + dx},${55 + dy} C${148 + dx},${44 + dy} ${150 + dx},${36 + dy} ${153.5 + dx},${30 + dy} C${160 + dx},${38 + dy} ${164 + dx},${46 + dy} ${165 + dx},${53 + dy}Z" fill="#ffb3cf" opacity=".85"/>`);
    return far ? e : `<g transform="rotate(${R.ear} 160 58)"><g class="p-ear" style="transform-origin:160px 58px">${e}</g></g>`;
  };
  const headAcc = p.acc.filter(a => a !== 'necklace' && a !== 'scarf');
  const accBack = headAcc.filter(a => a === 'bow').map(a => accSVG(a, p.accColor, gid)).join('');
  const accFront = headAcc.filter(a => a !== 'bow' && a !== 'glasses').map(a => accSVG(a, p.accColor, gid)).join('');
  const accFace = headAcc.includes('glasses') ? accSVG('glasses', p.accColor, gid) : '';
  const neckAcc = p.acc.filter(a => a === 'necklace' || a === 'scarf').map(a => accSVG(a, p.accColor, gid)).join('');
  const headSil = `<circle cx="166" cy="94" r="44"/><ellipse cx="199" cy="117" rx="27" ry="21.5"/><path d="M134,118 C140,134 156,142 178,140 L176,124Z"/>`;
  const galaxyDots = p.coat === 'galaxy' || p.coat === 'starry' ? (() => { const r = rnd(3); let s = ''; for (let i = 0; i < 26; i++) { const x = 60 + r() * 170, y = 60 + r() * 150; s += r() < .3 ? `<path d="${sparkle(x, y, 2.4 + r() * 2)}" fill="#fff" opacity="${f(.6 + r() * .4)}"/>` : `<circle cx="${f(x)}" cy="${f(y)}" r="${f(.7 + r() * 1.1)}" fill="#fff" opacity="${f(.5 + r() * .5)}"/>`; } return s; })() : '';
  defs += `<clipPath id="${gid}-sil">${headSil}<ellipse cx="112" cy="168" rx="49" ry="35"/><path d="M118,160 C124,136 136,122 150,116 L176,128 C170,142 160,158 156,180Z"/></clipPath>`;
  const coatOverlay = galaxyDots ? `<g clip-path="url(#${gid}-sil)">${galaxyDots}</g>` : '';
  const head = `<g transform="rotate(${f(R.head)} 158 140)">` +
    earG(-13, 5, true) +
    `<g stroke="${out}" stroke-width="5.2" fill="${out}">${headSil}</g><g fill="${C.leg}">${headSil}</g>` +
    `<ellipse cx="152" cy="70" rx="20" ry="13" fill="#fff" opacity=".22" transform="rotate(-25 152 70)"/>` +
    `<ellipse cx="192" cy="121" rx="9" ry="5.6" fill="#ff8fb5" opacity=".42"/>` +
    `<path d="M214,108 q3,-3 5,1" stroke="${out}" stroke-width="2.4" fill="none" stroke-linecap="round"/>` + mouth +
    `<path class="p-emb-dummy" d="" />` +
    mass + maneBack + band + cap + accBack + earG(0, 0, false) + hornSVG(p.horn, p.hornColor, gid, R.glow) + fore + eye + accFace + accFront +
    `</g>`;

  /* --- body */
  const bodySil = `<ellipse cx="112" cy="168" rx="49" ry="35"/><path d="M118,160 C124,136 136,122 150,116 L176,128 C170,142 160,158 156,180Z"/>`;
  const body = `<g stroke="${out}" stroke-width="5.2" fill="${out}">${bodySil}</g><g fill="${C.leg}">${bodySil}</g>` +
    `<ellipse cx="116" cy="192" rx="36" ry="9" fill="${shade(base, -.12)}" opacity=".35"/>` +
    `<ellipse cx="104" cy="150" rx="26" ry="8" fill="#fff" opacity=".25"/>` +
    `<g transform="translate(74 156) scale(1.2)"${R.glow ? ` opacity="${f(.85 + R.glow * .15)}"` : ''}>${R.glow ? `<circle cx="12" cy="12" r="16" fill="url(#${gid}-glow)"/>` : ''}${emblemInner(emb)}</g>`;

  /* --- cast sparkles */
  let fx = '';
  if (pose === 'cast') {
    const r = rnd(11), hx = p.horn !== 'none' ? 200 : 196, hy = p.horn !== 'none' ? 16 : 52;
    for (let i = 0; i < 8; i++) { const a = r() * TAU + t * TAU, d = 16 + ((t * 40 + i * 9) % 30); fx += `<path d="${sparkle(hx + Math.cos(a) * d, hy + Math.sin(a) * d, 3 + r() * 4)}" fill="${i % 2 ? '#fff' : power.color}" opacity="${f(1 - d / 50)}"/>`; }
    if (p.horn === 'none') fx = `<circle cx="${hx}" cy="${hy}" r="${f(18 + R.glow * 10)}" fill="url(#${gid}-glow)"/>` + fx;
  }
  if (pose === 'fly' && p.wings === 'none') {
    const r = rnd(5); for (let i = 0; i < 6; i++) { const x = 80 + r() * 90, y = 218 + r() * 20; fx += `<path d="${sparkle(x, y, 3 + r() * 3)}" fill="${i % 2 ? '#fff' : power.color}" opacity=".9"/>`; }
    fx = `<ellipse cx="124" cy="226" rx="54" ry="12" fill="#fff" opacity=".85"/><ellipse cx="100" cy="220" rx="22" ry="12" fill="#fff" opacity=".9"/><ellipse cx="140" cy="218" rx="26" ry="14" fill="#fff" opacity=".9"/>` + fx;
  }

  /* --- legs */
  const legsFar = legSVG(HIP.fb, R.legs.fb, C, true) + legSVG(HIP.ff, R.legs.ff, C, true);
  const legsNear = legSVG(HIP.nb, R.legs.nb, C, false) + legSVG(HIP.nf, R.legs.nf, C, false);
  const legWrap = (k, s) => A && pose === 'walk' ? `<g class="p-leg ${k}" style="transform-origin:${HIP[k][0]}px ${HIP[k][1]}px">${s}</g>` : s;
  const lf = A && pose === 'walk' ? legWrap('fb', legSVG(HIP.fb, [0, 0], C, true)) + legWrap('ff', legSVG(HIP.ff, [0, 0], C, true)) : legsFar;
  const ln = A && pose === 'walk' ? legWrap('nb', legSVG(HIP.nb, [0, 0], C, false)) + legWrap('nf', legSVG(HIP.nf, [0, 0], C, false)) : legsNear;

  /* --- compose */
  const K = .9, FX = 128, FY = 242; // whole pony scaled into the box, feet on FY
  const poseT = `translate(${f(FX + R.x)} ${f(FY + R.y)}) rotate(${f(R.rot)}) scale(${f(K * R.sx)} ${f(K * R.sy)}) translate(-122 -228)`;
  const breathe = !A && R.breathe ? `translate(0 ${f(-R.breathe * .8)}) ` : '';
  const torso = `<g class="p-breathe" style="transform-origin:120px 200px"><g transform="${breathe}">${wingSVG(p.wings, p.wingColor, true, R, gid)}${tailG}${body}${coatOverlay}${neckAcc}${head}${wingSVG(p.wings, p.wingColor, false, R, gid)}${fx}</g></g>`;
  const shadowW = 50 * (1 + R.y / 120);
  const shadow = o.shadow === false ? '' : `<ellipse cx="${f(126 + R.x)}" cy="246" rx="${f(Math.max(24, shadowW))}" ry="6" fill="#7a4fa8" opacity="${f(.16 * (1 + R.y / 100))}"/>`;
  const aura = o.aura === false ? '' : auraSVG(p.aura, glowCol, t, A, gid);
  const vb = o.view === 'head' ? '86 30 156 156' : '0 0 256 256';
  const size = o.size || 256;
  const cls = 'us-pony' + (A ? ' anim pose-' + pose : '');
  return `<svg xmlns="http://www.w3.org/2000/svg" class="${cls}" viewBox="${vb}" width="${size}" height="${size}" role="img" aria-label="${esc(p.name)}"><defs>${defs}</defs>${shadow}${aura}<g transform="${poseT}"><g class="p-legs-far">${lf}</g><g class="p-legs">${ln}</g>${torso}</g></svg>`;
}
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/* ------------------------------------------------------------ canvas cache */
const CACHE = new Map();
const lookKey = p => { const n = norm(p); return JSON.stringify([n.body, n.coat, n.mane, n.tailColors, n.maneStyle, n.tailStyle, n.eye, n.horn, n.hornColor, n.wings, n.wingColor, n.acc, n.accColor, n.aura, n.emblem, n.power]); };
function canvas(pony, o) {
  o = o || {};
  const pose = FRAMES[o.pose] ? o.pose : 'stand';
  const frames = FRAMES[pose];
  const frame = ((o.frame || 0) % frames + frames) % frames;
  const size = Math.round(o.size || 128);
  const key = lookKey(pony) + '|' + pose + '|' + frame + '|' + size + '|' + (o.aura === false ? 0 : 1) + (o.shadow === false ? 0 : 1) + (o.view || '');
  let c = CACHE.get(key);
  if (c) return c;
  c = document.createElement('canvas'); c.width = c.height = size;
  const img = new Image();
  c.ready = new Promise(res => {
    img.onload = () => { c.getContext('2d').drawImage(img, 0, 0, size, size); c.loaded = true; res(c); };
    img.onerror = () => res(c);
  });
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg(pony, { pose, frame, size, aura: o.aura, shadow: o.shadow, view: o.view }));
  CACHE.set(key, c);
  if (CACHE.size > 600) CACHE.delete(CACHE.keys().next().value);
  return c;
}
function sprites(pony, o) {
  o = o || {}; const pose = FRAMES[o.pose] ? o.pose : 'stand';
  const list = []; for (let i = 0; i < FRAMES[pose]; i++) list.push(canvas(pony, Object.assign({}, o, { pose, frame: i })));
  return Promise.all(list.map(c => c.ready)).then(() => list);
}
function preload(pony, poses, size) { return Promise.all((poses || Object.keys(FRAMES)).map(p => sprites(pony, { pose: p, size }))); }

US.pony = {
  svg, canvas, sprites, preload, FRAMES, norm, kind: kindOf, kindTip, random: randomPony, DEFAULT,
  /* geometry for game modules: fractions of the sprite size */
  ANCHOR: { feetX: .5, feetY: 242 / 256, hornX: (128 + (200 - 122) * .9) / 256, hornY: (242 + (16 - 228) * .9) / 256, left: .18, right: .87, top: .2 },
  clearCache: () => CACHE.clear(),
};

/* ------------------------------------------------------------ special ponies */
/* id, name, rarity, power, look. All original designs. */
const S = (id, name, rarity, power, look) => Object.assign({ special: id, name, rarity, power }, look);
const SPECIALS = [
  // Legendary (6)
  S('astra', 'Astra Nightbloom', 'legendary', 'star', { body: '#4a2c8c', coat: 'galaxy', mane: ['galaxy', '#ff8fe0', '#8cc8ff'], maneStyle: 'flowing', tailStyle: 'flowing', eye: '#ffb020', horn: 'star', hornColor: '#fff4b8', wings: 'star', wingColor: '#ffb3e0', acc: ['crown'], accColor: '#ff5fa8', aura: 'stars' }),
  S('aurora', 'Aurora Prismwing', 'legendary', 'rainbow', { body: '#fff6fb', coat: 'rainbow', mane: ['rainbow', '#ff8fc8', '#8cc8ff'], maneStyle: 'curly', tailStyle: 'swirl', eye: '#c04dff', horn: 'crystal', hornColor: '#ffffff', wings: 'crystal', wingColor: '#ffd0f0', acc: ['starclip'], accColor: '#ff5fa8', aura: 'rainbow' }),
  S('solenne', 'Solenne Sunfire', 'legendary', 'sun', { body: '#ffe58a', coat: 'pearl', mane: ['sunset', '#ff9a3c', '#ffd33d'], maneStyle: 'flowing', tailStyle: 'flowing', eye: '#ff6b6b', horn: 'swirl', hornColor: '#ffd34d', wings: 'feather', wingColor: '#fff2a8', acc: ['crown'], accColor: '#ff9a3c', aura: 'sparkle' }),
  S('glacia', 'Glacia Frostcrown', 'legendary', 'snow', { body: '#e8f6ff', coat: 'pearl', mane: ['ocean', '#ffffff', '#9be7ff'], maneStyle: 'flowing', tailStyle: 'swirl', eye: '#3e8bff', horn: 'crystal', hornColor: '#bfeaff', wings: 'crystal', wingColor: '#c4e3ff', acc: ['crown'], accColor: '#7fd0ff', aura: 'stars' }),
  S('coralie', 'Coralie Seadream', 'legendary', 'ocean', { body: '#bff0ef', coat: 'pearl', mane: ['#2ec8c8', '#4aa8ff', '#ffffff'], maneStyle: 'curly', tailStyle: 'flowing', eye: '#19b3b3', horn: 'swirl', hornColor: '#ffc6e0', wings: 'butterfly', wingColor: '#9fd8ff', acc: ['necklace'], accColor: '#ff8fc8', aura: 'sparkle' }),
  S('rosalind', 'Rosalind Heartsong', 'legendary', 'heart', { body: '#ffd0e6', coat: 'starry', mane: ['candy', '#ff5fa8', '#ffffff'], maneStyle: 'ponytail', tailStyle: 'curly', eye: '#ff5fa8', horn: 'star', hornColor: '#ffc6e0', wings: 'butterfly', wingColor: '#ff9ad0', acc: ['crown', 'necklace'], accColor: '#ff5fa8', aura: 'hearts' }),
  // Epic (8)
  S('nimbi', 'Nimbi Skyskip', 'epic', 'cloud', { body: '#c4e3ff', coat: 'pearl', mane: ['#ffffff', '#9be7ff'], maneStyle: 'puffy', tailStyle: 'puffy', eye: '#3e8bff', horn: 'none', wings: 'feather', wingColor: '#ffffff', acc: ['scarf'], accColor: '#4aa8ff', aura: 'sparkle' }),
  S('opalina', 'Opalina Gemheart', 'epic', 'crystal', { body: '#e6d4ff', coat: 'pearl', mane: ['#a06bff', '#ff8fc8', '#ffffff'], maneStyle: 'bob', tailStyle: 'swirl', eye: '#8a5cff', horn: 'crystal', hornColor: '#d9c8ff', wings: 'none', acc: ['necklace'], accColor: '#a06bff', aura: 'stars' }),
  S('lyric', 'Lyric Chimebell', 'epic', 'music', { body: '#ffc2e8', coat: 'solid', mane: ['#ff5fa8', '#6f7dff', '#9be7ff'], maneStyle: 'ponytail', tailStyle: 'curly', eye: '#6a4bd6', horn: 'spiral', hornColor: '#fff4b8', wings: 'none', acc: ['starclip'], accColor: '#6f7dff', aura: 'sparkle' }),
  S('papilla', 'Papilla Silkwing', 'epic', 'butterfly', { body: '#c6f3df', coat: 'solid', mane: ['#ff8fc8', '#44d68f'], maneStyle: 'flowing', tailStyle: 'flowing', eye: '#2fbf71', horn: 'none', wings: 'butterfly', wingColor: '#ffc0dd', acc: ['flowercrown'], accColor: '#ff8fc8', aura: 'sparkle' }),
  S('moonbeam', 'Moonbeam Twinkle', 'epic', 'moon', { body: '#cdb8ff', coat: 'starry', mane: ['#6f7dff', '#ffffff', '#ffd33d'], maneStyle: 'flowing', tailStyle: 'flowing', eye: '#ffb020', horn: 'spiral', hornColor: '#fff4b8', wings: 'feather', wingColor: '#e6d4ff', acc: [], accColor: '#ffd33d', aura: 'stars' }),
  S('petunia', 'Petunia Gardenhug', 'epic', 'flower', { body: '#fff2a8', coat: 'solid', mane: ['#ff8fc8', '#e25cff', '#ffffff'], maneStyle: 'curly', tailStyle: 'curly', eye: '#2fbf71', horn: 'swirl', hornColor: '#ffc6e0', wings: 'none', acc: ['flowercrown'], accColor: '#ff5fa8', aura: 'hearts' }),
  S('vega', 'Vega Cometswirl', 'epic', 'star', { body: '#a9d4ff', coat: 'starry', mane: ['gold', '#ffffff'], maneStyle: 'curly', tailStyle: 'swirl', eye: '#6a4bd6', horn: 'star', hornColor: '#fff4b8', wings: 'none', acc: [], accColor: '#ffd33d', aura: 'stars' }),
  S('marina', 'Marina Shellsong', 'epic', 'ocean', { body: '#a9d4ff', coat: 'solid', mane: ['#2ec8c8', '#ffffff', '#6f7dff'], maneStyle: 'flowing', tailStyle: 'curly', eye: '#19b3b3', horn: 'spiral', hornColor: '#ffc6e0', wings: 'feather', wingColor: '#c4e3ff', acc: ['flower'], accColor: '#ff8fc8', aura: 'sparkle' }),
  // Rare (10)
  S('poppy', 'Poppy Petalpuff', 'rare', 'flower', { body: '#ffd0e6', coat: 'solid', mane: ['#ff5fa8', '#ffd33d'], maneStyle: 'curly', tailStyle: 'curly', eye: '#2fbf71', horn: 'spiral', hornColor: '#fff4b8', wings: 'none', acc: ['flower'], accColor: '#ffd33d', aura: 'none' }),
  S('skye', 'Skye Breezyhop', 'rare', 'cloud', { body: '#c4e3ff', coat: 'solid', mane: ['#ff8fc8', '#ffffff', '#a06bff'], maneStyle: 'flowing', tailStyle: 'flowing', eye: '#8a5cff', horn: 'none', wings: 'feather', wingColor: '#ffffff', acc: ['bow'], accColor: '#ff8fc8', aura: 'none' }),
  S('stella', 'Stella Brightwish', 'rare', 'star', { body: '#e6d4ff', coat: 'solid', mane: ['#ffd33d', '#ff8fc8', '#6f7dff'], maneStyle: 'curly', tailStyle: 'curly', eye: '#3e8bff', horn: 'spiral', hornColor: '#fff4b8', wings: 'feather', wingColor: '#fff2a8', acc: ['starclip'], accColor: '#ffd33d', aura: 'sparkle' }),
  S('honey', 'Honey Sunskip', 'rare', 'sun', { body: '#fff2a8', coat: 'solid', mane: ['#ff9a3c', '#ff5fa8'], maneStyle: 'puffy', tailStyle: 'puffy', eye: '#ff6b6b', horn: 'none', wings: 'feather', wingColor: '#ffdcbc', acc: [], accColor: '#ff9a3c', aura: 'none' }),
  S('flurrie', 'Flurrie Snowtwirl', 'rare', 'snow', { body: '#ffffff', coat: 'solid', mane: ['#9be7ff', '#a06bff'], maneStyle: 'bob', tailStyle: 'curly', eye: '#3e8bff', horn: 'spiral', hornColor: '#bfeaff', wings: 'none', acc: ['scarf'], accColor: '#7fd0ff', aura: 'none' }),
  S('cuddles', 'Cuddles Kindheart', 'rare', 'heart', { body: '#ffc2c2', coat: 'solid', mane: ['#ff5fa8', '#ffffff'], maneStyle: 'puffy', tailStyle: 'puffy', eye: '#c04dff', horn: 'none', wings: 'none', acc: ['bow'], accColor: '#ff5fa8', aura: 'hearts' }),
  S('chime', 'Chime Tunewhistle', 'rare', 'music', { body: '#d8f6b4', coat: 'solid', mane: ['#6f7dff', '#2ec8c8'], maneStyle: 'flowing', tailStyle: 'flowing', eye: '#6a4bd6', horn: 'spiral', hornColor: '#ffffff', wings: 'none', acc: ['glasses'], accColor: '#ff8fc8', aura: 'none' }),
  S('wingly', 'Wingly Breezewing', 'rare', 'butterfly', { body: '#fff6fb', coat: 'solid', mane: ['#44d68f', '#ffd33d', '#ff8fc8'], maneStyle: 'curly', tailStyle: 'flowing', eye: '#2fbf71', horn: 'none', wings: 'butterfly', wingColor: '#c6f3df', acc: [], accColor: '#44d68f', aura: 'none' }),
  S('gemma', 'Gemma Sparklestone', 'rare', 'crystal', { body: '#bff0ef', coat: 'solid', mane: ['#a06bff', '#ff8fc8'], maneStyle: 'ponytail', tailStyle: 'curly', eye: '#8a5cff', horn: 'crystal', hornColor: '#d9c8ff', wings: 'none', acc: [], accColor: '#a06bff', aura: 'none' }),
  S('selka', 'Selka Moonpetal', 'rare', 'moon', { body: '#c3c9ff', coat: 'solid', mane: ['#ffffff', '#8c6bd6'], maneStyle: 'flowing', tailStyle: 'curly', eye: '#ffb020', horn: 'spiral', hornColor: '#fff4b8', wings: 'feather', wingColor: '#e6e1f2', acc: [], accColor: '#ffd33d', aura: 'sparkle' }),
];
US.specials = { list: SPECIALS, get: id => SPECIALS.find(s => s.special === id), byRarity: r => SPECIALS.filter(s => s.rarity === r), starters: ['stella', 'skye', 'poppy'] };
})();

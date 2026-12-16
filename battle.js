/* Unicorn Smash -- battle.js
   SPARKLE BATTLE. Kid-safe: the ponies never hurt anything. They cheer up
   grumpy creatures with magic until each one smiles and skips away as a
   friend. If a pony runs out of sparkle it just takes a nap.

   Screens (all inside the one 'battle' view):
     map    -- four areas, a path of stops that unlock in order
     battle -- ponies bottom-left, grumpy friends top-right, big move buttons
   Saved under US.state.battle = { xp:{ponyId:n}, cleared:[stopId], friends:{foeId:n},
     team:[ponyId], bosses:[stopId], legend:bool }. */
(function () {
'use strict';
const US = window.US; if (!US) return;
const $ = US.$, esc = US.esc;
const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const irnd = (a, b) => Math.floor(rnd(a, b + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = t => 1 - Math.pow(1 - t, 3);

/* ================================================================ colours */
function hex(c) { c = c.replace('#', ''); if (c.length === 3) c = c.split('').map(x => x + x).join(''); return [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)]; }
function mix(a, b, t) { const A = hex(a), B2 = hex(b); return '#' + A.map((v, i) => Math.round(v + (B2[i] - v) * t).toString(16).padStart(2, '0')).join(''); }

/* ================================================================ data */
/* which magic is extra cheerful for which kind of grump */
const WEAK = {
  cloud: ['sun', 'music'],
  gloom: ['flower', 'rainbow', 'heart', 'crystal'],
  moth: ['star', 'moon', 'butterfly'],
  frost: ['sun', 'heart'],
  storm: ['rainbow', 'ocean', 'snow'],
  boss: [],
};
/* and which magic only tickles them a little (half cheer) */
const RESIST = {
  cloud: ['cloud', 'snow'],
  gloom: ['moon', 'music'],
  moth: ['butterfly', 'ocean'],
  frost: ['snow', 'crystal'],
  storm: ['butterfly', 'star'],
};
const FOES = {
  puff: { name: 'Grumpy Cloud', kind: 'cloud', g: { body: '#c3c8dc', out: '#7f86a8', acc: '#9fb3d9' }, h: { body: '#ffffff', out: '#ff8fbf', acc: '#ffd6ec' } },
  fuzz: { name: 'Gloom Goblin', kind: 'gloom', g: { body: '#a395b8', out: '#6d5d88', acc: '#8a7aa3' }, h: { body: '#ffb6dc', out: '#e0609f', acc: '#fff07a' } },
  moth: { name: 'Mopey Moth', kind: 'moth', g: { body: '#d9d2e2', out: '#857a99', acc: '#b4a9c6', wing: '#c3bad1' }, h: { body: '#fff4d6', out: '#c27a4a', acc: '#ff9fc8', wing: '#b8f0dc' } },
  frost: { name: 'Frowny Frost', kind: 'frost', g: { body: '#d6e8f4', out: '#7c9fbe', acc: '#a9c9e2' }, h: { body: '#ffe3d4', out: '#ff8f80', acc: '#ff9fc8' } },
  storm: { name: 'Sulky Storm', kind: 'storm', g: { body: '#959ab3', out: '#5f6580', acc: '#e8c64a' }, h: { body: '#efe6ff', out: '#9a7bff', acc: '#ffd34d' } },
  bigpuff: { name: 'Big Grumpy Cloud', kind: 'cloud', big: true, g: { body: '#b4b1d0', out: '#6f6b99', acc: '#9a98c4' }, h: { body: '#fff6c9', out: '#f0a03a', acc: '#ffe27a' } },
  bigfuzz: { name: 'Big Gloom Goblin', kind: 'gloom', big: true, g: { body: '#8f9bb2', out: '#5d6b84', acc: '#7a879e' }, h: { body: '#c4f7c8', out: '#2fb879', acc: '#ff9fc8' } },
  bigmoth: { name: 'Big Mopey Moth', kind: 'moth', big: true, g: { body: '#c2b9cc', out: '#7a6f8c', acc: '#a99fb8', wing: '#b3a8c2' }, h: { body: '#ffe0f0', out: '#cc6aa8', acc: '#7fd0ff', wing: '#ffd0a8' } },
  bigfrost: { name: 'Big Frowny Frost', kind: 'frost', big: true, g: { body: '#c4d6ea', out: '#6683a6', acc: '#97b4d6' }, h: { body: '#ece0ff', out: '#9a6bff', acc: '#ffd34d' } },
  bigstorm: { name: 'Big Sulky Storm', kind: 'storm', big: true, g: { body: '#80829f', out: '#4f5170', acc: '#e8c64a' }, h: { body: '#d6f5ff', out: '#3d9be0', acc: '#ff9fc8' } },
  mini: { name: 'Mini Grump Cloud', kind: 'cloud', mini: true, g: { body: '#cdc9e2', out: '#7f7aa6', acc: '#a9a4cc' }, h: { body: '#fff0fa', out: '#ff9fd0', acc: '#ffe27a' } },
  king: { name: 'Grumbletron Cloud King', kind: 'boss', boss: true, g: { body: '#aea8cc', out: '#665f8c', acc: '#c9b66b' }, h: { body: '#fff0fa', out: '#ff7fbf', acc: '#ffd34d' } },
};
const FOE_ORDER = ['puff', 'fuzz', 'moth', 'frost', 'storm', 'bigpuff', 'bigfuzz', 'bigmoth', 'bigfrost', 'bigstorm', 'mini', 'king'];
const AREAS = [
  { id: 'meadow', name: 'Meadow', sky: ['#dff7d2', '#c2efb4'], ink: '#3f8a4a', stops: [['puff', 'fuzz'], ['fuzz', 'moth'], ['puff', 'moth', 'fuzz'], ['king', 'puff']] },
  { id: 'cave', name: 'Cave', sky: ['#ece2ff', '#d4c2f4'], ink: '#7a55c8', stops: [['fuzz', 'moth'], ['frost', 'puff'], ['frost', 'fuzz', 'moth'], ['king', 'frost']] },
  { id: 'clouds', name: 'Clouds', sky: ['#e2f3ff', '#c4e4ff'], ink: '#3d86d6', stops: [['puff', 'storm'], ['storm', 'moth'], ['bigpuff', 'puff'], ['storm', 'frost', 'puff'], ['king', 'storm']] },
  { id: 'castle', name: 'Castle', sky: ['#ffe6f3', '#ffcfe5'], ink: '#d0508f', stops: [['bigfrost', 'bigfuzz'], ['bigmoth', 'bigstorm'], ['bigfuzz', 'frost', 'bigmoth'], ['bigstorm', 'bigpuff', 'bigfrost'], ['king', 'bigfrost']] },
];
const STOPS = [];
AREAS.forEach((a, ai) => a.stops.forEach((foes, i) => STOPS.push({ id: a.id + '-' + i, area: a, tier: ai, i, foes, boss: foes.includes('king'), idx: STOPS.length })));
const FINAL = STOPS[STOPS.length - 1].id;
/* difficulty by area. Meadow is a soft landing. */
/* win = target width (share of the track), pass = seconds for the star to cross,
   drift = how far the target slides about, shrink = how much it closes up while she waits */
const TIER = [
  { hp: 34, boss: 80, dmg: [2, 3], hit: .6, win: .30, pass: 1.45 },
  { hp: 50, boss: 125, dmg: [2, 4], hit: .72, win: .24, pass: 1.2 },
  { hp: 68, boss: 165, dmg: [3, 5], hit: .8, win: .20, pass: 1.0, drift: .18 },
  { hp: 86, boss: 205, dmg: [4, 7], hit: .86, win: .17, pass: .85, drift: .22, shrink: .35 },
];
const LV = [0, 15, 40, 75, 120, 180, 250, 330, 420, 520];
const levelOf = xp => { let l = 1; for (let i = 1; i < LV.length; i++) if (xp >= LV[i]) l = i + 1; return l; };

/* particle look for each power */
const THEME = {
  moon: { shapes: ['crescent', 'sparkle', 'crescent'], cols: ['#b7a8ff', '#fff0a6', '#ffffff', '#d9ceff'] },
  rainbow: { shapes: ['circle', 'sparkle', 'star'], cols: ['#ff7b9c', '#ffb347', '#ffe066', '#7be08f', '#6fc2ff', '#b48cff'] },
  flower: { shapes: ['flower', 'flower', 'petal'], cols: ['#ff9ad0', '#ffffff', '#ffd1ea', '#c9a6ff'] },
  snow: { shapes: ['snowflake', 'snowflake', 'circle'], cols: ['#ffffff', '#bfe8ff', '#9fdcff'] },
  star: { shapes: ['star', 'star', 'sparkle'], cols: ['#ffd84d', '#fff4b0', '#ffffff', '#ffb52e'] },
  heart: { shapes: ['heart', 'heart', 'sparkle'], cols: ['#ff6f9f', '#ffb3cc', '#ffffff', '#ff8fc8'] },
  ocean: { shapes: ['drop', 'bubble', 'circle'], cols: ['#5cc8f0', '#c8f4ff', '#ffffff', '#3fa8e8'] },
  sun: { shapes: ['circle', 'sparkle', 'ray'], cols: ['#ffc24d', '#ff8a5c', '#fff1a6', '#ffffff'] },
  cloud: { shapes: ['puff', 'puff', 'sparkle'], cols: ['#ffffff', '#dbe9ff', '#a9c8ff'] },
  crystal: { shapes: ['shard', 'shard', 'sparkle'], cols: ['#c9a6ff', '#ffffff', '#a8e6ff', '#ffc6f0'] },
  music: { shapes: ['note', 'note', 'sparkle'], cols: ['#ff7ad9', '#8ad8ff', '#ffd34d', '#b48cff'] },
  butterfly: { shapes: ['butterfly', 'sparkle', 'butterfly'], cols: ['#7fe0c0', '#ffc6e8', '#fff07a', '#b9a0ff'] },
};
const themeOf = id => THEME[id] || THEME.star;

/* ================================================================ state */
function BS() {
  const S = US.state;
  const b = S.battle && typeof S.battle === 'object' ? S.battle : (S.battle = {});
  b.xp = b.xp || {}; b.cleared = b.cleared || []; b.friends = b.friends || {}; b.team = b.team || []; b.bosses = b.bosses || []; b.legend = !!b.legend;
  return b;
}
const unlocked = st => st.idx === 0 || BS().cleared.includes(STOPS[st.idx - 1].id);
const nextStop = () => STOPS.find(s => !BS().cleared.includes(s.id)) || null;
function team() {
  const all = US.stable.list(); if (!all.length) return [];
  const b = BS(); const act = US.stable.active();
  let ids = b.team.filter(id => US.stable.get(id));
  if (!ids.length) ids = [act.id].concat(all.filter(p => p.id !== act.id).slice(0, 2).map(p => p.id));
  return ids.slice(0, 3).map(id => US.stable.get(id));
}
const ponyLevel = p => levelOf(BS().xp[p.id] || 0);

/* ================================================================ art: foe SVG */
let SVGID = 0;
function face(cx, cy, s, mood, ink, lid, uid) {
  const ex = 21 * s, er = 12 * s;
  let o = '';
  if (mood === 3) {
    for (const sx of [-1, 1]) o += `<path d="M${cx + sx * ex - 10 * s} ${cy + 3 * s}Q${cx + sx * ex} ${cy - 11 * s} ${cx + sx * ex + 10 * s} ${cy + 3 * s}" stroke="${ink}" stroke-width="${5 * s}" fill="none" stroke-linecap="round"/>`;
    o += `<path d="M${cx + 30 * s} ${cy - 22 * s}l${2 * s} ${-5 * s} ${2 * s} ${5 * s} ${5 * s} ${2 * s} ${-5 * s} ${2 * s} ${-2 * s} ${5 * s} ${-2 * s} ${-5 * s} ${-5 * s} ${-2 * s}z" fill="#fff" opacity=".95"/>`;
  } else if (mood === 'sleep') {
    for (const sx of [-1, 1]) o += `<path d="M${cx + sx * ex - 9 * s} ${cy}Q${cx + sx * ex} ${cy + 7 * s} ${cx + sx * ex + 9 * s} ${cy}" stroke="${ink}" stroke-width="${4.5 * s}" fill="none" stroke-linecap="round"/>`;
  } else {
    for (const sx of [-1, 1]) {
      const x = cx + sx * ex, id = `${uid}e${sx < 0 ? 'l' : 'r'}`;
      o += `<clipPath id="${id}"><circle cx="${x}" cy="${cy}" r="${er}"/></clipPath>`;
      o += `<circle cx="${x}" cy="${cy}" r="${er}" fill="#fff" stroke="${ink}" stroke-width="${3 * s}"/>`;
      o += `<circle cx="${x - 2.5 * s}" cy="${cy + 2 * s}" r="${er * .58}" fill="${ink}"/><circle cx="${x - 5.5 * s}" cy="${cy - 2.5 * s}" r="${er * .24}" fill="#fff"/><circle cx="${x + 1 * s}" cy="${cy + 5 * s}" r="${er * .1}" fill="#fff"/>`;
      if (mood === 0 || mood === 1) {
        const outer = mood === 0 ? cy - er * .6 : cy - er * .3, inner = mood === 0 ? cy - er * .02 : cy - er * .3;
        const xo = x - sx * (er + 3), xi = x + sx * (er + 3);
        o += `<path d="M${xo} ${cy - er - 4}L${xi} ${cy - er - 4}L${xi} ${inner}L${xo} ${outer}Z" fill="${lid}" clip-path="url(#${id})"/>`;
        o += `<path d="M${xo - sx * 2 * s} ${outer - 2 * s}L${xi + sx * 1 * s} ${inner - 2 * s}" stroke="${ink}" stroke-width="${4.5 * s}" stroke-linecap="round"/>`;
      } else {
        o += `<path d="M${x - 9 * s} ${cy - er - 6 * s}Q${x} ${cy - er - 12 * s} ${x + 9 * s} ${cy - er - 6 * s}" stroke="${ink}" stroke-width="${3.5 * s}" fill="none" stroke-linecap="round"/>`;
      }
    }
  }
  if (mood === 2 || mood === 3) for (const sx of [-1, 1]) o += `<ellipse cx="${cx + sx * (ex + 8 * s)}" cy="${cy + er + 4 * s}" rx="${7 * s}" ry="${4.5 * s}" fill="#ff8fb8" opacity=".6"/>`;
  const my = cy + er + 12 * s;
  if (mood === 0) o += `<path d="M${cx - 11 * s} ${my + 5 * s}Q${cx} ${my - 6 * s} ${cx + 11 * s} ${my + 5 * s}" stroke="${ink}" stroke-width="${4.5 * s}" fill="none" stroke-linecap="round"/>`;
  else if (mood === 1) o += `<path d="M${cx - 9 * s} ${my + 1 * s}q${4.5 * s} ${-4 * s} ${9 * s} 0t${9 * s} 0" stroke="${ink}" stroke-width="${4 * s}" fill="none" stroke-linecap="round"/>`;
  else if (mood === 2) o += `<path d="M${cx - 10 * s} ${my - 2 * s}Q${cx} ${my + 8 * s} ${cx + 10 * s} ${my - 2 * s}" stroke="${ink}" stroke-width="${4.5 * s}" fill="none" stroke-linecap="round"/>`;
  else if (mood === 3) o += `<path d="M${cx - 14 * s} ${my - 4 * s}Q${cx} ${my + 20 * s} ${cx + 14 * s} ${my - 4 * s}Z" fill="#7a2f5a" stroke="${ink}" stroke-width="${3 * s}" stroke-linejoin="round"/><ellipse cx="${cx}" cy="${my + 6 * s}" rx="${6 * s}" ry="${3.5 * s}" fill="#ff8fb8"/>`;
  else o += `<ellipse cx="${cx}" cy="${my + 1 * s}" rx="${4 * s}" ry="${5 * s}" fill="${ink}"/>`;
  return o;
}
function puffs(list, fill, out, w) {
  return list.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${out}" stroke="${out}" stroke-width="${w}"/>`).join('') +
    list.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`).join('');
}
function fuzzPath(cx, cy, r, n, amp) {
  let d = '';
  for (let i = 0; i <= n; i++) {
    const a = i / n * TAU - Math.PI / 2, a2 = (i + .5) / n * TAU - Math.PI / 2;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    const qx = cx + Math.cos(a2) * (r + amp), qy = cy + Math.sin(a2) * (r + amp);
    d += i === 0 ? `M${x.toFixed(1)} ${y.toFixed(1)}` : `Q${qx2.toFixed(1)} ${qy2.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
    var qx2 = qx, qy2 = qy; // eslint-disable-line no-var
  }
  return d + 'Z';
}
/* h: 0..1 how cheered up; mood: 0 grumpy 1 pouty 2 smiley 3 happy, or 'sleep' */
function foeSVG(id, h, mood, extra, little) {
  const F = FOES[id]; const t = mood === 3 ? 1 : h * .55;
  const C = { body: mix(F.g.body, F.h.body, t), out: mix(F.g.out, F.h.out, t), acc: mix(F.g.acc, F.h.acc, t), wing: F.g.wing ? mix(F.g.wing, F.h.wing, t) : null };
  const ink = mood === 3 ? '#6a3a6a' : mix('#4a4060', '#6a3a6a', t);
  const uid = 'bf' + (++SVGID).toString(36);
  const happy = mood === 3;
  let g = '';
  const sp = (x, y, r, c) => `<path d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z" fill="${c || '#fff'}"/>`;
  if (F.kind === 'cloud' || F.kind === 'storm') {
    if (happy) g += `<g fill="none" stroke-width="9" stroke-linecap="round" opacity=".9">${['#ff8fb0', '#ffc36b', '#fff07a', '#8fe0a0', '#8fd0ff', '#c4a6ff'].map((c, i) => `<path d="M${22 + i * 9} 150A${78 - i * 9} ${78 - i * 9} 0 0 1 ${178 - i * 9} 150" stroke="${c}"/>`).join('')}</g>`;
    else g += `<g fill="${F.kind === 'storm' ? '#7fa8e0' : '#a9c4ea'}" opacity=".85"><path d="M64 166q5 9 0 13q-5-4 0-13z"/><path d="M100 172q5 9 0 13q-5-4 0-13z"/><path d="M136 166q5 9 0 13q-5-4 0-13z"/></g>`;
    g += puffs([[56, 116, 32], [96, 90, 42], [138, 102, 36], [156, 128, 26], [44, 136, 24], [100, 132, 40], [130, 138, 26]], C.body, C.out, 9);
    if (F.kind === 'storm') g += `<path d="M104 14l-18 30h14l-8 22 28-32h-15l11-20z" fill="${C.acc}" stroke="${mix(C.acc, '#000', .3)}" stroke-width="4.5" stroke-linejoin="round"/>`;
    g += `<ellipse cx="80" cy="76" rx="16" ry="9" fill="#fff" opacity=".6" transform="rotate(-20 80 76)"/><ellipse cx="44" cy="104" rx="9" ry="5" fill="#fff" opacity=".5" transform="rotate(-30 44 104)"/>`;
    g += face(100, 112, 1.1, mood, ink, C.body, uid);
    if (happy) g += sp(30, 70, 10) + sp(170, 60, 12, '#fff8b0') + sp(160, 170, 8);
  } else if (F.kind === 'gloom') {
    g += `<path d="M58 78L46 40Q60 50 78 66Z" fill="${C.acc}" stroke="${C.out}" stroke-width="6" stroke-linejoin="round"/><path d="M142 78L154 40Q140 50 122 66Z" fill="${C.acc}" stroke="${C.out}" stroke-width="6" stroke-linejoin="round"/>`;
    g += `<ellipse cx="76" cy="176" rx="18" ry="10" fill="${C.acc}" stroke="${C.out}" stroke-width="6"/><ellipse cx="124" cy="176" rx="18" ry="10" fill="${C.acc}" stroke="${C.out}" stroke-width="6"/>`;
    g += `<path d="${fuzzPath(100, 118, 56, 26, 9)}" fill="${C.body}" stroke="${C.out}" stroke-width="7" stroke-linejoin="round"/>`;
    g += `<path d="M90 64q-6-16 6-20M102 62q2-18 14-16M110 64q10-8 18 0" stroke="${C.out}" stroke-width="6" fill="none" stroke-linecap="round"/>`;
    g += `<ellipse cx="74" cy="86" rx="14" ry="8" fill="#fff" opacity=".35" transform="rotate(-30 74 86)"/>`;
    g += `<ellipse cx="46" cy="128" rx="9" ry="13" fill="${C.body}" stroke="${C.out}" stroke-width="6" transform="rotate(${happy ? -40 : 20} 46 128)"/><ellipse cx="154" cy="128" rx="9" ry="13" fill="${C.body}" stroke="${C.out}" stroke-width="6" transform="rotate(${happy ? 40 : -20} 154 128)"/>`;
    g += face(100, 112, 1.15, mood, ink, C.body, uid);
    if (happy) g += `<g transform="translate(116 52)"><circle r="9" fill="#fff07a"/>${[0, 72, 144, 216, 288].map(a => `<ellipse rx="7" ry="5" cx="11" fill="#ff8fc8" transform="rotate(${a})"/>`).join('')}<circle r="5" fill="#ffd34d"/></g>` + sp(36, 70, 9) + sp(168, 84, 10, '#fff8b0');
  } else if (F.kind === 'moth') {
    const wo = C.out;
    const droop = happy ? 0 : mood === 2 ? 8 : mood === 1 ? 16 : 22;
    const edge = mix(C.wing, '#ffffff', .45);
    const wing = `<path d="M94 100C${82 - droop * .3} ${52 + droop} 26 ${30 + droop * 1.4} 14 ${62 + droop * 1.2}C6 88 34 112 92 114Z" fill="${C.wing}" stroke="${wo}" stroke-width="6" stroke-linejoin="round"/>
      <path d="M86 104C70 ${70 + droop} 36 ${54 + droop * 1.2} 28 ${72 + droop}" stroke="${edge}" stroke-width="5" fill="none" stroke-linecap="round" opacity=".8"/>
      <circle cx="${46 + droop * .2}" cy="${78 + droop * .8}" r="11" fill="${C.acc}" stroke="${edge}" stroke-width="3"/><circle cx="${46 + droop * .2}" cy="${78 + droop * .8}" r="4" fill="#fff" opacity=".8"/>
      <path d="M92 116C62 118 38 140 52 162C64 178 86 152 96 128Z" fill="${mix(C.wing, C.acc, .25)}" stroke="${wo}" stroke-width="6" stroke-linejoin="round"/>
      <circle cx="64" cy="146" r="6" fill="${edge}"/>`;
    g += wing + `<g transform="translate(200 0) scale(-1 1)">${wing}</g>`;
    const ax = 64 - droop * .6, ay = 26 + droop * 1.8;
    g += `<path d="M92 76Q80 40 ${ax} ${ay}M108 76Q120 40 ${200 - ax} ${ay}" stroke="${wo}" stroke-width="4.5" fill="none" stroke-linecap="round"/>`;
    for (const sx of [-1, 1]) { const x = sx < 0 ? ax : 200 - ax; g += `<path d="M${x} ${ay}l${-8 * sx} -6M${x} ${ay}l${-9 * sx} 3M${x + 6 * sx} ${ay + 9}l${-8 * sx} -2" stroke="${wo}" stroke-width="3" stroke-linecap="round"/><circle cx="${x}" cy="${ay}" r="5.5" fill="${happy ? '#fff07a' : C.acc}" stroke="${wo}" stroke-width="3"/>`; }
    g += `<ellipse cx="100" cy="150" rx="22" ry="30" fill="${mix(C.body, wo, .12)}" stroke="${wo}" stroke-width="6"/><path d="M82 146q18 8 36 0M84 162q16 7 32 0" stroke="${mix(C.body, wo, .4)}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    g += `<path d="${fuzzPath(100, 106, 36, 20, 6)}" fill="${C.body}" stroke="${wo}" stroke-width="6" stroke-linejoin="round"/>`;
    g += `<ellipse cx="86" cy="86" rx="9" ry="5" fill="#fff" opacity=".6" transform="rotate(-30 86 86)"/>`;
    g += face(100, 100, .86, mood, ink, C.body, uid);
    if (happy) g += sp(24, 150, 9, '#fff8b0') + sp(176, 152, 9) + sp(100, 22, 10, '#fff8b0');
  } else if (F.kind === 'frost') {
    g += `<g fill="${C.acc}" stroke="${C.out}" stroke-width="5" stroke-linejoin="round" opacity=".95"><path d="M50 112L14 92l10 26-12 20z"/><path d="M150 112l36-20-10 26 12 20z"/></g>`;
    g += `<g fill="${happy ? '#ffc6e0' : '#eef8ff'}" stroke="${C.out}" stroke-width="5" stroke-linejoin="round"><path d="M64 78L58 44l18 22z"/><path d="M82 70L84 30l14 34z"/><path d="M100 68l0-44 12 42z" transform="translate(4 0)"/><path d="M118 70l18-38-2 38z"/><path d="M134 78l16-30-4 34z"/></g>`;
    g += `<circle cx="100" cy="120" r="54" fill="${C.body}" stroke="${C.out}" stroke-width="7"/>`;
    g += `<ellipse cx="76" cy="90" rx="15" ry="8" fill="#fff" opacity=".7" transform="rotate(-30 76 90)"/>`;
    g += `<g stroke="${happy ? '#ff9fc8' : '#ffffff'}" stroke-width="3" stroke-linecap="round" opacity=".9" transform="translate(146 154)"><path d="M0-9V9M-8-4.5L8 4.5M-8 4.5L8-4.5"/></g>`;
    g += face(100, 114, 1.1, mood, ink, C.body, uid);
    if (happy) g += `<g transform="translate(100 34)"><circle r="8" fill="#fff07a"/>${[0, 72, 144, 216, 288].map(a => `<ellipse rx="7" ry="5" cx="10" fill="#ff8fc8" transform="rotate(${a})"/>`).join('')}<circle r="4" fill="#ffb52e"/></g>` + sp(28, 60, 9) + sp(176, 150, 10, '#fff8b0');
  } else { // boss: the Grumbletron Cloud King
    if (happy) g += `<g fill="none" stroke-width="10" stroke-linecap="round" opacity=".9">${['#ff8fb0', '#ffc36b', '#fff07a', '#8fe0a0', '#8fd0ff', '#c4a6ff'].map((c, i) => `<path d="M${10 + i * 10} 160A${90 - i * 10} ${90 - i * 10} 0 0 1 ${190 - i * 10} 160" stroke="${c}"/>`).join('')}</g>`;
    g += puffs([[44, 110, 30], [76, 84, 38], [124, 84, 38], [156, 110, 30], [100, 76, 34], [100, 118, 50], [52, 140, 26], [148, 140, 26]], C.body, C.out, 9);
    g += `<g stroke="${mix(C.acc, '#000', .35)}" stroke-width="5" stroke-linejoin="round"><path d="M64 58L60 18l22 22 18-30 18 30 22-22-4 40z" fill="${C.acc}"/></g>`;
    g += `<circle cx="100" cy="30" r="6" fill="${happy ? '#ff6fae' : '#9a8bc4'}"/><circle cx="72" cy="44" r="4.5" fill="${happy ? '#5fb4ff' : '#9a8bc4'}"/><circle cx="128" cy="44" r="4.5" fill="${happy ? '#5fd6a0' : '#9a8bc4'}"/>`;
    g += puffs([[78, 160, 18], [100, 168, 20], [122, 160, 18]], mix(C.body, '#ffffff', .5), C.out, 7);
    g += `<ellipse cx="66" cy="78" rx="14" ry="8" fill="#fff" opacity=".55" transform="rotate(-25 66 78)"/>`;
    g += face(100, 108, 1.15, mood, ink, C.body, uid);
    g += `<path d="M100 142q-12-8-26 2q10 6 26-2zM100 142q12-8 26 2q-10 6-26-2z" fill="${mix(C.body, '#ffffff', .4)}" stroke="${C.out}" stroke-width="4" stroke-linejoin="round"/>`;
    if (happy) g += sp(20, 60, 12, '#fff8b0') + sp(184, 56, 12) + sp(186, 176, 9, '#fff8b0') + sp(14, 178, 9);
  }
  return `<svg viewBox="${little ? '-16 -32 232 232' : '0 0 200 200'}" class="foe-svg${extra ? ' ' + extra : ''}" aria-hidden="true">${g}</svg>`;
}
US.foeSVG = foeSVG;

/* ================================================================ small icons */
const IC = {
  sparkle: c => `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 2Q26 22 46 24Q26 26 24 46Q22 26 2 24Q22 22 24 2Z" fill="${c}" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/><circle cx="24" cy="24" r="5" fill="#fff"/><path d="M39 6q0 4 4 4-4 0-4 4 0-4-4-4 4 0 4-4z" fill="#fff"/></svg>`,
  hug: () => `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 42C8 31 4 22 9 15c4-6 11-5 15 1 4-6 11-7 15-1 5 7 1 16-15 27z" fill="#ff6f9f" stroke="#fff" stroke-width="3"/><path d="M14 20q2-4 6-3" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/><path d="M40 6q0 4 4 4-4 0-4 4 0-4-4-4 4 0 4-4z" fill="#ffd34d"/></svg>`,
  book: () => `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M6 10q9-4 18 2v30q-9-6-18-2z" fill="#ffb3d1" stroke="#c94a7a" stroke-width="3" stroke-linejoin="round"/><path d="M42 10q-9-4-18 2v30q9-6 18-2z" fill="#c9b6ff" stroke="#7a55c8" stroke-width="3" stroke-linejoin="round"/><path d="M15 22c-2.6-2-5 .8-2.7 3l2.7 2.6 2.7-2.6c2.3-2.2-.1-5-2.7-3z" fill="#fff"/><path d="M33 20l1.2 2.6 2.8.3-2.1 1.9.6 2.8-2.5-1.5-2.5 1.5.6-2.8-2.1-1.9 2.8-.3z" fill="#fff"/></svg>`,
  team: () => `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="16" cy="18" r="8" fill="#ff9ad0"/><circle cx="32" cy="18" r="8" fill="#9fd8ff"/><path d="M4 40q12-16 24 0zM20 40q12-16 24 0z" fill="#c9a6ff" stroke="#fff" stroke-width="2"/></svg>`,
  star: (c, n) => `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 2l5.4 11.4 12.4 1.6-9.1 8.6 2.3 12.4L20 30l-11 6 2.3-12.4-9.1-8.6 12.4-1.6z" fill="${c || '#ffd34d'}" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/>${n != null ? `<text x="20" y="27" text-anchor="middle" font-size="15" font-weight="900" fill="#7a4a00" font-family="system-ui,sans-serif">${n}</text>` : ''}</svg>`,
  hand: () => `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M18 26V9a3.5 3.5 0 0 1 7 0v12l9 2c3 .7 5 3.4 4.6 6.4L37 40c-.3 2.4-2.4 4-4.8 4H22c-1.6 0-3-.8-3.9-2L10 31c-1.4-1.9.4-4.6 2.7-3.9z" fill="#fff" stroke="#a46bff" stroke-width="3" stroke-linejoin="round"/></svg>`,
  zzz: () => `<svg viewBox="0 0 40 40" aria-hidden="true"><text x="6" y="30" font-size="20" font-weight="900" fill="#9d8cff" font-family="system-ui,sans-serif">z</text><text x="18" y="20" font-size="14" font-weight="900" fill="#b7a8ff" font-family="system-ui,sans-serif">z</text></svg>`,
  shield: c => `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 4l16 6v12c0 10-7 18-16 22C15 40 8 32 8 22V10z" fill="${c}" stroke="#fff" stroke-width="3"/></svg>`,
};
const BIGSTAR = `<svg viewBox="0 0 60 60" aria-hidden="true"><path d="M30 3l8 17 18.6 2.4-13.6 12.8 3.4 18.4L30 44.6 13.6 53.6 17 35.2 3.4 22.4 22 20z" fill="#ffd34d" stroke="#fff" stroke-width="4" stroke-linejoin="round"/><circle cx="23" cy="22" r="4" fill="#fff" opacity=".85"/></svg>`;

/* ================================================================ decor */
function decor(area) {
  if (area === 'meadow') return `<svg viewBox="0 0 400 160" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path d="M0 110Q80 60 170 100T400 90V160H0z" fill="#a8e39a"/><path d="M0 130Q120 96 240 124T400 118V160H0z" fill="#8fd685"/>${[[40, 120, '#ff9ad0'], [90, 132, '#fff07a'], [150, 140, '#ffffff'], [230, 134, '#ff9ad0'], [300, 128, '#c9a6ff'], [360, 140, '#fff07a'], [200, 150, '#ffffff']].map(([x, y, c]) => `<g transform="translate(${x} ${y})"><path d="M0 0v14" stroke="#5fb36a" stroke-width="2"/>${[0, 72, 144, 216, 288].map(a => `<circle r="3.4" cx="4" fill="${c}" transform="rotate(${a})"/>`).join('')}<circle r="2.4" fill="#ffc24d"/></g>`).join('')}</svg>`;
  if (area === 'cave') return `<svg viewBox="0 0 400 160" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path d="M0 120Q100 100 200 116T400 110V160H0z" fill="#bca6e6"/>${[[30, 120, 22], [80, 128, 14], [300, 118, 26], [350, 126, 16], [190, 132, 12]].map(([x, y, h]) => `<path d="M${x} ${y}l${h * .35} ${-h}l${h * .35} ${h}z" fill="#e6d4ff" stroke="#a07ee0" stroke-width="2"/><path d="M${x + h * .5} ${y}l${h * .25} ${-h * .7}l${h * .25} ${h * .7}z" fill="#ffc6f0" stroke="#d68ad6" stroke-width="2"/>`).join('')}</svg>`;
  if (area === 'clouds') return `<svg viewBox="0 0 400 160" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${[[40, 140, 40], [110, 150, 50], [200, 144, 44], [290, 152, 52], [370, 140, 42], [60, 40, 18], [320, 30, 22]].map(([x, y, r]) => `<g fill="#fff" opacity="${y < 80 ? .7 : .95}"><circle cx="${x}" cy="${y}" r="${r}"/><circle cx="${x - r * .9}" cy="${y + r * .2}" r="${r * .65}"/><circle cx="${x + r * .9}" cy="${y + r * .25}" r="${r * .6}"/></g>`).join('')}</svg>`;
  return `<svg viewBox="0 0 400 160" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><g fill="#ffb8da" stroke="#e58bbb" stroke-width="2"><rect x="20" y="70" width="40" height="90"/><path d="M14 72L40 36 66 72z" fill="#c9a6ff"/><rect x="340" y="60" width="44" height="100"/><path d="M334 62l28-40 28 40z" fill="#c9a6ff"/><rect x="60" y="100" width="280" height="60"/></g><g fill="#fff" opacity=".8"><rect x="34" y="96" width="12" height="18" rx="6"/><rect x="356" y="90" width="12" height="18" rx="6"/></g><path d="M0 150H400V160H0z" fill="#f59cc8"/><g fill="#ffd34d"><path d="M40 36v-14l12 5-12 4z"/><path d="M362 22v-14l12 5-12 4z"/></g></svg>`;
}

/* ================================================================ CSS */
const CSS = `
body.bt-on #sayBubble { top: calc(var(--bar) + 4px); bottom: auto; width: max-content; max-width: min(92vw, 560px); transform: translate(-50%, -220%); pointer-events: none; }
body.bt-on #sayBubble.on { transform: translate(-50%, 0); }
#v-battle { padding: 0; overflow: hidden; }
.bt-root { position: absolute; inset: 0; overflow: hidden; overflow: clip; }
.bt-map { position: absolute; inset: 0; overflow-y: auto; overflow-x: hidden; -webkit-overflow-scrolling: touch; padding: calc(var(--bar) + 8px) max(14px, env(safe-area-inset-right)) max(30px, env(safe-area-inset-bottom)) max(14px, env(safe-area-inset-left)); }
.bt-mapin { max-width: 720px; margin: 0 auto; }
.bt-maptop { display: flex; gap: 12px; justify-content: center; align-items: center; flex-wrap: wrap; margin: 0 0 14px; }
.bt-chip { min-height: 76px; border-radius: 38px; background: #fff; box-shadow: var(--shadow); display: inline-flex; align-items: center; gap: 8px; padding: 6px 20px 6px 8px; font-size: 24px; transition: transform .25s var(--bounce); }
.bt-chip:active { transform: scale(.9); }
.bt-chip > svg { width: 52px; height: 52px; }
.bt-chip .heads { display: flex; }
.bt-chip .heads > div { width: 62px; height: 62px; margin-right: -14px; border-radius: 50%; background: #fff3fa; border: 3px solid #fff; box-shadow: 0 2px 6px #7a4fa833; overflow: hidden; position: relative; }
.bt-chip .heads > div:last-child { margin-right: 6px; }
.bt-chip .heads svg { width: 100%; height: 100%; }
.bt-area { position: relative; border-radius: 40px; margin: 0 0 18px; overflow: hidden; box-shadow: var(--shadow); }
.bt-area h3 { position: relative; z-index: 2; margin: 0; padding: 16px 22px 0; font-size: clamp(28px, 5vw, 40px); text-shadow: 0 3px 0 #fff; display: flex; align-items: center; gap: 10px; }
.bt-area h3 .lk { width: 36px; height: 36px; opacity: .7; }
.bt-area .deco { position: absolute; left: 0; right: 0; bottom: 0; height: 46%; pointer-events: none; }
.bt-area .deco svg { width: 100%; height: 100%; }
.bt-area .path { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 1; }
.bt-stop { position: absolute; z-index: 2; width: 104px; height: 104px; margin: -52px 0 0 -52px; border-radius: 50%; background: #fff; box-shadow: 0 6px 0 #00000018, 0 10px 22px #7a4fa833; display: grid; place-items: center; transition: transform .25s var(--bounce); }
.bt-stop:active { transform: scale(.88); }
.bt-stop .fo { width: 84px; height: 84px; }
.bt-stop.boss { width: 132px; height: 132px; margin: -66px 0 0 -66px; }
.bt-stop.boss .fo { width: 112px; height: 112px; }
.bt-stop.locked { background: #efe8f7; }
.bt-stop.locked .fo { filter: grayscale(1) brightness(1.3) opacity(.45); }
.bt-stop .lock { position: absolute; width: 44px; height: 44px; right: -4px; bottom: -4px; }
.bt-stop .done { position: absolute; width: 48px; height: 48px; right: -8px; top: -8px; filter: drop-shadow(0 2px 2px #0002); }
.bt-stop.next::before { content: ""; position: absolute; inset: -12px; border-radius: 50%; border: 6px solid #ffd34d; animation: btPulse 1.3s ease-in-out infinite; }
.bt-stop.next .fo { animation: btBob 1.6s ease-in-out infinite; }
.bt-stop .num { position: absolute; left: -6px; top: -6px; min-width: 36px; height: 36px; border-radius: 18px; background: var(--pink); color: #fff; font-size: 20px; display: grid; place-items: center; border: 3px solid #fff; }
@keyframes btPulse { 0%,100% { transform: scale(1); opacity: .9; } 50% { transform: scale(1.12); opacity: .4; } }
@keyframes btBob { 0%,100% { transform: translateY(0) rotate(-3deg); } 50% { transform: translateY(-6px) rotate(3deg); } }
.bt-shake { animation: btShakeX .4s; }
@keyframes btShakeX { 20% { transform: translateX(-8px); } 40% { transform: translateX(8px); } 60% { transform: translateX(-5px); } 80% { transform: translateX(4px); } }

.bt-battle { position: absolute; inset: 0; display: flex; flex-direction: column; padding-top: var(--bar); overflow: hidden; overflow: clip; }
.bt-bg { position: absolute; inset: 0; z-index: 0; }
.bt-bg .deco { position: absolute; left: 0; right: 0; bottom: 0; height: 42%; }
.bt-bg .deco svg { width: 100%; height: 100%; }
.bt-arena { position: relative; flex: 1; min-height: 0; z-index: 1; overflow: visible; }
.bt-foes { position: absolute; right: 2%; top: 1%; height: 52%; left: 2%; display: flex; justify-content: flex-end; align-items: flex-end; gap: 2%; }
.bt-ponies { position: absolute; left: 2%; bottom: 2%; height: 46%; right: 2%; display: flex; justify-content: flex-start; align-items: flex-end; }
@media (min-aspect-ratio: 5/4) { .bt-foes { left: 36%; height: 60%; } .bt-ponies { right: 36%; } }
.bt-foe { position: relative; width: var(--fs); display: flex; flex-direction: column; align-items: center; transition: opacity .4s; }
.bt-foe.gone { opacity: 0; pointer-events: none; }
.bt-foe .fb { width: var(--fs); height: var(--fs); animation: btFloat var(--bd, 2.6s) ease-in-out infinite; animation-delay: var(--dl, 0s); }
.bt-foe.walker .fb { animation-name: btHopIdle; }
.bt-foe .sq { width: 100%; height: 100%; transform-origin: 50% 90%; }
.bt-foe .fb, .bt-foe .shadow, .bt-pony .pb { will-change: transform; }
.bt-foe .foe-svg { width: 100%; height: 100%; overflow: visible; }
.bt-foe .shadow { width: 60%; height: calc(var(--fs) * .08); border-radius: 50%; background: #5a3a8626; margin-top: calc(var(--fs) * -.06); animation: btShadow var(--bd, 2.6s) ease-in-out infinite; animation-delay: var(--dl, 0s); }
.bt-foe.walker .shadow { animation-name: btShadowHop; }
.bt-foe.frozen .sq { filter: saturate(.5) brightness(1.08) hue-rotate(-10deg); }
.bt-foe.frozen .ice { opacity: 1; }
.bt-foe .ice { position: absolute; inset: 8% 6% 14%; border-radius: 30%; background: linear-gradient(135deg, #ffffffa0, #bfe8ff70 45%, #ffffff40 55%, #9fdcff60); border: 4px solid #ffffffd0; box-shadow: inset 0 0 18px #ffffff; opacity: 0; transition: opacity .3s; pointer-events: none; }
.bt-foe.dancing .fb { animation: btDance .5s ease-in-out infinite; }
.bt-foe.asleep .fb { animation-duration: 4.5s; }
.bt-foe .aim { position: absolute; left: 50%; bottom: calc(var(--fs) * -.04); width: 80%; height: calc(var(--fs) * .2); transform: translateX(-50%); border-radius: 50%; border: 6px solid #ffd34d; box-shadow: 0 0 12px #ffd34d; opacity: 0; transition: opacity .2s; pointer-events: none; animation: btAim 1.1s ease-in-out infinite; }
.bt-foe.target .aim { opacity: .95; }
.bt-foes.one .aim { display: none; }
@keyframes btAim { 0%,100% { transform: translateX(-50%) scale(1); } 50% { transform: translateX(-50%) scale(1.12); } }
.bt-meter { width: min(100%, 220px); height: 30px; border-radius: 15px; background: #fff; box-shadow: 0 3px 0 #0001, 0 4px 10px #5a3a8622; position: relative; margin-bottom: 6px; display: flex; align-items: center; padding: 0 4px; gap: 4px; }
.bt-meter .bar { flex: 1; height: 16px; border-radius: 8px; background: #ece4f4; overflow: hidden; position: relative; }
.bt-meter .bar i { position: absolute; left: 0; top: 0; bottom: 0; width: 0; border-radius: 8px; background: linear-gradient(90deg, #ff9ac4, #ffd34d, #7be08f, #6fc2ff, #c4a6ff); background-size: 220px 100%; transition: width .5s var(--bounce); }
.bt-meter .fc { width: 24px; height: 24px; flex: none; }
.bt-pony { position: relative; width: var(--ps); margin-right: calc(var(--ps) * -.14); display: flex; flex-direction: column; align-items: center; transition: transform .3s var(--bounce), filter .4s; }
.bt-pony .pb { width: var(--ps); height: var(--ps); transform-origin: 50% 92%; }
.bt-pony canvas { width: 100%; height: 100%; display: block; }
.bt-pony.turn .pb { animation: btTurn 1s ease-in-out infinite; }
.bt-pony.turn::before { content: ""; position: absolute; left: 12%; right: 12%; top: calc(var(--ps) * .82); height: calc(var(--ps) * .16); border-radius: 50%; background: radial-gradient(#fff6a8, #ffd34d00 70%); z-index: -1; animation: btPulse 1s ease-in-out infinite; }
.bt-pony.nap .pb { filter: saturate(.55) brightness(.96); transform: rotate(-7deg) translateY(4%); }
.bt-pony .zz { position: absolute; right: 8%; top: 4%; width: calc(var(--ps) * .3); height: calc(var(--ps) * .3); display: none; animation: btZz 1.8s ease-in-out infinite; }
.bt-pony.nap .zz { display: block; }
.bt-plbl { display: flex; align-items: center; gap: 4px; background: #fff; border-radius: 16px; padding: 2px 8px 2px 2px; box-shadow: 0 3px 0 #0001, 0 4px 10px #5a3a8622; margin-top: -4px; width: min(100%, 170px); }
.bt-plbl .lv { width: 34px; height: 34px; flex: none; }
.bt-plbl .lv svg { width: 100%; height: 100%; }
.bt-spark { flex: 1; height: 14px; border-radius: 7px; background: #f3e9f7; overflow: hidden; position: relative; }
.bt-spark i { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 7px; background: linear-gradient(90deg, #ff8fc8, #ffd34d); transition: width .45s var(--bounce); }
.bt-spark.low i { background: linear-gradient(90deg, #c9a6ff, #ff8fc8); }
@keyframes btFloat { 0%,100% { transform: translateY(0) rotate(-2deg); } 50% { transform: translateY(-7%) rotate(2.5deg); } }
@keyframes btShadow { 0%,100% { transform: scale(1); opacity: 1; } 50% { transform: scale(.8); opacity: .6; } }
@keyframes btHopIdle { 0%,100% { transform: translateY(0) scale(1.04, .96); } 30% { transform: translateY(-6%) scale(.97, 1.04); } 55% { transform: translateY(0) scale(1.05, .95); } 75% { transform: translateY(-2%) scale(1, 1); } }
@keyframes btShadowHop { 30% { transform: scale(.8); } }
@keyframes btDance { 0%,100% { transform: rotate(-12deg) translateY(0); } 50% { transform: rotate(12deg) translateY(-8%); } }
@keyframes btTurn { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-4%); } }
@keyframes btZz { 0%,100% { transform: translateY(0); opacity: .6; } 50% { transform: translateY(-20%); opacity: 1; } }
.bt-fx { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 5; }
.bt-float { position: absolute; inset: 0; pointer-events: none; z-index: 6; overflow: hidden; }
.bt-txt { position: absolute; transform: translate(-50%, -50%); white-space: nowrap; font-size: clamp(26px, 5vw, 42px); color: #fff; -webkit-text-stroke: 2px #a46bff; paint-order: stroke fill; text-shadow: 0 4px 0 #a46bff, 0 8px 14px #5a3a8644; }
.bt-txt.super { font-size: clamp(34px, 7vw, 64px); -webkit-text-stroke: 3px #ff5fa8; text-shadow: 0 5px 0 #ff5fa8, 0 10px 18px #ff5fa855; color: #fff7b0; }
.bt-txt.good { -webkit-text-stroke: 2px #ffb52e; text-shadow: 0 4px 0 #e0a21a, 0 8px 14px #5a3a8633; color: #fff; }
.bt-txt.soft { font-size: clamp(22px, 4vw, 32px); -webkit-text-stroke: 2px #8b6bb5; text-shadow: 0 3px 0 #8b6bb5; }
.bt-moves { position: relative; z-index: 3; display: flex; align-items: stretch; justify-content: center; gap: 12px; padding: 8px max(12px, env(safe-area-inset-right)) max(12px, env(safe-area-inset-bottom)) max(12px, env(safe-area-inset-left)); min-height: 132px; }
.bt-moves .who { width: 96px; flex: none; display: flex; align-items: center; justify-content: center; }
.bt-moves .who > div { width: 92px; height: 92px; border-radius: 50%; background: #fff; box-shadow: var(--shadow); overflow: hidden; border: 4px solid #ffd34d; }
.bt-moves .who svg { width: 100%; height: 100%; }
.bt-move { flex: 1; max-width: 230px; min-height: 116px; border-radius: 34px; background: linear-gradient(180deg, var(--c1), var(--c2)); box-shadow: 0 7px 0 var(--c3), 0 12px 22px #5a3a8640; color: #fff; text-shadow: 0 2px 0 #0003; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; font-size: clamp(17px, 2.6vw, 24px); line-height: 1.05; padding: 8px 6px; transition: transform .25s var(--bounce), opacity .25s, filter .25s; position: relative; animation: btPop .45s var(--bounce) both; }
.bt-move:nth-child(3) { animation-delay: .06s; } .bt-move:nth-child(4) { animation-delay: .12s; }
.bt-move .ic { width: clamp(52px, 9vw, 70px); height: clamp(52px, 9vw, 70px); background: #ffffffd0; border-radius: 50%; display: grid; place-items: center; box-shadow: inset 0 -4px 0 #0001; }
.bt-move .ic svg { width: 74%; height: 74%; }
.bt-move:active { transform: scale(.9); box-shadow: 0 2px 0 var(--c3); }
.bt-moves.wait .bt-move { opacity: .45; filter: saturate(.4); pointer-events: none; }
.bt-moves.hide .bt-move, .bt-moves.hide .who { visibility: hidden; }
@keyframes btPop { from { transform: scale(.5); opacity: 0; } }
.bt-timing { position: absolute; inset: 0; z-index: 8; display: none; background: #5a3a8618; }
.bt-timing.on { display: block; }
.bt-tm { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(88%, 560px); display: flex; flex-direction: column; align-items: center; gap: 10px; animation: btPop .35s var(--bounce) both; }
.bt-tm .trk { position: relative; width: 100%; height: 104px; border-radius: 52px; background: #ffffffe6; box-shadow: var(--shadow); }
.bt-tm .ring { position: absolute; left: 50%; top: 50%; aspect-ratio: 1; height: 132px; width: auto; max-width: none; transform: translate(-50%, -50%); }
.bt-tm .zone { position: absolute; top: 8px; bottom: 8px; left: 50%; transform: translateX(-50%); border-radius: 44px; background: radial-gradient(#fff9c8, #ffe27a); border: 6px solid #ffb52e; box-shadow: 0 0 0 6px #fff, 0 0 24px #ffd34d; }
.bt-tm .zone.hit { animation: btZone .4s var(--bounce); }
@keyframes btZone { 50% { transform: translateX(-50%) scale(1.15); } }
.bt-tm .st { position: absolute; top: 50%; left: 0; width: 86px; height: 86px; margin: -43px 0 0 -43px; will-change: transform; }
.bt-tm .st svg { width: 100%; height: 100%; filter: drop-shadow(0 3px 3px #0003); }
.bt-tm .hint { width: 76px; height: 76px; animation: btTap .9s ease-in-out infinite; }
@keyframes btTap { 50% { transform: translateY(8px) scale(.92); } }
.bt-over { position: absolute; inset: 0; z-index: 9; display: flex; align-items: center; justify-content: center; padding: calc(var(--bar) + 8px) 14px 14px; background: #5a3a8630; animation: fadeIn .3s both; }
.bt-card { background: #fff; border-radius: 40px; box-shadow: 0 20px 60px #5a3a8650; width: min(560px, 100%); max-height: 100%; overflow: hidden; padding: 18px 16px 20px; text-align: center; animation: popIn .5s var(--bounce) both; display: flex; flex-direction: column; }
.bt-cbody { overflow-y: auto; min-height: 0; flex: 1 1 auto; }
.bt-card .row { flex: none; }
.bt-card h2 { margin: 2px 0 8px; font-size: clamp(36px, 8vw, 58px); color: var(--pink); text-shadow: 0 4px 0 #ffe0ef; }
.bt-card .row { display: flex; gap: 14px; justify-content: center; flex-wrap: wrap; margin-top: 14px; }
.bt-card .friends { display: flex; gap: 6px; justify-content: center; flex-wrap: wrap; }
.bt-card .friends .foe-svg { width: 96px; height: 96px; animation: btBob 1.4s ease-in-out infinite; }
.bt-card .ups { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; margin-top: 8px; }
.bt-card .up { width: 128px; display: flex; flex-direction: column; align-items: center; font-size: 18px; }
.bt-card .up .hd { width: 96px; height: 96px; position: relative; }
.bt-card .up .hd svg { width: 100%; height: 100%; }
.bt-card .up .lv { position: absolute; right: -8px; bottom: -4px; width: 44px; height: 44px; }
.bt-card .up .xp { width: 100%; height: 12px; border-radius: 6px; background: #f3e9f7; overflow: hidden; margin-top: 4px; }
.bt-card .up .xp i { display: block; height: 100%; width: 0; background: linear-gradient(90deg, #ffd34d, #ff8fc8); border-radius: 6px; transition: width 1s ease-out; }
.bt-card .up.lvup .lv { animation: btLvl 1s var(--bounce) both; }
.bt-card .up .tag { color: #ff5fa8; font-size: 20px; height: 24px; }
@keyframes btLvl { 0% { transform: scale(.2) rotate(-90deg); } 60% { transform: scale(1.6) rotate(10deg); } 100% { transform: scale(1); } }
.bt-card .newp { width: 180px; height: 180px; margin: 0 auto; }
.bt-sleepy { width: min(460px, 86vw); margin: 0 auto; display: flex; justify-content: center; } .bt-sleepy > span { flex: 1; max-width: 160px; transform: rotate(-6deg); filter: saturate(.8); } .bt-sleepy svg { width: 100%; height: auto; }
.bt-sleepy > span { min-width: 0; }
.bt-pick { display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 10px; margin-top: 10px; }
.bt-pick button { position: relative; aspect-ratio: 1; border-radius: 26px; background: #f7f1fc; box-shadow: 0 4px 0 #0001; display: grid; place-items: center; transition: transform .2s var(--bounce); }
.bt-pick button svg.ph { width: 92%; height: 92%; }
.bt-pick button.on { background: #fff3c4; box-shadow: 0 0 0 5px #ffd34d, 0 4px 0 #0001; }
.bt-pick button .n { position: absolute; left: 4px; top: 4px; width: 34px; height: 34px; border-radius: 50%; background: var(--pink); color: #fff; display: grid; place-items: center; font-size: 20px; border: 3px solid #fff; }
.bt-pick button .lv { position: absolute; right: 2px; bottom: 2px; width: 36px; height: 36px; }
.bt-slots { display: flex; gap: 10px; justify-content: center; }
.bt-slots > div { width: 92px; height: 92px; border-radius: 50%; background: #f3eefa; border: 4px dashed #d8c8ef; overflow: hidden; }
.bt-slots > div.f { border: 4px solid #ffd34d; background: #fff8dc; }
.bt-slots svg { width: 100%; height: 100%; }
.bt-book { display: grid; grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); gap: 12px; margin-top: 8px; }
.bt-book button { border-radius: 26px; background: #f7f1fc; padding: 8px 6px 10px; display: flex; flex-direction: column; align-items: center; gap: 2px; font-size: 16px; line-height: 1.1; position: relative; }
.bt-book button .foe-svg { width: 100px; height: 100px; }
.bt-book button.no .foe-svg { filter: brightness(0) invert(.86) sepia(.3) hue-rotate(220deg); opacity: .7; }
.bt-book button .cnt { position: absolute; right: 6px; top: 6px; min-width: 32px; height: 32px; border-radius: 16px; background: #ffd34d; color: #7a4a00; display: grid; place-items: center; font-size: 17px; padding: 0 6px; }
.bt-book button .q { position: absolute; top: 30px; font-size: 40px; color: #a99cc4; }
@media (max-width: 560px), (max-height: 560px) {
  .bt-card h2 { font-size: 34px; margin: 0 0 4px; }
  .bt-card .friends .foe-svg { width: 70px; height: 70px; }
  .bt-card .up { width: 86px; font-size: 15px; } .bt-card .up .hd { width: 68px; height: 68px; } .bt-card .up .lv { width: 34px; height: 34px; } .bt-card .up .tag { font-size: 15px; height: 18px; }
  .bt-card .newp { width: 120px; height: 120px; }
  .bt-card .btn.big { min-height: 80px; padding: 8px 30px; }
}
@media (max-width: 560px) {
  .bt-moves { gap: 8px; min-height: 118px; }
  .bt-moves .who { display: none; }
  .bt-move { min-height: 106px; border-radius: 28px; }
  .bt-meter { height: 26px; } .bt-meter .fc { width: 20px; height: 20px; }
  .bt-plbl .lv { width: 28px; height: 28px; }
  .bt-stop { width: 92px; height: 92px; margin: -46px 0 0 -46px; } .bt-stop .fo { width: 74px; height: 74px; }
  .bt-stop.boss { width: 116px; height: 116px; margin: -58px 0 0 -58px; } .bt-stop.boss .fo { width: 98px; height: 98px; }
  .bt-tm .trk { height: 92px; } .bt-tm .ring { height: 116px; } .bt-tm .st { width: 76px; height: 76px; margin: -38px 0 0 -38px; }
}
/* ---- phase 2: rainbow meter, more moves, hints, wind-ups, floaters */
.bt-moves { flex-direction: column; gap: 6px; }
.bt-mrow { display: flex; align-items: stretch; justify-content: center; gap: 12px; flex: 1; }
.bt-rb { display: flex; align-items: center; gap: 8px; align-self: center; width: min(100%, 560px); height: 26px; flex: none; }
.bt-rb .ri { width: 44px; height: 28px; flex: none; } .bt-rb .ri svg { width: 100%; height: 100%; }
.bt-rb .rbar { flex: 1; height: 18px; border-radius: 9px; background: #ffffffc8; box-shadow: inset 0 2px 0 #0001, 0 3px 8px #5a3a8622; overflow: hidden; position: relative; border: 3px solid #fff; }
.bt-rb .rbar i { position: absolute; left: 0; top: 0; bottom: 0; width: 0; background: linear-gradient(90deg, #ff7b9c, #ffb347, #ffe066, #7be08f, #6fc2ff, #b48cff); background-size: 560px 100%; transition: width .6s var(--bounce); }
.bt-rb.full .rbar { animation: btRbGlow .9s ease-in-out infinite alternate; }
.bt-rb.full .rbar i { background: linear-gradient(90deg, #ff7b9c, #ffb347, #ffe066, #7be08f, #6fc2ff, #b48cff, #ff7b9c); background-size: 200% 100%; animation: btRbShift 1.4s linear infinite; }
.bt-rb .combo { min-width: 40px; font-size: 22px; color: #fff; -webkit-text-stroke: 2px #ff5fa8; paint-order: stroke fill; }
@keyframes btRbGlow { from { box-shadow: 0 0 0 0 #ffe066, 0 0 8px #fff; } to { box-shadow: 0 0 0 4px #ffe06688, 0 0 22px #ff9ac4; } }
@keyframes btRbShift { from { background-position: 0 0; } to { background-position: 200% 0; } }
.bt-move .bdg { position: absolute; top: -10px; right: -8px; min-width: 40px; height: 40px; border-radius: 20px; display: none; place-items: center; font-size: 21px; font-weight: 900; border: 3px solid #fff; box-shadow: 0 3px 8px #5a3a8640; padding: 0 5px; text-shadow: none; }
.bt-move .bdg.up { display: grid; background: #ffd34d; color: #7a4a00; animation: btPop .4s var(--bounce) both; }
.bt-move .bdg.down { display: grid; background: #e6e0ef; color: #6d6480; }
.bt-move .bdg.far { display: grid; background: #e6f0ff; } .bt-move .bdg.far svg { width: 28px; height: 28px; }
.bt-move.far { filter: saturate(.3) brightness(1.05); opacity: .6; }
.bt-move.reach, .bt-move.guard { animation: btPop .45s var(--bounce) both, btHintGlow 1s ease-in-out infinite alternate; }
@keyframes btHintGlow { from { box-shadow: 0 7px 0 var(--c3), 0 0 0 0 #fff, 0 0 0 0 #ffd34d; } to { box-shadow: 0 7px 0 var(--c3), 0 0 0 5px #fff, 0 0 26px 10px #ffd34d; } }
.bt-move.cd { filter: grayscale(.75); opacity: .62; }
.bt-move .cdn { position: absolute; left: 50%; top: 10px; transform: translateX(-50%); width: clamp(52px, 9vw, 70px); height: clamp(52px, 9vw, 70px); border-radius: 50%; background: #5a3a86cc; color: #fff; font-size: 34px; display: grid; place-items: center; text-shadow: none; }
.bt-move.blast { background: linear-gradient(135deg, #ff7b9c, #ffb347, #ffe066, #7be08f, #6fc2ff, #b48cff, #ff7b9c); background-size: 300% 300%; animation: btPop .45s var(--bounce) both, btRbShift 2.2s linear infinite, btBlastPulse .8s ease-in-out infinite alternate; box-shadow: 0 7px 0 #8a5bd6, 0 0 0 4px #fff, 0 0 30px 8px #ffe066; -webkit-text-stroke: 1.5px #8a5bd6; }
@keyframes btBlastPulse { from { transform: scale(1); } to { transform: scale(1.06); } }
.bt-foe .fb { position: relative; transition: margin-bottom .6s var(--bounce); }
.bt-tags { display: flex; gap: 4px; height: 28px; margin-bottom: 3px; }
.bt-tags span { width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; background: #fff; box-shadow: 0 2px 5px #5a3a8630; position: relative; }
.bt-tags span svg { width: 76%; height: 76%; }
.bt-tags .wk { border: 3px solid #ffc83d; background: #fff8cf; }
.bt-tags .rs { border: 3px solid #b9b0c8; filter: grayscale(.6); }
.bt-tags .rs::after { content: ''; position: absolute; left: 50%; top: -2px; bottom: -2px; width: 3px; background: #8d84a0; transform: rotate(45deg); border-radius: 2px; }
.bt-tags .rl { border: 3px solid #a9c4ec; background: #eef5ff; }
.bt-foe .warn { position: absolute; right: -4%; top: 4%; width: 34%; max-width: 92px; aspect-ratio: 1; opacity: 0; transform: scale(.3); transition: opacity .25s, transform .35s var(--bounce); pointer-events: none; z-index: 2; }
.bt-foe .warn svg { width: 100%; height: 100%; }
.bt-foe.charging .warn { opacity: 1; transform: scale(1); animation: btWarn .55s ease-in-out infinite alternate; }
@keyframes btWarn { from { transform: scale(1) rotate(-6deg); } to { transform: scale(1.12) rotate(6deg); } }
.bt-foe .glowc { position: absolute; inset: 6%; border-radius: 50%; background: radial-gradient(#ffd08a 0, #ff9a3c88 40%, #ff9a3c00 70%); opacity: 0; transition: opacity .3s; pointer-events: none; }
.bt-foe.charging .glowc { opacity: 1; animation: btChargeGlow .5s ease-in-out infinite alternate; }
@keyframes btChargeGlow { from { transform: scale(.9); } to { transform: scale(1.15); } }
.bt-foe.charging .sq { animation: btChargeShake .18s linear infinite; }
@keyframes btChargeShake { 0% { translate: 0 0; } 25% { translate: -2px 1px; } 50% { translate: 2px -1px; } 75% { translate: -1px -1px; } 100% { translate: 0 0; } }
.bt-foe.high .fb { margin-bottom: calc(var(--fs) * .22); }
.bt-foe.high .shadow { opacity: .35; }
.bt-foe.mini { width: calc(var(--fs) * .62); }
.bt-foe.mini .fb { width: calc(var(--fs) * .62); height: calc(var(--fs) * .62); }
.bt-foe.mini .shadow { height: calc(var(--fs) * .05); }
.bt-foe.mini .bt-tags { transform: scale(.85); }
.bt-plbl .adv { width: 32px; height: 32px; flex: none; margin-left: 2px; } .bt-plbl .adv:empty { display: none; } .bt-plbl .adv svg { width: 100%; height: 100%; }
.bt-tm .zone .core { position: absolute; left: 50%; top: 16%; bottom: 16%; width: 34%; transform: translateX(-50%); border-radius: 30px; background: linear-gradient(90deg, #ff7b9c, #ffb347, #ffe066, #7be08f, #6fc2ff, #b48cff); opacity: .85; }
.bt-tm .zone.perf { animation: btZone .4s var(--bounce); box-shadow: 0 0 0 6px #fff, 0 0 40px 12px #ff9ac4; }
.bt-tm .zone.miss { filter: grayscale(.85); opacity: .7; }
.bt-txt.perfect { font-size: clamp(42px, 8vw, 80px); color: transparent; background: linear-gradient(90deg, #ff7b9c, #ffb347, #ffe066, #7be08f, #6fc2ff, #b48cff); -webkit-background-clip: text; background-clip: text; -webkit-text-stroke: 0; text-shadow: none; filter: drop-shadow(0 0 2px #fff) drop-shadow(0 0 2px #fff) drop-shadow(0 4px 0 #8a5bd6) drop-shadow(0 8px 10px #5a3a8655); padding: 0 8px; }
.bt-txt.blast { font-size: clamp(46px, 10vw, 110px); z-index: 5; }
.bt-move.rb { background: linear-gradient(160deg, #ff8fb0 0%, #ffb067 20%, #ffe066 38%, #86e09a 56%, #72c4ff 74%, #b496ff 100%); box-shadow: 0 7px 0 #8a6bd6, 0 12px 22px #5a3a8640; -webkit-text-stroke: 1.4px #7a4fc0; paint-order: stroke fill; text-shadow: 0 2px 0 #7a4fc0; }
.bt-move.rb .ic { box-shadow: 0 0 0 3px #fff8, inset 0 -4px 0 #0001; }
.bt-move.rb:active { box-shadow: 0 2px 0 #8a6bd6; }
@media (min-width: 901px) { .bt-mrow.lots .who { display: none; } .bt-mrow.lots .bt-move { max-width: 180px; min-height: 108px; font-size: 19px; } }
@media (max-width: 900px) { .bt-mrow.lots { flex-wrap: wrap; } .bt-mrow.lots .who { display: none; } .bt-mrow.lots .bt-move { flex: 1 1 30%; min-height: 84px; flex-direction: row; gap: 8px; } .bt-mrow.lots .bt-move .ic { width: 50px; height: 50px; } }
@media (max-width: 700px) { .bt-mrow.many { flex-wrap: wrap; gap: 8px; } .bt-mrow.many .who { display: none; } .bt-mrow.many .bt-move { flex: 1 1 30%; min-height: 76px; flex-direction: row; gap: 6px; font-size: 16px; border-radius: 24px; padding: 6px; } .bt-mrow.many .bt-move .ic { width: 44px; height: 44px; flex: none; } .bt-mrow.many .bt-move .cdn { width: 44px; height: 44px; left: 8px; top: 50%; transform: translateY(-50%); font-size: 26px; } .bt-rb { height: 22px; } .bt-tags span { width: 24px; height: 24px; } .bt-tags { height: 24px; } }
@media (max-width: 560px) { .bt-mrow { gap: 8px; } .bt-mrow .who { display: none; } }
@media (prefers-reduced-motion: reduce) { .bt-foe .fb, .bt-foe .shadow, .bt-stop.next .fo { animation: none !important; } }
`;
function injectCSS() { if ($('#bt-css')) return; const s = document.createElement('style'); s.id = 'bt-css'; s.textContent = CSS; document.head.appendChild(s); }

/* ================================================================ the view */
let ROOT = null, SCREEN = null;
US.addView({
  id: 'battle', label: 'Battle',
  html: () => '<div class="bt-root" id="btRoot"></div>',
  say: () => US.stable.count() ? 'Sparkle battle! Pick a place to play!' : 'Make a pony first!',
  onShow: el => { injectCSS(); ROOT = $('#btRoot', el); showMap(); },
  onHide: () => { endBattle(); document.body.classList.remove('bt-on'); SCREEN = null; },
});

/* ================================================================ map */
const STOP_X = [24, 74, 30, 70, 50];
function showMap() {
  endBattle();
  SCREEN = 'map'; document.body.classList.remove('bt-on');
  const b = BS(), ponies = US.stable.list();
  if (!ponies.length) {
    ROOT.innerHTML = `<div class="bt-map"><div class="bt-mapin" style="text-align:center;padding-top:40px"><h2 class="head">Sparkle Battle</h2><div style="width:220px;margin:0 auto">${foeSVG('puff', 0, 1)}</div><div class="row" style="margin-top:20px;display:flex;justify-content:center"><button class="btn big" data-say="Make a pony!" id="btMake">${US.icon('pencil')} Make</button></div></div></div>`;
    $('#btMake', ROOT).onclick = () => US.show('make');
    return;
  }
  const nx = nextStop();
  const tm = team();
  const head = p => `<div>${US.pony.svg(p, { view: 'head', size: 64, aura: false, shadow: false })}</div>`;
  let html = `<div class="bt-map"><div class="bt-mapin">
    <div class="bt-maptop">
      <button class="bt-chip" id="btTeamBtn" aria-label="Team" data-say="Your team! Tap to pick ponies!"><span class="heads">${tm.map(head).join('')}</span>${IC.team()}</button>
      <button class="bt-chip" id="btBookBtn" aria-label="Friends Book" data-say="Friends Book!">${IC.book()}<span>Friends</span></button>
    </div>`;
  AREAS.forEach(a => {
    const stops = STOPS.filter(s => s.area === a);
    const H = 120 + stops.length * 128 + 20;
    const pts = stops.map((s, i) => ({ x: s.boss ? 50 : STOP_X[i % STOP_X.length], y: 130 + i * 128 }));
    let d = `M${pts[0].x} ${pts[0].y}`;
    for (let i = 1; i < pts.length; i++) { const p0 = pts[i - 1], p1 = pts[i]; d += ` C${p0.x} ${p0.y + 64} ${p1.x} ${p1.y - 64} ${p1.x} ${p1.y}`; }
    const open = unlocked(stops[0]);
    html += `<section class="bt-area" style="height:${H}px;background:linear-gradient(180deg,${a.sky[0]},${a.sky[1]});color:${a.ink}">
      <div class="deco">${decor(a.id)}</div>
      <h3 data-say="${esc(a.name)}!">${esc(a.name)}${open ? '' : `<span class="lk">${US.icon('lock')}</span>`}</h3>
      <svg class="path" viewBox="0 0 100 ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="none" stroke="#fff" stroke-width="16" stroke-linecap="round" vector-effect="non-scaling-stroke" opacity=".85"/><path d="${d}" fill="none" stroke="${a.ink}" stroke-width="5" stroke-dasharray="2 16" stroke-linecap="round" vector-effect="non-scaling-stroke" opacity=".5"/></svg>`;
    stops.forEach((s, i) => {
      const done = b.cleared.includes(s.id), can = unlocked(s), isNext = nx && nx.id === s.id;
      html += `<button class="bt-stop${s.boss ? ' boss' : ''}${can ? '' : ' locked'}${isNext ? ' next' : ''}" data-stop="${s.id}" style="left:${pts[i].x}%;top:${pts[i].y}px" aria-label="${esc(a.name)} ${i + 1}">
        ${foeSVG(s.foes[0], done ? 1 : 0, done ? 3 : 0, 'fo')}
        ${s.boss ? '' : `<span class="num">${i + 1}</span>`}
        ${done ? `<span class="done">${IC.star()}</span>` : ''}${can ? '' : `<span class="lock">${US.icon('lock')}</span>`}</button>`;
    });
    html += `</section>`;
  });
  html += `</div></div>`;
  ROOT.innerHTML = html;
  $('#btTeamBtn', ROOT).onclick = () => setTimeout(teamSheet, 50);
  $('#btBookBtn', ROOT).onclick = () => setTimeout(friendsBook, 50);
  ROOT.querySelectorAll('.bt-stop').forEach(el => el.onclick = () => {
    const st = STOPS.find(s => s.id === el.dataset.stop);
    if (!unlocked(st)) {
      US.say('Not yet! Play this one first!'); US.sfx('boop');
      const n = ROOT.querySelector('.bt-stop.next'); if (n) { n.classList.remove('bt-shake'); void n.offsetWidth; n.classList.add('bt-shake'); n.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
      return;
    }
    startBattle(st);
  });
  // scroll to the next stop
  const n = ROOT.querySelector('.bt-stop.next');
  if (n) { const m = $('.bt-map', ROOT); requestAnimationFrame(() => { m.scrollTop = Math.max(0, n.offsetTop + n.parentElement.offsetTop - m.clientHeight / 2); }); }
}

/* ---------- team picker */
function teamSheet() {
  const all = US.stable.list();
  let sel = team().map(p => p.id);
  const head = p => US.pony.svg(p, { view: 'head', size: 96, aura: false, shadow: false });
  US.sheet(`<h2 class="head" style="margin-top:0">Team</h2><div class="bt-slots" id="btSlots"></div><div class="bt-pick" id="btPick"></div>
    <div class="row" style="display:flex;justify-content:center;margin-top:16px"><button class="btn big mint" id="btTeamGo" data-say="Ready!">${US.icon('check')}</button></div>`, (body, close) => {
    const paint = () => {
      $('#btSlots', body).innerHTML = [0, 1, 2].map(i => { const p = sel[i] && US.stable.get(sel[i]); return `<div class="${p ? 'f' : ''}">${p ? head(p) : ''}</div>`; }).join('');
      $('#btPick', body).innerHTML = all.map(p => { const i = sel.indexOf(p.id); return `<button class="${i >= 0 ? 'on' : ''}" data-id="${p.id}" aria-label="${esc(p.name)}">${US.pony.svg(p, { view: 'head', size: 96, aura: false, shadow: false }).replace('<svg', '<svg class="ph"')}${i >= 0 ? `<span class="n">${i + 1}</span>` : ''}<span class="lv">${IC.star('#ffd34d', ponyLevel(p))}</span></button>`; }).join('');
      body.querySelectorAll('#btPick button').forEach(btn => btn.onclick = () => {
        const id = btn.dataset.id, p = US.stable.get(id), i = sel.indexOf(id);
        if (i >= 0) { if (sel.length > 1) { sel.splice(i, 1); US.sfx('pop'); } }
        else if (sel.length < 3) { sel.push(id); US.sfx('chime'); US.say(p.name + '!'); }
        else { sel[2] = id; US.sfx('chime'); US.say(p.name + '!'); }
        paint();
      });
    };
    paint();
    $('#btTeamGo', body).onclick = () => { BS().team = sel.slice(); US.save(); close('go'); };
  }, { say: 'Pick up to three ponies!', onClose: () => { BS().team = sel.slice(); US.save(); if (SCREEN === 'map') showMap(); } });
}

/* ---------- friends book */
function friendsBook() {
  const f = BS().friends;
  const n = FOE_ORDER.filter(id => f[id]).length;
  US.sheet(`<h2 class="head" style="margin-top:0">${IC.book().replace('<svg', '<svg style="width:52px;height:52px;display:inline-block;vertical-align:middle"')} ${n} / ${FOE_ORDER.length}</h2>
    <div class="bt-book">${FOE_ORDER.map(id => f[id] ? `<button data-id="${id}" aria-label="${esc(FOES[id].name)}">${foeSVG(id, 1, 3)}<span>${esc(FOES[id].name)}</span><span class="cnt">${f[id]}</span></button>` : `<button class="no" data-id="${id}" aria-label="Not yet">${foeSVG(id, 0, 0)}<span class="q">?</span><span>&nbsp;</span></button>`).join('')}</div>`, body => {
    body.querySelectorAll('.bt-book button').forEach(btn => btn.onclick = () => {
      const id = btn.dataset.id;
      if (f[id]) { US.say(`${FOES[id].name}! A happy friend!`); US.sfx('sparkle'); const s = btn.querySelector('.foe-svg'); s && s.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.2,.85)' }, { transform: 'scale(.9,1.15) translateY(-10px)' }, { transform: 'scale(1)' }], { duration: 600, easing: 'ease-out' }); }
      else { US.say('Who is it? Cheer them up to find out!'); US.sfx('boop'); }
    });
  }, { say: n ? `Your Friends Book! You have ${n} happy ${n === 1 ? 'friend' : 'friends'}!` : 'Your Friends Book! Cheer up grumpy friends to fill it!' });
}

/* ================================================================ battle */
let B = null;
const ABORT = { abort: true };
const RB = ['#ff7b9c', '#ffb347', '#ffe066', '#7be08f', '#6fc2ff', '#b48cff'];
function alive(b) { return b && B === b && !b.dead; }
function sleep(ms) { const b = B; return new Promise((res, rej) => setTimeout(() => alive(b) ? res() : rej(ABORT), ms)); }
function endBattle() {
  if (B) { B.dead = true; if (B.resolveMove) B.resolveMove(null); (B.payouts || []).forEach(fn => fn()); }
  B = null;
  if (RAF) cancelAnimationFrame(RAF); RAF = 0;
  window.removeEventListener('resize', onResize);
}

/* ---------- little rainbow icons */
const arcs = (cx, cy, r, sw) => RB.map((c, k) => { const rr = r - k * sw; return `<path d="M${cx - rr} ${cy}A${rr} ${rr} 0 0 1 ${cx + rr} ${cy}" stroke="${c}" stroke-width="${sw + .6}" fill="none"/>`; }).join('');
const RIC = {
  meter: `<svg viewBox="0 0 48 30" aria-hidden="true">${arcs(24, 28, 22, 3.2)}</svg>`,
  shooter: () => `<svg viewBox="0 0 48 48" aria-hidden="true">${arcs(24, 38, 21, 3.6)}<path d="M38 6l2.2 4.6 5 .6-3.7 3.4 1 5-4.5-2.5-4.5 2.5 1-5-3.7-3.4 5-.6z" fill="#fff" stroke="#ffb52e" stroke-width="2" stroke-linejoin="round"/></svg>`,
  arrow: () => `<svg viewBox="0 0 48 48" aria-hidden="true">${RB.map((c, k) => { const d = (k - 2.5) * 2.6; return `<path d="M${6 + d * .7} ${42 + d * .7 - 0}L${30 + d * .7} ${18 + d * .7}" stroke="${c}" stroke-width="3" stroke-linecap="round"/>`; }).join('')}<path d="M26 10l18-6-6 18z" fill="#fff" stroke="#9a6bd6" stroke-width="3" stroke-linejoin="round"/></svg>`,
  prism: () => `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 4l16 6v12c0 10-7 18-16 22C15 40 8 32 8 22V10z" fill="#f4eeff" stroke="#9a6bd6" stroke-width="3"/><g clip-path="url(#btPrC)"><clipPath id="btPrC"><path d="M24 7l13 5v10c0 8-6 15-13 18-7-3-13-10-13-18V12z"/></clipPath>${RB.map((c, k) => `<rect x="${8 + k * 5.4}" y="0" width="5.6" height="48" fill="${c}" opacity=".85" transform="rotate(20 24 24)"/>`).join('')}</g><path d="M17 18l5-5" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>`,
  bridge: () => `<svg viewBox="0 0 48 48" aria-hidden="true">${arcs(24, 40, 20, 2.6)}<g fill="#fff" stroke="#c9b6ff" stroke-width="1.5"><circle cx="6" cy="40" r="5"/><circle cx="11" cy="42" r="4"/><circle cx="42" cy="40" r="5"/><circle cx="37" cy="42" r="4"/></g></svg>`,
  blast: () => `<svg viewBox="0 0 48 48" aria-hidden="true">${arcs(24, 36, 22, 3)}<path d="M24 14l3 7 7 .8-5.3 4.8 1.6 7.2-6.3-3.8-6.3 3.8 1.6-7.2L14 21.8l7-.8z" fill="#fff" stroke="#ffb347" stroke-width="2" stroke-linejoin="round"/></svg>`,
};
const WARN = `<svg viewBox="0 0 60 60" aria-hidden="true"><path d="M30 4C15 4 5 13 5 25c0 9 6 16 15 19l-3 11 12-9h1c15 0 25-9 25-21S45 4 30 4z" fill="#fff3a6" stroke="#ff9a3c" stroke-width="4" stroke-linejoin="round"/><path d="M30 12v15" stroke="#ff6f8f" stroke-width="7" stroke-linecap="round"/><circle cx="30" cy="36" r="4.4" fill="#ff6f8f"/></svg>`;
const ROLE_IC = {
  float: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 16a4 4 0 0 1 4-4 5 5 0 0 1 9.6 1A3.5 3.5 0 0 1 17 20H7a3 3 0 0 1-3-4z" fill="#dcecff" stroke="#5f8fd6" stroke-width="1.8"/><path d="M12 10V3M9 5.5l3-3 3 3" stroke="#5f8fd6" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  pout: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21C4 15 2.5 10.5 5 7.5c2-2.4 5.2-1.8 7 .6 1.8-2.4 5-3 7-.6 2.5 3 1 7.5-7 13.5z" fill="#d9d0e6" stroke="#7a6f8c" stroke-width="1.6"/><path d="M9 15q3-2 6 0" stroke="#5a3a86" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M19 3q1.5 2.5 0 3.5q-1.5-1 0-3.5z" fill="#7fb8f0"/></svg>`,
};

/* ---------- foes */
function makeFoe(id, i) {
  const b = B, F = FOES[id], T = b.T;
  const base = F.boss ? T.boss : F.mini ? T.hp * .45 : T.hp * (F.big ? 1.5 : 1);
  const f = { id, F, i, max: Math.max(4, Math.round(base * b.scale)), hp: 0, happy: false, sleep: 0, freeze: 0, dance: 0, skip: 0, charge: 0, phase: 1, turnN: 0, armor: false,
    role: F.kind === 'storm' ? 'float' : F.kind === 'moth' ? 'pout' : '', high: false, downT: 0, upT: 0 };
  f.high = f.role === 'float';
  return f;
}
function foeHTML(f) {
  const wk = (WEAK[f.F.kind] || []).slice(0, f.role ? 2 : 3), rs = (RESIST[f.F.kind] || []).slice(0, 1);
  const tags = wk.map(id => `<span class="wk">${US.emblem(id, 20)}</span>`).join('') + rs.map(id => `<span class="rs">${US.emblem(id, 20)}</span>`).join('') + (f.role ? `<span class="rl">${ROLE_IC[f.role]}</span>` : '');
  return `<div class="bt-foe${f.F.kind === 'gloom' ? ' walker' : ''}${f.F.mini ? ' mini' : ''}" data-i="${f.i}" style="--dl:${(-f.i * .7).toFixed(1)}s;--bd:${(2.4 + (f.i % 3) * .35).toFixed(2)}s">
    <div class="bt-tags">${tags}</div>
    <div class="bt-meter"><span class="fc">${faceIcon(0)}</span><div class="bar"><i></i></div><span class="fc">${faceIcon(3)}</span></div>
    <div class="fb"><div class="glowc"></div><div class="sq">${foeSVG(f.id, 0, 0)}</div><div class="warn">${WARN}</div></div><div class="ice"></div><div class="shadow"></div><div class="aim"></div></div>`;
}
function wireFoe(f) { f.el = ROOT.querySelector(`.bt-foe[data-i="${f.i}"]`); f.el.onclick = () => tapFoe(f.i); }
function tapFoe(i) {
  const b = B; const f = b && b.foes[i]; if (!f || f.happy) return;
  setTarget(i, true);
  const likes = (WEAK[f.F.kind] || []).slice(0, 2).map(id => US.powers.get(id).name);
  let line = f.F.name + '!';
  if (f.high) line += ' It is floating too high! Try the Rainbow Shooter, stars, snow or a splash!';
  else if (f.charge) line += ' It is winding up! Use a shield!';
  else if (f.armor) line += ' Cheer up the little clouds first!';
  else if (f.role === 'pout') line += ' It makes friends grumpy again!';
  else if (likes.length) line += ` It loves ${likes.join(' and ')}!`;
  US.say(line);
}

function startBattle(stop) {
  endBattle();
  SCREEN = 'battle'; document.body.classList.add('bt-on');
  const tp = team();
  const T = TIER[stop.tier];
  B = {
    stop, tier: stop.tier, T, scale: [.8, .9, 1][tp.length - 1], round: 0, target: 0, shield: null, dodge: 0, prism: null, rainbow: clamp(+BS().rainbow || 0, 0, 100), combo: 0, dead: false, friends: [],
    ponies: tp.map(p => { const lv = ponyLevel(p); const max = 14 + lv * 4; return { pony: p, lv, max, sp: max, mag: 1 + .12 * (lv - 1), nap: false, frames: null, fi: 0, drawn: -1, cast: 0, cd: {} }; }),
    foes: [],
  };
  const b = B, a = stop.area;
  b.foes = stop.foes.map((id, i) => makeFoe(id, i));
  ROOT.innerHTML = `<div class="bt-battle" id="btBattle">
    <div class="bt-bg" style="background:linear-gradient(180deg,${a.sky[0]},${a.sky[1]})"><div class="deco">${decor(a.id)}</div></div>
    <div class="bt-arena" id="btArena">
      <div class="bt-foes${b.foes.length === 1 ? ' one' : ''}" id="btFoes">${b.foes.map(foeHTML).join('')}</div>
      <div class="bt-ponies" id="btPonies">${b.ponies.map((P, i) => `<div class="bt-pony" data-i="${i}"><div class="pb"><canvas></canvas></div><div class="zz">${IC.zzz()}</div>
        <div class="bt-plbl"><span class="lv">${IC.star('#ffd34d', P.lv)}</span><div class="bt-spark"><i style="width:100%"></i></div><span class="adv"></span></div></div>`).join('')}</div>
    </div>
    <div class="bt-moves hide" id="btMoves"><div class="bt-rb" id="btRb"><span class="ri">${RIC.meter}</span><div class="rbar"><i></i></div><span class="combo"></span></div><div class="bt-mrow" id="btMrow"></div></div>
    <canvas class="bt-fx" id="btFx"></canvas>
    <div class="bt-float" id="btFloat"></div>
    <div class="bt-timing" id="btTiming"></div>
  </div>`;
  b.el = $('#btBattle', ROOT); b.arena = $('#btArena', ROOT); b.cv = $('#btFx', ROOT); b.ctx = b.cv.getContext('2d'); b.float = $('#btFloat', ROOT);
  b.foes.forEach(wireFoe);
  b.ponies.forEach((P, i) => {
    P.el = ROOT.querySelector(`.bt-pony[data-i="${i}"]`); P.canvas = $('canvas', P.el);
    P.el.onclick = () => { US.hop(P.el.querySelector('.pb')); const t = B.foes[B.target]; US.say(P.nap ? `${P.pony.name} is taking a nap.` : advOf(P, t && !t.happy ? t : null) === 'up' ? `${P.pony.name} has super magic for this one!` : `${P.pony.name}! Level ${P.lv}!`); };
  });
  layout(); window.addEventListener('resize', onResize);
  FX.P.length = 0; FX.beams.length = 0; FX.waves.length = 0; FX.rain.length = 0; FX.rbeams.length = 0; FX.flash = null; FX.sweep = null; FX.orb = null; FX.dim = null;
  setTarget(0); updateRainbow();
  RAF = requestAnimationFrame(loop);
  runBattle(b).catch(e => { if (e !== ABORT) console.error(e); });
}
function faceIcon(m) {
  return `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="${m === 3 ? '#ffd34d' : '#c9bfd8'}"/><circle cx="8" cy="10" r="1.8" fill="#5a3a86"/><circle cx="16" cy="10" r="1.8" fill="#5a3a86"/>${m === 3 ? '<path d="M7 14q5 5 10 0" stroke="#5a3a86" stroke-width="2.2" fill="none" stroke-linecap="round"/>' : '<path d="M7.5 17q4.5-4 9 0" stroke="#5a3a86" stroke-width="2.2" fill="none" stroke-linecap="round"/>'}</svg>`;
}
let RT = 0;
function onResize() { clearTimeout(RT); RT = setTimeout(layout, 120); }
function layout() {
  const b = B; if (!b) return;
  const ar = b.arena.getBoundingClientRect(), W = ar.width, H = ar.height;
  const wide = window.matchMedia('(min-aspect-ratio: 5/4)').matches;
  const span = wide ? .62 : .96;
  const n = b.ponies.length;
  const units = b.foes.reduce((s, f) => s + (f.removed ? 0 : f.F.mini ? .62 : 1), 0) || 1;
  const ps = Math.max(80, Math.min(H * .44 - 30, (W * span) / (n - (n - 1) * .14), 320));
  const boss = b.foes.some(f => f.F.boss);
  const anyHigh = b.foes.some(f => f.role === 'float' && !f.removed);
  const fs = Math.max(72, Math.min((H * (wide ? .6 : .52) - 74) / (anyHigh ? 1.22 : 1), (W * span * .96) / units - 8, boss ? 380 : 290));
  b.el.style.setProperty('--ps', ps.toFixed(0) + 'px');
  b.el.style.setProperty('--fs', fs.toFixed(0) + 'px');
  const dpr = Math.min(1.5, window.devicePixelRatio || 1);
  const br = b.el.getBoundingClientRect();
  b.cv.width = Math.round(br.width * dpr); b.cv.height = Math.round(br.height * dpr); b.dpr = dpr; b.W = br.width; b.H = br.height; b.fxDirty = true;
  const px = Math.round(ps * dpr);
  b.ponies.forEach(P => {
    if (P.px === px) return;
    P.px = px; P.canvas.width = P.canvas.height = px; P.drawn = -1;
    US.pony.sprites(P.pony, { pose: 'cast', size: px }).then(list => { if (P.px === px) { P.frames = list; P.drawn = -1; } });
  });
}
function setTarget(i, tapped) {
  const b = B; if (!b) return;
  if (!b.foes[i] || b.foes[i].happy) return;
  b.target = i;
  b.foes.forEach((f, k) => f.el.classList.toggle('target', k === i));
  if (tapped) { US.sfx('pop'); squash(b.foes[i].el.querySelector('.sq'), .9); }
  updateHints();
}
function liveFoes() { return B.foes.filter(f => !f.happy); }
function targetFoe() { const b = B; let f = b.foes[b.target]; if (!f || f.happy) { f = liveFoes()[0]; if (f) setTarget(f.i); } return f; }
const RPW = () => US.powers.get('rainbow') || { id: 'rainbow', color: '#ff7b9c', name: 'Rainbow' };
const isWeak = (f, pw) => (WEAK[f.F.kind] || []).includes(pw.id);
const isRes = (f, pw) => (RESIST[f.F.kind] || []).includes(pw.id);
function advOf(P, f) { if (!f) return ''; const pw = { id: P.pony.power }; return isWeak(f, pw) ? 'up' : isRes(f, pw) ? 'down' : ''; }
const NOPE = `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="15" fill="#eee8f4" stroke="#9d93b0" stroke-width="4"/><path d="M10 30L30 10" stroke="#9d93b0" stroke-width="4" stroke-linecap="round"/></svg>`;
const advIcon = a => a === 'up' ? IC.star('#ffd34d', '×2') : a === 'down' ? NOPE : '';
function updateHints() {
  const b = B; if (!b) return;
  const f = b.foes[b.target], t = f && !f.happy ? f : null;
  b.ponies.forEach(P => { const el = P.el && P.el.querySelector('.adv'); if (!el) return; const a = P.nap ? '' : advOf(P, t); if (el.dataset.a !== a) { el.dataset.a = a; el.innerHTML = advIcon(a); } });
  if (b.cur) applyHints(b.cur);
}

/* ---------- geometry relative to the battle box */
function rel(el, fx, fy) { const r = el.getBoundingClientRect(), R = B.el.getBoundingClientRect(); return { x: r.left - R.left + r.width * (fx == null ? .5 : fx), y: r.top - R.top + r.height * (fy == null ? .5 : fy) }; }
const foePt = (f, fy) => rel(f.el.querySelector('.fb'), .5, fy == null ? .5 : fy);
const hornPt = P => rel(P.canvas, .76, .2);
const ponyPt = (P, fy) => rel(P.canvas, .52, fy == null ? .55 : fy);
const toPage = p => { const R = B.el.getBoundingClientRect(); return { x: R.left + p.x, y: R.top + p.y }; };
const avgMag = () => B.ponies.reduce((s, P) => s + P.mag, 0) / B.ponies.length;

/* ---------- little animations */
function squash(el, k) {
  if (!el || !el.animate) return;
  k = k || 1;
  el.animate([{ transform: 'scale(1,1)' }, { transform: `scale(${1 + .28 * k},${1 - .24 * k})` }, { transform: `scale(${1 - .14 * k},${1 + .18 * k})` }, { transform: `scale(${1 + .06 * k},${1 - .05 * k})` }, { transform: 'scale(1,1)' }], { duration: 520, easing: 'ease-out' });
}
function stretchCast(P, ms) {
  const el = P.el.querySelector('.pb');
  el.animate([{ transform: 'scale(1,1)' }, { transform: 'scale(.9,1.12) translateY(-3%)' }, { transform: 'scale(1.06,.95)' }, { transform: 'scale(1,1)' }], { duration: 560, easing: 'ease-out' });
  P.cast = performance.now() + (ms || 1100);
}
function shake(amp) {
  amp = Math.min(amp || 5, 7);
  B.arena.animate([{ transform: 'translate(0,0)' }, { transform: `translate(${-amp}px,${amp * .4}px)` }, { transform: `translate(${amp * .8}px,${-amp * .3}px)` }, { transform: `translate(${-amp * .5}px,${amp * .2}px)` }, { transform: `translate(${amp * .3}px,0)` }, { transform: 'translate(0,0)' }], { duration: 380, easing: 'ease-out' });
}
function floatText(text, p, cls, ms) {
  const d = document.createElement('div'); d.className = 'bt-txt' + (cls ? ' ' + cls : ''); d.textContent = text;
  d.style.top = Math.max(p.y, 150) + 'px';
  B.float.appendChild(d);
  const hw = Math.min(B.W / 2, d.offsetWidth / 2 + 8);
  d.style.left = clamp(p.x, hw, B.W - hw) + 'px';
  ms = ms || 1300;
  d.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 0 }, { transform: 'translate(-50%,-80%) scale(1.15)', opacity: 1, offset: .18 }, { transform: 'translate(-50%,-90%) scale(1)', opacity: 1, offset: .7 }, { transform: 'translate(-50%,-150%) scale(.9)', opacity: 0 }], { duration: ms, easing: 'ease-out' }).onfinish = () => d.remove();
}
function updatePonyUI(P) {
  const bar = P.el.querySelector('.bt-spark');
  bar.firstElementChild.style.width = Math.max(0, P.sp / P.max * 100) + '%';
  bar.classList.toggle('low', P.sp / P.max < .35);
  P.el.classList.toggle('nap', P.nap);
}
function updateFoeUI(f) {
  const fr = clamp(f.hp / f.max, 0, 1);
  f.el.querySelector('.bt-meter i').style.width = (fr * 100) + '%';
  const mood = f.happy ? 3 : f.sleep > 0 ? 'sleep' : fr < .34 ? 0 : fr < .67 ? 1 : 2;
  const key = mood + ':' + Math.round(fr * 6);
  if (f.key !== key) { f.key = key; f.el.querySelector('.sq').innerHTML = foeSVG(f.id, fr, mood, '', !f.F.big && !f.F.boss && !f.F.mini && B.tier > 1); }
  f.el.classList.toggle('frozen', f.freeze > 0);
  f.el.classList.toggle('dancing', f.dance > 0);
  f.el.classList.toggle('asleep', f.sleep > 0);
  f.el.classList.toggle('high', !!f.high && !f.happy);
  f.el.classList.toggle('charging', !!f.charge && !f.happy);
}

/* ---------- the rainbow meter */
function updateRainbow() {
  const b = B; if (!b) return; const rb = $('#btRb', ROOT); if (!rb) return;
  rb.querySelector('.rbar i').style.width = b.rainbow + '%';
  rb.classList.toggle('full', b.rainbow >= 100);
  rb.querySelector('.combo').textContent = b.combo >= 2 ? '×' + b.combo : '';
}
function addRainbow(n) {
  const b = B; if (!b) return;
  if (!n) return;
  const was = b.rainbow; b.rainbow = Math.min(100, b.rainbow + n); updateRainbow(); saveRainbow();
  if (was < 100 && b.rainbow >= 100) { US.sfx('unlock'); const rb = $('#btRb', ROOT); const p = rel(rb, .5, .2); burst(p, 'rainbow', 26, { g: 0 }); floatText('Rainbow power!', { x: p.x, y: p.y - 40 }, 'perfect', 1500); }
}
function rainbowSparkles(from, n) {
  const b = B; const rb = $('#btRb .rbar', ROOT); if (!rb) return;
  const to = rel(rb, Math.min(.95, b.rainbow / 100 + .05), .5);
  for (let i = 0; i < 16; i++) {
    const T2 = rnd(34, 46);
    part({ x: from.x + rnd(-30, 30), y: from.y + rnd(-30, 30), vx: (to.x - from.x) / T2 + rnd(-1, 1), vy: (to.y - from.y) / T2 + rnd(-1, 1), drag: 1, shape: pick(['sparkle', 'star', 'circle']), s: rnd(7, 12), c: RB[i % 6], max: T2, fadeIn: 2 });
  }
  setTimeout(() => { if (alive(b)) addRainbow(n); }, 700);
}

/* ================================================================ FX engine (one canvas, 60 fps) */
let RAF = 0;
const FX = { P: [], beams: [], waves: [], rain: [], rbeams: [], flash: null, sweep: null, dim: null, glow: {} };
function glowSprite(col) {
  if (FX.glow[col]) return FX.glow[col];
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, col); g.addColorStop(.35, col + 'aa'); g.addColorStop(1, col + '00');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); FX.glow[col] = c; return c;
}
function part(o) {
  if (FX.P.length > 800) FX.P.shift();
  const p = Object.assign({ x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0, drag: .985, life: 0, max: 60, s: 10, rot: rnd(0, TAU), vr: rnd(-.08, .08), shape: 'sparkle', c: '#fff', c2: '#ffd34d', grow: 0, fadeIn: 4 }, o);
  FX.P.push(p); return p;
}
function burst(p, theme, n, o) {
  o = o || {}; const th = typeof theme === 'string' ? themeOf(theme) : theme;
  for (let i = 0; i < n; i++) {
    const a = rnd(0, TAU), sp = rnd(o.min || 2, o.max || 7);
    part({ x: p.x + rnd(-6, 6), y: p.y + rnd(-6, 6), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (o.up || 0), ay: o.g == null ? .06 : o.g, drag: .95, s: rnd(o.s0 || 8, o.s1 || 18), max: rnd(40, 75), shape: pick(th.shapes), c: pick(th.cols), c2: '#ffe066' });
  }
  part({ x: p.x, y: p.y, shape: 'ring', s: 10, grow: 5, max: 26, c: th.cols[0], vr: 0 });
  part({ x: p.x, y: p.y, shape: 'glow', s: 70, grow: 2, max: 22, c: th.cols[0], vr: 0 });
}
function loop(now) {
  RAF = requestAnimationFrame(loop);
  const b = B; if (!b) return;
  const ctx = b.ctx, dpr = b.dpr;
  // skip the full-canvas clear when nothing is (or was) on it: keeps idle frames cheap
  const busy = FX.P.length || FX.beams.length || FX.waves.length || FX.rain.length || FX.rbeams.length || FX.flash || FX.sweep || FX.orb || FX.dim || b.shield || b.dodge || b.prism || b.foes.some(f => f.armor && !f.happy);
  if (busy || b.fxDirty) { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, b.W, b.H); }
  b.fxDirty = !!busy;
  // pony sprites
  b.ponies.forEach(P => {
    if (!P.frames) return;
    const casting = now < P.cast;
    const fi = P.nap ? 0 : Math.floor(now / (casting ? 70 : 190)) % 8;
    if (fi !== P.drawn) { const c = P.canvas.getContext('2d'); c.clearRect(0, 0, P.canvas.width, P.canvas.height); c.drawImage(P.frames[fi], 0, 0, P.canvas.width, P.canvas.height); P.drawn = fi; }
  });
  // dim (rainbow blast)
  if (FX.dim) {
    const t = (now - FX.dim.t0) / FX.dim.dur;
    if (t >= 1) FX.dim = null; else { ctx.fillStyle = `rgba(70,30,120,${(.32 * Math.min(1, t * 6, (1 - t) * 4)).toFixed(3)})`; ctx.fillRect(0, 0, b.W, b.H); }
  }
  // flash
  if (FX.flash) {
    const f = FX.flash, t = (now - f.t0) / f.dur;
    if (t >= 1) FX.flash = null; else {
      const a = Math.sin(Math.PI * Math.min(1, t * 1.6)) * .55 * (1 - t);
      const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, Math.max(b.W, b.H));
      g.addColorStop(0, `rgba(255,250,200,${a})`); g.addColorStop(.5, `rgba(255,210,120,${a * .6})`); g.addColorStop(1, 'rgba(255,200,120,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, b.W, b.H);
    }
  }
  drawAuras(ctx, now);
  if (FX.sweep && !drawSweep(ctx, FX.sweep, now)) FX.sweep = null;
  if (FX.orb && !drawOrb(ctx, FX.orb, now)) FX.orb = null;
  for (let i = FX.beams.length - 1; i >= 0; i--) { if (!drawBeam(ctx, FX.beams[i], now)) FX.beams.splice(i, 1); }
  for (let i = FX.rbeams.length - 1; i >= 0; i--) { if (!drawRBeam(ctx, FX.rbeams[i], now)) FX.rbeams.splice(i, 1); }
  for (let i = FX.waves.length - 1; i >= 0; i--) { if (!drawWave(ctx, FX.waves[i], now)) FX.waves.splice(i, 1); }
  for (let i = FX.rain.length - 1; i >= 0; i--) { if (!drawRain(ctx, FX.rain[i], now)) FX.rain.splice(i, 1); }
  // status emitters
  if (!b.emitT || now - b.emitT > 380) {
    b.emitT = now;
    b.foes.forEach(f => {
      if (f.happy || f.removed) return;
      if (f.sleep > 0) { const p = foePt(f, .25); part({ x: p.x + 20, y: p.y, vx: rnd(.3, .8), vy: -rnd(.6, 1), drag: 1, shape: 'z', s: rnd(16, 26), c: '#9d8cff', max: 80, vr: 0, rot: 0 }); }
      if (f.freeze > 0) { const p = foePt(f, rnd(.2, .8)); part({ x: p.x + rnd(-50, 50), y: p.y, vy: rnd(.2, .6), shape: 'snowflake', s: rnd(8, 14), c: '#ffffff', max: 70 }); }
      if (f.dance > 0) { const p = foePt(f, .3); part({ x: p.x + rnd(-40, 40), y: p.y, vx: rnd(-1, 1), vy: -rnd(1, 2), drag: .99, shape: 'note', s: rnd(14, 22), c: pick(THEME.music.cols), max: 70, vr: .03 }); }
      if (f.charge) { // winding up: sparkles get sucked in
        const p = foePt(f), R0 = f.el.querySelector('.fb').offsetWidth * .75;
        for (let k = 0; k < 7; k++) { const a = rnd(0, TAU); part({ x: p.x + Math.cos(a) * R0, y: p.y + Math.sin(a) * R0, vx: -Math.cos(a) * R0 / 30, vy: -Math.sin(a) * R0 / 30, drag: 1, shape: pick(['sparkle', 'glitter']), s: rnd(7, 12), c: pick(['#ffb347', '#ff8fc8', '#b48cff', '#fff3a6']), max: 30 }); }
        part({ x: p.x, y: p.y, shape: 'ring', s: R0, grow: -R0 / 32, max: 30, c: '#ffb347', vr: 0 });
      }
    });
    b.ponies.forEach(P => { if (P.nap && Math.random() < .5) { const p = ponyPt(P, .25); part({ x: p.x + 30, y: p.y, vx: .5, vy: -.8, drag: 1, shape: 'z', s: 18, c: '#b7a8ff', max: 70, vr: 0, rot: 0 }); } });
  }
  // particles
  const P = FX.P;
  for (let i = P.length - 1; i >= 0; i--) {
    const p = P[i]; p.life++;
    if (p.life > p.max || p.s < 0) { P.splice(i, 1); continue; }
    p.vx += p.ax; p.vy += p.ay; p.vx *= p.drag; p.vy *= p.drag; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.s += p.grow;
    const al = Math.min(1, p.life / p.fadeIn, (p.max - p.life) / 18);
    ctx.save(); ctx.globalAlpha = Math.max(0, al); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
    drawShape(ctx, p);
    ctx.restore();
  }
  // timing star and target
  if (b.tm && !b.tm.done) {
    const tm = b.tm, T = tm.T, sec = (now - tm.t0) / 1000, u = sec / tm.pass;
    const ph = u % 2, pos = ph < 1 ? ph : 2 - ph;
    tm.pos = pos;
    tm.c = .5 + (T.drift ? T.drift * Math.sin(sec * 2.3) : 0);
    tm.w = T.win * (T.shrink ? 1.2 - T.shrink * Math.min(1, u / 2.2) : 1);
    const tw = tm.trk.clientWidth;
    tm.zone.style.left = (tw * (.07 + tm.c * .86)).toFixed(1) + 'px';
    tm.zone.style.width = (tw * .86 * tm.w).toFixed(1) + 'px';
    tm.star.style.transform = `translateX(${(tw * (.07 + pos * .86)).toFixed(1)}px) rotate(${(u * 360).toFixed(0)}deg)`;
    if (u > 4) tm.finish(false);
  }
}
function drawShape(c, p) {
  const s = p.s;
  c.fillStyle = p.c; c.strokeStyle = p.c;
  switch (p.shape) {
    case 'sparkle': c.beginPath(); c.moveTo(0, -s); c.quadraticCurveTo(0, 0, s, 0); c.quadraticCurveTo(0, 0, 0, s); c.quadraticCurveTo(0, 0, -s, 0); c.quadraticCurveTo(0, 0, 0, -s); c.fill(); break;
    case 'star': c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? s * .45 : s, a = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill(); c.lineWidth = s * .12; c.strokeStyle = '#ffffffaa'; c.stroke(); break;
    case 'heart': c.beginPath(); c.moveTo(0, s * .8); c.bezierCurveTo(-s * 1.4, 0, -s * .8, -s, 0, -s * .3); c.bezierCurveTo(s * .8, -s, s * 1.4, 0, 0, s * .8); c.fill(); break;
    case 'crescent': { const d = s * .55, r2 = s * .8, x = (d * d + s * s - r2 * r2) / (2 * d), y = Math.sqrt(Math.max(0, s * s - x * x)), a = Math.atan2(y, x), bb = Math.atan2(y, x - d); c.beginPath(); c.arc(0, 0, s, -a, a, true); c.arc(d, 0, r2, bb, -bb, false); c.closePath(); c.fill(); break; }
    case 'snowflake': c.lineWidth = Math.max(1.5, s * .16); c.lineCap = 'round'; c.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, ca = Math.cos(a), sa = Math.sin(a); c.moveTo(0, 0); c.lineTo(ca * s, sa * s); const bx = ca * s * .55, by = sa * s * .55; c.moveTo(bx, by); c.lineTo(bx + Math.cos(a + .7) * s * .3, by + Math.sin(a + .7) * s * .3); c.moveTo(bx, by); c.lineTo(bx + Math.cos(a - .7) * s * .3, by + Math.sin(a - .7) * s * .3); } c.stroke(); break;
    case 'flower': for (let i = 0; i < 5; i++) { c.save(); c.rotate(i * TAU / 5); c.beginPath(); c.ellipse(0, -s * .55, s * .38, s * .55, 0, 0, TAU); c.fill(); c.restore(); } c.fillStyle = p.c2; c.beginPath(); c.arc(0, 0, s * .32, 0, TAU); c.fill(); break;
    case 'petal': c.beginPath(); c.ellipse(0, 0, s * .35, s * .7, 0, 0, TAU); c.fill(); break;
    case 'note': c.lineWidth = Math.max(2, s * .14); c.beginPath(); c.ellipse(-s * .25, s * .45, s * .32, s * .24, -.4, 0, TAU); c.fill(); c.beginPath(); c.moveTo(s * .05, s * .4); c.lineTo(s * .05, -s * .7); c.quadraticCurveTo(s * .55, -s * .45, s * .5, -s * .05); c.stroke(); break;
    case 'drop': c.beginPath(); c.moveTo(0, -s); c.bezierCurveTo(s * .7, -s * .1, s * .7, s * .7, 0, s * .7); c.bezierCurveTo(-s * .7, s * .7, -s * .7, -s * .1, 0, -s); c.fill(); c.fillStyle = '#ffffffaa'; c.beginPath(); c.arc(-s * .2, s * .15, s * .16, 0, TAU); c.fill(); break;
    case 'bubble': c.lineWidth = Math.max(1.5, s * .12); c.beginPath(); c.arc(0, 0, s * .7, 0, TAU); c.stroke(); c.fillStyle = '#ffffffcc'; c.beginPath(); c.arc(-s * .25, -s * .25, s * .15, 0, TAU); c.fill(); break;
    case 'circle': c.beginPath(); c.arc(0, 0, s * .5, 0, TAU); c.fill(); break;
    case 'glitter': c.scale(1, .5 + .5 * Math.abs(Math.sin(p.life * .3))); c.beginPath(); c.moveTo(0, -s * .6); c.lineTo(s * .4, 0); c.lineTo(0, s * .6); c.lineTo(-s * .4, 0); c.closePath(); c.fill(); break;
    case 'z': c.font = `900 ${s}px system-ui,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 4; c.strokeStyle = '#fff'; c.strokeText('z', 0, 0); c.fillText('z', 0, 0); break;
    case 'butterfly': { const f = .35 + .65 * Math.abs(Math.sin(p.life * .35)); c.save(); c.scale(f, 1); c.beginPath(); c.ellipse(-s * .45, -s * .25, s * .45, s * .38, -.5, 0, TAU); c.ellipse(s * .45, -s * .25, s * .45, s * .38, .5, 0, TAU); c.fill(); c.fillStyle = p.c2; c.beginPath(); c.ellipse(-s * .35, s * .3, s * .28, s * .24, .4, 0, TAU); c.ellipse(s * .35, s * .3, s * .28, s * .24, -.4, 0, TAU); c.fill(); c.restore(); c.fillStyle = '#7a4fa8'; c.fillRect(-s * .06, -s * .45, s * .12, s * .9); break; }
    case 'puff': c.beginPath(); c.arc(-s * .4, s * .1, s * .4, 0, TAU); c.arc(s * .4, s * .1, s * .4, 0, TAU); c.arc(0, -s * .2, s * .5, 0, TAU); c.fill(); break;
    case 'shard': c.beginPath(); c.moveTo(0, -s); c.lineTo(s * .38, 0); c.lineTo(0, s); c.lineTo(-s * .38, 0); c.closePath(); c.fill(); c.fillStyle = '#ffffffaa'; c.beginPath(); c.moveTo(0, -s); c.lineTo(s * .38, 0); c.lineTo(0, 0); c.closePath(); c.fill(); break;
    case 'ray': c.beginPath(); c.moveTo(0, -s * .08); c.lineTo(s * 1.6, -s * .2); c.lineTo(s * 1.6, s * .2); c.lineTo(0, s * .08); c.closePath(); c.fill(); break;
    case 'ring': c.lineWidth = Math.max(1, 8 * (1 - p.life / p.max)); c.beginPath(); c.arc(0, 0, s, 0, TAU); c.stroke(); break;
    case 'rainbow': ['#ff7b9c', '#ffb347', '#ffe066', '#7be08f', '#6fc2ff', '#b48cff'].forEach((col, i) => { c.strokeStyle = col; c.lineWidth = Math.max(2, s * .07); c.beginPath(); c.arc(0, 0, s * (1 - i * .08), Math.PI, TAU); c.stroke(); }); break;
    case 'glow': { const g = glowSprite(p.c); c.globalAlpha *= .8; c.drawImage(g, -s, -s, s * 2, s * 2); break; }
    case 'swoosh': c.lineWidth = Math.max(2, s * .08); c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, s, -.2, 1.6); c.stroke(); break;
  }
}
/* beam from a to b: head travels, then fades */
function beam(a, bpt, theme, o) {
  o = o || {};
  const th = themeOf(theme);
  const bm = { a, b: bpt, t0: performance.now(), travel: o.travel || 300, hold: o.hold || 260, th, w: o.w || 1, cx: (a.x + bpt.x) / 2, cy: Math.min(a.y, bpt.y) - Math.abs(bpt.x - a.x) * .22 - 20, color: o.color };
  FX.beams.push(bm);
  return sleepRaw(bm.travel);
}
function sleepRaw(ms) { return sleep(ms); }
function qpt(bm, t) { const u = 1 - t; return { x: u * u * bm.a.x + 2 * u * t * bm.cx + t * t * bm.b.x, y: u * u * bm.a.y + 2 * u * t * bm.cy + t * t * bm.b.y }; }
function drawBeam(c, bm, now) {
  const e = now - bm.t0, total = bm.travel + bm.hold;
  if (e > total) return false;
  const head = Math.min(1, e / bm.travel), fade = e > bm.travel ? 1 - (e - bm.travel) / bm.hold : 1;
  const tail = e > bm.travel ? (e - bm.travel) / bm.hold : 0;
  const N = 28; const pts = [];
  for (let i = 0; i <= N; i++) { const t = tail + (head - tail) * i / N; pts.push(qpt(bm, t)); }
  const cols = bm.th.cols;
  const stroke = (w, col, al) => { c.globalAlpha = al * fade; c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.stroke(); };
  stroke(30 * bm.w, bm.color || cols[0], .28); stroke(15 * bm.w, cols[1 % cols.length], .75); stroke(5 * bm.w, '#ffffff', .95);
  c.globalAlpha = 1;
  // spray along the head
  if (head < 1 || Math.random() < .3) {
    const hp = qpt(bm, head);
    for (let k = 0; k < 2; k++) part({ x: hp.x, y: hp.y, vx: rnd(-1.5, 1.5), vy: rnd(-1.5, 1.5), drag: .94, ay: .03, s: rnd(6, 13), max: rnd(26, 44), shape: pick(bm.th.shapes), c: pick(cols) });
    const g = glowSprite(cols[0]); c.globalAlpha = .9 * fade; c.drawImage(g, hp.x - 34, hp.y - 34, 68, 68); c.globalAlpha = 1;
  }
  return true;
}
/* a splashy wave rolling from x0 to x1 */
function drawWave(c, w, now) {
  const t = (now - w.t0) / w.dur; if (t > 1) return false;
  const x = w.x0 + (w.x1 - w.x0) * ease(t), H = w.h * Math.sin(Math.PI * Math.min(1, t * 1.3)), y = w.y;
  const al = t > .8 ? (1 - t) / .2 : 1;
  c.save(); c.globalAlpha = al;
  const g = c.createLinearGradient(0, y - H, 0, y); g.addColorStop(0, '#c8f4ff'); g.addColorStop(.4, '#5cc8f0'); g.addColorStop(1, '#3fa8e8');
  c.fillStyle = g; c.beginPath(); c.moveTo(x - 260, y);
  for (let i = 0; i <= 26; i++) { const xx = x - 260 + i * 10; const k = i / 26; c.lineTo(xx, y - H * Math.pow(k, 1.6) + Math.sin(i * .9 + now * .01) * 4); }
  c.quadraticCurveTo(x + 40, y - H * 1.05, x + 30, y - H * .55);
  c.quadraticCurveTo(x + 10, y - H * .7, x + 6, y - H * .35);
  c.lineTo(x + 40, y); c.closePath(); c.fill();
  c.strokeStyle = '#ffffff'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 120, y - H * .55); c.quadraticCurveTo(x - 20, y - H * 1.02, x + 30, y - H * .55); c.stroke();
  c.restore();
  if (Math.random() < .7) part({ x: x + rnd(-20, 30), y: y - H * rnd(.5, 1), vx: rnd(1, 3), vy: -rnd(1, 3), ay: .15, s: rnd(5, 10), shape: pick(['bubble', 'drop', 'circle']), c: pick(THEME.ocean.cols), max: 40 });
  return true;
}
/* a little grey drizzle cloud over the ponies */
function drawRain(c, r, now) {
  const t = (now - r.t0) / r.dur; if (t > 1) return false;
  const al = Math.min(1, t * 5, (1 - t) * 5);
  c.save(); c.globalAlpha = al * .88; c.translate(r.x, r.y + Math.sin(now * .006) * 4);
  c.fillStyle = r.col || '#aeb4cc';
  const s = r.w / 4;
  c.beginPath(); [[-1.4, .2, .8], [-.5, -.3, 1.05], [.6, -.15, .95], [1.5, .25, .7], [0, .35, .9]].forEach(([x, y, k]) => { c.moveTo(x * s + k * s, y * s); c.arc(x * s, y * s, k * s, 0, TAU); }); c.fill();
  c.fillStyle = '#ffffff55'; c.beginPath(); c.arc(-.6 * s, -.6 * s, s * .35, 0, TAU); c.fill();
  c.strokeStyle = '#5f6580'; c.lineWidth = Math.max(2.5, s * .07); c.lineCap = 'round'; c.beginPath();
  c.moveTo(-s * .5, 0); c.lineTo(-s * .18, s * .06); c.moveTo(s * .5, 0); c.lineTo(s * .18, s * .06);
  c.moveTo(-s * .16, s * .38); c.quadraticCurveTo(0, s * .26, s * .16, s * .38); c.stroke();
  c.restore();
  if (t < .85) for (let k = 0; k < 2; k++) part({ x: r.x + rnd(-r.w * .45, r.w * .45), y: r.y + s * .6, vy: rnd(5, 7), vx: -.3, drag: 1, s: rnd(5, 8), shape: 'drop', c: r.drop || '#8fb8e8', max: Math.max(10, (r.floor - r.y) / 6), rot: 0, vr: 0 });
  return true;
}
/* shields and dodges that stay on the ponies */
function drawAuras(c, now) {
  const b = B;
  b.foes.forEach(f => { // the King's cloud armor while his mini clouds are grumpy
    if (!f.armor || f.happy) return;
    const p = foePt(f), R0 = f.el.querySelector('.fb').offsetWidth * .52;
    for (let i = 0; i < 6; i++) { const a = now * .0012 + i * TAU / 6; c.save(); c.translate(p.x + Math.cos(a) * R0, p.y + Math.sin(a) * R0 * .55); drawShape(c, { shape: 'puff', s: R0 * .2, c: '#e4e0f2', life: 0 }); c.restore(); }
    c.save(); c.globalAlpha = .5; c.strokeStyle = '#b9b0d8'; c.lineWidth = 4; c.setLineDash([10, 12]); c.beginPath(); c.ellipse(p.x, p.y, R0, R0 * .55, 0, 0, TAU); c.stroke(); c.restore();
  });
  if (!b.shield && !b.dodge && !b.prism) return;
  const awake = b.ponies; if (!awake.length) return;
  const r0 = rel(awake[0].canvas, .1, .1), r1 = rel(awake[awake.length - 1].canvas, .95, .98);
  const cx = (r0.x + r1.x) / 2, cy = r1.y, rx = (r1.x - r0.x) / 2 + 16, ry = (r1.y - r0.y) + 10;
  if (b.prism) { // a glassy dome with rainbow bands sliding over it
    const grow = Math.min(1, (now - b.prism.t0) / 400), k = ease(grow) * (1 + Math.sin(now * .004) * .012);
    c.save(); c.translate(cx, cy); c.scale(k, k);
    c.beginPath(); c.ellipse(0, 0, rx + 8, ry + 8, 0, Math.PI, TAU); c.closePath(); c.save(); c.clip();
    c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(-rx - 10, -ry - 10, rx * 2 + 20, ry + 12);
    const off = (now * .06) % 120;
    c.globalAlpha = .26; c.rotate(-.5);
    for (let x = -rx * 2.2 - 120 + off; x < rx * 2.2; x += 20) { c.fillStyle = RB[Math.floor((x + 1000) / 20) % 6]; c.fillRect(x, -ry * 2, 20, ry * 4); }
    c.restore();
    c.lineWidth = 5; RB.forEach((col, i) => { c.strokeStyle = col; c.beginPath(); c.ellipse(0, 0, rx + 8 - i * 3, ry + 8 - i * 3, 0, Math.PI, TAU); c.stroke(); });
    c.restore();
    if (Math.random() < .12) part({ x: cx + rnd(-rx, rx), y: cy - rnd(10, ry), vy: -rnd(.2, .6), drag: 1, shape: 'sparkle', s: rnd(6, 11), c: pick(RB), max: 50 });
  }
  if (b.shield) {
    const pulse = 1 + Math.sin(now * .004) * .015, grow = b.shield.t0 ? Math.min(1, (now - b.shield.t0) / 350) : 1;
    c.save(); c.translate(cx, cy); c.scale(pulse * ease(grow), pulse * ease(grow));
    const crystal = b.shield.kind === 'crystal';
    const g = c.createRadialGradient(0, -ry * .5, ry * .2, 0, -ry * .4, ry * 1.1);
    g.addColorStop(0, crystal ? 'rgba(220,200,255,.08)' : 'rgba(255,255,255,.1)'); g.addColorStop(.8, crystal ? 'rgba(190,160,255,.28)' : 'rgba(200,225,255,.3)'); g.addColorStop(1, crystal ? 'rgba(170,130,255,.5)' : 'rgba(255,255,255,.6)');
    c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, rx, ry, 0, Math.PI, TAU); c.closePath(); c.fill();
    c.lineWidth = 4; c.strokeStyle = crystal ? 'rgba(176,124,255,.8)' : 'rgba(255,255,255,.95)'; c.stroke();
    if (crystal) {
      c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 2; c.beginPath();
      for (let i = 1; i < 6; i++) { const a = Math.PI + i * Math.PI / 6; c.moveTo(0, 0); c.lineTo(Math.cos(a) * rx, Math.sin(a) * ry); }
      c.stroke();
      const sh = (now * .0006) % 1; c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); const sx = -rx + sh * rx * 2; c.moveTo(sx - 20, -ry); c.lineTo(sx + 10, -ry); c.lineTo(sx - 30, 0); c.lineTo(sx - 60, 0); c.closePath(); c.fill();
    } else {
      c.fillStyle = '#ffffff';
      c.beginPath(); for (let i = 0; i <= 12; i++) { const x = -rx + i * rx / 6, r = 22 + Math.sin(i * 1.7 + now * .003) * 4; c.moveTo(x + r, -6); c.arc(x, -6, r, 0, TAU); } c.fill(); c.fillStyle = '#dbe9ff'; c.beginPath(); for (let i = 0; i <= 12; i++) { const x = -rx + i * rx / 6; c.moveTo(x + 10, 6); c.arc(x, 6, 10, 0, TAU); } c.fill();
    }
    for (let i = 0; i < b.shield.n; i++) { c.save(); c.translate(-rx + 26 + i * 34, -ry * .2); drawShape(c, { shape: crystal ? 'shard' : 'puff', s: 14, c: crystal ? '#c9a6ff' : '#ffffff', c2: '#fff', life: 0 }); c.restore(); }
    c.restore();
  }
  if (b.dodge) {
    c.save(); c.translate(cx, cy - ry * .45); c.strokeStyle = 'rgba(127,224,192,.75)'; c.lineCap = 'round';
    for (let i = 0; i < 3; i++) { const a = now * .003 + i * TAU / 3; c.lineWidth = 5; c.beginPath(); c.ellipse(0, 0, rx * .95, ry * .45, 0, a, a + 1.4); c.stroke(); }
    c.restore();
    if (Math.random() < .08) part({ x: cx + rnd(-rx, rx), y: cy - rnd(10, ry), vx: rnd(-1, 1), vy: -rnd(.3, .8), drag: 1, shape: 'butterfly', s: rnd(9, 13), c: pick(THEME.butterfly.cols), c2: '#fff', max: 80, vr: .01 });
  }
}
/* a fat six-band rainbow along a curve (arrows, bridges, the big blast) */
function rbeam(a, bpt, o) {
  o = o || {};
  const lift = o.lift == null ? .3 : o.lift;
  const rb = { a, b: bpt, t0: performance.now(), travel: o.travel || 360, hold: o.hold || 500, w: o.w || 1, arrow: !!o.arrow, cx: o.cx != null ? o.cx : (a.x + bpt.x) / 2, cy: o.cy != null ? o.cy : Math.min(a.y, bpt.y) - Math.abs(bpt.x - a.x) * lift - 30 };
  FX.rbeams.push(rb);
  return sleep(rb.travel);
}
function drawRBeam(c, bm, now) {
  const e = now - bm.t0, total = bm.travel + bm.hold;
  if (e > total) return false;
  const head = ease(Math.min(1, e / bm.travel)), fade = e > bm.travel ? 1 - (e - bm.travel) / bm.hold : 1;
  const tail = bm.arrow && e > bm.travel ? Math.min(1, (e - bm.travel) / bm.hold) : bm.arrow ? Math.max(0, head - .45) : 0;
  const N = 36, pts = [], nrm = [];
  for (let i = 0; i <= N; i++) {
    const t = tail + (head - tail) * i / N, p = qpt(bm, t), q = qpt(bm, Math.min(1, t + .01)), r = qpt(bm, Math.max(0, t - .01));
    const dx = q.x - r.x, dy = q.y - r.y, L = Math.hypot(dx, dy) || 1; pts.push(p); nrm.push({ x: -dy / L, y: dx / L });
  }
  const bw = 9 * bm.w;
  c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
  c.globalAlpha = .35 * fade; c.strokeStyle = '#ffffff'; c.lineWidth = bw * 6 + 18; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.stroke();
  c.globalAlpha = .95 * fade;
  RB.forEach((col, k) => { const o = (k - 2.5) * bw; c.strokeStyle = col; c.lineWidth = bw + 1.2; c.beginPath(); pts.forEach((p, i) => { const x = p.x + nrm[i].x * o, y = p.y + nrm[i].y * o; i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke(); });
  c.globalAlpha = .55 * fade; c.strokeStyle = '#fff'; c.lineWidth = Math.max(2, bw * .5); c.beginPath(); pts.forEach((p, i) => { const x = p.x + nrm[i].x * -bw * 2.2, y = p.y + nrm[i].y * -bw * 2.2; i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke();
  const hp = pts[N], hn = nrm[N];
  if (bm.arrow && e < bm.travel + 80) { // the arrow head
    const dir = Math.atan2(-hn.x, hn.y);
    c.globalAlpha = 1; c.translate(hp.x, hp.y); c.rotate(dir);
    const s = 16 + bw * 2.4;
    c.fillStyle = '#ffffff'; c.strokeStyle = '#9a6bd6'; c.lineWidth = 4; c.beginPath(); c.moveTo(s * 1.2, 0); c.lineTo(-s * .4, -s * .75); c.lineTo(-s * .1, 0); c.lineTo(-s * .4, s * .75); c.closePath(); c.fill(); c.stroke();
    c.setTransform(B.dpr, 0, 0, B.dpr, 0, 0);
  }
  c.restore();
  if (head < 1 || Math.random() < .35) {
    for (let k = 0; k < (bm.w > 1.5 ? 4 : 2); k++) part({ x: hp.x + rnd(-bw * 2, bw * 2), y: hp.y + rnd(-bw * 2, bw * 2), vx: rnd(-2, 2), vy: rnd(-2, 2), drag: .94, s: rnd(6, 14), max: rnd(26, 46), shape: pick(['sparkle', 'star', 'circle']), c: pick(RB) });
    const g = glowSprite('#ffffff'); c.globalAlpha = .9 * fade; c.drawImage(g, hp.x - 40 * bm.w, hp.y - 40 * bm.w, 80 * bm.w, 80 * bm.w); c.globalAlpha = 1;
  }
  return true;
}
/* the glowing rainbow ball the team's magic gathers into */
function drawOrb(c, o, now) {
  const t = (now - o.t0) / o.dur; if (t > 1) return false; if (t < 0) return true;
  const grow = ease(Math.min(1, t * 2.2)), fade = t > .8 ? (1 - t) / .2 : 1, R0 = o.r * grow * (1 + Math.sin(now * .02) * .05);
  c.save(); c.globalAlpha = fade;
  c.drawImage(glowSprite('#ffffff'), o.x - R0 * 2.4, o.y - R0 * 2.4, R0 * 4.8, R0 * 4.8);
  RB.forEach((col, k) => { c.fillStyle = col; c.beginPath(); c.arc(o.x, o.y, R0 * (1 - k * .13), 0, TAU); c.fill(); });
  c.fillStyle = '#ffffff'; c.beginPath(); c.arc(o.x, o.y, R0 * .25, 0, TAU); c.fill();
  c.strokeStyle = '#ffffff'; c.lineWidth = 4; c.globalAlpha = fade * .8;
  for (let i = 0; i < 8; i++) { const a = now * .004 + i * TAU / 8; c.beginPath(); c.moveTo(o.x + Math.cos(a) * R0 * 1.15, o.y + Math.sin(a) * R0 * 1.15); c.lineTo(o.x + Math.cos(a) * R0 * 1.6, o.y + Math.sin(a) * R0 * 1.6); c.stroke(); }
  c.restore();
  return true;
}
/* a screen-filling rainbow sweep */
function drawSweep(c, s, now) {
  const t = (now - s.t0) / s.dur; if (t > 1) return false;
  const W = B.W, H = B.H, band = Math.max(W, H) * .13;
  const x0 = -W * .8 + t * W * 2.4;
  c.save(); c.globalAlpha = .62 * Math.min(1, t * 5, (1 - t) * 4);
  c.translate(x0, H / 2); c.rotate(-.42);
  RB.forEach((col, k) => { c.fillStyle = col; c.fillRect(-band * 3 + k * band, -H * 1.2, band + 1, H * 2.4); });
  c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(-band * 3 - 16, -H * 1.2, 16, H * 2.4); c.fillRect(band * 3, -H * 1.2, 16, H * 2.4);
  c.restore();
  if (Math.random() < .9) part({ x: x0 + rnd(-band * 2, band * 2), y: rnd(0, H), vx: rnd(1, 4), vy: rnd(-1, 1), drag: .97, s: rnd(8, 16), max: rnd(30, 50), shape: pick(['sparkle', 'star', 'heart']), c: pick(RB) });
  return true;
}

/* ================================================================ the timing tap */
/* returns { mult, grade }. grades: perfect 2x, great 1.5x, good 1.2x, miss 1x */
function timing() {
  const b = B, T = b.T;
  return new Promise(res => {
    const el = $('#btTiming', ROOT);
    el.innerHTML = `<div class="bt-tm"><div class="trk"><div class="zone"><i class="core"></i></div><div class="st">${BIGSTAR}</div></div><div class="hint">${IC.hand()}</div></div>`;
    el.classList.add('on');
    const trk = $('.trk', el), star = $('.st', el), zone = $('.zone', el);
    const tm = { t0: performance.now(), pass: T.pass, T, trk, star, zone, done: false, pos: 0, c: .5, w: T.win };
    tm.finish = (tapped) => {
      if (tm.done) return; tm.done = true;
      el.onpointerdown = null;
      const d = Math.abs(tm.pos - tm.c), half = tm.w / 2;
      const grade = !tapped ? 'miss' : d <= Math.max(.022, half * .34) ? 'perfect' : d <= half + .015 ? 'great' : d <= half + .075 ? 'good' : 'miss';
      const mid = rel(zone, .5, .5), at = { x: mid.x, y: mid.y - 74 };
      b.combo = grade === 'perfect' ? b.combo + 1 : 0;
      let mult = { perfect: 2, great: 1.5, good: 1.2, miss: 1 }[grade];
      if (grade === 'perfect') {
        mult += Math.min(.3, .1 * (b.combo - 1));
        zone.classList.add('hit', 'perf'); US.sfx('sparkle');
        burst(mid, 'rainbow', 36, { g: 0, max: 9 }); burst(mid, 'star', 16, { g: 0 });
        part({ x: mid.x, y: mid.y, shape: 'rainbow', s: 40, grow: 4, max: 30, c: '#fff', vr: 0, rot: 0, fadeIn: 2 });
        FX.flash = { x: mid.x, y: mid.y, t0: performance.now(), dur: 500 };
        floatText('PERFECT!', at, 'perfect', 1200);
        if (b.combo >= 2) setTimeout(() => { if (alive(b)) floatText('Combo ×' + b.combo + '!', { x: mid.x, y: mid.y - 10 }, 'good', 1100); }, 260);
      } else if (grade === 'great') { zone.classList.add('hit'); US.sfx('chime'); burst(mid, 'star', 20, { g: 0 }); floatText('Great!', at, 'good', 900); }
      else if (grade === 'good') { US.sfx('pop'); burst(mid, 'star', 8, { g: 0, max: 4 }); floatText('Good!', at, 'soft', 800); }
      else { US.sfx('boop'); zone.classList.add('miss'); floatText(tapped ? 'Oops!' : 'Too slow!', at, 'soft', 800); }
      const gain = { perfect: 10 + Math.min(6, 2 * (b.combo - 1)), great: 5, good: 2, miss: 0 }[grade];
      updateRainbow();
      b.lastGrade = grade;
      setTimeout(() => { el.classList.remove('on'); el.innerHTML = ''; b.tm = null; res({ mult, grade, gain }); }, grade === 'perfect' ? 560 : 340);
    };
    el.onpointerdown = e => { e.preventDefault(); tm.finish(true); };
    b.tm = tm;
  });
}

/* ================================================================ turns */
async function runBattle(b) {
  b.foes.forEach(updateFoeUI);
  b.foes.forEach((f, i) => f.el.animate([{ transform: 'translateX(120%) scale(.6)', opacity: 0 }, { transform: 'translateX(-6%) scale(1.05)', opacity: 1, offset: .7 }, { transform: 'none', opacity: 1 }], { duration: 700, delay: i * 160, easing: 'ease-out', fill: 'backwards' }));
  b.ponies.forEach((P, i) => P.el.animate([{ transform: 'translateX(-120%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 600, delay: 200 + i * 120, easing: 'cubic-bezier(.34,1.56,.64,1)', fill: 'backwards' }));
  US.sfx('whoosh');
  const f0 = b.foes[0];
  US.say(f0.F.boss ? 'Oh no! The Grumbletron Cloud King is SO grumpy! Let\'s cheer him up!' : b.foes.length > 1 ? 'They are grumpy! Let\'s cheer them up!' : `${f0.F.name} is grumpy! Let's cheer it up!`);
  await sleep(f0.F.boss ? 2600 : 1800);
  for (;;) {
    b.round++;
    let first = true;
    for (const P of b.ponies) {
      if (!alive(b)) throw ABORT;
      if (P.nap) continue;
      if (!liveFoes().length) break;
      await ponyTurn(P, first); first = false;
      if (!alive(b)) throw ABORT;
      if (!liveFoes().length) break;
    }
    if (!liveFoes().length) { await sleep(500); return win(b); }
    for (const f of b.foes.slice()) {
      if (f.happy || f.bornR === b.round) continue;
      await foeTurn(f);
      if (!alive(b)) throw ABORT;
      if (b.ponies.every(P => P.nap)) { await sleep(700); return tryAgain(b); }
      if (!liveFoes().length) { await sleep(500); return win(b); }
    }
  }
}
const RBK = ['rainbow', 'prism', 'bridge'];
const COOL = { power: 1, hug: 1, prism: 3, bridge: 3 };
function movesFor(P) {
  const b = B, pw = US.powers.get(P.pony.power), lv = P.lv;
  const list = [];
  if (b.rainbow >= 100) list.push({ key: 'blast', name: 'Rainbow Blast', short: 'BLAST!', type: 'blast', pw });
  list.push({ key: 'shot', name: 'Sparkle Shot', short: 'Sparkle', type: 'attack', basic: true, power: 0, pw });
  list.push({ key: 'rainbow', name: 'Rainbow Shooter', short: 'Rainbow', type: 'attack', basic: true, rbw: true, reach: true, power: 0, pw, tpw: RPW(), cool: 1 });
  const bm = pw.battleMove;
  list.push(Object.assign({ key: 'power', short: bm.name }, bm, { pw, cool: bm.type === 'attack' || bm.type === 'multi' ? 1 : 2 }));
  list.push({ key: 'hug', name: 'Cheer Hug', short: 'Hug', type: 'hug', power: 0, pw, cool: 1 });
  if (lv >= 2) list.push({ key: 'prism', name: 'Prism Shield', short: 'Prism', type: 'prism', pw, cool: 3 });
  if (lv >= 4 && b.ponies.some(Q => Q !== P && !Q.nap)) list.push({ key: 'bridge', name: 'Rainbow Bridge', short: 'Bridge', type: 'bridge', pw, cool: 3 });
  return list;
}
function moveIcon(m) {
  if (m.key === 'blast') return RIC.blast();
  if (m.key === 'shot') return IC.sparkle(m.pw.color);
  if (m.key === 'rainbow') return RIC.shooter();
  if (m.key === 'hug') return IC.hug();
  if (m.key === 'prism') return RIC.prism();
  if (m.key === 'bridge') return RIC.bridge();
  return US.emblem(m.pw.emblem || m.pw.id, 48);
}
function moveGrad(m) {
  const c = m.pw.color;
  return { blast: ['#ff9ac4', '#b48cff', '#6f5bd6'], rainbow: ['#ffe066', '#b496ff', '#8a6bd6'], shot: ['#ffe27a', '#ffb52e', '#db8b10'], hug: ['#ff9ac4', '#ff6f9f', '#d84a7a'], prism: ['#d9c8ff', '#9a7bff', '#6f52d6'], bridge: ['#9fe8ff', '#4fb8f0', '#2d86c4'] }[m.key] || [mix(c, '#ffffff', .2), c, mix(c, '#000000', .25)];
}
const targets = m => m.type === 'attack' || m.type === 'multi' || m.type === 'status' || m.type === 'bridge';
const canReach = m => m.reach || m.type === 'bridge' || m.type === 'blast' || m.type === 'multi' || m.id === 'splashWave' || m.effect === 'freeze' || m.effect === 'sleep';
const guards = m => m.type === 'shield' || m.type === 'dodge' || m.type === 'prism';
function applyHints(cur) {
  const b = B; if (!b || !cur) return;
  const t = b.foes[b.target] && !b.foes[b.target].happy ? b.foes[b.target] : null;
  const danger = b.foes.some(f => f.charge && !f.happy);
  cur.btns.forEach(btn => {
    const m = cur.moves.find(x => x.key === btn.dataset.k); if (!m) return;
    let badge = '', far = false;
    if (t && targets(m)) {
      if (t.high && !canReach(m)) far = true;
      else if (m.type !== 'bridge') { const pw = m.tpw || m.pw; badge = isWeak(t, pw) ? 'up' : isRes(t, pw) ? 'down' : ''; }
    }
    btn.classList.toggle('far', far);
    btn.classList.toggle('reach', !!(t && t.high && targets(m) && canReach(m)));
    btn.classList.toggle('guard', danger && guards(m));
    const bd = btn.querySelector('.bdg');
    const want = far ? 'far' : badge;
    if (bd.dataset.v !== want) { bd.dataset.v = want; bd.innerHTML = want === 'up' ? '×2' : want === 'down' ? '½' : want === 'far' ? ROLE_IC.float : ''; bd.className = 'bdg ' + want; }
  });
}
function ponyTurn(P, first) {
  const b = B;
  Object.keys(P.cd).forEach(k => { if (P.cd[k] > 0) P.cd[k]--; });
  b.ponies.forEach(x => x.el.classList.toggle('turn', x === P));
  const mv = $('#btMoves', ROOT), row = $('#btMrow', ROOT);
  const moves = movesFor(P);
  const c = P.pony.body && /^#/.test(P.pony.body) ? P.pony.body : '#ffd0e6';
  row.className = 'bt-mrow' + (moves.length > 4 ? ' many' : '') + (moves.length > 5 ? ' lots' : '');
  row.innerHTML = `<div class="who"><div style="background:${c}">${US.pony.svg(P.pony, { view: 'head', size: 92, aura: false, shadow: false })}</div></div>` +
    moves.map(m => { const g = moveGrad(m), cd = P.cd[m.key] || 0; return `<button class="bt-move${m.key === 'blast' ? ' blast' : RBK.includes(m.key) ? ' rb' : ''}${cd ? ' cd' : ''}" data-k="${m.key}" style="--c1:${g[0]};--c2:${g[1]};--c3:${g[2]}" aria-label="${esc(m.name)}" data-quiet><span class="ic">${moveIcon(m)}</span><span class="nm">${esc(m.short)}</span><b class="bdg"></b>${cd ? `<b class="cdn">${cd}</b>` : ''}</button>`; }).join('');
  mv.classList.remove('hide', 'wait');
  const btns = Array.from(row.querySelectorAll('.bt-move'));
  b.cur = { P, moves, btns }; applyHints(b.cur); updateHints();
  const danger = b.foes.some(f => f.charge && !f.happy);
  const rbNew = moves[0].key === 'blast' && !b.rbSaid; if (rbNew) b.rbSaid = true;
  US.say(rbNew ? 'Rainbow power is ready! Tap the rainbow!' : danger && moves.some(guards) ? `${P.pony.name}, use a shield!` : first ? 'Your turn!' : `${P.pony.name}'s turn!`);
  return new Promise(res => {
    b.resolveMove = res;
    btns.forEach(btn => btn.onclick = () => {
      if (!alive(b) || b.busy) return;
      const m = moves.find(x => x.key === btn.dataset.k);
      if (P.cd[m.key] > 0) { US.sfx('boop'); squash(btn, .3); US.say(P.cd[m.key] === 1 ? 'That one is resting. Wait one turn!' : `That one is resting. Wait ${P.cd[m.key]} turns!`); return; }
      b.busy = true; US.sfx('tap');
      mv.classList.add('wait');
      if (m.cool) P.cd[m.key] = m.cool + 1;
      btn.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }], { duration: 300, easing: 'ease-out' });
      doMove(P, m).catch(e => { if (e !== ABORT) console.error(e); }).then(() => { b.busy = false; b.cur = null; if (alive(b)) { mv.classList.add('hide'); P.el.classList.remove('turn'); } res(m); });
    });
  });
}
/* how much cheer one hit does, after weak / resist / armor */
function hitAmt(f, base, pw, o) {
  o = o || {};
  let amt = base, sup = false, res = false;
  if (!o.pure) {
    if (isWeak(f, pw)) { amt *= 2; sup = true; } else if (isRes(f, pw)) { amt *= .5; res = true; }
    if (f.armor) amt *= .5;
  }
  return { amt, sup, res, arm: !o.pure && !!f.armor };
}
function knockDown(f, how) {
  if (!f.high || f.happy) return;
  f.high = false; f.downT = 2; f.upT = 0;
  updateFoeUI(f);
  floatText(how === 'sleep' ? 'Floating down...' : 'Down you come!', foePt(f, .02), 'good', 1100);
  const p = rel(f.el.querySelector('.fb'), .5, 1);
  for (let i = 0; i < 12; i++) part({ x: p.x + rnd(-50, 50), y: p.y, vx: rnd(-3, 3), vy: -rnd(.5, 2), ay: .08, shape: 'puff', s: rnd(10, 18), c: '#ffffff', max: 40 });
}
async function tooHigh(f, from, pw) {
  await beam(from, { x: foePt(f).x - 40, y: foePt(f, 1.1).y }, pw.id, { w: .7, travel: 300, hold: 200 });
  f.el.querySelector('.fb').animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-14%)' }, { transform: 'translateY(0)' }], { duration: 600, easing: 'ease-out' });
  floatText('Too high!', foePt(f, .1), 'soft', 1200);
  US.say('Too high! Try the Rainbow Shooter, stars, snow or a splash!');
  US.sfx('boop');
  await sleep(700);
}
async function doMove(P, m) {
  const b = B, pw = m.pw;
  newMove(m.type === 'bridge' ? 'bridge' : 'normal');
  if (m.type === 'blast') return rainbowBlast();
  let bonus = 1, gain = 0;
  if (!guards(m)) { await sleep(120); US.say('Tap the star!'); const r = await timing(); if (!alive(b)) throw ABORT; bonus = r.mult; gain = r.gain; }
  stretchCast(P); US.sfx('magic');
  const horn = hornPt(P);
  burst(horn, pw.id, 10, { max: 4, g: 0 });
  await sleep(220);
  let landed = false;
  const say = (h) => { if (h.arm) { floatText('Cloud armor!', foePt(h.f, .3), 'soft', 1100); US.say('His cloud armor! Cheer up the little clouds first!'); } else if (h.res) floatText('Not much...', foePt(h.f, .3), 'soft', 1000); };
  if (targets(m)) {
    const f = targetFoe(); if (!f) return;
    if (f.high && !canReach(m)) { await tooHigh(f, horn, pw); addRainbow(gain); return; }
  }
  if (m.type === 'attack') {
    const f = targetFoe(); if (!f) return;
    const tp = m.tpw || pw, h = hitAmt(f, (m.basic ? (m.rbw ? 5 : 4) : 2 + 1.6 * m.power) * P.mag * bonus, tp); h.f = f;
    const to = foePt(f);
    if (m.rbw) {
      US.sfx('whoosh'); gain += 3;
      await rbeam(horn, to, { w: .75, travel: 340, hold: 420, lift: .2 });
      knockDown(f);
      for (let i = 0; i < 2; i++) part({ x: to.x, y: to.y + 20, rot: 0, vr: 0, shape: 'rainbow', s: 26 + i * 14, grow: 3, max: 30, c: '#fff', fadeIn: 2 });
    } else if (m.id === 'splashWave') {
      const fl = rel(f.el.querySelector('.fb'), .5, .95);
      FX.waves.push({ x0: Math.min(horn.x, to.x - 380), x1: to.x + 50, y: f.high ? fl.y + f.el.offsetWidth * .3 : fl.y, h: Math.max(90, f.el.offsetWidth * (f.high ? 1 : .7)), t0: performance.now(), dur: 900 });
      US.sfx('whoosh'); await sleep(640); knockDown(f);
    } else {
      await beam(horn, to, pw.id, { w: m.basic ? .8 : 1.25, travel: m.basic ? 260 : 340, hold: m.basic ? 220 : 380 });
    }
    if (m.id === 'sunFlare') { FX.flash = { x: to.x, y: to.y, t0: performance.now(), dur: 700 }; for (let i = 0; i < 14; i++) part({ x: to.x, y: to.y, rot: i * TAU / 14, vr: .01, shape: 'ray', s: 10, grow: 2.6, max: 30, c: i % 2 ? '#ffc24d' : '#fff1a6' }); }
    if (m.id === 'rainbowBurst') { for (let i = 0; i < 3; i++) part({ x: to.x, y: to.y + 30, rot: 0, vr: 0, shape: 'rainbow', s: 30 + i * 12, grow: 3.5, max: 34 + i * 6, c: '#fff', fadeIn: 2 }); }
    say(h); landed = true;
    await cheer(f, h.amt, tp, { sup: h.sup, big: !m.basic || m.rbw });
    if (m.push && !f.happy) {
      f.el.querySelector('.fb').animate([{ transform: 'translateX(0)' }, { transform: 'translateX(18%) rotate(8deg)' }, { transform: 'translateX(0)' }], { duration: 700, easing: 'ease-out' });
      if (Math.random() < .5) { f.skip = 1; floatText('Splash!', foePt(f, .1), 'soft'); }
    }
  } else if (m.type === 'multi') {
    const hits = m.hits || 3;
    for (let h = 0; h < hits; h++) {
      const f = targetFoe(); if (!f) break;
      const to = foePt(f);
      const sx = to.x + rnd(-90, 30), sy = -20;
      const steps = 14; const dx = (to.x - sx) / steps, dy = (to.y - sy) / steps;
      const comet = part({ x: sx, y: sy, vx: dx, vy: dy, drag: 1, shape: 'star', s: 26, c: '#ffd84d', max: steps, vr: .25, fadeIn: 1 });
      for (let k = 0; k < 6; k++) setTimeout(() => { if (comet.life < comet.max) part({ x: comet.x, y: comet.y, vx: rnd(-.5, .5), vy: rnd(-.5, .5), shape: 'sparkle', s: rnd(6, 12), c: pick(THEME.star.cols), max: 28 }); }, k * 35);
      US.sfx('pop');
      await sleep(steps * 16.7 + 20);
      if (h === 0) knockDown(f);
      const hh = hitAmt(f, (1.6 + m.power) * P.mag * bonus, pw); hh.f = f; if (h === 0) say(hh);
      landed = true;
      await cheer(f, hh.amt, pw, { sup: hh.sup, quick: h < hits - 1 });
      await sleep(120);
    }
  } else if (m.type === 'status') {
    const f = targetFoe(); if (!f) return;
    const to = foePt(f);
    if (m.effect === 'dance') {
      for (let i = 0; i < 10; i++) setTimeout(() => part({ x: horn.x, y: horn.y, vx: (to.x - horn.x) / 40 + rnd(-1, 1), vy: (to.y - horn.y) / 40 - rnd(2, 4), ay: .1, drag: 1, shape: 'note', s: rnd(16, 24), c: pick(THEME.music.cols), max: 44, vr: .05 }), i * 50);
      await sleep(700);
    } else await beam(horn, to, pw.id, { w: 1.1, travel: 380, hold: 360, color: m.effect === 'sleep' ? '#e8e4ff' : '#dff4ff' });
    const h = hitAmt(f, 2 * P.mag * bonus, pw); h.f = f; say(h); landed = true;
    await cheer(f, h.amt, pw, { sup: h.sup });
    if (!f.happy) {
      const long = bonus >= 1.5;
      if (f.charge) { f.charge = 0; floatText('Fizzle!', foePt(f, .3), 'good', 1200); US.say('Fizzle! No big grumble!'); }
      if (m.effect === 'sleep') { f.sleep = long ? 3 : 2; floatText('Sleepy!', foePt(f, .05), 'soft'); for (let i = 0; i < 6; i++) part({ x: to.x + rnd(-40, 40), y: to.y - 30, vy: -1, drag: 1, shape: 'crescent', s: rnd(10, 16), c: pick(THEME.moon.cols), max: 50 }); knockDown(f, 'sleep'); }
      if (m.effect === 'freeze') { f.freeze = long ? 2 : 1; floatText('Chilly!', foePt(f, .05), 'soft'); for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; part({ x: to.x + Math.cos(a) * 80, y: to.y + Math.sin(a) * 60, vx: -Math.sin(a) * 2, vy: Math.cos(a) * 1.5, drag: .97, shape: 'snowflake', s: rnd(9, 15), c: '#fff', max: 50 }); } knockDown(f); }
      if (m.effect === 'dance') { f.dance = long ? 2 : 1; floatText('Dance!', foePt(f, .05), 'soft'); }
      updateFoeUI(f);
    }
  } else if (m.type === 'bridge') {
    const f = targetFoe(); if (!f) return;
    const mates = b.ponies.filter(Q => Q !== P && !Q.nap);
    const Q = mates.find(x => advOf(x, f) === 'up') || mates.find(x => x.pony.power !== P.pony.power) || mates[0];
    const qpw = US.powers.get(Q.pony.power);
    stretchCast(Q);
    [P, Q].forEach((X, i) => X.el.querySelector('.pb').animate([{ transform: 'none' }, { transform: 'translateY(-22%) scale(1.05)' }, { transform: 'none' }], { duration: 700, delay: i * 120, easing: 'ease-out' }));
    floatText('Rainbow Bridge!', { x: (ponyPt(P).x + ponyPt(Q).x) / 2, y: ponyPt(P, 0).y - 20 }, 'perfect', 1400);
    US.say(`${P.pony.name} and ${Q.pony.name}! Rainbow bridge!`);
    const a1 = hornPt(P), a2 = hornPt(Q), to = foePt(f);
    beam(a2, a1, qpw.id, { w: .7, travel: 260, hold: 500 });
    await sleep(240);
    US.sfx('sparkle');
    await rbeam({ x: (a1.x + a2.x) / 2, y: Math.min(a1.y, a2.y) }, to, { w: 1.15, travel: 520, hold: 700, lift: .55 });
    knockDown(f);
    for (const [X, xp] of [[P, pw], [Q, qpw]]) {
      if (f.happy) break;
      const h = hitAmt(f, 4.5 * X.mag * bonus, xp); h.f = f; say(h); landed = true;
      burst(to, xp.id, 18);
      await cheer(f, h.amt, xp, { sup: h.sup, big: true });
      await sleep(260);
    }
  } else if (m.type === 'heal') {
    const amt = (3 + 2 * m.power) * P.mag * bonus;
    const th = pw.id === 'heart' ? 'heart' : 'flower';
    for (const Q of b.ponies) healFx(Q, th);
    await sleep(600);
    b.ponies.forEach(Q => heal(Q, amt));
    floatText(pw.id === 'heart' ? 'Hugs!' : 'All better!', { x: ponyPt(b.ponies[Math.floor(b.ponies.length / 2)], .1).x, y: ponyPt(b.ponies[0], 0).y }, 'good');
    if (m.cheer) { await sleep(300); for (const f of liveFoes()) { const p = foePt(f); for (let i = 0; i < 6; i++) part({ x: p.x + rnd(-40, 40), y: p.y + 40, vy: -rnd(1, 2), drag: 1, shape: 'heart', s: rnd(10, 16), c: pick(THEME.heart.cols), max: 50 }); cheer(f, 1.5 * P.mag, pw, { quick: true, quiet: true }); } await sleep(500); }
  } else if (m.type === 'shield') {
    b.shield = { n: Math.max(1, m.power), kind: pw.id === 'crystal' ? 'crystal' : 'cloud', t0: performance.now() };
    US.sfx('chime');
    const mid = ponyPt(b.ponies[Math.floor(b.ponies.length / 2)], .3);
    burst(mid, pw.id, 26, { g: 0 });
    floatText(pw.id === 'crystal' ? 'Crystal Wall!' : 'Cloud Cushion!', { x: mid.x, y: mid.y - 40 }, 'good');
    await sleep(900);
  } else if (m.type === 'prism') {
    b.prism = { t0: performance.now() };
    US.sfx('chime');
    const mid = ponyPt(b.ponies[Math.floor(b.ponies.length / 2)], .3);
    burst(mid, 'rainbow', 34, { g: 0 });
    floatText('Prism Shield!', { x: mid.x, y: mid.y - 40 }, 'perfect', 1300);
    US.say('Prism shield! It bounces grumpy rain back as a rainbow!');
    await sleep(900);
  } else if (m.type === 'dodge') {
    b.dodge = 1; US.sfx('whee');
    b.ponies.forEach(Q => { const p = ponyPt(Q, .5); for (let i = 0; i < 5; i++) part({ x: p.x + rnd(-40, 40), y: p.y + rnd(-30, 30), shape: 'swoosh', s: rnd(20, 40), c: '#9ff0cf', max: 40, vr: .15 }); for (let i = 0; i < 3; i++) part({ x: p.x, y: p.y, vx: rnd(-2, 2), vy: -rnd(1, 3), drag: .98, shape: 'butterfly', s: 12, c: pick(THEME.butterfly.cols), c2: '#fff', max: 70 }); });
    floatText('Breezy!', ponyPt(b.ponies[0], .1), 'good');
    await sleep(900);
  } else if (m.type === 'hug') {
    const Q = b.ponies.slice().sort((x, y) => (x.nap ? -1 : 0) - (y.nap ? -1 : 0) || x.sp / x.max - y.sp / y.max)[0];
    if (Q !== P) {
      const a = ponyPt(P), c2 = ponyPt(Q);
      P.el.animate([{ transform: 'none' }, { transform: `translate(${(c2.x - a.x) * .5}px, -20%)` }, { transform: `translate(${(c2.x - a.x) * .75}px, 0)` }, { transform: 'none' }], { duration: 800, easing: 'ease-in-out' });
      await sleep(400);
    }
    healFx(Q, 'heart', 18);
    const p = ponyPt(Q, .3); part({ x: p.x, y: p.y, shape: 'heart', s: 20, grow: 1.6, max: 34, c: '#ff6f9f', vr: 0, rot: 0 });
    await sleep(420);
    heal(Q, (5 + 1.5 * P.lv) * bonus);
    floatText('Hug!', { x: p.x, y: p.y - 30 }, 'good');
    await sleep(300);
  }
  addRainbow(gain + (landed ? 3 : 0));
  await sleep(350);
}

/* ================================================================ RAINBOW BLAST */
async function rainbowBlast() {
  newMove('blast');
  const b = B, rpw = US.powers.get('rainbow') || { id: 'rainbow' };
  b.rainbow = 0; b.combo = 0; b.rbSaid = false; updateRainbow(); saveRainbow();
  const team = b.ponies.filter(P => !P.nap).length ? b.ponies.filter(P => !P.nap) : b.ponies;
  US.say('RAINBOW BLAST!'); US.sfx('unlock');
  FX.dim = { t0: performance.now(), dur: 4300 };
  const c0 = ponyPt(team[0], 0), c1 = ponyPt(team[team.length - 1], 0);
  const G = { x: (c0.x + c1.x) / 2 + 20, y: Math.max(70, Math.min(c0.y, c1.y) - 70) };
  floatText('RAINBOW BLAST!', { x: b.W / 2, y: b.H * .38 }, 'perfect blast', 2200);
  // the team lines up and jumps
  team.forEach((P, i) => {
    stretchCast(P, 3600);
    P.el.querySelector('.pb').animate([{ transform: 'none' }, { transform: 'translateY(-16%) scale(1.06)', offset: .2 }, { transform: 'translateY(-12%) scale(1.04)', offset: .85 }, { transform: 'none' }], { duration: 3000, delay: i * 90, easing: 'ease-in-out' });
  });
  await sleep(380);
  // each horn beams its own colour to the gathering orb
  team.forEach(P => beam(hornPt(P), G, P.pony.power, { w: 1.1, travel: 460, hold: 1100 }));
  FX.orb = { x: G.x, y: G.y, r: clamp(b.W * .05, 34, 60), t0: performance.now() + 300, dur: 2100 };
  US.sfx('magic');
  for (let k = 0; k < 10; k++) {
    await sleep(80);
    part({ x: G.x, y: G.y, shape: 'glow', s: 30 + k * 7, grow: 1, max: 30, c: RB[k % 6], vr: 0 });
    for (let i = 0; i < 6; i++) { const a = rnd(0, TAU), r = rnd(60, 130); part({ x: G.x + Math.cos(a) * r, y: G.y + Math.sin(a) * r, vx: -Math.cos(a) * r / 22, vy: -Math.sin(a) * r / 22, drag: 1, shape: pick(['sparkle', 'star']), s: rnd(7, 13), c: pick(RB), max: 22 }); }
  }
  part({ x: G.x, y: G.y, shape: 'ring', s: 20, grow: 9, max: 30, c: '#ffffff', vr: 0 });
  // the giant arcing rainbow
  const live = liveFoes();
  const fx = live.reduce((s, f) => s + foePt(f).x, 0) / live.length, fy = live.reduce((s, f) => s + foePt(f).y, 0) / live.length;
  US.sfx('sparkle');
  setTimeout(() => { if (alive(b)) FX.sweep = { t0: performance.now(), dur: 1500 }; }, 200);
  await rbeam(G, { x: fx, y: fy }, { w: 2.6, travel: 560, hold: 1500, lift: .5 });
  shake(7);
  FX.flash = { x: fx, y: fy, t0: performance.now(), dur: 900 };
  const pg = toPage({ x: fx, y: fy });
  US.celebrate('big', { x: pg.x, y: pg.y, colors: RB });
  const amt = 10 * avgMag() * (1 + .15 * team.length);
  for (const f of live) {
    if (f.charge) { f.charge = 0; updateFoeUI(f); floatText('Fizzle!', foePt(f, .3), 'good', 1200); }
    const p = foePt(f);
    for (let i = 0; i < 3; i++) part({ x: p.x, y: p.y + 30, rot: 0, vr: 0, shape: 'rainbow', s: 34 + i * 16, grow: 4, max: 36 + i * 6, c: '#fff', fadeIn: 2 });
    burst(p, 'rainbow', 30, { max: 10 });
    knockDown(f);
  }
  await sleep(200);
  await Promise.all(live.map(f => cheer(f, amt, rpw, { big: true, blast: true })));
  await sleep(900);
}
function saveRainbow() { try { BS().rainbow = B.rainbow; US.save(); } catch (e) { /* keep playing */ } }

function healFx(Q, th, n) {
  const r = rel(Q.canvas, .5, .9);
  for (let i = 0; i < (n || 14); i++) part({ x: r.x + rnd(-Q.canvas.clientWidth * .3, Q.canvas.clientWidth * .3), y: r.y - rnd(0, 20), vy: -rnd(1.2, 2.6), vx: rnd(-.4, .4), drag: .99, shape: pick(themeOf(th).shapes), c: pick(themeOf(th).cols), c2: '#ffe066', s: rnd(10, 18), max: rnd(50, 80), vr: rnd(-.04, .04) });
  part({ x: r.x, y: r.y - Q.canvas.clientHeight * .35, shape: 'glow', s: Q.canvas.clientWidth * .5, grow: 1, max: 40, c: th === 'heart' ? '#ff8fc8' : '#9ff0a8', vr: 0 });
  US.sfx('chime');
}
function heal(Q, amt) {
  amt = Math.max(1, Math.round(amt));
  const wasNap = Q.nap;
  Q.sp = Math.min(Q.max, Math.max(0, Q.sp) + amt);
  if (wasNap && Q.sp > 0) { Q.nap = false; floatText('Awake!', ponyPt(Q, .05), 'good'); US.hop(Q.el.querySelector('.pb')); }
  updatePonyUI(Q);
  squash(Q.el.querySelector('.pb'), -.6);
}
function newMove(kind) { const b = B; if (!b) return; b.mv = (b.mv || 0) + 1; b.mvKind = kind; }
/* add happiness to a foe, with all the sparkle */
async function cheer(f, amt, pw, o) {
  o = o || {};
  const b = B; if (f.happy) return;
  const to = foePt(f);
  // never befriended in one go: each move may fill only part of the meter
  const k = b.mvKind === 'blast' ? (f.F.boss ? .25 : .6) : b.mvKind === 'bridge' ? (f.F.boss ? .2 : .45) : (f.F.boss ? .15 : .35);
  if (f.mvId !== b.mv) { f.mvId = b.mv; f.mvSum = 0; }
  amt = Math.max(0, Math.min(amt, f.max * k - f.mvSum)); f.mvSum += amt;
  f.hp = Math.min(f.max, f.hp + amt);
  // the King changes before he can be cheered all the way
  if (f.F.boss && f.phase === 1 && f.hp >= f.max * .5) f.hp = Math.min(f.hp, f.max * .52);
  if (f.F.boss && f.phase === 2 && b.tier >= 2 && f.hp >= f.max * .75) f.hp = Math.min(f.hp, f.max * .77);
  burst(to, pw.id, o.big ? 34 : o.quick ? 12 : 22, { max: o.big ? 9 : 6 });
  squash(f.el.querySelector('.sq'), o.big ? 1.1 : .8);
  if (!o.quiet) { US.sfx(o.big ? 'sparkle' : 'pop'); shake(o.big ? 6 : 3); }
  updateFoeUI(f);
  if (f.F.boss && f.phase === 1 && f.hp >= f.max * .5) { await sleep(400); await bossSplit(f); return; }
  if (f.F.boss && f.phase === 2 && b.tier >= 2 && f.hp >= f.max * .75 && !f.armor) { await sleep(400); await bossRage(f); return; }
  const full = f.hp >= f.max - .01;
  if (o.sup) { floatText('Super cheerful!', foePt(f, .02), 'super', 1500); if (!full) US.say('Super cheerful!'); burst(to, 'rainbow', 16, { max: 10 }); }
  if (full) { await sleep(o.quick ? 120 : 300); await befriend(f); }
}
/* boss phase 2: the King splits into mini clouds that guard him */
async function bossSplit(f) {
  const b = B;
  f.phase = 2; f.charge = 0;
  const p = foePt(f);
  US.say('Whoa! The Cloud King split into little clouds! Cheer them up first!');
  floatText('Split!', foePt(f, .1), 'super', 1400);
  US.sfx('crack'); shake(6);
  f.el.querySelector('.sq').animate([{ transform: 'scale(1)' }, { transform: 'scale(1.25,.75)' }, { transform: 'scale(.85,1.2)' }, { transform: 'scale(1)' }], { duration: 700, easing: 'ease-out' });
  for (let i = 0; i < 18; i++) part({ x: p.x, y: p.y, vx: rnd(-6, 6), vy: rnd(-5, 2), ay: .1, drag: .95, shape: 'puff', s: rnd(14, 26), c: '#dcd8ee', max: 50 });
  const n = [1, 2, 2, 2][b.tier];
  for (let i = 0; i < n; i++) spawnFoe('mini', p, i);
  f.armor = true; updateFoeUI(f);
  const m0 = b.foes.find(x => x.F.mini && !x.happy); if (m0) setTarget(m0.i);
  await sleep(1400);
}
/* boss phase 3 (Clouds and Castle): super grumpy, calls a helper, winds up a lot */
async function bossRage(f) {
  const b = B;
  f.phase = 3; f.rage = true;
  US.say('The Cloud King is super grumpy! He called a helper!');
  floatText('Super grumpy!', foePt(f, .1), 'super', 1400);
  US.sfx('crack'); shake(7);
  f.el.querySelector('.sq').animate([{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(.96)' }, { transform: 'scale(1.08)' }, { transform: 'scale(1)' }], { duration: 900 });
  spawnFoe(b.tier >= 3 ? 'storm' : 'puff', foePt(f), 0);
  await sleep(1300);
}
function spawnFoe(id, from, k) {
  const b = B, i = b.foes.length, f = makeFoe(id, i);
  f.bornR = b.round;
  b.foes.push(f);
  const box = $('#btFoes', ROOT); box.classList.remove('one');
  box.insertAdjacentHTML('beforeend', foeHTML(f));
  wireFoe(f);
  layout(); updateFoeUI(f);
  const at = foePt(f), dx = from.x - at.x, dy = from.y - at.y;
  f.el.animate([{ transform: `translate(${dx}px,${dy}px) scale(.2)`, opacity: 0 }, { transform: `translate(${dx * .4}px,${dy * .4 - 60}px) scale(.8)`, opacity: 1, offset: .5 }, { transform: 'none', opacity: 1 }], { duration: 800, delay: (k || 0) * 160, easing: 'ease-out', fill: 'backwards' });
  return f;
}
async function befriend(f) {
  const b = B; if (f.happy) return;
  f.happy = true; f.sleep = f.freeze = f.dance = 0; f.charge = 0; f.high = false; f.armor = false;
  updateFoeUI(f);
  f.el.classList.remove('target');
  const p = foePt(f), pg = toPage(p);
  const H = FOES[f.id].h;
  part({ x: p.x, y: p.y, shape: 'glow', s: 40, grow: 9, max: 36, c: H.out, vr: 0 });
  for (let i = 0; i < 3; i++) part({ x: p.x, y: p.y, shape: 'ring', s: 20 + i * 10, grow: 6 + i * 2, max: 34, c: [H.out, '#ffd34d', '#ffffff'][i], vr: 0 });
  burst(p, 'rainbow', 30, { max: 10, up: 2 }); burst(p, 'heart', 12, { max: 6, up: 2 }); burst(p, 'flower', 12, { max: 7 });
  squash(f.el.querySelector('.sq'), 1.3);
  US.celebrate('small', { x: pg.x, y: pg.y, colors: [H.body, H.out, H.acc, '#ffd34d', '#ffffff'] });
  b.friends.push(f.id);
  // happy friends leave rainbow sparkles that charge the meter
  if (!f.F.boss) rainbowSparkles(p, f.F.mini ? 6 : 12);
  const king = b.foes.find(x => x.F.boss && !x.happy);
  if (f.F.mini && king && !b.foes.some(x => x.F.mini && !x.happy)) { king.armor = false; updateFoeUI(king); setTimeout(() => { if (alive(b)) { floatText('Armor gone!', foePt(king, .1), 'good', 1400); US.say('The cloud armor is gone! Cheer up the King!'); } }, 600); }
  else US.say(f.F.boss ? 'Hooray! The Cloud King is happy now!' : "They're happy now!");
  floatText(f.F.boss ? 'Happy King!' : 'Happy!', foePt(f, 0), 'good', 1400);
  await sleep(900);
  const fb = f.el.querySelector('.fb'); fb.style.animation = 'none';
  const W = b.W, dir = 1;
  const kf = []; for (let i = 0; i <= 8; i++) { const t = i / 8; kf.push({ transform: `translate(${(t * W * .7 * dir).toFixed(0)}px, ${(-Math.abs(Math.sin(t * Math.PI * 3)) * 60 - t * 80).toFixed(0)}px) rotate(${(t * 20).toFixed(0)}deg) scale(${(1 - t * .3).toFixed(2)})`, opacity: t > .8 ? (1 - t) * 5 : 1 }); }
  f.el.querySelector('.bt-meter').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' });
  f.el.querySelector('.bt-tags').style.opacity = 0;
  f.el.querySelector('.shadow').style.opacity = 0;
  const an = fb.animate(kf, { duration: 1400, easing: 'linear', fill: 'forwards' });
  const trail = setInterval(() => { if (!alive(b)) return clearInterval(trail); const q = foePt(f, .8); part({ x: q.x, y: q.y, vy: -.5, shape: pick(['sparkle', 'heart', 'star']), s: rnd(8, 14), c: pick([H.out, H.acc, '#ffd34d']), max: 40 }); }, 70);
  await new Promise(r => { an.onfinish = r; setTimeout(r, 1500); });
  clearInterval(trail);
  f.el.classList.add('gone'); f.el.style.visibility = 'hidden'; an.cancel();
  if (f.bornR != null) { f.removed = true; f.el.remove(); layout(); }
  const L2 = liveFoes(), nf = L2.find(x => x.F.mini) || L2.find(x => !x.F.boss) || L2[0]; if (nf) setTarget(nf.i);
}
async function foeTurn(f) {
  const b = B, T = b.T;
  await sleep(350);
  f.turnN++;
  const sq = f.el.querySelector('.sq');
  // floaters drift back up, and get tired after a while so nobody gets stuck
  if (f.role === 'float' && !f.sleep && !f.freeze) {
    if (!f.high) { if (--f.downT <= 0) { f.high = true; f.upT = 0; updateFoeUI(f); floatText('Up it floats!', foePt(f, .05), 'soft', 1000); await sleep(700); } }
    else if (++f.upT >= 3) { f.high = false; f.downT = 2; f.upT = 0; updateFoeUI(f); floatText('Tired! Down it comes!', foePt(f, .05), 'soft', 1200); await sleep(800); }
  }
  if (f.sleep > 0) { f.sleep--; floatText('Zzz...', foePt(f, .05), 'soft', 1000); squash(sq, .3); if (!f.sleep) { updateFoeUI(f); floatText('Yawn!', foePt(f, .05), 'soft', 900); } await sleep(900); return; }
  if (f.freeze > 0) { f.freeze--; floatText('Brrr!', foePt(f, .05), 'soft', 1000); sq.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(0)' }], { duration: 400, iterations: 2 }); await sleep(900); updateFoeUI(f); return; }
  if (f.dance > 0) { f.dance--; floatText('Dancing!', foePt(f, .05), 'soft', 1000); await sleep(500); newMove('normal'); await cheer(f, 1.5, US.powers.get('music'), { quick: true, quiet: true }); await sleep(500); if (!f.happy) updateFoeUI(f); return; }
  if (f.skip > 0) { f.skip--; floatText('Wet!', foePt(f, .05), 'soft', 900); await sleep(800); return; }
  const awake = b.ponies.filter(P => !P.nap); if (!awake.length) return;
  // the BIG move after a wind-up
  if (f.charge) {
    f.charge = 0; updateFoeUI(f);
    floatText(f.F.boss ? 'MEGA GRUMBLE!' : 'BIG GRUMBLE!', foePt(f, .1), 'super', 1300);
    US.sfx('crack');
    sq.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.3,.75)' }, { transform: 'scale(.9,1.15)' }, { transform: 'scale(1)' }], { duration: 700 });
    await sleep(450);
    const r0 = rel(awake[0].canvas, .05, .1), r1 = rel(awake[awake.length - 1].canvas, .95, .1), fl = rel(awake[0].canvas, .5, .85);
    FX.rain.push({ x: (r0.x + r1.x) / 2, y: Math.max(30, r0.y - 60), w: clamp(r1.x - r0.x + 80, 200, 420), t0: performance.now(), dur: 1500, floor: fl.y, col: '#8f88b4', drop: '#7f9fd8' });
    const fp = foePt(f);
    for (let i = 0; i < 3; i++) part({ x: fp.x, y: fp.y, shape: 'ring', s: 30, grow: 8 + i * 3, max: 30, c: '#8f88b4', vr: 0 });
    await sleep(800);
    if (await blocked(awake, f, true)) return;
    const dmg = Math.round(T.dmg[1] * 1.8) + (f.F.boss ? 1 : 0);
    shake(6);
    awake.forEach(P => hurt(P, dmg));
    await sleep(900); return;
  }
  // pouty moths make a friend grumpy again
  if (f.role === 'pout') {
    const others = liveFoes().filter(x => x !== f && x.hp >= 2);
    if (others.length && Math.random() < .38) {
      const o = others.sort((x, y) => y.hp / y.max - x.hp / x.max)[0];
      floatText('Pout!', foePt(f, .05), 'soft', 900);
      sq.animate([{ transform: 'scale(1)' }, { transform: 'scale(.92,1.08)' }, { transform: 'scale(1)' }], { duration: 500, iterations: 2 });
      const a = foePt(f, .4), z = foePt(o, .3);
      for (let i = 0; i < 12; i++) { const T2 = rnd(30, 40); part({ x: a.x, y: a.y, vx: (z.x - a.x) / T2 + rnd(-1, 1), vy: (z.y - a.y) / T2 - rnd(1, 3), ay: .1, drag: 1, shape: pick(['drop', 'puff']), s: rnd(8, 14), c: pick(['#aeb4cc', '#c3bad1', '#8fa0c8']), max: T2 + 6 }); }
      await sleep(700);
      o.hp = Math.max(0, o.hp - Math.max(2, o.max * .25));
      updateFoeUI(o); squash(o.el.querySelector('.sq'), .5);
      floatText('Grumpy again!', foePt(o, .05), 'soft', 1200);
      US.say(`${f.F.name} made a friend grumpy again! Cheer it up quick!`);
      await sleep(900); return;
    }
  }
  // wind up for a big move: she sees it coming and can shield, dodge, or fizzle it
  const chance = f.F.boss ? (f.phase >= 2 ? (f.rage ? .55 : b.tier ? .38 : .3) : 0) : f.F.mini ? 0 : b.tier >= 1 ? (f.F.big ? .3 : .22) : 0;
  if (chance && f.lastCharge !== f.turnN - 1 && f.lastCharge !== f.turnN - 2 && Math.random() < chance) {
    f.charge = 1; f.lastCharge = f.turnN; updateFoeUI(f);
    US.sfx('whoosh');
    floatText('Winding up...', foePt(f, .05), 'soft', 1400);
    US.say('Uh oh! It is winding up a big grumble! Use a shield!');
    sq.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.1,.9) translateY(3%)' }, { transform: 'scale(1.14,.88) translateY(4%)' }], { duration: 900, fill: 'none', easing: 'ease-in' });
    await sleep(1400); return;
  }
  if (Math.random() > T.hit + (f.F.boss ? .1 : 0)) {
    floatText(pick(['Hmph!', 'Grr...', 'Pout!']), foePt(f, .05), 'soft', 1000);
    sq.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.08,.92) translateY(4%)' }, { transform: 'scale(1)' }], { duration: 400, iterations: 2 });
    await sleep(1000); return;
  }
  const rainy = f.F.kind === 'cloud' || f.F.kind === 'storm' || f.F.boss;
  const drizzle = rainy && (f.F.boss || Math.random() < .5) && awake.length > 1;
  let dmg = irnd(T.dmg[0], T.dmg[1]) + (f.F.boss ? 1 : 0);
  if (f.F.mini) dmg = Math.max(1, dmg - 1);
  if (drizzle) {
    floatText(f.F.boss ? 'Grumble rain!' : 'Drizzle!', foePt(f, .05), 'soft', 1100);
    US.sfx('whoosh');
    sq.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.15,.88)' }, { transform: 'scale(.95,1.08)' }, { transform: 'scale(1)' }], { duration: 600 });
    await sleep(450);
    const r0 = rel(awake[0].canvas, .15, .1), r1 = rel(awake[awake.length - 1].canvas, .9, .1);
    const fl = rel(awake[0].canvas, .5, .85);
    FX.rain.push({ x: (r0.x + r1.x) / 2, y: Math.max(30, r0.y - 50), w: clamp(r1.x - r0.x, 140, 300), t0: performance.now(), dur: 1300, floor: fl.y, col: f.F.boss ? '#a8a2c8' : '#b4bad0' });
    await sleep(700);
    if (await blocked(awake, f)) return;
    dmg = Math.max(1, Math.round(dmg * .6));
    awake.forEach(P => hurt(P, dmg));
    await sleep(800);
  } else {
    const P = pick(awake);
    floatText('Ah... ah...', foePt(f, .05), 'soft', 900);
    sq.animate([{ transform: 'scale(1,1)' }, { transform: 'scale(.9,1.15) translateY(-4%)' }, { transform: 'scale(.88,1.18) translateY(-6%)', offset: .6 }, { transform: 'scale(1.25,.8) translateY(4%)', offset: .8 }, { transform: 'scale(1)' }], { duration: 1000, easing: 'ease-in-out' });
    await sleep(800);
    floatText('ACHOO!', foePt(f, .25), '', 900);
    US.sfx('crack');
    const to = ponyPt(P, .45);
    const mouth = foePt(f, .62);
    const glit = f.F.kind === 'frost' ? ['#ffffff', '#bfe8ff', '#9fdcff'] : f.F.kind === 'moth' ? ['#e8dcc8', '#d6ccbd', '#fff4d6', '#c9b6ff'] : ['#b48cff', '#8f9bd6', '#ff9fc8', '#9fb8e8', '#c9b6ff', '#ffffff'];
    for (let i = 0; i < 7; i++) { const a = Math.atan2(to.y - mouth.y, to.x - mouth.x) + rnd(-.6, .6); part({ x: mouth.x + Math.cos(a) * 34, y: mouth.y + Math.sin(a) * 34, vx: Math.cos(a) * rnd(1.5, 3), vy: Math.sin(a) * rnd(1.5, 3), drag: .93, shape: 'puff', s: rnd(14, 24), grow: .4, c: '#e6e2f0', max: 40 }); }
    const frames = 34;
    for (let i = 0; i < 46; i++) {
      const tt = frames * rnd(.85, 1.1);
      const vx = (to.x - mouth.x) / tt + rnd(-1.4, 1.4), g = .12;
      const vy = (to.y - mouth.y - .5 * g * tt * tt) / tt + rnd(-1.4, 1.4);
      part({ x: mouth.x, y: mouth.y, vx, vy, ay: g, drag: 1, shape: f.F.kind === 'frost' ? pick(['glitter', 'snowflake']) : pick(['glitter', 'glitter', 'sparkle']), s: rnd(9, 16), c: pick(glit), max: tt + 12, vr: rnd(-.3, .3) });
    }
    await sleep(frames * 16.7);
    if (await blocked([P], f)) return;
    hurt(P, dmg);
    await sleep(700);
  }
}
async function blocked(targets, foe, big) {
  const b = B;
  if (b.prism) { // bounce it back as a rainbow
    b.prism = null;
    const mid = ponyPt(targets[Math.floor(targets.length / 2)], .2);
    burst(mid, 'rainbow', 30, { g: 0 });
    US.sfx('sparkle'); floatText('Bounce!', mid, 'perfect', 1100);
    if (foe && !foe.happy) {
      newMove('normal');
      await rbeam(mid, foePt(foe), { w: .8, travel: 380, hold: 420, lift: .25 });
      knockDown(foe);
      await cheer(foe, (big ? 6 : 4) * avgMag(), US.powers.get('rainbow') || { id: 'rainbow' }, { big: true });
    }
    addRainbow(10);
    await sleep(500); return true;
  }
  if (b.dodge) {
    b.dodge = 0;
    targets.forEach((P, i) => P.el.querySelector('.pb').animate([{ transform: 'none' }, { transform: 'translate(-22%, -12%) rotate(-8deg)' }, { transform: 'none' }], { duration: 600, easing: 'ease-out', delay: i * 60 }));
    US.sfx('whee'); floatText('Missed!', ponyPt(targets[0], .05), 'good'); await sleep(700); return true;
  }
  if (b.shield) {
    const mid = ponyPt(targets[Math.floor(targets.length / 2)], .2);
    burst(mid, b.shield.kind === 'crystal' ? 'crystal' : 'cloud', 20, { g: 0 });
    b.shield.n--; if (b.shield.n <= 0) b.shield = null;
    US.sfx('chime'); floatText(big ? 'Safe!' : 'Blocked!', mid, 'good'); await sleep(700); return true;
  }
  return false;
}
function hurt(P, dmg) {
  P.sp = Math.max(0, P.sp - dmg);
  squash(P.el.querySelector('.pb'), .7);
  shake(3); US.sfx('boop');
  const p = ponyPt(P, .4);
  for (let i = 0; i < 8; i++) part({ x: p.x, y: p.y, vx: rnd(-3, 3), vy: -rnd(1, 4), ay: .15, shape: 'sparkle', s: rnd(5, 9), c: '#ffd34d', max: 40 });
  if (P.sp <= 0 && !P.nap) {
    P.nap = true; P.el.classList.remove('turn');
    setTimeout(() => { if (alive(B)) US.say(`${P.pony.name} is taking a nap.`); }, 200);
  }
  updatePonyUI(P);
  updateHints();
}

/* ================================================================ endings */
async function win(b) {
  const bs = BS(), st = b.stop;
  const first = !bs.cleared.includes(st.id);
  if (first) bs.cleared.push(st.id);
  b.friends.forEach(id => { bs.friends[id] = (bs.friends[id] || 0) + 1; });
  const newFriends = b.friends.filter((id, i, a) => a.indexOf(id) === i && bs.friends[id] === b.friends.filter(x => x === id).length);
  const gems = first ? (st.boss ? 15 + st.tier * 5 : 5 + st.tier * 2) : (st.boss ? 5 : 2);
  const xpGain = 8 + b.foes.length * 6 + (st.boss ? 25 : 0);
  const ups = b.ponies.map(P => { const before = levelOf(bs.xp[P.pony.id] || 0); bs.xp[P.pony.id] = (bs.xp[P.pony.id] || 0) + xpGain; const after = levelOf(bs.xp[P.pony.id]); return { P, before, after, xp: bs.xp[P.pony.id] }; });
  let ponyPrize = null;
  if (st.boss && first && !bs.bosses.includes(st.id)) {
    bs.bosses.push(st.id);
    ponyPrize = st.id === FINAL && !bs.legend ? 'legendary' : 'epic';
    if (ponyPrize === 'legendary') bs.legend = true;
  }
  US.saveNow();
  const nx = nextStop();
  const lvlFrac = xp => { const l = levelOf(xp); if (l >= LV.length) return 1; return (xp - LV[l - 1]) / (LV[l] - LV[l - 1]); };
  const head = p => US.pony.svg(p, { view: 'head', size: 96, aura: false, shadow: false });
  const over = document.createElement('div'); over.className = 'bt-over';
  over.innerHTML = `<div class="bt-card"><div class="bt-cbody"><h2>Hooray!</h2>
    <div class="friends">${b.friends.filter((id, i, a) => a.indexOf(id) === i).map(id => foeSVG(id, 1, 3)).join('')}</div>
    ${newFriends.length ? `<div style="font-size:22px;color:#a46bff;margin:2px 0 4px">${IC.book().replace('<svg', '<svg style="width:34px;height:34px;display:inline-block;vertical-align:middle"')} New friend!</div>` : ''}
    <div class="ups">${ups.map(u => `<div class="up${u.after > u.before ? ' lvup' : ''}"><div class="hd">${head(u.P.pony)}<span class="lv">${IC.star('#ffd34d', u.after)}</span></div><div class="xp"><i data-w="${(lvlFrac(u.xp) * 100).toFixed(0)}"></i></div><div class="tag">${u.after > u.before ? 'Level up!' : ''}</div></div>`).join('')}</div>
    <div id="btPrize"></div></div>
    <div class="row">
      <button class="btn big white" id="btMap" data-say="Map" aria-label="Map">${US.icon('home').replace('<svg', '<svg style="display:none"')}${mapIcon()}</button>
      ${nx && nx.id !== st.id ? `<button class="btn big" id="btNext" data-say="Next!" aria-label="Next">${nextIcon()}</button>` : `<button class="btn big" id="btAgain" data-say="Again!" aria-label="Again">${againIcon()}</button>`}
    </div></div>`;
  b.el.appendChild(over);
  requestAnimationFrame(() => setTimeout(() => over.querySelectorAll('.xp i').forEach(i => i.style.width = i.dataset.w + '%'), 300));
  US.celebrate('big');
  // rewards run on a little timeline; leaving early still pays everything out (endBattle flushes)
  const lvUp = ups.some(u => u.after > u.before);
  const once = fn => { let done = false; const g = () => { if (done) return; done = true; fn(); }; b.payouts = (b.payouts || []).concat(g); return g; };
  const payGems = once(() => US.award({ gems, reason: st.boss ? 'You cheered up the Cloud King!' : 'You did it!', from: { x: innerWidth / 2, y: innerHeight / 2 } }));
  const payPony = ponyPrize && once(() => {
    const r = US.award({ pony: ponyPrize, reason: ponyPrize === 'legendary' ? 'Wow! A legendary pony friend!' : 'A new pony friend!' });
    const box = over.isConnected && $('#btPrize', over);
    if (r.pony && box) box.innerHTML = `<div class="newp">${US.pony.svg(r.pony, { pose: 'jump', frame: 3, size: 180, animated: false })}</div><div style="font-size:24px">${US.rarity.badge(r.pony.rarity)} ${esc(r.pony.name)}</div>`;
  });
  setTimeout(payGems, 500);
  if (lvUp) setTimeout(() => { if (B === b && !payPony) { US.say('Level up! Your magic is stronger!'); US.sfx('unlock'); } }, 3000);
  if (payPony) setTimeout(payPony, 3000);
  $('#btMap', over).onclick = () => showMap();
  const nb = $('#btNext', over); if (nb) nb.onclick = () => startBattle(nx);
  const ab = $('#btAgain', over); if (ab) ab.onclick = () => startBattle(st);
}
function tryAgain(b) {
  $('#btMoves', ROOT).classList.add('hide');
  const over = document.createElement('div'); over.className = 'bt-over';
  over.innerHTML = `<div class="bt-card"><h2 style="color:#a46bff">Let's try again!</h2>
    <div class="bt-sleepy">${b.ponies.map(P => `<span>${US.pony.svg(P.pony, { pose: 'stand', size: 160, aura: false })}</span>`).join('')}</div>
    <div>${IC.zzz().replace('<svg', '<svg style="width:64px;height:64px;display:inline-block;animation:btZz 1.8s ease-in-out infinite"')}</div>
    <div class="row"><button class="btn big white" id="btMap" data-say="Map" aria-label="Map">${mapIcon()}</button><button class="btn big mint" id="btAgain" data-say="Let's go!" aria-label="Again">${againIcon()}</button></div></div>`;
  b.el.appendChild(over);
  US.say("The ponies are sleepy. Let's try again!");
  $('#btMap', over).onclick = () => showMap();
  $('#btAgain', over).onclick = () => startBattle(b.stop);
}
const mapIcon = () => `<svg viewBox="0 0 48 48" style="width:52px;height:52px"><path d="M6 12l11-5 14 5 11-5v29l-11 5-14-5-11 5z" fill="#c9f0d4" stroke="#3cc88e" stroke-width="3" stroke-linejoin="round"/><path d="M17 7v29M31 12v29" stroke="#3cc88e" stroke-width="3"/><path d="M12 30q8-14 14-8t12-10" stroke="#ff6fae" stroke-width="3" stroke-dasharray="3 4" fill="none" stroke-linecap="round"/><circle cx="38" cy="12" r="4" fill="#ff6fae"/></svg>`;
const nextIcon = () => `<svg viewBox="0 0 48 48" style="width:56px;height:56px"><path d="M10 24h24M24 12l12 12-12 12" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>`;
const againIcon = () => `<svg viewBox="0 0 48 48" style="width:56px;height:56px"><path d="M36 24a12 12 0 1 1-4-9" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none"/><path d="M34 6v10H24" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>`;

/* for tests and the grown-up corner */
US.battle = { areas: AREAS, stops: STOPS, foes: FOES, state: BS, levelOf, get current() { return B; }, start: id => { const s = STOPS.find(x => x.id === id); if (s) startBattle(s); }, map: () => showMap() };
})();

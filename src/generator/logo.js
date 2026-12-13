'use strict';
// Logo maker: draws a set of SVG logo marks from the business name, the niche icon and the
// site colours. Everything is plain SVG, so a logo stays sharp at any size and can be edited.
const { ICONS } = require('./icons');

const NICHE_ICON = {
  dental: 'sparkle', vet: 'heart', tree: 'leaf', pest: 'shield', phone: 'phone', medical: 'heart', carwash: 'drop',
  garagedoor: 'home', solar: 'sun', auto: 'wrench', pressure: 'drop', gutter: 'home', roofing: 'home', water: 'drop',
  plumbing: 'drop', hvac: 'flame', electric: 'bolt', fencing: 'shield', masonry: 'home', painting: 'sparkle',
  gardening: 'leaf', cafe: 'cup', restaurant: 'cup', trades: 'wrench', generic: 'star',
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const initialsOf = (name) => String(name || '').replace(/[^A-Za-z0-9 ]/g, '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || 'B';

const letters = (t, fill, size = 20, y = 31) => `<text x="24" y="${y}" style="font-family:var(--head,Georgia),Georgia,serif" font-size="${t.length > 1 ? size : size + 4}" font-weight="700" fill="${fill}" text-anchor="middle">${esc(t)}</text>`;
const glyph = (name, stroke, scale = 1, dx = 12, dy = 12) => `<g transform="translate(${dx} ${dy}) scale(${scale})" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ICONS.star}</g>`;

// id -> [label, draw(initials, palette, iconName)]
const MARKS = {
  square: ['Initials', (t, p) => `<rect width="48" height="48" rx="13" fill="${p.brand}"/>${letters(t, '#fff')}`],
  circle: ['Circle', (t, p) => `<circle cx="24" cy="24" r="24" fill="${p.brand}"/>${letters(t, '#fff')}`],
  gradient: ['Gradient', (t, p) => `<defs><linearGradient id="wm-lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${p.brand}"/><stop offset="1" stop-color="${p.accent}"/></linearGradient></defs><rect width="48" height="48" rx="13" fill="url(#wm-lg)"/>${letters(t, '#fff')}`],
  icon: ['Icon', (t, p, ic) => `<rect width="48" height="48" rx="13" fill="${p.brand}"/>${glyph(ic, '#fff')}`],
  badge: ['Badge', (t, p, ic) => `<circle cx="24" cy="24" r="22.5" fill="#fff" stroke="${p.brand}" stroke-width="3"/>${glyph(ic, p.brand)}`],
  hex: ['Hexagon', (t, p) => `<path d="M24 1 44 12.5v23L24 47 4 35.5v-23z" fill="${p.brandDark}"/>${letters(t, p.accent, 18, 30)}`],
  shield: ['Shield', (t, p, ic) => `<path d="M24 2 44 9v14c0 12-8.5 20-20 23C12.500 43 4 35 4 23V9z" fill="${p.brand}"/>${glyph(ic, '#fff', 0.9, 13.2, 11)}`],
  ring: ['Ring', (t, p) => `<circle cx="24" cy="24" r="22" fill="none" stroke="${p.accent}" stroke-width="2"/><circle cx="24" cy="24" r="17.5" fill="${p.brand}"/>${letters(t, '#fff', 15, 29)}`],
  block: ['Block', (t, p) => `<rect width="48" height="48" fill="${p.brandDark}"/><rect y="41" width="48" height="7" fill="${p.accent}"/>${letters(t, '#fff', 19, 29)}`],
  petal: ['Petal', (t, p) => `<path d="M0 24C0 10.700 10.700 0 24 0h24v24c0 13.300-10.700 24-24 24S0 37.300 0 24z" fill="${p.brand}"/>${letters(t, '#fff')}`],
  duo: ['Duo', (t, p, ic) => `<circle cx="18" cy="24" r="18" fill="${p.brand}"/><circle cx="30" cy="24" r="18" fill="${p.accent}" fill-opacity=".85"/>${glyph(ic, '#fff')}`],
  outline: ['Outline', (t, p) => `<rect x="1.500" y="1.500" width="45" height="45" rx="12" fill="#fff" stroke="${p.brand}" stroke-width="3"/>${letters(t, p.brand)}`],
};

function mark(id, name, palette, nicheKey) {
  const draw = (MARKS[id] || MARKS.square)[1];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" role="img" aria-label="${esc(name)} logo">${draw(initialsOf(name), palette, NICHE_ICON[nicheKey] || 'star')}</svg>`;
}

// Mark plus the business name, for use outside the site (email signatures, invoices, social).
function lockup(id, name, palette, nicheKey) {
  const width = 64 + Math.ceil(String(name).length * 12.5);
  const inner = (MARKS[id] || MARKS.square)[1](initialsOf(name), palette, NICHE_ICON[nicheKey] || 'star');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} 48" width="${width}" height="48" role="img" aria-label="${esc(name)}">${inner}<text x="60" y="31.500" font-family="Georgia,'Times New Roman',serif" font-size="22" font-weight="700" fill="${palette.ink}">${esc(name)}</text></svg>`;
}

const variants = (name, palette, nicheKey) => Object.entries(MARKS).map(([id, [label]]) => ({ id, label, svg: mark(id, name, palette, nicheKey) }));

module.exports = { mark, lockup, variants, initialsOf, MARKS };

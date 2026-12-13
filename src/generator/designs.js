'use strict';
// Design templates. Each one changes the layout of the hero, the fonts and the look of every
// section, on top of the niche's own colours and wording. Any niche works with any design.

const DESIGNS = {
  classic: {
    label: 'Classic', note: 'Photo hero, soft cards, rounded buttons', hero: 'overlay', swatch: ['dark', 'photo'],
    css: '',
  },
  fresh: {
    label: 'Fresh', note: 'Light split hero with a shaped photo', hero: 'split', swatch: ['soft', 'split'],
    css: `.hero__media{border-radius:32px 32px 32px 140px}
.section-head .eyebrow{background:var(--soft);padding:.35rem .8rem;border-radius:999px}
.card{box-shadow:none}
.card:hover{box-shadow:var(--shadow)}`,
  },
  bold: {
    label: 'Bold', note: 'Big centred headline, sharp corners, strong contrast', hero: 'center', swatch: ['dark', 'center'],
    fonts: { head: 'Archivo', body: 'Inter' },
    css: `:root{--radius:6px}
h1,h2{font-weight:800;letter-spacing:-.03em;text-transform:none}
h1{font-size:clamp(2.6rem,6.5vw,4.6rem)}
.btn{border-radius:6px;text-transform:uppercase;letter-spacing:.06em;font-size:.88rem}
.logo__mark svg{border-radius:6px}
.card{border:2px solid var(--ink);box-shadow:6px 6px 0 var(--ink)}
.card:hover{box-shadow:10px 10px 0 var(--brand);transform:translate(-2px,-2px)}
.icon{border-radius:6px;background:var(--brand);color:#fff}
.split__img,.cta,.faq details,.form,.map,.post__cover{border-radius:6px}
.eyebrow{background:var(--accent);color:#111;padding:.25rem .6rem}
.section--dark .eyebrow{color:#111}
.badge{border-radius:6px}`,
  },
  editorial: {
    label: 'Editorial', note: 'Magazine feel: serif headlines, fine lines, no shadows', hero: 'split', swatch: ['cream', 'split'],
    fonts: { head: 'Playfair Display', body: 'Source Sans 3' },
    css: `:root{--radius:2px;--bg:#fbf8f3;--surface:#fffdf9;--soft:#f3ede3;--line:#dcd3c4;--shadow:none}
h1{font-weight:600;font-size:clamp(2.6rem,6vw,4.4rem);line-height:1.05}
h2{font-weight:600}
.hero--split{background:var(--bg);border-bottom:1px solid var(--line)}
.hero__media{border-radius:2px;box-shadow:none;aspect-ratio:4/5}
.btn{border-radius:2px;font-weight:600}
.card{box-shadow:none;border:0;border-top:2px solid var(--ink);border-radius:0;padding:1.5rem 0 0;background:transparent}
.card:hover{transform:none;box-shadow:none;border-top-color:var(--brand)}
.card__img{margin:0 0 1.2rem;border-radius:2px}
.icon{background:none;width:auto;height:auto;justify-content:start;margin-bottom:.6rem}
.icon svg{width:30px;height:30px}
.split__img,.cta,.faq details,.form,.map,.post__cover{border-radius:2px;box-shadow:none}
.eyebrow{letter-spacing:.2em;font-weight:600}
.strip{border-top:1px solid var(--line)}
.cta{background:var(--dark)}`,
  },
  minimal: {
    label: 'Minimal', note: 'Lots of white space, centred text, photo banner below', hero: 'plain', swatch: ['white', 'plain'],
    fonts: { head: 'Manrope', body: 'Manrope' },
    css: `:root{--radius:12px;--shadow:none;--soft:#f6f7f8}
h1,h2,h3{font-weight:700;letter-spacing:-.035em}
h1{font-size:clamp(2.5rem,6vw,4.4rem)}
.topbar{display:none}
.header{border-bottom-color:transparent}
.card{box-shadow:none}
.card:hover{box-shadow:none;border-color:var(--ink)}
.icon{background:none;border:1px solid var(--line)}
.btn{border-radius:10px}
.split__img,.cta{border-radius:16px;box-shadow:none}
.cta{background:var(--dark)}
.eyebrow{color:var(--muted);letter-spacing:.16em}`,
  },
  midnight: {
    label: 'Midnight', note: 'Dark premium look with glowing accents', hero: 'overlay', swatch: ['night', 'photo'],
    fonts: { head: 'Sora', body: 'Inter' },
    css: `:root{--bg:#0a0e16;--surface:#121926;--soft:#0e141f;--text:#c5cfdb;--muted:#8a97a8;--line:#222c3c;--ink:#f3f6fa;--dark:#060910;--shadow:0 20px 50px rgba(0,0,0,.45)}
a{color:color-mix(in srgb,var(--brand) 55%,#fff)}
a:hover{color:#fff}
.btn--primary,.nav .btn--primary{color:#fff}
.btn--outline{border-color:color-mix(in srgb,var(--brand) 60%,#fff);color:#fff}
.card{background:linear-gradient(160deg,var(--surface),color-mix(in srgb,var(--brand) 8%,var(--surface)));border-color:var(--line)}
.card:hover{border-color:color-mix(in srgb,var(--brand) 60%,transparent);box-shadow:0 0 0 1px color-mix(in srgb,var(--brand) 40%,transparent),0 24px 60px rgba(0,0,0,.5)}
.icon{background:color-mix(in srgb,var(--brand) 22%,transparent);color:color-mix(in srgb,var(--brand) 45%,#fff)}
.eyebrow{color:var(--accent)}
.ticks svg{color:var(--accent)}
.section--dark{background:linear-gradient(135deg,color-mix(in srgb,var(--brand) 30%,var(--dark)),var(--dark))}
.hero__bg::after{background:linear-gradient(90deg,rgba(6,9,16,.94),rgba(6,9,16,.72) 55%,rgba(6,9,16,.4))}
.faq summary{color:var(--ink)}
.footer{border-top:1px solid var(--line)}
.split__img{background:var(--surface)}`,
  },
  friendly: {
    label: 'Friendly', note: 'Rounded, warm and approachable', hero: 'split', swatch: ['soft', 'split'],
    fonts: { head: 'Nunito', body: 'Nunito' },
    css: `:root{--radius:28px}
h1,h2,h3{font-weight:800;letter-spacing:-.01em}
.hero__media{border-radius:48% 52% 46% 54%/52% 46% 54% 48%;aspect-ratio:1}
.card{border:0;background:var(--soft);box-shadow:none}
.card:nth-child(even){background:color-mix(in srgb,var(--accent) 14%,#fff)}
.card:hover{box-shadow:var(--shadow)}
.icon{border-radius:50%;background:#fff}
.split__img{border-radius:40px}
.cta{border-radius:40px}
.faq details{border-radius:22px}
.form{border-radius:32px}`,
  },
  luxe: {
    label: 'Luxe', note: 'Elegant serif, dark sections and gold details', hero: 'center', swatch: ['dark', 'center'],
    fonts: { head: 'Cormorant Garamond', body: 'Jost' },
    css: `:root{--radius:0px;--accent:#c9a45c;--dark:#101114;--soft:#f6f3ee;--shadow:none}
h1,h2,h3{font-weight:600;letter-spacing:.005em}
h1{font-size:clamp(2.8rem,6.5vw,5rem);line-height:1.05}
h2{font-size:clamp(2rem,4vw,3rem)}
h3{font-size:1.45rem}
.nav a{text-transform:uppercase;letter-spacing:.14em;font-size:.78rem}
.btn{border-radius:0;text-transform:uppercase;letter-spacing:.16em;font-size:.78rem;padding:1.05rem 1.9rem}
.btn--primary,.nav .btn--primary{background:var(--dark);box-shadow:none}
.btn--primary:hover,.nav .btn--primary:hover{background:var(--accent);color:#111}
.hero .btn--primary{background:var(--accent);color:#111}
.eyebrow{color:var(--accent);letter-spacing:.3em;font-weight:500}
.card{box-shadow:none;border-radius:0;text-align:center}
.card:hover{box-shadow:none;border-color:var(--accent)}
.icon{margin-inline:auto;background:none;border:1px solid var(--accent);border-radius:50%;color:var(--accent)}
.split__img,.cta,.faq details,.form,.map,.post__cover,.badge{border-radius:0;box-shadow:none}
.cta{background:var(--dark)}
.cta .btn--primary{background:var(--accent);color:#111}
.logo__mark svg{border-radius:0}`,
  },
  sharp: {
    label: 'Sharp', note: 'Modern tech feel with gradient glow', hero: 'split', swatch: ['soft', 'split'],
    fonts: { head: 'Space Grotesk', body: 'Inter' },
    css: `:root{--radius:18px}
h1,h2,h3{font-weight:700;letter-spacing:-.03em}
.hero--split{background:radial-gradient(60% 80% at 85% 10%,color-mix(in srgb,var(--brand) 22%,transparent),transparent 70%),radial-gradient(50% 70% at 0% 100%,color-mix(in srgb,var(--accent) 22%,transparent),transparent 70%),var(--bg)}
.hero--split h1 em{font-style:normal;background:linear-gradient(90deg,var(--brand),var(--accent));-webkit-background-clip:text;background-clip:text;color:transparent}
.hero__media{border-radius:24px;transform:rotate(1.5deg);border:6px solid var(--surface)}
.btn{border-radius:12px}
.card{position:relative;box-shadow:none}
.card::before{content:"";position:absolute;inset:-1px;border-radius:inherit;padding:1px;background:linear-gradient(135deg,var(--brand),transparent 40%,var(--accent));-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;opacity:0;transition:opacity .25s;pointer-events:none}
.card:hover::before{opacity:1}
.icon{background:linear-gradient(135deg,var(--brand),var(--brand-dark));color:#fff}
.cta{background:linear-gradient(120deg,var(--dark),var(--brand-dark) 60%,var(--brand))}`,
  },
  executive: {
    label: 'Executive', note: 'Corporate and assured: serif headlines, square edges, fine rules', hero: 'overlay', swatch: ['dark', 'photo'],
    fonts: { head: 'Libre Baskerville', body: 'Inter' },
    css: `:root{--radius:4px;--shadow:0 6px 18px rgba(16,24,40,.06)}
h1,h2,h3{font-weight:700;letter-spacing:0}
h1{font-size:clamp(2.1rem,4.6vw,3.4rem);line-height:1.18}
.btn{border-radius:4px;font-size:.95rem}
.eyebrow{letter-spacing:.22em;font-size:.74rem;padding-left:2.4rem;position:relative}
.eyebrow::before{content:"";position:absolute;left:0;top:50%;width:1.8rem;height:2px;background:currentColor}
.section-head.center .eyebrow{padding-left:0}
.section-head.center .eyebrow::before{display:none}
.card{border-top:3px solid var(--brand);border-radius:4px}
.icon{border-radius:4px}
.split__img,.cta,.faq details,.form,.map,.post__cover,.badge,.gallery figure{border-radius:4px}
.cta{background:var(--dark)}
.logo__mark svg{border-radius:4px}
.hero__bg::after{background:linear-gradient(180deg,color-mix(in srgb,var(--dark) 80%,transparent),color-mix(in srgb,var(--dark) 88%,transparent))}`,
  },
  mono: {
    label: 'Mono', note: 'Black and white with one colour, big type, hard edges', hero: 'plain', swatch: ['white', 'plain'],
    fonts: { head: 'Archivo', body: 'IBM Plex Sans' },
    css: `:root{--radius:0px;--shadow:none;--ink:#0b0b0c;--dark:#0b0b0c;--soft:#f3f3f1;--line:#0b0b0c;--text:#2b2b2e}
h1,h2,h3{font-weight:800;letter-spacing:-.04em;text-transform:uppercase}
h1{font-size:clamp(2.6rem,7vw,5rem);line-height:1}
h3{font-size:1.1rem;letter-spacing:-.01em}
.topbar{background:var(--brand)}
.header{border-bottom:2px solid var(--ink)}
.btn{border-radius:0;text-transform:uppercase;letter-spacing:.08em;font-size:.85rem}
.btn--primary,.nav .btn--primary{box-shadow:none}
.card{border:2px solid var(--ink);box-shadow:none}
.card:hover{background:var(--ink);box-shadow:none}
.card:hover h3,.card:hover h3 a{color:#fff}
.card:hover p{color:#cfcfd2}
.icon{border-radius:0;background:var(--ink);color:#fff}
.card:hover .icon{background:var(--brand)}
.split__img,.cta,.faq details,.form,.map,.post__cover,.badge,.hero__banner,.gallery figure,.takeaways,.facts{border-radius:0;box-shadow:none}
.hero__banner img,.gallery img,.split__img img{filter:grayscale(1) contrast(1.05);transition:filter .5s,transform .6s}
.hero__banner:hover img,.gallery figure:hover img,.split__img:hover img{filter:none}
.cta{background:var(--ink)}
.faq details{border-width:2px}
.logo__mark svg{border-radius:0}`,
  },
  sunset: {
    label: 'Sunset', note: 'Warm colour gradients, soft glass panels, centred hero', hero: 'center', swatch: ['dark', 'center'],
    fonts: { head: 'Outfit', body: 'Outfit' },
    css: `:root{--radius:22px}
h1,h2,h3{font-weight:700;letter-spacing:-.02em}
h1{font-size:clamp(2.5rem,6vw,4.4rem)}
.hero{background:linear-gradient(135deg,var(--brand-dark),var(--brand) 55%,var(--accent))}
.hero--center .hero__bg::after{background:linear-gradient(135deg,color-mix(in srgb,var(--brand-dark) 88%,transparent),color-mix(in srgb,var(--brand) 70%,transparent) 55%,color-mix(in srgb,var(--accent) 55%,transparent))}
.hero h1 em{font-style:normal;color:#fff;text-decoration:underline;text-decoration-color:var(--accent);text-underline-offset:.14em;text-decoration-thickness:.1em}
.hero .btn--primary{background:#fff;color:var(--brand-dark)}
.badge{backdrop-filter:blur(8px)}
.section--soft{background:linear-gradient(180deg,var(--soft),var(--bg))}
.card{border:0;box-shadow:0 14px 40px color-mix(in srgb,var(--brand) 14%,transparent)}
.card:hover{box-shadow:0 22px 56px color-mix(in srgb,var(--brand) 24%,transparent)}
.icon{border-radius:50%;background:linear-gradient(135deg,var(--brand),var(--accent));color:#fff}
.eyebrow{background:linear-gradient(90deg,var(--brand),var(--accent));-webkit-background-clip:text;background-clip:text;color:transparent}
.section--dark .eyebrow{color:var(--accent)}
.cta{background:linear-gradient(120deg,var(--brand-dark),var(--brand) 55%,var(--accent))}
.reviews{background:linear-gradient(120deg,var(--brand-dark),var(--brand))}
.split__img{border-radius:32px}`,
  },
};

// Colour schemes that can replace the niche's own colours.
const PALETTES = {
  ocean: { label: 'Ocean blue', ink: '#0f2233', brand: '#1273c4', brandDark: '#0c518c', accent: '#f6a821', soft: '#edf5fc' },
  forest: { label: 'Forest green', ink: '#12261c', brand: '#1f8a4c', brandDark: '#166638', accent: '#f2b632', soft: '#ecf6ef' },
  crimson: { label: 'Crimson', ink: '#26121a', brand: '#c22a3b', brandDark: '#96202d', accent: '#f5b83d', soft: '#fcefef' },
  royal: { label: 'Royal purple', ink: '#1b1533', brand: '#6a3fd6', brandDark: '#4f2ca8', accent: '#ffb648', soft: '#f2eefc' },
  teal: { label: 'Teal', ink: '#0d2528', brand: '#0e8f8a', brandDark: '#0a6b68', accent: '#ff8a4c', soft: '#e8f6f5' },
  sunrise: { label: 'Sunrise orange', ink: '#2a1708', brand: '#e2690f', brandDark: '#b24f08', accent: '#1f6fd1', soft: '#fdf1e6' },
  slate: { label: 'Slate', ink: '#15191f', brand: '#3d5a80', brandDark: '#2b4263', accent: '#ee6c4d', soft: '#eef2f6' },
  charcoal: { label: 'Charcoal and gold', ink: '#141414', brand: '#2b2b2b', brandDark: '#000000', accent: '#c9a45c', soft: '#f4f2ee' },
  rose: { label: 'Rose', ink: '#2b1420', brand: '#d6457e', brandDark: '#a93161', accent: '#6c5ce7', soft: '#fdeef4' },
  navy: { label: 'Navy and sky', ink: '#0b1730', brand: '#1d3f8f', brandDark: '#142c66', accent: '#38bdf8', soft: '#ecf1fb' },
};

// Styles for the hero layouts the designs choose between.
const HERO_CSS = `
.hero--center .hero__content{max-width:860px;margin-inline:auto;text-align:center}
.hero--center .hero p{margin-inline:auto}
.hero--center .btn-row,.hero--center .hero__chips{justify-content:center}
.hero--center .hero__bg::after{background:color-mix(in srgb,var(--dark) 72%,transparent)}
.hero--split,.hero--plain{background:var(--soft);color:var(--text)}
.hero--split h1,.hero--plain h1{color:var(--ink)}
.hero--split h1 em,.hero--plain h1 em{color:var(--brand)}
.hero--split p,.hero--plain p{color:var(--text)}
.hero--split .badge,.hero--plain .badge{background:var(--surface);border-color:var(--line);color:var(--ink)}
.hero--split .hero__chips,.hero--plain .hero__chips{color:var(--text)}
.hero--split .hero__chips svg,.hero--plain .hero__chips svg{color:var(--brand)}
.hero--split .btn--ghost,.hero--plain .btn--ghost{background:var(--surface);color:var(--ink);border-color:var(--line)}
.hero--split .btn--ghost:hover,.hero--plain .btn--ghost:hover{border-color:var(--ink)}
.hero__grid{display:grid;grid-template-columns:1.05fr .95fr;gap:clamp(2rem,5vw,4rem);align-items:center}
.hero--split .wrap{padding:clamp(3rem,7vw,5.5rem) 0}
.hero__media{border-radius:28px;overflow:hidden;aspect-ratio:4/4.2;box-shadow:var(--shadow);background:linear-gradient(135deg,var(--soft),color-mix(in srgb,var(--brand) 25%,#fff))}
.hero__media img{width:100%;height:100%;object-fit:cover}
.hero--plain{background:var(--bg)}
.hero--plain .hero__content{max-width:860px;margin-inline:auto;text-align:center}
.hero--plain p{margin-inline:auto}
.hero--plain .btn-row,.hero--plain .hero__chips{justify-content:center}
.hero--plain .wrap{padding-bottom:clamp(2rem,5vw,3.5rem)}
.hero__banner{width:min(1320px,100% - 2.5rem);margin:0 auto;border-radius:24px;overflow:hidden;aspect-ratio:21/9;background:var(--soft)}
.hero__banner img{width:100%;height:100%;object-fit:cover}
@media (max-width:960px){.hero__grid{grid-template-columns:1fr}.hero__media{aspect-ratio:16/11;order:-1}.hero__banner{aspect-ratio:16/10}}
`;

const pickDesign = (key) => ({ key: DESIGNS[key] ? key : 'classic', ...(DESIGNS[key] || DESIGNS.classic) });
const designList = () => Object.entries(DESIGNS).map(([key, d]) => ({ key, label: d.label, note: d.note, swatch: d.swatch, fonts: d.fonts || null }));

const pickPalette = (key) => (PALETTES[key] ? { ...PALETTES[key] } : null);
const paletteList = () => Object.entries(PALETTES).map(([key, p]) => ({ key, label: p.label, brand: p.brand, accent: p.accent, ink: p.ink }));

module.exports = { DESIGNS, PALETTES, HERO_CSS, pickDesign, pickPalette, designList, paletteList };

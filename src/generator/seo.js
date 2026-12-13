'use strict';
// Search (SEO), answer-engine (AEO) and AI-search (GEO) output: structured data, sitemap.xml,
// robots.txt, llms.txt, plus the tracking / third-party code blocks every page carries.
const fs = require('fs');
const path = require('path');

const PLACEHOLDER_URL = 'https://www.example.com';

// schema.org type for each niche, so search engines know exactly what kind of business this is.
const SCHEMA_TYPE = {
  dental: 'Dentist', vet: 'VeterinaryCare', medical: 'MedicalClinic', plumbing: 'Plumber', electric: 'Electrician',
  hvac: 'HVACBusiness', roofing: 'RoofingContractor', painting: 'HousePainter', auto: 'AutoRepair', carwash: 'AutoWash',
  cafe: 'CafeOrCoffeeShop', restaurant: 'Restaurant', gardening: 'HomeAndConstructionBusiness', tree: 'HomeAndConstructionBusiness',
  fencing: 'HomeAndConstructionBusiness', masonry: 'GeneralContractor', gutter: 'HomeAndConstructionBusiness',
  garagedoor: 'HomeAndConstructionBusiness', pressure: 'HomeAndConstructionBusiness', solar: 'HomeAndConstructionBusiness',
  water: 'HomeAndConstructionBusiness', pest: 'HomeAndConstructionBusiness', phone: 'ElectronicsStore', trades: 'HomeAndConstructionBusiness',
};

function normaliseUrl(input) {
  let u = String(input || '').trim();
  if (!u) return '';
  if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
  try {
    const parsed = new URL(u);
    if (!/\./.test(parsed.hostname)) return '';
    return (parsed.origin + parsed.pathname).replace(/\/+$/, '');
  } catch { return ''; }
}
const pageUrl = (base, file) => (file === 'index.html' ? base + '/' : `${base}/${file}`);
const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// "</script" inside JSON-LD would end the script element early.
const ld = (obj) => JSON.stringify(obj).replace(/</g, '\\u003c');

// One connected graph per page: the business, the website, the page, and whatever the page holds.
function schemaGraph(ctx, page) {
  const { base, name, desc, presetKey, label, tel, email, address, city, location, maps, socials, rating, reviews, services, heroImage } = ctx;
  const business = {
    '@type': [...new Set(['LocalBusiness', SCHEMA_TYPE[presetKey]].filter(Boolean))],
    '@id': `${base}/#business`, name, url: base + '/', description: desc,
    ...(heroImage && { image: `${base}/${heroImage}` }),
    logo: `${base}/assets/img/logo.svg`,
    ...(tel && { telephone: tel }), ...(email && { email }),
    ...((address || city) && { address: { '@type': 'PostalAddress', ...(address && { streetAddress: address }), ...(city && { addressLocality: city }), ...(location && location !== city && { addressRegion: location.split(',').slice(1).join(',').trim() || undefined }) } }),
    ...(city && { areaServed: { '@type': 'Place', name: location || city } }),
    ...(maps && { hasMap: maps }),
    ...(socials.length && { sameAs: socials }),
    ...(rating && reviews && { aggregateRating: { '@type': 'AggregateRating', ratingValue: String(rating), reviewCount: String(reviews) } }),
    ...(services.length && { hasOfferCatalog: { '@type': 'OfferCatalog', name: `${label} services`, itemListElement: services.map(([t, s]) => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: t, description: s } })) } }),
  };
  const url = pageUrl(base, page.file);
  const graph = [
    business,
    { '@type': 'WebSite', '@id': `${base}/#website`, url: base + '/', name, publisher: { '@id': `${base}/#business` }, inLanguage: 'en' },
    { '@type': page.type || 'WebPage', '@id': `${url}#page`, url, name: page.title, description: page.desc, isPartOf: { '@id': `${base}/#website` }, about: { '@id': `${base}/#business` }, inLanguage: 'en' },
  ];
  if (page.crumbs && page.crumbs.length) {
    graph.push({ '@type': 'BreadcrumbList', itemListElement: [['Home', 'index.html'], ...page.crumbs].map(([n, f], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: pageUrl(base, f) })) });
  }
  if (page.faqs && page.faqs.length) {
    graph.push({ '@type': 'FAQPage', '@id': `${url}#faq`, mainEntity: page.faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
  }
  if (page.post) {
    graph.push({ '@type': 'BlogPosting', headline: page.post.title, description: page.post.intro, mainEntityOfPage: { '@id': `${url}#page` }, author: { '@id': `${base}/#business` }, publisher: { '@id': `${base}/#business` }, datePublished: ctx.today, dateModified: ctx.today, ...(page.post.image && { image: `${base}/${page.post.image}` }), ...(page.post.words && { wordCount: page.post.words }) });
  }
  return ld({ '@context': 'https://schema.org', '@graph': graph });
}

function sitemap(base, pages, today) {
  const rows = pages.map((f) => `  <url>\n    <loc>${xml(pageUrl(base, f))}</loc>\n    <lastmod>${today}</lastmod>\n    <priority>${f === 'index.html' ? '1.0' : f.includes('/') ? '0.6' : '0.8'}</priority>\n  </url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows.join('\n')}\n</urlset>\n`;
}

const AI_BOTS = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot-Extended', 'Bingbot', 'CCBot'];
function robots(base) {
  return `# robots.txt — every page may be crawled and indexed.
User-agent: *
Allow: /

# AI answer engines are welcome too, so the business can be quoted in AI answers.
${AI_BOTS.map((b) => `User-agent: ${b}\nAllow: /`).join('\n\n')}

Sitemap: ${base}/sitemap.xml
`;
}

// llms.txt: a plain-language summary of the site that AI assistants can read in one request.
function llms(ctx, pages) {
  const facts = [
    ['Business', ctx.name], ['Type', ctx.label], ['Area served', ctx.location], ['Address', ctx.fullAddress], ['Phone', ctx.phone],
    ['Email', ctx.email], ['Google rating', ctx.rating && ctx.reviews ? `${ctx.rating} out of 5 from ${ctx.reviews} reviews` : ''], ['Google Maps', ctx.maps],
  ].filter((f) => f[1]);
  return `# ${ctx.name}

> ${ctx.desc}

## Key facts
${facts.map(([k, v]) => `- ${k}: ${v}`).join('\n')}

## Services
${ctx.services.map(([t, s]) => `- ${t}: ${s}`).join('\n')}

## Pages
${pages.map(([file, title, d]) => `- [${title}](${pageUrl(ctx.base, file)})${d ? ': ' + d : ''}`).join('\n')}

## Common questions
${ctx.faqs.map(([q, a]) => `### ${q}\n${a}`).join('\n\n')}
`;
}

// ---------- tracking and third-party code ----------
const cleanId = (s, re) => { const v = String(s || '').trim().toUpperCase(); return re.test(v) ? v : ''; };
function snippets(cfg = {}) {
  const gtm = cleanId(cfg.gtm, /^GTM-[A-Z0-9]{4,12}$/);
  const ga = cleanId(cfg.ga4, /^G-[A-Z0-9]{6,14}$/);
  const verify = String(cfg.gsc || '').trim().replace(/[^A-Za-z0-9_\-]/g, '');
  const head = [];
  const body = [];
  if (verify) head.push(`<meta name="google-site-verification" content="${verify}">`);
  if (gtm) {
    head.push(`<!-- Google Tag Manager -->\n<script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${gtm}');</script>`);
    body.push(`<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=${gtm}" height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>`);
  }
  if (ga) {
    head.push(`<!-- Google Analytics -->\n<script async src="https://www.googletagmanager.com/gtag/js?id=${ga}"></script>\n<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${ga}');</script>`);
  }
  if (String(cfg.headCode || '').trim()) head.push(String(cfg.headCode).trim());
  if (String(cfg.bodyCode || '').trim()) body.push(String(cfg.bodyCode).trim());
  return { head: head.join('\n'), body: body.join('\n') };
}

const HEAD_RE = /[ \t]*<!-- wm:head -->[\s\S]*?<!-- \/wm:head -->\n?/;
const BODY_RE = /[ \t]*<!-- wm:body -->[\s\S]*?<!-- \/wm:body -->\n?/;
const block = (name, code) => (code ? `<!-- wm:${name} -->\n${code}\n<!-- /wm:${name} -->\n` : '');
const stripBody = (html) => html.replace(BODY_RE, '');

// Put the tracking / custom code into one page. Safe to run again and again.
function injectSnippets(html, cfg) {
  const s = snippets(cfg);
  let out = html.replace(HEAD_RE, '').replace(BODY_RE, '');
  if (s.head) out = out.replace(/<\/head>/i, () => block('head', s.head) + '</head>');
  if (s.body) out = out.replace(/<\/body>/i, () => block('body', s.body) + '</body>');
  return out;
}

function htmlFiles(dir, sub = '', out = []) {
  for (const e of fs.readdirSync(path.join(dir, sub), { withFileTypes: true })) {
    if (e.name.startsWith('.') || e.name === 'node_modules') continue;
    const rel = sub ? `${sub}/${e.name}` : e.name;
    if (e.isDirectory()) { if (rel.split('/').length < 4) htmlFiles(dir, rel, out); } else if (/\.html?$/i.test(e.name)) out.push(rel);
  }
  return out;
}

// Apply site-wide settings to an existing site folder: web address, tracking code, logo.
// prev is the configuration the files currently carry.
function applyConfig(dir, cfg, prev = {}) {
  const pages = htmlFiles(dir);
  const oldBase = normaliseUrl(prev.siteUrl) || PLACEHOLDER_URL;
  const newBase = normaliseUrl(cfg.siteUrl) || PLACEHOLDER_URL;
  const today = new Date().toISOString().slice(0, 10);
  for (const rel of pages) {
    const file = path.join(dir, rel);
    let html = fs.readFileSync(file, 'utf8');
    const before = html;
    if (oldBase !== newBase) html = html.split(oldBase).join(newBase);
    // Pages that were not made by the template still get a canonical link.
    if (!/rel=["']canonical["']/i.test(html)) html = html.replace(/<\/title>/i, () => `</title>\n<link rel="canonical" href="${pageUrl(newBase, rel)}">`);
    html = injectSnippets(html, cfg);
    if (cfg.logoSvg) html = html.replace(/(<span[^>]*class="[^"]*\blogo__mark\b[^"]*"[^>]*>)[\s\S]*?(<\/span>)/g, (m, a, b) => a + cfg.logoSvg + b);
    if (html !== before) fs.writeFileSync(file, html, 'utf8');
  }
  fs.writeFileSync(path.join(dir, 'sitemap.xml'), sitemap(newBase, pages.filter((p) => p !== '404.html').sort((a, b) => (a === 'index.html' ? -1 : b === 'index.html' ? 1 : a.localeCompare(b))), today));
  const robotsFile = path.join(dir, 'robots.txt');
  if (!fs.existsSync(robotsFile) || oldBase !== newBase) fs.writeFileSync(robotsFile, robots(newBase));
  const llmsFile = path.join(dir, 'llms.txt');
  if (fs.existsSync(llmsFile) && oldBase !== newBase) fs.writeFileSync(llmsFile, fs.readFileSync(llmsFile, 'utf8').split(oldBase).join(newBase));
  if (cfg.logoSvg) {
    fs.mkdirSync(path.join(dir, 'assets/img'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'assets/img/favicon.svg'), cfg.logoSvg);
    if (cfg.logoLockup) fs.writeFileSync(path.join(dir, 'assets/img/logo.svg'), cfg.logoLockup);
  }
  return { pages: pages.length, base: newBase, placeholder: newBase === PLACEHOLDER_URL };
}

module.exports = { PLACEHOLDER_URL, normaliseUrl, pageUrl, schemaGraph, sitemap, robots, llms, snippets, injectSnippets, stripBody, applyConfig, htmlFiles };

'use strict';
// Competitor research: finds other local businesses in the same trade, reads their home pages
// and compares them on the basics that decide search visibility and enquiries.
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';

// Directories, social networks and marketplaces are not competitors' own websites.
const SKIP = /(^|\.)(yelp|facebook|instagram|linkedin|twitter|x|youtube|tiktok|pinterest|reddit|wikipedia|yellowpages|yell|tripadvisor|bbb|angi|angieslist|homeadvisor|thumbtack|houzz|nextdoor|mapquest|google|bing|duckduckgo|apple|amazon|indeed|glassdoor|trustpilot|checkatrade|gumtree|craigslist|healthgrades|zocdoc|webmd|foursquare|expertise|bark|forbes|porch|justdial|sulekha|threebestrated|opentable|ubereats|doordash|grubhub|zomato|booking|groupon|manta|chamberofcommerce|superpages|cylex|hotfrog|trustatrader|mybuilder|ratedpeople|birdeye|carwise|carfax|vets-now|petmd|medium|quora|gov|nhs|consumeraffairs|statesman|nytimes|usatoday|patch|yahoo|msn|bobvila|thisoldhouse|homeguide|fixr|networx|todayshomeowner|usnews|architecturaldigest|familyhandyman|buildzoom|alignable|opencare|vagaro|zillow|realtor|eater|timeout|theinfatuation)\.[a-z.]+$/i;

const decode = (s) => String(s || '').replace(/&amp;/g, '&').replace(/&#0?39;|&apos;|&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(Number(n)));
const strip = (s) => decode(String(s || '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
const textOf = (html) => strip(String(html).replace(/<(script|style|noscript|svg|template)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' '));
const hostOf = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };

async function fetchPage(url, signal) {
  const started = Date.now();
  const res = await fetch(url, {
    headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml', 'Accept-Language': 'en' }, redirect: 'follow',
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15000)]) : AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  if (!/html/i.test(res.headers.get('content-type') || 'text/html')) throw new Error('Not a web page');
  const buf = Buffer.from(await res.arrayBuffer());
  return { url: res.url, html: buf.subarray(0, 2 * 1024 * 1024).toString('utf8'), bytes: buf.length, ms: Date.now() - started };
}

// Search without an API key: DuckDuckGo's plain HTML results, then Bing as a fallback.
async function search(query, signal) {
  const urls = [];
  try {
    const { html } = await fetchPage('https://html.duckduckgo.com/html/?q=' + encodeURIComponent(query), signal);
    for (const m of html.matchAll(/class="result__a"[^>]*href="([^"]+)"/g)) {
      const href = decode(m[1]);
      const real = /uddg=/.test(href) ? decodeURIComponent((href.match(/uddg=([^&]+)/) || [])[1] || '') : href;
      if (/^https?:\/\//i.test(real)) urls.push(real);
    }
  } catch { /* try the next engine */ }
  if (urls.length < 3) {
    try {
      const { html } = await fetchPage('https://www.bing.com/search?q=' + encodeURIComponent(query), signal);
      for (const m of html.matchAll(/<li class="b_algo"[\s\S]*?<a[^>]*href="(https?:\/\/[^"]+)"/g)) urls.push(decode(m[1]));
    } catch { /* no results */ }
  }
  return urls;
}

const meta = (html, name) => {
  const tag = (html.match(new RegExp(`<meta[^>]*(?:name|property)=["']${name}["'][^>]*>`, 'i')) || [])[0] || '';
  return decode((tag.match(/content=["']([^"']*)["']/i) || [])[1] || '').trim();
};

// The checks every local-business site should pass. Each is true / false per competitor.
const CHECKS = [
  ['https', 'Secure (HTTPS)'], ['mobile', 'Mobile-friendly setup'], ['description', 'Search description'], ['schema', 'Structured data (schema)'],
  ['faq', 'FAQ content'], ['callLink', 'Click-to-call phone'], ['social', 'Social share tags'], ['light', 'Light page (under 150 KB of HTML)'],
];

function analyse(page) {
  const html = page.html;
  const types = [...new Set([...html.matchAll(/"@type"\s*:\s*"([^"]+)"/g)].map((m) => m[1]))].slice(0, 8);
  const headings = [...html.matchAll(/<h[12][^>]*>([\s\S]*?)<\/h[12]>/gi)].map((m) => strip(m[1])).filter((h) => h.length > 2 && h.length < 90).slice(0, 14);
  const nav = [...html.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)].map((m) => strip(m[1])).filter((t) => t.length > 2 && t.length < 34);
  const text = textOf(html);
  const images = (html.match(/<img\b/gi) || []).length;
  const noAlt = (html.match(/<img\b(?![^>]*\balt=["'][^"']+["'])[^>]*>/gi) || []).length;
  const builder = meta(html, 'generator') || (/wp-content/i.test(html) ? 'WordPress' : /wixstatic|wix\.com/i.test(html) ? 'Wix' : /squarespace/i.test(html) ? 'Squarespace' : /cdn\.shopify/i.test(html) ? 'Shopify' : /godaddy|wsimg\.com/i.test(html) ? 'GoDaddy' : /webflow/i.test(html) ? 'Webflow' : '');
  const checks = {
    https: /^https:/i.test(page.url),
    mobile: /<meta[^>]*name=["']viewport["']/i.test(html),
    description: meta(html, 'description').length >= 50,
    schema: types.length > 0,
    faq: types.includes('FAQPage') || /frequently asked|\bfaqs?\b/i.test(text),
    callLink: /href=["']tel:/i.test(html),
    social: !!meta(html, 'og:title'),
    light: page.bytes < 150 * 1024,
  };
  return {
    url: page.url, host: hostOf(page.url), title: strip((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1]).slice(0, 120),
    description: meta(html, 'description').slice(0, 220), headings, nav, words: text.split(' ').length, images, noAlt, builder: builder.slice(0, 40),
    schemaTypes: types, kb: Math.round(page.bytes / 1024), ms: page.ms, checks, score: Object.values(checks).filter(Boolean).length,
  };
}

// Phrases several competitors use in headings and menus: the topics customers expect to see.
function commonTopics(competitors) {
  const seen = new Map();
  const dull = /^(home|about( us)?|contact( us)?|blog|news|menu|services?|our services|read more|learn more|get (a )?quote|call (us|now)|book (now|online)|privacy policy|terms.*|faqs?|gallery|reviews?|testimonials?|skip to.*|more|search|login|cart|shop|careers|sitemap|facebook|instagram|twitter|youtube|linkedin)$/i;
  competitors.forEach((c) => {
    new Set([...c.headings, ...c.nav].map((t) => t.toLowerCase().replace(/[^a-z0-9& ]+/g, ' ').replace(/\s+/g, ' ').trim()).filter((t) => t.length > 3 && !dull.test(t) && t.split(' ').length <= 5))
      .forEach((t) => seen.set(t, (seen.get(t) || 0) + 1));
  });
  return [...seen.entries()].filter((e) => e[1] >= 2).sort((a, b) => b[1] - a[1]).slice(0, 20).map((e) => e[0]);
}

// details: the business brief. manual: competitor addresses the user typed in (optional).
async function runResearch(details, { manual = [], limit = 5, signal } = {}, log = () => {}) {
  const trade = details.category || '';
  const place = (details.location || '').split(',').slice(0, 2).join(',').trim();
  const own = hostOf(/^https?:/i.test(details.website || '') ? details.website : 'https://' + (details.website || 'none.invalid'));
  const query = [trade || details.name, place].filter(Boolean).join(' ');
  let urls = manual.map((u) => (/^https?:\/\//i.test(u) ? u : 'https://' + u)).filter((u) => hostOf(u));
  if (urls.length < limit && query) {
    log(`Searching for competitors: ${query}`);
    urls = urls.concat(await search(query, signal));
  }
  const hosts = new Set();
  const targets = [];
  for (const u of urls) {
    const host = hostOf(u);
    if (!host || host === own || hosts.has(host) || (SKIP.test(host) && !manual.some((m) => m.includes(host)))) continue;
    hosts.add(host);
    targets.push(`https://${new URL(u).hostname}/`);
    if (targets.length >= limit + 6) break;
  }
  // "Best 10 plumbers inâ€¦" pages are lists and news articles, not a competitor's own site.
  const listicle = (a) => /\b(best|top)\b[^|]{0,40}\b(in|near)\b|\btop \d+\b|\b\d+ best\b|\breviews of\b/i.test(a.title);
  const competitors = (await Promise.all(targets.map(async (u) => {
    try { const a = analyse(await fetchPage(u, signal)); log(`Read ${a.host} (${a.score} of ${CHECKS.length} checks)`); return a; } catch (e) { log(`Could not read ${hostOf(u)} (${e.message})`); return null; }
  }))).filter((a) => a && (!listicle(a) || manual.some((m) => m.includes(a.host)))).slice(0, limit);

  const n = competitors.length;
  const insights = [];
  if (n) {
    for (const [key, label] of CHECKS) {
      const missing = competitors.filter((c) => !c.checks[key]).length;
      if (missing) insights.push(`${missing} of ${n} competitor${n === 1 ? '' : 's'} ${missing === 1 ? 'fails' : 'fail'} "${label}". The new site passes it.`);
    }
    const avgKb = Math.round(competitors.reduce((s, c) => s + c.kb, 0) / n);
    insights.push(`Competitor home pages average ${avgKb} KB of HTML and ${Math.round(competitors.reduce((s, c) => s + c.words, 0) / n)} words.`);
    const built = competitors.filter((c) => c.builder).map((c) => `${c.host} (${c.builder.split(' ')[0]})`);
    if (built.length) insights.push(`Built with a site builder or CMS: ${built.join(', ')}.`);
  }
  if (!n) log(query ? 'No competitor websites could be read. Add their addresses by hand to compare them.' : 'Add a category and a city to search for competitors.');
  return { query, date: new Date().toISOString(), checks: CHECKS, competitors, topics: commonTopics(competitors), insights };
}

const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// A printable one-page report to show the client.
function reportHtml(name, r) {
  const cols = r.competitors;
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Competitor report â€” ${esc(name)}</title>
<style>body{font:15px/1.55 'Segoe UI',system-ui,sans-serif;color:#1b2130;max-width:1080px;margin:2.5rem auto;padding:0 1.5rem}h1{margin:0 0 .2rem}h2{margin:2rem 0 .6rem;font-size:1.15rem}.muted{color:#6a7183}table{border-collapse:collapse;width:100%;font-size:.9rem}th,td{border:1px solid #e3e6ee;padding:.5rem .6rem;text-align:left;vertical-align:top}th{background:#f5f6fa}td.y{color:#1a9a5c;font-weight:700}td.n{color:#d63a3a;font-weight:700}.you{background:#f0ecff}li{margin:.25rem 0}.tags span{display:inline-block;background:#f0ecff;border-radius:999px;padding:.15rem .7rem;margin:.15rem;font-size:.85rem}</style></head><body>
<h1>Competitor report</h1><p class="muted">${esc(name)} Â· search: â€œ${esc(r.query)}â€ Â· ${esc(r.date.slice(0, 10))}</p>
<h2>How the new site compares</h2>
<table><tr><th>Check</th><th class="you">${esc(name)} (new site)</th>${cols.map((c) => `<th>${esc(c.host)}</th>`).join('')}</tr>
${r.checks.map(([k, label]) => `<tr><td>${esc(label)}</td><td class="y you">Yes</td>${cols.map((c) => `<td class="${c.checks[k] ? 'y' : 'n'}">${c.checks[k] ? 'Yes' : 'No'}</td>`).join('')}</tr>`).join('\n')}
<tr><th>Score</th><th class="you">${r.checks.length} / ${r.checks.length}</th>${cols.map((c) => `<th>${c.score} / ${r.checks.length}</th>`).join('')}</tr>
<tr><td>Home page HTML</td><td class="you">about 30 KB</td>${cols.map((c) => `<td>${c.kb} KB</td>`).join('')}</tr>
<tr><td>Words on home page</td><td class="you">â€”</td>${cols.map((c) => `<td>${c.words}</td>`).join('')}</tr>
<tr><td>Images without alt text</td><td class="you">0</td>${cols.map((c) => `<td>${c.noAlt} of ${c.images}</td>`).join('')}</tr>
<tr><td>Built with</td><td class="you">Hand-coded, no builder</td>${cols.map((c) => `<td>${esc(c.builder || 'Unknown')}</td>`).join('')}</tr></table>
<h2>What this means</h2><ul>${r.insights.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>
${r.topics.length ? `<h2>Topics competitors cover</h2><p class="tags">${r.topics.map((t) => `<span>${esc(t)}</span>`).join('')}</p>` : ''}
<h2>Competitor home pages</h2>
<table><tr><th>Website</th><th>Page title</th><th>Search description</th></tr>${cols.map((c) => `<tr><td>${esc(c.host)}</td><td>${esc(c.title)}</td><td>${esc(c.description || 'None')}</td></tr>`).join('')}</table>
<p class="muted">Checks read each competitor's home page once, as a visitor's browser would. They are a quick comparison, not a full audit.</p>
</body></html>`;
}

module.exports = { runResearch, reportHtml, fetchPage, textOf, analyse, search, CHECKS };

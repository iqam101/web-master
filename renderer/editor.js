'use strict';
/* global wm, grapesjs */
// Visual editor. A page's <body> is loaded into GrapesJS and written back into the
// original file on save, so the <head>, shared CSS and JS stay exactly as generated.
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const folder = params.get('folder');
let page = params.get('page') || 'index.html';
let editor = null;
let original = '';
let base = '';
let dirty = false;
let serverBase = '';
let stacks = {};

const REL = '(?!https?:|data:|blob:|mailto:|tel:|\\/\\/|#|javascript:)';
const BLOCK_ICON = {
  section: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 10h10M7 14h6"/></svg>',
  heading: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 5v14M18 5v14M6 12h12"/></svg>',
  text: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 7h16M4 12h16M4 17h10"/></svg>',
  button: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="8" width="18" height="8" rx="4"/><path d="M9 12h6"/></svg>',
  image: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m21 16-5-5-8 8"/></svg>',
  columns: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="5" width="8" height="14" rx="1.5"/><rect x="13" y="5" width="8" height="14" rx="1.5"/></svg>',
  cards: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="2.5" y="6" width="5.5" height="12" rx="1.2"/><rect x="9.25" y="6" width="5.5" height="12" rx="1.2"/><rect x="16" y="6" width="5.5" height="12" rx="1.2"/></svg>',
  cta: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="2" y="6" width="20" height="12" rx="3"/><rect x="13" y="10.5" width="6" height="3" rx="1.5"/><path d="M5 12h5"/></svg>',
  quote: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M9 7H5v6h4l-2 4M19 7h-4v6h4l-2 4"/></svg>',
  divider: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 12h18"/></svg>',
};
// Blocks carry their own styles (falling back to the site's CSS variables) so they work in any site.
const BRAND = 'var(--brand,#2f5bea)';
const WRAP = 'max-width:1160px;margin:0 auto;padding:0 20px';
const BLOCKS = [
  ['section', 'Section', `<section style="padding:72px 0"><div style="${WRAP}"><h2>A new section</h2><p>Write something about the business here. Double-click to edit this text.</p></div></section>`],
  ['heading', 'Heading', '<h2>New heading</h2>'],
  ['text', 'Text', '<p>Double-click to edit this paragraph.</p>'],
  ['button', 'Button', `<a href="#" style="display:inline-block;padding:14px 26px;border-radius:999px;background:${BRAND};color:#fff;font-weight:700;text-decoration:none">Button text</a>`],
  ['image', 'Image', { type: 'image', style: { 'max-width': '100%', 'border-radius': '16px' } }],
  ['columns', '2 columns', `<section style="padding:72px 0"><div style="${WRAP};display:flex;gap:40px;flex-wrap:wrap;align-items:center"><div style="flex:1 1 320px"><h2>Heading</h2><p>Describe a service or a benefit here.</p></div><div style="flex:1 1 320px;min-height:260px;border-radius:20px;background:var(--soft,#eef1f7)"></div></div></section>`],
  ['cards', '3 cards', `<section style="padding:72px 0"><div style="${WRAP};display:flex;gap:24px;flex-wrap:wrap">${[1, 2, 3].map((n) => `<div style="flex:1 1 240px;padding:28px;border:1px solid #e4e8ec;border-radius:16px;background:#fff;box-shadow:0 10px 30px rgba(16,24,40,.08)"><h3>Card ${n}</h3><p>Short description goes here.</p></div>`).join('')}</div></section>`],
  ['cta', 'Call to action', `<section style="padding:72px 0"><div style="${WRAP}"><div style="background:${BRAND};color:#fff;border-radius:28px;padding:48px;display:flex;gap:24px;flex-wrap:wrap;align-items:center;justify-content:space-between"><div><h2 style="color:#fff;margin:0 0 8px">Ready to get started?</h2><p style="margin:0">Call today for a free, no-obligation quote.</p></div><a href="contact.html" style="display:inline-block;padding:14px 26px;border-radius:999px;background:#fff;color:#111;font-weight:700;text-decoration:none">Contact us</a></div></div></section>`],
  ['quote', 'Quote', `<blockquote style="margin:32px auto;max-width:760px;padding:24px 28px;border-left:4px solid ${BRAND};background:var(--soft,#f3f5f9);border-radius:0 16px 16px 0;font-size:1.15rem">“Add a customer quote here.”<br><strong style="font-size:.95rem">Customer name</strong></blockquote>`],
  ['divider', 'Divider', '<hr style="border:0;border-top:1px solid #e4e8ec;margin:40px 0">'],
];

function toast(text, isError) {
  const t = $('toast');
  t.textContent = text;
  t.className = 'toast' + (isError ? ' error' : '');
  t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { t.hidden = true; }, isError ? 6000 : 2200);
}
function setDirty(value) {
  dirty = value;
  $('btn-save').textContent = value ? 'Save •' : 'Save';
}
const pageDir = (p) => (p.includes('/') ? p.slice(0, p.lastIndexOf('/') + 1) : '');
const pageBase = (p) => `${serverBase}/${encodeURIComponent(folder)}/${pageDir(p).split('/').map(encodeURIComponent).join('/')}`;

// Make relative asset URLs absolute for the canvas; saving strips the prefix again.
function absolutise(html) {
  return html
    .replace(new RegExp(`\\b(src|poster)=(["'])${REL}`, 'gi'), `$1=$2${base}`)
    .replace(/\bsrcset=(["'])(.*?)\1/gi, (m, q, list) => `srcset=${q}${list.split(',').map((c) => { const s = c.trim(); return new RegExp('^' + REL).test(s) && s ? base + s : s; }).join(', ')}${q}`)
    .replace(new RegExp(`url\\((["']?)${REL}(?=[^)])`, 'gi'), `url($1${base}`);
}
const relativise = (text) => text.split(base).join('');

async function loadPage() {
  if (editor) { editor.destroy(); editor = null; }
  $('gjs').innerHTML = '';
  base = pageBase(page);
  original = await wm.readPage(folder, page);
  const doc = new DOMParser().parseFromString(original, 'text/html');
  const pageUrl = base + page.slice(pageDir(page).length);
  const sheets = [...doc.querySelectorAll('link[rel~="stylesheet"]')].map((l) => new URL(l.getAttribute('href'), pageUrl).href);
  const headCss = [...doc.head.querySelectorAll('style:not(#wm-styles)')].map((s) => absolutise(s.textContent)).join('\n');
  const ownCss = (doc.getElementById('wm-styles') || {}).textContent || '';
  const bodyMatch = original.match(/<body[^>]*>([\s\S]*)<\/body>/i);
  const bodyHtml = absolutise(bodyMatch ? bodyMatch[1] : doc.body.innerHTML);
  const up = '../'.repeat(pageDir(page).split('/').length - 1);
  const images = (await wm.images(folder)).map((rel) => base + up + rel);

  editor = grapesjs.init({
    container: '#gjs',
    height: '100%',
    width: 'auto',
    fromElement: false,
    storageManager: false,
    components: bodyHtml,
    style: absolutise(ownCss),
    protectedCss: '',
    allowScripts: 1,
    parser: { optionsHtml: { allowScripts: true, allowUnsafeAttr: true, allowUnsafeAttrValue: true } },
    canvas: { styles: sheets },
    panels: { defaults: [] },
    selectorManager: { componentFirst: true },
    deviceManager: { devices: [{ name: 'Desktop', width: '' }, { name: 'Tablet', width: '768px', widthMedia: '960px' }, { name: 'Mobile', width: '390px', widthMedia: '600px' }] },
    blockManager: { appendTo: '#blocks', blocks: BLOCKS.map(([id, label, content]) => ({ id, label, content, media: BLOCK_ICON[id], select: true })) },
    layerManager: { appendTo: '#layers' },
    traitManager: { appendTo: '#traits' },
    styleManager: {
      appendTo: '#styles',
      sectors: [
        { name: 'Text', open: true, properties: ['font-family', 'font-size', 'font-weight', 'color', 'line-height', 'letter-spacing', 'text-align'] },
        { name: 'Background & border', open: false, properties: ['background-color', 'border-radius', 'border', 'box-shadow', 'opacity'] },
        { name: 'Spacing', open: false, properties: ['margin', 'padding'] },
        { name: 'Size', open: false, properties: ['width', 'max-width', 'height', 'min-height'] },
        { name: 'Layout', open: false, properties: ['display', 'flex-direction', 'justify-content', 'align-items', 'flex-wrap'] },
      ],
    },
    assetManager: {
      assets: images,
      uploadFile: async (e) => {
        const files = e.dataTransfer ? e.dataTransfer.files : e.target.files;
        for (const f of files) {
          try {
            const rel = await wm.addImage(folder, f.name, await f.arrayBuffer());
            editor.AssetManager.add(base + up + rel);
          } catch (err) { toast(String(err.message || err), true); }
        }
      },
    },
  });

  editor.on('load', () => {
    const cdoc = editor.Canvas.getDocument();
    const style = cdoc.createElement('style');
    // Page-level <style> blocks, plus: never hide scroll-reveal content while editing.
    style.textContent = `${headCss}\n.reveal,[data-reveal],[data-aos],.fade-in,.fade-up,.animate{opacity:1!important;transform:none!important;visibility:visible!important}`;
    cdoc.head.appendChild(style);
    cdoc.documentElement.className = (doc.documentElement.className || '').replace(/\bno-js\b/, '');
    if (doc.body.className) editor.Canvas.getBody().classList.add(...doc.body.className.split(/\s+/).filter(Boolean));
    editor.UndoManager.clear();
    setDirty(false);
  });
  editor.on('update', () => setDirty(true));
  editor.on('component:selected', () => { $('style-hint').hidden = true; });
  editor.on('component:deselected', () => { $('style-hint').hidden = !!editor.getSelected(); });
  document.querySelectorAll('[data-device]').forEach((b) => b.classList.toggle('is-active', b.dataset.device === 'Desktop'));
}

async function save() {
  if (!editor) return;
  try {
    const inner = relativise(editor.getHtml().replace(/^\s*<body[^>]*>/i, '').replace(/<\/body>\s*$/i, ''));
    const css = relativise(editor.getCss({ avoidProtected: true }) || '').trim();
    let out = original.replace(/(<body[^>]*>)[\s\S]*(<\/body>)/i, (m, open, close) => `${open}\n${inner}\n${close}`);
    out = out.replace(/<style id="wm-styles">[\s\S]*?<\/style>\s*/i, '');
    if (css) out = out.replace(/<\/head>/i, () => `<style id="wm-styles">${css}</style>\n</head>`);
    await wm.savePage(folder, page, out);
    original = out;
    setDirty(false);
    toast('Saved');
    return true;
  } catch (err) {
    toast('Could not save: ' + String(err.message || err), true);
    return false;
  }
}
const okToLeave = () => !dirty || confirm('You have unsaved changes on this page. Leave without saving?');

// ---------- wiring ----------
$('btn-save').onclick = save;
$('btn-back').onclick = () => { if (okToLeave()) location.href = 'index.html'; };
$('btn-undo').onclick = () => editor && editor.UndoManager.undo();
$('btn-redo').onclick = () => editor && editor.UndoManager.redo();
$('btn-folder').onclick = () => wm.openFolder(folder);
$('btn-designs').onclick = async () => { if (!dirty || await save()) location.href = 'preview.html?folder=' + encodeURIComponent(folder) + '&page=' + encodeURIComponent(page); };
$('btn-preview').onclick = async () => { if (!dirty || await save()) wm.openBrowser(folder, page); };
$('page-select').onchange = async (e) => {
  if (!okToLeave()) { e.target.value = page; return; }
  page = e.target.value;
  await loadPage();
};
document.querySelectorAll('[data-device]').forEach((btn) => {
  btn.onclick = () => {
    if (!editor) return;
    editor.setDevice(btn.dataset.device);
    document.querySelectorAll('[data-device]').forEach((b) => b.classList.toggle('is-active', b === btn));
  };
});
document.querySelectorAll('.tabs button').forEach((btn) => {
  btn.onclick = () => {
    const side = btn.closest('.side');
    side.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('is-active', b === btn));
    side.querySelectorAll('.side__body').forEach((body) => { body.hidden = body.id !== btn.dataset.tab; });
  };
});
// ---------- site settings ----------
const clean = (err) => String(err.message || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
const node = (tag, props = {}, children = []) => { const n = Object.assign(document.createElement(tag), props); children.forEach((c) => n.append(c)); return n; };
let site = null;
let pickedLogo = '';
function showResearch(r) {
  const out = $('cfg-research-out');
  out.replaceChildren();
  $('cfg-report').hidden = !(r && r.competitors.length);
  if (!r) return;
  if (!r.competitors.length) { $('cfg-research-state').textContent = 'No competitor websites could be read. Add their addresses and run it again.'; return; }
  $('cfg-research-state').textContent = `${r.competitors.length} competitors compared on ${r.date.slice(0, 10)}`;
  const table = node('table', { className: 'compare' });
  table.append(node('tr', {}, [node('th', { textContent: 'Check' }), node('th', { textContent: 'This site' }), ...r.competitors.map((c) => node('th', { textContent: c.host }))]));
  r.checks.forEach(([key, label]) => table.append(node('tr', {}, [node('td', { textContent: label }), node('td', { className: 'y', textContent: 'Yes' }),
    ...r.competitors.map((c) => node('td', { className: c.checks[key] ? 'y' : 'n', textContent: c.checks[key] ? 'Yes' : 'No' }))])));
  out.append(table, node('ul', { className: 'insights' }, r.insights.map((t) => node('li', { textContent: t }))));
  if (r.topics.length) out.append(node('p', { className: 'muted', textContent: 'Topics competitors cover: ' + r.topics.join(', ') }));
}
function showLogos() {
  $('cfg-logo-section').hidden = !site.logos.length;
  $('cfg-logos').replaceChildren(...site.logos.map((l) => {
    const tile = node('button', { type: 'button', className: 'tile' + (l.id === pickedLogo ? ' is-on' : ''), title: l.label }, [
      node('img', { src: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(l.svg), alt: l.label })]);
    tile.onclick = () => { pickedLogo = l.id; showLogos(); };
    return tile;
  }));
}
async function openSiteSettings() {
  site = await wm.siteConfig(folder);
  const c = site.config;
  pickedLogo = c.logo || '';
  $('site-error').hidden = true;
  $('cfg-url').value = c.siteUrl || '';
  $('cfg-url-note').textContent = (site.placeholder ? 'No address set yet, so the search files use www.example.com. ' : '') + `Used in ${site.files.join(', ') || 'the sitemap and robots file'} and the canonical and sharing tags.`;
  $('cfg-gtm').value = c.gtm || ''; $('cfg-ga4').value = c.ga4 || ''; $('cfg-gsc').value = c.gsc || '';
  $('cfg-head').value = c.headCode || ''; $('cfg-body').value = c.bodyCode || '';
  $('cfg-stack').replaceChildren(...Object.entries(stacks).map(([id, st]) => node('option', { value: id, textContent: st.label, selected: id === (c.stack || 'static') })));
  $('cfg-stack-note').textContent = site.astro ? 'Astro project: ' + site.astro : 'With Astro chosen, the project is written next to the site folder and refreshed every time you save.';
  $('cfg-research-state').textContent = '';
  showLogos();
  showResearch(site.research);
  $('site-dialog').showModal();
}
$('btn-site').onclick = () => openSiteSettings().catch((err) => toast(clean(err), true));
$('site-close').onclick = () => $('site-dialog').close();
$('site-save').onclick = async () => {
  if (dirty && !(await save())) return;
  $('site-save').disabled = true;
  try {
    await wm.setSiteConfig(folder, { siteUrl: $('cfg-url').value, gtm: $('cfg-gtm').value, ga4: $('cfg-ga4').value, gsc: $('cfg-gsc').value, headCode: $('cfg-head').value, bodyCode: $('cfg-body').value, logo: pickedLogo, stack: $('cfg-stack').value });
    $('site-dialog').close();
    await loadPage();
    toast('Site settings saved on every page');
  } catch (err) { $('site-error').textContent = clean(err); $('site-error').hidden = false; $('site-dialog').scrollTop = 0; }
  $('site-save').disabled = false;
};
$('cfg-export').onclick = async () => {
  if (dirty && !(await save())) return;
  $('cfg-export').disabled = true;
  try { const out = await wm.exportAstro(folder); $('cfg-stack').value = 'astro'; $('cfg-stack-note').textContent = `Astro project written (${out.pages} pages): ${out.dir}`; }
  catch (err) { $('site-error').textContent = clean(err); $('site-error').hidden = false; }
  $('cfg-export').disabled = false;
};
$('cfg-research').onclick = async () => {
  $('cfg-research').disabled = true;
  $('cfg-research-state').textContent = 'Searching and reading competitor websites…';
  try { showResearch(await wm.research(folder, $('cfg-rivals').value.split(/\s+/).filter(Boolean))); }
  catch (err) { $('cfg-research-state').textContent = clean(err); }
  $('cfg-research').disabled = false;
};
$('cfg-report').onclick = () => wm.openReport(folder).catch((err) => toast(clean(err), true));

window.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); }
});

(async function init() {
  const appSettings = await wm.getSettings();
  serverBase = appSettings.serverBase;
  stacks = appSettings.stacks;
  $('site-name').textContent = folder;
  const pages = await wm.pages(folder);
  if (!pages.includes(page)) page = pages[0];
  $('page-select').replaceChildren(...pages.map((p) => Object.assign(document.createElement('option'), { value: p, textContent: p, selected: p === page })));
  await loadPage();
})().catch((err) => toast(String(err.message || err), true));

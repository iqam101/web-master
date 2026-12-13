'use strict';
const { app, BrowserWindow, ipcMain, dialog, shell, safeStorage, Menu } = require('electron');
const fs = require('fs');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const { safeJoin } = require('./src/images');
const { generateTemplateSite, restyle, isTemplateSite } = require('./src/generator/template');
const { nicheList, pickPreset } = require('./src/generator/presets');
const { generateAiSite } = require('./src/generator/ai');
const { PROVIDERS, listModels, chat, friendlyError } = require('./src/generator/providers');
const { writeContent } = require('./src/generator/content-ai');
const { designList, paletteList, pickPalette } = require('./src/generator/designs');
const { STACKS, exportAstro } = require('./src/generator/stack');
const { runResearch, reportHtml } = require('./src/research');
const seo = require('./src/generator/seo');
const logo = require('./src/generator/logo');

// Test hooks (used for automated screenshots only).
if (process.env.WM_USERDATA) app.setPath('userData', process.env.WM_USERDATA);

const MODELS = PROVIDERS.anthropic.models;
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon', '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.woff2': 'font/woff2', '.woff': 'font/woff', '.mp4': 'video/mp4', '.pdf': 'application/pdf' };
const IMG_EXT = /\.(jpe?g|png|webp|gif|svg)$/i;
const REPO = { owner: 'iqam101', repo: 'web-master' };

let win;
let port = 0;
let currentJob = null;

// ---------- settings & metadata ----------
const file = (name) => path.join(app.getPath('userData'), name);
const readJson = (name, fallback) => { try { return JSON.parse(fs.readFileSync(file(name), 'utf8')); } catch { return fallback; } };
const writeJson = (name, data) => { fs.mkdirSync(app.getPath('userData'), { recursive: true }); fs.writeFileSync(file(name), JSON.stringify(data, null, 2)); };

function defaultOutputDir() {
  const dl = path.join(app.getPath('downloads'), 'Websites');
  return fs.existsSync(dl) ? dl : path.join(app.getPath('documents'), 'Websites');
}
function settings() {
  const s = readJson('settings.json', {});
  return {
    outputDir: process.env.WM_OUTPUT || s.outputDir || defaultOutputDir(),
    model: MODELS[s.model] ? s.model : 'claude-opus-5-5',
    apiKeyEnc: s.apiKeyEnc || '',
    provider: PROVIDERS[s.provider] ? s.provider : 'anthropic',
    ai: s.ai || {}, // { [provider]: { keyEnc, model, base } }
    updateTokenEnc: s.updateTokenEnc || '',
    autoCheck: s.autoCheck !== false,
  };
}
function decrypt(enc) {
  if (enc && safeStorage.isEncryptionAvailable()) {
    try { return safeStorage.decryptString(Buffer.from(enc, 'base64')); } catch { /* fall through */ }
  }
  return '';
}
function encrypt(value) {
  if (!safeStorage.isEncryptionAvailable()) throw new Error('Secure storage is not available on this computer, so it was not saved.');
  return safeStorage.encryptString(value).toString('base64');
}
const apiKey = () => decrypt(settings().apiKeyEnc) || process.env.ANTHROPIC_API_KEY || '';
// Connection details for one AI provider: { provider, key, model, base }.
function providerCfg(id) {
  const s = settings();
  const meta = PROVIDERS[id];
  const own = s.ai[id] || {};
  if (id === 'anthropic') return { provider: id, key: apiKey(), model: s.model, base: '' };
  return { provider: id, key: decrypt(own.keyEnc), model: own.model || meta.defaultModel, base: meta.fixedBase ? meta.base : (own.base || meta.base) };
}
const astroDir = (folder) => safeJoin(settings().outputDir, folder + ' (Astro source)');
const siteMeta = (folder) => readJson('sites.json', {})[siteDir(folder).toLowerCase()] || {};
function saveSiteMeta(folder, patch) {
  const all = readJson('sites.json', {});
  const key = siteDir(folder).toLowerCase();
  all[key] = { ...(all[key] || {}), ...patch };
  writeJson('sites.json', all);
  return all[key];
}
// The logo files for a site, drawn from its saved details. Empty when the details are unknown.
function logoFiles(meta, id) {
  if (!id || !meta.details || !meta.details.name) return {};
  const preset = pickPreset(meta.details, (meta.options || {}).niche);
  const palette = pickPalette((meta.options || {}).palette) || preset.palette;
  return { logoSvg: logo.mark(id, meta.details.name, palette, preset.key), logoLockup: logo.lockup(id, meta.details.name, palette, preset.key) };
}
let astroTimer = null;
function queueAstro(folder) {
  clearTimeout(astroTimer);
  astroTimer = setTimeout(() => {
    const m = siteMeta(folder);
    exportAstro(siteDir(folder), astroDir(folder), { name: folder, siteUrl: seo.normaliseUrl((m.config || {}).siteUrl) }).catch(() => {});
  }, 1500);
}
const updateToken = () => decrypt(settings().updateTokenEnc) || process.env.WM_UPDATE_TOKEN || '';
const hash = (s) => crypto.createHash('md5').update(s.toLowerCase()).digest('hex');
const siteDir = (folder) => safeJoin(settings().outputDir, folder);
const siteUrl = (folder, page = 'index.html') => `http://127.0.0.1:${port}/${encodeURIComponent(folder)}/${page.split('/').map(encodeURIComponent).join('/')}`;

// ---------- local static server (preview + editor canvas) ----------
function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      try {
        const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '');
        let target = safeJoin(settings().outputDir, rel);
        if (fs.existsSync(target) && fs.statSync(target).isDirectory()) target = path.join(target, 'index.html');
        if (!fs.existsSync(target)) { res.writeHead(404); return res.end('Not found'); }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(target).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' });
        fs.createReadStream(target).pipe(res);
      } catch { res.writeHead(400); res.end('Bad request'); }
    });
    server.listen(0, '127.0.0.1', () => { port = server.address().port; resolve(); });
  });
}

// ---------- thumbnails ----------
const thumbPath = (dir) => path.join(app.getPath('userData'), 'thumbs', hash(dir) + '.png');
let thumbQueue = Promise.resolve();
function queueThumb(folder, force) {
  const dir = siteDir(folder);
  const out = thumbPath(dir);
  if (!force && fs.existsSync(out)) return;
  thumbQueue = thumbQueue.then(async () => {
    const shot = new BrowserWindow({ show: false, width: 1280, height: 800, useContentSize: true, frame: false });
    try {
      await shot.loadURL(siteUrl(folder));
      await new Promise((r) => setTimeout(r, 1500));
      const image = await shot.webContents.capturePage();
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, image.resize({ width: 640 }).toPNG());
      if (win && !win.isDestroyed()) win.webContents.send('sites:changed');
    } catch { /* thumbnail is optional */ } finally { shot.destroy(); }
  });
}

// ---------- site helpers ----------
function listSites() {
  const root = settings().outputDir;
  const meta = readJson('sites.json', {});
  if (!fs.existsSync(root)) return [];
  return fs.readdirSync(root, { withFileTypes: true })
    .filter((e) => e.isDirectory() && fs.existsSync(path.join(root, e.name, 'index.html')))
    .map((e) => {
      const dir = path.join(root, e.name);
      const t = thumbPath(dir);
      const hasThumb = fs.existsSync(t);
      if (!hasThumb) queueThumb(e.name);
      const m = meta[dir.toLowerCase()] || {};
      return {
        folder: e.name, dir, url: siteUrl(e.name), mode: m.mode || '', stack: (m.config || {}).stack || '', created: m.created || fs.statSync(dir).birthtimeMs,
        thumb: hasThumb ? 'file:///' + t.replace(/\\/g, '/') + '?v=' + fs.statSync(t).mtimeMs : '',
      };
    })
    .sort((a, b) => b.created - a.created);
}
function walk(root, test, dir = root, depth = 0, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.') || e.name === 'node_modules') continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) { if (depth < 4) walk(root, test, full, depth + 1, out); }
    else if (test.test(e.name)) out.push(path.relative(root, full).replace(/\\/g, '/'));
  }
  return out;
}
function uniqueFolder(name) {
  const base = (name || 'New site').replace(/[<>:"/\\|?*\x00-\x1f]/g, '').replace(/\s+/g, ' ').replace(/[. ]+$/, '').trim().slice(0, 60) || 'New site';
  const root = settings().outputDir;
  let folder = base;
  for (let i = 2; fs.existsSync(path.join(root, folder)); i++) folder = `${base} (${i})`;
  return folder;
}

// ---------- IPC ----------
function registerIpc() {
  ipcMain.handle('settings:get', () => {
    const s = settings();
    return {
      outputDir: s.outputDir, model: s.model, models: MODELS, hasKey: !!apiKey(), serverBase: `http://127.0.0.1:${port}`,
      provider: s.provider,
      providers: Object.entries(PROVIDERS).map(([id, p]) => { const c = providerCfg(id); return { id, label: p.label, keyHelp: p.keyHelp, hasKey: !!c.key, model: c.model, base: c.base, fixedBase: !!p.fixedBase || id === 'anthropic', models: p.models || null }; }),
      designs: designList(), palettes: paletteList(), stacks: STACKS,
      niches: nicheList(), hasUpdateToken: !!updateToken(), autoCheck: s.autoCheck, version: app.getVersion(), packaged: app.isPackaged, repo: `${REPO.owner}/${REPO.repo}`,
    };
  });
  ipcMain.handle('settings:set', (_e, patch) => {
    const s = readJson('settings.json', {});
    if (typeof patch.outputDir === 'string' && patch.outputDir.trim()) s.outputDir = patch.outputDir.trim();
    if (MODELS[patch.model]) s.model = patch.model;
    if (typeof patch.apiKey === 'string') {
      const key = patch.apiKey.trim();
      s.apiKeyEnc = key ? encrypt(key) : '';
    }
    if (typeof patch.updateToken === 'string') {
      const token = patch.updateToken.trim();
      s.updateTokenEnc = token ? encrypt(token) : '';
    }
    if (typeof patch.autoCheck === 'boolean') s.autoCheck = patch.autoCheck;
    if (PROVIDERS[patch.provider]) s.provider = patch.provider;
    // patch.ai: { id, key?, model?, base? } for OpenRouter, Pi Nexus or a custom provider.
    if (patch.ai && PROVIDERS[patch.ai.id] && patch.ai.id !== 'anthropic') {
      s.ai = s.ai || {};
      const own = s.ai[patch.ai.id] = s.ai[patch.ai.id] || {};
      if (typeof patch.ai.key === 'string') own.keyEnc = patch.ai.key.trim() ? encrypt(patch.ai.key.trim()) : '';
      if (typeof patch.ai.model === 'string') own.model = patch.ai.model.trim().slice(0, 200);
      if (typeof patch.ai.base === 'string') {
        const base = patch.ai.base.trim();
        if (base && !/^https?:\/\/[^\s]+$/i.test(base)) throw new Error('The API address must start with https://');
        own.base = base;
      }
    }
    writeJson('settings.json', s);
    return true;
  });
  ipcMain.handle('settings:pickDir', async () => {
    const r = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'], defaultPath: settings().outputDir });
    return r.canceled ? '' : r.filePaths[0];
  });

  ipcMain.handle('ai:models', (_e, id) => listModels(providerCfg(id)));
  ipcMain.handle('ai:test', async (_e, id) => {
    const cfg = providerCfg(id);
    if (!cfg.key) throw new Error('Save an API key first.');
    try {
      const reply = await chat(cfg, { system: 'Reply with the single word: ready', user: 'Are you there?', maxTokens: 200 });
      return `${PROVIDERS[id].label} answered with ${cfg.model}: "${reply.trim().slice(0, 60)}"`;
    } catch (err) { throw new Error(friendlyError(err)); }
  });
  ipcMain.handle('logo:variants', (_e, details, niche) => {
    const preset = pickPreset(details || {}, niche);
    return logo.variants((details && details.name) || 'Your Business', preset.palette, preset.key);
  });

  ipcMain.handle('sites:list', () => listSites());
  ipcMain.handle('sites:openFolder', (_e, folder) => shell.openPath(folder ? siteDir(folder) : settings().outputDir));
  ipcMain.handle('sites:openBrowser', (_e, folder, page) => shell.openExternal(siteUrl(folder, page || 'index.html')));
  ipcMain.handle('sites:trash', async (_e, folder) => {
    const r = await dialog.showMessageBox(win, { type: 'warning', buttons: ['Move to Recycle Bin', 'Cancel'], defaultId: 1, cancelId: 1, message: `Delete "${folder}"?`, detail: 'The whole site folder will be moved to the Recycle Bin.' });
    if (r.response !== 0) return false;
    await shell.trashItem(siteDir(folder));
    if (fs.existsSync(astroDir(folder))) await shell.trashItem(astroDir(folder)).catch(() => {});
    return true;
  });

  ipcMain.handle('site:pages', (_e, folder) => walk(siteDir(folder), /\.html?$/i).sort((a, b) => (a.split('/').length - b.split('/').length) || (a === 'index.html' ? -1 : b === 'index.html' ? 1 : a.localeCompare(b))));
  ipcMain.handle('site:images', (_e, folder) => walk(siteDir(folder), IMG_EXT));
  // The editor never sees the tracking code at the end of the page, so it cannot run or be broken there.
  ipcMain.handle('site:read', (_e, folder, page) => seo.stripBody(fs.readFileSync(safeJoin(siteDir(folder), page), 'utf8')));
  ipcMain.handle('site:save', (_e, folder, page, html) => {
    if (!/\.html?$/i.test(page)) throw new Error('Only HTML pages can be saved');
    const dir = siteDir(folder);
    const target = safeJoin(dir, page);
    // Keep the very first version of every page the editor touches.
    const backup = path.join(app.getPath('userData'), 'backups', hash(dir), page.replace(/[\\/]/g, '__'));
    if (fs.existsSync(target) && !fs.existsSync(backup)) { fs.mkdirSync(path.dirname(backup), { recursive: true }); fs.copyFileSync(target, backup); }
    const config = siteMeta(folder).config || {};
    fs.writeFileSync(target, seo.injectSnippets(html, config), 'utf8');
    if (page === 'index.html') queueThumb(folder, true);
    if (config.stack === 'astro') queueAstro(folder);
    return true;
  });
  ipcMain.handle('site:addImage', (_e, folder, name, data) => {
    const dir = siteDir(folder);
    const clean = path.basename(name).replace(/[^\w.\-]+/g, '-').toLowerCase();
    if (!/\.(jpe?g|png|webp|gif|svg)$/.test(clean)) throw new Error('Unsupported image type');
    const base = fs.existsSync(path.join(dir, 'images')) && !fs.existsSync(path.join(dir, 'assets')) ? 'images' : 'assets/img';
    let rel = `${base}/${clean}`;
    for (let i = 2; fs.existsSync(path.join(dir, rel)); i++) rel = `${base}/${clean.replace(/(\.\w+)$/, `-${i}$1`)}`;
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), Buffer.from(data));
    return rel;
  });

  // ---------- site settings: web address, tracking code, logo, stack ----------
  ipcMain.handle('site:config', (_e, folder) => {
    const m = siteMeta(folder);
    const dir = siteDir(folder);
    const home = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
    const preset = m.details ? pickPreset(m.details, (m.options || {}).niche) : null;
    return {
      config: m.config || {}, research: m.research || null, mode: m.mode || '',
      logos: preset && /class="[^"]*\blogo__mark\b/.test(home) ? logo.variants(m.details.name, pickPalette((m.options || {}).palette) || preset.palette, preset.key) : [],
      astro: fs.existsSync(astroDir(folder)) ? astroDir(folder) : '', placeholder: !seo.normaliseUrl((m.config || {}).siteUrl),
      files: ['sitemap.xml', 'robots.txt', 'llms.txt'].filter((f) => fs.existsSync(path.join(dir, f))),
    };
  });
  ipcMain.handle('site:setConfig', async (_e, folder, patch) => {
    const m = siteMeta(folder);
    const prev = m.config || {};
    const next = { ...prev };
    for (const key of ['siteUrl', 'gtm', 'ga4', 'gsc', 'headCode', 'bodyCode', 'logo', 'stack']) if (typeof patch[key] === 'string') next[key] = patch[key].trim();
    if (next.siteUrl && !seo.normaliseUrl(next.siteUrl)) throw new Error('That web address does not look right. Use something like www.business.com');
    if (next.gtm && !/^GTM-[A-Z0-9]{4,12}$/i.test(next.gtm)) throw new Error('A Google Tag Manager ID looks like GTM-ABC1234.');
    if (next.ga4 && !/^G-[A-Z0-9]{6,14}$/i.test(next.ga4)) throw new Error('A Google Analytics ID looks like G-ABC123DEF4.');
    if (!STACKS[next.stack]) next.stack = prev.stack || 'static';
    const result = seo.applyConfig(siteDir(folder), { ...next, ...(next.logo !== prev.logo ? logoFiles(m, next.logo) : {}) }, prev);
    saveSiteMeta(folder, { config: next });
    if (next.logo !== prev.logo) queueThumb(folder, true);
    if (next.stack === 'astro') await exportAstro(siteDir(folder), astroDir(folder), { name: folder, siteUrl: seo.normaliseUrl(next.siteUrl) });
    return result;
  });
  // ---------- look: design template and colour scheme of an existing site ----------
  ipcMain.handle('site:look', (_e, folder) => {
    const m = siteMeta(folder);
    const dir = siteDir(folder);
    const home = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
    const current = (home.match(/<body\b[^>]*\bclass="[^"]*\bt-([a-z]+)\b/) || [])[1] || '';
    const preset = m.details ? pickPreset(m.details, (m.options || {}).niche) : null;
    return {
      canSwitch: isTemplateSite(dir), design: current, palette: (m.options || {}).palette || '',
      designs: designList(), palettes: paletteList(), own: preset ? { brand: preset.palette.brand, accent: preset.palette.accent, ink: preset.palette.ink } : null,
      url: siteUrl(folder), pages: walk(dir, /\.html?$/i).filter((p) => p !== '404.html').sort((a, b) => (a.split('/').length - b.split('/').length) || (a === 'index.html' ? -1 : b === 'index.html' ? 1 : a.localeCompare(b))),
    };
  });
  ipcMain.handle('site:restyle', async (_e, folder, look) => {
    const m = siteMeta(folder);
    const dir = siteDir(folder);
    const options = { ...(m.options || {}) };
    if (typeof look.design === 'string') options.design = look.design;
    if (typeof look.palette === 'string') options.palette = pickPalette(look.palette) ? look.palette : '';
    // A site made before its details were kept: remember its first colours and fonts as its own.
    let base = m.base || null;
    if (!m.details && !base) {
      const sheet = fs.readFileSync(path.join(dir, 'assets/css/style.css'), 'utf8');
      const v = (name) => (sheet.match(new RegExp('--' + name + ':([^;}]+)')) || [])[1];
      const font = (name) => ((v(name) || '').match(/'([^']+)'/) || [])[1];
      if (v('brand')) base = { palette: { ink: v('ink'), brand: v('brand'), brandDark: v('brand-dark'), accent: v('accent'), soft: v('soft') }, fonts: { head: font('head') || 'Sora', body: font('body') || 'Inter' } };
    }
    const result = await restyle(dir, { details: m.details || {}, niche: options.niche, design: options.design, palette: options.palette, base });
    const saved = saveSiteMeta(folder, { options, ...(base && { base }) });
    const config = saved.config || {};
    if (saved.details) seo.applyConfig(dir, { ...config, ...logoFiles(saved, config.logo || 'square') }, config);
    queueThumb(folder, true);
    if (config.stack === 'astro') queueAstro(folder);
    return result;
  });
  ipcMain.handle('site:exportAstro', async (_e, folder) => {
    const m = siteMeta(folder);
    const out = await exportAstro(siteDir(folder), astroDir(folder), { name: folder, siteUrl: seo.normaliseUrl((m.config || {}).siteUrl) });
    saveSiteMeta(folder, { config: { ...(m.config || {}), stack: 'astro' } });
    shell.openPath(out.dir);
    return out;
  });
  ipcMain.handle('site:research', async (_e, folder, competitors) => {
    const m = siteMeta(folder);
    if (!m.details) throw new Error('This site was not created in Web Master, so its business details are not known.');
    const research = await runResearch(m.details, { manual: Array.isArray(competitors) ? competitors.slice(0, 8) : [] });
    saveSiteMeta(folder, { research });
    return research;
  });
  ipcMain.handle('site:report', (_e, folder) => {
    const m = siteMeta(folder);
    if (!m.research || !m.research.competitors.length) throw new Error('Run the competitor research first.');
    const out = path.join(app.getPath('userData'), 'reports', hash(siteDir(folder)) + '.html');
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, reportHtml(folder, m.research));
    return shell.openPath(out);
  });

  ipcMain.handle('generate:start', async (_e, { details, mode, options }) => {
    if (currentJob) throw new Error('A site is already being generated.');
    const s = settings();
    fs.mkdirSync(s.outputDir, { recursive: true });
    const folder = uniqueFolder(details.name);
    const dir = path.join(s.outputDir, folder);
    const log = (text) => { if (win && !win.isDestroyed()) win.webContents.send('generate:log', String(text)); };
    const abort = new AbortController();
    currentJob = abort;
    try {
      const opts = options || {};
      const config = { siteUrl: seo.normaliseUrl(opts.siteUrl || details.website) ? (opts.siteUrl || details.website) : '', logo: opts.logo || 'square', stack: STACKS[opts.stack] ? opts.stack : 'static' };
      let research = null;
      if (opts.research) {
        research = await runResearch(details, { manual: opts.competitors || [], signal: abort.signal }, log);
        research.insights.slice(0, 4).forEach((line) => log(line));
      }
      if (abort.signal.aborted) throw new Error('Cancelled');
      if (mode === 'ai') {
        const key = apiKey();
        if (!key) throw new Error('Add your Anthropic API key in Settings to use the full AI build.');
        log(`Researching ${details.name} with ${MODELS[s.model]}. This usually takes several minutes.`);
        await generateAiSite(details, dir, opts, log, { apiKey: key, model: s.model, signal: abort.signal });
        seo.applyConfig(dir, config, {});
      } else {
        let content = null;
        if (mode === 'content') {
          const cfg = providerCfg(s.provider);
          if (!cfg.key) throw new Error(`Add your ${PROVIDERS[s.provider].label} API key in Settings to use AI-written content.`);
          log(`Writing with ${PROVIDERS[s.provider].label} (${cfg.model || 'no model chosen'})`);
          content = await writeContent({ details, preset: pickPreset(details, opts.niche), research, options: opts, cfg, signal: abort.signal }, log);
        }
        await generateTemplateSite(details, dir, { ...opts, siteUrl: config.siteUrl, content }, log);
      }
      if (config.stack === 'astro') {
        const out = await exportAstro(dir, astroDir(folder), { name: details.name, siteUrl: seo.normaliseUrl(config.siteUrl) });
        log(`Astro project written: ${path.basename(out.dir)} (${out.pages} pages)`);
      }
      const meta = readJson('sites.json', {});
      meta[dir.toLowerCase()] = { mode, created: Date.now(), details, options: { niche: opts.niche || '', design: opts.design || 'classic', palette: pickPalette(opts.palette) ? opts.palette : '' }, config, research };
      writeJson('sites.json', meta);
      queueThumb(folder, true);
      log('Done.');
      return { folder };
    } catch (err) {
      // Leave a usable partial site in place; otherwise clear the empty folder away.
      if (fs.existsSync(dir) && !fs.existsSync(path.join(dir, 'index.html'))) await shell.trashItem(dir).catch(() => {});
      throw new Error(abort.signal.aborted ? 'Cancelled.' : friendlyError(err));
    } finally {
      currentJob = null;
    }
  });
  ipcMain.handle('generate:cancel', () => { if (currentJob) currentJob.abort(); return true; });

  // ---------- updates (GitHub releases) ----------
  ipcMain.handle('app:version', () => app.getVersion());
  // Check only: { status: 'current' | 'available' | 'ready' | 'dev' | 'error' }
  ipcMain.handle('update:check', () => checkForUpdate());
  // Check, then download the new version inside the app. Ends at 'ready' (restart to install).
  ipcMain.handle('update:download', async () => {
    const found = await checkForUpdate();
    if (found.status !== 'available') return found;
    try {
      const u = updater();
      u.removeAllListeners('download-progress');
      u.on('download-progress', (p) => { if (win && !win.isDestroyed()) win.webContents.send('update:progress', Math.round(p.percent)); });
      await u.downloadUpdate();
      readyVersion = found.version;
      return { status: 'ready', version: found.version };
    } catch (err) {
      return updateError(err);
    }
  });
  ipcMain.handle('update:install', () => { if (readyVersion) require('electron-updater').autoUpdater.quitAndInstall(true, true); });
  ipcMain.handle('update:openReleases', () => shell.openExternal(`https://github.com/${REPO.owner}/${REPO.repo}/releases/latest`));
}

// ---------- updates ----------
let readyVersion = '';
function updater() {
  const { autoUpdater } = require('electron-updater');
  autoUpdater.logger = null;
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = !process.env.WM_SHOT; // never install from an automated test run
  // The releases live in a private repository, so the saved access token is sent with every request.
  const token = updateToken();
  autoUpdater.setFeedURL(token ? { provider: 'github', ...REPO, private: true, token } : { provider: 'github', ...REPO });
  return autoUpdater;
}
function updateError(err) {
  const raw = String((err && err.message) || err).split('\n')[0];
  const denied = /\b(401|403|404)\b|not found|bad credentials|authentication/i.test(raw);
  let message = raw.slice(0, 200);
  if (denied) {
    message = updateToken()
      ? 'GitHub did not accept the update access token. Check that it can read the releases of ' + `${REPO.owner}/${REPO.repo}` + ' and has not expired.'
      : 'The update could not be read from GitHub. Try again in a few minutes.';
  } else if (/ENOTFOUND|ECONNREFUSED|ETIMEDOUT|ERR_INTERNET|ERR_NAME|ERR_NETWORK/i.test(raw)) {
    message = 'Could not reach GitHub. Check the internet connection and try again.';
  }
  return { status: 'error', message, needsToken: denied };
}
async function checkForUpdate() {
  if (readyVersion) return { status: 'ready', version: readyVersion };
  if (!app.isPackaged) return { status: 'dev', version: app.getVersion() };
  try {
    const result = await updater().checkForUpdates();
    if (!result || !result.isUpdateAvailable) return { status: 'current', version: app.getVersion() };
    return { status: 'available', version: result.updateInfo.version };
  } catch (err) {
    return updateError(err);
  }
}

// ---------- window ----------
async function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 920, minWidth: 1000, minHeight: 640, backgroundColor: '#f5f6fa', title: 'Web Master',
    show: !process.env.WM_SHOT,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false },
  });
  Menu.setApplicationMenu(null);
  if (!process.env.WM_SHOT) win.maximize();
  // Links inside previews and the editor open in the real browser, never in the app window.
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/i.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file://')) e.preventDefault(); });

  const [page, query] = (process.env.WM_PAGE || 'index.html').split('?');
  await win.loadFile(path.join(__dirname, 'renderer', page), query ? { search: query } : undefined);

  if (process.env.WM_SHOT) {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    await wait(1500);
    if (process.env.WM_EVAL) { try { console.log('EVAL:', JSON.stringify(await win.webContents.executeJavaScript(process.env.WM_EVAL))); } catch (e) { console.log('EVAL ERROR:', e.message); } }
    await wait(Number(process.env.WM_DELAY || 2500));
    win.show();
    await wait(600);
    fs.writeFileSync(process.env.WM_SHOT, (await win.webContents.capturePage()).toPNG());
    app.quit();
  }
}

app.whenReady().then(async () => {
  await startServer();
  registerIpc();
  await createWindow();
  // Quiet check a few seconds after start; the header button lights up when there is a new version.
  if (app.isPackaged && settings().autoCheck && !process.env.WM_SHOT) {
    setTimeout(async () => {
      const found = await checkForUpdate();
      if (found.status === 'available' && win && !win.isDestroyed()) win.webContents.send('update:available', found.version);
    }, 5000);
  }
});
app.on('window-all-closed', () => app.quit());

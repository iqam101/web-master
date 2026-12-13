'use strict';
const { app, BrowserWindow, ipcMain, dialog, shell, safeStorage, Menu } = require('electron');
const fs = require('fs');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const { safeJoin } = require('./src/images');
const { generateTemplateSite } = require('./src/generator/template');
const { nicheList } = require('./src/generator/presets');
const { generateAiSite, friendlyError } = require('./src/generator/ai');

// Test hooks (used for automated screenshots only).
if (process.env.WM_USERDATA) app.setPath('userData', process.env.WM_USERDATA);

const MODELS = { 'claude-opus-5-5': 'Claude Opus 5.5 (best quality)', 'claude-sonnet-5-5': 'Claude Sonnet 5.5 (faster, cheaper)' };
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
        folder: e.name, dir, url: siteUrl(e.name), mode: m.mode || '', created: m.created || fs.statSync(dir).birthtimeMs,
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
    writeJson('settings.json', s);
    return true;
  });
  ipcMain.handle('settings:pickDir', async () => {
    const r = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'], defaultPath: settings().outputDir });
    return r.canceled ? '' : r.filePaths[0];
  });

  ipcMain.handle('sites:list', () => listSites());
  ipcMain.handle('sites:openFolder', (_e, folder) => shell.openPath(folder ? siteDir(folder) : settings().outputDir));
  ipcMain.handle('sites:openBrowser', (_e, folder, page) => shell.openExternal(siteUrl(folder, page || 'index.html')));
  ipcMain.handle('sites:trash', async (_e, folder) => {
    const r = await dialog.showMessageBox(win, { type: 'warning', buttons: ['Move to Recycle Bin', 'Cancel'], defaultId: 1, cancelId: 1, message: `Delete "${folder}"?`, detail: 'The whole site folder will be moved to the Recycle Bin.' });
    if (r.response !== 0) return false;
    await shell.trashItem(siteDir(folder));
    return true;
  });

  ipcMain.handle('site:pages', (_e, folder) => walk(siteDir(folder), /\.html?$/i).sort((a, b) => (a.split('/').length - b.split('/').length) || (a === 'index.html' ? -1 : b === 'index.html' ? 1 : a.localeCompare(b))));
  ipcMain.handle('site:images', (_e, folder) => walk(siteDir(folder), IMG_EXT));
  ipcMain.handle('site:read', (_e, folder, page) => fs.readFileSync(safeJoin(siteDir(folder), page), 'utf8'));
  ipcMain.handle('site:save', (_e, folder, page, html) => {
    if (!/\.html?$/i.test(page)) throw new Error('Only HTML pages can be saved');
    const dir = siteDir(folder);
    const target = safeJoin(dir, page);
    // Keep the very first version of every page the editor touches.
    const backup = path.join(app.getPath('userData'), 'backups', hash(dir), page.replace(/[\\/]/g, '__'));
    if (fs.existsSync(target) && !fs.existsSync(backup)) { fs.mkdirSync(path.dirname(backup), { recursive: true }); fs.copyFileSync(target, backup); }
    fs.writeFileSync(target, html, 'utf8');
    if (page === 'index.html') queueThumb(folder, true);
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
      if (mode === 'ai') {
        const key = apiKey();
        if (!key) throw new Error('Add your Anthropic API key in Settings to use AI research.');
        log(`Researching ${details.name} with ${MODELS[s.model]}. This usually takes several minutes.`);
        await generateAiSite(details, dir, options || {}, log, { apiKey: key, model: s.model, signal: abort.signal });
      } else {
        await generateTemplateSite(details, dir, options || {}, log);
      }
      const meta = readJson('sites.json', {});
      meta[dir.toLowerCase()] = { mode, created: Date.now(), details };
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

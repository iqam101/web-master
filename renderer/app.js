'use strict';
/* global wm, WMBrief */
const $ = (id) => document.getElementById(id);
const views = ['home', 'new', 'progress', 'settings'];
let settings = {};
let details = {};
let lastFolder = '';

function show(name) {
  views.forEach((v) => { $('view-' + v).hidden = v !== name; });
  $('btn-new').hidden = name !== 'home';
  window.scrollTo(0, 0);
}
function el(tag, props = {}, children = []) {
  const node = Object.assign(document.createElement(tag), props);
  children.forEach((c) => node.append(c));
  return node;
}

// ---------- home ----------
async function loadSites() {
  const sites = await wm.listSites();
  const grid = $('sites');
  grid.replaceChildren();
  $('empty').hidden = sites.length > 0;
  $('home-sub').textContent = `${sites.length} site${sites.length === 1 ? '' : 's'} in ${settings.outputDir}`;
  for (const s of sites) {
    const open = () => { location.href = 'editor.html?folder=' + encodeURIComponent(s.folder); };
    const thumb = el('button', { className: 'site__thumb', title: 'Open in editor', onclick: open });
    if (s.thumb) thumb.append(el('img', { src: s.thumb, alt: '' })); else thumb.textContent = 'Preview loading…';
    const name = el('div', { className: 'site__name', textContent: s.folder });
    if (s.mode) name.append(el('span', { className: 'tag', textContent: s.mode === 'ai' ? 'AI' : 'Template' }));
    grid.append(el('article', { className: 'site' }, [
      thumb,
      el('div', { className: 'site__body' }, [
        name,
        el('div', { className: 'site__meta', textContent: new Date(s.created).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) }),
        el('div', { className: 'site__actions' }, [
          el('button', { className: 'btn btn--primary', textContent: 'Edit', onclick: open }),
          el('button', { className: 'btn btn--ghost', textContent: 'Preview', onclick: () => wm.openBrowser(s.folder) }),
          el('button', { className: 'btn btn--ghost', textContent: 'Folder', onclick: () => wm.openFolder(s.folder) }),
          el('button', { className: 'btn btn--ghost danger', textContent: 'Delete', onclick: async () => { if (await wm.trashSite(s.folder)) loadSites(); } }),
        ]),
      ]),
    ]));
  }
}

// ---------- create ----------
function renderFields() {
  const box = $('fields');
  box.replaceChildren();
  for (const [key, label] of WMBrief.FIELDS) {
    const input = el('input', { type: 'text', value: details[key] || '' });
    input.addEventListener('input', () => { details[key] = input.value.trim(); });
    box.append(el('label', { className: /^(name|maps|address)$/.test(key) ? 'wide' : '' }, [label, input]));
  }
  const notes = el('textarea', { value: details.notes || '', placeholder: 'e.g. Use a green colour scheme. Mention 24 hour call-outs.' });
  notes.addEventListener('input', () => { details.notes = notes.value.trim(); });
  box.append(el('label', { className: 'wide' }, ['Extra instructions', notes]));
}
function refreshModes() {
  const ai = document.querySelector('input[name=mode][value=ai]');
  const tpl = document.querySelector('input[name=mode][value=template]');
  ai.disabled = !settings.hasKey;
  $('ai-note').textContent = settings.hasKey
    ? 'Claude researches the business online, finds photos and writes a custom site. Takes several minutes.'
    : 'Add your Anthropic API key in Settings to turn this on.';
  if (!settings.hasKey) tpl.checked = true;
  else if (!tpl.checked) ai.checked = true;
}

async function generate() {
  $('create-error').hidden = true;
  if (!details.name) {
    $('create-error').textContent = 'Add a business name first.';
    $('create-error').hidden = false;
    return;
  }
  const mode = document.querySelector('input[name=mode]:checked').value;
  const options = { blog: $('opt-blog').checked, whatsapp: $('opt-wa').checked };
  $('log').replaceChildren();
  $('spinner').className = 'spinner';
  $('progress-title').textContent = `Building ${details.name}…`;
  $('progress-sub').textContent = mode === 'ai' ? 'Researching and writing. This usually takes several minutes.' : 'Putting the template together.';
  $('btn-cancel').hidden = false;
  $('btn-open-editor').hidden = true;
  $('btn-progress-back').hidden = true;
  show('progress');
  try {
    const res = await wm.generate({ details, mode, options });
    lastFolder = res.folder;
    $('spinner').className = 'spinner done';
    $('progress-title').textContent = `${details.name} is ready`;
    $('progress-sub').textContent = `Saved to ${settings.outputDir}\\${res.folder}`;
    $('btn-open-editor').hidden = false;
  } catch (err) {
    $('spinner').className = 'spinner failed';
    $('progress-title').textContent = 'The site was not generated';
    $('progress-sub').textContent = String(err.message || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
  }
  $('btn-cancel').hidden = true;
  $('btn-progress-back').hidden = false;
}

// ---------- settings ----------
function pill(id, on) {
  $(id).textContent = on ? 'saved' : 'not set';
  $(id).className = 'pill' + (on ? '' : ' off');
}
function renderSettings() {
  $('set-dir').value = settings.outputDir;
  $('set-key').value = '';
  $('set-token').value = '';
  pill('key-state', settings.hasKey);
  pill('token-state', settings.hasUpdateToken);
  $('set-auto').checked = settings.autoCheck;
  $('set-model').replaceChildren(...Object.entries(settings.models).map(([id, label]) => el('option', { value: id, textContent: label, selected: id === settings.model })));
  $('upd-title').textContent = `Web Master v${settings.version}`;
  $('upd-repo').textContent = settings.repo;
  $('about').textContent = `Web Master v${settings.version}. Sites are plain HTML, CSS and JavaScript saved in the sites folder.`;
  $('settings-error').hidden = true;
}
function openSettings() { renderSettings(); show('settings'); }
let toastTimer;
function toast(text) {
  $('toast').textContent = text;
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 2200);
}
async function saveSettings(patch, done = 'Saved') {
  try {
    await wm.setSettings(patch);
    settings = await wm.getSettings();
    renderSettings();
    refreshModes();
    toast(done);
  } catch (err) {
    $('settings-error').textContent = String(err.message || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
    $('settings-error').hidden = false;
  }
}

// ---------- wiring ----------
document.addEventListener('click', (e) => {
  const go = e.target.closest('[data-go]');
  if (!go) return;
  if (go.dataset.go === 'home') { show('home'); loadSites(); } else show(go.dataset.go);
});
$('btn-new').onclick = () => show('new');
$('btn-settings').onclick = openSettings;
$('brief').addEventListener('input', () => { details = WMBrief.parseBrief($('brief').value); renderFields(); });
$('btn-generate').onclick = generate;
$('btn-cancel').onclick = () => wm.cancelGenerate();
$('btn-progress-back').onclick = () => { if (lastFolder) { show('home'); loadSites(); } else show('new'); };
$('btn-open-editor').onclick = () => { location.href = 'editor.html?folder=' + encodeURIComponent(lastFolder); };
$('set-pick').onclick = async () => { const dir = await wm.pickDir(); if (dir) saveSettings({ outputDir: dir }, 'Sites folder changed'); };
$('set-open').onclick = () => wm.openFolder('');
$('set-model').onchange = () => saveSettings({ model: $('set-model').value });
$('set-auto').onchange = () => saveSettings({ autoCheck: $('set-auto').checked });
$('key-save').onclick = () => { if ($('set-key').value.trim()) saveSettings({ apiKey: $('set-key').value }, 'API key saved'); };
$('key-clear').onclick = () => saveSettings({ apiKey: '' }, 'API key removed');
$('token-save').onclick = () => { if ($('set-token').value.trim()) saveSettings({ updateToken: $('set-token').value }, 'Token saved'); };
$('token-clear').onclick = () => saveSettings({ updateToken: '' }, 'Token removed');
wm.onLog((text) => {
  const log = $('log');
  log.append(el('li', { textContent: text }));
  log.scrollTop = log.scrollHeight;
});
// ---------- updates ----------
// One button does the whole job: check, download inside the app, then restart to install.
let updateState = 'idle'; // idle | busy | ready
function setUpdate(state, status, button) {
  updateState = state;
  $('upd-status').textContent = status;
  $('upd-check').textContent = button;
  $('upd-check').disabled = state === 'busy';
  $('upd-meter').hidden = state !== 'busy';
  $('btn-update').textContent = state === 'ready' ? button : 'Check for updates';
  $('btn-update').className = 'btn ' + (state === 'ready' ? 'btn--primary' : 'btn--ghost');
}
async function runUpdate() {
  if (updateState === 'ready') return wm.installUpdate();
  if (updateState === 'busy') return;
  $('upd-bar').style.width = '0';
  setUpdate('busy', 'Looking for a new version…', 'Checking…');
  const res = await wm.downloadUpdate();
  if (res.status === 'ready') setUpdate('ready', `Version ${res.version} is downloaded. Restart the app to finish installing it.`, `Restart to install v${res.version}`);
  else if (res.status === 'current') setUpdate('idle', `You have the newest version (v${res.version}).`, 'Check for updates');
  else if (res.status === 'dev') setUpdate('idle', 'This is the development copy. Updates install in the installed app.', 'Check for updates');
  else setUpdate('idle', res.message || 'The update could not be downloaded.', 'Try again');
}
$('upd-check').onclick = runUpdate;
$('btn-update').onclick = () => { openSettings(); runUpdate(); };
wm.onUpdateProgress((pct) => {
  if (updateState !== 'busy') return;
  $('upd-status').textContent = `Downloading the new version… ${pct}%`;
  $('upd-check').textContent = `Downloading ${pct}%`;
  $('upd-bar').style.width = pct + '%';
});
wm.onUpdateAvailable((version) => {
  if (updateState !== 'idle') return;
  $('btn-update').textContent = `Update to v${version}`;
  $('btn-update').className = 'btn btn--primary';
  $('upd-status').textContent = `Version ${version} is available.`;
  $('upd-check').textContent = `Update to v${version}`;
});
wm.appVersion().then((v) => { $('version').textContent = 'v' + v; });

wm.onSitesChanged(() => { if (!$('view-home').hidden) loadSites(); });

(async function init() {
  settings = await wm.getSettings();
  renderFields();
  refreshModes();
  const view = new URLSearchParams(location.search).get('view') || 'home';
  if (view === 'settings') openSettings(); else show(view);
  loadSites();
})();

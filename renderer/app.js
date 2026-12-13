'use strict';
/* global wm, WMBrief */
const $ = (id) => document.getElementById(id);
const views = ['home', 'new', 'progress'];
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
function openSettings() {
  $('set-dir').value = settings.outputDir;
  $('set-key').value = '';
  $('key-state').textContent = settings.hasKey ? 'saved' : 'not set';
  $('key-state').className = 'pill' + (settings.hasKey ? '' : ' off');
  $('set-model').replaceChildren(...Object.entries(settings.models).map(([id, label]) => el('option', { value: id, textContent: label, selected: id === settings.model })));
  $('settings-error').hidden = true;
  $('settings').showModal();
}
async function saveSettings(patch) {
  try {
    await wm.setSettings(patch);
    settings = await wm.getSettings();
    $('settings').close();
    refreshModes();
    loadSites();
  } catch (err) {
    $('settings-error').textContent = String(err.message || err);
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
$('set-pick').onclick = async () => { const dir = await wm.pickDir(); if (dir) $('set-dir').value = dir; };
$('set-cancel').onclick = () => $('settings').close();
$('set-clear').onclick = () => saveSettings({ apiKey: '' });
$('set-save').onclick = () => {
  const patch = { outputDir: $('set-dir').value, model: $('set-model').value };
  if ($('set-key').value.trim()) patch.apiKey = $('set-key').value;
  saveSettings(patch);
};
wm.onLog((text) => {
  const log = $('log');
  log.append(el('li', { textContent: text }));
  log.scrollTop = log.scrollHeight;
});
// ---------- updates ----------
let updateReady = false;
const updateBtn = $('btn-update');
function updateLabel(text, reset) {
  updateBtn.textContent = text;
  if (reset) setTimeout(() => { if (!updateReady) { updateBtn.textContent = 'Update app'; updateBtn.title = ''; } }, 6000);
}
updateBtn.onclick = async () => {
  if (updateReady) return wm.installUpdate();
  updateBtn.disabled = true;
  updateLabel('Checking…');
  const res = await wm.checkUpdate();
  updateBtn.disabled = false;
  if (res.status === 'ready') { updateReady = true; updateBtn.className = 'btn btn--primary'; updateLabel(`Restart to install v${res.version}`); }
  else if (res.status === 'current') updateLabel('You\'re up to date', true);
  else if (res.status === 'dev') updateLabel('Updates work in the installed app', true);
  else { updateBtn.title = `Installed: v${$('version').textContent.slice(1)}. Download the newest installer from the page that just opened.`; updateLabel('Opened the downloads page', true); }
};
wm.onUpdateProgress((pct) => { if (!updateReady) updateBtn.textContent = `Downloading ${pct}%`; });
wm.appVersion().then((v) => { $('version').textContent = 'v' + v; });

wm.onSitesChanged(() => { if (!$('view-home').hidden) loadSites(); });

(async function init() {
  settings = await wm.getSettings();
  renderFields();
  refreshModes();
  show(new URLSearchParams(location.search).get('view') || 'home');
  loadSites();
})();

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
    if (s.mode) name.append(el('span', { className: 'tag', textContent: s.mode === 'ai' ? 'AI build' : s.mode === 'content' ? 'AI content' : 'Template' }));
    if (s.stack === 'astro') name.append(el('span', { className: 'tag', textContent: 'Astro' }));
    grid.append(el('article', { className: 'site' }, [
      thumb,
      el('div', { className: 'site__body' }, [
        name,
        el('div', { className: 'site__meta', textContent: new Date(s.created).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) }),
        el('div', { className: 'site__actions' }, [
          el('button', { className: 'btn btn--primary', textContent: 'Edit', onclick: open }),
          el('button', { className: 'btn btn--ghost', textContent: 'Preview & designs', title: 'See the site in any design and colour scheme', onclick: () => { location.href = 'preview.html?folder=' + encodeURIComponent(s.folder); } }),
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
const modeInput = (value) => document.querySelector(`input[name=mode][value=${value}]`);
const currentMode = () => document.querySelector('input[name=mode]:checked').value;
function refreshModes() {
  const active = settings.providers.find((p) => p.id === settings.provider);
  modeInput('content').disabled = !active.hasKey;
  $('content-note').textContent = active.hasKey
    ? `${active.label} writes the wording for this business. You still choose the design. About a minute.`
    : `Add an API key for ${active.label} in Settings to turn this on.`;
  modeInput('ai').disabled = !settings.hasKey;
  $('ai-note').textContent = settings.hasKey
    ? 'Claude researches the business online, finds photos and designs a one-off site. Takes several minutes.'
    : 'Add an Anthropic API key in Settings to turn this on.';
  if (modeInput(currentMode()).disabled) modeInput('template').checked = true;
  // A full AI build designs its own pages, so the design and logo pickers do not apply.
  const full = currentMode() === 'ai';
  $('design-field').hidden = full;
  $('logo-field').hidden = full;
}

// ---------- design, logo and stack pickers ----------
let design = 'classic';
let logoId = 'square';
function renderDesigns() {
  $('designs').replaceChildren(...settings.designs.map((d) => {
    const tile = el('button', { type: 'button', className: 'tile' + (d.key === design ? ' is-on' : ''), title: d.note }, [
      el('span', { className: `swatch swatch--${d.swatch[0]} swatch--${d.swatch[1]}` }, [el('i'), el('b')]),
      el('strong', { textContent: d.label }),
    ]);
    tile.onclick = () => { design = d.key; renderDesigns(); };
    return tile;
  }));
}
let logoTimer;
function renderLogos() {
  clearTimeout(logoTimer);
  logoTimer = setTimeout(async () => {
    const list = await wm.logoVariants({ name: details.name, category: details.category, notes: details.notes }, $('niche').value);
    $('logos').replaceChildren(...list.map((l) => {
      const tile = el('button', { type: 'button', className: 'tile' + (l.id === logoId ? ' is-on' : ''), title: l.label }, [
        el('img', { src: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(l.svg), alt: l.label }),
      ]);
      tile.onclick = () => { logoId = l.id; renderLogos(); };
      return tile;
    }));
  }, 150);
}

async function generate() {
  $('create-error').hidden = true;
  if (!details.name) {
    $('create-error').textContent = 'Add a business name first.';
    $('create-error').hidden = false;
    return;
  }
  const mode = currentMode();
  const options = {
    blog: $('opt-blog').checked, whatsapp: $('opt-wa').checked, niche: $('niche').value, design, logo: logoId, stack: $('stack').value,
    siteUrl: $('site-url').value.trim(), research: $('opt-research').checked,
    competitors: $('rivals').value.split(/\s+/).map((u) => u.trim()).filter(Boolean),
  };
  $('log').replaceChildren();
  $('spinner').className = 'spinner';
  $('progress-title').textContent = `Building ${details.name}…`;
  $('progress-sub').textContent = mode === 'ai' ? 'Researching and writing. This usually takes several minutes.' : mode === 'content' ? 'Writing the content, then building the pages.' : 'Putting the site together.';
  $('btn-cancel').hidden = false;
  $('btn-open-editor').hidden = true;
  $('btn-open-preview').hidden = true;
  $('btn-progress-back').hidden = true;
  show('progress');
  try {
    const res = await wm.generate({ details, mode, options });
    lastFolder = res.folder;
    $('spinner').className = 'spinner done';
    $('progress-title').textContent = `${details.name} is ready`;
    $('progress-sub').textContent = `Saved to ${settings.outputDir}\\${res.folder}`;
    $('btn-open-editor').hidden = false;
    $('btn-open-preview').hidden = false;
  } catch (err) {
    $('spinner').className = 'spinner failed';
    $('progress-title').textContent = 'The site was not generated';
    $('progress-sub').textContent = String(err.message || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
  }
  $('btn-cancel').hidden = true;
  $('btn-progress-back').hidden = false;
}

// ---------- settings ----------
// One card per AI provider: key, model and (where it can change) the API address.
function providerCard(p) {
  const key = el('input', { type: 'password', autocomplete: 'off', placeholder: p.hasKey ? 'Paste a new key to replace the saved one' : 'Paste the API key' });
  const state = el('span', { className: 'pill' + (p.hasKey ? '' : ' off'), textContent: p.hasKey ? 'key saved' : 'no key' });
  const patch = (extra) => (p.id === 'anthropic' ? extra.anthropic : { ai: { id: p.id, ...extra.other } });
  const rows = [
    el('div', { className: 'provider__head' }, [el('strong', { textContent: p.label }), state]),
    el('div', { className: 'row' }, [
      key,
      el('button', { className: 'btn btn--ghost', textContent: 'Save', onclick: () => { if (key.value.trim()) saveSettings(patch({ anthropic: { apiKey: key.value }, other: { key: key.value } }), 'API key saved'); } }),
      el('button', { className: 'btn btn--ghost', textContent: 'Remove', onclick: () => saveSettings(patch({ anthropic: { apiKey: '' }, other: { key: '' } }), 'API key removed') }),
    ]),
  ];
  if (!p.fixedBase) {
    const base = el('input', { type: 'text', value: p.base, placeholder: 'https://…/v1', spellcheck: false });
    base.onchange = () => saveSettings({ ai: { id: p.id, base: base.value } }, 'API address saved');
    rows.push(el('label', { className: 'mini' }, ['API address (OpenAI-compatible)', base]));
  }
  if (p.models) {
    const model = el('select', {}, Object.entries(p.models).map(([id, label]) => el('option', { value: id, textContent: label, selected: id === p.model })));
    model.onchange = () => saveSettings({ model: model.value });
    rows.push(el('label', { className: 'mini' }, ['Model', model]));
  } else {
    const list = el('datalist', { id: 'models-' + p.id });
    const model = el('input', { type: 'text', value: p.model, placeholder: 'Model name', spellcheck: false });
    model.setAttribute('list', list.id);
    model.onchange = () => saveSettings({ ai: { id: p.id, model: model.value } }, 'Model saved');
    const load = el('button', { className: 'btn btn--ghost', textContent: 'Load models', onclick: async () => {
      load.disabled = true;
      try {
        const names = await wm.aiModels(p.id);
        list.replaceChildren(...names.map((n) => el('option', { value: n })));
        toast(`${names.length} models found. Start typing in the model box to pick one.`);
      } catch (err) { showSettingsError(err); }
      load.disabled = false;
    } });
    rows.push(el('label', { className: 'mini' }, ['Model', el('div', { className: 'row' }, [model, load]), list]));
  }
  const test = el('button', { className: 'btn btn--ghost', textContent: 'Test connection', disabled: !p.hasKey, onclick: async () => {
    test.disabled = true; test.textContent = 'Testing…';
    try { toast(await wm.aiTest(p.id)); } catch (err) { showSettingsError(err); }
    test.disabled = false; test.textContent = 'Test connection';
  } });
  rows.push(el('div', { className: 'row' }, [test, el('small', { className: 'muted', textContent: `Keys are stored encrypted on this computer. Get one from ${p.keyHelp}.` })]));
  return el('div', { className: 'provider' }, rows);
}
function showSettingsError(err) {
  $('settings-error').textContent = String(err.message || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
  $('settings-error').hidden = false;
  window.scrollTo(0, 0);
}
function renderSettings() {
  $('set-dir').value = settings.outputDir;
  $('set-auto').checked = settings.autoCheck;
  $('set-provider').replaceChildren(...settings.providers.map((p) => el('option', { value: p.id, textContent: p.label + (p.hasKey ? '' : ' (no key yet)'), selected: p.id === settings.provider })));
  $('providers').replaceChildren(...settings.providers.map(providerCard));
  $('upd-title').textContent = `Web Master v${settings.version}`;
  $('upd-repo').textContent = settings.repo;
  $('about').textContent = `Web Master v${settings.version}. Every site is hand-coded HTML, CSS and JavaScript with its own sitemap, robots file and structured data, and can also be exported as an Astro project.`;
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
  } catch (err) { showSettingsError(err); }
}

// ---------- wiring ----------
document.addEventListener('click', (e) => {
  const go = e.target.closest('[data-go]');
  if (!go) return;
  if (go.dataset.go === 'home') { show('home'); loadSites(); } else show(go.dataset.go);
});
$('btn-new').onclick = () => show('new');
$('btn-settings').onclick = openSettings;
$('brief').addEventListener('input', () => { details = WMBrief.parseBrief($('brief').value); renderFields(); renderLogos(); });
$('fields').addEventListener('input', renderLogos);
$('niche').addEventListener('change', renderLogos);
document.querySelectorAll('input[name=mode]').forEach((r) => r.addEventListener('change', refreshModes));
$('opt-research').onchange = () => { $('rivals-field').hidden = !$('opt-research').checked; };
$('stack').onchange = () => { $('stack-note').textContent = settings.stacks[$('stack').value].note; };
$('set-provider').onchange = () => saveSettings({ provider: $('set-provider').value });
$('btn-generate').onclick = generate;
$('btn-cancel').onclick = () => wm.cancelGenerate();
$('btn-progress-back').onclick = () => { if (lastFolder) { show('home'); loadSites(); } else show('new'); };
$('btn-open-editor').onclick = () => { location.href = 'editor.html?folder=' + encodeURIComponent(lastFolder); };
$('btn-open-preview').onclick = () => { location.href = 'preview.html?folder=' + encodeURIComponent(lastFolder); };
$('set-pick').onclick = async () => { const dir = await wm.pickDir(); if (dir) saveSettings({ outputDir: dir }, 'Sites folder changed'); };
$('set-open').onclick = () => wm.openFolder('');
$('set-auto').onchange = () => saveSettings({ autoCheck: $('set-auto').checked });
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
  renderDesigns();
  renderLogos();
  $('stack').replaceChildren(...Object.entries(settings.stacks).map(([id, st]) => el('option', { value: id, textContent: st.label })));
  $('stack').value = 'astro';
  $('stack').onchange();
  $('niche').replaceChildren(el('option', { value: '', textContent: 'Detect from the category (recommended)' }),
    ...settings.niches.map((n) => el('option', { value: n.key, textContent: n.label })));
  const view = new URLSearchParams(location.search).get('view') || 'home';
  if (view === 'settings') openSettings(); else show(view);
  loadSites();
})();

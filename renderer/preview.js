'use strict';
/* global wm */
// Preview screen: shows a finished site and lets it be switched to any design or colour scheme.
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const folder = params.get('folder');
let page = params.get('page') || 'index.html';
let look = null;
let base = '';

function el(tag, props = {}, children = []) {
  const node = Object.assign(document.createElement(tag), props);
  children.forEach((c) => node.append(c));
  return node;
}
function toast(text, isError) {
  const t = $('toast');
  t.textContent = text;
  t.classList.toggle('error', !!isError);
  t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { t.hidden = true; }, isError ? 6000 : 1800);
}
const pageUrl = () => `${base}/${encodeURIComponent(folder)}/${page.split('/').map(encodeURIComponent).join('/')}`;
function reload() { $('view').src = pageUrl() + '?v=' + Date.now(); }

function render() {
  $('look-panel').hidden = !look.canSwitch;
  $('look-none').hidden = look.canSwitch;
  $('designs').replaceChildren(...look.designs.map((d) => el('button', {
    type: 'button', title: d.note, className: 'design' + (d.key === look.design ? ' is-on' : ''), onclick: () => apply({ design: d.key }, d.label),
  }, [el('b', { textContent: d.label }), el('span', { textContent: d.note })])));
  const swatch = (p) => `linear-gradient(135deg, ${p.brand} 0 50%, ${p.accent} 50% 100%)`;
  const own = { key: '', label: 'Trade colours', ...(look.own || { brand: '#8a93a6', accent: '#c3c9d6' }) };
  $('colours').replaceChildren(...[own, ...look.palettes].map((p) => {
    const dot = el('i');
    dot.style.background = swatch(p);
    return el('button', { type: 'button', className: 'colour' + (p.key === look.palette ? ' is-on' : ''), onclick: () => apply({ palette: p.key }, p.label) }, [dot, p.label]);
  }));
}

async function apply(change, label) {
  const side = document.querySelector('.look');
  if (side.classList.contains('is-busy')) return;
  side.classList.add('is-busy');
  $('look-error').hidden = true;
  toast(`Applying ${label}…`);
  try {
    const done = await wm.restyle(folder, change);
    look.design = done.design;
    look.palette = done.palette;
    render();
    reload();
    toast(`${label} applied`);
  } catch (err) {
    const message = String(err.message || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
    $('look-error').textContent = message;
    $('look-error').hidden = false;
    toast('Could not apply that', true);
  } finally {
    side.classList.remove('is-busy');
  }
}

document.querySelectorAll('[data-width]').forEach((btn) => {
  btn.onclick = () => {
    document.querySelectorAll('[data-width]').forEach((b) => b.classList.toggle('is-active', b === btn));
    const frame = $('frame');
    frame.classList.toggle('is-device', !!btn.dataset.width);
    frame.style.width = btn.dataset.width ? btn.dataset.width + 'px' : '100%';
  };
});
$('btn-back').onclick = () => { location.href = 'index.html'; };
$('btn-edit').onclick = () => { location.href = 'editor.html?folder=' + encodeURIComponent(folder) + '&page=' + encodeURIComponent(page); };
$('btn-browser').onclick = () => wm.openBrowser(folder, page);
$('page-select').onchange = (e) => { page = e.target.value; reload(); };

(async () => {
  $('site-name').textContent = folder;
  const settings = await wm.getSettings();
  base = settings.serverBase;
  look = await wm.siteLook(folder);
  if (!look.pages.includes(page)) page = 'index.html';
  $('page-select').replaceChildren(...look.pages.map((p) => el('option', { value: p, textContent: p === 'index.html' ? 'Home' : p.replace(/\.html?$/, '').replace(/^blog\//, 'Blog: ').replace(/-/g, ' '), selected: p === page })));
  render();
  reload();
})();

'use strict';
// Speed work done at build time: photos are resized and recompressed, and the web fonts are
// downloaded into the site so pages make no third-party requests before they can paint.
const fs = require('fs');
const path = require('path');

let nativeImage = null;
try { nativeImage = require('electron').nativeImage; } catch { /* running outside Electron (tests) */ }

const LIMITS = { hero: 1600 };
const DEFAULT_LIMIT = 1000;

// Resize every photo in place. Returns { slot: { w, h, small } } for width/height/srcset attributes.
async function optimiseImages(dir, img, log = () => {}) {
  const meta = {};
  if (!nativeImage || !nativeImage.createFromBuffer) return meta;
  let before = 0;
  let after = 0;
  for (const [slot, rel] of Object.entries(img)) {
    try {
      const file = path.join(dir, rel);
      const buf = await fs.promises.readFile(file);
      let image = nativeImage.createFromBuffer(buf);
      if (image.isEmpty()) continue;
      const max = LIMITS[slot] || DEFAULT_LIMIT;
      if (image.getSize().width > max) image = image.resize({ width: max, quality: 'best' });
      const out = image.toJPEG(70);
      if (out.length < buf.length) await fs.promises.writeFile(file, out);
      before += buf.length;
      after += Math.min(out.length, buf.length);
      const size = image.getSize();
      meta[slot] = { w: size.width, h: size.height };
      if (slot === 'hero' && size.width > 900) {
        const small = rel.replace(/(\.\w+)$/, '-800$1');
        await fs.promises.writeFile(path.join(dir, small), image.resize({ width: 800, quality: 'best' }).toJPEG(72));
        meta[slot].small = small;
      }
    } catch { /* keep the original photo */ }
  }
  if (before) log(`Photos compressed: ${(before / 1024).toFixed(0)} KB → ${(after / 1024).toFixed(0)} KB`);
  return meta;
}

// Download the Google Fonts files into assets/fonts and return the @font-face CSS that uses them.
// Returns '' when offline, in which case the pages fall back to the Google Fonts link.
async function localFonts(dir, families, log = () => {}) {
  try {
    const unique = [...new Set(families)];
    const url = 'https://fonts.googleapis.com/css2?' + unique.map((f) => `family=${f.replace(/ /g, '+')}:wght@400;500;600;700;800`).join('&') + '&display=swap';
    // A current browser user agent makes Google return compact woff2 files.
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36' }, signal: AbortSignal.timeout(12000) });
    if (!res.ok) return '';
    const sheet = await res.text();
    const blocks = [...sheet.matchAll(/\/\* ([\w-]+) \*\/\s*(@font-face\s*\{[^}]+\})/g)].filter((m) => m[1] === 'latin').map((m) => m[2]);
    if (!blocks.length) return '';
    await fs.promises.mkdir(path.join(dir, 'assets/fonts'), { recursive: true });
    const saved = new Map();
    let css = '';
    for (const block of blocks) {
      const src = (block.match(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+\.woff2)\)/) || [])[1];
      const family = (block.match(/font-family:\s*'([^']+)'/) || [])[1];
      if (!src || !family) return '';
      if (!saved.has(src)) {
        const name = `${family.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${saved.size + 1}.woff2`;
        const font = await fetch(src, { signal: AbortSignal.timeout(15000) });
        if (!font.ok) return '';
        await fs.promises.writeFile(path.join(dir, 'assets/fonts', name), Buffer.from(await font.arrayBuffer()));
        saved.set(src, name);
      }
      css += block.replace(src, `../fonts/${saved.get(src)}`).replace(/\s+/g, ' ').replace(/ ?([{};:,]) ?/g, '$1') + '\n';
    }
    log(`Fonts saved into the site (${saved.size} file${saved.size === 1 ? '' : 's'})`);
    return css;
  } catch { return ''; }
}

module.exports = { optimiseImages, localFonts };

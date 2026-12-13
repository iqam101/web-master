'use strict';
// Free-licensed photo search (Wikimedia Commons, no API key) and safe downloads.
const fs = require('fs');
const path = require('path');

const UA = 'WebMasterDesktop/0.1 (static site generator)';

function stripTags(s) {
  return String(s || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
}

async function searchImages(query, { limit = 8 } = {}) {
  const url = 'https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({
    action: 'query', format: 'json', generator: 'search',
    gsrsearch: `${query} filetype:bitmap`, gsrnamespace: '6', gsrlimit: '30',
    prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: '1600',
  });
  const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`Image search failed (${res.status})`);
  const data = await res.json();
  const pages = Object.values((data.query && data.query.pages) || {}).sort((a, b) => a.index - b.index);
  const out = [];
  for (const p of pages) {
    const ii = p.imageinfo && p.imageinfo[0];
    if (!ii || ii.mime !== 'image/jpeg') continue;
    const ratio = ii.width / ii.height;
    if (ii.width < 1200 || ratio < 1.15 || ratio > 2.4) continue;
    const meta = ii.extmetadata || {};
    out.push({
      url: ii.thumburl || ii.url,
      width: ii.thumbwidth || ii.width,
      height: ii.thumbheight || ii.height,
      title: p.title.replace(/^File:/, ''),
      description: stripTags(meta.ImageDescription && meta.ImageDescription.value).slice(0, 200),
      author: stripTags(meta.Artist && meta.Artist.value).slice(0, 120),
      license: stripTags(meta.LicenseShortName && meta.LicenseShortName.value),
      source: ii.descriptionurl,
    });
    if (out.length >= limit) break;
  }
  return out;
}

// Resolve a model/user supplied relative path inside root; throws if it escapes.
function safeJoin(root, rel) {
  const target = path.resolve(root, rel);
  const r = path.relative(root, target);
  if (!r || r === '..' || r.startsWith('..' + path.sep) || path.isAbsolute(r)) {
    throw new Error('Path is outside the site folder');
  }
  return target;
}

async function downloadImage(url, root, rel) {
  if (!/^https:\/\//i.test(url)) throw new Error('Only https image URLs are allowed');
  if (!/\.(jpe?g|png|webp|gif)$/i.test(rel)) throw new Error('Image path must end in .jpg, .png, .webp or .gif');
  const dest = safeJoin(root, rel);
  const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`Download failed (${res.status})`);
  const type = res.headers.get('content-type') || '';
  if (!/^image\/(jpeg|png|webp|gif)/i.test(type)) throw new Error(`Not an image (${type || 'unknown type'})`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > 12 * 1024 * 1024) throw new Error('Image is larger than 12 MB');
  await fs.promises.mkdir(path.dirname(dest), { recursive: true });
  await fs.promises.writeFile(dest, buf);
  return buf.length;
}

function creditLine(rel, img) {
  return `${rel}\n  "${img.title}" by ${img.author || 'unknown'} — ${img.license || 'see source'}\n  ${img.source}\n`;
}

module.exports = { searchImages, downloadImage, safeJoin, creditLine };

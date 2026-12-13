'use strict';
// Stack export: turns the finished static site into an Astro project (components + pages).
// The static site stays the copy that is previewed and edited; the Astro project is rebuilt from it,
// so the two never drift apart. Astro ships zero JavaScript by default and builds to the same URLs.
const fs = require('fs');
const path = require('path');
const { htmlFiles } = require('./seo');

const STACKS = {
  static: { label: 'HTML, CSS and JavaScript', note: 'Ready to upload anywhere. No build step.' },
  astro: { label: 'Astro project', note: 'Component-based source code that builds to the same fast pages. Best for a site that will keep growing.' },
};

// In .astro files a "{" in text starts an expression, so braces in text are written as entities.
// Script and style contents are left alone (they get is:inline so Astro does not process them).
function toAstro(html) {
  return html.split(/(<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>)/gi).map((part, i) => {
    if (i % 2) return part.replace(/^<(script|style)\b(?![^>]*\bis:inline)/i, '<$1 is:inline');
    return part.split(/(<[^>]+>)/g).map((seg, j) => (j % 2 ? seg : seg.replace(/\{/g, '&#123;').replace(/\}/g, '&#125;'))).join('');
  }).join('');
}

// Make links and asset paths root-relative so one header and footer work at any folder depth.
function rootLinks(html, pageDir) {
  const abs = (value) => {
    if (!value || /^(https?:|data:|blob:|mailto:|tel:|sms:|\/|#|javascript:)/i.test(value)) return value;
    const resolved = path.posix.normalize(pageDir + value);
    return resolved.startsWith('..') ? value : '/' + resolved;
  };
  return html
    .replace(/\b(href|src|poster|action)=(["'])([^"']*)\2/gi, (m, attr, q, value) => `${attr}=${q}${abs(value)}${q}`)
    .replace(/\b(srcset|imagesrcset)=(["'])([^"']*)\2/gi, (m, attr, q, list) => `${attr}=${q}${list.split(',').map((c) => { const [u, ...rest] = c.trim().split(/\s+/); return [abs(u), ...rest].join(' '); }).join(', ')}${q}`);
}

function parts(html, pageDir) {
  const head = (html.match(/<head[^>]*>([\s\S]*?)<\/head>/i) || [])[1] || '';
  const bodyTag = (html.match(/<body[^>]*>/i) || ['<body>'])[0];
  const body = (html.match(/<body[^>]*>([\s\S]*)<\/body>/i) || [])[1] || '';
  const main = body.match(/<main\b[^>]*>[\s\S]*<\/main>/i);
  const fix = (s) => rootLinks(s, pageDir);
  return {
    headLines: fix(head).split('\n').map((l) => l.trim()).filter(Boolean),
    bodyClass: (bodyTag.match(/class=["']([^"']*)["']/i) || [])[1] || '',
    before: main ? fix(body.slice(0, main.index)) : '',
    main: fix(main ? main[0] : body),
    after: main ? fix(body.slice(main.index + main[0].length)) : '',
  };
}

async function copyDir(from, to, skip) {
  await fs.promises.mkdir(to, { recursive: true });
  for (const e of await fs.promises.readdir(from, { withFileTypes: true })) {
    if (skip(e.name)) continue;
    const a = path.join(from, e.name);
    const b = path.join(to, e.name);
    if (e.isDirectory()) await copyDir(a, b, () => false); else await fs.promises.copyFile(a, b);
  }
}

// siteDir: the static site. outDir: where the Astro project goes (replaced on every export).
async function exportAstro(siteDir, outDir, { name = 'Website', siteUrl = '' } = {}) {
  const pages = htmlFiles(siteDir);
  if (!pages.includes('index.html')) throw new Error('This site has no index.html to export.');
  const parsed = pages.map((rel) => ({ rel, ...parts(fs.readFileSync(path.join(siteDir, rel), 'utf8'), rel.includes('/') ? rel.slice(0, rel.lastIndexOf('/') + 1) : '') }));
  const home = parsed.find((p) => p.rel === 'index.html');

  // Head tags that every page shares go in the layout; the rest stay with their page.
  const common = home.headLines.filter((line) => parsed.every((p) => p.headLines.includes(line)));
  const unmark = (s) => s.replace(/ aria-current="page"/g, '');

  for (const sub of ['src', 'public']) await fs.promises.rm(path.join(outDir, sub), { recursive: true, force: true });
  await fs.promises.mkdir(path.join(outDir, 'src/layouts'), { recursive: true });
  await fs.promises.mkdir(path.join(outDir, 'src/components'), { recursive: true });
  // Everything that is not a page is served as-is from public/.
  await copyDir(siteDir, path.join(outDir, 'public'), (n) => /\.html?$/i.test(n) || n === 'node_modules' || n === '.git');
  for (const p of parsed.filter((x) => x.rel.includes('/'))) {
    // Sub-folder pages were skipped by the top-level filter only; remove any that were copied with their folder.
    await fs.promises.rm(path.join(outDir, 'public', p.rel), { force: true });
  }

  await fs.promises.writeFile(path.join(outDir, 'src/components/Header.astro'), `---\n// Site header: top bar, logo and navigation. Edit once, every page updates.\n---\n${toAstro(unmark(home.before)).trim()}\n`);
  await fs.promises.writeFile(path.join(outDir, 'src/components/Footer.astro'), `---\n// Site footer and the scripts loaded at the end of every page.\n---\n${toAstro(home.after).trim()}\n`);
  await fs.promises.writeFile(path.join(outDir, 'src/layouts/Layout.astro'), `---
// Shared page shell. Each page passes its own title, description and extra <head> tags.
import Header from '../components/Header.astro';
import Footer from '../components/Footer.astro';
const { bodyClass = '' } = Astro.props;
---
<!DOCTYPE html>
<html lang="en">
<head>
${toAstro(common.join('\n'))}
<slot name="head" />
</head>
<body class={bodyClass}>
<Header />
<slot />
<Footer />
<script is:inline>
  // Mark the current page in the navigation.
  (function () {
    var here = location.pathname.replace(/\\/index\\.html$/, '/');
    var section = here.indexOf('/blog/') === 0 ? '/blog.html' : here;
    document.querySelectorAll('#site-nav a, nav a').forEach(function (a) {
      var path = new URL(a.href, location.href).pathname.replace(/\\/index\\.html$/, '/');
      if (path === section) a.setAttribute('aria-current', 'page');
    });
  })();
</script>
</body>
</html>
`);

  for (const p of parsed) {
    const own = p.headLines.filter((line) => !common.includes(line));
    const up = '../'.repeat(p.rel.split('/').length);
    const target = path.join(outDir, 'src/pages', p.rel.replace(/\.html?$/i, '.astro'));
    await fs.promises.mkdir(path.dirname(target), { recursive: true });
    await fs.promises.writeFile(target, `---
import Layout from '${up}layouts/Layout.astro';
---
<Layout bodyClass="${p.bodyClass}">
  <Fragment slot="head">
${toAstro(own.join('\n'))}
  </Fragment>
${toAstro(p.main)}
</Layout>
`);
  }

  const pkgName = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'website';
  await fs.promises.writeFile(path.join(outDir, 'package.json'), JSON.stringify({
    name: pkgName, type: 'module', version: '1.0.0', private: true,
    scripts: { dev: 'astro dev', build: 'astro build', preview: 'astro preview' },
    dependencies: { astro: '^7.0.0' },
  }, null, 2) + '\n');
  await fs.promises.writeFile(path.join(outDir, 'astro.config.mjs'), `import { defineConfig } from 'astro/config';

// "file" keeps the same addresses as the static site (services.html, blog/post.html).
export default defineConfig({
  ${siteUrl ? `site: '${siteUrl}',\n  ` : ''}build: { format: 'file' },
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
});
`);
  await fs.promises.writeFile(path.join(outDir, '.gitignore'), 'node_modules\ndist\n.astro\n');
  await fs.promises.writeFile(path.join(outDir, 'README.md'), `# ${name}

Astro source for the website, exported by Web Master.

## Commands

\`\`\`
npm install      # once
npm run dev      # work on the site at http://localhost:4321
npm run build    # production build into dist/
\`\`\`

Upload the contents of \`dist/\` to any static host (Netlify, Cloudflare Pages, Vercel, cPanel).

## Layout

- \`src/pages/\` — one file per page (${parsed.length} pages)
- \`src/components/Header.astro\`, \`Footer.astro\` — shared on every page
- \`src/layouts/Layout.astro\` — the page shell and shared \`<head>\`
- \`public/\` — styles, scripts, images, fonts, \`sitemap.xml\`, \`robots.txt\`, \`llms.txt\`

Pages edited in the Web Master visual editor are exported again from there, which replaces \`src/\` and \`public/\`.
`);
  return { pages: parsed.length, dir: outDir };
}

module.exports = { STACKS, exportAstro, toAstro };

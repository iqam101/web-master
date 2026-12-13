'use strict';
// AI generator: Claude researches the business on the web and writes the site files.
// The agent loop runs here in the app; Claude only gets tools confined to the site folder.
const fs = require('fs');
const path = require('path');
const Anthropic = require('@anthropic-ai/sdk');
const { searchImages, downloadImage, safeJoin, creditLine } = require('../images');

const TEXT_EXT = /\.(html|css|js|svg|txt|xml|json|webmanifest)$/i;

const SYSTEM = `You build complete, professional static websites for local businesses. The sites are shown to the business owner as a demo, so they must look finished and be accurate.

Stack (fixed): plain HTML, CSS and vanilla JavaScript. No frameworks, no build step, no server code, no CDN libraries. Google Fonts via <link> is fine. The site must work when index.html is opened straight from disk, so use relative links everywhere.

File layout:
- index.html, services.html, about.html, contact.html at the root (rename or add pages when the business calls for it, e.g. pests.html for pest control)
- blog.html plus blog/<slug>.html articles when a blog is requested (pages in blog/ link to ../assets/...)
- assets/css/style.css (one shared stylesheet), assets/js/main.js (one shared script)
- assets/img/photos/ for photographs, assets/img/favicon.svg

How to work:
1. Research first. Use web search and web fetch to learn what you can about this specific business and its area: services actually offered, service area, opening hours, what reviewers mention, local context. If the business cannot be found, research the trade and the location instead.
2. Use find_images then download_image to collect 6 to 10 relevant real photographs. Give them descriptive filenames. Read each result's description before choosing it and skip anything off-topic.
3. Write every file with write_file. Write the stylesheet and script first, then each page in full. Never leave placeholders, lorem ipsum or TODO notes.

Requirements:
- Design: distinctive and polished, with a colour palette and typography that suit the trade. Sticky header, strong hero with a real photo, clear calls to action, responsive down to 360px, accessible (labels, alt text, contrast, skip link).
- Every page shares the same header, navigation and footer and has a unique <title> and meta description, Open Graph tags, and LocalBusiness JSON-LD on the home page.
- Search and AI answers: one <h1> per page, descriptive headings, alt text on every image, a FAQ section on the home page with FAQPage JSON-LD, and answers that state the fact in their first sentence. Do not write sitemap.xml or robots.txt; the app adds them.
- Speed: no libraries, width and height on images, loading="lazy" below the fold, one stylesheet and one deferred script.
- Make the phone number a tel: link wherever it appears. Add a floating WhatsApp button (https://wa.me/<digits>) when asked for one.
- Contact page: contact details, a simple form, and a Google Maps embed (https://www.google.com/maps?q=<name and address>&output=embed).
- For scroll animations use a class named "reveal" that is only hidden when JavaScript has added a "js" class to <html>, so content is never invisible without scripts.
- Honesty: use only facts from the brief or your research. Do not invent testimonials, named reviewers, awards, accreditations, years in business, prices or team members. You may show the Google rating and review count when the brief provides them. Blog articles should be genuinely useful and specific to the trade and region.

When all files are written, call list_files to check nothing is missing and that every link and image path you used exists, fix any gaps, then reply with a two or three sentence summary of what you built.`;

const TOOLS = [
  { type: 'web_search_20260318', name: 'web_search', max_uses: 10 },
  { type: 'web_fetch_20260318', name: 'web_fetch', max_uses: 10 },
  {
    name: 'write_file',
    description: 'Create or overwrite a text file in the site folder. Path is relative to the site root, e.g. "index.html" or "assets/css/style.css". Always send the complete file content.',
    eager_input_streaming: true,
    input_schema: { type: 'object', properties: { path: { type: 'string' }, content: { type: 'string' } }, required: ['path', 'content'] },
  },
  {
    name: 'find_images',
    description: 'Search free-licensed photographs (Wikimedia Commons). Use short, concrete queries of two or three words, e.g. "arborist chainsaw". Returns url, size, title and description for each result.',
    input_schema: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] },
  },
  {
    name: 'download_image',
    description: 'Download an image URL returned by find_images into the site folder. Path is relative and must end in .jpg, .png or .webp, e.g. "assets/img/photos/hero-tree-climber.jpg".',
    input_schema: { type: 'object', properties: { url: { type: 'string' }, path: { type: 'string' } }, required: ['url', 'path'] },
  },
  {
    name: 'list_files',
    description: 'List every file currently in the site folder with its size in bytes.',
    input_schema: { type: 'object', properties: {} },
  },
];

async function listFiles(root, dir = root, out = []) {
  for (const e of await fs.promises.readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) await listFiles(root, full, out);
    else out.push(`${path.relative(root, full).replace(/\\/g, '/')} (${(await fs.promises.stat(full)).size})`);
  }
  return out;
}

function briefText(details, opts) {
  const rows = [
    ['Business name', details.name], ['Category', details.category], ['Contact person', details.contact],
    ['Phone', details.phone], ['Other numbers', details.otherPhone], ['Email', details.email],
    ['Address', details.address], ['Location', details.location], ['Existing website', details.website],
    ['Google Maps', details.maps], ['Google rating', details.rating], ['Google review count', details.reviews],
    ['Facebook', details.facebook], ['Instagram', details.instagram], ['LinkedIn', details.linkedin],
    ['X', details.x], ['YouTube', details.youtube], ['TikTok', details.tiktok],
  ].filter((r) => r[1]).map((r) => `${r[0]}: ${r[1]}`).join('\n');
  return `Build a website for this business.

${rows}

Options:
- Blog: ${opts.blog === false ? 'no blog' : 'yes, a blog index and at least four articles'}
- WhatsApp button: ${opts.whatsapp === false ? 'no' : 'yes, using the main phone number'}
${details.notes ? `\nExtra instructions from the user:\n${details.notes}\n` : ''}
Anything not listed above is unknown: leave it out rather than guessing.`;
}

async function generateAiSite(details, dir, opts, log, { apiKey, model, signal }) {
  const client = new Anthropic({ apiKey });
  await fs.promises.mkdir(dir, { recursive: true });
  const credits = [];
  const found = new Map(); // image url -> search result, for the credits file

  async function runTool(name, input) {
    if (name === 'write_file') {
      if (typeof input.path !== 'string' || typeof input.content !== 'string') throw new Error('INVALID_JSON: path and content must be strings');
      if (!TEXT_EXT.test(input.path)) throw new Error('Only .html, .css, .js, .svg, .txt, .xml and .json files can be written');
      const target = safeJoin(dir, input.path);
      await fs.promises.mkdir(path.dirname(target), { recursive: true });
      await fs.promises.writeFile(target, input.content, 'utf8');
      log(`Wrote ${input.path}`);
      return `Saved ${input.path} (${input.content.length} characters)`;
    }
    if (name === 'find_images') {
      if (typeof input.query !== 'string') throw new Error('INVALID_JSON: query must be a string');
      log(`Looking for photos: ${input.query}`);
      const results = await searchImages(input.query, { limit: 8 });
      results.forEach((r) => found.set(r.url, r));
      return results.length
        ? JSON.stringify(results.map(({ url, width, height, title, description }) => ({ url, width, height, title, description })))
        : 'No results. Try a shorter or different query.';
    }
    if (name === 'download_image') {
      if (typeof input.url !== 'string' || typeof input.path !== 'string') throw new Error('INVALID_JSON: url and path must be strings');
      const bytes = await downloadImage(input.url, dir, input.path);
      if (found.has(input.url)) credits.push(creditLine(input.path, found.get(input.url)));
      log(`Photo saved: ${input.path}`);
      return `Saved ${input.path} (${bytes} bytes)`;
    }
    if (name === 'list_files') return (await listFiles(dir)).join('\n') || '(empty)';
    throw new Error(`Unknown tool ${name}`);
  }

  const messages = [{ role: 'user', content: briefText(details, opts) }];
  let summary = '';
  let jsonRetries = 0;

  for (let turn = 0; turn < 80; turn++) {
    const stream = client.beta.messages.stream({
      model,
      max_tokens: 64000,
      system: SYSTEM,
      tools: TOOLS,
      messages,
      output_config: { effort: 'high' },
      cache_control: { type: 'ephemeral' },
      // If a safety classifier declines a turn, let the API retry it on a fallback model.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
    }, { signal });

    let message;
    try {
      message = await stream.finalMessage();
      jsonRetries = 0;
    } catch (err) {
      if (signal && signal.aborted) throw new Error('Cancelled');
      if (err instanceof Anthropic.APIError || jsonRetries++ >= 2) throw err;
      log('Connection hiccup, retrying…');
      continue;
    }

    for (const block of message.content) {
      if (block.type === 'text' && block.text.trim()) { summary = block.text.trim(); log(summary.length > 400 ? summary.slice(0, 400) + '…' : summary); }
      else if (block.type === 'server_tool_use' && block.name === 'web_search') log(`Researching: ${(block.input && block.input.query) || 'web search'}`);
      else if (block.type === 'server_tool_use' && block.name === 'web_fetch') log(`Reading: ${(block.input && block.input.url) || 'web page'}`);
    }

    if (message.stop_reason === 'refusal') throw new Error('Claude declined this request, so no site was generated.');
    if (message.stop_reason === 'pause_turn') { messages.push({ role: 'assistant', content: message.content }); continue; }

    const calls = message.content.filter((b) => b.type === 'tool_use');
    if (message.stop_reason === 'max_tokens') {
      if (calls.length) throw new Error('A file was too long to write in one go. Please try again.');
      break;
    }
    if (!calls.length) break;

    messages.push({ role: 'assistant', content: message.content });
    const results = [];
    for (const call of calls) {
      try {
        results.push({ type: 'tool_result', tool_use_id: call.id, content: await runTool(call.name, call.input || {}) });
      } catch (e) {
        results.push({ type: 'tool_result', tool_use_id: call.id, is_error: true, content: e.message });
      }
    }
    messages.push({ role: 'user', content: results });
  }

  if (credits.length) {
    await fs.promises.mkdir(path.join(dir, 'assets/img'), { recursive: true });
    await fs.promises.writeFile(path.join(dir, 'assets/img/CREDITS.txt'),
      'Photo credits (Wikimedia Commons). Check each licence before publishing a site commercially.\n\n' + credits.join('\n'));
  }
  if (!fs.existsSync(path.join(dir, 'index.html'))) throw new Error('The AI finished without writing index.html. Try again or use the quick template.');
  return summary;
}

function friendlyError(err) {
  if (err instanceof Anthropic.AuthenticationError) return 'The API key was rejected. Check it in Settings.';
  if (err instanceof Anthropic.PermissionDeniedError) return 'This API key is not allowed to use that model or web search. Check your Anthropic Console settings.';
  if (err instanceof Anthropic.RateLimitError) return 'Rate limit reached. Wait a minute and try again.';
  if (err instanceof Anthropic.APIConnectionError) return 'Could not reach the Anthropic API. Check your internet connection.';
  if (err instanceof Anthropic.APIError) return `Anthropic API error (${err.status}): ${err.message}`;
  return err.message || String(err);
}

module.exports = { generateAiSite, friendlyError };

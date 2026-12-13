'use strict';
// AI-written content: any provider writes the wording for one business as JSON, and the
// template turns it into pages. The model never writes HTML, so the result is always well formed.
const { chat } = require('./providers');
const { fetchPage, textOf } = require('../research');

const SYSTEM = `You write website copy for local businesses. The site is shown to the owner as a demo, so it must read as finished and be accurate.

Rules:
- Use only facts from the brief and the research notes. Never invent testimonials, reviewer names, awards, accreditations, years in business, prices, opening hours, team members or guarantees.
- Write in plain, confident, specific language for customers. No filler, no buzzwords, no exclamation marks.
- Write for search and for AI answer engines: name the trade and the place naturally, answer each FAQ directly in its first sentence, and keep every answer true without context.
- Reply with one JSON object and nothing else. No markdown, no commentary.`;

const SHAPE = `{
  "hero": "headline of 6 to 11 words; wrap the 2 or 3 most important words in <em></em>",
  "sub": "one or two sentences under the headline, at most 220 characters",
  "cta": "button label of 2 to 4 words",
  "chips": ["three short trust points, 2 to 4 words each"],
  "about": "a paragraph of 50 to 90 words about the business",
  "services": [["Service name", "one or two sentences on what it is and who it is for"]],
  "why": [["Short reason", "one sentence"]],
  "steps": [["Step name", "one sentence"]],
  "faqs": [["Question a customer would type or ask aloud", "direct answer in one to three sentences"]],
  "posts": [{"title": "Helpful article title", "intro": "two sentences", "sections": [["Heading", "a full paragraph of 90 to 130 words of practical advice"]], "takeaways": ["four short key points"]}]
}`;

const str = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const pairs = (v, max, a = 90, b = 420) => (Array.isArray(v) ? v : []).map((p) => (Array.isArray(p) ? [str(p[0], a), str(p[1], b)] : [str(p && (p.title || p.name || p.question || p.q), a), str(p && (p.text || p.description || p.answer || p.a), b)])).filter((p) => p[0] && p[1]).slice(0, max);
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70) || 'article';

// Keep only what the template expects, as plain text. The headline may keep its <em> emphasis.
function clean(raw) {
  const hero = str(raw.hero, 160).replace(/<(?!\/?em>)[^>]*>/gi, '').replace(/&(?!amp;|lt;|gt;)/g, '&amp;');
  const posts = (Array.isArray(raw.posts) ? raw.posts : []).map((p) => ({
    title: str(p && p.title, 110), intro: str(p && p.intro, 320), sections: pairs(p && p.sections, 8, 110, 1500), takeaways: (Array.isArray(p && p.takeaways) ? p.takeaways : []).map((x) => str(x, 200)).filter(Boolean).slice(0, 5),
  })).filter((p) => p.title && p.intro && p.sections.length >= 2).slice(0, 4).map((p) => ({ ...p, slug: slug(p.title) }));
  return {
    hero: /<em>[^<]+<\/em>/.test(hero) || !/[<>]/.test(hero) ? hero : '',
    sub: str(raw.sub, 260), cta: str(raw.cta, 32), about: str(raw.about, 800),
    chips: (Array.isArray(raw.chips) ? raw.chips : []).map((c) => str(c, 40)).filter(Boolean).slice(0, 3),
    services: pairs(raw.services, 9), why: pairs(raw.why, 4, 60, 220), steps: pairs(raw.steps, 4, 60, 220), faqs: pairs(raw.faqs, 8, 160, 600), posts,
  };
}

function parseJson(text) {
  const body = String(text).replace(/^```(?:json)?/im, '').replace(/```\s*$/m, '');
  const start = body.indexOf('{');
  const end = body.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('The AI did not return the content in the expected format. Try again or pick another model.');
  try { return JSON.parse(body.slice(start, end + 1)); } catch { throw new Error('The AI returned content that could not be read. Try again or pick another model.'); }
}

async function writeContent({ details, preset, research, options, cfg, signal }, log = () => {}) {
  const facts = [
    ['Business name', details.name], ['Trade', details.category || preset.label], ['Contact person', details.contact], ['Phone', details.phone],
    ['Email', details.email], ['Address', details.address], ['Area', details.location], ['Existing website', details.website],
    ['Google rating', details.rating], ['Google review count', details.reviews],
  ].filter((r) => r[1]).map((r) => `${r[0]}: ${r[1]}`).join('\n');

  let own = '';
  if (details.website) {
    try {
      log(`Reading ${details.website}`);
      const page = await fetchPage(/^https?:/i.test(details.website) ? details.website : 'https://' + details.website);
      own = textOf(page.html).slice(0, 5000);
    } catch { log('The existing website could not be read; carrying on without it.'); }
  }
  const rivals = research && research.competitors.length
    ? research.competitors.map((c) => `- ${c.host}: ${c.title}${c.headings.length ? ' | headings: ' + c.headings.slice(0, 8).join('; ') : ''}`).join('\n') : '';

  const user = `Write the website content for this business.

${facts}
${details.notes ? `\nExtra instructions from the user:\n${details.notes}\n` : ''}${own ? `\nText from the business's existing website (a source of facts, not of wording):\n"""${own}"""\n` : ''}${rivals ? `\nWhat competing local websites cover (cover these topics at least as well, in your own words, and never mention the competitors):\n${rivals}\n${research.topics.length ? 'Topics that keep coming up: ' + research.topics.slice(0, 15).join(', ') + '\n' : ''}` : ''}
Amounts: 6 services, 4 reasons in "why", 3 steps, 6 FAQs${options.blog === false ? ', no posts (use an empty list)' : ', 3 posts with 6 sections each (each post about 650 to 800 words, properly written and useful, never padded)'}.

For reference, this is the standard wording for the trade. Improve on it and make it specific to this business and area:
Headline: ${preset.hero}
Services: ${preset.services.map((s) => s[0]).join('; ')}

Return JSON in exactly this shape:
${SHAPE}`;

  log('Writing the content…');
  const content = clean(parseJson(await chat(cfg, { system: SYSTEM, user, signal, maxTokens: 16000 })));
  if (content.services.length < 3) throw new Error('The AI returned too little content. Try again or pick another model.');
  log(`Content written: ${content.services.length} services, ${content.faqs.length} FAQs, ${content.posts.length} articles`);
  return content;
}

module.exports = { writeContent, clean, parseJson };

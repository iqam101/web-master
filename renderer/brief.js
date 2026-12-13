'use strict';
// Turns a pasted brief ("Business name: X", "Phone - Y", free text…) into structured details.
(function (root) {
  const FIELDS = [
    ['name', 'Business name', /^(business|company|practice)?\s*name$/i],
    ['category', 'Category / industry', /^(category|industry|business type|type|trade)$/i],
    ['phone', 'Phone', /^(phone|tel|telephone|mobile|main phone|phone number)$/i],
    ['otherPhone', 'Other numbers', /^other (numbers?|phones?)$/i],
    ['email', 'Email', /^e-?mail( address)?$/i],
    ['address', 'Street address', /^add?r+ess$/i],
    ['location', 'City / area', /^(location|city|area|town|region)$/i],
    ['contact', 'Contact person', /^(contact( person| name)?|owner|doctor)$/i],
    ['website', 'Existing website', /^(website|web ?site|url|site)$/i],
    ['maps', 'Google Maps link', /^(google )?maps?( link)?$/i],
    ['rating', 'Google rating', /^(google )?rating$/i],
    ['reviews', 'Review count', /^(google )?reviews?( count)?$/i],
    ['facebook', 'Facebook', /^facebook( link)?$/i],
    ['instagram', 'Instagram', /^instagram( link)?$/i],
    ['linkedin', 'LinkedIn', /^linkedin( link)?$/i],
    ['x', 'X (Twitter)', /^(x|twitter)( link)?$/i],
    ['youtube', 'YouTube', /^youtube( link)?$/i],
    ['tiktok', 'TikTok', /^tiktok( link)?$/i],
  ];
  const IGNORE = /^pain points?( found)?$/i;
  const EMPTY = /^(no|none|n\/a|na|-|no website|not listed)?$/i;

  function parseBrief(text) {
    const out = {};
    const notes = [];
    for (const raw of String(text || '').split(/\r?\n/)) {
      const line = raw.trim();
      if (!line) continue;
      // "Key: value" or "Key - value". The key must be short and must not be a URL.
      const m = line.match(/^([A-Za-z][A-Za-z /()-]{0,28}?)\s*(?::|\s[-–—](?=\s|$))\s*(.*)$/);
      if (m && !/^https?$/i.test(m[1])) {
        const key = m[1].trim();
        const value = m[2].trim();
        if (IGNORE.test(key)) continue;
        const field = FIELDS.find((f) => f[2].test(key));
        if (field) {
          if (!EMPTY.test(value) && !out[field[0]]) out[field[0]] = value;
          continue;
        }
      }
      notes.push(line);
    }
    // A brief that starts with a bare name line ("Sam Tree surgeon") has no "Business name:" key.
    if (!out.name && notes.length && notes[0].length <= 60 && !/[.:!?]$/.test(notes[0]) && !/^(build|create|make|i need|use)\b/i.test(notes[0])) {
      out.name = notes.shift();
    }
    if (!out.location && notes.length && notes[0].length <= 30 && /^[A-Za-z ,.-]+$/.test(notes[0])) out.location = notes.shift();
    out.notes = notes.join('\n');
    return out;
  }

  root.WMBrief = { FIELDS, parseBrief };
})(window);

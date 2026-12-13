'use strict';
// AI provider plugins. Anthropic is called through its own SDK; OpenRouter, Pi Nexus and any
// other OpenAI-compatible service are called over their /chat/completions endpoint.
const Anthropic = require('@anthropic-ai/sdk');

const PROVIDERS = {
  anthropic: { label: 'Anthropic (Claude)', keyHelp: 'console.anthropic.com', models: { 'claude-opus-5-5': 'Claude Opus 5.5 (best quality)', 'claude-sonnet-5-5': 'Claude Sonnet 5.5 (faster, cheaper)' }, defaultModel: 'claude-opus-5-5' },
  openrouter: { label: 'OpenRouter', keyHelp: 'openrouter.ai/keys', base: 'https://openrouter.ai/api/v1', fixedBase: true, defaultModel: 'openrouter/auto' },
  pinexus: { label: 'Pi Nexus', keyHelp: 'your Pi Nexus account', base: 'https://api.nexus-projects.ai/v1', defaultModel: '' },
  custom: { label: 'Other (OpenAI-compatible)', keyHelp: 'your provider', base: '', defaultModel: '' },
};

const cleanBase = (base) => String(base || '').trim().replace(/\/+$/, '').replace(/\/chat\/completions$/, '');

function httpError(status, text, label) {
  let detail = '';
  try { const j = JSON.parse(text); detail = (j.error && (j.error.message || j.error)) || j.message || ''; } catch { detail = text.slice(0, 160); }
  if (status === 401 || status === 403) return new Error(`${label} did not accept the API key. Check it in Settings.`);
  if (status === 402) return new Error(`${label} says the account is out of credit.`);
  if (status === 404) return new Error(`${label} could not find that model or address. Check the model name and API address in Settings.`);
  if (status === 429) return new Error(`${label} rate limit reached. Wait a minute and try again.`);
  return new Error(`${label} error (${status})${detail ? ': ' + String(detail).slice(0, 200) : ''}`);
}

// One question, one answer. cfg: { provider, key, model, base }.
async function chat(cfg, { system, user, maxTokens = 12000, signal }) {
  const meta = PROVIDERS[cfg.provider] || PROVIDERS.custom;
  if (cfg.provider === 'anthropic') {
    const client = new Anthropic({ apiKey: cfg.key });
    const stream = client.beta.messages.stream({
      model: cfg.model || meta.defaultModel,
      max_tokens: maxTokens,
      system,
      messages: [{ role: 'user', content: user }],
      // If a safety classifier declines the request, let the API retry it on a fallback model.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
    }, { signal });
    const message = await stream.finalMessage();
    if (message.stop_reason === 'refusal') throw new Error('Claude declined this request.');
    return message.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  }
  const base = cleanBase(meta.fixedBase ? meta.base : (cfg.base || meta.base));
  if (!base) throw new Error(`Add the API address for ${meta.label} in Settings.`);
  if (!cfg.model) throw new Error(`Choose a model for ${meta.label} in Settings.`);
  let res;
  try {
    res = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.key}`, 'X-Title': 'Web Master' },
      body: JSON.stringify({ model: cfg.model, max_tokens: maxTokens, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }),
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(240000)]) : AbortSignal.timeout(240000),
    });
  } catch (err) {
    if (signal && signal.aborted) throw new Error('Cancelled');
    throw new Error(`Could not reach ${meta.label} at ${base}. Check the address and your internet connection.`);
  }
  const text = await res.text();
  if (!res.ok) throw httpError(res.status, text, meta.label);
  let data;
  try { data = JSON.parse(text); } catch { throw new Error(`${meta.label} sent a reply that could not be read.`); }
  if (data.error) throw httpError(res.status, text, meta.label);
  const content = data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  if (!content) throw new Error(`${meta.label} returned an empty answer. Try a different model.`);
  return Array.isArray(content) ? content.map((c) => c.text || '').join('') : String(content);
}

// Model names the provider offers, for the picker in Settings.
async function listModels(cfg) {
  const meta = PROVIDERS[cfg.provider] || PROVIDERS.custom;
  if (cfg.provider === 'anthropic') return Object.keys(meta.models);
  const base = cleanBase(meta.fixedBase ? meta.base : (cfg.base || meta.base));
  if (!base) throw new Error('Add the API address first.');
  let res;
  try {
    res = await fetch(`${base}/models`, { headers: cfg.key ? { Authorization: `Bearer ${cfg.key}` } : {}, signal: AbortSignal.timeout(20000) });
  } catch { throw new Error(`Could not reach ${meta.label} at ${base}.`); }
  const text = await res.text();
  if (!res.ok) throw httpError(res.status, text, meta.label);
  let data;
  try { data = JSON.parse(text); } catch { throw new Error(`${meta.label} did not return a model list.`); }
  const list = Array.isArray(data) ? data : (data.data || data.models || []);
  return list.map((m) => (typeof m === 'string' ? m : m.id || m.name)).filter(Boolean).sort();
}

function friendlyError(err) {
  if (err instanceof Anthropic.AuthenticationError) return 'The API key was rejected. Check it in Settings.';
  if (err instanceof Anthropic.PermissionDeniedError) return 'This API key is not allowed to use that model or web search. Check your Anthropic Console settings.';
  if (err instanceof Anthropic.RateLimitError) return 'Rate limit reached. Wait a minute and try again.';
  if (err instanceof Anthropic.APIConnectionError) return 'Could not reach the Anthropic API. Check your internet connection.';
  if (err instanceof Anthropic.APIError) return `Anthropic API error (${err.status}): ${err.message}`;
  return err.message || String(err);
}

module.exports = { PROVIDERS, chat, listModels, friendlyError };

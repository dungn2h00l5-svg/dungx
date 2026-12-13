/*
 * GrammarLens – shared settings helper.
 * Loaded as a classic script in the service worker, extension pages and content scripts.
 */
(function (root) {
  'use strict';
  const GL = (root.GL = root.GL || {});
  if (GL.settings) return;

  const DEFAULTS = Object.freeze({
    enabled: true, // master switch
    autoCheck: true, // check while typing
    showBadge: true, // small round button inside text fields
    checkContentEditable: true, // rich editors (Gmail, Facebook, Notion...)
    picky: false, // more style suggestions (engine + LanguageTool "picky" level)
    tone: 'default', // 'default' | 'formal' – formal also flags contractions and informal words
    synonyms: true, // double-click a word to see synonyms
    // Optional AI assistant (off by default). Keys stay in this browser and are sent only to the
    // chosen provider, only when the user clicks an AI action.
    ai: { provider: 'off', keys: {}, models: {}, baseUrls: {} },
    uiLanguage: 'vi', // 'vi' | 'en' | 'auto'
    language: 'auto', // text language: 'auto', 'vi' or a LanguageTool code such as 'en-US'
    motherTongue: '', // helps LanguageTool find "false friends"
    variants: { en: 'en-US', de: 'de-DE', pt: 'pt-BR', ca: 'ca-ES' },
    // 'offline' = built-in GrammarLens engine (default, nothing leaves the browser);
    // 'public' | 'premium' | 'custom' = optional LanguageTool server.
    server: 'offline',
    customServerUrl: 'http://localhost:8081',
    premiumUsername: '',
    premiumApiKey: '',
    dictionary: [], // personal words that are never flagged as misspelled
    disabledRules: [], // [{ id, description }]
    disabledSites: [], // hostnames (without www.)
    schema: 2, // settings format version (see merge)
  });

  const clone = (v) => JSON.parse(JSON.stringify(v));
  function merge(stored) {
    const out = Object.assign(clone(DEFAULTS), stored || {});
    out.ai = Object.assign(clone(DEFAULTS.ai), (stored && stored.ai) || {});
    // Version 1 used the public LanguageTool API by default. Version 2 ships its own
    // engine, so users who never changed that default move to the built-in engine.
    if (stored && !(stored.schema >= 2)) {
      if (!stored.server || stored.server === 'public') out.server = 'offline';
      out.schema = 2;
    }
    return out;
  }

  /** Settings → config for GLAI.run ({ provider, apiKey, model, baseUrl }). */
  function aiConfig(s) {
    const ai = (s && s.ai) || {};
    const p = ai.provider || 'off';
    return { provider: p, apiKey: (ai.keys || {})[p] || '', model: (ai.models || {})[p] || '', baseUrl: (ai.baseUrls || {})[p] || '' };
  }

  /** True when an AI provider is chosen and has a key (a local OpenAI-compatible server needs none). */
  function aiReady(s) {
    const c = aiConfig(s);
    return c.provider !== 'off' && (c.provider === 'custom' || !!c.apiKey.trim());
  }

  const AI_SHORT = { openai: 'ChatGPT', gemini: 'Gemini', anthropic: 'Claude', custom: 'AI' };
  const AI_COMPANY = { openai: 'OpenAI', gemini: 'Google', anthropic: 'Anthropic', custom: '' };

  async function get() {
    const data = await chrome.storage.local.get('settings');
    return merge(data.settings);
  }

  async function set(patch) {
    const next = Object.assign(await get(), patch);
    await chrome.storage.local.set({ settings: next });
    return next;
  }

  /** Read-modify-write helper: fn receives a copy of the settings and may mutate it. */
  async function update(fn) {
    const current = await get();
    const result = fn(current) || current;
    await chrome.storage.local.set({ settings: result });
    return result;
  }

  /** Calls cb(next, prev) on every change; returns a function that stops listening. */
  function onChange(cb) {
    const fn = (changes, area) => {
      if (area === 'local' && changes.settings) {
        cb(merge(changes.settings.newValue), merge(changes.settings.oldValue));
      }
    };
    chrome.storage.onChanged.addListener(fn);
    return () => chrome.storage.onChanged.removeListener(fn);
  }

  function siteKey(hostname) {
    return String(hostname || '')
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/\/.*$/, '')
      .replace(/^www\./, '');
  }

  function isSiteDisabled(settings, hostname) {
    const h = siteKey(hostname);
    if (!h) return false;
    return (settings.disabledSites || []).some((s) => h === s || h.endsWith('.' + s));
  }

  GL.settings = { DEFAULTS, get, set, update, onChange, siteKey, isSiteDisabled, aiConfig, aiReady, AI_SHORT, AI_COMPANY };
})(globalThis);

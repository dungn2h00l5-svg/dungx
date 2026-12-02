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
    picky: false, // LanguageTool "picky" level (more style suggestions)
    uiLanguage: 'vi', // 'vi' | 'en' | 'auto'
    language: 'auto', // text language: 'auto', 'vi' or a LanguageTool code such as 'en-US'
    motherTongue: '', // helps LanguageTool find "false friends"
    variants: { en: 'en-US', de: 'de-DE', pt: 'pt-BR', ca: 'ca-ES' },
    server: 'public', // 'public' | 'premium' | 'custom' | 'offline'
    customServerUrl: 'http://localhost:8081',
    premiumUsername: '',
    premiumApiKey: '',
    dictionary: [], // personal words that are never flagged as misspelled
    disabledRules: [], // [{ id, description }]
    disabledSites: [], // hostnames (without www.)
  });

  const clone = (v) => JSON.parse(JSON.stringify(v));
  const merge = (stored) => Object.assign(clone(DEFAULTS), stored || {});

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

  function onChange(cb) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && changes.settings) {
        cb(merge(changes.settings.newValue), merge(changes.settings.oldValue));
      }
    });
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

  GL.settings = { DEFAULTS, get, set, update, onChange, siteKey, isSiteDisabled };
})(globalThis);

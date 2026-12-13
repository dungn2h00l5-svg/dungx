/*
 * GrammarLens – background service worker.
 * - checks text for content scripts / popup with the built-in engine
 *   (or an optional LanguageTool server)
 * - context menu, toolbar badge, welcome page
 */
/* global importScripts */
if (typeof importScripts === 'function') {
  // Chrome (service worker). Firefox loads these files via manifest "background.scripts".
  importScripts(
    '../shared/settings.js',
    '../shared/i18n.js',
    '../shared/matches.js',
    '../engine/data/en.js',
    '../engine/data/vi.js',
    '../engine/data/thes-core.js',
    '../engine/data/thes-en.js',
    '../engine/src/core.js',
    '../engine/src/en-spell.js',
    '../engine/src/en-grammar.js',
    '../engine/src/en-style.js',
    '../engine/src/vi.js',
    '../engine/src/vi-style.js',
    '../engine/src/common.js',
    '../engine/src/synonyms.js',
    '../engine/src/engine.js',
    '../ai/ai.js',
    'api.js'
  );
}

(function () {
  'use strict';
  const GL = globalThis.GL;
  const WELCOME = 'src/welcome/welcome.html';
  const POPUP = 'src/popup/popup.html';

  async function loadSettings() {
    const s = await GL.settings.get();
    GL.i18n.setLang(s.uiLanguage);
    return s;
  }

  /* ---------------- context menus ---------------- */
  async function createMenus() {
    await loadSettings();
    await new Promise((r) => chrome.contextMenus.removeAll(r));
    chrome.contextMenus.create({ id: 'gl-check-selection', title: GL.i18n.t('ctx_checkSelection'), contexts: ['selection'] });
    chrome.contextMenus.create({ id: 'gl-toggle-site', title: GL.i18n.t('ctx_toggleSite'), contexts: ['editable', 'page'] });
  }

  chrome.runtime.onInstalled.addListener((details) => {
    createMenus();
    if (details.reason === 'install') chrome.tabs.create({ url: chrome.runtime.getURL(WELCOME) });
  });

  GL.settings.onChange((s, old) => {
    if (s.uiLanguage !== old.uiLanguage) createMenus();
  });

  chrome.contextMenus.onClicked.addListener(async (info, tab) => {
    if (info.menuItemId === 'gl-check-selection') {
      await chrome.storage.session.set({ pendingText: info.selectionText || '' });
      chrome.windows.create({ url: chrome.runtime.getURL(POPUP + '?mode=window'), type: 'popup', width: 440, height: 680 });
    } else if (info.menuItemId === 'gl-toggle-site') {
      let host = '';
      try {
        host = GL.settings.siteKey(new URL(info.pageUrl || (tab && tab.url) || '').hostname);
      } catch (e) {
        return;
      }
      if (!host) return;
      await GL.settings.update((s) => {
        const list = new Set(s.disabledSites);
        if (GL.settings.isSiteDisabled(s, host)) {
          for (const d of [...list]) if (host === d || host.endsWith('.' + d)) list.delete(d);
        } else list.add(host);
        s.disabledSites = [...list].sort();
      });
    }
  });

  /* ---------------- toolbar badge ---------------- */
  function setBadge(tabId, text, color) {
    if (tabId == null) return;
    chrome.action.setBadgeText({ tabId, text }).catch(() => {});
    if (color) chrome.action.setBadgeBackgroundColor({ tabId, color }).catch(() => {});
  }

  /* ---------------- messages ---------------- */
  async function handle(msg, sender) {
    switch (msg && msg.type) {
      case 'check': {
        const s = await loadSettings();
        return GL.api.check(String(msg.text || ''), s, { language: msg.language });
      }
      case 'synonyms': {
        const s = await loadSettings();
        return GL.api.synonyms(String(msg.text || ''), msg.start | 0, msg.end | 0, s, msg.language);
      }
      case 'ai': {
        const s = await loadSettings();
        return GL.api.ai(msg, s);
      }
      case 'aiTest': {
        // Options page: test the values being edited, before or after they are saved.
        const s = Object.assign(await loadSettings(), msg.settings || {});
        return GL.api.aiTest(s);
      }
      case 'languages':
        return GL.api.languages(await loadSettings());
      case 'testServer': {
        const s = Object.assign(await loadSettings(), msg.settings || {});
        return GL.api.test(s);
      }
      case 'openOptions':
        if (msg.hash) await chrome.tabs.create({ url: chrome.runtime.getURL('src/options/options.html#' + encodeURIComponent(msg.hash)) });
        else await chrome.runtime.openOptionsPage();
        return { ok: true };
      case 'takePendingText': {
        const { pendingText } = await chrome.storage.session.get('pendingText');
        await chrome.storage.session.remove('pendingText');
        return { text: pendingText || '' };
      }
      case 'report': {
        const tabId = sender && sender.tab ? sender.tab.id : null;
        if (msg.disabled) setBadge(tabId, 'off', '#9ca3af');
        else if (msg.count > 0) setBadge(tabId, String(msg.count > 99 ? '99+' : msg.count), msg.color || '#e5484d');
        else setBadge(tabId, '', null);
        return { ok: true };
      }
      default:
        return { ok: false, error: 'unknown message' };
    }
  }

  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    handle(msg, sender).then(sendResponse, (err) => sendResponse({ ok: false, error: String((err && err.message) || err) }));
    return true; // async response
  });
})();

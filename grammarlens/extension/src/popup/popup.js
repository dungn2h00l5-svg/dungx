/* GrammarLens – toolbar popup (also opened as a window from the context menu). */
(async function () {
  'use strict';
  const GL = globalThis.GL;
  const M = GL.matches;
  const t = (...a) => GL.i18n.t(...a);
  const $ = (id) => document.getElementById(id);

  let settings = await GL.settings.get();
  GL.i18n.setLang(settings.uiLanguage);
  GL.i18n.apply(document);

  const style = document.createElement('style');
  style.textContent = GL.issueUI.CSS;
  document.head.appendChild(style);

  const windowMode = new URLSearchParams(location.search).get('mode') === 'window';
  if (windowMode) document.body.classList.add('window-mode');

  /* ---------- master switch ---------- */
  $('enabled').checked = settings.enabled;
  $('enabled').addEventListener('change', (e) => GL.settings.set({ enabled: e.target.checked }));

  /* ---------- this site ---------- */
  let host = '';
  if (!windowMode) {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const u = new URL(tab && tab.url ? tab.url : '');
      if (/^https?:$/.test(u.protocol)) host = GL.settings.siteKey(u.hostname);
    } catch (e) {
      host = '';
    }
  }
  const siteRow = $('siteRow');
  if (windowMode) siteRow.remove();
  else if (!host) {
    siteRow.classList.add('disabled');
    $('siteName').textContent = t('popup_siteUnsupported');
    $('siteEnabled').disabled = true;
  } else {
    $('siteName').textContent = host;
    $('siteEnabled').checked = !GL.settings.isSiteDisabled(settings, host);
    $('siteEnabled').addEventListener('change', (e) => {
      const on = e.target.checked;
      GL.settings.update((s) => {
        const list = new Set(s.disabledSites);
        if (on) {
          for (const d of [...list]) if (host === d || host.endsWith('.' + d)) list.delete(d);
        } else list.add(host);
        s.disabledSites = [...list].sort();
      });
    });
  }

  const quickText = $('quickText');

  /* ---------- language ---------- */
  const langSelect = $('language');
  GL.issueUI.fillLanguageSelect(langSelect, [], settings.language, { auto: true, vi: true });
  chrome.runtime.sendMessage({ type: 'languages' }).then((list) => {
    GL.issueUI.fillLanguageSelect(langSelect, list, settings.language, { auto: true, vi: true });
  });
  langSelect.addEventListener('change', () => {
    GL.settings.set({ language: langSelect.value });
    if (quickText.value.trim()) runCheck();
  });

  $('openOptions').addEventListener('click', () => chrome.runtime.openOptionsPage());
  $('guideLink').addEventListener('click', (e) => {
    e.preventDefault();
    chrome.tabs.create({ url: chrome.runtime.getURL('src/welcome/welcome.html') });
  });

  /* ---------- quick check ---------- */
  const results = $('results');
  const status = $('quickStatus');
  const state = { text: '', raw: [], ignored: new Set(), language: '', warning: '', seq: 0 };
  let recheckTimer = 0;

  async function runCheck() {
    const text = quickText.value;
    if (!text.trim()) {
      results.replaceChildren();
      status.textContent = '';
      return;
    }
    const seq = ++state.seq;
    $('checkBtn').disabled = true;
    status.textContent = t('panel_checking');
    let res = null;
    try {
      res = await chrome.runtime.sendMessage({ type: 'check', text });
    } catch (e) {
      res = { ok: false, error: String(e) };
    }
    if (seq !== state.seq) return;
    $('checkBtn').disabled = false;
    if (!res || !res.ok) {
      status.textContent = t('badge_error', (res && res.error) || '?');
      return;
    }
    state.text = text;
    state.raw = M.adjustForEdit(res.matches || [], text, quickText.value);
    state.text = quickText.value;
    state.language = (res.language && res.language.name) || '';
    state.warning = res.warning || '';
    render();
  }

  function visible() {
    return M.dedupe(M.filter(state.raw, settings, state.ignored));
  }

  function render() {
    const list = visible();
    status.textContent = [t('panel_issues', list.length), state.language ? t('popup_detected', state.language) : '']
      .filter(Boolean)
      .join(' · ');
    const frag = document.createDocumentFragment();
    if (state.warning) frag.appendChild(GL.issueUI.el('div', 'warn', t('badge_offline', state.warning)));
    if (!list.length) frag.appendChild(GL.issueUI.el('div', 'empty', t('panel_noIssues')));
    for (const m of list) frag.appendChild(GL.issueUI.buildIssue(m, handlers, { compact: true, text: state.text }));
    results.replaceChildren(frag);
  }

  const handlers = {
    onReplace(m, value) {
      const text = quickText.value;
      if (text.substr(m.offset, m.length) !== m.text) return runCheck();
      quickText.focus();
      quickText.setSelectionRange(m.offset, m.offset + m.length);
      let ok = false;
      try {
        ok = value === '' ? document.execCommand('delete') : document.execCommand('insertText', false, value);
      } catch (e) {
        ok = false;
      }
      if (!ok) quickText.setRangeText(value, m.offset, m.offset + m.length, 'end');
      onTextChanged();
    },
    onIgnore(m) {
      state.ignored.add(M.ignoreKey(m));
      render();
    },
    onAddWord(m) {
      GL.settings.update((s) => {
        if (!s.dictionary.some((d) => d.toLowerCase() === m.text.toLowerCase())) s.dictionary.push(m.text);
      });
    },
    onDisableRule(m) {
      GL.settings.update((s) => {
        if (!s.disabledRules.some((r) => r.id === m.ruleId)) s.disabledRules.push({ id: m.ruleId, description: m.ruleDescription || m.shortMessage });
      });
    },
    onFocus(m) {
      if (quickText.value.substr(m.offset, m.length) !== m.text) return;
      quickText.focus();
      quickText.setSelectionRange(m.offset, m.offset + m.length);
    },
  };

  function onTextChanged() {
    const now = quickText.value;
    if (now === state.text) return;
    state.raw = M.adjustForEdit(state.raw, state.text, now);
    state.text = now;
    if (state.raw.length || results.childNodes.length) render();
    clearTimeout(recheckTimer);
    if (now.trim()) recheckTimer = setTimeout(runCheck, 1200);
    else {
      results.replaceChildren();
      status.textContent = '';
    }
  }

  quickText.addEventListener('input', onTextChanged);
  quickText.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) runCheck();
  });
  $('checkBtn').addEventListener('click', runCheck);
  $('clearBtn').addEventListener('click', () => {
    quickText.value = '';
    onTextChanged();
    quickText.focus();
  });
  $('copyBtn').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(quickText.value);
    } catch (e) {
      quickText.select();
      document.execCommand('copy');
    }
    const b = $('copyBtn');
    b.textContent = t('popup_copied');
    setTimeout(() => (b.textContent = t('popup_copy')), 1200);
  });

  /* ---------- AI assistant (optional, user's own key) ---------- */
  const aiBtn = $('aiBtn');
  const aiBox = $('aiBox');
  let aiSt = null;
  let aiSeq = 0;
  function aiName() {
    return GL.settings.AI_SHORT[(settings.ai || {}).provider] || 'AI';
  }
  function updateAIButton() {
    aiBtn.hidden = !GL.settings.aiReady(settings);
    aiBtn.textContent = t('ai_chip', aiName());
    aiBtn.title = t('ai_chipTitle2', GL.settings.aiDest(settings));
    if (aiBtn.hidden) closeAI();
  }
  function closeAI() {
    aiSeq++;
    aiSt = null;
    aiBox.hidden = true;
    aiBox.replaceChildren();
  }
  const aiHandlers = {
    onAction: (a) => runAI(a),
    onApply(target, value) {
      closeAI();
      handlers.onReplace({ offset: target.offset, length: target.length, text: target.text }, value);
    },
    onBack() {
      if (!aiSt) return;
      aiSt.phase = 'menu';
      renderAI();
    },
    onClose: () => closeAI(),
    onSettings: () => chrome.tabs.create({ url: chrome.runtime.getURL('src/options/options.html#ai') }),
  };
  function renderAI() {
    if (!aiSt) return;
    aiBox.hidden = false;
    aiBox.replaceChildren(GL.issueUI.buildAI(aiSt, aiHandlers));
  }
  async function runAI(action) {
    const st = aiSt;
    if (!st) return;
    const seq = ++aiSeq;
    st.phase = 'loading';
    st.action = action;
    renderAI();
    let res = null;
    try {
      res = await chrome.runtime.sendMessage({ type: 'ai', action, text: st.target.text });
    } catch (e) {
      res = { ok: false, error: String(e) };
    }
    if (seq !== aiSeq || st !== aiSt) return;
    if (res && res.ok) {
      st.phase = 'result';
      st.result = res.result;
    } else {
      st.phase = 'error';
      st.code = res && res.code;
      st.error = (res && res.error) || t('ai_error');
      st.fallback = (res && res.fallback) || null;
    }
    renderAI();
  }
  aiBtn.addEventListener('click', () => {
    const text = quickText.value;
    let start = quickText.selectionStart;
    let end = quickText.selectionEnd;
    let scope = 'selection';
    if (end - start < 2) {
      start = 0;
      end = text.length;
      scope = 'whole';
    }
    while (end > start && /\s/.test(text[end - 1])) end--;
    while (start < end && /\s/.test(text[start])) start++;
    if (end <= start) {
      quickText.focus();
      return;
    }
    const s = settings.ai || {};
    aiSt = {
      phase: 'menu',
      scope,
      target: { offset: start, length: end - start, text: text.slice(start, end) },
      provider: s.provider,
      providerName: aiName(),
      company: GL.settings.AI_COMPANY[s.provider] || '',
      dest: GL.settings.aiDest(settings),
    };
    renderAI();
  });
  updateAIButton();

  GL.settings.onChange((next) => {
    settings = next;
    updateAIButton();
    if (state.raw.length) render();
  });

  // Text sent from the "Check selection" context menu.
  if (windowMode) {
    const pending = await chrome.runtime.sendMessage({ type: 'takePendingText' });
    if (pending && pending.text) {
      quickText.value = pending.text;
      runCheck();
    }
  }
  quickText.focus();
})();

/* GrammarLens – settings page. Every change is saved immediately. */
(async function () {
  'use strict';
  const GL = globalThis.GL;
  const t = (...a) => GL.i18n.t(...a);
  const $ = (id) => document.getElementById(id);

  let settings = await GL.settings.get();
  let languages = [];
  GL.i18n.setLang(settings.uiLanguage);
  GL.i18n.apply(document);
  $('version').textContent = 'v' + chrome.runtime.getManifest().version;

  /* ---------- saving ---------- */
  let toastTimer = 0;
  function toast() {
    const el = $('toast');
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 1200);
  }
  async function save(patch) {
    settings = await GL.settings.set(patch);
    toast();
  }

  /* ---------- simple fields ---------- */
  const textTimers = {};
  function fillFields() {
    document.querySelectorAll('[data-key]').forEach((el) => {
      const key = el.getAttribute('data-key');
      if (el === document.activeElement && el.tagName === 'INPUT' && el.type !== 'checkbox') return;
      if (el.type === 'checkbox') el.checked = !!settings[key];
      else el.value = settings[key] == null ? '' : settings[key];
    });
    document.querySelectorAll('[data-variant]').forEach((el) => {
      el.value = (settings.variants || {})[el.getAttribute('data-variant')] || el.options[0].value;
    });
    document.querySelectorAll('input[name="server"]').forEach((r) => (r.checked = r.value === settings.server));
    document.querySelectorAll('.sub').forEach((s) => s.classList.toggle('show', s.getAttribute('data-for') === settings.server));
  }

  document.querySelectorAll('[data-key]').forEach((el) => {
    const key = el.getAttribute('data-key');
    if (el.type === 'checkbox') el.addEventListener('change', () => save({ [key]: el.checked }));
    else if (el.tagName === 'SELECT') el.addEventListener('change', () => save({ [key]: el.value }));
    else {
      el.addEventListener('input', () => {
        clearTimeout(textTimers[key]);
        textTimers[key] = setTimeout(() => save({ [key]: el.value.trim() }), 500);
      });
    }
  });
  document.querySelectorAll('[data-variant]').forEach((el) => {
    el.addEventListener('change', () => save({ variants: Object.assign({}, settings.variants, { [el.getAttribute('data-variant')]: el.value }) }));
  });
  document.querySelectorAll('input[name="server"]').forEach((r) =>
    r.addEventListener('change', () => {
      $('testResult').textContent = '';
      save({ server: r.value }).then(() => {
        fillFields();
        loadLanguages(); // the built-in engine and LanguageTool know different languages
      });
    })
  );

  // The interface language changes the whole page: just reload it.
  document.querySelector('[data-key="uiLanguage"]').addEventListener('change', () => setTimeout(() => location.reload(), 150));

  /* ---------- languages ---------- */
  function fillLanguages() {
    GL.issueUI.fillLanguageSelect($('textLanguage'), languages, settings.language, { auto: true, vi: true });
    GL.issueUI.fillLanguageSelect($('motherTongue'), languages, settings.motherTongue, { none: true });
  }
  function loadLanguages() {
    chrome.runtime.sendMessage({ type: 'languages' }).then((list) => {
      languages = list || [];
      fillLanguages();
    });
  }
  fillLanguages();
  loadLanguages();

  /* ---------- server test ---------- */
  $('testServer').addEventListener('click', async () => {
    const out = $('testResult');
    // Save pending text inputs first.
    const patch = {};
    document.querySelectorAll('.sub input[data-key]').forEach((el) => (patch[el.getAttribute('data-key')] = el.value.trim()));
    await GL.settings.set(patch);
    out.className = 'muted';
    out.textContent = t('opt_testing');
    const res = await chrome.runtime.sendMessage({ type: 'testServer' });
    out.className = res && res.ok ? 'ok' : 'bad';
    out.textContent = res && res.ok ? t('opt_testOk', res.info) : t('opt_testFail', (res && res.error) || '?');
  });

  /* ---------- AI assistant ----------
   * The key is written once, through the service worker ("aiSetKey"), and never read back:
   * this page only learns whether a key exists (settings.ai.hasKey).
   */
  const AI = globalThis.GLAI;
  const aiTimers = {};
  let keyProv = null; // provider whose key field is on screen
  function aiState() {
    const ai = Object.assign({ provider: 'off', models: {}, baseUrls: {}, hasKey: {} }, settings.ai || {});
    delete ai.keys;
    return ai;
  }
  function fillAI() {
    const ai = aiState();
    const sel = $('aiProvider');
    if (!sel.options.length) {
      const add = (value, label) => {
        const o = document.createElement('option');
        o.value = value;
        o.textContent = label;
        sel.appendChild(o);
      };
      add('off', t('opt_aiOff'));
      for (const p of Object.values(AI.PROVIDERS)) add(p.id, p.name + (p.id === AI.DEFAULT_PROVIDER ? ' – ' + t('opt_aiRecommended') : ''));
    }
    sel.value = ai.provider in AI.PROVIDERS ? ai.provider : 'off';
    const p = AI.PROVIDERS[sel.value];
    $('aiFields').hidden = !p;
    $('aiBilling').hidden = !p;
    if (!p) return;
    $('aiBilling').textContent = t('opt_aiBill_' + p.billing);
    const setVal = (id, v) => {
      if (document.activeElement !== $(id)) $(id).value = v || '';
    };
    const has = !!ai.hasKey[p.id];
    // A key being typed survives re-renders (settings can change in another tab meanwhile);
    // the field is emptied only when the provider changes or after the key is saved.
    if (keyProv !== p.id) $('aiKey').value = '';
    keyProv = p.id;
    $('aiKey').placeholder = has ? t('opt_aiKeySaved') : p.keyOptional ? '(optional)' : '';
    $('aiKeyClear').hidden = !has;
    setVal('aiModel', ai.models[p.id]);
    setVal('aiBaseUrl', ai.baseUrls[p.id]);
    $('aiModel').placeholder = p.model;
    $('aiBaseUrl').placeholder = p.base;
    $('aiModelHint').textContent = t('opt_aiModelHint', p.model);
    $('aiKeyHint').textContent = t('opt_aiKeyHint', AI.destination(p.id, $('aiBaseUrl').value));
    const link = $('aiKeyLink');
    link.hidden = !p.keyUrl;
    if (p.keyUrl) link.href = p.keyUrl;
    const dl = $('aiModels');
    dl.replaceChildren();
    for (const m of p.models) {
      const o = document.createElement('option');
      o.value = m;
      dl.appendChild(o);
    }
  }
  /** settings.ai with the model and address typed on this page (no key: keys are stored apart). */
  function aiFromInputs() {
    const ai = aiState();
    const id = $('aiProvider').value;
    const next = { provider: id, models: Object.assign({}, ai.models), baseUrls: Object.assign({}, ai.baseUrls), hasKey: Object.assign({}, ai.hasKey) };
    if (AI.PROVIDERS[id]) {
      next.models[id] = $('aiModel').value.trim();
      next.baseUrls[id] = $('aiBaseUrl').value.trim();
    }
    return next;
  }
  async function saveKey(value) {
    const provider = $('aiProvider').value;
    if (!AI.PROVIDERS[provider]) return;
    const res = await chrome.runtime.sendMessage({ type: 'aiSetKey', provider, key: value });
    if (res && res.ok) {
      settings = await GL.settings.get();
      if ($('aiKey').value.trim() === value || !value) $('aiKey').value = ''; // saved: show “saved” instead
      fillAI();
    }
  }
  $('aiProvider').addEventListener('change', () => {
    $('aiTestResult').textContent = '';
    save({ ai: Object.assign(aiState(), { provider: $('aiProvider').value }) }).then(fillAI);
  });
  ['aiModel', 'aiBaseUrl'].forEach((id) =>
    $(id).addEventListener('input', () => {
      clearTimeout(aiTimers[id]);
      aiTimers[id] = setTimeout(() => save({ ai: aiFromInputs() }), 500);
    })
  );
  $('aiKey').addEventListener('input', () => {
    clearTimeout(aiTimers.key);
    const v = $('aiKey').value.trim();
    if (v) aiTimers.key = setTimeout(() => saveKey(v), 600);
  });
  $('aiKeyClear').addEventListener('click', () => {
    clearTimeout(aiTimers.key);
    saveKey('');
  });
  $('aiKeyShow').addEventListener('click', () => {
    const k = $('aiKey');
    k.type = k.type === 'password' ? 'text' : 'password';
    $('aiKeyShow').textContent = t(k.type === 'password' ? 'opt_aiShow' : 'opt_aiHide');
  });
  $('aiTest').addEventListener('click', async () => {
    const out = $('aiTestResult');
    const ai = aiFromInputs();
    const typed = $('aiKey').value.trim();
    Object.values(aiTimers).forEach(clearTimeout);
    await save({ ai });
    if (typed) await saveKey(typed);
    out.className = 'muted';
    out.textContent = t('opt_aiTesting');
    const res = await chrome.runtime.sendMessage({ type: 'aiTest', ai: { provider: ai.provider, models: ai.models, baseUrls: ai.baseUrls } });
    out.className = res && res.ok ? 'ok' : 'bad';
    out.textContent = res && res.ok ? t('opt_aiTestOk', res.info, res.sample) : (res && res.error) || '?';
  });
  fillAI();

  /* ---------- lists ---------- */
  function li(cls) {
    const e = document.createElement('li');
    if (cls) e.className = cls;
    return e;
  }
  function emptyItem(key) {
    const e = li('empty');
    e.textContent = t(key);
    return e;
  }

  function renderWords() {
    const ul = $('wordList');
    ul.replaceChildren();
    const words = settings.dictionary.slice().sort((a, b) => a.localeCompare(b));
    if (!words.length) ul.appendChild(emptyItem('opt_noWords'));
    for (const w of words) {
      const item = li();
      const span = document.createElement('span');
      span.textContent = w;
      const x = document.createElement('button');
      x.type = 'button';
      x.textContent = '×';
      x.title = t('opt_remove');
      x.addEventListener('click', () => save({ dictionary: settings.dictionary.filter((d) => d !== w) }).then(renderAll));
      item.append(span, x);
      ul.appendChild(item);
    }
  }

  function renderRules() {
    const ul = $('ruleList');
    ul.replaceChildren();
    if (!settings.disabledRules.length) ul.appendChild(emptyItem('opt_noRules'));
    for (const r of settings.disabledRules) {
      const item = li();
      const text = document.createElement('div');
      text.className = 'grow';
      const d = document.createElement('div');
      d.textContent = r.description || r.id;
      const c = document.createElement('code');
      c.textContent = r.id;
      text.append(d, c);
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = t('opt_enableRule');
      b.addEventListener('click', () => save({ disabledRules: settings.disabledRules.filter((x) => x.id !== r.id) }).then(renderAll));
      item.append(text, b);
      ul.appendChild(item);
    }
  }

  function renderSites() {
    const ul = $('siteList');
    ul.replaceChildren();
    if (!settings.disabledSites.length) ul.appendChild(emptyItem('opt_noSites'));
    for (const s of settings.disabledSites) {
      const item = li();
      const text = document.createElement('div');
      text.className = 'grow';
      text.textContent = s;
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = t('opt_remove');
      b.addEventListener('click', () => save({ disabledSites: settings.disabledSites.filter((x) => x !== s) }).then(renderAll));
      item.append(text, b);
      ul.appendChild(item);
    }
  }

  $('addWordForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const words = $('newWord')
      .value.split(/[,\n]/)
      .map((w) => w.trim())
      .filter(Boolean);
    if (!words.length) return;
    const dict = settings.dictionary.slice();
    for (const w of words) if (!dict.some((d) => d.toLowerCase() === w.toLowerCase())) dict.push(w);
    $('newWord').value = '';
    save({ dictionary: dict }).then(renderAll);
  });
  $('clearWords').addEventListener('click', () => {
    if (settings.dictionary.length && confirm(t('opt_clearAll') + '?')) save({ dictionary: [] }).then(renderAll);
  });
  $('addSiteForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const site = GL.settings.siteKey($('newSite').value);
    if (!site) return;
    $('newSite').value = '';
    if (!settings.disabledSites.includes(site)) save({ disabledSites: settings.disabledSites.concat(site).sort() }).then(renderAll);
  });

  function renderAll() {
    fillFields();
    fillAI();
    renderWords();
    renderRules();
    renderSites();
  }
  renderAll();

  // Keep in sync when settings change elsewhere (popup, in-page card…).
  GL.settings.onChange((next) => {
    const langChanged = next.uiLanguage !== settings.uiLanguage;
    settings = next;
    if (langChanged) return location.reload();
    renderAll();
    if (document.activeElement !== $('textLanguage') && document.activeElement !== $('motherTongue')) fillLanguages();
  });
})();

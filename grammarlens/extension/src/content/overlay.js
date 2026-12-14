/*
 * GrammarLens – in-page overlay drawn inside a closed-off shadow root:
 * underlines, the round status badge, the suggestion card and the issue panel.
 * Nothing is injected into the page's own elements.
 */
(function (root) {
  'use strict';
  const GL = (root.GL = root.GL || {});
  if (GL.overlay) return;
  const t = (...a) => GL.i18n.t(...a);
  const { el } = GL.issueUI;

  const CSS = `
  :host { all: initial; }
  .gl-layer { position: static; }
  .gl-clip { position: fixed; overflow: hidden; pointer-events: none; }
  .gl-u { position: absolute; height: 2px; border-radius: 2px; background: var(--gl-c); opacity: .85; pointer-events: none; }
  .gl-u.gl-hover { height: 3px; opacity: 1; }
  .gl-hl { position: absolute; background: var(--gl-c); opacity: .14; border-radius: 3px; pointer-events: none; }
  .gl-spelling { --gl-c: #e5484d; }
  .gl-grammar { --gl-c: #f59e0b; }
  .gl-style { --gl-c: #3b82f6; }
  .gl-synonym { --gl-c: #7c3aed; }
  .gl-hl.gl-synonym { opacity: .2; }
  .gl-ai { --gl-c: #6d28d9; }
  .gl-hl.gl-ai { opacity: .16; }

  .gl-badge { position: fixed; box-sizing: border-box; width: 22px; height: 22px; border-radius: 50%; border: 2px solid #fff;
    display: flex; align-items: center; justify-content: center; cursor: pointer; pointer-events: auto; user-select: none;
    font: 700 11px/1 system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif; color: #fff; background: #9ca3af;
    box-shadow: 0 1px 4px rgba(15, 23, 42, .3); transition: transform .12s ease; }
  .gl-badge:hover { transform: scale(1.15); }
  .gl-badge svg { width: 12px; height: 12px; display: block; }
  .gl-badge.gl-ok { background: #16a34a; }
  .gl-badge.gl-n-spelling { background: #e5484d; }
  .gl-badge.gl-n-grammar { background: #f59e0b; }
  .gl-badge.gl-n-style { background: #3b82f6; }
  .gl-badge.gl-manual { background: #4f46e5; }
  .gl-badge.gl-err { background: #6b7280; }
  .gl-badge.gl-offline { border-style: dashed; border-color: #fde68a; }
  .gl-badge.gl-checking { background: #fff; border-color: #fff; }
  .gl-badge.gl-checking::after { content: ""; width: 12px; height: 12px; border-radius: 50%; border: 2px solid #c7d2fe;
    border-top-color: #4f46e5; animation: gl-spin .7s linear infinite; box-sizing: border-box; }
  @keyframes gl-spin { to { transform: rotate(360deg); } }
  @keyframes gl-in { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }

  .gl-card, .gl-panel { position: fixed; box-sizing: border-box; background: #fff; pointer-events: auto; border: 1px solid #e5e7eb;
    box-shadow: 0 12px 32px rgba(15, 23, 42, .18), 0 2px 6px rgba(15, 23, 42, .08); animation: gl-in .12s ease-out;
    font: 14px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif; color: #1f2430; text-align: left; }
  .gl-card { width: 330px; max-width: calc(100vw - 16px); border-radius: 12px; padding: 12px 14px; }
  .gl-panel { width: 380px; max-width: calc(100vw - 16px); max-height: min(72vh, 580px); border-radius: 14px; display: flex; flex-direction: column; overflow: hidden; }
  .gl-panel-head { display: flex; align-items: center; gap: 8px; padding: 12px 14px; border-bottom: 1px solid #eef0f4; }
  .gl-brand { width: 22px; height: 22px; flex: none; }
  .gl-panel-title { font-weight: 700; font-size: 15px; flex: 1; }
  .gl-panel-list { overflow: auto; flex: 1; overscroll-behavior: contain; }
  .gl-panel-empty { padding: 28px 16px; text-align: center; color: #15803d; font-weight: 600; }
  .gl-panel-status { padding: 6px 14px; font-size: 12.5px; color: #92400e; background: #fffbeb; border-bottom: 1px solid #fde68a; }
  .gl-panel-foot { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; padding: 8px 14px; border-top: 1px solid #eef0f4; font-size: 12.5px; color: #6b7280; background: #fafbfc; }
  .gl-panel-foot .gl-lang { flex: 1; min-width: 120px; }
  .gl-link-btn { all: unset; cursor: pointer; color: #1f6feb; font-size: 12.5px; }
  .gl-link-btn:hover { text-decoration: underline; }
  .gl-link-btn.gl-ai-all { color: #6d28d9; font-weight: 600; }
  .gl-ai-allrow { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; padding: 8px 14px 0; border-top: 1px solid #eef0f3; }
  .gl-card-ai { width: 420px; max-height: min(70vh, 620px); overflow: auto; overscroll-behavior: contain; }
  .gl-chip { position: fixed; box-sizing: border-box; pointer-events: auto; cursor: pointer; user-select: none; display: flex; align-items: center; gap: 4px;
    padding: 4px 10px 4px 8px; border-radius: 999px; border: 1px solid #ddd3fb; background: #fff; color: #5b21b6;
    font: 600 12.5px/1.2 system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif; box-shadow: 0 4px 14px rgba(76, 29, 149, .18); animation: gl-in .12s ease-out; }
  .gl-chip:hover { background: #6d28d9; border-color: #6d28d9; color: #fff; }
  `;

  let host = null;
  let shadow = null;
  let stage = null;
  let card = null;
  let cardOwner = null;
  let panel = null;
  let panelOwner = null;
  let chip = null;

  function ensure() {
    if (host && host.isConnected) return shadow;
    host = document.createElement('grammarlens-root');
    host.setAttribute(
      'style',
      'all: initial !important; position: fixed !important; top: 0 !important; left: 0 !important; width: 0 !important; height: 0 !important; z-index: 2147483647 !important; display: block !important; pointer-events: none !important;'
    );
    shadow = host.attachShadow({ mode: 'open' });
    try {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(CSS + GL.issueUI.CSS);
      shadow.adoptedStyleSheets = [sheet];
    } catch (e) {
      const style = document.createElement('style');
      style.textContent = CSS + GL.issueUI.CSS;
      shadow.appendChild(style);
    }
    stage = document.createElement('div');
    shadow.appendChild(stage);
    (document.documentElement || document.body).appendChild(host);
    return shadow;
  }

  function svg(paths, viewBox, stroke) {
    const NS = 'http://www.w3.org/2000/svg';
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', viewBox || '0 0 24 24');
    s.setAttribute('aria-hidden', 'true');
    for (const p of paths) {
      const path = document.createElementNS(NS, 'path');
      for (const [k, v] of Object.entries(p)) path.setAttribute(k, v);
      if (stroke) {
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke', stroke);
        path.setAttribute('stroke-linecap', 'round');
        path.setAttribute('stroke-linejoin', 'round');
      }
      s.appendChild(path);
    }
    return s;
  }

  const checkIcon = () => svg([{ d: 'M5 12.5l4.2 4.2L19 7', 'stroke-width': '3.2' }], '0 0 24 24', '#fff');

  function brandIcon() {
    const s = svg(
      [
        { d: 'M4 2h16a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z', fill: '#4f46e5' },
        { d: 'M7 10.5l3 3 6.5-6.5', fill: 'none', stroke: '#fff', 'stroke-width': '2.4', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
        { d: 'M6 17.5c1.2-1.2 2.3-1.2 3.5 0s2.3 1.2 3.5 0 2.3-1.2 3.5 0', fill: 'none', stroke: '#fda4af', 'stroke-width': '1.8', 'stroke-linecap': 'round' },
      ],
      '0 0 24 24'
    );
    s.setAttribute('class', 'gl-brand');
    return s;
  }

  function createLayer() {
    ensure();
    const layer = el('div', 'gl-layer');
    const clip = el('div', 'gl-clip');
    const badge = el('div', 'gl-badge');
    badge.setAttribute('role', 'button');
    badge.setAttribute('tabindex', '-1');
    layer.append(clip, badge);
    stage.appendChild(layer);
    return { root: layer, clip, badge };
  }

  /** Update the badge only when its state changed (avoids DOM churn). */
  function setBadge(badge, state) {
    const key = [state.kind, state.count, state.offline, state.title].join('|');
    if (badge._glKey === key) return;
    badge._glKey = key;
    badge.className = 'gl-badge gl-' + state.kind + (state.offline ? ' gl-offline' : '') + (state.worst ? ' gl-n-' + state.worst : '');
    badge.title = state.title;
    badge.setAttribute('aria-label', state.title);
    badge.replaceChildren();
    if (state.kind === 'ok') badge.appendChild(checkIcon());
    else if (state.kind === 'issues') badge.textContent = state.count > 99 ? '99+' : String(state.count);
    else if (state.kind === 'err') badge.textContent = '!';
    else if (state.kind === 'manual') badge.textContent = '?';
  }

  function place(box, anchor, prefer) {
    const w = box.offsetWidth;
    const h = box.offsetHeight;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let left;
    let top;
    if (prefer === 'panel') {
      left = anchor.right - w;
      top = anchor.top - h - 8;
      if (top < 8) top = anchor.bottom + 8;
    } else {
      left = anchor.left - 12;
      top = anchor.bottom + 6;
      if (top + h > vh - 8) top = anchor.top - h - 6;
    }
    left = Math.max(8, Math.min(left, vw - w - 8));
    top = Math.max(8, Math.min(top, vh - h - 8));
    box.style.left = left + 'px';
    box.style.top = top + 'px';
  }

  function stopFocusSteal(node) {
    // Keep the caret in the text field when clicking our buttons.
    node.addEventListener('mousedown', (e) => {
      if (!(e.target instanceof HTMLAnchorElement)) e.preventDefault();
    });
  }

  function showCard(owner, match, anchor, handlers) {
    hideCard();
    ensure();
    card = el('div', 'gl-card');
    card.setAttribute('role', 'dialog');
    card.appendChild(GL.issueUI.buildIssue(match, handlers, {}));
    stopFocusSteal(card);
    stage.appendChild(card);
    cardOwner = owner;
    place(card, anchor, 'card');
  }

  /** Synonym card for a double-clicked word (res = GLEngine.synonyms result). */
  function showSynonyms(owner, res, anchor, handlers) {
    hideCard();
    ensure();
    card = el('div', 'gl-card gl-card-syn');
    card.setAttribute('role', 'dialog');
    card.appendChild(GL.issueUI.buildSynonyms(res, handlers));
    stopFocusSteal(card);
    stage.appendChild(card);
    cardOwner = owner;
    place(card, anchor, 'card');
  }

  /** AI assistant card (st and handlers: see GL.issueUI.buildAI). */
  function showAI(owner, st, anchor, handlers) {
    hideCard();
    hideChip();
    ensure();
    card = el('div', 'gl-card gl-card-ai');
    card.setAttribute('role', 'dialog');
    card._anchor = anchor;
    card._handlers = handlers;
    card.appendChild(GL.issueUI.buildAI(st, handlers));
    stopFocusSteal(card);
    stage.appendChild(card);
    cardOwner = owner;
    place(card, anchor, 'card');
  }

  /** Re-render the open AI card in place (same owner). Returns false if it was closed meanwhile. */
  function updateAI(owner, st) {
    if (!card || cardOwner !== owner || !card.classList.contains('gl-card-ai')) return false;
    card.replaceChildren(GL.issueUI.buildAI(st, card._handlers));
    place(card, card._anchor, 'card');
    return true;
  }

  /** Small "✨ AI" button next to a text selection. */
  function showChip(owner, rect, label, title, onClick) {
    hideChip();
    ensure();
    chip = el('div', 'gl-chip', label);
    chip.setAttribute('role', 'button');
    chip.title = title || '';
    chip._owner = owner;
    stopFocusSteal(chip);
    chip.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const c = chip;
      hideChip();
      onClick(c ? c._rect : rect);
    });
    chip._rect = rect;
    stage.appendChild(chip);
    const w = chip.offsetWidth;
    const h = chip.offsetHeight;
    let left = Math.min(rect.right - w, window.innerWidth - w - 8);
    let top = rect.bottom + 6;
    if (top + h > window.innerHeight - 8) top = rect.top - h - 6;
    chip.style.left = Math.max(8, left) + 'px';
    chip.style.top = Math.max(8, top) + 'px';
  }

  function hideChip() {
    if (chip) chip.remove();
    chip = null;
  }

  function hideCard() {
    if (card) card.remove();
    const owner = cardOwner;
    card = null;
    cardOwner = null;
    if (owner && owner.onCardClosed) owner.onCardClosed();
  }

  /**
   * data: { matches, text, status, language, warning, count }
   * handlers: issue handlers + { onRecheck, onDisableSite, onSettings, onClose }
   */
  function showPanel(owner, anchor, data, handlers) {
    hidePanel();
    ensure();
    panel = el('div', 'gl-panel');
    panel.setAttribute('role', 'dialog');
    panelOwner = owner;
    panel._anchor = anchor;
    panel._handlers = handlers;
    fillPanel(data);
    stopFocusSteal(panel);
    stage.appendChild(panel);
    place(panel, anchor, 'panel');
  }

  function fillPanel(data) {
    const h = panel._handlers;
    panel.replaceChildren();
    const head = el('div', 'gl-panel-head');
    const titleText = data.status === 'checking' && !data.matches.length ? t('panel_checking') : t('panel_issues', data.matches.length);
    const x = el('button', 'gl-x', '×');
    x.type = 'button';
    x.title = t('card_close');
    x.addEventListener('click', () => hidePanel());
    head.append(brandIcon(), el('div', 'gl-panel-title', titleText), x);
    panel.appendChild(head);

    if (data.warning) panel.appendChild(el('div', 'gl-panel-status', t('badge_offline', data.warning)));

    const list = el('div', 'gl-panel-list');
    if (!data.matches.length && data.status !== 'checking') {
      list.appendChild(el('div', 'gl-panel-empty', t('panel_noIssues')));
    }
    for (const m of data.matches) list.appendChild(GL.issueUI.buildIssue(m, h, { compact: true, text: data.text }));
    panel.appendChild(list);

    const foot = el('div', 'gl-panel-foot');
    foot.appendChild(el('span', 'gl-lang', data.language ? t('panel_language', data.language) : ''));
    const link = (label, fn) => {
      const b = el('button', 'gl-link-btn', label);
      b.type = 'button';
      b.addEventListener('click', fn);
      foot.appendChild(b);
    };
    if (h.onAIAll) {
      // Says where the text would go, right next to the button; nothing is sent until it is clicked.
      const row = el('div', 'gl-ai-allrow');
      if ((data.text || '').trim().length > 2000) {
        row.append(el('span', 'gl-ai-dest', t('ai_improveAllLong')));
      } else {
        const b = el('button', 'gl-link-btn gl-ai-all', t('ai_improveAll'));
        b.type = 'button';
        b.addEventListener('click', () => h.onAIAll());
        row.append(b, el('span', 'gl-ai-dest', t('ai_improveAllDest', h.aiDest || 'AI')));
      }
      panel.appendChild(row);
    }
    link(t('panel_recheck'), () => h.onRecheck());
    link(t('panel_disableSite'), () => h.onDisableSite());
    link(t('panel_settings'), () => h.onSettings());
    panel.appendChild(foot);
  }

  function refreshPanel(owner, data, anchor) {
    if (!panel || panelOwner !== owner) return;
    const list = panel.querySelector('.gl-panel-list');
    const scroll = list ? list.scrollTop : 0;
    fillPanel(data);
    const newList = panel.querySelector('.gl-panel-list');
    if (newList) newList.scrollTop = scroll;
    if (anchor) panel._anchor = anchor;
    place(panel, panel._anchor, 'panel');
  }

  function hidePanel() {
    if (panel) panel.remove();
    panel = null;
    panelOwner = null;
  }

  function isOurs(event) {
    return !!host && event.composedPath().includes(host);
  }

  function destroy() {
    hideChip();
    hideCard();
    hidePanel();
    if (host) host.remove();
    host = null;
  }

  GL.overlay = {
    ensure,
    container: () => (ensure(), stage),
    createLayer,
    setBadge,
    showCard,
    showSynonyms,
    showAI,
    updateAI,
    showChip,
    hideChip,
    chipOwner: () => (chip ? chip._owner : null),
    hideCard,
    cardOwner: () => cardOwner,
    showPanel,
    refreshPanel,
    hidePanel,
    panelOwner: () => panelOwner,
    isOurs,
    destroy,
  };
})(globalThis);

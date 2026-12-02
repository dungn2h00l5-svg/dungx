/*
 * GrammarLens – DOM builders shared by the in-page overlay (shadow DOM),
 * the popup and the welcome page: suggestion card + issue list items.
 * Everything is built with textContent (never innerHTML) because the messages
 * come from a remote server and the text comes from the page.
 */
(function (root) {
  'use strict';
  const GL = (root.GL = root.GL || {});
  if (GL.issueUI) return;

  const t = (...a) => GL.i18n.t(...a);

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function kindLabel(kind) {
    return t('kind_' + kind);
  }

  function title(m) {
    if (m.kind === 'spelling') return m.shortMessage || kindLabel('spelling');
    return m.shortMessage || m.categoryName || kindLabel(m.kind);
  }

  /**
   * handlers: { onReplace(m, value), onIgnore(m), onAddWord(m), onDisableRule(m), onClose(), onFocus(m) }
   * opts.compact: list mode (shows a context snippet), opts.text: the full text
   */
  function buildIssue(m, handlers, opts) {
    opts = opts || {};
    const box = el('div', 'gl-issue gl-k-' + m.kind + (opts.compact ? ' gl-compact' : ''));
    box.setAttribute('data-offset', String(m.offset));

    const head = el('div', 'gl-issue-head');
    head.append(el('span', 'gl-dot'), el('span', 'gl-issue-title', title(m)));
    if (handlers.onClose && !opts.compact) {
      const x = el('button', 'gl-x', '×');
      x.type = 'button';
      x.title = t('card_close');
      x.setAttribute('aria-label', t('card_close'));
      x.addEventListener('click', () => handlers.onClose());
      head.append(x);
    }
    box.append(head);

    if (opts.compact && opts.text != null) {
      const ctx = el('div', 'gl-context');
      const start = Math.max(0, m.offset - 32);
      const end = Math.min(opts.text.length, m.offset + m.length + 32);
      const before = (start > 0 ? '…' : '') + opts.text.slice(start, m.offset).replace(/\s+/g, ' ');
      const after = opts.text.slice(m.offset + m.length, end).replace(/\s+/g, ' ') + (end < opts.text.length ? '…' : '');
      const mark = el('mark', null, m.text || ' ');
      ctx.append(document.createTextNode(before), mark, document.createTextNode(after));
      if (handlers.onFocus) {
        ctx.title = t('panel_showInText');
        ctx.classList.add('gl-clickable');
        ctx.addEventListener('click', () => handlers.onFocus(m));
      }
      box.append(ctx);
    }

    if (m.message && m.message !== title(m)) box.append(el('div', 'gl-msg', m.message));

    const sugs = el('div', 'gl-sugs');
    if (m.replacements.length) {
      for (const value of m.replacements) {
        const b = el('button', 'gl-sug', value === '' ? t('card_delete') : value);
        b.type = 'button';
        b.addEventListener('click', () => handlers.onReplace && handlers.onReplace(m, value));
        sugs.append(b);
      }
    } else {
      sugs.append(el('span', 'gl-nosug', t('card_noSuggestion')));
    }
    box.append(sugs);

    const actions = el('div', 'gl-actions');
    const addAction = (label, fn, cls) => {
      if (!fn) return;
      const b = el('button', 'gl-act' + (cls ? ' ' + cls : ''), label);
      b.type = 'button';
      b.addEventListener('click', () => fn(m));
      actions.append(b);
    };
    addAction(t('card_ignore'), handlers.onIgnore);
    if (m.kind === 'spelling') addAction(t('card_addWord'), handlers.onAddWord);
    addAction(t('card_disableRule'), handlers.onDisableRule);
    if (m.url && /^https?:\/\//.test(m.url)) {
      const a = el('a', 'gl-act gl-link', t('card_learnMore'));
      a.href = m.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      actions.append(a);
    }
    if (actions.childNodes.length) box.append(actions);

    if (!opts.compact && m.ruleDescription) {
      box.append(el('div', 'gl-rule', m.ruleDescription));
    }
    return box;
  }

  /** CSS for the card / list; injected into the shadow root and into extension pages. */
  const CSS = `
  .gl-issue { --gl-c: #e5484d; font: 14px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; color: #1f2430; }
  .gl-k-spelling { --gl-c: #e5484d; }
  .gl-k-grammar { --gl-c: #f59e0b; }
  .gl-k-style { --gl-c: #3b82f6; }
  .gl-issue-head { display: flex; align-items: center; gap: 8px; margin-bottom: 4px; }
  .gl-dot { width: 10px; height: 10px; border-radius: 50%; background: var(--gl-c); flex: none; }
  .gl-issue-title { font-weight: 600; flex: 1; min-width: 0; }
  .gl-x { all: unset; cursor: pointer; width: 24px; height: 24px; border-radius: 6px; text-align: center; line-height: 24px; font-size: 18px; color: #6b7280; }
  .gl-x:hover { background: #f1f3f7; color: #111827; }
  .gl-msg { color: #4b5563; margin: 2px 0 8px; font-size: 13px; }
  .gl-context { background: #f7f8fb; border-radius: 8px; padding: 6px 8px; margin: 4px 0 6px; font-size: 13px; color: #374151; word-break: break-word; }
  .gl-context mark { background: transparent; color: inherit; border-bottom: 2px solid var(--gl-c); font-weight: 600; }
  .gl-clickable { cursor: pointer; }
  .gl-clickable:hover { background: #eef1f7; }
  .gl-sugs { display: flex; flex-wrap: wrap; gap: 6px; margin: 6px 0 4px; }
  .gl-sug { all: unset; cursor: pointer; background: #1f6feb; color: #fff; font-weight: 600; font-size: 14px; padding: 4px 10px; border-radius: 6px; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: pre; }
  .gl-sug:hover { background: #1958c4; }
  .gl-sug:focus-visible, .gl-act:focus-visible { outline: 2px solid #1f6feb; outline-offset: 2px; }
  .gl-nosug { color: #6b7280; font-size: 13px; font-style: italic; }
  .gl-actions { display: flex; flex-wrap: wrap; gap: 4px 12px; margin-top: 8px; border-top: 1px solid #eef0f4; padding-top: 8px; }
  .gl-act { all: unset; cursor: pointer; color: #4b5563; font-size: 12.5px; }
  .gl-act:hover { color: #1f6feb; text-decoration: underline; }
  .gl-rule { margin-top: 6px; color: #9ca3af; font-size: 11.5px; }
  .gl-compact { padding: 10px 12px; border-bottom: 1px solid #eef0f4; }
  .gl-compact:last-child { border-bottom: 0; }
  .gl-compact .gl-msg { margin-bottom: 4px; }
  `;

  /**
   * Fill a <select> with LanguageTool languages.
   * opts: { auto: bool, vi: bool, none: bool }
   */
  function fillLanguageSelect(select, list, value, opts) {
    opts = opts || {};
    select.replaceChildren();
    const add = (v, label) => {
      const o = document.createElement('option');
      o.value = v;
      o.textContent = label;
      select.appendChild(o);
    };
    if (opts.none) add('', t('lang_none'));
    if (opts.auto) add('auto', t('lang_auto'));
    if (opts.vi) add('vi', t('lang_vi'));
    const seen = new Set();
    const sorted = (list || [])
      .filter((l) => l && l.longCode && !/-x-/.test(l.longCode))
      .sort((a, b) => a.name.localeCompare(b.name));
    for (const l of sorted) {
      if (seen.has(l.longCode)) continue;
      seen.add(l.longCode);
      add(l.longCode, l.name + ' (' + l.longCode + ')');
    }
    if (value && ![...select.options].some((o) => o.value === value)) add(value, value);
    select.value = value || (opts.auto ? 'auto' : '');
  }

  GL.issueUI = { buildIssue, kindLabel, title, el, CSS, fillLanguageSelect };
})(globalThis);

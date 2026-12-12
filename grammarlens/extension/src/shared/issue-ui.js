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
   * Word-level diff of a sentence and its rewrite, built as DOM (del / ins).
   * Words keep their trailing spaces so "In order to" → "To" reads as one block.
   */
  function diffNodes(a, b) {
    const A = a.match(/\s*\S+\s*/g) || [];
    const B = b.match(/\s*\S+\s*/g) || [];
    const same = (x, y) => x.trim() === y.trim();
    const n = A.length;
    const m = B.length;
    const L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = same(A[i], B[j]) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const frag = document.createDocumentFragment();
    const text = (x) => frag.append(document.createTextNode(x));
    const wrap = (tag, x) => {
      text(x.match(/^\s*/)[0]);
      frag.append(el(tag, null, x.trim()));
      text(x.match(/\s*$/)[0]);
    };
    let del = '';
    let ins = '';
    const flush = () => {
      if (del.trim()) {
        wrap('del', del);
        if (ins.trim() && !/\s$/.test(del)) text(' ');
      }
      if (ins.trim()) wrap('ins', ins);
      del = ins = '';
    };
    let i = 0;
    let j = 0;
    while (i < n || j < m) {
      if (i < n && j < m && same(A[i], B[j])) {
        flush();
        text(B[j]);
        i++;
        j++;
      } else if (j < m && (i >= n || L[i][j + 1] >= L[i + 1][j])) ins += B[j++];
      else del += A[i++];
    }
    flush();
    return frag;
  }

  /** A pseudo-match covering the rewritten sentence, for handlers.onReplace. */
  function rewriteTarget(m) {
    const rw = m.rewrite;
    return Object.assign({}, m, { offset: rw.offset, length: rw.length, text: rw.original, rewrite: null });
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

    // Built-in engine: the whole sentence with every fix applied (like a "rewrite" suggestion).
    const rw = m.rewrite;
    if (!opts.compact && rw && rw.original && rw.value !== rw.original && handlers.onReplace) {
      const sec = el('div', 'gl-rw');
      sec.append(el('div', 'gl-rw-label', t('card_rewrite')));
      const diff = el('div', 'gl-diff');
      diff.append(diffNodes(rw.original, rw.value));
      sec.append(diff);
      const use = el('button', 'gl-rw-use', t('card_useSentence'));
      use.type = 'button';
      use.addEventListener('click', () => handlers.onReplace(rewriteTarget(m), rw.value));
      sec.append(use);
      box.append(sec);
    }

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

  /**
   * Synonym card for a double-clicked word.
   * res: result of GLEngine.synonyms (+ edits[].text), handlers: { onReplace(target, value), onClose() }
   */
  function buildSynonyms(res, handlers) {
    const box = el('div', 'gl-issue gl-k-synonym');
    const head = el('div', 'gl-issue-head');
    head.append(el('span', 'gl-dot'), el('span', 'gl-issue-title', t('card_synonyms')), el('b', 'gl-syn-word', res.word));
    if (handlers.onClose) {
      const x = el('button', 'gl-x', '×');
      x.type = 'button';
      x.title = t('card_close');
      x.setAttribute('aria-label', t('card_close'));
      x.addEventListener('click', () => handlers.onClose());
      head.append(x);
    }
    box.append(head);
    if (!res.groups || !res.groups.length) {
      box.append(el('div', 'gl-nosug', t('card_noSynonyms', res.word)));
      return box;
    }
    for (const g of res.groups) {
      const group = el('div', 'gl-syn-group');
      if (g.label) group.append(el('div', 'gl-syn-label', g.label));
      const sugs = el('div', 'gl-sugs');
      g.items.forEach((value, k) => {
        const ed = g.edits[k];
        if (!ed) return;
        const b = el('button', 'gl-sug gl-syn', value);
        b.type = 'button';
        b.addEventListener('click', () => {
          const target = { offset: ed.offset, length: ed.length, text: ed.text, kind: 'synonym', ruleId: 'GL_SYNONYM', replacements: [ed.value] };
          if (handlers.onReplace) handlers.onReplace(target, ed.value);
        });
        sugs.append(b);
      });
      group.append(sugs);
      box.append(group);
    }
    box.append(el('div', 'gl-rule', t('card_synSource')));
    return box;
  }

  /** CSS for the card / list; injected into the shadow root and into extension pages. */
  const CSS = `
  .gl-issue { --gl-c: #e5484d; font: 14px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; color: #1f2430; }
  .gl-k-spelling { --gl-c: #e5484d; }
  .gl-k-grammar { --gl-c: #f59e0b; }
  .gl-k-style { --gl-c: #3b82f6; }
  .gl-k-synonym { --gl-c: #7c3aed; }
  .gl-syn-word { font-weight: 700; color: #5b21b6; margin-right: auto; }
  .gl-k-synonym .gl-issue-title { flex: none; }
  .gl-syn-group { margin: 6px 0 2px; }
  .gl-syn-label { font-size: 11.5px; text-transform: uppercase; letter-spacing: .04em; color: #6b7280; }
  .gl-sug.gl-syn { background: #f3efff; color: #4c1d95; border: 1px solid #ddd3fb; }
  .gl-sug.gl-syn:hover { background: #7c3aed; color: #fff; }
  .gl-rw { margin-top: 8px; padding: 8px; background: #f6fbf7; border: 1px solid #d5eedb; border-radius: 8px; }
  .gl-rw-label { font-size: 11.5px; text-transform: uppercase; letter-spacing: .04em; color: #4b6b55; margin-bottom: 4px; }
  .gl-diff { font-size: 13.5px; color: #1f2430; word-break: break-word; }
  .gl-diff del { color: #b42318; text-decoration: line-through; background: #fde8e7; border-radius: 3px; padding: 0 2px; }
  .gl-diff ins { color: #146c2e; text-decoration: none; background: #dcf5e3; border-radius: 3px; padding: 0 2px; font-weight: 600; }
  .gl-rw-use { all: unset; cursor: pointer; margin-top: 6px; display: inline-block; background: #15803d; color: #fff; font-weight: 600; font-size: 13px; padding: 3px 10px; border-radius: 6px; }
  .gl-rw-use:hover { background: #116530; }
  .gl-rw-use:focus-visible { outline: 2px solid #15803d; outline-offset: 2px; }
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

  GL.issueUI = { buildIssue, buildSynonyms, diffNodes, kindLabel, title, el, CSS, fillLanguageSelect };
})(globalThis);

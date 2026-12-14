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
    if (!opts.compact && handlers.onAISentence) {
      const row = el('div', 'gl-ai-linkrow');
      const ai = el('button', 'gl-ai-link', t('ai_rewriteSentence'));
      ai.type = 'button';
      ai.addEventListener('click', () => handlers.onAISentence(m));
      row.append(ai, el('span', 'gl-ai-dest', t('ai_destSentence', handlers.aiDest || 'AI')));
      box.append(row);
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
    if (handlers.onAISynonyms) box.append(aiSynonymsButton(res, handlers));
    box.append(el('div', 'gl-rule', t('card_synSource')));
    return box;
  }

  /** "More from AI" in the synonym card: asks the AI for words that fit this sentence. */
  function aiSynonymsButton(res, handlers) {
    const wrap = el('div', 'gl-syn-ai gl-ai-linkrow');
    const b = el('button', 'gl-ai-link', t('ai_moreSynonyms'));
    const dest = el('span', 'gl-ai-dest', t('ai_destSentence', handlers.aiDest || 'AI'));
    b.type = 'button';
    b.addEventListener('click', async () => {
      b.disabled = true;
      dest.remove();
      b.textContent = t('ai_loading', handlers.aiName || 'AI');
      let out = null;
      try {
        out = await handlers.onAISynonyms(res);
      } catch (e) {
        out = { error: String((e && e.message) || e) };
      }
      if (!out || out.error || !out.variants || !out.variants.length) {
        b.replaceWith(el('div', 'gl-ai-err', (out && out.error) || t('ai_error')));
        return;
      }
      const group = el('div', 'gl-syn-group');
      group.append(el('div', 'gl-syn-label', t('ai_synGroup', handlers.aiName || 'AI')));
      const sugs = el('div', 'gl-sugs');
      for (const value of out.variants) {
        const s = el('button', 'gl-sug gl-syn gl-syn-ai-item', value);
        s.type = 'button';
        s.addEventListener('click', () => {
          const target = Object.assign({ kind: 'synonym', ruleId: 'GL_SYNONYM_AI', replacements: [value] }, out.target);
          handlers.onReplace(target, value);
        });
        sugs.append(s);
      }
      group.append(sugs);
      wrap.replaceWith(group);
    });
    wrap.append(b, dest);
    return wrap;
  }

  const AI_ACTIONS = ['improve', 'formal', 'friendly', 'concise', 'simple', 'paraphrase', 'translate'];

  function words(s) {
    return (String(s).match(/[\p{L}\p{N}]+/gu) || []).length;
  }

  /**
   * AI assistant card.
   * st: { phase: 'menu'|'loading'|'result'|'error', scope: 'selection'|'whole'|'sentence',
   *       target: { offset, length, text }, provider, providerName, company, action, result, error, code }
   * handlers: { onAction(action), onApply(target, value), onBack(), onClose(), onSettings() }
   */
  function buildAI(st, handlers) {
    const box = el('div', 'gl-issue gl-k-ai gl-ai');
    box.setAttribute('data-phase', st.phase);
    const head = el('div', 'gl-issue-head');
    head.append(el('span', 'gl-dot'), el('span', 'gl-issue-title', '✨ ' + t('ai_title')), el('span', 'gl-ai-prov', st.providerName || 'AI'));
    if (handlers.onClose) {
      const x = el('button', 'gl-x', '×');
      x.type = 'button';
      x.title = t('card_close');
      x.setAttribute('aria-label', t('card_close'));
      x.addEventListener('click', () => handlers.onClose());
      head.append(x);
    }
    box.append(head);

    const text = st.target.text;
    const btn = (label, cls, fn) => {
      const b = el('button', cls, label);
      b.type = 'button';
      b.addEventListener('click', fn);
      return b;
    };

    if (st.phase === 'menu' || st.phase === 'loading') {
      box.append(el('div', 'gl-ai-scope', t('ai_scope_' + (st.scope || 'selection'), words(text))));
      const shown = text.replace(/\s+/g, ' ').trim();
      box.append(el('div', 'gl-context gl-ai-excerpt', shown.length > 160 ? shown.slice(0, 157) + '…' : shown));
    }

    if (st.phase === 'menu') {
      box.append(el('div', 'gl-ai-send', t('ai_sendNote', text.length.toLocaleString(), st.dest || st.providerName || 'AI')));
      const grid = el('div', 'gl-ai-acts');
      for (const a of AI_ACTIONS) grid.append(btn(t('ai_act_' + a), 'gl-ai-act', () => handlers.onAction(a)));
      box.append(grid);
    } else if (st.phase === 'loading') {
      const l = el('div', 'gl-ai-loading');
      l.append(el('span', 'gl-spin'), document.createTextNode(t('ai_loading', st.providerName || 'AI')));
      box.append(l);
    } else if (st.phase === 'result') {
      const r = st.result || { variants: [], notes: [] };
      box.append(el('div', 'gl-ai-scope', t('ai_act_' + st.action)));
      r.variants.forEach((v, i) => {
        const card = el('div', 'gl-ai-var');
        if (r.variants.length > 1) card.append(el('div', 'gl-rw-label', t('ai_option', i + 1)));
        if (v === text || v.trim() === text.trim()) {
          card.append(el('div', 'gl-ai-same', t('ai_noChange')));
        } else {
          const body = el('div', 'gl-diff');
          if (st.action === 'translate') body.textContent = v.trim();
          else body.append(diffNodes(text, v));
          card.append(body);
          const row = el('div', 'gl-ai-row');
          row.append(btn(t('ai_apply'), 'gl-rw-use gl-ai-apply', () => handlers.onApply(st.target, v)));
          const copy = btn(t('ai_copy'), 'gl-act', async () => {
            try {
              await navigator.clipboard.writeText(v.trim());
              copy.textContent = t('ai_copied');
            } catch (e) {
              /* clipboard blocked: nothing else to do */
            }
          });
          row.append(copy);
          card.append(row);
        }
        box.append(card);
      });
      if (r.notes && r.notes.length) {
        const notes = el('div', 'gl-ai-notes');
        notes.append(el('div', 'gl-rw-label', t('ai_notes')));
        const ul = el('ul');
        for (const n of r.notes) ul.append(el('li', null, n));
        notes.append(ul);
        box.append(notes);
      }
      const foot = el('div', 'gl-actions');
      foot.append(btn(t('ai_back'), 'gl-act', () => handlers.onBack()), btn(t('ai_retry'), 'gl-act', () => handlers.onAction(st.action)));
      box.append(foot);
    } else {
      box.append(el('div', 'gl-ai-err', st.error || t('ai_error')));
      // The offline engine takes over: its fixes for the same text, to review like an AI answer.
      if (st.fallback) {
        const fb = el('div', 'gl-ai-var gl-ai-fallback');
        fb.append(el('div', 'gl-rw-label', t('ai_fallback')));
        if (st.fallback.value && st.fallback.value !== text) {
          const body = el('div', 'gl-diff');
          body.append(diffNodes(text, st.fallback.value));
          fb.append(body);
          const row = el('div', 'gl-ai-row');
          row.append(btn(t('ai_apply'), 'gl-rw-use gl-ai-apply gl-ai-fb-apply', () => handlers.onApply(st.target, st.fallback.value)));
          fb.append(row);
        } else fb.append(el('div', 'gl-ai-same', t('ai_fallbackNone')));
        box.append(fb);
      }
      const foot = el('div', 'gl-actions');
      if (st.action) foot.append(btn(t('ai_retry'), 'gl-act', () => handlers.onAction(st.action)));
      foot.append(btn(t('ai_back'), 'gl-act', () => handlers.onBack()));
      if (handlers.onSettings) foot.append(btn(t('ai_openSettings'), 'gl-act', () => handlers.onSettings()));
      box.append(foot);
    }
    box.append(el('div', 'gl-rule', t('ai_privacy', st.dest || st.company || 'AI')));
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
  .gl-k-ai { --gl-c: #6d28d9; }
  .gl-ai-prov { font-size: 11.5px; font-weight: 600; color: #5b21b6; background: #f3efff; border-radius: 999px; padding: 1px 8px; margin-right: auto; }
  .gl-k-ai .gl-issue-title { flex: none; }
  .gl-ai-scope { font-size: 11.5px; text-transform: uppercase; letter-spacing: .04em; color: #6b7280; margin: 4px 0 2px; }
  .gl-ai-excerpt { max-height: 4.5em; overflow: hidden; }
  .gl-ai-acts { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin: 8px 0 4px; }
  .gl-ai-act { all: unset; cursor: pointer; box-sizing: border-box; padding: 6px 8px; border-radius: 8px; border: 1px solid #ddd3fb; background: #faf8ff; color: #3b0764; font-size: 13px; font-weight: 600; text-align: center; }
  .gl-ai-act:hover { background: #6d28d9; border-color: #6d28d9; color: #fff; }
  .gl-ai-act:focus-visible, .gl-ai-link:focus-visible { outline: 2px solid #6d28d9; outline-offset: 2px; }
  .gl-ai-loading { display: flex; align-items: center; gap: 8px; color: #4b5563; font-size: 13px; margin: 10px 0 6px; }
  .gl-spin { width: 14px; height: 14px; border-radius: 50%; border: 2px solid #ddd3fb; border-top-color: #6d28d9; animation: gl-spin .8s linear infinite; flex: none; }
  @keyframes gl-spin { to { transform: rotate(360deg); } }
  .gl-ai-var { margin-top: 8px; padding: 8px; background: #fbfaff; border: 1px solid #e9e3fd; border-radius: 8px; }
  .gl-ai-var .gl-diff, .gl-rw .gl-diff { white-space: pre-wrap; max-height: 240px; overflow: auto; }
  .gl-ai-row { display: flex; align-items: center; gap: 12px; margin-top: 6px; }
  .gl-ai-apply { margin-top: 0; background: #6d28d9; }
  .gl-ai-apply:hover { background: #5b21b6; }
  .gl-ai-same { color: #15803d; font-size: 13px; }
  .gl-ai-notes { margin-top: 8px; font-size: 12.5px; color: #374151; }
  .gl-ai-notes ul { margin: 2px 0 0; padding-left: 18px; }
  .gl-ai-err { margin: 8px 0 4px; padding: 6px 8px; border-radius: 8px; background: #fff1f0; color: #b42318; font-size: 13px; }
  .gl-ai-link { all: unset; cursor: pointer; display: inline-block; margin-top: 8px; color: #6d28d9; font-weight: 600; font-size: 13px; }
  .gl-ai-linkrow { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: 8px; }
  .gl-ai-dest { font-size: 11.5px; color: #6b7280; }
  .gl-ai-send { font-size: 12px; color: #4b5563; margin: 6px 0 0; }
  .gl-ai-fallback { background: #f6fbf7; border-color: #cfe9d6; }
  .gl-ai-link:hover { text-decoration: underline; }
  .gl-ai-link[disabled] { cursor: default; color: #6b7280; text-decoration: none; }
  .gl-link { color: #1f6feb; }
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

  GL.issueUI = { buildIssue, buildSynonyms, buildAI, AI_ACTIONS, diffNodes, kindLabel, title, el, CSS, fillLanguageSelect };
})(globalThis);

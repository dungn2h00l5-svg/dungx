/*
 * GrammarLens – content script: finds text fields, checks them, draws results.
 */
(function () {
  'use strict';
  const GL = globalThis.GL;
  if (!GL || GL.contentLoaded) return;
  GL.contentLoaded = true;

  const t = (...a) => GL.i18n.t(...a);
  const TM = GL.textmap;
  const UI = GL.overlay;
  const M = GL.matches;

  const fields = new Map(); // element -> Field
  let settings = null;
  let active = false;
  let dead = false;
  const hostname = location.hostname;
  const isTop = window === window.top;

  /* ---------------- helpers ---------------- */

  function alive() {
    try {
      return !!(chrome.runtime && chrome.runtime.id);
    } catch (e) {
      return false;
    }
  }

  async function send(msg) {
    if (!alive()) {
      shutdown();
      return null;
    }
    try {
      return await chrome.runtime.sendMessage(msg);
    } catch (e) {
      if (!alive() || /invalidated/i.test(String(e))) shutdown();
      return null;
    }
  }

  function unsupportedPage() {
    // Google Docs / Slides / Sheets draw text on a canvas – nothing to underline.
    return hostname === 'docs.google.com' && /^\/(document|presentation|spreadsheets)\//.test(location.pathname);
  }

  function computeActive() {
    return !!settings && settings.enabled && !GL.settings.isSiteDisabled(settings, hostname) && !unsupportedPage();
  }

  function editableRoot(target) {
    if (!target || target.nodeType !== 1) return null;
    if (target.tagName === 'TEXTAREA') return target;
    if (target.isContentEditable) {
      let r = target;
      while (r.parentElement && r.parentElement.isContentEditable) r = r.parentElement;
      return r;
    }
    return null;
  }

  const EXCLUDE_SELECTOR =
    '[data-gramm="false"],[data-gramm_editor="false"],[data-enable-grammarly="false"],[data-lt-active="false"],[data-grammarlens="off"],' +
    '.CodeMirror,.cm-editor,.monaco-editor,.ace_editor,.ql-code-block,pre[contenteditable]';

  function excluded(el) {
    if (!el.isConnected) return true;
    if (el.tagName === 'TEXTAREA') {
      if (el.readOnly || el.disabled) return true;
    } else if (!settings.checkContentEditable) return true;
    if (el.closest(EXCLUDE_SELECTOR)) return true;
    const r = el.getBoundingClientRect();
    return r.width < 24 || r.height < 12;
  }

  function isShown(el) {
    if (el.checkVisibility) return el.checkVisibility({ visibilityProperty: true, opacityProperty: false });
    return el.getClientRects().length > 0;
  }

  /* ---------------- one controller per text field ---------------- */

  class Field {
    constructor(el) {
      this.el = el;
      this.isTA = el.tagName === 'TEXTAREA';
      this.text = '';
      this.tm = null;
      this.raw = [];
      this.matches = [];
      this.ignored = new Set();
      this.status = 'idle';
      this.warning = '';
      this.error = '';
      this.language = '';
      this.seq = 0;
      this.timer = 0;
      this.rects = [];
      this.hover = null;
      this.activeMatch = null;
      this.focused = false;
      this.geomKey = '';
      this.layer = UI.createLayer();
      this.layer.badge.addEventListener('mousedown', (e) => e.preventDefault());
      this.layer.badge.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.openPanel();
      });
      this.onInput = () => this.handleChange();
      this.onScroll = () => this.render();
      el.addEventListener('input', this.onInput);
      el.addEventListener('scroll', this.onScroll, { passive: true });
      if (!this.isTA) {
        this.mo = new MutationObserver(() => this.handleChange());
        this.mo.observe(el, { characterData: true, childList: true, subtree: true });
      }
      this.ro = new ResizeObserver(() => this.render());
      this.ro.observe(el);
      this.readText();
    }

    readText() {
      if (this.isTA) {
        this.text = this.el.value;
        this.tm = null;
      } else {
        this.tm = TM.extractCE(this.el);
        this.text = this.tm.text;
      }
    }

    handleChange() {
      if (this.changeQueued || this.destroyed) return;
      this.changeQueued = true;
      requestAnimationFrame(() => {
        this.changeQueued = false;
        this.syncText();
      });
    }

    syncText() {
      if (this.destroyed) return;
      const old = this.text;
      this.readText();
      if (this.text === old) {
        this.render();
        return;
      }
      this.raw = M.adjustForEdit(this.raw, old, this.text);
      if (UI.cardOwner() === this) UI.hideCard();
      if (settings.autoCheck) this.scheduleCheck(900);
      else this.status = 'manual';
      this.refilter();
    }

    scheduleCheck(delay) {
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.check(), delay);
    }

    async check() {
      clearTimeout(this.timer);
      if (this.destroyed || !active) return;
      this.readText();
      const text = this.text;
      const seq = ++this.seq;
      if (text.trim().length < 2) {
        this.raw = [];
        this.status = 'done';
        this.warning = '';
        this.refilter();
        return;
      }
      this.status = 'checking';
      this.renderBadge();
      this.updatePanel();
      const res = await send({ type: 'check', text });
      if (seq !== this.seq || this.destroyed) return;
      if (!res || !res.ok) {
        this.status = 'error';
        this.error = (res && res.error) || 'no response';
        this.renderBadge();
        this.updatePanel();
        return;
      }
      this.readText();
      this.raw = M.adjustForEdit(res.matches || [], text, this.text);
      this.language = (res.language && res.language.name) || '';
      this.warning = res.warning || '';
      this.status = 'done';
      this.refilter();
    }

    refilter() {
      this.matches = M.dedupe(M.filter(this.raw, settings, this.ignored));
      if (this.hover && !this.matches.includes(this.hover)) this.hover = null;
      if (this.activeMatch && !this.matches.includes(this.activeMatch)) this.activeMatch = null;
      this.render();
      this.updatePanel();
      if (this.focused) report(this);
    }

    /* ---------- drawing ---------- */

    render() {
      if (this.destroyed) return;
      if (!this.el.isConnected) {
        this.destroy();
        return;
      }
      const clip = TM.clipRect(this.el, this.isTA);
      const L = this.layer;
      const visible = active && clip.width > 2 && clip.height > 2 && isShown(this.el);
      L.root.style.display = visible ? '' : 'none';
      this.geomKey = this.computeGeomKey();
      if (!visible) {
        this.rects = [];
        this.markRects = [];
        return;
      }
      Object.assign(L.clip.style, { left: clip.left + 'px', top: clip.top + 'px', width: clip.width + 'px', height: clip.height + 'px' });

      // The word whose synonyms are shown (or the text sent to the AI) is highlighted too, but it is not an issue.
      const mk = this.mark && this.text.substr(this.mark.offset, this.mark.length) === this.mark.text ? this.mark : null;
      const all = mk ? this.matches.concat([mk]) : this.matches;
      let lists;
      if (this.isTA) {
        // The mirror cannot nest ranges, so the mark (which may cover several issues) is measured on its own.
        lists = this.matches.length ? TM.measureTextarea(this.el, this.text, this.matches, UI.container()) : [];
        if (mk) lists[all.length - 1] = TM.measureTextarea(this.el, this.text, [mk], UI.container())[0];
      } else {
        if (!this.tm) this.readText();
        lists = all.map((m) => {
          const r = TM.rangeFor(this.tm, m.offset, m.offset + m.length);
          return r ? TM.rectsOfRange(r) : [];
        });
      }
      this.rects = this.matches.map((m, i) => ({ m, rects: lists[i] || [] }));
      this.markRects = mk ? lists[all.length - 1] || [] : [];

      const frag = document.createDocumentFragment();
      for (const r of this.markRects) {
        const hl = document.createElement('div');
        hl.className = 'gl-hl gl-' + mk.kind;
        hl.style.cssText = `left:${r.left - clip.left}px;top:${r.top - clip.top}px;width:${r.width}px;height:${r.height}px`;
        frag.appendChild(hl);
      }
      for (const { m, rects } of this.rects) {
        const hot = m === this.hover || m === this.activeMatch;
        for (const r of rects) {
          if (m === this.activeMatch) {
            const hl = document.createElement('div');
            hl.className = 'gl-hl gl-' + m.kind;
            hl.style.cssText = `left:${r.left - clip.left}px;top:${r.top - clip.top}px;width:${r.width}px;height:${r.height}px`;
            frag.appendChild(hl);
          }
          const u = document.createElement('div');
          u.className = 'gl-u gl-' + m.kind + (hot ? ' gl-hover' : '');
          u.style.cssText = `left:${r.left - clip.left}px;top:${r.bottom - clip.top - 2}px;width:${r.width}px`;
          frag.appendChild(u);
        }
      }
      L.clip.replaceChildren(frag);
      this.renderBadge(clip);
    }

    renderBadge(clip) {
      const b = this.layer.badge;
      const panelOpen = UI.panelOwner() === this;
      const show = active && settings.showBadge && (this.focused || panelOpen || this.matches.length > 0);
      if (!show) {
        b.style.display = 'none';
        return;
      }
      clip = clip || TM.clipRect(this.el, this.isTA);
      const r = this.el.getBoundingClientRect();
      const cs = getComputedStyle(this.el);
      const size = 22;
      const innerLeft = r.left + parseFloat(cs.borderLeftWidth);
      const innerTop = r.top + parseFloat(cs.borderTopWidth);
      const innerRight = innerLeft + (this.el.clientWidth || r.width);
      const innerBottom = innerTop + (this.el.clientHeight || r.height);
      let left = innerRight - size - 6;
      let top = r.height < size + 20 ? r.top + (r.height - size) / 2 : innerBottom - size - 6;
      top = Math.min(top, clip.bottom - size - 4);
      if (clip.height < size + 4 || top < clip.top - 2 || left < clip.left - 2) {
        b.style.display = 'none';
        return;
      }
      b.style.display = '';
      b.style.left = left + 'px';
      b.style.top = top + 'px';

      const n = this.matches.length;
      let state;
      if (this.status === 'checking') state = { kind: 'checking', title: t('badge_checking') };
      else if (this.status === 'error') state = { kind: 'err', title: t('badge_error', this.error) };
      else if (this.status === 'manual' && !n) state = { kind: 'manual', title: t('badge_manual') };
      else if (n) state = { kind: 'issues', count: n, worst: M.worstKind(this.matches), title: t('badge_issues', n) };
      else state = { kind: 'ok', title: t('badge_ok') };
      if (this.warning && state.kind !== 'checking') {
        state.offline = true;
        state.title += '\n' + t('badge_offline', this.warning);
      }
      UI.setBadge(b, state);
    }

    computeGeomKey() {
      const r = this.el.getBoundingClientRect();
      return [r.left, r.top, r.width, r.height, this.el.scrollTop, this.el.scrollLeft, window.innerWidth, window.innerHeight].join(',');
    }

    /* ---------- interaction ---------- */

    hitTest(x, y) {
      for (const { m, rects } of this.rects) {
        for (const r of rects) {
          if (x >= r.left - 1 && x <= r.right + 1 && y >= r.top - 2 && y <= r.bottom + 3) return { m, rect: r };
        }
      }
      return null;
    }

    handlers() {
      const h = {
        onReplace: (m, v) => {
          UI.hideCard();
          this.apply(m, v);
        },
        onIgnore: (m) => {
          UI.hideCard();
          this.ignored.add(M.ignoreKey(m));
          this.refilter();
        },
        onAddWord: (m) => {
          UI.hideCard();
          GL.settings.update((s) => {
            const w = m.text.trim();
            if (w && !s.dictionary.some((d) => d.toLowerCase() === w.toLowerCase())) s.dictionary.push(w);
          });
        },
        onDisableRule: (m) => {
          UI.hideCard();
          GL.settings.update((s) => {
            if (!s.disabledRules.some((r) => r.id === m.ruleId)) {
              s.disabledRules.push({ id: m.ruleId, description: m.ruleDescription || m.shortMessage || m.message.slice(0, 80) });
            }
          });
        },
        onClose: () => UI.hideCard(),
        onFocus: (m) => this.reveal(m),
        onRecheck: () => this.check(),
        onDisableSite: () => {
          UI.hidePanel();
          GL.settings.update((s) => {
            const key = GL.settings.siteKey(hostname);
            if (key && !s.disabledSites.includes(key)) s.disabledSites.push(key);
          });
        },
        onSettings: () => send({ type: 'openOptions' }),
      };
      if (GL.settings.aiReady(settings)) {
        const name = GL.settings.AI_SHORT[settings.ai.provider] || 'AI';
        h.aiName = name;
        h.aiDest = GL.settings.aiDest(settings);
        h.onAISentence = (m) => {
          const anchor = this.rectOf(m) || this.layer.badge.getBoundingClientRect();
          const sen = this.sentenceAround(m.offset, m.offset + m.length);
          if (sen) this.openAI(sen, 'sentence', anchor, 'improve');
        };
        h.onAISynonyms = (res) => this.aiSynonyms(res);
        h.onAIAll = () => {
          this.readText();
          const lead = this.text.length - this.text.trimStart().length;
          const body = this.text.trim();
          if (!body) return;
          const anchor = this.layer.badge.getBoundingClientRect();
          UI.hidePanel();
          this.openAI({ offset: lead, length: body.length, text: body }, 'whole', anchor, 'improve');
        };
      }
      return h;
    }

    openCard(hit) {
      this.activeMatch = hit.m;
      this.render();
      UI.showCard(this, hit.m, hit.rect, this.handlers());
    }

    onCardClosed() {
      this.aiSeq = (this.aiSeq || 0) + 1; // a late AI answer must not reopen anything
      if (this.activeMatch || this.mark) {
        this.activeMatch = null;
        this.mark = null;
        this.render();
      }
    }

    /** Screen rectangle of a match (first line), or null when it is not visible. */
    rectOf(m) {
      const entry = this.rects.find((x) => x.m === m);
      return entry && entry.rects.length ? entry.rects[0] : null;
    }

    /** The sentence (or line) around [start, end) as { offset, length, text }. */
    sentenceAround(start, end) {
      this.readText();
      const text = this.text;
      let a = start;
      while (a > 0 && !/[.!?…\n]/.test(text[a - 1])) a--;
      let b = end;
      while (b < text.length && !/[.!?…\n]/.test(text[b])) b++;
      while (b < text.length && /[.!?…"'”’)\]]/.test(text[b])) b++;
      while (a < b && /\s/.test(text[a])) a++;
      while (b > a && /\s/.test(text[b - 1])) b--;
      if (b - a > 1200) {
        a = Math.max(a, start - 400);
        b = Math.min(b, end + 400);
      }
      return b > a ? { offset: a, length: b - a, text: text.slice(a, b) } : null;
    }

    /* ---------- AI assistant (optional, user's own key) ---------- */

    /** Open the AI card for target = { offset, length, text } of this field. */
    openAI(target, scope, anchor, action) {
      const s = settings.ai || {};
      const st = {
        phase: 'menu',
        scope,
        target,
        provider: s.provider,
        providerName: GL.settings.AI_SHORT[s.provider] || 'AI',
        company: GL.settings.AI_COMPANY[s.provider] || '',
        dest: GL.settings.aiDest(settings),
      };
      UI.hideCard(); // closes any open card first (its close handler clears this.mark)
      UI.hidePanel();
      this.aiState = st;
      this.activeMatch = null;
      this.mark = { offset: target.offset, length: target.length, text: target.text, kind: 'ai', ruleId: 'GL_AI', replacements: [] };
      this.render();
      const box = (this.markRects && this.markRects[0]) || anchor;
      const h = {
        onAction: (a) => this.runAI(st, a),
        onApply: (tg, value) => {
          UI.hideCard();
          this.apply({ offset: tg.offset, length: tg.length, text: tg.text, kind: 'ai', ruleId: 'GL_AI' }, value);
        },
        onBack: () => {
          st.phase = 'menu';
          UI.updateAI(this, st);
        },
        onClose: () => UI.hideCard(),
        onSettings: () => {
          UI.hideCard();
          send({ type: 'openOptions', hash: 'ai' });
        },
      };
      UI.showAI(this, st, box, h);
      if (action) this.runAI(st, action);
    }

    async runAI(st, action) {
      const seq = (this.aiSeq = (this.aiSeq || 0) + 1);
      st.phase = 'loading';
      st.action = action;
      UI.updateAI(this, st);
      const res = await send({ type: 'ai', action, text: st.target.text });
      if (this.destroyed || seq !== this.aiSeq || this.aiState !== st) return;
      if (res && res.ok) {
        st.phase = 'result';
        st.result = res.result;
      } else {
        st.phase = 'error';
        st.code = res ? res.code : 'network';
        st.error = res ? res.error : t('ai_error');
        st.fallback = (res && res.fallback) || null; // offline engine's fixes for the same text
      }
      UI.updateAI(this, st);
    }

    /** Synonym card → "more from AI": words that fit this sentence, shaped like the original. */
    async aiSynonyms(res) {
      this.readText();
      const word = this.text.substr(res.offset, res.length);
      const sen = this.sentenceAround(res.offset, res.offset + res.length);
      const r = await send({ type: 'ai', action: 'synonyms', text: word, word, sentence: sen ? sen.text : word });
      if (!r || !r.ok) return { error: r ? r.error : t('ai_error') };
      const cap = /^\p{Lu}/u.test(word);
      const upper = word.length > 1 && word === word.toUpperCase();
      const variants = r.result.variants
        .map((v) => (upper ? v.toUpperCase() : cap ? v.charAt(0).toUpperCase() + v.slice(1) : v))
        .filter((v) => v.toLowerCase() !== word.toLowerCase());
      return { variants, target: { offset: res.offset, length: res.length, text: word } };
    }

    /** Text selected in this field → small "✨ AI" chip next to it. */
    maybeShowChip() {
      if (!GL.settings.aiReady(settings) || UI.cardOwner() === this) return;
      this.readText();
      const sel = this.selectionOffsets();
      if (!sel || sel.end - sel.start < 2) {
        if (UI.chipOwner() === this) UI.hideChip();
        return;
      }
      let { start, end } = sel;
      while (end > start && /\s/.test(this.text[end - 1])) end--;
      while (start < end && /\s/.test(this.text[start])) start++;
      const words = (this.text.slice(start, end).match(/[\p{L}\p{N}]+/gu) || []).length;
      if (words < 2 || end - start > GLAI_MAX) {
        if (UI.chipOwner() === this) UI.hideChip();
        return;
      }
      const target = { offset: start, length: end - start, text: this.text.slice(start, end) };
      let rect = null;
      if (this.isTA) {
        const lists = TM.measureTextarea(this.el, this.text, [{ offset: end - 1, length: 1 }], UI.container());
        rect = lists[0] && lists[0][lists[0].length - 1];
      } else {
        const r = TM.rangeFor(this.tm, start, end);
        const rs = r ? TM.rectsOfRange(r) : [];
        rect = rs[rs.length - 1];
      }
      if (!rect) return;
      const name = GL.settings.AI_SHORT[settings.ai.provider] || 'AI';
      UI.showChip(this, rect, t('ai_chip', name), t('ai_chipTitle2', GL.settings.aiDest(settings)), (rc) => {
        this.readText();
        if (this.text.substr(target.offset, target.length) !== target.text) return;
        this.openAI(target, 'selection', rc);
      });
    }

    /** Offsets of the current selection inside the field, or null. */
    selectionOffsets() {
      if (this.isTA) return { start: this.el.selectionStart, end: this.el.selectionEnd };
      const sel = window.getSelection();
      if (!sel || !sel.rangeCount) return null;
      const r = sel.getRangeAt(0);
      if (!this.el.contains(r.startContainer) || !this.el.contains(r.endContainer)) return null;
      const start = TM.offsetOfPoint(this.tm, r.startContainer, r.startOffset);
      const end = TM.offsetOfPoint(this.tm, r.endContainer, r.endOffset);
      return start < 0 || end < 0 ? null : { start, end };
    }

    /** Double-click on a word: show synonyms that fit this sentence (built-in thesaurus). */
    async openSynonyms() {
      this.readText();
      const sel = this.selectionOffsets();
      if (!sel) return;
      const text = this.text;
      let { start, end } = sel;
      // Double-click on Windows also selects the space after the word.
      while (end > start && /\s/.test(text[end - 1])) end--;
      while (start < end && /\s/.test(text[start])) start++;
      if (end <= start || end - start > 60) return;
      const word = text.slice(start, end);
      if (/\s/.test(word) || !/\p{L}/u.test(word)) return;
      // Send only the line around the word: the engine needs the sentence, not the whole page.
      const from = Math.max(text.lastIndexOf('\n', start - 1) + 1, start - 600);
      let to = text.indexOf('\n', end);
      if (to < 0) to = text.length;
      to = Math.min(to, end + 600);
      const res = await send({ type: 'synonyms', text: text.slice(from, to), start: start - from, end: end - from, language: settings.language });
      if (this.destroyed || !res || !res.ok) return;
      this.readText();
      if (this.text !== text) return;
      const shiftEd = (ed) => Object.assign({}, ed, { offset: ed.offset + from });
      const r = res.result
        ? Object.assign({}, res.result, {
            offset: res.result.offset + from,
            groups: res.result.groups.map((g) => Object.assign({}, g, { edits: g.edits.map(shiftEd) })),
          })
        : { offset: start, length: end - start, word, groups: [] };
      this.mark = { offset: r.offset, length: r.length, text: text.substr(r.offset, r.length), kind: 'synonym', ruleId: 'GL_SYNONYM', replacements: [] };
      this.activeMatch = null;
      this.render();
      const rect = this.markRects[0];
      if (!rect) {
        this.mark = null;
        return;
      }
      UI.showSynonyms(this, r, rect, this.handlers());
    }

    panelData() {
      return { matches: this.matches, text: this.text, status: this.status, language: this.language, warning: this.warning };
    }

    openPanel() {
      UI.hideCard();
      if (UI.panelOwner() === this) {
        UI.hidePanel();
        return;
      }
      if (this.status === 'manual' || this.status === 'idle' || this.status === 'error') this.check();
      UI.showPanel(this, this.layer.badge.getBoundingClientRect(), this.panelData(), this.handlers());
    }

    updatePanel() {
      if (UI.panelOwner() === this) UI.refreshPanel(this, this.panelData(), this.layer.badge.getBoundingClientRect());
    }

    /** Select the match inside the field so the user sees where it is. */
    reveal(m) {
      this.readText();
      if (this.text.substr(m.offset, m.length) !== m.text) return;
      this.el.focus({ preventScroll: true });
      if (this.isTA) {
        this.el.setSelectionRange(m.offset, m.offset + m.length);
        // Force the textarea to scroll to the selection.
        this.el.blur();
        this.el.focus();
      } else {
        const range = TM.rangeFor(this.tm, m.offset, m.offset + m.length);
        if (!range) return;
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        const node = range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement;
        if (node && node.scrollIntoView) node.scrollIntoView({ block: 'nearest' });
      }
      this.activeMatch = m;
      this.render();
    }

    /** Replace the text of a match, keeping the browser's undo history when possible. */
    apply(m, value) {
      this.readText();
      if (this.text.substr(m.offset, m.length) !== m.text) {
        this.scheduleCheck(0);
        return;
      }
      const start = m.offset;
      const end = m.offset + m.length;
      const el = this.el;
      const exec = () => {
        try {
          return value === '' ? document.execCommand('delete', false) : document.execCommand('insertText', false, value);
        } catch (e) {
          return false;
        }
      };
      if (this.isTA) {
        el.focus({ preventScroll: true });
        el.setSelectionRange(start, end);
        const expected = this.text.slice(0, start) + value + this.text.slice(end);
        if (!exec() || el.value !== expected) {
          if (el.value !== expected) {
            el.setRangeText(value, start, end, 'end');
            el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertReplacementText', data: value }));
          }
        }
      } else {
        const range = TM.rangeFor(this.tm, start, end);
        if (!range) return;
        el.focus({ preventScroll: true });
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        if (!exec()) {
          range.deleteContents();
          if (value) range.insertNode(document.createTextNode(value));
          el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertReplacementText', data: value }));
        }
      }
      this.syncText();
    }

    destroy() {
      if (this.destroyed) return;
      this.destroyed = true;
      clearTimeout(this.timer);
      this.el.removeEventListener('input', this.onInput);
      this.el.removeEventListener('scroll', this.onScroll);
      if (this.mo) this.mo.disconnect();
      this.ro.disconnect();
      if (UI.cardOwner() === this) UI.hideCard();
      if (UI.panelOwner() === this) UI.hidePanel();
      if (UI.chipOwner() === this) UI.hideChip();
      this.layer.root.remove();
      fields.delete(this.el);
    }
  }

  /* ---------------- toolbar badge reporting ---------------- */

  let reportTimer = 0;
  function report(field) {
    clearTimeout(reportTimer);
    reportTimer = setTimeout(() => {
      if (!active) {
        if (isTop) send({ type: 'report', disabled: true });
        return;
      }
      const n = field ? field.matches.length : 0;
      const colors = { spelling: '#e5484d', grammar: '#f59e0b', style: '#3b82f6' };
      send({ type: 'report', count: n, color: colors[M.worstKind(field ? field.matches : [])] || '#e5484d' });
    }, 150);
  }

  /* ---------------- attaching to fields ---------------- */

  function attach(el, focused) {
    if (!active || !el || excluded(el)) return null;
    let f = fields.get(el);
    if (!f) {
      f = new Field(el);
      fields.set(el, f);
    }
    if (focused) {
      for (const other of fields.values()) if (other !== f && other.focused) {
        other.focused = false;
        other.renderBadge();
      }
      f.focused = true;
    }
    if (f.status === 'idle') {
      if (settings.autoCheck) f.scheduleCheck(150);
      else f.status = 'manual';
    }
    f.render();
    report(f);
    return f;
  }

  function targetOf(e) {
    const path = e.composedPath ? e.composedPath() : [];
    return path[0] && path[0].nodeType === 1 ? path[0] : e.target;
  }

  function onFocusIn(e) {
    if (!active) return;
    const el = editableRoot(targetOf(e));
    if (el) attach(el, true);
  }

  function onFocusOut(e) {
    const el = editableRoot(targetOf(e));
    const f = el && fields.get(el);
    if (!f) return;
    // Clicking our own UI moves focus nowhere (mousedown is prevented), so this is a real blur.
    setTimeout(() => {
      if (f.destroyed) return;
      const now = document.activeElement;
      if (now === f.el || (now && f.el.contains(now))) return;
      f.focused = false;
      f.renderBadge();
    }, 0);
  }

  let hoverQueued = false;
  let lastMouse = null;
  function onMouseMove(e) {
    lastMouse = e;
    if (hoverQueued) return;
    hoverQueued = true;
    requestAnimationFrame(() => {
      hoverQueued = false;
      const ev = lastMouse;
      for (const f of fields.values()) {
        if (!f.rects.length && !f.hover) continue;
        const hit = f.hitTest(ev.clientX, ev.clientY);
        const m = hit ? hit.m : null;
        if (m !== f.hover) {
          f.hover = m;
          f.render();
        }
      }
    });
  }

  function onClick(e) {
    if (!active || UI.isOurs(e) || e.button !== 0) return;
    const el = editableRoot(targetOf(e));
    const f = el && fields.get(el);
    if (!f) return;
    const hit = f.hitTest(e.clientX, e.clientY);
    if (!hit) return;
    // Do not open the card when the user is selecting text.
    const sel = f.isTA ? f.el.selectionEnd - f.el.selectionStart : String(window.getSelection() || '').length;
    if (sel > 0) return;
    setTimeout(() => f.openCard(hit), 0);
  }

  function onDblClick(e) {
    if (!active || !settings || settings.synonyms === false || UI.isOurs(e) || e.button !== 0) return;
    const el = editableRoot(targetOf(e));
    const f = el && fields.get(el);
    if (!f) return;
    // A double-click on an underlined issue keeps the issue card (opened by the click).
    if (f.hitTest(e.clientX, e.clientY)) return;
    setTimeout(() => f.openSynonyms().catch(() => {}), 0);
  }

  function onPointerDown(e) {
    if (UI.isOurs(e)) return;
    UI.hideCard();
    UI.hidePanel();
    UI.hideChip();
  }

  function onKeyDown(e) {
    if (e.key === 'Escape') {
      UI.hideCard();
      UI.hidePanel();
      UI.hideChip();
    }
  }

  // A selection made with the mouse or keyboard (Shift+arrows, Ctrl+A) → "✨ AI" chip.
  let chipTimer = 0;
  function onSelectEnd(e) {
    if (!active || !settings || UI.isOurs(e)) return;
    if (e.type === 'keyup' && !(e.shiftKey || e.key === 'Shift' || ((e.ctrlKey || e.metaKey) && /^a$/i.test(e.key)))) {
      if (e.key !== 'Shift' && !/^(Control|Meta|Alt)$/.test(e.key)) UI.hideChip();
      return;
    }
    const el = editableRoot(targetOf(e));
    const f = el && fields.get(el);
    if (!f) return;
    clearTimeout(chipTimer);
    chipTimer = setTimeout(() => {
      if (!f.destroyed) f.maybeShowChip();
    }, 220);
  }

  let renderQueued = false;
  function renderAll() {
    if (renderQueued) return;
    renderQueued = true;
    requestAnimationFrame(() => {
      renderQueued = false;
      for (const f of [...fields.values()]) f.render();
      if (UI.cardOwner()) {
        const owner = UI.cardOwner();
        if (owner.activeMatch) {
          const entry = owner.rects.find((x) => x.m === owner.activeMatch);
          if (!entry || !entry.rects.length) UI.hideCard();
        }
      }
    });
  }

  function onScroll() {
    // The AI card stays open while its answer loads; a scroll only moves underlines.
    const owner = UI.cardOwner();
    if (!owner || !owner.aiState || !owner.mark || owner.mark.kind !== 'ai') UI.hideCard();
    UI.hideChip();
    renderAll();
  }

  // Catch layout changes and programmatic value changes that fire no events.
  let pollTimer = 0;
  function poll() {
    for (const f of [...fields.values()]) {
      if (!f.el.isConnected) {
        f.destroy();
        continue;
      }
      if (f.isTA && f.el.value !== f.text) {
        f.syncText();
        continue;
      }
      if (f.computeGeomKey() !== f.geomKey) f.render();
    }
  }

  /* ---------------- lifecycle ---------------- */

  function start() {
    document.addEventListener('focusin', onFocusIn, true);
    document.addEventListener('focusout', onFocusOut, true);
    document.addEventListener('mousemove', onMouseMove, { capture: true, passive: true });
    document.addEventListener('click', onClick, true);
    document.addEventListener('dblclick', onDblClick, true);
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('mouseup', onSelectEnd, true);
    document.addEventListener('keyup', onSelectEnd, true);
    window.addEventListener('scroll', onScroll, { capture: true, passive: true });
    window.addEventListener('resize', renderAll, { passive: true });
    pollTimer = setInterval(poll, 400);
  }

  function stopAll() {
    for (const f of [...fields.values()]) f.destroy();
    UI.hideCard();
    UI.hidePanel();
  }

  function shutdown() {
    if (dead) return;
    dead = true;
    active = false;
    clearInterval(pollTimer);
    document.removeEventListener('focusin', onFocusIn, true);
    document.removeEventListener('focusout', onFocusOut, true);
    document.removeEventListener('mousemove', onMouseMove, true);
    document.removeEventListener('click', onClick, true);
    document.removeEventListener('dblclick', onDblClick, true);
    document.removeEventListener('pointerdown', onPointerDown, true);
    document.removeEventListener('keydown', onKeyDown, true);
    document.removeEventListener('mouseup', onSelectEnd, true);
    document.removeEventListener('keyup', onSelectEnd, true);
    window.removeEventListener('scroll', onScroll, true);
    clearTimeout(chipTimer);
    if (stopSettings) stopSettings();
    window.removeEventListener('resize', renderAll);
    try {
      stopAll();
      UI.destroy();
    } catch (e) {
      /* page may be unloading */
    }
  }

  function attachInitial() {
    const ae = document.activeElement;
    const el = editableRoot(ae);
    if (el) attach(el, true);
    document.querySelectorAll('[data-gl-autocheck]').forEach((n) => attach(n, false));
  }

  const RECHECK_KEYS = ['language', 'motherTongue', 'picky', 'tone', 'uiLanguage', 'server', 'customServerUrl', 'premiumUsername', 'premiumApiKey', 'variants'];
  const GLAI_MAX = 2000; // the most text sent to the AI at once (also enforced by GLAI)
  let stopSettings = null;

  async function init() {
    settings = await GL.settings.get();
    GL.i18n.setLang(settings.uiLanguage);
    active = computeActive();
    start();
    if (active) attachInitial();
    else if (isTop) report(null);

    stopSettings = GL.settings.onChange((next, prev) => {
      if (dead) return;
      settings = next;
      GL.i18n.setLang(next.uiLanguage);
      const was = active;
      active = computeActive();
      if (!active) {
        stopAll();
        if (isTop || was) report(null);
        return;
      }
      if (!was) {
        attachInitial();
        return;
      }
      const recheck = RECHECK_KEYS.some((k) => JSON.stringify(next[k]) !== JSON.stringify(prev[k]));
      for (const f of [...fields.values()]) {
        if (recheck) f.scheduleCheck(50);
        f.refilter();
        f.layer.badge._glKey = '';
        f.renderBadge();
      }
    });
  }

  init();
})();

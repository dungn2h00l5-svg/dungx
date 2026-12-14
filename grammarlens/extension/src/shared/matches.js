/*
 * GrammarLens – helpers for "matches" (= detected issues).
 * A match is a plain object:
 *   { offset, length, text, message, shortMessage, replacements[], ruleId,
 *     ruleDescription, issueType, categoryName, kind, url, source }
 * kind is one of 'spelling' | 'grammar' | 'style' and decides the underline color.
 */
(function (root) {
  'use strict';
  const GL = (root.GL = root.GL || {});
  if (GL.matches) return;

  const STYLE_TYPES = new Set([
    'style',
    'locale-violation',
    'register',
    'inconsistency',
    'whitespace',
    'formatting',
    'characters',
    'terminology',
  ]);

  const KIND_ORDER = { spelling: 0, grammar: 1, style: 2, synonym: 3, ai: 4 };

  function kindOf(issueType) {
    if (issueType === 'misspelling') return 'spelling';
    if (STYLE_TYPES.has(issueType)) return 'style';
    return 'grammar';
  }

  /** Convert a LanguageTool API match into our compact format. */
  function normalize(raw, fullText, shift, source) {
    const offset = raw.offset + (shift || 0);
    const rule = raw.rule || {};
    const issueType = rule.issueType || 'uncategorized';
    // Built-in engine only: the whole sentence rewritten with all its fixes.
    let rewrite = null;
    if (raw.rewrite && typeof raw.rewrite.value === 'string') {
      const ro = raw.rewrite.offset + (shift || 0);
      rewrite = { offset: ro, length: raw.rewrite.length, value: raw.rewrite.value, original: fullText.substr(ro, raw.rewrite.length) };
    }
    return {
      rewrite,
      offset,
      length: raw.length,
      text: fullText.substr(offset, raw.length),
      message: raw.message || '',
      shortMessage: raw.shortMessage || '',
      replacements: (raw.replacements || [])
        .slice(0, 7)
        .map((r) => (typeof r === 'string' ? r : r.value))
        .filter((v) => typeof v === 'string'),
      ruleId: rule.id || 'UNKNOWN',
      ruleDescription: rule.description || '',
      issueType,
      categoryName: (rule.category && rule.category.name) || '',
      kind: kindOf(issueType),
      url: (rule.urls && rule.urls[0] && rule.urls[0].value) || '',
      source: source || 'remote',
    };
  }

  function ignoreKey(m) {
    return m.ruleId + '\u0000' + m.text;
  }

  /** Remove matches the user does not want to see. */
  function filter(matches, settings, ignored) {
    const dict = new Set((settings.dictionary || []).map((w) => String(w).toLowerCase()));
    const rules = new Set((settings.disabledRules || []).map((r) => r.id));
    return matches.filter((m) => {
      if (rules.has(m.ruleId)) return false;
      if (m.kind === 'spelling' && dict.has(m.text.toLowerCase())) return false;
      if (ignored && ignored.has(ignoreKey(m))) return false;
      return true;
    });
  }

  function sort(matches) {
    return matches.slice().sort((a, b) => a.offset - b.offset || KIND_ORDER[a.kind] - KIND_ORDER[b.kind]);
  }

  /** Drop overlapping matches (keep the first / most important one) so underlines stay readable. */
  function dedupe(matches) {
    const out = [];
    let lastEnd = -1;
    for (const m of sort(matches)) {
      if (m.length <= 0) continue;
      if (m.offset < lastEnd) continue;
      out.push(m);
      lastEnd = m.offset + m.length;
    }
    return out;
  }

  /**
   * After the user edits the text, keep the matches that are outside the edited
   * region (shifting those after it) so underlines do not "jump" while typing.
   */
  function adjustForEdit(matches, oldText, newText) {
    if (oldText === newText) return matches;
    const min = Math.min(oldText.length, newText.length);
    let p = 0;
    while (p < min && oldText.charCodeAt(p) === newText.charCodeAt(p)) p++;
    let s = 0;
    while (s < min - p && oldText.charCodeAt(oldText.length - 1 - s) === newText.charCodeAt(newText.length - 1 - s)) s++;
    const oldEnd = oldText.length - s;
    const delta = newText.length - oldText.length;
    const out = [];
    for (const m of matches) {
      const end = m.offset + m.length;
      let next = null;
      if (end < p) next = m;
      else if (m.offset > oldEnd) next = Object.assign({}, m, { offset: m.offset + delta });
      if (!next) continue;
      const rw = next.rewrite;
      if (rw) {
        // The sentence rewrite is only valid while its sentence is untouched.
        if (rw.offset + rw.length < p) {
          /* before the edit: unchanged */
        } else if (rw.offset > oldEnd) next = Object.assign({}, next, { rewrite: Object.assign({}, rw, { offset: rw.offset + delta }) });
        else next = Object.assign({}, next, { rewrite: null });
      }
      out.push(next);
    }
    return out;
  }

  function worstKind(matches) {
    let best = null;
    for (const m of matches) if (best === null || KIND_ORDER[m.kind] < KIND_ORDER[best]) best = m.kind;
    return best;
  }

  GL.matches = { kindOf, normalize, ignoreKey, filter, sort, dedupe, adjustForEdit, worstKind, KIND_ORDER };
})(globalThis);

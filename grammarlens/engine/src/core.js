/*
 * GrammarLens engine – core helpers (tokenizer, sentences, match objects).
 * Pure JavaScript, no network: works in a browser page, a web worker,
 * a browser-extension service worker and Node.js.
 *
 * Load order: data/en.js, data/vi.js, data/thes-core.js, data/thes-en.js, src/core.js,
 * src/en-spell.js, src/en-grammar.js, src/en-learner.js, src/en-style.js, src/vi.js, src/vi-style.js,
 * src/common.js, src/synonyms.js, src/engine.js
 */
(function (root) {
  'use strict';
  const E = (root.GLEngine = root.GLEngine || {});
  E.version = '2.3.0';

  /* ---------------- UI language for messages ---------------- */
  E.ui = 'vi';
  /** Pick the message in the current UI language. */
  E.t = function (vi, en) {
    return E.ui === 'en' ? en : vi;
  };

  /* ---------------- tokenizer ---------------- */
  // Groups: 1 url, 2 email, 3 domain / file name, 4 dotted abbreviation (e.g. U.S.),
  // 5 #tag / @mention, 6 word, 7 number, 8 whitespace, 9 any other character.
  const TOKEN_RE = new RegExp(
    [
      '(https?:\\/\\/[^\\s<>"\'()]+|www\\.[^\\s<>"\'()]+)',
      '([\\w.+-]+@[\\w-]+(?:\\.[\\w-]+)+)',
      '((?:[\\p{L}\\p{N}_-]+\\.)+(?:com|net|org|edu|gov|vn|io|ai|co|uk|us|info|biz|me|app|dev|html?|php|pdf|docx?|xlsx?|pptx?|txt|csv|jpe?g|png|gif|svg|mp[34]|js|css|py|zip|json)\\b(?:\\/[^\\s<>"\']*)?)',
      '((?:\\p{L}\\.){2,})',
      '([#@][\\p{L}\\p{N}_]+)',
      "([\\p{L}\\p{M}](?:[\\p{L}\\p{M}\\p{N}_]|['’](?=\\p{L}))*)",
      '(\\p{N}+(?:[.,:/]\\p{N}+)*)',
      '(\\s+)',
      '([^])',
    ].join('|'),
    'gu'
  );
  const TYPES = [null, 'url', 'email', 'domain', 'abbr', 'tag', 'word', 'num', 'space', 'punct'];

  /**
   * Split text into tokens: { text, lower, type, start, end }.
   * lower is lower-cased with typographic apostrophes replaced by '.
   */
  E.tokenize = function (text, base) {
    base = base || 0;
    const out = [];
    TOKEN_RE.lastIndex = 0;
    let m;
    while ((m = TOKEN_RE.exec(text))) {
      let g = 1;
      while (m[g] === undefined) g++;
      const t = m[0];
      out.push({
        text: t,
        lower: t.toLowerCase().replace(/’/g, "'"),
        type: TYPES[g],
        start: base + m.index,
        end: base + m.index + t.length,
      });
    }
    return out;
  };

  const ABBREV = new Set(
    ('mr mrs ms dr prof sr jr st vs etc inc ltd co corp dept est fig no vol approx jan feb mar apr jun jul aug sep sept oct nov dec ' +
      'mon tue wed thu fri sat sun tp q p ths ts pgs gs ks bs ng th tr ct cty tt hn hcm').split(' ')
  );
  const END_PUNCT = new Set(['.', '!', '?', '…']);
  const CLOSERS = new Set([')', ']', '"', "'", '”', '’', '»']);

  /**
   * Group tokens into sentences. Each sentence is { tokens: [...non-space tokens], start, end }.
   * Every non-space token also gets: spaceBefore (bool), sentenceStart (bool), idx.
   */
  E.sentences = function (tokens) {
    const sents = [];
    let cur = [];
    let space = false;
    let pendingNewline = false;
    const flush = () => {
      if (cur.length) {
        cur.forEach((t, i) => (t.idx = i));
        const prev = sents[sents.length - 1];
        const prevLast = prev ? prev.tokens[prev.tokens.length - 1].text : '';
        sents.push({
          tokens: cur,
          start: cur[0].start,
          end: cur[cur.length - 1].end,
          // started on a new line after a line without final punctuation (heading, list item…)
          looseStart: !!cur[0].afterNewline && !!prev && !END_PUNCT.has(prevLast) && !CLOSERS.has(prevLast),
        });
      }
      cur = [];
    };
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i];
      if (t.type === 'space') {
        space = true;
        if (/\n/.test(t.text)) {
          // a hard-wrapped line that goes on in lower case continues the sentence
          const nx = tokens[i + 1];
          const last = cur[cur.length - 1];
          const cont = nx && nx.type === 'word' && /^\p{Ll}/u.test(nx.text) && last && !END_PUNCT.has(last.text) && !/\n.*\n/.test(t.text);
          if (!cont) {
            flush();
            pendingNewline = true;
          }
        }
        continue;
      }
      if (pendingNewline && !cur.length) t.afterNewline = true;
      pendingNewline = false;
      t.spaceBefore = space;
      space = false;
      cur.push(t);
      if (t.type === 'punct' && END_PUNCT.has(t.text)) {
        // keep runs like "?!" or "..." and closing quotes/brackets in this sentence
        while (i + 1 < tokens.length && tokens[i + 1].type === 'punct' && (END_PUNCT.has(tokens[i + 1].text) || CLOSERS.has(tokens[i + 1].text))) {
          i++;
          tokens[i].spaceBefore = false;
          cur.push(tokens[i]);
        }
        const next = tokens[i + 1];
        if (next && next.type !== 'space') continue; // "3.5", "end.Start" – not a boundary
        // “…wait!” she said / (NEU, FDI…) không – a lower-case word after a quote or an ellipsis continues the sentence
        const last = cur[cur.length - 1].text;
        if ((CLOSERS.has(last) || last === '\u2026' || (last === '.' && cur.length > 2 && cur[cur.length - 2].text === '.')) && next && !/\n/.test(next.text)) {
          const after = tokens[i + 2];
          if (after && after.type === 'word' && /^\p{Ll}/u.test(after.text)) continue;
        }
        if (t.text === '.') {
          const prev = cur[cur.length - 2];
          if (prev && prev.type === 'word' && (ABBREV.has(prev.lower) || (prev.text.length === 1 && /\p{Lu}/u.test(prev.text)))) continue;
        }
        flush();
      }
    }
    flush();
    for (const s of sents) {
      let first = true;
      for (const t of s.tokens) {
        t.sentenceStart = first && (t.type === 'word' || t.type === 'abbr');
        if (t.type === 'word' || t.type === 'num' || t.type === 'abbr') first = false;
      }
    }
    return sents;
  };

  /* ---------------- case helpers ---------------- */
  E.isUpper = (s) => s === s.toUpperCase() && s !== s.toLowerCase();
  E.isCapitalized = (s) => s.length > 0 && s[0] !== s[0].toLowerCase() && s.slice(1) === s.slice(1).toLowerCase();
  E.capitalize = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
  /** Give `suggestion` the same capitalisation pattern as `original`. */
  E.matchCase = function (original, suggestion) {
    if (!original || !suggestion) return suggestion;
    if (original.length > 1 && E.isUpper(original)) return suggestion.toUpperCase();
    if (original[0] !== original[0].toLowerCase()) return E.capitalize(suggestion);
    return suggestion;
  };

  /* ---------------- match objects (LanguageTool-compatible JSON) ---------------- */
  const CATEGORY = {
    misspelling: ['TYPOS', () => E.t('Chính tả', 'Spelling')],
    grammar: ['GRAMMAR', () => E.t('Ngữ pháp', 'Grammar')],
    typographical: ['TYPOGRAPHY', () => E.t('Dấu câu & viết hoa', 'Punctuation & capitals')],
    whitespace: ['TYPOGRAPHY', () => E.t('Khoảng trắng', 'Spacing')],
    style: ['STYLE', () => E.t('Văn phong', 'Style')],
  };

  /**
   * Build a match.
   * o = { start, end, message, short, replacements: [string], id, description, type }
   * type: misspelling | grammar | typographical | whitespace | style
   */
  E.match = function (o) {
    const type = o.type || 'grammar';
    const cat = CATEGORY[type] || CATEGORY.grammar;
    const seen = new Set();
    const reps = [];
    for (const r of o.replacements || []) {
      if (typeof r !== 'string' || seen.has(r)) continue;
      seen.add(r);
      reps.push({ value: r });
    }
    return {
      message: o.message,
      shortMessage: o.short || '',
      offset: o.start,
      length: o.end - o.start,
      replacements: reps.slice(0, 6),
      rule: {
        id: o.id,
        description: o.description || o.short || '',
        issueType: type,
        category: { id: cat[0], name: cat[1]() },
      },
    };
  };

  /** Remove overlapping matches; earlier match wins, at equal start the higher priority wins. */
  E.resolve = function (matches) {
    const pri = { grammar: 0, misspelling: 1, typographical: 2, style: 3, whitespace: 4 };
    matches.sort((a, b) => a.offset - b.offset || pri[a.rule.issueType] - pri[b.rule.issueType] || b.length - a.length);
    const out = [];
    let end = -1;
    for (const m of matches) {
      if (m.length <= 0 && m.rule.issueType !== 'whitespace') continue;
      if (m.offset < end) continue;
      out.push(m);
      end = m.offset + Math.max(m.length, 1);
    }
    return out;
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);

/*
 * GrammarLens engine – entry point.
 *
 *   GLEngine.check(text, { language: 'auto' | 'en' | 'vi', uiLang: 'vi' | 'en',
 *                          dictionary: ['word', …], picky: false })
 *   -> { language: { code, name }, matches: [ LanguageTool-style match ] }
 *
 * Each paragraph (and long sentence) gets its own language, so mixed
 * Vietnamese / English documents work.
 */
(function (root) {
  'use strict';
  const E = (root.GLEngine = root.GLEngine || {});
  const t = (vi, en) => E.t(vi, en);

  function langName(code) {
    if (code === 'vi') return t('Tiếng Việt', 'Vietnamese');
    if (code === 'en') return t('Tiếng Anh', 'English');
    return '';
  }
  E.languages = () => [
    { code: 'en', longCode: 'en-US', name: langName('en') },
    { code: 'vi', longCode: 'vi', name: langName('vi') },
  ];

  /** Guess the language of a list of word tokens: 'en' | 'vi' | 'vi-plain' | 'und'. */
  function detect(words) {
    let total = 0;
    let marked = 0;
    let en = 0;
    let plain = 0;
    let telex = 0;
    const count = (list, skipCaps) => {
      for (const w of list) {
        const raw = w.text;
        if (/\d/.test(raw)) continue;
        if (skipCaps && /^\p{Lu}/u.test(raw)) continue;
        total++;
        if (E.vi.hasMark(raw)) {
          marked++;
          continue;
        }
        const isEn = E.enSpell.check(raw) === true;
        if (isEn) en++;
        if (isEn && E.enSpell.zipf(w.lower) >= 3) continue;
        if (E.vi.isPlainCommon(w.lower) || E.vi.accentVariants(w.lower).length) plain++;
        else if (!isEn && E.vi.decodeTyping(w.lower).length) telex++;
      }
    };
    count(words, true);
    if (total < 2) {
      total = marked = en = plain = telex = 0;
      count(words, false);
    }
    const r = { lang: 'und', accented: total ? (marked + telex) / total : 0, total };
    if (!total) return r;
    if ((marked + telex) / total >= 0.25) r.lang = 'vi';
    else if (en / total >= 0.6 && plain / total < 0.4) r.lang = 'en';
    else if (plain / total >= 0.5) r.lang = 'vi-plain';
    else if (marked === 0) r.lang = 'en';
    return r;
  }
  E.detect = (text) => detect(E.tokenize(text).filter((x) => x.type === 'word')).lang;

  /**
   * Split text into paragraphs: [start, end] pairs. A line joins the previous one
   * when that line has no final punctuation and this one starts in lower case
   * (hard-wrapped text such as e-mails or licences).
   */
  function blocks(text) {
    const lines = [];
    let s = 0;
    for (let i = 0; i <= text.length; i++) {
      if (i < text.length && text[i] !== '\n') continue;
      lines.push([s, i]);
      s = i + 1;
    }
    const out = [];
    for (const ln of lines) {
      const str = text.slice(ln[0], ln[1]);
      const prev = out[out.length - 1];
      if (prev && str.trim() && /^\s*["'\u201c\u2018(\[]*\p{Ll}/u.test(str)) {
        const pstr = text.slice(prev[0], prev[1]).trimEnd();
        if (pstr && !/[.!?\u2026]["'\u201d\u2019)\]]*$/.test(pstr) && !/^\s*(```|~~~)/.test(pstr)) {
          prev[1] = ln[1];
          continue;
        }
      }
      out.push([ln[0], ln[1]]);
    }
    return out;
  }

  /** Is position p (inside one paragraph) within `inline code`? */
  function inCode(para, p) {
    if (para.indexOf('`') < 0) return false;
    let open = -1;
    for (let k = 0; k < para.length; k++) {
      if (para[k] !== '`') continue;
      if (open < 0) open = k;
      else {
        if (p >= open && p <= k) return true;
        open = -1;
      }
    }
    return false;
  }

  function normLang(l) {
    if (!l || l === 'auto') return null;
    l = String(l).toLowerCase();
    if (l.startsWith('vi')) return 'vi';
    if (l.startsWith('en')) return 'en';
    return null;
  }

  /* ---------------- English spelling over one sentence ---------------- */
  function englishSpelling(sent, dict, out) {
    const S = E.enSpell;
    for (const tk of sent.tokens) {
      if (tk.type !== 'word' || tk.skipSpell) continue;
      const raw = tk.text;
      const lw = tk.lower;
      if (raw.length < 2 || /\d|_/.test(raw) || dict.has(lw) || E.vi.hasMark(raw)) continue;
      const upper = E.isUpper(raw);
      if (upper && raw.length <= 6) continue; // acronyms
      if (!upper && /\p{Lu}/u.test(raw.slice(1))) continue; // iPhone, McDonald
      const res = S.check(raw);
      if (res === true) continue;
      if (res && res.caseOnly) {
        out.push(
          E.match({
            start: tk.start,
            end: tk.end,
            id: 'EN_PROPER_NOUN_CASE',
            type: 'typographical',
            short: t('Viết hoa danh từ riêng', 'Capitalise proper noun'),
            message: t(`“${res.caseOnly}” là danh từ riêng, cần viết hoa.`, `“${res.caseOnly}” is a proper noun and is capitalised.`),
            replacements: [res.caseOnly],
          })
        );
        continue;
      }
      const cap = /^\p{Lu}/u.test(raw);
      const viName = E.vi.analyze(lw).ok || E.vi.accentVariants(lw).length > 0;
      if (cap && viName) continue; // Vietnamese names: Linh, Tuan, Hoang…
      let sug = S.suggest(raw, 5);
      if (tk.sentenceStart && !sent.looseStart) sug = sug.map((x) => E.capitalize(x));
      if (cap && !tk.sentenceStart) {
        // probably a name; only flag a near-certain typo (Jonh -> John)
        const top = sug[0];
        if (!top || S.COMMON[lw] === undefined && S.distance(lw, top.toLowerCase(), 1) > 1) continue;
      }
      out.push(
        E.match({
          start: tk.start,
          end: tk.end,
          id: 'EN_MORFOLOGIK_SPELLING',
          type: 'misspelling',
          short: t('Lỗi chính tả', 'Spelling mistake'),
          message: sug.length ? t('Có thể sai chính tả.', 'Possible spelling mistake.') : t('Từ này không có trong từ điển.', 'This word is not in the dictionary.'),
          replacements: sug,
        })
      );
    }
  }

  /**
   * Check a text. Synchronous and fast (≈1 ms per sentence after the first call,
   * which builds the indexes).
   */
  E.check = function (text, opts) {
    opts = opts || {};
    E.ui = opts.uiLang === 'en' ? 'en' : 'vi';
    text = String(text || '');
    const dict = new Set((opts.dictionary || []).map((w) => String(w).toLowerCase()));
    const force = normLang(opts.language);
    const ropts = { picky: !!opts.picky, dict };
    const matches = [];
    const chars = { en: 0, vi: 0 };

    let fence = false;
    for (const blk of blocks(text)) {
      const para = text.slice(blk[0], blk[1]);
      const base = blk[0];
      if (!para.trim()) continue;
      // Markdown code: ```fenced blocks``` and `inline code` are not checked
      if (/^\s*(```|~~~)/.test(para)) {
        fence = !fence;
        continue;
      }
      if (fence || /^( {4}|\t)\S/.test(para)) continue;
      const tokens = E.tokenize(para, base).filter((tk) => !inCode(para, tk.start - base));
      const pinfo = detect(tokens.filter((x) => x.type === 'word'));
      const plang = force === 'vi' && pinfo.lang === 'vi-plain' ? 'vi-plain' : force || pinfo.lang;
      matches.push(...E.common.typography(tokens, text, ropts));
      const sents = E.sentences(tokens);
      let hinted = false;
      for (const s of sents) {
        let lang = plang;
        if (!force && sents.length > 1) {
          const words = s.tokens.filter((x) => x.type === 'word');
          if (words.length >= 4) {
            const sl = detect(words);
            if ((sl.lang === 'en' && sl.accented === 0) || (sl.lang === 'vi' && sl.accented >= 0.4)) lang = sl.lang;
          }
        }
        if (lang === 'en') {
          const g = E.enGrammar.check(s, ropts);
          matches.push(...g);
          englishSpelling(s, dict, matches);
          matches.push(...E.common.sentenceStart(s, 'en', ropts));
          chars.en += s.end - s.start;
        } else if (lang === 'vi') {
          matches.push(...E.vi.check(s, pinfo, ropts));
          matches.push(...E.common.sentenceStart(s, 'vi', ropts));
          chars.vi += s.end - s.start;
        } else if (lang === 'vi-plain') {
          matches.push(...E.vi.check(s, { accented: 0 }, ropts));
          chars.vi += s.end - s.start;
          if (!hinted) {
            hinted = true;
            const first = s.tokens.find((x) => x.type === 'word');
            if (first)
              matches.push(
                E.match({
                  start: first.start,
                  end: first.end,
                  id: 'VI_NO_DIACRITICS',
                  type: 'style',
                  short: t('Tiếng Việt không dấu', 'Vietnamese without diacritics'),
                  message: t(
                    'Đoạn này viết tiếng Việt không dấu. Nên gõ có dấu (bật Unikey/EVKey, kiểu Telex) để người đọc không hiểu nhầm.',
                    'This paragraph is Vietnamese written without diacritics; type with diacritics to avoid misunderstandings.'
                  ),
                  replacements: [],
                })
              );
          }
        }
      }
    }
    const code = chars.vi > chars.en ? 'vi' : chars.en ? 'en' : force || '';
    const mixed = chars.vi > 0 && chars.en > 0;
    return {
      language: {
        code,
        name: mixed ? langName(code) + ' + ' + langName(code === 'vi' ? 'en' : 'vi') : langName(code),
        mixed,
      },
      matches: E.resolve(matches),
      software: { name: 'GrammarLens', version: E.version },
    };
  };

  /** Build all indexes now (otherwise the first check does it). */
  E.warmUp = function () {
    E.enSpell.load();
    E.enGrammar.lex();
    E.vi.load();
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);

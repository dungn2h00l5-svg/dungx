/*
 * GrammarLens engine – entry point.
 *
 *   GLEngine.check(text, { language: 'auto' | 'en' | 'vi', uiLang: 'vi' | 'en',
 *                          dictionary: ['word', …], picky: false, tone: 'default' | 'formal' })
 *   -> { language: { code, name }, matches: [ LanguageTool-style match ], rewrites: [ sentence ] }
 *   GLEngine.synonyms(text, start, end, opts)   (synonyms.js)
 *   GLEngine.stats(text, opts)                  readability, long sentences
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

  /**
   * Is `a` a clear typo of the well-known name `b`? Two letters swapped (Jonh → John,
   * Amercia → America) or one letter missing/extra in a common name (Gogle → Google).
   * A different letter (Tata → Tate) is usually just another name, so it is not flagged.
   */
  function nameTypo(a, b) {
    const S = E.enSpell;
    if (a.length === b.length) return a !== b && [...a].sort().join('') === [...b].sort().join('') && S.distance(a, b, 1) <= 1;
    return Math.abs(a.length - b.length) === 1 && Math.min(a.length, b.length) >= 4 && S.distance(a, b, 1) <= 1 && S.zipf(b) >= 3.5;
  }

  /* ---------------- English spelling over one sentence ---------------- */
  function englishSpelling(sent, dict, out) {
    const S = E.enSpell;
    const toks = sent.tokens;
    const capWord = (x) => !!x && x.type === 'word' && /^\p{Lu}/u.test(x.text);
    for (let ti = 0; ti < toks.length; ti++) {
      const tk = toks[ti];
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
      // A capitalised word that is not in the dictionary is probably a name (“Tata Starbucks
      // opened…”, “… at Vinamilk”): suggest only other names (Jonh -> John), never a common
      // word (Tata -> Data). At the start of a sentence this applies when the next word is
      // capitalised too (a multi-word name).
      const nameLike = cap && (!tk.sentenceStart || capWord(toks[ti + 1]) || capWord(toks[ti - 1]));
      if (nameLike && S.COMMON[lw] === undefined) {
        sug = sug.filter((x) => S.isProper(x) && nameTypo(lw, x.toLowerCase()));
        if (!sug.length) continue;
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
    const ropts = { picky: !!opts.picky, dict, tone: opts.tone === 'formal' ? 'formal' : 'default' };
    const matches = [];
    const chars = { en: 0, vi: 0 };
    const sentRanges = [];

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
      const enTokens = [];
      for (const s of sents) {
        let lang = plang;
        if (!force && sents.length > 1) {
          const words = s.tokens.filter((x) => x.type === 'word');
          if (words.length >= 4) {
            const sl = detect(words);
            if ((sl.lang === 'en' && sl.accented === 0) || (sl.lang === 'vi' && sl.accented >= 0.4)) lang = sl.lang;
          }
        }
        sentRanges.push([s.start, s.end]);
        if (lang === 'en') {
          const g = E.enGrammar.check(s, ropts);
          matches.push(...g);
          if (E.enStyle) matches.push(...E.enStyle.check(s, ropts));
          englishSpelling(s, dict, matches);
          matches.push(...E.common.sentenceStart(s, 'en', ropts));
          if (E.enStyle) {
            const pm = E.enStyle.passive(s, ropts);
            const pe = pm ? pm.offset + pm.length : 0;
            if (pm && !matches.some((m) => m.offset < pe && m.offset + m.length > pm.offset)) matches.push(pm);
          }
          enTokens.push(...s.tokens);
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
      if (E.enStyle && enTokens.length) matches.push(...E.enStyle.repeats(enTokens));
    }
    const code = chars.vi > chars.en ? 'vi' : chars.en ? 'en' : force || '';
    const final = E.resolve(matches);
    const rewrites = sentenceRewrites(text, final, sentRanges);
    const mixed = chars.vi > 0 && chars.en > 0;
    return {
      language: {
        code,
        name: mixed ? langName(code) + ' + ' + langName(code === 'vi' ? 'en' : 'vi') : langName(code),
        mixed,
      },
      matches: final,
      rewrites,
      software: { name: 'GrammarLens', version: E.version },
    };
  };

  /**
   * A sentence with two or more suggestions gets a rewritten version that applies the first
   * suggestion of each (“Viết lại cả câu”). Each of those matches gets m.rewrite = { offset, length, value }.
   */
  function sentenceRewrites(text, matches, ranges) {
    const out = [];
    let mi = 0;
    for (const [s, e] of ranges) {
      while (mi < matches.length && matches[mi].offset < s) mi++;
      const inside = [];
      for (let k = mi; k < matches.length && matches[k].offset < e; k++) {
        const m = matches[k];
        if (m.offset + m.length <= e && m.replacements.length) inside.push(m);
      }
      if (inside.length < 2) continue;
      let value = '';
      let pos = s;
      for (const m of inside) {
        value += text.slice(pos, m.offset) + m.replacements[0].value;
        pos = m.offset + m.length;
      }
      value += text.slice(pos, e);
      value = value.replace(/ {2,}/g, ' ').replace(/ ([,.;:!?])/g, '$1');
      const rw = { offset: s, length: e - s, original: text.slice(s, e), value, count: inside.length };
      for (const m of inside) m.rewrite = { offset: s, length: e - s, value };
      out.push(rw);
    }
    return out;
  }

  /* ---------------- readability & statistics ---------------- */
  function syllablesEn(w) {
    w = w.toLowerCase().replace(/[^a-z]/g, '');
    if (!w) return 0;
    if (w.length <= 3) return 1;
    w = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
    const m = w.match(/[aeiouy]{1,2}/g);
    return Math.max(1, m ? m.length : 1);
  }

  /**
   * Statistics for the text: words, sentences, average sentence length, reading time,
   * readability (Flesch Reading Ease for English; sentence length for Vietnamese) and the
   * sentences that are too long (more than 35 English words / 55 Vietnamese syllables).
   */
  E.stats = function (text, opts) {
    opts = opts || {};
    if (opts.uiLang) E.ui = opts.uiLang === 'en' ? 'en' : 'vi';
    text = String(text || '');
    const tokens = E.tokenize(text);
    const words = tokens.filter((x) => x.type === 'word' || x.type === 'num');
    const sents = E.sentences(tokens).filter((s) => s.tokens.some((x) => x.type === 'word'));
    const force = normLang(opts.language);
    const lang = force || (E.detect(text).startsWith('vi') ? 'vi' : 'en');
    const long = [];
    let syl = 0;
    for (const s of sents) {
      const wc = s.tokens.filter((x) => x.type === 'word' || x.type === 'num').length;
      const limit = lang === 'vi' ? 55 : 35;
      if (wc > limit) long.push({ offset: s.start, length: s.end - s.start, words: wc, veryLong: wc > limit * 1.5 });
    }
    if (lang === 'en') for (const w of words) syl += w.type === 'num' ? 1 : syllablesEn(w.text);
    const nw = words.length;
    const ns = Math.max(1, sents.length);
    const avg = nw ? nw / ns : 0;
    const r = {
      lang,
      chars: text.length,
      words: nw,
      sentences: sents.length,
      avgSentence: Math.round(avg * 10) / 10,
      readingSeconds: Math.round((nw / (lang === 'vi' ? 250 : 220)) * 60),
      long,
      score: null,
      level: null,
    };
    if (!nw) return r;
    if (lang === 'en') {
      const fre = 206.835 - 1.015 * avg - 84.6 * (syl / nw);
      r.score = Math.round(Math.max(0, Math.min(100, fre)));
      r.level =
        r.score >= 70 ? t('Dễ đọc', 'Easy') : r.score >= 50 ? t('Trung bình', 'Fairly difficult') : r.score >= 30 ? t('Khó', 'Difficult') : t('Rất khó', 'Very difficult');
    } else {
      // no standard formula for Vietnamese: score from the average sentence length (≤ 20 syllables is easy)
      r.score = Math.round(Math.max(0, Math.min(100, 100 - Math.max(0, avg - 12) * 2.5)));
      r.level = avg <= 22 ? t('Dễ đọc', 'Easy') : avg <= 32 ? t('Trung bình', 'Medium') : avg <= 45 ? t('Khó', 'Difficult') : t('Rất khó', 'Very difficult');
    }
    return r;
  };

  /** Build all indexes now (otherwise the first check does it). */
  E.warmUp = function () {
    E.enSpell.load();
    E.enGrammar.lex();
    E.vi.load();
    if (E.syn) E.synonyms('warm up', 0, 4);
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);

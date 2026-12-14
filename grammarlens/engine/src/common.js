/*
 * GrammarLens engine – rules shared by all languages:
 * spacing, punctuation and capital letters at the start of a sentence.
 */
(function (root) {
  'use strict';
  const E = (root.GLEngine = root.GLEngine || {});
  const C = (E.common = {});
  const t = (vi, en) => E.t(vi, en);

  const BEFORE_NO_SPACE = new Set([',', '.', ';', ':', '!', '?', ')', ']', '…', '%']);
  const NEED_SPACE_AFTER = new Set([',', ';', '!', '?']);
  const OPENERS = new Set(['"', "'", '(', '[', '\u201c', '\u2018', '\u00ab']);

  /** Spacing & punctuation over the raw tokens of one paragraph. */
  C.typography = function (tokens, text, opts) {
    const out = [];
    const n = tokens.length;
    const prevNS = (i) => {
      for (let k = i - 1; k >= 0; k--) if (tokens[k].type !== 'space') return tokens[k];
      return null;
    };
    for (let i = 0; i < n; i++) {
      const tk = tokens[i];
      const prev = tokens[i - 1];
      const next = tokens[i + 1];
      if (tk.type === 'space') {
        // two or more spaces between words on the same line
        const afterEnd = prev && /^[.!?\u2026"'\u201d\u2019)]$/.test(prev.text); // two spaces after a full stop is a typing convention
        if (/^ {2,3}$/.test(tk.text) && prev && next && !afterEnd && (prev.type === 'word' || prev.type === 'num' || /^[,;:]$/.test(prev.text)) && (next.type === 'word' || next.type === 'num')) {
          out.push(
            E.match({
              start: tk.start,
              end: tk.end,
              id: 'WHITESPACE_REPEAT',
              type: 'whitespace',
              short: t('Thừa khoảng trắng', 'Extra spaces'),
              message: t('Có nhiều khoảng trắng liền nhau.', 'There are several spaces in a row.'),
              replacements: [' '],
            })
          );
        }
        continue;
      }
      if (tk.type !== 'punct') continue;
      const p = tk.text;
      // space before , . ; : ! ? )
      if (BEFORE_NO_SPACE.has(p) && prev && prev.type === 'space' && !/\n/.test(prev.text)) {
        const before = tokens[i - 2];
        const isEllipsisRun = p === '.' && next && next.text === '.';
        const emoticon = (p === ')' || p === ':') && next && /^[)(DPp]$/.test(next.text);
        const dotWord = p === '.' && next && (next.type === 'word' || next.type === 'num') && next.start === tk.end; // " .NET", " .5"
        if (before && (before.type === 'word' || before.type === 'num') && !isEllipsisRun && !emoticon && !dotWord && !(p === ')' && before.text === '(')) {
          out.push(
            E.match({
              start: prev.start,
              end: tk.end,
              id: 'WHITESPACE_BEFORE_PUNCTUATION',
              type: 'whitespace',
              short: t('Khoảng trắng trước dấu câu', 'Space before punctuation'),
              message: t(`Không đặt khoảng trắng trước dấu “${p}”.`, `Do not put a space before “${p}”.`),
              replacements: [p + (next && next.type === 'word' && next.start === tk.end && /[,;!?]/.test(p) ? ' ' : '')],
            })
          );
          continue;
        }
      }
      // missing space after , ; ! ? and after a full stop between words
      if (next && (next.type === 'word') && prev && (prev.type === 'word' || prev.type === 'num' || prev.type === 'punct')) {
        let flag = false;
        if (NEED_SPACE_AFTER.has(p)) {
          flag = !(p === ',' && prev.type === 'num') && !(prev.text.length === 1 && next.text.length === 1);
          if ((p === '!' || p === '?') && tokens[i + 1] && tokens[i + 1].type === 'punct') flag = false;
        } else if (p === '.' && prev.type === 'word' && prev.text.length >= 2 && /^\p{Lu}/u.test(next.text) && /\p{Ll}$/u.test(prev.text)) {
          flag = true;
        } else if (p === ':' && prev.type === 'word' && prev.text.length >= 3 && /^\p{Ll}+$/u.test(prev.text) && /^\p{Lu}\p{Ll}/u.test(next.text)) {
          flag = true;
        }
        if (flag) {
          out.push(
            E.match({
              start: tk.start,
              end: tk.end,
              id: 'MISSING_SPACE_AFTER_PUNCTUATION',
              type: 'whitespace',
              short: t('Thiếu khoảng trắng', 'Missing space'),
              message: t(`Cần một khoảng trắng sau dấu “${p}”.`, `Add a space after “${p}”.`),
              replacements: [p + ' '],
            })
          );
          continue;
        }
      }
      // space after an opening bracket
      if ((p === '(' || p === '[') && next && next.type === 'space' && !/\n/.test(next.text) && tokens[i + 2] && tokens[i + 2].type === 'word') {
        out.push(
          E.match({
            start: tk.start,
            end: next.end,
            id: 'WHITESPACE_AFTER_BRACKET',
            type: 'whitespace',
            short: t('Thừa khoảng trắng', 'Extra space'),
            message: t(`Không đặt khoảng trắng sau dấu “${p}”.`, `No space after “${p}”.`),
            replacements: [p],
          })
        );
        continue;
      }
      // doubled punctuation: ",," ".." (but not "...")
      if ((p === ',' || p === '.' || p === ';') && next && next.text === p) {
        const third = tokens[i + 2];
        const before = prevNS(i);
        if (p === '.' && ((third && third.text === '.') || (before && before.text === '.'))) continue;
        out.push(
          E.match({
            start: tk.start,
            end: next.end,
            id: 'DOUBLE_PUNCTUATION',
            type: 'typographical',
            short: t('Lặp dấu câu', 'Doubled punctuation'),
            message: t(`Dấu “${p}” bị lặp.`, `The “${p}” is doubled.`),
            replacements: p === '.' ? ['.', '…'] : [p],
          })
        );
        i++;
      }
    }
    return out;
  };

  /** Capital letter at the start of a sentence. */
  C.sentenceStart = function (sent, lang, opts) {
    const T = sent.tokens;
    if (!T.length) return [];
    if (sent.looseStart) return [];
    const first = T.findIndex((x) => x.sentenceStart);
    if (first < 0) return [];
    // lists ("- item", "1) item"), tables, tree drawings: only quotes/brackets may come first
    for (let k = 0; k < first; k++) if (!OPENERS.has(T[k].text)) return [];
    const tk = T[first];
    const w = tk.text;
    if (T[first + 1] && (T[first + 1].text === ')' || (T[first + 1].text === '.' && (w.length === 1 || /^(ii|iii|iv|vi|vii|viii|ix|xi|xii)$/.test(w))))) return []; // "a) …", "ii. …"
    if (!/^\p{Ll}/u.test(w)) return [];
    if (/\p{Lu}/u.test(w.slice(1))) return []; // iPhone, eBay
    if (opts.dict && opts.dict.has(w.toLowerCase())) return [];
    if (lang === 'en' && (w === 'i' || /^i'/.test(w))) return []; // handled by EN_LOWERCASE_I
    if (T.length === 1 && w.length <= 3) return [];
    tk.skipSpell = tk.skipSpell || false;
    return [
      E.match({
        start: tk.start,
        end: tk.end,
        id: 'UPPERCASE_SENTENCE_START',
        type: 'typographical',
        short: t('Viết hoa đầu câu', 'Capital letter'),
        message: t('Chữ cái đầu câu phải viết hoa.', 'A sentence should start with a capital letter.'),
        replacements: [E.capitalize(w)],
      }),
    ];
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);

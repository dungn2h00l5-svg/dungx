/*
 * GrammarLens engine – synonyms.
 *
 *   GLEngine.synonyms(text, start, end, { language: 'auto' | 'en' | 'vi', uiLang })
 *   -> { offset, length, word, lang, groups: [{ pos, label, items: [string] }] } | null
 *
 * English: hand-picked list first (data/thes-core.js), WordNet (data/thes-en.js) for other words.
 * Synonyms are put in the same form as the word in the text (improved -> enhanced, problems ->
 * issues, Important -> Significant) and the groups are ordered by the part of speech the
 * context suggests (“the increase” -> noun first, “to increase” -> verb first).
 * Vietnamese: groups of words that can replace each other; the longest word (up to four
 * syllables) around the clicked syllable is used: “phát triển”, “nâng cao”…
 */
(function (root) {
  'use strict';
  const E = (root.GLEngine = root.GLEngine || {});
  const S = (E.syn = {});
  const t = (vi, en) => E.t(vi, en);
  const set = (s) => new Set(s.split(/\s+/).filter(Boolean));

  let EN = null;
  let VI = null;
  let VI_GROUPS = null;
  let ADJ = null;

  function loadEn() {
    if (EN) return EN;
    EN = new Map();
    const src = (E.data && E.data.thesCore && E.data.thesCore.en) || '';
    for (const line of src.split('\n')) {
      const p = line.split('|');
      if (p.length < 3) continue;
      const w = p[0].trim().toLowerCase();
      if (!EN.has(w)) EN.set(w, []);
      EN.get(w).push({ pos: p[1].trim(), items: p[2].split(',').map((s) => s.trim()).filter(Boolean), src: 'core' });
    }
    return EN;
  }

  function loadVi() {
    if (VI) return VI;
    VI = new Map();
    VI_GROUPS = [];
    const src = (E.data && E.data.thesCore && E.data.thesCore.vi) || '';
    for (const line of src.split('\n')) {
      const items = line
        .split(',')
        .map((s) => s.trim().normalize('NFC'))
        .filter(Boolean);
      if (items.length < 2) continue;
      const gi = VI_GROUPS.push(items) - 1;
      for (const it of items) {
        const k = it.toLowerCase();
        if (!VI.has(k)) VI.set(k, []);
        VI.get(k).push(gi);
      }
    }
    return VI;
  }

  function adjForms() {
    if (ADJ) return ADJ;
    ADJ = new Map();
    const d = E.data && E.data.en;
    if (d && d.adjs)
      for (const item of d.adjs.split(';')) {
        const [base, rest] = item.split(':');
        if (!rest) continue;
        const f = rest.split(',');
        if (f[1] || f[2]) ADJ.set(base, { cmp: f[1] || '', sup: f[2] || '' });
      }
    ADJ.set('good', { cmp: 'better', sup: 'best' });
    ADJ.set('bad', { cmp: 'worse', sup: 'worst' });
    return ADJ;
  }

  const POS_LABEL = {
    n: () => t('danh từ', 'noun'),
    v: () => t('động từ', 'verb'),
    a: () => t('tính từ', 'adjective'),
    r: () => t('trạng từ', 'adverb'),
    c: () => t('liên từ', 'conjunction'),
  };

  /** Lemmas of an English word: [{ lemma, pos (or null = any), tag, plural, degree }]. */
  function lemmas(w) {
    const G = E.enGrammar;
    const out = [{ lemma: w, pos: null }];
    if (!G) return out;
    const lx = G.lex();
    for (const x of G.tags(w)) {
      if (x.tag === 'VB' || x.base === w) continue;
      if (!out.some((o) => o.lemma === x.base && o.pos === 'v')) out.push({ lemma: x.base, pos: 'v', tag: x.tag });
    }
    if (lx.plural.has(w)) out.push({ lemma: lx.plural.get(w), pos: 'n', plural: true });
    if (lx.cmp.has(w)) out.push({ lemma: lx.cmp.get(w), pos: 'a', degree: 'cmp' });
    if (lx.sup.has(w)) out.push({ lemma: lx.sup.get(w), pos: 'a', degree: 'sup' });
    return out;
  }

  /** Tag to use for a past form: after have/be it is the participle. */
  function pastTag(w, prev) {
    const G = E.enGrammar;
    const tags = G.tags(w).map((x) => x.tag);
    if (tags.includes('VBD') && tags.includes('VBN')) return set('have has had having been be is are was were am get got gets').has(prev) ? 'VBN' : 'VBD';
    return null;
  }

  /** Put synonym `s` into the form of the word in the text. */
  function inflect(s, form) {
    const G = E.enGrammar;
    if (form.pos === 'v' && form.tag && form.tag !== 'VB') {
      if (/^(would|be aware|the) /.test(s)) return null;
      return G.verbForm(s, form.tag);
    }
    if (form.pos === 'n' && form.plural) {
      if (/^(the|a|an) /.test(s) || s === 'someone') return null;
      if (G.lex().uncountable.has(s)) return s;
      return G.plural(s);
    }
    if (form.pos === 'a' && form.degree) {
      if (s.indexOf(' ') >= 0) return (form.degree === 'cmp' ? 'more ' : 'most ') + s;
      const f = adjForms().get(s);
      if (f && f[form.degree]) return f[form.degree];
      return (form.degree === 'cmp' ? 'more ' : 'most ') + s;
    }
    return s;
  }

  const DET = set('a an the this these those my your his her its our their some any no every each another such much more most less few several many all both either neither one');
  const VCTX = set("to will would can could should shall may might must do does did don't doesn't didn't won't can't cannot not never i we you they he she who please let let's");

  const INTRANS_NEXT = set('by to from in at over during since for after before last this again until throughout among');
  const INTRANS_FIRST = ['rise', 'fall', 'grow', 'drop', 'decline', 'climb', 'go up', 'go down'];
  const TRANS_ONLY = set('raise boost reduce lower cut enhance strengthen upgrade refine minimize heighten elevate lift amplify augment');
  /** Which part of speech does the context suggest? */
  const OBJ = set('a an the my your his her its our their this that these those some any me him us them it');
  function guessPos(prev, w, next, prev2) {
    const G = E.enGrammar;
    // “a sharp increase”: determiner + adjective + word
    if (DET.has(prev2) && !VCTX.has(prev) && !DET.has(prev) && G && !G.tags(prev).some((x) => /^VB[DZ]?$/.test(x.tag) && x.base !== prev)) return 'n';
    const tags = G ? G.tags(w).map((x) => x.tag) : [];
    // “This shows a trend”: a verb form followed by a determiner or an object
    if (tags.includes('VBZ') && OBJ.has(next) && (prev === 'this' || prev === 'that')) return 'v';
    if (DET.has(prev)) return 'n';
    if (VCTX.has(prev)) return 'v';
    if (tags.some((x) => x === 'VBD' || x === 'VBG' || x === 'VBN')) return 'v';
    return null;
  }

  function english(tok, prevTok, nextTok, prev2Tok) {
    const w = tok.lower;
    const core = loadEn();
    const wn = (E.data && E.data.thesEn) || {};
    const prev = prevTok ? prevTok.lower : '';
    const cands = lemmas(w);
    const inflected = cands.length > 1;
    let cg = [];
    let wg = [];
    for (const lm of cands) {
      const exact = lm.pos === null;
      const form = { pos: lm.pos, tag: lm.tag, plural: lm.plural, degree: lm.degree };
      if (form.tag === 'VBD' || form.tag === 'VBN') form.tag = pastTag(w, prev) || form.tag;
      for (const g of core.get(lm.lemma) || []) if (exact || g.pos === lm.pos) cg.push({ pos: g.pos, items: g.items, src: 'core', exact, form });
      // WordNet also lists inflected forms ("improved"); use the lemma for those
      if (exact && inflected) continue;
      for (const g of wn[lm.lemma] || []) if (exact || g[0] === lm.pos) wg.push({ pos: g[0], items: g[2].split(','), gloss: g[1], src: 'wordnet', exact, form });
    }
    const exactCore = new Set(cg.filter((x) => x.exact).map((x) => x.pos));
    cg = cg.filter((x) => x.exact || !exactCore.has(x.pos));
    const corePos = new Set(cg.map((x) => x.pos));
    const exactWn = new Set(wg.filter((x) => x.exact).map((x) => x.pos));
    wg = wg.filter((x) => !corePos.has(x.pos) && (x.exact || !exactWn.has(x.pos))).slice(0, cg.length ? 2 : 3);
    const groups = [];
    // “Revenue increased sharply”: no object after the verb, so verbs that need one
    // (raise, boost, reduce…) go last and rise / grow / fall come first.
    const next = nextTok ? nextTok.lower : '';
    const noObject = !next || INTRANS_NEXT.has(next) || (/ly$/.test(next) && !(E.enGrammar && E.enGrammar.lex().nouns.has(next)));
    const rank = (s) => (INTRANS_FIRST.includes(s) ? INTRANS_FIRST.indexOf(s) / 10 : TRANS_ONLY.has(s) ? 2 : 1);
    for (const g of cg.concat(wg)) {
      const f = g.exact ? { pos: g.pos } : Object.assign({}, g.form, { pos: g.pos });
      const items = [];
      const list = g.pos === 'v' && noObject ? g.items.slice().sort((a, b) => rank(a) - rank(b)) : g.items;
      for (const s of list) {
        const v = inflect(s, f);
        if (!v || v === w || items.includes(v)) continue;
        items.push(v);
      }
      if (items.length) groups.push({ pos: g.pos, gloss: g.gloss || '', src: g.src, items });
    }
    if (!groups.length) return null;
    const want = guessPos(prev, w, nextTok ? nextTok.lower : '', prev2Tok ? prev2Tok.lower : '');
    groups.forEach((g, i) => (g.order = (want && g.pos === want ? 0 : 10) + (g.src === 'core' ? 0 : 5) + i / 100));
    groups.sort((a, b) => a.order - b.order);
    return groups.slice(0, 4).map((g) => ({
      pos: g.pos,
      label: (POS_LABEL[g.pos] ? POS_LABEL[g.pos]() : g.pos) + (g.gloss ? ' · ' + g.gloss : ''),
      items: g.items.map((s) => E.matchCase(tok.text, s)).slice(0, 6),
      source: g.src,
    }));
  }

  function vietnamese(words, k, selEnd) {
    const map = loadVi();
    let best = null;
    for (let len = Math.min(4, words.length); len >= 1 && !best; len--) {
      for (let a = Math.max(0, k - len + 1); a <= k && a + len <= words.length; a++) {
        const b = a + len - 1;
        if (selEnd != null && words[b].end < selEnd) continue;
        let ok = true;
        for (let x = a + 1; x <= b; x++) if (!words[x].joined) ok = false;
        if (!ok) continue;
        const key = words
          .slice(a, b + 1)
          .map((x) => x.lower.normalize('NFC'))
          .join(' ');
        if (map.has(key)) {
          best = { a, b, key };
          break;
        }
      }
    }
    if (!best) return null;
    const orig = words
      .slice(best.a, best.b + 1)
      .map((x) => x.text)
      .join(' ');
    const groups = [];
    const seen = new Set([best.key]);
    for (const gi of map.get(best.key)) {
      const items = [];
      for (const it of VI_GROUPS[gi]) {
        const low = it.toLowerCase();
        if (seen.has(low)) continue;
        seen.add(low);
        items.push(E.matchCase(orig.split(' ')[0], it));
      }
      if (items.length) groups.push({ pos: '', label: '', items: items.slice(0, 8), source: 'core' });
    }
    if (!groups.length) return null;
    return { a: best.a, b: best.b, word: orig, groups: groups.slice(0, 4) };
  }

  /**
   * Synonyms for the word at text[start, end) (a double-clicked word or a selection).
   * Returns null when there is no word there or no synonym is known.
   */
  S.lookup = function (text, start, end, opts) {
    opts = opts || {};
    if (opts.uiLang) E.ui = opts.uiLang === 'en' ? 'en' : 'vi';
    text = String(text || '');
    start = Math.max(0, Math.min(start | 0, text.length));
    end = end == null ? start : Math.max(start, Math.min(end | 0, text.length));
    const ls = text.lastIndexOf('\n', start - 1) + 1;
    let le = text.indexOf('\n', Math.max(end, start));
    if (le < 0) le = text.length;
    const line = text.slice(ls, le);
    const toks = E.tokenize(line, ls);
    const words = [];
    for (let i = 0, prevEnd = -1, prevWord = false; i < toks.length; i++) {
      const tk = toks[i];
      if (tk.type === 'space') continue;
      if (tk.type === 'word') {
        tk.joined = prevWord && /^ +$/.test(text.slice(prevEnd, tk.start)) && tk.start - prevEnd <= 2;
        words.push(tk);
        prevWord = true;
      } else prevWord = false;
      prevEnd = tk.end;
    }
    let k = words.findIndex((x) => x.start <= start && start < x.end);
    if (k < 0) k = words.findIndex((x) => x.end === start);
    if (k < 0) return null;
    const tok = words[k];
    const want = opts.language && opts.language !== 'auto' ? String(opts.language).slice(0, 2) : null;
    let lang = want;
    if (!lang) {
      if (E.vi.hasMark(tok.text)) lang = 'vi';
      else {
        const d = E.detect(line);
        lang = d === 'vi' ? 'vi' : 'en';
      }
    }
    if (lang === 'vi') {
      const r = vietnamese(words, k, end > start ? end : null);
      if (r) {
        const offset = words[r.a].start;
        const length = words[r.b].end - offset;
        for (const g of r.groups) g.edits = g.items.map((value) => ({ offset, length, value }));
        return { offset, length, word: r.word, lang: 'vi', groups: r.groups };
      }
      if (E.vi.hasMark(tok.text) || want === 'vi') return null;
    }
    const groups = english(tok, k > 0 ? words[k - 1] : null, words[k + 1], k > 1 ? words[k - 2] : null);
    if (!groups) return null;
    // “an important point” -> “a significant point”: the edit also fixes the article
    const art = k > 0 && tok.joined && /^(a|an)$/.test(words[k - 1].lower) ? words[k - 1] : null;
    const edit = (value) => {
      if (!art || !E.enGrammar) return { offset: tok.start, length: tok.end - tok.start, value };
      const first = value.split(' ')[0];
      const an = E.enGrammar.vowelSound({ lower: first.toLowerCase(), text: first, type: 'word' });
      return { offset: art.start, length: tok.end - art.start, value: E.matchCase(art.text, an ? 'an' : 'a') + text.slice(art.end, tok.start) + value };
    };
    for (const g of groups) g.edits = g.items.map(edit);
    return { offset: tok.start, length: tok.end - tok.start, word: tok.text, lang: 'en', groups };
  };

  /** Plain synonym list for one English word in context (used by the style rules). */
  S.forWord = function (word, prevWord) {
    const tok = { text: word, lower: word.toLowerCase().replace(/’/g, "'") };
    const g = english(tok, prevWord ? { lower: prevWord.toLowerCase() } : null, null);
    if (!g) return [];
    return g.filter((x) => x.source === 'core')[0] ? g.filter((x) => x.source === 'core')[0].items : [];
  };

  E.synonyms = S.lookup;
})(typeof globalThis !== 'undefined' ? globalThis : this);

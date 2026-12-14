/*
 * GrammarLens engine – English mistakes that Vietnamese learners make most often.
 * Loaded after en-grammar.js; the rules are added to the same list and run on every English
 * sentence. Each rule looks for one clear pattern and stays silent when the sentence could be
 * right, so that correct academic writing is not flagged.
 *
 *   – subject–verb agreement across "of …" phrases and relative clauses
 *   – past-time words (yesterday, last year, ago, in 2004) with a present verb
 *   – "be" + base verb, passive forms of verbs that cannot be passive (was happened)
 *   – because of / despite + clause, "thanks to" + a bad cause
 *   – "There are many factors affect…", parallel lists, verb patterns (enjoy to, help … -ing)
 *   – -ing / -ed adjectives (I feel boring), missing a/an, comma splices and other common slips
 */
(function (root) {
  'use strict';
  const E = (root.GLEngine = root.GLEngine || {});
  const G = E.enGrammar;
  if (!G || !G.RULES) return;
  const t = (vi, en) => E.t(vi, en);
  const I = G.internals;
  const { set, hasTag, ADV_SKIP, MODAL, SAME_PAST, SUBJUNCTIVE } = I;
  const lex = G.lex;
  const tags = G.tags;
  const mc = E.matchCase;
  const RULES = G.RULES;

  /* ======================= helpers ======================= */
  const isNoun = (w) => lex().nouns.has(w) || lex().plural.has(w);
  let FUNC = null;
  /** A noun, or an unknown lower-case word that is not a verb, adjective or function word ("inflation"). */
  const nounish = (w) => {
    if (isNoun(w)) return true;
    if (!FUNC) FUNC = new Set([...I.FUNC_FOLLOW, ...PREP, ...BOUND, ...DET_NP, ...ADV_SKIP, ...I.NOT_VERB]);
    return /^[a-z][a-z-]{2,}$/.test(w) && !tags(w).length && !isAdj(w) && !FUNC.has(w) && !/ly$/.test(w) && !!(E.enSpell && E.enSpell.has(w));
  };
  const isPlural = (w) => lex().plural.has(w) && lex().plural.get(w) !== w;
  const isAdj = (w) => lex().adjAdv.has(w);
  const verbTag = (w, tag) => tags(w).find((x) => x.tag === tag);
  const isVerb = (w) => tags(w).length > 0;
  const form = (base, tag) => G.verbForm(base, tag);
  const pastOf = (base) => {
    const v = lex().verbs.get(base);
    return v ? v.past : null;
  };
  const an = (word) => (G.vowelSound({ lower: word.toLowerCase(), text: word, type: 'word' }) ? 'an' : 'a');
  const add = (fn) => RULES.push(fn);
  const NOW_YEAR = new Date().getFullYear();

  const PRON = set('i you we they he she it');
  const PERSON = set("i you we they he she i'm you're we're they're he's she's");
  const OBJ_PRON = { me: 'I', you: 'you', him: 'he', her: 'she', us: 'we', them: 'they', it: 'it' };
  const OBJ_START = set('a an the this that these those my your his her its our their some any many more much several no every each me him us them it everyone people all both');
  const DET_NP = set('the a an this that these those my your his her its our their each every no another many several few both');
  const BOUND = set(', ; : and but or so because if when while that which who whom whose where although though since unless until after before whereas once');
  const PREP = set('of in on at for with from about among between within across to by near under over around without including like during');
  const FINITE_SG = { is: 'are', was: 'were', has: 'have', does: 'do', "doesn't": "don't", "isn't": "aren't", "wasn't": "weren't", "hasn't": "haven't" };
  const FINITE_PL = { are: 'is', were: 'was', have: 'has', do: 'does', "don't": "doesn't", "aren't": "isn't", "weren't": "wasn't", "haven't": "hasn't" };
  const STOP_VERB = set('is are was were has have does do am be been being will would can could shall should may might must had did');
  // Nouns whose number cannot be told from the form, or that take either verb.
  const ANY_NUMBER = set(
    'data media criteria staff police team government family committee audience crew group couple majority minority public jury board council class army band crowd management lot lots plenty most some all half rest percent percentage part bunch variety range series species means kind type sort none total number amount'
  );
  const UNITS = set('dollars euros pounds yen dong usd vnd years months weeks days hours minutes seconds miles kilometres kilometers metres meters kilograms kilos tons tonnes litres liters percent');
  const HUMAN_PL = set('people children men women students employees customers workers consumers users citizens residents investors teachers parents managers staffs tourists visitors');
  // everyday verbs that are also nouns ("study", "work", "go"): after a clear subject they are verbs
  const COMMON_V = new Set([...I.MUST_VERB, ...'go come study live play eat drink travel teach learn read write speak watch listen use visit stay leave start finish move buy sell make take get give run walk drive talk think know produce export import own spend save pay cost'.split(' ')]);
  const INDEF = set('everyone everybody someone somebody nobody anyone anybody everything something nothing anything each');

  const R = (id, shortVi, shortEn, vi, en, reps, type) => ({ id, type: type || 'grammar', short: t(shortVi, shortEn), message: t(vi, en), replacements: reps });

  /** Clause around token p: [first, last] between commas and joining words. */
  function clauseOf(c, p) {
    let a = p;
    while (a > 0 && !BOUND.has(c.W(a - 1))) a--;
    let b = p;
    while (b < c.n - 1 && !BOUND.has(c.W(b + 1))) b++;
    return [a, b];
  }
  /** Leading adverbial of the sentence ("Last year,", "In 2023,"): the index just after its comma, or -1. */
  function afterIntro(c) {
    const { n, W, T } = c;
    for (let k = 0; k < Math.min(n, 9); k++) {
      if (W(k) === ',') {
        for (let j = 0; j < k; j++) {
          const w = W(j);
          if (STOP_VERB.has(w) || (T[j].type === 'word' && j > 0 && (verbTag(w, 'VBD') || verbTag(w, 'VBZ')) && !isNoun(w) && !isAdj(w))) return -1;
        }
        return k + 1;
      }
      if (BOUND.has(W(k)) && k > 0) return -1;
    }
    return -1;
  }

  /* ======================= past-time words ======================= */
  const TIME_NOUN = set(
    'week month year night time summer winter spring autumn fall weekend semester term quarter decade century morning evening afternoon season holiday monday tuesday wednesday thursday friday saturday sunday january february march april june july august september october november december'
  );
  const NOT_PAST = set('will would shall tomorrow next now usually always often every today tonight currently nowadays generally normally sometimes later soon');
  function pastMarker(c, k) {
    const { T, W } = c;
    const w = W(k);
    if (w === 'yesterday') return T[k].text;
    if (w === 'ago' && k > 0) return T[k - 1].text + ' ' + T[k].text;
    if (w === 'last' && TIME_NOUN.has(W(k + 1)) && !set('the since for this').has(W(k - 1))) return T[k].text + ' ' + T[k + 1].text;
    if ((w === 'in' || w === 'during') && T[k + 1] && T[k + 1].type === 'num' && /^(1[5-9]|20)\d\d$/.test(T[k + 1].text) && +T[k + 1].text < NOW_YEAR && W(k - 1) !== 'since')
      return T[k].text + ' ' + T[k + 1].text;
    return null;
  }
  function markerIn(c, a, b) {
    for (let k = a; k <= b; k++) {
      if (NOT_PAST.has(c.W(k))) return null;
    }
    for (let k = a; k <= b; k++) {
      const m = pastMarker(c, k);
      if (m) return m;
    }
    return null;
  }
  /** Past form for a present verb after a subject, or null. */
  function toPast(c, j) {
    const v = c.W(j);
    const be = { am: 'was', is: 'was', are: 'were', "isn't": "wasn't", "aren't": "weren't", "don't": "didn't", "doesn't": "didn't" };
    if (be[v]) return be[v];
    if (v === 'have' || v === 'has') {
      const nx = c.W(j + 1);
      if (nx === 'been' || verbTag(nx, 'VBN') || nx === 'got') return null;
      return 'had';
    }
    if (I.NOT_VERB.has(v) || STOP_VERB.has(v) || MODAL.has(v)) return null;
    const tg = tags(v);
    if (!tg.length || tg.some((x) => x.tag === 'VBD' || x.tag === 'VBN' || x.tag === 'VBG')) return null;
    const z = tg.find((x) => x.tag === 'VBZ') || tg.find((x) => x.tag === 'VB');
    if (!z || SAME_PAST.has(z.base)) return null;
    const p = pastOf(z.base);
    if (!p || p === z.base) return null;
    return p;
  }
  // runs before the other agreement rules so "She go to school yesterday" gets "went", not "goes"
  RULES.unshift(function pastTime(c) {
    const { T, n, W, isW, push, skipAdv } = c;
    const intro = afterIntro(c);
    const introMark = intro > 0 ? markerIn(c, 0, intro - 2) : null;
    for (let i = 0; i < n - 1; i++) {
      if (!isW(i)) continue;
      const w = W(i);
      let j = -1;
      if (PRON.has(w)) {
        if (w === 'i' && T[i].text !== 'I' && T[i].text !== 'i') continue;
        if (I.AUX.has(W(i - 1)) || MODAL.has(W(i - 1)) || W(i - 1) === 'to') continue;
        j = skipAdv(i + 1);
      } else if (DET_NP.has(w) && w !== 'that' && (i === 0 || W(i - 1) === ',' || i === intro || BOUND.has(W(i - 1)))) {
        for (let k = i + 2; k <= Math.min(i + 4, n - 1); k++) {
          let np = true;
          for (let q = i + 1; q < k; q++) if (!isW(q) || !(isNoun(W(q)) || isAdj(W(q)))) np = false;
          if (!np) break;
          const v = W(k);
          const cv = COMMON_V.has(verbTag(v, 'VB') ? v : verbTag(v, 'VBZ') ? verbTag(v, 'VBZ').base : '');
          if ((verbTag(v, 'VB') || verbTag(v, 'VBZ')) && (!isNoun(v) || OBJ_START.has(W(k + 1)) || (cv && (PREP.has(W(k + 1)) || set('home abroad back away').has(W(k + 1))))) && !isPlural(v)) {
            j = k;
            break;
          }
        }
      }
      if (j < 0 || !isW(j) || c.capMid(j)) continue;
      const [a, b] = clauseOf(c, j);
      let mark = markerIn(c, a, b);
      if (!mark && introMark && a === intro) mark = introMark;
      if (!mark) continue;
      // another past verb in the clause carries the time word: "He is the man I met yesterday."
      let other = false;
      for (let k = a; k <= b; k++) if (k !== j && isW(k) && verbTag(W(k), 'VBD') && !isNoun(W(k)) && !isAdj(W(k))) other = true;
      if (other) continue;
      const past = toPast(c, j);
      if (!past) continue;
      push(j, j, R(
        'EN_PAST_TIME',
        'Dùng thì quá khứ',
        'Use the past tense',
        `Câu có mốc thời gian quá khứ (“${mark}”) nên động từ chia ở thì quá khứ đơn: “${past}”.`,
        `The sentence talks about the past (“${mark}”), so use the simple past: “${past}”.`,
        [mc(T[j].text, past)]
      ));
    }
  });

  /* ======================= subject–verb agreement across phrases ======================= */
  /** Number of a head noun: 'sg', 'pl' or null when it cannot be told. */
  function numberOf(c, h, det) {
    const w = c.W(h);
    if (c.capMid(h) || /ics$/.test(w) || ANY_NUMBER.has(w) || UNITS.has(w)) return null;
    if (INDEF.has(w)) return 'sg';
    if (HUMAN_PL.has(w) && w !== 'staffs') return 'pl';
    if (isPlural(w)) return det === 'a' || det === 'an' || det === 'each' || det === 'every' ? null : 'pl';
    if (lex().nouns.get(w) === w || set('fish aircraft offspring').has(w)) return null; // "sheep", "deer": same form for both
    if (lex().nouns.has(w)) return det === 'these' || det === 'those' || det === 'many' || det === 'several' || det === 'both' ? null : 'sg';
    return null;
  }
  /** Skip "of the …", "in Vietnam", "together with …" after a head noun; returns the next index. */
  function skipModifiers(c, k) {
    const { W, isW, n } = c;
    let guard = 0;
    while (k < n && guard++ < 4) {
      let p = k;
      if (W(p) === 'together' && W(p + 1) === 'with') p += 2;
      else if (W(p) === 'along' && W(p + 1) === 'with') p += 2;
      else if (W(p) === 'as' && W(p + 1) === 'well' && W(p + 2) === 'as') p += 3;
      else if (W(p) === 'in' && W(p + 1) === 'addition' && W(p + 2) === 'to') p += 3;
      else if (PREP.has(W(p)) && W(p) !== 'to') p += 1;
      else break;
      let words = 0;
      while (p < n && words < 6) {
        const w = W(p);
        if (STOP_VERB.has(w) || MODAL.has(w) || BOUND.has(w) && w !== 'and') break;
        if (PREP.has(w)) break;
        if (c.T[p].type === 'num' || w === '%') {
          p++;
          words++;
          continue;
        }
        if (!isW(p)) break;
        if (w === 'and' || w === 'or') {
          p++;
          continue;
        }
        if (!(DET_NP.has(w) || nounish(w) || isAdj(w) || c.capMid(p) || verbTag(w, 'VBG') || /'s$/.test(w))) break;
        // a verb that takes an object here ends the noun phrase: "… of my class study English",
        // "Everyone in my family love football"
        if (words > 0 && !c.capMid(p) && (verbTag(w, 'VB') || verbTag(w, 'VBZ')) && (OBJ_START.has(W(p + 1)) || (COMMON_V.has(verbTag(w, 'VB') ? w : verbTag(w, 'VBZ').base) && isNoun(W(p - 1))))) break;
        p++;
        words++;
      }
      if (!words) return -1;
      k = p;
    }
    return k;
  }
  function agreeFix(c, j, num, headText, allowBase, sure) {
    const { T, W } = c;
    const v = W(j);
    const vb = verbTag(v, 'VB');
    const commonVerb = COMMON_V.has(vb ? v : verbTag(v, 'VBZ') ? verbTag(v, 'VBZ').base : '');
    let rep = null;
    if (num === 'sg' && FINITE_PL[v]) rep = FINITE_PL[v];
    else if (num === 'pl' && FINITE_SG[v]) rep = FINITE_SG[v];
    else if (num === 'pl' && verbTag(v, 'VBZ') && !STOP_VERB.has(v) && (!isNoun(v) || sure || commonVerb || OBJ_START.has(W(j + 1)) || nounish(W(j + 1)) || HUMAN_PL.has(W(j - 1)))) {
      rep = verbTag(v, 'VBZ').base;
    } else if (num === 'sg' && allowBase && vb && vb.base === v && ((!isNoun(v) && !isAdj(v)) || sure || commonVerb) && (!I.NOT_VERB.has(v) || sure) && !STOP_VERB.has(v) && !verbTag(v, 'VBD') && !verbTag(v, 'VBN')) {
      rep = form(v, 'VBZ');
    }
    if (!rep || rep === v) return null;
    return R(
      'EN_SVA_HEAD',
      'Sai hòa hợp chủ – vị',
      'Subject–verb agreement',
      num === 'sg'
        ? `Chủ ngữ chính là “${headText}” (số ít); cụm từ đứng giữa không đổi số của chủ ngữ. Dùng “${rep}”.`
        : `Chủ ngữ chính là “${headText}” (số nhiều); dùng “${rep}”.`,
      num === 'sg' ? `The subject is “${headText}” (singular); the words in between do not change that. Use “${rep}”.` : `The subject “${headText}” is plural: use “${rep}”.`,
      [mc(T[j].text, rep)]
    );
  }
  add(function svaHead(c) {
    const { T, n, W, isW, push } = c;
    const starts = new Set([0]);
    const intro = afterIntro(c);
    if (intro > 0) starts.add(intro);
    for (let k = 1; k < n - 1; k++) if (set('because although though while when if since as but and so that whereas').has(W(k)) && DET_NP.has(W(k + 1))) starts.add(k + 1);
    const pastSentence = (() => {
      for (let k = 0; k < n; k++) if (pastMarker(c, k)) return true;
      return false;
    })();
    for (const s0 of starts) {
      if (s0 >= n || !isW(s0)) continue;
      let s = s0;
      if (W(s) === '"' || W(s) === '“') s++;
      const subjunctive = c.anyIn(SUBJUNCTIVE, s);
      let det = null;
      let head = -1;
      let k = s;
      let num = null;
      if (W(k) === 'one' && W(k + 1) === 'of') {
        head = k;
        num = 'sg';
        k = skipModifiers(c, k + 1);
      } else {
        if (DET_NP.has(W(k))) det = W(k++);
        if (det === 'a' && W(k) === 'number' && W(k + 1) === 'of') continue;
        const startNP = k;
        while (k < n && isW(k) && k - startNP < 4) {
          const w = W(k);
          if (STOP_VERB.has(w) || MODAL.has(w) || PREP.has(w) || BOUND.has(w) || w === 'and' || w === 'or') break;
          if (!(isNoun(w) || isAdj(w) || INDEF.has(w))) break;
          if (k > startNP && (verbTag(w, 'VB') || verbTag(w, 'VBZ') || verbTag(w, 'VBD')) && (OBJ_START.has(W(k + 1)) || ADV_SKIP.has(W(k + 1)))) break;
          if (k > startNP && HUMAN_PL.has(W(k - 1)) && verbTag(w, 'VBZ')) break; // "people uses"
          k++;
        }
        if (k === startNP) continue;
        if (PRON.has(W(startNP)) || set('this that these those what who which there here me him her us them').has(W(startNP))) continue;
        head = k - 1;
        if (!det && verbTag(W(startNP), 'VBG') && /ing$/.test(W(startNP))) continue; // "Reading books is…"
        if (!det && s0 === 0 && W(startNP) === 'there') continue;
        if (!isNoun(W(head)) && !INDEF.has(W(head))) continue;
        num = numberOf(c, head, det);
        if (W(head) === 'number' && det === 'the' && W(head + 1) === 'of') num = 'sg';
        if (!num) continue;
        k = skipModifiers(c, k);
      }
      if (k < 0 || k >= n || !isW(k) || c.capMid(k)) continue;
      // relative clause between subject and verb: leave it
      if (set('who which that whose whom where').has(W(k))) continue;
      const m = agreeFix(c, k, num, T[head].text, !subjunctive && !pastSentence);
      if (m) push(k, k, m);
    }
    // relative clauses: "a country which have" -> "has"
    for (let k = 2; k < n - 1; k++) {
      const rel = W(k);
      if (rel !== 'which' && rel !== 'who' && rel !== 'that') continue;
      const h = k - 1;
      if (!isW(h) || c.capMid(h) || W(k - 2) === 'of' || W(k - 3) === 'of' || W(k - 2) === 'one') continue;
      if (rel === 'that' && !DET_NP.has(W(k - 2)) && !isAdj(W(k - 2))) continue;
      if (!isNoun(W(h)) || verbTag(W(h), 'VBD')) continue;
      const num = numberOf(c, h, W(k - 2));
      if (!num) continue;
      const j = c.skipAdv(k + 1);
      if (!isW(j) || c.capMid(j)) continue;
      const m = agreeFix(c, j, num, T[h].text, !c.anyIn(SUBJUNCTIVE, k), j === k + 1 && (rel === 'who' || OBJ_START.has(W(j + 1)) || nounish(W(j + 1))));
      if (m) push(j, j, m);
    }
  });

  /* ======================= be + base verb, impossible passives ======================= */
  const BE_FORMS = set("am is are was were i'm you're we're they're");
  add(function beBase(c) {
    const { T, n, W, isW, push } = c;
    for (let i = 1; i < n - 1; i++) {
      const be = W(i);
      if (!BE_FORMS.has(be)) continue;
      const j = i + 1;
      if (!isW(j) || c.capMid(j)) continue;
      const v = W(j);
      const vb = verbTag(v, 'VB');
      if (!vb || vb.base !== v || STOP_VERB.has(v) || I.NOT_VERB.has(v) || isAdj(v) || SAME_PAST.has(v)) continue;
      const verb = lex().verbs.get(v);
      if (!verb || verb.pp === v || verb.past === v) continue;
      const subj = /'/.test(be) ? be.split("'")[0] : W(i - 1);
      const person = PRON.has(subj) && subj !== 'it';
      const nx = W(j + 1);
      if (isNoun(v)) {
        if (!person) continue;
        const cv = COMMON_V.has(v);
        if (!(OBJ_START.has(nx) || c.capMid(j + 1) || (cv && (PREP.has(nx) || set('home abroad hard').has(nx) || (nounish(nx) && !isPlural(nx)))))) continue;
      } else if (!(PRON.has(subj) || isNoun(subj))) continue;
      const beText = /'/.test(be) ? T[i].text : T[i].text;
      const past = be === 'was' || be === 'were';
      const third = be === 'is' || (/'s$/.test(be));
      const simple = past ? verb.past : third ? verb.s : v;
      const progressive = /'/.test(be) ? T[i].text + ' ' + verb.ing : T[i].text + ' ' + verb.ing;
      const simpleFull = /'/.test(be) ? mc(T[i].text, subj) + ' ' + simple : simple;
      push(i, j, R(
        'EN_BE_BASE_VERB',
        'Thừa “to be” hoặc thiếu -ing',
        '“be” + base verb',
        `“${beText} ${T[j].text}” sai: dùng thì tiếp diễn “${progressive}” hoặc bỏ “${beText}”: “${simpleFull}”.`,
        `“${beText} ${T[j].text}” is wrong: use “${progressive}” or drop “be”: “${simpleFull}”.`,
        [progressive, simpleFull]
      ));
    }
  });
  const NO_PASSIVE = set('happen occur exist arise emerge appear disappear die arrive remain consist belong seem last collapse rise');
  const CHANGE_VERB = set('increase decrease grow rise fall drop decline');
  const CHANGE_ADV = set('sharply significantly dramatically slightly steadily rapidly considerably substantially gradually markedly steeply');
  add(function badPassive(c) {
    const { T, n, W, isW, push } = c;
    for (let i = 0; i < n - 1; i++) {
      const be = W(i);
      if (!set('be been being am is are was were').has(be)) continue;
      let j = i + 1;
      if (!isW(j)) continue;
      const v = W(j);
      const pp = verbTag(v, 'VBN');
      if (!pp) continue;
      const base = pp.base;
      let ok = NO_PASSIVE.has(base);
      if (!ok && CHANGE_VERB.has(base)) {
        const nx = W(j + 1);
        const num = T[j + 2] && (T[j + 2].type === 'num' || /^(a|one|two|three|four|five|ten|half)$/.test(W(j + 2)));
        ok = (set('by from to').has(nx) && num) || CHANGE_ADV.has(nx);
      }
      if (!ok) continue;
      const verb = lex().verbs.get(base);
      if (!verb) continue;
      let a = i;
      let reps;
      if (be === 'be') reps = [base];
      else if (be === 'been') reps = [verb.pp];
      else if (be === 'being') reps = [verb.ing];
      else if (be === 'was' || be === 'were') reps = [verb.past];
      else reps = [verb.past, be === 'is' ? verb.s : base];
      if ((be === 'be' || be === 'been' || be === 'being') && i > 0) a = i;
      push(a, j, R(
        'EN_NO_PASSIVE',
        'Động từ này không dùng bị động',
        'Not used in the passive',
        CHANGE_VERB.has(base)
          ? `Khi nói một con số tự tăng/giảm, “${base}” là nội động từ (không có tân ngữ), nên không dùng “${T[i].text} ${T[j].text}”. Viết: “${reps[0]}”.`
          : `“${base}” là nội động từ (không có tân ngữ) nên không có dạng bị động “${T[i].text} ${T[j].text}”. Viết: “${reps[0]}”.`,
        CHANGE_VERB.has(base)
          ? `When a figure rises or falls by itself, “${base}” takes no object, so “${T[i].text} ${T[j].text}” is wrong. Write “${reps[0]}”.`
          : `“${base}” takes no object, so it has no passive “${T[i].text} ${T[j].text}”. Write “${reps[0]}”.`,
        reps.map((r) => mc(T[a].text, r))
      ));
    }
  });

  /* ======================= linking words ======================= */
  /** Does a clause (noun phrase + finite verb) start at k? Returns true for "the inflation rate rose". */
  function clauseAt(c, k) {
    const { W, isW, n } = c;
    let p = k;
    if (DET_NP.has(W(p)) || PRON.has(W(p))) {
      if (PRON.has(W(p)) && W(p) !== 'it') {
        const v = W(p + 1);
        return STOP_VERB.has(v) || MODAL.has(v) || (!!(verbTag(v, 'VBD') || verbTag(v, 'VBZ') || verbTag(v, 'VB')) && !isNoun(v));
      }
      p++;
    }
    let nouns = 0;
    while (p < n && isW(p) && p - k < 6) {
      const w = W(p);
      if (STOP_VERB.has(w) || MODAL.has(w)) return nouns > 0 && w !== 'been' && w !== 'being' && w !== 'be';
      const vd = verbTag(w, 'VBD') || verbTag(w, 'VBZ');
      if (nouns > 0 && vd && !/'s$/.test(w)) {
        const nx = W(p + 1);
        const end = nx === ',' || p + 1 >= n || c.T[p + 1].type === 'punct';
        // "rose" can only be a verb here; "involved" could also describe the noun ("the cost involved,")
        const pastOnly = verbTag(w, 'VBD') && !verbTag(w, 'VBN');
        const amount = set('by to from').has(nx) && c.T[p + 2] && c.T[p + 2].type === 'num';
        const withObject = (OBJ_START.has(nx) && nx !== 'all') || CHANGE_ADV.has(nx) || amount || nx === 'up' || nx === 'down' || nounish(nx);
        if (withObject || (end && pastOnly)) return true;
      }
      if (!(nounish(w) || isAdj(w) || c.capMid(p) || /'s$/.test(w))) return false;
      if (nounish(w) || c.capMid(p)) nouns++;
      p++;
    }
    return false;
  }
  const BAD_CAUSE = set(
    'bad poor heavy terrible severe awful crisis pandemic covid covid-19 recession war storm storms typhoon typhoons flood floods flooding earthquake accident accidents lack shortage shortages illness disease injury injuries strike strikes traffic congestion pollution corruption unemployment debt debts losses conflict outbreak delays failure problems difficulties'
  );
  add(function connectors(c) {
    const { T, n, W, isW, push } = c;
    for (let i = 0; i < n - 1; i++) {
      const w = W(i);
      let len = 0;
      let reps = null;
      let kind = '';
      if (w === 'because' && W(i + 1) === 'of') (len = 2), (reps = ['because']), (kind = 'because');
      else if (w === 'due' && W(i + 1) === 'to' && !set('is are was were be been').has(W(i - 1))) (len = 2), (reps = ['because']), (kind = 'because');
      else if (w === 'despite' && W(i + 1) !== 'of') (len = 1), (reps = ['although', 'even though']), (kind = 'despite');
      else if (w === 'in' && W(i + 1) === 'spite' && W(i + 2) === 'of') (len = 3), (reps = ['although', 'even though']), (kind = 'despite');
      if (reps && clauseAt(c, i + len)) {
        const phrase = T.slice(i, i + len).map((x) => x.text).join(' ');
        push(i, i + len - 1, R(
          'EN_PREP_CLAUSE',
          kind === 'because' ? 'Dùng “because”' : 'Dùng “although”',
          kind === 'because' ? 'Use “because”' : 'Use “although”',
          kind === 'because'
            ? `“${phrase}” đi với danh từ (because of the rain). Trước một mệnh đề có chủ ngữ và động từ, dùng “because”.`
            : `“${phrase}” đi với danh từ hoặc V-ing (despite the rain). Trước một mệnh đề có chủ ngữ và động từ, dùng “although”.`,
          kind === 'because'
            ? `“${phrase}” is followed by a noun (because of the rain). Before a clause with its own verb, use “because”.`
            : `“${phrase}” is followed by a noun or -ing (despite the rain). Before a clause with its own verb, use “although”.`,
          reps.map((r) => mc(T[i].text, r))
        ));
        continue;
      }
      if (w === 'thanks' && W(i + 1) === 'to' && W(i - 1) !== 'no') {
        let bad = '';
        for (let k = i + 2; k < Math.min(n, i + 8); k++) {
          if (!isW(k)) break;
          if (BAD_CAUSE.has(W(k))) {
            bad = T[k].text;
            break;
          }
        }
        if (bad)
          push(i, i + 1, R(
            'EN_THANKS_TO_BAD',
            'Dùng “due to”',
            'Use “due to”',
            `“thanks to” dùng cho nguyên nhân tốt. Với nguyên nhân xấu (“${bad}”), dùng “due to” hoặc “because of”.`,
            `“thanks to” is for a good cause. For a bad one (“${bad}”), use “due to” or “because of”.`,
            [mc(T[i].text, 'due to'), mc(T[i].text, 'because of')]
          ));
      }
    }
  });

  const base0 = (v) => (verbTag(v, 'VB') ? v : verbTag(v, 'VBZ') ? verbTag(v, 'VBZ').base : '');
  /* ======================= There are many factors affect… ======================= */
  const PERSON_N = set('people person man woman men women children child student students customer customers employee employees worker workers investor investors friend friends tourist tourists user users');
  add(function thereReduced(c) {
    const { T, n, W, isW, push } = c;
    for (let i = 0; i < n - 3; i++) {
      if (W(i) !== 'there' || !set('is are was were').has(W(i + 1))) continue;
      let k = i + 2;
      while (k < n && (set('many some several a an no few lots lot of other various numerous two three four five six seven eight nine ten').has(W(k)) || c.T[k].type === 'num')) k++;
      while (k < n && isAdj(W(k)) && !isNoun(W(k))) k++;
      if (!isW(k) || !isNoun(W(k))) continue;
      const h = k;
      const plural = isPlural(W(h)) || W(h) === 'people';
      const j = h + 1;
      if (!isW(j) || c.capMid(j)) continue;
      const v = W(j);
      const vt = plural ? verbTag(v, 'VB') : verbTag(v, 'VBZ');
      if (!vt || STOP_VERB.has(v) || I.NOT_VERB.has(v) || verbTag(v, 'VBD') || verbTag(v, 'VBN')) continue;
      if (isNoun(v) && !(OBJ_START.has(W(j + 1)) || W(j + 1) === 'to' || (COMMON_V.has(base0(v)) && (PREP.has(W(j + 1)) || set('abroad home hard here there').has(W(j + 1)))))) continue;
      if (isAdj(v) && !isNoun(v)) continue;
      const base = vt.base;
      const who = PERSON_N.has(W(h)) ? 'who' : 'that';
      push(h, j, R(
        'EN_THERE_RELATIVE',
        `Thiếu “${who}”`,
        `Missing “${who}”`,
        `Câu đã có động từ “${T[i + 1].text}”; động từ thứ hai “${v}” cần “${who}” (hoặc dạng V-ing) để nối vào danh từ “${T[h].text}”.`,
        `The sentence already has the verb “${T[i + 1].text}”; the second verb “${v}” needs “${who}” (or the -ing form) to join “${T[h].text}”.`,
        [T[h].text + ' ' + who + ' ' + T[j].text, T[h].text + ' ' + form(base, 'VBG')]
      ));
    }
  });

  /* ======================= parallel lists ======================= */
  add(function parallel(c) {
    const { T, n, W, isW, push } = c;
    for (let i = 3; i < n - 1; i++) {
      if (W(i) !== 'to' || !set('and or').has(W(i - 1)) || !isW(i + 1)) continue;
      const vb = verbTag(W(i + 1), 'VB');
      if (!vb || vb.base !== W(i + 1)) continue;
      // walk back over "-ing, -ing," items
      let k = i - 2;
      if (W(k) === ',') k--;
      let items = 0;
      while (k >= 0 && isW(k) && /ing$/.test(W(k)) && verbTag(W(k), 'VBG')) {
        items++;
        // skip the object of the -ing word is not supported: items must be single words
        if (W(k - 1) === ',') k -= 2;
        else break;
      }
      if (items < 2) continue;
      const ing = form(vb.base, 'VBG');
      push(i, i + 1, R(
        'EN_PARALLEL',
        'Các ý trong danh sách chưa cùng dạng',
        'Keep the list parallel',
        `Các ý trước đều ở dạng V-ing, nên ý cuối cũng dùng “${ing}”.`,
        `The other items use -ing, so the last one should be “${ing}”.`,
        [ing]
      ));
    }
  });

  /* ======================= verb patterns ======================= */
  const GERUND_AFTER = set('enjoy avoid mind finish consider keep practice practise deny risk postpone delay admit quit suggest recommend imagine');
  // "help companies facing challenges" is right (= companies that face…)
  const REL_PART = set('facing living suffering struggling seeking looking using having being experiencing needing wanting waiting coming affected');
  const HELP_NEXT = set('better harder faster more well effectively efficiently together quickly properly');
  // -ing words that also work as nouns or noun modifiers ("helps marketing teams", "helps learning")
  const NOUN_ING = set('marketing training learning teaching planning pricing housing banking accounting manufacturing shipping processing advertising engineering programming testing recruiting consulting trading printing parking meeting reading writing listening speaking cooking clothing funding building spending budgeting financing hiring onboarding tutoring nursing farming fishing mining computing networking publishing retailing catering sourcing outsourcing branding packaging lending borrowing understanding being thinking feeling healing caring boarding');
  const HELP_BEFORE = set("can could will would should may might must to i you we they also really greatly often always usually i'll we'll you'll they'll it'll");
  const CANT = set("can't cannot couldn't");
  /** "help" at i is a verb (helps/helped/helping, or bare "help" after a modal, "to" or a subject) and not "can't help". */
  const helpIsVerb = (c, i) => {
    const w = c.W(i), p = c.W(i - 1), pp = c.W(i - 2);
    if (CANT.has(p) || p === 'not' || CANT.has(pp)) return false;
    if (w === 'helps' || w === 'helped') return true;
    if (w === 'helping') return !DET_NP.has(p);
    return w === 'help' && HELP_BEFORE.has(p);
  };
  add(function verbPatterns(c) {
    const { T, n, W, isW, push } = c;
    const baseOf = (w) => {
      const x = tags(w).find((y) => y.tag !== 'VBG' || /ing$/.test(w));
      return x ? x.base : null;
    };
    for (let i = 0; i < n - 1; i++) {
      if (!isW(i)) continue;
      const w = W(i);
      const b = baseOf(w);
      // enjoy to play -> enjoy playing
      if (b && GERUND_AFTER.has(b) && W(i + 1) === 'to' && isW(i + 2) && !DET_NP.has(W(i - 1))) {
        const v = verbTag(W(i + 2), 'VB');
        if (v && v.base === W(i + 2) && !c.capMid(i + 2)) {
          const ing = form(v.base, 'VBG');
          push(i + 1, i + 2, R(
            'EN_GERUND_AFTER',
            'Dùng V-ing',
            'Use the -ing form',
            `Sau “${T[i].text}” dùng V-ing, không dùng “to + động từ”: “${T[i].text} ${ing}”.`,
            `“${b}” is followed by -ing, not “to”: “${T[i].text} ${ing}”.`,
            [ing]
          ));
          continue;
        }
      }
      // help + -ing + object -> help + verb ("Exercise helps reducing stress" -> "helps reduce")
      if (b === 'help' && isW(i + 1) && isW(i + 2) && helpIsVerb(c, i)) {
        const k = i + 1;
        const vg = /ing$/.test(W(k)) && verbTag(W(k), 'VBG');
        const nx = W(k + 1);
        if (vg && !REL_PART.has(W(k)) && !NOUN_ING.has(W(k)) && !c.capMid(k) && nx !== 'that' &&
            (OBJ_START.has(nx) || (nounish(nx) && !verbTag(nx, 'VBG')))) {
          push(k, k, R(
            'EN_HELP_ING',
            'Dùng động từ nguyên mẫu',
            'Use the base form',
            `Sau “help” dùng động từ nguyên mẫu (có hoặc không có “to”): “${T[i].text} ${vg.base}”, không dùng V-ing.`,
            `“help” takes the base form (with or without “to”): “${T[i].text} ${vg.base}”.`,
            [mc(T[k].text, vg.base), 'to ' + vg.base]
          ));
          continue;
        }
      }
      // help + object + -ing -> help + object + verb
      if (b === 'help' && isW(i + 1)) {
        let k = i + 1;
        if (OBJ_PRON[W(k)] && W(k) !== 'it') {
          // help me saving time: a personal pronoun cannot start a reduced relative clause
          const v = isW(k + 1) && /ing$/.test(W(k + 1)) && verbTag(W(k + 1), 'VBG');
          const nx = W(k + 2);
          if (v && !REL_PART.has(W(k + 1)) && !NOUN_ING.has(W(k + 1)) && nx !== 'that' && helpIsVerb(c, i)) {
            push(k + 1, k + 1, R(
              'EN_HELP_ING',
              'Dùng động từ nguyên mẫu',
              'Use the base form',
              `Cấu trúc là “help + người + động từ nguyên mẫu” (help ${W(k)} ${v.base}) hoặc “help + người + to + động từ”.`,
              `The pattern is “help someone (to) do”: help ${W(k)} ${v.base}.`,
              [mc(T[k + 1].text, v.base), 'to ' + v.base]
            ));
            continue;
          }
        }
        if (OBJ_PRON[W(k)]) k++;
        else {
          if (DET_NP.has(W(k))) k++;
          let words = 0;
          while (isW(k) && isNoun(W(k)) && !verbTag(W(k), 'VBG') && words < 3) k++, words++;
          if (!words) k = -1;
        }
        if (k > 0 && isW(k) && /ing$/.test(W(k)) && verbTag(W(k), 'VBG') && !REL_PART.has(W(k))) {
          const nx = W(k + 1);
          if (k + 1 >= n || c.T[k + 1].type === 'punct' || OBJ_START.has(nx) || HELP_NEXT.has(nx)) {
            const base = verbTag(W(k), 'VBG').base;
            push(k, k, R(
              'EN_HELP_ING',
              'Dùng động từ nguyên mẫu',
              'Use the base form',
              `Cấu trúc là “help + người + động từ nguyên mẫu” (help them ${base}) hoặc “help + người + to + động từ”.`,
              `The pattern is “help someone (to) do”: help them ${base}.`,
              [mc(T[k].text, base), 'to ' + base]
            ));
          }
        }
      }
      // be/get used to + verb -> -ing
      if (w === 'used' && W(i + 1) === 'to' && isW(i + 2)) {
        const prev = W(i - 1) === 'not' ? W(i - 2) : W(i - 1);
        const pprev = W(i - 1) === 'not' ? W(i - 3) : W(i - 2);
        const getForm = set('get gets got getting become becomes became').has(prev);
        // "They are used to make furniture" (= are used for) is right, so only I/you/we/he/she
        const bePerson = (set('am are is was were').has(prev) && set('i you we he she').has(pprev)) || set("i'm you're we're he's she's").has(prev);
        const v = verbTag(W(i + 2), 'VB');
        if ((getForm || bePerson) && v && !(isNoun(W(i + 2)) && !OBJ_START.has(W(i + 3)) && !set('up early late on in out').has(W(i + 3)))) {
          const ing = form(v.base, 'VBG');
          push(i + 2, i + 2, R(
            'EN_USED_TO_ING',
            'Dùng V-ing',
            'Use the -ing form',
            `Trong “be/get used to” (quen với), “to” là giới từ nên động từ sau nó thêm -ing: “used to ${ing}”.`,
            `In “be/get used to” (be accustomed to), “to” is a preposition, so the verb takes -ing: “used to ${ing}”.`,
            [ing]
          ));
        }
      }
      // suggest me to go -> suggest that I go
      if (b === 'suggest' && OBJ_PRON[W(i + 1)] && W(i + 1) !== 'it' && W(i + 2) === 'to' && isW(i + 3) && verbTag(W(i + 3), 'VB')) {
        const subj = OBJ_PRON[W(i + 1)];
        const verb = T[i + 3].text;
        push(i, i + 3, R(
          'EN_SUGGEST_TO',
          'Sai cấu trúc “suggest”',
          'Wrong pattern after “suggest”',
          `“suggest” không đi với “người + to V”. Dùng “suggest that + chủ ngữ + V” hoặc “suggest + V-ing”.`,
          `“suggest” does not take “someone + to do”. Use “suggest that someone do” or “suggest doing”.`,
          [T[i].text + ' that ' + subj + ' ' + verb, T[i].text + ' ' + form(verbTag(W(i + 3), 'VB').base, 'VBG')]
        ));
      }
      // explained me the procedure -> explained the procedure to me
      if (b === 'explain' && OBJ_PRON[W(i + 1)] && W(i + 1) !== 'it' && DET_NP.has(W(i + 2))) {
        let k = i + 3;
        while (isW(k) && (isAdj(W(k)) || isNoun(W(k))) && k < i + 6) k++;
        const last = k - 1;
        if (last >= i + 3 && isNoun(W(last))) {
          const np = T.slice(i + 2, last + 1).map((x) => x.text).join(' ');
          push(i, last, R(
            'EN_EXPLAIN_TO',
            'Thiếu “to”',
            'Missing “to”',
            '“explain” cần “to” trước người nghe: explain something to someone.',
            '“explain” needs “to” before the listener: explain something to someone.',
            [T[i].text + ' ' + np + ' to ' + T[i + 1].text]
          ));
        }
      }
      // facing with -> facing (but "be faced with" is right)
      if (b === 'face' && W(i + 1) === 'with') {
        const activePast = w === 'faced' && (PRON.has(W(i - 1)) || ADV_SKIP.has(W(i - 1)));
        if ((w !== 'faced' || activePast) && !DET_NP.has(W(i - 1))) {
          push(i, i + 1, R(
            'EN_FACE_WITH',
            'Bỏ “with”',
            'Drop “with”',
            '“face” là ngoại động từ: face a problem (không có “with”). Chỉ dạng bị động mới có “with”: be faced with.',
            '“face” takes a direct object: face a problem. Only the passive has “with”: be faced with.',
            [T[i].text]
          ));
        }
      }
      // invest on -> invest in
      if ((b === 'invest' || w === 'investment' || w === 'investments') && W(i + 1) === 'on' && isW(i + 2) && !set('behalf average time monday tuesday wednesday thursday friday saturday sunday').has(W(i + 2)) && !c.capMid(i + 2)) {
        push(i + 1, i + 1, R(
          'EN_INVEST_IN',
          'Dùng “in”',
          'Use “in”',
          '“invest / investment” đi với giới từ “in”: invest in real estate.',
          '“invest / investment” takes “in”: invest in real estate.',
          ['in']
        ));
      }
    }
  });

  /* ======================= -ing / -ed adjectives ======================= */
  const FEELING = {
    boring: 'bored', interesting: 'interested', exciting: 'excited', tiring: 'tired', confusing: 'confused', disappointing: 'disappointed',
    surprising: 'surprised', frightening: 'frightened', embarrassing: 'embarrassed', annoying: 'annoyed', amazing: 'amazed', satisfying: 'satisfied',
    worrying: 'worried', exhausting: 'exhausted', depressing: 'depressed', relaxing: 'relaxed', terrifying: 'terrified', shocking: 'shocked',
    frustrating: 'frustrated', overwhelming: 'overwhelmed', fascinating: 'fascinated', thrilling: 'thrilled',
  };
  const FEEL_PREP = { interested: 'in', bored: 'with of', excited: 'about by', tired: 'of', confused: 'about by', disappointed: 'with in by', surprised: 'at by', worried: 'about', satisfied: 'with', annoyed: 'with at by', frightened: 'of', embarrassed: 'about by', exhausted: 'from', depressed: 'about', frustrated: 'with by', fascinated: 'by with', shocked: 'by at' };
  const DEGREE = set('very so really too quite extremely totally rather');
  add(function feelings(c) {
    const { T, n, W, isW, push } = c;
    for (let i = 0; i < n; i++) {
      const ed = FEELING[W(i)];
      if (!ed || !isW(i)) continue;
      let k = i - 1;
      while (k >= 0 && DEGREE.has(W(k))) k--;
      const v = W(k);
      let s = k - 1;
      while (s >= 0 && ADV_SKIP.has(W(s))) s--;
      const subj = W(s);
      const person = PERSON.has(v) ? true : PRON.has(subj) && subj !== 'it';
      let hit = false;
      const nounAfter = nounish(W(i + 1)) && !PREP.has(W(i + 1));
      if (set('feel feels felt feeling get gets got getting become becomes became').has(v) && person && !nounAfter) hit = true;
      else if (set("am is are was were i'm you're we're they're he's she's").has(v) && person) {
        const preps = (FEEL_PREP[ed] || '').split(' ');
        const nx = W(i + 1);
        if (preps.includes(nx) && !set('many some several a every its').has(W(i + 2))) hit = true;
      }
      if (!hit) continue;
      push(i, i, R(
        'EN_ING_ED',
        `Dùng “${ed}”`,
        `Use “${ed}”`,
        `Tính từ đuôi -ed (“${ed}”) tả cảm xúc của người; đuôi -ing (“${T[i].text}”) tả thứ gây ra cảm xúc. “I feel ${ed}” = tôi thấy chán/thích…`,
        `-ed (“${ed}”) describes how a person feels; -ing (“${T[i].text}”) describes what causes the feeling.`,
        [mc(T[i].text, ed)]
      ));
    }
  });

  /* ======================= missing a / an ======================= */
  const ARTICLE_NOUNS = set(
    'laptop computer car bike bicycle motorbike phone smartphone camera watch umbrella ticket job house apartment flat dog cat book pen pencil bag wallet dictionary notebook tablet printer girlfriend boyfriend idea question plan doctor teacher student engineer lawyer accountant nurse girl boy man woman person friend city country place problem story film movie company decision opportunity example solution answer mistake day year week trip gift present letter email table chair desk bed'
  );
  const PROFESSION = set('doctor teacher student engineer lawyer accountant nurse manager director singer actor actress writer farmer driver pilot waiter waitress chef architect designer developer programmer businessman businesswoman worker police officer secretary scientist journalist dentist');
  const BUY_VERBS = set('buy have need want get use sell own find borrow rent order bring carry choose wear lose');
  const NOUN_END = set('yesterday today last for from at in with on to and but because when this tomorrow every so');
  const NO_ARTICLE_ADJ = set('same only other last next first best worst most main whole entire own such');
  add(function missingArticle(c) {
    const { T, n, W, isW, push } = c;
    for (let i = 0; i < n - 1; i++) {
      if (!isW(i)) continue;
      const w = W(i);
      const after = (k) => k >= n || c.T[k].type === 'punct' || NOUN_END.has(W(k));
      // "I bought laptop yesterday"
      const vb = tags(w).find((x) => x.tag !== 'VBG' && x.tag !== 'VBN') || null;
      if (vb && BUY_VERBS.has(vb.base) && !DET_NP.has(W(i - 1)) && isW(i + 1) && !c.capMid(i + 1)) {
        const nn = W(i + 1);
        if (ARTICLE_NOUNS.has(nn) && after(i + 2) && !(vb.base === 'have' && (W(i + 2) === 'to' || nn === 'day'))) {
          const a = an(T[i + 1].text);
          push(i + 1, i + 1, R(
            'EN_MISSING_ARTICLE',
            `Thiếu “${a}”`,
            `Missing “${a}”`,
            `“${T[i + 1].text}” là danh từ đếm được số ít nên cần “a/an”, “the” hoặc một từ hạn định (my, this…).`,
            `“${T[i + 1].text}” is a singular countable noun: it needs “a/an”, “the” or another determiner.`,
            [a + ' ' + T[i + 1].text, 'the ' + T[i + 1].text]
          ));
          continue;
        }
      }
      // "She is doctor", "She is very beautiful girl"
      if (set("am is are was were i'm you're we're they're he's she's it's").has(w)) {
        let k = i + 1;
        if (W(k) === 'not') k++;
        const startK = k;
        while (DEGREE.has(W(k))) k++;
        let adjs = 0;
        while (isW(k) && isAdj(W(k)) && !NO_ARTICLE_ADJ.has(W(k)) && adjs < 2 && (!isNoun(W(k)) || ARTICLE_NOUNS.has(W(k + 1)) || (isAdj(W(k + 1)) && !isNoun(W(k + 1))))) k++, adjs++;
        if (k > startK && !adjs) continue;
        const nn = W(k);
        if (!isW(k) || c.capMid(k)) continue;
        const okNoun = adjs ? ARTICLE_NOUNS.has(nn) || PROFESSION.has(nn) : PROFESSION.has(nn);
        if (!okNoun || !(after(k + 1) || W(k + 1) === 'who' || W(k + 1) === 'that')) continue;
        if (w === 'are' || w === 'were' || set("you're we're they're").has(w)) continue;
        const first = T[startK].text;
        const a = an(first);
        const span = T.slice(startK, k + 1).map((x) => x.text).join(' ');
        push(startK, k, R(
          'EN_MISSING_ARTICLE',
          `Thiếu “${a}”`,
          `Missing “${a}”`,
          `“${T[k].text}” là danh từ đếm được số ít nên cần “a/an” phía trước: “${a} ${span}”.`,
          `“${T[k].text}” is a singular countable noun, so it needs “a/an”: “${a} ${span}”.`,
          [a + ' ' + span]
        ));
      }
    }
  });

  /* ======================= comma splice ======================= */
  const REPORT = set('think thought believe guess suppose said say says know knew hope mean see reckon feel felt bet wonder agree');
  const SUBORD = set('if when while although though because since as after before unless until once whenever wherever whereas even by in on at for with without despite during to having being given upon like unlike yes no well oh please however first then so but and also however therefore moreover besides instead finally lastly secondly thirdly meanwhile otherwise anyway');
  add(function commaSplice(c) {
    const { T, n, W, isW, push } = c;
    if (T.some((x) => /^["“”]$/.test(x.text))) return;
    const first = W(0);
    // the sentence must start with its subject (not "Had the supplier…, we…" or "However, …")
    if (!isW(0) || SUBORD.has(first) || STOP_VERB.has(first) || MODAL.has(first)) return;
    if (!(PRON.has(first) || DET_NP.has(first) || nounish(first) || (E.enSpell && E.enSpell.isProper(c.T[0].text)))) return;
    for (let p = 2; p < n - 3; p++) {
      if (W(p) !== ',') continue;
      // the first part must be one plain clause with a verb
      let verb = false;
      let ok = true;
      for (let k = 0; k < p; k++) {
        const w = W(k);
        if (BOUND.has(w) || w === ',' || w === 'who' || w === 'which') ok = false;
        if (k > 0 && (STOP_VERB.has(w) || MODAL.has(w) || (verbTag(w, 'VBD') && !isNoun(w)) || (verbTag(w, 'VBZ') && !isPlural(w)))) verb = true;
      }
      if (!ok || !verb) break;
      const s = W(p + 1);
      if (!PRON.has(s) || (s === 'i' && T[p + 1].text !== 'I')) break;
      const j = c.skipAdv(p + 2);
      const v = W(j);
      if (!isW(j) || REPORT.has(v) || REPORT.has(verbTag(v, 'VBD') ? verbTag(v, 'VBD').base : '')) break;
      const finite = STOP_VERB.has(v) || MODAL.has(v) || verbTag(v, 'VBD') || verbTag(v, 'VBZ') || (verbTag(v, 'VB') && s !== 'he' && s !== 'she' && s !== 'it');
      if (!finite || j + 1 >= n || c.T[j + 1].type === 'punct') break;
      const pron = T[p + 1].text;
      push(p, p + 1, R(
        'EN_COMMA_SPLICE',
        'Hai câu nối bằng dấu phẩy',
        'Comma splice',
        'Hai mệnh đề độc lập không nối bằng dấu phẩy. Dùng dấu chấm phẩy, thêm liên từ (and, so, but) hoặc tách thành hai câu.',
        'Two full clauses cannot be joined by a comma alone. Use a semicolon, add a linking word (and, so, but) or split the sentence.',
        ['; ' + pron, ', so ' + pron, ', and ' + pron, '. ' + E.capitalize(pron)]
      ));
      break;
    }
  });

  /* ======================= small fixed mistakes ======================= */
  const DAY_WORDS = set('monday tuesday wednesday thursday friday saturday sunday week month year weekend morning afternoon evening night time semester term summer winter spring autumn');
  const DEADLINE = set('submit finish complete return deliver register apply reply respond confirm hand');
  const UNTIL_POINT = set('monday tuesday wednesday thursday friday saturday sunday tomorrow tonight noon midnight');
  const VERY_VERB = set('appreciate appreciated agree agreed admire admired respect respected thank thanked hope hoped miss missed need needed support supported value valued understand');
  const ITS_ADV = set('very so too quite really extremely absolutely not also always still');
  const ITS_AFTER = set('to that for , . ! ? than and because when if');
  const PLURAL_FIX = { datas: 'data', criterias: 'criteria', phenomenons: 'phenomena', medias: 'media', evidences: 'evidence', researchs: 'research', childrens: 'children', womens: 'women', mens: 'men', vocabularys: 'vocabulary' };
  add(function smallFixes(c) {
    const { T, n, W, isW, push } = c;
    for (let i = 0; i < n; i++) {
      if (!isW(i)) continue;
      const w = W(i);
      const nx = W(i + 1);
      // datas -> data
      if (PLURAL_FIX[w]) {
        const rep = PLURAL_FIX[w];
        push(i, i, R(
          'EN_PLURAL_FORM',
          `Dùng “${rep}”`,
          `Use “${rep}”`,
          rep === 'data' || rep === 'criteria' || rep === 'phenomena' || rep === 'media' || rep === 'children' || rep === 'women' || rep === 'men'
            ? `“${rep}” đã là dạng số nhiều, không thêm “s”.`
            : `“${rep}” là danh từ không đếm được, không thêm “s”.`,
          `“${rep}” is already plural / has no plural with “s”.`,
          [mc(T[i].text, rep)]
        ));
        continue;
      }
      // Peoples are friendly -> People
      if (w === 'peoples' && (STOP_VERB.has(nx) || MODAL.has(nx) || verbTag(nx, 'VB') || ADV_SKIP.has(nx)) && !set('indigenous native ethnic aboriginal tribal different two many all of').has(W(i - 1)) && !/'s$/.test(W(i - 1))) {
        push(i, i, R('EN_PEOPLES', 'Dùng “people”', 'Use “people”', '“people” (mọi người) đã là số nhiều; “peoples” chỉ dùng khi nói về các dân tộc.', '“people” is already plural; “peoples” means nations or ethnic groups.', [mc(T[i].text, 'people')]));
        continue;
      }
      // Mostly of / Almost of -> Most of
      if ((w === 'mostly' || w === 'almost') && nx === 'of') {
        push(i, i + 1, R('EN_MOST_OF', 'Dùng “most of”', 'Use “most of”', `“${T[i].text}” là trạng từ; để nói “phần lớn …” dùng “most of” (hoặc “almost all of”).`, `“${T[i].text}” is an adverb; say “most of” (or “almost all of”).`, [mc(T[i].text, 'most of'), mc(T[i].text, 'almost all of')]));
        continue;
      }
      // The economic of Vietnam -> economy
      if (w === 'economic' && set('the our their its this a vietnam\'s country\'s').has(W(i - 1)) && (set('of is was has grows grew will in has').has(nx) || i + 1 >= n || T[i + 1].type === 'punct')) {
        push(i, i, R('EN_ECONOMIC_ECONOMY', 'Dùng “economy”', 'Use “economy”', '“economic” là tính từ (thuộc về kinh tế); danh từ “nền kinh tế” là “economy”.', '“economic” is an adjective; the noun is “economy”.', [mc(T[i].text, 'economy')]));
        continue;
      }
      // Its important to … -> It's
      if (w === 'its' && (i === 0 || BOUND.has(W(i - 1)))) {
        let k = i + 1;
        while (ITS_ADV.has(W(k))) k++;
        const adj = W(k);
        if (isW(k) && k > i && (isAdj(adj) || verbTag(adj, 'VBN')) && !c.capMid(k) && (k + 1 >= n || ITS_AFTER.has(W(k + 1))) && !(isNoun(adj) && k === i + 1 && !ITS_AFTER.has(W(k + 1)))) {
          if (!(k === i + 1 && set('a an the not been going just also always really gonna').has(adj))) {
            push(i, i, R('EN_ITS_ITS', 'Có phải “It’s”?', 'Did you mean “It’s”?', '“its” = của nó; “it’s” = it is / it has.', '“its” is possessive; “it’s” = “it is / it has”.', [mc(T[i].text, "it's")]));
            continue;
          }
        }
      }
      // Who's book -> Whose
      if (w === "who's" && isW(i + 1) && isNoun(nx) && !c.capMid(i + 1) && !verbTag(nx, 'VBG') && !verbTag(nx, 'VBN') && !set('going that there been the a an this not here').has(nx) && !(isAdj(nx) && !lex().nouns.has(nx))) {
        push(i, i, R('EN_WHOSE', 'Dùng “whose”', 'Use “whose”', '“whose” = của ai; “who’s” = who is / who has.', '“whose” asks who owns something; “who’s” = “who is / who has”.', [mc(T[i].text, 'whose')]));
        continue;
      }
      // will effect the price -> affect
      if (w === 'effect' && set("will would can could may might must should to does did doesn't didn't don't not also").has(W(i - 1)) && OBJ_START.has(nx) && nx !== 'a' && nx !== 'an' && !set('change changes reform reforms').has(W(i + 2))) {
        push(i, i, R('EN_AFFECT_EFFECT', 'Dùng “affect”', 'Use “affect”', '“affect” là động từ (ảnh hưởng đến); “effect” là danh từ (sự ảnh hưởng, kết quả).', '“affect” is the verb; “effect” is the noun.', [mc(T[i].text, 'affect')]));
        continue;
      }
      if (w === 'effects' && (PRON.has(W(i - 1)) || (isNoun(W(i - 1)) && !DET_NP.has(W(i - 1)))) && set('the our their its his her my your people everyone us them me many most all').has(nx) && !set('side the of').has(W(i - 1))) {
        push(i, i, R('EN_AFFECT_EFFECT', 'Dùng “affects”', 'Use “affects”', '“affect” là động từ (ảnh hưởng đến); “effect” là danh từ (sự ảnh hưởng, kết quả).', '“affect” is the verb; “effect” is the noun.', [mc(T[i].text, 'affects')]));
        continue;
      }
      // born on 2004 -> born in 2004
      if (w === 'born' && (nx === 'on' || nx === 'at') && T[i + 2] && T[i + 2].type === 'num' && /^(1[89]|20)\d\d$/.test(T[i + 2].text)) {
        push(i + 1, i + 1, R('EN_IN_YEAR', 'Dùng “in”', 'Use “in”', 'Trước năm dùng “in” (born in 2004); “on” dùng cho ngày (on 5 May).', 'Use “in” with a year (born in 2004) and “on” with a date.', ['in']));
        continue;
      }
      // on next Monday -> next Monday
      if ((w === 'on' || w === 'in' || w === 'at') && (nx === 'next' || nx === 'last') && DAY_WORDS.has(W(i + 2)) && W(i + 3) !== "'s" && !/'s$/.test(W(i + 2))) {
        push(i, i + 1, R('EN_NO_PREP_NEXT', 'Bỏ giới từ', 'Drop the preposition', `Trước “${nx} …” không dùng giới từ: “${nx} ${T[i + 2].text}”.`, `No preposition before “${nx} …”: “${nx} ${T[i + 2].text}”.`, [mc(T[i].text, nx)]));
        continue;
      }
      // submit until 5 p.m. -> by
      if (w === 'until' || w === 'till') {
        let k = i - 1;
        let d = false;
        for (; k >= Math.max(0, i - 5); k--) {
          if (!isW(k)) break;
          const x = tags(W(k)).find((y) => y.tag !== 'VBG');
          if (x && DEADLINE.has(x.base)) d = true;
        }
        const nn = T[i + 1];
        if (d && nn && (nn.type === 'num' || UNTIL_POINT.has(W(i + 1)))) {
          push(i, i, R('EN_BY_DEADLINE', 'Dùng “by”', 'Use “by”', '“by + mốc thời gian” = hạn chót (nộp trước lúc đó); “until” = một việc kéo dài đến lúc đó.', '“by” gives a deadline; “until” means something continues up to that time.', [mc(T[i].text, 'by')]));
          continue;
        }
      }
      // a big potential -> significant potential
      if ((w === 'a' || w === 'an') && set('big large huge high great').has(nx) && W(i + 2) === 'potential') {
        push(i, i + 2, R('EN_POTENTIAL', 'Dùng “significant potential”', 'Use “significant potential”', '“potential” (tiềm năng) thường không đếm được: nói “significant / great potential”, không dùng “a big potential”.', '“potential” is usually uncountable: say “significant / great potential”.', [mc(T[i].text, 'significant potential'), mc(T[i].text, 'great potential')]));
        continue;
      }
      // I have 21 years old -> I am 21 years old
      if (set('have has had').has(w) && T[i + 1] && (T[i + 1].type === 'num' || /^(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(-\w+)?$/.test(nx)) && /^years?$/.test(W(i + 2)) && W(i + 3) === 'old') {
        const s = W(i - 1);
        const rep = w === 'had' ? (set('we you they').has(s) ? 'were' : 'was') : s === 'i' ? 'am' : set('we you they').has(s) || w === 'have' ? 'are' : 'is';
        push(i, i, R('EN_AGE_BE', `Dùng “${rep}”`, `Use “${rep}”`, 'Nói tuổi trong tiếng Anh dùng “to be”: I am 21 (years old), không dùng “have”.', 'English uses “be” for age: I am 21 (years old).', [mc(T[i].text, rep)]));
        continue;
      }
      // I very appreciate -> really appreciate
      if (w === 'very' && VERY_VERB.has(nx) && (PRON.has(W(i - 1)) || ADV_SKIP.has(W(i - 1)))) {
        push(i, i, R('EN_VERY_VERB', 'Dùng “really”', 'Use “really”', 'Không dùng “very” trước động từ. Dùng “really / greatly …” hoặc “… very much”.', 'Do not put “very” before a verb: use “really / greatly …” or “… very much”.', [mc(T[i].text, 'really'), mc(T[i].text, 'greatly')]));
        continue;
      }
      // In my opinion, I think …
      if (w === 'in' && nx === 'my' && W(i + 2) === 'opinion' && W(i + 3) === ',' && W(i + 4) === 'i' && W(i + 5) === 'think') {
        push(i, i + 5, R('EN_REDUNDANCY', 'Diễn đạt chưa gọn', 'Wordy', '“In my opinion” và “I think” trùng nghĩa; giữ một trong hai.', '“In my opinion” and “I think” mean the same; keep one.', [T[i].text + ' my opinion,', 'I think'], 'style'));
        continue;
      }
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);

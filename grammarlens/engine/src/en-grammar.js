/*
 * GrammarLens engine – English grammar rules.
 * Hand-written, high-precision rules for the mistakes learners make most
 * (subject–verb agreement, verb forms, a/an, countable nouns, confused words…).
 * Verb / noun / adjective forms come from a lexicon generated with lemminflect.
 */
(function (root) {
  'use strict';
  const E = (root.GLEngine = root.GLEngine || {});
  const G = (E.enGrammar = {});
  const t = (vi, en) => E.t(vi, en);
  const set = (s) => new Set(s.split(/\s+/).filter(Boolean));

  /* ======================= lexicon ======================= */
  let L = null;
  // Nouns that can follow "for you / with you" without meaning "your".
  const YOU_NOUN_OK = new Set(
    'all both guys people alone here there today tonight tomorrow yesterday now too again then once twice two three four five yourself yourselves only either each folks lot see know mean need will may can must guess think say said bet'.split(' ')
  );

  function lex() {
    if (L) return L;
    const d = E.data.en;
    const verbs = new Map();
    const forms = new Map(); // form -> [{tag, base}]
    const addForm = (f, tag, base) => {
      let a = forms.get(f);
      if (!a) forms.set(f, (a = []));
      a.push({ tag, base });
    };
    const MODALS = set('can will may must shall might ought dare need');
    for (const item of d.verbs.split(';')) {
      const [base, rest] = item.split(':');
      if (MODALS.has(base) && base !== 'need' && base !== 'dare') continue;
      const f = rest.split(',');
      const past = f[1] || base;
      // lemminflect leaves the participle out when it equals the past tense
      const v = { base, past, pp: f[2] || past, ing: f[3] || base, s: f[4] || base };
      verbs.set(base, v);
      addForm(base, 'VB', base);
      addForm(v.past, 'VBD', base);
      addForm(v.pp, 'VBN', base);
      addForm(v.ing, 'VBG', base);
      addForm(v.s, 'VBZ', base);
    }
    // be / have / do are special
    const nouns = new Map();
    const plural = new Map();
    for (const item of d.nouns.split(';')) {
      const [sg, rest] = item.split(':');
      const pl = rest.split(',')[1] || sg;
      nouns.set(sg, pl);
      if (pl !== sg) plural.set(pl, sg);
    }
    const IRREG = { person: 'people', child: 'children', man: 'men', woman: 'women', foot: 'feet', tooth: 'teeth', mouse: 'mice', goose: 'geese' };
    for (const sg in IRREG) {
      nouns.set(sg, IRREG[sg]);
      plural.set(IRREG[sg], sg);
    }
    const cmp = new Map();
    const sup = new Map();
    for (const item of d.adjs.split(';')) {
      const [base, rest] = item.split(':');
      const f = rest.split(',');
      if (f[1]) cmp.set(f[1], base);
      if (f[2]) sup.set(f[2], base);
    }
    for (const w of ['number', 'later', 'latter', 'upper', 'inner', 'outer', 'former', 'other', 'rather', 'ever', 'over', 'under', 'after', 'never', 'utter', 'bitter', 'proper', 'eager', 'sober', 'clever', 'tender', 'slender']) cmp.delete(w);
    for (const w of ['interest', 'forest', 'honest', 'modest', 'west', 'chest', 'guest', 'request', 'rest', 'test', 'best']) sup.delete(w);
    sup.set('best', 'good');
    sup.set('worst', 'bad');
    cmp.set('better', 'good');
    cmp.set('worse', 'bad');
    L = {
      verbs,
      forms,
      nouns,
      plural,
      cmp,
      sup,
      adjAdv: set(d.adjAdv),
      uncountable: set(d.uncountable),
    };
    return L;
  }

  const tags = (w) => lex().forms.get(w) || [];
  const hasTag = (w, tag) => tags(w).some((x) => x.tag === tag);
  const baseOf = (w, tag) => {
    const x = tags(w).find((y) => y.tag === tag);
    return x ? x.base : null;
  };
  const isNounPl = (w) => lex().plural.has(w);
  const isNounSg = (w) => {
    const pl = lex().nouns.get(w);
    return !!pl && pl !== w;
  };

  /* ======================= word classes ======================= */
  const SUBJ3 = set('he she it everyone everybody someone somebody nobody anyone anybody everything something nothing anything');
  const SUBJ_NON3 = set('i you we they');
  const ADV_SKIP = set('not never always often usually sometimes also really just still already even only rarely seldom ever generally actually certainly probably definitely recently normally mostly frequently hardly');
  const AUX = set(
    "do does did don't doesn't didn't will would can could shall should may might must can't cannot couldn't won't wouldn't shouldn't mustn't mightn't shan't am is are was were be been being have has had having let lets make makes made help helps see saw watch watched hear heard feel felt why how"
  );
  const CLAUSE = set('and but or so because if when while that which as since although though then where whether once unless until after before what who');
  const DO_AUX = set("do does did don't doesn't didn't");
  const SO_CLAUSE_START = set('i you he she it we they the a an my your his her its our their this that these those there people everyone');
  const MODAL = set("can could will would shall should may might must can't cannot couldn't won't wouldn't shouldn't mustn't mightn't shan't");
  const DETERMINER = set('a an the this that these those my your his her its our their some any no every each another');
  const BE = set("am is are was were be been being i'm you're we're they're he's she's it's");
  const HAVE = set("have has had having i've you've we've they've haven't hasn't hadn't");
  const FUNC_FOLLOW = set(
    "is are was were be been am has have had do does did will would can could should may might must shall and or but nor so yet that which who whom whose where when while because if than as of in on at for to from with by about into onto over under after before during since until through between among without within against near like i you he she it we they me him her us them my your his its our their this these those there here very too also not then now today yesterday tomorrow every each all some any no isn't aren't wasn't weren't don't doesn't didn't won't can't"
  );
  const NOT_VERB = set(
    'up down out off back well still even just only also too then now away over again here there once twice first last next home right left better worse like near round around through about above below inside outside alone together forward ahead apart'
  );
  // Verbs used directly after he/she/it even though they are also adjectives / adverbs.
  const MUST_VERB = set('like love need want hope live work look seem feel mind matter open close clean dry clear free warm cool slow empty');
  const SAME_PAST = set('read put cut set let hit hurt cost quit shut spread bet burst cast fit split upset beat bid broadcast forecast rid shed slit spit thrust wed wet');
  const SUBJUNCTIVE = set('suggest suggests suggested recommend recommends recommended insist insists insisted demand demands demanded require requires required important essential necessary vital request requested propose proposed urge urged crucial imperative advisable');
  const VBD_OVERRIDE = set('saw found fell');
  const TO_INF = set(
    'want wants wanted need needs needed have has had try tries tried going decide decides decided plan plans planned hope hopes hoped like likes liked love loves loved able used learn learns learned begin begins began start starts started continue continues continued agree agreed refuse refused promise promised expect expects expected seem seems seemed forget forgot remember remembered choose chose would order wish wishes wished'
  );
  const NUMBER_WORDS = set('two three four five six seven eight nine ten eleven twelve twenty thirty forty fifty hundred thousand million several many few various numerous both');
  const COUNT_NOUNS = set(
    'book cat dog place question answer picture phone class lesson page store shop team house room star park hand eye face head step plan test film game trip tour price ticket table chair desk box bag bottle cup letter email message call document file report project task meeting party gift photo video song word name number problem friend apple orange banana egg student teacher doctor country city village language subject exam year month week day hour minute second idea reason way thing'
  );
  const UNCOUNT_SG = set('information advice furniture equipment homework housework luggage baggage feedback software hardware news knowledge research evidence progress traffic machinery scenery jewelry jewellery garbage rubbish');
  const UNCOUNT_PL = {
    informations: 'information', advices: 'advice', furnitures: 'furniture', equipments: 'equipment', homeworks: 'homework',
    knowledges: 'knowledge', luggages: 'luggage', baggages: 'baggage', feedbacks: 'feedback', softwares: 'software',
    hardwares: 'hardware', sceneries: 'scenery', machineries: 'machinery', jewelries: 'jewelry', housework: null,
  };

  /* ======================= helpers ======================= */
  function ctxOf(sent, out, opts) {
    const T = sent.tokens;
    const n = T.length;
    const W = (i) => (i >= 0 && i < n ? (T[i].type === 'word' ? T[i].lower : T[i].type === 'num' ? '#' : T[i].text) : '');
    const isW = (i) => i >= 0 && i < n && T[i].type === 'word';
    const capMid = (i) => isW(i) && !T[i].sentenceStart && T[i].text[0] !== T[i].text[0].toLowerCase();
    const push = (a, b, o) => {
      out.push(
        E.match(
          Object.assign(
            {
              start: T[a].start,
              end: T[b].end,
            },
            o
          )
        )
      );
      for (let k = a; k <= b; k++) T[k].skipSpell = true;
    };
    const skipAdv = (j) => {
      while (isW(j) && ADV_SKIP.has(W(j))) j++;
      return j;
    };
    const follow = (j) => j >= n || T[j].type === 'punct' || FUNC_FOLLOW.has(W(j));
    const has = (word, before) => {
      for (let k = 0; k < (before == null ? n : before); k++) if (W(k) === word) return true;
      return false;
    };
    const anyIn = (s, before) => {
      for (let k = 0; k < before; k++) if (s.has(W(k))) return true;
      return false;
    };
    return { T, n, W, isW, capMid, push, skipAdv, follow, has, anyIn, opts };
  }
  const mc = E.matchCase;

  /* ======================= rules ======================= */
  const RULES = [];

  /* ---- a / an ---- */
  const AN_WORDS = /^(hour|honest|honor|honour|heir|herb(?!al)|unidentified|unindexed|uninterested|unimportant|uninformed|unimaginable|unintended|unimpressed|uninhabited|unintelligent|uninvited)/;
  const A_WORDS = /^(uni(?![nm])|use|usu|uti|ure|uro|eu|ewe|one\b|once|onesie|ufo|ukulele|ukrain|unanim|uranium|urin|utopia|utensil|uterus|unicorn)/;
  const LETTER_VOWEL = set('a e f h i l m n o r s x');
  // Capitalised abbreviations said as a word, not letter by letter (true = vowel sound).
  const ACRONYM_WORD = {
    nasa: false, nato: false, covid: false, unesco: false, unicef: false, fifa: false, nafta: false, sim: false, pin: false,
    ram: false, rom: false, lan: false, wan: false, gif: false, jpeg: false, gmat: false, toeic: false, toefl: false, wifi: false,
    asean: true, opec: true, aids: true, ascii: true, ielts: true, isis: true, iso: true, emi: true,
  };
  /**
   * Does the word start with a vowel sound? An all-capital word of 2–6 letters is read letter
   * by letter first ("a US company", "a URL", "an MBA", "an HR team"), even when it is also an
   * ordinary word, unless the whole sentence is written in capitals (shouting).
   */
  function vowelSound(tok, shout) {
    const w = tok.lower;
    if (tok.type === 'num') {
      if (/^8/.test(w)) return true;
      if (/^1[18](?:$|[^0-9]|[.,]\d{3})/.test(w)) return true;
      return false;
    }
    if (w in ACRONYM_WORD && E.isUpper(tok.text)) return ACRONYM_WORD[w];
    const raw = tok.text;
    if (raw.length >= 2 && raw.length <= 6 && E.isUpper(raw) && !shout) {
      return LETTER_VOWEL.has(w[0]);
    }
    if (raw.length === 1) return LETTER_VOWEL.has(w);
    if (AN_WORDS.test(w)) return true;
    if (A_WORDS.test(w)) return false;
    return /^[aeiou]/.test(w);
  }
  RULES.push(function aAn(c) {
    const { T, n, W, push } = c;
    const words = T.filter((x) => x.type === 'word' && x.text.length > 1);
    const shout = words.length >= 3 && words.every((x) => E.isUpper(x.text));
    for (let i = 0; i < n - 1; i++) {
      const w = W(i);
      if ((w !== 'a' && w !== 'an') || T[i].type !== 'word') continue;
      if (T[i].text === 'A' && !T[i].sentenceStart) continue; // "Vitamin A is…"
      const nx = T[i + 1];
      if (nx.type !== 'word' && nx.type !== 'num') continue;
      if (nx.type === 'word' && !/^[a-z]/i.test(nx.text)) continue;
      if (i + 2 < n && T[i + 2].text === '.' && nx.text.length === 1) continue; // "a. b."
      const v = vowelSound(nx, shout);
      if (w === 'a' && v)
        push(i, i, {
          id: 'EN_A_VS_AN',
          type: 'grammar',
          short: t('Dùng “an”', 'Use “an”'),
          message: t(`Trước từ bắt đầu bằng nguyên âm (“${nx.text}”), dùng “an” thay cho “a”.`, `Use “an” before a vowel sound (“${nx.text}”).`),
          replacements: [mc(T[i].text, 'an')],
        });
      else if (w === 'an' && !v)
        push(i, i, {
          id: 'EN_A_VS_AN',
          type: 'grammar',
          short: t('Dùng “a”', 'Use “a”'),
          message: t(`Trước từ bắt đầu bằng phụ âm (“${nx.text}”), dùng “a” thay cho “an”.`, `Use “a” before a consonant sound (“${nx.text}”).`),
          replacements: [mc(T[i].text, 'a')],
        });
    }
  });

  /* ---- subject–verb agreement: he/she/it + base verb ---- */
  function thirdPerson(base) {
    const v = lex().verbs.get(base);
    return v ? v.s : null;
  }
  RULES.push(function sva3(c) {
    const { T, n, W, isW, push, skipAdv, anyIn } = c;
    for (let i = 0; i < n - 1; i++) {
      const s = W(i);
      if (!SUBJ3.has(s) || !isW(i)) continue;
      const p = W(i - 1);
      if (AUX.has(p)) continue;
      if (s === 'it' && i > 0 && !(CLAUSE.has(p) || T[i - 1].type === 'punct')) continue;
      if (p === 'that' && anyIn(SUBJUNCTIVE, i)) continue;
      if ((p === 'if' || p === 'though' || p === 'wish') && i + 1 < n) {
        /* subjunctive "if he were" handled in be-rule */
      }
      const j = skipAdv(i + 1);
      if (!isW(j) || c.capMid(j)) continue;
      const v = W(j);
      let rep = null;
      if (v === 'have') rep = 'has';
      else if (v === 'do' && W(j + 1) !== 'n') rep = 'does';
      else if (v === "don't") rep = "doesn't";
      else if (v === "haven't") rep = "hasn't";
      else if (v === 'are' || v === 'am') rep = 'is';
      else if (v === "aren't") rep = "isn't";
      else if (v === 'were' || v === "weren't") {
        if (anyIn(set('if wish though unless suppose imagine'), i) || p === 'as') continue;
        rep = v === 'were' ? 'was' : "wasn't";
      } else {
        if (!hasTag(v, 'VB') || NOT_VERB.has(v) || SAME_PAST.has(v)) continue;
        if (lex().adjAdv.has(v) && !MUST_VERB.has(v)) continue;
        if (isNounPl(v) || hasTag(v, 'VBD') || hasTag(v, 'VBN')) {
          if (!MUST_VERB.has(v)) continue;
        }
        // "he cook" – but not "he cooks": v must not already be 3rd person
        const s3 = thirdPerson(v);
        if (!s3 || s3 === v) continue;
        // a following noun-like "to" is fine ("he need to…" is still wrong)
        rep = s3;
      }
      push(j, j, {
        id: 'EN_SVA_3SG',
        type: 'grammar',
        short: t('Sai hòa hợp chủ – vị', 'Subject–verb agreement'),
        message: t(
          `Chủ ngữ “${T[i].text}” là ngôi thứ ba số ít nên động từ phải chia: “${rep}”.`,
          `With the subject “${T[i].text}”, the verb should be “${rep}”.`
        ),
        replacements: [mc(T[j].text, rep)],
      });
    }
  });

  /* ---- I/you/we/they + verb-s, be forms ---- */
  RULES.push(function svaNon3(c) {
    const { T, n, W, isW, push, skipAdv, anyIn } = c;
    for (let i = 0; i < n - 1; i++) {
      const s = W(i);
      if (!isW(i)) continue;
      const p = W(i - 1);
      if (AUX.has(p) && p !== 'why' && p !== 'how') continue;
      const j = skipAdv(i + 1);
      if (!isW(j)) continue;
      const v = W(j);
      let rep = null;
      if (SUBJ_NON3.has(s)) {
        if (s === 'i' && T[i].text !== 'I' && T[i].text !== 'i') continue;
        if (v === 'is') rep = s === 'i' ? 'am' : 'are';
        else if (v === "isn't") rep = s === 'i' ? "am not" : "aren't";
        else if (v === 'am' && s !== 'i') rep = 'are';
        else if (v === 'are' && s === 'i') rep = 'am';
        else if (v === 'was' && s !== 'i') rep = 'were';
        else if (v === "wasn't" && s !== 'i') rep = "weren't";
        else if (v === 'were' && s === 'i') {
          if (anyIn(set('if wish though unless suppose imagine'), i) || p === 'as') continue;
          rep = 'was';
        } else if (v === 'has') rep = 'have';
        else if (v === "hasn't") rep = "haven't";
        else if (v === 'does' && !/^(it|that|this)$/.test(W(j + 1))) rep = 'do';
        else if (v === "doesn't") rep = "don't";
        else if (hasTag(v, 'VBZ') && !hasTag(v, 'VB') && v !== 'is' && v !== 'was') {
          if ((s === 'we' || s === 'you') && isNounPl(v)) continue;
          if (NOT_VERB.has(v)) continue;
          rep = baseOf(v, 'VBZ');
        }
      } else if (set('people children men women police').has(s) && !c.capMid(i)) {
        if (v === 'is') rep = 'are';
        else if (v === 'was') rep = 'were';
        else if (v === 'has') rep = 'have';
        else if (v === "doesn't") rep = "don't";
        else if (v === "isn't") rep = "aren't";
        else if (v === "wasn't") rep = "weren't";
        if (rep && (W(i - 1) === 'of' || W(i - 1) === "'s")) rep = null; // "a group of people is"
      } else if (set('everyone everybody someone somebody nobody anyone anybody each').has(s)) {
        if (v === 'are') rep = 'is';
        else if (v === 'were') rep = 'was';
        else if (v === 'have' && W(j + 1) !== 'to') rep = 'has';
        else if (v === "don't") rep = "doesn't";
        else if (v === "aren't") rep = "isn't";
        else if (v === "haven't") rep = "hasn't";
        if (s === 'each' && i + 1 < n && j !== i + 1) rep = null;
        if (s === 'each' && W(i + 1) === 'of') rep = null;
      } else if (s === 'this' && T[i].type === 'word') {
        if (v === 'are' && j === i + 1) rep = 'is';
        else if (v === 'were' && j === i + 1) rep = 'was';
        if (rep) {
          push(i, j, {
            id: 'EN_THIS_ARE',
            type: 'grammar',
            short: t('Sai số ít/số nhiều', 'Singular/plural'),
            message: t('“this” là số ít; dùng “this is” hoặc “these are”.', '“this” is singular: use “this is” or “these are”.'),
            replacements: [mc(T[i].text, 'this') + ' ' + rep, mc(T[i].text, 'these') + ' ' + v],
          });
          continue;
        }
      } else if ((s === 'these' || s === 'those') && j === i + 1) {
        if (v === 'is' || v === 'was') {
          rep = v === 'is' ? 'are' : 'were';
          push(i, j, {
            id: 'EN_THESE_IS',
            type: 'grammar',
            short: t('Sai số ít/số nhiều', 'Singular/plural'),
            message: t(`“${s}” là số nhiều; dùng “${s} ${rep}”.`, `“${s}” is plural: use “${s} ${rep}”.`),
            replacements: [mc(T[i].text, s) + ' ' + rep, mc(T[i].text, s === 'these' ? 'this' : 'that') + ' ' + v],
          });
          continue;
        }
      } else if (s === 'news' && W(i - 1) === 'the' && (v === 'are' || v === 'were')) {
        rep = v === 'are' ? 'is' : 'was';
      }
      if (!rep) continue;
      push(j, j, {
        id: 'EN_SVA_AGREEMENT',
        type: 'grammar',
        short: t('Sai hòa hợp chủ – vị', 'Subject–verb agreement'),
        message: t(`Động từ không hợp với chủ ngữ “${T[i].text}”. Nên dùng “${rep}”.`, `The verb does not agree with “${T[i].text}”. Use “${rep}”.`),
        replacements: [mc(T[j].text, rep)],
      });
    }
  });

  /* ---- verb form after do / modal / to ---- */
  function wrongFormAfterAux(v, strict) {
    // returns the base form when v is clearly not a bare infinitive
    if (NOT_VERB.has(v) || lex().adjAdv.has(v)) return null;
    const tg = tags(v);
    if (!tg.length) return null;
    const hasVB = tg.some((x) => x.tag === 'VB');
    if (hasVB && !VBD_OVERRIDE.has(v)) return null;
    for (const want of ['VBZ', 'VBD', 'VBN', 'VBG']) {
      const x = tg.find((y) => y.tag === want);
      if (!x) continue;
      if (want === 'VBZ' && strict && isNounPl(v)) return null;
      if (want === 'VBN' && !tg.some((y) => y.tag === 'VBD')) {
        // pure participle after modal: "can done" -> "do"
        return x.base;
      }
      if (want === 'VBG' && strict) return null;
      return x.base;
    }
    return null;
  }
  RULES.push(function auxForm(c) {
    const { T, n, W, isW, push, skipAdv } = c;
    for (let i = 0; i < n - 1; i++) {
      const a = W(i);
      if (!isW(i)) continue;
      const isDo = DO_AUX.has(a);
      const isModal = MODAL.has(a);
      if (!isDo && !isModal) continue;
      if (isModal && (a === 'can' || a === 'will' || a === 'must' || a === 'might') && DETERMINER.has(W(i - 1))) continue;
      if (c.capMid(i)) continue; // "Will", "May" as names
      let j = skipAdv(i + 1);
      // question: "did you went", "can she goes"
      if (set('i you he she it we they').has(W(j)) && isW(j + 1)) j = skipAdv(j + 1);
      if (!isW(j) || c.capMid(j)) continue;
      const v = W(j);
      if (v === 'be' || v === 'have' || BE.has(v) || HAVE.has(v)) {
        if (isDo && (v === 'is' || v === 'are' || v === 'am' || v === 'was' || v === 'were')) {
          /* "do you are" – rare, ignore */
        }
        if (v !== 'has' && v !== 'had' && v !== 'is' && v !== 'was' && v !== 'are' && v !== 'were' && v !== 'am') continue;
      }
      if (isDo && a === 'do' && j === i + 1 && hasTag(v, 'VBG')) continue; // "I do running"
      let base = null;
      if (v === 'has' || v === 'had') base = 'have';
      else if (v === 'is' || v === 'was' || v === 'are' || v === 'were' || v === 'am') base = 'be';
      else base = wrongFormAfterAux(v, false);
      if (!base) continue;
      if (v === 'had' && isModal) continue; // "would had" – leave to perfect rule
      const ving = hasTag(v, 'VBG');
      push(j, j, {
        id: isDo ? 'EN_DO_VERB_FORM' : 'EN_MODAL_VERB_FORM',
        type: 'grammar',
        short: t('Dùng động từ nguyên mẫu', 'Use the base form'),
        message: isDo
          ? t(`Sau “${T[i].text}”, động từ ở dạng nguyên mẫu: “${base}”.`, `After “${T[i].text}”, use the base form “${base}”.`)
          : t(`Sau động từ khuyết thiếu “${T[i].text}”, dùng động từ nguyên mẫu: “${base}”.`, `After the modal “${T[i].text}”, use the base form “${base}”.`),
        replacements: ving && isModal ? [base, 'be ' + v] : [mc(T[j].text, base)],
      });
    }
    // to + went / goes (only after verbs that take a to-infinitive)
    for (let i = 0; i < n - 1; i++) {
      if (W(i) !== 'to' || !isW(i + 1) || !TO_INF.has(W(i - 1))) continue;
      const v = W(i + 1);
      if (c.capMid(i + 1)) continue;
      const tg = tags(v);
      if (!tg.length || tg.some((x) => x.tag === 'VB') || lex().adjAdv.has(v) || lex().nouns.has(v) || isNounPl(v)) continue;
      const z = tg.find((x) => x.tag === 'VBZ') || tg.find((x) => x.tag === 'VBD' && !tg.some((y) => y.tag === 'VBN'));
      if (!z) continue;
      push(i + 1, i + 1, {
        id: 'EN_TO_VERB_FORM',
        type: 'grammar',
        short: t('Dùng động từ nguyên mẫu', 'Use the base form'),
        message: t(`Sau “to”, động từ ở dạng nguyên mẫu: “${z.base}”.`, `After “to”, use the base form “${z.base}”.`),
        replacements: [z.base],
      });
    }
  });

  /* ---- perfect & passive need the past participle ---- */
  const PERFECT_BASE = set('go eat see write take give speak choose forget know begin grow steal wake swim sing ride rise freeze bite hide shake throw wear forgive fall be do');
  const INTRANSITIVE_PAST = set('went came became ran arose fell');
  RULES.push(function participle(c) {
    const { T, n, W, isW, push, skipAdv } = c;
    for (let i = 0; i < n - 1; i++) {
      const a = W(i);
      if (!isW(i)) continue;
      const perfect = HAVE.has(a);
      const passive = BE.has(a) && !/'s$/.test(a);
      if (!perfect && !passive) continue;
      const j = skipAdv(i + 1);
      if (!isW(j) || c.capMid(j)) continue;
      const v = W(j);
      const tg = tags(v);
      const lx = lex();
      let base = null;
      const vbd = tg.find((x) => x.tag === 'VBD');
      if (vbd && !tg.some((x) => x.tag === 'VBN') && (!tg.some((x) => x.tag === 'VB') || VBD_OVERRIDE.has(v))) {
        if (!lx.adjAdv.has(v) && !lx.nouns.has(v)) base = vbd.base;
      }
      if (!base && perfect && a !== 'having' && PERFECT_BASE.has(v) && j === i + 1) base = v;
      if (!base) continue;
      const verb = lx.verbs.get(base);
      if (!verb || verb.pp === v) continue;
      if (passive && INTRANSITIVE_PAST.has(v)) {
        push(i, j, {
          id: 'EN_BE_PAST',
          type: 'grammar',
          short: t('Thừa động từ “to be”', 'Extra “be”'),
          message: t(
            `“${T[i].text} ${T[j].text}” sai: dùng thì quá khứ đơn “${T[j].text}” (bỏ “${T[i].text}”).`,
            `“${T[i].text} ${T[j].text}” is wrong: use the simple past “${T[j].text}”.`
          ),
          replacements: [T[j].text, T[i].text + ' ' + verb.pp],
        });
        continue;
      }
      push(j, j, {
        id: perfect ? 'EN_PERFECT_PARTICIPLE' : 'EN_PASSIVE_PARTICIPLE',
        type: 'grammar',
        short: t('Dùng quá khứ phân từ (V3)', 'Use the past participle'),
        message: perfect
          ? t(`Sau “${T[i].text}” (thì hoàn thành), dùng quá khứ phân từ: “${verb.pp}”.`, `After “${T[i].text}” (perfect tense), use the past participle “${verb.pp}”.`)
          : t(`Câu bị động cần quá khứ phân từ: “${verb.pp}”.`, `The passive needs the past participle “${verb.pp}”.`),
        replacements: [mc(T[j].text, verb.pp)],
      });
    }
  });

  /* ---- could of -> could have ---- */
  RULES.push(function modalOf(c) {
    const { T, n, W, push } = c;
    for (let i = 0; i < n - 1; i++) {
      if (set('could would should must might may').has(W(i)) && W(i + 1) === 'of')
        push(i + 1, i + 1, {
          id: 'EN_MODAL_OF',
          type: 'grammar',
          short: t('Dùng “have”', 'Use “have”'),
          message: t(`“${T[i].text} of” là lỗi do phát âm; viết đúng là “${T[i].text} have”.`, `Write “${T[i].text} have”, not “${T[i].text} of”.`),
          replacements: ['have'],
        });
    }
  });

  /* ---- more better / most biggest ---- */
  RULES.push(function doubleComparative(c) {
    const { T, n, W, isW, push } = c;
    for (let i = 0; i < n - 1; i++) {
      const m = W(i);
      if ((m !== 'more' && m !== 'most') || !isW(i + 1)) continue;
      const a = W(i + 1);
      const lx = lex();
      const isCmp = m === 'more' && lx.cmp.has(a);
      const isSup = m === 'most' && lx.sup.has(a);
      if (!isCmp && !isSup) continue;
      if (lx.nouns.has(a) && !lx.adjAdv.has(a)) continue;
      push(i, i + 1, {
        id: 'EN_DOUBLE_COMPARATIVE',
        type: 'grammar',
        short: t('So sánh kép', 'Double comparison'),
        message: t(
          `“${T[i + 1].text}” đã là dạng so sánh, không cần thêm “${T[i].text}”.`,
          `“${T[i + 1].text}” is already a comparative/superlative; drop “${T[i].text}”.`
        ),
        replacements: [mc(T[i].text, a)],
      });
    }
  });

  /* ---- uncountable nouns ---- */
  RULES.push(function uncountable(c) {
    const { T, n, W, isW, push, follow } = c;
    for (let i = 0; i < n; i++) {
      const w = W(i);
      if (!isW(i)) continue;
      if (UNCOUNT_PL[w]) {
        push(i, i, {
          id: 'EN_UNCOUNTABLE_PLURAL',
          type: 'grammar',
          short: t('Danh từ không đếm được', 'Uncountable noun'),
          message: t(`“${UNCOUNT_PL[w]}” là danh từ không đếm được, không có dạng số nhiều.`, `“${UNCOUNT_PL[w]}” is uncountable and has no plural.`),
          replacements: [mc(T[i].text, UNCOUNT_PL[w])],
        });
        continue;
      }
      // a/an + uncountable
      if ((w === 'a' || w === 'an') && isW(i + 1) && UNCOUNT_SG.has(W(i + 1)) && W(i + 1) !== 'knowledge' && follow(i + 2)) {
        const nn = T[i + 1].text;
        push(i, i + 1, {
          id: 'EN_A_UNCOUNTABLE',
          type: 'grammar',
          short: t('Danh từ không đếm được', 'Uncountable noun'),
          message: t(`“${nn}” không đếm được nên không dùng với “${T[i].text}”.`, `“${nn}” is uncountable: do not use “${T[i].text}”.`),
          replacements: [mc(T[i].text, nn), mc(T[i].text, 'a piece of ' + nn), mc(T[i].text, 'some ' + nn)],
        });
      }
      // many + uncountable
      if (w === 'many' && isW(i + 1) && UNCOUNT_SG.has(W(i + 1))) {
        push(i, i, {
          id: 'EN_MANY_UNCOUNTABLE',
          type: 'grammar',
          short: t('Dùng “much”', 'Use “much”'),
          message: t(`“${T[i + 1].text}” không đếm được: dùng “much” (hoặc “a lot of”).`, `“${T[i + 1].text}” is uncountable: use “much” or “a lot of”.`),
          replacements: [mc(T[i].text, 'much'), mc(T[i].text, 'a lot of')],
        });
      }
      // much + plural
      if (w === 'much' && isW(i + 1)) {
        const nx = W(i + 1);
        if ((nx === 'people' || nx === 'children' || (isNounPl(nx) && !hasTag(nx, 'VBZ'))) && !lex().adjAdv.has(nx)) {
          push(i, i, {
            id: 'EN_MUCH_PLURAL',
            type: 'grammar',
            short: t('Dùng “many”', 'Use “many”'),
            message: t(`Với danh từ đếm được số nhiều (“${T[i + 1].text}”), dùng “many”.`, `Use “many” with plural nouns like “${T[i + 1].text}”.`),
            replacements: [mc(T[i].text, 'many')],
          });
        }
      }
      if (w === 'less' && c.opts.picky && isW(i + 1)) {
        const nx = W(i + 1);
        if (nx === 'people' || (isNounPl(nx) && !hasTag(nx, 'VBZ') && !lex().adjAdv.has(nx))) {
          push(i, i, {
            id: 'EN_LESS_FEWER',
            type: 'style',
            short: t('Dùng “fewer”', 'Use “fewer”'),
            message: t('Với danh từ đếm được, văn viết chuẩn dùng “fewer”.', 'With countable nouns, formal English uses “fewer”.'),
            replacements: [mc(T[i].text, 'fewer')],
          });
        }
      }
    }
  });

  /* ---- determiners + singular/plural nouns ---- */
  function countableSg(w) {
    const lx = lex();
    if (/ing$/.test(w) && hasTag(w, 'VBG')) return false;
    if (!isNounSg(w) || UNCOUNT_SG.has(w) || lx.uncountable.has(w)) return false;
    if (COUNT_NOUNS.has(w)) return true;
    if (lx.adjAdv.has(w) || hasTag(w, 'VB') || hasTag(w, 'VBD') || hasTag(w, 'VBN') || NOT_VERB.has(w)) return false;
    return true;
  }
  function pluralOnly(w) {
    const lx = lex();
    if (!isNounPl(w) || isNounSg(w) || lx.adjAdv.has(w)) return false;
    if (/(ss|us|is|ics|news|ies?s)$/.test(w) && !lx.plural.has(w)) return false;
    return true;
  }
  RULES.push(function nounNumber(c) {
    const { T, n, W, isW, push, follow } = c;
    const lx = lex();
    for (let i = 0; i < n - 1; i++) {
      const d = W(i);
      if (!isW(i) && T[i].type !== 'num') continue;
      const j = i + 1;
      if (!isW(j) || c.capMid(j)) continue;
      const w = W(j);
      // a/one/each/every + plural
      if (set('a an one each every another either neither').has(d) && isW(i)) {
        if (!pluralOnly(w) || hasTag(w, 'VBZ') && set('a an one').has(d)) continue;
        if (set('a an one').has(d) && !follow(j + 1)) continue;
        if (d === 'one' && W(j + 1) === 'of') continue;
        const sg = lx.plural.get(w);
        push(j, j, {
          id: 'EN_SINGULAR_AFTER_DET',
          type: 'grammar',
          short: t('Cần danh từ số ít', 'Singular noun needed'),
          message: t(`Sau “${T[i].text}” cần danh từ số ít: “${sg}”.`, `After “${T[i].text}”, use the singular “${sg}”.`),
          replacements: [mc(T[j].text, sg)],
        });
        continue;
      }
      // this + plural
      if (d === 'this' && isW(i) && (w === 'people' || w === 'children' || (pluralOnly(w) && !hasTag(w, 'VBZ')))) {
        push(i, i, {
          id: 'EN_THIS_PLURAL',
          type: 'grammar',
          short: t('Dùng “these”', 'Use “these”'),
          message: t(`“${T[j].text}” là số nhiều: dùng “these”.`, `“${T[j].text}” is plural: use “these”.`),
          replacements: [mc(T[i].text, 'these')],
        });
        continue;
      }
      // these/those kind of
      if ((d === 'these' || d === 'those') && set('kind sort type').has(w) && W(j + 1) === 'of') {
        push(i, j, {
          id: 'EN_THESE_KIND_OF',
          type: 'grammar',
          short: t('Sai số ít/số nhiều', 'Singular/plural'),
          message: t(`Dùng “${d === 'these' ? 'this' : 'that'} ${w} of” hoặc “${d} ${w}s of”.`, `Use “${d === 'these' ? 'this' : 'that'} ${w} of” or “${d} ${w}s of”.`),
          replacements: [mc(T[i].text, (d === 'these' ? 'this' : 'that') + ' ' + w), mc(T[i].text, d + ' ' + w + 's')],
        });
        continue;
      }
      // many/two/these + singular
      const plDet = (isW(i) && (NUMBER_WORDS.has(d) || d === 'these' || d === 'those')) || (T[i].type === 'num' && /^\d+$/.test(T[i].text) && T[i].text !== '1' && !/^0/.test(T[i].text));
      if (plDet && countableSg(w) && follow(j + 1) && W(j + 1) !== "'s") {
        if (d === 'few' && W(i - 1) === 'a' && false) continue;
        if (T[i].type === 'num' && (W(i - 1) === 'page' || W(i - 1) === 'chapter' || W(i - 1) === 'room' || W(i - 1) === 'grade' || W(i - 1) === 'level')) continue;
        if (W(j + 1) === '-' || W(i + 2) === '%') continue;
        const pl = lx.nouns.get(w);
        push(j, j, {
          id: 'EN_PLURAL_AFTER_DET',
          type: 'grammar',
          short: t('Cần danh từ số nhiều', 'Plural noun needed'),
          message: t(`Sau “${T[i].text}” cần danh từ số nhiều: “${pl}”.`, `After “${T[i].text}”, use the plural “${pl}”.`),
          replacements: [mc(T[j].text, pl)],
        });
      }
    }
    // one of the best student
    for (let i = 0; i < n - 3; i++) {
      if (W(i) !== 'one' || W(i + 1) !== 'of') continue;
      if (!set('the my your his her our their these those its').has(W(i + 2))) continue;
      let j = i + 3;
      let k = 0;
      while (k < 2 && isW(j) && (lx.adjAdv.has(W(j)) || lx.sup.has(W(j)) || W(j) === 'most') && !isNounSg(W(j))) {
        j++;
        k++;
      }
      if (!isW(j)) continue;
      const w = W(j);
      if (!countableSg(w) || !(follow(j + 1) || hasTag(W(j + 1), 'VBZ'))) continue;
      push(j, j, {
        id: 'EN_ONE_OF_PLURAL',
        type: 'grammar',
        short: t('Cần danh từ số nhiều', 'Plural noun needed'),
        message: t(`Sau “one of the …” danh từ phải ở số nhiều: “${lx.nouns.get(w)}”.`, `After “one of the …”, use the plural “${lx.nouns.get(w)}”.`),
        replacements: [mc(T[j].text, lx.nouns.get(w))],
      });
    }
  });

  /* ---- learner patterns (common for Vietnamese speakers) ---- */
  RULES.push(function learner(c) {
    const { T, n, W, isW, push, has } = c;
    const lx = lex();
    for (let i = 0; i < n; i++) {
      const w = W(i);
      if (!isW(i)) continue;
      // there have / there has + noun phrase  ->  there are / there is
      if (w === 'there' && (W(i + 1) === 'have' || W(i + 1) === 'has' || W(i + 1) === 'had')) {
        const nx = W(i + 2);
        if (set('a an many some no lots several much few one two three four five six seven eight nine ten #').has(nx) || (isW(i + 2) && (isNounPl(nx) || countableSg(nx)))) {
          const h = W(i + 1);
          const rep = h === 'had' ? (set('a an one much').has(nx) ? 'was' : 'were') : set('a an one much').has(nx) || h === 'has' ? 'is' : 'are';
          push(i, i + 1, {
            id: 'EN_THERE_HAVE',
            type: 'grammar',
            short: t('Dùng “there is/are”', 'Use “there is/are”'),
            message: t(`Để nói “có …” dùng “there is / there are”, không dùng “there ${h}”.`, `To say something exists, use “there is/are”, not “there ${h}”.`),
            replacements: [mc(T[i].text, 'there ' + rep)],
          });
        }
      }
      // I am agree
      if ((w === 'agree' || w === 'disagree') && i > 0) {
        const b = W(i - 1);
        if (set('am is are was were').has(b)) {
          push(i - 1, i, {
            id: 'EN_BE_AGREE',
            type: 'grammar',
            short: t('Bỏ “to be”', 'Drop “be”'),
            message: t(`“${w}” là động từ, không đi với “${T[i - 1].text}”.`, `“${w}” is a verb; do not use it with “${T[i - 1].text}”.`),
            replacements: [b === 'was' || b === 'were' ? w + 'd' : b === 'is' ? w + 's' : w],
          });
        } else if (/^(i'm|we're|you're|they're|he's|she's)$/.test(b)) {
          const subj = T[i - 1].text.split(/['’]/)[0];
          push(i - 1, i, {
            id: 'EN_BE_AGREE',
            type: 'grammar',
            short: t('Bỏ “to be”', 'Drop “be”'),
            message: t(`“${w}” là động từ, không đi với “to be”.`, `“${w}” is a verb; do not use it with “be”.`),
            replacements: [subj + ' ' + (/^(he|she)$/i.test(subj) ? w + 's' : w)],
          });
        }
      }
      // I very like
      if (w === 'very' && set('i you we they he she').has(W(i - 1)) && set('like likes liked love loves loved enjoy enjoys enjoyed want wants wanted hate hates prefer prefers').has(W(i + 1))) {
        push(i, i, {
          id: 'EN_VERY_VERB',
          type: 'grammar',
          short: t('Dùng “really”', 'Use “really”'),
          message: t('Không dùng “very” trước động từ. Dùng “really …” hoặc “… very much”.', 'Do not put “very” before a verb: use “really …” or “… very much”.'),
          replacements: [mc(T[i].text, 'really')],
        });
      }
      // make/let somebody to do
      if (set('make makes made making let lets letting').has(w) && set('me you him her us them it everyone people').has(W(i + 1)) && W(i + 2) === 'to' && isW(i + 3) && hasTag(W(i + 3), 'VB')) {
        if (!(w === 'made' && BE.has(W(i - 1)))) {
          push(i + 2, i + 3, {
            id: 'EN_MAKE_TO',
            type: 'grammar',
            short: t('Bỏ “to”', 'Drop “to”'),
            message: t(`Sau “${T[i].text} + tân ngữ”, động từ không có “to”.`, `After “${T[i].text} + object”, use the verb without “to”.`),
            replacements: [T[i + 3].text],
          });
        }
      }
      // since + duration -> for
      if (w === 'since' && (T[i + 1] && (T[i + 1].type === 'num' || set('a an one two three four five six seven eight nine ten several many few').has(W(i + 1)))) && /^(years?|months?|weeks?|days?|hours?|minutes?|decades?|centuries|century)$/.test(W(i + 2))) {
        push(i, i, {
          id: 'EN_SINCE_FOR',
          type: 'grammar',
          short: t('Dùng “for”', 'Use “for”'),
          message: t('Với một khoảng thời gian (3 years, two months…) dùng “for”; “since” đi với mốc thời gian (since 2020).', 'Use “for” with a length of time; “since” goes with a point in time (since 2020).'),
          replacements: [mc(T[i].text, 'for')],
        });
      }
      // be suppose to / be use to
      if ((w === 'suppose' || w === 'use') && W(i + 1) === 'to' && (BE.has(W(i - 1)) || set("get got gets getting isn't aren't wasn't weren't").has(W(i - 1)))) {
        push(i, i, {
          id: 'EN_SUPPOSED_TO',
          type: 'grammar',
          short: t(`Dùng “${w}d to”`, `Use “${w}d to”`),
          message: t(`Cấu trúc đúng là “be ${w}d to”.`, `The correct phrase is “be ${w}d to”.`),
          replacements: [w + 'd'],
        });
      }
      // how it looks like -> what it looks like
      if (w === 'how' && set('it he she they this that you i we').has(W(i + 1)) && /^(look|looks|looked)$/.test(W(i + 2)) && W(i + 3) === 'like') {
        push(i, i, {
          id: 'EN_HOW_LOOKS_LIKE',
          type: 'grammar',
          short: t('Dùng “what … like”', 'Use “what … like”'),
          message: t('Nói “what it looks like” hoặc “how it looks”, không nói “how it looks like”.', 'Say “what it looks like” or “how it looks”, not “how it looks like”.'),
          replacements: [mc(T[i].text, 'what')],
        });
      }
      // listen music
      if (/^(listen|listens|listened|listening)$/.test(w) && set('music me him her them us it the my your his this that').has(W(i + 1))) {
        push(i, i, {
          id: 'EN_LISTEN_TO',
          type: 'grammar',
          short: t('Thiếu “to”', 'Missing “to”'),
          message: t('“listen” cần giới từ “to”: listen to music.', '“listen” needs “to”: listen to music.'),
          replacements: [T[i].text + ' to'],
        });
      }
      // can able to
      if ((w === 'can' || w === 'could') && W(i + 1) === 'able' && W(i + 2) === 'to') {
        push(i, i + 1, {
          id: 'EN_CAN_ABLE',
          type: 'grammar',
          short: t('Thừa từ', 'Redundant word'),
          message: t('Dùng “can” hoặc “be able to”, không dùng cả hai.', 'Use either “can” or “be able to”, not both.'),
          replacements: [T[i].text, w === 'can' ? 'am able' : 'was able', w === 'can' ? 'are able' : 'were able'],
        });
      }
    }
    // Although …, but … / Because …, so …
    const first = W(0) === '"' ? 1 : 0;
    const lead = W(first);
    const pair = lead === 'although' || lead === 'though' ? 'but' : lead === 'because' ? 'so' : lead === 'even' && W(first + 1) === 'though' ? 'but' : null;
    if (pair) {
      // Only the clause right after "although/because …" matters: look at the first comma
      // (or a "but/so" before any comma). A later ", but" starts a new clause and is fine:
      // "Although it rained, we went out, but we got wet."
      const msg = {
        id: pair === 'but' ? 'EN_ALTHOUGH_BUT' : 'EN_BECAUSE_SO',
        type: 'grammar',
        short: t(`Bỏ “${pair}”`, `Remove “${pair}”`),
        message: t(
          `Trong tiếng Anh không dùng “${lead}” và “${pair}” trong cùng một câu. Bỏ “${pair}”.`,
          `English does not use “${lead}” and “${pair}” together in one sentence. Remove “${pair}”.`
        ),
      };
      let j = first + 2;
      while (j < n - 1 && W(j) !== ',' && W(j) !== pair && T[j].text !== ';') j++;
      if (W(j) === ',' && W(j + 1) === pair && isW(j + 2)) {
        push(j, j + 1, Object.assign(msg, { replacements: [','] }));
      } else if (W(j) === pair && j >= first + 3 && isW(j - 1) && isW(j + 1)) {
        // no comma: "Although the price is high but customers still buy it."
        const nx = W(j + 1);
        const okBut = pair === 'but' && nx !== 'also' && !has('not', j);
        const okSo = pair === 'so' && SO_CLAUSE_START.has(nx);
        if (okBut || okSo) push(j - 1, j, Object.assign(msg, { replacements: [T[j - 1].text + ','] }));
      }
    }
  });

  /* ---- fixed phrases ---- */
  const PHRASES = [
    // [words…, replacement, type, vi message, en message]
    ['discuss about', 'discuss', 'grammar', '“discuss” không đi với “about”.', '“discuss” takes no “about”.'],
    ['discussed about', 'discussed', 'grammar', '“discuss” không đi với “about”.', '“discuss” takes no “about”.'],
    ['discusses about', 'discusses', 'grammar', '“discuss” không đi với “about”.', '“discuss” takes no “about”.'],
    ['discussing about', 'discussing', 'grammar', '“discuss” không đi với “about”.', '“discuss” takes no “about”.'],
    ['mention about', 'mention', 'grammar', '“mention” không đi với “about”.', '“mention” takes no “about”.'],
    ['mentioned about', 'mentioned', 'grammar', '“mention” không đi với “about”.', '“mention” takes no “about”.'],
    ['despite of', 'despite', 'grammar', 'Dùng “despite” hoặc “in spite of”, không dùng “despite of”.', 'Use “despite” or “in spite of”.'],
    ['in the other hand', 'on the other hand', 'grammar', 'Thành ngữ đúng là “on the other hand”.', 'The idiom is “on the other hand”.'],
    ['in my point of view', 'from my point of view', 'grammar', 'Nói “from my point of view”.', 'Say “from my point of view”.'],
    ['each others', 'each other', 'grammar', '“each other” không có “s”.', '“each other” has no “s”.'],
    ['in the same time', 'at the same time', 'grammar', 'Nói “at the same time”.', 'Say “at the same time”.'],
    ['cope up with', 'cope with', 'grammar', 'Nói “cope with”.', 'Say “cope with”.'],
    ['interested about', 'interested in', 'grammar', 'Nói “interested in”.', 'Say “interested in”.'],
    ['depend of', 'depend on', 'grammar', 'Nói “depend on”.', 'Say “depend on”.'],
    ['depends of', 'depends on', 'grammar', 'Nói “depend on”.', 'Say “depend on”.'],
    ['married with', 'married to', 'grammar', 'Nói “married to (someone)”.', 'Say “married to (someone)”.'],
    ['explain me', 'explain to me', 'grammar', '“explain” cần “to” trước người nghe: explain to me.', '“explain” needs “to”: explain to me.'],
    ['explain him', 'explain to him', 'grammar', '“explain” cần “to” trước người nghe.', '“explain” needs “to”.'],
    ['explain her', 'explain to her', 'grammar', '“explain” cần “to” trước người nghe.', '“explain” needs “to”.'],
    ['explain us', 'explain to us', 'grammar', '“explain” cần “to” trước người nghe.', '“explain” needs “to”.'],
    ['explain them', 'explain to them', 'grammar', '“explain” cần “to” trước người nghe.', '“explain” needs “to”.'],
    ['weather or not', 'whether or not', 'grammar', 'Ý “có … hay không” viết là “whether”.', 'Use “whether” (“if”), not “weather”.'],
    ['side affect', 'side effect', 'grammar', '“effect” là danh từ (tác dụng); “affect” là động từ.', '“effect” is the noun; “affect” is the verb.'],
    ['side affects', 'side effects', 'grammar', '“effect” là danh từ (tác dụng); “affect” là động từ.', '“effect” is the noun; “affect” is the verb.'],
    ['quiet a few', 'quite a few', 'grammar', '“quite” = khá; “quiet” = yên tĩnh.', '“quite” = fairly; “quiet” = silent.'],
    ['quiet a lot', 'quite a lot', 'grammar', '“quite” = khá; “quiet” = yên tĩnh.', '“quite” = fairly; “quiet” = silent.'],
    ['quiet a bit', 'quite a bit', 'grammar', '“quite” = khá; “quiet” = yên tĩnh.', '“quite” = fairly; “quiet” = silent.'],
    ['quiet a while', 'quite a while', 'grammar', '“quite” = khá; “quiet” = yên tĩnh.', '“quite” = fairly; “quiet” = silent.'],
    ['return back', 'return', 'style', '“return” đã có nghĩa “quay lại”, “back” là thừa.', '“return” already means “go back”.'],
    ['repeat again', 'repeat', 'style', '“repeat” đã có nghĩa “lặp lại”, “again” là thừa.', '“repeat” already means “do again”.'],
    ['revert back', 'revert', 'style', '“revert” đã có nghĩa “trở lại”.', '“revert” already means “go back”.'],
    ['according to me', 'in my opinion', 'style', 'Văn viết nên dùng “in my opinion”.', 'In formal writing use “in my opinion”.'],
    ['in my opinion i think', 'in my opinion', 'style', '“in my opinion” và “I think” trùng nghĩa.', '“in my opinion” and “I think” mean the same.'],
    ['very unique', 'unique', 'style', '“unique” đã có nghĩa “độc nhất”, không cần “very”.', '“unique” cannot be graded.'],
    ['free gift', 'gift', 'style', '“gift” đã là miễn phí.', 'A gift is free by definition.'],
    ['past history', 'history', 'style', '“history” đã là quá khứ.', '“history” is already in the past.'],
    ['future plans', 'plans', 'style', '“plans” vốn nói về tương lai.', 'Plans are about the future.'],
    ['end result', 'result', 'style', '“result” đã là kết quả cuối.', '“result” is already the end.'],
    ['could care less', "couldn't care less", 'style', 'Thành ngữ đúng: “couldn’t care less”.', 'The idiom is “couldn’t care less”.'],
  ].map((p) => ({ words: p[0].split(' '), rep: p[1], type: p[2], vi: p[3], en: p[4] }));
  RULES.push(function phrases(c) {
    const { T, n, W, push } = c;
    for (let i = 0; i < n; i++) {
      for (const p of PHRASES) {
        if (W(i) !== p.words[0]) continue;
        let ok = true;
        for (let k = 1; k < p.words.length; k++) if (W(i + k) !== p.words[k]) ok = false;
        if (!ok) continue;
        if (p.words[0] === 'explain' && W(i + 2) === 'to') continue;
        if (p.words[0] === 'married' && !BE.has(W(i - 1)) && !set('get got gets getting').has(W(i - 1))) continue;
        push(i, i + p.words.length - 1, {
          id: p.type === 'style' ? 'EN_REDUNDANCY' : 'EN_PHRASE',
          type: p.type,
          short: p.type === 'style' ? t('Diễn đạt chưa gọn', 'Wordy') : t('Sai cụm từ', 'Wrong phrase'),
          message: t(p.vi, p.en),
          replacements: [mc(T[i].text, p.rep)],
        });
      }
    }
  });

  /* ---- commonly confused words ---- */
  const YOURE_NEXT = set('going gonna not a an the sure always never welcome');
  const YOUR_NEXT = set('own car house name mother father friend friends family life job work book phone problem turn fault best parents children kids home room teacher boss');
  const ITS_NEXT = set('a an the not been going just also always really gonna');
  const ITS_OWN = set('own name color colour size shape tail purpose goal value role members users products customers employees citizens capital population history price quality');
  const THEIR_NEXT = set("is are was were isn't aren't wasn't weren't");
  const THERE_OWN = set('own car house parents friends children names family home homes job jobs money kids teacher teachers');
  const THAN_NEXT = set('me him her us them ever before usual expected average mine yours his hers ours theirs anyone anything anybody everyone everything last normal necessary');
  RULES.push(function confused(c) {
    const { T, n, W, isW, push } = c;
    const lx = lex();
    const one = (i, rep, id, vi, en, type) =>
      push(i, i, {
        id,
        type: type || 'grammar',
        short: t(`Có phải “${rep}”?`, `Did you mean “${rep}”?`),
        message: t(vi, en),
        replacements: [mc(T[i].text, rep)],
      });
    for (let i = 0; i < n; i++) {
      if (!isW(i)) continue;
      const w = W(i);
      const nx = W(i + 1);
      const endish = i + 1 >= n || T[i + 1].type === 'punct';
      if (w === 'your' && (YOURE_NEXT.has(nx) && (nx !== 'welcome' || i + 2 >= n || T[i + 2].type === 'punct')) && W(i + 2) !== '-')
        one(i, "you're", 'EN_YOUR_YOURE', '“your” = của bạn; “you’re” = you are (bạn là/đang).', '“your” is possessive; “you’re” = “you are”.');
      else if (w === 'your' && endish && W(i - 1) === 'thank') {
        /* "thank your" – leave to spelling */
      } else if (w === "you're" && YOUR_NEXT.has(nx))
        one(i, 'your', 'EN_YOUR_YOURE', '“you’re” = you are; để chỉ sở hữu dùng “your”.', '“you’re” = “you are”; the possessive is “your”.');
      else if (
        w === 'you' &&
        (W(i - 1) === 'for' || W(i - 1) === 'with') &&
        lx.nouns.has(nx) &&
        !YOU_NOUN_OK.has(nx) &&
        isW(i + 1) &&
        W(i + 2) !== 'to' &&
        W(i + 2) !== '-'
      )
        one(i, 'your', 'EN_YOU_YOUR', 'Trước danh từ “' + nx + '” cần tính từ sở hữu “your” (của bạn).', 'Before the noun “' + nx + '”, use the possessive “your”.');
      else if (w === 'its' && ITS_NEXT.has(nx))
        one(i, "it's", 'EN_ITS_ITS', '“its” = của nó; “it’s” = it is / it has.', '“its” is possessive; “it’s” = “it is / it has”.');
      else if (w === "it's" && ITS_OWN.has(nx) && !(nx === 'not' || nx === 'a'))
        one(i, 'its', 'EN_ITS_ITS', '“it’s” = it is; để chỉ sở hữu dùng “its”.', '“it’s” = “it is”; the possessive is “its”.');
      else if (w === 'their' && THEIR_NEXT.has(nx))
        one(i, 'there', 'EN_THEIR_THERE', '“there is/are” = có; “their” = của họ.', '“there is/are” = exists; “their” = belonging to them.');
      else if (w === 'their' && nx === 'going' && W(i + 2) === 'to')
        one(i, "they're", 'EN_THEIR_THEYRE', '“they’re” = they are.', '“they’re” = “they are”.');
      else if (w === 'there' && THERE_OWN.has(nx) && !THEIR_NEXT.has(W(i - 1)) && !set('is are was were be been').has(W(i - 1)))
        one(i, 'their', 'EN_THEIR_THERE', '“their” = của họ; “there” = ở đó.', '“their” = belonging to them; “there” = in that place.');
      else if (w === 'there' && nx === 'going' && W(i + 2) === 'to' && !set('is are was were').has(W(i - 1)))
        one(i, "they're", 'EN_THEIR_THEYRE', '“they’re” = they are.', '“they’re” = “they are”.');
      else if (w === 'then' && i > 0) {
        const p = W(i - 1);
        const cmp = set('more less rather other fewer').has(p) || (lx.cmp.has(p) && (THAN_NEXT.has(nx) || (T[i + 1] && T[i + 1].type === 'num')));
        if (cmp) one(i, 'than', 'EN_THEN_THAN', 'So sánh dùng “than”; “then” = sau đó.', 'Comparisons use “than”; “then” is about time.');
      } else if (w === 'loose' && set("to will would can could should might may must don't doesn't didn't won't not never").has(W(i - 1)))
        one(i, 'lose', 'EN_LOOSE_LOSE', '“lose” = mất/thua; “loose” = lỏng.', '“lose” = fail to keep; “loose” = not tight.');
      else if (w === 'loosing')
        one(i, 'losing', 'EN_LOOSE_LOSE', '“losing” = đang mất/thua; “loosing” = nới lỏng (hiếm).', '“losing” (lose) vs “loosing” (loosen).');
      else if (w === 'weather' && set('i you he she we they it to').has(nx) && !set('the this that bad good nice cold hot of').has(W(i - 1)))
        one(i, 'whether', 'EN_WEATHER_WHETHER', '“whether” = liệu/có … không; “weather” = thời tiết.', '“whether” = if; “weather” = rain, sun…');
      else if (w === 'advice' && set('to will would can could should might may must i we they you strongly').has(W(i - 1)))
        one(i, 'advise', 'EN_ADVICE_ADVISE', '“advise” là động từ (khuyên); “advice” là danh từ (lời khuyên).', '“advise” is the verb; “advice” is the noun.');
      else if (w === 'advise' && set('my your his her our their some any good great the of this that much piece').has(W(i - 1)))
        one(i, 'advice', 'EN_ADVICE_ADVISE', '“advice” là danh từ (lời khuyên); “advise” là động từ.', '“advice” is the noun; “advise” is the verb.');
      else if (w === 'breath' && set("to can't cannot can couldn't could will must should").has(W(i - 1)))
        one(i, 'breathe', 'EN_BREATH_BREATHE', '“breathe” là động từ (thở); “breath” là danh từ (hơi thở).', '“breathe” is the verb; “breath” is the noun.');
      else if (w === 'breathe' && set('a deep my your his her of short fresh').has(W(i - 1)))
        one(i, 'breath', 'EN_BREATH_BREATHE', '“breath” là danh từ (hơi thở); “breathe” là động từ.', '“breath” is the noun; “breathe” is the verb.');
      else if (w === 'affect' && set('the an').has(W(i - 1)) && set('of on').has(nx))
        one(i, 'effect', 'EN_AFFECT_EFFECT', '“effect” là danh từ (ảnh hưởng/tác động); “affect” là động từ.', '“effect” is the noun; “affect” is the verb.');
      else if (w === 'where' && set('we they you').has(W(i - 1)) && !set('from to').has(nx))
        one(i, 'were', 'EN_WHERE_WERE', '“were” = quá khứ của “are”; “where” = ở đâu.', '“were” is a verb; “where” asks about place.');
      else if (w === 'everyday' && (endish || set('i we you they he she').has(nx)))
        one(i, 'every day', 'EN_EVERYDAY', '“every day” = mỗi ngày (trạng từ); “everyday” = thường ngày (tính từ, đứng trước danh từ).', '“every day” = each day; “everyday” is an adjective (“everyday life”).');
      else if (w === 'i' && T[i].text === 'i' && W(i - 1) !== '(' && nx !== ')' && nx !== '.')
        one(i, 'I', 'EN_LOWERCASE_I', 'Đại từ “I” luôn viết hoa.', 'The pronoun “I” is always capitalised.', 'typographical');
    }
  });

  /* ---- repeated words ---- */
  const REPEAT_OK = set('had that is bye ha haha no so very really blah knock chop tut yada well there now hush bang boo choo dum la go yeah woo ho hey hip bla na ta mm uh oh ooh aah wow');
  RULES.push(function repeat(c) {
    const { T, n, W, isW, push } = c;
    for (let i = 1; i < n; i++) {
      if (!isW(i) || !isW(i - 1) || W(i) !== W(i - 1) || REPEAT_OK.has(W(i))) continue;
      if (!T[i].spaceBefore) continue;
      push(i - 1, i, {
        id: 'EN_WORD_REPEAT',
        type: 'grammar',
        short: t('Lặp từ', 'Repeated word'),
        message: t(`Từ “${T[i].text}” bị lặp lại.`, `The word “${T[i].text}” is repeated.`),
        replacements: [T[i - 1].text],
      });
    }
  });

  /** Run all grammar rules on one sentence; returns matches. */
  G.check = function (sent, opts) {
    lex();
    const out = [];
    const c = ctxOf(sent, out, opts || {});
    for (const r of RULES) r(c);
    return out;
  };
  G.lex = lex;
  // shared with en-learner.js (rules for common mistakes of Vietnamese learners)
  G.RULES = RULES;
  G.internals = { set, hasTag, baseOf, thirdPerson, countableSg: (w) => countableSg(w), SUBJ3, SUBJ_NON3, ADV_SKIP, AUX, CLAUSE, MODAL, DETERMINER, BE, HAVE, NOT_VERB, MUST_VERB, SAME_PAST, UNCOUNT_SG, SUBJUNCTIVE, FUNC_FOLLOW };
  G.vowelSound = vowelSound;
  G.ctxOf = ctxOf;
  G.tags = tags;
  G.isNounSg = isNounSg;
  G.isNounPl = isNounPl;
  /** Regular English inflection for verbs that are not in the lexicon. */
  function regular(base, tag) {
    const b = base;
    const cvc = /[^aeiou][aeiou][bdgmnprt]$/.test(b) && b.length <= 4;
    if (tag === 'VBZ') return /(s|x|z|ch|sh)$/.test(b) ? b + 'es' : /[^aeiou]y$/.test(b) ? b.slice(0, -1) + 'ies' : b + 's';
    if (tag === 'VBG') return /ie$/.test(b) ? b.slice(0, -2) + 'ying' : /[^e]e$/.test(b) ? b.slice(0, -1) + 'ing' : cvc ? b + b.slice(-1) + 'ing' : b + 'ing';
    if (tag === 'VBD' || tag === 'VBN') return /e$/.test(b) ? b + 'd' : /[^aeiou]y$/.test(b) ? b.slice(0, -1) + 'ied' : cvc ? b + b.slice(-1) + 'ed' : b + 'ed';
    return b;
  }
  /** Put a verb (or a phrase that starts with a verb: "carry out") into the form `tag`. */
  G.verbForm = function (phrase, tag) {
    if (!tag || tag === 'VB' || tag === 'VBP') return phrase;
    const parts = phrase.split(' ');
    const b = parts[0];
    let f;
    if (b === 'be') f = { VBD: 'was', VBN: 'been', VBG: 'being', VBZ: 'is' }[tag];
    else if (b === 'have') f = { VBD: 'had', VBN: 'had', VBG: 'having', VBZ: 'has' }[tag];
    else if (b === 'do') f = { VBD: 'did', VBN: 'done', VBG: 'doing', VBZ: 'does' }[tag];
    else {
      const v = lex().verbs.get(b);
      if (v) f = { VBD: v.past, VBN: v.pp, VBG: v.ing, VBZ: v.s }[tag];
    }
    parts[0] = f || regular(b, tag);
    return parts.join(' ');
  };
  /** Plural of a noun (or of the last word of a noun phrase: "staff member" -> "staff members"). */
  G.plural = function (phrase) {
    const parts = phrase.split(' ');
    const w = parts[parts.length - 1];
    const pl = lex().nouns.get(w);
    parts[parts.length - 1] = pl && pl !== w ? pl : lex().uncountable.has(w) ? w : /(s|x|z|ch|sh)$/.test(w) ? w + 'es' : /[^aeiou]y$/.test(w) ? w.slice(0, -1) + 'ies' : w + 's';
    return parts.join(' ');
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);

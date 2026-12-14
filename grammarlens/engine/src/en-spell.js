/*
 * GrammarLens engine – English spell checker.
 * Word list: Hunspell en_US expanded at build time (+ British spellings accepted),
 * ranked with wordfreq frequencies. Suggestions: weighted Damerau-Levenshtein
 * (typing-error aware) + word frequency + a list of classic misspellings.
 */
(function (root) {
  'use strict';
  const E = (root.GLEngine = root.GLEngine || {});
  const S = (E.enSpell = {});

  let lower = null; // lower-case word -> { z: zipf, forms: [spellings], ok: lowercase allowed }
  let byFirst = null; // first letter -> [words with zipf >= 2] for distance-2 search
  let noSuggest = null;

  function load() {
    if (lower) return;
    const d = E.data.en;
    lower = new Map();
    d.buckets.forEach((b, i) => {
      if (!b) return;
      const z = i === 0 ? 0.5 : (i + 1.5) / 2;
      for (const w of b.split(' ')) {
        const lw = w.toLowerCase();
        let e = lower.get(lw);
        if (!e) lower.set(lw, (e = { z, forms: [], ok: false }));
        if (z > e.z) e.z = z;
        e.forms.push(w);
        if (w === lw) e.ok = true;
      }
    });
    noSuggest = new Set(d.noSuggest.split(' '));
    byFirst = new Map();
    for (const [w, e] of lower) {
      if (e.z < 2 || noSuggest.has(w) || w.length < 2 || w.includes("'")) continue;
      const k = w[0];
      if (!byFirst.has(k)) byFirst.set(k, []);
      byFirst.get(k).push(w);
    }
  }

  /* Classic misspellings -> correction (first suggestion). */
  const COMMON = {
    teh: 'the', adn: 'and', recieve: 'receive', recieved: 'received', beleive: 'believe', belive: 'believe',
    definately: 'definitely', definatly: 'definitely', seperate: 'separate', occured: 'occurred', occurence: 'occurrence',
    untill: 'until', wich: 'which', thier: 'their', freind: 'friend', freinds: 'friends', goverment: 'government',
    enviroment: 'environment', accomodate: 'accommodate', accomodation: 'accommodation', adress: 'address',
    begining: 'beginning', beggining: 'beginning', bussiness: 'business', buisness: 'business', calender: 'calendar',
    comming: 'coming', commited: 'committed', concious: 'conscious', embarass: 'embarrass', existance: 'existence',
    foward: 'forward', fourty: 'forty', grammer: 'grammar', happend: 'happened', independant: 'independent',
    knowlege: 'knowledge', lenght: 'length', libary: 'library', neccessary: 'necessary', necessery: 'necessary',
    noticable: 'noticeable', ocasion: 'occasion', occassion: 'occasion', persue: 'pursue', posession: 'possession',
    prefered: 'preferred', publically: 'publicly', recomend: 'recommend', reccomend: 'recommend', refered: 'referred',
    relevent: 'relevant', religous: 'religious', remeber: 'remember', responsability: 'responsibility', rythm: 'rhythm',
    succesful: 'successful', successfull: 'successful', suprise: 'surprise', tommorow: 'tomorrow', tomorow: 'tomorrow',
    tounge: 'tongue', truely: 'truly', unfortunatly: 'unfortunately', wierd: 'weird', whith: 'with', becuase: 'because',
    beacuse: 'because', becasue: 'because', alot: 'a lot', alright: 'all right', infact: 'in fact', eventhough: 'even though',
    aswell: 'as well', incase: 'in case', everytime: 'every time', atleast: 'at least', thankyou: 'thank you',
    gonna: 'going to', wanna: 'want to', truley: 'truly', arguement: 'argument', acheive: 'achieve', achive: 'achieve', acheived: 'achieved',
    apparantly: 'apparently', basicly: 'basically', carribean: 'Caribbean', cemetary: 'cemetery', collegue: 'colleague',
    comittee: 'committee', completly: 'completely', curiousity: 'curiosity', decieve: 'deceive', dissapoint: 'disappoint',
    dissapear: 'disappear', experiance: 'experience', familar: 'familiar', finaly: 'finally', fluoresent: 'fluorescent',
    goverments: 'governments', harrass: 'harass', hight: 'height', humourous: 'humorous', immediatly: 'immediately',
    intrest: 'interest', intresting: 'interesting', interupt: 'interrupt', jist: 'gist',
    maintainance: 'maintenance', millenium: 'millennium', mispell: 'misspell', mispelled: 'misspelled', neice: 'niece',
    peice: 'piece', percieve: 'perceive', persistant: 'persistent', posible: 'possible', potatos: 'potatoes',
    probaly: 'probably', propoganda: 'propaganda', realy: 'really', reciept: 'receipt', rember: 'remember',
    sieze: 'seize', similiar: 'similar', sincerly: 'sincerely', speach: 'speech', strenght: 'strength',
    studing: 'studying', sucess: 'success', tecnology: 'technology', techonology: 'technology', thru: 'through',
    tird: 'third', tought: 'thought', togheter: 'together', tommorrow: 'tomorrow',
    useing: 'using', usefull: 'useful', vaccum: 'vacuum', wether: 'whether', writting: 'writing', writen: 'written',
    yatch: 'yacht', youre: "you're", dont: "don't", doesnt: "doesn't", didnt: "didn't", cant: "can't", wont: "won't",
    isnt: "isn't", arent: "aren't", wasnt: "wasn't", werent: "weren't", havent: "haven't", hasnt: "hasn't",
    couldnt: "couldn't", shouldnt: "shouldn't", wouldnt: "wouldn't", im: "I'm", ive: "I've", thats: "that's",
    whats: "what's", theyre: "they're", lets: "let's", hes: "he's", shes: "she's", wouldve: "would've",
    couldve: "could've", shouldve: "should've", informations: 'information', advices: 'advice',
    furnitures: 'furniture', equipments: 'equipment', homeworks: 'homework', knowledges: 'knowledge',
    luggages: 'luggage', baggages: 'baggage', feedbacks: 'feedback', softwares: 'software', hardwares: 'hardware',
    sceneries: 'scenery', machineries: 'machinery', staffs: 'staff', childs: 'children', mans: 'men',
    womans: 'women', peoples: 'people', foots: 'feet', tooths: 'teeth', mouses: 'mice', sheeps: 'sheep',
    fishs: 'fish', persons: 'people', hapiness: 'happiness', excercise: 'exercise', exersice: 'exercise',
    wellcome: 'welcome', welcom: 'welcome', resturant: 'restaurant', restaraunt: 'restaurant', vegatable: 'vegetable',
    vegtable: 'vegetable', diffrent: 'different', diferent: 'different', importent: 'important', importand: 'important',
    beautifull: 'beautiful', beatiful: 'beautiful', beutiful: 'beautiful', wonderfull: 'wonderful', carefull: 'careful',
    helpfull: 'helpful', powerfull: 'powerful', successfuly: 'successfully', sentense: 'sentence', sentance: 'sentence',
    langauge: 'language', languege: 'language', englsih: 'English', studys: 'studies', stoped: 'stopped',
    planing: 'planning', droped: 'dropped', runing: 'running', swiming: 'swimming', geting: 'getting', siting: 'sitting',
    shoping: 'shopping', writter: 'writer', writters: 'writers', begginer: 'beginner', begginers: 'beginners',
  };
  S.COMMON = COMMON;

  /* ---------- lookups ---------- */
  function entry(w) {
    load();
    return lower.get(w.toLowerCase().replace(/’/g, "'"));
  }
  S.zipf = function (w) {
    const e = entry(w);
    return e ? e.z : 0;
  };
  S.has = function (w) {
    return !!entry(w);
  };

  /** British -> American rewrites; a word is accepted if one of them is a known word. */
  const BRITISH = [
    [/our(s|ed|ing|ite|ites|able|ably|ful|fully|less|er|ers|hood|hoods|ly|ism|ist|ists|ization)?$/, 'or$1'],
    [/is(e|es|ed|ing|ation|ations|er|ers)$/, 'iz$1'],
    [/ys(e|es|ed|ing)$/, 'yz$1'],
    [/tre(s)?$/, 'ter$1'],
    [/ogue(s)?$/, 'og$1'],
    [/ence(s)?$/, 'ense$1'],
    [/mme(s)?$/, 'm$1'],
    [/ll(ed|ing|er|ers)$/, 'l$1'],
    [/ae/, 'e'],
    [/oe/, 'e'],
    [/^grey/, 'gray'],
    [/eable$/, 'able'],
  ];
  const BRITISH_WORDS = new Set(
    'tyre tyres kerb kerbs cheque cheques mould moulds plough ploughs sceptic sceptical storey storeys pyjamas manoeuvre manoeuvres aluminium whilst amongst learnt spelt dreamt burnt spilt smelt programme programmes enrol enrolment fulfil fulfilment instalment skilful wilful jewellery maths aeroplane aeroplanes cosy draught gaol licence offence defence pretence practise practised practising judgement judgements acknowledgement acknowledgements grey greys greyish greyer greyest'.split(
      ' '
    )
  );
  function isBritish(lw) {
    if (BRITISH_WORDS.has(lw)) return true;
    for (const [re, rep] of BRITISH) {
      if (!re.test(lw)) continue;
      const us = lw.replace(re, rep);
      if (us !== lw && lower.has(us)) return true;
    }
    return false;
  }

  /**
   * Is the word spelled correctly?
   * Returns true | false | { caseOnly: 'Proper' } when only the capitalisation is wrong.
   */
  S.check = function (word) {
    load();
    let w = word.replace(/’/g, "'");
    const lw0 = w.toLowerCase();
    if (BRITISH_WORDS.has(lw0)) return true;
    if (lower.has(lw0)) return caseCheck(w, lower.get(lw0));
    // possessives: John's, students'
    let m = /^(.+?)(?:'s|')$/i.exec(w);
    if (m && m[1].length > 1 && lower.has(m[1].toLowerCase())) return caseCheck(m[1], lower.get(m[1].toLowerCase()));
    // contractions: that'll, who'd, there've, it'd
    m = /^(.+?)'(ll|ve|re|d|m)$/i.exec(w);
    if (m && lower.has(m[1].toLowerCase())) return true;
    if (isBritish(lw0)) return true;
    if (COMMON[lw0]) return false;
    // productive prefixes / suffix: relicensing, sublicense, copyrightable, non-profit parts
    const pm = /^(re|sub|un|non|co|pre|over|under|multi|inter|anti|self|micro|mini|super|counter|cross|post|semi)(.{4,})$/.exec(lw0);
    if (pm && lower.has(pm[2]) && lower.get(pm[2]).ok && lower.get(pm[2]).z >= 2.5) return true;
    // agent nouns: formatter, licensor, accessors
    const ag = /^(.{3,}?)(?:([bdgklmnprt])\2)?(er|ers|or|ors)$/.exec(lw0);
    if (ag) {
      const b = ag[1] + (ag[2] || '');
      for (const c of [b, b + 'e', ag[1]]) if (lower.has(c) && lower.get(c).ok && lower.get(c).z >= 3) return true;
    }
    const am = /^(.{4,}?)(e?)able$/.exec(lw0);
    if (am && (lower.has(am[1]) || lower.has(am[1] + 'e')) && /^[a-z]+$/.test(lw0)) return true;
    return false;
  };

  function caseCheck(w, e) {
    if (e.ok) return true;
    if (e.forms.includes(w)) return true;
    if (E.isUpper(w)) return true;
    // Known only with capitals (Monday, English, Vietnam, NASA)
    if (w[0] === w[0].toUpperCase()) return true; // "Nasa" etc. – be lenient
    const proper = e.forms.find((f) => f[0] === f[0].toUpperCase());
    return proper ? { caseOnly: proper } : true;
  }

  /* ---------- suggestions ---------- */
  const VOWELS = new Set('aeiouy');
  const KEYBOARD = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
  const keyPos = {};
  KEYBOARD.forEach((row, r) => [...row].forEach((c, i) => (keyPos[c] = [r, i + r * 0.5])));
  function subCost(a, b) {
    if (a === b) return 0;
    if (VOWELS.has(a) && VOWELS.has(b)) return 0.7;
    const pa = keyPos[a];
    const pb = keyPos[b];
    if (pa && pb && Math.abs(pa[0] - pb[0]) <= 1 && Math.abs(pa[1] - pb[1]) <= 1) return 0.75;
    if ((a === 's' && (b === 'c' || b === 'z')) || (b === 's' && (a === 'c' || a === 'z'))) return 0.75;
    if ((a === 'c' && b === 'k') || (a === 'k' && b === 'c')) return 0.75;
    return 1;
  }

  /** Weighted Damerau-Levenshtein distance, bounded by max (returns > max when larger). */
  function distance(a, b, max) {
    const la = a.length;
    const lb = b.length;
    if (Math.abs(la - lb) > max) return max + 1;
    let prev2 = null;
    let prev = new Array(lb + 1);
    let cur = new Array(lb + 1);
    prev[0] = 0;
    for (let j = 1; j <= lb; j++) prev[j] = prev[j - 1] + (j > 1 && b[j - 1] === b[j - 2] ? 0.5 : 1);
    for (let i = 1; i <= la; i++) {
      cur[0] = prev[0] + (i > 1 && a[i - 1] === a[i - 2] ? 0.5 : 1);
      let rowMin = cur[0];
      for (let j = 1; j <= lb; j++) {
        const ca = a[i - 1];
        const cb = b[j - 1];
        // deleting a doubled letter / inserting a doubled letter is cheap
        const del = prev[j] + (i > 1 && ca === a[i - 2] ? 0.5 : 1);
        const ins = cur[j - 1] + (j > 1 && cb === b[j - 2] ? 0.5 : 1);
        let v = Math.min(del, ins, prev[j - 1] + subCost(ca, cb));
        if (prev2 && i > 1 && j > 1 && ca === b[j - 2] && a[i - 2] === cb && ca !== cb) v = Math.min(v, prev2[j - 2] + 0.6);
        cur[j] = v;
        if (v < rowMin) rowMin = v;
      }
      if (rowMin > max) return max + 1;
      const t = prev2 || new Array(lb + 1);
      prev2 = prev;
      prev = cur;
      cur = t;
    }
    return prev[lb];
  }
  S.distance = distance;

  const ALPHA = 'abcdefghijklmnopqrstuvwxyz';
  function edits1(w) {
    const out = new Set();
    for (let i = 0; i <= w.length; i++) {
      const a = w.slice(0, i);
      const b = w.slice(i);
      if (b) out.add(a + b.slice(1));
      if (b.length > 1) out.add(a + b[1] + b[0] + b.slice(2));
      for (const c of ALPHA) {
        if (b) out.add(a + c + b.slice(1));
        out.add(a + c + b);
      }
      out.add(a + "'" + b);
    }
    out.delete(w);
    return out;
  }

  const cache = new Map();

  /** Up to `max` suggestions for a misspelled word, best first, in the word's capitalisation. */
  S.suggest = function (word, max) {
    load();
    max = max || 5;
    const lw = word.toLowerCase().replace(/’/g, "'");
    const key = lw;
    let list = cache.get(key);
    if (!list) {
      list = rank(lw);
      cache.set(key, list);
      if (cache.size > 3000) cache.delete(cache.keys().next().value);
    }
    return list.slice(0, max).map((s) => {
      const e = lower.get(s);
      const proper = e && !e.ok ? e.forms[0] : null;
      return proper || E.matchCase(word, s);
    });
  };

  const SPLIT_BAD = new Set('ed er es ly ing st nd th al en re ve ll ion ions ness ment ful less able est'.split(' '));

  function rank(lw) {
    const scored = new Map();
    const add = (cand, cost) => {
      const e = lower.get(cand);
      if (!e || noSuggest.has(cand)) return;
      const score = cost * 2.2 - e.z;
      const old = scored.get(cand);
      if (old === undefined || score < old) scored.set(cand, score);
    };
    if (COMMON[lw]) scored.set(COMMON[lw], -100);
    for (const c of edits1(lw)) if (lower.has(c)) add(c, distance(lw, c, 1.5));
    const good = [...scored.values()].filter((v) => v < 0).length;
    if (good < 3 && lw.length >= 4) {
      const max = lw.length <= 5 ? 1.5 : 2.1;
      const firsts = new Set([lw[0], lw[1]]);
      for (const f of firsts) {
        for (const cand of byFirst.get(f) || []) {
          if (Math.abs(cand.length - lw.length) > 2 || scored.has(cand)) continue;
          if (f !== lw[0] && cand[1] !== lw[0]) continue;
          const d = distance(lw, cand, max);
          if (d <= max) add(cand, d);
        }
      }
    }
    // split run-together words: "alot" -> "a lot", "infact" -> "in fact"
    for (let i = 1; i < lw.length; i++) {
      const a = lw.slice(0, i);
      const b = lw.slice(i);
      if ((a.length === 1 && a !== 'a' && a !== 'i') || b.length < 2 || SPLIT_BAD.has(b) || SPLIT_BAD.has(a)) continue;
      const ea = lower.get(a);
      const eb = lower.get(b);
      if (ea && eb && ea.ok && eb.ok && ea.z >= 4.5 && eb.z >= 4.5) {
        const sc = 1.4 * 2.2 - Math.min(ea.z, eb.z);
        const cand = a + ' ' + b;
        if (!scored.has(cand)) scored.set(cand, sc);
      }
    }
    return [...scored.entries()].sort((x, y) => x[1] - y[1]).filter((x) => x[1] < 2.2).map((x) => x[0]);
  }
  /** Is this word known only with a capital letter (a name: John, Hanoi, Monday)? */
  S.isProper = function (word) {
    load();
    const e = lower.get(String(word).toLowerCase());
    return !!e && e.forms.some((f) => /^\p{Lu}/u.test(f));
  };
  S.load = load;
})(typeof globalThis !== 'undefined' ? globalThis : this);

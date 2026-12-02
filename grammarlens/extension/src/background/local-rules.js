/*
 * GrammarLens – built-in rules that work without any server.
 * Used for Vietnamese paragraphs (LanguageTool does not support Vietnamese),
 * for "offline only" mode, and as a fallback when the server cannot be reached.
 * Returns matches in the LanguageTool API format (normalized later).
 */
(function (root) {
  'use strict';
  const GL = (root.GL = root.GL || {});
  if (GL.localRules) return;
  const t = (...a) => GL.i18n.t(...a);

  // Letters that only exist in Vietnamese (French/Portuguese share à, â, é, ô…).
  const VI_UNIQUE = /[ăđơưạảẻẽẹỉĩịỏọủũụỳỷỹỵằẳẵắặầẩẫấậềểễếệồổỗốộờởỡớợừửữứự]/iu;
  const EN_COMMON = new Set(
    'the and is are was were to of a an in on at for with that this it you i we they he she my your our their be been have has had not will can do does did please thank thanks'.split(
      ' '
    )
  );

  function isVietnamese(text) {
    const words = text.match(/\p{L}+/gu) || [];
    if (!words.length) return false;
    let n = 0;
    for (const w of words) if (VI_UNIQUE.test(w)) n++;
    return n / words.length >= 0.15;
  }

  function isEnglish(text) {
    const words = text.toLowerCase().match(/[a-z’']+/g) || [];
    if (words.length < 2) return /^[\x00-\x7F]*$/.test(text);
    let n = 0;
    for (const w of words) if (EN_COMMON.has(w)) n++;
    return n / words.length >= 0.12;
  }

  function matchCase(source, target) {
    if (source === source.toUpperCase() && source !== source.toLowerCase() && source.length > 1) return target.toUpperCase();
    if (source[0] && source[0] === source[0].toUpperCase() && source[0] !== source[0].toLowerCase()) {
      return target[0].toUpperCase() + target.slice(1);
    }
    return target;
  }

  function mk(offset, length, o) {
    return {
      offset,
      length,
      message: o.message,
      shortMessage: o.short || '',
      replacements: (o.replacements || []).map((value) => ({ value })),
      rule: {
        id: o.id,
        description: t('rule_local'),
        issueType: o.issueType,
        category: { id: 'GRAMMARLENS', name: o.short || '' },
      },
    };
  }

  /* ---------- English misspellings (very common ones) ---------- */
  const EN_MISSPELLINGS = {
    teh: 'the', adn: 'and', recieve: 'receive', recieved: 'received', reciept: 'receipt', seperate: 'separate',
    seperately: 'separately', definately: 'definitely', definatly: 'definitely', occured: 'occurred', occurence: 'occurrence',
    occurance: 'occurrence', untill: 'until', wich: 'which', becuase: 'because', beacuse: 'because', beleive: 'believe',
    belive: 'believe', adress: 'address', accomodate: 'accommodate', accomodation: 'accommodation', acheive: 'achieve',
    acheivement: 'achievement', alot: 'a lot', arguement: 'argument', begining: 'beginning', calender: 'calendar',
    comming: 'coming', commited: 'committed', commitee: 'committee', concious: 'conscious', dissapoint: 'disappoint',
    embarass: 'embarrass', enviroment: 'environment', existance: 'existence', finaly: 'finally', foriegn: 'foreign',
    freind: 'friend', goverment: 'government', grammer: 'grammar', happend: 'happened', immediatly: 'immediately',
    independant: 'independent', knowlege: 'knowledge', lenght: 'length', neccessary: 'necessary', necesary: 'necessary',
    noticable: 'noticeable', occassion: 'occasion', posession: 'possession', prefered: 'preferred', publically: 'publicly',
    realy: 'really', reccomend: 'recommend', recomend: 'recommend', refered: 'referred', relevent: 'relevant',
    remeber: 'remember', responsability: 'responsibility', sentense: 'sentence', succesful: 'successful',
    sucessful: 'successful', suprise: 'surprise', tommorow: 'tomorrow', tomorow: 'tomorrow', truely: 'truly', wierd: 'weird',
    writting: 'writing', thier: 'their', togeather: 'together', buisness: 'business', bussiness: 'business',
    managment: 'management', mangement: 'management', markting: 'marketing', stratergy: 'strategy', cheif: 'chief',
    persue: 'pursue', maintainance: 'maintenance', millenium: 'millennium', mispell: 'misspell', paralel: 'parallel',
    priviledge: 'privilege', rythm: 'rhythm', threshhold: 'threshold', vaccum: 'vacuum', visable: 'visible',
    wheather: 'weather', finacial: 'financial', finanical: 'financial', econmic: 'economic', compnay: 'company',
    comapny: 'company', custmer: 'customer', costumer: 'customer', intrest: 'interest', importent: 'important',
    imediately: 'immediately', oppurtunity: 'opportunity', oportunity: 'opportunity', proffesional: 'professional',
    profesional: 'professional', experiance: 'experience', expierence: 'experience', guarentee: 'guarantee',
    harrass: 'harass', hieght: 'height', concensus: 'consensus', judgement: 'judgment', liase: 'liaise', liason: 'liaison',
    questionaire: 'questionnaire', reasearch: 'research', reserach: 'research', studnet: 'student',
    univeristy: 'university', universtiy: 'university', analysys: 'analysis', anaylsis: 'analysis', strenght: 'strength',
  };

  /* ---------- Vietnamese words that are frequently misspelled ---------- */
  const VI_MISSPELLINGS = {
    'sử lý': 'xử lý', 'sử lí': 'xử lí', 'xử dụng': 'sử dụng', 'chia sẽ': 'chia sẻ', 'bổ xung': 'bổ sung',
    'xuất xắc': 'xuất sắc', 'suất sắc': 'xuất sắc', 'sơ xuất': 'sơ suất', 'chuẩn đoán': 'chẩn đoán', 'cọ sát': 'cọ xát',
    'sát nhập': 'sáp nhập', 'lãng mạng': 'lãng mạn', 'trau truốt': 'trau chuốt', 'chặc chẽ': 'chặt chẽ',
    'dành giật': 'giành giật', 'suất hiện': 'xuất hiện', 'sản suất': 'sản xuất', 'suất khẩu': 'xuất khẩu',
    'suất xứ': 'xuất xứ', 'sắp sếp': 'sắp xếp', 'xắp xếp': 'sắp xếp', 'xắp sếp': 'sắp xếp', 'giữ dội': 'dữ dội',
    'nghành': 'ngành', 'ngiên cứu': 'nghiên cứu', 'nghĩ ngơi': 'nghỉ ngơi', 'dải quyết': 'giải quyết',
    'sáng lạng': 'xán lạn', 'rãnh rỗi': 'rảnh rỗi', 'chỉnh chu': 'chỉn chu', 'vô hình chung': 'vô hình trung',
    'chính chắn': 'chín chắn', 'sắc xảo': 'sắc sảo', 'xâu sắc': 'sâu sắc', 'doanh ngiệp': 'doanh nghiệp',
    'thương mãi': 'thương mại', 'chiến lượt': 'chiến lược', 'lược xem': 'lượt xem', 'lược truy cập': 'lượt truy cập',
    'dám đốc': 'giám đốc', 'chân trọng': 'trân trọng', 'chao đổi': 'trao đổi', 'kiễm tra': 'kiểm tra',
    'kiểm chứng minh': 'chứng minh', 'tham khảo ý kiếng': 'tham khảo ý kiến', 'ý kiếng': 'ý kiến',
    'yêu cẩu': 'yêu cầu', 'hoàn thiệng': 'hoàn thiện', 'phát chiển': 'phát triển', 'phát triễn': 'phát triển',
    'triễn khai': 'triển khai', 'chiển khai': 'triển khai', 'tuyệt dời': 'tuyệt vời', 'cãm ơn': 'cảm ơn',
    'cám ơn nhìu': 'cảm ơn nhiều', 'bàn bạt': 'bàn bạc', 'gải pháp': 'giải pháp', 'chất lượn': 'chất lượng',
  };

  const wordRe = (keys) =>
    new RegExp(
      '(?<![\\p{L}\\p{N}])(' +
        keys
          .sort((a, b) => b.length - a.length)
          .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '[ \\u00A0]'))
          .join('|') +
        ')(?![\\p{L}\\p{N}])',
      'giu'
    );
  const EN_RE = wordRe(Object.keys(EN_MISSPELLINGS));
  const VI_RE = wordRe(Object.keys(VI_MISSPELLINGS));

  const ABBREVIATIONS = new Set(
    'e.g i.e etc vs mr mrs ms dr prof approx no fig st p pp cf al jr sr inc ltd co corp dept est vol tp tr ths ts pgs gs'.split(' ')
  );

  const AN_EXCEPT = /^(eu|ew|one|once|uni|use|usa|usu|uti|ura|ure|uri|uro|ubi|u$)/i; // vowel letter, consonant sound
  const A_EXCEPT = /^(hour|honest|honor|honour|heir)/i; // consonant letter, vowel sound

  function check(text, opts) {
    opts = opts || {};
    const vi = opts.vietnamese != null ? opts.vietnamese : isVietnamese(text);
    const en = !vi && (opts.english != null ? opts.english : isEnglish(text));
    const out = [];
    let m;

    // 1. Several spaces between words.
    const multi = /(?<=\S)([ \u00A0]{2,})(?=\S)/gu;
    while ((m = multi.exec(text))) {
      out.push(mk(m.index, m[0].length, { id: 'GL_MULTI_SPACE', message: t('rule_multiSpace'), short: t('rule_multiSpace_short'), replacements: [' '], issueType: 'whitespace' }));
    }

    // 2. Space before , . ; : ! ?
    const before = /(?<=[\p{L}\p{N})”"'’])([ \u00A0]+)([,.;:!?])(?![\p{L}\p{N}.])/gu;
    while ((m = before.exec(text))) {
      out.push(mk(m.index, m[0].length, { id: 'GL_SPACE_BEFORE_PUNCT', message: t('rule_spaceBeforePunct'), short: t('rule_spaceBeforePunct_short'), replacements: [m[2]], issueType: 'whitespace' }));
    }

    // 3. Missing space after punctuation.
    const missComma = /(?<=\p{L})([,;])(?=\p{L})/gu;
    while ((m = missComma.exec(text))) {
      out.push(mk(m.index, 1, { id: 'GL_MISSING_SPACE', message: t('rule_missingSpace'), short: t('rule_missingSpace_short'), replacements: [m[1] + ' '], issueType: 'typographical' }));
    }
    const missDot = /(?<=\p{Ll}{2})([.!?])(?=\p{Lu}\p{Ll})/gu;
    while ((m = missDot.exec(text))) {
      out.push(mk(m.index, 1, { id: 'GL_MISSING_SPACE', message: t('rule_missingSpace'), short: t('rule_missingSpace_short'), replacements: [m[1] + ' '], issueType: 'typographical' }));
    }

    // 4. Sentence should start with a capital letter.
    const startRe = /(?:^|\n)[ \t\u00A0]*(\p{Ll})/gu;
    while ((m = startRe.exec(text))) {
      const idx = m.index + m[0].length - m[1].length;
      const word = (text.slice(idx).match(/^[\p{L}\p{N}]+/u) || [''])[0];
      if (/^(https?|www)$/i.test(word) || /^\p{Ll}+\p{Lu}/u.test(word)) continue; // URLs, iPhone, eBay…
      out.push(capital(idx, word));
    }
    const afterRe = /(?<=[.!?])([ \u00A0]+)(\p{Ll})/gu;
    while ((m = afterRe.exec(text))) {
      const punctIdx = m.index - 1;
      if (text[punctIdx] === '.' && text[punctIdx - 1] === '.') continue; // ellipsis
      const prev = (text.slice(0, punctIdx).match(/([\p{L}.]+)$/u) || ['', ''])[1].toLowerCase();
      if (prev.length <= 1 || ABBREVIATIONS.has(prev) || prev.includes('.')) continue;
      const idx = m.index + m[1].length;
      const word = (text.slice(idx).match(/^[\p{L}\p{N}]+/u) || [''])[0];
      if (/^\p{Ll}+\p{Lu}/u.test(word)) continue;
      out.push(capital(idx, word));
    }
    function capital(idx, word) {
      return mk(idx, word.length, {
        id: 'GL_UPPERCASE_SENTENCE_START',
        message: t('rule_capital'),
        short: t('rule_capital_short'),
        replacements: [word[0].toUpperCase() + word.slice(1)],
        issueType: 'typographical',
      });
    }

    // 5. Repeated word (not for Vietnamese: "từ từ", "dần dần" are correct).
    if (!vi) {
      const rep = /(?<![\p{L}\p{N}])(\p{L}+)([ \u00A0]+)\1(?![\p{L}\p{N}])/giu;
      while ((m = rep.exec(text))) {
        const w = m[1].toLowerCase();
        if (w === 'had' || w === 'that' || w === 'is' || w === 'bye' || w === 'ha' || w === 'no') continue;
        out.push(mk(m.index, m[0].length, { id: 'GL_REPEATED_WORD', message: t('rule_repeat'), short: t('rule_repeat_short'), replacements: [m[1]], issueType: 'duplication' }));
      }
    }

    if (en) {
      // 6. Lowercase pronoun "i".
      const iRe = /(?<![\p{L}\p{N}'’.-])i(?=[ \u00A0]+\p{L}|['’](?:m|d|ll|ve)(?!\p{L}))/gu;
      while ((m = iRe.exec(text))) {
        out.push(mk(m.index, 1, { id: 'GL_LOWERCASE_I', message: t('rule_lowerI'), short: t('rule_capital_short'), replacements: ['I'], issueType: 'typographical' }));
      }

      // 7. a / an.
      const artRe = /(?<![\p{L}\p{N}])(a|an|A|An|AN)([ \u00A0]+)([\p{L}][\p{L}'-]*)/gu;
      while ((m = artRe.exec(text))) {
        const art = m[1];
        const next = m[3];
        if (next.length < 2) continue;
        if (next === next.toUpperCase() && next.length <= 5) continue; // acronyms: an FBI agent
        const vowel = /^[aeiou]/i.test(next);
        const wantAn = (vowel && !AN_EXCEPT.test(next)) || A_EXCEPT.test(next);
        const isAn = art.toLowerCase() === 'an';
        if (wantAn === isAn) continue;
        const repl = matchCase(art, wantAn ? 'an' : 'a');
        out.push(mk(m.index, art.length, { id: 'GL_A_AN', message: t('rule_aan', repl, art), short: t('rule_aan_short'), replacements: [repl], issueType: 'grammar' }));
        artRe.lastIndex = m.index + art.length; // allow overlapping checks
      }

      // 8. Common English misspellings.
      EN_RE.lastIndex = 0;
      while ((m = EN_RE.exec(text))) {
        const fix = matchCase(m[0], EN_MISSPELLINGS[m[0].toLowerCase()]);
        out.push(mk(m.index, m[0].length, { id: 'GL_EN_MISSPELLING', message: t('rule_misspell', fix), short: t('rule_misspell_short'), replacements: [fix], issueType: 'misspelling' }));
      }
    }

    if (vi) {
      VI_RE.lastIndex = 0;
      while ((m = VI_RE.exec(text))) {
        const key = m[0].toLowerCase().replace(/\u00A0/g, ' ');
        const fixBase = VI_MISSPELLINGS[key];
        if (!fixBase) continue;
        const fix = matchCase(m[0], fixBase);
        out.push(mk(m.index, m[0].length, { id: 'GL_VI_MISSPELLING', message: t('rule_viMisspell', fix), short: t('rule_viMisspell_short'), replacements: [fix], issueType: 'misspelling' }));
      }
    }

    return out.sort((a, b) => a.offset - b.offset);
  }

  GL.localRules = { check, isVietnamese, isEnglish };
})(globalThis);

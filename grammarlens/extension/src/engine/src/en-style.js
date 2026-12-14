/*
 * GrammarLens engine – English style and fluency (making sentences sound natural).
 * Ideas taken from popular writing assistants (Grammarly, ProWritingAid, Hemingway, LanguageTool):
 *  - wordy phrases -> concise ones (in order to -> to, make a decision -> decide)
 *  - word combinations that Vietnamese learners often get wrong (do a mistake -> make a mistake)
 *  - “very + weak adjective” -> a stronger word (very tired -> exhausted)
 *  - formal tone (opt-in): contractions, informal words, sentences that start with But/And/So
 *  - the same word used again and again in a paragraph -> synonyms
 *  - passive voice with an agent -> active voice (picky mode)
 */
(function (root) {
  'use strict';
  const E = (root.GLEngine = root.GLEngine || {});
  const ST = (E.enStyle = {});
  const t = (vi, en) => E.t(vi, en);
  const set = (s) => new Set(s.split(/\s+/).filter(Boolean));
  const mc = (a, b) => E.matchCase(a, b);

  const BE_TAG = { be: 'VB', am: 'VBP', are: 'VBP', is: 'VBZ', was: 'VBD', were: 'VBD', been: 'VBN', being: 'VBG', "'m": 'VBP', "'re": 'VBP', "'s": 'VBZ' };
  const HAVE_TAG = { have: 'VB', has: 'VBZ', had: 'VBD', having: 'VBG' };
  const DO_TAG = { do: 'VB', does: 'VBZ', did: 'VBD', done: 'VBN', doing: 'VBG' };
  const AUX_PP = set('have has had having been be is are was were am');

  /** If word w is a form of verb `lemma`, its tag (VB, VBD, VBN, VBG, VBZ), else null. */
  function verbTag(w, lemma, prev) {
    if (lemma === 'be') return BE_TAG[w] || null;
    if (lemma === 'have') return HAVE_TAG[w] || null;
    if (lemma === 'do') return DO_TAG[w] || null;
    if (w === lemma) return 'VB';
    const tags = E.enGrammar.tags(w).filter((x) => x.base === lemma).map((x) => x.tag);
    if (!tags.length) return null;
    if (tags.includes('VBD') && tags.includes('VBN')) return AUX_PP.has(prev) ? 'VBN' : 'VBD';
    return tags[0];
  }

  /* ---------- pattern tables ----------
   * pattern words: “{make}” any form of the verb, “a|an” alternatives, “*” any word,
   * “!that|which” (last) the next word must not be one of these (it is not part of the match).
   * replacement: “{decide}” the verb in the same form, “$2” the 2nd matched word; “;” separates choices. */
  function compile(rows, kind) {
    return rows.map((r) => ({
      pat: r[0]
        .split(' ')
        .map((p) =>
          /^\{.+\}$/.test(p) ? { verb: p.slice(1, -1) } : p === '*' ? { any: true } : p[0] === '!' ? { not: new Set(p.slice(1).split('|')) } : { alt: new Set(p.split('|')) }
        ),
      rep: r[1].split(';'),
      vi: r[2],
      en: r[3],
      kind,
      picky: !!r[4],
    }));
  }

  const W_VI = 'Cụm từ dài dòng; viết gọn hơn mà nghĩa không đổi.';
  const W_EN = 'Wordy phrase; a shorter one says the same.';
  const R_VI = 'Từ thừa (lặp nghĩa).';
  const R_EN = 'Redundant word (the meaning is repeated).';
  const N_VI = 'Dùng một động từ thay cho cả cụm “động từ + danh từ” giúp câu gọn và mạnh hơn.';
  const N_EN = 'One verb is stronger than a “verb + noun” phrase.';
  const WORDY = compile(
    [
      ['in order to', 'to', W_VI, W_EN],
      ['so as to', 'to', W_VI, W_EN],
      ['due to the fact that', 'because', W_VI, W_EN],
      ['owing to the fact that', 'because', W_VI, W_EN],
      ['on account of the fact that', 'because', W_VI, W_EN],
      ['in light of the fact that', 'because', W_VI, W_EN],
      ['in spite of the fact that', 'although', W_VI, W_EN],
      ['despite the fact that', 'although', W_VI, W_EN],
      ['at this point in time', 'now;currently', W_VI, W_EN],
      ['at the present time', 'now;currently', W_VI, W_EN],
      ['at the present moment', 'now;currently', W_VI, W_EN],
      ['in the event that', 'if', W_VI, W_EN],
      ['for the purpose of', 'for;to', W_VI, W_EN],
      ['with the exception of', 'except', W_VI, W_EN],
      ['a large number of', 'many', W_VI, W_EN],
      ['a great number of', 'many', W_VI, W_EN],
      ['a significant number of', 'many', W_VI, W_EN],
      ['a small number of', 'a few', W_VI, W_EN],
      ['the majority of', 'most', W_VI, W_EN],
      ['a majority of', 'most', W_VI, W_EN],
      ['in the near future', 'soon', W_VI, W_EN],
      ['in the vicinity of', 'near', W_VI, W_EN],
      ['in close proximity to', 'near', W_VI, W_EN],
      ['has the ability to', 'can', W_VI, W_EN],
      ['have the ability to', 'can', W_VI, W_EN],
      ['had the ability to', 'could', W_VI, W_EN],
      ['with regard to', 'about;regarding', W_VI, W_EN],
      ['with reference to', 'about;regarding', W_VI, W_EN],
      ['in regard to', 'about;regarding', W_VI, W_EN],
      ['the reason why is that', 'the reason is that', W_VI, W_EN],
      ['the reason is because', 'the reason is that;because', 'Không dùng “the reason is because”; viết “the reason is that” hoặc chỉ “because”.', 'Use “the reason is that” or just “because”.'],
      ['at all times', 'always', W_VI, W_EN],
      ['on a daily basis', 'daily;every day', W_VI, W_EN],
      ['on a regular basis', 'regularly', W_VI, W_EN],
      ['on a weekly basis', 'weekly', W_VI, W_EN],
      ['on a monthly basis', 'monthly', W_VI, W_EN],
      ['on a yearly basis', 'yearly;annually', W_VI, W_EN],
      ['on an annual basis', 'annually', W_VI, W_EN],
      ['in a timely manner', 'promptly;on time', W_VI, W_EN],
      ['until such time as', 'until', W_VI, W_EN],
      ['prior to', 'before', W_VI, W_EN],
      ['subsequent to', 'after', W_VI, W_EN],
      ['in excess of', 'more than', W_VI, W_EN],
      ['there is no doubt that', 'undoubtedly;clearly', W_VI, W_EN],
      ['it goes without saying that', 'clearly', W_VI, W_EN],
      ['as a matter of fact', 'in fact', W_VI, W_EN],
      ['for all intents and purposes', 'effectively', W_VI, W_EN],
      ["in today's modern world", 'today', W_VI, W_EN],
      ["in today's modern society", 'today', W_VI, W_EN],
      ['in this day and age', 'today;nowadays', W_VI, W_EN],
      ['whether or not', 'whether', 'Thường chỉ cần “whether”.', 'Often “whether” alone is enough.', true],
      ['each and every', 'every', R_VI, R_EN],
      ['first and foremost', 'first', R_VI, R_EN],
      ['basic fundamentals', 'fundamentals', R_VI, R_EN],
      ['close proximity', 'proximity', R_VI, R_EN],
      ['completely finished', 'finished', R_VI, R_EN],
      ['absolutely essential', 'essential', R_VI, R_EN],
      ['advance planning', 'planning', R_VI, R_EN],
      ['added bonus', 'bonus', R_VI, R_EN],
      ['unexpected surprise', 'surprise', R_VI, R_EN],
      ['new innovation', 'innovation', R_VI, R_EN],
      ['new innovations', 'innovations', R_VI, R_EN],
      ['{join} together', '{join}', R_VI, R_EN],
      ['{combine} together', '{combine}', R_VI, R_EN],
      ['{collaborate} together', '{collaborate}', R_VI, R_EN],
      ['{cooperate} together', '{cooperate}', R_VI, R_EN],
      ['{postpone} until later', '{postpone}', R_VI, R_EN],
      ['{raise} up', '{raise}', R_VI, R_EN],
      ['{make} a decision !that|which|who|whose', '{decide}', N_VI, N_EN],
      ['{make} an attempt to', '{try} to', N_VI, N_EN],
      ['{give} consideration to', '{consider}', N_VI, N_EN],
      ['{take} into consideration', '{consider}', N_VI, N_EN],
      ['{come} to a conclusion', '{conclude}', N_VI, N_EN],
      ['{reach} a conclusion', '{conclude}', N_VI, N_EN],
      ['{conduct} an investigation into', '{investigate}', N_VI, N_EN],
      ['{conduct} an investigation of', '{investigate}', N_VI, N_EN],
      ['{carry} out an investigation into', '{investigate}', N_VI, N_EN],
      ['{make} improvements to', '{improve}', N_VI, N_EN],
      ['{make} an improvement to', '{improve}', N_VI, N_EN],
      ['{provide} assistance to', '{help};{assist}', N_VI, N_EN],
      ['{give} assistance to', '{help};{assist}', N_VI, N_EN],
      ['{make} a suggestion', '{suggest}', N_VI, N_EN],
      ['{make} a recommendation', '{recommend}', N_VI, N_EN],
      ['{make} an assumption', '{assume}', N_VI, N_EN],
      ['{make} the assumption that', '{assume} that', N_VI, N_EN],
      ['{have} a discussion about', '{discuss}', N_VI, N_EN],
      ['{have} a discussion on', '{discuss}', N_VI, N_EN],
      ['{hold} a discussion about', '{discuss}', N_VI, N_EN],
      ['{have} a tendency to', '{tend} to', N_VI, N_EN],
      ['{make} reference to', '{refer} to', N_VI, N_EN],
      ['{make} use of', '{use}', N_VI, N_EN],
      ['{be} in agreement with', '{agree} with', N_VI, N_EN],
      ['{be} of the opinion that', '{believe} that', N_VI, N_EN],
      ['{make} a contribution to', '{contribute} to', N_VI, N_EN],
      ['{give} an explanation of', '{explain}', N_VI, N_EN],
      ['{give} an explanation for', '{explain}', N_VI, N_EN],
      ['{perform} an analysis of', '{analyze}', N_VI, N_EN],
      ['{conduct} an analysis of', '{analyze}', N_VI, N_EN],
      ['{carry} out an analysis of', '{analyze}', N_VI, N_EN],
      ['{make} a comparison between', '{compare}', N_VI, N_EN],
      ['{make} a comparison of', '{compare}', N_VI, N_EN],
      ['{make} changes to', '{change}', N_VI, N_EN],
      ['{make} a change to', '{change}', N_VI, N_EN],
      ['{be} in need of', '{need}', N_VI, N_EN],
      ['{be} aware of the fact that', '{know} that', N_VI, N_EN],
      ['{make} an announcement', '{announce}', N_VI, N_EN],
      ['{make} a request for', '{request}', N_VI, N_EN],
      ['{put} an end to', '{end}', N_VI, N_EN],
      ['{have} an effect on', '{affect}', N_VI, N_EN],
      ['{have} a negative effect on', '{harm};{hurt}', N_VI, N_EN],
      ['{take} action', '{act}', N_VI, N_EN],
    ],
    'wordy'
  );

  const C_VI = (right) => `Người bản ngữ nói “${right}”. Đây là lỗi kết hợp từ hay gặp khi dịch từ tiếng Việt.`;
  const C_EN = (right) => `Native speakers say “${right}”.`;
  const coll = (pat, rep, ex) => [pat, rep, C_VI(ex || rep.split(';')[0].replace(/\{(\w+)\}/g, '$1')), C_EN(ex || rep.split(';')[0].replace(/\{(\w+)\}/g, '$1'))];
  const PRON_O = 'me|him|her|us|them|you';
  const POSS = 'my|your|his|her|our|their';
  const COLLOC = compile(
    [
      coll('{make} homework', '{do} homework'),
      coll(`{make} ${POSS}|the homework`, '{do} $2 homework', 'do homework'),
      coll('{do} a mistake', '{make} a mistake'),
      coll('{do} mistakes', '{make} mistakes'),
      coll('{do} many|some|few|several|no|the|these|those|two|three mistakes', '{make} $2 mistakes', 'make mistakes'),
      coll('{do} a lot of mistakes', '{make} a lot of mistakes', 'make mistakes'),
      coll('{do} a decision', '{make} a decision'),
      coll('{do} progress', '{make} progress'),
      coll('{do} money', '{make} money'),
      coll('{do} a noise', '{make} a noise'),
      coll('{do} noise', '{make} noise'),
      coll('{do} an effort', '{make} an effort'),
      coll('{do} efforts', '{make} efforts'),
      coll('{do} a plan', '{make} a plan'),
      coll('{do} plans', '{make} plans'),
      coll('{do} friends', '{make} friends'),
      coll('{do} a party', '{have} a party;{throw} a party', 'have / throw a party'),
      coll('{do} a phone call', '{make} a phone call'),
      coll('{do} a call', '{make} a call'),
      coll('{make} research', '{do} research'),
      coll('{make} business', '{do} business'),
      coll('{make} exercise', '{do} exercise'),
      coll('{make} exercises', '{do} exercises'),
      coll('{make} the dishes', '{do} the dishes'),
      coll('{make} the shopping', '{do} the shopping'),
      coll('{make} the housework', '{do} the housework'),
      coll('{make} the laundry', '{do} the laundry'),
      coll('{make} damage', '{do} damage;{cause} damage'),
      coll('{make} harm', '{do} harm'),
      coll(`{make} ${PRON_O} a favor|favour`, '{do} $2 a $4', 'do someone a favour'),
      coll('{make} a photo', '{take} a photo'),
      coll('{make} photos', '{take} photos'),
      coll('{make} a picture', '{take} a picture'),
      coll('{make} pictures', '{take} pictures'),
      coll('{make} an exam', '{take} an exam'),
      coll('{learn} knowledge', '{gain} knowledge;{acquire} knowledge'),
      coll('{learn} more|new|a lot of knowledge', '{gain} $2 knowledge', 'gain knowledge'),
      coll('{say} a lie', '{tell} a lie'),
      coll('{say} lies', '{tell} lies'),
      coll('{say} the truth', '{tell} the truth'),
      coll('{say} a story', '{tell} a story'),
      coll('{say} a joke', '{tell} a joke'),
      coll('{say} jokes', '{tell} jokes'),
      coll(`{say} ${PRON_O} that|about`, '{tell} $2 $3', 'tell someone'),
      coll('{open} the light|lights|tv|television|radio|fan|computer|laptop', '{turn} on the $3', 'turn on'),
      coll('{close} the light|lights|tv|television|radio|fan|computer|laptop', '{turn} off the $3', 'turn off'),
      coll('strong|big rain', 'heavy rain'),
      coll('strong|big traffic', 'heavy traffic'),
      coll('expensive price|prices', 'high $2', 'high prices'),
      coll('cheap price|prices', 'low $2', 'low prices'),
      coll('{go} to home', '{go} home'),
      coll('{come} to home', '{come} home'),
      coll('{get} to home', '{get} home'),
      coll('{arrive} to home', '{arrive} home'),
      coll('{go} to abroad', '{go} abroad'),
      coll('{go} to downtown', '{go} downtown'),
      coll('{go} to there', '{go} there'),
      coll('{reach} to the|a|an', '{reach} $3', 'reach + place (no “to”)'),
      coll('{arrive} to the|a|an', '{arrive} at $3;{arrive} in $3', 'arrive at / in'),
      coll('{arrive} to', '{arrive} in;{arrive} at', 'arrive in / at'),
      coll('{enter} into the|a room|classroom|class|building|house|office|hall', '{enter} $3 $4', 'enter + place (no “into”)'),
      coll('{explain} about', '{explain}'),
      coll('{emphasize} on', '{emphasize}'),
      coll('{emphasise} on', '{emphasise}'),
      coll('lacks|lacked|lacking of', '$1', 'lack + noun (no “of”) when lack is a verb'),
      coll(`{contact} with ${PRON_O}`, '{contact} $3', 'contact someone'),
      coll('{listen} music', '{listen} to music'),
      coll('{listen} the|my|your|his|her|our|their', '{listen} to $2', 'listen to'),
      coll(`{wait} ${PRON_O}`, '{wait} for $2', 'wait for'),
      coll('according to my opinion', 'in my opinion'),
      coll('can able to', 'can;am able to', 'can / be able to'),
      coll('could able to', 'could;was able to', 'could / was able to'),
      coll('different with', 'different from'),
      coll('responsible of', 'responsible for'),
      coll('afraid with', 'afraid of'),
      coll('addicted with', 'addicted to'),
      coll(`{make} ${PRON_O} to`, '{make} $2', 'make someone do (no “to”)'),
      coll(`{let} ${PRON_O} to`, '{let} $2', 'let someone do (no “to”)'),
      coll('how do|does|did it|this|that|he|she|they|you|we|i look like', 'what $2 $3 look like', 'what … look like'),
    ],
    'colloc'
  );

  const STRONG = {
    good: 'excellent;great;outstanding', bad: 'terrible;awful;dreadful', big: 'huge;enormous;massive', large: 'huge;vast;enormous',
    small: 'tiny;minute', little: 'tiny', important: 'crucial;essential;vital', happy: 'delighted;thrilled;overjoyed',
    sad: 'miserable;heartbroken;devastated', tired: 'exhausted;worn out', hungry: 'starving;famished', angry: 'furious;enraged',
    cold: 'freezing;icy', hot: 'scorching;boiling;sweltering', beautiful: 'stunning;gorgeous;breathtaking', pretty: 'beautiful;gorgeous',
    ugly: 'hideous', scared: 'terrified;petrified', afraid: 'terrified', difficult: 'challenging;arduous;tough', easy: 'effortless;simple',
    quick: 'rapid;swift', old: 'ancient;aged', clean: 'spotless', dirty: 'filthy', interesting: 'fascinating;captivating',
    boring: 'tedious;dull', smart: 'brilliant', clever: 'brilliant;ingenious', funny: 'hilarious', rich: 'wealthy;affluent',
    poor: 'destitute;impoverished', crowded: 'packed;overcrowded', quiet: 'silent;hushed', loud: 'deafening;thunderous',
    clear: 'obvious;evident;crystal clear', surprised: 'astonished;amazed', excited: 'thrilled;ecstatic', worried: 'anxious;distressed',
    necessary: 'essential;vital', useful: 'invaluable;indispensable', strong: 'powerful;mighty;robust', weak: 'feeble;frail',
    careful: 'meticulous;cautious', short: 'brief', long: 'lengthy;extensive', serious: 'severe;grave', simple: 'basic;straightforward',
    expensive: 'costly;exorbitant', cheap: 'inexpensive', common: 'widespread;prevalent', bright: 'brilliant;dazzling',
    wet: 'soaked;drenched', dry: 'arid;parched', nice: 'lovely;delightful', busy: 'swamped;hectic', sure: 'certain;positive',
    tasty: 'delicious', delicious: 'exquisite;mouth-watering', shy: 'timid', brave: 'fearless;courageous', calm: 'serene;tranquil',
    confused: 'bewildered;baffled', sleepy: 'drowsy', thirsty: 'parched', painful: 'agonizing;excruciating', friendly: 'warm;welcoming',
    kind: 'generous;compassionate', tidy: 'immaculate;spotless', fast: 'rapid;swift',
  };

  const CONTRACTIONS = {
    "don't": 'do not', "doesn't": 'does not', "didn't": 'did not', "can't": 'cannot', "won't": 'will not', "wouldn't": 'would not',
    "shouldn't": 'should not', "couldn't": 'could not', "isn't": 'is not', "aren't": 'are not', "wasn't": 'was not', "weren't": 'were not',
    "haven't": 'have not', "hasn't": 'has not', "hadn't": 'had not', "mustn't": 'must not', "needn't": 'need not', "shan't": 'shall not',
    "i'm": 'I am', "you're": 'you are', "we're": 'we are', "they're": 'they are', "i've": 'I have', "you've": 'you have', "we've": 'we have',
    "they've": 'they have', "i'll": 'I will', "you'll": 'you will', "he'll": 'he will', "she'll": 'she will', "we'll": 'we will',
    "they'll": 'they will', "it'll": 'it will', "i'd": 'I would;I had', "you'd": 'you would;you had', "he'd": 'he would;he had',
    "she'd": 'she would;she had', "we'd": 'we would;we had', "they'd": 'they would;they had', "it's": 'it is;it has',
    "he's": 'he is;he has', "she's": 'she is;she has', "that's": 'that is', "there's": 'there is', "what's": 'what is',
    "let's": 'let us', "here's": 'here is', "who's": 'who is',
  };
  const I_VI = 'Từ thân mật/khẩu ngữ; văn bản trang trọng nên dùng từ khác.';
  const I_EN = 'Informal; use a more formal word in formal writing.';
  const INFORMAL = compile(
    [
      ['gonna', 'going to', I_VI, I_EN],
      ['wanna', 'want to', I_VI, I_EN],
      ['gotta', 'have to;must', I_VI, I_EN],
      ['kinda', 'somewhat;kind of', I_VI, I_EN],
      ['sorta', 'somewhat;sort of', I_VI, I_EN],
      ['yeah|yep', 'yes', I_VI, I_EN],
      ['nope', 'no', I_VI, I_EN],
      ['kids', 'children', I_VI, I_EN],
      ['kid', 'child', I_VI, I_EN],
      ['guys', 'everyone;people', I_VI, I_EN],
      ['stuff', 'things;materials;items', I_VI, I_EN],
      ['awesome', 'excellent;impressive', I_VI, I_EN],
      ['a lot of', 'many;much;a great deal of', I_VI, I_EN],
      ['lots of', 'many;much;numerous', I_VI, I_EN],
      ['totally', 'completely;entirely', I_VI, I_EN],
      ['boss', 'manager;supervisor', I_VI, I_EN],
      ['{find} out', '{discover};{determine}', I_VI, I_EN],
      ['{figure} out', '{determine};{work} out', I_VI, I_EN],
      ['{come} up with', '{devise};{propose}', I_VI, I_EN],
      ['{get} rid of', '{eliminate};{remove}', I_VI, I_EN],
      ['{look} into', '{investigate};{examine}', I_VI, I_EN],
      ['{go} up', '{increase};{rise}', I_VI, I_EN],
      ['{go} down', '{decrease};{decline}', I_VI, I_EN],
      ['{point} out', '{indicate};{note}', I_VI, I_EN],
      ['{talk} about', '{discuss}', I_VI, I_EN],
      ['{think} about', '{consider}', I_VI, I_EN],
      ['{help} out', '{assist}', I_VI, I_EN],
      ['{check} out', '{examine}', I_VI, I_EN],
      ['{carry} on', '{continue}', I_VI, I_EN],
      ['{put} off', '{postpone}', I_VI, I_EN],
      ['{give} up', '{abandon};{stop}', I_VI, I_EN],
      ['{get} better', '{improve}', I_VI, I_EN],
      ['{get} worse', '{deteriorate};{worsen}', I_VI, I_EN],
      ['{deal} with', '{handle};{address}', I_VI, I_EN],
      ['{bring} about', '{cause}', I_VI, I_EN],
      ['{cut} down on', '{reduce}', I_VI, I_EN],
      ['{show} up', '{appear};{arrive}', I_VI, I_EN],
    ],
    'informal'
  );
  // Academic upgrades (formal tone only): everyday verbs -> the words used in reports and essays.
  const A_VI = 'Trong bài luận/báo cáo, từ này có cách nói học thuật hơn.';
  const A_EN = 'Reports and essays usually use a more academic word here.';
  const ACADEMIC = compile(
    [
      ['{get} information|data|results|feedback|approval|permission|access|funding|support|evidence', '{obtain} $2', A_VI, A_EN],
      ['{show} that', '{demonstrate} that;{indicate} that', A_VI, A_EN],
      ['{look} at', '{examine};{consider}', A_VI, A_EN],
      ['{try} to', '{attempt} to', A_VI, A_EN],
      ['{keep} up', '{maintain}', A_VI, A_EN],
      ['{find} that', '{discover} that;{observe} that', A_VI, A_EN],
      ['{need} to', '{require} to;{have} to', A_VI, A_EN, true],
      ['big !data|deal|bang', 'significant;substantial;major', A_VI, A_EN],
      ['very important', 'crucial;essential', A_VI, A_EN],
      ['a lot', 'considerably;substantially', A_VI, A_EN],
    ],
    'academic'
  );
  const START_FORMAL = { but: 'However,', and: 'In addition,;Moreover,', so: 'Therefore,;Thus,', plus: 'In addition,', also: 'In addition,' };

  /** Try pattern p at token i; returns { end, rep: [string] } or null. */
  function tryPat(c, p, i) {
    const { T, n, W, isW } = c;
    let tag = null;
    let k = i;
    for (const part of p.pat) {
      if (part.not) {
        if (part.not.has(W(k))) return null; // look-ahead only
        continue;
      }
      if (k >= n) return null;
      const w = W(k);
      if (part.verb) {
        if (!isW(k)) return null;
        const tg = verbTag(w, part.verb, W(k - 1));
        if (!tg) return null;
        if (tag == null) tag = tg;
      } else if (part.any) {
        if (!isW(k)) return null;
      } else if (!part.alt.has(w)) return null;
      k++;
    }
    const end = k - 1;
    const rep = p.rep.map((r) => {
      const words = r.split(' ').map((x) => {
        if (/^\{\w+\}$/.test(x)) {
          const v = x.slice(1, -1);
          if (tag === 'VBP') return v === 'be' ? T[i].text : v;
          return E.enGrammar.verbForm(v, tag || 'VB');
        }
        if (/^\$\d$/.test(x)) return T[i + Number(x[1]) - 1].text;
        return x;
      });
      return mc(T[i].text, words.join(' '));
    });
    return { end, rep };
  }

  const MASS = set('data information advice research equipment money time furniture knowledge evidence progress traffic water feedback software');
  function runTable(c, table, id, type, short) {
    const { T, n, isW, push } = c;
    for (let i = 0; i < n; i++) {
      if (!isW(i) || T[i].styled) continue;
      for (const p of table) {
        if (p.picky && !c.opts.picky) continue;
        const r = tryPat(c, p, i);
        if (!r) continue;
        let busy = false;
        for (let k = i; k <= r.end; k++) if (T[k].styled || T[k].skipSpell) busy = true;
        if (busy) break;
        let rep = r.rep;
        let msg = t(p.vi, p.en);
        // “a large number of data” – number is for countable nouns
        if (rep[0] === 'many' && (MASS.has(c.W(r.end + 1)) || E.enGrammar.lex().uncountable.has(c.W(r.end + 1)))) {
          rep = ['much', 'a large amount of'].map((x) => mc(T[i].text, x));
          msg = t(`“${c.W(r.end + 1)}” là danh từ không đếm được: dùng “much” hoặc “a large amount of”, không dùng “number of”.`, `“${c.W(r.end + 1)}” is uncountable: use “much” or “a large amount of”.`);
        }
        push(i, r.end, { id, type, short: short(), message: msg, replacements: rep });
        for (let k = i; k <= r.end; k++) T[k].styled = true;
        break;
      }
    }
  }

  /** Style checks for one English sentence. */
  ST.check = function (sent, opts) {
    const out = [];
    const c = E.enGrammar.ctxOf(sent, out, opts || {});
    const { T, n, W, isW, push } = c;
    runTable(c, COLLOC, 'EN_COLLOCATION', 'grammar', () => t('Kết hợp từ chưa tự nhiên', 'Unnatural word combination'));

    // “I am agree” -> “I agree”; “he is not agree” -> “he does not agree”
    for (let i = 0; i + 1 < n; i++) {
      const be = W(i);
      if (!set('am is are was were').has(be) || T[i].styled) continue;
      const neg = W(i + 1) === 'not';
      const j = neg ? i + 2 : i + 1;
      if (W(j) !== 'agree' && W(j) !== 'disagree') continue;
      const verb = W(j);
      const past = be === 'was' || be === 'were';
      let rep;
      if (neg) rep = (past ? 'did' : be === 'is' ? 'does' : 'do') + ' not ' + verb;
      else rep = past ? verb + 'd' : be === 'is' ? verb + 's' : verb;
      push(i, j, {
        id: 'EN_BE_AGREE',
        type: 'grammar',
        short: t('“agree” là động từ', '“agree” is a verb'),
        message: t('“agree” đã là động từ (đồng ý), không dùng với “am/is/are”.', '“agree” is a verb; it does not take “am/is/are”.'),
        replacements: [mc(T[i].text, rep)],
      });
      for (let k = i; k <= j; k++) T[k].styled = true;
    }

    // “look forward to meet you” -> “meeting”
    for (let i = 0; i + 3 < n; i++) {
      if (!verbTag(W(i), 'look', W(i - 1)) || W(i + 1) !== 'forward' || W(i + 2) !== 'to') continue;
      const v = W(i + 3);
      if (!isW(i + 3) || T[i + 3].styled || !E.enGrammar.tags(v).some((x) => x.tag === 'VB' && x.base === v)) continue;
      const nounToo = E.enGrammar.lex().nouns.has(v);
      if (nounToo && !set('with you me him her us them the a an your our their from to this that it').has(W(i + 4))) continue;
      push(i + 3, i + 3, {
        id: 'EN_LOOK_FORWARD_TO',
        type: 'grammar',
        short: t('Sau “look forward to” dùng V-ing', '“look forward to” + -ing'),
        message: t('Trong “look forward to”, “to” là giới từ nên động từ sau nó thêm -ing.', 'In “look forward to”, “to” is a preposition, so the verb takes -ing.'),
        replacements: [mc(T[i + 3].text, E.enGrammar.verbForm(v, 'VBG'))],
      });
      T[i + 3].styled = true;
    }

    runTable(c, WORDY, 'EN_WORDY', 'style', () => t('Diễn đạt dài dòng', 'Wordy'));

    // very + weak adjective -> a stronger adjective
    for (let i = 0; i + 1 < n; i++) {
      const w = W(i);
      if ((w !== 'very' && w !== 'really') || T[i].styled || T[i + 1].styled || T[i + 1].skipSpell) continue;
      const adj = W(i + 1);
      const strong = STRONG[adj];
      if (!strong || !isW(i + 1) || W(i - 1) === 'not' || W(i + 2) === '-') continue;
      if (adj === 'long' && W(i + 2) === 'time') continue;
      push(i, i + 1, {
        id: 'EN_WEAK_ADJECTIVE',
        type: 'style',
        short: t('Dùng từ mạnh hơn', 'Use a stronger word'),
        message: t(`Thay “${w} ${adj}” bằng một tính từ mạnh hơn giúp câu tự nhiên và gọn hơn.`, `A stronger adjective is more vivid than “${w} ${adj}”.`),
        replacements: strong.split(';').map((s) => mc(T[i].text, s)),
      });
      T[i].styled = T[i + 1].styled = true;
    }

    if (c.opts.tone === 'formal') {
      for (let i = 0; i < n; i++) {
        if (!isW(i) || T[i].styled || T[i].skipSpell) continue;
        const rep = CONTRACTIONS[W(i)];
        if (!rep) continue;
        push(i, i, {
          id: 'EN_CONTRACTION',
          type: 'style',
          short: t('Viết đầy đủ (trang trọng)', 'Avoid contractions'),
          message: t('Văn bản trang trọng/học thuật không dùng dạng rút gọn.', 'Formal writing avoids contractions.'),
          replacements: rep.split(';').map((s) => (s[0] === 'I' ? s : mc(T[i].text, s))),
        });
        T[i].styled = true;
      }
      runTable(c, INFORMAL, 'EN_INFORMAL', 'style', () => t('Từ khẩu ngữ', 'Informal word'));
      runTable(c, ACADEMIC, 'EN_ACADEMIC_WORD', 'style', () => t('Từ học thuật hơn', 'More academic word'));
      const first = T.findIndex((x) => x.type === 'word');
      if (first >= 0 && T[first].sentenceStart && !T[first].styled && START_FORMAL[W(first)] && W(first + 1) !== ',' && !sent.looseStart) {
        const w = W(first);
        push(first, first, {
          id: 'EN_FORMAL_SENTENCE_START',
          type: 'style',
          short: t('Mở câu trang trọng hơn', 'Formal sentence start'),
          message: t(`Văn trang trọng thường không mở câu bằng “${T[first].text}”.`, `Formal writing rarely starts a sentence with “${T[first].text}”.`),
          replacements: START_FORMAL[w].split(';'),
        });
      }
    }
    return out;
  };

  /* ---------- passive voice -> active (picky) ---------- */
  const SUBJ_OF = { him: 'he', her: 'she', them: 'they', us: 'we', me: 'I' };
  const OBJ_OF = { he: 'him', she: 'her', they: 'them', we: 'us', i: 'me' };
  const LOWER_START = set('the a an this that these those my your his her its our their some many most all each every no one');
  const BY_NOT_AGENT = set(
    'hand mistake accident chance car bus train plane air sea land road rail boat ship bike bicycle taxi foot email e-mail phone telephone post mail fax far now then default design nature birth heart law force night day credit cash cheque check courier hand-delivery'
  );
  const BY_THE_NOT_AGENT = set('way time end beginning middle start hour day week month year');
  ST.passive = function (sent, opts) {
    if (!opts || !opts.picky) return null;
    const T = sent.tokens;
    const n = T.length;
    const W = (i) => (i >= 0 && i < n ? T[i].lower : '');
    const isW = (i) => i >= 0 && i < n && T[i].type === 'word';
    if (!/^[.!?]$/.test(T[n - 1].text)) return null; // only full sentences
    const last = n - 2;
    for (let b = 1; b + 3 <= last; b++) {
      const be = W(b);
      if (!set('was were is are').has(be)) continue;
      const vbn = W(b + 1);
      const base = (E.enGrammar.tags(vbn).find((x) => x.tag === 'VBN') || {}).base;
      if (!base || W(b + 2) !== 'by') continue;
      const subj = T.slice(0, b);
      const agent = T.slice(b + 3, last + 1);
      // “written by hand”, “sent by email”, “by far”: a way or a time, not who did it.
      if (BY_NOT_AGENT.has(W(b + 3)) || (W(b + 3) === 'the' && BY_THE_NOT_AGENT.has(W(b + 4)))) return null;
      if (subj.length > 6 || agent.length < 1 || agent.length > 4) return null;
      if (!subj.every((x) => x.type === 'word') || !agent.every((x) => x.type === 'word')) return null;
      if (!T[0].sentenceStart || sent.looseStart) return null;
      let ag = agent.map((x) => x.text).join(' ');
      const agLow = agent.length === 1 ? agent[0].lower : '';
      if (SUBJ_OF[agLow]) ag = SUBJ_OF[agLow];
      const agPlural = agent.length > 1 && agent.some((x) => x.lower === 'and');
      const ofAt = agent.findIndex((x) => x.lower === 'of');
      const lastAg = agent[ofAt > 0 ? ofAt - 1 : agent.length - 1].lower;
      let tag;
      if (be === 'was' || be === 'were') tag = 'VBD';
      else tag = set('i you we they').has(ag.toLowerCase()) || agPlural || E.enGrammar.isNounPl(lastAg) ? 'VB' : 'VBZ';
      const verb = E.enGrammar.verbForm(base, tag);
      let sj = subj.map((x) => x.text);
      const s0 = subj[0].lower;
      if (subj.length === 1 && OBJ_OF[s0]) sj = [OBJ_OF[s0]];
      else if (LOWER_START.has(s0)) sj[0] = sj[0].toLowerCase();
      const value = E.capitalize(ag) + ' ' + verb + ' ' + sj.join(' ');
      return E.match({
        start: T[0].start,
        end: T[last].end,
        id: 'EN_PASSIVE_VOICE',
        type: 'style',
        short: t('Câu bị động', 'Passive voice'),
        message: t('Câu bị động có người thực hiện (“by …”). Viết chủ động thường rõ và mạnh hơn.', 'Passive voice with “by …”; the active voice is usually clearer.'),
        replacements: [value],
      });
    }
    return null;
  };

  /* ---------- the same word again and again ---------- */
  const OVERUSED = set(
    'important good bad big great nice interesting amazing huge also however therefore show shows showed shown improve improves improved increase increases increased help helps helped problem problems thing things many significant effective crucial essential clearly especially moreover furthermore beautiful difficult easy happy sad different various useful successful popular major main key strong'
  );
  ST.repeats = function (tokens) {
    const out = [];
    const seen = new Map(); // lemma -> index of last use (word count)
    let wc = 0;
    for (let i = 0; i < tokens.length; i++) {
      const tk = tokens[i];
      if (tk.type !== 'word') continue;
      wc++;
      const w = tk.lower;
      if (!OVERUSED.has(w)) continue;
      const tags = E.enGrammar.tags(w).filter((x) => x.tag !== 'VB');
      const lemma = tags.length ? tags[0].base : E.enGrammar.lex().plural.get(w) || w;
      const prev = seen.get(lemma);
      seen.set(lemma, wc);
      if (prev == null || wc - prev > 30 || tk.skipSpell || tk.styled) continue;
      if (!tk.sentenceStart && /^\p{Lu}/u.test(tk.text)) continue; // part of a name or a defined term
      const before = i > 0 && tokens[i - 1].type === 'word' ? tokens[i - 1].text : '';
      const syn = E.syn.forWord(tk.text, before).slice(0, 4);
      if (!syn.length) continue;
      out.push(
        E.match({
          start: tk.start,
          end: tk.end,
          id: 'EN_REPEATED_WORD',
          type: 'style',
          short: t('Lặp từ gần nhau', 'Repeated word'),
          message: t(`“${tk.text}” vừa được dùng ngay trước đó. Thử một từ đồng nghĩa để câu văn đa dạng hơn.`, `“${tk.text}” was used just before. Try a synonym for variety.`),
          replacements: syn,
        })
      );
      tk.styled = true;
    }
    return out;
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);

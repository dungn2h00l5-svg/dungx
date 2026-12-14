/*
 * GrammarLens engine – Vietnamese style (câu văn tự nhiên, đúng ngữ pháp hơn).
 *  - teencode / viết tắt trong văn viết: ko, dc, mn, ntn… -> không, được, mọi người, như thế nào
 *  - từ thừa, lặp nghĩa: rất là, tái … lại, ngày càng … hơn, hầu hết tất cả, các quý vị…
 *  - “được” thừa trước động từ không có nghĩa bị động: được diễn ra -> diễn ra
 *  - câu thiếu chủ ngữ: “Qua bài thơ đã cho thấy …” -> “Bài thơ đã cho thấy …”
 *  - lối bị động dịch từ tiếng Anh: “được viết bởi Nam Cao” -> “do Nam Cao viết”
 */
(function (root) {
  'use strict';
  const E = (root.GLEngine = root.GLEngine || {});
  const V = E.vi;
  const t = (vi, en) => E.t(vi, en);
  const nfc = (s) => s.normalize('NFC').toLowerCase();

  const TEEN = {
    ko: 'không', k: 'không', kh: 'không', khg: 'không', hok: 'không', hem: 'không', dc: 'được', đc: 'được', dk: 'được', j: 'gì',
    vs: 'với', mn: 'mọi người', mng: 'mọi người', ntn: 'như thế nào', r: 'rồi', trc: 'trước', mk: 'mình', cx: 'cũng', cg: 'cũng',
    lm: 'làm', ns: 'nói', đag: 'đang', dag: 'đang', bít: 'biết', bik: 'biết', nhìu: 'nhiều', thik: 'thích', iu: 'yêu', wá: 'quá',
    ng: 'người', bn: 'bạn', bh: 'bây giờ', hnay: 'hôm nay', hqua: 'hôm qua', ae: 'anh em', z: 'vậy', zậy: 'vậy', vậy: null,
    tks: 'cảm ơn', thks: 'cảm ơn', ok: null, nc: 'nói chuyện', ngta: 'người ta', kq: 'kết quả', đt: 'điện thoại',
  };

  // 0. teencode – before the spelling checks so “ko” is not read as a misspelt “co”
  V.preRules.push(function teencode(c) {
    const { T, n, isW, push } = c;
    for (let i = 0; i < n; i++) {
      if (!isW(i) || T[i].done) continue;
      const raw = T[i].text;
      const w = nfc(raw);
      const full = TEEN[w];
      if (!full) continue;
      if (raw !== raw.toLowerCase() && raw.length > 1 && E.isUpper(raw)) continue; // VS, KQ: acronyms
      const nx = T[i + 1];
      if (nx && nx.text === '.' && w.length <= 2) continue; // “k.” “ng.” abbreviations in lists
      if (w.length === 1 && (i === 0 || !isW(i - 1))) continue; // a lone letter at the start: “r = 5”
      if (w === 'k' && T[i - 1] && T[i - 1].type === 'num') continue; // 5k
      push(i, i, {
        id: 'VI_TEENCODE',
        type: 'style',
        short: t('Viết tắt / teencode', 'Chat abbreviation'),
        message: t(`Văn viết nên dùng từ đầy đủ “${full}” thay cho “${raw}”.`, `Write “${full}” in full instead of “${raw}”.`),
        replacements: [E.matchCase(raw, full)],
      });
    }
  });

  /** Words from i: does the sequence match `words` (array of lower-case syllables)? */
  function seq(T, i, words) {
    for (let k = 0; k < words.length; k++) {
      const tk = T[i + k];
      if (!tk || tk.type !== 'word' || nfc(tk.text) !== words[k] || tk.done) return false;
      if (k > 0 && !tk.spaceBefore) return false;
    }
    return true;
  }

  const R_VI = 'Từ thừa, lặp nghĩa; bỏ đi câu gọn và tự nhiên hơn.';
  const R_EN = 'Redundant words; the sentence is tighter without them.';
  // [phrase, replacement(s) separated by “;”]
  const REDUNDANT = [
    ['rất là', 'rất'],
    ['cực kỳ là', 'cực kỳ'],
    ['cực kì là', 'cực kì'],
    ['vô cùng là', 'vô cùng'],
    ['các quý vị', 'quý vị'],
    ['hầu hết tất cả', 'hầu hết;tất cả'],
    ['tất cả mọi', 'mọi;tất cả'],
    ['nhiều các', 'nhiều'],
    ['những các', 'các;những'],
    ['các những', 'những;các'],
    ['mục đích là nhằm', 'mục đích là;nhằm'],
    ['lý do là bởi vì', 'lý do là'],
    ['lí do là bởi vì', 'lí do là'],
    ['lý do là vì', 'lý do là;vì'],
    ['lí do là vì', 'lí do là;vì'],
    ['chẳng hạn như là', 'chẳng hạn như'],
    ['ví dụ như là', 'ví dụ như'],
    ['đầu tiên trước hết', 'trước hết;đầu tiên'],
    ['tự bản thân mình', 'bản thân mình'],
  ].map((r) => ({ words: r[0].split(' '), rep: r[1].split(';') }));

  const DUOC_NOT_PASSIVE = new Set(['diễn ra', 'xảy ra', 'tồn tại', 'trở thành', 'trở nên']);
  const LEAD = [['thông', 'qua'], ['qua'], ['với'], ['bằng'], ['nhờ', 'có'], ['nhờ'], ['trong']];
  const SHOW_VERBS = [
    'cho thấy', 'cho ta thấy', 'cho chúng ta thấy', 'thể hiện', 'chứng tỏ', 'nói lên', 'phản ánh', 'giúp', 'giúp cho', 'khắc họa', 'khắc hoạ', 'làm cho', 'khiến', 'mang lại', 'đem lại', 'đã cho thấy', 'đã thể hiện', 'đã giúp', 'đã khắc họa', 'đã khắc hoạ', 'đã nói lên', 'đã phản ánh', 'đã mang lại',
  ].map((s) => s.split(' '));

  const STOP = new Set('và nhưng rồi thì mà cũng hay hoặc còn lại vẫn đã sẽ đang'.split(' '));
  V.postRules.push(function style(c) {
    const { T, n, isW, push } = c;

    // phrases
    for (let i = 0; i < n; i++) {
      if (!isW(i)) continue;
      for (const p of REDUNDANT) {
        if (!seq(T, i, p.words)) continue;
        const end = i + p.words.length - 1;
        push(i, end, {
          id: 'VI_REDUNDANT',
          type: 'style',
          short: t('Từ thừa', 'Redundant'),
          message: t(R_VI, R_EN),
          replacements: p.rep.map((r) => E.matchCase(T[i].text, r)),
        });
        break;
      }
    }

    // tái … lại / ngày càng … hơn / rất … lắm: drop the second word
    const pairs = [
      [['tái'], 'lại', 2, 'Tiền tố “tái” đã có nghĩa “lại”.', '“tái” already means “again”.'],
      [['ngày', 'càng'], 'hơn', 3, '“ngày càng” đã chỉ mức độ tăng dần, không cần “hơn”.', '“ngày càng” already means “more and more”.'],
      [['rất'], 'lắm', 2, 'Không dùng “rất” và “lắm” cùng lúc.', '“rất” and “lắm” both mean “very”.'],
    ];
    for (const [lead, tail, max, vi, en] of pairs) {
      for (let i = 0; i < n; i++) {
        if (!seq(T, i, lead)) continue;
        const s = i + lead.length;
        for (let k = s + 1; k <= s + max && k < n; k++) {
          if (!isW(k - 1) || STOP.has(nfc(T[k - 1].text))) break;
          if (isW(k) && nfc(T[k].text) === tail && !T[k].done && !T[k - 1].done) {
            if (tail === 'hơn' && isW(k + 1) && nfc(T[k + 1].text) !== 'nữa') break; // “ngày càng nhiều hơn người khác”: leave it
            push(k - 1, k, {
              id: 'VI_REDUNDANT',
              type: 'style',
              short: t('Từ thừa', 'Redundant'),
              message: t(vi, en),
              replacements: [T[k - 1].text],
            });
            break;
          }
          if (!isW(k)) break;
        }
      }
    }

    // “được diễn ra” -> “diễn ra”
    for (let i = 0; i + 2 < n; i++) {
      if (!isW(i) || nfc(T[i].text) !== 'được' || T[i].done) continue;
      const two = isW(i + 2) ? nfc(T[i + 1].text) + ' ' + nfc(T[i + 2].text) : '';
      if (!DUOC_NOT_PASSIVE.has(two) || T[i + 1].done) continue;
      push(i, i + 2, {
        id: 'VI_DUOC_REDUNDANT',
        type: 'grammar',
        short: t('Thừa “được”', 'Extra “được”'),
        message: t(`“${two}” không mang nghĩa bị động nên không đi với “được”.`, `“${two}” is not passive, so “được” is not needed.`),
        replacements: [E.matchCase(T[i].text, T[i + 1].text + ' ' + T[i + 2].text)],
      });
    }

    // missing subject: “Qua bài thơ đã cho thấy …”
    const first = T.findIndex((x) => x.type === 'word');
    if (first === 0 && T[0].sentenceStart) {
      for (const lead of LEAD) {
        if (!seq(T, 0, lead)) continue;
        const after = lead.length;
        if (!isW(after) || /^(đó|đây|này|ấy)$/.test(nfc(T[after].text))) break;
        let found = -1;
        for (let k = after + 1; k < Math.min(n, after + 16); k++) {
          if (T[k].type !== 'word') break; // a comma or other mark: the writer may have a subject after it
          if (k >= after + 2 && SHOW_VERBS.some((v) => seq(T, k, v)) && !(T[k + 1] && nfc(T[k + 1].text) === 'đỡ')) {
            found = k;
            break;
          }
        }
        if (found < 0) break;
        const lw = T.slice(0, after).map((x) => x.text).join(' ');
        push(0, after, {
          id: 'VI_MISSING_SUBJECT',
          type: 'grammar',
          short: t('Câu thiếu chủ ngữ', 'Missing subject'),
          message: t(
            `Mở đầu bằng “${lw} …” rồi đến ngay động từ thì câu không có chủ ngữ. Bỏ “${lw}” để phần sau làm chủ ngữ, hoặc thêm dấu phẩy và chủ ngữ (ví dụ: “…, tác giả đã cho thấy”).`,
            `Starting with “${lw} …” and going straight to the verb leaves the sentence without a subject. Drop “${lw}”.`
          ),
          replacements: [E.capitalize(T[after].text)],
        });
        break;
      }
    }

    // “được viết bởi Nam Cao” -> “do Nam Cao viết”
    for (let i = 0; i + 3 < n; i++) {
      if (!isW(i) || nfc(T[i].text) !== 'được' || T[i].done) continue;
      let by = -1;
      for (let k = i + 2; k <= i + 3 && k < n; k++) if (isW(k) && nfc(T[k].text) === 'bởi') by = k;
      if (by < 0) continue;
      let e = by + 1;
      while (e < n && isW(e) && e - by <= 5) e++;
      const agentLen = e - by - 1;
      if (agentLen < 1 || agentLen > 5 || (e < n && isW(e))) continue;
      let busy = false;
      for (let k = i; k < e; k++) if (T[k].done) busy = true;
      if (busy) continue;
      const verb = T.slice(i + 1, by).map((x) => x.text).join(' ');
      const agent = T.slice(by + 1, e).map((x) => x.text).join(' ');
      push(i, e - 1, {
        id: 'VI_PASSIVE_BOI',
        type: 'style',
        short: t('Bị động kiểu dịch', 'Translated passive'),
        message: t('“được … bởi …” là lối dịch từ tiếng Anh. Tiếng Việt tự nhiên hơn khi dùng “do … ”.', '“được … bởi …” sounds translated; Vietnamese prefers “do …”.'),
        replacements: [E.matchCase(T[i].text, 'do ' + agent + ' ' + verb)],
      });
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);

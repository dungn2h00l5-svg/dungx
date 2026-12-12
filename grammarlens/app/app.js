/* GrammarLens – standalone offline app.
 * Everything runs in this page: the checking engine (../engine) is plain JavaScript,
 * so no server, no API key and no network connection are needed. */
(function () {
  'use strict';

  const E = window.GLEngine;
  const $ = (id) => document.getElementById(id);
  const ta = $('text');
  const bd = $('backdrop');
  const card = $('card');
  const langSel = $('lang');
  const pickyEl = $('picky');
  const toneSel = $('tone');
  const statusEl = $('status');

  /* ---------- storage ---------- */
  const KEY = { text: 'gl.app.text', dict: 'gl.app.dict', ignored: 'gl.app.ignored', lang: 'gl.app.lang', ui: 'gl.app.ui', picky: 'gl.app.picky', tone: 'gl.app.tone' };
  const store = {
    get(k, d) {
      try {
        const v = localStorage.getItem(k);
        return v == null ? d : JSON.parse(v);
      } catch (e) {
        return d;
      }
    },
    set(k, v) {
      try {
        localStorage.setItem(k, JSON.stringify(v));
      } catch (e) {
        /* storage full or disabled: the app still works, it just forgets */
      }
    },
  };

  /* ---------- interface strings ---------- */
  const STR = {
    offline: ['Ngoại tuyến · văn bản không rời khỏi máy bạn', 'Offline · your text never leaves this device'],
    lang: ['Ngôn ngữ', 'Language'],
    auto: ['Tự nhận diện', 'Auto-detect'],
    picky: ['Soát kỹ', 'Picky mode'],
    open: ['Mở file', 'Open file'],
    save: ['Tải về', 'Download'],
    copy: ['Sao chép', 'Copy'],
    sample: ['Văn bản mẫu', 'Sample text'],
    clear: ['Xoá hết', 'Clear'],
    placeholder: ['Gõ hoặc dán văn bản tiếng Việt / tiếng Anh vào đây…', 'Type or paste Vietnamese or English text here…'],
    issues: ['lỗi', 'issues'],
    all: ['Tất cả', 'All'],
    spelling: ['Chính tả', 'Spelling'],
    grammar: ['Ngữ pháp', 'Grammar'],
    style: ['Văn phong', 'Style'],
    fixAll: ['Áp dụng mọi gợi ý đầu tiên', 'Apply every first suggestion'],
    dictTitle: ['Từ điển cá nhân', 'Personal dictionary'],
    dictPh: ['Thêm từ…', 'Add a word…'],
    add: ['Thêm', 'Add'],
    resetIgnored: ['Hiện lại các lỗi đã bỏ qua', 'Show ignored issues again'],
    foot: [
      'GrammarLens chạy hoàn toàn trên máy bạn, không cần mạng. Từ điển tiếng Anh: Hunspell en_US (MIT/BSD) · tần suất từ: wordfreq (CC BY-SA 4.0) · dạng từ: LemmInflect (MIT) · từ đồng nghĩa: WordNet 3.0 (Princeton).',
      'GrammarLens runs entirely on your device, no network needed. English dictionary: Hunspell en_US (MIT/BSD) · word frequencies: wordfreq (CC BY-SA 4.0) · word forms: LemmInflect (MIT) · synonyms: WordNet 3.0 (Princeton).',
    ],
    ignore: ['Bỏ qua', 'Ignore'],
    addDict: ['Thêm vào từ điển', 'Add to dictionary'],
    noSug: ['Không có gợi ý sửa tự động.', 'No automatic suggestion.'],
    remove: ['xoá', 'remove'],
    empty: ['Gõ hoặc dán văn bản để bắt đầu kiểm tra.', 'Type or paste some text to start checking.'],
    clean: ['Không phát hiện lỗi nào.', 'No issues found.'],
    words: ['từ', 'words'],
    chars: ['ký tự', 'characters'],
    sentences: ['câu', 'sentences'],
    read: ['phút đọc', 'min read'],
    language: ['Ngôn ngữ', 'Language'],
    loading: ['Đang nạp từ điển…', 'Loading dictionaries…'],
    checking: ['Đang kiểm tra…', 'Checking…'],
    checked: ['Đã kiểm tra · {ms} ms', 'Checked · {ms} ms'],
    copied: ['Đã sao chép văn bản', 'Text copied'],
    opened: ['Đã mở {name}', 'Opened {name}'],
    added: ['Đã thêm “{w}” vào từ điển', 'Added “{w}” to the dictionary'],
    dictEmpty: ['Chưa có từ nào.', 'No words yet.'],
    more: ['… và {n} lỗi khác', '… and {n} more'],
    ignoredN: ['{n} lỗi đang bị bỏ qua', '{n} ignored'],
    deleteIt: ['(xoá)', '(delete)'],
    close: ['Đóng', 'Close'],
    tipOpen: ['Mở file .txt hoặc .md (Ctrl+O)', 'Open a .txt or .md file (Ctrl+O)'],
    tipSave: ['Tải văn bản về máy dạng .txt (Ctrl+S)', 'Download the text as .txt (Ctrl+S)'],
    tone: ['Văn phong', 'Tone'],
    toneDefault: ['Thông thường', 'Neutral'],
    toneFormal: ['Trang trọng / học thuật', 'Formal / academic'],
    synHint: ['Mẹo: nhấp đúp vào một từ để xem từ đồng nghĩa có thể thay thế.', 'Tip: double-click a word to see synonyms.'],
    synTitle: ['Từ đồng nghĩa', 'Synonyms'],
    synNone: ['Chưa có từ đồng nghĩa cho “{w}”.', 'No synonyms for “{w}”.'],
    synSource: ['Chọn một từ để thay. Nguồn: danh sách chọn lọc của GrammarLens, WordNet (tiếng Anh).', 'Pick a word to replace it. Sources: GrammarLens list, WordNet (English).'],
    rewriteTitle: ['Viết lại câu', 'Rewrite sentences'],
    rewriteHelp: ['Câu có từ hai gợi ý trở lên được viết lại hoàn chỉnh để bạn so sánh.', 'Sentences with two or more suggestions, rewritten in full.'],
    rewriteNone: ['Chưa có câu nào cần viết lại.', 'No sentence to rewrite.'],
    rewriteApply: ['Dùng câu này', 'Use this sentence'],
    rewriteCard: ['Cả câu sau khi sửa', 'Whole sentence, fixed'],
    readability: ['Độ dễ đọc', 'Readability'],
    avgLen: ['TB {n} từ/câu', 'avg {n} words/sentence'],
    avgLenVi: ['TB {n} tiếng/câu', 'avg {n} syllables/sentence'],
    longN: ['{n} câu quá dài', '{n} long sentences'],
    tipLong: ['Câu quá dài (tô vàng) khó đọc; nên tách thành 2–3 câu.', 'Long sentences (highlighted) are hard to read; split them.'],
    tipFixAll: ['Thay mọi lỗi đang hiển thị bằng gợi ý đầu tiên (Ctrl+Z để hoàn tác)', 'Replace every listed issue with its first suggestion (Ctrl+Z to undo)'],
  };

  let ui = store.get(KEY.ui, 'vi');
  const T = (k, vars) => {
    let s = (STR[k] || [k, k])[ui === 'en' ? 1 : 0];
    if (vars) for (const v in vars) s = s.replace('{' + v + '}', vars[v]);
    return s;
  };

  function applyStrings() {
    document.documentElement.lang = ui;
    document.querySelectorAll('[data-t]').forEach((el) => (el.textContent = T(el.dataset.t)));
    document.querySelectorAll('[data-tp]').forEach((el) => (el.placeholder = T(el.dataset.tp)));
    $('uiLang').textContent = ui === 'vi' ? 'EN' : 'VI';
    $('openBtn').title = T('tipOpen');
    $('saveBtn').title = T('tipSave');
    $('fixAll').title = T('tipFixAll');
    document.title = ui === 'vi' ? 'GrammarLens – Kiểm tra chính tả & ngữ pháp' : 'GrammarLens – Spelling & grammar checker';
  }

  /* ---------- state ---------- */
  const SAMPLE = {
    vi:
      'Hôm nay tôi đi học muộn vì xe bị hỏng giữa đường. Tôi không biết sử lý thế nào nên đã gọi cho bạn. ' +
      'Chúng ta cần giử gìn thói quen tốt và luôn sẳn sàng giúp đỡ người khác. Qua bài học này đã cho thấy mình ko nên chủ quan.\n\n' +
      'This are a test sentense. She go to school every days and I has two cat. ' +
      'Please recieve it untill tomorow, because there is alot of work. In order to make a decision, I did a mistake and felt very tired.',
    en:
      'This are a test sentense. She go to school every days and I has two cat. ' +
      'Please recieve it untill tomorow, because there is alot of work. In order to make a decision, I did a mistake and felt very tired.\n\n' +
      'Hôm nay tôi đi học muộn vì xe bị hỏng giữa đường. Tôi không biết sử lý thế nào nên đã gọi cho bạn. ' +
      'Chúng ta cần giử gìn thói quen tốt và luôn sẳn sàng giúp đỡ người khác. Qua bài học này đã cho thấy mình ko nên chủ quan.',
  };

  let dict = store.get(KEY.dict, []);
  let ignored = new Set(store.get(KEY.ignored, []));
  const state = { text: '', all: [], matches: [], rewrites: [], stats: null, syn: null, filter: 'all', active: -1, language: null, ms: 0, ready: false };
  let timer = 0;
  let saveTimer = 0;

  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const showRep = (v) => (v === '' ? T('deleteIt') : v.trim() === '' ? '“' + v.replace(/ /g, '␣') + '”' : v);
  const sig = (m) => m.rule + '|' + m.text;
  const visible = (m) => state.filter === 'all' || m.kind === state.filter;

  function kindOf(issueType) {
    if (issueType === 'misspelling') return 'spelling';
    if (issueType === 'style' || issueType === 'whitespace') return 'style';
    return 'grammar';
  }

  /* ---------- checking ---------- */
  function check() {
    clearTimeout(timer);
    if (!state.ready) return;
    const text = ta.value;
    const t0 = performance.now();
    let r;
    try {
      r = E.check(text, { language: langSel.value, uiLang: ui, dictionary: dict, picky: pickyEl.checked, tone: toneSel.value });
      state.stats = E.stats(text, { language: langSel.value, uiLang: ui });
    } catch (err) {
      console.error(err);
      setStatus('⚠ ' + err.message, '');
      return;
    }
    state.ms = Math.round(performance.now() - t0);
    state.text = text;
    state.language = r.language;
    state.all = r.matches.map((m) => ({
      offset: m.offset,
      length: m.length,
      text: text.substr(m.offset, m.length),
      message: m.message,
      reps: m.replacements.map((x) => x.value).slice(0, 6),
      rule: m.rule.id,
      kind: kindOf(m.rule.issueType),
      rewrite: m.rewrite || null,
    }));
    state.rewrites = r.rewrites || [];
    filterIgnored();
    state.active = -1;
    hideCard();
    render();
    setStatus(T('checked', { ms: state.ms }), 'done');
  }

  function filterIgnored() {
    state.matches = state.all.filter((m) => !ignored.has(sig(m)));
  }

  function schedule() {
    clearTimeout(timer);
    setStatus(T('checking'), 'busy');
    const delay = Math.min(1500, 350 + Math.round(ta.value.length / 1000));
    timer = setTimeout(check, delay);
  }

  function setStatus(text, cls) {
    statusEl.textContent = text;
    statusEl.className = 'status ' + (cls || '');
  }

  /* Keep the underlines glued to their words while the user types,
     until the debounced re-check replaces them. */
  function onInput() {
    const nv = ta.value;
    const ov = state.text;
    const max = Math.min(nv.length, ov.length);
    let a = 0;
    while (a < max && nv.charCodeAt(a) === ov.charCodeAt(a)) a++;
    let b = 0;
    while (b < max - a && nv.charCodeAt(nv.length - 1 - b) === ov.charCodeAt(ov.length - 1 - b)) b++;
    const oldEnd = ov.length - b;
    const delta = nv.length - ov.length;
    const shift = (list) =>
      list
        .filter((m) => m.offset + m.length < a || m.offset > oldEnd)
        .map((m) => (m.offset > oldEnd ? Object.assign({}, m, { offset: m.offset + delta }) : m));
    state.all = shift(state.all);
    state.matches = shift(state.matches);
    state.rewrites = shift(state.rewrites);
    if (state.stats) state.stats.long = shift(state.stats.long);
    state.syn = null;
    state.text = nv;
    state.active = -1;
    hideCard();
    render();
    schedule();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => store.set(KEY.text, ta.value), 400);
  }

  /* ---------- rendering ---------- */
  function render() {
    renderBackdrop();
    renderList();
    renderRewrites();
    renderStats();
  }

  function renderBackdrop() {
    const text = ta.value;
    // long sentences get a pale background (like Hemingway); boundaries: [pos, open?]
    const bounds = [];
    if (state.stats && (state.filter === 'all' || state.filter === 'style'))
      for (const l of state.stats.long) bounds.push([l.offset, true, l.veryLong], [l.offset + l.length, false]);
    let html = '';
    let pos = 0;
    let bi = 0;
    let open = false;
    const plain = (to) => {
      while (bi < bounds.length && bounds[bi][0] <= to) {
        const b = bounds[bi++];
        if (b[0] < pos) continue;
        html += esc(text.slice(pos, b[0]));
        pos = b[0];
        if (b[1] && !open) {
          html += '<span class="long' + (b[2] ? ' very' : '') + '">';
          open = true;
        } else if (!b[1] && open) {
          html += '</span>';
          open = false;
        }
      }
      html += esc(text.slice(pos, to));
      pos = to;
    };
    const items = [];
    state.matches.forEach((m, i) => visible(m) && items.push({ offset: m.offset, length: m.length, i, m }));
    const syn = state.syn;
    const list = syn ? items.filter((x) => x.offset + x.length <= syn.offset || x.offset >= syn.offset + syn.length) : items;
    if (syn) list.push({ offset: syn.offset, length: syn.length, syn: true });
    list.sort((a, b) => a.offset - b.offset);
    for (const it of list) {
      if (it.offset < pos) continue;
      plain(it.offset);
      const body = esc(text.substr(it.offset, it.length));
      if (it.syn) html += '<mark class="syn" data-syn="1">' + body + '</mark>';
      else {
        const m = it.m;
        const cls = m.kind + (it.i === state.active ? ' active' : '') + (m.text.trim() === '' ? ' space' : '');
        html += '<mark class="' + cls + '" data-i="' + it.i + '">' + body + '</mark>';
      }
      pos = it.offset + it.length;
    }
    plain(text.length);
    if (open) html += '</span>';
    bd.innerHTML = html + '\n\n';
    syncScroll();
  }

  /** Word-level difference between two sentences, as HTML with <del> and <ins>. */
  function diffHtml(a, b) {
    // words keep their trailing spaces, so a change reads as one block (“In order to” → “To”)
    const A = a.match(/\s*\S+\s*/g) || [];
    const B = b.match(/\s*\S+\s*/g) || [];
    const same = (x, y) => x.trim() === y.trim();
    const n = A.length;
    const m = B.length;
    const L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = same(A[i], B[j]) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    let i = 0;
    let j = 0;
    let out = '';
    let del = '';
    let ins = '';
    const wrap = (tag, x) => {
      const lead = x.match(/^\s*/)[0];
      const tail = x.match(/\s*$/)[0];
      return esc(lead) + '<' + tag + '>' + esc(x.trim()) + '</' + tag + '>' + esc(tail);
    };
    const flush = () => {
      if (del.trim()) out += wrap('del', del) + (ins.trim() && !/\s$/.test(del) ? ' ' : '');
      if (ins.trim()) out += wrap('ins', ins);
      del = ins = '';
    };
    while (i < n || j < m) {
      if (i < n && j < m && same(A[i], B[j])) {
        flush();
        out += esc(B[j]);
        i++;
        j++;
      } else if (j < m && (i >= n || L[i][j + 1] >= L[i + 1][j])) ins += B[j++];
      else del += A[i++];
    }
    flush();
    return out;
  }

  function renderRewrites() {
    const box = $('rewrites');
    $('rwCount').textContent = state.rewrites.length;
    box.innerHTML = state.rewrites.length
      ? state.rewrites
          .map(
            (r, k) =>
              '<li class="rw" data-k="' + k + '"><div class="diff">' + diffHtml(r.original, r.value) + '</div>' +
              '<button class="rw-apply" data-k="' + k + '">' + esc(T('rewriteApply')) + '</button></li>'
          )
          .join('')
      : '<li class="none">' + esc(T('rewriteNone')) + '</li>';
  }

  function applyRewrite(r) {
    if (!r || ta.value.substr(r.offset, r.length) !== r.original) return check();
    const top = ta.scrollTop;
    hideCard();
    replaceRange(r.offset, r.offset + r.length, r.value);
    ta.scrollTop = top;
    syncScroll();
  }

  function renderList() {
    const counts = { all: 0, spelling: 0, grammar: 0, style: 0 };
    state.matches.forEach((m) => {
      counts.all++;
      counts[m.kind]++;
    });
    for (const k in counts) $('c-' + k).textContent = counts[k];
    document.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c.dataset.kind === state.filter));

    const score = $('score');
    score.querySelector('b').textContent = ta.value.trim() ? counts.all : '–';
    score.classList.toggle('clean', !!ta.value.trim() && counts.all === 0 && state.ready);

    const list = $('issues');
    const vis = [];
    state.matches.forEach((m, i) => visible(m) && vis.push(i));
    $('fixAll').disabled = !vis.some((i) => state.matches[i].reps.length);
    if (!ta.value.trim()) {
      list.innerHTML = '<li class="empty">' + esc(T('empty')) + '</li>';
    } else if (!vis.length) {
      list.innerHTML = state.ready ? '<li class="empty ok">' + esc(T('clean')) + '</li>' : '';
    } else {
      const LIMIT = 300;
      list.innerHTML =
        vis
          .slice(0, LIMIT)
          .map((i) => {
            const m = state.matches[i];
            const sug = m.reps.length
              ? ' <span class="arrow">→</span><button class="sug" data-i="' + i + '" data-j="0">' + esc(showRep(m.reps[0])) + '</button>'
              : '';
            const wrong = m.text.trim() === '' ? '“' + m.text.replace(/ /g, '␣') + '”' : m.text;
            return (
              '<li class="issue ' + m.kind + (i === state.active ? ' active' : '') + '" data-i="' + i + '">' +
              '<div class="ctx"><s>' + esc(wrong) + '</s>' + sug + '</div>' +
              '<div class="m">' + esc(m.message) + '</div>' +
              '<button class="x" data-ignore="' + i + '" title="' + esc(T('ignore')) + '" aria-label="' + esc(T('ignore')) + '">×</button>' +
              '</li>'
            );
          })
          .join('') + (vis.length > LIMIT ? '<li class="more">' + esc(T('more', { n: vis.length - LIMIT })) + '</li>' : '');
    }
    const ign = state.all.length - state.matches.length;
    $('resetIgnored').textContent = ign ? T('ignoredN', { n: ign }) + ' · ' + T('resetIgnored') : T('resetIgnored');
    $('resetIgnored').disabled = ignored.size === 0;
  }

  function renderStats() {
    const text = ta.value;
    const st = state.stats;
    const words = st ? st.words : (text.match(/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu) || []).length;
    const sentences = st ? st.sentences : 0;
    const minutes = Math.max(1, Math.round(words / 200));
    const parts = [
      '<span><b>' + words.toLocaleString() + '</b> ' + T('words') + '</span>',
      '<span><b>' + text.length.toLocaleString() + '</b> ' + T('chars') + '</span>',
      '<span><b>' + sentences.toLocaleString() + '</b> ' + T('sentences') + '</span>',
      '<span>~<b>' + (words ? minutes : 0) + '</b> ' + T('read') + '</span>',
    ];
    if (st && st.words && st.score != null) {
      const cls = st.score >= 60 ? 'good' : st.score >= 40 ? 'mid' : 'bad';
      parts.push(
        '<span class="read ' + cls + '">' + T('readability') + ': <b>' + st.score + '/100</b> · ' + esc(st.level) + ' · ' +
          esc(T(st.lang === 'vi' ? 'avgLenVi' : 'avgLen', { n: st.avgSentence })) + '</span>'
      );
      if (st.long.length) parts.push('<span class="longn" title="' + esc(T('tipLong')) + '">' + esc(T('longN', { n: st.long.length })) + '</span>');
    }
    if (state.language && text.trim()) parts.push('<span>' + T('language') + ': <b>' + esc(state.language.name) + '</b></span>');
    $('stats').innerHTML = parts.join('');
  }

  function syncScroll() {
    bd.scrollTop = ta.scrollTop;
    bd.scrollLeft = ta.scrollLeft;
  }

  function fitBackdrop() {
    bd.style.width = ta.clientWidth + 'px';
    bd.style.height = ta.clientHeight + 'px';
    syncScroll();
  }

  /* ---------- suggestion card ---------- */
  function markEl(i) {
    return bd.querySelector('mark[data-i="' + i + '"]');
  }

  function setActive(i) {
    state.active = i;
    bd.querySelectorAll('mark.active').forEach((el) => el.classList.remove('active'));
    document.querySelectorAll('.issue.active').forEach((el) => el.classList.remove('active'));
    if (i < 0) return;
    const mk = markEl(i);
    if (mk) mk.classList.add('active');
    const li = document.querySelector('.issue[data-i="' + i + '"]');
    if (li) {
      li.classList.add('active');
      const box = $('issues');
      if (li.offsetTop < box.scrollTop || li.offsetTop + li.offsetHeight > box.scrollTop + box.clientHeight) {
        box.scrollTop = li.offsetTop - box.clientHeight / 3;
      }
    }
  }

  function showCard(i) {
    const m = state.matches[i];
    if (!m) return hideCard();
    if (state.syn) {
      state.syn = null;
      renderBackdrop();
    }
    setActive(i);
    card.dataset.mode = 'issue';
    const reps = m.reps.length
      ? m.reps.map((r, j) => '<button class="rep' + (j ? ' alt' : '') + '" data-j="' + j + '">' + esc(showRep(r)) + '</button>').join('')
      : '<span class="none">' + esc(T('noSug')) + '</span>';
    card.innerHTML =
      '<div class="card-head"><span class="kind ' + m.kind + '">' + esc(T(m.kind)) + '</span>' +
      '<button class="close" data-act="close" aria-label="' + esc(T('close')) + '">×</button></div>' +
      '<p class="msg">' + esc(m.message) + '</p>' +
      '<div class="reps">' + reps + '</div>' +
      '<div class="card-actions"><button data-act="ignore">' + esc(T('ignore')) + '</button>' +
      (m.kind === 'spelling' ? '<button data-act="dict">' + esc(T('addDict')) + '</button>' : '') +
      '<span class="rule">' + esc(m.rule) + '</span></div>' +
      (m.rewrite
        ? '<div class="card-rw"><div class="lbl">' + esc(T('rewriteCard')) + '</div><div class="diff">' +
          diffHtml(ta.value.substr(m.rewrite.offset, m.rewrite.length), m.rewrite.value) +
          '</div><button class="rw-apply" data-act="rewrite">' + esc(T('rewriteApply')) + '</button></div>'
        : '');
    card.dataset.i = i;
    card.hidden = false;
    placeCard();
  }

  /** Double-click on a word: show its synonyms. */
  function showSynonyms(start, end) {
    let r = null;
    try {
      r = E.synonyms(ta.value, start, end, { language: langSel.value, uiLang: ui });
    } catch (e) {
      console.error(e);
    }
    setActive(-1);
    if (!r) {
      const w = ta.value.slice(start, end).trim();
      if (!w || /\s/.test(w)) return hideCard();
      state.syn = { offset: start, length: end - start, word: w, groups: [] };
    } else state.syn = r;
    renderBackdrop();
    const s = state.syn;
    const groups = s.groups.length
      ? s.groups
          .map(
            (g) =>
              '<div class="syn-group">' + (g.label ? '<div class="lbl">' + esc(g.label) + '</div>' : '') +
              '<div class="reps">' + g.items.map((x, j) => '<button class="rep alt" data-syn="' + esc(JSON.stringify(g.edits[j])) + '">' + esc(x) + '</button>').join('') + '</div></div>'
          )
          .join('')
      : '<p class="none">' + esc(T('synNone', { w: s.word })) + '</p>';
    card.innerHTML =
      '<div class="card-head"><span class="kind syn">' + esc(T('synTitle')) + '</span><b class="syn-word">' + esc(s.word) + '</b>' +
      '<button class="close" data-act="close" aria-label="' + esc(T('close')) + '">×</button></div>' +
      groups + (s.groups.length ? '<p class="src">' + esc(T('synSource')) + '</p>' : '');
    card.dataset.mode = 'syn';
    card.hidden = false;
    placeCard();
  }

  function applySynonym(json) {
    const s = state.syn;
    if (!s) return;
    if (ta.value.substr(s.offset, s.length) !== s.word) return hideCard();
    const ed = JSON.parse(json);
    hideCard();
    const top = ta.scrollTop;
    replaceRange(ed.offset, ed.offset + ed.length, ed.value);
    ta.scrollTop = top;
    syncScroll();
  }

  function placeCard() {
    if (card.hidden) return;
    const mk = card.dataset.mode === 'syn' ? bd.querySelector('mark.syn') : markEl(card.dataset.i);
    if (!mk) return hideCard();
    const r = mk.getClientRects()[0] || mk.getBoundingClientRect();
    const box = ta.getBoundingClientRect();
    if (r.bottom < box.top || r.top > box.bottom) {
      card.style.visibility = 'hidden';
      return;
    }
    card.style.visibility = '';
    const w = card.offsetWidth;
    const h = card.offsetHeight;
    let left = Math.min(Math.max(8, r.left), window.innerWidth - w - 8);
    let top = r.bottom + 8;
    if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 8);
    card.style.left = left + 'px';
    card.style.top = top + 'px';
  }

  function hideCard() {
    if (!card.hidden) card.hidden = true;
    if (state.active >= 0) setActive(-1);
    if (state.syn) {
      state.syn = null;
      renderBackdrop();
    }
  }

  /* ---------- editing ---------- */
  function replaceRange(start, end, value) {
    ta.focus({ preventScroll: true });
    ta.setSelectionRange(start, end);
    let ok = false;
    try {
      // execCommand keeps the change on the browser's undo stack (Ctrl+Z works).
      ok = value === '' ? document.execCommand('delete') : document.execCommand('insertText', false, value);
    } catch (e) {
      ok = false;
    }
    if (!ok) {
      ta.setRangeText(value, start, end, 'end');
      ta.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }

  function apply(i, j) {
    const m = state.matches[i];
    if (!m || m.reps[j] === undefined) return;
    if (ta.value.substr(m.offset, m.length) !== m.text) return check();
    const top = ta.scrollTop;
    replaceRange(m.offset, m.offset + m.length, m.reps[j]);
    ta.scrollTop = top;
    syncScroll();
  }

  function fixAll() {
    const text = ta.value;
    let out = '';
    let pos = 0;
    state.matches.forEach((m) => {
      if (!visible(m) || !m.reps.length || m.offset < pos) return;
      out += text.slice(pos, m.offset) + m.reps[0];
      pos = m.offset + m.length;
    });
    out += text.slice(pos);
    if (out === text) return;
    const top = ta.scrollTop;
    replaceRange(0, text.length, out);
    ta.setSelectionRange(0, 0);
    ta.scrollTop = top;
    check();
  }

  function ignore(i) {
    const m = state.matches[i];
    if (!m) return;
    ignored.add(sig(m));
    store.set(KEY.ignored, [...ignored]);
    filterIgnored();
    hideCard();
    render();
  }

  function addWord(w) {
    w = String(w || '').trim();
    if (!w || /\s/.test(w)) return;
    if (!dict.some((x) => x.toLowerCase() === w.toLowerCase())) dict.push(w);
    dict.sort((x, y) => x.localeCompare(y));
    store.set(KEY.dict, dict);
    renderDict();
    toast(T('added', { w }));
    check();
  }

  function renderDict() {
    $('dictCount').textContent = dict.length;
    $('dictList').innerHTML = dict.length
      ? dict.map((w, k) => '<li>' + esc(w) + '<button data-k="' + k + '" title="' + esc(T('remove')) + '">×</button></li>').join('')
      : '<li class="none">' + esc(T('dictEmpty')) + '</li>';
  }

  function reveal(i) {
    const m = state.matches[i];
    const mk = markEl(i);
    if (!m || !mk) return;
    const top = mk.offsetTop;
    if (top < ta.scrollTop + 10 || top > ta.scrollTop + ta.clientHeight - 60) ta.scrollTop = Math.max(0, top - ta.clientHeight / 3);
    syncScroll();
    showCard(i);
  }

  let toastTimer = 0;
  function toast(msg) {
    let el = document.querySelector('.toast');
    if (!el) {
      el = document.createElement('div');
      el.className = 'toast';
      el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (el.hidden = true), 1800);
  }

  function setText(text) {
    replaceRange(0, ta.value.length, text);
    ta.setSelectionRange(0, 0);
    ta.scrollTop = 0;
    syncScroll();
    check();
  }

  function openFile(file) {
    if (!file) return;
    const fr = new FileReader();
    fr.onload = () => {
      setText(String(fr.result).replace(/\r\n?/g, '\n'));
      toast(T('opened', { name: file.name }));
    };
    fr.readAsText(file, 'utf-8');
  }

  function download() {
    const blob = new Blob([ta.value], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'grammarlens-' + new Date().toISOString().slice(0, 10) + '.txt';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 1000);
  }

  async function copyText() {
    try {
      await navigator.clipboard.writeText(ta.value);
    } catch (e) {
      const s = ta.selectionStart;
      const en = ta.selectionEnd;
      ta.select();
      document.execCommand('copy');
      ta.setSelectionRange(s, en);
    }
    toast(T('copied'));
  }

  /* ---------- events ---------- */
  ta.addEventListener('input', onInput);
  ta.addEventListener('scroll', () => {
    syncScroll();
    placeCard();
  });
  ta.addEventListener('click', () => {
    if (ta.selectionStart !== ta.selectionEnd) return hideCard();
    const p = ta.selectionStart;
    const i = state.matches.findIndex((m) => visible(m) && p >= m.offset && p <= m.offset + m.length);
    if (i < 0) return hideCard();
    showCard(i);
  });
  ta.addEventListener('dblclick', () => {
    // the browser has just selected the word under the pointer
    setTimeout(() => {
      let s = ta.selectionStart;
      let e = ta.selectionEnd;
      const v = ta.value;
      while (e > s && /\s/.test(v[e - 1])) e--;
      if (e > s && e - s <= 60) showSynonyms(s, e);
    }, 0);
  });
  ta.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') hideCard();
  });
  window.addEventListener('resize', () => {
    fitBackdrop();
    placeCard();
  });
  if (window.ResizeObserver) new ResizeObserver(fitBackdrop).observe(ta);

  document.addEventListener('keydown', (e) => {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 's') {
      e.preventDefault();
      download();
    } else if (mod && e.key.toLowerCase() === 'o') {
      e.preventDefault();
      $('fileInput').click();
    } else if (e.key === 'Escape') {
      hideCard();
    }
  });
  document.addEventListener('mousedown', (e) => {
    if (!card.hidden && !card.contains(e.target) && e.target !== ta && !e.target.closest('.issue')) hideCard();
  });

  card.addEventListener('mousedown', (e) => e.preventDefault()); // keep the caret in the editor
  card.addEventListener('click', (e) => {
    const i = Number(card.dataset.i);
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.dataset.syn !== undefined) applySynonym(btn.dataset.syn);
    else if (btn.dataset.act === 'rewrite') applyRewrite(state.matches[i] && state.matches[i].rewrite && Object.assign({ original: ta.value.substr(state.matches[i].rewrite.offset, state.matches[i].rewrite.length) }, state.matches[i].rewrite));
    else if (btn.dataset.j !== undefined) apply(i, Number(btn.dataset.j));
    else if (btn.dataset.act === 'ignore') ignore(i);
    else if (btn.dataset.act === 'dict') addWord(state.matches[i] && state.matches[i].text);
    else if (btn.dataset.act === 'close') hideCard();
  });

  $('issues').addEventListener('click', (e) => {
    const ig = e.target.closest('[data-ignore]');
    if (ig) return ignore(Number(ig.dataset.ignore));
    const sug = e.target.closest('.sug');
    if (sug) return apply(Number(sug.dataset.i), Number(sug.dataset.j));
    const li = e.target.closest('.issue');
    if (li) reveal(Number(li.dataset.i));
  });

  $('rewrites').addEventListener('click', (e) => {
    const b = e.target.closest('.rw-apply');
    if (b) return applyRewrite(state.rewrites[Number(b.dataset.k)]);
    const li = e.target.closest('.rw');
    if (li) {
      const r = state.rewrites[Number(li.dataset.k)];
      if (!r) return;
      ta.focus({ preventScroll: true });
      ta.setSelectionRange(r.offset, r.offset + r.length);
    }
  });

  $('chips').addEventListener('click', (e) => {
    const c = e.target.closest('.chip');
    if (!c) return;
    state.filter = c.dataset.kind;
    hideCard();
    render();
  });

  $('fixAll').addEventListener('click', fixAll);
  $('openBtn').addEventListener('click', () => $('fileInput').click());
  $('fileInput').addEventListener('change', (e) => {
    openFile(e.target.files[0]);
    e.target.value = '';
  });
  $('saveBtn').addEventListener('click', download);
  $('copyBtn').addEventListener('click', copyText);
  $('sampleBtn').addEventListener('click', () => setText(SAMPLE[ui]));
  $('clearBtn').addEventListener('click', () => {
    setText('');
    ta.focus();
  });

  const wrap = $('editorWrap');
  wrap.addEventListener('dragover', (e) => {
    if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) {
      e.preventDefault();
      wrap.classList.add('drop');
    }
  });
  wrap.addEventListener('dragleave', () => wrap.classList.remove('drop'));
  wrap.addEventListener('drop', (e) => {
    wrap.classList.remove('drop');
    const f = e.dataTransfer && e.dataTransfer.files[0];
    if (f) {
      e.preventDefault();
      openFile(f);
    }
  });

  langSel.addEventListener('change', () => {
    store.set(KEY.lang, langSel.value);
    check();
  });
  toneSel.addEventListener('change', () => {
    store.set(KEY.tone, toneSel.value);
    check();
  });
  pickyEl.addEventListener('change', () => {
    store.set(KEY.picky, pickyEl.checked);
    check();
  });
  $('uiLang').addEventListener('click', () => {
    ui = ui === 'vi' ? 'en' : 'vi';
    store.set(KEY.ui, ui);
    applyStrings();
    renderDict();
    check();
    render();
  });

  $('dictForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = $('dictInput');
    addWord(inp.value);
    inp.value = '';
  });
  $('dictList').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-k]');
    if (!b) return;
    dict.splice(Number(b.dataset.k), 1);
    store.set(KEY.dict, dict);
    renderDict();
    check();
  });
  $('resetIgnored').addEventListener('click', () => {
    ignored = new Set();
    store.set(KEY.ignored, []);
    filterIgnored();
    render();
  });

  /* ---------- start ---------- */
  langSel.value = store.get(KEY.lang, 'auto');
  pickyEl.checked = !!store.get(KEY.picky, false);
  toneSel.value = store.get(KEY.tone, 'default') === 'formal' ? 'formal' : 'default';
  applyStrings();
  renderDict();
  const saved = store.get(KEY.text, null);
  ta.value = saved == null ? SAMPLE[ui] : saved;
  state.text = ta.value;
  fitBackdrop();
  render();
  setStatus(T('loading'), 'busy');
  // Let the page paint first, then build the dictionaries (~0.1–0.2 s) and check.
  setTimeout(() => {
    E.warmUp();
    state.ready = true;
    check();
    window.__glReady = true;
  }, 30);
})();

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
  const KEY = { text: 'gl.app.text', dict: 'gl.app.dict', ignored: 'gl.app.ignored', lang: 'gl.app.lang', ui: 'gl.app.ui', picky: 'gl.app.picky', tone: 'gl.app.tone', ai: 'gl.app.ai' };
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
    // AI assistant (optional)
    aiTitle: ['✨ Trợ lý AI', '✨ AI assistant'],
    aiSetupBtn: ['✨ AI', '✨ AI'],
    aiIntro: [
      'Dùng Gemini, ChatGPT hoặc Claude để viết lại câu tiếng Anh tự nhiên hơn, đổi giọng văn, rút gọn, diễn đạt khác và dịch Việt ⇄ Anh. Mặc định tắt. Cần khoá API (mã truy cập) của chính bạn; tối đa 2.000 ký tự mỗi lần.',
      'Use Gemini, ChatGPT or Claude to make English text sound natural, change the tone, shorten, paraphrase and translate Vietnamese ⇄ English. Off by default. Needs your own API key; at most 2,000 characters at a time.',
    ],
    aiOffText: ['Trợ lý AI đang tắt. Kiểm tra lỗi vẫn chạy ngoại tuyến như bình thường.', 'The AI assistant is off. Checking still runs offline as usual.'],
    aiSetup: ['Bật trợ lý AI…', 'Turn on the AI assistant…'],
    aiScopeSel: ['Đoạn đã chọn · {n} từ', 'Selection · {n} words'],
    aiScopeAll: ['Cả văn bản · {n} từ', 'Whole text · {n} words'],
    aiScopeSentence: ['Câu này · {n} từ', 'This sentence · {n} words'],
    aiBack: ['← Kiểu khác', '← Other styles'],
    aiRetry: ['Thử lại', 'Try again'],
    aiReplaced: ['Đã thay – Ctrl+Z để hoàn tác', 'Replaced – Ctrl+Z to undo'],
    aiScopeHint: ['Bôi đen một đoạn trong ô soạn thảo để chỉ gửi đoạn đó.', 'Select part of the text to send only that part.'],
    aiLoading: ['Đang hỏi {p}…', 'Asking {p}…'],
    aiApply: ['Thay thế', 'Replace'],
    aiCopy: ['Sao chép', 'Copy'],
    aiNotes: ['Đã thay đổi gì', 'What changed'],
    aiOption: ['Cách {n}', 'Option {n}'],
    aiNoChange: ['Không cần sửa – đoạn này đã ổn.', 'No change needed – this already reads well.'],
    aiStale: ['Văn bản đã thay đổi từ lúc gửi – hãy chạy lại.', 'The text changed since it was sent – run it again.'],
    aiPrivacy: ['Chỉ khi bạn bấm, đoạn này mới được gửi tới {c} bằng khoá API của bạn.', 'Only when you click is this text sent to {c} with your API key.'],
    aiSend: ['Bấm một kiểu bên dưới để gửi {n} ký tự này tới {c}.', 'Click a style below to send these {n} characters to {c}.'],
    aiTooLong: ['Quá 2.000 ký tự: hãy bôi đen một đoạn ngắn hơn để gửi cho AI.', 'Over 2,000 characters: select a shorter part to send to the AI.'],
    aiDest: ['→ gửi câu này tới {c}', '→ sends this sentence to {c}'],
    aiFallback: ['Bộ máy ngoại tuyến gợi ý (không cần mạng)', 'Offline engine suggestion (no internet needed)'],
    aiFallbackNone: ['Bộ máy ngoại tuyến không thấy lỗi nào trong đoạn này.', 'The offline engine found nothing to fix here.'],
    aiRecommended: ['nên dùng, có gói miễn phí', 'recommended, has a free tier'],
    aiBill_free: ['Gemini có gói miễn phí nhưng giới hạn rất thấp (số lần gọi mỗi phút/ngày, xem trong Google AI Studio). Khi vượt giới hạn sẽ báo lỗi 429 và tạm dùng bộ máy ngoại tuyến.', 'Gemini has a free tier with very low limits (requests per minute/day; see Google AI Studio). Over the limit you get error 429 and the offline engine is used instead.'],
    aiBill_paid: ['API này tính phí riêng theo lượng dùng, không đi kèm gói ChatGPT Plus hay Claude Pro. Cần nạp tiền vào tài khoản API trước.', 'This API is billed separately by usage and is not included in ChatGPT Plus or Claude Pro. Add credit to the API account first.'],
    aiBill_own: ['Máy chủ của bạn (ví dụ Ollama chạy trên máy): không mất phí API; văn bản chỉ gửi tới địa chỉ bạn nhập.', 'Your own server (for example Ollama on this computer): no API fees; text goes only to the address you enter.'],
    aiSentence: ['✨ Viết lại câu bằng AI', '✨ Rewrite sentence with AI'],
    aiMoreSyn: ['✨ Thêm gợi ý từ AI', '✨ More from AI'],
    aiSynGroup: ['Gợi ý của {p}', 'Suggested by {p}'],
    aiDlgTitle: ['Cài đặt trợ lý AI', 'AI assistant settings'],
    aiProvider: ['Dịch vụ AI', 'AI service'],
    aiOff: ['Tắt (mặc định – không gửi gì ra ngoài)', 'Off (default – nothing is sent anywhere)'],
    aiKey: ['Khoá API', 'API key'],
    aiGetKey: ['Lấy khoá API', 'Get an API key'],
    aiKeyHint: ['Lưu trong trình duyệt này (localStorage của app) và chỉ gửi tới {c} khi bạn bấm một nút AI.', 'Stored in this browser (the app’s localStorage) and sent only to {c} when you press an AI button.'],
    aiShow: ['Hiện', 'Show'],
    aiHide: ['Ẩn', 'Hide'],
    aiModel: ['Model', 'Model'],
    aiModelHint: ['Để trống = {m}.', 'Empty = {m}.'],
    aiBaseUrl: ['Địa chỉ API (nâng cao)', 'API address (advanced)'],
    aiBaseUrlHint: ['Chỉ đổi khi dùng máy chủ riêng hoặc proxy. Ví dụ Ollama: http://localhost:11434/v1', 'Change only for your own server or a proxy. Ollama example: http://localhost:11434/v1'],
    aiTest: ['Kiểm tra kết nối', 'Test connection'],
    aiTesting: ['Đang kiểm tra…', 'Testing…'],
    aiTestOk: ['Kết nối tốt – {i}. Thử: “{s}”', 'Connected – {i}. Sample: “{s}”'],
    aiSave: ['Lưu', 'Save'],
    aiSaved: ['Đã lưu cài đặt AI', 'AI settings saved'],
    aiPrivacyNote: [
      'Kiểm tra chính tả và ngữ pháp luôn chạy ngoại tuyến. Chỉ khi bạn bấm một nút ✨ AI, đoạn văn được chọn (hoặc cả văn bản nếu không chọn gì) mới được gửi tới dịch vụ đã chọn.',
      'Spelling and grammar checks always run offline. Only when you press a ✨ AI button is the selected text (or the whole text if nothing is selected) sent to the chosen service.',
    ],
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
      // keep the sentence as it was checked: a stale rewrite must never replace edited text
      rewrite: m.rewrite ? Object.assign({ original: text.substr(m.rewrite.offset, m.rewrite.length) }, m.rewrite) : null,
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
    const moveRw = (rw) => {
      if (!rw) return rw;
      if (rw.offset + rw.length < a) return rw;
      if (rw.offset > oldEnd) return Object.assign({}, rw, { offset: rw.offset + delta });
      return null; // the edit is inside this sentence: its rewrite is out of date
    };
    const shift = (list) =>
      list
        .filter((m) => m.offset + m.length < a || m.offset > oldEnd)
        .map((m) => {
          const out = m.offset > oldEnd ? Object.assign({}, m, { offset: m.offset + delta }) : m;
          return 'rewrite' in m ? Object.assign({}, out, { rewrite: moveRw(m.rewrite) }) : out;
        });
    state.all = shift(state.all);
    state.matches = shift(state.matches);
    state.rewrites = shift(state.rewrites);
    if (state.stats) state.stats.long = shift(state.stats.long);
    state.syn = null;
    state.text = nv;
    state.active = -1;
    hideCard();
    render();
    updateAIScope();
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
          diffHtml(m.rewrite.original, m.rewrite.value) +
          '</div><button class="rw-apply" data-act="rewrite">' + esc(T('rewriteApply')) + '</button></div>'
        : '') +
      (aiReady() ? '<div class="ai-linkrow"><button class="ai-link" data-act="ai">' + esc(T('aiSentence')) + '</button><span class="ai-dest">' + esc(T('aiDest', { c: aiDest() })) + '</span></div>' : '');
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
    state.syn.orig = ta.value.substr(state.syn.offset, state.syn.length);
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
      groups +
      (aiReady() ? '<div class="syn-ai ai-linkrow"><button class="ai-link" data-act="aisyn">' + esc(T('aiMoreSyn')) + '</button><span class="ai-dest">' + esc(T('aiDest', { c: aiDest() })) + '</span></div>' : '') +
      (s.groups.length ? '<p class="src">' + esc(T('synSource')) + '</p>' : '');
    card.dataset.mode = 'syn';
    card.hidden = false;
    placeCard();
  }

  function applySynonym(json) {
    const s = state.syn;
    if (!s) return;
    if (ta.value.substr(s.offset, s.length) !== s.orig) return hideCard();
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

  /* ---------- AI assistant (optional: ChatGPT, Gemini, Claude with the user's own key) ---------- */
  const AI = window.GLAI;
  let aiCfg = Object.assign({ provider: 'off', keys: {}, models: {}, baseUrls: {} }, store.get(KEY.ai, {}));
  const ai = { st: null, seq: 0, ctl: null };
  const aiProv = () => (AI && AI.PROVIDERS[aiCfg.provider]) || null;
  const aiName = () => (aiProv() ? aiProv().short : 'AI');
  const aiDest = () => (AI ? AI.destination(aiCfg.provider, aiCfg.baseUrls[aiCfg.provider]) : 'AI');
  function aiConfig(c) {
    c = c || aiCfg;
    return { provider: c.provider, apiKey: c.keys[c.provider], model: c.models[c.provider], baseUrl: c.baseUrls[c.provider] };
  }
  function aiReady() {
    return !!AI && AI.configured(aiConfig());
  }
  const countWords = (x) => (x.match(/[\p{L}\p{N}]+/gu) || []).length;

  /** What an AI action would act on now: the selection, or the whole text. */
  function aiTarget() {
    const v = ta.value;
    let s = ta.selectionStart;
    let e = ta.selectionEnd;
    let scope = 'sel';
    if (e - s < 2 || !/\S/.test(v.slice(s, e))) {
      s = 0;
      e = v.length;
      scope = 'all';
    }
    while (e > s && /\s/.test(v[e - 1])) e--;
    while (s < e && /\s/.test(v[s])) s++;
    return { scope, offset: s, length: e - s, text: v.slice(s, e) };
  }

  function updateAIScope() {
    const el = $('aiScope');
    if (!el || (ai.st && ai.st.phase !== 'menu')) return;
    const tg = aiTarget();
    el.textContent = T(tg.scope === 'sel' ? 'aiScopeSel' : 'aiScopeAll', { n: countWords(tg.text) });
    const send = $('aiSend');
    if (send) {
      const long = tg.text.length > AI.MAX_CHARS;
      send.textContent = long ? T('aiTooLong') : T('aiSend', { n: tg.text.length.toLocaleString(ui === 'en' ? 'en-US' : 'vi-VN'), c: aiDest() });
      send.classList.toggle('warn', long);
    }
  }

  /** Offline fallback when the AI fails: the engine's own fixes for the same text. */
  function offlineFix(text) {
    try {
      const r = E.check(text, { language: langSel.value, uiLang: ui, dictionary: dict, picky: pickyEl.checked, tone: toneSel.value });
      return AI.applyMatches(text, r.matches) || { value: null, count: 0 };
    } catch (e) {
      return null;
    }
  }

  /** Engine findings inside the target, given to the AI as hints for "improve". */
  function hintsFor(tg) {
    return state.matches
      .filter((m) => m.reps.length && m.offset >= tg.offset && m.offset + m.length <= tg.offset + tg.length)
      .slice(0, 12)
      .map((m) => '"' + m.text + '" → "' + m.reps[0] + '"');
  }

  function renderAI() {
    const body = $('aiBody');
    $('aiProv').textContent = aiReady() ? aiName() : '';
    if (!aiReady()) {
      body.innerHTML = '<p class="ai-off">' + esc(T('aiOffText')) + '</p><button class="ai-setup" data-ai="settings">' + esc(T('aiSetup')) + '</button>';
      return;
    }
    const st = ai.st;
    const privacy = '<p class="ai-privacy">' + esc(T('aiPrivacy', { c: aiDest() })) + '</p>';
    if (!st || st.phase === 'menu') {
      body.innerHTML =
        '<div class="ai-scope" id="aiScope"></div><p class="ai-hint">' + esc(T('aiScopeHint')) + '</p>' +
        '<p class="ai-send" id="aiSend"></p>' +
        '<div class="ai-acts">' + AI.MENU.map((a) => '<button data-ai-act="' + a + '">' + esc(AI.label(a, ui)) + '</button>').join('') + '</div>' + privacy;
      updateAIScope();
      return;
    }
    const scopeKey = { sel: 'aiScopeSel', sentence: 'aiScopeSentence', all: 'aiScopeAll' }[st.target.scope] || 'aiScopeAll';
    const head = '<div class="ai-scope">' + esc(AI.label(st.action, ui)) + ' · ' + esc(T(scopeKey, { n: countWords(st.target.text) })) + '</div>';
    if (st.phase === 'loading') {
      body.innerHTML = head + '<div class="ai-loading"><span class="spin"></span>' + esc(T('aiLoading', { p: aiName() })) + '</div>';
      return;
    }
    const back = '<div class="ai-foot"><button class="ghost small" data-ai="back">' + esc(T('aiBack')) + '</button>' +
      '<button class="ghost small" data-ai-act="' + st.action + '">' + esc(T('aiRetry')) + '</button></div>';
    if (st.phase === 'error') {
      let fb = '';
      if (st.fallback) {
        fb = '<div class="ai-var ai-fallback"><div class="lbl">' + esc(T('aiFallback')) + '</div>' +
          (st.fallback.value
            ? '<div class="diff">' + diffHtml(st.target.text, st.fallback.value) + '</div><div class="ai-row"><button class="primary small" data-ai-fb="1">' + esc(T('aiApply')) + '</button></div>'
            : '<div class="ai-same">' + esc(T('aiFallbackNone')) + '</div>') +
          '</div>';
      }
      body.innerHTML = head + '<div class="ai-err">' + esc(st.error) + '</div>' + fb + back +
        (/^(nokey|key|model|off)$/.test(st.code || '') ? '<button class="ai-setup" data-ai="settings">' + esc(T('aiDlgTitle')) + '</button>' : '');
      return;
    }
    const r = st.result;
    const orig = st.target.text;
    const vars = r.variants
      .map((v, k) => {
        const same = v.trim() === orig.trim();
        return (
          '<div class="ai-var">' + (r.variants.length > 1 ? '<div class="lbl">' + esc(T('aiOption', { n: k + 1 })) + '</div>' : '') +
          (same
            ? '<div class="ai-same">' + esc(T('aiNoChange')) + '</div>'
            : '<div class="diff">' + (st.action === 'translate' ? esc(v.trim()) : diffHtml(orig, v)) + '</div>' +
              '<div class="ai-row"><button class="primary small" data-ai-apply="' + k + '">' + esc(T('aiApply')) + '</button>' +
              '<button class="ghost small" data-ai-copy="' + k + '">' + esc(T('aiCopy')) + '</button></div>') +
          '</div>'
        );
      })
      .join('');
    const notes = r.notes && r.notes.length ? '<div class="ai-notes"><div class="lbl">' + esc(T('aiNotes')) + '</div><ul>' + r.notes.map((n) => '<li>' + esc(n) + '</li>').join('') + '</ul></div>' : '';
    body.innerHTML = head + vars + notes + back + privacy;
  }

  async function runAI(action, target) {
    if (!aiReady()) return openAISettings();
    const tg = target || (ai.st && ai.st.phase !== 'menu' && action === ai.st.action && ai.st.target) || aiTarget();
    if (!tg.text.trim()) return;
    if (ai.ctl) ai.ctl.abort();
    const ctl = (ai.ctl = new AbortController());
    const seq = ++ai.seq;
    const st = (ai.st = { phase: 'loading', action, target: tg });
    $('aiPanel').open = true;
    renderAI();
    try {
      const req = { action, text: tg.text, uiLang: ui };
      if (action === 'improve') req.hints = hintsFor(tg);
      st.result = await AI.run(aiConfig(), req, ctl.signal);
      st.phase = 'result';
    } catch (e) {
      st.phase = 'error';
      st.code = e.code;
      st.error = AI.message(e, ui);
      // The offline engine takes over (it cannot translate).
      if (action !== 'translate' && e.code !== 'abort') st.fallback = offlineFix(tg.text);
    }
    if (seq !== ai.seq) return;
    ai.ctl = null;
    renderAI();
  }

  function aiApply(k) {
    const st = ai.st;
    const fromFallback = k === 'fb';
    if (!st || (fromFallback ? !(st.fallback && st.fallback.value) : !st.result)) return;
    const tg = st.target;
    if (ta.value.substr(tg.offset, tg.length) !== tg.text) {
      st.phase = 'error';
      st.code = 'stale';
      st.error = T('aiStale');
      return renderAI();
    }
    const v = fromFallback ? st.fallback.value : st.result.variants[k];
    // keep the text's own leading/trailing spaces (the target was trimmed)
    const value = st.action === 'translate' ? v.trim() : v.replace(/^\s+|\s+$/g, '');
    hideCard();
    const top = ta.scrollTop;
    replaceRange(tg.offset, tg.offset + tg.length, value);
    ta.scrollTop = top;
    syncScroll();
    ai.st = null;
    renderAI();
    toast(T('aiReplaced'));
  }

  /** Sentence (or line) around an issue. */
  function sentenceAround(start, end) {
    const v = ta.value;
    let a = start;
    while (a > 0 && !/[.!?…\n]/.test(v[a - 1])) a--;
    let b = end;
    while (b < v.length && !/[.!?…\n]/.test(v[b])) b++;
    while (b < v.length && /[.!?…"'”’)\]]/.test(v[b])) b++;
    while (a < b && /\s/.test(v[a])) a++;
    while (b > a && /\s/.test(v[b - 1])) b--;
    return { scope: 'sentence', offset: a, length: b - a, text: v.slice(a, b) };
  }

  function aiSentence(m) {
    if (!m) return;
    hideCard();
    const tg = sentenceAround(m.offset, m.offset + m.length);
    $('aiPanel').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    runAI('improve', tg);
  }

  async function aiSynonyms(btn) {
    const s = state.syn;
    if (!s) return;
    const word = s.orig;
    const sen = sentenceAround(s.offset, s.offset + s.length);
    btn.disabled = true;
    btn.textContent = T('aiLoading', { p: aiName() });
    let out;
    try {
      out = await AI.run(aiConfig(), { action: 'synonyms', text: word, word, sentence: sen.text, uiLang: ui });
    } catch (e) {
      if (state.syn === s) btn.parentNode.innerHTML = '<div class="ai-err">' + esc(AI.message(e, ui)) + '</div>';
      return;
    }
    if (state.syn !== s || card.hidden) return;
    const cap = /^\p{Lu}/u.test(word);
    const upper = word.length > 1 && word === word.toUpperCase();
    const items = out.variants
      .map((v) => (upper ? v.toUpperCase() : cap ? v.charAt(0).toUpperCase() + v.slice(1) : v))
      .filter((v) => v.toLowerCase() !== word.toLowerCase());
    btn.parentNode.outerHTML =
      '<div class="syn-group"><div class="lbl">' + esc(T('aiSynGroup', { p: aiName() })) + '</div><div class="reps">' +
      items.map((x) => '<button class="rep alt ai" data-syn="' + esc(JSON.stringify({ offset: s.offset, length: s.length, value: x })) + '">' + esc(x) + '</button>').join('') +
      '</div></div>';
    placeCard();
  }

  /* settings dialog */
  const dlg = $('aiDialog');
  let draft = null;
  let shownProv = 'off'; // provider whose fields are on screen
  function fillAIForm() {
    const sel = $('aiProvider');
    sel.innerHTML = '<option value="off">' + esc(T('aiOff')) + '</option>' + Object.values(AI.PROVIDERS).map((p) => '<option value="' + p.id + '">' + esc(p.name + (p.id === AI.DEFAULT_PROVIDER ? ' – ' + T('aiRecommended') : '')) + '</option>').join('');
    sel.value = AI.PROVIDERS[draft.provider] ? draft.provider : 'off';
    shownProv = sel.value;
    const p = AI.PROVIDERS[sel.value];
    $('aiFields').hidden = !p;
    $('aiBilling').hidden = !p;
    $('aiTestResult').textContent = '';
    if (!p) return;
    $('aiBilling').textContent = T('aiBill_' + p.billing);
    $('aiKey').value = draft.keys[p.id] || '';
    $('aiModel').value = draft.models[p.id] || '';
    $('aiBaseUrl').value = draft.baseUrls[p.id] || '';
    $('aiModel').placeholder = p.model;
    $('aiBaseUrl').placeholder = p.base;
    $('aiKey').placeholder = p.keyOptional ? (ui === 'en' ? '(optional)' : '(không bắt buộc)') : '';
    $('aiModelHint').textContent = T('aiModelHint', { m: p.model });
    $('aiKeyHint').textContent = T('aiKeyHint', { c: AI.destination(p.id, draft.baseUrls[p.id]) });
    $('aiKeyLink').hidden = !p.keyUrl;
    if (p.keyUrl) $('aiKeyLink').href = p.keyUrl;
    $('aiModels').innerHTML = p.models.map((m) => '<option value="' + esc(m) + '">').join('');
  }
  function readAIForm() {
    const id = shownProv;
    if (AI.PROVIDERS[id]) {
      draft.keys[id] = $('aiKey').value.trim();
      draft.models[id] = $('aiModel').value.trim();
      draft.baseUrls[id] = $('aiBaseUrl').value.trim();
    }
    draft.provider = $('aiProvider').value;
  }
  function openAISettings(turnOn) {
    if (!AI) return;
    draft = JSON.parse(JSON.stringify(aiCfg));
    if (turnOn === true && !AI.PROVIDERS[draft.provider]) draft.provider = AI.DEFAULT_PROVIDER; // free tier
    fillAIForm();
    if (dlg.showModal) dlg.showModal();
    else dlg.setAttribute('open', '');
  }
  $('aiProvider').addEventListener('change', () => {
    readAIForm(); // keeps what was typed for the previous provider
    fillAIForm();
  });
  $('aiKeyShow').addEventListener('click', () => {
    const k = $('aiKey');
    k.type = k.type === 'password' ? 'text' : 'password';
    $('aiKeyShow').textContent = T(k.type === 'password' ? 'aiShow' : 'aiHide');
  });
  $('aiTest').addEventListener('click', async () => {
    readAIForm();
    const out = $('aiTestResult');
    out.className = 'muted';
    out.textContent = T('aiTesting');
    try {
      const r = await AI.test(aiConfig(draft));
      out.className = 'ok';
      out.textContent = T('aiTestOk', { i: r.info, s: r.sample });
    } catch (e) {
      out.className = 'bad';
      out.textContent = AI.message(e, ui);
    }
  });
  $('aiCancel').addEventListener('click', () => dlg.close());
  $('aiForm').addEventListener('submit', () => {
    readAIForm();
    aiCfg = draft;
    store.set(KEY.ai, aiCfg);
    ai.st = null;
    renderAI();
    toast(T('aiSaved'));
  });
  $('aiSettingsBtn').addEventListener('click', () => openAISettings());
  $('aiBody').addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.aiAct) runAI(b.dataset.aiAct);
    else if (b.dataset.aiApply !== undefined) aiApply(Number(b.dataset.aiApply));
    else if (b.dataset.aiFb !== undefined) aiApply('fb');
    else if (b.dataset.aiCopy !== undefined) {
      const v = ai.st && ai.st.result && ai.st.result.variants[Number(b.dataset.aiCopy)];
      if (!v) return;
      try {
        await navigator.clipboard.writeText(v.trim());
      } catch (err) {
        /* clipboard blocked */
      }
      toast(T('copied'));
    } else if (b.dataset.ai === 'back') {
      if (ai.ctl) ai.ctl.abort();
      ai.seq++;
      ai.st = null;
      renderAI();
    } else if (b.dataset.ai === 'settings') openAISettings(b.classList.contains('ai-setup'));
  });
  // keep the AI panel's "Selection · n words" line current
  ['select', 'keyup', 'mouseup'].forEach((ev) => ta.addEventListener(ev, () => updateAIScope()));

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
      while (s < e && /\s/.test(v[s])) s++;
      // a double-click on an underlined issue keeps the issue card (opened by the first click)
      if (state.matches.some((m) => visible(m) && s >= m.offset && s < m.offset + m.length)) return;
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
    else if (btn.dataset.act === 'rewrite') applyRewrite(state.matches[i] && state.matches[i].rewrite);
    else if (btn.dataset.act === 'ai') aiSentence(state.matches[i]);
    else if (btn.dataset.act === 'aisyn') aiSynonyms(btn);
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
    renderAI();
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
  renderAI();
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

/*
 * GrammarLens – tiny i18n helper (Vietnamese + English).
 * We keep our own dictionaries (instead of chrome.i18n) so the user can pick
 * the interface language in the settings page.
 */
(function (root) {
  'use strict';
  const GL = (root.GL = root.GL || {});
  if (GL.i18n) return;

  const STRINGS = {
    vi: {
      kind_spelling: 'Chính tả',
      kind_grammar: 'Ngữ pháp',
      kind_style: 'Văn phong',

      card_ignore: 'Bỏ qua',
      card_addWord: 'Thêm vào từ điển',
      card_disableRule: 'Tắt quy tắc',
      card_noSuggestion: 'Không có gợi ý sửa tự động',
      card_delete: '(xoá)',
      card_learnMore: 'Tìm hiểu thêm',
      card_close: 'Đóng',
      card_rewrite: 'Cả câu sau khi sửa',
      card_useSentence: 'Dùng câu này',
      card_synonyms: 'Từ đồng nghĩa',
      card_noSynonyms: 'Chưa có từ đồng nghĩa cho “{0}”.',
      card_synSource: 'Chọn một từ để thay. Nguồn: danh sách chọn lọc của GrammarLens, WordNet (tiếng Anh).',

      badge_checking: 'GrammarLens đang kiểm tra…',
      badge_ok: 'GrammarLens: không phát hiện lỗi',
      badge_issues: 'GrammarLens: {0} vấn đề – bấm để xem',
      badge_offline: 'Không kết nối được máy chủ LanguageTool ({0}). Đang dùng bộ máy GrammarLens tích hợp.',
      engine_info: 'Bộ máy GrammarLens {0} – sẵn sàng, không cần mạng',
      badge_error: 'Không kiểm tra được: {0}',
      badge_manual: 'Bấm để kiểm tra',

      panel_issues: '{0} vấn đề',
      panel_noIssues: 'Tuyệt vời! Không phát hiện lỗi nào.',
      panel_language: 'Ngôn ngữ: {0}',
      panel_recheck: 'Kiểm tra lại',
      panel_disableSite: 'Tắt trên trang này',
      panel_settings: 'Cài đặt',
      panel_offline: 'Ngoại tuyến',
      panel_checking: 'Đang kiểm tra…',
      panel_showInText: 'Xem trong văn bản',

      lang_auto: 'Tự động nhận diện',
      lang_vi: 'Tiếng Việt (quy tắc cơ bản)',
      lang_none: '— Không chọn —',
      lang_viDetected: 'Tiếng Việt',
      lang_mixed: '{0} + Tiếng Việt',

      rule_multiSpace: 'Có nhiều khoảng trắng liên tiếp.',
      rule_multiSpace_short: 'Thừa khoảng trắng',
      rule_spaceBeforePunct: 'Không nên đặt khoảng trắng trước dấu câu.',
      rule_spaceBeforePunct_short: 'Khoảng trắng trước dấu câu',
      rule_missingSpace: 'Thiếu khoảng trắng sau dấu câu.',
      rule_missingSpace_short: 'Thiếu khoảng trắng',
      rule_capital: 'Câu nên bắt đầu bằng chữ in hoa.',
      rule_capital_short: 'Viết hoa đầu câu',
      rule_repeat: 'Có thể bạn đã lặp lại một từ.',
      rule_repeat_short: 'Lặp từ',
      rule_lowerI: 'Đại từ “I” trong tiếng Anh luôn viết hoa.',
      rule_aan: 'Dùng “{0}” thay cho “{1}” trước từ này.',
      rule_aan_short: 'Mạo từ a/an',
      rule_misspell: 'Có thể bạn viết sai chính tả. Ý bạn là “{0}”?',
      rule_misspell_short: 'Lỗi chính tả',
      rule_viMisspell: 'Từ này hay bị viết sai. Cách viết đúng: “{0}”.',
      rule_viMisspell_short: 'Lỗi chính tả tiếng Việt',
      rule_local: 'Quy tắc cơ bản của GrammarLens',

      popup_enabled: 'Bật kiểm tra',
      popup_enabledHint: 'Tắt để tạm dừng trên mọi trang',
      popup_site: 'Kiểm tra trên trang này',
      popup_siteUnsupported: 'Trình duyệt không cho tiện ích chạy trên trang này',
      popup_language: 'Ngôn ngữ văn bản',
      popup_quickCheck: 'Kiểm tra nhanh',
      popup_placeholder: 'Dán hoặc gõ văn bản cần kiểm tra…',
      popup_check: 'Kiểm tra',
      popup_copy: 'Sao chép',
      popup_copied: 'Đã chép!',
      popup_clear: 'Xoá',
      popup_settings: 'Cài đặt',
      popup_poweredBy: 'Bộ máy GrammarLens · chạy ngoại tuyến',
      popup_guide: 'Hướng dẫn',
      popup_detected: 'Ngôn ngữ: {0}',

      opt_title: 'Cài đặt GrammarLens',
      opt_saved: 'Đã lưu',
      opt_general: 'Chung',
      opt_enabled: 'Bật GrammarLens',
      opt_autoCheck: 'Tự kiểm tra khi đang gõ',
      opt_showBadge: 'Hiện nút trạng thái ở góc ô văn bản',
      opt_checkCE: 'Kiểm tra cả trình soạn thảo phong phú (Gmail, Facebook, Notion…)',
      opt_picky: 'Chế độ kỹ tính – gợi ý thêm về văn phong',
      opt_synonyms: 'Nhấp đúp vào một từ để xem từ đồng nghĩa',
      opt_tone: 'Văn phong mong muốn',
      opt_toneDefault: 'Thông thường',
      opt_toneFormal: 'Trang trọng (email công việc, bài luận)',
      opt_toneHint: '“Trang trọng” báo thêm từ viết tắt (don’t → do not), từ suồng sã (gonna, a lot of) và câu mở đầu bằng “But/And”.',
      opt_uiLanguage: 'Ngôn ngữ giao diện',
      opt_uiAuto: 'Theo trình duyệt',
      opt_language: 'Ngôn ngữ',
      opt_textLanguage: 'Ngôn ngữ văn bản',
      opt_textLanguageHint:
        '“Tự động nhận diện” phù hợp với hầu hết trường hợp. Bộ máy tích hợp kiểm tra tiếng Việt và tiếng Anh (kể cả đoạn trộn hai thứ tiếng); ngôn ngữ khác cần chọn máy chủ LanguageTool ở mục bên dưới.',
      opt_variants: 'Biến thể ưu tiên khi tự nhận diện',
      opt_english: 'Tiếng Anh',
      opt_german: 'Tiếng Đức',
      opt_portuguese: 'Tiếng Bồ Đào Nha',
      opt_catalan: 'Tiếng Catalan',
      opt_motherTongue: 'Tiếng mẹ đẻ (giúp phát hiện “từ dễ nhầm” giữa hai ngôn ngữ)',
      opt_server: 'Bộ máy kiểm tra',
      opt_server_public: 'LanguageTool miễn phí – api.languagetool.org',
      opt_server_public_hint: 'Thêm hơn 30 ngôn ngữ khác. Văn bản được gửi tới máy chủ LanguageTool; giới hạn khoảng 20 lần kiểm tra mỗi phút. Đoạn tiếng Việt vẫn dùng bộ máy tích hợp.',
      opt_server_premium: 'LanguageTool Premium',
      opt_server_premium_hint: 'Dùng tài khoản trả phí: nhập tên đăng nhập (email) và API key lấy ở trang tài khoản LanguageTool.',
      opt_server_custom: 'Máy chủ LanguageTool riêng',
      opt_server_custom_hint: 'Máy chủ LanguageTool bạn tự cài, ví dụ http://localhost:8081. Văn bản không rời khỏi máy bạn.',
      opt_server_offline: 'GrammarLens tích hợp – ngoại tuyến (khuyên dùng)',
      opt_server_offline_hint: 'Chạy ngay trong trình duyệt: không cần mạng, không cần tài khoản, không giới hạn số lần, văn bản không rời khỏi máy. Kiểm tra chính tả + ngữ pháp tiếng Anh và chính tả tiếng Việt (dấu thanh, từ hay nhầm, gõ Telex sót).',
      opt_username: 'Tên đăng nhập',
      opt_apiKey: 'API key',
      opt_serverUrl: 'Địa chỉ máy chủ',
      opt_testServer: 'Thử kết nối',
      opt_testing: 'Đang thử…',
      opt_testOk: 'Kết nối tốt – {0}',
      opt_testFail: 'Lỗi: {0}',
      opt_dictionary: 'Từ điển cá nhân',
      opt_dictionaryHint: 'Những từ này sẽ không bị báo sai chính tả (tên riêng, thuật ngữ chuyên ngành…).',
      opt_addWord: 'Thêm',
      opt_wordPlaceholder: 'Nhập từ mới…',
      opt_noWords: 'Chưa có từ nào.',
      opt_clearAll: 'Xoá hết',
      opt_rules: 'Quy tắc đã tắt',
      opt_rulesHint: 'Bấm “Tắt quy tắc” trên thẻ gợi ý để thêm vào đây.',
      opt_noRules: 'Chưa tắt quy tắc nào.',
      opt_enableRule: 'Bật lại',
      opt_sites: 'Trang web đã tắt',
      opt_sitesHint: 'GrammarLens sẽ không chạy trên các trang này (kể cả tên miền con).',
      opt_noSites: 'Chưa có trang nào.',
      opt_sitePlaceholder: 'ví dụ: example.com',
      opt_remove: 'Xoá',
      opt_privacy: 'Quyền riêng tư',
      opt_privacyText:
        'Mặc định GrammarLens kiểm tra bằng bộ máy tích hợp ngay trong trình duyệt, nên văn bản không rời khỏi máy bạn. Chỉ khi bạn tự chọn máy chủ LanguageTool miễn phí hoặc Premium, nội dung ô đang gõ mới được gửi tới LanguageTool để kiểm tra. GrammarLens không lưu và không gửi văn bản đi nơi nào khác.',
      opt_about: 'Giới thiệu',
      opt_aboutText: 'GrammarLens là tiện ích mã nguồn mở có bộ máy kiểm tra riêng cho tiếng Việt và tiếng Anh, chạy hoàn toàn ngoại tuyến. Có thể nối thêm LanguageTool nếu cần hơn 30 ngôn ngữ khác. Dữ liệu từ điển: Hunspell en_US (MIT/BSD), wordfreq (CC BY-SA 4.0), LemmInflect (MIT), WordNet 3.0 (Princeton, từ đồng nghĩa).',
      opt_shortcut: 'Phím tắt mở bảng điều khiển: Alt+Shift+G',

      wel_title: 'Cài đặt hoàn tất!',
      wel_subtitle: 'GrammarLens đã sẵn sàng kiểm tra chính tả, ngữ pháp và văn phong mỗi khi bạn viết – trong email, mạng xã hội, Google Forms và hầu hết các trang web.',
      wel_step1_title: 'Ghim GrammarLens lên thanh công cụ',
      wel_step1_text: 'Bấm biểu tượng mảnh ghép ở góc phải trên trình duyệt, rồi bấm hình ghim cạnh GrammarLens để luôn thấy nó.',
      wel_step2_title: 'Thử ngay',
      wel_step2_text: 'Hai ô dưới đây có sẵn lỗi. Bấm vào chữ được gạch chân để xem gợi ý, hoặc bấm nút tròn ở góc ô để xem tất cả.',
      wel_textareaLabel: 'Ô văn bản thường',
      wel_ceLabel: 'Trình soạn thảo phong phú (giống Gmail)',
      wel_step3_title: 'Tuỳ chỉnh theo ý bạn',
      wel_step3_text: 'Chọn ngôn ngữ, thêm từ vào từ điển cá nhân, tắt trên trang nhạy cảm hoặc dùng máy chủ riêng.',
      wel_openSettings: 'Mở cài đặt',
      wel_legend: 'Ý nghĩa màu gạch chân',
      wel_noteVi:
        'GrammarLens kiểm tra tiếng Việt ngay trong trình duyệt: sai dấu thanh hoặc đặt dấu sai chỗ, từ hay nhầm (“sử lý” → “xử lý”, “giử gìn” → “giữ gìn”), lỗi gõ Telex sót (“vieejt” → “việt”), khoảng trắng, dấu câu và viết hoa đầu câu.',
      wel_sampleEn:
        'Thank you for you help yesterday. I has finished the report and send it to the managment team. Please let me know if their is any problem.',
      wel_sampleCe:
        'our marketing plan focus on young customer . We will recieve the budget next week,and the the campaign start in May.',
      wel_sampleVi: 'Chúng tôi cần sử lý dữ liệu và chia sẽ báo cáo  với cả nhóm .',

      ctx_checkSelection: 'Kiểm tra đoạn đã chọn bằng GrammarLens',
      ctx_toggleSite: 'Bật/tắt GrammarLens trên trang này',
    },

    en: {
      kind_spelling: 'Spelling',
      kind_grammar: 'Grammar',
      kind_style: 'Style',

      card_ignore: 'Ignore',
      card_addWord: 'Add to dictionary',
      card_disableRule: 'Turn off rule',
      card_noSuggestion: 'No automatic suggestion',
      card_delete: '(delete)',
      card_learnMore: 'Learn more',
      card_close: 'Close',
      card_rewrite: 'Whole sentence, fixed',
      card_useSentence: 'Use this sentence',
      card_synonyms: 'Synonyms',
      card_noSynonyms: 'No synonyms for “{0}”.',
      card_synSource: 'Pick a word to replace it. Sources: GrammarLens list, WordNet (English).',

      badge_checking: 'GrammarLens is checking…',
      badge_ok: 'GrammarLens: no issues found',
      badge_issues: 'GrammarLens: {0} issues – click to review',
      badge_offline: 'Could not reach the LanguageTool server ({0}). Using the built-in GrammarLens engine.',
      engine_info: 'GrammarLens engine {0} – ready, no network needed',
      badge_error: 'Check failed: {0}',
      badge_manual: 'Click to check',

      panel_issues: '{0} issues',
      panel_noIssues: 'Great! No issues found.',
      panel_language: 'Language: {0}',
      panel_recheck: 'Re-check',
      panel_disableSite: 'Disable on this site',
      panel_settings: 'Settings',
      panel_offline: 'Offline',
      panel_checking: 'Checking…',
      panel_showInText: 'Show in text',

      lang_auto: 'Auto-detect',
      lang_vi: 'Vietnamese (basic rules)',
      lang_none: '— None —',
      lang_viDetected: 'Vietnamese',
      lang_mixed: '{0} + Vietnamese',

      rule_multiSpace: 'Multiple consecutive spaces.',
      rule_multiSpace_short: 'Extra spaces',
      rule_spaceBeforePunct: 'Remove the space before the punctuation mark.',
      rule_spaceBeforePunct_short: 'Space before punctuation',
      rule_missingSpace: 'Add a space after the punctuation mark.',
      rule_missingSpace_short: 'Missing space',
      rule_capital: 'A sentence should start with a capital letter.',
      rule_capital_short: 'Capitalization',
      rule_repeat: 'Possible typo: you repeated a word.',
      rule_repeat_short: 'Repeated word',
      rule_lowerI: 'The pronoun “I” is always capitalized.',
      rule_aan: 'Use “{0}” instead of “{1}” before this word.',
      rule_aan_short: 'Article a/an',
      rule_misspell: 'Possible spelling mistake. Did you mean “{0}”?',
      rule_misspell_short: 'Spelling mistake',
      rule_viMisspell: 'This Vietnamese word is commonly misspelled. Correct form: “{0}”.',
      rule_viMisspell_short: 'Vietnamese spelling',
      rule_local: 'GrammarLens basic rule',

      popup_enabled: 'Checking enabled',
      popup_enabledHint: 'Turn off to pause everywhere',
      popup_site: 'Check on this site',
      popup_siteUnsupported: 'The browser does not allow extensions on this page',
      popup_language: 'Text language',
      popup_quickCheck: 'Quick check',
      popup_placeholder: 'Paste or type text to check…',
      popup_check: 'Check',
      popup_copy: 'Copy',
      popup_copied: 'Copied!',
      popup_clear: 'Clear',
      popup_settings: 'Settings',
      popup_poweredBy: 'GrammarLens engine · works offline',
      popup_guide: 'Guide',
      popup_detected: 'Language: {0}',

      opt_title: 'GrammarLens settings',
      opt_saved: 'Saved',
      opt_general: 'General',
      opt_enabled: 'Enable GrammarLens',
      opt_autoCheck: 'Check automatically while typing',
      opt_showBadge: 'Show the status button in the corner of text fields',
      opt_checkCE: 'Also check rich-text editors (Gmail, Facebook, Notion…)',
      opt_picky: 'Picky mode – more style suggestions',
      opt_synonyms: 'Double-click a word to see synonyms',
      opt_tone: 'Writing tone',
      opt_toneDefault: 'Neutral',
      opt_toneFormal: 'Formal (work email, essays)',
      opt_toneHint: '“Formal” also flags contractions (don’t → do not), casual words (gonna, a lot of) and sentences that start with “But/And”.',
      opt_uiLanguage: 'Interface language',
      opt_uiAuto: 'Same as browser',
      opt_language: 'Language',
      opt_textLanguage: 'Text language',
      opt_textLanguageHint:
        '“Auto-detect” works for most cases. The built-in engine checks Vietnamese and English (also mixed paragraphs); for other languages choose a LanguageTool server below.',
      opt_variants: 'Preferred variants for auto-detect',
      opt_english: 'English',
      opt_german: 'German',
      opt_portuguese: 'Portuguese',
      opt_catalan: 'Catalan',
      opt_motherTongue: 'Mother tongue (helps detect “false friends”)',
      opt_server: 'Checking engine',
      opt_server_public: 'LanguageTool free – api.languagetool.org',
      opt_server_public_hint: 'Adds 30+ other languages. Text is sent to the LanguageTool servers; limited to about 20 checks per minute. Vietnamese paragraphs still use the built-in engine.',
      opt_server_premium: 'LanguageTool Premium',
      opt_server_premium_hint: 'Use a paid account: enter your username (email) and the API key from your LanguageTool account page.',
      opt_server_custom: 'Own LanguageTool server',
      opt_server_custom_hint: 'A LanguageTool server you run yourself, e.g. http://localhost:8081. Your text never leaves your machine.',
      opt_server_offline: 'Built-in GrammarLens engine – offline (recommended)',
      opt_server_offline_hint: 'Runs inside your browser: no network, no account, no limits, your text never leaves the device. Checks English spelling + grammar and Vietnamese spelling (tone marks, commonly confused words, leftover Telex typing).',
      opt_username: 'Username',
      opt_apiKey: 'API key',
      opt_serverUrl: 'Server URL',
      opt_testServer: 'Test connection',
      opt_testing: 'Testing…',
      opt_testOk: 'Connection OK – {0}',
      opt_testFail: 'Error: {0}',
      opt_dictionary: 'Personal dictionary',
      opt_dictionaryHint: 'These words are never flagged as misspelled (names, technical terms…).',
      opt_addWord: 'Add',
      opt_wordPlaceholder: 'New word…',
      opt_noWords: 'No words yet.',
      opt_clearAll: 'Remove all',
      opt_rules: 'Disabled rules',
      opt_rulesHint: 'Click “Turn off rule” on a suggestion card to add one here.',
      opt_noRules: 'No disabled rules.',
      opt_enableRule: 'Turn on',
      opt_sites: 'Disabled websites',
      opt_sitesHint: 'GrammarLens will not run on these sites (including subdomains).',
      opt_noSites: 'No websites yet.',
      opt_sitePlaceholder: 'e.g. example.com',
      opt_remove: 'Remove',
      opt_privacy: 'Privacy',
      opt_privacyText:
        'By default GrammarLens checks with its built-in engine inside the browser, so your text never leaves your device. Only if you choose the free or Premium LanguageTool server is the content of the field you are typing in sent to LanguageTool. GrammarLens does not store it or send it anywhere else.',
      opt_about: 'About',
      opt_aboutText: 'GrammarLens is an open-source extension with its own checking engine for Vietnamese and English that works fully offline. LanguageTool can be connected for 30+ other languages. Dictionary data: Hunspell en_US (MIT/BSD), wordfreq (CC BY-SA 4.0), LemmInflect (MIT), WordNet 3.0 (Princeton, từ đồng nghĩa).',
      opt_shortcut: 'Shortcut to open the panel: Alt+Shift+G',

      wel_title: 'You’re all set!',
      wel_subtitle: 'GrammarLens is ready to check your spelling, grammar and style whenever you write – in email, social media, Google Forms and most websites.',
      wel_step1_title: 'Pin GrammarLens to the toolbar',
      wel_step1_text: 'Click the puzzle-piece icon at the top right of your browser, then click the pin next to GrammarLens.',
      wel_step2_title: 'Try it now',
      wel_step2_text: 'The boxes below contain mistakes. Click an underlined word to see suggestions, or click the round button in the corner to review everything.',
      wel_textareaLabel: 'Plain text box',
      wel_ceLabel: 'Rich-text editor (like Gmail)',
      wel_step3_title: 'Make it yours',
      wel_step3_text: 'Choose languages, add words to your dictionary, disable it on sensitive sites or use your own server.',
      wel_openSettings: 'Open settings',
      wel_legend: 'What the colors mean',
      wel_noteVi:
        'GrammarLens checks Vietnamese right in your browser: wrong or misplaced tone marks, commonly confused words (“sử lý” → “xử lý”), leftover Telex typing (“vieejt” → “việt”), spaces, punctuation and sentence capitals.',
      wel_sampleEn:
        'Thank you for you help yesterday. I has finished the report and send it to the managment team. Please let me know if their is any problem.',
      wel_sampleCe:
        'our marketing plan focus on young customer . We will recieve the budget next week,and the the campaign start in May.',
      wel_sampleVi: 'Chúng tôi cần sử lý dữ liệu và chia sẽ báo cáo  với cả nhóm .',

      ctx_checkSelection: 'Check selection with GrammarLens',
      ctx_toggleSite: 'Turn GrammarLens on/off for this site',
    },
  };

  let lang = 'vi';

  function resolve(code) {
    if (code === 'vi' || code === 'en') return code;
    let ui = 'en';
    try {
      ui = (chrome.i18n && chrome.i18n.getUILanguage && chrome.i18n.getUILanguage()) || navigator.language || 'en';
    } catch (e) {
      ui = (root.navigator && root.navigator.language) || 'en';
    }
    return String(ui).toLowerCase().startsWith('vi') ? 'vi' : 'en';
  }

  function setLang(code) {
    lang = resolve(code);
    return lang;
  }

  function t(key, ...subs) {
    let s = (STRINGS[lang] && STRINGS[lang][key]) || STRINGS.en[key] || key;
    subs.forEach((v, i) => {
      s = s.split('{' + i + '}').join(String(v));
    });
    return s;
  }

  /** Localize every element carrying data-i18n / data-i18n-placeholder / data-i18n-title. */
  function apply(scope) {
    const rootEl = scope || document;
    rootEl.querySelectorAll('[data-i18n]').forEach((el) => {
      el.textContent = t(el.getAttribute('data-i18n'));
    });
    rootEl.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      el.setAttribute('placeholder', t(el.getAttribute('data-i18n-placeholder')));
    });
    rootEl.querySelectorAll('[data-i18n-title]').forEach((el) => {
      el.setAttribute('title', t(el.getAttribute('data-i18n-title')));
    });
    if (rootEl.documentElement) rootEl.documentElement.lang = lang;
  }

  GL.i18n = { t, setLang, apply, get lang() { return lang; } };
})(globalThis);

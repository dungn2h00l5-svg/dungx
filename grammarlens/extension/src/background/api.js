/*
 * GrammarLens – checking service (runs in the background worker).
 *
 * Default ("offline" setting): the built-in GrammarLens engine (src/engine/), which runs
 * entirely inside the extension – no network, no account, English + Vietnamese.
 * Optional: a LanguageTool server (public / premium / own server) for other languages;
 * Vietnamese paragraphs and any failed request still go through the built-in engine.
 * LanguageTool docs: https://languagetool.org/http-api/
 */
(function (root) {
  'use strict';
  const GL = (root.GL = root.GL || {});
  if (GL.api) return;

  const PUBLIC_URL = 'https://api.languagetool.org/v2';
  const PREMIUM_URL = 'https://api.languagetoolplus.com/v2';
  const encoder = new TextEncoder();
  const bytes = (s) => encoder.encode(s).length;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const FALLBACK_LANGUAGES = [
    ['Arabic', 'ar'], ['Catalan', 'ca-ES'], ['Chinese', 'zh-CN'], ['Danish', 'da-DK'], ['Dutch', 'nl'],
    ['English', 'en'], ['English (US)', 'en-US'], ['English (GB)', 'en-GB'], ['English (Australian)', 'en-AU'],
    ['English (Canadian)', 'en-CA'], ['French', 'fr'], ['German', 'de'], ['German (Germany)', 'de-DE'],
    ['Greek', 'el-GR'], ['Irish', 'ga-IE'], ['Italian', 'it'], ['Japanese', 'ja-JP'], ['Khmer', 'km-KH'],
    ['Persian', 'fa'], ['Polish', 'pl-PL'], ['Portuguese', 'pt'], ['Portuguese (Brazil)', 'pt-BR'],
    ['Portuguese (Portugal)', 'pt-PT'], ['Romanian', 'ro-RO'], ['Russian', 'ru-RU'], ['Slovak', 'sk-SK'],
    ['Slovenian', 'sl-SI'], ['Spanish', 'es'], ['Swedish', 'sv'], ['Tagalog', 'tl-PH'], ['Tamil', 'ta-IN'],
    ['Ukrainian', 'uk-UA'],
  ].map(([name, longCode]) => ({ name, code: longCode.split('-')[0], longCode }));

  function baseUrl(s) {
    if (s.server === 'premium') return PREMIUM_URL;
    if (s.server === 'custom') {
      let u = String(s.customServerUrl || '').trim().replace(/\/+$/, '');
      if (!/^https?:\/\//i.test(u)) u = 'http://' + u;
      return u.replace(/\/v2(\/check)?$/, '') + '/v2';
    }
    return PUBLIC_URL;
  }

  function maxBytes(s) {
    return s.server === 'public' ? 18000 : 60000;
  }

  /* ---------------- rate limiting (free API: ~20 requests / minute) ---------------- */
  const recent = [];
  async function throttle(s) {
    if (s.server !== 'public') return;
    const now = Date.now();
    while (recent.length && now - recent[0] > 60000) recent.shift();
    if (recent.length >= 18) await sleep(Math.min(60000 - (now - recent[0]) + 100, 12000));
    recent.push(Date.now());
  }

  /* ---------------- cache + in-flight de-duplication ---------------- */
  const cache = new Map();
  const inflight = new Map();
  const CACHE_SIZE = 80;

  function paramsFor(text, s, langOverride) {
    const p = new URLSearchParams();
    const lang = langOverride || (s.language && s.language !== 'vi' ? s.language : 'auto');
    p.set('text', text);
    p.set('language', lang);
    if (lang === 'auto') {
      const pv = Object.values(s.variants || {}).filter(Boolean);
      if (pv.length) p.set('preferredVariants', pv.join(','));
    }
    if (s.motherTongue) p.set('motherTongue', s.motherTongue);
    if (s.picky) p.set('level', 'picky');
    if (s.server === 'premium' && s.premiumUsername && s.premiumApiKey) {
      p.set('username', s.premiumUsername);
      p.set('apiKey', s.premiumApiKey);
    }
    return p;
  }

  async function request(text, s, langOverride, useCache = true) {
    const url = baseUrl(s) + '/check';
    const params = paramsFor(text, s, langOverride);
    const key = url + '?' + params.toString();
    if (useCache && cache.has(key)) {
      const v = cache.get(key);
      cache.delete(key);
      cache.set(key, v);
      return v;
    }
    if (inflight.has(key)) return inflight.get(key);

    const job = (async () => {
      for (let attempt = 0; ; attempt++) {
        await throttle(s);
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 20000);
        let res;
        try {
          res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
            body: params,
            signal: ctrl.signal,
          });
        } catch (e) {
          throw Object.assign(new Error(e.name === 'AbortError' ? 'timeout' : 'network error'), { network: true });
        } finally {
          clearTimeout(timer);
        }
        if (res.status === 429 && attempt === 0) {
          await sleep(3000);
          continue;
        }
        if (!res.ok) {
          const body = (await res.text().catch(() => '')).replace(/\s+/g, ' ').trim().slice(0, 160);
          throw Object.assign(new Error(body || 'HTTP ' + res.status), { status: res.status });
        }
        const data = await res.json();
        const lang = data.language || {};
        const detected = lang.detectedLanguage || {};
        const result = {
          matches: data.matches || [],
          language: { code: lang.code || detected.code || '', name: lang.name || detected.name || '' },
          software: data.software || {},
        };
        cache.set(key, result);
        if (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value);
        return result;
      }
    })();
    inflight.set(key, job);
    try {
      return await job;
    } finally {
      inflight.delete(key);
    }
  }

  /* ---------------- splitting text into chunks ---------------- */

  /* ---------------- built-in engine ---------------- */
  const ENGINE = root.GLEngine;

  /** Map the "text language" setting to what the engine understands. */
  function engineLanguage(code) {
    const c = String(code || 'auto').toLowerCase();
    if (c === 'vi' || c.startsWith('vi-')) return 'vi';
    if (c === 'en' || c.startsWith('en-')) return 'en';
    return 'auto';
  }

  function runEngine(str, s, langCode) {
    return ENGINE.check(str, {
      language: engineLanguage(langCode),
      uiLang: GL.i18n.lang === 'en' ? 'en' : 'vi',
      dictionary: s.dictionary || [],
      picky: !!s.picky,
      tone: s.tone === 'formal' ? 'formal' : 'default',
    });
  }

  /**
   * Synonyms for the word between start and end (offsets in text). Works in every
   * server mode because it never needs the network. Each edit also carries the
   * original text so the page can check it is still there before replacing.
   */
  function synonyms(text, start, end, s, langCode) {
    if (!ENGINE || typeof ENGINE.synonyms !== 'function') return { ok: false, error: 'no engine' };
    const res = ENGINE.synonyms(text, start, end, {
      language: engineLanguage(langCode || s.language),
      uiLang: GL.i18n.lang === 'en' ? 'en' : 'vi',
    });
    if (!res) return { ok: true, result: null };
    for (const g of res.groups) {
      g.edits = g.edits.map((ed) => Object.assign({}, ed, { text: text.substr(ed.offset, ed.length) }));
    }
    return { ok: true, result: res };
  }

  function isVietnamese(str) {
    const d = ENGINE.detect(str);
    return d === 'vi' || d === 'vi-plain';
  }

  /**
   * LanguageTool mode only: split text into chunks that are either Vietnamese
   * (checked by the built-in engine) or not (sent to LanguageTool), each small
   * enough for the server limit.
   */
  function planChunks(text, s) {
    const limit = maxBytes(s);
    const forceVi = s.language === 'vi';
    const paragraphs = [];
    let start = 0;
    for (let i = 0; i <= text.length; i++) {
      if (i === text.length || text[i] === '\n') {
        if (i > start) paragraphs.push({ start, end: i });
        start = i + 1;
      }
    }
    const pieces = [];
    for (const p of paragraphs) {
      const str = text.slice(p.start, p.end);
      if (!str.trim()) continue;
      const type = forceVi || isVietnamese(str) ? 'vi' : 'remote';
      if (type === 'remote' && bytes(str) > limit) {
        // A single huge paragraph: cut at whitespace roughly every limit/3 characters.
        const step = Math.floor(limit / 3);
        let a = p.start;
        while (a < p.end) {
          let b = Math.min(p.end, a + step);
          if (b < p.end) {
            const ws = text.lastIndexOf(' ', b);
            if (ws > a + step / 2) b = ws + 1;
          }
          pieces.push({ start: a, end: b, type });
          a = b;
        }
      } else {
        pieces.push({ start: p.start, end: p.end, type });
      }
    }
    // Merge neighbours of the same type while they fit.
    const chunks = [];
    for (const piece of pieces) {
      const last = chunks[chunks.length - 1];
      if (last && last.type === piece.type && (piece.type === 'vi' || bytes(text.slice(last.start, piece.end)) <= limit)) {
        last.end = piece.end;
      } else {
        chunks.push(Object.assign({}, piece));
      }
    }
    return chunks;
  }

  async function check(text, s, opts) {
    opts = opts || {};
    const langCode = opts.language || s.language;

    if (s.server === 'offline') {
      const res = runEngine(text, s, langCode);
      return {
        ok: true,
        matches: GL.matches.sort(res.matches.map((m) => GL.matches.normalize(m, text, 0, 'local'))),
        language: { code: res.language.code, name: res.language.name },
        source: 'local',
        warning: '',
      };
    }

    const chunks = planChunks(text, s);
    const matches = [];
    let language = null;
    let hasVi = false;
    let warning = '';
    let usedLocal = false;

    for (const c of chunks) {
      const str = text.slice(c.start, c.end);
      if (c.type === 'vi') {
        hasVi = true;
        for (const m of runEngine(str, s, 'vi').matches) matches.push(GL.matches.normalize(m, text, c.start, 'local'));
        continue;
      }
      try {
        const res = await request(str, s, opts.language);
        if (!language && res.language.name) language = res.language;
        for (const m of res.matches) {
          if (m.offset + m.length > str.length) continue;
          matches.push(GL.matches.normalize(m, text, c.start, 'remote'));
        }
      } catch (e) {
        // Server unreachable or refused: fall back to the built-in engine for this chunk.
        warning = e.message || String(e);
        usedLocal = true;
        const res = runEngine(str, s, langCode);
        if (!language && res.language.name) language = { code: res.language.code, name: res.language.name };
        for (const m of res.matches) matches.push(GL.matches.normalize(m, text, c.start, 'local'));
      }
    }

    let langName = language ? language.name : '';
    if (hasVi) langName = langName && !/việt|vietnam/i.test(langName) ? GL.i18n.t('lang_mixed', langName) : GL.i18n.t('lang_viDetected');
    return {
      ok: true,
      matches: GL.matches.sort(matches),
      language: { code: language ? language.code : hasVi ? 'vi' : '', name: langName },
      source: warning ? 'fallback' : usedLocal && !language ? 'local' : 'remote',
      warning,
    };
  }

  async function test(s) {
    if (s.server === 'offline') {
      ENGINE.warmUp();
      return { ok: true, info: GL.i18n.t('engine_info', ENGINE.version) };
    }
    try {
      const res = await request('This is an test.', s, 'en-US', false);
      const sw = res.software || {};
      return { ok: true, info: [sw.name || 'LanguageTool', sw.version || ''].join(' ').trim() };
    } catch (e) {
      return { ok: false, error: e.message || String(e) };
    }
  }

  const ENGINE_LANGUAGES = [{ name: 'English', code: 'en', longCode: 'en' }];

  async function languages(s) {
    // The built-in engine needs no network: it knows English and Vietnamese.
    if (s.server === 'offline') return ENGINE_LANGUAGES;
    const base = baseUrl(s);
    const stored = (await chrome.storage.local.get('languagesCache')).languagesCache;
    if (stored && stored.base === base && Date.now() - stored.time < 86400000 && stored.list.length) return stored.list;
    try {
      const res = await fetch(base + '/languages', { headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const list = (await res.json()).filter((l) => l && l.longCode && l.name);
      if (list.length) {
        await chrome.storage.local.set({ languagesCache: { base, time: Date.now(), list } });
        return list;
      }
    } catch (e) {
      /* fall through */
    }
    return FALLBACK_LANGUAGES;
  }

  /* ---------------- optional AI assistant ---------------- */

  /** Short hints from the built-in engine, given to the AI as a second opinion. */
  function engineHints(text, s) {
    try {
      const res = runEngine(text, s, s.language);
      return res.matches
        .filter((m) => m.replacements && m.replacements.length)
        .slice(0, 12)
        .map((m) => '"' + text.substr(m.offset, m.length) + '" → "' + m.replacements[0].value + '"');
    } catch (e) {
      return [];
    }
  }

  /** Offline fallback when the AI fails: the built-in engine's fixes applied to the same text. */
  function offlineFix(text, s) {
    try {
      const res = runEngine(text, s, s.language);
      return root.GLAI.applyMatches(text, res.matches);
    } catch (e) {
      return null;
    }
  }

  /**
   * msg: { action, text, word?, sentence? } → { ok, result } | { ok: false, code, error, fallback? }
   * keys: the "aiKeys" object (read by the service worker only).
   * Only this request's text is sent, to the provider the user chose, with their own key.
   */
  async function ai(msg, s, keys) {
    const AI = root.GLAI;
    const uiLang = GL.i18n.lang === 'en' ? 'en' : 'vi';
    const text = String(msg.text || '');
    try {
      if (!AI) throw Object.assign(new Error('AI module missing'), { code: 'http' });
      const cfg = GL.settings.aiConfig(s, keys);
      if (!GL.settings.aiReady(s) || !AI.configured(cfg)) throw Object.assign(new Error('off'), { code: cfg.provider === 'off' ? 'off' : 'nokey' });
      const req = { action: msg.action, text, uiLang, word: msg.word, sentence: msg.sentence };
      if (msg.action === 'improve') req.hints = engineHints(text, s);
      const result = await AI.run(cfg, req);
      return { ok: true, result };
    } catch (e) {
      const out = { ok: false, code: e.code || 'http', error: AI ? AI.message(e, uiLang) : String(e.message || e) };
      // Fall back to the offline engine (not for translation or synonyms, which it cannot do).
      if (AI && msg.action !== 'translate' && msg.action !== 'synonyms' && text.trim()) {
        out.fallback = offlineFix(text.length > 20000 ? text.slice(0, 20000) : text, s) || { value: null, count: 0 };
      }
      return out;
    }
  }

  async function aiTest(s, keys) {
    const AI = root.GLAI;
    const uiLang = GL.i18n.lang === 'en' ? 'en' : 'vi';
    try {
      const cfg = GL.settings.aiConfig(s, keys);
      if (!AI.configured(cfg)) throw Object.assign(new Error('no key'), { code: 'nokey' });
      return await AI.test(cfg);
    } catch (e) {
      return { ok: false, code: e.code || 'http', error: AI.message(e, uiLang) };
    }
  }

  GL.api = { check, synonyms, ai, aiTest, test, languages, planChunks, baseUrl, engineLanguage };
})(globalThis);

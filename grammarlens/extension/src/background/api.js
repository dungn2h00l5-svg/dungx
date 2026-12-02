/*
 * GrammarLens – LanguageTool HTTP API client (runs in the background worker).
 * Docs: https://languagetool.org/http-api/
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

  /**
   * Split text into chunks that are either Vietnamese (checked locally) or not
   * (sent to LanguageTool), each small enough for the server limit.
   */
  function planChunks(text, s) {
    const limit = maxBytes(s);
    const forceVi = s.language === 'vi';
    const offline = s.server === 'offline';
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
      const vi = forceVi || GL.localRules.isVietnamese(str);
      const type = vi ? 'vi' : offline ? 'local' : 'remote';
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
      if (last && last.type === piece.type && bytes(text.slice(last.start, piece.end)) <= limit) {
        last.end = piece.end;
      } else {
        chunks.push(Object.assign({}, piece));
      }
    }
    return chunks;
  }

  async function check(text, s, opts) {
    opts = opts || {};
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
        for (const m of GL.localRules.check(str, { vietnamese: true })) matches.push(GL.matches.normalize(m, text, c.start, 'local'));
        continue;
      }
      if (c.type === 'local') {
        usedLocal = true;
        for (const m of GL.localRules.check(str, { vietnamese: false })) matches.push(GL.matches.normalize(m, text, c.start, 'local'));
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
        warning = e.message || String(e);
        usedLocal = true;
        for (const m of GL.localRules.check(str, { vietnamese: false })) matches.push(GL.matches.normalize(m, text, c.start, 'local'));
      }
    }

    let langName = language ? language.name : '';
    if (hasVi) langName = langName ? GL.i18n.t('lang_mixed', langName) : GL.i18n.t('lang_viDetected');
    return {
      ok: true,
      matches: GL.matches.sort(matches),
      language: { code: language ? language.code : hasVi ? 'vi' : '', name: langName },
      source: warning ? 'fallback' : usedLocal && !language ? 'local' : 'remote',
      warning,
    };
  }

  async function test(s) {
    if (s.server === 'offline') return { ok: true, info: GL.i18n.t('opt_server_offline') };
    try {
      const res = await request('This is an test.', s, 'en-US', false);
      const sw = res.software || {};
      return { ok: true, info: [sw.name || 'LanguageTool', sw.version || ''].join(' ').trim() };
    } catch (e) {
      return { ok: false, error: e.message || String(e) };
    }
  }

  async function languages(s) {
    const base = s.server === 'offline' ? PUBLIC_URL : baseUrl(s);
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

  GL.api = { check, test, languages, planChunks, baseUrl };
})(globalThis);

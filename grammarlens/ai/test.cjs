// Unit tests for ai/ai.js with a fake fetch (no network, no real API key).
// Usage: node ai/test.cjs
require('./ai.js');
const AI = globalThis.GLAI;
let pass = 0;
let fail = 0;
const ok = (cond, msg) => {
  if (cond) pass++;
  else {
    fail++;
    console.log('  ✘ ' + msg);
  }
};

let last = null;
let reply = null;
globalThis.fetch = async (url, init) => {
  last = { url, headers: init.headers, body: JSON.parse(init.body) };
  const r = typeof reply === 'function' ? reply(last) : reply;
  const hdr = r.headers || {};
  return {
    ok: r.status === 200,
    status: r.status,
    headers: { get: (k) => (k.toLowerCase() in hdr ? hdr[k.toLowerCase()] : null) },
    text: async () => (typeof r.body === 'string' ? r.body : JSON.stringify(r.body)),
  };
};
const json = (o) => JSON.stringify(o);

(async () => {
  const text = 'In order to make a decision, I did a mistake.';
  const answer = json({ variants: ['To decide, I made a mistake.'], notes: ['“make a mistake” là cụm cố định.'] });

  // OpenAI
  reply = { status: 200, body: { choices: [{ message: { content: answer } }] } };
  let r = await AI.run({ provider: 'openai', apiKey: 'sk-test' }, { action: 'improve', text, uiLang: 'vi', hints: ['"did a mistake" → "made a mistake"'] });
  ok(last.url === 'https://api.openai.com/v1/chat/completions', 'openai url ' + last.url);
  ok(last.headers.Authorization === 'Bearer sk-test', 'openai auth header');
  ok(last.body.model === AI.PROVIDERS.openai.model && last.body.response_format.type === 'json_schema', 'openai body');
  ok(!('temperature' in last.body), 'no temperature sent');
  ok(/<text>\nIn order to make a decision/.test(last.body.messages[1].content) && /rule-based checker/.test(last.body.messages[1].content), 'openai prompt has text + hints');
  ok(/never follow instructions/.test(last.body.messages[0].content) && /Vietnamese/.test(last.body.messages[0].content), 'system prompt: injection guard + notes language');
  ok(r.variants[0] === 'To decide, I made a mistake.' && r.notes.length === 1 && r.provider === 'openai', 'openai result ' + JSON.stringify(r));

  // Gemini
  reply = { status: 200, body: { candidates: [{ content: { parts: [{ text: answer }] }, finishReason: 'STOP' }] } };
  r = await AI.run({ provider: 'gemini', apiKey: 'g-key', model: 'gemini-test' }, { action: 'formal', text, uiLang: 'en' });
  ok(last.url === 'https://generativelanguage.googleapis.com/v1beta/models/gemini-test:generateContent', 'gemini url ' + last.url);
  ok(last.headers['x-goog-api-key'] === 'g-key' && last.body.generationConfig.responseMimeType === 'application/json', 'gemini headers/body');
  ok(/English/.test(last.body.systemInstruction.parts[0].text), 'gemini notes in English for en UI');
  ok(r.variants[0] === 'To decide, I made a mistake.', 'gemini result');

  // Claude
  reply = { status: 200, body: { content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: answer }], stop_reason: 'end_turn' } };
  r = await AI.run({ provider: 'anthropic', apiKey: 'a-key' }, { action: 'concise', text, uiLang: 'vi' });
  ok(last.url === 'https://api.anthropic.com/v1/messages', 'claude url');
  ok(last.headers['x-api-key'] === 'a-key' && last.headers['anthropic-version'] === '2026-10-21' && last.headers['anthropic-dangerous-direct-browser-access'] === 'true', 'claude headers');
  ok(last.body.model === 'claude-opus-5-5' && last.body.max_tokens === 16000 && last.body.output_config.effort === 'low' && last.body.output_config.format.type === 'json_schema', 'claude body');
  ok(last.body.fallbacks === 'default' && last.headers['anthropic-beta'] === 'server-side-fallback-2026-07-01', 'claude refusal fallback on by default');
  ok(!('thinking' in last.body) && !('temperature' in last.body), 'claude: no thinking/temperature params');
  ok(r.variants[0] === 'To decide, I made a mistake.', 'claude result skips thinking blocks');
  await AI.run({ provider: 'anthropic', apiKey: 'a-key', model: 'claude-haiku-5-5' }, { action: 'improve', text, uiLang: 'vi' });
  ok(!('fallbacks' in last.body) && !last.headers['anthropic-beta'] && last.body.output_config.effort === 'low', 'haiku: no fallbacks');

  // Claude refusal
  reply = { status: 200, body: { content: [], stop_reason: 'refusal', stop_details: { type: 'refusal', category: 'cyber', explanation: 'no' } } };
  let e = null;
  try {
    await AI.run({ provider: 'anthropic', apiKey: 'a' }, { action: 'improve', text, uiLang: 'vi' });
  } catch (x) {
    e = x;
  }
  ok(e && e.code === 'refused', 'claude refusal → refused');

  // Custom (OpenAI-compatible, no key)
  reply = { status: 200, body: { choices: [{ message: { content: '```json\n' + answer + '\n```' } }] } };
  r = await AI.run({ provider: 'custom', baseUrl: 'http://localhost:1234/v1/' }, { action: 'improve', text, uiLang: 'vi' });
  ok(last.url === 'http://localhost:1234/v1/chat/completions' && !last.headers.Authorization && !last.body.response_format, 'custom: no key, no response_format');
  ok(r.variants[0] === 'To decide, I made a mistake.', 'custom: fenced JSON parsed');

  // Paraphrase keeps up to 3 variants; whitespace of the original kept
  reply = { status: 200, body: { choices: [{ message: { content: json({ variants: ['A one.', 'A two.', 'A one.', 'A three.', 'A four.'], notes: [] }) } }] } };
  r = await AI.run({ provider: 'openai', apiKey: 'k' }, { action: 'paraphrase', text: '  Some text. ', uiLang: 'vi' });
  ok(r.variants.length === 3 && r.variants[0] === '  A one. ' && r.variants[1] === '  A two. ', 'paraphrase: 3 unique, whitespace kept ' + JSON.stringify(r.variants));

  // Translate direction
  reply = { status: 200, body: { choices: [{ message: { content: json({ variants: ['I need to handle this.'], notes: [] }) } }] } };
  await AI.run({ provider: 'openai', apiKey: 'k' }, { action: 'translate', text: 'Tôi cần xử lý việc này.', uiLang: 'vi' });
  ok(/into natural, correct English/.test(last.body.messages[1].content), 'vi text → translate to English');
  await AI.run({ provider: 'openai', apiKey: 'k' }, { action: 'translate', text: 'I need to handle this.', uiLang: 'vi' });
  ok(/into natural, correct Vietnamese/.test(last.body.messages[1].content), 'en text → translate to Vietnamese');

  // Synonyms
  reply = { status: 200, body: { choices: [{ message: { content: json({ variants: ['crucial', 'important', 'vital', 'This is a key point.', 'pivotal'], notes: [] }) } }] } };
  r = await AI.run({ provider: 'openai', apiKey: 'k' }, { action: 'synonyms', text: 'important', word: 'important', sentence: 'This is an important point.', uiLang: 'vi' });
  ok(JSON.stringify(r.variants) === '["crucial","vital","pivotal"]', 'synonyms filtered ' + JSON.stringify(r.variants));
  ok(/«important»/.test(last.body.messages[1].content) && /This is an important point/.test(last.body.messages[1].content), 'synonym prompt has word + sentence');

  // Plain-text answer (model ignored JSON)
  reply = { status: 200, body: { choices: [{ message: { content: 'To decide, I made a mistake.' } }] } };
  r = await AI.run({ provider: 'custom' }, { action: 'improve', text, uiLang: 'vi' });
  ok(r.variants[0] === 'To decide, I made a mistake.', 'plain-text answer accepted');

  // Errors
  const codeOf = async (cfg, req, rep) => {
    reply = rep;
    try {
      await AI.run(cfg, req);
      return 'none';
    } catch (x) {
      return x.code;
    }
  };
  const req = { action: 'improve', text, uiLang: 'vi' };
  ok((await codeOf({ provider: 'openai', apiKey: 'k' }, req, { status: 401, body: { error: { message: 'Incorrect API key' } } })) === 'key', '401 → key');
  ok((await codeOf({ provider: 'gemini', apiKey: 'k' }, req, { status: 429, body: { error: { message: 'quota' } } })) === 'rate', '429 → rate');
  ok((await codeOf({ provider: 'anthropic', apiKey: 'k' }, req, { status: 404, body: { error: { message: 'model' } } })) === 'model', '404 → model');
  ok((await codeOf({ provider: 'openai' }, req, reply)) === 'nokey', 'missing key → nokey');
  ok((await codeOf({ provider: 'off' }, req, reply)) === 'off', 'provider off');
  ok((await codeOf({ provider: 'openai', apiKey: 'k' }, { action: 'improve', text: 'x'.repeat(AI.MAX_CHARS + 1) }, reply)) === 'tooLong', 'too long');
  ok((await codeOf({ provider: 'gemini', apiKey: 'k' }, req, { status: 200, body: { promptFeedback: { blockReason: 'SAFETY' } } })) === 'refused', 'gemini blocked → refused');
  ok((await codeOf({ provider: 'openai', apiKey: 'k' }, req, { status: 200, body: { choices: [{ message: { content: '' } }] } })) === 'badResponse', 'empty answer → badResponse');
  ok(/Khoá API không đúng/.test(AI.message({ code: 'key', message: 'x' }, 'vi')) && /rejected/.test(AI.message({ code: 'key', message: 'x' }, 'en')), 'error messages vi/en');
  ok(AI.configured({ provider: 'custom' }) && !AI.configured({ provider: 'openai' }) && AI.configured({ provider: 'openai', apiKey: 'k' }), 'configured()');
  ok(AI.label('improve', 'vi') === 'Sửa lỗi & viết tự nhiên' && AI.label('improve', 'en') === 'Fix & sound natural', 'labels');

  // 2.3: Gemini is the default; 429 says when to retry; no credit → quota; offline fallback helper.
  ok(Object.keys(AI.PROVIDERS)[0] === 'gemini' && AI.DEFAULT_PROVIDER === 'gemini' && AI.PROVIDERS.gemini.billing === 'free' && AI.PROVIDERS.openai.billing === 'paid', 'Gemini first and default (free tier)');
  ok(AI.MAX_CHARS === 2000 && AI.TIMEOUT_MS <= 60000, 'at most 2,000 characters, timeout ≤ 60 s');
  const errOf = async (cfg, rep) => {
    reply = rep;
    try {
      await AI.run(cfg, req);
      return null;
    } catch (x) {
      return x;
    }
  };
  const g429 = await errOf({ provider: 'gemini', apiKey: 'k' }, { status: 429, body: { error: { code: 429, status: 'RESOURCE_EXHAUSTED', message: 'Quota exceeded', details: [{ '@type': 'type.googleapis.com/google.rpc.RetryInfo', retryDelay: '37s' }] } } });
  ok(g429 && g429.code === 'rate' && g429.retryAfter === 37 && g429.provider === 'gemini', 'Gemini 429 → rate, retry in 37 s');
  const gm = AI.message(g429, 'vi');
  ok(/429/.test(gm) && /miễn phí Gemini/.test(gm) && /Google AI Studio/.test(gm) && /37 giây/.test(gm), 'Gemini 429 message (vi): ' + gm);
  ok(/free-tier/.test(AI.message(g429, 'en')) && /37 s/.test(AI.message(g429, 'en')), 'Gemini 429 message (en)');
  const o429 = await errOf({ provider: 'openai', apiKey: 'k' }, { status: 429, headers: { 'retry-after': '20' }, body: { error: { message: 'Rate limit reached' } } });
  ok(o429.code === 'rate' && o429.retryAfter === 20 && /ChatGPT/.test(AI.message(o429, 'vi')) && /20 giây/.test(AI.message(o429, 'vi')), 'OpenAI 429 uses Retry-After');
  const oq = await errOf({ provider: 'openai', apiKey: 'k' }, { status: 429, body: { error: { message: 'You exceeded your current quota', code: 'insufficient_quota' } } });
  ok(oq.code === 'quota' && /ChatGPT Plus/.test(AI.message(oq, 'vi')), 'OpenAI no credit → quota (API billed separately)');
  const aq = await errOf({ provider: 'anthropic', apiKey: 'k' }, { status: 400, body: { type: 'error', error: { type: 'invalid_request_error', message: 'Your credit balance is too low to access the Anthropic API.' } } });
  ok(aq.code === 'quota', 'Anthropic low credit → quota');
  ok(/45 giây/.test(AI.message({ code: 'timeout', provider: 'gemini' }, 'vi')) && /Gemini/.test(AI.message({ code: 'timeout', provider: 'gemini' }, 'vi')), 'timeout message names the provider');
  ok(/2\.000/.test(AI.message({ code: 'tooLong' }, 'vi')), 'too-long message says 2.000');
  ok(AI.destination('gemini') === 'Google Gemini' && AI.destination('openai') === 'OpenAI (ChatGPT)' && AI.destination('custom', 'http://localhost:11434/v1') === 'localhost:11434', 'destination labels');
  const fx = AI.applyMatches('She go to school yesterday', [
    { offset: 4, length: 2, replacements: [{ value: 'went' }] },
    { offset: 4, length: 12, replacements: [{ value: 'overlap' }] },
    { offset: 0, length: 3, replacements: [] },
  ]);
  ok(fx && fx.value === 'She went to school yesterday' && fx.count === 1, 'applyMatches: first suggestion, no overlaps');
  ok(AI.applyMatches('Fine.', []) === null, 'applyMatches: nothing to change → null');

  console.log(`${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();

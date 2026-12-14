// Fake ChatGPT / Gemini / Claude answers for the browser tests (no real API key, no network).
// answer(kind, headers, body) → { status, json }; every request is kept in `log`.
const log = [];

const FIXES = [
  ['In order to make a decision, I did a mistake.', 'To decide, I made a mistake.', '“make a mistake” là cụm từ cố định; “In order to make a decision” → “To decide” cho gọn.'],
  ['She go to school yesterday.', 'She went to school yesterday.', '“yesterday” → dùng thì quá khứ: go → went.'],
];

function brain(user) {
  const task = (user.match(/^Task: ([^\n]*)/) || [])[1] || '';
  const text = (user.match(/<text>\n([\s\S]*)\n<\/text>/) || [])[1] || '';
  if (/^Suggest up to 8/.test(task)) return { variants: ['crucial', 'vital', 'key', 'important'], notes: [] };
  if (/^Write three/.test(task)) return { variants: [text.replace(/\.$/, '!'), 'Option two.', 'Option three.'], notes: [] };
  if (/^Translate the text into natural, correct English/.test(task)) return { variants: ['I made a mistake.'], notes: [] };
  if (/^Translate/.test(task)) return { variants: ['Tôi đã mắc một lỗi.'], notes: [] };
  let out = text;
  const notes = [];
  for (const [a, b, note] of FIXES) {
    if (out.includes(a)) notes.push(note);
    out = out.split(a).join(b);
  }
  return { variants: [out], notes };
}

function answer(kind, headers, body) {
  const h = {};
  for (const k in headers || {}) h[k.toLowerCase()] = headers[k];
  log.push({ kind, headers: h, body });
  const key = h.authorization ? h.authorization.replace(/^Bearer /, '') : h['x-goog-api-key'] || h['x-api-key'] || '';
  if (key === 'bad') return { status: 401, json: { error: { message: 'Incorrect API key provided', type: 'invalid_request_error' } } };
  // Gemini free tier used up: 429 with Google's RetryInfo.
  if (key === 'limit') {
    return { status: 429, json: { error: { code: 429, status: 'RESOURCE_EXHAUSTED', message: 'You exceeded your current quota.', details: [{ '@type': 'type.googleapis.com/google.rpc.RetryInfo', retryDelay: '7s' }] } } };
  }
  let user = '';
  if (kind === 'openai') user = (body.messages || []).filter((m) => m.role === 'user').map((m) => m.content).join('\n');
  else if (kind === 'gemini') user = ((body.contents || [])[0].parts || []).map((p) => p.text).join('');
  else user = (body.messages || []).map((m) => m.content).join('\n');
  const out = JSON.stringify(brain(user));
  if (kind === 'openai') return { status: 200, json: { model: body.model, choices: [{ index: 0, message: { role: 'assistant', content: out }, finish_reason: 'stop' }] } };
  if (kind === 'gemini') return { status: 200, json: { candidates: [{ content: { role: 'model', parts: [{ text: out }] }, finishReason: 'STOP' }], modelVersion: 'mock' } };
  return { status: 200, json: { type: 'message', role: 'assistant', model: body.model, content: [{ type: 'text', text: out }], stop_reason: 'end_turn' } };
}

/** Which fake provider a request path belongs to, or ''. */
function kindOf(url) {
  if (/\/chat\/completions$/.test(url)) return 'openai';
  if (/:generateContent$/.test(url)) return 'gemini';
  if (/\/messages$/.test(url)) return 'anthropic';
  return '';
}

module.exports = { answer, kindOf, log };

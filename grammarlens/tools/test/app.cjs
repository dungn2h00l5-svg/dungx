// Browser test for the standalone offline app (app/index.html opened via file://).
// Usage: node tools/test/app.cjs            SHOTS=dir node tools/test/app.cjs (also screenshots)
const path = require('path');
const fs = require('fs');
const { chromium, devices } = require('playwright');
const aiMock = require('./ai-mock.cjs');

const APP = 'file://' + path.resolve(__dirname, '../../app/index.html');
const SHOTS = process.env.SHOTS || '';
let failures = 0;
const ok = (cond, msg) => {
  console.log((cond ? '  ✔ ' : '  ✘ ') + msg);
  if (!cond) failures++;
};
const shot = async (page, name) => {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: path.join(SHOTS, name + '.png') });
};
const issueTexts = (page) => page.$$eval('.issue s', (els) => els.map((e) => e.textContent));
const settle = (page) => page.waitForFunction(() => document.getElementById('status').classList.contains('done'));

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1360, height: 860 }, deviceScaleFactor: SHOTS ? 2 : 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('request', (r) => {
    if (!r.url().startsWith('file:') && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) errors.push('network: ' + r.url());
  });

  console.log('[1] first start shows the sample text, checked offline');
  await page.goto(APP);
  await page.waitForFunction(() => window.__glReady === true);
  await settle(page);
  const first = await issueTexts(page);
  ok(first.length >= 12, `sample has ${first.length} issues`);
  for (const w of ['sử lý', 'giử gìn', 'sentense', 'This are', 'recieve', 'alot']) ok(first.includes(w), `flags “${w}”`);
  ok((await page.textContent('#stats')).includes('Tiếng Việt + Tiếng Anh'), 'mixed language reported in the status bar');
  ok((await page.$$('.backdrop mark')).length === first.length, 'every issue is underlined in the editor');
  await shot(page, 'app-desktop');

  console.log('[2] list item → card → apply suggestion → undo');
  await page.click('.issue:has(s:text-is("sentense")) .m');
  ok(await page.isVisible('#card'), 'suggestion card opens');
  ok((await page.textContent('#card .rep')) === 'sentence', 'first suggestion is “sentence”');
  await shot(page, 'app-card');
  await page.click('#card .rep');
  let val = await page.inputValue('#text');
  ok(val.includes('test sentence.') && !val.includes('sentense'), 'suggestion applied');
  await settle(page);
  ok(!(await issueTexts(page)).includes('sentense'), 'issue gone after re-check');
  await page.keyboard.press('Control+z');
  val = await page.inputValue('#text');
  ok(val.includes('sentense'), 'Ctrl+Z restores the original word');
  await settle(page);

  console.log('[3] click on an underlined word in the editor');
  const off = val.indexOf('recieve') + 3;
  await page.$eval('#text', (ta, o) => { ta.focus(); ta.setSelectionRange(o, o); }, off);
  const r = await page.$$eval('.backdrop mark', (ms) => {
    const m = ms.find((x) => x.textContent === 'recieve');
    const b = m.getBoundingClientRect();
    return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
  });
  await page.mouse.click(r.x, r.y);
  ok(await page.isVisible('#card'), 'card opens from a click in the text');
  ok((await page.textContent('#card .rep')) === 'receive', 'card shows “receive”');
  await page.keyboard.press('Escape');
  ok(!(await page.isVisible('#card')), 'Escape closes the card');

  console.log('[4] typing new text');
  await page.click('#clearBtn');
  await page.keyboard.type('I has a apple. Tôi củng thích nó lắm.');
  await settle(page);
  const typed = await issueTexts(page);
  ok(typed.includes('has') && typed.includes('a') && typed.includes('củng'), 'typed text checked: ' + typed.join(', '));

  console.log('[5] filters, ignore, dictionary');
  await page.fill('#text', 'My friend Ngoc and Tuan visited Hanoi. Brexitt was mentioned.');
  await settle(page);
  ok((await issueTexts(page)).includes('Brexitt'), 'unknown word flagged');
  await page.click('.issue:has(s:text-is("Brexitt")) .m');
  await page.click('#card [data-act="dict"]');
  await settle(page);
  ok(!(await issueTexts(page)).includes('Brexitt'), 'added to personal dictionary → no longer flagged');
  ok((await page.textContent('#dictList')).includes('Brexitt'), 'word listed in the dictionary panel');
  await page.fill('#text', 'She go home. Teh end.');
  await settle(page);
  await page.click('.chip.grammar');
  let shown = await issueTexts(page);
  ok(shown.length === 1 && shown[0] === 'go', 'grammar filter shows only grammar: ' + shown.join(', '));
  await page.click('.chip.all');
  await page.hover('.issue:has(s:text-is("go"))');
  await page.click('.issue:has(s:text-is("go")) .x');
  shown = await issueTexts(page);
  ok(!shown.includes('go'), 'ignored issue hidden');
  await page.click('.dict summary');
  await page.click('#resetIgnored');
  ok((await issueTexts(page)).includes('go'), 'ignored issues can be shown again');

  console.log('[6] apply all, UI language, picky');
  await page.click('#fixAll');
  await settle(page);
  ok((await page.inputValue('#text')) === 'She goes home. The end.', 'apply-all fixes the text: ' + (await page.inputValue('#text')));
  await page.fill('#text', 'He have less friends than me.');
  await settle(page);
  await page.click('#uiLang');
  await settle(page);
  ok((await page.textContent('.issue .m')).match(/[a-z]/i) && (await page.textContent('#fixAll')).includes('Apply'), 'English interface + messages');
  const before = (await issueTexts(page)).length;
  await page.check('#picky');
  await settle(page);
  ok((await issueTexts(page)).length > before, 'picky mode adds the less/fewer hint');
  await page.click('#uiLang');

  console.log('[7] language override and persistence');
  await page.fill('#text', 'Toi khong biet lam sao.');
  await page.selectOption('#lang', 'vi');
  await settle(page);
  ok((await issueTexts(page)).length > 0, 'forced Vietnamese gives hints for unaccented text');
  await page.selectOption('#lang', 'auto');
  await page.fill('#text', 'Tôi rất vui. I has it.');
  await page.waitForTimeout(700);
  await page.reload();
  await page.waitForFunction(() => window.__glReady === true);
  await settle(page);
  ok((await page.inputValue('#text')) === 'Tôi rất vui. I has it.', 'text restored after reload');
  ok((await page.textContent('#dictList')).includes('Brexitt'), 'dictionary kept after reload');

  console.log('[8] synonyms (double-click), sentence rewrite, tone, readability');
  await page.fill('#text', 'This is an important point. In order to make a decision, we need a large number of people.');
  await settle(page);
  const wordPos = await page.evaluate((word) => {
    const bd = document.getElementById('backdrop');
    const walker = document.createTreeWalker(bd, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      const i = n.data.indexOf(word);
      if (i < 0) continue;
      const r = document.createRange();
      r.setStart(n, i);
      r.setEnd(n, i + word.length);
      const b = r.getBoundingClientRect();
      return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
    }
    return null;
  }, 'important');
  await page.mouse.dblclick(wordPos.x, wordPos.y);
  await page.waitForSelector('#card:not([hidden]) .syn-group');
  const syns = await page.$$eval('#card .syn-group .rep', (b) => b.map((x) => x.textContent));
  ok(syns.includes('significant') && syns.includes('crucial'), 'double-click shows synonyms: ' + syns.slice(0, 5).join(', '));
  ok((await page.$$('.backdrop mark.syn')).length === 1, 'the word is highlighted while the card is open');
  await shot(page, 'app-synonyms');
  await page.click('#card .syn-group .rep:text-is("significant")');
  ok((await page.inputValue('#text')).startsWith('This is a significant point.'), 'synonym applied and “an” changed to “a”');
  await settle(page);
  ok((await page.textContent('#rwCount')) === '1', 'one sentence offered for rewriting');
  const ins = await page.$$eval('#rewrites .diff ins', (e) => e.map((x) => x.textContent.trim()));
  const del = await page.$$eval('#rewrites .diff del', (e) => e.map((x) => x.textContent.trim()));
  ok(ins.join('|') === 'To decide,|many' && del.join('|') === 'In order to make a decision,|a large number of', 'rewrite shows what changes: −' + del.join(', ') + ' +' + ins.join(', '));
  await page.click('.issue:has(s:text-is("In order to")) .m');
  ok(await page.isVisible('#card .card-rw'), 'issue card also offers the whole-sentence rewrite');
  await shot(page, 'app-rewrite');
  await page.click('#rewrites .rw-apply');
  ok((await page.inputValue('#text')) === 'This is a significant point. To decide, we need many people.', 'rewrite applied');
  await settle(page);
  await page.fill('#text', "I don't think it's gonna work. But we can find out more.");
  await settle(page);
  const neutral = (await issueTexts(page)).length;
  await page.selectOption('#tone', 'formal');
  await settle(page);
  const formal = await issueTexts(page);
  ok(neutral === 0 && formal.includes("don't") && formal.includes('gonna') && formal.includes('But'), 'formal tone flags contractions and informal words: ' + formal.join(', '));
  await page.selectOption('#tone', 'default');
  const longText = 'The company, which was founded in 1998 by two former bank employees who wanted to make financial services easier to use for small businesses in rural areas, has grown steadily over the past two decades and now serves customers in more than thirty provinces across the country.';
  await page.fill('#text', longText);
  await settle(page);
  ok((await page.$$('.backdrop span.long')).length === 1, 'long sentence highlighted');
  ok(/Độ dễ đọc: \d+\/100/.test(await page.textContent('#stats')) && (await page.textContent('#stats')).includes('1 câu quá dài'), 'readability score and long-sentence count in the status bar');
  await page.fill('#text', 'Việc này rất quan trọng với chúng ta.');
  await settle(page);
  const viPos = await page.evaluate(() => {
    const ta = document.getElementById('text');
    return ta.value.indexOf('trọng');
  });
  await page.$eval('#text', (ta, o) => { ta.focus(); ta.setSelectionRange(o, o + 5); ta.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); }, viPos);
  await page.waitForSelector('#card:not([hidden]) .syn-group');
  ok((await page.textContent('#card .syn-word')) === 'quan trọng' && (await page.textContent('#card .syn-group')).includes('thiết yếu'), 'Vietnamese: whole word “quan trọng” → thiết yếu…');
  await page.keyboard.press('Escape');

  console.log('[9] large text stays responsive');
  const big = Array(200).fill('Hôm nay trời đẹp và tôi đi dạo trong công viên. The weather is nice and I walk in the park.').join('\n');
  await page.fill('#text', big);
  await settle(page);
  const ms = Number((await page.textContent('#status')).match(/\d+/)[0]);
  ok(ms < 1000, `${big.length} characters checked in ${ms} ms`);

  console.log('[10] phone layout');
  const phone = await browser.newContext(Object.assign({}, devices['iPhone 13']));
  const p2 = await phone.newPage();
  p2.on('pageerror', (e) => errors.push(e.message));
  await p2.goto(APP);
  await p2.waitForFunction(() => window.__glReady === true);
  await settle(p2);
  ok((await issueTexts(p2)).length >= 12, 'works on a phone-sized screen');
  if (SHOTS) await p2.screenshot({ path: path.join(SHOTS, 'app-phone.png') });

  ok(errors.length === 0, 'no errors and no network requests' + (errors.length ? ': ' + errors.join(' | ') : ''));

  console.log('[11] v2.2: AI assistant (ChatGPT / Gemini / Claude, mocked – no real key)');
  const aiCtx = await browser.newContext({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: SHOTS ? 2 : 1 });
  const fake = async (route) => {
    const req = route.request();
    const kind = aiMock.kindOf(new URL(req.url()).pathname);
    let body = {};
    try {
      body = JSON.parse(req.postData() || '{}');
    } catch (e) {
      body = {};
    }
    const out = aiMock.answer(kind, req.headers(), body);
    await new Promise((r) => setTimeout(r, 200));
    await route.fulfill({ status: out.status, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(out.json) });
  };
  await aiCtx.route('https://api.openai.com/**', fake);
  await aiCtx.route('https://generativelanguage.googleapis.com/**', fake);
  await aiCtx.route('https://api.anthropic.com/**', fake);
  const ap = await aiCtx.newPage();
  const aiErrors = [];
  ap.on('pageerror', (e) => aiErrors.push(e.message));
  await ap.goto(APP);
  await ap.waitForFunction(() => window.__glReady === true);
  await settle(ap);
  ok(await ap.isVisible('#aiBody .ai-setup'), 'AI is off by default; the panel offers to turn it on');
  ok(aiMock.log.length === 0, 'nothing is sent while AI is off');
  await ap.click('#aiBody .ai-setup');
  ok(await ap.isVisible('#aiDialog'), 'AI settings dialog opens');
  ok((await ap.$$('#aiProvider option')).length === 5, 'Off + Gemini, ChatGPT, Claude, OpenAI-compatible');
  ok((await ap.inputValue('#aiProvider')) === 'gemini' && /429/.test(await ap.textContent('#aiBilling')), 'turning AI on picks Gemini (free tier, limits and 429 explained)');
  await ap.selectOption('#aiProvider', 'openai');
  ok(/platform\.openai\.com/.test(await ap.getAttribute('#aiKeyLink', 'href')), '“Get an API key” links to OpenAI');
  ok(/ChatGPT Plus/.test(await ap.textContent('#aiBilling')), 'OpenAI: API billed separately from ChatGPT Plus');
  await ap.fill('#aiKey', 'test-key');
  await ap.click('#aiTest');
  await ap.waitForSelector('#aiTestResult.ok, #aiTestResult.bad', { timeout: 8000 });
  ok(/ChatGPT/.test(await ap.textContent('#aiTestResult')), 'connection test: ' + (await ap.textContent('#aiTestResult')));
  await ap.click('#aiSave');
  ok(!(await ap.isVisible('#aiDialog')), 'saved and closed');
  ok((await ap.textContent('#aiProv')) === 'ChatGPT', 'panel shows the provider');

  await ap.fill('#text', 'In order to make a decision, I did a mistake. The weather is nice.');
  await settle(ap);
  await ap.$eval('#text', (ta) => {
    ta.focus();
    ta.setSelectionRange(0, 45);
    ta.dispatchEvent(new Event('select'));
  });
  ok(/· 10 từ/.test(await ap.textContent('#aiScope')) && /chọn/.test(await ap.textContent('#aiScope')), 'panel acts on the selection: ' + (await ap.textContent('#aiScope')));
  ok(/45 ký tự/.test(await ap.textContent('#aiSend')) && /OpenAI \(ChatGPT\)/.test(await ap.textContent('#aiSend')), 'next to the buttons: what is sent and to whom: ' + (await ap.textContent('#aiSend')));
  await shot(ap, 'app-ai-menu');
  await ap.click('#aiBody [data-ai-act="improve"]');
  await ap.waitForSelector('#aiBody [data-ai-apply]', { timeout: 8000 });
  const aIns = await ap.$$eval('#aiBody .diff ins', (e) => e.map((x) => x.textContent.trim()));
  ok(aIns.includes('To decide,') && aIns.includes('made'), 'AI answer shown as a diff: ' + aIns.join(', '));
  ok((await ap.$$('#aiBody .ai-notes li')).length === 1, 'AI explains the change');
  const r1 = aiMock.log[aiMock.log.length - 1];
  ok(/<text>\nIn order to make a decision, I did a mistake\.\n<\/text>/.test(r1.body.messages[1].content) && r1.headers.authorization === 'Bearer test-key', 'only the selection is sent, with the key');
  if (SHOTS) await ap.waitForTimeout(1900); // the "saved" toast fades out first
  await shot(ap, 'app-ai');
  await ap.click('#aiBody [data-ai-apply="0"]');
  ok((await ap.inputValue('#text')) === 'To decide, I made a mistake. The weather is nice.', 'Replace applies it: ' + (await ap.inputValue('#text')));
  await ap.keyboard.press('Control+z');
  ok((await ap.inputValue('#text')) === 'In order to make a decision, I did a mistake. The weather is nice.', 'Ctrl+Z undoes the AI change');

  await ap.fill('#text', 'She go to school yesterday. It was fun.');
  await settle(ap);
  await ap.click('.issue:has(s:text-is("go")) .m');
  ok(await ap.isVisible('#card .ai-link'), 'issue card offers “✨ Rewrite sentence with AI”');
  ok(/OpenAI \(ChatGPT\)/.test(await ap.textContent('#card .ai-dest')), 'the card says where the sentence goes');
  await ap.click('#card .ai-link');
  await ap.waitForSelector('#aiBody [data-ai-apply]', { timeout: 8000 });
  ok(/<text>\nShe go to school yesterday\.\n<\/text>/.test(aiMock.log[aiMock.log.length - 1].body.messages[1].content), 'only that sentence is sent');
  await ap.click('#aiBody [data-ai-apply="0"]');
  ok((await ap.inputValue('#text')) === 'She went to school yesterday. It was fun.', 'sentence rewritten: ' + (await ap.inputValue('#text')));

  await ap.fill('#text', 'Important results came in.');
  await settle(ap);
  await ap.$eval('#text', (ta) => {
    ta.focus();
    ta.setSelectionRange(0, 9);
    ta.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
  });
  await ap.waitForSelector('#card:not([hidden]) [data-act="aisyn"]');
  await ap.click('#card [data-act="aisyn"]');
  await ap.waitForSelector('#card .rep.ai', { timeout: 8000 });
  const aSyn = await ap.$$eval('#card .rep.ai', (b) => b.map((x) => x.textContent));
  ok(aSyn.includes('Crucial') && !aSyn.includes('Important'), 'AI synonyms keep the capital letter: ' + aSyn.join(', '));
  await ap.click('#card .rep.ai:text-is("Vital")');
  ok((await ap.inputValue('#text')) === 'Vital results came in.', 'AI synonym applied');

  // stale answer must not overwrite edited text
  await ap.fill('#text', 'She go to school yesterday.');
  await settle(ap);
  await ap.click('#aiBody [data-ai-act="concise"]');
  await ap.waitForSelector('#aiBody [data-ai-apply]', { timeout: 8000 });
  await ap.fill('#text', 'Something else entirely.');
  await ap.click('#aiBody [data-ai-apply="0"]');
  ok((await ap.inputValue('#text')) === 'Something else entirely.' && (await ap.isVisible('#aiBody .ai-err')), 'an answer for old text is not applied to edited text');
  await ap.click('#aiBody [data-ai="back"]');

  // Gemini, Claude, paraphrase, translate, wrong key
  await ap.click('#aiSettingsBtn');
  await ap.selectOption('#aiProvider', 'gemini');
  ok((await ap.inputValue('#aiKey')) === '', 'each provider has its own key field');
  await ap.fill('#aiKey', 'g-key');
  await ap.click('#aiTest');
  await ap.waitForSelector('#aiTestResult.ok, #aiTestResult.bad', { timeout: 8000 });
  const gq = aiMock.log[aiMock.log.length - 1];
  ok(/Gemini/.test(await ap.textContent('#aiTestResult')) && gq.headers['x-goog-api-key'] === 'g-key', 'Gemini works: ' + (await ap.textContent('#aiTestResult')));
  await ap.selectOption('#aiProvider', 'anthropic');
  await ap.fill('#aiKey', 'a-key');
  await ap.click('#aiTest');
  await ap.waitForSelector('#aiTestResult.ok, #aiTestResult.bad', { timeout: 8000 });
  const cq = aiMock.log[aiMock.log.length - 1];
  ok(/Claude/.test(await ap.textContent('#aiTestResult')) && cq.headers['anthropic-dangerous-direct-browser-access'] === 'true' && cq.headers['x-api-key'] === 'a-key', 'Claude works from the page: ' + (await ap.textContent('#aiTestResult')));
  await ap.selectOption('#aiProvider', 'openai');
  ok((await ap.inputValue('#aiKey')) === 'test-key', 'switching back keeps the ChatGPT key');
  await ap.selectOption('#aiProvider', 'anthropic');
  await ap.click('#aiSave');
  ok((await ap.textContent('#aiProv')) === 'Claude', 'now using Claude');
  await ap.fill('#text', 'Tôi đã mắc một lỗi.');
  await settle(ap);
  await ap.click('#aiBody [data-ai-act="translate"]');
  await ap.waitForSelector('#aiBody [data-ai-apply]', { timeout: 8000 });
  ok((await ap.textContent('#aiBody .ai-var .diff')).trim() === 'I made a mistake.' && (await ap.$$('#aiBody .diff ins')).length === 0, 'translation shown as plain text (Vietnamese → English)');
  await ap.click('#aiBody [data-ai="back"]');
  await ap.click('#aiBody [data-ai-act="paraphrase"]');
  await ap.waitForSelector('#aiBody [data-ai-apply]', { timeout: 8000 });
  ok((await ap.$$('#aiBody .ai-var')).length === 3, 'paraphrase gives 3 options');
  await ap.click('#aiBody [data-ai="back"]');
  await ap.click('#aiSettingsBtn');
  await ap.fill('#aiKey', 'bad');
  await ap.click('#aiSave');
  await ap.click('#aiBody [data-ai-act="improve"]');
  await ap.waitForSelector('#aiBody .ai-err', { timeout: 8000 });
  ok(/khoá API/i.test(await ap.textContent('#aiBody .ai-err')) && (await ap.isVisible('#aiBody [data-ai="settings"]')), 'wrong key → clear message + settings button: ' + (await ap.textContent('#aiBody .ai-err')));
  ok((await ap.inputValue('#text')) === 'Tôi đã mắc một lỗi.', 'text unchanged on error');
  // Gemini free tier used up → 429 message, then the offline engine's fix to review
  await ap.click('#aiSettingsBtn');
  await ap.selectOption('#aiProvider', 'gemini');
  await ap.fill('#aiKey', 'limit');
  await ap.click('#aiSave');
  await ap.fill('#text', 'She go to school yesterday.');
  await settle(ap);
  await ap.click('#aiBody [data-ai="back"]').catch(() => {});
  await ap.click('#aiBody [data-ai-act="improve"]');
  await ap.waitForSelector('#aiBody .ai-err', { timeout: 8000 });
  const e429 = await ap.textContent('#aiBody .ai-err');
  ok(/429/.test(e429) && /AI Studio/.test(e429) && /7 giây/.test(e429), 'Gemini 429 explained: ' + e429);
  ok((await ap.$$eval('#aiBody .ai-fallback .diff ins', (e) => e.map((x) => x.textContent.trim()))).includes('went'), 'offline engine fix offered as a diff');
  ok((await ap.inputValue('#text')) === 'She go to school yesterday.', 'fallback not applied by itself');
  await ap.click('#aiBody [data-ai-fb]');
  ok((await ap.inputValue('#text')) === 'She went to school yesterday.', 'offline fix applied on click');
  await ap.fill('#text', 'word '.repeat(450));
  await ap.$eval('#text', (ta) => ta.dispatchEvent(new Event('select')));
  ok(await ap.$eval('#aiSend', (e) => e.classList.contains('warn') && /2\.000/.test(e.textContent)), 'over 2,000 characters: asks for a shorter selection');
  await ap.click('#aiSettingsBtn');
  await ap.selectOption('#aiProvider', 'off');
  await ap.click('#aiSave');
  ok(await ap.isVisible('#aiBody .ai-setup'), 'AI can be turned off again');
  ok(aiErrors.length === 0, 'no page errors' + (aiErrors.length ? ': ' + aiErrors.join(' | ') : ''));
  await aiCtx.close();

  await browser.close();
  console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed');
  process.exit(failures ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

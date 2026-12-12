// Browser test for the standalone offline app (app/index.html opened via file://).
// Usage: node tools/test/app.cjs            SHOTS=dir node tools/test/app.cjs (also screenshots)
const path = require('path');
const fs = require('fs');
const { chromium, devices } = require('playwright');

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
  await browser.close();
  console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed');
  process.exit(failures ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

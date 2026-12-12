// End-to-end test: loads the unpacked extension in Chromium and exercises it.
// Usage: node tools/test/e2e.cjs            (works offline: the built-in engine is the default)
//        SHOTS=dir node tools/test/e2e.cjs  (also save screenshots)
const path = require('path');
const fs = require('fs');
const http = require('http');
const { chromium } = require('playwright');

const EXT = path.resolve(__dirname, '../../extension');
const SHOTS = process.env.SHOTS || '';
const SCALE = Number(process.env.SCALE || 1);
let failures = 0;
const ok = (cond, msg) => {
  console.log((cond ? '  ✔ ' : '  ✘ ') + msg);
  if (!cond) failures++;
};
const shot = async (page, name, opts) => {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.screenshot(Object.assign({ path: path.join(SHOTS, name + '.png') }, opts || {}));
};

function serve() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const file = path.join(__dirname, path.basename(req.url.split('?')[0]) || 'page.html');
      if (!fs.existsSync(file)) return res.writeHead(404).end();
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      fs.createReadStream(file).pipe(res);
    });
    srv.listen(0, '127.0.0.1', () => resolve(srv));
  });
}

(async () => {
  const srv = await serve();
  const base = `http://127.0.0.1:${srv.address().port}`;
  const ctx = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    headless: true,
    viewport: { width: 1200, height: 860 },
    deviceScaleFactor: SCALE,
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
  });
  let [sw] = ctx.serviceWorkers();
  if (!sw) sw = await ctx.waitForEvent('serviceworker');
  const extId = new URL(sw.url()).host;
  const extUrl = (p) => `chrome-extension://${extId}/${p}`;
  console.log('extension id', extId);
  const setSettings = (patch) => sw.evaluate(async (p) => {
    const cur = (await chrome.storage.local.get('settings')).settings || {};
    await chrome.storage.local.set({ settings: Object.assign(cur, p) });
  }, patch);
  const getSettings = () => sw.evaluate(async () => (await chrome.storage.local.get('settings')).settings || {});

  console.log('\n[1] welcome page opens on install');
  await new Promise((r) => setTimeout(r, 1500));
  let welcome = ctx.pages().find((p) => p.url().includes('welcome.html'));
  ok(!!welcome, 'welcome tab opened');
  if (welcome) {
    await welcome.bringToFront();
    await welcome.waitForSelector('.gl-u', { state: 'attached', timeout: 20000 }).catch(() => {});
    const n = await welcome.locator('.gl-u').count();
    ok(n >= 5, `welcome demo shows underlines (${n})`);
    await welcome.setViewportSize({ width: 1200, height: 1250 });
    await welcome.waitForTimeout(1200);
    await shot(welcome, '01-welcome');
  }

  console.log('\n[1b] built-in engine is the default, old LanguageTool default is migrated');
  const eng = await sw.evaluate(async () => {
    const s = await GL.settings.get();
    const res = await GL.api.check('I has a apple. Tôi cần sử lý việc này.', s);
    await chrome.storage.local.set({ settings: { server: 'public', dictionary: ['abc'] } }); // settings saved by v1.0
    const migrated = await GL.settings.get();
    await chrome.storage.local.set({ settings: { server: 'custom', customServerUrl: 'http://localhost:8081' } });
    const kept = await GL.settings.get();
    await chrome.storage.local.remove('settings');
    return { server: s.server, source: res.source, n: res.matches.length, lang: res.language.name, migrated: migrated.server, dict: migrated.dictionary, kept: kept.server };
  });
  ok(eng.server === 'offline', 'default checker = built-in engine (' + eng.server + ')');
  ok(eng.source === 'local' && eng.n >= 3, `engine checks locally (${eng.n} issues, ${eng.lang})`);
  ok(eng.migrated === 'offline' && eng.dict[0] === 'abc', 'v1 settings with the public API move to the engine, other settings kept');
  ok(eng.kept === 'custom', 'a deliberately chosen own server is kept');

  console.log('\n[2] textarea on a normal web page');
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('   page error:', e.message));
  await page.goto(base + '/page.html');
  await page.click('#ta');
  await page.keyboard.type('This are a test sentense. I has two cat. Please recieve it.', { delay: 5 });
  await page.waitForFunction(() => {
    const b = document.querySelector('grammarlens-root')?.shadowRoot?.querySelector('.gl-badge');
    return b && /^\d+$/.test(b.textContent);
  }, null, { timeout: 25000 }).catch(() => {});
  const count = await page.locator('.gl-badge').first().textContent().catch(() => '');
  ok(Number(count) >= 3, `badge shows issue count (${count})`);
  const spell = page.locator('.gl-u.gl-spelling').first();
  ok((await spell.count()) > 0, 'spelling underline drawn');
  const box = await spell.boundingBox();
  const taBox = await page.locator('#ta').boundingBox();
  ok(box && box.y > taBox.y && box.y < taBox.y + taBox.height, 'underline is inside the textarea');
  await page.mouse.click(box.x + box.width / 2, box.y - 6);
  await page.waitForSelector('.gl-card', { timeout: 3000 }).catch(() => {});
  ok(await page.locator('.gl-card').isVisible().catch(() => false), 'clicking an underlined word opens the suggestion card');
  await page.waitForTimeout(300);
  await shot(page, '02-card');
  const sug = page.locator('.gl-card .gl-sug').first();
  const sugText = await sug.textContent();
  await sug.click();
  const value = await page.inputValue('#ta');
  ok(value.includes(sugText), `suggestion "${sugText}" applied → "${value}"`);
  ok(await page.evaluate(() => document.activeElement.id === 'ta'), 'focus stays in the textarea');
  await page.keyboard.press('Control+z');
  ok((await page.inputValue('#ta')).includes('sentense'), 'Ctrl+Z undoes the fix (native undo kept)');

  console.log('\n[3] issue panel from the badge');
  await page.waitForTimeout(1500);
  await page.locator('.gl-badge').first().click();
  await page.waitForSelector('.gl-panel', { timeout: 3000 }).catch(() => {});
  const items = await page.locator('.gl-panel .gl-issue').count();
  ok(items >= 2, `panel lists issues (${items})`);
  await page.waitForTimeout(300);
  await shot(page, '03-panel');
  await page.locator('.gl-panel .gl-issue .gl-sug').first().click();
  await page.waitForTimeout(300);
  const items2 = await page.locator('.gl-panel .gl-issue').count();
  ok(items2 === items - 1, `fixing from panel removes the item (${items} → ${items2})`);
  await page.keyboard.press('Escape');
  ok((await page.locator('.gl-panel').count()) === 0, 'Escape closes the panel');

  console.log('\n[4] contenteditable editor');
  await page.click('#ce');
  await page.keyboard.type('Their is a problem with teh code. We recieve it yesterday.', { delay: 5 });
  await page.waitForFunction(() => {
    const ce = document.getElementById('ce').getBoundingClientRect();
    const us = document.querySelector('grammarlens-root').shadowRoot.querySelectorAll('.gl-u');
    return [...us].some((u) => { const r = u.getBoundingClientRect(); return r.top > ce.top && r.top < ce.bottom; });
  }, null, { timeout: 25000 }).catch(() => {});
  const ceRect = await page.locator('#ce').boundingBox();
  const ceUnder = await page.evaluate((top) => [...document.querySelector('grammarlens-root').shadowRoot.querySelectorAll('.gl-u.gl-spelling')]
    .map((u) => u.getBoundingClientRect()).filter((r) => r.top > top).map((r) => ({ x: r.x, y: r.y, w: r.width })), ceRect.y);
  ok(ceUnder.length >= 1, `spelling underlines in editor (${ceUnder.length})`);
  if (ceUnder.length) {
    const u = ceUnder[0];
    await page.mouse.click(u.x + u.w / 2, u.y - 6);
    await page.waitForSelector('.gl-card', { timeout: 3000 }).catch(() => {});
    const s2 = page.locator('.gl-card .gl-sug').first();
    const s2text = await s2.textContent().catch(() => '');
    await s2.click().catch(() => {});
    const txt = await page.locator('#ce').innerText();
    ok(s2text && txt.includes(s2text), `editor fix applied: "${s2text}" → "${txt}"`);
  }

  console.log('\n[5] excluded field + scroll container');
  await page.click('#off');
  await page.waitForTimeout(1500);
  const offRect = await page.locator('#off').boundingBox();
  const offUnder = await page.evaluate((r) => [...document.querySelector('grammarlens-root').shadowRoot.querySelectorAll('.gl-u')]
    .filter((u) => { const b = u.getBoundingClientRect(); return b.top > r.y && b.top < r.y + r.height; }).length, offRect);
  ok(offUnder === 0, 'data-grammarlens="off" field is ignored');
  await page.locator('.scroller').evaluate((e) => (e.scrollTop = 250));
  await page.click('#inner');
  await page.waitForTimeout(4000);
  const clip = await page.evaluate(() => {
    const sc = document.querySelector('.scroller').getBoundingClientRect();
    const inner = document.getElementById('inner').getBoundingClientRect();
    const root = document.querySelector('grammarlens-root').shadowRoot;
    const clips = [...root.querySelectorAll('.gl-clip')].filter((c) => {
      const r = c.getBoundingClientRect();
      return r.height > 0 && r.left < inner.right && r.right > inner.left && r.top < inner.bottom && r.bottom > inner.top;
    });
    const r = clips[0] && clips[0].getBoundingClientRect();
    const underlines = clips[0] ? clips[0].querySelectorAll('.gl-u').length : 0;
    return { found: clips.length, underlines, inside: !!r && r.top >= sc.top - 1 && r.bottom <= sc.bottom + 1, cut: !!r && r.bottom < inner.bottom };
  });
  ok(clip.found === 1 && clip.underlines > 0, `field inside scroll box is checked (${clip.underlines} underline)`);
  ok(clip.inside && clip.cut, 'underlines are clipped to the visible part of the scroll box');

  console.log('\n[6] popup quick check');
  const popup = await ctx.newPage();
  await popup.setViewportSize({ width: 380, height: 640 });
  await popup.goto(extUrl('src/popup/popup.html'));
  await popup.fill('#quickText', 'She go to school every days. I has a apple.');
  await popup.click('#checkBtn');
  await popup.waitForSelector('#results .gl-issue', { timeout: 25000 }).catch(() => {});
  const pn = await popup.locator('#results .gl-issue').count();
  ok(pn >= 2, `popup shows issues (${pn})`);
  await shot(popup, '04-popup');
  await popup.locator('#results .gl-issue .gl-sug').first().click();
  ok((await popup.inputValue('#quickText')) !== 'She go to school every days. I has a apple.', 'popup suggestion edits the text');

  console.log('\n[7] options page + dictionary');
  const opt = await ctx.newPage();
  await opt.goto(extUrl('src/options/options.html'));
  await opt.fill('#newWord', 'GrammarLens, NEU');
  await opt.click('#addWordForm button[type=submit]');
  await opt.waitForTimeout(400);
  let st = await getSettings();
  ok(st.dictionary && st.dictionary.includes('NEU') && st.dictionary.includes('GrammarLens'), 'words saved to dictionary');
  await opt.check('input[name=server][value=offline]');
  await opt.waitForTimeout(300);
  st = await getSettings();
  ok(st.server === 'offline', 'server option saved');
  await shot(opt, '05-options', { fullPage: true });

  console.log('\n[8] offline fallback + Vietnamese');
  await setSettings({ server: 'custom', customServerUrl: 'http://127.0.0.1:9' });
  const p3 = await ctx.newPage();
  await p3.goto(base + '/page.html');
  await p3.click('#ta');
  await p3.keyboard.type('teh report is ready and the the team agree.\nChúng tôi cần sử lý dữ liệu  này .', { delay: 3 });
  await p3.waitForFunction(() => {
    const b = document.querySelector('grammarlens-root')?.shadowRoot?.querySelector('.gl-badge');
    return b && /^\d+$/.test(b.textContent);
  }, null, { timeout: 25000 }).catch(() => {});
  const b3 = p3.locator('.gl-badge').first();
  ok(/gl-offline/.test((await b3.getAttribute('class')) || ''), 'badge marks offline fallback');
  await b3.click();
  await p3.waitForSelector('.gl-panel .gl-issue', { timeout: 3000 }).catch(() => {});
  const texts = await p3.locator('.gl-panel .gl-issue mark').allTextContents();
  ok(texts.includes('teh') && texts.some((x) => /^the( the)?$/.test(x)) && texts.includes('sử lý'), 'built-in engine used as fallback: ' + JSON.stringify(texts));
  await p3.waitForTimeout(300);
  await shot(p3, '06-offline');

  console.log('\n[9] site toggle');
  await setSettings({ server: 'offline', disabledSites: ['127.0.0.1'] });
  await p3.waitForTimeout(500);
  ok((await p3.locator('.gl-u').count()) === 0, 'disabling the site removes underlines');
  await setSettings({ disabledSites: [] });

  console.log('\n[10] v2.1: synonyms on double-click, sentence rewrite, formal tone');
  const p4 = await ctx.newPage();
  p4.on('pageerror', (e) => console.log('   page error:', e.message));
  await p4.goto(base + '/page.html');
  await p4.click('#ta');
  await p4.keyboard.type('Important results came in.', { delay: 3 });
  await p4.waitForFunction(() => {
    const b = document.querySelector('grammarlens-root')?.shadowRoot?.querySelector('.gl-badge');
    return b && /gl-ok|gl-issues/.test(b.className);
  }, null, { timeout: 25000 }).catch(() => {});
  const ta4 = await p4.locator('#ta').boundingBox();
  // "Important" is the first word: 10px padding, 16px font, 1.6 line height.
  await p4.mouse.dblclick(ta4.x + 11 + 30, ta4.y + 11 + 12);
  await p4.waitForSelector('.gl-card-syn', { timeout: 5000 }).catch(() => {});
  const synWord = await p4.locator('.gl-card-syn .gl-syn-word').textContent().catch(() => '');
  const synItems = await p4.locator('.gl-card-syn .gl-sug').allTextContents();
  ok(synWord === 'Important' && synItems.includes('Significant'), `double-click shows synonyms for "${synWord}": ${synItems.slice(0, 6).join(', ')}`);
  ok((await p4.locator('.gl-hl.gl-synonym').count()) > 0, 'the double-clicked word is highlighted');
  await p4.waitForTimeout(200);
  await shot(p4, '07-synonyms');
  await p4.locator('.gl-card-syn .gl-sug', { hasText: 'Significant' }).first().click().catch(() => {});
  ok((await p4.inputValue('#ta')) === 'Significant results came in.', 'picking a synonym replaces the word: ' + (await p4.inputValue('#ta')));
  ok((await p4.locator('.gl-card-syn').count()) === 0 && (await p4.locator('.gl-hl.gl-synonym').count()) === 0, 'card and highlight close after the choice');

  await p4.click('#ce');
  await p4.keyboard.type('Important results came in.', { delay: 3 });
  await p4.waitForTimeout(1200);
  const ce4 = await p4.locator('#ce').boundingBox();
  await p4.mouse.dblclick(ce4.x + 11 + 30, ce4.y + 11 + 12);
  await p4.waitForSelector('.gl-card-syn', { timeout: 5000 }).catch(() => {});
  await p4.locator('.gl-card-syn .gl-sug', { hasText: 'Crucial' }).first().click().catch(() => {});
  ok((await p4.locator('#ce').innerText()).trim() === 'Crucial results came in.', 'synonyms work in a rich editor too: ' + (await p4.locator('#ce').innerText()).trim());

  await p4.click('#ta');
  await p4.keyboard.press('Control+a');
  await p4.keyboard.type('In order to make a decision, I did a mistake.', { delay: 3 });
  await p4.waitForFunction(() => {
    const b = document.querySelector('grammarlens-root')?.shadowRoot?.querySelector('.gl-badge');
    return b && /^\d+$/.test(b.textContent) && Number(b.textContent) >= 2;
  }, null, { timeout: 25000 }).catch(() => {});
  const u4 = await p4.evaluate(() => {
    const ta = document.getElementById('ta').getBoundingClientRect();
    const r = [...document.querySelector('grammarlens-root').shadowRoot.querySelectorAll('.gl-u')]
      .map((u) => u.getBoundingClientRect()).find((b) => b.top > ta.top && b.top < ta.bottom);
    return r && { x: r.x, y: r.y, w: r.width };
  });
  if (u4) await p4.mouse.click(u4.x + Math.min(20, u4.w / 2), u4.y - 6);
  await p4.waitForSelector('.gl-card .gl-rw', { timeout: 3000 }).catch(() => {});
  const ins = await p4.locator('.gl-card .gl-diff ins').allTextContents();
  ok(ins.includes('To decide,') || ins.includes('To decide'), 'card shows the whole sentence rewritten: ' + JSON.stringify(ins));
  await p4.waitForTimeout(200);
  await shot(p4, '08-rewrite');
  await p4.locator('.gl-card .gl-rw-use').click().catch(() => {});
  ok((await p4.inputValue('#ta')) === 'To decide, I made a mistake.', '"Use this sentence" applies every fix at once: ' + (await p4.inputValue('#ta')));

  const tone = await sw.evaluate(async () => {
    const txt = "I don't think so. But we're gonna try.";
    const ids = async () => (await GL.api.check(txt, await GL.settings.get())).matches.map((m) => m.ruleId);
    const before = await ids();
    const s = await GL.settings.get();
    s.tone = 'formal';
    await chrome.storage.local.set({ settings: s });
    const after = await ids();
    s.tone = 'default';
    await chrome.storage.local.set({ settings: s });
    return { before, after };
  });
  ok(!tone.before.includes('EN_CONTRACTION') && tone.after.includes('EN_CONTRACTION') && tone.after.includes('EN_INFORMAL'), 'formal tone adds contraction / informal-word hints: ' + tone.after.join(','));
  await opt.reload();
  await opt.selectOption('select[data-key=tone]', 'formal');
  await opt.waitForTimeout(300);
  ok((await getSettings()).tone === 'formal', 'tone can be chosen on the options page');
  await opt.uncheck('input[data-key=synonyms]');
  await opt.waitForTimeout(300);
  ok((await getSettings()).synonyms === false, 'synonyms can be switched off');
  await p4.waitForTimeout(300);
  await p4.click('#ta');
  await p4.keyboard.press('Control+a');
  await p4.keyboard.type('Important results came in.', { delay: 3 });
  await p4.waitForTimeout(800);
  await p4.mouse.dblclick(ta4.x + 11 + 30, ta4.y + 11 + 12);
  await p4.waitForTimeout(800);
  ok((await p4.locator('.gl-card-syn').count()) === 0, 'no synonym card when the option is off');
  await setSettings({ tone: 'default', synonyms: true });

  await ctx.close();
  srv.close();
  console.log(failures ? `\n${failures} check(s) FAILED` : '\nALL CHECKS PASSED');
  process.exit(failures ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

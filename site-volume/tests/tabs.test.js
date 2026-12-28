// Which pages and frames a slider reaches.
import assert from 'node:assert/strict';
import { after, afterEach, before, test } from 'node:test';
import { HALF, assertRatio, checkSlider, launch, serve, sleep } from './browser.js';

const PAGES = {
  '/tag': '<audio id="a" src="/tone.wav" loop autoplay></audio>',
  '/silent': 'Nothing to hear.',
  '/embed': `<script>
      document.write('<iframe src="http://b.test:' + location.port + '/tag" allow="autoplay"></iframe>');
    </script>`,
  '/written-frame': `<iframe id="frame"></iframe>
    <script>
      var inner = frame.contentDocument;
      inner.open();
      inner.write('<audio src="/tone.wav" loop autoplay></audio>');
      inner.close();
    </script>`,
};

let site;
let browser;
before(async () => {
  site = await serve(PAGES);
  browser = await launch({ port: site.port });
});
afterEach(() => browser.reset());
after(async () => {
  await browser?.close();
  site?.close();
});

// First on purpose: the other tests need the extension installed.
test('a tab that was open before the extension was installed', async () => {
  const page = await browser.open(site.url('a.test', '/tag'));
  const full = await browser.loudness(page);
  assert.ok(full > 0.2);

  await browser.install();
  const popup = await browser.popup(page);
  await popup.drag('a.test', 50);
  assertRatio((await browser.loudness(page)) / full, HALF, 'dragged to 50%');
});

for (const path of ['/embed', '/written-frame']) {
  test(`slider reaches the frame inside ${path}`, () => checkSlider(browser, site.url('a.test', path)));
}

test('an embedded site follows the page around it, not its own slider', async () => {
  await browser.inExtension(() => chrome.storage.local.set({ 'b.test': { level: 0, muted: false } }));
  const page = await browser.open(site.url('a.test', '/embed'));
  assert.ok((await browser.loudness(page)) > 0.2);
});

test('www.a.test and a.test are one site', async () => {
  await browser.inExtension(() => chrome.storage.local.set({ 'a.test': { level: 0, muted: false } }));
  const page = await browser.open(site.url('www.a.test', '/tag'));
  assert.equal(await browser.loudness(page), 0);
});

test('a page reached with the Back button has the latest level', async () => {
  const page = await browser.open(site.url('a.test', '/tag'));
  await page.evaluate(() => {
    window.addEventListener('pageshow', (event) => (window.restored = event.persisted));
  });
  await page.goto(site.url('b.test', '/silent'));
  await browser.inExtension(() => chrome.storage.local.set({ 'a.test': { level: 50, muted: false } }));
  await page.evaluate(() => void setTimeout(() => history.back()));
  await sleep(500);
  assert.equal(await page.evaluate(() => window.restored), true, 'should come from the back cache');
  await page.evaluate(() => a.play()); // Chrome pauses sound on the way out
  const now = await browser.loudness(page);
  const fresh = await browser.loudness(await browser.open(site.url('c.test', '/tag')));
  assertRatio(now / fresh, HALF, 'after going back');
});

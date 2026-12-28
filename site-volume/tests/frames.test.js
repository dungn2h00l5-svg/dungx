// Sound inside embedded frames belongs to the tab around them.
import assert from 'node:assert/strict';
import { after, afterEach, before, test } from 'node:test';
import { HALF, assertRatio, checkSlider, launch, serve } from './browser.js';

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
  '/many-frames': `<iframe srcdoc='<audio src="/tone.wav" loop autoplay></audio>'></iframe>
    ${'<iframe></iframe>'.repeat(4)}`,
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

for (const path of ['/embed', '/written-frame']) {
  test(`slider reaches the frame inside ${path}`, () => checkSlider(browser, site.url('a.test', path)));
}

test('a frame that appears later is as loud as its tab', async () => {
  const page = await browser.open(site.url('a.test', '/silent'));
  const popup = await browser.popup(page);
  await popup.drag('a.test', 50);
  await popup.close();
  await page.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<iframe src="/tag"></iframe>'));
  const full = await browser.loudness(await browser.open(site.url('c.test', '/tag')));
  assertRatio((await browser.loudness(page)) / full, HALF, 'late frame');
});

test('an embedded site follows the page around it, not its own level', async () => {
  await browser.save({ 'b.test': { level: 0, muted: false } });
  const page = await browser.open(site.url('a.test', '/embed'));
  assert.ok((await browser.loudness(page)) > 0.2);
});

test('a page and its frames agree when they wake the extension together', async () => {
  await browser.open(site.url('a.test', '/silent?title=neighbour'));
  const page = await browser.open(site.url('a.test', '/many-frames'));
  const full = await browser.loudness(page);
  let popup = await browser.popup(page);
  await popup.drag('a.test', 50);
  await popup.close();

  await browser.inExtension(() => chrome.storage.session.clear()); // like a restart of Chrome
  await browser.putToSleep();
  await page.reload();
  assertRatio((await browser.loudness(page)) / full, HALF, 'sound in the frame');
  popup = await browser.popup(page);
  assert.deepEqual((await popup.read()).current, [['a.test', '50%']]);
});

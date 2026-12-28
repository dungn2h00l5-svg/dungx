// Pages that play sound with <video> or <audio>.
import assert from 'node:assert/strict';
import { after, afterEach, before, test } from 'node:test';
import { HALF, assertRatio, assertSilent, checkSlider, launch, serve, sleep } from './browser.js';

const PAGES = {
  '/tag': '<audio id="a" src="/tone.wav" loop autoplay controls></audio>',
  '/script': '<script>var a = new Audio("/tone.wav"); a.loop = true; a.play()</script>',
  '/autoplay-property':
    '<script>var a = new Audio("/tone.wav"); a.loop = true; a.autoplay = true</script>',
  '/shadow': `<div id="host"></div>
    <script>
      host.attachShadow({ mode: 'closed' }).innerHTML = '<audio src="/tone.wav" loop autoplay></audio>';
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

for (const path of Object.keys(PAGES)) {
  test(`slider works on ${path}`, () => checkSlider(browser, site.url('a.test', path)));
}

test("the page's own volume slider keeps working on top of ours", async () => {
  const page = await browser.open(site.url('a.test', '/tag'));
  const full = await browser.loudness(page);
  await page.evaluate(() => {
    window.events = [];
    a.addEventListener('volumechange', () => events.push(a.volume));
  });
  const popup = await browser.popup(page);
  await popup.drag('a.test', 50);
  assert.equal(await page.evaluate(() => a.volume), 1, 'the page does not notice our change');

  await page.evaluate(() => (a.volume = 0.4));
  assert.equal(await page.evaluate(() => a.volume), 0.4);
  assertRatio((await browser.loudness(page)) / full, HALF * 0.4, 'both turned down');

  // Muted by us, the page's own slider still has to move when it is dragged.
  await popup.clickSpeaker('a.test');
  await page.evaluate(() => (events.length = 0, (a.volume = 0.7)));
  await sleep(100);
  assert.deepEqual(await page.evaluate(() => events), [0.7]);
  assertSilent(await browser.loudness(page), 'still muted by us');
});

test('a wrong volume from the page fails the way it does without us', async () => {
  const page = await browser.open(site.url('a.test', '/tag'));
  const errors = await page.evaluate(() =>
    [2, -1, NaN, 'x'].map((value) => {
      try {
        a.volume = value;
        return 'accepted';
      } catch (error) {
        return error.name;
      }
    }),
  );
  assert.deepEqual(errors, ['IndexSizeError', 'IndexSizeError', 'TypeError', 'TypeError']);
  assert.equal(await page.evaluate(() => a.volume), 1);
  assert.match(await page.evaluate(() => String(HTMLMediaElement.prototype.play)), /\[native code\]/);
});

test("the browser's built-in volume control is not fought over", async () => {
  const page = await browser.open(site.url('a.test', '/tag'));
  const full = await browser.loudness(page);
  const popup = await browser.popup(page);
  await popup.drag('a.test', 50);
  await popup.close();

  // The built-in control changes the element from outside the page's scripts,
  // which is also what a script in another world does.
  const outside = await browser.context.newCDPSession(page);
  const { frameTree } = await outside.send('Page.getFrameTree');
  const world = await outside.send('Page.createIsolatedWorld', { frameId: frameTree.frame.id });
  await outside.send('Runtime.evaluate', {
    expression: 'document.querySelector("audio").volume = 0.8',
    contextId: world.executionContextId,
  });
  assertRatio((await browser.loudness(page)) / full, 0.8, 'turned up by hand');
  await page.evaluate(() => (a.pause(), a.play()));
  assertRatio((await browser.loudness(page)) / full, 0.8, 'still there after a pause');
});

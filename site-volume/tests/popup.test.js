// What the popup shows and what its controls do.
import assert from 'node:assert/strict';
import { after, afterEach, before, test } from 'node:test';
import { HALF, assertRatio, assertSilent, launch, serve, sleep } from './browser.js';

const PAGES = {
  '/tag': '<audio id="a" src="/tone.wav" loop autoplay></audio>',
  '/silent': 'Nothing to hear.',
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

test('lists the current tab and the others that are playing', async () => {
  const music = await browser.open(site.url('b.test', '/tag'));
  const full = await browser.loudness(music);
  await browser.open(site.url('c.test', '/silent'));
  const reading = await browser.open(site.url('a.test', '/silent'));

  const popup = await browser.popup(reading);
  assert.deepEqual(await popup.read(), {
    current: [['a.test', '100%']],
    others: [['b.test', '100%']],
    notes: [],
  });

  // Turn the music down without leaving the page being read.
  await popup.drag('b.test', 50);
  await popup.close();
  assertRatio((await browser.loudness(music)) / full, HALF, 'music in the other tab');
  assert.deepEqual(await browser.saved(), { 'b.test': { level: 50, muted: false } });
});

test('a silent tab stays in the list if it played before or is turned down', async () => {
  const paused = await browser.open(site.url('b.test', '/tag'));
  const quiet = await browser.open(site.url('c.test', '/silent'));
  const page = await browser.open(site.url('a.test', '/silent'));
  await sleep(500);
  await paused.evaluate(() => a.pause());
  const first = await browser.popup(quiet);
  await first.drag('c.test', 0);
  await first.close();
  await sleep(2500); // Chrome waits a little before it calls a tab silent

  const popup = await browser.popup(page);
  assert.deepEqual((await popup.read()).others, [['b.test', '100%'], ['c.test', '0%']]);
});

test('a tab that starts playing shows up while the popup is open', async () => {
  const later = await browser.open(site.url('b.test', '/silent'));
  const page = await browser.open(site.url('a.test', '/silent'));
  const popup = await browser.popup(page);
  assert.deepEqual((await popup.read()).notes, ['others']);
  await later.evaluate(() => {
    window.sound = new Audio('/tone.wav');
    return sound.play();
  });
  await sleep(1500);
  const { others, notes } = await popup.read();
  assert.deepEqual([others, notes], [[['b.test', '100%']], []]);
});

test('the speaker button mutes and brings the level back', async () => {
  const page = await browser.open(site.url('a.test', '/tag'));
  const full = await browser.loudness(page);
  const popup = await browser.popup(page);
  await popup.drag('a.test', 50);

  await popup.clickSpeaker('a.test');
  assert.deepEqual((await popup.read()).current, [['a.test', 'Tắt']]);
  assertSilent(await browser.loudness(page), 'muted');
  await popup.clickSpeaker('a.test');
  assert.deepEqual((await popup.read()).current, [['a.test', '50%']]);
  assertRatio((await browser.loudness(page)) / full, HALF, 'unmuted');

  await popup.drag('a.test', 0);
  await popup.clickSpeaker('a.test');
  assert.deepEqual((await popup.read()).current, [['a.test', '50%']], 'back from 0% too');

  await popup.clickSpeaker('a.test');
  await popup.drag('a.test', 80);
  assert.deepEqual((await popup.read()).current, [['a.test', '80%']], 'dragging unmutes');
});

test('the toolbar icon shows the level, and nothing at 100%', async () => {
  const page = await browser.open(site.url('a.test', '/silent'));
  const badge = () =>
    browser.inExtension(async () => {
      const [tab] = await chrome.tabs.query({ active: true });
      return chrome.action.getBadgeText({ tabId: tab.id });
    });
  assert.equal(await badge(), '');
  const popup = await browser.popup(page);
  await popup.drag('a.test', 30);
  assert.equal(await badge(), '30%');
  await popup.clickSpeaker('a.test');
  assert.equal(await badge(), 'Tắt');
  await page.reload();
  await sleep(200);
  assert.equal(await badge(), 'Tắt', 'still there after a reload');
  await popup.drag('a.test', 100);
  assert.equal(await badge(), '');
  assert.deepEqual(await browser.saved(), {}, 'nothing to remember at 100%');
});

test('explains itself on pages without a slider', async () => {
  const page = await browser.open('chrome://version');
  const popup = await browser.popup(page);
  assert.deepEqual(await popup.read(), { current: [], others: [], notes: ['current', 'others'] });
});

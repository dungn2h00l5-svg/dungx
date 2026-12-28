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

test('the toolbar icon shows the level of every tab, without a click', async () => {
  const page = await browser.open(site.url('a.test', '/silent'));
  await sleep(200);
  assert.equal(await browser.number('a.test'), '100');
  const popup = await browser.popup(page);
  await popup.drag('a.test', 31);
  assert.equal(await browser.number('a.test'), '31%');
  await popup.clickSpeaker('a.test');
  assert.equal(await browser.number('a.test'), 'Tắt');
  await popup.close();

  await browser.open(site.url('a.test', '/silent?title=neighbour'));
  await sleep(200);
  assert.equal(await browser.number('neighbour'), '100');
  await page.reload();
  await sleep(200);
  assert.equal(await browser.number('a.test'), 'Tắt', 'after a reload');
  await page.goto(site.url('b.test', '/silent'));
  await sleep(200);
  assert.equal(await browser.number('b.test'), '100', 'another site in the same tab');
  await page.evaluate(() => void setTimeout(() => history.back()));
  await sleep(500);
  assert.equal(await browser.number('a.test'), 'Tắt', 'back again');
});

test('a site back at 100% is not remembered', async () => {
  const page = await browser.open(site.url('a.test', '/silent'));
  const popup = await browser.popup(page);
  await popup.drag('a.test', 30);
  assert.deepEqual(await browser.saved(), { 'a.test': { level: 30, muted: false } });
  await popup.drag('a.test', 100);
  assert.deepEqual(await browser.saved(), {});
});

test('explains itself on pages without a slider', async () => {
  const page = await browser.open(site.url('a.test', '/silent'));
  await sleep(200);
  await page.goto('chrome://version');
  const number = await browser.inExtension(async () => {
    const [tab] = await chrome.tabs.query({ active: true });
    return chrome.action.getBadgeText({ tabId: tab.id });
  });
  assert.equal(number, '', 'the number of the page before is gone');
  const popup = await browser.popup(page);
  assert.deepEqual(await popup.read(), { current: [], others: [], notes: ['current', 'others'] });
});

// Every tab has a level of its own, and keeps it.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, afterEach, before, test } from 'node:test';
import { HALF, assertRatio, assertSilent, launch, serve, sleep } from './browser.js';

const PAGES = {
  '/tag': '<audio id="a" src="/tone.wav" loop autoplay></audio>',
  '/silent': 'Nothing to hear.',
  '/embed': `<script>
      document.write('<iframe src="http://b.test:' + location.port + '/tag" allow="autoplay"></iframe>');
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

test('two tabs of one site each have their own slider', async () => {
  const music = await browser.open(site.url('a.test', '/tag?title=Nhạc'));
  const lecture = await browser.open(site.url('a.test', '/tag?title=Bài giảng'));
  const full = await browser.loudness(lecture);

  const popup = await browser.popup(lecture);
  assert.deepEqual(await popup.read(), {
    current: [['Bài giảng', '100%']],
    others: [['Nhạc', '100%']],
    notes: [],
  });
  await popup.drag('Nhạc', 20);
  assertRatio((await browser.loudness(lecture)) / full, 1, 'the lecture, after turning the music down');
  await popup.drag('Bài giảng', 50);
  assert.deepEqual((await popup.read()).others, [['Nhạc', '20%']]);
  await popup.close();

  for (const when of ['right away', 'after reloading both tabs']) {
    assertRatio((await browser.loudness(music)) / full, 0.04, `music ${when}`);
    assertRatio((await browser.loudness(lecture)) / full, HALF, `lecture ${when}`);
    await music.reload();
    await lecture.reload();
  }
});

test('a new tab starts at 100% next to another tab of its site', async () => {
  const first = await browser.open(site.url('a.test', '/tag'));
  const full = await browser.loudness(first);
  const popup = await browser.popup(first);
  await popup.drag('a.test', 20);
  await popup.close();

  const second = await browser.open(site.url('a.test', '/tag'));
  assertRatio((await browser.loudness(second)) / full, 1, 'second tab');
  await first.close();
  await second.close();
  const later = await browser.open(site.url('a.test', '/tag'));
  assertRatio((await browser.loudness(later)) / full, 0.04, 'only tab, back at the last level');
});

test('tabs get their own levels back after Chrome restarts', async () => {
  const profile = mkdtempSync(path.join(tmpdir(), 'site-volume-'));
  let chrome = await launch({ port: site.port, profile });
  try {
    const url = (title) => site.url('a.test', `/embed?title=${title}`);
    const one = await chrome.open(url('one'));
    const two = await chrome.open(url('two'));
    const popup = await chrome.popup(one);
    await popup.drag('one', 20);
    await popup.close();
    await (await chrome.popup(two)).drag('two', 50);
    await sleep(1000); // time for Chrome to write its session down
    await chrome.close();

    chrome = await launch({ port: site.port, profile, args: ['--restore-last-session'] });
    await sleep(1000);
    const tab = (title) => chrome.context.pages().find((page) => page.url() === new URL(url(title)).href);
    const full = await browser.loudness(await browser.open(site.url('c.test', '/tag')));
    assertRatio((await chrome.loudness(tab('one'))) / full, 0.04, 'first tab');
    assertRatio((await chrome.loudness(tab('two'))) / full, HALF, 'second tab');
    assert.deepEqual((await (await chrome.popup(tab('one'))).read()).current, [['one', '20%']]);
  } finally {
    await chrome.close();
    rmSync(profile, { recursive: true, force: true });
  }
});

test('one tab keeps a level for each site it visits', async () => {
  const page = await browser.open(site.url('a.test', '/silent'));
  let popup = await browser.popup(page);
  await popup.drag('a.test', 20);
  await popup.close();
  await page.goto(site.url('b.test', '/silent'));
  popup = await browser.popup(page);
  assert.deepEqual((await popup.read()).current, [['b.test', '100%']]);
  await popup.drag('b.test', 70);
  await popup.close();
  await page.goto(site.url('a.test', '/silent'));
  popup = await browser.popup(page);
  assert.deepEqual((await popup.read()).current, [['a.test', '20%']]);
});

test('a page brought back by the Back button has the latest level', async () => {
  const full = await browser.loudness(await browser.open(site.url('c.test', '/tag')));
  const page = await browser.open(site.url('a.test', '/tag'));
  await page.evaluate(() => {
    window.addEventListener('pageshow', (event) => (window.thawed = event.persisted));
  });
  await page.goto(site.url('a.test', '/silent'));
  const popup = await browser.popup(page);
  await popup.drag('a.test', 50);
  await popup.close();
  await page.evaluate(() => void setTimeout(() => history.back()));
  await sleep(500);
  assert.equal(await page.evaluate(() => window.thawed), true, 'should have been frozen, not reloaded');
  await page.evaluate(() => a.play()); // Chrome pauses sound on the way out
  assertRatio((await browser.loudness(page)) / full, HALF, 'after going back');
});

test('tabs that are open while the extension is installed, and later updated', async () => {
  const late = await launch({ port: site.port, installed: false });
  try {
    const one = await late.open(site.url('a.test', '/tag?title=one'));
    const two = await late.open(site.url('a.test', '/tag?title=two'));
    const full = await late.loudness(one);
    await late.install();
    await sleep(300);
    assert.deepEqual([await late.number('one'), await late.number('two')], ['100', '100'], 'without a click');
    let popup = await late.popup(one);
    await popup.drag('one', 20);
    await popup.close();
    assertRatio((await late.loudness(one)) / full, 0.04, 'turned down after installing');

    await late.install(); // the same folder again, like the reload button in Chrome
    await sleep(300);
    assert.deepEqual([await late.number('one'), await late.number('two')], ['20%', '100'], 'after the update');
    popup = await late.popup(two);
    await popup.drag('two', 50);
    assert.deepEqual(await popup.read(), { current: [['two', '50%']], others: [['one', '20%']], notes: [] });
    assertRatio((await late.loudness(one)) / full, 0.04, 'first tab after the update');
    assertRatio((await late.loudness(two)) / full, HALF, 'second tab after the update');
  } finally {
    await late.close();
  }
});

test('www.a.test and a.test are one site', async () => {
  await browser.save({ 'a.test': { level: 0, muted: false } });
  const page = await browser.open(site.url('www.a.test', '/tag'));
  assertSilent(await browser.loudness(page), 'www.a.test, with a.test at 0%');
});

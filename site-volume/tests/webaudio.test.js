// Pages that make sound with Web Audio, as most browser games do.
import assert from 'node:assert/strict';
import { after, afterEach, before, test } from 'node:test';
import { checkSlider, launch, serve } from './browser.js';

const PAGES = {
  '/oscillator': `<script>
      var context = new AudioContext();
      var tone = new OscillatorNode(context, { frequency: 440 });
      var returned = tone.connect(context.destination);
      tone.start();
    </script>`,
  '/tag-through-webaudio': `<audio id="a" src="/tone.wav" loop autoplay></audio>
    <script>
      var context = new AudioContext();
      context.createMediaElementSource(a).connect(context.destination);
    </script>`,
  '/tag-through-webaudio-node': `<audio id="a" src="/tone.wav" loop autoplay></audio>
    <script>
      var context = new AudioContext();
      new MediaElementAudioSourceNode(context, { mediaElement: a }).connect(context.destination);
    </script>`,
  '/own-audio-classes': `<script>
      var context = new AudioContext();
      window.AudioContext = class extends AudioContext {};
      var tone = new OscillatorNode(context, { frequency: 440 });
      tone.connect(context.destination);
      tone.start();
    </script>`,
};

let site;
let browser;
before(async () => {
  site = await serve(PAGES);
  browser = await launch({ port: site.port });
  await browser.install();
});
afterEach(() => browser.reset());
after(async () => {
  await browser?.close();
  site?.close();
});

for (const path of Object.keys(PAGES)) {
  test(`slider works on ${path}`, () => checkSlider(browser, site.url('a.test', path)));
}

test('connect and disconnect behave as the page expects', async () => {
  const page = await browser.open(site.url('a.test', '/oscillator'));
  assert.ok((await browser.loudness(page)) > 0.2);
  assert.ok(await page.evaluate(() => returned === context.destination));

  await page.evaluate(() => tone.disconnect(context.destination));
  assert.equal(await browser.loudness(page), 0);
  const error = await page.evaluate(() => {
    try {
      tone.disconnect(context.destination);
    } catch (error) {
      return error.name;
    }
  });
  assert.equal(error, 'InvalidAccessError', 'nothing left to disconnect');

  await page.evaluate(() => tone.connect(context.destination));
  assert.ok((await browser.loudness(page)) > 0.2);
});

test('sound rendered to memory is left alone', async () => {
  await browser.inExtension(() => chrome.storage.local.set({ 'a.test': { level: 0, muted: false } }));
  const page = await browser.open(site.url('a.test', '/oscillator'));
  assert.equal(await browser.loudness(page), 0);
  const peak = await page.evaluate(async () => {
    const offline = new OfflineAudioContext(1, 4800, 48000);
    const tone = new OscillatorNode(offline);
    tone.connect(offline.destination);
    tone.start();
    return Math.max(...(await offline.startRendering()).getChannelData(0));
  });
  assert.ok(peak > 0.9, `rendered at ${peak}`);
});

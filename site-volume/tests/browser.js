// Drives real Chromium with the extension installed: opens the actual popup,
// drags its sliders with the mouse, and measures the sound the tab puts out.
//
// Needs Playwright with its Chromium build.
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const EXTENSION = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** A steady 440 Hz tone, longer than any test so that no loop leaves a gap in it. */
function tone() {
  const rate = 8000;
  const samples = rate * 60;
  const wav = Buffer.alloc(44 + samples * 2);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + samples * 2, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(samples * 2, 40);
  for (let i = 0; i < samples; i++) {
    wav.writeInt16LE(Math.round(16000 * Math.sin((2 * Math.PI * 440 * i) / rate)), 44 + i * 2);
  }
  return wav;
}

/**
 * Serves /tone.wav, and every page of `pages` ({ '/path': html }) on any *.test
 * host. A tab is called after its host, or after ?title= in the address.
 */
export async function serve(pages) {
  const wav = tone();
  const server = http.createServer((request, response) => {
    const { hostname, pathname, searchParams } = new URL(request.url, `http://${request.headers.host}`);
    if (pathname === '/tone.wav') {
      response.writeHead(200, { 'content-type': 'audio/wav' }).end(wav);
    } else if (pathname in pages) {
      response
        .writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
        .end(`<!doctype html><title>${searchParams.get('title') ?? hostname}</title>${pages[pathname]}`);
    } else {
      response.writeHead(404).end();
    }
  });
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  return { url: (host, page) => `http://${host}:${port}${page}`, port, close: () => server.close() };
}

/** With `installed: false` the extension is missing until install() is called. */
export async function launch({ port, installed = true, profile = '', args = [], ...options }) {
  const context = await chromium.launchPersistentContext(profile, {
    channel: 'chromium',
    ignoreDefaultArgs: ['--mute-audio', '--disable-extensions', '--disable-back-forward-cache'],
    args: [
      installed ? `--load-extension=${EXTENSION}` : '--enable-unsafe-extension-debugging',
      '--host-resolver-rules=MAP *.test 127.0.0.1',
      '--autoplay-policy=no-user-gesture-required',
      '--auto-accept-this-tab-capture',
      `--unsafely-treat-insecure-origin-as-secure=${['a', 'www.a', 'b', 'c'].map((name) => `http://${name}.test:${port}`)}`,
      ...args,
    ],
    ...options,
  });
  const cdp = await context.browser().newBrowserCDPSession();
  if (installed && !context.serviceWorkers().length) await context.waitForEvent('serviceworker');

  const browser = {
    context,

    async install() {
      const started = context.waitForEvent('serviceworker');
      await cdp.send('Extensions.loadUnpacked', { path: EXTENSION });
      await started;
    },

    /** Runs a function inside the extension, where chrome.* is available. */
    inExtension: (fn, arg) => context.serviceWorkers()[0].evaluate(fn, arg),

    /** The levels remembered for next time, by site. */
    saved: () => browser.inExtension(() => chrome.storage.local.get()),
    save: (levels) => browser.inExtension((levels) => chrome.storage.local.set(levels), levels),

    /** Stops the service worker, as Chrome does after half a minute without work. */
    async putToSleep() {
      const id = await browser.inExtension(() => chrome.runtime.id);
      const page = await browser.open(`chrome-extension://${id}/popup/popup.html`);
      const devtools = await context.newCDPSession(page);
      await devtools.send('ServiceWorker.enable');
      await devtools.send('ServiceWorker.stopAllWorkers');
      await page.close();
    },

    async open(url) {
      const page = await context.newPage();
      await page.goto(url);
      return page;
    },

    /** Back to one empty tab and nothing saved, for the next test. */
    async reset() {
      const [first, ...rest] = context.pages();
      for (const page of rest) await page.close();
      await first.goto('about:blank');
      await browser.inExtension(() =>
        Promise.all([chrome.storage.local.clear(), chrome.storage.session.clear()]),
      );
    },

    /**
     * Loudness (RMS) of everything the tab is putting out right now. The median
     * of several short looks, so a stutter on a busy computer does not count.
     */
    async loudness(page) {
      return page.evaluate(async () => {
        window.meter ??= (async () => {
          const stream = await navigator.mediaDevices.getDisplayMedia({
            preferCurrentTab: true,
            video: true,
            audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
          });
          const context = new AudioContext();
          const analyser = new AnalyserNode(context, { fftSize: 2048 });
          context.createMediaStreamSource(stream).connect(analyser);
          return analyser;
        })();
        const analyser = await window.meter;
        const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
        const samples = new Float32Array(analyser.fftSize);
        const looks = [];
        await wait(200);
        while (looks.length < 7) {
          await wait(50);
          analyser.getFloatTimeDomainData(samples);
          looks.push(Math.sqrt(samples.reduce((sum, x) => sum + x * x, 0) / samples.length));
        }
        return looks.sort((x, y) => x - y)[3];
      });
    },

    /** The number the toolbar icon shows for the tab called `title`. */
    number: (title) =>
      browser.inExtension(async (title) => {
        const tab = (await chrome.tabs.query({})).find((tab) => tab.title === title);
        return chrome.action.getBadgeText({ tabId: tab.id });
      }, title),

    /** Clicks the toolbar icon while `page` is the visible tab. */
    async popup(page) {
      await page.bringToFront();
      await browser.inExtension(() => chrome.action.openPopup());
      return attachToPopup(cdp);
    },

    close: () => context.close(),
  };
  return browser;
}

/** 50% on the slider lets a quarter of the signal through (see content.js). */
export const HALF = 0.25;

export function assertRatio(actual, expected, when) {
  assert.ok(Math.abs(actual - expected) < 0.02, `${when}: want x${expected}, heard x${actual.toFixed(3)}`);
}

/** A sound being turned off fades out, so it gets very close to 0 but not to it. */
export function assertSilent(loudness, when) {
  assert.ok(loudness < 0.0005, `${when}: want silence, heard ${loudness}`);
}

/** The whole promise of the extension, checked on a page that plays a steady tone. */
export async function checkSlider(browser, url) {
  const page = await browser.open(url);
  const full = await browser.loudness(page);
  assert.ok(full > 0.2, `the page should be playing, heard ${full}`);

  const popup = await browser.popup(page);
  await popup.drag('a.test', 0);
  assertSilent(await browser.loudness(page), 'dragged to 0%');
  await popup.drag('a.test', 50);
  assertRatio((await browser.loudness(page)) / full, HALF, 'dragged back up to 50%');
  await popup.close();
  await page.close();

  const again = await browser.open(url);
  assertRatio((await browser.loudness(again)) / full, HALF, 'opened again later');
}

/** Playwright does not expose extension popups, so talk to it over DevTools. */
async function attachToPopup(cdp) {
  let target;
  while (!target) {
    const { targetInfos } = await cdp.send('Target.getTargets', { filter: [{ type: 'page' }] });
    target = targetInfos.find(({ url }) => url.endsWith('/popup/popup.html'));
    await sleep(50);
  }
  const { targetId } = target;
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: false });
  let lastId = 0;
  function send(method, params = {}) {
    const id = ++lastId;
    return new Promise((resolve, reject) => {
      cdp.on('Target.receivedMessageFromTarget', function listener(event) {
        const message = JSON.parse(event.message);
        if (event.sessionId !== sessionId || message.id !== id) return;
        cdp.off('Target.receivedMessageFromTarget', listener);
        if (message.error) reject(new Error(message.error.message));
        else resolve(message.result);
      });
      cdp.send('Target.sendMessageToTarget', {
        sessionId,
        message: JSON.stringify({ id, method, params }),
      });
    });
  }

  const popup = {
    send,
    async evaluate(fn, ...args) {
      const { result, exceptionDetails } = await send('Runtime.evaluate', {
        expression: `(${fn})(...${JSON.stringify(args)})`,
        awaitPromise: true,
        returnByValue: true,
      });
      if (exceptionDetails) throw new Error(exceptionDetails.exception.description);
      return result.value;
    },

    /** What the user sees: [["title of a tab", "40%"], ...] under each heading. */
    read: () =>
      popup.evaluate(() => {
        const rows = (id) =>
          [...document.querySelectorAll(`#${id} .row`)].map((row) => [
            row.querySelector('.title').textContent,
            row.querySelector('output').textContent,
          ]);
        const note = [...document.querySelectorAll('.note')].filter((p) => p.checkVisibility());
        return { current: rows('current'), others: rows('others'), notes: note.map((p) => p.parentElement.id) };
      }),

    async mouse(...events) {
      for (const [type, x, y] of events) {
        await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: 1, clickCount: 1 });
        await sleep(15);
      }
    },

    /** Grabs the cap of a tab's slider and drags it to `percent`. */
    async drag(title, percent) {
      const { from, to, y } = await popup.evaluate(
        (title, percent) => {
          const slider = document.querySelector(`input[aria-label="Âm lượng ${title}"]`);
          const { left, top, width, height } = slider.getBoundingClientRect();
          const at = (level) => left + 7 + ((width - 14) * level) / 100;
          return { from: at(slider.valueAsNumber), to: at(percent), y: top + height / 2 };
        },
        title,
        percent,
      );
      const steps = Array.from({ length: 8 }, (_, i) => from + ((to - from) * (i + 1)) / 8);
      await popup.mouse(
        ['mousePressed', from, y],
        ...steps.map((x) => ['mouseMoved', x, y]),
        ['mouseReleased', to, y],
      );
      await sleep(150);
    },

    async clickSpeaker(title) {
      const [x, y] = await popup.evaluate((title) => {
        const button = document.querySelector(`button[aria-label$=" ${title}"]`);
        const { left, top, width, height } = button.getBoundingClientRect();
        return [left + width / 2, top + height / 2];
      }, title);
      await popup.mouse(['mousePressed', x, y], ['mouseReleased', x, y]);
      await sleep(150);
    },

    close: () => popup.evaluate(() => window.close()).catch(() => {}),
  };

  while (!(await popup.evaluate(() => document.readyState === 'complete' && document.fonts.status === 'loaded'))) {
    await sleep(20);
  }
  await sleep(100);
  return popup;
}

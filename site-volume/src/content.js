// Runs next to the page (isolated world). Finds out how loud this tab should be
// and hands it to page.js, which has no access to chrome.*.
(() => {
  if (globalThis.siteVolumeRunning) return; // background.js may load this file again
  globalThis.siteVolumeRunning = true;

  // An embedded frame follows the page it is embedded in: a YouTube video
  // inside a news page belongs to the news page's slider.
  const isTop = window === window.top;
  const site = siteOf(isTop ? location.href : [...location.ancestorOrigins].at(-1));
  if (!site) return;

  // sessionStorage belongs to a single tab and comes back with it when Chrome
  // reopens the tab, so each of two YouTube tabs finds its own level again.
  const NOTE = 'site-volume';
  function readNote() {
    try {
      return isTop ? JSON.parse(sessionStorage.getItem(NOTE)) : null;
    } catch {
      return null; // storage blocked for this site
    }
  }
  function writeNote(value) {
    try {
      if (isFull(value)) sessionStorage.removeItem(NOTE);
      else sessionStorage.setItem(NOTE, JSON.stringify(value));
    } catch {}
  }

  function apply({ level, muted }) {
    // Ears hear loudness on a curve. Squaring makes 50% sound about half as
    // loud; without it nearly all the change sits in the last bit of the slider.
    const gain = muted ? 0 : (level / 100) ** 2;
    document.dispatchEvent(new CustomEvent('site-volume', { detail: gain }));
    if (isTop) writeNote({ level, muted });
  }

  const note = readNote();
  if (note) apply(note); // right away, the service worker may take a moment

  const ask = () => chrome.runtime.sendMessage({ site, note }).then(apply);
  ask();

  // The popup sends the new level here while its slider is being dragged.
  chrome.runtime.onMessage.addListener((level) => apply(level));
  // A page brought back by the Back button was frozen and missed those.
  window.addEventListener('pageshow', (event) => {
    if (event.persisted && chrome.runtime?.id) ask();
  });
})();

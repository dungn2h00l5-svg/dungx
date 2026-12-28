// Runs next to the page (isolated world). Looks up the volume saved for this
// site and hands it to page.js, which has no access to chrome.storage.
(() => {
  if (globalThis.siteVolumeRunning) return; // the popup may inject this file again
  globalThis.siteVolumeRunning = true;

  // An embedded frame follows the site it is embedded in: a YouTube video
  // inside a news page belongs to the news page's slider.
  const isTop = window === window.top;
  const site = siteOf(isTop ? location.href : [...location.ancestorOrigins].at(-1));
  if (!site) return;

  function send({ level, muted } = FULL) {
    // Ears hear loudness on a curve. Squaring makes 50% sound about half as
    // loud; without it nearly all the change sits in the last bit of the slider.
    const gain = muted ? 0 : (level / 100) ** 2;
    document.dispatchEvent(new CustomEvent('site-volume', { detail: gain }));
  }

  chrome.storage.local.onChanged.addListener((changes) => {
    if (site in changes) send(changes[site].newValue);
  });
  chrome.storage.local.get(site).then((saved) => send(saved[site]));
})();

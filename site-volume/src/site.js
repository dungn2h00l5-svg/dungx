// Shared by the content script, the popup and the service worker.
//
// chrome.storage.local holds one entry per adjusted site:
//   { "youtube.com": { level: 30, muted: false } }
// Sites left at 100% have no entry.

// `var`, because the popup may load this file into a page a second time and a
// repeated `const` is an error.
var FULL = { level: 100, muted: false };

/**
 * Name a site is remembered by. "www." is dropped so that www.youtube.com and
 * youtube.com count as one. Returns null where the extension cannot run
 * (chrome://, file://, about:blank...).
 */
function siteOf(url) {
  return /^https?:/.test(url) ? new URL(url).hostname.replace(/^www\./, '') : null;
}

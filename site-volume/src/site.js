// Shared by the content script, the popup and the service worker.
//
// A level looks like { level: 30, muted: false } and is kept in two places:
//
//   chrome.storage.session: what every open tab is set to, until Chrome closes
//     "level 12 youtube.com": { level: 30, muted: false }
//     "heard 12 youtube.com": true     (tab 12 has played sound there)
//
//   chrome.storage.local: the last level dragged on each site, for next time
//     "youtube.com": { level: 30, muted: false }     (no entry means 100%)

// `var`, because background.js may load this file into a page a second time and
// a repeated `const` is an error.
var FULL = { level: 100, muted: false };

function isFull({ level, muted }) {
  return level === 100 && !muted;
}

/**
 * Name a site is remembered by. "www." is dropped so that www.youtube.com and
 * youtube.com count as one. Returns null where the extension cannot run
 * (chrome://, file://, about:blank...).
 */
function siteOf(url) {
  return /^https?:/.test(url) ? new URL(url).hostname.replace(/^www\./, '') : null;
}

/**
 * Key in chrome.storage.session. The site is part of it because one tab can
 * hold YouTube now and Facebook a minute later.
 */
function tabKey(kind, tabId, site) {
  return `${kind} ${tabId} ${site}`;
}

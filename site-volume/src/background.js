// Shows the current volume on the toolbar icon of every adjusted site, so a
// quiet page never leaves the user wondering why.
importScripts('site.js');

chrome.action.setBadgeBackgroundColor({ color: '#3c4043' });
chrome.action.setBadgeTextColor({ color: '#ffffff' });

async function showBadge({ id: tabId, url }) {
  const site = siteOf(url);
  const saved = site && (await chrome.storage.local.get(site))[site];
  const { level, muted } = saved || FULL;
  const text = muted ? 'Tắt' : level < 100 ? `${level}%` : '';
  await chrome.action.setBadgeText({ tabId, text }).catch(() => {}); // tab already closed
}

chrome.tabs.onUpdated.addListener((tabId, change, tab) => {
  if (change.status) showBadge(tab);
});

chrome.storage.local.onChanged.addListener(async (changes) => {
  for (const tab of await chrome.tabs.query({})) {
    if (siteOf(tab.url) in changes) showBadge(tab);
  }
});

// Decides which level a page starts at, since only this script can see the
// other tabs. Also shows the level on the toolbar icon, so a quiet tab never
// leaves the user wondering why.
importScripts('site.js');

// -------------------------------------------------------------------- levels

let answered = Promise.resolve();

chrome.runtime.onMessage.addListener(({ site, note }, { tab }, reply) => {
  if (!tab) return reply(FULL); // a page outside the tabs, e.g. in the side panel
  // A page and its frames all ask at once. Answer one at a time, so that the
  // page, which asks first, settles the level for its frames.
  answered = answered.then(() => levelOf(tab.id, site, note)).then(reply, console.error);
  return true;
});

async function levelOf(tabId, site, note) {
  const key = tabKey('level', tabId, site);
  const known = (await chrome.storage.session.get(key))[key];
  if (known) return known;
  const level = note ?? (await startLevel(tabId, site));
  await chrome.storage.session.set({ [key]: level });
  return level;
}

/**
 * Next to another tab of the same site a new tab starts at 100%: turning one
 * YouTube tab down must not touch the next. The only tab of a site picks up
 * the level the user left that site at.
 */
async function startLevel(tabId, site) {
  const tabs = await chrome.tabs.query({});
  if (tabs.some((tab) => tab.id !== tabId && siteOf(tab.url) === site)) return FULL;
  return (await chrome.storage.local.get(site))[site] ?? FULL;
}

chrome.tabs.onRemoved.addListener(async (closedId) => {
  const keys = Object.keys(await chrome.storage.session.get());
  chrome.storage.session.remove(keys.filter((key) => key.split(' ')[1] === `${closedId}`));
});

// --------------------------------------------------------------------- badge

chrome.action.setBadgeBackgroundColor({ color: '#3c4043' });
chrome.action.setBadgeTextColor({ color: '#ffffff' });

async function showBadge({ id: tabId, url }) {
  const key = tabKey('level', tabId, siteOf(url));
  const { level, muted } = (await chrome.storage.session.get(key))[key] ?? FULL;
  const text = muted ? 'Tắt' : level < 100 ? `${level}%` : '';
  await chrome.action.setBadgeText({ tabId, text }).catch(() => {}); // tab already closed
}

chrome.tabs.onUpdated.addListener((tabId, change, tab) => {
  if (change.audible) {
    chrome.storage.session.set({ [tabKey('heard', tabId, siteOf(tab.url))]: true });
  }
  if (change.status) showBadge(tab);
});

chrome.storage.session.onChanged.addListener((changes) => {
  for (const key of Object.keys(changes)) {
    const [kind, tabId] = key.split(' ');
    if (kind === 'level') chrome.tabs.get(Number(tabId)).then(showBadge, () => {});
  }
});

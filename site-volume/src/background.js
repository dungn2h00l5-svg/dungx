// Decides which level a page starts at, since only this script can see the
// other tabs, and keeps the number on the toolbar icon up to date.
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

// ---------------------------------------------------------- number on the icon

chrome.action.setBadgeBackgroundColor({ color: '#3f6ee8' });
chrome.action.setBadgeTextColor({ color: '#ffffff' });

/** Pages without a level are the ones out of our reach, like chrome://settings. */
async function showNumber({ id: tabId, url }) {
  const key = tabKey('level', tabId, siteOf(url));
  const value = (await chrome.storage.session.get(key))[key];
  const text = value ? numberFor(value) : '';
  await chrome.action.setBadgeText({ tabId, text }).catch(() => {}); // tab already closed
}

function numberFor({ level, muted }) {
  if (muted) return 'Tắt';
  return level === 100 ? '100' : `${level}%`; // "100%" is too wide, Chrome cuts off its ends
}

chrome.tabs.onUpdated.addListener((tabId, change, tab) => {
  if (change.audible) {
    chrome.storage.session.set({ [tabKey('heard', tabId, siteOf(tab.url))]: true });
  }
  if (change.status) showNumber(tab);
});

chrome.storage.session.onChanged.addListener((changes) => {
  for (const key of Object.keys(changes)) {
    const [kind, tabId] = key.split(' ');
    if (kind === 'level') chrome.tabs.get(Number(tabId)).then(showNumber, () => {});
  }
});

// ------------------------------------------------------- tabs that were first

/**
 * Tabs that were open before the extension was installed, updated or switched
 * on do not have its scripts yet. Once loaded, the scripts ask for a level and
 * the number appears. chrome.storage.session is empty at each of those moments.
 */
async function wakeOpenTabs() {
  if ((await chrome.storage.session.get('awake')).awake) return;
  await chrome.storage.session.set({ awake: true });
  for (const { id: tabId, status } of await chrome.tabs.query({ discarded: false })) {
    if (status === 'unloaded') continue; // gets them by itself when it loads
    const target = { tabId, allFrames: true };
    for (const { js, world } of chrome.runtime.getManifest().content_scripts) {
      chrome.scripting
        .executeScript({ target, files: js, world, injectImmediately: true })
        .catch(() => {}); // pages Chrome keeps closed to extensions, e.g. its web store
    }
  }
}
wakeOpenTabs();

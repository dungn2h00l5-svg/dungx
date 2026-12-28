const current = document.getElementById('current');
const others = document.getElementById('others');
const template = document.querySelector('template');
const sliders = new Map(); // key of the tab's level -> function that shows a level

start();

async function start() {
  const [[active], tabs, session] = await Promise.all([
    chrome.tabs.query({ active: true, currentWindow: true }),
    chrome.tabs.query({}),
    chrome.storage.session.get(),
  ]);
  const about = (kind, tab) => session[tabKey(kind, tab.id, siteOf(tab.url))];

  addSlider(current, active, session);
  // Tabs playing sound now come first. Then the ones that did earlier, or that
  // are turned down and may be silent only because of that.
  for (const tab of tabs) if (tab.audible) addSlider(others, tab, session);
  for (const tab of tabs) {
    if (about('heard', tab) || !isFull(about('level', tab) ?? FULL)) addSlider(others, tab, session);
  }

  chrome.tabs.onUpdated.addListener(async (tabId, change, tab) => {
    if (change.audible) addSlider(others, tab, await chrome.storage.session.get());
  });
  chrome.storage.session.onChanged.addListener((changes) => {
    for (const [key, show] of sliders) if (changes[key]?.newValue) show(changes[key].newValue);
  });
}

function addSlider(section, tab, session) {
  const site = siteOf(tab.url);
  const key = tabKey('level', tab.id, site);
  if (!site || sliders.has(key)) return;

  let { level, muted } = session[key] ?? FULL;
  let loudLevel = level || 100; // where the speaker button returns to from 0%
  let touched = false;
  let saving;

  sliders.set(key, (value) => {
    if (touched) return; // our own changes coming back, older than the slider
    ({ level, muted } = value);
    loudLevel = level || loudLevel;
    draw();
  });
  if (!session[key]) wake(tab.id);

  const row = template.content.firstElementChild.cloneNode(true);
  const [icon, name, output, button, slider] = row.children;

  function draw() {
    row.style.setProperty('--level', level);
    row.classList.toggle('silent', muted || level === 0);
    slider.value = level;
    slider.setAttribute('aria-valuetext', muted ? 'Đang tắt tiếng' : `${level}%`);
    output.replaceChildren(...(muted ? ['Tắt'] : [...digits(level), '%']));
    button.title = muted || level === 0 ? 'Bật lại tiếng' : 'Tắt tiếng';
    button.setAttribute('aria-label', `${button.title} ${tab.title}`);
  }

  function save() {
    touched = true;
    // Dragging fires dozens of times a second, so batch it; 40 ms is still too
    // short to notice.
    saving ??= setTimeout(() => {
      saving = undefined;
      const value = { level, muted };
      chrome.tabs.sendMessage(tab.id, value).catch(() => {}); // asleep: it asks when it wakes up
      chrome.storage.session.set({ [key]: value });
      if (isFull(value)) chrome.storage.local.remove(site);
      else chrome.storage.local.set({ [site]: value });
    }, 40);
  }

  slider.addEventListener('input', () => {
    level = slider.valueAsNumber;
    muted = false;
    draw();
    save();
  });
  slider.addEventListener('change', () => {
    loudLevel = level || loudLevel;
  });
  button.addEventListener('click', () => {
    if (level === 0) level = loudLevel;
    else muted = !muted;
    draw();
    save();
  });

  name.textContent = tab.title;
  name.title = `${tab.title}\n${site}`;
  slider.setAttribute('aria-label', `Âm lượng ${tab.title}`);
  icon.addEventListener('load', () => row.style.setProperty('--site', mainColour(icon)));
  icon.src = chrome.runtime.getURL(`_favicon/?size=32&pageUrl=${encodeURIComponent(tab.url)}`);
  draw();
  section.append(row);
}

function digits(number) {
  return [...String(number)].map((digit) => {
    const cell = document.createElement('b');
    cell.textContent = digit;
    return cell;
  });
}

/**
 * A tab without a level was open before the extension was installed or switched
 * back on, so it does not have our scripts yet. Once loaded they ask for a
 * level, and the slider follows.
 */
function wake(tabId) {
  const target = { tabId, allFrames: true };
  for (const { js, world } of chrome.runtime.getManifest().content_scripts) {
    chrome.scripting
      .executeScript({ target, files: js, world, injectImmediately: true })
      .catch(() => {}); // pages Chrome keeps closed to extensions, e.g. its web store
  }
}

/** Most common strong colour of an icon; a grey if the icon has none. */
function mainColour(icon) {
  const size = 32;
  const canvas = new OffscreenCanvas(size, size).getContext('2d');
  canvas.drawImage(icon, 0, 0, size, size);
  const { data } = canvas.getImageData(0, 0, size, size);

  // Every pixel votes for one of 12 hues, with a weight of how colourful it is.
  const votes = Array.from({ length: 12 }, () => ({ r: 0, g: 0, b: 0, weight: 0 }));
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b, alpha] = data.subarray(i, i + 4);
    const max = Math.max(r, g, b);
    const spread = max - Math.min(r, g, b);
    if (alpha < 128 || spread < 48) continue;
    const hue =
      max === r ? (g - b) / spread + 6 : max === g ? (b - r) / spread + 2 : (r - g) / spread + 4;
    const vote = votes[Math.round(hue * 2) % 12];
    vote.r += r * spread;
    vote.g += g * spread;
    vote.b += b * spread;
    vote.weight += spread;
  }
  const { r, g, b, weight } = votes.reduce((best, vote) => (vote.weight > best.weight ? vote : best));
  return weight ? `rgb(${r / weight} ${g / weight} ${b / weight})` : '#8b8b8b';
}

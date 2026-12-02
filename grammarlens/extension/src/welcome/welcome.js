/* GrammarLens – welcome page (opened right after installation). */
(async function () {
  'use strict';
  const GL = globalThis.GL;
  let settings = await GL.settings.get();

  function localize() {
    GL.i18n.setLang(settings.uiLanguage);
    GL.i18n.apply(document);
    document.querySelectorAll('[data-ui]').forEach((b) => b.classList.toggle('on', b.getAttribute('data-ui') === GL.i18n.lang));
  }
  localize();

  document.querySelectorAll('[data-ui]').forEach((b) =>
    b.addEventListener('click', async () => {
      settings = await GL.settings.set({ uiLanguage: b.getAttribute('data-ui') });
      localize();
    })
  );
  document.getElementById('openSettings').addEventListener('click', () => chrome.runtime.openOptionsPage());

  GL.settings.onChange((next) => {
    settings = next;
    localize();
  });
})();

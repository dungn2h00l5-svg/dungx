// Runs inside the page itself (main world), before any of the page's own code.
//
// Sound leaves a page through two doors, and this file puts a knob on both:
//   1. <video> and <audio>: real volume = volume the page asked for x site gain
//   2. Web Audio (mostly games): a gain node slipped in front of the speakers
//
// The page still reads back the volume it set itself, so its own volume slider
// keeps working and never fights with ours.
(() => {
  const RUNNING = Symbol.for('site-volume');
  if (window[RUNNING]) return; // background.js may load this file again
  Object.defineProperty(window, RUNNING, { value: true });

  // Our own copies: some pages replace these with versions of their own.
  const { HTMLMediaElement, AudioContext, AudioNode, AudioDestinationNode, GainNode } = window;

  let siteGain = 1;

  /** Wrap a native method. A Proxy keeps its name and "[native code]" look. */
  function patch(owner, name, around) {
    owner[name] = new Proxy(owner[name], {
      apply: (native, self, args) =>
        around(self, args, (...newArgs) => Reflect.apply(native, self, newArgs)),
    });
  }

  // ------------------------------------------------------ <video> and <audio>

  const mediaProto = HTMLMediaElement.prototype;
  const volume = Object.getOwnPropertyDescriptor(mediaProto, 'volume');
  const autoplay = Object.getOwnPropertyDescriptor(mediaProto, 'autoplay');
  const isMedia = (value) => value instanceof HTMLMediaElement;
  const realVolume = (el) => volume.get.call(el);

  const asked = new WeakMap(); // element -> volume it should have at 100%
  const elements = new Set(); // WeakRefs to the same elements, to loop over them
  const inWebAudio = new WeakSet(); // elements whose sound goes through door 2

  const gainFor = (el) => (inWebAudio.has(el) ? 1 : siteGain);
  const targetVolume = (el) => Math.min(1, asked.get(el) * gainFor(el));

  function remember(el) {
    if (asked.has(el)) return;
    asked.set(el, realVolume(el));
    elements.add(new WeakRef(el));
  }

  function adjust(el) {
    remember(el);
    const target = targetVolume(el);
    if (realVolume(el) !== target) volume.set.call(el, target);
  }

  Object.defineProperty(mediaProto, 'volume', {
    ...volume,
    get: new Proxy(volume.get, {
      apply: (native, el) => (asked.has(el) ? Math.min(1, asked.get(el)) : native.call(el)),
    }),
    set: new Proxy(volume.set, {
      apply(native, el, [value]) {
        const wanted = Number(value);
        if (!isMedia(el) || !(wanted >= 0 && wanted <= 1)) {
          native.call(el, value); // throws the browser's own error
          return;
        }
        const before = realVolume(el);
        const previous = el.volume;
        remember(el);
        asked.set(el, wanted);
        adjust(el);
        // On a muted site the real volume stays 0, so the browser stays quiet
        // about the change, but the page's own slider waits for this event.
        if (wanted !== previous && realVolume(el) === before) {
          setTimeout(() => el.dispatchEvent(new Event('volumechange')));
        }
      },
    }),
  });

  // play() and autoplay catch sounds whose element never enters the document,
  // like `new Audio(url)`. The listeners below see all the others.
  patch(mediaProto, 'play', (el, args, native) => {
    if (isMedia(el)) adjust(el);
    return native(...args);
  });
  Object.defineProperty(mediaProto, 'autoplay', {
    ...autoplay,
    set: new Proxy(autoplay.set, {
      apply(native, el, args) {
        if (isMedia(el)) adjust(el);
        Reflect.apply(native, el, args);
      },
    }),
  });

  function onMediaEvent({ type, target: el }) {
    if (!isMedia(el)) return;
    if (type === 'volumechange' && asked.has(el) && realVolume(el) !== targetVolume(el)) {
      // Neither we nor the page did this: the user moved the volume control the
      // browser draws on a plain video. Keep it where they put it.
      asked.set(el, realVolume(el) / (gainFor(el) || 1));
    }
    adjust(el);
  }

  function watch(root) {
    for (const type of ['loadstart', 'play', 'volumechange']) {
      root.addEventListener(type, onMediaEvent, true);
    }
  }

  // Media events do not leave a shadow tree, so each one needs its own listeners.
  patch(Element.prototype, 'attachShadow', (el, args, native) => {
    const root = native(...args);
    watch(root);
    return root;
  });

  // ---------------------------------------------------------------- Web Audio

  const connect = AudioNode.prototype.connect;
  const masters = new WeakMap(); // AudioContext -> gain node before its speakers
  const contexts = new Set(); // WeakRefs to the same contexts, to loop over them

  // An OfflineAudioContext renders to memory, not to the speakers: leave it alone.
  const isSpeakers = (node) =>
    node instanceof AudioDestinationNode && node.context instanceof AudioContext;

  function masterOf(context) {
    if (!masters.has(context)) {
      const master = new GainNode(context, { gain: siteGain });
      connect.call(master, context.destination);
      masters.set(context, master);
      contexts.add(new WeakRef(context));
    }
    return masters.get(context);
  }

  patch(AudioNode.prototype, 'connect', (node, [to, ...ports], native) => {
    if (!isSpeakers(to)) return native(to, ...ports);
    native(masterOf(to.context), ...ports);
    return to;
  });

  patch(AudioNode.prototype, 'disconnect', (node, args, native) => {
    const [from, ...ports] = args;
    if (isSpeakers(from) && masters.has(from.context)) {
      try {
        return native(masters.get(from.context), ...ports);
      } catch {
        // Connected before this file was loaded: disconnect it the plain way.
      }
    }
    return native(...args);
  });

  // An element fed into Web Audio would otherwise be turned down twice.
  function moveToWebAudio(sourceNode) {
    inWebAudio.add(sourceNode.mediaElement);
    adjust(sourceNode.mediaElement);
    return sourceNode;
  }
  patch(AudioContext.prototype, 'createMediaElementSource', (context, args, native) =>
    moveToWebAudio(native(...args)),
  );
  window.MediaElementAudioSourceNode = new Proxy(MediaElementAudioSourceNode, {
    construct: (...args) => moveToWebAudio(Reflect.construct(...args)),
  });

  // -------------------------------------------------------------------- start

  function setSiteGain({ detail: gain }) {
    if (!(gain >= 0 && gain <= 1)) return;
    siteGain = gain;
    for (const ref of elements) {
      const el = ref.deref();
      if (el) adjust(el);
      else elements.delete(ref);
    }
    for (const ref of contexts) {
      const context = ref.deref();
      if (!context) {
        contexts.delete(ref);
        continue;
      }
      // Glide over a few hundredths of a second; a sudden jump would click.
      const param = masters.get(context).gain;
      param.cancelScheduledValues(0);
      param.setTargetAtTime(gain, context.currentTime, 0.015);
    }
  }

  function listen() {
    watch(window);
    document.addEventListener('site-volume', setSiteGain);
  }

  // These wipe every listener on the page, ours included. Common in ad frames.
  for (const name of ['open', 'write', 'writeln']) {
    patch(Document.prototype, name, (doc, args, native) => {
      const result = native(...args);
      listen();
      return result;
    });
  }

  listen();
  document.querySelectorAll('video, audio').forEach(adjust);
})();

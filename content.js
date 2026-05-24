(() => {
  const shared = globalThis.WaifuGatekeeperShared;

  if (!shared) {
    return;
  }

  if (globalThis.__waifuGatekeeperContentLoaded) {
    return;
  }

  globalThis.__waifuGatekeeperContentLoaded = true;

  const DEFAULT_MEDIA = Object.freeze({
    walk: chrome.runtime.getURL('assets/neko1.webm'),
    sleep: chrome.runtime.getURL('assets/neko2.webm'),
  });

  const SCROLL_KEYS = new Set([
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
    'ArrowUp',
    'End',
    'Home',
    'PageDown',
    'PageUp',
    ' ',
  ]);

  const state = {
    activeBlockedUntil: 0,
    catIsActive: false,
    countdownTimerId: 0,
    currentSiteEnabled: false,
    elapsedSeconds: 0,
    matchedDomain: '',
    scrollLock: null,
    settings: shared.DEFAULT_SETTINGS,
    trackerId: 0,
    trackerRunning: false,
  };

  preloadDefaultMedia();
  installListeners();
  void loadSettingsAndApply();

  function preloadDefaultMedia() {
    [DEFAULT_MEDIA.walk, DEFAULT_MEDIA.sleep].forEach((source) => {
      const video = document.createElement('video');
      video.src = source;
      video.preload = 'auto';
      video.muted = true;
    });
  }

  function installListeners() {
    chrome.storage.onChanged.addListener((_changes, areaName) => {
      if (areaName === 'local') {
        void loadSettingsAndApply();
      }
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        state.elapsedSeconds = 0;
      }
    });

    chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (message.type !== 'GET_CAT_STATUS') {
        return;
      }

      sendResponse({
        blockedUntil: state.activeBlockedUntil,
        catIsActive: state.catIsActive,
        hostname: location.hostname,
        isTracked: state.currentSiteEnabled,
        matchedDomain: state.matchedDomain,
        trackerRunning: state.trackerRunning,
      });
    });
  }

  function storageGet(defaults) {
    return new Promise((resolve) => {
      chrome.storage.local.get(defaults, (result) => {
        if (chrome.runtime.lastError) {
          console.warn(chrome.runtime.lastError.message);
          resolve(defaults || {});
          return;
        }

        resolve(result || {});
      });
    });
  }

  function storageSet(items) {
    return new Promise((resolve) => {
      chrome.storage.local.set(items, () => {
        if (chrome.runtime.lastError) {
          console.warn(chrome.runtime.lastError.message);
        }

        resolve();
      });
    });
  }

  async function loadSettingsAndApply() {
    const storedSettings = await storageGet(shared.DEFAULT_SETTINGS);
    state.settings = shared.normalizeSettings(storedSettings);
    await applyTrackingState();
  }

  async function applyTrackingState() {
    state.matchedDomain = shared.findTrackedDomain(
      location.hostname,
      state.settings.domains
    );
    state.currentSiteEnabled = Boolean(state.matchedDomain);

    if (!state.currentSiteEnabled) {
      stopTracker();
      state.activeBlockedUntil = 0;
      hideGatekeeper({ animated: false, restartTracking: false });
      return;
    }

    const blockedUntil = await getActiveBlockedUntil(state.matchedDomain);

    if (blockedUntil > Date.now()) {
      stopTracker();
      showGatekeeper(blockedUntil);
      return;
    }

    state.activeBlockedUntil = 0;

    if (!state.catIsActive) {
      startTracking();
    }
  }

  async function getBlocksByDomain() {
    const stored = await storageGet({ [shared.BLOCKS_STORAGE_KEY]: {} });
    const blocks = stored[shared.BLOCKS_STORAGE_KEY];

    if (!blocks || typeof blocks !== 'object' || Array.isArray(blocks)) {
      return {};
    }

    return Object.fromEntries(
      Object.entries(blocks).filter(([_domain, blockedUntil]) =>
        Number.isFinite(blockedUntil)
      )
    );
  }

  async function getActiveBlockedUntil(domain) {
    const blocks = await getBlocksByDomain();
    const blockedUntil = Number(blocks[domain] || 0);

    if (!blockedUntil) {
      return 0;
    }

    if (blockedUntil <= Date.now()) {
      delete blocks[domain];
      await storageSet({ [shared.BLOCKS_STORAGE_KEY]: blocks });
      return 0;
    }

    return blockedUntil;
  }

  async function setBlockedUntil(domain, blockedUntil) {
    if (!domain) {
      return;
    }

    const blocks = await getBlocksByDomain();
    blocks[domain] = blockedUntil;
    await storageSet({ [shared.BLOCKS_STORAGE_KEY]: blocks });
  }

  async function clearBlockedUntil(domain) {
    if (!domain) {
      return;
    }

    const blocks = await getBlocksByDomain();
    delete blocks[domain];
    await storageSet({ [shared.BLOCKS_STORAGE_KEY]: blocks });
  }

  function startTracking() {
    stopTracker();

    state.elapsedSeconds = 0;
    state.trackerRunning = true;
    state.trackerId = setInterval(() => {
      if (
        document.hidden ||
        !document.hasFocus() ||
        state.catIsActive ||
        !state.currentSiteEnabled
      ) {
        return;
      }

      state.elapsedSeconds += 1;

      if (state.elapsedSeconds < state.settings.usageLimit * 60) {
        return;
      }

      const blockedUntil = Date.now() + state.settings.breakTime * 60 * 1000;

      stopTracker();
      state.activeBlockedUntil = blockedUntil;
      void setBlockedUntil(state.matchedDomain, blockedUntil);
      showGatekeeper(blockedUntil);
    }, 1000);
  }

  function stopTracker() {
    if (state.trackerId) {
      clearInterval(state.trackerId);
      state.trackerId = 0;
    }

    state.trackerRunning = false;
  }

  function showGatekeeper(blockedUntil) {
    hideGatekeeper({ animated: false, restartTracking: false });

    state.catIsActive = true;
    state.activeBlockedUntil = blockedUntil;

    const overlay = document.createElement('div');
    overlay.id = shared.OVERLAY_ID;
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('role', 'dialog');
    overlay.tabIndex = -1;

    appendGatekeeperMedia(overlay);
    overlay.appendChild(createCountdown());
    mountOverlay(overlay);

    const timeNode = overlay.querySelector('.time');
    startCountdown(timeNode, blockedUntil);
  }

  function hideGatekeeper({ restartTracking = false, animated = true } = {}) {
    const overlay = document.getElementById(shared.OVERLAY_ID);

    state.catIsActive = false;
    stopCountdown();

    const cleanup = () => {
      overlay?.remove();
      unlockPage();

      if (restartTracking && state.currentSiteEnabled) {
        startTracking();
      }
    };

    if (!overlay || !animated) {
      cleanup();
      return;
    }

    overlay.style.transition = 'opacity 0.45s ease';
    overlay.style.opacity = '0';
    setTimeout(cleanup, 450);
  }

  function createCountdown() {
    const countdown = document.createElement('div');
    const label = document.createElement('span');
    const time = document.createElement('span');

    countdown.id = shared.COUNTDOWN_ID;
    label.className = 'label';
    time.className = 'time';
    label.textContent = state.settings.gatekeeperUrl
      ? 'Nghỉ một chút'
      : 'Nghỉ một chút, mèo đang canh cửa';

    countdown.append(label, time);
    return countdown;
  }

  function startCountdown(timeNode, blockedUntil) {
    stopCountdown();

    const tick = () => {
      const secondsLeft = Math.max(
        0,
        Math.ceil((blockedUntil - Date.now()) / 1000)
      );
      const minutes = Math.floor(secondsLeft / 60);
      const seconds = secondsLeft % 60;

      timeNode.textContent = `${minutes}:${String(seconds).padStart(2, '0')}`;

      if (secondsLeft <= 0) {
        void finishBreak();
        return;
      }

      state.countdownTimerId = setTimeout(tick, 1000);
    };

    tick();
  }

  function stopCountdown() {
    if (state.countdownTimerId) {
      clearTimeout(state.countdownTimerId);
      state.countdownTimerId = 0;
    }
  }

  async function finishBreak() {
    const domain = state.matchedDomain;

    stopCountdown();
    state.activeBlockedUntil = 0;
    await clearBlockedUntil(domain);
    hideGatekeeper({ animated: true, restartTracking: true });
  }

  function appendGatekeeperMedia(overlay) {
    const source = state.settings.gatekeeperUrl;

    if (!source) {
      appendDefaultCatMedia(overlay);
      return;
    }

    const mediaNode = shared.isVideoSource(source)
      ? createCustomVideo(source)
      : createCustomImage(source);

    mediaNode.addEventListener(
      'error',
      () => {
        mediaNode.remove();
        appendDefaultCatMedia(overlay);
      },
      { once: true }
    );

    overlay.appendChild(mediaNode);
    pauseBackgroundVideos(new Set([mediaNode]));
  }

  function createCustomImage(source) {
    const image = document.createElement('img');
    image.alt = '';
    image.decoding = 'async';
    image.src = source;
    image.addEventListener('animationend', () => {
      image.classList.add('sleeping');
    });
    return image;
  }

  function createCustomVideo(source) {
    const video = document.createElement('video');
    video.autoplay = true;
    video.muted = true;
    video.playsInline = true;
    video.src = source;
    video.addEventListener('ended', () => {
      video.loop = true;
      video.classList.add('sleeping');
      video.play().catch(() => {});
    });
    return video;
  }

  function appendDefaultCatMedia(overlay) {
    const walkVideo = document.createElement('video');
    walkVideo.autoplay = true;
    walkVideo.muted = true;
    walkVideo.playsInline = true;
    walkVideo.src = DEFAULT_MEDIA.walk;

    const sleepVideo = document.createElement('video');
    sleepVideo.loop = true;
    sleepVideo.muted = true;
    sleepVideo.playsInline = true;
    sleepVideo.src = DEFAULT_MEDIA.sleep;
    sleepVideo.style.display = 'none';

    overlay.append(walkVideo, sleepVideo);
    pauseBackgroundVideos(new Set([walkVideo, sleepVideo]));

    walkVideo.addEventListener('ended', () => {
      walkVideo.style.display = 'none';
      sleepVideo.style.display = 'block';
      sleepVideo.classList.add('sleeping');
      sleepVideo.play().catch(() => {});
    });
  }

  function pauseBackgroundVideos(allowedVideos) {
    document.querySelectorAll('video').forEach((videoNode) => {
      if (!allowedVideos.has(videoNode)) {
        videoNode.pause();
      }
    });
  }

  function mountOverlay(overlay) {
    const mountTarget = document.body || document.documentElement;
    mountTarget.appendChild(overlay);
    lockPage();
    overlay.focus({ preventScroll: true });
  }

  function lockPage() {
    if (state.scrollLock) {
      return;
    }

    state.scrollLock = {
      bodyOverflow: document.body?.style.overflow || '',
      bodyOverscroll: document.body?.style.overscrollBehavior || '',
      htmlOverflow: document.documentElement.style.overflow,
      htmlOverscroll: document.documentElement.style.overscrollBehavior,
    };

    document.documentElement.style.overflow = 'hidden';
    document.documentElement.style.overscrollBehavior = 'none';

    if (document.body) {
      document.body.style.overflow = 'hidden';
      document.body.style.overscrollBehavior = 'none';
    }

    document.addEventListener('wheel', preventScroll, {
      capture: true,
      passive: false,
    });
    document.addEventListener('touchmove', preventScroll, {
      capture: true,
      passive: false,
    });
    document.addEventListener('keydown', preventScrollKeys, true);
  }

  function unlockPage() {
    if (!state.scrollLock) {
      return;
    }

    document.documentElement.style.overflow = state.scrollLock.htmlOverflow;
    document.documentElement.style.overscrollBehavior =
      state.scrollLock.htmlOverscroll;

    if (document.body) {
      document.body.style.overflow = state.scrollLock.bodyOverflow;
      document.body.style.overscrollBehavior = state.scrollLock.bodyOverscroll;
    }

    document.removeEventListener('wheel', preventScroll, true);
    document.removeEventListener('touchmove', preventScroll, true);
    document.removeEventListener('keydown', preventScrollKeys, true);
    state.scrollLock = null;
  }

  function preventScroll(event) {
    event.preventDefault();
  }

  function preventScrollKeys(event) {
    if (SCROLL_KEYS.has(event.key)) {
      event.preventDefault();
    }
  }
})();

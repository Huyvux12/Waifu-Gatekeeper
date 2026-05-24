(() => {
  const shared = globalThis.WaifuGatekeeperShared;
  const usageLimitInput = document.getElementById('usageLimit');
  const breakTimeInput = document.getElementById('breakTime');
  const domainsInput = document.getElementById('domains');
  const gatekeeperUrlInput = document.getElementById('gatekeeperUrl');
  const gatekeeperFileInput = document.getElementById('gatekeeperFile');
  const gatekeeperPreview = document.getElementById('gatekeeperPreview');
  const gatekeeperPreviewImg = document.getElementById('gatekeeperPreviewImg');
  const gatekeeperPreviewVideo = document.getElementById(
    'gatekeeperPreviewVideo'
  );
  const gatekeeperAssetLabel = document.getElementById('gatekeeperAssetLabel');
  const resetGatekeeperBtn = document.getElementById('resetGatekeeperBtn');
  const saveBtn = document.getElementById('saveBtn');
  const savedMsg = document.getElementById('savedMsg');
  const pageStatus = document.getElementById('pageStatus');

  let gatekeeperSource = '';

  gatekeeperUrlInput.addEventListener('input', () => {
    gatekeeperSource = gatekeeperUrlInput.value;
    gatekeeperFileInput.value = '';
    gatekeeperAssetLabel.textContent = '';
    updateGatekeeperPreview(gatekeeperSource);
  });

  gatekeeperFileInput.addEventListener('change', () => {
    const [file] = gatekeeperFileInput.files;

    if (!file) {
      return;
    }

    if (!/^image\/|^video\//.test(file.type)) {
      resetRejectedFileSelection();
      showMessage('Chỉ hỗ trợ ảnh hoặc video.', true);
      return;
    }

    if (file.size > shared.LIMITS.embeddedAssetBytes) {
      resetRejectedFileSelection();
      showMessage('Tệp cục bộ tối đa 4 MB.', true);
      return;
    }

    const reader = new FileReader();
    reader.addEventListener('load', () => {
      const source = String(reader.result || '');

      if (!shared.normalizeGatekeeperUrl(source)) {
        resetRejectedFileSelection();
        showMessage('Định dạng tệp chưa hỗ trợ.', true);
        return;
      }

      gatekeeperSource = source;
      gatekeeperUrlInput.value = '';
      gatekeeperAssetLabel.textContent = `Đang dùng tệp: ${file.name}`;
      updateGatekeeperPreview(gatekeeperSource);
    });
    reader.readAsDataURL(file);
  });

  resetGatekeeperBtn.addEventListener('click', () => {
    gatekeeperSource = '';
    gatekeeperUrlInput.value = '';
    gatekeeperFileInput.value = '';
    gatekeeperAssetLabel.textContent = '';
    updateGatekeeperPreview('');
  });

  saveBtn.addEventListener('click', async () => {
    const normalizedSettings = buildSettingsFromForm();

    setFormValues(normalizedSettings);
    await storageSet(normalizedSettings);
    showMessage('Đã lưu', false);
    await refreshCurrentPageStatus();
  });

  void boot();

  async function boot() {
    const storedSettings = await storageGet(shared.DEFAULT_SETTINGS);
    setFormValues(shared.normalizeSettings(storedSettings));
    await refreshCurrentPageStatus();
  }

  function storageGet(defaults) {
    return new Promise((resolve) => {
      chrome.storage.local.get(defaults, (result) => {
        if (chrome.runtime.lastError) {
          showMessage(chrome.runtime.lastError.message, true);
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
          showMessage(chrome.runtime.lastError.message, true);
        }

        resolve();
      });
    });
  }

  function resetRejectedFileSelection() {
    gatekeeperFileInput.value = '';
    gatekeeperSource = gatekeeperUrlInput.value;
    updateGatekeeperPreview(gatekeeperSource);
  }

  function setFormValues(settings) {
    gatekeeperSource = settings.gatekeeperUrl;
    usageLimitInput.value = settings.usageLimit;
    breakTimeInput.value = settings.breakTime;
    domainsInput.value = settings.domains.join('\n');
    gatekeeperUrlInput.value = settings.gatekeeperUrl.startsWith('data:')
      ? ''
      : settings.gatekeeperUrl;
    gatekeeperAssetLabel.textContent = settings.gatekeeperUrl.startsWith('data:')
      ? 'Đang dùng tệp cục bộ đã lưu'
      : '';
    updateGatekeeperPreview(settings.gatekeeperUrl);
  }

  function buildSettingsFromForm() {
    return shared.normalizeSettings({
      usageLimit: usageLimitInput.value,
      breakTime: breakTimeInput.value,
      domains: domainsInput.value,
      gatekeeperUrl: gatekeeperSource || gatekeeperUrlInput.value,
    });
  }

  function updateGatekeeperPreview(source) {
    const normalized = shared.normalizeGatekeeperUrl(source);
    const isVideo = shared.isVideoSource(normalized);

    gatekeeperPreviewImg.removeAttribute('src');
    gatekeeperPreviewVideo.removeAttribute('src');
    gatekeeperPreviewImg.style.display = 'none';
    gatekeeperPreviewVideo.style.display = 'none';

    if (!normalized) {
      gatekeeperPreview.style.display = 'none';
      resetGatekeeperBtn.style.display = 'none';
      return;
    }

    if (isVideo) {
      gatekeeperPreviewVideo.src = normalized;
      gatekeeperPreviewVideo.style.display = 'block';
    } else {
      gatekeeperPreviewImg.src = normalized;
      gatekeeperPreviewImg.style.display = 'block';
    }

    gatekeeperPreview.style.display = 'flex';
    resetGatekeeperBtn.style.display = 'block';
  }

  gatekeeperPreviewImg.addEventListener('error', () => {
    gatekeeperPreview.style.display = 'none';
    showMessage('Không tải được ảnh xem trước.', true);
  });

  gatekeeperPreviewVideo.addEventListener('error', () => {
    gatekeeperPreview.style.display = 'none';
    showMessage('Không tải được video xem trước.', true);
  });

  async function refreshCurrentPageStatus() {
    const tab = await getActiveTab();

    if (!tab?.id) {
      setPageStatus(
        'Không đọc được trang hiện tại. Chrome/Edge không cho extension chạy trên trang nội bộ.'
      );
      return;
    }

    const response = await getPageStatus(tab.id);

    if (response) {
      renderPageStatus(response);
      return;
    }

    const injected = await injectContentScript(tab);

    if (!injected) {
      setPageStatus(
        'Trang hiện tại chưa cho extension chạy. Hãy kiểm tra Site access hoặc reload tab.'
      );
      return;
    }

    const injectedResponse = await getPageStatus(tab.id);

    if (injectedResponse) {
      renderPageStatus(injectedResponse);
      return;
    }

    setPageStatus(
      'Đã thử inject lại nhưng trang vẫn chưa trả lời. Hãy reload tab rồi mở popup lại.'
    );
  }

  function getPageStatus(tabId) {
    return new Promise((resolve) => {
      chrome.tabs.sendMessage(tabId, { type: 'GET_CAT_STATUS' }, (response) => {
        if (chrome.runtime.lastError || !response) {
          resolve(null);
          return;
        }

        resolve(response);
      });
    });
  }

  async function injectContentScript(tab) {
    if (!isInjectableUrl(tab.url) || !chrome.scripting) {
      return false;
    }

    try {
      await chrome.scripting.insertCSS({
        target: { tabId: tab.id },
        files: ['content.css'],
      });
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['shared.js', 'content.js'],
      });
      return true;
    } catch (_error) {
      return false;
    }
  }

  function isInjectableUrl(url) {
    try {
      const parsed = new URL(url || '');
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch (_error) {
      return false;
    }
  }

  function renderPageStatus(response) {
    if (!response.isTracked) {
      setPageStatus(
        `${response.hostname} chưa nằm trong danh sách domain mục tiêu.`
      );
      return;
    }

    if (response.catIsActive) {
      const secondsLeft = Math.max(
        0,
        Math.ceil((response.blockedUntil - Date.now()) / 1000)
      );
      const minutesLeft = Math.ceil(secondsLeft / 60);
      setPageStatus(
        `${response.hostname} đang bị khóa nghỉ. Còn khoảng ${minutesLeft} phút.`
      );
      return;
    }

    setPageStatus(
      `${response.hostname} đang được theo dõi qua ${response.matchedDomain}.`
    );
  }

  function getActiveTab() {
    return new Promise((resolve) => {
      if (!chrome.tabs?.query) {
        resolve(null);
        return;
      }

      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (chrome.runtime.lastError || !tabs[0]?.id) {
          resolve(null);
          return;
        }

        resolve(tabs[0]);
      });
    });
  }

  function setPageStatus(message) {
    pageStatus.textContent = message;
  }

  function showMessage(message, isError) {
    savedMsg.textContent = message;
    savedMsg.classList.toggle('error', isError);
    savedMsg.style.display = 'block';
    clearTimeout(showMessage.timerId);
    showMessage.timerId = setTimeout(() => {
      savedMsg.style.display = 'none';
      savedMsg.classList.remove('error');
    }, isError ? 3200 : 1800);
  }
})();

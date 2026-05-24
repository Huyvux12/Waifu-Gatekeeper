(function attachShared(root, factory) {
  const shared = factory();

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = shared;
  }

  root.WaifuGatekeeperShared = shared;
})(typeof globalThis !== 'undefined' ? globalThis : this, () => {
  const OVERLAY_ID = 'waifu-gatekeeper-overlay';
  const COUNTDOWN_ID = 'waifu-gatekeeper-countdown';
  const BLOCKS_STORAGE_KEY = 'waifuGatekeeperBlockedUntilByDomain';
  const SETTINGS_KEYS = Object.freeze([
    'usageLimit',
    'breakTime',
    'domains',
    'gatekeeperUrl',
  ]);

  const LIMITS = Object.freeze({
    usageLimit: Object.freeze({ min: 1, max: 480 }),
    breakTime: Object.freeze({ min: 5, max: 480 }),
    embeddedAssetBytes: 4 * 1024 * 1024,
  });

  const DEFAULT_SETTINGS = Object.freeze({
    usageLimit: 5,
    breakTime: 5,
    domains: Object.freeze([
      'facebook.com',
      'instagram.com',
      'tiktok.com',
      'x.com',
      'twitter.com',
    ]),
    gatekeeperUrl: '',
  });

  const DATA_MEDIA_TYPES = Object.freeze([
    'image/avif',
    'image/gif',
    'image/jpeg',
    'image/png',
    'image/webp',
    'video/mp4',
    'video/ogg',
    'video/webm',
  ]);

  const VIDEO_FILE_PATTERN = /\.(webm|mp4|ogg)(\?.*)?$/i;

  function clampNumber(value, min, max, fallback) {
    const parsedValue = Number.parseInt(value, 10);

    if (Number.isNaN(parsedValue)) {
      return fallback;
    }

    return Math.min(Math.max(parsedValue, min), max);
  }

  function normalizeDomainEntry(entry) {
    if (typeof entry !== 'string') {
      return '';
    }

    let value = entry.trim().toLowerCase();

    if (!value) {
      return '';
    }

    value = value.replace(/^[*.]+/, '');

    if (!value) {
      return '';
    }

    try {
      const url = new URL(value.includes('://') ? value : `https://${value}`);
      value = url.hostname.toLowerCase();
    } catch (_error) {
      value = value.split(/[/?#]/, 1)[0].trim().toLowerCase();
      value = value.replace(/:\d+$/, '');
    }

    value = value.replace(/^[*.]+/, '');
    value = value.replace(/^www\./, '');
    value = value.replace(/\.+$/, '');

    if (!value || !value.includes('.') || !/^[a-z0-9.-]+$/.test(value)) {
      return '';
    }

    return value;
  }

  function normalizeDomainList(domains) {
    const inputList = Array.isArray(domains)
      ? domains
      : typeof domains === 'string'
        ? domains.split(/[\n,]+/)
        : [];
    const uniqueDomains = [];
    const seenDomains = new Set();

    inputList.forEach((domain) => {
      const normalizedDomain = normalizeDomainEntry(domain);

      if (!normalizedDomain || seenDomains.has(normalizedDomain)) {
        return;
      }

      seenDomains.add(normalizedDomain);
      uniqueDomains.push(normalizedDomain);
    });

    return uniqueDomains;
  }

  function hostnameMatchesDomain(hostname, domain) {
    const normalizedHostname = normalizeDomainEntry(hostname);
    const normalizedDomain = normalizeDomainEntry(domain);

    if (!normalizedHostname || !normalizedDomain) {
      return false;
    }

    return (
      normalizedHostname === normalizedDomain ||
      normalizedHostname.endsWith(`.${normalizedDomain}`)
    );
  }

  function isTrackedHostname(hostname, domains) {
    return normalizeDomainList(domains).some((domain) =>
      hostnameMatchesDomain(hostname, domain)
    );
  }

  function findTrackedDomain(hostname, domains) {
    return (
      normalizeDomainList(domains).find((domain) =>
        hostnameMatchesDomain(hostname, domain)
      ) || ''
    );
  }

  function getDataUrlMediaType(value) {
    const match = /^data:([^;,]+);base64,/i.exec(value);
    return match ? match[1].toLowerCase() : '';
  }

  function isAllowedDataMediaUrl(value) {
    const mediaType = getDataUrlMediaType(value);
    return Boolean(mediaType && DATA_MEDIA_TYPES.includes(mediaType));
  }

  function normalizeGatekeeperUrl(url) {
    if (typeof url !== 'string') {
      return '';
    }

    const trimmed = url.trim();

    if (!trimmed) {
      return '';
    }

    if (isAllowedDataMediaUrl(trimmed)) {
      return trimmed;
    }

    try {
      const parsed = new URL(trimmed);

      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return '';
      }

      return trimmed;
    } catch (_error) {
      return '';
    }
  }

  function isVideoSource(url) {
    const normalizedUrl = normalizeGatekeeperUrl(url);

    if (!normalizedUrl) {
      return false;
    }

    return (
      getDataUrlMediaType(normalizedUrl).startsWith('video/') ||
      VIDEO_FILE_PATTERN.test(normalizedUrl)
    );
  }

  function normalizeSettings(settings) {
    const safeSettings = settings && typeof settings === 'object' ? settings : {};
    const normalizedDomains = normalizeDomainList(safeSettings.domains);

    return {
      usageLimit: clampNumber(
        safeSettings.usageLimit,
        LIMITS.usageLimit.min,
        LIMITS.usageLimit.max,
        DEFAULT_SETTINGS.usageLimit
      ),
      breakTime: clampNumber(
        safeSettings.breakTime,
        LIMITS.breakTime.min,
        LIMITS.breakTime.max,
        DEFAULT_SETTINGS.breakTime
      ),
      domains: normalizedDomains.length
        ? normalizedDomains
        : [...DEFAULT_SETTINGS.domains],
      gatekeeperUrl: normalizeGatekeeperUrl(safeSettings.gatekeeperUrl),
    };
  }

  return {
    BLOCKS_STORAGE_KEY,
    COUNTDOWN_ID,
    DEFAULT_SETTINGS,
    LIMITS,
    OVERLAY_ID,
    SETTINGS_KEYS,
    clampNumber,
    findTrackedDomain,
    hostnameMatchesDomain,
    isAllowedDataMediaUrl,
    isTrackedHostname,
    isVideoSource,
    normalizeDomainEntry,
    normalizeDomainList,
    normalizeGatekeeperUrl,
    normalizeSettings,
  };
});

// ==UserScript==
// @name         Threads Plugin
// @name:zh-TW   Threads Plugin
// @name:en      Threads Plugin
// @namespace    https://github.com/Jwander0820
// @version      5.5.2
// @description  Download images and videos from Threads posts, select media in batches, copy post text, and copy links with tracking parameters removed.
// @description:zh-TW 為 Threads 貼文提供圖片與影片下載、批次資源選擇、貼文文字複製，以及去除追蹤碼的連結複製功能。
// @description:en Download images and videos from Threads posts, select media in batches, copy post text, and copy links with tracking parameters removed.
// @author       Jwander
// @license      MIT
// @homepageURL  https://github.com/Jwander0820/threads-plugin
// @supportURL   https://github.com/Jwander0820/threads-plugin/issues
// @icon         https://raw.githubusercontent.com/Jwander0820/threads-plugin/main/extension/icons/icon-128.png
// @icon64       https://raw.githubusercontent.com/Jwander0820/threads-plugin/main/extension/icons/icon-128.png
// @updateURL    https://update.greasyfork.org/scripts/584182/Threads%20Plugin.user.js
// @downloadURL  https://update.greasyfork.org/scripts/584182/Threads%20Plugin.user.js
// @match        https://www.threads.com/*
// @match        https://threads.com/*
// @match        https://www.threads.net/*
// @match        https://threads.net/*
// @grant        GM_addStyle
// @grant        GM_download
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @grant        GM_unregisterMenuCommand
// @grant        GM_setClipboard
// @grant        unsafeWindow
// @connect      threads.com
// @connect      www.threads.com
// @connect      threads.net
// @connect      www.threads.net
// @connect      instagram.com
// @connect      *.instagram.com
// @connect      cdninstagram.com
// @connect      *.cdninstagram.com
// @connect      fbcdn.net
// @connect      *.fbcdn.net
// @run-at       document-start
// ==/UserScript==

// GENERATED FILE. DO NOT EDIT DIRECTLY.
// Source files are under /src.
'use strict';
(() => {
  // src/shared/i18n.js
  var DEFAULT_LOCALE = "en";
  var TRADITIONAL_CHINESE_LOCALE = "zh-TW";
  var AUTO_LOCALE_PREFERENCE = "auto";
  var LOCALE_PREFERENCES = Object.freeze([
    AUTO_LOCALE_PREFERENCE,
    DEFAULT_LOCALE,
    TRADITIONAL_CHINESE_LOCALE
  ]);
  var TRADITIONAL_CHINESE_TAG = /^zh-(?:tw|hant|hk|mo)(?:-|$)/i;
  var WELL_FORMED_LANGUAGE_TAG = /^[A-Za-z]{2,8}(?:-[A-Za-z0-9]{1,8})*$/;
  function getFirstValidLanguageTag(languagePreferences) {
    const preferences = Array.isArray(languagePreferences) ? languagePreferences : [languagePreferences];
    let length;
    try {
      length = preferences.length;
    } catch {
      return "";
    }
    for (let index = 0; index < length; index += 1) {
      let tag;
      try {
        tag = String(preferences[index] ?? "").trim();
      } catch {
        continue;
      }
      if (WELL_FORMED_LANGUAGE_TAG.test(tag)) return tag;
    }
    return "";
  }
  function resolvePreferredLocale(languagePreferences) {
    const first = getFirstValidLanguageTag(languagePreferences);
    return first && TRADITIONAL_CHINESE_TAG.test(first) ? TRADITIONAL_CHINESE_LOCALE : DEFAULT_LOCALE;
  }
  function normalizeLocalePreference(value) {
    return LOCALE_PREFERENCES.includes(value) ? value : AUTO_LOCALE_PREFERENCE;
  }
  function createMessageFormatter({ locale = DEFAULT_LOCALE, catalogs }) {
    if (!catalogs || typeof catalogs !== "object") {
      throw new TypeError("message catalogs are required");
    }
    const selected = catalogs[locale] || catalogs[DEFAULT_LOCALE] || Object.freeze({});
    const fallback = catalogs[DEFAULT_LOCALE] || Object.freeze({});
    return Object.freeze(function message(key, substitutions = {}) {
      const template = selected[key] || fallback[key];
      if (typeof template !== "string" || !template) return `[missing:${key}]`;
      return template.replace(
        /\{([A-Za-z][A-Za-z0-9_]*)\}/g,
        (match, name) => Object.prototype.hasOwnProperty.call(substitutions, name) ? String(substitutions[name]) : match
      );
    });
  }

  // src/shared/options.js
  var DEFAULT_OPTIONS = Object.freeze({
    enableCopyOriginalLink: true,
    enableCopyPostText: true,
    enableBatchMediaDownload: true,
    enablePerMediaDownload: true,
    languagePreference: "auto",
    hoverScanIntervalMs: 160,
    layoutRefreshIntervalMs: 260,
    backgroundScanIntervalMs: 5e3,
    ignoreHorizontalOnlyScroll: true
  });
  function normalizeNumber(value, fallback, min, max) {
    const number = Number(value);
    if (!Number.isFinite(number)) return fallback;
    return Math.min(max, Math.max(min, Math.round(number)));
  }
  function normalizeOptions(value) {
    let stored = value;
    if (typeof stored === "string") {
      try {
        stored = JSON.parse(stored);
      } catch {
        stored = {};
      }
    }
    if (!stored || typeof stored !== "object") stored = {};
    const enableBatchMediaDownload = typeof stored.enableBatchMediaDownload === "boolean" ? stored.enableBatchMediaDownload : stored.enablePostMediaPicker !== false;
    return Object.freeze({
      enableCopyOriginalLink: stored.enableCopyOriginalLink !== false,
      enableCopyPostText: stored.enableCopyPostText !== false,
      enableBatchMediaDownload,
      enablePerMediaDownload: stored.enablePerMediaDownload !== false,
      languagePreference: normalizeLocalePreference(stored.languagePreference),
      hoverScanIntervalMs: normalizeNumber(stored.hoverScanIntervalMs, DEFAULT_OPTIONS.hoverScanIntervalMs, 0, 2e3),
      layoutRefreshIntervalMs: normalizeNumber(stored.layoutRefreshIntervalMs, DEFAULT_OPTIONS.layoutRefreshIntervalMs, 0, 5e3),
      backgroundScanIntervalMs: normalizeNumber(stored.backgroundScanIntervalMs, DEFAULT_OPTIONS.backgroundScanIntervalMs, 3e3, 6e4),
      ignoreHorizontalOnlyScroll: stored.ignoreHorizontalOnlyScroll !== false
    });
  }

  // src/shared/media-policy.js
  var MEDIA_HOST_EXACT_ALLOWLIST = /* @__PURE__ */ new Set([
    "threads.com",
    "www.threads.com",
    "threads.net",
    "www.threads.net"
  ]);
  var MEDIA_HOST_SUFFIX_ALLOWLIST = Object.freeze([
    "instagram.com",
    "cdninstagram.com",
    "fbcdn.net"
  ]);
  var IMAGE_EXTENSIONS = /* @__PURE__ */ new Set(["jpg", "jpeg", "png", "webp", "avif", "gif", "heic", "heif"]);
  var VIDEO_EXTENSIONS = /* @__PURE__ */ new Set(["mp4", "m4v", "mov", "webm"]);
  var MEDIA_URL_MAX_LENGTH = 8192;
  function sanitizeMediaFilenamePart(value) {
    const cleaned = String(value || "unknown").replace(/^@/, "").replace(/[\\/:*?\x22<>|\s\x00-\x1f]+/g, "_");
    return cleaned || "unknown";
  }
  function defaultBaseUrl() {
    return globalThis.location?.href || "https://www.threads.com/";
  }
  function normalizeUrl(rawUrl, baseUrl = defaultBaseUrl()) {
    if (!rawUrl || typeof rawUrl !== "string" || rawUrl.length > MEDIA_URL_MAX_LENGTH) return null;
    let url = rawUrl.trim().replace(/\\u0026/gi, "&").replace(/\\\//g, "/").replace(/&amp;/gi, "&").replace(/[),.;\]}]+$/g, "");
    if (url.length > MEDIA_URL_MAX_LENGTH || !/^https?:\/\//i.test(url)) return null;
    try {
      const normalized = new URL(url, baseUrl).href;
      return normalized.length <= MEDIA_URL_MAX_LENGTH ? normalized : null;
    } catch {
      return null;
    }
  }
  function hostnameMatchesSuffix(hostname, suffix) {
    const normalizedHostname = String(hostname || "").toLowerCase().replace(/\.$/, "");
    const normalizedSuffix = String(suffix || "").toLowerCase().replace(/\.$/, "");
    return normalizedHostname === normalizedSuffix || normalizedHostname.endsWith(`.${normalizedSuffix}`);
  }
  function isAllowedMediaHostname(hostname) {
    const normalizedHostname = String(hostname || "").toLowerCase();
    if (!normalizedHostname || normalizedHostname.endsWith(".")) return false;
    if (MEDIA_HOST_EXACT_ALLOWLIST.has(normalizedHostname)) return true;
    return MEDIA_HOST_SUFFIX_ALLOWLIST.some(
      (suffix) => hostnameMatchesSuffix(normalizedHostname, suffix)
    );
  }
  function getMediaPathExtension(pathname) {
    let decodedPath = String(pathname || "");
    try {
      decodedPath = decodeURIComponent(decodedPath);
    } catch {
      return "";
    }
    const match = decodedPath.match(/\.([a-z0-9]+)$/i);
    return match ? match[1].toLowerCase() : "";
  }
  function validateMediaUrl(rawUrl, expectedType = null) {
    const normalized = normalizeUrl(rawUrl);
    if (!normalized) return { ok: false, reason: "invalid_url" };
    let parsed;
    try {
      parsed = new URL(normalized);
    } catch {
      return { ok: false, reason: "invalid_url" };
    }
    if (parsed.protocol !== "https:") return { ok: false, reason: "https_required" };
    if (parsed.username || parsed.password) return { ok: false, reason: "credentials_not_allowed" };
    if (parsed.port && parsed.port !== "443") return { ok: false, reason: "port_not_allowed" };
    if (!isAllowedMediaHostname(parsed.hostname)) return { ok: false, reason: "host_not_allowed" };
    const extension = getMediaPathExtension(parsed.pathname);
    const type = VIDEO_EXTENSIONS.has(extension) ? "video" : IMAGE_EXTENSIONS.has(extension) ? "image" : null;
    if (!type) return { ok: false, reason: "extension_not_allowed" };
    if (expectedType && type !== expectedType) return { ok: false, reason: "media_type_mismatch" };
    return {
      ok: true,
      url: parsed.href,
      type,
      extension,
      hostname: parsed.hostname.toLowerCase()
    };
  }
  function isImageUrl(url) {
    return validateMediaUrl(url, "image").ok;
  }
  function formatUtcTimestamp(dateLike, now = () => /* @__PURE__ */ new Date()) {
    const date = dateLike instanceof Date && !Number.isNaN(dateLike.getTime()) ? dateLike : now();
    const pad = (num) => String(num).padStart(2, "0");
    return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}-${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`;
  }
  function guessExtension(type, url, contentType) {
    const validated = validateMediaUrl(url, type);
    if (validated.ok) {
      if (validated.extension === "jpeg") return "jpg";
      if (type === "image" && ["heic", "heif"].includes(validated.extension) && /(?:^|_)dst-jpe?g(?:_|$)/i.test(new URL(validated.url).searchParams.get("stp") || "")) {
        return "jpg";
      }
      return validated.extension;
    }
    if (/mp4/i.test(contentType || "")) return "mp4";
    if (/webm/i.test(contentType || "")) return "webm";
    if (/png/i.test(contentType || "")) return "png";
    if (/webp/i.test(contentType || "")) return "webp";
    if (/avif/i.test(contentType || "")) return "avif";
    return type === "video" ? "mp4" : "jpg";
  }
  function buildMediaFilename({ type, url, contentType, postInfo, sequence, now }) {
    const safePostInfo = postInfo || {};
    const extension = guessExtension(type, url, contentType);
    const kind = type === "video" ? "video" : "photo";
    const timestamp = formatUtcTimestamp(safePostInfo.createdAt, now);
    const author = sanitizeMediaFilenamePart(safePostInfo.author);
    const postId = sanitizeMediaFilenamePart(safePostInfo.postId);
    const safeSequence = sanitizeMediaFilenamePart(sequence);
    return `${author}_${timestamp}_${postId}_${kind}_${safeSequence}.${extension}`;
  }

  // src/shared/route-media-state.js
  var NON_SEMANTIC_ROUTE_QUERY_KEYS = /* @__PURE__ */ new Set(["fbclid", "igsh", "igshid", "share", "xmt"]);
  var VOLATILE_MEDIA_QUERY_KEYS = /* @__PURE__ */ new Set(["bytestart", "byteend", "ccb", "edm", "efg", "oh", "oe", "stp"]);
  function buildMediaRouteKey(urlLike, fallbackBase = globalThis.location?.href || "https://www.threads.com/") {
    let parsed;
    try {
      parsed = new URL(String(urlLike || fallbackBase), fallbackBase);
    } catch {
      return "";
    }
    const semanticParams = Array.from(parsed.searchParams.entries()).filter(([key]) => {
      const normalizedKey = key.toLowerCase();
      return !normalizedKey.startsWith("utm_") && !NON_SEMANTIC_ROUTE_QUERY_KEYS.has(normalizedKey);
    }).sort(([aKey, aValue], [bKey, bValue]) => aKey.localeCompare(bKey) || aValue.localeCompare(bValue));
    const query = new URLSearchParams(semanticParams).toString();
    return `${parsed.origin}${parsed.pathname}${query ? `?${query}` : ""}`;
  }
  function transitionMediaRouteScope(currentScope, nextRouteKey) {
    if (!currentScope.routeKey) return { ...currentScope, routeKey: nextRouteKey, changed: false };
    if (currentScope.routeKey === nextRouteKey) return { ...currentScope, changed: false };
    return { routeKey: nextRouteKey, changed: true };
  }
  function getMetaVideoAssetId(parsed) {
    const efg = parsed.searchParams.get("efg");
    if (!efg || efg.length > 2048 || typeof atob !== "function") return "";
    try {
      const decoded = JSON.parse(atob(efg.replace(/-/g, "+").replace(/_/g, "/")));
      const assetId = String(decoded?.xpv_asset_id ?? "");
      return /^\d{3,32}$/.test(assetId) ? assetId : "";
    } catch {
      return "";
    }
  }
  var identityAliasCache = /* @__PURE__ */ new Map();
  var IDENTITY_ALIAS_CACHE_LIMIT = 512;
  function getMediaUrlIdentityAliases(url) {
    const key = typeof url === "string" ? url : "";
    if (key && identityAliasCache.has(key)) return identityAliasCache.get(key);
    const aliases = Object.freeze(computeMediaUrlIdentityAliases(url));
    if (key) {
      identityAliasCache.set(key, aliases);
      if (identityAliasCache.size > IDENTITY_ALIAS_CACHE_LIMIT) {
        identityAliasCache.delete(identityAliasCache.keys().next().value);
      }
    }
    return aliases;
  }
  function computeMediaUrlIdentityAliases(url) {
    const validated = validateMediaUrl(url);
    if (!validated.ok) return [];
    try {
      const parsed = new URL(validated.url);
      const aliases = [];
      const videoAssetId = validated.type === "video" ? getMetaVideoAssetId(parsed) : "";
      if (videoAssetId) aliases.push(`meta-video-asset:${videoAssetId}`);
      const cacheKey = parsed.searchParams.get("ig_cache_key");
      if (cacheKey) aliases.push(`ig:${cacheKey}`);
      const stableParams = Array.from(parsed.searchParams.entries()).filter(([key]) => key.toLowerCase() !== "ig_cache_key").filter(([key]) => !VOLATILE_MEDIA_QUERY_KEYS.has(key.toLowerCase())).filter(([key]) => !key.toLowerCase().startsWith("_nc_")).sort(([aKey, aValue], [bKey, bValue]) => aKey.localeCompare(bKey) || aValue.localeCompare(bValue));
      const canonicalQuery = new URLSearchParams(stableParams).toString();
      const canonicalUrl = `${parsed.protocol}//${parsed.hostname.toLowerCase()}${parsed.pathname}`;
      aliases.push(`url:${canonicalUrl}${canonicalQuery ? `?${canonicalQuery}` : ""}`);
      if (/(?:^|\.)(?:cdninstagram\.com|fbcdn\.net)$/.test(parsed.hostname) && /^\/v\/t\d+(?:\.\d+)*-\d+\/\d+_\d+_\d+_[a-z]+\.(?:jpg|jpeg|png|webp|heic|heif)$/i.test(parsed.pathname)) {
        aliases.push(`instagram-asset:${parsed.pathname}`);
      }
      return aliases;
    } catch {
      return [];
    }
  }
  function getMediaUrlIdentity(url) {
    return getMediaUrlIdentityAliases(url)[0] || "";
  }
  function areMediaUrlsEquivalent(firstUrl, secondUrl) {
    const firstAliases = new Set(getMediaUrlIdentityAliases(firstUrl));
    return firstAliases.size > 0 && getMediaUrlIdentityAliases(secondUrl).some((alias) => firstAliases.has(alias));
  }
  function mergeMediaUrlCache(currentUrls, nextUrl, limit = 32) {
    const safeLimit = Math.max(0, Math.floor(Number(limit) || 0));
    const validated = validateMediaUrl(nextUrl);
    if (!validated.ok) return Array.from(currentUrls || []).slice(0, safeLimit);
    return [
      validated.url,
      ...Array.from(currentUrls || []).filter((currentUrl) => !areMediaUrlsEquivalent(currentUrl, validated.url))
    ].slice(0, safeLimit);
  }

  // src/shared/post-model.js
  function normalizePostIdentity(value) {
    const identity = String(value || "");
    return /^[A-Za-z0-9_-]{1,80}$/.test(identity) ? identity : null;
  }
  function parsePostInfoFromUrl(url, baseUrl = globalThis.location?.href || "https://www.threads.com/") {
    if (typeof url !== "string" || !url.trim()) return null;
    try {
      const parsed = new URL(url, baseUrl);
      if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.port && parsed.port !== "443") {
        return null;
      }
      const match = parsed.pathname.match(/^\/@([^/]+)\/post\/([^/?#]+)\/?$/);
      if (!match) return null;
      if (!["threads.com", "www.threads.com", "threads.net", "www.threads.net"].includes(parsed.hostname.toLowerCase())) {
        return null;
      }
      const author = decodeURIComponent(match[1]);
      const postId = decodeURIComponent(match[2]);
      if (!/^[A-Za-z0-9._]{1,30}$/.test(author) || !normalizePostIdentity(postId) || postId.length < 5) {
        return null;
      }
      return {
        author,
        postId,
        postUrl: parsed.href
      };
    } catch {
      return null;
    }
  }
  function parseMediaViewerPostInfo(url, baseUrl = globalThis.location?.href || "https://www.threads.com/") {
    try {
      const parsed = new URL(String(url || ""), baseUrl);
      const match = parsed.pathname.match(/^(\/@[^/]+\/post\/[^/]+)\/media\/?$/);
      if (!match) return null;
      return parsePostInfoFromUrl(`${parsed.origin}${match[1]}`, baseUrl);
    } catch {
      return null;
    }
  }
  function buildPostRefetchUrl(postInfo, pageUrl = globalThis.location?.href || "https://www.threads.com/") {
    const author = String(postInfo?.author || "");
    const postId = normalizePostIdentity(postInfo?.postId);
    if (!postId || postId.length < 5 || !/^[A-Za-z0-9._]{1,30}$/.test(author)) return null;
    let origin;
    try {
      origin = new URL(pageUrl).origin;
    } catch {
      return null;
    }
    const url = `${origin}/@${author}/post/${postId}`;
    return parsePostInfoFromUrl(url, pageUrl)?.postId === postId ? url : null;
  }
  function extractInlineJsonScriptTexts(html, { maxScripts = 400, maxScriptLength = Infinity } = {}) {
    if (typeof html !== "string" || !html) return [];
    const texts = [];
    const pattern = /<script\b[^>]*\btype\s*=\s*["']application\/json["'][^>]*>([\s\S]*?)<\/script\s*>/gi;
    let match;
    while ((match = pattern.exec(html)) && texts.length < maxScripts) {
      const text = match[1];
      if (text && text.length <= maxScriptLength) texts.push(text);
    }
    return texts;
  }
  function isLikelyPostCode(value) {
    return typeof value === "string" && /^[A-Za-z0-9_-]{5,32}$/.test(value) && !/^\d+$/.test(value);
  }
  function getPostCodeFromObject(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    for (const key of ["permalink", "url", "share_url", "post_url"]) {
      const parsed = parsePostInfoFromUrl(value[key]);
      if (parsed?.postId) return parsed.postId;
    }
    const typeName = String(value.__typename || value.typename || value.type || "");
    const hasMediaShape = [
      "carousel_media",
      "image_versions",
      "image_versions2",
      "media",
      "playable_url",
      "video_url",
      "video_versions"
    ].some((key) => key in value);
    if (!hasMediaShape && !/(?:post|thread|media)/i.test(typeName)) return null;
    for (const key of ["code", "shortcode", "media_code", "post_code", "thread_code", "permalink_code"]) {
      if (isLikelyPostCode(value[key])) return value[key];
    }
    return null;
  }
  function pickBestStructuredMediaUrl(candidates, expectedType) {
    return Array.from(candidates || []).map((candidate) => {
      const rawUrl = typeof candidate === "string" ? candidate : candidate?.url || candidate?.src || candidate?.playable_url || "";
      return {
        validated: validateMediaUrl(rawUrl, expectedType),
        score: (Number(candidate?.width) || 0) * (Number(candidate?.height) || 0) * 1e3 + (Number(candidate?.bandwidth || candidate?.bitrate) || 0)
      };
    }).filter((candidate) => candidate.validated.ok).sort((a, b) => b.score - a.score)[0]?.validated.url || null;
  }
  function collectStructuredMediaUrls(value, inheritedPostCode = null) {
    const entries = [];
    const recordOwners = /* @__PURE__ */ new Map();
    const visited = /* @__PURE__ */ new WeakSet();
    let nextSlotGroup = 0;
    const addRecord = (type, rawUrl, postId, slotGroup = null, previewUrl = null) => {
      if (!postId) return;
      const validated = validateMediaUrl(rawUrl, type);
      if (!validated.ok) return;
      const aliases = getMediaUrlIdentityAliases(validated.url);
      const keys = (aliases.length ? aliases : [validated.url]).map((alias) => `${postId}:${type}:${alias}`);
      const owners = keys.filter((key) => recordOwners.has(key)).map((key) => recordOwners.get(key));
      if (owners.length && (slotGroup === null || owners.some((owner) => owner !== null && owner !== slotGroup))) {
        return;
      }
      keys.forEach((key) => {
        if (recordOwners.get(key) == null) recordOwners.set(key, slotGroup);
      });
      entries.push({
        record: { type, url: validated.url, postId, ...previewUrl ? { previewUrl } : {} },
        slotGroup
      });
    };
    const visit = (node, postCode, depth, slotGroup = null) => {
      if (!node || depth > 40) return;
      if (Array.isArray(node)) {
        node.forEach((child) => visit(child, postCode, depth + 1, slotGroup));
        return;
      }
      if (typeof node !== "object" || visited.has(node)) return;
      visited.add(node);
      const nextPostCode = slotGroup !== null && postCode || getPostCodeFromObject(node) || postCode;
      const hasCarouselMedia = Array.isArray(node.carousel_media) && node.carousel_media.length > 0;
      if (!hasCarouselMedia) {
        const renditionVideoUrl = pickBestStructuredMediaUrl(node.video_versions, "video");
        const directVideoUrl = ["playable_url", "video_url"].map((key) => validateMediaUrl(node[key], "video")).find((result) => result.ok)?.url || null;
        const videoUrl = renditionVideoUrl || directVideoUrl;
        const imageCandidates = node.image_versions2?.candidates || node.image_versions?.candidates;
        const imageUrl = pickBestStructuredMediaUrl(imageCandidates, "image") || pickBestStructuredMediaUrl(["display_url", "image_url", "thumbnail_src", "thumbnail_url"].map((key) => node[key]), "image");
        if (videoUrl) addRecord("video", videoUrl, nextPostCode, slotGroup, imageUrl);
        if (!videoUrl && imageUrl) addRecord("image", imageUrl, nextPostCode, slotGroup);
        if (!videoUrl && !imageUrl) {
          ["display_url", "image_url", "thumbnail_src", "thumbnail_url"].forEach((key) => {
            if (typeof node[key] === "string") addRecord("image", node[key], nextPostCode, slotGroup);
          });
        }
      }
      Object.entries(node).forEach(([key, child]) => {
        if ([
          "display_url",
          "image_url",
          "image_versions",
          "image_versions2",
          "playable_url",
          "thumbnail_src",
          "thumbnail_url",
          "video_url",
          "video_versions"
        ].includes(key)) return;
        if (["author", "owner", "profile", "user"].includes(key)) return;
        const ownsAttachedMedia = key === "linked_inline_media" || key === "quoted_attachment_post";
        const crossesPostBoundary = !ownsAttachedMedia && /(?:parent_post|quoted|reply_to|repost)/i.test(key);
        const childPostCode = crossesPostBoundary ? null : nextPostCode;
        let childSlotGroup = null;
        if (!crossesPostBoundary) {
          childSlotGroup = key === "carousel_media" || ownsAttachedMedia ? nextSlotGroup++ : slotGroup;
        }
        visit(child, childPostCode, depth + 1, childSlotGroup);
      });
    };
    visit(value, inheritedPostCode, 0);
    const slotAliases = /* @__PURE__ */ new Map();
    const posterGroups = /* @__PURE__ */ new Map();
    const rememberAliases = (map, key, url, value2) => {
      getMediaUrlIdentityAliases(url).forEach((alias) => {
        const mapKey = `${key}:${alias}`;
        if (!map.has(mapKey)) map.set(mapKey, /* @__PURE__ */ new Set());
        map.get(mapKey).add(value2);
      });
    };
    entries.forEach(({ record, slotGroup }) => {
      if (slotGroup === null) return;
      rememberAliases(slotAliases, `${record.postId}:${record.type}`, record.url, slotGroup);
      if (record.type === "video" && record.previewUrl) {
        rememberAliases(posterGroups, record.postId, record.previewUrl, slotGroup);
      }
    });
    return entries.filter(({ record, slotGroup }) => {
      const aliases = getMediaUrlIdentityAliases(record.url);
      if (slotGroup === null && aliases.some((alias) => slotAliases.has(`${record.postId}:${record.type}:${alias}`))) {
        return false;
      }
      return record.type !== "image" || !aliases.some((alias) => Array.from(posterGroups.get(`${record.postId}:${alias}`) || []).some((group) => group !== slotGroup));
    }).map(({ record }) => record);
  }
  function collectPostCaptions(value, limit = 400) {
    const captions = /* @__PURE__ */ new Map();
    const visited = /* @__PURE__ */ new WeakSet();
    const visit = (node, depth) => {
      if (!node || typeof node !== "object" || depth > 40 || visited.has(node) || captions.size >= limit) return;
      visited.add(node);
      if (Array.isArray(node)) {
        node.forEach((child) => visit(child, depth + 1));
        return;
      }
      const text = node.caption?.text;
      if (typeof text === "string" && text.trim() && isLikelyPostCode(node.code) && !captions.has(node.code)) {
        captions.set(node.code, text);
      }
      Object.values(node).forEach((child) => visit(child, depth + 1));
    };
    visit(value, 0);
    return captions;
  }
  function mergeStructuredMediaRecords(current, incoming) {
    const base = incoming.length >= current.length ? incoming : current;
    const videos = [...incoming, ...current].filter((item) => item.type === "video");
    return base.map((item) => {
      if (item.type === "video") {
        const known = videos.find((candidate) => candidate.previewUrl && areMediaUrlsEquivalent(candidate.url, item.url));
        return item.previewUrl || !known ? item : { ...item, previewUrl: known.previewUrl };
      }
      const video = videos.find((candidate) => candidate.previewUrl && areMediaUrlsEquivalent(candidate.previewUrl, item.url));
      return video || item;
    });
  }

  // src/shared/post-text.js
  function getRenderedText(element) {
    if (!element) return "";
    return expandShortenedLinks(element, String(element.innerText || "").replace(/\r\n?/g, "\n").replace(/^\n+|\n+$/g, ""));
  }
  function getExternalLinkTarget(link) {
    try {
      const href = String(link.getAttribute?.("href") || link.href || "");
      const url = new URL(href, "https://www.threads.com");
      if (/^l\.threads\.(?:com|net)$/i.test(url.hostname)) {
        const target = new URL(url.searchParams.get("u") || "");
        return /^https?:$/.test(target.protocol) ? target.href : "";
      }
      if (!/^https?:\/\//i.test(href) || /(?:^|\.)threads\.(?:com|net)$/i.test(url.hostname)) return "";
      return url.href;
    } catch {
      return "";
    }
  }
  function safeDecodeUri(value) {
    try {
      return decodeURI(value);
    } catch {
      return value;
    }
  }
  function isThreadsShownAddress(shown, target) {
    const bare = safeDecodeUri(target).replace(/^https?:\/\//i, "").replace(/^www\./i, "").toLowerCase();
    const text = shown.toLowerCase();
    const cut = text.replace(/(?:\u2026|\.{3})$/, "");
    if (cut !== text) return cut.length > 0 && bare.startsWith(cut);
    return bare === text || bare === `${text}/`;
  }
  function expandShortenedLinks(element, text) {
    const links = element.matches?.("a[href]") ? [element] : Array.from(element.querySelectorAll?.("a[href]") || []);
    let result = text;
    let from = 0;
    for (const link of links) {
      const shown = String(link.innerText ?? link.textContent ?? "").trim();
      const target = shown ? getExternalLinkTarget(link) : "";
      if (!target || !isThreadsShownAddress(shown, target)) continue;
      const at = result.indexOf(shown, from);
      if (at < 0) continue;
      result = result.slice(0, at) + target + result.slice(at + shown.length);
      from = at + target.length;
    }
    return result;
  }
  var compactText = (text) => String(text || "").replace(/[\s\u200b-\u200d\u2060\ufeff]+/g, "");
  var MAX_SHOWN_LABEL_LENGTH = 40;
  function preferAuthoredCaption(shownText, caption) {
    const authored = String(caption || "").trim();
    const shown = compactText(shownText);
    const written = compactText(authored);
    if (!written || !shown) return shownText;
    if (shown.includes(written) && shown.length - written.length <= MAX_SHOWN_LABEL_LENGTH) return authored;
    const beginning = shown.replace(/(?:\u2026|\.{3})$/, "");
    if (beginning.length >= 12 && written.startsWith(beginning)) return authored;
    return shownText;
  }
  function escapeRegExp(text) {
    return String(text || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }
  function getTrailingInlineUiLabels(element, renderedText = getRenderedText(element)) {
    if (!element || !renderedText) return [];
    const elementRect = element.getBoundingClientRect?.();
    if (!elementRect) return [];
    return Array.from(element.querySelectorAll?.('button,[role="button"]') || []).filter((control) => !control.querySelector?.("svg,img,video,time")).map((control) => ({
      label: getRenderedText(control).trim(),
      rect: control.getBoundingClientRect?.()
    })).filter(
      ({ label, rect }) => label && !label.includes("\n") && label.length <= 64 && rect && rect.width > 0 && rect.width <= 220 && rect.height > 0 && rect.height <= 48 && Math.abs(rect.bottom - elementRect.bottom) <= 6 && new RegExp(`${escapeRegExp(label)}[ \\t\\u00a0]*$`).test(renderedText)
    ).map(({ label }) => label);
  }
  function isThreadProgressBadge(element, window) {
    const label = getRenderedText(element).trim();
    const numbers = label.match(/^(\d+)\s*\/\s*(\d+)$/);
    if (!numbers || Number(numbers[1]) < 1 || Number(numbers[1]) > Number(numbers[2])) return false;
    const parts = Array.from(element.children || []).map((child) => getRenderedText(child).trim());
    if (parts.length !== 3 || parts[0] !== numbers[1] || parts[1] !== "/" || parts[2] !== numbers[2]) return false;
    if (element.querySelector?.('button,[role="button"],a,img,video,svg,time')) return false;
    const rect = element.getBoundingClientRect?.();
    if (!rect || rect.width <= 0 || rect.width > 120 || rect.height <= 0 || rect.height > 48) return false;
    const style = window?.getComputedStyle?.(element);
    if (!style || !/^(?:inline-)?flex$/.test(style.display) || style.alignItems !== "center") return false;
    const background = String(style.backgroundColor || "").trim();
    const transparent = /^(?:transparent|rgba\([^)]*,\s*0(?:\.0+)?\)|rgb\([^)]*\/\s*0(?:\.0+)?\))$/i;
    return Boolean(background && !transparent.test(background) && parseFloat(style.borderRadius) >= rect.height / 4);
  }
  function isInsideThreadProgressBadge(element, window) {
    for (let node = element, depth = 0; node && depth < 4; node = node.parentElement, depth += 1) {
      if (isThreadProgressBadge(node, window)) return true;
    }
    return false;
  }
  function getTrailingCounterUiLabels(element, renderedText, window) {
    return [element, ...Array.from(element?.querySelectorAll?.("div, span") || [])].filter((counter) => {
      const label = getRenderedText(counter).trim();
      if (!/^\d+\s*\/\s*\d+$/.test(label) || !renderedText.trimEnd().endsWith(label)) return false;
      if (isThreadProgressBadge(counter, window)) return true;
      if (window?.getComputedStyle?.(counter)?.position !== "absolute") return false;
      const rect = counter.getBoundingClientRect?.();
      if (!rect || rect.width <= 0 || rect.width > 120 || rect.height <= 0 || rect.height > 64) return false;
      const media = counter.parentElement?.querySelectorAll?.("img, video") || [];
      return Array.from(media).some((item) => {
        const mediaRect = item.getBoundingClientRect?.();
        return mediaRect && mediaRect.width >= 96 && mediaRect.height >= 96 && rect.left >= mediaRect.left && rect.right <= mediaRect.right && rect.top >= mediaRect.top && rect.bottom <= mediaRect.bottom;
      });
    }).map((counter) => getRenderedText(counter).trim());
  }
  function cleanPostTextFragment(text, trailingUiLabels = []) {
    let output = String(text || "").replace(/\r\n?/g, "\n");
    const normalizedUiLabels = Array.from(new Set(
      trailingUiLabels.map((label) => String(label || "").trim()).filter(Boolean)
    )).sort((a, b) => b.length - a.length);
    normalizedUiLabels.forEach((label) => {
      output = output.replace(
        new RegExp(`[ \\t\\u00a0]*(?:\\n[ \\t\\u00a0]*)?${escapeRegExp(label)}[ \\t\\u00a0]*(?:\\n[ \\t\\u00a0]*)*$`),
        ""
      );
    });
    return output.replace(/[ \t\u00a0]+$/g, "").replace(/^\n+|\n+$/g, "");
  }
  function getRenderedPostText(element, window = globalThis.window) {
    if (isInsideThreadProgressBadge(element, window)) return "";
    const renderedText = getRenderedText(element);
    const counterLabels = getTrailingCounterUiLabels(element, renderedText, window);
    if (counterLabels.length > 0) {
      const bodyText2 = cleanPostTextFragment(renderedText, counterLabels);
      return cleanPostTextFragment(bodyText2, getTrailingInlineUiLabels(element, bodyText2));
    }
    const bodyText = cleanPostTextFragment(renderedText, getTrailingInlineUiLabels(element, renderedText));
    return cleanPostTextFragment(
      bodyText,
      getTrailingCounterUiLabels(element, bodyText, window)
    );
  }
  function isThreadsMusicPlaybackControl(element) {
    if (!element?.matches?.("button,[role=button]")) return false;
    const label = String(element.getAttribute?.("aria-label") || "").trim();
    return /^(?:(?:播放|暫停|暂停|開啟|开启)音[樂乐]|將音樂靜音|将音乐静音)$/.test(label) || /^(?:play|pause|mute|unmute)\s+music$/i.test(label) || /^(?:音楽を再生|音楽を一時停止|音楽をミュート|音楽のミュートを解除)$/.test(label);
  }
  function getThreadsMusicAttachmentTop(root, attachments) {
    const rootRect = root.getBoundingClientRect();
    return attachments.map((element) => element.getBoundingClientRect()).filter((rect) => Number.isFinite(rect.top) && rect.bottom > rootRect.top).map((rect) => rect.top).filter((top) => top >= rootRect.top).sort((a, b) => a - b)[0];
  }
  function isVisibleTextRect(rect) {
    return rect.width > 0 && rect.height > 0;
  }
  function createPostTextExtractor({
    window,
    minMediaSize,
    injectedUiSelector,
    isDownloadableMedia,
    isInsideNestedPostBlock,
    findBestPostInfoInNode,
    findPostInfoInNode
  }) {
    function getMusicAttachments(root) {
      return Array.from(root.querySelectorAll("[aria-label]")).filter(isThreadsMusicPlaybackControl).filter((control) => !isInsideNestedPostBlock(control, root)).map((control) => {
        for (let parent = control.parentElement; parent && parent !== root; parent = parent.parentElement) {
          if (!root.contains(parent)) break;
          const firstChild = parent.children?.[0];
          if (firstChild && !firstChild.contains(control)) break;
          if (Array.from(parent.childNodes || []).some((node) => node.nodeType === 3 && node.textContent.trim())) break;
          const style = window?.getComputedStyle?.(parent);
          if (!parent.matches?.("button,[role=button]") && [style?.overflow, style?.overflowX, style?.overflowY].some((value) => /^(?:hidden|clip)$/.test(value))) {
            return parent;
          }
        }
        return control;
      });
    }
    function getPostBlockTextBoundary(root, actionBar, musicAttachments = getMusicAttachments(root)) {
      const rootRect = root.getBoundingClientRect();
      const actionTop = actionBar?.getBoundingClientRect?.().top;
      const musicAttachmentTop = getThreadsMusicAttachmentTop(root, musicAttachments);
      const mediaTop = Array.from(root.querySelectorAll("img, video")).filter(isDownloadableMedia).map((element) => element.getBoundingClientRect()).filter((rect) => rect.width >= minMediaSize && rect.height >= minMediaSize).map((rect) => rect.top).filter((top) => top >= rootRect.top).sort((a, b) => a - b)[0];
      return Math.min(
        Number.isFinite(mediaTop) ? mediaTop : Infinity,
        Number.isFinite(musicAttachmentTop) ? musicAttachmentTop : Infinity,
        Number.isFinite(actionTop) ? actionTop : Infinity,
        rootRect.bottom
      );
    }
    function getFollowingContentRow(metadataRow, root) {
      for (let node = metadataRow, depth = 0; node && node !== root && depth < 3; node = node.parentElement, depth += 1) {
        if (!root.contains(node)) return null;
        if (node.nextElementSibling) return node.nextElementSibling;
      }
      return null;
    }
    function isPostHeaderMetadataTextElement(element, root) {
      if (!element?.matches?.('[dir="auto"]') || element.closest?.("a[href]")) return false;
      const metadataRow = element.parentElement;
      const headerRow = metadataRow?.previousElementSibling;
      const contentRow = getFollowingContentRow(metadataRow, root);
      if (!metadataRow || !headerRow || !contentRow || !root.contains(metadataRow)) return false;
      const timeElement = headerRow.querySelector?.("time[datetime], time");
      if (!timeElement) return false;
      const metadataColor = String(window.getComputedStyle(element)?.color || "");
      const timeColor = String(window.getComputedStyle(timeElement)?.color || "");
      if (!metadataColor || metadataColor !== timeColor) return false;
      const headerRect = headerRow.getBoundingClientRect?.();
      const metadataRect = metadataRow.getBoundingClientRect?.();
      const contentRect = contentRow.getBoundingClientRect?.();
      return Boolean(
        headerRect && metadataRect && contentRect && metadataRect.top >= headerRect.bottom - 2 && contentRect.top >= metadataRect.bottom - 2
      );
    }
    function isCompactHeaderBadge(element, headerRow) {
      const text = getRenderedText(element).trim();
      if (!text || text.includes("\n") || text.length > 64) return false;
      const nodes = [element, ...Array.from(element.querySelectorAll?.("div, span") || [])];
      for (let parent = element.parentElement; parent && parent !== headerRow; parent = parent.parentElement) {
        nodes.push(parent);
      }
      return nodes.some((node) => {
        if (getRenderedText(node).trim() !== text || node.querySelector?.('a,button,[role="button"],img,video,svg,time')) return false;
        const rect = node.getBoundingClientRect?.();
        if (!rect || rect.width <= 0 || rect.width > 220 || rect.height <= 0 || rect.height > 48) return false;
        const style = window.getComputedStyle(node);
        const background = String(style?.backgroundColor || "").trim();
        const transparent = /^(?:transparent|rgba\([^)]*,\s*0(?:\.0+)?\)|rgb\([^)]*\/\s*0(?:\.0+)?\))$/i;
        return Boolean(style && /^(?:inline-)?flex$/.test(style.display) && style.alignItems === "center" && background && !transparent.test(background) && parseFloat(style.borderRadius) >= rect.height / 4);
      });
    }
    function isInlinePostHeaderMetadataTextElement(element, root) {
      if (!element) return false;
      const elementRect = element.getBoundingClientRect?.();
      const elementColor = String(window.getComputedStyle(element)?.color || "");
      if (!elementRect || !elementColor) return false;
      let ancestor = element.parentElement;
      for (let depth = 0; ancestor && ancestor !== root && depth < 6; depth += 1) {
        const ancestorRect = ancestor.getBoundingClientRect?.();
        const timeElement = ancestor.matches?.("time[datetime], time") ? ancestor : ancestor.querySelector?.("time[datetime], time");
        if (ancestorRect && ancestorRect.height <= 64 && timeElement) {
          const timeRect = timeElement.getBoundingClientRect?.();
          const timeColor = String(window.getComputedStyle(timeElement)?.color || "");
          const overlap = timeRect ? Math.min(elementRect.bottom, timeRect.bottom) - Math.max(elementRect.top, timeRect.top) : 0;
          if (overlap > 0 && overlap >= Math.min(elementRect.height, timeRect?.height || 0) * 0.5 && (element.matches?.('[dir="auto"]') && timeColor === elementColor || isCompactHeaderBadge(element, ancestor))) {
            return true;
          }
        }
        ancestor = ancestor.parentElement;
      }
      return false;
    }
    function isExcludedPostBlockTextElement(element, root, boundaryTop, postInfo, musicAttachments, layout = {}) {
      if (!element || !root.contains(element)) return true;
      if (isInsideNestedPostBlock(element, root)) return true;
      if ((layout.previewCards || []).some((card) => card.contains?.(element))) return true;
      if (musicAttachments.some((attachment) => attachment.contains?.(element) || isThreadsMusicPlaybackControl(attachment) && element.contains(attachment))) return true;
      if (isPostHeaderMetadataTextElement(element, root)) return true;
      if (isInlinePostHeaderMetadataTextElement(element, root)) return true;
      if (element.closest(injectedUiSelector)) return true;
      const interactiveAncestor = element.closest('button, [role="button"], nav');
      if (interactiveAncestor && interactiveAncestor !== root && root.contains(interactiveAncestor)) return true;
      const enclosingLink = element.closest("a[href]");
      if (enclosingLink && (enclosingLink === element || enclosingLink.contains(element))) {
        const href = enclosingLink.getAttribute("href") || "";
        if (/\/post\//i.test(href)) {
          const linkInfo = parsePostInfoFromUrl(href);
          const belongsToCurrentPost = Boolean(
            postInfo?.postId && linkInfo?.postId === postInfo.postId
          );
          if (!belongsToCurrentPost) return true;
        } else if (/\/@[^/]+\/?$|\/search(?:\?|$)/i.test(href)) {
          return true;
        }
      }
      const isOutsideMusicAttachment = (node) => !musicAttachments.some((attachment) => attachment.contains?.(node));
      if (element.querySelector("time, video") && (musicAttachments.length === 0 || Array.from(element.querySelectorAll("time, video")).some(isOutsideMusicAttachment))) return true;
      const containsPostMediaImage = Array.from(element.querySelectorAll("img")).filter(isOutsideMusicAttachment).some((image) => {
        const imageRect = image.getBoundingClientRect?.();
        return Boolean(
          imageRect && imageRect.width >= minMediaSize && imageRect.height >= minMediaSize
        );
      });
      if (containsPostMediaImage) return true;
      const rect = element.getBoundingClientRect();
      if (!isVisibleTextRect(rect) || rect.top >= boundaryTop || rect.bottom <= root.getBoundingClientRect().top) return true;
      if (Number.isFinite(layout.headerTop) && rect.bottom <= layout.headerTop - 1) return true;
      if (Number.isFinite(layout.headerBottom) && layout.headerColor && rect.top >= layout.headerBottom - 2 && rect.top <= layout.headerBottom + 32 && String(window.getComputedStyle(element)?.color || "") === layout.headerColor && /@[\w.]+/.test(element.innerText || "") && !element.querySelector?.("a[href]")) {
        return true;
      }
      const text = getRenderedText(element);
      if (!text) return true;
      if (postInfo?.author && text.replace(/^@/, "") === postInfo.author.replace(/^@/, "")) return true;
      if (/^\d[\d,.]*\s*$/.test(text)) return true;
      if (/^\d+\s*(秒|分鐘?|分|小時|天|週|周|個月|月|年)\s*$/.test(text)) return true;
      return false;
    }
    function getPostBodyText(element, skippedRegions) {
      if (!skippedRegions.some((region) => element.contains(region))) {
        return getRenderedPostText(element, window);
      }
      function readCaption(node) {
        if (node.nodeType === 3) {
          const text2 = String(node.textContent || "");
          const whiteSpace = window.getComputedStyle(node.parentElement)?.whiteSpace;
          return /^(?:normal|nowrap)$/.test(whiteSpace) ? text2.replace(/\s+/g, " ") : text2;
        }
        if (skippedRegions.some((region) => region.contains?.(node))) return "";
        if (node.matches?.("button,[role=button],nav") || node.closest?.(injectedUiSelector)) return "";
        if (!skippedRegions.some((region) => node.contains?.(region))) {
          return getRenderedPostText(node, window);
        }
        let text = "";
        for (const child of Array.from(node.childNodes || node.children || [])) {
          const fragment = readCaption(child);
          if (!fragment) continue;
          const display = child.nodeType === 1 ? window.getComputedStyle(child)?.display : "";
          const block = /^(?:block|flow-root|flex|grid|list-item|table(?:-.+)?)$/.test(display);
          if (block && text && !text.endsWith("\n")) text += "\n";
          text += fragment;
          if (block && !text.endsWith("\n")) text += "\n";
        }
        return text;
      }
      return cleanPostTextFragment(readCaption(element));
    }
    function scorePostBlockTextElement(element, root, boundaryTop, text) {
      const rect = element.getBoundingClientRect();
      const rootRect = root.getBoundingClientRect();
      const lineCount = text.split("\n").length;
      const whiteSpace = window.getComputedStyle(element).whiteSpace || "";
      const hasNestedInteractiveContent = Boolean(element.querySelector('button, [role="button"], img, video, time'));
      let score = text.length * 8;
      score += Math.min(lineCount, 20) * 30;
      score += element.matches('[dir="auto"]') ? 420 : 0;
      score += /pre|break-spaces/.test(whiteSpace) ? 220 : 0;
      score += rect.width >= 180 ? 80 : 0;
      score += Math.min(160, Math.max(0, rect.top - rootRect.top) * 0.45);
      if (hasNestedInteractiveContent) score -= 900;
      if (rect.bottom > boundaryTop + 4) score -= 500;
      if (text.length <= 2) score -= 80;
      return score;
    }
    function getLinkPreviewCards(root) {
      return Array.from(root.querySelectorAll?.("a[href]") || []).filter((link) => {
        let host = "";
        try {
          host = new URL(link.getAttribute?.("href") || "", "https://www.threads.com").hostname.toLowerCase();
        } catch {
          return false;
        }
        const leavesThreads = /^l\.threads\.(?:com|net)$/.test(host) || !/(?:^|\.)threads\.(?:com|net)$/.test(host);
        if (!leavesThreads) return false;
        const display = window.getComputedStyle?.(link)?.display || "inline";
        return display !== "inline" || Boolean(link.querySelector?.('img, [dir="auto"]'));
      });
    }
    function getPostHeaderTime(root, postInfo) {
      if (!postInfo?.postId) return null;
      return Array.from(root.querySelectorAll?.("time") || []).find((node) => {
        const link = node.closest?.("a[href]");
        return parsePostInfoFromUrl(link?.getAttribute?.("href") || "")?.postId === postInfo.postId && !isInsideNestedPostBlock(node, root);
      }) || null;
    }
    function extractPostBlockText(root, actionBar) {
      if (!root) return "";
      const musicAttachments = getMusicAttachments(root);
      const boundaryTop = getPostBlockTextBoundary(root, actionBar, musicAttachments);
      const postInfo = findBestPostInfoInNode(root, actionBar || root, true) || findPostInfoInNode(root);
      const previewCards = getLinkPreviewCards(root);
      const headerTime = getPostHeaderTime(root, postInfo);
      const headerTimeRect = headerTime?.getBoundingClientRect?.();
      const layout = {
        previewCards,
        headerTop: Number.isFinite(Number(headerTimeRect?.top)) ? Number(headerTimeRect.top) : null,
        headerBottom: Number.isFinite(Number(headerTimeRect?.bottom)) ? Number(headerTimeRect.bottom) : null,
        headerColor: headerTime ? String(window.getComputedStyle(headerTime)?.color || "") : ""
      };
      const skippedRegions = [
        ...musicAttachments,
        ...previewCards,
        ...actionBar && root.contains(actionBar) && actionBar !== root ? [actionBar] : []
      ];
      const collectCandidates = (elements) => elements.filter((element) => !isExcludedPostBlockTextElement(element, root, boundaryTop, postInfo, musicAttachments, layout)).map((element) => {
        const text = getPostBodyText(element, skippedRegions);
        return {
          element,
          text,
          rect: element.getBoundingClientRect(),
          score: scorePostBlockTextElement(element, root, boundaryTop, text)
        };
      }).filter((item) => item.text).sort((a, b) => b.score - a.score);
      let candidates = collectCandidates(Array.from(root.querySelectorAll('[dir="auto"]')));
      if (candidates.length === 0) {
        candidates = collectCandidates(Array.from(root.querySelectorAll("p, div, span")));
      }
      const orderedCandidates = candidates.filter((item) => !candidates.some(
        (other) => other !== item && item.element.contains(other.element) && other.text === item.text
      )).sort((a, b) => a.rect.top - b.rect.top || a.rect.left - b.rect.left);
      const fragments = [];
      orderedCandidates.forEach((item) => {
        const text = item.text;
        if (!text) return;
        if (fragments.some((fragment) => fragment.text === text || fragment.text.includes(text))) return;
        for (let index = fragments.length - 1; index >= 0; index -= 1) {
          if (text.includes(fragments[index].text)) {
            fragments.splice(index, 1);
          }
        }
        fragments.push({ text, rect: item.rect, element: item.element });
      });
      return fragments.reduce((joined, fragment, index) => {
        if (index === 0) return fragment.text;
        const separator = isParagraphGap(fragments[index - 1], fragment) ? "\n\n" : "\n";
        return joined + separator + fragment.text;
      }, "");
    }
    function isParagraphGap(previous, next) {
      const previousBottom = Number(previous.rect?.bottom ?? previous.rect?.top + previous.rect?.height);
      const nextTop = Number(next.rect?.top);
      if (!Number.isFinite(previousBottom) || !Number.isFinite(nextTop)) return false;
      const gap = nextTop - previousBottom;
      const lineHeight = Number.parseFloat(window.getComputedStyle?.(next.element)?.lineHeight) || Number.parseFloat(window.getComputedStyle?.(next.element)?.fontSize) * 1.3 || 20;
      return gap >= Math.max(4, lineHeight * 0.4) && gap <= lineHeight * 3;
    }
    return { extractPostBlockText, getPostBlockTextBoundary };
  }

  // src/shared/media-resolver.js
  function pickBestFromSrcset(srcset) {
    if (!srcset) return null;
    const candidates = srcset.split(",").map((item) => item.trim()).map((item) => {
      const parts = item.split(/\s+/);
      const url = normalizeUrl(parts[0]);
      const descriptor = parts[1] || "";
      let weight = 0;
      if (descriptor.endsWith("w")) {
        weight = parseInt(descriptor, 10);
      } else if (descriptor.endsWith("x")) {
        weight = Math.round(parseFloat(descriptor) * 1e3);
      }
      return { url, weight: Number.isFinite(weight) ? weight : 0 };
    }).filter((item) => item.url);
    candidates.sort((a, b) => b.weight - a.weight);
    return candidates[0]?.url || null;
  }
  function resolveImageUrl(img) {
    const urls = [
      pickBestFromSrcset(img.getAttribute("srcset") || img.srcset),
      img.currentSrc,
      img.src,
      img.getAttribute("src")
    ];
    const picture = img.closest("picture");
    if (picture) {
      picture.querySelectorAll("source[srcset]").forEach((source) => {
        urls.push(pickBestFromSrcset(source.getAttribute("srcset") || source.srcset));
      });
    }
    return urls.map((url) => normalizeUrl(url)).find(isImageUrl) || null;
  }
  function selectPostBoundVideoUrl({ directUrls = [], postId, videoUrlsByPostId }) {
    const directUrl = directUrls.map((url) => validateMediaUrl(url, "video")).find((result) => result.ok)?.url;
    if (directUrl) return directUrl;
    if (!postId || postId === "unknown" || !(videoUrlsByPostId instanceof Map)) return null;
    const identity = normalizePostIdentity(postId);
    if (!identity) return null;
    const validatedCachedUrls = (videoUrlsByPostId.get(identity) || []).map((url) => validateMediaUrl(url, "video")).filter((result) => result.ok).map((result) => result.url);
    const distinctUrls = /* @__PURE__ */ new Map();
    validatedCachedUrls.forEach((url) => {
      distinctUrls.set(getMediaUrlIdentity(url) || url, url);
    });
    return distinctUrls.size === 1 ? distinctUrls.values().next().value : null;
  }
  function rectsOverlap(a, b) {
    const left = Math.max(a.left, b.left);
    const top = Math.max(a.top, b.top);
    const right = Math.min(a.right, b.right);
    const bottom = Math.min(a.bottom, b.bottom);
    const width = Math.max(0, right - left);
    const height = Math.max(0, bottom - top);
    const overlapArea = width * height;
    const smallerArea = Math.min(a.width * a.height, b.width * b.height);
    return smallerArea > 0 && overlapArea / smallerArea > 0.45;
  }
  function getModalItemIdentityKeys(item) {
    const resolvedAliases = getMediaUrlIdentityAliases(item.resolvedUrl);
    if (resolvedAliases.length) return resolvedAliases.map((alias) => `${item.type}:${alias}`);
    const previewAliases = getMediaUrlIdentityAliases(item.previewUrl);
    if (previewAliases.length) return previewAliases.map((alias) => `${item.type}:${alias}`);
    const rect = item.element?.getBoundingClientRect?.() || { left: item.indexHint || 0, top: item.indexHint || 0, width: 0, height: 0 };
    const rectKey = [
      Math.round(rect.left / 12),
      Math.round(rect.top / 12),
      Math.round(rect.width / 12),
      Math.round(rect.height / 12)
    ].join(":");
    return [`${item.type}:rect:${rectKey}`];
  }
  function dedupeModalItems(items) {
    const candidates = items.filter((item) => item.resolvedUrl);
    const isStructuredSlot = (item) => Number.isInteger(item.structuredSlotIndex);
    const posterAliases = new Set(candidates.filter((item) => item.type === "video" && item.previewUrl).flatMap((item) => getMediaUrlIdentityAliases(item.previewUrl)));
    const kept = [];
    const keptIndexByKey = /* @__PURE__ */ new Map();
    const rememberKeys = (keys, index) => keys.forEach((key) => {
      if (!keptIndexByKey.has(key)) keptIndexByKey.set(key, index);
    });
    candidates.filter(isStructuredSlot).forEach((item) => {
      rememberKeys(getModalItemIdentityKeys(item), kept.length);
      kept.push(item);
    });
    candidates.filter((item) => !isStructuredSlot(item)).forEach((item) => {
      if (item.type === "image" && getMediaUrlIdentityAliases(item.resolvedUrl).some((alias) => posterAliases.has(alias))) {
        return;
      }
      const keys = getModalItemIdentityKeys(item);
      const existingIndex = keys.map((key) => keptIndexByKey.get(key)).find((index) => index !== void 0);
      if (existingIndex === void 0) {
        rememberKeys(keys, kept.length);
        kept.push(item);
        return;
      }
      rememberKeys(keys, existingIndex);
      const existing = kept[existingIndex];
      if (!existing.previewUrl && item.previewUrl) {
        kept[existingIndex] = isStructuredSlot(existing) ? { ...existing, previewUrl: item.previewUrl } : item;
      }
    });
    return kept.map((item, index) => {
      const { structuredSlotIndex, ...publicItem } = item;
      return {
        ...publicItem,
        ...isStructuredSlot(item) ? { slotPosition: structuredSlotIndex + 1 } : {},
        index: index + 1,
        selected: false
      };
    });
  }
  function orderModalItemsFromStructuredMedia(structuredItems, fallbackItems) {
    const orderedStructuredItems = Array.from(structuredItems || []);
    const availableItems = Array.from(fallbackItems || []).filter((item) => item?.resolvedUrl);
    const usedItems = /* @__PURE__ */ new Set();
    const exactMatches = /* @__PURE__ */ new Map();
    orderedStructuredItems.forEach((structuredItem, structuredSlotIndex) => {
      const exactMatch = availableItems.find(
        (item) => !usedItems.has(item) && item.type === structuredItem.type && areMediaUrlsEquivalent(item.resolvedUrl, structuredItem?.resolvedUrl)
      );
      if (!exactMatch) return;
      usedItems.add(exactMatch);
      exactMatches.set(structuredSlotIndex, exactMatch);
    });
    orderedStructuredItems.forEach((structuredItem, index) => {
      if (exactMatches.has(index) || structuredItem.type !== "video") return;
      const poster = availableItems.find((item) => !usedItems.has(item) && item.type === "image" && areMediaUrlsEquivalent(item.resolvedUrl, structuredItem.previewUrl));
      if (!poster) return;
      usedItems.add(poster);
      exactMatches.set(index, poster);
    });
    const orderedItems = orderedStructuredItems.map((structuredItem, structuredSlotIndex) => {
      const exactMatch = exactMatches.get(structuredSlotIndex);
      if (!exactMatch) return { ...structuredItem, structuredSlotIndex };
      return {
        ...exactMatch,
        ...structuredItem,
        element: exactMatch.element || structuredItem.element,
        previewUrl: exactMatch.previewUrl || structuredItem.previewUrl || "",
        structuredSlotIndex
      };
    });
    return [
      ...orderedItems,
      ...availableItems.filter((item) => !usedItems.has(item))
    ];
  }
  function finalizeModalItems({ rawItems, cachedImageItems, cachedVideoItems, structuredItems = [] }) {
    structuredItems = structuredItems.map((item) => {
      if (item.type !== "image") return item;
      const video = rawItems.find((candidate) => candidate.type === "video" && validateMediaUrl(candidate.resolvedUrl, "video").ok && areMediaUrlsEquivalent(candidate.previewUrl, item.resolvedUrl));
      return video ? { ...item, ...video } : item;
    });
    const fallbackItems = [
      ...rawItems,
      ...cachedImageItems,
      ...cachedVideoItems
    ];
    const items = structuredItems.length > 0 ? orderModalItemsFromStructuredMedia(structuredItems, rawItems) : fallbackItems;
    return dedupeModalItems(items);
  }
  function uniqueElements(elements) {
    const seen = /* @__PURE__ */ new Set();
    return elements.filter((element) => {
      if (!element || seen.has(element)) return false;
      seen.add(element);
      return true;
    });
  }
  function orderMediaElementsByVisualPosition(elements) {
    return Array.from(elements || []).map((element, originalIndex) => {
      const rect = element?.getBoundingClientRect?.() || {};
      const top = Number(rect.top);
      const left = Number(rect.left);
      return {
        element,
        originalIndex,
        top: Number.isFinite(top) ? top : Infinity,
        left: Number.isFinite(left) ? left : Infinity
      };
    }).sort((a, b) => {
      const aRow = Number.isFinite(a.top) ? Math.round(a.top / 12) : Infinity;
      const bRow = Number.isFinite(b.top) ? Math.round(b.top / 12) : Infinity;
      return aRow - bRow || a.left - b.left || a.top - b.top || a.originalIndex - b.originalIndex;
    }).map(({ element }) => element);
  }
  function findVideoPreviewImage(video, images) {
    if (!video) return null;
    const videoRect = video.getBoundingClientRect();
    const cover = images.find((img) => rectsOverlap(img.getBoundingClientRect(), videoRect));
    return cover ? resolveImageUrl(cover) : null;
  }
  function selectDetailMediaElements(images, videos, pageMedia) {
    const allVideos = uniqueElements([...videos, ...pageMedia.filter((element) => element.tagName === "VIDEO")]);
    return orderMediaElementsByVisualPosition(uniqueElements([...images, ...allVideos, ...pageMedia]).filter((element) => element.tagName !== "IMG" || !allVideos.some((video) => rectsOverlap(element.getBoundingClientRect(), video.getBoundingClientRect()))));
  }

  // src/shared/media-dialog.js
  var ICON_CLOSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';
  var ICON_OPEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6"/><path d="M20 4 10.5 13.5"/><path d="M19 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h4"/></svg>';
  var ICON_DOWNLOAD = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11"/><path d="m7 10 5 5 5-5"/><path d="M5 20h14"/></svg>';
  var ICON_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5Z"/></svg>';
  function detectPageTheme(document, window) {
    const parse = (color) => {
      const match = String(color || "").match(/rgba?\(([^)]+)\)/i);
      if (!match) return null;
      const [r, g, b, a = 1] = match[1].split(/[\s,/]+/).filter(Boolean).map(Number);
      if (![r, g, b, a].every(Number.isFinite) || a < 0.5) return null;
      return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    };
    const root = document?.documentElement;
    for (const element of [document?.body, root]) {
      if (!element) continue;
      const luminance = parse(window?.getComputedStyle?.(element)?.backgroundColor);
      if (luminance != null) return luminance < 0.5 ? "dark" : "light";
    }
    const classes = root?.classList;
    if (classes?.contains?.("__fb-dark-mode") || classes?.contains?.("dark") || root?.dataset?.theme === "dark") return "dark";
    if (classes?.contains?.("__fb-light-mode") || classes?.contains?.("light") || root?.dataset?.theme === "light") return "light";
    return window?.matchMedia?.("(prefers-color-scheme: dark)")?.matches ? "dark" : "light";
  }
  function getModalItemOpenUrl(item) {
    if (item?.type === "video") {
      const video = validateMediaUrl(item.resolvedUrl, "video");
      if (video.ok) return video.url;
    }
    const image = validateMediaUrl(item?.previewUrl || item?.resolvedUrl, "image");
    return image.ok ? image.url : "";
  }
  function createMediaDialog({
    document,
    window,
    state,
    message,
    modalId: MODAL_ID,
    getCurrentDetailPostInfo,
    getMediaUrlIdentity: getMediaUrlIdentity2,
    collectDetailPostMediaItems,
    scanInlineScriptsForVideoUrls,
    isBatchMediaDownloadEnabled,
    cleanupDetailButton,
    toast,
    createUserActivationToken,
    isModalControlIntent,
    downloadModalItems,
    getDownloadTaskKey
  }) {
    let parkedFocusControl = null;
    function isPostMediaModalOpen(modal) {
      return Boolean(modal) && modal.dataset?.tmHidden !== "1";
    }
    function parkFocusInPostMediaModal(modal) {
      if (!isPostMediaModalOpen(modal)) return false;
      const dialog = modal.querySelector?.(".tm-modal");
      if (typeof dialog?.focus !== "function") return false;
      dialog.focus({ preventScroll: true });
      return true;
    }
    function ensurePostMediaModal() {
      let modal = document.getElementById(MODAL_ID);
      if (modal) return modal;
      modal = document.createElement("div");
      modal.id = MODAL_ID;
      modal.dataset.tmHidden = "1";
      modal.innerHTML = `
            <div class="tm-modal" role="dialog" aria-modal="true" aria-labelledby="tm-post-media-modal-title" tabindex="-1">
                <div class="tm-modal-head">
                    <div class="tm-head-text">
                        <div class="tm-modal-title" id="tm-post-media-modal-title">${escapeHtml(message("modalTitle"))}</div>
                        <div class="tm-modal-subtitle"></div>
                    </div>
                    <button type="button" class="tm-close" aria-label="${escapeHtml(message("close"))}" title="${escapeHtml(message("close"))}">${ICON_CLOSE}</button>
                </div>
                <div class="tm-toolbar">
                    <label class="tm-select-row">
                        <input type="checkbox" data-action="select-all">
                        <span class="tm-select-label">${escapeHtml(message("selectAll"))}</span>
                        <span class="tm-select-count" aria-hidden="true"></span>
                    </label>
                    <div class="tm-actions">
                        <button type="button" data-action="retry-failed" disabled>${escapeHtml(message("retryFailed"))}</button>
                        <button type="button" data-action="download-all">${escapeHtml(message("downloadAll"))}</button>
                        <button type="button" data-action="download-selected">${escapeHtml(message("downloadSelected"))}</button>
                    </div>
                </div>
                <div class="tm-batch-summary" role="status" aria-live="polite"></div>
                <div class="tm-list"></div>
            </div>
        `;
      const modalControls = Object.freeze({
        selectAll: modal.querySelector("[data-action=select-all]"),
        downloadSelected: modal.querySelector("[data-action=download-selected]"),
        downloadAll: modal.querySelector("[data-action=download-all]"),
        retryFailed: modal.querySelector("[data-action=retry-failed]")
      });
      modal.addEventListener("click", (event) => {
        if (event.target === modal || event.target?.closest?.(".tm-close")) {
          closePostMediaModal();
          return;
        }
        if (isModalControlIntent(event.target, modalControls, "selectAll")) {
          setModalSelection(event.target.checked);
          return;
        }
        if (isModalControlIntent(event.target, modalControls, "downloadSelected")) {
          const activationToken = createUserActivationToken(event);
          if (activationToken) downloadModalItems(false, activationToken);
          return;
        }
        if (isModalControlIntent(event.target, modalControls, "downloadAll")) {
          const activationToken = createUserActivationToken(event);
          if (activationToken) downloadModalItems(true, activationToken);
          return;
        }
        if (isModalControlIntent(event.target, modalControls, "retryFailed")) {
          const activationToken = createUserActivationToken(event);
          if (activationToken) downloadModalItems(false, activationToken, { retryOnly: true });
          return;
        }
        const thumbButton = event.target?.closest?.("button.tm-thumb");
        if (thumbButton && modal.contains(thumbButton)) {
          const activationToken = createUserActivationToken(event);
          if (activationToken) {
            downloadModalItems(false, activationToken, { indexes: [Number(thumbButton.dataset.index)] });
          }
          return;
        }
        const previewButton = event.target?.closest?.("button.tm-open");
        if (previewButton && modal.contains(previewButton)) {
          const openUrl = getModalItemOpenUrl(state.modalItems[Number(previewButton.dataset.index)]);
          if (openUrl) window.open(openUrl, "_blank", "noopener,noreferrer");
        }
      }, true);
      modal.addEventListener("change", (event) => {
        if (event.target?.dataset?.index == null) return;
        const item = state.modalItems[Number(event.target.dataset.index)];
        if (item) item.selected = event.target.checked;
        syncSelectAllState();
      });
      modal.addEventListener("keydown", handlePostMediaModalKeydown, true);
      document.body.appendChild(modal);
      return modal;
    }
    function renderPostMediaModal() {
      const modal = ensurePostMediaModal();
      const postInfo = getCurrentDetailPostInfo() || { postId: "unknown" };
      const subtitle = modal.querySelector(".tm-modal-subtitle");
      const list = modal.querySelector(".tm-list");
      modal.dataset.tmTheme = detectPageTheme(document, window);
      subtitle.textContent = `${message("postIdLabel")}: ${postInfo.postId}`;
      modal.querySelector("#tm-post-media-modal-title").textContent = message("modalTitle");
      for (const [action, key] of [
        ["download-selected", "downloadSelected"],
        ["download-all", "downloadAll"],
        ["retry-failed", "retryFailed"]
      ]) modal.querySelector(`[data-action="${action}"]`).textContent = message(key);
      const close = modal.querySelector(".tm-close");
      close.title = message("close");
      close.setAttribute("aria-label", message("close"));
      modal.querySelector(".tm-select-label").textContent = message("selectAll");
      const focusedRowControl = getFocusedListControlSelector(list);
      list.innerHTML = "";
      if (state.modalItems.length === 0) {
        list.innerHTML = `<div class="tm-empty">${escapeHtml(message("noMedia"))}</div>`;
        syncSelectAllState();
        updateDownloadResults();
        restoreListFocus(modal, list, focusedRowControl);
        return;
      }
      state.modalItems.forEach((item, index) => {
        const row = document.createElement("div");
        row.className = "tm-item";
        const mediaLabel = message("mediaLabel", {
          type: message(item.type === "video" ? "video" : "photo"),
          index: index + 1
        });
        const preview = buildModalItemPreviewMarkup(item);
        const downloadLabel = `${message("downloadMedia")} · ${mediaLabel}`;
        const openLabel = `${message("openPreview")} · ${mediaLabel}`;
        row.innerHTML = `
                <div class="tm-thumb-wrap">
                    <label class="tm-check-cell" title="${escapeHtml(mediaLabel)}">
                        <input type="checkbox" data-index="${index}" aria-label="${escapeHtml(mediaLabel)}" ${item.selected ? "checked" : ""}>
                    </label>
                    <button type="button" class="tm-thumb" data-action="download-one" data-index="${index}" title="${escapeHtml(downloadLabel)}" aria-label="${escapeHtml(downloadLabel)}">
                        ${preview}
                        <span class="tm-thumb-overlay" aria-hidden="true"><span class="tm-thumb-icon">${ICON_DOWNLOAD}</span></span>
                    </button>
                    <button type="button" class="tm-open" data-action="open-preview" data-index="${index}" title="${escapeHtml(openLabel)}" aria-label="${escapeHtml(openLabel)}">${ICON_OPEN}</button>
                </div>
                <div class="tm-meta">
                    <div class="tm-media-label">${escapeHtml(mediaLabel)}</div>
                    <div class="tm-download-status" data-download-index="${index}"></div>
                </div>
            `;
        const videoThumbnail = row.querySelector(".tm-video-thumbnail");
        if (videoThumbnail) applyVideoThumbnailLayout(videoThumbnail, item);
        list.appendChild(row);
      });
      syncSelectAllState();
      updateDownloadResults();
      restoreListFocus(modal, list, focusedRowControl);
    }
    function getFocusedListControlSelector(list) {
      const active = document.activeElement;
      if (!active || !list?.contains?.(active)) return null;
      const index = String(active.dataset?.index ?? "");
      const action = String(active.dataset?.action ?? "");
      const tag = String(active.tagName || "").toLowerCase();
      if (!/^\d+$/.test(index) || !/^(button|input)$/.test(tag) || action && !/^[a-z-]+$/.test(action)) {
        return "";
      }
      return `${tag}[data-index="${index}"]${action ? `[data-action="${action}"]` : ""}`;
    }
    function restoreListFocus(modal, list, selector) {
      if (selector === null || !isPostMediaModalOpen(modal)) return;
      const control = selector ? list.querySelector(selector) : null;
      if (control && !control.disabled) control.focus({ preventScroll: true });
      else parkFocusInPostMediaModal(modal);
    }
    function getModalItemsSnapshot(items) {
      return (items || []).map((item) => [
        item.type,
        getMediaUrlIdentity2(item.previewUrl),
        getMediaUrlIdentity2(item.resolvedUrl)
      ].join(":")).join("|");
    }
    function refreshOpenPostMediaModal() {
      const modal = document.getElementById(MODAL_ID);
      if (!modal || modal.dataset.tmHidden === "1") return false;
      const previousItems = state.modalItems;
      const nextItems = collectDetailPostMediaItems();
      if (getModalItemsSnapshot(previousItems) === getModalItemsSnapshot(nextItems)) return false;
      const selectionByMedia = new Map(previousItems.map((item) => [
        `${item.type}:${getMediaUrlIdentity2(item.resolvedUrl || item.previewUrl)}`,
        item.selected
      ]));
      nextItems.forEach((item) => {
        const key = `${item.type}:${getMediaUrlIdentity2(item.resolvedUrl || item.previewUrl)}`;
        if (selectionByMedia.has(key)) item.selected = selectionByMedia.get(key);
      });
      state.modalItems = nextItems;
      renderPostMediaModal();
      return true;
    }
    function buildModalItemPreviewMarkup(item) {
      if (item?.type === "video") {
        const poster = validateMediaUrl(item.previewUrl, "image");
        const video = validateMediaUrl(item.resolvedUrl, "video");
        let media = "";
        if (poster.ok) {
          media = `<img src="${escapeHtml(poster.url)}" alt="">`;
        } else if (video.ok) {
          const previewUrl = new URL(video.url);
          previewUrl.hash = "t=0.1";
          media = `<video src="${escapeHtml(previewUrl.href)}" muted playsinline preload="metadata" aria-hidden="true"></video>`;
        }
        return `
                <div class="tm-video-thumbnail" data-orientation="landscape">
                    <span class="tm-video-thumbnail-fallback">${escapeHtml(message("video"))}</span>
                    ${media}
                    <span class="tm-video-play-badge" aria-hidden="true">${ICON_PLAY}${escapeHtml(message("video"))}</span>
                </div>
            `;
      }
      const image = validateMediaUrl(item?.previewUrl || item?.resolvedUrl, "image");
      return image.ok ? `<img src="${escapeHtml(image.url)}" alt="">` : `<span class="tm-thumb-placeholder">${escapeHtml(message("photo"))}</span>`;
    }
    function getVideoThumbnailLayout(videoWidth, videoHeight) {
      const width = Number(videoWidth);
      const height = Number(videoHeight);
      if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
        return { orientation: "landscape", aspectRatio: "16 / 9" };
      }
      return {
        orientation: width === height ? "square" : width < height ? "portrait" : "landscape",
        aspectRatio: `${width} / ${height}`
      };
    }
    function applyVideoThumbnailLayout(thumbnail, item) {
      const apply = (width, height) => {
        const layout = getVideoThumbnailLayout(width, height);
        thumbnail.dataset.orientation = layout.orientation;
        thumbnail.style.setProperty("--tm-video-aspect-ratio", layout.aspectRatio);
      };
      const sourceVideo = item?.element?.tagName === "VIDEO" ? item.element : null;
      const previewVideo = thumbnail.querySelector("video");
      if (sourceVideo?.videoWidth > 0 && sourceVideo?.videoHeight > 0) {
        apply(sourceVideo.videoWidth, sourceVideo.videoHeight);
      }
      if (!previewVideo) return;
      const applyPreviewMetadata = () => apply(previewVideo.videoWidth, previewVideo.videoHeight);
      if (previewVideo.videoWidth > 0 && previewVideo.videoHeight > 0) {
        applyPreviewMetadata();
      } else {
        previewVideo.addEventListener("loadedmetadata", applyPreviewMetadata, { once: true });
      }
    }
    function escapeHtml(value) {
      return String(value || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    }
    function getPostMediaModalFocusableControls(modal) {
      return Array.from(modal?.querySelectorAll?.(
        'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
      ) || []).filter(
        (control) => control?.dataset?.tmHidden !== "1" && control?.getAttribute?.("aria-hidden") !== "true"
      );
    }
    function handlePostMediaModalKeydown(event) {
      const modal = document.getElementById(MODAL_ID);
      if (!modal || modal.dataset.tmHidden === "1") return false;
      if (event?.key === "Escape") {
        event.preventDefault?.();
        event.stopPropagation?.();
        closePostMediaModal();
        return true;
      }
      if (event?.key !== "Tab") return false;
      const controls = getPostMediaModalFocusableControls(modal);
      if (!controls.length) {
        event.preventDefault?.();
        return true;
      }
      const activeIndex = controls.indexOf(document.activeElement);
      const nextIndex = event.shiftKey ? activeIndex <= 0 ? controls.length - 1 : activeIndex - 1 : activeIndex < 0 || activeIndex === controls.length - 1 ? 0 : activeIndex + 1;
      event.preventDefault?.();
      controls[nextIndex]?.focus?.();
      return true;
    }
    function openPostMediaModal() {
      if (!isBatchMediaDownloadEnabled()) {
        cleanupDetailButton();
        toast(message("pickerDisabled"));
        return;
      }
      state.modalReturnFocus = document.activeElement?.isConnected ? document.activeElement : state.detailButton;
      scanInlineScriptsForVideoUrls();
      state.modalItems = collectDetailPostMediaItems();
      const modal = ensurePostMediaModal();
      renderPostMediaModal();
      modal.dataset.tmHidden = "0";
      modal.querySelector(".tm-close")?.focus?.();
    }
    function closePostMediaModal() {
      const modal = document.getElementById(MODAL_ID);
      if (modal) modal.dataset.tmHidden = "1";
      parkedFocusControl = null;
      const returnFocus = state.modalReturnFocus;
      state.modalReturnFocus = null;
      if (returnFocus?.isConnected) returnFocus.focus?.();
    }
    function setModalSelection(checked) {
      state.modalItems.forEach((item) => {
        item.selected = checked;
      });
      renderPostMediaModal();
    }
    function syncSelectAllState() {
      const modal = document.getElementById(MODAL_ID);
      if (!modal) return;
      const checkbox = modal.querySelector('input[data-action="select-all"]');
      if (!checkbox) return;
      const total = state.modalItems.length;
      const selected = state.modalItems.filter((item) => item.selected).length;
      checkbox.checked = total > 0 && selected === total;
      checkbox.indeterminate = selected > 0 && selected < total;
      checkbox.disabled = total === 0;
      const count = modal.querySelector(".tm-select-count");
      if (count) count.textContent = total > 0 ? `${selected} / ${total}` : "";
      const busy = Boolean(state.batchDownloadInProgress);
      const downloadSelected = modal.querySelector('[data-action="download-selected"]');
      if (downloadSelected) downloadSelected.disabled = busy || selected === 0;
      const downloadAll = modal.querySelector('[data-action="download-all"]');
      if (downloadAll) downloadAll.disabled = busy || total === 0;
    }
    function getModalDownloadItems(items, downloadAll) {
      return items.filter((item) => downloadAll || item.selected);
    }
    function setBatchDownloadButtonsDisabled(disabled) {
      const modal = typeof document !== "undefined" ? document.getElementById?.(MODAL_ID) : null;
      const active = document?.activeElement || null;
      const items = state.modalItems || [];
      const nothingSelected = !items.some((item) => item.selected);
      modal?.querySelectorAll?.('[data-action="download-selected"], [data-action="download-all"]').forEach((button) => {
        const idle = button.dataset?.action === "download-selected" ? nothingSelected : items.length === 0;
        button.disabled = disabled || idle;
      });
      if (modal?.dataset) modal.dataset.tmBusy = disabled ? "1" : "0";
      const retry = modal?.querySelector?.('[data-action="retry-failed"]');
      if (retry) retry.disabled = disabled || !(state.batchResults || []).some(
        (result) => result.status === "failed" || result.status === "not_found"
      );
      if (!isPostMediaModalOpen(modal)) return;
      if (active?.disabled === true && modal.contains?.(active)) {
        if (parkFocusInPostMediaModal(modal)) parkedFocusControl = active;
        return;
      }
      if (disabled || !parkedFocusControl) return;
      const control = parkedFocusControl;
      parkedFocusControl = null;
      if (!control.disabled && control.isConnected !== false && active === modal.querySelector?.(".tm-modal")) {
        control.focus?.({ preventScroll: true });
      }
    }
    function updateDownloadResults() {
      const modal = document?.getElementById?.(MODAL_ID);
      if (!modal) return;
      const results = state.batchResults || [];
      const labels = {
        success: "downloadResultSuccess",
        failed: "downloadResultFailed",
        not_found: "downloadResultNotFound",
        cancelled: "downloadResultCancelled",
        queued: "downloadResultQueued"
      };
      modal.querySelectorAll?.("[data-download-index]").forEach((node) => {
        const index = Number(node.dataset.downloadIndex);
        const item = state.modalItems[index];
        const result = item && results.find((entry) => entry.key === getDownloadTaskKey(item, index));
        const label = result?.status === "success" && result.completion ? result.completion === "completed" ? "downloadResultCompleted" : "downloadResultStarted" : labels[result?.status];
        const text = result ? message(label) : "";
        if (node.textContent !== text) node.textContent = text;
        node.dataset.status = result?.status || "";
      });
      const summary = modal.querySelector?.(".tm-batch-summary");
      if (summary) {
        const counts = { success: 0, failed: 0, not_found: 0, cancelled: 0 };
        for (const result of results) {
          if (Object.hasOwn(counts, result.status)) counts[result.status] += 1;
        }
        const text = results.length ? message("downloadResultSummary", counts) : "";
        if (summary.textContent !== text) summary.textContent = text;
      }
      setBatchDownloadButtonsDisabled(state.batchDownloadInProgress);
    }
    return { ensurePostMediaModal, renderPostMediaModal, getModalItemsSnapshot, refreshOpenPostMediaModal, buildModalItemPreviewMarkup, getVideoThumbnailLayout, applyVideoThumbnailLayout, escapeHtml, getPostMediaModalFocusableControls, handlePostMediaModalKeydown, openPostMediaModal, closePostMediaModal, setModalSelection, syncSelectAllState, getModalDownloadItems, setBatchDownloadButtonsDisabled, updateDownloadResults };
  }

  // src/shared/download-tasks.js
  var RETRYABLE_STATUSES = /* @__PURE__ */ new Set(["failed", "not_found"]);
  function summarizeDownloadResults(results) {
    const counts = { success: 0, failed: 0, not_found: 0, cancelled: 0 };
    for (const result of results) {
      if (Object.hasOwn(counts, result.status)) counts[result.status] += 1;
    }
    return counts;
  }
  async function runDownloadTasks({
    items,
    previousResults = [],
    retryOnly = false,
    isActive = () => true,
    signal,
    resolveItem,
    downloadItem,
    onResult = () => {
    },
    delay = async () => {
    },
    getKey = (item) => item.key,
    // Items the person added while this run was going (a thumbnail clicked
    // during a batch). They run after the original ones, once each.
    takeQueuedItems = () => []
  }) {
    const canContinue = () => !signal?.aborted && isActive();
    const results = retryOnly ? previousResults.map((result) => ({ ...result })) : [];
    const previousByKey = new Map(previousResults.map((result) => [result.key, result]));
    const seen = /* @__PURE__ */ new Set();
    const selected = items.filter((item) => {
      const key = getKey(item);
      if (seen.has(key)) return false;
      seen.add(key);
      return !retryOnly || RETRYABLE_STATUSES.has(previousByKey.get(key)?.status);
    });
    const scheduled = new Set(selected.map(getKey));
    const appendQueued = () => {
      const queued = Array.from(takeQueuedItems() || []).filter((item) => {
        const key = getKey(item);
        if (scheduled.has(key)) return false;
        scheduled.add(key);
        return true;
      });
      selected.push(...queued);
      return queued.length > 0;
    };
    let completed = true;
    const record = (item, status, error, completion) => {
      const key = getKey(item);
      const result = { key, item, status, ...error ? { error } : {}, ...completion ? { completion } : {} };
      const existingIndex = results.findIndex((candidate) => candidate.key === key);
      if (existingIndex < 0) results.push(result);
      else results[existingIndex] = result;
      onResult(result, results.slice());
    };
    for (let index = 0; index < selected.length || canContinue() && appendQueued(); index += 1) {
      const item = selected[index];
      if (!canContinue()) {
        completed = false;
        selected.slice(index).forEach((remaining) => record(remaining, "cancelled"));
        break;
      }
      try {
        const resolved = await resolveItem(item);
        if (!canContinue()) {
          completed = false;
          selected.slice(index).forEach((remaining) => record(remaining, "cancelled"));
          break;
        }
        if (!resolved) {
          record(item, "not_found");
          continue;
        }
        const outcome = await downloadItem(resolved, item);
        const succeeded = outcome === true || outcome?.ok === true;
        record(
          item,
          succeeded ? "success" : canContinue() ? "failed" : "cancelled",
          void 0,
          succeeded ? outcome?.completion === "started" ? "started" : "completed" : void 0
        );
      } catch (error) {
        record(item, canContinue() ? "failed" : "cancelled", error?.code || "download_failed");
      }
      if (!canContinue()) {
        completed = false;
        selected.slice(index + 1).forEach((remaining) => record(remaining, "cancelled"));
        break;
      }
      if (index < selected.length - 1) await delay(320);
    }
    return { results, counts: summarizeDownloadResults(results), completed };
  }

  // src/shared/network-policy.js
  var NETWORK_RESPONSE_MAX_BYTES = 2 * 1024 * 1024;
  var CAPTURE_OPERATION_ALLOWLIST = Object.freeze([
    "BarcelonaFeedQuery",
    "BarcelonaFollowingFeedQuery",
    "BarcelonaForYouFeedQuery",
    "BarcelonaPostPageCommentsQuery",
    "BarcelonaPostPageQuery",
    "BarcelonaProfileRepliesTabQuery",
    "BarcelonaProfileThreadsTabQuery",
    "BarcelonaSearchQuery",
    "BarcelonaThreadQuery",
    "BarcelonaTimelineQuery"
  ]);
  var INSPECTABLE_NETWORK_OPERATIONS = new Set(CAPTURE_OPERATION_ALLOWLIST);
  var CAPTURE_OPERATION_FAMILY_PATTERN = /^Barcelona[A-Za-z0-9]{0,60}(?:Feed|PostPage|Thread|Profile|Search|Timeline|RelatedPosts)[A-Za-z0-9]{0,60}Query$/;
  var CAPTURE_OPERATION_EXCLUDED_PATTERN = /Account|Activity|Draft|Inbox|Insight|Login|Message|Notification|Privacy|Security|Setting/i;
  function isAllowedCaptureOperation(operation) {
    if (typeof operation !== "string" || operation.length > 120) return false;
    if (INSPECTABLE_NETWORK_OPERATIONS.has(operation)) return true;
    return CAPTURE_OPERATION_FAMILY_PATTERN.test(operation) && !CAPTURE_OPERATION_EXCLUDED_PATTERN.test(operation);
  }
  var CAPTURE_HOSTS = /* @__PURE__ */ new Set([
    "threads.com",
    "www.threads.com",
    "threads.net",
    "www.threads.net",
    "instagram.com",
    "www.instagram.com"
  ]);
  function defaultPageUrl() {
    return globalThis.location?.href || "https://www.threads.com/";
  }
  function isSensitiveThreadsRoute(urlLike, baseUrl = defaultPageUrl()) {
    try {
      const parsed = new URL(String(urlLike || baseUrl), baseUrl);
      let pathname = parsed.pathname;
      for (let pass = 0; pass < 8; pass += 1) {
        const decoded = decodeURIComponent(pathname);
        if (decoded === pathname) break;
        pathname = decoded;
      }
      if (/%[0-9a-f]{2}/i.test(pathname)) return true;
      const canonicalSegments = [];
      pathname.replace(/\\/g, "/").split("/").forEach((segment) => {
        if (!segment || segment === ".") return;
        if (segment === "..") {
          canonicalSegments.pop();
          return;
        }
        canonicalSegments.push(segment);
      });
      const canonicalPathname = "/" + canonicalSegments.join("/");
      return /^\/(?:accounts?|challenge|direct|inbox|login|messages?|oauth|privacy|security|settings|two_factor)(?:\/|$)/i.test(canonicalPathname);
    } catch {
      return true;
    }
  }
  function isKnownCaptureEndpoint(urlLike, baseUrl = defaultPageUrl()) {
    try {
      const parsed = new URL(String(urlLike || ""), baseUrl);
      return parsed.protocol === "https:" && (!parsed.port || parsed.port === "443") && CAPTURE_HOSTS.has(parsed.hostname.toLowerCase()) && ["/api/graphql", "/graphql/query"].includes(parsed.pathname.replace(/\/$/, ""));
    } catch {
      return false;
    }
  }
  function getHeaderValue(headers, name) {
    if (!headers) return "";
    if (typeof headers.get === "function") return headers.get(name) || "";
    if (typeof headers === "string") {
      const normalizedName = String(name || "").toLowerCase();
      const headerLine = headers.split(/\r?\n/).find((line) => {
        const separatorIndex = line.indexOf(":");
        return separatorIndex > 0 && line.slice(0, separatorIndex).trim().toLowerCase() === normalizedName;
      });
      return headerLine ? headerLine.slice(headerLine.indexOf(":") + 1).trim() : "";
    }
    if (Array.isArray(headers)) {
      return headers.find(([key2]) => String(key2).toLowerCase() === name.toLowerCase())?.[1] || "";
    }
    const key = Object.keys(headers).find((candidate) => candidate.toLowerCase() === name.toLowerCase());
    return key ? headers[key] : "";
  }
  function getOperationsFromBody(body) {
    if (!body) return [];
    const operations = /* @__PURE__ */ new Set();
    const addOperations = (getValues) => {
      ["fb_api_req_friendly_name", "operationName", "operation_name"].forEach((key) => {
        const rawValues = getValues(key);
        const values = Array.isArray(rawValues) ? rawValues : [rawValues];
        values.filter(Boolean).forEach((value) => operations.add(String(value)));
      });
    };
    if (typeof URLSearchParams !== "undefined" && body instanceof URLSearchParams) {
      addOperations((key) => body.getAll(key));
      return Array.from(operations);
    }
    if (typeof FormData !== "undefined" && body instanceof FormData) {
      addOperations((key) => body.getAll(key));
      return Array.from(operations);
    }
    if (typeof body === "object" && !(typeof ArrayBuffer !== "undefined" && body instanceof ArrayBuffer) && !(typeof ArrayBuffer !== "undefined" && ArrayBuffer.isView(body))) {
      addOperations((key) => body[key]);
      return Array.from(operations);
    }
    if (typeof body !== "string") return [];
    try {
      const params = new URLSearchParams(body);
      addOperations((key) => params.getAll(key));
    } catch {
    }
    try {
      const parsed = JSON.parse(body);
      addOperations((key) => parsed?.[key]);
    } catch {
    }
    return Array.from(operations);
  }
  function classifyNetworkCaptureRequest({ url, method = "GET", headers, body, routeUrl }) {
    const pageUrl = routeUrl || defaultPageUrl();
    if (isSensitiveThreadsRoute(pageUrl)) return { allowed: false, reason: "sensitive_route" };
    if (!isKnownCaptureEndpoint(url, pageUrl)) return { allowed: false, reason: "unknown_endpoint" };
    if (!["GET", "POST"].includes(String(method || "GET").toUpperCase())) {
      return { allowed: false, reason: "method_not_allowed" };
    }
    let parsed;
    try {
      parsed = new URL(String(url), pageUrl);
    } catch {
      return { allowed: false, reason: "invalid_url" };
    }
    const declaredOperations = /* @__PURE__ */ new Set();
    const addDeclaredOperation = (value) => {
      const values = Array.isArray(value) ? value : [value];
      values.filter(Boolean).forEach((item) => {
        String(item).split(",").map((part) => part.trim()).filter(Boolean).forEach((part) => declaredOperations.add(part));
      });
    };
    ["fb_api_req_friendly_name", "operationName", "operation_name"].forEach(
      (key) => addDeclaredOperation(parsed.searchParams.getAll(key))
    );
    addDeclaredOperation(getHeaderValue(headers, "x-fb-friendly-name"));
    addDeclaredOperation(getOperationsFromBody(body));
    if (declaredOperations.size !== 1) {
      return {
        allowed: false,
        reason: declaredOperations.size === 0 ? "unknown_operation" : "operation_conflict",
        operation: Array.from(declaredOperations).join(",")
      };
    }
    const [operation] = declaredOperations;
    if (!isAllowedCaptureOperation(operation)) {
      return { allowed: false, reason: "unknown_operation", operation };
    }
    return {
      allowed: true,
      reason: "",
      operation: String(operation),
      requestUrl: parsed.href,
      sourceRouteKey: buildMediaRouteKey(pageUrl)
    };
  }
  function isInspectableResponseMime(contentType) {
    const baseType = String(contentType || "").split(";", 1)[0].trim().toLowerCase();
    return baseType === "application/json" || baseType.endsWith("+json") || baseType === "text/plain" || baseType === "text/javascript" || baseType === "application/javascript" || baseType === "application/x-javascript";
  }
  function getContentLength(headers) {
    const value = Number(getHeaderValue(headers, "content-length"));
    return Number.isFinite(value) && value >= 0 ? value : null;
  }
  function getBoundedResponseMaxBytes(configuredMaxBytes) {
    return Math.min(
      NETWORK_RESPONSE_MAX_BYTES,
      Math.max(1, Number(configuredMaxBytes) || NETWORK_RESPONSE_MAX_BYTES)
    );
  }
  function utf8ByteLength(text) {
    if (typeof TextEncoder === "function") return new TextEncoder().encode(String(text || "")).byteLength;
    return unescape(encodeURIComponent(String(text || ""))).length;
  }
  function getJsonStringByteLength(value, limit = Number.MAX_SAFE_INTEGER) {
    const text = String(value);
    let bytes = 2;
    for (let index = 0; index < text.length; index += 1) {
      const code = text.charCodeAt(index);
      if (code === 34 || code === 92) bytes += 2;
      else if (code <= 31) bytes += 6;
      else if (code <= 127) bytes += 1;
      else if (code <= 2047) bytes += 2;
      else if (code >= 55296 && code <= 56319) {
        const nextCode = text.charCodeAt(index + 1);
        if (nextCode >= 56320 && nextCode <= 57343) {
          bytes += 4;
          index += 1;
        } else bytes += 6;
      } else if (code >= 56320 && code <= 57343) bytes += 6;
      else bytes += 3;
      if (bytes > limit) return bytes;
    }
    return bytes;
  }
  function isJsonValueWithinByteLimit(rootValue, maxBytes) {
    let remaining = maxBytes;
    let nodeCount = 0;
    const visited = /* @__PURE__ */ new WeakSet();
    const stack = [rootValue];
    const consume = (bytes) => (remaining -= bytes) >= 0;
    while (stack.length > 0) {
      const value = stack.pop();
      if (value === null) {
        if (!consume(4)) return false;
        continue;
      }
      const valueType = typeof value;
      if (valueType === "string") {
        if (!consume(getJsonStringByteLength(value, remaining))) return false;
        continue;
      }
      if (valueType === "number") {
        if (!consume(Number.isFinite(value) ? String(value).length : 4)) return false;
        continue;
      }
      if (valueType === "boolean") {
        if (!consume(value ? 4 : 5)) return false;
        continue;
      }
      if (valueType !== "object" || visited.has(value) || typeof value.toJSON === "function") return false;
      visited.add(value);
      if (++nodeCount > 5e4) return false;
      if (Array.isArray(value)) {
        if (!consume(2 + Math.max(0, value.length - 1))) return false;
        for (let index = value.length - 1; index >= 0; index -= 1) stack.push(value[index]);
        continue;
      }
      let keys;
      try {
        keys = Object.keys(value);
      } catch {
        return false;
      }
      if (!consume(2 + Math.max(0, keys.length - 1))) return false;
      for (let index = keys.length - 1; index >= 0; index -= 1) {
        const key = keys[index];
        if (!consume(getJsonStringByteLength(key, remaining) + 1)) return false;
        try {
          stack.push(value[key]);
        } catch {
          return false;
        }
      }
    }
    return true;
  }
  function captureMayContinue(options) {
    if (options?.signal?.aborted) return false;
    return typeof options?.shouldContinue !== "function" || options.shouldContinue() === true;
  }
  function cancelWithoutWaiting(target, reason) {
    try {
      Promise.resolve(target?.cancel?.(reason)).catch(() => {
      });
    } catch {
    }
  }
  function createAbortRace(signal, onAbort) {
    if (!signal) return null;
    let abort;
    const promise = new Promise((_, reject) => {
      abort = () => {
        onAbort?.();
        reject(new Error("capture_stopped"));
      };
      if (signal.aborted) abort();
      else signal.addEventListener("abort", abort, { once: true });
    });
    return {
      promise,
      dispose() {
        signal.removeEventListener?.("abort", abort);
      }
    };
  }
  async function readFetchResponseTextLimited(response, maxBytes, options) {
    if (!captureMayContinue(options)) throw new Error("capture_stopped");
    const clone = response.clone();
    const reader = clone.body?.getReader?.();
    if (!reader) {
      const textPromise = clone.text();
      const abortRace2 = createAbortRace(options?.signal, () => cancelWithoutWaiting(clone.body, "capture_stopped"));
      try {
        const text = abortRace2 ? await Promise.race([textPromise, abortRace2.promise]) : await textPromise;
        if (!captureMayContinue(options)) throw new Error("capture_stopped");
        if (utf8ByteLength(text) > maxBytes) throw new Error("response_too_large");
        return text;
      } finally {
        abortRace2?.dispose();
      }
    }
    const decoder = new TextDecoder();
    let totalBytes = 0;
    let output = "";
    const abortRace = createAbortRace(options?.signal, () => cancelWithoutWaiting(reader, "capture_stopped"));
    try {
      while (true) {
        if (!captureMayContinue(options)) {
          cancelWithoutWaiting(reader, "capture_stopped");
          throw new Error("capture_stopped");
        }
        const readResult = reader.read();
        const { done, value } = abortRace ? await Promise.race([readResult, abortRace.promise]) : await readResult;
        if (!captureMayContinue(options)) {
          cancelWithoutWaiting(reader, "capture_stopped");
          throw new Error("capture_stopped");
        }
        if (done) break;
        totalBytes += value?.byteLength || 0;
        if (totalBytes > maxBytes) {
          cancelWithoutWaiting(reader, "response_too_large");
          throw new Error("response_too_large");
        }
        output += decoder.decode(value, { stream: true });
      }
      return output + decoder.decode();
    } finally {
      abortRace?.dispose();
    }
  }
  async function inspectResponse(response, captureContext, options = {}) {
    if (!captureMayContinue(options)) return false;
    if (!captureContext?.allowed || !response || typeof response.clone !== "function") return false;
    if (response.url && !isKnownCaptureEndpoint(response.url)) return false;
    if (response.status < 200 || response.status >= 300) return false;
    if (!isInspectableResponseMime(response.headers?.get?.("content-type") || "")) return false;
    const maxBytes = getBoundedResponseMaxBytes(options.maxBytes);
    const contentLength = getContentLength(response.headers);
    if (contentLength !== null && contentLength > maxBytes) return false;
    try {
      const text = await readFetchResponseTextLimited(response, maxBytes, options);
      if (!captureMayContinue(options)) return false;
      options.extractor?.(text, captureContext.sourceRouteKey);
      return true;
    } catch {
      return false;
    }
  }
  async function readXhrResponseText(xhr, maxBytes, options) {
    if (!captureMayContinue(options)) return null;
    const responseType = String(xhr.responseType || "").toLowerCase();
    let text;
    if (responseType === "" || responseType === "text") {
      try {
        text = xhr.responseText;
      } catch {
        return null;
      }
    } else if (responseType === "json") {
      if (!isJsonValueWithinByteLimit(xhr.response, maxBytes)) return null;
      try {
        text = JSON.stringify(xhr.response);
      } catch {
        return null;
      }
    } else if (responseType === "blob") {
      const blob = xhr.response;
      if (!blob || blob.size > maxBytes || typeof blob.text !== "function") return null;
      text = await blob.text();
    } else if (responseType === "arraybuffer") {
      const buffer = xhr.response;
      if (!buffer || typeof buffer.byteLength !== "number" || buffer.byteLength > maxBytes) return null;
      text = new TextDecoder().decode(buffer);
    } else return null;
    if (!captureMayContinue(options)) return null;
    return typeof text === "string" && text.length <= maxBytes && utf8ByteLength(text) <= maxBytes ? text : null;
  }
  async function inspectXhrResponse(xhr, captureContext, options = {}) {
    if (!captureMayContinue(options)) return false;
    if (!captureContext?.allowed) return false;
    if (xhr.responseURL && !isKnownCaptureEndpoint(xhr.responseURL)) return false;
    if (Number(xhr.status) < 200 || Number(xhr.status) >= 300) return false;
    if (!isInspectableResponseMime(xhr.getResponseHeader?.("content-type") || "")) return false;
    const maxBytes = getBoundedResponseMaxBytes(options.maxBytes);
    const declaredLength = Number(xhr.getResponseHeader?.("content-length"));
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) return false;
    try {
      const text = await readXhrResponseText(xhr, maxBytes, options);
      if (text === null || !captureMayContinue(options)) return false;
      options.extractor?.(text, captureContext.sourceRouteKey);
      return true;
    } catch {
      return false;
    }
  }

  // src/shared/i18n-messages.js
  var en = Object.freeze({
    enabled: "On",
    disabled: "Off",
    settingsReset: "Threads Plugin settings were reset to defaults.",
    optionPrompt: "{label}\nCurrent value: {milliseconds} ms\nRecommended range: {min}-{max} ms",
    optionUpdated: "{label} was set to {milliseconds} ms.",
    featureOptionMenu: "{mark} {label}: {state}",
    featureOptionToggled: "{label} is now {state}.",
    copyOriginalLinkOption: "Copy Original Link",
    copyPostTextOption: "Copy Post Text",
    batchMediaDownloadOption: "Batch Download Panel",
    perMediaDownloadOption: "Per-image Download Button",
    hoverScanInterval: "Hover Scan Interval",
    layoutRefreshInterval: "Scroll/Resize Refresh Interval",
    backgroundScanInterval: "Background Full Scan Interval",
    intervalMenu: "Set {label}: {milliseconds} ms",
    ignoreHorizontalScrollMenu: "{mark} Ignore Horizontal Carousel Scrolling: {state}",
    ignoreHorizontalScrollToggled: "Ignore Horizontal Carousel Scrolling is now {state}.",
    resetSettings: "Reset Threads Plugin Settings",
    postTextNotFound: "Could not find text for this post.",
    postTextCopied: "Post text copied to the clipboard.",
    copyFailed: "Could not copy to the clipboard. Please try again.",
    postLinkNotFound: "Could not find a link for this post.",
    cleanLinkCopied: "Original link copied to the clipboard.",
    downloadRequested: "Download requested: {filename}",
    downloadStarted: "Download started: {filename}",
    downloadCompleted: "Download completed: {filename}",
    downloadAlreadyRunning: "This media is already downloading. Wait for it to finish.",
    downloadQueued: "Queued: it downloads after the current batch.",
    downloadAlreadyInBatch: "This item is already in the current batch.",
    downloadFailed: "Download failed. Please retry or open the post link manually.",
    resolvingVideoUrl: "Resolving video URL...",
    videoUrlNotFound: "Could not get the video URL. Open the post or reload the page, then try again.",
    downloadMedia: "Download this Threads media",
    cleanLinkMenuLabel: "Original Link",
    cleanLinkAction: "Copy the original link without tracking parameters",
    copyCleanLink: "Copy Original Link",
    copyPostText: "Copy Post Text",
    openMediaDownloader: "Open Threads Plugin",
    modalTitle: "Threads Plugin",
    close: "Close",
    downloadSelected: "Download Selected",
    downloadAll: "Download All",
    retryFailed: "Retry Failed Items",
    downloadResultSuccess: "Successful",
    downloadResultStarted: "Handed to the browser for download",
    downloadResultCompleted: "Download completed",
    downloadResultFailed: "Failed — retry available",
    downloadResultNotFound: "Media not found — retry available",
    downloadResultCancelled: "Cancelled",
    downloadResultQueued: "Queued",
    downloadResultSummary: "{success} successful · {failed} failed · {not_found} media not found · {cancelled} cancelled",
    selectAll: "Select All",
    postIdLabel: "Post ID",
    noMedia: "No downloadable images or videos were found in the main post.",
    video: "Video",
    photo: "Photo",
    mediaLabel: "{type} {index}",
    openPreview: "Open preview",
    pickerDisabled: "Batch downloading is currently turned off.",
    nothingSelected: "No media selected.",
    preparingDownloads: "Preparing {count} media download(s)...",
    mediaLinkNotFound: "Could not find the download link for {type} {index}."
  });
  var zhTW = Object.freeze({
    enabled: "開啟",
    disabled: "關閉",
    settingsReset: "Threads Plugin 設定已還原預設。",
    optionPrompt: "{label}\n目前值：{milliseconds} ms\n建議範圍：{min}-{max} ms",
    optionUpdated: "{label} 已設定為 {milliseconds} ms。",
    featureOptionMenu: "{mark} {label}：{state}",
    featureOptionToggled: "{label}已{state}。",
    copyOriginalLinkOption: "複製原始連結",
    copyPostTextOption: "複製本文",
    batchMediaDownloadOption: "批次下載面板",
    perMediaDownloadOption: "單張下載按鈕（圖片左上角）",
    hoverScanInterval: "游標停留掃描間隔",
    layoutRefreshInterval: "捲動／調整視窗大小後的更新間隔",
    backgroundScanInterval: "背景完整掃描間隔",
    intervalMenu: "設定 {label}：{milliseconds} ms",
    ignoreHorizontalScrollMenu: "{mark} 忽略橫向輪播捲動：{state}",
    ignoreHorizontalScrollToggled: "忽略橫向輪播捲動已{state}。",
    resetSettings: "還原 Threads Plugin 預設設定",
    postTextNotFound: "找不到這則貼文的文字。",
    postTextCopied: "這則貼文的文字已複製到剪貼簿。",
    copyFailed: "無法複製到剪貼簿，請重試。",
    postLinkNotFound: "找不到這則貼文的連結。",
    cleanLinkCopied: "已複製原始連結（已去除追蹤碼）。",
    downloadRequested: "已提出下載要求：{filename}",
    downloadStarted: "已開始下載：{filename}",
    downloadCompleted: "下載完成：{filename}",
    downloadAlreadyRunning: "這個媒體正在下載中，請等它完成。",
    downloadQueued: "已排入佇列，這一批下載完後接著下載。",
    downloadAlreadyInBatch: "這一項已經在這一批下載中。",
    downloadFailed: "下載失敗，請重試或手動開啟貼文連結。",
    resolvingVideoUrl: "正在解析影片 URL…",
    videoUrlNotFound: "無法取得影片網址，請點進該貼文或重新整理頁面後再試一次。",
    downloadMedia: "下載這個 Threads 媒體",
    cleanLinkMenuLabel: "原始連結",
    cleanLinkAction: "複製去除追蹤碼的原始連結",
    copyCleanLink: "複製原始連結（去除追蹤碼）",
    copyPostText: "複製這則貼文文字",
    openMediaDownloader: "開啟 Threads Plugin",
    modalTitle: "Threads Plugin",
    close: "關閉",
    downloadSelected: "下載選取項目",
    downloadAll: "下載全部",
    retryFailed: "只重試失敗項目",
    downloadResultSuccess: "成功",
    downloadResultStarted: "已交由瀏覽器下載",
    downloadResultCompleted: "下載完成",
    downloadResultFailed: "下載失敗，可重試",
    downloadResultNotFound: "找不到媒體，可重試",
    downloadResultCancelled: "已取消",
    downloadResultQueued: "排隊中",
    downloadResultSummary: "成功 {success} 項・失敗 {failed} 項・找不到媒體 {not_found} 項・已取消 {cancelled} 項",
    selectAll: "全選",
    postIdLabel: "貼文 ID",
    noMedia: "目前沒有在主貼文中找到可下載的圖片或影片。",
    video: "影片",
    photo: "相片",
    mediaLabel: "{type} {index}",
    openPreview: "開啟預覽",
    pickerDisabled: "批次下載面板目前已關閉。",
    nothingSelected: "尚未選取任何項目。",
    preparingDownloads: "正在準備 {count} 個媒體下載…",
    mediaLinkNotFound: "找不到{type} {index} 的下載連結。"
  });
  var SHARED_UI_MESSAGES = Object.freeze({
    en,
    "zh-TW": zhTW
  });

  // src/shared/threads-runtime.js
  var MAX_STRUCTURED_RECORDS_PER_ROUTE = 512;
  var MAX_POST_COUNTERS_PER_ROUTE = 160;
  async function createThreadsRuntime({
    platform,
    captureSource = globalThis.window,
    document = globalThis.document,
    window = globalThis.window,
    initialOptions,
    clock = globalThis,
    message = createMessageFormatter({ locale: "zh-TW", catalogs: SHARED_UI_MESSAGES })
  }) {
    if (!platform) throw new TypeError("platform adapter is required");
    const IS_NODE_RUNTIME2 = !document || !window;
    const STYLE_ID = "tm-target-downloader-style";
    const TOAST_ID = "tm-target-downloader-toast";
    const BUTTON_CLASS = "tm-target-download-button";
    const POST_TOOL_CLASS = "tm-post-media-tool-button";
    const COPY_TOOL_CLASS = "tm-post-copy-tool-button";
    const LINK_TOOL_CLASS = "tm-post-link-tool-button";
    const VIEWER_TOOL_CLASS = "tm-viewer-media-tool-button";
    const VIEWER_DOCK_TOOL_CLASS = "tm-viewer-dock-tool";
    const CLEAN_LINK_MENU_CLASS = "tm-clean-link-menu-item";
    const POST_BOUNDARY_SELECTOR = 'article,[role="article"],[data-pressable-container]';
    const THREADS_SHARE_GLYPH_PREFIX_TOKENS = [
      "M",
      7.2474,
      1.49853,
      "C",
      4.18324,
      -0.187039,
      0.600262,
      2.64309,
      1.53038,
      6.01431
    ];
    const THREADS_REPLY_GLYPH_PREFIX_TOKENS = ["M", 12, 3, "a", 9, 9];
    const THREADS_REPLY_GLYPH_RUN_TOKENS = ["c", 1.414, 0, 2.75, -0.325, 3.937, -0.904];
    const THREADS_REPLIED_GLYPH_PREFIX_TOKENS = ["M", 12, 1, "C", 18.0654, 1, 23, 5.93457];
    const THREADS_REPLIED_GLYPH_RUN_TOKENS = ["L", 22.9834, 21.8203];
    const THREADS_REPOST_GLYPH_PREFIX_TOKENS = ["M", 4.516, 6.999, "a", 8.99, 8.99];
    const THREADS_REPOST_GLYPH_RUN_TOKENS = ["C", 8.278, 1, 4.99, 2.848, 3, 5.674, "V", 3];
    const CLEAN_LINK_ICON_PATH = "M245.14 352.14c8.49-8.49 22.27-8.49 30.76 0 8.5 8.5 8.5 22.27 0 30.76l-58.53 58.54c-20.35 20.34-47.15 30.51-73.94 30.51s-53.6-10.17-73.94-30.51c-20.34-20.35-30.52-47.15-30.52-73.94 0-26.78 10.18-53.6 30.52-73.94l58.53-58.53c8.5-8.5 22.27-8.5 30.77 0 8.49 8.49 8.49 22.27 0 30.76l-58.54 58.53c-11.84 11.85-17.77 27.51-17.77 43.18 0 15.67 5.93 31.33 17.77 43.17 11.85 11.85 27.51 17.78 43.18 17.78 15.67 0 31.33-5.93 43.17-17.77l58.54-58.54zm46.1-92.68c8.47 8.48 8.47 22.24 0 30.71-8.48 8.47-22.23 8.47-30.71 0l-39.78-39.78c-8.47-8.48-8.47-22.23 0-30.71 8.48-8.47 22.23-8.47 30.71 0l39.78 39.78zm45.28 245.07-25.07 5.19c-3.24.66-6.43-1.44-7.09-4.68l-16.18-78.09a6.006 6.006 0 0 1 4.66-7.11l25.05-5.29c3.27-.65 6.45 1.44 7.11 4.69l16.21 78.2c.66 3.25-1.44 6.43-4.69 7.09zM178.82 6.26 203.39.18c3.22-.8 6.48 1.17 7.28 4.38l19.46 77.29c.8 3.23-1.16 6.5-4.39 7.31l-24.8 6.28c-3.23.8-6.5-1.16-7.31-4.38l-19.46-77.43c-.81-3.23 1.16-6.5 4.38-7.31l.27-.06zm264.17 419.63-17.86 18.43a6.03 6.03 0 0 1-8.52 0l-57.22-55.51a6.015 6.015 0 0 1-.11-8.5l17.8-18.39c2.32-2.38 6.13-2.44 8.51-.12l57.28 55.58a6.027 6.027 0 0 1 .12 8.51zm68.81-112.11-6.62 24.69c-.85 3.21-4.15 5.12-7.37 4.26l-77.08-20.62c-3.22-.86-5.12-4.16-4.27-7.38l6.64-24.72c.86-3.21 4.16-5.12 7.38-4.27l77.05 20.67c3.21.85 5.12 4.16 4.27 7.37zM.38 201.65l6.97-24.15a6.025 6.025 0 0 1 7.42-4.11l76.66 21.79c3.2.91 5.05 4.25 4.15 7.45l-6.96 24.61a6.034 6.034 0 0 1-7.42 4.17L4.38 209.55a6.035 6.035 0 0 1-4.15-7.45l.15-.45zM65.14 87.17l17.84-17.81c2.35-2.34 6.17-2.33 8.51.02l56.38 56.41c2.33 2.35 2.33 6.15 0 8.49l-18.06 18.11a6.014 6.014 0 0 1-8.5.02L64.85 95.97a6.03 6.03 0 0 1 0-8.52l.29-.28zm200.98 71.28c-8.49 8.5-22.27 8.5-30.76 0-8.5-8.49-8.5-22.26 0-30.76l59.26-59.26 1.38-1.27c20.23-19.51 46.43-29.26 72.56-29.26 26.78 0 53.58 10.18 73.93 30.53 20.35 20.35 30.53 47.16 30.53 73.94 0 26.79-10.18 53.59-30.52 73.94l-59.26 59.26c-8.5 8.49-22.27 8.49-30.77 0-8.49-8.49-8.49-22.27 0-30.76l59.27-59.27c11.84-11.84 17.77-27.5 17.77-43.17 0-15.67-5.93-31.33-17.77-43.17-11.86-11.86-27.52-17.79-43.18-17.79-15.3 0-30.55 5.59-42.22 16.76l-60.22 60.28z";
    const MODAL_ID = "tm-post-media-modal";
    const LOG_PREFIX = "[Threads Target Downloader]";
    const SCAN_DEBOUNCE_MS = 400;
    const MIN_MEDIA_SIZE = 96;
    const MAX_POST_CONTEXT_ANCESTORS = 24;
    const DOWNLOAD_TIMEOUT_MS = 3e4;
    const DOWNLOAD_WATCHDOG_MS = 35e3;
    const BLOB_DOWNLOAD_WATCHDOG_MS = 15 * 60 * 1e3;
    const SHARE_CONTEXT_TIMEOUT_MS = 12e3;
    const USER_ACTIVATION_TOKEN_MAX_AGE_MS = 10 * 60 * 1e3;
    const POST_REFETCH_TIMEOUT_MS = 1e4;
    const POST_REFETCH_COOLDOWN_MS = 3e4;
    const POST_REFETCH_MAX_CHARS = 6 * 1024 * 1024;
    const trustedActivationTokens = /* @__PURE__ */ new WeakSet();
    const USER_OPTIONS = { ...normalizeOptions(initialOptions || DEFAULT_OPTIONS) };
    let started = false;
    let stopped = false;
    const state = {
      buttonByElement: /* @__PURE__ */ new WeakMap(),
      elementByButton: /* @__PURE__ */ new WeakMap(),
      downloadsByButton: /* @__PURE__ */ new WeakMap(),
      liveButtons: /* @__PURE__ */ new Set(),
      postCounters: /* @__PURE__ */ new Map(),
      videoUrlsByPostId: /* @__PURE__ */ new Map(),
      imageUrlsByPostId: /* @__PURE__ */ new Map(),
      structuredMediaItemsByPostId: /* @__PURE__ */ new Map(),
      // Captions as written, from page data; bounded like the media records.
      captionsByPostId: /* @__PURE__ */ new Map(),
      postRefetches: /* @__PURE__ */ new Map(),
      captureRouteGeneration: "",
      scannedScriptContents: /* @__PURE__ */ new WeakMap(),
      mediaRouteKey: "",
      hoverButton: null,
      hoverElement: null,
      hoverMoveRaf: 0,
      hoverScanTimer: 0,
      lastHoverScanAt: 0,
      pendingHoverPoint: null,
      pointerDragActive: false,
      hideTimer: 0,
      detailButton: null,
      viewerPickerButton: null,
      viewerDockTools: [],
      detailUiCache: null,
      modalReturnFocus: null,
      copyButtonByRoot: /* @__PURE__ */ new WeakMap(),
      copyButtonByShare: /* @__PURE__ */ new WeakMap(),
      copyContextByButton: /* @__PURE__ */ new WeakMap(),
      liveCopyButtons: /* @__PURE__ */ new Set(),
      linkButtonByRoot: /* @__PURE__ */ new WeakMap(),
      linkButtonByShare: /* @__PURE__ */ new WeakMap(),
      linkContextByButton: /* @__PURE__ */ new WeakMap(),
      liveLinkButtons: /* @__PURE__ */ new Set(),
      detailRoute: "",
      modalItems: [],
      scanTimer: 0,
      pendingScanNetworkRefresh: false,
      rafRefresh: 0,
      layoutRefreshTimer: 0,
      lastLayoutRefreshAt: 0,
      backgroundScanIntervalId: 0,
      refreshDeferredWhileHidden: false,
      pendingLayoutFullRefresh: false,
      scrollPositions: /* @__PURE__ */ new WeakMap(),
      disposeSettingsUi: null,
      disposeStyles: null,
      pendingShareContext: null,
      cleanLinkMenuTimer: 0,
      nativeShareCloseTimer: 0,
      // What the open picker shows: the batch of the current page, if any.
      batchDownloadInProgress: false,
      batchResults: [],
      activeBatch: null,
      // Every batch still running, including ones left behind on other pages.
      batches: /* @__PURE__ */ new Set(),
      listenerDisposers: [],
      observer: null,
      initObserverTimer: 0,
      startupTimers: [],
      uninstallNetworkCapture: null,
      lifecycleController: new AbortController(),
      diagnostics: {
        observerCallbacks: 0,
        fullRefreshes: 0,
        pausedPeriodicRefreshes: 0,
        hiddenDeferredRefreshes: 0,
        networkPayloadParses: 0,
        routeTransitions: 0
      }
    };
    const {
      renderPostMediaModal,
      refreshOpenPostMediaModal,
      buildModalItemPreviewMarkup,
      getVideoThumbnailLayout,
      escapeHtml,
      handlePostMediaModalKeydown,
      openPostMediaModal,
      closePostMediaModal,
      getModalDownloadItems,
      setBatchDownloadButtonsDisabled,
      updateDownloadResults
    } = createMediaDialog({
      document,
      window,
      state,
      message: (...args) => message(...args),
      modalId: MODAL_ID,
      getCurrentDetailPostInfo: getPickerPostInfo,
      getMediaUrlIdentity,
      collectDetailPostMediaItems,
      scanInlineScriptsForVideoUrls,
      isBatchMediaDownloadEnabled,
      cleanupDetailButton,
      toast,
      createUserActivationToken,
      isModalControlIntent,
      downloadModalItems,
      getDownloadTaskKey
    });
    const { extractPostBlockText, getPostBlockTextBoundary } = createPostTextExtractor({
      window,
      minMediaSize: MIN_MEDIA_SIZE,
      injectedUiSelector: `.${POST_TOOL_CLASS}, .${COPY_TOOL_CLASS}, .${LINK_TOOL_CLASS}, .${VIEWER_TOOL_CLASS}, .${BUTTON_CLASS}, #${MODAL_ID}`,
      isDownloadableMedia: isDownloadableHoverMedia,
      isInsideNestedPostBlock,
      findBestPostInfoInNode,
      findPostInfoInNode
    });
    function listen(target, type, handler, options) {
      target.addEventListener(type, handler, options);
      state.listenerDisposers.push(() => target.removeEventListener(type, handler, options));
    }
    function saveUserOptions(changedKeys) {
      Promise.resolve(platform.saveOptions(normalizeOptions(USER_OPTIONS), { changedKeys })).catch((error) => {
        warn("Saving options failed", error);
      });
    }
    function setUserOption(key, value) {
      if (!(key in DEFAULT_OPTIONS)) return;
      Object.assign(USER_OPTIONS, normalizeOptions({ ...USER_OPTIONS, [key]: value }));
      saveUserOptions([key]);
      applyUserOptions();
      void registerUserOptionMenu();
    }
    function resetUserOptions() {
      Object.assign(USER_OPTIONS, DEFAULT_OPTIONS);
      saveUserOptions();
      applyUserOptions();
      void registerUserOptionMenu();
      toast(message("settingsReset"));
    }
    function promptNumberOption(key, label, min, max) {
      const currentValue = USER_OPTIONS[key];
      const input = window.prompt(message("optionPrompt", { label, milliseconds: currentValue, min, max }), String(currentValue));
      if (input == null) return;
      const normalized = normalizeOptions({ ...USER_OPTIONS, [key]: input })[key];
      setUserOption(key, normalized);
      toast(message("optionUpdated", { label, milliseconds: normalized }));
    }
    function applyUserOptions() {
      clearHoverScanQueue();
      window.clearTimeout(state.layoutRefreshTimer);
      state.layoutRefreshTimer = 0;
      state.scrollPositions = /* @__PURE__ */ new WeakMap();
      startBackgroundScanInterval();
      if (!isBatchMediaDownloadEnabled()) {
        cancelBatchWork();
        cleanupDetailButton();
      }
      if (!isPerMediaDownloadEnabled()) cleanupPerMediaDownloadButton();
      if (!isCopyPostTextEnabled()) cleanupTextCopyButtons();
      if (!isCopyOriginalLinkEnabled()) {
        cleanupOriginalLinkButtons();
        clearNativeShareContext("option_disabled");
        removeInjectedCleanLinkMenuItems();
      }
      refreshButtons({ scanNetwork: false });
    }
    function createFeatureOptionCommand(key, labelKey) {
      const label = message(labelKey);
      const enabled = USER_OPTIONS[key] !== false;
      return {
        label: message("featureOptionMenu", {
          mark: enabled ? "✓" : "□",
          label,
          state: message(enabled ? "enabled" : "disabled")
        }),
        run: () => {
          setUserOption(key, !USER_OPTIONS[key]);
          toast(message("featureOptionToggled", {
            label,
            state: message(USER_OPTIONS[key] ? "enabled" : "disabled")
          }));
        }
      };
    }
    async function registerUserOptionMenu() {
      state.disposeSettingsUi?.();
      state.disposeSettingsUi = await platform.installSettingsUi({
        commands: [
          createFeatureOptionCommand("enableCopyOriginalLink", "copyOriginalLinkOption"),
          createFeatureOptionCommand("enableCopyPostText", "copyPostTextOption"),
          createFeatureOptionCommand("enableBatchMediaDownload", "batchMediaDownloadOption"),
          createFeatureOptionCommand("enablePerMediaDownload", "perMediaDownloadOption"),
          { label: message("intervalMenu", { label: message("hoverScanInterval"), milliseconds: USER_OPTIONS.hoverScanIntervalMs }), run: () => promptNumberOption("hoverScanIntervalMs", message("hoverScanInterval"), 0, 2e3) },
          { label: message("intervalMenu", { label: message("layoutRefreshInterval"), milliseconds: USER_OPTIONS.layoutRefreshIntervalMs }), run: () => promptNumberOption("layoutRefreshIntervalMs", message("layoutRefreshInterval"), 0, 5e3) },
          { label: message("intervalMenu", { label: message("backgroundScanInterval"), milliseconds: USER_OPTIONS.backgroundScanIntervalMs }), run: () => promptNumberOption("backgroundScanIntervalMs", message("backgroundScanInterval"), 3e3, 6e4) },
          {
            label: message("ignoreHorizontalScrollMenu", { mark: USER_OPTIONS.ignoreHorizontalOnlyScroll ? "✓" : "□", state: message(USER_OPTIONS.ignoreHorizontalOnlyScroll ? "enabled" : "disabled") }),
            run: () => {
              setUserOption("ignoreHorizontalOnlyScroll", !USER_OPTIONS.ignoreHorizontalOnlyScroll);
              toast(message("ignoreHorizontalScrollToggled", { state: message(USER_OPTIONS.ignoreHorizontalOnlyScroll ? "enabled" : "disabled") }));
            }
          },
          { label: message("resetSettings"), run: resetUserOptions }
        ]
      });
    }
    const PLUGIN_CSS = `
        .${BUTTON_CLASS} {
            position: fixed !important;
            z-index: 2147483647 !important;
            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;
            width: 34px !important;
            min-width: 34px !important;
            height: 34px !important;
            border: 1px solid rgba(255, 255, 255, 0.45) !important;
            border-radius: 999px !important;
            padding: 0 !important;
            color: #fff !important;
            background: rgba(0, 0, 0, 0.72) !important;
            box-shadow: 0 4px 16px rgba(0, 0, 0, 0.26) !important;
            font: 800 18px/1 system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif !important;
            letter-spacing: 0 !important;
            text-align: center !important;
            white-space: nowrap !important;
            cursor: pointer !important;
            user-select: none !important;
            pointer-events: auto !important;
            backdrop-filter: blur(6px) !important;
            opacity: 1 !important;
        }

        .${BUTTON_CLASS} svg {
            width: 20px !important;
            height: 20px !important;
            display: block !important;
            fill: none !important;
            stroke: currentColor !important;
            stroke-width: 1.75 !important;
            stroke-linecap: round !important;
            stroke-linejoin: round !important;
            pointer-events: none !important;
            flex: 0 0 auto !important;
        }

        .${BUTTON_CLASS}:hover {
            background: rgba(0, 0, 0, 0.9) !important;
        }

        .${BUTTON_CLASS}[data-tm-busy="1"] {
            opacity: 0.68 !important;
            cursor: wait !important;
        }

        .${BUTTON_CLASS}[data-tm-hidden="1"] {
            display: none !important;
        }

        .${POST_TOOL_CLASS},
        .${COPY_TOOL_CLASS},
        .${LINK_TOOL_CLASS} {
            width: 40px !important;
            height: 36px !important;
            min-width: 40px !important;
            flex: 0 0 40px !important;
            border: 0 !important;
            border-radius: 999px !important;
            padding: 0 !important;
            /* Follow the page theme, including changes without a reload. */
            color: inherit !important;
            background: transparent !important;
            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;
            align-self: center !important;
            cursor: pointer !important;
            pointer-events: auto !important;
            vertical-align: middle !important;
            margin: 0 !important;
            line-height: 1 !important;
        }

        .tm-post-media-tool-slot {
            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;
            width: 40px !important;
            height: 36px !important;
            min-width: 40px !important;
            flex: 0 0 40px !important;
            vertical-align: middle !important;
        }

        /* Scope theme colors to updated controls so an older co-installed
           build cannot override them with its single-class !important rule. */
        .${POST_TOOL_CLASS}[data-tm-theme-aware="1"],
        .${COPY_TOOL_CLASS}[data-tm-theme-aware="1"],
        .${LINK_TOOL_CLASS}[data-tm-theme-aware="1"] {
            /* The native reply, repost, share and save icons use Threads'
               charcoal icon token (light rgb(66,66,66), dark rgb(204,204,204)). */
            color: var(--barcelona-charcoal-icon, var(--icon-primary, var(--text-primary, inherit))) !important;
        }

        .${POST_TOOL_CLASS}[data-tm-theme-aware="1"]:hover,
        .${COPY_TOOL_CLASS}[data-tm-theme-aware="1"]:hover,
        .${LINK_TOOL_CLASS}[data-tm-theme-aware="1"]:hover {
            background: color-mix(in srgb, currentColor 8%, transparent) !important;
        }

        .tm-post-media-tool-fallback {
            display: flex !important;
            justify-content: flex-start !important;
            align-items: center !important;
            min-height: 38px !important;
            margin-top: 8px !important;
        }

        .${POST_TOOL_CLASS} svg,
        .${COPY_TOOL_CLASS} svg,
        .${LINK_TOOL_CLASS} svg {
            width: 20px !important;
            height: 20px !important;
            display: block !important;
            fill: none !important;
            stroke: currentColor !important;
            stroke-width: 1.75 !important;
            stroke-linecap: round !important;
            stroke-linejoin: round !important;
            transform: translateY(0.5px) !important;
            pointer-events: none !important;
        }

        /* Built like the fullscreen viewer's close control: a transparent hit
           area that grows slightly on hover, holding a smaller circle. Sizes,
           edge, shadow and colors are copied from that close control, so the
           two read as one set; the values below are its measured defaults. */
        .${VIEWER_TOOL_CLASS} {
            position: absolute !important;
            z-index: 1 !important;
            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;
            box-sizing: border-box !important;
            width: var(--tm-viewer-size, 48px) !important;
            height: var(--tm-viewer-size, 48px) !important;
            min-width: 0 !important;
            margin: 0 !important;
            padding: 0 !important;
            border: 0 !important;
            border-radius: 50% !important;
            color: var(--tm-viewer-fg, rgb(243, 245, 247)) !important;
            background: transparent !important;
            cursor: pointer !important;
            pointer-events: auto !important;
            line-height: 1 !important;
            transition: transform 0.2s ease !important;
        }

        .${VIEWER_TOOL_CLASS}:hover {
            transform: scale(1.07) !important;
        }

        .${VIEWER_TOOL_CLASS} .tm-viewer-circle {
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            box-sizing: border-box !important;
            width: var(--tm-viewer-circle, 40px) !important;
            height: var(--tm-viewer-circle, 40px) !important;
            border-radius: 50% !important;
            border: var(--tm-viewer-edge-width, 0.666667px) var(--tm-viewer-edge-style, solid) var(--tm-viewer-edge, rgba(243, 245, 247, 0.2)) !important;
            box-shadow: var(--tm-viewer-shadow, rgba(0, 0, 0, 0.1) 0px 8px 16px 0px) !important;
            background: var(--tm-viewer-bg, rgba(51, 54, 56, 0.7)) !important;
            pointer-events: none !important;
        }

        .${VIEWER_TOOL_CLASS}:hover .tm-viewer-circle {
            background: var(--tm-viewer-hover-bg, rgba(77, 77, 77, 0.85)) !important;
        }

        .${VIEWER_TOOL_CLASS} svg {
            width: var(--tm-viewer-icon, 20px) !important;
            height: var(--tm-viewer-icon, 20px) !important;
            display: block !important;
            fill: none !important;
            stroke: currentColor !important;
            stroke-width: 2 !important;
            stroke-linecap: round !important;
            stroke-linejoin: round !important;
            pointer-events: none !important;
        }

        #${MODAL_ID} {
            /* Light theme tokens; data-tm-theme="dark" swaps them to follow the page. */
            --tm-bg: #ffffff;
            --tm-surface: #f4f4f5;
            --tm-tile: #ececee;
            --tm-text: #0f0f10;
            --tm-muted: #6b6b70;
            --tm-border: rgba(0, 0, 0, 0.08);
            --tm-border-strong: rgba(0, 0, 0, 0.16);
            --tm-hover: rgba(0, 0, 0, 0.05);
            --tm-accent: #0a84ff;
            --tm-success: #1a7f37;
            --tm-danger: #d1242f;
            --tm-backdrop: rgba(15, 15, 16, 0.5);
            --tm-shadow: 0 24px 80px rgba(0, 0, 0, 0.22), 0 2px 8px rgba(0, 0, 0, 0.08);
            position: fixed !important;
            inset: 0 !important;
            z-index: 2147483647 !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            padding: 16px !important;
            box-sizing: border-box !important;
            /* No backdrop blur: autoplaying feed videos behind it would force a
               full-screen re-blur every frame and make the dialog sluggish. */
            background: var(--tm-backdrop) !important;
            color: var(--tm-text) !important;
            color-scheme: light !important;
            font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif !important;
            font-size: 14px !important;
            line-height: 1.4 !important;
            letter-spacing: 0 !important;
            animation: tm-modal-fade 140ms ease-out !important;
        }

        #${MODAL_ID}[data-tm-theme="dark"] {
            --tm-bg: #181818;
            --tm-surface: #212121;
            --tm-tile: #2a2a2a;
            --tm-text: #f3f5f7;
            --tm-muted: #9a9a9f;
            --tm-border: rgba(255, 255, 255, 0.08);
            --tm-border-strong: rgba(255, 255, 255, 0.18);
            --tm-hover: rgba(255, 255, 255, 0.07);
            --tm-accent: #3b9bff;
            --tm-success: #4ac26b;
            --tm-danger: #ff6b6b;
            --tm-backdrop: rgba(0, 0, 0, 0.7);
            --tm-shadow: 0 24px 80px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(255, 255, 255, 0.04);
            color-scheme: dark !important;
        }

        @keyframes tm-modal-fade {
            from { opacity: 0; }
            to { opacity: 1; }
        }

        @keyframes tm-modal-rise {
            from { opacity: 0; transform: translateY(8px) scale(0.985); }
            to { opacity: 1; transform: none; }
        }

        #${MODAL_ID}[data-tm-hidden="1"] {
            display: none !important;
        }

        #${MODAL_ID} *,
        #${MODAL_ID} *::before,
        #${MODAL_ID} *::after {
            box-sizing: border-box !important;
        }

        #${MODAL_ID} button {
            font-family: inherit !important;
            letter-spacing: 0 !important;
        }

        #${MODAL_ID} button:focus-visible,
        #${MODAL_ID} input:focus-visible {
            outline: 2px solid var(--tm-accent) !important;
            outline-offset: 2px !important;
        }

        /* The dialog only holds focus while a busy control is disabled. */
        #${MODAL_ID} .tm-modal:focus {
            outline: none !important;
        }

        #${MODAL_ID} svg {
            display: block !important;
            fill: none !important;
            stroke: currentColor !important;
            stroke-width: 2 !important;
            stroke-linecap: round !important;
            stroke-linejoin: round !important;
            pointer-events: none !important;
            flex: 0 0 auto !important;
        }

        #${MODAL_ID} .tm-modal {
            width: min(680px, 100%) !important;
            max-height: min(760px, calc(100vh - 32px)) !important;
            background: var(--tm-bg) !important;
            border: 1px solid var(--tm-border) !important;
            border-radius: 20px !important;
            box-shadow: var(--tm-shadow) !important;
            overflow: hidden !important;
            display: flex !important;
            flex-direction: column !important;
            animation: tm-modal-rise 180ms cubic-bezier(0.2, 0.8, 0.2, 1) !important;
        }

        /* Title centered; equal side columns keep it centered despite the close button. */
        #${MODAL_ID} .tm-modal-head {
            display: grid !important;
            grid-template-columns: 36px minmax(0, 1fr) 36px !important;
            align-items: center !important;
            gap: 12px !important;
            padding: 14px 16px !important;
        }

        #${MODAL_ID} .tm-head-text {
            grid-column: 2 !important;
            min-width: 0 !important;
            display: flex !important;
            align-items: baseline !important;
            justify-content: center !important;
            flex-wrap: wrap !important;
            gap: 2px 10px !important;
            text-align: center !important;
        }

        #${MODAL_ID} .tm-modal-title {
            font-size: 18px !important;
            font-weight: 700 !important;
            line-height: 1.25 !important;
            color: var(--tm-text) !important;
        }

        /* The post ID stays in the DOM for diagnostics and tests, but is not shown. */
        #${MODAL_ID} .tm-modal-subtitle {
            display: none !important;
        }

        #${MODAL_ID} .tm-close {
            grid-column: 3 !important;
            width: 36px !important;
            height: 36px !important;
            display: grid !important;
            place-items: center !important;
            padding: 0 !important;
            border: 0 !important;
            border-radius: 999px !important;
            background: var(--tm-surface) !important;
            color: var(--tm-text) !important;
            cursor: pointer !important;
            transition: background 120ms ease !important;
        }

        #${MODAL_ID} .tm-close:hover {
            background: var(--tm-tile) !important;
        }

        #${MODAL_ID} .tm-close svg {
            width: 18px !important;
            height: 18px !important;
        }

        #${MODAL_ID} .tm-toolbar {
            display: flex !important;
            align-items: center !important;
            justify-content: space-between !important;
            flex-wrap: wrap !important;
            gap: 10px 16px !important;
            padding: 10px 22px 12px !important;
            border-top: 1px solid var(--tm-border) !important;
            border-bottom: 1px solid var(--tm-border) !important;
        }

        #${MODAL_ID} .tm-select-row {
            display: inline-flex !important;
            align-items: center !important;
            gap: 10px !important;
            min-height: 38px !important;
            font-size: 15px !important;
            font-weight: 600 !important;
            color: var(--tm-text) !important;
            cursor: pointer !important;
            user-select: none !important;
        }

        #${MODAL_ID} .tm-select-count {
            padding: 2px 8px !important;
            border-radius: 999px !important;
            background: var(--tm-surface) !important;
            color: var(--tm-muted) !important;
            font-size: 12px !important;
            font-weight: 600 !important;
            font-variant-numeric: tabular-nums !important;
        }

        #${MODAL_ID} .tm-select-count:empty {
            display: none !important;
        }

        #${MODAL_ID} input[type="checkbox"] {
            width: 20px !important;
            height: 20px !important;
            margin: 0 !important;
            accent-color: var(--tm-accent) !important;
            cursor: pointer !important;
        }

        #${MODAL_ID} .tm-select-row:has(input:disabled) {
            opacity: 0.45 !important;
            cursor: default !important;
        }

        #${MODAL_ID} input[type="checkbox"]:disabled {
            cursor: default !important;
        }

        #${MODAL_ID} .tm-actions {
            display: flex !important;
            align-items: center !important;
            justify-content: flex-end !important;
            flex-wrap: wrap !important;
            gap: 8px !important;
            margin-left: auto !important;
        }

        #${MODAL_ID} .tm-actions button {
            min-height: 38px !important;
            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;
            border: 1px solid var(--tm-border-strong) !important;
            border-radius: 10px !important;
            padding: 0 16px !important;
            background: transparent !important;
            color: var(--tm-text) !important;
            font-size: 14px !important;
            font-weight: 600 !important;
            line-height: 1 !important;
            white-space: nowrap !important;
            cursor: pointer !important;
            transition: background 120ms ease, opacity 120ms ease, transform 80ms ease !important;
        }

        #${MODAL_ID} .tm-actions button:hover:not(:disabled) {
            background: var(--tm-hover) !important;
        }

        #${MODAL_ID} .tm-actions button:active:not(:disabled) {
            transform: scale(0.97) !important;
        }

        #${MODAL_ID} .tm-actions button[data-action="download-selected"] {
            border-color: var(--tm-text) !important;
            background: var(--tm-text) !important;
            color: var(--tm-bg) !important;
        }

        #${MODAL_ID} .tm-actions button[data-action="download-selected"]:hover:not(:disabled) {
            background: var(--tm-text) !important;
            opacity: 0.86 !important;
        }

        #${MODAL_ID} .tm-actions button[data-action="retry-failed"] {
            border-color: transparent !important;
            color: var(--tm-danger) !important;
        }

        /* Retry only matters after a failure; hide it rather than show a dead button. */
        #${MODAL_ID} .tm-actions button[data-action="retry-failed"]:disabled {
            display: none !important;
        }

        #${MODAL_ID} .tm-actions button:disabled {
            opacity: 0.45 !important;
            cursor: default !important;
        }

        #${MODAL_ID} .tm-batch-summary {
            padding: 10px 22px 0 !important;
            color: var(--tm-muted) !important;
            font-size: 12.5px !important;
            text-align: left !important;
        }

        #${MODAL_ID} .tm-batch-summary:empty {
            display: none !important;
        }

        #${MODAL_ID} .tm-list {
            flex: 1 1 auto !important;
            min-height: 0 !important;
            overflow: auto !important;
            overscroll-behavior: contain !important;
            display: grid !important;
            grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)) !important;
            align-content: start !important;
            gap: 14px !important;
            padding: 16px 22px 22px !important;
        }

        #${MODAL_ID} .tm-item {
            min-width: 0 !important;
            display: flex !important;
            flex-direction: column !important;
            gap: 8px !important;
        }

        #${MODAL_ID} .tm-thumb-wrap {
            position: relative !important;
            aspect-ratio: 1 / 1 !important;
            border-radius: 14px !important;
            overflow: hidden !important;
            background: var(--tm-tile) !important;
            box-shadow: inset 0 0 0 1px var(--tm-border) !important;
            transition: box-shadow 120ms ease !important;
        }

        #${MODAL_ID} .tm-item:has(.tm-check-cell input:checked) .tm-thumb-wrap {
            box-shadow: 0 0 0 2px var(--tm-bg), 0 0 0 4px var(--tm-accent) !important;
        }

        #${MODAL_ID} .tm-thumb {
            position: absolute !important;
            inset: 0 !important;
            width: 100% !important;
            height: 100% !important;
            display: block !important;
            padding: 0 !important;
            margin: 0 !important;
            border: 0 !important;
            border-radius: inherit !important;
            background: transparent !important;
            color: var(--tm-muted) !important;
            cursor: pointer !important;
            overflow: hidden !important;
        }

        #${MODAL_ID} .tm-thumb:focus-visible {
            outline-offset: -3px !important;
        }

        #${MODAL_ID} .tm-thumb > img,
        #${MODAL_ID} .tm-thumb .tm-video-thumbnail {
            position: absolute !important;
            inset: 0 !important;
            width: 100% !important;
            height: 100% !important;
            max-width: none !important;
            max-height: none !important;
            object-fit: cover !important;
            transition: transform 220ms ease !important;
        }

        #${MODAL_ID} .tm-thumb-placeholder {
            position: absolute !important;
            inset: 0 !important;
            display: grid !important;
            place-items: center !important;
            font-size: 13px !important;
        }

        #${MODAL_ID} .tm-thumb:hover > img,
        #${MODAL_ID} .tm-thumb:hover .tm-video-thumbnail {
            transform: scale(1.04) !important;
        }

        #${MODAL_ID} .tm-thumb-overlay {
            position: absolute !important;
            inset: 0 !important;
            z-index: 3 !important;
            display: grid !important;
            place-items: center !important;
            background: rgba(0, 0, 0, 0.38) !important;
            opacity: 0 !important;
            transition: opacity 140ms ease !important;
            pointer-events: none !important;
        }

        #${MODAL_ID} .tm-thumb-icon {
            width: 46px !important;
            height: 46px !important;
            display: grid !important;
            place-items: center !important;
            border-radius: 999px !important;
            background: rgba(255, 255, 255, 0.95) !important;
            color: #0f0f10 !important;
            box-shadow: 0 4px 16px rgba(0, 0, 0, 0.3) !important;
            transform: scale(0.9) !important;
            transition: transform 140ms ease !important;
        }

        #${MODAL_ID} .tm-thumb-icon svg {
            width: 22px !important;
            height: 22px !important;
            stroke-width: 2.2 !important;
        }

        #${MODAL_ID} .tm-thumb:hover .tm-thumb-overlay,
        #${MODAL_ID} .tm-thumb:focus-visible .tm-thumb-overlay {
            opacity: 1 !important;
        }

        #${MODAL_ID} .tm-thumb:hover .tm-thumb-icon,
        #${MODAL_ID} .tm-thumb:focus-visible .tm-thumb-icon {
            transform: scale(1) !important;
        }

        #${MODAL_ID}[data-tm-busy="1"] .tm-thumb {
            cursor: progress !important;
        }

        #${MODAL_ID}[data-tm-busy="1"] .tm-thumb-overlay {
            opacity: 0 !important;
        }

        @media (hover: none) {
            #${MODAL_ID} .tm-thumb-overlay {
                inset: auto 8px 8px auto !important;
                background: transparent !important;
                opacity: 1 !important;
            }

            #${MODAL_ID} .tm-thumb-icon {
                width: 32px !important;
                height: 32px !important;
                transform: none !important;
            }

            #${MODAL_ID} .tm-thumb-icon svg {
                width: 16px !important;
                height: 16px !important;
            }
        }

        #${MODAL_ID} .tm-check-cell,
        #${MODAL_ID} .tm-open {
            position: absolute !important;
            top: 8px !important;
            z-index: 4 !important;
            width: 34px !important;
            height: 34px !important;
            display: grid !important;
            place-items: center !important;
            border-radius: 10px !important;
            background: rgba(0, 0, 0, 0.55) !important;
            box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.22), 0 2px 8px rgba(0, 0, 0, 0.28) !important;
            backdrop-filter: blur(8px) !important;
        }

        #${MODAL_ID} .tm-check-cell {
            left: 8px !important;
            cursor: pointer !important;
        }

        #${MODAL_ID} .tm-open {
            right: 8px !important;
            padding: 0 !important;
            border: 0 !important;
            color: #ffffff !important;
            cursor: pointer !important;
            transition: background 120ms ease, transform 80ms ease !important;
        }

        #${MODAL_ID} .tm-open:hover {
            background: rgba(0, 0, 0, 0.78) !important;
        }

        #${MODAL_ID} .tm-open:active {
            transform: scale(0.94) !important;
        }

        #${MODAL_ID} .tm-open svg {
            width: 17px !important;
            height: 17px !important;
            stroke-width: 2.2 !important;
        }

        #${MODAL_ID} .tm-meta {
            min-width: 0 !important;
            display: flex !important;
            flex-direction: column !important;
            gap: 2px !important;
            padding: 0 2px !important;
        }

        #${MODAL_ID} .tm-media-label {
            color: var(--tm-text) !important;
            font-size: 13px !important;
            font-weight: 600 !important;
            white-space: nowrap !important;
            overflow: hidden !important;
            text-overflow: ellipsis !important;
        }

        #${MODAL_ID} .tm-download-status {
            display: flex !important;
            align-items: center !important;
            gap: 6px !important;
            color: var(--tm-muted) !important;
            font-size: 12px !important;
        }

        #${MODAL_ID} .tm-download-status:empty {
            display: none !important;
        }

        #${MODAL_ID} .tm-download-status::before {
            content: "" !important;
            width: 7px !important;
            height: 7px !important;
            flex: 0 0 auto !important;
            border-radius: 999px !important;
            background: currentColor !important;
        }

        #${MODAL_ID} .tm-download-status[data-status="success"] {
            color: var(--tm-success) !important;
        }

        #${MODAL_ID} .tm-download-status[data-status="failed"],
        #${MODAL_ID} .tm-download-status[data-status="not_found"] {
            color: var(--tm-danger) !important;
        }

        #${MODAL_ID} .tm-video-thumbnail {
            position: relative !important;
            width: min(var(--tm-video-thumbnail-width, 168px), 100%) !important;
            aspect-ratio: var(--tm-video-aspect-ratio, 16 / 9) !important;
            overflow: hidden !important;
            background: #202124 !important;
        }

        #${MODAL_ID} .tm-video-thumbnail[data-orientation="portrait"] {
            --tm-video-thumbnail-width: 80px;
        }

        #${MODAL_ID} .tm-video-thumbnail[data-orientation="square"] {
            --tm-video-thumbnail-width: 118px;
        }

        #${MODAL_ID} .tm-video-thumbnail img,
        #${MODAL_ID} .tm-video-thumbnail video {
            position: relative !important;
            z-index: 1 !important;
            display: block !important;
            width: 100% !important;
            height: 100% !important;
            object-fit: cover !important;
            background: transparent !important;
        }

        #${MODAL_ID} .tm-video-thumbnail-fallback {
            position: absolute !important;
            inset: 0 !important;
            display: grid !important;
            place-items: center !important;
            color: rgba(255, 255, 255, 0.74) !important;
            font-size: 13px !important;
            letter-spacing: 0.08em !important;
        }

        #${MODAL_ID} .tm-video-play-badge {
            position: absolute !important;
            z-index: 2 !important;
            left: 10px !important;
            bottom: 10px !important;
            height: 24px !important;
            display: inline-flex !important;
            align-items: center !important;
            gap: 4px !important;
            padding: 0 8px !important;
            border-radius: 999px !important;
            background: rgba(0, 0, 0, 0.62) !important;
            color: #fff !important;
            font-size: 11px !important;
            font-weight: 600 !important;
            line-height: 1 !important;
            pointer-events: none !important;
        }

        #${MODAL_ID} .tm-video-play-badge svg {
            width: 10px !important;
            height: 10px !important;
            fill: currentColor !important;
            stroke: none !important;
        }

        #${MODAL_ID} .tm-empty {
            grid-column: 1 / -1 !important;
            padding: 48px 24px !important;
            text-align: center !important;
            color: var(--tm-muted) !important;
            font-size: 14px !important;
        }

        @media (max-width: 520px) {
            #${MODAL_ID} {
                padding: 8px !important;
            }

            #${MODAL_ID} .tm-list {
                grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)) !important;
                gap: 10px !important;
                padding: 14px 14px 18px !important;
            }

            #${MODAL_ID} .tm-toolbar,
            #${MODAL_ID} .tm-batch-summary {
                padding-left: 14px !important;
                padding-right: 14px !important;
            }

            #${MODAL_ID} .tm-actions {
                width: 100% !important;
                justify-content: stretch !important;
            }

            #${MODAL_ID} .tm-actions button {
                flex: 1 1 auto !important;
            }
        }

        @media (prefers-reduced-motion: reduce) {
            #${MODAL_ID},
            #${MODAL_ID} .tm-modal,
            #${MODAL_ID} * {
                animation: none !important;
                transition: none !important;
            }
        }

        #${TOAST_ID} {
            position: fixed !important;
            right: 18px !important;
            bottom: 22px !important;
            z-index: 2147483647 !important;
            max-width: min(420px, calc(100vw - 28px)) !important;
            padding: 10px 12px !important;
            border-radius: 10px !important;
            color: #fff !important;
            background: rgba(24, 24, 26, 0.95) !important;
            box-shadow: 0 10px 28px rgba(0, 0, 0, 0.28) !important;
            font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif !important;
            font-size: 13px !important;
            line-height: 1.35 !important;
            opacity: 0 !important;
            transform: translateY(8px) !important;
            transition: opacity 160ms ease, transform 160ms ease !important;
            pointer-events: none !important;
        }

        #${TOAST_ID}.tm-show {
            opacity: 1 !important;
            transform: translateY(0) !important;
        }
    `;
    function log(...args) {
      console.log(LOG_PREFIX, ...args);
    }
    function warn(...args) {
      console.warn(LOG_PREFIX, ...args);
    }
    function toast(message2) {
      if (!document?.body) return;
      let toastNode = document.getElementById(TOAST_ID);
      if (!toastNode) {
        toastNode = document.createElement("div");
        toastNode.id = TOAST_ID;
        document.body.appendChild(toastNode);
      }
      toastNode.textContent = message2;
      toastNode.classList.add("tm-show");
      window.clearTimeout(toastNode.__tmTimer);
      toastNode.__tmTimer = window.setTimeout(() => {
        toastNode.classList.remove("tm-show");
      }, 2800);
    }
    function isVisibleRect(rect) {
      return rect.width >= MIN_MEDIA_SIZE && rect.height >= MIN_MEDIA_SIZE && rect.bottom > 0 && rect.right > 0 && rect.top < window.innerHeight && rect.left < window.innerWidth;
    }
    function getCssBackgroundImageUrl(element) {
      if (!element || element.nodeType !== Node.ELEMENT_NODE) return null;
      const bg = window.getComputedStyle(element).backgroundImage || "";
      const match = bg.match(/url\((["']?)(.*?)\1\)/i);
      return match ? normalizeUrl(match[2]) : null;
    }
    function visibleMediaCount(node) {
      return Array.from(node.querySelectorAll?.("img, video") || []).filter((media) => isVisibleRect(media.getBoundingClientRect())).length;
    }
    function isLikelyPostImage(img) {
      const rect = img.getBoundingClientRect();
      const src = img.currentSrc || img.src || "";
      const alt = img.getAttribute("alt") || "";
      if (!src || src.startsWith("data:") || src.startsWith("blob:")) return false;
      if (!isVisibleRect(rect)) return false;
      if (/profile_pic|s150x150|s320x320|emoji|sprite|static|favicon/i.test(src)) return false;
      if (/avatar|profile picture/i.test(alt)) return false;
      return Boolean(resolveImageUrl(img));
    }
    function isLikelyDetailPostImage(img) {
      const src = img.currentSrc || img.src || img.getAttribute("src") || "";
      const alt = img.getAttribute("alt") || "";
      const width = Number(img.getAttribute("width")) || img.naturalWidth || img.getBoundingClientRect().width;
      const height = Number(img.getAttribute("height")) || img.naturalHeight || img.getBoundingClientRect().height;
      if (!src || src.startsWith("data:") || src.startsWith("blob:")) return false;
      if (/profile_pic|s150x150|emoji|sprite|static|favicon/i.test(src)) return false;
      if (/avatar|profile picture|大頭貼/i.test(alt)) return false;
      if (width < MIN_MEDIA_SIZE || height < MIN_MEDIA_SIZE) return false;
      return Boolean(resolveImageUrl(img));
    }
    function isLikelyPostVideo(video) {
      return isVisibleRect(video.getBoundingClientRect());
    }
    function resolveVideoUrl(video, contextElement) {
      syncMediaRouteScope();
      scanInlineScriptsForVideoUrls();
      const urls = [
        video.currentSrc,
        video.src,
        video.getAttribute("src")
      ];
      video.querySelectorAll("source[src]").forEach((source) => {
        urls.push(source.src, source.getAttribute("src"));
      });
      const postContext = findPostContext(contextElement || video);
      const boundUrl = selectPostBoundVideoUrl({
        directUrls: urls,
        postId: postContext?.postId,
        videoUrlsByPostId: state.videoUrlsByPostId
      });
      if (boundUrl) return boundUrl;
      const structuredVideos = getStructuredPostVideos(postContext?.postId);
      if (structuredVideos.length === 1) return structuredVideos[0].url;
      if (structuredVideos.length === 0) return null;
      const posterUrls = [
        video.poster,
        contextElement?.tagName === "IMG" ? resolveImageUrl(contextElement) : null,
        ...findOverlappingPosterUrls(video)
      ].filter(Boolean);
      const posterMatches = structuredVideos.filter((item) => item.previewUrl && posterUrls.some((poster) => areMediaUrlsEquivalent(poster, item.previewUrl)));
      if (posterMatches.length === 1) return posterMatches[0].url;
      if (posterMatches.length > 1) return null;
      return pickViewerSlotVideoUrl(video, postContext?.postId);
    }
    function findOverlappingPosterUrls(video) {
      const videoRect = video.getBoundingClientRect?.();
      if (!videoRect) return [];
      let node = video.parentElement;
      for (let depth = 0; node && depth < MAX_POST_CONTEXT_ANCESTORS; depth += 1, node = node.parentElement) {
        const covering = Array.from(node.querySelectorAll?.("img") || []).filter((img) => rectsOverlap(img.getBoundingClientRect(), videoRect)).map((img) => resolveImageUrl(img)).filter(Boolean);
        if (covering.length) return covering;
        if (node.matches?.(`${POST_BOUNDARY_SELECTOR},dialog,[role="dialog"]`)) break;
      }
      return [];
    }
    function pickViewerSlotVideoUrl(video, postId) {
      const identity = postId && postId !== "unknown" ? normalizePostIdentity(postId) : null;
      if (!identity || !parseMediaViewerPostInfo(location.href)) return null;
      let viewer = null;
      for (let node = video.closest?.('dialog,[role="dialog"]'); node; node = node.parentElement?.closest?.('dialog,[role="dialog"]')) {
        viewer = node;
      }
      if (!viewer) return null;
      const slots = state.structuredMediaItemsByPostId.get(identity) || [];
      const slides = Array.from(viewer.querySelectorAll?.("img, video") || []).map((element) => ({ element, rect: element.getBoundingClientRect() })).filter(({ rect }) => rect.width >= MIN_MEDIA_SIZE && rect.height >= MIN_MEDIA_SIZE).sort((first, second) => first.rect.left - second.rect.left);
      if (slots.length < 2 || slides.length !== slots.length) return null;
      const aligned = slides.every(({ element }, index) => element.tagName === "VIDEO" === (slots[index].type === "video") && (element.tagName === "VIDEO" || areMediaUrlsEquivalent(resolveImageUrl(element), slots[index].url)));
      if (!aligned) return null;
      const slot = slots[slides.findIndex(({ element }) => element === video)];
      return slot?.type === "video" && validateMediaUrl(slot.url, "video").ok ? slot.url : null;
    }
    function getStructuredPostVideos(postId) {
      const identity = postId && postId !== "unknown" ? normalizePostIdentity(postId) : null;
      if (!identity) return [];
      return (state.structuredMediaItemsByPostId.get(identity) || []).filter((item) => item.type === "video" && validateMediaUrl(item.url, "video").ok);
    }
    function getSinglePostVideoUrl(postId) {
      const structuredVideos = getStructuredPostVideos(postId);
      if (structuredVideos.length === 1) return structuredVideos[0].url;
      if (structuredVideos.length > 1) return null;
      const urls = state.videoUrlsByPostId.get(postId) || [];
      return urls.length === 1 ? urls[0] : null;
    }
    function findPostInfoInNode(node) {
      if (node.matches?.('a[href*="/post/"]')) {
        const ownMatch = parsePostInfoFromUrl(node.href);
        if (ownMatch) return ownMatch;
      }
      const links = Array.from(node.querySelectorAll?.('a[href*="/post/"]') || []);
      return links.map((link) => {
        const info = parsePostInfoFromUrl(link.href);
        return info && !isMediaCreditLink(link) ? info : null;
      }).find(Boolean) || null;
    }
    const settledAnchorSlots = /* @__PURE__ */ new WeakSet();
    const MEDIA_CREDIT_CACHE_MS = 1e3;
    const mediaCreditCache = /* @__PURE__ */ new WeakMap();
    let mediaCreditPass = 0;
    function isMediaCreditLink(link) {
      if (!link) return false;
      const now = Date.now();
      const cached = mediaCreditCache.get(link);
      if (cached && cached.pass === mediaCreditPass && now - cached.at < MEDIA_CREDIT_CACHE_MS) {
        return cached.value;
      }
      const value = measureMediaCreditLink(link);
      mediaCreditCache.set(link, { value, pass: mediaCreditPass, at: now });
      return value;
    }
    function measureMediaCreditLink(link) {
      if (link.querySelector?.("time")) return false;
      const linkRect = link.getBoundingClientRect?.();
      if (!linkRect || !(linkRect.width > 0) || !(linkRect.height > 0)) return false;
      const linkRight = linkRect.left + linkRect.width;
      const linkBottom = linkRect.top + linkRect.height;
      let node = link.parentElement;
      for (let depth = 0; node && depth < 6; depth += 1, node = node.parentElement) {
        const overlapsMedia = Array.from(node.querySelectorAll?.("video, img") || []).some((media) => {
          if (link.contains?.(media)) return false;
          const rect = media.getBoundingClientRect?.();
          return Boolean(rect) && rect.width >= MIN_MEDIA_SIZE && rect.height >= MIN_MEDIA_SIZE && linkRect.left >= rect.left - 1 && linkRight <= rect.left + rect.width + 1 && linkRect.top >= rect.top - 1 && linkBottom <= rect.top + rect.height + 1;
        });
        if (overlapsMedia) return true;
        if (node.matches?.(POST_BOUNDARY_SELECTOR)) break;
      }
      return false;
    }
    function rectCenterDistanceScore(sourceRect, candidateRect) {
      if (!candidateRect || candidateRect.width === 0 || candidateRect.height === 0) {
        return Number.MAX_SAFE_INTEGER;
      }
      const sourceX = sourceRect.left + sourceRect.width / 2;
      const sourceY = sourceRect.top + sourceRect.height / 2;
      const candidateX = candidateRect.left + candidateRect.width / 2;
      const candidateY = candidateRect.top + candidateRect.height / 2;
      return Math.abs(sourceY - candidateY) * 3 + Math.abs(sourceX - candidateX);
    }
    function isInsideNestedPostBlock(element, root) {
      const pressableRoot = element?.closest?.("[data-pressable-container]");
      return Boolean(
        pressableRoot && pressableRoot !== root && root?.contains?.(pressableRoot) && hasPostBoundaryCues(pressableRoot)
      );
    }
    function findBestPostInfoInNode(node, element, excludeNestedPostBlocks = false) {
      if (node.matches?.('a[href*="/post/"]')) {
        const ownMatch = parsePostInfoFromUrl(node.href);
        if (ownMatch) return ownMatch;
      }
      const links = Array.from(node.querySelectorAll?.('a[href*="/post/"]') || []).filter((link) => !excludeNestedPostBlocks || !isInsideNestedPostBlock(link, node)).filter((link) => {
        const boundarySelector = "article,[role=article],[data-pressable-container]";
        const elementBoundary = element?.closest?.(boundarySelector) || null;
        const linkBoundary = link.closest?.(boundarySelector) || null;
        if (!elementBoundary || !node.contains?.(elementBoundary)) {
          return !linkBoundary || linkBoundary === node;
        }
        return !linkBoundary || linkBoundary === elementBoundary;
      });
      const sourceRect = element.getBoundingClientRect();
      const candidates = links.map((link) => ({ link, info: parsePostInfoFromUrl(link.href) })).filter((item) => item.info && !isMediaCreditLink(item.link)).map((item) => ({
        ...item,
        score: item.link.contains(element) ? -1 : rectCenterDistanceScore(sourceRect, item.link.getBoundingClientRect())
      })).sort((a, b) => a.score - b.score);
      return candidates[0]?.info || null;
    }
    function isModalControlIntent(eventTarget, modalControls, intent) {
      return eventTarget === modalControls?.[intent];
    }
    function findPostTimeInNode(node) {
      const timeNode = node.matches?.("time[datetime]") ? node : node.querySelector?.("time[datetime]");
      const datetime = timeNode?.getAttribute?.("datetime");
      if (!datetime) return null;
      const date = new Date(datetime);
      return Number.isNaN(date.getTime()) ? null : date;
    }
    function findBestPostTimeInNode(node, element) {
      const timeNodes = [
        ...node.matches?.("time[datetime]") ? [node] : [],
        ...Array.from(node.querySelectorAll?.("time[datetime]") || [])
      ];
      const sourceRect = element.getBoundingClientRect();
      const best = timeNodes.map((timeNode) => {
        const datetime = timeNode.getAttribute("datetime");
        const date = datetime ? new Date(datetime) : null;
        return {
          date,
          score: rectCenterDistanceScore(sourceRect, timeNode.getBoundingClientRect())
        };
      }).filter((item) => item.date && !Number.isNaN(item.date.getTime())).sort((a, b) => a.score - b.score)[0];
      return best?.date || null;
    }
    function getOwnedDetailPostFallback(element, detailRoot, pageInfo) {
      if (!pageInfo?.postId || !detailRoot) return null;
      return isMediaOwnedByPost(element, detailRoot, pageInfo.postId) ? pageInfo : null;
    }
    function acceptPostContextCandidate(info, pageInfo, element, detailRoot, crossedUnresolvedPostBoundary = false) {
      if (!info) return null;
      if (crossedUnresolvedPostBoundary) return null;
      if (pageInfo?.postId && info.postId === pageInfo.postId && !getOwnedDetailPostFallback(element, detailRoot, pageInfo)) return null;
      return info;
    }
    function getMediaViewerPostContext(element) {
      if (!element?.closest?.('dialog,[role="dialog"]')) return null;
      const viewerInfo = parseMediaViewerPostInfo(location.href);
      if (!viewerInfo) return null;
      let timeNode = null;
      try {
        timeNode = document.querySelector?.(
          `a[href$="/post/${viewerInfo.postId}"] time[datetime]`
        ) || null;
      } catch (error) {
        timeNode = null;
      }
      return { ...viewerInfo, createdAt: timeNode ? findPostTimeInNode(timeNode) : null };
    }
    function findPostContext(element) {
      const viewerContext = getMediaViewerPostContext(element);
      if (viewerContext) return viewerContext;
      let nearestTime = null;
      let node = element;
      const pageInfo = parsePostInfoFromUrl(location.href);
      let detailRoot = null;
      let crossedUnresolvedPostBoundary = false;
      for (let depth = 0; node && depth < MAX_POST_CONTEXT_ANCESTORS; depth += 1) {
        nearestTime = nearestTime || findBestPostTimeInNode(node, element);
        const info = findBestPostInfoInNode(node, element);
        if (info) {
          if (pageInfo?.postId && info.postId === pageInfo.postId) {
            detailRoot = detailRoot || findDetailPostRoot();
          }
          const acceptedInfo = acceptPostContextCandidate(
            info,
            pageInfo,
            element,
            detailRoot,
            crossedUnresolvedPostBoundary
          );
          if (acceptedInfo) return { ...acceptedInfo, createdAt: nearestTime };
          break;
        }
        if (isPostBoundaryNode(node) && hasPostBoundaryCues(node)) {
          crossedUnresolvedPostBoundary = true;
        }
        node = node.parentElement;
      }
      if (pageInfo) {
        detailRoot = detailRoot || findDetailPostRoot();
        const ownedPageInfo = getOwnedDetailPostFallback(element, detailRoot, pageInfo);
        if (ownedPageInfo) {
          return {
            ...ownedPageInfo,
            createdAt: nearestTime || findPostTimeInNode(detailRoot)
          };
        }
      }
      return {
        author: "unknown",
        postId: "unknown",
        postUrl: location.href,
        createdAt: nearestTime || null
      };
    }
    function nextPostSequence(postInfo, floor = 0) {
      const key = `${postInfo.author}_${postInfo.postId}`;
      const next = Math.max(state.postCounters.get(key) || 0, floor) + 1;
      state.postCounters.delete(key);
      state.postCounters.set(key, next);
      trimMapToSize(state.postCounters, MAX_POST_COUNTERS_PER_ROUTE);
      return String(next).padStart(2, "0");
    }
    function formatSlotSequence(position) {
      const value = Number(position);
      return Number.isInteger(value) && value > 0 && value < 1e3 ? String(value).padStart(2, "0") : "";
    }
    function getStructuredPostSlots(postInfo) {
      const identity = postInfo?.postId && postInfo.postId !== "unknown" ? normalizePostIdentity(postInfo.postId) : null;
      return identity ? state.structuredMediaItemsByPostId.get(identity) || [] : [];
    }
    function findStructuredSlotPosition(slots, item) {
      if (!item?.url) return 0;
      const positions = [];
      slots.forEach((slot, index) => {
        if (slot.type === item.type && areMediaUrlsEquivalent(slot.url, item.url)) positions.push(index + 1);
      });
      return positions.length === 1 ? positions[0] : 0;
    }
    function getDownloadSequence(item, postInfo) {
      const slots = getStructuredPostSlots(postInfo);
      return formatSlotSequence(item.slotPosition) || formatSlotSequence(findStructuredSlotPosition(slots, item)) || nextPostSequence(postInfo, slots.length);
    }
    function buildFilename(item, contentType) {
      const postInfo = item.postInfo || (item.element ? findPostContext(item.element) : getCurrentDetailPostInfo() || { author: "unknown", postId: "unknown", createdAt: null });
      const sequence = item.sequence || getDownloadSequence(item, postInfo);
      return buildMediaFilename({
        type: item.type,
        url: item.url,
        contentType,
        postInfo,
        sequence
      });
    }
    function isTrustedUserActivation(event, userActivation) {
      if (event?.isTrusted !== true) return false;
      const activationState = userActivation === void 0 ? typeof navigator !== "undefined" ? navigator.userActivation : null : userActivation;
      if (!activationState || activationState.isActive === true) return true;
      return event.type === "click" && Number(event.detail) === 0;
    }
    function createUserActivationToken(event, userActivation) {
      if (!isTrustedUserActivation(event, userActivation)) return null;
      const token = Object.freeze({
        createdAt: Date.now(),
        routeKey: getMediaRouteKey()
      });
      trustedActivationTokens.add(token);
      return token;
    }
    function isValidUserActivationToken(token, now = Date.now()) {
      if (!token || typeof token !== "object" || !trustedActivationTokens.has(token)) return false;
      if (Object.hasOwn(token, "batch")) {
        return !stopped && !token.batch.cancelled && state.batches.has(token.batch);
      }
      if (now - token.createdAt > USER_ACTIVATION_TOKEN_MAX_AGE_MS) return false;
      return token.routeKey === getMediaRouteKey();
    }
    async function copyText(text, activationToken, successMessage) {
      if (stopped || !isValidUserActivationToken(activationToken)) return false;
      const canNotify = () => !stopped && isValidUserActivationToken(activationToken);
      try {
        if (await platform.writeClipboard(text) === false) throw new Error("clipboard_write_failed");
      } catch {
        if (canNotify()) toast(message("copyFailed"));
        return false;
      }
      if (!canNotify()) return false;
      if (successMessage) toast(message(successMessage));
      return true;
    }
    function buildCleanThreadsPostUrl(postInfo) {
      if (!postInfo?.author || !postInfo?.postId) return "";
      return `https://www.threads.com/@${postInfo.author}/post/${postInfo.postId}`;
    }
    function getPostInfoForBlock(root, element) {
      if (!root) return null;
      return getOwnPostInfo(root) || findBestPostInfoInNode(root, element || root, true);
    }
    function copyPostBlockText(root, actionBar, activationToken) {
      if (!isCopyPostTextEnabled() || !isValidUserActivationToken(activationToken)) return false;
      const unlinked = getUnlinkedTimePost(root);
      const shownText = unlinked ? String(unlinked.link.innerText || unlinked.link.textContent || "").trim() : extractPostBlockText(root, actionBar);
      const postInfo = getPostInfoForBlock(root, actionBar);
      const caption = postInfo?.postId ? state.captionsByPostId.get(normalizePostIdentity(postInfo.postId)) : "";
      const text = preferAuthoredCaption(shownText, caption) || (unlinked ? String(caption || "").trim() : "");
      if (!text) {
        toast(message("postTextNotFound"));
        return false;
      }
      return copyText(text, activationToken, "postTextCopied");
    }
    function copyPostBlockCleanLink(root, shareButton, activationToken) {
      if (!isCopyOriginalLinkEnabled() || !isValidUserActivationToken(activationToken)) return false;
      const postInfo = root ? getPostInfoForBlock(root, shareButton) : getPickerPostInfo();
      const cleanUrl = buildCleanThreadsPostUrl(postInfo || getPickerPostInfo());
      if (!cleanUrl) {
        toast(message("postLinkNotFound"));
        return false;
      }
      return copyText(cleanUrl, activationToken, "cleanLinkCopied");
    }
    function getDownloadErrorText(error) {
      if (typeof error === "string") return error.toLowerCase();
      return [error?.error, error?.code, error?.name, error?.message, error?.details].filter(Boolean).join(" ").toLowerCase();
    }
    function isWithdrawnDownloadError(error) {
      return /^(?:download_not_owned|permission_revoked)$/.test(String(error?.code || ""));
    }
    function isSecurityDownloadError(error) {
      return /(?:not[_\s-]?whitelisted|not[_\s-]?permitted|forbidden|unauthori[sz]ed|permission|security|whitelist)/i.test(getDownloadErrorText(error));
    }
    function isTransientDownloadError(error) {
      if (isSecurityDownloadError(error)) return false;
      return /(?:timeout|network|connection|not[_\s-]?succeeded|server|temporar|download[_\s-]?failed)/i.test(getDownloadErrorText(error));
    }
    function triggerBlobDownload(blob, filename) {
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1200);
    }
    function downloadViaBlob(item, filename, activationToken, options = {}) {
      if (stopped || state.lifecycleController.signal.aborted) {
        return Promise.reject(new Error("runtime_stopped"));
      }
      if (!isValidUserActivationToken(activationToken)) {
        return Promise.reject(new Error("trusted_user_activation_required"));
      }
      const expectedType = item?.type === "image" || item?.type === "video" ? item.type : null;
      const validated = validateMediaUrl(item?.url, expectedType);
      if (!validated.ok) return Promise.reject(new Error(`unsafe_media_url:${validated.reason}`));
      if (typeof platform.requestMedia !== "function") {
        return Promise.reject(new Error("media_request_unsupported"));
      }
      const watchdogMs = Math.max(1, Number(options.watchdogMs) || BLOB_DOWNLOAD_WATCHDOG_MS);
      const timeoutMs = Math.max(watchdogMs, Number(options.timeoutMs) || DOWNLOAD_TIMEOUT_MS);
      const saveBlob = typeof options.saveBlob === "function" ? options.saveBlob : triggerBlobDownload;
      const setTimer = options.setTimeoutFn || setTimeout;
      const clearTimer = options.clearTimeoutFn || clearTimeout;
      return new Promise((resolve, reject) => {
        let settled = false;
        let requestHandle = null;
        let watchdogTimer = null;
        let signalAbortHandler = null;
        let lifecycleAbortHandler = null;
        const settle = (error, value) => {
          if (settled) return;
          settled = true;
          if (watchdogTimer) clearTimer(watchdogTimer);
          if (options.signal && signalAbortHandler) {
            options.signal.removeEventListener?.("abort", signalAbortHandler);
          }
          if (lifecycleAbortHandler) {
            state.lifecycleController.signal.removeEventListener?.("abort", lifecycleAbortHandler);
          }
          if (error) reject(error);
          else resolve(value);
        };
        const abortRequest = (reason) => {
          try {
            requestHandle?.abort?.();
          } catch (error) {
            warn("Media request abort failed", error);
          }
          settle(reason instanceof Error ? reason : new Error(String(reason || "download aborted")));
        };
        const armWatchdog = () => {
          if (settled) return;
          if (watchdogTimer) clearTimer(watchdogTimer);
          watchdogTimer = setTimer(() => {
            abortRequest(new Error("XHR download watchdog timeout"));
          }, watchdogMs);
        };
        signalAbortHandler = () => abortRequest(new Error("download aborted"));
        lifecycleAbortHandler = () => abortRequest(new Error("runtime stopped"));
        if (options.signal?.aborted || state.lifecycleController.signal.aborted) {
          settle(new Error("download aborted"));
          return;
        }
        options.signal?.addEventListener?.("abort", signalAbortHandler, { once: true });
        state.lifecycleController.signal.addEventListener?.("abort", lifecycleAbortHandler, { once: true });
        const requestDetails = {
          method: "GET",
          url: validated.url,
          responseType: "blob",
          anonymous: true,
          timeout: timeoutMs,
          onload: (response) => {
            if (settled || stopped || state.lifecycleController.signal.aborted) return;
            if (response.status < 200 || response.status >= 300) {
              settle(new Error(`HTTP ${response.status}`));
              return;
            }
            const finalUrl = response.finalUrl || response.responseURL || validated.url;
            const finalValidation = validateMediaUrl(finalUrl, validated.type);
            if (!finalValidation.ok) {
              settle(new Error(`unsafe_final_media_url:${finalValidation.reason}`));
              return;
            }
            const declaredMediaMimes = [
              response.response?.type,
              getHeaderValue(response.responseHeaders, "content-type")
            ].map((value) => String(value || "").split(";", 1)[0].trim().toLowerCase()).filter(Boolean);
            if (declaredMediaMimes.length === 0) {
              settle(new Error("unexpected_media_mime:missing"));
              return;
            }
            const unexpectedMime = declaredMediaMimes.find(
              (mime) => mime !== "application/octet-stream" && !mime.startsWith(`${validated.type}/`)
            );
            if (unexpectedMime) {
              settle(new Error(`unexpected_media_mime:${unexpectedMime}`));
              return;
            }
            const blobType = declaredMediaMimes.find((mime) => mime.startsWith(`${validated.type}/`)) || declaredMediaMimes[0];
            const finalName = filename || buildFilename({ ...item, url: finalValidation.url }, blobType);
            if (settled || stopped || state.lifecycleController.signal.aborted) return;
            try {
              saveBlob(response.response, finalName);
              settle(null, finalName);
            } catch (error) {
              settle(error);
            }
          },
          onerror: (error) => settle(error instanceof Error ? error : new Error(getDownloadErrorText(error) || "XHR download failed")),
          ontimeout: () => settle(new Error("XHR download timeout")),
          onprogress: () => armWatchdog(),
          onabort: () => settle(new Error("XHR download aborted"))
        };
        try {
          requestHandle = platform.requestMedia(requestDetails);
        } catch (error) {
          settle(error);
          return;
        }
        if (!settled) {
          armWatchdog();
        }
      });
    }
    function downloadItem(item, activationToken, options = {}) {
      if (stopped || options.signal?.aborted || !isValidUserActivationToken(activationToken)) return Promise.resolve(false);
      const expectedType = item?.type === "image" || item?.type === "video" ? item.type : null;
      const validated = validateMediaUrl(item?.url, expectedType);
      if (!validated.ok) {
        warn("unsafe media URL rejected", validated.reason);
        return Promise.resolve(false);
      }
      const safeItem = { ...item, type: validated.type, url: validated.url };
      const postInfo = safeItem.postInfo || (safeItem.contextElement || safeItem.element ? findPostContext(safeItem.contextElement || safeItem.element) : getCurrentDetailPostInfo() || { author: "unknown", postId: "unknown", postUrl: location.href, createdAt: null });
      const sequence = getDownloadSequence(safeItem, postInfo);
      const filename = buildFilename({ ...safeItem, postInfo, sequence });
      const timeoutMs = Math.max(1, Number(options.timeoutMs) || DOWNLOAD_TIMEOUT_MS);
      const watchdogMs = Math.max(timeoutMs, Number(options.watchdogMs) || DOWNLOAD_WATCHDOG_MS);
      const blobWatchdogMs = Math.max(watchdogMs, Number(options.blobWatchdogMs) || BLOB_DOWNLOAD_WATCHDOG_MS);
      const overallWatchdogMs = Math.max(watchdogMs, Number(options.overallWatchdogMs) || watchdogMs * 2 + 5e3);
      const fallbackOverallWatchdogMs = Math.max(overallWatchdogMs, blobWatchdogMs + 5e3);
      const setTimer = options.setTimeoutFn || setTimeout;
      const clearTimer = options.clearTimeoutFn || clearTimeout;
      const fallbackController = typeof AbortController === "function" ? new AbortController() : null;
      toast(message("downloadRequested", { filename }));
      return new Promise((resolve) => {
        let settled = false;
        let fallbackStarted = false;
        let downloadHandle = null;
        let watchdogTriggered = false;
        let gmWatchdogTimer = null;
        let overallWatchdogTimer = null;
        const stopDownload = () => {
          finish(false);
          try {
            downloadHandle?.abort?.();
          } catch {
          }
          fallbackController?.abort();
        };
        const finish = (success) => {
          if (settled) return;
          settled = true;
          if (gmWatchdogTimer) clearTimer(gmWatchdogTimer);
          if (overallWatchdogTimer) clearTimer(overallWatchdogTimer);
          if (!success) fallbackController?.abort();
          state.lifecycleController.signal.removeEventListener?.("abort", stopDownload);
          options.signal?.removeEventListener?.("abort", stopDownload);
          resolve(Boolean(success));
        };
        state.lifecycleController.signal.addEventListener?.("abort", stopDownload, { once: true });
        options.signal?.addEventListener?.("abort", stopDownload, { once: true });
        const failWithoutFallback = (error) => {
          warn("download rejected without blob fallback", error);
          toast(message("downloadFailed"));
          finish(false);
        };
        const tryBlobFallback = (error, force = false) => {
          if (settled || fallbackStarted) return;
          if (isSecurityDownloadError(error)) {
            failWithoutFallback(error);
            return;
          }
          if (!force && !isTransientDownloadError(error)) {
            failWithoutFallback(error);
            return;
          }
          fallbackStarted = true;
          if (gmWatchdogTimer) clearTimer(gmWatchdogTimer);
          if (overallWatchdogTimer) clearTimer(overallWatchdogTimer);
          overallWatchdogTimer = setTimer(() => {
            fallbackController?.abort();
            finish(false);
          }, fallbackOverallWatchdogMs);
          warn("Direct download failed, trying anonymous blob fallback", error);
          downloadViaBlob(safeItem, filename, activationToken, {
            ...options,
            timeoutMs,
            watchdogMs: blobWatchdogMs,
            signal: fallbackController?.signal
          }).then((finalName) => {
            if (settled) return;
            options.onOutcome?.({ completion: "started" });
            toast(message("downloadStarted", { filename: finalName }));
            finish(true);
          }).catch((blobError) => {
            if (settled) return;
            warn("fallback download failed", blobError);
            toast(message("downloadFailed"));
            finish(false);
          });
        };
        const armGmIdleWatchdog = () => {
          if (settled || fallbackStarted) return;
          if (platform.tracksDownloadCompletion === true) return;
          if (gmWatchdogTimer) clearTimer(gmWatchdogTimer);
          if (overallWatchdogTimer) clearTimer(overallWatchdogTimer);
          overallWatchdogTimer = setTimer(() => {
            watchdogTriggered = true;
            try {
              downloadHandle?.abort?.();
            } catch (error) {
              warn("Direct download abort failed", error);
            }
            fallbackController?.abort();
            finish(false);
          }, overallWatchdogMs);
          gmWatchdogTimer = setTimer(() => {
            watchdogTriggered = true;
            try {
              downloadHandle?.abort?.();
            } catch (error) {
              warn("Direct download abort failed", error);
            }
            tryBlobFallback(new Error("direct_download_watchdog_timeout"), true);
          }, watchdogMs);
        };
        if (typeof platform.downloadMedia !== "function") {
          tryBlobFallback(new Error("direct_download_unsupported"), true);
          return;
        }
        const details = {
          url: safeItem.url,
          name: filename,
          saveAs: false,
          onload: () => {
            if (fallbackStarted || settled) return;
            options.onOutcome?.({ completion: "completed" });
            toast(message("downloadCompleted", { filename }));
            finish(true);
          },
          onerror: (error) => {
            if (fallbackStarted || settled) return;
            if (isWithdrawnDownloadError(error)) {
              finish(false);
              return;
            }
            if (isSecurityDownloadError(error)) {
              failWithoutFallback(error);
              return;
            }
            tryBlobFallback(error);
          },
          ontimeout: (error) => {
            if (fallbackStarted || settled) return;
            tryBlobFallback(error || new Error("direct_download_timeout"), true);
          },
          onprogress: () => {
            armGmIdleWatchdog();
          },
          onabort: (error) => {
            if (!watchdogTriggered && !fallbackStarted && !settled) {
              failWithoutFallback(error || new Error("direct_download_aborted"));
            }
          }
        };
        try {
          downloadHandle = platform.downloadMedia(details);
        } catch (error) {
          if (isSecurityDownloadError(error)) failWithoutFallback(error);
          else tryBlobFallback(error);
          return;
        }
        if (!settled && !fallbackStarted) {
          armGmIdleWatchdog();
        }
      });
    }
    function mediaItemFromElement(element) {
      scanInlineScriptsForVideoUrls();
      if (element?.tagName === "IMG") {
        const video = findAssociatedVideoForImage(element);
        if (video) {
          const videoUrl = resolveVideoUrl(video, element);
          return videoUrl ? { type: "video", url: videoUrl, element: video, contextElement: element } : null;
        }
        if (isLikelyVideoThumbnail(element)) {
          const postContext2 = findPostContext(element);
          const mappedPostUrl = pickMappedVideoUrlForThumbnail(element, postContext2);
          return mappedPostUrl ? { type: "video", url: mappedPostUrl, element, contextElement: element } : null;
        }
        const url = resolveImageUrl(element);
        return url ? { type: "image", url, element } : null;
      }
      if (element?.tagName === "VIDEO") {
        const url = resolveVideoUrl(element);
        return url ? { type: "video", url, element } : null;
      }
      const containedMedia = Array.from(element?.querySelectorAll?.("img, video") || []).filter(isDownloadableHoverMedia).map((media) => ({ media, rect: media.getBoundingClientRect() })).sort((a, b) => a.rect.width * a.rect.height - b.rect.width * b.rect.height)[0]?.media;
      if (containedMedia) return mediaItemFromElement(containedMedia);
      const postContext = element ? findPostContext(element) : null;
      const mappedVideoUrl = postContext ? pickMappedVideoUrlForSurface(element, postContext) : null;
      if (mappedVideoUrl) {
        return { type: "video", url: mappedVideoUrl, element, contextElement: element };
      }
      const bgUrl = getCssBackgroundImageUrl(element);
      if (bgUrl && isImageUrl(bgUrl) && !isLikelyVideoSurface(element)) {
        return { type: "image", url: bgUrl, element };
      }
      return null;
    }
    function getAssociatedVideoElement(element) {
      if (element?.tagName === "VIDEO") return element;
      if (element?.tagName !== "IMG") return null;
      const directVideo = findAssociatedVideoForImage(element);
      if (directVideo) return directVideo;
      const postRoot = findPostRoot(element);
      const imgRect = element.getBoundingClientRect();
      return Array.from(postRoot.querySelectorAll?.("video") || []).filter(isLikelyPostVideo).find((video) => rectsOverlap(imgRect, video.getBoundingClientRect())) || null;
    }
    async function nudgeVideoLoading(element) {
      if (stopped) return;
      const video = getAssociatedVideoElement(element);
      if (!video) return;
      try {
        video.preload = "auto";
        video.load?.();
      } catch (error) {
      }
      try {
        const playPromise = video.play?.();
        if (playPromise?.catch) {
          await playPromise.catch(() => {
          });
        }
      } catch (error) {
      }
    }
    function hasStructuredPostMedia(postId) {
      const identity = postId && postId !== "unknown" ? normalizePostIdentity(postId) : null;
      return Boolean(identity) && (state.structuredMediaItemsByPostId.get(identity) || []).length > 0;
    }
    function refetchPostMedia(postInfo) {
      const postId = normalizePostIdentity(postInfo?.postId);
      const fetchPage = window?.fetch;
      if (stopped || !postId || postId === "unknown" || typeof fetchPage !== "function" || isSensitiveThreadsRoute(location.href)) return Promise.resolve(false);
      const url = buildPostRefetchUrl(postInfo, location.href);
      if (!url) return Promise.resolve(false);
      const now = Date.now();
      const previous = state.postRefetches.get(postId);
      if (previous?.promise) return previous.promise;
      if (previous && now - previous.finishedAt < POST_REFETCH_COOLDOWN_MS) return Promise.resolve(false);
      const controller = new AbortController();
      const lifecycleSignal = state.lifecycleController.signal;
      const abort = () => controller.abort();
      lifecycleSignal.addEventListener?.("abort", abort, { once: true });
      const timer = window.setTimeout(abort, POST_REFETCH_TIMEOUT_MS);
      const promise = (async () => {
        try {
          state.diagnostics.postRefetches = (state.diagnostics.postRefetches || 0) + 1;
          const response = await fetchPage.call(window, url, {
            method: "GET",
            credentials: "include",
            // Without a document-style Accept header Threads answers
            // with a shell page that omits the post data.
            headers: { accept: "text/html,application/xhtml+xml" },
            signal: controller.signal
          });
          if (stopped || !response?.ok) return false;
          if (response.url && parsePostInfoFromUrl(response.url, location.href)?.postId !== postId) return false;
          const contentType = String(response.headers?.get?.("content-type") || "").split(";", 1)[0].trim().toLowerCase();
          if (contentType !== "text/html") return false;
          const html = await response.text();
          if (stopped || controller.signal.aborted || html.length > POST_REFETCH_MAX_CHARS || isSensitiveThreadsRoute(location.href)) return false;
          extractInlineJsonScriptTexts(html, { maxScriptLength: NETWORK_RESPONSE_MAX_BYTES }).filter((text) => /video_versions|image_versions|carousel_media/.test(text)).forEach((text) => extractVideoUrlsFromText(text));
          return hasStructuredPostMedia(postId);
        } catch (error) {
          return false;
        } finally {
          window.clearTimeout(timer);
          lifecycleSignal.removeEventListener?.("abort", abort);
          state.postRefetches.delete(postId);
          state.postRefetches.set(postId, { promise: null, finishedAt: Date.now() });
          trimMapToSize(state.postRefetches, 160);
        }
      })();
      state.postRefetches.set(postId, { promise, finishedAt: 0 });
      return promise;
    }
    async function mediaItemFromElementWithRetry(element) {
      if (stopped) return null;
      let item = mediaItemFromElement(element);
      if (item) return item;
      const mayBeVideo = element?.tagName === "VIDEO" || element?.tagName === "IMG" && isLikelyVideoThumbnail(element);
      if (!mayBeVideo) return null;
      toast(message("resolvingVideoUrl"));
      const postContext = findPostContext(element);
      if (await refetchPostMedia(postContext)) {
        if (stopped) return null;
        item = mediaItemFromElement(element);
        if (item) return item;
      }
      if (stopped) return null;
      const associatedVideo = getAssociatedVideoElement(element);
      const playerSrc = associatedVideo?.currentSrc || associatedVideo?.src || "";
      if (/^blob:/i.test(playerSrc)) return null;
      await nudgeVideoLoading(element);
      for (let attempt = 0; attempt < 10; attempt += 1) {
        await new Promise((resolve) => window.setTimeout(resolve, 250));
        if (stopped) return null;
        scanInlineScriptsForVideoUrls();
        item = mediaItemFromElement(element);
        if (item) return item;
      }
      return null;
    }
    function blockEvent(event) {
      event.preventDefault();
      event.stopPropagation();
      if (typeof event.stopImmediatePropagation === "function") {
        event.stopImmediatePropagation();
      }
    }
    async function activateButton(button, activationToken, options = {}) {
      if (stopped || !isPerMediaDownloadEnabled() || !isValidUserActivationToken(activationToken)) return false;
      if (button.dataset.tmBusy === "1") return false;
      const element = options.element || state.elementByButton.get(button);
      if (button === state.hoverButton && !getHoverButtonPosition(element)) {
        hideHoverButton();
        return false;
      }
      const resolveMediaItem = options.resolveMediaItem || mediaItemFromElementWithRetry;
      const startDownload = options.downloadItemFn || downloadItem;
      const setTimer = options.setTimeoutFn || ((callback, delayMs) => window.setTimeout(callback, delayMs));
      const downloads = getButtonDownloads(button);
      if (element && downloads.some((download2) => download2.element === element)) {
        toast(message("downloadAlreadyRunning"));
        return false;
      }
      button.dataset.tmBusy = "1";
      const item = element ? await resolveMediaItem(element) : null;
      if (stopped || !isPerMediaDownloadEnabled()) {
        button.dataset.tmBusy = "0";
        return false;
      }
      if (!item) {
        toast(message("videoUrlNotFound"));
        setTimer(() => {
          button.dataset.tmBusy = "0";
        }, 700);
        return false;
      }
      if (downloads.some((download2) => areMediaUrlsEquivalent(download2.url, item.url))) {
        toast(message("downloadAlreadyRunning"));
        button.dataset.tmBusy = "0";
        return false;
      }
      const download = { element, url: item.url };
      downloads.push(download);
      setTimer(() => {
        button.dataset.tmBusy = "0";
      }, 700);
      try {
        return await startDownload(item, activationToken);
      } finally {
        downloads.splice(downloads.indexOf(download), 1);
      }
    }
    function getButtonDownloads(button) {
      let downloads = state.downloadsByButton.get(button);
      if (!downloads) {
        downloads = [];
        state.downloadsByButton.set(button, downloads);
      }
      return downloads;
    }
    function handleButtonClick(event) {
      blockEvent(event);
      const activationToken = createUserActivationToken(event);
      if (activationToken) activateButton(event.currentTarget, activationToken);
    }
    function stopButtonEvent(event) {
      blockEvent(event);
    }
    function findButtonFromEvent(event) {
      const path = typeof event.composedPath === "function" ? event.composedPath() : [];
      const pathButton = path.find((node) => node?.classList?.contains?.(BUTTON_CLASS));
      if (pathButton) return pathButton;
      return event.target?.closest?.(`.${BUTTON_CLASS}`) || null;
    }
    function handleGlobalButtonEvent(event) {
      const button = findButtonFromEvent(event);
      if (!button) return;
      blockEvent(event);
      if (event.type === "click") {
        const activationToken = createUserActivationToken(event);
        if (activationToken) activateButton(button, activationToken);
      }
    }
    function bindGlobalButtonEvents() {
      [
        "pointerdown",
        "pointerup",
        "mousedown",
        "mouseup",
        "touchstart",
        "touchend",
        "click",
        "dblclick"
      ].forEach((eventName) => {
        listen(window, eventName, handleGlobalButtonEvent, true);
        listen(document, eventName, handleGlobalButtonEvent, true);
      });
    }
    function findMediaContainer(element) {
      const base = element.closest?.("picture") || element;
      const mediaRect = element.getBoundingClientRect();
      let best = base.parentElement || base;
      let node = best;
      for (let depth = 0; node && depth < 6; depth += 1) {
        const rect = node.getBoundingClientRect();
        const closeWidth = rect.width <= mediaRect.width + 96;
        const closeHeight = rect.height <= mediaRect.height + 96;
        const containsOnlyThisMedia = visibleMediaCount(node) <= 1;
        if (rect.width >= mediaRect.width * 0.85 && rect.height >= mediaRect.height * 0.85 && closeWidth && closeHeight && containsOnlyThisMedia) {
          best = node;
          node = node.parentElement;
          continue;
        }
        break;
      }
      return best;
    }
    function prepareContainer(container) {
      const computedPosition = window.getComputedStyle(container).position;
      if (computedPosition === "static") {
        container.style.position = "relative";
      }
    }
    function isVideoTargetElement(element) {
      if (element?.tagName === "VIDEO") return true;
      if (element?.tagName === "IMG") {
        return Boolean(findAssociatedVideoForImage(element)) || isLikelyVideoThumbnail(element);
      }
      return false;
    }
    function ensureHoverButton() {
      if (!isPerMediaDownloadEnabled()) return null;
      if (state.hoverButton) return state.hoverButton;
      const button = document.createElement("button");
      button.type = "button";
      button.className = BUTTON_CLASS;
      button.innerHTML = `
            <svg aria-hidden="true" viewBox="0 0 24 24">
                <path d="M12 4v12M8 12l4 4 4-4M4 20h16" />
            </svg>
        `;
      button.title = message("downloadMedia");
      button.setAttribute("aria-label", message("downloadMedia"));
      button.dataset.tmHidden = "1";
      button.addEventListener("click", handleButtonClick, true);
      button.addEventListener("mousedown", stopButtonEvent, true);
      button.addEventListener("pointerdown", stopButtonEvent, true);
      button.addEventListener("mouseenter", () => window.clearTimeout(state.hideTimer), true);
      button.addEventListener("mouseleave", scheduleHideHoverButton, true);
      document.body.appendChild(button);
      state.hoverButton = button;
      state.elementByButton.set(button, null);
      state.liveButtons.add(button);
      return button;
    }
    function showHoverButton(element) {
      if (!isPerMediaDownloadEnabled() || !element || !document.documentElement.contains(element)) return;
      const button = ensureHoverButton();
      if (!button) return;
      if (!positionFloatingButton(button, element)) return;
      state.hoverElement = element;
      state.elementByButton.set(button, element);
      button.dataset.tmHidden = "0";
      button.dataset.tmKind = isVideoTargetElement(element) ? "video" : "photo";
    }
    function hideHoverButton() {
      const button = state.hoverButton;
      if (!button) {
        state.hoverElement = null;
        return;
      }
      if (button.dataset.tmHidden === "1" && !state.hoverElement) return;
      state.hoverElement = null;
      button.dataset.tmHidden = "1";
      button.style.left = "";
      button.style.top = "";
      state.elementByButton.set(button, null);
    }
    function cleanupPerMediaDownloadButton() {
      clearHoverScanQueue();
      window.clearTimeout(state.hideTimer);
      state.hideTimer = 0;
      state.pendingHoverPoint = null;
      state.hoverElement = null;
      if (state.hoverButton) {
        state.hoverButton.remove();
        state.liveButtons.delete(state.hoverButton);
        state.hoverButton = null;
      }
      state.elementByButton = /* @__PURE__ */ new WeakMap();
    }
    function scheduleHideHoverButton() {
      window.clearTimeout(state.hideTimer);
      state.hideTimer = window.setTimeout(() => {
        if (document.querySelector(`.${BUTTON_CLASS}:hover`)) return;
        hideHoverButton();
      }, 140);
    }
    function getHoverButtonPosition(element) {
      if (!element || !document.documentElement.contains(element)) return null;
      const rect = element.getBoundingClientRect();
      const viewer = element.closest?.('dialog,[role="dialog"]');
      let clipLeft = 8;
      let clipTop = 8;
      let clipRight = window.innerWidth - 8;
      let clipBottom = window.innerHeight - 8;
      const headers = [];
      for (let parent = element.parentElement; parent && (!viewer || parent !== viewer.parentElement); parent = parent.parentElement) {
        if (parent === document.documentElement) continue;
        const style = window.getComputedStyle(parent);
        if (parent === document.body) {
          const rootStyle = window.getComputedStyle(document.documentElement);
          if (rootStyle.overflowX === "visible" && rootStyle.overflowY === "visible") continue;
        }
        if (style.display === "inline" || style.display === "contents") continue;
        const header = parent === viewer ? null : parent.previousElementSibling;
        if (header && /^(sticky|fixed)$/.test(window.getComputedStyle(header).position)) {
          headers.push(header.getBoundingClientRect());
        }
        const isMain = parent === viewer || parent.matches?.('main,[role="main"]');
        const clipsX = isMain || /^(auto|scroll)$/.test(style.overflowX) && parent.scrollWidth > parent.clientWidth;
        const clipsY = isMain || /^(auto|scroll)$/.test(style.overflowY) && parent.scrollHeight > parent.clientHeight;
        if (!clipsX && !clipsY) continue;
        const bounds = parent.getBoundingClientRect();
        const scaleX = parent.offsetWidth > 0 ? bounds.width / parent.offsetWidth : 1;
        const scaleY = parent.offsetHeight > 0 ? bounds.height / parent.offsetHeight : 1;
        const x = bounds.left + parent.clientLeft * scaleX;
        const y = bounds.top + parent.clientTop * scaleY;
        if (clipsX) {
          clipLeft = Math.max(clipLeft, x);
          clipRight = Math.min(clipRight, x + parent.clientWidth * scaleX);
        }
        if (clipsY) {
          clipTop = Math.max(clipTop, y);
          clipBottom = Math.min(clipBottom, y + parent.clientHeight * scaleY);
        }
      }
      for (const headerRect of headers.sort((a, b) => a.top - b.top)) {
        if (headerRect.top <= clipTop && headerRect.bottom > clipTop && headerRect.left <= Math.max(clipLeft, rect.left) && headerRect.right >= Math.min(clipRight, rect.right)) {
          clipTop = headerRect.bottom;
        }
      }
      if (rect.bottom <= clipTop || rect.top >= clipBottom || rect.right <= clipLeft || rect.left >= clipRight || clipRight - clipLeft < 34 || clipBottom - clipTop < 34) return null;
      return {
        left: Math.min(Math.max(Math.round(rect.left + 10), clipLeft), clipRight - 34),
        top: Math.min(Math.max(Math.round(rect.top + 10), clipTop), clipBottom - 34)
      };
    }
    function positionFloatingButton(button, element) {
      const position = getHoverButtonPosition(element);
      if (!position) {
        hideHoverButton();
        return false;
      }
      button.style.left = `${position.left}px`;
      button.style.top = `${position.top}px`;
      return true;
    }
    function isPlausibleStandaloneVideoAnchor(video) {
      const rect = video.getBoundingClientRect();
      if (!isVisibleRect(rect)) return false;
      const desktopLayout = window.innerWidth >= 760;
      const looksLikeChromeOrHiddenPlayer = desktopLayout && rect.left < 120 && rect.top < 120;
      if (looksLikeChromeOrHiddenPlayer) return false;
      return true;
    }
    function isDownloadableHoverMedia(element) {
      if (!element) return false;
      if (element.tagName === "IMG") return isLikelyPostImage(element);
      if (element.tagName === "VIDEO") return isLikelyPostVideo(element) && isPlausibleStandaloneVideoAnchor(element);
      return false;
    }
    function isPlausibleHoverRect(rect) {
      if (!isVisibleRect(rect)) return false;
      const desktopLayout = window.innerWidth >= 760;
      if (desktopLayout && rect.left < 120 && rect.top < 120) return false;
      return true;
    }
    function isLikelyVideoSurface(element) {
      if (!element || element.nodeType !== Node.ELEMENT_NODE) return false;
      const rect = element.getBoundingClientRect();
      if (!isVisibleRect(rect)) return false;
      return hasOverlappingVideoControl(rect, element) || Array.from(element.querySelectorAll?.("video") || []).some(isLikelyPostVideo);
    }
    function isLikelyMediaSurface(element) {
      if (!element || element.nodeType !== Node.ELEMENT_NODE) return false;
      if (element === document.body || element === document.documentElement) return false;
      if (element.classList?.contains?.(BUTTON_CLASS) || element.classList?.contains?.(POST_TOOL_CLASS) || element.classList?.contains?.(COPY_TOOL_CLASS) || element.classList?.contains?.(LINK_TOOL_CLASS)) return false;
      const rect = element.getBoundingClientRect();
      if (!isPlausibleHoverRect(rect)) return false;
      if (rect.width > Math.min(window.innerWidth - 24, 820)) return false;
      if (rect.height > Math.min(window.innerHeight - 24, 820)) return false;
      const bgUrl = getCssBackgroundImageUrl(element);
      if (bgUrl && isImageUrl(bgUrl)) return true;
      if (isLikelyVideoSurface(element)) return true;
      return false;
    }
    function rectContainsPoint(rect, x, y) {
      return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
    }
    function isPlausiblePointSearchScope(element, x, y) {
      if (!element || element.nodeType !== Node.ELEMENT_NODE) return false;
      if (element === document.body || element === document.documentElement) return false;
      const rect = element.getBoundingClientRect();
      if (!isPlausibleHoverRect(rect) || !rectContainsPoint(rect, x, y)) return false;
      return rect.width <= Math.min(window.innerWidth, 920) && rect.height <= Math.min(window.innerHeight, 920);
    }
    function collectPointMediaCandidates(scope, x, y, candidates, seen) {
      if (!scope || scope.nodeType !== Node.ELEMENT_NODE) return;
      const addMedia = (element) => {
        if (!element || seen.has(element) || !isDownloadableHoverMedia(element)) return;
        const rect = element.getBoundingClientRect();
        if (!isPlausibleHoverRect(rect) || !rectContainsPoint(rect, x, y)) return;
        seen.add(element);
        candidates.push({ element, rect });
      };
      addMedia(scope);
      if (!isPlausiblePointSearchScope(scope, x, y)) return;
      Array.from(scope.querySelectorAll?.("img, video") || []).forEach(addMedia);
    }
    function findMediaFromPoint(x, y) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
      if (typeof document.elementsFromPoint !== "function") {
        const fallbackCandidates = Array.from(document.querySelectorAll("img, video")).filter(isDownloadableHoverMedia).map((element) => ({ element, rect: element.getBoundingClientRect() })).filter((item) => isPlausibleHoverRect(item.rect)).filter((item) => rectContainsPoint(item.rect, x, y)).sort((a, b) => a.rect.width * a.rect.height - b.rect.width * b.rect.height);
        return fallbackCandidates[0]?.element || null;
      }
      const candidates = [];
      const seen = /* @__PURE__ */ new Set();
      const pointElements = document.elementsFromPoint(x, y).filter((element) => !element?.classList?.contains?.(BUTTON_CLASS)).filter((element) => !element?.classList?.contains?.(POST_TOOL_CLASS)).filter((element) => !element?.classList?.contains?.(COPY_TOOL_CLASS)).filter((element) => !element?.classList?.contains?.(LINK_TOOL_CLASS)).slice(0, 12);
      pointElements.forEach((element) => {
        collectPointMediaCandidates(element, x, y, candidates, seen);
        let node = element.parentElement;
        for (let depth = 0; node && depth < 4; depth += 1, node = node.parentElement) {
          collectPointMediaCandidates(node, x, y, candidates, seen);
        }
      });
      candidates.sort((a, b) => a.rect.width * a.rect.height - b.rect.width * b.rect.height);
      return candidates[0]?.element || null;
    }
    function findMediaFromEvent(event) {
      return findMediaFromPoint(event.clientX, event.clientY);
    }
    function findMediaSurfaceFromEvent(event) {
      const path = typeof event.composedPath === "function" ? event.composedPath() : [];
      const candidates = path.filter((node) => node?.nodeType === Node.ELEMENT_NODE).filter(isLikelyMediaSurface).map((element) => ({ element, rect: element.getBoundingClientRect() })).sort((a, b) => a.rect.width * a.rect.height - b.rect.width * b.rect.height);
      return candidates[0]?.element || null;
    }
    function isPrimaryPointerDown(event) {
      return Boolean(event?.buttons && event.buttons & 1);
    }
    function getHoverScanIntervalMs() {
      const value = Number(USER_OPTIONS.hoverScanIntervalMs);
      return Number.isFinite(value) ? Math.max(0, value) : 160;
    }
    function clearHoverScanQueue() {
      window.clearTimeout(state.hoverScanTimer);
      state.hoverScanTimer = 0;
      if (state.hoverMoveRaf) {
        window.cancelAnimationFrame(state.hoverMoveRaf);
        state.hoverMoveRaf = 0;
      }
    }
    function setPointerDragActive(event) {
      if (!isPerMediaDownloadEnabled()) return;
      if (findButtonFromEvent(event)) return;
      state.pointerDragActive = true;
      state.pendingHoverPoint = null;
      clearHoverScanQueue();
      hideHoverButton();
    }
    function clearPointerDragActive() {
      state.pointerDragActive = false;
    }
    function processMediaPointerMove(point) {
      if (!isPerMediaDownloadEnabled()) return;
      const button = state.hoverButton;
      if (button && (point.target === button || button.contains(point.target))) {
        return;
      }
      const media = findMediaFromPoint(point.clientX, point.clientY);
      if (!media) {
        scheduleHideHoverButton();
        return;
      }
      window.clearTimeout(state.hideTimer);
      showHoverButton(media);
    }
    function runQueuedHoverScan() {
      if (!isPerMediaDownloadEnabled()) return;
      if (state.hoverMoveRaf) return;
      state.hoverMoveRaf = window.requestAnimationFrame(() => {
        state.hoverMoveRaf = 0;
        state.lastHoverScanAt = Date.now();
        const point = state.pendingHoverPoint;
        state.pendingHoverPoint = null;
        if (point) processMediaPointerMove(point);
      });
    }
    function scheduleHoverScan() {
      const interval = getHoverScanIntervalMs();
      const elapsed = Date.now() - state.lastHoverScanAt;
      if (elapsed >= interval) {
        window.clearTimeout(state.hoverScanTimer);
        state.hoverScanTimer = 0;
        runQueuedHoverScan();
        return;
      }
      if (state.hoverScanTimer) return;
      state.hoverScanTimer = window.setTimeout(() => {
        state.hoverScanTimer = 0;
        runQueuedHoverScan();
      }, interval - elapsed);
    }
    function handleMediaPointerMove(event) {
      if (!isPerMediaDownloadEnabled()) {
        cleanupPerMediaDownloadButton();
        return;
      }
      if (state.pointerDragActive || isPrimaryPointerDown(event)) {
        state.pendingHoverPoint = null;
        clearHoverScanQueue();
        hideHoverButton();
        return;
      }
      state.pendingHoverPoint = {
        clientX: event.clientX,
        clientY: event.clientY,
        target: event.target
      };
      scheduleHoverScan();
    }
    function bindHoverEvents() {
      if (window.PointerEvent) {
        listen(document, "pointermove", handleMediaPointerMove, true);
        listen(document, "pointerdown", setPointerDragActive, true);
        listen(document, "pointerup", clearPointerDragActive, true);
        listen(document, "pointercancel", clearPointerDragActive, true);
      } else {
        listen(document, "mousemove", handleMediaPointerMove, true);
        listen(document, "mousedown", setPointerDragActive, true);
        listen(document, "mouseup", clearPointerDragActive, true);
      }
      listen(document, "scroll", refreshButtonsSoon, true);
      listen(window, "resize", refreshButtonsSoon, true);
    }
    function findAssociatedVideoForImage(img, knownVideos) {
      const postRoot = findPostRoot(img);
      const videos = (knownVideos || Array.from(postRoot?.querySelectorAll?.("video") || [])).filter(isLikelyPostVideo).filter((video) => !postRoot || findPostRoot(video) === postRoot);
      const imgRect = img.getBoundingClientRect();
      let node = img;
      for (let depth = 0; node && depth < 7; depth += 1) {
        const containedVideo = Array.from(node.querySelectorAll?.("video") || []).find((video) => isLikelyPostVideo(video) && rectsOverlap(imgRect, video.getBoundingClientRect()));
        if (containedVideo) return containedVideo;
        const hasVideoUi = hasOverlappingVideoControl(imgRect, node);
        if (hasVideoUi && videos.length === 1) return videos[0];
        node = node.parentElement;
      }
      return videos.find((video) => rectsOverlap(imgRect, video.getBoundingClientRect())) || null;
    }
    function findPostRoot(element) {
      const nearestBoundary = element.closest?.('article,[role="article"],[data-pressable-container]');
      if (nearestBoundary && findBestPostInfoInNode(nearestBoundary, element, true)) {
        return nearestBoundary;
      }
      let node = element;
      for (let depth = 0; node && depth < 14; depth += 1) {
        if (findBestPostInfoInNode(node, element, true)) return node;
        node = node.parentElement;
      }
      return element.parentElement || element;
    }
    function pickMappedVideoUrlForThumbnail(img, postContext) {
      const singleUrl = getSinglePostVideoUrl(postContext.postId);
      if (!singleUrl) return null;
      const root = findPostRoot(img);
      const thumbnails = Array.from(root.querySelectorAll?.("img") || []).filter(isLikelyPostImage).filter(isLikelyVideoThumbnail);
      if (thumbnails.length <= 1 && thumbnails.includes(img)) {
        return singleUrl;
      }
      return null;
    }
    function pickMappedVideoUrlForSurface(surface, postContext) {
      const singleUrl = getSinglePostVideoUrl(postContext.postId);
      if (!singleUrl) return null;
      const root = findPostRoot(surface);
      const surfaceRect = surface.getBoundingClientRect();
      const surfaces = [
        ...Array.from(root.querySelectorAll?.("img") || []).filter(isLikelyPostImage).filter(isLikelyVideoThumbnail),
        ...Array.from(root.querySelectorAll?.('div, a, [role="button"]') || []).filter(isLikelyMediaSurface).filter(isLikelyVideoSurface)
      ];
      const uniqueSurfaces = surfaces.filter((item, index) => surfaces.indexOf(item) === index).map((item) => ({ item, rect: item.getBoundingClientRect() })).sort((a, b) => a.rect.top - b.rect.top || a.rect.left - b.rect.left);
      const matchingSurfaces = uniqueSurfaces.filter(({ rect }) => rectsOverlap(surfaceRect, rect));
      if (uniqueSurfaces.length <= 1 && matchingSurfaces.length === 1) {
        return singleUrl;
      }
      return null;
    }
    function isLikelyVideoThumbnail(img) {
      const imgRect = img.getBoundingClientRect();
      let node = img;
      for (let depth = 0; node && depth < 7; depth += 1) {
        const hasVideo = Array.from(node.querySelectorAll?.("video") || []).some((video) => isLikelyPostVideo(video) && rectsOverlap(imgRect, video.getBoundingClientRect()));
        if (hasVideo) return true;
        if (hasOverlappingVideoControl(imgRect, node)) return true;
        node = node.parentElement;
      }
      return false;
    }
    function hasOverlappingVideoControl(mediaRect, root) {
      const labelledControls = Array.from(root.querySelectorAll?.('[aria-label], [role="button"]') || []);
      return labelledControls.some((uiNode) => {
        const label = uiNode.getAttribute("aria-label") || uiNode.textContent || "";
        if (!/(?:play|pause|mute|unmute|audio|sound|再生|一時停止|ミュート|音声|サウンド|播放|暫停|暂停|靜音|静音|取消靜音|取消静音|音訊|音频)/i.test(label)) return false;
        const controlRect = uiNode.getBoundingClientRect();
        return rectsOverlap(mediaRect, controlRect);
      });
    }
    function getCurrentDetailPostInfo() {
      return parsePostInfoFromUrl(location.href);
    }
    function isDetailPostPage() {
      return Boolean(getCurrentDetailPostInfo());
    }
    function getPickerPostInfo() {
      return getCurrentDetailPostInfo() || parseMediaViewerPostInfo(location.href);
    }
    function getVisibleRectScore(element) {
      const rect = element.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return Number.MAX_SAFE_INTEGER;
      return Math.abs(rect.top - 80) + Math.max(0, rect.left);
    }
    function scoreDetailPostRootCandidate(node, link) {
      const rect = node.getBoundingClientRect();
      if (rect.width < 260 || rect.height < 140) return Number.NEGATIVE_INFINITY;
      if (node === document.body || node === document.documentElement) return Number.NEGATIVE_INFINITY;
      if (countTopLevelPostBlocks(node) > 1) return Number.NEGATIVE_INFINITY;
      const mediaCount = node.querySelectorAll?.("img, video")?.length || 0;
      if (mediaCount === 0) return Number.NEGATIVE_INFINITY;
      let score = 0;
      if (node.hasAttribute?.("data-pressable-container")) score += 2e4;
      if (node.querySelector?.("time[datetime]")) score += 3e3;
      if (findDetailActionBar(node)) score += 2500;
      if (link && node.contains(link)) score += 1e3;
      score += Math.min(mediaCount, 12) * 120;
      score += Math.min(rect.height, 1200);
      score -= Math.abs(rect.top - 80) * 0.5;
      if (rect.height > window.innerHeight * 3) score -= 6e3;
      return score;
    }
    function findDetailPostRootByPermalink() {
      const info = getCurrentDetailPostInfo();
      if (!info?.postId) return null;
      const candidates = [];
      Array.from(document.querySelectorAll('a[href*="/post/"]')).forEach((link) => {
        const linkInfo = parsePostInfoFromUrl(link.href);
        if (linkInfo?.postId !== info.postId) return;
        let node = link;
        for (let depth = 0; node && depth < 16; depth += 1) {
          if (node.nodeType === Node.ELEMENT_NODE) {
            const score = scoreDetailPostRootCandidate(node, link);
            if (Number.isFinite(score)) {
              candidates.push({ node, score });
            }
          }
          node = node.parentElement;
        }
      });
      return candidates.sort((a, b) => b.score - a.score)[0]?.node || null;
    }
    function countTopLevelPostBlocks(node) {
      const blocks = collectPostContainers(node).filter((block) => block === node || node.contains?.(block));
      if (node?.matches?.(POST_BOUNDARY_SELECTOR) && hasPostTime(node)) blocks.push(node);
      return new Set(blocks.filter((block) => {
        const outer = block.parentElement ? getPostContainer(block.parentElement) : null;
        return !outer || !(outer === node || node.contains?.(outer));
      })).size;
    }
    function findDetailPostRoot() {
      if (!isDetailPostPage()) return null;
      const ownBlock = findOwnPostBlock(getCurrentDetailPostInfo()?.postId);
      if (ownBlock?.container) return ownBlock.container;
      const permalinkRoot = findDetailPostRootByPermalink();
      if (permalinkRoot) return permalinkRoot;
      const articleCandidates = Array.from(document.querySelectorAll('article,[role="article"]')).filter((node) => {
        const ids2 = getPostIdsInNode(node);
        if (ids2.size && (ids2.size !== 1 || !ids2.has(getCurrentDetailPostInfo()?.postId))) return false;
        const rect = node.getBoundingClientRect();
        return rect.width > 260 && rect.height > 140 && rect.bottom > 0 && rect.top < window.innerHeight;
      }).sort((a, b) => getVisibleRectScore(a) - getVisibleRectScore(b));
      if (articleCandidates[0]) return articleCandidates[0];
      const media = Array.from(document.querySelectorAll("img, video")).filter(isDownloadableHoverMedia).sort((a, b) => getVisibleRectScore(a) - getVisibleRectScore(b))[0];
      const mediaRoot = media ? findPostRoot(media) : null;
      const ids = mediaRoot ? getPostIdsInNode(mediaRoot) : /* @__PURE__ */ new Set();
      return ids.size && (ids.size !== 1 || !ids.has(getCurrentDetailPostInfo()?.postId)) ? null : mediaRoot;
    }
    function findDetailActionBar(root) {
      if (!root) return null;
      const hasThreeSizedControls = (node) => {
        let count = 0;
        for (const control of Array.from(node.querySelectorAll('button,a,[role="button"]') || [])) {
          const controlRect = control.getBoundingClientRect();
          if (controlRect.width >= 20 && controlRect.height >= 20) count += 1;
          if (count >= 3) return true;
        }
        return false;
      };
      const candidates = Array.from(root.querySelectorAll("div")).map((node) => ({ node, rect: node.getBoundingClientRect() })).filter((item) => item.rect.width > 180 && item.rect.height >= 28 && item.rect.height <= 80).filter((item) => hasThreeSizedControls(item.node)).sort((a, b) => b.rect.top - a.rect.top);
      return candidates[0]?.node || null;
    }
    function isInjectedPostToolNode(node) {
      return Boolean(node?.closest?.(
        `.${BUTTON_CLASS},.${POST_TOOL_CLASS},.${COPY_TOOL_CLASS},.${LINK_TOOL_CLASS}`
      ));
    }
    const ACTION_LABEL_PATTERNS = Object.freeze([
      ["share", /^(?:分享|share|シェア(?:する)?|공유(?:하기)?)$/i],
      ["repost", /^(?:轉發|转发|repost|再投稿|리포스트)$/i],
      // Once the viewer has replied, the same control reads 已回覆, 已回复,
      // Replied, 返信済み or 답글을 달았습니다.
      ["reply", /^(?:已?回覆|已?回复|reply|replied|返信(?:済み)?|답글(?:\s*달기)?|답글을\s*달았습니다)$/i]
    ]);
    function getActionIconLabel(svg, container) {
      const ownLabel = svg?.getAttribute?.("aria-label") || svg?.querySelector?.("title")?.textContent;
      if (ownLabel) return String(ownLabel).trim();
      const control = svg?.closest?.(
        '[role="button"][aria-label],button[aria-label],a[aria-label],[tabindex="0"][aria-label]'
      );
      if (!control || container && !container.contains?.(control)) return "";
      return String(control.getAttribute?.("aria-label") || "").trim();
    }
    function classifyActionIcon(svg, container) {
      if (!svg || isInjectedPostToolNode(svg)) return "";
      const label = getActionIconLabel(svg, container);
      const labelled = label && ACTION_LABEL_PATTERNS.find(([, pattern]) => pattern.test(label));
      if (labelled) return labelled[0];
      if (isStableThreadsShareGlyph(svg)) return "share";
      if (isStableThreadsRepostGlyph(svg)) return "repost";
      if (isStableThreadsReplyGlyph(svg)) return "reply";
      return "";
    }
    function hasPostTime(boundary, depth = 0) {
      if (!boundary || depth > 8) return false;
      return Array.from(boundary.querySelectorAll?.("time") || []).some((time) => {
        let inner = time.closest?.(POST_BOUNDARY_SELECTOR) || null;
        for (let hops = 0; inner && inner !== boundary && hops < MAX_POST_CONTEXT_ANCESTORS; hops += 1) {
          if (hasPostTime(inner, depth + 1)) return false;
          inner = inner.parentElement?.closest?.(POST_BOUNDARY_SELECTOR) || null;
        }
        return inner === boundary;
      });
    }
    function getPostContainer(node) {
      let boundary = node?.closest?.(POST_BOUNDARY_SELECTOR) || null;
      for (let depth = 0; boundary && depth < MAX_POST_CONTEXT_ANCESTORS; depth += 1) {
        if (hasPostTime(boundary)) return boundary;
        boundary = boundary.parentElement?.closest?.(POST_BOUNDARY_SELECTOR) || null;
      }
      return null;
    }
    function getOwnPostInfo(container) {
      return getTimeLinkedPostInfo(container) || getUnlinkedTimePost(container)?.info || null;
    }
    function getTimeLinkedPostInfo(container) {
      if (!container) return null;
      let found = null;
      for (const time of Array.from(container.querySelectorAll?.("time") || [])) {
        if (getPostContainer(time) !== container) continue;
        const link = time.closest?.('a[href*="/post/"]');
        if (!link || !container.contains?.(link)) continue;
        const info = parsePostInfoFromUrl(link.href || link.getAttribute?.("href"));
        if (!info?.postId) continue;
        if (!found) {
          found = info;
        } else if (normalizePostIdentity(found.postId) !== normalizePostIdentity(info.postId)) {
          return null;
        }
      }
      return found;
    }
    function getThreadsProfileAuthor(link) {
      try {
        const url = new URL(link?.href || link?.getAttribute?.("href") || "", location.href);
        if (!/^(?:www\.)?threads\.(?:com|net)$/i.test(url.hostname)) return null;
        return url.pathname.match(/^\/@([A-Za-z0-9._]{1,30})\/?$/)?.[1]?.toLowerCase() || null;
      } catch {
        return null;
      }
    }
    function getUnlinkedTimePost(container) {
      if (!container) return null;
      const ownTimes = Array.from(container.querySelectorAll?.("time") || []).filter((time) => getPostContainer(time) === container);
      if (!ownTimes.length || ownTimes.some((time) => time.closest?.("a"))) return null;
      const ownLinks = Array.from(container.querySelectorAll?.("a[href]") || []).filter((link) => getPostContainer(link) === container);
      const author = ownLinks.map(getThreadsProfileAuthor).find(Boolean);
      if (!author) return null;
      let found = null;
      for (const link of ownLinks) {
        const info = parsePostInfoFromUrl(link.href || link.getAttribute?.("href"));
        if (!info?.postId || info.author.toLowerCase() !== author) continue;
        if (!found) {
          found = { info, link };
        } else if (normalizePostIdentity(found.info.postId) !== normalizePostIdentity(info.postId)) {
          return null;
        }
      }
      return found;
    }
    function isClickableActionSlot(slot) {
      if (slot?.matches?.('[role="button"],button,a,[tabindex="0"]')) return true;
      if (slot?.querySelector?.('[role="button"],button,a,[tabindex="0"]')) return true;
      return window?.getComputedStyle?.(slot)?.cursor === "pointer";
    }
    function getSvgPathData(svg) {
      return Array.from(svg?.querySelectorAll?.("path") || []).map((path) => String(path.getAttribute?.("d") || "").trim().replace(/\s+/g, " ")).filter(Boolean);
    }
    function isStableThreadsShareGlyph(svg, pathData = getSvgPathData(svg)) {
      const viewBox = String(svg?.getAttribute?.("viewBox") || "").trim().replace(/\s+/g, " ");
      if (viewBox !== "0 0 24 24" || pathData.length !== 1) return false;
      const tokens = pathData[0].slice(0, 160).match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:[eE][-+]?\d+)?/g) || [];
      return THREADS_SHARE_GLYPH_PREFIX_TOKENS.every(
        (expected, index) => typeof expected === "string" ? tokens[index] === expected : Math.abs(Number(tokens[index]) - expected) <= 1e-3
      );
    }
    function glyphTokensMatchAt(tokens, expected, start2 = 0) {
      return expected.every(
        (value, index) => typeof value === "string" ? tokens[start2 + index] === value : Math.abs(Number(tokens[start2 + index]) - value) <= 1e-3
      );
    }
    function matchesThreadsGlyph(svg, prefixTokens, runTokens) {
      const viewBox = String(svg?.getAttribute?.("viewBox") || "").trim().replace(/\s+/g, " ");
      if (viewBox !== "0 0 24 24") return false;
      const pathData = getSvgPathData(svg);
      if (pathData.length !== 1) return false;
      const tokens = pathData[0].slice(0, 240).match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:[eE][-+]?\d+)?/g) || [];
      if (!glyphTokensMatchAt(tokens, prefixTokens)) return false;
      for (let start2 = prefixTokens.length; start2 + runTokens.length <= tokens.length; start2 += 1) {
        if (glyphTokensMatchAt(tokens, runTokens, start2)) return true;
      }
      return false;
    }
    function isStableThreadsReplyGlyph(svg) {
      return matchesThreadsGlyph(svg, THREADS_REPLY_GLYPH_PREFIX_TOKENS, THREADS_REPLY_GLYPH_RUN_TOKENS) || matchesThreadsGlyph(svg, THREADS_REPLIED_GLYPH_PREFIX_TOKENS, THREADS_REPLIED_GLYPH_RUN_TOKENS);
    }
    function isStableThreadsRepostGlyph(svg) {
      return matchesThreadsGlyph(svg, THREADS_REPOST_GLYPH_PREFIX_TOKENS, THREADS_REPOST_GLYPH_RUN_TOKENS);
    }
    function resolvePostActionRow(container) {
      const linkedPostInfo = getTimeLinkedPostInfo(container);
      const postInfo = linkedPostInfo || getUnlinkedTimePost(container)?.info || null;
      if (!postInfo) return null;
      const rows = /* @__PURE__ */ new Map();
      const unreadShareSvgs = [];
      for (const svg of Array.from(container.querySelectorAll?.("svg") || [])) {
        if (getPostContainer(svg) !== container) continue;
        const kind = classifyActionIcon(svg, container);
        if (!kind) continue;
        const slot = findShareIconSlot(svg, container);
        const row = slot?.parentElement;
        if (!row || row === container || !container.contains?.(row) || isInjectedPostToolNode(slot)) continue;
        if (!isCompactIconRect(slot.getBoundingClientRect?.()) || !isClickableActionSlot(slot)) {
          if (kind === "share") unreadShareSvgs.push(svg);
          continue;
        }
        const entry = rows.get(row) || { row, share: null, repost: null, reply: null };
        entry[kind] = entry[kind] || slot;
        rows.set(row, entry);
      }
      const kindCount = (entry) => Number(Boolean(entry.share)) + Number(Boolean(entry.repost)) + Number(Boolean(entry.reply));
      const rank = (entry) => [kindCount(entry), Number(Boolean(entry.reply)), Number(Boolean(entry.share))];
      const compare = (a, b) => {
        const left = rank(a);
        const right = rank(b);
        return right[0] - left[0] || right[1] - left[1] || right[2] - left[2];
      };
      const ranked = Array.from(rows.values()).filter((entry) => linkedPostInfo || entry.reply || entry.share).sort(compare);
      const best = ranked[0];
      if (!best) return null;
      if (ranked[1] && compare(best, ranked[1]) === 0) return null;
      return {
        container,
        postInfo,
        row: best.row,
        share: best.share,
        anchor: best.share || best.repost || best.reply,
        // Final unless a share icon could not be read yet.
        settled: Boolean(best.share) || !unreadShareSvgs.some((svg) => best.row.contains?.(svg))
      };
    }
    function collectPostContainers(scope = document) {
      const containers = /* @__PURE__ */ new Set();
      Array.from(scope?.querySelectorAll?.("time") || []).forEach((time) => {
        const container = getPostContainer(time);
        if (container) containers.add(container);
      });
      return Array.from(containers);
    }
    function findOwnPostBlock(postId) {
      const wanted = normalizePostIdentity(postId);
      if (!wanted) return null;
      let fallback = null;
      for (const container of collectPostContainers()) {
        if (normalizePostIdentity(getOwnPostInfo(container)?.postId) !== wanted) continue;
        const resolved = resolvePostActionRow(container);
        if (resolved) return resolved;
        fallback = fallback || { container, postInfo: getOwnPostInfo(container), row: null, share: null, anchor: null };
      }
      return fallback;
    }
    function findShareActionFromEvent(event) {
      const path = typeof event?.composedPath === "function" ? event.composedPath() : [];
      const origin = path.find((node) => node?.nodeType === 1 || typeof node?.closest === "function") || event?.target;
      if (!origin || isInjectedPostToolNode(origin)) return null;
      const control = origin.closest?.('[role="button"],button,a,[tabindex="0"]');
      const ownSvg = origin.tagName?.toLowerCase?.() === "svg" ? origin : origin.closest?.("svg");
      const svgs = [...ownSvg ? [ownSvg] : [], ...Array.from(control?.querySelectorAll?.("svg") || [])];
      if (!svgs.some((svg) => classifyActionIcon(svg) === "share")) return null;
      const container = getPostContainer(origin);
      if (!container) return findViewerDockShareAction(origin);
      const resolved = resolvePostActionRow(container);
      if (!resolved?.share) return null;
      return isSameOrDescendant(origin, resolved.share) ? resolved : null;
    }
    function findViewerDockShareAction(origin) {
      const postInfo = parseMediaViewerPostInfo(globalThis.location?.href);
      if (!postInfo) return null;
      const layer = findMediaViewerCloseButton()?.dialog;
      const share = layer ? findViewerDockShareSlot(layer) : null;
      if (!share || !isSameOrDescendant(origin, share)) return null;
      return { container: null, postInfo, row: share.parentElement, share, anchor: share, settled: true };
    }
    function isSameOrDescendant(node, ancestor) {
      for (let current = node, depth = 0; current && depth < 16; current = current.parentElement, depth += 1) {
        if (current === ancestor) return true;
      }
      return false;
    }
    function isShareSvg(svg) {
      if (classifyActionIcon(svg) !== "share") return false;
      const resolved = resolvePostActionRow(getPostContainer(svg));
      return Boolean(resolved?.share && isSameOrDescendant(svg, resolved.share));
    }
    function removeInjectedCleanLinkMenuItems() {
      document.querySelectorAll(`.${CLEAN_LINK_MENU_CLASS}`).forEach((item) => item.remove());
    }
    function clearNativeShareContext(reason = "cleared") {
      const context = state.pendingShareContext;
      if (state.nativeShareCloseTimer) {
        const clearTimer = typeof window !== "undefined" ? window.clearTimeout : clearTimeout;
        clearTimer(state.nativeShareCloseTimer);
        state.nativeShareCloseTimer = 0;
      }
      if (state.cleanLinkMenuTimer) {
        const clearTimer = typeof window !== "undefined" ? window.clearTimeout : clearTimeout;
        clearTimer(state.cleanLinkMenuTimer);
        state.cleanLinkMenuTimer = 0;
      }
      if (context?.expiryTimer) {
        const clearTimer = typeof window !== "undefined" ? window.clearTimeout : clearTimeout;
        clearTimer(context.expiryTimer);
      }
      if (context?.routeTimer) {
        const clearIntervalFn = typeof window !== "undefined" ? window.clearInterval : clearInterval;
        clearIntervalFn(context.routeTimer);
      }
      (context?.cleanSlot || context?.cleanItem)?.remove?.();
      state.pendingShareContext = null;
      return reason;
    }
    function getShareContextInvalidReason(context, currentRouteKey = getMediaRouteKey(), now = Date.now()) {
      if (!context?.cleanUrl) return "missing_context";
      if (context.routeKey !== currentRouteKey) return "route_change";
      if (now >= context.expiresAt && !context.menuContainer) return "expired";
      if (context.menuContainer && !context.menuContainer.isConnected) return "menu_closed";
      if (context.menuContainer && context.nativeItem && (!context.nativeItem.isConnected || !context.menuContainer.contains?.(context.nativeItem))) return "native_item_removed";
      if (context.menuContainer && context.cleanItem && (!context.cleanItem.isConnected || context.cleanItem.parentElement !== context.menuItemParent || !context.menuContainer.contains?.(context.cleanItem))) return "clean_item_removed";
      return "";
    }
    function pruneNativeShareContext() {
      const context = state.pendingShareContext;
      const invalidReason = getShareContextInvalidReason(context);
      if (invalidReason) {
        clearNativeShareContext(invalidReason);
        return false;
      }
      if (context.menuContainer && !isVisibleMenuItem(context.menuContainer)) {
        clearNativeShareContext("menu_hidden");
        return false;
      }
      return true;
    }
    function rememberNativeShareContext(event) {
      if (!isCopyOriginalLinkEnabled()) return;
      if (!isTrustedUserActivation(event)) return;
      const shareAction = findShareActionFromEvent(event);
      if (!shareAction) return;
      const shareButton = shareAction.share;
      const cleanUrl = buildCleanThreadsPostUrl(shareAction.postInfo);
      if (!cleanUrl) return;
      const routeKey = getMediaRouteKey();
      const currentContext = state.pendingShareContext;
      if (currentContext?.shareButton === shareButton && currentContext.routeKey === routeKey && Date.now() - currentContext.createdAt < 1500) {
        scheduleCleanLinkMenuInjection(0);
        return;
      }
      clearNativeShareContext("replaced");
      removeInjectedCleanLinkMenuItems();
      const createdAt = Date.now();
      const baselineMenuContainers = new Set(
        findNativeCopyLinkMenuItems().map(findNativeShareMenuContainer).filter(Boolean)
      );
      const context = {
        cleanUrl,
        shareButton,
        createdAt,
        expiresAt: createdAt + SHARE_CONTEXT_TIMEOUT_MS,
        routeKey,
        baselineMenuContainers,
        menuContainer: null,
        nativeItem: null,
        cleanItem: null,
        expiryTimer: window.setTimeout(() => {
          if (state.pendingShareContext?.createdAt === createdAt && !context.menuContainer) {
            clearNativeShareContext("expired");
          }
        }, SHARE_CONTEXT_TIMEOUT_MS),
        routeTimer: 0
      };
      state.pendingShareContext = context;
      context.routeTimer = window.setInterval(() => {
        if (state.pendingShareContext !== context) return;
        if (context.routeKey !== getMediaRouteKey()) {
          clearNativeShareContext("route_change");
        } else if (context.menuContainer) {
          pruneNativeShareContext();
        }
      }, 200);
      scheduleCleanLinkMenuInjection(0);
    }
    function normalizeMenuItemText(value) {
      return String(value || "").replace(/\s+/g, " ").trim();
    }
    function isNativeCopyLinkActionRect(rect, viewportWidth, viewportHeight) {
      return rect.width > 24 && rect.height > 24 && rect.bottom > 0 && rect.right > 0 && rect.top < viewportHeight && rect.left < viewportWidth;
    }
    function findNativeCopyLinkMenuItems(container = document) {
      return Array.from(container.querySelectorAll(
        '[role="menuitem"], [role="button"], button, [tabindex="0"]'
      )).filter((element) => !element.classList?.contains?.(CLEAN_LINK_MENU_CLASS)).filter((element) => {
        const text = normalizeMenuItemText(element.innerText || element.textContent);
        return /^(複製連結|Copy link)$/i.test(text);
      }).filter((element) => {
        const rect = element.getBoundingClientRect();
        return isNativeCopyLinkActionRect(
          rect,
          window.innerWidth,
          window.innerHeight
        );
      }).sort((a, b) => {
        const aRect = a.getBoundingClientRect();
        const bRect = b.getBoundingClientRect();
        return aRect.width * aRect.height - bRect.width * bRect.height;
      });
    }
    function findNativeCopyLinkMenuItem(container = document) {
      return findNativeCopyLinkMenuItems(container)[0] || null;
    }
    function findNativeShareMenuContainer(nativeItem) {
      if (!nativeItem) return null;
      const container = nativeItem.closest?.('[role="menu"]') || nativeItem.closest?.('[role="dialog"][aria-modal="true"], [aria-modal="true"]');
      const body = typeof document !== "undefined" ? document.body : null;
      const documentElement = typeof document !== "undefined" ? document.documentElement : null;
      if (!container || container === body || container === documentElement) return null;
      return container;
    }
    function replaceNativeCopyLinkLabel(menuItem) {
      const textNodes = [];
      const walker = document.createTreeWalker(menuItem, NodeFilter.SHOW_TEXT);
      let node = walker.nextNode();
      while (node) {
        textNodes.push(node);
        node = walker.nextNode();
      }
      const labelNode = textNodes.find(
        (textNode) => /^(複製連結|Copy link)$/i.test(normalizeMenuItemText(textNode.nodeValue))
      );
      if (labelNode) {
        labelNode.nodeValue = message("cleanLinkMenuLabel");
      }
      menuItem.setAttribute("aria-label", message("cleanLinkAction"));
      menuItem.title = message("cleanLinkAction");
    }
    function replaceCleanLinkMenuIcon(menuItem) {
      const icon = menuItem.querySelector("svg");
      if (!icon) return;
      icon.setAttribute("aria-hidden", "true");
      icon.setAttribute("viewBox", "0 0 512 509.84");
      icon.setAttribute("width", "24");
      icon.setAttribute("height", "24");
      icon.setAttribute("fill", "currentColor");
      icon.setAttribute("stroke", "none");
      icon.setAttribute("preserveAspectRatio", "xMidYMid meet");
      icon.innerHTML = `
            <path fill="currentColor" stroke="none" fill-rule="nonzero" d="${CLEAN_LINK_ICON_PATH}" />
        `;
      icon.querySelectorAll("path").forEach((path) => {
        path.style.setProperty("fill", "currentColor", "important");
        path.style.setProperty("stroke", "none", "important");
      });
    }
    function isVisibleMenuItem(element) {
      if (!element?.isConnected) return false;
      const rect = element.getBoundingClientRect();
      const style = window.getComputedStyle(element);
      return style.display !== "none" && style.visibility !== "hidden" && rect.width > 0 && rect.height > 0;
    }
    function dispatchEscapeKey() {
      const target = document.activeElement instanceof Element ? document.activeElement : document.body;
      const eventInit = {
        key: "Escape",
        code: "Escape",
        keyCode: 27,
        which: 27,
        bubbles: true,
        cancelable: true,
        composed: true
      };
      target.dispatchEvent(new KeyboardEvent("keydown", eventInit));
      target.dispatchEvent(new KeyboardEvent("keyup", eventInit));
    }
    function closeNativeShareMenu(context, cleanItem) {
      dispatchEscapeKey();
      window.clearTimeout(state.nativeShareCloseTimer);
      state.nativeShareCloseTimer = window.setTimeout(() => {
        state.nativeShareCloseTimer = 0;
        if (stopped || state.pendingShareContext !== context) return;
        const menuStillVisible = isVisibleMenuItem(cleanItem) || isVisibleMenuItem(findNativeCopyLinkMenuItem(context?.menuContainer));
        if (!menuStillVisible) clearNativeShareContext("menu_closed");
      }, 120);
    }
    function injectCleanLinkMenuItem() {
      if (!isCopyOriginalLinkEnabled()) return false;
      const context = state.pendingShareContext;
      if (!pruneNativeShareContext()) return false;
      if (context.cleanItem?.isConnected && context.cleanItem.parentElement === context.menuItemParent && context.menuContainer?.contains?.(context.cleanItem)) return true;
      const candidates = findNativeCopyLinkMenuItems().map((nativeItem2) => ({
        nativeItem: nativeItem2,
        menuContainer: findNativeShareMenuContainer(nativeItem2)
      })).filter(({ menuContainer: menuContainer2 }) => menuContainer2).filter(({ menuContainer: menuContainer2 }) => !context.baselineMenuContainers.has(menuContainer2));
      const { nativeItem, menuContainer } = candidates[0] || {};
      if (!nativeItem) return false;
      const cleanItem = nativeItem.cloneNode(true);
      cleanItem.classList.add(CLEAN_LINK_MENU_CLASS);
      cleanItem.removeAttribute("id");
      cleanItem.querySelectorAll("[id]").forEach((element) => element.removeAttribute("id"));
      replaceNativeCopyLinkLabel(cleanItem);
      replaceCleanLinkMenuIcon(cleanItem);
      cleanItem.addEventListener("pointerdown", stopButtonEvent, true);
      cleanItem.addEventListener("mousedown", stopButtonEvent, true);
      cleanItem.addEventListener("click", async (event) => {
        blockEvent(event);
        const activationToken = createUserActivationToken(event);
        if (!isCopyOriginalLinkEnabled() || !pruneNativeShareContext() || state.pendingShareContext !== context || cleanItem.parentElement !== context.menuItemParent || !context.menuContainer?.contains?.(cleanItem) || !activationToken) return;
        if (!await copyText(context.cleanUrl, activationToken, "cleanLinkCopied")) return;
        if (state.pendingShareContext !== context) return;
        closeNativeShareMenu(context, cleanItem);
      }, true);
      let nativeSlot = nativeItem;
      let cleanSlot = cleanItem;
      for (let depth = 0; depth < 4; depth += 1) {
        const parent = nativeSlot.parentElement;
        if (!parent || parent === menuContainer || parent.children.length !== 1) break;
        const wrapper = parent.cloneNode(false);
        wrapper.removeAttribute("id");
        wrapper.classList.add(CLEAN_LINK_MENU_CLASS);
        wrapper.append(cleanSlot);
        cleanSlot = wrapper;
        nativeSlot = parent;
      }
      context.menuContainer = menuContainer;
      context.nativeItem = nativeItem;
      context.cleanItem = cleanItem;
      context.cleanSlot = cleanSlot;
      nativeSlot.before(cleanSlot);
      context.menuItemParent = cleanItem.parentElement;
      return true;
    }
    function scheduleCleanLinkMenuInjection(attempt) {
      window.clearTimeout(state.cleanLinkMenuTimer);
      if (!isCopyOriginalLinkEnabled()) {
        state.cleanLinkMenuTimer = 0;
        return;
      }
      state.cleanLinkMenuTimer = window.setTimeout(() => {
        state.cleanLinkMenuTimer = 0;
        if (injectCleanLinkMenuItem()) return;
        const context = state.pendingShareContext;
        if (context && pruneNativeShareContext() && attempt < 100) {
          scheduleCleanLinkMenuInjection(attempt + 1);
        } else if (context) {
          clearNativeShareContext("injection_timeout");
        }
      }, attempt === 0 ? 0 : 80);
    }
    function handleNativeShareContextLifecycle(event) {
      const context = state.pendingShareContext;
      if (!context) return;
      if (context.menuContainer) return;
      if (event?.type === "keydown" && event.key === "Escape") {
        clearNativeShareContext("escape");
        return;
      }
      if (event?.type !== "pointerdown" && event?.type !== "mousedown") return;
      const target = event.target;
      if (context.menuContainer?.contains?.(target) || context.shareButton?.contains?.(target)) return;
      clearNativeShareContext("outside_click");
    }
    function bindNativeShareMenuEvents() {
      listen(document, "pointerdown", rememberNativeShareContext, true);
      listen(document, "click", rememberNativeShareContext, true);
      listen(document, "pointerdown", handleNativeShareContextLifecycle, true);
      listen(document, "mousedown", handleNativeShareContextLifecycle, true);
      listen(document, "keydown", handleNativeShareContextLifecycle, true);
    }
    function findClickableAncestor(node, boundary) {
      let current = node;
      for (let depth = 0; current && current !== boundary && depth < 8; depth += 1) {
        if (current.matches?.('[role="button"],button,a,[tabindex="0"]')) {
          return current;
        }
        const style = window?.getComputedStyle?.(current);
        if (style?.cursor === "pointer") {
          return current;
        }
        current = current.parentElement;
      }
      return node.parentElement;
    }
    function isCompactIconRect(rect) {
      return rect && rect.width >= 18 && rect.height >= 18 && rect.width <= 92 && rect.height <= 58;
    }
    function findShareIconSlot(svg, boundary) {
      let current = svg;
      let best = findClickableAncestor(svg, boundary) || svg.parentElement;
      for (let depth = 0; current && current !== boundary && depth < 8; depth += 1) {
        const parent = current.parentElement;
        if (!parent) break;
        const rect = parent.getBoundingClientRect();
        if (!isCompactIconRect(rect)) break;
        best = parent;
        current = parent;
      }
      return best;
    }
    function getPostIdsInNode(node) {
      const ids = /* @__PURE__ */ new Set();
      const links = [
        ...node.matches?.('a[href*="/post/"]') ? [node] : [],
        ...Array.from(node.querySelectorAll?.('a[href*="/post/"]') || [])
      ];
      links.forEach((link) => {
        const info = parsePostInfoFromUrl(link.href || link.getAttribute?.("href"));
        if (info?.postId && !isMediaCreditLink(link)) ids.add(info.postId);
      });
      return ids;
    }
    function isPostBoundaryNode(node) {
      return Boolean(node?.matches?.('article,[role="article"],[data-pressable-container]'));
    }
    function hasPostBoundaryCues(node) {
      return Boolean(
        node?.matches?.('article,[role="article"]') || node?.querySelector?.('time[datetime], a[href^="/@"], a[href*="threads.com/@"]')
      );
    }
    function isMediaOwnedByPost(element, root, expectedPostId) {
      if (!element || !root || !expectedPostId || !root.contains?.(element)) return false;
      if (element === root) return true;
      if (isInsideNestedPostBlock(element, root)) return false;
      let node = element.parentElement;
      for (let depth = 0; node && node !== root && depth < MAX_POST_CONTEXT_ANCESTORS; depth += 1) {
        if (isPostBoundaryNode(node)) {
          const postIds = getPostIdsInNode(node);
          if (postIds.size > 1) return false;
          if (postIds.size === 1 && !postIds.has(expectedPostId)) return false;
          if (postIds.size === 0 && hasPostBoundaryCues(node)) return false;
        }
        node = node.parentElement;
      }
      return node === root;
    }
    function isCopyOriginalLinkEnabled() {
      return USER_OPTIONS.enableCopyOriginalLink !== false;
    }
    function isCopyPostTextEnabled() {
      return USER_OPTIONS.enableCopyPostText !== false;
    }
    function isBatchMediaDownloadEnabled() {
      return USER_OPTIONS.enableBatchMediaDownload !== false;
    }
    function isPerMediaDownloadEnabled() {
      return USER_OPTIONS.enablePerMediaDownload !== false;
    }
    function createLinkToolButton(root, shareButton) {
      const linkButton = document.createElement("button");
      linkButton.type = "button";
      linkButton.className = LINK_TOOL_CLASS;
      linkButton.setAttribute("data-tm-theme-aware", "1");
      linkButton.title = message("copyCleanLink");
      linkButton.setAttribute("aria-label", message("copyCleanLink"));
      linkButton.innerHTML = `
            <svg aria-hidden="true" viewBox="0 0 512 509.84" preserveAspectRatio="xMidYMid meet">
                <path fill="currentColor" stroke="none" fill-rule="nonzero" d="${CLEAN_LINK_ICON_PATH}"></path>
            </svg>
        `;
      linkButton.addEventListener("click", (event) => {
        blockEvent(event);
        if (!isCopyOriginalLinkEnabled()) return;
        const activationToken = createUserActivationToken(event);
        if (!activationToken) return;
        const context = state.linkContextByButton.get(linkButton);
        copyPostBlockCleanLink(context?.root, context?.shareButton, activationToken);
      }, true);
      state.linkButtonByRoot.set(root, linkButton);
      state.linkButtonByShare.set(shareButton, linkButton);
      state.linkContextByButton.set(linkButton, { root, shareButton });
      state.liveLinkButtons.add(linkButton);
      return linkButton;
    }
    function createCopyToolButton(root, shareButton) {
      const copyButton = document.createElement("button");
      copyButton.type = "button";
      copyButton.className = COPY_TOOL_CLASS;
      copyButton.setAttribute("data-tm-theme-aware", "1");
      copyButton.title = message("copyPostText");
      copyButton.setAttribute("aria-label", message("copyPostText"));
      copyButton.innerHTML = `
            <svg aria-hidden="true" viewBox="0 0 24 24">
                <rect x="4" y="3" width="16" height="18" rx="2"></rect>
                <path d="M8 8h8M8 12h8M8 16h8"></path>
            </svg>
        `;
      copyButton.addEventListener("click", (event) => {
        blockEvent(event);
        if (!isCopyPostTextEnabled()) return;
        const activationToken = createUserActivationToken(event);
        if (!activationToken) return;
        const context = state.copyContextByButton.get(copyButton);
        copyPostBlockText(context?.root, context?.actionBar, activationToken);
      }, true);
      state.copyButtonByRoot.set(root, copyButton);
      state.copyButtonByShare.set(shareButton, copyButton);
      state.copyContextByButton.set(copyButton, {
        root,
        shareButton,
        actionBar: shareButton.parentElement
      });
      state.liveCopyButtons.add(copyButton);
      return copyButton;
    }
    function cleanupTextCopyButtons() {
      state.liveCopyButtons.forEach((button) => button.remove());
      state.liveCopyButtons.clear();
      state.copyButtonByRoot = /* @__PURE__ */ new WeakMap();
      state.copyButtonByShare = /* @__PURE__ */ new WeakMap();
      state.copyContextByButton = /* @__PURE__ */ new WeakMap();
    }
    function cleanupOriginalLinkButtons() {
      state.liveLinkButtons.forEach((button) => button.remove());
      state.liveLinkButtons.clear();
      state.linkButtonByRoot = /* @__PURE__ */ new WeakMap();
      state.linkButtonByShare = /* @__PURE__ */ new WeakMap();
      state.linkContextByButton = /* @__PURE__ */ new WeakMap();
    }
    function cleanupCopyButtons() {
      cleanupTextCopyButtons();
      cleanupOriginalLinkButtons();
    }
    function getSettledShareSlotRoot(shareButton) {
      if (!settledAnchorSlots.has(shareButton)) return null;
      const linkEnabled = isCopyOriginalLinkEnabled();
      const copyEnabled = isCopyPostTextEnabled();
      const linkButton = linkEnabled ? state.linkButtonByShare.get(shareButton) : null;
      const copyButton = copyEnabled ? state.copyButtonByShare.get(shareButton) : null;
      if (linkEnabled && !linkButton || copyEnabled && !copyButton) return null;
      const linkRoot = linkButton ? state.linkContextByButton.get(linkButton)?.root : null;
      const copyRoot = copyButton ? state.copyContextByButton.get(copyButton)?.root : null;
      const root = linkRoot || copyRoot;
      if (!root || linkRoot && copyRoot && linkRoot !== copyRoot) return null;
      if (!shareButton.isConnected || !root.isConnected || !root.contains?.(shareButton)) return null;
      if (linkButton && (!linkButton.isConnected || linkButton.previousElementSibling !== shareButton)) return null;
      if (copyButton && (!copyButton.isConnected || copyButton.previousElementSibling !== (linkButton || shareButton))) return null;
      if (!isCompactIconRect(shareButton.getBoundingClientRect())) return null;
      return root;
    }
    function ensureCopyButtonsForBlocks(options = {}) {
      if (!document.body) return;
      if (!isCopyPostTextEnabled()) cleanupTextCopyButtons();
      if (!isCopyOriginalLinkEnabled()) cleanupOriginalLinkButtons();
      if (!isCopyPostTextEnabled() && !isCopyOriginalLinkEnabled()) return;
      const activeCopyButtons = /* @__PURE__ */ new Set();
      const activeLinkButtons = /* @__PURE__ */ new Set();
      const seenRoots = /* @__PURE__ */ new Set();
      if (!options.fullScan) {
        const settledCandidates = /* @__PURE__ */ new Set();
        state.liveLinkButtons.forEach((button) => {
          const shareButton = state.linkContextByButton.get(button)?.shareButton;
          if (shareButton) settledCandidates.add(shareButton);
        });
        state.liveCopyButtons.forEach((button) => {
          const shareButton = state.copyContextByButton.get(button)?.shareButton;
          if (shareButton) settledCandidates.add(shareButton);
        });
        settledCandidates.forEach((shareButton) => {
          const root = getSettledShareSlotRoot(shareButton);
          if (!root || seenRoots.has(root)) return;
          seenRoots.add(root);
          const linkButton = isCopyOriginalLinkEnabled() ? state.linkButtonByShare.get(shareButton) : null;
          const copyButton = isCopyPostTextEnabled() ? state.copyButtonByShare.get(shareButton) : null;
          if (linkButton) activeLinkButtons.add(linkButton);
          if (copyButton) activeCopyButtons.add(copyButton);
        });
      }
      const attachTools = (shareButton, root) => {
        let copyButton = isCopyPostTextEnabled() ? state.copyButtonByShare.get(shareButton) : null;
        let linkButton = isCopyOriginalLinkEnabled() ? state.linkButtonByShare.get(shareButton) : null;
        if (copyButton && state.copyContextByButton.get(copyButton)?.root !== root) copyButton = null;
        if (linkButton && state.linkContextByButton.get(linkButton)?.root !== root) linkButton = null;
        if (isCopyOriginalLinkEnabled()) {
          linkButton = linkButton || state.linkButtonByRoot.get(root);
          if (!linkButton || !linkButton.isConnected) {
            linkButton = createLinkToolButton(root, shareButton);
          } else {
            state.linkButtonByRoot.set(root, linkButton);
            state.linkButtonByShare.set(shareButton, linkButton);
            state.linkContextByButton.set(linkButton, { root, shareButton });
          }
        }
        if (isCopyPostTextEnabled()) {
          copyButton = copyButton || state.copyButtonByRoot.get(root);
          if (!copyButton || !copyButton.isConnected) {
            copyButton = createCopyToolButton(root, shareButton);
          } else {
            state.copyButtonByRoot.set(root, copyButton);
            state.copyButtonByShare.set(shareButton, copyButton);
            state.copyContextByButton.set(copyButton, {
              root,
              shareButton,
              actionBar: shareButton.parentElement
            });
          }
        }
        if (linkButton && linkButton.previousElementSibling !== shareButton) {
          shareButton.after(linkButton);
        }
        const copyAnchor = linkButton || shareButton;
        if (copyButton && copyButton.previousElementSibling !== copyAnchor) {
          copyAnchor.after(copyButton);
        }
        if (linkButton) activeLinkButtons.add(linkButton);
        if (copyButton) activeCopyButtons.add(copyButton);
      };
      collectPostContainers().forEach((container) => {
        if (seenRoots.has(container)) return;
        seenRoots.add(container);
        const resolved = resolvePostActionRow(container);
        if (!resolved?.anchor) return;
        if (resolved.settled) settledAnchorSlots.add(resolved.anchor);
        else settledAnchorSlots.delete(resolved.anchor);
        attachTools(resolved.anchor, container);
      });
      state.liveCopyButtons.forEach((button) => {
        if (activeCopyButtons.has(button)) return;
        button.remove();
        state.liveCopyButtons.delete(button);
      });
      state.liveLinkButtons.forEach((button) => {
        if (activeLinkButtons.has(button)) return;
        button.remove();
        state.liveLinkButtons.delete(button);
      });
    }
    function ensureDetailFallbackBar(root) {
      if (!root) return null;
      let bar = root.querySelector?.(":scope > .tm-post-media-tool-fallback");
      if (bar) return bar;
      bar = document.createElement("div");
      bar.className = "tm-post-media-tool-fallback";
      root.appendChild(bar);
      return bar;
    }
    function cleanupDetailButton() {
      if (state.detailButton) {
        const parent = state.detailButton.parentElement;
        state.detailButton.remove();
        if (parent?.classList?.contains("tm-post-media-tool-fallback") && parent.childElementCount === 0) {
          parent.remove();
        }
        state.detailButton = null;
      }
      removeViewerPickerButton();
      removeViewerDockTools();
      state.detailRoute = "";
      state.detailUiCache = null;
      state.modalItems = [];
      const modal = document.getElementById(MODAL_ID);
      if (modal) modal.remove();
    }
    function getDetailUiContext(routeKey) {
      const cached = state.detailUiCache;
      if (cached?.routeKey === routeKey && cached.root?.isConnected && cached.shareButton?.isConnected && // An anchor that may still move (share not readable yet) is
      // looked up again, so the picker never pulls the tools back.
      settledAnchorSlots.has(cached.shareButton) && cached.actionBar?.isConnected) {
        return cached;
      }
      const ownBlock = findOwnPostBlock(getCurrentDetailPostInfo()?.postId);
      if (ownBlock?.anchor && ownBlock.settled) settledAnchorSlots.add(ownBlock.anchor);
      const root = ownBlock?.container || findDetailPostRoot();
      const shareButton = ownBlock?.anchor || null;
      const actionBar = ownBlock?.row || ensureDetailFallbackBar(root);
      const context = { routeKey, root, shareButton, actionBar };
      state.detailUiCache = context;
      return context;
    }
    function handleMediaPickerButtonClick(event) {
      blockEvent(event);
      if (!createUserActivationToken(event)) return;
      event.currentTarget?.focus?.({ preventScroll: true });
      openPostMediaModal();
      const pagePostInfo = getPickerPostInfo();
      if (pagePostInfo && !hasStructuredPostMedia(pagePostInfo.postId)) {
        void refetchPostMedia(pagePostInfo).then((found) => {
          if (found && !stopped) refreshOpenPostMediaModal();
        });
      }
    }
    function findMediaViewerCloseButton() {
      if (!parseMediaViewerPostInfo(location.href)) return null;
      const viewportWidth = Number(window.innerWidth) || 0;
      const viewportHeight = Number(window.innerHeight) || 0;
      const coversViewport = (box) => Boolean(box) && box.width >= viewportWidth * 0.6 && box.height >= viewportHeight * 0.6;
      const dialogs = Array.from(document.querySelectorAll?.('dialog,[role="dialog"]') || []);
      for (const dialog of dialogs) {
        const controls = Array.from(dialog.querySelectorAll?.('button,[role="button"]') || []);
        for (const control of controls) {
          if (control.closest?.(`.${VIEWER_TOOL_CLASS}`)) continue;
          const rect = control.getBoundingClientRect?.();
          if (!rect || rect.width < 24 || rect.width > 72 || Math.abs(rect.width - rect.height) > 4) continue;
          if (!control.querySelector?.("svg")) continue;
          let layer = control.parentElement;
          while (layer && layer !== dialog && !coversViewport(layer.getBoundingClientRect?.())) {
            layer = layer.parentElement;
          }
          if (!layer) continue;
          const box = layer.getBoundingClientRect?.();
          if (!coversViewport(box)) continue;
          if (rect.left - box.left > 120 || rect.top - box.top > 120) continue;
          return { dialog: layer, control };
        }
      }
      return null;
    }
    function readOpaqueColor(value) {
      const color = String(value || "").trim();
      if (!/^[a-z-]+\([\w\s.,%/+-]*\)$/i.test(color)) return "";
      if (/(?:,|\/)\s*0(?:\.0+)?%?\s*\)$/.test(color)) return "";
      return color;
    }
    function getLayoutSize(node) {
      const width = Number(node?.offsetWidth);
      if (Number.isFinite(width) && width > 0) return width;
      return Number(node?.getBoundingClientRect?.()?.width) || 0;
    }
    function readViewerControlLook(control) {
      const look = {};
      const px = (value) => /^\d+(?:\.\d+)?px$/.test(String(value || "").trim()) ? String(value).trim() : "";
      let circle = null;
      for (const node of Array.from(control.querySelectorAll?.("*") || [])) {
        if (/^(svg|path|title|g)$/i.test(node.tagName || "")) continue;
        if (readOpaqueColor(window.getComputedStyle?.(node)?.backgroundColor)) {
          circle = node;
          break;
        }
      }
      if (!circle && readOpaqueColor(window.getComputedStyle?.(control)?.backgroundColor)) circle = control;
      if (circle) {
        const style = window.getComputedStyle?.(circle) || {};
        look["--tm-viewer-bg"] = readOpaqueColor(style.backgroundColor);
        const circleSize = Math.round(getLayoutSize(circle));
        if (circleSize >= 16 && circleSize <= 72) look["--tm-viewer-circle"] = `${circleSize}px`;
        look["--tm-viewer-edge-width"] = px(style.borderTopWidth);
        look["--tm-viewer-edge-style"] = /^(none|solid|dashed|dotted|double)$/.test(style.borderTopStyle || "") ? style.borderTopStyle : "";
        look["--tm-viewer-edge"] = readOpaqueColor(style.borderTopColor);
        const shadow = String(style.boxShadow || "").trim();
        look["--tm-viewer-shadow"] = shadow === "none" || /^[\w\s.,%/()#-]{1,200}$/.test(shadow) ? shadow : "";
      }
      const glyph = control.querySelector?.("svg");
      if (glyph) {
        look["--tm-viewer-fg"] = readOpaqueColor(window.getComputedStyle?.(glyph)?.color);
        const iconSize = Math.round(Number(glyph.getBoundingClientRect?.()?.width) || 0);
        const scale = getLayoutSize(control) > 0 ? (Number(control.getBoundingClientRect?.()?.width) || 0) / getLayoutSize(control) : 1;
        const layoutIcon = scale > 0 ? Math.round(iconSize / scale) : iconSize;
        if (layoutIcon >= 12 && layoutIcon <= 32) look["--tm-viewer-icon"] = `${layoutIcon}px`;
      }
      return look;
    }
    function removeViewerPickerButton() {
      state.viewerPickerButton?.remove?.();
      state.viewerPickerButton = null;
    }
    function findViewerDockShareSlot(layer) {
      for (const svg of Array.from(layer?.querySelectorAll?.("svg") || [])) {
        if (classifyActionIcon(svg, layer) !== "share" || getPostContainer(svg)) continue;
        const slot = findShareIconSlot(svg, layer);
        const row = slot?.parentElement;
        if (!row || row === layer || !layer.contains?.(row) || isInjectedPostToolNode(slot)) continue;
        if (!isCompactIconRect(slot.getBoundingClientRect?.())) continue;
        const kinds = new Set(Array.from(row.querySelectorAll?.("svg") || []).map((icon) => classifyActionIcon(icon, row)));
        if (!kinds.has("reply") && !kinds.has("repost")) continue;
        return slot;
      }
      return null;
    }
    function removeViewerDockTools() {
      state.viewerDockTools.forEach((button) => button.remove());
      state.viewerDockTools = [];
    }
    function copyViewerPostText(activationToken) {
      if (!isCopyPostTextEnabled() || !isValidUserActivationToken(activationToken)) return false;
      const postId = normalizePostIdentity(parseMediaViewerPostInfo(location.href)?.postId);
      if (!postId) return false;
      const block = findOwnPostBlock(postId);
      if (block?.container) return copyPostBlockText(block.container, block.row, activationToken);
      const caption = String(state.captionsByPostId.get(postId) || "").trim();
      if (!caption) {
        toast(message("postTextNotFound"));
        return false;
      }
      return copyText(caption, activationToken, "postTextCopied");
    }
    function createViewerDockTool(kind) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = { link: LINK_TOOL_CLASS, copy: COPY_TOOL_CLASS, picker: POST_TOOL_CLASS }[kind];
      button.classList.add(VIEWER_DOCK_TOOL_CLASS);
      button.dataset.tmDockTool = kind;
      button.setAttribute("data-tm-theme-aware", "1");
      const label = message({ link: "copyCleanLink", copy: "copyPostText", picker: "openMediaDownloader" }[kind]);
      button.title = label;
      button.setAttribute("aria-label", label);
      button.innerHTML = {
        link: `
                <svg aria-hidden="true" viewBox="0 0 512 509.84" preserveAspectRatio="xMidYMid meet">
                    <path fill="currentColor" stroke="none" fill-rule="nonzero" d="${CLEAN_LINK_ICON_PATH}"></path>
                </svg>
            `,
        copy: `
                <svg aria-hidden="true" viewBox="0 0 24 24">
                    <rect x="4" y="3" width="16" height="18" rx="2"></rect>
                    <path d="M8 8h8M8 12h8M8 16h8"></path>
                </svg>
            `,
        picker: `
                <svg aria-hidden="true" viewBox="0 0 24 24">
                    <path d="M12 4v12M8 12l4 4 4-4M4 20h16" />
                </svg>
            `
      }[kind];
      if (kind === "picker") {
        button.addEventListener("click", handleMediaPickerButtonClick, true);
      } else {
        button.addEventListener("click", (event) => {
          blockEvent(event);
          const activationToken = createUserActivationToken(event);
          if (!activationToken) return;
          if (kind === "copy") {
            copyViewerPostText(activationToken);
          } else if (isCopyOriginalLinkEnabled()) {
            copyPostBlockCleanLink(null, null, activationToken);
          }
        }, true);
      }
      return button;
    }
    function ensureViewerDockTools(layer) {
      const slot = layer ? findViewerDockShareSlot(layer) : null;
      const wanted = [
        isCopyOriginalLinkEnabled() && "link",
        isCopyPostTextEnabled() && "copy",
        isBatchMediaDownloadEnabled() && "picker"
      ].filter(Boolean);
      if (!slot || !wanted.length) {
        removeViewerDockTools();
        return [];
      }
      const byKind = new Map(state.viewerDockTools.map((button) => [button.dataset.tmDockTool, button]));
      const tools = wanted.map((kind) => byKind.get(kind) || createViewerDockTool(kind));
      state.viewerDockTools.forEach((button) => {
        if (!tools.includes(button)) button.remove();
      });
      let anchor = slot;
      for (const button of tools) {
        if (button.previousElementSibling !== anchor || button.parentElement !== slot.parentElement) anchor.after(button);
        anchor = button;
      }
      state.viewerDockTools = tools;
      return tools;
    }
    function ensureViewerPickerButton() {
      const viewer = isBatchMediaDownloadEnabled() ? findMediaViewerCloseButton() : null;
      if (!viewer) {
        removeViewerPickerButton();
        return null;
      }
      const { dialog, control } = viewer;
      let button = state.viewerPickerButton;
      if (!button) {
        button = document.createElement("button");
        button.type = "button";
        button.className = VIEWER_TOOL_CLASS;
        button.title = message("openMediaDownloader");
        button.setAttribute("aria-label", message("openMediaDownloader"));
        button.innerHTML = `
                <span class="tm-viewer-circle" aria-hidden="true">
                    <svg aria-hidden="true" viewBox="0 0 24 24">
                        <path d="M12 4v12M8 12l4 4 4-4M4 20h16" />
                    </svg>
                </span>
            `;
        button.addEventListener("click", handleMediaPickerButtonClick, true);
        button.addEventListener("mousedown", stopButtonEvent, true);
        button.addEventListener("pointerdown", stopButtonEvent, true);
        state.viewerPickerButton = button;
      }
      let host = control.parentElement;
      while (host && host !== dialog && window.getComputedStyle?.(host)?.position === "static") {
        host = host.parentElement;
      }
      if (!host || !dialog.contains(host)) {
        removeViewerPickerButton();
        return null;
      }
      let branch = control;
      while (branch.parentElement && branch.parentElement !== host) branch = branch.parentElement;
      if (button.previousElementSibling !== branch || button.parentElement !== host) branch.after(button);
      const closeRect = control.getBoundingClientRect();
      const size = Math.round(getLayoutSize(control));
      const gap = 12;
      const centerX = closeRect.left + closeRect.width / 2;
      const centerY = closeRect.top + closeRect.height / 2;
      let left = centerX - size / 2;
      let top = centerY + size / 2 + gap;
      if (window.getComputedStyle?.(host)?.position !== "static") {
        const box = host.getBoundingClientRect();
        left += (Number(host.scrollLeft) || 0) - box.left - (Number(host.clientLeft) || 0);
        top += (Number(host.scrollTop) || 0) - box.top - (Number(host.clientTop) || 0);
        button.style.removeProperty("position");
      } else {
        button.style.setProperty("position", "fixed", "important");
      }
      button.style.left = `${Math.round(left)}px`;
      button.style.top = `${Math.round(top)}px`;
      button.style.setProperty("--tm-viewer-size", `${size}px`);
      let hovered = false;
      try {
        hovered = Boolean(control.matches?.(":hover"));
      } catch {
        hovered = false;
      }
      if (hovered && button.dataset.tmViewerLook === "1") return button;
      button.dataset.tmViewerLook = hovered ? "0" : "1";
      for (const [name, value] of Object.entries(readViewerControlLook(control))) {
        if (value) button.style.setProperty(name, value);
        else button.style.removeProperty(name);
      }
      return button;
    }
    function ensureDetailButton() {
      if (!document.body) return;
      const viewerInfo = isDetailPostPage() ? null : parseMediaViewerPostInfo(location.href);
      if (!isDetailPostPage() && !viewerInfo) {
        cleanupDetailButton();
        state.detailRoute = "";
        return;
      }
      const routeKey = getMediaRouteKey();
      if (state.detailRoute && state.detailRoute !== routeKey) {
        cleanupDetailButton();
      }
      if (viewerInfo) {
        ensureViewerPickerButton();
        ensureViewerDockTools(findMediaViewerCloseButton()?.dialog);
        state.detailRoute = routeKey;
        return;
      }
      removeViewerPickerButton();
      removeViewerDockTools();
      const { root, shareButton, actionBar } = getDetailUiContext(routeKey);
      if (!actionBar) return;
      if (isBatchMediaDownloadEnabled() && !state.detailButton) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = POST_TOOL_CLASS;
        button.setAttribute("data-tm-theme-aware", "1");
        button.title = message("openMediaDownloader");
        button.setAttribute("aria-label", message("openMediaDownloader"));
        button.innerHTML = `
                <svg aria-hidden="true" viewBox="0 0 24 24">
                    <path d="M12 4v12M8 12l4 4 4-4M4 20h16" />
                </svg>
            `;
        button.addEventListener("click", handleMediaPickerButtonClick, true);
        state.detailButton = button;
      } else if (!isBatchMediaDownloadEnabled()) {
        cleanupDetailButton();
      }
      const linkButton = state.linkButtonByRoot.get(root) || (shareButton ? state.linkButtonByShare.get(shareButton) : null);
      const copyButton = state.copyButtonByRoot.get(root) || (shareButton ? state.copyButtonByShare.get(shareButton) : null);
      if (shareButton) {
        if (linkButton && linkButton.previousElementSibling !== shareButton) {
          shareButton.after(linkButton);
        }
        const copyAnchor = linkButton || shareButton;
        if (copyButton && copyButton.previousElementSibling !== copyAnchor) {
          copyAnchor.after(copyButton);
        }
        const downloadAnchor = copyButton || linkButton || shareButton;
        if (state.detailButton && state.detailButton.previousElementSibling !== downloadAnchor) {
          downloadAnchor.after(state.detailButton);
        }
        const emptyBar = root?.querySelector?.(":scope > .tm-post-media-tool-fallback");
        if (emptyBar && emptyBar.childElementCount === 0) emptyBar.remove();
      } else {
        if (state.detailButton && state.detailButton.parentElement !== actionBar) {
          actionBar.appendChild(state.detailButton);
        }
      }
      state.detailRoute = routeKey;
    }
    function collectDetailPostImages(root, postId) {
      if (!root) return [];
      const rootImages = Array.from(root.querySelectorAll("img")).filter(isLikelyDetailPostImage).filter((image) => isMediaOwnedByPost(image, root, postId));
      return uniqueElements(rootImages).sort((a, b) => {
        const aRect = a.getBoundingClientRect();
        const bRect = b.getBoundingClientRect();
        return aRect.top - bRect.top || aRect.left - bRect.left;
      });
    }
    function isDetailMediaElement(element) {
      if (element?.tagName !== "VIDEO") return isDownloadableHoverMedia(element);
      const rect = element.getBoundingClientRect();
      return rect.width >= MIN_MEDIA_SIZE && rect.height >= MIN_MEDIA_SIZE;
    }
    function collectVisibleDetailPageMedia(root, postId) {
      if (!root) return [];
      const rootRect = root.getBoundingClientRect();
      const ownRow = resolvePostActionRow(root);
      const actionRect = (ownRow?.anchor || findDetailActionBar(root))?.getBoundingClientRect?.();
      const bottomLimit = actionRect ? Math.min(rootRect.bottom + 16, actionRect.top + 8) : rootRect.bottom + 16;
      return Array.from(root.querySelectorAll("img, video")).filter(isDetailMediaElement).filter((element) => isMediaOwnedByPost(element, root, postId)).filter((element) => {
        const rect = element.getBoundingClientRect();
        const inMainPostBand = rect.top >= rootRect.top - 24 && rect.top <= bottomLimit;
        return inMainPostBand;
      }).sort((a, b) => {
        const aRect = a.getBoundingClientRect();
        const bRect = b.getBoundingClientRect();
        return aRect.top - bRect.top || aRect.left - bRect.left;
      });
    }
    function collectStructuredDetailItemsWithoutRoot(pagePostInfo = getCurrentDetailPostInfo(), { includeCached = false } = {}) {
      const postId = normalizePostIdentity(pagePostInfo?.postId);
      if (!postId) return [];
      const structured = state.structuredMediaItemsByPostId.get(postId) || [];
      const cachedImages = includeCached ? state.imageUrlsByPostId.get(postId) || [] : [];
      const cachedVideos = includeCached ? state.videoUrlsByPostId.get(postId) || [] : [];
      if (!structured.length && !cachedImages.length && !cachedVideos.length) return [];
      const permalinkTime = Array.from(document.querySelectorAll('a[href*="/post/"]')).filter((link) => normalizePostIdentity(parsePostInfoFromUrl(link.href)?.postId) === postId).map((link) => findPostTimeInNode(link)).find(Boolean) || null;
      const postInfo = { ...pagePostInfo, createdAt: permalinkTime };
      const structuredItems = structured.map((item, index) => ({
        type: item.type,
        element: null,
        previewUrl: item.type === "image" ? item.url : item.previewUrl || "",
        resolvedUrl: item.url,
        postInfo,
        indexHint: index
      }));
      const cachedImageItems = cachedImages.slice().reverse().map((url, index) => ({
        type: "image",
        element: null,
        previewUrl: url,
        resolvedUrl: url,
        postInfo,
        indexHint: index
      }));
      const cachedVideoItems = cachedVideos.slice().reverse().map((url, index) => ({
        type: "video",
        element: null,
        previewUrl: "",
        resolvedUrl: url,
        postInfo,
        indexHint: cachedImageItems.length + index
      }));
      return finalizeModalItems({ rawItems: [], cachedImageItems, cachedVideoItems, structuredItems });
    }
    function collectDetailPostMediaItems() {
      if (!isDetailPostPage()) {
        const viewerInfo = parseMediaViewerPostInfo(location.href);
        if (!viewerInfo) return [];
        scanInlineScriptsForVideoUrls();
        return collectStructuredDetailItemsWithoutRoot(viewerInfo, { includeCached: true });
      }
      scanInlineScriptsForVideoUrls();
      const root = findDetailPostRoot();
      if (!root) return collectStructuredDetailItemsWithoutRoot();
      const pagePostInfo = getCurrentDetailPostInfo();
      const postInfo = pagePostInfo ? { ...pagePostInfo, createdAt: findPostTimeInNode(root) } : null;
      const postId = normalizePostIdentity(postInfo?.postId);
      const rootRect = root.getBoundingClientRect();
      const isInMainRootBand = (element) => {
        const rect = element.getBoundingClientRect();
        return rect.top >= rootRect.top - 8 && rect.top <= rootRect.bottom + 8;
      };
      const images = collectDetailPostImages(root, postId).filter(isInMainRootBand);
      const videos = Array.from(root.querySelectorAll("video")).filter(isDetailMediaElement).filter((video) => isMediaOwnedByPost(video, root, postId)).filter(isInMainRootBand);
      const pageMedia = collectVisibleDetailPageMedia(root, postId);
      const media = selectDetailMediaElements(images, videos, pageMedia);
      const rawItems = media.map((element, index) => {
        const isVideo = element.tagName === "VIDEO" || isVideoTargetElement(element);
        const previewUrl = element.tagName === "IMG" ? resolveImageUrl(element) : element.poster || findVideoPreviewImage(element, images) || "";
        let resolvedUrl = null;
        if (!isVideo && element.tagName === "IMG") {
          resolvedUrl = previewUrl;
        } else if (element.tagName === "IMG") {
          const postContext = findPostContext(element);
          resolvedUrl = pickMappedVideoUrlForThumbnail(element, postContext);
        } else {
          resolvedUrl = resolveVideoUrl(element, element);
        }
        return {
          type: isVideo ? "video" : "image",
          element,
          previewUrl,
          resolvedUrl,
          postInfo,
          indexHint: index
        };
      });
      const videoPreviews = rawItems.filter((item) => item.type === "video").map((item) => item.previewUrl).filter(Boolean);
      const cachedImageItems = (postId ? state.imageUrlsByPostId.get(postId) || [] : []).slice().reverse().filter((url) => !videoPreviews.some((preview) => areMediaUrlsEquivalent(preview, url))).map((url, index) => ({
        type: "image",
        element: root,
        previewUrl: url,
        resolvedUrl: url,
        postInfo,
        indexHint: rawItems.length + index
      }));
      const cachedVideoItems = (postId ? state.videoUrlsByPostId.get(postId) || [] : []).slice().reverse().map((url, index) => ({
        type: "video",
        element: root,
        previewUrl: "",
        resolvedUrl: url,
        postInfo,
        indexHint: rawItems.length + cachedImageItems.length + index
      }));
      const structuredItems = (postId ? state.structuredMediaItemsByPostId.get(postId) || [] : []).map((item, index) => ({
        type: item.type,
        element: root,
        previewUrl: item.type === "image" ? item.url : item.previewUrl || "",
        resolvedUrl: item.url,
        postInfo,
        indexHint: index
      }));
      return finalizeModalItems({ rawItems, cachedImageItems, cachedVideoItems, structuredItems });
    }
    function areDownloadTaskItemsEquivalent(first, second) {
      if (first.type !== second.type || (first.postInfo?.postId || "") !== (second.postInfo?.postId || "")) return false;
      if (first.resolvedUrl && second.resolvedUrl) {
        return areMediaUrlsEquivalent(first.resolvedUrl, second.resolvedUrl);
      }
      return areMediaUrlsEquivalent(first.previewUrl, second.previewUrl) || Boolean(
        first.element && first.element === second.element && /^(IMG|VIDEO)$/.test(first.element.tagName)
      );
    }
    function getDownloadTaskOccurrence(item, index, items) {
      return items.slice(0, index).filter(
        (previous) => areDownloadTaskItemsEquivalent(previous, item)
      ).length;
    }
    function getDownloadTaskKey(item, index = 0, items = state.modalItems) {
      const occurrence = getDownloadTaskOccurrence(item, index, items);
      const previous = state.batchResults.find(
        (result) => result.item.taskOccurrence === occurrence && areDownloadTaskItemsEquivalent(result.item, item)
      );
      if (previous) return previous.key;
      const identity = getMediaUrlIdentity(item.resolvedUrl) || getMediaUrlIdentity(item.previewUrl) || `unresolved-slot:${item.index ?? index + 1}`;
      return [item.postInfo?.postId || "", item.type, identity, occurrence].join(":");
    }
    function cancelBatchWork() {
      state.batches.forEach((batch) => {
        batch.cancelled = true;
        batch.controller.abort();
      });
      state.batches.clear();
      detachActiveBatch();
    }
    function detachActiveBatch() {
      state.activeBatch = null;
      state.batchDownloadInProgress = false;
      state.batchResults = [];
      updateDownloadResults();
    }
    function attachBatch(batch) {
      state.activeBatch = batch;
      state.batchDownloadInProgress = true;
      state.batchResults = batch.results.slice();
      updateDownloadResults();
    }
    function indexModalItems(sourceItems) {
      return sourceItems.map((item, index) => ({
        ...item,
        taskIndex: index,
        taskOccurrence: getDownloadTaskOccurrence(item, index, sourceItems),
        key: getDownloadTaskKey(item, index, sourceItems)
      }));
    }
    function queueTilesIntoActiveBatch(indexes, sourceItems) {
      const batch = state.activeBatch;
      if (!batch || batch.cancelled || !state.batches.has(batch)) return false;
      const wanted = new Set(indexes.map(Number));
      const requested = indexModalItems(sourceItems).filter((item) => wanted.has(item.taskIndex));
      if (!requested.length) return false;
      const fresh = requested.filter((item) => !batch.scheduledKeys.has(item.key));
      if (!fresh.length) {
        toast(message("downloadAlreadyInBatch"));
        return { queued: 0 };
      }
      fresh.forEach((item) => {
        batch.scheduledKeys.add(item.key);
        batch.queue.push(item);
        batch.queuedResults.push({ key: item.key, item, status: "queued" });
      });
      batch.results = [...batch.results, ...batch.queuedResults.filter((result) => fresh.some((item) => item.key === result.key))];
      if (state.activeBatch === batch) {
        state.batchResults = batch.results.slice();
        updateDownloadResults();
      }
      toast(message("downloadQueued"));
      return { queued: fresh.length };
    }
    async function downloadModalItems(downloadAll, activationToken, options = {}) {
      if (stopped || !isBatchMediaDownloadEnabled() || !isValidUserActivationToken(activationToken)) return false;
      syncMediaRouteScope();
      if (state.batchDownloadInProgress) {
        const sourceForQueue = Array.isArray(options.items) ? options.items : state.modalItems;
        return !options.retryOnly && Array.isArray(options.indexes) ? queueTilesIntoActiveBatch(options.indexes, sourceForQueue) : false;
      }
      const sourceItems = Array.isArray(options.items) ? options.items : state.modalItems;
      const indexedItems = indexModalItems(sourceItems);
      const onlyIndexes = !options.retryOnly && Array.isArray(options.indexes) ? new Set(options.indexes.map(Number)) : null;
      const items = options.retryOnly ? indexedItems : onlyIndexes ? indexedItems.filter((item) => onlyIndexes.has(item.taskIndex)) : getModalDownloadItems(indexedItems, downloadAll);
      const keptResults = onlyIndexes ? state.batchResults.filter((result) => !items.some((item) => item.key === result.key)) : [];
      const previousResults = options.retryOnly ? state.batchResults.slice() : [];
      const retryKeys = new Set(previousResults.filter(
        (result) => result.status === "failed" || result.status === "not_found"
      ).map((result) => result.key));
      if (!items.length || options.retryOnly && !items.some((item) => retryKeys.has(item.key))) {
        toast(message("nothingSelected"));
        return { results: previousResults, counts: summarizeDownloadResults(previousResults), completed: true };
      }
      const controller = new AbortController();
      const batch = {
        controller,
        routeKey: getMediaRouteKey(),
        results: options.retryOnly ? state.batchResults.slice() : keptResults.slice(),
        cancelled: false,
        scheduledKeys: new Set((options.retryOnly ? items.filter((item) => retryKeys.has(item.key)) : items).map((item) => item.key)),
        queue: [],
        queuedResults: []
      };
      state.batches.add(batch);
      const batchToken = Object.freeze({ batch });
      trustedActivationTokens.add(batchToken);
      attachBatch(batch);
      setBatchDownloadButtonsDisabled(true);
      const downloadFn = options.downloadFn || downloadItem;
      const resolveItem = options.resolveItem || mediaItemFromElementWithRetry;
      const delayFn = options.delayFn || ((delayMs) => new Promise((resolve) => window.setTimeout(resolve, delayMs)));
      const isActive = () => !stopped && !batch.cancelled && isBatchMediaDownloadEnabled();
      try {
        toast(message("preparingDownloads", {
          count: options.retryOnly ? items.filter((item) => retryKeys.has(item.key)).length : items.length
        }));
        return await runDownloadTasks({
          items,
          previousResults,
          retryOnly: options.retryOnly,
          signal: controller.signal,
          isActive,
          resolveItem: (item) => item.resolvedUrl ? {
            type: item.type,
            url: item.resolvedUrl,
            element: item.element,
            contextElement: item.element,
            postInfo: item.postInfo,
            ...item.slotPosition ? { slotPosition: item.slotPosition } : {}
          } : resolveItem(item.element),
          async downloadItem(resolved, item) {
            if (controller.signal.aborted) return { ok: false };
            let completion;
            const ok = await downloadFn({
              ...resolved,
              contextElement: item.element
            }, batchToken, {
              ...options.downloadOptions,
              onOutcome(outcome) {
                completion = outcome.completion;
              }
            });
            return { ok, ...completion ? { completion } : {} };
          },
          delay: delayFn,
          takeQueuedItems: () => batch.queue.splice(0),
          onResult(_result, results) {
            if (!isActive()) return;
            const waiting = batch.queuedResults.filter((queued) => !results.some((result) => result.key === queued.key));
            batch.results = [...keptResults, ...results, ...waiting];
            if (state.activeBatch !== batch) return;
            state.batchResults = batch.results;
            updateDownloadResults();
          }
        });
      } finally {
        state.batches.delete(batch);
        if (state.activeBatch === batch) {
          state.activeBatch = null;
          state.batchDownloadInProgress = false;
          updateDownloadResults();
        }
      }
    }
    function getLayoutRefreshIntervalMs() {
      const value = Number(USER_OPTIONS.layoutRefreshIntervalMs);
      return Number.isFinite(value) ? Math.max(0, value) : 260;
    }
    function getBackgroundScanIntervalMs() {
      const value = Number(USER_OPTIONS.backgroundScanIntervalMs);
      return Number.isFinite(value) ? Math.max(3e3, value) : 5e3;
    }
    function getMediaRouteKey() {
      return buildMediaRouteKey(location.href);
    }
    function syncMediaRouteScope() {
      const nextScope = transitionMediaRouteScope({
        routeKey: state.mediaRouteKey
      }, getMediaRouteKey());
      state.mediaRouteKey = nextScope.routeKey;
      if (nextScope.changed) {
        hideHoverButton();
        detachActiveBatch();
        const returning = Array.from(state.batches).find((batch) => batch.routeKey === nextScope.routeKey);
        if (returning) attachBatch(returning);
        state.diagnostics.routeTransitions += 1;
        state.postCounters.clear();
        state.modalItems = [];
        clearNativeShareContext("route_change");
      }
      return nextScope.changed;
    }
    function getScrollRefreshTarget(event) {
      const target = event?.target;
      if (!target || target === document || target === document.body || target === document.documentElement) {
        return document.documentElement;
      }
      return target.nodeType === Node.ELEMENT_NODE ? target : null;
    }
    function shouldIgnoreScrollRefresh(event) {
      if (USER_OPTIONS.ignoreHorizontalOnlyScroll === false || event?.type !== "scroll") return false;
      const target = getScrollRefreshTarget(event);
      if (!target) return false;
      const left = target === document.documentElement ? window.scrollX : Number(target.scrollLeft) || 0;
      const top = target === document.documentElement ? window.scrollY : Number(target.scrollTop) || 0;
      const previous = state.scrollPositions.get(target);
      state.scrollPositions.set(target, { left, top });
      if (!previous) return false;
      const deltaX = Math.abs(left - previous.left);
      const deltaY = Math.abs(top - previous.top);
      return deltaX > 0 && deltaY < 1;
    }
    function refreshHoverButtonLayout() {
      if (!isPerMediaDownloadEnabled()) {
        cleanupPerMediaDownloadButton();
        return;
      }
      const hoverTargetIsValid = state.hoverElement && document.documentElement.contains(state.hoverElement) && isDownloadableHoverMedia(state.hoverElement) && isPlausibleHoverRect(state.hoverElement.getBoundingClientRect());
      if (!hoverTargetIsValid) {
        hideHoverButton();
        return;
      }
      showHoverButton(state.hoverElement);
    }
    function refreshButtons(options = {}) {
      if (!document.body) return;
      state.diagnostics.fullRefreshes += 1;
      mediaCreditPass += 1;
      syncMediaRouteScope();
      if (options.scanNetwork !== false) {
        scanInlineScriptsForVideoUrls();
      }
      ensureCopyButtonsForBlocks({ fullScan: options.fullShareScan === true });
      ensureDetailButton();
      refreshHoverButtonLayout();
      refreshOpenPostMediaModal();
    }
    function scheduleRefresh(options = {}) {
      if (options.scanNetwork !== false) state.pendingScanNetworkRefresh = true;
      if (state.scanTimer) return;
      state.scanTimer = window.setTimeout(() => {
        state.scanTimer = 0;
        if (deferRefreshWhileHidden()) return;
        const scanNetwork = state.pendingScanNetworkRefresh;
        state.pendingScanNetworkRefresh = false;
        refreshButtons({ scanNetwork });
      }, SCAN_DEBOUNCE_MS);
    }
    function runQueuedLayoutRefresh() {
      if (state.rafRefresh) return;
      state.rafRefresh = window.requestAnimationFrame(() => {
        state.rafRefresh = 0;
        state.lastLayoutRefreshAt = Date.now();
        const fullRefresh = state.pendingLayoutFullRefresh;
        state.pendingLayoutFullRefresh = false;
        if (fullRefresh) {
          refreshButtons({ scanNetwork: false, fullShareScan: true });
        } else {
          refreshHoverButtonLayout();
        }
      });
    }
    function refreshButtonsSoon(event) {
      if ((event?.type === "scroll" || event?.type === "resize") && state.hoverElement && state.hoverButton) {
        positionFloatingButton(state.hoverButton, state.hoverElement);
      }
      if (shouldIgnoreScrollRefresh(event)) return;
      if (event?.type === "resize") {
        state.pendingLayoutFullRefresh = true;
      }
      const interval = getLayoutRefreshIntervalMs();
      const elapsed = Date.now() - state.lastLayoutRefreshAt;
      if (elapsed >= interval) {
        window.clearTimeout(state.layoutRefreshTimer);
        state.layoutRefreshTimer = 0;
        runQueuedLayoutRefresh();
        return;
      }
      if (state.layoutRefreshTimer) return;
      state.layoutRefreshTimer = window.setTimeout(() => {
        state.layoutRefreshTimer = 0;
        runQueuedLayoutRefresh();
      }, interval - elapsed);
    }
    function rememberVideoUrl(url, postId) {
      const validated = validateMediaUrl(url, "video");
      if (!validated.ok) return;
      const normalized = validated.url;
      syncMediaRouteScope();
      if (postId) {
        const identity = normalizePostIdentity(postId);
        if (!identity) return;
        const current = state.videoUrlsByPostId.get(identity) || [];
        state.videoUrlsByPostId.delete(identity);
        state.videoUrlsByPostId.set(identity, mergeMediaUrlCache(current, normalized, 32));
        trimMapToSize(state.videoUrlsByPostId, 160);
      }
    }
    function rememberImageUrl(url, postId) {
      const validated = validateMediaUrl(url, "image");
      if (!validated.ok) return;
      const normalized = validated.url;
      if (/profile_pic|s150x150|s320x320|emoji|sprite|static|favicon|avatar/i.test(normalized)) return;
      if (!postId) return;
      const identity = normalizePostIdentity(postId);
      if (!identity) return;
      const current = state.imageUrlsByPostId.get(identity) || [];
      state.imageUrlsByPostId.delete(identity);
      state.imageUrlsByPostId.set(identity, mergeMediaUrlCache(current, normalized, 32));
      trimMapToSize(state.imageUrlsByPostId, 160);
    }
    function trimMapToSize(map, maxSize) {
      while (map.size > maxSize) {
        const oldestKey = map.keys().next().value;
        if (oldestKey === void 0) break;
        map.delete(oldestKey);
      }
    }
    function rememberStructuredMediaOrder(records) {
      const itemsByPostId = /* @__PURE__ */ new Map();
      let pendingRecordCount = 0;
      Array.from(records || []).some((record) => {
        if (pendingRecordCount >= MAX_STRUCTURED_RECORDS_PER_ROUTE) return true;
        if (!record?.postId || !record?.type || !record?.url) return;
        const postId = normalizePostIdentity(record.postId);
        if (!postId) return;
        if (!itemsByPostId.has(postId)) itemsByPostId.set(postId, []);
        itemsByPostId.get(postId).push({
          type: record.type,
          url: record.url,
          ...record.previewUrl && validateMediaUrl(record.previewUrl, "image").ok ? { previewUrl: record.previewUrl } : {}
        });
        pendingRecordCount += 1;
        return false;
      });
      itemsByPostId.forEach((nextItems, postId) => {
        const currentItems = state.structuredMediaItemsByPostId.get(postId) || [];
        state.structuredMediaItemsByPostId.delete(postId);
        state.structuredMediaItemsByPostId.set(postId, mergeStructuredMediaRecords(currentItems, nextItems));
        trimMapToSize(state.structuredMediaItemsByPostId, 160);
      });
      let overflow = Array.from(state.structuredMediaItemsByPostId.values()).reduce((total, items) => total + items.length, 0) - MAX_STRUCTURED_RECORDS_PER_ROUTE;
      while (overflow > 0 && state.structuredMediaItemsByPostId.size) {
        const oldestPostId = state.structuredMediaItemsByPostId.keys().next().value;
        overflow -= (state.structuredMediaItemsByPostId.get(oldestPostId) || []).length;
        state.structuredMediaItemsByPostId.delete(oldestPostId);
      }
    }
    const MAX_REMEMBERED_CAPTION_LENGTH = 2e4;
    function rememberPostCaptions(value) {
      collectPostCaptions(value).forEach((caption, code) => {
        const postId = normalizePostIdentity(code);
        if (!postId || caption.length > MAX_REMEMBERED_CAPTION_LENGTH) return;
        state.captionsByPostId.delete(postId);
        state.captionsByPostId.set(postId, caption);
      });
      trimMapToSize(state.captionsByPostId, 160);
    }
    function walkJsonForVideoUrls(value, postCode) {
      rememberPostCaptions(value);
      const records = collectStructuredMediaUrls(value, postCode);
      rememberStructuredMediaOrder(records);
      records.forEach((record) => {
        if (record.type === "video") {
          rememberVideoUrl(record.url, record.postId);
        } else {
          rememberImageUrl(record.url, record.postId);
        }
      });
    }
    function parseJsonPayload(text) {
      if (!text || typeof text !== "string") return null;
      const trimmed = text.trim().replace(/^\s*for\s*\(\s*;\s*;\s*\)\s*;/, "").replace(/^\s*while\s*\(\s*1\s*\)\s*;/, "");
      try {
        return JSON.parse(trimmed);
      } catch (error) {
        const firstObject = trimmed.search(/[\[{]/);
        if (firstObject < 0) return null;
        const lastBrace = Math.max(trimmed.lastIndexOf("}"), trimmed.lastIndexOf("]"));
        if (lastBrace <= firstObject) return null;
        try {
          return JSON.parse(trimmed.slice(firstObject, lastBrace + 1));
        } catch (innerError) {
          return null;
        }
      }
    }
    function scanInlineScriptsForVideoUrls() {
      if (isSensitiveThreadsRoute(location.href)) return;
      Array.from(document.scripts || []).forEach((script) => {
        const text = script.textContent || "";
        if (state.scannedScriptContents.get(script) === text) return;
        state.scannedScriptContents.set(script, text);
        if (utf8ByteLength(text) > NETWORK_RESPONSE_MAX_BYTES) return;
        if (!/video_versions|playable_url|video_url|image_versions|"caption"|\.mp4|\.jpe?g|\.hei[cf]|\.png|\.webp|bytestart|byteend/i.test(text)) return;
        extractVideoUrlsFromText(text, getMediaRouteKey());
      });
    }
    function extractVideoUrlsFromText(text, sourceRouteKey = getMediaRouteKey()) {
      if (!text || typeof text !== "string") return;
      state.diagnostics.networkPayloadParses += 1;
      const parsedPayload = parseJsonPayload(text);
      if (parsedPayload) {
        walkJsonForVideoUrls(parsedPayload, null);
      }
    }
    function installNetworkHooks(targetWindow) {
      const nativeFetch = targetWindow.fetch;
      let routeGeneration = 0n;
      let installedFetch = null;
      let installedOpen = null;
      let installedSend = null;
      let installedSetRequestHeader = null;
      let installedPushState = null;
      let installedReplaceState = null;
      let nativeOpen = null;
      let nativeSend = null;
      let nativeSetRequestHeader = null;
      const routeListenerDisposers = [];
      const invalidateRouteGeneration = () => {
        routeGeneration += 1n;
      };
      const history = targetWindow.history;
      const installHistoryHook = (methodName) => {
        const nativeMethod = history?.[methodName];
        if (typeof nativeMethod !== "function") return null;
        const wrappedMethod = function(...args) {
          const result = nativeMethod.apply(this, args);
          invalidateRouteGeneration();
          return result;
        };
        try {
          history[methodName] = wrappedMethod;
          return history[methodName] === wrappedMethod ? { nativeMethod, wrappedMethod } : null;
        } catch {
          return null;
        }
      };
      const listenForRouteChange = (target, type) => {
        if (typeof target?.addEventListener !== "function") return;
        try {
          target.addEventListener(type, invalidateRouteGeneration);
          routeListenerDisposers.push(() => {
            try {
              target.removeEventListener?.(type, invalidateRouteGeneration);
            } catch {
            }
          });
        } catch {
        }
      };
      installedPushState = installHistoryHook("pushState");
      installedReplaceState = installHistoryHook("replaceState");
      listenForRouteChange(targetWindow, "popstate");
      listenForRouteChange(targetWindow, "hashchange");
      listenForRouteChange(targetWindow.navigation, "navigate");
      listenForRouteChange(targetWindow.navigation, "currententrychange");
      const uninstall = () => {
        if (installedFetch && targetWindow.fetch === installedFetch) targetWindow.fetch = nativeFetch;
        routeListenerDisposers.splice(0).forEach((dispose) => dispose());
        if (installedPushState && history?.pushState === installedPushState.wrappedMethod) {
          try {
            history.pushState = installedPushState.nativeMethod;
          } catch {
          }
        }
        if (installedReplaceState && history?.replaceState === installedReplaceState.wrappedMethod) {
          try {
            history.replaceState = installedReplaceState.nativeMethod;
          } catch {
          }
        }
        const prototype = targetWindow.XMLHttpRequest?.prototype;
        if (!prototype) return;
        if (installedOpen && prototype.open === installedOpen) prototype.open = nativeOpen;
        if (installedSend && prototype.send === installedSend) prototype.send = nativeSend;
        if (installedSetRequestHeader && prototype.setRequestHeader === installedSetRequestHeader) {
          prototype.setRequestHeader = nativeSetRequestHeader;
        }
      };
      if (typeof nativeFetch === "function" && !nativeFetch.__tmTargetWrapped) {
        const wrappedFetch = function(input, init = {}) {
          let captureContext = { allowed: false, reason: "classification_failed" };
          const sourceRouteGeneration = routeGeneration;
          try {
            const routeUrl = location.href;
            const inputIsUrl = typeof input === "string" || input instanceof URL;
            const hasUninspectedRequestBody = !inputIsUrl && init.body === void 0 && input?.body != null;
            captureContext = hasUninspectedRequestBody ? { allowed: false, reason: "request_body_uninspected" } : classifyNetworkCaptureRequest({
              url: inputIsUrl ? input : input?.url,
              method: init.method || input?.method || "GET",
              headers: init.headers || input?.headers,
              body: init.body,
              routeUrl
            });
            if (captureContext.allowed) {
              captureContext = { ...captureContext, sourceRouteGeneration };
            }
          } catch (error) {
            captureContext = { allowed: false, reason: "classification_failed" };
          }
          return nativeFetch.apply(this, arguments).then((response) => {
            if (captureContext.allowed && !stopped) {
              inspectResponse(response, captureContext, {
                extractor: extractVideoUrlsFromText,
                signal: state.lifecycleController.signal,
                // Threads preloads the destination page's query
                // before the route commits; records stay valid
                // because they are bound to their post code.
                shouldContinue: () => !stopped && !isSensitiveThreadsRoute(location.href)
              }).catch(() => {
              });
            }
            return response;
          });
        };
        wrappedFetch.__tmTargetWrapped = true;
        targetWindow.fetch = wrappedFetch;
        installedFetch = wrappedFetch;
      }
      const xhrCtor = targetWindow.XMLHttpRequest;
      if (!xhrCtor?.prototype) return uninstall;
      nativeOpen = xhrCtor.prototype.open;
      nativeSend = xhrCtor.prototype.send;
      if (!nativeOpen.__tmTargetWrapped && !nativeSend.__tmTargetWrapped) {
        xhrCtor.prototype.open = function(method, url, ...rest) {
          if (this.__tmTargetLoadHandler) {
            this.removeEventListener?.("load", this.__tmTargetLoadHandler);
            this.__tmTargetLoadHandler = null;
          }
          this.__tmTargetFriendlyName = "";
          this.__tmTargetRequest = {
            method,
            url,
            routeUrl: location.href,
            sourceRouteGeneration: routeGeneration
          };
          return nativeOpen.call(this, method, url, ...rest);
        };
        xhrCtor.prototype.send = function(body) {
          const request = this.__tmTargetRequest || {};
          let captureContext = { allowed: false, reason: "classification_failed" };
          try {
            captureContext = classifyNetworkCaptureRequest({
              ...request,
              body,
              headers: {
                "x-fb-friendly-name": this.__tmTargetFriendlyName || ""
              }
            });
            if (captureContext.allowed) {
              captureContext = {
                ...captureContext,
                sourceRouteGeneration: request.sourceRouteGeneration
              };
            }
          } catch (error) {
            captureContext = { allowed: false, reason: "classification_failed" };
          }
          if (captureContext.allowed) {
            const loadHandler = function() {
              if (this.__tmTargetLoadHandler !== loadHandler) return;
              this.__tmTargetLoadHandler = null;
              if (stopped) return;
              inspectXhrResponse(this, captureContext, {
                extractor: extractVideoUrlsFromText,
                signal: state.lifecycleController.signal,
                shouldContinue: () => !stopped && !isSensitiveThreadsRoute(location.href)
              }).catch(() => {
              });
            };
            this.__tmTargetLoadHandler = loadHandler;
            this.addEventListener("load", loadHandler, { once: true });
          }
          return nativeSend.apply(this, arguments);
        };
        nativeSetRequestHeader = xhrCtor.prototype.setRequestHeader;
        if (typeof nativeSetRequestHeader === "function" && !nativeSetRequestHeader.__tmTargetWrapped) {
          xhrCtor.prototype.setRequestHeader = function(name, value) {
            if (String(name).toLowerCase() === "x-fb-friendly-name") {
              this.__tmTargetFriendlyName = this.__tmTargetFriendlyName ? `${this.__tmTargetFriendlyName},${value}` : value;
            }
            return nativeSetRequestHeader.call(this, name, value);
          };
          xhrCtor.prototype.setRequestHeader.__tmTargetWrapped = true;
        }
        xhrCtor.prototype.open.__tmTargetWrapped = true;
        xhrCtor.prototype.send.__tmTargetWrapped = true;
        installedOpen = xhrCtor.prototype.open;
        installedSend = xhrCtor.prototype.send;
        if (nativeSetRequestHeader) installedSetRequestHeader = xhrCtor.prototype.setRequestHeader;
      }
      return uninstall;
    }
    const REFRESH_RELEVANT_SELECTOR = [
      "svg",
      "img",
      "video",
      "picture",
      "source",
      "script",
      "time",
      'a[href*="/post/"]',
      "button",
      '[role="button"]',
      "article",
      '[role="article"]',
      "[data-pressable-container]"
    ].join(",");
    const REFRESH_MEDIA_ATTRIBUTE_SELECTOR = "img,video,source";
    const PLUGIN_NODE_SELECTOR = `.${POST_TOOL_CLASS}, .${COPY_TOOL_CLASS}, .${LINK_TOOL_CLASS}, .${VIEWER_TOOL_CLASS}, .${BUTTON_CLASS}, #${TOAST_ID}, #${MODAL_ID}`;
    function isRefreshRelevantNode(node) {
      if (node?.nodeType !== Node.ELEMENT_NODE) return false;
      if (typeof node.matches !== "function") return true;
      if (node.matches(PLUGIN_NODE_SELECTOR)) return false;
      return node.matches(REFRESH_RELEVANT_SELECTOR) || Boolean(node.querySelector?.(REFRESH_RELEVANT_SELECTOR));
    }
    function isInsidePluginOverlay(node) {
      const element = node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement;
      return Boolean(element?.closest?.(`#${MODAL_ID}, #${TOAST_ID}`));
    }
    function initObserver() {
      if (!document.body) {
        state.initObserverTimer = window.setTimeout(initObserver, 100);
        return;
      }
      const observer = new window.MutationObserver((mutations) => {
        state.diagnostics.observerCallbacks += 1;
        const requiresRefresh = mutations.some((mutation) => {
          if (isInsidePluginOverlay(mutation.target)) return false;
          if (mutation.type === "attributes") {
            return mutation.target?.matches?.(REFRESH_MEDIA_ATTRIBUTE_SELECTOR) !== false;
          }
          const changedNodes = [
            ...Array.from(mutation.addedNodes || []),
            ...Array.from(mutation.removedNodes || [])
          ];
          return changedNodes.some(isRefreshRelevantNode);
        });
        if (requiresRefresh) scheduleRefresh();
        if (state.pendingShareContext) {
          if (pruneNativeShareContext() && !state.cleanLinkMenuTimer) {
            scheduleCleanLinkMenuInjection(0);
          }
        }
      });
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["src", "srcset"]
      });
      state.observer = observer;
      if (isPerMediaDownloadEnabled()) ensureHoverButton();
      scanInlineScriptsForVideoUrls();
    }
    function isPostMediaModalOpen() {
      const modal = document?.getElementById?.(MODAL_ID);
      return Boolean(modal && modal.dataset?.tmHidden !== "1");
    }
    function isDocumentHidden() {
      return document?.visibilityState === "hidden";
    }
    function deferRefreshWhileHidden() {
      if (!isDocumentHidden()) return false;
      state.refreshDeferredWhileHidden = true;
      state.diagnostics.hiddenDeferredRefreshes += 1;
      return true;
    }
    function handleVisibilityChange() {
      if (isDocumentHidden() || !state.refreshDeferredWhileHidden) return;
      state.refreshDeferredWhileHidden = false;
      scheduleRefresh();
    }
    function runPeriodicRefresh(options) {
      if (isPostMediaModalOpen()) {
        state.diagnostics.pausedPeriodicRefreshes += 1;
        return;
      }
      if (deferRefreshWhileHidden()) return;
      refreshButtons(options);
    }
    function startBackgroundScanInterval() {
      if (state.backgroundScanIntervalId) {
        window.clearInterval(state.backgroundScanIntervalId);
      }
      state.backgroundScanIntervalId = window.setInterval(() => runPeriodicRefresh(), getBackgroundScanIntervalMs());
    }
    function initRefreshListeners() {
      bindHoverEvents();
      listen(document, "visibilitychange", handleVisibilityChange);
      startBackgroundScanInterval();
    }
    const testing = Object.freeze({
      acceptPostContextCandidate,
      activateButton,
      buildModalItemPreviewMarkup,
      buildMediaRouteKey,
      classifyNetworkCaptureRequest,
      cleanPostTextFragment,
      closeNativeShareMenu,
      collectStructuredMediaUrls,
      collectDetailPostMediaItems,
      findDetailPostRoot,
      copyText,
      copyPostBlockCleanLink,
      copyPostBlockText,
      createUserActivationToken,
      downloadItem,
      downloadModalItems,
      syncMediaRouteScope,
      getBatchResults: () => state.batchResults.slice(),
      downloadViaBlob,
      ensureCopyButtonsForBlocks,
      ensureDetailButton,
      findMediaViewerCloseButton,
      getViewerPickerButton: () => state.viewerPickerButton,
      getViewerDockTools: () => state.viewerDockTools.slice(),
      getPickerPostInfo,
      ensureHoverButton,
      showHoverButton,
      refreshHoverButtonLayout,
      refreshButtonsSoon,
      extractPostBlockText,
      extractVideoUrlsFromText,
      finalizeModalItems,
      findPostContext,
      resolveVideoUrl,
      findBestPostInfoInNode,
      findNativeShareMenuContainer,
      findShareActionFromEvent,
      countTopLevelPostBlocks,
      classifyActionIcon,
      resolvePostActionRow,
      getOwnPostInfo,
      getPostBlockTextBoundary,
      getRenderedPostText,
      hasOverlappingVideoControl,
      handlePostMediaModalKeydown,
      isModalControlIntent,
      getMediaUrlIdentity,
      getModalDownloadItems,
      getVideoThumbnailLayout,
      getOwnedDetailPostFallback,
      getPerformanceSnapshot: () => Object.freeze({
        ...state.diagnostics,
        imageRouteCacheEntries: state.imageUrlsByPostId.size,
        videoRouteCacheEntries: state.videoUrlsByPostId.size,
        structuredRouteCacheEntries: state.structuredMediaItemsByPostId.size,
        structuredRouteRecordCount: Array.from(state.structuredMediaItemsByPostId.values()).reduce((total, items) => total + items.length, 0),
        listenerCount: state.listenerDisposers.length,
        startupTimerCount: state.startupTimers.length,
        pendingTimeoutCount: [
          state.hideTimer,
          state.cleanLinkMenuTimer,
          state.nativeShareCloseTimer,
          state.initObserverTimer,
          state.scanTimer,
          state.hoverScanTimer,
          state.layoutRefreshTimer
        ].filter(Boolean).length,
        animationFrameCount: Number(Boolean(state.hoverMoveRaf)) + Number(Boolean(state.rafRefresh)),
        activeIntervalCount: Number(Boolean(state.backgroundScanIntervalId)),
        observerActive: Boolean(state.observer)
      }),
      getShareContextInvalidReason,
      inspectResponse,
      inspectXhrResponse,
      installNetworkHooks,
      isInspectableResponseMime,
      isInsideNestedPostBlock,
      isMediaOwnedByPost,
      isDetailMediaElement,
      selectDetailMediaElements,
      isNativeCopyLinkActionRect,
      isSecurityDownloadError,
      isShareSvg,
      isTrustedUserActivation,
      mergeMediaUrlCache,
      rememberNativeShareContext,
      orderMediaElementsByVisualPosition,
      resolveImageUrl,
      scanInlineScriptsForVideoUrls,
      scheduleRefresh,
      selectPostBoundVideoUrl,
      syncMediaRouteScope,
      refetchPostMedia,
      mediaItemFromElementWithRetry,
      transitionMediaRouteScope,
      validateMediaUrl
    });
    async function start() {
      if (started) return false;
      if (stopped) throw new Error("runtime_stopped");
      started = true;
      if (IS_NODE_RUNTIME2) return true;
      state.disposeStyles = await platform.installStyles(PLUGIN_CSS);
      if (stopped) {
        state.disposeStyles?.();
        state.disposeStyles = null;
        return false;
      }
      await registerUserOptionMenu();
      if (stopped) {
        state.disposeSettingsUi?.();
        state.disposeSettingsUi = null;
        return false;
      }
      state.uninstallNetworkCapture = captureSource ? installNetworkHooks(captureSource) : null;
      if (stopped) {
        state.uninstallNetworkCapture?.();
        state.uninstallNetworkCapture = null;
        return false;
      }
      bindGlobalButtonEvents();
      bindNativeShareMenuEvents();
      initObserver();
      initRefreshListeners();
      state.startupTimers.push(window.setTimeout(refreshButtons, 800));
      state.startupTimers.push(window.setTimeout(refreshButtons, 1800));
      state.startupTimers.push(window.setTimeout(refreshButtons, 3600));
      return true;
    }
    async function stop() {
      if (stopped) return false;
      stopped = true;
      cancelBatchWork();
      state.lifecycleController.abort();
      state.disposeSettingsUi?.();
      state.disposeStyles?.();
      state.uninstallNetworkCapture?.();
      if (!IS_NODE_RUNTIME2) {
        clearNativeShareContext("runtime_stop");
        window.clearTimeout(state.hideTimer);
        window.clearTimeout(state.cleanLinkMenuTimer);
        state.hideTimer = 0;
        state.cleanLinkMenuTimer = 0;
        state.listenerDisposers.splice(0).forEach((dispose) => dispose());
        state.observer?.disconnect?.();
        state.observer = null;
        window.clearInterval(state.backgroundScanIntervalId);
        state.backgroundScanIntervalId = 0;
        window.clearTimeout(state.initObserverTimer);
        state.initObserverTimer = 0;
        state.startupTimers.splice(0).forEach((timerId) => window.clearTimeout(timerId));
        window.clearTimeout(state.scanTimer);
        window.clearTimeout(state.hoverScanTimer);
        window.clearTimeout(state.layoutRefreshTimer);
        state.scanTimer = 0;
        state.pendingScanNetworkRefresh = false;
        state.hoverScanTimer = 0;
        state.layoutRefreshTimer = 0;
        if (state.hoverMoveRaf) window.cancelAnimationFrame(state.hoverMoveRaf);
        if (state.rafRefresh) window.cancelAnimationFrame(state.rafRefresh);
        state.hoverMoveRaf = 0;
        state.rafRefresh = 0;
        state.hoverButton?.remove?.();
        state.hoverButton = null;
        state.hoverElement = null;
        state.pendingHoverPoint = null;
        cleanupDetailButton();
        state.liveButtons.forEach((button) => button.remove?.());
        state.liveButtons.clear();
        state.buttonByElement = /* @__PURE__ */ new WeakMap();
        state.elementByButton = /* @__PURE__ */ new WeakMap();
        cleanupCopyButtons();
        document.getElementById(MODAL_ID)?.remove?.();
        document.getElementById(TOAST_ID)?.remove?.();
        document.querySelectorAll(`.${CLEAN_LINK_MENU_CLASS}`).forEach((item) => item.remove());
        document.querySelectorAll(".tm-post-media-tool-fallback").forEach((item) => {
          if (item.childElementCount === 0) item.remove();
        });
      }
      state.postCounters.clear();
      state.scannedScriptContents = /* @__PURE__ */ new WeakMap();
      state.mediaRouteKey = "";
      state.captureRouteGeneration = "";
      state.modalItems = [];
      state.modalReturnFocus = null;
      state.detailUiCache = null;
      state.batchDownloadInProgress = false;
      state.videoUrlsByPostId.clear();
      state.imageUrlsByPostId.clear();
      state.structuredMediaItemsByPostId.clear();
      state.captionsByPostId.clear();
      state.postRefetches.clear();
      return true;
    }
    async function updateOptions(nextOptions) {
      Object.assign(USER_OPTIONS, normalizeOptions({ ...USER_OPTIONS, ...nextOptions }));
      if (!isBatchMediaDownloadEnabled()) cancelBatchWork();
      if (started && !stopped && !IS_NODE_RUNTIME2) {
        applyUserOptions();
        await registerUserOptionMenu();
      }
      return Object.freeze({ ...USER_OPTIONS });
    }
    async function updateMessage(nextMessage) {
      if (typeof nextMessage !== "function") throw new TypeError("message formatter is required");
      message = nextMessage;
      if (!started || stopped || IS_NODE_RUNTIME2) return true;
      await registerUserOptionMenu();
      cleanupPerMediaDownloadButton();
      cleanupCopyButtons();
      cleanupDetailButton();
      clearNativeShareContext("locale_change");
      removeInjectedCleanLinkMenuItems();
      refreshButtons({ scanNetwork: false });
      return true;
    }
    function setCaptureRouteGeneration(nextGeneration) {
      if (nextGeneration === "") {
        state.captureRouteGeneration = "";
        return true;
      }
      if (typeof nextGeneration !== "string" || !/^[a-f0-9]{16,64}$/.test(nextGeneration)) return false;
      state.captureRouteGeneration = nextGeneration;
      return true;
    }
    function ingestCapturedMedia(records, sourceRouteKey, sourceRouteGeneration) {
      if (stopped || !started || IS_NODE_RUNTIME2 || sourceRouteKey !== getMediaRouteKey() || !state.captureRouteGeneration || sourceRouteGeneration !== state.captureRouteGeneration) {
        return false;
      }
      const accepted = Array.from(records || []).filter((record) => {
        if (!record?.postId || record.type !== "image" && record.type !== "video") return false;
        return validateMediaUrl(record.url, record.type).ok;
      });
      if (!accepted.length) return false;
      rememberStructuredMediaOrder(accepted);
      accepted.forEach((record) => {
        if (record.type === "video") rememberVideoUrl(record.url, record.postId);
        else rememberImageUrl(record.url, record.postId);
      });
      scheduleRefresh({ scanNetwork: false });
      return true;
    }
    return Object.freeze({
      start,
      stop,
      updateOptions,
      updateMessage,
      setCaptureRouteGeneration,
      ingestCapturedMedia,
      testing
    });
  }

  // src/userscript/platform-adapter.js
  var OPTIONS_KEY = "threads-media-downloader-options-v1";
  var OPTION_VALUE_PREFIX = "threads-media-downloader-option-v2:";
  var OPTION_KEYS = Object.keys(DEFAULT_OPTIONS);
  function createUserscriptPlatformAdapter(environment = globalThis) {
    let disposeSettings = () => {
    };
    let lastOptions;
    function readOptions() {
      if (typeof environment.GM_getValue !== "function") return null;
      const options = { ...normalizeOptions(environment.GM_getValue(OPTIONS_KEY, null)) };
      for (const key of OPTION_KEYS) {
        const value = environment.GM_getValue(OPTION_VALUE_PREFIX + key, void 0);
        if (value !== void 0) options[key] = value;
      }
      return normalizeOptions(options);
    }
    return {
      async loadOptions() {
        try {
          lastOptions = readOptions();
          return lastOptions;
        } catch {
          return null;
        }
      },
      async saveOptions(options, { changedKeys } = {}) {
        if (typeof environment.GM_setValue !== "function") return false;
        const normalized = normalizeOptions(options);
        const keys = changedKeys || OPTION_KEYS;
        for (const key of keys) {
          if (Object.hasOwn(DEFAULT_OPTIONS, key)) {
            environment.GM_setValue(OPTION_VALUE_PREFIX + key, normalized[key]);
          }
        }
        return true;
      },
      subscribeOptions(listener) {
        const window = environment.window || environment;
        const document = environment.document;
        let disposed = false;
        const refresh = () => {
          if (disposed || document?.visibilityState === "hidden") return;
          try {
            const next = readOptions();
            if (!next || JSON.stringify(next) === JSON.stringify(lastOptions)) return;
            lastOptions = next;
            Promise.resolve(listener(next)).catch((error) => {
              environment.console?.warn?.("[Threads Plugin] Updating settings failed", error);
            });
          } catch (error) {
            environment.console?.warn?.("[Threads Plugin] Reading settings failed", error);
          }
        };
        window.addEventListener?.("focus", refresh);
        document?.addEventListener?.("visibilitychange", refresh);
        return () => {
          if (disposed) return;
          disposed = true;
          window.removeEventListener?.("focus", refresh);
          document?.removeEventListener?.("visibilitychange", refresh);
        };
      },
      downloadMedia(details) {
        if (typeof environment.GM_download !== "function") throw new Error("unsupported");
        return environment.GM_download(details);
      },
      requestMedia(details) {
        if (typeof environment.GM_xmlhttpRequest !== "function") throw new Error("unsupported");
        return environment.GM_xmlhttpRequest(details);
      },
      async writeClipboard(text) {
        if (typeof environment.GM_setClipboard === "function") {
          await environment.GM_setClipboard(text);
          return true;
        }
        if (typeof environment.navigator?.clipboard?.writeText !== "function") {
          throw new Error("clipboard_unavailable");
        }
        await environment.navigator.clipboard.writeText(text);
        return true;
      },
      async installStyles(cssText) {
        if (typeof environment.GM_addStyle === "function") {
          const style2 = environment.GM_addStyle(cssText);
          let disposed2 = false;
          return () => {
            if (disposed2) return;
            disposed2 = true;
            style2?.remove?.();
          };
        }
        const style = environment.document.createElement("style");
        style.dataset.threadsPluginStyle = "1";
        style.textContent = cssText;
        environment.document.documentElement.appendChild(style);
        let disposed = false;
        return () => {
          if (disposed) return;
          disposed = true;
          style.remove();
        };
      },
      async installSettingsUi(model) {
        const disposePreviousSettings = disposeSettings;
        disposeSettings = () => {
        };
        disposePreviousSettings();
        const commandIds = [];
        if (typeof environment.GM_registerMenuCommand !== "function") return () => {
        };
        let disposed = false;
        const disposeCurrentSettings = () => {
          if (disposed) return;
          disposed = true;
          if (disposeSettings === disposeCurrentSettings) disposeSettings = () => {
          };
          if (typeof environment.GM_unregisterMenuCommand !== "function") return;
          commandIds.forEach((id) => environment.GM_unregisterMenuCommand(id));
        };
        disposeSettings = disposeCurrentSettings;
        try {
          for (const command of model.commands) {
            commandIds.push(environment.GM_registerMenuCommand(command.label, command.run));
          }
        } catch (error) {
          disposeCurrentSettings();
          throw error;
        }
        return disposeCurrentSettings;
      }
    };
  }

  // src/userscript/i18n.js
  function resolveUserscriptLocale(navigatorLike) {
    let preferredLanguage = "";
    try {
      preferredLanguage = getFirstValidLanguageTag(navigatorLike?.languages);
    } catch {
    }
    if (!preferredLanguage) {
      try {
        preferredLanguage = getFirstValidLanguageTag(navigatorLike?.language);
      } catch {
      }
    }
    return resolvePreferredLocale(preferredLanguage);
  }
  function createUserscriptMessage(navigatorLike) {
    return createMessageFormatter({
      locale: resolveUserscriptLocale(navigatorLike),
      catalogs: SHARED_UI_MESSAGES
    });
  }

  // src/userscript/entry.js
  var IS_NODE_RUNTIME = typeof process !== "undefined" && process.release?.name === "node";
  async function bootstrapUserscript(environment = globalThis) {
    const platform = createUserscriptPlatformAdapter(environment);
    const initialOptions = normalizeOptions(await platform.loadOptions());
    const runtime = await createThreadsRuntime({
      platform,
      captureSource: environment.unsafeWindow || environment.window,
      document: environment.document,
      window: environment.window,
      initialOptions,
      clock: environment,
      message: createUserscriptMessage(environment.navigator)
    });
    await runtime.start();
    const unsubscribeOptions = platform.subscribeOptions((options) => runtime.updateOptions(options));
    return Object.freeze({
      ...runtime,
      async stop() {
        unsubscribeOptions();
        return runtime.stop();
      }
    });
  }
  if (!IS_NODE_RUNTIME) {
    bootstrapUserscript().then(() => {
      console.log("[Threads Target Downloader]", "v5.5.2 loaded");
    }).catch((error) => {
      console.error("[Threads Target Downloader]", "bootstrap failed", error);
    });
  }
})();

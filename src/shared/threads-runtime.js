import { cleanPostTextFragment, createPostTextExtractor, getRenderedPostText, preferAuthoredCaption } from './post-text.js';
import {
    resolveImageUrl,
    selectPostBoundVideoUrl,
    rectsOverlap,
    finalizeModalItems,
    uniqueElements,
    orderMediaElementsByVisualPosition,
    findVideoPreviewImage,
    selectDetailMediaElements
} from './media-resolver.js';
import { createMediaDialog } from './media-dialog.js';
import { runDownloadTasks, summarizeDownloadResults } from './download-tasks.js';
import {
    buildMediaFilename,
    isImageUrl,
    isVideoUrl,
    normalizeUrl,
    validateMediaUrl
} from './media-policy.js';
import {
    classifyNetworkCaptureRequest,
    getHeaderValue,
    inspectResponse,
    inspectXhrResponse,
    isInspectableResponseMime,
    isSensitiveThreadsRoute,
    NETWORK_RESPONSE_MAX_BYTES,
    utf8ByteLength
} from './network-policy.js';
import { DEFAULT_OPTIONS, normalizeOptions } from './options.js';
import { createMessageFormatter } from './i18n.js';
import { SHARED_UI_MESSAGES } from './i18n-messages.js';
import {
    buildPostRefetchUrl,
    collectPostCaptions,
    collectStructuredMediaUrls,
    extractInlineJsonScriptTexts,
    mergeStructuredMediaRecords,
    normalizePostIdentity,
    parseMediaViewerPostInfo,
    parsePostInfoFromUrl,
    sanitizeFilenamePart
} from './post-model.js';
import {
    areMediaUrlsEquivalent,
    buildMediaRouteKey,
    getMediaUrlIdentity,
    mergeMediaUrlCache,
    transitionMediaRouteScope
} from './route-media-state.js';

export const MAX_STRUCTURED_RECORDS_PER_ROUTE = 512;
export const MAX_POST_COUNTERS_PER_ROUTE = 160;

export async function createThreadsRuntime({
    platform,
    captureSource = globalThis.window,
    document = globalThis.document,
    window = globalThis.window,
    initialOptions,
    clock = globalThis,
    message = createMessageFormatter({ locale: 'zh-TW', catalogs: SHARED_UI_MESSAGES })
}) {
    if (!platform) throw new TypeError('platform adapter is required');
    const IS_NODE_RUNTIME = !document || !window;

    const STYLE_ID = 'tm-target-downloader-style';
    const TOAST_ID = 'tm-target-downloader-toast';
    const BUTTON_CLASS = 'tm-target-download-button';
    const POST_TOOL_CLASS = 'tm-post-media-tool-button';
    const COPY_TOOL_CLASS = 'tm-post-copy-tool-button';
    const LINK_TOOL_CLASS = 'tm-post-link-tool-button';
    const VIEWER_TOOL_CLASS = 'tm-viewer-media-tool-button';
    const VIEWER_DOCK_TOOL_CLASS = 'tm-viewer-dock-tool';
    const CLEAN_LINK_MENU_CLASS = 'tm-clean-link-menu-item';
    const POST_BOUNDARY_SELECTOR = 'article,[role="article"],[data-pressable-container]';
    const THREADS_SHARE_GLYPH_PREFIX_TOKENS = [
        'M', 7.2474, 1.49853, 'C', 4.18324, -0.187039, 0.600262, 2.64309, 1.53038, 6.01431
    ];
    // Ephemeral ("N hours left") and close-friends posts cannot be shared, so
    // their action row has no share icon. The native reply bubble (and repost,
    // when present) marks that row instead. Each glyph is matched by its opening
    // and by a later run without arc flags, which minifiers may merge.
    const THREADS_REPLY_GLYPH_PREFIX_TOKENS = ['M', 12, 3, 'a', 9, 9];
    const THREADS_REPLY_GLYPH_RUN_TOKENS = ['c', 1.414, 0, 2.75, -0.325, 3.937, -0.904];
    // After the viewer replies, the reply control draws a filled bubble with a check.
    const THREADS_REPLIED_GLYPH_PREFIX_TOKENS = ['M', 12, 1, 'C', 18.0654, 1, 23, 5.93457];
    const THREADS_REPLIED_GLYPH_RUN_TOKENS = ['L', 22.9834, 21.8203];
    const THREADS_REPOST_GLYPH_PREFIX_TOKENS = ['M', 4.516, 6.999, 'a', 8.99, 8.99];
    const THREADS_REPOST_GLYPH_RUN_TOKENS = ['C', 8.278, 1, 4.99, 2.848, 3, 5.674, 'V', 3];
    const CLEAN_LINK_ICON_PATH = 'M245.14 352.14c8.49-8.49 22.27-8.49 30.76 0 8.5 8.5 8.5 22.27 0 30.76l-58.53 58.54c-20.35 20.34-47.15 30.51-73.94 30.51s-53.6-10.17-73.94-30.51c-20.34-20.35-30.52-47.15-30.52-73.94 0-26.78 10.18-53.6 30.52-73.94l58.53-58.53c8.5-8.5 22.27-8.5 30.77 0 8.49 8.49 8.49 22.27 0 30.76l-58.54 58.53c-11.84 11.85-17.77 27.51-17.77 43.18 0 15.67 5.93 31.33 17.77 43.17 11.85 11.85 27.51 17.78 43.18 17.78 15.67 0 31.33-5.93 43.17-17.77l58.54-58.54zm46.1-92.68c8.47 8.48 8.47 22.24 0 30.71-8.48 8.47-22.23 8.47-30.71 0l-39.78-39.78c-8.47-8.48-8.47-22.23 0-30.71 8.48-8.47 22.23-8.47 30.71 0l39.78 39.78zm45.28 245.07-25.07 5.19c-3.24.66-6.43-1.44-7.09-4.68l-16.18-78.09a6.006 6.006 0 0 1 4.66-7.11l25.05-5.29c3.27-.65 6.45 1.44 7.11 4.69l16.21 78.2c.66 3.25-1.44 6.43-4.69 7.09zM178.82 6.26 203.39.18c3.22-.8 6.48 1.17 7.28 4.38l19.46 77.29c.8 3.23-1.16 6.5-4.39 7.31l-24.8 6.28c-3.23.8-6.5-1.16-7.31-4.38l-19.46-77.43c-.81-3.23 1.16-6.5 4.38-7.31l.27-.06zm264.17 419.63-17.86 18.43a6.03 6.03 0 0 1-8.52 0l-57.22-55.51a6.015 6.015 0 0 1-.11-8.5l17.8-18.39c2.32-2.38 6.13-2.44 8.51-.12l57.28 55.58a6.027 6.027 0 0 1 .12 8.51zm68.81-112.11-6.62 24.69c-.85 3.21-4.15 5.12-7.37 4.26l-77.08-20.62c-3.22-.86-5.12-4.16-4.27-7.38l6.64-24.72c.86-3.21 4.16-5.12 7.38-4.27l77.05 20.67c3.21.85 5.12 4.16 4.27 7.37zM.38 201.65l6.97-24.15a6.025 6.025 0 0 1 7.42-4.11l76.66 21.79c3.2.91 5.05 4.25 4.15 7.45l-6.96 24.61a6.034 6.034 0 0 1-7.42 4.17L4.38 209.55a6.035 6.035 0 0 1-4.15-7.45l.15-.45zM65.14 87.17l17.84-17.81c2.35-2.34 6.17-2.33 8.51.02l56.38 56.41c2.33 2.35 2.33 6.15 0 8.49l-18.06 18.11a6.014 6.014 0 0 1-8.5.02L64.85 95.97a6.03 6.03 0 0 1 0-8.52l.29-.28zm200.98 71.28c-8.49 8.5-22.27 8.5-30.76 0-8.5-8.49-8.5-22.26 0-30.76l59.26-59.26 1.38-1.27c20.23-19.51 46.43-29.26 72.56-29.26 26.78 0 53.58 10.18 73.93 30.53 20.35 20.35 30.53 47.16 30.53 73.94 0 26.79-10.18 53.59-30.52 73.94l-59.26 59.26c-8.5 8.49-22.27 8.49-30.77 0-8.49-8.49-8.49-22.27 0-30.76l59.27-59.27c11.84-11.84 17.77-27.5 17.77-43.17 0-15.67-5.93-31.33-17.77-43.17-11.86-11.86-27.52-17.79-43.18-17.79-15.3 0-30.55 5.59-42.22 16.76l-60.22 60.28z';
    const MODAL_ID = 'tm-post-media-modal';
    const LOG_PREFIX = '[Threads Target Downloader]';
    const SCAN_DEBOUNCE_MS = 400;
    const MIN_MEDIA_SIZE = 96;
    const MAX_POST_CONTEXT_ANCESTORS = 24;
    const DOWNLOAD_TIMEOUT_MS = 30000;
    const DOWNLOAD_WATCHDOG_MS = 35000;
    const BLOB_DOWNLOAD_WATCHDOG_MS = 15 * 60 * 1000;
    const SHARE_CONTEXT_TIMEOUT_MS = 12000;
    const USER_ACTIVATION_TOKEN_MAX_AGE_MS = 10 * 60 * 1000;
    const POST_REFETCH_TIMEOUT_MS = 10000;
    const POST_REFETCH_COOLDOWN_MS = 30000;
    const POST_REFETCH_MAX_CHARS = 6 * 1024 * 1024;
    const trustedActivationTokens = new WeakSet();

    const USER_OPTIONS = { ...normalizeOptions(initialOptions || DEFAULT_OPTIONS) };
    let started = false;
    let stopped = false;

    const state = {
        buttonByElement: new WeakMap(),
        elementByButton: new WeakMap(),
        downloadsByButton: new WeakMap(),
        liveButtons: new Set(),
        postCounters: new Map(),
        videoUrlsByPostId: new Map(),
        imageUrlsByPostId: new Map(),
        structuredMediaItemsByPostId: new Map(),
        // Captions as written, from page data; bounded like the media records.
        captionsByPostId: new Map(),
        postRefetches: new Map(),
        captureRouteGeneration: '',
        scannedScriptContents: new WeakMap(),
        mediaRouteKey: '',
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
        copyButtonByRoot: new WeakMap(),
        copyButtonByShare: new WeakMap(),
        copyContextByButton: new WeakMap(),
        liveCopyButtons: new Set(),
        linkButtonByRoot: new WeakMap(),
        linkButtonByShare: new WeakMap(),
        linkContextByButton: new WeakMap(),
        liveLinkButtons: new Set(),
        detailRoute: '',
        modalItems: [],
        scanTimer: 0,
        pendingScanNetworkRefresh: false,
        rafRefresh: 0,
        layoutRefreshTimer: 0,
        lastLayoutRefreshAt: 0,
        backgroundScanIntervalId: 0,
        refreshDeferredWhileHidden: false,
        pendingLayoutFullRefresh: false,
        scrollPositions: new WeakMap(),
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
        batches: new Set(),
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
        renderPostMediaModal, refreshOpenPostMediaModal, buildModalItemPreviewMarkup,
        getVideoThumbnailLayout, escapeHtml, handlePostMediaModalKeydown,
        openPostMediaModal, closePostMediaModal, getModalDownloadItems,
        setBatchDownloadButtonsDisabled, updateDownloadResults
    } = createMediaDialog({
        document, window, state, message: (...args) => message(...args), modalId: MODAL_ID,
        getCurrentDetailPostInfo: getPickerPostInfo, getMediaUrlIdentity, collectDetailPostMediaItems,
        scanInlineScriptsForVideoUrls, isBatchMediaDownloadEnabled, cleanupDetailButton,
        toast, createUserActivationToken, isModalControlIntent, downloadModalItems,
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
            warn('Saving options failed', error);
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
        toast(message('settingsReset'));
    }

    function promptNumberOption(key, label, min, max) {
        const currentValue = USER_OPTIONS[key];
        const input = window.prompt(message('optionPrompt', { label, milliseconds: currentValue, min, max }), String(currentValue));
        if (input == null) return;

        const normalized = normalizeOptions({ ...USER_OPTIONS, [key]: input })[key];
        setUserOption(key, normalized);
        toast(message('optionUpdated', { label, milliseconds: normalized }));
    }

    function applyUserOptions() {
        clearHoverScanQueue();
        window.clearTimeout(state.layoutRefreshTimer);
        state.layoutRefreshTimer = 0;
        state.scrollPositions = new WeakMap();
        startBackgroundScanInterval();

        if (!isBatchMediaDownloadEnabled()) {
            cancelBatchWork();
            cleanupDetailButton();
        }
        if (!isPerMediaDownloadEnabled()) cleanupPerMediaDownloadButton();
        if (!isCopyPostTextEnabled()) cleanupTextCopyButtons();
        if (!isCopyOriginalLinkEnabled()) {
            cleanupOriginalLinkButtons();
            clearNativeShareContext('option_disabled');
            removeInjectedCleanLinkMenuItems();
        }

        refreshButtons({ scanNetwork: false });
    }

    function createFeatureOptionCommand(key, labelKey) {
        const label = message(labelKey);
        const enabled = USER_OPTIONS[key] !== false;
        return {
            label: message('featureOptionMenu', {
                mark: enabled ? '✓' : '□',
                label,
                state: message(enabled ? 'enabled' : 'disabled')
            }),
            run: () => {
                setUserOption(key, !USER_OPTIONS[key]);
                toast(message('featureOptionToggled', {
                    label,
                    state: message(USER_OPTIONS[key] ? 'enabled' : 'disabled')
                }));
            }
        };
    }

    async function registerUserOptionMenu() {
        state.disposeSettingsUi?.();
        state.disposeSettingsUi = await platform.installSettingsUi({
            commands: [
                createFeatureOptionCommand('enableCopyOriginalLink', 'copyOriginalLinkOption'),
                createFeatureOptionCommand('enableCopyPostText', 'copyPostTextOption'),
                createFeatureOptionCommand('enableBatchMediaDownload', 'batchMediaDownloadOption'),
                createFeatureOptionCommand('enablePerMediaDownload', 'perMediaDownloadOption'),
                { label: message('intervalMenu', { label: message('hoverScanInterval'), milliseconds: USER_OPTIONS.hoverScanIntervalMs }), run: () => promptNumberOption('hoverScanIntervalMs', message('hoverScanInterval'), 0, 2000) },
                { label: message('intervalMenu', { label: message('layoutRefreshInterval'), milliseconds: USER_OPTIONS.layoutRefreshIntervalMs }), run: () => promptNumberOption('layoutRefreshIntervalMs', message('layoutRefreshInterval'), 0, 5000) },
                { label: message('intervalMenu', { label: message('backgroundScanInterval'), milliseconds: USER_OPTIONS.backgroundScanIntervalMs }), run: () => promptNumberOption('backgroundScanIntervalMs', message('backgroundScanInterval'), 3000, 60000) },
                {
                    label: message('ignoreHorizontalScrollMenu', { mark: USER_OPTIONS.ignoreHorizontalOnlyScroll ? '✓' : '□', state: message(USER_OPTIONS.ignoreHorizontalOnlyScroll ? 'enabled' : 'disabled') }),
                    run: () => {
                setUserOption('ignoreHorizontalOnlyScroll', !USER_OPTIONS.ignoreHorizontalOnlyScroll);
                toast(message('ignoreHorizontalScrollToggled', { state: message(USER_OPTIONS.ignoreHorizontalOnlyScroll ? 'enabled' : 'disabled') }));
                    }
                },
                { label: message('resetSettings'), run: resetUserOptions }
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

    function toast(message) {
        if (!document?.body) return;

        let toastNode = document.getElementById(TOAST_ID);
        if (!toastNode) {
            toastNode = document.createElement('div');
            toastNode.id = TOAST_ID;
            document.body.appendChild(toastNode);
        }

        toastNode.textContent = message;
        toastNode.classList.add('tm-show');
        window.clearTimeout(toastNode.__tmTimer);
        toastNode.__tmTimer = window.setTimeout(() => {
            toastNode.classList.remove('tm-show');
        }, 2800);
    }

    function isVisibleRect(rect) {
        return (
            rect.width >= MIN_MEDIA_SIZE &&
            rect.height >= MIN_MEDIA_SIZE &&
            rect.bottom > 0 &&
            rect.right > 0 &&
            rect.top < window.innerHeight &&
            rect.left < window.innerWidth
        );
    }

    function getCssBackgroundImageUrl(element) {
        if (!element || element.nodeType !== Node.ELEMENT_NODE) return null;

        const bg = window.getComputedStyle(element).backgroundImage || '';
        const match = bg.match(/url\((["']?)(.*?)\1\)/i);
        return match ? normalizeUrl(match[2]) : null;
    }

    function visibleMediaCount(node) {
        return Array.from(node.querySelectorAll?.('img, video') || [])
            .filter((media) => isVisibleRect(media.getBoundingClientRect()))
            .length;
    }

    function isLikelyPostImage(img) {
        const rect = img.getBoundingClientRect();
        const src = img.currentSrc || img.src || '';
        const alt = img.getAttribute('alt') || '';

        if (!src || src.startsWith('data:') || src.startsWith('blob:')) return false;
        if (!isVisibleRect(rect)) return false;
        if (/profile_pic|s150x150|s320x320|emoji|sprite|static|favicon/i.test(src)) return false;
        if (/avatar|profile picture/i.test(alt)) return false;

        return Boolean(resolveImageUrl(img));
    }

    function isLikelyDetailPostImage(img) {
        const src = img.currentSrc || img.src || img.getAttribute('src') || '';
        const alt = img.getAttribute('alt') || '';
        const width = Number(img.getAttribute('width')) || img.naturalWidth || img.getBoundingClientRect().width;
        const height = Number(img.getAttribute('height')) || img.naturalHeight || img.getBoundingClientRect().height;

        if (!src || src.startsWith('data:') || src.startsWith('blob:')) return false;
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
            video.getAttribute('src')
        ];

        video.querySelectorAll('source[src]').forEach((source) => {
            urls.push(source.src, source.getAttribute('src'));
        });

        const postContext = findPostContext(contextElement || video);
        const boundUrl = selectPostBoundVideoUrl({
            directUrls: urls,
            postId: postContext?.postId,
            videoUrlsByPostId: state.videoUrlsByPostId
        });
        if (boundUrl) return boundUrl;

        // Logged-in Threads plays through blob: URLs, and the same video can be
        // cached under several signed CDN URLs. Fall back to the structured
        // post record: a lone video, or the slot whose poster matches.
        const structuredVideos = getStructuredPostVideos(postContext?.postId);
        if (structuredVideos.length === 1) return structuredVideos[0].url;
        if (structuredVideos.length === 0) return null;
        const posterUrls = [
            video.poster,
            contextElement?.tagName === 'IMG' ? resolveImageUrl(contextElement) : null,
            ...findOverlappingPosterUrls(video)
        ].filter(Boolean);
        const posterMatches = structuredVideos.filter((item) => item.previewUrl &&
            posterUrls.some((poster) => areMediaUrlsEquivalent(poster, item.previewUrl)));
        if (posterMatches.length === 1) return posterMatches[0].url;
        if (posterMatches.length > 1) return null;
        return pickViewerSlotVideoUrl(video, postContext?.postId);
    }

    // In a page carousel Threads keeps each slot's poster image mounted
    // underneath its blob: player, as many wrappers away as its layout needs.
    // Climb to the nearest wrapper holding an image that covers the player,
    // but never past the player's own post or viewer: an image beside the
    // player, or one from another post or the page behind a viewer, never
    // identifies it.
    function findOverlappingPosterUrls(video) {
        const videoRect = video.getBoundingClientRect?.();
        if (!videoRect) return [];
        let node = video.parentElement;
        for (let depth = 0; node && depth < MAX_POST_CONTEXT_ANCESTORS; depth += 1, node = node.parentElement) {
            const covering = Array.from(node.querySelectorAll?.('img') || [])
                .filter((img) => rectsOverlap(img.getBoundingClientRect(), videoRect))
                .map((img) => resolveImageUrl(img))
                .filter(Boolean);
            if (covering.length) return covering;
            if (node.matches?.(`${POST_BOUNDARY_SELECTOR},dialog,[role="dialog"]`)) break;
        }
        return [];
    }

    // The fullscreen viewer mounts every carousel slide side by side and gives
    // players no poster. Map by slide position, but only when the slides match
    // the structured record slot for slot; any disagreement means "unknown".
    function pickViewerSlotVideoUrl(video, postId) {
        const identity = postId && postId !== 'unknown' ? normalizePostIdentity(postId) : null;
        if (!identity || !parseMediaViewerPostInfo(location.href)) return null;
        let viewer = null;
        for (let node = video.closest?.('dialog,[role="dialog"]'); node;
            node = node.parentElement?.closest?.('dialog,[role="dialog"]')) {
            viewer = node;
        }
        if (!viewer) return null;

        const slots = state.structuredMediaItemsByPostId.get(identity) || [];
        const slides = Array.from(viewer.querySelectorAll?.('img, video') || [])
            .map((element) => ({ element, rect: element.getBoundingClientRect() }))
            .filter(({ rect }) => rect.width >= MIN_MEDIA_SIZE && rect.height >= MIN_MEDIA_SIZE)
            .sort((first, second) => first.rect.left - second.rect.left);
        if (slots.length < 2 || slides.length !== slots.length) return null;
        const aligned = slides.every(({ element }, index) =>
            (element.tagName === 'VIDEO') === (slots[index].type === 'video') &&
            (element.tagName === 'VIDEO' ||
                areMediaUrlsEquivalent(resolveImageUrl(element), slots[index].url)));
        if (!aligned) return null;
        const slot = slots[slides.findIndex(({ element }) => element === video)];
        return slot?.type === 'video' && validateMediaUrl(slot.url, 'video').ok ? slot.url : null;
    }

    function getStructuredPostVideos(postId) {
        const identity = postId && postId !== 'unknown' ? normalizePostIdentity(postId) : null;
        if (!identity) return [];
        return (state.structuredMediaItemsByPostId.get(identity) || [])
            .filter((item) => item.type === 'video' && validateMediaUrl(item.url, 'video').ok);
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
        return links
            .map((link) => {
                const info = parsePostInfoFromUrl(link.href);
                return info && !isMediaCreditLink(link) ? info : null;
            })
            .find(Boolean) || null;
    }

    // Threads overlays a credit on media reused from another post (such as
    // the source author's name on a shared video). It links to that source
    // post, so it never identifies the post or block that displays it.
    // Each check reads layout, and post identity asks it for every post link
    // many times in one refresh, so an answer is reused within one refresh
    // pass and for at most a second outside one. It is never kept for good: a
    // link may overlap media only while the page is still laying out.
    // Anchor slots whose placement is final: a share slot, or a repost or
    // reply slot of a post with no share icon. Tools placed while a share
    // icon could not be read yet are re-checked every pass and move to share
    // once it can be read.
    const settledAnchorSlots = new WeakSet();
    const MEDIA_CREDIT_CACHE_MS = 1000;
    const mediaCreditCache = new WeakMap();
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
        if (link.querySelector?.('time')) return false;
        const linkRect = link.getBoundingClientRect?.();
        if (!linkRect || !(linkRect.width > 0) || !(linkRect.height > 0)) return false;
        const linkRight = linkRect.left + linkRect.width;
        const linkBottom = linkRect.top + linkRect.height;
        let node = link.parentElement;
        for (let depth = 0; node && depth < 6; depth += 1, node = node.parentElement) {
            const overlapsMedia = Array.from(node.querySelectorAll?.('video, img') || []).some((media) => {
                if (link.contains?.(media)) return false;
                const rect = media.getBoundingClientRect?.();
                return Boolean(rect) && rect.width >= MIN_MEDIA_SIZE && rect.height >= MIN_MEDIA_SIZE &&
                    linkRect.left >= rect.left - 1 && linkRight <= rect.left + rect.width + 1 &&
                    linkRect.top >= rect.top - 1 && linkBottom <= rect.top + rect.height + 1;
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
        const pressableRoot = element?.closest?.('[data-pressable-container]');
        return Boolean(
            pressableRoot &&
            pressableRoot !== root &&
            root?.contains?.(pressableRoot) &&
            hasPostBoundaryCues(pressableRoot)
        );
    }

    function findBestPostInfoInNode(node, element, excludeNestedPostBlocks = false) {
        if (node.matches?.('a[href*="/post/"]')) {
            const ownMatch = parsePostInfoFromUrl(node.href);
            if (ownMatch) return ownMatch;
        }

        const links = Array.from(node.querySelectorAll?.('a[href*="/post/"]') || [])
            .filter((link) => !excludeNestedPostBlocks || !isInsideNestedPostBlock(link, node))
            .filter((link) => {
                const boundarySelector = 'article,[role=article],[data-pressable-container]';
                const elementBoundary = element?.closest?.(boundarySelector) || null;
                const linkBoundary = link.closest?.(boundarySelector) || null;
                if (!elementBoundary || !node.contains?.(elementBoundary)) {
                    return !linkBoundary || linkBoundary === node;
                }
                return !linkBoundary || linkBoundary === elementBoundary;
            });
        const sourceRect = element.getBoundingClientRect();
        const candidates = links
            .map((link) => ({ link, info: parsePostInfoFromUrl(link.href) }))
            .filter((item) => item.info && !isMediaCreditLink(item.link))
            .map((item) => ({
                ...item,
                score: item.link.contains(element)
                    ? -1
                    : rectCenterDistanceScore(sourceRect, item.link.getBoundingClientRect())
            }))
            .sort((a, b) => a.score - b.score);

        return candidates[0]?.info || null;
    }

    function isModalControlIntent(eventTarget, modalControls, intent) {
        return eventTarget === modalControls?.[intent];
    }

    function findPostTimeInNode(node) {
        const timeNode = node.matches?.('time[datetime]')
            ? node
            : node.querySelector?.('time[datetime]');

        const datetime = timeNode?.getAttribute?.('datetime');
        if (!datetime) return null;

        const date = new Date(datetime);
        return Number.isNaN(date.getTime()) ? null : date;
    }

    function findBestPostTimeInNode(node, element) {
        const timeNodes = [
            ...(node.matches?.('time[datetime]') ? [node] : []),
            ...Array.from(node.querySelectorAll?.('time[datetime]') || [])
        ];

        const sourceRect = element.getBoundingClientRect();
        const best = timeNodes
            .map((timeNode) => {
                const datetime = timeNode.getAttribute('datetime');
                const date = datetime ? new Date(datetime) : null;

                return {
                    date,
                    score: rectCenterDistanceScore(sourceRect, timeNode.getBoundingClientRect())
                };
            })
            .filter((item) => item.date && !Number.isNaN(item.date.getTime()))
            .sort((a, b) => a.score - b.score)[0];

        return best?.date || null;
    }

    function getOwnedDetailPostFallback(element, detailRoot, pageInfo) {
        if (!pageInfo?.postId || !detailRoot) return null;
        return isMediaOwnedByPost(element, detailRoot, pageInfo.postId) ? pageInfo : null;
    }

    function acceptPostContextCandidate(
        info,
        pageInfo,
        element,
        detailRoot,
        crossedUnresolvedPostBoundary = false
    ) {
        if (!info) return null;
        if (crossedUnresolvedPostBoundary) return null;
        if (
            pageInfo?.postId &&
            info.postId === pageInfo.postId &&
            !getOwnedDetailPostFallback(element, detailRoot, pageInfo)
        ) return null;
        return info;
    }

    // The fullscreen viewer renders in a dialog outside every post block, with
    // no post link of its own; its route names the post it belongs to.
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
            author: 'unknown',
            postId: 'unknown',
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
        return String(next).padStart(2, '0');
    }

    function formatSlotSequence(position) {
        const value = Number(position);
        return Number.isInteger(value) && value > 0 && value < 1000 ? String(value).padStart(2, '0') : '';
    }

    function getStructuredPostSlots(postInfo) {
        const identity = postInfo?.postId && postInfo.postId !== 'unknown'
            ? normalizePostIdentity(postInfo.postId)
            : null;
        return identity ? (state.structuredMediaItemsByPostId.get(identity) || []) : [];
    }

    // A file is numbered by its carousel position when the post's structured
    // data places the media in exactly one slot. With no structured data, or
    // the same media in several slots, the position is unknown.
    function findStructuredSlotPosition(slots, item) {
        if (!item?.url) return 0;
        const positions = [];
        slots.forEach((slot, index) => {
            if (slot.type === item.type && areMediaUrlsEquivalent(slot.url, item.url)) positions.push(index + 1);
        });
        return positions.length === 1 ? positions[0] : 0;
    }

    // Carousel position first. Otherwise the per-post download counter, which
    // counts on from the post's last slot so it never repeats a position.
    function getDownloadSequence(item, postInfo) {
        const slots = getStructuredPostSlots(postInfo);
        return formatSlotSequence(item.slotPosition) ||
            formatSlotSequence(findStructuredSlotPosition(slots, item)) ||
            nextPostSequence(postInfo, slots.length);
    }

    function buildFilename(item, contentType) {
        const postInfo = item.postInfo || (item.element ? findPostContext(item.element) : (getCurrentDetailPostInfo() || { author: 'unknown', postId: 'unknown', createdAt: null }));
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

        const activationState = userActivation === undefined
            ? (typeof navigator !== 'undefined' ? navigator.userActivation : null)
            : userActivation;
        if (!activationState || activationState.isActive === true) return true;

        return event.type === 'click' && Number(event.detail) === 0;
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
        if (!token || typeof token !== 'object' || !trustedActivationTokens.has(token)) return false;
        // A batch the person started keeps its authorization until it ends,
        // across page changes and however long its files take.
        if (Object.hasOwn(token, 'batch')) {
            return !stopped && !token.batch.cancelled && state.batches.has(token.batch);
        }
        if (now - token.createdAt > USER_ACTIVATION_TOKEN_MAX_AGE_MS) return false;
        return token.routeKey === getMediaRouteKey();
    }

    async function copyText(text, activationToken, successMessage) {
        if (stopped || !isValidUserActivationToken(activationToken)) return false;

        const canNotify = () => !stopped && isValidUserActivationToken(activationToken);
        try {
            if (await platform.writeClipboard(text) === false) throw new Error('clipboard_write_failed');
        } catch {
            if (canNotify()) toast(message('copyFailed'));
            return false;
        }
        if (!canNotify()) return false;
        if (successMessage) toast(message(successMessage));
        return true;
    }

    function buildCleanThreadsPostUrl(postInfo) {
        if (!postInfo?.author || !postInfo?.postId) return '';

        return `https://www.threads.com/@${postInfo.author}/post/${postInfo.postId}`;
    }

    // The post a tool's block names with its own time link, read when the
    // tool is used, so a copied link or caption is the same post the tool
    // sits in. A block that is not a post block falls back to its nearest
    // permalink outside nested blocks.
    function getPostInfoForBlock(root, element) {
        if (!root) return null;
        return getOwnPostInfo(root) || findBestPostInfoInNode(root, element || root, true);
    }

    function copyPostBlockText(root, actionBar, activationToken) {
        if (!isCopyPostTextEnabled() || !isValidUserActivationToken(activationToken)) return false;
        // A notification's post link holds just its caption; the rest of the
        // block quotes the post it answers.
        const unlinked = getUnlinkedTimePost(root);
        const shownText = unlinked
            ? String(unlinked.link.innerText || unlinked.link.textContent || '').trim()
            : extractPostBlockText(root, actionBar);
        const postInfo = getPostInfoForBlock(root, actionBar);
        const caption = postInfo?.postId ? state.captionsByPostId.get(normalizePostIdentity(postInfo.postId)) : '';
        const text = preferAuthoredCaption(shownText, caption) || (unlinked ? String(caption || '').trim() : '');
        if (!text) {
            toast(message('postTextNotFound'));
            return false;
        }

        return copyText(text, activationToken, 'postTextCopied');
    }

    function copyPostBlockCleanLink(root, shareButton, activationToken) {
        if (!isCopyOriginalLinkEnabled() || !isValidUserActivationToken(activationToken)) return false;
        const postInfo = root ? getPostInfoForBlock(root, shareButton) : getPickerPostInfo();
        const cleanUrl = buildCleanThreadsPostUrl(postInfo || getPickerPostInfo());
        if (!cleanUrl) {
            toast(message('postLinkNotFound'));
            return false;
        }

        return copyText(cleanUrl, activationToken, 'cleanLinkCopied');
    }

    function getDownloadErrorText(error) {
        if (typeof error === 'string') return error.toLowerCase();
        return [error?.error, error?.code, error?.name, error?.message, error?.details]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
    }

    // The extension itself withdrew the download: its consent was revoked, or
    // the worker released the record. Nothing failed for the person, so this
    // ends quietly instead of warning or showing a failure.
    function isWithdrawnDownloadError(error) {
        return /^(?:download_not_owned|permission_revoked)$/.test(String(error?.code || ''));
    }

    function isSecurityDownloadError(error) {
        return /(?:not[_\s-]?whitelisted|not[_\s-]?permitted|forbidden|unauthori[sz]ed|permission|security|whitelist)/i
            .test(getDownloadErrorText(error));
    }

    function isTransientDownloadError(error) {
        if (isSecurityDownloadError(error)) return false;
        return /(?:timeout|network|connection|not[_\s-]?succeeded|server|temporar|download[_\s-]?failed)/i
            .test(getDownloadErrorText(error));
    }

    function triggerBlobDownload(blob, filename) {
        const blobUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1200);
    }

    function downloadViaBlob(item, filename, activationToken, options = {}) {
        if (stopped || state.lifecycleController.signal.aborted) {
            return Promise.reject(new Error('runtime_stopped'));
        }
        if (!isValidUserActivationToken(activationToken)) {
            return Promise.reject(new Error('trusted_user_activation_required'));
        }

        const expectedType = item?.type === 'image' || item?.type === 'video' ? item.type : null;
        const validated = validateMediaUrl(item?.url, expectedType);
        if (!validated.ok) return Promise.reject(new Error(`unsafe_media_url:${validated.reason}`));
        if (typeof platform.requestMedia !== 'function') {
            return Promise.reject(new Error('media_request_unsupported'));
        }

        const watchdogMs = Math.max(1, Number(options.watchdogMs) || BLOB_DOWNLOAD_WATCHDOG_MS);
        const timeoutMs = Math.max(watchdogMs, Number(options.timeoutMs) || DOWNLOAD_TIMEOUT_MS);
        const saveBlob = typeof options.saveBlob === 'function' ? options.saveBlob : triggerBlobDownload;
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
                    options.signal.removeEventListener?.('abort', signalAbortHandler);
                }
                if (lifecycleAbortHandler) {
                    state.lifecycleController.signal.removeEventListener?.('abort', lifecycleAbortHandler);
                }
                if (error) reject(error);
                else resolve(value);
            };

            const abortRequest = (reason) => {
                try {
                    requestHandle?.abort?.();
                } catch (error) {
                    warn('Media request abort failed', error);
                }
                settle(reason instanceof Error ? reason : new Error(String(reason || 'download aborted')));
            };

            const armWatchdog = () => {
                if (settled) return;
                if (watchdogTimer) clearTimer(watchdogTimer);
                watchdogTimer = setTimer(() => {
                    abortRequest(new Error('XHR download watchdog timeout'));
                }, watchdogMs);
            };

            signalAbortHandler = () => abortRequest(new Error('download aborted'));
            lifecycleAbortHandler = () => abortRequest(new Error('runtime stopped'));
            if (options.signal?.aborted || state.lifecycleController.signal.aborted) {
                settle(new Error('download aborted'));
                return;
            }
            options.signal?.addEventListener?.('abort', signalAbortHandler, { once: true });
            state.lifecycleController.signal.addEventListener?.('abort', lifecycleAbortHandler, { once: true });

            const requestDetails = {
                method: 'GET',
                url: validated.url,
                responseType: 'blob',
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
                        getHeaderValue(response.responseHeaders, 'content-type')
                    ]
                        .map((value) => String(value || '').split(';', 1)[0].trim().toLowerCase())
                        .filter(Boolean);
                    if (declaredMediaMimes.length === 0) {
                        settle(new Error('unexpected_media_mime:missing'));
                        return;
                    }
                    const unexpectedMime = declaredMediaMimes.find((mime) =>
                        mime !== 'application/octet-stream' && !mime.startsWith(`${validated.type}/`)
                    );
                    if (unexpectedMime) {
                        settle(new Error(`unexpected_media_mime:${unexpectedMime}`));
                        return;
                    }
                    const blobType = declaredMediaMimes.find((mime) => mime.startsWith(`${validated.type}/`)) ||
                        declaredMediaMimes[0];

                    const finalName = filename || buildFilename({ ...item, url: finalValidation.url }, blobType);
                    if (settled || stopped || state.lifecycleController.signal.aborted) return;
                    try {
                        saveBlob(response.response, finalName);
                        settle(null, finalName);
                    } catch (error) {
                        settle(error);
                    }
                },
                onerror: (error) => settle(error instanceof Error ? error : new Error(getDownloadErrorText(error) || 'XHR download failed')),
                ontimeout: () => settle(new Error('XHR download timeout')),
                onprogress: () => armWatchdog(),
                onabort: () => settle(new Error('XHR download aborted'))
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

        const expectedType = item?.type === 'image' || item?.type === 'video' ? item.type : null;
        const validated = validateMediaUrl(item?.url, expectedType);
        if (!validated.ok) {
            warn('unsafe media URL rejected', validated.reason);
            return Promise.resolve(false);
        }

        const safeItem = { ...item, type: validated.type, url: validated.url };
        const postInfo = safeItem.postInfo || ((safeItem.contextElement || safeItem.element)
            ? findPostContext(safeItem.contextElement || safeItem.element)
            : (getCurrentDetailPostInfo() || { author: 'unknown', postId: 'unknown', postUrl: location.href, createdAt: null }));
        const sequence = getDownloadSequence(safeItem, postInfo);
        const filename = buildFilename({ ...safeItem, postInfo, sequence });
        const timeoutMs = Math.max(1, Number(options.timeoutMs) || DOWNLOAD_TIMEOUT_MS);
        const watchdogMs = Math.max(timeoutMs, Number(options.watchdogMs) || DOWNLOAD_WATCHDOG_MS);
        const blobWatchdogMs = Math.max(watchdogMs, Number(options.blobWatchdogMs) || BLOB_DOWNLOAD_WATCHDOG_MS);
        const overallWatchdogMs = Math.max(watchdogMs, Number(options.overallWatchdogMs) || (watchdogMs * 2 + 5000));
        const fallbackOverallWatchdogMs = Math.max(overallWatchdogMs, blobWatchdogMs + 5000);
        const setTimer = options.setTimeoutFn || setTimeout;
        const clearTimer = options.clearTimeoutFn || clearTimeout;
        const fallbackController = typeof AbortController === 'function' ? new AbortController() : null;

        toast(message('downloadRequested', { filename }));

        return new Promise((resolve) => {
            let settled = false;
            let fallbackStarted = false;
            let downloadHandle = null;
            let watchdogTriggered = false;
            let gmWatchdogTimer = null;
            let overallWatchdogTimer = null;
            const stopDownload = () => {
                // Settle first: some managers synchronously call onerror from abort().
                finish(false);
                try { downloadHandle?.abort?.(); } catch { /* Best-effort cancellation. */ }
                fallbackController?.abort();
            };

            const finish = (success) => {
                if (settled) return;
                settled = true;
                if (gmWatchdogTimer) clearTimer(gmWatchdogTimer);
                if (overallWatchdogTimer) clearTimer(overallWatchdogTimer);
                if (!success) fallbackController?.abort();
                state.lifecycleController.signal.removeEventListener?.('abort', stopDownload);
                options.signal?.removeEventListener?.('abort', stopDownload);
                resolve(Boolean(success));
            };

            state.lifecycleController.signal.addEventListener?.('abort', stopDownload, { once: true });
            options.signal?.addEventListener?.('abort', stopDownload, { once: true });

            const failWithoutFallback = (error) => {
                warn('download rejected without blob fallback', error);
                toast(message('downloadFailed'));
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
                warn('Direct download failed, trying anonymous blob fallback', error);
                downloadViaBlob(safeItem, filename, activationToken, {
                    ...options,
                    timeoutMs,
                    watchdogMs: blobWatchdogMs,
                    signal: fallbackController?.signal
                }).then((finalName) => {
                    if (settled) return;
                    options.onOutcome?.({ completion: 'started' });
                    toast(message('downloadStarted', { filename: finalName }));
                    finish(true);
                }).catch((blobError) => {
                    if (settled) return;
                    warn('fallback download failed', blobError);
                    toast(message('downloadFailed'));
                    finish(false);
                });
            };

            const armGmIdleWatchdog = () => {
                if (settled || fallbackStarted) return;
                // Chrome owns transfer timing (including pauses/background tabs).
                // Its adapter reports terminal status; manager watchdogs apply to GM only.
                if (platform.tracksDownloadCompletion === true) return;
                if (gmWatchdogTimer) clearTimer(gmWatchdogTimer);
                if (overallWatchdogTimer) clearTimer(overallWatchdogTimer);
                overallWatchdogTimer = setTimer(() => {
                    watchdogTriggered = true;
                    try {
                        downloadHandle?.abort?.();
                    } catch (error) {
                        warn('Direct download abort failed', error);
                    }
                    fallbackController?.abort();
                    finish(false);
                }, overallWatchdogMs);
                gmWatchdogTimer = setTimer(() => {
                    watchdogTriggered = true;
                    try {
                        downloadHandle?.abort?.();
                    } catch (error) {
                        warn('Direct download abort failed', error);
                    }
                    tryBlobFallback(new Error('direct_download_watchdog_timeout'), true);
                }, watchdogMs);
            };

            if (typeof platform.downloadMedia !== 'function') {
                tryBlobFallback(new Error('direct_download_unsupported'), true);
                return;
            }

            const details = {
                url: safeItem.url,
                name: filename,
                saveAs: false,
                onload: () => {
                    if (fallbackStarted || settled) return;
                    options.onOutcome?.({ completion: 'completed' });
                    toast(message('downloadCompleted', { filename }));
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
                    tryBlobFallback(error || new Error('direct_download_timeout'), true);
                },
                onprogress: () => {
                    armGmIdleWatchdog();
                },
                onabort: (error) => {
                    if (!watchdogTriggered && !fallbackStarted && !settled) {
                        failWithoutFallback(error || new Error('direct_download_aborted'));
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

        if (element?.tagName === 'IMG') {
            const video = findAssociatedVideoForImage(element);
            if (video) {
                const videoUrl = resolveVideoUrl(video, element);
                return videoUrl ? { type: 'video', url: videoUrl, element: video, contextElement: element } : null;
            }

            if (isLikelyVideoThumbnail(element)) {
                const postContext = findPostContext(element);
                const mappedPostUrl = pickMappedVideoUrlForThumbnail(element, postContext);
                return mappedPostUrl ? { type: 'video', url: mappedPostUrl, element, contextElement: element } : null;
            }

            const url = resolveImageUrl(element);
            return url ? { type: 'image', url, element } : null;
        }

        if (element?.tagName === 'VIDEO') {
            const url = resolveVideoUrl(element);
            return url ? { type: 'video', url, element } : null;
        }

        const containedMedia = Array.from(element?.querySelectorAll?.('img, video') || [])
            .filter(isDownloadableHoverMedia)
            .map((media) => ({ media, rect: media.getBoundingClientRect() }))
            .sort((a, b) => (a.rect.width * a.rect.height) - (b.rect.width * b.rect.height))[0]?.media;
        if (containedMedia) return mediaItemFromElement(containedMedia);

        const postContext = element ? findPostContext(element) : null;
        const mappedVideoUrl = postContext ? pickMappedVideoUrlForSurface(element, postContext) : null;
        if (mappedVideoUrl) {
            return { type: 'video', url: mappedVideoUrl, element, contextElement: element };
        }

        const bgUrl = getCssBackgroundImageUrl(element);
        if (bgUrl && isImageUrl(bgUrl) && !isLikelyVideoSurface(element)) {
            return { type: 'image', url: bgUrl, element };
        }

        return null;
    }

    function getAssociatedVideoElement(element) {
        if (element?.tagName === 'VIDEO') return element;
        if (element?.tagName !== 'IMG') return null;

        const directVideo = findAssociatedVideoForImage(element);
        if (directVideo) return directVideo;

        const postRoot = findPostRoot(element);
        const imgRect = element.getBoundingClientRect();
        return Array.from(postRoot.querySelectorAll?.('video') || [])
            .filter(isLikelyPostVideo)
            .find((video) => rectsOverlap(imgRect, video.getBoundingClientRect())) || null;
    }

    async function nudgeVideoLoading(element) {
        if (stopped) return;
        const video = getAssociatedVideoElement(element);
        if (!video) return;

        try {
            video.preload = 'auto';
            video.load?.();
        } catch (error) {
            // Ignore media state errors from Threads' player.
        }

        try {
            const playPromise = video.play?.();
            if (playPromise?.catch) {
                await playPromise.catch(() => { });
            }
        } catch (error) {
            // Autoplay can be blocked; network hooks may still capture URLs.
        }
    }

    function hasStructuredPostMedia(postId) {
        const identity = postId && postId !== 'unknown' ? normalizePostIdentity(postId) : null;
        return Boolean(identity) && (state.structuredMediaItemsByPostId.get(identity) || []).length > 0;
    }

    // Last resort when a user asks for media the passive caches do not hold:
    // re-request that post's own permalink and read its inert inline JSON.
    // Logged-in video plays from blob: URLs, so nothing the user does on the
    // page (including playing the video) would otherwise surface the URL.
    // One request per post per cooldown, only after a user action.
    function refetchPostMedia(postInfo) {
        const postId = normalizePostIdentity(postInfo?.postId);
        const fetchPage = window?.fetch;
        if (stopped || !postId || postId === 'unknown' || typeof fetchPage !== 'function' ||
            isSensitiveThreadsRoute(location.href)) return Promise.resolve(false);
        const url = buildPostRefetchUrl(postInfo, location.href);
        if (!url) return Promise.resolve(false);

        const now = Date.now();
        const previous = state.postRefetches.get(postId);
        if (previous?.promise) return previous.promise;
        if (previous && now - previous.finishedAt < POST_REFETCH_COOLDOWN_MS) return Promise.resolve(false);

        const controller = new AbortController();
        const lifecycleSignal = state.lifecycleController.signal;
        const abort = () => controller.abort();
        lifecycleSignal.addEventListener?.('abort', abort, { once: true });
        const timer = window.setTimeout(abort, POST_REFETCH_TIMEOUT_MS);
        const promise = (async () => {
            try {
                state.diagnostics.postRefetches = (state.diagnostics.postRefetches || 0) + 1;
                const response = await fetchPage.call(window, url, {
                    method: 'GET',
                    credentials: 'include',
                    // Without a document-style Accept header Threads answers
                    // with a shell page that omits the post data.
                    headers: { accept: 'text/html,application/xhtml+xml' },
                    signal: controller.signal
                });
                if (stopped || !response?.ok) return false;
                if (response.url && parsePostInfoFromUrl(response.url, location.href)?.postId !== postId) return false;
                const contentType = String(response.headers?.get?.('content-type') || '')
                    .split(';', 1)[0].trim().toLowerCase();
                if (contentType !== 'text/html') return false;
                const html = await response.text();
                if (stopped || controller.signal.aborted || html.length > POST_REFETCH_MAX_CHARS ||
                    isSensitiveThreadsRoute(location.href)) return false;
                extractInlineJsonScriptTexts(html, { maxScriptLength: NETWORK_RESPONSE_MAX_BYTES })
                    .filter((text) => /video_versions|image_versions|carousel_media/.test(text))
                    .forEach((text) => extractVideoUrlsFromText(text));
                return hasStructuredPostMedia(postId);
            } catch (error) {
                return false;
            } finally {
                window.clearTimeout(timer);
                lifecycleSignal.removeEventListener?.('abort', abort);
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

        const mayBeVideo =
            element?.tagName === 'VIDEO' ||
            (element?.tagName === 'IMG' && isLikelyVideoThumbnail(element));

        if (!mayBeVideo) return null;

        toast(message('resolvingVideoUrl'));
        const postContext = findPostContext(element);
        if (await refetchPostMedia(postContext)) {
            if (stopped) return null;
            item = mediaItemFromElement(element);
            if (item) return item;
        }
        if (stopped) return null;

        // Reloading a blob:-backed player cannot reveal a file URL and would
        // only interrupt playback; the nudge is for direct-src players.
        const associatedVideo = getAssociatedVideoElement(element);
        const playerSrc = associatedVideo?.currentSrc || associatedVideo?.src || '';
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
        if (typeof event.stopImmediatePropagation === 'function') {
            event.stopImmediatePropagation();
        }
    }

    async function activateButton(button, activationToken, options = {}) {
        if (stopped || !isPerMediaDownloadEnabled() || !isValidUserActivationToken(activationToken)) return false;
        if (button.dataset.tmBusy === '1') return false;

        const element = options.element || state.elementByButton.get(button);
        if (button === state.hoverButton && !getHoverButtonPosition(element)) {
            hideHoverButton();
            return false;
        }
        const resolveMediaItem = options.resolveMediaItem || mediaItemFromElementWithRetry;
        const startDownload = options.downloadItemFn || downloadItem;
        const setTimer = options.setTimeoutFn || ((callback, delayMs) => window.setTimeout(callback, delayMs));
        const downloads = getButtonDownloads(button);
        if (element && downloads.some((download) => download.element === element)) {
            toast(message('downloadAlreadyRunning'));
            return false;
        }
        button.dataset.tmBusy = '1';

        const item = element ? await resolveMediaItem(element) : null;
        if (stopped || !isPerMediaDownloadEnabled()) {
            button.dataset.tmBusy = '0';
            return false;
        }

        if (!item) {
            toast(message('videoUrlNotFound'));
            setTimer(() => {
                button.dataset.tmBusy = '0';
            }, 700);
            return false;
        }

        // The button only waits until the download has been requested: the
        // file itself saves in the background, so another media can start
        // right away. The same media (by element or by file) is refused until
        // its own download settles, so a double click never saves it twice.
        if (downloads.some((download) => areMediaUrlsEquivalent(download.url, item.url))) {
            toast(message('downloadAlreadyRunning'));
            button.dataset.tmBusy = '0';
            return false;
        }
        const download = { element, url: item.url };
        downloads.push(download);
        setTimer(() => {
            button.dataset.tmBusy = '0';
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
        const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
        const pathButton = path.find((node) => node?.classList?.contains?.(BUTTON_CLASS));
        if (pathButton) return pathButton;

        return event.target?.closest?.(`.${BUTTON_CLASS}`) || null;
    }

    function handleGlobalButtonEvent(event) {
        const button = findButtonFromEvent(event);
        if (!button) return;

        blockEvent(event);

        if (event.type === 'click') {
            const activationToken = createUserActivationToken(event);
            if (activationToken) activateButton(button, activationToken);
        }
    }

    function bindGlobalButtonEvents() {
        [
            'pointerdown',
            'pointerup',
            'mousedown',
            'mouseup',
            'touchstart',
            'touchend',
            'click',
            'dblclick'
        ].forEach((eventName) => {
            listen(window, eventName, handleGlobalButtonEvent, true);
            listen(document, eventName, handleGlobalButtonEvent, true);
        });
    }

    function findMediaContainer(element) {
        const base = element.closest?.('picture') || element;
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
        if (computedPosition === 'static') {
            container.style.position = 'relative';
        }
    }

    function isVideoTargetElement(element) {
        if (element?.tagName === 'VIDEO') return true;
        if (element?.tagName === 'IMG') {
            return Boolean(findAssociatedVideoForImage(element)) || isLikelyVideoThumbnail(element);
        }

        return false;
    }

    function ensureHoverButton() {
        if (!isPerMediaDownloadEnabled()) return null;
        if (state.hoverButton) return state.hoverButton;

        const button = document.createElement('button');
        button.type = 'button';
        button.className = BUTTON_CLASS;
        button.innerHTML = `
            <svg aria-hidden="true" viewBox="0 0 24 24">
                <path d="M12 4v12M8 12l4 4 4-4M4 20h16" />
            </svg>
        `;
        button.title = message('downloadMedia');
        button.setAttribute('aria-label', message('downloadMedia'));
        button.dataset.tmHidden = '1';
        button.addEventListener('click', handleButtonClick, true);
        button.addEventListener('mousedown', stopButtonEvent, true);
        button.addEventListener('pointerdown', stopButtonEvent, true);
        button.addEventListener('mouseenter', () => window.clearTimeout(state.hideTimer), true);
        button.addEventListener('mouseleave', scheduleHideHoverButton, true);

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
        button.dataset.tmHidden = '0';
        button.dataset.tmKind = isVideoTargetElement(element) ? 'video' : 'photo';
    }

    function hideHoverButton() {
        const button = state.hoverButton;
        if (!button) {
            state.hoverElement = null;
            return;
        }

        if (button.dataset.tmHidden === '1' && !state.hoverElement) return;

        state.hoverElement = null;
        button.dataset.tmHidden = '1';
        button.style.left = '';
        button.style.top = '';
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
        state.elementByButton = new WeakMap();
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
        // Expanded media owns a separate surface. Background column ancestors
        // and full-screen backdrop siblings must not become its title bounds.
        const viewer = element.closest?.('dialog,[role="dialog"]');
        // Keep the original floating control, bounded by the main content area
        // and its scroll containers. Media overlays do not change eligibility.
        let clipLeft = 8;
        let clipTop = 8;
        let clipRight = window.innerWidth - 8;
        let clipBottom = window.innerHeight - 8;
        const headers = [];
        for (let parent = element.parentElement; parent && (!viewer || parent !== viewer.parentElement); parent = parent.parentElement) {
            // Root overflow belongs to the viewport, whose bounds are already
            // included above. Its document-scrolled rect is not a scrollport.
            if (parent === document.documentElement) continue;
            const style = window.getComputedStyle(parent);
            if (parent === document.body) {
                const rootStyle = window.getComputedStyle(document.documentElement);
                if (rootStyle.overflowX === 'visible' && rootStyle.overflowY === 'visible') continue;
            }
            if (style.display === 'inline' || style.display === 'contents') continue;
            // Threads' column body scrolls with the document underneath a
            // sticky sibling title row; the body's own rect does not exclude it.
            const header = parent === viewer ? null : parent.previousElementSibling;
            if (header && /^(sticky|fixed)$/.test(window.getComputedStyle(header).position)) {
                headers.push(header.getBoundingClientRect());
            }
            // Limit the content area and real scrollports, not every media
            // wrapper with overflow:hidden (which may not clip positioned media).
            const isMain = parent === viewer || parent.matches?.('main,[role="main"]');
            const clipsX = isMain || (/^(auto|scroll)$/.test(style.overflowX) && parent.scrollWidth > parent.clientWidth);
            const clipsY = isMain || (/^(auto|scroll)$/.test(style.overflowY) && parent.scrollHeight > parent.clientHeight);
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
        // Nested scrollports can start below the viewport top. Apply their
        // title rows only after the final scrollport bounds have been resolved.
        for (const headerRect of headers.sort((a, b) => a.top - b.top)) {
            if (headerRect.top <= clipTop && headerRect.bottom > clipTop &&
                headerRect.left <= Math.max(clipLeft, rect.left) &&
                headerRect.right >= Math.min(clipRight, rect.right)) {
                clipTop = headerRect.bottom;
            }
        }
        if (rect.bottom <= clipTop || rect.top >= clipBottom ||
            rect.right <= clipLeft || rect.left >= clipRight ||
            clipRight - clipLeft < 34 || clipBottom - clipTop < 34) return null;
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
        if (element.tagName === 'IMG') return isLikelyPostImage(element);
        if (element.tagName === 'VIDEO') return isLikelyPostVideo(element) && isPlausibleStandaloneVideoAnchor(element);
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

        return hasOverlappingVideoControl(rect, element) ||
            Array.from(element.querySelectorAll?.('video') || []).some(isLikelyPostVideo);
    }

    function isLikelyMediaSurface(element) {
        if (!element || element.nodeType !== Node.ELEMENT_NODE) return false;
        if (element === document.body || element === document.documentElement) return false;
        if (element.classList?.contains?.(BUTTON_CLASS) ||
            element.classList?.contains?.(POST_TOOL_CLASS) ||
            element.classList?.contains?.(COPY_TOOL_CLASS) ||
            element.classList?.contains?.(LINK_TOOL_CLASS)) return false;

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

        return rect.width <= Math.min(window.innerWidth, 920) &&
            rect.height <= Math.min(window.innerHeight, 920);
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

        Array.from(scope.querySelectorAll?.('img, video') || []).forEach(addMedia);
    }

    function findMediaFromPoint(x, y) {
        if (!Number.isFinite(x) || !Number.isFinite(y)) return null;

        if (typeof document.elementsFromPoint !== 'function') {
            const fallbackCandidates = Array.from(document.querySelectorAll('img, video'))
                .filter(isDownloadableHoverMedia)
                .map((element) => ({ element, rect: element.getBoundingClientRect() }))
                .filter((item) => isPlausibleHoverRect(item.rect))
                .filter((item) => rectContainsPoint(item.rect, x, y))
                .sort((a, b) => (a.rect.width * a.rect.height) - (b.rect.width * b.rect.height));

            return fallbackCandidates[0]?.element || null;
        }

        const candidates = [];
        const seen = new Set();
        const pointElements = document.elementsFromPoint(x, y)
            .filter((element) => !element?.classList?.contains?.(BUTTON_CLASS))
            .filter((element) => !element?.classList?.contains?.(POST_TOOL_CLASS))
            .filter((element) => !element?.classList?.contains?.(COPY_TOOL_CLASS))
            .filter((element) => !element?.classList?.contains?.(LINK_TOOL_CLASS))
            .slice(0, 12);

        pointElements.forEach((element) => {
            collectPointMediaCandidates(element, x, y, candidates, seen);

            let node = element.parentElement;
            for (let depth = 0; node && depth < 4; depth += 1, node = node.parentElement) {
                collectPointMediaCandidates(node, x, y, candidates, seen);
            }
        });

        candidates.sort((a, b) => (a.rect.width * a.rect.height) - (b.rect.width * b.rect.height));

        return candidates[0]?.element || null;
    }

    function findMediaFromEvent(event) {
        return findMediaFromPoint(event.clientX, event.clientY);
    }

    function findMediaSurfaceFromEvent(event) {
        const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
        const candidates = path
            .filter((node) => node?.nodeType === Node.ELEMENT_NODE)
            .filter(isLikelyMediaSurface)
            .map((element) => ({ element, rect: element.getBoundingClientRect() }))
            .sort((a, b) => (a.rect.width * a.rect.height) - (b.rect.width * b.rect.height));

        return candidates[0]?.element || null;
    }

    function isPrimaryPointerDown(event) {
        return Boolean(event?.buttons && (event.buttons & 1));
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
            listen(document, 'pointermove', handleMediaPointerMove, true);
            listen(document, 'pointerdown', setPointerDragActive, true);
            listen(document, 'pointerup', clearPointerDragActive, true);
            listen(document, 'pointercancel', clearPointerDragActive, true);
        } else {
            listen(document, 'mousemove', handleMediaPointerMove, true);
            listen(document, 'mousedown', setPointerDragActive, true);
            listen(document, 'mouseup', clearPointerDragActive, true);
        }
        listen(document, 'scroll', refreshButtonsSoon, true);
        listen(window, 'resize', refreshButtonsSoon, true);
    }

    function findAssociatedVideoForImage(img, knownVideos) {
        const postRoot = findPostRoot(img);
        const videos = (knownVideos || Array.from(postRoot?.querySelectorAll?.('video') || []))
            .filter(isLikelyPostVideo)
            .filter((video) => !postRoot || findPostRoot(video) === postRoot);
        const imgRect = img.getBoundingClientRect();

        let node = img;
        for (let depth = 0; node && depth < 7; depth += 1) {
            const containedVideo = Array.from(node.querySelectorAll?.('video') || [])
                .find((video) => isLikelyPostVideo(video) && rectsOverlap(imgRect, video.getBoundingClientRect()));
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
        const thumbnails = Array.from(root.querySelectorAll?.('img') || [])
            .filter(isLikelyPostImage)
            .filter(isLikelyVideoThumbnail);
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
            ...Array.from(root.querySelectorAll?.('img') || []).filter(isLikelyPostImage).filter(isLikelyVideoThumbnail),
            ...Array.from(root.querySelectorAll?.('div, a, [role="button"]') || []).filter(isLikelyMediaSurface).filter(isLikelyVideoSurface)
        ];
        const uniqueSurfaces = surfaces
            .filter((item, index) => surfaces.indexOf(item) === index)
            .map((item) => ({ item, rect: item.getBoundingClientRect() }))
            .sort((a, b) => (a.rect.top - b.rect.top) || (a.rect.left - b.rect.left));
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
            const hasVideo = Array.from(node.querySelectorAll?.('video') || [])
                .some((video) => isLikelyPostVideo(video) && rectsOverlap(imgRect, video.getBoundingClientRect()));
            if (hasVideo) return true;

            if (hasOverlappingVideoControl(imgRect, node)) return true;
            node = node.parentElement;
        }

        return false;
    }

    function hasOverlappingVideoControl(mediaRect, root) {
        const labelledControls = Array.from(root.querySelectorAll?.('[aria-label], [role="button"]') || []);

        return labelledControls.some((uiNode) => {
            const label = uiNode.getAttribute('aria-label') || uiNode.textContent || '';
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

    // The post the media picker lists: the detail page's own post, or the one
    // named by the fullscreen viewer route (/@author/post/CODE/media).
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
        // A thread container can include the parent and the addressed reply.
        // It must never compete with an individual post for detail ownership.
        if (countTopLevelPostBlocks(node) > 1) return Number.NEGATIVE_INFINITY;

        const mediaCount = node.querySelectorAll?.('img, video')?.length || 0;
        if (mediaCount === 0) return Number.NEGATIVE_INFINITY;

        let score = 0;
        if (node.hasAttribute?.('data-pressable-container')) score += 20000;
        if (node.querySelector?.('time[datetime]')) score += 3000;
        if (findDetailActionBar(node)) score += 2500;
        if (link && node.contains(link)) score += 1000;
        score += Math.min(mediaCount, 12) * 120;
        score += Math.min(rect.height, 1200);
        score -= Math.abs(rect.top - 80) * 0.5;

        if (rect.height > window.innerHeight * 3) score -= 6000;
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

        return candidates
            .sort((a, b) => b.score - a.score)[0]?.node || null;
    }

    // Post blocks in a node that are not nested in another block of it. A
    // quoted post sits inside its quoting post, so it is not counted.
    function countTopLevelPostBlocks(node) {
        // A time inside node can belong to a block around node; only blocks
        // that are node or inside it count.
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

        const articleCandidates = Array.from(document.querySelectorAll('article,[role="article"]'))
            .filter((node) => {
                const ids = getPostIdsInNode(node);
                if (ids.size && (ids.size !== 1 || !ids.has(getCurrentDetailPostInfo()?.postId))) return false;
                const rect = node.getBoundingClientRect();
                return rect.width > 260 && rect.height > 140 && rect.bottom > 0 && rect.top < window.innerHeight;
            })
            .sort((a, b) => getVisibleRectScore(a) - getVisibleRectScore(b));

        if (articleCandidates[0]) return articleCandidates[0];

        const media = Array.from(document.querySelectorAll('img, video'))
            .filter(isDownloadableHoverMedia)
            .sort((a, b) => getVisibleRectScore(a) - getVisibleRectScore(b))[0];

        const mediaRoot = media ? findPostRoot(media) : null;
        const ids = mediaRoot ? getPostIdsInNode(mediaRoot) : new Set();
        return ids.size && (ids.size !== 1 || !ids.has(getCurrentDetailPostInfo()?.postId)) ? null : mediaRoot;
    }

    function findDetailActionBar(root) {
        if (!root) return null;

        // Check each row's own size before measuring its controls: only rows of
        // action-bar size can qualify, and three sized controls are enough.
        const hasThreeSizedControls = (node) => {
            let count = 0;
            for (const control of Array.from(node.querySelectorAll('button,a,[role="button"]') || [])) {
                const controlRect = control.getBoundingClientRect();
                if (controlRect.width >= 20 && controlRect.height >= 20) count += 1;
                if (count >= 3) return true;
            }
            return false;
        };
        const candidates = Array.from(root.querySelectorAll('div'))
            .map((node) => ({ node, rect: node.getBoundingClientRect() }))
            .filter((item) => item.rect.width > 180 && item.rect.height >= 28 && item.rect.height <= 80)
            .filter((item) => hasThreeSizedControls(item.node))
            .sort((a, b) => b.rect.top - a.rect.top);

        return candidates[0]?.node || null;
    }

    function isInjectedPostToolNode(node) {
        return Boolean(node?.closest?.(
            `.${BUTTON_CLASS},.${POST_TOOL_CLASS},.${COPY_TOOL_CLASS},.${LINK_TOOL_CLASS}`
        ));
    }

    // Labels Threads gives its own share, repost and reply controls. Each is
    // matched whole, so a longer label that only mentions sharing never counts.
    const ACTION_LABEL_PATTERNS = Object.freeze([
        ['share', /^(?:分享|share|シェア(?:する)?|공유(?:하기)?)$/i],
        ['repost', /^(?:轉發|转发|repost|再投稿|리포스트)$/i],
        // Once the viewer has replied, the same control reads 已回覆, 已回复,
        // Replied, 返信済み or 답글을 달았습니다.
        ['reply', /^(?:已?回覆|已?回复|reply|replied|返信(?:済み)?|답글(?:\s*달기)?|답글을\s*달았습니다)$/i]
    ]);

    function getActionIconLabel(svg, container) {
        const ownLabel = svg?.getAttribute?.('aria-label') || svg?.querySelector?.('title')?.textContent;
        if (ownLabel) return String(ownLabel).trim();
        const control = svg?.closest?.(
            '[role="button"][aria-label],button[aria-label],a[aria-label],[tabindex="0"][aria-label]'
        );
        if (!control || (container && !container.contains?.(control))) return '';
        return String(control.getAttribute?.('aria-label') || '').trim();
    }

    // Names a native action icon: 'share', 'repost', 'reply' or ''. The label
    // decides first; a missing or unknown label falls back to the exact glyph.
    function classifyActionIcon(svg, container) {
        if (!svg || isInjectedPostToolNode(svg)) return '';
        const label = getActionIconLabel(svg, container);
        const labelled = label && ACTION_LABEL_PATTERNS.find(([, pattern]) => pattern.test(label));
        if (labelled) return labelled[0];
        if (isStableThreadsShareGlyph(svg)) return 'share';
        if (isStableThreadsRepostGlyph(svg)) return 'repost';
        if (isStableThreadsReplyGlyph(svg)) return 'reply';
        return '';
    }

    // A boundary is a post block when it holds a time of its own: one not
    // inside a nested post block (such as a quoted post). A boundary whose
    // only times belong to nested blocks just wraps part of a post.
    function hasPostTime(boundary, depth = 0) {
        if (!boundary || depth > 8) return false;
        return Array.from(boundary.querySelectorAll?.('time') || []).some((time) => {
            let inner = time.closest?.(POST_BOUNDARY_SELECTOR) || null;
            for (let hops = 0; inner && inner !== boundary && hops < MAX_POST_CONTEXT_ANCESTORS; hops += 1) {
                if (hasPostTime(inner, depth + 1)) return false;
                inner = inner.parentElement?.closest?.(POST_BOUNDARY_SELECTOR) || null;
            }
            return inner === boundary;
        });
    }

    // The post block a node belongs to: the nearest boundary that is a post
    // block. A quoted post is a block of its own, so its content stays out of
    // the outer post.
    function getPostContainer(node) {
        let boundary = node?.closest?.(POST_BOUNDARY_SELECTOR) || null;
        for (let depth = 0; boundary && depth < MAX_POST_CONTEXT_ANCESTORS; depth += 1) {
            if (hasPostTime(boundary)) return boundary;
            boundary = boundary.parentElement?.closest?.(POST_BOUNDARY_SELECTOR) || null;
        }
        return null;
    }

    // A post names itself with the time link in its own header. Time links of
    // a nested block (a quoted post) belong to that block. A block whose own
    // time links name different posts cannot be told apart and gets nothing.
    function getOwnPostInfo(container) {
        return getTimeLinkedPostInfo(container) || getUnlinkedTimePost(container)?.info || null;
    }

    function getTimeLinkedPostInfo(container) {
        if (!container) return null;
        let found = null;
        for (const time of Array.from(container.querySelectorAll?.('time') || [])) {
            if (getPostContainer(time) !== container) continue;
            const link = time.closest?.('a[href*="/post/"]');
            if (!link || !container.contains?.(link)) continue;
            const info = parsePostInfoFromUrl(link.href || link.getAttribute?.('href'));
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
            const url = new URL(link?.href || link?.getAttribute?.('href') || '', location.href);
            if (!/^(?:www\.)?threads\.(?:com|net)$/i.test(url.hostname)) return null;
            return url.pathname.match(/^\/@([A-Za-z0-9._]{1,30})\/?$/)?.[1]?.toLowerCase() || null;
        } catch {
            return null;
        }
    }

    // Activity notifications show a post's time as plain text, outside any
    // link, and wrap the post's caption in a link to it. Such a block names
    // its post only when its header author has exactly one post link in it.
    // A block whose own time sits in any link is an ordinary post and never
    // takes this path.
    function getUnlinkedTimePost(container) {
        if (!container) return null;
        const ownTimes = Array.from(container.querySelectorAll?.('time') || [])
            .filter((time) => getPostContainer(time) === container);
        if (!ownTimes.length || ownTimes.some((time) => time.closest?.('a'))) return null;
        const ownLinks = Array.from(container.querySelectorAll?.('a[href]') || [])
            .filter((link) => getPostContainer(link) === container);
        const author = ownLinks.map(getThreadsProfileAuthor).find(Boolean);
        if (!author) return null;
        let found = null;
        for (const link of ownLinks) {
            const info = parsePostInfoFromUrl(link.href || link.getAttribute?.('href'));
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
        return window?.getComputedStyle?.(slot)?.cursor === 'pointer';
    }

    function getSvgPathData(svg) {
        return Array.from(svg?.querySelectorAll?.('path') || [])
            .map((path) => String(path.getAttribute?.('d') || '').trim().replace(/\s+/g, ' '))
            .filter(Boolean);
    }

    function isStableThreadsShareGlyph(svg, pathData = getSvgPathData(svg)) {
        const viewBox = String(svg?.getAttribute?.('viewBox') || '').trim().replace(/\s+/g, ' ');
        if (viewBox !== '0 0 24 24' || pathData.length !== 1) return false;
        // Threads also serves a minified version with coordinates rounded to three
        // decimals and omitted separators. Match the same curve numerically; the
        // callers still require a compact native action row and post ownership.
        const tokens = pathData[0].slice(0, 160).match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:[eE][-+]?\d+)?/g) || [];
        return THREADS_SHARE_GLYPH_PREFIX_TOKENS.every((expected, index) =>
            typeof expected === 'string'
                ? tokens[index] === expected
                : Math.abs(Number(tokens[index]) - expected) <= 0.001
        );
    }

    function glyphTokensMatchAt(tokens, expected, start = 0) {
        return expected.every((value, index) =>
            typeof value === 'string'
                ? tokens[start + index] === value
                : Math.abs(Number(tokens[start + index]) - value) <= 0.001
        );
    }

    function matchesThreadsGlyph(svg, prefixTokens, runTokens) {
        const viewBox = String(svg?.getAttribute?.('viewBox') || '').trim().replace(/\s+/g, ' ');
        if (viewBox !== '0 0 24 24') return false;
        const pathData = getSvgPathData(svg);
        if (pathData.length !== 1) return false;
        const tokens = pathData[0].slice(0, 240).match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:[eE][-+]?\d+)?/g) || [];
        if (!glyphTokensMatchAt(tokens, prefixTokens)) return false;
        for (let start = prefixTokens.length; start + runTokens.length <= tokens.length; start += 1) {
            if (glyphTokensMatchAt(tokens, runTokens, start)) return true;
        }
        return false;
    }

    function isStableThreadsReplyGlyph(svg) {
        return matchesThreadsGlyph(svg, THREADS_REPLY_GLYPH_PREFIX_TOKENS, THREADS_REPLY_GLYPH_RUN_TOKENS) ||
            matchesThreadsGlyph(svg, THREADS_REPLIED_GLYPH_PREFIX_TOKENS, THREADS_REPLIED_GLYPH_RUN_TOKENS);
    }

    function isStableThreadsRepostGlyph(svg) {
        return matchesThreadsGlyph(svg, THREADS_REPOST_GLYPH_PREFIX_TOKENS, THREADS_REPOST_GLYPH_RUN_TOKENS);
    }

    // Finds the native action row of one post block. Only icons whose own
    // block is this one count, so a quoted post's row and the reply composer
    // below a post never qualify. The tools follow share, else repost, else
    // reply. Returns null when the block has no single own post or no row.
    function resolvePostActionRow(container) {
        const linkedPostInfo = getTimeLinkedPostInfo(container);
        const postInfo = linkedPostInfo || getUnlinkedTimePost(container)?.info || null;
        if (!postInfo) return null;

        const rows = new Map();
        // A share icon in the row that cannot be read as a slot yet (not laid
        // out) may become the anchor later, so tools placed without it stay
        // unsettled. Share controls elsewhere in the post do not count.
        const unreadShareSvgs = [];
        for (const svg of Array.from(container.querySelectorAll?.('svg') || [])) {
            if (getPostContainer(svg) !== container) continue;
            const kind = classifyActionIcon(svg, container);
            if (!kind) continue;
            const slot = findShareIconSlot(svg, container);
            const row = slot?.parentElement;
            if (!row || row === container || !container.contains?.(row) || isInjectedPostToolNode(slot)) continue;
            if (!isCompactIconRect(slot.getBoundingClientRect?.()) || !isClickableActionSlot(slot)) {
                if (kind === 'share') unreadShareSvgs.push(svg);
                continue;
            }
            const entry = rows.get(row) || { row, share: null, repost: null, reply: null };
            entry[kind] = entry[kind] || slot;
            rows.set(row, entry);
        }

        // The row with the most named controls wins. Every post's own row has
        // reply, so between rows naming as many, the one with reply wins over
        // a stray control elsewhere in the post (such as a share button on an
        // embedded card). Counting first keeps a reply control that is too
        // wide to read as one slot from outranking the real row.
        const kindCount = (entry) => Number(Boolean(entry.share)) + Number(Boolean(entry.repost)) + Number(Boolean(entry.reply));
        const rank = (entry) => [kindCount(entry), Number(Boolean(entry.reply)), Number(Boolean(entry.share))];
        const compare = (a, b) => {
            const left = rank(a);
            const right = rank(b);
            return (right[0] - left[0]) || (right[1] - left[1]) || (right[2] - left[2]);
        };
        // A notification's own row has reply or share. The mark on the actor's
        // picture (a repost badge) is a lone repost icon and never counts.
        const ranked = Array.from(rows.values())
            .filter((entry) => linkedPostInfo || entry.reply || entry.share)
            .sort(compare);
        const best = ranked[0];
        if (!best) return null;
        // Two rows that look the same cannot be told apart: place nothing.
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

    // Every post block on the page, found from post times.
    function collectPostContainers(scope = document) {
        const containers = new Set();
        Array.from(scope?.querySelectorAll?.('time') || []).forEach((time) => {
            const container = getPostContainer(time);
            if (container) containers.add(container);
        });
        return Array.from(containers);
    }

    // The block of one post with its confirmed action row, preferring a
    // block whose row resolves when the post shows more than once.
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

    // The confirmed share slot a pointer event landed on, with its post.
    function findShareActionFromEvent(event) {
        const path = typeof event?.composedPath === 'function' ? event.composedPath() : [];
        const origin = path.find((node) => node?.nodeType === 1 || typeof node?.closest === 'function') ||
            event?.target;
        if (!origin || isInjectedPostToolNode(origin)) return null;
        // Read the row only when the pressed control holds a share icon, so
        // ordinary clicks in a post cost no layout work.
        const control = origin.closest?.('[role="button"],button,a,[tabindex="0"]');
        const ownSvg = origin.tagName?.toLowerCase?.() === 'svg' ? origin : origin.closest?.('svg');
        const svgs = [...(ownSvg ? [ownSvg] : []), ...Array.from(control?.querySelectorAll?.('svg') || [])];
        if (!svgs.some((svg) => classifyActionIcon(svg) === 'share')) return null;
        const container = getPostContainer(origin);
        if (!container) return findViewerDockShareAction(origin);
        const resolved = resolvePostActionRow(container);
        if (!resolved?.share) return null;
        return isSameOrDescendant(origin, resolved.share) ? resolved : null;
    }

    // The share control of the video dock in the fullscreen viewer belongs to
    // no post block; the viewer route names its post.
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
        if (classifyActionIcon(svg) !== 'share') return false;
        const resolved = resolvePostActionRow(getPostContainer(svg));
        return Boolean(resolved?.share && isSameOrDescendant(svg, resolved.share));
    }

    function removeInjectedCleanLinkMenuItems() {
        document.querySelectorAll(`.${CLEAN_LINK_MENU_CLASS}`).forEach((item) => item.remove());
    }

    function clearNativeShareContext(reason = 'cleared') {
        const context = state.pendingShareContext;
        if (state.nativeShareCloseTimer) {
            const clearTimer = typeof window !== 'undefined' ? window.clearTimeout : clearTimeout;
            clearTimer(state.nativeShareCloseTimer);
            state.nativeShareCloseTimer = 0;
        }
        if (state.cleanLinkMenuTimer) {
            const clearTimer = typeof window !== 'undefined' ? window.clearTimeout : clearTimeout;
            clearTimer(state.cleanLinkMenuTimer);
            state.cleanLinkMenuTimer = 0;
        }
        if (context?.expiryTimer) {
            const clearTimer = typeof window !== 'undefined' ? window.clearTimeout : clearTimeout;
            clearTimer(context.expiryTimer);
        }
        if (context?.routeTimer) {
            const clearIntervalFn = typeof window !== 'undefined' ? window.clearInterval : clearInterval;
            clearIntervalFn(context.routeTimer);
        }
        (context?.cleanSlot || context?.cleanItem)?.remove?.();
        state.pendingShareContext = null;
        return reason;
    }

    function getShareContextInvalidReason(context, currentRouteKey = getMediaRouteKey(), now = Date.now()) {
        if (!context?.cleanUrl) return 'missing_context';
        if (context.routeKey !== currentRouteKey) return 'route_change';
        // The timeout only bounds the wait for the share sheet to appear. Once
        // the clean item is attached, the sheet's own lifecycle (closed, hidden,
        // item removed, outside click, Escape, route change) ends the context.
        if (now >= context.expiresAt && !context.menuContainer) return 'expired';
        if (context.menuContainer && !context.menuContainer.isConnected) return 'menu_closed';
        if (context.menuContainer && context.nativeItem && (
            !context.nativeItem.isConnected ||
            !context.menuContainer.contains?.(context.nativeItem)
        )) return 'native_item_removed';
        if (context.menuContainer && context.cleanItem && (
            !context.cleanItem.isConnected ||
            context.cleanItem.parentElement !== context.menuItemParent ||
            !context.menuContainer.contains?.(context.cleanItem)
        )) return 'clean_item_removed';
        return '';
    }

    function pruneNativeShareContext() {
        const context = state.pendingShareContext;
        const invalidReason = getShareContextInvalidReason(context);
        if (invalidReason) {
            clearNativeShareContext(invalidReason);
            return false;
        }
        if (context.menuContainer && !isVisibleMenuItem(context.menuContainer)) {
            clearNativeShareContext('menu_hidden');
            return false;
        }
        return true;
    }

    function rememberNativeShareContext(event) {
        if (!isCopyOriginalLinkEnabled()) return;
        if (!isTrustedUserActivation(event)) return;

        // Only a share slot confirmed in its own post's action row counts, so
        // the clean link always names the post whose share was pressed.
        const shareAction = findShareActionFromEvent(event);
        if (!shareAction) return;

        const shareButton = shareAction.share;
        const cleanUrl = buildCleanThreadsPostUrl(shareAction.postInfo);
        if (!cleanUrl) return;

        const routeKey = getMediaRouteKey();
        const currentContext = state.pendingShareContext;
        if (
            currentContext?.shareButton === shareButton &&
            currentContext.routeKey === routeKey &&
            Date.now() - currentContext.createdAt < 1500
        ) {
            scheduleCleanLinkMenuInjection(0);
            return;
        }

        clearNativeShareContext('replaced');
        removeInjectedCleanLinkMenuItems();
        const createdAt = Date.now();
        const baselineMenuContainers = new Set(
            findNativeCopyLinkMenuItems()
                .map(findNativeShareMenuContainer)
                .filter(Boolean)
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
                    clearNativeShareContext('expired');
                }
            }, SHARE_CONTEXT_TIMEOUT_MS),
            routeTimer: 0
        };
        state.pendingShareContext = context;
        context.routeTimer = window.setInterval(() => {
            if (state.pendingShareContext !== context) return;
            if (context.routeKey !== getMediaRouteKey()) {
                clearNativeShareContext('route_change');
            } else if (context.menuContainer) {
                // A sheet can close by hiding without any page mutation.
                pruneNativeShareContext();
            }
        }, 200);
        scheduleCleanLinkMenuInjection(0);
    }

    function normalizeMenuItemText(value) {
        return String(value || '').replace(/\s+/g, ' ').trim();
    }

    function isNativeCopyLinkActionRect(rect, viewportWidth, viewportHeight) {
        return rect.width > 24 &&
            rect.height > 24 &&
            rect.bottom > 0 &&
            rect.right > 0 &&
            rect.top < viewportHeight &&
            rect.left < viewportWidth;
    }

    function findNativeCopyLinkMenuItems(container = document) {
        return Array.from(container.querySelectorAll(
            '[role="menuitem"], [role="button"], button, [tabindex="0"]'
        ))
            .filter((element) => !element.classList?.contains?.(CLEAN_LINK_MENU_CLASS))
            .filter((element) => {
                const text = normalizeMenuItemText(element.innerText || element.textContent);
                return /^(複製連結|Copy link)$/i.test(text);
            })
            .filter((element) => {
                const rect = element.getBoundingClientRect();
                return isNativeCopyLinkActionRect(
                    rect,
                    window.innerWidth,
                    window.innerHeight
                );
            })
            .sort((a, b) => {
                const aRect = a.getBoundingClientRect();
                const bRect = b.getBoundingClientRect();
                return (aRect.width * aRect.height) - (bRect.width * bRect.height);
            });
    }

    function findNativeCopyLinkMenuItem(container = document) {
        return findNativeCopyLinkMenuItems(container)[0] || null;
    }

    function findNativeShareMenuContainer(nativeItem) {
        if (!nativeItem) return null;
        const container = nativeItem.closest?.('[role="menu"]') ||
            nativeItem.closest?.('[role="dialog"][aria-modal="true"], [aria-modal="true"]');
        const body = typeof document !== 'undefined' ? document.body : null;
        const documentElement = typeof document !== 'undefined' ? document.documentElement : null;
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

        const labelNode = textNodes.find((textNode) =>
            /^(複製連結|Copy link)$/i.test(normalizeMenuItemText(textNode.nodeValue))
        );

        if (labelNode) {
            labelNode.nodeValue = message('cleanLinkMenuLabel');
        }

        menuItem.setAttribute('aria-label', message('cleanLinkAction'));
        menuItem.title = message('cleanLinkAction');
    }

    function replaceCleanLinkMenuIcon(menuItem) {
        const icon = menuItem.querySelector('svg');
        if (!icon) return;

        icon.setAttribute('aria-hidden', 'true');
        icon.setAttribute('viewBox', '0 0 512 509.84');
        icon.setAttribute('width', '24');
        icon.setAttribute('height', '24');
        icon.setAttribute('fill', 'currentColor');
        icon.setAttribute('stroke', 'none');
        icon.setAttribute('preserveAspectRatio', 'xMidYMid meet');
        icon.innerHTML = `
            <path fill="currentColor" stroke="none" fill-rule="nonzero" d="${CLEAN_LINK_ICON_PATH}" />
        `;
        icon.querySelectorAll('path').forEach((path) => {
            path.style.setProperty('fill', 'currentColor', 'important');
            path.style.setProperty('stroke', 'none', 'important');
        });
    }

    function isVisibleMenuItem(element) {
        if (!element?.isConnected) return false;
        const rect = element.getBoundingClientRect();
        const style = window.getComputedStyle(element);
        return style.display !== 'none' &&
            style.visibility !== 'hidden' &&
            rect.width > 0 &&
            rect.height > 0;
    }

    function dispatchEscapeKey() {
        const target = document.activeElement instanceof Element
            ? document.activeElement
            : document.body;
        const eventInit = {
            key: 'Escape',
            code: 'Escape',
            keyCode: 27,
            which: 27,
            bubbles: true,
            cancelable: true,
            composed: true
        };

        target.dispatchEvent(new KeyboardEvent('keydown', eventInit));
        target.dispatchEvent(new KeyboardEvent('keyup', eventInit));
    }

    function closeNativeShareMenu(context, cleanItem) {
        dispatchEscapeKey();

        window.clearTimeout(state.nativeShareCloseTimer);
        state.nativeShareCloseTimer = window.setTimeout(() => {
            state.nativeShareCloseTimer = 0;
            if (stopped || state.pendingShareContext !== context) return;
            // A sheet still showing is left alone: the page is never clicked
            // on the person's behalf, and the clean item leaves with the sheet
            // when it closes.
            const menuStillVisible = isVisibleMenuItem(cleanItem) ||
                isVisibleMenuItem(findNativeCopyLinkMenuItem(context?.menuContainer));
            if (!menuStillVisible) clearNativeShareContext('menu_closed');
        }, 120);
    }

    function injectCleanLinkMenuItem() {
        if (!isCopyOriginalLinkEnabled()) return false;
        const context = state.pendingShareContext;
        if (!pruneNativeShareContext()) return false;
        if (
            context.cleanItem?.isConnected &&
            context.cleanItem.parentElement === context.menuItemParent &&
            context.menuContainer?.contains?.(context.cleanItem)
        ) return true;

        const candidates = findNativeCopyLinkMenuItems()
            .map((nativeItem) => ({
                nativeItem,
                menuContainer: findNativeShareMenuContainer(nativeItem)
            }))
            .filter(({ menuContainer }) => menuContainer)
            .filter(({ menuContainer }) => !context.baselineMenuContainers.has(menuContainer));
        const { nativeItem, menuContainer } = candidates[0] || {};
        if (!nativeItem) return false;

        const cleanItem = nativeItem.cloneNode(true);
        cleanItem.classList.add(CLEAN_LINK_MENU_CLASS);
        cleanItem.removeAttribute('id');
        cleanItem.querySelectorAll('[id]').forEach((element) => element.removeAttribute('id'));
        replaceNativeCopyLinkLabel(cleanItem);
        replaceCleanLinkMenuIcon(cleanItem);

        cleanItem.addEventListener('pointerdown', stopButtonEvent, true);
        cleanItem.addEventListener('mousedown', stopButtonEvent, true);
        cleanItem.addEventListener('click', async (event) => {
            blockEvent(event);
            const activationToken = createUserActivationToken(event);
            if (
                !isCopyOriginalLinkEnabled() ||
                !pruneNativeShareContext() ||
                state.pendingShareContext !== context ||
                cleanItem.parentElement !== context.menuItemParent ||
                !context.menuContainer?.contains?.(cleanItem) ||
                !activationToken
            ) return;
            if (!await copyText(context.cleanUrl, activationToken, 'cleanLinkCopied')) return;
            if (state.pendingShareContext !== context) return;
            closeNativeShareMenu(context, cleanItem);
        }, true);

        // The share sheet lays its actions out in a row and wraps each one
        // in its own single-child cell. Inserting next to the native item
        // would stack both inside that one cell, so mirror the cell chain
        // and insert the copy as a sibling cell instead.
        let nativeSlot = nativeItem;
        let cleanSlot = cleanItem;
        for (let depth = 0; depth < 4; depth += 1) {
            const parent = nativeSlot.parentElement;
            if (!parent || parent === menuContainer || parent.children.length !== 1) break;
            const wrapper = parent.cloneNode(false);
            wrapper.removeAttribute('id');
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
                clearNativeShareContext('injection_timeout');
            }
        }, attempt === 0 ? 0 : 80);
    }

    function handleNativeShareContextLifecycle(event) {
        const context = state.pendingShareContext;
        if (!context) return;
        // Once the clean item sits in the share sheet it leaves with the
        // sheet: the page observer and the context timer see the sheet close.
        // Clearing it on a press outside removed it before the sheet closed,
        // and for good when the press turned into a drag that keeps the sheet
        // open. Before the sheet appears, a press elsewhere still ends the
        // wait, so a later, unrelated menu never receives the item.
        if (context.menuContainer) return;
        if (event?.type === 'keydown' && event.key === 'Escape') {
            clearNativeShareContext('escape');
            return;
        }
        if (event?.type !== 'pointerdown' && event?.type !== 'mousedown') return;
        const target = event.target;
        if (context.menuContainer?.contains?.(target) || context.shareButton?.contains?.(target)) return;
        clearNativeShareContext('outside_click');
    }

    function bindNativeShareMenuEvents() {
        listen(document, 'pointerdown', rememberNativeShareContext, true);
        listen(document, 'click', rememberNativeShareContext, true);
        listen(document, 'pointerdown', handleNativeShareContextLifecycle, true);
        listen(document, 'mousedown', handleNativeShareContextLifecycle, true);
        listen(document, 'keydown', handleNativeShareContextLifecycle, true);
    }

    function findClickableAncestor(node, boundary) {
        let current = node;

        for (let depth = 0; current && current !== boundary && depth < 8; depth += 1) {
            if (current.matches?.('[role="button"],button,a,[tabindex="0"]')) {
                return current;
            }

            const style = window?.getComputedStyle?.(current);
            if (style?.cursor === 'pointer') {
                return current;
            }

            current = current.parentElement;
        }

        return node.parentElement;
    }

    function isCompactIconRect(rect) {
        return rect &&
            rect.width >= 18 &&
            rect.height >= 18 &&
            rect.width <= 92 &&
            rect.height <= 58;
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
        const ids = new Set();
        const links = [
            ...(node.matches?.('a[href*="/post/"]') ? [node] : []),
            ...Array.from(node.querySelectorAll?.('a[href*="/post/"]') || [])
        ];

        links.forEach((link) => {
            const info = parsePostInfoFromUrl(link.href || link.getAttribute?.('href'));
            if (info?.postId && !isMediaCreditLink(link)) ids.add(info.postId);
        });

        return ids;
    }

    function isPostBoundaryNode(node) {
        return Boolean(node?.matches?.('article,[role="article"],[data-pressable-container]'));
    }

    function hasPostBoundaryCues(node) {
        return Boolean(
            node?.matches?.('article,[role="article"]') ||
            node?.querySelector?.('time[datetime], a[href^="/@"], a[href*="threads.com/@"]')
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
                if (
                    postIds.size === 0 &&
                    hasPostBoundaryCues(node)
                ) return false;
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
        const linkButton = document.createElement('button');
        linkButton.type = 'button';
        linkButton.className = LINK_TOOL_CLASS;
        linkButton.setAttribute('data-tm-theme-aware', '1');
        linkButton.title = message('copyCleanLink');
        linkButton.setAttribute('aria-label', message('copyCleanLink'));
        linkButton.innerHTML = `
            <svg aria-hidden="true" viewBox="0 0 512 509.84" preserveAspectRatio="xMidYMid meet">
                <path fill="currentColor" stroke="none" fill-rule="nonzero" d="${CLEAN_LINK_ICON_PATH}"></path>
            </svg>
        `;
        linkButton.addEventListener('click', (event) => {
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
        const copyButton = document.createElement('button');
        copyButton.type = 'button';
        copyButton.className = COPY_TOOL_CLASS;
        copyButton.setAttribute('data-tm-theme-aware', '1');
        copyButton.title = message('copyPostText');
        copyButton.setAttribute('aria-label', message('copyPostText'));
        copyButton.innerHTML = `
            <svg aria-hidden="true" viewBox="0 0 24 24">
                <rect x="4" y="3" width="16" height="18" rx="2"></rect>
                <path d="M8 8h8M8 12h8M8 16h8"></path>
            </svg>
        `;
        copyButton.addEventListener('click', (event) => {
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
        state.copyButtonByRoot = new WeakMap();
        state.copyButtonByShare = new WeakMap();
        state.copyContextByButton = new WeakMap();
    }

    function cleanupOriginalLinkButtons() {
        state.liveLinkButtons.forEach((button) => button.remove());
        state.liveLinkButtons.clear();
        state.linkButtonByRoot = new WeakMap();
        state.linkButtonByShare = new WeakMap();
        state.linkContextByButton = new WeakMap();
    }

    function cleanupCopyButtons() {
        cleanupTextCopyButtons();
        cleanupOriginalLinkButtons();
    }

    // A share slot whose tools were placed by an earlier pass and are still
    // attached in order needs no re-detection. Returns its root, or null when
    // anything changed so the full detection below repairs it.
    function getSettledShareSlotRoot(shareButton) {
        if (!settledAnchorSlots.has(shareButton)) return null;
        const linkEnabled = isCopyOriginalLinkEnabled();
        const copyEnabled = isCopyPostTextEnabled();
        const linkButton = linkEnabled ? state.linkButtonByShare.get(shareButton) : null;
        const copyButton = copyEnabled ? state.copyButtonByShare.get(shareButton) : null;
        if ((linkEnabled && !linkButton) || (copyEnabled && !copyButton)) return null;

        const linkRoot = linkButton ? state.linkContextByButton.get(linkButton)?.root : null;
        const copyRoot = copyButton ? state.copyContextByButton.get(copyButton)?.root : null;
        const root = linkRoot || copyRoot;
        if (!root || (linkRoot && copyRoot && linkRoot !== copyRoot)) return null;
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

        const activeCopyButtons = new Set();
        const activeLinkButtons = new Set();
        const seenRoots = new Set();

        // Detection cost grows with every post Threads keeps in the page, so
        // posts that already carry their tools are only checked for detachment.
        // A resize can move the slot boundaries and always re-detects everything.
        if (!options.fullScan) {
            const settledCandidates = new Set();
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

        // Places the tools right after the anchor slot (share, else repost,
        // else reply) of the post's own action row and keeps them in order.
        const attachTools = (shareButton, root) => {
            let copyButton = isCopyPostTextEnabled()
                ? state.copyButtonByShare.get(shareButton)
                : null;
            let linkButton = isCopyOriginalLinkEnabled()
                ? state.linkButtonByShare.get(shareButton)
                : null;
            // A slot Threads moved to another post keeps no tools of the old one.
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

        // One pass per post block, found from its own time link. A block with
        // no single own post or no confirmed action row is skipped.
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

        let bar = root.querySelector?.(':scope > .tm-post-media-tool-fallback');
        if (bar) return bar;

        bar = document.createElement('div');
        bar.className = 'tm-post-media-tool-fallback';
        root.appendChild(bar);
        return bar;
    }

    function cleanupDetailButton() {
        if (state.detailButton) {
            const parent = state.detailButton.parentElement;
            state.detailButton.remove();
            if (parent?.classList?.contains('tm-post-media-tool-fallback') && parent.childElementCount === 0) {
                parent.remove();
            }
            state.detailButton = null;
        }
        removeViewerPickerButton();
        removeViewerDockTools();

        state.detailRoute = '';
        state.detailUiCache = null;
        state.modalItems = [];

        const modal = document.getElementById(MODAL_ID);
        if (modal) modal.remove();
    }

    function getDetailUiContext(routeKey) {
        const cached = state.detailUiCache;
        if (
            cached?.routeKey === routeKey &&
            cached.root?.isConnected &&
            cached.shareButton?.isConnected &&
            // An anchor that may still move (share not readable yet) is
            // looked up again, so the picker never pulls the tools back.
            settledAnchorSlots.has(cached.shareButton) &&
            cached.actionBar?.isConnected
        ) {
            return cached;
        }

        // The page's post block and its own action row. Without a confirmed
        // row the picker gets a bar of its own instead of a guessed row, which
        // could be a quoted post's or the reply composer's.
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
        // The viewer button swallows mousedown, so a click leaves it unfocused;
        // focus it first so closing the picker returns there.
        event.currentTarget?.focus?.({ preventScroll: true });
        openPostMediaModal();
        const pagePostInfo = getPickerPostInfo();
        if (pagePostInfo && !hasStructuredPostMedia(pagePostInfo.postId)) {
            void refetchPostMedia(pagePostInfo).then((found) => {
                if (found && !stopped) refreshOpenPostMediaModal();
            });
        }
    }

    // The fullscreen viewer is a layer over the whole viewport inside a
    // dialog. The dialog element itself may be that layer, or (in the layout
    // with the thread column) a zero-size wrapper around it. The close control
    // is the round button alone in the layer's top-left corner; the previous
    // arrow on the same edge sits at mid-height.
    function findMediaViewerCloseButton() {
        if (!parseMediaViewerPostInfo(location.href)) return null;
        const viewportWidth = Number(window.innerWidth) || 0;
        const viewportHeight = Number(window.innerHeight) || 0;
        const coversViewport = (box) => Boolean(box) &&
            box.width >= viewportWidth * 0.6 && box.height >= viewportHeight * 0.6;
        const dialogs = Array.from(document.querySelectorAll?.('dialog,[role="dialog"]') || []);
        for (const dialog of dialogs) {
            const controls = Array.from(dialog.querySelectorAll?.('button,[role="button"]') || []);
            for (const control of controls) {
                if (control.closest?.(`.${VIEWER_TOOL_CLASS}`)) continue;
                const rect = control.getBoundingClientRect?.();
                if (!rect || rect.width < 24 || rect.width > 72 || Math.abs(rect.width - rect.height) > 4) continue;
                if (!control.querySelector?.('svg')) continue;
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

    // Any computed color form (rgb(), color(srgb ...), oklch(), ...) except a
    // fully transparent one. Only ever set as a custom property value.
    function readOpaqueColor(value) {
        const color = String(value || '').trim();
        if (!/^[a-z-]+\([\w\s.,%/+-]*\)$/i.test(color)) return '';
        if (/(?:,|\/)\s*0(?:\.0+)?%?\s*\)$/.test(color)) return '';
        return color;
    }

    // Layout size, unaffected by the hover scale Threads applies.
    function getLayoutSize(node) {
        const width = Number(node?.offsetWidth);
        if (Number.isFinite(width) && width > 0) return width;
        return Number(node?.getBoundingClientRect?.()?.width) || 0;
    }

    // Copy the close control's own look (its inner circle's size, edge,
    // shadow and fill, and its glyph's size and color) so the picker button
    // reads as one of the viewer's controls. Unreadable parts keep the
    // measured defaults in the stylesheet.
    function readViewerControlLook(control) {
        const look = {};
        const px = (value) => (/^\d+(?:\.\d+)?px$/.test(String(value || '').trim()) ? String(value).trim() : '');
        let circle = null;
        for (const node of Array.from(control.querySelectorAll?.('*') || [])) {
            if (/^(svg|path|title|g)$/i.test(node.tagName || '')) continue;
            if (readOpaqueColor(window.getComputedStyle?.(node)?.backgroundColor)) {
                circle = node;
                break;
            }
        }
        if (!circle && readOpaqueColor(window.getComputedStyle?.(control)?.backgroundColor)) circle = control;
        if (circle) {
            const style = window.getComputedStyle?.(circle) || {};
            look['--tm-viewer-bg'] = readOpaqueColor(style.backgroundColor);
            const circleSize = Math.round(getLayoutSize(circle));
            if (circleSize >= 16 && circleSize <= 72) look['--tm-viewer-circle'] = `${circleSize}px`;
            look['--tm-viewer-edge-width'] = px(style.borderTopWidth);
            look['--tm-viewer-edge-style'] = /^(none|solid|dashed|dotted|double)$/.test(style.borderTopStyle || '')
                ? style.borderTopStyle : '';
            look['--tm-viewer-edge'] = readOpaqueColor(style.borderTopColor);
            const shadow = String(style.boxShadow || '').trim();
            look['--tm-viewer-shadow'] = shadow === 'none' || /^[\w\s.,%/()#-]{1,200}$/.test(shadow) ? shadow : '';
        }
        const glyph = control.querySelector?.('svg');
        if (glyph) {
            look['--tm-viewer-fg'] = readOpaqueColor(window.getComputedStyle?.(glyph)?.color);
            const iconSize = Math.round(Number(glyph.getBoundingClientRect?.()?.width) || 0);
            const scale = getLayoutSize(control) > 0
                ? (Number(control.getBoundingClientRect?.()?.width) || 0) / getLayoutSize(control) : 1;
            const layoutIcon = scale > 0 ? Math.round(iconSize / scale) : iconSize;
            if (layoutIcon >= 12 && layoutIcon <= 32) look['--tm-viewer-icon'] = `${layoutIcon}px`;
        }
        return look;
    }

    function removeViewerPickerButton() {
        state.viewerPickerButton?.remove?.();
        state.viewerPickerButton = null;
    }

    // The video player's own dock in the viewer (like, reply, repost, share,
    // save). It belongs to no post block, having no time of its own, which
    // tells it apart from the posts in the thread column of the same dialog.
    function findViewerDockShareSlot(layer) {
        for (const svg of Array.from(layer?.querySelectorAll?.('svg') || [])) {
            if (classifyActionIcon(svg, layer) !== 'share' || getPostContainer(svg)) continue;
            const slot = findShareIconSlot(svg, layer);
            const row = slot?.parentElement;
            if (!row || row === layer || !layer.contains?.(row) || isInjectedPostToolNode(slot)) continue;
            if (!isCompactIconRect(slot.getBoundingClientRect?.())) continue;
            const kinds = new Set(Array.from(row.querySelectorAll?.('svg') || [])
                .map((icon) => classifyActionIcon(icon, row)));
            if (!kinds.has('reply') && !kinds.has('repost')) continue;
            return slot;
        }
        return null;
    }

    function removeViewerDockTools() {
        state.viewerDockTools.forEach((button) => button.remove());
        state.viewerDockTools = [];
    }

    // The caption of the viewer's post: the page data's own text, else the
    // text of that post's block in the thread column.
    function copyViewerPostText(activationToken) {
        if (!isCopyPostTextEnabled() || !isValidUserActivationToken(activationToken)) return false;
        const postId = normalizePostIdentity(parseMediaViewerPostInfo(location.href)?.postId);
        if (!postId) return false;
        const block = findOwnPostBlock(postId);
        if (block?.container) return copyPostBlockText(block.container, block.row, activationToken);
        const caption = String(state.captionsByPostId.get(postId) || '').trim();
        if (!caption) {
            toast(message('postTextNotFound'));
            return false;
        }
        return copyText(caption, activationToken, 'postTextCopied');
    }

    function createViewerDockTool(kind) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = { link: LINK_TOOL_CLASS, copy: COPY_TOOL_CLASS, picker: POST_TOOL_CLASS }[kind];
        button.classList.add(VIEWER_DOCK_TOOL_CLASS);
        button.dataset.tmDockTool = kind;
        button.setAttribute('data-tm-theme-aware', '1');
        const label = message({ link: 'copyCleanLink', copy: 'copyPostText', picker: 'openMediaDownloader' }[kind]);
        button.title = label;
        button.setAttribute('aria-label', label);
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
        if (kind === 'picker') {
            button.addEventListener('click', handleMediaPickerButtonClick, true);
        } else {
            button.addEventListener('click', (event) => {
                blockEvent(event);
                const activationToken = createUserActivationToken(event);
                if (!activationToken) return;
                if (kind === 'copy') {
                    copyViewerPostText(activationToken);
                } else if (isCopyOriginalLinkEnabled()) {
                    copyPostBlockCleanLink(null, null, activationToken);
                }
            }, true);
        }
        return button;
    }

    // The same tools as a post's own row, after share in the video dock, so
    // they fade in and out with it.
    function ensureViewerDockTools(layer) {
        const slot = layer ? findViewerDockShareSlot(layer) : null;
        const wanted = [
            isCopyOriginalLinkEnabled() && 'link',
            isCopyPostTextEnabled() && 'copy',
            isBatchMediaDownloadEnabled() && 'picker'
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
            button = document.createElement('button');
            button.type = 'button';
            button.className = VIEWER_TOOL_CLASS;
            button.title = message('openMediaDownloader');
            button.setAttribute('aria-label', message('openMediaDownloader'));
            button.innerHTML = `
                <span class="tm-viewer-circle" aria-hidden="true">
                    <svg aria-hidden="true" viewBox="0 0 24 24">
                        <path d="M12 4v12M8 12l4 4 4-4M4 20h16" />
                    </svg>
                </span>
            `;
            button.addEventListener('click', handleMediaPickerButtonClick, true);
            button.addEventListener('mousedown', stopButtonEvent, true);
            button.addEventListener('pointerdown', stopButtonEvent, true);
            state.viewerPickerButton = button;
        }

        // Join the close control's own positioned layer (Threads pins it with
        // position: fixed, while the dialog itself scrolls), right after the
        // control, so the Tab order reaches it next.
        let host = control.parentElement;
        while (host && host !== dialog && window.getComputedStyle?.(host)?.position === 'static') {
            host = host.parentElement;
        }
        if (!host || !dialog.contains(host)) {
            removeViewerPickerButton();
            return null;
        }
        let branch = control;
        while (branch.parentElement && branch.parentElement !== host) branch = branch.parentElement;
        if (button.previousElementSibling !== branch || button.parentElement !== host) branch.after(button);

        // Measure from the close control's center and layout size, so its own
        // hover scale never shifts or resizes the picker button.
        const closeRect = control.getBoundingClientRect();
        const size = Math.round(getLayoutSize(control));
        const gap = 12;
        const centerX = closeRect.left + closeRect.width / 2;
        const centerY = closeRect.top + closeRect.height / 2;
        let left = centerX - size / 2;
        let top = centerY + size / 2 + gap;
        if (window.getComputedStyle?.(host)?.position !== 'static') {
            const box = host.getBoundingClientRect();
            left += (Number(host.scrollLeft) || 0) - box.left - (Number(host.clientLeft) || 0);
            top += (Number(host.scrollTop) || 0) - box.top - (Number(host.clientTop) || 0);
            button.style.removeProperty('position');
        } else {
            button.style.setProperty('position', 'fixed', 'important');
        }
        button.style.left = `${Math.round(left)}px`;
        button.style.top = `${Math.round(top)}px`;
        button.style.setProperty('--tm-viewer-size', `${size}px`);
        // While the pointer is on close, its fill is the lighter hover one;
        // keep the look read before.
        let hovered = false;
        try { hovered = Boolean(control.matches?.(':hover')); } catch { hovered = false; }
        if (hovered && button.dataset.tmViewerLook === '1') return button;
        button.dataset.tmViewerLook = hovered ? '0' : '1';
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
            state.detailRoute = '';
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
            const button = document.createElement('button');
            button.type = 'button';
            button.className = POST_TOOL_CLASS;
            button.setAttribute('data-tm-theme-aware', '1');
            button.title = message('openMediaDownloader');
            button.setAttribute('aria-label', message('openMediaDownloader'));
            button.innerHTML = `
                <svg aria-hidden="true" viewBox="0 0 24 24">
                    <path d="M12 4v12M8 12l4 4 4-4M4 20h16" />
                </svg>
            `;
            button.addEventListener('click', handleMediaPickerButtonClick, true);
            state.detailButton = button;
        } else if (!isBatchMediaDownloadEnabled()) {
            cleanupDetailButton();
        }

        const linkButton = state.linkButtonByRoot.get(root) ||
            (shareButton ? state.linkButtonByShare.get(shareButton) : null);
        const copyButton = state.copyButtonByRoot.get(root) ||
            (shareButton ? state.copyButtonByShare.get(shareButton) : null);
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
            // A bar made while the row could not be read yet is left empty.
            const emptyBar = root?.querySelector?.(':scope > .tm-post-media-tool-fallback');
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

        const rootImages = Array.from(root.querySelectorAll('img'))
            .filter(isLikelyDetailPostImage)
            .filter((image) => isMediaOwnedByPost(image, root, postId));

        return uniqueElements(rootImages)
            .sort((a, b) => {
                const aRect = a.getBoundingClientRect();
                const bRect = b.getBoundingClientRect();
                return (aRect.top - bRect.top) || (aRect.left - bRect.left);
            });
    }

    function isDetailMediaElement(element) {
        if (element?.tagName !== 'VIDEO') return isDownloadableHoverMedia(element);
        const rect = element.getBoundingClientRect();
        // Ownership is checked by the caller; batch discovery must not apply
        // viewport or top-left hover-button heuristics to native IG players.
        return rect.width >= MIN_MEDIA_SIZE && rect.height >= MIN_MEDIA_SIZE;
    }

    function collectVisibleDetailPageMedia(root, postId) {
        if (!root) return [];

        const rootRect = root.getBoundingClientRect();
        const ownRow = resolvePostActionRow(root);
        const actionRect = (ownRow?.anchor || findDetailActionBar(root))?.getBoundingClientRect?.();
        const bottomLimit = actionRect
            ? Math.min(rootRect.bottom + 16, actionRect.top + 8)
            : rootRect.bottom + 16;
        return Array.from(root.querySelectorAll('img, video'))
            .filter(isDetailMediaElement)
            .filter((element) => isMediaOwnedByPost(element, root, postId))
            .filter((element) => {
                const rect = element.getBoundingClientRect();
                const inMainPostBand = rect.top >= rootRect.top - 24 && rect.top <= bottomLimit;
                return inMainPostBand;
            })
            .sort((a, b) => {
                const aRect = a.getBoundingClientRect();
                const bRect = b.getBoundingClientRect();
                return (aRect.top - bRect.top) || (aRect.left - bRect.left);
            });
    }

    // Page data names the post's own slots in order, so the picker can still
    // list them when the post's block cannot be told apart on the page.
    // The viewer shows one slide at a time, so its DOM cannot list the whole
    // post. It takes the post's structured media, or else the URLs already
    // resolved for that post, without reading any page block.
    function collectStructuredDetailItemsWithoutRoot(pagePostInfo = getCurrentDetailPostInfo(), { includeCached = false } = {}) {
        const postId = normalizePostIdentity(pagePostInfo?.postId);
        if (!postId) return [];
        const structured = state.structuredMediaItemsByPostId.get(postId) || [];
        const cachedImages = includeCached ? (state.imageUrlsByPostId.get(postId) || []) : [];
        const cachedVideos = includeCached ? (state.videoUrlsByPostId.get(postId) || []) : [];
        if (!structured.length && !cachedImages.length && !cachedVideos.length) return [];
        const permalinkTime = Array.from(document.querySelectorAll('a[href*="/post/"]'))
            .filter((link) => normalizePostIdentity(parsePostInfoFromUrl(link.href)?.postId) === postId)
            .map((link) => findPostTimeInNode(link))
            .find(Boolean) || null;
        const postInfo = { ...pagePostInfo, createdAt: permalinkTime };
        const structuredItems = structured.map((item, index) => ({
            type: item.type,
            element: null,
            previewUrl: item.type === 'image' ? item.url : (item.previewUrl || ''),
            resolvedUrl: item.url,
            postInfo,
            indexHint: index
        }));
        const cachedImageItems = cachedImages.slice().reverse().map((url, index) => ({
            type: 'image', element: null, previewUrl: url, resolvedUrl: url, postInfo, indexHint: index
        }));
        const cachedVideoItems = cachedVideos.slice().reverse().map((url, index) => ({
            type: 'video', element: null, previewUrl: '', resolvedUrl: url, postInfo,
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
        const postInfo = pagePostInfo
            ? { ...pagePostInfo, createdAt: findPostTimeInNode(root) }
            : null;
        const postId = normalizePostIdentity(postInfo?.postId);

        const rootRect = root.getBoundingClientRect();
        const isInMainRootBand = (element) => {
            const rect = element.getBoundingClientRect();
            return rect.top >= rootRect.top - 8 && rect.top <= rootRect.bottom + 8;
        };
        const images = collectDetailPostImages(root, postId)
            .filter(isInMainRootBand);
        const videos = Array.from(root.querySelectorAll('video'))
            .filter(isDetailMediaElement)
            .filter((video) => isMediaOwnedByPost(video, root, postId))
            .filter(isInMainRootBand);
        const pageMedia = collectVisibleDetailPageMedia(root, postId);
        const media = selectDetailMediaElements(images, videos, pageMedia);

        const rawItems = media.map((element, index) => {
            const isVideo = element.tagName === 'VIDEO' || isVideoTargetElement(element);
            const previewUrl = element.tagName === 'IMG'
                ? resolveImageUrl(element)
                : (element.poster || findVideoPreviewImage(element, images) || '');
            let resolvedUrl = null;

            if (!isVideo && element.tagName === 'IMG') {
                resolvedUrl = previewUrl;
            } else if (element.tagName === 'IMG') {
                const postContext = findPostContext(element);
                resolvedUrl = pickMappedVideoUrlForThumbnail(element, postContext);
            } else {
                resolvedUrl = resolveVideoUrl(element, element);
            }

            return {
                type: isVideo ? 'video' : 'image',
                element,
                previewUrl,
                resolvedUrl,
                postInfo,
                indexHint: index
            };
        });

        const videoPreviews = (
            rawItems
                .filter((item) => item.type === 'video')
                .map((item) => item.previewUrl)
                .filter(Boolean)
        );
        const cachedImageItems = (postId ? (state.imageUrlsByPostId.get(postId) || []) : [])
            .slice()
            .reverse()
            .filter((url) => !videoPreviews.some(preview => areMediaUrlsEquivalent(preview, url)))
            .map((url, index) => ({
                type: 'image',
                element: root,
                previewUrl: url,
                resolvedUrl: url,
                postInfo,
                indexHint: rawItems.length + index
            }));

        const cachedVideoItems = (postId ? (state.videoUrlsByPostId.get(postId) || []) : [])
            .slice()
            .reverse()
            .map((url, index) => ({
                type: 'video',
                element: root,
                previewUrl: '',
                resolvedUrl: url,
                postInfo,
                indexHint: rawItems.length + cachedImageItems.length + index
            }));

        const structuredItems = (postId ? (state.structuredMediaItemsByPostId.get(postId) || []) : [])
            .map((item, index) => ({
                type: item.type,
                element: root,
                previewUrl: item.type === 'image' ? item.url : (item.previewUrl || ''),
                resolvedUrl: item.url,
                postInfo,
                indexHint: index
            }));

        return finalizeModalItems({ rawItems, cachedImageItems, cachedVideoItems, structuredItems });
    }

    function areDownloadTaskItemsEquivalent(first, second) {
        if (first.type !== second.type ||
            (first.postInfo?.postId || '') !== (second.postInfo?.postId || '')) return false;
        if (first.resolvedUrl && second.resolvedUrl) {
            return areMediaUrlsEquivalent(first.resolvedUrl, second.resolvedUrl);
        }
        return areMediaUrlsEquivalent(first.previewUrl, second.previewUrl) || Boolean(
            first.element && first.element === second.element &&
            /^(IMG|VIDEO)$/.test(first.element.tagName)
        );
    }

    function getDownloadTaskOccurrence(item, index, items) {
        return items.slice(0, index).filter(previous =>
            areDownloadTaskItemsEquivalent(previous, item)
        ).length;
    }

    function getDownloadTaskKey(item, index = 0, items = state.modalItems) {
        const occurrence = getDownloadTaskOccurrence(item, index, items);
        const previous = state.batchResults.find(result =>
            result.item.taskOccurrence === occurrence &&
            areDownloadTaskItemsEquivalent(result.item, item)
        );
        if (previous) return previous.key;

        const identity = getMediaUrlIdentity(item.resolvedUrl) || getMediaUrlIdentity(item.previewUrl) ||
            `unresolved-slot:${item.index ?? index + 1}`;
        return [item.postInfo?.postId || '', item.type, identity, occurrence].join(':');
    }

    // Stops every batch (feature switched off, runtime stopped): no queued
    // item starts any more, though a file already handed to the browser is
    // left to finish unless the runtime itself stops.
    function cancelBatchWork() {
        state.batches.forEach((batch) => {
            batch.cancelled = true;
            batch.controller.abort();
        });
        state.batches.clear();
        detachActiveBatch();
    }

    // The picker stops showing a batch. The batch itself keeps running.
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

    // A thumbnail clicked while this page's batch runs joins the end of that
    // batch, under its authorization, instead of being ignored. One already
    // in the batch is not added twice.
    function queueTilesIntoActiveBatch(indexes, sourceItems) {
        const batch = state.activeBatch;
        if (!batch || batch.cancelled || !state.batches.has(batch)) return false;
        const wanted = new Set(indexes.map(Number));
        const requested = indexModalItems(sourceItems).filter((item) => wanted.has(item.taskIndex));
        if (!requested.length) return false;
        const fresh = requested.filter((item) => !batch.scheduledKeys.has(item.key));
        if (!fresh.length) {
            toast(message('downloadAlreadyInBatch'));
            return { queued: 0 };
        }
        fresh.forEach((item) => {
            batch.scheduledKeys.add(item.key);
            batch.queue.push(item);
            batch.queuedResults.push({ key: item.key, item, status: 'queued' });
        });
        batch.results = [...batch.results, ...batch.queuedResults.filter((result) =>
            fresh.some((item) => item.key === result.key))];
        if (state.activeBatch === batch) {
            state.batchResults = batch.results.slice();
            updateDownloadResults();
        }
        toast(message('downloadQueued'));
        return { queued: fresh.length };
    }

    async function downloadModalItems(downloadAll, activationToken, options = {}) {
        if (stopped || !isBatchMediaDownloadEnabled() || !isValidUserActivationToken(activationToken)) return false;
        syncMediaRouteScope();
        if (state.batchDownloadInProgress) {
            const sourceForQueue = Array.isArray(options.items) ? options.items : state.modalItems;
            return !options.retryOnly && Array.isArray(options.indexes)
                ? queueTilesIntoActiveBatch(options.indexes, sourceForQueue)
                : false;
        }

        const sourceItems = Array.isArray(options.items) ? options.items : state.modalItems;
        const indexedItems = indexModalItems(sourceItems);
        // `indexes` downloads specific tiles (a click on one thumbnail) while
        // keeping the other tiles' earlier outcomes visible and retryable.
        const onlyIndexes = !options.retryOnly && Array.isArray(options.indexes)
            ? new Set(options.indexes.map(Number))
            : null;
        const items = options.retryOnly
            ? indexedItems
            : (onlyIndexes
                ? indexedItems.filter(item => onlyIndexes.has(item.taskIndex))
                : getModalDownloadItems(indexedItems, downloadAll));
        const keptResults = onlyIndexes
            ? state.batchResults.filter(result => !items.some(item => item.key === result.key))
            : [];
        const previousResults = options.retryOnly ? state.batchResults.slice() : [];
        const retryKeys = new Set(previousResults.filter(result =>
            result.status === 'failed' || result.status === 'not_found'
        ).map(result => result.key));
        if (!items.length || (options.retryOnly && !items.some(item => retryKeys.has(item.key)))) {
            toast(message('nothingSelected'));
            return { results: previousResults, counts: summarizeDownloadResults(previousResults), completed: true };
        }

        // Each batch runs on its own: leaving the page detaches it from the
        // picker and it finishes in the background, while the next page can
        // start its own. Coming back reattaches it (see syncMediaRouteScope).
        const controller = new AbortController();
        const batch = {
            controller,
            routeKey: getMediaRouteKey(),
            results: options.retryOnly ? state.batchResults.slice() : keptResults.slice(),
            cancelled: false,
            scheduledKeys: new Set((options.retryOnly ? items.filter((item) => retryKeys.has(item.key)) : items)
                .map((item) => item.key)),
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
        const delayFn = options.delayFn || ((delayMs) =>
            new Promise((resolve) => window.setTimeout(resolve, delayMs))
        );
        const isActive = () => !stopped && !batch.cancelled && isBatchMediaDownloadEnabled();
        try {
            toast(message('preparingDownloads', {
                count: options.retryOnly ? items.filter(item => retryKeys.has(item.key)).length : items.length
            }));
            return await runDownloadTasks({
                items, previousResults, retryOnly: options.retryOnly,
                signal: controller.signal, isActive,
                resolveItem: item => item.resolvedUrl ? {
                    type: item.type, url: item.resolvedUrl, element: item.element,
                    contextElement: item.element, postInfo: item.postInfo,
                    ...(item.slotPosition ? { slotPosition: item.slotPosition } : {})
                } : resolveItem(item.element),
                async downloadItem(resolved, item) {
                    // Switching batch downloads off stops the queue, but a file
                    // already handed to the browser is left to finish. Only
                    // stopping the runtime (consent revoked, extension shut
                    // down) cancels a running transfer.
                    if (controller.signal.aborted) return { ok: false };
                    let completion;
                    const ok = await downloadFn({
                        ...resolved, contextElement: item.element
                    }, batchToken, {
                        ...options.downloadOptions,
                        onOutcome(outcome) { completion = outcome.completion; }
                    });
                    return { ok, ...(completion ? { completion } : {}) };
                },
                delay: delayFn,
                takeQueuedItems: () => batch.queue.splice(0),
                onResult(_result, results) {
                    if (!isActive()) return;
                    // Queued thumbnails keep showing as queued until they run.
                    const waiting = batch.queuedResults.filter((queued) =>
                        !results.some((result) => result.key === queued.key));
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
        return Number.isFinite(value) ? Math.max(3000, value) : 5000;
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
            // Batches keep running across pages; the picker only shows the one
            // started on the page now open, so it cannot be started twice.
            detachActiveBatch();
            const returning = Array.from(state.batches).find((batch) => batch.routeKey === nextScope.routeKey);
            if (returning) attachBatch(returning);
            state.diagnostics.routeTransitions += 1;
            // Media records are bound to a post code, not to a route. Threads
            // plays logged-in video through blob: URLs and preloads the next
            // page's data before navigating, so dropping these bounded LRU
            // caches on every SPA navigation left videos unresolvable until a
            // full reload re-delivered the inline data.
            state.postCounters.clear();
            state.modalItems = [];
            clearNativeShareContext('route_change');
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
        if (USER_OPTIONS.ignoreHorizontalOnlyScroll === false || event?.type !== 'scroll') return false;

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
        const hoverTargetIsValid = state.hoverElement &&
            document.documentElement.contains(state.hoverElement) &&
            isDownloadableHoverMedia(state.hoverElement) &&
            isPlausibleHoverRect(state.hoverElement.getBoundingClientRect());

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
        // Do this before throttling (including ignored horizontal scrolls), so
        // stale controls cannot intercept a click during the refresh interval.
        if ((event?.type === 'scroll' || event?.type === 'resize') && state.hoverElement && state.hoverButton) {
            positionFloatingButton(state.hoverButton, state.hoverElement);
        }
        if (shouldIgnoreScrollRefresh(event)) return;
        if (event?.type === 'resize') {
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
        const validated = validateMediaUrl(url, 'video');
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
        const validated = validateMediaUrl(url, 'image');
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
            if (oldestKey === undefined) break;
            map.delete(oldestKey);
        }
    }

    function rememberStructuredMediaOrder(records) {
        const itemsByPostId = new Map();
        let pendingRecordCount = 0;
        Array.from(records || []).some((record) => {
            if (pendingRecordCount >= MAX_STRUCTURED_RECORDS_PER_ROUTE) return true;
            if (!record?.postId || !record?.type || !record?.url) return;
            const postId = normalizePostIdentity(record.postId);
            if (!postId) return;
            if (!itemsByPostId.has(postId)) itemsByPostId.set(postId, []);
            itemsByPostId.get(postId).push({ type: record.type, url: record.url,
                ...(record.previewUrl && validateMediaUrl(record.previewUrl, 'image').ok
                    ? { previewUrl: record.previewUrl } : {}) });
            pendingRecordCount += 1;
            return false;
        });

        itemsByPostId.forEach((nextItems, postId) => {
            const currentItems = state.structuredMediaItemsByPostId.get(postId) || [];
            state.structuredMediaItemsByPostId.delete(postId);
            state.structuredMediaItemsByPostId.set(postId, mergeStructuredMediaRecords(currentItems, nextItems));
            trimMapToSize(state.structuredMediaItemsByPostId, 160);
        });
        let overflow = Array.from(state.structuredMediaItemsByPostId.values())
            .reduce((total, items) => total + items.length, 0) - MAX_STRUCTURED_RECORDS_PER_ROUTE;
        // Evict whole posts only: a post missing its first slots would shift
        // every carousel position that names its downloaded files.
        while (overflow > 0 && state.structuredMediaItemsByPostId.size) {
            const oldestPostId = state.structuredMediaItemsByPostId.keys().next().value;
            overflow -= (state.structuredMediaItemsByPostId.get(oldestPostId) || []).length;
            state.structuredMediaItemsByPostId.delete(oldestPostId);
        }
    }

    const MAX_REMEMBERED_CAPTION_LENGTH = 20000;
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
            if (record.type === 'video') {
                rememberVideoUrl(record.url, record.postId);
            } else {
                rememberImageUrl(record.url, record.postId);
            }
        });
    }

    function parseJsonPayload(text) {
        if (!text || typeof text !== 'string') return null;

        const trimmed = text.trim()
            .replace(/^\s*for\s*\(\s*;\s*;\s*\)\s*;/, '')
            .replace(/^\s*while\s*\(\s*1\s*\)\s*;/, '');

        try {
            return JSON.parse(trimmed);
        } catch (error) {
            const firstObject = trimmed.search(/[\[{]/);
            if (firstObject < 0) return null;

            const lastBrace = Math.max(trimmed.lastIndexOf('}'), trimmed.lastIndexOf(']'));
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
            const text = script.textContent || '';
            if (state.scannedScriptContents.get(script) === text) return;

            state.scannedScriptContents.set(script, text);
            if (utf8ByteLength(text) > NETWORK_RESPONSE_MAX_BYTES) return;
            if (!/video_versions|playable_url|video_url|image_versions|"caption"|\.mp4|\.jpe?g|\.hei[cf]|\.png|\.webp|bytestart|byteend/i.test(text)) return;

            extractVideoUrlsFromText(text, getMediaRouteKey());
        });
    }

    function extractVideoUrlsFromText(text, sourceRouteKey = getMediaRouteKey()) {
        if (!text || typeof text !== 'string') return;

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
            if (typeof nativeMethod !== 'function') return null;
            const wrappedMethod = function (...args) {
                const result = nativeMethod.apply(this, args);
                invalidateRouteGeneration();
                return result;
            };
            try {
                history[methodName] = wrappedMethod;
                return history[methodName] === wrappedMethod
                    ? { nativeMethod, wrappedMethod }
                    : null;
            } catch {
                return null;
            }
        };
        const listenForRouteChange = (target, type) => {
            if (typeof target?.addEventListener !== 'function') return;
            try {
                target.addEventListener(type, invalidateRouteGeneration);
                routeListenerDisposers.push(() => {
                    try {
                        target.removeEventListener?.(type, invalidateRouteGeneration);
                    } catch { /* Page-owned navigation APIs are untrusted. */ }
                });
            } catch { /* A hostile page hook must not break runtime startup. */ }
        };
        installedPushState = installHistoryHook('pushState');
        installedReplaceState = installHistoryHook('replaceState');
        listenForRouteChange(targetWindow, 'popstate');
        listenForRouteChange(targetWindow, 'hashchange');
        listenForRouteChange(targetWindow.navigation, 'navigate');
        listenForRouteChange(targetWindow.navigation, 'currententrychange');
        const uninstall = () => {
            if (installedFetch && targetWindow.fetch === installedFetch) targetWindow.fetch = nativeFetch;
            routeListenerDisposers.splice(0).forEach((dispose) => dispose());
            if (installedPushState && history?.pushState === installedPushState.wrappedMethod) {
                try { history.pushState = installedPushState.nativeMethod; } catch { /* Best effort. */ }
            }
            if (installedReplaceState && history?.replaceState === installedReplaceState.wrappedMethod) {
                try { history.replaceState = installedReplaceState.nativeMethod; } catch { /* Best effort. */ }
            }
            const prototype = targetWindow.XMLHttpRequest?.prototype;
            if (!prototype) return;
            if (installedOpen && prototype.open === installedOpen) prototype.open = nativeOpen;
            if (installedSend && prototype.send === installedSend) prototype.send = nativeSend;
            if (installedSetRequestHeader && prototype.setRequestHeader === installedSetRequestHeader) {
                prototype.setRequestHeader = nativeSetRequestHeader;
            }
        };
        if (typeof nativeFetch === 'function' && !nativeFetch.__tmTargetWrapped) {
            const wrappedFetch = function (input, init = {}) {
                let captureContext = { allowed: false, reason: 'classification_failed' };
                const sourceRouteGeneration = routeGeneration;
                try {
                    const routeUrl = location.href;
                    const inputIsUrl = typeof input === 'string' || input instanceof URL;
                    const hasUninspectedRequestBody = !inputIsUrl &&
                        init.body === undefined &&
                        input?.body != null;
                    captureContext = hasUninspectedRequestBody
                        ? { allowed: false, reason: 'request_body_uninspected' }
                        : classifyNetworkCaptureRequest({
                            url: inputIsUrl ? input : input?.url,
                            method: init.method || input?.method || 'GET',
                            headers: init.headers || input?.headers,
                            body: init.body,
                            routeUrl
                        });
                    if (captureContext.allowed) {
                        captureContext = { ...captureContext, sourceRouteGeneration };
                    }
                } catch (error) {
                    captureContext = { allowed: false, reason: 'classification_failed' };
                }
                return nativeFetch.apply(this, arguments).then((response) => {
                    if (captureContext.allowed && !stopped) {
                        inspectResponse(response, captureContext, {
                            extractor: extractVideoUrlsFromText,
                            signal: state.lifecycleController.signal,
                            // Threads preloads the destination page's query
                            // before the route commits; records stay valid
                            // because they are bound to their post code.
                            shouldContinue: () => !stopped &&
                                !isSensitiveThreadsRoute(location.href)
                        })
                            .catch(() => { });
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
            xhrCtor.prototype.open = function (method, url, ...rest) {
                if (this.__tmTargetLoadHandler) {
                    this.removeEventListener?.('load', this.__tmTargetLoadHandler);
                    this.__tmTargetLoadHandler = null;
                }
                this.__tmTargetFriendlyName = '';
                this.__tmTargetRequest = {
                    method,
                    url,
                    routeUrl: location.href,
                    sourceRouteGeneration: routeGeneration
                };
                return nativeOpen.call(this, method, url, ...rest);
            };

            xhrCtor.prototype.send = function (body) {
                const request = this.__tmTargetRequest || {};
                let captureContext = { allowed: false, reason: 'classification_failed' };
                try {
                    captureContext = classifyNetworkCaptureRequest({
                        ...request,
                        body,
                        headers: {
                            'x-fb-friendly-name': this.__tmTargetFriendlyName || ''
                        }
                    });
                    if (captureContext.allowed) {
                        captureContext = {
                            ...captureContext,
                            sourceRouteGeneration: request.sourceRouteGeneration
                        };
                    }
                } catch (error) {
                    captureContext = { allowed: false, reason: 'classification_failed' };
                }
                if (captureContext.allowed) {
                    const loadHandler = function () {
                        if (this.__tmTargetLoadHandler !== loadHandler) return;
                        this.__tmTargetLoadHandler = null;
                        if (stopped) return;
                        inspectXhrResponse(this, captureContext, {
                            extractor: extractVideoUrlsFromText,
                            signal: state.lifecycleController.signal,
                            shouldContinue: () => !stopped &&
                                !isSensitiveThreadsRoute(location.href)
                        })
                            .catch(() => { });
                    };
                    this.__tmTargetLoadHandler = loadHandler;
                    this.addEventListener('load', loadHandler, { once: true });
                }

                return nativeSend.apply(this, arguments);
            };

            nativeSetRequestHeader = xhrCtor.prototype.setRequestHeader;
            if (typeof nativeSetRequestHeader === 'function' && !nativeSetRequestHeader.__tmTargetWrapped) {
                xhrCtor.prototype.setRequestHeader = function (name, value) {
                    if (String(name).toLowerCase() === 'x-fb-friendly-name') {
                        this.__tmTargetFriendlyName = this.__tmTargetFriendlyName
                            ? `${this.__tmTargetFriendlyName},${value}`
                            : value;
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

    // Only these elements feed a refresh: posts and their identity, action-row
    // controls, media, and inline data scripts. Text nodes and text-only
    // elements (counters, tooltips, expanded captions) cannot change any of them.
    const REFRESH_RELEVANT_SELECTOR = [
        'svg', 'img', 'video', 'picture', 'source', 'script', 'time',
        'a[href*="/post/"]', 'button', '[role="button"]',
        'article', '[role="article"]', '[data-pressable-container]'
    ].join(',');
    const REFRESH_MEDIA_ATTRIBUTE_SELECTOR = 'img,video,source';
    const PLUGIN_NODE_SELECTOR = `.${POST_TOOL_CLASS}, .${COPY_TOOL_CLASS}, .${LINK_TOOL_CLASS}, .${VIEWER_TOOL_CLASS}, .${BUTTON_CLASS}, #${TOAST_ID}, #${MODAL_ID}`;

    function isRefreshRelevantNode(node) {
        if (node?.nodeType !== Node.ELEMENT_NODE) return false;
        if (typeof node.matches !== 'function') return true;
        if (node.matches(PLUGIN_NODE_SELECTOR)) return false;
        return node.matches(REFRESH_RELEVANT_SELECTOR) ||
            Boolean(node.querySelector?.(REFRESH_RELEVANT_SELECTOR));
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
                // Changes inside our own dialog or toast (checkbox counts, download
                // status, thumbnails) never affect page media; rescanning the whole
                // page for them made every click in the open dialog lag.
                if (isInsidePluginOverlay(mutation.target)) return false;
                if (mutation.type === 'attributes') {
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
            attributeFilter: ['src', 'srcset']
        });
        state.observer = observer;

        if (isPerMediaDownloadEnabled()) ensureHoverButton();
        scanInlineScriptsForVideoUrls();
    }

    function isPostMediaModalOpen() {
        const modal = document?.getElementById?.(MODAL_ID);
        return Boolean(modal && modal.dataset?.tmHidden !== '1');
    }

    function isDocumentHidden() {
        return document?.visibilityState === 'hidden';
    }

    // A hidden tab shows nothing to act on, so refreshes wait until it is
    // visible again instead of laying out the page in the background. A pending
    // inline-data scan stays pending and runs with the catch-up refresh.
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

    // Timed full scans pause while the media dialog is open so clicks in it stay
    // responsive. The MutationObserver still refreshes on real page changes, and
    // a refresh-driven rescan resumes on the next tick after the dialog closes.
    function runPeriodicRefresh(options) {
        if (isPostMediaModalOpen()) {
            state.diagnostics.pausedPeriodicRefreshes += 1;
            return;
        }
        if (deferRefreshWhileHidden()) return;
        refreshButtons(options);
    }

    // The configurable background full scan is the only timed refresh; real
    // page changes already refresh through the MutationObserver.
    function startBackgroundScanInterval() {
        if (state.backgroundScanIntervalId) {
            window.clearInterval(state.backgroundScanIntervalId);
        }

        state.backgroundScanIntervalId = window.setInterval(() => runPeriodicRefresh(), getBackgroundScanIntervalMs());
    }

    function initRefreshListeners() {
        bindHoverEvents();
        listen(document, 'visibilitychange', handleVisibilityChange);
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
                structuredRouteRecordCount: Array.from(state.structuredMediaItemsByPostId.values())
                    .reduce((total, items) => total + items.length, 0),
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
                animationFrameCount: Number(Boolean(state.hoverMoveRaf)) +
                    Number(Boolean(state.rafRefresh)),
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
        if (stopped) throw new Error('runtime_stopped');
        started = true;
        if (IS_NODE_RUNTIME) return true;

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
        state.uninstallNetworkCapture = captureSource
            ? installNetworkHooks(captureSource)
            : null;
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
        if (!IS_NODE_RUNTIME) {
            clearNativeShareContext('runtime_stop');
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
            state.buttonByElement = new WeakMap();
            state.elementByButton = new WeakMap();
            cleanupCopyButtons();
            document.getElementById(MODAL_ID)?.remove?.();
            document.getElementById(TOAST_ID)?.remove?.();
            document.querySelectorAll(`.${CLEAN_LINK_MENU_CLASS}`).forEach((item) => item.remove());
            document.querySelectorAll('.tm-post-media-tool-fallback').forEach((item) => {
                if (item.childElementCount === 0) item.remove();
            });
        }
        state.postCounters.clear();
        state.scannedScriptContents = new WeakMap();
        state.mediaRouteKey = '';
        state.captureRouteGeneration = '';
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
        if (started && !stopped && !IS_NODE_RUNTIME) {
            applyUserOptions();
            await registerUserOptionMenu();
        }
        return Object.freeze({ ...USER_OPTIONS });
    }

    async function updateMessage(nextMessage) {
        if (typeof nextMessage !== 'function') throw new TypeError('message formatter is required');
        message = nextMessage;
        if (!started || stopped || IS_NODE_RUNTIME) return true;

        await registerUserOptionMenu();
        cleanupPerMediaDownloadButton();
        cleanupCopyButtons();
        cleanupDetailButton();
        clearNativeShareContext('locale_change');
        removeInjectedCleanLinkMenuItems();
        refreshButtons({ scanNetwork: false });
        return true;
    }

    function setCaptureRouteGeneration(nextGeneration) {
        if (nextGeneration === '') {
            state.captureRouteGeneration = '';
            return true;
        }
        if (typeof nextGeneration !== 'string' || !/^[a-f0-9]{16,64}$/.test(nextGeneration)) return false;
        state.captureRouteGeneration = nextGeneration;
        return true;
    }

    function ingestCapturedMedia(records, sourceRouteKey, sourceRouteGeneration) {
        if (stopped || !started || IS_NODE_RUNTIME ||
            sourceRouteKey !== getMediaRouteKey() ||
            !state.captureRouteGeneration ||
            sourceRouteGeneration !== state.captureRouteGeneration) {
            return false;
        }
        const accepted = Array.from(records || []).filter((record) => {
            if (!record?.postId || (record.type !== 'image' && record.type !== 'video')) return false;
            return validateMediaUrl(record.url, record.type).ok;
        });
        if (!accepted.length) return false;
        rememberStructuredMediaOrder(accepted);
        accepted.forEach((record) => {
            if (record.type === 'video') rememberVideoUrl(record.url, record.postId);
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

import { validateMediaUrl } from './media-policy.js';

const ICON_CLOSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';
const ICON_OPEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6"/><path d="M20 4 10.5 13.5"/><path d="M19 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h4"/></svg>';
const ICON_DOWNLOAD = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11"/><path d="m7 10 5 5 5-5"/><path d="M5 20h14"/></svg>';
const ICON_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5Z"/></svg>';

// Threads switches theme without a stable public hook, so read what the page
// actually paints and fall back to its known classes, then the OS preference.
export function detectPageTheme(document, window) {
    const parse = (color) => {
        const match = String(color || '').match(/rgba?\(([^)]+)\)/i);
        if (!match) return null;
        const [r, g, b, a = 1] = match[1].split(/[\s,/]+/).filter(Boolean).map(Number);
        if (![r, g, b, a].every(Number.isFinite) || a < 0.5) return null;
        return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    };
    const root = document?.documentElement;
    for (const element of [document?.body, root]) {
        if (!element) continue;
        const luminance = parse(window?.getComputedStyle?.(element)?.backgroundColor);
        if (luminance != null) return luminance < 0.5 ? 'dark' : 'light';
    }
    const classes = root?.classList;
    if (classes?.contains?.('__fb-dark-mode') || classes?.contains?.('dark') || root?.dataset?.theme === 'dark') return 'dark';
    if (classes?.contains?.('__fb-light-mode') || classes?.contains?.('light') || root?.dataset?.theme === 'light') return 'light';
    return window?.matchMedia?.('(prefers-color-scheme: dark)')?.matches ? 'dark' : 'light';
}

// The open button shows the media itself: a video opens its playable file, and
// only falls back to its poster while no file URL is known.
export function getModalItemOpenUrl(item) {
    if (item?.type === 'video') {
        const video = validateMediaUrl(item.resolvedUrl, 'video');
        if (video.ok) return video.url;
    }
    const image = validateMediaUrl(item?.previewUrl || item?.resolvedUrl, 'image');
    return image.ok ? image.url : '';
}

// UI and keyboard behavior live here; discovery and task execution stay injected.
export function createMediaDialog({
    document, window, state, message, modalId: MODAL_ID,
    getCurrentDetailPostInfo, getMediaUrlIdentity, collectDetailPostMediaItems,
    scanInlineScriptsForVideoUrls, isBatchMediaDownloadEnabled, cleanupDetailButton,
    toast, createUserActivationToken, isModalControlIntent, downloadModalItems,
    getDownloadTaskKey
}) {
    // The control that lost focus because a batch disabled it; it gets focus
    // back when the batch ends, unless the person has moved on since.
    let parkedFocusControl = null;

    function isPostMediaModalOpen(modal) {
        return Boolean(modal) && modal.dataset?.tmHidden !== '1';
    }

    // Disabling or re-rendering the focused control drops focus to <body>, out
    // of reach of the dialog's own key handling (Escape, the Tab trap). Keep it
    // on the dialog instead.
    function parkFocusInPostMediaModal(modal) {
        if (!isPostMediaModalOpen(modal)) return false;
        const dialog = modal.querySelector?.('.tm-modal');
        if (typeof dialog?.focus !== 'function') return false;
        dialog.focus({ preventScroll: true });
        return true;
    }

    function ensurePostMediaModal() {
        let modal = document.getElementById(MODAL_ID);
        if (modal) return modal;

        modal = document.createElement('div');
        modal.id = MODAL_ID;
        modal.dataset.tmHidden = '1';
        modal.innerHTML = `
            <div class="tm-modal" role="dialog" aria-modal="true" aria-labelledby="tm-post-media-modal-title" tabindex="-1">
                <div class="tm-modal-head">
                    <div class="tm-head-text">
                        <div class="tm-modal-title" id="tm-post-media-modal-title">${escapeHtml(message('modalTitle'))}</div>
                        <div class="tm-modal-subtitle"></div>
                    </div>
                    <button type="button" class="tm-close" aria-label="${escapeHtml(message('close'))}" title="${escapeHtml(message('close'))}">${ICON_CLOSE}</button>
                </div>
                <div class="tm-toolbar">
                    <label class="tm-select-row">
                        <input type="checkbox" data-action="select-all">
                        <span class="tm-select-label">${escapeHtml(message('selectAll'))}</span>
                        <span class="tm-select-count" aria-hidden="true"></span>
                    </label>
                    <div class="tm-actions">
                        <button type="button" data-action="retry-failed" disabled>${escapeHtml(message('retryFailed'))}</button>
                        <button type="button" data-action="download-all">${escapeHtml(message('downloadAll'))}</button>
                        <button type="button" data-action="download-selected">${escapeHtml(message('downloadSelected'))}</button>
                    </div>
                </div>
                <div class="tm-batch-summary" role="status" aria-live="polite"></div>
                <div class="tm-list"></div>
            </div>
        `;
        const modalControls = Object.freeze({
            selectAll: modal.querySelector('[data-action=select-all]'),
            downloadSelected: modal.querySelector('[data-action=download-selected]'),
            downloadAll: modal.querySelector('[data-action=download-all]'),
            retryFailed: modal.querySelector('[data-action=retry-failed]')
        });

        modal.addEventListener('click', (event) => {
            if (event.target === modal || event.target?.closest?.('.tm-close')) {
                closePostMediaModal();
                return;
            }

            if (isModalControlIntent(event.target, modalControls, 'selectAll')) {
                setModalSelection(event.target.checked);
                return;
            }

            if (isModalControlIntent(event.target, modalControls, 'downloadSelected')) {
                const activationToken = createUserActivationToken(event);
                if (activationToken) downloadModalItems(false, activationToken);
                return;
            }

            if (isModalControlIntent(event.target, modalControls, 'downloadAll')) {
                const activationToken = createUserActivationToken(event);
                if (activationToken) downloadModalItems(true, activationToken);
                return;
            }

            if (isModalControlIntent(event.target, modalControls, 'retryFailed')) {
                const activationToken = createUserActivationToken(event);
                if (activationToken) downloadModalItems(false, activationToken, { retryOnly: true });
                return;
            }

            const thumbButton = event.target?.closest?.('button.tm-thumb');
            if (thumbButton && modal.contains(thumbButton)) {
                // One click on a thumbnail downloads just that media item.
                const activationToken = createUserActivationToken(event);
                if (activationToken) {
                    downloadModalItems(false, activationToken, { indexes: [Number(thumbButton.dataset.index)] });
                }
                return;
            }

            const previewButton = event.target?.closest?.('button.tm-open');
            if (previewButton && modal.contains(previewButton)) {
                const openUrl = getModalItemOpenUrl(state.modalItems[Number(previewButton.dataset.index)]);
                if (openUrl) window.open(openUrl, '_blank', 'noopener,noreferrer');
            }
        }, true);

        modal.addEventListener('change', (event) => {
            if (event.target?.dataset?.index == null) return;

            const item = state.modalItems[Number(event.target.dataset.index)];
            if (item) item.selected = event.target.checked;
            syncSelectAllState();
        });
        modal.addEventListener('keydown', handlePostMediaModalKeydown, true);

        document.body.appendChild(modal);
        return modal;
    }

    function renderPostMediaModal() {
        const modal = ensurePostMediaModal();
        const postInfo = getCurrentDetailPostInfo() || { postId: 'unknown' };
        const subtitle = modal.querySelector('.tm-modal-subtitle');
        const list = modal.querySelector('.tm-list');

        modal.dataset.tmTheme = detectPageTheme(document, window);
        subtitle.textContent = `${message('postIdLabel')}: ${postInfo.postId}`;
        modal.querySelector('#tm-post-media-modal-title').textContent = message('modalTitle');
        for (const [action, key] of [
            ['download-selected', 'downloadSelected'], ['download-all', 'downloadAll'],
            ['retry-failed', 'retryFailed']
        ]) modal.querySelector(`[data-action="${action}"]`).textContent = message(key);
        const close = modal.querySelector('.tm-close');
        close.title = message('close');
        close.setAttribute('aria-label', message('close'));
        modal.querySelector('.tm-select-label').textContent = message('selectAll');
        const focusedRowControl = getFocusedListControlSelector(list);
        list.innerHTML = '';

        if (state.modalItems.length === 0) {
            list.innerHTML = `<div class="tm-empty">${escapeHtml(message('noMedia'))}</div>`;
            syncSelectAllState();
            updateDownloadResults();
            restoreListFocus(modal, list, focusedRowControl);
            return;
        }

        state.modalItems.forEach((item, index) => {
            const row = document.createElement('div');
            row.className = 'tm-item';

            const mediaLabel = message('mediaLabel', {
                type: message(item.type === 'video' ? 'video' : 'photo'),
                index: index + 1
            });
            const preview = buildModalItemPreviewMarkup(item);
            const downloadLabel = `${message('downloadMedia')} · ${mediaLabel}`;
            const openLabel = `${message('openPreview')} · ${mediaLabel}`;

            row.innerHTML = `
                <div class="tm-thumb-wrap">
                    <label class="tm-check-cell" title="${escapeHtml(mediaLabel)}">
                        <input type="checkbox" data-index="${index}" aria-label="${escapeHtml(mediaLabel)}" ${item.selected ? 'checked' : ''}>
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
            const videoThumbnail = row.querySelector('.tm-video-thumbnail');
            if (videoThumbnail) applyVideoThumbnailLayout(videoThumbnail, item);
            list.appendChild(row);
        });

        syncSelectAllState();
        updateDownloadResults();
        restoreListFocus(modal, list, focusedRowControl);
    }

    // A refresh rebuilds every row. Remember which row control had focus so the
    // same control in the new row can take it back.
    function getFocusedListControlSelector(list) {
        const active = document.activeElement;
        if (!active || !list?.contains?.(active)) return null;
        const index = String(active.dataset?.index ?? '');
        const action = String(active.dataset?.action ?? '');
        const tag = String(active.tagName || '').toLowerCase();
        if (!/^\d+$/.test(index) || !/^(button|input)$/.test(tag) || (action && !/^[a-z-]+$/.test(action))) {
            return '';
        }
        return `${tag}[data-index="${index}"]${action ? `[data-action="${action}"]` : ''}`;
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
            getMediaUrlIdentity(item.previewUrl),
            getMediaUrlIdentity(item.resolvedUrl)
        ].join(':')).join('|');
    }

    function refreshOpenPostMediaModal() {
        const modal = document.getElementById(MODAL_ID);
        if (!modal || modal.dataset.tmHidden === '1') return false;

        const previousItems = state.modalItems;
        const nextItems = collectDetailPostMediaItems();
        if (getModalItemsSnapshot(previousItems) === getModalItemsSnapshot(nextItems)) return false;

        const selectionByMedia = new Map(previousItems.map((item) => [
            `${item.type}:${getMediaUrlIdentity(item.resolvedUrl || item.previewUrl)}`,
            item.selected
        ]));
        nextItems.forEach((item) => {
            const key = `${item.type}:${getMediaUrlIdentity(item.resolvedUrl || item.previewUrl)}`;
            if (selectionByMedia.has(key)) item.selected = selectionByMedia.get(key);
        });
        state.modalItems = nextItems;
        renderPostMediaModal();
        return true;
    }

    function buildModalItemPreviewMarkup(item) {
        if (item?.type === 'video') {
            const poster = validateMediaUrl(item.previewUrl, 'image');
            const video = validateMediaUrl(item.resolvedUrl, 'video');
            let media = '';

            if (poster.ok) {
                media = `<img src="${escapeHtml(poster.url)}" alt="">`;
            } else if (video.ok) {
                const previewUrl = new URL(video.url);
                previewUrl.hash = 't=0.1';
                media = `<video src="${escapeHtml(previewUrl.href)}" muted playsinline preload="metadata" aria-hidden="true"></video>`;
            }

            return `
                <div class="tm-video-thumbnail" data-orientation="landscape">
                    <span class="tm-video-thumbnail-fallback">${escapeHtml(message('video'))}</span>
                    ${media}
                    <span class="tm-video-play-badge" aria-hidden="true">${ICON_PLAY}${escapeHtml(message('video'))}</span>
                </div>
            `;
        }

        const image = validateMediaUrl(item?.previewUrl || item?.resolvedUrl, 'image');
        return image.ok
            ? `<img src="${escapeHtml(image.url)}" alt="">`
            : `<span class="tm-thumb-placeholder">${escapeHtml(message('photo'))}</span>`;
    }

    function getVideoThumbnailLayout(videoWidth, videoHeight) {
        const width = Number(videoWidth);
        const height = Number(videoHeight);
        if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
            return { orientation: 'landscape', aspectRatio: '16 / 9' };
        }

        return {
            orientation: width === height ? 'square' : (width < height ? 'portrait' : 'landscape'),
            aspectRatio: `${width} / ${height}`
        };
    }

    function applyVideoThumbnailLayout(thumbnail, item) {
        const apply = (width, height) => {
            const layout = getVideoThumbnailLayout(width, height);
            thumbnail.dataset.orientation = layout.orientation;
            thumbnail.style.setProperty('--tm-video-aspect-ratio', layout.aspectRatio);
        };
        const sourceVideo = item?.element?.tagName === 'VIDEO' ? item.element : null;
        const previewVideo = thumbnail.querySelector('video');

        if (sourceVideo?.videoWidth > 0 && sourceVideo?.videoHeight > 0) {
            apply(sourceVideo.videoWidth, sourceVideo.videoHeight);
        }

        if (!previewVideo) return;
        const applyPreviewMetadata = () => apply(previewVideo.videoWidth, previewVideo.videoHeight);
        if (previewVideo.videoWidth > 0 && previewVideo.videoHeight > 0) {
            applyPreviewMetadata();
        } else {
            previewVideo.addEventListener('loadedmetadata', applyPreviewMetadata, { once: true });
        }
    }

    function escapeHtml(value) {
        return String(value || '')
            .replace(/&/g, '&amp;')
            .replace(/"/g, '&quot;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    }

    function getPostMediaModalFocusableControls(modal) {
        return Array.from(modal?.querySelectorAll?.(
            'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
        ) || []).filter((control) =>
            control?.dataset?.tmHidden !== '1' &&
            control?.getAttribute?.('aria-hidden') !== 'true'
        );
    }

    function handlePostMediaModalKeydown(event) {
        const modal = document.getElementById(MODAL_ID);
        if (!modal || modal.dataset.tmHidden === '1') return false;
        if (event?.key === 'Escape') {
            event.preventDefault?.();
            event.stopPropagation?.();
            closePostMediaModal();
            return true;
        }
        if (event?.key !== 'Tab') return false;
        const controls = getPostMediaModalFocusableControls(modal);
        if (!controls.length) {
            event.preventDefault?.();
            return true;
        }
        const activeIndex = controls.indexOf(document.activeElement);
        const nextIndex = event.shiftKey
            ? (activeIndex <= 0 ? controls.length - 1 : activeIndex - 1)
            : (activeIndex < 0 || activeIndex === controls.length - 1 ? 0 : activeIndex + 1);
        event.preventDefault?.();
        controls[nextIndex]?.focus?.();
        return true;
    }

    function openPostMediaModal() {
        if (!isBatchMediaDownloadEnabled()) {
            cleanupDetailButton();
            toast(message('pickerDisabled'));
            return;
        }

        state.modalReturnFocus = document.activeElement?.isConnected
            ? document.activeElement
            : state.detailButton;
        scanInlineScriptsForVideoUrls();
        state.modalItems = collectDetailPostMediaItems();
        const modal = ensurePostMediaModal();
        renderPostMediaModal();
        modal.dataset.tmHidden = '0';
        modal.querySelector('.tm-close')?.focus?.();
    }

    function closePostMediaModal() {
        const modal = document.getElementById(MODAL_ID);
        if (modal) modal.dataset.tmHidden = '1';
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
        // An empty list has nothing to select or download.
        checkbox.disabled = total === 0;
        const count = modal.querySelector('.tm-select-count');
        if (count) count.textContent = total > 0 ? `${selected} / ${total}` : '';
        // With nothing ticked, "download selected" has nothing to do: show it disabled.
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
        const modal = typeof document !== 'undefined' ? document.getElementById?.(MODAL_ID) : null;
        const active = document?.activeElement || null;
        const items = state.modalItems || [];
        const nothingSelected = !items.some((item) => item.selected);
        modal?.querySelectorAll?.('[data-action="download-selected"], [data-action="download-all"]')
            .forEach((button) => {
                const idle = button.dataset?.action === 'download-selected' ? nothingSelected : items.length === 0;
                button.disabled = disabled || idle;
            });
        if (modal?.dataset) modal.dataset.tmBusy = disabled ? '1' : '0';
        const retry = modal?.querySelector?.('[data-action="retry-failed"]');
        if (retry) retry.disabled = disabled || !(state.batchResults || []).some(result =>
            result.status === 'failed' || result.status === 'not_found'
        );
        if (!isPostMediaModalOpen(modal)) return;
        if (active?.disabled === true && modal.contains?.(active)) {
            if (parkFocusInPostMediaModal(modal)) parkedFocusControl = active;
            return;
        }
        if (disabled || !parkedFocusControl) return;
        // Hand focus back only if it is still parked on the dialog itself.
        const control = parkedFocusControl;
        parkedFocusControl = null;
        if (!control.disabled && control.isConnected !== false && active === modal.querySelector?.('.tm-modal')) {
            control.focus?.({ preventScroll: true });
        }
    }

    function updateDownloadResults() {
        const modal = document?.getElementById?.(MODAL_ID);
        if (!modal) return;
        const results = state.batchResults || [];
        const labels = {
            success: 'downloadResultSuccess', failed: 'downloadResultFailed',
            not_found: 'downloadResultNotFound', cancelled: 'downloadResultCancelled',
            queued: 'downloadResultQueued'
        };
        modal.querySelectorAll?.('[data-download-index]').forEach(node => {
            const index = Number(node.dataset.downloadIndex);
            const item = state.modalItems[index];
            const result = item && results.find(entry => entry.key === getDownloadTaskKey(item, index));
            const label = result?.status === 'success' && result.completion
                ? (result.completion === 'completed' ? 'downloadResultCompleted' : 'downloadResultStarted')
                : labels[result?.status];
            const text = result ? message(label) : '';
            if (node.textContent !== text) node.textContent = text;
            node.dataset.status = result?.status || '';
        });
        const summary = modal.querySelector?.('.tm-batch-summary');
        if (summary) {
            const counts = { success: 0, failed: 0, not_found: 0, cancelled: 0 };
            for (const result of results) {
                if (Object.hasOwn(counts, result.status)) counts[result.status] += 1;
            }
            const text = results.length ? message('downloadResultSummary', counts) : '';
            if (summary.textContent !== text) summary.textContent = text;
        }
        setBatchDownloadButtonsDisabled(state.batchDownloadInProgress);
    }


    return { ensurePostMediaModal, renderPostMediaModal, getModalItemsSnapshot, refreshOpenPostMediaModal, buildModalItemPreviewMarkup, getVideoThumbnailLayout, applyVideoThumbnailLayout, escapeHtml, getPostMediaModalFocusableControls, handlePostMediaModalKeydown, openPostMediaModal, closePostMediaModal, setModalSelection, syncSelectAllState, getModalDownloadItems, setBatchDownloadButtonsDisabled, updateDownloadResults };
}

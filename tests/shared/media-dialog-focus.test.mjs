import assert from 'node:assert/strict';
import test from 'node:test';

import { createMediaDialog } from '../../src/shared/media-dialog.js';

const MODAL_ID = 'tm-post-media-modal';

// Just enough of the picker for its focus handling: the dialog, its batch
// buttons, one list and whatever element currently has focus.
function fakePicker() {
    const page = { active: null };
    const control = (name, extra = {}) => ({
        name,
        dataset: {},
        disabled: false,
        isConnected: true,
        textContent: '',
        setAttribute() {},
        focus() { page.active = this; },
        ...extra
    });
    const dialog = control('dialog');
    const close = control('close');
    const downloadAll = control('download-all', { dataset: { action: 'download-all' } });
    const downloadSelected = control('download-selected', { dataset: { action: 'download-selected' } });
    const retry = control('retry-failed', { dataset: { action: 'retry-failed' }, disabled: true });
    const rowControls = [];
    const list = {
        children: rowControls,
        set innerHTML(value) {
            if (value === '') rowControls.length = 0;
        },
        appendChild(row) { rowControls.push(...row.controls); },
        contains(node) { return rowControls.includes(node); },
        querySelector(selector) {
            return rowControls.find((node) => node.selector === selector) || null;
        }
    };
    const insideModal = () => [dialog, close, downloadAll, downloadSelected, retry, ...rowControls];
    const modal = {
        dataset: { tmHidden: '0' },
        contains(node) { return insideModal().includes(node); },
        querySelectorAll(selector) {
            return selector.includes('download-all') ? [downloadSelected, downloadAll] : [];
        },
        querySelector(selector) {
            return {
                '.tm-modal': dialog,
                '.tm-close': close,
                '.tm-list': list,
                '[data-action="retry-failed"]': retry,
                '[data-action="download-all"]': downloadAll,
                '[data-action="download-selected"]': downloadSelected
            }[selector] || control(selector);
        }
    };
    const document = {
        get activeElement() { return page.active; },
        getElementById(id) { return id === MODAL_ID ? modal : null; },
        createElement() {
            const row = { controls: [] };
            Object.defineProperty(row, 'innerHTML', {
                set(markup) {
                    const index = /data-index="(\d+)"/.exec(markup)?.[1];
                    row.controls = [
                        control('checkbox', { tagName: 'INPUT', dataset: { index } }),
                        control('thumb', { tagName: 'BUTTON', dataset: { index, action: 'download-one' } })
                    ];
                    row.controls[0].selector = `input[data-index="${index}"]`;
                    row.controls[1].selector = `button[data-index="${index}"][data-action="download-one"]`;
                }
            });
            row.querySelector = () => null;
            return row;
        }
    };
    // One listed photo, so the batch buttons have something to act on.
    const state = { modalItems: [{ type: 'image', previewUrl: 'https://scontent.cdninstagram.com/p.jpg', selected: false }], batchResults: [] };
    const dialogApi = createMediaDialog({
        document,
        window: {},
        state,
        message: (key) => key,
        modalId: MODAL_ID,
        getCurrentDetailPostInfo: () => ({ postId: 'POST' }),
        getMediaUrlIdentity: (url) => url || '',
        getDownloadTaskKey: () => ''
    });
    return { page, modal, dialog, close, downloadAll, downloadSelected, retry, list, rowControls, state, dialogApi };
}

test('a batch that disables the focused button keeps focus on the dialog, then hands it back', () => {
    const { page, dialog, downloadAll, dialogApi } = fakePicker();
    page.active = downloadAll;

    dialogApi.setBatchDownloadButtonsDisabled(true);
    assert.equal(downloadAll.disabled, true);
    assert.equal(page.active, dialog, 'Escape and Tab still reach the dialog while it is busy');

    // Progress updates during the batch leave focus where it is.
    dialogApi.setBatchDownloadButtonsDisabled(true);
    assert.equal(page.active, dialog);

    dialogApi.setBatchDownloadButtonsDisabled(false);
    assert.equal(page.active, downloadAll);
});

test('focus the person moved during a batch is never taken back', () => {
    const { page, close, downloadAll, dialogApi } = fakePicker();
    page.active = downloadAll;
    dialogApi.setBatchDownloadButtonsDisabled(true);

    close.focus();
    dialogApi.setBatchDownloadButtonsDisabled(false);
    assert.equal(page.active, close);

    // A later idle refresh does not revive the old target either.
    dialogApi.setBatchDownloadButtonsDisabled(false);
    assert.equal(page.active, close);
});

test('a hidden picker never moves focus', () => {
    const { page, modal, downloadAll, dialogApi } = fakePicker();
    modal.dataset.tmHidden = '1';
    page.active = downloadAll;

    dialogApi.setBatchDownloadButtonsDisabled(true);
    assert.equal(page.active, downloadAll);
});

test('refreshing the list keeps focus on the same control of the same row', () => {
    const { page, dialog, rowControls, state, dialogApi } = fakePicker();
    const item = (url) => ({ type: 'image', previewUrl: url, resolvedUrl: url, selected: false });
    state.modalItems = [item('https://scontent.cdninstagram.com/a.jpg'), item('https://scontent.cdninstagram.com/b.jpg')];
    dialogApi.renderPostMediaModal();
    rowControls.find((node) => node.name === 'thumb' && node.dataset.index === '1').focus();

    dialogApi.renderPostMediaModal();
    assert.equal(page.active.name, 'thumb');
    assert.equal(page.active.dataset.index, '1');
    assert.equal(rowControls.includes(page.active), true, 'focus moved to the rebuilt row');

    // When that row is gone, focus stays inside the dialog.
    state.modalItems = state.modalItems.slice(0, 1);
    dialogApi.renderPostMediaModal();
    assert.equal(page.active, dialog);
});

test('download selected stays disabled until something is ticked, also after a batch', () => {
    const { downloadAll, downloadSelected, state, dialogApi } = fakePicker();
    const item = (url) => ({ type: 'image', previewUrl: url, resolvedUrl: url, selected: false });
    state.modalItems = [item('https://scontent.cdninstagram.com/a.jpg'), item('https://scontent.cdninstagram.com/b.jpg')];
    dialogApi.renderPostMediaModal();
    assert.equal(downloadSelected.disabled, true, 'nothing ticked when the picker opens');
    assert.equal(downloadAll.disabled, false);

    state.modalItems[1].selected = true;
    dialogApi.syncSelectAllState();
    assert.equal(downloadSelected.disabled, false);

    // A running batch keeps it disabled whatever is ticked.
    state.batchDownloadInProgress = true;
    dialogApi.setBatchDownloadButtonsDisabled(true);
    dialogApi.syncSelectAllState();
    assert.equal(downloadSelected.disabled, true);

    state.batchDownloadInProgress = false;
    dialogApi.setBatchDownloadButtonsDisabled(false);
    assert.equal(downloadSelected.disabled, false);

    // Unticking everything during or after a batch must not leave it enabled.
    state.modalItems[1].selected = false;
    dialogApi.setBatchDownloadButtonsDisabled(false);
    assert.equal(downloadSelected.disabled, true);
    assert.equal(downloadAll.disabled, false);
    dialogApi.setModalSelection(true);
    assert.equal(downloadSelected.disabled, false, 'select all enables it');
    dialogApi.setModalSelection(false);
    assert.equal(downloadSelected.disabled, true);
});

test('an empty list disables select all and download all, and a list with media enables them', () => {
    const { downloadAll, downloadSelected, modal, state, dialogApi } = fakePicker();
    const selectAll = { checked: false, indeterminate: false, disabled: false };
    const query = modal.querySelector;
    modal.querySelector = (selector) => selector === 'input[data-action="select-all"]' ? selectAll : query(selector);

    state.modalItems = [];
    dialogApi.renderPostMediaModal();
    assert.equal(selectAll.disabled, true);
    assert.equal(downloadAll.disabled, true);
    assert.equal(downloadSelected.disabled, true);
    // The batch-state refresh keeps download all off for an empty list too.
    dialogApi.setBatchDownloadButtonsDisabled(false);
    assert.equal(downloadAll.disabled, true);

    state.modalItems = [{ type: 'image', previewUrl: 'https://scontent.cdninstagram.com/a.jpg', selected: false }];
    dialogApi.renderPostMediaModal();
    assert.equal(selectAll.disabled, false);
    assert.equal(downloadAll.disabled, false);
    assert.equal(downloadSelected.disabled, true, 'still nothing ticked');
});

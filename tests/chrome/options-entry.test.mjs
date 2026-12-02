import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { DEFAULT_OPTIONS } from '../../src/shared/options.js';
import { acceptPageDisclosure, setNetworkCaptureConsent } from '../../src/shared/consent-state.js';

import {
    consumeNetworkDisclosureConfirmation,
    bootstrapOptionsPage,
    isNetworkDisclosureConfirmed,
    openNetworkDisclosure
} from '../../src/chrome/options-entry.js';

test('every advanced-capture prompt clears a previous confirmation', () => {
    let opens = 0;
    const dialog = {
        returnValue: 'confirm',
        showModal() { opens += 1; }
    };

    openNetworkDisclosure(dialog);
    assert.equal(opens, 1);
    assert.equal(dialog.returnValue, '');
    assert.equal(isNetworkDisclosureConfirmed(dialog), false);
});

function settingsFixture() {
    let release;
    let requested;
    const optionsRequested = new Promise((resolve) => { requested = resolve; });
    const delayedOptions = new Promise((resolve) => { release = resolve; });
    const stored = { options: { ...DEFAULT_OPTIONS, enableBatchMediaDownload: false, hoverScanIntervalMs: 220 }, consent: acceptPageDisclosure() };
    const nodes = new Map();
    const writes = [];
    const getNode = (id) => {
        if (!nodes.has(id)) nodes.set(id, {
            id, checked: false, value: '', disabled: false, textContent: '',
            listeners: new Map(), classList: { toggle() {} },
            addEventListener(type, handler) { this.listeners.set(type, handler); }
        });
        return nodes.get(id);
    };
    const environment = {
        document: { getElementById: getNode, querySelectorAll: () => [], documentElement: {} },
        window: { setTimeout() {} },
        chrome: {
            runtime: { getURL: (path) => `chrome-extension://test/${path}` },
            i18n: { getMessage: (key, substitutions = []) => key === 'runtimeLocale' ? 'en' : [key, ...substitutions].join(':') },
            storage: { local: {
                async get(key) {
                    if (key === 'options') { requested(); await delayedOptions; }
                    return stored;
                },
                async set(value) { writes.push(value); Object.assign(stored, value); }
            } }
        },
        async fetch() { return { ok: true, async json() { return {}; } }; }
    };
    return { environment, getNode, stored, writes, release, optionsRequested };
}

test('settings loading blocks submission and reset until stored values are rendered', async () => {
    const f = settingsFixture();
    const startup = bootstrapOptionsPage(f.environment);
    await f.optionsRequested;
    const submit = f.getNode('options-form').listeners.get('submit');
    const change = f.getNode('options-form').listeners.get('change');
    const event = { preventDefault() {}, isTrusted: true };
    assert.equal(f.getNode('options-controls').disabled, true);
    await submit(event);
    await change({ target: f.getNode('enable-copy-post-text') });
    await f.getNode('reset-options').listeners.get('click')(event);
    await f.getNode('enable-page-processing').listeners.get('click')(event);
    assert.deepEqual(f.writes, []);
    assert.equal(f.stored.options.hoverScanIntervalMs, 220);
    f.release();
    await startup;
    assert.equal(f.getNode('options-controls').disabled, false);
    assert.equal(f.getNode('hover-scan-interval').value, 220);
    assert.equal(f.getNode('enable-batch-media-download').checked, false);
    f.getNode('enable-copy-post-text').checked = false;
    await change({ target: f.getNode('enable-copy-post-text') });
    assert.equal(f.writes.length, 1);
    assert.equal(f.stored.options.enableCopyPostText, false);
    assert.equal(f.stored.options.enableBatchMediaDownload, false);
    assert.equal(f.stored.options.hoverScanIntervalMs, 220);
});

test('every settings change saves itself without a Save button', async () => {
    const f = settingsFixture();
    const startup = bootstrapOptionsPage(f.environment);
    f.release();
    await startup;
    const change = f.getNode('options-form').listeners.get('change');

    // Two quick changes are stored in order, each with the full form.
    f.getNode('enable-copy-original-link').checked = false;
    const first = change({ target: f.getNode('enable-copy-original-link') });
    f.getNode('ignore-horizontal-scroll').checked = false;
    await Promise.all([first, change({ target: f.getNode('ignore-horizontal-scroll') })]);
    assert.equal(f.writes.length, 2);
    assert.equal(f.stored.options.enableCopyOriginalLink, false);
    assert.equal(f.stored.options.ignoreHorizontalOnlyScroll, false);
    assert.equal(f.getNode('save-status').textContent, 'savedStatus');

    // An out-of-range interval is saved clamped and the field shows the stored value.
    f.getNode('background-scan-interval').value = '10';
    await change({ target: f.getNode('background-scan-interval') });
    assert.equal(f.stored.options.backgroundScanIntervalMs, 3000);
    assert.equal(f.getNode('background-scan-interval').value, 3000);

    // The advanced-capture box belongs to consent and never triggers an options save.
    const writesBefore = f.writes.length;
    assert.equal(change({ target: f.getNode('network-capture-enabled') }), undefined);
    assert.equal(f.writes.length, writesBefore);
});

test('restoring defaults also turns advanced capture off but keeps page-content consent', async () => {
    const f = settingsFixture();
    f.stored.consent = setNetworkCaptureConsent(acceptPageDisclosure(), true);
    const startup = bootstrapOptionsPage(f.environment);
    f.release();
    await startup;
    assert.equal(f.getNode('network-capture-enabled').checked, true);

    const reset = f.getNode('reset-options').listeners.get('click');
    await reset({ isTrusted: true });
    assert.equal(f.stored.consent.networkCaptureEnabled, false);
    assert.equal(f.stored.consent.pageContentProcessingEnabled, true);
    assert.equal(f.getNode('network-capture-enabled').checked, false);
    assert.equal(f.getNode('revoke-consent').disabled, false);
    assert.deepEqual(f.stored.options, DEFAULT_OPTIONS);

    // With capture already off, a second reset leaves consent storage untouched.
    const writesBefore = f.writes.length;
    await reset({ isTrusted: true });
    assert.equal(f.writes.slice(writesBefore).some((write) => 'consent' in write), false);
});

test('failed settings reads leave the form locked and never save its empty fields', async () => {
    const f = settingsFixture();
    const originalGet = f.environment.chrome.storage.local.get;
    f.environment.chrome.storage.local.get = async (key) => {
        if (key === 'options') throw new Error('storage_unavailable');
        return originalGet(key);
    };
    await assert.rejects(bootstrapOptionsPage(f.environment), /storage_unavailable/);
    await f.getNode('options-form').listeners.get('submit')({ preventDefault() {} });
    assert.equal(f.getNode('options-controls').disabled, true);
    assert.match(f.getNode('save-status').textContent, /storage_unavailable/);
    assert.deepEqual(f.writes, []);
});

test('Escape-style close cannot reuse a previous confirmation', () => {
    const dialog = {
        returnValue: 'confirm',
        showModal() {}
    };

    openNetworkDisclosure(dialog);
    // An Escape close request supplies no new result, so returnValue remains unchanged.
    assert.equal(dialog.returnValue, '');
    assert.equal(isNetworkDisclosureConfirmed(dialog), false);
    assert.equal(consumeNetworkDisclosureConfirmation(dialog), false);

    dialog.returnValue = 'confirm';
    assert.equal(isNetworkDisclosureConfirmed(dialog), true);
    assert.equal(consumeNetworkDisclosureConfirmation(dialog), true);
    assert.equal(dialog.returnValue, '');
});

test('the consent status line is never reset by static re-localization', () => {
    // static-localization.js re-localizes every data-i18n node whenever options are
    // saved; a data-i18n here would flip the status back to "Loading…" on each toggle.
    const html = readFileSync(new URL('../../extension/options.html', import.meta.url), 'utf8');
    const status = html.match(/<p id="consent-status"[^>]*>/)?.[0];
    assert.ok(status);
    assert.doesNotMatch(status, /data-i18n/);
});

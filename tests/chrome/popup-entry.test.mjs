import assert from 'node:assert/strict';
import test from 'node:test';

import { acceptPageDisclosure, setNetworkCaptureConsent } from '../../src/shared/consent-state.js';
import { DEFAULT_OPTIONS } from '../../src/shared/options.js';
import { bootstrapPopup, POPUP_FEATURE_SWITCHES } from '../../src/chrome/popup-entry.js';

function popupFixture({ consent, options = DEFAULT_OPTIONS } = {}) {
    const stored = { options: { ...options }, ...(consent ? { consent } : {}) };
    const nodes = new Map();
    const calls = [];
    const getNode = (id) => {
        if (!nodes.has(id)) {
            const classes = new Set();
            nodes.set(id, {
                id, checked: false, disabled: false, textContent: '', listeners: new Map(),
                classList: { toggle(name, force) { if (force) classes.add(name); else classes.delete(name); }, contains: (name) => classes.has(name) },
                addEventListener(type, handler) { this.listeners.set(type, handler); }
            });
        }
        return nodes.get(id);
    };
    const environment = {
        document: { getElementById: getNode, querySelectorAll: () => [], documentElement: {} },
        window: { close() { calls.push('close'); } },
        chrome: {
            runtime: {
                getURL: (path) => `chrome-extension://test/${path}`,
                async openOptionsPage() { calls.push('open-options'); }
            },
            i18n: { getMessage: (key) => (key === 'runtimeLocale' ? 'en' : key) },
            storage: { local: {
                async get(key) { return stored; },
                async set(value) { calls.push(['set', Object.keys(value)[0]]); Object.assign(stored, value); }
            } }
        },
        async fetch() { return { ok: true, async json() { return {}; } }; }
    };
    const change = (id, checked) => {
        getNode(id).checked = checked;
        return getNode(id).listeners.get('change')({ target: getNode(id) });
    };
    return { environment, getNode, stored, calls, change };
}

test('a dormant popup explains enabling and keeps feature switches locked', async () => {
    const f = popupFixture();
    await bootstrapPopup(f.environment);
    assert.equal(f.getNode('popup-enable').checked, false);
    assert.equal(f.getNode('popup-enable').disabled, false);
    assert.equal(f.getNode('popup-status').textContent, 'consentDescription');
    assert.equal(f.getNode('popup-features').classList.contains('dormant'), true);
    for (const [id] of POPUP_FEATURE_SWITCHES) assert.equal(f.getNode(id).disabled, true);
});

test('the master switch grants and revokes page consent without any other prompt', async () => {
    const f = popupFixture();
    await bootstrapPopup(f.environment);
    await f.change('popup-enable', true);
    assert.equal(f.stored.consent.pageContentProcessingEnabled, true);
    assert.equal(f.getNode('popup-status').textContent, 'consentStatusEnabled');
    for (const [id] of POPUP_FEATURE_SWITCHES) assert.equal(f.getNode(id).disabled, false);

    await f.change('popup-enable', false);
    assert.equal(f.stored.consent.pageContentProcessingEnabled, false);
    assert.equal(f.getNode('popup-features').classList.contains('dormant'), true);
});

test('revoking from the popup also turns advanced capture off, and enabling does not restore it', async () => {
    const f = popupFixture({ consent: setNetworkCaptureConsent(acceptPageDisclosure(), true) });
    await bootstrapPopup(f.environment);
    await f.change('popup-enable', false);
    assert.equal(f.stored.consent.networkCaptureEnabled, false);
    await f.change('popup-enable', true);
    assert.equal(f.stored.consent.pageContentProcessingEnabled, true);
    assert.equal(f.stored.consent.networkCaptureEnabled, false);
});

test('feature switches save only their own option and keep every other setting', async () => {
    const options = { ...DEFAULT_OPTIONS, hoverScanIntervalMs: 220, languagePreference: 'en' };
    const f = popupFixture({ consent: acceptPageDisclosure(), options });
    await bootstrapPopup(f.environment);
    assert.equal(f.getNode('popup-batch-media-download').checked, true);
    await f.change('popup-batch-media-download', false);
    assert.deepEqual(f.stored.options, { ...options, enableBatchMediaDownload: false });
    assert.equal(f.getNode('popup-batch-media-download').checked, false);
});

test('more settings opens the full options page and closes the popup', async () => {
    const f = popupFixture();
    await bootstrapPopup(f.environment);
    f.getNode('popup-open-settings').listeners.get('click')();
    assert.deepEqual(f.calls.filter((call) => typeof call === 'string'), ['open-options', 'close']);
});

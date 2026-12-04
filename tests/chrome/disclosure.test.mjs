import assert from 'node:assert/strict';
import test from 'node:test';

import { showDisclosure } from '../../src/chrome/disclosure.js';
import { createChromeDisclosureMessage } from '../../src/chrome/runtime-i18n.js';

test('real disclosure catalogs render every label in automatic and manual locales', () => {
    for (const [documentLanguage, languagePreference, expected] of [
        ['zh-TW', 'auto', '先決定是否允許頁面內容處理'],
        ['en', 'auto', 'Choose Whether to Allow Page Content Processing'],
        ['ja', 'auto', 'Choose Whether to Allow Page Content Processing'],
        ['en', 'zh-TW', '先決定是否允許頁面內容處理'],
        ['zh-TW', 'en', 'Choose Whether to Allow Page Content Processing']
    ]) {
        const fixture = createFixture();
        showDisclosure({ document: fixture.document, onAccept() {}, onDecline() {},
            getMessage: createChromeDisclosureMessage({}, {documentLanguage, languagePreference}) });
        assert.ok(fixture.root.innerHTML.includes(expected));
        assert.doesNotMatch(fixture.root.innerHTML, /\[missing:|undefined/);
    }
});

function createFixture() {
    const listeners = new Map();
    const buttons = [{ disabled: false }, { disabled: false }];
    const captureSwitch = {
        checked: false,
        disabled: false,
        addEventListener(type, listener) { listeners.set('network-capture:' + type, listener); }
    };
    const root = {
        id: '',
        innerHTML: '',
        removed: false,
        setAttribute() {},
        appendChild() {},
        remove() { this.removed = true; },
        querySelector(selector) {
            if (selector.includes('network-capture')) return captureSwitch;
            const button = selector.includes('accept') ? buttons[0] : buttons[1];
            return {
                ...button,
                addEventListener(type, listener) { listeners.set(selector + ':' + type, listener); },
                focus() {}
            };
        },
        querySelectorAll() { return [...buttons, captureSwitch]; }
    };
    const document = {
        documentElement: { appendChild() {} },
        getElementById() { return null; },
        createElement(tagName) {
            return tagName === 'div' ? root : { textContent: '' };
        }
    };
    return { buttons, captureSwitch, document, listeners, root };
}

const TEST_MESSAGES = {
    disclosureHeading: 'Choose Whether to Allow Page Content Processing',
    disclosureIntro: 'Local processing only.',
    disclosureNetworkCaptureLabel: 'Advanced network response capture',
    disclosureNetworkCaptureBadge: 'Optional',
    disclosureNetworkCaptureHint: 'Finds media URLs locally.',
    disclosureAccept: 'Agree and Enable',
    disclosureDecline: 'Not Now'
};

async function settleWith(fixture, action) {
    fixture.listeners.get(`[data-action="${action}"]:click`)({ isTrusted: true });
    await Promise.resolve();
    await Promise.resolve();
}

function showWithRecorder(fixture) {
    const calls = { accepted: [], declined: [] };
    showDisclosure({
        document: fixture.document,
        onAccept: async (consent) => { calls.accepted.push(consent); },
        onDecline: async (consent) => { calls.declined.push(consent); },
        getMessage: (key) => TEST_MESSAGES[key]
    });
    return calls;
}

test('advanced capture stays off when accepting without touching the switch', async () => {
    const fixture = createFixture();
    const calls = showWithRecorder(fixture);
    assert.match(fixture.root.innerHTML, /role="switch"/);
    assert.doesNotMatch(fixture.root.innerHTML, /\bchecked\b/);
    await settleWith(fixture, 'accept');
    assert.equal(calls.accepted.length, 1);
    assert.equal(calls.accepted[0].pageContentProcessingEnabled, true);
    assert.equal(calls.accepted[0].networkCaptureEnabled, false);
});

test('a trusted switch change opts into advanced capture together with page consent', async () => {
    const fixture = createFixture();
    const calls = showWithRecorder(fixture);
    fixture.captureSwitch.checked = true;
    fixture.listeners.get('network-capture:change')({ isTrusted: true });
    await settleWith(fixture, 'accept');
    assert.equal(calls.accepted[0].pageContentProcessingEnabled, true);
    assert.equal(calls.accepted[0].networkCaptureEnabled, true);
});

test('synthetic switch changes are reverted and never enable advanced capture', async () => {
    const fixture = createFixture();
    const calls = showWithRecorder(fixture);
    fixture.captureSwitch.checked = true;
    fixture.listeners.get('network-capture:change')({ isTrusted: false });
    assert.equal(fixture.captureSwitch.checked, false);
    fixture.captureSwitch.checked = true; // flipped without any event at all
    await settleWith(fixture, 'accept');
    assert.equal(calls.accepted[0].networkCaptureEnabled, false);
});

test('declining ignores the advanced capture switch', async () => {
    const fixture = createFixture();
    const calls = showWithRecorder(fixture);
    fixture.captureSwitch.checked = true;
    fixture.listeners.get('network-capture:change')({ isTrusted: true });
    await settleWith(fixture, 'decline');
    assert.equal(calls.accepted.length, 0);
    assert.equal(calls.declined[0].pageContentProcessingEnabled, false);
    assert.equal(calls.declined[0].networkCaptureEnabled, false);
});

test('disclosure ignores synthetic clicks and accepts trusted clicks', async () => {
    const fixture = createFixture();
    let accepted = 0;
    showDisclosure({
        document: fixture.document,
        onAccept: async () => { accepted += 1; },
        onDecline: async () => {},
        getMessage: (key) => TEST_MESSAGES[key]
    });
    assert.match(fixture.root.innerHTML, /Choose Whether to Allow Page Content Processing/);
    assert.match(fixture.root.innerHTML, /Agree and Enable/);
    const listener = fixture.listeners.get('[data-action="accept"]:click');
    listener({ isTrusted: false });
    await Promise.resolve();
    assert.equal(accepted, 0);
    assert.equal(fixture.root.removed, false);
    listener({ isTrusted: true });
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(accepted, 1);
    assert.equal(fixture.root.removed, true);
});

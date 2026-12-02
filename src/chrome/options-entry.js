import {
    acceptPageDisclosure,
    canProcessPage,
    declineOrRevokeConsent,
    normalizeConsentState,
    setNetworkCaptureConsent
} from '../shared/consent-state.js';
import { DEFAULT_OPTIONS, normalizeOptions } from '../shared/options.js';
import { getExtensionMessage } from './i18n.js';
import { localizeStoredDocument } from './package-i18n.js';
import { createChromePlatformAdapter } from './platform-adapter.js';

const IS_NODE_RUNTIME = typeof process !== 'undefined' && process.release?.name === 'node';

export function openNetworkDisclosure(dialog) {
    if (!dialog || typeof dialog.showModal !== 'function') {
        throw new TypeError('network disclosure dialog is required');
    }
    // returnValue survives showModal(), and an Escape close request may not replace it.
    // Reset it before every prompt so only this prompt's confirm button can opt in.
    dialog.returnValue = '';
    dialog.showModal();
}

export function isNetworkDisclosureConfirmed(dialog) {
    return dialog?.returnValue === 'confirm';
}

export function consumeNetworkDisclosureConfirmation(dialog) {
    if (!isNetworkDisclosureConfirmed(dialog)) return false;
    dialog.returnValue = '';
    return true;
}


export async function bootstrapOptionsPage(environment = globalThis) {
const { document, window } = environment;
const platform = createChromePlatformAdapter(environment);
const byId = (id) => document.getElementById(id);
let message = (key, substitutions) => getExtensionMessage(key, substitutions, environment.chrome);
let optionsReady = false;
byId('options-controls').disabled = true;

async function applyLocalization(languagePreference) {
    const localized = await localizeStoredDocument(
        document,
        environment,
        languagePreference ? { languagePreference } : {}
    );
    message = localized.message;
    // Localizing resets every data-i18n node, including the consent status line,
    // to its static text ("Loading…"). Render the real consent state again.
    if (optionsReady) await refreshConsent();
    return localized;
}

function readForm() {
    return normalizeOptions({
        enableCopyOriginalLink: byId('enable-copy-original-link').checked,
        enableCopyPostText: byId('enable-copy-post-text').checked,
        enableBatchMediaDownload: byId('enable-batch-media-download').checked,
        enablePerMediaDownload: byId('enable-per-media-download').checked,
        languagePreference: byId('language-preference').value,
        hoverScanIntervalMs: byId('hover-scan-interval').value,
        layoutRefreshIntervalMs: byId('layout-refresh-interval').value,
        backgroundScanIntervalMs: byId('background-scan-interval').value,
        ignoreHorizontalOnlyScroll: byId('ignore-horizontal-scroll').checked
    });
}

function writeForm(options) {
    const normalized = normalizeOptions(options);
    byId('enable-copy-original-link').checked = normalized.enableCopyOriginalLink;
    byId('enable-copy-post-text').checked = normalized.enableCopyPostText;
    byId('enable-batch-media-download').checked = normalized.enableBatchMediaDownload;
    byId('enable-per-media-download').checked = normalized.enablePerMediaDownload;
    byId('language-preference').value = normalized.languagePreference;
    byId('hover-scan-interval').value = normalized.hoverScanIntervalMs;
    byId('layout-refresh-interval').value = normalized.layoutRefreshIntervalMs;
    byId('background-scan-interval').value = normalized.backgroundScanIntervalMs;
    byId('ignore-horizontal-scroll').checked = normalized.ignoreHorizontalOnlyScroll;
}

function renderConsent(value) {
    const consent = normalizeConsentState(value);
    const enabled = canProcessPage(consent);
    const status = byId('consent-status');
    status.textContent = message(enabled ? 'consentStatusEnabled' : 'consentStatusDisabled');
    status.classList.toggle('active', enabled);
    byId('enable-page-processing').disabled = !optionsReady || enabled;
    byId('revoke-consent').disabled = !optionsReady || !enabled;
    byId('network-capture-enabled').disabled = !optionsReady || !enabled;
    byId('network-capture-enabled').checked = consent.networkCaptureEnabled;
}

async function refreshConsent() {
    renderConsent(await platform.loadConsent());
}

// Settings save as soon as they change; there is no separate Save button.
// Checkboxes and the language menu fire `change` immediately, number fields when
// they lose focus or Enter is pressed, so a half-typed number is never stored.
const AUTO_SAVED_FIELDS = new Set([
    'enable-copy-original-link', 'enable-copy-post-text', 'enable-batch-media-download',
    'enable-per-media-download', 'language-preference', 'hover-scan-interval',
    'layout-refresh-interval', 'background-scan-interval', 'ignore-horizontal-scroll'
]);
let saveQueue = Promise.resolve();
let appliedLanguage = null;
let statusTimer = 0;

function showSaveStatus(key) {
    const status = byId('save-status');
    status.textContent = message(key);
    window.clearTimeout?.(statusTimer);
    statusTimer = window.setTimeout(() => { status.textContent = ''; }, 1800);
}

// Saves run one after another so a quick series of changes lands in order.
function enqueueSave(task) {
    saveQueue = saveQueue.catch(() => {}).then(task);
    return saveQueue;
}

function saveForm() {
    if (!optionsReady) return saveQueue;
    return enqueueSave(async () => {
        const options = await platform.saveOptions(readForm());
        // Show the stored value, e.g. an out-of-range interval after clamping.
        writeForm(options);
        if (options.languagePreference !== appliedLanguage) {
            appliedLanguage = options.languagePreference;
            await applyLocalization(options.languagePreference);
        }
        showSaveStatus('savedStatus');
    });
}

byId('options-form').addEventListener('change', (event) => {
    if (AUTO_SAVED_FIELDS.has(event.target?.id)) return saveForm();
    return undefined;
});

// Enter in a number field submits the form; save instead of navigating.
byId('options-form').addEventListener('submit', (event) => {
    event.preventDefault();
    return saveForm();
});

byId('reset-options').addEventListener('click', (event) => {
    if (!optionsReady || !event.isTrusted) return saveQueue;
    return enqueueSave(async () => {
        writeForm(DEFAULT_OPTIONS);
        await platform.saveOptions(DEFAULT_OPTIONS);
        // Advanced capture is stored with consent, yet it is shown among the settings
        // as "off by default", so restoring defaults turns it off too. Page-content
        // consent belongs to its own section and is left as it is.
        const consent = await platform.loadConsent();
        if (consent.networkCaptureEnabled) {
            await platform.saveConsent(setNetworkCaptureConsent(consent, false));
        }
        // Re-localizing also re-renders the consent controls from storage.
        appliedLanguage = DEFAULT_OPTIONS.languagePreference;
        await applyLocalization(DEFAULT_OPTIONS.languagePreference);
        showSaveStatus('defaultsRestoredStatus');
    });
});

byId('enable-page-processing').addEventListener('click', async (event) => {
    if (!optionsReady || !event.isTrusted) return;
    await platform.saveConsent(acceptPageDisclosure());
    await refreshConsent();
});

byId('revoke-consent').addEventListener('click', async (event) => {
    if (!optionsReady || !event.isTrusted) return;
    await platform.saveConsent(declineOrRevokeConsent());
    await refreshConsent();
});

byId('network-capture-enabled').addEventListener('change', async (event) => {
    if (!optionsReady || !event.isTrusted) return;
    if (event.target.checked) {
        event.target.checked = false;
        openNetworkDisclosure(byId('network-disclosure'));
        return;
    }
    const consent = await platform.loadConsent();
    await platform.saveConsent(setNetworkCaptureConsent(consent, false));
    await refreshConsent();
});

byId('network-disclosure').addEventListener('close', async () => {
    if (!optionsReady) return;
    const disclosure = byId('network-disclosure');
    if (!consumeNetworkDisclosureConfirmation(disclosure)) return;
    const consent = await platform.loadConsent();
    await platform.saveConsent(setNetworkCaptureConsent(consent, true));
    await refreshConsent();
    byId('save-status').textContent = message('networkCaptureEnabledStatus');
});

try {
    await applyLocalization();
    // The status line is written only by this script. It has no data-i18n, so the
    // re-localization that follows every settings save cannot reset it to "Loading…".
    byId('consent-status').textContent = message('loadingStatus');
    const [options, consent] = await Promise.all([
        platform.loadOptions(),
        platform.loadConsent()
    ]);
    writeForm(options);
    appliedLanguage = options.languagePreference;
    optionsReady = true;
    renderConsent(consent);
    byId('options-controls').disabled = false;
} catch (error) {
    byId('save-status').textContent = message('settingsLoadFailedStatus', [error.message]);
    throw error;
}
}

if (!IS_NODE_RUNTIME) {
    void bootstrapOptionsPage().catch((error) => console.error('[Threads Plugin] Loading settings failed', error));
}

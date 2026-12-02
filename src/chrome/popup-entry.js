import {
    acceptPageDisclosure,
    canProcessPage,
    declineOrRevokeConsent
} from '../shared/consent-state.js';
import { getExtensionMessage } from './i18n.js';
import { localizeStoredDocument } from './package-i18n.js';
import { createChromePlatformAdapter } from './platform-adapter.js';

const IS_NODE_RUNTIME = typeof process !== 'undefined' && process.release?.name === 'node';

// The four page features the popup can switch; everything else stays on the
// full options page (language, advanced capture and its disclosure, timings).
export const POPUP_FEATURE_SWITCHES = Object.freeze([
    ['popup-copy-original-link', 'enableCopyOriginalLink'],
    ['popup-copy-post-text', 'enableCopyPostText'],
    ['popup-batch-media-download', 'enableBatchMediaDownload'],
    ['popup-per-media-download', 'enablePerMediaDownload']
]);

export async function bootstrapPopup(environment = globalThis) {
    const { document } = environment;
    const platform = createChromePlatformAdapter(environment);
    const byId = (id) => document.getElementById(id);
    let message = (key, substitutions) => getExtensionMessage(key, substitutions, environment.chrome);
    let ready = false;
    let queue = Promise.resolve();
    const enqueue = (task) => {
        queue = queue.catch(() => {}).then(task);
        return queue;
    };

    function render(options, consent) {
        const enabled = canProcessPage(consent);
        const master = byId('popup-enable');
        master.checked = enabled;
        master.disabled = !ready;
        // Before enabling, show what enabling means (the same disclosure text as the
        // options page); once enabled, a short status is enough.
        byId('popup-status').textContent = message(enabled ? 'consentStatusEnabled' : 'consentDescription');
        byId('popup-features').classList.toggle('dormant', !enabled);
        for (const [id, key] of POPUP_FEATURE_SWITCHES) {
            byId(id).checked = options[key] === true;
            byId(id).disabled = !ready || !enabled;
        }
    }

    async function refresh() {
        const [options, consent] = await Promise.all([platform.loadOptions(), platform.loadConsent()]);
        render(options, consent);
    }

    // One switch turns page processing on or off, exactly like the options page's
    // "Agree and Enable" and "Revoke Consent" buttons. Revoking also turns advanced
    // capture off; enabling again does not restore it.
    byId('popup-enable').addEventListener('change', (event) => {
        if (!ready) return queue;
        const enable = event.target.checked;
        return enqueue(async () => {
            const consent = await platform.loadConsent();
            await platform.saveConsent(enable ? acceptPageDisclosure(consent) : declineOrRevokeConsent());
            await refresh();
        });
    });

    for (const [id, key] of POPUP_FEATURE_SWITCHES) {
        byId(id).addEventListener('change', (event) => {
            if (!ready) return queue;
            const checked = event.target.checked;
            return enqueue(async () => {
                const options = await platform.loadOptions();
                await platform.saveOptions({ ...options, [key]: checked });
                await refresh();
            });
        });
    }

    byId('popup-open-settings').addEventListener('click', () => {
        void environment.chrome.runtime.openOptionsPage();
        environment.window?.close?.();
    });

    const localized = await localizeStoredDocument(document, environment);
    message = localized.message;
    await refresh();
    ready = true;
    await refresh();
}

if (!IS_NODE_RUNTIME) {
    void bootstrapPopup().catch((error) => console.error('[Threads Plugin] Loading popup failed', error));
}

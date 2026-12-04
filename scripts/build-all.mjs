import { buildExtension } from './build-extension.mjs';
import { buildLanding } from './build-landing.mjs';
import { buildStoreAssets } from './build-store-assets.mjs';
import { buildUserscript } from './build-userscript.mjs';

await Promise.all([
    buildUserscript(),
    buildExtension(),
    buildLanding(),
    buildStoreAssets()
]);

console.log('Built userscript, Chrome extension, demo-site privacy pages, and Store promotional assets.');

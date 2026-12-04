# Threads Plugin dual-platform architecture

## Scope and source-of-truth rule

Threads Plugin is built from one repository into two installable products:

- the root `threads-plugin.user.js` for Tampermonkey;
- the Manifest V3 extension under `dist/chrome-extension`, then the deterministic production ZIP under `artifacts`.

Runtime behavior belongs in `src/shared`. Platform adapters supply storage, clipboard, download, styling, settings, and lifecycle services. Generated bundles are outputs, not independent source files; `npm.cmd run verify:generated` rejects stale output.

The privacy policy has one source: `extension/privacy.html` for structure and the `privacy*` messages in `extension/_locales/{zh_TW,en}` for text. The policy covers only the Chrome extension, not the Tampermonkey userscript. `scripts/build-landing.mjs` renders `PRIVACY.md` (the public Store policy URL, English) and the demo site's Chinese and English privacy pages from it, so the packaged page, the demo site, and the Store policy cannot diverge. The demo site has no privacy section of its own; its privacy pages show the extension policy unchanged. Edit only that source, then run `npm.cmd run build`. The English demo page `docs/landing/en/index.html` is likewise generated from `docs/landing/index.html` and `scripts/landing-en.json`.

```text
config/targets.mjs
        │
        ├── src/userscript/metadata.mjs
        └── scripts/build-extension.mjs

src/shared/threads-runtime.js ──┬── src/userscript/entry.js
                               │        ├── src/userscript/platform-adapter.js
                               │        └── src/userscript/i18n.js (navigator locale)
                               │
                               └── src/chrome/content-entry.js (ISOLATED)
                                        ├── src/chrome/platform-adapter.js
                                        └── src/chrome/runtime-i18n.js (chrome.i18n locale)

src/shared/network-policy.js ───── src/chrome/main-capture-runtime.js (MAIN)
src/shared/capture-bridge.js  ───── MAIN → ISOLATED validated message bridge
src/shared/media-policy.js    ───── src/chrome/download-handler.js (service worker)
```

The shared tree does not call `GM_*` or `chrome.*`. Both entry points import and instantiate the same runtime. `npm.cmd run verify:generated` enforces those imports, rejects platform API leakage into `src/shared`, and requires `build-all.mjs` to invoke both product builders. This boundary prevents the two products from silently developing different media, filename, post-identity, route, or option behavior.

## Shared modules

- `threads-runtime.js` coordinates post discovery, controls, copy actions, filename construction, SPA refresh, native-share integration, capture ingestion, and hot start/stop cleanup.
- `post-text.js` owns text cleanup and extraction, with explicit callbacks for post ownership and attachment boundaries. Translation labels require an actual trailing control. Counters require either a compact absolute-positioned overlay within media bounds or a compact painted, rounded flex thread-progress badge with separate numerator, slash and denominator children. Badge candidates and their parts are excluded before merging. The verified trailing UI determines cleanup order: counter then control, or control then counter. Each type is removed once to preserve identical body words and fractions.
- `media-resolver.js` owns image URL parsing, post-bound video selection, carousel ordering, deduplication, and visual media selection.
- `media-dialog.js` owns the picker, previews, keyboard/focus behavior, translated per-item outcomes, and the explicit retry action. It receives media discovery and task execution callbacks rather than platform APIs.
- `download-tasks.js` sequences authorized work and returns per-item `success`, `failed`, `not_found`, or `cancelled` outcomes and aggregate counts. An explicit retry replaces only failed/not-found outcomes and retains prior successes. Runtime route generations, feature state and cancellation signals guard asynchronous work; switching routes, disabling batch downloads or stopping the runtime clears its in-memory results.
- `post-model.js` extracts post identity and structured media while keeping quoted, reposted, reply, and surrounding posts separate.
- `media-policy.js` validates supported HTTPS media hosts and types, removes unsafe filename characters, and produces stable filenames.
- `route-media-state.js` derives canonical route keys and media identities, caps each post at 32 URLs and the post-bound map at 160 posts (records are keyed by post code and survive SPA navigation, because logged-in Threads video is `blob:`-only), and provides monotonic generation invalidation for the userscript capture path.
- `network-policy.js` recognizes only explicit Threads GraphQL endpoints and the post-listing operation families (feed, post page, thread, profile, search, timeline; account, messaging and insights queries are excluded), rejects sensitive routes and ambiguous operation headers, enforces an absolute 2 MiB response ceiling (configuration may only reduce it), validates MIME types, and supports cancellation.
- `capture-bridge.js` creates and validates the small metadata-only MAIN-to-ISOLATED payload, including origin/source checks, route and generation binding, replay IDs, a 64 KiB payload limit, 128-record limit, 8192-character URL limit, 80-character post-ID limit, 256-valid-message/60-second rate limit, replay LRU of 256 IDs, operation, post identity, and media URL validation.
- `consent-state.js` and `options.js` normalize persisted state and make permissive state impossible to obtain from malformed input. The four user-facing page capabilities—original-link copy, post-text copy, batch media download, and per-media download—have independent booleans shared by both products; the former batch-picker key is accepted only as a migration fallback.

The per-media floating download control keeps the existing media discovery and pointer handling. Geometry is limited to the viewport, main content area and actual auto/scroll scrollports. Root HTML overflow and BODY overflow propagated to the viewport use the viewport bounds rather than a document-scrolled element rectangle. Ordinary media wrappers and named gallery regions do not become extra download eligibility rules. Scaled scrollports convert client dimensions to viewport coordinates.

A pinned sticky or fixed title row immediately preceding a body ancestor raises the upper boundary when it spans the visible media width. Title rows are applied after all scrollport bounds are known, including nested scrollports below the viewport top. The control hides when its media leaves that area. Immediate scroll/resize handling updates only the active control's geometry; the existing throttled refresh retains media validation and classification. Activation validates the bounds again, and route transitions clear the active control.

Expanded images resolve bounds only up to their nearest dialog viewer, including the viewer's own scrollport. Background post-column ancestors and backdrop siblings outside that viewer do not contribute title rows or clipping bounds. The same scope is used for layout and click-time validation.

## Userscript runtime

`src/userscript/entry.js` creates the shared runtime with the userscript adapter. The adapter is the only userscript layer that touches Tampermonkey APIs. It supplies `GM_addStyle`, downloads, cross-origin requests, storage, settings menu commands, clipboard access, and `unsafeWindow` access for the legacy same-page capture path.

Userscript settings use one storage key per option so different tabs do not overwrite unrelated edits. The old settings snapshot is retained as migration input for options not yet saved individually. Runtime menu actions write only their changed option; an explicit reset writes all defaults. Returning focus or visibility to a tab reloads persisted settings and refreshes its controls and menu. This uses the existing grants, and its listeners are removed when the returned userscript runtime is stopped.

The build creates a self-contained strict-mode IIFE with metadata generated from `config/targets.mjs`. There is no `@require`. The generated file retains the public raw update/download URLs, four Threads matches, the reviewed grants, and the reviewed media-host connect list.

Disposing the runtime restores wrapped page APIs, removes styles and controls, unregisters settings commands exactly once, aborts or invalidates deferred work, clears timers and route/media state, and prevents late downloads after stop. The userscript increments a monotonic capture generation synchronously on every observed route transition, so even an A→B→A transition invalidates responses that began on the earlier A generation.

## Chrome execution worlds

The toolbar button opens `popup.html`: one switch that grants or revokes page-content consent (the same transitions as the options page buttons) and the four page-feature switches, plus a link to the full options page. Advanced capture, language, and timing stay on the options page so advanced capture keeps its own disclosure. Settings save as soon as they change on both pages.

The options page starts with its settings fieldset and consent buttons disabled. It unlocks only after localization, options, and consent have loaded and the stored values have been rendered. Event handlers also reject actions before this point; a failed read leaves the page locked rather than saving its initial empty fields.

### ISOLATED content script

`src/chrome/content-entry.js` is the owner of consent, disclosure, shared runtime startup, route reconciliation, and bridge validation. It starts at `document_start`, but page processing remains dormant until disclosure consent is accepted. Login, account, challenge, messages, OAuth, privacy, security, and settings routes are fail-closed.

Consent and route changes pass through a latest-value lifecycle queue. A revoke or sensitive navigation also performs an immediate local stop before queued asynchronous work completes. Starting a runtime rechecks the latest consent, route, URL, and disposed state around asynchronous boundaries so an obsolete start cannot win after a stop.

The content entry also injects the page runtime's message formatter. In automatic mode, `src/chrome/runtime-i18n.js` resolves the current Threads document language first, records the last supported result for extension-owned pages, and uses packaged `chrome.i18n` only when no Threads language has been observed. A manual `en` or `zh-TW` preference overrides both sources. Unsupported document languages resolve to the English catalog. The content observer watches the root `lang` attribute and refreshes existing runtime controls without requiring a Chrome restart. Options and privacy pages load the selected packaged `_locales` catalog through `src/chrome/package-i18n.js`; the userscript retains its independent navigator-based locale selection.

The bridge listener is installed before the content script asks the service worker to inject or reconcile MAIN capture, so no separate unbounded early-message queue is needed. The content script issues a fresh route-generation token and answers the MAIN script's bounded `READY` handshake; bridge records must carry the current token as well as the current canonical route.

### MAIN capture script

`src/chrome/main-world-capture.js` installs `main-capture-runtime.js` only after the separately confirmed network-capture option is active. It wraps page `fetch` and XHR only for that opt-in period. Classification happens before response inspection; only known feed/post operations and endpoints are eligible.

Inspection works on a clone or XHR response and is bounded by size and MIME checks. The response ceiling is always 2 MiB even when a caller supplies a larger option; options may only tighten the limit. Stop, revoke, route change, or generation invalidation aborts pending reads and prevents parsing or posting late records. XHR reuse replaces old listeners, duplicate operation headers become conflicts, and repeated script injection retains a single STOP listener.

The controller is stored behind a non-configurable, non-writable window property. An authoritative disable/revoke invokes its terminal revoke path from the extension service worker in MAIN world: it restores fetch/XHR, aborts pending inspection, removes listeners, and permanently locks that controller for the current document. Page code, a swallowed same-page STOP signal, or repeated packaged injection cannot reactivate it. Re-enabling advanced capture in that tab requires a reload or new document.
Hook installation is transactional: fetch, XHR, history, and navigation hooks either become active as one owned installation or every earlier mutation is rolled back. The frozen controller also rejects re-entrant installation attempts and stops a partially constructed installation if revocation occurs during setup, so hostile page accessors cannot leave an untracked wrapper behind.


MAIN invalidates its active generation synchronously when history/navigation changes and requests a new token through `READY`. Because a request retains the generation present at classification, an A→B→A transition cannot make a response from the first A current again. The content-issued token also keeps MAIN and ISOLATED aligned when capture is injected into an already-running page.

The MAIN script posts only sanitized media records and protocol metadata to the same window. Raw GraphQL response bodies never cross the bridge.

Video records may also carry an image-policy-validated `previewUrl`. Carousel children retain the containing post identity, and the runtime uses poster associations to reconcile offscreen thumbnails with video slots. Partial responses cannot downgrade an already resolved video to its poster image; these associations remain within the existing bounded route-scoped media cache.

### Extension service worker

`src/chrome/service-worker.js` reconciles the opt-in dynamic MAIN registration on install, startup, storage changes, and explicit content-script synchronization. Registration is compared against a canonical descriptor and repaired when any match, file, execution world, timing, frame, or persistence field drifts. On authoritative disable/revoke, it executes the terminal MAIN revoke in the sender tab before unregistering future capture.

Download messages are accepted only from this extension, a non-negative tab ID, the top frame, a supported non-sensitive Threads URL, and an accepted consent state. Media URL, host, type, and filename are revalidated before `chrome.downloads.download` runs. A restarted worker reconstructs all required state from packaged code plus `chrome.storage.local`; no in-memory worker state is authoritative. A deterministic integration test exercises worker disposal/recreation and verifies capture-registration reconciliation and subsequent download handling; real Chrome service-worker termination/restart remains a separate manual gate.

Chrome download initiation returns an ID immediately. The adapter polls only that document's owned download through the worker, reports completion only after Chrome reports `complete`, and reports interruptions as failures. Temporary ownership metadata in `chrome.storage.session` allows reconciliation after worker suspension without storing media URLs or filenames. Cancellation is limited to owned downloads. Tampermonkey direct-download callbacks retain their manager semantics; its anchor/blob fallback records `completion: started` and displays that the file was handed to the browser, without claiming verified completion.

## Consent and data lifecycle

There are two independent gates:

1. Page-content consent permits DOM processing and user-invoked copy/download controls.
2. Advanced network capture is off by default and requires its own opt-in: an unchecked switch in the first-run disclosure (counted only from a trusted change event, and applied only together with acceptance) or the confirmation dialog on the options page.

Declining records an answered-but-disabled state, so the disclosure does not loop. Revoking clears both permissions. On stop, plugin DOM, styles, observers, event listeners, menu registrations, timers, pending operations, replay IDs, post contexts, media maps, and route state are removed or invalidated. Sensitive navigation stops page processing and capture before the normal reconciliation queue.

Persistent extension storage contains normalized feature, interaction-behavior, timing, and interface-language options, the last supported Threads document locale, and consent. Parsed post/media records stay in tab memory; clipboard and downloaded-file retention are controlled by the operating system and Chrome, as disclosed in `PRIVACY.md`.

## Build, test, and release flow

`npm.cmd run build` generates both products, the demo-site pages, and the deterministic Store promotional images (small tile and marquee). `npm.cmd run verify` rebuilds and then checks userscript metadata/runtime bootstrap, MV3 structure and policies, documentation, tests, and source-to-output freshness. `npm.cmd run package:extension` rebuilds the extension and writes a sorted, fixed-timestamp ZIP plus SHA-256 file. `npm.cmd run verify:package` rejects unsafe, duplicate, missing, extra, empty, or byte-stale ZIP entries.

Store release gates are intentionally distinct from normal development verification. `npm.cmd run verify:docs:release` also requires valid real-product screenshots and, when the owner's local release records are present, a public privacy URL, all manual checks, and all sign-off fields. An unchecked human gate must remain visible and cannot be converted into an automated pass.

Release evidence (test matrix, manual real-browser checklist, and Store listing draft) is kept outside the public repository; `verify:docs` checks those records only when they are present.

`npm.cmd run test:browser` loads the actual built extension into an isolated persistent Chromium profile and exercises synthetic Threads pages with real content scripts, service worker, extension storage and clipboard. Coverage includes mixed carousels, reply ownership, SPA navigation, language/theme switching and consent revocation. See `tests/browser/README.md` for setup and scope. Offline fixtures make browser behavior repeatable; live Threads and the installed Tampermonkey manager remain separate release checks.

## Security and maintenance invariants

- Permissions, Threads matches, userscript grants, and connect hosts are explicit allowlists.
- No runtime remote code, `eval`, telemetry, developer backend, credential access, or private-message processing is permitted.
- DOM discovery is scoped to the relevant post; structured records are scoped by post identity and retained in a bounded LRU across SPA routes.
- When a download control is activated for a post with no cached media record, the shared runtime re-requests that post's canonical same-origin permalink (`buildPostRefetchUrl`, 10 s timeout, one request per post per 30 s, never on sensitive routes), extracts only its inert `application/json` script text (`extractInlineJsonScriptTexts`), and feeds it through the same structured-record parser. Nothing from the fetched page is executed or inserted into the document.
- Capture is opt-in, operation-allowlisted, bounded by fixed response/bridge/schema/cache/rate limits, cancellable, same-origin bridged, replay-resistant, generation-bound, and immediately stoppable.
- Download authority is rechecked in the service worker; content-page input is never trusted by itself.
- Every async lifecycle boundary must recheck stop/consent/route generation before creating UI, parsing data, or writing a file.
- Generated artifacts must match source, and the production archive must match the freshly built extension byte for byte.
- Commit, push, merge, tag, Release creation, Greasy Fork update, and Chrome Web Store upload or publication remain owner-authorized actions outside the build pipeline.

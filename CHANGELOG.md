# Changelog

All notable changes to this project are documented in this file.

## [Unreleased]

### Fixed

- The "Original Link" action in the Threads share sheet no longer disappears 12 seconds after the sheet opens. The timeout now only limits the wait for the sheet to appear; once the action is shown it stays until the sheet closes, the route changes, or the user clicks outside or presses Escape. Previously the native "Copy link" shifted into its place, so a late click copied the tracking link.

### Changed

- The privacy policy now states that it covers only the Chrome extension, not the Tampermonkey userscript. The demo website section is removed, so the packaged page, `PRIVACY.md`, and both demo-site privacy pages show the same extension-only policy.
- Privacy policy wording now matches current behavior: consent can be enabled or revoked from the toolbar popup, opening the media download panel can trigger the one-time post-page lookup, the authoritative capture stop applies to open Threads tabs, and stored options include interaction-behavior settings.

## [5.4.0] - 2026-12-02

### Added

- Toolbar popup with one switch to enable or pause the extension on Threads, the four page-feature switches, and a link to the full settings. It replaces opening the options page directly from the toolbar button and needs no new permission.
- English demo page generated from the Chinese page and chosen automatically from the browser language. `PRIVACY.md` and both demo-site privacy pages are rendered from the extension's privacy policy so every copy stays identical; the policy now also covers the interactive demo website.
- Social preview cards for the demo site, and two easter eggs (the reply dialog decorations and the share recipient search).

### Changed

- Redesign the media picker as a themed thumbnail grid that follows the page's light or dark theme; a thumbnail click downloads that item, and the open-preview button is clearly visible. The dialog title is now "Threads Plugin" and the post ID is hidden.
- Restyle the options page to match the media picker: monochrome cards that follow the device theme, switches with feature icons instead of checkboxes, the consent state first, plain-language descriptions, and performance tuning moved into a collapsed Advanced section.
- Options save as soon as they change, so the Save Settings button is gone; number fields save when they lose focus or Enter is pressed, and out-of-range values show their clamped stored value.
- Use Taiwan-standard wording and consistent names across the plugin and demo site: "原始連結" (Original Link) for the tracking-free link, "下載面板" for the batch picker, "下載全部／下載選取項目" for its buttons and "隱私權政策".
- Demo site: serve the demo photo as a 1000px WebP shown at a more compact size, align replies with the Threads layout, enlarge the feature icons, and match demo download filenames to the plugin's UTC timestamp format.
- Clarify eligible capture queries and browser-managed login cookies during media lookup in the privacy policy.

### Fixed

- Clicks in the open media picker no longer trigger full-page rescans, which made selecting items lag, and timed scans pause while the picker is open.
- Restoring defaults now also turns advanced network capture off (its default) while keeping page-content consent.
- The options page consent status no longer falls back to "Loading…" after a setting is saved, defaults are restored or the interface language changes.

## [5.3.5] - 2026-11-12

### Fixed

- Resolve video URLs reliably without reloading. Logged-in Threads plays video through `blob:` URLs, so the download URL can only come from structured post data. Post-bound media records now survive SPA navigation (still capped at 160 posts and 32 URLs per post) instead of being cleared on every route change, and a post whose single video is cached under several signed CDN URLs resolves through its structured record.
- Advanced network capture now matches live Threads traffic: GraphQL JSON served as `text/javascript` is inspected, the current query families (for example `BarcelonaFeedPaginationDirectQuery`, `BarcelonaPostPageTargetQuery`, `BarcelonaProfileThreadsTabRefetchableDirectQuery`) are recognized by shape while account, messaging and insights queries stay excluded, and a response preloaded before a navigation commits is kept and delivered under the next route state rather than discarded. Sensitive routes still stop inspection.
- When a user asks for a video the page data does not hold, re-request that post's own permalink once (same origin, at most one request per post per 30 seconds, never on sensitive routes) and read its inline JSON, then continue the download. Both products do this only after a click on a download control.
- Replace the outdated "play the video once" hint, which cannot help with `blob:` playback, with guidance that works (open the post or reload), and stop reloading `blob:`-backed players while resolving.
- Resolve videos embedded from Instagram. A Threads post that links an Instagram reel carries the video under `linked_inline_media` with its own Instagram shortcode, so the record was filed under that shortcode and never found for the Threads post; it now keeps the Threads post identity.
- Download videos from the fullscreen media viewer. The viewer renders in a dialog outside every post block at `/@author/post/CODE/media`, so its media could not be tied to a post and `blob:` videos had no URL to resolve; the viewer route now supplies the post identity (and the correct author, post code and timestamp for filenames).
- Keep the "Clean Link" share action in its own cell. The share sheet now lays actions out in a row with one wrapper per action, and the injected item was stacked inside the native "Copy link" cell; it now mirrors the wrapper and sits beside it.
- Resolve the right video from the floating button on multi-video posts: on the page by the poster image mounted under each `blob:` player, and in the fullscreen viewer by slide position, used only when every mounted slide agrees with the structured record slot for slot. Any mismatch leaves the previous behaviour (no download) unchanged.

### Changed

- Update the packaged privacy policy, both locale catalogs, the store listing, and the security review to describe the operation-family check, post-bound media retention across in-site navigation, and the user-initiated same-origin post-page lookup.

## [5.3.4] - 2026-11-08

### Fixed

- Keep the floating media download button below Threads' pinned title row and inside the main content area; hide it when its media leaves that area. Preserve the existing hover discovery for all supported media, including repeated document scrolling, root/body viewport overflow, media overlays and positioned wrappers. Scroll limiting updates geometry without repeating media classification.
- Bound expanded-image downloads to their own viewer, so the background post column and full-screen backdrop do not suppress the floating download button or block its activation.

## [5.3.3] - 2026-11-04

### Fixed

- Exclude Threads' automatic-translation attribution row (for example `原文：英文 · 查看原文`) from copied post text in both products when the row is nested as the last line of the author block; body text in the body color is still kept.

## [5.3.2] - 2026-10-11

### Fixed

- Exclude colored author badges beside reply timestamps from copied post text in both products, while preserving the same words and line breaks in the body.

## [5.3.1] - 2026-10-01

### Fixed

- Preserve body text ending in translation words or fractions; remove trailing UI only when supported by DOM evidence.
- Exclude static split thread-progress badges (`1/N`) from long posts and continuation replies, with translation controls before or after the badge; clean each UI type once while retaining identical body words and fractions.
- Save Tampermonkey options independently so edits in different tabs do not overwrite unrelated settings, and synchronize controls and menus when returning to a tab.
- Disable Chrome settings and consent controls until persisted settings have loaded; failed reads cannot save the form's initial empty values.
- Recognize rounded/minified Threads share SVG coordinates within the existing structural checks so Japanese and other interface languages retain post-text and clean-link tools.
- Exclude Threads music cards and sibling lyrics by DOM containment, including lyrics scrolled above the playback control and shared text wrappers; retain the author's caption and song lists in both products.

## [5.3.0] - 2026-09-20

### Added

- Show individual batch-download results and let users retry only failed or unresolved items while retaining successful results.
- Add installed-extension Chromium regression tests for mixed media, reply-detail ownership, SPA navigation, language/theme changes and consent revocation.
- Cover all 16 feature-switch combinations, empty media and repeated dialog interactions; retain a JSON test report and repeatable live-browser checks.

### Changed

- Extract post text, media resolution, download task sequencing and the media dialog into shared modules used by both products.
- Track Chrome download completion and interruption through document-owned download IDs; keep temporary ownership metadata in session storage so service-worker suspension does not lose ownership.
- Distinguish verified download completion from Tampermonkey's blob fallback being handed to the browser.

### Fixed

- Preserve individual failures in batch results and cancel stale batch work after route changes, feature disablement or runtime shutdown.
- Render the media-not-found count in English and Traditional Chinese batch summaries on both platforms instead of exposing an unresolved placeholder.

## [5.2.2] - 2026-09-09

### Fixed

- Follow Threads light/dark theme colors for post download, copy-text and copy-link icons and their hover backgrounds in both products.
- Protect updated icon colors from older co-installed builds' fixed light-color styles.

## [5.2.1] - 2026-09-08

### Fixed

- Match numbered Instagram poster assets across generic and regional CDN hosts, so IG video covers with different rendition/cache parameters merge into the confirmed video instead of remaining as extra photos.

- Keep post-owned IG embedded players in batch discovery outside the viewport and replace structured poster entries with confirmed MP4 media.

- Render the Chrome page-consent disclosure from the packaged extension catalogs, respecting automatic/manual language selection instead of displaying missing keys from the shared media-tool catalog.

- Preserve carousel video ownership and validated poster associations so offscreen video thumbnails keep their video type, URL and slot when reopening the media picker or receiving partial carousel data.
- Keep detail tools on the addressed reply when its action row is below the viewport, instead of moving copy/link controls and the media picker onto the visible parent post.

- Wait for clipboard writes to finish before showing success for post text and clean links in both the Chrome Extension and Tampermonkey userscript.
- Show a localized retry message when clipboard access fails or is unavailable, and suppress stale feedback after navigation or runtime shutdown.
- Keep the native share menu open when copying its clean-link action fails so the user can retry.

## [5.2.0] - 2026-08-24

### Added

- Added four independent, live-updating feature controls for original-link copy, post-text copy, batch media download, and per-media download buttons in both the Tampermonkey menu and Chrome Extension options page.
- Added automatic migration from the previous batch-picker preference to the new batch-download setting.
- Added an Automatic / Traditional Chinese / English interface-language setting for the Chrome Extension.

### Fixed

- Fixed Chrome Extension controls, options, and privacy pages staying in Chinese after Threads switched to English or Japanese. Automatic mode now follows the live Threads document language, persists the last supported locale for extension-owned pages, and falls back to English for untranslated languages without requiring a Chrome restart.
- Prevented a pending batch-media resolution from starting a download after the batch feature is disabled.
- Prevented Chrome content startup from missing a feature or language setting change between its initial storage read and change subscription.
- Recognized Japanese and Chinese playback-control labels when identifying image-backed video thumbnails.

## [5.1.0] - 2026-08-13

### Added
- Added deterministic `package:handoff` / `verify:handoff` commands for moving a dual-platform source snapshot, documentation, tests, generated products, Store assets, and production Chrome ZIP without `.git`, `node_modules`, or stale manual extraction directories.

- Added a shared-source build that generates both the Tampermonkey userscript and a Manifest V3 Chrome Extension.
- Added a first-run content-processing disclosure, persistent decline, options-page consent controls, and live revocation across open Threads tabs.
- Added an optional second-consent MAIN-world network resolver using dynamic packaged content-script registration and a bounded validated media-record bridge.
- Added a service worker that revalidates sender, frame, origin, consent, media URL, media type, and filename before starting downloads.
- Added Chrome options, packaged privacy policy, original extension icons, Store permission/listing drafts, deterministic production ZIP tooling, and a manual clean-profile test matrix.
- Added Chrome adapter, consent, registration, bridge, service-worker, sensitive-route, and local-browser E2E coverage.
- Added separate daily and release documentation gates so pending public privacy hosting, manual sign-off, and Store screenshots cannot be mistaken for submission readiness.
- Added a deterministic, original 440×280 Store promotional tile generated from the packaged product icon.
- Added `docs/ARCHITECTURE.md`, `docs/TEST_MATRIX.md`, and `docs/store-listing.md` as traceable architecture, lifecycle, automated-evidence, manual-gate, Store-metadata, and completion-boundary ledgers.
- Added `docs/SECURITY_REVIEW.md` as the executive Critical/High-risk and Chrome Web Store Go/No-Go ledger; pending live-browser and publication gates remain explicit blockers.
- Added a focused `test:e2e` gate that binds the current built content bundle to the local fixture and runs Chrome disclosure, lifecycle, MAIN-stop, and download-boundary contracts.
- Added deterministic performance counters/tests for MutationObserver filtering, full-refresh coalescing, response parse count, route-cache reset, and runtime resource cleanup.
- Added deterministic service-worker disposal/recreation coverage for registration reconciliation and post-restart download handling.

### Changed

- Reduced the default full media fallback scan from 12 seconds to 5 seconds; DOM mutations still trigger the faster event-driven path.
- Refocused `README.md` on user-facing features, installation, usage, and privacy, while keeping detailed engineering guidance outside the public README.
- Moved the existing feature runtime under `src/shared` with explicit `start`, `stop`, option update, and captured-media ingestion lifecycle methods.
- Made `package.json` the single product-version source and centralized website/permission allowlists.
- Chrome page processing now remains dormant until consent and does not start on login, account, challenge, direct-message, OAuth, security, privacy, or settings routes.
- Options/disclosure visual design now uses an original near-black and cobalt product identity with dark-mode, keyboard-focus, zoom, and reduced-motion support.
- Route capture now uses a content-issued generation handshake in Chrome and a monotonic generation in the userscript, preventing stale A→B→A fetch/XHR responses from becoming current again.
- Options and release documentation now state that re-enabling advanced capture in an already-open tab requires a reload/new document; the UI no longer claims that a stopped document automatically resynchronizes.

### Fixed

- Restored direct DOM image discovery and hover-download buttons after the shared URL normalizer gained an optional base-URL parameter that conflicted with `Array.map` callback arguments.
- Prevented continuous Threads DOM mutations from indefinitely postponing media discovery, rescanned reused inline-script nodes when their payload changes, and refreshed an already-open media picker when late images or videos arrive.
- Fixed Threads image downloads when trusted CDN renditions use `.heic` or `.heif` paths, including JPEG-transcoded carousel images that previously produced an empty media picker.
- Restored the userscript update and download metadata to the existing Greasy Fork endpoint for script 584182.
- Fixed the media picker keyboard contract so focus enters the dialog, Tab and Shift+Tab remain trapped, Escape closes it, and focus returns to the opener.
- Fixed clean post links for Threads usernames beginning with an underscore; URL identity is now preserved while filenames remain sanitized independently.
- Fixed hover-download post identity for real detail-page carousel media nested more than twenty DOM ancestors deep without weakening quoted/reply isolation.

### Security

- Sensitive-route detection now repeatedly decodes and canonicalizes path aliases fail-closed, including encoded message routes, before DOM processing, capture, or downloads can proceed.
- Post and bridge identity keys preserve valid edge underscores without filename-sanitizer collisions; nested/multi-ID post boundaries fail closed instead of borrowing quoted or reply media.
- Media-dialog trusted actions are bound to immutable control identities, so hostile page DOM attribute changes cannot turn selection controls into privileged batch downloads.
- Capture synchronization now fails closed on service-worker errors and rechecks consent immediately before MAIN injection, preventing a revoke-during-enable stale injection race.
- Threads permalink parsing now requires an exact HTTPS Threads origin, safe port/credentials, and canonical post path.
- Advanced capture is off by default, separately disclosed, restricted to packaged code and exact Threads hosts, and unregisters/stops on disable or revocation.
- Authoritative service-worker disable/revoke permanently locks the frozen MAIN controller for the current document, so hostile page code or reinjection cannot restart capture before a reload/new document.
- The same-page bridge enforces source, origin, marker, version, exact schema, operation allowlist, current route/generation, replay prevention, 64 KiB payload, 128 records, 8192-character URLs, 80-character post IDs, 256 valid messages per 60 seconds, a 256-entry replay LRU, bounded route caches, and media URL policy. Its listener is installed before injection and the MAIN `READY` handshake avoids an early-message queue.
- Network response inspection has a hard 2 MiB ceiling; configuration can tighten but cannot raise that limit.
- The extension does not request `tabs`, `activeTab`, `webRequest`, `webRequestBlocking`, `cookies`, `nativeMessaging`, `<all_urls>`, or remote code.
- MAIN fetch/XHR/history hook installation is now transactional and rolls back every earlier page mutation if any hostile getter, setter, or non-writable prototype member rejects setup.
- The frozen MAIN controller now rejects re-entrant installation and cleans up when revocation occurs during setup, preventing a page accessor from leaving an untracked capture wrapper after terminal revoke.
- Dependency audit reports zero known vulnerabilities at the Phase 7 checkpoint.

### Compatibility

- Chrome Extension minimum version is Chrome 111. Dynamic MAIN-world content scripts require Chrome 102+, leaving margin within the declared minimum.
- Real clean-profile unpacked installation and signed-in Threads parity checks remain required before publishing.

## [5.0.0] - 2026-08-11

### Added

- Added first-frame video thumbnails with portrait, landscape, and square aspect-ratio handling when Threads does not provide a poster.
- Added structured carousel ordering so offscreen or cache-only media can return to their original post slots.
- Added regression coverage for privileged metadata allowlists, version synchronization, synthetic user events, route and post isolation, MIME limits, download watchdogs, batch locking, carousel ordering, and hover-download filenames.

### Changed

- Restricted media downloads to HTTPS URLs on approved Threads, Instagram, CDN Instagram, and FBCDN hosts with explicit media extensions.
- Limited fetch and XHR response inspection to known Threads operations, non-sensitive routes, inspectable MIME types, and bounded response sizes.
- Made structured carousel slots authoritative while using DOM media only for matching previews and genuine DOM-only fallbacks.
- Changed the blob fallback to anonymous requests and independent progress-aware timeout handling.
- Updated repository verification to read the version from `package.json` and exactly compare `@grant`, `@connect`, and `@match` allowlists.

### Fixed

- Fixed active image and video downloads being aborted by a fixed-duration watchdog while progress was still being reported.
- Fixed blob fallback accepting missing or conflicting media MIME information.
- Fixed permission and security failures falling through to a less restricted download path.
- Fixed media from previous routes, adjacent feed posts, replies, reposts, or quoted posts being selected as another post's fallback.
- Fixed mixed image/video pickers losing videos, misordering carousel items, or showing all video previews as landscape.
- Fixed the first carousel image being appended twice when its structured and cached URLs differed only by `ig_cache_key`.
- Fixed legitimate duplicate carousel slots being collapsed when they intentionally shared the same media URL.
- Fixed post-level representative media being added before the authoritative carousel sequence, which could make the first carousel image appear twice.
- Fixed a later DOM media preview being attached to an earlier cache-only carousel slot.
- Fixed hover downloads on deeply nested feed carousels falling back to `unknown_` filenames.
- Fixed a global click debounce causing the first click on another idle media button to be ignored; per-button busy state now prevents duplicates without swallowing valid downloads.
- Fixed Threads music attachment lyrics being appended to copied post text; text extraction now stops before the music player while preserving the author's caption.

### Security

- Privileged clipboard and download actions now require a trusted, route-bound user activation token.
- Media URL validation rejects extension smuggling, embedded credentials, unexpected ports, and unapproved hosts.
- Network inspection avoids private message, login, account, security, and settings routes and does not send captured content to external services.

### Compatibility

- Valid media URLs without a recognizable path extension remain unsupported and will be rejected before download; this conservative rule avoids treating arbitrary signed endpoints as media.
- Anonymous blob fallback may not download private media that requires authenticated cookies. `GM_download` redirect and credential behavior still depends on the installed userscript manager and should be checked manually before publishing.

## [4.8.2] - 2026-06-24

### Added

- Added Greasy Fork and GitHub publishing metadata: `@license`, `@homepageURL`, and `@supportURL`.
- Added README, changelog, and MIT license for public release.
- Added a static verification script for metadata, permission scope, core feature entry points, and obvious privacy risks.

### Changed

- Renamed the release userscript to `threads-plugin.user.js`.
- Kept `@connect` scoped to Threads, Instagram, CDN Instagram, and FBCDN related domains.

## [4.8.1] - 2026-06-24

### Added

- Added single image download.
- Added single video download.
- Added post media picker modal for batch download and resource selection.
- Added per-post copy text button.
- Added direct clean-link copy button.
- Added clean-link copy item inside the native Threads share menu.

### Fixed

- Fixed quoted-post detection so inner quoted posts do not accidentally use the outer post.
- Fixed duplicate copy icon behavior in quoted posts.
- Improved text extraction for long posts, multi-node text, translations, tags, and carousel counters.

### Changed

- Adjusted button spacing, alignment, and icon styling to better match the Threads UI.
- Reduced background UI healing frequency and limited expensive refresh work during scroll.
- Cached detail-page DOM lookup, URL regex results, image URL lookups, and video URL lookups.
- Scanned inline scripts only once and reduced repeated JSON media traversal.
- Ignored plugin-owned DOM mutations in the MutationObserver.

### Security

- Removed broad `@connect *` permission.
- Verified there is no analytics/tracking code, remote JavaScript loading, `eval`, `new Function`, cookie access, storage access, or `sendBeacon` usage.

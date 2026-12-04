# Threads Plugin 5.1.0 test matrix

> Historical 5.1.0 release evidence. For 5.2.0, the owner has initially confirmed the new language selection and four independent feature controls on 2026-08-24, and the automated suite has been rerun locally. This does not replace a new exact-ZIP clean-profile matrix, service-worker restart check, Tampermonkey regression run, checksum, or final release sign-off.

## 5.4.1 checkpoint — 2026-12-05

This checkpoint records the 5.4.1 rebuild that adds the redesigned first-run
disclosure (the monochrome look shared with the media picker and options page,
the Threads light/dark theme, and the embedded extension icon) and its optional
advanced-capture switch. The version stays 5.4.1. It does not change the
historical release sign-off below.

| Gate | Evidence |
| --- | --- |
| Dual-platform build, contracts and generated freshness | `npm.cmd run verify` passed; userscript, extension bundles, locale catalogs, `PRIVACY.md`, both demo-site privacy pages and the generated English demo page all match their sources |
| Node behavior and security regression suite | 343 tests passed, 0 failed, 0 skipped, including four new disclosure tests: the switch is off by default, a trusted change opts in together with page consent, a script-set switch or synthetic change event is reverted and never opts in, and declining ignores the switch |
| Chrome integration suite | `npm.cmd run test:e2e` passed all 54 tests |
| Installed-extension Chromium regression | `npm.cmd run test:browser` passed all 16 cases in 1.1 minutes against the freshly rebuilt `dist/chrome-extension`; `artifacts/browser/report.json`: 16 expected, 0 unexpected, 0 skipped, 0 flaky; duration 65495.785 ms; run began 2026-12-05 00:44 Asia/Taipei |
| First-run disclosure fixture flows | Playwright with real pointer input against the built `content.js` and the e2e Chrome mock: switch on + "同意並啟用" stores page consent and advanced capture; accepting without touching the switch leaves capture off; a script-set switch followed by a synthetic `change` event is reverted and capture stays off; switch on + "暫不啟用" leaves both off. Dark and light themes, English, and a 375 px viewport rendered without page errors |
| Floating download hover regression | `npm.cmd run test:hover`: one of three runs passed all 10 runtime and generated-userscript cases; the other two failed intermittently at the same expanded-view button bounding-box check (`tests/browser/hover-download-regression.mjs:173`, once in `runtime/scaled-scrollport`). The step exercises `src/shared/threads-runtime.js` and `threads-plugin.user.js`, neither of which changed in this build, so it is recorded as a pre-existing intermittent failure, not a regression |
| Production ZIP | `npm.cmd run package:extension` and `npm.cmd run verify:package` passed for `artifacts/threads-plugin-chrome-5.4.1.zip`, SHA-256 `769478000d1aa5b762748712aa30453588e516784e141deb00ba30efa6acf9cf` |
| Diff hygiene | `git diff --check` passed |

Owner update, 2026-12-05: the owner reported that manual testing of this
build is complete, including the new first-run disclosure in both themes and
its advanced-capture switch (switch on, switch off, and switch on followed by
"暫不啟用"); the matching item in `docs/manual-test-checklist.md` is checked.
The test used the working-tree build, and the ZIP above was packaged afterwards
from the same sources. Browser and Tampermonkey versions were not recorded, so
the ledger title, release-gate versions and formal sign-off fields stay
unchanged.

## 5.4.0 automated checkpoint — 2026-12-02

This checkpoint records automated evidence for the 5.4.0 working tree (toolbar
popup, redesigned media picker and options page, auto-save options, English and
generated demo pages, extension-only privacy policy). It does not change the
historical release sign-off below.

| Gate | Evidence |
| --- | --- |
| Dual-platform build, contracts and generated freshness | `npm.cmd run verify` passed; userscript, extension bundles (including `popup.js`/`popup.html`), locale catalogs, `PRIVACY.md`, both demo-site privacy pages and the generated English demo page all match their sources |
| Node behavior and security regression suite | 339 tests passed, 0 failed, 0 skipped (rerun after the share-sheet expiry fix; the new expiry test fails without the fix) |
| Installed-extension Chromium regression | `npx.cmd playwright test --config tests/browser/playwright.config.mjs` passed all 16 cases in 1.1 minutes against the freshly rebuilt `dist/chrome-extension`; disposable profiles, offline synthetic Threads fixtures |
| Machine-readable browser result | `artifacts/browser/report.json`: 16 expected, 0 unexpected, 0 skipped, 0 flaky; duration 64058.311 ms; run began 2026-12-02 23:45 Asia/Taipei (after the fix) |
| Floating download hover regression | `npm.cmd run test:hover` passed all 10 runtime and generated-userscript scroll-layout cases |
| Production ZIP | `npm.cmd run package:extension` and `npm.cmd run verify:package` passed for `artifacts/threads-plugin-chrome-5.4.0.zip`, SHA-256 `19e168419f647187a684c8275c3ee96ac80b90394bf8ca9294ba1190da660608`; extracted into a new empty directory, its 18 files are byte-identical to the `dist/chrome-extension` build exercised by the Playwright suite above |
| Diff hygiene | `git diff --check` passed |

Not covered by this checkpoint: the toolbar popup in a real installed browser
(only unit-tested in `tests/chrome/popup-entry.test.mjs`), the redesigned picker
and options page on live Threads, installing that exact ZIP in a clean branded
Chrome profile, real service-worker restart, installed Tampermonkey regression, and 5.4.0
release sign-off. Those remain human gates, so the title and release-gate
version of this ledger stay unchanged until they are recorded.

Owner update, 2026-12-02: the owner reported an initial (preliminary) 5.4.0
manual acceptance pass, including a brief Tampermonkey check (manager version
not recorded). The local Chrome install reports 158.0.8127.37. The exact checks
covered were not recorded and the preliminary pass predates the 5.4.0 ZIP above,
so this does not replace the exact-ZIP clean-profile matrix or final 5.4.0
release sign-off.

### Live Threads check — 2026-12-02 (Chrome 158, owner-loaded 5.4.0 build)

Driven through Claude in Chrome in the owner's signed-in Chrome profile, with
real pointer and keyboard input. Synthetic `element.click()` on the picker
opener was ignored as designed (trusted activation required).

| Check | Result |
| --- | --- |
| Feed injection | PASS — 8 posts, one text-copy and one original-link tool each, no duplicate rows (no double injection from Tampermonkey) |
| SPA navigation feed → post detail | PASS — no document reload; detail page gained exactly one media-picker opener |
| Redesigned media picker | PASS — `role=dialog`, `aria-modal=true`, title "Threads Plugin", no post ID shown, `data-tm-theme=dark` matching the page, thumbnail grid with visible open-preview button, "下載全部"/"下載選取項目", retry disabled before any download, focus starts on Close |
| Escape and focus return | PASS — Escape hides the picker and focus returns to the opener |
| Post action-row original link and text copy | PASS — success toasts "已複製原始連結（已去除追蹤碼）。" and "這則貼文的文字已複製到剪貼簿。"; clipboard contents not read in this run |
| Native share sheet original link | PASS when used promptly — one "原始連結" cell beside "複製連結"; clicking it shows the clean-link toast and closes the sheet |
| Native share sheet left open | ISSUE (pre-existing) — the injected "原始連結" cell is removed 12 s after the share click while the sheet is still open (`SHARE_CONTEXT_TIMEOUT_MS = 12000`), after which the native "複製連結" shifts into its position. Observed removal between 10 s and 14 s. One immediate reopen after a sheet closed also showed no injected cell; a later reopen after Cancel did. FIXED in the working tree: the timeout now applies only until the cell is attached (see CHANGELOG 5.4.0 Fixed). Live re-check after the owner reloaded the rebuilt extension: the cell was still present at 15 s and 25 s with the sheet open, a click at 34 s showed the clean-link toast, closed the sheet and removed the cell; Escape followed by an immediate reopen injected the cell again. The earlier immediate-reopen miss was not reproduced. |
| Sensitive route | PASS — SPA navigation to `/messages` left zero plugin elements (contents not read); browser back restored one media opener and one tool set per post |

Not exercised in this run: actual file downloads, light theme, options page
auto-save and reset, 200% zoom, service-worker restart, and Tampermonkey.

## Unreleased 5.3.4 floating download bounds

`npm.cmd run verify` covers the shared layout/activation regressions and generated
artifact freshness. After building, `npm.cmd run test:hover` runs real pointer
events against the shared runtime and generated userscript with twelve photos
down and back up each long-page fixture. The cases cover HTML/BODY viewport
overflow, genuine internal scrollports, scaled/nested layouts, sticky title rows,
media wrappers, horizontal carousels, expanded-image viewer downloads and return
to normal browsing, and download activation. Details and the
browser-selection rules are in `tests/browser/README.md`.

These are offline browser DOM/event tests with a recording GM facade. They do
not certify a current live Threads session, an installed Tampermonkey manager,
native download completion, or an exact-ZIP MV3 release. Version 5.3.4 remains
an unpublished working update.

## Unreleased batch results and module extraction checkpoint — 2026-09-20

This checkpoint describes local changes after 5.2.2; the historical release sign-off below is unchanged.

| Gate | Evidence |
| --- | --- |
| Dual-platform build, contracts and generated freshness | `npm.cmd run verify` passed after the shared message formatter fix; both generated products match the shared source |
| Node behavior and security regression suite | 252 tests passed, including message placeholders containing underscores, per-item outcomes, failed/not-found-only retries, reordered/duplicate carousel identity, stale work cancellation, manager abort callbacks, browser-owned completion, and worker restart/ownership checks |
| Installed-extension Chromium regression | `npx.cmd playwright test --config tests/browser/playwright.config.mjs` passed all nine cases in 29.3 seconds against the freshly rebuilt `dist/chrome-extension`; real packaged content/service-worker/options code and Chrome APIs, disposable profiles, offline synthetic Threads fixtures |
| Machine-readable browser result | `artifacts/browser/report.json`: 9 expected, 0 unexpected, 0 skipped, 0 flaky, no runner errors; duration 29296.322 ms; run began 2026-09-20 01:57:18 Asia/Taipei |
| Browser cases | Mixed image/video carousel and focus; below-viewport reply ownership and clipboard; SPA/sensitive navigation; language/theme changes; consent revocation and advanced capture registration cleanup; all 16 feature-switch combinations; open-picker disable with SPA/reload persistence and default reset; text-only/unresolved-video empty state without stale media; repeated dialog and empty-selection behavior with zero download entries |
| Dialog visual inspection | Updated modal with retry action and mixed media inspected; no overlap observed at the tested 1280×1000 viewport |
| Diff hygiene | `git diff --check` passed |

Browser setup and failure artifacts are documented in `tests/browser/README.md`. These offline cases do not establish current live Threads DOM compatibility, CDN download completion, or installed Tampermonkey behavior. Exact-release ZIP, live dual-platform checks and current-version release sign-off remain separate human gates. The userscript blob fallback explicitly reports browser handoff rather than verified file completion.

The separately recorded Codex in-app browser observations and repeat steps are in [`tests/manual/live-regression.md`](../tests/manual/live-regression.md). They include a real summary interpolation defect, its shared fix, download failures with unresolved cause, and explicit limits for clipboard and extension settings access.

Subsequent user-authorized local Chrome evidence is in [`tests/manual/local-chrome-2026-09-20.md`](../tests/manual/local-chrome-2026-09-20.md): a live mixed batch produced a completed JPEG and MP4 with verified file signatures and SHA-256; hover image download, reply isolation, Escape focus and light/dark theme switching also passed. The installed browser still showed the old summary placeholder and awaits extension reload, so these observations do not certify the latest formatter build or mixed-success/failure retries.

The browser command reused the outputs rebuilt and checked by the preceding `npm.cmd run verify`. Its unresolved-video fixture verifies that a poster without a resolved download URL yields an empty picker; per-item `not_found` and retry outcomes remain separate Node behavior evidence. Live Codex in-app-browser findings are recorded in a separate session report and must not be inferred from these offline results.

## Release-candidate identity

- Source date: 2026-08-13 (Asia/Taipei)
- Branch: `codex/chrome-extension-dual-runtime`
- Products: generated Tampermonkey userscript and Manifest V3 Chrome Extension
- Production archive: `artifacts/threads-plugin-chrome-5.1.0.zip`
- Automated environment: Windows, Node.js, deterministic local fixture
- Human environment: signed-in Threads access available; owner-reported Chrome Extension and Tampermonkey 5.1.0 functional acceptance completed, with exact final-ZIP clean-profile and real service-worker restart verification confirmed on 2026-08-18

This file distinguishes executable local evidence from checks that require a real installed extension, live Threads account state, or a public URL. Pending rows are release blockers; they are not skipped or treated as passes.

## Automated evidence

| Gate | Command or evidence | Current result |
| --- | --- | --- |
| Clean dependency install | `npm.cmd ci` | PASS — 12 packages audited, zero known vulnerabilities |
| Dual build | `npm.cmd run build` | PASS — userscript, four extension bundles, manifest/static files, icons, and Store promo generated |
| Userscript contract | `npm.cmd run verify:userscript` | PASS — 32 checks, including metadata, allowlists, no `@require`, strict IIFE, and VM bootstrap |
| Extension contract | `npm.cmd run verify:extension` | PASS — 30 MV3, permission, consent, registration, bridge, service-worker, and packaged-file checks |
| Documentation core | `npm.cmd run verify:docs` | PASS — 27 policy, handoff, permission, architecture/test-ledger, icon, and deterministic-promo checks; external gates remain reported |
| Unit/contract/security tests | `node --test --test-isolation=none` | PASS — 146 tests at the final source checkpoint |
| Built-extension contract/lifecycle suite | `npm.cmd run test:e2e` | PASS — 33 focused checks including the current built-bundle fixture contract |
| Deterministic packaging pipeline | `npm.cmd run test:pipeline` | PASS — existing-dist export and default build-first packaging contracts |
| Generated freshness | `npm.cmd run verify:generated` | PASS — root userscript, manifest, content, MAIN, service worker, and options outputs match source |
| Dependency audit | `npm.cmd audit --audit-level=high` | PASS — zero vulnerabilities |
| Production package | `npm.cmd run package:extension` then `npm.cmd run verify:package` | PASS — exact 12-file allowlist, root manifest, safe paths, non-empty entries, and byte equality with build |
| Reproducibility | package and verify repeated from the same source | PASS — final verified SHA-256 `603b7d29836a005cb812f9ab7e120e45d014054e85bb4c313cfc3d08f16e79e0` |
| Portable project handoff | `npm.cmd run package:handoff` then `npm.cmd run verify:handoff` | PASS — per-file SHA-256 manifest, prohibited paths excluded, deterministic packaging, and clean-directory build/freshness verification |
| Diff hygiene | `git diff --check` | PASS |

The Node suite covers the shared media/post/route/options runtime, userscript adapter and generated bootstrap, Chrome consent/disclosure, lifecycle coalescing and failure recovery, capture registration repair, authoritative terminal MAIN revocation and per-document restart lock, MAIN fetch/XHR cancellation and reuse, bridge validation and replay rejection, service-worker restart reconstruction and download validation, sensitive routes, A→B→A late-response rejection, DOM cleanup, deterministic packaging, and build/verifier contracts. The in-process command shown above is used in this sandbox because child-process spawning is unavailable; it executes the same Node test files.

The deterministic performance probe records two MutationObserver callbacks, suppresses the plugin-owned mutation without a full refresh, coalesces one page mutation into one full refresh, parses one eligible response exactly once, clears the one-entry route cache on transition, and reports zero listeners, startup timers, active intervals, or observer after stop. These counters are exposed only through the runtime test surface and do not add telemetry.

## Security invariant evidence (S1–S18)

| Invariant | Evidence | Status |
| --- | --- | --- |
| S1 — No dynamic code | userscript/extension verifiers reject `eval` and `new Function`; source scan | PASS |
| S2 — No remote hosted executable code | manifest/CSP/import checks and exact ZIP file allowlist | PASS |
| S3 — No broad host permission | manifest exact-host test rejects `<all_urls>` | PASS |
| S4 — Minimum permissions | manifest exact permission allowlist is `downloads`, `scripting`, `storage` | PASS |
| S5 — No cookie access | forbidden-permission and source checks; sensitive/private routes dormant | PASS |
| S6 — No tracking | verifier/source/manifest inspection plus owner-reported final-ZIP live network observation | PASS |
| S7 — Bounded network inspection | endpoint, exactly-one-operation, route, MIME, conflict, and allowlist tests | PASS |
| S8 — Response limit | `NETWORK_RESPONSE_MAX_BYTES` is an absolute 2 MiB ceiling; caller options can only reduce it; declared-size, stream, fetch, and XHR override tests | PASS |
| S9 — Media URL policy | HTTPS/host/default-port/no-credentials/extension/type adversarial tests | PASS |
| S10 — Trusted activation | synthetic click rejection plus route-bound activation/download tests | PASS |
| S11 — MAIN is untrusted | MAIN imports no Chrome adapter; bridge accepts normalized records only | PASS |
| S12 — Service Worker revalidation | sender/tab/frame/route/consent/schema/URL/type/filename negative tests | PASS |
| S13 — No content persistence | adapter/storage tests and privacy/source inspection limit storage to options/consent | PASS |
| S14 — Consent before processing | bootstrap/disclosure/content lifecycle tests, local fixture, and owner-reported final-ZIP real install | PASS |
| S15 — Bounded bridge | 64 KiB payload, 128 records, 8192-character URL, 80-character post ID, 256 valid messages/60 s, replay LRU 256, listener-before-injection/READY handshake, and route caches bounded to 32 URLs/post and 160 posts | PASS |
| S16 — Route isolation | content-issued Chrome generation handshake plus synchronous MAIN invalidation, and userscript monotonic route generation; A→B→A fetch/XHR regressions | PASS |
| S17 — Service Worker restart safety | deterministic worker restart/reconstruction integration plus owner-reported real Chrome termination/restart | PASS |
| S18 — Generated/package artifact integrity | source-to-userscript, manifest, and four-bundle freshness gate plus deterministic existing-dist packaging pipeline tests | PASS |

## Local browser fixture evidence

The packaged `content.js` was loaded by the local fixture with a mocked extension API in Chrome 151.0.7922.108. This is useful integration evidence but is not represented as a real MV3 installation.

- PASS: first-run disclosure rendered while the runtime stayed dormant.
- PASS: accepted consent started the packaged shared runtime and injected one product control.
- PASS: navigation to `/messages/` removed style and controls within the fixture observation window.
- PASS: returning to a supported route restarted the page-content runtime without a page reload; this does not bypass a terminally revoked MAIN capture controller.
- PASS: options default, page-content consent, second network disclosure, confirmation, and disable/revoke flows were exercised without page-console errors; options tells already-open tabs to reload after enabling advanced capture.
- PASS: a dedicated browser-like regression rejects synthetic disclosure clicks and accepts trusted clicks.

The browser-control surface cannot automate `chrome://extensions` and did not yield a trusted click in the fixture. Those limitations are stated directly; neither observation is used to satisfy clean-profile installation, real service-worker, or signed-in Threads gates.

## Cross-platform functional matrix

| Behavior | Shared/automated evidence | Real Chrome MV3 | Tampermonkey |
| --- | --- | --- | --- |
| Image and video download | PASS | PASS — owner reported | PASS — owner reported |
| Mixed carousel order, real duplicate slots, subset batch | PASS | PASS — owner reported | PASS — owner reported |
| Busy-state duplicate suppression and late-stop safety | PASS | PASS — owner reported | PASS — owner reported |
| Quoted, reposted, and reply identity isolation | PASS | PASS — owner reported | PASS — owner reported |
| Post-text copy | PASS | PASS — owner reported | PASS — owner reported |
| Direct clean-link copy and tracking removal | PASS | PASS — owner reported | PASS — owner reported |
| Native-share clean-link action | PASS | PASS — owner reported | PASS — owner reported |
| SPA route isolation and stale record rejection | PASS | PASS — owner reported | PASS — owner reported |
| Filename author/time/post/type/sequence fields | PASS | PASS — owner reported | PASS — owner reported |
| 200% zoom, keyboard, focus, Escape/close | static/fixture evidence | PASS — owner reported | PASS — owner reported |

## Chrome privacy and lifecycle matrix

| Invariant | Automated evidence | Real-browser status |
| --- | --- | --- |
| Before first consent, runtime and advanced capture are dormant | consent/bootstrap/disclosure tests and fixture | PASS — owner reported |
| Decline persists without repeated disclosure | consent/disclosure tests and fixture | PASS — owner reported |
| Existing tab reacts to page-content accept; advanced disable/revoke stops and permanently locks that document's MAIN controller | lifecycle queue, service-worker, and MAIN integration tests | PASS — owner reported |
| Network capture requires independent second confirmation | options dialog tests and fixture | PASS — owner reported |
| First-run advanced-capture switch is off by default, counts only a trusted change, applies only with "同意並啟用", and is ignored on "暫不啟用" | disclosure tests and 5.4.1 fixture flows | PASS — owner reported for 5.4.1 on 2026-12-05 |
| Dynamic MAIN registration is exact, repaired, and removed on revoke; same-document re-enable remains locked until reload/new document | capture-registration, service-worker, and MAIN runtime tests | PASS — owner reported |
| Login/messages/settings/account routes fail closed | route, content, MAIN, and download tests; fixture `/messages/` | PASS — owner reported |
| In-flight response work cannot parse or post after stop/route change | abort, content-issued/monotonic generation, A→B→A fetch, and XHR tests | PASS — owner reported |
| Download message requires valid extension/top-frame/tab/route/consent/media/filename | download-handler adversarial tests | PASS — owner reported |
| Service-worker restart reconstructs registration and download behavior | deterministic integration plus owner-reported real Chrome termination/restart | PASS |
| No developer analytics/backend request | source/manifest allowlist checks | PASS — owner reported network observation |

The owner-reported Chrome result accepts one low-severity lifecycle limitation: an already-open Threads tab can retain an invalidated content-script context after the extension is reloaded or updated. The stale script suppresses Chrome's expected `Extension context invalidated` lifecycle error, but the tab still requires a page reload; this does not indicate content upload, permission escalation, or persistent service-worker failure.

## Store and production matrix

| Item | Status |
| --- | --- |
| Manifest name/version/description/permissions | PASS |
| Privacy policy source and packaged page match implementation | PASS |
| Permission rationale, single purpose, data mapping, reviewer steps, and unaffiliated notice | PASS |
| Final icon and 440×280 promotional tile | PASS — icon uses designer-supplied `ThreadsPlugin_org.svg`; promo uses the separately supplied raster source and deterministically exports at 440×280 |
| One to five screenshots from the final installed product | PASS — five finalized 1280×800 screenshots, including two English listing variants, passed local dimension/content review |
| Public HTTPS privacy-policy URL reachable while signed out | PASS — public `main` policy returned HTTP 200 without authentication on 2026-08-18 |
| ZIP automated content/freshness/checksum verification | PASS |
| ZIP extracted into an empty directory, inspected, and clean-profile installed | PASS — owner reported against SHA-256 `603b7d29836a005cb812f9ab7e120e45d014054e85bb4c313cfc3d08f16e79e0` on 2026-08-18 |
| Functional browser matrix and sign-off | PASS — owner-reported final-ZIP acceptance, including real service-worker restart, on 2026-08-18 |

The detailed final browser evidence and sign-off are recorded in `docs/manual-test-checklist.md`; Dashboard submission fields remain an external owner-reviewed step.

## Completion boundary

Local implementation, generated products, automated tests, public privacy policy, final Store assets, reproducible production packaging, and owner-reported Chrome/Tampermonkey final-ZIP acceptance are complete. Remaining work is the external Chrome Web Store Dashboard review, upload, submission, and publication authorization.

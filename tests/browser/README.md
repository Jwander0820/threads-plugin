# Installed extension regression tests

These cases launch Playwright's bundled Chromium in a disposable persistent
profile and load `dist/chrome-extension` with Chromium's extension loader. They
exercise the packaged content script, service worker, options page,
`chrome.storage`, `chrome.scripting`, and clipboard through real browser APIs.
The suite does not replace `chrome` with a mock or insert the content bundle into
a normal page.

```powershell
npm.cmd ci
npm.cmd run test:browser:install
npm.cmd run test:browser
```

`test:browser` rebuilds the extension first. Browser installation is a one-time
step per Playwright browser revision. An existing Google Chrome or Edge install
is not used because current branded builds do not support these extension
sideloading flags. See the [Playwright extension guide](https://playwright.dev/docs/chrome-extensions).

To repeat the suite against an already-built extension without changing the
installed files, use:

```powershell
npx.cmd playwright test --config tests/browser/playwright.config.mjs
```

This command does not verify that `dist/chrome-extension` matches the current
source; use the regular build and generated-freshness checks when that evidence
is required.

For a visible run, set `$env:PW_HEADED = '1'` before running the command. Every
case uses a fresh profile; it does not connect to personal browser sessions.
Failure screenshots and traces are saved under `artifacts/browser/results/`.
Each run also writes the machine-readable Playwright JSON report to
`artifacts/browser/report.json`, alongside the console list reporter. It records
test outcomes, durations, errors, and attachment references for repeatable
comparison. The report is overwritten on the next run; copy it together with
any referenced failure artifacts before starting a run whose evidence you want
to retain. These generated artifacts are Git-ignored.

The cases cover:

- Mixed photo/video carousel ordering, poster deduplication, selection, and focus.
- Below-viewport reply detail media ownership and exact text/link copying without parent content.
- A post quoting another post with media: the picker lists only the quoting post's carousel, and each block's copy tool copies only its own text.
- Copy uses the caption as written in page data when the page shows the same text.
- Feed tool placement per post: one link and copy tool in each post's own row, after share, else repost, else reply. Cases cover labelled and glyph-only rows, ephemeral and close-friends rows with the reply composer below, a quote card with its own time link and share, a quote card wrapped together with the post's row, a share control on an embedded card, and a reply control too wide to read as one slot. Each post's link tool copies that post's own link.
- Activity page: a reply notification, whose time is plain text outside any link, gets one link and copy tool after share; they copy that reply's link and only its caption, not the quoted post it answers. Notifications that link someone else's post, or two posts by the same person, get no tools, and a repost mark on the actor's picture is never read as an action row.
- Empty media picker: with no media listed, Select All, Download All and Download Selected are disabled.
- The share-sheet clean link stays while a press on the backdrop turns into a drag that keeps the sheet open, copies the post's link, and leaves together with the sheet when it closes.
- Japanese native action rows with rounded/minified share SVG coordinates retain exactly one text-copy, clean-link, and media tool; copied body words and fractions stay intact.
- Body text ending in translation words and fractions remains intact; actual inline translation controls are excluded from the copied text.
- Music attachment lyrics stay excluded when their scroll transform moves them above the playback control. Exact clipboard checks cover Chinese, English and Japanese play/pause controls and common `dir=auto` wrappers, including direct caption text nodes and inline author links; the author's song-related text, translation word and fraction remain intact.
- Long posts and continuation replies exclude static split `N/M` badges without requiring media; cases cover first, middle and last posts in 2, 3, 14, 20 and 31-part threads. Identical body fractions and multi-line fractions remain intact, with a translation control before or after the badge, including nested `role=button` controls separated by NBSP. Each copy check resets the clipboard to require a fresh write.
- Settings stay disabled during delayed reads from real Chrome storage; blocked early submission leaves persisted values unchanged.
- SPA transitions, sensitive-route shutdown, route cache cleanup, and duplicate UI.
- Automatic page language, persisted language overrides, and light/dark icon colors.
- Consent revocation with the modal open, advanced capture unregistration, disabled
  state across SPA/reload, and explicit re-enablement.
- All 16 combinations of the four feature switches, saved through the packaged
  options page, with live button updates, exact text/link copying, and picker access.
- Disabling an open picker while other features remain enabled; saved switches
  survive SPA/reload and the real options reset restores defaults.
- Text-only and unresolved-video routes show an empty picker without media from
  the previous route or entries in the browser download history.
- Repeated dialog opens, close/Escape and focus restoration; downloading an empty
  selection creates no download or result summary and leaves retry disabled.
- While Download All or Download Selected keeps its button disabled, focus stays
  in the dialog, so Tab stays trapped and Escape still closes it. Download starts
  are held in the worker, so nothing is fetched from a CDN.

All Threads document and media requests are fulfilled from synthetic fixtures;
unexpected page requests fail the test. This isolates extension integration from
the live Threads service and accounts. It does **not** establish compatibility
with current logged-in Threads markup, actual video playback, CDN downloads, or
Tampermonkey installation. Keep the separate Node contract tests and the manual
dual-platform release checklist.

The unresolved-video fixture has a poster but no downloadable source. Current
discovery excludes it from the picker, so this case verifies the empty state;
it does not exercise a per-item `not_found` result or successful retry. Those
task outcomes have separate Node behavior tests.

## Floating download control regression

Run the separate hover regression against a fresh build:

```powershell
npm.cmd run build
npm.cmd run test:hover
```

This exercises the shared runtime and generated userscript with real pointer
events in disposable browser contexts. It checks twelve photos down and back
up a long page, HTML viewport overflow, BODY overflow propagation, genuine BODY
scrolling, nested and scaled scrollports, media overlays, inline and zero-height
gallery wrappers, sticky title-row bounds, hiding/reappearance, horizontal
carousels, and trusted download clicks. Each case also opens an image in a
dialog viewer nested beneath background backdrop/column containers, activates
the floating download control, closes the viewer, and returns to normal hover
downloads. The script uses bundled Chromium when
available, then an installed Chrome/Edge executable on Windows; an explicit
`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` takes priority.

Documents and images are synthetic offline fixtures. A GM facade records the
download request without writing files. This is browser DOM/event evidence;
it does not load an MV3 extension or verify live CDN downloads. The existing
installed-extension suite above covers the separate extension integration.
Failure screenshots are saved under `artifacts/hover-regression/`.

## Optional native-download routing diagnostic

The installed-extension suite's request routing does not currently intercept
native `chrome.downloads.download()` traffic. A page image fulfilled by
`context.route()` does not prove that downloading that image through the
extension will use the same fixture. Do not use the suite's page-request log as
evidence that native downloads stayed offline.

After the browser dependencies and extension have been built, repeat this
capability probe from the repository root:

```powershell
node scripts/diagnostics/native-download-route-probe.mjs
```

The probe opens a fresh disposable Playwright Chromium profile and calls the
actual extension download API against the synthetic reserved `.invalid` domain.
It compares a routed control page with a native download request, and writes
`artifacts/browser/native-download-route-probe.json`; any download files stay in
`artifacts/browser/route-probe-downloads/`. Paths resolve from the script location,
independent of the current working directory. The report is overwritten on rerun.
It does not use a personal browser profile, actual CDN, API mocks, DNS overrides,
or additional security flags.

The observed result was `route-control-ok` for the page, no route/request event
for the download, and Chrome's `interrupted` / `NETWORK_FAILED` with zero bytes.
This optional diagnostic is not one of the nine regression cases and does not
validate the product's media allowlist, batch outcomes, or retry behavior.

# Chrome Web Store permission justification

## Single purpose

Threads Plugin helps users download media from Threads posts and copy post text or clean post links. Every declared permission directly supports that single purpose.

## `downloads`

Required to save a media URL chosen by the user. The content script cannot call this API directly, so it sends a fixed-schema request to the service worker. The worker revalidates extension ID, top frame, exact Threads sender origin, consent, media type, HTTPS URL, approved host, explicit media extension, and safe filename before calling `chrome.downloads.download()`.

## `storage`

Required to store only the following.

`chrome.storage.local`:

- user-facing timing, feature and interaction-behavior options (including the interface language preference);
- disclosure version and accept/decline state;
- page-content processing state;
- separate advanced network-capture opt-in state;
- the most recent valid Threads document locale, used for automatic interface-language selection.

`chrome.storage.session` (cleared when the browser session ends or during download cleanup):

- for each extension-initiated download, the download ID with its owning tab, document, Threads origin, and creation time, so the service worker can check or cancel only its own downloads after a restart. These records contain no media URL, filename, or file content.

No post text, media URL, browsing history, cookies, credentials, analytics identifier, or downloaded file content is stored in Chrome storage. The toolbar popup (main switch, four feature switches, link to the settings page) uses the same stored options and requires no additional permission.

## `scripting`

Required only for the optional advanced media resolver. It dynamically registers and unregisters the packaged `main-world-capture.js` content script with `world: "MAIN"`, and injects that same packaged file into an already-open consented top-frame tab when the user enables the option. When the user disables the option or revokes consent, it also runs the packaged `stopMainCaptureInPage` function in that tab's MAIN world to restore the fetch and XHR wrappers and lock capture for the current document.

It is never used for remote or user-supplied code. Advanced capture is disabled by default and needs its own opt-in (an unchecked switch with its own explanation in the first-run disclosure, or a confirmation dialog in settings), is restricted to the four Threads match patterns, and is unregistered immediately when disabled or consent is revoked.

## Host permissions

The four exact host patterns are:

- `https://www.threads.com/*`
- `https://threads.com/*`
- `https://www.threads.net/*`
- `https://threads.net/*`

They are needed to add the user-facing controls on supported Threads deployments and to limit optional packaged MAIN-world capture to Threads. The extension does not request `<all_urls>`.

Media downloads may resolve to approved Threads, Instagram, CDN Instagram, or FBCDN HTTPS hosts, but those URLs are passed to the `downloads` API after validation; the extension does not declare broad content-script access to those CDN origins.

## Explicitly not requested

The extension does not request `tabs`, `activeTab`, `webRequest`, `webRequestBlocking`, `cookies`, `nativeMessaging`, `history`, `clipboardRead`, `clipboardWrite`, `<all_urls>`, or remote-code permissions.

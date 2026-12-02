# Threads Plugin Privacy Policy

Last updated: 2026-12-02

Threads Plugin provides user-invoked Threads media downloads, post-text copying, and clean-link copying in your browser. The extension has no developer-operated backend, analytics, advertising, or tracking.

## Data Handled

Only after you consent to page-content processing does the extension handle post text, user-generated content, post links, the current route, public author names or identifiers, post codes, media URLs and types, DOM information required to display controls, and trusted click, pointer, scroll, and keyboard events needed to complete your actions on supported Threads pages.

The extension does not read Threads passwords, authentication cookies, payment information, or private-message content. The page runtime does not start on sensitive login, account, challenge, messages, OAuth, security, privacy, or settings routes.

Advanced network response capture requires separate opt-in consent and is off by default. It inspects only Threads GraphQL responses from the post-listing families: feed, post, profile, and search (account, messaging, and insights queries are excluded). A bounded same-page bridge returns validated post codes, media types and URLs, source routes, operation names, and random anti-replay protocol data to the isolated content context. Raw response bodies are not sent to the service worker, developer, or an external server.

## Data Use and Sharing

Data is used only for the extension's single purpose: the Threads post media downloads, post-text copies, or clean-link copies you request, plus local media ordering, post and route isolation, UI display, consent, and security restrictions. Threads Plugin does not sell data, use it for advertising, profiling, credit, or lending decisions, or make it available for human reading by the developer or anyone else.

The extension does not send page content or media records to the developer or unrelated analytics, advertising, or tracking services. When you request a download, Chrome makes the necessary HTTPS request to the selected media's original and approved Threads, Instagram, CDN Instagram, or FBCDN host. That host receives the ordinary request needed to return the file. When you click a download control and the open page does not hold that post's media address, the tab re-requests that post's own Threads page (the same page and origin as opening the post, at most once per post per 30 seconds, never on sensitive routes) and reads the media address locally; Threads receives one ordinary page request for a post you are already viewing. The browser may include existing Threads login cookies with this same-origin request. The extension does not read their values. There is no other external transmission.

## Storage and Retention

`chrome.storage.local` stores only normalized feature, timing, and interface-language options, the last supported Threads document locale, and consent state. It does not store post text, media URLs, browsing history, cookies, credentials, analytics identifiers, or downloaded content.

Parsed text, links, and media records may remain in the current tab's memory while the consented runtime is active. Media records are bound to their post code, capped in number, and kept across in-site navigation; post identity checks prevent old records from being used for another post. These records are cleared when consent is revoked, the runtime stops, including after entering a sensitive route, or the tab closes, and the extension does not persist them.

During downloads, chrome.storage.session temporarily stores each download ID and its owning tab, document, Threads origin and creation time, so the extension can check or cancel only its own downloads after a service-worker restart. These records contain no media URL, filename or file content and are removed during download cleanup or when the browser session ends. Batch results stay in tab memory and are cleared on route changes, batch-feature disablement or runtime shutdown.

Text or links you ask to copy are written to the operating-system clipboard and retained according to your operating system or clipboard-manager settings. Download URLs, filenames, Chrome download history, and downloaded files are retained according to Chrome and operating-system settings.

## Control and Revocation

The extension remains dormant before consent. You may decline without repeated prompts, enable processing later from the settings page, disable advanced capture independently, or revoke all consent. After revocation, open Threads tabs stop the runtime, remove injected UI, stop the MAIN wrapper, remove the same-page bridge listener, and unregister future MAIN capture. Page processing remains off until you consent again.

When advanced capture is disabled or all consent is revoked, the service worker also performs an authoritative stop in the MAIN world of every open tab. It immediately restores the fetch and XHR wrappers and permanently locks the controller for the current document, so page code or reinjection cannot restart capture. If you re-enable advanced capture in the same open tab, reload the tab or open a new document before capture can run again. General DOM tools continue to follow page-content consent independently.

## Sensitive Routes and Security Restrictions

Media download URLs must use HTTPS, contain no credentials or unexpected port, use an approved Threads, Instagram, or CDN host, and have an explicit media extension. The service worker validates them again. Capture accepts explicitly listed operation names or names matching permitted post-query families, excluding account, messaging and insights queries. It is also restricted by route, schema, record count, payload size, media URL, and replay checks. The extension runs only packaged code and uses no remote JavaScript.

## Chrome Web Store Limited Use

Threads Plugin's use and handling of information received from Chrome extension APIs and supported Threads pages adheres to the [Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq/), including its Limited Use requirements. Information is used only to provide or improve the disclosed single purpose, is not transferred except as necessary to provide that purpose or as otherwise permitted by the policy, is not used for personalized advertising, and is not made available for human reading.

## Interactive Demo Website

Demo replies, other entries, and text pasted into the comparison field are used only for interaction and comparison on the current page. The demo does not upload them or publish replies to Threads.

When you press a copy button, the demo writes the selected text or link to the system clipboard. Copying a full reply includes spoiler text that has not been revealed. The comparison field receives only text you type or paste.

The demo reads your browser's language preference locally to show the Chinese or English version automatically; this choice is not stored. Your chosen color theme is saved in the browser's local site storage; clearing site data removes it. Confirming a demo download saves the sample image served by the site. Visiting the site or loading images exposes the normal connection information needed to deliver the page, such as your IP address, to the hosting provider.

## Contact

For questions, contact us through [GitHub Issues](https://github.com/Jwander0820/threads-plugin/issues). Do not include private post content, credentials, or other sensitive information in a public issue. Material policy changes will update this page's date and release notes.

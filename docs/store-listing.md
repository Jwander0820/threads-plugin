# Chrome Web Store 上架資料草稿

> 本檔提供可貼入 Chrome Web Store Developer Dashboard 的內容與 release gate。公開隱私權政策 URL、必需圖片素材與最終 production ZIP 真實瀏覽器簽核皆已完成；送審前仍須在 Dashboard 核對帳號、privacy、distribution 與 reviewer instructions。

## Release gate metadata

- Privacy policy public URL status: `READY`
- Manual browser sign-off status: `READY`
- Required store assets status: `READY`

## 名稱

Threads Plugin - 去除追蹤連結與圖文保存工具

## 簡短說明（zh-TW）

下載 Threads 貼文圖片與影片、複製貼文文字或移除追蹤參數的原始連結

## 詳細說明（zh-TW）

Threads Plugin 在 Threads 貼文旁加入一組由使用者主動操作的匯出工具：

- 下載單張圖片或影片；
- 開啟下載面板，從一篇貼文選擇媒體，以「下載全部」或「下載選取項目」批次下載；
- 複製貼文文字；
- 複製移除已知追蹤參數的原始連結；
- 在 Threads 原生複製連結動作旁加入原始連結選項；
- 工具列小視窗：以一個總開關啟用或暫停，並可個別開關四項頁面功能，再由「更多設定」進入完整設定頁；不需要額外權限。

隱私處理採 opt-in。擴充功能在使用者同意頁面揭露前保持休眠，不掃描貼文 DOM，也不啟動網路回應擷取。啟用後，才會在本機處理目前 Threads 頁面上的貼文內容（貼文文字、貼文作者的公開帳號、發文時間、貼文與媒體 URL、貼文代碼、媒體類型與必要的頁面結構），並即時處理操作按鈕所需的 click、pointer、scroll 與 keyboard 事件；這些事件不會被記錄。擴充功能不辨識你登入的 Threads 帳號，也不建立瀏覽紀錄。

進階網路回應擷取是另一個預設關閉的選項，必須另外開啟（首次說明視窗與設定頁都有它自己的開關與說明）；只檢查動態、貼文、個人檔案與搜尋這幾類貼文列表的 Threads GraphQL 回應（帳號、訊息與洞察報告類排除），原始 response body 不會傳到 service worker、開發者或外部伺服器。使用者可獨立關閉進階擷取或撤銷全部同意（工具列小視窗的總開關關閉等同撤銷同意，並一併關閉進階擷取；重新開啟不會恢復進階擷取）；這會權威地終止並永久鎖定目前 document 的 MAIN controller，頁面程式或再次注入都無法重啟。若在同一既開分頁重新啟用進階擷取，必須 reload 或開啟新 document。

Threads Plugin 沒有開發者後端、analytics、廣告或追蹤，不出售資料。使用者要求下載時，Chrome 會向所選媒體原有且已核准的 Threads／Instagram／CDN host 發出必要 HTTPS 請求；若目前頁面沒有該貼文的媒體位址，分頁會重新請求該貼文自己的 Threads 頁面一次（同來源、每則貼文 30 秒內最多一次、敏感路徑不發出）並在本機讀出位址；複製時，所選文字或連結會寫入作業系統剪貼簿。完整說明見公開隱私權政策。

本擴充功能與 Meta、Instagram 或 Threads 無隸屬、背書或贊助關係。

## 類別

Social Media & Networking（商店頁面顯示為 Social Networking／社交網路）

註：舊草稿使用的 `Productivity` 類別已被商店停用，不可再選。

## 語言

主要受眾：繁體中文（`zh-TW`）

套件回退語言：英文（`en`）；未提供其他地區翻譯時顯示英文名稱與摘要。

Chrome 套件的首次內容處理同意提示、工具列小視窗、功能與隱私設定頁、動態狀態訊息、進階擷取確認視窗及 packaged 隱私權政策皆提供繁體中文與英文。預設自動跟隨 Threads 文件語系，也可手動固定語言；其他語言回退英文，不需要切換或重啟 Chrome 介面語言。

### English localization copy

Name: Threads Plugin - Clean Links & Media Saver

Short description: Download images and videos from Threads posts, copy post text, and copy original links without known tracking parameters.

Detailed description:

Threads Plugin adds user-invoked export tools directly to Threads posts.

Main features:

- Download individual images or videos.
- Open the batch download panel, select media from a post, and use Download Selected or Download All.
- Copy the text of a Threads post.
- Copy the original post link with known tracking parameters removed.
- Access an original-link action alongside the native Threads sharing controls.
- Use the toolbar popup: one main switch to enable or pause the extension, four page-feature switches, and a More settings link to the full settings page. It requires no additional permission.

Privacy-first processing

Threads Plugin remains dormant until you accept the page-content disclosure. Before consent, it does not scan post content or activate optional network-response capture.

After consent, the extension processes only the post content needed to provide its post-export features: post text, the post author's public handle, post times, post and media URLs, post identifiers, media types, and necessary page structure. It also handles click, pointer, scroll, and keyboard events in real time to operate its controls, without recording them. Processing takes place locally in your browser. The extension does not identify your signed-in Threads account or build a browsing history.

Optional advanced media capture

Advanced network-response capture is a separate option that is disabled by default and must be turned on separately, with its own switch and explanation in the first-run disclosure or in settings. When enabled, it inspects only Threads feed, post, profile, and search responses on supported, non-sensitive routes to improve media detection. Account, messaging, and insights responses are excluded.

Raw response bodies are not sent to the extension service worker, the developer, or an external server. You may disable advanced capture independently or revoke all consent at any time; turning off the toolbar popup's main switch also revokes consent and disables advanced capture, and turning it back on does not restore advanced capture. Re-enabling advanced capture in an already-open tab requires reloading the page or opening a new document.

No tracking or developer backend

Threads Plugin has no developer-operated backend, analytics, advertising, or user tracking, and it does not sell user data.

When you request a download, Chrome contacts the media file's existing approved Threads, Instagram, or related CDN host over HTTPS. If the open page does not hold that post's media address, the tab re-requests that post's own Threads page once (same origin, at most once per post per 30 seconds, never on sensitive routes) and reads the address locally. When you copy post text or an original link, the selected content is written to your operating-system clipboard.

The extension remains inactive on sensitive routes such as login, direct messages, account, privacy, security, and settings pages.

Threads Plugin is not affiliated with, endorsed by, or sponsored by Meta, Instagram, or Threads.

## Support URL

https://github.com/Jwander0820/threads-plugin/issues

## Homepage URL

https://threads-plugin.jwander.net/

註：目前上架頁尚未顯示網站連結，下次更新 Dashboard 時填入此展示頁 URL。

## Privacy policy URL

Status: `READY` — 2026-08-18 已確認公開 `main` 上的政策可在未登入狀態透過 HTTPS 讀取，回應為 HTTP 200；Dashboard 應使用下列公開 URL，並在送審前再次核對內容與 `PRIVACY.md` 一致。

https://raw.githubusercontent.com/Jwander0820/threads-plugin/refs/heads/main/PRIVACY.md

## Dashboard Privacy：Single purpose

在 Threads 貼文上提供由使用者主動操作的媒體下載，以及貼文文字／原始連結複製工具。

下載、批次選擇、文字複製與連結清理都屬於同一個「匯出目前 Threads 貼文內容」目的；擴充功能不提供廣告、搜尋替換、新分頁、帳號自動化或其他無關功能。

## Dashboard Privacy：Permission justification

逐項貼入 Dashboard 的內容見 [`permissions-justification.md`](permissions-justification.md)：

- `downloads`：只在使用者選擇媒體後，由 service worker 再驗證 sender、consent、URL、host、類型與檔名，才交由 Chrome 儲存。
- `storage`：`chrome.storage.local` 只保存正規化功能／時間／互動行為／介面語言選項、最近一次有效的 Threads 語系與 consent state；下載期間 `chrome.storage.session` 暫存 download ID 與所屬分頁／document／origin／建立時間（不含媒體 URL、檔名或檔案內容）。
- `scripting`：只用於第二層 opt-in 的 packaged MAIN-world capture 動態註冊、在目前分頁執行權威終止，以及取消未來註冊；被終止的目前 document 必須 reload 或開啟新 document 才能再次擷取。
- Host permissions：只限四個精確 Threads origin，用來顯示控制項並限制可選的進階 capture 範圍。

## Dashboard Privacy：Remote code

回答：**No, this extension does not use remote code.**

所有可執行 JavaScript 都在 ZIP 內；不使用遠端 `<script>`、遠端 `importScripts`、`eval`、`new Function` 或從網路取得後執行的邏輯。Threads GraphQL JSON 與媒體檔案都只當成資料，不當成程式碼。

## Dashboard Privacy：Data usage mapping

> **注意：** 目前已上架的 Dashboard 只勾選了「Website content」。下次更新必須補勾「User activity」，讓 Dashboard 與 2026-12-04 版隱私權政策一致；「Personally identifiable information」與「Web history」維持不勾。

決策（2026-12-04）：勾選「Website content」與「User activity」兩項。官方 User Data FAQ 規定純本機處理也要揭露，所以不得選擇「完全不收集或使用資料」；送審當日仍須依 Dashboard 勾選框旁的說明逐項核對。

- **Website content — Yes:** 貼文文字與其他使用者產生的內容、貼文作者的公開帳號、發文時間、貼文／媒體 URL、貼文代碼、媒體類型與必要 DOM；用於下載、複製、排序、下載檔名及 UI。
- **User activity — Yes:** 即時處理放置與操作控制項所需的 click、pointer、scroll 與 keyboard events（不記錄、不建立活動紀錄）；第二層 opt-in 的進階擷取會檢查 Threads 貼文列表的網路回應。
- **Personally identifiable information — No:** 不讀取也不辨識使用者自己登入的 Threads 帳號、姓名、電子郵件或電話。貼文作者的公開帳號是頁面上的貼文內容，歸入 Website content。
- **Web history — No:** 只讀取目前分頁的 Threads 網址，用於判斷是否為支援／敏感頁面與產生貼文連結；不記錄、不保存造訪過的頁面，也不建立瀏覽紀錄。
- **Personal communications — No:** 私訊／inbox 路徑不啟動 runtime；不讀取私訊內容。
- **Authentication information — No:** 不讀取密碼、登入 token 或 authentication cookies。
- **Financial and payment information — No.**
- **Health information — No.**
- **Location — No.**

Dashboard certifications 全部應與程式碼及公開政策一致：

- 資料只用於或改善已揭露的單一目的；
- 不出售資料，也不移轉給無關的 analytics、廣告或追蹤服務；
- 不用於個人化廣告、profiling、信用或貸款判定；
- 不讓開發者或其他人員讀取使用者資料；
- 使用者要求下載時，只有既有媒體 host 收到傳回檔案所需的 HTTPS 請求；找不到媒體位址時，只會向 Threads 重新請求使用者正在瀏覽的該則貼文頁面一次；複製內容只寫入使用者的作業系統剪貼簿；
- 遵守 Chrome Web Store User Data Policy，包括 Limited Use requirements。

## Store disclosure summary

- Website content（含貼文作者的公開帳號）與必要 UI events：只在明確同意後於本機處理，以完成使用者要求；UI events 不記錄。
- 目前 Threads 網址：用於判斷支援／敏感頁面或換頁，並產生貼文連結，不建立瀏覽紀錄。
- 進階 GraphQL response inspection（限動態／貼文／個人檔案／搜尋類）：獨立 opt-in（首次揭露中的獨立開關或設定頁的確認視窗）、預設關閉。
- 使用者按下載且頁面沒有媒體位址時的同來源貼文頁面重新請求：只在使用者操作後觸發，每則貼文 30 秒內最多一次。
- 開發者收集、analytics、profiling、廣告、追蹤、資料出售：無。
- Remote code：無。
- Single purpose：Threads 貼文媒體下載與貼文文字／原始連結複製。

## Asset checklist

- **必需 — 128×128 Store／extension icon:** `extension/icon.svg` 是由設計者提供的 `ThreadsPlugin_org.svg` 正式向量原檔副本，`extension/icons/icon-128.png` 是 Store／extension 使用的正式輸出，格式為「96×96 圖案＋四邊各 16px 透明留白」以符合商店圖示規範；由 `node scripts/generate-icons.mjs`（無對應 npm script）從 `extension/icon.svg` 產生。16、32、48 px 版本由同一原檔產生並維持滿版（工具列小圖示不留白）。
- **必需 — 至少一張 screenshot:** `docs/store-assets/screenshot-01.png` 至 `screenshot-05.png` 是中文版素材，依上傳順序為：主視覺、複製原始連結、複製貼文內文、下載圖片與影片、功能與隱私設定。`docs/store-assets/en/` 內同名的五張是英文版，上傳到英文語系的截圖欄位。全部為 1280×800 PNG。
- **必需 — 440×280 small promotional tile:** `docs/store-assets/small-promo-440x280.png`，由 `npm run build:store-assets` 從 `extension/icon.svg` 產生，採用呼應展示頁與截圖的暖紙色漸層底（`#faf8f5` 至 `#e9e1d6`）與深墨色（`#252330`）置中線條主視覺，避免純白底在商店淺色背景失去邊界感（原始純白設計稿 `store-assets/promo-tile-source.png` 仍保留備查）；Dashboard 上傳前仍須人工確認實際預覽沒有裁切。
- **1400×560 marquee image:** `docs/store-assets/marquee-1400x560.png`，由 `npm run build:store-assets` 從 `extension/icon.svg` 產生，與小型宣傳圖共用相同的暖紙色漸層底與深墨色置中線條主視覺。狀態：已產生，待上傳 Dashboard 並人工確認預覽沒有裁切。
- Manifest／toolbar icons：16×16、32×32、48×48、128×128 均已 packaged。

五張最終 screenshot 已完成尺寸與內容核對，未包含私密貼文或憑證；Dashboard 上傳後仍須確認預覽沒有裁切、模糊或色彩異常。

## Distribution draft

以下是建議值，仍須由擁有者在 Dashboard 確認：

- Visibility：Public。
- Regions：Chrome Web Store 支援的全部地區；若擁有者希望限制地區，送審前改為實際選擇。
- Pricing：Free；沒有付費功能或 in-app purchase。
- Mature content：No。

## Reviewer test instructions

公開貼文的基本流程不需要把登入憑證放進 repo。可貼給 reviewer：

1. 安裝 extension 後開啟 `https://www.threads.com/` 或任一公開、含圖片／影片的 Threads 貼文。
2. 首次只會看到頁面內容處理揭露，裡面的「進階網路回應擷取」開關預設關閉；按「同意並啟用」後才會出現下載與複製控制項，只有先打開該開關才會一併啟用進階擷取。按「暫不啟用」會保持休眠且不重複提示，開關狀態不會生效。
3. 在公開貼文測試單張媒體下載、下載面板（下載全部／下載選取項目）、貼文文字複製與原始連結複製。下載會寫入 Chrome Downloads；複製結果會寫入系統剪貼簿。
4. 點工具列的 extension action icon 開啟小視窗：可看到「在 Threads 上啟用」總開關與四項頁面功能開關；點「更多設定」開啟完整設定頁。小視窗不含進階網路回應擷取；設定頁的進階擷取開關反映目前狀態（首次未一併開啟時為關閉），勾選時會先出現第二層揭露，取消不會啟用。確認啟用後，依提示 reload 已開啟的 Threads 分頁（建立新 document）。
5. 從設定頁停用進階擷取；目前 document 的 fetch/XHR wrapper 應立即還原並永久鎖定，頁面內容工具仍依第一層同意運作。在不 reload 的同一 document 重新啟用時，capture 應維持停止；reload 或開啟新 document 後才可再次啟動。再撤銷全部同意，控制項應立即移除，重新同意前維持休眠。小視窗總開關關閉等同撤銷同意並一併關閉進階擷取；重新開啟總開關只恢復頁面功能，不會恢復進階擷取，須回設定頁重新確認。
6. 瀏覽 `/login/`、`/messages/` 或 `/settings/` 等敏感路徑時，不應出現揭露或功能控制項，也不應啟動 capture。

若 Store reviewer 無法在未登入狀態存取測試貼文，擁有者應只透過 Dashboard 的 Test instructions／credentials 欄位安全提供專用測試帳號；不得把憑證寫入 repo、ZIP、issue、screenshot 或一般 listing 文案。

## External submission preconditions

- 完成 `manual-test-checklist.md` 全部項目與 sign-off，並把 Manual browser sign-off status 改為 `READY`。
- 真實已安裝版本的 1280×800 screenshot 與 440×280 small promo tile 已完成並通過本機尺寸／內容檢視；Dashboard 上傳前仍應確認實際預覽沒有裁切。
- 將 `PRIVACY.md` 發佈到穩定、無需登入的 HTTPS URL，逐字核對公開內容後，把 Privacy policy public URL status 改為 `READY`。
- 在 Dashboard 核對 developer account 的聯絡信箱、身分／付款註冊狀態、single purpose、permissions、remote code、data usage certifications、distribution 與 reviewer instructions。
- 重新確認 production ZIP checksum 與真實驗收所用 build 完全相同。
- 未獲使用者另外明確授權前，不得 upload、submit for review 或 publish。

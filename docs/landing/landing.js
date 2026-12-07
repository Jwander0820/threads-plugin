// 中文版與 /en/ 英文版共用這支程式；文字依 <html lang> 取自下方字典。
const LANG = document.documentElement.lang.startsWith('zh') ? 'zh' : 'en';
const MESSAGES = {
  zh: {
    themeToLight: '切換為淺色模式', themeToDark: '切換為深色模式',
    pasteHint: '剛剛複製的內容，貼到下面看看 ↓',
    pasteOther: '這是其他內容。',
    pasteShareUrl: '比對成功：Threads 分享短連結（含追蹤碼）。',
    pastePostUrl: '比對成功：貼文原始連結。',
    pasteReplyUrl: '比對成功：留言原始連結。',
    pasteReplyShareUrl: '比對成功：留言分享短連結（含追蹤碼）。',
    pasteSecret: '比對成功：你找到橘站長的隱藏留言了！',
    pastePostText: '比對成功：貼文內文。',
    pasteReplyText: '比對成功：留言內文。',
    pasteTooLong: '這裡是複製測試區，作文比賽請往隔壁棚！先貼一小段就好。',
    noRecipients: '沒有符合的示範收件人。',
    weirdRecipient: '根本就沒有這種奇怪的收件人（惱',
    toolProgress: count => '已試玩 ' + count + '／3 個 Threads Plugin 工具',
    shareText: 'Threads Plugin：在電腦版 Chrome 下載 Threads 圖片影片、複製內文與原始連結。',
    sendCopied: '已複製網址，到電腦的瀏覽器貼上開啟。',
    sendFailed: '無法自動複製，請手動複製網址列的網址。',
    sharedWith: name => '模擬分享給「' + name + '」。對方已讀，正在籌小魚乾。',
    copyManually: '請手動複製下方已選取的內容。',
    copiedPostText: '已複製貼文內文。',
    copiedPostLink: '已複製貼文原始連結。',
    likedPost: '你喜歡這則示範貼文。', unliked: '已收回愛心。',
    repostedPost: '你已轉發這則示範貼文。', unreposted: '已撤回轉發。',
    copiedCleanLink: '已複製原始連結（已去除追蹤碼）。', copiedShareLink: '已複製分享短連結（含追蹤碼）。',
    revealSpoiler: '顯示劇透', markSpoiler: '標示劇透', unmarkSpoiler: '取消標示為劇透',
    twoHours: '2 小時', justNow: '剛剛', you: '你',
    replyingTo: user => '正在回覆 @' + user,
    replyPlaceholder: user => '回覆 ' + user + '……',
    deletedReply: '已刪除你的示範留言。',
    replyOptions: '你的留言選項',
    copiedReplyWithSpoiler: '已複製完整留言，包含遮住的劇透文字。', copiedReply: '已複製留言。',
    likedReply: '你喜歡這則留言。', unlikeReplyLabel: '收回留言愛心', likeReplyLabel: '喜歡留言',
    repostedReply: '已轉發留言。', unrepostedReply: '已撤回。',
    copiedReplyLink: '已複製留言連結。',
    emptyReply: '請輸入留言內容。',
    replyAdded: '你的留言已加入這則示範貼文。',
    downloadTease: '剛剛只是模擬，還沒有下載。真的想收藏橘站長的瑜伽照？這張給你。',
    fetchingImage: '正在取得圖片…',
    handedToBrowser: '已將圖片交給瀏覽器下載。',
    itemHandedOff: '已交由瀏覽器下載',
    summaryHandedOff: '已將 1 張相片交給瀏覽器下載。',
    fetchFailed: '未能取得圖片，請再試一次。',
    itemFailed: '下載失敗，可重試',
    summaryFailed: '1 個項目失敗，可重試。',
    decorTeases: [
      '這些只是裝飾，展示頁沒做這麼多功能啦。',
      '真的沒有彩蛋，別再點了。',
      '……好啦你贏了，橘站長頒給你半包小魚乾 🐟',
      '小魚乾已經發完了，明天請早。'
    ]
  },
  en: {
    themeToLight: 'Switch to light mode', themeToDark: 'Switch to dark mode',
    pasteHint: 'Paste what you just copied below ↓',
    pasteOther: 'That is something else.',
    pasteShareUrl: 'Match: Threads share short link (with tracking code).',
    pastePostUrl: 'Match: original post link.',
    pasteReplyUrl: 'Match: original reply link.',
    pasteReplyShareUrl: 'Match: reply share short link (with tracking code).',
    pasteSecret: "Match: you found the stationmaster's secret reply!",
    pastePostText: 'Match: post text.',
    pasteReplyText: 'Match: reply text.',
    pasteTooLong: "This is a copy test, not an essay contest! Try a short snippet first.",
    noRecipients: 'No demo recipients match.',
    weirdRecipient: "There's no such weird recipient, okay?! (annoyed)",
    toolProgress: count => 'Tried ' + count + ' of 3 Threads Plugin tools',
    shareText: 'Threads Plugin: download Threads photos and videos, copy post text and original links in desktop Chrome.',
    sendCopied: 'Link copied. Paste it into a browser on your computer.',
    sendFailed: "Couldn't copy automatically. Please copy the address from the address bar.",
    sharedWith: name => 'Pretend-shared with "' + name + '". Seen — they are already saving up dried fish.',
    copyManually: 'Please copy the selected text below manually.',
    copiedPostText: 'Post text copied.',
    copiedPostLink: 'Original post link copied.',
    likedPost: 'You liked this demo post.', unliked: 'Like removed.',
    repostedPost: 'You reposted this demo post.', unreposted: 'Repost undone.',
    copiedCleanLink: 'Original link copied, tracking codes removed.', copiedShareLink: 'Share short link copied (with tracking code).',
    revealSpoiler: 'Reveal spoiler', markSpoiler: 'Mark as spoiler', unmarkSpoiler: 'Unmark spoiler',
    twoHours: '2h', justNow: 'Just now', you: 'You',
    replyingTo: user => 'Replying to @' + user,
    replyPlaceholder: user => 'Reply to ' + user + '…',
    deletedReply: 'Your demo reply was deleted.',
    replyOptions: 'Your reply options',
    copiedReplyWithSpoiler: 'Full reply copied, hidden spoiler text included.', copiedReply: 'Reply copied.',
    likedReply: 'You liked this reply.', unlikeReplyLabel: 'Unlike reply', likeReplyLabel: 'Like reply',
    repostedReply: 'Reply reposted.', unrepostedReply: 'Repost undone.',
    copiedReplyLink: 'Reply link copied.',
    emptyReply: 'Please write a reply.',
    replyAdded: 'Your reply was added to this demo post.',
    downloadTease: "That was only a simulation — nothing downloaded yet. Really want to keep the stationmaster's yoga shot? It's yours.",
    fetchingImage: 'Fetching image…',
    handedToBrowser: 'Image handed to the browser for download.',
    itemHandedOff: 'Handed to the browser for download',
    summaryHandedOff: '1 photo handed to the browser for download.',
    fetchFailed: 'Could not fetch the image. Please try again.',
    itemFailed: 'Failed — retry available',
    summaryFailed: '1 item failed — retry available.',
    decorTeases: [
      "These are just for show. The demo doesn't do all that.",
      "Seriously, there's no easter egg here. Stop clicking.",
      '…Fine, you win. The stationmaster awards you half a bag of dried fish 🐟',
      'All out of dried fish. Come back tomorrow.'
    ]
  }
}[LANG];
// 圖片與素材以這支程式所在的資料夾為準，/en/ 子頁也能找到。
const ASSET_BASE = new URL('.', document.currentScript.src);

const feedback = document.querySelector('.feedback');
const manual = document.querySelector('#manual');
const photo = document.querySelector('.photo');
// 同一則範例貼文的兩個網址；短碼本身不包含作者或貼文代碼。
const shareUrl = 'https://www.threads.com/share/GhERm0Jul';
const postUrl = 'https://www.threads.com/@jwander87/post/DgabC-LmC6F';
const replyUrl = 'https://www.threads.com/@jwander87/post/DgabH39GCNm';
const replyShareUrl = 'https://www.threads.com/share/ELIJ5q1kH';
const secretReplyUrl = 'https://www.threads.com/@jwander87/post/DgabHLpmBNz';
const secretShareUrl = 'https://www.threads.com/share/FfIKdjVRv';
let shareTarget;

const themeButton = document.querySelector('#theme');
const systemTheme = matchMedia('(prefers-color-scheme: dark)');
let themeChoice;
try { themeChoice = localStorage.getItem('landing-theme'); } catch {}
function applyTheme() {
  const dark = themeChoice ? themeChoice === 'dark' : systemTheme.matches;
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  themeButton.setAttribute('aria-pressed', String(dark));
  themeButton.title = dark ? MESSAGES.themeToLight : MESSAGES.themeToDark;
}
themeButton.onclick = () => {
  themeChoice = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('landing-theme', themeChoice); } catch {}
  applyTheme();
};
systemTheme.addEventListener('change', applyTheme);
applyTheme();

const pasteInput = document.querySelector('#paste-test');
const clearPaste = document.querySelector('#clear-paste');
const pasteStatus = document.querySelector('#paste-status');
// 說明句後面的狀態欄：複製後顯示提示，貼上後顯示比對結果。空間事先保留，不會推動測試框。
function setPasteStatus(text, state) {
  pasteStatus.textContent = text;
  pasteStatus.dataset.state = text ? state : '';
  pasteStatus.classList.remove('fresh');
  if (text) {
    void pasteStatus.offsetWidth; // 重新觸發淡入
    pasteStatus.classList.add('fresh');
  }
}
function updatePasteResult() {
  const value = pasteInput.value.trim();
  let key = 'pasteOther';
  if (!value) key = '';
  else if (value === shareUrl) key = 'pasteShareUrl';
  else if (value === postUrl) key = 'pastePostUrl';
  else if (value === replyUrl) key = 'pasteReplyUrl';
  else if (value === replyShareUrl) key = 'pasteReplyShareUrl';
  else if (value === secretReplyUrl || value === secretShareUrl) key = 'pasteSecret';
  else if (value === document.querySelector('#post-text').textContent) key = 'pastePostText';
  else if ([...document.querySelectorAll('.reply-row p')].some(p => p.textContent === value)) key = 'pasteReplyText';
  else if ([...value].length > 500) key = 'pasteTooLong';
  setPasteStatus(key ? MESSAGES[key] : '', /^paste(?!Other|TooLong)/.test(key) ? 'match' : 'other');
  clearPaste.disabled = !pasteInput.value;
}
pasteInput.oninput = updatePasteResult;
clearPaste.onclick = () => {
  pasteInput.value = '';
  updatePasteResult();
  pasteInput.focus();
};

const search = document.querySelector('#search-people');
const people = [...document.querySelectorAll('.person')];
const shareNote = document.querySelector('#share-note');
function filterPeople() {
  const query = search.value.trim().toLowerCase();
  for (const person of people) person.hidden = !person.textContent.toLowerCase().includes(query);
  // 彩蛋：搜尋 114514 時換一句吐槽。
  const noMatch = query.includes('114514') ? MESSAGES.weirdRecipient : MESSAGES.noRecipients;
  shareNote.textContent = people.every(person => person.hidden) ? noMatch : '';
}
search.oninput = filterPeople;
for (const person of people) {
  person.onclick = () => {
    shareNote.textContent = MESSAGES.sharedWith(person.querySelector('small').textContent);
  };
}
for (const button of document.querySelectorAll('[data-joke]')) {
  button.onclick = () => { shareNote.textContent = button.dataset.joke; };
}

function announce(message) {
  manual.hidden = true;
  feedback.textContent = message;
}

async function copySample(value, message) {
  try {
    await navigator.clipboard.writeText(value);
    announce(message);
    pointAtPasteTest();
  } catch {
    announce(MESSAGES.copyManually);
    manual.value = value;
    manual.hidden = false;
    manual.focus();
    manual.select();
  }
}


document.querySelector('#copy-text').onclick = () =>
  copySample(document.querySelector('#post-text').textContent, MESSAGES.copiedPostText);
document.querySelector('#copy-link').onclick = () => copySample(postUrl, MESSAGES.copiedPostLink);

function toggleAction(button, enabledMessage, disabledMessage) {
  const enabled = button.getAttribute('aria-pressed') !== 'true';
  button.setAttribute('aria-pressed', String(enabled));
  announce(enabled ? enabledMessage : disabledMessage);
}
document.querySelector('#like').onclick = event =>
  toggleAction(event.currentTarget, MESSAGES.likedPost, MESSAGES.unliked);
document.querySelector('#repost').onclick = event =>
  toggleAction(event.currentTarget, MESSAGES.repostedPost, MESSAGES.unreposted);

function openShare(clean, short) {
  shareTarget = {clean, share: short};
  search.value = '';
  filterPeople();
  document.querySelector('#share-dialog').showModal();
}
document.querySelector('#share').onclick = () => openShare(postUrl, shareUrl);
document.querySelector('#picker').onclick = () => {
  document.querySelector('#thumbnail').src = photo.currentSrc;
  document.querySelector('#open-photo').href = photo.currentSrc;
  document.querySelector('#picker-dialog').showModal();
};
for (const button of document.querySelectorAll('[data-close]')) {
  button.onclick = () => button.closest('dialog').close();
}
for (const button of document.querySelectorAll('[data-copy]')) {
  button.onclick = () => {
    button.closest('dialog').close();
    copySample(shareTarget[button.dataset.copy], button.dataset.copy === 'clean' ? MESSAGES.copiedCleanLink : MESSAGES.copiedShareLink);
  };
}

const replyBody = document.querySelector('#reply-body');
const publish = document.querySelector('#reply-form [type=submit]');
const postAuthor = document.querySelector('.byline strong').textContent;
const postAvatar = document.querySelector('.byline .avatar').textContent;
const visitorAvatar = document.querySelector('.writer-line .face').textContent;
let parentRow;
const draftMarks = document.querySelector('.draft-marks');
const markButton = document.querySelector('#mark-spoiler');
let marked = [];
let previousDraft = '';
let editStart = 0;
let editEnd = 0;

function renderSegments(target, value, flags, draft) {
  target.replaceChildren();
  for (let start = 0; start < value.length;) {
    let end = start + 1;
    while (end < value.length && !!flags[end] === !!flags[start]) end++;
    const part = value.slice(start, end);
    if (flags[start]) {
      const segment = document.createElement(draft ? 'mark' : 'span');
      if (!draft) {
        segment.className = 'spoiler';
        segment.tabIndex = 0;
        segment.setAttribute('role', 'button');
        segment.setAttribute('aria-label', MESSAGES.revealSpoiler);
      }
      segment.textContent = part;
      target.append(segment);
    } else target.append(part);
    start = end;
  }
}

function updateSelection() {
  const {selectionStart: start, selectionEnd: end} = replyBody;
  markButton.hidden = start === end;
  markButton.textContent = start < end && marked.slice(start, end).every(Boolean)
    ? MESSAGES.unmarkSpoiler : MESSAGES.markSpoiler;
}
replyBody.addEventListener('selectionchange', updateSelection);
replyBody.addEventListener('select', updateSelection);
replyBody.addEventListener('beforeinput', () => {
  editStart = replyBody.selectionStart;
  editEnd = replyBody.selectionEnd;
});
replyBody.addEventListener('scroll', () => { draftMarks.scrollTop = replyBody.scrollTop; });
markButton.addEventListener('mousedown', event => event.preventDefault());
markButton.onclick = () => {
  const {selectionStart: start, selectionEnd: end} = replyBody;
  marked.fill(!marked.slice(start, end).every(Boolean), start, end);
  renderSegments(draftMarks, replyBody.value, marked, true);
  replyBody.focus();
  updateSelection();
};
function revealSpoiler(event) {
  const segment = event.target.closest('.spoiler');
  if (!segment || (event.type === 'keydown' && !['Enter', ' '].includes(event.key))) return;
  event.preventDefault();
  segment.replaceWith(segment.textContent);
}
for (const type of ['click', 'keydown']) document.addEventListener(type, revealSpoiler);
function compose(row) {
  parentRow = row;
  const user = row?.querySelector('strong').textContent || postAuthor;
  document.querySelector('#source-user').textContent = user;
  document.querySelector('#source-time').textContent = row?.dataset.time || MESSAGES.twoHours;
  document.querySelector('#source-parent').textContent = row ? MESSAGES.replyingTo(row.dataset.parent) : '';
  const source = row?.querySelector('p') || document.querySelector('#post-text');
  document.querySelector('#source-text').replaceChildren(...source.cloneNode(true).childNodes);
  document.querySelector('.source-line .face').textContent = row?.dataset.avatar || postAvatar;
  replyBody.placeholder = MESSAGES.replyPlaceholder(user);
  replyBody.value = '';
  marked = [];
  previousDraft = '';
  draftMarks.replaceChildren();
  updateSelection();
  publish.disabled = true;
  document.querySelector('#reply-dialog').showModal();
  replyBody.focus();
}
document.querySelector('#reply').onclick = () => compose(null);

// 彩蛋：回覆視窗裡的裝飾圖示每點三下吐槽一次，語氣一次比一次無奈。
const composeTease = document.querySelector('#compose-tease');
let decorClicks = 0;
let teaseTimer;
for (const decor of document.querySelectorAll('.compose-tools svg, .compose-more, .compose-foot small')) {
  decor.classList.add('decor-tease');
  decor.addEventListener('click', () => {
    decorClicks += 1;
    if (decorClicks % 3) return;
    const lines = MESSAGES.decorTeases;
    composeTease.textContent = lines[Math.min(decorClicks / 3, lines.length) - 1];
    composeTease.classList.add('show');
    clearTimeout(teaseTimer);
    teaseTimer = setTimeout(() => composeTease.classList.remove('show'), 3600);
  });
}
const replyMenu = document.querySelector('#reply-menu');
let menuRow;
let menuTrigger;
replyMenu.addEventListener('toggle', event => {
  if (event.newState === 'closed') {
    menuTrigger?.setAttribute('aria-expanded', 'false');
    menuRow = null;
  }
});
document.querySelector('#delete-reply').onclick = () => {
  const row = menuRow;
  if (!row?.isConnected) return;
  replyMenu.hidePopover();
  row.remove();
  document.querySelector('#reply').focus();
  announce(MESSAGES.deletedReply);
};
function decorateReply(row, parent, time, own = false) {
  const cleanUrl = own ? secretReplyUrl : replyUrl;
  const shortUrl = own ? secretShareUrl : replyShareUrl;
  row.dataset.parent = parent;
  row.dataset.time = time;
  const author = row.querySelector('strong');
  const head = document.createElement('header');
  head.innerHTML = '<i class="face"></i><small></small><span aria-hidden="true">···</span>';
  if (own) row.dataset.avatar = visitorAvatar;
  head.firstChild.textContent = row.dataset.avatar;
  head.firstChild.setAttribute('aria-hidden', 'true');
  head.querySelector('small').textContent = time;
  if (own) {
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'reply-more';
    more.textContent = '···';
    more.setAttribute('aria-label', MESSAGES.replyOptions);
    more.setAttribute('aria-expanded', 'false');
    more.setAttribute('aria-controls', 'reply-menu');
    more.onclick = () => {
      if (menuTrigger === more && replyMenu.matches(':popover-open')) {
        replyMenu.hidePopover();
        return;
      }
      replyMenu.hidePopover();
      menuTrigger?.setAttribute('aria-expanded', 'false');
      menuRow = row;
      menuTrigger = more;
      more.setAttribute('aria-expanded', 'true');
      const bounds = more.getBoundingClientRect();
      replyMenu.style.left = Math.max(8, Math.min(bounds.right - 180, innerWidth - 188)) + 'px';
      replyMenu.style.top = Math.max(8, Math.min(bounds.bottom + 4, innerHeight - 72)) + 'px';
      replyMenu.showPopover();
    };
    head.lastChild.replaceWith(more);
  }
  head.firstChild.after(author);
  row.prepend(head);
  const bar = document.createElement('div');
  bar.className = 'actions reply-actions';
  for (const id of ['like','reply','repost','share','copy-link','copy-text']) {
    const original = document.getElementById(id);
    const button = original.cloneNode(true);
    button.removeAttribute('id');
    button.dataset.action = id;
    if (button.hasAttribute('aria-pressed')) button.setAttribute('aria-pressed','false');
    button.onclick = () => {
      if (id === 'reply') compose(row);
      else if (id === 'copy-text') {
        const body = row.querySelector('p');
        copySample(body.textContent, body.querySelector('.spoiler') ? MESSAGES.copiedReplyWithSpoiler : MESSAGES.copiedReply);
      }
      else if (id === 'like') {
        toggleAction(button, MESSAGES.likedReply, MESSAGES.unliked);
        const liked = button.getAttribute('aria-pressed') === 'true';
        button.setAttribute('aria-label', liked ? MESSAGES.unlikeReplyLabel : MESSAGES.likeReplyLabel);
      } else if (id === 'repost') toggleAction(button, MESSAGES.repostedReply, MESSAGES.unrepostedReply);
      else if (id === 'copy-link') copySample(cleanUrl, MESSAGES.copiedReplyLink);
      else if (id === 'share') openShare(cleanUrl, shortUrl);
    };
    bar.append(button);
  }
  row.append(bar);
}
decorateReply(document.querySelector('.reply-row'), postAuthor, MESSAGES.twoHours);
replyBody.oninput = () => {
  const value = replyBody.value;
  let start = 0;
  while (start < editStart && start < value.length && value[start] === previousDraft[start]) start++;
  let oldEnd = previousDraft.length;
  let end = value.length;
  while (oldEnd > Math.max(start, editEnd) && end > start && previousDraft[oldEnd - 1] === value[end - 1]) {
    oldEnd--;
    end--;
  }
  const inherit = oldEnd > start ? marked.slice(start, oldEnd).every(Boolean) : marked[start - 1] && marked[start];
  marked.splice(start, oldEnd - start, ...Array(end - start).fill(!!inherit));
  previousDraft = value;
  renderSegments(draftMarks, value, marked, true);
  updateSelection();
  replyBody.setCustomValidity('');
  publish.disabled = !value.trim();
};
replyBody.addEventListener('keydown', event => {
  if (event.key === 'Enter' && event.ctrlKey && !event.isComposing) {
    event.preventDefault();
    if (!publish.disabled) document.querySelector('#reply-form').requestSubmit(publish);
  }
});
document.querySelector('#reply-form').onsubmit = event => {
  event.preventDefault();
  const value = replyBody.value.trim();
  if (!value) {
    replyBody.setCustomValidity(MESSAGES.emptyReply);
    replyBody.reportValidity();
    return;
  }
  const row = document.createElement('div');
  row.className = 'reply-row';
  const author = document.createElement('strong');
  author.textContent = MESSAGES.you;
  const content = document.createElement('p');
  const offset = replyBody.value.length - replyBody.value.trimStart().length;
  renderSegments(content, value, marked.slice(offset), false);
  row.append(author, content);
  decorateReply(row, parentRow?.querySelector('strong').textContent || postAuthor, MESSAGES.justNow, true);
  if (parentRow) parentRow.after(row); else document.querySelector('#replies').append(row);
  replyBody.value = '';
  replyBody.closest('dialog').close();
  announce(MESSAGES.replyAdded);
};

const confirmation = document.querySelector('#download-confirm');
const confirmPhoto = document.querySelector('#confirm-photo');
// 與擴充功能的 buildMediaFilename 相同：貼文發布時間，以 UTC 表示並加上 Z。
function formatDemoTimestamp(date) {
  const pad = value => String(value).padStart(2, '0');
  const day = date.getUTCFullYear() + pad(date.getUTCMonth() + 1) + pad(date.getUTCDate());
  const time = pad(date.getUTCHours()) + pad(date.getUTCMinutes()) + pad(date.getUTCSeconds());
  return day + '-' + time + 'Z';
}
// 示範貼文標示為「2 小時」前發布。
const demoTimestamp = formatDemoTimestamp(new Date(Date.now() - 2 * 60 * 60 * 1000));
const demoFilename = postAuthor + '_' + demoTimestamp + '_THrEaDsp1U9iN_photo_01.webp';
document.querySelector('#demo-filename').textContent = demoFilename;
confirmPhoto.download = demoFilename;
function previewDownload() {
  document.querySelector('#download-message').textContent = MESSAGES.downloadTease;
  confirmPhoto.href = photo.currentSrc;
  confirmation.showModal();
}
confirmPhoto.onclick = event => {
  event.preventDefault();
  confirmation.close();
  savePickerPhoto();
};
document.querySelector('#download').onclick = previewDownload;
const selected = document.querySelector('#selected-media');
const allMedia = document.querySelector('#all-media');
const saveSelected = document.querySelector('#save-selected');
const saveAll = document.querySelector('#save-all');
const retry = document.querySelector('#retry');
const summary = document.querySelector('.picker-summary');
const itemStatus = document.querySelector('#item-status');
const selectCount = document.querySelector('#select-count');
let pickerBusy = false;
// 和擴充功能一樣：沒勾選任何項目時，「下載選取項目」顯示為停用。
function syncSelection() {
  allMedia.checked = selected.checked;
  selectCount.textContent = (selected.checked ? 1 : 0) + ' / 1';
  saveSelected.disabled = pickerBusy || !selected.checked;
}
selected.onchange = syncSelection;
allMedia.onchange = () => { selected.checked = allMedia.checked; syncSelection(); };
// 重新整理後瀏覽器可能保留勾選狀態，載入時先同步一次。
syncSelection();
// 和擴充功能一樣：直接點縮圖就下載這一張。
document.querySelector('#thumb-download').onclick = previewDownload;
function setItemStatus(text, status) {
  itemStatus.textContent = text;
  itemStatus.dataset.status = status || '';
}

async function getDownloadSource() {
  if (location.protocol !== 'file:') return photo.currentSrc;
  const script = document.createElement('script');
  script.src = new URL('store-assets/local-photo.js', ASSET_BASE).href;
  try {
    await new Promise((resolve, reject) => {
      script.onload = resolve;
      script.onerror = reject;
      document.head.append(script);
    });
    return script.dataset.src;
  } finally {
    script.remove();
  }
}

async function savePickerPhoto() {
  pickerBusy = true;
  saveSelected.disabled = saveAll.disabled = retry.disabled = true;
  setItemStatus(MESSAGES.fetchingImage);
  summary.textContent = '';
  try {
    const response = await fetch(await getDownloadSource());
    if (!response.ok) throw new Error('Media unavailable');
    const blob = await response.blob();
    if (!blob.type.startsWith('image/')) throw new Error('Invalid image');
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = demoFilename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    announce(MESSAGES.handedToBrowser);
    setItemStatus(MESSAGES.itemHandedOff, 'success');
    summary.textContent = MESSAGES.summaryHandedOff;
  } catch {
    announce(MESSAGES.fetchFailed);
    setItemStatus(MESSAGES.itemFailed, 'failed');
    summary.textContent = MESSAGES.summaryFailed;
    retry.disabled = false;
  } finally {
    pickerBusy = false;
    saveAll.disabled = false;
    syncSelection();
  }
}
saveSelected.onclick = () => {
  if (selected.checked) previewDownload();
};
saveAll.onclick = retry.onclick = previewDownload;
for (const dialog of document.querySelectorAll('#demo dialog')) {
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
}

// 閒置提示：示範貼文的工具列完整出現在畫面上、分頁也在前景時才計時。一直沒人試用
// Threads Plugin 工具，就讓工具輕跳一下提醒；最多提醒三次，試用任一工具後就不再出現。
const NUDGE_FIRST_DELAY = 8000;
const NUDGE_REPEAT_DELAY = 15000;
const NUDGE_DURATION = 1700;
const demoPost = document.querySelector('.post');
const demoToolbar = demoPost.querySelector(':scope > .actions');
const PLUGIN_TOOLS = '#copy-link, #copy-text, #picker, #download, ' +
  '.reply-actions [data-action="copy-link"], .reply-actions [data-action="copy-text"]';
let nudgesLeft = 3;
let triedTool = false;
let demoInView = false;
let nudgeTimer = 0;
let nudgeEndTimer = 0;

function stopNudge() {
  clearTimeout(nudgeTimer);
  clearTimeout(nudgeEndTimer);
  demoPost.classList.remove('nudge');
}
function scheduleNudge(delay) {
  clearTimeout(nudgeTimer);
  if (triedTool || nudgesLeft <= 0 || !demoInView || document.hidden) return;
  nudgeTimer = setTimeout(playNudge, delay);
}
function playNudge() {
  if (triedTool || !demoInView || document.hidden) return;
  nudgesLeft -= 1;
  demoPost.classList.remove('nudge');
  void demoPost.offsetWidth; // 重新觸發 CSS 動畫
  demoPost.classList.add('nudge');
  nudgeEndTimer = setTimeout(() => demoPost.classList.remove('nudge'), NUDGE_DURATION);
  scheduleNudge(NUDGE_REPEAT_DELAY);
}
document.addEventListener('click', event => {
  if (triedTool || !event.target.closest?.(PLUGIN_TOOLS)) return;
  triedTool = true;
  stopNudge();
}, true);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) clearTimeout(nudgeTimer);
  else scheduleNudge(NUDGE_FIRST_DELAY);
});
if ('IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => {
    demoInView = entry.isIntersecting && entry.intersectionRatio >= 0.9;
    if (demoInView) scheduleNudge(nudgesLeft === 3 ? NUDGE_FIRST_DELAY : NUDGE_REPEAT_DELAY);
    else clearTimeout(nudgeTimer);
  }, { threshold: [0, 0.9, 1] }).observe(demoToolbar);
}

// 複製成功後，提示可以貼到測試框比對：測試框亮一下並顯示提示。
// 版面上下排列（手機、窄螢幕）時，第一次複製會捲到測試框，之後不再自動捲動。
const pastePad = document.querySelector('.paste-pad');
const stackedLayout = matchMedia('(max-width: 1023px)');
const prefersReducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let scrolledToPaste = false;
let pasteAttentionTimer = 0;
function pointAtPasteTest() {
  setPasteStatus(MESSAGES.pasteHint, 'hint');
  pastePad.classList.remove('attention');
  void pastePad.offsetWidth; // 重新觸發 CSS 動畫
  pastePad.classList.add('attention');
  clearTimeout(pasteAttentionTimer);
  pasteAttentionTimer = setTimeout(() => pastePad.classList.remove('attention'), 2400);
  if (stackedLayout.matches && !scrolledToPaste) {
    scrolledToPaste = true;
    pastePad.scrollIntoView({ block: 'center', behavior: prefersReducedMotion.matches ? 'auto' : 'smooth' });
  }
}

// 試玩進度：三個 Threads Plugin 工具（原始連結、內文、下載）各試過一次就打勾，
// 三個都試過後，在示範區下方出現安裝連結。只記在目前頁面，不會儲存。
const TOOL_KINDS = [
  ['link', '#copy-link, .reply-actions [data-action="copy-link"], [data-copy="clean"]'],
  ['text', '#copy-text, .reply-actions [data-action="copy-text"]'],
  ['media', '#picker, #download']
];
const toolProgress = document.querySelector('#tool-progress');
const tryCta = document.querySelector('#try-cta');
const triedKinds = new Set();
function renderToolProgress() {
  toolProgress.textContent = TOOL_KINDS.map(([kind]) => (triedKinds.has(kind) ? '✓' : '○')).join('');
  const label = MESSAGES.toolProgress(triedKinds.size);
  toolProgress.title = label;
  toolProgress.setAttribute('aria-label', label);
  toolProgress.classList.toggle('done', triedKinds.size === TOOL_KINDS.length);
}
document.addEventListener('click', event => {
  const kind = TOOL_KINDS.find(([, selector]) => event.target.closest?.(selector))?.[0];
  if (!kind || triedKinds.has(kind)) return;
  triedKinds.add(kind);
  renderToolProgress();
  if (triedKinds.size === TOOL_KINDS.length && tryCta.hidden) tryCta.hidden = false;
}, true);
renderToolProgress();

// 手機訪客：用系統分享把這個網址傳到自己的電腦；不支援分享時改為複製網址。
const sendButton = document.querySelector('#send-to-desktop');
const sendStatus = document.querySelector('#send-status');
sendButton.addEventListener('click', async () => {
  const url = location.origin + location.pathname;
  sendStatus.textContent = '';
  if (navigator.share) {
    try {
      await navigator.share({ title: document.title, text: MESSAGES.shareText, url });
      return;
    } catch (error) {
      if (error?.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    sendStatus.textContent = MESSAGES.sendCopied;
  } catch {
    sendStatus.textContent = MESSAGES.sendFailed;
  }
});

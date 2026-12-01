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
  themeButton.title = dark ? '切換為淺色模式' : '切換為深色模式';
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
const pasteResult = document.querySelector('#paste-result');
function updatePasteResult() {
  const value = pasteInput.value.trim();
  let result = '這是其他內容。';
  if (!value) result = '';
  else if (value === shareUrl) result = '比對成功：Threads 分享短連結（含追蹤碼）。';
  else if (value === postUrl) result = '比對成功：貼文原始連結。';
  else if (value === replyUrl) result = '比對成功：留言原始連結。';
  else if (value === replyShareUrl) result = '比對成功：留言分享短連結（含追蹤碼）。';
  else if (value === secretReplyUrl || value === secretShareUrl) result = '比對成功：你找到橘站長的隱藏留言了！';
  else if (value === document.querySelector('#post-text').textContent) result = '比對成功：貼文內文。';
  else if ([...document.querySelectorAll('.reply-row p')].some(p => p.textContent === value)) result = '比對成功：留言內文。';
  else if ([...value].length > 500) result = '這裡是複製測試區，作文比賽請往隔壁棚！先貼一小段就好。';
  pasteResult.textContent = result;
  pasteResult.dataset.match = String(result.startsWith('比對成功'));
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
  shareNote.textContent = people.every(person => person.hidden) ? '沒有符合的示範收件人。' : '';
}
search.oninput = filterPeople;
for (const person of people) {
  person.onclick = () => {
    shareNote.textContent = '模擬分享給「' + person.querySelector('small').textContent + '」。對方已讀，正在籌小魚乾。';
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
  } catch {
    announce('請手動複製下方已選取的內容。');
    manual.value = value;
    manual.hidden = false;
    manual.focus();
    manual.select();
  }
}


document.querySelector('#copy-text').onclick = () =>
  copySample(document.querySelector('#post-text').textContent, '已複製貼文內文。');
document.querySelector('#copy-link').onclick = () => copySample(postUrl, '已複製貼文原始連結。');

function toggleAction(button, enabledMessage, disabledMessage) {
  const enabled = button.getAttribute('aria-pressed') !== 'true';
  button.setAttribute('aria-pressed', String(enabled));
  announce(enabled ? enabledMessage : disabledMessage);
}
document.querySelector('#like').onclick = event =>
  toggleAction(event.currentTarget, '你喜歡這則示範貼文。', '已收回愛心。');
document.querySelector('#repost').onclick = event =>
  toggleAction(event.currentTarget, '你已轉發這則示範貼文。', '已撤回轉發。');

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
  document.querySelector('#picker-post-id').textContent = new URL(postUrl).pathname.split('/').pop();
  document.querySelector('#picker-dialog').showModal();
};
for (const button of document.querySelectorAll('[data-close]')) {
  button.onclick = () => button.closest('dialog').close();
}
for (const button of document.querySelectorAll('[data-copy]')) {
  button.onclick = () => {
    button.closest('dialog').close();
    copySample(shareTarget[button.dataset.copy], button.dataset.copy === 'clean' ? '已複製原始連結。' : '已複製分享短連結（含追蹤碼）。');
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
        segment.setAttribute('aria-label', '顯示劇透');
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
    ? '取消標示為劇透' : '標示劇透';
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
  document.querySelector('#source-time').textContent = row?.dataset.time || '2 小時';
  document.querySelector('#source-parent').textContent = row ? '正在回覆 @' + row.dataset.parent : '';
  const source = row?.querySelector('p') || document.querySelector('#post-text');
  document.querySelector('#source-text').replaceChildren(...source.cloneNode(true).childNodes);
  document.querySelector('.source-line .face').textContent = row?.dataset.avatar || postAvatar;
  replyBody.placeholder = '回覆 ' + user + '……';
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
  announce('已刪除你的示範留言。');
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
    more.setAttribute('aria-label', '你的留言選項');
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
        copySample(body.textContent, body.querySelector('.spoiler') ? '已複製完整留言，包含遮住的劇透文字。' : '已複製留言。');
      }
      else if (id === 'like') {
        toggleAction(button,'你喜歡這則留言。','已收回愛心。');
        const liked = button.getAttribute('aria-pressed') === 'true';
        button.setAttribute('aria-label', liked ? '收回留言愛心' : '喜歡留言');
      } else if (id === 'repost') toggleAction(button,'已轉發留言。','已撤回。');
      else if (id === 'copy-link') copySample(cleanUrl,'已複製留言連結。');
      else if (id === 'share') openShare(cleanUrl, shortUrl);
    };
    bar.append(button);
  }
  row.append(bar);
}
decorateReply(document.querySelector('.reply-row'),postAuthor,'2 小時');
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
    replyBody.setCustomValidity('請輸入留言內容。');
    replyBody.reportValidity();
    return;
  }
  const row = document.createElement('div');
  row.className = 'reply-row';
  const author = document.createElement('strong');
  author.textContent = '你';
  const content = document.createElement('p');
  const offset = replyBody.value.length - replyBody.value.trimStart().length;
  renderSegments(content, value, marked.slice(offset), false);
  row.append(author, content);
  decorateReply(row, parentRow?.querySelector('strong').textContent || postAuthor, '剛剛', true);
  if (parentRow) parentRow.after(row); else document.querySelector('#replies').append(row);
  replyBody.value = '';
  replyBody.closest('dialog').close();
  announce('你的留言已加入這則示範貼文。');
};

const confirmation = document.querySelector('#download-confirm');
const confirmPhoto = document.querySelector('#confirm-photo');
function formatDemoTimestamp(date) {
  const pad = value => String(value).padStart(2, '0');
  const day = date.getFullYear() + pad(date.getMonth() + 1) + pad(date.getDate());
  const time = pad(date.getHours()) + pad(date.getMinutes()) + pad(date.getSeconds());
  const offset = -date.getTimezoneOffset();
  const minutes = Math.abs(offset);
  const zone = (offset < 0 ? '-' : '+') + pad(Math.floor(minutes / 60)) + pad(minutes % 60);
  return day + '-' + time + zone;
}
const demoTimestamp = formatDemoTimestamp(new Date());
const demoFilename = postAuthor + '_' + demoTimestamp + '_THrEaDsp1U9iN_photo_01.jpg';
document.querySelector('#demo-filename').textContent = demoFilename;
confirmPhoto.download = demoFilename;
function previewDownload() {
  document.querySelector('#download-message').textContent = '剛剛只是模擬，還沒有下載。真的想收藏橘站長的瑜伽照？這張給你。';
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
selected.onchange = () => { allMedia.checked = selected.checked; };
allMedia.onchange = () => { selected.checked = allMedia.checked; };

async function getDownloadSource() {
  if (location.protocol !== 'file:') return photo.currentSrc;
  const script = document.createElement('script');
  script.src = 'store-assets/local-photo.js';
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
  saveSelected.disabled = saveAll.disabled = retry.disabled = true;
  itemStatus.textContent = '正在取得圖片…';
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
    announce('已將圖片交給瀏覽器下載。');
    itemStatus.textContent = '已送出下載';
    summary.textContent = '已將 1 張相片交給瀏覽器下載。';
  } catch {
    announce('未能取得圖片，請再試一次。');
    itemStatus.textContent = '取得失敗';
    summary.textContent = '1 個項目失敗，可重試。';
    retry.disabled = false;
  } finally {
    saveSelected.disabled = saveAll.disabled = false;
  }
}
saveSelected.onclick = () => {
  if (selected.checked) previewDownload();
  else summary.textContent = '請先選取要下載的資源。';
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

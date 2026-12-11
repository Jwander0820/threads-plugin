import { ROUNDED_THREADS_SHARE_GLYPH, THREADS_REPLY_GLYPH, THREADS_LIKE_GLYPH, THREADS_REPOST_GLYPH, THREADS_BOOKMARK_GLYPH, COUNTDOWN_GLYPH, THREADS_REPLIED_GLYPH } from '../fixtures/threads-native-share-glyph.mjs';

export const ORIGIN = 'https://www.threads.com';
export const MIXED_PATH = '/@fixture_author/post/MIXED123';
export const REPLY_PATH = '/@reply_author/post/REPLY456';
export const NEXT_PATH = '/@next_author/post/NEXT789';
export const EMPTY_PATH = '/@text_author/post/EMPTY012';
export const UNRESOLVED_PATH = '/@video_author/post/UNRESOLVED345';
export const REPLY_TEXT = 'Reply body only.\n第二行：保留換行與文字。';
export const JAPANESE_PATH = '/@fixture_author/post/JAPANESE123';
export const JAPANESE_TEXT = '日文介面の本文。\n我最喜歡的工作是翻譯\n3/4';
export const MUSIC_PATH = '/@fixture_author/post/MUSIC123';
export const MUSIC_TEXT = '作者寫的主文與歌單。\nPlay music 與歌名也可以是正文。\n我最喜歡的工作是翻譯\n3/4';
export const GHOST_PATH = '/@ghost_author/post/GHOST123';
export const GHOST_TEXT = '剛剛去夜市遇到一隻大蟲\n第二行文字';
export const FRIEND_PATH = '/@friend_author/post/FRIEND123';
export const FRIEND_TEXT = '只給摯友看的貼文。\n第二行摯友文字';
export const FEED_PATH = '/';
export const QUOTE_PATH = '/@quote_author/post/QUOTE123';
export const CAPTION_PATH = '/@caption_author/post/CAPTION123';
export const SHARE_PATH = '/@share_author/post/SHARE123';
export const ACTIVITY_PATH = '/activity';
export const ACTIVITY_REPLY_TEXT = 'Activity reply caption.\nSecond reply line.';
// Written with two blank lines, a leading space and a long link: the page
// can only show these as spacing and a shortened link.
export const CAPTION_TEXT = '第一段\n\n\n 第二段 https://youtu.be/qHfQF0HbaNA?si=fixture\n\n最後一段';

const media = (name) => `https://scontent.cdninstagram.com/${name}`;

function actions() {
    return `<div class="native-actions"><button aria-label="Like"><svg aria-label="Like" viewBox="0 0 24 24"><path d="M4 4h16v16H4z"/></svg></button><button aria-label="Reply"><svg aria-label="Reply" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/></svg></button><button aria-label="Share"><svg aria-label="Share" viewBox="0 0 24 24"><path d="M4 4l16 8-16 8 4-8z"/></svg></button></div>`;
}

// Native-looking slot: no aria-label and no <title>, so detection must use the glyph.
function slot(glyph, text = '', width = 48) {
    return `<div style="width:${width}px"><div role="button" tabindex="0"><svg viewBox="0 0 24 24"><path d="${glyph}"/></svg>${text ? `<span>${text}</span>` : ''}</div></div>`;
}

// Reply composer shown below the action row of posts without a share button.
function composer(author) {
    return `<div class="composer-row"><span>回覆${author}……</span>${['附加影音內容', '新增 GIF', '展開撰寫工具'].map((label) =>
        `<div role="button" tabindex="0" aria-label="${label}"><svg viewBox="0 0 24 24"><path d="M4 4h16v16H4z"/></svg></div>`
    ).join('')}</div>`;
}

function ghostActions(author) {
    return `<div class="native-actions">${slot(THREADS_LIKE_GLYPH)}${slot(THREADS_REPLY_GLYPH)}${slot(COUNTDOWN_GLYPH, '還剩12小時', 113)}</div>${composer(author)}`;
}

function friendActions(author) {
    return `<div class="native-actions">${slot(THREADS_LIKE_GLYPH, '3')}${slot(THREADS_REPLY_GLYPH, '9')}${slot(THREADS_BOOKMARK_GLYPH)}</div>${composer(author)}`;
}

function post({ id, path, body, contents, extraClass = '', nativeActions = actions() }) {
    return `<article id="${id}" class="${extraClass}"><header><a href="${path}?xmt=fixture"><time datetime="2026-09-20T08:00:00Z">2026-09-20</time></a></header><p dir="auto">${body}</p>${contents}${nativeActions}</article>`;
}

const ghost = post({
    id: 'ghost-post', path: GHOST_PATH, body: GHOST_TEXT, contents: '', nativeActions: ghostActions('ghost_author')
});
const friend = post({
    id: 'friend-post', path: FRIEND_PATH, body: FRIEND_TEXT,
    contents: `<img class="post-media" src="${media('friend-only.jpg')}" alt="Photo">`, nativeActions: friendActions('friend_author')
});
const feedBase = () => post({
    id: 'feed-normal', path: '/@feed_author/post/FEEDNORMAL1', body: 'Normal feed post.', contents: ''
}) + post({
    id: 'feed-ghost', path: '/@ghost_author/post/FEEDGHOST1', body: GHOST_TEXT, contents: '', nativeActions: ghostActions('ghost_author')
}) + post({
    id: 'feed-friend', path: '/@friend_author/post/FEEDFRIEND1', body: FRIEND_TEXT,
    contents: `<img class="post-media" src="${media('friend-only.jpg')}" alt="Photo">`, nativeActions: friendActions('friend_author')
});

// Labelled with <title> only, as Threads does, with repost but no share.
function labelledSharelessActions(author) {
    const labelled = (label, glyph) => `<div><div role="button" tabindex="0"><svg viewBox="0 0 24 24"><title>${label}</title><path d="${glyph}"/></svg></div></div>`;
    return `<div class="native-actions">${labelled('讚', THREADS_LIKE_GLYPH)}${labelled('回覆', THREADS_REPLY_GLYPH)}${labelled('轉發', THREADS_REPOST_GLYPH)}${slot(THREADS_BOOKMARK_GLYPH)}</div>${composer(author)}`;
}

// A reply count so long that the reply control is wider than one compact
// slot: only its inner icon box reads as a slot, inside the control.
function wideReplyActions() {
    const labelled = (label, glyph, extra = '') => `<div><div role="button" tabindex="0"><svg viewBox="0 0 24 24"><title>${label}</title><path d="${glyph}"/></svg>${extra}</div></div>`;
    const wideReply = `<div style="width:132px"><div role="button" tabindex="0" style="width:132px"><div style="width:36px;height:36px;display:flex;align-items:center"><svg viewBox="0 0 24 24" width="20" height="20"><title>回覆</title><path d="${THREADS_REPLY_GLYPH}"/></svg></div><span>1,234,567</span></div></div>`;
    return `<div class="native-actions">${labelled('讚', THREADS_LIKE_GLYPH)}${wideReply}${labelled('轉發', THREADS_REPOST_GLYPH)}${labelled('分享', ROUNDED_THREADS_SHARE_GLYPH)}</div>`;
}

// No label anywhere: share, repost and reply are known only by their glyph.
function glyphActions() {
    return `<div class="native-actions">${slot(THREADS_LIKE_GLYPH)}${slot(THREADS_REPLY_GLYPH)}${slot(THREADS_REPOST_GLYPH)}${slot(ROUNDED_THREADS_SHARE_GLYPH)}</div>`;
}

const japanese = post({
    id: 'japanese-post', path: JAPANESE_PATH, body: JAPANESE_TEXT,
    contents: `<img class="post-media" src="${media('japanese-only.jpg')}" alt="Photo">`,
    // Native labels alone must not be needed to find this four-action row.
    nativeActions: `<div class="native-actions">${['「いいね！」', '返信', '再投稿', 'シェアする'].map((label, index) =>
        `<div><div role="button" tabindex="0" aria-label="${label}"><div><svg viewBox="0 0 24 24"><title>${label}</title><path d="${index === 3 ? ROUNDED_THREADS_SHARE_GLYPH : 'M4 4h16v16H4z'}"/></svg></div></div></div>`
    ).join('')}</div>`
});

const music = `<article id="music-post"><header><a href="${MUSIC_PATH}"><time datetime="2026-10-04T00:00:00Z">2026-10-04</time></a></header>
<div class="music-post-content"><p dir="auto">${MUSIC_TEXT}</p><div class="music-card">
<div role="button" tabindex="0" aria-label="Play music" class="music-control"><span dir="auto">Fixture track title</span><span dir="auto">Fixture artist</span></div>
<div class="music-lyrics"><div class="music-lyrics-inner">${Array.from({ length: 16 }, (_, i) => `<div><span dir="auto">Attachment-only line ${i + 1}</span></div>`).join('')}</div></div>
<video hidden playsinline></video>
</div></div>${actions()}</article>`;

const mixed = post({
    id: 'mixed-post', path: MIXED_PATH,
    body: 'Mixed photo and video carousel.',
    contents: `<div class="carousel"><img src="${media('mixed-first.jpg')}" alt="First photo"><video muted preload="none" poster="${media('mixed-poster.jpg')}" src="${media('mixed-video.mp4')}"></video><img src="${media('mixed-last.jpg')}" alt="Last photo"></div>`
});
const reply = post({
    id: 'parent-post', path: '/@parent_author/post/PARENT000', body: 'Parent text must never be copied with the reply.',
    contents: `<img class="post-media" src="${media('parent-only.jpg')}" alt="Parent photo">`
}) + post({
    id: 'reply-post', path: REPLY_PATH, body: REPLY_TEXT,
    contents: `<img class="post-media" src="${media('reply-only.jpg')}" alt="Reply photo">`
});
const next = post({
    id: 'next-post', path: NEXT_PATH, body: 'Next route text.',
    contents: `<img class="post-media" src="${media('next-only.jpg')}" alt="Next photo">`
});
const empty = post({
    id: 'text-post', path: EMPTY_PATH, body: 'Text-only post: no media should leak from another route.', contents: ''
});
const unresolved = post({
    id: 'unresolved-post', path: UNRESOLVED_PATH, body: 'A native video has a poster but no downloadable source.',
    contents: `<video class="post-media" muted preload="none" poster="${media('unresolved-poster.jpg')}"></video>`
});

// Threads nests a quote card as its own pressable post block, with its own
// header link, media and full action row (share included), inside the quoting
// post's block. Neither block is an <article>.
function pressablePost({ id, path, body, contents, inner = '' }) {
    return `<div id="${id}" data-pressable-container="true" class="pressable-post"><header><a href="${path}"><time datetime="2026-12-06T08:00:00Z">2026-12-06</time></a></header><p dir="auto">${body}</p>${contents}${inner}${actions()}</div>`;
}
const quote = pressablePost({
    id: 'quoting-post', path: QUOTE_PATH, body: 'Quoting post with its own carousel.',
    contents: `<div class="carousel"><img src="${media('quoting-first.jpg')}" alt="Quoting first"><img src="${media('quoting-second.jpg')}" alt="Quoting second"></div>`,
    inner: pressablePost({
        id: 'quoted-post', path: '/@quoted_author/post/QUOTED111', body: 'Quoted post text.',
        contents: `<div class="carousel"><img src="${media('quoted-only.jpg')}" alt="Quoted photo"></div>`
    })
});
// The feed: each post gets its tools once, in its own row. The quoted post is
// a block of its own inside the quoting post, with its own time link and share.
const feed = feedBase() + post({
    id: 'feed-glyph', path: '/@glyph_author/post/FEEDGLYPH1', body: 'Unlabelled action row.', contents: '', nativeActions: glyphActions()
}) + post({
    id: 'feed-repost', path: '/@repost_author/post/FEEDREPOST1', body: 'Labelled row without share.', contents: '',
    nativeActions: labelledSharelessActions('repost_author')
}) + post({
    id: 'feed-wide-reply', path: '/@wide_author/post/FEEDWIDE1', body: 'Post with a very long reply count.', contents: '', nativeActions: wideReplyActions()
}) + pressablePost({
    id: 'feed-quoting', path: '/@quoting_author/post/FEEDQUOTING1', body: 'Feed post quoting another.', contents: '',
    inner: pressablePost({ id: 'feed-quoted', path: '/@quoted_author/post/FEEDQUOTED1', body: 'Feed quoted post.', contents: '' })
}) +
// The quote card and the post's own row share a wrapper boundary that has no
// time of its own: the row still belongs to the outer post.
`<div id="feed-wrapped" data-pressable-container="true" class="pressable-post"><header><a href="/@wrapped_author/post/FEEDWRAPPED1"><time datetime="2026-12-06T08:00:00Z">2026-12-06</time></a></header><p dir="auto">Wrapped post body.</p><div id="feed-wrapper" data-pressable-container="true">${pressablePost({ id: 'feed-wrapped-quote', path: '/@quoted_author/post/FEEDWRAPQUOTE1', body: 'Wrapped quote.', contents: '' })}${actions()}</div></div>` +
// An ephemeral post embedding a card with its own compact Share control:
// the tools still follow the post's reply slot.
post({
    id: 'feed-ghost-card', path: '/@ghost_author/post/FEEDGHOSTCARD1', body: 'Ephemeral post with a card.',
    contents: `<div class="embedded-card"><span>Card</span><div><button aria-label="Share"><svg aria-label="Share" viewBox="0 0 24 24"><path d="M4 4l16 8-16 8 4-8z"/></svg></button></div></div>`,
    nativeActions: ghostActions('ghost_author')
});
// The activity page: a reply notification shows its time as plain text,
// quotes the post it answers, and wraps its own caption in a link to the
// reply. Only a block whose header author has one post link in it is a post.
// Once the viewer has replied, the reply control reads "已回覆" and draws a
// filled glyph that no shape check knows, so only its label names it.
export const REPLIED_GLYPH = 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20z';
function activityActions({ replied = false, share = true } = {}) {
    const labelled = (label, glyph) => `<div><div role="button" tabindex="0"><svg viewBox="0 0 24 24"><title>${label}</title><path d="${glyph}"/></svg></div></div>`;
    // 'label': only the label names it; 'glyph': no label, only the native replied glyph.
    const reply = replied === 'label' ? labelled('已回覆', REPLIED_GLYPH)
        : replied === 'glyph' ? slot(THREADS_REPLIED_GLYPH)
            : labelled('回覆', THREADS_REPLY_GLYPH);
    const rest = share ? `${labelled('轉發', THREADS_REPOST_GLYPH)}${labelled('分享', ROUNDED_THREADS_SHARE_GLYPH)}` : '';
    return `<div class="native-actions">${labelled('讚', THREADS_LIKE_GLYPH)}${reply}${rest}</div>`;
}
function activityItem({ id, actor, postLinks, badge = false, withActions = true, replied = false, share = true }) {
    // A repost notification marks the actor's picture with a small repost glyph.
    const badgeMark = badge ? `<div style="position:absolute;right:-4px;bottom:-4px;width:18px;height:18px;display:flex;align-items:center;justify-content:center"><svg viewBox="0 0 24 24" width="11" height="11"><path d="${THREADS_REPOST_GLYPH}"/></svg></div>` : '';
    return `<div id="${id}" data-pressable-container="true" class="activity-item"><div class="activity-avatar-column" style="width:52px;height:72px"><div style="position:relative;width:36px;height:36px"><a href="/@${actor}"><img alt="" width="36" height="36"></a>${badgeMark}</div></div><div><span><span>${actor}</span> <span><time datetime="2026-12-06T18:05:22Z">9小時</time></span></span><span dir="auto" class="activity-quoted">2026/12/07 01:30<br><br>The answered post must never be copied.</span>${postLinks.map((href, index) => `<div><a href="${href}?xmt=fixture" role="link"><span dir="auto">${index ? 'Another linked post.' : ACTIVITY_REPLY_TEXT.replace('\n', '<br>')}</span></a></div>`).join('')}${withActions ? activityActions({ replied, share }) : ''}</div></div>`;
}
const activity = activityItem({ id: 'activity-reply', actor: 'reply_friend', postLinks: ['/@reply_friend/post/ACTREPLY1'] }) +
    // The linked post is someone else's: its time is not the actor's post time.
    activityItem({ id: 'activity-other-author', actor: 'like_friend', postLinks: ['/@fixture_owner/post/ACTOWNPOST1'] }) +
    // Two different posts by the actor: the block cannot be tied to one.
    activityItem({ id: 'activity-two-posts', actor: 'busy_friend', postLinks: ['/@busy_friend/post/ACTBUSY1', '/@busy_friend/post/ACTBUSY2'] }) +
    // A repost notification has no action row: the badge on the picture is not one.
    activityItem({ id: 'activity-repost-badge', actor: 'repost_friend', postLinks: ['/@repost_friend/post/ACTREPOST1'], badge: true, withActions: false }) +
    // The badge never outranks or joins the real row of a notification that has one.
    activityItem({ id: 'activity-badge-reply', actor: 'badge_friend', postLinks: ['/@badge_friend/post/ACTBADGE1'], badge: true }) +
    // A reply the viewer has answered: its reply control reads "已回覆".
    activityItem({ id: 'activity-replied', actor: 'replied_friend', postLinks: ['/@replied_friend/post/ACTREPLIED1'], badge: true, replied: 'label' }) +
    // A row without share (an ephemeral or close-friends reply) whose replied
    // control has no label in a known language: its glyph names it.
    activityItem({ id: 'activity-replied-shareless', actor: 'quiet_friend', postLinks: ['/@quiet_friend/post/ACTQUIET1'], replied: 'glyph', share: false });
const captionPost = `<article id="caption-post"><header><a href="${CAPTION_PATH}"><time datetime="2026-12-07T00:00:00Z">2026-12-07</time></a></header>
<p dir="auto">第一段</p>
<p dir="auto">第二段 <a href="https://l.threads.com/?u=${encodeURIComponent('https://youtu.be/qHfQF0HbaNA?si=fixture')}">youtu.be/qHfQF…</a></p>
<p dir="auto">最後一段</p>${actions()}</article>`;
// A share sheet that behaves like Threads': a press on the backdrop closes it
// only when the click completes there, so pressing and dragging away keeps it
// open. The backdrop sits outside the sheet's modal container.
const sharePost = post({ id: 'share-post', path: SHARE_PATH, body: 'Share sheet fixture.', contents: '' }) + `<script>
(() => {
    const share = document.querySelector('#share-post .native-actions button[aria-label="Share"]');
    share.addEventListener('click', () => {
        if (document.querySelector('#share-sheet')) return;
        const backdrop = document.createElement('div');
        backdrop.id = 'share-backdrop';
        backdrop.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.3);z-index:10';
        const sheet = document.createElement('div');
        sheet.id = 'share-sheet';
        sheet.setAttribute('role', 'dialog');
        sheet.setAttribute('aria-modal', 'true');
        sheet.style.cssText = 'position:fixed;left:200px;top:200px;width:360px;height:160px;background:#fff;z-index:11;display:flex;align-items:center;gap:12px;padding:16px';
        sheet.innerHTML = '<div><div><div role="button" tabindex="0" style="width:72px;height:72px;display:flex;align-items:center;justify-content:center">複製連結</div></div></div><div><div><div role="button" tabindex="0" style="width:72px;height:72px">Facebook</div></div></div>';
        let pressedOnBackdrop = false;
        backdrop.addEventListener('pointerdown', () => { pressedOnBackdrop = true; });
        const onPointerUp = (event) => {
            if (pressedOnBackdrop && event.target === backdrop) close();
            pressedOnBackdrop = false;
        };
        const onKey = (event) => { if (event.key === 'Escape') close(); };
        const close = () => {
            backdrop.remove();
            sheet.remove();
            document.removeEventListener('pointerup', onPointerUp);
            document.removeEventListener('keydown', onKey, true);
        };
        document.addEventListener('pointerup', onPointerUp);
        document.addEventListener('keydown', onKey, true);
        document.body.append(backdrop, sheet);
    });
})();
</script>`;
const captionPayload = { code: 'CAPTION123', caption: { text: CAPTION_TEXT } };

const quotePayload = {
    code: 'QUOTE123',
    carousel_media: [
        { image_versions2: { candidates: [{ url: media('quoting-first.jpg') }] } },
        { image_versions2: { candidates: [{ url: media('quoting-second.jpg') }] } }
    ],
    text_post_app_info: { share_info: { quoted_post: {
        code: 'QUOTED111',
        carousel_media: [{ image_versions2: { candidates: [{ url: media('quoted-only.jpg') }] } }]
    } } }
};

// The payload deliberately includes the same URLs as the DOM. Real content code
// must merge them, retain carousel order, and avoid counting a video poster twice.
const mixedPayload = {
    code: 'MIXED123',
    carousel_media: [
        { image_versions2: { candidates: [{ url: media('mixed-first.jpg') }] } },
        { video_versions: [{ url: media('mixed-video.mp4') }], image_versions2: { candidates: [{ url: media('mixed-poster.jpg') }] } },
        { image_versions2: { candidates: [{ url: media('mixed-last.jpg') }] } }
    ]
};

export function fixtureHtml(pathname) {
    const initialMarkup = ({ [MUSIC_PATH]: music, [JAPANESE_PATH]: japanese, [REPLY_PATH]: reply, [NEXT_PATH]: next, [EMPTY_PATH]: empty, [UNRESOLVED_PATH]: unresolved, [GHOST_PATH]: ghost, [FRIEND_PATH]: friend, [FEED_PATH]: feed, [QUOTE_PATH]: quote, [CAPTION_PATH]: captionPost, [SHARE_PATH]: sharePost, [ACTIVITY_PATH]: activity })[pathname] || mixed;
    return `<!doctype html><html lang="${pathname === JAPANESE_PATH ? 'ja' : 'en'}" data-theme="light"><head><meta charset="utf-8"><title>Offline Threads regression fixture</title><style>
html { --icon-primary: rgb(18, 18, 18); --text-primary: rgb(18, 18, 18); --barcelona-charcoal-icon: rgb(66, 66, 66); background: #fff; color: #121212; }
html[data-theme="dark"] { --icon-primary: rgb(245, 245, 245); --text-primary: rgb(245, 245, 245); --barcelona-charcoal-icon: rgb(204, 204, 204); background: #101010; color: #f5f5f5; }
body { margin: 0; font: 16px/1.5 system-ui; }
nav { margin: 12px; display: flex; gap: 8px; flex-wrap: wrap; }
main { width: 680px; margin: 24px auto; }
article { padding: 20px; margin: 16px 0; border: 1px solid #888; border-radius: 12px; }
#parent-post { min-height: 820px; }
header { height: 28px; } a { color: inherit; } p { white-space: pre-wrap; }
.native-actions { display: flex; gap: 8px; height: 42px; align-items: center; }
.native-actions button { width: 40px; height: 36px; background: transparent; border: 0; color: inherit; }
.native-actions > div { width: 64px; height: 36px; }
.native-actions [role="button"] { height: 36px; display: flex; align-items: center; cursor: pointer; }
.native-actions svg { width: 22px; height: 22px; fill: none; stroke: currentColor; }
.native-actions [role="button"] span { margin-left: 6px; white-space: nowrap; }
.composer-row { display: flex; align-items: center; gap: 8px; height: 49px; width: 600px; margin-top: 8px; }
.composer-row > span { flex: 1; color: #777; }
.composer-row [role="button"] { width: 36px; height: 36px; display: flex; align-items: center; justify-content: center; cursor: pointer; }
.composer-row svg { width: 22px; height: 22px; fill: none; stroke: currentColor; }
.carousel { display: flex; gap: 12px; overflow-x: auto; width: 100%; }
.carousel img,.carousel video { width: 280px; height: 220px; object-fit: cover; flex: 0 0 280px; }
.pressable-post { padding: 20px; margin: 16px 0; border: 1px solid #888; border-radius: 12px; }
.post-media { display: block; width: 400px; height: 240px; object-fit: cover; }
.music-card { width: 400px; overflow: hidden; border: 1px solid #888; border-radius: 12px; }
#music-post header time { color: #777; }
.music-control { height: 64px; display: flex; flex-direction: column; cursor: pointer; }
.music-lyrics { height: 130px; overflow: hidden; position: relative; }
.music-lyrics-inner { transform: translateY(-100px); }
.music-lyrics-inner > div { height: 24px; }
</style></head><body><nav aria-label="Fixture controls">
<button id="go-sensitive">Sensitive route</button><button id="go-next">Next post</button><button id="go-mixed">Mixed post</button><button id="go-empty">Text-only post</button><button id="go-unresolved">Unresolved video</button><button id="switch-language">Switch page language</button><button id="switch-theme">Switch page theme</button>
</nav><main>${initialMarkup}</main><script id="fixture-data" type="application/json">${JSON.stringify(({ [MIXED_PATH]: mixedPayload, [QUOTE_PATH]: quotePayload, [CAPTION_PATH]: captionPayload })[pathname] || {})}</script>
<script>
const fixtures = ${JSON.stringify({ mixed, next, empty, unresolved })};
function navigate(path, markup, payload) {
    history.pushState({}, '', path);
    document.querySelector('main').innerHTML = markup;
    document.querySelector('#fixture-data').textContent = JSON.stringify(payload || {});
}
document.querySelector('#go-sensitive').onclick = () => navigate('/settings/privacy', '<h1>Private settings fixture</h1>');
document.querySelector('#go-next').onclick = () => navigate('${NEXT_PATH}', fixtures.next);
document.querySelector('#go-mixed').onclick = () => navigate('${MIXED_PATH}', fixtures.mixed, ${JSON.stringify(mixedPayload)});
document.querySelector('#go-empty').onclick = () => navigate('${EMPTY_PATH}', fixtures.empty);
document.querySelector('#go-unresolved').onclick = () => navigate('${UNRESOLVED_PATH}', fixtures.unresolved);
document.querySelector('#switch-language').onclick = () => { document.documentElement.lang = document.documentElement.lang === 'en' ? 'zh-Hant' : 'en'; };
document.querySelector('#switch-theme').onclick = () => { document.documentElement.dataset.theme = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light'; };
</script></body></html>`;
}

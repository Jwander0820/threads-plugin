import assert from 'node:assert/strict';
import test from 'node:test';

import { createThreadsRuntime } from '../../src/shared/threads-runtime.js';

function fakePlatform() {
    return {
        async saveOptions() { return true; },
        downloadMedia() {},
        requestMedia() {},
        async writeClipboard() { return true; },
        async installStyles() { return () => {}; },
        async installSettingsUi() { return () => {}; }
    };
}

function rect(left, top, width, height) {
    return { left, top, width, height, right: left + width, bottom: top + height, x: left, y: top };
}

function matchesSimple(node, selector) {
    const part = selector.trim();
    if (part === '*') return true;
    if (part === ':hover') return Boolean(node.hovered);
    if (part.startsWith('.')) return node.classList.has(part.slice(1));
    const role = part.match(/^\[role="([^"]+)"\]$/);
    if (role) return node.attributes.role === role[1];
    return node.tagName.toLowerCase() === part.toLowerCase();
}

class FakeStyle {
    constructor() { this.props = new Map(); }
    setProperty(name, value) { this.props.set(name, value); }
    removeProperty(name) { this.props.delete(name); }
    getPropertyValue(name) { return this.props.get(name) || ''; }
    set left(value) { this.props.set('left', value); }
    get left() { return this.props.get('left') || ''; }
    set top(value) { this.props.set('top', value); }
    get top() { return this.props.get('top') || ''; }
}

class FakeElement {
    constructor(tagName, { box = rect(0, 0, 0, 0), role, position = 'static', background, color, style = {} } = {}) {
        this.tagName = tagName.toUpperCase();
        this.box = box;
        this.attributes = role ? { role } : {};
        this.computed = {
            position, backgroundColor: background || 'rgba(0, 0, 0, 0)', color: color || 'rgb(0, 0, 0)', ...style
        };
        this.children = [];
        this.parentElement = null;
        this.classList = new Set();
        this.style = new FakeStyle();
        this.dataset = {};
        this.listeners = [];
        this.scrollTop = 0;
        this.scrollLeft = 0;
        this.clientTop = 0;
        this.clientLeft = 0;
    }
    set className(value) { this.classList = new Set(String(value).split(/\s+/).filter(Boolean)); }
    get className() { return Array.from(this.classList).join(' '); }
    set innerHTML(_value) {}
    get textContent() { return this.text || this.children.map((child) => child.textContent).join(''); }
    set textContent(value) { this.text = String(value); }
    get isConnected() { return Boolean(this.parentElement); }
    setAttribute(name, value) { this.attributes[name] = String(value); }
    getAttribute(name) { return this.attributes[name] ?? null; }
    addEventListener(type, handler, options) { this.listeners.push({ type, handler, options }); }
    removeEventListener() {}
    focus() {}
    getBoundingClientRect() { return this.box; }
    append(...nodes) { nodes.forEach((node) => this.appendChild(node)); return this; }
    appendChild(node) {
        node.remove();
        node.parentElement = this;
        this.children.push(node);
        return node;
    }
    after(node) {
        node.remove();
        const parent = this.parentElement;
        parent.children.splice(parent.children.indexOf(this) + 1, 0, node);
        node.parentElement = parent;
    }
    remove() {
        if (!this.parentElement) return;
        const siblings = this.parentElement.children;
        siblings.splice(siblings.indexOf(this), 1);
        this.parentElement = null;
    }
    get previousElementSibling() {
        const siblings = this.parentElement?.children || [];
        return siblings[siblings.indexOf(this) - 1] || null;
    }
    matches(selector) { return selector.split(',').some((part) => matchesSimple(this, part)); }
    closest(selector) {
        for (let node = this; node; node = node.parentElement) if (node.matches?.(selector)) return node;
        return null;
    }
    contains(node) {
        for (let current = node; current; current = current.parentElement) if (current === this) return true;
        return false;
    }
    descendants() { return this.children.flatMap((child) => [child, ...child.descendants()]); }
    querySelectorAll(selector) { return this.descendants().filter((node) => node.matches(selector)); }
    querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
}

// The viewer as Threads renders it: a scrolling full-viewport dialog, the
// close control pinned in a fixed corner layer, and the slide arrows.
function createViewerFixture({ withDialog = true } = {}) {
    const documentElement = new FakeElement('html', { box: rect(0, 0, 1600, 900) });
    const body = new FakeElement('body', { box: rect(0, 0, 1600, 900) });
    documentElement.appendChild(body);
    const dialog = new FakeElement('div', { role: 'dialog', box: rect(0, 0, 1585, 900), position: 'fixed' });
    dialog.scrollTop = 900;
    const corner = new FakeElement('div', { box: rect(0, 0, 92, 92), position: 'fixed' });
    const close = new FakeElement('div', { role: 'button', box: rect(24, 24, 44, 44) });
    const circle = new FakeElement('span', { box: rect(24, 24, 44, 44), background: 'rgb(51, 51, 51)' });
    const glyph = new FakeElement('svg', { box: rect(37, 37, 18, 18), color: 'rgb(243, 245, 247)' });
    circle.appendChild(glyph);
    close.appendChild(circle);
    corner.appendChild(close);
    const spacer = new FakeElement('div', { box: rect(92, -900, 733, 900) });
    const stage = new FakeElement('div', { box: rect(92, 0, 1400, 900), position: 'relative' });
    const previous = new FakeElement('div', { role: 'button', box: rect(24, 428, 44, 44) });
    previous.appendChild(new FakeElement('svg', { box: rect(37, 441, 18, 18) }));
    stage.appendChild(previous);
    dialog.append(corner, spacer, stage);
    if (withDialog) body.appendChild(dialog);

    const document = {
        body,
        documentElement,
        scripts: [],
        createElement: (tagName) => new FakeElement(tagName),
        getElementById() { return null; },
        querySelector(selector) { return body.querySelector(selector); },
        querySelectorAll(selector) { return body.querySelectorAll(selector); }
    };
    const window = {
        innerWidth: 1600,
        innerHeight: 900,
        setTimeout() { return 1; },
        clearTimeout() {},
        getComputedStyle(node) {
            return { display: 'block', visibility: 'visible', ...(node?.computed || { position: 'static' }) };
        }
    };
    return { document, window, dialog, corner, close, previous };
}

async function withLocation(t, href) {
    const previousLocation = globalThis.location;
    globalThis.location = { href };
    t.after(() => {
        if (previousLocation === undefined) delete globalThis.location;
        else globalThis.location = previousLocation;
    });
}

test('fullscreen viewer gets one picker button under its close control, in the native colors', async (t) => {
    await withLocation(t, 'https://www.threads.com/@author/post/POST_VIEW1/media');
    const fixture = createViewerFixture();
    const runtime = await createThreadsRuntime({
        platform: fakePlatform(), captureSource: null, document: fixture.document, window: fixture.window, initialOptions: {}
    });

    assert.equal(runtime.testing.findMediaViewerCloseButton()?.control, fixture.close);
    for (let pass = 0; pass < 3; pass += 1) runtime.testing.ensureDetailButton();

    const buttons = fixture.dialog.querySelectorAll('.tm-viewer-media-tool-button');
    assert.equal(buttons.length, 1);
    const button = buttons[0];
    assert.equal(button, runtime.testing.getViewerPickerButton());
    // It joins the pinned corner layer right after the close control, not the
    // scrolling dialog, so it stays put and comes next in the Tab order.
    assert.equal(button.parentElement, fixture.corner);
    assert.equal(button.previousElementSibling, fixture.close);
    assert.equal(button.style.left, '24px');
    assert.equal(button.style.top, '80px');
    assert.equal(button.style.getPropertyValue('--tm-viewer-size'), '44px');
    assert.equal(button.style.getPropertyValue('--tm-viewer-bg'), 'rgb(51, 51, 51)');
    assert.equal(button.style.getPropertyValue('--tm-viewer-fg'), 'rgb(243, 245, 247)');
    assert.ok(button.getAttribute('aria-label'));
    assert.ok(button.listeners.some(({ type }) => type === 'click'));
    // The post-page picker control never appears on the viewer route.
    assert.equal(fixture.document.querySelectorAll('.tm-post-media-tool-button').length, 0);
    assert.deepEqual(runtime.testing.getPickerPostInfo(), {
        author: 'author', postId: 'POST_VIEW1', postUrl: 'https://www.threads.com/@author/post/POST_VIEW1'
    });
});

// The layout with the thread column: the dialog element is a zero-size
// wrapper, a fixed black layer fills the viewport, and the close control sits
// in an absolute corner box inside the media column.
function createColumnViewerFixture() {
    const fixture = createViewerFixture({ withDialog: false });
    const { document } = fixture;
    const dialog = new FakeElement('div', { role: 'dialog', box: rect(846, 396, 0, 0), position: 'relative' });
    const layer = new FakeElement('div', { box: rect(0, 0, 1692, 791), position: 'fixed' });
    const frame = new FakeElement('div', { box: rect(0, 0, 1692, 791), position: 'relative' });
    const column = new FakeElement('div', { box: rect(92, 0, 1508, 791) });
    const corner = new FakeElement('div', { box: rect(0, 0, 96, 96), position: 'absolute' });
    const close = new FakeElement('div', { role: 'button', box: rect(24, 24, 48, 48) });
    const circle = new FakeElement('span', {
        box: rect(28, 28, 40, 40),
        background: 'color(srgb 0.2 0.211765 0.219608 / 0.7)',
        style: {
            borderTopWidth: '0.666667px',
            borderTopStyle: 'solid',
            borderTopColor: 'rgba(243, 245, 247, 0.2)',
            boxShadow: 'rgba(0, 0, 0, 0.1) 0px 8px 16px 0px'
        }
    });
    circle.appendChild(new FakeElement('svg', { box: rect(38, 38, 20, 20), color: 'rgb(243, 245, 247)' }));
    close.appendChild(circle);
    corner.appendChild(close);
    const side = new FakeElement('div', { box: rect(1600, 0, 92, 791) });
    const follow = new FakeElement('div', { role: 'button', box: rect(1620, 30, 40, 40) });
    follow.appendChild(new FakeElement('svg', { box: rect(1630, 40, 20, 20) }));
    side.appendChild(follow);
    column.appendChild(corner);
    frame.append(column, side);
    layer.appendChild(frame);
    dialog.appendChild(layer);
    document.body.appendChild(dialog);
    return { ...fixture, dialog, corner, close };
}

test('viewer with the thread column keeps the button under close when the dialog is a zero-size wrapper', async (t) => {
    await withLocation(t, 'https://www.threads.com/@author/post/POST_VIEW5/media');
    const fixture = createColumnViewerFixture();
    fixture.window.innerWidth = 1707;
    fixture.window.innerHeight = 791;
    const runtime = await createThreadsRuntime({
        platform: fakePlatform(), captureSource: null, document: fixture.document, window: fixture.window, initialOptions: {}
    });

    assert.equal(runtime.testing.findMediaViewerCloseButton()?.control, fixture.close);
    runtime.testing.ensureDetailButton();
    runtime.testing.ensureDetailButton();
    const buttons = fixture.dialog.querySelectorAll('.tm-viewer-media-tool-button');
    assert.equal(buttons.length, 1);
    const [button] = buttons;
    assert.equal(button.parentElement, fixture.corner);
    assert.equal(button.previousElementSibling, fixture.close);
    assert.equal(button.style.left, '24px');
    assert.equal(button.style.top, '84px');
    assert.equal(button.style.getPropertyValue('--tm-viewer-size'), '48px');
    assert.equal(button.style.getPropertyValue('--tm-viewer-bg'), 'color(srgb 0.2 0.211765 0.219608 / 0.7)');
    assert.equal(button.style.getPropertyValue('--tm-viewer-fg'), 'rgb(243, 245, 247)');
    // The inner circle, its faint edge, shadow and the glyph size follow the
    // close control too.
    assert.equal(button.style.getPropertyValue('--tm-viewer-circle'), '40px');
    assert.equal(button.style.getPropertyValue('--tm-viewer-edge-width'), '0.666667px');
    assert.equal(button.style.getPropertyValue('--tm-viewer-edge-style'), 'solid');
    assert.equal(button.style.getPropertyValue('--tm-viewer-edge'), 'rgba(243, 245, 247, 0.2)');
    assert.equal(button.style.getPropertyValue('--tm-viewer-shadow'), 'rgba(0, 0, 0, 0.1) 0px 8px 16px 0px');
    assert.equal(button.style.getPropertyValue('--tm-viewer-icon'), '20px');

    // Hovering close scales it by 1.07 around its center; the picker button
    // keeps its place and size.
    // Its fill turns lighter meanwhile; the picker keeps the resting look.
    fixture.close.box = rect(22.32, 22.32, 51.36, 51.36);
    fixture.close.offsetWidth = 48;
    fixture.close.hovered = true;
    const circle = fixture.close.children[0];
    circle.computed.backgroundColor = 'color(srgb 0.301961 0.301961 0.301961 / 0.85)';
    runtime.testing.ensureDetailButton();
    assert.equal(button.style.left, '24px');
    assert.equal(button.style.top, '84px');
    assert.equal(button.style.getPropertyValue('--tm-viewer-size'), '48px');
    assert.equal(button.style.getPropertyValue('--tm-viewer-bg'), 'color(srgb 0.2 0.211765 0.219608 / 0.7)');
    assert.equal(button.style.getPropertyValue('--tm-viewer-icon'), '20px');
});

test('viewer picker button follows the picker option and leaves with the viewer route', async (t) => {
    await withLocation(t, 'https://www.threads.com/@author/post/POST_VIEW2/media');
    const fixture = createViewerFixture();
    const runtime = await createThreadsRuntime({
        platform: fakePlatform(), captureSource: null, document: fixture.document, window: fixture.window,
        initialOptions: { enableBatchMediaDownload: false }
    });
    runtime.testing.ensureDetailButton();
    assert.equal(fixture.dialog.querySelectorAll('.tm-viewer-media-tool-button').length, 0);

    const enabled = await createThreadsRuntime({
        platform: fakePlatform(), captureSource: null, document: fixture.document, window: fixture.window, initialOptions: {}
    });
    enabled.testing.ensureDetailButton();
    assert.equal(fixture.dialog.querySelectorAll('.tm-viewer-media-tool-button').length, 1);

    globalThis.location.href = 'https://www.threads.com/';
    enabled.testing.ensureDetailButton();
    assert.equal(fixture.dialog.querySelectorAll('.tm-viewer-media-tool-button').length, 0);
    assert.equal(enabled.testing.getViewerPickerButton(), null);
});

test('viewer close control is found only on the viewer route and only in the top-left corner', async (t) => {
    await withLocation(t, 'https://www.threads.com/@author/post/POST_VIEW3');
    const fixture = createViewerFixture();
    const runtime = await createThreadsRuntime({
        platform: fakePlatform(), captureSource: null, document: fixture.document, window: fixture.window, initialOptions: {}
    });
    // A post page with a dialog open is not the viewer.
    assert.equal(runtime.testing.findMediaViewerCloseButton(), null);

    globalThis.location.href = 'https://www.threads.com/@author/post/POST_VIEW3/media';
    fixture.close.remove();
    // The previous-slide arrow on the same edge is never taken for close.
    assert.equal(runtime.testing.findMediaViewerCloseButton(), null);
    runtime.testing.ensureDetailButton();
    assert.equal(fixture.dialog.querySelectorAll('.tm-viewer-media-tool-button').length, 0);

    const empty = createViewerFixture({ withDialog: false });
    const noDialog = await createThreadsRuntime({
        platform: fakePlatform(), captureSource: null, document: empty.document, window: empty.window, initialOptions: {}
    });
    assert.equal(noDialog.testing.findMediaViewerCloseButton(), null);
});

test('picker on the viewer route lists the whole post named by the route', async (t) => {
    await withLocation(t, 'https://www.threads.com/@author/post/POST_VIEW4/media');
    const fixture = createViewerFixture();
    const runtime = await createThreadsRuntime({
        platform: fakePlatform(), captureSource: null, document: fixture.document, window: fixture.window, initialOptions: {}
    });
    const image = (name) => `https://scontent.cdninstagram.com/v/t51.2885-15/${name}.jpg`;
    const video = (name) => `https://video.cdninstagram.com/o1/v/${name}.mp4`;
    runtime.testing.extractVideoUrlsFromText(JSON.stringify({
        code: 'POST_VIEW4',
        carousel_media: [
            { image_versions2: { candidates: [{ url: image('poster') }] }, video_versions: [{ url: video('clip') }] },
            { image_versions2: { candidates: [{ url: image('photo') }] } }
        ]
    }));
    runtime.testing.extractVideoUrlsFromText(JSON.stringify({
        code: 'OTHER_POST',
        image_versions2: { candidates: [{ url: image('other') }] }
    }));

    const items = runtime.testing.collectDetailPostMediaItems();
    assert.deepEqual(items.map((item) => item.type), ['video', 'image']);
    assert.deepEqual(items.map((item) => item.resolvedUrl), [video('clip'), image('photo')]);
    assert.ok(items.every((item) => item.postInfo.postId === 'POST_VIEW4' && item.postInfo.author === 'author'));

    // Nothing known for the post yet: an empty list, never another post's media.
    globalThis.location.href = 'https://www.threads.com/@author/post/POST_NONE1/media';
    assert.deepEqual(runtime.testing.collectDetailPostMediaItems(), []);
});

function labelledControl(label, box) {
    const slot = new FakeElement('div', { box });
    const control = new FakeElement('div', { role: 'button', box });
    const svg = new FakeElement('svg', { box: rect(box.left + 4, box.top + 9, 18, 18) });
    const title = new FakeElement('title');
    title.text = label;
    svg.appendChild(title);
    control.appendChild(svg);
    slot.appendChild(control);
    return slot;
}

// The video dock under the player, plus a post in the thread column of the
// same dialog with a share control of its own.
function addVideoDock(fixture) {
    const overlay = new FakeElement('div', { box: rect(401, 838, 683, 73), position: 'absolute' });
    const row = new FakeElement('div', { box: rect(413, 867, 659, 36) });
    const slots = [
        ['收回讚', 610, 65], ['回覆', 675, 54], ['轉發', 725, 54], ['分享', 774, 61], ['儲存', 831, 44]
    ].map(([label, left, width]) => labelledControl(label, rect(left, 867, width, 36)));
    row.append(...slots);
    overlay.appendChild(row);
    const article = new FakeElement('article', { box: rect(1100, 0, 480, 300) });
    article.appendChild(new FakeElement('time', { box: rect(1200, 20, 40, 16) }));
    const postRow = new FakeElement('div', { box: rect(1110, 200, 400, 36) });
    postRow.append(
        labelledControl('回覆', rect(1160, 200, 54, 36)),
        labelledControl('分享', rect(1260, 200, 54, 36))
    );
    article.appendChild(postRow);
    fixture.dialog.append(overlay, article);
    return { row, share: slots[3], save: slots[4], postRow };
}

test('video dock in the viewer gets link, copy and picker right after share, and nothing in the thread column', async (t) => {
    await withLocation(t, 'https://www.threads.com/@author/post/POST_DOCK1/media');
    const fixture = createViewerFixture();
    const dock = addVideoDock(fixture);
    const clipboard = [];
    const runtime = await createThreadsRuntime({
        platform: { ...fakePlatform(), async writeClipboard(text) { clipboard.push(text); return true; } },
        captureSource: null, document: fixture.document, window: fixture.window, initialOptions: {}
    });

    for (let pass = 0; pass < 3; pass += 1) runtime.testing.ensureDetailButton();
    const tools = runtime.testing.getViewerDockTools();
    assert.deepEqual(tools.map((tool) => tool.dataset.tmDockTool), ['link', 'copy', 'picker']);
    assert.deepEqual(dock.row.children, [...dock.row.children.slice(0, 4), ...tools, dock.save]);
    assert.equal(dock.row.children[3], dock.share);
    assert.ok(tools.every((tool) => tool.getAttribute('data-tm-theme-aware') === '1'));
    assert.equal(dock.postRow.children.length, 2);

    // The link names the viewer's post, without any query or tracking.
    const linkClick = tools[0].listeners.find(({ type }) => type === 'click').handler;
    linkClick({ isTrusted: true, type: 'click', detail: 1, preventDefault() {}, stopPropagation() {} });
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.deepEqual(clipboard, ['https://www.threads.com/@author/post/POST_DOCK1']);

    // Copy takes the post's own caption from the page data, blank lines kept.
    runtime.testing.extractVideoUrlsFromText(JSON.stringify({
        code: 'POST_DOCK1', caption: { text: 'Line one\n\nLine two' }
    }));
    const copyClick = tools[1].listeners.find(({ type }) => type === 'click').handler;
    copyClick({ isTrusted: true, type: 'click', detail: 1, preventDefault() {}, stopPropagation() {} });
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.deepEqual(clipboard.slice(1), ['Line one\n\nLine two']);
});

test('video dock tools follow their options and leave with the viewer', async (t) => {
    await withLocation(t, 'https://www.threads.com/@author/post/POST_DOCK2/media');
    const fixture = createViewerFixture();
    const dock = addVideoDock(fixture);
    const partial = await createThreadsRuntime({
        platform: fakePlatform(), captureSource: null, document: fixture.document, window: fixture.window,
        initialOptions: { enableCopyPostText: false, enableBatchMediaDownload: false }
    });
    partial.testing.ensureDetailButton();
    assert.deepEqual(partial.testing.getViewerDockTools().map((tool) => tool.dataset.tmDockTool), ['link']);
    partial.testing.cleanupDetailButton?.();

    const runtime = await createThreadsRuntime({
        platform: fakePlatform(), captureSource: null, document: fixture.document, window: fixture.window, initialOptions: {}
    });
    dock.row.children.filter((node) => node.classList.has('tm-viewer-dock-tool')).forEach((node) => node.remove());
    runtime.testing.ensureDetailButton();
    assert.equal(dock.row.children.length, 8);

    // Without a dock (a photo slide) there are none.
    dock.row.parentElement.remove();
    runtime.testing.ensureDetailButton();
    assert.deepEqual(runtime.testing.getViewerDockTools(), []);

    fixture.dialog.appendChild(dock.row.parentElement);
    runtime.testing.ensureDetailButton();
    assert.equal(runtime.testing.getViewerDockTools().length, 3);
    globalThis.location.href = 'https://www.threads.com/@author/post/POST_DOCK2';
    runtime.testing.ensureDetailButton();
    assert.deepEqual(runtime.testing.getViewerDockTools(), []);
    assert.equal(dock.row.children.length, 5);
});

test('pressing share in the video dock arms the clean link for the viewer post', async (t) => {
    await withLocation(t, 'https://www.threads.com/@author/post/POST_DOCK3/media');
    const fixture = createViewerFixture();
    const dock = addVideoDock(fixture);
    const runtime = await createThreadsRuntime({
        platform: fakePlatform(), captureSource: null, document: fixture.document, window: fixture.window, initialOptions: {}
    });
    const shareIcon = dock.share.querySelector('svg');
    const action = runtime.testing.findShareActionFromEvent({ target: shareIcon });
    assert.equal(action?.share, dock.share);
    assert.deepEqual(action.postInfo, {
        author: 'author', postId: 'POST_DOCK3', postUrl: 'https://www.threads.com/@author/post/POST_DOCK3'
    });

    // Another dock control, or the same dock off the viewer route, is not it.
    const replyIcon = dock.row.children[1].querySelector('svg');
    assert.equal(runtime.testing.findShareActionFromEvent({ target: replyIcon }), null);
    globalThis.location.href = 'https://www.threads.com/@author/post/POST_DOCK3';
    assert.equal(runtime.testing.findShareActionFromEvent({ target: shareIcon }), null);
});

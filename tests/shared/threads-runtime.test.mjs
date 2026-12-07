import assert from 'node:assert/strict';
import test from 'node:test';

import {
    createThreadsRuntime,
    MAX_STRUCTURED_RECORDS_PER_ROUTE
} from '../../src/shared/threads-runtime.js';
import { createUserscriptMessage } from '../../src/userscript/i18n.js';
import { SHARED_UI_MESSAGES } from '../../src/shared/i18n-messages.js';

// Tool titles are checked against the message catalog so copy edits do not break
// tests whose point is which language and which key each tool uses.
const EN = SHARED_UI_MESSAGES.en;
const ZH = SHARED_UI_MESSAGES['zh-TW'];
import { ROUNDED_THREADS_SHARE_GLYPH as THREADS_ROUNDED_SHARE_GLYPH_TEST_PATH } from '../fixtures/threads-native-share-glyph.mjs';

const THREADS_SHARE_GLYPH_TEST_PATH =
    'M7.2474 1.49853C4.18324 -0.187039 0.600262 2.64309 1.53038 6.01431Z';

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

function createThreadsActionFixture({
    actionLabels = ['いいね', '返信', '再投稿', null],
    actionPaths = [],
    actionBarWidth = 360,
    actionSlotSize = 40,
    actionSlotStep = 64,
    includePostIdentity = true,
    postId = 'POST_1',
    verticalOffset = 0
} = {}) {
    const toolClasses = new Set([
        'tm-target-download-button',
        'tm-post-media-tool-button',
        'tm-post-copy-tool-button',
        'tm-post-link-tool-button'
    ]);
    const rect = (left, top, width, height) => ({
        left,
        top: top + verticalOffset,
        width,
        height,
        right: left + width,
        bottom: top + verticalOffset + height
    });
    const selectorContainsClass = (selector, className) =>
        Boolean(className && selector?.includes?.(`.${className}`));
    const isArticleSelector = (selector) =>
        selector?.includes?.('article') || selector?.includes?.('[role="article"]') || selector?.includes?.('[role=article]');
    const isInteractiveSelector = (selector) => String(selector || '')
        .split(',')
        .map((part) => part.trim())
        .some((part) =>
            part === 'button' || part.startsWith('button[') ||
            part === 'a' || part.startsWith('a[') ||
            part.includes('[role="button"]') || part.includes('[role=button]') ||
            part.includes('[tabindex="0"]')
        );
    const isPostLinkSelector = (selector) => selector?.includes?.('a[href*="/post/"]');
    const isShareCandidateSelector = (selector) =>
        selector === 'svg' || selector?.includes?.('svg[aria-label]') || selector?.includes?.('button svg');

    const contains = (container, candidate) => {
        for (let node = candidate; node; node = node.parentElement) {
            if (node === container) return true;
        }
        return false;
    };

    const closestFrom = (node, selector) => {
        for (let current = node; current; current = current.parentElement) {
            if (selectorContainsClass(selector, current.className)) return current;
            if (isArticleSelector(selector) && current.tagName === 'ARTICLE') return current;
            if (isPostLinkSelector(selector) && current.tagName === 'A') return current;
            if (isInteractiveSelector(selector) && current.tagName === 'BUTTON') return current;
        }
        return null;
    };
    const isTimeSelector = (selector) => selector === 'time' || selector === 'time[datetime]';

    const makeToolNode = (tagName) => {
        const attributes = new Map();
        const node = {
            tagName: String(tagName).toUpperCase(),
            className: '',
            dataset: {},
            parentElement: null,
            isConnected: false,
            children: [],
            setAttribute(name, value) { attributes.set(name, String(value)); },
            getAttribute(name) { return attributes.get(name) ?? null; },
            addEventListener() {},
            matches(selector) {
                return selectorContainsClass(selector, this.className) ||
                    (this.tagName === 'BUTTON' && isInteractiveSelector(selector));
            },
            closest(selector) { return closestFrom(this, selector); },
            querySelector() { return null; },
            querySelectorAll() { return []; },
            getBoundingClientRect() { return rect(0, 0, 40, 40); },
            after(sibling) { this.parentElement?.insertAfter(this, sibling); },
            appendChild(child) {
                if (child.parentElement) child.remove();
                this.children.push(child);
                child.parentElement = this;
                child.isConnected = this.isConnected;
                return child;
            },
            remove() {
                const siblings = this.parentElement?.children;
                if (siblings) {
                    const index = siblings.indexOf(this);
                    if (index >= 0) siblings.splice(index, 1);
                }
                this.parentElement = null;
                this.isConnected = false;
            }
        };
        Object.defineProperties(node, {
            previousElementSibling: {
                get() {
                    const siblings = this.parentElement?.children || [];
                    const index = siblings.indexOf(this);
                    return index > 0 ? siblings[index - 1] : null;
                }
            },
            childElementCount: { get() { return this.children.length; } },
            classList: {
                get() {
                    return {
                        contains: (className) => this.className.split(/\s+/).includes(className),
                        add: (className) => { this.className = [...new Set([...this.className.split(/\s+/).filter(Boolean), className])].join(' '); },
                        remove: (className) => { this.className = this.className.split(/\s+/).filter((value) => value !== className).join(' '); }
                    };
                }
            }
        });
        return node;
    };

    const root = {
        tagName: 'ARTICLE',
        parentElement: null,
        isConnected: true,
        children: [],
        getBoundingClientRect: () => rect(120, 80, 640, 620),
        matches(selector) { return isArticleSelector(selector); },
        closest(selector) { return closestFrom(this, selector); },
        contains(candidate) { return contains(this, candidate); },
        hasAttribute() { return false; },
        appendChild(node) {
            if (node.parentElement) node.remove();
            this.children.push(node);
            node.parentElement = this;
            node.isConnected = true;
            return node;
        },
        querySelector(selector) {
            if (isTimeSelector(selector) && includePostIdentity) return timeNode;
            if (selector === ':scope > .tm-post-media-tool-fallback') {
                return this.children.find((child) => child.className === 'tm-post-media-tool-fallback') || null;
            }
            return null;
        },
        querySelectorAll(selector) {
            if (isShareCandidateSelector(selector)) return svgs;
            if (isPostLinkSelector(selector)) return includePostIdentity ? [postLink] : [];
            if (isTimeSelector(selector)) return includePostIdentity ? [timeNode] : [];
            if (selector === 'div') return this.actionBars || [actionBar];
            if (selector === 'img, video') return [];
            return [];
        }
    };
    const actionBar = {
        tagName: 'DIV',
        className: '',
        parentElement: root,
        isConnected: true,
        children: [],
        getBoundingClientRect: () => rect(180, 300, actionBarWidth, 48),
        matches() { return false; },
        closest(selector) { return closestFrom(this, selector); },
        contains(candidate) { return contains(this, candidate); },
        querySelector(selector) {
            if (isInteractiveSelector(selector)) return this.children.find((child) => child.tagName === 'BUTTON') || null;
            return null;
        },
        querySelectorAll(selector) {
            if (selector === 'svg' || isShareCandidateSelector(selector)) return svgs;
            if (isPostLinkSelector(selector) || isTimeSelector(selector)) return [];
            if (selector === 'button,a,[role="button"]') {
                return this.children.filter((child) => child.tagName === 'BUTTON');
            }
            return [];
        },
        insertAfter(anchor, node) {
            if (node.parentElement) node.remove();
            const anchorIndex = this.children.indexOf(anchor);
            this.children.splice(anchorIndex + 1, 0, node);
            node.parentElement = this;
            node.isConnected = true;
        },
        appendChild(node) {
            if (node.parentElement) node.remove();
            this.children.push(node);
            node.parentElement = this;
            node.isConnected = true;
            return node;
        }
    };
    root.actionBars = [actionBar];
    const slots = actionLabels.map((label, index) => ({
        tagName: 'BUTTON',
        className: '',
        parentElement: actionBar,
        isConnected: true,
        ariaLabel: label,
        getBoundingClientRect: () => rect(
            190 + (index * actionSlotStep),
            304,
            actionSlotSize,
            actionSlotSize
        ),
        getAttribute(name) { return name === 'aria-label' ? this.ariaLabel : null; },
        matches(selector) { return isInteractiveSelector(selector); },
        closest(selector) { return closestFrom(this, selector); },
        querySelector(selector) { return selector?.includes?.('svg') ? svgs[index] : null; },
        querySelectorAll(selector) { return isShareCandidateSelector(selector) ? [svgs[index]] : []; },
        after(node) { actionBar.insertAfter(this, node); }
    }));
    const svgs = actionLabels.map((_label, index) => {
        const pathData = actionPaths[index] ?? (index === 3 ? THREADS_SHARE_GLYPH_TEST_PATH : '');
        const path = pathData ? {
            getAttribute(name) { return name === 'd' ? pathData : null; }
        } : null;
        return {
            tagName: 'svg',
            parentElement: slots[index],
            isConnected: true,
            getAttribute(name) { return name === 'viewBox' && path ? '0 0 24 24' : null; },
            matches() { return false; },
            closest(selector) { return closestFrom(this, selector); },
            querySelector() { return null; },
            querySelectorAll(selector) { return selector === 'path' && path ? [path] : []; }
        };
    });
    actionBar.children.push(...slots);

    const postLink = {
        tagName: 'A',
        href: `https://www.threads.com/@author/post/${postId}`,
        parentElement: root,
        getAttribute(name) { return name === 'href' ? `/@author/post/${postId}` : null; },
        matches(selector) { return isPostLinkSelector(selector); },
        closest(selector) { return closestFrom(this, selector); },
        contains(candidate) { return candidate === this || candidate === timeNode; },
        querySelector(selector) { return isTimeSelector(selector) ? timeNode : null; },
        getBoundingClientRect: () => rect(160, 100, 120, 24)
    };
    const timeNode = {
        tagName: 'TIME',
        parentElement: postLink,
        getAttribute(name) { return name === 'datetime' ? '2026-08-20T00:00:00.000Z' : null; },
        matches(selector) { return selector === 'time[datetime]'; },
        closest(selector) { return closestFrom(this, selector); },
        getBoundingClientRect: () => rect(160, 100, 80, 20)
    };
    const documentElement = {
        tagName: 'HTML',
        parentElement: null,
        isConnected: true,
        getBoundingClientRect: () => rect(0, 0, 1280, 900),
        querySelector() { return null; },
        querySelectorAll() { return []; }
    };
    const body = {
        tagName: 'BODY',
        parentElement: documentElement,
        isConnected: true,
        children: [],
        getBoundingClientRect: () => rect(0, 0, 1280, 900),
        matches() { return false; },
        closest(selector) { return closestFrom(this, selector); },
        contains(candidate) { return contains(this, candidate); },
        querySelector() { return null; },
        querySelectorAll(selector) {
            if (isShareCandidateSelector(selector)) return svgs;
            if (isTimeSelector(selector)) return includePostIdentity ? [timeNode] : [];
            if (isPostLinkSelector(selector)) return [];
            return [];
        },
        appendChild(node) {
            if (node.parentElement) node.remove();
            this.children.push(node);
            node.parentElement = this;
            node.isConnected = true;
            return node;
        }
    };
    root.parentElement = body;

    const document = {
        body,
        documentElement,
        scripts: [],
        createElement: makeToolNode,
        getElementById() { return null; },
        querySelector() { return null; },
        querySelectorAll(selector) {
            if (isShareCandidateSelector(selector)) return svgs;
            if (selector === 'article,[role="article"]') return [root];
            if (isTimeSelector(selector)) return includePostIdentity ? [timeNode] : [];
            if (isPostLinkSelector(selector) || selector === 'img, video') return [];
            return [];
        }
    };
    const window = {
        innerWidth: 1280,
        innerHeight: 900,
        getComputedStyle(node) {
            return {
                cursor: node?.tagName === 'BUTTON' ? 'pointer' : 'default',
                display: 'block',
                visibility: 'visible'
            };
        }
    };

    return {
        actionBar,
        document,
        root,
        slots,
        svgs,
        toolCount(className) {
            assert.equal(toolClasses.has(className), true);
            return actionBar.children.filter((node) => node.className === className).length;
        },
        tools() {
            return actionBar.children.filter((node) => toolClasses.has(node.className));
        },
        window
    };
}

test('reply permalink keeps tools on the offscreen reply instead of its visible parent', async (t) => {
    const previousLocation = globalThis.location;
    globalThis.location = { href: 'https://www.threads.com/@author/post/REPLY_1' };
    t.after(() => {
        if (previousLocation === undefined) delete globalThis.location;
        else globalThis.location = previousLocation;
    });
    const parent = createThreadsActionFixture({ postId: 'PARENT_1' });
    const reply = createThreadsActionFixture({ postId: 'REPLY_1', verticalOffset: 1400 });
    const parentQuery = parent.document.querySelectorAll.bind(parent.document);
    const replyQuery = reply.document.querySelectorAll.bind(reply.document);
    parent.document.querySelectorAll = (selector) => [...parentQuery(selector), ...replyQuery(selector)];
    parent.document.body.querySelectorAll = parent.document.querySelectorAll;
    reply.root.parentElement = parent.document.body;
    const runtime = await createThreadsRuntime({
        platform: fakePlatform(), document: parent.document, window: parent.window, initialOptions: {}
    });
    for (let pass = 0; pass < 3; pass += 1) {
        runtime.testing.ensureCopyButtonsForBlocks();
        runtime.testing.ensureDetailButton();
        assert.deepEqual(parent.tools().map((tool) => tool.className), [
            'tm-post-link-tool-button', 'tm-post-copy-tool-button'
        ]);
        assert.deepEqual(reply.tools().map((tool) => tool.className), [
            'tm-post-link-tool-button', 'tm-post-copy-tool-button', 'tm-post-media-tool-button'
        ]);
    }
});

test('offscreen carousel posters match structured video slots without extra photos', async () => {
    const runtime = await createThreadsRuntime({ platform: fakePlatform() });
    const types = ['image', 'video', 'video', 'video', 'video', 'image'];
    const structuredItems = types.map((type, index) => ({ type,
        resolvedUrl: `https://cdninstagram.com/${index}.${type === 'video' ? 'mp4' : 'jpg'}`,
        previewUrl: `https://cdninstagram.com/${index}.jpg`
    }));
    for (const visible of [[1, 2], [3, 4], []]) {
        const rawItems = structuredItems.map((item, index) => visible.includes(index) ? item : ({
            type: 'image', resolvedUrl: item.previewUrl, previewUrl: item.previewUrl
        }));
        const items = runtime.testing.finalizeModalItems({rawItems, structuredItems, cachedImageItems:[], cachedVideoItems:[]});
        assert.deepEqual(items.map(x => x.type), types);
        assert.deepEqual(items.map(x => x.resolvedUrl), structuredItems.map(x => x.resolvedUrl));
    }
});

test('IG embedded MP4 remains batch media above the viewport and replaces its structured poster', async () => {
    const runtime = await createThreadsRuntime({ platform: fakePlatform() });
    const video = { tagName: 'VIDEO', getBoundingClientRect: () => ({
        left: 101, top: -350, right: 343, bottom: 80, width: 242, height: 430
    }) };
    assert.equal(runtime.testing.isDetailMediaElement(video), true);
    assert.equal(runtime.testing.isDetailMediaElement({ ...video,
        getBoundingClientRect: () => ({width:0,height:0}) }), false);
    const poster = 'https://cdninstagram.com/ig-poster.jpg';
    const posterElement = { tagName: 'IMG', getBoundingClientRect: video.getBoundingClientRect };
    assert.deepEqual(runtime.testing.selectDetailMediaElements([posterElement], [video], []), [video]);
    assert.deepEqual(runtime.testing.selectDetailMediaElements([posterElement], [video], [posterElement, video]), [video]);
    const mp4 = 'https://instagram.ftpe8-2.fna.fbcdn.net/o1/v/t2/f2/m86/ig.mp4';
    const result = runtime.testing.finalizeModalItems({
        rawItems: [{type:'video', element:video, resolvedUrl:mp4, previewUrl:poster}],
        structuredItems: [{type:'image', resolvedUrl:poster, previewUrl:poster}],
        cachedImageItems: [], cachedVideoItems: []
    });
    assert.equal(result.length, 1);
    assert.equal(result[0].type, 'video');
    assert.equal(result[0].resolvedUrl, mp4);
    const assetPath = '/v/t51.82787-15/798488607_17965197453180290_7424278811206328192_n.jpg';
    const livePoster = `https://instagram.ftpe8-2.fna.fbcdn.net${assetPath}?stp=dst-jpg_e15_tt6&ig_cache_key=OTHER`;
    const liveCover = `https://scontent.cdninstagram.com${assetPath}?stp=dst-jpg_e35_tt6&dl=1`;
    const liveResult = runtime.testing.finalizeModalItems({
        rawItems: [{type:'video', element:video, resolvedUrl:mp4, previewUrl:livePoster}],
        structuredItems: [{type:'image', resolvedUrl:liveCover, previewUrl:liveCover}],
        cachedImageItems: [], cachedVideoItems: []
    });
    assert.deepEqual(liveResult.map(item => [item.type, item.resolvedUrl]), [['video', mp4]]);
});

test('the picker lists one video once whichever sources and renditions name it', async () => {
    const runtime = await createThreadsRuntime({ platform: fakePlatform() });
    const efg = (assetId) => encodeURIComponent(btoa(JSON.stringify({ vencode_tag: 'xpv_progressive', xpv_asset_id: assetId })));
    const clip = (host, path, assetId) => `https://${host}/o1/v/t2/f2/m86/${path}.mp4?efg=${efg(assetId)}&oh=${path}`;
    const poster = 'https://scontent-tpe1-1.cdninstagram.com/v/t51.2885-15/111_222_333_n.jpg?ig_cache_key=POSTER';
    const fromPageData = clip('scontent-tpe1-1.cdninstagram.com', 'pagedata', 5550001);
    const fromQuotePayload = clip('instagram.ftpe8-3.fna.fbcdn.net', 'quoted', 5550001);
    const fromPlayer = clip('instagram.ftpe8-2.fna.fbcdn.net', 'player', 5550001);
    const video = { type: 'video', previewUrl: poster };

    // The structured slot, a DOM player with another rendition, the poster
    // image and both cache layers.
    const items = runtime.testing.finalizeModalItems({
        structuredItems: [{ ...video, resolvedUrl: fromPageData }],
        rawItems: [
            { ...video, resolvedUrl: fromPlayer },
            { type: 'image', resolvedUrl: poster, previewUrl: poster }
        ],
        cachedImageItems: [{ type: 'image', resolvedUrl: poster, previewUrl: poster }],
        cachedVideoItems: [{ type: 'video', resolvedUrl: fromQuotePayload, previewUrl: '' }]
    });
    assert.deepEqual(items.map((item) => [item.type, item.resolvedUrl]), [['video', fromPageData]]);

    // Without structured data the DOM and cache fallback is held to the same rule.
    const fallback = runtime.testing.finalizeModalItems({
        structuredItems: [],
        rawItems: [{ ...video, resolvedUrl: fromPlayer }, { type: 'image', resolvedUrl: poster, previewUrl: poster }],
        cachedImageItems: [{ type: 'image', resolvedUrl: poster, previewUrl: poster }],
        cachedVideoItems: [{ type: 'video', resolvedUrl: fromPageData, previewUrl: '' }, { type: 'video', resolvedUrl: fromQuotePayload, previewUrl: '' }]
    });
    assert.deepEqual(fallback.map((item) => [item.type, item.resolvedUrl]), [['video', fromPlayer]]);

    // Two different clips in one post both stay.
    const second = clip('scontent-tpe1-1.cdninstagram.com', 'second', 5550002);
    const pair = runtime.testing.finalizeModalItems({
        structuredItems: [{ ...video, resolvedUrl: fromPageData }, { type: 'video', resolvedUrl: second, previewUrl: '' }],
        rawItems: [], cachedImageItems: [], cachedVideoItems: []
    });
    assert.deepEqual(pair.map((item) => item.resolvedUrl), [fromPageData, second]);
});

test('post text cleaner preserves label-like body text unless a trailing UI control is identified', async () => {
    const runtime = await createThreadsRuntime({ platform: fakePlatform() });
    const { cleanPostTextFragment, getRenderedPostText } = runtime.testing;

    assert.equal(cleanPostTextFragment('Hello from Threads\nTranslate'), 'Hello from Threads\nTranslate');
    assert.equal(cleanPostTextFragment('Translate this sentence for me'), 'Translate this sentence for me');
    assert.equal(cleanPostTextFragment('I use Google Translate'), 'I use Google Translate');
    assert.equal(cleanPostTextFragment('Translate'), 'Translate');
    assert.equal(cleanPostTextFragment('繁中貼文\n翻譯'), '繁中貼文\n翻譯');
    assert.equal(cleanPostTextFragment('繁中貼文\n查看翻譯'), '繁中貼文\n查看翻譯');
    assert.equal(cleanPostTextFragment('繁中貼文 翻譯'), '繁中貼文 翻譯');
    assert.equal(cleanPostTextFragment('繁中貼文 查看翻譯'), '繁中貼文 查看翻譯');
    assert.equal(cleanPostTextFragment('日本語の投稿\n翻訳'), '日本語の投稿\n翻訳');
    assert.equal(cleanPostTextFragment('翻訳してください'), '翻訳してください');
    assert.equal(cleanPostTextFragment('翻訳'), '翻訳');
    assert.equal(cleanPostTextFragment('Hello\r\nTranslate\r\n\t'), 'Hello\nTranslate');
    assert.equal(cleanPostTextFragment('\r\nHello\r\n'), 'Hello');
    assert.equal(cleanPostTextFragment('Hello \t\u00a0'), 'Hello');
    assert.equal(cleanPostTextFragment('Hello\r\nWorld'), 'Hello\nWorld');
    assert.equal(cleanPostTextFragment('有濾鏡就完蛋了><\u00a0\n2\n/\n2'), '有濾鏡就完蛋了><\u00a0\n2\n/\n2');
    assert.equal(cleanPostTextFragment('作者'), '作者');

    const postRect = { left: 0, top: 0, width: 320, height: 42, right: 320, bottom: 42 };
    const uiRect = { left: 240, top: 21, width: 70, height: 21, right: 310, bottom: 42 };
    const localizedUiControl = {
        innerText: 'Traduire',
        getBoundingClientRect: () => uiRect,
        querySelector: () => null
    };
    const localizedPostElement = {
        innerText: 'Bonjour Threads\nTraduire',
        getBoundingClientRect: () => postRect,
        querySelectorAll(selector) {
            return selector === 'button,[role="button"]' ? [localizedUiControl] : [];
        }
    };
    const bodyOnlyElement = {
        ...localizedPostElement,
        querySelectorAll: () => []
    };
    const chineseUiControl = {
        ...localizedUiControl,
        innerText: '翻譯'
    };
    const sameBodyAndUiLabelElement = {
        ...localizedPostElement,
        innerText: '翻譯\n翻譯',
        querySelectorAll(selector) {
            return selector === 'button,[role="button"]' ? [chineseUiControl] : [];
        }
    };
    assert.equal(getRenderedPostText(localizedPostElement), 'Bonjour Threads');
    assert.equal(getRenderedPostText(bodyOnlyElement), 'Bonjour Threads\nTraduire');
    assert.equal(getRenderedPostText(sameBodyAndUiLabelElement), '翻譯');
});

test('post text extractor keeps every text segment when one contains a small inline image', async () => {
    const makeRect = (left, top, width, height) => ({
        left,
        top,
        width,
        height,
        right: left + width,
        bottom: top + height
    });
    const inlineImage = {
        tagName: 'IMG',
        currentSrc: 'https://media0.giphy.com/inline-sticker.gif',
        getAttribute(name) { return name === 'alt' ? '' : null; },
        getBoundingClientRect: () => makeRect(270, 112, 26, 24)
    };
    const postMediaImage = {
        tagName: 'IMG',
        currentSrc: 'https://scontent.cdninstagram.com/post-media.jpg',
        getAttribute(name) { return name === 'alt' ? '' : null; },
        getBoundingClientRect: () => makeRect(160, 260, 420, 300)
    };
    const makeTextElement = (innerText, top, images = []) => ({
        innerText,
        getBoundingClientRect: () => makeRect(160, top, 420, 66),
        matches: (selector) => selector === '[dir="auto"]',
        contains(candidate) { return candidate === this || images.includes(candidate); },
        closest() { return null; },
        querySelector(selector) {
            if (selector === 'button, [role="button"], img, video, time' ||
                selector === 'button,[role="button"],img,video,time') {
                return images[0] || null;
            }
            return null;
        },
        querySelectorAll(selector) {
            if (selector === 'img') return images;
            return [];
        }
    });
    const titleText = '《葬送的芙莉蓮》 芙莉蓮與欣梅爾雕像\n當時不懂的戒指，卻成了最漫長的思念。\n(可惡如果有yes i do的行李吊牌飾品一定很搭🥹';
    const farmText = '這是位在日本千葉縣香取市的農園度假村 THE FARM 的合作活動\n📍35.793238, 140.513407';
    const titleElement = makeTextElement(titleText, 100, [inlineImage]);
    const farmElement = makeTextElement(farmText, 176);
    const mediaWrapper = makeTextElement('post media', 250, [postMediaImage]);
    const actionBar = {
        getBoundingClientRect: () => makeRect(160, 520, 420, 40),
        closest: () => root
    };
    const postLink = {
        href: 'https://www.threads.com/@lacaille_pikmin/post/Db-aDXJkhwc',
        closest: () => root,
        contains: () => false,
        getBoundingClientRect: () => makeRect(160, 70, 120, 20)
    };
    const root = {
        matches: () => false,
        contains(candidate) {
            return [this, titleElement, farmElement, mediaWrapper, actionBar, postLink].includes(candidate);
        },
        getBoundingClientRect: () => makeRect(140, 40, 460, 560),
        querySelector: () => null,
        querySelectorAll(selector) {
            if (selector === '[dir="auto"]') return [titleElement, farmElement, mediaWrapper];
            if (selector === 'img, video') return [inlineImage];
            if (selector === '[aria-label]') return [];
            if (selector.includes('a[href*="/post/"]')) return [postLink];
            return [];
        }
    };
    const runtime = await createThreadsRuntime({
        platform: fakePlatform(),
        document: { body: root, documentElement: {}, querySelectorAll: () => [] },
        window: {
            innerWidth: 1280,
            innerHeight: 900,
            getComputedStyle: () => ({ whiteSpace: 'pre-wrap' })
        },
        initialOptions: {}
    });

    // The live post (CASE-002) has a blank line between these paragraphs;
    // Threads draws it as the 10px gap between the two blocks.
    assert.equal(
        runtime.testing.extractPostBlockText(root, actionBar),
        `${titleText}\n\n${farmText}`
    );
});

test('post text extractor removes carousel and reply-context UI from a quoted post', async () => {
    const makeRect = (left, top, width, height) => ({
        left,
        top,
        width,
        height,
        right: left + width,
        bottom: top + height
    });
    const counter = {
        innerText: '2\n/\n2',
        getBoundingClientRect: () => makeRect(520, 145, 50, 30),
        parentElement: {
            querySelectorAll: () => [{ getBoundingClientRect: () => makeRect(160, 100, 420, 300) }]
        }
    };
    const quotedText = {
        innerText: '有濾鏡就完蛋了><\u00a0\n2\n/\n2',
        getBoundingClientRect: () => makeRect(160, 100, 420, 90),
        matches: (selector) => selector === '[dir="auto"]',
        contains(candidate) { return candidate === this; },
        closest() { return null; },
        querySelector() { return null; },
        querySelectorAll(selector) { return selector === 'div, span' ? [counter] : []; }
    };
    const replyContext = {
        innerText: '正在回覆 @jwander87',
        getBoundingClientRect: () => makeRect(160, 200, 240, 24),
        matches: (selector) => selector === '[dir="auto"]',
        parentElement: null,
        contains(candidate) { return candidate === this; },
        closest(selector) {
            return selector === '[data-pressable-container]' ? nestedPostBoundary : null;
        },
        querySelector() { return null; },
        querySelectorAll() { return []; }
    };
    const nestedBodyText = {
        innerText: '放個平在這邊被揍一輩子(X\n齁齁 有濾鏡(*´艸`*)',
        getBoundingClientRect: () => makeRect(160, 230, 420, 48),
        matches: (selector) => selector === '[dir="auto"]',
        contains(candidate) { return candidate === this; },
        closest(selector) {
            if (selector === '[data-pressable-container]') return nestedPostBoundary;
            if (selector === 'a[href]') return nestedPostLink;
            return null;
        },
        querySelector() { return null; },
        querySelectorAll() { return []; }
    };
    const timeNode = {
        getBoundingClientRect: () => makeRect(250, 150, 80, 21)
    };
    const headerRow = {
        getBoundingClientRect: () => makeRect(160, 140, 420, 40),
        querySelector(selector) {
            return selector === 'time[datetime], time' ? timeNode : null;
        }
    };
    const metadataRow = {
        parentElement: null,
        previousElementSibling: headerRow,
        nextElementSibling: null,
        getBoundingClientRect: () => makeRect(160, 184, 420, 24)
    };
    const contentRow = {
        previousElementSibling: metadataRow,
        getBoundingClientRect: () => makeRect(160, 212, 420, 70)
    };
    const nestedPostBoundary = {
        matches(selector) {
            return selector.includes('[data-pressable-container]');
        },
        querySelector(selector) {
            if (selector.includes('time')) return timeNode;
            return selector.includes('a[href') ? nestedPostLink : null;
        },
        querySelectorAll(selector) {
            if (selector === '[dir="auto"]') return [replyContext, nestedBodyText];
            if (selector === 'img, video' || selector === '[aria-label]') return [];
            if (selector.includes('a[href*="/post/"]')) return [nestedPostLink];
            return [];
        },
        contains(candidate) {
            return [
                this, replyContext, nestedBodyText, metadataRow, contentRow,
                headerRow, timeNode, nestedPostLink, nestedActionBar
            ].includes(candidate);
        },
        getBoundingClientRect: () => makeRect(140, 120, 460, 220)
    };
    const actionBar = {
        getBoundingClientRect: () => makeRect(160, 360, 420, 40),
        closest: () => root
    };
    const postLink = {
        href: 'https://www.threads.com/@jwander87/post/Dcu-bo0AT6C',
        closest: () => root,
        contains: () => false,
        getBoundingClientRect: () => makeRect(160, 70, 120, 20)
    };
    const nestedPostLink = {
        href: 'https://www.threads.com/@jwander87/post/DcblFGej8YO',
        getAttribute(name) { return name === 'href' ? this.href : null; },
        closest: () => nestedPostBoundary,
        contains(candidate) { return candidate === nestedBodyText; },
        getBoundingClientRect: () => makeRect(160, 212, 420, 70)
    };
    const nestedActionBar = {
        getBoundingClientRect: () => makeRect(160, 310, 420, 30),
        closest: () => nestedPostBoundary
    };
    replyContext.parentElement = metadataRow;
    metadataRow.parentElement = nestedPostBoundary;
    metadataRow.nextElementSibling = contentRow;
    const root = {
        matches: () => false,
        contains(candidate) {
            return [
                this, quotedText, replyContext, nestedBodyText, nestedPostBoundary,
                metadataRow, contentRow, headerRow, timeNode, actionBar, postLink,
                nestedPostLink, nestedActionBar
            ].includes(candidate);
        },
        getBoundingClientRect: () => makeRect(140, 40, 460, 420),
        querySelector: () => null,
        querySelectorAll(selector) {
            if (selector === '[dir="auto"]') return [quotedText, replyContext, nestedBodyText];
            if (selector === 'img, video' || selector === '[aria-label]') return [];
            if (selector.includes('a[href*="/post/"]')) return [postLink];
            return [];
        }
    };
    const runtime = await createThreadsRuntime({
        platform: fakePlatform(),
        document: { body: root, documentElement: {}, querySelectorAll: () => [] },
        window: {
            innerWidth: 1280,
            innerHeight: 900,
            getComputedStyle(element) {
                const isMetadata = element === replyContext || element === timeNode;
                return {
                    position: element === counter ? 'absolute' : 'static',
                    whiteSpace: 'pre-wrap',
                    color: isMetadata ? 'rgb(119, 119, 119)' : 'rgb(243, 245, 247)'
                };
            }
        },
        initialOptions: {}
    });

    assert.equal(runtime.testing.isInsideNestedPostBlock(replyContext, root), true);
    assert.equal(runtime.testing.isInsideNestedPostBlock(replyContext, nestedPostBoundary), false);
    assert.equal(runtime.testing.extractPostBlockText(root, actionBar), '有濾鏡就完蛋了><');
    assert.equal(
        runtime.testing.extractPostBlockText(nestedPostBoundary, nestedActionBar),
        '放個平在這邊被揍一輩子(X\n齁齁 有濾鏡(*´艸`*)'
    );
});

test('post text extractor excludes inline author badges from the timestamp header row', async () => {
    const makeRect = (left, top, width, height) => ({
        left,
        top,
        width,
        height,
        right: left + width,
        bottom: top + height
    });
    const timeNode = {
        parentElement: null,
        getBoundingClientRect: () => makeRect(250, 80, 72, 21),
        querySelector: () => null
    };
    const metadataGroup = { parentElement: null };
    const makeMetadata = (innerText, left, width) => ({
        innerText,
        parentElement: metadataGroup,
        getBoundingClientRect: () => makeRect(left, 80, width, 21),
        matches: (selector) => selector === '[dir="auto"]',
        contains(candidate) { return candidate === this; },
        closest() { return null; },
        querySelector: () => null,
        querySelectorAll: () => []
    });
    const separator = makeMetadata('·', 328, 4);
    const authorBadge = makeMetadata('作者', 338, 30);
    const headerRow = {
        parentElement: null,
        getBoundingClientRect: () => makeRect(160, 70, 420, 42),
        querySelector(selector) {
            return selector === 'time[datetime], time' || selector === 'time' ? timeNode : null;
        }
    };
    metadataGroup.parentElement = headerRow;
    timeNode.parentElement = headerRow;
    const bodyText = {
        innerText: '但這個應該能算一部分XD',
        parentElement: null,
        getBoundingClientRect: () => makeRect(160, 120, 420, 24),
        matches: (selector) => selector === '[dir="auto"]',
        contains(candidate) { return candidate === this; },
        closest() { return null; },
        querySelector: () => null,
        querySelectorAll: () => []
    };
    const actionBar = {
        getBoundingClientRect: () => makeRect(160, 180, 420, 40),
        closest: () => root
    };
    const postLink = {
        href: 'https://www.threads.com/@jwander87/post/DVT2lVkAWPi',
        closest: () => root,
        contains: () => false,
        getBoundingClientRect: () => makeRect(160, 80, 120, 20)
    };
    const root = {
        matches: () => false,
        contains(candidate) {
            return [
                this, timeNode, metadataGroup, separator, authorBadge, headerRow,
                bodyText, actionBar, postLink
            ].includes(candidate);
        },
        getBoundingClientRect: () => makeRect(140, 40, 460, 220),
        querySelector: () => null,
        querySelectorAll(selector) {
            if (selector === '[dir="auto"]') return [separator, authorBadge, bodyText];
            if (selector === 'img, video' || selector === '[aria-label]') return [];
            if (selector.includes('a[href*="/post/"]')) return [postLink];
            return [];
        }
    };
    headerRow.parentElement = root;
    bodyText.parentElement = root;
    const runtime = await createThreadsRuntime({
        platform: fakePlatform(),
        document: { body: root, documentElement: {}, querySelectorAll: () => [] },
        window: {
            innerWidth: 1280,
            innerHeight: 900,
            getComputedStyle(element) {
                const isMetadata = [timeNode, separator, authorBadge].includes(element);
                return {
                    whiteSpace: 'pre-line',
                    color: isMetadata ? 'rgb(119, 119, 119)' : 'rgb(243, 245, 247)'
                };
            }
        },
        initialOptions: {}
    });

    assert.equal(runtime.testing.extractPostBlockText(root, actionBar), '但這個應該能算一部分XD');
});

test('real runtime injection supports Japanese structure while English and Traditional Chinese stay intact', async () => {
    // The language check below is only meaningful while the two catalogs differ.
    assert.notEqual(EN.copyCleanLink, ZH.copyCleanLink);
    assert.notEqual(EN.copyPostText, ZH.copyPostText);
    const cases = [
        {
            name: 'English',
            labels: ['Like', 'Reply', 'Repost', 'Share'],
            languages: ['en-US'],
            expectedTitles: [EN.copyCleanLink, EN.copyPostText]
        },
        {
            name: 'Traditional Chinese',
            labels: ['讚', '回覆', '轉發', '分享'],
            languages: ['zh-TW'],
            expectedTitles: [ZH.copyCleanLink, ZH.copyPostText]
        },
        {
            name: 'Japanese fallback',
            labels: ['いいね', '返信', '再投稿', null],
            languages: ['ja-JP'],
            expectedTitles: [EN.copyCleanLink, EN.copyPostText]
        }
    ];

    for (const fixtureCase of cases) {
        const fixture = createThreadsActionFixture({ actionLabels: fixtureCase.labels });
        const runtime = await createThreadsRuntime({
            platform: fakePlatform(),
            document: fixture.document,
            window: fixture.window,
            initialOptions: {},
            message: createUserscriptMessage({ languages: fixtureCase.languages })
        });

        fixture.svgs.slice(0, 3).forEach((svg, index) => {
            assert.equal(runtime.testing.isShareSvg(svg), false, `${fixtureCase.name} action ${index + 1}`);
        });
        assert.equal(runtime.testing.isShareSvg(fixture.svgs[3]), true, `${fixtureCase.name} share action`);

        runtime.testing.ensureCopyButtonsForBlocks();
        runtime.testing.ensureCopyButtonsForBlocks();

        assert.equal(fixture.toolCount('tm-post-link-tool-button'), 1, fixtureCase.name);
        assert.equal(fixture.toolCount('tm-post-copy-tool-button'), 1, fixtureCase.name);
        const tools = fixture.tools();
        assert.deepEqual(tools.map((tool) => tool.title), fixtureCase.expectedTitles, fixtureCase.name);
        assert.deepEqual(
            tools.map((tool) => tool.getAttribute('aria-label')),
            fixtureCase.expectedTitles,
            `${fixtureCase.name} aria labels`
        );
    }
});

test('rounded native share glyph injects copy and link tools without a translated label allowlist', async () => {
    for (const shareLabel of ['シェアする', 'Partager', 'Teilen', null]) {
        const fixture = createThreadsActionFixture({
            actionLabels: ['いいね', '返信', '再投稿', shareLabel],
            actionPaths: ['', '', '', THREADS_ROUNDED_SHARE_GLYPH_TEST_PATH]
        });
        const runtime = await createThreadsRuntime({
            platform: fakePlatform(), document: fixture.document, window: fixture.window, initialOptions: {}
        });
        runtime.testing.ensureCopyButtonsForBlocks();
        runtime.testing.ensureCopyButtonsForBlocks();
        assert.equal(fixture.toolCount('tm-post-copy-tool-button'), 1, String(shareLabel));
        assert.equal(fixture.toolCount('tm-post-link-tool-button'), 1, String(shareLabel));
        for (const svg of fixture.svgs.slice(0, 3)) assert.equal(runtime.testing.isShareSvg(svg), false);
    }
});

test('rounded glyph recognition retains geometry and ownership checks and rejects different shapes', async () => {
    for (const overrides of [
        { includePostIdentity: false },
        { actionSlotSize: 100 },
        // A recognised label decides on its own, so the shape check runs
        // with a label it cannot read.
        { actionLabels: ['いいね', 'コメント', 'リツイート', 'Partager'], actionPaths: ['', '', '', THREADS_ROUNDED_SHARE_GLYPH_TEST_PATH.replace('M7.247', 'M7.267')] }
    ]) {
        const fixture = createThreadsActionFixture({
            actionLabels: ['いいね', '返信', '再投稿', 'シェアする'],
            actionPaths: ['', '', '', THREADS_ROUNDED_SHARE_GLYPH_TEST_PATH],
            ...overrides
        });
        const runtime = await createThreadsRuntime({
            platform: fakePlatform(), document: fixture.document, window: fixture.window, initialOptions: {}
        });
        assert.equal(runtime.testing.isShareSvg(fixture.svgs[3]), false);
        runtime.testing.ensureCopyButtonsForBlocks();
        assert.equal(fixture.toolCount('tm-post-copy-tool-button'), 0);
    }
});

// Native Threads glyphs as served on 2026-12-06. Ephemeral and close-friends
// posts render like, reply and a countdown or bookmark, with no share icon.
const THREADS_REPLY_GLYPH_TEST_PATH = 'M12 3a9 9 0 0 0 0 18c1.414 0 2.75-.325 3.937-.904a1 1 0 0 1 .614-.086l4.206.752-.764-4.17a1 1 0 0 1 .086-.621C20.67 14.774 21 13.427 21 12a9 9 0 0 0-9-9zM1 12C1 5.925 5.925 1 12 1s11 4.925 11 11c0 1.62-.351 3.162-.982 4.549l.966 5.27a1 1 0 0 1-1.16 1.165l-5.312-.95C15.134 22.656 13.606 23 12 23 5.925 23 1 18.075 1 12z';
const THREADS_REPOST_GLYPH_TEST_PATH = 'M4.516 6.999a8.99 8.99 0 0 1 7.483-4 9.002 9.002 0 0 1 8.294 5.498 1 1 0 0 0 1.842-.78A11.002 11.002 0 0 0 11.999 1C8.278 1 4.99 2.848 3 5.674V3a1 1 0 1 0-2 0v5a1 1 0 0 0 1 1h5a1 1 0 0 0 0-2H4.517z';
const LIKE_TEST_PATH = 'M4 4h16v16H4z';
const BOOKMARK_TEST_PATH = 'M4 3H20V22L12 17L4 22Z';
const COUNTDOWN_TEST_PATH = 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 5h-2v6l5 3 1-1.7-4-2.3z';

test('rows without share keep tools after reply or repost, ahead of countdown or bookmark', async (t) => {
    const previousLocation = globalThis.location;
    globalThis.location = { href: 'https://www.threads.com/@author/post/POST_1' };
    t.after(() => {
        if (previousLocation === undefined) delete globalThis.location;
        else globalThis.location = previousLocation;
    });
    const cases = [
        { name: 'ephemeral', paths: [LIKE_TEST_PATH, THREADS_REPLY_GLYPH_TEST_PATH, COUNTDOWN_TEST_PATH], anchor: 1 },
        { name: 'close friends', paths: [LIKE_TEST_PATH, THREADS_REPLY_GLYPH_TEST_PATH, BOOKMARK_TEST_PATH], anchor: 1 },
        // Minified glyphs drop separators; arc flags may merge, so only the
        // opening and a flag-free run are compared.
        { name: 'minified reply', paths: [LIKE_TEST_PATH, THREADS_REPLY_GLYPH_TEST_PATH.replace('a9 9 0 0 0 0 18c1.414 0 2.75-.325', 'a9 9 0 00018c1.414 0 2.75-.325'), BOOKMARK_TEST_PATH], anchor: 1 },
        { name: 'repost without share', paths: [LIKE_TEST_PATH, THREADS_REPLY_GLYPH_TEST_PATH, THREADS_REPOST_GLYPH_TEST_PATH, BOOKMARK_TEST_PATH], anchor: 2 }
    ];
    for (const fixtureCase of cases) {
        const fixture = createThreadsActionFixture({
            actionLabels: fixtureCase.paths.map(() => null),
            actionPaths: fixtureCase.paths
        });
        const runtime = await createThreadsRuntime({
            platform: fakePlatform(), document: fixture.document, window: fixture.window, initialOptions: {}
        });
        for (const svg of fixture.svgs) assert.equal(runtime.testing.isShareSvg(svg), false, fixtureCase.name);
        const expected = [...fixture.slots];
        expected.splice(fixtureCase.anchor + 1, 0, 'tm-post-link-tool-button', 'tm-post-copy-tool-button', 'tm-post-media-tool-button');
        for (let pass = 0; pass < 3; pass += 1) {
            runtime.testing.ensureCopyButtonsForBlocks();
            runtime.testing.ensureDetailButton();
            assert.deepEqual(
                fixture.actionBar.children.map((node) => fixture.slots.includes(node) ? node : node.className),
                expected,
                `${fixtureCase.name} pass ${pass}`
            );
        }
    }
});

test('reply glyph rows need post identity and the exact glyph, and never double up with share', async () => {
    for (const overrides of [
        { includePostIdentity: false },
        { actionPaths: [LIKE_TEST_PATH, THREADS_REPLY_GLYPH_TEST_PATH.replace('c1.414', 'c1.514'), BOOKMARK_TEST_PATH] },
        { actionSlotSize: 100 }
    ]) {
        const fixture = createThreadsActionFixture({
            actionLabels: [null, null, null],
            actionPaths: [LIKE_TEST_PATH, THREADS_REPLY_GLYPH_TEST_PATH, BOOKMARK_TEST_PATH],
            ...overrides
        });
        const runtime = await createThreadsRuntime({
            platform: fakePlatform(), document: fixture.document, window: fixture.window, initialOptions: {}
        });
        runtime.testing.ensureCopyButtonsForBlocks();
        assert.equal(fixture.tools().length, 0, JSON.stringify(Object.keys(overrides)));
    }

    const fixture = createThreadsActionFixture({
        actionLabels: [null, null, null, null],
        actionPaths: [LIKE_TEST_PATH, THREADS_REPLY_GLYPH_TEST_PATH, THREADS_REPOST_GLYPH_TEST_PATH, THREADS_SHARE_GLYPH_TEST_PATH]
    });
    const runtime = await createThreadsRuntime({
        platform: fakePlatform(), document: fixture.document, window: fixture.window, initialOptions: {}
    });
    for (let pass = 0; pass < 3; pass += 1) {
        runtime.testing.ensureCopyButtonsForBlocks();
        assert.deepEqual(
            fixture.actionBar.children.map((node) => fixture.slots.includes(node) ? fixture.slots.indexOf(node) : node.className),
            [0, 1, 2, 3, 'tm-post-link-tool-button', 'tm-post-copy-tool-button']
        );
    }
});

test('the four page features can be enabled independently', async (t) => {
    const previousLocation = globalThis.location;
    globalThis.location = { href: 'https://www.threads.com/@author/post/POST_1' };
    t.after(() => {
        if (previousLocation === undefined) delete globalThis.location;
        else globalThis.location = previousLocation;
    });

    const disabledFeatures = {
        enableCopyOriginalLink: false,
        enableCopyPostText: false,
        enableBatchMediaDownload: false,
        enablePerMediaDownload: false
    };
    const cases = [
        {
            key: 'enableCopyOriginalLink',
            expectedActionTools: ['tm-post-link-tool-button'],
            expectHoverButton: false
        },
        {
            key: 'enableCopyPostText',
            expectedActionTools: ['tm-post-copy-tool-button'],
            expectHoverButton: false
        },
        {
            key: 'enableBatchMediaDownload',
            expectedActionTools: ['tm-post-media-tool-button'],
            expectHoverButton: false
        },
        {
            key: 'enablePerMediaDownload',
            expectedActionTools: [],
            expectHoverButton: true
        }
    ];

    for (const fixtureCase of cases) {
        const fixture = createThreadsActionFixture();
        const runtime = await createThreadsRuntime({
            platform: fakePlatform(),
            document: fixture.document,
            window: fixture.window,
            initialOptions: { ...disabledFeatures, [fixtureCase.key]: true }
        });

        runtime.testing.ensureCopyButtonsForBlocks();
        runtime.testing.ensureDetailButton();
        const hoverButton = runtime.testing.ensureHoverButton();

        assert.deepEqual(
            fixture.tools().map((tool) => tool.className),
            fixtureCase.expectedActionTools,
            fixtureCase.key
        );
        assert.equal(Boolean(hoverButton), fixtureCase.expectHoverButton, fixtureCase.key);
        for (const tool of fixture.tools()) {
            assert.equal(tool.getAttribute('data-tm-theme-aware'), '1', `${fixtureCase.key} theme isolation`);
        }
        assert.equal(
            fixture.document.body.children.filter((node) => node.className === 'tm-target-download-button').length,
            fixtureCase.expectHoverButton ? 1 : 0,
            `${fixtureCase.key} hover control`
        );
    }
});

test('live option changes remove disabled controls and rebuild only re-enabled controls', async (t) => {
    const previousLocation = globalThis.location;
    globalThis.location = { href: 'https://www.threads.com/@author/post/POST_1' };
    t.after(() => {
        if (previousLocation === undefined) delete globalThis.location;
        else globalThis.location = previousLocation;
    });

    const fixture = createThreadsActionFixture();
    let timerId = 0;
    const intervals = new Set();
    Object.assign(fixture.document, {
        addEventListener() {},
        removeEventListener() {}
    });
    Object.assign(fixture.window, {
        addEventListener() {},
        removeEventListener() {},
        setTimeout() { timerId += 1; return timerId; },
        clearTimeout() {},
        setInterval() { timerId += 1; intervals.add(timerId); return timerId; },
        clearInterval(id) { intervals.delete(id); },
        requestAnimationFrame() { timerId += 1; return timerId; },
        cancelAnimationFrame() {},
        MutationObserver: class {
            observe() {}
            disconnect() {}
        }
    });

    let menu;
    const writes = [];
    const runtime = await createThreadsRuntime({
        platform: {
            ...fakePlatform(),
            async installSettingsUi(model) { menu = model; return () => {}; },
            async saveOptions(options, details) { writes.push({ options, details }); return true; }
        },
        captureSource: null,
        document: fixture.document,
        window: fixture.window,
        initialOptions: {}
    });
    await runtime.start();
    runtime.testing.ensureCopyButtonsForBlocks();
    runtime.testing.ensureDetailButton();

    assert.deepEqual(fixture.tools().map((tool) => tool.className), [
        'tm-post-link-tool-button',
        'tm-post-copy-tool-button',
        'tm-post-media-tool-button'
    ]);
    assert.equal(fixture.document.body.children.some((node) => node.className === 'tm-target-download-button'), true);

    menu.commands.find((command) => command.label.includes('複製本文')).run();
    assert.deepEqual(writes.at(-1).details.changedKeys, ['enableCopyPostText']);
    assert.equal(writes.at(-1).options.enableCopyPostText, false);
    await runtime.updateOptions({ enableCopyPostText: true });
    assert.ok(menu.commands.some((command) => command.label.includes('複製本文') && command.label.includes('開啟')));

    await runtime.updateOptions({
        enableCopyOriginalLink: false,
        enableCopyPostText: false,
        enableBatchMediaDownload: false,
        enablePerMediaDownload: false
    });
    assert.deepEqual(fixture.tools(), []);
    assert.equal(fixture.document.body.children.some((node) => node.className === 'tm-target-download-button'), false);

    await runtime.updateOptions({ enableCopyOriginalLink: true });
    assert.deepEqual(fixture.tools().map((tool) => tool.className), ['tm-post-link-tool-button']);

    await runtime.stop();
    assert.equal(intervals.size, 0);
});

test('action rows are confirmed by their own post and classified by label before shape', async () => {
    const sliceNames = (fixture) => fixture.actionBar.children.map((node) =>
        fixture.slots.includes(node) ? fixture.slots.indexOf(node) : node.className
    );
    const build = async (options, runtimeOptions = {}) => {
        const fixture = createThreadsActionFixture(options);
        const runtime = await createThreadsRuntime({
            platform: fakePlatform(), document: fixture.document, window: fixture.window, initialOptions: {}, ...runtimeOptions
        });
        return { fixture, runtime };
    };

    // Reply and repost labels without share: tools follow repost.
    for (const labels of [['いいね', '返信', '再投稿'], ['Like', 'Reply', 'Repost', 'Bookmark']]) {
        const { fixture, runtime } = await build({
            actionLabels: labels,
            actionPaths: labels.map((_label, index) => index === 3 ? BOOKMARK_TEST_PATH : '')
        });
        fixture.svgs.forEach((svg) => assert.equal(runtime.testing.isShareSvg(svg), false, labels.join()));
        runtime.testing.ensureCopyButtonsForBlocks();
        runtime.testing.ensureCopyButtonsForBlocks();
        const expected = labels.map((_label, index) => index);
        expected.splice(3, 0, 'tm-post-link-tool-button', 'tm-post-copy-tool-button');
        assert.deepEqual(sliceNames(fixture), expected, labels.join());
    }

    // A boundary without a post time only wraps part of the post.
    const wrapped = createThreadsActionFixture();
    const emptyPressableWrapper = {
        tagName: 'DIV',
        parentElement: wrapped.root,
        getBoundingClientRect: () => ({ left: 160, top: 280, width: 400, height: 90, right: 560, bottom: 370 }),
        matches(selector) { return selector.includes('[data-pressable-container]'); },
        querySelectorAll() { return []; },
        closest(selector) { return this.matches(selector) ? this : this.parentElement.closest(selector); }
    };
    wrapped.actionBar.parentElement = emptyPressableWrapper;
    const wrappedRuntime = await createThreadsRuntime({
        platform: fakePlatform(), document: wrapped.document, window: wrapped.window, initialOptions: {},
        message: createUserscriptMessage({ languages: ['ja-JP'] })
    });
    assert.equal(wrappedRuntime.testing.isShareSvg(wrapped.svgs[3]), true);
    wrappedRuntime.testing.ensureCopyButtonsForBlocks();
    assert.equal(wrapped.toolCount('tm-post-link-tool-button'), 1);
    assert.equal(wrapped.toolCount('tm-post-copy-tool-button'), 1);

    // No own post time link: nothing is placed.
    const unbound = await build({ includePostIdentity: false });
    unbound.fixture.svgs.forEach((svg) => assert.equal(unbound.runtime.testing.isShareSvg(svg), false));
    unbound.runtime.testing.ensureCopyButtonsForBlocks();
    assert.equal(unbound.fixture.tools().length, 0);

    // Unknown labels and unknown shapes: nothing is placed.
    const unknown = await build({
        actionLabels: ['Like', 'Comment', 'Boost', 'Bookmark'],
        actionPaths: ['', '', '', BOOKMARK_TEST_PATH]
    });
    unknown.fixture.svgs.forEach((svg) => assert.equal(unknown.runtime.testing.isShareSvg(svg), false));
    unknown.runtime.testing.ensureCopyButtonsForBlocks();
    assert.equal(unknown.fixture.tools().length, 0);

    // A smaller row whose share has no label is found by its glyph.
    const flexible = await build({
        actionLabels: ['いいね', '返信', '再投稿', '保存', null],
        actionPaths: ['', '', '', BOOKMARK_TEST_PATH, THREADS_SHARE_GLYPH_TEST_PATH],
        actionBarWidth: 176,
        actionSlotSize: 28,
        actionSlotStep: 32
    }, { message: createUserscriptMessage({ languages: ['ja-JP'] }) });
    assert.equal(flexible.runtime.testing.isShareSvg(flexible.fixture.svgs[3]), false);
    assert.equal(flexible.runtime.testing.isShareSvg(flexible.fixture.svgs[4]), true);
    flexible.runtime.testing.ensureCopyButtonsForBlocks();
    assert.deepEqual(sliceNames(flexible.fixture), [0, 1, 2, 3, 4, 'tm-post-link-tool-button', 'tm-post-copy-tool-button']);

    // Labels are matched whole; an injected tool is never a native action.
    const labelled = (label) => ({
        tagName: 'svg',
        parentElement: null,
        getAttribute(name) { return name === 'aria-label' ? label : null; },
        querySelector() { return null; }
    });
    const classify = unbound.runtime.testing.classifyActionIcon;
    assert.equal(classify(labelled('Share')), 'share');
    assert.equal(classify(labelled('分享')), 'share');
    assert.equal(classify(labelled('Repost')), 'repost');
    assert.equal(classify(labelled('轉發')), 'repost');
    assert.equal(classify(labelled('回覆')), 'reply');
    // After the viewer replies, the same control is labelled "已回覆".
    for (const label of ['已回覆', '已回复', 'Replied', '返信済み', '답글을 달았습니다']) {
        assert.equal(classify(labelled(label)), 'reply', label);
    }
    assert.equal(classify(labelled('Shared with close friends')), '');
    assert.equal(classify(labelled('Like')), '');
    assert.equal(classify({
        ...labelled('Share'),
        closest(selector) { return selector.includes('.tm-post-copy-tool-button') ? {} : null; }
    }), '');
    // A label on its own does not confirm a share slot without its post.
    assert.equal(unbound.runtime.testing.isShareSvg(labelled('Share')), false);
});

test('a share press counts only on the confirmed share slot and names that slot post', async () => {
    const fixture = createThreadsActionFixture({ actionLabels: ['Like', 'Reply', 'Repost', 'Share'], postId: 'SHARE_POST' });
    const runtime = await createThreadsRuntime({
        platform: fakePlatform(), document: fixture.document, window: fixture.window, initialOptions: {}
    });
    const find = runtime.testing.findShareActionFromEvent;
    for (const target of [fixture.slots[3], fixture.svgs[3]]) {
        const found = find({ target, composedPath: () => [target, fixture.actionBar, fixture.root] });
        assert.equal(found?.share, fixture.slots[3]);
        assert.equal(found?.postInfo?.postId, 'SHARE_POST');
    }
    assert.equal(find({ target: fixture.slots[1], composedPath: () => [fixture.slots[1]] }), null);

    const unbound = createThreadsActionFixture({ actionLabels: ['Like', 'Reply', 'Repost', 'Share'], includePostIdentity: false });
    const unboundRuntime = await createThreadsRuntime({
        platform: fakePlatform(), document: unbound.document, window: unbound.window, initialOptions: {}
    });
    assert.equal(unboundRuntime.testing.findShareActionFromEvent({ target: unbound.slots[3], composedPath: () => [unbound.slots[3]] }), null);
});

test('tools placed before the share slot could be read move to it, and the post page drops its empty fallback bar', async (t) => {
    const previousLocation = globalThis.location;
    globalThis.location = { href: 'https://www.threads.com/@author/post/POST_1' };
    t.after(() => {
        if (previousLocation === undefined) delete globalThis.location;
        else globalThis.location = previousLocation;
    });
    const fixture = createThreadsActionFixture({ actionLabels: ['Like', 'Reply', 'Repost', 'Share'] });
    const runtime = await createThreadsRuntime({
        platform: fakePlatform(), document: fixture.document, window: fixture.window, initialOptions: {}
    });
    const order = () => fixture.actionBar.children.map((node) => fixture.slots.includes(node) ? fixture.slots.indexOf(node) : node.className);
    const zero = () => ({ left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0 });
    const slotRects = fixture.slots.map((slot) => slot.getBoundingClientRect);

    // Share not laid out yet: tools follow repost, on the post page too.
    fixture.slots[3].getBoundingClientRect = zero;
    runtime.testing.ensureCopyButtonsForBlocks();
    runtime.testing.ensureDetailButton();
    assert.deepEqual(order(), [0, 1, 2, 'tm-post-link-tool-button', 'tm-post-copy-tool-button', 'tm-post-media-tool-button', 3]);
    // Once share can be read every tool moves after it and stays there; the
    // picker's cached anchor never pulls them back.
    fixture.slots[3].getBoundingClientRect = slotRects[3];
    for (let pass = 0; pass < 3; pass += 1) {
        runtime.testing.ensureCopyButtonsForBlocks();
        runtime.testing.ensureDetailButton();
        assert.deepEqual(order(), [0, 1, 2, 3, 'tm-post-link-tool-button', 'tm-post-copy-tool-button', 'tm-post-media-tool-button'], `pass ${pass}`);
    }

    // No row on the first post-page pass: the picker gets its own bar, which
    // is removed once the row can be read.
    const second = createThreadsActionFixture({ actionLabels: ['Like', 'Reply', 'Repost', 'Share'] });
    const secondRuntime = await createThreadsRuntime({
        platform: fakePlatform(), document: second.document, window: second.window, initialOptions: {}
    });
    const secondRects = second.slots.map((slot) => slot.getBoundingClientRect);
    second.slots.forEach((slot) => { slot.getBoundingClientRect = zero; });
    secondRuntime.testing.ensureDetailButton();
    const bar = second.root.children.find((child) => child.className === 'tm-post-media-tool-fallback');
    assert.ok(bar);
    assert.deepEqual(bar.children.map((child) => child.className), ['tm-post-media-tool-button']);
    second.slots.forEach((slot, index) => { slot.getBoundingClientRect = secondRects[index]; });
    secondRuntime.testing.ensureCopyButtonsForBlocks();
    secondRuntime.testing.ensureDetailButton();
    assert.deepEqual(
        second.actionBar.children.map((node) => second.slots.includes(node) ? second.slots.indexOf(node) : node.className),
        [0, 1, 2, 3, 'tm-post-link-tool-button', 'tm-post-copy-tool-button', 'tm-post-media-tool-button']
    );
    assert.equal(second.root.children.some((child) => child.className === 'tm-post-media-tool-fallback'), false);
});

test('rows without any share icon settle after their first placement', async () => {
    const fixture = createThreadsActionFixture({
        actionLabels: [null, null, null],
        actionPaths: [LIKE_TEST_PATH, THREADS_REPLY_GLYPH_TEST_PATH, BOOKMARK_TEST_PATH]
    });
    const runtime = await createThreadsRuntime({
        platform: fakePlatform(), document: fixture.document, window: fixture.window, initialOptions: {}
    });
    let styleReads = 0;
    const getComputedStyle = fixture.window.getComputedStyle;
    fixture.window.getComputedStyle = (node) => { styleReads += 1; return getComputedStyle(node); };
    runtime.testing.ensureCopyButtonsForBlocks();
    assert.equal(fixture.toolCount('tm-post-link-tool-button'), 1);
    styleReads = 0;
    runtime.testing.ensureCopyButtonsForBlocks();
    assert.equal(styleReads, 0);
    assert.equal(fixture.toolCount('tm-post-link-tool-button'), 1);

    // A large share control on an embedded card is not this row's share, so
    // it does not keep the row from settling.
    const carded = createThreadsActionFixture({
        actionLabels: [null, null, null],
        actionPaths: [LIKE_TEST_PATH, THREADS_REPLY_GLYPH_TEST_PATH, BOOKMARK_TEST_PATH]
    });
    const big = () => ({ left: 140, top: 160, width: 220, height: 100, right: 360, bottom: 260 });
    const isButtonSelector = (selector) => String(selector).split(',')
        .map((part) => part.trim())
        .some((part) => part === 'button' || part.startsWith('button['));
    const cardWrap = {
        tagName: 'DIV', className: '', parentElement: carded.root, isConnected: true,
        getBoundingClientRect: big, matches() { return false; },
        closest(selector) { return String(selector).includes('article') ? carded.root : null; },
        contains(candidate) { for (let node = candidate; node; node = node.parentElement) if (node === this) return true; return false; }
    };
    const card = {
        tagName: 'BUTTON', className: '', parentElement: cardWrap, isConnected: true,
        getBoundingClientRect: big, getAttribute() { return null; },
        matches(selector) { return isButtonSelector(selector); },
        closest(selector) { return isButtonSelector(selector) ? this : cardWrap.closest(selector); },
        querySelector() { return null; }, querySelectorAll() { return []; }
    };
    const cardShare = {
        tagName: 'svg', parentElement: card, isConnected: true,
        getAttribute(name) { return name === 'aria-label' ? 'Share' : null; },
        matches() { return false; },
        closest(selector) {
            if (isButtonSelector(selector)) return card;
            return String(selector).includes('article') ? carded.root : null;
        },
        querySelector() { return null; }, querySelectorAll() { return []; }
    };
    carded.svgs.push(cardShare);
    const cardedRuntime = await createThreadsRuntime({
        platform: fakePlatform(), document: carded.document, window: carded.window, initialOptions: {}
    });
    let cardedReads = 0;
    const cardedStyle = carded.window.getComputedStyle;
    carded.window.getComputedStyle = (node) => { cardedReads += 1; return cardedStyle(node); };
    cardedRuntime.testing.ensureCopyButtonsForBlocks();
    assert.deepEqual(
        carded.actionBar.children.map((node) => carded.slots.includes(node) ? carded.slots.indexOf(node) : node.className),
        [0, 1, 'tm-post-link-tool-button', 'tm-post-copy-tool-button', 2]
    );
    cardedReads = 0;
    cardedRuntime.testing.ensureCopyButtonsForBlocks();
    assert.equal(cardedReads, 0);
});

test('top-level post blocks count only blocks inside the node', async () => {
    // Minimal element tree: pressable blocks, time links and wrappers.
    const make = (tag, { pressable = false, href = null } = {}, children = []) => {
        const node = {
            tagName: tag.toUpperCase(), parentElement: null, children, pressable, href,
            matches(selector) {
                return (selector.includes('[data-pressable-container]') && this.pressable) ||
                    (selector.includes('a[href*="/post/"]') && this.tagName === 'A' && Boolean(this.href)) ||
                    selector === this.tagName.toLowerCase();
            },
            closest(selector) {
                for (let current = this; current; current = current.parentElement) {
                    if (current.matches(selector)) return current;
                }
                return null;
            },
            contains(candidate) {
                for (let current = candidate; current; current = current.parentElement) if (current === this) return true;
                return false;
            },
            querySelectorAll(selector) {
                const found = [];
                const walk = (parent) => parent.children.forEach((child) => {
                    if (child.matches(selector)) found.push(child);
                    walk(child);
                });
                walk(this);
                return found;
            },
            querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
        };
        children.forEach((child) => { child.parentElement = node; });
        return node;
    };
    const timeLink = (id) => make('a', { href: `https://www.threads.com/@author/post/${id}` }, [make('time')]);
    const quote = make('div', { pressable: true }, [timeLink('QUOTED')]);
    const wrapper = make('div', {}, [timeLink('MAIN'), quote]);
    const post = make('div', { pressable: true }, [wrapper]);
    const reply = make('div', { pressable: true }, [timeLink('REPLY')]);
    const thread = make('div', {}, [post, reply]);

    const runtime = await createThreadsRuntime({ platform: fakePlatform() });
    const count = runtime.testing.countTopLevelPostBlocks;
    assert.equal(count(wrapper), 1, 'a wrapper inside a post with its quote holds one block');
    assert.equal(count(post), 1, 'a post with a nested quote is one block');
    assert.equal(count(thread), 2, 'a thread holding a post and its reply holds two blocks');
});

test('one native share control with multiple SVGs is counted as one injection point', async () => {
    const fixture = createThreadsActionFixture({
        actionLabels: ['Like', 'Reply', 'Repost', 'Share']
    });
    fixture.svgs.push({
        ...fixture.svgs[3],
        parentElement: fixture.slots[3]
    });
    const runtime = await createThreadsRuntime({
        platform: fakePlatform(),
        document: fixture.document,
        window: fixture.window,
        initialOptions: {}
    });

    runtime.testing.ensureCopyButtonsForBlocks();
    runtime.testing.ensureCopyButtonsForBlocks();

    assert.equal(fixture.toolCount('tm-post-link-tool-button'), 1);
    assert.equal(fixture.toolCount('tm-post-copy-tool-button'), 1);
});

test('Japanese video playback controls identify an overlapping video thumbnail', async () => {
    const runtime = await createThreadsRuntime({ platform: fakePlatform() });
    const mediaRect = { left: 0, top: 0, right: 320, bottom: 320, width: 320, height: 320 };
    const controlRect = { left: 130, top: 130, right: 190, bottom: 190, width: 60, height: 60 };
    const root = {
        querySelectorAll() {
            return [{
                textContent: '',
                getAttribute(name) { return name === 'aria-label' ? '再生' : null; },
                getBoundingClientRect() { return controlRect; }
            }];
        }
    };

    assert.equal(runtime.testing.hasOverlappingVideoControl(mediaRect, root), true);
});

test('Japanese detail fixture gets all three English fallback tools without duplicates', async (t) => {
    const previousLocation = globalThis.location;
    globalThis.location = { href: 'https://www.threads.com/@author/post/POST_1' };
    t.after(() => {
        if (previousLocation === undefined) delete globalThis.location;
        else globalThis.location = previousLocation;
    });

    const fixture = createThreadsActionFixture();
    const composerControls = Array.from({ length: 4 }, () => ({
        getBoundingClientRect: () => ({ width: 40, height: 40 })
    }));
    const lowerComposerActionBar = {
        parentElement: fixture.root,
        getBoundingClientRect: () => ({
            left: 180,
            top: 500,
            width: 360,
            height: 48,
            right: 540,
            bottom: 548
        }),
        contains: () => false,
        querySelectorAll(selector) {
            return selector === 'button,a,[role="button"]' ? composerControls : [];
        }
    };
    fixture.root.actionBars = [fixture.actionBar, lowerComposerActionBar];
    const runtime = await createThreadsRuntime({
        platform: fakePlatform(),
        document: fixture.document,
        window: fixture.window,
        initialOptions: {},
        message: createUserscriptMessage({ languages: ['ja-JP'] })
    });

    runtime.testing.ensureCopyButtonsForBlocks();
    runtime.testing.ensureDetailButton();
    runtime.testing.ensureCopyButtonsForBlocks();
    runtime.testing.ensureDetailButton();

    assert.equal(fixture.toolCount('tm-post-link-tool-button'), 1);
    assert.equal(fixture.toolCount('tm-post-copy-tool-button'), 1);
    assert.equal(fixture.toolCount('tm-post-media-tool-button'), 1);
    assert.deepEqual(
        fixture.tools().map((tool) => [tool.className, tool.title, tool.getAttribute('aria-label')]),
        [
            ['tm-post-link-tool-button', EN.copyCleanLink, EN.copyCleanLink],
            ['tm-post-copy-tool-button', EN.copyPostText, EN.copyPostText],
            ['tm-post-media-tool-button', EN.openMediaDownloader, EN.openMediaDownloader]
        ]
    );
});

test('Chrome-compatible default messages still inject structurally located tools idempotently', async () => {
    const fixture = createThreadsActionFixture();
    const runtime = await createThreadsRuntime({
        platform: fakePlatform(),
        document: fixture.document,
        window: fixture.window,
        initialOptions: {}
    });

    runtime.testing.ensureCopyButtonsForBlocks();
    runtime.testing.ensureCopyButtonsForBlocks();

    assert.equal(fixture.toolCount('tm-post-link-tool-button'), 1);
    assert.equal(fixture.toolCount('tm-post-copy-tool-button'), 1);
    assert.deepEqual(
        fixture.tools().map((tool) => tool.title),
        [ZH.copyCleanLink, ZH.copyPostText]
    );
});

test('posts that already carry attached tools skip share re-detection until they detach or the layout resizes', async () => {
    const fixture = createThreadsActionFixture();
    const runtime = await createThreadsRuntime({
        platform: fakePlatform(),
        document: fixture.document,
        window: fixture.window,
        initialOptions: {}
    });
    let styleReads = 0;
    let rowScans = 0;
    const getComputedStyle = fixture.window.getComputedStyle;
    fixture.window.getComputedStyle = (node) => {
        styleReads += 1;
        return getComputedStyle(node);
    };
    const rootQuerySelectorAll = fixture.root.querySelectorAll;
    fixture.root.querySelectorAll = function (selector) {
        if (selector === 'svg') rowScans += 1;
        return rootQuerySelectorAll.call(this, selector);
    };
    const resetCounts = () => { styleReads = 0; rowScans = 0; };

    runtime.testing.ensureCopyButtonsForBlocks();
    assert.ok(styleReads > 0 && rowScans > 0, 'the first pass runs structural detection');
    const [linkButton, copyButton] = fixture.tools();

    resetCounts();
    runtime.testing.ensureCopyButtonsForBlocks();
    assert.equal(styleReads, 0);
    assert.equal(rowScans, 0);
    assert.deepEqual(fixture.tools(), [linkButton, copyButton]);

    // Threads re-rendering the row drops the tool: detection runs again and repairs it.
    linkButton.remove();
    resetCounts();
    runtime.testing.ensureCopyButtonsForBlocks();
    assert.ok(styleReads > 0);
    assert.equal(fixture.toolCount('tm-post-link-tool-button'), 1);
    assert.equal(fixture.toolCount('tm-post-copy-tool-button'), 1);
    assert.equal(fixture.tools()[1], copyButton);

    // A resize refresh re-detects every slot even when its tools are attached.
    resetCounts();
    runtime.testing.ensureCopyButtonsForBlocks({ fullScan: true });
    assert.ok(styleReads > 0 && rowScans > 0);
    assert.equal(fixture.toolCount('tm-post-link-tool-button'), 1);
    assert.equal(fixture.toolCount('tm-post-copy-tool-button'), 1);

    // A hidden row is not settled; its tools are removed like before.
    const slotRects = fixture.slots.map((slot) => slot.getBoundingClientRect);
    fixture.slots.forEach((slot) => {
        slot.getBoundingClientRect = () => ({ left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0 });
    });
    runtime.testing.ensureCopyButtonsForBlocks();
    assert.equal(fixture.toolCount('tm-post-link-tool-button'), 0);
    assert.equal(fixture.toolCount('tm-post-copy-tool-button'), 0);
    fixture.slots.forEach((slot, index) => { slot.getBoundingClientRect = slotRects[index]; });
});

test('post text boundary stops before Threads music lyrics', async () => {
    const musicControl = {
        getAttribute(name) {
            if (name === 'aria-label') return '播放音樂';
            if (name === 'role') return 'button';
            return null;
        },
        matches: (selector) => selector === 'button,[role=button]',
        getBoundingClientRect: () => ({ top: 240, bottom: 304 })
    };
    const root = {
        getBoundingClientRect: () => ({ top: 90, bottom: 640 }),
        querySelectorAll(selector) {
            if (selector === 'img, video') return [];
            if (selector === '[aria-label]') return [musicControl];
            return [];
        }
    };
    const actionBar = { getBoundingClientRect: () => ({ top: 520 }) };
    const runtime = await createThreadsRuntime({ platform: fakePlatform() });

    assert.equal(runtime.testing.getPostBlockTextBoundary(root, actionBar), 240);
});

test('media modal traps keyboard focus and Escape closes it', async () => {
    let activeElement = null;
    const focused = [];
    const makeControl = (name) => ({
        dataset: {},
        getAttribute() { return null; },
        focus() { activeElement = this; focused.push(name); }
    });
    const first = makeControl('first');
    const second = makeControl('second');
    const modal = {
        dataset: { tmHidden: '0' },
        querySelectorAll() { return [first, second]; }
    };
    const document = {
        body: null,
        documentElement: {},
        get activeElement() { return activeElement; },
        getElementById(id) { return id === 'tm-post-media-modal' ? modal : null; },
        querySelectorAll() { return []; }
    };
    const runtime = await createThreadsRuntime({
        platform: fakePlatform(),
        document,
        window: {},
        initialOptions: {}
    });

    activeElement = first;
    let prevented = 0;
    assert.equal(runtime.testing.handlePostMediaModalKeydown({
        key: 'Tab',
        preventDefault() { prevented += 1; }
    }), true);
    assert.equal(activeElement, second);

    assert.equal(runtime.testing.handlePostMediaModalKeydown({
        key: 'Tab',
        shiftKey: true,
        preventDefault() { prevented += 1; }
    }), true);
    assert.equal(activeElement, first);

    let stopped = 0;
    assert.equal(runtime.testing.handlePostMediaModalKeydown({
        key: 'Escape',
        preventDefault() { prevented += 1; },
        stopPropagation() { stopped += 1; }
    }), true);
    assert.equal(modal.dataset.tmHidden, '1');
    assert.equal(prevented, 3);
    assert.equal(stopped, 1);
    assert.deepEqual(focused, ['second', 'first']);
});

test('queued media refresh cannot be starved by repeated page mutations', async () => {
    let timerId = 0;
    let cancelledTimers = 0;
    const timeouts = new Map();
    const runtime = await createThreadsRuntime({
        platform: fakePlatform(),
        document: { body: {}, documentElement: {}, scripts: [], querySelectorAll() { return []; } },
        window: {
            setTimeout(callback) { timerId += 1; timeouts.set(timerId, callback); return timerId; },
            clearTimeout(id) {
                if (id && timeouts.delete(id)) cancelledTimers += 1;
            }
        },
        initialOptions: {}
    });

    runtime.testing.scheduleRefresh();
    runtime.testing.scheduleRefresh();
    runtime.testing.scheduleRefresh({ scanNetwork: false });

    assert.equal(timeouts.size, 1);
    assert.equal(cancelledTimers, 0);
});

test('DOM image resolution isolates the URL normalizer from Array.map callback arguments', async () => {
    const imageUrl = 'https://scontent.cdninstagram.com/v/example/photo.jpg?stp=dst-jpg';
    const image = {
        currentSrc: imageUrl,
        src: imageUrl,
        getAttribute(name) {
            if (name === 'src') return imageUrl;
            if (name === 'srcset') return '';
            return null;
        },
        closest() { return null; }
    };
    const runtime = await createThreadsRuntime({ platform: fakePlatform() });

    assert.equal(runtime.testing.resolveImageUrl(image), imageUrl);
});

test('inline media scanner rescans a reused script element only after its content changes', async (t) => {
    const originalLocation = globalThis.location;
    globalThis.location = { href: 'https://www.threads.com/@author/post/POST_1' };
    t.after(() => {
        if (originalLocation === undefined) delete globalThis.location;
        else globalThis.location = originalLocation;
    });

    const script = {
        textContent: JSON.stringify({
            post: {
                code: 'POST_1',
                image_versions2: { candidates: [{ url: 'https://cdninstagram.com/first.jpg' }] }
            }
        })
    };
    const runtime = await createThreadsRuntime({
        platform: fakePlatform(),
        document: { body: null, documentElement: {}, scripts: [script], querySelectorAll() { return []; } },
        window: {},
        initialOptions: {}
    });

    runtime.testing.scanInlineScriptsForVideoUrls();
    runtime.testing.scanInlineScriptsForVideoUrls();
    assert.equal(runtime.testing.getPerformanceSnapshot().networkPayloadParses, 1);

    script.textContent = JSON.stringify({
        post: {
            code: 'POST_1',
            video_versions: [{ url: 'https://cdninstagram.com/late.mp4' }]
        }
    });
    runtime.testing.scanInlineScriptsForVideoUrls();

    assert.equal(runtime.testing.getPerformanceSnapshot().networkPayloadParses, 2);
    assert.equal(runtime.testing.getPerformanceSnapshot().videoRouteCacheEntries, 1);
});

test('media modal intent stays bound to immutable control identity after dataset tampering', async () => {
    const runtime = await createThreadsRuntime({ platform: fakePlatform() });
    const selectAll = { dataset: { action: 'select-all' } };
    const downloadSelected = { dataset: { action: 'download-selected' } };
    const downloadAll = { dataset: { action: 'download-all' } };
    const controls = Object.freeze({ selectAll, downloadSelected, downloadAll });

    selectAll.dataset.action = 'download-all';
    delete downloadAll.dataset.action;
    assert.equal(runtime.testing.isModalControlIntent(selectAll, controls, 'downloadAll'), false);
    assert.equal(runtime.testing.isModalControlIntent(selectAll, controls, 'selectAll'), true);
    assert.equal(runtime.testing.isModalControlIntent(downloadAll, controls, 'downloadAll'), true);
});

test('detail media ownership reaches a deeply nested carousel item without borrowing another post', async () => {
    const runtime = await createThreadsRuntime({ platform: fakePlatform() });
    const pageInfo = {
        author: 'hot.elhunter',
        postId: 'Db758PICOVn',
        postUrl: 'https://www.threads.com/@hot.elhunter/post/Db758PICOVn'
    };
    const root = {
        parentElement: null,
        contains(node) {
            let current = node;
            while (current) {
                if (current === this) return true;
                current = current.parentElement;
            }
            return false;
        }
    };
    const nodes = Array.from({ length: 24 }, () => ({
        parentElement: null,
        matches() { return false; },
        closest() { return root; },
        querySelectorAll() { return []; }
    }));
    nodes.forEach((node, index) => {
        node.parentElement = nodes[index + 1] || root;
    });

    assert.equal(runtime.testing.getOwnedDetailPostFallback(nodes[0], root, pageInfo), pageInfo);

    nodes[10].matches = (selector) => selector.includes('[data-pressable-container]');
    nodes[10].hasAttribute = (name) => name === 'data-pressable-container';
    nodes[10].contains = (node) => root.contains(node);
    nodes[10].querySelectorAll = (selector) => selector.includes('a[href^') ? [{}] : [];
    nodes[10].querySelector = (selector) => selector.includes('a[href^') ? {} : null;
    nodes[0].closest = () => nodes[10];
    assert.equal(runtime.testing.getOwnedDetailPostFallback(nodes[0], root, pageInfo), null);
});

test('detail media ownership fails closed for a nested boundary containing multiple post IDs', async () => {
    const runtime = await createThreadsRuntime({ platform: fakePlatform() });
    const element = { parentElement: null, closest() { return null; } };
    const boundary = {
        parentElement: null,
        matches() { return true; },
        hasAttribute() { return false; },
        querySelectorAll(selector) {
            return selector.includes('/post/') ? [
                { href: 'https://www.threads.com/@outer/post/POST_A' },
                { href: 'https://www.threads.com/@quote/post/POST_B' }
            ] : [];
        },
        querySelector() { return null; }
    };
    const root = {
        contains(node) { return node === element || node === boundary; }
    };
    element.parentElement = boundary;
    boundary.parentElement = root;
    assert.equal(runtime.testing.isMediaOwnedByPost(element, root, 'POST_A'), false);
});

test('post context ignores a geometrically closer permalink from another nested boundary', async () => {
    const runtime = await createThreadsRuntime({ platform: fakePlatform() });
    const outerBoundary = {};
    const quoteBoundary = {};
    const media = {
        closest() { return outerBoundary; },
        getBoundingClientRect() { return { left: 0, top: 0, width: 100, height: 100 }; }
    };
    const makeLink = (href, boundary, top) => ({
        href,
        closest() { return boundary; },
        contains() { return false; },
        getBoundingClientRect() { return { left: 0, top, width: 20, height: 20 }; }
    });
    const outerLink = makeLink('https://www.threads.com/@outer/post/POST_A', outerBoundary, 500);
    const quoteLink = makeLink('https://www.threads.com/@quote/post/POST_B', quoteBoundary, 1);
    const root = {
        matches() { return false; },
        contains(node) { return node === outerBoundary || node === quoteBoundary; },
        querySelectorAll() { return [quoteLink, outerLink]; }
    };

    assert.equal(runtime.testing.findBestPostInfoInNode(root, media).postId, 'POST_A');
});

test('clean-link action never borrows the only permalink from a nested quoted post', async (t) => {
    const previousLocation = globalThis.location;
    globalThis.location = { href: 'https://www.threads.com/' };
    t.after(() => {
        if (previousLocation === undefined) delete globalThis.location;
        else globalThis.location = previousLocation;
    });
    const clipboard = [];
    const runtime = await createThreadsRuntime({
        platform: { ...fakePlatform(), async writeClipboard(value) { clipboard.push(value); return true; } }
    });
    const quoteBoundary = {};
    const shareButton = {
        closest() { return root; },
        getBoundingClientRect() { return { left: 0, top: 0, width: 20, height: 20 }; }
    };
    const quoteLink = {
        href: 'https://www.threads.com/@quote/post/QUOTE_1',
        closest() { return quoteBoundary; },
        contains() { return false; },
        getBoundingClientRect() { return { left: 0, top: 1, width: 20, height: 20 }; }
    };
    const root = {
        matches() { return false; },
        contains(node) { return node === root || node === quoteBoundary; },
        querySelectorAll() { return [quoteLink]; }
    };
    const token = runtime.testing.createUserActivationToken({
        isTrusted: true, type: 'click', detail: 1
    }, { isActive: true });

    assert.equal(runtime.testing.copyPostBlockCleanLink(root, shareButton, token), false);
    assert.deepEqual(clipboard, []);
});

test('unanchored post lookup rejects a permalink owned by a nested boundary', async () => {
    const runtime = await createThreadsRuntime({ platform: fakePlatform() });
    const nestedBoundary = {};
    const element = {
        closest() { return null; },
        getBoundingClientRect() { return { left: 0, top: 0, width: 20, height: 20 }; }
    };
    const link = {
        href: 'https://www.threads.com/@quote/post/QUOTE_1',
        closest() { return nestedBoundary; },
        contains() { return false; },
        getBoundingClientRect() { return { left: 0, top: 0, width: 20, height: 20 }; }
    };
    const root = {
        matches() { return false; },
        contains(node) { return node === nestedBoundary; },
        querySelectorAll() { return [link]; }
    };
    assert.equal(runtime.testing.findBestPostInfoInNode(root, element), null);
});

test('a source credit overlaid on reused media never replaces the post permalink', async (t) => {
    const previousLocation = globalThis.location;
    globalThis.location = { href: 'https://www.threads.com/@author/post/POST_1' };
    t.after(() => {
        if (previousLocation === undefined) delete globalThis.location;
        else globalThis.location = previousLocation;
    });
    const buildFixture = ({ creditOverMedia }) => {
        const fixture = createThreadsActionFixture({ actionLabels: ['讚', '回覆', '轉發', '分享', '儲存'] });
        Object.assign(fixture.window, { setTimeout: () => 0, clearTimeout() {} });
        const box =(left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height });
        // The video spans the post body; Threads draws the source author's
        // name, linking to the source post, in its corner near the actions.
        const video = { tagName: 'VIDEO', getBoundingClientRect: () => creditOverMedia ? box(160, 140, 480, 150) : box(160, 500, 480, 150) };
        const mediaBox = {
            tagName: 'DIV',
            parentElement: fixture.root,
            matches() { return false; },
            querySelectorAll(selector) { return selector === 'video, img' ? [video] : []; }
        };
        const creditLink = {
            tagName: 'A',
            href: 'https://www.threads.com/@source/post/SOURCE_1',
            parentElement: mediaBox,
            matches(selector) { return selector?.includes?.('a[href*="/post/"]'); },
            closest(selector) { return selector?.includes?.('article') ? fixture.root : null; },
            contains(candidate) { return candidate === this; },
            querySelector() { return null; },
            getBoundingClientRect: () => box(380, 262, 40, 18)
        };
        const rootQuery = fixture.root.querySelectorAll.bind(fixture.root);
        fixture.root.querySelectorAll = (selector) => selector?.includes?.('a[href*="/post/"]')
            ? [...rootQuery(selector), creditLink]
            : rootQuery(selector);
        return fixture;
    };

    const clipboard = [];
    const fixture = buildFixture({ creditOverMedia: true });
    const runtime = await createThreadsRuntime({
        platform: { ...fakePlatform(), async writeClipboard(value) { clipboard.push(value); return true; } },
        document: fixture.document,
        window: fixture.window,
        initialOptions: {}
    });
    for (let pass = 0; pass < 2; pass += 1) {
        runtime.testing.ensureCopyButtonsForBlocks();
        runtime.testing.ensureDetailButton();
    }
    assert.deepEqual(
        fixture.actionBar.children.map((node) => node.className || node.ariaLabel),
        ['讚', '回覆', '轉發', '分享', 'tm-post-link-tool-button', 'tm-post-copy-tool-button', 'tm-post-media-tool-button', '儲存']
    );
    assert.equal(runtime.testing.findBestPostInfoInNode(fixture.root, fixture.slots[3], true).postId, 'POST_1');
    const token = runtime.testing.createUserActivationToken({ isTrusted: true, type: 'click', detail: 1 }, { isActive: true });
    assert.equal(await runtime.testing.copyPostBlockCleanLink(fixture.root, fixture.slots[3], token), true);
    assert.deepEqual(clipboard, ['https://www.threads.com/@author/post/POST_1']);

    // An ordinary post link outside the media keeps its existing meaning.
    const plain = buildFixture({ creditOverMedia: false });
    const plainRuntime = await createThreadsRuntime({ platform: fakePlatform(), document: plain.document, window: plain.window });
    assert.equal(plainRuntime.testing.findBestPostInfoInNode(plain.root, plain.slots[3], true).postId, 'SOURCE_1');
});

test('the media credit check measures a link once per pass and never keeps an answer for good', async (t) => {
    const previousLocation = globalThis.location;
    globalThis.location = { href: 'https://www.threads.com/@author/post/POST_1' };
    t.after(() => {
        if (previousLocation === undefined) delete globalThis.location;
        else globalThis.location = previousLocation;
    });
    let now = 1_000_000;
    t.mock.method(Date, 'now', () => now);
    const layout = { creditOverMedia: true };
    let creditMeasurements = 0;
    const fixture = createThreadsActionFixture({ actionLabels: ['讚', '回覆', '轉發', '分享', '儲存'] });
    Object.assign(fixture.window, { setTimeout: () => 0, clearTimeout() {} });
    const box = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height });
    const video = { tagName: 'VIDEO', getBoundingClientRect: () => layout.creditOverMedia ? box(160, 140, 480, 150) : box(160, 500, 480, 150) };
    const mediaBox = {
        tagName: 'DIV', parentElement: fixture.root, matches() { return false; },
        querySelectorAll(selector) { return selector === 'video, img' ? [video] : []; }
    };
    const creditLink = {
        tagName: 'A', href: 'https://www.threads.com/@source/post/SOURCE_1', parentElement: mediaBox,
        matches(selector) { return selector?.includes?.('a[href*="/post/"]'); },
        closest(selector) { return selector?.includes?.('article') ? fixture.root : null; },
        contains(candidate) { return candidate === this; },
        querySelector() { return null; },
        getBoundingClientRect: () => { creditMeasurements += 1; return box(380, 262, 40, 18); }
    };
    const rootQuery = fixture.root.querySelectorAll.bind(fixture.root);
    fixture.root.querySelectorAll = (selector) => selector?.includes?.('a[href*="/post/"]')
        ? [...rootQuery(selector), creditLink]
        : rootQuery(selector);
    const runtime = await createThreadsRuntime({ platform: fakePlatform(), document: fixture.document, window: fixture.window });

    for (let call = 0; call < 5; call += 1) {
        assert.equal(runtime.testing.findBestPostInfoInNode(fixture.root, fixture.slots[3], true).postId, 'POST_1');
    }
    assert.equal(creditMeasurements, 1);

    // Once the layout settles with the link outside the media, a later check
    // sees an ordinary post link again.
    layout.creditOverMedia = false;
    now += 1500;
    assert.equal(runtime.testing.findBestPostInfoInNode(fixture.root, fixture.slots[3], true).postId, 'SOURCE_1');
});

test('runtime has explicit single-start, idempotent stop and immutable option updates', async () => {
    const runtime = await createThreadsRuntime({ platform: fakePlatform(), initialOptions: {} });
    assert.equal(await runtime.start(), true);
    assert.equal(await runtime.start(), false);
    const next = await runtime.updateOptions({ hoverScanIntervalMs: 9999 });
    assert.equal(next.hoverScanIntervalMs, 2000);
    assert.equal(Object.isFrozen(next), true);
    assert.equal(await runtime.updateMessage(() => 'localized'), true);
    await assert.rejects(runtime.updateMessage(null), /message formatter is required/);
    assert.equal(await runtime.stop(), true);
    assert.equal(await runtime.stop(), false);
});

test('disabling batch download while media resolution is pending prevents the download', async (t) => {
    const previousLocation = globalThis.location;
    globalThis.location = { href: 'https://www.threads.com/@author/post/POST_BATCH_DISABLE' };
    t.after(() => {
        if (previousLocation === undefined) delete globalThis.location;
        else globalThis.location = previousLocation;
    });

    const runtime = await createThreadsRuntime({ platform: fakePlatform(), initialOptions: {} });
    const activationToken = runtime.testing.createUserActivationToken({
        isTrusted: true,
        type: 'click',
        detail: 1
    }, { isActive: true });
    let releaseResolution;
    let resolutionStarted;
    const entered = new Promise((resolve) => { resolutionStarted = resolve; });
    const resolutionGate = new Promise((resolve) => { releaseResolution = resolve; });
    let downloads = 0;

    const pending = runtime.testing.downloadModalItems(false, activationToken, {
        items: [{
            type: 'image',
            selected: true,
            element: {},
            postInfo: { author: 'author', postId: 'POST_BATCH_DISABLE' }
        }],
        async resolveItem() {
            resolutionStarted();
            await resolutionGate;
            return {
                type: 'image',
                url: 'https://scontent.cdninstagram.com/media.jpg'
            };
        },
        async downloadFn() { downloads += 1; return true; },
        async delayFn() {}
    });

    await entered;
    await runtime.updateOptions({ enableBatchMediaDownload: false });
    releaseResolution();

    const result = await pending;
    assert.equal(result.completed, false);
    assert.equal(result.counts.cancelled, 1);
    assert.equal(downloads, 0);
});

test('runtime cannot restart after stop', async () => {
    const runtime = await createThreadsRuntime({ platform: fakePlatform(), initialOptions: {} });
    await runtime.stop();
    await assert.rejects(runtime.start(), /runtime_stopped/);
});

test('stop during asynchronous startup prevents late lifecycle installation', async () => {
    let releaseStyles;
    let stylesEntered;
    const entered = new Promise((resolve) => { stylesEntered = resolve; });
    const gate = new Promise((resolve) => { releaseStyles = resolve; });
    let styleDisposals = 0;
    let menuInstalls = 0;
    const platform = {
        ...fakePlatform(),
        async installStyles() {
            stylesEntered();
            await gate;
            return () => { styleDisposals += 1; };
        },
        async installSettingsUi() { menuInstalls += 1; return () => {}; }
    };
    const document = {
        body: null,
        documentElement: {},
        addEventListener() {},
        removeEventListener() {},
        getElementById() { return null; },
        querySelectorAll() { return []; }
    };
    const window = {
        addEventListener() {},
        removeEventListener() {},
        setTimeout() { return 1; },
        setInterval() { return 1; },
        clearTimeout() {},
        clearInterval() {},
        cancelAnimationFrame() {},
        getComputedStyle() { return { display: 'block', visibility: 'visible' }; }
    };
    const runtime = await createThreadsRuntime({ platform, document, window, initialOptions: {} });
    const starting = runtime.start();
    await entered;
    assert.equal(await runtime.stop(), true);
    releaseStyles();
    assert.equal(await starting, false);
    assert.equal(styleDisposals, 1);
    assert.equal(menuInstalls, 0);
});

test('a late blob response cannot save media after runtime stop', async () => {
    const previousLocation = globalThis.location;
    globalThis.location = { href: 'https://www.threads.com/@author/post/POST_1' };
    let requestDetails;
    let abortCalls = 0;
    let savedBlobs = 0;
    const platform = {
        ...fakePlatform(),
        requestMedia(details) {
            requestDetails = details;
            return { abort() { abortCalls += 1; } };
        }
    };
    const document = {
        body: null,
        documentElement: {},
        getElementById() { return null; },
        querySelectorAll() { return []; }
    };
    const window = {
        clearTimeout() {},
        clearInterval() {},
        cancelAnimationFrame() {}
    };
    const runtime = await createThreadsRuntime({ platform, document, window, initialOptions: {} });
    const token = runtime.testing.createUserActivationToken({
        isTrusted: true,
        type: 'click',
        detail: 1
    }, { isActive: true });
    const completion = runtime.testing.downloadViaBlob({
        type: 'image',
        url: 'https://cdninstagram.com/photo.jpg'
    }, 'safe.jpg', token, {
        saveBlob() { savedBlobs += 1; },
        setTimeoutFn() { return 1; },
        clearTimeoutFn() {}
    });
    await runtime.stop();
    await assert.rejects(completion, /runtime stopped|download aborted/i);
    requestDetails.onload({
        status: 200,
        finalUrl: 'https://cdninstagram.com/photo.jpg',
        response: { type: 'image/jpeg' },
        responseHeaders: 'content-type: image/jpeg'
    });
    assert.equal(abortCalls, 1);
    assert.equal(savedBlobs, 0);
    if (previousLocation === undefined) delete globalThis.location;
    else globalThis.location = previousLocation;
});

test('native share deferred close cannot click the page after runtime stop', async (t) => {
    const originalElement = globalThis.Element;
    const originalKeyboardEvent = globalThis.KeyboardEvent;
    globalThis.Element = class {};
    globalThis.KeyboardEvent = class {
        constructor(type, init) { this.type = type; Object.assign(this, init); }
    };
    t.after(() => {
        if (originalElement === undefined) delete globalThis.Element;
        else globalThis.Element = originalElement;
        if (originalKeyboardEvent === undefined) delete globalThis.KeyboardEvent;
        else globalThis.KeyboardEvent = originalKeyboardEvent;
    });

    let deferredClose;
    let clicks = 0;
    const document = {
        activeElement: null,
        body: { dispatchEvent() {} },
        documentElement: {},
        getElementById() { return null; },
        querySelectorAll() { return []; }
    };
    const window = {
        setTimeout(callback) { deferredClose = callback; return 7; },
        clearTimeout() {},
        clearInterval() {},
        cancelAnimationFrame() {},
        getComputedStyle() { return { display: 'block', visibility: 'visible' }; }
    };
    const runtime = await createThreadsRuntime({ platform: fakePlatform(), document, window, initialOptions: {} });
    runtime.testing.closeNativeShareMenu({
        shareButton: { isConnected: true, click() { clicks += 1; } }
    }, {
        isConnected: true,
        getBoundingClientRect() { return { width: 50, height: 50 }; }
    });

    await runtime.stop();
    deferredClose();
    assert.equal(clicks, 0);
});

test('performance counters prove filtered mutation refresh, one parse, post-bound cache retention and stop cleanup', async (t) => {
    const originalElement = globalThis.Element;
    const originalNode = globalThis.Node;
    const originalLocation = globalThis.location;
    globalThis.Element = class {};
    globalThis.Node = { ELEMENT_NODE: 1 };
    globalThis.location = { href: 'https://www.threads.com/@author/post/POST_1' };
    t.after(() => {
        if (originalElement === undefined) delete globalThis.Element;
        else globalThis.Element = originalElement;
        if (originalNode === undefined) delete globalThis.Node;
        else globalThis.Node = originalNode;
        if (originalLocation === undefined) delete globalThis.location;
        else globalThis.location = originalLocation;
    });

    let observerCallback;
    let timerId = 0;
    const timeouts = new Map();
    const intervals = new Map();
    const listeners = new Map();
    const body = {
        nodeType: 1,
        addEventListener() {},
        removeEventListener() {},
        appendChild() {},
        querySelectorAll() { return []; }
    };
    const document = {
        body,
        documentElement: { nodeType: 1, scrollLeft: 0, scrollTop: 0 },
        scripts: [],
        activeElement: null,
        addEventListener(type, handler) { listeners.set(`document:${type}`, handler); },
        removeEventListener(type) { listeners.delete(`document:${type}`); },
        createElement() {
            return {
                className: '',
                style: {},
                dataset: {},
                setAttribute() {},
                addEventListener() {},
                remove() {},
                appendChild() {},
                getBoundingClientRect() { return { width: 0, height: 0 }; }
            };
        },
        getElementById() { return null; },
        querySelectorAll() { return []; }
    };
    const window = {
        scrollX: 0,
        scrollY: 0,
        navigator: {},
        addEventListener(type, handler) { listeners.set(`window:${type}`, handler); },
        removeEventListener(type) { listeners.delete(`window:${type}`); },
        setTimeout(callback) { timerId += 1; timeouts.set(timerId, callback); return timerId; },
        clearTimeout(id) { timeouts.delete(id); },
        setInterval(callback) { timerId += 1; intervals.set(timerId, callback); return timerId; },
        clearInterval(id) { intervals.delete(id); },
        requestAnimationFrame(callback) { timerId += 1; timeouts.set(timerId, callback); return timerId; },
        cancelAnimationFrame(id) { timeouts.delete(id); },
        getComputedStyle() { return { display: 'block', visibility: 'visible' }; },
        MutationObserver: class {
            constructor(callback) { observerCallback = callback; }
            observe() {}
            disconnect() { observerCallback = null; }
        }
    };
    const runtime = await createThreadsRuntime({
        platform: fakePlatform(),
        captureSource: null,
        document,
        window,
        initialOptions: {}
    });
    assert.equal(await runtime.start(), true);
    let snapshot = runtime.testing.getPerformanceSnapshot();
    assert.equal(snapshot.fullRefreshes, 0);
    // Only the configurable background full scan is timed.
    assert.equal(snapshot.activeIntervalCount, 1);
    assert.equal(snapshot.observerActive, true);

    const pluginNode = {
        nodeType: 1,
        matches(selector) { return selector.includes('.tm-post-copy-tool-button'); }
    };
    observerCallback([{ type: 'childList', addedNodes: [pluginNode], removedNodes: [] }]);
    snapshot = runtime.testing.getPerformanceSnapshot();
    assert.equal(snapshot.observerCallbacks, 1);
    assert.equal(snapshot.fullRefreshes, 0);

    // Updates inside the open media dialog must not queue a page rescan.
    const modalChild = {
        nodeType: 1,
        matches() { return false; },
        closest(selector) { return selector.includes('#tm-post-media-modal') ? {} : null; }
    };
    const pendingBefore = timeouts.size;
    observerCallback([
        { type: 'childList', target: modalChild, addedNodes: [{ nodeType: 3, parentElement: modalChild }], removedNodes: [] },
        { type: 'attributes', target: modalChild, addedNodes: [], removedNodes: [] }
    ]);
    snapshot = runtime.testing.getPerformanceSnapshot();
    assert.equal(snapshot.observerCallbacks, 2);
    assert.equal(timeouts.size, pendingBefore);

    // Text and text-only elements (counters, tooltips, captions) cannot add posts,
    // controls or media, and a src change on a non-media element is irrelevant.
    const textOnlyNode = { nodeType: 1, matches() { return false; }, querySelector() { return null; } };
    const nonMediaTarget = { nodeType: 1, matches() { return false; }, closest() { return null; } };
    observerCallback([
        { type: 'childList', target: textOnlyNode, addedNodes: [{ nodeType: 3, parentElement: textOnlyNode }], removedNodes: [] },
        { type: 'childList', target: textOnlyNode, addedNodes: [textOnlyNode], removedNodes: [textOnlyNode] },
        { type: 'attributes', target: nonMediaTarget, addedNodes: [], removedNodes: [] }
    ]);
    assert.equal(timeouts.size, pendingBefore);

    const runQueuedRefresh = (mutations) => {
        const timersBefore = new Set(timeouts.keys());
        observerCallback(mutations);
        const queued = [...timeouts.keys()].filter((id) => !timersBefore.has(id));
        assert.equal(queued.length, 1, 'one coalesced refresh is queued');
        const callback = timeouts.get(queued[0]);
        timeouts.delete(queued[0]);
        callback();
    };
    const mediaTarget = {
        nodeType: 1,
        matches(selector) { return selector === 'img,video,source'; },
        closest() { return null; }
    };
    runQueuedRefresh([{ type: 'attributes', target: mediaTarget, addedNodes: [], removedNodes: [] }]);
    snapshot = runtime.testing.getPerformanceSnapshot();
    assert.equal(snapshot.observerCallbacks, 4);
    assert.equal(snapshot.fullRefreshes, 1);

    const pageNode = {
        nodeType: 1,
        matches() { return false; },
        querySelector(selector) { return selector.includes('svg') ? {} : null; }
    };
    runQueuedRefresh([{ type: 'childList', addedNodes: [pageNode], removedNodes: [] }]);
    snapshot = runtime.testing.getPerformanceSnapshot();
    assert.equal(snapshot.observerCallbacks, 5);
    assert.equal(snapshot.fullRefreshes, 2);

    // Timed scans pause while the media dialog is open and resume once it closes.
    const fakeModal = { dataset: { tmHidden: '0' } };
    const originalGetElementById = document.getElementById;
    document.getElementById = (id) => (id === 'tm-post-media-modal' ? fakeModal : null);
    for (const tick of intervals.values()) tick();
    snapshot = runtime.testing.getPerformanceSnapshot();
    assert.equal(snapshot.fullRefreshes, 2);
    assert.equal(snapshot.pausedPeriodicRefreshes, 1);
    fakeModal.dataset.tmHidden = '1';
    for (const tick of intervals.values()) tick();
    snapshot = runtime.testing.getPerformanceSnapshot();
    assert.equal(snapshot.fullRefreshes, 3);
    assert.equal(snapshot.pausedPeriodicRefreshes, 1);
    document.getElementById = originalGetElementById;

    // A hidden tab defers timed and mutation-driven refreshes, then catches up once visible.
    document.visibilityState = 'hidden';
    for (const tick of intervals.values()) tick();
    runQueuedRefresh([{ type: 'childList', addedNodes: [pageNode], removedNodes: [] }]);
    snapshot = runtime.testing.getPerformanceSnapshot();
    assert.equal(snapshot.fullRefreshes, 3);
    assert.equal(snapshot.hiddenDeferredRefreshes, 2);
    document.visibilityState = 'visible';
    const timersBeforeVisible = new Set(timeouts.keys());
    listeners.get('document:visibilitychange')();
    const catchUp = [...timeouts.keys()].filter((id) => !timersBeforeVisible.has(id));
    assert.equal(catchUp.length, 1);
    timeouts.get(catchUp[0])();
    timeouts.delete(catchUp[0]);
    snapshot = runtime.testing.getPerformanceSnapshot();
    assert.equal(snapshot.fullRefreshes, 4);
    assert.equal(snapshot.hiddenDeferredRefreshes, 2);
    listeners.get('document:visibilitychange')();
    assert.equal([...timeouts.keys()].filter((id) => !timersBeforeVisible.has(id)).length, 0,
        'a visible tab with nothing deferred does not queue another refresh');

    runtime.testing.extractVideoUrlsFromText(JSON.stringify({
        post: {
            code: 'POST_1',
            image_versions2: { candidates: [{ url: 'https://cdninstagram.com/photo.jpg' }] }
        }
    }));
    snapshot = runtime.testing.getPerformanceSnapshot();
    assert.equal(snapshot.networkPayloadParses, 1);
    assert.equal(snapshot.imageRouteCacheEntries, 1);

    globalThis.location.href = 'https://www.threads.com/@author/post/POST_2';
    runtime.testing.syncMediaRouteScope();
    snapshot = runtime.testing.getPerformanceSnapshot();
    assert.equal(snapshot.routeTransitions, 1);
    // Post-bound media survives SPA navigation; logged-in video is blob-only.
    assert.equal(snapshot.imageRouteCacheEntries, 1);

    await runtime.stop();
    snapshot = runtime.testing.getPerformanceSnapshot();
    assert.equal(snapshot.listenerCount, 0);
    assert.equal(snapshot.startupTimerCount, 0);
    assert.equal(snapshot.pendingTimeoutCount, 0);
    assert.equal(snapshot.animationFrameCount, 0);
    assert.equal(snapshot.activeIntervalCount, 0);
    assert.equal(snapshot.observerActive, false);
    assert.equal(intervals.size, 0);
});

test('userscript network hooks keep preloaded fetch and XHR captures across SPA navigation but not on sensitive routes', async (t) => {
    const originalLocation = globalThis.location;
    const routeA = 'https://www.threads.com/@author/post/POST_A';
    const routeB = 'https://www.threads.com/@author/post/POST_B';
    globalThis.location = { href: routeA };

    const routeListeners = new Map();
    const navigationListeners = new Map();
    const pendingFetches = [];
    const nativeFetch = () => new Promise((resolve) => pendingFetches.push(resolve));
    const nativePushState = function (_state, _unused, url) {
        globalThis.location.href = new URL(url, globalThis.location.href).href;
    };
    const nativeReplaceState = function (_state, _unused, url) {
        globalThis.location.href = new URL(url, globalThis.location.href).href;
    };

    class FakeXhr {
        constructor() {
            this.listeners = new Map();
            this.status = 200;
            this.responseType = '';
            this.responseText = '{}';
            this.responseURL = 'https://www.threads.com/api/graphql?operationName=BarcelonaFeedQuery';
        }
        open() {}
        send() {}
        setRequestHeader() {}
        addEventListener(type, handler) { this.listeners.set(type, handler); }
        removeEventListener(type, handler) {
            if (this.listeners.get(type) === handler) this.listeners.delete(type);
        }
        getResponseHeader(name) {
            return String(name).toLowerCase() === 'content-type' ? 'application/json' : null;
        }
        dispatch(type) {
            const handler = this.listeners.get(type);
            this.listeners.delete(type);
            handler?.call(this);
        }
    }

    const targetWindow = {
        fetch: nativeFetch,
        XMLHttpRequest: FakeXhr,
        history: {
            pushState: nativePushState,
            replaceState: nativeReplaceState
        },
        navigation: {
            addEventListener(type, handler) { navigationListeners.set(type, handler); },
            removeEventListener(type, handler) {
                if (navigationListeners.get(type) === handler) navigationListeners.delete(type);
            }
        },
        addEventListener(type, handler) { routeListeners.set(type, handler); },
        removeEventListener(type, handler) {
            if (routeListeners.get(type) === handler) routeListeners.delete(type);
        }
    };
    const runtime = await createThreadsRuntime({ platform: fakePlatform() });
    const uninstall = runtime.testing.installNetworkHooks(targetWindow);
    t.after(() => {
        uninstall();
        if (originalLocation === undefined) delete globalThis.location;
        else globalThis.location = originalLocation;
    });

    const requestUrl = 'https://www.threads.com/api/graphql?operationName=BarcelonaFeedQuery';
    const staleFetch = targetWindow.fetch(requestUrl);
    const staleXhr = new targetWindow.XMLHttpRequest();
    staleXhr.open('GET', requestUrl);
    staleXhr.send();

    targetWindow.history.pushState({}, '', routeB);
    targetWindow.history.pushState({}, '', routeA);
    assert.equal(globalThis.location.href, routeA);

    pendingFetches.shift()({
        status: 200,
        url: requestUrl,
        headers: { get: (name) => String(name).toLowerCase() === 'content-type' ? 'application/json' : null },
        clone() { return { body: null, text: async () => '{}' }; }
    });
    await staleFetch;
    staleXhr.dispatch('load');
    await new Promise((resolve) => setImmediate(resolve));
    // Threads preloads the destination query before the route commits.
    assert.equal(runtime.testing.getPerformanceSnapshot().networkPayloadParses, 2);

    const preCommitNavigationFetch = targetWindow.fetch(requestUrl);
    navigationListeners.get('navigate')?.({ destination: { url: `${routeA}#media` } });
    assert.equal(globalThis.location.href, routeA);
    pendingFetches.shift()({
        status: 200,
        url: requestUrl,
        headers: { get: (name) => String(name).toLowerCase() === 'content-type' ? 'application/json' : null },
        clone() { return { body: null, text: async () => '{}' }; }
    });
    await preCommitNavigationFetch;
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(runtime.testing.getPerformanceSnapshot().networkPayloadParses, 3);

    const sensitiveFetch = targetWindow.fetch(requestUrl);
    targetWindow.history.pushState({}, '', 'https://www.threads.com/settings/privacy');
    pendingFetches.shift()({
        status: 200,
        url: requestUrl,
        headers: { get: (name) => String(name).toLowerCase() === 'content-type' ? 'application/json' : null },
        clone() { return { body: null, text: async () => '{}' }; }
    });
    await sensitiveFetch;
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(runtime.testing.getPerformanceSnapshot().networkPayloadParses, 3);
    targetWindow.history.pushState({}, '', routeA);

    const currentFetch = targetWindow.fetch(requestUrl);
    pendingFetches.shift()({
        status: 200,
        url: requestUrl,
        headers: { get: (name) => String(name).toLowerCase() === 'content-type' ? 'application/json' : null },
        clone() { return { body: null, text: async () => '{}' }; }
    });
    await currentFetch;
    const currentXhr = new targetWindow.XMLHttpRequest();
    currentXhr.open('GET', requestUrl);
    currentXhr.send();
    currentXhr.dispatch('load');
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(runtime.testing.getPerformanceSnapshot().networkPayloadParses, 5);

    uninstall();
    assert.equal(targetWindow.fetch, nativeFetch);
    assert.equal(targetWindow.history.pushState, nativePushState);
    assert.equal(targetWindow.history.replaceState, nativeReplaceState);
    assert.equal(routeListeners.size, 0);
    assert.equal(navigationListeners.size, 0);
});

test('Chrome capture ingestion requires the current route generation before writing media state', async (t) => {
    const previousLocation = globalThis.location;
    globalThis.location = { href: 'https://www.threads.com/@author/post/POST_1' };
    t.after(() => {
        if (previousLocation === undefined) delete globalThis.location;
        else globalThis.location = previousLocation;
    });
    const document = {
        body: null,
        documentElement: {},
        addEventListener() {},
        removeEventListener() {},
        getElementById() { return null; },
        querySelectorAll() { return []; }
    };
    const window = {
        addEventListener() {},
        removeEventListener() {},
        setTimeout() { return 1; },
        setInterval() { return 1; },
        clearTimeout() {},
        clearInterval() {},
        cancelAnimationFrame() {},
        getComputedStyle() { return { display: 'block', visibility: 'visible' }; }
    };
    const runtime = await createThreadsRuntime({
        platform: fakePlatform(),
        captureSource: null,
        document,
        window,
        initialOptions: {}
    });
    assert.equal(await runtime.start(), true);
    const currentGeneration = '0123456789abcdef0123456789abcdef';
    const staleGeneration = '11111111111111111111111111111111';
    assert.equal(runtime.setCaptureRouteGeneration(currentGeneration), true);
    const records = [{
        type: 'video',
        url: 'https://video.cdninstagram.com/media.mp4',
        postId: 'POST_1'
    }];
    assert.equal(runtime.ingestCapturedMedia(records, globalThis.location.href, staleGeneration), false);
    assert.equal(runtime.testing.getPerformanceSnapshot().videoRouteCacheEntries, 0);
    assert.equal(runtime.ingestCapturedMedia(records, globalThis.location.href, currentGeneration), true);
    assert.equal(runtime.testing.getPerformanceSnapshot().videoRouteCacheEntries, 1);
    const exactStructuredRecords = Array.from({ length: MAX_STRUCTURED_RECORDS_PER_ROUTE }, (_, index) => ({
        type: 'video',
        url: `https://video.cdninstagram.com/media-${index}.mp4`,
        postId: 'POST_1'
    }));
    assert.equal(runtime.ingestCapturedMedia(
        exactStructuredRecords, globalThis.location.href, currentGeneration
    ), true);
    assert.equal(
        runtime.testing.getPerformanceSnapshot().structuredRouteRecordCount,
        MAX_STRUCTURED_RECORDS_PER_ROUTE
    );
    const overflowStructuredRecords = [...exactStructuredRecords, {
        type: 'video',
        url: 'https://video.cdninstagram.com/media-overflow.mp4',
        postId: 'POST_1'
    }];
    assert.equal(runtime.ingestCapturedMedia(
        overflowStructuredRecords, globalThis.location.href, currentGeneration
    ), true);
    assert.equal(
        runtime.testing.getPerformanceSnapshot().structuredRouteRecordCount,
        MAX_STRUCTURED_RECORDS_PER_ROUTE
    );
    // Over the limit, the oldest post goes as a whole: a post that lost its
    // first slots would name downloads after the wrong carousel positions.
    assert.equal(runtime.ingestCapturedMedia([1, 2, 3].map((index) => ({
        type: 'image',
        url: `https://scontent.cdninstagram.com/newer-${index}.jpg`,
        postId: 'POST_2'
    })), globalThis.location.href, currentGeneration), true);
    assert.equal(runtime.testing.getPerformanceSnapshot().structuredRouteCacheEntries, 1);
    assert.equal(runtime.testing.getPerformanceSnapshot().structuredRouteRecordCount, 3);
    await runtime.stop();
    assert.equal(runtime.ingestCapturedMedia(records, globalThis.location.href, currentGeneration), false);
});

test('clipboard feedback waits for completion and reports failures without a success toast', async (t) => {
    const previousLocation = globalThis.location;
    globalThis.location = { href: 'https://www.threads.com/@author/post/ABC' };
    t.after(() => {
        if (previousLocation === undefined) delete globalThis.location;
        else globalThis.location = previousLocation;
    });
    for (const outcome of ['success', 'reject', 'throw', 'false', 'missing', 'route-change']) {
        const notices = [];
        const toastNode = { set textContent(value) { notices.push(value); }, classList: { add() {} } };
        let settle;
        const pending = new Promise((resolve, reject) => { settle = outcome === 'reject' ? reject : resolve; });
        const platform = fakePlatform();
        platform.writeClipboard = outcome === 'throw' ? () => { throw new Error('denied'); } : () => pending;
        if (outcome === 'missing') delete platform.writeClipboard;
        const runtime = await createThreadsRuntime({
            platform, initialOptions: {}, message: key => key,
            document: { body: {}, getElementById: () => toastNode },
            window: { clearTimeout() {}, setTimeout() { return 1; } }
        });
        const token = runtime.testing.createUserActivationToken({ isTrusted: true, type: 'click' }, { isActive: true });
        const result = runtime.testing.copyText('test', token, 'postTextCopied');
        if (!['throw', 'missing'].includes(outcome)) assert.deepEqual(notices, [], outcome);
        if (outcome === 'route-change') globalThis.location.href += '?page=2';
        settle(outcome === 'false' ? false : undefined);
        assert.equal(await result, outcome === 'success', outcome);
        assert.deepEqual(notices, outcome === 'success' ? ['postTextCopied'] : outcome === 'route-change' ? [] : ['copyFailed'], outcome);
    }
});

test('on-demand post refetch fills the post-bound cache once per cooldown and rejects unsafe responses', async (t) => {
    const previousLocation = globalThis.location;
    globalThis.location = { href: 'https://www.threads.com/' };
    t.after(() => {
        if (previousLocation === undefined) delete globalThis.location;
        else globalThis.location = previousLocation;
    });
    const document = {
        body: null,
        documentElement: {},
        addEventListener() {},
        removeEventListener() {},
        getElementById() { return null; },
        querySelectorAll() { return []; }
    };
    const requests = [];
    let respond;
    const window = {
        addEventListener() {},
        removeEventListener() {},
        setTimeout() { return 1; },
        setInterval() { return 1; },
        clearTimeout() {},
        clearInterval() {},
        cancelAnimationFrame() {},
        getComputedStyle() { return { display: 'block', visibility: 'visible' }; },
        fetch(url, init) {
            requests.push({ url, init });
            return Promise.resolve(respond(url));
        }
    };
    const htmlResponse = (url, body, contentType = 'text/html; charset=utf-8') => ({
        ok: true,
        url,
        headers: { get: (name) => String(name).toLowerCase() === 'content-type' ? contentType : null },
        text: async () => body
    });
    const pageFor = (code) => '<html><script type="application/json">' + JSON.stringify({
        media: { code, video_versions: [{ url: `https://video.cdninstagram.com/${code}.mp4` }] }
    }) + '</script></html>';

    const runtime = await createThreadsRuntime({
        platform: fakePlatform(), captureSource: null, document, window, initialOptions: {}
    });
    assert.equal(await runtime.start(), true);
    const { refetchPostMedia, getPerformanceSnapshot } = runtime.testing;

    respond = (url) => htmlResponse(url, pageFor('POST_AAAA'));
    const first = refetchPostMedia({ author: 'author', postId: 'POST_AAAA' });
    const concurrent = refetchPostMedia({ author: 'author', postId: 'POST_AAAA' });
    assert.equal(await first, true);
    assert.equal(await concurrent, true);
    assert.equal(requests.length, 1);
    assert.equal(requests[0].url, 'https://www.threads.com/@author/post/POST_AAAA');
    assert.equal(requests[0].init.method, 'GET');
    assert.match(requests[0].init.headers.accept, /^text\/html/);
    assert.equal(getPerformanceSnapshot().videoRouteCacheEntries, 1);

    // Cooldown: an immediate second request for the same post stays local.
    assert.equal(await refetchPostMedia({ author: 'author', postId: 'POST_AAAA' }), false);
    assert.equal(requests.length, 1);

    // A redirect away from the post (for example to a login page) is ignored.
    respond = () => htmlResponse('https://www.threads.com/login', pageFor('POST_BBBB'));
    assert.equal(await refetchPostMedia({ author: 'author', postId: 'POST_BBBB' }), false);
    respond = (url) => htmlResponse(url, pageFor('POST_CCCC'), 'application/json');
    assert.equal(await refetchPostMedia({ author: 'author', postId: 'POST_CCCC' }), false);
    assert.equal(getPerformanceSnapshot().videoRouteCacheEntries, 1);

    // Invalid identities and sensitive routes never reach the network.
    const before = requests.length;
    assert.equal(await refetchPostMedia({ author: 'unknown', postId: 'unknown' }), false);
    globalThis.location.href = 'https://www.threads.com/settings/privacy';
    assert.equal(await refetchPostMedia({ author: 'author', postId: 'POST_DDDD' }), false);
    assert.equal(requests.length, before);

    await runtime.stop();
    globalThis.location.href = 'https://www.threads.com/';
    assert.equal(await refetchPostMedia({ author: 'author', postId: 'POST_EEEE' }), false);
    assert.equal(requests.length, before);
});

test('media in the fullscreen viewer dialog resolves to the post named by the viewer route', async (t) => {
    const previousLocation = globalThis.location;
    globalThis.location = { href: 'https://www.threads.com/@author/post/POST_VIEW1/media' };
    t.after(() => {
        if (previousLocation === undefined) delete globalThis.location;
        else globalThis.location = previousLocation;
    });
    const runtime = await createThreadsRuntime({ platform: fakePlatform() });
    const inViewer = {
        tagName: 'VIDEO',
        parentElement: null,
        closest(selector) { return selector.includes('[role="dialog"]') ? {} : null; },
        getBoundingClientRect() { return { left: 0, top: 0, width: 800, height: 450 }; }
    };
    const context = runtime.testing.findPostContext(inViewer);
    assert.equal(context.author, 'author');
    assert.equal(context.postId, 'POST_VIEW1');

    // Outside a dialog the viewer route grants nothing.
    const outsideViewer = { ...inViewer, closest() { return null; } };
    assert.equal(runtime.testing.findPostContext(outsideViewer).postId, 'unknown');

    // A dialog on any other route keeps the ordinary lookup.
    globalThis.location.href = 'https://www.threads.com/';
    assert.equal(runtime.testing.findPostContext(inViewer).postId, 'unknown');
});

test('multi-video posts resolve by poster overlap on the page and by slide order in the fullscreen viewer', async (t) => {
    const previousLocation = globalThis.location;
    globalThis.location = { href: 'https://www.threads.com/@author/post/POST_MULTI/media' };
    t.after(() => {
        if (previousLocation === undefined) delete globalThis.location;
        else globalThis.location = previousLocation;
    });
    const document = {
        body: null,
        documentElement: {},
        scripts: [],
        addEventListener() {},
        removeEventListener() {},
        getElementById() { return null; },
        querySelector() { return null; },
        querySelectorAll() { return []; }
    };
    const window = {
        addEventListener() {},
        removeEventListener() {},
        setTimeout() { return 1; },
        setInterval() { return 1; },
        clearTimeout() {},
        clearInterval() {},
        cancelAnimationFrame() {},
        getComputedStyle() { return { display: 'block', visibility: 'visible' }; }
    };
    const runtime = await createThreadsRuntime({
        platform: fakePlatform(), captureSource: null, document, window, initialOptions: {}
    });
    const image = (name) => `https://scontent.cdninstagram.com/v/t51.2885-15/${name}.jpg`;
    const videoUrl = (name) => `https://video.cdninstagram.com/o1/v/${name}.mp4`;
    runtime.testing.extractVideoUrlsFromText(JSON.stringify({
        code: 'POST_MULTI',
        carousel_media: [
            { image_versions2: { candidates: [{ url: image('photo-first') }] } },
            { image_versions2: { candidates: [{ url: image('poster-a') }] }, video_versions: [{ url: videoUrl('a') }] },
            { image_versions2: { candidates: [{ url: image('poster-b') }] }, video_versions: [{ url: videoUrl('b') }] },
            { image_versions2: { candidates: [{ url: image('photo-last') }] } }
        ]
    }));

    const rect = (left, width = 400, height = 700) => ({
        left, top: 0, right: left + width, bottom: height, width, height
    });
    const element = (tagName, left, extra = {}) => ({
        tagName,
        src: '',
        currentSrc: '',
        poster: '',
        parentElement: null,
        getAttribute() { return null; },
        querySelectorAll() { return []; },
        closest() { return null; },
        getBoundingClientRect() { return rect(left); },
        ...extra
    });
    const img = (name, left) => element('IMG', left, {
        src: image(name), currentSrc: image(name),
        getAttribute(attribute) { return attribute === 'src' ? image(name) : null; }
    });

    // Fullscreen viewer: every slide mounted in order, players without posters.
    const slides = [];
    const viewer = {
        parentElement: null,
        closest() { return null; },
        querySelectorAll() { return slides; }
    };
    const inViewer = (item) => Object.assign(item, {
        closest(selector) { return selector.includes('[role="dialog"]') ? viewer : null; }
    });
    const viewerVideoA = inViewer(element('VIDEO', 1500, { src: 'blob:https://www.threads.com/a' }));
    const viewerVideoB = inViewer(element('VIDEO', 3000, { src: 'blob:https://www.threads.com/b' }));
    slides.push(inViewer(img('photo-first', 0)), viewerVideoA, viewerVideoB, inViewer(img('photo-last', 4500)));
    assert.equal(runtime.testing.resolveVideoUrl(viewerVideoA), videoUrl('a'));
    assert.equal(runtime.testing.resolveVideoUrl(viewerVideoB), videoUrl('b'));

    // Any disagreement with the structured slots leaves the video unresolved.
    slides.pop();
    assert.equal(runtime.testing.resolveVideoUrl(viewerVideoA), null);
    slides.push(inViewer(img('some-other-photo', 4500)));
    assert.equal(runtime.testing.resolveVideoUrl(viewerVideoB), null);

    // Poster overlap: the slot's poster image sits underneath its player, as
    // in a page carousel. Slide order is unavailable here (no slides), so
    // only the poster can identify the slot.
    slides.length = 0;
    const posterB = inViewer(img('poster-b', 900));
    const slotB = {
        parentElement: null,
        querySelectorAll(selector) { return selector === 'img' ? [posterB] : []; }
    };
    const posterBackedVideo = inViewer(element('VIDEO', 900, {
        src: 'blob:https://www.threads.com/b', parentElement: slotB
    }));
    assert.equal(runtime.testing.resolveVideoUrl(posterBackedVideo), videoUrl('b'));
    const unrelatedPoster = inViewer(img('photo-first', 900));
    const unrelatedSlot = {
        parentElement: null,
        querySelectorAll(selector) { return selector === 'img' ? [unrelatedPoster] : []; }
    };
    assert.equal(runtime.testing.resolveVideoUrl(inViewer(element('VIDEO', 900, {
        src: 'blob:https://www.threads.com/x', parentElement: unrelatedSlot
    }))), null);

    // Threads may mount the poster many wrappers away from its player, past
    // wrappers whose only image is another slide beside the player.
    const wrapperChain = (video, levels) => {
        let child = video;
        return levels.map(({ images = [], boundary = false }) => {
            const wrapper = {
                parentElement: null,
                matches(selector) { return boundary && selector.includes('[data-pressable-container]'); },
                querySelectorAll(selector) { return selector === 'img' ? images : []; }
            };
            child.parentElement = wrapper;
            child = wrapper;
            return wrapper;
        });
    };
    const besidePhoto = inViewer(img('photo-first', 0));
    const deepVideo = inViewer(element('VIDEO', 900, { src: 'blob:https://www.threads.com/deep' }));
    wrapperChain(deepVideo, [
        {}, {}, { images: [besidePhoto] }, {}, {}, {}, {}, {},
        { images: [besidePhoto, inViewer(img('poster-b', 900))] }
    ]);
    assert.equal(runtime.testing.resolveVideoUrl(deepVideo), videoUrl('b'));

    // The search stops at the player's own post: a covering image outside
    // it belongs to something else.
    const fencedVideo = inViewer(element('VIDEO', 900, { src: 'blob:https://www.threads.com/fenced' }));
    wrapperChain(fencedVideo, [
        {}, { boundary: true }, { images: [inViewer(img('poster-b', 900))] }
    ]);
    assert.equal(runtime.testing.resolveVideoUrl(fencedVideo), null);
});

test('downloads are named by carousel position, and by the download counter only when it is unknown', async (t) => {
    const previousLocation = globalThis.location;
    globalThis.location = { href: 'https://www.threads.com/@author/post/POST_SLOTS' };
    t.after(() => {
        if (previousLocation === undefined) delete globalThis.location;
        else globalThis.location = previousLocation;
    });
    const names = [];
    const platform = {
        ...fakePlatform(),
        downloadMedia(details) {
            names.push(details.name);
            queueMicrotask(() => details.onload());
            return { abort() {} };
        }
    };
    const document = {
        body: null,
        documentElement: {},
        scripts: [],
        addEventListener() {},
        removeEventListener() {},
        getElementById() { return null; },
        querySelector() { return null; },
        querySelectorAll() { return []; }
    };
    const window = {
        addEventListener() {},
        removeEventListener() {},
        setTimeout() { return 1; },
        setInterval() { return 1; },
        clearTimeout() {},
        clearInterval() {},
        cancelAnimationFrame() {},
        getComputedStyle() { return { display: 'block', visibility: 'visible' }; }
    };
    const runtime = await createThreadsRuntime({ platform, captureSource: null, document, window, initialOptions: {} });
    // The API names a regional host; the page shows the same asset from the
    // generic CDN at another size.
    const asset = (id) => `/v/t51.2885-15/${id}_18000000000000000_${id}00_n.jpg`;
    const apiImage = (id) => `https://scontent-tpe1-1.cdninstagram.com${asset(id)}?stp=dst-jpg_e35_tt6`;
    const pageImage = (id) => `https://scontent.cdninstagram.com${asset(id)}?stp=dst-jpg_s640x640`;
    const video = 'https://video.cdninstagram.com/o1/v/clip.mp4';
    runtime.testing.extractVideoUrlsFromText(JSON.stringify({
        code: 'POST_SLOTS',
        carousel_media: [
            { image_versions2: { candidates: [{ url: apiImage(101) }] } },
            { image_versions2: { candidates: [{ url: apiImage(102) }] } },
            { image_versions2: { candidates: [{ url: apiImage(103) }] }, video_versions: [{ url: video }] },
            { image_versions2: { candidates: [{ url: apiImage(101) }] } },
            { image_versions2: { candidates: [{ url: apiImage(105) }] } }
        ]
    }));
    const postInfo = (postId) => ({
        author: 'author', postId,
        postUrl: `https://www.threads.com/@author/post/${postId}`,
        createdAt: new Date('2026-12-06T01:02:03Z')
    });
    const download = (item) => runtime.testing.downloadItem(
        { postInfo: postInfo('POST_SLOTS'), ...item },
        runtime.testing.createUserActivationToken({ isTrusted: true, type: 'click', detail: 1 }, { isActive: true })
    );
    const prefix = 'author_20261206-010203Z_POST_SLOTS_';

    // A hover download looks its media up among the post's slots.
    assert.equal(await download({ type: 'image', url: pageImage(105) }), true);
    assert.equal(await download({ type: 'video', url: video }), true);
    assert.equal(await download({ type: 'image', url: pageImage(102) }), true);
    // The picker already knows each slot's position, repeats included.
    assert.equal(await download({ type: 'image', url: apiImage(101), slotPosition: 4 }), true);
    assert.deepEqual(names, [`${prefix}photo_05.jpg`, `${prefix}video_03.mp4`, `${prefix}photo_02.jpg`, `${prefix}photo_04.jpg`]);

    // Media in two slots and media no slot holds keep the per-post download
    // counter, counting on after the last slot so no position is repeated.
    // Posts without structured data count from one.
    names.length = 0;
    assert.equal(await download({ type: 'image', url: pageImage(101) }), true);
    assert.equal(await download({ type: 'image', url: pageImage(999) }), true);
    assert.equal(await runtime.testing.downloadItem(
        { type: 'image', url: pageImage(102), postInfo: postInfo('POST_OTHER') },
        runtime.testing.createUserActivationToken({ isTrusted: true, type: 'click', detail: 1 }, { isActive: true })
    ), true);
    assert.deepEqual(names, [
        `${prefix}photo_06.jpg`,
        `${prefix}photo_07.jpg`,
        'author_20261206-010203Z_POST_OTHER_photo_01.jpg'
    ]);
});

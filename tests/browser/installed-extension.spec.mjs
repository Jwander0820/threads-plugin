import { test, expect, acceptDisclosure } from './extension-fixtures.mjs';
import { MIXED_PATH, REPLY_PATH, NEXT_PATH, EMPTY_PATH, UNRESOLVED_PATH, JAPANESE_PATH, JAPANESE_TEXT, MUSIC_PATH, MUSIC_TEXT, ORIGIN, REPLY_TEXT, GHOST_PATH, GHOST_TEXT, FRIEND_PATH, FRIEND_TEXT, FEED_PATH, QUOTE_PATH, CAPTION_PATH, CAPTION_TEXT, SHARE_PATH, ACTIVITY_PATH, ACTIVITY_REPLY_TEXT } from './threads-fixture.mjs';
import { THREADS_REPLY_GLYPH, THREADS_LIKE_GLYPH, THREADS_REPOST_GLYPH, THREADS_BOOKMARK_GLYPH, COUNTDOWN_GLYPH, ROUNDED_THREADS_SHARE_GLYPH, THREADS_REPLIED_GLYPH } from '../fixtures/threads-native-share-glyph.mjs';

const modalSelector = '#tm-post-media-modal';

const featureControls = [
    { option: 'enableCopyOriginalLink', id: 'enable-copy-original-link', tool: '.tm-post-link-tool-button' },
    { option: 'enableCopyPostText', id: 'enable-copy-post-text', tool: '.tm-post-copy-tool-button' },
    { option: 'enableBatchMediaDownload', id: 'enable-batch-media-download', tool: '.tm-post-media-tool-button' },
    { option: 'enablePerMediaDownload', id: 'enable-per-media-download', tool: '.tm-target-download-button' }
];

async function saveFeatureSettings(optionsPage, extensionWorker, enabled) {
    for (const [index, feature] of featureControls.entries()) {
        // Each change saves itself; there is no Save button.
        await optionsPage.locator(`#${feature.id}`).setChecked(enabled[index]);
    }
    await expect.poll(() => extensionWorker.evaluate(async (names) => {
        const { options } = await chrome.storage.local.get('options');
        return names.map(name => options?.[name]);
    }, featureControls.map(feature => feature.option))).toEqual(enabled);
}

async function expectFeatureTools(page, enabled) {
    // Moving away before hovering ensures a real pointer event after every hot update.
    await page.locator('nav').hover();
    await page.locator('article img').first().hover();
    for (const [index, feature] of featureControls.entries()) {
        await expect(page.locator(feature.tool), feature.option).toHaveCount(enabled[index] ? 1 : 0);
    }
    // Right after an SPA navigation a single hover can land before the plugin has
    // picked up the new post. A real pointer keeps moving, so hover again until the
    // button shows; it still fails if the button never appears.
    if (enabled[3]) {
        await expect(async () => {
            await page.locator('nav').hover();
            await page.locator('article img').first().hover();
            await expect(page.locator('.tm-target-download-button')).toBeVisible({ timeout: 1000 });
        }).toPass({ timeout: 8000 });
    }
}

test('real extension merges a mixed carousel in order and preserves selection and keyboard focus', async ({ page, extensionWorker }, testInfo) => {
    const manifest = await extensionWorker.evaluate(() => chrome.runtime.getManifest());
    expect(manifest.manifest_version).toBe(3);
    expect(manifest.content_scripts[0].js).toContain('content.js');
    await acceptDisclosure(page, MIXED_PATH);
    const tool = page.locator('.tm-post-media-tool-button');
    await tool.click();
    const modal = page.locator(modalSelector);
    const rows = modal.locator('.tm-item');
    await expect(rows).toHaveCount(3);
    await expect(rows.nth(0)).toContainText('Photo 1');
    await expect(rows.nth(1)).toContainText('Video 2');
    await expect(rows.nth(2)).toContainText('Photo 3');
    await expect(rows.nth(0).locator('img')).toHaveAttribute('src', /mixed-first\.jpg/);
    await expect(rows.nth(1).locator('.tm-video-thumbnail img')).toHaveAttribute('src', /mixed-poster\.jpg/);
    await expect(rows.nth(2).locator('img')).toHaveAttribute('src', /mixed-last\.jpg/);
    await expect(modal.locator('[data-action="retry-failed"]')).toBeDisabled();
    await expect(modal.locator('.tm-batch-summary')).toBeEmpty();
    await expect(modal.locator('.tm-close')).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(rows.nth(2).locator('.tm-open')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(modal.locator('.tm-close')).toBeFocused();
    const selectAll = modal.locator('[data-action="select-all"]');
    await selectAll.check();
    await rows.nth(1).locator('input[type="checkbox"]').uncheck();
    await expect(selectAll).toHaveJSProperty('indeterminate', true);
    await expect(rows.nth(0).locator('input')).toBeChecked();
    await expect(rows.nth(2).locator('input')).toBeChecked();
    await testInfo.attach('media-dialog', {
        body: await modal.screenshot({ path: testInfo.outputPath('media-dialog.png') }),
        contentType: 'image/png'
    });
    await page.keyboard.press('Escape');
    await expect(modal).toBeHidden();
    await expect(tool).toBeFocused();
});

test('reply detail tools copy only the addressed reply and exclude parent media', async ({ page }) => {
    await acceptDisclosure(page, REPLY_PATH);
    await expect(page.locator('#parent-post .tm-post-media-tool-button')).toHaveCount(0);
    const reply = page.locator('#reply-post');
    await expect(reply.locator('.tm-post-media-tool-button')).toHaveCount(1);
    expect((await reply.locator('.tm-post-media-tool-button').boundingBox()).y).toBeGreaterThan(page.viewportSize().height);
    await reply.locator('.tm-post-copy-tool-button').click();
    // Windows native clipboard stores line endings as CRLF.
    await expect.poll(async () => (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n')).toBe(REPLY_TEXT);
    await reply.locator('.tm-post-link-tool-button').click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(`${ORIGIN}${REPLY_PATH}`);
    await reply.locator('.tm-post-media-tool-button').click();
    await expect(page.locator(`${modalSelector} .tm-item`)).toHaveCount(1);
    await expect(page.locator(`${modalSelector} .tm-item img`)).toHaveAttribute('src', /reply-only\.jpg/);
    await expect(page.locator(`${modalSelector} .tm-modal-subtitle`)).toContainText('REPLY456');
});

test('a post quoting another post with media lists only its own carousel', async ({ page }) => {
    await acceptDisclosure(page, QUOTE_PATH);
    const quoting = page.locator('#quoting-post');
    const tool = quoting.locator('.tm-post-media-tool-button');
    await expect(tool).toHaveCount(1);
    await expect(page.locator('#quoted-post .tm-post-media-tool-button')).toHaveCount(0);
    await tool.click();
    await expect(page.locator(`${modalSelector} .tm-item`)).toHaveCount(2);
    const sources = await page.locator(`${modalSelector} .tm-item img`).evaluateAll((images) => images.map((image) => image.getAttribute('src')));
    expect(sources[0]).toMatch(/quoting-first\.jpg/);
    expect(sources[1]).toMatch(/quoting-second\.jpg/);
    await expect(page.locator(`${modalSelector} .tm-modal-subtitle`)).toContainText('QUOTE123');
    await page.keyboard.press('Escape');
    await page.locator('#quoting-post > .native-actions .tm-post-copy-tool-button').click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('Quoting post with its own carousel.');
    await page.locator('#quoted-post .tm-post-copy-tool-button').click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('Quoted post text.');
});

test('the share sheet clean link stays until the sheet really closes', async ({ page }) => {
    await acceptDisclosure(page, SHARE_PATH);
    await page.locator('#share-post .native-actions button[aria-label="Share"]').click();
    const cleanItem = page.locator('#share-sheet .tm-clean-link-menu-item[role="button"]');
    await expect(cleanItem).toBeVisible();
    // Press on the backdrop and drag onto the sheet: the sheet stays open,
    // and so does the clean link.
    await page.mouse.move(80, 600);
    await page.mouse.down();
    await expect(cleanItem).toBeVisible();
    await page.mouse.move(300, 280, { steps: 5 });
    await page.mouse.up();
    await expect(page.locator('#share-sheet')).toBeVisible();
    await expect(cleanItem).toBeVisible();
    await cleanItem.click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(`${ORIGIN}${SHARE_PATH}`);

    // A completed click on the backdrop closes the sheet; the clean link goes with it.
    await page.locator('#share-post .native-actions button[aria-label="Share"]').click();
    await expect(cleanItem).toBeVisible();
    await page.mouse.move(80, 600);
    await page.mouse.down();
    await expect(cleanItem).toBeVisible();
    await page.mouse.up();
    await expect(page.locator('#share-sheet')).toHaveCount(0);
    await expect(page.locator('.tm-clean-link-menu-item')).toHaveCount(0);
});

test('copy uses the caption as written when the page shows the same text', async ({ page }) => {
    await acceptDisclosure(page, CAPTION_PATH);
    await page.locator('#caption-post .tm-post-copy-tool-button').click();
    // Windows native clipboard stores line endings as CRLF.
    await expect.poll(async () => (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n')).toBe(CAPTION_TEXT);
});

test('Japanese native rounded share icon supports unique copy, link and media tools', async ({ page }) => {
    await acceptDisclosure(page, JAPANESE_PATH);
    await expect(page.getByRole('button', { name: 'シェアする', exact: true })).toBeVisible();
    const post = page.locator('#japanese-post');
    for (const tool of ['.tm-post-copy-tool-button', '.tm-post-link-tool-button', '.tm-post-media-tool-button']) {
        await expect(post.locator(tool)).toHaveCount(1);
    }
    await post.locator('.tm-post-copy-tool-button').click();
    await expect.poll(async () => (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n')).toBe(JAPANESE_TEXT);
    await post.locator('.tm-post-link-tool-button').click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(`${ORIGIN}${JAPANESE_PATH}`);
    await post.locator('.tm-post-media-tool-button').click();
    await expect(page.locator(`${modalSelector} .tm-item`)).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(post.locator('.tm-post-copy-tool-button')).toHaveCount(1);
});

test('copy excludes scrolled music attachment lyrics and mixed ancestors in every supported page language', async ({ page }) => {
    await acceptDisclosure(page, MUSIC_PATH);
    const post = page.locator('#music-post');
    const control = post.locator('.music-control');
    const firstLyric = post.locator('.music-lyrics [dir="auto"]').first();
    expect((await firstLyric.boundingBox()).y).toBeLessThan((await control.boundingBox()).y);
    for (const [lang, label] of [
        ['zh-Hant', '播放音樂'], ['zh-Hant', '暫停音樂'],
        ['zh-Hant', '開啟音樂'], ['zh-Hant', '將音樂靜音'],
        ['en', 'Play music'], ['en', 'Pause music'],
        ['ja', '音楽を再生'], ['ja', '音楽を一時停止']
    ]) {
        await page.evaluate(({ lang, label }) => {
            document.documentElement.lang = lang;
            document.querySelector('.music-control').setAttribute('aria-label', label);
        }, { lang, label });
        for (const ancestorHasDir of [false, true]) {
            await post.locator('.music-post-content').evaluate((node, enabled) => {
                if (enabled) node.setAttribute('dir', 'auto');
                else node.removeAttribute('dir');
            }, ancestorHasDir);
            await page.evaluate(() => navigator.clipboard.writeText('copy-music-sentinel'));
            await expect(post.locator('.tm-post-copy-tool-button')).toHaveCount(1);
            await post.locator('.tm-post-copy-tool-button').click();
            await expect.poll(async () => (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n')).toBe(MUSIC_TEXT);
        }
    }
});

test('a shared music wrapper retains direct caption text and inline author markup', async ({ page }) => {
    await acceptDisclosure(page, MUSIC_PATH);
    const post = page.locator('#music-post');
    for (const inlineMarkup of [false, true]) {
        await post.locator('.music-post-content').evaluate((node, { text, inlineMarkup }) => {
            const card = node.querySelector('.music-card');
            node.setAttribute('dir', 'auto');
            node.style.whiteSpace = 'pre-wrap';
            const captionNodes = [];
            if (inlineMarkup) {
                const [before, after] = text.split('Play music');
                const link = document.createElement('a');
                link.href = 'https://example.com/artist';
                link.textContent = 'Play music';
                captionNodes.push(document.createTextNode(before), link, document.createTextNode(after));
            } else {
                captionNodes.push(document.createTextNode(text));
            }
            node.replaceChildren(...captionNodes, card);
        }, { text: MUSIC_TEXT, inlineMarkup });
        await page.evaluate(() => navigator.clipboard.writeText('direct-caption-sentinel'));
        await post.locator('.tm-post-copy-tool-button').click();
        await expect.poll(async () => (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n')).toBe(MUSIC_TEXT);
    }
});

test('copy preserves body words and fractions while removing actual translation controls', async ({ page }) => {
    await acceptDisclosure(page, MIXED_PATH);
    const body = '我最喜歡的工作是翻譯\n今年目標完成比例\n3/4';
    await page.locator('#mixed-post p[dir="auto"]').evaluate((element, text) => {
        element.textContent = text;
        const translate = document.createElement('button');
        translate.type = 'button';
        translate.textContent = '翻譯';
        // Threads can place its control inline with the last body line.
        element.append(' ', translate);
    }, body);
    await page.locator('#mixed-post .tm-post-copy-tool-button').click();
    await expect.poll(async () => (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n')).toBe(body);
    await page.locator('#mixed-post p[dir="auto"] button').evaluate((element) => element.remove());
    await page.locator('#mixed-post .tm-post-copy-tool-button').click();
    await expect.poll(async () => (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n')).toBe(body);
});

test('copy excludes colored author badges in the header while preserving identical body text', async ({ page }) => {
    await acceptDisclosure(page, REPLY_PATH);
    const post = page.locator('#reply-post');
    const body = '作者\n不過真的好讚哦~~\n下午再聽一次\nAuthor\n我最喜歡的工作是翻譯\n3/4';
    await post.locator('p[dir="auto"]').evaluate((element, text) => { element.textContent = text; }, body);
    await post.locator('header').evaluate(header => {
        Object.assign(header.style, { display: 'flex', alignItems: 'center', gap: '8px' });
        header.querySelector('time').style.color = 'rgb(153, 153, 153)';
        // Live Threads: timestamp and colored badge share a compact header;
        // the badge has three wrappers and a separately selected dir=auto span.
        const group = document.createElement('div');
        group.dataset.authorBadge = '1';
        group.innerHTML = '<div><div><span dir="auto">作者</span></div></div>';
        Object.assign(group.style, { display: 'flex', alignItems: 'center' });
        Object.assign(group.firstElementChild.firstElementChild.style, {
            display: 'flex', alignItems: 'center', padding: '3px 6px',
            borderRadius: '12px', backgroundColor: 'rgb(231, 243, 255)'
        });
        Object.assign(group.querySelector('span').style, {
            display: 'block', color: 'rgb(0, 149, 246)', fontSize: '12px', lineHeight: '1.4'
        });
        header.append(group);
    });
    const expectCopy = async expected => {
        await page.evaluate(() => navigator.clipboard.writeText('author-badge-sentinel'));
        await post.locator('.tm-post-copy-tool-button').click();
        await expect.poll(async () => (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n')).toBe(expected);
    };
    for (const label of ['作者', 'Author', '投稿者', 'Auteur']) {
        await post.locator('[data-author-badge] span').evaluate((element, text) => { element.textContent = text; }, label);
        await post.locator('p').evaluate(element => { element.textContent = '不過真的好讚哦~~\n下午再聽一次'; });
        await expectCopy('不過真的好讚哦~~\n下午再聽一次');
        await post.locator('p').evaluate((element, text) => { element.textContent = text; }, body);
        await expectCopy(body);
    }
    // Fallback candidates include every div/span, so badge wrappers must not
    // reintroduce the label when the post has no dir=auto text candidates.
    await post.locator('[dir="auto"]').evaluateAll(elements => elements.forEach(element => element.removeAttribute('dir')));
    await expectCopy(body);
    // A similarly styled word below the header is still legitimate body text.
    await post.locator('[data-author-badge]').evaluate(element => {
        element.querySelector('span').textContent = '正文標籤';
        element.closest('article').querySelector('p').append(element);
    });
    await expectCopy(`${body}\n正文標籤`);
    await post.locator('.tm-post-link-tool-button').click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(`${ORIGIN}${REPLY_PATH}`);
});

test('long post and reply copy exclude the split static page badge while preserving body fractions', async ({ page }) => {
    test.setTimeout(120000);
    await acceptDisclosure(page, MIXED_PATH);
    for (const fixture of [
        { path: MIXED_PATH, root: '#mixed-post', current: 1, total: 2, title: '主貼文' },
        { path: REPLY_PATH, root: '#reply-post', current: 2, total: 2, title: '回覆' },
        { path: MIXED_PATH, root: '#mixed-post', current: 1, total: 3, title: '主貼文' },
        { path: MIXED_PATH, root: '#mixed-post', current: 1, total: 14, title: '主貼文' },
        { path: REPLY_PATH, root: '#reply-post', current: 14, total: 14, title: '續篇' },
        { path: MIXED_PATH, root: '#mixed-post', current: 1, total: 20, title: '主貼文' },
        { path: REPLY_PATH, root: '#reply-post', current: 10, total: 20, title: '續篇' },
        { path: REPLY_PATH, root: '#reply-post', current: 20, total: 20, title: '續篇' },
        { path: MIXED_PATH, root: '#mixed-post', current: 1, total: 31, title: '主貼文' },
        { path: REPLY_PATH, root: '#reply-post', current: 15, total: 31, title: '續篇' },
        { path: REPLY_PATH, root: '#reply-post', current: 31, total: 31, title: '續篇' }
    ]) {
        await test.step(`${fixture.title} ${fixture.current}/${fixture.total}`, async () => {
            // Each case needs the original body element, which the previous case replaced.
            await page.goto(`${ORIGIN}${fixture.path}`);
            const body = [
                `${fixture.title}第一段：保留完整正文。`,
                ...Array.from({ length: 12 }, (_, index) => `長篇第 ${index + 1} 段：保留原有段落與換行。`),
                '我最喜歡的工作是翻譯',
                '今年目標完成比例',
                '3/4',
                '分行分數也屬於正文',
                '3',
                '/',
                '4'
            ].join('\n');
            const post = page.locator(fixture.root);
            const expectCopiedBody = async (expected) => {
                // Equal body text across UI variants must still require a new clipboard write.
                await page.evaluate(() => navigator.clipboard.writeText('clipboard fixture reset'));
                await post.locator('.tm-post-copy-tool-button').click();
                await expect.poll(async () => (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n')).toBe(expected);
            };
            await post.locator('p[dir="auto"]').evaluate((element, { body, current, total }) => {
                // The live long-text badge has no media dependency or absolute positioning.
                element.closest('article').querySelectorAll('.carousel, img, video').forEach(node => node.remove());
                const parent = document.createElement('div');
                parent.style.position = 'relative';
                const text = document.createElement('span');
                text.dir = 'auto';
                text.dataset.fixtureLongBody = '1';
                Object.assign(text.style, { display: 'block', whiteSpace: 'pre-wrap' });
                text.textContent = body;
                const wrapper = document.createElement('div');
                wrapper.dataset.fixturePageBadge = '1';
                wrapper.style.display = 'inline-block';
                const badge = document.createElement('div');
                Object.assign(badge.style, {
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    backgroundColor: 'rgb(30, 30, 30)', color: 'white', borderRadius: '12px',
                    width: 'max-content', height: '23.8px', padding: '0 6px', position: 'static', fontSize: '12px'
                });
                const pageNumber = document.createElement('span');
                pageNumber.textContent = String(current);
                const slashContainer = document.createElement('div');
                const slash = document.createElement('span');
                slash.textContent = '/';
                slashContainer.appendChild(slash);
                const totalNumber = document.createElement('span');
                totalNumber.textContent = String(total);
                badge.append(pageNumber, slashContainer, totalNumber);
                wrapper.appendChild(badge);
                text.appendChild(wrapper);
                parent.appendChild(text);
                element.replaceWith(parent);
            }, { body, current: fixture.current, total: fixture.total });
            await expect(post.locator('[data-fixture-page-badge] > div')).toHaveCSS('position', 'static');
            await expect(post.locator('[data-fixture-page-badge]')).toHaveCSS('display', 'inline-block');
            await expect(post.locator('[data-fixture-page-badge]')).toHaveText(`${fixture.current}/${fixture.total}`);
            await expect(post.locator('.tm-post-copy-tool-button')).toHaveCount(1);
            await expectCopiedBody(body);

            for (const label of ['翻譯', 'Translate', '翻訳']) {
                await post.locator('[data-fixture-long-body]').evaluate((element, label) => {
                    const button = document.createElement('button');
                    button.dataset.fixtureTranslation = '1';
                    button.textContent = label;
                    Object.assign(button.style, { display: 'block', height: '24px' });
                    element.appendChild(button);
                }, label);
                await expectCopiedBody(body);
                await post.locator('[data-fixture-translation]').evaluate(element => element.remove());
            }

            for (const label of ['翻譯', 'Translate', '翻訳']) {
                await test.step(`inline translation before badge: ${label}`, async () => {
                    await post.locator('[data-fixture-long-body]').evaluate((element, label) => {
                        // Match live Threads: body -> inline wrapper/button/span -> NBSP -> page badge.
                        const wrapper = document.createElement('div');
                        wrapper.dataset.fixtureInlineTranslation = '1';
                        wrapper.style.display = 'inline-block';
                        const control = document.createElement('div');
                        control.setAttribute('role', 'button');
                        control.tabIndex = 0;
                        control.style.display = 'inline-flex';
                        const text = document.createElement('span');
                        text.textContent = label;
                        control.appendChild(text);
                        wrapper.appendChild(control);
                        const badge = element.querySelector('[data-fixture-page-badge]');
                        element.insertBefore(wrapper, badge);
                        element.insertBefore(document.createTextNode('\u00a0'), badge);
                    }, label);
                    const wrapper = post.locator('[data-fixture-inline-translation]');
                    await expect(wrapper).toHaveCSS('display', 'inline-block');
                    await expect(wrapper.locator('[role="button"][tabindex="0"]')).toHaveCSS('display', 'inline-flex');
                    await expect(wrapper.locator('[role="button"] > span')).toHaveText(label);
                    expect(await wrapper.evaluate(element => element.nextSibling.textContent)).toBe('\u00a0');
                    const bottomGap = await wrapper.locator('[role="button"]').evaluate((control) => Math.abs(
                        control.getBoundingClientRect().bottom -
                        control.closest('[data-fixture-long-body]').getBoundingClientRect().bottom
                    ));
                    expect(bottomGap, 'Translation control remains at the body bottom beside the badge').toBeLessThanOrEqual(6);
                    await expectCopiedBody(body);
                    await wrapper.evaluate((element) => {
                        element.nextSibling.remove();
                        element.remove();
                    });
                    await expectCopiedBody(body);
                });
            }

            await post.locator('[data-fixture-page-badge]').evaluate(element => element.remove());
            await expectCopiedBody(body);

            // Identical fraction text at the body end remains content when no UI badge exists.
            const bodyWithoutUi = `${body}\n${fixture.current}/${fixture.total}`;
            await post.locator('[data-fixture-long-body]').evaluate((element, text) => { element.textContent = text; }, bodyWithoutUi);
            await expectCopiedBody(bodyWithoutUi);
        });
    }
});

test('options stay locked during delayed real storage reads and preserve the stored settings', async ({ context, extensionWorker }) => {
    const initialOptions = {
        enableCopyOriginalLink: true, enableCopyPostText: true,
        enableBatchMediaDownload: false, enablePerMediaDownload: true,
        hoverScanIntervalMs: 220, layoutRefreshIntervalMs: 350, backgroundScanIntervalMs: 8000,
        ignoreHorizontalOnlyScroll: true, languagePreference: 'en'
    };
    await extensionWorker.evaluate(async (options) => chrome.storage.local.set({ options }), initialOptions);
    const settings = await context.newPage();
    await settings.addInitScript(() => {
        const originalGet = chrome.storage.local.get.bind(chrome.storage.local);
        const ready = new Promise((resolve) => { globalThis.releaseSettingsRead = resolve; });
        // Delay only; all returned data still comes from Chrome's actual storage.
        chrome.storage.local.get = async (...args) => { await ready; return originalGet(...args); };
    });
    const extensionId = new URL(extensionWorker.url()).host;
    await settings.goto(`chrome-extension://${extensionId}/options.html`);
    await expect(settings.locator('#reset-options')).toBeDisabled();
    await expect(settings.locator('#enable-copy-post-text')).toBeDisabled();
    await expect(settings.locator('#enable-page-processing')).toBeDisabled();
    await settings.evaluate(() => document.getElementById('options-form').dispatchEvent(new Event('submit', { cancelable: true })));
    expect(await extensionWorker.evaluate(async () => (await chrome.storage.local.get('options')).options)).toEqual(initialOptions);
    await settings.evaluate(() => globalThis.releaseSettingsRead());
    await expect(settings.locator('#reset-options')).toBeEnabled();
    await expect(settings.locator('#hover-scan-interval')).toHaveValue('220');
    await expect(settings.locator('#enable-batch-media-download')).not.toBeChecked();
    await settings.locator('#enable-copy-post-text').uncheck();
    await expect.poll(() => extensionWorker.evaluate(async () => (await chrome.storage.local.get('options')).options.enableCopyPostText)).toBe(false);
    expect(await extensionWorker.evaluate(async () => (await chrome.storage.local.get('options')).options.hoverScanIntervalMs)).toBe(220);
});

test('SPA transitions clear stale media, stop on sensitive routes, and resume with one tool per action', async ({ page }) => {
    await acceptDisclosure(page, MIXED_PATH);
    await page.locator('.tm-post-media-tool-button').click();
    await expect(page.locator(`${modalSelector} .tm-item`)).toHaveCount(3);
    await page.keyboard.press('Escape');
    await page.locator('#go-sensitive').click();
    await expect(page).toHaveURL(`${ORIGIN}/settings/privacy`);
    await expect(page.locator('.tm-post-media-tool-button, .tm-post-copy-tool-button, .tm-post-link-tool-button, #tm-target-downloader-style')).toHaveCount(0);
    await expect(page.locator(modalSelector)).toHaveCount(0);
    await page.locator('#go-next').click();
    await expect(page).toHaveURL(`${ORIGIN}${NEXT_PATH}`);
    await expect(page.locator('.tm-post-media-tool-button')).toHaveCount(1);
    await page.locator('.tm-post-media-tool-button').click();
    await expect(page.locator(`${modalSelector} .tm-item`)).toHaveCount(1);
    await expect(page.locator(`${modalSelector} .tm-item img`)).toHaveAttribute('src', /next-only\.jpg/);
    await page.keyboard.press('Escape');
    await page.locator('#go-mixed').click();
    await expect(page.locator('.tm-post-media-tool-button')).toHaveCount(1);
    await expect(page.locator('.tm-post-copy-tool-button')).toHaveCount(1);
    await expect(page.locator('.tm-post-link-tool-button')).toHaveCount(1);
    await page.locator('.tm-post-media-tool-button').click();
    await expect(page.locator(`${modalSelector} .tm-item`)).toHaveCount(3);
});

test('page language, saved language override, and live theme changes reach extension controls', async ({ page, optionsPage }) => {
    await acceptDisclosure(page, MIXED_PATH);
    const tool = page.locator('.tm-post-media-tool-button');
    await expect(tool).toHaveAttribute('aria-label', 'Open Threads Plugin');
    await expect(tool).toHaveCSS('color', 'rgb(66, 66, 66)');
    await page.locator('#switch-language').click();
    await expect(tool).toHaveAttribute('aria-label', '開啟 Threads Plugin');
    await page.locator('#switch-theme').click();
    for (const selector of ['.tm-post-media-tool-button', '.tm-post-copy-tool-button', '.tm-post-link-tool-button']) {
        await expect(page.locator(selector)).toHaveCSS('color', 'rgb(204, 204, 204)');
    }
    await tool.click();
    await expect(page.locator('#tm-post-media-modal-title')).toHaveText('Threads Plugin');
    await expect(page.locator(`${modalSelector} [data-action="retry-failed"]`)).toHaveText('只重試失敗項目');
    await optionsPage.locator('#language-preference').selectOption('en');
    await expect(tool).toHaveAttribute('aria-label', 'Open Threads Plugin');
    // Existing locale changes recreate the tools and dismiss the previous modal.
    await expect(page.locator(modalSelector)).toHaveCount(0);
    await tool.click();
    await expect(page.locator('#tm-post-media-modal-title')).toHaveText('Threads Plugin');
    await expect(page.locator(`${modalSelector} [data-action="download-all"]`)).toHaveText('Download All');
    await expect(page.locator(`${modalSelector} [data-action="retry-failed"]`)).toHaveText('Retry Failed Items');
    await page.keyboard.press('Escape');
    await page.locator('#switch-theme').click();
    await expect(tool).toHaveCSS('color', 'rgb(66, 66, 66)');
});

test('revoking consent in the real options page removes active UI and stays disabled across SPA and reload', async ({ page, optionsPage, extensionWorker }) => {
    await acceptDisclosure(page, MIXED_PATH);
    // Both consent transitions use the packaged options UI and real Chrome storage.
    await optionsPage.reload();
    await optionsPage.locator('#network-capture-enabled').click();
    await optionsPage.locator('#confirm-network-capture').click();
    await expect.poll(() => extensionWorker.evaluate(async () =>
        (await chrome.scripting.getRegisteredContentScripts()).length
    )).toBe(1);
    await page.reload();
    await expect(page.locator('.tm-post-media-tool-button')).toHaveCount(1);
    await page.locator('.tm-post-media-tool-button').click();
    await expect(page.locator(modalSelector)).toBeVisible();
    await optionsPage.locator('#revoke-consent').click();
    await expect(page.locator('.tm-post-media-tool-button, .tm-post-copy-tool-button, .tm-post-link-tool-button, #tm-post-media-modal, #tm-target-downloader-style')).toHaveCount(0);
    const consent = await extensionWorker.evaluate(async () => (await chrome.storage.local.get('consent')).consent);
    expect(consent.pageContentProcessingEnabled).toBe(false);
    expect(consent.networkCaptureEnabled).toBe(false);
    await expect.poll(() => extensionWorker.evaluate(async () =>
        (await chrome.scripting.getRegisteredContentScripts()).length
    )).toBe(0);
    await page.locator('#go-next').click();
    await expect(page).toHaveURL(`${ORIGIN}${NEXT_PATH}`);
    await page.reload();
    await expect(page.locator('#threads-plugin-disclosure-v1, .tm-post-media-tool-button, .tm-post-copy-tool-button, .tm-post-link-tool-button')).toHaveCount(0);
    await optionsPage.locator('#enable-page-processing').click();
    await expect(page.locator('.tm-post-media-tool-button')).toHaveCount(1);
    await page.locator('.tm-post-media-tool-button').click();
    await expect(page.locator(`${modalSelector} .tm-item`)).toHaveCount(1);
    await expect(page.locator(`${modalSelector} .tm-item img`)).toHaveAttribute('src', /next-only\.jpg/);
});

test('all 16 feature combinations hot-update independently through the real options page', async ({ page, optionsPage, extensionWorker }) => {
    test.setTimeout(90000);
    await acceptDisclosure(page, MIXED_PATH);
    for (let mask = 0; mask < 16; mask += 1) {
        const enabled = featureControls.map((_, index) => Boolean(mask & (1 << index)));
        await test.step(featureControls.map((feature, index) => `${feature.option}=${enabled[index]}`).join(', '), async () => {
            await saveFeatureSettings(optionsPage, extensionWorker, enabled);
            await expectFeatureTools(page, enabled);
            if (enabled[0]) {
                await page.locator('.tm-post-link-tool-button').click();
                await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(`${ORIGIN}${MIXED_PATH}`);
            }
            if (enabled[1]) {
                await page.locator('.tm-post-copy-tool-button').click();
                await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('Mixed photo and video carousel.');
            }
            if (enabled[2]) {
                await page.locator('.tm-post-media-tool-button').click();
                await expect(page.locator(`${modalSelector} .tm-item`)).toHaveCount(3);
                await page.keyboard.press('Escape');
            }
        });
    }
});

test('disabling an open picker removes it while independent settings survive SPA and reload', async ({ page, optionsPage, extensionWorker }) => {
    await acceptDisclosure(page, MIXED_PATH);
    await page.locator('.tm-post-media-tool-button').click();
    await expect(page.locator(modalSelector)).toBeVisible();
    const enabled = [true, false, false, true];
    await saveFeatureSettings(optionsPage, extensionWorker, enabled);
    await expect(page.locator(modalSelector)).toHaveCount(0);
    await expectFeatureTools(page, enabled);
    await page.locator('#go-next').click();
    await expect(page).toHaveURL(`${ORIGIN}${NEXT_PATH}`);
    await expectFeatureTools(page, enabled);
    await page.reload();
    await expectFeatureTools(page, enabled);
    await optionsPage.reload();
    for (const [index, feature] of featureControls.entries()) {
        await expect(optionsPage.locator(`#${feature.id}`)).toBeChecked({ checked: enabled[index] });
    }
    await optionsPage.locator('#reset-options').click();
    await expectFeatureTools(page, [true, true, true, true]);
    await page.locator('.tm-post-media-tool-button').click();
    await expect(page.locator(`${modalSelector} .tm-item`)).toHaveCount(1);
    await expect(page.locator(`${modalSelector} .tm-item img`)).toHaveAttribute('src', /next-only\.jpg/);
});

test('text-only and unresolved-video routes show an empty picker without stale media or downloads', async ({ page, extensionWorker }) => {
    await acceptDisclosure(page, MIXED_PATH);
    await page.locator('.tm-post-media-tool-button').click();
    await expect(page.locator(`${modalSelector} .tm-item`)).toHaveCount(3);
    await page.keyboard.press('Escape');
    for (const [navigation, path] of [['#go-empty', EMPTY_PATH], ['#go-unresolved', UNRESOLVED_PATH]]) {
        await page.locator(navigation).click();
        await expect(page).toHaveURL(`${ORIGIN}${path}`);
        await expect(page.locator('.tm-post-copy-tool-button')).toHaveCount(1);
        await expect(page.locator('.tm-post-link-tool-button')).toHaveCount(1);
        await page.locator('.tm-post-media-tool-button').click();
        const modal = page.locator(modalSelector);
        await expect(modal.locator('.tm-item')).toHaveCount(0);
        await expect(modal.locator('.tm-empty')).toHaveText('No downloadable images or videos were found in the main post.');
        await expect(modal.locator('[data-action="retry-failed"]')).toBeDisabled();
        await expect(modal.locator('.tm-batch-summary')).toBeEmpty();
        // Nothing to select or download: the batch controls are disabled.
        for (const action of ['download-all', 'download-selected', 'select-all']) {
            await expect(modal.locator(`[data-action="${action}"]`)).toBeDisabled();
        }
        expect(await extensionWorker.evaluate(() => chrome.downloads.search({}))).toEqual([]);
        await page.keyboard.press('Escape');
        await expect(page.locator('.tm-post-media-tool-button')).toBeFocused();
    }
    await page.locator('#go-next').click();
    await page.locator('.tm-post-media-tool-button').click();
    await expect(page.locator(`${modalSelector} .tm-item`)).toHaveCount(1);
    await expect(page.locator(`${modalSelector} [data-action="retry-failed"]`)).toBeDisabled();
});

test('keyboard still reaches the picker while a batch download keeps its buttons disabled', async ({ page, extensionWorker }) => {
    await acceptDisclosure(page, MIXED_PATH);
    // Hold every download start so the picker stays busy for the whole check,
    // and nothing is fetched from a live CDN.
    await extensionWorker.evaluate(() => {
        chrome.downloads.download = () => new Promise(() => {});
    });
    const tool = page.locator('.tm-post-media-tool-button');
    for (const action of ['download-all', 'download-selected']) {
        // The held batch stays in progress, so each action starts on a fresh page.
        if (action !== 'download-all') await page.reload();
        await tool.click();
        const modal = page.locator(modalSelector);
        await expect(modal.locator('.tm-item')).toHaveCount(3);
        if (action === 'download-selected') await modal.locator('.tm-item input[type="checkbox"]').first().check();
        const button = modal.locator(`[data-action="${action}"]`);
        await button.click();
        await expect(button).toBeDisabled();
        await expect(modal.locator('.tm-modal')).toBeFocused();
        await page.keyboard.press('Tab');
        await expect(modal.locator('.tm-close')).toBeFocused();
        await page.keyboard.press('Shift+Tab');
        await page.keyboard.press('Escape');
        await expect(modal).toBeHidden();
        await expect(tool).toBeFocused();
    }
});

test('unselected media does not download and repeated dialog opens preserve a single accessible dialog', async ({ page, extensionWorker }) => {
    await acceptDisclosure(page, MIXED_PATH);
    const tool = page.locator('.tm-post-media-tool-button');
    for (let index = 0; index < 3; index += 1) {
        await tool.click();
        const modal = page.locator(modalSelector);
        await expect(page.getByRole('dialog', { name: 'Threads Plugin' })).toHaveCount(1);
        await expect(modal.locator('.tm-close')).toBeFocused();
        await expect(modal.locator('.tm-item input:checked')).toHaveCount(0);
        await expect(modal.locator('[data-action="download-selected"]')).toBeDisabled();
        await expect(modal.locator('[data-action="retry-failed"]')).toBeDisabled();
        await expect(modal.locator('.tm-batch-summary')).toBeEmpty();
        expect(await extensionWorker.evaluate(() => chrome.downloads.search({}))).toEqual([]);
        if (index % 2) await modal.locator('.tm-close').click();
        else await page.keyboard.press('Escape');
        await expect(modal).toBeHidden();
        await expect(tool).toBeFocused();
    }
});

// Names each child of a native action row so placement can be asserted in order.
async function actionRowOrder(row) {
    return row.evaluate((el, glyphs) => [...el.children].map((child) => {
        if (child.matches('.tm-post-link-tool-button') || child.querySelector('.tm-post-link-tool-button')) return 'link';
        if (child.matches('.tm-post-copy-tool-button') || child.querySelector('.tm-post-copy-tool-button')) return 'copy';
        if (child.matches('.tm-post-media-tool-button') || child.querySelector('.tm-post-media-tool-button')) return 'media';
        const d = child.querySelector('svg path')?.getAttribute('d');
        return glyphs[d] || 'unknown';
    }), {
        [THREADS_LIKE_GLYPH]: 'like', [THREADS_REPLY_GLYPH]: 'reply', [THREADS_REPOST_GLYPH]: 'repost',
        [ROUNDED_THREADS_SHARE_GLYPH]: 'share', [THREADS_REPLIED_GLYPH]: 'replied', [THREADS_BOOKMARK_GLYPH]: 'bookmark', [COUNTDOWN_GLYPH]: 'countdown',
        'M4 4h16v16H4z': 'like', 'M4 4l16 8-16 8 4-8z': 'share'
    });
}

async function expectToolsInActionRow(post, order) {
    const row = post.locator('.native-actions');
    const composerRow = post.locator('.composer-row');
    await expect(row).toBeVisible();
    await expect(composerRow).toBeVisible();
    await expect(composerRow.locator('[class*="tm-"]')).toHaveCount(0);
    await expect(post.locator('.tm-post-link-tool-button')).toHaveCount(1);
    await expect(post.locator('.tm-post-copy-tool-button')).toHaveCount(1);
    await expect(row.locator('.tm-post-link-tool-button')).toHaveCount(1);
    await expect(row.locator('.tm-post-copy-tool-button')).toHaveCount(1);
    await expect(row.locator('.tm-post-media-tool-button')).toHaveCount(order.includes('media') ? 1 : 0);
    expect(await actionRowOrder(row)).toEqual(order);
}

test('ephemeral post without a share button keeps all tools in the native action row', async ({ page, extensionWorker }) => {
    await acceptDisclosure(page, GHOST_PATH);
    await expect(page.locator('.tm-post-media-tool-button')).toHaveCount(1);
    await expectToolsInActionRow(page.locator('#ghost-post'), ['like', 'reply', 'link', 'copy', 'media', 'countdown']);
    await page.locator('.tm-post-copy-tool-button').click();
    await expect.poll(async () => (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n')).toBe(GHOST_TEXT);
    const copied = (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n');
    expect(copied).not.toContain('還剩');
    expect(copied).not.toContain('回覆');
    await page.locator('.tm-post-link-tool-button').click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(`${ORIGIN}${GHOST_PATH}`);
    await page.locator('.tm-post-media-tool-button').click();
    await expect(page.locator(`${modalSelector} .tm-item`)).toHaveCount(0);
    expect(await extensionWorker.evaluate(() => chrome.downloads.search({}))).toEqual([]);
});

test('close-friends post without a share button keeps all tools in the native action row', async ({ page }) => {
    await acceptDisclosure(page, FRIEND_PATH);
    await expect(page.locator('.tm-post-media-tool-button')).toHaveCount(1);
    await expectToolsInActionRow(page.locator('#friend-post'), ['like', 'reply', 'link', 'copy', 'media', 'bookmark']);
    await page.locator('.tm-post-copy-tool-button').click();
    await expect.poll(async () => (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n')).toBe(FRIEND_TEXT);
    await page.locator('.tm-post-link-tool-button').click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(`${ORIGIN}${FRIEND_PATH}`);
    await page.locator('.tm-post-media-tool-button').click();
    await expect(page.locator(`${modalSelector} .tm-item`)).toHaveCount(1);
    await expect(page.locator(`${modalSelector} .tm-item img`)).toHaveAttribute('src', /friend-only\.jpg/);
});

test('a reply notification gets tools that copy only that reply', async ({ page }) => {
    // No post page here, so no media tool appears after consent.
    await page.goto(`${ORIGIN}${ACTIVITY_PATH}`);
    await page.locator('#threads-plugin-disclosure-v1 [data-action="accept"]').click();
    await expect(page.locator('#threads-plugin-disclosure-v1')).toHaveCount(0);
    const row = page.locator('#activity-reply .native-actions');
    await expect(row.locator('.tm-post-link-tool-button')).toHaveCount(1);
    await expect(row.locator('.tm-post-copy-tool-button')).toHaveCount(1);
    expect(await actionRowOrder(row)).toEqual(['like', 'reply', 'repost', 'share', 'link', 'copy']);
    // A post by someone else, or two posts, cannot be tied to the block.
    await page.waitForTimeout(1000);
    await expect(page.locator('#activity-other-author [class*="tm-"]')).toHaveCount(0);
    await expect(page.locator('#activity-two-posts [class*="tm-"]')).toHaveCount(0);
    // A repost badge on the actor's picture is not an action row.
    await expect(page.locator('#activity-repost-badge [class*="tm-"]')).toHaveCount(0);
    const badgeRow = page.locator('#activity-badge-reply .native-actions');
    expect(await actionRowOrder(badgeRow)).toEqual(['like', 'reply', 'repost', 'share', 'link', 'copy']);
    await expect(page.locator('#activity-badge-reply [class*="tm-"]')).toHaveCount(2);
    // A reply control labelled "已回覆" still counts as reply.
    expect(await actionRowOrder(page.locator('#activity-replied .native-actions'))).toEqual(['like', 'unknown', 'repost', 'share', 'link', 'copy']);
    expect(await actionRowOrder(page.locator('#activity-replied-shareless .native-actions'))).toEqual(['like', 'replied', 'link', 'copy']);
    await expect(page.locator('.tm-post-link-tool-button')).toHaveCount(4);

    await row.locator('.tm-post-link-tool-button').click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(`${ORIGIN}/@reply_friend/post/ACTREPLY1`);
    await row.locator('.tm-post-copy-tool-button').click();
    // Windows native clipboard stores line endings as CRLF.
    await expect.poll(async () => (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n')).toBe(ACTIVITY_REPLY_TEXT);
});

test('feed tools sit once in each post row and copy the link of that same post', async ({ page }) => {
    await page.goto(`${ORIGIN}${FEED_PATH}`);
    await page.locator('#threads-plugin-disclosure-v1 [data-action="accept"]').click();
    await expect(page.locator('#threads-plugin-disclosure-v1')).toHaveCount(0);
    const posts = {
        'feed-normal': { path: '/@feed_author/post/FEEDNORMAL1', order: ['like', 'unknown', 'share', 'link', 'copy'] },
        'feed-ghost': { path: '/@ghost_author/post/FEEDGHOST1', order: ['like', 'reply', 'link', 'copy', 'countdown'] },
        'feed-friend': { path: '/@friend_author/post/FEEDFRIEND1', order: ['like', 'reply', 'link', 'copy', 'bookmark'] },
        'feed-glyph': { path: '/@glyph_author/post/FEEDGLYPH1', order: ['like', 'reply', 'repost', 'share', 'link', 'copy'] },
        'feed-repost': { path: '/@repost_author/post/FEEDREPOST1', order: ['like', 'reply', 'repost', 'link', 'copy', 'bookmark'] },
        'feed-wide-reply': { path: '/@wide_author/post/FEEDWIDE1', order: ['like', 'reply', 'repost', 'share', 'link', 'copy'] },
        'feed-quoting': { path: '/@quoting_author/post/FEEDQUOTING1', order: ['like', 'unknown', 'share', 'link', 'copy'] },
        'feed-quoted': { path: '/@quoted_author/post/FEEDQUOTED1', order: ['like', 'unknown', 'share', 'link', 'copy'] },
        'feed-wrapped-quote': { path: '/@quoted_author/post/FEEDWRAPQUOTE1', order: ['like', 'unknown', 'share', 'link', 'copy'] },
        'feed-ghost-card': { path: '/@ghost_author/post/FEEDGHOSTCARD1', order: ['like', 'reply', 'link', 'copy', 'countdown'] }
    };
    // The wrapped post's row sits inside a time-less wrapper next to its quote.
    const wrapped = { path: '/@wrapped_author/post/FEEDWRAPPED1', row: '#feed-wrapper > .native-actions', order: ['like', 'unknown', 'share', 'link', 'copy'] };
    const count = Object.keys(posts).length + 1;
    await expect(page.locator('.tm-post-link-tool-button')).toHaveCount(count);
    await expect(page.locator('.tm-post-copy-tool-button')).toHaveCount(count);
    await expect(page.locator('.tm-post-media-tool-button')).toHaveCount(0);
    const check = async () => {
        for (const [id, { order }] of Object.entries(posts)) {
            const row = page.locator(`#${id} > .native-actions`);
            await expect(row.locator('.tm-post-link-tool-button'), id).toHaveCount(1);
            await expect(row.locator('.tm-post-copy-tool-button'), id).toHaveCount(1);
            expect(await actionRowOrder(row), id).toEqual(order);
        }
        await expect(page.locator(`${wrapped.row} .tm-post-link-tool-button`)).toHaveCount(1);
        expect(await actionRowOrder(page.locator(wrapped.row))).toEqual(wrapped.order);
        await expect(page.locator('.embedded-card [class*="tm-"]')).toHaveCount(0);
        // The quoting post's own row holds only its own tools.
        await expect(page.locator('#feed-quoting > .native-actions [class*="tm-"]')).toHaveCount(2);
        await expect(page.locator('.composer-row [class*="tm-"]')).toHaveCount(0);
    };
    await check();
    await page.waitForTimeout(1500);
    await check();
    for (const [id, { path }] of Object.entries(posts)) {
        await page.locator(`#${id} > .native-actions .tm-post-link-tool-button`).click();
        await expect.poll(() => page.evaluate(() => navigator.clipboard.readText()), id).toBe(`${ORIGIN}${path}`);
    }
    await page.locator(`${wrapped.row} .tm-post-link-tool-button`).click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(`${ORIGIN}${wrapped.path}`);
    await page.locator('#feed-quoted > .native-actions .tm-post-copy-tool-button').click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('Feed quoted post.');
});

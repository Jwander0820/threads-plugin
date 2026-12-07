import assert from 'node:assert/strict';
import test from 'node:test';

import { createThreadsRuntime } from '../../src/shared/threads-runtime.js';

function deferred() {
    let resolve;
    const promise = new Promise((done) => { resolve = done; });
    return { promise, resolve };
}

function media(index, overrides = {}) {
    return {
        type: 'image', index, selected: true,
        resolvedUrl: `https://cdninstagram.com/item-${index}.jpg`,
        element: { mediaIndex: index },
        postInfo: { author: 'author', postId: 'POST_BATCH' },
        ...overrides
    };
}

async function setup(t, platformOverrides = {}) {
    const previousLocation = globalThis.location;
    globalThis.location = { href: 'https://www.threads.com/@author/post/POST_BATCH' };
    const runtime = await createThreadsRuntime({
        document: undefined,
        window: undefined,
        platform: {
            async saveOptions() {},
            ...platformOverrides
        }
    });
    t.after(async () => {
        await runtime.stop();
        if (previousLocation === undefined) delete globalThis.location;
        else globalThis.location = previousLocation;
    });
    const token = () => runtime.testing.createUserActivationToken({
        isTrusted: true, type: 'click', detail: 1
    }, { isActive: true });
    return { runtime, token };
}

test('browser-tracked completion is not cancelled by a manager idle watchdog', async (t) => {
    let details;
    const { runtime, token } = await setup(t, {
        tracksDownloadCompletion: true,
        downloadMedia(value) { details = value; return { abort() { assert.fail('unexpected abort'); } }; }
    });
    const pending = runtime.testing.downloadItem({
        type: 'image', url: 'https://cdninstagram.com/item.jpg',
        postInfo: { author: 'author', postId: 'POST_BATCH' }
    }, token(), {
        setTimeoutFn() { assert.fail('browser downloads must not use manager watchdog timers'); }
    });
    details.onprogress({ loaded: 0 });
    details.onload();
    assert.equal(await pending, true);
});

test('batch returns every outcome and retries only failed or missing items irrespective of selection', async (t) => {
    const { runtime, token } = await setup(t);
    const items = [media(1), media(2), media(3, { resolvedUrl: '' }), media(4)];
    const first = await runtime.testing.downloadModalItems(true, token(), {
        items,
        async resolveItem() { return null; },
        async downloadFn(item) {
            if (item.url.endsWith('item-4.jpg')) throw new Error('offline');
            return item.url.endsWith('item-1.jpg');
        },
        async delayFn() {}
    });
    assert.equal(first.completed, true);
    assert.deepEqual(first.counts, { success: 1, failed: 2, not_found: 1, cancelled: 0 });
    assert.deepEqual(first.results.map(result => result.status), ['success', 'failed', 'not_found', 'failed']);

    const retried = [];
    const second = await runtime.testing.downloadModalItems(false, token(), {
        retryOnly: true,
        items: items.map(item => ({ ...item, selected: false })),
        async resolveItem(element) {
            assert.equal(element.mediaIndex, 3);
            return { type: 'image', url: 'https://cdninstagram.com/item-3.jpg' };
        },
        async downloadFn(item) { retried.push(item.url); return true; },
        async delayFn() {}
    });
    assert.deepEqual(retried, [2, 3, 4].map(index => `https://cdninstagram.com/item-${index}.jpg`));
    assert.deepEqual(second.counts, { success: 4, failed: 0, not_found: 0, cancelled: 0 });
    assert.equal(second.results.length, 4);
});

test('a page change during media resolution does not stop a batch the person started', async (t) => {
    const { runtime, token } = await setup(t);
    const entered = deferred();
    const resolution = deferred();
    let downloads = 0;
    const pending = runtime.testing.downloadModalItems(true, token(), {
        items: [media(1, { resolvedUrl: '' }), media(2)],
        async resolveItem() { entered.resolve(); return resolution.promise; },
        async downloadFn() { downloads += 1; return true; },
        async delayFn() {}
    });
    await entered.promise;
    globalThis.location.href = 'https://www.threads.com/@other/post/POST_OTHER';
    runtime.testing.syncMediaRouteScope();
    resolution.resolve({ type: 'image', url: 'https://cdninstagram.com/item-1.jpg' });
    const result = await pending;
    assert.equal(downloads, 2);
    assert.equal(result.completed, true);
    assert.deepEqual(result.counts, { success: 2, failed: 0, not_found: 0, cancelled: 0 });
});

test('disabling then re-enabling while resolving cannot revive an old batch or overwrite a newer result', async (t) => {
    const { runtime, token } = await setup(t);
    const entered = deferred();
    const resolution = deferred();
    let oldDownloads = 0;
    const pending = runtime.testing.downloadModalItems(true, token(), {
        items: [media(1, { resolvedUrl: '' })],
        async resolveItem() { entered.resolve(); return resolution.promise; },
        async downloadFn() { oldDownloads += 1; return true; },
        async delayFn() {}
    });
    await entered.promise;
    await runtime.updateOptions({ enableBatchMediaDownload: false });
    await runtime.updateOptions({ enableBatchMediaDownload: true });
    const newer = await runtime.testing.downloadModalItems(true, token(), {
        items: [media(2)],
        async downloadFn() { return false; },
        async delayFn() {}
    });
    assert.equal(newer.counts.failed, 1);
    resolution.resolve({ type: 'image', url: 'https://cdninstagram.com/item-1.jpg' });
    const old = await pending;
    assert.equal(oldDownloads, 0);
    assert.equal(old.counts.cancelled, 1);
    assert.equal(old.completed, false);

    const retried = [];
    const retry = await runtime.testing.downloadModalItems(false, token(), {
        retryOnly: true, items: [media(1), media(2)],
        async downloadFn(item) { retried.push(item.url); return true; },
        async delayFn() {}
    });
    assert.deepEqual(retried, ['https://cdninstagram.com/item-2.jpg']);
    assert.deepEqual(retry.counts, { success: 1, failed: 0, not_found: 0, cancelled: 0 });
});

test('leaving the page during a batch finishes every file through the real download path', async (t) => {
    const entered = deferred();
    const names = [];
    let aborts = 0;
    const { runtime, token } = await setup(t, {
        tracksDownloadCompletion: true,
        downloadMedia(details) {
            names.push(details.name);
            if (names.length === 1) entered.resolve(details);
            else queueMicrotask(() => details.onload({ downloadId: names.length }));
            return { abort() { aborts += 1; } };
        }
    });
    const postInfo = { author: 'author', postId: 'POST_BATCH', createdAt: new Date('2026-12-06T01:02:03Z') };
    const pending = runtime.testing.downloadModalItems(true, token(), {
        items: [media(1, { slotPosition: 1, postInfo }), media(2, { slotPosition: 2, postInfo })],
        async delayFn() {}
    });
    const first = await entered.promise;
    globalThis.location.href = 'https://www.threads.com/@other/post/POST_OTHER';
    runtime.testing.syncMediaRouteScope();
    first.onload({ downloadId: 1 });
    const result = await pending;
    assert.equal(aborts, 0);
    assert.equal(result.completed, true);
    assert.deepEqual(result.counts, { success: 2, failed: 0, not_found: 0, cancelled: 0 });
    // Names still come from the batch's own post, not the page now open.
    const prefix = 'author_20261206-010203Z_POST_BATCH_photo_';
    assert.deepEqual(names, [`${prefix}01.jpg`, `${prefix}02.jpg`]);
});

test('a long batch is not cut off when the click that started it is older than ten minutes', async (t) => {
    const { runtime, token } = await setup(t);
    const release = deferred();
    const entered = deferred();
    const downloaded = [];
    const pending = runtime.testing.downloadModalItems(true, token(), {
        items: [media(1), media(2)],
        async downloadFn(item) {
            downloaded.push(item.url);
            if (downloaded.length === 1) { entered.resolve(); await release.promise; }
            return true;
        },
        async delayFn() {}
    });
    await entered.promise;
    const later = Date.now() + 11 * 60 * 1000;
    t.mock.method(Date, 'now', () => later);
    release.resolve();
    const result = await pending;
    assert.equal(downloaded.length, 2);
    assert.deepEqual(result.counts, { success: 2, failed: 0, not_found: 0, cancelled: 0 });
});

test('another page can start its own batch while an earlier one keeps downloading', async (t) => {
    const { runtime, token } = await setup(t);
    const firstEntered = deferred();
    const releaseFirst = deferred();
    const firstDownloads = [];
    const first = runtime.testing.downloadModalItems(true, token(), {
        items: [media(1), media(2)],
        async downloadFn(item) {
            firstDownloads.push(item.url);
            if (firstDownloads.length === 1) { firstEntered.resolve(); await releaseFirst.promise; }
            return true;
        },
        async delayFn() {}
    });
    await firstEntered.promise;
    globalThis.location.href = 'https://www.threads.com/@other/post/POST_OTHER';
    runtime.testing.syncMediaRouteScope();

    const otherPost = { author: 'other', postId: 'POST_OTHER' };
    const second = await runtime.testing.downloadModalItems(true, token(), {
        items: [media(7, { postInfo: otherPost })],
        async downloadFn() { return true; },
        async delayFn() {}
    });
    assert.deepEqual(second.counts, { success: 1, failed: 0, not_found: 0, cancelled: 0 });
    assert.equal(runtime.testing.getBatchResults().length, 1);

    releaseFirst.resolve();
    const earlier = await first;
    assert.equal(firstDownloads.length, 2);
    assert.deepEqual(earlier.counts, { success: 2, failed: 0, not_found: 0, cancelled: 0 });
    // The earlier batch never writes its results into the other page's picker.
    assert.equal(runtime.testing.getBatchResults().length, 1);
});

test('returning to a page while its batch still runs shows that batch and refuses a second start', async (t) => {
    const { runtime, token } = await setup(t);
    const entered = deferred();
    const release = deferred();
    let downloads = 0;
    const pending = runtime.testing.downloadModalItems(true, token(), {
        items: [media(1), media(2)],
        async downloadFn() {
            downloads += 1;
            if (downloads === 1) { entered.resolve(); await release.promise; }
            return true;
        },
        async delayFn() {}
    });
    await entered.promise;
    const original = globalThis.location.href;
    globalThis.location.href = 'https://www.threads.com/@other/post/POST_OTHER';
    runtime.testing.syncMediaRouteScope();
    globalThis.location.href = original;
    runtime.testing.syncMediaRouteScope();

    assert.equal(await runtime.testing.downloadModalItems(true, token(), {
        items: [media(1), media(2)], async downloadFn() { assert.fail('must not start twice'); }, async delayFn() {}
    }), false);
    release.resolve();
    assert.deepEqual((await pending).counts, { success: 2, failed: 0, not_found: 0, cancelled: 0 });
    assert.equal(downloads, 2);
    assert.equal(runtime.testing.getBatchResults().length, 2);
});

test('a thumbnail clicked while the page batch runs joins its end; one already in it is not added again', async (t) => {
    const { runtime, token } = await setup(t);
    const entered = deferred();
    const release = deferred();
    const downloaded = [];
    const items = [media(1), media(2), media(3, { selected: false })];
    const pending = runtime.testing.downloadModalItems(false, token(), {
        items,
        async downloadFn(item) {
            downloaded.push(item.url);
            if (downloaded.length === 1) { entered.resolve(); await release.promise; }
            return true;
        },
        async delayFn() {}
    });
    await entered.promise;

    assert.deepEqual(await runtime.testing.downloadModalItems(false, token(), { items, indexes: [2] }), { queued: 1 });
    assert.deepEqual(await runtime.testing.downloadModalItems(false, token(), { items, indexes: [0] }), { queued: 0 });
    assert.deepEqual(await runtime.testing.downloadModalItems(false, token(), { items, indexes: [2] }), { queued: 0 });
    assert.equal(runtime.testing.getBatchResults().find((result) => result.item.index === 3)?.status, 'queued');
    // The batch buttons themselves still refuse a second batch.
    assert.equal(await runtime.testing.downloadModalItems(true, token(), { items }), false);

    release.resolve();
    const result = await pending;
    assert.deepEqual(downloaded, [1, 2, 3].map((index) => `https://cdninstagram.com/item-${index}.jpg`));
    assert.deepEqual(result.counts, { success: 3, failed: 0, not_found: 0, cancelled: 0 });
    assert.deepEqual(runtime.testing.getBatchResults().map((entry) => entry.status), ['success', 'success', 'success']);
});

test('a download the extension withdrew ends quietly instead of failing', async (t) => {
    const warnings = [];
    t.mock.method(console, 'warn', (...args) => warnings.push(args.join(' ')));
    let details;
    const { runtime, token } = await setup(t, {
        tracksDownloadCompletion: true,
        downloadMedia(value) { details = value; return { abort() {} }; },
        requestMedia() { assert.fail('a withdrawn download must not fall back to a blob request'); }
    });
    for (const code of ['download_not_owned', 'permission_revoked']) {
        const pending = runtime.testing.downloadItem({
            type: 'image', url: 'https://cdninstagram.com/item.jpg',
            postInfo: { author: 'author', postId: 'POST_BATCH' }
        }, token());
        const error = new Error(code);
        error.code = code;
        details.onerror(error);
        assert.equal(await pending, false);
    }
    assert.deepEqual(warnings, []);
});

test('results of a batch that finished on another page are cleared, but not on its own page', async (t) => {
    const { runtime, token } = await setup(t);
    const same = await runtime.testing.downloadModalItems(true, token(), {
        items: [media(1)], async downloadFn() { return false; }, async delayFn() {}
    });
    assert.equal(same.counts.failed, 1);
    assert.equal(runtime.testing.getBatchResults().length, 1);

    const release = deferred();
    const pending = runtime.testing.downloadModalItems(true, token(), {
        items: [media(2)],
        async downloadFn() { await release.promise; return true; },
        async delayFn() {}
    });
    globalThis.location.href = 'https://www.threads.com/@other/post/POST_OTHER';
    runtime.testing.syncMediaRouteScope();
    release.resolve();
    assert.equal((await pending).counts.success, 1);
    assert.equal(runtime.testing.getBatchResults().length, 0);
});

test('switching batch downloads off lets the started file finish and skips queued items', async (t) => {
    const entered = deferred();
    let details;
    let aborts = 0;
    let starts = 0;
    const { runtime, token } = await setup(t, {
        tracksDownloadCompletion: true,
        downloadMedia(value) {
            starts += 1;
            details = value;
            entered.resolve();
            return { abort() { aborts += 1; } };
        }
    });
    const pending = runtime.testing.downloadModalItems(true, token(), {
        items: [media(1), media(2)],
        async delayFn() {}
    });
    await entered.promise;
    await runtime.updateOptions({ enableBatchMediaDownload: false });
    details.onload({ downloadId: 1 });
    const result = await pending;
    assert.equal(starts, 1);
    assert.equal(aborts, 0);
    assert.equal(result.completed, false);
});

test('stopping runtime aborts an active direct download and cancels queued items', async (t) => {
    const entered = deferred();
    let aborts = 0;
    let starts = 0;
    const { runtime, token } = await setup(t, {
        downloadMedia() {
            starts += 1;
            entered.resolve();
            return { abort() { aborts += 1; } };
        }
    });
    const pending = runtime.testing.downloadModalItems(true, token(), {
        items: [media(1), media(2)],
        async delayFn() {}
    });
    await entered.promise;
    await runtime.stop();
    const result = await pending;
    assert.equal(starts, 1);
    assert.equal(aborts, 1);
    assert.equal(result.completed, false);
    assert.deepEqual(result.counts, { success: 0, failed: 0, not_found: 0, cancelled: 2 });
    assert.equal(await runtime.testing.downloadModalItems(true, token(), { items: [media(1)] }), false);
});

test('a video gaining a poster after failure still retries the same media', async (t) => {
    const { runtime, token } = await setup(t);
    const item = media(1, { type: 'video', resolvedUrl: 'https://cdninstagram.com/video.mp4', previewUrl: '' });
    const first = await runtime.testing.downloadModalItems(true, token(), {
        items: [item], async downloadFn() { return false; }, async delayFn() {}
    });
    assert.equal(first.counts.failed, 1);
    let retries = 0;
    const second = await runtime.testing.downloadModalItems(false, token(), {
        retryOnly: true,
        items: [{ ...item, previewUrl: 'https://cdninstagram.com/poster.jpg' }],
        async downloadFn() { retries += 1; return true; },
        async delayFn() {}
    });
    assert.equal(retries, 1);
    assert.deepEqual(second.counts, { success: 1, failed: 0, not_found: 0, cancelled: 0 });
});

test('cancelling a direct download cannot launch a blob fallback from a synchronous abort error', async (t) => {
    const entered = deferred();
    let blobRequests = 0;
    t.mock.method(console, 'warn', () => {});
    const { runtime, token } = await setup(t, {
        downloadMedia(details) {
            entered.resolve();
            return { abort() { details.onerror(new Error('network request cancelled')); } };
        },
        requestMedia() {
            blobRequests += 1;
            return { abort() {} };
        }
    });
    const pending = runtime.testing.downloadModalItems(true, token(), {
        items: [media(1)], async delayFn() {}
    });
    await entered.promise;
    // Only stopping the runtime cancels a transfer already handed to the
    // browser; leaving the page or switching the feature off lets it finish.
    await runtime.stop();
    const result = await pending;
    assert.equal(result.counts.cancelled, 1);
    assert.equal(blobRequests, 0);
});

test('retry follows failed media when structured carousel discovery changes its display index', async (t) => {
    const { runtime, token } = await setup(t);
    const original = [media(1), media(2)];
    const first = await runtime.testing.downloadModalItems(true, token(), {
        items: original,
        async downloadFn(item) { return item.url.endsWith('item-1.jpg'); },
        async delayFn() {}
    });
    assert.equal(first.counts.failed, 1);
    const retried = [];
    const result = await runtime.testing.downloadModalItems(false, token(), {
        retryOnly: true,
        items: [{ ...original[1], index: 1 }, { ...original[0], index: 2 }],
        async downloadFn(item) { retried.push(item.url); return true; },
        async delayFn() {}
    });
    assert.deepEqual(retried, ['https://cdninstagram.com/item-2.jpg']);
    assert.deepEqual(result.counts, { success: 2, failed: 0, not_found: 0, cancelled: 0 });
});

test('duplicate carousel slots stay separate when only the later occurrence failed', async (t) => {
    const { runtime, token } = await setup(t);
    const original = [media(1, { selected: false }), media(2, {
        resolvedUrl: 'https://cdninstagram.com/item-1.jpg'
    })];
    const first = await runtime.testing.downloadModalItems(false, token(), {
        items: original, async downloadFn() { return false; }, async delayFn() {}
    });
    assert.equal(first.counts.failed, 1);
    const retried = [];
    const result = await runtime.testing.downloadModalItems(false, token(), {
        retryOnly: true,
        items: [media(3), { ...original[0], index: 2 }, { ...original[1], index: 3 }],
        async downloadFn(item) { retried.push(item.element.mediaIndex); return true; },
        async delayFn() {}
    });
    assert.deepEqual(retried, [2]);
    assert.equal(result.results.length, 1);
    assert.deepEqual(result.counts, { success: 1, failed: 0, not_found: 0, cancelled: 0 });
});

test('missing video reconnects by its poster after resolution and carousel reordering', async (t) => {
    const { runtime, token } = await setup(t);
    const missing = media(2, {
        type: 'video', resolvedUrl: '', previewUrl: 'https://cdninstagram.com/poster.jpg'
    });
    const first = await runtime.testing.downloadModalItems(true, token(), {
        items: [media(1), missing],
        async resolveItem() { return null; },
        async downloadFn() { return true; },
        async delayFn() {}
    });
    assert.equal(first.counts.not_found, 1);
    const retried = [];
    const result = await runtime.testing.downloadModalItems(false, token(), {
        retryOnly: true,
        items: [{ ...missing, index: 1, resolvedUrl: 'https://cdninstagram.com/video.mp4' }, media(1, { index: 2 })],
        async downloadFn(item) { retried.push(item.url); return true; },
        async delayFn() {}
    });
    assert.deepEqual(retried, ['https://cdninstagram.com/video.mp4']);
    assert.deepEqual(result.counts, { success: 2, failed: 0, not_found: 0, cancelled: 0 });
});

test('missing media without a poster reconnects only through its exact IMG or VIDEO element', async (t) => {
    const { runtime, token } = await setup(t);
    const element = { tagName: 'IMG' };
    const missing = media(2, { element, resolvedUrl: '', previewUrl: '' });
    await runtime.testing.downloadModalItems(true, token(), {
        items: [media(1), missing],
        async resolveItem() { return null; }, async downloadFn() { return true; }, async delayFn() {}
    });
    const retried = [];
    const result = await runtime.testing.downloadModalItems(false, token(), {
        retryOnly: true,
        items: [{ ...missing, index: 1, resolvedUrl: 'https://cdninstagram.com/newly-resolved.jpg' }, media(1, { index: 2 })],
        async downloadFn(item) { retried.push(item.url); return true; },
        async delayFn() {}
    });
    assert.deepEqual(retried, ['https://cdninstagram.com/newly-resolved.jpg']);
    assert.deepEqual(result.counts, { success: 2, failed: 0, not_found: 0, cancelled: 0 });
});

test('a single-tile download only fetches that index and keeps other tiles retryable', async (t) => {
    const { runtime, token } = await setup(t);
    const items = [media(1), media(2), media(3)];
    await runtime.testing.downloadModalItems(true, token(), {
        items,
        async downloadFn(item) { return !item.url.endsWith('item-2.jpg'); },
        async delayFn() {}
    });

    const single = [];
    const tile = await runtime.testing.downloadModalItems(false, token(), {
        items: items.map(item => ({ ...item, selected: false })),
        indexes: [2],
        async downloadFn(item) { single.push(item.url); return true; },
        async delayFn() {}
    });
    assert.deepEqual(single, ['https://cdninstagram.com/item-3.jpg']);
    assert.deepEqual(tile.results.map(result => result.status), ['success']);

    // The earlier failure of item 2 must survive the single-tile download.
    const retried = [];
    await runtime.testing.downloadModalItems(false, token(), {
        retryOnly: true,
        items,
        async downloadFn(item) { retried.push(item.url); return true; },
        async delayFn() {}
    });
    assert.deepEqual(retried, ['https://cdninstagram.com/item-2.jpg']);
});

test('a picker download carries each slot position to the filename, end to end', async (t) => {
    const names = [];
    const { runtime, token } = await setup(t, {
        downloadMedia(details) {
            names.push(details.name);
            queueMicrotask(() => details.onload());
            return { abort() {} };
        }
    });
    const postInfo = { author: 'author', postId: 'POST_BATCH', createdAt: new Date('2026-12-06T01:02:03Z') };
    // The same photo in slots 1 and 3 keeps both positions.
    const items = [
        media(1, { slotPosition: 1, postInfo }),
        media(2, { slotPosition: 2, postInfo }),
        media(3, { slotPosition: 3, postInfo, resolvedUrl: 'https://cdninstagram.com/item-1.jpg' })
    ];
    // Downloading in reverse proves the names follow position, not order.
    const result = await runtime.testing.downloadModalItems(false, token(), {
        items: items.slice().reverse(),
        async delayFn() {}
    });
    assert.deepEqual(result.counts, { success: 3, failed: 0, not_found: 0, cancelled: 0 });
    const prefix = 'author_20261206-010203Z_POST_BATCH_photo_';
    assert.deepEqual(names, [`${prefix}03.jpg`, `${prefix}02.jpg`, `${prefix}01.jpg`]);
});

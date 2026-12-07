import assert from 'node:assert/strict';
import test from 'node:test';

import {
    areMediaUrlsEquivalent,
    buildMediaRouteKey,
    getMediaUrlIdentity,
    mergeMediaUrlCache,
    transitionMediaRouteScope
} from '../../src/shared/route-media-state.js';

test('Instagram numbered assets match across the actual turtle poster CDN variants', () => {
    const path = '/v/t51.82787-15/798488607_17965197453180290_7424278811206328192_n.jpg';
    const cover = `https://scontent.cdninstagram.com${path}?stp=dst-jpg_e35_tt6&dl=1`;
    const poster = `https://instagram.ftpe8-2.fna.fbcdn.net${path}?stp=dst-jpg_e15_tt6&ig_cache_key=OTHER`;
    assert.equal(areMediaUrlsEquivalent(cover, poster), true);
    assert.equal(areMediaUrlsEquivalent(cover, poster.replace('798488607_', '798488608_')), false);
    assert.equal(areMediaUrlsEquivalent(cover, poster.replace('instagram.ftpe8-2.fna.fbcdn.net', 'attacker.example')), false);
    assert.equal(areMediaUrlsEquivalent('https://scontent.cdninstagram.com/photo.jpg', 'https://instagram.ftpe8-2.fna.fbcdn.net/photo.jpg'), false);
});

test('renditions of one Meta video asset match across hosts, paths and signatures', () => {
    const efg = (assetId, tag) => encodeURIComponent(btoa(JSON.stringify({
        vencode_tag: tag, xpv_asset_id: assetId, vi_usecase_id: 10099, duration_s: 20, urlgen_source: 'www'
    })));
    const feed = `https://scontent-tpe1-1.cdninstagram.com/o1/v/t2/f2/m86/AQOfeedrendition.mp4?efg=${efg(1234567890123, 'xpv_progressive.INSTAGRAM.FEED.C3.720.dash_baseline_1_v1')}&_nc_ht=x&oh=1&oe=2`;
    const player = `https://instagram.ftpe8-3.fna.fbcdn.net/o1/v/t16/f2/m69/AQOplayerrendition.mp4?efg=${efg(1234567890123, 'xpv_progressive.INSTAGRAM.CLIPS.C3.480.dash_baseline_3_v1')}&oh=9&oe=8`;
    const other = player.replace(efg(1234567890123, 'xpv_progressive.INSTAGRAM.CLIPS.C3.480.dash_baseline_3_v1'), efg(1234567890999, 'xpv_progressive.INSTAGRAM.CLIPS.C3.480.dash_baseline_3_v1'));
    assert.equal(areMediaUrlsEquivalent(feed, player), true);
    assert.equal(getMediaUrlIdentity(feed), getMediaUrlIdentity(player));
    assert.equal(areMediaUrlsEquivalent(feed, other), false);
    // A malformed or missing efg falls back to the URL itself.
    assert.equal(areMediaUrlsEquivalent(feed.replace(/efg=[^&]+/, 'efg=%%%'), player.replace(/efg=[^&]+/, 'efg=bm90LWpzb24')), false);
    // Images never borrow a video asset identity.
    const poster = `https://scontent-tpe1-1.cdninstagram.com/v/t51.2885-15/1_2_3_n.jpg?efg=${efg(1234567890123, 'image')}`;
    assert.equal(areMediaUrlsEquivalent(poster, feed), false);
});

test('route identity ignores tracking but preserves semantic query parameters', () => {
    assert.equal(
        buildMediaRouteKey('https://www.threads.com/search?utm_source=x&q=alpha'),
        'https://www.threads.com/search?q=alpha'
    );
    assert.notEqual(
        buildMediaRouteKey('https://www.threads.com/search?q=alpha'),
        buildMediaRouteKey('https://www.threads.com/search?q=beta')
    );
});

test('route transition treats initial scope as initialization and later changes as isolation boundaries', () => {
    assert.deepEqual(transitionMediaRouteScope({ routeKey: '' }, '/first'), {
        routeKey: '/first',
        changed: false
    });
    assert.deepEqual(transitionMediaRouteScope({ routeKey: '/first' }, '/second'), {
        routeKey: '/second',
        changed: true
    });
});

test('media identity ignores volatile CDN query fields and cache remains bounded', () => {
    const first = 'https://cdninstagram.com/media/photo.jpg?ig_cache_key=KEY&bytestart=0';
    const second = 'https://cdninstagram.com/media/photo.jpg?ig_cache_key=KEY&bytestart=100';
    assert.equal(areMediaUrlsEquivalent(first, second), true);
    assert.deepEqual(mergeMediaUrlCache([first], second, 1), [second]);
});

test('the default per-post media URL cache keeps only the newest 32 identities', () => {
    let cache = [];
    for (let index = 0; index <= 32; index += 1) {
        const url = `https://cdninstagram.com/media/photo.jpg?slot=${index}`;
        cache = mergeMediaUrlCache(cache, url);
    }
    assert.equal(cache.length, 32);
    assert.match(cache[0], /slot=32$/);
    assert.equal(cache.some((url) => /slot=0$/.test(url)), false);
});

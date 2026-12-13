import assert from 'node:assert/strict';
import test from 'node:test';

import { getModalItemOpenUrl } from '../../src/shared/media-dialog.js';

const poster = 'https://scontent.cdninstagram.com/v/t51/poster.jpg?stp=dst-jpg&oh=1';
const mp4 = 'https://scontent.cdninstagram.com/o1/v/t16/clip.mp4?efg=1&oh=2';

test('a video opens its playable file, not its poster', () => {
    assert.equal(getModalItemOpenUrl({ type: 'video', previewUrl: poster, resolvedUrl: mp4 }), mp4);
    assert.equal(getModalItemOpenUrl({ type: 'video', previewUrl: '', resolvedUrl: mp4 }), mp4);
});

test('a video without a known file URL falls back to its poster', () => {
    assert.equal(getModalItemOpenUrl({ type: 'video', previewUrl: poster, resolvedUrl: null }), poster);
    assert.equal(getModalItemOpenUrl({ type: 'video', previewUrl: poster, resolvedUrl: 'blob:https://www.threads.com/abc' }), poster);
});

test('a photo opens its own image', () => {
    assert.equal(getModalItemOpenUrl({ type: 'image', previewUrl: poster, resolvedUrl: poster }), poster);
    assert.equal(getModalItemOpenUrl({ type: 'image', previewUrl: '', resolvedUrl: poster }), poster);
});

test('nothing outside the media allowlist is opened', () => {
    assert.equal(getModalItemOpenUrl({ type: 'video', previewUrl: '', resolvedUrl: 'https://attacker.example/clip.mp4' }), '');
    assert.equal(getModalItemOpenUrl({ type: 'image', previewUrl: 'javascript:alert(1)' }), '');
    assert.equal(getModalItemOpenUrl({ type: 'video', previewUrl: mp4, resolvedUrl: '' }), '', 'a video URL is never opened as a poster');
    assert.equal(getModalItemOpenUrl(undefined), '');
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { element, extractor } from './post-text-dom-fixture.mjs';

const lineStyle = { lineHeight: '21px' };

// Threads draws a caption's blank line by splitting it into paragraph blocks
// with about half a line between them (observed: 10px at a 21px line).
function paragraphFixture(gap) {
    const root = element('article', { attributes: { 'data-post-id': 'MAIN_POST' }, top: 40, height: 400 });
    const header = element('div', { top: 92, height: 21 });
    header.append(
        element('a', { attributes: { href: '/@fixture_author' }, top: 92, height: 21 })
            .append(element('span', { text: 'fixture_author', attributes: { dir: 'auto' }, top: 92, height: 21 })),
        element('a', { attributes: { href: '/@fixture_author/post/MAIN_POST' }, top: 93, height: 19 })
            .append(element('time', { text: '2小時', top: 96, height: 14, style: { color: 'rgb(119, 119, 119)' } }))
    );
    const first = element('div', { top: 130, height: 42 })
        .append(element('span', { text: '第一段第一行\n第一段第二行', attributes: { dir: 'auto' }, top: 130, height: 42, style: lineStyle }));
    const secondTop = 172 + gap;
    const second = element('div', { top: secondTop, height: 21 })
        .append(element('span', { text: '第二段', attributes: { dir: 'auto' }, top: secondTop, height: 21, style: lineStyle }));
    const actionBar = element('div', { top: 360, height: 40 });
    root.append(header, first, second, actionBar);
    return { root, actionBar };
}

test('a paragraph gap between caption blocks is copied as a blank line', () => {
    const { root, actionBar } = paragraphFixture(10);
    assert.equal(extractor(root).extractPostBlockText(root, actionBar), '第一段第一行\n第一段第二行\n\n第二段');
});

test('caption blocks that touch, or sit only a few pixels apart, stay on consecutive lines', () => {
    for (const gap of [0, 6]) {
        const { root, actionBar } = paragraphFixture(gap);
        assert.equal(extractor(root).extractPostBlockText(root, actionBar), '第一段第一行\n第一段第二行\n第二段', `gap ${gap}`);
    }
});

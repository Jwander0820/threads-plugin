import assert from 'node:assert/strict';
import test from 'node:test';
import { element, extractor } from './post-text-dom-fixture.mjs';

const shim = (target) => `https://l.threads.com/?u=${encodeURIComponent(target)}&e=AT0fixture`;
const metadata = { color: 'rgb(119, 119, 119)' };

// Mirrors a pinned reply observed on Threads: a "Pinned" label above the
// author row, a caption ending in an inline link, then a link preview card
// (picture, site and title inside one flex link) above the action row.
function pinnedReplyWithCard({ pinned = true, card = true } = {}) {
    const root = element('article', { attributes: { 'data-post-id': 'REPLY_POST' }, top: 200, height: 460 });
    if (pinned) {
        root.append(element('div', { top: 233, height: 18 })
            .append(element('span', { text: '已釘選', attributes: { dir: 'auto' }, top: 233, height: 18, style: metadata })));
    }
    const header = element('div', { top: 259, height: 24 });
    header.append(
        element('a', { attributes: { href: '/@fixture_author' }, top: 259, height: 24 })
            .append(element('span', { text: 'fixture_author', attributes: { dir: 'auto' }, top: 259, height: 24 })),
        element('a', { attributes: { href: '/@fixture_author/post/REPLY_POST' }, top: 262, height: 18 })
            .append(element('time', { text: '4小時', top: 262, height: 18, style: metadata }))
    );
    const caption = element('div', { top: 287, height: 63 })
        .append(element('span', { attributes: { dir: 'auto' }, top: 287, height: 63, style: { display: 'block' } })
            .append(
                element('span', { text: '順便分享一下！\n喜歡看電影的人可以來做自己年度回顧喔～', top: 287, height: 42, style: { display: 'inline' } }),
                element('a', { text: 'films.cppdesigns.cc', attributes: { href: shim('https://films.cppdesigns.cc/') }, top: 329, height: 21, style: { display: 'inline' } })
            ));
    root.append(header, caption);
    if (card) {
        const cardLink = element('a', { attributes: { href: shim('https://films.cppdesigns.cc/') }, top: 362, height: 274, style: { display: 'flex' } });
        cardLink.append(
            element('img', { attributes: { src: 'https://scontent.cdninstagram.com/card.jpg' }, top: 362, height: 200 }),
            element('span', { text: 'films.cppdesigns.cc', attributes: { dir: 'auto' }, top: 575, height: 18, style: metadata }),
            element('span', { text: 'Films Wrapped 2026', attributes: { dir: 'auto' }, top: 600, height: 24 })
        );
        root.append(cardLink);
    }
    const actionBar = element('div', { top: 640, height: 40 });
    root.append(actionBar);
    return { root, actionBar };
}

const expected = '順便分享一下！\n喜歡看電影的人可以來做自己年度回顧喔～\nhttps://films.cppdesigns.cc/';

test('a label above the author row and a link preview card are not copied as post text', () => {
    const { root, actionBar } = pinnedReplyWithCard();
    assert.equal(extractor(root).extractPostBlockText(root, actionBar), expected);
});

test('the caption copies the same with or without the label and the card', () => {
    for (const options of [{ pinned: false }, { card: false }, { pinned: false, card: false }]) {
        const { root, actionBar } = pinnedReplyWithCard(options);
        assert.equal(extractor(root).extractPostBlockText(root, actionBar), expected, JSON.stringify(options));
    }
});

// Mirrors a reply in a profile's replies tab: a grey "Replying to @name" line
// right under the author row, then the reply text.
function replyWithContext({ labelColor = metadata.color, labelText = '正在回覆@black_cat_teacher' } = {}) {
    const root = element('article', { attributes: { 'data-post-id': 'REPLY_POST' }, top: 280, height: 200 });
    const header = element('div', { top: 296, height: 21 });
    header.append(
        element('a', { attributes: { href: '/@replier' }, top: 296, height: 21 })
            .append(element('span', { text: 'replier', attributes: { dir: 'auto' }, top: 296, height: 21 })),
        element('a', { attributes: { href: '/@replier/post/REPLY_POST' }, top: 296, height: 18 })
            .append(element('time', { text: '2小時', top: 296, height: 18, style: metadata }))
    );
    const label = element('div', { top: 318, height: 20 })
        .append(element('span', { text: labelText, attributes: { dir: 'auto' }, top: 318, height: 21, style: { color: labelColor } }));
    const body = element('div', { top: 341, height: 42 })
        .append(element('span', { text: '這點我其實也有跟別人討論過', attributes: { dir: 'auto' }, top: 341, height: 42 }));
    const actionBar = element('div', { top: 420, height: 40 });
    root.append(header, label, body, actionBar);
    return { root, actionBar };
}

test('the grey "replying to" line under the author row is not copied', () => {
    for (const labelText of ['正在回覆@black_cat_teacher', 'Replying to @black_cat_teacher', '@black_cat_teacher に返信']) {
        const { root, actionBar } = replyWithContext({ labelText });
        assert.equal(extractor(root).extractPostBlockText(root, actionBar), '這點我其實也有跟別人討論過', labelText);
    }
});

test('a first line of post text that mentions someone is kept', () => {
    const { root, actionBar } = replyWithContext({ labelColor: 'rgb(20, 20, 20)', labelText: '@friend 你看這個' });
    assert.equal(extractor(root).extractPostBlockText(root, actionBar), '@friend 你看這個\n這點我其實也有跟別人討論過');
});

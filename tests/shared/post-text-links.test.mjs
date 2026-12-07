import assert from 'node:assert/strict';
import test from 'node:test';
import { getRenderedPostText } from '../../src/shared/post-text.js';

const rect = { left: 0, top: 0, width: 320, height: 64, right: 320, bottom: 64 };
const shim = (target) => `https://l.threads.com/?u=${encodeURIComponent(target)}&e=AT0fixture`;
const link = (innerText, href) => ({
    innerText,
    getAttribute: (name) => name === 'href' ? href : null,
    matches: (selector) => selector === 'a[href]'
});
const body = (innerText, links) => ({
    innerText,
    getBoundingClientRect: () => rect,
    matches: () => false,
    closest: () => null,
    querySelectorAll: (selector) => selector === 'a[href]' ? links : []
});
const render = (element) => getRenderedPostText(element, { getComputedStyle: () => ({}) });

test('a shortened external link is copied as the full address it points to', () => {
    const youtube = 'https://youtu.be/qHfQF0HbaNA?si=wqG3wJ-hvSq0aFaX';
    const element = body('闘魂燃えたぜ\nyoutu.be/qHfQF…\ndoesdoesdoes.com', [
        link('youtu.be/qHfQF…', shim(youtube)),
        link('doesdoesdoes.com', shim('https://www.doesdoesdoes.com/'))
    ]);
    assert.equal(render(element), `闘魂燃えたぜ\n${youtube}\nhttps://www.doesdoesdoes.com/`);
});

test('a shortened link that points straight at another site is copied as its full address', () => {
    // Observed on Threads: Instagram links skip the l.threads.com redirect.
    const element = body('來抽阿龍親簽明信片\n\ninstagram.com/p/Dgh…', [
        link('instagram.com/p/Dgh…', 'https://www.instagram.com/p/DghVhCOSrMC/')
    ]);
    assert.equal(render(element), '來抽阿龍親簽明信片\n\nhttps://www.instagram.com/p/DghVhCOSrMC/');
});

test('links that stay on Threads, or name an account, keep their visible text', () => {
    const element = body('@friend 和 @friend 還有 @ig_friend', [
        link('@friend', '/@friend'),
        link('@friend', 'https://www.threads.com/@friend'),
        link('@ig_friend', 'https://www.instagram.com/ig_friend/')
    ]);
    assert.equal(render(element), '@friend 和 @friend 還有 @ig_friend');
});

test('mentions, tags and links labelled with other words keep their visible text', () => {
    const element = body('謝謝 @hoho_drinks #旅行 看我的網站', [
        link('@hoho_drinks', '/@hoho_drinks'),
        link('#旅行', '/search?q=%E6%97%85%E8%A1%8C&serp_type=tags'),
        link('看我的網站', shim('https://example.com/page'))
    ]);
    assert.equal(render(element), '謝謝 @hoho_drinks #旅行 看我的網站');
});

test('a link whose redirect target cannot be read keeps its visible text', () => {
    const element = body('youtu.be/abc…', [
        link('youtu.be/abc…', 'https://l.threads.com/?u=%E0%A4%A'),
        link('javascript', shim('javascript:alert(1)'))
    ]);
    assert.equal(render(element), 'youtu.be/abc…');
});

test('the same shortened text appearing twice is replaced in order, once per link', () => {
    const first = 'https://youtu.be/first111?si=a';
    const second = 'https://youtu.be/second22?si=b';
    const element = body('youtu.be/… 和 youtu.be/…', [
        link('youtu.be/…', shim(first)),
        link('youtu.be/…', shim(second))
    ]);
    assert.equal(render(element), `${first} 和 ${second}`);
});

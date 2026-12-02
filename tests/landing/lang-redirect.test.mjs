import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const LANDING = new URL('../../docs/landing/', import.meta.url);
const SCRIPT = readFileSync(new URL('lang-redirect.js', LANDING), 'utf8');

// Runs the real demo-site script against a fake browser and returns where it sent
// the visitor, or null when it stayed on the page.
function visit({ pageLang, other = 'OTHER/', languages, language, userAgent = 'Mozilla/5.0 Chrome/140' }) {
    let target = null;
    vm.runInNewContext(SCRIPT, {
        document: { documentElement: { lang: pageLang, getAttribute: (name) => (name === 'data-other-lang' ? other : null) } },
        navigator: { languages, language: language ?? languages?.[0], userAgent },
        location: { search: '?ref=share', hash: '#demo', replace: (url) => { target = url; } }
    });
    return target;
}

test('the Chinese page sends visitors whose first preferred language is not Chinese to English', () => {
    assert.equal(visit({ pageLang: 'zh-Hant', languages: ['en-US', 'en'] }), 'OTHER/?ref=share#demo');
    assert.equal(visit({ pageLang: 'zh-Hant', languages: ['ja-JP'] }), 'OTHER/?ref=share#demo');
    // English ahead of Chinese means English.
    assert.equal(visit({ pageLang: 'zh-Hant', languages: ['en-US', 'zh-TW'] }), 'OTHER/?ref=share#demo');
});

test('the Chinese page keeps every Chinese-first visitor', () => {
    for (const languages of [['zh-TW', 'en'], ['zh-CN'], ['zh-HK'], ['zh'], ['ZH-tw'], ['ja', 'zh-TW']]) {
        assert.equal(visit({ pageLang: 'zh-Hant', languages }), null, languages.join(','));
    }
});

test('the English page sends Chinese-first visitors back and keeps everyone else', () => {
    assert.equal(visit({ pageLang: 'en', languages: ['zh-TW'] }), 'OTHER/?ref=share#demo');
    assert.equal(visit({ pageLang: 'en', languages: ['zh-CN', 'en'] }), 'OTHER/?ref=share#demo');
    assert.equal(visit({ pageLang: 'en', languages: ['en-US'] }), null);
    assert.equal(visit({ pageLang: 'en', languages: ['ja-JP'] }), null);
});

test('crawlers and link-preview bots stay on the page they requested', () => {
    for (const userAgent of ['Googlebot/2.1', 'bingbot/2.0', 'facebookexternalhit/1.1', 'Slurp', 'Embedly']) {
        assert.equal(visit({ pageLang: 'zh-Hant', languages: ['en-US'], userAgent }), null, userAgent);
    }
});

test('a missing language list falls back to navigator.language, and a page without a counterpart never moves', () => {
    assert.equal(visit({ pageLang: 'zh-Hant', languages: [], language: 'en-US' }), 'OTHER/?ref=share#demo');
    assert.equal(visit({ pageLang: 'zh-Hant', languages: undefined, language: 'zh-TW' }), null);
    assert.equal(visit({ pageLang: 'zh-Hant', languages: ['en-US'], other: null }), null);
});

test('every demo page loads the redirect and points at its language counterpart', () => {
    const pages = {
        'index.html': ['zh-Hant', 'en/', 'lang-redirect.js'],
        'en/index.html': ['en', '../', '../lang-redirect.js'],
        'privacy.html': ['zh-Hant', 'en/privacy.html', 'lang-redirect.js'],
        'en/privacy.html': ['en', '../privacy.html', '../lang-redirect.js']
    };
    for (const [file, [lang, other, script]] of Object.entries(pages)) {
        const html = readFileSync(new URL(file, LANDING), 'utf8');
        assert.match(html, new RegExp(`<html lang="${lang}" data-other-lang="${other.replace(/[./]/g, '\\$&')}">`), file);
        assert.ok(html.includes(`<script src="${script}"></script>`), file);
    }
});

import assert from 'node:assert/strict';
import test from 'node:test';

import { detectPageTheme } from '../../src/shared/media-dialog.js';

// Builds just enough of a page for the media picker's theme detection: the colour
// each element paints, the root element's classes and data-theme, and the OS setting.
function page({ body, root, rootClasses = [], dataTheme, prefersDark = false, computedStyle = true } = {}) {
    const bodyElement = { name: 'body' };
    const rootElement = {
        name: 'root',
        classList: { contains: (name) => rootClasses.includes(name) },
        dataset: dataTheme ? { theme: dataTheme } : {}
    };
    const colours = new Map([[bodyElement, body], [rootElement, root]]);
    return {
        document: { body: bodyElement, documentElement: rootElement },
        window: {
            ...(computedStyle ? { getComputedStyle: (element) => ({ backgroundColor: colours.get(element) }) } : {}),
            matchMedia: (query) => ({ matches: query === '(prefers-color-scheme: dark)' && prefersDark })
        }
    };
}

const theme = (options) => {
    const { document, window } = page(options);
    return detectPageTheme(document, window);
};

test('the picker follows the colour the Threads page actually paints', () => {
    assert.equal(theme({ body: 'rgb(16, 16, 16)' }), 'dark');
    assert.equal(theme({ body: 'rgb(255, 255, 255)' }), 'light');
    // Modern space-separated syntax is read too.
    assert.equal(theme({ body: 'rgb(24 24 24)' }), 'dark');
    // The painted page wins over a contradicting OS preference.
    assert.equal(theme({ body: 'rgb(255, 255, 255)', prefersDark: true }), 'light');
});

test('a transparent body falls through to the root element background', () => {
    assert.equal(theme({ body: 'rgba(0, 0, 0, 0)', root: 'rgb(16, 16, 16)' }), 'dark');
    assert.equal(theme({ body: 'transparent', root: 'rgb(250, 250, 250)' }), 'light');
    // Mostly see-through colours do not decide the theme.
    assert.equal(theme({ body: 'rgba(255, 255, 255, 0.2)', root: 'rgb(16, 16, 16)' }), 'dark');
});

test('without a painted background, known Threads and site theme markers decide', () => {
    const none = { body: 'rgba(0, 0, 0, 0)', root: 'rgba(0, 0, 0, 0)' };
    assert.equal(theme({ ...none, rootClasses: ['__fb-dark-mode'] }), 'dark');
    assert.equal(theme({ ...none, rootClasses: ['__fb-light-mode'], prefersDark: true }), 'light');
    assert.equal(theme({ ...none, dataTheme: 'dark' }), 'dark');
    assert.equal(theme({ ...none, dataTheme: 'light', prefersDark: true }), 'light');
});

test('with no other signal the picker follows the operating-system preference', () => {
    const none = { body: 'rgba(0, 0, 0, 0)', root: 'rgba(0, 0, 0, 0)' };
    assert.equal(theme({ ...none, prefersDark: true }), 'dark');
    assert.equal(theme({ ...none, prefersDark: false }), 'light');
});

test('missing browser APIs never throw and fall back to light', () => {
    assert.equal(theme({ computedStyle: false, prefersDark: true }), 'dark');
    assert.equal(detectPageTheme(undefined, undefined), 'light');
    assert.equal(detectPageTheme({}, {}), 'light');
});

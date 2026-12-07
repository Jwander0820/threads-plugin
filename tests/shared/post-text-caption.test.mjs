import assert from 'node:assert/strict';
import test from 'node:test';
import { preferAuthoredCaption } from '../../src/shared/post-text.js';
import { collectPostCaptions } from '../../src/shared/post-model.js';

const caption = '第一段\n\n\n 第二段 https://youtu.be/qHfQF0HbaNA?si=abc\n\n最後';

test('the caption as written is copied when the page shows the same text', () => {
    const shown = '第一段\n\n第二段 https://youtu.be/qHfQF0HbaNA?si=abc\n最後';
    assert.equal(preferAuthoredCaption(shown, caption), caption);
});

test('a short label the page draws beside the caption does not stop the caption being used', () => {
    assert.equal(preferAuthoredCaption(`已釘選\n\n${caption}`, caption), caption);
    assert.equal(preferAuthoredCaption(`正在回覆@someone\n${caption}`, caption), caption);
});

test('the full caption is copied when the page shows only its beginning', () => {
    assert.equal(preferAuthoredCaption('第一段\n第二段 https://youtu…', caption), caption);
});

test('a translation, other text or a missing caption keeps what the page shows', () => {
    assert.equal(preferAuthoredCaption('First paragraph', caption), 'First paragraph');
    const longerText = `第一段
${'不屬於這則貼文原文的另一段長內容，'.repeat(4)}`;
    assert.equal(preferAuthoredCaption(longerText, '第一段'), longerText);
    assert.equal(preferAuthoredCaption('畫面文字', ''), '畫面文字');
    assert.equal(preferAuthoredCaption('短', '短文字很長'), '短');
});

test('captions are collected per post code, quoted posts included', () => {
    const captions = collectPostCaptions({
        data: [{
            code: 'OUTER123', caption: { text: '外層' },
            text_post_app_info: { share_info: { quoted_post: { code: 'QUOTED45', caption: { text: '被引用' } } } }
        }, { code: 'NOCAPTN', caption: null }, { id: '123456', caption: { text: '沒有貼文代碼' } }]
    });
    assert.deepEqual([...captions], [['OUTER123', '外層'], ['QUOTED45', '被引用']]);
});

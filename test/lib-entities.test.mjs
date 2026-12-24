// 來源說明文字的 HTML 實體要在資料清理層解掉，不能印到頁面上（2026-12-24：坂本龍一「1952&ndash;2023」）
import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeEntities } from '../src/lib/entities.mjs';
import { stripHtml } from '../transform/normalize/_lib.mjs';
import { blurbOf } from '../src/lib/inspire.mjs';

test('decodeEntities：標點、數字編碼、帶符號字母', () => {
  assert.equal(decodeEntities('1952&ndash;2023'), '1952–2023');
  assert.equal(decodeEntities('&#12300;觀音&#12301;&#x300A;聽時&#x300B;'), '「觀音」《聽時》');
  assert.equal(decodeEntities('caf&eacute; &Ouml;l &scaron; &Oslash; &Omicron;'), 'café Öl š Ø Ο');
  assert.equal(decodeEntities('14:00&#160;入場&nbsp;免費'), '14:00 入場 免費');
  assert.equal(decodeEntities('A&middot;B&times;C&hellip;&rarr;'), 'A·B×C…→');
});

test('decodeEntities：重複編碼解得開，但不會生出標籤；認不得的原樣留著', () => {
  assert.equal(decodeEntities('1952&amp;ndash;2023'), '1952–2023');
  assert.equal(decodeEntities('R&amp;B'), 'R&B');
  assert.equal(decodeEntities('&amp;lt;script&amp;gt;'), '&lt;script&gt;');
  assert.equal(decodeEntities('&notathing;'), '&notathing;');
  assert.equal(decodeEntities('https://a.tw/?x=1&copy=2&lang=zh'), 'https://a.tw/?x=1&copy=2&lang=zh');
  assert.equal(decodeEntities('&#0;&#55296;&#99999999;'), '&#0;&#55296;&#99999999;');
  assert.equal(decodeEntities(null), '');
});

test('清理層與卡片摘要都不留實體', () => {
  assert.equal(stripHtml('<p>坂本龍一（1952&ndash;2023）</p>'), '坂本龍一（1952–2023）');
  assert.equal(blurbOf('本展回顧坂本龍一（1952&ndash;2023）自 2000 年代以來開創性的藝術實踐。'), '本展回顧坂本龍一（1952–2023）自 2000 年代以來開創性的藝術實踐。');
});

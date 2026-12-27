// 首屏先答的幾行（src/lib/first-answers.mjs、overrides/event-first-answers.json）
import test from 'node:test';
import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import { firstAnswer } from '../src/lib/first-answers.mjs';

const { answers } = JSON.parse(await readFile(new URL('../overrides/event-first-answers.json', import.meta.url), 'utf-8'));

test('首屏答案：每筆都對得到活動頁，附官方出處與查證日', async () => {
  for (const [slug, a] of Object.entries(answers)) {
    await access(new URL(`../src/data/events/${encodeURIComponent(slug)}.md`, import.meta.url));
    assert.match(a.checkedAt, /^\d{4}-\d{2}-\d{2}$/, slug);
    assert.ok(a.sources.length, `${slug} 沒有出處`);
    for (const [label, url] of a.sources) assert.ok(label && /^https:\/\//.test(url), slug);
    for (const [k, v] of a.rows) assert.ok(['時間', '地點', '卡司', '交通'].includes(k) && v, `${slug} ${k}`);
  }
});
test('首屏答案：沒登記、已結束的不顯示', () => {
  const answers = { a: { checkedAt: '2026-12-27', rows: [['時間', 'x']], sources: [['s', 'https://x']] } };
  assert.equal(firstAnswer('a', { answers }).checked, '12/27');
  assert.equal(firstAnswer('a', { answers, ended: true }), null);
  assert.equal(firstAnswer('toString', { answers }), null);
});

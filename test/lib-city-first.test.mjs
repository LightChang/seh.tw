// 先選縣市的清單（/category/音樂）：src/lib/city-first.mjs、hubs.mjs 的 upcomingByCity／rowsForCityPicker。
import test from 'node:test';
import assert from 'node:assert/strict';
import { cityFirst } from '../src/lib/city-first.mjs';
import { upcomingByCity, rowsForCityPicker } from '../src/lib/hubs.mjs';

const now = Date.parse('2026-12-23T09:00+08:00');
const row = (slug, at, city = '臺北市', extra = {}) => ({ slug, title: slug, cat: '音樂', venue: '館', city, at, end: null, dateOnly: false, ...extra });

test('同一活動同一縣市一列、巡演各縣市一列；過期不列；長檔期排到 running', () => {
  const r = upcomingByCity([
    row('巡演', '2026-12-26T19:30', '高雄市'),
    row('巡演', '2026-12-25T19:30'), row('巡演', '2026-12-24T19:30'),
    row('過期', '2026-12-22T19:30'),
    row('長檔', '2026-12-01T00:00', '臺南市', { end: '2026-12-31', dateOnly: true }),
    // 已開跑但後面還有場次：算有場次，不算 running
    row('混合', '2026-12-01T00:00', '臺中市', { end: '2026-12-31', dateOnly: true }), row('混合', '2026-12-30T19:30', '臺中市'),
  ], now);
  assert.deepEqual(r.list.map((e) => [e.slug, e.city, e.at, e.n]), [
    ['巡演', '臺北市', '2026-12-24T19:30', 2], ['巡演', '高雄市', '2026-12-26T19:30', 1], ['混合', '臺中市', '2026-12-30T19:30', 1],
  ]);
  assert.deepEqual(r.running.map((e) => e.slug), ['長檔']);
  assert.equal(r.cities.reduce((s, [, n]) => s + n, 0), 4);
});

test('場次少的縣市排在後面也印得到，但先藏起來', () => {
  const list = [...Array(5)].map((_, i) => ({ slug: `a${i}`, city: '臺北市' })).concat({ slug: 'b', city: '金門縣' });
  assert.deepEqual(rowsForCityPicker(list, 2, 3).map((e) => [e.slug, e.show]), [['a0', true], ['a1', true], ['a2', false], ['b', false]]);
});

test('只有音樂用這個版型；標題摘要的數字由場次算，取消的不算', () => {
  assert.equal(cityFirst('戲劇', [], now), null);
  const p = cityFirst('音樂', [row('甲', '2026-12-24T19:30'), row('乙', '2027-01-20T19:30', '高雄市'), row('丙', '2026-12-24T19:30', '臺中市', { status: 'cancelled' })], now);
  assert.equal(p.title, '附近的音樂會：2026 年 12 月各縣市音樂節目表｜seh');
  assert.match(p.description, /目前 2 個縣市有場次：高雄 1 個、臺北 1 個。|目前 2 個縣市有場次：臺北 1 個、高雄 1 個。/);
  assert.match(p.description, /接下來 7 天（到 12\/29）有 1 個/);
  assert.equal(cityFirst('音樂', [], now).description, '選縣市就能看附近的音樂會。依日期列出時間、縣市與場館，每天更新。');
});

// 臺南市政府熱門活動 RSS 的正規化（transform/normalize/tainan-city-hot-events.mjs）
import test from 'node:test';
import assert from 'node:assert/strict';
import { toRecord, eventDay } from '../transform/normalize/tainan-city-hot-events.mjs';

const row = (title, pubDate = 'Thu, 17 Dec 2026 06:30:00 GMT') => ({ title, pubDate, link: 'https://www.tainan.gov.tw/News_Content.aspx?n=13372&s=8852050', description: '<p>內容</p>' });

test('台南熱門活動：標題寫明日期與地點的收，年份取系列名', () => {
  const r = toRecord(row('2027耶誕跨年系列活動-12/31台南好YOUNG跨年晚會(永華市政中心西側廣場)'), 't');
  assert.equal(r.title, '2027台南好YOUNG跨年晚會');
  assert.equal(r._sourceRecordId, '8852050');
  assert.deepEqual([r.sessions[0].startAt, r.sessions[0].venueNameRaw, r.sessions[0].district], ['2026-12-31', '永華市政中心西側廣場', '安平區']);
});
test('台南熱門活動：徵才一覽、藝文展公告、接上之前辦完的不收', () => {
  for (const t of ['近期徵才活動一覽表 更新日期 115/12/21', '臺南市政府民治市政中心藝文展：陳純蘭．璀璨重生創藝展',
    '12/5「2026幸福臺南耶誕點燈」邀您齊赴冬日歡樂盛會', '2027耶誕跨年系列活動-12/24搖滾耶誕演唱會(永華市政中心西側廣場)']) assert.equal(toRecord(row(t), 't'), null, t);
});
test('台南熱門活動：沒列過的地點只給名稱，不給座標', () => {
  const s = toRecord(row('1/16測試音樂會(某某公園)'), 't').sessions[0];
  assert.deepEqual([s.startAt, s.lat, s.city], ['2027-01-16', undefined, '臺南市']);
});
test('台南熱門活動：12 月公告 1 月的活動算隔年', () => {
  assert.equal(eventDay(1, 3, 'Thu, 17 Dec 2026 06:30:00 GMT'), '2027-01-03');
  assert.equal(eventDay(12, 31, 'Thu, 17 Dec 2026 06:30:00 GMT'), '2026-12-31');
});

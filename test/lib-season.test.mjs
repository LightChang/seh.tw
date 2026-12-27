// 檔期清單（src/lib/season.mjs）與主管機關活動頁網址（src/lib/official-page.mjs）
import test from 'node:test';
import assert from 'node:assert/strict';
import { isLantern, lanternEvents, newYearEvents, monthSeason, homeSeason } from '../src/lib/season.mjs';
import { officialPage } from '../src/lib/official-page.mjs';

const at = (s) => Date.parse(`${s}+08:00`);
const row = (title, start, end = null) => ({ slug: title, title, city: '臺北市', venue: '', at: start, end, status: 'scheduled' });
const rows = [
  row('《好年》新年音樂會', '2027-01-03T19:30'),
  row('2027台東跨年晚會', '2026-12-31T17:30', '2027-01-01T01:00'),
  row('跨年度志工招募', '2026-09-01T00:00', '2027-01-31'),
  row('2027月津港燈節', '2027-02-07T00:00', '2027-03-08'),
  row('2027高雄燈會', '2027-01-23T00:00', '2027-02-14'),
  row('2027台灣燈會', '2027-02-20T00:00', '2027-03-07'),
];

test('跨年：晚會排最前，早就開始的長期活動不算', () => {
  assert.deepEqual(newYearEvents(rows, 2027, at('2026-12-22T12:00')).map((d) => d.title), ['2027台東跨年晚會', '《好年》新年音樂會']);
});
test('月曆：12、1 月是跨年，過了元旦檔期的 1 月換成春節；2 月收得到 1 月開始的燈會；其他月份沒有', () => {
  const now = at('2026-12-22T12:00');
  assert.match(monthSeason(rows, 2026, 12, now).titleWord, /^2027 跨年/);
  assert.match(monthSeason(rows, 2027, 1, now).titleWord, /^2027 元旦/);
  assert.match(monthSeason(rows, 2027, 1, at('2027-01-10T12:00')).titleWord, /春節/);
  assert.equal(monthSeason(rows, 2027, 2, now).items.length, 3);
  assert.equal(monthSeason(rows, 2027, 5, now), null);
});
test('燈會頁互連：只收燈會、元宵，已結束的不列', () => {
  assert.equal(isLantern(row('2026台南聖誕燈節', '2026-11-27T00:00')), false);
  assert.deepEqual(lanternEvents(rows, 2027, at('2026-12-27T12:00')).map((d) => d.title), ['2027高雄燈會', '2027月津港燈節', '2027台灣燈會']);
  assert.deepEqual(lanternEvents(rows, 2027, at('2027-02-20T12:00')).map((d) => d.title), ['2027月津港燈節', '2027台灣燈會']);
});
test('首頁：不到 3 個不出現，1/2 起換成燈會', () => {
  assert.equal(homeSeason(rows, at('2026-12-22T12:00')), null);
  assert.equal(homeSeason(rows, at('2027-01-02T00:10')).items.length, 3);
  assert.equal(homeSeason(rows, at('2027-06-01T12:00')), null);
});
test('官方活動頁：核對過的機關才組網址，觀光署編號保留前導 0', () => {
  const s = (recordId, id = 'twtourism-events') => [{ id, recordId }];
  assert.equal(officialPage(s('Event_387000000A_010483')), 'https://travel.taichung.gov.tw/zh-tw/event/activitydetail/10483');
  assert.equal(officialPage(s('Event_A15010000H_081886')), 'https://www.taiwan.net.tw/m1.aspx?sNo=0001019&lid=081886');
  assert.equal(officialPage(s('Event_376420000A_000385')), undefined);
  assert.equal(officialPage(s('Event_387000000A_010483', 'moc-events')), undefined);
  assert.equal(officialPage(), undefined);
});

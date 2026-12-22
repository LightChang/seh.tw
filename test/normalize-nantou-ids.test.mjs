// 南投藝文活動：CSV 沒有「序號」欄也要產得出記錄；同一活動換列序、改地點寫法，ID 不變。
import test from 'node:test';
import assert from 'node:assert/strict';
import { nantouKey } from '../transform/normalize/nantou-arts-events.mjs';
import { assignStableIds } from '../transform/normalize/_lib.mjs';

const rec = (title, day, venueNameRaw) => ({ _source: 'nantou-arts-events', title, sessions: [{ startAt: `${day}T09:00:00+08:00`, venueNameRaw }] });

test('南投：內容鍵 ID 不受列序與地點寫法影響，舊 ID 由對照表接住', () => {
  const a = assignStableIds([rec('甲展', '2026-12-01', '文化園區'), rec('乙展', '2026-12-05', '演藝廳')], nantouKey, { '甲展|2026-12-01': '56' });
  const b = assignStableIds([rec('乙展', '2026-12-05', '演藝廳 1F'), rec('甲 展', '2026-12-01', '文化園區')], nantouKey, { '甲展|2026-12-01': '56' });
  assert.equal(a[0]._sourceRecordId, '56');
  assert.equal(b[1]._sourceRecordId, '56');
  assert.ok(a[1]._sourceRecordId);
  assert.equal(a[1]._sourceRecordId, b[0]._sourceRecordId);
});

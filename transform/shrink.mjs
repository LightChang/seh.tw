// transform/shrink.mjs
// 縮水保護擋下一份抓取時，講清楚「少了什麼、多半是為什麼」。
// 2026-12-22 起：文化部改成不再回傳已結束的活動，1727 → 502 筆被擋了 12 週，只有 log 裡一行，
// 站上少了近 700 筆未結束活動沒人知道。擋可以，不能無聲（告警在 ops/source-alerts.mjs）。

const DATE_RE = /\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})/g;

/** 這筆 raw 裡最晚的日期（YYYY-MM-DD）；看不出日期回 null。 */
export function lastDate(record) {
  let max = null;
  for (const m of JSON.stringify(record).matchAll(DATE_RE)) {
    const d = `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
    if (!max || d > max) max = d;
  }
  return max;
}

/** 兩份都有、而且各自幾乎不重複的欄位，當識別碼用；找不到回 null。 */
function identityKey(prev, next) {
  const uniq = (rows, k) => new Set(rows.map((r) => r?.[k]).filter((v) => typeof v === 'string' || typeof v === 'number')).size / rows.length;
  if (!prev.length || !next.length) return null;
  return Object.keys(prev[0] ?? {}).find((k) => uniq(prev, k) >= 0.95 && uniq(next, k) >= 0.95) ?? null;
}

/**
 * @returns {{prev: number, count: number, prevOngoing: number|null, missingOngoing: number|null, guess: string}}
 */
export function diagnoseShrink(prevRows, nextRows, today) {
  const base = { prev: prevRows.length, count: nextRows.length, prevOngoing: null, missingOngoing: null };
  if (!nextRows.length) return { ...base, guess: '這次一筆都沒有：來源下架、改版或抓取失敗' };
  const dated = prevRows.map((r) => [r, lastDate(r)]);
  if (dated.filter(([, d]) => d).length < prevRows.length * 0.5) return { ...base, guess: '資料看不出日期，無法分辨是來源變少還是沒抓完整' };
  const ongoing = dated.filter(([, d]) => d && d >= today).map(([r]) => r);
  const key = identityKey(prevRows, nextRows);
  const have = key ? new Set(nextRows.map((r) => r[key])) : null;
  const missing = have
    ? ongoing.filter((r) => !have.has(r[key])).length
    : Math.max(0, ongoing.length - nextRows.filter((r) => (lastDate(r) ?? '') >= today).length);
  const guess = missing <= Math.max(1, ongoing.length * 0.05)
    ? '少掉的幾乎都是已結束的活動，多半是來源改成不回傳舊資料；確認後用 --accept-shrink 放行'
    : '還沒結束的也少了，多半是這次沒抓完整，或來源改版';
  return { ...base, prevOngoing: ongoing.length, missingOngoing: missing, guess };
}

/**
 * 縮水時的沿用（2026-12-25）：這次抓到的照收，上次有、這次沒有、而且還沒結束的那幾筆沿用到活動結束。
 * 文化部 12-21 起整個少了 OPENTIX 一家供稿（656 筆未來場次），整份擋下會連其他供稿的新活動也進不來。
 * 沿用的筆到了結束日就不再帶，所以來源真的停供時會自己收斂，不會永遠留著。
 * 認不出識別碼、或上一份看不出日期時回 null（照舊整份擋下）。
 * @returns {{rows: object[], carried: number}|null}
 */
export function carryOverOngoing(prevRows, nextRows, today) {
  if (!nextRows.length) return null;
  const key = identityKey(prevRows, nextRows);
  if (!key) return null;
  const have = new Set(nextRows.map((r) => r[key]));
  const keep = prevRows.filter((r) => !have.has(r[key]) && (lastDate(r) ?? '') >= today);
  return { rows: [...nextRows, ...keep], carried: keep.length };
}

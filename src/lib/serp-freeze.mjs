// 模板改版時暫時維持舊樣子的頁（overrides/serp-freeze.json，說明在檔內）。
// 以建置當下的台灣日期判斷：今天 ≤ 到期日就是凍結中。
import freeze from '../../overrides/serp-freeze.json' with { type: 'json' };

const PAGES = freeze.pages ?? {};

/** path 例：/venue/文山劇場、/event/OPEN-夢想音樂節（未編碼）。todayTW：YYYY-MM-DD。 */
export function isFrozen(path, todayTW, pages = PAGES) {
  const until = pages[path];
  return Boolean(until && todayTW <= until);
}

export function twToday(now = Date.now()) {
  return new Date(now + 8 * 3600e3).toISOString().slice(0, 10);
}

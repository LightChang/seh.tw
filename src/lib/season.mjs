// 檔期活動（跨年元旦、寒假、春節元宵）的清單：首頁、月曆頁、縣市頁共用。
// 只看活動名稱與場次日期，不補寫任何活動事實。檔期由日期決定，過了自動換下一檔、沒有就不出現。
import { midnight } from './format.mjs';
import { tsOf, tsEndOf } from './day-lists.mjs';
import { isCancelled } from './home-picks.mjs';

const twDay = (t) => new Date(t + 8 * 3600e3).toISOString().slice(0, 10);
/** 跨年夜的晚會、演唱會排最前面：搜「跨年」的人先找這個 */
export const isEve = (d) => /跨年/.test(d.title) && d.at.slice(5, 10) === '12-31';

/** 名稱符合 re、與 [from, to]（台灣日期，含頭尾）有重疊、還沒結束的活動，一個活動一列 */
function pick(rows, re, from, to, now) {
  const t0 = midnight(now);
  const seen = new Map();
  for (const d of rows) {
    if (!re.test(d.title) || isCancelled(d)) continue;
    const ts = tsOf(d), end = tsEndOf(d) ?? ts;
    if (end < t0 || twDay(end) < from || twDay(ts) > to || seen.has(d.slug)) continue;
    seen.set(d.slug, d);
  }
  return [...seen.values()];
}

/** 跨年與元旦：y 是新的那一年（2027 → 2026-12-28 到 2027-01-05） */
export function newYearEvents(rows, y, now) {
  return pick(rows, /跨年|元旦|新年(城|音樂會|市集)|迎晨曦/, `${y - 1}-12-28`, `${y}-01-05`, now)
    .filter((d) => d.at.slice(0, 10) >= `${y - 1}-12-20`)
    .sort((a, b) => isEve(b) - isEve(a) || a.at.localeCompare(b.at) || a.title.localeCompare(b.title));
}
/** 春節、元宵燈會：1/15 到 3/10 之間 */
export function springEvents(rows, y, now) {
  return pick(rows, /春節|新春|燈會|燈節|元宵|蜂炮|擺暝|櫻花/, `${y}-01-15`, `${y}-03-10`, now)
    .filter((d) => d.at.slice(0, 10) >= `${y}-01-10`)
    .sort((a, b) => a.at.localeCompare(b.at) || a.title.localeCompare(b.title));
}

/** 燈會、元宵活動頁彼此互連用：名稱帶燈會、燈節、元宵、蜂炮的 */
export const isLantern = (d) => /燈會|燈節|元宵|蜂炮/.test(d.title) && !/聖誕|耶誕/.test(d.title);
export const lanternEvents = (rows, y, now) => springEvents(rows, y, now).filter(isLantern);

/** 月曆頁上方那一塊：12、1 月是跨年元旦，2 月是春節燈會；沒有活動回 null */
export function monthSeason(rows, y, m, now) {
  const ny = m === 12 ? y + 1 : m === 1 ? y : 0;
  if (ny) {
    const items = newYearEvents(rows, ny, now);
    if (items.length) return { heading: `${ny} 跨年與元旦活動`, titleWord: m === 12 ? `${ny} 跨年晚會、元旦活動一覽` : `${ny} 元旦、新年活動一覽`, word: '跨年、元旦', items };
  }
  if (m === 1 || m === 2) {
    const items = springEvents(rows, y, now);
    if (items.length) return { heading: `${y} 春節與元宵燈會`, titleWord: `${y} 春節、元宵燈會一覽`, word: '春節、元宵', items };
  }
  return null;
}

/** 首頁的檔期區塊：12/10–1/1 跨年，1/2–3/8 春節燈會；其他時候或不到 3 個活動回 null */
export function homeSeason(rows, now) {
  const [y, m, d] = twDay(now).split('-').map(Number);
  const md = m * 100 + d;
  if (md >= 1210 || md === 101) {
    const ny = m === 12 ? y + 1 : y;
    const items = newYearEvents(rows, ny, now);
    return items.length < 3 ? null : { kicker: '跨年與元旦', heading: `${ny} 跨年去哪裡？`, items, href: `/calendar/${ny - 1}-12` };
  }
  if (md >= 102 && md <= 308) {
    const items = springEvents(rows, y, now);
    return items.length < 3 ? null : { kicker: '春節與元宵', heading: `${y} 過年、看燈會去哪裡？`, items, href: `/calendar/${y}-02` };
  }
  return null;
}

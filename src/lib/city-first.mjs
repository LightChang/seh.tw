// 「附近的○○」這種搜尋：先選縣市、再依日期看。純函式，頁面（category/[cat].astro ＋ CityFirstList.astro）只排版。
// 頁面不要定位權限；文字裡的數字全部由傳進來的場次算，沒有的不寫。
import { midnight, mdShort } from './format.mjs';
import { upcomingByCity, rowsForCityPicker, cityShort } from './hubs.mjs';
import { isCancelled } from './home-picks.mjs';

const DAY = 86400000;
/** 用這個版型的類型 → 搜尋的人怎麼叫它。要加類型先看有沒有「附近的○○」的搜尋量。 */
export const CITY_FIRST = { 音樂: '音樂會' };
/** 沒選縣市時列幾個；選了縣市最多列幾個（再多就連到縣市頁） */
export const FIRST = 40, PER_CITY = 30;

export function cityFirst(cat, rows, now) {
  const noun = CITY_FIRST[cat];
  if (!noun) return null;
  const { list, running, cities } = upcomingByCity(rows, now, (d) => !isCancelled(d));
  const tw = new Date(now + 8 * 3600e3);
  const ym = `${tw.getUTCFullYear()} 年 ${tw.getUTCMonth() + 1} 月`;
  const t7 = midnight(now) + 7 * DAY;
  const week = list.filter((e) => e.ts < t7).length;
  const top = cities.slice(0, 4).map(([c, n]) => `${cityShort(c)} ${n} 個`).join('、');
  return {
    noun, list, running, cities, week,
    rows: rowsForCityPicker(list, FIRST, PER_CITY),
    h1: `附近的${noun}`,
    title: `附近的${noun}：${ym}各縣市${cat}節目表｜seh`,
    description: `選縣市就能看附近的${noun}。`
      + (top ? `目前 ${cities.length} 個縣市有場次：${top}。` : '')
      + (week ? `接下來 7 天（到 ${mdShort(t7 - DAY)}）有 ${week} 個，` : '')
      + '依日期列出時間、縣市與場館，每天更新。',
    lead: `選你在的縣市，下面就只列那裡的${noun}，依日期排，附時間和場館。不用開定位。`,
  };
}

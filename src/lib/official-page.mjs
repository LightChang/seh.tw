// 觀光署「觀光資訊資料庫」的活動多半沒填網址（WebsiteURL 空白），活動頁就沒有「前往官方活動頁」可按。
// 但 EventID 是「Event_<提供機關代碼>_<編號>」，編號就是該機關觀光網自己的活動編號，
// 網址可以直接組出來。2026-12-22 逐筆開頁核對標題：還沒結束、沒有任何連結的 88 筆裡 86 筆是同一個活動。
// 只收核對過的機關；宜蘭縣、東海岸、馬祖、花東縱谷、澎湖、雲嘉南的規則不成立或查不到，不猜。
const PAGE = {
  A15010000H: (raw) => `https://www.taiwan.net.tw/m1.aspx?sNo=0001019&lid=${raw}`,   // 觀光署，編號保留前導 0
  A15010900H: (_, n) => `https://www.maolin-nsa.gov.tw/zh-tw/event/${n}/`,
  '371020000A': (_, n) => `https://kinmen.travel/zh-tw/event-calendar/details/${n}`,
  '376430000A': (_, n) => `https://travel.tycg.gov.tw/zh-tw/Event/CalendarDetail/${n}`,
  '376540000A': (_, n) => `https://tour.taitung.gov.tw/zh-tw/event-calendar/details/${n}`,
  '376550000A': (_, n) => `https://hualien.travel/zh-tw/event/${n}/`,
  '382000000A': (_, n) => `https://newtaipei.travel/zh-tw/calendar/detail/${n}`,
  '387000000A': (_, n) => `https://travel.taichung.gov.tw/zh-tw/event/activitydetail/${n}`,
  '395000000A': (_, n) => `https://www.twtainan.net/zh-tw/event/activitydetail/${n}/`,
  '397000000A': (_, n) => `https://khh.travel/zh-tw/event/calendardetail/${n}/`,
};

/** 一筆活動的 sources[] → 主管機關觀光網的活動頁；組不出來回 undefined。 */
export function officialPage(sources = []) {
  for (const s of sources) {
    if (s.id !== 'twtourism-events') continue;
    const m = /^Event_([0-9A-Z]+)_(\d+)$/.exec(s.recordId ?? '');
    const make = m && Object.hasOwn(PAGE, m[1]) ? PAGE[m[1]] : null;
    if (make) return make(m[2], String(Number(m[2])));
  }
  return undefined;
}

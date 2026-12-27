// transform/normalize/tainan-city-hot-events.mjs
// 臺南市政府「熱門活動」RSS：只收標題寫明「月/日＋活動名（地點）」的，例如
//   2027耶誕跨年系列活動-12/31台南好YOUNG跨年晚會(永華市政中心西側廣場)
// 徵才一覽、藝文展公告的標題沒有日期或地點，解不出「哪天、在哪」，不收。
import { readRaw, writeStaged, compact, fetchedAtOf, latLng, stripHtml } from './_lib.mjs';

const SOURCE = 'tainan-city-hot-events';
const CITY = '臺南市';

// 這支 2026-12-27 才接上，之前就辦完的不回頭補頁
const SINCE = '2026-12-27';

// 標題括號裡的地點 → 行政區與座標。沒列到的只給名稱，不猜。
// 永華市政中心：地址見市府官網頁尾；座標取觀光署「2026臺南熱氣球派對」（Event_395000000A_008011，
// 地點同為永華市政中心西側廣場）。
const PLACES = [
  { re: /^永華市政中心/, district: '安平區', address: '臺南市安平區永華路二段6號', lat: 22.99166, lng: 120.182808 },
];

const TITLE = /^(?:(.*?)[-－—])?\s*(\d{1,2})\/(\d{1,2})\s*([^()（）]+?)\s*[(（]([^()（）]+)[)）]\s*$/;
const pad = (n) => String(n).padStart(2, '0');

/** 公告日期（RSS 是 GMT）之後最近的那個月／日。標題不寫年份，12 月公告 1 月的活動要跨年。 */
export function eventDay(month, day, pubDate) {
  const pub = new Date(Date.parse(pubDate) + 8 * 3600e3);
  if (Number.isNaN(pub.getTime())) return null;
  const y = pub.getUTCFullYear();
  const md = `${pad(month)}-${pad(day)}`;
  const same = `${y}-${md}`;
  // 活動當天或結束後幾天才補的公告仍算今年；差超過 60 天才是明年
  return Date.parse(same) >= Date.parse(pub.toISOString().slice(0, 10)) - 60 * 86400e3 ? same : `${y + 1}-${md}`;
}

export function toRecord(r, fetchedAt) {
  const m = TITLE.exec(String(r.title ?? '').trim());
  if (!m) return null;
  const [, series = '', month, day, name, venueNameRaw] = m;
  const date = eventDay(+month, +day, r.pubDate);
  const id = /[?&]s=(\d+)/.exec(r.link ?? '')?.[1];
  if (!date || date < SINCE || !id) return null;
  // 每年都辦、名稱沒有年份：用系列名開頭的年份（2027耶誕跨年系列活動）
  const year = /^(20\d{2})/.exec(series)?.[1];
  const place = PLACES.find((p) => p.re.test(venueNameRaw));
  const [text, photos] = String(r.description ?? '').split(/<ul>(?=<li><a class="fancybox)/);
  return compact({
    _source: SOURCE,
    _sourceRecordId: id,
    _fetchedAt: fetchedAt,
    sourceUrl: r.link,
    title: year && !/20\d{2}/.test(name) ? `${year}${name}` : name,
    description: stripHtml(text),
    images: [.../href="([^"]+\.(?:jpe?g|png))"/i.exec(photos ?? '')?.slice(1) ?? []].map((url) => ({ url })),
    sessions: [compact({
      // 公告內文的時刻寫法不固定（「晚間6時30分起」），只取日期
      startAt: date,
      endAt: date,
      granularity: 'date',
      venueNameRaw,
      city: CITY,
      ...(place ? { district: place.district, address: place.address, addressPrecision: 'street', ...latLng(place.lat, place.lng) } : { addressPrecision: 'city' }),
    })],
  });
}

export async function normalize(fetchedAt) {
  return (await readRaw(SOURCE)).map((r) => toRecord(r, fetchedAt)).filter(Boolean);
}

export async function run() {
  return writeStaged(SOURCE, await normalize(await fetchedAtOf(SOURCE)), { entity: 'event' });
}

if (process.argv[1]?.endsWith('tainan-city-hot-events.mjs')) await run();

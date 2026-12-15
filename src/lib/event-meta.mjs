// 活動頁的 <title>、首屏「時間」那一行，以及沒有來源說明時的事實句。
//
// 搜尋結果只看得到標題與摘要。活動名查詢在 6–15 名、點擊率趨近 0 的頁，
// 標題原本只有活動名，沒有說明文字的頁摘要只有「場館、縣市，某日 起。」——
// 看不出何時何地、要不要錢。所以標題帶短日期與場館；事實句（jsonld/event.mjs 的 factLine，
// 沒有來源說明時也是 meta description）帶上頁面首屏已有的時間、地點、票價、主辦、演出者。
// 有來源說明的頁，meta description 照 2026-09-23 的做法用說明文字，不在這裡動。
//
// 原則同 jsonld/event.mjs：只用頁面上看得到的事實，沒有的欄位就不寫。
import { dateLabel, hhmm, mdShort, twYear } from './format.mjs';
import { hasClockTime } from './session-time.mjs';

const uniq = (a) => [...new Set(a.filter(Boolean))];
// 搜尋結果標題的寬度以像素截斷，中文字約是英數的兩倍寬
const width = (s) => [...s].reduce((n, c) => n + (/[\u0000-ɏ]/.test(c) ? 0.55 : 1), 0);
const clip = (s, n) => ([...s].length > n ? `${[...s].slice(0, n - 1).join('')}…` : s);

/** 代表場次：有場館名的優先，其次有縣市的。 */
export function primarySession(sessions = []) {
  return sessions.find((s) => s.venueNameRaw) ?? sessions.find((s) => s.city) ?? sessions[0] ?? {};
}

/**
 * 沒有場館名時，來源的地址欄位常常就是地點（「臺東縣成功鎮海濱公園」）。
 * 只有在它比「縣市＋行政區」多講了什麼時才算地點，否則等於重複縣市那一行。
 */
export function placeLabel(s = {}) {
  if (s.venueNameRaw) return s.venueNameRaw;
  const a = String(s.address ?? '').trim();
  if (!a) return undefined;
  const rest = a.replace(s.city ?? '', '').replace(s.district ?? '', '').trim();
  return rest ? a : undefined;
}

/** 全部場次的起訖。end 取所有場次（結束或開始）最晚的一個。 */
export function eventSpan(sessions = []) {
  const first = sessions[0] ?? {};
  let end = first.endAt ?? first.startAt;
  for (const s of sessions) {
    const t = s.endAt ?? s.startAt;
    if (t && Date.parse(t) > Date.parse(end)) end = t;
  }
  return { start: first.startAt, end, hasTime: hasClockTime(first.startAt, first.granularity) };
}

/** 首屏「時間」：2026/09/21（一）19:30–21:30，或 2026/10/01（四）– 2026/11/30（一）。 */
export function whenText(sessions = []) {
  const { start, end, hasTime } = eventSpan(sessions);
  if (!start) return '';
  let s = dateLabel(start) + (hasTime ? ` ${hhmm(start)}` : '');
  if (dateLabel(start) !== dateLabel(end)) return `${s} – ${dateLabel(end)}`;
  const only = sessions.length === 1 ? sessions[0] : undefined;
  if (hasTime && only?.endAt && hasClockTime(only.endAt) && hhmm(only.endAt) !== hhmm(start)) s += `–${hhmm(only.endAt)}`;
  return s;
}

/** 標題用的短日期：9/21、9/22–9/24，跨年才帶年份。 */
export function titleDate(sessions = [], withYear = false) {
  const { start, end } = eventSpan(sessions);
  if (!start) return '';
  if (dateLabel(start) === dateLabel(end)) return mdShort(start, withYear);
  const cross = twYear(start) !== twYear(end);
  return `${mdShort(start, cross || withYear)}–${mdShort(end, cross)}`;
}

// 名稱裡已經有年份（「2026桃園萬聖城」「115年…」）就不在日期再寫一次
const HAS_YEAR = /(?:19|20)\d{2}|1[01]\d年/;

/** 標題用的地點，由具體到籠統排好，放不下時往後退。 */
function titlePlaces(sessions) {
  const p = primarySession(sessions);
  const venues = uniq(sessions.map((s) => s.venueNameRaw));
  const cities = uniq(sessions.map((s) => s.city));
  const area = [p.city, p.district].filter(Boolean).join('');
  if (cities.length > 3) return [`${cities.length} 縣市`];
  if (cities.length > 1) return [cities.join('、'), `${cities.length} 縣市`];
  if (venues.length === 1) return [venues[0], p.city].filter(Boolean);
  if (venues.length > 1) return [p.city].filter(Boolean);
  return uniq([area, p.city]);
}

const TITLE_MAX = 30;

// 暫時維持舊標題（「活動名｜seh」）的活動頁。站主 2026-09-27 拍板：
// 2026桃園萬聖城 是 2026-09-23 meta description 賭注的觀察頁，換標題會讓判讀混進別的變因。
// 到期日 2026-10-08：賭注判讀完就把這份清單清空（連同測試裡對應的那條）。
export const LEGACY_TITLE_SLUGS = new Set(['2026桃園萬聖城']);

/**
 * 福爾摩沙醇釀史冊｜9/21 國家音樂廳｜seh；太長就退成縣市、再退成只有日期，最後才拿掉站名。
 * alias：大家實際搜的叫法（overrides/event-title-aliases.json），接在名稱後面括號裡：
 * 「海宴美食嘉年華（成功海宴）｜…」。名稱已經包含它就不加。
 */
export function eventTitle(e, { alias, aliasFront = false, frozen = false } = {}) {
  if (LEGACY_TITLE_SLUGS.has(e.slug)) return `${e.title}｜seh`;
  // aliasFront：官方名稱很長、別名被擠到 SERP 截斷處之後時，別名放最前面（「皮克斯展｜《Mundo Pixar…》…」）
  const name = !alias || e.title.includes(alias) ? e.title : aliasFront ? `${alias}｜${e.title}` : `${e.title}（${alias}）`;
  const sessions = e.sessions ?? [];
  // 搜尋主力是「活動名＋年份」，名稱沒有年份的就讓日期帶年份（「海宴美食嘉年華｜2026/9/26 …」）
  const date = titleDate(sessions, !HAS_YEAR.test(name));
  const base = [...titlePlaces(sessions).map((p) => [date, p].filter(Boolean).join(' ')), date].filter(Boolean);
  // 2026-12-05：免費的活動在標題就講（放得下才放）。frozen＝進行中實驗的頁，維持舊標題。
  const tails = !frozen && e.isFree === true ? [...base.map((t) => `${t} 免費`), ...base] : base;
  let t = name;
  for (const tail of tails) {
    t = `${name}｜${tail}`;
    if (width(t) <= TITLE_MAX) break;
  }
  return width(`${t}｜seh`) <= TITLE_MAX + 3 ? `${t}｜seh` : t;
}

/**
 * 頁面首屏已有的事實，一句一句排好：
 * 「2026/09/21（一）19:30–21:30，國家音樂廳（臺北市中正區）。OPENTIX 購票。主辦：…。」
 * ticket 是 ticketLink() 的結果（沒有就 null）。
 */
function whereText(sessions) {
  const p = primarySession(sessions);
  const venues = uniq(sessions.map((s) => s.venueNameRaw));
  const area = [p.city, p.district].filter(Boolean).join('');
  if (venues.length > 1) return venues.slice(0, 3).join('、') + (venues.length > 3 ? ` 等 ${venues.length} 處` : '');
  const place = placeLabel(p);
  return place ? (area && !place.startsWith(area) ? `${place}（${area}）` : place) : area;
}

function priceParts(e, ticket, max = 40) {
  const price = [];
  if (e.isFree === true) price.push('免費');
  else if (e.priceText) price.push(`票價 ${clip(String(e.priceText).replace(/\s+/g, ' ').trim(), max)}`);
  else if (e.isFree === false) price.push('售票');
  if (ticket) price.push(`${ticket.platform} ${ticket.label}`);
  return price;
}

export function eventFacts(e, ticket) {
  const sessions = e.sessions ?? [];
  const n = sessions.length;
  const when = whenText(sessions) + (n > 1 ? `，共 ${n} 場` : '');
  const where = whereText(sessions);
  const price = priceParts(e, ticket);
  const p = primarySession(sessions);

  const master = (e.organizers ?? []).filter((o) => o.role === 'master');
  const orgs = uniq((master.length ? master : (e.organizers ?? [])).map((o) => o.nameRaw));
  const perfs = uniq((e.performers ?? []).map((x) => x.nameRaw));

  return [
    [when, where].filter(Boolean).join('，'),
    price.join('，'),
    orgs.length ? `主辦：${orgs.slice(0, 2).join('、')}${orgs.length > 2 ? '等' : ''}` : '',
    perfs.length ? `演出：${perfs.slice(0, 3).join('、')}${perfs.length > 3 ? '等' : ''}` : '',
  ].filter(Boolean).map((s) => `${s}。`).join('');
}

/**
 * meta description 開頭的事實句（有來源說明的活動頁用；沒有說明的頁本來就是 eventFacts）：
 * 「OPEN!夢想音樂節：2026/12/04（五）– 2026/12/05（六），高雄夢時代。票價 1200。」
 * 搜尋結果摘要第一眼就看到日期、場館、票價；票價沒資料就不寫，不猜。
 */
export function snippetLead(e, ticket) {
  const sessions = e.sessions ?? [];
  const when = whenText(sessions);
  const where = whereText(sessions);
  // 票價欄沒有數字的（「如上資訊」「詳見官網」）等於沒講，不放進摘要；尾端標點去掉避免「。。」
  const pt = String(e.priceText ?? '').replace(/[。．.，,；;\s]+$/, '');
  const price = priceParts({ ...e, priceText: /\d/.test(pt) ? pt : undefined }, ticket, 30).join('，');
  const head = [when, where].filter(Boolean).join('，');
  if (!head) return '';
  return `${e.title}：${head}。${price ? `${price}。` : ''}`;
}

// 首屏白話答案句：只給「搜尋這個活動名的人要先知道的事」且還沒有專屬說明的活動頁用，
// 逐場次講日期與地點，全部取自場次資料，沒有的（開放時段、交通）不編，改指向官方活動頁。
// 2026-10-02 起只用在清單內的活動（GSC 查詢以日期、地點為意圖、排名 10–11），不全站套用。
export const LEAD_SLUGS = new Set(['2026桃園萬聖城', '北部院區2026-故宮之夜—百駿奔騰・嗨翻故宮活動']);

export function eventLead(e) {
  const sessions = e.sessions ?? [];
  if (!sessions.length) return '';
  const strip = (s) => String(s.address ?? '').replace(s.city ?? '', '').replace(s.district ?? '', '').trim();
  const parts = sessions.map((s) => {
    const a = mdShort(s.startAt), b = s.endAt ? mdShort(s.endAt) : a;
    const where = s.venueNameRaw || strip(s);
    return `${a === b ? a : `${a}–${b}`}${where ? ` 在${where}` : ''}`;
  });
  const p = primarySession(sessions);
  const area = [p.city, p.district].filter(Boolean).join('');
  return `${e.title}：${parts.join('；')}${area ? `（${area}）` : ''}。每日開放時段與交通方式，來源資料沒有提供，請以官方活動頁為準。`;
}

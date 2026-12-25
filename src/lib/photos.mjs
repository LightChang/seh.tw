// 活動要配哪張照片。純函式，建置端與前端（/photos.json）共用，有測試。
//
// 三種來源，依序：
//   event  活動自己的圖：政府開放資料裡資料集公布的圖片欄位（scripts/event-photos.mjs → data/event-photos.json）
//   place  場館照片：觀光署景點資料庫、Wikimedia Commons（overrides/place-photos.json）
//   type   類型照片：前兩種都沒有時，借一張同類型場所的照片
// place 與 type 不是這個活動的現場，一定要帶 label，頁面把「場館：…」「示意：…」印在照片上，不能省。
//
// used：同一頁（或同一區）已經用掉的照片。用過的就往下一種找，都用完就不放照片——寧可沒圖也不要整排同一張。

/** data/event-photos.json＋overrides/place-photos.json → 前端用的精簡格式（src/pages/photos.json.js） */
export function packPhotos(ev = {}, place = {}) {
  const p = {};
  for (const [slug, id] of Object.entries(ev.events ?? {})) {
    const x = ev.photos?.[id];
    if (x) p[slug] = [id, x.w, x.h, x.l ? 1 : 0];
  }
  return {
    e: p,
    v: (place.photos ?? []).filter((x) => x.match).map((x) => [x.match, x.id, x.name, x.w, x.h]),
    t: (place.photos ?? []).filter((x) => x.cats).map((x) => [x.cats, x.id, x.name, x.w, x.h]),
  };
}

const hash = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.codePointAt(0)) >>> 0; return h; };
// 場地名稱裡已經寫了館名，照片上只要標「場館照」；不一樣（例如兒童美術館用高美館的照片）就把館名寫出來
const place = (kind, [, id, name, w, h], venue = '') => ({
  kind, id: `p:${id}`, src: `/photos/place/${id}.avif`, w, h, alt: name,
  label: kind === 'type' ? `示意：${name}` : venue.includes(name) ? '場館照' : `場館：${name}`,
});

// 分館、園區外的據點是另一棟建築，不能拿本館的照片充數（例：國立公共資訊圖書館黎明分館）。照片名稱本身就寫了的不在此限。
const ELSEWHERE = ['分館', '分院', '南部院區', '南門館', '古生物館', '文學基地', '文學糧倉', '文化公園', '康樂本館', '展示館'];
const elsewhere = (venue, name) => ELSEWHERE.some((w) => venue.includes(w) && !name.includes(w));

/** 前後台的列欄位名不同（推薦池用縮寫），這裡都收 */
const norm = (it) => ({ slug: it.s ?? it.slug ?? '', venue: it.v ?? it.venue ?? '', cat: it.c ?? it.cat ?? '', title: it.t ?? it.title ?? '', heritage: it.k === 'heritage' });

/**
 * @returns {{kind:'event'|'place'|'type', id:string, src:string, w:number, h:number, large?:string, label:string, alt:string}|null}
 * kinds 限定可用的種類（例如時刻表的縮圖不借類型照片）。選到的會記進 used。
 */
export function pickPhoto(it, db, used = new Set(), kinds = ['event', 'place', 'type']) {
  if (!db) return null;
  const { slug, venue, cat, title, heritage } = norm(it);
  const take = (x) => { used.add(x.id); return x; };
  if (kinds.includes('event') && !heritage && Object.hasOwn(db.e, slug)) {
    const [id, w, h, l] = db.e[slug];
    if (!used.has(`e:${id}`)) {
      return take({ kind: 'event', id: `e:${id}`, src: `/photos/ev/${id}.avif`, w, h, label: '', alt: `${title}（主辦單位提供的活動圖）`, ...(l ? { large: `/photos/ev/${id}-l.avif` } : {}) });
    }
  }
  if (kinds.includes('place') && venue && !heritage) {
    // 只用第一個符合的場館：後面的規則比較寬（例如「國立臺灣博物館」之於鐵道部園區）
    const m = db.v.find(([re]) => new RegExp(re).test(venue));
    if (m && !elsewhere(venue, m[2]) && !used.has(`p:${m[1]}`)) return take(place('place', m, venue));
  }
  if (kinds.includes('type')) {
    const c = heritage ? '遊憩活動' : cat;
    const pool = db.t.filter(([cats, id]) => cats.includes(c) && !used.has(`p:${id}`));
    if (pool.length) return take(place('type', pool[hash(slug) % pool.length]));
  }
  return null;
}

/** 有沒有活動自己的圖（挑主視覺時優先） */
export const hasOwnPhoto = (it, db) => !!db && Object.hasOwn(db.e, norm(it).slug);

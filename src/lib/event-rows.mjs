// 活動清單的排法：有海報（或場館照）的先貼成一排，其餘排時刻表。純函式，建置端用，有測試。
//
// 一個活動只出現一次：貼上牆的就不再列進時刻表。同一張照片一頁只用一次（used，見 photos.mjs）。
import { pickPhoto } from './photos.mjs';
import { moodsOf } from './inspire.mjs';

// 徵件、招募的圖不當主視覺；太扁的橫幅在牆上只剩一條，改放時刻表的縮圖
const postable = (d, p) => moodsOf(d.cat, d.title).length > 0 && p.w / p.h <= 2.3;

/**
 * @param rows 要列出來的活動（已依頁面的順序排好、截好數量）
 * @param width 版心寬、h 一排的高度：剛好排滿一排就停，不留孤零零的第二排
 * @param thumbs 時刻表最多放幾張縮圖
 * @returns {{ wall: {d, photo}[], rest: {d, photo}[], img: boolean }}
 */
export function splitWall(rows, db, used, { width = 1216, h = 240, gap = 24, min = 2, max = 5, wall = true, thumbs = 10 } = {}) {
  const picked = new Map();
  let w = 0;
  if (wall) {
    for (const kinds of [['event'], ['place']]) {
      for (const [i, d] of rows.entries()) {
        if (picked.size >= max) break;
        if (picked.has(i)) continue;
        const trial = new Set(used);
        const photo = pickPhoto(d, db, trial, kinds);
        if (!photo || !postable(d, photo)) continue;
        const pw = Math.max(144, (photo.w / photo.h) * h);
        if (w + (picked.size ? gap : 0) + pw > width) continue;
        w += pw + (picked.size ? gap : 0);
        used.add(photo.id);
        picked.set(i, photo);
      }
    }
    if (picked.size < min) { for (const p of picked.values()) used.delete(p.id); picked.clear(); }
  }
  const out = { wall: [], rest: [], img: false };
  let left = thumbs;
  for (const [i, d] of rows.entries()) {
    if (picked.has(i)) { out.wall.push({ d, photo: picked.get(i) }); continue; }
    const photo = left > 0 ? pickPhoto(d, db, used, ['event', 'place']) : null;
    if (photo) { left -= 1; out.img = true; }
    out.rest.push({ d, photo });
  }
  return out;
}

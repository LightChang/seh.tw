// 今天清單（/today）的 HTML。建置端與前端共用同一份，照片與版面才不會兩邊不一樣。
import { esc, hhmm } from './format.mjs';
import { startedBy, todayLead, timesLabel } from './day-lists.mjs';
import { pickPhoto } from './photos.mjs';
import { photoHtml } from './inspire.mjs';

const href = (d) => `/event/${encodeURIComponent(d.slug)}`;
const where = (d) => esc([d.venue, d.city].filter(Boolean).join('　'));
const free = (d) => (d.isFree === true ? '<span class="tag-free">免費</span>' : '');

/** 大圖卡：接下來開始、展期中共用。when 是照片下那一行時間。 */
export function dayCard(d, { when, photo, entry, lead = false, sizes = '' }) {
  return `<a class="spot" href="${href(d)}" data-goal="event_open" data-method="${esc(entry)}" data-ph="${esc(photo.id)}" style="--r:${(photo.w / photo.h).toFixed(3)}">
  <span class="spot-visual">${photoHtml(photo, { lead, sizes })}</span>
  <span class="spot-body"><span class="spot-when">${esc(when)}</span><span class="spot-t">${esc(d.title)}</span>
  <span class="spot-p">${where(d)}</span><span class="spot-tags">${d.cat ? `<span class="spot-cat">${esc(d.cat)}</span>` : ''}${free(d)}</span></span>
</a>`;
}

/**
 * 「接下來開始」的大圖：還沒開始、有活動圖或場館照的前 n 個。live＝前端（用當下時間說「N 分鐘後」）。
 * 回傳 { html, slugs }；選到的活動清單裡照樣列，清單才是完整的。
 */
export function nextUp(rows, now, db, used, { n = 3, live = false } = {}) {
  const out = [];
  for (const d of rows) {
    if (out.length >= n) break;
    if (d.dateOnly || startedBy(d, now)) continue;
    const photo = pickPhoto(d, db, used, ['event', 'place']);
    if (!photo) continue;
    out.push(dayCard(d, { when: live ? `${hhmm(d.ts)}・${todayLead(d, now)}` : `今天 ${hhmm(d.ts)}`, photo, entry: 'today_next', lead: out.length === 0, sizes: '(min-width: 900px) 600px, 92vw' }));
  }
  return out.join('');
}

/**
 * 時刻表。同一個時刻只印一次大字；第 cap 列以後加 class x，由「顯示其餘」展開（HTML 都在，只是先收起來）。
 */
export function dayRows(rows, now, db, used, { live = false, cap = 14 } = {}) {
  let last = '', split = false, i = 0;
  return rows.map((d) => {
    const past = startedBy(d, now);
    const t = d.dateOnly ? '整天' : hhmm(d.ts);
    const x = i++ >= cap ? ' x' : '';
    let sep = '';
    if (live && past && !split) { split = true; last = ''; sep = `<li class="sep${x}">以下為今天稍早已開始</li>`; }
    const same = t === last;
    last = t;
    const photo = pickPhoto(d, db, used, ['event', 'place']);
    const note = live && !d.dateOnly ? todayLead(d, now).replace(/^\d\d:\d\d /, '') : '';
    return `${sep}<li class="${past ? 'past' : ''}${same ? ' same' : ''}${x}"><a href="${href(d)}">
  <span class="dr-lead"><time datetime="${esc(d.at)}">${t}</time>${note ? `<span class="dr-note">${esc(note)}</span>` : ''}</span>
  <span class="dr-body"><span class="dr-t">${esc(d.title)}${free(d)}</span><span class="dr-m">${where(d)}</span>
    <span class="dr-x">${[esc(d.cat), timesLabel(d.times)].filter(Boolean).join('　')}</span></span>
  ${photo ? `<span class="dr-img">${photoHtml(photo)}</span>` : ''}
</a></li>`;
  }).join('');
}

/** 時刻表的一列（今晚、搜尋、附近）。lead 是第一欄的大字；extra 是附近頁的「幾點」。 */
export function nightRow(d, lead, photo = null, past = false, extra = '') {
  return `<li${past ? ' class="past"' : ''}><a href="${href(d)}">
  <time class="ev-lead tabular" datetime="${esc(d.at)}">${esc(lead)}</time>
  <span class="ev-body"><span class="ev-t">${esc(d.title)}${free(d)}</span><span class="ev-m">${where(d)}</span></span>
  ${extra ? `<span class="ev-x">${esc(extra)}</span>` : ''}${d.cat ? `<span class="ev-cat">${esc(d.cat)}</span>` : ''}${photo ? `<span class="ev-img">${photoHtml(photo)}</span>` : ''}
</a></li>`;
}

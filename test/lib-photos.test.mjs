// 活動配哪張照片（src/lib/photos.mjs）：不是活動現場的一定要標、同一張不重複、只收有授權的來源
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { packPhotos, pickPhoto, hasOwnPhoto } from '../src/lib/photos.mjs';
import { cardHtml, photoHtml } from '../src/lib/inspire.mjs';
import { dayRows, nextUp } from '../src/lib/day-view.mjs';

const ROOT = new URL('../', import.meta.url);
const json = async (f) => JSON.parse(await readFile(new URL(f, ROOT), 'utf-8'));
const db = packPhotos(
  { photos: { aa: { w: 460, h: 300, l: 1 }, bb: { w: 300, h: 460 } }, events: { a: 'aa', b: 'bb', b2: 'bb', gone: 'zz' } },
  { photos: [
    { id: 'rail', name: '鐵道部園區', match: '臺灣博物館.*鐵道', w: 640, h: 427 },
    { id: 'ntm', name: '國立臺灣博物館', match: '國立臺灣博物館', w: 640, h: 427 },
    { id: 'gal', name: '某美術館', cats: ['展覽'], w: 640, h: 427 },
  ] },
);

test('順序：活動自己的圖 → 場館 → 類型 → 沒有', () => {
  assert.equal(pickPhoto({ s: 'a', v: '國立臺灣博物館', c: '展覽' }, db).kind, 'event');
  assert.equal(pickPhoto({ s: 'x', v: '國立臺灣博物館', c: '展覽' }, db).kind, 'place');
  assert.equal(pickPhoto({ s: 'x', v: '沒有照片的地方', c: '展覽' }, db).kind, 'type');
  assert.equal(pickPhoto({ s: 'x', v: '沒有照片的地方', c: '講座' }, db), null);
  assert.equal(pickPhoto({ s: 'x', v: '國立臺灣博物館鐵道部園區' }, db).id, 'p:rail', '窄的規則在前');
  assert.equal(hasOwnPhoto({ slug: 'gone' }, db), false, '圖檔不在就當沒有');
  assert.equal(pickPhoto({ s: 'a' }, null), null, '照片索引沒載入也不能壞');
});

test('不是活動現場的照片，畫面上一定標出拍的是哪裡', () => {
  const p = pickPhoto({ s: 'x', v: '國立臺灣博物館' }, db);
  assert.equal(p.label, '場館照');
  assert.equal(pickPhoto({ s: 'x', v: '臺灣博物館－鐵道館' }, db).label, '場館：鐵道部園區', '名稱不同就寫出館名');
  assert.equal(pickPhoto({ s: 'x', c: '展覽' }, db).label, '示意：某美術館');
  assert.ok(photoHtml(p).includes('class="ph-tag"'));
  assert.ok(!photoHtml(pickPhoto({ s: 'a', t: 'A' }, db)).includes('ph-tag'));
});

test('同一張照片只用一次，用過就往下一種找', () => {
  const used = new Set();
  assert.equal(pickPhoto({ s: 'b' }, db, used).id, 'e:bb');
  assert.equal(pickPhoto({ s: 'b2', v: '國立臺灣博物館' }, db, used).id, 'p:ntm', '兩個活動共用同一張圖');
  assert.equal(pickPhoto({ s: 'x', v: '國立臺灣博物館', c: '展覽' }, db, used).id, 'p:gal');
  assert.equal(pickPhoto({ s: 'y', v: '國立臺灣博物館', c: '展覽' }, db, used), null);
});

test('沒有照片的卡片用大字時間，不留空框', () => {
  const html = cardHtml({ it: { k: 'event', s: 'x', t: 'T', c: '講座', m: ['any'] }, av: { kind: 'open' } }, {});
  assert.ok(html.includes('no-ph') && !html.includes('<img'));
});

test('今天的時刻表：同時刻只印一次、超過 cap 的列還在 HTML 裡、已開始的有分隔線', () => {
  const now = Date.parse('2026-12-24T10:00:00+08:00');
  const row = (slug, t, o = {}) => ({ slug, title: slug, venue: '某地', city: '臺北市', cat: '音樂', at: `2026-12-24T${t}`, ts: Date.parse(`2026-12-24T${t}:00+08:00`), times: [0], dateOnly: false, ...o });
  const html = dayRows([row('a', '14:00'), row('c', '14:00'), row('b', '19:00'), row('old', '09:00')], now, db, new Set(), { live: true, cap: 2 });
  assert.equal(html.match(/<li class=" same/g)?.length, 1);
  assert.equal(html.match(/ x"/g)?.length, 3, '兩列＋分隔線先收起來');
  assert.ok(html.includes('以下為今天稍早已開始') && html.includes('/event/old'));
  const up = nextUp([row('old', '09:00'), row('nophoto', '11:00'), row('a', '14:00')], now, db, new Set(), {});
  assert.ok(up.includes('/event/a') && !up.includes('/event/old') && !up.includes('nophoto'));
});

test('正式設定：圖檔都在、來源都有授權登記、場館照逐張有作者與授權', async () => {
  const ev = await json('data/event-photos.json'), conf = await json('overrides/event-photos.json'), place = await json('overrides/place-photos.json');
  for (const [id, p] of Object.entries(ev.photos)) {
    assert.ok(conf.sources[p.s], `${id} 的來源 ${p.s} 沒有登記授權`);
    assert.ok(!conf.skip[id], `${id} 在略過名單`);
    assert.ok(existsSync(new URL(`public/photos/ev/${id}.avif`, ROOT)), id);
    if (p.l) assert.ok(existsSync(new URL(`public/photos/ev/${id}-l.avif`, ROOT)), `${id} 大檔`);
  }
  for (const p of place.photos) {
    assert.ok(p.author && p.license && p.licenseUrl && p.page, `${p.id} 缺作者或授權`);
    assert.ok(p.match || p.cats?.length !== undefined, p.id);
    if (p.match) new RegExp(p.match);
    assert.ok(existsSync(new URL(`public/photos/place/${p.id}.avif`, ROOT)), p.id);
  }
  const sources = await readFile(new URL('SOURCES.md', ROOT), 'utf-8');
  const open = sources.slice(0, sources.indexOf('## 授權未查證'));
  for (const id of Object.keys(conf.sources)) assert.ok(open.includes(`\`${id}\``), `${id} 不在 SOURCES.md 的開放授權清單`);
});

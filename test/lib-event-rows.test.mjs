// 內頁活動清單的排法（src/lib/event-rows.mjs）：海報一排、其餘時刻表，活動一個都不能少
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { packPhotos, pickPhoto } from '../src/lib/photos.mjs';
import { splitWall } from '../src/lib/event-rows.mjs';

const db = packPhotos(
  { photos: { p1: { w: 300, h: 400 }, p2: { w: 460, h: 300 }, flat: { w: 460, h: 160 } }, events: { a: 'p1', c: 'p2', f: 'flat', hire: 'p2' } },
  { photos: [{ id: 'hall', name: '某演藝廳', match: '某演藝廳', w: 640, h: 427 }] },
);
const ev = (slug, o = {}) => ({ slug, title: slug, cat: '展覽', venue: '', ...o });
const slugs = (x) => x.map((r) => r.d.slug);

test('貼上牆的不再列進時刻表，全部加起來一個不少、順序不變', () => {
  const rows = [ev('a'), ev('b'), ev('c'), ev('d')];
  const s = splitWall(rows, db, new Set());
  assert.deepEqual(slugs(s.wall), ['a', 'c']);
  assert.deepEqual(slugs(s.rest), ['b', 'd']);
  assert.equal(s.img, false);
});

test('只有一張圖不成牆，退回時刻表的縮圖；太扁的橫幅只當縮圖；同一張只用一次', () => {
  const s = splitWall([ev('a'), ev('b'), ev('f')], db, new Set());
  assert.equal(s.wall.length, 0);
  assert.deepEqual(s.rest.map((r) => r.photo?.id ?? null), ['e:p1', null, 'e:flat']);
  assert.ok(s.img);
  const used = new Set(['e:p1']);
  assert.equal(splitWall([ev('a')], db, used).rest[0].photo, null);
});

test('排滿一排就停，剩下的有圖也留在時刻表', () => {
  const s = splitWall([ev('a'), ev('c'), ev('h', { venue: '某演藝廳' })], db, new Set(), { width: 600 });
  assert.deepEqual(slugs(s.wall), ['a', 'c']);
  assert.equal(s.rest[0].photo.kind, 'place');
});

test('分館不拿本館的照片', () => {
  assert.equal(pickPhoto({ s: 'x', v: '某演藝廳黎明分館' }, db), null);
  assert.equal(pickPhoto({ s: 'x', v: '某演藝廳大廳' }, db).label, '場館照');
});

test('活動、場館、文資頁不寫 <style>：兩萬多頁，小段樣式會被塞進每一頁', async () => {
  const dir = new URL('../src/', import.meta.url);
  for (const f of ['pages/event/[...slug].astro', 'pages/venue/[slug].astro', 'pages/heritage/[slug].astro', ...(await readdir(new URL('components/', dir))).filter((x) => /^(Breadcrumb|SaveShare|VenueFacts|EventList|PhotoCredit|NearbyEvents|PageHero)\./.test(x)).map((x) => `components/${x}`)]) {
    assert.ok(!(await readFile(new URL(f.replaceAll('[', '%5B').replaceAll(']', '%5D'), dir), 'utf-8')).includes('<style'), f);
  }
});

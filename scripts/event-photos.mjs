#!/usr/bin/env node
// 活動圖片：把政府開放資料裡「資料集自己公布的圖片欄位」下載、縮成 AVIF，放 public/photos/ev/。
//
//   node scripts/event-photos.mjs [--days 14] [--limit N]
//
// 為什麼不直接連原圖：原圖常是 5–20 MB，而且一打開頁面就會連去十幾個機關的主機。
// 授權與略過名單在 overrides/event-photos.json；對照表寫到 data/event-photos.json（沒有時間戳，內容沒變就不會有 diff）。
// 只處理接下來 days 天看得到的活動；活動結束後圖檔會清掉。單張抓不到就跳過，頁面會改用場館照片，不影響更新。
import { readdir, readFile, writeFile, mkdir, unlink } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? Number(process.argv[i + 1]) : d; };
const DAYS = arg('days', 14), LIMIT = arg('limit', Infinity);
const OUT = path.join(ROOT, 'public/photos/ev');
const MAN = path.join(ROOT, 'data/event-photos.json');
const SMALL = 460, LARGE = 1080, LARGE_MAX = 18, MAX_BYTES = 40e6;

const conf = JSON.parse(await readFile(path.join(ROOT, 'overrides/event-photos.json'), 'utf-8'));
const prev = await readFile(MAN, 'utf-8').then(JSON.parse).catch(() => ({ photos: {}, events: {} }));

/** 文化部的圖片網址有一批網域重複（ingest/SCHEMA.md） */
const fixUrl = (u) => u.replace(/^https?:\/\/cloud\.culture\.tw(?=https?:\/\/)/, '');
const idOf = (u) => createHash('md5').update(u).digest('hex').slice(0, 10);

/** md 的 frontmatter 由 emit-md 產生，形狀固定，直接取要的幾行就好 */
function parse(md) {
  const slug = md.match(/^slug: "(.*)"$/m)?.[1];
  const url = md.match(/^images: \n {2}- url: "([^"]+)"/m)?.[1];
  if (!slug || !url) return null;
  const src = [...md.slice(md.search(/^sources: /m)).matchAll(/^ {2}- id: "([^"]+)"([\s\S]*?)(?=^ {2}- id:|^---|$(?![\s\S]))/gm)]
    .find((m) => /- "images"/.test(m[2]))?.[1];
  const ses = [...md.matchAll(/^ {2}- startAt: "([^"]+)"([\s\S]*?)(?=^ {2}- |^\S)/gm)]
    .map((m) => [m[1].slice(0, 10), (m[2].match(/^ {4}endAt: "([^"]+)"/m)?.[1] ?? m[1]).slice(0, 10)]);
  return { slug, url: fixUrl(url), src, ses };
}

const day = (n) => new Date(Date.now() + 8 * 3600e3 + n * 864e5).toISOString().slice(0, 10);
const from = day(0), to = day(DAYS);
const dir = path.join(ROOT, 'src/data/events');
const jobs = [];
for (const f of (await readdir(dir)).sort()) {
  const e = parse(await readFile(path.join(dir, f), 'utf-8'));
  if (!e || !conf.sources[e.src] || !/^https?:\/\//.test(e.url)) continue;
  if (!e.ses.some(([a, b]) => a <= to && b >= from)) continue;
  const id = idOf(e.url);
  if (conf.skip[id]) continue;
  jobs.push({ ...e, id });
}

await mkdir(OUT, { recursive: true });
const have = new Set(await readdir(OUT));
const byId = new Map();
for (const j of jobs.slice(0, LIMIT)) if (!byId.has(j.id)) byId.set(j.id, j);

const photos = {}, failed = [];
const sums = new Map(Object.entries(prev.photos).filter(([id]) => byId.has(id) && have.has(`${id}.avif`)).map(([id, p]) => [p.m, id]));
const queue = [...byId.values()];
async function one(j) {
  const old = prev.photos[j.id];
  if (old && have.has(`${j.id}.avif`)) { photos[j.id] = old; return; }
  const r = await fetch(j.url, { signal: AbortSignal.timeout(30000), headers: { 'user-agent': 'Mozilla/5.0 (compatible; seh.tw event-photos)' } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length > MAX_BYTES) throw new Error('檔案過大');
  const img = sharp(buf, { limitInputPixels: 3e8 }).rotate();
  const { data, info } = await img.clone().flatten({ background: 'white' })
    .resize({ width: SMALL, height: 640, fit: 'inside', withoutEnlargement: true })
    .avif({ quality: 46, effort: 5 }).toBuffer({ resolveWithObject: true });
  if (info.width < 240 || info.width / info.height > 3) throw new Error('太小或太扁');
  // 同一張圖掛在很多個網址（樂團整季節目共用一張主視覺）：只留一個檔，頁面才知道是同一張
  const sum = createHash('md5').update(data).digest('hex').slice(0, 12);
  if (sums.has(sum)) { j.same = sums.get(sum); return; }
  sums.set(sum, j.id);
  await writeFile(path.join(OUT, `${j.id}.avif`), data);
  const m = await sharp(buf).metadata();
  photos[j.id] = { w: info.width, h: info.height, s: j.src, m: sum, ...(m.width >= 960 && m.width / m.height > 1.25 && m.width / m.height < 1.9 ? { big: 1 } : {}) };
  j.buf = buf;
}
await Promise.all(Array.from({ length: 6 }, async () => {
  while (queue.length) { const j = queue.shift(); try { await one(j); } catch (e) { failed.push(`${j.src} ${new URL(j.url).host} ${j.slug.slice(0, 24)}：${e.message}`); } }
}));

// 頁面開頭的大圖要夠大：橫式、觀光署來源（多半是照片不是海報），依 id 排序取前幾張，名單才穩定
const large = Object.keys(photos).filter((id) => photos[id].big && photos[id].s === 'twtourism-events').sort().slice(0, LARGE_MAX);
for (const id of Object.keys(photos)) delete photos[id].l;
for (const id of large) {
  const f = `${id}-l.avif`;
  if (!have.has(f)) {
    const j = byId.get(id);
    try {
      const buf = j.buf ?? Buffer.from(await (await fetch(j.url, { signal: AbortSignal.timeout(30000) })).arrayBuffer());
      await writeFile(path.join(OUT, f), await sharp(buf, { limitInputPixels: 3e8 }).rotate().resize({ width: LARGE, withoutEnlargement: true }).avif({ quality: 46, effort: 5 }).toBuffer());
    } catch (e) { failed.push(`大圖 ${id}：${e.message}`); continue; }
  }
  photos[id].l = 1;
}

const events = {};
for (const j of jobs) { const id = byId.get(j.id)?.same ?? j.id; if (photos[id]) events[j.slug] = id; }
const sorted = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));
const rows = (o) => Object.entries(sorted(o)).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',\n');
await writeFile(MAN, `{"photos":{\n${rows(photos)}\n},"events":{\n${rows(events)}\n}}\n`);

const keep = new Set(Object.entries(photos).flatMap(([id, p]) => [`${id}.avif`, ...(p.l ? [`${id}-l.avif`] : [])]));
let gone = 0;
for (const f of await readdir(OUT)) if (!keep.has(f)) { await unlink(path.join(OUT, f)); gone += 1; }
console.log(`活動圖片：${Object.keys(events).length} 個活動、${Object.keys(photos).length} 張（大圖 ${large.length}）、清掉 ${gone}、失敗 ${failed.length}`);
for (const f of failed) console.log(`  略過 ${f}`);

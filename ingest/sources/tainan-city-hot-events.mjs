// ingest/sources/tainan-city-hot-events.mjs
// 臺南市政府全球資訊網「熱門活動」RSS。
//
// 背景：市府新聞及國際關係處主辦的「台南好YOUNG」耶誕跨年系列，觀光署與文化局的資料集都沒有，
// 2026-12-27 查證只有市府官網發布。這支是官網自己提供的開放資料輸出（訂閱 RSS 頁的「熱門活動」）。
// 內容混有徵才一覽、藝文展公告，篩選在 normalize 做，這裡原樣保留。
// robots.txt：www.tainan.gov.tw 沒有 robots.txt（回 410）。
import { fetchWithRetry, writeRawAndReport } from './_util.mjs';
import { fileURLToPath } from 'node:url';

const ENDPOINT = 'https://www.tainan.gov.tw/OpenData.aspx?SN=7D6B9BB2B62B80A5';

export const meta = {
  id: 'tainan-city-hot-events',
  name: '臺南市政府 市府全球網熱門活動',
  org: '臺南市政府',
  homepage: 'https://www.tainan.gov.tw/News.aspx?n=13372&sms=9752',
  license: '臺南市政府網站資料開放宣告（https://www.tainan.gov.tw/cp.aspx?n=13612：無償、得再授權，須註明出處）',
  updateFreq: '不定期（熱門活動公告，實測每週約 1–2 則）',
  format: 'xml',
  entity: 'event',
  endpoints: [ENDPOINT],
  recordCount: 50, // 實測 2026-12-27
  rollingWindow: 50, // RSS 只保留最新 50 則
  verifiedAt: '2026-12-27',
};

const cdata = (s) => (/^\s*<!\[CDATA\[([\s\S]*)\]\]>\s*$/.exec(s)?.[1] ?? s).trim();
const field = (body, tag) => {
  const m = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`).exec(body);
  return m ? cdata(m[1]) : '';
};

export async function fetchRaw() {
  const xml = await (await fetchWithRetry(ENDPOINT)).text();
  const rows = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, body]) => ({
    title: field(body, 'title'),
    link: field(body, 'link').replace(/&amp;/g, '&'),
    description: field(body, 'description'),
    pubDate: field(body, 'pubDate'),
  }));
  if (!rows.length) throw new Error('RSS 沒有任何 <item>，格式可能改了');
  return rows;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await writeRawAndReport(meta, await fetchRaw());
}

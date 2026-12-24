// 活動 → 照片的對照，前端重畫卡片與今天清單時用（src/lib/photos.mjs 的 pickPhoto）。
import { photoDb } from '../lib/build-data.mjs';

export async function GET() {
  return new Response(JSON.stringify(await photoDb()), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}

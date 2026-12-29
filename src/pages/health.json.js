// 給總管看板讀的健康檢查（格式：LightChang/Izuna 的 DESIGN.md）。
// 每日更新的時間＝管線最近一次跑完；網站部署的時間＝這次建置的時間（沒部署成功，線上就會停在上一次）。
// 只放成敗與時間，不放錯誤原文、路徑。
import stats from '../../public/pipeline-stats.json';

export function GET() {
  const updated = stats.generatedAt, built = new Date().toISOString();
  return new Response(JSON.stringify({
    ok: true, updated, max_age_hours: 36,
    jobs: [
      { name: '每日活動資料更新', ok: true, last_ok: updated },
      { name: '網站部署', ok: true, last_ok: built },
    ],
  }), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}

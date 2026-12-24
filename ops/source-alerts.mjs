#!/usr/bin/env node
// ops/source-alerts.mjs
// run-update.sh 收尾時寫 seh.tw-update.last.json：這輪結果＋連續失敗幾輪＋哪些來源要人看。
// 主機每日巡檢（/root/.claude/patrol/patrol-daily.py「內容資料停更」）讀這個檔的 failStreak 與 alerts。
//
//   node ops/source-alerts.mjs <狀態檔> <退出碼> <階段> <結果>
//
// 告警條件（滿 ALERT_DAYS 天才報，單日抖動不吵人）：
//   隔離中的來源（data/source-quarantine.json）、被縮水保護擋下的（schedule-state 的 shrink）、
//   連續抓取失敗的（lastError＋consecutiveFailures）。
// overrides/source-known-issues.json 列的是查過、我們這邊修不了的，只列在 known，不每天告警。
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ALERT_DAYS = 2;
const FAIL_ALERT = 3;   // 同 scheduler.mjs：連續幾次抓取失敗算異常
const readJson = async (p, d) => { try { return JSON.parse(await readFile(p, 'utf-8')); } catch { return d; } };
const days = (from, today) => Math.round((Date.parse(today) - Date.parse(from)) / 86400e3);

export function sourceAlerts({ state = {}, quarantine = {}, known = {}, today }) {
  const alerts = [], knownOut = [];
  const push = (id, text) => (known[id] ? knownOut.push(`${id}：${known[id]}`) : alerts.push(`${id}：${text}`));
  for (const [id, q] of Object.entries(quarantine)) {
    const n = days(q.since, today);
    if (n >= ALERT_DAYS) push(id, `隔離中，資料停更 ${n} 天（自 ${q.since}）。${q.reason}`);
  }
  for (const [id, st] of Object.entries(state)) {
    if (quarantine[id]) continue;
    if (st.shrink) {
      const s = st.shrink, n = days(s.since, today);
      if (n >= ALERT_DAYS) {
        push(id, (s.carried != null ? `來源變少 ${n} 天（自 ${s.since}），這次的更新照收、另沿用 ${s.carried} 筆還沒結束的舊資料；` : `被縮水保護擋下 ${n} 天（自 ${s.since}），`) + `原本 ${s.prev} 筆、這次 ${s.count} 筆`
          + (s.prevOngoing == null ? '' : `；原本未結束 ${s.prevOngoing} 筆，其中 ${s.missingOngoing} 筆這次沒有`) + `。${s.guess}`);
      }
    } else if ((st.consecutiveFailures ?? 0) >= FAIL_ALERT) {
      push(id, `連續 ${st.consecutiveFailures} 次抓取失敗：${st.lastError}`);
    }
  }
  return { alerts, known: knownOut };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [file, code, stage, result] = process.argv.slice(2);
  const ROOT = process.env.SEH_ROOT ?? path.resolve(fileURLToPath(import.meta.url), '..', '..');
  const now = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 19) + '+08:00';
  const old = await readJson(file, {});
  const ok = Number(code) === 0;
  const { alerts, known } = sourceAlerts({
    state: await readJson(path.join(ROOT, 'data', 'schedule-state.json'), {}),
    quarantine: await readJson(path.join(ROOT, 'data', 'source-quarantine.json'), {}),
    known: await readJson(path.join(ROOT, 'overrides', 'source-known-issues.json'), {}),
    today: now.slice(0, 10),
  });
  await writeFile(file, `${JSON.stringify({
    finishedAt: now, exitCode: Number(code), stage, result,
    failStreak: ok ? 0 : (old.failStreak ?? 0) + 1,
    failingSince: ok ? null : (old.failingSince ?? now),
    lastOkAt: ok ? now : (old.lastOkAt ?? null),
    alerts, known,
  }, null, 2)}\n`, 'utf-8');
  for (const a of alerts) console.log(`  ‼ ${a}`);
}

#!/usr/bin/env node
// transform/normalize/run-all.mjs
// 跑完全部 normalize，印出每支的筆數與關鍵欄位覆蓋。單支壞掉不會中斷其他支。
//
//   node transform/normalize/run-all.mjs           全部
//   node transform/normalize/run-all.mjs moc ntch  只跑 id 含這些字的

import { readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RAW_DIR } from './_lib.mjs';

const DIR = path.resolve(fileURLToPath(import.meta.url), '..');
// --isolate <dir>（pipeline.mjs 給）：單支壞掉不讓整條停，把壞掉的來源寫進 <dir>/_failed.json，
// 由 check-health.mjs --isolate 隔離（observation 沒寫到，等於沿用上一版）。
const args = process.argv.slice(2);
const iso = args.indexOf('--isolate');
const isolateDir = iso > -1 ? args.splice(iso, 2)[1] : null;
const filter = args;
const files = (await readdir(DIR))
  .filter((f) => f.endsWith('.mjs') && !f.startsWith('_') && f !== 'run-all.mjs')
  .filter((f) => !filter.length || filter.some((k) => f.includes(k)))
  .sort();

let total = 0, dropped = 0;
const failed = [];
// ingest/raw/ 不進版控。CI 是全新 checkout，只有這一輪抓到變動的來源才有 raw；
// 其餘來源的 observation 已經在 repo 裡，跳過就是維持原狀（不會被標成 disappeared）。
const noRaw = [];
const staleRaw = [];   // 本機 raw 比 CI 最後一次抓取舊（見 _lib.mjs readRaw）
for (const f of files) {
  const mod = await import(path.join(DIR, f));
  if (typeof mod.run !== 'function') { failed.push([f, '沒有 export run()']); continue; }
  try {
    const r = await mod.run();
    total += r?.ok ?? 0;
    dropped += r?.dropped ?? 0;
  } catch (err) {
    if (err?.code === 'ENOENT' && path.dirname(err.path ?? '') === RAW_DIR) { noRaw.push(f); continue; }
    if (err?.code === 'STALE_RAW') { staleRaw.push(f); continue; }
    failed.push([f, String(err?.message ?? err).slice(0, 160)]);
  }
}
const ran = files.length - noRaw.length - staleRaw.length;
console.error(`\n${ran - failed.length}/${ran} 支成功，共 ${total} 筆，丟棄 ${dropped} 筆`);
if (noRaw.length) console.error(`沒有 raw，跳過 ${noRaw.length} 支（observation 維持原狀）`);
if (staleRaw.length) {
  console.error(`raw 過期，跳過 ${staleRaw.length} 支（observation 維持原狀）：`
    + staleRaw.map((f) => f.replace(/\.mjs$/, '')).join(' '));
  console.error('  CI 已經抓過更新的版本。先 git pull；要在本機重跑這幾支，用 node transform/scheduler.mjs --force <id> 重抓');
}
for (const [f, e] of failed) console.error(`  ✗ ${f}  ${e}`);
if (isolateDir) {
  await writeFile(path.join(isolateDir, '_failed.json'),
    JSON.stringify(Object.fromEntries(failed.map(([f, e]) => [f.replace(/\.mjs$/, ''), `正規化失敗：${e}`]))), 'utf-8');
} else if (failed.length) process.exit(1);

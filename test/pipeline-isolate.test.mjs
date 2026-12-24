// 單一來源異常只隔離那支；大範圍異常才整條擋；縮水與隔離要能告警。
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { makeRoot, cleanup, runStage, readNd, readJson, obs, event, dayOffset } from './helpers/fixture.mjs';
import { diagnoseShrink } from '../transform/shrink.mjs';
import { sourceAlerts } from '../ops/source-alerts.mjs';

const gone = (o) => ({ ...o, disappearedAt: dayOffset(-1) });
const src = (id, n) => Array.from({ length: n }, (_, i) => obs(event(id, String(i))));
const broken = (id, n) => src(id, n).map(gone);
async function prevDir(bySource) {
  const d = await mkdtemp(path.join(tmpdir(), 'seh-prev-'));
  await mkdir(d, { recursive: true });
  for (const [id, rows] of Object.entries(bySource)) await writeFile(path.join(d, `${id}.ndjson`), rows.map((o) => JSON.stringify(o)).join('\n') + '\n');
  return d;
}

test('隔離：壞掉的一支換回上一版，其他照常，記起始日；恢復後移除', async () => {
  const root = await makeRoot({ bad: broken('bad', 5), ok: src('ok', 30) });
  const prev = await prevDir({ bad: src('bad', 5), ok: src('ok', 29) });
  const r = await runStage(root, 'check-health.mjs', ['--isolate', prev]);
  assert.equal(r.code, 0, r.stdout + r.stderr);
  assert.equal((await readNd(root, 'data/observation/bad.ndjson')).filter((o) => !o.disappearedAt).length, 5);
  assert.equal((await readNd(root, 'data/observation/ok.ndjson')).length, 30, '其他來源的新資料要留著');
  assert.equal((await readJson(root, 'data/source-quarantine.json')).bad.since, dayOffset(0));
  // 換回好資料後再跑一次就恢復
  assert.equal((await runStage(root, 'check-health.mjs', ['--isolate', prev])).code, 0);
  assert.deepEqual(await readJson(root, 'data/source-quarantine.json'), {});
  await cleanup(root);
});

test('大範圍：同一輪新壞 5 支、或未結束活動少兩成以上，整條擋', async () => {
  const ids = ['a', 'b', 'c', 'd', 'e'];
  let root = await makeRoot(Object.fromEntries(ids.map((i) => [i, broken(i, 3)])));
  let r = await runStage(root, 'check-health.mjs', ['--isolate', await prevDir(Object.fromEntries(ids.map((i) => [i, src(i, 3)])))]);
  assert.equal(r.code, 1);
  assert.match(r.stderr, /新壞掉 5 支/);
  await cleanup(root);
  // 每支都還有六成（單支檢查只警告），合計少了四成
  const drop = (i) => [...src(i, 6), ...Array.from({ length: 4 }, (_, k) => gone(obs(event(i, `x${k}`))))];
  root = await makeRoot({ a: drop('a'), b: drop('b') });
  r = await runStage(root, 'check-health.mjs', ['--isolate', await prevDir({ a: src('a', 10), b: src('b', 10) })]);
  assert.equal(r.code, 1);
  assert.match(r.stderr, /未結束活動 20 → 12/);
  await cleanup(root);
});

test('縮水診斷：分得出「不再回傳已結束」與「沒抓完整」', () => {
  const row = (id, day) => ({ UID: id, endDate: day });
  const old = [...Array(80).keys()].map((i) => row(`o${i}`, '2026/01/01')).concat([...Array(20).keys()].map((i) => row(`n${i}`, '2027/01/01')));
  const a = diagnoseShrink(old, old.slice(80), '2026-12-22');
  assert.equal(a.missingOngoing, 0); assert.match(a.guess, /accept-shrink/);
  const b = diagnoseShrink(old, old.slice(0, 40), '2026-12-22');
  assert.equal(b.missingOngoing, 20); assert.match(b.guess, /沒抓完整/);
});

test('告警：滿 2 天才報，附筆數；已登記修不了的不進 alerts', () => {
  const shrink = (since) => ({ shrink: { since, prev: 1727, count: 502, prevOngoing: 400, missingOngoing: 3, guess: 'g' } });
  const { alerts, known } = sourceAlerts({
    today: '2026-12-22', known: { k: '官網擋抓取' },
    quarantine: { q: { since: '2026-12-20', reason: '剩 2 筆' }, q1: { since: '2026-12-21', reason: 'x' } },
    state: { s: shrink('2026-12-19'), s1: shrink('2026-12-21'), f: { consecutiveFailures: 3, lastError: 'e' }, k: { consecutiveFailures: 9, lastError: 'e' } },
  });
  assert.equal(alerts.length, 3);
  assert.match(alerts.join('\n'), /1727 筆、這次 502 筆/);
  assert.match(alerts.join('\n'), /停更 2 天/);
  assert.equal(known.length, 1);
});

test('縮水沿用：這次的照收，上次有這次沒有且還沒結束的帶著，已結束的不帶', async () => {
  const { carryOverOngoing } = await import('../transform/shrink.mjs');
  const row = (i, d) => ({ UID: `u${i}`, title: `t${i}`, endDate: d });
  const prev = [row(1, '2027-03-01'), row(2, '2026-12-01'), row(3, '2027-01-10'), row(4, '2027-02-01')];
  const next = [{ ...row(1, '2027-03-05') }, row(5, '2027-04-01')];
  const m = carryOverOngoing(prev, next, '2026-12-25');
  assert.equal(m.carried, 2);
  assert.deepEqual(m.rows.map((r) => r.UID), ['u1', 'u5', 'u3', 'u4']);
  assert.equal(m.rows[0].endDate, '2027-03-05');
  assert.equal(carryOverOngoing(prev, [], '2026-12-25'), null);
});

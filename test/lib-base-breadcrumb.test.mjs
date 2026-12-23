// 麵包屑只能有一條看得到：Base.astro 只給結構化資料，畫面由 <Breadcrumb> 負責（2026-12-10～23 曾全站重複）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('Base.astro 不自己畫麵包屑', () => {
  const src = readFileSync(new URL('../src/layouts/Base.astro', import.meta.url), 'utf8');
  assert.ok(src.includes('breadcrumbList(breadcrumbs)'));
  assert.ok(!/breadcrumbs\.map\(/.test(src));
});

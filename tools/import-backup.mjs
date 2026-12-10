#!/usr/bin/env node
/**
 * 把站内「导出数据」得到的 devblog-YYYY-MM-DD.json 转换成仓库用的 content/site.json。
 * 这样你在浏览器里写了很久的文章，一步就能搬进 git。
 *
 *   node tools/import-backup.mjs ~/Downloads/devblog-2026-12-10.json
 *   node tools/import-backup.mjs backup.json --merge   # 与现有内容合并（按 id 去重，备份优先）
 */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const CONTENT = path.join(ROOT, 'content', 'site.json');

async function main() {
  const file = process.argv[2];
  if (!file) {
    console.error('用法: node tools/import-backup.mjs <备份 JSON> [--merge]');
    process.exit(1);
  }
  const backup = JSON.parse(await readFile(path.resolve(file), 'utf8'));
  if (!Array.isArray(backup.posts)) {
    console.error('✗ 这个文件里没有 posts 数组，确认是站内「导出数据」下载的备份');
    process.exit(1);
  }

  const merge = process.argv.includes('--merge');
  let current = { version: 1, updatedAt: '', series: [], posts: [], checkins: [] };
  try {
    current = JSON.parse(await readFile(CONTENT, 'utf8'));
  } catch (e) { }

  const posts = merge
    ? [...backup.posts, ...(current.posts || []).filter((p) => !backup.posts.some((b) => b.id === p.id))]
    : backup.posts;

  const series = backup.seriesList || backup.series || current.series || [];
  const out = {
    version: 1,
    updatedAt: new Date().toISOString().slice(0, 10),
    series,
    posts,
    checkins: backup.checkins || current.checkins || [],
  };

  await writeFile(CONTENT, JSON.stringify(out, null, 2) + '\n', 'utf8');
  const drafts = posts.filter((p) => p.draft).length;
  console.log(`✓ 已写入 content/site.json：${posts.length} 篇（${drafts} 篇草稿）、${(out.checkins || []).length} 条动态、${series.length} 个系列`);
  console.log('  下一步：node tools/build.mjs 校验，然后提交');
}

main();

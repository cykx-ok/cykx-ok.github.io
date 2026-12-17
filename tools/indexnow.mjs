#!/usr/bin/env node
/**
 * 部署完成后向 IndexNow（Bing / Yandex / Seznam 等共享端点）提交有变更的 URL，
 * 让新文章、标签页、系列页更快被收录。
 * 用法：node tools/indexnow.mjs [--dry-run] [--all]
 */
import { readFile, readdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const HOST = 'cykx-ok.github.io';
const SITE = `https://${HOST}`;
const args = new Set(process.argv.slice(2));
const dryRun = args.has('--dry-run');
const forceAll = args.has('--all');

const files = await readdir(ROOT);
const keyFile = files.find(name => /^[a-f0-9]{32}\.txt$/.test(name));
if (!keyFile) {
  console.error('✗ 仓库根目录找不到 32 位 hex 的 IndexNow key 文件');
  process.exit(1);
}
const key = (await readFile(path.join(ROOT, keyFile), 'utf8')).trim();
const sitemap = await readFile(path.join(ROOT, 'sitemap.xml'), 'utf8');
const sitemapURLs = new Set(Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g), m => m[1].trim()));

let changed = [];
try {
  changed = execFileSync('git', ['diff', '--name-only', 'HEAD~1', 'HEAD'], { cwd: ROOT, encoding: 'utf8' })
    .split('\n').map(s => s.trim()).filter(Boolean);
} catch {
  changed = [];
}

let urls;
if (forceAll || changed.length === 0) {
  urls = Array.from(sitemapURLs);
} else {
  const all = new Set();
  let full = false;
  for (const file of changed) {
    if (/^(content\/|index\.html$|llms|sitemap|og\/)/.test(file)) full = true;
    let m = file.match(/^posts\/(\d+)\//);
    if (m) all.add(`${SITE}/posts/${m[1]}/`);
    m = file.match(/^posts\/(\d+)\.md$/);
    if (m) all.add(`${SITE}/posts/${m[1]}/`);
    m = file.match(/^tags\/([^/]+)\//);
    if (m) all.add(`${SITE}/tags/${m[1]}/`);
    m = file.match(/^series\/([^/]+)\//);
    if (m) all.add(`${SITE}/series/${m[1]}/`);
    if (/^(projects\/)/.test(file)) all.add(`${SITE}/projects/`);
    if (/^(index\.html|feed\.xml|feed\.json)$/.test(file)) full = true;
  }
  urls = full ? Array.from(sitemapURLs) : Array.from(all).filter(u => sitemapURLs.has(u));
}

if (!urls.length) {
  console.log('IndexNow: 本次提交没有需要通知搜索引擎的新 URL，跳过。');
  process.exit(0);
}

const payload = {
  host: HOST,
  key,
  keyLocation: `${SITE}/${keyFile}`,
  urlList: urls,
};
if (dryRun) {
  console.log(JSON.stringify({ ...payload, key: key.slice(0, 4) + '…' }, null, 2));
  console.log(`IndexNow dry-run: ${urls.length} 个 URL`);
  process.exit(0);
}

const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify(payload),
});
const text = await res.text().catch(() => '');
console.log(`IndexNow 提交 ${urls.length} 个 URL → HTTP ${res.status} ${text.slice(0, 200)}`);
if (!res.ok) process.exit(1);

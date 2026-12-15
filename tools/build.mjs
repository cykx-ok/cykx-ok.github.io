#!/usr/bin/env node
/**
 * 内容构建：校验 content/site.json，生成文章页、RSS 和站点地图。
 * 无第三方依赖，node tools/build.mjs 即可。
 */
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { publishPosts, postLink } from './publish-posts.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const CONTENT = path.join(ROOT, 'content', 'site.json');
const SITE = 'https://cykx-ok.github.io';

const BLOCK_TYPES = new Set(['h1', 'h2', 'h3', 'p', 'quote', 'ul', 'ol', 'hr', 'code', 'math', 'mermaid', 'table', 'image', 'gallery']);

function fail(msg) {
  console.error('✗ ' + msg);
  process.exitCode = 1;
}

function validate(data) {
  const problems = [];
  if (!Array.isArray(data.posts)) problems.push('posts 必须是数组');
  if (data.series && !Array.isArray(data.series)) problems.push('series 必须是数组');
  if (data.checkins && !Array.isArray(data.checkins)) problems.push('checkins 必须是数组');

  const ids = new Set();
  (data.posts || []).forEach((p, i) => {
    const at = `posts[${i}]「${p.title || '无标题'}」`;
    if (!Number.isSafeInteger(p.id) || p.id < 0) problems.push(`${at} id 必须是非负安全整数`);
    else if (ids.has(p.id)) problems.push(`${at} id 重复 (${p.id})`);
    else ids.add(p.id);
    if (!p.title) problems.push(`${at} 缺少标题`);
    if (!Array.isArray(p.blocks) || !p.blocks.length) problems.push(`${at} blocks 为空`);
    (p.blocks || []).forEach((b, j) => {
      if (!b || !BLOCK_TYPES.has(b.type)) problems.push(`${at} blocks[${j}] 类型不认识: ${b && b.type}`);
      if (b && b.type === 'table' && !Array.isArray(b.rows)) problems.push(`${at} blocks[${j}] table 缺少 rows`);
      if (b && b.type === 'gallery') {
        if (!Array.isArray(b.items) || !b.items.length) problems.push(`${at} blocks[${j}] gallery 缺少 items`);
        (b.items || []).forEach((item, k) => {
          if (!item || !item.src) problems.push(`${at} blocks[${j}].items[${k}] 缺少 src`);
          else if (item.src.startsWith('/') && !existsSync(path.join(ROOT, item.src))) problems.push(`${at} blocks[${j}].items[${k}] 图片不存在：${item.src}`);
        });
      }
      if (b && b.type === 'image') {
        if (!b.src) problems.push(`${at} blocks[${j}] image 缺少 src`);
        else if (b.src.startsWith('/') && !existsSync(path.join(ROOT, b.src))) problems.push(`${at} blocks[${j}] 图片不存在：${b.src}`);
        if (b.poster !== undefined && (typeof b.poster !== 'string' || !b.poster.startsWith('/assets/') || !existsSync(path.join(ROOT, b.poster)))) {
          problems.push(`${at} blocks[${j}] poster 必须指向本地 assets 中的图片`);
        }
        if ((b.width !== undefined || b.height !== undefined) && ![b.width, b.height].every(size => Number.isSafeInteger(size) && size > 0)) {
          problems.push(`${at} blocks[${j}] 图片宽高必须为正整数`);
        }
      }
    });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(p.date || '') || !Number.isFinite(Date.parse(p.date)) || new Date(p.date).toISOString().slice(0, 10) !== p.date) problems.push(`${at} 日期格式应为 YYYY-MM-DD`);
  });

  const seriesIds = new Set((data.series || []).map((s) => s.id));
  (data.posts || []).forEach((p) => {
    if (p.series && !seriesIds.has(p.series)) problems.push(`「${p.title}」指向了不存在的系列 ${p.series}`);
  });
  return problems;
}

async function sitemap(data, published) {
  const today = new Date().toISOString().slice(0, 10);
  const urls = [`  <url><loc>${SITE}/</loc><lastmod>${data.updatedAt || today}</lastmod><changefreq>weekly</changefreq><priority>1.0</priority></url>`];
  for (const post of published) {
    urls.push(`  <url><loc>${postLink(SITE, post)}</loc><lastmod>${post.updatedAt || post.date}</lastmod></url>`);
  }
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`;
  await writeFile(path.join(ROOT, 'sitemap.xml'), xml, 'utf8');
  return urls.length;
}

async function versionAssets() {
  const index = path.join(ROOT, 'index.html');
  const original = await readFile(index, 'utf8');
  const assets = /((?:href|src)=")(css\/[^"?]+\.css|js\/[^"?]+\.js|favicon\.svg)(?:\?v=[\w-]+)?"/g;
  const marker = /(<meta name="blog-build" content=")[\w-]+"/;
  if (!marker.test(original)) throw new Error('index.html 缺少 blog-build 标记');
  const template = original.replace(marker, '$1dev"').replace(assets, '$1$2"');
  const hash = createHash('sha256').update(template);
  const files = Array.from(template.matchAll(assets), (match) => match[2]);
  for (const file of [...files, 'js/08-lab.js', 'js/18-trials.js']) {
    hash.update(file).update(await readFile(path.join(ROOT, file)));
  }
  const build = hash.digest('hex').slice(0, 12);
  const html = template.replace(marker, (_, prefix) => `${prefix}${build}"`)
    .replace(assets, (_, prefix, file) => `${prefix}${file}?v=${build}"`);
  if (original !== html && !process.argv.includes('--posts-only')) await writeFile(index, html);
  console.log(`✓ 博客资源版本 ${build}`);
  return html;
}

async function main() {
  if (!existsSync(CONTENT)) {
    fail('找不到 content/site.json');
    return;
  }
  const raw = await readFile(CONTENT, 'utf8');
  let data;
  try {
    data = JSON.parse(raw);
  } catch (e) {
    fail('content/site.json 不是合法 JSON：' + e.message);
    return;
  }

  const problems = validate(data);
  if (problems.length) {
    problems.forEach((p) => fail(p));
    return;
  }

  const published = (data.posts || []).filter((p) => !p.draft);
  const drafts = (data.posts || []).length - published.length;
  const bytes = Buffer.byteLength(raw);
  const template = await versionAssets();
  await publishPosts(ROOT, SITE, template, published);
  const n = await sitemap(data, published);
  console.log(`✓ posts/ 和 feed.xml 已更新（${published.length} 篇）`);

  console.log(`✓ 校验通过：${published.length} 篇已发布${drafts ? `、${drafts} 篇草稿` : ''}，${(data.checkins || []).length} 条动态，${(data.series || []).length} 个系列`);
  console.log(`✓ content/site.json ${(bytes / 1024).toFixed(1)} KB`);
  console.log(`✓ sitemap.xml 已更新（${n} 条 URL）`);

  const inline = (raw.match(/data:image\//g) || []).length;
  if (inline > 0) {
    console.warn(`⚠ 内容里有 ${inline} 张内联 base64 图片，建议在站内点「同步到仓库」自动转存到 assets/uploads/`);
  }
}

main();

#!/usr/bin/env node
/**
 * 把仓库 README 原样导入成一篇文章 —— 项目介绍只有一份，README 改了重跑一次即可。
 *
 *   node tools/import-readme.mjs --repo cykx-ok/calendar_helper --readme ../calendar_helper/README.md \
 *        --id 13 --title "菜鱼日历小助手" --tags 开源项目,macOS,Android,iOS --write
 *
 * 参数：
 *   --repo    owner/name，用来把相对图片换成 raw 地址、相对链接换成仓库地址
 *   --readme  README 路径或 URL
 *   --id      文章 id（重复则覆盖该篇 blocks）
 *   --title / --tags / --date / --color / --series / --series-order
 *   --write   写进 content/site.json（不加则只打印 JSON）
 */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const CONTENT = path.join(ROOT, 'content', 'site.json');

function arg(name, fallback = '') {
  const i = process.argv.indexOf('--' + name);
  return i > -1 ? process.argv[i + 1] : fallback;
}
const flag = (name) => process.argv.includes('--' + name);

const REPO = arg('repo');
const RAW = `https://raw.githubusercontent.com/${REPO}/main/`;
const BLOB = `https://github.com/${REPO}/blob/main/`;
const IMG_EXT = /\.(png|jpe?g|gif|svg|webp|avif)$/i;

function fixUrl(url) {
  if (/^(https?:|mailto:|data:)/.test(url)) return url;
  if (url.startsWith('#')) return null;
  if (url.startsWith('../../')) return `https://github.com/${REPO}/` + url.replace(/^\.\.\/\.\.\//, '');
  return BLOB + url.replace(/^\.\//, '');
}

function fixInline(text) {
  return text
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/?sub>/gi, '')
    .replace(/<\/?(b|strong|i|em)>/gi, '')
    .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (m, alt, src) => `![${alt}](${src.startsWith('http') ? src : RAW + src})`)
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (m, label, url) => {
      const fixed = fixUrl(url);
      return fixed ? `[${label}](${fixed})` : label;
    })
    .replace(/[ \t]+/g, ' ')
    .trim();
}

function stripTags(text) {
  return text.replace(/<[^>]+>/g, '').trim();
}

function parseImg(line) {
  const src = line.match(/src="([^"]+)"/);
  if (!src) return null;
  const width = line.match(/width="?(\d+)/);
  const alt = line.match(/alt="([^"]*)"/);
  const url = /^https?:/.test(src[1]) ? src[1] : RAW + src[1].replace(/^\.\//, '');
  if (width && Number(width[1]) < 120) return null; // 顶部 logo
  return { type: 'image', src: url, alt: alt ? alt[1] : '', wide: width ? Number(width[1]) >= 400 : false };
}

function imageCell(cell) {
  const md = cell.match(/!\[([^\]]*)\]\(([^)]+)\)/);
  if (md) return { src: /^https?:/.test(md[2]) ? md[2] : RAW + md[2], alt: md[1] };
  const html = parseImg(cell);
  return html ? { src: html.src, alt: html.alt } : null;
}

function parseTable(lines) {
  const rows = lines
    .map((line) => line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim()))
    .filter((cells) => !cells.every((c) => /^:?-{2,}:?$/.test(c) || c === ''));
  const body = rows.slice(1);
  const cells = body.flat();
  const allImages = body.length && cells.length && cells.every((c) => imageCell(c));
  if (allImages) {
    const items = [];
    body.forEach((row) => row.forEach((cell) => {
      const img = imageCell(cell);
      if (img && img.src) items.push({ src: img.src, alt: img.alt, caption: img.alt });
    }));
    return { type: 'gallery', items };
  }
  return { type: 'table', rows: rows.map((row) => row.map(fixInline)) };
}

export function readmeToBlocks(markdown) {
  const src = markdown.replace(/\r\n/g, '\n');
  const lines = src.split('\n');
  const blocks = [];
  let para = [];
  let lastImage = null;
  let i = 0;

  const flush = () => {
    if (!para.length) return;
    const text = fixInline(para.join(' '));
    para = [];
    if (text) blocks.push({ type: 'p', content: text });
  };

  while (i < lines.length) {
    const raw = lines[i];
    const line = raw.trim();

    if (!line) { flush(); i++; continue; }
    if (/^<div\s+align="center">/i.test(line) || /^<\/div>$/i.test(line)) { flush(); i++; continue; }
    if (/^<p\s+align="center">/i.test(line)) {
      flush();
      const inner = line.replace(/^<p[^>]*>|<\/p>$/gi, '');
      const img = parseImg(inner);
      if (img) { blocks.push(img); lastImage = img; }
      i++;
      continue;
    }
    if (/^<img\b/i.test(line)) {
      flush();
      const img = parseImg(line);
      if (img) { blocks.push(img); lastImage = img; }
      i++;
      continue;
    }
    if (/^<sub>/i.test(line)) {
      flush();
      const caption = stripTags(line);
      if (lastImage && caption) lastImage.caption = caption;
      else if (caption) blocks.push({ type: 'p', content: caption });
      i++;
      continue;
    }
    if (/^<br\s*\/?>$/i.test(line)) { flush(); i++; continue; }
    if (line === '---') { flush(); blocks.push({ type: 'hr' }); i++; continue; }

    const fence = line.match(/^```(\w*)/);
    if (fence) {
      flush();
      const code = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i].trim())) code.push(lines[i++]);
      i++;
      blocks.push({ type: 'code', lang: fence[1] || 'plain', content: code.join('\n') });
      continue;
    }

    if (/^\|/.test(line)) {
      flush();
      const tableLines = [];
      while (i < lines.length && /^\|/.test(lines[i].trim())) tableLines.push(lines[i++]);
      blocks.push(parseTable(tableLines));
      continue;
    }

    const heading = line.match(/^(#{1,4})\s+(.*)$/);
    if (heading) {
      flush();
      const level = heading[1].length;
      const text = fixInline(heading[2]);
      if (level <= 2) blocks.push({ type: 'h2', content: text });
      else if (level === 3) blocks.push({ type: 'h3', content: text });
      else blocks.push({ type: 'p', content: `**${text}**` });
      i++;
      continue;
    }

    if (/^[-*]\s+/.test(line)) {
      flush();
      blocks.push({ type: 'ul', content: fixInline(line.replace(/^[-*]\s+/, '')) });
      i++;
      continue;
    }

    if (/^>\s?/.test(line)) {
      flush();
      blocks.push({ type: 'quote', content: fixInline(line.replace(/^>\s?/, '')) });
      i++;
      continue;
    }

    // 顶部的导航链接行（下载 / 桌面组件 / English …）不进正文
    if ((line.match(/\]\(#/g) || []).length >= 2) {
      flush();
      i++;
      continue;
    }

    para.push(line);
    i++;
  }
  flush();

  // 正文第一块如果是 h2，就是 README 里的 # 标题，标题由文章自己提供，去掉
  if (blocks[0] && blocks[0].type === 'h2') blocks.shift();
  return blocks;
}

const readmePath = arg('readme');
if (readmePath) {
  const markdown = /^https?:/.test(readmePath)
    ? await (await fetch(readmePath)).text()
    : await readFile(path.resolve(process.cwd(), readmePath), 'utf8');
  const blocks = readmeToBlocks(markdown);
  const id = Number(arg('id', '0'));
  const post = {
    id,
    date: arg('date', new Date().toISOString().slice(0, 10)),
    tags: arg('tags', '开源项目').split(',').map((s) => s.trim()).filter(Boolean),
    draft: false,
    color: arg('color', '#5b5bd6'),
    series: arg('series', 's3'),
    seriesOrder: Number(arg('series-order', '0')) || undefined,
    pinned: false,
    title: arg('title', '项目介绍'),
    projectRepo: arg('project-repo', '') || undefined,
    blocks,
  };
  if (!post.seriesOrder) delete post.seriesOrder;
  if (flag('write')) {
    const data = JSON.parse(await readFile(CONTENT, 'utf8'));
    const at = data.posts.findIndex((p) => p.id === id);
    if (at > -1) data.posts[at] = { ...data.posts[at], ...post };
    else data.posts.push(post);
    data.updatedAt = post.date;
    await writeFile(CONTENT, JSON.stringify(data, null, 2) + '\n');
    console.log(`✓ 写入第 ${id} 篇（${blocks.length} 块）`);
  } else {
    console.log(JSON.stringify(post, null, 2));
  }
}
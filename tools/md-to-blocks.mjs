#!/usr/bin/env node
/**
 * 把 Markdown 转成站点用的 blocks 结构，方便直接改文件写文章。
 *
 *   node tools/md-to-blocks.mjs posts/hello.md
 *   node tools/md-to-blocks.mjs posts/hello.md --append    # 直接写进 content/site.json
 *
 * front matter 支持：title / date / tags / series / color / draft
 */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const CONTENT = path.join(ROOT, 'content', 'site.json');

function slug(s) {
  return String(s).toLowerCase().replace(/[^\w\u4e00-\u9fa5]+/g, '-').replace(/^-|-$/g, '') || 'post';
}

function parseFrontMatter(src) {
  const m = src.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return { meta: {}, body: src };
  const meta = {};
  m[1].split(/\r?\n/).forEach((line) => {
    const kv = line.match(/^([\w-]+)\s*:\s*(.*)$/);
    if (!kv) return;
    let v = kv[2].trim().replace(/^["']|["']$/g, '');
    if (/^\[.*\]$/.test(v)) v = v.slice(1, -1).split(',').map((s) => s.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
    meta[kv[1]] = v;
  });
  return { meta, body: src.slice(m[0].length) };
}

export function markdownToBlocks(md) {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  let i = 0;

  const push = (b) => blocks.push(b);

  while (i < lines.length) {
    const line = lines[i];

    // 代码块
    const fence = line.match(/^```(\w*)\s*$/);
    if (fence) {
      const lang = fence[1] || 'plain';
      const code = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) code.push(lines[i++]);
      i++;
      push(lang === 'mermaid'
        ? { type: 'mermaid', content: code.join('\n') }
        : { type: 'code', lang, content: code.join('\n') });
      continue;
    }

    // 块级公式 $$ ... $$
    if (line.trim() === '$$') {
      const tex = [];
      i++;
      while (i < lines.length && lines[i].trim() !== '$$') tex.push(lines[i++]);
      i++;
      push({ type: 'math', content: tex.join('\n') });
      continue;
    }

    // 表格
    if (/^\|.*\|\s*$/.test(line) && /^\|[\s:|-]+\|\s*$/.test(lines[i + 1] || '')) {
      const rows = [];
      const cells = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      rows.push(cells(line));
      i += 2;
      while (i < lines.length && /^\|.*\|\s*$/.test(lines[i])) rows.push(cells(lines[i++]));
      push({ type: 'table', rows });
      continue;
    }

    // 标题
    const h = line.match(/^(#{1,3})\s+(.*)$/);
    if (h) { push({ type: 'h' + h[1].length, content: h[2] }); i++; continue; }

    // 分隔线
    if (/^(-{3,}|\*{3,})\s*$/.test(line)) { push({ type: 'hr' }); i++; continue; }

    // 引用（连续行合并）
    if (/^>\s?/.test(line)) {
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ''));
      push({ type: 'quote', content: buf.join(' ') });
      continue;
    }

    // 图片：![说明](/path/xx.jpg "图注")  图注可省略
    const img = line.match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)\s*$/);
    if (img) {
      const block = { type: 'image', src: img[2] };
      if (img[1]) block.alt = img[1];
      if (img[3]) block.caption = img[3];
      push(block);
      i++;
      continue;
    }

    // 无序 / 有序列表：逐条成块，和编辑器一致
    if (/^[-*]\s+/.test(line)) { push({ type: 'ul', content: line.replace(/^[-*]\s+/, '') }); i++; continue; }
    if (/^\d+\.\s+/.test(line)) { push({ type: 'ol', content: line.replace(/^\d+\.\s+/, '') }); i++; continue; }

    // 空行
    if (!line.trim()) { i++; continue; }

    // 普通段落：连续非空行合并成段
    const buf = [line.trim()];
    i++;
    while (i < lines.length && lines[i].trim() && !/^```|^#{1,3}\s|^[-*]\s|^\d+\.\s|^>|^\|/.test(lines[i])) {
      buf.push(lines[i++].trim());
    }
    push({ type: 'p', content: buf.join(' ') });
  }
  return blocks;
}

async function main() {
  const file = process.argv[2];
  if (!file) {
    console.error('用法: node tools/md-to-blocks.mjs <markdown 文件> [--append]');
    process.exit(1);
  }
  const src = await readFile(path.resolve(file), 'utf8');
  const { meta, body } = parseFrontMatter(src);
  const blocks = markdownToBlocks(body).map((b, idx) => ({ id: `b${Date.now()}${idx}`, ...b }));

  const post = {
    id: Number(meta.id) || Date.now(),
    date: meta.date || new Date().toISOString().slice(0, 10),
    title: meta.title || path.basename(file, '.md'),
    tags: Array.isArray(meta.tags) ? meta.tags : meta.tags ? [meta.tags] : ['未分类'],
    draft: String(meta.draft) === 'true',
    color: meta.color || '#6366f1',
    series: meta.series || null,
    seriesOrder: Number(meta.seriesOrder) || 0,
    pinned: String(meta.pinned) === 'true',
    blocks,
  };

  if (process.argv.includes('--append')) {
    const data = JSON.parse(await readFile(CONTENT, 'utf8'));
    data.posts = (data.posts || []).filter((p) => p.title !== post.title);
    data.posts.unshift(post);
    data.updatedAt = post.date;
    await writeFile(CONTENT, JSON.stringify(data, null, 2) + '\n', 'utf8');
    console.log(`✓ 已写入 content/site.json：「${post.title}」（${blocks.length} 个块）`);
  } else {
    console.log(JSON.stringify(post, null, 2));
  }
}

if (import.meta.url === `file://${process.argv[1]}`) main();

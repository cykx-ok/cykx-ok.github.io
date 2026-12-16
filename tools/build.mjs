#!/usr/bin/env node
/**
 * 内容构建：校验 content/site.json，生成文章页、RSS/JSON Feed、站点地图、
 * 实体落地页与 llms.txt。无第三方依赖，node tools/build.mjs 即可。
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { publishPosts, postLink } from './publish-posts.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const CONTENT = path.join(ROOT, 'content', 'site.json');
const PROJECTS = path.join(ROOT, 'content', 'projects.json');
const SITE = 'https://cykx-ok.github.io';

const BLOCK_TYPES = new Set(['h1', 'h2', 'h3', 'p', 'quote', 'ul', 'ol', 'hr', 'code', 'math', 'mermaid', 'table', 'image', 'gallery', 'demo']);
const DEMO_NAMES = new Set(['lunar-birthday', 'interview-timeline']);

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
    if (p.takeaways !== undefined && !Array.isArray(p.takeaways)) problems.push(`${at} takeaways 必须是数组`);
    (p.blocks || []).forEach((b, j) => {
      if (!b || !BLOCK_TYPES.has(b.type)) problems.push(`${at} blocks[${j}] 类型不认识: ${b && b.type}`);
      if (b && b.type === 'demo' && !DEMO_NAMES.has(b.name)) problems.push(`${at} blocks[${j}] 未知 demo: ${b.name}`);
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
        if (/\.mp4(\?|$)/i.test(b.src || '') && !b.poster) problems.push(`${at} blocks[${j}] 视频区块缺少 poster 海报图`);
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

async function sitemap(data, published, projects) {
  const today = new Date().toISOString().slice(0, 10);
  const urls = [`  <url><loc>${SITE}/</loc><lastmod>${data.updatedAt || today}</lastmod><changefreq>weekly</changefreq><priority>1.0</priority></url>`];
  for (const post of published) {
    urls.push(`  <url><loc>${postLink(SITE, post)}</loc><lastmod>${post.updatedAt || post.date}</lastmod></url>`);
  }
  for (const page of ['projects', 'articles', 'lab', 'about']) {
    urls.push(`  <url><loc>${SITE}/${page}/</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq><priority>0.7</priority></url>`);
  }
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`;
  await writeFile(path.join(ROOT, 'sitemap.xml'), xml, 'utf8');
  return urls.length;
}

/* ── 实体落地页：/projects/ /articles/ /lab/ /about/ ───────────────────────
   给爬虫和不想等 JS 的人一份服务端可读的列表；浏览器打开会立刻跳回对应的
   hash 路由，进入交互版。 */
function landingShell({ title, description, canonical, redirect, heading, lead, sections, jsonLd }) {
  return `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title}</title>
    <meta name="description" content="${description}" />
    <link rel="canonical" href="${canonical}" />
    <meta http-equiv="refresh" content="0;url=${redirect}" />
    <meta property="og:type" content="website" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:url" content="${canonical}" />
    <meta property="og:image" content="${SITE}/og-cover.png" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <link rel="alternate" type="application/rss+xml" title="菜鱼博客 · 最新文章" href="/feed.xml" />
${jsonLd ? `    <script type="application/ld+json">${jsonLd}</script>\n` : ''}    <style>
      :root { color-scheme: light dark; --bg: #fff; --text: #15171c; --muted: #5b6270; --accent: #086879; --line: #e8e7e3; --card: #f7f7f5; }
      @media (prefers-color-scheme: dark) { :root { --bg: #0e1529; --text: #f4f6ff; --muted: #a9b4cf; --accent: #83e8d0; --line: #24304d; --card: #141d38; } }
      * { box-sizing: border-box; }
      body { margin: 0; background: var(--bg); color: var(--text); font: 15px/1.8 -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', sans-serif; }
      main { max-width: 760px; margin: 0 auto; padding: 56px 20px 80px; }
      .crumb { font-size: 13px; color: var(--muted); }
      .crumb a { color: var(--accent); text-decoration: none; }
      h1 { font-size: 32px; letter-spacing: -.02em; margin: 18px 0 8px; line-height: 1.25; }
      .lead { color: var(--muted); margin: 0 0 26px; }
      h2 { font-size: 17px; margin: 34px 0 10px; }
      ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
      li { border: 1px solid var(--line); border-radius: 14px; padding: 14px 16px; background: var(--card); }
      li a { color: var(--accent); text-decoration: none; font-weight: 650; }
      li small { color: var(--muted); display: block; margin-top: 4px; font-size: 13px; }
      li p { margin: 4px 0 0; color: var(--text); opacity: .86; font-size: 14px; }
      .cta { display: inline-block; margin-top: 26px; padding: 11px 20px; border-radius: 999px; background: var(--accent); color: var(--bg); text-decoration: none; font-weight: 650; }
      footer { margin-top: 44px; color: var(--muted); font-size: 13px; }
      footer a { color: var(--accent); }
    </style>
  </head>
  <body>
    <main>
      <nav class="crumb"><a href="/">菜鱼博客</a> / ${heading}</nav>
      <h1>${heading}</h1>
      <p class="lead">${lead}</p>
      ${sections.join('\n      ')}
      <a class="cta" href="${redirect}">进入交互版 →</a>
      <footer>菜鱼博客 · <a href="/feed.xml">RSS</a> · <a href="/feed.json">JSON Feed</a> · <a href="https://github.com/cykx-ok">GitHub</a></footer>
    </main>
  </body>
</html>
`;
}

function escapeHTML(value) {
  return String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

async function landingPages(data, projects) {
  const published = (data.posts || []).filter(p => !p.draft).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const pages = {};

  const projectItems = projects.map(p => {
    const release = p.releases?.[0];
    const desc = String(p.description || '').split(/\s*[·|]\s*/)[0];
    return `<li><a href="/#project-${escapeHTML(p.repo)}">${escapeHTML(p.name)}</a> <small>${escapeHTML(p.language || '')}${release ? ' · ' + escapeHTML(release.tag) : ''} · ${escapeHTML(p.url)}</small><p>${escapeHTML(desc)}</p></li>`;
  }).join('\n        ');
  const softwareLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': projects.map(p => ({
      '@type': 'SoftwareApplication',
      name: p.name,
      description: String(p.description || '').split(/\s*[·|]\s*/)[0],
      url: p.url,
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: p.repo === 'caiyu-mac' ? 'macOS' : p.repo === 'cykx-ok.github.io' ? 'Web' : 'macOS, Android, iOS',
      softwareVersion: p.releases?.[0]?.tag?.replace(/^v/, ''),
      downloadUrl: p.releases?.[0]?.assets?.[0]?.url || p.url,
      screenshot: `${SITE}/${p.cover}`,
      author: { '@type': 'Person', name: '菜鱼（cykx）', url: 'https://github.com/cykx-ok' },
    })),
  }).replaceAll('<', '\\u003c');
  pages['projects'] = landingShell({
    title: '开源项目 · 菜鱼博客',
    description: '菜鱼 Mac 小助手、菜鱼照片小助手、菜鱼日历小助手、菜鱼面试小助手与这个博客：日常工具的源码与下载。',
    canonical: `${SITE}/#projects`, redirect: '/#projects',
    heading: '开源项目',
    lead: '四件日常工具和一座博客。点进任意一个项目，看截图、功能图解、作品手记与下载。',
    sections: [`<ul>\n        ${projectItems}\n      </ul>`],
    jsonLd: softwareLd,
  });

  const postItems = published.map(p =>
    `<li><a href="/posts/${p.id}/">${escapeHTML(p.title)}</a> <small>${escapeHTML(p.date)}${p.updatedAt && p.updatedAt !== p.date ? ' · 更新于 ' + escapeHTML(p.updatedAt) : ''} · ${(p.tags || []).map(escapeHTML).join(' / ')}</small><p>${escapeHTML(p.tldr || '')}</p></li>`
  ).join('\n        ');
  pages['articles'] = landingShell({
    title: '文章 · 菜鱼博客',
    description: '菜鱼博客的全部文章：每篇从一个具体的麻烦说起，带实机截图、动图与可交互示例。',
    canonical: `${SITE}/#articles`, redirect: '/#articles',
    heading: '文章',
    lead: '每篇作品手记都从一个具体的麻烦说起，配实机截图与动图；部分文章里还有可以直接上手拖的示例。',
    sections: [`<ul>\n        ${postItems}\n      </ul>`],
    jsonLd: JSON.stringify({ '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: published.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: postLink(SITE, p), name: p.title })) }).replaceAll('<', '\\u003c'),
  });

  const labItems = [
    ['菜鱼 Mac 小助手 · 36 项功能图解', '/?tour=caiyu-mac#lab', '菜单栏整理、全景调度台、风扇与窗口自动读取'],
    ['菜鱼日历小助手 · 25 项功能图解', '/?tour=calendar_helper#lab', '农历生日、待办、桌面卡片与月历'],
    ['菜鱼面试小助手 · 23 项功能图解', '/?tour=interview-board-mac#lab', '轮次箭头、筛选、改期与下一轮'],
    ['菜鱼照片小助手 · 16 项功能图解', '/?tour=photo-index#lab', 'Live Photo、图中文字搜索、人脸聚类'],
    ['视觉实验 · 7 个', '/#lab', '极光、群体、磁吸、玻璃、文字、滚动与变形'],
  ].map(([title, url, desc]) => `<li><a href="${url}">${escapeHTML(title)}</a><p>${escapeHTML(desc)}</p></li>`).join('\n        ');
  pages['lab'] = landingShell({
    title: '交互实验室 · 菜鱼博客',
    description: '用示例数据试用四款菜鱼助手，共 100 项功能图解；另有 7 个视觉实验。',
    canonical: `${SITE}/#lab`, redirect: '/#lab',
    heading: '交互实验室',
    lead: '产品体验的 100 项功能图解，加上 7 个视觉实验：都能点、能拖、能分享。',
    sections: [`<ul>\n        ${labItems}\n      </ul>`],
  });

  pages['about'] = landingShell({
    title: '关于 · 菜鱼博客',
    description: '关于菜鱼（cykx）和这个博客：日常小事，写进代码，留在这里。',
    canonical: `${SITE}/#about`, redirect: '/#about',
    heading: '关于',
    lead: '菜鱼（cykx）。日常小事，写进代码，留在这里。做本地优先的桌面和移动工具：菜鱼 Mac 小助手、菜鱼照片小助手、菜鱼日历小助手、菜鱼面试小助手，还有这座博客。',
    sections: [`<ul>
        <li><a href="https://github.com/cykx-ok">GitHub · @cykx-ok</a><p>源代码、Release 与反馈都在这里。</p></li>
        <li><a href="/feed.xml">RSS 订阅</a> · <a href="/feed.json">JSON Feed</a><p>全文输出，可导入任意阅读器。</p></li>
        <li><a href="/#lab">交互实验室</a><p>100 项产品功能图解与 7 个视觉实验。</p></li>
      </ul>`],
  });

  for (const [slug, html] of Object.entries(pages)) {
    const dir = path.join(ROOT, slug);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, 'index.html'), html, 'utf8');
  }
  return Object.keys(pages).length;
}

async function llmsTxt(data, projects) {
  const published = (data.posts || []).filter(p => !p.draft).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const lines = [
    '# 菜鱼博客',
    '',
    '> 菜鱼（cykx）的个人站：四件本地优先的日常工具（菜鱼 Mac 小助手、菜鱼照片小助手、菜鱼日历小助手、菜鱼面试小助手）与这个博客。日常小事，写进代码，留在这里。',
    '',
    '站点首页：https://cykx-ok.github.io/',
    '交互实验室（100 项产品功能图解 + 7 个视觉实验）：https://cykx-ok.github.io/#lab',
    '全文 RSS：https://cykx-ok.github.io/feed.xml',
    'JSON Feed：https://cykx-ok.github.io/feed.json',
    '',
    '## 项目',
    '',
  ];
  for (const p of projects) {
    const desc = String(p.description || '').split(/\s*[·|]\s*/)[0];
    const tag = p.releases?.[0]?.tag || '';
    lines.push(`- [${p.name}](${p.url}): ${desc}${tag ? ` 最新版本 ${tag}` : ''}。详情页：https://cykx-ok.github.io/#project-${p.repo}`);
  }
  lines.push('', '## 文章', '');
  for (const post of published) {
    lines.push(`- [${post.title}](${postLink(SITE, post)}): ${post.tldr || ''}`);
  }
  lines.push('', '## 其他', '', '- [开源项目列表](https://cykx-ok.github.io/projects/)', '- [文章列表](https://cykx-ok.github.io/articles/)', '- [交互实验室](https://cykx-ok.github.io/lab/)', '- [关于](https://cykx-ok.github.io/about/)', '');
  await writeFile(path.join(ROOT, 'llms.txt'), lines.join('\n'), 'utf8');
  return lines.length;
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

  const { projects } = JSON.parse(await readFile(PROJECTS, 'utf8'));
  const published = (data.posts || []).filter((p) => !p.draft);
  const drafts = (data.posts || []).length - published.length;
  const bytes = Buffer.byteLength(raw);
  const template = await versionAssets();
  await publishPosts(ROOT, SITE, template, published, data);
  const n = await sitemap(data, published, projects);
  const pages = await landingPages(data, projects);
  const llmsLines = await llmsTxt(data, projects);
  console.log(`✓ posts/、feed.xml、feed.json 已更新（${published.length} 篇文章，全文输出）`);
  console.log(`✓ 实体落地页 ${pages} 个、llms.txt ${llmsLines} 行`);

  console.log(`✓ 校验通过：${published.length} 篇已发布${drafts ? `、${drafts} 篇草稿` : ''}，${(data.checkins || []).length} 条动态，${(data.series || []).length} 个系列`);
  console.log(`✓ content/site.json ${(bytes / 1024).toFixed(1)} KB`);
  console.log(`✓ sitemap.xml 已更新（${n} 条 URL）`);

  const inline = (raw.match(/data:image\//g) || []).length;
  if (inline > 0) {
    console.warn(`⚠ 内容里有 ${inline} 张内联 base64 图片，建议在站内点「同步到仓库」自动转存到 assets/uploads/`);
  }
}

main();
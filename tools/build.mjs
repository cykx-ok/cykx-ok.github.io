#!/usr/bin/env node
/**
 * 内容构建：校验 content/site.json，打包压缩 JS/CSS，生成文章页、标签页、系列页、
 * RSS/JSON Feed、站点地图、实体落地页、llms.txt 与 llms-full.txt。
 */
import { readFile, writeFile, mkdir, rm, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { publishPosts, postLink, postMarkdown, postDescription, feedXML } from './publish-posts.mjs';
import { bundleAssets } from './bundle.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const CONTENT = path.join(ROOT, 'content', 'site.json');
const PROJECTS = path.join(ROOT, 'content', 'projects.json');
const TAG_SLUGS = path.join(ROOT, 'content', 'tag-slugs.json');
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
        else if (b.src.startsWith('/') && !existsSync(path.join(ROOT, b.src))) problems.push(`${at} blocks[${j}] image 不存在：${b.src}`);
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

function escapeHTML(value) {
  return String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

/* 标签 slug 映射：已有映射保持不变；新出现的标签自动补一个稳定短 slug 并写回文件。 */
async function ensureTagSlugs(data) {
  let map = {};
  try { map = JSON.parse(await readFile(TAG_SLUGS, 'utf8')); } catch {}
  const tags = new Set();
  for (const p of data.posts || []) (p.tags || []).forEach(t => tags.add(t));
  let dirty = false;
  for (const tag of tags) {
    if (!map[tag]) {
      map[tag] = 'tag-' + createHash('sha1').update(tag).digest('hex').slice(0, 6);
      dirty = true;
    }
  }
  if (dirty) await writeFile(TAG_SLUGS, JSON.stringify(map, null, 2) + '\n', 'utf8');
  return map;
}

function sortedPublished(data) {
  return (data.posts || []).filter(p => !p.draft).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}

function tagGroups(data) {
  const published = sortedPublished(data);
  const counts = new Map();
  for (const post of published) for (const tag of post.tags || []) {
    if (!counts.has(tag)) counts.set(tag, []);
    counts.get(tag).push(post);
  }
  return Array.from(counts, ([tag, posts]) => ({ tag, posts }))
    .sort((a, b) => b.posts.length - a.posts.length || a.tag.localeCompare(b.tag, 'zh-CN'));
}

function postListItem(p) {
  return `<li><a href="/posts/${p.id}/">${escapeHTML(p.title)}</a> <small>${escapeHTML(p.date)}${p.updatedAt && p.updatedAt !== p.date ? ' · 更新于 ' + escapeHTML(p.updatedAt) : ''} · ${(p.tags || []).map(escapeHTML).join(' / ')}</small><p>${escapeHTML(p.tldr || '')}</p></li>`;
}

function itemListLd(items) {
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemListElement: items.map((item, i) => ({ '@type': 'ListItem', position: i + 1, url: item.url, name: item.name })),
  }).replaceAll('<', '\\u003c');
}

async function sitemap(data, published, projects, groups, slugMap) {
  const today = new Date().toISOString().slice(0, 10);
  const urls = [`  <url><loc>${SITE}/</loc><lastmod>${data.updatedAt || today}</lastmod><changefreq>weekly</changefreq><priority>1.0</priority></url>`];
  for (const post of published) {
    urls.push(`  <url><loc>${postLink(SITE, post)}</loc><lastmod>${post.updatedAt || post.date}</lastmod></url>`);
  }
  for (const page of ['projects', 'articles', 'lab', 'about']) {
    urls.push(`  <url><loc>${SITE}/${page}/</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq><priority>0.7</priority></url>`);
  }
  urls.push(`  <url><loc>${SITE}/tags/</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq><priority>0.6</priority></url>`);
  for (const group of groups) {
    const slug = slugMap[group.tag];
    urls.push(`  <url><loc>${SITE}/tags/${slug}/</loc><lastmod>${group.posts[0].updatedAt || group.posts[0].date || today}</lastmod><changefreq>weekly</changefreq><priority>0.5</priority></url>`);
  }
  urls.push(`  <url><loc>${SITE}/series/</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq><priority>0.6</priority></url>`);
  for (const s of data.series || []) {
    const sp = published.filter(p => p.series === s.id);
    const last = sp.map(p => p.updatedAt || p.date).sort().pop() || today;
    urls.push(`  <url><loc>${SITE}/series/${encodeURIComponent(s.id)}/</loc><lastmod>${last}</lastmod><changefreq>weekly</changefreq><priority>0.5</priority></url>`);
  }
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`;
  await writeFile(path.join(ROOT, 'sitemap.xml'), xml, 'utf8');
  return urls.length;
}

/* ── 落地页 / 标签页 / 系列页的共用外壳 ─────────────────────────────── */
function landingShell({ title, description, canonical, redirect, heading, lead, sections, jsonLd, feed, ctaHref, ctaLabel }) {
  const desc = escapeHTML(description);
  const feedHref = feed || '/feed.xml';
  return `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title}</title>
    <meta name="description" content="${desc}" />
    <link rel="canonical" href="${canonical}" />
${redirect ? `    <meta http-equiv="refresh" content="0;url=${redirect}" />\n` : ''}    <meta property="og:type" content="website" />
    <meta property="og:locale" content="zh_CN" />
    <meta property="og:locale:alternate" content="en_US" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${desc}" />
    <meta property="og:url" content="${canonical}" />
    <meta property="og:image" content="${SITE}/og-cover.png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${title}" />
    <meta name="twitter:description" content="${desc}" />
    <meta name="twitter:image" content="${SITE}/og-cover.png" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <link rel="alternate" type="application/rss+xml" title="菜鱼博客 · 最新文章" href="/feed.xml" />
${feed ? `    <link rel="alternate" type="application/rss+xml" title="${title} · RSS" href="${feed}" />\n` : ''}${jsonLd ? `    <script type="application/ld+json">${jsonLd}</script>\n` : ''}    <style>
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
      .feed-line { margin: 0 0 18px; font-size: 14px; }
      .feed-line a { color: var(--accent); font-weight: 650; text-decoration: none; }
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
      ${redirect || ctaHref ? `<a class="cta" href="${ctaHref || redirect}">${ctaLabel || '进入交互版 →'}</a>` : ''}
      <footer>菜鱼博客 · <a href="/feed.xml">RSS</a> · <a href="/feed.json">JSON Feed</a> · <a href="https://github.com/cykx-ok">GitHub</a>${feed ? ` · <a href="${feed}">本页 RSS</a>` : ''}</footer>
    </main>
  </body>
</html>
`;
}

async function landingPages(data, projects, slugMap) {
  const published = sortedPublished(data);
  const groups = tagGroups(data);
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

  const postItems = published.map(postListItem).join('\n        ');
  pages['articles'] = landingShell({
    title: '文章 · 菜鱼博客',
    description: '菜鱼博客的全部文章：每篇从一个具体的麻烦说起，带实机截图、动图与可交互示例。',
    canonical: `${SITE}/#articles`, redirect: '/#articles',
    heading: '文章',
    lead: '每篇作品手记都从一个具体的麻烦说起，配实机截图与动图；部分文章里还有可以直接上手拖的示例。',
    sections: [`<ul>\n        ${postItems}\n      </ul>`, `<p class="feed-line">按 <a href="/tags/">标签</a> 或 <a href="/series/">系列</a> 浏览 · <a href="/feed.xml">RSS 订阅</a></p>`],
    jsonLd: itemListLd(published.map(p => ({ url: postLink(SITE, p), name: p.title }))),
  });

  const labItems = [
    ['菜鱼 Mac 小助手 · 36 项功能图解', '/?tour=caiyu-mac#lab', '菜单栏整理、全景调度台、风扇与窗口自动读取'],
    ['菜鱼日历小助手 · 27 项功能图解', '/?tour=calendar_helper#lab', '农历生日、待办、桌面卡片与月历'],
    ['菜鱼面试小助手 · 23 项功能图解', '/?tour=interview-board-mac#lab', '轮次箭头、筛选、改期与下一轮'],
    ['菜鱼照片小助手 · 16 项功能图解', '/?tour=photo-index#lab', 'Live Photo、图中文字搜索、人脸聚类'],
    ['视觉实验 · 7 个', '/#lab', '极光、群体、磁吸、玻璃、文字、滚动与变形'],
  ].map(([title, url, desc]) => `<li><a href="${url}">${escapeHTML(title)}</a><p>${escapeHTML(desc)}</p></li>`).join('\n        ');
  pages['lab'] = landingShell({
    title: '交互实验室 · 菜鱼博客',
    description: '用示例数据试用四款菜鱼助手，共 102 项功能图解；另有 7 个视觉实验。',
    canonical: `${SITE}/#lab`, redirect: '/#lab',
    heading: '交互实验室',
    lead: '产品体验的 102 项功能图解，加上 7 个视觉实验：都能点、能拖、能分享。',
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
        <li><a href="/#lab">交互实验室</a><p>102 项产品功能图解与 7 个视觉实验。</p></li>
      </ul>`],
  });

  // 标签总览与每个标签的独立静态页 + 独立 RSS
  await rm(path.join(ROOT, 'tags'), { recursive: true, force: true });
  await rm(path.join(ROOT, 'series'), { recursive: true, force: true });
  const tagListItems = groups.map(g => {
    const slug = slugMap[g.tag];
    return `<li><a href="/tags/${slug}/">${escapeHTML(g.tag)}</a> <small>${g.posts.length} 篇 · <a href="/tags/${slug}/feed.xml">RSS</a></small><p>${escapeHTML(g.posts[0].tldr || g.posts[0].title)}</p></li>`;
  }).join('\n        ');
  const tagIndexHTML = landingShell({
    title: '标签 · 菜鱼博客',
    description: '按标签浏览菜鱼博客的全部文章，每个标签都有独立页面与 RSS 订阅。',
    canonical: `${SITE}/tags/`,
    heading: '标签',
    lead: `共 ${groups.length} 个标签、${published.length} 篇文章。每个标签都有独立页面和 RSS，方便只订阅你关心的主题。`,
    sections: [`<ul>\n        ${tagListItems}\n      </ul>`],
    jsonLd: itemListLd(groups.map(g => ({ url: `${SITE}/tags/${slugMap[g.tag]}/`, name: g.tag }))),
    ctaHref: '/#tags', ctaLabel: '在博客里浏览全部标签 →',
  });
  await mkdir(path.join(ROOT, 'tags'), { recursive: true });
  await writeFile(path.join(ROOT, 'tags/index.html'), tagIndexHTML, 'utf8');

  for (const g of groups) {
    const slug = slugMap[g.tag];
    const dir = path.join(ROOT, 'tags', slug);
    await mkdir(dir, { recursive: true });
    const url = `${SITE}/tags/${slug}/`;
    const feedURL = `${SITE}/tags/${slug}/feed.xml`;
    const html = landingShell({
      title: `${g.tag} · 标签 · 菜鱼博客`,
      description: `菜鱼博客中与「${g.tag}」相关的 ${g.posts.length} 篇文章，附全文 RSS 订阅。`,
      canonical: url,
      heading: `#${escapeHTML(g.tag)}`,
      lead: `与「${escapeHTML(g.tag)}」相关的 ${g.posts.length} 篇文章。订阅这个标签的 RSS，只接收这个主题的新内容。`,
      sections: [
        `<p class="feed-line"><a href="/tags/${slug}/feed.xml">RSS · 订阅「${escapeHTML(g.tag)}」</a> · <a href="/#tag-${slug}">在交互版筛选 →</a></p>`,
        `<ul>\n        ${g.posts.map(postListItem).join('\n        ')}\n      </ul>`,
      ],
      jsonLd: JSON.stringify({
        '@context': 'https://schema.org', '@type': 'CollectionPage',
        name: `${g.tag} · 菜鱼博客`, url, description: `菜鱼博客中与「${g.tag}」相关的文章`,
        isPartOf: { '@id': `${SITE}/#website` },
        hasPart: {
          '@type': 'ItemList',
          itemListElement: g.posts.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: postLink(SITE, p), name: p.title })),
        },
      }).replaceAll('<', '\\u003c'),
      feed: `/tags/${slug}/feed.xml`,
      ctaHref: `/#tag-${slug}`,
      ctaLabel: `在博客里筛选「${escapeHTML(g.tag)}」→`,
    });
    await writeFile(path.join(dir, 'index.html'), html, 'utf8');
    await writeFile(path.join(dir, 'feed.xml'), feedXML(SITE, g.posts, {
      title: `${g.tag} · 菜鱼博客`, link: url, self: feedURL,
      description: `菜鱼博客中与「${g.tag}」相关的文章`,
    }), 'utf8');
  }

  // 系列总览与每个系列的独立静态页 + RSS
  const seriesList = data.series || [];
  const seriesListItems = seriesList.map(s => {
    const count = published.filter(p => p.series === s.id).length;
    return `<li><a href="/series/${encodeURIComponent(s.id)}/">${escapeHTML(s.name)}</a> <small>${count} 篇 · <a href="/series/${encodeURIComponent(s.id)}/feed.xml">RSS</a></small><p>${escapeHTML(s.desc || '')}</p></li>`;
  }).join('\n        ');
  await mkdir(path.join(ROOT, 'series'), { recursive: true });
  await writeFile(path.join(ROOT, 'series/index.html'), landingShell({
    title: '系列 · 菜鱼博客',
    description: '菜鱼博客的长篇系列：按顺序读完一个主题。每个系列有独立页面与 RSS 订阅。',
    canonical: `${SITE}/series/`,
    heading: '系列',
    lead: `共 ${seriesList.length} 个系列。系列页按推荐顺序列出全部篇章，并提供独立 RSS。`,
    sections: [`<ul>\n        ${seriesListItems}\n      </ul>`],
    jsonLd: itemListLd(seriesList.map(s => ({ url: `${SITE}/series/${encodeURIComponent(s.id)}/`, name: s.name }))),
    ctaHref: '/#series', ctaLabel: '在博客里查看系列 →',
  }), 'utf8');

  for (const s of seriesList) {
    const sp = published.filter(p => p.series === s.id).sort((a, b) => (a.seriesOrder || 0) - (b.seriesOrder || 0) || (a.date || '').localeCompare(b.date || ''));
    const enc = encodeURIComponent(s.id);
    const dir = path.join(ROOT, 'series', s.id);
    await mkdir(dir, { recursive: true });
    const url = `${SITE}/series/${enc}/`;
    const feedURL = `${SITE}/series/${enc}/feed.xml`;
    const html = landingShell({
      title: `${s.name} · 系列 · 菜鱼博客`,
      description: `${s.desc || s.name} 共 ${sp.length} 篇，附全文 RSS 订阅。`,
      canonical: url,
      heading: escapeHTML(s.name),
      lead: `${escapeHTML(s.desc || '')} 共 ${sp.length} 篇，按推荐顺序排列。订阅这个系列的 RSS，追更整个系列。`,
      sections: [
        `<p class="feed-line"><a href="/series/${enc}/feed.xml">RSS · 订阅「${escapeHTML(s.name)}」</a> · <a href="/#series-${escAttr(s.id)}">在交互版查看 →</a></p>`,
        `<ul>\n        ${sp.map(postListItem).join('\n        ')}\n      </ul>`,
      ],
      jsonLd: JSON.stringify({
        '@context': 'https://schema.org', '@type': 'CollectionPage',
        name: `${s.name} · 菜鱼博客`, url, description: s.desc || s.name,
        mainEntity: {
          '@type': 'CreativeWorkSeries', name: s.name, description: s.desc || '',
          numberOfEpisodes: sp.length,
          hasPart: sp.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: postLink(SITE, p), name: p.title })),
        },
      }).replaceAll('<', '\\u003c'),
      feed: `/series/${enc}/feed.xml`,
      ctaHref: `/#series-${escAttr(s.id)}`,
      ctaLabel: `在博客里查看「${escapeHTML(s.name)}」→`,
    });
    await writeFile(path.join(dir, 'index.html'), html, 'utf8');
    await writeFile(path.join(dir, 'feed.xml'), feedXML(SITE, sp, {
      title: `${s.name} · 菜鱼博客`, link: url, self: feedURL,
      description: s.desc || `菜鱼博客系列：${s.name}`,
    }), 'utf8');
  }

  for (const [slug, html] of Object.entries(pages)) {
    const dir = path.join(ROOT, slug);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, 'index.html'), html, 'utf8');
  }
  return Object.keys(pages).length + 2 + groups.length + seriesList.length;
}

function escAttr(s) {
  return String(s ?? '').replace(/[^\w.-]/g, '');
}

async function llmsTxt(data, projects, groups, slugMap) {
  const published = sortedPublished(data);
  const lines = [
    '# 菜鱼博客',
    '',
    '> 菜鱼（cykx）的个人站：四件本地优先的日常工具（菜鱼 Mac 小助手、菜鱼照片小助手、菜鱼日历小助手、菜鱼面试小助手）与这个博客。日常小事，写进代码，留在这里。',
    '',
    '站点首页：https://cykx-ok.github.io/',
    '交互实验室（102 项产品功能图解 + 7 个视觉实验）：https://cykx-ok.github.io/#lab',
    '全文 RSS：https://cykx-ok.github.io/feed.xml',
    'JSON Feed：https://cykx-ok.github.io/feed.json',
    '全部文章 Markdown 合集：https://cykx-ok.github.io/llms-full.txt',
    '',
    '## 项目',
    '',
  ];
  for (const p of projects) {
    const desc = String(p.description || '').split(/\s*[·|]\s*/)[0];
    const tag = p.releases?.[0]?.tag || '';
    lines.push(`- [${p.name}](${p.url}): ${desc}${tag ? ` 最新版本 ${tag}` : ''}。详情页：https://cykx-ok.github.io/#project-${p.repo}`);
  }
  lines.push('', '## 文章（Markdown 原稿）', '');
  for (const post of published) {
    lines.push(`- [${post.title}](${SITE}/posts/${post.id}.md): ${post.tldr || ''}（HTML：${postLink(SITE, post)}）`);
  }
  lines.push('', '## 标签', '');
  for (const g of groups) {
    lines.push(`- [${g.tag}](${SITE}/tags/${slugMap[g.tag]}/): ${g.posts.length} 篇 · RSS：${SITE}/tags/${slugMap[g.tag]}/feed.xml`);
  }
  lines.push('', '## 系列', '');
  for (const s of data.series || []) {
    lines.push(`- [${s.name}](${SITE}/series/${encodeURIComponent(s.id)}/): ${s.desc || ''} · RSS：${SITE}/series/${encodeURIComponent(s.id)}/feed.xml`);
  }
  lines.push('', '## 其他', '', '- [开源项目列表](https://cykx-ok.github.io/projects/)', '- [文章列表](https://cykx-ok.github.io/articles/)', '- [标签总览](https://cykx-ok.github.io/tags/)', '- [系列总览](https://cykx-ok.github.io/series/)', '- [交互实验室](https://cykx-ok.github.io/lab/)', '- [关于](https://cykx-ok.github.io/about/)', '');
  await writeFile(path.join(ROOT, 'llms.txt'), lines.join('\n'), 'utf8');

  const full = [
    '# 菜鱼博客 · 全站文章 Markdown 合集',
    '',
    '> 由 tools/build.mjs 自动生成，与线上文章一一对应。',
    '',
  ];
  for (const post of published) {
    full.push('---', '', postMarkdown(SITE, post).trimEnd(), '');
  }
  await writeFile(path.join(ROOT, 'llms-full.txt'), full.join('\n') + '\n', 'utf8');
  return lines.length;
}


/* ── 交互实验室清单：内容哈希 + 响应式变体 + 缩略图 + 内嵌 guide，供后台静默预加载与及时换新 ── */
async function fileDigest(rel) {
  try {
    return createHash('sha256').update(await readFile(path.join(ROOT, rel))).digest('hex').slice(0, 10);
  } catch {
    return '';
  }
}

async function buildLabManifest(build) {
  const trialsDir = path.join(ROOT, 'assets', 'trials');
  const indexHtml = await readFile(path.join(ROOT, 'index.html'), 'utf8');
  let images = {};
  try { images = JSON.parse(await readFile(path.join(ROOT, 'content', 'images.json'), 'utf8')).images || {}; } catch {}
  const products = [...indexHtml.matchAll(/<button[^>]*data-try="([^"]+)"[\s\S]*?<\/button>/g)].map((m) => {
    const block = m[0];
    const cover = (block.match(/<img[^>]+src="([^"]+)"/) || [])[1] || '';
    const icon = (block.match(/<img[^>]+class="app-mark"[^>]+src="([^"]+)"[^>]*>/) || block.match(/<img[^>]+src="([^"]+)"[^>]+class="app-mark"/) || [])[1] || '';
    return { repo: m[1], cover, icon };
  });
  if (!products.length) products.push(...['caiyu-mac', 'calendar_helper', 'interview-board-mac', 'photo-index'].map((repo) => ({ repo, cover: '', icon: '' })));
  const guides = {};
  const files = {};
  const usedRepos = products.map((p) => p.repo);
  const extraRepos = existsSync(trialsDir) ? (await readdirNames(trialsDir)).filter((repo) => !usedRepos.includes(repo) && existsSync(path.join(trialsDir, repo, 'guide.json'))) : [];
  for (const repo of [...usedRepos, ...extraRepos]) {
    const guidePath = path.join(trialsDir, repo, 'guide.json');
    if (!existsSync(guidePath)) continue;
    let rows;
    try { rows = JSON.parse(await readFile(guidePath, 'utf8')); } catch { continue; }
    guides[repo] = rows;
    files[repo] = {};
    const seen = new Set();
    for (const row of rows) {
      const file = Array.isArray(row) ? row[2] : '';
      if (!file || seen.has(file)) continue;
      seen.add(file);
      const rel = `assets/trials/${repo}/${file}`;
      if (!existsSync(path.join(ROOT, rel))) continue;
      const hash = await fileDigest(rel);
      const ext = path.extname(file).toLowerCase();
      const type = ext === '.mp4' ? 'video' : ext === '.gif' ? 'gif' : 'image';
      const urlPath = `/assets/trials/${repo}/${encodeURIComponent(file)}`;
      const entry = {
        url: `${urlPath}?v=${hash}`,
        hash,
        type,
        bytes: (await stat(rel)).size,
      };
      if (type === 'image') {
        const info = images[`/assets/trials/${repo}/${file}`];
        if (info && Array.isArray(info.variants) && info.variants.length) {
          entry.width = info.w;
          entry.height = info.h;
          entry.variants = [];
          for (const v of info.variants) {
            const vrel = String(v.src).replace(/^\//, '');
            if (!existsSync(path.join(ROOT, vrel))) continue;
            const vh = await fileDigest(vrel);
            entry.variants.push({ w: v.w, url: `${v.src}?v=${vh}`, hash: vh });
          }
          if (entry.variants.length) {
            // 总览网格优先用 960w WebP：与桌面端预载的变体一致，打开总览基本直接命中缓存
            entry.thumb = (entry.variants.find((v) => v.w >= 960) || entry.variants[0]).url;
          }
        }
      }
      if (type === 'gif' || type === 'video') {
        const thumbRel = `assets/lab-thumbs/${createHash('sha1').update(rel).digest('hex').slice(0, 10)}.webp`;
        if (existsSync(path.join(ROOT, thumbRel))) {
          entry.thumb = `/${thumbRel}?v=${await fileDigest(thumbRel)}`;
        }
        if (type === 'video') {
          const posterRel = rel.replace(/\.mp4$/i, '.jpg');
          if (existsSync(path.join(ROOT, posterRel))) {
            entry.poster = `/assets/trials/${repo}/${encodeURIComponent(file.replace(/\.mp4$/i, '.jpg'))}?v=${await fileDigest(posterRel)}`;
          }
        }
      }
      if (!entry.thumb) entry.thumb = entry.url;
      files[repo][file] = entry;
    }
  }
  const manifest = { build, generated: new Date().toISOString().slice(0, 10), products, guides, files };
  await writeFile(path.join(ROOT, 'content', 'lab-manifest.json'), JSON.stringify(manifest) + '\n', 'utf8');
  const count = Object.values(files).reduce((n, group) => n + Object.keys(group).length, 0);
  console.log(`✓ 实验室清单：${products.length} 个产品、${count} 个唯一媒体（内容哈希 + 缩略图）`);
}

async function readdirNames(dir) {
  const { readdir } = await import('node:fs/promises');
  return readdir(dir);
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
  const lazyFiles = [
    'js/lab.min.js', 'css/lab.min.css', 'js/editor.min.js', 'css/editor.min.css',
    'js/trials.min.js', 'css/trials.min.css', 'js/demos.min.js', 'js/fish.min.js', 'css/fish.min.css',
  ];
  for (const file of [...files, ...lazyFiles]) {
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
  const published = sortedPublished(data);
  const drafts = (data.posts || []).length - published.length;
  const bytes = Buffer.byteLength(raw);
  const slugMap = await ensureTagSlugs(data);
  const stats = await bundleAssets(ROOT, { tagSlugs: slugMap });
  for (const [group, rawBytes, file] of stats) {
    if (file.endsWith('.js') || file.endsWith('.css')) {
      const size = (await readFile(path.join(ROOT, file))).length;
      console.log(`  bundle ${group.padEnd(6)} ${file.padEnd(19)} ${(rawBytes / 1024).toFixed(1)}KB → ${(size / 1024).toFixed(1)}KB`);
    }
  }
  const template = await versionAssets();
  const buildMatch = template.match(/<meta name="blog-build" content="([\w-]+)"/);
  await buildLabManifest(buildMatch ? buildMatch[1] : 'dev');
  await publishPosts(ROOT, SITE, template, published, data);
  const groups = tagGroups(data);
  const n = await sitemap(data, published, projects, groups, slugMap);
  const pages = await landingPages(data, projects, slugMap);
  const llmsLines = await llmsTxt(data, projects, groups, slugMap);
  console.log(`✓ posts/、posts/*.md、feed.xml、feed.json 已更新（${published.length} 篇文章，全文输出）`);
  console.log(`✓ 静态页 ${pages} 个（含 /tags/ 与 /series/）、llms.txt ${llmsLines} 行、llms-full.txt 已更新`);

  console.log(`✓ 校验通过：${published.length} 篇已发布${drafts ? `、${drafts} 篇草稿` : ''}，${(data.checkins || []).length} 条动态，${(data.series || []).length} 个系列`);
  console.log(`✓ content/site.json ${(bytes / 1024).toFixed(1)} KB`);
  console.log(`✓ sitemap.xml 已更新（${n} 条 URL）`);

  const inline = (raw.match(/data:image\//g) || []).length;
  if (inline > 0) {
    console.warn(`⚠ 内容里有 ${inline} 张内联 base64 图片，建议在站内点「同步到仓库」自动转存到 assets/uploads/`);
  }
}

main();

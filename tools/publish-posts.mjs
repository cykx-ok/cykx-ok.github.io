import { mkdir, readdir, readFile, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';

export function postLink(site, post) {
  return `${site}/posts/${post.id}/`;
}

function escapeText(value) {
  return String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

function inline(text) {
  return escapeText(text).replace(/`([^`]+)`|\*\*(.+?)\*\*|\*([^*]+)\*|\[([^\]]+)\]\((https?:\/\/[^)\s]+|\/[^)\s]+)\)/g,
    (_, code, strong, emphasis, label, url) => {
      if (code) return `<code>${code}</code>`;
      if (strong) return `<strong>${strong}</strong>`;
      if (emphasis) return `<em>${emphasis}</em>`;
      return `<a href="${url}">${label}</a>`;
    });
}

let RESPONSIVE = {};

function imgInfo(src) {
  const raw = String(src || '');
  if (/^(https?:|data:)/.test(raw) || /\.svg(\?|$)/i.test(raw)) return null;
  const key = raw.startsWith('/') ? raw : '/' + raw;
  return RESPONSIVE[key] || null;
}

function staticPicture(src, alt, opts = {}) {
  const raw = String(src || '');
  const cls = opts.className ? ` class="${escapeText(opts.className)}"` : '';
  const extra = opts.attrs ? ' ' + opts.attrs : '';
  const info = imgInfo(raw);
  const width = Number.isSafeInteger(opts.width) && opts.width > 0 ? opts.width : info?.w;
  const height = Number.isSafeInteger(opts.height) && opts.height > 0 ? opts.height : info?.h;
  const size = width && height ? ` width="${width}" height="${height}"` : '';
  const load = opts.priority ? ' fetchpriority="high"' : ' loading="lazy"';
  const fallback = `<img src="${escapeText(raw)}" alt="${escapeText(alt || '')}"${cls}${size}${load} decoding="async"${extra}>`;
  if (!info || !Array.isArray(info.variants) || !info.variants.length) return fallback;
  const sizes = opts.sizes || '100vw';
  const srcset = info.variants.map(v => `${escapeText(v.src)} ${v.w}w`).join(', ');
  return `<picture><source type="image/webp" srcset="${srcset}" sizes="${escapeText(sizes)}" />${fallback}</picture>`;
}

function renderBlock({ type, content, rows, items, title, tall, src, poster, alt, caption, width, height, wide, portrait, name }, index, blocks, chapterId) {
  const text = escapeText(content);
  switch (type) {
    case 'hr': return '<hr>';
    case 'image': {
      const isVideo = /\.mp4(\?|$)/i.test(src || '');
      const source = escapeText(poster || src);
      const picture = staticPicture(poster || src || '', alt || '放大图片', {
        width, height, sizes: '(max-width: 820px) 100vw, 760px',
      });
      const fig = `<a class="image-zoom" data-image-zoom${isVideo ? ' data-video-zoom' : ''} href="${source}">${picture}</a>` +
        (caption ? `<figcaption>${inline(caption)}</figcaption>` : '') +
        (poster ? `<div class="media-actions"><button hidden type="button" data-media-play="${escapeText(src)}" data-media-poster="${escapeText(poster)}" aria-pressed="false">${isVideo ? '播放动图' : '播放 GIF'}</button>` +
          (isVideo ? `<a href="${escapeText(src)}" target="_blank" rel="noopener">打开视频 ↗</a>` : `<a href="${escapeText(src)}">打开原图</a>`) + '</div>' : '');
      return `<figure class="fig${wide ? ' fig-wide' : ''}${portrait ? ' fig-portrait' : ''}${isVideo ? ' fig-video' : ''}">${fig}</figure>`;
    }
    case 'demo':
      return `<div class="post-demo" data-demo="${escapeText(name || '')}"></div>`;
    case 'gallery': {
      const list0 = Array.isArray(items) ? items : [];
      const list = list0.map(item =>
        `<figure class="gal-card"><a class="image-zoom" data-image-zoom href="${escapeText(item.src)}">` +
        staticPicture(item.src, item.alt || '放大图片', {
          sizes: '(max-width: 820px) 82vw, 640px',
          attrs: `data-label="${escapeText(item.label || '')}"`,
        }) +
        `</a>` +
        (item.caption ? `<figcaption>${inline(item.caption)}</figcaption>` : '') + '</figure>').join('');
      const nav = `<div class="gal-nav"><button type="button" data-gal-dir="-1" aria-label="上一张" disabled>\u2039</button>` +
        `<span class="gal-count">1/${list0.length}</span>` +
        `<button type="button" data-gal-dir="1" aria-label="下一张">\u203a</button></div>`;
      return `<div class="gal${tall ? ' tall' : ''}" data-gal>` +
        (title || content ? `<div class="gal-head"><h4>${escapeText(title || content)}</h4><span class="gal-count">1/${list0.length}</span></div>` : '') +
        `<div class="gal-track" tabindex="0" role="region" aria-label="${escapeText(title || content || '文章图片')}，可用方向键浏览">${list}</div>${nav}</div>`;
    }
    case 'quote': return `<blockquote>${inline(content)}</blockquote>`;
    case 'p': return `<p>${inline(content)}</p>`;
    case 'h2':
    case 'h3': return `<${type} id="${chapterId}" tabindex="-1">${text}</${type}>`;
    case 'ul':
    case 'ol': {
      const start = blocks[index - 1]?.type !== type ? `<${type}>` : '';
      const end = blocks[index + 1]?.type !== type ? `</${type}>` : '';
      return `${start}<li>${inline(content)}</li>${end}`;
    }
    case 'table': {
      const body = rows.map((row, rowIndex) => {
        const tag = rowIndex ? 'td' : 'th';
        return `<tr>${row.map(cell => `<${tag}>${inline(cell)}</${tag}>`).join('')}</tr>`;
      }).join('\n');
      return `<div class="table-scroll"><table>${body}</table></div>`;
    }
    case 'math':
    case 'mermaid':
    case 'code': return `<pre><code>${text}</code></pre>`;
    default: return `<${type}>${text}</${type}>`;
  }
}

export function postDescription(post) {
  if (post.tldr) return String(post.tldr).replace(/\s+/g, ' ').trim();
  const first = post.blocks.find(block => block.type === 'p')?.content || post.title;
  return first.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*`]/g, '').slice(0, 160);
}

function postBodyHTML(post) {
  const chapters = [];
  const body = post.blocks.map((block, index) => {
    let chapterId;
    if (block.type === 'h2' || block.type === 'h3') {
      chapterId = `chapter-${chapters.length + 1}`;
      chapters.push(`<a class="${block.type}" href="${postLink('', post)}#${chapterId}">${escapeText(block.content)}</a>`);
    }
    return renderBlock(block, index, post.blocks, chapterId);
  });
  return { body: body.join('\n'), chapters };
}

function tldrCard(post) {
  if (!post.tldr) return '';
  const list = Array.isArray(post.takeaways) && post.takeaways.length
    ? `<ul>${post.takeaways.map(item => `<li>${inline(item)}</li>`).join('')}</ul>` : '';
  return `<div class="post-tldr"><span class="pt-label">30 秒导读</span><p>${inline(post.tldr)}</p>${list}</div>`;
}

function seriesNav(post, allPosts, data) {
  if (!post.series) return '';
  const siblings = (allPosts || []).filter(item => item.series === post.series).sort((a, b) => (a.seriesOrder || 0) - (b.seriesOrder || 0));
  const position = siblings.findIndex(item => item.id === post.id);
  if (position < 0 || siblings.length < 2) return '';
  const series = (data?.series || []).find(item => item.id === post.series);
  const prev = siblings[position - 1];
  const next = siblings[position + 1];
  const percent = Math.round(((position + 1) / siblings.length) * 100);
  return `<nav class="post-series-nav" aria-label="所属系列">
            <div class="psn-head"><span>系列 · ${escapeText(series?.name || '连载')}</span><b>${position + 1} / ${siblings.length}</b></div>
            <div class="psn-bar"><i style="width:${percent}%"></i></div>
            <div class="psn-links">${prev ? `<a class="psn-prev" href="/posts/${prev.id}/"><small>上一篇</small>${escapeText(prev.title)}</a>` : '<span></span>'}${next ? `<a class="psn-next" href="/posts/${next.id}/"><small>下一篇</small>${escapeText(next.title)}</a>` : ''}</div>
          </nav>`;
}

function articlePage(template, site, post, icon, allPosts, data, tagSlugs) {
  const mark = icon ? `<img class="app-mark" src="/${escapeText(icon)}" alt="">` : '';
  const url = postLink(site, post);
  const title = escapeText(post.title);
  const summary = postDescription(post);
  const cover = `${site}/og/posts-${post.id}.png`;
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BlogPosting', '@id': `${url}#article`, headline: post.title,
        url, mainEntityOfPage: url, description: summary, datePublished: post.date,
        dateModified: post.updatedAt || post.date, author: { '@type': 'Person', '@id': `${site}/#person`, name: '菜鱼（cykx）' },
        image: cover, keywords: post.tags,
        isPartOf: { '@id': `${site}/#blog` },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: '首页', item: `${site}/` },
          { '@type': 'ListItem', position: 2, name: '文章', item: `${site}/#articles` },
          { '@type': 'ListItem', position: 3, name: post.title, item: url },
        ],
      },
    ],
  };
  const metadata = {
    description: summary, 'og:type': 'article', 'og:url': url,
    'og:locale': 'zh_CN', 'og:locale:alternate': 'en_US',
    'og:title': post.title, 'og:description': summary,
    'og:image': cover, 'og:image:width': '1200', 'og:image:height': '630',
    'twitter:card': 'summary_large_image',
    'twitter:image': cover, 'twitter:title': post.title, 'twitter:description': summary,
  };
  const tagMetas = (post.tags || [])
    .map(t => `    <meta property="article:tag" content="${escapeText(t)}" />`)
    .join('\n');
  const tagLinks = (post.tags || [])
    .map(t => {
      const slug = tagSlugs[t];
      return slug
        ? `<a class="tag" href="/tags/${slug}/">${escapeText(t)}</a>`
        : `<span class="tag">${escapeText(t)}</span>`;
    })
    .join('');
  const { body, chapters } = postBodyHTML(post);
  const article = `<article id="static-post">
          <a href="/">返回博客首页</a> · <a href="/#articles">全部文章</a> · <a href="/feed.xml">RSS</a> · <a href="/posts/${post.id}.md">Markdown 版</a>
          ${post.cover?.startsWith('/assets/stories/') ? `<img class="story-opening" width="1200" height="400" src="${escapeText(post.cover)}" alt="">` : ''}
          <h1 class="ft">${mark}${title}</h1><time datetime="${post.date}">${post.date}</time>
          ${tldrCard(post)}
          ${chapters.length > 1 ? `<details class="chapter-index"><summary>文章目录 <span>${chapters.length} 节</span></summary>${chapters.join('')}</details>` : ''}
          <div class="mb">${body}</div>
          ${tagLinks ? `<div class="post-tags-static">${tagLinks}</div>` : ''}
          ${seriesNav(post, allPosts, data)}
        </article>`;
  const html = template
    .replace(/<title>(.*?)<\/title>/, (_, homeTitle) => `<base href="/" />
    <meta name="blog-title" content="${homeTitle}" />
    <meta property="article:published_time" content="${post.date}" />
    <title>${title} · 菜鱼博客</title>`)
    .replace(/(<meta (?:name|property)="([^"]+)" content=")[^"]*"/g, (match, prefix, name) =>
      Object.hasOwn(metadata, name) ? `${prefix}${escapeText(metadata[name])}"` : match)
    .replace(/<link rel="canonical" href="[^"]+"\s*\/>/, () =>
      `<link rel="canonical" href="${url}" />\n    <link rel="alternate" type="text/markdown" href="${site}/posts/${post.id}.md" title="Markdown 原稿" />\n    <meta property="article:modified_time" content="${escapeText(post.updatedAt || post.date)}" />\n    <meta property="article:author" content="菜鱼（cykx）" />${tagMetas ? '\n' + tagMetas : ''}`)
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, () =>
      `<script type="application/ld+json">${JSON.stringify(schema).replaceAll('<', '\\u003c')}</script>`)
    .replace('<h1>菜鱼博客<span aria-hidden="true">.</span></h1>', '<div class="h1-like">菜鱼博客<span aria-hidden="true">.</span></div>')
    .replace('id="pg-home" class="pg on"', 'id="pg-home" class="pg"')
    .replace('id="pg-post" class="pg"', 'id="pg-post" class="pg on"')
    .replace('<div id="pdetail"></div>', () => `<div id="pdetail">${article}</div>`);
  if (!html.includes(article) || !html.includes('id="pg-post" class="pg on"') || !html.includes(`rel="canonical" href="${url}"`)) {
    throw new Error('首页模板已变化，请检查静态文章挂载点和 canonical');
  }
  const h1Count = (html.match(/<h1[\s>]/g) || []).length;
  if (h1Count !== 1) throw new Error(`文章页 ${post.id} 应该恰好有 1 个 <h1>，实际 ${h1Count} 个`);
  return html;
}

function absoluteURLs(html, site) {
  return html
    .replace(/href="\/(?!\/)/g, `href="${site}/`)
    .replace(/src="\/(?!\/)/g, `src="${site}/`);
}

export function feedXML(site, posts, options = {}) {
  const title = options.title || '菜鱼博客';
  const link = options.link || `${site}/`;
  const self = options.self || `${site}/feed.xml`;
  const channelDescription = options.description || '技术笔记与生活碎片';
  const sorted = posts.slice().sort((left, right) => right.date.localeCompare(left.date));
  const items = sorted.map(post => {
    const url = postLink(site, post);
    const cover = post.cover ? `${site}${post.cover}` : '';
    const content = absoluteURLs(`<img src="${post.cover || ''}" alt="">` + postBodyHTML(post).body, site);
    return `    <item>
      <title>${escapeText(post.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <pubDate>${new Date(post.updatedAt || post.date).toUTCString()}</pubDate>
      <description>${escapeText(postDescription(post))}</description>
      ${(post.tags || []).map(tag => `<category>${escapeText(tag)}</category>`).join('\n      ')}
      ${cover ? `<media:content url="${escapeText(cover)}" medium="image" />` : ''}
      <content:encoded><![CDATA[${content.replaceAll(']]>', ']]]]><![CDATA[>')}]]></content:encoded>
    </item>`;
  }).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>${escapeText(title)}</title>
    <link>${escapeText(link)}</link>
    <atom:link href="${escapeText(self)}" rel="self" type="application/rss+xml" />
    <description>${escapeText(channelDescription)}</description>
    <language>zh-CN</language>
    <lastBuildDate>${new Date(sorted[0]?.updatedAt || sorted[0]?.date || Date.now()).toUTCString()}</lastBuildDate>
${items}
  </channel>
</rss>
`;
}

function feed(site, posts) {
  return feedXML(site, posts);
}

function jsonFeed(site, posts) {
  const sorted = posts.slice().sort((left, right) => right.date.localeCompare(left.date));
  const feedData = {
    version: 'https://jsonfeed.org/version/1.1',
    title: '菜鱼博客',
    home_page_url: `${site}/`,
    feed_url: `${site}/feed.json`,
    description: '技术笔记与生活碎片',
    language: 'zh-CN',
    authors: [{ name: '菜鱼（cykx）', url: 'https://github.com/cykx-ok' }],
    items: sorted.map(post => ({
      id: postLink(site, post),
      url: postLink(site, post),
      title: post.title,
      summary: postDescription(post),
      content_html: absoluteURLs(postBodyHTML(post).body, site),
      image: post.cover ? `${site}${post.cover}` : undefined,
      date_published: new Date(`${post.date}T00:00:00+08:00`).toISOString(),
      date_modified: new Date(`${post.updatedAt || post.date}T00:00:00+08:00`).toISOString(),
      tags: post.tags || [],
    })),
  };
  return JSON.stringify(feedData, null, 2) + '\n';
}

function mdURL(value) {
  const raw = String(value || '');
  if (/^(https?:)?\/\//i.test(raw) || raw.startsWith('data:')) return raw;
  return `${SITE_FALLBACK}${raw.startsWith('/') ? '' : '/'}${raw}`;
}

let SITE_FALLBACK = 'https://cykx-ok.github.io';

function mdInline(text) {
  return String(text ?? '');
}

export function postMarkdown(site, post) {
  SITE_FALLBACK = site;
  const front = [
    '---',
    `title: ${JSON.stringify(post.title || '')}`,
    `date: ${post.date || ''}`,
    `updated: ${post.updatedAt || post.date || ''}`,
    `tags: ${JSON.stringify(post.tags || [])}`,
    post.series ? `series: ${post.series}` : null,
    post.series ? `seriesOrder: ${post.seriesOrder || 0}` : null,
    `canonical: ${postLink(site, post)}`,
    '---',
    '',
  ].filter(Boolean);
  const out = [front.join('\n'), `# ${post.title || ''}`, ''];
  if (post.tldr) {
    out.push(`> ${post.tldr}`, '');
    if (Array.isArray(post.takeaways) && post.takeaways.length) {
      post.takeaways.forEach(item => out.push(`- ${mdInline(item)}`));
      out.push('');
    }
  }
  for (const b of post.blocks || []) {
    const content = b.content || '';
    if (b.type === 'h1' || b.type === 'h2' || b.type === 'h3') {
      out.push(`${'#'.repeat(Number(b.type.slice(1)))} ${content}`, '');
    } else if (b.type === 'p') {
      out.push(mdInline(content), '');
    } else if (b.type === 'quote') {
      out.push(content.split('\n').map(line => `> ${line}`).join('\n'), '');
    } else if (b.type === 'ul') {
      out.push(`- ${mdInline(content)}`);
    } else if (b.type === 'ol') {
      out.push(`1. ${mdInline(content)}`);
    } else if (b.type === 'hr') {
      out.push('---', '');
    } else if (b.type === 'code') {
      out.push('```' + (b.lang || ''), content.replace(/\n$/, ''), '```', '');
    } else if (b.type === 'math') {
      out.push('$$', content, '$$', '');
    } else if (b.type === 'mermaid') {
      out.push('```mermaid', content, '```', '');
    } else if (b.type === 'table') {
      const rows = Array.isArray(b.rows) ? b.rows : [];
      if (rows.length) {
        const cell = value => String(value ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
        out.push('| ' + rows[0].map(cell).join(' | ') + ' |');
        out.push('| ' + rows[0].map(() => '---').join(' | ') + ' |');
        rows.slice(1).forEach(row => out.push('| ' + row.map(cell).join(' | ') + ' |'));
        out.push('');
      }
    } else if (b.type === 'image') {
      const src = b.poster || b.src || '';
      if (/\.mp4(\?|$)/i.test(src)) {
        out.push(`[视频：${b.alt || '演示'}](${mdURL(b.src)})${b.poster ? `（封面：${mdURL(b.poster)}）` : ''}`, '');
      } else {
        out.push(`![${b.alt || b.caption || '图片'}](${mdURL(src)})`, '');
      }
      if (b.caption) out.push(`*${b.caption}*`, '');
      if (b.poster && !/\.mp4(\?|$)/i.test(src)) out.push(`[动图原文件](${mdURL(src)})`, '');
    } else if (b.type === 'gallery') {
      if (b.title) out.push(`### ${b.title}`, '');
      for (const item of b.items || []) {
        out.push(`![${item.alt || item.label || '图片'}](${mdURL(item.src)})`);
        if (item.caption) out.push(`*${item.caption}*`);
        out.push('');
      }
    } else if (b.type === 'demo') {
      out.push(`> 交互示例：${b.name}（在博客原文中可操作：${postLink(site, post)}）`, '');
    }
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}

export async function publishPosts(root, site, template, posts, data) {
  try {
    const manifest = JSON.parse(await readFile(path.join(root, 'content/images.json'), 'utf8'));
    RESPONSIVE = manifest.images || {};
  } catch {
    RESPONSIVE = {};
  }
  const { projects } = JSON.parse(await readFile(path.join(root, 'content/projects.json'), 'utf8'));
  const directory = path.join(root, 'posts');
  await mkdir(directory, { recursive: true });
  const tagSlugs = JSON.parse(await readFile(path.join(root, 'content/tag-slugs.json'), 'utf8').catch(() => '{}'));
  const published = new Set(posts.map(post => String(post.id)));
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.isDirectory() && /^\d+$/.test(entry.name) && !published.has(entry.name)) {
      const file = path.join(directory, entry.name, 'index.html');
      const old = await readFile(file, 'utf8').catch(error => {
        if (error.code === 'ENOENT') return '';
        throw error;
      });
      if (old.includes('<article id="static-post">')) await unlink(file);
    }
    if (entry.isFile() && /^\d+\.md$/.test(entry.name) && !published.has(entry.name.replace(/\.md$/, ''))) {
      await unlink(path.join(directory, entry.name)).catch(() => {});
    }
  }
  for (const post of posts) {
    const target = path.join(directory, String(post.id));
    await mkdir(target, { recursive: true });
    const icon = projects.find(p => p.postId === post.id)?.icon;
    await writeFile(path.join(target, 'index.html'), articlePage(template, site, post, icon, posts, data, tagSlugs));
    await writeFile(path.join(directory, `${post.id}.md`), postMarkdown(site, post));
  }
  await writeFile(path.join(root, 'feed.xml'), feed(site, posts));
  await writeFile(path.join(root, 'feed.json'), jsonFeed(site, posts));
}
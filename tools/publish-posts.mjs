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

function renderBlock({ type, content, rows, items, title, tall, src, poster, alt, caption, width, height, wide, portrait }, index, blocks, chapterId) {
  const text = escapeText(content);
  switch (type) {
    case 'hr': return '<hr>';
    case 'image': {
      const size = Number.isSafeInteger(width) && width > 0 && Number.isSafeInteger(height) && height > 0
        ? ` width="${width}" height="${height}"` : '';
      const source = escapeText(poster || src);
      const fig = `<a class="image-zoom" data-image-zoom href="${source}"><img loading="lazy" decoding="async" src="${source}" alt="${escapeText(alt || '放大图片')}"${size}></a>` +
        (caption ? `<figcaption>${inline(caption)}</figcaption>` : '') +
        (poster ? `<div class="media-actions"><button hidden type="button" data-media-play="${escapeText(src)}" data-media-poster="${escapeText(poster)}" aria-pressed="false">播放 GIF</button><a href="${escapeText(src)}">打开原图</a></div>` : '');
      return `<figure class="fig${wide ? ' fig-wide' : ''}${portrait ? ' fig-portrait' : ''}">${fig}</figure>`;
    }
    case 'gallery': {
      const list0 = Array.isArray(items) ? items : [];
      const list = list0.map(item =>
        `<figure class="gal-card"><a class="image-zoom" data-image-zoom href="${escapeText(item.src)}"><img loading="lazy" decoding="async" src="${escapeText(item.src)}" data-label="${escapeText(item.label)}" alt="${escapeText(item.alt || '放大图片')}"></a>` +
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

function description(post) {
  const first = post.blocks.find(block => block.type === 'p')?.content || post.title;
  return first.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*`]/g, '').slice(0, 160);
}

function articlePage(template, site, post, icon) {
  const mark = icon ? `<img class="app-mark" src="/${escapeText(icon)}" alt="">` : '';
  const url = postLink(site, post);
  const title = escapeText(post.title);
  const summary = description(post);
  const schema = {
    '@context': 'https://schema.org', '@type': 'BlogPosting', headline: post.title,
    url, mainEntityOfPage: url, description: summary, datePublished: post.date,
    dateModified: post.updatedAt || post.date, author: { '@type': 'Person', name: '菜鱼（cykx）' },
    image: `${site}/og-cover.png`, keywords: post.tags,
  };
  const metadata = {
    description: summary, 'og:type': 'article', 'og:url': url,
    'og:title': post.title, 'og:description': summary,
    'twitter:title': post.title, 'twitter:description': summary,
  };
  const chapters = [];
  const body = post.blocks.map((block, index) => {
    let chapterId;
    if (block.type === 'h2' || block.type === 'h3') {
      chapterId = `chapter-${chapters.length + 1}`;
      chapters.push(`<a class="${block.type}" href="${postLink('', post)}#${chapterId}">${escapeText(block.content)}</a>`);
    }
    return renderBlock(block, index, post.blocks, chapterId);
  }).join('\n');
  const article = `<article id="static-post">
          <a href="/">返回博客首页</a> · <a href="/#articles">全部文章</a> · <a href="/feed.xml">RSS</a>
          ${post.cover?.startsWith('/assets/stories/') ? `<img class="story-opening" width="1200" height="400" src="${escapeText(post.cover)}" alt="">` : ''}
          <h1 class="ft">${mark}${title}</h1><time datetime="${post.date}">${post.date}</time>
          ${chapters.length > 1 ? `<details class="chapter-index"><summary>文章目录 <span>${chapters.length} 节</span></summary>${chapters.join('')}</details>` : ''}
          <div class="mb">${body}</div>
        </article>`;
  const html = template
    .replace(/<title>(.*?)<\/title>/, (_, homeTitle) => `<base href="/" />
    <meta name="blog-title" content="${homeTitle}" />
    <meta property="article:published_time" content="${post.date}" />
    <title>${title} · 菜鱼博客</title>`)
    .replace(/(<meta (?:name|property)="([^"]+)" content=")[^"]*"/g, (match, prefix, name) =>
      Object.hasOwn(metadata, name) ? `${prefix}${escapeText(metadata[name])}"` : match)
    .replace(/<link rel="canonical" href="[^"]+"\s*\/>/, `<link rel="canonical" href="${url}" />`)
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, () =>
      `<script type="application/ld+json">${JSON.stringify(schema).replaceAll('<', '\\u003c')}</script>`)
    .replace('id="pg-home" class="pg on"', 'id="pg-home" class="pg"')
    .replace('id="pg-post" class="pg"', 'id="pg-post" class="pg on"')
    .replace('<div id="pdetail"></div>', () => `<div id="pdetail">${article}</div>`);
  if (!html.includes(article) || !html.includes('id="pg-post" class="pg on"') || !html.includes(`rel="canonical" href="${url}"`)) {
    throw new Error('首页模板已变化，请检查静态文章挂载点和 canonical');
  }
  return html;
}

function feed(site, posts) {
  const items = posts.slice().sort((left, right) => right.date.localeCompare(left.date)).map(post => {
    const url = postLink(site, post);
    return `    <item>
      <title>${escapeText(post.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <pubDate>${new Date(post.updatedAt || post.date).toUTCString()}</pubDate>
      <description>${escapeText(description(post))}</description>
    </item>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>菜鱼博客</title>
    <link>${site}/</link>
    <atom:link href="${site}/feed.xml" rel="self" type="application/rss+xml" />
    <description>技术笔记与生活碎片</description>
    <language>zh-CN</language>
${items.join('\n')}
  </channel>
</rss>
`;
}

export async function publishPosts(root, site, template, posts) {
  const { projects } = JSON.parse(await readFile(path.join(root, 'content/projects.json'), 'utf8'));
  const directory = path.join(root, 'posts');
  await mkdir(directory, { recursive: true });
  const published = new Set(posts.map(post => String(post.id)));
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (!entry.isDirectory() || !/^\d+$/.test(entry.name) || published.has(entry.name)) continue;
    const file = path.join(directory, entry.name, 'index.html');
    const old = await readFile(file, 'utf8').catch(error => {
      if (error.code === 'ENOENT') return '';
      throw error;
    });
    if (old.includes('<article id="static-post">')) await unlink(file);
  }
  for (const post of posts) {
    const target = path.join(directory, String(post.id));
    await mkdir(target, { recursive: true });
    await writeFile(path.join(target, 'index.html'), articlePage(template, site, post, projects.find(p => p.postId === post.id)?.icon));
  }
  await writeFile(path.join(root, 'feed.xml'), feed(site, posts));
}

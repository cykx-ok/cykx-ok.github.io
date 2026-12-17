#!/usr/bin/env node
/* 资源审计：引用统计 + 未引用大文件清单 + 体积预算 gate
   用法：node tools/audit-assets.mjs [--verbose] [--json]
   预算（超限即退出码 1）：
     - 单个被引用资源 ≤ 500 KB（大 PNG 若已有 ≤ 200 KB 的 WebP 响应式变体则放行）
     - 首屏核心 bundle（css/core.min.css + js/core.min.js）≤ 260 KB
     - 文章页共享资源 + 封面 ≤ 1.5 MB
*/
import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { existsSync } from 'node:fs';

const ROOT = path.resolve(import.meta.dirname, '..');
const VERBOSE = process.argv.includes('--verbose');
const JSON_OUT = process.argv.includes('--json');

const LIMITS = {
  single: 500 * 1024,
  variant: 200 * 1024,
  homeCode: 260 * 1024,
  article: 1.5 * 1024 * 1024,
};
const MEDIA_EXT = /\.(png|jpe?g|gif|webp|avif|svg|ico|mp4|webm|mov|woff2?|ttf|otf)$/i;
const CODE_EXT = /\.(css|js|mjs)$/i;

const errors = [];
const warnings = [];
const referenced = new Map(); // rel path -> Set(sources)

function addRef(raw, source) {
  if (!raw) return;
  let clean = String(raw).trim().replace(/^https?:\/\/[^/]+/, '').split(/[?#]/)[0];
  if (!clean) return;
  try { clean = decodeURIComponent(clean); } catch {}
  clean = clean.replace(/^\.?\//, '');
  if (!clean.startsWith('assets/')) return;
  if (/[${}*\s，。、「」]|\/$/.test(clean)) return;
  if (!/\.(png|jpe?g|gif|webp|avif|svg|ico|mp4|webm|mov|woff2?|ttf|otf)$/i.test(clean)) return;
  if (!referenced.has(clean)) referenced.set(clean, new Set());
  referenced.get(clean).add(source);
  // 视频的封面图是代码按同名 .jpg 推导的，这里补记
  if (/\.mp4$/i.test(clean)) {
    const poster = clean.replace(/\.mp4$/i, '.jpg');
    if (existsSync(path.join(ROOT, poster))) {
      if (!referenced.has(poster)) referenced.set(poster, new Set());
      referenced.get(poster).add(source + ' (poster)');
    }
  }
}

function scanText(text, source) {
  // 引号 / 括号 / 空白里的 assets 路径
  const re = /(?:^|["'(\s=,`])(?:\.?\/)?(assets\/[^"')\s,`<>]+)/g;
  let m;
  while ((m = re.exec(text))) addRef(m[1], source);
}

async function walk(dir, out = []) {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) await walk(full, out);
    else out.push(full);
  }
  return out;
}

async function readIf(file) {
  try { return await readFile(file, 'utf8'); } catch { return ''; }
}

async function main() {
  let manifest = { images: {} };
  try { manifest = JSON.parse(await readFile(path.join(ROOT, 'content', 'images.json'), 'utf8')); } catch {}
  const manifestImages = manifest.images || {};
  const maxVariant = {};
  for (const [imgPath, info] of Object.entries(manifestImages)) {
    const rel = String(imgPath).replace(/^\//, '');
    let biggest = 0;
    for (const v of info.variants || []) {
      const variantRel = String(v.src).replace(/^\//, '');
      if (!referenced.has(variantRel)) referenced.set(variantRel, new Set());
      referenced.get(variantRel).add('images.json');
      if (existsSync(path.join(ROOT, variantRel))) {
        biggest = Math.max(biggest, (await stat(path.join(ROOT, variantRel))).size);
      }
      if (biggest > LIMITS.variant) warnings.push(`响应式变体偏大：${variantRel} ${(biggest / 1024).toFixed(0)} KB > 200 KB`);
    }
    maxVariant[rel] = biggest;
  }
  if (existsSync(path.join(ROOT, 'content', 'images.json'))) {
    if (!referenced.has('content/images.json')) referenced.set('content/images.json', new Set());
    referenced.get('content/images.json').add('manifest');
  }

  // 1) 收集引用来源
  for (const repo of existsSync(path.join(ROOT, 'assets', 'trials')) ? await readdir(path.join(ROOT, 'assets', 'trials')) : []) {
    const guide = `assets/trials/${repo}/guide.json`;
    if (existsSync(path.join(ROOT, guide))) {
      if (!referenced.has(guide)) referenced.set(guide, new Set());
      referenced.get(guide).add('cmd-palette');
    }
  }
  scanText(await readIf(path.join(ROOT, 'index.html')), 'index.html');
  scanText(await readIf(path.join(ROOT, '404.html')), '404.html');
  scanText(await readIf(path.join(ROOT, 'content', 'site.json')), 'content/site.json');
  scanText(await readIf(path.join(ROOT, 'content', 'projects.json')), 'content/projects.json');
  scanText(await readIf(path.join(ROOT, 'content', 'lab-manifest.json')), 'content/lab-manifest.json');
  for (const dir of ['css', 'js']) {
    const files = await readdir(path.join(ROOT, dir));
    for (const f of files) scanText(await readIf(path.join(ROOT, dir, f)), `${dir}/${f}`);
  }
  const postsDir = path.join(ROOT, 'posts');
  for (const id of existsSync(postsDir) ? await readdir(postsDir) : []) {
    if (!/^\d+$/.test(id)) continue;
    scanText(await readIf(path.join(postsDir, id, 'index.html')), `posts/${id}`);
  }
  for (const dir of ['tags', 'series']) {
    const base = path.join(ROOT, dir);
    for (const sub of existsSync(base) ? await readdir(base, { withFileTypes: true }) : []) {
      if (sub.isDirectory()) scanText(await readIf(path.join(base, sub.name, 'index.html')), `${dir}/${sub.name}`);
    }
    scanText(await readIf(path.join(base, 'index.html')), `${dir}/index.html`);
  }
  const trialsDir = path.join(ROOT, 'assets', 'trials');
  for (const repo of existsSync(trialsDir) ? await readdir(trialsDir) : []) {
    const guide = path.join(trialsDir, repo, 'guide.json');
    if (existsSync(guide)) {
      try {
        const rows = JSON.parse(await readIf(guide));
        rows.forEach((row) => {
          if (Array.isArray(row) && typeof row[2] === 'string') {
            for (const part of row[2].split(/[,，、\s]+/)) {
              if (part.includes('.')) addRef(`assets/trials/${repo}/${part}`, `guide:${repo}`);
            }
          }
        });
      } catch {}
    }
    scanText(await readIf(path.join(trialsDir, repo, 'guide.json')), `guide:${repo}`);
  }
  // 首页 hero / 项目卡、content 中也可能直接写 /assets/...
  scanText(await readIf(path.join(ROOT, 'feed.xml')), 'feed.xml');

  // 2) 被引用文件的真实大小
  const refStats = [];
  for (const [rel, sources] of referenced) {
    const full = path.join(ROOT, rel);
    if (!existsSync(full)) {
      warnings.push(`引用但文件不存在：${rel}（来源：${[...sources].slice(0, 3).join(', ')}）`);
      continue;
    }
    const st = await stat(full);
    if (!st.isFile()) continue;
    refStats.push({ rel, bytes: st.size, sources: [...sources] });
    if (st.size > LIMITS.single) {
      const variant = maxVariant[rel] || 0;
      if (variant > 0 && variant <= LIMITS.variant) {
        warnings.push(`原图 ${rel} ${(st.size / 1024).toFixed(0)} KB，已由 WebP 变体交付（最大 ${(variant / 1024).toFixed(0)} KB）`);
      } else {
        errors.push(`单文件超预算：${rel} ${(st.size / 1024).toFixed(0)} KB > 500 KB`);
      }
    }
  }

  // 3) 首页代码预算（JS + CSS，含懒加载的 08-lab / 18-trials）
  const indexHtml = await readIf(path.join(ROOT, 'index.html'));
  const homeCodeFiles = new Set([...indexHtml.matchAll(/(?:href|src)="(css\/[^"?]+\.css|js\/[^"?]+\.js)/g)].map((m) => m[1]));
  let homeCodeBytes = 0;
  const homeCodeList = [];
  for (const rel of homeCodeFiles) {
    const full = path.join(ROOT, rel);
    if (!existsSync(full)) { errors.push(`首页引用的文件不存在：${rel}`); continue; }
    const size = (await stat(full)).size;
    homeCodeBytes += size;
    homeCodeList.push({ rel, size });
  }
  if (homeCodeBytes > LIMITS.homeCode) {
    errors.push(`首屏核心 bundle 超预算：${(homeCodeBytes / 1024).toFixed(1)} KB > 260 KB`);
  }

  // 4) 文章页共享资源 + 封面预算
  let articleBytes = homeCodeBytes;
  const posts = existsSync(postsDir) ? (await readdir(postsDir)).filter((d) => !d.startsWith('.')) : [];
  const articleStats = [];
  for (const id of posts) {
    const html = await readIf(path.join(postsDir, id, 'index.html'));
    if (!html) continue;
    const cover = (html.match(/<img[^>]*class="story-opening"[^>]*src="([^"]+)"/) || [])[1] || (html.match(/<img[^>]*src="([^"]+)"[^>]*class="story-opening"/) || [])[1] || '';
    let coverBytes = 0;
    if (cover) {
      const full = path.join(ROOT, cover.replace(/^\//, '').split('?')[0]);
      if (existsSync(full)) coverBytes = (await stat(full)).size;
    }
    const total = articleBytes + coverBytes;
    articleStats.push({ id, cover, coverBytes, total });
    if (total > LIMITS.article) errors.push(`文章页 ${id} 首屏资源超预算：${(total / 1024).toFixed(0)} KB > 1.5 MB`);
  }

  // 5) 未引用文件（只警告，不删）
  const allAssets = existsSync(path.join(ROOT, 'assets')) ? await walk(path.join(ROOT, 'assets')) : [];
  const unreferenced = [];
  for (const full of allAssets) {
    const rel = path.relative(ROOT, full).replaceAll(path.sep, '/');
    if (referenced.has(rel)) continue;
    if (rel.includes('/_unused/')) continue;
    const st = await stat(full);
    unreferenced.push({ rel, bytes: st.size, media: MEDIA_EXT.test(rel) || CODE_EXT.test(rel) });
  }
  unreferenced.sort((a, b) => b.bytes - a.bytes);
  const unusedBytes = unreferenced.reduce((sum, f) => sum + f.bytes, 0);
  const unusedBig = unreferenced.filter((f) => f.bytes > 200 * 1024);

  const report = {
    limits: LIMITS,
    homeCodeBytes,
    homeCodeList,
    referenced: refStats.sort((a, b) => b.bytes - a.bytes),
    articles: articleStats,
    unreferenced: { count: unreferenced.length, bytes: unusedBytes, files: unreferenced },
    errors,
    warnings,
  };
  if (JSON_OUT) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log('── 资源审计 ──');
    console.log(`被引用资源：${refStats.length} 个，合计 ${(refStats.reduce((s, f) => s + f.bytes, 0) / 1024).toFixed(1)} KB`);
    console.log(`首屏核心 bundle：${(homeCodeBytes / 1024).toFixed(1)} KB / 预算 ${(LIMITS.homeCode / 1024).toFixed(0)} KB（${homeCodeList.length} 个文件）`);
    console.log('最大的 8 个被引用资源：');
    for (const f of report.referenced.slice(0, 8)) {
      console.log(`  ${(f.bytes / 1024).toFixed(0).padStart(4)} KB  ${f.rel}`);
    }
    for (const a of report.articles) {
      console.log(`文章页 ${a.id}：共享 + 封面 ${(a.total / 1024).toFixed(0)} KB（封面 ${(a.coverBytes / 1024).toFixed(0)} KB）`);
    }
    console.log(`未被引用：${unreferenced.length} 个文件，合计 ${(unusedBytes / 1024 / 1024).toFixed(2)} MB，其中 >200 KB 的 ${unusedBig.length} 个`);
    const showUnused = VERBOSE ? unreferenced : unusedBig.slice(0, 12);
    for (const f of showUnused) console.log(`  [未引用] ${(f.bytes / 1024).toFixed(0).padStart(5)} KB  ${f.rel}`);
    if (!VERBOSE && unreferenced.length > showUnused.length) console.log(`  … 其余 ${unreferenced.length - showUnused.length} 个用 --verbose 查看`);
    for (const w of warnings) console.log(`⚠ ${w}`);
    if (errors.length) {
      console.error(`\n✗ 预算 gate 未通过（${errors.length} 项）：`);
      errors.forEach((e) => console.error(`  - ${e}`));
    } else {
      console.log('\n✓ 预算 gate 通过');
    }
  }
  process.exit(errors.length ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
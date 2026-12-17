import { cp, mkdir, readFile, writeFile, access, rm, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const destination = path.join(root, 'dist', 'pages');
const source = async file => JSON.parse(await readFile(path.join(root, file), 'utf8'));
const site = await source('content/site.json');
const { projects } = await source('content/projects.json');
site.posts = site.posts.filter(post => !post.draft);
const copy = file => cp(path.join(root, file), path.join(destination, file), { recursive: true });
await rm(destination, { recursive: true, force: true });
await mkdir(path.join(destination, 'content'), { recursive: true });
for (const file of ['index.html', '404.html', 'robots.txt', 'favicon.svg', 'apple-touch-icon.png', 'og-cover.svg', 'og-cover.png', 'feed.xml', 'feed.json', 'sitemap.xml',
  'llms.txt', 'llms-full.txt', 'content/projects.json', 'content/tag-slugs.json', 'content/images.json', 'content/lab-manifest.json', 'js', 'css', 'screenshots', 'tags', 'series', 'og']) await copy(file);
for (const optional of ['assets', 'CNAME']) {
  if (await access(path.join(root, optional)).then(() => true, () => false)) await copy(optional);
}
for (const entry of await readdir(root)) {
  if (/^[a-f0-9]{32}\.txt$/.test(entry)) await copy(entry);
}
for (const post of site.posts) {
  await copy(`posts/${post.id}/index.html`);
  await copy(`posts/${post.id}.md`);
}
for (const project of projects) {
  if (!/^screenshots\/[\w.-]+\.jpg$/.test(project.cover)) throw new Error('项目封面路径不正确');
  await access(path.join(destination, project.cover));
}
await writeFile(path.join(destination, 'content/site.json'), JSON.stringify(site, null, 2) + '\n');
const digest = createHash('sha256');
const entries = await readdir(destination, { recursive: true, withFileTypes: true });
const files = entries.filter(entry => entry.isFile()).map(entry => path.join(entry.parentPath, entry.name));
for (const file of files.sort()) digest.update(path.relative(destination, file)).update(await readFile(file));
await writeFile(path.join(destination, 'build.sha256'), digest.digest('hex') + '\n');
console.log(`✓ dist/pages：${site.posts.length} 篇文章，${projects.length} 个项目`);

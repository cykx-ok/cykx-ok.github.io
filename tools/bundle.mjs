// 构建期打包与压缩：把 22 个首屏脚本 / 13 个样式表合成 1 个 core bundle，
// 实验室、编辑器、文章 Demo、面试演示改为按路由/内容懒加载的独立小包。
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { transform } from 'esbuild';

const CORE_CSS = [
  '01-base.css', '02-components.css', '03-layout.css', '04-content.css',
  '07-overlays.css', '08-journal.css', '09-projects.css', '10-bilingual.css', '11-playground.css', '13-iter.css',
];
const CORE_JS = [
  'icons.js', '00-boot.js', '00-libs.js', '01-data.js', '02-core.js', '20-site-tools.js', '20-lab-preload.js',
  '03-storage.js', '04-auth.js', '05-checkins.js', '06-reader.js', '07-home.js', '09-post.js',
  '11-command.js', '12-export.js', '13-series.js', '14-nav.js', '17-projects.js',
  'github-tour.js', '19-fish.js', '15-app.js', '16-sync.js',
];
const GROUPS = {
  lab: { js: ['08-lab.js'], css: ['05-lab.css'] },
  trials: { js: ['18-trials.js'], css: ['12-trials.css'] },
  editor: { js: ['10-editor.js'], css: ['06-editor.css'] },
  demos: { js: ['19-demos.js'], css: [] },
  fish: { js: ['19-fish-plus.js'], css: ['18-fish.css'] },
};

function readList(root, dir, files) {
  return Promise.all(files.map(async file => {
    const src = await readFile(path.join(root, dir, file), 'utf8');
    return `/* ---- ${dir}/${file} ---- */\n${src}`;
  }));
}

async function minJS(code) {
  const out = await transform(code, { loader: 'js', minify: true, legalComments: 'none', charset: 'utf8' });
  return out.code;
}
async function minCSS(code) {
  const out = await transform(code, { loader: 'css', minify: true, legalComments: 'none', charset: 'utf8' });
  return out.code;
}

export async function bundleAssets(root, { tagSlugs = {} } = {}) {
  const stats = [];
  const tagMap = `window.__TAG_SLUGS__=${JSON.stringify(tagSlugs)};\n`;
  const coreJS = tagMap + (await readList(root, 'js', CORE_JS)).join('\n;\n');
  await writeFile(path.join(root, 'js/core.min.js'), await minJS(coreJS));
  const coreCSS = (await readList(root, 'css', CORE_CSS)).join('\n');
  await writeFile(path.join(root, 'css/core.min.css'), await minCSS(coreCSS));
  stats.push(['core', Buffer.byteLength(coreJS), 'js/core.min.js'], ['core', Buffer.byteLength(coreCSS), 'css/core.min.css']);

  for (const [name, group] of Object.entries(GROUPS)) {
    const js = (await readList(root, 'js', group.js)).join('\n;\n');
    const minified = await minJS(js);
    await writeFile(path.join(root, 'js', `${name}.min.js`), minified);
    stats.push([name, Buffer.byteLength(js), `js/${name}.min.js`]);
    if (group.css.length) {
      const css = (await readList(root, 'css', group.css)).join('\n');
      await writeFile(path.join(root, 'css', `${name}.min.css`), await minCSS(css));
      stats.push([name, Buffer.byteLength(css), `css/${name}.min.css`]);
    }
  }
  return stats;
}

if (process.argv[1] && process.argv[1].endsWith('bundle.mjs')) {
  const root = path.resolve(process.argv[2] || '.');
  const slugFile = path.join(root, 'content/tag-slugs.json');
  let slugs = {};
  try { slugs = JSON.parse(await readFile(slugFile, 'utf8')); } catch {}
  const stats = await bundleAssets(root, { tagSlugs: slugs });
  const out = await Promise.all(stats.map(async ([group, raw, file]) => {
    const min = (await readFile(path.join(root, file))).length;
    return `${group.padEnd(7)} ${file.padEnd(20)} raw ${(raw / 1024).toFixed(1)}KB → min ${(min / 1024).toFixed(1)}KB`;
  }));
  console.log(out.join('\n'));
}

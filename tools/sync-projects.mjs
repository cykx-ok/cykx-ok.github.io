#!/usr/bin/env node
import { readFile, rename, rm, writeFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);

const output = new URL('../content/projects.json', import.meta.url);
const sources = [
  ['caiyu-mac', '菜鱼 Mac 小助手', 10, 'caiyu-grid.jpg', 'assets/caiyu-mac/brand/app-icon.webp'],
  ['photo-index', '菜鱼照片小助手', 7, 'caiyu-grid.jpg', 'assets/photo-index/brand/app-icon.webp'],
  ['calendar_helper', '菜鱼日历小助手', 13, 'hero-three.jpg', 'assets/calendar-helper/brand/app-icon.webp'],
  ['interview-board-mac', '菜鱼面试小助手', 11, 'mac-overview.jpg', 'assets/interview-board/brand/app-icon.webp'],
  ['cykx-ok.github.io', '菜鱼博客', 8, null, 'favicon.svg'],
];

async function request(repo, path = '') {
  const endpoint = `repos/cykx-ok/${repo}${path}`;
  if (process.argv.includes('--gh')) {
    const { stdout } = await run('gh', ['api', '--hostname', 'github.com', endpoint], { timeout: 20000, maxBuffer: 8 * 1024 * 1024 });
    return JSON.parse(stdout);
  }
  const response = await fetch(`https://api.github.com/${endpoint}`, {
    headers: {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'cykx-ok-projects',
      ...(process.env.GITHUB_TOKEN || process.env.GH_TOKEN
        ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN || process.env.GH_TOKEN}` }
        : {}),
    },
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`${path || '/'} HTTP ${response.status}`);
  return response.json();
}

function count(value) {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error('无效计数');
  return value;
}

function date(value) {
  if (!Number.isFinite(Date.parse(value))) throw new Error('无效日期');
  return value;
}

function releaseRecord(release) {
  if (!release.tag_name || !release.html_url) throw new Error('发布信息不完整');
  return {
    tag: release.tag_name,
    url: release.html_url,
    date: date(release.published_at),
    notes: release.body ?? '',
    assets: release.assets.map(asset => {
      if (!asset.name || !asset.browser_download_url) throw new Error('附件信息不完整');
      return { name: asset.name, url: asset.browser_download_url, downloads: count(asset.download_count) };
    }),
  };
}

async function releasesFor(repo) {
  const recent = [];
  for (let page = 1; recent.length < 5; page++) {
    const entries = await request(repo, `/releases?per_page=100&page=${page}`);
    recent.push(...entries.filter(entry => entry.draft === false && entry.prerelease === false));
    if (entries.length < 100) break;
  }
  if (!recent.length) return [];
  const latest = await request(repo, '/releases/latest');
  if (latest.draft !== false || latest.prerelease !== false) throw new Error('非正式发布');
  const previous = recent.filter(entry => entry.tag_name !== latest.tag_name)
    .sort((left, right) => right.published_at.localeCompare(left.published_at));
  return [latest, ...previous.slice(0, 4)].map(releaseRecord);
}

async function projectFor(repo, name, postId, cover, icon) {
  const data = await request(repo);
  if (data.full_name !== `cykx-ok/${repo}` || data.private !== false || !data.html_url ||
      !Array.isArray(data.topics) || !['description', 'language', 'license'].every(key => key in data)) {
    throw new Error('仓库信息不完整或不匹配');
  }
  return {
    repo, name,
    description: (data.description ?? '').replace(/\u2011/g, '-').replace(/\u00a0/g, ' '),
    url: data.html_url,
    cover,
    ...(icon ? { icon } : {}),
    stars: count(data.stargazers_count),
    forks: count(data.forks_count),
    language: data.language,
    topics: data.topics.sort(),
    license: data.license?.spdx_id ?? null,
    updatedAt: date(data.updated_at),
    postId,
    releases: await releasesFor(repo),
  };
}

const original = await readFile(output, 'utf8').catch(error => {
  if (error.code !== 'ENOENT') throw error;
  return null;
});
const cached = original === null ? [] : JSON.parse(original).projects;
const repoFilter = process.argv.find(argument => argument.startsWith('--repo='))?.slice(7);
if (repoFilter && !sources.some(([repo]) => repo === repoFilter)) {
  throw new Error(`未知项目：${repoFilter}`);
}
const selectedSources = repoFilter ? sources.filter(([repo]) => repo === repoFilter) : sources;
async function refreshCover(repo, file, cover) {
  const target = new URL('../' + cover, import.meta.url);
  const response = await fetch(`https://raw.githubusercontent.com/cykx-ok/${repo}/main/screenshots/${encodeURIComponent(file)}`, {
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const image = Buffer.from(await response.arrayBuffer());
  if (image.length < 100 || image.length > 5000000 || image.readUInt16BE() !== 0xffd8 || image.readUInt16BE(image.length - 2) !== 0xffd9) {
    throw new Error('封面不是有效的 JPEG');
  }
  const current = await readFile(target).catch(() => null);
  if (!image.equals(current || Buffer.alloc(0))) await writeFile(target, image);
}

const updatedProjects = await Promise.all(selectedSources.map(async ([repo, name, postId, image, icon]) => {
  const cover = repo === 'cykx-ok.github.io' ? 'screenshots/01-home.jpg' : `screenshots/${repo}.jpg`;
  if (image) {
    await refreshCover(repo, image, cover).catch(error => console.warn(`${repo}: ${error.message}，沿用已有封面`));
  }
  try {
    return await projectFor(repo, name, postId, cover, icon);
  } catch (error) {
    const previous = cached.find(project => project.repo === repo);
    if (!previous) throw new Error(`${repo}: 无缓存，停止写入`, { cause: error });
    console.warn(`${repo}: ${error.message}，保留上次数据`);
    return { ...previous, name, postId, cover };
  }
}));
const updatedByRepo = new Map(updatedProjects.map(project => [project.repo, project]));
const projects = repoFilter
  ? cached.map(project => updatedByRepo.get(project.repo) || project)
  : updatedProjects;

const content = JSON.stringify({ projects }, null, 2) + '\n';
if (content !== original) {
  const temporary = new URL(`projects.json.${process.pid}.tmp`, output);
  try {
    await writeFile(temporary, content);
    await rename(temporary, output);
  } finally {
    await rm(temporary, { force: true });
  }
}
console.log(`content/projects.json: ${content === original ? '无变化' : '已更新'}`);

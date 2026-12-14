var projectList = [];
var projectStatus = '正在读取项目…';
var projectPlatforms = {
  calendar_helper: 'macOS · Android',
  'photo-index': 'macOS · iOS · Android',
  'interview-board-mac': 'macOS · iOS · Android',
  'cykx-ok.github.io': 'Web',
};

async function fetchProjects() {
  if (window.__PUBLIC_DATA__) return window.__PUBLIC_DATA__.projects || [];
  var response = await fetch('content/projects.json', { cache: 'no-cache' });
  if (!response.ok) throw new Error('HTTP ' + response.status);
  var data = await response.json();
  if (!Array.isArray(data.projects) || !data.projects.length) throw new Error('项目列表为空');
  return data.projects;
}

async function loadProjects() {
  try {
    projectList = await fetchProjects();
    projectStatus = '暂无项目';
  } catch (error) {
    projectStatus = '项目暂时不可用，<button onclick="loadProjects()">重新加载</button>';
  }
  renderProjectSummary();
  if (document.getElementById('pg-projects').classList.contains('on')) {
    renderProjects(currentRoute().split('project-')[1]);
  }
}

function projectLink(project, content, className) {
  var route = 'project-' + project.repo;
  return '<a class="' + className + '" href="#' + esc(route) + '" onclick="followProject(event)">' + content + '</a>';
}

function followProject(event) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  goNav(event.currentTarget.hash.slice(1));
}

function stripInline(text) {
  return String(text || '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*`>#]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function articleFor(project) {
  return (
    posts.find(function (post) { return post.id === project.postId && !post.draft; }) ||
    posts.find(function (post) { return !post.draft && post.projectRepo === project.repo; })
  );
}

// 项目的一句话介绍直接取文章首段，保证「项目介绍 = 文章介绍」只有一份
function projectIntro(project) {
  if (project.intro && project.intro.tagline) {
    var lead = project.intro.tagline;
    return escText(lead.length > 64 ? lead.slice(0, 64) + '…' : lead);
  }
  var article = articleFor(project);
  if (article) {
    var paras = (article.blocks || []).filter(function (block) { return block.type === 'p'; });
    var first = paras.find(function (block) { return !/^\*\*[^*]+\*\*$/.test(block.content); }) || paras[0];
    if (first) {
      var text = stripInline(first.content);
      return escText(text.length > 64 ? text.slice(0, 64) + '…' : text);
    }
  }
  return escText((project.description || '').split(/ [·|] [A-Za-z]/)[0] || project.repo);
}

function projectVersion(project) {
  return project.releases.length ? '<span class="version-label">' + escText(project.releases[0].tag) + '</span>' : '';
}

function releaseSummary(release) {
  var text = release.notes.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[>#*`]/g, '');
  return text.split(/\n/).map(function (line) {
    return line.trim().replace(/^[-+]\s+/, '');
  }).find(function (line) { return line.length > 18; }) || '查看完整发布说明';
}

function renderProjectSummary() {
  var releases = projectList.flatMap(function (project) {
    return project.releases.map(function (release) {
      return { date: release.date.slice(0, 10), project: project, release: release };
    });
  });
  function newest(left, right) { return right.date.localeCompare(left.date); }
  document.getElementById('release-list').innerHTML = releases.sort(newest).map(function (entry) {
    var release = entry.release;
    return '<article class="release-row"><time>' + entry.date + '</time><div><h3>' +
      projectLink(entry.project, escText(entry.project.name), 'project-name') + ' ' + escText(release.tag) +
      '</h3><p>' + escText(releaseSummary(release)) + '</p><a href="' + esc(release.url) +
      '">完整发布说明 ↗</a></div></article>';
  }).join('') || (projectList.length ? '暂无正式版本' : projectStatus);
  document.getElementById('recent-activity').innerHTML = releases.concat(checkins).sort(newest).slice(0, 3)
    .map(function (entry) {
      var title = entry.release ? entry.project.name + ' ' + entry.release.tag + ' 发布' : entry.content;
      return '<button class="activity-link" onclick="goNav(\'life\')"><time>' + escText(entry.date) +
        '</time><span>' + escText(title) + '</span></button>';
    }).join('');
}

function projectStats(project) {
  return '<div class="project-stats"><span>' + escText(project.language || '未标注语言') +
    '</span><span>Star ' + project.stars + '</span><span>Fork ' + project.forks + '</span>' +
    (project.license ? '<span>' + escText(project.license) + '</span>' : '') + '</div>';
}

function projectCard(project) {
  return projectLink(project, '<img loading="lazy" src="' + esc(project.cover) + '" alt="" />' +
    '<div class="project-copy"><h2>' + escText(project.name) + projectVersion(project) + '</h2>' +
    '<small>' + escText(projectPlatforms[project.repo]) + '</small><p>' + projectIntro(project) + '</p>' +
    projectStats(project) + '</div>', 'project-card');
}

function notePromo(article) {
  if (!article) return '';
  var teaser = excerptFromBlocks(article.blocks || []).replace(/\s+/g, ' ').trim();
  if (teaser.length > 76) teaser = teaser.slice(0, 76) + '…';
  return '<a class="note-promo" href="' + postUrl(article.id) + '" onclick="handlePostLink(event,' + article.id + ')">' +
    '<span class="np-copy">' +
    '<span class="np-er">详情介绍 <em>DEV NOTE</em></span>' +
    '<strong class="np-title">' + escText(article.title) + '</strong>' +
    '<span class="np-teaser">' + escText(teaser) + '</span>' +
    '<span class="np-cta">点进去看完整过程<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h14M13 6l6 6-6 6"/></svg></span>' +
    '</span>' +
    '<span class="np-art" aria-hidden="true">' +
    '<span class="np-sheet"><i></i><i></i><i></i><b>打开</b></span>' +
    '<span class="np-ring"></span>' +
    '<svg class="np-cursor" viewBox="0 0 24 24"><path d="M5.5 3.2 19 11.4l-6.1 1.7-2.4 5.9z"/></svg>' +
    '</span></a>';
}

var PROJECT_POSTS = { 'photo-index': [7, 12] };

function projectPosts(project) {
  var ids = Array.isArray(project.posts) && project.posts.length
    ? project.posts
    : PROJECT_POSTS[project.repo] || [project.postId];
  return ids.map(function (id) {
    return posts.find(function (post) { return post.id === id && !post.draft; });
  }).filter(Boolean);
}

function projectNotes(project) {
  var list = projectPosts(project);
  if (!list.length) return '';
  return '<div class="p-notes"><div class="p-notes-head"><h3>拆开看</h3>' +
    '<span>' + list.length + ' 篇 · 图多字少</span></div><div class="p-note-track">' +
    list.map(function (article, i) {
      var cover = article.cover || project.cover;
      var teaser = excerptFromBlocks(article.blocks || []).replace(/\s+/g, ' ').trim();
      if (teaser.length > 62) teaser = teaser.slice(0, 62) + '…';
      return '<a class="p-note" href="' + postUrl(article.id) + '" onclick="handlePostLink(event,' + article.id + ')">' +
        '<span class="p-note-cover"><img loading="lazy" src="' + esc(cover) + '" alt="" />' +
        (i === 0 ? '<em>先看这篇</em>' : '') + '</span>' +
        '<span class="p-note-copy"><strong>' + escText(article.title) + '</strong>' +
        '<span>' + escText(teaser) + '</span></span></a>';
    }).join('') + '</div></div>';
}

function projectIntroBody(project, article) {
  var intro = project.intro;
  var bullets = (intro.bullets || []).map(function (item) {
    return '<li><strong>' + escText(item.head) + '</strong>' + (item.head && item.body ? '：' : '') +
      escText(item.body) + '</li>';
  }).join('');
  var chips = (intro.chips || []).map(function (chip) {
    return '<span>' + escText(chip) + '</span>';
  }).join('');
  return '<p class="intro-lead">' + escText(intro.tagline) + '</p>' +
    '<ul class="intro-list">' + bullets + '</ul>' +
    (intro.note ? '<p class="intro-note">' + escText(intro.note) + '</p>' : '') +
    (chips ? '<div class="intro-chips">' + chips + '</div>' : '');
}

function projectDetail(project) {
  var release = project.releases[0];
  var article = articleFor(project);
  var downloads = release
    ? release.assets.filter(function (asset) {
        return /\.(apk|dmg|zip|ipa|pkg|exe|gz)$/i.test(asset.name);
      })
    : [];
  var body = project.intro
    ? projectIntroBody(project, article)
    : article
      ? renderBlocksHTML(article.blocks || [])
      : '<p>' + projectIntro(project) + '</p>';
  return (
    '<button class="back" onclick="goNav(\'projects\')">← 全部项目</button>' +
    '<div class="project-detail"><div><h1 class="page-title">' + escText(project.name) + '</h1>' +
    '<small>' + escText(projectPlatforms[project.repo] || '') + ' · 仓库更新于 ' +
    project.updatedAt.slice(0, 10) + '</small>' + projectStats(project) +
    '<div class="profile-links"><a href="' + esc(project.url) + '">GitHub 源码 ↗</a>' +
    (release ? '<a href="' + esc(release.url) + '">' + escText(release.tag) + ' 发布说明 ↗</a>' : '') +
    '</div></div><button class="project-zoom" onclick="openLightbox(this.firstElementChild.src)">' +
    '<img src="' + esc(project.cover) + '" alt="放大查看' + escText(project.name) + '截图" /></button></div>' +
    '<div class="project-topics">' + project.topics.map(function (topic) {
      return '<span>#' + escText(topic) + '</span>';
    }).join('') + '</div>' +
    '<div class="mb project-article">' + body + '</div>' +
    (project.intro ? projectNotes(project) : '') +
    (downloads.length
      ? '<div class="project-downloads"><h3>下载 ' + escText(release.tag) + '</h3>' +
        downloads.map(function (asset) {
          return '<a class="asset-link" href="' + esc(asset.url) + '"><span>↓ ' + escText(asset.name) +
            '</span><small>' + asset.downloads + ' 次下载</small></a>';
        }).join('') + '</div>'
      : '')
  );
}

function renderProjects(repo) {
  var container = document.getElementById('project-content');
  var project = projectList.find(function (item) { return item.repo === repo; });
  document.title = (project ? project.name : '开源项目') + ' · 菜鱼博客';
  container.innerHTML = project ? projectDetail(project) :
    '<div class="page-hd"><div><h1 class="page-title">开源项目</h1><p class="page-sub">' +
    (repo && projectList.length ? '未找到该项目，以下是全部项目。' : '我的日常工具、源代码和开发笔记。') +
    '</p></div></div><div class="project-grid">' + (projectList.map(projectCard).join('') || projectStatus) + '</div>';
}

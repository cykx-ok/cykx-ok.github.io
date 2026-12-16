var projectList = [];
var projectStatus = '正在读取项目…';
var trialProjects = new Set(['caiyu-mac', 'calendar_helper', 'interview-board-mac', 'photo-index']);
var trialRequest;
var pendingTrial;

function clearPendingTrial() {
  pendingTrial?.trigger.removeAttribute('aria-busy');
  pendingTrial = null;
}

function loadProjectTrials() {
  if (typeof showTrial === 'function') return Promise.resolve();
  if (!trialRequest) {
    trialRequest = new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      script.src = 'js/18-trials.js?v=' + blogBuild;
      script.dataset.trialModule = '';
      script.onload = resolve;
      script.onerror = function () { script.remove(); reject(new Error('演示加载失败')); };
      document.head.append(script);
    }).catch(function (error) {
      trialRequest = null;
      throw error;
    });
  }
  return trialRequest;
}

document.addEventListener('click', async function (event) {
  var trigger = event.target.closest('.project-meta [data-try], .lab-products [data-try]');
  if (!trigger || !trialProjects.has(trigger.dataset.try)) return;
  var dialog = document.getElementById('tryout');
  if (!dialog || dialog.open || pendingTrial?.trigger === trigger) return;
  clearPendingTrial();
  var selection = pendingTrial = { trigger: trigger };
  trigger.setAttribute('aria-busy', 'true');
  try {
    await loadProjectTrials();
    if (pendingTrial !== selection || !trigger.isConnected || !trigger.closest('.pg.on') || dialog.open) return;
    showTrial(trigger.dataset.try, !!trigger.closest('.lab-products'));
    dialog.showModal();
  } catch (error) {
    if (pendingTrial === selection && trigger.closest('.pg.on')) toast('演示暂时无法加载，请重试', 'err');
  } finally {
    if (pendingTrial === selection) clearPendingTrial();
  }
});
var projectPlatforms = {
  calendar_helper: 'macOS · iOS · Android',
  'photo-index': 'macOS · iOS · Android',
  'interview-board-mac': 'macOS · iOS · Android',
  'cykx-ok.github.io': 'Web',
  'caiyu-mac': 'macOS',
};
/* 各 macOS 安装包的系统/芯片要求，下载区必须逐字标注 */
var projectChip = {
  'caiyu-mac': 'macOS 13+ · Apple Silicon 与 Intel',
  'photo-index': 'macOS 13+ · Apple 芯片（M1 及以后）',
  calendar_helper: 'macOS 13+ · Apple 芯片（M1 及以后）',
  'interview-board-mac': 'macOS 13+ · Apple 芯片（M1 及以后）',
};
var chipNote = 'macOS 安装包仅支持 Apple 芯片（M1 及以后），不提供 Intel 版本。';
var projectChipNote = {
  'caiyu-mac': 'Apple Silicon 版适用于 M1 及以后；Intel 版适用于可升级到 macOS 13 Ventura 的 Intel Mac。两个版本都要求 macOS 13 Ventura 及以上，不提供 Windows 版。',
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

function projectIntro(project) {
  var description = (project.description || '').trim().split(/\s*[·|/]\s+(?=Local-first\b|Caiyu Calendar Helper\b)/i)[0];
  if (description) return escText(description);
  var article = articleFor(project);
  if (article) {
    var first = (article.blocks || []).find(function (block) { return block.type === 'p'; });
    if (first) {
      var text = stripInline(first.content);
      return escText(text.length > 64 ? text.slice(0, 64) + '…' : text);
    }
  }
  return escText(project.repo);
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
    (project.license ? '<span>' + escText(project.license) + '</span>' : '') +
    (projectChip[project.repo] ? '<span class="chip">' + escText(projectChip[project.repo]) + '</span>' : '') +
    '</div>';
}

function projectCard(project) {
  var article = articleFor(project);
  var opening = article?.blocks.find(block => block.type === 'p')?.content;
  return projectLink(project, '<img loading="lazy" src="' + esc(project.cover) + '" alt="" />' +
    '<div class="project-copy"><small>' + escText(projectPlatforms[project.repo]) + '</small><h2>' +
    (project.icon ? '<img class="project-mark" src="' + esc(project.icon) + '" alt="" />' : '') +
    escText(project.name) + '</h2><p>' + (opening ? escText(stripInline(opening)) : projectIntro(project)) +
    '</p><b>项目详情 →</b></div>', 'project-card');
}

function projectStory(article) {
  if (!article) return '';
  var gallery = article.blocks.find(block => block.type === 'gallery');
  var frames = (gallery?.items || []).slice(0, 3).map(function (item, index) {
    return '<button class="story-frame" onclick="openLightbox(this.firstElementChild.src,this.firstElementChild.alt)">' +
      '<img loading="lazy" src="' + esc(item.src) + '" alt="' + esc(item.alt || item.label) + '">' +
      '<span>0' + (index + 1) + '　' + escText(item.label) + '</span></button>';
  });
  return '<a class="story-launch" href="' + postUrl(article.id) + '" onclick="handlePostLink(event,' + article.id + ')">' +
    '<small>作品手记　/　' + escText(article.date) + '</small><strong>' + escText(article.title) +
    '</strong><span>阅读全文 →</span></a><div class="story-strip">' + frames.join('') + '</div>';
}

function projectDetail(project) {
  var release = project.releases[0];
  var article = articleFor(project);
  var downloads = release && Array.isArray(release.assets)
    ? release.assets.filter(function (asset) {
        return /\.(apk|dmg|zip|ipa|pkg|exe|gz)$/i.test(asset.name);
      })
    : [];
  if (project.repo === 'calendar_helper' && !downloads.some(function (asset) { return /\.apk$/i.test(asset.name); })) {
    var android = project.releases.flatMap(function (entry) { return entry.assets || []; })
      .find(function (asset) { return /\.apk$/i.test(asset.name); });
    if (android) downloads.push(android);
  }
  return (
    '<button class="back" onclick="goNav(\'projects\')">← 全部项目</button>' +
    '<div class="project-detail"><div><small>' + escText(projectPlatforms[project.repo] || '') + '</small>' +
    '<h1 class="page-title">' + (project.icon ? '<img class="project-title-mark" src="' + esc(project.icon) + '" alt="" />' : '') +
    escText(project.name) + '</h1><p>' +
    (article ? escText(stripInline(article.blocks[0].content)) : projectIntro(project)) + '</p>' +
    '<div class="project-meta">' + projectVersion(project) +
    (trialProjects.has(project.repo) ? '<button class="try-link" aria-haspopup="dialog" data-try="' + esc(project.repo) + '">体验示例 ↗</button>' : '') +
    '</div></div><button class="project-zoom" onclick="openLightbox(this.firstElementChild.src,this.firstElementChild.alt)">' +
    '<img src="' + esc(project.cover) + '" alt="放大查看' + esc(project.name) + '截图" /></button></div>' +
    projectStory(article) +
    '<div class="project-facts"><p>' + projectIntro(project) + '</p>' + projectStats(project) +
    '<div class="profile-links"><a href="' + esc(project.url) + '">GitHub 源码 ↗</a>' +
    (downloads.length ? '<a href="#project-downloads" data-project-download>按平台下载 ↓</a>' : '') +
    (release ? '<a href="' + esc(release.url) + '">' + escText(release.tag) + ' 发布说明 ↗</a>' : '') +
    '</div></div>' +
    (downloads.length
      ? '<div class="project-downloads" id="project-downloads" tabindex="-1"><h3>按平台下载 · 版本见文件名</h3>' +
        (projectChip[project.repo]
          ? '<p class="download-note"><b>系统要求</b> ' + escText(projectChip[project.repo]) +
            '<br>' + escText(projectChipNote[project.repo] || chipNote) + '</p>'
          : '') +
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

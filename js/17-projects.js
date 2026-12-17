var projectList = [];
var projectStatus = '正在读取项目…';
var trialProjects = new Set(['caiyu-mac', 'calendar_helper', 'interview-board-mac', 'photo-index']);
var trialRequest;
var pendingTrial;
var timelineFilter = 'all';

function clearPendingTrial() {
  pendingTrial?.trigger.removeAttribute('aria-busy');
  pendingTrial = null;
}

function loadProjectTrials() {
  if (typeof showTrial === 'function') return Promise.resolve();
  if (!trialRequest) {
    trialRequest = loadFeature('trials', 'js/trials.min.js?v=' + blogBuild, ['css/trials.min.css?v=' + blogBuild]).catch(function (error) {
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
    if (typeof trackEvent === 'function') trackEvent('lab/trial/' + trigger.dataset.try);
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

function date10(value) {
  if (!value) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return String(value);
  var d = new Date(value);
  if (isNaN(d.getTime())) return String(value).slice(0, 10);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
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

/* 短句版介绍：用于对照表 */
var PROJECT_TAGLINES = {
  'caiyu-mac': '菜单栏整理、全景调度台与风扇调速',
  calendar_helper: '农历生日、纪念日与待办，放在桌面卡片上',
  'photo-index': '本地照片整理：人脸、文字搜索与实况互转',
  'interview-board-mac': '下一场倒计时、投递看板、Offer 对比与分享卡片',
  'cykx-ok.github.io': '这座博客本身：原生 HTML/CSS/JS',
};
function projectTagline(project) {
  if (PROJECT_TAGLINES[project.repo]) return PROJECT_TAGLINES[project.repo];
  if (project.tagline) return project.tagline;
  var text = stripInline(projectIntro(project)).replace(/^[^：:]{2,14}[：:]\s*/, '');
  var cut = text.indexOf('。');
  if (cut > 10) text = text.slice(0, cut);
  return text.length > 38 ? text.slice(0, 38) + '…' : text;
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

/* ── 下载资产：当前版本可装的安装包 ─────────────────────────────────── */
function downloadableAssets(project) {
  var release = project.releases[0];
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
  return downloads;
}

function detectPlatform() {
  var ua = navigator.userAgent || '';
  var platform = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
  if (/Android/i.test(ua)) return 'android';
  if (/iPhone|iPad|iPod/i.test(ua) || (/Mac/i.test(platform) && navigator.maxTouchPoints > 1)) return 'ios';
  if (/Mac/i.test(platform) || /Mac OS X/i.test(ua)) return 'mac';
  if (/Win/i.test(platform)) return 'win';
  return 'other';
}

function choosePrimaryDownload(project) {
  var downloads = downloadableAssets(project);
  if (!downloads.length) return null;
  var os = detectPlatform();
  function by(re) { return downloads.find(function (a) { return re.test(a.name); }); }
  var pick = null;
  if (os === 'android') pick = downloads.find(function (a) { return /\.apk$/i.test(a.name) && /arm64/i.test(a.name); }) || by(/\.apk$/i);
  else if (os === 'ios') pick = by(/\.ipa$/i);
  else if (os === 'mac') {
    pick = downloads.find(function (a) {
      return /\.(dmg|zip|pkg)$/i.test(a.name) && !/intel|armeabi|x86_64/i.test(a.name) && /arm64|macos|\.dmg$/i.test(a.name);
    }) || by(/\.dmg$/i);
  }
  if (!pick) pick = by(/\.dmg$/i) || by(/\.apk$/i) || by(/\.ipa$/i) || downloads[0];
  var labels = { mac: 'macOS 版', android: 'Android 版', ios: 'iOS 版', win: 'Windows 版', other: '安装包' };
  var variant = os === 'mac' && /arm64/i.test(pick.name) ? 'Apple Silicon' : '';
  return { downloads: downloads, asset: pick, os: os, platformLabel: labels[os] || '安装包', variant: variant };
}

/* ── Release Notes 结构化 ───────────────────────────────────────────── */
function parseReleaseNotes(notes) {
  var text = String(notes || '').replace(/\r/g, '');
  var cut = text.search(/\n#{1,4}\s*(安装|Install|English|English version)/i);
  if (cut > -1) text = text.slice(0, cut);
  var out = { headline: '', items: [] };
  var lines = text.split('\n');
  lines.forEach(function (raw, idx) {
    var line = raw.trim();
    var next = idx + 1 < lines.length ? lines[idx + 1].trim() : '';
    if (!line || /^#{1,4}\s*(中文|changelog)/i.test(line)) return;
    if (/^\|.*\|$/.test(line) && /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?$/.test(next)) return;
    if (/^!\[/.test(line) || /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?$/.test(line)) return;
    if (/^\|.*\|$/.test(line)) {
      var cells = line.split('|').slice(1, -1).map(function (cell) { return cell.trim(); }).filter(Boolean);
      if (cells.length >= 2) out.items.push(cells[0] + '：' + cells.slice(1).join(' · '));
      else if (cells.length === 1) out.items.push(cells[0]);
      return;
    }
    line = line.replace(/^#{1,4}\s*/, '').replace(/^[-*+]\s+/, function (m) { return m; });
    var bullet = line.match(/^[-*+]\s+(.+)/);
    if (bullet) { out.items.push(bullet[1]); return; }
    var bold = line.match(/^\*\*(.+?)\*\*\s*[：:]\s*([\s\S]+)$/);
    if (bold) { out.headline = bold[2]; return; }
    if (!out.headline) { out.headline = line; return; }
    line.split(/[；。]\s*/).forEach(function (part) {
      var t = part.trim();
      if (t) out.items.push(t);
    });
  });
  function clean(s) {
    return s.replace(/\*\*/g, '').replace(/`/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/^!+/, '').replace(/^[-*+]\s+/, '').replace(/^\|\s*|\s*\|$/g, '').trim();
  }
  out.headline = clean(out.headline);
  out.items = out.items.map(clean).filter(Boolean).filter(function (item) {
    return !/^(主要变化|主要更新|校验|验证)$/.test(item);
  });
  if (out.headline && !out.items.length) {
    var parts = out.headline.split(/[；。]\s*/).map(function (part) { return part.trim(); }).filter(Boolean);
    if (parts.length > 1) {
      out.headline = parts[0];
      out.items = parts.slice(1);
    }
  }
  out.headline = out.headline.slice(0, 180);
  out.items = out.items.slice(0, 6);
  return out;
}

function releaseNotesHTML(project) {
  if (!project.releases.length) return '';
  var cards = project.releases.map(function (release, index) {
    var parsed = parseReleaseNotes(release.notes);
    return (
      '<details class="rn-card"' + (index === 0 ? ' open' : '') + '>' +
      '<summary><span class="rn-tag">' + escText(release.tag) + '</span>' +
      '<time datetime="' + escText(release.date) + '">' + escText(date10(release.date)) + '</time>' +
      (index === 0 ? '<span class="rn-latest">最新</span>' : '') +
      '<span class="rn-toggle" aria-hidden="true">展开</span></summary>' +
      '<div class="rn-body">' +
      (parsed.headline ? '<p class="rn-lead">' + escText(parsed.headline) + '</p>' : '') +
      (parsed.items.length ? '<ul>' + parsed.items.map(function (item) { return '<li>' + escText(item) + '</li>'; }).join('') + '</ul>' : '') +
      '<a class="rn-link" href="' + esc(release.url) + '" target="_blank" rel="noopener">在 GitHub 查看这一版 ↗</a>' +
      '</div></details>'
    );
  }).join('');
  return (
    '<section class="release-notes" id="release-notes" aria-label="版本日志">' +
    '<div class="section-heading"><h2>版本日志<span class="h2-en">Release Notes</span></h2>' +
    '<a href="' + esc(project.url) + '/releases" target="_blank" rel="noopener">全部发布 ↗</a></div>' +
    cards + '</section>'
  );
}

function trustBarHTML(project) {
  var totalDownloads = 0;
  project.releases.forEach(function (release) {
    (release.assets || []).forEach(function (asset) { totalDownloads += Number(asset.downloads) || 0; });
  });
  var dates = project.releases.map(function (r) { return date10(r.date); }).sort();
  var latest = dates[dates.length - 1] || (project.updatedAt ? date10(project.updatedAt) : '');
  var first = dates[0] || latest;
  return (
    '<div class="trust-bar" aria-label="项目数据">' +
    '<span><b>' + project.releases.length + '</b> 个版本</span>' +
    '<span>最近更新 <b>' + escText(latest) + '</b></span>' +
    (first && first !== latest ? '<span>' + escText(first) + ' 起</span>' : '') +
    '<span>GitHub 下载 <b>' + totalDownloads + '</b> 次</span>' +
    (project.license ? '<span>' + escText(project.license) + '</span>' : '') +
    (project.language ? '<span>' + escText(project.language) + '</span>' : '') +
    '</div>'
  );
}

function renderProjectSummary() {
  var releases = projectList.flatMap(function (project) {
    return project.releases.map(function (release) {
      return { date: date10(release.date), project: project, release: release };
    });
  });
  function newest(left, right) { return right.date.localeCompare(left.date); }
  releases.sort(newest);
  if (typeof renderTimeline === 'function') renderTimeline();
  else document.getElementById('release-list').innerHTML = releases.map(function (entry) {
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
  // 首页 hero 的最新动态小字
  var heroLatest = document.getElementById('hero-latest');
  if (heroLatest && releases.length) {
    var top = releases[0];
    heroLatest.innerHTML = '<span class="hl-dot" aria-hidden="true"></span>最新：' + escText(top.project.name) + ' ' +
      escText(top.release.tag) + ' · ' + escText(top.date) + ' 更新 · ' +
      '<button type="button" onclick="goNav(\'life\')">看更新日志 →</button>';
  }
}

/* ── 统一更新日志时间线（release + 生活动态） ─────────────────────────── */
function timelineEntries() {
  var entries = [];
  projectList.forEach(function (project) {
    project.releases.forEach(function (release) {
      entries.push({ kind: 'release', key: project.repo, date: date10(release.date), project: project, release: release });
    });
  });
  checkins.concat(typeof guestCheckins !== 'undefined' ? guestCheckins : []).forEach(function (c) {
    entries.push({ kind: 'life', key: 'life', date: c.date, checkin: c });
  });
  entries.sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
  return entries;
}

function setTimelineFilter(key) {
  timelineFilter = key || 'all';
  renderTimeline();
}

function renderTimeline() {
  var host = document.getElementById('release-list');
  if (!host) return;
  var filters = document.getElementById('timeline-filters');
  var entries = timelineEntries();
  if (filters) {
    var buttons = ['<button type="button" class="tl-chip' + (timelineFilter === 'all' ? ' on' : '') + '" onclick="setTimelineFilter(\'all\')">全部 · ' + entries.length + '</button>'];
    projectList.forEach(function (project) {
      if (!project.releases.length) return;
      buttons.push('<button type="button" class="tl-chip' + (timelineFilter === project.repo ? ' on' : '') + '" onclick="setTimelineFilter(\'' + esc(project.repo) + '\')">' +
        (project.icon ? '<img src="' + esc(project.icon) + '" alt="" width="16" height="16" loading="lazy">' : '') + escText(project.name) + '</button>');
    });
    buttons.push('<button type="button" class="tl-chip' + (timelineFilter === 'life' ? ' on' : '') + '" onclick="setTimelineFilter(\'life\')">生活</button>');
    filters.innerHTML = buttons.join('');
  }
  var list = timelineFilter === 'all' ? entries : entries.filter(function (entry) { return entry.key === timelineFilter; });
  if (!projectList.length && !entries.length) {
    host.innerHTML = '<div class="no-results">' + projectStatus + '</div>';
    return;
  }
  host.innerHTML = list.map(function (entry) {
    if (entry.kind === 'release') {
      var p = entry.project, r = entry.release;
      var dl = choosePrimaryDownload(p);
      var anchor = 'rel-' + p.repo + '-' + String(r.tag).replace(/[^\w.-]/g, '');
      return (
        '<article class="tl-item" id="' + esc(anchor) + '">' +
        '<div class="tl-side"><time datetime="' + esc(entry.date) + '">' + esc(entry.date) + '</time><span class="tl-dot"></span></div>' +
        '<div class="tl-card"><div class="tl-head">' +
        (p.icon ? '<img class="tl-icon" src="' + esc(p.icon) + '" alt="" width="28" height="28" loading="lazy">' : '') +
        '<a href="#project-' + esc(p.repo) + '" onclick="followProject(event)" class="tl-name">' + escText(p.name) + '</a>' +
        '<span class="tl-tag">' + escText(r.tag) + '</span><span class="tl-kind">版本发布</span></div>' +
        '<p class="tl-text">' + escText(releaseSummary(r)) + '</p>' +
        '<div class="tl-links"><a href="' + esc(r.url) + '" target="_blank" rel="noopener">发布说明 ↗</a>' +
        (dl ? '<a href="' + esc(dl.asset.url) + '" data-track="download/' + esc(p.repo) + '/' + esc(dl.asset.name) + '">下载 ' + escText(dl.platformLabel) + '</a>' : '') +
        '<button type="button" onclick="goNav(\'project-' + esc(p.repo) + '\')">看详情 →</button></div>' +
        '</div></article>'
      );
    }
    var c = entry.checkin;
    var tm = typeof typeMap !== 'undefined' ? typeMap[c.type] || typeMap.mood : { emoji: '💭', label: '动态' };
    return (
      '<article class="tl-item tl-life" id="ci-' + esc(String(c.id)) + '">' +
      '<div class="tl-side"><time>' + escText(entry.date) + '</time><span class="tl-dot"></span></div>' +
      '<div class="tl-card"><div class="tl-head"><span class="tl-emoji">' + (c.mood || tm.emoji) + '</span>' +
      '<span class="tl-name">' + escText(tm.label) + '</span>' +
      (c.tags && c.tags.length ? '<span class="tl-tags">' + c.tags.map(function (t) { return '#' + escText(t); }).join(' ') + '</span>' : '') +
      '</div><p class="tl-text">' + escText(c.content) + '</p>' +
      (c.img ? pictureHTML(c.img, '', { sizes: '(max-width: 820px) 100vw, 640px', className: 'tl-img', attrs: 'onclick="openLightbox(this.src)"' }) : '') +
      '</div></article>'
    );
  }).join('') || '<div class="no-results">这个筛选下还没有记录。</div>';
}

function projectStats(project) {
  return '<div class="project-stats"><span>' + escText(project.language || '未标注语言') +
    '</span><span>Star ' + project.stars + '</span><span>Fork ' + project.forks + '</span>' +
    (project.license ? '<span>' + escText(project.license) + '</span>' : '') +
    (projectChip[project.repo] ? '<span class="chip">' + escText(projectChip[project.repo]) + '</span>' : '') +
    '</div>';
}

function projectCard(project, index) {
  var article = articleFor(project);
  var opening = article?.blocks.find(block => block.type === 'p')?.content;
  return projectLink(project, pictureHTML(project.cover, '', { sizes: '(max-width: 720px) 100vw, 420px', priority: index === 0 }) +
    '<div class="project-copy"><small>' + escText(projectPlatforms[project.repo]) + '</small><h2>' +
    (project.icon ? '<img class="project-mark" src="' + esc(project.icon) + '" alt="" />' : '') +
    escText(project.name) + '</h2><p>' + (opening ? escText(stripInline(opening)) : projectIntro(project)) +
    '</p><b>项目详情 →</b></div>', 'project-card');
}

/* 「四件小工具，各解决什么」对照表 */
function projectCompareTable() {
  var rows = projectList.filter(function (p) { return p.repo !== 'cykx-ok.github.io'; });
  if (rows.length < 2) return '';
  return (
    '<section class="compare-section" aria-label="工具对照">' +
    '<div class="section-heading"><h2>四件小工具，各解决什么<span class="h2-en">Which one?</span></h2></div>' +
    '<div class="compare-scroll"><table class="project-compare"><thead><tr><th>工具</th><th>平台</th><th>一句话</th><th>最新版本</th><th></th></tr></thead><tbody>' +
    rows.map(function (p) {
      var dl = choosePrimaryDownload(p);
      return '<tr><td><a class="cmp-name" href="#project-' + esc(p.repo) + '" onclick="followProject(event)">' +
        (p.icon ? '<img src="' + esc(p.icon) + '" alt="" width="28" height="28" loading="lazy">' : '') + escText(p.name) + '</a></td>' +
        '<td>' + escText(projectPlatforms[p.repo] || '') + '</td>' +
        '<td>' + escText(projectTagline(p)) + '</td>' +
        '<td>' + escText(p.releases[0] ? p.releases[0].tag : '—') + '</td>' +
        '<td class="cmp-act">' + (dl ? '<a class="cmp-dl" href="' + esc(dl.asset.url) + '" data-track="download/' + esc(p.repo) + '/' + esc(dl.asset.name) + '">下载</a>' : '') +
        '<a class="cmp-more" href="#project-' + esc(p.repo) + '" onclick="followProject(event)">详情 →</a></td></tr>';
    }).join('') +
    '</tbody></table></div></section>'
  );
}

function projectStory(article) {
  if (!article) return '';
  var gallery = article.blocks.find(block => block.type === 'gallery');
  var frames = (gallery?.items || []).slice(0, 3).map(function (item, index) {
    return '<button class="story-frame" onclick="var i=this.querySelector(\'img\');openLightbox(i.src,i.alt)">' +
      pictureHTML(item.src, item.alt || item.label || '', { sizes: '(max-width: 720px) 80vw, 260px' }) +
      '<span>0' + (index + 1) + '　' + escText(item.label) + '</span></button>';
  });
  return '<a class="story-launch" href="' + postUrl(article.id) + '" onclick="handlePostLink(event,' + article.id + ')">' +
    '<small>作品手记　/　' + escText(article.date) + '</small><strong>' + escText(article.title) +
    '</strong><span>阅读全文 →</span></a><div class="story-strip">' + frames.join('') + '</div>';
}

function projectMeta(project) {
  var head = document.head;
  function setMeta(sel, value) {
    var el = head.querySelector(sel);
    if (el) el.setAttribute('content', value);
  }
  var cover = project ? '/og/projects-' + project.repo + '.png' : '/og-cover.png';
  var absCover = 'https://cykx-ok.github.io' + cover;
  setMeta('meta[property="og:image"]', absCover);
  setMeta('meta[name="twitter:image"]', absCover);
  setMeta('meta[property="og:type"]', project ? 'article' : 'website');
  setMeta('meta[name="twitter:card"]', 'summary_large_image');
  if (project) {
    var pdesc = stripInline(projectIntro(project)).slice(0, 120);
    setMeta('meta[property="og:title"]', project.name + ' · 菜鱼博客');
    setMeta('meta[property="og:description"]', pdesc);
    setMeta('meta[property="og:url"]', 'https://cykx-ok.github.io/#project-' + project.repo);
    setMeta('meta[name="twitter:title"]', project.name + ' · 菜鱼博客');
    setMeta('meta[name="twitter:description"]', pdesc);
  } else {
    setMeta('meta[property="og:title"]', '菜鱼博客 · 技术笔记与生活碎片');
    setMeta('meta[property="og:url"]', 'https://cykx-ok.github.io/');
    setMeta('meta[name="twitter:title"]', '菜鱼博客 · 技术笔记与生活碎片');
  }
  var mdAlt = document.getElementById('post-md-alternate');
  if (mdAlt) mdAlt.remove();
  head.querySelectorAll('meta[property="article:tag"]').forEach(function (m) { m.remove(); });
  var old = document.getElementById('ld-project');
  if (old) old.remove();
  if (project) {
    var release = project.releases[0];
    var dl = choosePrimaryDownload(project);
    var script = document.createElement('script');
    script.type = 'application/ld+json';
    script.id = 'ld-project';
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: project.name,
      description: stripInline(projectIntro(project)),
      url: project.url,
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: projectPlatforms[project.repo] || '',
      softwareVersion: release ? String(release.tag).replace(/^v/, '') : '',
      downloadUrl: dl ? dl.asset.url : project.url,
      screenshot: 'https://cykx-ok.github.io/' + project.cover,
      author: { '@type': 'Person', name: '菜鱼（cykx）', url: 'https://github.com/cykx-ok' },
    }).replace(/</g, '\\u003c');
    head.appendChild(script);
  }
}

function projectDetail(project) {
  var release = project.releases[0];
  var article = articleFor(project);
  var dl = choosePrimaryDownload(project);
  var downloads = dl ? dl.downloads.slice().sort(function (a, b) {
    function rank(name) {
      if (/\.(dmg|pkg)$/i.test(name)) return 1;
      if (/mac.*\.zip$|\.zip$/i.test(name)) return 2;
      if (/\.exe$/i.test(name)) return 3;
      if (/\.apk$/i.test(name)) return 4;
      if (/\.ipa$/i.test(name)) return 5;
      return 6;
    }
    return rank(a.name) - rank(b.name);
  }) : [];
  var ctaHTML = '';
  if (dl) {
    ctaHTML =
      '<div class="project-cta">' +
      '<a class="cta-main" href="' + esc(dl.asset.url) + '" data-cta-download data-track="download/' + esc(project.repo) + '/' + esc(dl.asset.name) + '">↓ 下载 ' + escText(dl.platformLabel) +
      (dl.variant ? ' · ' + escText(dl.variant) : '') + ' · ' + escText(release.tag) + '</a>' +
      '<div class="cta-sub">' + escText(release.tag) + ' · ' + escText(date10(release.date)) + ' · ' +
      escText(projectChip[project.repo] || projectPlatforms[project.repo] || '') +
      ' · <a href="#project-downloads" data-project-download>其他平台 / 历史版本 ↓</a></div>' +
      '</div>';
  }
  return (
    '<button class="back" onclick="goNav(\'projects\')">← 全部项目</button>' +
    '<div class="project-detail"><div><small>' + escText(projectPlatforms[project.repo] || '') + '</small>' +
    '<h1 class="page-title">' + (project.icon ? '<img class="project-title-mark" src="' + esc(project.icon) + '" alt="" />' : '') +
    escText(project.name) + '</h1><p>' +
    (article ? escText(stripInline((article.blocks.find(function (b) { return b.type === 'p'; }) || article.blocks[0]).content)) : projectIntro(project)) + '</p>' +
    '<div class="project-meta">' + projectVersion(project) +
    (trialProjects.has(project.repo) ? '<button class="try-link" aria-haspopup="dialog" data-try="' + esc(project.repo) + '">体验示例 ↗</button>' : '') +
    '</div>' + ctaHTML + trustBarHTML(project) +
    '</div><button class="project-zoom" onclick="var i=this.querySelector(\'img\');openLightbox(i.src,i.alt)">' +
    pictureHTML(project.cover, '放大查看' + project.name + '截图', { sizes: '(max-width: 820px) 100vw, 560px', priority: true }) +
    '</button></div>' +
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
          return '<a class="asset-link" href="' + esc(asset.url) + '" data-track="download/' + esc(project.repo) + '/' + esc(asset.name) + '"><span>↓ ' + escText(asset.name) +
            '</span><small>' + asset.downloads + ' 次下载</small></a>';
        }).join('') + '</div>'
      : '') +
    releaseNotesHTML(project) +
    (dl ? '<div class="mobile-dl-bar"><a href="' + esc(dl.asset.url) + '" data-track="download/' + esc(project.repo) + '/' + esc(dl.asset.name) + '">↓ 下载 ' + escText(dl.platformLabel) + ' · ' + escText(release.tag) + '</a></div>' : '')
  );
}

function renderProjects(repo) {
  var container = document.getElementById('project-content');
  var project = projectList.find(function (item) { return item.repo === repo; });
  document.title = (project ? project.name : '开源项目') + ' · 菜鱼博客';
  projectMeta(project || null);
  container.innerHTML = project ? projectDetail(project) :
    '<div class="page-hd"><div><h1 class="page-title">开源项目</h1><p class="page-sub">' +
    (repo && projectList.length ? '未找到该项目，以下是全部项目。' : '我的日常工具、源代码和开发笔记。') +
    '</p></div></div>' +
    (projectList.length ? projectCompareTable() : '') +
    '<div class="project-grid">' + (projectList.map(function (p, i) { return projectCard(p, i); }).join('') || projectStatus) + '</div>';
}
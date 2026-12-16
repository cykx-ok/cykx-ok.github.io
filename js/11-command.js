/* ═══ Command Palette ═══ */
var cmdTrigger;
var guideIndex = null;
var guideLoading = false;
var GUIDE_REPO_NAMES = {
  'caiyu-mac': '菜鱼 Mac 小助手',
  calendar_helper: '菜鱼日历小助手',
  'interview-board-mac': '菜鱼面试小助手',
  'photo-index': '菜鱼照片小助手',
};
function loadGuideIndex() {
  if (guideIndex || guideLoading) return;
  guideLoading = true;
  Promise.all(Object.keys(GUIDE_REPO_NAMES).map(function (repo) {
    return fetch('assets/trials/' + repo + '/guide.json')
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (list) {
        return (Array.isArray(list) ? list : []).map(function (row, i) {
          return { repo: repo, index: i, category: row[0] || '', title: row[1] || '' };
        });
      })
      .catch(function () { return []; });
  })).then(function (groups) {
    guideIndex = [].concat.apply([], groups);
    guideLoading = false;
    if (document.getElementById('cmd-palette').classList.contains('on')) renderCmdResults();
  });
}
function trialDeepLink(repo, index) {
  var url = new URL(location.href);
  url.searchParams.set('tour', repo);
  url.searchParams.set('i', String(index + 1));
  history.replaceState(history.state, '', url);
  var dialog = document.getElementById('tryout');
  loadProjectTrials().then(function () {
    if (dialog.open) dialog.close();
    showTrial(repo);
    if (!dialog.open) dialog.showModal();
  }).catch(function () {
    toast('演示暂时无法加载，请重试', 'err');
  });
}
function openCmd() {
  if (document.getElementById('cmd-palette').classList.contains('on')) return;
  cmdTrigger = document.activeElement;
  document.getElementById('cmd-palette').classList.add('on');
  document.getElementById('cmd-input').value = '';
  cmdFocus = 0;
  loadGuideIndex();
  renderCmdResults();
  document.getElementById('cmd-input').focus();
}
function closeCmd() {
  document.getElementById('cmd-palette').classList.remove('on');
  if (cmdTrigger) cmdTrigger.focus({ preventScroll: true });
  cmdTrigger = null;
}
function getCmdActions() {
  var actions = [
    {
      id: 'nav-home',
      group: '导航',
      label: '博客首页',
      icon: 'home',
      action: function () {
        goNav('home');
      },
    },
    {
      id: 'nav-articles',
      label: '全部文章',
      icon: 'file-text',
      action: function () { goNav('articles'); },
    },
    {
      id: 'nav-projects',
      label: '开源项目',
      icon: 'folder',
      action: function () { goNav('projects'); },
    },
    {
      id: 'nav-tags',
      label: '标签分类',
      icon: 'hash',
      action: function () {
        goNav('tags');
      },
    },
    {
      id: 'nav-series',
      label: '系列专栏',
      icon: 'layers',
      action: function () {
        goNav('series');
      },
    },
    {
      id: 'nav-lab',
      label: '实验室',
      icon: 'flask-conical',
      action: function () {
        goNav('lab');
      },
    },
    {
      id: 'nav-about',
      label: '关于',
      icon: 'user',
      action: function () {
        goNav('about');
      },
    },
  ];
  actions.push({
    id: 'nav-life',
    label: '动态与生活碎片',
    icon: 'coffee',
    action: function () {
      goNav('life');
    },
  });
  if (!isVisitorMode) {
    actions.push({
      id: 'nav-dash',
      label: '数据看板',
      icon: 'bar-chart-3',
      action: function () {
        goNav('dash');
      },
    });
    actions.push({
      id: 'act-write',
      group: '操作',
      label: '写新文章',
      desc: 'N',
      icon: 'pencil',
      action: function () {
        goNav('write');
      },
    });
    actions.push({
      id: 'act-checkin',
      label: '新打卡',
      icon: 'plus-circle',
      action: function () {
        goNav('life');
        setTimeout(function () {
          document.getElementById('ci-form-wrap').style.display = 'block';
          document.getElementById('cf-content').focus();
        }, 150);
      },
    });
    actions.push({
      id: 'act-export',
      label: '导出备份',
      icon: 'download',
      action: function () {
        exportData();
      },
    });
    actions.push({
      id: 'act-import',
      label: '导入备份',
      icon: 'upload',
      action: function () {
        document.getElementById('import-input').click();
      },
    });
  }
  actions.push({
    id: 'act-dark',
    group: '偏好',
    label: isDark ? '切换到白天主题' : '切换到暗夜主题',
    desc: 'D',
    icon: isDark ? 'sun' : 'moon',
    action: function () {
      toggleDark();
    },
  });
  if (!isVisitorMode) actions.push({
    id: 'act-visitor',
    label: '退出登录',
    icon: 'eye',
    action: function () {
      toggleMode();
    },
  });
  if (document.getElementById('pg-post').classList.contains('on')) actions.push({
    id: 'act-immersive',
    label: '沉浸阅读（文章页）',
    desc: 'F',
    icon: 'maximize-2',
    action: function () {
      if (document.getElementById('pg-post').classList.contains('on')) toggleImmersive();
      else toast('请先打开文章', 'err');
    },
  });
  actions.push({
    id: 'act-refresh',
    group: '系统',
    label: '刷新页面',
    desc: '重新加载',
    icon: 'refresh-cw',
    action: function () {
      forceRefresh();
    },
  });
  return actions;
}
function renderCmdResults() {
  var q = document.getElementById('cmd-input').value.trim().toLowerCase();
  var html = '',
    idx = 0;
  cmdResults = [];
  var actions = getCmdActions();
  if (!q && recentCmds.length) {
    html += '<div class="cmd-group">🕐 最近使用</div>';
    recentCmds.slice(0, 4).forEach(function (rid) {
      var a = actions.find(function (x) {
        return x.id === rid;
      });
      if (!a) return;
      cmdResults.push(a);
      html += cmdItemHtml(a, idx);
      idx++;
    });
  }
  var actionGroup = '';
  actions.forEach(function (a) {
    if (q && a.label.toLowerCase().indexOf(q) === -1) return;
    if (a.group) actionGroup = a.group;
    if (cmdResults.indexOf(a) > -1) return;
    if (actionGroup) {
      html += '<div class="cmd-group">' + actionGroup + '</div>';
      actionGroup = '';
    }
    cmdResults.push(a);
    html += cmdItemHtml(a, idx);
    idx++;
  });
  if (q) projectList.forEach(function (project) {
    var keywords = [project.repo, project.name, project.language, (project.topics || []).join(' '), projectPlatforms[project.repo], '项目'];
    if (!keywords.join(' ').toLowerCase().includes(q)) return;
    var result = {
      label: project.name,
      desc: '项目 · ' + project.repo,
      icon: 'folder',
      action: function () { goNav('project-' + project.repo); },
    };
    cmdResults.push(result);
    html += cmdItemHtml(result, idx++);
  });
  if (q) {
    var labList = [
      ['aurora', '极光网格'], ['boids', '鱼群算法'], ['magnetic', '磁吸点阵'], ['glass', '玻璃光'],
      ['type', '动态字重'], ['scroll', '滚动叙事'], ['morph', '形状转场'],
    ].filter(function (l) { return (l[1] + ' ' + l[0] + ' 实验 实验室').toLowerCase().includes(q); });
    if (labList.length) {
      html += '<div class="cmd-group">🧪 交互实验</div>';
      labList.forEach(function (l) {
        var labResult = { label: l[1], desc: '实验 · #lab/' + l[0], icon: 'flask-conical', action: function () { goNav('lab/' + l[0]); } };
        cmdResults.push(labResult);
        html += cmdItemHtml(labResult, idx++);
      });
    }
    if (!guideIndex) loadGuideIndex();
    if (guideIndex && guideIndex.length) {
      var guideMatches = guideIndex.filter(function (g) {
        return (g.title + ' ' + g.category + ' ' + g.repo + ' ' + GUIDE_REPO_NAMES[g.repo] + ' 图解 产品图解').toLowerCase().includes(q);
      }).slice(0, 8);
      if (guideMatches.length) {
        html += '<div class="cmd-group">🖼️ 产品图解</div>';
        guideMatches.forEach(function (g) {
          var guideResult = {
            label: g.title,
            desc: GUIDE_REPO_NAMES[g.repo] + ' · ' + g.category,
            icon: 'image',
            action: function () { trialDeepLink(g.repo, g.index); },
          };
          cmdResults.push(guideResult);
          html += cmdItemHtml(guideResult, idx++);
        });
      }
    }
    var tagPool = [];
    posts.forEach(function (p) {
      if (isVisitorMode && p.draft) return;
      (p.tags || []).forEach(function (t) { if (tagPool.indexOf(t) === -1) tagPool.push(t); });
    });
    var tagMatches = tagPool.filter(function (t) { return t.toLowerCase().includes(q); }).slice(0, 6);
    if (tagMatches.length) {
      html += '<div class="cmd-group">🏷️ 标签</div>';
      tagMatches.forEach(function (t) {
        var tagCount = posts.filter(function (p) { return !(isVisitorMode && p.draft) && (p.tags || []).indexOf(t) > -1; }).length;
        var tagResult = { label: '#' + t, desc: tagCount + ' 篇文章', icon: 'hash', action: function () { filterTag(t); } };
        cmdResults.push(tagResult);
        html += cmdItemHtml(tagResult, idx++);
      });
    }
  }
  var pMatches = !q ? [] : posts
    .filter(function (p) {
      if (isVisitorMode && p.draft) return false;
      var series = getSeries(p.series);
      var body = (p.blocks || [])
        .map(function (b) {
          return b.rows ? b.rows.flat().join(' ') : b.content || '';
        })
        .join(' ');
      return [p.title, p.tags.join(' '), series && series.name, body].join(' ').toLowerCase().includes(q);
    });
  if (pMatches.length && q) {
    html += '<div class="cmd-group">📝 文章</div>';
    pMatches.forEach(function (p) {
      cmdResults.push({
        id: 'post-' + p.id,
        action: function () {
          openPost(p.id);
        },
      });
      html +=
        '<div class="cmd-item' +
        (idx === cmdFocus ? ' focus' : '') +
        '" onclick="execCmd(' +
        idx +
        ')">' +
        '<div class="cmd-icon"><i data-lucide="file-text" class="icon-sm"></i></div>' +
        '<div class="cmd-info"><div class="cmd-label">' +
        highlightMatch(p.title, q) +
        '</div><div class="cmd-desc">' +
        p.date +
        ' · ' +
        highlightMatch(p.tags.join('、'), q) +
        '</div></div></div>';
      idx++;
    });
  }
  if (cmdFocus >= cmdResults.length) cmdFocus = 0;
  if (!cmdResults.length) html = '<div class="cmd-empty">没有匹配的内容，试试更短的关键词或标签</div>';
  document.getElementById('cmd-results').innerHTML = html;
  refreshIcons();
}
function cmdItemHtml(a, idx) {
  return (
    '<div class="cmd-item' +
    (idx === cmdFocus ? ' focus' : '') +
    '" onclick="execCmd(' +
    idx +
    ')">' +
    '<div class="cmd-icon"><i data-lucide="' +
    a.icon +
    '" class="icon-sm"></i></div>' +
    '<div class="cmd-info"><div class="cmd-label">' +
    escText(a.label) +
    '</div>' +
    (a.desc ? '<div class="cmd-desc">' + escText(a.desc) + '</div>' : '') +
    '</div></div>'
  );
}
function execCmd(idx) {
  var r = cmdResults[idx];
  if (!r) return;
  if (r.id) {
    recentCmds = [r.id]
      .concat(
        recentCmds.filter(function (x) {
          return x !== r.id;
        })
      )
      .slice(0, 6);
    savePrefs();
  }
  closeCmd();
  setTimeout(r.action, 100);
}
function handleCmdKey(e) {
  if (e.isComposing || e.keyCode === 229) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    closeCmd();
    return;
  }
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    if (!cmdResults.length) return;
    cmdFocus = Math.min(cmdFocus + 1, cmdResults.length - 1);
    scrollCmdFocus();
    return;
  }
  if (e.key === 'ArrowUp') {
    e.preventDefault();
    cmdFocus = Math.max(0, cmdFocus - 1);
    scrollCmdFocus();
    return;
  }
  if (e.key === 'Enter') {
    e.preventDefault();
    execCmd(cmdFocus);
    return;
  }
}
function scrollCmdFocus() {
  document.querySelectorAll('.cmd-item').forEach(function (item, index) {
    item.classList.toggle('focus', index === cmdFocus);
  });
  var f = document.querySelector('.cmd-item.focus');
  if (f) f.scrollIntoView({ block: 'nearest' });
}

/* ═══ Global keys (cross-platform) ═══ */
function handleGlobalKey(e) {
  if (document.getElementById('tryout')?.open || document.getElementById('lightbox').open) return;
  if (e.isComposing || e.keyCode === 229) return;
  var inInput =
    /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) ||
    document.activeElement.isContentEditable;
  if (modMatch(e) && e.key === 'k') {
    e.preventDefault();
    openCmd();
    return;
  }
  if (document.getElementById('cmd-palette').classList.contains('on')) {
    if (e.key === 'Escape') closeCmd();
    if (e.key === 'Tab') {
      e.preventDefault();
      document.querySelector(document.activeElement.id === 'cmd-input' ? '.cmd-close' : '#cmd-input').focus();
    }
    return;
  }
  if (e.key === 'Escape') {
    if (window.labCanvas && labCanvas.classList.contains('on')) {
      stopLabEffect();
      return;
    }
    if (document.body.classList.contains('immersive')) {
      exitImmersive();
      return;
    }
    if (document.getElementById('preview-modal').style.display === 'flex') {
      closePreview();
      return;
    }
    if (document.getElementById('series-modal').style.display === 'flex') {
      closeSeriesModal();
      return;
    }
    if (document.getElementById('slash-menu').classList.contains('on')) {
      closeSlash();
      return;
    }
  }
  if (inInput || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === '/') {
    e.preventDefault();
    openCmd();
    return;
  }
  if ((e.key === 'n' || e.key === 'N') && !isVisitorMode) {
    e.preventDefault();
    goNav('write');
    return;
  }
  if (e.key === 'd' || e.key === 'D') {
    e.preventDefault();
    toggleDark();
    return;
  }
  if ((e.key === 'f' || e.key === 'F') && document.getElementById('pg-post').classList.contains('on')) {
    e.preventDefault();
    toggleImmersive();
    return;
  }
  if ((e.key === 'j' || e.key === 'k') && document.getElementById('pg-home').classList.contains('on')) {
    e.preventDefault();
    var items = document.querySelectorAll('#plist .pi');
    if (!items.length) return;
    var cur = document.querySelector('.pi.kb-focus'),
      idx = -1;
    items.forEach(function (it, i) {
      if (it === cur) idx = i;
    });
    items.forEach(function (it) {
      it.classList.remove('kb-focus');
    });
    if (e.key === 'j') idx = Math.min(idx + 1, items.length - 1);
    else idx = Math.max(0, idx - 1);
    if (idx === -1) idx = 0;
    items[idx].classList.add('kb-focus');
    items[idx].querySelector('.pt').focus({ preventScroll: true });
    items[idx].scrollIntoView({ block: 'center' });
  }
}

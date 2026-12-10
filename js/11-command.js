/* ═══ Command Palette ═══ */
function openCmd() {
  document.getElementById('cmd-palette').classList.add('on');
  document.getElementById('cmd-input').value = '';
  cmdFocus = 0;
  renderCmdResults();
  setTimeout(function () {
    document.getElementById('cmd-input').focus();
  }, 50);
}
function closeCmd() {
  document.getElementById('cmd-palette').classList.remove('on');
}
function getCmdActions() {
  var actions = [
    {
      id: 'nav-home',
      group: '导航',
      label: '前往技术首页',
      icon: 'home',
      action: function () {
        goNav('home');
      },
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
  if (!isVisitorMode) {
    actions.push({
      id: 'nav-life',
      label: '生活板块',
      icon: 'coffee',
      action: function () {
        goNav('life');
      },
    });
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
    label: '切换深色模式',
    desc: 'D',
    icon: isDark ? 'sun' : 'moon',
    action: function () {
      toggleDark();
    },
  });
  actions.push({
    id: 'act-visitor',
    label: isVisitorMode ? '返回作者模式' : '切换访客预览',
    icon: 'eye',
    action: function () {
      toggleMode();
    },
  });
  actions.push({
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
  var pMatches = posts
    .filter(function (p) {
      if (isVisitorMode && p.draft) return false;
      var body = (p.blocks || [])
        .map(function (b) {
          return b.content || '';
        })
        .join(' ');
      return p.title.toLowerCase().indexOf(q) > -1 || (q && body.toLowerCase().indexOf(q) > -1);
    })
    .slice(0, 8);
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
        p.tags.map(escText).join('、') +
        '</div></div></div>';
      idx++;
    });
  }
  if (cmdFocus >= cmdResults.length) cmdFocus = 0;
  if (!cmdResults.length) html = '<div class="cmd-empty">🔍 没找到相关内容</div>';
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
    closeCmd();
    return;
  }
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    cmdFocus = Math.min(cmdFocus + 1, cmdResults.length - 1);
    renderCmdResults();
    scrollCmdFocus();
    return;
  }
  if (e.key === 'ArrowUp') {
    e.preventDefault();
    cmdFocus = Math.max(0, cmdFocus - 1);
    renderCmdResults();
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
  var f = document.querySelector('.cmd-item.focus');
  if (f) f.scrollIntoView({ block: 'nearest' });
}

/* ═══ Global keys (cross-platform) ═══ */
function handleGlobalKey(e) {
  if (e.isComposing || e.keyCode === 229) return;
  var inInput =
    /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) ||
    document.activeElement.isContentEditable;
  if (modMatch(e) && e.key === 'k') {
    e.preventDefault();
    openCmd();
    return;
  }
  if (e.key === 'Escape') {
    if (labCanvas && labCanvas.classList.contains('on')) {
      stopLabEffect();
      return;
    }
    if (document.getElementById('lightbox').classList.contains('on')) {
      closeLightbox();
      return;
    }
    if (document.getElementById('cmd-palette').classList.contains('on')) {
      closeCmd();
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
  if (inInput) return;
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
    items[idx].scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  if (e.key === 'Enter' && document.querySelector('.pi.kb-focus')) {
    var f = document.querySelector('.pi.kb-focus');
    var pid = parseInt(f.getAttribute('data-pid'));
    if (pid) openPost(pid);
  }
}

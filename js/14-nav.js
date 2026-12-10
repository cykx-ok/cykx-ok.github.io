/* ═══ Nav ═══ */
function hasUnsavedWork() {
  if (!document.getElementById('pg-write').classList.contains('on')) return false;
  var title = document.getElementById('etitle').value.trim();
  var hasContent = editorBlocks.some(function (b) {
    return b.content || b.rows || b.src;
  });
  if (editId !== null) {
    var p = posts.find(function (x) {
      return x.id === editId;
    });
    return p && (p.title !== title || JSON.stringify(p.blocks) !== JSON.stringify(editorBlocks));
  }
  return title || hasContent;
}
function showPg(id) {
  document.querySelectorAll('.pg').forEach(function (p) {
    p.classList.remove('on');
  });
  document.getElementById('pg-' + id).classList.add('on');
  updateProgress();
}
function goNav(id, el) {
  if (hasUnsavedWork() && id !== 'write') {
    if (!confirm('你有未保存的内容，确认离开吗？')) return;
  }
  // 用户主动导航，清空历史栈
  navStack = [];
  _nav(id, el);
}
function _nav(id, el) {
  showPg(id);
  document.querySelectorAll('.nl button').forEach(function (b) {
    b.classList.remove('on');
  });
  var map = { home: 0, life: 1, tags: 2, series: 3, lab: 4, about: 5 };
  if (el) el.classList.add('on');
  else if (map[id] !== undefined) document.querySelectorAll('.nl button')[map[id]].classList.add('on');
  document.querySelectorAll('.pi.kb-focus').forEach(function (p) {
    p.classList.remove('kb-focus');
  });
  // 离开非实验室页面时停止特效（实验室脚本是按需加载的，可能还没加载）
  if (id !== 'lab' && window.__LAB_LOADED__) {
    stopLabEffect();
    stopLabPreview();
  }
  if (id === 'home') {
    renderTagBar();
    refreshHome();
    hintRefreshOnHome();
  } else {
    clearRefreshHint();
  }
  if (id === 'life') renderCheckins();
  if (id === 'tags') renderTags();
  if (id === 'series') renderSeries();
  if (id === 'lab') renderLab();
  if (id === 'dash') renderDash();
  if (id === 'write' && editId === null) {
    document.getElementById('etitle').value = '';
    document.getElementById('etags').value = '';
    document.getElementById('ecolor').value = '#6366f1';
    document.getElementById('eseries').value = '';
    editorBlocks = [newBlock('p')];
    editorHistory = [];
    historyCursor = -1;
    pushHistory();
    renderBlocks();
    document.getElementById('write-title').textContent = '写作';
    document.getElementById('write-sub').textContent = '点击空块按「/」唤起菜单 · 每个块可拖拽排序';
    setAutosaveStatus('idle');
    setTimeout(function () {
      document.getElementById('etitle').focus();
    }, 50);
  }
  refreshIcons();
}
function goBack() {
  // 从历史栈弹出上一个页面
  if (navStack.length > 0) {
    var prevPage = navStack.pop();
    _nav(prevPage);
    // 更新导航按钮状态
    var map = { home: 0, life: 1, tags: 2, series: 3, lab: 4, about: 5 };
    document.querySelectorAll('.nl button').forEach(function (b) {
      b.classList.remove('on');
    });
    if (map[prevPage] !== undefined)
      document.querySelectorAll('.nl button')[map[prevPage]].classList.add('on');
    lastBackPress = 0; // 重置
  } else {
    // 没有历史，检查是否在主页
    var currentPg = document.querySelector('.pg.on').id.replace('pg-', '');
    if (currentPg === 'home') {
      var now = Date.now();
      if (now - lastBackPress < 2000) {
        // 2秒内第二次按，尝试退出
        lastBackPress = 0;
        // 尝试关闭窗口（可能被浏览器阻止）
        window.close();
        // 如果不能关闭，提示用户
        toast('请手动关闭浏览器标签', 'ok');
      } else {
        lastBackPress = now;
        toast('再按一次退出', 'ok');
      }
    } else {
      goNav('home');
      lastBackPress = 0;
    }
  }
}
function filterTag(t) {
  atag = t;
  goNav('home');
}
function refreshHome() {
  renderHome(
    atag
      ? posts.filter(function (p) {
          return p.tags.indexOf(atag) > -1;
        })
      : posts,
    null
  );
}

/* ═══ Drag & Drop ═══ */
function setupDragDrop() {
  var el = document.getElementById('ci-drop');
  if (!el) return;
  ['dragenter', 'dragover'].forEach(function (ev) {
    el.addEventListener(ev, function (e) {
      e.preventDefault();
      el.classList.add('drag-over');
    });
  });
  ['dragleave', 'drop'].forEach(function (ev) {
    el.addEventListener(ev, function (e) {
      e.preventDefault();
      el.classList.remove('drag-over');
    });
  });
  el.addEventListener('drop', function (e) {
    var f = e.dataTransfer.files[0];
    if (f)
      processImgFile(f, function (b64) {
        ciImg = b64;
        var p = document.getElementById('cf-img-preview');
        p.src = b64;
        p.style.display = 'block';
        document.getElementById('cf-img-hint').style.display = 'none';
        toast('图片已就绪', 'ok');
      });
  });
}

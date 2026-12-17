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
var siteTitle = document.querySelector('meta[name="blog-title"]')?.content || document.title;
var standaloneBlog = location.protocol === 'file:' || !!window.__PUBLIC_DATA__;
var publicRoute = /^(home|articles|projects|project-[\w.-]+|life|tags|series|about|lab|tag-[a-z0-9-]+|series-[\w.-]+)$/;
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
function prefersReducedMotion() {
  return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
}
if (!standaloneBlog && !document.querySelector('base')) {
  var blogBase = document.createElement('base');
  blogBase.href = '/';
  document.head.prepend(blogBase);
}
function postUrl(id) {
  return standaloneBlog ? '#post-' + id : '/posts/' + id + '/';
}
function pageUrl(route) {
  return (standaloneBlog ? location.pathname : '/') + location.search + (route === 'home' ? '' : '#' + route);
}
function currentRoute() {
  var page = document.querySelector('.pg.on').id.slice(3);
  if (page === 'home' && document.body.classList.contains('articles-only')) return 'articles';
  if (page === 'projects') return document.body.dataset.projectRoute || page;
  return page;
}
function saveListState() {
  var list = currentRoute();
  if (!publicRoute.test(list)) return;
  history.replaceState({ list: list, top: scrollY, tag: atag, savedOnly: savedOnly, sort: document.getElementById('sort-sel').value }, '');
}
function showPg(id) {
  clearPendingTrial();
  stopArticleMedia();
  closeLightbox();
  document.getElementById('tryout')?.close();
  if (id !== 'post') {
    if (tocObserver) tocObserver.disconnect();
    document.getElementById('giscus-container')?.replaceChildren();
    exitImmersive();
    document.title = siteTitle;
    if (!publicRoute.test(id) && !isVisitorMode) history.replaceState(null, '', pageUrl('home'));
  }
  if (id !== 'home') document.body.classList.remove('articles-only');
  document.querySelectorAll('.pg').forEach(function (p) {
    p.classList.remove('on');
  });
  document.getElementById('pg-' + id).classList.add('on');
  updateProgress();
}
function goNav(id, el, replace) {
  if (hasUnsavedWork() && id !== 'write') {
    if (!confirm('你有未保存的内容，确认离开吗？')) return;
  }
  // 用户主动导航，清空历史栈
  navStack = [];
  if (publicRoute.test(id)) {
    var url = pageUrl(id);
    if (replace || !isVisitorMode || url === location.pathname + location.search + location.hash) {
      history.replaceState(null, '', url);
    } else {
      saveListState();
      history.pushState(null, '', url);
    }
  }
  function applyNav() {
    _nav(id, el);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  if (document.startViewTransition && !prefersReducedMotion()) {
    try {
      document.startViewTransition(applyNav);
      return;
    } catch (e) {}
  }
  applyNav();
}
function _nav(route, el) {
  var labDeep = route.match(/^lab\/([a-z0-9-]+)$/);
  if (labDeep) route = 'lab';
  var repo = route.startsWith('project-') ? route.slice(8) : undefined;
  var id = repo ? 'projects' : route === 'articles' ? 'home' : route;
  if (id === 'projects' && !document.getElementById('pg-projects')) return;
  document.body.classList.toggle('articles-only', route === 'articles');
  if (id === 'projects') document.body.dataset.projectRoute = route;
  showPg(id);
  var active = id === 'projects' ? id : /^(tags|series)$/.test(id) ? 'articles' : route;
  document.querySelectorAll('.nl button').forEach(function (button) {
    var selected = button.dataset.page ? button.dataset.page === active : button === el;
    button.classList.toggle('on', selected);
    if (selected) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  document.querySelectorAll('#mobile-tabbar [data-mnav]').forEach(function (button) {
    var on = button.dataset.mnav === active;
    button.classList.toggle('on', on);
    if (on) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  if (id === 'projects' && typeof renderProjects === 'function') renderProjects(repo);
  document.querySelectorAll('.pi.kb-focus').forEach(function (p) {
    p.classList.remove('kb-focus');
  });
  // 离开非实验室页面时停止特效（实验室脚本是按需加载的，可能还没加载）
  if (id !== 'lab' && window.__LAB_LOADED__) {
    stopLabEffect();
    stopLabPreview();
  }
  if (id === 'home') {
    if (route === 'home') {
      atag = null;
      savedOnly = false;
    }
    renderTagBar();
    refreshHome();
  }
  if (id === 'life') renderCheckins();
  if (id === 'tags') renderTags();
  if (id === 'series') renderSeries();
  if (id === 'lab') {
    renderLab();
    if (labDeep) {
      var openDeepLab = function () {
        if (typeof openLabOverlay === 'function') openLabOverlay(labDeep[1]);
      };
      if (window.__LAB_LOADED__) setTimeout(openDeepLab, 80);
      else if (typeof ensureLabModule === 'function') ensureLabModule().then(function (ok) { if (ok) setTimeout(openDeepLab, 100); });
    }
  }
  if (id === 'dash') renderDash();
  if (id === 'write' && editId === null) {
    if (window.__EDITOR_LOADED__) initFreshWritePage();
    else if (typeof ensureEditorModule === 'function') {
      ensureEditorModule().then(function (ok) {
        if (ok && currentRoute() === 'write' && editId === null) initFreshWritePage();
      });
    }
  }
  refreshIcons();
  if (typeof trackPageview === 'function') trackPageview();
}
function initFreshWritePage() {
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
function goBack() {
  if (isVisitorMode && document.getElementById('pg-post').classList.contains('on')) {
    if (history.state && history.state.fromList) history.back();
    else goNav('home', null, true);
    return;
  }
  // 从历史栈弹出上一个页面
  if (navStack.length > 0) {
    var prevPage = navStack.pop();
    _nav(prevPage);
    lastBackPress = 0; // 重置
  } else {
    // 没有历史，检查是否在主页
    var currentPg = currentRoute();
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
function restoreReader(event) {
  if (!isVisitorMode && event && !publicRoute.test(currentRoute()) && currentRoute() !== 'post') return;
  var route = location.hash.slice(1);
  var postHash = route.match(/^post-(\d+)(?:-(chapter-\d+))?$/);
  var chapter = postHash?.[2] || (/^chapter-\d+$/.test(route) ? route : '');
  var match = postHash || (!publicRoute.test(route) && location.pathname.match(/^\/posts\/(\d+)(?:\/index\.html|\/)?$/));
  if (match) {
    if (typeof repoContentError !== 'undefined' && repoContentError && document.getElementById('static-post')) return;
    if (!standaloneBlog && postHash) history.replaceState(history.state, '', postUrl(match[1]) + location.search + (chapter ? '#' + chapter : ''));
    openPost(Number(match[1]), true);
    if (chapter) scrollToChapter(chapter, false);
    return;
  }
  var labMatch = route.match(/^lab\/([a-z0-9-]+)$/);
  if (labMatch) {
    _nav('lab/' + labMatch[1]);
    return;
  }
  var tagMatch = route.match(/^tag-([a-z0-9-]+)$/);
  if (tagMatch) {
    var tag = typeof slugToTag === 'function' ? slugToTag(tagMatch[1]) : '';
    if (tag) {
      atag = tag;
      savedOnly = false;
      document.body.classList.add('articles-only');
      _nav('articles');
      window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }
    route = 'home';
  }
  var seriesMatch = route.match(/^series-([\w.-]+)$/);
  if (seriesMatch) {
    _nav('series');
    setTimeout(function () {
      var card = document.querySelector('.series-card[data-series="' + seriesMatch[1] + '"]');
      if (card) card.scrollIntoView({ block: 'start', behavior: 'instant' });
    }, 60);
    return;
  }
  var state = history.state;
  if (!publicRoute.test(route)) route = 'home';
  if (location.pathname.startsWith('/posts/')) history.replaceState(state, '', pageUrl(route));
  if (state && state.list === route) {
    atag = state.tag;
    savedOnly = !!state.savedOnly;
    document.getElementById('sort-sel').value = state.sort;
  }
  if (!event && route === 'home' && !state && currentRoute() === 'home') return;
  _nav(route);
  window.scrollTo({ top: state?.top || 0, behavior: 'instant' });
}
function filterTag(t) {
  if (!document.getElementById('pg-home').classList.contains('on')) savedOnly = false;
  var keepFocus = document.getElementById('tagbar').contains(document.activeElement);
  atag = t;
  goNav('articles');
  if (keepFocus) document.querySelector('#tagbar .sel')?.focus({ preventScroll: true });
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


/* 移动端底部导航 */
(function () {
  var bar = document.getElementById('mobile-tabbar');
  if (!bar) return;
  bar.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-mnav]');
    if (btn) goNav(btn.dataset.mnav);
  });
})();

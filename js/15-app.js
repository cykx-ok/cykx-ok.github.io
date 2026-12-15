/* 说明：页面里的内联 onclick 依赖全局函数。
   这些都是经典脚本里的顶层 function 声明，本身已经是 window 上的属性，
   所以以前那一长串 window.xxx = xxx 已经删掉，不再维护两份清单。
   实验室（js/08-lab.js）是按需加载的，它的函数在脚本加载时自动成为全局。 */

/* ═══ Init ═══ */
applyTheme();
window.addEventListener('beforeunload', function (e) {
  if (hasUnsavedWork()) {
    e.preventDefault();
    e.returnValue = '';
  }
});
window.addEventListener('keydown', handleGlobalKey);

/* ---------- gallery：横滑卡片 ---------- */
function updateGalIndex(track) {
  var gal = track.closest('.gal');
  if (!gal) return;
  var cards = track.querySelectorAll('.gal-card');
  if (!cards.length) return;
  var step = cards[0].getBoundingClientRect().width + 12;
  var index = Math.round(track.scrollLeft / step) + 1;
  index = Math.min(cards.length, Math.max(1, index));
  gal.querySelectorAll('.gal-count').forEach(function (el) {
    el.textContent = index + '/' + cards.length;
  });
}
document.addEventListener(
  'scroll',
  function (e) {
    var target = e.target;
    if (!target || !target.classList || !target.classList.contains('gal-track')) return;
    updateGalIndex(target);
  },
  true
);
window.addEventListener('resize', function () {
  document.querySelectorAll('.gal-track').forEach(updateGalIndex);
});

document.addEventListener('compositionstart', function () {
  isComposing = true;
});
document.addEventListener('compositionend', function () {
  isComposing = false;
});
document.addEventListener('click', function (e) {
  var downloadLink = e.target.closest('[data-project-download]');
  if (downloadLink) {
    e.preventDefault();
    var downloads = document.getElementById('project-downloads');
    downloads?.focus({ preventScroll: true });
    downloads?.scrollIntoView({ block: 'start' });
    return;
  }
  var mediaButton = e.target.closest('[data-media-play]');
  if (mediaButton) {
    var playing = mediaButton.getAttribute('aria-pressed') === 'true';
    var image = mediaButton.closest('figure')?.querySelector('img');
    if (image) {
      image.src = playing ? mediaButton.dataset.mediaPoster : mediaButton.dataset.mediaPlay;
      mediaButton.setAttribute('aria-pressed', String(!playing));
      mediaButton.textContent = playing ? '播放 GIF' : '停止 GIF';
    }
    return;
  }
  var galBtn = e.target.closest('[data-gal-dir]');
  if (galBtn) {
    var gal = galBtn.closest('.gal');
    var track = gal && gal.querySelector('.gal-track');
    if (track) {
      var card = track.querySelector('.gal-card');
      var step = card ? card.getBoundingClientRect().width + 12 : track.clientWidth * 0.8;
      var reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
      track.scrollBy({ left: step * Number(galBtn.dataset.galDir), behavior: reducedMotion ? 'instant' : 'smooth' });
    }
    return;
  }
  if (!e.target.closest('.pi')) {
    document.querySelectorAll('.pi.kb-focus').forEach(function (p) {
      p.classList.remove('kb-focus');
    });
  }
  if (
    !e.target.closest('#slash-menu') &&
    !e.target.closest('.block-content') &&
    !e.target.closest('.bh-btn')
  ) {
    if (document.getElementById('slash-menu').classList.contains('on')) closeSlash();
  }
});

window.addEventListener('load', async function () {
  document.querySelectorAll('[data-media-play][hidden]').forEach(function (button) { button.hidden = false; });
  // Update kbd display for platform
  document.getElementById('cmd-kbd').textContent = MOD_KEY + 'K';
  document.getElementById('publish-kbd').textContent = MOD_KEY + '⏎';

  // 图标库不进 <head> 阻塞首屏：异步加载，到位后补渲染
  refreshIcons();
  ensureLib('lucide');

  await loadStorage();
  loadProjects();
  updateSeriesSelect();
  renderTagBar();
  refreshHome();
  window.addEventListener('popstate', restoreReader);
  restoreReader();
  document.getElementById('cmd-input').addEventListener('input', function () {
    cmdFocus = 0;
    renderCmdResults();
  });
  setupDragDrop();
  // 版本检测
  watchForUpdates();
  refreshSyncHint();
});

/* 实验室脚本按需加载：不进首屏，第一次点进去才下载 */
var _labPromise = null;
function ensureLabModule() {
  if (window.__LAB_LOADED__) return Promise.resolve(true);
  if (_labPromise) return _labPromise;
  _labPromise = new Promise(function (resolve) {
    var s = document.createElement('script');
    s.src = 'js/08-lab.js?v=' + blogBuild;
    s.onload = function () {
      window.__LAB_LOADED__ = true;
      resolve(true);
    };
    s.onerror = function () {
      _labPromise = null;
      toast('实验室脚本加载失败，请刷新重试', 'err');
      resolve(false);
    };
    document.head.appendChild(s);
  });
  return _labPromise;
}

var blogBuild = document.querySelector('meta[name="blog-build"]').content;
var lastUpdateCheck = 0;
var updatePending = false;
var checkingUpdates = false;

function watchForUpdates() {
  if (window.__PUBLIC_DATA__ || !/^https?:$/.test(location.protocol)) return;
  document.addEventListener('visibilitychange', checkForUpdates);
  window.addEventListener('online', checkForUpdates);
  window.addEventListener('pageshow', checkForUpdates);
  setInterval(checkForUpdates, 5 * 60 * 1000);
  checkForUpdates();
}

async function checkForUpdates() {
  if (document.hidden || !navigator.onLine || updatePending || checkingUpdates) return;
  if (Date.now() - lastUpdateCheck < 60000) return;
  var firstCheck = lastUpdateCheck === 0;
  checkingUpdates = true;
  lastUpdateCheck = Date.now();
  try {
    var response = await fetch('index.html?check=' + lastUpdateCheck, { cache: 'no-store' });
    if (!response.ok) return;
    var html = await response.text();
    var marker = html.match(/<meta name="blog-build" content="([\w-]+)"/);
    if (!marker) return;
    var changed = marker[1] !== blogBuild;
    if (!changed && (firstCheck || !isVisitorMode || usingLocalCopy)) return;
    if (!changed && JSON.stringify(await fetchRepoContent()) === loadedContent) {
      var projects = await fetchProjects();
      if (JSON.stringify(projects) === JSON.stringify(projectList)) return;
    }
    updatePending = true;
    document.getElementById('update-message').textContent = changed ? '博客有新版本' : '博客内容有更新';
    document.getElementById('update-bar').classList.add('show');
    document.getElementById('refresh-btn').classList.add('has-update');
  } catch (error) {
    lastUpdateCheck = Date.now() - 60000;
  } finally {
    checkingUpdates = false;
  }
}

function forceRefresh() {
  if (!navigator.onLine && /^https?:$/.test(location.protocol)) {
    toast('当前离线，联网后再刷新', 'info');
    return;
  }
  var url = new URL(location.href);
  url.searchParams.set('_t', Date.now());
  location.replace(url.href);
}

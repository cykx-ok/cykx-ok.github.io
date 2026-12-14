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
  var galBtn = e.target.closest('[data-gal-dir]');
  if (galBtn) {
    var gal = galBtn.closest('.gal');
    var track = gal && gal.querySelector('.gal-track');
    if (track) {
      var card = track.querySelector('.gal-card');
      var step = card ? card.getBoundingClientRect().width + 12 : track.clientWidth * 0.8;
      track.scrollBy({ left: step * Number(galBtn.dataset.galDir), behavior: 'smooth' });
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

/* ═══ 画廊：拖动、滚轮横移、计数与箭头状态 ═══ */
(function () {
  var DRAG = 'gal-dragging';

  function stepOf(track) {
    var card = track.querySelector('.gal-card');
    return card ? card.getBoundingClientRect().width + 12 : track.clientWidth * 0.8;
  }

  function sync(gal) {
    var track = gal.querySelector('.gal-track');
    if (!track) return;
    var cards = track.querySelectorAll('.gal-card');
    if (!cards.length) return;
    var step = stepOf(track) || 1;
    var index = Math.min(cards.length - 1, Math.max(0, Math.round(track.scrollLeft / step)));
    var label = index + 1 + '/' + cards.length;
    Array.prototype.forEach.call(gal.querySelectorAll('.gal-count'), function (el) {
      el.textContent = label;
    });
    var prev = gal.querySelector('[data-gal-dir="-1"]');
    var next = gal.querySelector('[data-gal-dir="1"]');
    var max = track.scrollWidth - track.clientWidth - 2;
    if (prev) prev.disabled = track.scrollLeft <= 2;
    if (next) next.disabled = max <= 0 || track.scrollLeft >= max;
  }

  window.syncGalleries = function (root) {
    Array.prototype.forEach.call((root || document).querySelectorAll('.gal'), sync);
  };

  document.addEventListener(
    'scroll',
    function (event) {
      var target = event.target;
      if (target && target.classList && target.classList.contains('gal-track')) sync(target.closest('.gal'));
    },
    true,
  );

  var drag = null;
  document.addEventListener('pointerdown', function (event) {
    if (event.pointerType === 'touch' || event.button !== 0) return;
    var track = event.target.closest && event.target.closest('.gal-track');
    if (!track || event.target.closest('[data-gal-dir]')) return;
    drag = { track: track, x: event.clientX, left: track.scrollLeft, moved: 0 };
    track.classList.add(DRAG);
  });
  document.addEventListener('pointermove', function (event) {
    if (!drag) return;
    var dx = event.clientX - drag.x;
    drag.moved = Math.max(drag.moved, Math.abs(dx));
    drag.track.scrollLeft = drag.left - dx;
  });
  document.addEventListener('pointerup', function () {
    if (!drag) return;
    var track = drag.track;
    var moved = drag.moved;
    track.classList.remove(DRAG);
    if (moved > 6) {
      var step = stepOf(track) || track.clientWidth;
      track.scrollTo({ left: Math.round(track.scrollLeft / step) * step, behavior: 'smooth' });
      var swallow = function (event) {
        event.preventDefault();
        event.stopPropagation();
      };
      track.addEventListener('click', swallow, true);
      setTimeout(function () {
        track.removeEventListener('click', swallow, true);
      }, 320);
    }
    drag = null;
  });

  document.addEventListener(
    'wheel',
    function (event) {
      var track = event.target.closest && event.target.closest('.gal-track');
      if (!track || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      var max = track.scrollWidth - track.clientWidth - 2;
      if (max <= 0) return;
      if ((event.deltaY > 0 && track.scrollLeft >= max) || (event.deltaY < 0 && track.scrollLeft <= 0)) return;
      event.preventDefault();
      track.scrollLeft = track.scrollLeft + event.deltaY;
    },
    { passive: false },
  );

  var pending = 0;
  function refresh() {
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(function () {
      window.syncGalleries(document);
    });
  }
  document.addEventListener('DOMContentLoaded', function () {
    refresh();
    new MutationObserver(refresh).observe(document.body, { childList: true, subtree: true });
  });
})();

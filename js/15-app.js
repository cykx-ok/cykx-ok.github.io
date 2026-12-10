/* 说明：页面里的内联 onclick 依赖全局函数。
   这些都是经典脚本里的顶层 function 声明，本身已经是 window 上的属性，
   所以以前那一长串 window.xxx = xxx 已经删掉，不再维护两份清单。
   实验室（js/08-lab.js）是按需加载的，它的函数在脚本加载时自动成为全局。 */

/* ═══ Init ═══ */
window.addEventListener('beforeunload', function (e) {
  if (hasUnsavedWork()) {
    e.preventDefault();
    e.returnValue = '';
  }
});
window.addEventListener('keydown', handleGlobalKey);
document.addEventListener('compositionstart', function () {
  isComposing = true;
});
document.addEventListener('compositionend', function () {
  isComposing = false;
});
document.addEventListener('click', function (e) {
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
  updateSeriesSelect();
  renderTagBar();
  refreshHome();
  setTimeout(hintRefreshOnHome, 800);
  document.getElementById('cmd-input').addEventListener('input', function () {
    cmdFocus = 0;
    renderCmdResults();
  });
  setupDragDrop();
  // 版本检测
  checkVersion();
  refreshSyncHint();
});

/* 实验室脚本按需加载：不进首屏，第一次点进去才下载 */
var _labPromise = null;
function ensureLabModule() {
  if (window.__LAB_LOADED__) return Promise.resolve(true);
  if (_labPromise) return _labPromise;
  _labPromise = new Promise(function (resolve) {
    var s = document.createElement('script');
    s.src = 'js/08-lab.js';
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

// ═══ 版本检测 ═══
function checkVersion() {
  try {
    var savedVer = localStorage.getItem('app_version');
    if (savedVer && savedVer !== APP_VERSION) {
      // 版本不同，显示更新提示
      document.getElementById('update-bar').classList.add('show');
    }
    // 保存当前版本
    localStorage.setItem('app_version', APP_VERSION);
  } catch (e) {}
}
// ========== 缓存清理 & 强制刷新 ==========
function clearAppCache() {
  var cleared = [];

  // 1. 清除 localStorage 中的博客数据（保留用户偏好设置）
  try {
    // 备份当前深色模式状态
    var isDarkNow = isDark;

    // 清除主要数据存储
    localStorage.removeItem('devblog_v12');
    localStorage.removeItem('devblog_v11');
    localStorage.removeItem('devblog_v10');
    localStorage.removeItem('devblog_v9');
    localStorage.removeItem('devblog_v12_draft');

    cleared.push('localStorage 博客数据');
  } catch (e) {
    console.warn(e);
  }

  // 2. 清除 sessionStorage
  try {
    sessionStorage.clear();
    cleared.push('sessionStorage');
  } catch (e) {}

  // 3. 清除 IndexedDB（如果存在）
  if (window.indexedDB && window.indexedDB.databases) {
    try {
      // 尝试删除常见的数据库
      var dbNames = ['devblog', 'devblog_v12', 'posts-store', 'checkins-store'];
      dbNames.forEach(function (name) {
        try {
          window.indexedDB.deleteDatabase(name);
        } catch (e) {}
      });
      cleared.push('IndexedDB');
    } catch (e) {}
  }

  // 4. 清除 Service Worker 缓存（如果存在）
  if (navigator.serviceWorker && navigator.serviceWorker.controller) {
    if ('caches' in window) {
      caches
        .keys()
        .then(function (names) {
          names.forEach(function (name) {
            if (name.includes('devblog') || name.includes('blog')) {
              caches.delete(name);
            }
          });
        })
        .catch(function () {});
      cleared.push('Service Worker 缓存');
    }
  }

  toast('🗑️ 已清除: ' + cleared.join('、') + '\n页面将重新加载', 'ok', { duration: 3000 });

  // 延迟 1.5 秒后强制刷新页面
  setTimeout(function () {
    location.reload(true); // true = 强制从服务器重新加载
  }, 1500);
}

function forceRefresh() {
  // 强刷：加 URL 缓存破坏参数，确保 HTML/静态资源走服务器
  try {
    var u = new URL(location.href);
    u.searchParams.set('_t', Date.now());
    location.replace(u.toString());
  } catch (e) {
    location.reload();
  }
}

// 进入首页时高亮刷新按钮并提示
function hintRefreshOnHome() {
  var btn = document.getElementById('refresh-btn');
  if (!btn) return;
  btn.classList.add('hint');
  try {
    toast('🔄 点这里刷新 · 获取新版本 / 新文章 / 新评论', 'info', { duration: 2600 });
  } catch (e) {}
  // 10 秒后自动移除高亮，避免长期晃眼
  setTimeout(function () {
    if (btn) btn.classList.remove('hint');
  }, 10000);
}
function clearRefreshHint() {
  var btn = document.getElementById('refresh-btn');
  if (btn) btn.classList.remove('hint');
}

// 确保函数暴露在全局
window.clearAppCache = clearAppCache;
window.forceRefresh = forceRefresh;

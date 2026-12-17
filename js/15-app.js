/* 说明：页面里的内联 onclick 依赖全局函数。
   这些都是经典脚本里的顶层 function 声明，本身已经是 window 上的属性，
   所以以前那一长串 window.xxx = xxx 已经删掉，不再维护两份清单。
   实验室（js/lab.min.js）、编辑器（js/editor.min.js）与文章 Demo（js/demos.min.js）是按需加载的，加载后函数自动成为全局。 */

function setArticleMedia(button, playing) {
  var figure = button.closest('figure');
  var img = figure?.querySelector('img');
  if (!figure || !img) return;
  var play = button.dataset.mediaPlay;
  var poster = button.dataset.mediaPoster;
  var isVideo = /\.mp4(\?|$)/i.test(play || '');
  var video = figure.querySelector('video.block-video');
  if (isVideo) {
    if (playing) {
      if (!video) {
        video = document.createElement('video');
        video.className = 'block-video';
        video.muted = true;
        video.loop = true;
        video.autoplay = true;
        video.setAttribute('playsinline', '');
        video.setAttribute('muted', '');
        video.setAttribute('loop', '');
        video.poster = poster;
        video.src = play;
        video.setAttribute('aria-label', img.alt || '动图');
        video.addEventListener('click', function () {
          var btn = figure.querySelector('[data-media-play]');
          if (btn) btn.click();
        });
        img.hidden = true;
        img.after(video);
      } else {
        video.hidden = false;
        try { video.currentTime = 0; } catch (e) {}
        var p = video.play();
        if (p && p.catch) p.catch(function () {});
      }
    } else {
      if (video) {
        video.pause();
        video.remove();
      }
      img.hidden = false;
    }
  } else {
    img.src = playing ? play : poster;
    var link = img.closest('[data-image-zoom]');
    if (link) link.href = img.src;
  }
  button.setAttribute('aria-pressed', String(playing));
  button.textContent = playing ? (isVideo ? '停止动图' : '停止 GIF') : (isVideo ? '播放动图' : '播放 GIF');
}

function stopArticleMedia() {
  var active = document.querySelector('[data-media-play][aria-pressed="true"]');
  if (active) setArticleMedia(active, false);
}

window.addEventListener('pagehide', stopArticleMedia);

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
  var atStart = track.scrollLeft <= 2;
  var atEnd = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
  var state = [index, cards.length, atStart, atEnd].join(':');
  if (track.dataset.position === state) return;
  track.dataset.position = state;
  gal.querySelectorAll('.gal-jump button').forEach(function (button, position) {
    button.setAttribute('aria-pressed', String(position === index - 1));
  });
  gal.querySelectorAll('.gal-count').forEach(function (el) {
    el.textContent = index + '/' + cards.length;
    el.setAttribute('aria-live', 'polite');
  });
  var buttons = gal.querySelectorAll('[data-gal-dir]');
  if (buttons.length === 2) {
    buttons[0].disabled = atStart;
    buttons[1].disabled = atEnd;
  }
}
function initCarousels(root) {
  if (!root) return;
  root.querySelectorAll('.gal-track').forEach(function (track) {
    if (!track.parentElement.querySelector('.gal-jump')) {
      var jumps = document.createElement('div');
      jumps.className = 'gal-jump';
      track.querySelectorAll('.gal-card img').forEach(function (image, position) {
        var button = document.createElement('button');
        button.type = 'button';
        button.textContent = image.dataset.label || '图 ' + (position + 1);
        button.onclick = function () {
          track.scrollTo({ left: position * (track.querySelector('.gal-card').getBoundingClientRect().width + 12) });
        };
        jumps.appendChild(button);
      });
      track.before(jumps);
    }
    track.querySelectorAll('.gal-card img').forEach(function (image) {
      var mark = function () {
        var card = image.closest('.gal-card');
        if (!card || !image.naturalWidth) return;
        card.classList.toggle('portrait', image.naturalHeight > image.naturalWidth * 1.12);
        updateGalIndex(track);
      };
      if (image.complete && image.naturalWidth) mark();
      else image.addEventListener('load', mark, { once: true });
    });
    updateGalIndex(track);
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
  var tracked = e.target.closest('[data-track]');
  if (tracked) trackEvent(tracked.getAttribute('data-track'));
  else {
    var outLink = e.target.closest('a[href]');
    if (outLink && /^https?:\/\//.test(outLink.href) && /(^|\.)github\.com$/i.test(outLink.hostname)) {
      var path = outLink.pathname.length > 1 ? outLink.pathname : '';
      trackEvent('outbound/github' + path);
    }
  }
  var imageLink = e.target.closest('[data-image-zoom]');
  if (imageLink && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
    e.preventDefault();
    if (imageLink.hasAttribute('data-video-zoom')) {
      var mediaBtn = imageLink.closest('figure')?.querySelector('[data-media-play]');
      if (mediaBtn) {
        var wasPlaying = mediaBtn.getAttribute('aria-pressed') === 'true';
        stopArticleMedia();
        if (!wasPlaying) setArticleMedia(mediaBtn, true);
      }
      return;
    }
    var source = imageLink.href;
    stopArticleMedia();
    openLightbox(source, imageLink.querySelector('img').alt);
    return;
  }
  var commentsButton = e.target.closest('[data-post-comments]');
  if (commentsButton) {
    var commentsHost = commentsButton.parentElement;
    loadGiscus(commentsHost.id, 'posts/' + commentsButton.dataset.postComments + '/');
    commentsHost.focus({ preventScroll: true });
    return;
  }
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
    stopArticleMedia();
    if (!playing) setArticleMedia(mediaButton, true);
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
      setTimeout(function () { updateGalIndex(track); }, reducedMotion ? 0 : 260);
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

document.addEventListener('keydown', function (event) {
  var track = event.target.closest && event.target.closest('.gal-track');
  if (!track || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  var button = track.closest('.gal').querySelector('[data-gal-dir="' + (event.key === 'ArrowRight' ? '1' : '-1') + '"]');
  if (button && !button.disabled) button.click();
});

document.addEventListener('DOMContentLoaded', async function () {
  document.querySelectorAll('[data-media-play][hidden]').forEach(function (button) { button.hidden = false; });
  // Update kbd display for platform
  document.getElementById('cmd-kbd').textContent = MOD_KEY + 'K';
  document.getElementById('publish-kbd').textContent = MOD_KEY + '⏎';

  // 图标库不进 <head> 阻塞首屏：异步加载，到位后补渲染
  refreshIcons();
  ensureLib('lucide');

  initAnalytics();
  loadProjects();
  await Promise.all([loadImageManifest(), loadStorage()]);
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

/* 按需模块：实验室 / 编辑器 / 文章 Demo；首屏只加载 core.min.js */
var _labPromise = null;
var _editorPromise = null;
var _demosPromise = null;
function ensureLabModule() {
  if (window.__LAB_LOADED__) return Promise.resolve(true);
  if (_labPromise) return _labPromise;
  _labPromise = loadFeature('lab', 'js/lab.min.js?v=' + blogBuild, ['css/lab.min.css?v=' + blogBuild])
    .then(function () {
      window.__LAB_LOADED__ = true;
      return true;
    })
    .catch(function () {
      _labPromise = null;
      toast('实验室脚本加载失败，请刷新重试', 'err');
      return false;
    });
  return _labPromise;
}
function ensureEditorModule() {
  if (window.__EDITOR_LOADED__) return Promise.resolve(true);
  if (_editorPromise) return _editorPromise;
  _editorPromise = loadFeature('editor', 'js/editor.min.js?v=' + blogBuild, ['css/editor.min.css?v=' + blogBuild])
    .then(function () {
      window.__EDITOR_LOADED__ = true;
      return true;
    })
    .catch(function () {
      _editorPromise = null;
      toast('编辑器加载失败，请刷新重试', 'err');
      return false;
    });
  return _editorPromise;
}
function ensureDemosModule() {
  if (window.__DEMOS_LOADED__) return Promise.resolve(true);
  if (_demosPromise) return _demosPromise;
  _demosPromise = loadFeature('demos', 'js/demos.min.js?v=' + blogBuild, [])
    .then(function () {
      window.__DEMOS_LOADED__ = true;
      return true;
    })
    .catch(function () {
      _demosPromise = null;
      return false;
    });
  return _demosPromise;
}
function openEditPost(id) {
  ensureEditorModule().then(function (ok) {
    if (ok && typeof editPost === 'function') editPost(id);
  });
}
function removePost(id) {
  ensureEditorModule().then(function (ok) {
    if (ok && typeof delPost === 'function') delPost(id);
  });
}

var blogBuild = document.querySelector('meta[name="blog-build"]').content;
var lastUpdateCheck = 0;
var updatePending = false;
var checkingUpdates = false;

function watchForUpdates() {
  if (window.__PUBLIC_DATA__ || !/^https?:$/.test(location.protocol)) return;
  document.addEventListener('visibilitychange', checkForUpdates);
  window.addEventListener('online', checkForUpdates);
  window.addEventListener('pageshow', function (event) {
    if (event.persisted) checkForUpdates();
  });
  setInterval(checkForUpdates, 5 * 60 * 1000);
  setTimeout(checkForUpdates, 30000);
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

/* ═══ Site tools: responsive images / analytics / share / lazy feature assets ═══ */
if (!window.__IMG_VARIANTS__) window.__IMG_VARIANTS__ = {};
if (!window.__TAG_SLUGS__) window.__TAG_SLUGS__ = {};

var _imgManifestPromise = null;
function loadImageManifest() {
  if (_imgManifestPromise) return _imgManifestPromise;
  _imgManifestPromise = fetch('content/images.json', { cache: 'no-cache' })
    .then(function (r) {
      return r.ok ? r.json() : null;
    })
    .then(function (data) {
      if (data && data.images) window.__IMG_VARIANTS__ = data.images;
      return window.__IMG_VARIANTS__;
    })
    .catch(function () {
      return window.__IMG_VARIANTS__;
    });
  return _imgManifestPromise;
}

function escAttr(v) {
  return String(v == null ? '' : v)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function normalizeImgKey(src) {
  if (!src) return '';
  var s = String(src).split(/[?#]/)[0];
  if (/^(https?:)?\/\//i.test(s) || /^data:/i.test(s)) return '';
  if (s.charAt(0) !== '/') s = '/' + s.replace(/^\.\//, '');
  return s;
}

function imgEntry(src) {
  var key = normalizeImgKey(src);
  if (!key) return null;
  var map = window.__IMG_VARIANTS__ || {};
  return map[key] || null;
}

/* 生成 <picture>：WebP 响应式 srcset + 原图兜底；无变体时退化为普通 <img> */
function pictureHTML(src, alt, opts) {
  opts = opts || {};
  var entry = imgEntry(src);
  var sizes = opts.sizes || '(max-width: 820px) 100vw, 760px';
  var cls = opts.className ? ' class="' + escAttr(opts.className) + '"' : '';
  var extra = opts.attrs ? ' ' + opts.attrs : '';
  var loading = opts.priority ? ' fetchpriority="high"' : opts.eager ? '' : ' loading="lazy"';
  var decoding = opts.decoding === false ? '' : ' decoding="async"';
  var wAttr = '';
  var hAttr = '';
  if (opts.width) wAttr = ' width="' + escAttr(opts.width) + '"';
  if (opts.height) hAttr = ' height="' + escAttr(opts.height) + '"';
  var fallback = opts.full || src || '';
  if (entry && entry.variants && entry.variants.length) {
    if (!wAttr && entry.w) wAttr = ' width="' + escAttr(entry.w) + '"';
    if (!hAttr && entry.h) hAttr = ' height="' + escAttr(entry.h) + '"';
    var srcset = entry.variants
      .map(function (v) {
        return v.src + ' ' + v.w + 'w';
      })
      .join(', ');
    return (
      '<picture>' +
      '<source type="image/webp" srcset="' + escAttr(srcset) + '" sizes="' + escAttr(sizes) + '" />' +
      '<img src="' + escAttr(fallback) + '" alt="' + escAttr(alt == null ? '' : alt) + '"' + wAttr + hAttr + cls + extra + loading + decoding + ' />' +
      '</picture>'
    );
  }
  return '<img src="' + escAttr(fallback) + '" alt="' + escAttr(alt == null ? '' : alt) + '"' + wAttr + hAttr + cls + extra + loading + decoding + ' />';
}

function tagToSlug(tag) {
  var map = window.__TAG_SLUGS__ || {};
  return map[tag] || '';
}
function slugToTag(slug) {
  var map = window.__TAG_SLUGS__ || {};
  for (var k in map) if (map[k] === slug) return k;
  return '';
}
function tagPageURL(tag) {
  var slug = tagToSlug(tag);
  return slug ? '/tags/' + slug + '/' : '/#tags';
}

/* ── 隐私统计：GoatCounter（仅生产域名加载，本地/测试不发请求） ── */
var gcLoaded = false;
var gcQueue = [];
var gcLastPath = null;

function gcSend(payload) {
  if (gcLoaded && window.goatcounter && typeof window.goatcounter.count === 'function') {
    try {
      window.goatcounter.count(payload);
    } catch (e) {}
  } else {
    gcQueue.push(payload);
  }
}
function initAnalytics() {
  if (location.hostname !== 'cykx-ok.github.io' || window.__GC_INIT__) return;
  window.__GC_INIT__ = true;
  window.goatcounter = { no_onload: true };
  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://gc.zgo.at/count.js';
  s.setAttribute('data-goatcounter', 'https://cykx-ok.goatcounter.com/count');
  s.onload = function () {
    gcLoaded = true;
    var q = gcQueue.splice(0);
    q.forEach(function (payload) {
      try {
        window.goatcounter.count(payload);
      } catch (e) {}
    });
  };
  document.head.appendChild(s);
}
function trackPageview(force) {
  if (location.hostname !== 'cykx-ok.github.io') return;
  var path = location.pathname + location.search + location.hash;
  if (!force && path === gcLastPath) return;
  gcLastPath = path;
  gcSend({ path: path, title: document.title });
}
function trackEvent(name) {
  if (location.hostname !== 'cykx-ok.github.io' || !name) return;
  gcSend({ path: '/event/' + name, title: name, event: true });
}

/* ── 按需加载脚本 / 样式（实验室、功能图解、编辑器、文章 Demo） ── */
var _featureCache = {};
window.__loadedFeatures = window.__loadedFeatures || {};
function blogVersion() {
  var meta = document.querySelector('meta[name="blog-build"]');
  return meta ? meta.content : '';
}
function loadStyleOnce(href) {
  var clean = href.split('?')[0];
  if (document.querySelector('link[data-lazy-style="' + clean + '"]')) return Promise.resolve(true);
  return new Promise(function (resolve, reject) {
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.dataset.lazyStyle = clean;
    link.onload = function () {
      resolve(true);
    };
    link.onerror = function () {
      link.remove();
      reject(new Error('样式加载失败：' + href));
    };
    document.head.appendChild(link);
  });
}
function loadScriptOnce(src, key) {
  key = key || src.split('?')[0];
  if (window.__loadedFeatures[key]) return Promise.resolve(true);
  if (_featureCache[key]) return _featureCache[key];
  _featureCache[key] = new Promise(function (resolve, reject) {
    var s = document.createElement('script');
    s.src = src;
    s.async = false;
    s.dataset.feature = key;
    s.onload = function () {
      window.__loadedFeatures[key] = true;
      resolve(true);
    };
    s.onerror = function () {
      s.remove();
      _featureCache[key] = null;
      reject(new Error('脚本加载失败：' + src));
    };
    document.head.appendChild(s);
  });
  return _featureCache[key];
}
function loadFeature(key, scriptURL, styleURLs) {
  var tasks = [loadScriptOnce(scriptURL, key)];
  (styleURLs || []).forEach(function (href) {
    tasks.push(loadStyleOnce(href));
  });
  return Promise.all(tasks);
}

/* ── 复制与分享 ── */
function copyTextToClipboard(text, okMsg) {
  function done() {
    if (okMsg) toast(okMsg, 'ok');
  }
  function fallback() {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      done();
    } catch (e) {
      toast('复制失败，请手动复制', 'err');
    }
    document.body.removeChild(ta);
  }
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(done).catch(fallback);
  } else {
    fallback();
  }
}
function absolutePostURL(id) {
  var raw = typeof postUrl === 'function' ? postUrl(id) : '/posts/' + id + '/';
  try {
    return new URL(raw, location.href).href;
  } catch (e) {
    return 'https://cykx-ok.github.io/posts/' + id + '/';
  }
}
function postShareInfo(id) {
  var p = typeof posts !== 'undefined' ? posts.find(function (x) { return x.id === id; }) : null;
  return {
    post: p,
    url: absolutePostURL(id),
    title: p ? p.title : '菜鱼博客',
    text: p ? String(p.tldr || '').slice(0, 120) : ''
  };
}
function closeShareMenu() {
  var old = document.getElementById('share-menu');
  if (old) old.remove();
  document.querySelectorAll('.share-btn[aria-expanded="true"]').forEach(function (b) {
    b.setAttribute('aria-expanded', 'false');
  });
}
function toggleShareMenu(event, id, button) {
  if (event) {
    event.preventDefault();
    event.stopPropagation();
  }
  var existing = document.getElementById('share-menu');
  var wasFor = existing && existing.getAttribute('data-post') === String(id);
  closeShareMenu();
  if (wasFor) return;
  var anchor = button || (event && event.currentTarget);
  var html =
    '<div class="share-head"><span>分享这篇文章</span><button type="button" class="share-close" aria-label="关闭分享" onclick="closeShareMenu()">×</button></div>' +
    '<div class="share-list">' +
    '<button type="button" data-share="link" onclick="runShareAction(\'link\',' + id + ')"><i data-lucide="link" class="icon-sm"></i><span><b>复制链接</b><small>文章永久链接</small></span></button>' +
    '<button type="button" data-share="fragment" onclick="runShareAction(\'fragment\',' + id + ')"><i data-lucide="highlighter" class="icon-sm"></i><span><b>复制高亮文字链接</b><small>先在正文选中一段文字</small></span></button>' +
    '<button type="button" data-share="image" onclick="runShareAction(\'image\',' + id + ')"><i data-lucide="image" class="icon-sm"></i><span><b>复制分享图</b><small>OG 封面图</small></span></button>' +
    '<button type="button" data-share="weibo" onclick="runShareAction(\'weibo\',' + id + ')"><i data-lucide="send" class="icon-sm"></i><span><b>分享到微博</b><small>打开微博分享页</small></span></button>' +
    '<button type="button" data-share="x" onclick="runShareAction(\'x\',' + id + ')"><i data-lucide="at-sign" class="icon-sm"></i><span><b>分享到 X</b><small>打开 X 分享页</small></span></button>' +
    (navigator.share ? '<button type="button" data-share="native" onclick="runShareAction(\'native\',' + id + ')"><i data-lucide="share-2" class="icon-sm"></i><span><b>更多分享…</b><small>调用系统分享</small></span></button>' : '') +
    '</div>';
  var menu = document.createElement('div');
  menu.id = 'share-menu';
  menu.className = 'share-menu';
  menu.setAttribute('role', 'dialog');
  menu.setAttribute('aria-label', '分享文章');
  menu.setAttribute('data-post', String(id));
  menu.innerHTML = html;
  document.body.appendChild(menu);
  if (anchor && anchor.getBoundingClientRect) {
    var rect = anchor.getBoundingClientRect();
    var width = Math.min(264, window.innerWidth - 16);
    var left = Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8));
    var top = rect.bottom + 8;
    var bar = anchor.closest('.editor-bar');
    if (bar) top = bar.getBoundingClientRect().bottom + 8;
    menu.style.width = width + 'px';
    menu.style.left = left + 'px';
    menu.style.top = Math.min(top, window.innerHeight - 320) + 'px';
  }
  if (anchor) anchor.setAttribute('aria-expanded', 'true');
  if (typeof refreshIcons === 'function') refreshIcons();
}
function runShareAction(kind, id) {
  var info = postShareInfo(id);
  closeShareMenu();
  trackEvent('share/' + kind);
  if (kind === 'link') {
    copyTextToClipboard(info.url, '链接已复制');
  } else if (kind === 'fragment') {
    var sel = window.getSelection && window.getSelection();
    var text = sel && sel.rangeCount ? String(sel.toString() || '').replace(/\s+/g, ' ').trim() : '';
    var article = document.querySelector('#pdetail .mb');
    var inArticle = article && sel && sel.anchorNode && article.contains(sel.anchorNode);
    if (!text || !inArticle) {
      toast('先在正文里选中一段文字，再点「高亮文字链接」', 'info');
      return;
    }
    var frag = encodeURIComponent(text.slice(0, 60));
    copyTextToClipboard(info.url + '#:~:text=' + frag, '高亮链接已复制');
  } else if (kind === 'image') {
    var imageURL = location.origin + '/og/posts-' + id + '.png';
    var fallback = function () {
      copyTextToClipboard(imageURL, '分享图链接已复制');
    };
    if (navigator.clipboard && window.ClipboardItem) {
      fetch(imageURL)
        .then(function (r) {
          if (!r.ok) throw new Error('图片加载失败');
          return r.blob();
        })
        .then(function (blob) {
          return navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]).then(function () {
            toast('分享图已复制到剪贴板', 'ok');
          });
        })
        .catch(fallback);
    } else fallback();
  } else if (kind === 'weibo') {
    window.open('https://service.weibo.com/share/share.php?url=' + encodeURIComponent(info.url) + '&title=' + encodeURIComponent(info.title), '_blank', 'noopener');
  } else if (kind === 'x') {
    window.open('https://twitter.com/intent/tweet?url=' + encodeURIComponent(info.url) + '&text=' + encodeURIComponent(info.title + (info.text ? ' — ' + info.text : '')), '_blank', 'noopener');
  } else if (kind === 'native') {
    if (navigator.share) {
      navigator.share({ title: info.title, text: info.text, url: info.url }).catch(function () {});
    } else copyTextToClipboard(info.url, '链接已复制');
  }
}

document.addEventListener('click', function (event) {
  if (!event.target.closest('#share-menu') && !event.target.closest('.share-btn')) closeShareMenu();
});
document.addEventListener('keydown', function (event) {
  if (event.key === 'Escape') closeShareMenu();
});
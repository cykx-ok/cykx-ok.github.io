/* ═══ Post detail ═══ */
function openPost(id, restoring) {
  if (typeof closeShareMenu === 'function') closeShareMenu();
  var currentPg = document.querySelector('.pg.on').id.replace('pg-', '');
  var p = posts.find(function (x) {
    return x.id === id;
  });
  if (!p || (isVisitorMode && p.draft)) {
    toast('文章不存在', 'err');
    if (restoring) goNav('home', null, true);
    return;
  }
  if (isVisitorMode && !restoring) {
    if (currentPg !== 'post') {
      saveListState();
      history.pushState({ fromList: true }, '', postUrl(id));
    } else {
      history.replaceState(history.state, '', postUrl(id));
    }
  } else if (!isVisitorMode && currentPg !== 'post') {
    navStack.push(currentRoute());
  }
  document.title = p.title + ' · 菜鱼博客';
  var blocks = p.blocks || [];
  var toc = buildToc(blocks, p.id),
    html = renderBlocksHTML(blocks);
  var ser = p.series ? getSeries(p.series) : null;
  var detail =
    (p.cover?.startsWith('/assets/stories/') ? '<img class="story-opening" width="1200" height="400" src="' + esc(p.cover) + '" alt="">' : '') +
    '<h1 class="ft">' +
    articleMark(p.id) + escText(p.title) +
    '</h1>' +
    '<div class="fm"><span class="fm-dot" style="background:' +
    (p.color || '#ccc') +
    '"></span>' +
    '<span class="pdate">' +
    p.date +
    '</span>' +
    (p.draft ? '<span class="badge badge-draft">草稿</span>' : '') +
    (ser ? '<span class="badge badge-series">' + escText(ser.name) + '</span>' : '') +
    p.tags
      .map(function (t) {
        return '<a class="tag" href="' + tagPageURL(t) + '" onclick="event.preventDefault();filterTag(\'' + t + '\')">' + escText(t) + '</a>';
      })
      .join('') +
    '<span style="font-size:12px;color:var(--text4);display:inline-flex;align-items:center;gap:3px"><i data-lucide="clock" class="icon-sm"></i>' +
    readTimeFromBlocks(blocks) +
    '</span>' +
    '<span class="fm-r">' +
    (p.draft ? '' : bookmarkButton(p.id)) +
    (p.draft ? '' : '<button class="edit-btn share-btn" type="button" aria-haspopup="dialog" aria-expanded="false" onclick="toggleShareMenu(event,' + p.id + ',this)" aria-label="分享文章" data-tip="分享"><i data-lucide="share-2" class="icon-sm"></i></button>') +
    (p.draft ? '' : '<a class="edit-btn post-md-link" href="/posts/' + p.id + '.md" target="_blank" rel="noopener" aria-label="Markdown 原稿" data-tip="Markdown 原稿">MD</a>') +
    '<button class="edit-btn type-toggle" onclick="toggleReaderSize(this)" aria-label="放大正文字号" aria-pressed="' +
    document.body.classList.contains('large-type') + '">Aa</button>' +
    '<button class="edit-btn" onclick="toggleImmersive()" aria-label="沉浸阅读" data-tip="沉浸阅读"><i data-lucide="maximize-2" class="icon-sm">⛶</i></button>' +
    '<button class="edit-btn admin-only" onclick="openEditPost(' +
    p.id +
    ')" data-tip="编辑"><i data-lucide="edit-3" class="icon-sm"></i>编辑</button>' +
    '<button class="del admin-only" onclick="removePost(' +
    p.id +
    ')" data-tip="删除"><i data-lucide="trash-2" class="icon-sm"></i></button>' +
    '</span></div>';
  detail += postTldrHTML(p);
  if (toc) detail += toc.mobile + '<div class="post-layout"><div class="mb">' + html + '</div>' + toc.desktop + '</div>';
  else detail += '<div class="mb">' + html + '</div>';
  if (p.series) {
    var sib = posts
      .filter(function (x) {
        return x.series === p.series && !x.draft;
      })
      .sort(function (a, b) {
        return (a.seriesOrder || 0) - (b.seriesOrder || 0);
      });
    var idx = sib.findIndex(function (x) {
      return x.id === id;
    });
    var pv = idx > 0 ? sib[idx - 1] : null,
      nx = idx < sib.length - 1 ? sib[idx + 1] : null;
    if (pv || nx) {
      detail += '<div class="series-nav"><div class="snav-head"><span>系列 · ' + escText(ser.name) + '</span><b>' + (idx + 1) + ' / ' + sib.length + '</b></div><div class="snav-bar"><i style="width:' + Math.round(((idx + 1) / sib.length) * 100) + '%"></i></div>';
      if (pv)
        detail +=
          '<button class="snav-btn" onclick="openPost(' +
          pv.id +
          ')"><div class="snav-label">← 上一篇</div><div class="snav-title">' +
          escText(pv.title) +
          '</div></button>';
      else detail += '<span></span>';
      if (nx)
        detail +=
          '<button class="snav-btn right" onclick="openPost(' +
          nx.id +
          ')"><div class="snav-label">下一篇 →</div><div class="snav-title">' +
          escText(nx.title) +
          '</div></button>';
      detail += '</div>';
    }
  }
  // 添加表情反应区域（所有用户都可以使用）
  if (!p.draft) {
    var reactions = p.reactions || {};
    var myReaction = postReactions[p.id] || null;
    detail +=
      '<div class="post-reactions" data-pid="' +
      p.id +
      '"><span class="post-reactions-label">这篇文章对你有帮助吗？</span>' +
      POST_REACTION_EMOJIS.map(function (e) {
        var cnt = reactions[e] || 0;
        var isActive = myReaction === e;
        return (
          '<button class="post-reaction' +
          (isActive ? ' active' : '') +
          '" data-emoji="' +
          e +
          '" onclick="togglePostReaction(' +
          p.id +
          ",'" +
          e +
          '\')">' +
          e +
          '<span class="post-reaction-count"' +
          (cnt > 0 ? '' : ' style="display:none"') +
          '>' +
          cnt +
          '</span></button>'
        );
      }).join('') +
      '</div>';
  }
  // 添加评论区域
  if (GISCUS_CONFIG.enabled && !p.draft) {
    detail +=
      '<div class="comments-section"><div class="comments-title"><i data-lucide="message-circle"></i>评论</div><div class="giscus-container" id="giscus-container" tabindex="-1"><button type="button" class="comments-load" data-post-comments="' + p.id + '">加载 GitHub 评论</button></div></div>';
  }
  var vtCard = !restoring ? document.querySelector('#pg-home .pi[data-pid="' + id + '"] .pi-thumb img') : null;
  var useVT = !!(document.startViewTransition && typeof prefersReducedMotion === 'function' && !prefersReducedMotion() && vtCard && p.cover && p.cover.indexOf('/assets/stories/') === 0);
  function paintPost() {
    document.getElementById('pdetail').innerHTML = detail;
    var opening = document.querySelector('#pdetail .story-opening');
    if (useVT && opening) opening.style.viewTransitionName = 'post-cover';
    showPg('post');
    document.querySelectorAll('.nl button').forEach(function (b) {
      b.classList.remove('on');
      b.removeAttribute('aria-current');
    });
    updateProgress();
    refreshIcons();
    setupTocObserver();
    initCarousels(document.getElementById('pdetail'));
    enhanceArticle(document.querySelector('#pdetail .mb'), blocks);
    var demoHost = document.getElementById('pdetail');
    if (typeof hydratePostDemos === 'function') hydratePostDemos(demoHost);
    else if (
      blocks.some(function (b) { return b.type === 'demo'; }) &&
      typeof ensureDemosModule === 'function'
    ) {
      ensureDemosModule().then(function (ok) {
        if (ok && typeof hydratePostDemos === 'function' && demoHost.isConnected) hydratePostDemos(demoHost);
      });
    }
    if (typeof setPostSocialMeta === 'function') setPostSocialMeta(p);
    if (typeof scheduleCommentsAutoLoad === 'function') scheduleCommentsAutoLoad();
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (typeof trackPageview === 'function') trackPageview();
  }
  if (useVT) {
    vtCard.style.viewTransitionName = 'post-cover';
    var transition = document.startViewTransition(paintPost);
    transition.finished.finally(function () {
      vtCard.style.viewTransitionName = '';
      var opening = document.querySelector('#pdetail .story-opening');
      if (opening) opening.style.viewTransitionName = '';
    });
  } else {
    paintPost();
  }
}

function setPostSocialMeta(p) {
  var head = document.head;
  function setMeta(name, value) {
    var isProp = /^(og|article):/.test(name);
    var el = head.querySelector('meta[property="' + name + '"]') || head.querySelector('meta[name="' + name + '"]');
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute(isProp ? 'property' : 'name', name);
      head.appendChild(el);
    }
    el.setAttribute('content', value);
  }
  var url = absolutePostURL(p.id);
  var cover = location.origin + '/og/posts-' + p.id + '.png';
  var desc = String(p.tldr || excerptFromBlocks(p.blocks || [])).replace(/\s+/g, ' ').slice(0, 180);
  setMeta('og:type', 'article');
  setMeta('og:title', p.title + ' · 菜鱼博客');
  setMeta('og:description', desc);
  setMeta('og:url', url);
  setMeta('og:image', cover);
  setMeta('og:image:width', '1200');
  setMeta('og:image:height', '630');
  setMeta('og:image:alt', p.title + ' · 菜鱼博客');
  setMeta('twitter:card', 'summary_large_image');
  setMeta('twitter:title', p.title);
  setMeta('twitter:description', desc);
  setMeta('twitter:image', cover);
  setMeta('article:published_time', p.date);
  setMeta('article:modified_time', p.updatedAt || p.date);
  setMeta('article:author', '菜鱼（cykx）');
  var mdLink = document.getElementById('post-md-alternate');
  if (!mdLink) {
    mdLink = document.createElement('link');
    mdLink.id = 'post-md-alternate';
    mdLink.rel = 'alternate';
    mdLink.type = 'text/markdown';
    head.appendChild(mdLink);
  }
  mdLink.href = '/posts/' + p.id + '.md';
  mdLink.title = 'Markdown 原稿';
  head.querySelectorAll('meta[property="article:tag"]').forEach(function (m) {
    m.remove();
  });
  (p.tags || []).forEach(function (t) {
    var m = document.createElement('meta');
    m.setAttribute('property', 'article:tag');
    m.setAttribute('content', t);
    head.appendChild(m);
  });
}

function toggleReaderSize(button) {
  var largeType = document.body.classList.toggle('large-type');
  button.setAttribute('aria-pressed', largeType);
  savePrefs({ largeType: largeType });
  updateProgress();
}

async function enhanceArticle(article, blocks) {
  var libraries = libsForBlocks(blocks);
  var needsMath = libraries.includes('katex') && !window.katex;
  var diagramLibrary = libraries.includes('mermaid') ? ensureLib('mermaid') : null;
  if (needsMath && (await ensureLib('katex')) && article.isConnected) {
    article.innerHTML = renderBlocksHTML(blocks);
    initCarousels(article);
    setupTocObserver();
    refreshIcons();
  }
  var renderer = await diagramLibrary;
  if (!renderer || !article.isConnected) return;
  var diagrams = article.querySelectorAll('.mermaid:not([data-processed])');
  if (!diagrams.length) return;
  try {
    await renderer.run({ nodes: Array.from(diagrams) });
    updateProgress();
  } catch (error) {
    console.warn('流程图渲染失败', error);
  }
}

// 加载 Giscus 评论
window.addEventListener('message', function (event) {
  if (event.origin !== 'https://giscus.app' || !event.data?.giscus) return;
  var frame = document.querySelector('.giscus iframe');
  if (!frame || frame.contentWindow !== event.source || frame.dataset.themeReady) return;
  frame.dataset.themeReady = 'true';
  syncCommentTheme();
});
var commentsAutoObserver = null;
function scheduleCommentsAutoLoad() {
  if (commentsAutoObserver) commentsAutoObserver.disconnect();
  var btn = document.querySelector('[data-post-comments]');
  if (!btn || !('IntersectionObserver' in window)) return;
  commentsAutoObserver = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        commentsAutoObserver.disconnect();
        var host = btn.parentElement;
        loadGiscus(host.id, 'posts/' + btn.dataset.postComments + '/');
        host.focus({ preventScroll: true });
      });
    },
    { rootMargin: '420px 0px' }
  );
  commentsAutoObserver.observe(btn);
}
function loadGiscus(containerId, term) {
  var container = document.getElementById(containerId);
  if (!container || !GISCUS_CONFIG.enabled || !GISCUS_CONFIG.repo) return;
  document.querySelectorAll('#giscus-container, #ci-giscus').forEach(function (host) {
    host.replaceChildren();
  });
  var status = document.createElement('div');
  status.className = 'comment-status';
  status.setAttribute('role', 'status');
  status.textContent = '正在加载评论…';
  var mount = document.createElement('div');
  mount.className = 'giscus';
  container.append(status, mount);
  function unavailable() {
    if (!status.isConnected) return;
    status.textContent = '评论暂时无法加载。';
    var retry = document.createElement('button');
    retry.textContent = '重试';
    retry.onclick = function () { loadGiscus(containerId, term); };
    status.appendChild(retry);
  }
  var timeout = setTimeout(unavailable, 15000);
  var theme = GISCUS_CONFIG.theme;
  if (theme === 'preferred_color_scheme') {
    theme = isDark ? 'dark' : 'light';
  }
  var script = document.createElement('script');
  script.src = 'https://giscus.app/client.js';
  script.setAttribute('data-repo', GISCUS_CONFIG.repo);
  script.setAttribute('data-repo-id', GISCUS_CONFIG.repoId);
  script.setAttribute('data-category', GISCUS_CONFIG.category);
  script.setAttribute('data-category-id', GISCUS_CONFIG.categoryId);
  script.setAttribute('data-mapping', GISCUS_CONFIG.mapping);
  script.setAttribute('data-term', term);
  script.setAttribute('data-strict', '0');
  script.setAttribute('data-reactions-enabled', '1');
  script.setAttribute('data-emit-metadata', '0');
  script.setAttribute('data-input-position', 'top');
  script.setAttribute('data-theme', theme);
  script.setAttribute('data-lang', 'zh-CN');
  script.setAttribute('crossorigin', 'anonymous');
  script.async = true;
  script.onerror = function () {
    clearTimeout(timeout);
    unavailable();
  };
  script.onload = function () {
    var frame = mount.querySelector('iframe');
    if (!frame) return;
    frame.addEventListener('load', function () {
      clearTimeout(timeout);
      status.remove();
      syncCommentTheme();
    }, { once: true });
  };
  container.appendChild(script);
}

/* ═══ Post Reactions ═══ */
function togglePostReaction(id, emoji) {
  var p = posts.find(function (x) {
    return x.id === id;
  });
  if (!p) return;
  if (!p.reactions) p.reactions = {};
  var myReaction = postReactions[id];
  if (myReaction === emoji) {
    // 取消反应
    p.reactions[emoji] = (p.reactions[emoji] || 1) - 1;
    if (p.reactions[emoji] <= 0) delete p.reactions[emoji];
    delete postReactions[id];
  } else {
    // 切换反应
    if (myReaction) {
      p.reactions[myReaction] = (p.reactions[myReaction] || 1) - 1;
      if (p.reactions[myReaction] <= 0) delete p.reactions[myReaction];
    }
    p.reactions[emoji] = (p.reactions[emoji] || 0) + 1;
    postReactions[id] = emoji;
  }
  persist();
  savePrefs();
  updatePostReactionsUI(id);
}
function updatePostReactionsUI(id) {
  var p = posts.find(function (x) {
    return x.id === id;
  });
  if (!p) return;
  var wrap = document.querySelector('.post-reactions[data-pid="' + id + '"]');
  if (!wrap) return;
  var myReaction = postReactions[id] || null;
  var btns = wrap.querySelectorAll('.post-reaction');
  btns.forEach(function (b) {
    var emo = b.getAttribute('data-emoji');
    var cnt = (p.reactions && p.reactions[emo]) || 0;
    if (myReaction === emo) b.classList.add('active');
    else b.classList.remove('active');
    var c = b.querySelector('.post-reaction-count');
    if (c) {
      c.textContent = cnt;
      c.style.display = cnt > 0 ? '' : 'none';
    }
  });
}

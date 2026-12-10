/* ═══ Post detail ═══ */
async function openPost(id) {
  var currentPg = document.querySelector('.pg.on').id.replace('pg-', '');
  // 只有当当前不在文章页时，才将当前页面压入历史栈
  if (currentPg !== 'post') {
    navStack.push(currentPg);
  }
  var p = posts.find(function (x) {
    return x.id === id;
  });
  if (!p) {
    toast('文章不存在', 'err');
    return;
  }
  var blocks = p.blocks || [];
  // 公式 / 流程图按需加载后再渲染，避免依赖还在下载就渲染成源码
  await ensureLibsForBlocks(blocks);
  var toc = buildToc(blocks),
    html = renderBlocksHTML(blocks);
  var ser = p.series ? getSeries(p.series) : null;
  var detail =
    '<div class="ft">' +
    escText(p.title) +
    '</div>' +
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
        return '<span class="tag">' + escText(t) + '</span>';
      })
      .join('') +
    '<span style="font-size:12px;color:var(--text4);display:inline-flex;align-items:center;gap:3px"><i data-lucide="clock" class="icon-sm"></i>' +
    readTimeFromBlocks(blocks) +
    '</span>' +
    '<span class="fm-r">' +
    '<button class="edit-btn" onclick="toggleImmersive()" data-tip="沉浸阅读"><i data-lucide="maximize-2" class="icon-sm"></i></button>' +
    '<button class="edit-btn admin-only" onclick="editPost(' +
    p.id +
    ')" data-tip="编辑"><i data-lucide="edit-3" class="icon-sm"></i>编辑</button>' +
    '<button class="del admin-only" onclick="delPost(' +
    p.id +
    ')" data-tip="删除"><i data-lucide="trash-2" class="icon-sm"></i></button>' +
    '</span></div>';
  if (toc) detail += '<div class="post-layout"><div class="mb">' + html + '</div>' + toc + '</div>';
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
      detail += '<div class="series-nav">';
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
      '<div class="comments-section"><div class="comments-title"><i data-lucide="message-circle"></i>评论</div><div class="giscus-container" id="giscus-container"></div></div>';
  }
  document.getElementById('pdetail').innerHTML = detail;
  showPg('post');
  document.querySelectorAll('.nl button').forEach(function (b) {
    b.classList.remove('on');
  });
  updateProgress();
  refreshIcons();
  setupTocObserver();
  if (document.querySelector('#pdetail .mermaid')) {
    ensureLib('mermaid').then(function (m) {
      if (m) {
        try {
          m.run({ querySelector: '#pdetail .mermaid' });
        } catch (e) {}
      }
    });
  }
  // 加载 Giscus 评论
  if (GISCUS_CONFIG.enabled && !p.draft) {
    loadGiscus('giscus-container');
  }
  window.scrollTo({ top: 0, behavior: 'instant' });
}

// 加载 Giscus 评论
function loadGiscus(containerId) {
  var container = document.getElementById(containerId);
  if (!container || !GISCUS_CONFIG.repo) return;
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
  script.setAttribute('data-strict', '0');
  script.setAttribute('data-reactions-enabled', '1');
  script.setAttribute('data-emit-metadata', '0');
  script.setAttribute('data-input-position', 'top');
  script.setAttribute('data-theme', theme);
  script.setAttribute('data-lang', 'zh-CN');
  script.setAttribute('crossorigin', 'anonymous');
  script.async = true;
  container.innerHTML = '';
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

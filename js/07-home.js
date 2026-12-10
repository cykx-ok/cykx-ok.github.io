/* ═══ List / Home ═══ */
function renderTagBar() {
  var m = tagMap();
  var h = '<button class="tag' + (atag ? '' : ' sel') + '" onclick="filterTag(null)">全部</button>';
  Object.keys(m).forEach(function (t) {
    h +=
      '<button class="tag' +
      (atag === t ? ' sel' : '') +
      '" onclick="filterTag(\'' +
      t +
      '\')">' +
      escText(t) +
      ' · ' +
      m[t] +
      '</button>';
  });
  document.getElementById('tagbar').innerHTML = h;
}
function sortPosts(list) {
  var sv = document.getElementById('sort-sel').value,
    arr = list.slice();
  if (sv === 'date')
    arr.sort(function (a, b) {
      return b.date.localeCompare(a.date);
    });
  else if (sv === 'date-asc')
    arr.sort(function (a, b) {
      return a.date.localeCompare(b.date);
    });
  else if (sv === 'words')
    arr.sort(function (a, b) {
      return wcFromBlocks(b.blocks || []) - wcFromBlocks(a.blocks || []);
    });
  else if (sv === 'words-asc')
    arr.sort(function (a, b) {
      return wcFromBlocks(a.blocks || []) - wcFromBlocks(b.blocks || []);
    });
  arr.sort(function (a, b) {
    return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
  });
  return arr;
}
function renderHome(list, searchQ) {
  // 更新草稿按钮显示
  var drafts = posts.filter(function (p) {
    return p.draft;
  });
  var draftBtn = document.getElementById('draft-btn');
  var draftBadge = document.getElementById('draft-badge');
  if (draftBtn) {
    if (!isVisitorMode && drafts.length > 0) {
      draftBtn.style.display = 'flex';
      draftBadge.textContent = drafts.length;
      draftBadge.style.display = 'block';
    } else {
      draftBtn.style.display = 'none';
    }
  }
  // 渲染文章列表
  document.getElementById('sr-info').innerHTML = searchQ
    ? '<div class="sr-label">🔍 搜索"' + escText(searchQ) + '" · ' + list.length + ' 篇</div>'
    : '';
  var filtered = list.filter(function (p) {
    return !p.draft;
  });
  var sorted = sortPosts(filtered);
  if (!sorted.length) {
    document.getElementById('plist').innerHTML = '<div class="no-results">📭 没有文章</div>';
    return;
  }
  document.getElementById('plist').innerHTML = sorted
    .map(function (p) {
      var ser = p.series ? getSeries(p.series) : null;
      return (
        '<div class="pi" data-pid="' +
        p.id +
        '" onclick="openPost(' +
        p.id +
        ')">' +
        '<div class="pi-accent" style="background:' +
        (p.color || '#ccc') +
        '"></div>' +
        '<div class="pi-body">' +
        '<div class="pm">' +
        (p.pinned ? '<span class="pin-i"><i data-lucide="pin" class="icon-sm"></i></span>' : '') +
        '<span class="pdate">' +
        p.date +
        '</span>' +
        (ser ? '<span class="badge badge-series">' + escText(ser.name) + '</span>' : '') +
        p.tags
          .map(function (t) {
            return (
              '<button class="tag" onclick="event.stopPropagation();filterTag(\'' +
              t +
              '\')">' +
              escText(t) +
              '</button>'
            );
          })
          .join('') +
        '<span class="read-time"><i data-lucide="clock" class="icon-sm"></i>' +
        readTimeFromBlocks(p.blocks || []) +
        '</span></div>' +
        '<div class="pt">' +
        (searchQ ? highlightMatch(p.title, searchQ) : escText(p.title)) +
        '</div>' +
        '<div class="pe">' +
        (searchQ
          ? highlightMatch(excerptFromBlocks(p.blocks || []), searchQ)
          : escText(excerptFromBlocks(p.blocks || []))) +
        '</div>' +
        '</div>' +
        '<div class="pi-quick-actions">' +
        '<button class="pi-qa-btn ' +
        (p.pinned ? 'pinned' : '') +
        '" onclick="event.stopPropagation();togglePin(' +
        p.id +
        ')" data-tip="' +
        (p.pinned ? '取消置顶' : '置顶') +
        '"><i data-lucide="pin" class="icon-sm" style="width:12px;height:12px"></i></button>' +
        '<button class="pi-qa-btn" onclick="event.stopPropagation();editPost(' +
        p.id +
        ')" data-tip="编辑"><i data-lucide="edit-3" class="icon-sm" style="width:12px;height:12px"></i></button>' +
        '</div>' +
        '</div>'
      );
    })
    .join('');
  refreshIcons();
}
function openDraftModal() {
  var drafts = posts.filter(function (p) {
    return p.draft;
  });
  var list = document.getElementById('draft-list-modal');
  if (drafts.length === 0) {
    list.innerHTML =
      '<div style="color:var(--text4);text-align:center;padding:40px;font-size:14px">📭 暂无草稿</div>';
  } else {
    list.innerHTML =
      '<div class="draft-grid" style="padding:0">' +
      drafts
        .map(function (p) {
          return (
            '<div class="draft-item" onclick="closeDraftModal();editPost(' +
            p.id +
            ')">' +
            '<div class="draft-item-title">' +
            escText(p.title || '无标题') +
            '</div>' +
            '<div class="draft-item-date">' +
            p.date +
            ' · ' +
            wcFromBlocks(p.blocks || []) +
            '字</div>' +
            '<div class="draft-item-actions">' +
            '<button onclick="event.stopPropagation();closeDraftModal();editPost(' +
            p.id +
            ')">继续编辑</button>' +
            '<button class="delete" onclick="event.stopPropagation();delDraft(' +
            p.id +
            ');renderDraftModal();">删除</button>' +
            '</div></div>'
          );
        })
        .join('') +
      '</div>';
  }
  document.getElementById('draft-modal').style.display = 'flex';
  refreshIcons();
}
function closeDraftModal() {
  document.getElementById('draft-modal').style.display = 'none';
}
function renderDraftModal() {
  var drafts = posts.filter(function (p) {
    return p.draft;
  });
  var list = document.getElementById('draft-list-modal');
  if (drafts.length === 0) {
    closeDraftModal();
  } else {
    list.innerHTML =
      '<div class="draft-grid" style="padding:0">' +
      drafts
        .map(function (p) {
          return (
            '<div class="draft-item" onclick="closeDraftModal();editPost(' +
            p.id +
            ')">' +
            '<div class="draft-item-title">' +
            escText(p.title || '无标题') +
            '</div>' +
            '<div class="draft-item-date">' +
            p.date +
            ' · ' +
            wcFromBlocks(p.blocks || []) +
            '字</div>' +
            '<div class="draft-item-actions">' +
            '<button onclick="event.stopPropagation();closeDraftModal();editPost(' +
            p.id +
            ')">继续编辑</button>' +
            '<button class="delete" onclick="event.stopPropagation();delDraft(' +
            p.id +
            ');renderDraftModal();">删除</button>' +
            '</div></div>'
          );
        })
        .join('') +
      '</div>';
  }
  refreshHome();
}
function delDraft(id) {
  if (!confirm('确认删除此草稿？')) return;
  posts = posts.filter(function (p) {
    return p.id !== id;
  });
  persist();
  refreshHome();
  toast('草稿已删除', 'ok');
}
function togglePin(id) {
  var p = posts.find(function (x) {
    return x.id === id;
  });
  if (p) {
    p.pinned = !p.pinned;
    persist();
    refreshHome();
    toast(p.pinned ? '已置顶 📌' : '已取消置顶', 'ok');
  }
}

function renderTags() {
  var m = tagMap();
  var sorted = Object.entries(m).sort(function (a, b) {
    return b[1] - a[1];
  });
  document.getElementById('tags-grid').innerHTML = sorted
    .map(function (entry) {
      var tag = entry[0],
        count = entry[1];
      var ps = posts.filter(function (p) {
        return !p.draft && p.tags.indexOf(tag) > -1;
      });
      var displayPosts = ps.slice(0, 5);
      var hasMore = ps.length > 5;
      return (
        '<div class="tag-card" data-tag="' +
        esc(tag) +
        '" onclick="filterTag(this.dataset.tag)">' +
        '<div class="tag-card-header"><div class="tag-card-name">' +
        escText(tag) +
        '</div><div class="tag-card-count">' +
        count +
        ' 篇</div></div>' +
        '<div class="tag-card-posts">' +
        displayPosts
          .map(function (p) {
            return (
              '<div class="tag-card-post" onclick="event.stopPropagation();openPost(' +
              p.id +
              ')">' +
              escText(p.title) +
              '</div>'
            );
          })
          .join('') +
        (hasMore ? '<div class="tag-card-more">查看全部 ' + ps.length + ' 篇 →</div>' : '') +
        '</div></div>'
      );
    })
    .join('');
}
function renderSeries() {
  var html = '';
  seriesList.forEach(function (s) {
    var ps = posts
      .filter(function (p) {
        return !p.draft && p.series === s.id;
      })
      .sort(function (a, b) {
        return (a.seriesOrder || 0) - (b.seriesOrder || 0);
      });
    html +=
      '<div class="series-card">' +
      '<div class="sc-header"><div class="sc-title">' +
      escText(s.name) +
      '</div>' +
      '<button class="sc-manage-btn admin-only" onclick="openSeriesPostModal(\'' +
      s.id +
      '\')"><i data-lucide="settings-2" class="icon-sm"></i>管理</button></div>' +
      '<div class="sc-count">' +
      ps.length +
      ' 篇 · ' +
      escText(s.desc || '') +
      '</div><div>';
    ps.forEach(function (p, i) {
      html +=
        '<div class="sc-post" onclick="openPost(' +
        p.id +
        ')"><span class="sc-num">' +
        (i + 1).toString().padStart(2, '0') +
        '</span>' +
        escText(p.title) +
        '</div>';
    });
    html += '</div></div>';
  });
  document.getElementById('slist').innerHTML = html;
  refreshIcons();
}
function openSeriesPostModal(seriesId) {
  var s = seriesList.find(function (x) {
    return x.id === seriesId;
  });
  if (!s) return;
  document.getElementById('sp-modal-title').textContent = '管理：' + s.name;
  document.getElementById('sp-series-id').value = seriesId;
  renderSeriesPostList(seriesId);
  document.getElementById('series-post-modal').style.display = 'flex';
  refreshIcons();
}
function closeSeriesPostModal() {
  document.getElementById('series-post-modal').style.display = 'none';
}
function renderSeriesPostList(seriesId) {
  var inSeries = posts
    .filter(function (p) {
      return !p.draft && p.series === seriesId;
    })
    .sort(function (a, b) {
      return (a.seriesOrder || 0) - (b.seriesOrder || 0);
    });
  var available = posts.filter(function (p) {
    return !p.draft && p.series !== seriesId;
  });
  var html = '<div class="sp-section"><div class="sp-label">当前文章 (' + inSeries.length + ')</div>';
  if (inSeries.length === 0) {
    html += '<div class="sp-empty">暂无文章</div>';
  } else {
    html += '<div class="sp-list">';
    inSeries.forEach(function (p, i) {
      html +=
        '<div class="sp-item"><span class="sp-num">' +
        (i + 1) +
        '</span><span class="sp-title">' +
        escText(p.title) +
        '</span>' +
        '<button class="sp-remove" onclick="removeFromSeries(\'' +
        seriesId +
        "'," +
        p.id +
        ')">移除</button></div>';
    });
    html += '</div>';
  }
  html += '</div><div class="sp-section"><div class="sp-label">添加文章</div>';
  if (available.length === 0) {
    html += '<div class="sp-empty">没有可添加的文章</div>';
  } else {
    html += '<div class="sp-list sp-add-list">';
    available.forEach(function (p) {
      html +=
        '<div class="sp-item"><span class="sp-title">' +
        escText(p.title) +
        '</span>' +
        '<button class="sp-add" onclick="addToSeries(\'' +
        seriesId +
        "'," +
        p.id +
        ')">添加</button></div>';
    });
    html += '</div>';
  }
  html += '</div>';
  document.getElementById('sp-list').innerHTML = html;
}
function removeFromSeries(seriesId, postId) {
  var p = posts.find(function (x) {
    return x.id === postId;
  });
  if (p) {
    p.series = null;
    p.seriesOrder = 0;
    persist();
    renderSeriesPostList(seriesId);
    renderSeries();
    toast('已移除', 'ok');
  }
}
function addToSeries(seriesId, postId) {
  var p = posts.find(function (x) {
    return x.id === postId;
  });
  var inSeries = posts.filter(function (x) {
    return x.series === seriesId;
  });
  if (p) {
    p.series = seriesId;
    p.seriesOrder = inSeries.length;
    persist();
    renderSeriesPostList(seriesId);
    renderSeries();
    toast('已添加', 'ok');
  }
}
/* 实验室整页依赖一个 51KB 的模块（十来个 canvas 实验 + 小游戏），
   首屏不需要，第一次进来才下载，下载完再渲染列表。 */
function renderLab() {
  if (window.__LAB_LOADED__) {
    if (typeof stopLabEffect === 'function') stopLabEffect();
    renderLabShell();
    return;
  }
  var list = document.getElementById('lab-list');
  if (list && !list.children.length) {
    list.innerHTML = '<div style="padding:22px 12px;color:var(--text3);font-size:13px">实验室加载中…</div>';
  }
  ensureLabModule().then(function (ok) {
    if (ok && document.getElementById('pg-lab').classList.contains('on')) {
      renderLabShell();
      refreshIcons();
    }
  });
}
var COLORS = ['#6366f1', '#e74c3c', '#27ae60', '#e67e22', '#2980b9', '#8e44ad', '#16a085', '#d35400'];

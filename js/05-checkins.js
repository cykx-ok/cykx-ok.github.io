/* ═══ Checkins (加编辑功能) ═══ */
var typeMap = {
  travel: { label: '旅行', emoji: '🗺️', color: '#0891b2' },
  book: { label: '读书', emoji: '📖', color: '#8b5cf6' },
  mood: { label: '心情', emoji: '💭', color: '#f59e0b' },
};
function filterLife(type, btn) {
  lifeFilter = type;
  document.querySelectorAll('.lf-btn').forEach(function (b) {
    b.classList.remove('on');
  });
  btn.classList.add('on');
  renderCheckins();
}
function toggleCiForm() {
  var w = document.getElementById('ci-form-wrap');
  w.style.display = w.style.display === 'none' ? 'block' : 'none';
  if (w.style.display === 'block')
    setTimeout(function () {
      document.getElementById('cf-content').focus();
    }, 50);
  else resetCiForm();
}
function resetCiForm() {
  document.getElementById('cf-content').value = '';
  document.getElementById('cf-tags').value = '';
  document.getElementById('cf-type').value = 'travel';
  ciImg = '';
  document.getElementById('cf-img-preview').style.display = 'none';
  document.getElementById('cf-img-hint').style.display = '';
  ciEditId = null;
  document.getElementById('ci-submit-btn').innerHTML = '发布 ✓';
}
function pickMood(m, el) {
  selectedMood = m;
  document.querySelectorAll('.mood-opt').forEach(function (b) {
    b.classList.remove('sel');
  });
  el.classList.add('sel');
}
function submitCheckin() {
  if (isVisitorMode) {
    toast('访客模式下仅可评论与点赞', 'err');
    return;
  }
  var content = document.getElementById('cf-content').value.trim();
  if (!content) {
    toast('请输入内容', 'err');
    return;
  }
  var type = document.getElementById('cf-type').value;
  var tagsRaw = document.getElementById('cf-tags').value.trim();
  var tags = tagsRaw
    ? tagsRaw
        .split(/[,，]/)
        .map(function (t) {
          return t.trim();
        })
        .filter(Boolean)
    : [];

  if (ciEditId !== null) {
    var ci = checkins.find(function (c) {
      return c.id === ciEditId;
    });
    var gci = guestCheckins.find(function (c) {
      return c.id === ciEditId;
    });
    if (ci) {
      ci.content = content;
      ci.type = type;
      ci.tags = tags;
      ci.mood = selectedMood;
      if (ciImg) ci.img = ciImg;
      toast('打卡已更新', 'ok');
    } else if (gci) {
      gci.content = content;
      gci.type = type;
      gci.tags = tags;
      gci.mood = selectedMood;
      if (ciImg) gci.img = ciImg;
      toast('打卡已更新', 'ok');
      persistGuestCheckins();
    }
  } else {
    var newCi = {
      id: ncid++,
      date: today(),
      type: type,
      content: content,
      tags: tags,
      mood: selectedMood,
      img: ciImg,
      author: 'owner',
    };
    checkins.unshift(newCi);
    persist();
    toast('打卡成功 ✨', 'ok');
  }
  toggleCiForm();
  renderCheckins();
}
function editCheckin(id) {
  if (isVisitorMode) {
    toast('访客模式下无法编辑', 'err');
    return;
  }
  var c = checkins.find(function (x) {
    return x.id === id;
  });
  var gc = guestCheckins.find(function (x) {
    return x.id === id;
  });
  if (!c && !gc) return;
  var target = c || gc;
  ciEditId = id;
  document.getElementById('cf-content').value = target.content;
  document.getElementById('cf-tags').value = target.tags.join(', ');
  document.getElementById('cf-type').value = target.type;
  ciImg = target.img || '';
  if (target.img) {
    var p = document.getElementById('cf-img-preview');
    p.src = target.img;
    p.style.display = 'block';
    document.getElementById('cf-img-hint').style.display = 'none';
  }
  document.querySelectorAll('.mood-opt').forEach(function (b) {
    b.classList.remove('sel');
    if (b.textContent === target.mood) {
      b.classList.add('sel');
      selectedMood = target.mood;
    }
  });
  document.getElementById('ci-submit-btn').innerHTML = '保存 ✓';
  document.getElementById('ci-form-wrap').style.display = 'block';
  document.getElementById('cf-content').focus();
}
function deleteCheckin(id) {
  if (isVisitorMode) {
    toast('访客模式下无法删除', 'err');
    return;
  }
  var ci = checkins.find(function (c) {
    return c.id === id;
  });
  var gci = guestCheckins.find(function (c) {
    return c.id === id;
  });
  if (ci) {
    var backup = JSON.parse(JSON.stringify(ci));
    var idx = checkins.findIndex(function (c) {
      return c.id === id;
    });
    checkins = checkins.filter(function (c) {
      return c.id !== id;
    });
    renderCheckins();
    persist();
    toast('打卡已删除', null, {
      action: '撤销',
      duration: 5000,
      onAction: function () {
        checkins.splice(idx, 0, backup);
        renderCheckins();
        persist();
        toast('已撤销', 'ok');
      },
    });
  } else if (gci) {
    var idx = guestCheckins.findIndex(function (c) {
      return c.id === id;
    });
    guestCheckins = guestCheckins.filter(function (c) {
      return c.id !== id;
    });
    renderCheckins();
    persistGuestCheckins();
    toast('打卡已删除', 'ok');
  }
}
function renderCheckins() {
  // 合并博主和访客的打卡，按时间排序
  var allCheckins = checkins.concat(guestCheckins);
  var list = lifeFilter
    ? allCheckins.filter(function (c) {
        return c.type === lifeFilter;
      })
    : allCheckins;
  list.sort(function (a, b) {
    return new Date(b.date) - new Date(a.date);
  });

  if (!list.length) {
    document.getElementById('checkin-grid').innerHTML =
      '<div class="no-results">☁️ 还没有记录<br><span style="font-size:12px;color:var(--text4)">点击上方按钮分享你的生活</span></div>';
    return;
  }

  document.getElementById('checkin-grid').innerHTML = list
    .map(function (c) {
      var tm = typeMap[c.type] || typeMap.mood;
      var reactions = c.reactions || {};
      var myReaction = ciReactions[c.id] || null;
      var isOwner = c.author !== 'guest';
      var canEdit = !isVisitorMode || c.author === 'guest'; // 博主可编辑所有，访客只能编辑自己的
      var idStr = JSON.stringify(c.id); // 兼容字符串/数字 id

      return (
        '<div class="checkin-card type-' +
        c.type +
        (isOwner ? '' : ' is-guest') +
        '" data-cid="' +
        c.id +
        '">' +
        '<div class="cc-top"><span class="cc-emoji">' +
        tm.emoji +
        '</span>' +
        '<div class="cc-meta"><div class="cc-type" style="color:' +
        tm.color +
        '">' +
        tm.label +
        (isOwner ? '' : '<span class="guest-badge">访客</span>') +
        '</div>' +
        '<div class="cc-date">' +
        c.date +
        '</div></div>' +
        '<span class="cc-mood">' +
        c.mood +
        '</span></div>' +
        (canEdit
          ? '<div class="cc-actions">' +
            '<button class="cc-mini-btn" onclick="editCheckin(' +
            idStr +
            ')" data-tip="编辑"><i data-lucide="edit-3" class="icon-sm" style="width:12px;height:12px"></i></button>' +
            '<button class="cc-mini-btn del" onclick="deleteCheckin(' +
            idStr +
            ')" data-tip="删除"><i data-lucide="trash-2" class="icon-sm" style="width:12px;height:12px"></i></button>' +
            '</div>'
          : '') +
        (c.img
          ? '<img class="cc-img" src="' + c.img + '" onclick="openLightbox(this.src)" loading="lazy">'
          : '') +
        '<div class="cc-content">' +
        escText(c.content) +
        '</div>' +
        (c.tags.length
          ? '<div class="cc-tags">' +
            c.tags
              .map(function (t) {
                return (
                  '<span class="cc-tag" style="color:' +
                  tm.color +
                  ';border-color:' +
                  tm.color +
                  '40;background:' +
                  tm.color +
                  '14">#' +
                  escText(t) +
                  '</span>'
                );
              })
              .join('') +
            '</div>'
          : '') +
        '<div class="cc-reactions">' +
        CI_REACTION_EMOJIS.map(function (e) {
          var cnt = reactions[e] || 0;
          var isActive = myReaction === e;
          return (
            '<button class="cc-reaction' +
            (isActive ? ' active' : '') +
            '" onclick="toggleCiReaction(' +
            idStr +
            ",'" +
            e +
            '\')">' +
            e +
            (cnt > 0 ? '<span class="cc-reaction-count">' + cnt + '</span>' : '') +
            '</button>'
          );
        }).join('') +
        '<button class="cc-reaction" onclick="openCheckinDetail(' +
        idStr +
        ')" data-tip="查看评论"><i data-lucide="message-circle" class="icon-sm" style="width:12px;height:12px"></i></button>' +
        '</div>' +
        '</div>'
      );
    })
    .join('');
  refreshIcons();
}

/* ═══ Checkin Reactions & Comments ═══ */
function toggleCiReaction(id, emoji) {
  var ci = checkins.find(function (c) {
    return c.id === id;
  });
  var gci = guestCheckins.find(function (c) {
    return c.id === id;
  });
  var target = ci || gci;
  if (!target) return;
  if (!target.reactions) target.reactions = {};
  var myReaction = ciReactions[id];
  if (myReaction === emoji) {
    target.reactions[emoji] = (target.reactions[emoji] || 1) - 1;
    if (target.reactions[emoji] <= 0) delete target.reactions[emoji];
    delete ciReactions[id];
  } else {
    if (myReaction) {
      target.reactions[myReaction] = (target.reactions[myReaction] || 1) - 1;
      if (target.reactions[myReaction] <= 0) delete target.reactions[myReaction];
    }
    target.reactions[emoji] = (target.reactions[emoji] || 0) + 1;
    ciReactions[id] = emoji;
  }
  if (ci) persist();
  if (gci) persistGuestCheckins();
  savePrefs();
  // 局部更新：只重绘目标卡片的反应区，避免整列重排/Giscus 重载
  updateCiReactionsUI(id);
}
function updateCiReactionsUI(id) {
  var reactions = (function () {
    var x = checkins.find(function (c) {
      return c.id === id;
    });
    if (x) return x.reactions || {};
    var y = guestCheckins.find(function (c) {
      return c.id === id;
    });
    return y ? y.reactions || {} : {};
  })();
  var myReaction = ciReactions[id] || null;
  var idStr = JSON.stringify(id);
  // 更新列表页反应区
  document.querySelectorAll('.checkin-card[data-cid="' + id + '"] .cc-reactions').forEach(function (el) {
    el.innerHTML =
      CI_REACTION_EMOJIS.map(function (e) {
        var cnt = reactions[e] || 0;
        var isActive = myReaction === e;
        return (
          '<button class="cc-reaction' +
          (isActive ? ' active' : '') +
          '" onclick="toggleCiReaction(' +
          idStr +
          ",'" +
          e +
          '\')">' +
          e +
          (cnt > 0 ? '<span class="cc-reaction-count">' + cnt + '</span>' : '') +
          '</button>'
        );
      }).join('') +
      '<button class="cc-reaction" onclick="openCheckinDetail(' +
      idStr +
      ')" data-tip="查看评论"><i data-lucide="message-circle" class="icon-sm" style="width:12px;height:12px"></i></button>';
  });
  // 更新详情弹窗反应区（若打开）
  var detailBar = document.querySelector('#ci-detail-modal[style*="flex"] .ci-detail-reactions');
  if (detailBar) {
    detailBar.innerHTML = CI_REACTION_EMOJIS.map(function (e) {
      var cnt = reactions[e] || 0;
      var isActive = myReaction === e;
      return (
        '<button class="cc-reaction' +
        (isActive ? ' active' : '') +
        '" onclick="toggleCiReaction(' +
        idStr +
        ",'" +
        e +
        '\')">' +
        e +
        (cnt > 0 ? '<span class="cc-reaction-count">' + cnt + '</span>' : '') +
        '</button>'
      );
    }).join('');
  }
  refreshIcons();
}
function openCheckinDetail(id) {
  var ci = checkins.find(function (c) {
    return c.id === id;
  });
  var gci = guestCheckins.find(function (c) {
    return c.id === id;
  });
  var target = ci || gci;
  if (!target) return;
  var tm = typeMap[target.type] || typeMap.mood;
  var reactions = target.reactions || {};
  var myReaction = ciReactions[target.id] || null;
  var isOwner = target.author !== 'guest';
  var html =
    '<div class="ci-detail-content">' +
    '<div class="cc-top" style="margin-bottom:12px"><span class="cc-emoji">' +
    tm.emoji +
    '</span>' +
    '<div class="cc-meta"><div class="cc-type" style="color:' +
    tm.color +
    '">' +
    tm.label +
    (isOwner ? '' : ' · 访客') +
    '</div>' +
    '<div class="cc-date">' +
    target.date +
    '</div></div>' +
    '<span class="cc-mood">' +
    target.mood +
    '</span></div>' +
    (target.img
      ? '<img class="cc-img" src="' +
        target.img +
        '" onclick="openLightbox(this.src)" style="margin-bottom:12px">'
      : '') +
    '<div class="cc-content">' +
    escText(target.content) +
    '</div>' +
    (target.tags.length
      ? '<div class="cc-tags" style="margin-top:12px">' +
        target.tags
          .map(function (t) {
            return (
              '<span class="cc-tag" style="color:' +
              tm.color +
              ';border-color:' +
              tm.color +
              '40;background:' +
              tm.color +
              '14">#' +
              escText(t) +
              '</span>'
            );
          })
          .join('') +
        '</div>'
      : '') +
    '</div>' +
    '<div class="ci-detail-reactions">' +
    CI_REACTION_EMOJIS.map(function (e) {
      var cnt = reactions[e] || 0;
      var isActive = myReaction === e;
      return (
        '<button class="cc-reaction' +
        (isActive ? ' active' : '') +
        '" onclick="toggleCiReaction(' +
        JSON.stringify(target.id) +
        ",'" +
        e +
        '\')">' +
        e +
        '<span class="cc-reaction-count"' +
        (cnt > 0 ? '' : ' style="display:none"') +
        '>' +
        cnt +
        '</span></button>'
      );
    }).join('') +
    '</div>' +
    '<div class="ci-comments" id="ci-giscus"></div>';
  document.getElementById('ci-detail-body').innerHTML = html;
  document.getElementById('ci-detail-modal').style.display = 'flex';
  refreshIcons();
  // 加载 Giscus 评论
  loadCiGiscus(target.id);
}
function closeCheckinDetail() {
  document.getElementById('ci-detail-modal').style.display = 'none';
  document.getElementById('ci-giscus').innerHTML = '';
}
function loadCiGiscus(id) {
  if (!GISCUS_CONFIG.enabled) return;
  var container = document.getElementById('ci-giscus');
  var theme = isDark ? 'dark' : 'light';
  var script = document.createElement('script');
  script.src = 'https://giscus.app/client.js';
  script.setAttribute('data-repo', GISCUS_CONFIG.repo);
  script.setAttribute('data-repo-id', GISCUS_CONFIG.repoId);
  script.setAttribute('data-category', GISCUS_CONFIG.category);
  script.setAttribute('data-category-id', GISCUS_CONFIG.categoryId);
  script.setAttribute('data-mapping', 'specific');
  script.setAttribute('data-term', 'checkin-' + id);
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

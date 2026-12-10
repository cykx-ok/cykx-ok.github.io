/* ═══ BLOCK EDITOR ═══ */
var BLOCK_TYPES = [
  { group: '基础' },
  { type: 'p', label: '正文', desc: '普通段落', icon: 'text' },
  { type: 'h1', label: 'H1 大标题', desc: '最大标题', icon: 'heading-1' },
  { type: 'h2', label: 'H2 中标题', desc: '章节标题', icon: 'heading-2' },
  { type: 'h3', label: 'H3 小标题', desc: '小节标题', icon: 'heading-3' },
  { type: 'ul', label: '无序列表', desc: '• 要点', icon: 'list' },
  { type: 'ol', label: '有序列表', desc: '1. 步骤', icon: 'list-ordered' },
  { type: 'quote', label: '引用', desc: '块引用', icon: 'quote' },
  { type: 'hr', label: '分割线', desc: '———', icon: 'minus' },
  { group: '代码与公式' },
  { type: 'code', label: '代码块', desc: '语法高亮', icon: 'code-2' },
  { type: 'math', label: '数学公式', desc: 'LaTeX', icon: 'sigma' },
  { type: 'mermaid', label: '流程图', desc: 'Mermaid', icon: 'git-branch' },
  { group: '媒体' },
  { type: 'image', label: '图片', desc: '上传或粘贴', icon: 'image' },
  { type: 'table', label: '表格', desc: '可编辑', icon: 'table-2' },
];

function newBlock(type) {
  var id = uid();
  if (type === 'code') return { id: id, type: 'code', lang: 'python', content: '' };
  if (type === 'table')
    return {
      id: id,
      type: 'table',
      rows: [
        ['', '', ''],
        ['', '', ''],
        ['', '', ''],
      ],
    };
  if (type === 'image') return { id: id, type: 'image', src: '' };
  return { id: id, type: type, content: '' };
}

function pushHistory() {
  // simple state snapshot
  editorHistory = editorHistory.slice(0, historyCursor + 1);
  editorHistory.push(JSON.stringify(editorBlocks));
  if (editorHistory.length > 50) editorHistory.shift();
  historyCursor = editorHistory.length - 1;
}
function undoEditor() {
  if (historyCursor <= 0) return;
  historyCursor--;
  editorBlocks = JSON.parse(editorHistory[historyCursor]);
  renderBlocks();
}
function redoEditor() {
  if (historyCursor >= editorHistory.length - 1) return;
  historyCursor++;
  editorBlocks = JSON.parse(editorHistory[historyCursor]);
  renderBlocks();
}

function renderBlocks() {
  var area = document.getElementById('blocks-area');
  if (!editorBlocks.length) {
    editorBlocks = [newBlock('p')];
  }
  var olNum = 0;
  area.innerHTML = editorBlocks
    .map(function (b) {
      var num = '';
      if (b.type === 'ol') {
        olNum++;
        num = olNum;
      } else olNum = 0;
      return renderBlockHTML(b, num);
    })
    .join('');
  bindBlockEvents();
  // sortable
  if (window.Sortable) {
    if (area._sortable) area._sortable.destroy();
    area._sortable = Sortable.create(area, {
      animation: 180,
      handle: '.drag-handle',
      ghostClass: 'sortable-ghost',
      onEnd: function (e) {
        if (e.oldIndex === e.newIndex) return;
        var moved = editorBlocks.splice(e.oldIndex, 1)[0];
        editorBlocks.splice(e.newIndex, 0, moved);
        pushHistory();
        renderBlocks();
        updateWc();
      },
    });
  }
  refreshIcons();
  updateWc();
}
function renderBlockHTML(b, num) {
  var hasOwnDel = b.type === 'code' || b.type === 'table' || b.type === 'image' || b.type === 'hr';
  var delBtn = hasOwnDel
    ? ''
    : '<button class="bh-btn" onclick="deleteBlock(\'' +
      b.id +
      '\')" data-tip="删除"><i data-lucide="trash-2" class="icon-sm" style="width:12px;height:12px"></i></button>';
  var handle =
    '<div class="block-handle"><button class="bh-btn" onclick="addBlockAfter(\'' +
    b.id +
    '\',event)" data-tip="新增"><i data-lucide="plus" class="icon-sm" style="width:12px;height:12px"></i></button><button class="bh-btn drag-handle" data-tip="拖动" onmousedown="focusedBlockId=\'' +
    b.id +
    '\'"><i data-lucide="grip-vertical" class="icon-sm" style="width:12px;height:12px"></i></button>' +
    delBtn +
    '</div>';
  var inner = '';
  if (b.type === 'code') {
    inner =
      '<div class="block-header">' +
      '<select onchange="updateBlockField(\'' +
      b.id +
      "','lang',this.value)\">" +
      ['python', 'js', 'rust', 'cpp', 'bash', 'sql', 'plain']
        .map(function (l) {
          return '<option value="' + l + '"' + (b.lang === l ? ' selected' : '') + '>' + l + '</option>';
        })
        .join('') +
      '</select>' +
      '<button class="bh-btn" onclick="deleteBlock(\'' +
      b.id +
      '\')" data-tip="删除"><i data-lucide="trash-2" class="icon-sm" style="width:12px;height:12px"></i></button>' +
      '</div>' +
      '<div class="block-content" contenteditable="true" data-bid="' +
      b.id +
      '" data-placeholder="在此输入代码...">' +
      escText(b.content || '') +
      '</div>';
  } else if (b.type === 'table') {
    inner =
      '<div class="block-content">' +
      '<div class="tbl-toolbar">' +
      '<span style="color:var(--text4)">交互表格</span>' +
      '<button onclick="tblOp(\'' +
      b.id +
      "','addRow')\">+ 行</button>" +
      '<button onclick="tblOp(\'' +
      b.id +
      "','addCol')\">+ 列</button>" +
      '<button onclick="tblOp(\'' +
      b.id +
      "','delRow')\">− 行</button>" +
      '<button onclick="tblOp(\'' +
      b.id +
      "','delCol')\">− 列</button>" +
      '<button onclick="deleteBlock(\'' +
      b.id +
      '\')" style="margin-left:auto"><i data-lucide="trash-2" class="icon-sm" style="width:12px;height:12px"></i></button>' +
      '</div>' +
      '<table>' +
      (b.rows || [])
        .map(function (row, ri) {
          return (
            '<tr>' +
            row
              .map(function (cell, ci) {
                var tag = ri === 0 ? 'th' : 'td';
                return (
                  '<' +
                  tag +
                  '><div class="tbl-cell" contenteditable="true" data-bid="' +
                  b.id +
                  '" data-row="' +
                  ri +
                  '" data-col="' +
                  ci +
                  '" oninput="updateTblCell(this)">' +
                  escText(cell || '') +
                  '</div></' +
                  tag +
                  '>'
                );
              })
              .join('') +
            '</tr>'
          );
        })
        .join('') +
      '</table></div>';
  } else if (b.type === 'image') {
    inner =
      '<div class="block-content">' +
      (b.src
        ? '<img class="block-image" src="' + b.src + '" onclick="openLightbox(this.src)">'
        : '<div style="border:2px dashed var(--border);border-radius:12px;padding:32px;text-align:center;color:var(--text3);cursor:pointer" onclick="uploadBlockImage(\'' +
          b.id +
          '\')"><i data-lucide="upload-cloud"></i><div style="margin-top:8px;font-size:13px">点击上传图片</div></div>') +
      (b.src
        ? '<div style="text-align:center;margin-top:6px"><button class="bh-btn" onclick="deleteBlock(\'' +
          b.id +
          '\')" style="width:auto;padding:2px 10px"><i data-lucide="trash-2" class="icon-sm" style="width:12px;height:12px"></i> 移除</button></div>'
        : '') +
      '</div>';
  } else if (b.type === 'hr') {
    inner = '<div class="block-content"></div>';
  } else {
    var ph =
      {
        h1: '大标题',
        h2: '中标题',
        h3: '小标题',
        p: '输入正文，按 / 唤起菜单',
        quote: '引用内容',
        ul: '列表项',
        ol: '列表项',
        math: 'E = mc^2',
        mermaid: 'graph TD\n  A --> B',
      }[b.type] || '';
    var numAttr = num ? ' data-num="' + num + '"' : '';
    inner =
      '<div class="block-content" contenteditable="true" data-bid="' +
      b.id +
      '" data-placeholder="' +
      ph +
      '"' +
      numAttr +
      '>' +
      escText(b.content || '') +
      '</div>';
    if (b.type === 'math' && b.content) {
      try {
        inner +=
          '<div class="math-preview">' + katex.renderToString(b.content, { displayMode: true }) + '</div>';
      } catch (e) {}
    }
  }
  return '<div class="block type-' + b.type + '" data-bid="' + b.id + '">' + handle + inner + '</div>';
}
function bindBlockEvents() {
  document.querySelectorAll('.block-content[contenteditable=true]').forEach(function (el) {
    el.addEventListener('input', handleBlockInput);
    el.addEventListener('keydown', handleBlockKey);
    el.addEventListener('focus', function (e) {
      focusedBlockId = e.target.getAttribute('data-bid');
      var bl = e.target.closest('.block');
      document.querySelectorAll('.block.focused').forEach(function (x) {
        x.classList.remove('focused');
      });
      if (bl) bl.classList.add('focused');
    });
    el.addEventListener('blur', function () {
      setTimeout(function () {
        if (document.getElementById('slash-menu').classList.contains('on')) return;
        document.querySelectorAll('.block.focused').forEach(function (x) {
          x.classList.remove('focused');
        });
      }, 100);
    });
  });
}
function handleBlockInput(e) {
  var el = e.target;
  var bid = el.getAttribute('data-bid');
  var b = editorBlocks.find(function (x) {
    return x.id === bid;
  });
  if (!b) return;
  b.content = el.innerText;
  triggerAutosave();
  updateWc();
  // Slash menu trigger - only when block starts with / and nothing else yet
  var text = el.innerText;
  var menuOn = document.getElementById('slash-menu').classList.contains('on');
  if (!menuOn && text === '/') {
    slashForBlockId = bid;
    showSlashAt(el);
  } else if (menuOn && slashForBlockId === bid) {
    if (!text.startsWith('/') || text.indexOf('\n') > -1) {
      closeSlash();
    } else {
      slashFocus = 0;
      renderSlash(text.slice(1));
    }
  } else if (menuOn && slashForBlockId !== bid) {
    // typing in a different block, close menu
    closeSlash();
  }
  // Math preview update
  if (b.type === 'math') {
    var block = el.closest('.block');
    var pv = block.querySelector('.math-preview');
    try {
      var html = katex.renderToString(b.content || '', { displayMode: true });
      if (pv) pv.innerHTML = html;
      else {
        var d = document.createElement('div');
        d.className = 'math-preview';
        d.innerHTML = html;
        block.appendChild(d);
      }
    } catch (err) {}
  }
  if (window._historyTimer) clearTimeout(window._historyTimer);
  window._historyTimer = setTimeout(() => {
    pushHistory();
  }, 800);
}
function handleBlockKey(e) {
  if (isComposing || e.keyCode === 229) return;
  var el = e.target;
  var bid = el.getAttribute('data-bid');
  var b = editorBlocks.find(function (x) {
    return x.id === bid;
  });
  if (!b) return;
  // Undo / Redo (cross-platform)
  if (modMatch(e) && (e.key === 'z' || e.key === 'Z') && !e.shiftKey) {
    e.preventDefault();
    undoEditor();
    return;
  }
  if (modMatch(e) && ((e.key === 'z' && e.shiftKey) || e.key === 'y')) {
    e.preventDefault();
    redoEditor();
    return;
  }
  // Cmd+Enter: publish
  if (modMatch(e) && e.key === 'Enter') {
    e.preventDefault();
    openPreview();
    return;
  }
  // Slash menu navigation
  var menu = document.getElementById('slash-menu');
  if (menu.classList.contains('on')) {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeSlash();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      slashFocus = Math.min(slashFocus + 1, slashItems.length - 1);
      renderSlash(getSlashQuery());
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      slashFocus = Math.max(0, slashFocus - 1);
      renderSlash(getSlashQuery());
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      execSlash(slashFocus);
      return;
    }
  }
  // Enter: new block below
  if (
    e.key === 'Enter' &&
    !e.shiftKey &&
    b.type !== 'code' &&
    b.type !== 'table' &&
    b.type !== 'math' &&
    b.type !== 'mermaid'
  ) {
    e.preventDefault();
    var idx = editorBlocks.findIndex(function (x) {
      return x.id === bid;
    });
    var newType = 'p';
    // If current is empty list item, exit to paragraph
    if ((b.type === 'ul' || b.type === 'ol') && !b.content.trim()) {
      b.type = 'p';
      renderBlocks();
      focusBlock(bid, true);
      return;
    }
    if (b.type === 'ul' || b.type === 'ol') newType = b.type;
    var nb = newBlock(newType);
    editorBlocks.splice(idx + 1, 0, nb);
    pushHistory();
    renderBlocks();
    focusBlock(nb.id, false);
    return;
  }
  // Backspace at start of empty block: delete
  if (e.key === 'Backspace' && !b.content && editorBlocks.length > 1) {
    e.preventDefault();
    var idx = editorBlocks.findIndex(function (x) {
      return x.id === bid;
    });
    editorBlocks.splice(idx, 1);
    pushHistory();
    renderBlocks();
    var prevId = editorBlocks[Math.max(0, idx - 1)].id;
    focusBlock(prevId, true);
    return;
  }
}
function focusBlock(bid, atEnd) {
  setTimeout(function () {
    var el = document.querySelector('.block-content[data-bid="' + bid + '"]');
    if (!el || el.contentEditable !== 'true') return;
    el.focus();
    if (atEnd) {
      var range = document.createRange();
      var sel = window.getSelection();
      range.selectNodeContents(el);
      range.collapse(false);
      sel.removeAllRanges();
      sel.addRange(range);
    }
  }, 20);
}
function updateBlockField(bid, field, val) {
  var b = editorBlocks.find(function (x) {
    return x.id === bid;
  });
  if (b) {
    b[field] = val;
    triggerAutosave();
  }
}
function updateTblCell(el) {
  var bid = el.getAttribute('data-bid'),
    row = parseInt(el.getAttribute('data-row')),
    col = parseInt(el.getAttribute('data-col'));
  var b = editorBlocks.find(function (x) {
    return x.id === bid;
  });
  if (b && b.rows && b.rows[row]) {
    b.rows[row][col] = el.innerText;
    triggerAutosave();
  }
  pushHistory();
}
function tblOp(bid, op) {
  var b = editorBlocks.find(function (x) {
    return x.id === bid;
  });
  if (!b || !b.rows) return;
  if (op === 'addRow')
    b.rows.push(
      b.rows[0].map(function () {
        return '';
      })
    );
  else if (op === 'delRow') {
    if (b.rows.length > 1) b.rows.pop();
  } else if (op === 'addCol')
    b.rows.forEach(function (r) {
      r.push('');
    });
  else if (op === 'delCol') {
    if (b.rows[0].length > 1)
      b.rows.forEach(function (r) {
        r.pop();
      });
  }
  pushHistory();
  renderBlocks();
}
function addBlockAfter(bid, e) {
  if (e) e.stopPropagation();
  slashForBlockId = bid;
  var btn = e.target.closest('.bh-btn');
  showSlashAtBtn(btn);
}
function addBlockAtEnd() {
  var newB = newBlock('p');
  editorBlocks.push(newB);
  pushHistory();
  renderBlocks();
  focusBlock(newB.id);
}
function deleteBlock(bid) {
  if (editorBlocks.length <= 1) {
    toast('至少保留一个块', 'err');
    return;
  }
  var idx = editorBlocks.findIndex(function (x) {
    return x.id === bid;
  });
  editorBlocks.splice(idx, 1);
  pushHistory();
  renderBlocks();
}
async function uploadBlockImage(bid) {
  var input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.onchange = async function (e) {
    var f = e.target.files[0];
    await processImgFile(f, function (b64) {
      var b = editorBlocks.find(function (x) {
        return x.id === bid;
      });
      if (b) {
        b.src = b64;
        pushHistory();
        renderBlocks();
      }
      toast('图片已添加', 'ok');
    });
  };
  input.click();
}

function showSlashAt(el) {
  var rect = el.getBoundingClientRect();
  var menu = document.getElementById('slash-menu');
  menu.style.top = rect.bottom + window.scrollY + 4 + 'px';
  menu.style.left = rect.left + window.scrollX + 'px';
  slashFocus = 0;
  renderSlash('');
  menu.classList.add('on');
}
function showSlashAtBtn(btn) {
  var rect = btn.getBoundingClientRect();
  var menu = document.getElementById('slash-menu');
  menu.style.top = rect.bottom + window.scrollY + 4 + 'px';
  menu.style.left = rect.left + window.scrollX + 'px';
  slashFocus = 0;
  renderSlash('');
  menu.classList.add('on');
}
function getSlashQuery() {
  if (!slashForBlockId) return '';
  var b = editorBlocks.find(function (x) {
    return x.id === slashForBlockId;
  });
  if (!b || !b.content) return '';
  return b.content.startsWith('/') ? b.content.slice(1) : '';
}
function renderSlash(q) {
  q = (q || '').toLowerCase();
  slashItems = [];
  var html = '',
    group = '';
  BLOCK_TYPES.forEach(function (it) {
    if (it.group) {
      group = it.group;
      return;
    }
    if (q && it.label.toLowerCase().indexOf(q) === -1 && it.desc.toLowerCase().indexOf(q) === -1) return;
    if (group) {
      html += '<div class="bam-group">' + group + '</div>';
      group = '';
    }
    slashItems.push(it);
    var idx = slashItems.length - 1;
    html +=
      '<div class="bam-item' +
      (idx === slashFocus ? ' focus' : '') +
      '" onmousedown="event.preventDefault()" onclick="execSlash(' +
      idx +
      ')">' +
      '<div class="bam-icon"><i data-lucide="' +
      it.icon +
      '" class="icon-sm"></i></div>' +
      '<div class="bam-info"><div class="bam-label">' +
      escText(it.label) +
      '</div><div class="bam-desc">' +
      escText(it.desc) +
      '</div></div></div>';
  });
  if (!slashItems.length) html = '<div class="cmd-empty">未找到</div>';
  document.getElementById('slash-menu').innerHTML = html;
  refreshIcons();
}
function execSlash(idx) {
  var item = slashItems[idx];
  if (!item || !slashForBlockId) return;
  var b = editorBlocks.find(function (x) {
    return x.id === slashForBlockId;
  });
  if (!b) return;
  var newB = newBlock(item.type);
  // Inherit content if not slash-command
  if (b.content === '/' || b.content === '' || b.content.startsWith('/')) {
    // Replace current block
    newB.id = b.id;
    var i = editorBlocks.findIndex(function (x) {
      return x.id === b.id;
    });
    editorBlocks[i] = newB;
  } else {
    // Insert after
    var i2 = editorBlocks.findIndex(function (x) {
      return x.id === b.id;
    });
    editorBlocks.splice(i2 + 1, 0, newB);
  }
  closeSlash();
  pushHistory();
  renderBlocks();
  setTimeout(function () {
    focusBlock(newB.id, false);
    if (newB.type === 'image') uploadBlockImage(newB.id);
  }, 30);
}
function closeSlash() {
  document.getElementById('slash-menu').classList.remove('on');
  slashForBlockId = null;
}

function triggerAutosave() {
  clearTimeout(autosaveTimer);
  if (editId === null) {
    autosaveTimer = setTimeout(autosave, 2500);
    setAutosaveStatus('idle');
  }
}
function setAutosaveStatus(state) {
  var el = document.getElementById('autosave');
  el.className = 'autosave-indicator ' + state;
  var icons = { saving: 'loader-2', saved: 'check', idle: 'circle' };
  var texts = { saving: '保存中…', saved: '已保存', idle: '就绪' };
  el.innerHTML = '<i data-lucide="' + icons[state] + '" class="icon-sm"></i>' + texts[state];
  refreshIcons();
}
async function autosave() {
  if (editId !== null) return;
  var title = document.getElementById('etitle').value.trim();
  if (
    !title &&
    !editorBlocks.some(function (b) {
      return b.content || b.rows || b.src;
    })
  )
    return;
  setAutosaveStatus('saving');
  try {
    await window.storage.set(
      AUTOSAVE_KEY,
      JSON.stringify({
        title: title,
        blocks: editorBlocks,
        tags: document.getElementById('etags').value,
        ts: Date.now(),
      })
    );
    setAutosaveStatus('saved');
  } catch (e) {
    setAutosaveStatus('idle');
  }
}
async function checkAutosave() {
  try {
    var r = await window.storage.get(AUTOSAVE_KEY);
    if (r && r.value) {
      var d = JSON.parse(r.value);
      if (
        d.title ||
        (d.blocks &&
          d.blocks.length &&
          d.blocks.some(function (b) {
            return b.content || b.rows || b.src;
          }))
      ) {
        if (confirm('发现未完成草稿（' + new Date(d.ts).toLocaleString() + '），恢复？')) {
          document.getElementById('etitle').value = d.title || '';
          editorBlocks = d.blocks;
          renderBlocks();
          document.getElementById('etags').value = d.tags || '';
          toast('草稿已恢复', 'ok');
        } else {
          clearAutosave();
        }
      }
    }
  } catch (e) {}
}
async function clearAutosave() {
  try {
    await window.storage.delete(AUTOSAVE_KEY);
  } catch (e) {}
}
function updateWc() {
  document.getElementById('wc').textContent = wcFromBlocks(editorBlocks) + ' 字';
}

/* ═══ Publish flow ═══ */
async function openPreview() {
  var t = document.getElementById('etitle').value.trim();
  if (!t) {
    toast('请输入标题', 'err');
    return;
  }
  if (
    !editorBlocks.some(function (b) {
      return b.content || b.rows || b.src;
    })
  ) {
    toast('请输入内容', 'err');
    return;
  }
  await ensureLibsForBlocks(editorBlocks);
  document.getElementById('preview-content').innerHTML =
    '<div class="ft" style="font-size:28px;margin-bottom:16px">' +
    escText(t) +
    '</div>' +
    renderBlocksHTML(editorBlocks);
  document.getElementById('preview-modal').style.display = 'flex';
  if (document.querySelector('#preview-content .mermaid')) {
    ensureLib('mermaid').then(function (m) {
      if (m) {
        try {
          m.run({ querySelector: '#preview-content .mermaid' });
        } catch (e) {}
      }
    });
  }
  refreshIcons();
}
function closePreview() {
  document.getElementById('preview-modal').style.display = 'none';
}
function doPublish() {
  savePost(false);
}
function savePost(isDraft) {
  var t = document.getElementById('etitle').value.trim();
  if (!t) {
    toast('请输入标题', 'err');
    return;
  }
  if (
    !editorBlocks.some(function (b) {
      return b.content || b.rows || b.src;
    })
  ) {
    toast('请输入内容', 'err');
    return;
  }
  var tg = document.getElementById('etags').value.trim();
  var col = document.getElementById('ecolor').value,
    ser = document.getElementById('eseries').value;
  var tags = tg
    ? tg
        .split(/[,，]/)
        .map(function (x) {
          return x.trim();
        })
        .filter(Boolean)
    : ['未分类'];
  if (editId !== null) {
    var p = posts.find(function (x) {
      return x.id === editId;
    });
    p.title = t;
    p.blocks = JSON.parse(JSON.stringify(editorBlocks));
    p.tags = tags;
    p.draft = isDraft;
    p.color = col;
    p.series = ser || null;
    editId = null;
  } else {
    var ord = ser
      ? posts.filter(function (x) {
          return x.series === ser;
        }).length + 1
      : 0;
    posts.unshift({
      id: nid++,
      date: today(),
      tags: tags,
      draft: isDraft,
      color: col,
      series: ser || null,
      seriesOrder: ord,
      pinned: false,
      title: t,
      blocks: JSON.parse(JSON.stringify(editorBlocks)),
    });
  }
  persist();
  clearAutosave();
  // 发布后完全清空编辑器状态（标题等也要清，否则离开时会被当成"未保存内容"）
  document.getElementById('etitle').value = '';
  document.getElementById('etags').value = '';
  document.getElementById('ecolor').value = '#6366f1';
  editorBlocks = [newBlock('p')];
  editorHistory = [];
  historyCursor = -1;
  toast(isDraft ? '已存为草稿' : '发布成功 🎉', 'ok');
  goNav('home');
}

function editPost(id) {
  var p = posts.find(function (x) {
    return x.id === id;
  });
  editId = id;
  document.getElementById('etitle').value = p.title;
  document.getElementById('etags').value = p.tags.join(', ');
  document.getElementById('ecolor').value = p.color || '#6366f1';
  document.getElementById('eseries').value = p.series || '';
  editorBlocks = JSON.parse(JSON.stringify(p.blocks || [newBlock('p')]));
  // Ensure IDs
  editorBlocks.forEach(function (b) {
    if (!b.id) b.id = uid();
  });
  editorHistory = [];
  historyCursor = -1;
  pushHistory();
  document.getElementById('write-title').textContent = '编辑文章';
  document.getElementById('write-sub').textContent = '正在编辑：' + p.title;
  renderBlocks();
  setAutosaveStatus('saved');
  showPg('write');
  document.querySelectorAll('.nl button').forEach(function (b) {
    b.classList.remove('on');
  });
}
function delPost(id) {
  if (!confirm('确认删除？')) return;
  var p = posts.find(function (x) {
    return x.id === id;
  });
  var idx = posts.findIndex(function (x) {
    return x.id === id;
  });
  var backup = JSON.parse(JSON.stringify(p));
  posts = posts.filter(function (x) {
    return x.id !== id;
  });
  persist();
  goBack();
  toast('文章已删除', null, {
    action: '撤销',
    duration: 5000,
    onAction: function () {
      posts.splice(idx, 0, backup);
      persist();
      refreshHome();
      toast('已撤销', 'ok');
    },
  });
}
function cancelWrite() {
  if (hasUnsavedWork() && !confirm('放弃当前内容？')) return;
  editId = null;
  editorBlocks = [newBlock('p')];
  editorHistory = [];
  historyCursor = -1;
  clearAutosave();
  goNav('home');
}

/* ═══ Series ═══ */
function openSeriesModal() {
  renderSeriesMgrList();
  document.getElementById('series-modal').style.display = 'flex';
  // 绑定添加按钮事件
  var addBtn = document.getElementById('add-series-btn');
  if (addBtn) {
    addBtn.onclick = function (e) {
      e.stopPropagation();
      addSeries();
    };
  }
  refreshIcons();
}
function closeSeriesModal() {
  document.getElementById('series-modal').style.display = 'none';
  updateSeriesSelect();
}
function renderSeriesMgrList() {
  var list = document.getElementById('series-mgr-list');
  if (!seriesList.length) {
    list.innerHTML =
      '<div style="color:var(--text4);text-align:center;padding:20px;font-size:13px">✨ 下方创建第一个系列</div>';
    return;
  }
  list.innerHTML = seriesList
    .map(function (s) {
      var count = posts.filter(function (p) {
        return p.series === s.id;
      }).length;
      return (
        '<div class="series-mgr-item">' +
        '<input value="' +
        esc(s.name) +
        '" oninput="updateSeriesField(\'' +
        s.id +
        '\',\'name\',this.value)" placeholder="名称">' +
        '<input value="' +
        esc(s.desc || '') +
        '" oninput="updateSeriesField(\'' +
        s.id +
        '\',\'desc\',this.value)" placeholder="简介">' +
        '<span style="font-size:11px;color:var(--text4);font-family:var(--mono)">' +
        count +
        '篇</span>' +
        '<button class="sm-del" onclick="deleteSeries(\'' +
        s.id +
        '\')">删除</button>' +
        '</div>'
      );
    })
    .join('');
}
function updateSeriesField(id, field, val) {
  var s = seriesList.find(function (x) {
    return x.id === id;
  });
  if (s) {
    s[field] = val;
    persist();
  }
}
function addSeries(e) {
  if (e) e.stopPropagation();
  var nameEl = document.getElementById('new-series-name');
  var descEl = document.getElementById('new-series-desc');
  var name = nameEl ? nameEl.value.trim() : '';
  var desc = descEl ? descEl.value.trim() : '';
  if (!name) {
    toast('请输入系列名称', 'err');
    if (nameEl) nameEl.focus();
    return;
  }
  seriesList.push({ id: 's' + Date.now(), name: name, desc: desc });
  if (nameEl) nameEl.value = '';
  if (descEl) descEl.value = '';
  renderSeriesMgrList();
  persist();
  updateSeriesSelect();
  renderSeries();
  toast('系列已添加', 'ok');
}
function deleteSeries(id) {
  var count = posts.filter(function (p) {
    return p.series === id;
  }).length;
  if (count > 0 && !confirm('该系列下还有 ' + count + ' 篇文章，确认删除？')) return;
  if (count === 0 && !confirm('确认删除？')) return;
  posts.forEach(function (p) {
    if (p.series === id) {
      p.series = null;
      p.seriesOrder = 0;
    }
  });
  seriesList = seriesList.filter(function (s) {
    return s.id !== id;
  });
  renderSeriesMgrList();
  persist();
  updateSeriesSelect();
}
function updateSeriesSelect() {
  var sel = document.getElementById('eseries'),
    cur = sel.value;
  sel.innerHTML =
    '<option value="">无系列</option>' +
    seriesList
      .map(function (s) {
        return '<option value="' + s.id + '">' + escText(s.name) + '</option>';
      })
      .join('');
  sel.value = cur;
}

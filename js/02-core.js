
var posts = [],
  checkins = [],
  seriesList = [],
  nid = 10,
  ncid = 10;
var atag = null,
  editId = null,
  isDark = document.documentElement.classList.contains('dark');
var selectedMood = '😊',
  lifeFilter = null;
var ciImg = '',
  ciEditId = null;
var autosaveTimer = null,
  tocObserver = null;
var cmdFocus = 0,
  cmdResults = [],
  recentCmds = [];
var lastBackPress = 0; // 记录上次按返回的时间
var slashFocus = 0,
  slashItems = [];
var isComposing = false;
var isVisitorMode = true; // 默认访客模式
var OWNER_PASSWORD = 'cycyc2025'; // 博主密码，可修改
var guestCheckins = []; // 访客打卡数据
var CI_REACTION_EMOJIS = ['👍', '❤️', '😄', '😮', '😢']; // 生活区表情
var POST_REACTION_EMOJIS = ['👍', '❤️', '🔥', '💡', '❓']; // 文章表情
var ciReactions = {}; // 存储用户对每个打卡的反应状态
var postReactions = {}; // 存储用户对每篇文章的反应状态
var editorBlocks = [],
  focusedBlockId = null;
var editorHistory = [],
  historyCursor = -1;
var slashForBlockId = null;
var deletedCache = null;

// ═══ Giscus 评论配置 ═══
var GISCUS_CONFIG = {
  enabled: true,
  repo: 'cykx-ok/cykx-ok.github.io',
  repoId: 'R_kgDOSKgo-A',
  category: 'Announcements',
  categoryId: 'DIC_kwDOSKgo-M4C7kd-',
  mapping: 'specific',
  theme: 'preferred_color_scheme',
};
var navStack = []; // 导航历史栈

/* ═══ Utils ═══ */
function esc(s) {
  return (s + '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/`/g, '&#96;')
    .replace(/\//g, '&#47;');
}
function escText(s) {
  return (s + '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function today() {
  var d = new Date();
  return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
}
function wcFromBlocks(blocks) {
  return blocks.reduce(function (a, b) {
    return a + ((b.content || '') + (b.rows ? b.rows.flat().join('') : '')).replace(/\s+/g, '').length;
  }, 0);
}
function readTimeFromBlocks(blocks) {
  var w = wcFromBlocks(blocks);
  return Math.max(1, Math.round(w / 300)) + ' min';
}
function excerptFromBlocks(blocks) {
  for (var i = 0; i < blocks.length; i++) {
    if (blocks[i].type === 'p' || blocks[i].type === 'quote') {
      var c = blocks[i].content.replace(/\s+/g, ' ').trim();
      if (c.length > 10) return c.length > 92 ? c.slice(0, 92) + '…' : c;
    }
  }
  return ((blocks[0] && blocks[0].content) || '...').slice(0, 92) + '…';
}
function bytesStr(n) {
  return n < 1024 ? n + 'B' : n < 1048576 ? (n / 1024).toFixed(1) + 'KB' : (n / 1048576).toFixed(1) + 'MB';
}
function tagMap() {
  var m = {};
  posts.forEach(function (p) {
    if (!p.draft)
      p.tags.forEach(function (t) {
        m[t] = (m[t] || 0) + 1;
      });
  });
  return m;
}
function getSeries(id) {
  return seriesList.find(function (s) {
    return s.id === id;
  });
}
function refreshIcons() {
  if (window.lucide)
    try {
      lucide.createIcons();
    } catch (e) {}
}
function highlightMatch(text, q) {
  if (!q) return escText(text);
  var re = new RegExp('(' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi');
  return escText(text).replace(re, '<mark>$1</mark>');
}
function uid() {
  return 'b' + Date.now() + Math.random().toString(36).slice(2, 6);
}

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

/* ═══ Toasts (stackable + undo) ═══ */
function toast(msg, kind, opts) {
  opts = opts || {};
  var stack = document.getElementById('toast-stack');
  var t = document.createElement('div');
  t.className = 'toast';
  var icon =
    kind === 'ok'
      ? '<i data-lucide="check-circle-2" class="icon-sm"></i>'
      : kind === 'err'
        ? '<i data-lucide="alert-circle" class="icon-sm"></i>'
        : '';
  t.innerHTML =
    icon +
    '<span>' +
    escText(msg) +
    '</span>' +
    (opts.action ? '<span class="toast-btn">' + opts.action + '</span>' : '');
  if (kind) t.classList.add(kind);
  stack.appendChild(t);
  refreshIcons();
  requestAnimationFrame(function () {
    t.classList.add('on');
  });
  var dur = opts.duration || 2800;
  var timer = setTimeout(function () {
    t.classList.remove('on');
    setTimeout(function () {
      t.remove();
    }, 300);
  }, dur);
  if (opts.action && opts.onAction) {
    t.querySelector('.toast-btn').onclick = function () {
      clearTimeout(timer);
      opts.onAction();
      t.classList.remove('on');
      setTimeout(function () {
        t.remove();
      }, 300);
    };
  }
  return t;
}

/* ═══ Image compression ═══ */
function compressImg(file, maxDim, quality) {
  return new Promise(function (res, rej) {
    var isPng = file.type === 'image/png';
    var fr = new FileReader();
    fr.onload = function (e) {
      var img = new Image();
      img.onload = function () {
        var w = img.width,
          h = img.height;
        if (w > maxDim || h > maxDim) {
          var r = maxDim / Math.max(w, h);
          w = Math.round(w * r);
          h = Math.round(h * r);
        }
        var cv = document.createElement('canvas');
        cv.width = w;
        cv.height = h;
        var ctx = cv.getContext('2d');
        if (!isPng) {
          ctx.fillStyle = '#fff';
          ctx.fillRect(0, 0, w, h);
        }
        ctx.drawImage(img, 0, 0, w, h);
        try {
          res(cv.toDataURL(isPng ? 'image/png' : 'image/jpeg', isPng ? undefined : quality));
        } catch (err) {
          rej(err);
        }
      };
      img.onerror = rej;
      img.src = e.target.result;
    };
    fr.onerror = rej;
    fr.readAsDataURL(file);
  });
}

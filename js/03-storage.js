/* ═══ 内容来源与本地工作副本 ═══
   内容以仓库里的 content/site.json 为准（版本可控、可备份、访客看到的就是仓库里的）。
   博主登录后，浏览器里的 localStorage 作为「工作副本」：改完可以一键同步回仓库。
   访客不再往 localStorage 写文章，点赞/评论等个人状态仍在 prefs 里。 */

var CONTENT_URL = 'content/site.json';
var STORAGE_KEY = 'devblog_workcopy_v1'; // 博主工作副本
var LEGACY_KEYS = ['devblog_v12', 'devblog_v11', 'devblog_v10', 'devblog_v9'];
var AUTOSAVE_KEY = 'devblog_v12_draft';
var PREFS_KEY = 'devblog_v12_prefs';

var usingLocalCopy = false; // 当前展示的是本地工作副本
var repoContent = null; // 仓库内容原始对象 {updatedAt, posts, ...}
var repoContentError = null;

/* ── 旧版文章的 body(markdown) → blocks 迁移 ── */
function migrateOldPost(p) {
  if (p.blocks) return p;
  if (!p.body) return Object.assign({}, p, { blocks: [newBlock('p')] });
  var blocks = [],
    src = p.body + '',
    lines = src.split('\n'),
    i = 0;
  while (i < lines.length) {
    var line = lines[i];
    if (line.startsWith('```')) {
      var lang = line.slice(3).trim(),
        code = [];
      i++;
      while (i < lines.length && !lines[i].startsWith('```')) {
        code.push(lines[i]);
        i++;
      }
      i++;
      if (lang === 'mermaid') blocks.push({ id: uid(), type: 'mermaid', content: code.join('\n') });
      else blocks.push({ id: uid(), type: 'code', lang: lang || 'plain', content: code.join('\n') });
      continue;
    }
    if (line.startsWith(':::table')) {
      var rows = [];
      i++;
      while (i < lines.length && !lines[i].startsWith(':::')) {
        rows.push(
          lines[i].split('|').map(function (c) {
            return c.trim();
          })
        );
        i++;
      }
      i++;
      blocks.push({ id: uid(), type: 'table', rows: rows });
      continue;
    }
    if (line.startsWith('### ')) {
      blocks.push({ id: uid(), type: 'h3', content: line.slice(4) });
      i++;
      continue;
    }
    if (line.startsWith('## ')) {
      blocks.push({ id: uid(), type: 'h2', content: line.slice(3) });
      i++;
      continue;
    }
    if (line.startsWith('# ')) {
      blocks.push({ id: uid(), type: 'h1', content: line.slice(2) });
      i++;
      continue;
    }
    if (line.startsWith('> ')) {
      blocks.push({ id: uid(), type: 'quote', content: line.slice(2) });
      i++;
      continue;
    }
    if (line.startsWith('- ')) {
      blocks.push({ id: uid(), type: 'ul', content: line.slice(2) });
      i++;
      continue;
    }
    if (/^\d+\.\s/.test(line)) {
      blocks.push({ id: uid(), type: 'ol', content: line.replace(/^\d+\.\s/, '') });
      i++;
      continue;
    }
    if (line === '---') {
      blocks.push({ id: uid(), type: 'hr' });
      i++;
      continue;
    }
    if (line.trim()) {
      blocks.push({ id: uid(), type: 'p', content: line });
      i++;
      continue;
    }
    i++;
  }
  if (!blocks.length) blocks.push(newBlock('p'));
  var np = Object.assign({}, p, { blocks: blocks });
  delete np.body;
  return np;
}

/* ── 把一份内容对象灌进全局状态 ── */
function applyContentBundle(d, opts) {
  opts = opts || {};
  d = d || {};
  posts = (d.posts || []).map(migrateOldPost);
  checkins = d.checkins || [];
  seriesList = d.series || d.seriesList || [];
  var maxPid = posts.reduce(function (a, p) {
    return Math.max(a, p.id || 0);
  }, 0);
  var maxCid = checkins.reduce(function (a, c) {
    return Math.max(a, c.id || 0);
  }, 0);
  nid = d.nid || maxPid + 1;
  ncid = d.ncid || maxCid + 1;
  if (opts.rememberRepo) repoContent = d;
}

function bundleFromState() {
  return {
    version: 1,
    updatedAt: today(),
    series: seriesList,
    posts: posts,
    checkins: checkins,
  };
}

/* ── 读仓库内容 ── */
async function fetchRepoContent() {
  var res = await fetch(CONTENT_URL + '?t=' + Date.now(), { cache: 'no-cache' });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  var json = await res.json();
  if (!json || !Array.isArray(json.posts)) throw new Error('content/site.json 格式不对');
  return json;
}

function isOwnerSession() {
  try {
    var sess = localStorage.getItem('owner_session');
    return !!(sess && Date.now() - parseInt(sess, 10) < 7 * 24 * 3600 * 1000);
  } catch (e) {
    return false;
  }
}

async function readWorkCopy() {
  try {
    var r = await window.storage.get(STORAGE_KEY);
    if (r && r.value) {
      var d = JSON.parse(r.value);
      if (d && Array.isArray(d.posts)) return d;
    }
  } catch (e) {}
  return null;
}

async function loadStorage() {
  if (!window.storage)
    window.storage = {
      get: async function () {
        return { value: null };
      },
      set: async function () {},
      delete: async function () {},
    };

  // 1) 导出的单文件：数据内嵌，直接可用
  if (window.__PUBLIC_DATA__) {
    applyContentBundle(window.__PUBLIC_DATA__);
    if (window.__FORCE_VISITOR__) {
      isVisitorMode = true;
      document.body.classList.add('visitor');
    }
    await loadPrefs();
    await loadGuestCheckins();
    updateLoginUI();
    return;
  }

  var owner = isOwnerSession();
  if (!owner) isVisitorMode = true;

  // 2) 博主：优先用本地工作副本（可能含未同步的修改）
  if (owner) {
    var work = await readWorkCopy();
    if (!work) work = await adoptLegacyCopy();
    if (work) {
      usingLocalCopy = true;
      applyContentBundle(work);
    }
  }

  // 3) 其余情况：读仓库内容
  if (!usingLocalCopy) {
    try {
      var repo = await fetchRepoContent();
      applyContentBundle(repo, { rememberRepo: true });
    } catch (e) {
      repoContentError = e;
      console.warn('[content] 读取 content/site.json 失败，回退到内置示例数据：', e.message);
      applyContentBundle({ posts: DEFAULT_POSTS, checkins: DEFAULT_CHECKINS, series: DEFAULT_SERIES });
      if (location.protocol === 'file:') {
        toast('本地直接打开时读不到 content/site.json，已用内置示例数据', 'info', { duration: 5000 });
      }
    }
  }

  await loadPrefs();
  await loadGuestCheckins();

  if (isVisitorMode) document.body.classList.add('visitor');
  updateLoginUI();
  refreshSyncHint();
}

/* 老用户浏览器里还留着 devblog_v12 的整站数据，登录后自动接管为工作副本，不丢东西 */
async function adoptLegacyCopy() {
  for (var i = 0; i < LEGACY_KEYS.length; i++) {
    try {
      var old = await window.storage.get(LEGACY_KEYS[i]);
      if (old && old.value) {
        var od = JSON.parse(old.value);
        if (od && Array.isArray(od.posts) && od.posts.length) {
          await window.storage.set(STORAGE_KEY, JSON.stringify(od));
          toast('已把浏览器里的旧数据接管为工作副本（' + od.posts.length + ' 篇）', 'ok', { duration: 4000 });
          return od;
        }
      }
    } catch (e) {}
  }
  return null;
}

async function loadPrefs() {
  try {
    var p = await window.storage.get(PREFS_KEY);
    if (p && p.value) {
      var pf = JSON.parse(p.value);
      recentCmds = pf.recentCmds || [];
      ciReactions = pf.ciReactions || {};
      postReactions = pf.postReactions || {};
      if (pf.onboardSeen) renderOnboard(false);
      else renderOnboard(true);
      if (pf.dark) {
        isDark = true;
        document.documentElement.className = 'dark';
        var i = document.getElementById('dark-btn').querySelector('[data-lucide]');
        if (i) i.setAttribute('data-lucide', 'sun');
      }
    } else renderOnboard(true);
  } catch (e) {
    renderOnboard(true);
  }
}

/* ── 写本地工作副本（仅博主） ── */
async function persist() {
  if (isVisitorMode) return false; // 访客不写文章数据
  try {
    var payload = JSON.stringify(bundleFromState());
    await window.storage.set(STORAGE_KEY, payload);
    usingLocalCopy = true; // 从这一刻起，展示的是本地工作副本，和仓库有了差异
    refreshSyncHint();
    return true;
  } catch (e) {
    toast('本地保存失败（可能超出浏览器配额），请尽快同步到仓库', 'err', { duration: 5000 });
    return false;
  }
}

async function savePrefs(extra) {
  try {
    var cur = {};
    try {
      var p = await window.storage.get(PREFS_KEY);
      if (p && p.value) cur = JSON.parse(p.value);
    } catch (e) {}
    Object.assign(
      cur,
      { recentCmds: recentCmds, dark: isDark, ciReactions: ciReactions, postReactions: postReactions },
      extra || {}
    );
    await window.storage.set(PREFS_KEY, JSON.stringify(cur));
  } catch (e) {}
}

var GUEST_CI_KEY = 'devblog_guest_checkins';
async function loadGuestCheckins() {
  try {
    var r = await window.storage.get(GUEST_CI_KEY);
    if (r && r.value) guestCheckins = JSON.parse(r.value);
  } catch (e) {}
}
async function persistGuestCheckins() {
  try {
    await window.storage.set(GUEST_CI_KEY, JSON.stringify(guestCheckins));
  } catch (e) {}
}

/* ── 备份 / 恢复 ── */
function exportData() {
  try {
    var name = 'devblog-' + today() + '.json';
    var blob = new Blob(
      [
        JSON.stringify(
          {
            posts: posts,
            checkins: checkins,
            guestCheckins: guestCheckins,
            seriesList: seriesList,
            nid: nid,
            ncid: ncid,
          },
          null,
          2
        ),
      ],
      { type: 'application/json' }
    );
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
    }, 200);
    toast('📥 备份已下载到「下载」文件夹: ' + name, 'ok', { duration: 4000 });
  } catch (e) {
    toast('导出失败', 'err');
  }
}

function importData(e) {
  var f = e.target.files[0];
  if (!f) return;
  var fr = new FileReader();
  fr.onload = function (ev) {
    try {
      var d = JSON.parse(ev.target.result);
      posts = d.posts || [];
      checkins = d.checkins || [];
      seriesList = d.seriesList || [];
      if (Array.isArray(d.guestCheckins)) {
        guestCheckins = d.guestCheckins;
        persistGuestCheckins();
      }
      nid = d.nid || 100;
      ncid = d.ncid || 100;
      persist();
      renderTagBar();
      refreshHome();
      updateSeriesSelect();
      toast('已导入 ' + posts.length + ' 篇文章', 'ok');
    } catch (err) {
      toast('文件格式错误', 'err');
    }
  };
  fr.readAsText(f);
  e.target.value = '';
}

/* ── 新手引导 ── */
function renderOnboard(show) {
  var slot = document.getElementById('onboard-slot');
  if (!slot) return;
  if (!show) {
    slot.innerHTML = '';
    return;
  }
  slot.innerHTML =
    '<div class="onboard">' +
    '<div class="onboard-icon"><i data-lucide="sparkles"></i></div>' +
    '<div class="onboard-body">' +
    '<div class="onboard-title">欢迎 ✨</div>' +
    '<div class="onboard-desc">按 <span class="kbd">' +
    MOD_KEY +
    'K</span> 唤起命令面板，按 <span class="kbd">N</span> 写文章，按 <span class="kbd">D</span> 切换暗色，文章页按 <span class="kbd">F</span> 沉浸阅读</div>' +
    '</div>' +
    '<button class="onboard-close" onclick="dismissOnboard()"><i data-lucide="x" class="icon-sm"></i></button></div>';
  refreshIcons();
}
function dismissOnboard() {
  renderOnboard(false);
  savePrefs({ onboardSeen: true });
}

/* ═══ 内容同步：本地工作副本 → GitHub 仓库 ═══
   内容以 content/site.json 为准。博主在本地改完，可以：
     ① 下载一份 site.json，直接拖进仓库（零配置）
     ② 填一次 GitHub Token，之后点一下就提交，几十秒后线上生效
   图片（dataURL）在提交前会自动抽出来传到 assets/uploads/，避免 JSON 越来越大。 */

var SYNC_REPO = 'cykx-ok/cykx-ok.github.io';
var SYNC_PATH = 'content/site.json';
var SYNC_BRANCH = 'main';
var GH_TOKEN_KEY = 'gh_token';

function getGhToken() {
  try {
    return localStorage.getItem(GH_TOKEN_KEY) || '';
  } catch (e) {
    return '';
  }
}
function setGhToken(t) {
  try {
    t ? localStorage.setItem(GH_TOKEN_KEY, t) : localStorage.removeItem(GH_TOKEN_KEY);
  } catch (e) {}
}

/* 本地是否有未同步的修改：把两边内容归一化后比较（忽略 updatedAt） */
function hasLocalChanges() {
  if (!usingLocalCopy) return false;
  if (!repoContent) return true;
  var normalize = function (b) {
    return JSON.stringify({
      series: b.series || b.seriesList || [],
      posts: (b.posts || []).map(migrateOldPost),
      checkins: b.checkins || [],
    });
  };
  return normalize(bundleFromState()) !== normalize(repoContent);
}

function refreshSyncHint() {
  var btn = document.getElementById('sync-btn');
  if (!btn) return;
  var dirty = false;
  try {
    dirty = hasLocalChanges();
  } catch (e) {}
  btn.classList.toggle('has-changes', dirty);
  btn.setAttribute('data-tip', dirty ? '本地有未同步的修改' : '内容已与仓库同步');
}

/* ── 弹窗 ── */
function ensureSyncModal() {
  var el = document.getElementById('sync-modal');
  if (el) return el;
  el = document.createElement('div');
  el.id = 'sync-modal';
  el.className = 'modal';
  el.style.display = 'none';
  el.onclick = function (e) {
    if (e.target === el) closeSyncModal();
  };
  el.innerHTML =
    '<div class="modal-box" style="width:560px" onclick="event.stopPropagation()">' +
    '<div class="modal-title"><i data-lucide="git-branch" class="icon-sm"></i>同步到仓库</div>' +
    '<div id="sync-body" style="font-size:13px;line-height:1.8;color:var(--text2)"></div>' +
    '<div class="modal-foot" style="flex-wrap:wrap">' +
    '<button class="btn btn-ghost" onclick="discardLocalCopy()">丢弃本地修改</button>' +
    '<button class="btn btn-ghost" onclick="downloadBundle()"><i data-lucide="download" class="icon-sm"></i>下载 JSON</button>' +
    '<button class="btn btn-primary" id="sync-push-btn" onclick="syncToRepo()"><i data-lucide="upload-cloud" class="icon-sm"></i>提交到 GitHub</button>' +
    '</div></div>';
  document.body.appendChild(el);
  return el;
}

function openSyncModal() {
  var el = ensureSyncModal();
  var token = getGhToken();
  var rows = [];
  rows.push(
    '<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--border)">' +
      '<span>仓库内容</span><span style="font-family:var(--mono);font-size:12px">' +
      (repoContent
        ? (repoContent.updatedAt || '未知日期') + ' · ' + (repoContent.posts || []).length + ' 篇'
        : '<b style="color:var(--danger)">读取失败</b>') +
      '</span></div>'
  );
  rows.push(
    '<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--border)">' +
      '<span>当前展示</span><span style="font-family:var(--mono);font-size:12px">' +
      (usingLocalCopy ? '本地工作副本 · ' + posts.length + ' 篇' : '仓库内容 · ' + posts.length + ' 篇') +
      '</span></div>'
  );
  rows.push(
    '<div style="display:flex;justify-content:space-between;padding:6px 0">' +
      '<span>GitHub Token</span><span style="font-family:var(--mono);font-size:12px">' +
      (token ? '已配置（' + token.slice(0, 4) + '…' + token.slice(-4) + '）' : '未配置') +
      ' <a href="#" onclick="event.preventDefault();askGhToken()" style="color:var(--accent)">' +
      (token ? '更换' : '去设置') +
      '</a>' +
      '</span></div>'
  );

  rows.push(
    '<div style="margin-top:14px;padding:12px 14px;background:var(--bg2);border-radius:10px;border:1px solid var(--border);font-size:12px;line-height:1.7">' +
      (token
        ? '点「提交到 GitHub」会直接写入 <code>' +
          SYNC_PATH +
          '</code>（分支 ' +
          SYNC_BRANCH +
          '），约 30 秒后线上生效。图片会自动转存到 <code>assets/uploads/</code>。'
        : '没有 Token 也能用：点「下载 JSON」得到 <code>site.json</code>，把它拖到仓库的 <code>content/</code> 目录覆盖同名文件即可。想要一键提交，去设置一个只对本站有写权限的 Token。') +
      '</div>'
  );
  document.getElementById('sync-body').innerHTML = rows.join('');
  el.style.display = 'flex';
  refreshIcons();
}

function closeSyncModal() {
  var el = document.getElementById('sync-modal');
  if (el) el.style.display = 'none';
}

function askGhToken() {
  var t = prompt(
    '粘贴 GitHub Token（建议 fine-grained token，仅授权 ' +
      SYNC_REPO +
      ' 的 Contents: Read and write）\n留空则不修改：',
    ''
  );
  if (t === null) return;
  setGhToken(t.trim());
  toast(t.trim() ? 'Token 已保存（只存在这台浏览器）' : '已清除 Token', 'ok');
  openSyncModal();
}

/* ── 下载 JSON ── */
function downloadBundle() {
  var bundle = bundleFromState();
  var blob = new Blob([JSON.stringify(bundle, null, 2) + '\n'], { type: 'application/json' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'site.json';
  a.click();
  setTimeout(function () {
    URL.revokeObjectURL(a.href);
  }, 400);
  toast('已下载 site.json，拖进仓库 content/ 覆盖即可', 'ok', { duration: 5000 });
}

/* ── 丢弃本地副本，回到仓库版本 ── */
async function discardLocalCopy() {
  if (!confirm('丢弃本地所有未同步的修改，改用仓库内容？（本地副本会被删除，建议先下载 JSON 备份）')) return;
  await window.storage.delete(STORAGE_KEY);
  usingLocalCopy = false;
  try {
    var repo = await fetchRepoContent();
    applyContentBundle(repo, { rememberRepo: true });
  } catch (e) {
    applyContentBundle({ posts: DEFAULT_POSTS, checkins: DEFAULT_CHECKINS, series: DEFAULT_SERIES });
  }
  renderTagBar();
  refreshHome();
  updateSeriesSelect();
  closeSyncModal();
  toast('已回到仓库内容', 'ok');
}

/* ── dataURL 图片抽出来上传 ── */
async function hashKey(str) {
  if (window.crypto && crypto.subtle) {
    var buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
    return Array.from(new Uint8Array(buf))
      .slice(0, 8)
      .map(function (b) {
        return b.toString(16).padStart(2, '0');
      })
      .join('');
  }
  var h = 5381;
  for (var i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
  return (h >>> 0).toString(16);
}

function ghApi(method, path, body) {
  var token = getGhToken();
  var url = 'https://api.github.com/repos/' + SYNC_REPO + (path || '');
  return fetch(url, {
    method: method,
    headers: {
      Authorization: 'Bearer ' + token,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  }).then(async function (res) {
    var data = null;
    try {
      data = await res.json();
    } catch (e) {}
    if (!res.ok) {
      var msg = (data && data.message) || 'HTTP ' + res.status;
      throw new Error(
        msg +
          (res.status === 401
            ? '（Token 无效或过期）'
            : res.status === 404
              ? '（仓库/路径不存在，或 Token 没有写权限）'
              : '')
      );
    }
    return data;
  });
}

function toBase64Utf8(str) {
  var bytes = new TextEncoder().encode(str);
  var bin = '';
  for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

/* 把 data:image/... 转存到 assets/uploads/，并返回替换后的 bundle */
async function extractInlineImages(bundle, onProgress) {
  var uploaded = 0;
  var tasks = [];

  function walk(node, setter) {
    if (!node || typeof node !== 'object') return;
    ['src', 'cover', 'image'].forEach(function (key) {
      var v = node[key];
      if (typeof v === 'string' && v.indexOf('data:image/') === 0) {
        tasks.push(
          (async function () {
            var m = v.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.*)$/);
            if (!m) return;
            var ext = m[1] === 'jpeg' ? 'jpg' : m[1];
            var b64 = m[2];
            var name = (await hashKey(b64)) + '.' + ext;
            var path = 'assets/uploads/' + name;
            if (onProgress) onProgress('上传图片 ' + name);
            var existing = null;
            try {
              existing = await ghApi('GET', '/contents/' + path + '?ref=' + SYNC_BRANCH);
            } catch (e) {}
            if (!existing) {
              await ghApi('PUT', '/contents/' + path, {
                message: 'content: 上传图片 ' + name,
                content: b64,
                branch: SYNC_BRANCH,
              });
              uploaded++;
            }
            node[key] = path;
          })()
        );
      }
    });
    Object.keys(node).forEach(function (k) {
      var v = node[k];
      if (Array.isArray(v))
        v.forEach(function (c) {
          walk(c, setter);
        });
      else if (v && typeof v === 'object') walk(v, setter);
    });
  }

  walk(bundle, null);
  await Promise.all(tasks);
  return uploaded;
}

/* ── 一键提交 ── */
async function syncToRepo() {
  var token = getGhToken();
  if (!token) {
    askGhToken();
    return;
  }
  var btn = document.getElementById('sync-push-btn');
  var body = document.getElementById('sync-body');
  var setStatus = function (t) {
    if (body)
      body.innerHTML =
        '<div style="padding:10px 0;font-family:var(--mono);font-size:12px;color:var(--text2)">' +
        escText(t) +
        '</div>';
  };
  if (btn) {
    btn.disabled = true;
    btn.style.opacity = '.6';
  }
  try {
    setStatus('准备内容…');
    var bundle = JSON.parse(JSON.stringify(bundleFromState()));
    var uploaded = await extractInlineImages(bundle, setStatus);
    setStatus('读取仓库当前版本…');
    var sha = null;
    try {
      var cur = await ghApi('GET', '/contents/' + SYNC_PATH + '?ref=' + SYNC_BRANCH);
      sha = cur && cur.sha;
    } catch (e) {
      if (!/Not Found/i.test(e.message)) throw e;
    }
    setStatus('提交 ' + SYNC_PATH + '…');
    var payload = {
      message: 'content: 更新站点内容 ' + today() + '（' + bundle.posts.length + ' 篇）',
      content: toBase64Utf8(JSON.stringify(bundle, null, 2) + '\n'),
      branch: SYNC_BRANCH,
    };
    if (sha) payload.sha = sha;
    var res = await ghApi('PUT', '/contents/' + SYNC_PATH, payload);
    usingLocalCopy = true;
    repoContent = bundle;
    refreshSyncHint();
    setStatus(
      '✅ 已提交' +
        (uploaded ? '（含 ' + uploaded + ' 张新图片）' : '') +
        '，约 30 秒后线上生效。提交号 ' +
        (res && res.commit ? res.commit.sha.slice(0, 7) : '')
    );
    toast('已同步到仓库 🚀', 'ok', { duration: 4000 });
  } catch (err) {
    setStatus('❌ 提交失败：' + err.message);
    toast('同步失败：' + err.message, 'err', { duration: 6000 });
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.style.opacity = '1';
    }
  }
}

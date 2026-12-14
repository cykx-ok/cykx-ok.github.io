/* ═══ Login System ═══ */
function openLogin() {
  document.getElementById('login-modal').style.display = 'flex';
  document.getElementById('login-pwd').value = '';
  setTimeout(function () {
    document.getElementById('login-pwd').focus();
  }, 100);
}
function closeLogin() {
  document.getElementById('login-modal').style.display = 'none';
}
async function doLogin() {
  var pwd = document.getElementById('login-pwd').value;
  if (pwd === OWNER_PASSWORD) {
    isVisitorMode = false;
    document.body.classList.remove('visitor');
    try {
      localStorage.setItem('owner_session', String(Date.now()));
    } catch (e) {}
    closeLogin();
    updateLoginUI();
    toast('👋 欢迎回来，博主！', 'ok');
    // 如果本地有未同步的工作副本，登录后直接接管
    var work = await readWorkCopy();
    if (!work) work = await adoptLegacyCopy(); // 老用户：浏览器里还留着整站旧数据
    if (work) {
      usingLocalCopy = true;
      applyContentBundle(work);
      renderTagBar();
      refreshHome();
      updateSeriesSelect();
      toast('已载入本地工作副本（' + posts.length + ' 篇），可点右上角同步到仓库', 'info', {
        duration: 5000,
      });
    }
    refreshSyncHint();
  } else {
    toast('密码错误', 'err');
    document.getElementById('login-pwd').value = '';
    document.getElementById('login-pwd').focus();
  }
}
async function logout() {
  isVisitorMode = true;
  document.body.classList.add('visitor');
  try {
    localStorage.removeItem('owner_session');
  } catch (e) {}
  updateLoginUI();
  goNav('home');
  // 退出后回到仓库内容，避免把本地未同步的改动展示给访客视角
  if (usingLocalCopy) {
    usingLocalCopy = false;
    try {
      var repo = await fetchRepoContent();
      applyContentBundle(repo, { rememberRepo: true });
      renderTagBar();
      refreshHome();
      updateSeriesSelect();
    } catch (e) {}
  }
  refreshSyncHint();
  toast('已退出登录', 'ok');
}
function updateLoginUI() {
  // 更新打卡按钮文本
  var ciBtnText = document.getElementById('ci-btn-text');
  if (ciBtnText) ciBtnText.textContent = '打卡';
  // 刷新图标
  refreshIcons();
}

/* ═══ Visitor mode (核心新功能) ═══ */
function toggleMode() {
  // 点击眼睛图标 = 退出登录
  logout();
}

/* ═══ Dark mode ═══ */
function applyTheme() {
  document.documentElement.classList.toggle('dark', isDark);
  document.querySelector('meta[name="theme-color"]').content = isDark ? '#0e1529' : '#ffffff';
  var button = document.getElementById('dark-btn');
  var label = isDark ? '切换到白天主题' : '切换到暗夜主题';
  button.setAttribute('aria-label', label);
  button.dataset.tip = label + ' · D';
  syncCommentTheme();
}
function syncCommentTheme() {
  document.querySelector('.giscus iframe')?.contentWindow?.postMessage(
    { giscus: { setConfig: { theme: isDark ? 'dark' : 'light' } } }, 'https://giscus.app'
  );
}
function toggleDark() {
  isDark = !isDark;
  applyTheme();
  savePrefs();
}

/* ═══ Img upload ═══ */
async function processImgFile(file, callback) {
  if (!file || !file.type || !file.type.startsWith('image/')) {
    toast('请选择图片', 'err');
    return;
  }
  try {
    toast('压缩中…');
    var b64 = await compressImg(file, 1200, 0.82);
    callback(b64);
  } catch (err) {
    toast('处理失败', 'err');
  }
}
async function handleCiImg(e) {
  var f = e.target.files[0];
  await processImgFile(f, function (b64) {
    ciImg = b64;
    var p = document.getElementById('cf-img-preview');
    p.src = b64;
    p.style.display = 'block';
    document.getElementById('cf-img-hint').style.display = 'none';
    toast('图片已就绪', 'ok');
  });
  e.target.value = '';
}

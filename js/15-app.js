// ========== 确保所有全局函数显式挂载 ==========
window.goNav = goNav;
window.goBack = goBack;
window.filterTag = filterTag;
window.toggleDark = toggleDark;
window.toggleMode = toggleMode;
window.openPost = openPost;
window.editPost = editPost;
window.delPost = delPost;
window.togglePin = togglePin;
window.savePost = savePost;
window.cancelWrite = cancelWrite;
window.openPreview = openPreview;
window.closePreview = closePreview;
window.doPublish = doPublish;
window.addSeries = addSeries;
window.deleteSeries = deleteSeries;
window.updateSeriesField = updateSeriesField;
window.openSeriesModal = openSeriesModal;
window.closeSeriesModal = closeSeriesModal;
window.submitCheckin = submitCheckin;
window.editCheckin = editCheckin;
window.deleteCheckin = deleteCheckin;
window.filterLife = filterLife;
window.toggleCiForm = toggleCiForm;
window.pickMood = pickMood;
window.handleCiImg = handleCiImg;
window.exportData = exportData;
window.importData = importData;
window.exportPublicHTML = exportPublicHTML;
window.toggleImmersive = toggleImmersive;
window.exitImmersive = exitImmersive;
window.openLightbox = openLightbox;
window.closeLightbox = closeLightbox;
window.copyCode = copyCode;
window.runJS = runJS;
window.tblOp = tblOp;
window.addBlockAfter = addBlockAfter;
window.deleteBlock = deleteBlock;
window.updateBlockField = updateBlockField;
window.uploadBlockImage = uploadBlockImage;
window.undoEditor = undoEditor;
window.redoEditor = redoEditor;
window.openCmd = openCmd;
window.closeCmd = closeCmd;
window.startFluid = startFluid;
window.startNebula = startNebula;
window.startFractal = startFractal;
window.startAurora = startAurora;
window.startKaleidoscope = startKaleidoscope;
window.startOcean = startOcean;
window.stopLabEffect = stopLabEffect;

/* ═══ Init ═══ */
window.addEventListener('beforeunload',function(e){if(hasUnsavedWork()){e.preventDefault();e.returnValue='';}});
window.addEventListener('keydown',handleGlobalKey);
document.addEventListener('compositionstart',function(){isComposing=true;});
document.addEventListener('compositionend',function(){isComposing=false;});
document.addEventListener('click',function(e){
  if(!e.target.closest('.pi')){document.querySelectorAll('.pi.kb-focus').forEach(function(p){p.classList.remove('kb-focus');});}
  if(!e.target.closest('#slash-menu')&&!e.target.closest('.block-content')&&!e.target.closest('.bh-btn')){
    if(document.getElementById('slash-menu').classList.contains('on'))closeSlash();
  }
});

window.addEventListener('load',async function(){
  // Update kbd display for platform
  document.getElementById('cmd-kbd').textContent=MOD_KEY+'K';
  document.getElementById('publish-kbd').textContent=MOD_KEY+'⏎';
  refreshIcons();
  await loadStorage();
  updateSeriesSelect();renderTagBar();refreshHome();
  setTimeout(hintRefreshOnHome,800);
  document.getElementById('cmd-input').addEventListener('input',function(){cmdFocus=0;renderCmdResults();});
  setupDragDrop();
  // 版本检测
  checkVersion();
});

// ═══ 版本检测 ═══
function checkVersion(){
  try{
    var savedVer=localStorage.getItem('app_version');
    if(savedVer&&savedVer!==APP_VERSION){
      // 版本不同，显示更新提示
      document.getElementById('update-bar').classList.add('show');
    }
    // 保存当前版本
    localStorage.setItem('app_version',APP_VERSION);
  }catch(e){}
}
// ========== 缓存清理 & 强制刷新 ==========
function clearAppCache() {
  var cleared = [];
  
  // 1. 清除 localStorage 中的博客数据（保留用户偏好设置）
  try {
    // 备份当前深色模式状态
    var isDarkNow = isDark;
    
    // 清除主要数据存储
    localStorage.removeItem('devblog_v12');
    localStorage.removeItem('devblog_v11');
    localStorage.removeItem('devblog_v10');
    localStorage.removeItem('devblog_v9');
    localStorage.removeItem('devblog_v12_draft');
    
    cleared.push('localStorage 博客数据');
  } catch(e) { console.warn(e); }
  
  // 2. 清除 sessionStorage
  try {
    sessionStorage.clear();
    cleared.push('sessionStorage');
  } catch(e) {}
  
  // 3. 清除 IndexedDB（如果存在）
  if (window.indexedDB && window.indexedDB.databases) {
    try {
      // 尝试删除常见的数据库
      var dbNames = ['devblog', 'devblog_v12', 'posts-store', 'checkins-store'];
      dbNames.forEach(function(name) {
        try { window.indexedDB.deleteDatabase(name); } catch(e) {}
      });
      cleared.push('IndexedDB');
    } catch(e) {}
  }
  
  // 4. 清除 Service Worker 缓存（如果存在）
  if (navigator.serviceWorker && navigator.serviceWorker.controller) {
    if ('caches' in window) {
      caches.keys().then(function(names) {
        names.forEach(function(name) {
          if (name.includes('devblog') || name.includes('blog')) {
            caches.delete(name);
          }
        });
      }).catch(function(){});
      cleared.push('Service Worker 缓存');
    }
  }
  
  toast('🗑️ 已清除: ' + cleared.join('、') + '\n页面将重新加载', 'ok', {duration: 3000});
  
  // 延迟 1.5 秒后强制刷新页面
  setTimeout(function() {
    location.reload(true);  // true = 强制从服务器重新加载
  }, 1500);
}

function forceRefresh() {
  // 强刷：加 URL 缓存破坏参数，确保 HTML/静态资源走服务器
  try{
    var u=new URL(location.href);
    u.searchParams.set('_t',Date.now());
    location.replace(u.toString());
  }catch(e){
    location.reload();
  }
}

// 进入首页时高亮刷新按钮并提示
function hintRefreshOnHome(){
  var btn=document.getElementById('refresh-btn');
  if(!btn)return;
  btn.classList.add('hint');
  try{toast('🔄 点这里刷新 · 获取新版本 / 新文章 / 新评论','info',{duration:2600});}catch(e){}
  // 10 秒后自动移除高亮，避免长期晃眼
  setTimeout(function(){if(btn)btn.classList.remove('hint');},10000);
}
function clearRefreshHint(){
  var btn=document.getElementById('refresh-btn');
  if(btn)btn.classList.remove('hint');
}

// 确保函数暴露在全局
window.clearAppCache = clearAppCache;
window.forceRefresh = forceRefresh;

/* ═══ Storage with migration ═══ */
var STORAGE_KEY='devblog_v12';
var LEGACY_KEYS=['devblog_v11','devblog_v10','devblog_v9'];
var AUTOSAVE_KEY='devblog_v12_draft';
var PREFS_KEY='devblog_v12_prefs';
function migrateOldPost(p){
  // Old posts had `body` (markdown string), new uses `blocks` array
  if(p.blocks)return p;
  if(!p.body)return Object.assign({},p,{blocks:[newBlock('p')]});
  var blocks=[],src=p.body+'',lines=src.split('\n'),i=0;
  while(i<lines.length){
    var line=lines[i];
    if(line.startsWith('```')){
      var lang=line.slice(3).trim(),code=[];i++;
      while(i<lines.length&&!lines[i].startsWith('```')){code.push(lines[i]);i++;}
      i++;
      if(lang==='mermaid')blocks.push({id:uid(),type:'mermaid',content:code.join('\n')});
      else blocks.push({id:uid(),type:'code',lang:lang||'plain',content:code.join('\n')});
      continue;
    }
    if(line.startsWith(':::table')){
      var rows=[];i++;
      while(i<lines.length&&!lines[i].startsWith(':::')){
        rows.push(lines[i].split('|').map(function(c){return c.trim();}));
        i++;
      }
      i++;
      blocks.push({id:uid(),type:'table',rows:rows});
      continue;
    }
    if(line.startsWith('### ')){blocks.push({id:uid(),type:'h3',content:line.slice(4)});i++;continue;}
    if(line.startsWith('## ')){blocks.push({id:uid(),type:'h2',content:line.slice(3)});i++;continue;}
    if(line.startsWith('# ')){blocks.push({id:uid(),type:'h1',content:line.slice(2)});i++;continue;}
    if(line.startsWith('> ')){blocks.push({id:uid(),type:'quote',content:line.slice(2)});i++;continue;}
    if(line.startsWith('- ')){blocks.push({id:uid(),type:'ul',content:line.slice(2)});i++;continue;}
    if(/^\d+\.\s/.test(line)){blocks.push({id:uid(),type:'ol',content:line.replace(/^\d+\.\s/,'')});i++;continue;}
    if(line==='---'){blocks.push({id:uid(),type:'hr'});i++;continue;}
    if(line.trim()){blocks.push({id:uid(),type:'p',content:line});i++;continue;}
    i++;
  }
  if(!blocks.length)blocks.push(newBlock('p'));
  var np=Object.assign({},p,{blocks:blocks});delete np.body;return np;
}
async function loadStorage(){
  if (!window.storage) {
    console.warn('storage not available, using memory fallback');
    window.storage = { get: async () => ({ value: null }), set: async () => {}, delete: async () => {} };
  }
  // Priority 1: public export (static data embedded)
  if(window.__PUBLIC_DATA__){
    var d=window.__PUBLIC_DATA__;
    posts=(d.posts||[]).map(migrateOldPost);
    checkins=d.checkins||[];seriesList=d.seriesList||[];
    nid=d.nid||100;ncid=d.ncid||100;
    if(window.__FORCE_VISITOR__){
      isVisitorMode=true;
      document.body.classList.add('visitor');
      // Hide mode toggle button too
      var mb=document.getElementById('mode-btn');if(mb)mb.style.display='none';
    }
    return;
  }
  try{
    var r=await window.storage.get(STORAGE_KEY);
    if(r&&r.value){
      var d=JSON.parse(r.value);
      posts=(d.posts||DEFAULT_POSTS).map(migrateOldPost);
      checkins=d.checkins||DEFAULT_CHECKINS;seriesList=d.seriesList||DEFAULT_SERIES;
      nid=d.nid||20;ncid=d.ncid||20;
    } else {
      var migrated=false;
      for(var i=0;i<LEGACY_KEYS.length&&!migrated;i++){
        try{
          var old=await window.storage.get(LEGACY_KEYS[i]);
          if(old&&old.value){
            var od=JSON.parse(old.value);
            posts=(od.posts||[]).map(migrateOldPost);
            checkins=od.checkins||[];seriesList=od.seriesList||[];
            nid=od.nid||100;ncid=od.ncid||100;
            migrated=true;
            await persist();
            toast('✨ 已从旧版本迁移数据：'+posts.length+' 篇文章','ok',{duration:4000});
          }
        }catch(e){}
      }
      if(!migrated){
        posts=DEFAULT_POSTS.map(migrateOldPost);checkins=DEFAULT_CHECKINS;seriesList=DEFAULT_SERIES;
        await persist();
      }
    }
  } catch(e){posts=DEFAULT_POSTS.map(migrateOldPost);checkins=DEFAULT_CHECKINS;seriesList=DEFAULT_SERIES;}
  try{
    var p=await window.storage.get(PREFS_KEY);
    if(p&&p.value){
      var pf=JSON.parse(p.value);
      recentCmds=pf.recentCmds||[];
      ciReactions=pf.ciReactions||{};
      postReactions=pf.postReactions||{};
      if(pf.onboardSeen)renderOnboard(false);else renderOnboard(true);
      if(pf.dark){isDark=true;document.documentElement.className='dark';var i=document.getElementById('dark-btn').querySelector('[data-lucide]');if(i)i.setAttribute('data-lucide','sun');}
    } else renderOnboard(true);
  }catch(e){renderOnboard(true);}
  // 加载访客打卡数据
  await loadGuestCheckins();
  // 恢复登录态（7天内有效）
  if(!window.__FORCE_VISITOR__){
    try{
      var sess=localStorage.getItem('owner_session');
      if(sess&&(Date.now()-parseInt(sess,10))<7*24*3600*1000){
        isVisitorMode=false;
      }
    }catch(e){}
  }
  // 默认访客模式
  if(isVisitorMode){
    document.body.classList.add('visitor');
  }
  updateLoginUI();
}
async function persist(){
  try{
    var payload=JSON.stringify({posts:posts,checkins:checkins,seriesList:seriesList,nid:nid,ncid:ncid});
    if(new Blob([payload]).size>4.8*1024*1024)toast('⚠️ 接近 5MB 上限，请导出备份','err');
    await window.storage.set(STORAGE_KEY,payload);
  } catch(e){toast('保存失败','err');}
}
async function savePrefs(extra){
  try{
    var cur={};try{var p=await window.storage.get(PREFS_KEY);if(p&&p.value)cur=JSON.parse(p.value);}catch(e){}
    Object.assign(cur,{recentCmds:recentCmds,dark:isDark,ciReactions:ciReactions,postReactions:postReactions},extra||{});
    await window.storage.set(PREFS_KEY,JSON.stringify(cur));
  }catch(e){}
}
var GUEST_CI_KEY='devblog_guest_checkins';
async function loadGuestCheckins(){
  try{
    var r=await window.storage.get(GUEST_CI_KEY);
    if(r&&r.value)guestCheckins=JSON.parse(r.value);
  }catch(e){}
}
async function persistGuestCheckins(){
  try{
    await window.storage.set(GUEST_CI_KEY,JSON.stringify(guestCheckins));
  }catch(e){}
}
function exportData(){
  try{
    var name='devblog-'+today()+'.json';
    var blob=new Blob([JSON.stringify({posts:posts,checkins:checkins,guestCheckins:guestCheckins,seriesList:seriesList,nid:nid,ncid:ncid},null,2)],{type:'application/json'});
    var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();
    setTimeout(function(){URL.revokeObjectURL(a.href);},200);
    toast('📥 备份已下载到「下载」文件夹: '+name,'ok',{duration:4000});
  }catch(e){toast('导出失败','err');}
}
function importData(e){
  var f=e.target.files[0];if(!f)return;
  var fr=new FileReader();
  fr.onload=function(ev){
    try{var d=JSON.parse(ev.target.result);
      posts=d.posts||[];checkins=d.checkins||[];seriesList=d.seriesList||[];
      if(Array.isArray(d.guestCheckins)){guestCheckins=d.guestCheckins;persistGuestCheckins();}
      nid=d.nid||100;ncid=d.ncid||100;
      persist();renderTagBar();refreshHome();updateSeriesSelect();
      toast('已导入 '+posts.length+' 篇文章','ok');
    }catch(err){toast('文件格式错误','err');}
  };fr.readAsText(f);e.target.value='';
}

function renderOnboard(show){
  var slot=document.getElementById('onboard-slot');
  if(!show){slot.innerHTML='';return;}
  slot.innerHTML='<div class="onboard">'+
    '<div class="onboard-icon"><i data-lucide="sparkles"></i></div>'+
    '<div class="onboard-body">'+
    '<div class="onboard-title">欢迎 ✨</div>'+
    '<div class="onboard-desc">按 <span class="kbd">'+MOD_KEY+'K</span> 唤起命令面板，按 <span class="kbd">N</span> 写文章，按 <span class="kbd">D</span> 切换暗色，文章页按 <span class="kbd">F</span> 沉浸阅读</div>'+
    '</div>'+
    '<button class="onboard-close" onclick="dismissOnboard()"><i data-lucide="x" class="icon-sm"></i></button></div>';
  refreshIcons();
}
function dismissOnboard(){renderOnboard(false);savePrefs({onboardSeen:true});}


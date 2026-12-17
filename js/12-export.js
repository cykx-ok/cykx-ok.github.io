/* ═══ Export Public HTML (核心新功能) ═══ */

/* 把同源的 <link rel=stylesheet> / <script src> 内联进克隆节点，
   保证「导出的单文件 HTML」在站外（桌面、邮件、其它托管）也能独立运行。
   跨域 CDN 资源保持原样。返回失败的资源数量。 */
async function inlineLocalAssets(clone) {
  var failed = 0;
  var links = Array.prototype.slice.call(clone.querySelectorAll('link[rel="stylesheet"][href]'));
  for (var i = 0; i < links.length; i++) {
    var el = links[i];
    var abs = new URL(el.getAttribute('href'), document.baseURI);
    if (abs.origin !== location.origin) continue;
    try {
      var css = await (await fetch(abs.href, { cache: 'no-cache' })).text();
      var style = document.createElement('style');
      style.textContent = css;
      el.parentNode.replaceChild(style, el);
    } catch (e) {
      failed++;
    }
  }
  var scripts = Array.prototype.slice.call(clone.querySelectorAll('script[src]'));
  for (var j = 0; j < scripts.length; j++) {
    var s = scripts[j];
    var sabs = new URL(s.getAttribute('src'), document.baseURI);
    if (sabs.origin !== location.origin) continue;
    try {
      var code = await (await fetch(sabs.href, { cache: 'no-cache' })).text();
      var inl = document.createElement('script');
      if (s.type) inl.type = s.type;
      inl.textContent = code;
      s.parentNode.replaceChild(inl, s);
    } catch (e) {
      failed++;
    }
  }
  return failed;
}

async function exportPublicHTML() {
  try {
    toast('🔨 正在生成公开版…');
    // Get current full HTML
    var fullHtml = document.documentElement.outerHTML;
    // Remove any data-bid contenteditable residue
    // Inject data directly
    var publicData = {
      posts: posts.filter(function (p) {
        return !p.draft;
      }),
      checkins: checkins,
      seriesList: seriesList,
      projects: projectList,
      nid: nid,
      ncid: ncid,
    };
    var dataScript =
      '\n<script>window.__PUBLIC_DATA__=' +
      JSON.stringify(publicData).replace(/<\/script/g, '<\\/script') +
      ';window.__FORCE_VISITOR__=true;<\/script>\n';
    // Remove the current onboard slot (user has seen it)
    var finalHtml =
      '<!DOCTYPE html>\n<html lang="zh">\n<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>' +
      escText(posts[0] ? posts[0].title : 'Dev Blog') +
      '</title></head>\n' +
      fullHtml.replace(/<html[^>]*>|<\/html>/g, '') +
      dataScript;
    // Inject flag right before </body> so loader can read it
    finalHtml = finalHtml.replace('</body>', dataScript + '</body>');
    // Actually, simpler: just produce a complete file
    var doc =
      '<!DOCTYPE html><html lang="zh"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>' +
      escText(document.title || 'Dev Blog') +
      '</title></head><body>' +
      document.body.innerHTML +
      dataScript +
      '</body></html>';
    // Better: clone document, clean up, inject data
    var clone = document.documentElement.cloneNode(true);
    clone.querySelector('base')?.remove();
    clone.querySelectorAll('a[href="feed.xml"]').forEach(function (link) {
      link.href = 'https://cykx-ok.github.io/feed.xml';
    });
    // Remove onboard
    var ob = clone.querySelector('#onboard-slot');
    if (ob) ob.innerHTML = '';
    // Remove admin-only classes' contents? No — CSS will hide them with body.visitor
    // Add inject script
    var injectScript = clone.ownerDocument.createElement('script');
    injectScript.textContent =
      'window.__PUBLIC_DATA__=' +
      JSON.stringify(publicData).replace(/<\/script/gi, '<\/script') +
      ';window.__FORCE_VISITOR__=true;';
    clone.querySelector('body').appendChild(injectScript);
    // Ensure body has visitor class baked in
    var bodyTag = clone.querySelector('body');
    bodyTag.classList.add('visitor');
    // Hide life nav in visitor mode
    var lifeNavBtn = clone.querySelector('.nl button.life-nav');
    if (lifeNavBtn) {
      lifeNavBtn.classList.add('admin-only');
    }
    // Remove check-in form and button from life page
    var ciForm = clone.querySelector('#ci-form-wrap');
    if (ciForm) ciForm.remove();
    var ciBtn = clone.querySelector('#pg-life .btn-primary');
    if (ciBtn) ciBtn.remove();
    // Remove lab page for public export
    var labNav = clone.querySelector('.nl button[onclick*="lab"]');
    if (labNav) labNav.remove();
    var labPg = clone.querySelector('#pg-lab');
    if (labPg) labPg.remove();
    clone.querySelectorAll('script[data-trial-module]').forEach(function (script) { script.remove(); });
    var trialDialogCopy = clone.querySelector('#tryout');
    trialDialogCopy.removeAttribute('open');
    trialDialogCopy.querySelector('.try-stage').replaceChildren();
    var trialScript = document.createElement('script');
    trialScript.src = 'js/trials.min.js?v=' + blogBuild;
    trialDialogCopy.after(trialScript);
    // 把 css/ 与 js/ 外部文件内联，导出结果仍是「一个文件就能跑」
    var failedCount = await inlineLocalAssets(clone);
    var htmlOut = '<!DOCTYPE html>\n<html lang="zh-CN" class="dark">' + clone.innerHTML + '</html>';

    var blob = new Blob([htmlOut], { type: 'text/html' });
    var a = document.createElement('a');
    var fname = 'blog-public-' + today() + '.html';
    a.href = URL.createObjectURL(blob);
    a.download = fname;
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
    }, 400);
    toast(
      '🚀 公开版已生成：' +
        fname +
        '（可上传到 GitHub Pages）' +
        (failedCount ? '；有 ' + failedCount + ' 个本地资源内联失败' : '，单文件可直接打开'),
      'ok',
      { duration: 5000 }
    );
  } catch (err) {
    toast('生成失败：' + err.message, 'err');
    console.error(err);
  }
}

function toggleImmersive() {
  document.body.classList.toggle('immersive');
}
function exitImmersive() {
  document.body.classList.remove('immersive');
}

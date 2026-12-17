#!/usr/bin/env node
/* 无头浏览器冒烟测试（零依赖，直接用 CDP）
   用法：node tools/smoke.mjs
   覆盖：控制台 0 报错 / 本地 0 4xx / 首页关键元素 / 时间线筛选 / 项目详情下载与 Release Notes /
         ⌘K 全站搜索 / 实验室深链 / 鱼彩蛋 / 文章导读与 Demo / 404 重定向与随机文章 / 首页代码体积
   环境变量：CHROME_PATH 可指定浏览器；SMOKE_KEEP=1 保留临时目录 */
import http from 'node:http';
import { createReadStream, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif',
  '.mp4': 'video/mp4', '.xml': 'application/xml; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.ico': 'image/x-icon',
};
const HOME_CODE_BUDGET = 260 * 1024;
const ALLOWED_404 = ['/posts/5/', '/no-such-page/'];

function findChrome() {
  const list = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge',
  ].filter(Boolean);
  return list.find((p) => existsSync(p));
}

function startServer() {
  const server = http.createServer(async (req, res) => {
    try {
      let rel = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      if (rel.endsWith('/')) rel += 'index.html';
      const full = path.join(ROOT, path.normalize(rel));
      if (!full.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
      let st = null;
      try { st = await stat(full); } catch {}
      if (st && st.isDirectory()) {
        try { st = await stat(path.join(full, 'index.html')); } catch { st = null; }
      }
      if (!st) {
        res.writeHead(404, { 'content-type': MIME['.html'], 'cache-control': 'no-store' });
        return res.end(readFileSync(path.join(ROOT, '404.html')));
      }
      res.writeHead(200, {
        'content-type': MIME[path.extname(full).toLowerCase()] || 'application/octet-stream',
        'content-length': st.size,
        'cache-control': 'no-store',
      });
      createReadStream(full).pipe(res);
    } catch (err) {
      res.writeHead(500);
      res.end(String(err));
    }
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port })));
}

class CDP {
  constructor(wsUrl) { this.wsUrl = wsUrl; this.id = 1; this.pending = new Map(); this.handlers = new Map(); }
  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((resolve, reject) => { this.ws.onopen = resolve; this.ws.onerror = reject; });
    this.ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
      } else if (msg.method) {
        (this.handlers.get(msg.method) || []).forEach((fn) => fn(msg.params));
      }
    };
  }
  send(method, params = {}) {
    const id = this.id++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  on(method, fn) {
    if (!this.handlers.has(method)) this.handlers.set(method, []);
    this.handlers.get(method).push(fn);
  }
  async eval(expression) {
    const r = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error('evaluate: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
    return r.result.value;
  }
  close() { try { this.ws.close(); } catch {} }
}

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ' · ' + detail : ''}`);
}

async function main() {
  const chromePath = findChrome();
  if (!chromePath) throw new Error('找不到 Chrome / Chromium，请设置 CHROME_PATH');
  const { server, port } = await startServer();
  const base = `http://127.0.0.1:${port}`;
  const userDataDir = mkdtempSync(path.join(os.tmpdir(), 'smoke-chrome-'));
  const chrome = spawn(chromePath, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    '--hide-scrollbars', '--mute-audio', '--disable-background-networking', '--disable-sync',
    '--window-size=1280,900', '--remote-debugging-port=0', `--user-data-dir=${userDataDir}`, 'about:blank',
  ], { stdio: 'ignore' });

  let cdp;
  try {
    let wsUrl = '';
    for (let i = 0; i < 120 && !wsUrl; i++) {
      const f = path.join(userDataDir, 'DevToolsActivePort');
      if (existsSync(f)) {
        const lines = readFileSync(f, 'utf8').trim().split('\n');
        const devPort = Number(lines[0]);
        if (devPort) {
          try {
            const list = await (await fetch(`http://127.0.0.1:${devPort}/json/list`)).json();
            wsUrl = list.find((t) => t.type === 'page')?.webSocketDebuggerUrl || '';
          } catch {}
        }
      }
      if (!wsUrl) await sleep(120);
    }
    if (!wsUrl) throw new Error('Chrome DevTools 未就绪');

    cdp = new CDP(wsUrl);
    await cdp.connect();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    // 项目页下载 CTA 会按 macOS 识别主下载包；无头 Linux 浏览器里显式模拟 Mac 环境
    await cdp.send('Emulation.setUserAgentOverride', {
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
      platform: 'MacIntel',
    }).catch(() => {});

    const state = { phase: 'boot', exceptions: [], consoleErrors: [], badResponses: [], failedRequests: [], requests: new Map(), codeBytes: 0, trackCode: false };
    cdp.on('Runtime.exceptionThrown', (p) => {
      const d = p.exceptionDetails;
      state.exceptions.push(`${state.phase}: ${d.exception?.description || d.text}`);
    });
    cdp.on('Runtime.consoleAPICalled', (p) => {
      if (p.type !== 'error') return;
      const text = p.args.map((a) => a.value ?? a.description ?? '').join(' ');
      if (/giscus/i.test(text)) return;
      state.consoleErrors.push(`${state.phase}: ${text.slice(0, 240)}`);
    });
    cdp.on('Network.requestWillBeSent', (p) => {
      state.requests.set(p.requestId, { url: p.request.url, type: p.type });
    });
    cdp.on('Network.responseReceived', (p) => {
      const url = p.response.url || '';
      if (!url.startsWith(base)) return;
      if (p.response.status >= 400) {
        const rel = new URL(url).pathname;
        if (!ALLOWED_404.includes(rel)) state.badResponses.push(`${state.phase}: ${p.response.status} ${rel}`);
      }
    });
    cdp.on('Network.loadingFinished', (p) => {
      const meta = state.requests.get(p.requestId);
      if (!meta) return;
      if (state.trackCode && meta.url.startsWith(base) && (meta.type === 'Script' || meta.type === 'Stylesheet' || /\.(css|js)(\?|$)/.test(meta.url))) {
        state.codeBytes += p.encodedDataLength || 0;
      }
    });
    cdp.on('Network.loadingFailed', (p) => {
      const meta = state.requests.get(p.requestId);
      if (meta && meta.url.startsWith(base)) state.failedRequests.push(`${state.phase}: ${meta.url.replace(base, '')} ${p.errorText || ''}`);
    });

    async function navigate(route, settle = 900, newDoc = true) {
      state.phase = route;
      if (newDoc) {
        await cdp.send('Page.navigate', { url: base + route });
      } else {
        await cdp.eval(`goNav(${JSON.stringify(route.replace(/^#/, ''))})`);
      }
      await sleep(settle);
    }

    // ── 1. 首页 ──
    state.phase = 'home';
    state.trackCode = true;
    await cdp.send('Page.navigate', { url: base + '/' });
    await sleep(1600);
    state.trackCode = false;
    check('首页：首页区块激活', await cdp.eval(`document.getElementById('pg-home').classList.contains('on')`));
    check('首页：文章列表 5 篇', (await cdp.eval(`document.querySelectorAll('#plist .pi').length`)) === 5);
    check('首页：hero 最新动态小字', await cdp.eval(`/最新：/.test(document.getElementById('hero-latest').textContent)`));
    check('首页：hero 主 CTA', await cdp.eval(`!!document.querySelector('.hero-cta')`));
    check('首页：移动底栏 5 个入口', (await cdp.eval(`document.querySelectorAll('#mobile-tabbar [data-mnav]').length`)) === 5);
    check('首页：鱼彩蛋已挂载', await cdp.eval(`!!document.getElementById('fish-pet')`));
    check('首页：JS+CSS 传输体积在预算内', state.codeBytes <= HOME_CODE_BUDGET, `${(state.codeBytes / 1024).toFixed(1)} KB / ${(HOME_CODE_BUDGET / 1024).toFixed(0)} KB`);
    check('无第三方统计：首屏不加载任何外部脚本', await cdp.eval(`Array.from(document.scripts).every(function(s){return !s.src || new URL(s.src).origin === location.origin})`));
    check('懒加载：首屏不加载编辑器/图解/实验室脚本', await cdp.eval(`typeof showTrial === 'undefined' && typeof editPost === 'undefined' && !document.querySelector('script[data-feature]')`));

    // 鱼彩蛋：连点 5 次
    const fish = await cdp.eval(`(function(){var f=document.getElementById('fish-pet');for(var i=0;i<5;i++)f.click();return {say:f.querySelector('.fish-say').textContent,on:f.querySelector('.fish-say').classList.contains('on'),bubbles:document.querySelectorAll('.fish-bubble').length};})()`);
    check('鱼彩蛋：连点 5 次出彩蛋句与气泡', fish.on && /彩蛋/.test(fish.say) && fish.bubbles > 0, fish.say.slice(0, 18));

    // 主题切换
    const theme = await cdp.eval(`(function(){var before=document.documentElement.classList.contains('dark');toggleDark();return new Promise(function(res){setTimeout(function(){var mid=document.documentElement.classList.contains('dark')!==before;toggleDark();setTimeout(function(){res({mid:mid,end:document.documentElement.classList.contains('dark')===before});},600);},600);});})()`);
    check('主题切换：日/夜往返正常', theme.mid && theme.end);

    // ── 2. 动态时间线 ──
    state.phase = 'life';
    await cdp.eval(`goNav('life')`);
    await sleep(700);
    const life = await cdp.eval(`({on:document.getElementById('pg-life').classList.contains('on'),items:document.querySelectorAll('#release-list .tl-item').length,chips:document.querySelectorAll('#timeline-filters .tl-chip').length})`);
    check('动态：统一时间线渲染', life.on && life.items >= 8, `${life.items} 条 / ${life.chips} 个筛选`);
    const filtered = await cdp.eval(`(function(){setTimelineFilter('caiyu-mac');var items=[].slice.call(document.querySelectorAll('#release-list .tl-item'));var ok=items.length===5&&items.every(function(i){return i.id.indexOf('rel-caiyu-mac-')===0});setTimelineFilter('all');return {ok:ok,n:items.length};})()`);
    check('动态：按项目筛选（菜鱼 Mac 小助手 5 条）', filtered.ok, `${filtered.n} 条`);

    // ── 3. 项目列表 / 对照表 ──
    state.phase = 'projects';
    await cdp.eval(`goNav('projects')`);
    await sleep(700);
    const proj = await cdp.eval(`({cards:document.querySelectorAll('#project-content .project-card').length,rows:document.querySelectorAll('.project-compare tbody tr').length,dl:document.querySelectorAll('.project-compare .cmp-dl').length})`);
    check('项目列表：5 张卡片 + 4 行对照表', proj.cards === 5 && proj.rows === 4 && proj.dl >= 3, `cards ${proj.cards} / rows ${proj.rows} / dl ${proj.dl}`);

    // ── 4. 项目详情（菜鱼 Mac 小助手） ──
    state.phase = 'project-caiyu-mac';
    await cdp.eval(`goNav('project-caiyu-mac')`);
    await sleep(800);
    const detail = await cdp.eval(`(function(){
      var cta=document.querySelector('.cta-main');
      var ld=document.getElementById('ld-project');
      var ldj=null; try{ldj=JSON.parse(ld.textContent)}catch(e){}
      return {
        h1: (document.querySelector('#project-content h1.page-title')||{}).textContent||'',
        ctaHref: cta?cta.getAttribute('href'):'',
        ctaText: cta?cta.textContent:'',
        trust: (document.querySelector('.trust-bar')||{}).textContent||'',
        rn: document.querySelectorAll('#release-notes .rn-card').length,
        rnOpen: document.querySelectorAll('#release-notes .rn-card[open] .rn-body li').length,
        rnLead: (document.querySelector('#release-notes .rn-card[open] .rn-lead')||{}).textContent||'',
        assets: document.querySelectorAll('#project-downloads .asset-link').length,
        note: (document.querySelector('#project-downloads .download-note')||{}).textContent||'',
        og: (document.querySelector('meta[property="og:image"]')||{}).content||'',
        ldType: ldj&&ldj['@type'],
        ldVer: ldj&&ldj.softwareVersion,
        bar: !!document.querySelector('.mobile-dl-bar a')
      };
    })()`);
    check('项目详情：下载主按钮识别 macOS 并指向 arm64 安装包', /\.dmg($|\?)/i.test(detail.ctaHref) && /arm64/i.test(detail.ctaHref) && /macOS 版/.test(detail.ctaText), detail.ctaText.trim());
    check('项目详情：信任条（版本数/最近更新/下载次数）', /5\s*个版本/.test(detail.trust) && /次/.test(detail.trust), detail.trust.replace(/\s+/g, ' ').trim().slice(0, 60));
    check('项目详情：Release Notes 结构化卡片', detail.rn === 5 && detail.rnOpen >= 2 && detail.rnLead.length > 8, `${detail.rn} 张，首张 ${detail.rnOpen} 条要点`);
    check('项目详情：下载区含系统要求与多资产', detail.assets >= 2 && /macOS 13\+/.test(detail.note), `${detail.assets} 个资产`);
    const expectVer = await cdp.eval(`(function(){try{return projectList.find(function(p){return p.repo==='caiyu-mac'}).releases[0].tag.replace(/^v/,'')}catch(e){return ''}})()`);
    check('项目详情：专属 OG 图 + SoftwareApplication JSON-LD', /og\/projects-caiyu-mac\.png$/.test(detail.og) && detail.ldType === 'SoftwareApplication' && expectVer && detail.ldVer === expectVer, `v${detail.ldVer}`);
    check('项目详情：移动端悬浮下载条存在', detail.bar);

    // 三端项目（照片小助手）：系统要求 + Release Notes 解析
    state.phase = 'project-photo-index';
    await cdp.eval(`goNav('project-photo-index')`);
    await sleep(700);
    const photo = await cdp.eval(`({note:(document.querySelector('#project-downloads .download-note')||{}).textContent||'', rn:document.querySelectorAll('#release-notes .rn-card').length, lead:(document.querySelector('#release-notes .rn-lead')||{}).textContent||'', sub:(document.querySelector('.cta-sub')||{}).textContent||''})`);
    check('照片小助手：三端下载 + 系统要求 + Release Notes 解析', /macOS 13\+/.test(photo.note) && photo.rn === 5 && photo.lead.length > 6 && /macOS 13\+/.test(photo.sub), photo.lead.slice(0, 26));

    // ── 5. 实验室与 #lab/<id> 深链 ──
    state.phase = 'lab';
    await cdp.eval(`goNav('lab')`);
    await sleep(1500);
    const lab = await cdp.eval(`({cards:document.querySelectorAll('#lab-list .lab-card').length})`);
    check('实验室：按需加载后 7 个实验卡', lab.cards === 7, `${lab.cards} 张`);
    state.phase = 'lab-aurora';
    await cdp.eval(`goNav('lab/aurora')`);
    await sleep(900);
    const labDeep = await cdp.eval(`({open:document.getElementById('lab-overlay').open, hash:location.hash, title:(document.getElementById('lab-ov-title')||{}).textContent||''})`);
    check('实验室：深链 #lab/aurora 直达并打开实验', labDeep.open && labDeep.hash === '#lab/aurora' && labDeep.title.length > 0, `${labDeep.title} ${labDeep.hash}`);
    await cdp.eval(`closeLabOverlay()`);
    await sleep(400);
    check('实验室：关闭后地址回到 #lab', (await cdp.eval(`location.hash`)) === '#lab');

    // ── 6. ⌘K 全站搜索 ──
    state.phase = 'cmd';
    await cdp.eval(`openCmd()`);
    await sleep(600);
    const cmd = await cdp.eval(`(function(){
      var inp=document.getElementById('cmd-input');
      function q(v){inp.value=v;inp.dispatchEvent(new Event('input'));return document.getElementById('cmd-results').innerHTML;}
      var lab=q('极光');
      var guide=q('今日速览');
      var proj=q('照片小助手');
      var tag=q((posts[0].tags||['mac'])[0]);
      var post=q('农历');
      closeCmd();
      return {lab:/极光网格/.test(lab)&&/交互实验/.test(lab), guide:/产品图解/.test(guide), proj:/项目 · photo-index/.test(proj), tag:/标签/.test(tag), post:/cmd-item/.test(post)};
    })()`);
    check('⌘K：搜实验', cmd.lab);
    check('⌘K：搜产品图解（四款助手 100 项）', cmd.guide);
    check('⌘K：搜项目', cmd.proj);
    check('⌘K：搜标签', cmd.tag);
    check('⌘K：搜文章', cmd.post);
    // 从 ⌘K 打开图解深链
    state.phase = 'cmd-guide';
    await cdp.eval(`openCmd(); var i=document.getElementById('cmd-input'); i.value='今日速览'; i.dispatchEvent(new Event('input')); document.querySelector('#cmd-results .cmd-item').click();`);
    await sleep(1400);
    const tour = await cdp.eval(`({open:document.getElementById('tryout').open, search:location.search})`);
    check('⌘K：图解条目直达产品图解弹窗（?tour=…&i=…）', tour.open && /tour=calendar_helper/.test(tour.search) && /i=1(&|$)/.test(tour.search), tour.search);
    await cdp.eval(`(function(){var d=document.getElementById('tryout');if(d.open)d.close();})()`);
    await sleep(300);

    // ── 7. 文章页（静态）13：导读卡 + 农历 Demo + 视频块 + 系列进度 ──
    state.phase = '/posts/13/';
    await cdp.send('Page.navigate', { url: base + '/posts/13/' });
    await sleep(1300);
    const post13 = await cdp.eval(`(function(){
      var ms=document.querySelector('[data-demo="lunar-birthday"] [data-lunar="month"]');
      var ds=document.querySelector('[data-demo="lunar-birthday"] [data-lunar="day"]');
      var leap=document.querySelector('[data-demo="lunar-birthday"] [data-lunar="leap"]');
      var before=document.querySelectorAll('.demo-year')[1].textContent;
      ms.value='1';ds.value='1';ms.dispatchEvent(new Event('change'));
      var afterJan=document.querySelectorAll('.demo-year')[1].textContent;
      ms.value='6';ds.value='1';leap.checked=true;leap.dispatchEvent(new Event('change'));
      var leap2025=document.querySelectorAll('.demo-year')[0].textContent;
      var lds=[];document.querySelectorAll('script[type="application/ld+json"]').forEach(function(s){try{lds.push(JSON.parse(s.textContent))}catch(e){}});
      var graph=null;lds.forEach(function(x){if(x['@graph'])graph=x['@graph']});
      var types=graph?graph.map(function(x){return x['@type']}):[];
      return {
        h1: document.querySelectorAll('h1').length,
        tldr: !!document.querySelector('.post-tldr'),
        tldrLabel: (document.querySelector('.post-tldr .pt-label')||{}).textContent||'',
        years: document.querySelectorAll('.demo-year').length,
        demoChanged: before!==afterJan && /2 月 17 日/.test(afterJan),
        leapOk: /7 月 25 日/.test(leap2025),
        nowCells: document.querySelectorAll('.demo-year.is-now').length,
        videoLink: !!document.querySelector('figure.fig-video .image-zoom[data-video-zoom]'),
        videoPoster: (document.querySelector('figure.fig-video img')||{}).src||'',
        snav: !!document.querySelector('.series-nav .snav-bar i, .post-series-nav .psn-bar i'),
        ldTypes: types.join(','),
        giscusBtn: !!document.querySelector('[data-post-comments]')
      };
    })()`);
    check('文章 13：单 h1 + 30 秒导读卡', post13.h1 === 1 && post13.tldr && /导读/.test(post13.tldrLabel), post13.tldrLabel);
    check('文章 13：农历生日 Demo 12 格、可切换、闰六月正确', post13.years === 12 && post13.demoChanged && post13.leapOk, `now ${post13.nowCells}`);
    // 文章 13 已改版为图集：逐屏滚动触发懒加载，检查图片全部正常加载、竖图套用手机比例
    const pageH = await cdp.eval(`document.documentElement.scrollHeight`);
    for (let y = 0; y <= pageH; y += 600) { await cdp.eval(`window.scrollTo(0, ${y})`); await sleep(140); }
    await cdp.eval(`window.scrollTo(0, document.documentElement.scrollHeight); document.querySelectorAll('#pdetail .gal-card img').forEach(function(i){ i.loading='eager'; })`);
    await sleep(1800);
    const gal = await cdp.eval(`(function(){var imgs=[].slice.call(document.querySelectorAll('#pdetail .gal-card img'));return {n:imgs.length, ok:imgs.filter(function(i){return i.complete&&i.naturalWidth>0}).length, portrait:document.querySelectorAll('#pdetail .gal-card.portrait').length};})()`);
    check('文章 13：图集图片全部加载 · 竖图自动收窄为手机比例', gal.n >= 6 && gal.ok === gal.n && gal.portrait >= 1, `${gal.ok}/${gal.n} 张，竖图 ${gal.portrait}`);
    check('文章 13：系列导航进度条 + @graph JSON-LD', post13.snav && /BlogPosting/.test(post13.ldTypes) && /BreadcrumbList/.test(post13.ldTypes), post13.ldTypes);
    check('文章 13：评论入口（滚动自动加载钩子已挂）', post13.giscusBtn && (await cdp.eval(`typeof scheduleCommentsAutoLoad === 'function'`)));
    const share = await cdp.eval(`(function(){var b=document.querySelector('.share-btn');if(!b)return {ok:false};b.click();var m=document.getElementById('share-menu');var items=m?m.querySelectorAll('[data-share]').length:0;closeShareMenu();return {ok:items>=4&&!document.getElementById('share-menu'),items:items,md:!!document.querySelector('.post-md-link'),picture:!!document.querySelector('#pdetail picture source[type="image/webp"]')};})()`);
    check('文章 13：分享菜单（复制链接/高亮/分享图/微博/X）与 MD 链接、WebP picture', share.ok && share.md && share.picture, `${share.items} 项`);

    // 文章 11：面试时间线 Demo
    state.phase = '/posts/11/';
    await cdp.send('Page.navigate', { url: base + '/posts/11/' });
    await sleep(1200);
    const iv = await cdp.eval(`(function(){
      var nodes=document.querySelectorAll('.post-demo[data-demo="interview-timeline"] .iv-node');
      var stat0=document.querySelector('[data-iv="stat"]').textContent;
      if(nodes[2])nodes[2].click();
      var stat1=document.querySelector('[data-iv="stat"]').textContent;
      document.querySelector('[data-iv="add"]').click();
      return {n0:nodes.length, stat0:stat0, stat1:stat1, n1:document.querySelectorAll('.iv-node').length};
    })()`);
    check('文章 11：面试时间线 Demo（切换状态 + 加一轮）', iv.n0 === 3 && /通过 2/.test(iv.stat0) && /通过 3/.test(iv.stat1) && iv.n1 === 4, iv.stat1);

    // ── 8. 404：旧文章重定向 + 可玩 404 页 ──
    state.phase = '/posts/5/';
    await cdp.send('Page.navigate', { url: base + '/posts/5/' });
    await sleep(1500);
    const redirected = await cdp.eval(`({path:location.pathname, title:document.title, h1:document.querySelectorAll('h1').length})`);
    check('旧文章 /posts/5/ 自动跳到 /posts/13/', redirected.path === '/posts/13/' && redirected.h1 === 1, redirected.path);

    state.phase = '/no-such-page/';
    await cdp.send('Page.navigate', { url: base + '/no-such-page/' });
    await sleep(700);
    const p404 = await cdp.eval(`(function(){var f=document.getElementById('lost-fish');if(!f)return {ok:false};f.click();f.click();f.click();return {ok:true,say:document.getElementById('fishSay').textContent,on:document.getElementById('fishSay').classList.contains('on'),pulse:document.getElementById('homeBtn').classList.contains('pulse'),random:!!document.getElementById('randomBtn')};})()`);
    check('404 页：小鱼可摸、第三次给回首页按钮加光圈、有随机文章', p404.ok && p404.on && p404.pulse && p404.random, p404.say || '');
    state.phase = '404-random';
    await cdp.eval(`document.getElementById('randomBtn').click()`);
    await sleep(1400);
    const rand = await cdp.eval(`({path:location.pathname, h1:document.querySelectorAll('h1').length})`);
    check('404 页：随机看一篇跳到真实文章', /^\/posts\/(13|11|10|7|8)\/$/.test(rand.path) && rand.h1 === 1, rand.path);

    // ── 8.5 第二轮静态产物：标签/系列页、Markdown 孪生、llms-full、响应式图片 ──
    const tagHTML = await (await fetch(base + '/tags/macos/')).text();
    const tagPage = tagHTML.includes('<h1>#macOS</h1>') && tagHTML.includes('href="/tags/macos/feed.xml"') && !tagHTML.includes('http-equiv="refresh"') && /application\/rss\+xml[^>]+href="\/tags\/macos\/feed.xml"/.test(tagHTML);
    check('标签静态页：独立页面 + 独立 RSS + 不自动跳转', tagPage);
    const seriesHTML = await (await fetch(base + '/series/s3/')).text();
    check('系列静态页：独立页面 + 独立 RSS', seriesHTML.includes('我的开源项目') && seriesHTML.includes('/series/s3/feed.xml') && !seriesHTML.includes('http-equiv="refresh"'));
    const postHTML = await (await fetch(base + '/posts/13/')).text();
    check('文章页：Markdown alternate + 静态 WebP picture', postHTML.includes('rel="alternate" type="text/markdown" href="https://cykx-ok.github.io/posts/13.md"') && postHTML.includes('<picture><source type="image/webp"'));
    const md = await (await fetch(base + '/posts/13.md')).text();
    check('Markdown 孪生：frontmatter + 正文', md.startsWith('---\ntitle: "妈妈的生日') && md.includes('canonical: https://cykx-ok.github.io/posts/13/') && md.includes('## '));
    const llmsFull = await (await fetch(base + '/llms-full.txt')).text();
    check('llms-full.txt：收录全部已发布文章', llmsFull.includes('# 菜鱼博客 · 全站文章 Markdown 合集') && (llmsFull.match(/^# /gm) || []).length >= 6);
    const manifest = await (await fetch(base + '/content/images.json')).json();
    check('content/images.json：响应式变体清单可读', manifest.images && Object.keys(manifest.images).length >= 100 && manifest.images['/assets/trials/photo-index/face-search.webp'] ? Array.isArray(manifest.images['/assets/trials/photo-index/face-search.webp'].variants) : true);

    // SPA 深链：/#tag-<slug> 与 /#series-<id>
    state.phase = 'tag-macos';
    await cdp.send('Page.navigate', { url: base + '/#tag-macos' });
    await sleep(1400);
    const tagRoute = await cdp.eval(`({pg:(document.querySelector('.pg.on')||{}).id||'', n:document.querySelectorAll('#plist .pi').length, active:(document.querySelector('#tagbar .tag.sel')||{}).textContent||'', hash:location.hash})`);
    check('SPA 深链：/#tag-macos 自动筛选 macOS 文章', tagRoute.pg === 'pg-home' && tagRoute.n >= 1 && tagRoute.n <= 4 && /macOS/i.test(tagRoute.active), `${tagRoute.n} 篇`);
    state.phase = 'series-s3';
    await cdp.send('Page.navigate', { url: base + '/#series-s3' });
    await sleep(1200);
    const seriesRoute = await cdp.eval(`({pg:(document.querySelector('.pg.on')||{}).id||'', card:!!document.querySelector('.series-card[data-series="s3"]'), link:(document.querySelector('.series-card[data-series="s3"] .sc-static-link')||{}).getAttribute?document.querySelector('.series-card[data-series="s3"] .sc-static-link').getAttribute('href'):''})`);
    check('SPA 深链：/#series-s3 打开系列页并带静态系列页入口', seriesRoute.pg === 'pg-series' && seriesRoute.card && seriesRoute.link === '/series/s3/', seriesRoute.link);

    // ── 9. 全局错误汇总 ──
    await sleep(200);
    check('全局：0 个 JS 运行时异常', state.exceptions.length === 0, state.exceptions.slice(0, 3).join(' | '));
    check('全局：0 条控制台错误', state.consoleErrors.length === 0, state.consoleErrors.slice(0, 3).join(' | '));
    check('全局：0 个本地 4xx/5xx 响应', state.badResponses.length === 0, state.badResponses.slice(0, 3).join(' | '));
    check('全局：0 个本地请求失败', state.failedRequests.length === 0, state.failedRequests.slice(0, 3).join(' | '));
  } finally {
    if (cdp) cdp.close();
    try { chrome.kill('SIGKILL'); } catch {}
    server.close();
    if (!process.env.SMOKE_KEEP) { try { rmSync(userDataDir, { recursive: true, force: true }); } catch {} }
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${failed.length ? '✗' : '✓'} 冒烟测试 ${results.length - failed.length}/${results.length} 项通过`);
  if (failed.length) process.exit(1);
}

main().catch((err) => { console.error('smoke 运行失败：', err); process.exit(1); });
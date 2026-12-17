/* 实验室后台静默预加载：低优先级预热弹窗同款 URL；清单与文件均带内容哈希，更新自动失效旧缓存 */
var _labPreload = null;
function startLabPreloader() {
  if (_labPreload) return _labPreload;
  var M = null, by = {}, Q = [], active = 0, timer = 0, started = false, ready = null, boostRepo = '', ensureQ = [];
  var stat = { started: false, skipped: false, ready: false, total: 0, done: 0, items: 0, mode: 'idle', error: '' };

  function buildId() { return typeof blogVersion === 'function' ? blogVersion() : ((document.querySelector('meta[name="blog-build"]') || {}).content || ''); }
  function snapshot() { return { started: stat.started, skipped: stat.skipped, ready: stat.ready, total: stat.total, done: stat.done, items: stat.items, mode: stat.mode, error: stat.error }; }
  function status(force) {
    var box = document.getElementById('lab-preload');
    var s = snapshot();
    if (force) { try { document.dispatchEvent(new CustomEvent('lab-preload', { detail: s })); } catch (e) {} }
    if (!box) return;
    var label, st = 'loading', pct = s.total ? Math.round(s.done / s.total * 100) : 0;
    if (s.skipped) { label = '省流模式：图解按需加载'; st = 'idle'; pct = 0; }
    else if (!s.ready) { label = s.error ? '图解按需加载' : '正在读取图解清单…'; st = 'idle'; }
    else if (s.mode === 'done') { label = '体验已就绪 · ' + (s.items || s.total) + ' 项图解已后台预热'; st = 'ready'; pct = 100; }
    else if (s.error && !s.total) { label = '图解按需加载'; st = 'idle'; }
    else label = '后台静默预载 ' + s.done + ' / ' + s.total;
    var t = box.querySelector('.lab-preload-text'), bar = box.querySelector('.lab-preload-bar i');
    if (t) t.textContent = label;
    if (bar) bar.style.width = pct + '%';
    if (box.dataset.state !== st) box.dataset.state = st;
    box.setAttribute('aria-label', label);
  }
  function manifest(retry) {
    var id = buildId();
    return fetch('content/lab-manifest.json?v=' + encodeURIComponent(id || 'dev') + (retry ? '&r=' + Date.now() : ''), { cache: 'no-cache', priority: 'low' })
      .then(function (r) { if (!r.ok) throw Error(r.status); return r.json(); })
      .then(function (d) {
        if (!d || !d.files || !d.guides) throw Error('bad');
        if (id && d.build && d.build !== id && !retry) return manifest(true);
        return d;
      }).catch(function () { return null; });
  }
  function pick(meta) {
    if (!meta || meta.type !== 'image' || !meta.variants || !meta.variants.length) return meta && meta.url;
    // 与弹窗 srcset 的 sizes 规则保持一致：96vw（≤800px）或 min(68vw, 860px)，DPR 最高按 3 计
    var slot = innerWidth <= 800 ? innerWidth * 0.96 : Math.min(innerWidth * 0.68, 860);
    var want = slot * Math.min(devicePixelRatio || 1, 3);
    var best = '', bestW = 1e9, fallback = '', fallbackW = -1;
    meta.variants.forEach(function (v) {
      var w = Number(v.w) || 0;
      if (w >= want && w < bestW) { bestW = w; best = v.url; }
      if (w > fallbackW) { fallbackW = w; fallback = v.url; }
    });
    return best || fallback || meta.url;
  }
  function limit() { return (navigator.connection && navigator.connection.effectiveType === '3g' ? 2 : innerWidth <= 800 ? 3 : 4) + (boostRepo ? 1 : 0); }
  function add(d) {
    M = d;
    var repos = (d.products || []).map(function (p) { return p.repo; });
    Object.keys(d.guides || {}).forEach(function (r) { if (repos.indexOf(r) < 0) repos.push(r); });
    repos.forEach(function (repo) {
      var rows = d.guides[repo], files = d.files[repo];
      if (!Array.isArray(rows) || !files) return;
      stat.items += rows.length;
      var seen = {}, list = { image: [], gif: [], video: [] };
      rows.forEach(function (row) {
        var f = Array.isArray(row) ? row[2] : '';
        if (!f || seen[f] || !files[f]) return;
        seen[f] = true;
        var meta = files[f];
        var t = { r: repo, f: f, m: meta, u: pick(meta), s: 0 };
        list[meta.type === 'video' ? 'video' : meta.type === 'gif' ? 'gif' : 'image'].push(t);
      });
      var all = list.image.concat(list.gif, list.video);
      all.forEach(function (t) { t.list = list; });
      by[repo] = { all: all, buckets: list };
    });
    var rs = Object.keys(by), imgs = rs.map(function (r) { return by[r].buckets.image; });
    var max = imgs.reduce(function (n, l) { return Math.max(n, l.length); }, 0);
    for (var i = 0; i < max; i++) for (var j = 0; j < rs.length; j++) if (imgs[j][i]) Q.push(imgs[j][i]);
    ['gif', 'video'].forEach(function (type) { rs.forEach(function (r) { by[r].buckets[type].forEach(function (x) { Q.push(x); }); }); });
    stat.total = Q.length; stat.ready = true; stat.started = true; stat.mode = 'loading';
    if (boostRepo) boost(boostRepo);
    ensureQ.splice(0).forEach(function (x) { ensure(x.r, x.f); });
    status(true); tick(0);
  }
  function boost(repo) {
    if (!repo) return;
    boostRepo = repo;
    if (!M || !by[repo]) return;
    var front = [], rest = [], pending = 0;
    Q.forEach(function (t) { if (t.s === 0) { pending++; (t.r === repo ? front : rest).push(t); } });
    if (!pending) return;
    Q = front.concat(rest);
    stat.mode = 'loading'; tick(0);
  }
  function ensure(repo, file) {
    if (!M) { if (repo && file) ensureQ.push({ r: repo, f: file }); return; }
    var g = by[repo];
    if (!g) return;
    for (var i = 0; i < g.all.length; i++) {
      var t = g.all[i];
      if (t.f !== file) continue;
      if (t.s === 1 || t.s === 2) return;
      if (t.s === 3) { t.s = 0; t.u = pick(t.m); }
      var idx = Q.indexOf(t);
      if (idx > 0) { Q.splice(idx, 1); Q.unshift(t); }
      stat.mode = 'loading'; tick(0); return;
    }
  }
  function tick(delay) {
    if (timer) return;
    timer = setTimeout(function () { timer = 0; pump(); }, delay == null ? 60 : delay);
  }
  function pump() {
    if (!M || stat.skipped) return;
    if (document.hidden) { stat.mode = 'paused'; return; }
    var lim = limit();
    while (active < lim) {
      var next = null;
      for (var i = 0; i < Q.length; i++) if (Q[i].s === 0) { next = Q[i]; break; }
      if (!next) break;
      run(next);
    }
    for (var k = 0; k < Q.length; k++) if (Q[k].s === 0 || Q[k].s === 2) { if (!active) tick(110); return; }
    if (stat.mode !== 'done') { stat.mode = 'done'; status(true); }
  }
  function run(t) {
    t.s = 2; active++;
    fetch(t.u, { priority: 'low', credentials: 'same-origin' })
      .then(function (r) { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); })
      .then(function () { t.s = 1; stat.done++; status(stat.done % 4 === 0 || stat.done === stat.total); })
      .catch(function () { t.s = 3; stat.error = stat.error || 'fetch'; status(false); })
      .then(function () { active = Math.max(0, active - 1); tick(0); });
  }
  function init() {
    if (started) return;
    started = true; stat.started = true;
    var c = navigator.connection || {}, low = false;
    try { low = matchMedia('(prefers-reduced-data: reduce)').matches; } catch (e) {}
    if (c.saveData || low || /^(slow-2g|2g)$/.test(c.effectiveType || '')) {
      stat.skipped = true; stat.mode = 'skipped'; ready = Promise.resolve(null); status(true); return;
    }
    stat.mode = 'manifest';
    ready = manifest(false).then(function (d) {
      if (!d) { stat.error = 'manifest'; stat.mode = 'idle'; status(true); return null; }
      add(d); return d;
    });
  }
  var api = {
    start: function () { init(); return api; }, boost: boost, ensure: ensure,
    getMeta: function (r, f) { return M && M.files && M.files[r] ? M.files[r][f] || null : null; },
    getGuide: function (r) { return M && M.guides ? M.guides[r] || null : null; },
    whenReady: function () { if (!started) init(); return ready || Promise.resolve(null); },
    stats: snapshot,
  };
  document.addEventListener('pointerover', function (e) { var t = e.target && e.target.closest && e.target.closest('[data-try]'); if (t && t.dataset.try) boost(t.dataset.try); }, { passive: true });
  document.addEventListener('focusin', function (e) { var t = e.target && e.target.closest && e.target.closest('[data-try]'); if (t && t.dataset.try) boost(t.dataset.try); });
  document.addEventListener('click', function (e) { var t = e.target && e.target.closest && e.target.closest('[data-try]'); if (t && t.dataset.try) boost(t.dataset.try); }, true);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { if (stat.mode === 'loading') stat.mode = 'paused'; }
    else if (stat.mode === 'paused') { stat.mode = 'loading'; tick(0); }
  });
  window.addEventListener('pagehide', function () { if (timer) { clearTimeout(timer); timer = 0; } });
  _labPreload = api; window.__labPreload = api;
  init();
  return api;
}

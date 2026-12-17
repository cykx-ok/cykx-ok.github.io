/* 菜鱼伴侣核心：记录指针位置供主题切换圆扩散使用；视觉、眼神、拖拽、点击彩蛋立即生效 */
var lastPointerX = null;
var lastPointerY = null;
document.addEventListener('pointerdown', function (e) {
  lastPointerX = e.clientX;
  lastPointerY = e.clientY;
}, true);

(function () {
  var KEY = 'cykx-fish-v1';
  var LEVELS = [0, 30, 80, 150, 250, 380, 560, 800];
  var OUTFITS = { '': '原生态', bow: '蝴蝶结', hat: '草帽', shades: '墨镜', sleepcap: '睡帽', crown: '皇冠' };
  var SKINS = { aqua: '晴空', sunset: '落日', deep: '深海', sakura: '樱花' };
  var DEF = {
    xp: 0, bond: 0, hunger: 72, energy: 78, mood: 70, fedAt: 0, energyAt: 0, outfit: '', skin: 'aqua',
    x: null, y: null, clicks: 0, pets: 0, plays: 0, feeds: 0, streak: 1, lastSeenDay: '', lastVisit: 0, ach: [], labReady: false,
  };
  var state = (function () {
    var d = {};
    try { d = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) {}
    var s = Object.assign({}, DEF);
    Object.keys(DEF).forEach(function (k) { if (d[k] != null) s[k] = d[k]; });
    if (!OUTFITS.hasOwnProperty(s.outfit)) s.outfit = '';
    if (!SKINS.hasOwnProperty(s.skin)) s.skin = 'aqua';
    if (!Array.isArray(s.ach)) s.ach = [];
    if (!s.fedAt) s.fedAt = Date.now();
    if (!s.energyAt) s.energyAt = Date.now();
    return s;
  })();

  var host, hit, menuBtn, say, bubbles, particles, ripple, badge;
  var sayTimer = 0, moodTimer = 0, saveTimer = 0, bounceTimer = 0;
  var count = 0, plus = null, fishRect = null;
  var reduced = false;
  try { reduced = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function levelFor(xp) { var n = 1; for (var i = 1; i < LEVELS.length; i++) if (xp >= LEVELS[i]) n = i + 1; return n; }
  function stageFor(n) { return n >= 7 ? '菜鱼王' : n >= 5 ? '灵鱼' : n >= 3 ? '菜鱼' : '小鱼苗'; }
  function levelInfo() {
    var n = levelFor(Number(state.xp) || 0), cur = LEVELS[n - 1] || 0, next = LEVELS[n] || cur;
    return {
      level: n, stage: stageFor(n), cur: cur, next: next,
      pct: next > cur ? Math.min(100, Math.round(((state.xp - cur) / (next - cur)) * 100)) : 100,
    };
  }
  function flush() { clearTimeout(saveTimer); saveTimer = 0; try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  function save() { if (!saveTimer) saveTimer = setTimeout(flush, 180); }
  function emit() {
    try { document.dispatchEvent(new CustomEvent('fish-change', { detail: { state: state, info: levelInfo() } })); } catch (e) {}
  }
  function refreshHUD() {
    if (!host) return;
    var info = levelInfo();
    host.dataset.stage = info.stage;
    host.dataset.skin = state.skin;
    host.dataset.outfit = state.outfit || '';
    badge.textContent = 'Lv.' + info.level;
    hit.setAttribute('aria-label', '菜鱼 Lv.' + info.level + ' ' + info.stage + '，点我互动');
    emit();
  }

  function speak(text, ms) {
    if (!say) return;
    say.textContent = text;
    say.classList.add('on');
    clearTimeout(sayTimer);
    sayTimer = setTimeout(function () { say.classList.remove('on'); }, ms || Math.min(5200, Math.max(3000, text.length * 110)));
  }
  function spit(n) {
    if (!bubbles) return;
    n = n || 3;
    while (bubbles.children.length > 18) bubbles.firstChild.remove();
    for (var i = 0; i < n; i++) {
      var b = document.createElement('i');
      b.className = 'fish-bubble';
      var sz = 4 + Math.random() * 5;
      b.style.cssText = 'left:' + (30 + Math.random() * 26) + 'px;width:' + sz + 'px;height:' + sz + 'px;animation-delay:' + (i * 0.11) + 's';
      bubbles.appendChild(b);
      (function (node) { setTimeout(function () { node.remove(); }, 1400); })(b);
    }
  }
  function rippleFx() {
    if (!ripple || reduced) return;
    ripple.classList.remove('go'); void ripple.offsetWidth; ripple.classList.add('go');
  }
  function bounce() {
    host.classList.remove('bouncing'); void host.offsetWidth; host.classList.add('bouncing');
    clearTimeout(bounceTimer);
    bounceTimer = setTimeout(function () { host.classList.remove('bouncing'); }, 520);
  }
  function setMood(mood, ms) {
    if (!host) return;
    clearTimeout(moodTimer);
    host.dataset.mood = mood || 'normal';
    if (ms) moodTimer = setTimeout(function () { host.dataset.mood = host.classList.contains('is-sleeping') ? 'sleeping' : 'normal'; }, ms);
  }
  function addXP(n) {
    state.xp = Math.max(0, (Number(state.xp) || 0) + (Number(n) || 0));
    refreshHUD(); save();
  }
  function contextLine() { return '今天的博客，是菜鱼一个字一个字敲出来的 🐟'; }

  function doPet(fromHost) {
    host.classList.remove('is-drowsy', 'is-sleeping');
    bounce(); rippleFx(); spit(fromHost ? 3 : 4);
    state.pets++;
    state.mood = clamp((Number(state.mood) || 0) + 2, 0, 100);
    state.bond = Math.max(0, (Number(state.bond) || 0) + (fromHost ? 1 : 2));
    if (api.fx) api.fx('heart', fromHost ? 1 : 2);
    if (fromHost) {
      state.clicks++; count++;
      if (count >= 5) {
        count = 0; setMood('dizzy', 1800);
        speak('你居然连点了我 5 次！彩蛋：这个站是菜鱼一个字一个字敲出来的 🐟', 4500);
      } else if (count === 2) {
        setMood('curious', 1700); speak(api.contextLine ? api.contextLine() : contextLine());
      } else {
        setMood('happy', 1000);
        if (state.clicks === 1) speak('嗨，我是菜鱼，住在网站左下角 🐟');
      }
    } else {
      setMood('love', 1400); speak('好舒服…再摸一下下。');
    }
    addXP(fromHost ? 1 : 3); save();
  }

  function updateRect(x, y) {
    if (!host) return;
    var r = host.getBoundingClientRect();
    fishRect = { left: x != null ? x : r.left, top: y != null ? y : r.top, width: r.width, height: r.height };
  }
  function applyPos() {
    if (state.x == null || state.y == null) return;
    var r = host.getBoundingClientRect(), w = r.width || 68, h = r.height || 54;
    var x = clamp(Number(state.x), 6, Math.max(6, innerWidth - w - 6));
    var y = clamp(Number(state.y), 6, Math.max(6, innerHeight - h - 6));
    host.style.left = x + 'px'; host.style.top = y + 'px'; host.style.bottom = 'auto';
    updateRect(x, y);
  }
  function loadPlus() {
    if (window.__FISH_PLUS__) return Promise.resolve(true);
    if (plus) return plus;
    if (typeof loadFeature !== 'function' || !menuBtn) return Promise.resolve(false);
    menuBtn.setAttribute('aria-busy', 'true');
    plus = loadFeature('fish', 'js/fish.min.js?v=' + blogBuild, ['css/fish.min.css?v=' + blogBuild])
      .then(function () { menuBtn.removeAttribute('aria-busy'); return !!(window.__FISH_PLUS__); })
      .catch(function () { menuBtn.removeAttribute('aria-busy'); plus = null; speak('小管家还在路上，再点一次试试～', 2600); return false; });
    return plus;
  }
  function openPanel() {
    loadPlus().then(function (ok) { if (ok && window.__FISH_PLUS__) window.__FISH_PLUS__.open(); });
  }

  function buildHost() {
    host = document.createElement('div');
    host.id = 'fish-pet';
    host.setAttribute('role', 'group');
    host.setAttribute('aria-label', '菜鱼伴侣');
    host.dataset.mood = 'normal';
    host.dataset.skin = state.skin;
    host.dataset.outfit = state.outfit || '';
    host.innerHTML =
      '<div class="fish-say" role="status" aria-live="polite"></div>' +
      '<div class="fish-bubbles" aria-hidden="true"></div>' +
      '<div class="fish-particles" aria-hidden="true"></div>' +
      '<div class="fish-ripple" aria-hidden="true"></div>' +
      '<span class="fish-badge" aria-hidden="true">Lv.1</span>' +
      '<button type="button" class="fish-hit">' +
        '<svg class="fish-svg" viewBox="0 0 80 62" aria-hidden="true">' +
          '<ellipse class="fish-shadow" cx="41" cy="56" rx="17" ry="3.2"/>' +
          '<g class="fish-rig">' +
            '<path class="fish-tail" d="M23 32 C16 23 9 17 5 11 C10 23 10 41 5 53 C12 47 18 40 23 32 Z"/>' +
            '<path class="fish-tail fish-tail-lower" d="M23 32 C16 34 10 38 7 43 C12 43 19 40 23 32 Z"/>' +
            '<path class="fish-fin fish-fin-back" d="M29 17 Q33 6 43 14 Q39 14 36 19 Z"/>' +
            '<path class="fish-body" d="M20 32 C25 15 46 10 61 25 C67 31 67 35 61 41 C46 54 25 48 20 32 Z"/>' +
            '<path class="fish-belly" d="M28 37 C37 46 51 44 61 36 C54 49 34 51 28 37 Z"/>' +
            '<path class="fish-fin fish-fin-top" d="M36 15 Q45 3 53 17 Q45 14 40 19 Z"/>' +
            '<path class="fish-fin fish-fin-side" d="M39 32 Q47 43 33 41 Q38 38 39 32 Z"/>' +
            '<g class="fish-face">' +
              '<circle class="fish-eye-white" cx="55" cy="27" r="5.8"/>' +
              '<g class="fish-pupil"><circle class="fish-eye-pupil" cx="56.4" cy="27.4" r="2.9"/><circle class="fish-eye-shine" cx="57.5" cy="26.2" r="1"/></g>' +
              '<path class="fish-eye-closed" d="M50 27 Q55 31 60 27"/>' +
              '<path class="fish-mouth" d="M65 34 q4 1.5 0 3.5"/>' +
              '<ellipse class="fish-mouth-open" cx="66" cy="36" rx="2.4" ry="1.9"/>' +
              '<ellipse class="fish-cheek" cx="59" cy="37" rx="3.4" ry="2"/>' +
            '</g>' +
          '</g>' +
          '<g class="fish-accessories"></g>' +
        '</svg>' +
      '</button>' +
      '<button type="button" class="fish-menu-btn" aria-label="打开菜鱼小管家" title="菜鱼小管家" aria-haspopup="dialog"><span></span><span></span><span></span></button>';
    document.body.appendChild(host);
    hit = host.querySelector('.fish-hit');
    menuBtn = host.querySelector('.fish-menu-btn');
    say = host.querySelector('.fish-say');
    bubbles = host.querySelector('.fish-bubbles');
    particles = host.querySelector('.fish-particles');
    ripple = host.querySelector('.fish-ripple');
    badge = host.querySelector('.fish-badge');
  }

  var api = {
    KEY: KEY, LEVELS: LEVELS, OUTFITS: OUTFITS, SKINS: SKINS, state: state,
    levelFor: levelFor, stageFor: stageFor, levelInfo: levelInfo,
    addXP: addXP, addBond: function (n) { state.bond = Math.max(0, (Number(state.bond) || 0) + (Number(n) || 0)); save(); },
    save: save, saveNow: flush, refresh: refreshHUD, emit: emit, speak: speak, spit: spit,
    bounce: bounce, pet: function () { doPet(false); }, setMood: setMood, refreshBadge: refreshHUD,
    openPanel: openPanel, loadPlus: loadPlus, fx: null, contextLine: null, syncRect: function () { updateRect(); }, host: null,
  };

  function mount() {
    buildHost();
    api.host = host;
    if (state.x != null && state.y != null) applyPos();
    refreshHUD(); updateRect();

    host.addEventListener('click', function (e) {
      if (e.target && e.target.closest && (e.target.closest('.fish-menu-btn') || e.target.closest('.fish-game-bubble'))) return;
      doPet(true);
    });
    menuBtn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); openPanel(); });
    menuBtn.addEventListener('pointerenter', function () { loadPlus(); }, { passive: true });
    menuBtn.addEventListener('focus', function () { loadPlus(); });
    host.addEventListener('pointerenter', function (e) {
      if (e.pointerType === 'mouse') { host.classList.add('is-near'); setTimeout(loadPlus, 350); }
    });
    host.addEventListener('pointerleave', function () { host.classList.remove('is-near'); });
    host.addEventListener('contextmenu', function (e) {
      if (e.target && e.target.closest && e.target.closest('.fish-hit')) { e.preventDefault(); openPanel(); }
    });

    document.addEventListener('lab-preload', function (e) {
      if (e.detail && e.detail.mode === 'done' && !state.labReady) { state.labReady = true; save(); emit(); }
    });
    window.addEventListener('resize', function () { if (state.x != null) applyPos(); else updateRect(); });
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', function () { if (document.hidden) flush(); });
    setTimeout(function () { if (!document.hidden) loadPlus(); }, 2800);
  }

  if (document.body) mount();
  else document.addEventListener('DOMContentLoaded', mount);
  window.__fish = api;
})();

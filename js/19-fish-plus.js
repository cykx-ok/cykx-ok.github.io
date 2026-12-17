/* 菜鱼小管家（按需加载）：喂食、玩耍泡泡、摸摸、午睡、成长、装扮、皮肤与成就 */
(function () {
  var core = window.__fish;
  if (!core || window.__FISH_PLUS__) return;
  var state = core.state;
  var OUTFIT_LV = { '': 1, bow: 2, hat: 3, shades: 4, sleepcap: 5, crown: 7 };
  var SKIN_LV = { aqua: 1, sunset: 3, deep: 5, sakura: 7 };
  var ACH = [
    { id: 'hello', name: '初次见面', hint: '和小鱼打个招呼', test: function () { return true; } },
    { id: 'click5', name: '连点高手', hint: '连续点我 5 次', test: function (s) { return s.clicks >= 5; } },
    { id: 'feed3', name: '投喂员', hint: '喂食 3 次', test: function (s) { return s.feeds >= 3; } },
    { id: 'play3', name: '泡泡玩家', hint: '一起玩 3 次', test: function (s) { return s.plays >= 3; } },
    { id: 'pet10', name: '温柔抚摸', hint: '摸摸 10 次', test: function (s) { return s.pets >= 10; } },
    { id: 'streak3', name: '三日之约', hint: '连续见面 3 天', test: function (s) { return s.streak >= 3; } },
    { id: 'lab', name: '实验室后援团', hint: '后台备好全部图解', test: function (s) { return !!s.labReady; } },
    { id: 'max', name: '灵鱼进化', hint: '成长到 Lv.5 灵鱼', test: function () { return core.levelFor(s.xp) >= 5; } },
  ];
  var panel, host, panelOpen = false, built = false, busy = false, achGuard = false, achQueued = false;
  var sleeping = false, lastActive = Date.now(), lookRaf = 0, rect = null, blinkTimer = 0, idleTimer = 0, zzzTimer = 0, lastLevel = 1;
  var reduced = false;
  try { reduced = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  var msgTimer = null, decayTimer = null;

  var GLYPH = { heart: '♥', star: '✦', zzz: 'Z', spark: '✦' };
  function fx(kind, n) {
    var layer = host && host.querySelector('.fish-particles');
    if (!layer) return;
    while (layer.children.length > 14) layer.firstChild.remove();
    for (var i = 0; i < (n || 1); i++) {
      var p = document.createElement('span');
      p.className = 'fish-particle p-' + kind;
      p.textContent = GLYPH[kind] || '✦';
      p.style.setProperty('--dx', (Math.random() * 34 - 17).toFixed(0) + 'px');
      p.style.setProperty('--dy', (-26 - Math.random() * 28).toFixed(0) + 'px');
      p.style.setProperty('--rot', (Math.random() * 50 - 25).toFixed(0) + 'deg');
      p.style.animationDelay = (i * 0.06) + 's';
      layer.appendChild(p);
      (function (node) { setTimeout(function () { node.remove(); }, 1200); })(p);
    }
  }
  function eatAnim() {
    return new Promise(function (resolve) {
      var food = document.createElement('span');
      food.className = 'fish-food';
      food.setAttribute('aria-hidden', 'true');
      food.textContent = '🍤';
      host.appendChild(food);
      core.setMood('eating', 0);
      setTimeout(function () {
        food.remove();
        core.bounce();
        fx('heart', 2);
        core.setMood('happy', 1200);
        resolve();
      }, 900);
    });
  }
  function jumpAnim() {
    host.classList.remove('jumping');
    void host.offsetWidth;
    host.classList.add('jumping');
    setTimeout(function () { host.classList.remove('jumping'); }, 720);
  }

  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
  function dayStr(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function updateRect(x, y) {
    if (!host) return;
    var r = host.getBoundingClientRect();
    rect = { left: x != null ? x : r.left, top: y != null ? y : r.top, width: r.width, height: r.height };
  }
  function wake(silent) {
    lastActive = Date.now();
    if (!sleeping) { if (host) host.classList.remove('is-drowsy'); return; }
    sleeping = false;
    clearInterval(zzzTimer); zzzTimer = 0;
    if (host) { host.classList.remove('is-sleeping', 'is-drowsy'); host.dataset.mood = 'normal'; }
    if (silent && panelOpen) render();
  }
  function setSleep(on, silent) {
    if (on) {
      wake(true); sleeping = true; lastActive = Date.now();
      host.classList.add('is-sleeping'); host.dataset.mood = 'sleeping'; host.classList.remove('is-drowsy');
      clearInterval(zzzTimer);
      zzzTimer = setInterval(function () { if (!document.hidden && sleeping) fx('zzz', 1); }, 3000);
      if (!silent) core.speak('我去打个盹，有事叫我…', 2600);
    } else {
      wake(true);
      core.setMood('happy', 1200);
      if (!silent) core.speak('醒来啦，精神满满！', 2400);
    }
    if (panelOpen) render();
  }
  function setOutfit(key) {
    if (!core.OUTFITS.hasOwnProperty(key) || key === state.outfit) return;
    state.outfit = key; host.dataset.outfit = key; save(); refresh();
  }
  function setSkin(key) {
    if (!core.SKINS.hasOwnProperty(key) || key === state.skin) return;
    state.skin = key; host.dataset.skin = key; save(); refresh();
  }
  function blinkLoop() {
    blinkTimer = setTimeout(function () {
      if (!document.hidden && !sleeping && host) {
        host.classList.add('is-blinking');
        setTimeout(function () { if (host) host.classList.remove('is-blinking'); }, 170);
      }
      blinkLoop();
    }, 2600 + Math.random() * 3200);
  }
  function initEffects() {
    document.addEventListener('pointermove', function (e) {
      if (reduced || document.hidden) return;
      if (lookRaf) return;
      lookRaf = requestAnimationFrame(function () {
        lookRaf = 0;
        if (!rect || !rect.width) updateRect();
        if (!rect || !rect.width) return;
        var cx = rect.left + rect.width * 0.68, cy = rect.top + rect.height * 0.44;
        var nx = clamp((e.clientX - cx) / 160, -1, 1), ny = clamp((e.clientY - cy) / 140, -1, 1);
        host.style.setProperty('--fish-look-x', (nx * 2.4).toFixed(2) + 'px');
        host.style.setProperty('--fish-look-y', (ny * 1.8).toFixed(2) + 'px');
        host.style.setProperty('--fish-tilt', (nx * 3.2).toFixed(2) + 'deg');
      });
    }, { passive: true });
    window.addEventListener('resize', function () { if (!drag) updateRect(); });
    document.addEventListener('visibilitychange', function () {
      if (!host) return;
      host.classList.toggle('is-paused', document.hidden);
      if (!document.hidden) lastActive = Date.now();
    });
    setInterval(function () {
      if (document.hidden || sleeping) return;
      var idle = Date.now() - lastActive;
      if (idle > 190000) setSleep(true, true);
      else if (idle > 80000) host.classList.add('is-drowsy');
    }, 15000);
    if (!reduced) blinkLoop();
  }

  var suppressClick = false, drag = null, longPress = 0;
  function injectAccessories() {
    var g = host.querySelector('.fish-accessories');
    if (!g || g.children.length) return;
    var markup = '<g class="fish-acc acc-bow"><path d="M28 17 L21 12 Q23 18 21 24 Z"/><path d="M28 17 L35 11 Q33 18 36 24 Z"/><circle cx="28" cy="17" r="2.5"/></g>' +
      '<g class="fish-acc acc-hat"><ellipse cx="45" cy="12" rx="17" ry="3.6"/><path d="M34 12 Q37 1 47 2 Q53 3 54 12 Z"/><path class="acc-band" d="M35 9 Q45 12 54 9 L54 12 Q45 15 35 12 Z"/></g>' +
      '<g class="fish-acc acc-shades"><path d="M49 23 h7 v5 h-7 z M58 23 h7 v5 h-7 z"/><path class="acc-line" d="M56 25 h2 M47 24 l2 1 M65 24 l-2 1"/></g>' +
      '<g class="fish-acc acc-sleepcap"><path d="M35 15 Q39 1 57 5 Q52 7 51 15 Z"/><circle class="acc-pom" cx="58" cy="5" r="3"/></g>' +
      '<g class="fish-acc acc-crown"><path d="M42 9 L45 1 L49 6 L53 0 L57 8 Z"/><circle cx="42" cy="9" r="1.2"/><circle cx="57" cy="8" r="1.2"/></g>';
    try { g.innerHTML = markup; } catch (e) {}
    if (!g.querySelector('.acc-bow')) {
      try {
        var doc = new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg">' + markup + '</svg>', 'image/svg+xml');
        while (doc.documentElement.firstChild) g.appendChild(document.importNode(doc.documentElement.firstChild, true));
      } catch (e) {}
    }
  }
  function moveTo(x, y) {
    var r = host.getBoundingClientRect(), w = r.width || 68, h = r.height || 54;
    x = clamp(x, 6, Math.max(6, window.innerWidth - w - 6));
    var maxY = window.innerHeight - h - (window.innerWidth <= 700 ? 74 : 8);
    y = clamp(y, 6, Math.max(6, maxY));
    host.style.left = x + 'px'; host.style.top = y + 'px'; host.style.bottom = 'auto';
    state.x = x; state.y = y;
    updateRect(x, y);
    if (core.syncRect) core.syncRect();
  }
  function resetPosition() {
    state.x = null; state.y = null;
    host.style.left = ''; host.style.top = ''; host.style.bottom = '';
    updateRect();
    if (core.syncRect) core.syncRect();
    save();
  }
  function initDrag() {
    host.addEventListener('pointerdown', function (e) {
      if (e.target && e.target.closest && (e.target.closest('.fish-menu-btn') || e.target.closest('.fish-game-bubble'))) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      wake(true);
      var r = host.getBoundingClientRect(); updateRect(r.left, r.top);
      drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: r.left, oy: r.top, moved: false };
      try { host.setPointerCapture(e.pointerId); } catch (err) {}
      clearTimeout(longPress);
      if (e.pointerType === 'touch') longPress = setTimeout(function () { if (drag && !drag.moved) { drag = null; open(); } }, 560);
    });
    host.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (!drag.moved) {
        if (Math.hypot(dx, dy) < 7) return;
        drag.moved = true; host.classList.add('is-dragging'); clearTimeout(longPress);
      }
      moveTo(drag.ox + dx, drag.oy + dy);
    });
    function finish(e) {
      if (!drag || (e.pointerId !== undefined && e.pointerId !== drag.id)) return;
      clearTimeout(longPress);
      var moved = drag.moved; drag = null;
      host.classList.remove('is-dragging');
      if (moved) {
        suppressClick = true; setTimeout(function () { suppressClick = false; }, 80);
        save(); if (core.setMood) core.setMood('happy', 1200); core.speak('新位置不错，视野更好了！', 2400);
      }
    }
    host.addEventListener('pointerup', finish);
    host.addEventListener('pointercancel', finish);
    host.addEventListener('click', function (e) {
      wake(true); lastActive = Date.now();
      if (suppressClick) { suppressClick = false; e.stopImmediatePropagation(); }
    }, true);
    host.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') wake(true); }, { passive: true });
    host.addEventListener('keydown', function (e) {
      if (!e.target || !e.target.classList || !e.target.classList.contains('fish-hit')) return;
      var r = host.getBoundingClientRect(), s = e.shiftKey ? 32 : 14;
      var map = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] };
      if (map[e.key]) { e.preventDefault(); moveTo(r.left + map[e.key][0], r.top + map[e.key][1]); save(); }
    });
  }
  function richContext() {
    var lines = [], hour = new Date().getHours(), pg = document.querySelector('.pg.on'), id = pg ? pg.id : '';
    if (id === 'pg-lab') {
      var st = window.__labPreload && window.__labPreload.stats ? window.__labPreload.stats() : null;
      lines.push(st && st.mode === 'done' ? '实验室已经整装待发，点产品卡就能直接看！' : '我在后台偷偷帮你把实验室的图搬过来…');
    }
    if (id === 'pg-projects') lines.push('挑一个顺手的工具，下载试试？');
    if (id === 'pg-home') lines.push('往下翻，有文章也有实验室。');
    if (location.pathname.indexOf('/posts/') === 0) lines.push('慢慢读，文末还有好玩的 Demo。');
    if (document.getElementById('lost-fish')) lines.push('迷路了也没关系，我带你回首页。');
    lines.push(hour < 5 ? '这么晚还不睡？我陪你醒着。' : hour < 11 ? '早上好，今天也慢慢来。' : hour < 18 ? '下午好，喝口水再继续。' : '晚上好，今天辛苦了。');
    if (state.streak > 1) lines.push('这是我们连续见面的第 ' + state.streak + ' 天。');
    if (core.levelFor(state.xp) >= 3) lines.push('我现在是' + core.stageFor(core.levelFor(state.xp)) + '了，点旁边的 ⋯ 看我。');
    lines.push('今天的博客，是菜鱼一个字一个字敲出来的 🐟', '点我旁边的 ⋯ 可以喂我、玩耍、换装。', '网站更新后我会自己换新装，不会卡在旧缓存里。');
    return lines[Math.floor(Math.random() * lines.length)];
  }

  function num(v, fallback) { v = Number(v); return Number.isFinite(v) ? v : fallback; }
  function save() { core.save(); }
  function refresh() { core.refresh(); }

  function applyDecay() {
    var now = Date.now();
    var hunger = clamp(num(state.hunger, 72), 0, 100);
    var energy = clamp(num(state.energy, 78), 0, 100);
    var mood = clamp(num(state.mood, 70), 0, 100);
    var fedAt = num(state.fedAt, now), energyAt = num(state.energyAt, now);
    var hh = clamp((now - fedAt) / 3600000, 0, 24 * 14);
    var eh = clamp((now - energyAt) / 3600000, 0, 24 * 14);
    if (hh > 0.02) hunger = clamp(hunger - hh * 5, 22, 100);
    if (eh > 0.02) energy = sleeping ? clamp(energy + eh * 22, 0, 100) : clamp(energy - eh * 7, 0, 100);
    mood = clamp(mood - Math.min(6, hh * 1.2), 30, 100);
    // 状态不佳时只做温和提示，不做掉级/生病等惩罚
    if (hunger < 35 || energy < 25) mood = clamp(mood - 1, 26, 100);
    state.hunger = Math.round(hunger);
    state.energy = Math.round(energy);
    state.mood = Math.round(mood);
    state.fedAt = now;
    state.energyAt = now;
    save();
    if (host) host.dataset.need = state.hunger < 30 ? 'hungry' : state.energy < 24 ? 'sleepy' : '';
  }

  function build() {
    if (built) return;
    built = true;
    host = core.host;
    lastLevel = core.levelFor(Number(state.xp) || 0);
    panel = document.createElement('section');
    panel.id = 'fish-panel';
    panel.className = 'fish-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', '菜鱼小管家');
    panel.setAttribute('aria-hidden', 'true');
    panel.innerHTML =
      '<header class="fp-head">' +
        '<div class="fp-title"><span class="fp-orb" aria-hidden="true">🐟</span><div><strong>菜鱼小管家</strong><small class="fp-sub"></small></div></div>' +
        '<button type="button" class="fp-close" aria-label="关闭小管家">×</button>' +
      '</header>' +
      '<div class="fp-xp">' +
        '<div class="fp-xp-row"><span>成长值</span><span class="fp-xp-val"></span></div>' +
        '<div class="fp-bar"><i></i></div><small class="fp-hint"></small>' +
      '</div>' +
      '<div class="fp-meters">' +
        '<div class="fp-meter" data-k="hunger"><span>🍤 饱食</span><b>72</b><div class="fp-meter-bar" role="progressbar" aria-label="饱食度" aria-valuemin="0" aria-valuemax="100"><i></i></div></div>' +
        '<div class="fp-meter" data-k="energy"><span>⚡ 活力</span><b>78</b><div class="fp-meter-bar" role="progressbar" aria-label="活力值" aria-valuemin="0" aria-valuemax="100"><i></i></div></div>' +
        '<div class="fp-meter" data-k="mood"><span>💛 心情</span><b>70</b><div class="fp-meter-bar" role="progressbar" aria-label="心情值" aria-valuemin="0" aria-valuemax="100"><i></i></div></div>' +
      '</div>' +
      '<p class="fp-message" role="status" aria-live="polite"></p>' +
      '<div class="fp-actions">' +
        '<button type="button" data-act="feed"><span aria-hidden="true">🍤</span><b>喂食</b><small>+饱食</small></button>' +
        '<button type="button" data-act="play"><span aria-hidden="true">🫧</span><b>玩耍</b><small>戳泡泡</small></button>' +
        '<button type="button" data-act="pet"><span aria-hidden="true">💗</span><b>摸摸</b><small>+亲密</small></button>' +
        '<button type="button" data-act="sleep"><span class="fp-sleep-icon" aria-hidden="true">🌙</span><b class="fp-sleep-label">午睡</b><small class="fp-sleep-sub">恢复活力</small></button>' +
      '</div>' +
      '<details class="fp-fold fp-wardrobe"><summary>🎩 装扮与皮肤 <span class="fp-count fp-wardrobe-count"></span></summary><div class="fp-wardrobe-body"></div></details>' +
      '<details class="fp-fold fp-ach"><summary>🏅 成就 <span class="fp-count fp-ach-count"></span></summary><div class="fp-ach-body"></div></details>' +
      '<footer class="fp-foot"><span>状态只保存在本机 · 不推送、不催促</span><button type="button" class="fp-reset-pos">回到左下角</button></footer>';
    document.body.appendChild(panel);

    panel.querySelector('.fp-close').addEventListener('click', function () { close(true); });
    panel.querySelector('.fp-actions').addEventListener('click', function (e) {
      var button = e.target.closest ? e.target.closest('[data-act]') : null;
      if (button) doAction(button.dataset.act);
    });
    panel.querySelector('.fp-wardrobe-body').addEventListener('click', function (e) {
      var button = e.target.closest ? e.target.closest('[data-kind]') : null;
      if (!button) return;
      var kind = button.dataset.kind, key = button.dataset.key;
      var info = core.levelInfo();
      if (kind === 'outfit') {
        var need = OUTFIT_LV[key] || 1;
        if (info.level < need) { say('升到 Lv.' + need + ' 就能换「' + (core.OUTFITS[key] || '装扮') + '」啦，多陪陪我～'); return; }
        setOutfit(key);
        say('换上「' + core.OUTFITS[key] + '」啦，好看吗？');
      } else {
        var needSkin = SKIN_LV[key] || 1;
        if (info.level < needSkin) { say('Lv.' + needSkin + ' 解锁「' + core.SKINS[key] + '」皮肤，很快的。'); return; }
        setSkin(key);
        say('换成「' + core.SKINS[key] + '」皮肤啦！');
      }
      render();
    });
    panel.querySelector('.fp-reset-pos').addEventListener('click', function () {
      resetPosition();
      say('已经回到左下角啦。');
      position();
      render();
    });
    panel.querySelectorAll('details').forEach(function (d) {
      d.addEventListener('toggle', function () { requestAnimationFrame(position); });
    });
    document.addEventListener('pointerdown', function (e) {
      if (!panelOpen) return;
      var t = e.target;
      if (panel.contains(t) || (t.closest && t.closest('.fish-menu-btn'))) return;
      close(false);
    }, true);
    document.addEventListener('keydown', function (e) {
      if (panelOpen && e.key === 'Escape') { e.stopPropagation(); close(true); }
    });
    window.addEventListener('resize', function () { if (panelOpen) position(); });
    initEffects();
    document.addEventListener('fish-change', function () {
      var info = core.levelInfo();
      if (info.level > lastLevel) {
        lastLevel = info.level;
        host.classList.add('levelup');
        setTimeout(function () { if (host) host.classList.remove('levelup'); }, 1400);
        fx('star', 3);
        setTimeout(function () {
          core.speak('升级到 Lv.' + info.level + ' · ' + info.stage + ' 啦！', 2800);
          try { if (typeof toast === 'function') toast('菜鱼升级到 Lv.' + info.level + ' · ' + info.stage, 'ok'); } catch (e) {}
        }, 480);
      } else lastLevel = info.level;
      if (panelOpen) render();
      if (!achQueued) {
        achQueued = true;
        setTimeout(function () { achQueued = false; checkAch(false); }, 0);
      }
    });
  }

  function say(text) {
    if (msgTimer) clearTimeout(msgTimer);
    var el = panel && panel.querySelector('.fp-message');
    if (el) el.textContent = text;
    if (core.speak) core.speak(text, 2800);
  }

  function position() {
    if (!panel || !host) return;
    var r = host.getBoundingClientRect();
    var w = 314;
    var h = panel.offsetHeight || 430;
    if (window.innerWidth <= 720) {
      panel.style.left = '10px';
      panel.style.right = '10px';
      panel.style.top = 'auto';
      panel.style.bottom = '84px';
      return;
    }
    var left = clamp(r.left, 10, Math.max(10, window.innerWidth - w - 10));
    var top = r.top > h + 18 ? r.top - h - 12 : Math.min(window.innerHeight - h - 12, r.bottom + 12);
    top = Math.max(10, top);
    panel.style.left = left + 'px';
    panel.style.right = 'auto';
    panel.style.top = top + 'px';
    panel.style.bottom = 'auto';
  }

  function wardrobeHTML(info) {
    var unlockedOutfit = 0, html = '<div class="fp-row"><span class="fp-row-label">装扮</span><div class="fp-chips">';
    Object.keys(core.OUTFITS).forEach(function (key) {
      var need = OUTFIT_LV[key] || 1;
      var unlocked = info.level >= need;
      if (unlocked) unlockedOutfit++;
      var on = (state.outfit || '') === key;
      html += '<button type="button" class="fp-chip' + (on ? ' on' : '') + (unlocked ? '' : ' locked') + '" data-kind="outfit" data-key="' + key + '" aria-pressed="' + on + '"' + (unlocked ? '' : ' aria-disabled="true"') + '>' + (core.OUTFITS[key] || '不戴装扮') + (unlocked ? '' : '<small>Lv.' + need + '</small>') + '</button>';
    });
    html += '</div></div><div class="fp-row"><span class="fp-row-label">皮肤</span><div class="fp-chips">';
    var unlockedSkin = 0;
    Object.keys(core.SKINS).forEach(function (key) {
      var need = SKIN_LV[key] || 1;
      var unlocked = info.level >= need;
      if (unlocked) unlockedSkin++;
      var on = state.skin === key;
      html += '<button type="button" class="fp-chip' + (on ? ' on' : '') + (unlocked ? '' : ' locked') + '" data-kind="skin" data-key="' + key + '" aria-pressed="' + on + '"' + (unlocked ? '' : ' aria-disabled="true"') + '>' + core.SKINS[key] + (unlocked ? '' : '<small>Lv.' + need + '</small>') + '</button>';
    });
    html += '</div></div>';
    var counts = { html: html, unlocked: unlockedOutfit + unlockedSkin, total: Object.keys(core.OUTFITS).length + Object.keys(core.SKINS).length };
    return counts;
  }

  function achHTML() {
    var done = state.ach || [];
    var html = '';
    ACH.forEach(function (a) {
      var has = done.indexOf(a.id) >= 0;
      html += '<div class="fp-ach-item' + (has ? ' done' : '') + '"><span aria-hidden="true">' + (has ? '🏅' : '○') + '</span><div><b>' + a.name + '</b><small>' + a.hint + '</small></div></div>';
    });
    return { html: html, done: done.filter(function (id) { return ACH.some(function (a) { return a.id === id; }); }).length };
  }

  function render() {
    if (!panel) return;
    var info = core.levelInfo();
    var hunger = clamp(num(state.hunger, 72), 0, 100);
    var energy = clamp(num(state.energy, 78), 0, 100);
    var mood = clamp(num(state.mood, 70), 0, 100);
    panel.querySelector('.fp-sub').textContent = 'Lv.' + info.level + ' · ' + info.stage + ' · 连续见面 ' + (num(state.streak, 1) || 1) + ' 天';
    panel.querySelector('.fp-xp-row span:first-child').textContent = '成长值 · ' + info.stage;
    panel.querySelector('.fp-xp-val').textContent = info.pct >= 100 ? '已满级' : (state.xp + ' / ' + info.next);
    panel.querySelector('.fp-bar i').style.width = info.pct + '%';
    var nextOutfit = info.level < 2 ? '蝴蝶结 Lv.2' : info.level < 3 ? '草帽 Lv.3' : info.level < 4 ? '墨镜 Lv.4' : info.level < 5 ? '睡帽 Lv.5' : info.level < 7 ? '皇冠 Lv.7' : '已全部解锁';
    panel.querySelector('.fp-hint').textContent = info.pct >= 100 ? '已经是菜鱼王啦，谢谢一路陪伴。' : '下一件装扮：' + nextOutfit;
    var meters = { hunger: hunger, energy: energy, mood: mood };
    panel.querySelectorAll('.fp-meter').forEach(function (meter) {
      var val = Math.round(meters[meter.dataset.k] || 0);
      meter.querySelector('b').textContent = val;
      meter.querySelector('.fp-meter-bar i').style.width = val + '%';
      meter.querySelector('.fp-meter-bar').setAttribute('aria-valuenow', String(val));
      meter.classList.toggle('low', val < 30);
    });
    var asleep = sleeping;
    var sleepBtn = panel.querySelector('[data-act="sleep"]');
    sleepBtn.classList.toggle('is-on', asleep);
    sleepBtn.setAttribute('aria-pressed', String(asleep));
    sleepBtn.querySelector('.fp-sleep-icon').textContent = asleep ? '☀️' : '🌙';
    sleepBtn.querySelector('.fp-sleep-label').textContent = asleep ? '叫醒' : '午睡';
    sleepBtn.querySelector('.fp-sleep-sub').textContent = asleep ? '轻轻叫醒' : '恢复活力';
    var w = wardrobeHTML(info);
    panel.querySelector('.fp-wardrobe-body').innerHTML = w.html;
    panel.querySelector('.fp-wardrobe-count').textContent = w.unlocked + ' / ' + w.total;
    var a = achHTML();
    panel.querySelector('.fp-ach-body').innerHTML = a.html;
    panel.querySelector('.fp-ach-count').textContent = a.done + ' / ' + ACH.length;
  }

  function checkAch(silent) {
    if (achGuard) return;
    achGuard = true;
    var done = state.ach || (state.ach = []);
    var unlocked = [];
    ACH.forEach(function (a) {
      if (done.indexOf(a.id) >= 0) return;
      var ok = false;
      try { ok = a.test(state); } catch (e) {}
      if (ok) { done.push(a.id); unlocked.push(a); }
    });
    achGuard = false;
    if (!unlocked.length) return;
    save();
    if (silent) { if (panelOpen) render(); return; }
    unlocked.forEach(function (a, i) {
      (function (item, idx) {
        setTimeout(function () {
          core.addXP(4);
          core.addBond(1);
          fx('star', 2);
          if (idx === 0) say('解锁成就「' + item.name + '」！谢谢陪伴～');
        }, idx * 450);
      })(a, i);
    });
    if (panelOpen) render();
  }

  function doAction(act) {
    if (busy) return;
    if (act === 'sleep') {
      if (sleeping) {
        setSleep(false);
        state.energyAt = Date.now();
        say('醒来啦，精神好多了！');
      } else {
        setSleep(true);
        state.energyAt = Date.now();
        state.energy = clamp(num(state.energy, 78) + 4, 0, 100);
        say('晚安，我就在这儿打个盹…');
      }
      save();
      render();
      return;
    }
    wake(true);
    if (act === 'feed') {
      if (num(state.hunger, 72) >= 96) { say('吃不下啦，先游两圈消化一下～'); return; }
      busy = true;
      var btn = panel.querySelector('[data-act="feed"]');
      if (btn) btn.disabled = true;
      eatAnim().then(function () {
        state.hunger = clamp(num(state.hunger, 72) + 22, 0, 100);
        state.mood = clamp(num(state.mood, 70) + 6, 0, 100);
        state.feeds = num(state.feeds, 0) + 1;
        state.fedAt = Date.now();
        core.addBond(3);
        core.addXP(6);
        say('好吃！谢谢投喂～');
        if (btn) btn.disabled = false;
        busy = false;
        save();
        render();
        checkAch(false);
      });
    } else if (act === 'play') {
      if (num(state.energy, 78) < 16) { say('我先打个盹，醒来再一起玩～'); return; }
      state.energy = clamp(num(state.energy, 78) - 12, 0, 100);
      state.mood = clamp(num(state.mood, 70) + 14, 0, 100);
      state.plays = num(state.plays, 0) + 1;
      core.addBond(5);
      core.addXP(10);
      jumpAnim();
      core.spit(5);
      fx('star', 3);
      startBubbleGame();
      say('好耶！抓泡泡时间，戳戳它们！');
      save();
      render();
      checkAch(false);
    } else if (act === 'pet') {
      core.pet();
      say('好舒服…再摸一下下。');
      render();
      checkAch(false);
    }
  }

  function startBubbleGame() {
    if (!host) return;
    var old = host.querySelector('.fish-game');
    if (old) old.remove();
    var game = document.createElement('div');
    game.className = 'fish-game';
    host.appendChild(game);
    var popped = 0;
    for (var i = 0; i < 3; i++) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'fish-game-bubble';
      b.setAttribute('aria-label', '戳破泡泡');
      b.style.left = (40 + Math.random() * 50) + 'px';
      b.style.top = (-24 - Math.random() * 34) + 'px';
      b.style.animationDelay = (i * 0.22) + 's';
      b.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
      b.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (this.disabled) return;
        this.disabled = true;
        this.classList.add('pop');
        popped++;
        core.addXP(2);
        state.mood = clamp(num(state.mood, 70) + 2, 0, 100);
        state.bond = num(state.bond, 0) + 1;
        fx('star', 1);
        if (popped >= 3) setTimeout(function () { say('三个都戳破啦，厉害！'); }, 280);
        else if (panelOpen) say('啵！泡泡 +2 成长值');
        save();
        render();
        var node = this;
        setTimeout(function () { node.remove(); }, 240);
      });
      game.appendChild(b);
    }
    setTimeout(function () { game.remove(); }, 6500);
  }

  function open() {
    build();
    if (panelOpen) { close(true); return; }
    panelOpen = true;
    applyDecay();
    render();
    position();
    panel.classList.add('on');
    panel.setAttribute('aria-hidden', 'false');
    host.classList.add('panel-open');
    var menu = host && host.querySelector('.fish-menu-btn');
    if (menu) menu.setAttribute('aria-expanded', 'true');
    requestAnimationFrame(function () { position(); });
    setTimeout(function () {
      if (!panelOpen) return;
      var first = panel.querySelector('.fp-actions button');
      if (first) first.focus({ preventScroll: true });
    }, 60);
    checkAch(false);
    decayTimer = setInterval(function () {
      if (!panelOpen || document.hidden) return;
      applyDecay();
      refresh();
      render();
    }, 60000);
  }

  function close(focusBack) {
    if (!panelOpen) return;
    if (panel) {
      panel.classList.remove('on');
      panel.setAttribute('aria-hidden', 'true');
    }
    panelOpen = false;
    clearInterval(decayTimer);
    decayTimer = null;
    if (host) {
      host.classList.remove('panel-open');
      var menu = host.querySelector('.fish-menu-btn');
      if (menu) {
        menu.setAttribute('aria-expanded', 'false');
        if (focusBack) menu.focus({ preventScroll: true });
      }
    }
  }

  build();
  injectAccessories();
  initDrag();
  updateRect();
  core.contextLine = richContext;
  (function initVisit() {
    var today = dayStr(new Date()), yest = dayStr(new Date(Date.now() - 86400000)), first = !state.lastVisit;
    if (state.lastSeenDay !== today) {
      state.streak = state.lastSeenDay === yest ? (Number(state.streak) || 1) + 1 : 1;
      state.lastSeenDay = today; state.lastVisit = Date.now(); save();
      if (first) setTimeout(function () { core.speak('嗨，我是菜鱼，住在网站左下角。点我摸摸，旁边 ⋯ 是小管家。', 4200); }, 900);
    }
  })();
  applyDecay();
  refresh();
  setTimeout(function () { checkAch(true); if (panelOpen) render(); }, 80);

  core.fx = fx;
  window.__FISH_PLUS__ = { open: open, close: close, render: render, _ach: ACH };
})();

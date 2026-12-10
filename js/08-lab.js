/* ═══ Lab - 现代化展示式布局 ═══ */
var LAB_ITEMS = [
  {
    id: 'fluid',
    icon: '🌊',
    title: '流体渐变',
    kind: '生成艺术',
    desc: '基于噪声函数驱动的彩色流体，跟随鼠标缓缓变幻。',
    tags: ['Canvas 2D', 'Noise', '鼠标交互'],
    preview: 'previewFluid',
    run: 'startFluid',
  },
  {
    id: 'nebula',
    icon: '✦',
    title: '星云宇宙',
    kind: '生成艺术',
    desc: '穿梭于 3D 粒子星空，近大远小的透视深度感。',
    tags: ['3D 投影', '粒子系统'],
    preview: 'previewNebula',
    run: 'startNebula',
  },
  {
    id: 'aurora',
    icon: '๑',
    title: '极光',
    kind: '生成艺术',
    desc: '多层波段叠加出北极光的流光气息。',
    tags: ['波形叠加', '渐变色'],
    preview: 'previewAurora',
    run: 'startAurora',
  },
  {
    id: 'kaleidoscope',
    icon: '✧',
    title: '几何万花筒',
    kind: '生成艺术',
    desc: '12 段对称旋转，实时生成几何图案组合。',
    tags: ['对称几何', 'HSL'],
    preview: 'previewKaleido',
    run: 'startKaleidoscope',
  },
  {
    id: 'fractal',
    icon: '◈',
    title: '分形之树',
    kind: '生成艺术',
    desc: '递归分形树生长动画，每次刷新都不同。',
    tags: ['递归', '分形'],
    preview: 'previewFractal',
    run: 'startFractal',
  },
  {
    id: 'ocean',
    icon: '≋',
    title: '波浪海洋',
    kind: '生成艺术',
    desc: '多层正弦波叠加，呈现数字化的海面律动。',
    tags: ['正弦波', '模拟'],
    preview: 'previewOcean',
    run: 'startOcean',
  },
  {
    id: 'particleflow',
    icon: '◉',
    title: '粒子流',
    kind: '生成艺术',
    desc: '鼠标吸附粒子群，相邻节点自动连线。',
    tags: ['力场', '鼠标交互'],
    preview: 'previewParticle',
    run: 'startParticleFlow',
  },
  {
    id: 'dino',
    icon: '🦖',
    title: '像素恐龙',
    kind: '小游戏',
    desc: '类 Chrome 离线恐龙，空格 / 点按跳跃，长按蹲下。',
    tags: ['键盘', '触屏'],
    preview: 'previewDino',
    run: 'startDino',
  },
  {
    id: 'snake',
    icon: '🐍',
    title: '贪吃蛇',
    kind: '小游戏',
    desc: '经典贪吃蛇，方向键 / 滑动控制，别撞到自己。',
    tags: ['键盘', '触屏'],
    preview: 'previewSnake',
    run: 'startSnake',
  },
  {
    id: 'breakout',
    icon: '🧱',
    title: '打砖块',
    kind: '小游戏',
    desc: '弹球消除砖块，手机端支持手指拖动挡板。',
    tags: ['键盘', '触屏'],
    preview: 'previewBreakout',
    run: 'startBreakout',
  },
  {
    id: 'reaction',
    icon: '🎯',
    title: '反应力测试',
    kind: '小游戏',
    desc: '等候圆圈变绿立即点击，挑战反应极限。',
    tags: ['触屏', '计时'],
    preview: 'previewReaction',
    run: 'startReaction',
  },
  {
    id: 'memory',
    icon: '🧠',
    title: '记忆翻牌',
    kind: '小游戏',
    desc: '6×3 卡牌配对，考验短时记忆与专注。',
    tags: ['触屏', '脑力'],
    preview: 'previewMemory',
    run: 'startMemory',
  },
];

var labCurrentId = null,
  labPreviewId = null,
  labPreviewAnim = null,
  labHoverTimer = null;

function renderLabShell() {
  var list = document.getElementById('lab-list');
  if (!list) return;
  list.innerHTML = LAB_ITEMS.map(function (it) {
    return (
      '<div class="lab-entry" data-id="' +
      it.id +
      '" onclick="selectLabItem(\'' +
      it.id +
      '\',true)" onmouseenter="hoverLabItem(\'' +
      it.id +
      '\')">' +
      '<div class="lab-entry-icon">' +
      it.icon +
      '</div>' +
      '<div class="lab-entry-body"><div class="lab-entry-title">' +
      it.title +
      '</div><div class="lab-entry-kind">' +
      it.kind +
      '</div></div>' +
      '<div class="lab-entry-arrow">→</div>' +
      '</div>'
    );
  }).join('');
  // 默认选中第一项（延迟以等待布局完成，避免 preview canvas 尺寸为 0）
  setTimeout(function () {
    if (document.getElementById('lab-list')) selectLabItem(LAB_ITEMS[0].id, false);
  }, 50);
}

function hoverLabItem(id) {
  if (labHoverTimer) clearTimeout(labHoverTimer);
  labHoverTimer = setTimeout(function () {
    selectLabItem(id, false);
  }, 180);
}

function selectLabItem(id, launch) {
  labCurrentId = id;
  var it = LAB_ITEMS.find(function (x) {
    return x.id === id;
  });
  if (!it) return;
  // 列表高亮
  var list = document.getElementById('lab-list');
  if (list) {
    list.querySelectorAll('.lab-entry').forEach(function (el) {
      el.classList.toggle('active', el.getAttribute('data-id') === id);
    });
  }
  // 渲染详情
  var stage = document.getElementById('lab-stage-inner');
  stage.innerHTML =
    '<div class="lab-detail">' +
    '<div class="lab-detail-top">' +
    '<div class="lab-detail-icon">' +
    it.icon +
    '</div>' +
    '<div class="lab-detail-meta">' +
    '<span class="lab-detail-kind">' +
    it.kind +
    '</span>' +
    '<div class="lab-detail-title">' +
    it.title +
    '</div>' +
    '<div class="lab-detail-desc">' +
    it.desc +
    '</div>' +
    '</div>' +
    '</div>' +
    '<div class="lab-preview"><canvas id="lab-preview-canvas"></canvas></div>' +
    '<div class="lab-badges">' +
    it.tags
      .map(function (t) {
        return '<span class="lab-badge">' + t + '</span>';
      })
      .join('') +
    '</div>' +
    '<button class="lab-launch" onclick="launchLabItem(\'' +
    id +
    '\')"><i data-lucide="play" class="icon-sm"></i>开始全屏体验</button>' +
    '</div>';
  refreshIcons();
  startLabPreview(it.preview);
}

function launchLabItem(id) {
  var it = LAB_ITEMS.find(function (x) {
    return x.id === id;
  });
  if (!it) return;
  stopLabPreview();
  if (typeof window[it.run] === 'function') window[it.run]();
}

/* ═══ 预览画布（缩略、轻量） ═══ */
function startLabPreview(fn) {
  stopLabPreview();
  var cv = document.getElementById('lab-preview-canvas');
  if (!cv) return;
  var box = cv.parentElement;
  var cw = box.clientWidth,
    ch = box.clientHeight;
  if (!cw || !ch) {
    setTimeout(function () {
      startLabPreview(fn);
    }, 80);
    return;
  }
  cv.width = cw;
  cv.height = ch;
  var ctx = cv.getContext('2d');
  if (!ctx) return;
  labPreviewId = fn;
  if (typeof window[fn] === 'function') window[fn](cv, ctx);
}
function stopLabPreview() {
  if (labPreviewAnim) {
    cancelAnimationFrame(labPreviewAnim);
    labPreviewAnim = null;
  }
  var cv = document.getElementById('lab-preview-canvas');
  if (cv && cv.getContext) {
    try {
      cv.getContext('2d').clearRect(0, 0, cv.width, cv.height);
    } catch (e) {}
  }
  labPreviewId = null;
}
function previewFluid(cv, ctx) {
  var t = 0;
  function tick() {
    var w = cv.width,
      h = cv.height;
    var img = ctx.createImageData(w, h),
      d = img.data;
    for (var y = 0; y < h; y += 3) {
      for (var x = 0; x < w; x += 3) {
        var n = Math.sin(x * 0.015 + t * 0.03) * Math.cos(y * 0.015 + t * 0.04);
        var r = Math.sin(n * 3.14 + t * 0.02) * 127 + 128;
        var g = Math.sin(n * 3.14 + 2 + t * 0.025) * 127 + 128;
        var b = Math.sin(n * 3.14 + 4 + t * 0.03) * 127 + 128;
        for (var dy = 0; dy < 3; dy++)
          for (var dx = 0; dx < 3; dx++) {
            var i = ((y + dy) * w + (x + dx)) * 4;
            d[i] = r;
            d[i + 1] = g;
            d[i + 2] = b;
            d[i + 3] = 255;
          }
      }
    }
    ctx.putImageData(img, 0, 0);
    t++;
    labPreviewAnim = requestAnimationFrame(tick);
  }
  tick();
}
function previewNebula(cv, ctx) {
  var stars = [];
  for (var i = 0; i < 150; i++)
    stars.push({
      x: Math.random() * cv.width,
      y: Math.random() * cv.height,
      z: Math.random(),
      s: Math.random() * 1.5 + 0.3,
    });
  function tick() {
    ctx.fillStyle = 'rgba(10,5,30,0.25)';
    ctx.fillRect(0, 0, cv.width, cv.height);
    stars.forEach(function (s) {
      s.z += 0.003;
      if (s.z > 1) s.z = 0;
      var size = s.s * s.z * 2;
      ctx.fillStyle = 'hsla(' + (220 + s.z * 80) + ',80%,' + (50 + s.z * 30) + '%,' + s.z + ')';
      ctx.beginPath();
      ctx.arc(s.x, s.y, size, 0, 6.28);
      ctx.fill();
    });
    labPreviewAnim = requestAnimationFrame(tick);
  }
  tick();
}
function previewAurora(cv, ctx) {
  var t = 0;
  function tick() {
    ctx.fillStyle = 'rgba(5,10,25,0.15)';
    ctx.fillRect(0, 0, cv.width, cv.height);
    for (var layer = 0; layer < 4; layer++) {
      ctx.beginPath();
      ctx.moveTo(0, cv.height);
      for (var x = 0; x <= cv.width; x += 4) {
        var y =
          cv.height * 0.5 +
          Math.sin(x * 0.01 + t * 0.02 + layer) * 30 +
          Math.sin(x * 0.005 + t * 0.01 + layer * 2) * 60 +
          layer * 15;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(cv.width, cv.height);
      ctx.closePath();
      var grad = ctx.createLinearGradient(0, 0, 0, cv.height);
      var hue = (140 + layer * 40 + t * 0.1) % 360;
      grad.addColorStop(0, 'hsla(' + hue + ',80%,60%,0)');
      grad.addColorStop(0.5, 'hsla(' + hue + ',80%,60%,0.4)');
      grad.addColorStop(1, 'hsla(' + hue + ',80%,60%,0)');
      ctx.fillStyle = grad;
      ctx.fill();
    }
    t++;
    labPreviewAnim = requestAnimationFrame(tick);
  }
  tick();
}
function previewKaleido(cv, ctx) {
  var t = 0,
    shapes = [];
  for (var i = 0; i < 12; i++)
    shapes.push({
      r: 20 + Math.random() * 100,
      a: Math.random() * 6.28,
      s: 5 + Math.random() * 15,
      hue: Math.random() * 360,
      sp: (Math.random() - 0.5) * 0.02,
    });
  function tick() {
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.fillRect(0, 0, cv.width, cv.height);
    var cx = cv.width / 2,
      cy = cv.height / 2;
    for (var s = 0; s < 8; s++) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((s * Math.PI) / 4 + t * 0.005);
      shapes.forEach(function (sh) {
        sh.a += sh.sp;
        ctx.save();
        ctx.translate(Math.cos(sh.a) * sh.r, Math.sin(sh.a) * sh.r);
        ctx.fillStyle = 'hsla(' + ((sh.hue + t * 0.5) % 360) + ',70%,55%,0.6)';
        ctx.beginPath();
        ctx.arc(0, 0, sh.s, 0, 6.28);
        ctx.fill();
        ctx.restore();
      });
      ctx.restore();
    }
    t++;
    labPreviewAnim = requestAnimationFrame(tick);
  }
  tick();
}
function previewFractal(cv, ctx) {
  var t = 0;
  function draw(x, y, len, ang, depth) {
    if (depth <= 0) return;
    var x2 = x + Math.cos(ang) * len,
      y2 = y + Math.sin(ang) * len;
    ctx.strokeStyle = 'hsl(' + ((t + depth * 20) % 360) + ',70%,60%)';
    ctx.lineWidth = depth * 0.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    draw(x2, y2, len * 0.75, ang - 0.4 + Math.sin(t * 0.02) * 0.2, depth - 1);
    draw(x2, y2, len * 0.75, ang + 0.4 + Math.sin(t * 0.02) * 0.2, depth - 1);
  }
  function tick() {
    ctx.fillStyle = 'rgba(10,10,20,0.15)';
    ctx.fillRect(0, 0, cv.width, cv.height);
    draw(cv.width / 2, cv.height - 10, cv.height * 0.18, -Math.PI / 2, 8);
    t++;
    labPreviewAnim = requestAnimationFrame(tick);
  }
  tick();
}
function previewOcean(cv, ctx) {
  var t = 0;
  function tick() {
    ctx.fillStyle = '#0a1f3d';
    ctx.fillRect(0, 0, cv.width, cv.height);
    for (var layer = 0; layer < 4; layer++) {
      ctx.beginPath();
      ctx.moveTo(0, cv.height);
      for (var x = 0; x <= cv.width; x += 3) {
        var y =
          cv.height * 0.4 +
          layer * 18 +
          Math.sin(x * 0.02 + t * 0.05 + layer) * 8 +
          Math.sin(x * 0.01 + t * 0.03) * 14;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(cv.width, cv.height);
      ctx.closePath();
      ctx.fillStyle = 'hsla(' + (200 + layer * 10) + ',70%,' + (25 + layer * 8) + '%,0.85)';
      ctx.fill();
    }
    t++;
    labPreviewAnim = requestAnimationFrame(tick);
  }
  tick();
}
function previewParticle(cv, ctx) {
  var parts = [];
  for (var i = 0; i < 80; i++)
    parts.push({
      x: Math.random() * cv.width,
      y: Math.random() * cv.height,
      vx: (Math.random() - 0.5) * 0.6,
      vy: (Math.random() - 0.5) * 0.6,
    });
  function tick() {
    ctx.fillStyle = 'rgba(10,10,20,0.2)';
    ctx.fillRect(0, 0, cv.width, cv.height);
    parts.forEach(function (p) {
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 0 || p.x > cv.width) p.vx *= -1;
      if (p.y < 0 || p.y > cv.height) p.vy *= -1;
    });
    for (var i = 0; i < parts.length; i++) {
      for (var j = i + 1; j < parts.length; j++) {
        var dx = parts[i].x - parts[j].x,
          dy = parts[i].y - parts[j].y,
          d = dx * dx + dy * dy;
        if (d < 3000) {
          ctx.strokeStyle = 'rgba(139,92,246,' + (1 - d / 3000) * 0.5 + ')';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(parts[i].x, parts[i].y);
          ctx.lineTo(parts[j].x, parts[j].y);
          ctx.stroke();
        }
      }
    }
    parts.forEach(function (p) {
      ctx.fillStyle = '#a78bfa';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.5, 0, 6.28);
      ctx.fill();
    });
    labPreviewAnim = requestAnimationFrame(tick);
  }
  tick();
}
function previewDino(cv, ctx) {
  var groundY,
    dinoY,
    vy = 0,
    jumping = false,
    t = 0,
    cacti = [{ x: 0, spawn: 120 }];
  function reset() {
    groundY = cv.height - 22;
    dinoY = groundY;
    cacti = [{ x: cv.width, spawn: 120 }];
  }
  reset();
  function tick() {
    ctx.fillStyle = '#f8f9fa';
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.strokeStyle = '#888';
    ctx.beginPath();
    ctx.moveTo(0, groundY + 14);
    ctx.lineTo(cv.width, groundY + 14);
    ctx.stroke();
    // 仙人掌
    cacti.forEach(function (c) {
      c.x -= 2.5;
      ctx.fillStyle = '#4a6a2a';
      ctx.fillRect(c.x, groundY - 4, 6, 18);
    });
    if (cacti[cacti.length - 1].x < cv.width - 120 - Math.random() * 80) cacti.push({ x: cv.width });
    cacti = cacti.filter(function (c) {
      return c.x > -20;
    });
    // 自动跳
    if (
      !jumping &&
      cacti.some(function (c) {
        return c.x > 50 && c.x < 90;
      })
    ) {
      jumping = true;
      vy = -6;
    }
    if (jumping) {
      vy += 0.35;
      dinoY += vy;
      if (dinoY >= groundY) {
        dinoY = groundY;
        jumping = false;
      }
    }
    // 恐龙
    ctx.fillStyle = '#333';
    ctx.fillRect(20, dinoY - 14, 14, 14);
    ctx.fillRect(28, dinoY - 20, 8, 8);
    t++;
    labPreviewAnim = requestAnimationFrame(tick);
  }
  tick();
}
function previewSnake(cv, ctx) {
  var cell = 12,
    cols = Math.floor(cv.width / cell),
    rows = Math.floor(cv.height / cell);
  var snake = [{ x: Math.floor(cols / 2), y: Math.floor(rows / 2) }],
    dir = { x: 1, y: 0 },
    food = { x: Math.floor(cols * 0.7), y: Math.floor(rows / 2) },
    tickN = 0;
  function tick() {
    tickN++;
    if (tickN % 8 === 0) {
      var head = { x: (snake[0].x + dir.x + cols) % cols, y: (snake[0].y + dir.y + rows) % rows };
      snake.unshift(head);
      if (head.x === food.x && head.y === food.y) {
        food = { x: Math.floor(Math.random() * cols), y: Math.floor(Math.random() * rows) };
      } else snake.pop();
      if (snake.length > 8 && Math.random() < 0.3) {
        var d = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ];
        var nd = d[Math.floor(Math.random() * 4)];
        if (nd[0] !== -dir.x || nd[1] !== -dir.y) {
          dir = { x: nd[0], y: nd[1] };
        }
      }
    }
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(food.x * cell + 1, food.y * cell + 1, cell - 2, cell - 2);
    snake.forEach(function (s, i) {
      ctx.fillStyle = 'hsl(' + (140 - i * 3) + ',70%,55%)';
      ctx.fillRect(s.x * cell + 1, s.y * cell + 1, cell - 2, cell - 2);
    });
    labPreviewAnim = requestAnimationFrame(tick);
  }
  tick();
}
function previewBreakout(cv, ctx) {
  var bricks = [];
  for (var r = 0; r < 3; r++)
    for (var c = 0; c < 7; c++)
      bricks.push({
        x: 10 + c * ((cv.width - 20) / 7),
        y: 20 + r * 14,
        w: (cv.width - 20) / 7 - 4,
        h: 10,
        color: ['#ef4444', '#f97316', '#eab308'][r],
      });
  var ball = { x: cv.width / 2, y: cv.height - 30, vx: 2, vy: -2, r: 5 },
    paddleX = cv.width / 2 - 30,
    paddleW = 60;
  function tick() {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, cv.width, cv.height);
    bricks.forEach(function (b) {
      if (b.alive !== false) {
        ctx.fillStyle = b.color;
        ctx.fillRect(b.x, b.y, b.w, b.h);
      }
    });
    ctx.fillStyle = '#a78bfa';
    ctx.fillRect(paddleX, cv.height - 14, paddleW, 6);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.r, 0, 6.28);
    ctx.fill();
    ball.x += ball.vx;
    ball.y += ball.vy;
    if (ball.x < ball.r || ball.x > cv.width - ball.r) ball.vx *= -1;
    if (ball.y < ball.r) ball.vy *= -1;
    if (ball.y > cv.height - 20 && ball.x > paddleX && ball.x < paddleX + paddleW)
      ball.vy = -Math.abs(ball.vy);
    if (ball.y > cv.height) {
      ball.y = cv.height / 2;
      ball.vy = -2;
    }
    paddleX += (ball.x - paddleX - paddleW / 2) * 0.08;
    bricks.forEach(function (b) {
      if (b.alive !== false && ball.x > b.x && ball.x < b.x + b.w && ball.y > b.y && ball.y < b.y + b.h) {
        b.alive = false;
        ball.vy *= -1;
      }
    });
    if (
      bricks.every(function (b) {
        return b.alive === false;
      })
    )
      bricks.forEach(function (b) {
        b.alive = true;
      });
    labPreviewAnim = requestAnimationFrame(tick);
  }
  tick();
}
function previewReaction(cv, ctx) {
  var state = 'wait',
    t = 0,
    next = 60 + Math.random() * 80;
  function tick() {
    t++;
    if (state === 'wait' && t > next) {
      state = 'go';
      t = 0;
      next = 30;
    } else if (state === 'go' && t > next) {
      state = 'wait';
      t = 0;
      next = 60 + Math.random() * 80;
    }
    ctx.fillStyle = state === 'go' ? '#22c55e' : '#1e293b';
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(state === 'go' ? '点！' : '等…', cv.width / 2, cv.height / 2 + 7);
    ctx.textAlign = 'left';
    labPreviewAnim = requestAnimationFrame(tick);
  }
  tick();
}
function previewMemory(cv, ctx) {
  var cols = 6,
    rows = 3,
    pad = 4;
  var cw = (cv.width - pad * (cols + 1)) / cols,
    ch = (cv.height - pad * (rows + 1)) / rows;
  var cards = [];
  var pool = ['🍎', '🍌', '🍇', '🍓', '🍊', '🍑', '🍋', '🍉', '🥝'];
  for (var i = 0; i < (cols * rows) / 2; i++) {
    cards.push(pool[i]);
    cards.push(pool[i]);
  }
  cards.sort(function () {
    return Math.random() - 0.5;
  });
  var flipped = [],
    matched = {},
    t = 0;
  function tick() {
    t++;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, cv.width, cv.height);
    for (var r = 0; r < rows; r++)
      for (var c = 0; c < cols; c++) {
        var i = r * cols + c,
          x = pad + c * (cw + pad),
          y = pad + r * (ch + pad);
        ctx.fillStyle = matched[i] ? '#22c55e' : flipped.indexOf(i) >= 0 ? '#fbbf24' : '#3b82f6';
        ctx.fillRect(x, y, cw, ch);
        if (flipped.indexOf(i) >= 0 || matched[i]) {
          ctx.fillStyle = '#fff';
          ctx.font = 'bold ' + Math.min(cw, ch) * 0.5 + 'px system-ui';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(cards[i], x + cw / 2, y + ch / 2);
        }
      }
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    // 自动演示：每 50 帧翻一张
    if (t % 45 === 0) {
      var avail = [];
      for (var k = 0; k < cards.length; k++) if (!matched[k] && flipped.indexOf(k) < 0) avail.push(k);
      if (!avail.length) {
        matched = {};
        flipped = [];
        return (labPreviewAnim = requestAnimationFrame(tick));
      }
      flipped.push(avail[Math.floor(Math.random() * avail.length)]);
      if (flipped.length >= 2) {
        if (cards[flipped[0]] === cards[flipped[1]]) {
          matched[flipped[0]] = matched[flipped[1]] = true;
        }
        setTimeout(function () {
          flipped = [];
        }, 400);
      }
    }
    labPreviewAnim = requestAnimationFrame(tick);
  }
  tick();
}

window.selectLabItem = selectLabItem;
window.hoverLabItem = hoverLabItem;
window.launchLabItem = launchLabItem;

var labAnimationId = null,
  labCanvas = null,
  labCtx = null,
  labTime = 0,
  labResizeHandler = null;
function initLabCanvas() {
  // 先停止任何正在运行的效果，防止状态冲突
  if (labAnimationId) {
    cancelAnimationFrame(labAnimationId);
    labAnimationId = null;
  }
  labCanvas = document.getElementById('lab-canvas');
  if (!labCanvas) return false;
  labCtx = labCanvas.getContext('2d');
  if (!labCtx) {
    toast('浏览器不支持 Canvas', 'err');
    return false;
  }
  labCanvas.width = window.innerWidth;
  labCanvas.height = window.innerHeight;
  labCanvas.classList.add('on');
  document.querySelector('.lab-close').classList.add('on');
  labCanvas.onmousemove = null;
  labCanvas.onclick = function (e) {
    if (e.target === labCanvas) stopLabEffect();
  };
  labCanvas.ontouchstart = null;
  labCanvas.ontouchmove = null;
  labTime = 0;
  // 窗口尺寸变化时更新画布
  if (labResizeHandler) window.removeEventListener('resize', labResizeHandler);
  labResizeHandler = function () {
    if (labCanvas) {
      labCanvas.width = window.innerWidth;
      labCanvas.height = window.innerHeight;
    }
  };
  window.addEventListener('resize', labResizeHandler);
  return true;
}
function stopLabEffect() {
  if (labAnimationId) {
    cancelAnimationFrame(labAnimationId);
    labAnimationId = null;
  }
  if (labCanvas) {
    labCanvas.classList.remove('on');
    labCanvas.onmousemove = null;
    labCanvas.onclick = null;
    labCanvas.ontouchstart = null;
    labCanvas.ontouchmove = null;
    labCanvas.ontouchend = null;
    if (labCanvas._dinoCleanup) {
      labCanvas._dinoCleanup();
      labCanvas._dinoCleanup = null;
    }
    if (labCanvas._snakeCleanup) {
      labCanvas._snakeCleanup();
      labCanvas._snakeCleanup = null;
    }
    if (labCanvas._reactionTimer) {
      clearTimeout(labCanvas._reactionTimer);
      labCanvas._reactionTimer = null;
    }
    if (labCanvas._memoryTimer) {
      clearTimeout(labCanvas._memoryTimer);
      labCanvas._memoryTimer = null;
    }
  }
  var closeBtn = document.querySelector('.lab-close');
  if (closeBtn) closeBtn.classList.remove('on');
  if (labCtx && labCanvas) labCtx.clearRect(0, 0, labCanvas.width, labCanvas.height);
  if (labResizeHandler) {
    window.removeEventListener('resize', labResizeHandler);
    labResizeHandler = null;
  }
  labTime = 0;
}

// 1. 流体渐变 - 基于噪声的流动色彩
function startFluid() {
  initLabCanvas();
  var noise = function (x, y, t) {
    return Math.sin(x * 0.01 + t) * Math.cos(y * 0.01 + t) * 0.5 + Math.sin((x + y) * 0.005 + t * 0.7) * 0.5;
  };
  var mouse = { x: labCanvas.width / 2, y: labCanvas.height / 2 };
  labCanvas.onmousemove = function (e) {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
  };
  function animate() {
    var w = labCanvas.width,
      h = labCanvas.height;
    var img = labCtx.createImageData(w, h);
    var d = img.data;
    for (var y = 0; y < h; y += 2) {
      for (var x = 0; x < w; x += 2) {
        var dx = (x - mouse.x) * 0.002,
          dy = (y - mouse.y) * 0.002;
        var n1 = noise(x, y, labTime * 0.01) + noise(x * 0.5, y * 0.5, labTime * 0.02);
        var n2 = noise(x + 100, y + 100, labTime * 0.015);
        var r = Math.sin(n1 * 3.14 + labTime * 0.02) * 127 + 128;
        var g = Math.sin(n1 * 3.14 + 2 + labTime * 0.025) * 127 + 128;
        var b = Math.sin(n1 * 3.14 + 4 + labTime * 0.03) * 127 + 128;
        for (var dy2 = 0; dy2 < 2; dy2++)
          for (var dx2 = 0; dx2 < 2; dx2++) {
            var i = ((y + dy2) * w + (x + dx2)) * 4;
            d[i] = r;
            d[i + 1] = g;
            d[i + 2] = b;
            d[i + 3] = 255;
          }
      }
    }
    labCtx.putImageData(img, 0, 0);
    labTime++;
    labAnimationId = requestAnimationFrame(animate);
  }
  animate();
}

// 2. 星云宇宙 - 3D星空粒子系统
function startNebula() {
  initLabCanvas();
  var stars = [],
    nebula = [];
  for (var i = 0; i < 800; i++) {
    stars.push({
      x: Math.random() * labCanvas.width,
      y: Math.random() * labCanvas.height,
      z: Math.random() * 3,
      size: Math.random() * 2,
      twinkle: Math.random() * Math.PI * 2,
    });
  }
  for (var i = 0; i < 50; i++) {
    nebula.push({
      x: Math.random() * labCanvas.width,
      y: Math.random() * labCanvas.height,
      r: 50 + Math.random() * 150,
      hue: Math.random() * 360,
      vx: (Math.random() - 0.5) * 0.3,
      vy: (Math.random() - 0.5) * 0.3,
    });
  }
  function animate() {
    labCtx.fillStyle = '#000';
    labCtx.fillRect(0, 0, labCanvas.width, labCanvas.height);
    // 星云
    for (var i = 0; i < nebula.length; i++) {
      var n = nebula[i];
      n.x += n.vx;
      n.y += n.vy;
      if (n.x < 0) n.x = labCanvas.width;
      if (n.x > labCanvas.width) n.x = 0;
      if (n.y < 0) n.y = labCanvas.height;
      if (n.y > labCanvas.height) n.y = 0;
      var grad = labCtx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
      grad.addColorStop(0, 'hsla(' + n.hue + ',80%,50%,0.1)');
      grad.addColorStop(0.5, 'hsla(' + n.hue + ',70%,40%,0.05)');
      grad.addColorStop(1, 'transparent');
      labCtx.fillStyle = grad;
      labCtx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
    }
    // 星星
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      s.z += 0.02;
      s.twinkle += 0.05;
      if (s.z > 3) s.z = 0;
      var scale = 1 - s.z / 4;
      var x = (s.x - labCanvas.width / 2) * scale + labCanvas.width / 2;
      var y = (s.y - labCanvas.height / 2) * scale + labCanvas.height / 2;
      var alpha = 0.3 + Math.sin(s.twinkle) * 0.4;
      labCtx.beginPath();
      labCtx.arc(x, y, s.size * scale, 0, Math.PI * 2);
      labCtx.fillStyle = 'rgba(255,255,255,' + alpha + ')';
      labCtx.fill();
    }
    labTime++;
    labAnimationId = requestAnimationFrame(animate);
  }
  animate();
}

// 3. 分形之树 - 递归分形生成
function startFractal() {
  initLabCanvas();
  function drawBranch(x, y, len, angle, depth, hue) {
    if (depth === 0 || len < 2) return;
    var x2 = x + Math.cos(angle) * len;
    var y2 = y + Math.sin(angle) * len;
    labCtx.beginPath();
    labCtx.moveTo(x, y);
    labCtx.lineTo(x2, y2);
    labCtx.strokeStyle = 'hsl(' + (hue + depth * 15) + ',70%,' + (40 + depth * 4) + '%)';
    labCtx.lineWidth = depth * 0.8;
    labCtx.stroke();
    var swing = Math.sin(labTime * 0.02 + depth * 0.3) * 0.1;
    drawBranch(x2, y2, len * 0.7, angle - 0.5 + swing, depth - 1, hue);
    drawBranch(x2, y2, len * 0.7, angle + 0.5 + swing, depth - 1, hue);
  }
  function animate() {
    labCtx.fillStyle = 'rgba(0,0,0,0.05)';
    labCtx.fillRect(0, 0, labCanvas.width, labCanvas.height);
    var hue = (labTime * 0.5) % 360;
    drawBranch(labCanvas.width / 2, labCanvas.height, 120, -Math.PI / 2, 11, hue);
    labTime++;
    labAnimationId = requestAnimationFrame(animate);
  }
  animate();
}

// 4. 极光 - 北极光效果
function startAurora() {
  initLabCanvas();
  var waves = [];
  for (var i = 0; i < 8; i++) {
    waves.push({
      y: labCanvas.height * 0.3 + Math.random() * labCanvas.height * 0.4,
      amplitude: 30 + Math.random() * 80,
      frequency: 0.002 + Math.random() * 0.003,
      speed: 0.02 + Math.random() * 0.02,
      phase: Math.random() * Math.PI * 2,
      hue: 100 + Math.random() * 80,
    });
  }
  function animate() {
    labCtx.fillStyle = '#001';
    labCtx.fillRect(0, 0, labCanvas.width, labCanvas.height);
    for (var i = 0; i < waves.length; i++) {
      var w = waves[i];
      w.phase += w.speed;
      labCtx.beginPath();
      labCtx.moveTo(0, labCanvas.height);
      for (var x = 0; x <= labCanvas.width; x += 5) {
        var y =
          w.y +
          Math.sin(x * w.frequency + w.phase) * w.amplitude +
          Math.sin(x * w.frequency * 2 + w.phase * 1.3) * w.amplitude * 0.5;
        labCtx.lineTo(x, y);
      }
      labCtx.lineTo(labCanvas.width, labCanvas.height);
      labCtx.closePath();
      var grad = labCtx.createLinearGradient(0, w.y - w.amplitude, 0, labCanvas.height);
      grad.addColorStop(0, 'hsla(' + w.hue + ',80%,50%,0.3)');
      grad.addColorStop(0.3, 'hsla(' + w.hue + ',70%,40%,0.15)');
      grad.addColorStop(1, 'transparent');
      labCtx.fillStyle = grad;
      labCtx.fill();
    }
    // 星星
    for (var i = 0; i < 100; i++) {
      var sx = (Math.sin(i * 123.456 + labTime * 0.001) * 0.5 + 0.5) * labCanvas.width;
      var sy = (Math.cos(i * 789.012 + labTime * 0.002) * 0.5 + 0.5) * labCanvas.height * 0.6;
      var alpha = 0.3 + Math.sin(labTime * 0.1 + i) * 0.3;
      labCtx.beginPath();
      labCtx.arc(sx, sy, 1, 0, Math.PI * 2);
      labCtx.fillStyle = 'rgba(255,255,255,' + alpha + ')';
      labCtx.fill();
    }
    labTime++;
    labAnimationId = requestAnimationFrame(animate);
  }
  animate();
}

// 5. 几何万花筒 - 旋转对称图案
function startKaleidoscope() {
  initLabCanvas();
  var cx = labCanvas.width / 2,
    cy = labCanvas.height / 2;
  var segments = 12;
  var shapes = [];
  for (var i = 0; i < 30; i++) {
    shapes.push({
      r: 50 + Math.random() * 200,
      angle: Math.random() * Math.PI * 2,
      size: 5 + Math.random() * 30,
      rotation: Math.random() * Math.PI * 2,
      speed: (Math.random() - 0.5) * 0.02,
      rspeed: (Math.random() - 0.5) * 0.05,
      hue: Math.random() * 360,
      sides: 3 + Math.floor(Math.random() * 4),
    });
  }
  function animate() {
    labCtx.fillStyle = 'rgba(0,0,0,0.1)';
    labCtx.fillRect(0, 0, labCanvas.width, labCanvas.height);
    for (var s = 0; s < segments; s++) {
      labCtx.save();
      labCtx.translate(cx, cy);
      labCtx.rotate((s * Math.PI * 2) / segments + labTime * 0.005);
      for (var i = 0; i < shapes.length; i++) {
        var sh = shapes[i];
        sh.angle += sh.speed;
        sh.rotation += sh.rspeed;
        var x = Math.cos(sh.angle) * sh.r;
        var y = Math.sin(sh.angle) * sh.r;
        labCtx.save();
        labCtx.translate(x, y);
        labCtx.rotate(sh.rotation);
        labCtx.fillStyle = 'hsla(' + ((sh.hue + labTime * 0.5) % 360) + ',70%,50%,0.6)';
        labCtx.beginPath();
        // 多边形
        var sides = sh.sides;
        for (var j = 0; j < sides; j++) {
          var a = (j * Math.PI * 2) / sides;
          var px = Math.cos(a) * sh.size,
            py = Math.sin(a) * sh.size;
          if (j === 0) labCtx.moveTo(px, py);
          else labCtx.lineTo(px, py);
        }
        labCtx.closePath();
        labCtx.fill();
        labCtx.restore();
      }
      labCtx.restore();
    }
    labTime++;
    labAnimationId = requestAnimationFrame(animate);
  }
  animate();
}

// 6. 波浪海洋 - 海浪模拟
function startOcean() {
  initLabCanvas();
  var waves = [];
  for (var i = 0; i < 5; i++) {
    waves.push({
      y: labCanvas.height * 0.5 + i * 40,
      amplitude: 20 + Math.random() * 40,
      frequency: 0.005 + Math.random() * 0.01,
      speed: 0.02 + Math.random() * 0.02,
      phase: Math.random() * Math.PI * 2,
      hue: 200 + i * 10,
    });
  }
  var foam = [];
  function animate() {
    var grad = labCtx.createLinearGradient(0, 0, 0, labCanvas.height);
    grad.addColorStop(0, '#1a1a2e');
    grad.addColorStop(0.5, '#16213e');
    grad.addColorStop(1, '#0f3460');
    labCtx.fillStyle = grad;
    labCtx.fillRect(0, 0, labCanvas.width, labCanvas.height);
    // 月亮
    labCtx.beginPath();
    labCtx.arc(labCanvas.width * 0.8, 80, 40, 0, Math.PI * 2);
    labCtx.fillStyle = 'rgba(255,255,200,0.9)';
    labCtx.fill();
    labCtx.beginPath();
    labCtx.arc(labCanvas.width * 0.8 + 15, 75, 35, 0, Math.PI * 2);
    labCtx.fillStyle = '#1a1a2e';
    labCtx.fill();
    // 波浪
    for (var i = waves.length - 1; i >= 0; i--) {
      var w = waves[i];
      w.phase += w.speed;
      labCtx.beginPath();
      labCtx.moveTo(0, labCanvas.height);
      for (var x = 0; x <= labCanvas.width; x += 5) {
        var y = w.y + Math.sin(x * w.frequency + w.phase) * w.amplitude;
        y += Math.sin(x * w.frequency * 2 + w.phase * 1.5) * w.amplitude * 0.3;
        labCtx.lineTo(x, y);
        // 泡沫
        if (Math.random() < 0.002 && i === 0) {
          foam.push({ x: x, y: y - 5, life: 30, vx: Math.random() * 2 - 1 });
        }
      }
      labCtx.lineTo(labCanvas.width, labCanvas.height);
      labCtx.closePath();
      var waveGrad = labCtx.createLinearGradient(0, w.y - w.amplitude, 0, labCanvas.height);
      waveGrad.addColorStop(0, 'hsla(' + w.hue + ',70%,' + (40 - i * 5) + '%,0.8)');
      waveGrad.addColorStop(1, 'hsla(' + (w.hue + 20) + ',60%,30%,0.9)');
      labCtx.fillStyle = waveGrad;
      labCtx.fill();
    }
    // 泡沫
    for (var i = foam.length - 1; i >= 0; i--) {
      var f = foam[i];
      f.x += f.vx;
      f.y -= 0.5;
      f.life--;
      labCtx.beginPath();
      labCtx.arc(f.x, f.y, 2, 0, Math.PI * 2);
      labCtx.fillStyle = 'rgba(255,255,255,' + (f.life / 30) * 0.8 + ')';
      labCtx.fill();
      if (f.life <= 0) foam.splice(i, 1);
    }
    labTime++;
    labAnimationId = requestAnimationFrame(animate);
  }
  animate();
}

// 7. 打砖块游戏
function startBreakout() {
  initLabCanvas();
  var isMobile = labCanvas.width < 720;
  var paddleW = isMobile ? Math.max(70, labCanvas.width * 0.22) : 100,
    paddleH = isMobile ? 14 : 12;
  var paddleX = (labCanvas.width - paddleW) / 2;
  var ballR = isMobile ? 10 : 8,
    ballX = labCanvas.width / 2,
    ballY = labCanvas.height - 60;
  var baseSpeed = isMobile ? 3.4 : 4;
  var ballDX = baseSpeed,
    ballDY = -baseSpeed;
  var brickCols = isMobile ? 6 : 8,
    brickRows = 5;
  var sidePad = isMobile ? 12 : 30;
  var brickW = (labCanvas.width - sidePad * 2 - (brickCols - 1) * 6) / brickCols,
    brickH = isMobile ? 20 : 25,
    brickPad = 6,
    brickTop = isMobile ? 80 : 60;
  var bricks = [],
    score = 0,
    lives = 3,
    gameOver = false,
    win = false;
  var colors = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6'];
  var paddleBottom = isMobile ? 50 : 30; // 给拇指留出空间

  for (var r = 0; r < brickRows; r++) {
    bricks[r] = [];
    for (var c = 0; c < brickCols; c++) {
      bricks[r][c] = {
        x: sidePad + c * (brickW + brickPad),
        y: brickTop + r * (brickH + brickPad),
        alive: true,
        color: colors[r],
      };
    }
  }

  function movePaddleTo(clientX) {
    var rect = labCanvas.getBoundingClientRect();
    var x = clientX - rect.left;
    paddleX = Math.max(0, Math.min(labCanvas.width - paddleW, x - paddleW / 2));
  }
  labCanvas.onmousemove = function (e) {
    movePaddleTo(e.clientX);
  };
  labCanvas.ontouchstart = function (e) {
    if (e.touches[0]) movePaddleTo(e.touches[0].clientX);
  };
  labCanvas.ontouchmove = function (e) {
    if (e.touches[0]) {
      e.preventDefault();
      movePaddleTo(e.touches[0].clientX);
    }
  };
  // 点击重开
  labCanvas.onclick = function () {
    if (gameOver || win) {
      stopLabEffect();
      setTimeout(startBreakout, 50);
    }
  };

  function draw() {
    labCtx.fillStyle = '#0f172a';
    labCtx.fillRect(0, 0, labCanvas.width, labCanvas.height);
    // 砖块
    for (var r = 0; r < brickRows; r++) {
      for (var c = 0; c < brickCols; c++) {
        var b = bricks[r][c];
        if (b.alive) {
          labCtx.fillStyle = b.color;
          labCtx.beginPath();
          labCtx.roundRect(b.x, b.y, brickW, brickH, 4);
          labCtx.fill();
        }
      }
    }
    // 挡板
    var paddleGrad = labCtx.createLinearGradient(paddleX, 0, paddleX + paddleW, 0);
    paddleGrad.addColorStop(0, '#8b5cf6');
    paddleGrad.addColorStop(1, '#a78bfa');
    labCtx.fillStyle = paddleGrad;
    labCtx.beginPath();
    labCtx.roundRect(paddleX, labCanvas.height - paddleBottom, paddleW, paddleH, 6);
    labCtx.fill();
    // 球
    labCtx.fillStyle = '#fff';
    labCtx.beginPath();
    labCtx.arc(ballX, ballY, ballR, 0, Math.PI * 2);
    labCtx.fill();
    // 分数
    labCtx.fillStyle = '#fff';
    labCtx.font = 'bold ' + (isMobile ? 14 : 16) + 'px system-ui';
    labCtx.fillText('得分: ' + score + '  |  生命: ' + lives, 16, isMobile ? 28 : 30);
    if (isMobile && score === 0 && lives === 3) {
      labCtx.fillStyle = 'rgba(255,255,255,0.5)';
      labCtx.font = '12px system-ui';
      labCtx.textAlign = 'center';
      labCtx.fillText('手指滑动控制挡板', labCanvas.width / 2, labCanvas.height - paddleBottom - 24);
      labCtx.textAlign = 'left';
    }
    if (gameOver) {
      labCtx.fillStyle = 'rgba(0,0,0,0.8)';
      labCtx.fillRect(0, 0, labCanvas.width, labCanvas.height);
      labCtx.fillStyle = '#fff';
      labCtx.font = 'bold ' + (isMobile ? 24 : 32) + 'px system-ui';
      labCtx.textAlign = 'center';
      labCtx.fillText('游戏结束!', labCanvas.width / 2, labCanvas.height / 2 - 20);
      labCtx.font = (isMobile ? 14 : 18) + 'px system-ui';
      labCtx.fillText('最终得分: ' + score, labCanvas.width / 2, labCanvas.height / 2 + 14);
      labCtx.fillText('点击屏幕重开', labCanvas.width / 2, labCanvas.height / 2 + 40);
      labCtx.textAlign = 'left';
    }
    if (win) {
      labCtx.fillStyle = 'rgba(0,0,0,0.8)';
      labCtx.fillRect(0, 0, labCanvas.width, labCanvas.height);
      labCtx.fillStyle = '#4ade80';
      labCtx.font = 'bold ' + (isMobile ? 24 : 32) + 'px system-ui';
      labCtx.textAlign = 'center';
      labCtx.fillText('恭喜通关!', labCanvas.width / 2, labCanvas.height / 2 - 10);
      labCtx.fillStyle = '#fff';
      labCtx.font = (isMobile ? 14 : 18) + 'px system-ui';
      labCtx.fillText('点击屏幕再来一局', labCanvas.width / 2, labCanvas.height / 2 + 30);
      labCtx.textAlign = 'left';
    }
  }

  function update() {
    if (gameOver || win) {
      draw();
      return;
    }
    ballX += ballDX;
    ballY += ballDY;
    if (ballX < ballR || ballX > labCanvas.width - ballR) ballDX = -ballDX;
    if (ballY < ballR) ballDY = -ballDY;
    if (
      ballY + ballR > labCanvas.height - paddleBottom &&
      ballY - ballR < labCanvas.height - paddleBottom + paddleH &&
      ballX > paddleX &&
      ballX < paddleX + paddleW
    ) {
      ballDY = -Math.abs(ballDY);
      var rel = (ballX - (paddleX + paddleW / 2)) / (paddleW / 2); // -1..1
      rel = Math.max(-1, Math.min(1, rel));
      var cap = isMobile ? 3.5 : 4.5;
      ballDX = cap * rel;
    }
    if (ballY > labCanvas.height) {
      lives--;
      if (lives <= 0) {
        gameOver = true;
        draw();
        return;
      }
      ballX = labCanvas.width / 2;
      ballY = labCanvas.height - 60;
      ballDX = baseSpeed;
      ballDY = -baseSpeed;
    }
    var allDestroyed = true;
    for (var r = 0; r < brickRows; r++) {
      for (var c = 0; c < brickCols; c++) {
        var b = bricks[r][c];
        if (b.alive) {
          allDestroyed = false;
          if (ballX > b.x && ballX < b.x + brickW && ballY > b.y && ballY < b.y + brickH) {
            b.alive = false;
            ballDY = -ballDY;
            score += 10;
          }
        }
      }
    }
    if (allDestroyed) {
      win = true;
      draw();
      return;
    }
    draw();
    labAnimationId = requestAnimationFrame(update);
  }

  draw();
  update();
}

// 9. 粒子流 - 鼠标交互
function startParticleFlow() {
  initLabCanvas();
  var particles = [];
  var mouse = { x: labCanvas.width / 2, y: labCanvas.height / 2 };

  for (var i = 0; i < 300; i++) {
    particles.push({
      x: Math.random() * labCanvas.width,
      y: Math.random() * labCanvas.height,
      vx: 0,
      vy: 0,
      size: 1 + Math.random() * 2,
      hue: 250 + Math.random() * 60,
    });
  }

  labCanvas.onmousemove = function (e) {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
  };

  function animate() {
    labCtx.fillStyle = 'rgba(10,10,20,0.1)';
    labCtx.fillRect(0, 0, labCanvas.width, labCanvas.height);

    particles.forEach(function (p) {
      var dx = mouse.x - p.x;
      var dy = mouse.y - p.y;
      var dist = Math.sqrt(dx * dx + dy * dy);
      var force = Math.min(50 / dist, 2);

      p.vx += dx * force * 0.001;
      p.vy += dy * force * 0.001;
      p.vx *= 0.98;
      p.vy *= 0.98;
      p.x += p.vx;
      p.y += p.vy;

      if (p.x < 0) p.x = labCanvas.width;
      if (p.x > labCanvas.width) p.x = 0;
      if (p.y < 0) p.y = labCanvas.height;
      if (p.y > labCanvas.height) p.y = 0;

      labCtx.beginPath();
      labCtx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      labCtx.fillStyle = 'hsla(' + p.hue + ',80%,60%,0.8)';
      labCtx.fill();
    });

    // 连线
    labCtx.strokeStyle = 'rgba(139,92,246,0.1)';
    labCtx.lineWidth = 0.5;
    for (var i = 0; i < particles.length; i++) {
      for (var j = i + 1; j < particles.length; j++) {
        var dx = particles[i].x - particles[j].x;
        var dy = particles[i].y - particles[j].y;
        if (dx * dx + dy * dy < 2500) {
          labCtx.beginPath();
          labCtx.moveTo(particles[i].x, particles[i].y);
          labCtx.lineTo(particles[j].x, particles[j].y);
          labCtx.stroke();
        }
      }
    }

    labTime++;
    labAnimationId = requestAnimationFrame(animate);
  }
  animate();
}

/* ═══ 小游戏 ═══ */
// 像素恐龙
function startDino() {
  if (!initLabCanvas()) return;
  var w = labCanvas.width,
    h = labCanvas.height;
  var groundY = h * 0.72;
  var dino = { x: w * 0.12, y: groundY, vy: 0, w: 28, h: 32, duck: false };
  var obs = [],
    speed = 5,
    score = 0,
    best = parseInt(localStorage.getItem('dino_best') || '0', 10);
  var over = false,
    frame = 0,
    paused = false;
  function spawn() {
    var t = Math.random() < 0.7 ? 'cactus' : 'bird';
    if (t === 'cactus') {
      var ws = 12 + Math.random() * 18;
      obs.push({ type: 'cactus', x: w, y: groundY - 24, w: ws, h: 28 });
    } else {
      obs.push({ type: 'bird', x: w, y: groundY - 50 - Math.random() * 30, w: 32, h: 20 });
    }
  }
  spawn();
  function jump() {
    if (!over && dino.y >= groundY - 1) {
      dino.vy = -12;
    }
  }
  function duckStart() {
    dino.duck = true;
  }
  function duckEnd() {
    dino.duck = false;
  }
  function restart() {
    over = false;
    obs = [];
    speed = 5;
    score = 0;
    dino.y = groundY;
    dino.vy = 0;
    spawn();
    loop();
  }
  var keyH = function (e) {
    if (e.code === 'Space' || e.code === 'ArrowUp') {
      e.preventDefault();
      over ? restart() : jump();
    }
    if (e.code === 'ArrowDown') {
      e.preventDefault();
      duckStart();
    }
  };
  var keyU = function (e) {
    if (e.code === 'ArrowDown') {
      duckEnd();
    }
  };
  window.addEventListener('keydown', keyH);
  window.addEventListener('keyup', keyU);
  labCanvas.ontouchstart = function (e) {
    e.preventDefault();
    if (over) {
      restart();
      return;
    }
    var ty = e.touches[0].clientY;
    if (ty > h * 0.65) duckStart();
    else jump();
  };
  labCanvas.ontouchend = function () {
    duckEnd();
  };
  labCanvas.onclick = function () {
    if (over) {
      restart();
      return;
    }
    jump();
  };
  labCanvas._dinoCleanup = function () {
    window.removeEventListener('keydown', keyH);
    window.removeEventListener('keyup', keyU);
  };
  function draw() {
    var isDark = true;
    labCtx.fillStyle = isDark ? '#1a1a2e' : '#f8f9fa';
    labCtx.fillRect(0, 0, w, h);
    // 云
    labCtx.fillStyle = isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)';
    for (var i = 0; i < 3; i++) {
      var cx = ((frame * 0.5 + i * 250) % (w + 100)) - 50;
      labCtx.beginPath();
      labCtx.arc(cx, h * 0.2 + i * 20, 14, 0, 6.28);
      labCtx.arc(cx + 16, h * 0.2 + i * 20, 18, 0, 6.28);
      labCtx.arc(cx + 32, h * 0.2 + i * 20, 12, 0, 6.28);
      labCtx.fill();
    }
    // 地面
    labCtx.strokeStyle = isDark ? '#666' : '#888';
    labCtx.lineWidth = 2;
    labCtx.beginPath();
    labCtx.moveTo(0, groundY + 4);
    labCtx.lineTo(w, groundY + 4);
    labCtx.stroke();
    // 恐龙
    var dy = dino.duck ? dino.y + 8 : dino.y;
    var dh = dino.duck ? dino.h - 10 : dino.h;
    labCtx.fillStyle = isDark ? '#e5e7eb' : '#333';
    labCtx.fillRect(dino.x, dy - dh, dino.w, dh);
    labCtx.fillRect(dino.x + dino.w - 4, dy - dh - 8, 12, 10);
    labCtx.fillStyle = '#0ea5e9';
    labCtx.fillRect(dino.x + dino.w + 2, dy - dh - 4, 2, 2);
    // 腿动画
    if (dino.y >= groundY - 1 && !over) {
      var leg = Math.floor(frame / 8) % 2;
      labCtx.fillStyle = isDark ? '#e5e7eb' : '#333';
      labCtx.fillRect(dino.x + 4, dy, 5, 5);
      labCtx.fillRect(dino.x + 16, dy, 5, 5);
      if (leg) labCtx.fillRect(dino.x + 4, dy + 4, 5, 3);
    }
    // 障碍
    obs.forEach(function (o) {
      if (o.type === 'cactus') {
        labCtx.fillStyle = '#22c55e';
        labCtx.fillRect(o.x, o.y, o.w, o.h);
        labCtx.fillRect(o.x - 4, o.y + 6, 4, 8);
        labCtx.fillRect(o.x + o.w, o.y + 10, 4, 8);
      } else {
        labCtx.fillStyle = isDark ? '#fca5a5' : '#ef4444';
        var fly = Math.floor(frame / 10) % 2;
        labCtx.fillRect(o.x + 8, o.y, 16, o.h);
        if (fly) (labCtx.fillRect(o.x, o.y - 4, 8, 6), labCtx.fillRect(o.x + 24, o.y - 4, 8, 6));
        else (labCtx.fillRect(o.x, o.y + 8, 8, 6), labCtx.fillRect(o.x + 24, o.y + 8, 8, 6));
      }
    });
    // 分数
    labCtx.fillStyle = isDark ? '#e5e7eb' : '#333';
    labCtx.font = 'bold 18px monospace';
    labCtx.textAlign = 'right';
    labCtx.fillText(
      'HI ' + String(best).padStart(5, '0') + '  ' + String(score).padStart(5, '0'),
      w - 20,
      30
    );
    labCtx.textAlign = 'left';
    if (over) {
      labCtx.fillStyle = 'rgba(0,0,0,0.55)';
      labCtx.fillRect(0, 0, w, h);
      labCtx.fillStyle = '#fff';
      labCtx.font = 'bold 32px system-ui';
      labCtx.textAlign = 'center';
      labCtx.fillText('Game Over', w / 2, h / 2 - 10);
      labCtx.font = '16px system-ui';
      labCtx.fillText('空格 / 点击屏幕 重开', w / 2, h / 2 + 22);
      labCtx.textAlign = 'left';
    }
  }
  function loop() {
    if (over) {
      draw();
      return;
    }
    frame++;
    dino.vy += 0.6;
    dino.y += dino.vy;
    if (dino.y > groundY) {
      dino.y = groundY;
      dino.vy = 0;
    }
    obs.forEach(function (o) {
      o.x -= speed;
    });
    obs = obs.filter(function (o) {
      return o.x + o.w > 0;
    });
    if (obs.length < 2 && (obs.length === 0 || w - obs[obs.length - 1].x > 200 + Math.random() * 200))
      spawn();
    score++;
    if (score % 800 === 0 && speed < 9) speed += 0.2;
    // 碰撞（使用与绘制一致的可视包围盒，收窄 2px 减少误判）
    obs.forEach(function (o) {
      var dtop = (dino.duck ? dino.y + 8 : dino.y) - (dino.duck ? dino.h - 10 : dino.h);
      var dbot = dino.duck ? dino.y + 8 : dino.y;
      var dleft = dino.x + 2,
        dright = dino.x + dino.w - 2;
      if (dleft < o.x + o.w - 2 && dright > o.x + 2 && dtop < o.y + o.h - 2 && dbot > o.y + 2) {
        over = true;
        if (score > best) {
          best = score;
          try {
            localStorage.setItem('dino_best', String(best));
          } catch (e) {}
        }
      }
    });
    draw();
    labAnimationId = requestAnimationFrame(loop);
  }
  loop();
}
// 贪吃蛇
function startSnake() {
  if (!initLabCanvas()) return;
  var w = labCanvas.width,
    h = labCanvas.height;
  var isMobile = w < 720;
  var cell = isMobile ? Math.max(14, Math.floor(w / 24)) : 22;
  var cols = Math.floor(w / cell),
    rows = Math.floor(h / cell);
  var snake = [{ x: Math.floor(cols / 2), y: Math.floor(rows / 2) }],
    dir = { x: 1, y: 0 },
    nextDir = { x: 1, y: 0 };
  var food = randFood(),
    score = 0,
    best = parseInt(localStorage.getItem('snake_best') || '0', 10);
  var tick = 0,
    speed = 6,
    over = false,
    win = false;
  function randFood() {
    var f, ok;
    do {
      f = { x: Math.floor(Math.random() * cols), y: Math.floor(Math.random() * rows) };
      ok = !snake.some(function (s) {
        return s.x === f.x && s.y === f.y;
      });
    } while (!ok);
    return f;
  }
  function setDir(x, y) {
    if (x === -dir.x && y === -dir.y) return;
    nextDir = { x: x, y: y };
  }
  var keyH = function (e) {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setDir(0, -1);
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setDir(0, 1);
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setDir(-1, 0);
    }
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setDir(1, 0);
    }
    if (e.code === 'Space' && over) {
      restart();
    }
  };
  window.addEventListener('keydown', keyH);
  labCanvas._snakeCleanup = function () {
    window.removeEventListener('keydown', keyH);
  };
  var touchStart = null;
  labCanvas.ontouchstart = function (e) {
    if (over) {
      restart();
      return;
    }
    touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  labCanvas.ontouchmove = function (e) {
    if (!touchStart) return;
    e.preventDefault();
    var dx = e.touches[0].clientX - touchStart.x,
      dy = e.touches[0].clientY - touchStart.y;
    if (Math.abs(dx) < 20 && Math.abs(dy) < 20) return;
    if (Math.abs(dx) > Math.abs(dy)) setDir(dx > 0 ? 1 : -1, 0);
    else setDir(0, dy > 0 ? 1 : -1);
    touchStart = null;
  };
  labCanvas.onclick = function () {
    if (over) restart();
  };
  function restart() {
    snake = [{ x: Math.floor(cols / 2), y: Math.floor(rows / 2) }];
    dir = { x: 1, y: 0 };
    nextDir = { x: 1, y: 0 };
    food = randFood();
    score = 0;
    speed = 6;
    over = false;
    win = false;
    loop();
  }
  function draw() {
    labCtx.fillStyle = '#0f172a';
    labCtx.fillRect(0, 0, w, h);
    // 网格
    labCtx.strokeStyle = 'rgba(255,255,255,0.03)';
    for (var i = 0; i <= cols; i++) {
      labCtx.beginPath();
      labCtx.moveTo(i * cell, 0);
      labCtx.lineTo(i * cell, rows * cell);
      labCtx.stroke();
    }
    for (var j = 0; j <= rows; j++) {
      labCtx.beginPath();
      labCtx.moveTo(0, j * cell);
      labCtx.lineTo(cols * cell, j * cell);
      labCtx.stroke();
    }
    // 食物
    labCtx.fillStyle = '#ef4444';
    labCtx.beginPath();
    labCtx.arc(food.x * cell + cell / 2, food.y * cell + cell / 2, cell * 0.4, 0, 6.28);
    labCtx.fill();
    // 蛇
    snake.forEach(function (s, i) {
      var hue = 140 + i * 2;
      labCtx.fillStyle =
        i === 0 ? '#22c55e' : 'hsl(' + ((hue % 120) + 100) + ',70%,' + Math.max(35, 55 - i * 0.5) + '%)';
      labCtx.beginPath();
      labCtx.roundRect(s.x * cell + 1, s.y * cell + 1, cell - 2, cell - 2, 4);
      labCtx.fill();
      if (i === 0) {
        labCtx.fillStyle = '#fff';
        var ex = s.x * cell + cell / 2 + dir.x * cell * 0.2,
          ey = s.y * cell + cell / 2 + dir.y * cell * 0.2;
        labCtx.beginPath();
        labCtx.arc(ex - 3, ey - 2, 2, 0, 6.28);
        labCtx.arc(ex + 3, ey - 2, 2, 0, 6.28);
        labCtx.fill();
      }
    });
    // 分数
    labCtx.fillStyle = '#fff';
    labCtx.font = 'bold 16px system-ui';
    labCtx.fillText('得分 ' + score + '  ·  最佳 ' + best, 16, 28);
    if (over) {
      labCtx.fillStyle = 'rgba(0,0,0,0.65)';
      labCtx.fillRect(0, 0, w, h);
      labCtx.fillStyle = '#fff';
      labCtx.font = 'bold 32px system-ui';
      labCtx.textAlign = 'center';
      labCtx.fillText(win ? '通关！' : 'Game Over', w / 2, h / 2 - 10);
      labCtx.font = '16px system-ui';
      labCtx.fillText('点击 / 空格 重开', w / 2, h / 2 + 22);
      labCtx.textAlign = 'left';
    }
  }
  function loop() {
    if (over) {
      draw();
      return;
    }
    tick++;
    if (tick % Math.max(6, 14 - Math.floor(score / 120)) === 0) {
      dir = nextDir;
      var head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
      if (
        head.x < 0 ||
        head.x >= cols ||
        head.y < 0 ||
        head.y >= rows ||
        snake.some(function (s) {
          return s.x === head.x && s.y === head.y;
        })
      ) {
        over = true;
        if (score > best) {
          best = score;
          try {
            localStorage.setItem('snake_best', String(best));
          } catch (e) {}
        }
      } else {
        snake.unshift(head);
        if (head.x === food.x && head.y === food.y) {
          score += 10;
          if (snake.length >= cols * rows) {
            win = true;
            over = true;
          } else food = randFood();
        } else snake.pop();
      }
    }
    draw();
    labAnimationId = requestAnimationFrame(loop);
  }
  loop();
}
// 反应力测试
function startReaction() {
  if (!initLabCanvas()) return;
  var w = labCanvas.width,
    h = labCanvas.height;
  var state = 'ready',
    startTime = 0,
    reactionTime = 0;
  var bestRaw = parseInt(localStorage.getItem('reaction_best') || '-1', 10);
  var best = isNaN(bestRaw) ? -1 : bestRaw;
  function schedule() {
    state = 'waiting';
    if (labCanvas._reactionTimer) clearTimeout(labCanvas._reactionTimer);
    labCanvas._reactionTimer = setTimeout(
      function () {
        state = 'go';
        startTime = performance.now();
        draw();
      },
      1000 + Math.random() * 3000
    );
  }
  function onTap() {
    if (state === 'ready') {
      schedule();
    } else if (state === 'waiting') {
      if (labCanvas._reactionTimer) {
        clearTimeout(labCanvas._reactionTimer);
        labCanvas._reactionTimer = null;
      }
      state = 'fail';
    } else if (state === 'go') {
      reactionTime = Math.round(performance.now() - startTime);
      if (best < 0 || reactionTime < best) {
        best = reactionTime;
        try {
          localStorage.setItem('reaction_best', String(best));
        } catch (e) {}
      }
      state = 'done';
    } else if (state === 'done' || state === 'fail') {
      state = 'ready';
    }
    draw();
  }
  labCanvas.onclick = onTap;
  labCanvas.ontouchstart = function (e) {
    e.preventDefault();
    onTap();
  };
  function draw() {
    var bg = '#1e293b',
      txt = '#fff',
      sub = '准备好后点击屏幕开始';
    var bestStr = best < 0 ? '—' : best + ' ms';
    if (state === 'waiting') {
      bg = '#b91c1c';
      sub = '等变绿…千万别抢跳！';
    } else if (state === 'go') {
      bg = '#16a34a';
      sub = '现在！点击！';
    } else if (state === 'done') {
      bg = '#0f172a';
      sub = reactionTime + ' ms  ·  最佳 ' + bestStr + '  （点击重试）';
    } else if (state === 'fail') {
      bg = '#dc2626';
      sub = '抢跳了，点击重新开始';
    }
    labCtx.fillStyle = bg;
    labCtx.fillRect(0, 0, w, h);
    labCtx.fillStyle = txt;
    labCtx.font = 'bold ' + (w < 720 ? 32 : 48) + 'px system-ui';
    labCtx.textAlign = 'center';
    labCtx.fillText(
      state === 'go'
        ? '点！'
        : state === 'waiting'
          ? '...'
          : state === 'done'
            ? reactionTime + ' ms'
            : '反应力测试',
      w / 2,
      h / 2 - 10
    );
    labCtx.font = (w < 720 ? 14 : 18) + 'px system-ui';
    labCtx.fillText(sub, w / 2, h / 2 + 30);
    labCtx.textAlign = 'left';
  }
  draw();
}
// 记忆翻牌
function startMemory() {
  if (!initLabCanvas()) return;
  var w = labCanvas.width,
    h = labCanvas.height;
  var isMobile = w < 720;
  var cols = isMobile ? 4 : 6,
    rows = isMobile ? 4 : 3;
  var pad = 12;
  var maxW = Math.min(w - 40, 900);
  var cw = (maxW - pad * (cols - 1)) / cols,
    ch = cw * 1.25;
  if (ch * rows + pad * (rows - 1) > h - 120) ch = (h - 120 - pad * (rows - 1)) / rows;
  var offX = (w - (cw * cols + pad * (cols - 1))) / 2,
    offY = (h - (ch * rows + pad * (rows - 1))) / 2;
  var pool = ['🍎', '🍌', '🍇', '🍓', '🍊', '🍑', '🍋', '🍉', '🥝', '🍒', '🥭', '🍍'];
  var total = cols * rows;
  var cards = [];
  for (var i = 0; i < total / 2; i++) {
    cards.push(pool[i % pool.length]);
    cards.push(pool[i % pool.length]);
  }
  cards.sort(function () {
    return Math.random() - 0.5;
  });
  var flipped = [],
    matched = {},
    moves = 0,
    startMs = performance.now(),
    locked = false,
    won = false;
  function onTap(x, y) {
    if (locked || won) return;
    for (var r = 0; r < rows; r++)
      for (var c = 0; c < cols; c++) {
        var i = r * cols + c,
          cx = offX + c * (cw + pad),
          cy = offY + r * (ch + pad);
        if (x >= cx && x < cx + cw && y >= cy && y < cy + ch) {
          if (matched[i] || flipped.indexOf(i) >= 0) return;
          flipped.push(i);
          if (flipped.length === 2) {
            moves++;
            if (cards[flipped[0]] === cards[flipped[1]]) {
              matched[flipped[0]] = matched[flipped[1]] = true;
              flipped = [];
              if (Object.keys(matched).length === total) {
                won = true;
              }
            } else {
              locked = true;
              if (labCanvas._memoryTimer) clearTimeout(labCanvas._memoryTimer);
              labCanvas._memoryTimer = setTimeout(function () {
                flipped = [];
                locked = false;
                labCanvas._memoryTimer = null;
                draw();
              }, 700);
            }
          }
          draw();
          return;
        }
      }
  }
  labCanvas.onclick = function (e) {
    var rect = labCanvas.getBoundingClientRect();
    onTap(e.clientX - rect.left, e.clientY - rect.top);
  };
  labCanvas.ontouchstart = function (e) {
    e.preventDefault();
    var rect = labCanvas.getBoundingClientRect();
    onTap(e.touches[0].clientX - rect.left, e.touches[0].clientY - rect.top);
  };
  function draw() {
    labCtx.fillStyle = '#0f172a';
    labCtx.fillRect(0, 0, w, h);
    labCtx.fillStyle = '#fff';
    labCtx.font = 'bold 16px system-ui';
    var elapsed = Math.round((performance.now() - startMs) / 1000);
    labCtx.fillText('步数 ' + moves + '  ·  用时 ' + elapsed + 's', 16, 28);
    for (var r = 0; r < rows; r++)
      for (var c = 0; c < cols; c++) {
        var i = r * cols + c,
          cx = offX + c * (cw + pad),
          cy = offY + r * (ch + pad);
        var shown = matched[i] || flipped.indexOf(i) >= 0;
        labCtx.fillStyle = matched[i] ? '#22c55e' : shown ? '#fbbf24' : '#3b82f6';
        labCtx.beginPath();
        labCtx.roundRect(cx, cy, cw, ch, 10);
        labCtx.fill();
        if (shown) {
          labCtx.fillStyle = '#fff';
          labCtx.font = 'bold ' + Math.min(cw, ch) * 0.5 + 'px system-ui';
          labCtx.textAlign = 'center';
          labCtx.textBaseline = 'middle';
          labCtx.fillText(cards[i], cx + cw / 2, cy + ch / 2);
          labCtx.textAlign = 'left';
          labCtx.textBaseline = 'alphabetic';
        } else {
          labCtx.fillStyle = 'rgba(255,255,255,0.3)';
          labCtx.font = 'bold ' + Math.min(cw, ch) * 0.4 + 'px system-ui';
          labCtx.textAlign = 'center';
          labCtx.textBaseline = 'middle';
          labCtx.fillText('?', cx + cw / 2, cy + ch / 2);
          labCtx.textAlign = 'left';
          labCtx.textBaseline = 'alphabetic';
        }
      }
    if (won) {
      labCtx.fillStyle = 'rgba(0,0,0,0.7)';
      labCtx.fillRect(0, 0, w, h);
      labCtx.fillStyle = '#4ade80';
      labCtx.font = 'bold 36px system-ui';
      labCtx.textAlign = 'center';
      labCtx.fillText('完美！', w / 2, h / 2 - 10);
      labCtx.fillStyle = '#fff';
      labCtx.font = '18px system-ui';
      labCtx.fillText(
        moves + ' 步 / ' + Math.round((performance.now() - startMs) / 1000) + ' 秒',
        w / 2,
        h / 2 + 22
      );
      labCtx.textAlign = 'left';
    }
  }
  draw();
}
window.startDino = startDino;
window.startSnake = startSnake;
window.startReaction = startReaction;
window.startMemory = startMemory;

function renderDash() {
  var pub = posts.filter(function (p) {
    return !p.draft;
  });
  var tw = pub.reduce(function (a, p) {
    return a + wcFromBlocks(p.blocks || []);
  }, 0);
  var m = tagMap();
  if (isVisitorMode) {
    document.getElementById('dash-stats').innerHTML =
      stat(pub.length, '已发布文章') +
      stat(Object.keys(m).length, '标签数') +
      stat(seriesList.length, '系列数') +
      stat(tw.toLocaleString(), '总字数');
  } else {
    document.getElementById('dash-stats').innerHTML =
      stat(pub.length, '已发布') +
      stat(
        posts.filter(function (p) {
          return p.draft;
        }).length,
        '草稿'
      ) +
      stat(checkins.length, '生活打卡') +
      stat(tw.toLocaleString(), '总字数');
  }
  var te = Object.entries(m).sort(function (a, b) {
    return b[1] - a[1];
  });
  var maxT = te[0] ? te[0][1] : 1;
  document.getElementById('chart-tags').innerHTML = te
    .map(function (e, i) {
      return (
        '<div class="bar-row"><span class="bar-label">' +
        escText(e[0]) +
        '</span><div class="bar-track"><div class="bar-fill" style="width:' +
        (e[1] / maxT) * 100 +
        '%;background:' +
        COLORS[i % 8] +
        '"></div></div><span class="bar-count">' +
        e[1] +
        '</span></div>'
      );
    })
    .join('');
  var mo = {};
  pub.forEach(function (p) {
    var k = p.date.slice(0, 7);
    mo[k] = (mo[k] || 0) + 1;
  });
  var months = Object.keys(mo).sort().slice(-6);
  var maxM = Math.max.apply(
    null,
    months.map(function (k) {
      return mo[k];
    }) || [1]
  );
  document.getElementById('chart-months').innerHTML = months
    .map(function (k, i) {
      return (
        '<div class="bar-row"><span class="bar-label">' +
        k.slice(5) +
        '月</span><div class="bar-track"><div class="bar-fill" style="width:' +
        (mo[k] / maxM) * 100 +
        '%;background:' +
        COLORS[i % 8] +
        '"></div></div><span class="bar-count">' +
        mo[k] +
        '</span></div>'
      );
    })
    .join('');
}
function stat(v, l) {
  return (
    '<div class="stat-card"><div class="stat-val">' + v + '</div><div class="stat-lbl">' + l + '</div></div>'
  );
}

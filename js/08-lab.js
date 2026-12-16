var labMotion = matchMedia('(prefers-reduced-motion: reduce)');

var LAB_ITEMS = [
  {
    id: 'aurora',
    name: '极光网格',
    en: 'Aurora Mesh',
    kind: 'CANVAS',
    size: 'big',
    desc: '调整流速与色相，看六束光在深海里交汇。',
    tech: 'Canvas 2D 径向渐变 · globalCompositeOperation: lighter · 缓存噪点图案叠加',
    params: { speed: 1, hue: 0 },
    controls: [
      { key: 'speed', label: '流动速度', min: 0.2, max: 3, step: 0.1 },
      { key: 'hue', label: '色相偏移', min: -120, max: 120, step: 4 }
    ],
    create: fxAurora
  },
  {
    id: 'boids',
    name: '鱼群算法',
    en: 'Boids Flock',
    kind: 'CANVAS',
    size: 'wide',
    desc: '移动指针，鱼群会绕开你，再慢慢聚拢。',
    tech: 'Boids 分离 / 对齐 / 聚合 · O(n²) 邻域 · 尾部 sin 相位摆动 · 拖影合成',
    params: { count: 150 },
    controls: [{ key: 'count', label: '鱼群数量', min: 40, max: 260, step: 10 }],
    create: fxBoids
  },
  {
    id: 'magnetic',
    name: '磁吸点阵',
    en: 'Magnetic Dots',
    kind: 'CANVAS',
    size: '',
    desc: '拨开点阵，松手看它弹回原位。',
    tech: '弹簧阻尼积分 · 距离场斥力 · 位移映射半径与透明度',
    params: { radius: 130 },
    controls: [{ key: 'radius', label: '斥力半径', min: 60, max: 260, step: 10 }],
    create: fxMagnetic
  },
  {
    id: 'glass',
    name: '玻璃光',
    en: 'Glass Light',
    kind: 'DOM',
    size: '',
    desc: '移动指针，让光沿玻璃边缘滑动。',
    tech: 'pointer → CSS 变量 · backdrop-filter: blur+saturate · mix-blend-mode: screen',
    params: { tilt: 1 },
    controls: [{ key: 'tilt', label: '倾斜强度', min: 0, max: 2, step: 0.1 }],
    create: fxGlass
  },
  {
    id: 'type',
    name: '动态字重',
    en: 'Kinetic Type',
    kind: 'DOM',
    size: '',
    desc: '靠近字母改变笔画粗细，点击换词。',
    tech: 'DOM 逐字 · font-weight 可变插值 · 距离衰减映射 · 点击换词',
    params: {},
    controls: [],
    create: fxType
  },
  {
    id: 'scroll',
    name: '滚动叙事',
    en: 'Scroll Story',
    kind: 'CSS',
    size: '',
    desc: '上下滚动，让数字随着章节靠近、放大。',
    tech: 'scroll-snap-type · 滚动进度插值 · Chrome 115+ 可用 CSS scroll-timeline 接管',
    params: {},
    controls: [],
    create: fxScroll
  },
  {
    id: 'morph',
    name: '形状转场',
    en: 'View Transition',
    kind: 'API',
    size: '',
    desc: '点击图形，在圆与方之间切换。',
    tech: 'document.startViewTransition · view-transition-name: lab-shape · 不支持时降级 CSS 过渡',
    params: {},
    controls: [],
    create: fxMorph
  }
];

/* ── 基础工具 ── */
function labDPR() {
  return Math.min(window.devicePixelRatio || 1, 1.75);
}
function labReduced() {
  return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}
function labEl(tag, cls) {
  var n = document.createElement(tag);
  if (cls) n.className = cls;
  return n;
}
/* 建一个铺满 host 的 canvas，自带 DPR 缩放 */
function labMakeCanvas(host) {
  var cv = document.createElement('canvas');
  cv.style.cssText = 'display:block;width:100%;height:100%';
  host.appendChild(cv);
  var ctx = cv.getContext('2d');
  var o = {
    cv: cv,
    ctx: ctx,
    w: 1,
    h: 1,
    d: 1,
    resize: function (w, h) {
      o.w = Math.max(1, w);
      o.h = Math.max(1, h);
      o.d = Math.min(labDPR(), Math.sqrt((host.classList.contains('lab-media') ? 400000 : 2400000) / (o.w * o.h)));
      cv.width = Math.round(o.w * o.d);
      cv.height = Math.round(o.h * o.d);
      ctx.setTransform(o.d, 0, 0, o.d, 0, 0);
    }
  };
  return o;
}

/* 用参数把一件实验跑起来（卡片与全屏共用） */
function LabScene(host, def, params) {
  this.host = host;
  this.def = def;
  this.params = {};
  var k;
  for (k in def.params || {}) this.params[k] = def.params[k];
  for (k in params || {}) this.params[k] = params[k];
  this.inst = def.create(host, this.params) || {};
  this.raf = 0;
  this.last = 0;
  this.time = 0;
  this.nextFrame = this.tick.bind(this);
  this.alive = true;
  var self = this;
  this.ro = window.ResizeObserver
    ? new ResizeObserver(function () {
        self.resize();
      })
    : null;
  if (this.ro) this.ro.observe(host);
  this.resize();
}
LabScene.prototype.resize = function () {
  if (!this.alive) return;
  var r = this.host.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return;
  var width = Math.round(r.width), height = Math.round(r.height);
  if (this.width === width && this.height === height) return;
  this.width = width;
  this.height = height;
  if (this.inst.resize) this.inst.resize(width, height);
  if (!this.raf) this.paintOnce();
};
LabScene.prototype.paintOnce = function () {
  if (this.inst.frame) this.inst.frame(0.016, this.time);
};
LabScene.prototype.tick = function (now) {
  if (!this.alive) return;
  var dt = this.last ? Math.min((now - this.last) / 1000, 0.05) : 0.016;
  this.last = now;
  this.time += dt;
  if (this.inst.frame) this.inst.frame(dt, this.time);
  this.raf = requestAnimationFrame(this.nextFrame);
};
LabScene.prototype.start = function () {
  if (!this.alive || this.raf || !this.inst.frame || document.hidden) return;
  this.last = 0;
  this.raf = requestAnimationFrame(this.nextFrame);
};
LabScene.prototype.stop = function () {
  if (this.raf) cancelAnimationFrame(this.raf);
  this.raf = 0;
  this.last = 0;
};
LabScene.prototype.setParam = function (k, v) {
  this.params[k] = v;
  if (this.inst.setParam) this.inst.setParam(k, v);
  if (!this.raf) this.paintOnce();
};
LabScene.prototype.pointer = function (x, y, type) {
  if (this.inst.pointer) this.inst.pointer(x, y, type);
};
LabScene.prototype.destroy = function () {
  this.stop();
  this.alive = false;
  if (this.ro) this.ro.disconnect();
  if (this.inst.destroy) this.inst.destroy();
  this.host.innerHTML = '';
};

/* ══════════════════════ 01 极光网格 ══════════════════════ */
function fxAurora(host, p) {
  var c = labMakeCanvas(host);
  var ctx = c.ctx;
  var hues = [188, 268, 316, 158, 212, 300];
  var blobs = [];
  for (var i = 0; i < 6; i++) {
    blobs.push({
      h: hues[i],
      ph: Math.random() * 6.283,
      sp: 0.05 + Math.random() * 0.09,
      ax: 0.16 + Math.random() * 0.24,
      ay: 0.12 + Math.random() * 0.22,
      r: 0.42 + Math.random() * 0.32
    });
  }
  var grain = labEl('canvas');
  grain.width = grain.height = 96;
  var gctx = grain.getContext('2d');
  var img = gctx.createImageData(96, 96);
  for (var j = 0; j < img.data.length; j += 4) {
    var v = 128 + (Math.random() * 96 - 48);
    img.data[j] = img.data[j + 1] = img.data[j + 2] = v;
    img.data[j + 3] = 16;
  }
  gctx.putImageData(img, 0, 0);
  var pat = ctx.createPattern(grain, 'repeat');
  var speed = p.speed == null ? 1 : p.speed;
  var hue = p.hue || 0;

  return {
    resize: function (w, h) {
      c.resize(w, h);
    },
    frame: function (dt, t) {
      var w = c.w,
        h = c.h;
      ctx.setTransform(c.d, 0, 0, c.d, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#070b14';
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';
      var tt = t * speed;
      for (var i = 0; i < blobs.length; i++) {
        var b = blobs[i];
        var x = w * (0.5 + Math.cos(tt * b.sp + b.ph) * b.ax);
        var y = h * (0.5 + Math.sin(tt * b.sp * 1.25 + b.ph * 1.7) * b.ay);
        var R = Math.max(w, h) * b.r;
        var g = ctx.createRadialGradient(x, y, 0, x, y, R);
        g.addColorStop(0, 'hsla(' + (b.h + hue) + ',92%,60%,0.44)');
        g.addColorStop(0.42, 'hsla(' + (b.h + hue + 16) + ',88%,48%,0.15)');
        g.addColorStop(1, 'hsla(' + (b.h + hue + 30) + ',80%,42%,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, R, 0, 6.2832);
        ctx.fill();
      }
      if (pat) {
        ctx.globalCompositeOperation = 'overlay';
        ctx.globalAlpha = 0.45;
        ctx.fillStyle = pat;
        ctx.fillRect(0, 0, w, h);
        ctx.globalAlpha = 1;
      }
      ctx.globalCompositeOperation = 'source-over';
    },
    setParam: function (k, v) {
      if (k === 'speed') speed = v;
      if (k === 'hue') hue = v;
    },
    destroy: function () {
      host.innerHTML = '';
    }
  };
}

/* ══════════════════════ 02 鱼群 ══════════════════════ */
function fxBoids(host, p) {
  var c = labMakeCanvas(host);
  var ctx = c.ctx;
  var fish = [];
  var target = Math.round(p.count || 150);
  var ptr = { x: -9999, y: -9999, on: false };
  var want = target;

  function spawn(n) {
    fish = [];
    for (var i = 0; i < n; i++) {
      var a = Math.random() * 6.283;
      fish.push({
        x: Math.random() * c.w,
        y: Math.random() * c.h,
        vx: Math.cos(a) * 0.8,
        vy: Math.sin(a) * 0.8,
        s: 3.4 + Math.random() * 3.2,
        ph: Math.random() * 6.283,
        h: 168 + Math.random() * 46
      });
    }
  }

  function onMove(e) {
    var r = host.getBoundingClientRect();
    ptr.x = e.clientX - r.left;
    ptr.y = e.clientY - r.top;
    ptr.on = true;
  }
  function onLeave() {
    ptr.on = false;
    ptr.x = ptr.y = -9999;
  }
  host.addEventListener('pointermove', onMove);
  host.addEventListener('pointerleave', onLeave);

  return {
    resize: function (w, h) {
      c.resize(w, h);
      if (!fish.length) spawn(want);
    },
    frame: function (dt, t) {
      var w = c.w,
        h = c.h;
      if (fish.length !== want) {
        while (fish.length < want)
          fish.push({
            x: Math.random() * w,
            y: Math.random() * h,
            vx: (Math.random() - 0.5),
            vy: (Math.random() - 0.5),
            s: 3.4 + Math.random() * 3.2,
            ph: Math.random() * 6.283,
            h: 168 + Math.random() * 46
          });
        if (fish.length > want) fish.length = want;
      }
      var i, j, a, b, dx, dy, d2;
      var near = 46 * 46;
      var sepR = 20 * 20;
      for (i = 0; i < fish.length; i++) {
        a = fish[i];
        var cx = 0,
          cy = 0,
          ax = 0,
          ay = 0,
          sx = 0,
          sy = 0,
          n = 0,
          ns = 0;
        for (j = 0; j < fish.length; j++) {
          if (i === j) continue;
          b = fish[j];
          dx = b.x - a.x;
          dy = b.y - a.y;
          d2 = dx * dx + dy * dy;
          if (d2 > near || d2 < 0.0001) continue;
          cx += b.x;
          cy += b.y;
          ax += b.vx;
          ay += b.vy;
          n++;
          if (d2 < sepR) {
            sx -= dx / d2;
            sy -= dy / d2;
            ns++;
          }
        }
        var fx = 0,
          fy = 0;
        if (n) {
          fx += (cx / n - a.x) * 0.0009;
          fy += (cy / n - a.y) * 0.0009;
          fx += (ax / n - a.vx) * 0.06;
          fy += (ay / n - a.vy) * 0.06;
        }
        if (ns) {
          fx += sx * 26;
          fy += sy * 26;
        }
        if (ptr.on) {
          dx = a.x - ptr.x;
          dy = a.y - ptr.y;
          d2 = dx * dx + dy * dy;
          if (d2 < 15000) {
            var f = (1 - d2 / 15000) * 1.7;
            fx += (dx / (Math.sqrt(d2) + 1)) * f;
            fy += (dy / (Math.sqrt(d2) + 1)) * f;
          }
        }
        a.vx += fx;
        a.vy += fy;
        // 边界绕行
        if (a.x < 18) a.vx += 0.4;
        if (a.x > w - 18) a.vx -= 0.4;
        if (a.y < 18) a.vy += 0.4;
        if (a.y > h - 18) a.vy -= 0.4;
        var sp = Math.hypot(a.vx, a.vy) || 0.0001;
        var max = 2.1,
          min = 0.7;
        if (sp > max) {
          a.vx = (a.vx / sp) * max;
          a.vy = (a.vy / sp) * max;
        } else if (sp < min) {
          a.vx = (a.vx / sp) * min;
          a.vy = (a.vy / sp) * min;
        }
        a.x += a.vx * 60 * dt;
        a.y += a.vy * 60 * dt;
      }
      // 拖影：半透明铺底
      ctx.setTransform(c.d, 0, 0, c.d, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = 'rgba(7,11,20,0.26)';
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';
      for (i = 0; i < fish.length; i++) {
        a = fish[i];
        var ang = Math.atan2(a.vy, a.vx);
        var flap = Math.sin(t * 7 + a.ph) * 0.55;
        var s = a.s;
        ctx.save();
        ctx.translate(a.x, a.y);
        ctx.rotate(ang);
        ctx.fillStyle = 'hsla(' + a.h + ',88%,68%,0.78)';
        ctx.beginPath();
        ctx.moveTo(s * 1.05, 0);
        ctx.quadraticCurveTo(0, s * 0.66, -s * 0.55, 0);
        ctx.quadraticCurveTo(0, -s * 0.66, s * 1.05, 0);
        ctx.fill();
        ctx.fillStyle = 'hsla(' + (a.h + 14) + ',90%,62%,0.62)';
        ctx.beginPath();
        ctx.moveTo(-s * 0.5, 0);
        ctx.lineTo(-s * 1.2, s * 0.52 * (1 + flap));
        ctx.lineTo(-s * 1.2, -s * 0.52 * (1 + flap));
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.globalCompositeOperation = 'source-over';
    },
    setParam: function (k, v) {
      if (k === 'count') want = Math.round(v);
    },
    pointer: onMove2,
    destroy: function () {
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerleave', onLeave);
      host.innerHTML = '';
    }
  };
  function onMove2(x, y) {
    ptr.x = x;
    ptr.y = y;
    ptr.on = true;
  }
}

/* ══════════════════════ 03 磁吸点阵 ══════════════════════ */
function fxMagnetic(host, p) {
  var c = labMakeCanvas(host);
  var ctx = c.ctx;
  var GAP = 23;
  var dots = [];
  var ptr = { x: -9999, y: -9999, on: false, down: false };
  var radius = p.radius || 130;
  var accent = '#7ee8cf';
  try {
    var css = getComputedStyle(document.documentElement).getPropertyValue('--accent');
    if (css && css.trim()) accent = css.trim();
  } catch (e) {}

  function build(w, h) {
    dots = [];
    var cols = Math.ceil(w / GAP) + 1;
    var rows = Math.ceil(h / GAP) + 1;
    var ox = (w - (cols - 1) * GAP) / 2;
    var oy = (h - (rows - 1) * GAP) / 2;
    for (var y = 0; y < rows; y++) {
      for (var x = 0; x < cols; x++) {
        dots.push({
          hx: ox + x * GAP,
          hy: oy + y * GAP,
          x: ox + x * GAP,
          y: oy + y * GAP,
          vx: 0,
          vy: 0
        });
      }
    }
  }
  function onMove(e) {
    var r = host.getBoundingClientRect();
    ptr.x = e.clientX - r.left;
    ptr.y = e.clientY - r.top;
    ptr.on = true;
  }
  function onLeave() {
    ptr.on = false;
  }
  function onDown(e) {
    onMove(e);
    ptr.down = true;
  }
  function onUp() {
    ptr.down = false;
  }
  host.addEventListener('pointermove', onMove);
  host.addEventListener('pointerleave', onLeave);
  host.addEventListener('pointerdown', onDown);
  host.addEventListener('pointerup', onUp);

  return {
    resize: function (w, h) {
      c.resize(w, h);
      build(w, h);
    },
    frame: function (dt, t) {
      ctx.setTransform(c.d, 0, 0, c.d, 0, 0);
      ctx.fillStyle = '#070b14';
      ctx.fillRect(0, 0, c.w, c.h);
      var R2 = radius * radius;
      var push = ptr.on ? (ptr.down ? 44 : 26) : 0;
      for (var i = 0; i < dots.length; i++) {
        var d = dots[i];
        var tx = d.hx,
          ty = d.hy;
        if (push) {
          var dx = d.hx - ptr.x,
            dy = d.hy - ptr.y;
          var dd = dx * dx + dy * dy;
          if (dd < R2 && dd > 0.01) {
            var f = 1 - dd / R2;
            var inv = 1 / Math.sqrt(dd);
            tx += dx * inv * f * push;
            ty += dy * inv * f * push;
          }
        }
        d.vx += (tx - d.x) * 0.22;
        d.vy += (ty - d.y) * 0.22;
        d.vx *= 0.78;
        d.vy *= 0.78;
        d.x += d.vx;
        d.y += d.vy;
        var disp = Math.min(1, (Math.abs(d.x - d.hx) + Math.abs(d.y - d.hy)) / 18);
        ctx.beginPath();
        ctx.arc(d.x, d.y, 1.55 + disp * 1.7, 0, 6.2832);
        ctx.fillStyle = disp > 0.04 ? accent : 'rgba(158,178,202,0.7)';
        ctx.globalAlpha = 0.5 + disp * 0.5;
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    },
    setParam: function (k, v) {
      if (k === 'radius') radius = v;
    },
    pointer: function (x, y) {
      ptr.x = x;
      ptr.y = y;
      ptr.on = true;
    },
    destroy: function () {
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerleave', onLeave);
      host.removeEventListener('pointerdown', onDown);
      host.removeEventListener('pointerup', onUp);
      host.innerHTML = '';
    }
  };
}

/* ══════════════════════ 04 玻璃光 ══════════════════════ */
function fxGlass(host, p) {
  var wrap = labEl('div', 'fx-glass');
  wrap.innerHTML =
    '<span class="fx-glass-blob a"></span><span class="fx-glass-blob b"></span>' +
    '<div class="fx-glass-card"><i></i><i></i><i></i></div>';
  host.appendChild(wrap);
  var card = wrap.querySelector('.fx-glass-card');
  var tilt = p.tilt == null ? 1 : p.tilt;
  var active = false;
  var px = 0.5,
    py = 0.5;

  function onMove(e) {
    var r = wrap.getBoundingClientRect();
    px = (e.clientX - r.left) / Math.max(1, r.width);
    py = (e.clientY - r.top) / Math.max(1, r.height);
    active = true;
    apply();
  }
  function onLeave() {
    active = false;
  }
  function apply() {
    card.style.setProperty('--rx', ((px - 0.5) * 18 * tilt).toFixed(2));
    card.style.setProperty('--ry', ((py - 0.5) * 14 * tilt).toFixed(2));
    card.style.setProperty('--gx', (px * 140 - 20).toFixed(1) + '%');
    card.style.setProperty('--gy', (py * 140 - 20).toFixed(1) + '%');
  }
  wrap.addEventListener('pointermove', onMove);
  wrap.addEventListener('pointerleave', onLeave);

  return {
    resize: function () {},
    frame: function (dt, t) {
      if (active) return;
      var x = 0.5 + Math.cos(t * 0.7) * 0.22;
      var y = 0.5 + Math.sin(t * 0.55) * 0.18;
      card.style.setProperty('--rx', ((x - 0.5) * 18 * tilt).toFixed(2));
      card.style.setProperty('--ry', ((y - 0.5) * 14 * tilt).toFixed(2));
      card.style.setProperty('--gx', (x * 140 - 20).toFixed(1) + '%');
      card.style.setProperty('--gy', (y * 140 - 20).toFixed(1) + '%');
    },
    setParam: function (k, v) {
      if (k === 'tilt') tilt = v;
    },
    pointer: function (x, y) {
      var r = wrap.getBoundingClientRect();
      px = x / Math.max(1, r.width);
      py = y / Math.max(1, r.height);
      active = true;
      apply();
    },
    destroy: function () {
      wrap.removeEventListener('pointermove', onMove);
      wrap.removeEventListener('pointerleave', onLeave);
      host.innerHTML = '';
    }
  };
}

/* ══════════════════════ 05 动态字重 ══════════════════════ */
function fxType(host, p) {
  var words = ['菜鱼', 'CYBER', '用力设计', 'MOTION', '深海', '排版'];
  var wi = 0;
  var wrap = labEl('div', 'fx-type');
  var word = labEl('div', 'fx-type-word');
  var hint = labEl('div', 'fx-type-hint');
  hint.textContent = '移动指针 · 点击换词';
  wrap.appendChild(word);
  wrap.appendChild(hint);
  host.appendChild(wrap);
  var letters = [];
  var ptr = { x: -9999, y: -9999, on: false };

  function setWord(text) {
    word.innerHTML = '';
    letters = [];
    for (var i = 0; i < text.length; i++) {
      var s = labEl('span');
      s.textContent = text[i] === ' ' ? '\u00A0' : text[i];
      word.appendChild(s);
      letters.push(s);
    }
  }
  function onMove(e) {
    var r = wrap.getBoundingClientRect();
    ptr.x = e.clientX - r.left;
    ptr.y = e.clientY - r.top;
    ptr.on = true;
  }
  function onLeave() {
    ptr.on = false;
  }
  function onTap(e) {
    wi = (wi + 1) % words.length;
    setWord(words[wi]);
    for (var i = 0; i < letters.length; i++) {
      letters[i].style.transform = 'translateY(-10px)';
      (function (n) {
        setTimeout(function () {
          if (n.style) n.style.transform = '';
        }, 90 + i * 24);
      })(letters[i]);
    }
  }
  wrap.addEventListener('pointermove', onMove);
  wrap.addEventListener('pointerleave', onLeave);
  wrap.addEventListener('click', onTap);
  setWord(words[0]);

  return {
    resize: function () {},
    frame: function (dt, t) {
      var bounds = wrap.getBoundingClientRect();
      var positions = letters.map(function (letter) { return letter.getBoundingClientRect(); });
      for (var i = 0; i < letters.length; i++) {
        var L = letters[i];
        var lb = positions[i];
        var cx = lb.left - bounds.left + lb.width / 2;
        var cy = lb.top - bounds.top + lb.height / 2;
        var dist = ptr.on ? Math.hypot(ptr.x - cx, ptr.y - cy) : 999;
        var near = Math.max(0, 1 - dist / 170);
        var w = 320 + near * 600;
        var lift = Math.sin(t * 2.4 + i * 0.5) * 4 * (0.4 + near);
        L.style.fontWeight = Math.round(w);
        L.style.transform = 'translateY(' + (lift - near * 6).toFixed(2) + 'px)';
        L.style.opacity = (0.72 + near * 0.28).toFixed(2);
      }
    },
    setParam: function () {},
    pointer: function (x, y) {
      ptr.x = x;
      ptr.y = y;
      ptr.on = true;
    },
    destroy: function () {
      wrap.removeEventListener('pointermove', onMove);
      wrap.removeEventListener('pointerleave', onLeave);
      wrap.removeEventListener('click', onTap);
      host.innerHTML = '';
    }
  };
}

/* ══════════════════════ 06 滚动叙事 ══════════════════════ */
function fxScroll(host, p) {
  var secs = [
    ['00', '从一次滚动开始'],
    ['01', '进度就是时间轴'],
    ['02', '每一帧都能插值'],
    ['03', '不写一行动画时间']
  ];
  var wrap = labEl('div', 'fx-scroll');
  var bar = labEl('div', 'fx-scroll-bar');
  wrap.appendChild(bar);
  var nodes = [];
  for (var i = 0; i < secs.length; i++) {
    var s = labEl('div', 'fx-scroll-sec');
    var num = labEl('div', 'fx-scroll-num');
    num.textContent = secs[i][0];
    var cap = labEl('div', 'fx-scroll-cap');
    cap.textContent = secs[i][1];
    s.appendChild(num);
    s.appendChild(cap);
    wrap.appendChild(s);
    nodes.push(num);
  }
  host.appendChild(wrap);

  function update() {
    var height = wrap.clientHeight;
    if (!height) return;
    var page = wrap.scrollTop / height;
    bar.style.setProperty('--p', Math.min(1, page / (nodes.length - 1)));
    nodes.forEach(function (node, index) {
      var focus = Math.max(0, 1 - Math.abs(index - page) * 2).toFixed(3);
      if (node.style.getPropertyValue('--p') !== focus) node.style.setProperty('--p', focus);
    });
  }
  wrap.addEventListener('scroll', update, { passive: true });

  return {
    resize: function () {
      update();
    },
    setParam: function () {},
    pointer: function () {},
    destroy: function () {
      wrap.removeEventListener('scroll', update);
      host.innerHTML = '';
    }
  };
}

/* ══════════════════════ 07 形状转场 ══════════════════════ */
function fxMorph(host, p) {
  var wrap = labEl('div', 'fx-vt');
  var shape = labEl('div', 'fx-vt-shape');
  var hint = labEl('div', 'fx-vt-hint');
  var native = !labMotion.matches && typeof document.startViewTransition === 'function';
  hint.textContent = (native ? '当前浏览器原生支持 View Transition' : '当前浏览器已降级为 CSS 过渡') + ' · 点击形状';
  wrap.appendChild(shape);
  wrap.appendChild(hint);
  host.appendChild(wrap);
  var alt = false;

  function toggle() {
    alt = !alt;
    if (native) {
      document.startViewTransition(function () {
        shape.classList.toggle('alt', alt);
      });
    } else {
      shape.classList.toggle('alt', alt);
    }
  }
  shape.addEventListener('click', toggle);
  wrap.addEventListener('click', function (e) {
    if (e.target === shape) return;
    toggle();
  });

  return {
    resize: function () {},
    setParam: function () {},
    pointer: function () {},
    destroy: function () {
      shape.removeEventListener('click', toggle);
      host.innerHTML = '';
    }
  };
}

/* ══════════════════════ 网格渲染 ══════════════════════ */
var __labScenes = {}; // id -> LabScene（卡片预览）
var __labIO = null;

function labFind(id) {
  for (var i = 0; i < LAB_ITEMS.length; i++) if (LAB_ITEMS[i].id === id) return LAB_ITEMS[i];
  return null;
}

function renderLabShell() {
  var grid = document.getElementById('lab-list');
  if (!grid) return;
  window.addEventListener('scroll', pauseLabScroll, { passive: true });
  // 清理旧场景
  for (var k in __labScenes) {
    if (__labScenes[k]) __labScenes[k].destroy();
  }
  __labScenes = {};
  if (__labIO) {
    __labIO.disconnect();
    __labIO = null;
  }
  grid.innerHTML = '';

  // 顶部计数跟着 LAB_ITEMS 走，别写死
  var kicker = document.querySelector('.lab-count');
  if (kicker) {
    kicker.innerHTML = '<span class="lab-pulse"></span>LAB · ' + ('0' + LAB_ITEMS.length).slice(-2) + ' EXPERIMENTS';
  }

  LAB_ITEMS.forEach(function (def, i) {
    var card = labEl('article', 'lab-card ' + (def.size || ''));
    card.dataset.id = def.id;
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.setAttribute('aria-label', def.name + ' · ' + def.en);

    var media = labEl('div', 'lab-media');
    var open = labEl('span', 'lab-open');
    open.textContent = '↗';

    var copy = labEl('div', 'lab-copy');
    var idx = labEl('span', 'lab-idx');
    idx.textContent = ('0' + (i + 1)).slice(-2) + ' / ' + def.kind;
    var name = labEl('h3', 'lab-name');
    name.textContent = def.name;
    var en = labEl('span', 'lab-en');
    en.textContent = def.en;
    var desc = labEl('p', 'lab-desc');
    desc.textContent = def.desc;
    copy.appendChild(idx);
    copy.appendChild(name);
    copy.appendChild(en);
    copy.appendChild(desc);

    card.appendChild(media);
    card.appendChild(open);
    card.appendChild(copy);
    grid.appendChild(card);

    card.addEventListener('pointermove', function (event) {
      var scene = __labScenes[def.id];
      if (scene && scene.raf && def.kind === 'DOM') scene.pointer(event.offsetX, event.offsetY, 'move');
    });
    card.addEventListener('pointerenter', function (event) {
      if (event.pointerType !== 'touch') hoverLabItem(def.id, true);
    });
    card.addEventListener('pointerleave', function () { hoverLabItem(def.id, false); });
    var downAt = null;
    card.addEventListener('pointerdown', function (e) {
      downAt = { x: e.clientX, y: e.clientY };
    });
    card.addEventListener('click', function (e) {
      if (downAt) {
        var moved = Math.abs(e.clientX - downAt.x) + Math.abs(e.clientY - downAt.y);
        downAt = null;
        if (moved > 8) return; // 拖动 / 滚动不算点击
      }
      launchLabItem(def.id);
    });
    card.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        launchLabItem(def.id);
      }
    });
  });

  function reveal(card, visible) {
    var id = card.dataset.id;
    card.classList.toggle('in-view', visible);
    if (visible && !__labScenes[id]) {
      __labScenes[id] = new LabScene(card.querySelector('.lab-media'), labFind(id), {});
    }
  }
  if ('IntersectionObserver' in window) {
    __labIO = new IntersectionObserver(function (entries, observer) {
      if (observer !== __labIO) return;
      entries.forEach(function (entry) { reveal(entry.target, entry.isIntersecting); });
      syncLabMotion();
    });
    grid.querySelectorAll('.lab-card').forEach(function (card) { __labIO.observe(card); });
  } else {
    grid.querySelectorAll('.lab-card').forEach(function (card) { reveal(card, true); });
    syncLabMotion();
  }
}

var labScrollTimer = 0;
function pauseLabScroll() {
  if (__labOv) return;
  if (!labScrollTimer) {
    Object.values(__labScenes).forEach(function (scene) { scene.stop(); });
  }
  clearTimeout(labScrollTimer);
  labScrollTimer = setTimeout(function () {
    labScrollTimer = 0;
    syncLabMotion();
  }, 120);
}

function syncLabMotion() {
  var current = document.querySelector('.lab-card.in-view.on') || document.querySelector('.lab-card.in-view.big');
  Object.keys(__labScenes).forEach(function (id) {
    var active = !labScrollTimer && !document.hidden && !labMotion.matches && !__labOv && current && current.dataset.id === id;
    if (active) __labScenes[id].start();
    else __labScenes[id].stop();
  });
  if (__labOv) {
    var enabled = __labOv.motionOverride ?? !labMotion.matches;
    document.getElementById('lab-ov-motion').setAttribute('aria-pressed', String(enabled));
    if (document.hidden || !enabled) __labOv.scene.stop();
    else __labOv.scene.start();
  }
}

function hoverLabItem(id, on) {
  var card = document.querySelector('.lab-card[data-id="' + id + '"]');
  if (card) card.classList.toggle('on', on);
  syncLabMotion();
}
function startLabPreview(id) { hoverLabItem(id, true); }

function stopLabPreview() {
  window.removeEventListener('scroll', pauseLabScroll);
  clearTimeout(labScrollTimer);
  labScrollTimer = 0;
  if (__labIO) __labIO.disconnect();
  __labIO = null;
  for (var k in __labScenes) {
    if (__labScenes[k]) {
      __labScenes[k].destroy();
      delete __labScenes[k];
    }
  }
}

/* ══════════════════════ 全屏舞台 ══════════════════════ */
var __labOv = null; // { id, scene }
var __labPrevOverflow = '';

function labOverlayNode() {
  return document.getElementById('lab-overlay');
}

function openLabOverlay(id) {
  var def = labFind(id);
  var ov = labOverlayNode();
  if (!def || !ov) return;
  closeLabOverlay();
  window.labCanvas = ov;
  // 挂到 body 上：页面里的 .pg 动画会造出新的层叠上下文，留在里面会被顶栏压住
  if (ov.parentNode !== document.body) document.body.appendChild(ov);

  var stage = document.getElementById('lab-ov-stage');
  var kind = document.getElementById('lab-ov-kind');
  var title = document.getElementById('lab-ov-title');
  var sub = document.getElementById('lab-ov-sub');
  var tech = document.getElementById('lab-ov-tech');
  var controls = document.getElementById('lab-ov-controls');
  if (kind) kind.textContent = def.kind;
  if (title) title.textContent = def.name + ' · ' + def.en;
  if (sub) sub.textContent = def.desc;
  if (tech) tech.textContent = def.tech;
  if (controls) {
    controls.innerHTML = '';
    (def.controls || []).forEach(function (c) {
      var wrap = labEl('label', 'lab-ctl');
      var txt = labEl('span');
      txt.textContent = c.label;
      var input = labEl('input');
      input.type = 'range';
      input.min = c.min;
      input.max = c.max;
      input.step = c.step;
      var val = __labOv && __labOv.params && __labOv.params[c.key] != null ? __labOv.params[c.key] : def.params[c.key];
      input.value = val;
      var out = labEl('b');
      out.textContent = val;
      input.addEventListener('input', function () {
        out.textContent = input.value;
        if (__labOv && __labOv.scene) __labOv.scene.setParam(c.key, parseFloat(input.value));
      });
      wrap.appendChild(txt);
      wrap.appendChild(input);
      wrap.appendChild(out);
      controls.appendChild(wrap);
    });
  }

  document.getElementById('lab-ov-reset').hidden = !def.controls.length;
  ov.showModal();
  try {
    history.replaceState(history.state, '', location.pathname + location.search + '#lab/' + id);
  } catch (e) {}
  stage.innerHTML = '';
  var scene = new LabScene(stage, def, {});
  __labOv = { id: id, scene: scene, def: def, params: scene.params, motionOverride: null };
  document.getElementById('lab-ov-motion').hidden = !scene.inst.frame;
  __labPrevOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  ov.classList.add('on');
  ov.setAttribute('aria-hidden', 'false');
  syncLabMotion();
  var closeBtn = document.getElementById('lab-ov-close');
  if (closeBtn) closeBtn.focus({ preventScroll: true });
  // 舞台内指针直接喂给实验（监听在 labBindOnce 里只绑一次）
}

function closeLabOverlay() {
  if (!__labOv) return;
  var ov = labOverlayNode();
  if (__labOv && __labOv.scene) __labOv.scene.destroy();
  __labOv = null;
  if (ov) {
    ov.close();
    ov.classList.remove('on');
    ov.setAttribute('aria-hidden', 'true');
  }
  document.body.style.overflow = __labPrevOverflow || '';
  syncLabMotion();
  try {
    if (location.hash.indexOf('#lab/') === 0) history.replaceState(history.state, '', location.pathname + location.search + '#lab');
  } catch (e) {}
}

/* 全局 API（外部模块依赖这几个名字，不要改） */
function selectLabItem(id) {
  openLabOverlay(id);
}
function launchLabItem(id) {
  openLabOverlay(id);
}
function stopLabEffect() {
  closeLabOverlay();
}

/* 事件绑定（脚本只加载一次） */
function labBindOnce() {
  if (window.__LAB_BOUND__) return;
  window.__LAB_BOUND__ = true;
  document.addEventListener('visibilitychange', syncLabMotion);
  labMotion.addEventListener('change', syncLabMotion);
  var ov = labOverlayNode();
  if (ov) {
    var btn = document.getElementById('lab-ov-close');
    if (btn) btn.addEventListener('click', closeLabOverlay);
    document.getElementById('lab-ov-motion').addEventListener('click', function () {
      if (!__labOv) return;
      __labOv.motionOverride = !(__labOv.motionOverride ?? !labMotion.matches);
      syncLabMotion();
    });
    var reset = document.getElementById('lab-ov-reset');
    if (reset) {
      reset.addEventListener('click', function () {
        if (!__labOv) return;
        var def = __labOv.def;
        var controls = def.controls || [];
        var inputs = document.querySelectorAll('#lab-ov-controls input');
        for (var i = 0; i < controls.length; i++) {
          var c = controls[i];
          var v = def.params[c.key];
          __labOv.scene.setParam(c.key, v);
          if (inputs[i]) {
            inputs[i].value = v;
            var out = inputs[i].parentNode.querySelector('b');
            if (out) out.textContent = v;
          }
        }
      });
    }
    ov.addEventListener('click', function (e) {
      if (e.target === ov) closeLabOverlay();
    });
    ov.addEventListener('cancel', closeLabOverlay);
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && __labOv) {
      e.stopPropagation();
      closeLabOverlay();
    }
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', labBindOnce);
} else {
  labBindOnce();
}

window.LAB_ITEMS = LAB_ITEMS;
window.renderLabShell = renderLabShell;
window.selectLabItem = selectLabItem;
window.launchLabItem = launchLabItem;
window.hoverLabItem = hoverLabItem;
window.startLabPreview = startLabPreview;
window.stopLabPreview = stopLabPreview;
window.stopLabEffect = stopLabEffect;

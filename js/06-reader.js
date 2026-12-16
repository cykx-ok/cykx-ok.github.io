/* ═══ Lightbox ═══ */
function openLightbox(src, alt) {
  var dialog = document.getElementById('lightbox');
  var image = document.getElementById('lb-img');
  image.alt = alt || '';
  image.src = src;
  if (!dialog.open) dialog.showModal();
}
function closeLightbox() {
  document.getElementById('lightbox').close();
}
var lightbox = document.getElementById('lightbox');
lightbox.addEventListener('click', function (event) {
  if (event.target === lightbox) closeLightbox();
});
lightbox.addEventListener('close', function () {
  if (!lightbox.open) document.getElementById('lb-img').removeAttribute('src');
});

/* ═══ Syntax highlight ═══ */
/* 单遍词法扫描：每条规则只在原始代码上匹配一次，已注入的 <span> 不会被后续规则二次匹配。
   旧实现是连续 replace，关键字会把刚生成的 class="pp" 里的 class 又包一层，代码就显示成乱码。 */
var HL_LANGS = {
  python: [
    ['cm', /#[^\n]*/y],
    ['st', /"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/y],
    ['pp', /@\w+/y],
    ['nm', /\b\d[\d_]*(?:\.\d+)?\b/y],
    [
      'kw',
      /\b(?:False|None|True|and|as|assert|async|await|break|class|continue|def|del|elif|else|except|finally|for|from|global|if|import|in|is|lambda|nonlocal|not|or|pass|raise|return|try|while|with|yield)\b/y,
    ],
    [
      'bi',
      /\b(?:print|len|range|int|str|float|list|dict|set|tuple|bool|type|input|open|enumerate|zip|map|filter|sorted|sum|min|max|abs|round|isinstance|super|Exception)\b/y,
    ],
    ['fn', /\b[A-Za-z_]\w*(?=\s*\()/y],
  ],
  js: [
    ['cm', /\/\/[^\n]*|\/\*[\s\S]*?\*\//y],
    ['st', /`(?:[^`\\]|\\.)*`|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/y],
    ['nm', /\b\d[\d_]*(?:\.\d+)?\b/y],
    [
      'kw',
      /\b(?:async|await|break|case|catch|class|const|continue|default|delete|do|else|export|extends|false|finally|for|from|function|if|import|in|instanceof|let|new|null|of|return|static|super|switch|this|throw|true|try|typeof|undefined|var|void|while|yield)\b/y,
    ],
    [
      'bi',
      /\b(?:console|Math|JSON|Object|Array|String|Number|Boolean|Promise|setTimeout|parseInt|parseFloat|isNaN|fetch|document|window)\b/y,
    ],
    ['fn', /\b[A-Za-z_$][\w$]*(?=\s*\()/y],
  ],
  rust: [
    ['cm', /\/\/[^\n]*|\/\*[\s\S]*?\*\//y],
    ['st', /"(?:[^"\\\n]|\\.)*"/y],
    ['pp', /#!?\[[^\]]*\]/y],
    ['nm', /\b\d[\d_]*(?:\.\d+)?(?:[iuf](?:8|16|32|64|size))?\b/y],
    [
      'kw',
      /\b(?:as|async|await|break|const|continue|crate|dyn|else|enum|extern|false|fn|for|if|impl|in|let|loop|match|mod|move|mut|pub|ref|return|self|Self|static|struct|super|trait|true|type|unsafe|use|where|while)\b/y,
    ],
    [
      'bi',
      /\b(?:i8|i16|i32|i64|u8|u16|u32|u64|usize|f32|f64|bool|char|str|String|Vec|HashMap|Option|Result|Box)\b/y,
    ],
    ['fn', /\b[A-Za-z_]\w*(?=\s*[(!])/y],
  ],
  cpp: [
    ['cm', /\/\/[^\n]*|\/\*[\s\S]*?\*\//y],
    ['st', /"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/y],
    ['pp', /#[ \t]*\w+[^\n]*/y],
    ['nm', /\b\d[\d.]*[uUlLfF]*\b/y],
    [
      'kw',
      /\b(?:auto|break|case|class|const|constexpr|continue|default|delete|else|enum|false|for|if|inline|namespace|new|nullptr|private|protected|public|return|sizeof|static|struct|switch|template|this|throw|true|try|typedef|using|virtual|void|while)\b/y,
    ],
    [
      'bi',
      /\b(?:int|long|short|char|float|double|bool|string|vector|map|set|size_t|uint8_t|int32_t|uint32_t|int64_t)\b/y,
    ],
    ['fn', /\b[A-Za-z_]\w*(?=\s*\()/y],
  ],
};
HL_LANGS.py = HL_LANGS.python;
HL_LANGS.javascript = HL_LANGS.js;
HL_LANGS.c = HL_LANGS.cpp;
HL_LANGS['c++'] = HL_LANGS.cpp;
HL_LANGS.json = [
  ['fn', /"(?:[^"\\\n]|\\.)*"(?=\s*:)/y],
  ['st', /"(?:[^"\\\n]|\\.)*"/y],
  ['nm', /-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b/y],
  ['kw', /\b(?:true|false|null)\b/y],
];

function highlight(code, lang) {
  var rules = HL_LANGS[(lang || '').toLowerCase()];
  if (!rules) return escText(code);
  var out = '';
  var i = 0;
  var n = code.length;
  while (i < n) {
    var hit = null;
    for (var k = 0; k < rules.length; k++) {
      var re = rules[k][1];
      re.lastIndex = i;
      var m = re.exec(code);
      if (m && m.index === i && m[0].length) {
        hit = { cls: rules[k][0], text: m[0] };
        break;
      }
    }
    if (hit) {
      out += '<span class="' + hit.cls + '">' + escText(hit.text) + '</span>';
      i += hit.text.length;
    } else {
      out += escText(code.charAt(i));
      i++;
    }
  }
  return out;
}

/* ═══ Render blocks to HTML (for reading) ═══ */
var cbId = 0,
  mmdId = 0;
function renderBlocksHTML(blocks) {
  var html = '';
  var olCount = 0;
  blocks.forEach(function (b) {
    if (b.type === 'ol') {
      olCount++;
      b._num = olCount;
    } else olCount = 0;
  });
  var chapter = 0;
  blocks.forEach(function (b) {
    if (b.type === 'h1') html += '<h1>' + escText(b.content) + '</h1>';
    else if (b.type === 'h2' || b.type === 'h3') {
      html += '<' + b.type + ' id="chapter-' + (++chapter) + '" tabindex="-1">' + escText(b.content) + '</' + b.type + '>';
    }
    else if (b.type === 'p') html += '<p>' + inlineMd(b.content) + '</p>';
    else if (b.type === 'quote') html += '<blockquote>' + inlineMd(b.content) + '</blockquote>';
    else if (b.type === 'ul') html += '<ul><li>' + inlineMd(b.content) + '</li></ul>';
    else if (b.type === 'ol') html += '<ol><li>' + inlineMd(b.content) + '</li></ol>';
    else if (b.type === 'hr') html += '<hr>';
    else if (b.type === 'code') {
      var code = b.content || '';
      var lang = b.lang || '';
      var lines = code.split('\n');
      if (lines[lines.length - 1] === '') lines.pop();
      var nums = lines
        .map(function (_, i) {
          return '<span>' + (i + 1) + '</span>';
        })
        .join('');
      var hi = highlight(code, lang);
      var hiLines = hi.split('\n');
      if (hiLines[hiLines.length - 1] === '') hiLines.pop();
      var id = 'cb' + cbId++,
        isJS = lang === 'js' || lang === 'javascript';
      html +=
        '<div class="code-block">' +
        '<div class="code-header"><span class="code-lang">' +
        escText(lang || 'code') +
        '</span><div class="code-hdr-r">' +
        (isJS ? '<button class="run-btn" onclick="runJS(\'' + id + '\')">▶ 运行</button>' : '') +
        '<button class="copy-btn" id="cpbtn-' +
        id +
        '" onclick="copyCode(\'' +
        id +
        '\')">复制</button></div></div>' +
        '<div class="code-body"><div class="line-nums">' +
        nums +
        '</div>' +
        '<div class="code-content" id="cc-' +
        id +
        '" data-raw="' +
        encodeURIComponent(code) +
        '">' +
        hiLines.join('\n') +
        '</div></div>' +
        '<div class="code-output" id="out-' +
        id +
        '"></div></div>';
    } else if (b.type === 'math') {
      try {
        html +=
          '<div class="katex-block">' +
          katex.renderToString(b.content || '', { displayMode: true }) +
          '</div>';
      } catch (e) {
        html += '<div class="katex-block"><code>' + escText(b.content) + '</code></div>';
      }
    } else if (b.type === 'mermaid') {
      var mid = 'mmd' + mmdId++;
      html +=
        '<div class="mermaid-wrap"><div class="mermaid" id="' +
        mid +
        '">' +
        escText(b.content) +
        '</div></div>';
    } else if (b.type === 'image') {
      var imageSrc = esc(b.poster || b.src || '');
      var isVideo = /\.mp4(\?|$)/i.test(b.src || '');
      var imageSize = Number.isSafeInteger(b.width) && b.width > 0 && Number.isSafeInteger(b.height) && b.height > 0
        ? ' width="' + b.width + '" height="' + b.height + '"' : '';
      html +=
        '<figure class="fig' +
        (b.wide ? ' fig-wide' : '') +
        (b.portrait ? ' fig-portrait' : '') +
        (isVideo ? ' fig-video' : '') +
        '"><a class="image-zoom" data-image-zoom' + (isVideo ? ' data-video-zoom' : '') + ' href="' + imageSrc + '"><img loading="lazy" decoding="async" src="' +
        imageSrc +
        '" alt="' +
        esc(b.alt || '放大图片') +
        '"' + imageSize + '></a>' +
        (b.caption ? '<figcaption>' + inlineMd(b.caption) + '</figcaption>' : '') +
        (b.poster ? '<div class="media-actions"><button type="button" data-media-play="' + escText(b.src) +
          '" data-media-poster="' + imageSrc + '" aria-pressed="false">' + (isVideo ? '播放动图' : '播放 GIF') + '</button>' +
          (isVideo ? '<a href="' + escText(b.src) + '" target="_blank" rel="noopener">打开视频 ↗</a>' : '<a href="' + escText(b.src) + '">打开原图</a>') + '</div>' : '') +
        '</figure>';
    } else if (b.type === 'demo') {
      html += '<div class="post-demo" data-demo="' + esc(b.name || '') + '"></div>';
    } else if (b.type === 'gallery') {
      var items = b.items || [];
      var count = items.length;
      html += '<div class="gal' + (b.tall ? ' tall' : '') + '" data-gal>' +
        (b.title ? '<div class="gal-head"><h4>' + escText(b.title) + '</h4><span class="gal-count">1/' + count + '</span></div>' : '') +
        '<div class="gal-track" tabindex="0" role="region" aria-label="' + escText(b.title || '文章图片') + '，可用方向键浏览">' +
        items.map(function (item) {
          var source = esc(item.src || '');
          return '<figure class="gal-card"><a class="image-zoom" data-image-zoom href="' + source + '"><img loading="lazy" decoding="async" src="' + source +
            '" data-label="' + esc(item.label || '') + '" alt="' + esc(item.alt || '放大图片') + '"></a>' +
            (item.caption ? '<figcaption>' + inlineMd(item.caption) + '</figcaption>' : '') +
            '</figure>';
        }).join('') +
        '</div>' +
        '<div class="gal-nav"><button type="button" data-gal-dir="-1" aria-label="上一张" disabled>\u2039</button>' +
        '<span class="gal-count">1/' + count + '</span>' +
        '<button type="button" data-gal-dir="1" aria-label="下一张">\u203a</button></div></div>';
    } else if (b.type === 'table') {
      html += '<div class="table-scroll"><table>';
      (b.rows || []).forEach(function (row, i) {
        html +=
          '<tr>' +
          row
            .map(function (c) {
              var tag = i === 0 ? 'th' : 'td';
              return '<' + tag + '>' + inlineMd(c) + '</' + tag + '>';
            })
            .join('') +
          '</tr>';
      });
      html += '</table></div>';
    }
  });
  return html;
}
function postTldrHTML(p) {
  if (!p || !p.tldr) return '';
  var list = Array.isArray(p.takeaways) && p.takeaways.length
    ? '<ul>' + p.takeaways.map(function (t) { return '<li>' + inlineMd(t) + '</li>'; }).join('') + '</ul>'
    : '';
  return '<div class="post-tldr"><span class="pt-label">30 秒导读</span><p>' + inlineMd(p.tldr) + '</p>' + list + '</div>';
}
function inlineMd(s) {
  s = escText(s || '');
  s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/\*(.+?)\*/g, '<em>$1</em>');
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
  s = s.replace(/\$([^$\n]+)\$/g, function (_, t) {
    try {
      return katex.renderToString(t.trim());
    } catch (e) {
      return '<code>' + t + '</code>';
    }
  });
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, function (m, text, url) {
    if (url.trim().toLowerCase().startsWith('javascript:')) url = '#';
    return '<a href="' + esc(url) + '">' + escText(text) + '</a>';
  });
  return s;
}

function copyCode(id) {
  var raw = decodeURIComponent(document.getElementById('cc-' + id).getAttribute('data-raw'));
  var done = function () {
    var b = document.getElementById('cpbtn-' + id);
    b.textContent = '已复制!';
    b.classList.add('done');
    setTimeout(function () {
      b.textContent = '复制';
      b.classList.remove('done');
    }, 2000);
  };
  var fallback = function () {
    var ta = document.createElement('textarea');
    ta.value = raw;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      done();
    } catch (e) {
      toast('复制失败', 'err');
    }
    document.body.removeChild(ta);
  };
  if (navigator.clipboard) navigator.clipboard.writeText(raw).then(done).catch(fallback);
  else fallback();
}
function runJS(id) {
  var raw = decodeURIComponent(document.getElementById('cc-' + id).getAttribute('data-raw'));
  var out = document.getElementById('out-' + id),
    logs = [];
  try {
    new Function('console', raw)({
      log: function () {
        logs.push(Array.from(arguments).map(String).join(' '));
      },
    });
    out.textContent = logs.join('\n') || '（无输出）';
    out.className = 'code-output';
  } catch (e) {
    out.textContent = '错误：' + e.message;
    out.className = 'code-output err';
  }
  out.style.display = 'block';
}

function buildToc(blocks, postId) {
  var headings = blocks.filter(function (block) { return block.type === 'h2' || block.type === 'h3'; });
  if (headings.length < 2) return null;
  var prefix = standaloneBlog ? postUrl(postId) + '-' : postUrl(postId) + location.search + '#';
  var links = headings.map(function (heading, index) {
    var target = 'chapter-' + (index + 1);
    return '<a class="' + heading.type + '" data-chapter="' + target + '" href="' +
      esc(prefix + target) + '" onclick="tocClick(this,event)">' + escText(heading.content) + '</a>';
  }).join('');
  return {
    mobile: '<details class="chapter-index"><summary>文章目录 <span>' + headings.length + ' 节</span></summary>' + links + '</details>',
    desktop: '<nav class="toc" aria-label="文章目录"><div class="toc-title">文章目录</div>' + links + '</nav>',
  };
}
function scrollToChapter(id, focus) {
  var heading = document.getElementById(id);
  if (!heading) return;
  if (focus) heading.focus({ preventScroll: true });
  heading.scrollIntoView({ behavior: 'instant', block: 'start' });
}
function tocClick(link, event) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  var disclosure = link.closest('details');
  if (disclosure) disclosure.open = false;
  if (isVisitorMode || standaloneBlog) history.replaceState(history.state, '', link.getAttribute('href'));
  scrollToChapter(link.dataset.chapter, true);
}
function setupTocObserver() {
  if (tocObserver) tocObserver.disconnect();
  var links = document.querySelectorAll('#pdetail [data-chapter]');
  if (!links.length || !window.IntersectionObserver) return;
  tocObserver = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          links.forEach(function (link) {
            var active = link.dataset.chapter === e.target.id;
            link.classList.toggle('active', active);
            if (active) link.setAttribute('aria-current', 'location');
            else link.removeAttribute('aria-current');
          });
        }
      });
    },
    { rootMargin: '-80px 0px -60% 0px' }
  );
  document.querySelectorAll('#pdetail .mb [id^="chapter-"]').forEach(function (h) {
    tocObserver.observe(h);
  });
}

function updateProgress() {
  var isPost = document.getElementById('pg-post').classList.contains('on');
  var sc = Math.max(0, window.scrollY);
  var height = isPost ? document.documentElement.scrollHeight - window.innerHeight : 0;
  var progress = document.getElementById('progress');
  var ratio = height > 0 ? Math.min(1, Math.max(0, sc / height)) : 0;
  var transform = 'scaleX(' + ratio + ')';
  if (progress.style.transform !== transform) progress.style.transform = transform;
  var pctEl = document.getElementById('progress-pct');
  if (!pctEl) {
    pctEl = document.createElement('span');
    pctEl.id = 'progress-pct';
    pctEl.setAttribute('aria-hidden', 'true');
    document.body.appendChild(pctEl);
  }
  var pctText = isPost ? Math.round(ratio * 100) + '%' : '';
  if (pctEl.textContent !== pctText) pctEl.textContent = pctText;
  pctEl.classList.toggle('on', isPost && ratio > 0.01 && ratio < 0.995);
  document.getElementById('btt').classList.toggle('on', sc > 320);
}
window.addEventListener('scroll', updateProgress, { passive: true });
window.addEventListener('resize', updateProgress);
document.getElementById('btt').addEventListener('click', function () {
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

/* ═══ 右键轮盘菜单 ═══ */
var wheelItems = [
  {
    icon: '🏠',
    label: '首页',
    action: function () {
      goNav('home');
    },
  },
  {
    icon: '📝',
    label: '写作',
    action: function () {
      goNav('write');
    },
  },
  {
    icon: '💫',
    label: '生活',
    action: function () {
      goNav('life');
    },
  },
  {
    icon: '🏷️',
    label: '标签',
    action: function () {
      goNav('tags');
    },
  },
  {
    icon: '🔮',
    label: '实验室',
    action: function () {
      goNav('lab');
    },
  },
  {
    icon: '🌙',
    label: '深色',
    action: function () {
      toggleDark();
    },
  },
];
var wheelEl = document.getElementById('wheel-menu');
var wheelVisible = false,
  longPressTimer = null;

function showWheelMenu(x, y) {
  var container = wheelEl.querySelector('.wheel-container');
  container.innerHTML = '<div class="wheel-center">⚙️</div>';
  var radius = 65,
    angleStart = -Math.PI / 2;
  wheelItems.forEach(function (item, i) {
    var angle = angleStart + (i / wheelItems.length) * Math.PI * 2;
    var ix = x + Math.cos(angle) * radius - 22;
    var iy = y + Math.sin(angle) * radius - 22;
    var div = document.createElement('div');
    div.className = 'wheel-item';
    div.style.left = ix + 'px';
    div.style.top = iy + 'px';
    div.innerHTML = item.icon + '<span>' + item.label + '</span>';
    div.onclick = function (e) {
      e.stopPropagation();
      hideWheelMenu();
      item.action();
    };
    container.appendChild(div);
  });
  wheelEl.classList.add('on');
  wheelVisible = true;
}
function hideWheelMenu() {
  wheelEl.classList.remove('on');
  wheelVisible = false;
}

document.addEventListener('contextmenu', function (e) {
  if (isVisitorMode) return;
  // 有文本选中时，让浏览器原生复制菜单生效
  var sel = window.getSelection && window.getSelection();
  if (sel && sel.toString().length > 0) return;
  // 交互元素或媒体使用原生菜单
  if (
    e.target.closest(
      'input,textarea,button,a,img,video,.code-block,.block,.lab-card,.cc-img,.post-content,article'
    )
  )
    return;
  // 可编辑区不拦截
  if (e.target.isContentEditable || e.target.closest('[contenteditable="true"]')) return;
  e.preventDefault();
  showWheelMenu(e.clientX, e.clientY);
});
document.addEventListener('click', function (e) {
  if (wheelVisible && !e.target.closest('#wheel-menu')) hideWheelMenu();
});
// 手机端长按
document.addEventListener(
  'touchstart',
  function (e) {
    if (isVisitorMode) return;
    if (
      e.target.closest(
        'input,textarea,button,a,img,video,.code-block,.block,.lab-card,.cc-img,.post-content,article'
      )
    )
      return;
    if (e.target.isContentEditable || e.target.closest('[contenteditable="true"]')) return;
    var startX = e.touches[0].clientX,
      startY = e.touches[0].clientY;
    longPressTimer = setTimeout(function () {
      // 触发前再次检查是否有选中文本
      var s = window.getSelection && window.getSelection();
      if (s && s.toString().length > 0) return;
      showWheelMenu(startX, startY);
    }, 600);
  },
  { passive: true }
);
document.addEventListener('touchend', function () {
  clearTimeout(longPressTimer);
});
document.addEventListener('touchmove', function () {
  clearTimeout(longPressTimer);
});

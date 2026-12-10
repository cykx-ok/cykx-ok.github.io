/* ═══ Lightbox ═══ */
function openLightbox(src) {
  document.getElementById('lb-img').src = src;
  document.getElementById('lightbox').classList.add('on');
}
function closeLightbox() {
  document.getElementById('lightbox').classList.remove('on');
}

/* ═══ Syntax highlight ═══ */
function highlight(code, lang) {
  var c = code.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  if (lang === 'python' || lang === 'py') {
    var K =
      'False|None|True|and|as|assert|async|await|break|class|continue|def|del|elif|else|except|finally|for|from|global|if|import|in|is|lambda|nonlocal|not|or|pass|raise|return|try|while|with|yield';
    var B =
      'print|len|range|int|str|float|list|dict|set|tuple|bool|type|input|open|enumerate|zip|map|filter|sorted|sum|min|max|abs|round|isinstance|super|Exception';
    c = c.replace(/(#.*)$/gm, '<span class="cm">$1</span>');
    c = c.replace(
      /("""[\s\S]*?"""|'''[\s\S]*?'''|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/g,
      '<span class="st">$1</span>'
    );
    c = c.replace(new RegExp('\\b(' + K + ')\\b', 'g'), '<span class="kw">$1</span>');
    c = c.replace(new RegExp('\\b(' + B + ')\\b', 'g'), '<span class="bi">$1</span>');
    c = c.replace(/\bdef\s+(\w+)/g, 'def <span class="fn">$1</span>');
    c = c.replace(/(@\w+)/g, '<span class="pp">$1</span>');
    c = c.replace(/\b(\d+\.?\d*)\b/g, '<span class="nm">$1</span>');
  } else if (lang === 'js' || lang === 'javascript') {
    var K2 =
      'async|await|break|case|catch|class|const|continue|default|delete|do|else|export|extends|false|finally|for|from|function|if|import|in|instanceof|let|new|null|of|return|static|super|switch|this|throw|true|try|typeof|undefined|var|void|while|yield';
    var B2 =
      'console|Math|JSON|Object|Array|String|Number|Boolean|Promise|setTimeout|parseInt|parseFloat|isNaN|fetch|document|window';
    c = c.replace(/(\/\/.*?)$/gm, '<span class="cm">$1</span>');
    c = c.replace(/(`(?:[^`\\]|\\.)*`|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/g, '<span class="st">$1</span>');
    c = c.replace(new RegExp('\\b(' + K2 + ')\\b', 'g'), '<span class="kw">$1</span>');
    c = c.replace(new RegExp('\\b(' + B2 + ')\\b', 'g'), '<span class="bi">$1</span>');
    c = c.replace(/\b(\d+\.?\d*)\b/g, '<span class="nm">$1</span>');
  } else if (lang === 'rust') {
    var K3 =
      'as|async|await|break|const|continue|crate|dyn|else|enum|extern|false|fn|for|if|impl|in|let|loop|match|mod|move|mut|pub|ref|return|self|Self|static|struct|super|trait|true|type|unsafe|use|where|while';
    var B3 = 'i8|i16|i32|i64|u8|u16|u32|u64|usize|f32|f64|bool|char|str|String|Vec|HashMap|Option|Result|Box';
    c = c.replace(/(\/\/.*?)$/gm, '<span class="cm">$1</span>');
    c = c.replace(/("(?:[^"\\]|\\.)*")/g, '<span class="st">$1</span>');
    c = c.replace(new RegExp('\\b(' + K3 + ')\\b', 'g'), '<span class="kw">$1</span>');
    c = c.replace(new RegExp('\\b(' + B3 + ')\\b', 'g'), '<span class="bi">$1</span>');
    c = c.replace(/\bfn\s+(\w+)/g, 'fn <span class="fn">$1</span>');
    c = c.replace(/(#\[[\s\S]*?\])/g, '<span class="pp">$1</span>');
    c = c.replace(/\b(\d+\.?\d*)\b/g, '<span class="nm">$1</span>');
  } else if (lang === 'cpp' || lang === 'c' || lang === 'c++') {
    var K4 =
      'auto|break|case|class|const|constexpr|continue|default|delete|else|enum|false|for|if|inline|namespace|new|nullptr|private|protected|public|return|sizeof|static|struct|switch|template|this|throw|true|try|typedef|using|virtual|void|while';
    var B4 = 'int|long|short|char|float|double|bool|string|vector|map|set|size_t';
    c = c.replace(/(\/\/.*?)$/gm, '<span class="cm">$1</span>');
    c = c.replace(/(#\s*\w+[^\n]*)/g, '<span class="pp">$1</span>');
    c = c.replace(/("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/g, '<span class="st">$1</span>');
    c = c.replace(new RegExp('\\b(' + K4 + ')\\b', 'g'), '<span class="kw">$1</span>');
    c = c.replace(new RegExp('\\b(' + B4 + ')\\b', 'g'), '<span class="bi">$1</span>');
    c = c.replace(/\b(\d+\.?\d*[uUlLfF]*)\b/g, '<span class="nm">$1</span>');
  }
  return c;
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
  blocks.forEach(function (b) {
    if (b.type === 'h1') html += '<h1 id="h-' + escText(b.content) + '">' + escText(b.content) + '</h1>';
    else if (b.type === 'h2') html += '<h2 id="h-' + escText(b.content) + '">' + escText(b.content) + '</h2>';
    else if (b.type === 'h3') html += '<h3 id="h-' + escText(b.content) + '">' + escText(b.content) + '</h3>';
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
      html += '<img src="' + b.src + '" alt="" onclick="openLightbox(this.src)">';
    } else if (b.type === 'table') {
      html += '<table>';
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
      html += '</table>';
    }
  });
  return html;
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

function buildToc(blocks) {
  var toc = [];
  blocks.forEach(function (b) {
    if (b.type === 'h2' || b.type === 'h3') toc.push({ level: b.type === 'h2' ? 2 : 3, text: b.content });
  });
  if (toc.length < 2) return '';
  return (
    '<div class="toc"><div class="toc-title">📖 目录</div>' +
    toc
      .map(function (h) {
        return (
          '<a class="' +
          (h.level === 3 ? 'h3' : '') +
          '" data-target="h-' +
          escText(h.text) +
          '" data-id="' +
          escText(h.text) +
          '" onclick="tocClick(this,event)" href="#">' +
          escText(h.text) +
          '</a>'
        );
      })
      .join('') +
    '</div>'
  );
}
function tocClick(a, e) {
  e.preventDefault();
  var id = a.getAttribute('data-id');
  var el = document.getElementById('h-' + id);
  if (el) el.scrollIntoView({ behavior: 'smooth' });
}
function setupTocObserver() {
  if (tocObserver) tocObserver.disconnect();
  var links = {};
  document.querySelectorAll('.toc a').forEach(function (a) {
    links[a.getAttribute('data-target')] = a;
  });
  if (!Object.keys(links).length) return;
  tocObserver = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (e) {
        var link = links[e.target.id];
        if (!link) return;
        if (e.isIntersecting) {
          document.querySelectorAll('.toc a').forEach(function (a) {
            a.classList.remove('active');
          });
          link.classList.add('active');
        }
      });
    },
    { rootMargin: '-80px 0px -60% 0px' }
  );
  document.querySelectorAll('.mb h1,.mb h2,.mb h3').forEach(function (h) {
    tocObserver.observe(h);
  });
}

function updateProgress() {
  var isPost = document.getElementById('pg-post').classList.contains('on');
  var sc = document.documentElement.scrollTop,
    h = document.documentElement.scrollHeight - window.innerHeight;
  document.getElementById('progress').style.width =
    (isPost && h > 0 ? Math.min(100, (sc / h) * 100) : 0) + '%';
  document.getElementById('btt').classList.toggle('on', sc > 320);
}
window.addEventListener('scroll', updateProgress);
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

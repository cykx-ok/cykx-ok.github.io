/* ═══ 第三方库按需加载 ═══
   以前 4 个库全写在 <head> 里阻塞首屏，还依赖单一镜像站。
   现在：默认不加载，谁用到谁加载，每个库配置多个源，前一个失败自动换下一个。 */

var LIB_SOURCES = {
  lucide: {
    js: [
      'https://registry.npmmirror.com/lucide/0.363.0/files/dist/umd/lucide.min.js',
      'https://unpkg.com/lucide@0.363.0/dist/umd/lucide.min.js',
      'https://cdn.jsdelivr.net/npm/lucide@0.363.0/dist/umd/lucide.min.js',
    ],
    ready: function () {
      return !!window.lucide;
    },
  },
  katex: {
    css: [
      'https://cdn.bootcdn.net/ajax/libs/KaTeX/0.16.9/katex.min.css',
      'https://unpkg.com/katex@0.16.9/dist/katex.min.css',
      'https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.css',
    ],
    js: [
      'https://cdn.bootcdn.net/ajax/libs/KaTeX/0.16.9/katex.min.js',
      'https://unpkg.com/katex@0.16.9/dist/katex.min.js',
      'https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.js',
    ],
    ready: function () {
      return !!window.katex;
    },
  },
  mermaid: {
    js: [
      'https://registry.npmmirror.com/mermaid/10.9.1/files/dist/mermaid.min.js',
      'https://cdn.jsdelivr.net/npm/mermaid@10.9.1/dist/mermaid.min.js',
      'https://unpkg.com/mermaid@10.9.1/dist/mermaid.min.js',
    ],
    ready: function () {
      return !!window.mermaid;
    },
  },
};

var _libPromises = {};

function _tryLoad(tag, attrs, urls, index) {
  index = index || 0;
  return new Promise(function (resolve, reject) {
    if (index >= urls.length) return reject(new Error('所有源都加载失败'));
    var el = document.createElement(tag);
    Object.keys(attrs).forEach(function (k) {
      el.setAttribute(k, attrs[k]);
    });
    el.onload = function () {
      resolve(urls[index]);
    };
    el.onerror = function () {
      el.remove();
      _tryLoad(tag, attrs, urls, index + 1).then(resolve, reject);
    };
    el.setAttribute(tag === 'link' ? 'href' : 'src', urls[index]);
    document.head.appendChild(el);
  });
}

/* 加载并返回库对象；同名库只加载一次 */
function ensureLib(name) {
  var spec = LIB_SOURCES[name];
  if (!spec) return Promise.reject(new Error('未知的库: ' + name));
  if (spec.ready()) return Promise.resolve(window[name === 'katex' ? 'katex' : name]);
  if (_libPromises[name]) return _libPromises[name];

  var tasks = [];
  if (spec.css) tasks.push(_tryLoad('link', { rel: 'stylesheet' }, spec.css));
  if (spec.js) {
    tasks.push(
      _tryLoad('script', {}, spec.js).then(function () {
        // Lucide 需要在脚本到位后再扫一遍 DOM
        if (name === 'lucide' && typeof refreshIcons === 'function') refreshIcons();
      })
    );
  }
  _libPromises[name] = Promise.all(tasks)
    .then(function () {
      return window[name];
    })
    .catch(function (err) {
      _libPromises[name] = null;
      console.warn('[libs] ' + name + ' 加载失败：' + err.message);
      return null;
    });
  return _libPromises[name];
}

/* 按 blocks 内容判断需要哪些库 */
function libsForBlocks(blocks) {
  var need = [];
  (blocks || []).forEach(function (b) {
    if (!b) return;
    if (b.type === 'math') need.push('katex');
    if (b.type === 'mermaid') need.push('mermaid');
    if (b.type !== 'math' && typeof b.content === 'string' && b.content.indexOf('$') > -1) need.push('katex');
  });
  return need.filter(function (v, i, a) {
    return a.indexOf(v) === i;
  });
}

function ensureLibsForBlocks(blocks) {
  var need = libsForBlocks(blocks);
  if (!need.length) return Promise.resolve();
  return Promise.all(need.map(ensureLib));
}

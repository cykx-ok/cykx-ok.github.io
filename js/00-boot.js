/* ═══ 本地存储适配层 ═══
   统一提供 storage.get / storage.set / storage.delete（Promise 风格）。
   浏览器直接打开或隐私模式下 localStorage 可能不可用，这里降级为内存存储，
   避免整站因为一次异常读写而白屏。 */
(function () {
  var memory = Object.create(null);
  var available = (function () {
    try {
      var k = '__probe__';
      localStorage.setItem(k, '1');
      localStorage.removeItem(k);
      return true;
    } catch (e) {
      return false;
    }
  })();

  window.storage = {
    get: function (key) {
      return new Promise(function (resolve) {
        if (!available) return resolve({ value: memory[key] || null });
        try {
          resolve({ value: localStorage.getItem(key) });
        } catch (e) {
          resolve({ value: null });
        }
      });
    },
    set: function (key, value) {
      return new Promise(function (resolve, reject) {
        if (!available) {
          memory[key] = value;
          return resolve();
        }
        try {
          localStorage.setItem(key, value);
          resolve();
        } catch (e) {
          reject(e);
        }
      });
    },
    delete: function (key) {
      return new Promise(function (resolve) {
        if (!available) {
          delete memory[key];
          return resolve();
        }
        try {
          localStorage.removeItem(key);
        } catch (e) {}
        resolve();
      });
    },
  };

  window.__STORAGE_AVAILABLE__ = available;
  if (!available) console.warn('[storage] localStorage 不可用，已降级为内存存储（刷新后丢失）');
})();

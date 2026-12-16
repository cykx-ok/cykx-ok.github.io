/* 鱼 IP 彩蛋：hover 摆尾、点击吐泡、连点 5 次说彩蛋句。记录指针位置供主题切换圆扩散使用 */
var lastPointerX = null;
var lastPointerY = null;
document.addEventListener('pointerdown', function (e) {
  lastPointerX = e.clientX;
  lastPointerY = e.clientY;
}, true);

(function () {
  var host = document.createElement('div');
  host.id = 'fish-pet';
  host.setAttribute('role', 'button');
  host.setAttribute('tabindex', '0');
  host.setAttribute('aria-label', '菜鱼彩蛋，点我一下');
  host.innerHTML =
    '<div class="fish-say" role="status" aria-live="polite"></div>' +
    '<div class="fish-bubbles" aria-hidden="true"></div>' +
    '<svg class="fish-svg" viewBox="0 0 64 46" aria-hidden="true">' +
    '<path class="fish-tail" d="M17 24 L3 11 Q8 24 3 37 Z"/>' +
    '<path class="fish-body" d="M12 24 C20 8 44 7 55 24 C44 41 20 40 12 24 Z"/>' +
    '<path class="fish-fin" d="M28 13 Q34 2 41 13 Z"/>' +
    '<circle class="fish-eye" cx="45" cy="20" r="2.7"/>' +
    '<path class="fish-mouth" d="M54 26 q3 1 0 3"/>' +
    '</svg>';
  function mount() { document.body.appendChild(host); }
  if (document.body) mount();
  else document.addEventListener('DOMContentLoaded', mount);

  var say = host.querySelector('.fish-say');
  var bubbles = host.querySelector('.fish-bubbles');
  var count = 0;
  var sayTimer = null;
  var lines = [
    '今天也要写点东西呀～',
    '这条鱼其实会写代码 🐟',
    '别划走，下面还有好看的 ↓',
    '菜鱼出品，水波纹已就位。',
  ];

  function spit() {
    for (var i = 0; i < 3; i++) {
      var b = document.createElement('i');
      b.className = 'fish-bubble';
      b.style.left = 14 + Math.random() * 26 + 'px';
      b.style.animationDelay = i * 0.12 + 's';
      b.style.width = b.style.height = 4 + Math.random() * 5 + 'px';
      bubbles.appendChild(b);
      setTimeout(function (node) { return function () { node.remove(); }; }(b), 1300);
    }
  }
  function speak(text) {
    say.textContent = text;
    say.classList.add('on');
    clearTimeout(sayTimer);
    sayTimer = setTimeout(function () { say.classList.remove('on'); }, 3400);
  }
  function poke() {
    count++;
    host.classList.remove('wag');
    void host.offsetWidth;
    host.classList.add('wag');
    spit();
    if (count >= 5) {
      count = 0;
      speak('你居然连点了我 5 次！彩蛋：这个站是菜鱼一个字一个字敲出来的 🐟');
    } else if (count === 2) {
      speak(lines[Math.floor(Math.random() * lines.length)]);
    }
  }
  host.addEventListener('click', poke);
  host.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); poke(); }
  });
})();
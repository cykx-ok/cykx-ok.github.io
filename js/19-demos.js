/* 文章内嵌互动 Demo：农历生日落格 / 面试轮次时间线（零依赖、离线可用） */
var LUNAR_BASE = Date.UTC(2020, 0, 25); // 2020 春节（庚子年正月初一）
var LUNAR_INFO = [
  0x07954, 0x06aa0, 0x0ad50, 0x05b52, 0x04b60, 0x0a6e6, 0x0a4e0, 0x0d260, 0x0ea65, 0x0d530,
  0x05aa0, 0x076a3, 0x096d0, 0x04afb, 0x04ad0, 0x0a4d0, 0x1d0b6, 0x0d250, 0x0d520, 0x0dd45,
  0x0b5a0, 0x056d0,
];
var LUNAR_MONTHS = ['正月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '冬月', '腊月'];
var LUNAR_DAYS = ['初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十',
  '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十',
  '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十'];

function lunarLeapMonth(y) { return LUNAR_INFO[y - 2020] & 0xf; }
function lunarMonthDays(y, m) { return (LUNAR_INFO[y - 2020] & (0x10000 >> m)) ? 30 : 29; }
function lunarLeapDays(y) { return lunarLeapMonth(y) ? ((LUNAR_INFO[y - 2020] & 0x10000) ? 30 : 29) : 0; }
function lunarYearDays(y) {
  var total = 0;
  for (var m = 1; m <= 12; m++) total += lunarMonthDays(y, m);
  return total + lunarLeapDays(y);
}
function lunarToSolar(y, m, d, isLeap) {
  if (y < 2020 || y > 2040 || m < 1 || m > 12 || d < 1) return null;
  var leap = lunarLeapMonth(y);
  if (isLeap && leap !== m) return null;
  if (d > (isLeap ? lunarLeapDays(y) : lunarMonthDays(y, m))) return null;
  var offset = 0;
  for (var yy = 2020; yy < y; yy++) offset += lunarYearDays(yy);
  for (var mm = 1; mm < m; mm++) {
    offset += lunarMonthDays(y, mm);
    if (leap === mm) offset += lunarLeapDays(y);
  }
  if (isLeap) offset += lunarMonthDays(y, m);
  offset += d - 1;
  return new Date(LUNAR_BASE + offset * 86400000);
}

function lunarDemoHTML() {
  var monthOpts = LUNAR_MONTHS.map(function (name, i) { return '<option value="' + (i + 1) + '">' + name + '</option>'; }).join('');
  var dayOpts = LUNAR_DAYS.map(function (name, i) { return '<option value="' + (i + 1) + '">' + name + '</option>'; }).join('');
  return (
    '<div class="demo-card" data-demo="lunar-birthday">' +
    '<div class="demo-head"><span class="demo-badge">互动 Demo</span><h4>农历生日，每年落在哪一格？</h4>' +
    '<p>选一个农历生日，下面 12 格会立刻算出它对应的公历日期。改成农历闰月也认。</p></div>' +
    '<div class="demo-controls"><label>农历 <select data-lunar="month" aria-label="农历月份">' + monthOpts + '</select>' +
    '<select data-lunar="day" aria-label="农历日期">' + dayOpts + '</select></label>' +
    '<label class="demo-check"><input type="checkbox" data-lunar="leap"> 闰月</label></div>' +
    '<div class="demo-years" data-lunar="grid" aria-live="polite"></div>' +
    '<p class="demo-note">* 1900–2100 农历表裁剪到 2020–2040 年，足够看前后十几年。</p></div>'
  );
}

function hydrateLunarDemo(root) {
  var card = root.querySelector('[data-demo="lunar-birthday"]');
  if (!card || card.dataset.ready) return;
  card.dataset.ready = '1';
  var monthEl = card.querySelector('[data-lunar="month"]');
  var dayEl = card.querySelector('[data-lunar="day"]');
  var leapEl = card.querySelector('[data-lunar="leap"]');
  var grid = card.querySelector('[data-lunar="grid"]');
  monthEl.value = '8';
  dayEl.value = '15';
  function render() {
    var m = Number(monthEl.value);
    var d = Number(dayEl.value);
    var leap = leapEl.checked;
    var now = new Date();
    var html = '';
    for (var y = 2025; y <= 2036; y++) {
      var date = lunarToSolar(y, m, d, leap);
      var cls = 'demo-year';
      var text = '';
      if (!date) {
        text = '<b>—</b><span>这一年没有</span><small>' + (leap ? '闰月不固定' : '') + '</small>';
        cls += ' is-miss';
      } else {
        var md = date.getUTCMonth() + 1;
        var dd = date.getUTCDate();
        var wd = '日一二三四五六'.charAt(date.getUTCDay());
        var isSameYear = y === now.getFullYear();
        if (isSameYear) cls += ' is-now';
        text = '<b>' + md + ' 月 ' + dd + ' 日</b><span>周' + wd + '</span><small>' + y + (isSameYear ? ' · 今年' : '') + '</small>';
      }
      html += '<div class="' + cls + '">' + text + '</div>';
    }
    grid.innerHTML = html;
  }
  monthEl.addEventListener('change', render);
  dayEl.addEventListener('change', render);
  leapEl.addEventListener('change', render);
  render();
}

function interviewDemoHTML() {
  return (
    '<div class="demo-card" data-demo="interview-timeline">' +
    '<div class="demo-head"><span class="demo-badge">互动 Demo</span><h4>面试进度，一条线看清</h4>' +
    '<p>点每个节点切换结果（进行中 → 通过 → 挂了），连线会跟着变色；「加一轮」模拟继续约面。</p></div>' +
    '<div class="iv-board" data-iv="board">' +
    '<div class="iv-firm"><img src="/assets/interview-board/brand/app-icon.webp" alt="" width="24" height="24"><b>菜鱼科技 · iOS 开发</b><span data-iv="stat"></span></div>' +
    '<div class="iv-track" data-iv="track"></div>' +
    '<div class="iv-actions"><button type="button" data-iv="add">＋ 加一轮</button><button type="button" data-iv="reset">重置</button></div>' +
    '</div></div>'
  );
}

function hydrateInterviewDemo(root) {
  var card = root.querySelector('[data-demo="interview-timeline"]');
  if (!card || card.dataset.ready) return;
  card.dataset.ready = '1';
  var track = card.querySelector('[data-iv="track"]');
  var stat = card.querySelector('[data-iv="stat"]');
  var rounds = [
    { name: '投递', state: 1 },
    { name: '一面', state: 1 },
    { name: '二面', state: 0 },
  ];
  function paint() {
    var pass = 0, fail = 0, doing = 0, html = '';
    rounds.forEach(function (r, i) {
      if (r.state === 1) pass++;
      else if (r.state === 2) fail++;
      else doing++;
      var cls = r.state === 1 ? 'is-pass' : r.state === 2 ? 'is-fail' : 'is-doing';
      var mark = r.state === 1 ? '✓' : r.state === 2 ? '✕' : '…';
      var label = r.state === 1 ? '通过' : r.state === 2 ? '挂了' : '进行中';
      html += '<button type="button" class="iv-node ' + cls + '" data-iv="node" data-i="' + i + '" aria-label="' + r.name + ' ' + label + '，点击切换">' +
        '<span class="iv-dot">' + mark + '</span><b>' + r.name + '</b><small>' + label + '</small></button>';
      if (i < rounds.length - 1) {
        var linkCls = rounds[i + 1].state === 2 ? 'is-fail' : r.state === 1 ? 'is-pass' : '';
        html += '<span class="iv-line ' + linkCls + '" aria-hidden="true"></span>';
      }
    });
    track.innerHTML = html;
    stat.textContent = '共 ' + rounds.length + ' 轮 · 通过 ' + pass + ' · 挂了 ' + fail + (doing ? ' · 进行中 ' + doing : '');
  }
  track.addEventListener('click', function (e) {
    var node = e.target.closest('[data-iv="node"]');
    if (!node) return;
    var r = rounds[Number(node.dataset.i)];
    r.state = (r.state + 1) % 3;
    paint();
  });
  card.querySelector('[data-iv="add"]').addEventListener('click', function () {
    if (rounds.length >= 7) return;
    var nextName = ['三面', 'HR 面', '终面', '加面', '加面', '加面'][rounds.length - 3] || '加面';
    rounds.push({ name: nextName, state: 0 });
    paint();
  });
  card.querySelector('[data-iv="reset"]').addEventListener('click', function () {
    rounds = [{ name: '投递', state: 1 }, { name: '一面', state: 1 }, { name: '二面', state: 0 }];
    paint();
  });
  paint();
}

/* 把帖子正文里的 [data-demo] 占位符替换为实际 demo 并绑定交互 */
function hydratePostDemos(root) {
  if (!root) return;
  root.querySelectorAll('.post-demo[data-demo]').forEach(function (slot) {
    var name = slot.dataset.demo;
    if (slot.dataset.hydrated) return;
    slot.dataset.hydrated = '1';
    if (name === 'lunar-birthday') {
      slot.innerHTML = lunarDemoHTML();
      hydrateLunarDemo(slot);
    } else if (name === 'interview-timeline') {
      slot.innerHTML = interviewDemoHTML();
      hydrateInterviewDemo(slot);
    }
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', function () { hydratePostDemos(document); });
} else {
  hydratePostDemos(document);
}
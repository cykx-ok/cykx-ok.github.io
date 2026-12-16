/* 产品体验 · 真实感样机
   四个产品各自还原成实际界面：macOS 菜单栏与桌面、月历、面试看板、照片图库。
   只用示例数据，不读取键盘、剪贴板、传感器或本地文件。 */

const FISH_SVG = `<svg viewBox="0 0 200 120" aria-hidden="true">
  <path fill="#62BDD9" d="M-62 0Q-95-34-130-43Q-102-4-130 43Q-92 31-62 0M-30-29Q-31-62 17-63L38-36Z" transform="translate(150 60)"/>
  <path fill="url(#fishg)" d="M-68 0Q13-99 113 0Q13 99-68 0" transform="translate(150 60)"/>
  <path fill="#fff" opacity=".38" d="M-68 0Q13 99 113 0Q27 47-68 0" transform="translate(150 60)"/>
  <path stroke="#303866" stroke-width="5.5" fill="none" d="M36-48Q6 0 36 48" transform="translate(150 60)"/>
  <circle cx="70" cy="-7" r="7" fill="#151D39" transform="translate(150 60)"/>
  <circle cx="72" cy="-9" r="2.2" fill="#fff" transform="translate(150 60)"/>
  <defs><linearGradient id="fishg" x1="0" y1="0" x2="1" y2=".5">
    <stop stop-color="#62BDD9"/><stop offset="1" stop-color="#9EF6D7"/>
  </linearGradient></defs>
</svg>`;

const tEsc = value => String(value).replace(/[&<>"]/g, character =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]));

/* ── 悬浮框：把真实组件贴到样机桌面上，可拖动、可置顶、可关闭 ── */
function floatState(items) {
  const placed = new Map();
  let open = false;
  const find = id => items.find(item => item.id === id);

  function nextPos(layer) {
    const step = placed.size * 26;
    const max = Math.max(0, (layer.clientHeight || 320) - 120);
    return { x: Math.min(step + 18, 220), y: Math.min(step + 12, max) };
  }

  function drag(card, layer, id) {
    let pointer = null;
    let startX = 0;
    let startY = 0;
    let originX = 0;
    let originY = 0;
    card.addEventListener('pointerdown', event => {
      if (event.target.closest('button')) return;
      const rect = card.getBoundingClientRect();
      const host = layer.getBoundingClientRect();
      pointer = event.pointerId;
      startX = event.clientX; startY = event.clientY;
      originX = rect.left - host.left; originY = rect.top - host.top;
      card.setPointerCapture(pointer);
      card.style.cursor = 'grabbing';
    });
    card.addEventListener('pointermove', event => {
      if (pointer !== event.pointerId) return;
      const host = layer.getBoundingClientRect();
      const x = Math.min(Math.max(0, originX + event.clientX - startX), Math.max(0, host.width - card.offsetWidth));
      const y = Math.min(Math.max(0, originY + event.clientY - startY), Math.max(0, host.height - card.offsetHeight));
      card.style.left = x + 'px';
      card.style.top = y + 'px';
      const record = placed.get(id);
      if (record) { record.x = x; record.y = y; }
    });
    const release = event => {
      if (pointer === event.pointerId) { pointer = null; card.style.cursor = 'grab'; }
    };
    card.addEventListener('pointerup', release);
    card.addEventListener('pointercancel', release);
  }

  function render(panel) {
    const host = panel.querySelector('.mock');
    if (!host) return;
    let layer = panel.querySelector('.mock-float-layer');
    if (!layer) {
      layer = document.createElement('div');
      layer.className = 'mock-float-layer';
      host.append(layer);
    }
    layer.replaceChildren();
    for (const [id, position] of placed) {
      const item = find(id);
      if (!item) { placed.delete(id); continue; }
      const card = document.createElement('div');
      card.className = 'mock-float-card';
      card.dataset.float = id;
      card.dataset.pinned = String(!!position.pinned);
      card.style.left = position.x + 'px';
      card.style.top = position.y + 'px';
      card.innerHTML = '<div class="fc-head"><b>' + item.title + '</b>' +
        '<button type="button" data-pin aria-pressed="' + (position.pinned ? 'true' : 'false') +
        '" aria-label="置顶">' + (position.pinned ? '★' : '☆') + '</button>' +
        '<button type="button" data-close aria-label="关闭">×</button></div>' +
        '<div class="fc-body">' + item.body + '</div>';
      layer.append(card);
      drag(card, layer, id);
      card.querySelector('[data-close]').onclick = () => { placed.delete(id); render(panel); };
      const pin = card.querySelector('[data-pin]');
      pin.onclick = () => {
        position.pinned = !position.pinned;
        card.dataset.pinned = String(position.pinned);
        pin.setAttribute('aria-pressed', String(position.pinned));
        pin.textContent = position.pinned ? '★' : '☆';
      };
    }
    let dock = panel.querySelector('.mock-float-dock');
    if (!dock) {
      dock = document.createElement('button');
      dock.type = 'button';
      dock.className = 'mock-float-dock';
      dock.textContent = '悬浮框';
      host.append(dock);
    }
    dock.setAttribute('aria-expanded', String(open));
    dock.onclick = () => { open = !open; render(panel); };
    let picker = panel.querySelector('.mock-float-picker');
    if (!picker) {
      picker = document.createElement('div');
      picker.className = 'mock-float-picker';
      host.append(picker);
    }
    picker.hidden = !open;
    picker.innerHTML = '<h4>贴到桌面</h4>' + items.map(item =>
      '<button type="button" data-pick="' + item.id + '" aria-pressed="' + placed.has(item.id) + '">' +
      (placed.has(item.id) ? '✓ ' : '＋ ') + item.title + '</button>').join('');
    picker.querySelectorAll('[data-pick]').forEach(button => {
      button.onclick = () => {
        const id = button.dataset.pick;
        if (placed.has(id)) placed.delete(id);
        else placed.set(id, nextPos(layer));
        render(panel);
      };
    });
  }
  return { render };
}

/* 照片色板：深海到暖色，用来当示例缩略图 */
const TILES = [
  ['#2b3a63', '#4a5a8f', '#ffbf8e'], ['#1f4a52', '#3f7d78', '#9ef6d7'],
  ['#3a2f57', '#6b5a8f', '#ffbf8e'], ['#123857', '#2f6f8f', '#9ef6d7'],
  ['#4a3a2f', '#8a6a4f', '#ffbf8e'], ['#1c2645', '#3b4a7a', '#9ef6d7'],
  ['#2f4a3a', '#5a8a6a', '#ffbf8e'], ['#3a2f4a', '#7a5a8f', '#9ef6d7'],
];

function tile(index, live) {
  const [sky, hill, sun] = TILES[index % TILES.length];
  return `<div class="mock-thumb">
    <div class="sky" style="background:linear-gradient(160deg,${sky},${hill})"></div>
    <div class="hill" style="background:${hill}"></div>
    <div class="sun" style="background:${sun}"></div>
    ${live ? '<span class="live">实况</span>' : ''}
  </div>`;
}

function face(index) {
  const [bg, hair, skin, shirt] = [
    ['#A9D5C6', '#382D39', '#F1B49A', '#293943'], ['#D6C5F3', '#4D3343', '#D99C82', '#33475D'],
    ['#F2D3A7', '#594034', '#E6B99B', '#394A42'], ['#B5D5EC', '#493E45', '#C99172', '#283B53'],
    ['#EBC4B6', '#56383E', '#E0AD90', '#424C68'], ['#C9DCA6', '#443532', '#D7A586', '#3B5044'],
  ][index % 6];
  return `<svg viewBox="0 0 96 96" aria-hidden="true">
    <rect width="96" height="96" rx="12" fill="#${bg}"/>
    <path d="M19 96q3-26 29-27 27 1 30 27" fill="#${shirt}"/>
    <path d="M29 43q-4-25 19-25 24 0 20 27l-7-8-2-9q-15 13-29 9Z" fill="#${hair}"/>
    <ellipse cx="48" cy="47" rx="18" ry="22" fill="#${skin}"/>
    <path d="M39 46h3m12 0h3" stroke="#413942" stroke-width="2" stroke-linecap="round"/>
    <path d="M43 57q5 4 10 0" fill="none" stroke="#995b58" stroke-width="2" stroke-linecap="round"/>
  </svg>`;
}

const projectTrials = {
  'caiyu-mac': {
    name: '菜鱼 Mac 小助手',
    recap: '五次敲击养出一条进阶鱼，找回的集合消息进了草稿，同一份敲击进度也留在桌面。',
    hint: '点菜单栏里的「菜鱼」开合面板，或在鱼塘里敲几下。只用示例数据，不读键盘、不读系统剪贴板。',
    controls: ['鱼塘', '剪贴板', '资源', '桌面'],
    mount(panel, complete) {
      const taps = [0, 0, 0, 0, 0, 0];
      const entries = ['https://cykx-ok.github.io/', '周六 08:30 · 湖边集合', '照片备份：先检查实况片段'];
      const widgets = new Set(['时钟', '鱼塘', '资源']);
      let goal = 10;
      let pinned = '';
      let query = '';
      let pasted = '';
      let load = 0;
      let open = true;
      const total = () => taps.reduce((sum, count) => sum + count, 0);
      const level = () => 1 + Math.floor(total() / 5);
      const floats = floatState([
        { id: 'clock', title: '桌面时钟', body: '<b>16:20</b><span>下午好 · 今日已过 62%</span>' },
        { id: 'pond', title: '今日鱼塘', body: '<b>Lv. ' + level() + '</b><span>今日 ' + total() + ' / ' + goal + ' 次</span>' +
          '<div class="fc-bars">' + [38, 62, 45, 80, 56, 72, 34].map(height => '<i style="height:' + height + '%"></i>').join('') + '</div>' },
        { id: 'resource', title: '系统资源卡片', body: '<div class="fc-row">CPU <span class="track"><span class="fill" style="width:19%"></span></span></div>' +
          '<div class="fc-row">内存 <span class="track"><span class="fill" style="width:55%"></span></span></div>' +
          '<div class="fc-row">磁盘 <span class="track"><span class="fill" style="width:41%"></span></span></div>' +
          '<span>电量 84% · 未充电</span>' },
        { id: 'aquarium', title: '桌面鱼缸', body: '<div style="height:46px;position:relative">' + FISH_SVG + '</div>' },
      ]);
      const paint = html => { panel.innerHTML = html; floats.render(panel); };

      function chrome(body, active) {
        return `<div class="mock">
          <div class="mock-bar">
            <span class="apple"></span><b>菜鱼</b><span>文件</span><span>编辑</span>
            <span class="grow"></span><span>🔋 84%</span><span class="time">16:20</span>
          </div>
          <div class="mock-desktop">
            <div class="mock-widgets">${widgetMarkup()}</div>
            ${body}
          </div>
        </div>`;
      }
      function widgetMarkup() {
        const cards = {
          '时钟': ['16:20', '下午好'],
          '鱼塘': [`Lv. ${level()}`, `${total()} / ${goal} 次`],
          '资源': [`CPU ${load ? 84 : 19}%`, '内存 55%'],
          '目标': [`${total()}`, `目标 ${goal} 次`],
        };
        const list = Array.from(widgets, name => {
          const [big, small] = cards[name];
          return `<div class="mock-widget"><small>${name}</small><b>${big}</b><small>${small}</small></div>`;
        }).join('') || '<div class="mock-widget"><small>桌面</small><b>已清空</b></div>';
        return list;
      }
      function panelOpen(content) {
        if (!open) return '';
        return `<div class="mock-panel"><div class="mock-panel-head"><span class="apple"></span><b>菜鱼</b><span class="grow"></span><span class="dim">示例数据</span></div><div class="mock-panel-body">${content}</div></div>`;
      }

      function pond() {
        const content = `
          <div class="mock-pond">${FISH_SVG}<div class="bubbles"><i></i><i></i><i></i><i></i></div></div>
          <div class="mock-keys">${Array.from('ASDFJK').map((key, position) =>
            `<button data-key="${position}">${key}</button>`).join('')}</div>
          <div class="mock-note">今日 ${total()} / ${goal} 次 · Lv. ${level()}${total() >= goal ? ' · 已达标' : ''}</div>`;
        paint(chrome(panelOpen(content)));
        const fish = panel.querySelector('.mock-pond svg');
        fish.style.scale = String(Math.min(1.12, .82 + level() * .06));
        panel.querySelectorAll('[data-key]').forEach(button => {
          const position = Number(button.dataset.key);
          const paint = () => { button.style.background = `rgb(131 237 218 / ${Math.min(.5, .07 * taps[position])})`; };
          paint();
          button.onclick = () => {
            taps[position]++; paint(); pond();
            if (total() >= 5) complete('level');
            if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
              panel.querySelector('.mock-pond svg').animate(
                [{ translate: '0 0' }, { translate: `${(position - 2.5) * 6}px -9px` }, { translate: '0 0' }],
                { duration: 340 });
            }
          };
        });
      }
      function clipboard() {
        const rows = entries
          .filter(value => value.toLowerCase().includes(query.trim().toLowerCase()))
          .sort((first, second) => Number(second === pinned) - Number(first === pinned));
        const content = `
          <input type="search" aria-label="搜索示例剪贴板" placeholder="搜链接、时间或照片"
            style="width:100%;padding:6px 8px;border-radius:7px;border:1px solid #ffffff1f;background:#0f1a2e;color:#eaf2ff;font:inherit">
          ${rows.map(entry => `<div class="mock-clip">
            ${entry === pinned ? '<span class="pin">置顶</span>' : '<span class="tag">文本</span>'}
            <span class="txt">${tEsc(entry)}</span>
            <button class="act" data-pin="${tEsc(entry)}">${entry === pinned ? '取消' : '置顶'}</button>
            <button class="act" data-copy="${tEsc(entry)}">复制</button>
          </div>`).join('') || '<div class="mock-note">没有匹配的条目</div>'}
          <div class="mock-note">粘贴目标：${pasted ? tEsc(pasted) : '还没有内容'}</div>`;
        paint(chrome(panelOpen(content)));
        const search = panel.querySelector('input');
        search.value = query;
        search.oninput = () => { query = search.value; clipboard(); panel.querySelector('input')?.focus({ preventScroll: true }); };
        panel.querySelectorAll('[data-pin]').forEach(button => {
          button.onclick = () => { pinned = pinned === button.dataset.pin ? '' : button.dataset.pin; clipboard(); };
        });
        panel.querySelectorAll('[data-copy]').forEach(button => {
          button.onclick = () => {
            pasted = button.dataset.copy;
            clipboard();
            if (pasted.includes('湖边')) complete('paste');
          };
        });
      }
      function resources() {
        const values = load ? [84, 76, 41, 68] : [19, 55, 41, 68];
        const content = `
          <div class="mock-note">正在${load ? '导出影片' : '日常浏览'} · CPU 温度 ${load ? 75 : 46} °C · 键盘温度 —</div>
          ${['CPU', '内存', '磁盘', '电池'].map((label, index) =>
            `<div class="mock-meter"><span class="name">${label}</span>
              <span class="track"><span class="fill" style="display:block;width:${values[index]}%"></span></span>
              <span class="val">${values[index]}%</span></div>`).join('')}
          <div class="mock-actions"><button data-load>切换负载</button></div>`;
        paint(chrome(panelOpen(content)));
        panel.querySelector('[data-load]').onclick = () => { load = 1 - load; resources(); };
      }
      function desktop() {
        const cards = { '时钟': '16:20', '鱼塘': `Lv. ${level()}`, '资源': `CPU ${load ? 84 : 19}%`, '目标': `${total()} / ${goal}` };
        const content = `<div class="mock-note">桌面上的四个组件由应用管理，可单独开关。</div>
          <div class="mock-actions">${Object.keys(cards).map(name =>
            `<button data-widget="${name}" aria-pressed="${widgets.has(name)}">${name}</button>`).join('')}</div>
          <div class="mock-note">当前：${Array.from(widgets).join(' · ') || '已全部收起'}</div>`;
        paint(chrome(panelOpen(content)));
        panel.querySelectorAll('[data-widget]').forEach(button => {
          button.onclick = () => {
            const name = button.dataset.widget;
            if (widgets.has(name)) widgets.delete(name); else widgets.add(name);
            desktop();
            if (widgets.has('目标')) complete('widget');
          };
        });
      }
      return index => [pond, clipboard, resources, desktop][index ?? 0]();
    }
  },

  calendar_helper: {
    name: '菜鱼日历小助手',
    recap: '月历标出生日和纪念日，桌面卡保留待办，菜单栏也能看到同一天的进度。',
    hint: '在桌面卡、菜单栏和月历之间切换，选一天，看看谁要过生日。',
    controls: ['桌面卡', '菜单栏', '月历'],
    mount(panel, complete, startGuided) {
      let day = startGuided ? 12 : 14;
      let done = false;
      let open = true;
      let view = 0;
      const floats = floatState([
        { id: 'small', title: '随身日程 · 小卡', body: '<b>3 项</b><span>今天 · 1 项逾期</span><span>小满生日 · 还有 2 天</span>' },
        { id: 'wide', title: '任务清单 · 宽卡', body: '<div class="fc-row"><span class="grow">给小满打电话</span><span>今天</span></div>' +
          '<div class="fc-row"><span class="grow">提交报销</span><span class="apricot">逾期 1 天</span></div>' },
        { id: 'birthday', title: '生日提醒 · 小卡', body: '<b>12/14</b><span>小满 · 还有 2 天</span>' },
        { id: 'month', title: '农历月览 · 月历', body: '<div class="fc-row"><span>12 月</span><span class="mint">14 小满生日</span></div>' +
          '<div class="fc-row"><span>20</span><span>在一起纪念日</span></div>' },
      ]);
      const month = 12;
      const year = 2026;
      const first = new Date(year, month - 1, 1).getDay();
      const days = new Date(year, month, 0).getDate();

      function agenda() {
        const distance = 14 - day;
        const birthday = distance === 0 ? '今天生日' : distance > 0 ? `还有 ${distance} 天` : `已过 ${-distance} 天`;
        const anni = day === 20 ? '今天是纪念日' : day < 20 ? `还有 ${20 - day} 天` : `已过 ${day - 20} 天`;
        return `<div class="mock-agenda">
          <div class="big"><b>${day}</b><span class="dim">星期${'日一二三四五六'[new Date(year, month - 1, day).getDay()]} · ${month} 月</span></div>
          <ul>
            <li><span class="dot apricot"></span><span class="grow">小满生日</span><span class="when">${birthday}</span></li>
            <li><span class="dot" style="background:#a8c7fe"></span><span class="grow">在一起纪念日</span><span class="when">${anni}</span></li>
            <li><span class="grow">在一起第 ${2543 + day} 天</span></li>
            ${day === 14 ? `<li><input type="checkbox" ${done ? 'checked' : ''} aria-label="给小满打电话"><span class="grow">给小满打电话</span><span class="when">${done ? '已完成' : '待办'}</span></li>` : ''}
          </ul>
        </div>`;
      }
      function monthGrid() {
        const cells = Array.from({ length: first }, () => '<span></span>').join('') +
          Array.from({ length: days }, (_, index) => {
            const date = index + 1;
            const mark = date === 14 ? '<span class="dot birth"></span>' : date === 20 ? '<span class="dot anni"></span>' : '';
            return `<button data-day="${date}" aria-pressed="${date === day}">${date}${mark}</button>`;
          }).join('');
        return `<div class="mock-cal">
          <div class="mock-cal-head"><button data-step="-1" aria-label="上个月">‹</button>
            <b>${year} 年 ${month} 月</b><button data-step="1" aria-label="下个月">›</button></div>
          <div class="mock-cal-week">${Array.from('一二三四五六日', name => `<span>${name}</span>`).join('')}</div>
          <div class="mock-cal-grid">${cells}</div>
          <div class="mock-cal-foot"><span><i style="background:#ffbf8e"></i>生日</span><span><i style="background:#a8c7fe"></i>纪念日</span></div>
        </div>`;
      }
      function render() {
        const bar = `<div class="mock-bar"><span class="apple"></span><b>菜鱼日历</b><span class="grow"></span>
          <span>▣ ${day} 日</span><span class="time">16:20</span></div>`;
        if (view === 0) {
          panel.innerHTML = `<div class="mock">${bar}<div class="mock-desktop">
            <div class="mock-widgets">
              <div class="mock-widget" style="grid-column:1/-1"><small>桌面卡 · 随身日程</small>${agenda()}</div>
            </div>
            <div class="mock-note">桌面组件由应用管理，可在设置里更换布局。</div>
          </div></div>`;
        } else if (view === 1) {
          panel.innerHTML = `<div class="mock">${bar}<div class="mock-desktop">
            <div class="mock-panel"><div class="mock-panel-head"><b>▣ ${day} 日 · 16:20</b><span class="grow"></span>
              <button class="act" data-menu>收起</button></div>
              <div class="mock-panel-body">${open ? agenda() : '<div class="mock-note">面板已收起，点菜单栏日期可重新展开。</div>'}</div></div>
          </div></div>`;
          const toggle = panel.querySelector('[data-menu]');
          if (toggle) toggle.onclick = () => { open = !open; render(); };
        } else {
          panel.innerHTML = `<div class="mock">${bar}<div class="mock-desktop">
            <div class="mock-panel"><div class="mock-panel-body">${monthGrid()}${agenda()}</div></div>
          </div></div>`;
        }
        floats.render(panel);
        panel.querySelectorAll('[data-day]').forEach(button => {
          button.onclick = () => {
            day = Number(button.dataset.day);
            render();
            panel.querySelector(`[data-day="${day}"]`)?.focus({ preventScroll: true });
            if (view === 2 && day === 14) complete('birthday');
          };
        });
        panel.querySelectorAll('[data-step]').forEach(button => {
          button.onclick = () => { day = Math.min(days, Math.max(1, day + Number(button.dataset.step) * 7)); render(); };
        });
        const check = panel.querySelector('input[type=checkbox]');
        if (check) check.onchange = () => {
          done = check.checked; render(); panel.querySelector('input[type=checkbox]')?.focus({ preventScroll: true });
          if (done && view === 1) complete('call');
        };
      }
      return (index, task) => {
        if (task === 'call') day = 14;
        view = index ?? 0;
        open = true;
        render();
        if (view === 1 && day === 14 && done) complete('call');
      };
    }
  },

  'interview-board-mac': {
    name: '菜鱼面试小助手',
    recap: '两层筛选找到了待反馈的二面；改期后保留了原轮次，又单独约出了三面。',
    hint: '选公司，再叠加状态。可以改期，也可以保留原记录另约下一轮。',
    controls: ['全部公司', '极目科技', '橙果科技'],
    mount(panel, complete) {
      const employers = ['全部公司', '极目科技', '橙果科技'];
      const rows = [
        { company: 1, round: 1, day: '2026-11-09', status: '已通过' },
        { company: 2, round: 1, day: '2026-11-10', status: '待反馈' },
        { company: 1, round: 2, day: '2026-11-11', status: '待反馈' },
      ];
      let company = 0;
      let status = '';
      let message = '';
      const floats = floatState([
        { id: 'today', title: '今日面试', body: '<b>16:00</b><span>极目科技 · 第 2 轮</span><span>待反馈</span>' },
        { id: 'follow', title: '待跟进', body: '<div class="fc-row"><span class="grow">橙果科技</span><span class="apricot">建议 12/18</span></div>' +
          '<div class="fc-row"><span class="grow">极目科技</span><span>12/20</span></div>' },
      ]);
      const pillClass = value => value === '已通过' ? 'pass' : value === '待反馈' ? 'wait' : value === '已挂' ? 'drop' : 'todo';
      const label = value => employers[value] || '全部公司';

      function draw() {
        const result = rows.filter(row => (!company || company === row.company) && (!status || status === row.status));
        const body = result.length
          ? result.sort((a, b) => a.day.localeCompare(b.day)).map(row => {
              const next = rows.some(other => other.company === row.company && other.round > row.round);
              return `<div class="mock-row">
                <span class="date">${row.day.slice(5)}</span>
                <span class="co">${row.round > 1 ? '<span class="arrow">↳</span>' : ''}<b>${label(row.company)}</b>
                  <small>第 ${row.round} 轮${row.round > 1 ? ` · 由第 ${row.round - 1} 轮推进` : ''}</small></span>
                <span class="pill ${pillClass(row.status)}">${row.status}</span>
                <div class="mock-actions" style="grid-column:1/-1;margin-top:0">
                  <button class="act" data-reschedule="${row.company}-${row.round}">改期</button>
                  ${next ? '' : `<button class="act" data-next="${row.company}-${row.round}">约下一轮</button>`}
                </div>
              </div>`;
            }).join('')
          : '<div class="mock-note">没有符合条件的面试。</div>';

        panel.innerHTML = `<div class="mock"><div class="mock-app">
          <div class="mock-rail">
            <button aria-pressed="true" aria-label="看板">▦</button>
            <button aria-label="待办">☑</button>
            <button aria-label="设置">⚙</button>
          </div>
          <div class="mock-main">
            <div class="mock-main-head"><b>面试看板</b><span class="grow"></span>
              <span>${label(company)} · ${result.length} 场</span></div>
            <div class="mock-main-body">
              <div class="mock-actions" style="margin-top:0">
                <select aria-label="面试状态" style="padding:4px 7px;border-radius:6px;background:#0f1a2e;color:#eaf2ff;border:1px solid #ffffff1f;font:inherit">
                  <option value="">全部状态</option><option>待反馈</option><option>已通过</option><option>待进行</option>
                </select>
              </div>
              ${message ? `<div class="mock-note mint">${tEsc(message)}</div>` : ''}
              <div class="mock-board">${body}</div>
            </div>
          </div>
        </div></div>`;
        floats.render(panel);
        const filter = panel.querySelector('select');
        filter.value = status;
        filter.onchange = () => {
          status = filter.value; message = ''; draw(); panel.querySelector('select').focus({ preventScroll: true });
          if (company === 1 && status === '待反馈') complete('filter');
        };
        panel.querySelectorAll('[data-reschedule]').forEach(button => {
          button.onclick = () => {
            const [co, round] = button.dataset.reschedule.split('-').map(Number);
            const row = rows.find(item => item.company === co && item.round === round);
            const input = document.createElement('input');
            input.type = 'date'; input.value = row.day;
            input.style.cssText = 'padding:4px 7px;border-radius:6px;background:#0f1a2e;color:#eaf2ff;border:1px solid #ffffff1f;font:inherit';
            button.replaceWith(input);
            const confirm = document.createElement('button');
            confirm.className = 'act'; confirm.textContent = '保存';
            input.after(confirm);
            confirm.onclick = () => {
              const orderError = rows.some(other => other.company === row.company &&
                ((other.round < row.round && other.day > input.value) || (other.round > row.round && other.day < input.value)));
              if (orderError) { message = '请选择符合轮次顺序的日期'; draw(); return; }
              const changed = row.day !== input.value;
              row.day = input.value;
              message = changed ? `第 ${row.round} 轮已改到 ${row.day}` : '日期未修改';
              draw();
              if (changed && row.company === 1 && row.round === 2) complete('reschedule');
            };
          };
        });
        panel.querySelectorAll('[data-next]').forEach(button => {
          button.onclick = () => {
            const [co, round] = button.dataset.next.split('-').map(Number);
            const row = rows.find(item => item.company === co && item.round === round);
            const upcoming = new Date(row.day + 'T12:00:00Z');
            upcoming.setUTCDate(upcoming.getUTCDate() + 2);
            const form = document.createElement('div');
            form.className = 'mock-actions';
            form.innerHTML = `<span class="dim" style="font-size:11px">第 ${row.round + 1} 轮</span>
              <input type="date" value="${upcoming.toISOString().slice(0, 10)}" min="${row.day}"
                style="padding:4px 7px;border-radius:6px;background:#0f1a2e;color:#eaf2ff;border:1px solid #ffffff1f;font:inherit">
              <button class="act" type="button">确认排期</button>`;
            button.replaceWith(form);
            const [input, confirm] = [form.querySelector('input'), form.querySelector('button')];
            confirm.onclick = () => {
              rows.push({ company: row.company, round: row.round + 1, day: input.value, status: '待进行' });
              status = '';
              message = `第 ${row.round + 1} 轮已排到 ${input.value}，原记录保留`;
              draw();
              if (row.company === 1 && row.round === 2) complete('next-round');
            };
          };
        });
      }
      return (index, task) => {
        if (task === 'reschedule' || task === 'next-round') status = '待反馈';
        company = index ?? 0;
        message = '';
        draw();
        if (company === 1 && status === '待反馈') complete('filter');
      };
    }
  },

  'photo-index': {
    name: '菜鱼照片小助手',
    recap: '把重复的人物归到一组，查看两种实况封装的差别，又用照片里的文字找到了票根。',
    hint: '按人物整理相册，或检查跨平台实况。只用预设图像，不加载模型、不读文件。',
    controls: ['人物', '实况', '文字搜索', '任务'],
    mount(panel, complete) {
      const groups = [
        { name: '林女士', count: 8, ids: [0, 1, 2] },
        { name: '陈先生', count: 6, ids: [3, 4] },
        { name: '待确认', count: 3, ids: [5] },
      ];
      const selected = new Set();
      const history = [];
      const samples = ['山野咖啡 · 12 月 3 日', '山野书店 · 11 月 21 日', '北站车票 · 10 月 7 日'];
      let format = 0;
      let query = '';
      let job = '未开始';
      let completed = 0;
      let view = 0;
      let setView = null;
      const floats = floatState([
        { id: 'task', title: '任务进度', body: '<b>' + completed + ' / 17</b><span>相册扫描 · ' + job + '</span>' +
          '<div class="fc-row"><span class="track"><span class="fill" style="width:' + Math.round(completed / 17 * 100) + '%"></span></span></div>' },
        { id: 'storage', title: '存储占用', body: '<b>12.4 GB</b><span>照片 9.8 GB · 视频 2.6 GB</span><span>可清理 1.2 GB</span>' },
      ]);

      function shell(body, active) {
        return `<div class="mock"><div class="mock-app">
          <div class="mock-rail">
            <button data-view="0" aria-pressed="${active === 0}" aria-label="人物">☺</button>
            <button data-view="1" aria-pressed="${active === 1}" aria-label="实况">▤</button>
            <button data-view="2" aria-pressed="${active === 2}" aria-label="文字搜索">⌕</button>
            <button data-view="3" aria-pressed="${active === 3}" aria-label="任务">☷</button>
          </div>
          <div class="mock-main">
            <div class="mock-main-head"><b>${['人物', '实况', '文字搜索', '任务'][active]}</b><span class="grow"></span>
              <span>17 张照片 · 示例</span></div>
            <div class="mock-main-body">${body}</div>
          </div>
        </div></div>`;
      }
      const paintShell = (body, active) => {
        panel.innerHTML = shell(body, active);
        floats.render(panel);
        panel.querySelectorAll('[data-view]').forEach(button => {
          button.onclick = () => setView(Number(button.dataset.view));
        });
      };
      function people(message) {
        const body = `<div class="mock-people">${groups.map((group, index) => `
          <div class="mock-person" aria-pressed="${selected.has(index)}">
            <div class="mock-faces">${group.ids.map(id => face(id)).join('')}</div>
            <div class="row"><b class="grow">${tEsc(group.name)}</b><span class="dim">${group.count} 张</span></div>
            <div class="mock-actions" style="margin-top:6px">
              <button class="act" data-select="${index}">${selected.has(index) ? '已选' : '选择'}</button>
              <button class="act" data-rename="${index}">改名</button>
            </div>
          </div>`).join('')}</div>
          <div class="mock-actions"><button class="act" data-merge ${selected.size < 2 ? 'disabled' : ''}>合并人物</button>
            ${history.length ? '<button class="act" data-undo>撤销合并</button>' : ''}</div>
          ${message ? `<div class="mock-note mint">${tEsc(message)}</div>` : ''}`;
        paintShell(body, 0);
        panel.querySelectorAll('[data-select]').forEach(button => {
          button.onclick = () => {
            const index = Number(button.dataset.select);
            if (selected.has(index)) selected.delete(index); else selected.add(index);
            people('');
          };
        });
        panel.querySelectorAll('[data-rename]').forEach(button => {
          button.onclick = () => {
            const index = Number(button.dataset.rename);
            const group = groups[index];
            const next = prompt('人物名称', group.name);
            if (next && next.trim()) { group.name = next.trim().slice(0, 12); people(`已保存：${group.name}`); }
          };
        });
        const merge = panel.querySelector('[data-merge]');
        if (merge) merge.onclick = () => {
          const [target, ...others] = selected;
          const matches = groups[target].ids.includes(0) && groups[target].ids.length === 3 &&
            others.length === 1 && groups[others[0]].ids.length === 1 && groups[others[0]].ids[0] === 5;
          history.push(groups.map(group => ({ ...group, ids: [...group.ids] })));
          for (const index of others) {
            groups[target].count += groups[index].count;
            groups[target].ids.push(...groups[index].ids);
            groups.splice(index, 1);
          }
          selected.clear();
          people(`已合并到${groups[target].name} · ${groups[target].count} 张`);
          if (matches) complete('merge');
        };
        const undo = panel.querySelector('[data-undo]');
        if (undo) undo.onclick = () => { groups.splice(0, groups.length, ...history.pop()); selected.clear(); people('已撤销上一次合并'); };
      }
      function live() {
        const body = `<figure style="margin:0;position:relative;border-radius:10px;overflow:hidden">
          <div style="height:132px;background:linear-gradient(160deg,#123857,#2f6f8f)"></div>
          <div style="position:absolute;left:8px;bottom:8px;padding:2px 7px;border-radius:5px;background:#0a1428cc;font-size:10px" class="mint">
            ${format ? 'Android Motion Photo' : 'Apple Live Photo'}</div>
        </figure>
        <div class="mock-note">${format ? '山湖.jpg · 内嵌视频' : '山湖.jpg ＋ 山湖.mov'}</div>
        <div class="mock-actions">
          <button class="act" data-convert>模拟转为 ${format ? 'Apple Live Photo' : 'Android Motion Photo'}</button>
        </div>`;
        paintShell(body, 1);
        panel.querySelector('[data-convert]').onclick = () => {
          format = 1 - format; live(); if (format) complete('convert');
        };
      }
      function search() {
        const hits = samples.filter(sample => query.trim().split(/\s+/).every(word => sample.includes(word)));
        const body = `<input type="search" aria-label="照片文字" placeholder="试试：山野 咖啡"
          style="width:100%;padding:6px 8px;border-radius:7px;border:1px solid #ffffff1f;background:#0f1a2e;color:#eaf2ff;font:inherit">
          <div class="mock-snips">${hits.map((sample, index) => `<div class="mock-snip">
            <span class="thumb" style="background:linear-gradient(160deg,${TILES[index][0]},${TILES[index][1]})"></span>
            <span class="txt">${tEsc(sample).replace('山野', '<mark>山野</mark>').replace('咖啡', '<mark>咖啡</mark>')}</span>
          </div>`).join('') || '<div class="mock-note">没有匹配的文字</div>'}</div>`;
        paintShell(body, 2);
        const input = panel.querySelector('input');
        input.value = query;
        input.oninput = () => {
          query = input.value; search();
          const next = panel.querySelector('input');
          next.focus({ preventScroll: true });
          next.setSelectionRange(next.value.length, next.value.length);
          if (hits.length === 1 && hits[0].startsWith('山野咖啡')) complete('ocr');
        };
      }
      function tasks() {
        const body = `<div class="mock-task"><span>相册扫描 · ${job}</span>
            <span class="track"><span class="fill" style="display:block;width:${Math.round(completed / 17 * 100)}%"></span></span>
            <span class="dim">${completed} / 17</span></div>
          <div class="mock-actions">
            <button class="act" data-toggle>${job === '扫描中' ? '暂停' : job === '已暂停' ? '继续' : '开始扫描'}</button>
            <button class="act" data-advance ${job === '扫描中' ? '' : 'disabled'}>处理下一批</button>
            <button class="act" data-stop>停止</button>
          </div>`;
        paintShell(body, 3);
        panel.querySelector('[data-toggle]').onclick = () => {
          if (completed === 17) completed = 0;
          job = job === '扫描中' ? '已暂停' : '扫描中'; tasks();
        };
        panel.querySelector('[data-advance]').onclick = () => {
          completed = Math.min(17, completed + 6);
          if (completed === 17) job = '已完成';
          tasks();
        };
        panel.querySelector('[data-stop]').onclick = () => { completed = 0; job = '已停止'; tasks(); };
      }
      setView = index => {
        view = index;
        [people, live, search, tasks][view]();
        panel.querySelectorAll('[data-view]').forEach(button => {
          button.setAttribute('aria-pressed', String(Number(button.dataset.view) === view));
        });
      };
      return index => setView(index ?? 0);
    }
  }
};

const trialDialog = document.getElementById('tryout');
const trialRoutes = {
  'caiyu-mac': [
    ['level', 0, '养出第一条进阶鱼', '点击鱼塘下方任意按键累计 5 次，把小鱼升到 Lv. 2。'],
    ['paste', 1, '找回集合消息', '在剪贴板搜「湖边」，把集合消息复制回草稿。'],
    ['widget', 3, '把进度留在桌面', '打开「目标」组件，看刚才的敲击进度怎样同步到桌面。'],
  ],
  calendar_helper: [
    ['birthday', 2, '找到小满的生日', '从月历选中 12 月 14 日，看看桌面卡如何显示生日。'],
    ['call', 0, '完成一件生日待办', '勾选「给小满打电话」，再到菜单栏看看同一天。'],
  ],
  'interview-board-mac': [
    ['filter', 1, '找出待反馈的二面', '在极目科技里筛选「待反馈」，留下唯一一场二面。'],
    ['reschedule', 1, '调整二面日期', '为二面选择另一个不早于一面的日期，再点「改期」。'],
    ['next-round', 1, '保留记录，再约一轮', '从二面点「约下一轮」，查看保留的二面和新增的三面。'],
  ],
  'photo-index': [
    ['merge', 0, '把同一个人的照片归到一起', '先选「林女士」，再选「待确认」，核对目标后点「合并人物」。'],
    ['convert', 1, '为安卓准备一张实况', '模拟转为 Android Motion Photo，观察文件如何从两个变成一个。'],
    ['ocr', 2, '只找那张咖啡票根', '搜索「山野 咖啡」，把结果缩小到那张咖啡票根。'],
  ],
};

function showTrial(repo, guided = false) {
  const trial = projectTrials[repo];
  const missions = trialRoutes[repo];
  const stage = trialDialog.querySelector('.try-stage');
  trialDialog.querySelector('h2').textContent = trial.name;
  stage.dataset.repo = repo;
  stage.dataset.guided = String(guided);
  stage.innerHTML = `<div class="trial-mode" role="group" aria-label="体验方式"><button type="button" data-guide>任务引导</button><button type="button" data-free>自由探索</button></div>
    <div class="trial-mission" hidden><small></small><h3 tabindex="-1"></h3><p></p><button type="button" data-locate>定位任务面板</button></div>
    <p class="trial-hint">${trial.hint}</p>
    <div class="try-controls" role="group" aria-label="产品面板">${trial.controls.map(label => `<button type="button">${label}</button>`).join('')}</div><div class="try-screen"></div>
    <div class="trial-mission-actions" hidden><span role="status"></span><button type="button" data-advance></button></div>`;
  const completed = new Set();
  let step = 0;
  const mission = stage.querySelector('.trial-mission');
  const missionTitle = mission.querySelector('h3');
  const footer = stage.querySelector('.trial-mission-actions');
  const status = footer.querySelector('[role=status]');
  const advance = stage.querySelector('[data-advance]');
  const locate = stage.querySelector('[data-locate]');
  const guideButton = stage.querySelector('[data-guide]');
  const freeButton = stage.querySelector('[data-free]');
  const hint = stage.querySelector('.trial-hint');
  const buttons = stage.querySelectorAll('.try-controls button');
  const panel = stage.querySelector('.try-screen');
  const update = trial.mount(panel, key => {
    if (completed.has(key)) return;
    completed.add(key);
    renderMission();
  }, guided);
  function renderMission() {
    stage.dataset.guided = String(guided);
    guideButton.setAttribute('aria-pressed', String(guided));
    freeButton.setAttribute('aria-pressed', String(!guided));
    mission.hidden = !guided;
    hint.hidden = guided;
    const current = missions[step];
    footer.hidden = !guided || !current;
    if (!guided) return;
    const done = !current || completed.has(current[0]);
    mission.querySelector('small').textContent = current ? `任务 ${step + 1} / ${missions.length}` : '体验完成';
    missionTitle.textContent = current?.[2] || '你已经走完这段演示';
    mission.querySelector('p').textContent = current?.[3] || trial.recap;
    const message = done && current ? '✓ 本步已完成' : '';
    if (status.textContent !== message) status.textContent = message;
    advance.disabled = !done;
    advance.textContent = step + 1 === missions.length ? '完成体验' : '下一步';
    locate.hidden = !current;
  }
  function select(index, task) {
    update(index, task);
    buttons.forEach((button, position) => {
      button.setAttribute('aria-pressed', String(position === (index ?? 0)));
    });
  }
  function locateMission() {
    const index = missions[step]?.[1];
    if (index !== undefined) {
      select(index, missions[step][0]);
      buttons[index].focus();
    }
  }
  guideButton.onclick = () => { guided = true; renderMission(); locateMission(); };
  freeButton.onclick = () => { guided = false; renderMission(); };
  locate.onclick = locateMission;
  advance.onclick = () => {
    step++;
    renderMission();
    if (step < missions.length) select(missions[step][1], missions[step][0]);
    missionTitle.focus();
  };
  buttons.forEach((button, index) => button.addEventListener('click', () => select(index)));
  renderMission();
  select(guided ? missions[0][1] : null);
}
trialDialog.querySelector('[data-dismiss]').onclick = () => trialDialog.close();
trialDialog.querySelector('[data-reset]').onclick = () => {
  const state = trialDialog.querySelector('.try-stage').dataset;
  showTrial(state.repo, state.guided === 'true');
  trialDialog.scrollTop = 0;
};
trialDialog.addEventListener('close', () => {
  if (!trialDialog.open) trialDialog.querySelector('.try-stage').replaceChildren();
});
const projectTrials = {
  'caiyu-mac': {
    name: '菜鱼 Mac 小助手',
    hint: '在四个面板间切换。只使用示例数据，不读取键盘、系统剪贴板或传感器。',
    controls: ['鱼塘', '剪贴板', '资源', '桌面'],
    mount(panel) {
      const taps = [0, 0, 0, 0, 0, 0];
      const entries = ['https://cykx-ok.github.io/', '周六 08:30 · 湖边集合', '照片备份：先检查实况片段'];
      const widgets = new Set(['时钟', '鱼塘', '资源']);
      let goal = 10;
      let pinned = '';
      let query = '';
      let load = 0;
      const total = () => taps.reduce((sum, count) => sum + count, 0);
      function pond() {
        panel.innerHTML = `<div class="trial-pond"><img src="assets/pond.svg" alt="鱼塘里的菜鱼"></div>
          <div class="pond-score"><b></b><span></span><select aria-label="今日目标"><option value="10">目标 10 次</option><option value="20">目标 20 次</option></select></div>
          <progress aria-label="今日敲击进度"></progress><div class="tap-keys"></div><small>点下方按键查看热力变化，每 5 次升一级。</small>`;
        const fish = panel.querySelector('img');
        const select = panel.querySelector('select');
        select.value = goal;
        select.onchange = () => { goal = Number(select.value); refresh(); };
        function refresh() {
          const hits = total();
          panel.querySelector('b').textContent = 'Lv. ' + (1 + Math.floor(hits / 5));
          panel.querySelector('span').textContent = hits + ' 次' + (hits >= goal ? ' · 已达标' : '');
          const progress = panel.querySelector('progress');
          progress.max = goal;
          progress.value = Math.min(hits, goal);
          fish.style.scale = Math.min(1.15, .78 + Math.floor(hits / 5) * .09);
        }
        for (const [position, key] of Array.from('ASDFJK').entries()) {
          const button = document.createElement('button');
          function paint() {
            button.textContent = key + ' · ' + taps[position];
            button.style.backgroundColor = `rgb(63 195 163 / ${Math.min(.55, .08 * taps[position])})`;
          }
          button.onclick = () => {
            taps[position]++; paint(); refresh();
            if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
              fish.getAnimations().filter(animation => animation.id === 'tap').forEach(animation => animation.cancel());
              fish.animate([{translate:'0 0'}, {translate:`${(position - 2.5) * 7}px -11px`}, {translate:'0 0'}], {duration:360, id:'tap'});
            }
          };
          paint(); panel.querySelector('.tap-keys').append(button);
        }
        refresh();
      }
      function clipboard() {
        panel.innerHTML = `<input type="search" aria-label="搜索示例剪贴板" placeholder="搜链接、时间或照片"><div class="clip-list"></div><output></output>`;
        const search = panel.querySelector('input');
        search.value = query;
        function filter() {
          query = search.value;
          const rows = entries.filter(value => value.toLowerCase().includes(query.trim().toLowerCase()));
          rows.sort((first, second) => Number(second === pinned) - Number(first === pinned));
          const list = panel.querySelector('.clip-list');
          list.replaceChildren();
          panel.querySelector('output').textContent = rows.length + ' 条匹配';
          for (const entry of rows) {
            const row = document.createElement('div');
            row.className = 'trial-row';
            row.innerHTML = `<span>${entry}</span><button>${entry === pinned ? '取消置顶' : '置顶'}</button><button>模拟复制</button>`;
            row.firstElementChild.nextElementSibling.onclick = () => { pinned = pinned === entry ? '' : entry; filter(); };
            row.lastElementChild.onclick = () => { panel.querySelector('output').textContent = '模拟粘贴：' + entry; };
            list.append(row);
          }
        }
        search.oninput = filter;
        search.onkeydown = event => { if (event.key === 'Enter') panel.querySelector('.trial-row button:last-child')?.click(); };
        filter();
      }
      function resources() {
        const values = load ? [84, 76, 41, 68] : [19, 55, 41, 68];
        panel.innerHTML = `<div class="trial-bar"><b>${load ? '导出影片' : '日常浏览'}</b><button>切换负载</button></div>` +
          ['CPU', '内存', '磁盘', '电池'].map((label, index) => `<label class="trial-row">${label}<progress max="100" value="${values[index]}"></progress>${values[index]}%</label>`).join('') +
          `<small>CPU 温度 ${load ? 75 : 46} °C　·　键盘温度 —</small>`;
        panel.querySelector('button').onclick = () => { load = 1 - load; resources(); };
      }
      function desktop() {
        const cards = {时钟:'16:20', 鱼塘:`Lv. ${1 + Math.floor(total() / 5)}`, 资源:`CPU ${load ? 84 : 19}%`, 目标:`${total()} / ${goal}`};
        panel.innerHTML = '<div class="sample-desktop"></div><div class="widget-choices"></div>';
        const choices = panel.querySelector('.widget-choices');
        function display() {
          panel.querySelector('.sample-desktop').innerHTML = Array.from(widgets, name => `<span>${name}<b>${cards[name]}</b></span>`).join('') || '桌面已清空';
        }
        for (const name of Object.keys(cards)) {
          const button = document.createElement('button');
          button.textContent = name;
          button.setAttribute('aria-pressed', widgets.has(name));
          button.onclick = () => {
            if (widgets.has(name)) widgets.delete(name); else widgets.add(name);
            button.setAttribute('aria-pressed', widgets.has(name)); display();
          };
          choices.append(button);
        }
        display();
      }
      return index => [pond, clipboard, resources, desktop][index ?? 0]();
    }
  },
  calendar_helper: {
    name: '菜鱼日历小助手',
    hint: '试着在菜单栏和桌面之间切换，选一天，看看谁要过生日。',
    controls: ['桌面卡', '菜单栏', '月历'],
    mount(panel) {
      let day = 14;
      let done = false;
      let open = true;
      let view = 0;
      function render() {
        const distance = 14 - day;
        const birthday = distance === 0 ? '今天生日' : distance > 0 ? `还有 ${distance} 天` : `已过 ${-distance} 天`;
        const summary = `<div class="trial-date"><div>星期${'日一二三四五六'[new Date(2026, 11, day).getDay()]}<strong>${day}</strong></div>
          <div>小满 · 12 月 14 日<b>${birthday}</b>在一起 <b>第 ${2543 + day} 天</b></div></div>`;
        panel.innerHTML = `<div class="trial-bar"><b>2026 年 12 月</b><button data-menu aria-expanded="${view === 1 && open}">▣ ${day} 日　16:20</button></div>`;
        if (view === 2) {
          panel.insertAdjacentHTML('beforeend', `<div class="trial-month">${Array.from('一二三四五六日', name => `<span>${name}</span>`).join('')}<span></span>${Array.from({length:31}, (_, index) => `<button aria-pressed="${day === index + 1}" data-day="${index + 1}">${index + 1}${index === 13 ? '·' : ''}</button>`).join('')}</div>`);
        }
        if (view !== 1 || open) {
          panel.insertAdjacentHTML('beforeend', summary + (day === 14 ? `<label class="trial-row"><input type="checkbox" ${done ? 'checked' : ''}>给小满打电话　${done ? '已完成' : '待办'}</label>` : '') +
            `<div class="trial-bar"><button data-step="-1" ${day === 1 ? 'disabled' : ''}>前一天</button><button data-day="14">回到生日</button><button data-step="1" ${day === 31 ? 'disabled' : ''}>后一天</button></div>`);
        }
        panel.querySelector('[data-menu]').onclick = () => {
          if (view !== 1) panel.parentElement.querySelectorAll('.try-controls button')[1].click();
          else { open = !open; render(); }
        };
        panel.querySelectorAll('[data-step],[data-day]').forEach(button => {
          button.onclick = () => { day = Number(button.dataset.day) || day + Number(button.dataset.step); render(); };
        });
        const check = panel.querySelector('input');
        if (check) check.onchange = () => { done = check.checked; render(); };
      }
      return index => { view = index ?? 0; open = true; render(); };
    }
  },
  'interview-board-mac': {
    name: '菜鱼面试小助手',
    hint: '选公司，再叠加状态。可以修改时间，也可以保留原记录，另约下一轮。',
    controls: ['全部公司', '极目科技', '橙果科技'],
    mount(panel) {
      const employers = this.controls;
      const rows = [
        {company:1, round:1, day:'2026-11-09', status:'已通过'},
        {company:2, round:1, day:'2026-11-10', status:'待反馈'},
        {company:1, round:2, day:'2026-11-11', status:'待反馈'}
      ];
      let company = 0;
      let status = '';
      function draw() {
        const result = rows.filter(row => (!company || company === row.company) && (!status || status === row.status));
        panel.innerHTML = `<div class="trial-bar"><select aria-label="面试状态"><option value="">全部状态</option><option>待反馈</option><option>已通过</option><option>待进行</option></select><span>${employers[company]} · ${result.length} 场</span></div>`;
        const filter = panel.querySelector('select');
        filter.value = status;
        filter.onchange = () => { status = filter.value; draw(); };
        if (!result.length) panel.insertAdjacentHTML('beforeend','<p>没有符合条件的面试。切回全部状态试试。</p>');
        for (const row of result.sort((first, second) => first.day.localeCompare(second.day))) {
          const record = document.createElement('div');
          record.className = 'round-record';
          const next = rows.some(other => other.company === row.company && other.round > row.round);
          record.innerHTML = `<div class="trial-bar"><b>${row.round > 1 ? '↳ ' : ''}${employers[row.company]}　${row.round > 1 ? `第 ${row.round-1} 轮 → ` : ''}第 ${row.round} 轮</b>${row.status}</div>
            <div class="trial-row"><input type="date" aria-label="面试日期" value="${row.day}"><button>改期</button>${next ? '' : '<button>约下一轮</button>'}</div>`;
          const date = record.querySelector('input');
          record.querySelector('button').onclick = () => {
            const orderError = rows.some(other => other.company === row.company &&
              ((other.round < row.round && other.day > date.value) || (other.round > row.round && other.day < date.value)));
            date.setCustomValidity(!date.value || orderError ? '请选择符合轮次顺序的日期' : '');
            if (!date.reportValidity()) return;
            row.day = date.value; draw();
          };
          if (!next) record.querySelector('button:last-child').onclick = () => {
            const upcoming = new Date(row.day + 'T12:00:00Z');
            upcoming.setUTCDate(upcoming.getUTCDate() + 2);
            rows.push({company:row.company, round:row.round + 1, day:upcoming.toISOString().slice(0,10), status:'待进行'});
            status = ''; draw();
          };
          panel.append(record);
        }
      }
      return index => { company = index ?? 0; draw(); };
    }
  },
  'photo-index': {
    name: '菜鱼照片小助手',
    hint: '按人物整理相册，或检查跨平台实况。只用预设图像，不加载模型、不读文件。',
    controls: ['人物', '实况', '文字搜索', '任务'],
    mount(panel) {
      const portraits = [
        ['A9D5C6','382D39','F1B49A','293943'],['D6C5F3','4D3343','D99C82','33475D'],
        ['F2D3A7','594034','E6B99B','394A42'],['B5D5EC','493E45','C99172','283B53'],
        ['EBC4B6','56383E','E0AD90','424C68'],['C9DCA6','443532','D7A586','3B5044']
      ];
      const face = ([bg,hair,skin,shirt],index) => `<svg viewBox="0 0 96 96" role="img" aria-label="样例人物照片 ${index + 1}">
        <rect width="96" height="96" rx="12" fill="#${bg}"/><circle cx="48" cy="48" r="38" fill="#ffffff" opacity=".18"/>
        <path d="M19 96q3-26 29-27 27 1 30 27" fill="#${shirt}"/><path d="M29 43q-4-25 19-25 24 0 20 27l-7-8-2-9q-15 13-29 9Z" fill="#${hair}"/>
        <ellipse cx="48" cy="47" rx="18" ry="22" fill="#${skin}"/><path d="M39 46h3m12 0h3" stroke="#413942" stroke-width="2" stroke-linecap="round"/><path d="M43 57q5 4 10 0" fill="none" stroke="#995b58" stroke-width="2" stroke-linecap="round"/></svg>`;
      const groups = [
        {name:'林女士',count:8,ids:[0,1,2]},
        {name:'陈先生',count:6,ids:[3,4]},
        {name:'待确认',count:3,ids:[5]}
      ];
      const selected = new Set();
      let format = 0;
      let query = '';
      let job = '未开始';
      let completed = 0;
      function people(message = '') {
        panel.innerHTML = `<div class="trial-bar"><b>17 张照片 · ${groups.length} 组人物</b><button data-scan>扫描样例</button></div>
          <div class="face-groups"></div><div class="trial-row"><output></output><button class="face-merge">合并人物</button></div>`;
        const output = panel.querySelector('output');
        const merge = panel.querySelector('.face-merge');
        function feedback() {
          merge.disabled = selected.size < 2;
          output.textContent = selected.size ? `选中 ${selected.size} 组 · 合并到先选的人物` : '选中两组人物即可合并';
        }
        feedback();
        if (message) output.textContent = message;
        panel.querySelector('[data-scan]').onclick = () => { output.textContent = `示例扫描完成：17 张照片，当前 ${groups.length} 组`; };
        for (const group of groups) {
          const card = document.createElement('article');
          card.className = 'face-group';
          card.innerHTML = `<div class="trial-row"><input aria-label="人物名称" maxlength="12" readonly><button class="face-rename">改名</button></div>
            <div class="face-tiles">${group.ids.map(id => face(portraits[id],id)).join('')}</div>
            <div class="trial-bar"><span>${group.count} 张</span><button class="face-group-select" aria-pressed="${selected.has(group)}">${selected.has(group) ? '已选' : '选择人物'}</button></div>`;
          const input = card.querySelector('input');
          const rename = card.querySelector('.face-rename');
          input.value = group.name;
          rename.onclick = () => {
            if (input.readOnly) {
              input.readOnly = false; input.select(); rename.textContent = '保存';
            } else {
              group.name = input.value.trim() || group.name;
              input.value = group.name; input.readOnly = true; rename.textContent = '改名';
              output.textContent = `已保存：${group.name}`;
            }
          };
          input.onkeydown = event => { if (event.key === 'Enter' && !event.isComposing) rename.click(); };
          const choose = card.querySelector('.face-group-select');
          choose.onclick = () => {
            if (selected.has(group)) selected.delete(group); else selected.add(group);
            choose.setAttribute('aria-pressed', selected.has(group));
            choose.textContent = selected.has(group) ? '已选' : '选择人物'; feedback();
          };
          panel.querySelector('.face-groups').append(card);
        }
        merge.onclick = () => {
          const [target, ...others] = selected;
          for (const other of others) {
            target.count += other.count;
            target.ids.push(...other.ids);
            groups.splice(groups.indexOf(other), 1);
          }
          selected.clear(); people(`已合并到${target.name} · ${target.count} 张`);
        };
      }
      function live() {
        panel.innerHTML = `<div class="trial-photo"><b>${format ? 'Motion Photo' : 'Live Photo'}</b></div>
          <div class="trial-files">${format ? '山湖.jpg · 内嵌视频' : '山湖.jpg ＋ 山湖.mov'}</div>
          <button>模拟转为 ${format ? 'Apple Live Photo' : 'Android Motion Photo'}</button>`;
        panel.querySelector('button').onclick = () => { format = 1 - format; live(); };
      }
      function search() {
        const samples = ['山野咖啡 · 12 月 3 日', '山野书店 · 11 月 21 日', '北站车票 · 10 月 7 日'];
        panel.innerHTML = '<input type="search" aria-label="照片文字" placeholder="试试：山野 咖啡"><output></output>';
        const input = panel.querySelector('input');
        input.value = query;
        input.oninput = () => {
          query = input.value;
          const matches = samples.filter(sample => query.trim().split(/\s+/).every(word => sample.includes(word)));
          panel.querySelector('output').textContent = matches.join('\n') || '没有匹配的文字';
        };
        input.oninput();
      }
      function tasks() {
        panel.innerHTML = `<div class="trial-bar">相册扫描 · ${job}<span>${completed} / 17</span></div><progress max="17" value="${completed}"></progress>
          <div class="trial-row"><button>${job === '扫描中' ? '暂停' : job === '已暂停' ? '继续' : '开始扫描'}</button><button ${job === '扫描中' ? '' : 'disabled'}>处理下一批</button><button>停止</button></div>`;
        const [toggle, advance, stop] = panel.querySelectorAll('button');
        toggle.onclick = () => { if (completed === 17) completed = 0; job = job === '扫描中' ? '已暂停' : '扫描中'; tasks(); };
        advance.onclick = () => { completed = Math.min(17, completed + 6); if (completed === 17) job = '已完成'; tasks(); };
        stop.onclick = () => { completed = 0; job = '已停止'; tasks(); };
      }
      return index => [people, live, search, tasks][index ?? 0]();
    }
  }
};

const trialDialog = document.getElementById('tryout');
function showTrial(repo) {
  const trial = projectTrials[repo];
  const stage = trialDialog.querySelector('.try-stage');
  trialDialog.querySelector('h2').textContent = trial.name;
  stage.dataset.repo = repo;
  stage.innerHTML = `<p>${trial.hint}</p>
    <div class="try-controls">${trial.controls.map(label => `<button>${label}</button>`).join('')}</div>`;
  stage.insertAdjacentHTML('beforeend', '<div class="try-screen"></div>');
  const update = trial.mount(stage.querySelector('.try-screen'));
  const buttons = stage.querySelectorAll('.try-controls button');
  function select(index) {
    update(index);
    buttons.forEach((button, position) => {
      button.setAttribute('aria-pressed', position === (index ?? trial.initial ?? 0));
    });
  }
  buttons.forEach((button, index) => button.addEventListener('click', () => select(index)));
  select(null);
}
trialDialog.querySelector('[data-dismiss]').onclick = () => trialDialog.close();
trialDialog.querySelector('[data-reset]').onclick = () => showTrial(trialDialog.querySelector('.try-stage').dataset.repo);
trialDialog.addEventListener('close', () => {
  if (!trialDialog.open) trialDialog.querySelector('.try-stage').replaceChildren();
});

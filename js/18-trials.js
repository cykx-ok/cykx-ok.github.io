const projectTrials = {
  'caiyu-mac': {
    name: '菜鱼 Mac 小助手',
    recap: '五次敲击养出一条进阶鱼，找回的集合消息进了草稿，同一份敲击进度也留在桌面。',
    hint: '试试鱼塘里的菜单栏入口和四个面板。只用示例数据，不读取键盘、系统剪贴板或传感器。',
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
      const total = () => taps.reduce((sum, count) => sum + count, 0);
      function pond() {
        panel.innerHTML = `<details class="trial-mac-menu"><summary><span>macOS 菜单栏 · 模拟</span><span class="trial-mac-icon"><img src="favicon.svg" width="18" height="18" alt="">菜鱼 ▾</span></summary><div class="trial-mac-popover"><b></b><span></span></div></details>
          <div class="trial-pond"><img src="assets/pond.svg" alt="鱼塘里的菜鱼"></div>
          <div class="pond-score"><b></b><span></span><select aria-label="今日目标"><option value="10">目标 10 次</option><option value="20">目标 20 次</option></select></div>
          <progress aria-label="今日敲击进度"></progress><div class="tap-keys"></div><small>点下方按键查看热力变化，每 5 次升一级。</small>`;
        const fish = panel.querySelector('.trial-pond img');
        const score = panel.querySelector('.pond-score');
        const menu = panel.querySelector('.trial-mac-popover');
        const select = panel.querySelector('select');
        select.value = goal;
        select.onchange = () => { goal = Number(select.value); refresh(); };
        function refresh() {
          const hits = total();
          const level = 'Lv. ' + (1 + Math.floor(hits / 5));
          score.querySelector('b').textContent = level;
          score.querySelector('span').textContent = hits + ' 次' + (hits >= goal ? ' · 已达标' : '');
          menu.querySelector('b').textContent = `鱼塘 ${level}`;
          menu.querySelector('span').textContent = `今日敲击 ${hits} / ${goal} · CPU ${load ? 84 : 19}%`;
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
            if (total() >= 5) complete('level');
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
        panel.innerHTML = `<input type="search" aria-label="搜索示例剪贴板" placeholder="搜链接、时间或照片"><div class="clip-list"></div><output></output><div class="clip-draft"><small>模拟粘贴目标</small><p>还没有粘贴内容</p></div>`;
        const search = panel.querySelector('input');
        search.value = query;
        panel.querySelector('.clip-draft p').textContent = pasted || '还没有粘贴内容';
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
            row.firstElementChild.nextElementSibling.onclick = () => {
              pinned = pinned === entry ? '' : entry;
              filter();
              Array.from(list.children).find(candidate => candidate.firstElementChild.textContent === entry)?.querySelector('button').focus({preventScroll:true});
            };
            row.lastElementChild.onclick = () => {
              pasted = entry;
              panel.querySelector('.clip-draft p').textContent = pasted;
              panel.querySelector('output').textContent = '模拟粘贴：' + entry;
              if (entry.includes('湖边')) complete('paste');
            };
            list.append(row);
          }
        }
        search.oninput = filter;
        search.onkeydown = event => { if (event.key === 'Enter' && !event.isComposing) panel.querySelector('.trial-row button:last-child')?.click(); };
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
            if (widgets.has('目标')) complete('widget');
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
    recap: '月历标出生日和纪念日，桌面卡保留待办，菜单栏也能看到同一天的进度。',
    hint: '试着在菜单栏和桌面之间切换，选一天，看看谁要过生日。',
    controls: ['桌面卡', '菜单栏', '月历'],
    mount(panel, complete, startGuided) {
      let day = startGuided ? 12 : 14;
      let done = false;
      let open = true;
      let view = 0;
      function render() {
        const distance = 14 - day;
        const birthday = distance === 0 ? '今天生日' : distance > 0 ? `还有 ${distance} 天` : `已过 ${-distance} 天`;
        const anniversary = day === 20 ? '今天是纪念日' : day < 20 ? `还有 ${20 - day} 天` : `已过 ${day - 20} 天`;
        const summary = `<div class="trial-date"><div>星期${'日一二三四五六'[new Date(2026, 11, day).getDay()]}<strong>${day}</strong></div>
          <div>小满生日 · 12 月 14 日<b>${birthday}</b>纪念日 · 12 月 20 日<b>${anniversary}</b>在一起 <b>第 ${2543 + day} 天</b></div></div>`;
        panel.innerHTML = `<div class="trial-bar${view === 1 ? ' trial-menubar' : ''}"><b>${view === 1 ? 'macOS 菜单栏 · 模拟' : '2026 年 12 月'}</b><button data-menu aria-label="菜单栏日历，${day} 日" aria-expanded="${view === 1 && open}">▣ ${day} 日　16:20</button></div>`;
        if (view === 2) {
          panel.insertAdjacentHTML('beforeend', `<div class="trial-month">${Array.from('一二三四五六日', name => `<span>${name}</span>`).join('')}<span></span>${Array.from({length:31}, (_, index) => `<button aria-pressed="${day === index + 1}" data-day="${index + 1}"${index === 13 ? ' class="birthday-mark" aria-label="14 日，小满生日"' : index === 19 ? ' class="anniversary-mark" aria-label="20 日，纪念日"' : ''}>${index + 1}</button>`).join('')}</div><small>橙色标记 · 生日　蓝色标记 · 纪念日</small>`);
        }
        if (view !== 1 || open) {
          panel.insertAdjacentHTML('beforeend', summary + (day === 14 ? `<label class="trial-row"><input type="checkbox" ${done ? 'checked' : ''}>给小满打电话　${done ? '已完成' : '待办'}</label>` : '') +
            `<div class="trial-bar"><button data-step="-1" ${day === 1 ? 'disabled' : ''}>前一天</button><button data-day="14">回到生日</button><button data-step="1" ${day === 31 ? 'disabled' : ''}>后一天</button></div>`);
        }
        panel.querySelector('[data-menu]').onclick = () => {
          if (view !== 1) panel.parentElement.querySelectorAll('.try-controls button')[1].click();
          else { open = !open; render(); panel.querySelector('[data-menu]').focus({preventScroll:true}); }
        };
        panel.querySelectorAll('[data-step],[data-day]').forEach(button => {
          button.onclick = () => {
            day = Number(button.dataset.day) || day + Number(button.dataset.step);
            const selector = button.hasAttribute('data-step') ? `[data-step="${button.dataset.step}"]` : view === 2 ? `.trial-month [data-day="${day}"]` : '[data-day="14"]';
            render();
            (panel.querySelector(selector) || panel.querySelector('[data-menu]')).focus({preventScroll:true});
            if (view === 2 && day === 14) complete('birthday');
          };
        });
        const check = panel.querySelector('input');
        if (check) check.onchange = () => {
          done = check.checked;
          render(); panel.querySelector('input').focus({preventScroll:true});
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
    hint: '选公司，再叠加状态。可以修改时间，也可以保留原记录，另约下一轮。',
    controls: ['全部公司', '极目科技', '橙果科技'],
    mount(panel, complete) {
      const employers = this.controls;
      const rows = [
        {company:1, round:1, day:'2026-11-09', status:'已通过'},
        {company:2, round:1, day:'2026-11-10', status:'待反馈'},
        {company:1, round:2, day:'2026-11-11', status:'待反馈'}
      ];
      let company = 0;
      let status = '';
      function draw(message = '') {
        const result = rows.filter(row => (!company || company === row.company) && (!status || status === row.status));
        panel.innerHTML = `<div class="trial-bar"><select aria-label="面试状态"><option value="">全部状态</option><option>待反馈</option><option>已通过</option><option>待进行</option></select><span>${employers[company]} · ${result.length} 场</span></div>`;
        const filter = panel.querySelector('select');
        panel.insertAdjacentHTML('beforeend', '<output class="schedule-status"></output>');
        panel.querySelector('output').textContent = message;
        filter.value = status;
        filter.onchange = () => {
          status = filter.value; draw(); panel.querySelector('select').focus({preventScroll:true});
          if (company === 1 && status === '待反馈') complete('filter');
        };
        if (!result.length) {
          panel.insertAdjacentHTML('beforeend','<p>没有符合条件的面试。</p><button type="button" data-clear-status>清除状态筛选</button>');
          panel.querySelector('[data-clear-status]').onclick = () => { status = ''; draw(); panel.querySelector('select').focus({preventScroll:true}); };
        }
        for (const row of result.sort((first, second) => first.day.localeCompare(second.day))) {
          const record = document.createElement('div');
          record.className = 'round-record';
          const next = rows.some(other => other.company === row.company && other.round > row.round);
          record.innerHTML = `<div class="trial-bar"><b>${row.round > 1 ? '↳ ' : ''}${employers[row.company]}　${row.round > 1 ? `第 ${row.round-1} 轮 → ` : ''}第 ${row.round} 轮</b>${row.status}</div>
            <div class="trial-row"><input type="date" aria-label="面试日期" value="${row.day}"><button>改期</button>${next ? '' : '<button>约下一轮</button>'}</div>`;
          const date = record.querySelector('input');
          date.max = '2099-12-29';
          date.oninput = () => date.setCustomValidity('');
          record.querySelector('button').onclick = () => {
            const orderError = rows.some(other => other.company === row.company &&
              ((other.round < row.round && other.day > date.value) || (other.round > row.round && other.day < date.value)));
            date.setCustomValidity(orderError ? '请选择符合轮次顺序的日期' : '');
            date.required = true;
            if (!date.reportValidity()) return;
            const changed = row.day !== date.value;
            row.day = date.value; draw(changed ? `第 ${row.round} 轮已改到 ${row.day}` : '日期未修改'); panel.querySelector('select').focus({preventScroll:true});
            if (changed && row.company === 1 && row.round === 2) complete('reschedule');
          };
          if (!next) record.querySelector('button:last-child').onclick = () => {
            const upcoming = new Date(row.day + 'T12:00:00Z');
            upcoming.setUTCDate(upcoming.getUTCDate() + 2);
            const trigger = record.querySelector('button:last-child');
            const form = document.createElement('form');
            form.className = 'trial-row schedule-confirm';
            const suggested = upcoming.toISOString().slice(0,10);
            form.innerHTML = `<label>第 ${row.round + 1} 轮日期 <input type="date" required min="${row.day}" max="2099-12-29" value="${suggested > '2099-12-29' ? row.day : suggested}"></label><button type="submit">确认排期</button><button type="button">取消</button>`;
            record.append(form); trigger.hidden = true;
            const nextDate = form.querySelector('input');
            nextDate.focus();
            form.querySelector('[type=button]').onclick = () => { form.remove(); trigger.hidden = false; trigger.focus(); };
            form.onsubmit = event => {
              event.preventDefault();
              rows.push({company:row.company, round:row.round + 1, day:nextDate.value, status:'待进行'});
              status = ''; draw(`第 ${row.round + 1} 轮已排到 ${nextDate.value}，原记录保留`); panel.querySelector('select').focus({preventScroll:true});
              if (row.company === 1 && row.round === 2) complete('next-round');
            };
          };
          panel.append(record);
        }
      }
      return (index, task) => {
        if (task === 'reschedule' || task === 'next-round') status = '待反馈';
        company = index ?? 0;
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
      const mergeHistory = [];
      function people(message = '') {
        panel.innerHTML = `<div class="trial-bar"><b>17 张照片 · ${groups.length} 组人物</b><button data-scan>扫描样例</button></div>
          <div class="face-groups"></div><div class="trial-row"><output></output><button class="face-merge">合并人物</button>${mergeHistory.length ? '<button data-undo>撤销合并</button>' : ''}</div>`;
        const output = panel.querySelector('output');
        const merge = panel.querySelector('.face-merge');
        function feedback() {
          merge.disabled = selected.size < 2;
          const [target] = selected;
          output.textContent = target ? `选中 ${selected.size} 组 · 合并到「${target.name}」` : '选中两组人物即可合并';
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
        panel.querySelector('[data-undo]')?.addEventListener('click', () => {
          groups.splice(0, groups.length, ...mergeHistory.pop());
          selected.clear();
          people('已撤销上一次合并');
          (panel.querySelector('[data-undo]') || panel.querySelector('[data-scan]')).focus();
        });
        merge.onclick = () => {
          const [target, ...others] = selected;
          const matchesTask = target.ids.includes(0) && target.ids.length === 3 &&
            others.length === 1 && others[0].ids.length === 1 && others[0].ids[0] === 5;
          mergeHistory.push(groups.map(group => ({...group, ids:[...group.ids]})));
          for (const other of others) {
            target.count += other.count;
            target.ids.push(...other.ids);
            groups.splice(groups.indexOf(other), 1);
          }
          selected.clear(); people(`已合并到${target.name} · ${target.count} 张`); panel.querySelector('[data-undo]').focus();
          if (matchesTask) complete('merge');
        };
      }
      function live() {
        panel.innerHTML = `<figure class="trial-live"><img src="assets/stories/7.svg" width="1200" height="400" alt="样例照片：山湖与月色"><figcaption>${format ? 'Android Motion Photo' : 'Apple Live Photo'}</figcaption></figure>
          <div class="trial-files"><span>${format ? '山湖.jpg · 内嵌视频' : '山湖.jpg ＋ 山湖.mov'}</span></div>
          <div class="trial-row"><button data-convert>模拟转为 ${format ? 'Apple Live Photo' : 'Android Motion Photo'}</button><button data-preview aria-pressed="false">播放格式样片</button></div>`;
        const preview = panel.querySelector('[data-preview]');
        const image = panel.querySelector('img');
        preview.onclick = () => {
          const playing = preview.getAttribute('aria-pressed') === 'true';
          image.src = playing ? 'assets/stories/7.svg' : 'assets/posts/films/live.gif';
          image.alt = playing ? '样例照片：山湖与月色' : 'Apple Live Photo 与 Android Motion Photo 转换示意';
          preview.setAttribute('aria-pressed', String(!playing));
        };
        panel.querySelector('[data-convert]').onclick = () => {
          format = 1 - format; live(); panel.querySelector('[data-convert]').focus({preventScroll:true});
          if (format) complete('convert');
        };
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
          if (matches.length === 1 && matches[0].startsWith('山野咖啡')) complete('ocr');
        };
        input.oninput();
      }
      function tasks() {
        panel.innerHTML = `<div class="trial-bar">相册扫描 · ${job}<span>${completed} / 17</span></div><progress max="17" value="${completed}"></progress>
          <div class="trial-row"><button>${job === '扫描中' ? '暂停' : job === '已暂停' ? '继续' : '开始扫描'}</button><button ${job === '扫描中' ? '' : 'disabled'}>处理下一批</button><button>停止</button></div>`;
        const [toggle, advance, stop] = panel.querySelectorAll('button');
        function redraw(position) {
          tasks();
          const buttons = panel.querySelectorAll('button');
          (buttons[position].disabled ? buttons[0] : buttons[position]).focus({preventScroll:true});
        }
        toggle.onclick = () => { if (completed === 17) completed = 0; job = job === '扫描中' ? '已暂停' : '扫描中'; redraw(0); };
        advance.onclick = () => { completed = Math.min(17, completed + 6); if (completed === 17) job = '已完成'; redraw(1); };
        stop.onclick = () => { completed = 0; job = '已停止'; redraw(2); };
      }
      return index => [people, live, search, tasks][index ?? 0]();
    }
  }
};

const trialDialog = document.getElementById('tryout');
const trialRoutes = {
  'caiyu-mac': [
    ['level', 0, '养出第一条进阶鱼', '点击鱼塘下方任意按键累计 5 次，把小鱼升到 Lv. 2。'],
    ['paste', 1, '找回集合消息', '在剪贴板搜「湖边」，把集合消息模拟粘贴到草稿。'],
    ['widget', 3, '把进度留在桌面', '打开「目标」组件，看刚才的敲击进度怎样同步到桌面。'],
  ],
  calendar_helper: [
    ['birthday', 2, '找到小满的生日', '从月历选中 12 月 14 日，看看桌面卡如何显示生日。'],
    ['call', 0, '完成一件生日待办', '勾选「给小满打电话」，再到菜单栏看看同一天。'],
  ],
  'interview-board-mac': [
    ['filter', 1, '找出待反馈的二面', '在极目科技里筛选「待反馈」，留下唯一一场二面。'],
    ['reschedule', 1, '调整二面日期', '为二面选择另一个不早于一面的日期，再点击「改期」。'],
    ['next-round', 1, '保留记录，再约一轮', '从二面点击「约下一轮」，查看保留的二面和新增的三面。'],
  ],
  'photo-index': [
    ['merge', 0, '把同一个人的照片归到一起', '先选「林女士」，再选「待确认」，核对目标后点击「合并人物」。'],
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
      button.setAttribute('aria-pressed', position === (index ?? trial.initial ?? 0));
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

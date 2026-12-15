const projectTrials = {
  'caiyu-mac': {
    title: '敲几下，养条鱼。', name: '菜鱼 Mac 小助手',
    hint: '点击下方按键，每敲 5 次升一级。',
    controls: ['A', 'S', 'D', 'F', 'J', 'K'],
    mount(panel) {
      let hits = 0;
      let fishMotion;
      panel.innerHTML = `<div class="trial-pond"><img src="assets/pond.svg" alt="菜鱼" /></div>
        <div class="pond-score"><b></b><span></span></div><progress max="5" aria-label="升级进度"></progress>`;
      const fish = panel.querySelector('img');
      return function (index) {
        if (index !== null) hits++;
        panel.querySelector('b').textContent = 'Lv. ' + (1 + Math.floor(hits / 5));
        panel.querySelector('span').textContent = hits + ' 次敲击';
        panel.querySelector('progress').value = hits % 5;
        fish.style.scale = Math.min(1.15, .78 + Math.floor(hits / 5) * .09);
        if (index !== null && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
          if (fishMotion) fishMotion.cancel();
          fishMotion = fish.animate([{translate:'0 0'}, {translate:`${(index - 2.5) * 8}px -12px`}, {translate:'0 0'}],
            {duration:450, easing:'ease-out'});
        }
      };
    }
  },
  calendar_helper: {
    title: '重要的日子，抬眼可见。', name: '菜鱼日历小助手',
    hint: '切换日期，看看桌面卡片里的生日倒计时和纪念日如何变化。',
    controls: ['前一天', '示例当天', '后一天'],
    mount(panel) {
      return function (index) {
        const day = index ?? 1;
        panel.innerHTML = `<div class="trial-bar">◈　菜鱼日历 <span>12 月 ${13 + day} 日　16:20</span></div>
          <div class="trial-date"><div>星期${['日','一','二'][day]}<strong>${13 + day}</strong></div>
          <div>小满 · 7 岁 <b>${['明天生日','今天生日','昨天生日'][day]}</b>在一起 <b>第 ${2556 + day} 天</b></div></div>`;
      };
    }
  },
  'interview-board-mac': {
    title: '下一轮，去哪儿？', name: '菜鱼面试记录小助手',
    hint: '按公司或状态筛选，沿箭头查看每一轮的进展。',
    controls: ['全部', '极目科技', '橙果科技', '待反馈'],
    mount(panel) {
      const rows = [['极目科技','一面','已通过'],['极目科技','二面','待反馈'],['橙果科技','一面','待反馈']];
      const filters = this.controls;
      return function (index) {
        panel.innerHTML = rows.filter(row => !index || row.includes(filters[index])).map((row, position, shown) =>
          `<div class="trial-round"><span>${shown[position - 1]?.[0] === row[0] ? '↳' : '●'}</span>
          <strong>${row[0]}</strong>${row[1]}<b>${row[2]}</b></div>`).join('');
      };
    }
  },
  'photo-index': {
    title: '照片归照片，人物归人物。', name: '菜鱼照片小助手',
    hint: '从样例相册认识熟悉的面孔，试试选中、合并人物和修改名称。这里展示的是预设交互，不运行人脸模型。',
    controls: ['Apple', 'Android'],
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
        {name:'林女士',count:8,ids:[0,1,2],tone:'mint'},
        {name:'陈先生',count:6,ids:[3,4],tone:'blue'},
        {name:'待确认',count:3,ids:[5],tone:'gold'}
      ];
      panel.innerHTML = `<div class="face-demo">
        <div class="face-toolbar"><div><b>人物</b><small>本地样例相册 · 17 张照片</small><small class="face-format"></small></div><button class="face-scan">扫描示例照片</button></div>
        <div class="face-summary"><span>识别出 <b>3</b> 组人物</span><span class="face-status">示意交互 · 不运行模型</span></div>
        <div class="face-groups">${groups.map((group,groupIndex)=>`<article class="face-group ${group.tone}" data-group="${groupIndex}">
          <header><div><input aria-label="人物名称" value="${group.name}" maxlength="12" readonly><span>${group.count} 张照片 · ${group.ids.length} 张预览</span></div><button class="face-rename">改名</button></header>
          <div class="face-tiles">${group.ids.map(id=>`<button class="face-tile" aria-pressed="false" aria-label="选择样例照片 ${id+1}">${face(portraits[id],id)}<i>✓</i></button>`).join('')}</div>
          <footer><span>相册 · ${['家庭日常','周末出游','待整理'][groupIndex]}</span><button class="face-group-select">选择人物</button></footer>
        </article>`).join('')}</div>
        <div class="face-actions"><span class="face-selected">尚未选择照片</span><button class="face-merge" disabled>合并所选人物</button></div>
        <div class="face-toast" role="status" aria-live="polite"></div>
      </div>`;
      const toast = panel.querySelector('.face-toast');
      function announce(message) { toast.textContent = message; }
      panel.querySelectorAll('.face-tile').forEach(button => button.addEventListener('click',()=>{
        button.classList.toggle('selected');
        button.setAttribute('aria-pressed',button.classList.contains('selected'));
        panel.querySelector('.face-selected').textContent = `${panel.querySelectorAll('.face-tile.selected').length} 张样例照片已选中`;
      }));
      panel.querySelectorAll('.face-rename').forEach(button => button.addEventListener('click',()=>{
        const input=button.parentElement.querySelector('input');
        if(button.dataset.editing){input.readOnly=true;button.textContent='改名';delete button.dataset.editing;announce(`已将人物命名为「${input.value || '未命名'}」`)}
        else{input.readOnly=false;input.focus();input.select();button.textContent='保存';button.dataset.editing='true'}
      }));
      panel.querySelectorAll('.face-group-select').forEach(button=>button.addEventListener('click',()=>{
        const group=button.closest('.face-group');group.classList.toggle('group-selected');
        button.textContent=group.classList.contains('group-selected')?'已选人物':'选择人物';
        const count=panel.querySelectorAll('.face-group.group-selected').length;
        panel.querySelector('.face-merge').disabled=count<2;
        panel.querySelector('.face-selected').textContent=count?`${count} 组人物已选中`:'尚未选择照片';
      }));
      panel.querySelector('.face-merge').addEventListener('click',()=>{
        const selectedGroups=[...panel.querySelectorAll('.face-group.group-selected')];
        if(selectedGroups.length<2)return;
        const target=selectedGroups[0],targetName=target.querySelector('input').value||'林女士';
        selectedGroups.slice(1).forEach(group=>group.remove());
        target.querySelector('input').value=targetName;target.querySelector('span').textContent='17 张照片 · 合并预览';
        target.querySelector('.face-group-select').textContent='人物已合并';target.classList.remove('group-selected');
        panel.querySelector('.face-summary b').textContent=panel.querySelectorAll('.face-group').length;
        panel.querySelector('.face-merge').disabled=true;panel.querySelector('.face-selected').textContent='合并完成';announce(`已将选中人物合并到「${targetName}」`);
      });
      panel.querySelector('.face-scan').addEventListener('click',event=>{
        event.currentTarget.textContent='示例整理完成 ✓';
        announce('示例相册整理完成：发现 17 张照片、3 组人物。以上均为预设演示数据。');
      });
      return function (index) {
        panel.dataset.format=index?'android':'apple';
        panel.querySelector('.face-format').textContent=index?'Android Motion Photo · 静态图片内嵌动态片段':'Apple Live Photo · 静态图片 + 动态视频';
        panel.querySelectorAll('.try-controls button').forEach((button,position)=>button.setAttribute('aria-pressed',position===index));
      };
    }
  }
};

function showTrial(repo) {
  const trial = projectTrials[repo];
  const stage = document.querySelector('.try-stage');
  document.querySelectorAll('.try-nav button').forEach(button => button.setAttribute('aria-pressed', button.dataset.try === repo));
  stage.dataset.repo = repo;
  stage.innerHTML = `<div class="try-copy"><a href="#project-${repo}" onclick="followProject(event)">${trial.name} ↗</a>
    <h2>${trial.title}</h2><p>${trial.hint}</p><small>网页演示　/　示例数据</small></div>
    <div class="try-window"><div class="try-screen${repo==='photo-index'?' try-screen-faces':''}" aria-live="polite"></div>
    <div class="try-controls">${trial.controls.map(label => `<button>${label}</button>`).join('')}</div></div>`;
  const update = trial.mount(stage.querySelector('.try-screen'));
  const buttons = stage.querySelectorAll('.try-controls button');
  function select(index) {
    update(index);
    if (repo !== 'caiyu-mac') buttons.forEach((button, position) => {
      button.setAttribute('aria-pressed', position === (index ?? (repo === 'calendar_helper' ? 1 : 0)));
    });
  }
  buttons.forEach((button, index) => button.addEventListener('click', () => select(index)));
  select(null);
}

document.addEventListener('click', event => {
  const trigger = event.target.closest('[data-try]');
  if (!trigger || !Object.hasOwn(projectTrials, trigger.dataset.try)) return;
  const entering = !trigger.closest('#tryout');
  if (entering) goNav('lab');
  showTrial(trigger.dataset.try);
  if (entering) document.querySelector('.try-nav [aria-pressed="true"]').focus({preventScroll: true});
});

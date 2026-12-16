/* 产品体验 · 真实截图播放器
   不用 HTML 假装界面，直接放项目里真实的运行截图，点一下开始播放。 */

const projectTrials = {
  'caiyu-mac': {
    name: '菜鱼 Mac 小助手',
    shots: [
      { src: 'assets/trials/caiyu-mac/01-menu.png', alt: '右键点菜单栏小鱼，打开快捷菜单', caption: '右键点菜单栏小鱼，打开快捷菜单' },
      { src: 'assets/trials/caiyu-mac/02-overview.jpg', alt: '面板总览：系统状态一眼看完', caption: '面板总览：系统状态一眼看完' },
      { src: 'assets/trials/caiyu-mac/03-clipboard.jpg', alt: '剪贴板：最近 50 条，搜索与置顶', caption: '剪贴板：最近 50 条，搜索与置顶' },
      { src: 'assets/trials/caiyu-mac/04-fan.jpg', alt: '风扇：实时转速与趋势', caption: '风扇：实时转速与趋势' },
      { src: 'assets/trials/caiyu-mac/05-temperature.jpg', alt: '温度：CPU / GPU / 电池 / 闪存', caption: '温度：CPU / GPU / 电池 / 闪存' },
      { src: 'assets/trials/caiyu-mac/06-battery.jpg', alt: '电池：健康度与循环次数', caption: '电池：健康度与循环次数' },
      { src: 'assets/trials/caiyu-mac/07-pond.jpg', alt: '今日鱼塘：等级与 24 小时节奏', caption: '今日鱼塘：等级与 24 小时节奏' },
      { src: 'assets/trials/caiyu-mac/08-widgets.jpg', alt: '四个桌面组件', caption: '四个桌面组件' },
      { src: 'assets/trials/caiyu-mac/09-achievements.jpg', alt: '成就与图鉴', caption: '成就与图鉴' },
      { src: 'assets/trials/caiyu-mac/10-heatmap.jpg', alt: '键盘热力图', caption: '键盘热力图' },
      { src: 'assets/trials/caiyu-mac/11-report.jpg', alt: '周报', caption: '周报' },
      { src: 'assets/trials/caiyu-mac/12-settings.jpg', alt: '设置', caption: '设置' },
    ],
  },
  'photo-index': {
    name: '菜鱼照片小助手',
    shots: [
      { src: 'assets/trials/photo-index/01-library.jpg', alt: '图库：按天浏览', caption: '图库：按天浏览' },
      { src: 'assets/trials/photo-index/02-grid.jpg', alt: '平铺：一屏看更多', caption: '平铺：一屏看更多' },
      { src: 'assets/trials/photo-index/03-search.jpg', alt: '搜索：文件名与图中文字', caption: '搜索：文件名与图中文字' },
      { src: 'assets/trials/photo-index/04-viewer.jpg', alt: '大图预览', caption: '大图预览' },
      { src: 'assets/trials/photo-index/05-people.jpg', alt: '人物聚类', caption: '人物聚类' },
      { src: 'assets/trials/photo-index/06-tasks.jpg', alt: '任务：可暂停继续', caption: '任务：可暂停继续' },
      { src: 'assets/trials/photo-index/07-mobile.jpg', alt: '手机端', caption: '手机端' },
    ],
  },
  'calendar_helper': {
    name: '菜鱼日历小助手',
    shots: [
      { src: 'assets/trials/calendar_helper/01-menu.png', alt: '点菜单栏日历，查看待办、生日与纪念日', caption: '点菜单栏日历，查看待办、生日与纪念日' },
      { src: 'assets/trials/calendar_helper/02-card-small.jpg', alt: '小卡：只看今天', caption: '小卡：只看今天' },
      { src: 'assets/trials/calendar_helper/03-card-wide.jpg', alt: '宽卡：直接勾选待办', caption: '宽卡：直接勾选待办' },
      { src: 'assets/trials/calendar_helper/04-month.jpg', alt: '月历卡：农历与日程标记', caption: '月历卡：农历与日程标记' },
      { src: 'assets/trials/calendar_helper/05-fullscreen.jpg', alt: '整屏：菜单栏 + 卡片 + 月历', caption: '整屏：菜单栏 + 卡片 + 月历' },
      { src: 'assets/trials/calendar_helper/06-templates.jpg', alt: '12 款桌面模板', caption: '12 款桌面模板' },
    ],
  },
  'interview-board-mac': {
    name: '菜鱼面试小助手',
    shots: [
      { src: 'assets/trials/interview-board-mac/01-board.jpg', alt: '看板：日期、公司、结果三列', caption: '看板：日期、公司、结果三列' },
      { src: 'assets/trials/interview-board-mac/02-filter.jpg', alt: '筛选：公司 + 状态两层', caption: '筛选：公司 + 状态两层' },
      { src: 'assets/trials/interview-board-mac/03-next-round.jpg', alt: '约下一轮：保留原轮次', caption: '约下一轮：保留原轮次' },
      { src: 'assets/trials/interview-board-mac/04-minimal.jpg', alt: '极简：一屏 24 场', caption: '极简：一屏 24 场' },
      { src: 'assets/trials/interview-board-mac/05-settings.jpg', alt: '设置', caption: '设置' },
      { src: 'assets/trials/interview-board-mac/06-android.jpg', alt: '安卓端', caption: '安卓端' },
    ],
  },
};

const trialDialog = document.getElementById('tryout');

function showTrial(repo) {
  const trial = projectTrials[repo];
  if (!trial) return;
  const stage = trialDialog.querySelector('.try-stage');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  trialDialog.querySelector('h2').textContent = trial.name;
  stage.dataset.repo = repo;
  stage.innerHTML =
    '<div class="trial-player" data-player>' +
      '<div class="trial-frame"><img class="trial-shot" data-shot alt="' + trial.shots[0].alt + '" src="' + trial.shots[0].src + '"></div>' +
      '<div class="trial-cap"><p data-caption>' + trial.shots[0].caption + '</p>' +
        '<span class="trial-count" data-count>1 / ' + trial.shots.length + '</span>' +
        '<button type="button" class="trial-play" data-play aria-pressed="false">播放动画</button></div>' +
      '<div class="trial-dots" role="group" aria-label="选择截图">' +
        trial.shots.map((shot, position) =>
          '<button type="button" data-dot="' + position + '" aria-pressed="' + (position === 0) +
          '" aria-label="' + shot.alt + '"></button>').join('') +
      '</div>' +
    '</div>';

  const player = stage.querySelector('[data-player]');
  player.dataset.playing = 'false';
  const image = stage.querySelector('[data-shot]');
  const caption = stage.querySelector('[data-caption]');
  const counter = stage.querySelector('[data-count]');
  const play = stage.querySelector('[data-play]');
  const dots = stage.querySelectorAll('[data-dot]');
  let index = 0;
  let timer = null;

  function show(next) {
    index = (next + trial.shots.length) % trial.shots.length;
    const shot = trial.shots[index];
    if (reduceMotion) {
      image.src = shot.src;
      image.alt = shot.alt;
    } else {
      image.classList.add('is-fading');
      setTimeout(() => {
        image.src = shot.src;
        image.alt = shot.alt;
        image.classList.remove('is-fading');
      }, 180);
    }
    caption.textContent = shot.caption;
    counter.textContent = (index + 1) + ' / ' + trial.shots.length;
    dots.forEach((dot, position) => dot.setAttribute('aria-pressed', String(position === index)));
  }
  function stop() {
    if (timer) { clearInterval(timer); timer = null; }
    play.setAttribute('aria-pressed', 'false');
    play.textContent = '播放动画';
    player.dataset.playing = 'false';
  }
  function start() {
    play.setAttribute('aria-pressed', 'true');
    play.textContent = '暂停';
    player.dataset.playing = 'true';
    timer = setInterval(() => show(index + 1), 3200);
  }
  play.onclick = () => { if (timer) stop(); else start(); };
  dots.forEach(dot => {
    dot.onclick = () => { stop(); show(Number(dot.dataset.dot)); };
  });
  image.addEventListener('error', () => { caption.textContent = '这张截图没有加载出来'; });
  stage._trialStop = stop;
}

trialDialog.querySelector('[data-dismiss]').onclick = () => trialDialog.close();
trialDialog.querySelector('[data-reset]').onclick = () => {
  const stage = trialDialog.querySelector('.try-stage');
  stage._trialStop?.();
  if (stage.dataset.repo) showTrial(stage.dataset.repo);
  trialDialog.scrollTop = 0;
};
trialDialog.addEventListener('close', () => {
  const stage = trialDialog.querySelector('.try-stage');
  stage._trialStop?.();
  if (!trialDialog.open) stage.replaceChildren();
});
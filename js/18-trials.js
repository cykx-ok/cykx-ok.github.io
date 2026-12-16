/* 产品体验 · 真实截图播放器
   不用 HTML 假装界面，直接放项目里真实的运行截图，点一下开始播放。 */

const projectTrials = {
  'caiyu-mac': {
    name: '菜鱼 Mac 小助手',
    shots: [
      { src: 'assets/trials/caiyu-mac/01.jpg', alt: '菜鱼 Mac 小助手桌面组件日景', caption: '菜单栏 + 四个桌面组件 + 今日鱼塘' },
      { src: 'assets/trials/caiyu-mac/02.jpg', alt: '菜鱼 Mac 小助手夜景', caption: '切到深海，组件和鱼塘一起变暗' },
      { src: 'assets/trials/caiyu-mac/03.jpg', alt: '菜鱼 Mac 小助手剪贴板', caption: '最近 50 条文本：搜索、置顶、复制回系统' },
      { src: 'assets/trials/caiyu-mac/04.jpg', alt: '菜鱼 Mac 小助手用机统计', caption: '应用使用时长与网络波动' },
    ],
  },
  'photo-index': {
    name: '菜鱼照片小助手',
    shots: [
      { src: 'assets/trials/photo-index/01.jpg', alt: '菜鱼照片小助手图库深海主题', caption: '按天浏览，网格与列表两种密度' },
      { src: 'assets/trials/photo-index/02.jpg', alt: '菜鱼照片小助手搜索', caption: '文件名与图中文字一起搜' },
      { src: 'assets/trials/photo-index/03.jpg', alt: '菜鱼照片小助手大图预览', caption: '全屏预览，← / → 翻页' },
      { src: 'assets/trials/photo-index/04.jpg', alt: '菜鱼照片小助手任务进行中', caption: '扫描、相似分析、实况转换可暂停继续' },
    ],
  },
  calendar_helper: {
    name: '菜鱼日历小助手',
    shots: [
      { src: 'assets/trials/calendar_helper/01.jpg', alt: '菜鱼日历小助手桌面小卡', caption: '小卡只看今天，逾期单独列出' },
      { src: 'assets/trials/calendar_helper/02.jpg', alt: '菜鱼日历小助手桌面宽卡', caption: '宽卡直接勾选待办' },
      { src: 'assets/trials/calendar_helper/03.jpg', alt: '菜鱼日历小助手整屏', caption: '菜单栏日历 + 桌面卡片 + 月历' },
      { src: 'assets/trials/calendar_helper/04.jpg', alt: '菜鱼日历小助手三色标记', caption: '待办薄荷、生日朱砂、纪念日陶土' },
    ],
  },
  'interview-board-mac': {
    name: '菜鱼面试小助手',
    shots: [
      { src: 'assets/trials/interview-board-mac/01.jpg', alt: '菜鱼面试小助手看板', caption: '三列：日期、公司·轮次、结果' },
      { src: 'assets/trials/interview-board-mac/02.jpg', alt: '菜鱼面试小助手筛选', caption: '公司 + 状态两层筛选' },
      { src: 'assets/trials/interview-board-mac/03.jpg', alt: '菜鱼面试小助手约下一轮', caption: '保留原轮次，另约下一轮' },
      { src: 'assets/trials/interview-board-mac/04.jpg', alt: '菜鱼面试小助手极简视图', caption: '极简一行 28dp，一屏 24 场' },
    ],
  },
};

const trialDialog = document.getElementById('tryout');

function showTrial(repo) {
  const trial = projectTrials[repo];
  if (!trial) return;
  const stage = trialDialog.querySelector('.try-stage');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  stage.dataset.repo = repo;
  stage.innerHTML =
    '<div class="trial-player" data-player>' +
      '<div class="trial-frame"><img class="trial-shot" data-shot alt="' + trial.shots[0].alt + '" src="' + trial.shots[0].src + '"></div>' +
      '<div class="trial-cap"><p data-caption>' + trial.shots[0].caption + '</p>' +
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
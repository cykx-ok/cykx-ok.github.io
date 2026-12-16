const trialDialog = document.getElementById('tryout');
const trialStage = trialDialog.querySelector('.try-stage');
let guideSession;

async function showTrial(repo) {
  guideSession?.abort();
  const session = guideSession = new AbortController();
  const { signal } = session;
  const base = `assets/trials/${repo}/`;
  const name = projectList.find(p => p.repo === repo)?.name || document.querySelector(`.lab-products [data-try="${repo}"] small`).textContent.split(' · ')[0];
  trialDialog.querySelector('h2').textContent = name;
  trialStage.dataset.repo = repo;
  trialStage.textContent = '正在加载功能目录…';
  let list;
  try {
    const response = await fetch(`${base}guide.json?v=${blogBuild}`, { signal });
    if (!response.ok) throw Error();
    list = await response.json();
    if (!list.length) throw Error();
  } catch {
    if (!signal.aborted) trialStage.textContent = '目录加载失败，请点「重置」重试。';
    return;
  }
  if (signal.aborted) return;
  trialStage.innerHTML = `<div class="tour">
    <div class="tour-visual"><a target="_blank" rel="noopener" title="在新标签页查看原图"><img alt=""><span>查看原图 ↗</span></a><p hidden>图片暂时不可用，仍可阅读说明。</p></div>
    <section class="tour-info">
      <div class="tour-position"><span></span><output></output></div>
      <div class="tour-track"><div></div></div>
      <select aria-label="按功能跳转"></select>
      <article aria-live="polite"><h3></h3><b>怎么操作</b><p></p><b>看哪里</b><p></p></article>
      <div class="tour-controls"><button>上一个</button><button aria-pressed="false">自动播放</button><button>下一个</button></div>
    </section></div>`;
  const get = selector => trialStage.querySelector(selector);
  const jump = get('select');
  let group;
  list.forEach(([category,title], i) => {
    if (group?.label !== category) {
      group = document.createElement('optgroup');
      group.label = category;
      jump.append(group);
    }
    group.append(new Option(`${String(i+1).padStart(2,'0')}　${title}`, i));
  });
  const [back, play, next] = trialStage.querySelectorAll('button');
  const image = get('img');
  let current = 0, timer, playing = false;
  function schedule() {
    clearTimeout(timer);
    if (playing && !signal.aborted && !document.hidden) timer = setTimeout(() => display(current + 1), image.src.endsWith('.gif') ? 14000 : 9000);
  }
  function setPlaying(value) {
    playing = value;
    play.textContent = value ? '暂停' : '自动播放';
    play.setAttribute('aria-pressed', String(value));
    schedule();
  }
  function display(index) {
    current = (index + list.length) % list.length;
    const [category,title,file,action,result] = list[current];
    jump.value = current;
    get('.tour-position span').textContent = category;
    get('output').textContent = `${current+1} / ${list.length}`;
    get('.tour-track div').style.width = `${100*(current+1)/list.length}%`;
    get('h3').textContent = title;
    get('article p').textContent = action;
    get('article p:last-child').textContent = result;
    get('article').scrollTop = 0;
    image.alt = `${name} · ${title}`;
    get('.tour-visual p').hidden = true;
    get('a').hidden = false;
    image.onerror = () => { get('a').hidden = true; get('.tour-visual p').hidden = false; };
    image.src = get('a').href = base + encodeURIComponent(file);
    schedule();
  }
  function choose(i) { setPlaying(false); display(i); }
  back.onclick = () => choose(current-1);
  next.onclick = () => choose(current+1);
  play.onclick = () => setPlaying(!playing);
  jump.onchange = () => choose(Number(jump.value));
  trialDialog.addEventListener('keydown', event => {
    if (event.target === jump || event.altKey || event.metaKey || event.ctrlKey) return;
    if (['ArrowLeft','ArrowRight'].includes(event.key)) {
      event.preventDefault(); event.stopPropagation(); choose(current + (event.key === 'ArrowRight' ? 1 : -1));
    }
  }, { signal });
  document.addEventListener('visibilitychange', schedule, { signal });
  signal.addEventListener('abort', () => clearTimeout(timer));
  display(0);
}
trialDialog.querySelector('[data-dismiss]').onclick = () => trialDialog.close();
trialDialog.querySelector('[data-reset]').onclick = () => showTrial(trialStage.dataset.repo);
trialDialog.addEventListener('close', () => {
  if (trialDialog.open) return;
  guideSession?.abort();
  trialStage.replaceChildren();
});

const trialDialog = document.getElementById('tryout');
const trialStage = trialDialog.querySelector('.try-stage');
let guideSession;

async function showTrial(repo) {
  const interactive = trialDialog.dataset.demo === repo;
  delete trialDialog.dataset.demo;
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
    resetZoom();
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
    entries.forEach((item,i) => item.setAttribute('aria-current',String(i === current)));
    summary.textContent = action;
    if (isWide()) revealEntry();
    caption.textContent = title;
    position.textContent = `${current+1} / ${list.length}`;
    pins.replaceChildren();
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
  const dialog = trialDialog;
  const tour = get('.tour');
  const header = dialog.querySelector('.trial-head');
  const tools = document.createElement('div');
  tools.className = 'gallery-tools';
  tools.innerHTML = `<button aria-pressed="false">总览 ${list.length}</button><button aria-pressed="false">全屏</button>`;
  header.querySelector('[data-reset]').before(tools);
  const [overview, expand] = tools.children;
  const grid = document.createElement('div');
  grid.className = 'gallery-grid';
  grid.hidden = true;
  trialStage.append(grid);
  const sync = () => {
    if (grid.hidden) return;
    Array.from(grid.children).forEach((card,i) => card.setAttribute('aria-current', String(i === current)));
  };
  function toggleGrid(open) {
    setPlaying(false);
    resetZoom();
    dialog.classList.toggle('is-grid', open);
    grid.hidden = !open;
    tour.hidden = open;
    overview.setAttribute('aria-pressed',String(open));
    overview.textContent = open ? '返回单图' : `总览 ${list.length}`;
    dialog.scrollTop = 0;
    if (open && !grid.children.length) {
      list.forEach(([section,title,file], i) => {
        const card = document.createElement('button');
        card.innerHTML = '<img loading="lazy" alt=""><small></small><strong></strong>';
        card.firstChild.src = base + encodeURIComponent(file);
        card.children[1].textContent = `${String(i+1).padStart(2,'0')}  /  ${section}`;
        card.lastChild.textContent = title;
        card.onclick = () => { choose(i); toggleGrid(false); overview.focus(); };
        grid.append(card);
      });
    }
    sync();
    if (!open) revealEntry();
    if (open) grid.children[current].scrollIntoView({block:'nearest'});
  }
  overview.onclick = () => toggleGrid(grid.hidden);
  function wide(on) {
    resetZoom();
    dialog.classList.toggle('gallery-wide',on);
    if (on) requestAnimationFrame(revealEntry);
    requestAnimationFrame(locate);
    expand.textContent = on ? '退出全屏' : '全屏';
    expand.setAttribute('aria-pressed',String(on));
    dialog.scrollTop = 0;
  }
  // Keep the modal at the top of the browser's top layer. Fullscreening
  // the document after showModal() puts the blog above the gallery.
  const leave = () => wide(false);
  expand.onclick = () => wide(!isWide());
  dialog.addEventListener('cancel', event => {
    if (dialog.classList.contains('gallery-wide')) {event.preventDefault();leave();}
    else if (!grid.hidden) {event.preventDefault();toggleGrid(false);}
  }, {signal});
  dialog.addEventListener('keydown', event => {
    if (event.target === jump || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key.toLowerCase() === 'f') expand.click();
    if (event.key.toLowerCase() === 'g') overview.click();
    if (!grid.hidden && ['ArrowLeft','ArrowRight'].includes(event.key)) {
      sync(); grid.children[current].focus();
    }
  }, {signal});
  signal.addEventListener('abort', () => { if (dialog.classList.contains('gallery-wide')) leave(); tools.remove(); });
  const visual = get('.tour-visual');
  const link = get('.tour-visual a');
  const bar = document.createElement('div');
  bar.className = 'cinema';
  bar.innerHTML = `<button aria-label="上一张">‹</button><div><small></small><strong></strong></div><button aria-label="下一张">›</button><button aria-label="放大图片">放大</button><button aria-pressed="false">说明</button>`;
  tour.append(bar);
  const caption = bar.querySelector('strong'), position = bar.querySelector('small');
  const [prevSlide,nextSlide,zoom,info] = bar.querySelectorAll('button');
  const isWide = () => dialog.classList.contains('gallery-wide');
  let enlarged = false, start;
  function resetZoom() {
    enlarged = false;
    link.classList.remove('magnified');
    zoom.textContent = '放大';
    zoom.setAttribute('aria-label','放大图片');
    link.scrollTo(0,0);
    requestAnimationFrame(locate);
  }
  function magnify(x=.5,y=.5) {
    if (enlarged) return resetZoom();
    setPlaying(false);
    pins.replaceChildren();
    enlarged = true;
    link.classList.add('magnified');
    zoom.textContent = '还原';
    zoom.setAttribute('aria-label','还原图片');
    link.scrollTo(x*link.scrollWidth-link.clientWidth/2,y*link.scrollHeight-link.clientHeight/2);
  }
  zoom.onclick = () => magnify();
  info.onclick = () => {
    resetZoom();
    setPlaying(false);
    info.setAttribute('aria-pressed',String(tour.classList.toggle('with-notes')));
  };
  prevSlide.onclick = () => choose(current-1);
  nextSlide.onclick = () => choose(current+1);
  image.draggable = link.draggable = false;
  link.onclick = e => {
    if (!isWide() || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    if (start?.moved) return;
    const rect = image.getBoundingClientRect();
    const scale = Math.min(rect.width/image.naturalWidth,rect.height/image.naturalHeight);
    magnify(.5+(e.clientX-rect.left-rect.width/2)/(image.naturalWidth*scale),.5+(e.clientY-rect.top-rect.height/2)/(image.naturalHeight*scale));
  };
  link.onpointerdown = e => {
    if (!isWide() || !e.isPrimary) return;
    start={x:e.clientX,y:e.clientY,left:link.scrollLeft,top:link.scrollTop};
    link.setPointerCapture(e.pointerId);
  };
  link.onpointermove = e => {
    if (!start || !link.hasPointerCapture(e.pointerId)) return;
    const dx=e.clientX-start.x, dy=e.clientY-start.y;
    if (Math.hypot(dx,dy)>7) start.moved=true;
    if (enlarged) link.scrollTo(start.left-dx,start.top-dy);
  };
  link.onpointerup = e => {
    if (!start || !isWide() || enlarged) return;
    const dx=e.clientX-start.x;
    if (Math.abs(dx)>45 && Math.abs(dx)>Math.abs(e.clientY-start.y)) {start.moved=true;choose(current+(dx<0?1:-1));}
  };
  signal.addEventListener('abort',()=>dialog.classList.remove('is-grid'));
  const menu = document.createElement('nav');
  menu.className = 'feature-menu';
  menu.setAttribute('aria-label','产品功能');
  const summary = document.createElement('div');
  summary.className = 'feature-hint';
  tour.prepend(menu);
  bar.before(summary);
  let lastCategory;
  const entries = list.map(([category,title],i) => {
    if (lastCategory !== category) {
      const heading = document.createElement('div');
      heading.textContent = category;
      menu.append(heading);
      lastCategory = category;
    }
    const button = document.createElement('button');
    const number = document.createElement('span');
    number.textContent = String(i+1).padStart(2,'0');
    button.append(number,title);
    button.onclick = () => choose(i);
    menu.append(button);
    return button;
  });
  function revealEntry() {
    if (!menu.offsetWidth) return;
    const item = entries[current];
    const bounds = menu.getBoundingClientRect(), box = item.getBoundingClientRect();
    if (box.top < bounds.top || box.bottom > bounds.bottom) menu.scrollTop += box.top-bounds.top-35;
  }
  // Coordinates are percentages of the contained bitmap, not the viewport.
  const targets = {
    'photo-index': {
      '01-library.jpg':[[53,12,'02-grid.jpg'],[85,5,'03-search.jpg'],[7,25,'05-people.jpg'],[7,64,'tasks.gif'],[13,91,'caiyu-library-daylight.jpg'],[89,33,'04-viewer.jpg']],
      '02-grid.jpg':[[46,12,'01-library.jpg'],[85,5,'03-search.jpg'],[89,26,'04-viewer.jpg']],
      '03-search.jpg':[[89,26,'04-viewer.jpg'],[96,5,'02-grid.jpg']],
      '04-viewer.jpg':[[3,5,'03-search.jpg']],
      'caiyu-library-daylight.jpg':[[13,91,'01-library.jpg'],[53,12,'02-grid.jpg']]
    },
    'caiyu-mac':{'01-menu.png':[[12,4,'02-overview.jpg'],[35,17,'03-clipboard.jpg'],[35,22,'02-overview.jpg'],[41,27,'10-heatmap.jpg'],[41,32,'sea-insights.jpg'],[38,37,'day-apps.jpg'],[39,42,'sea-network.jpg'],[40,55,'widget-resource.jpg'],[37,60,'07-pond.jpg'],[37,65,'aquarium.jpg'],[37,70,'widget-clock.jpg']]},
    'calendar_helper':{'01-menu.png':[[8,4,'mac-ocean.png'],[30,52,'mac-ocean.png'],[32,62,'mac-promo-menubar.gif'],[32,67,'02-card-small.jpg'],[30,72,'workspace-templates.jpg']]},
    'interview-board-mac':{'mac-overview.jpg':[[32,19,'04-minimal.jpg'],[72,19,'02-filter.jpg'],[10,43,'03-todo-progress.gif'],[10,85,'05-settings.jpg']]}
  };
  const pins = document.createElement('div');
  pins.className = 'demo-pins';
  visual.append(pins);
  const home = document.createElement('button');
  home.textContent = '回到首页';
  home.onclick = () => choose(0);
  tools.prepend(home);
  function locate() {
    pins.replaceChildren();
    if (!isWide() || enlarged || !grid.hidden || !image.naturalWidth) return;
    const factor = Math.min(image.clientWidth/image.naturalWidth,image.clientHeight/image.naturalHeight);
    pins.style.width = `${image.naturalWidth*factor}px`;
    pins.style.height = `${image.naturalHeight*factor}px`;
    const points = targets[repo]?.[list[current][2]] || [];
    let last = null;
    for(const [x,y,file] of points) {
      const i = list.findIndex(row => row[2] === file);
      if(i<0 || i===current) continue;
      const pos=[x*image.naturalWidth*factor/100,y*image.naturalHeight*factor/100];
      if(last && Math.hypot(pos[0]-last[0],pos[1]-last[1])<27) continue;
      last=pos;
      const pin=document.createElement('button');
      pin.style.left=x+'%';pin.style.top=y+'%';
      pin.title=pin.ariaLabel='打开：'+list[i][1];
      pin.onclick=()=>{choose(i);home.focus({preventScroll:true});};
      pins.append(pin);
    }
  }
  const resize = new ResizeObserver(locate);
  resize.observe(image);
  image.addEventListener('load',locate,{signal});
  signal.addEventListener('abort',()=>resize.disconnect());
  display(0);
  if (interactive) wide(true);
  requestAnimationFrame(locate);
}
trialDialog.querySelector('[data-dismiss]').onclick = () => trialDialog.close();
trialDialog.querySelector('[data-reset]').onclick = () => showTrial(trialStage.dataset.repo);
trialDialog.addEventListener('close', () => {
  if (trialDialog.open) return;
  guideSession?.abort();
  trialStage.replaceChildren();
});

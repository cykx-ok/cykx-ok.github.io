const trialDialog = document.getElementById('tryout');
const trialStage = trialDialog.querySelector('.try-stage');
let guideSession;

async function showTrial(repo, startIndex) {
  guideSession?.abort();
  const session = guideSession = new AbortController();
  const { signal } = session;
  const base = `assets/trials/${repo}/`;
  const name = projectList.find(p => p.repo === repo)?.name || document.querySelector(`.lab-products [data-try="${repo}"] small`).textContent.split(' · ')[0];
  const heading = trialDialog.querySelector('h2');
  heading.textContent = name;
  const mark = document.querySelector(`.lab-products [data-try="${repo}"] .app-mark`);
  if (mark) heading.prepend(mark.cloneNode());
  trialStage.dataset.repo = repo;
  trialStage.textContent = '正在加载功能目录…';
  const preloader = window.__labPreload;
  if (preloader && preloader.boost) preloader.boost(repo);
  let list = preloader && preloader.getGuide ? preloader.getGuide(repo) : null;
  if (!list && preloader && preloader.whenReady) {
    const manifest = await Promise.race([
      preloader.whenReady().catch(() => null),
      new Promise(resolve => setTimeout(() => resolve(null), 700)),
    ]);
    list = manifest && manifest.guides ? manifest.guides[repo] : null;
  }
  if (!list || !list.length) {
    try {
      const response = await fetch(`${base}guide.json?v=${blogBuild}`, { signal });
      if (!response.ok) throw Error();
      list = await response.json();
      if (!list.length) throw Error();
    } catch {
      if (!signal.aborted) trialStage.textContent = '目录加载失败，请点「重置」重试。';
      return;
    }
  }
  if (signal.aborted) return;
  trialStage.innerHTML = `<div class="tour">
    <div class="tour-visual"><a target="_blank" rel="noopener" title="在新标签页查看原图"><img alt=""><video muted loop playsinline autoplay hidden></video><span>查看原图 ↗</span></a><p hidden>图片暂时不可用，仍可阅读说明。</p></div>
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
  const video = get('video');
  let current = 0, timer, playing = false;
  function schedule() {
    clearTimeout(timer);
    const isAnim = /\.(gif|mp4)$/i.test(list[current][2]);
    if (playing && !signal.aborted && !document.hidden) timer = setTimeout(() => display(current + 1), isAnim ? 14000 : 9000);
  }
  function setPlaying(value) {
    playing = value;
    play.textContent = value ? '暂停' : '自动播放';
    play.setAttribute('aria-pressed', String(value));
    schedule();
  }
  function syncTrialUrl() {
    try {
      const url = new URL(location.href);
      url.searchParams.set('tour', trialStage.dataset.repo);
      url.searchParams.set('i', String(current + 1));
      history.replaceState(history.state, '', url);
    } catch (e) {}
  }
  function display(index) {
    resetZoom();
    current = (index + list.length) % list.length;
    const [category,title,file,action,result] = list[current];
    const meta = preloader && preloader.getMeta ? preloader.getMeta(repo, file) : null;
    const fileUrl = meta ? meta.url : base + encodeURIComponent(file) + '?v=' + blogBuild;
    const isVideo = /\.mp4$/i.test(file);
    const visualBox = get('.tour-visual');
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
    image.alt = `${name} · ${title}`;
    get('.tour-visual p').hidden = true;
    get('a').hidden = false;
    if (isVideo) {
      const poster = (meta && meta.poster) || (base + encodeURIComponent(file.replace(/\.mp4$/i, '.jpg')) + '?v=' + blogBuild);
      image.hidden = true;
      image.onload = image.onerror = null;
      image.removeAttribute('srcset');
      image.removeAttribute('sizes');
      image.removeAttribute('src');
      video.hidden = false;
      visualBox.classList.add('loading');
      video.onloadeddata = () => visualBox.classList.remove('loading');
      video.poster = poster;
      video.onerror = () => { visualBox.classList.remove('loading'); get('a').hidden = true; get('.tour-visual p').hidden = false; };
      if (video.getAttribute('src') !== fileUrl) video.src = fileUrl;
      try { video.currentTime = 0; } catch (e) {}
      const playPromise = video.play();
      if (playPromise && playPromise.catch) playPromise.catch(() => {});
      get('a').href = meta && meta.url ? meta.url : fileUrl;
      get('a').title = '在新标签页查看视频';
      get('.tour-visual a span').textContent = '查看视频 ↗';
    } else {
      video.hidden = true;
      video.onerror = null;
      video.pause();
      video.removeAttribute('poster');
      video.removeAttribute('src');
      if (typeof video.load === 'function') video.load();
      image.hidden = false;
      image.onload = () => { visualBox.classList.remove('loading'); image.classList.add('is-ready'); };
      image.onerror = () => { visualBox.classList.remove('loading'); image.classList.add('is-ready'); get('a').hidden = true; get('.tour-visual p').hidden = false; };
      image.loading = 'eager';
      image.decoding = 'async';
      try { image.fetchPriority = 'high'; } catch (e) {}
      if (meta && meta.type === 'image' && meta.variants && meta.variants.length) {
        image.srcset = meta.variants.map(v => `${v.url} ${v.w}w`).join(', ');
        image.sizes = '(max-width: 800px) 96vw, min(68vw, 860px)';
        if (meta.width) image.width = meta.width;
        if (meta.height) image.height = meta.height;
      } else {
        image.removeAttribute('srcset');
        image.removeAttribute('sizes');
        image.removeAttribute('width');
        image.removeAttribute('height');
      }
      image.classList.remove('is-ready');
      visualBox.classList.add('loading');
      image.src = fileUrl;
      if (image.complete && image.naturalWidth) { visualBox.classList.remove('loading'); image.classList.add('is-ready'); }
      get('a').href = meta && meta.url ? meta.url : fileUrl;
      get('a').title = '在新标签页查看原图';
      get('.tour-visual a span').textContent = '查看原图 ↗';
    }
    if (preloader && preloader.ensure) {
      [current - 1, current + 1].forEach(offset => {
        const item = list[(offset + list.length) % list.length];
        if (item) preloader.ensure(repo, item[2]);
      });
    }
    schedule();
    syncTrialUrl();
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
        card.innerHTML = '<img loading="lazy" decoding="async" draggable="false" alt=""><small></small><strong></strong>';
        const meta = preloader && preloader.getMeta ? preloader.getMeta(repo, file) : null;
        card.firstChild.src = (meta && meta.thumb) || base + encodeURIComponent(/\.mp4$/i.test(file) ? file.replace(/\.mp4$/i, '.jpg') : file) + '?v=' + blogBuild;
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
  }
  function magnify(x=.5,y=.5) {
    if (enlarged) return resetZoom();
    setPlaying(false);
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
  image.draggable = video.draggable = link.draggable = false;
  link.onclick = e => {
    if (!isWide() || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    if (start?.moved) return;
    const media = video.hidden ? image : video;
    const nw = video.hidden ? image.naturalWidth : (video.videoWidth || 16);
    const nh = video.hidden ? image.naturalHeight : (video.videoHeight || 9);
    if (!nw || !nh) return;
    const rect = media.getBoundingClientRect();
    const scale = Math.min(rect.width/nw,rect.height/nh);
    magnify(.5+(e.clientX-rect.left-rect.width/2)/(nw*scale),.5+(e.clientY-rect.top-rect.height/2)/(nh*scale));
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
  const params = new URLSearchParams(location.search);
  const linkedStart = params.get('tour') === repo ? Number(params.get('i')) : NaN;
  const startAt = Number.isFinite(linkedStart) && linkedStart > 0 ? linkedStart : Math.max(1, Number(startIndex) || 1);
  display(Math.max(0, startAt - 1));
}
trialDialog.querySelector('[data-dismiss]').onclick = () => trialDialog.close();
trialDialog.querySelector('[data-reset]').onclick = () => showTrial(trialStage.dataset.repo);
trialDialog.addEventListener('close', () => {
  if (trialDialog.open) return;
  guideSession?.abort();
  trialStage.replaceChildren();
  try {
    const url = new URL(location.href);
    if (url.searchParams.has('tour')) {
      url.searchParams.delete('tour');
      url.searchParams.delete('i');
      history.replaceState(history.state, '', url);
    }
  } catch (e) {}
});

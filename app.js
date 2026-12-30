'use strict';
const app = document.querySelector('#app');
let data = { home: [], photos: [], videos: [], projects: [], pretty: [], memory: [], about: '', instagram: '' };
let currentSlide = 0, currentItems = [], ctx = {}, gridScroll = 0, lastRoute = '', journalPage = '#/photos', journalScroll = 0;

/* Tailwind class recipes. Spacing is always Tailwind's 4px scale; colours and text
   styles are the tokens defined in src/input.css (text-ink, type-meta, ...). */
const C = {
  stage: 'mx-auto flex min-h-0 w-full max-w-7xl flex-1 flex-col',
  frame: 'frame relative flex min-h-0 flex-1 items-center justify-center',
  fitBox: 'fit-box relative max-h-full max-w-full',
  fitImg: 'block h-full w-full object-contain',
  fitLink: 'group/link block h-full w-full',
  hoverLabel: 'type-meta pointer-events-none absolute bottom-3 left-3 bg-paper/90 px-2 py-1 text-ink opacity-0 transition-opacity group-hover/link:opacity-100 group-focus-visible/link:opacity-100',
  meta: 'type-meta flex max-h-28 flex-none items-start justify-between gap-6 overflow-auto pt-2 pb-3',
  name: 'text-ink',
  counter: 'counter flex-none text-ink-3 tabular-nums',
  credit: 'text-ink-3',
  creditLink: 'underline underline-offset-2',
  arrow: 'arrow group absolute inset-y-0 z-10 flex w-1/4 items-center border-0 bg-transparent px-2 text-xl text-ink-3 hover:text-ink md:w-24 md:px-6 md:text-2xl lg:w-32',
  arrowGlyph: 'grid size-10 place-items-center rounded-full bg-paper/85 text-ink transition-transform md:size-auto md:rounded-none md:bg-transparent md:text-ink-3 md:group-hover:text-ink',
  close: 'close type-ui absolute top-0 right-0 z-20 pt-1 pr-0 pb-2 pl-3 text-ink-2 hover:text-ink',
  title: 'type-title mb-3',
  heading: 'text-lg leading-tight text-ink',
  copy: 'type-body mb-6 max-w-prose',
  empty: 'type-body mx-auto my-24 max-w-xl text-center text-ink-3',
  gallery: 'grid grid-cols-2 gap-x-2 gap-y-4 md:grid-cols-3 md:gap-x-4 md:gap-y-6',
  tileImg: 'block aspect-4/3 w-full bg-neutral-200 object-cover',
  tileLabel: 'mt-2 text-sm text-ink',
  /* project grid: rows of equal height, images keep their proportions (--ar = width / height) */
  pgrid: "pgrid flex flex-wrap items-start gap-x-1 gap-y-3 [--row-h:148px] after:grow-[1000000] after:content-[''] md:gap-x-2 md:gap-y-4 md:[--row-h:232px]",
  pitem: 'pitem m-0 max-w-[calc(var(--ar)*var(--row-h)*1.7)] min-w-0 shrink grow-[calc(var(--ar)*100)] basis-[calc(var(--ar)*var(--row-h))]',
  pitemLink: 'group block bg-neutral-200',
  pitemImg: 'block h-auto w-full transition-opacity group-hover:opacity-90',
  pitemCaption: 'type-meta mt-1',
};

const escapeHTML = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeImage = s => typeof s === 'string' && /^(https:\/\/|\.\/|\/)/.test(s) ? s : '';
const path = () => decodeURIComponent(location.hash.replace(/^#\/?/, '').split('?')[0] || '');
const preload = item => { if (item && safeImage(item.src)) new Image().src = item.src; };

/* Responsive <img>: Are.na resized versions (medium 1200px, large 1800px, thumb 400px). */
function image(item, cls = '', mode = '') {
  const src = safeImage(mode === 'thumb' ? (item.thumb || item.src) : item.src);
  if (!src) return '';
  const dims = item.w && item.h ? ` width="${+item.w}" height="${+item.h}"` : '';
  let set = '';
  if (mode === 'thumb' && safeImage(item.thumb_2x)) {
    set = ` srcset="${escapeHTML(src)} 400w, ${escapeHTML(item.thumb_2x)} 800w" sizes="(max-width:768px) 50vw, 33vw"`;
  } else if (mode !== 'thumb' && safeImage(item.src_large)) {
    set = ` srcset="${escapeHTML(src)} ${+item.w || 1200}w, ${escapeHTML(item.src_large)} ${+item.w_large || 1800}w" sizes="(max-width:768px) 100vw, 1280px"`;
  }
  const load = mode === 'hero' ? 'fetchpriority="high" decoding="async"' : 'loading="lazy" decoding="async"';
  return `<img class="${cls}" src="${escapeHTML(src)}"${set}${dims} ${load} alt="${escapeHTML(item.alt || item.caption || '')}">`;
}

function credit(c) {
  if (!c || !c.by) return '';
  const by = `<a class="${C.creditLink}" href="${escapeHTML(c.by_url || '#')}" target="_blank" rel="noopener">${escapeHTML(c.by)}</a>`;
  const src = /^https:\/\//.test(c.source_url || '')
    ? ` · <a class="${C.creditLink}" href="${escapeHTML(c.source_url)}" target="_blank" rel="noopener">${escapeHTML(c.source || 'source')} ↗</a>` : '';
  return `<span class="${C.credit}">via ${by}${src}</span>`;
}

function info(item) {
  const name = item.title ? `<div class="${C.name}">${escapeHTML(item.title)}</div>` : '';
  const text = item.caption ? `<div>${escapeHTML(item.caption)}</div>` : '';
  const cr = credit(item.credit);
  return name + text + (cr ? `<div>${cr}</div>` : '');
}

function caption(item, extra = '') {
  const body = info(item);
  return body || extra ? `<figcaption class="${C.meta}"><div class="min-w-0">${body}</div>${extra}</figcaption>` : '';
}

function randomItem(arr) {
  if (!arr.length) return null;
  const prev = sessionStorage.getItem('last-home');
  const options = arr.filter(x => x.src !== prev);
  const pool = options.length ? options : arr;
  const choice = pool[Math.floor(Math.random() * pool.length)];
  sessionStorage.setItem('last-home', choice.src);
  return choice;
}

const empty = message => { app.innerHTML = `<div class="${C.empty}">${escapeHTML(message)}</div>`; };

function home() {
  /* the photo and the text are in data/home.html; the random photo code below is not used for now */
  return fetch('./data/home.html').then(r => r.text()).then(html => { if (!path()) app.innerHTML = html; });
  const item = randomItem(data.home);
  if (!item) return empty('The homepage image collection is not connected yet.');
  const img = image(item, C.fitImg, 'hero') + (item.project ? `<span class="${C.hoverLabel}">view project ↗</span>` : '');
  const inner = item.project
    ? `<a class="${C.fitLink}" href="#/project/${encodeURIComponent(item.project)}" aria-label="View project">${img}</a>` : img;
  app.innerHTML = `<section class="${C.stage}"><div class="${C.frame}"><div class="${C.fitBox}">${inner}</div></div>${caption(item)}</section>`;
  fitStage();
}

function grid(category) {
  const items = data[category] || [];
  if (!items.length) return empty(`No ${category} have been published yet.`);
  app.innerHTML = `<h1 class="${C.title}">${escapeHTML(category)}</h1><div class="${C.gallery}">${items.map(x =>
    `<a href="#/project/${encodeURIComponent(x.slug || '')}">${image(x.cover || x, C.tileImg, 'thumb')}<div class="${C.tileLabel}">${escapeHTML(x.title)}</div></a>`).join('')}</div>`;
}

/* Photo journal: data.photos is a list of posts, newest first (made by scripts/sync_arena.py). */
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
/* '2015-05-09' -> '9 may 2015', '2015-05' -> 'may 2015', '2015' -> '2015' */
const niceDate = d => { const [y, m, day] = String(d || '').split('-'); return [day && +day, m && MONTHS[m - 1], y].filter(Boolean).join(' '); };

function journalImage(p, first) {
  const src = safeImage(p.src);
  if (!src) return '';
  const dims = p.w && p.h ? ` width="${+p.w}" height="${+p.h}"` : '';
  return `<img class="block h-auto w-full"${dims} src="${escapeHTML(src)}" ${first ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" alt="${escapeHTML(p.alt || p.title || 'photo')}">`;
}

const paragraphs = text => String(text || '').split(/\n+/).filter(t => t.trim()).map(t => `<p class="mt-1 first:mt-0">${escapeHTML(t)}</p>`).join('');

/* The four lists of words beside the photos. A list without words is not shown. */
const FAMILIES = {
  feeling: p => p.feelings || [],
  subject: p => p.tags || [],
  place: p => p.places || [],
  year: p => p.dated ? [String(p.date).slice(0, 4)] : [],
};
const journalLink = on => { const q = new URLSearchParams(Object.entries(on).filter(e => e[1])).toString(); return '#/photos' + (q ? '?' + q : ''); };

/* A scrapbook: photos of very different sizes, fitted closely together, without rows or columns.
   Chance decides the order, the size and small shifts. It is drawn once per visit, so a visitor
   finds the same page when coming back from a photo, and again with "shuffle". */
let chance = null;
function shuffle() {
  chance = new Map(data.photos.map(p => [p.id, { order: Math.random(), size: Math.random(), x: Math.random(), y: Math.random() }]));
}

/* The photos and their words. The title is shown when a photo is opened. */
const journalPhotos = posts => posts.map((p, i) => `<figure class="absolute" data-id="${+p.id}"><a class="block" href="#/photo/${+p.id}" aria-label="Open ${escapeHTML(p.title || 'this photo')}">${journalImage(p, i < 4)}</a>
  ${p.copyright ? `<p class="type-micro mt-1 text-right">${escapeHTML(p.copyright)}</p>` : ''}${p.text ? `<figcaption class="type-body mt-2 wrap-anywhere">${paragraphs(p.text)}</figcaption>` : ''}</figure>`).join('');

/* Four sizes, from small to large, counted in thin invisible strips across the page. */
function journalSizes(width) {
  if (width >= 1400) return { strips: 24, wide: [5, 6, 8, 10], tall: [3, 4, 6, 7] };
  if (width >= 700) return { strips: 24, wide: [5, 7, 9, 12], tall: [4, 5, 7, 9] };
  return { strips: 12, wide: [5, 6, 8, 12], tall: [4, 5, 6, 8] };
}

/* Closes the hollows too narrow for the smallest photo, so that no empty band runs down the page.
   Returns how much space was lost that way. */
function closeHollows(filled, narrow) {
  let lost = 0;
  for (const y of [...new Set(filled)].sort((a, b) => a - b)) {
    for (let i = 0; i < filled.length; i++) {
      if (filled[i] > y) continue;
      let end = i;
      while (end + 1 < filled.length && filled[end + 1] <= y) end++;
      const level = Math.min(filled[i - 1] ?? Infinity, filled[end + 1] ?? Infinity);
      if (end - i + 1 < narrow && level < Infinity) for (let k = i; k <= end; k++) { lost += level - filled[k]; filled[k] = level; }
      i = end;
    }
  }
  return lost;
}

/* The first height, from 'top' down, where one more photo keeps at most four side by side. */
const SIDE_BY_SIDE = 4;
function roomAt(top, height, placed) {
  for (;;) {
    const beside = placed.filter(f => f.bottom > top && f.top < top + height);
    const crowded = beside.some(f => beside.filter(g => g.top <= f.top && g.bottom > Math.max(f.top, top)).length >= SIDE_BY_SIDE)
      || beside.filter(f => f.top <= top).length >= SIDE_BY_SIDE;
    if (!crowded) return top;
    top = Math.min(...beside.map(f => f.bottom));
  }
}

/* Each photo goes to the highest free place where it leaves the least empty space.
   Its size is the one drawn by chance, or a neighbouring one when that fits much better. */
function placeJournal(posts) {
  const box = document.querySelector('#journal'), total = box.clientWidth;
  const { strips, wide, tall } = journalSizes(total), strip = total / strips;
  const gap = Math.max(14, Math.min(44, total * 0.022));   // the smallest space between two photos
  const filled = new Array(strips).fill(0);   // how far down each strip is taken
  const above = new Array(strips).fill(null);   // the last photo of each strip, to avoid piles of the same width
  const figures = new Map([...box.children].map(f => [f.dataset.id, f]));
  const placed = [];
  for (const p of posts) {
    const luck = chance.get(p.id), figure = figures.get(String(p.id)), ratio = p.h / p.w || 0.67;
    const drawn = luck.size < 0.3 ? 0 : luck.size < 0.65 ? 1 : luck.size < 0.9 ? 2 : 3;
    let best = null;
    (ratio > 1 ? tall : wide).forEach((span, size) => {
      if (Math.abs(size - drawn) > 1 || (size === 3 && drawn !== 3)) return;
      if (p.text && size === 0) return;   // words need room
      const width = span * strip - gap * (1 + 0.6 * luck.x);
      figure.style.width = width + 'px';
      const height = p.text || p.copyright ? figure.offsetHeight : width * ratio, shift = gap * luck.y * 0.8;
      for (let at = 0; at + span <= strips; at++) {
        const under = filled.slice(at, at + span), top = roomAt(Math.max(...under) + shift, height + gap, placed) - shift;
        const lost = under.reduce((sum, y) => sum + top - y, 0) / span;
        const after = filled.slice().fill(top + height + gap, at, at + span);
        const cost = top + lost * 2 + closeHollows(after, wide[0]) / wide[0]
          + (above[at]?.at === at && above[at].span === span ? above[at].pile * strip * 3 : 0) + Math.abs(size - drawn) * strip * 2;
        if (!best || cost < best.cost - 0.5) best = { cost, at, span, top, width, height, pile: above[at]?.at === at && above[at].span === span ? above[at].pile + 1 : 1 };
      }
    });
    const free = best.span * strip - gap - best.width, y = best.top + gap * luck.y * 0.8;
    figure.style.width = best.width + 'px';
    figure.style.left = best.at * strip + gap / 2 + free * luck.y + 'px';
    figure.style.top = y + 'px';
    filled.fill(y + best.height + gap, best.at, best.at + best.span);
    closeHollows(filled, wide[0]);
    placed.push({ top: y, bottom: y + best.height + gap });
    above.fill(best, best.at, best.at + best.span);
  }
  box.style.height = Math.max(0, ...filled) + 'px';
}
let journalRedraw = null, journalWidth = 0;
window.addEventListener('resize', () => {
  const box = document.querySelector('#journal');
  if (box && box.clientWidth !== journalWidth) journalRedraw();
});

/* The words chosen in an address such as '#/photos?place=sicily', and the photos that have them, in the order of chance. */
function journalChoice(address) {
  if (!chance) shuffle();
  const query = new URLSearchParams(address.split('?')[1] || ''), names = Object.keys(FAMILIES);
  const on = Object.fromEntries(names.map(f => [f, query.get(f) || '']));
  const fits = (p, except) => names.every(f => f === except || !on[f] || FAMILIES[f](p).includes(on[f]));
  const posts = () => data.photos.filter(p => fits(p)).sort((a, b) => chance.get(a.id).order - chance.get(b.id).order);
  return { names, on, fits, posts };
}

function journal() {
  if (!data.photos.length) return empty('No photos have been published yet.');
  const { names, on, fits, posts } = journalChoice(location.hash);
  /* counts follow the words already chosen in the other columns */
  const column = f => {
    const count = {};
    data.photos.filter(p => fits(p, f)).flatMap(FAMILIES[f]).forEach(w => { count[w] = (count[w] || 0) + 1; });
    const words = Object.keys(count).sort((a, b) => f === 'year' ? b - a : count[b] - count[a] || a.localeCompare(b));
    return `<section><h2 class="type-micro mb-1">${f}</h2><ul>${words.map(w => `<li><a class="type-ui inline-block py-1 text-ink-2 underline-offset-4 hover:text-ink aria-[current=true]:text-ink aria-[current=true]:underline " data-word="${escapeHTML(f + w)}" href="${escapeHTML(journalLink({ ...on, [f]: on[f] === w ? '' : w }))}" aria-current="${on[f] === w}">${escapeHTML(w)}</a><span class="type-micro ml-1">${count[w]}</span></li>`).join('')}</ul></section>`;
  };
  const shown = names.filter(f => data.photos.some(p => FAMILIES[f](p).length));
  const small = 'cursor-pointer py-2 underline underline-offset-2 hover:text-ink';
  app.innerHTML = `<h1 class="sr-only">photos</h1><div class="grid gap-x-8 gap-y-8 pt-6 md:grid-cols-[8rem_minmax(0,1fr)] md:pt-8 xl:grid-cols-[8rem_minmax(0,1fr)_8rem] 2xl:gap-x-16">
    <div class="md:sticky md:top-8 md:max-h-[calc(100dvh-6rem)] md:self-start md:overflow-y-auto">
      ${shown.length ? `<nav class="flex flex-wrap gap-x-10 gap-y-6 md:flex-col" aria-label="Photos by word">${shown.map(column).join('')}</nav>` : ''}
      <div class="type-micro mt-4 flex flex-wrap items-baseline gap-x-4 md:mt-6"><span role="status">${posts().length} of ${data.photos.length} photos</span>
        <button class="${small}" id="shuffle">shuffle</button>${names.some(f => on[f]) ? `<a class="${small}" href="#/photos">clear</a>` : ''}</div>
    </div>
    <div class="relative mb-16 min-w-0" id="journal"></div></div>`;
  journalRedraw = () => {
    const box = document.querySelector('#journal'), list = posts();
    box.innerHTML = journalPhotos(list);
    placeJournal(list);
    journalWidth = box.clientWidth;
  };
  journalRedraw();
  document.querySelector('#shuffle').onclick = () => { shuffle(); journalRedraw(); };
}

/* One photo: arrows on each side at mid-height, title and words underneath.
   Previous and next follow the page the visitor comes from: same order, same words chosen. */
function photoPost(id) {
  const p = data.photos.find(x => String(x.id) === id);
  if (!p) return empty('This photo is not published.');
  let posts = journalChoice(journalPage).posts();
  if (!posts.includes(p)) { journalPage = '#/photos'; posts = journalChoice(journalPage).posts(); }
  const i = posts.indexOf(p), before = posts[(i - 1 + posts.length) % posts.length], after = posts[(i + 1) % posts.length];
  const arrow = (to, name, glyph) => posts.length < 2 ? '<span></span>' : `<a class="group flex self-stretch items-center px-1 text-xl text-ink-3 hover:text-ink hover:no-underline md:px-8 md:text-2xl" id="photo-${name}" href="#/photo/${+to.id}" aria-label="${name} photo">${glyph}</a>`;
  const tags = ['feeling', 'subject'].flatMap(f => FAMILIES[f](p).map(w => `<a class="py-1 underline underline-offset-2 hover:text-ink" href="${escapeHTML(journalLink({ [f]: w }))}">${escapeHTML(w)}</a>`)).join('');
  /* the whole photo and its title fit in the window */
  const width = p.w && p.h ? `min(${+p.w}px,calc((100dvh - 15rem)*${(p.w / p.h).toFixed(4)}))` : '60rem';
  app.innerHTML = `<article class="grid justify-center gap-y-3 pt-6" style="grid-template-columns:auto minmax(0,${width}) auto">
    ${arrow(before, 'previous', '←')}<div>${journalImage(p, true)}</div>${arrow(after, 'next', '→')}
    <div class="type-body col-start-2">
      ${p.copyright ? `<p class="type-micro -mt-2 mb-2 text-right">${escapeHTML(p.copyright)}</p>` : ''}
      ${p.dated ? '' : `<p class="text-ink-3">${escapeHTML(niceDate(p.date))}</p>`}
      ${p.title ? `<h2 class="${C.heading} wrap-anywhere">${escapeHTML(p.title)}</h2>` : ''}
      ${p.text ? `<div class="mt-2 max-w-prose">${paragraphs(p.text)}</div>` : ''}
      ${tags ? `<p class="mt-2 flex flex-wrap gap-x-3 text-ink-3">${tags}</p>` : ''}
      <a class="type-ui mt-3 inline-block py-2 underline underline-offset-2 hover:text-ink" href="${escapeHTML(journalPage)}">all photos</a>
    </div></article>`;
  preload(before);
  preload(after);
}

const findProject = slug => [...data.videos, ...data.projects].find(x => x.slug === slug);

function project(slug) {
  const item = findProject(slug);
  if (!item) return empty('This project has not been published yet.');
  const imgs = (item.images || []).filter(x => safeImage(x.src));
  const figure = (x, i) => `<figure class="${C.pitem}" style="--ar:${x.w && x.h ? (x.w / x.h).toFixed(4) : 1.5}">
    <a class="${C.pitemLink}" href="#/project/${encodeURIComponent(slug)}/${i + 1}" aria-label="Open image ${i + 1}">${image(x, C.pitemImg, 'thumb')}</a>
    ${x.title || x.caption ? `<figcaption class="${C.pitemCaption}">${x.title ? `<div class="${C.name}">${escapeHTML(x.title)}</div>` : ''}${escapeHTML(x.caption || '')}</figcaption>` : ''}</figure>`;
  app.innerHTML = `<h1 class="${C.title}">${escapeHTML(item.title)}</h1>${item.description ? `<p class="${C.copy}">${escapeHTML(item.description)}</p>` : ''}<div class="${C.pgrid}">${imgs.map(figure).join('')}</div>`;
}

function lightbox(slug, index) {
  const item = findProject(slug);
  currentItems = ((item && item.images) || []).filter(x => safeImage(x.src));
  if (!currentItems.length) return empty('This project has not been published yet.');
  ctx = { kind: 'project', slug };
  currentSlide = Math.min(Math.max(index, 0), currentItems.length - 1);
  renderViewer();
}

function viewer(kind) {
  currentItems = (data[kind] || []).filter(x => safeImage(x.src));
  if (!currentItems.length) return empty('This Are.na collection is not connected yet.');
  ctx = { kind };
  currentSlide = Math.floor(Math.random() * currentItems.length);
  renderViewer();
}

function renderViewer() {
  const item = currentItems[currentSlide];
  const count = `<div class="${C.counter}">${currentSlide + 1} / ${currentItems.length}</div>`;
  const close = ctx.slug ? `<a class="${C.close}" href="#/project/${encodeURIComponent(ctx.slug)}" aria-label="Back to project">close ×</a>` : '';
  const arrow = (id, dir, glyph, label) => `<button class="${C.arrow} ${dir === 'prev' ? 'left-0 justify-start' : 'right-0 justify-end'}" id="${id}" aria-label="${label}"><span class="${C.arrowGlyph} ${dir === 'prev' ? 'md:group-hover:-translate-x-1' : 'md:group-hover:translate-x-1'}">${glyph}</span></button>`;
  app.innerHTML = `<section class="${C.stage}"><div class="${C.frame}">${close}${arrow('previous', 'prev', '←', 'Previous image')}<div class="${C.fitBox}">${image(item, C.fitImg, 'hero')}</div>${arrow('next', 'next', '→', 'Next image')}</div>${caption(item, count) || `<div class="${C.meta}">${count}</div>`}</section>`;
  document.querySelector('#previous').onclick = () => step(-1);
  document.querySelector('#next').onclick = () => step(1);
  const frame = document.querySelector('.frame');
  let x0 = null;
  frame.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
  frame.addEventListener('touchend', e => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0;
    x0 = null;
    if (Math.abs(dx) > 48) step(dx < 0 ? 1 : -1);
  });
  fitStage();
  preload(currentItems[(currentSlide + 1) % currentItems.length]);
  preload(currentItems[(currentSlide - 1 + currentItems.length) % currentItems.length]);
}

function step(delta) {
  if (!currentItems.length) return;
  currentSlide = (currentSlide + delta + currentItems.length) % currentItems.length;
  if (ctx.slug) history.replaceState(null, '', `#/project/${encodeURIComponent(ctx.slug)}/${currentSlide + 1}`);
  renderViewer();
}

/* Size the image box to the largest rectangle with the image's ratio that fits the free space. */
function fitStage() {
  document.querySelectorAll('.fit-box').forEach(box => {
    const frame = box.parentElement, img = box.querySelector('img');
    if (!img) return;
    const size = () => {
      const r = (+img.getAttribute('width') / +img.getAttribute('height')) || (img.naturalWidth / img.naturalHeight);
      if (!r || !isFinite(r)) return;
      const fw = frame.clientWidth, fh = frame.clientHeight;
      let w = fw, h = w / r;
      if (h > fh) { h = fh; w = h * r; }
      box.style.width = w + 'px';
      box.style.height = h + 'px';
    };
    size();
    img.addEventListener('load', size);
  });
}
window.addEventListener('resize', fitStage);

function route() {
  const p = path();
  const [kind, slug, n] = p.split('/');
  const isBox = kind === 'project' && n;
  const now = isBox ? 'box:' + slug : kind === 'project' ? 'grid:' + slug : p;
  if (lastRoute.startsWith('grid:') && now.startsWith('box:')) gridScroll = window.scrollY;
  const back = lastRoute.startsWith('box:') && now === 'grid:' + lastRoute.slice(4);
  /* from a post back to the journal: return to the same place */
  if (lastRoute === 'photos' && kind === 'photo') journalScroll = window.scrollY;
  const backToJournal = lastRoute.startsWith('photo/') && location.hash === journalPage;
  /* choosing a word in the columns: stay in place, keep the keyboard focus */
  const sameJournal = lastRoute === 'photos' && p === 'photos', word = document.activeElement?.dataset.word, y = window.scrollY;
  if (p === 'photos') journalPage = location.hash;
  lastRoute = now;

  document.body.dataset.fit = String(p === 'pretty' || p === 'memory' || !!isBox);
  document.body.dataset.page = p ? 'inner' : 'home';
  window.scrollTo(0, back ? gridScroll : 0);

  const section = kind === 'project'
    ? ['videos', 'projects'].find(k => (data[k] || []).some(x => x.slug === slug)) || '' : kind === 'photo' ? 'photos' : kind;
  document.querySelectorAll('#site-nav a').forEach(a => a.setAttribute('aria-current', a.getAttribute('href') === '#/' + section ? 'page' : 'false'));
  document.querySelector('#site-nav').dataset.open = 'false';
  document.querySelector('.menu-toggle').setAttribute('aria-expanded', 'false');

  if (!p) home();
  else if (p === 'videos') fetch('./data/videos.html').then(r => r.text()).then(html => { app.innerHTML = `<h1 class="${C.title}">videos</h1>` + html; });
  else if (p === 'photos') journal();
  else if (kind === 'photo') photoPost(slug);
  else if (p === 'projects') grid(p);
  else if (kind === 'project' && n) lightbox(slug, (parseInt(n, 10) || 1) - 1);
  else if (kind === 'project') project(slug);
  else if (p === 'pretty' || p === 'memory') viewer(p);
  else if (p === 'about') fetch('./data/about.html').then(r => r.text()).then(html => { app.innerHTML = html; });
  else if (kind === 'work' && slug) fetch(`./data/work/${slug}.html`).then(r => r.ok ? r.text() : Promise.reject()).then(html => { app.innerHTML = html; }).catch(() => empty('Page not found.'));
  else if (p === 'work') fetch('./data/work.html').then(r => r.text()).then(html => { app.innerHTML = html; });
  else empty('Page not found.');
  if (back) window.scrollTo(0, gridScroll);
  if (backToJournal) window.scrollTo(0, journalScroll);
  if (sameJournal) {
    window.scrollTo(0, y);
    [...document.querySelectorAll('[data-word]')].find(a => a.dataset.word === word)?.focus({ preventScroll: true });
  }
}

window.addEventListener('hashchange', route);
document.addEventListener('keydown', e => {
  if (document.querySelector('#photo-next')) {
    if (e.key === 'ArrowLeft') document.querySelector('#photo-previous').click();
    if (e.key === 'ArrowRight') document.querySelector('#photo-next').click();
    if (e.key === 'Escape') location.hash = journalPage;
    return;
  }
  if (!document.querySelector('.arrow')) return;
  if (e.key === 'ArrowLeft') step(-1);
  if (e.key === 'ArrowRight') step(1);
  if (e.key === 'Escape' && ctx.slug) location.hash = '#/project/' + encodeURIComponent(ctx.slug);
});
document.querySelector('.menu-toggle').onclick = () => {
  const nav = document.querySelector('#site-nav');
  nav.dataset.open = String(nav.dataset.open !== 'true');
  document.querySelector('.menu-toggle').setAttribute('aria-expanded', nav.dataset.open);
};
document.querySelector('#year').textContent = new Date().getFullYear();
fetch('./data/content.json')
  .then(r => { if (!r.ok) throw Error('No data'); return r.json(); })
  .then(json => { data = { ...data, ...json }; if (data.instagram) document.querySelector('#instagram').href = data.instagram; route(); })
  .catch(() => route());

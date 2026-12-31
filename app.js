const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const list = document.getElementById('paper-list');
const search = document.getElementById('search');
const yearSelect = document.getElementById('year');
const escapeHTML = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const pages = [...document.querySelectorAll('[data-page]')];
const nav = document.querySelector('nav');
const menu = document.getElementById('menu');
const main = document.querySelector('main');
let language = 'en';
let renderedKey = '';

const figure = document.getElementById('figure-view');
const viewport = figure.querySelector('.figure-window');
const zoomButton = figure.querySelector('.figure-zoom');
const zoomLabel = document.getElementById('zoom-label');

function setZoom(expanded, point) {
  const box = zoomButton.getBoundingClientRect();
  const x = point ? (point.clientX - box.left) / box.width : 0.5;
  const y = point ? (point.clientY - box.top) / box.height : 0.5;
  viewport.classList.toggle('expanded', expanded);
  zoomLabel.textContent = expanded ? (language === 'zh' ? '缩小' : 'Zoom out') : zoomLabel.dataset[language];
  if (expanded) {
    viewport.scrollLeft = x * viewport.scrollWidth - viewport.clientWidth / 2;
    viewport.scrollTop = y * viewport.scrollHeight - viewport.clientHeight / 2;
  } else {
    viewport.scrollTo(0, 0);
  }
}

zoomButton.addEventListener('click', (event) => {
  setZoom(!viewport.classList.contains('expanded'), event.detail ? event : null);
});
zoomLabel.addEventListener('click', () => setZoom(!viewport.classList.contains('expanded')));

function paperImage(paper) {
  const { file, thumb, width, height, en, zh, number } = paper.figure;
  const label =
    language === 'zh'
      ? '放大图' + (number ? ' ' + number : '') + '，' + zh
      : 'Enlarge figure' + (number ? ' ' + number : '') + '. ' + en;
  return `<a href="${file}" class="paper-image" aria-haspopup="dialog"
             data-paper="${papers.indexOf(paper)}" aria-label="${escapeHTML(label)}">
            <img loading="lazy" src="${thumb || file}" width="${width}" height="${height}" alt="${escapeHTML(paper.figure[language])}">
            <svg width="18" height="18" aria-hidden="true"><use href="#zoom"/></svg>
          </a>`;
}

document.addEventListener('click', (event) => {
  const image = event.target.closest('.paper-image, .topic-figure, .note-photo');
  if (!image || !figure.showModal || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  const section = image.closest('.direction, .lab-notes li');
  const paper = papers[image.dataset.paper];
  const preview = image.querySelector('img');
  const heading = figure.querySelector('h2');
  heading.textContent = section ? section.querySelector('h3').textContent : paper.title;
  heading.lang = section ? document.documentElement.lang : 'en';
  const img = figure.querySelector('img');
  img.width = preview.getAttribute('width');
  img.height = preview.getAttribute('height');
  img.src = image.href;
  img.alt = preview.alt;
  figure.querySelector('.full-size').href = image.href;
  const number = paper?.figure.number;
  figure.querySelector('p').textContent =
    (number ? (language === 'zh' ? '图 ' + number + '　' : 'Figure ' + number + '. ') : '') + img.alt;
  figure.querySelector('.source-link').href = paper
    ? paper.figure.source
    : section.matches('.direction') ? 'sources.html#topics' : 'sources.html#news-photos';
  setZoom(false);
  figure.showModal();
  figure.scrollTop = 0;
});
figure.addEventListener('click', (event) => {
  if (event.target !== figure) return;
  const box = figure.getBoundingClientRect();
  if (
    event.clientX < box.left ||
    event.clientX > box.right ||
    event.clientY < box.top ||
    event.clientY > box.bottom
  )
    figure.close();
});

function supplementaryLinks(paper) {
  const labels = { Slide: '幻灯片', Poster: '海报', Video: '视频', Appendix: '附录' };
  const links = paper.links
    .filter(({ label }) => Object.hasOwn(labels, label))
    .map(
      ({ label, url }) =>
        `<a href="${escapeHTML(url)}" target="_blank" rel="noopener">${language === 'zh' ? labels[label] : label}</a>`,
    );
  return links.length ? `<div class="paper-links">${links.join('')}</div>` : '';
}
function authorLine(paper) {
  return escapeHTML(paper.authors).replace(/Yinpeng Dong(?:[#*])?/g, '<strong>$&</strong>');
}
function titleLink(paper) {
  const hint = paper.listing ? (language === 'zh' ? '作者论文目录' : 'Author listing') : '';
  return `<a href="${escapeHTML(paper.url)}" target="_blank" rel="noopener"${hint ? ` title="${escapeHTML(hint)}"` : ''}>${escapeHTML(paper.title)}</a>`;
}

function searchable(text) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}
const searchIndex = papers.map((p) =>
  searchable([p.title, p.shortTitle, p.authors, p.year, p.venue, p.shortVenue, p.award].join(' ')),
);

function render(animate = false) {
  const query = searchable(search.value.trim());
  const words = query.split(/\s+/);
  const result = papers.filter(
    (p, index) =>
      (yearSelect.value === 'All' || String(p.year) === yearSelect.value) &&
      words.every((word) => searchIndex[index].includes(word)),
  );

  const key = language + result.map((p) => p.title).join('|');
  if (renderedKey === key) return;
  renderedKey = key;
  list.replaceChildren();
  if (!result.length) {
    const empty = document.createElement('p');
    empty.className = 'empty';
    empty.setAttribute('role', 'status');
    empty.textContent =
      language === 'en'
        ? 'No matching publications. Try another keyword or reset the filters.'
        : '没有找到匹配的论文，请尝试其他关键词或重置筛选。';
    list.append(empty);
    return;
  }
  let currentYear;
  result.forEach((p, index) => {
    if (p.year !== currentYear) {
      currentYear = p.year;
      const heading = document.createElement('h2');
      heading.className = 'paper-year';
      heading.textContent = currentYear;
      list.append(heading);
    }
    const article = document.createElement('article');
    article.className = 'paper' + (animate && !reducedMotion.matches ? ' paper-enter' : '');
    article.style.setProperty('--item-index', Math.min(index, 7));
    const authors = authorLine(p);
    article.classList.toggle('illustrated', Boolean(p.figure));
    article.innerHTML = `
      ${p.figure ? paperImage(p) : ''}
      <div class="citation">
        <h3 lang="en">${titleLink(p)}</h3>
        <p class="authors" lang="en">${authors}</p>
        <div class="venue" lang="en">
          <span>${escapeHTML(p.venue)}</span>
          ${p.award ? `<span class="award">${escapeHTML(p.award)}</span>` : ''}
        </div>
        ${supplementaryLinks(p)}
      </div>`;
    list.append(article);
  });
}
function resetPapers(animate = false) {
  search.value = '';
  yearSelect.value = 'All';
  render(animate);
}
search.addEventListener('input', () => render(true));
yearSelect.addEventListener('change', () => render(true));
document.getElementById('reset-papers').addEventListener('click', () => resetPapers(true));
// Keep the landing page and the news archive in sync.
const news = [...document.querySelectorAll('.news-list article')];
const rednoteProfile = document.querySelector('.updates-footer .rednote-link').href;
for (const article of news) {
  const { rednoteTitle, rednoteUrl } = article.dataset;
  if (!rednoteTitle) continue;
  const source = document.createElement('div');
  source.className = 'note-source';
  const link = document.createElement('a');
  // A title fragment can highlight the card on the profile when the browser and page support it.
  const fragment = encodeURIComponent(rednoteTitle).replace(/-/g, '%2D');
  link.href = rednoteUrl || rednoteProfile + '#:~:text=' + fragment;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.dataset.en = rednoteUrl ? 'RedNote post' : 'RedNote profile';
  link.dataset.zh = rednoteUrl ? '小红书原文' : '小红书主页';
  link.textContent = link.dataset.en;
  const title = document.createElement('cite');
  title.lang = 'zh-CN';
  title.textContent = rednoteTitle;
  source.append(link, title);
  article.querySelector('div').append(source);
}

function renderNews() {
  const recent = document.getElementById('recent-news');
  recent.replaceChildren();
  for (const article of news.slice(0, 5)) {
    const anchor = document.createElement('a');
    anchor.href = '#news/' + article.dataset.story;
    const date = article.querySelector('time').cloneNode(true);
    const [year, month] = date.dateTime.split('-');
    date.textContent =
      language === 'zh'
        ? year + '.' + month
        : new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' }).format(
            new Date(+year, +month - 1),
          );
    const title = document.createElement('h3');
    const brief =
      (language === 'zh' ? article.dataset.briefZh : article.dataset.briefEn) ||
      article.querySelector('h3').textContent.trim();
    title.innerHTML = escapeHTML(brief)
      .replace(/STAR-PólyaMath/g, '<span>STAR-PólyaMath</span>')
      .replace(
        /((?:NeurIPS|ICML|ECCV|ICLR) [0-9]{4}|FAR\.AI|NSFC|国家自然科学基金|NeurIPS、AAAI 和 ICLR|NeurIPS, AAAI and ICLR)/g,
        '<strong>$1</strong>',
      )
      .replace(/(Spotlight|oral presentation|口头报告)/g, '<em>$1</em>');
    anchor.append(date, title);
    recent.append(anchor);
  }
}

const languageButton = document.getElementById('language');
function updateTitle() {
  const selected = nav.querySelector('[aria-current="page"]');
  document.title = 'T-STAR Lab | ' + selected.textContent.trim();
}

function setMenu(open) {
  nav.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', String(open));
  const labels = language === 'en' ? ['Open navigation', 'Close navigation'] : ['打开导航', '关闭导航'];
  menu.setAttribute('aria-label', labels[Number(open)]);
}
menu.addEventListener('click', () => {
  const open = !nav.classList.contains('open');
  setMenu(open);
  if (open) nav.querySelector('a').focus();
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    setMenu(false);
    menu.focus();
  }
});
function closeOutsideHeader(event) {
  if (nav.classList.contains('open') && !event.target.closest('header')) setMenu(false);
}
document.addEventListener('pointerdown', closeOutsideHeader);
document.addEventListener('focusin', closeOutsideHeader);
matchMedia('(max-width: 900px)').addEventListener('change', () => setMenu(false));

languageButton.addEventListener('click', () => {
  language = language === 'en' ? 'zh' : 'en';
  const en = language === 'en';
  document.documentElement.lang = en ? 'en' : 'zh-CN';
  document.querySelectorAll('[data-en]').forEach((el) => {
    el.replaceChildren();
    el.dataset[language].split('\\n').forEach((line, i) => {
      if (i) el.append(document.createElement('br'));
      el.append(document.createTextNode(line));
    });
  });
  languageButton.querySelector('span').textContent = en ? '中文' : 'EN';
  languageButton.setAttribute('aria-label', en ? '切换为中文' : 'Switch to English');
  search.placeholder = en ? 'Search publications' : '搜索论文';
  search.setAttribute('aria-label', search.placeholder);
  document
    .querySelectorAll('[data-aria-en]')
    .forEach((el) => el.setAttribute('aria-label', el.dataset[en ? 'ariaEn' : 'ariaZh']));
  document
    .querySelectorAll('[data-alt-en]')
    .forEach((el) => el.setAttribute('alt', el.dataset[en ? 'altEn' : 'altZh']));
  setMenu(false);
  renderNews();
  if (!document.getElementById('publications').hidden) render();
  updateTitle();
});

function showPage(initial = false) {
  if (!initial && figure.open) figure.close();
  const [pageName, slug] = location.hash.slice(1).split('/');
  const route = pageName === 'research' ? 'home' : pageName;
  const aliases = {
    reasoning: 'agents',
    evaluation: 'safety',
    risk: 'safety',
    robustness: 'safety',
    alignment: 'learning',
  };
  const section = route === 'home' && Object.hasOwn(aliases, slug) ? aliases[slug] : slug;
  const active = pages.find((page) => page.dataset.page === route) || pages[0];
  pages.forEach((page) => (page.hidden = page !== active));
  nav.querySelectorAll('a').forEach((anchor) => {
    if (anchor.hash === '#' + active.dataset.page) anchor.setAttribute('aria-current', 'page');
    else anchor.removeAttribute('aria-current');
  });
  setMenu(false);
  updateTitle();
  let target;
  if (route === 'people' && ['openings', 'students', 'teaching'].includes(section)) {
    target = document.getElementById(section);
  } else if (route === 'home' && (section || pageName === 'research')) {
    target =
      [...active.querySelectorAll('[data-area]')].find((item) => item.dataset.area === section) ||
      document.getElementById('directions');
    if (pageName === 'research')
      history.replaceState(null, '', '#home/' + (target.dataset.area || 'directions'));
  } else if (route === 'publications') {
    if (slug) history.replaceState(null, '', '#publications');
    resetPapers();
  } else if (route === 'news' && section) {
    target = news.find((item) => item.dataset.story === (section === 'glean' ? 'icml26' : section));
  } else if (route === 'about') {
    target = document.getElementById('about');
  }
  if (!initial) {
    const focusTarget = target || main;
    if (focusTarget !== main) focusTarget.tabIndex = -1;
    focusTarget.focus({ preventScroll: true });
  }
  if (target) target.scrollIntoView({ block: 'start' });
  else window.scrollTo({ top: 0, behavior: 'instant' });
}

document.addEventListener('click', (event) => {
  const anchor = event.target.closest('a[href^="#"]');
  if (!anchor || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey)
    return;
  event.preventDefault();
  if (anchor.hash === '#main') {
    setMenu(false);
    main.focus({ preventScroll: true });
    window.scrollTo(0, 0);
    return;
  }
  if (location.hash !== anchor.hash) history.pushState(null, '', anchor.hash);
  showPage();
});
window.addEventListener('hashchange', () => showPage());
function scrollBehavior() {
  return reducedMotion.matches ? 'instant' : 'smooth';
}
document.getElementById('back-to-top').addEventListener('click', () => {
  window.scrollTo({ top: 0, behavior: scrollBehavior() });
  main.focus({ preventScroll: true });
});
renderNews();
showPage(true);

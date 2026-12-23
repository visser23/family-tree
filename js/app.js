/* Router. Hash routes:
   #/                 the tree around the couple it starts from
   #/t/<id|a+b>       the tree around a person or a marriage
   #/f/<line>         one family's lines of descent
   #/p/<id>  #/u/<a>+<b>    the same, with the drawer open
   #/stories[/<ch>]   #/timeline   #/photos[/<id>]   #/search/<text> */
(function () {
  const FT = window.FT, D = FT.db, h = FT.h;
  const view = document.getElementById('view');
  const drawer = document.getElementById('drawer'), dbody = document.getElementById('drawer-body');
  const scrim = document.getElementById('scrim'), toTree = document.getElementById('drawer-tree');
  const narrow = window.matchMedia('(max-width: 699px)');
  const H = D.home;
  const HOME = { focus: H.focus, partner: H.partner };
  const FAMILIES = [['', 'Everyone'], ...Object.entries(D.streams)];
  document.querySelector('.mark').textContent = H.short;

  let page = null, spec = null, drawn = '', returnTo = null, closing = 0;

  function setNav(k) {
    document.querySelectorAll('[data-nav]').forEach((a) => {
      if (a.dataset.nav === k) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }

  // ------------------------------------------------------------------ the tree page
  function buildTreePage() {
    const chips = h('nav', { class: 'families', 'aria-label': 'Show one family' },
      FAMILIES.map(([k, name]) => h('a', { class: 's-' + (k || 'all'), href: k ? '#/f/' + k : '#/', 'data-f': k }, name)));
    const head = h('header', { class: 'treehead' });
    const host = h('div', { class: 'treehost' });
    const below = h('div');
    page = { el: h('div', { class: 'treepage' }, chips, head, host, below), chips, head, host, below };
    view.replaceChildren(page.el);
    drawn = '';
  }

  const specPath = (s) => (s.line ? '#/f/' + s.line : s.focus === H.focus && s.partner === H.partner ? '#/' : '#/t/' + s.focus + (s.partner ? '+' + s.partner : ''));
  const specTitle = (s) => (s.line ? H.lines[s.line].name : s.partner ? D.short(s.focus) + ' and ' + D.short(s.partner) : D.short(s.focus));
  const titled = (t) => (document.title = t + ' | ' + H.name);

  function showTree(next) {
    const fresh = !page || !page.el.isConnected;
    if (fresh) buildTreePage();
    spec = next;
    setNav('tree');
    const isHome = specPath(spec) === '#/';
    const key = specPath(spec) + FT.Tree.wide.matches;
    titled(isHome ? 'Family tree' : specTitle(spec));
    page.chips.querySelectorAll('a').forEach((a) => {
      if (a.dataset.f === (spec.line || '') && (spec.line || isHome)) {
        a.setAttribute('aria-current', 'true');
        a.parentNode.scrollTo({ left: a.offsetLeft - 40, behavior: 'auto' });
      } else a.removeAttribute('aria-current');
    });
    if (key === drawn) return;
    drawn = key;
    page.head.hidden = !!spec.line;
    if (!spec.line) {
      page.head.replaceChildren(
        h('h1', null, isHome ? 'Our family tree' : specTitle(spec)),
        isHome ? h('p', null, 'Tap anyone to read about them.') : h('a', { class: 'back', href: '#/' }, H.back));
    }
    page.below.replaceChildren(isHome ? FT.Detail.home() : FT.Detail.footer());
    const focusRow = FT.Tree.mount(page.host, spec);
    FT.reveal(page.el);
    // bring the chosen person into view, with a little of the generation above
    const top = !fresh && focusRow && !isHome ? Math.max(0, focusRow.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.36) : 0;
    window.scrollTo({ top, behavior: fresh || FT.reduced() ? 'auto' : 'smooth' });
  }

  // ------------------------------------------------------------------ the drawer
  function openDrawer(content, treeHref) {
    clearTimeout(closing);
    const wasHidden = drawer.hidden;
    if (wasHidden) returnTo = document.activeElement && document.activeElement.dataset.id;
    dbody.replaceChildren(content);
    dbody.scrollTop = 0;
    drawer.setAttribute('aria-labelledby', 'drawer-title');
    toTree.href = treeHref;
    toTree.hidden = !spec.line;
    drawer.hidden = false;
    drawer.getBoundingClientRect(); // start the slide from off screen
    document.body.classList.add('drawer-open');
    modal(narrow.matches);
    dbody.focus({ preventScroll: true });
  }

  function modal(on) {
    scrim.hidden = !on;
    view.inert = on;
    document.getElementById('bar').inert = on;
    document.body.classList.toggle('lock', on);
  }

  function hideDrawer() {
    if (drawer.hidden || !document.body.classList.contains('drawer-open')) return;
    document.body.classList.remove('drawer-open');
    modal(false);
    closing = setTimeout(() => (drawer.hidden = true), FT.reduced() ? 0 : 450);
    const back = returnTo && view.querySelector(`.card[data-id="${returnTo}"]`);
    if (back) back.focus({ preventScroll: true });
  }

  const close = () => location.replace(specPath(spec || HOME));

  document.getElementById('drawer-close').addEventListener('click', close);
  scrim.addEventListener('click', close);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !drawer.hidden && !document.querySelector('dialog[open]')) close();
  });
  narrow.addEventListener('change', () => { if (!drawer.hidden) modal(narrow.matches); });
  // swipe the drawer to the right to close it
  let sx = 0, sy = 0;
  drawer.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  drawer.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (dx > 70 && dx > Math.abs(dy) * 1.8 && !e.target.closest('.strip, .tablewrap')) close();
  }, { passive: true });

  // ------------------------------------------------------------------ routes
  function showPage(p, title) {
    page = null;
    view.replaceChildren(p.el);
    titled(title);
    window.scrollTo(0, 0);
    FT.reveal(p.el);
    if (p.after) requestAnimationFrame(() => p.after());
    else view.focus({ preventScroll: true });
  }

  const parse = (x) => {
    const [a, b] = String(x || '').split('+');
    if (b) return D.unionById(x) ? { focus: a, partner: b } : null;
    return D.people[a] ? { focus: a } : null;
  };

  function route() {
    const raw = location.hash.replace(/^#/, '') || '/';
    const [path, query] = raw.split('?');
    const [a, b] = path.split('/').filter(Boolean).map(decodeURIComponent);
    const sd = document.getElementById('search');
    if (sd.open) sd.close();
    const lb = document.getElementById('lightbox');
    if (lb.open) lb.close();

    // a person or marriage opens in the drawer; a family view stays put behind it
    if ((a === 'p' && D.people[b]) || (a === 'u' && b && D.unionById(b))) {
      const target = a === 'p' ? { focus: b } : parse(b);
      showTree(page && page.el.isConnected && spec && spec.line ? spec : target);
      return openDrawer(a === 'p' ? FT.Detail.person(b) : FT.Detail.union(D.unionById(b).id), '#/t/' + b);
    }
    if (a === 'search') {
      if (!view.firstChild) showTree(HOME);
      return FT.Search.open(b || '');
    }
    hideDrawer();
    if (!a) return showTree(HOME);
    if (a === 't' && parse(b)) return showTree(parse(b));
    if (a === 'f' && H.lines[b]) return showTree({ line: b });
    if (a === 'stories') { setNav('stories'); return showPage(FT.Pages.stories(b, query), b && D.chapterById[b] ? D.chapterById[b].short : 'Stories'); }
    if (a === 'timeline') { setNav('timeline'); return showPage(FT.Pages.timeline(query), 'Timeline'); }
    if (a === 'photos') { setNav('photos'); return showPage(FT.Pages.photos(b), 'Photographs'); }
    location.replace('#/');
  }

  // turning a phone or resizing a window changes how many generations fit
  FT.Tree.wide.addEventListener('change', () => { if (page && page.el.isConnected) showTree(spec); });

  FT.Pages.init();
  FT.Search.init();
  window.addEventListener('hashchange', route);
  route();
})();

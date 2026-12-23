/* Full-width pages: stories, timeline, photographs, and the lightbox. */
(function () {
  const FT = window.FT, D = FT.db, h = FT.h;

  // ------------------------------------------------------------------ lightbox
  const lb = {
    dlg: null, list: [], i: 0,
    init() {
      this.dlg = document.getElementById('lightbox');
      const q = (id) => document.getElementById(id);
      q('lb-close').onclick = () => this.dlg.close();
      q('lb-next').onclick = () => this.go(1);
      q('lb-prev').onclick = () => this.go(-1);
      this.dlg.addEventListener('click', (e) => { if (e.target === this.dlg) this.dlg.close(); });
      this.dlg.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight') this.go(1);
        if (e.key === 'ArrowLeft') this.go(-1);
      });
      this.dlg.addEventListener('close', () => { if (!document.body.classList.contains('drawer-open')) document.body.classList.remove('lock'); });
      // swipe left or right between pictures
      let x = 0, y = 0;
      this.dlg.addEventListener('touchstart', (e) => { x = e.touches[0].clientX; y = e.touches[0].clientY; }, { passive: true });
      this.dlg.addEventListener('touchend', (e) => {
        const dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y;
        if (this.list.length > 1 && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.6) this.go(dx < 0 ? 1 : -1);
      }, { passive: true });
    },
    open(list, i) { this.list = list; this.i = Math.max(0, i); this.show(); if (!this.dlg.open) this.dlg.showModal(); document.body.classList.add('lock'); },
    go(d) { this.i = (this.i + d + this.list.length) % this.list.length; this.show(); },
    show() {
      const id = this.list[this.i], im = D.images[id];
      const img = document.getElementById('lb-img');
      img.classList.remove('ready');
      img.onload = () => img.classList.add('ready');
      img.removeAttribute('src');
      FT.src(img, D.full(id).slice(6));
      img.alt = FT.alt(im.cap);
      document.getElementById('lb-cap').textContent = im.cap;
      document.getElementById('lb-credit').textContent = im.credit || '';
      const people = (D.imagePeople[id] || []).map((p) => h('a', { href: '#/p/' + p, onclick: () => this.dlg.close() }, D.short(p)));
      const unions = (D.imageUnions[id] || []).map((u) => { const [a, b] = u.split('+'); return h('a', { href: '#/u/' + u, onclick: () => this.dlg.close() }, D.short(a) + ' and ' + D.short(b)); });
      const all = [...people, ...unions], el = document.getElementById('lb-people');
      el.replaceChildren();
      if (all.length) {
        el.append('In the tree: ');
        all.forEach((a, n) => { if (n) el.append(', '); el.append(a); });
      }
      const full = document.getElementById('lb-full');
      full.removeAttribute('href');
      FT.url(D.full(id).slice(6)).then((u) => { if (this.list[this.i] === id) full.href = u; });
      full.textContent = `Open full size (${im.w} by ${im.h})`;
      const one = this.list.length < 2;
      document.getElementById('lb-prev').hidden = one;
      document.getElementById('lb-next').hidden = one;
    },
  };
  FT.lightbox = lb;

  // ------------------------------------------------------------------ stories
  const GROUPS = D.home.groups;

  function contents(active) {
    const groups = GROUPS.map(([g, name]) => {
        const chs = D.chapters.filter((c) => c.grp === g);
        const isOpen = chs.some((c) => c.id === active) || (!active && g === 'start');
        return h('details', { class: 'toc-g s-' + (g === 'start' || g === 'now' || g === 'evidence' ? 'other' : g), open: isOpen },
          h('summary', null, h('span', null, name), h('span', { class: 'plus', 'aria-hidden': 'true' })),
          h('ul', null, chs.map((c) => h('li', null, h('a', { href: '#/stories/' + c.id, 'aria-current': c.id === active ? 'page' : null }, c.short)))));
    });
    return h('nav', { class: 'toc', 'aria-label': 'Stories' },
      h('details', { class: 'toc-all', open: window.matchMedia('(min-width: 1001px)').matches },
        h('summary', null, h('span', null, 'All chapters'), h('span', { class: 'plus', 'aria-hidden': 'true' })),
        groups));
  }

  function cellNode(c, head) {
    const nodes = [];
    const pid = head === 0 ? D.byName[FT.norm(c.x.replace(/\s*\(.*?\)/g, '').trim())] || D.byName[FT.norm(c.x)] : null;
    if (c.x) nodes.push(pid ? h('a', { href: '#/p/' + pid }, c.x) : c.x);
    (c.img || []).forEach((im) => { if (D.images[im.id]) nodes.push(h('button', { type: 'button', class: 'photo cell', onclick: () => FT.lightbox.open([im.id], 0) }, h('img', { src: D.thumb(im.id), alt: '', loading: 'lazy' }))); });
    return nodes;
  }

  function block(b, i, chImgs) {
    const id = 'b' + i;
    switch (b.t) {
      case 'h2': return h('h2', { id }, b.x);
      case 'h3': return h('h3', { id }, b.x);
      case 'p': return h('p', { id }, b.x);
      case 'verified': return h('p', { id }, b.x.replace(/^✓\s*/, ''));
      case 'pending': return h('p', { id, class: 'note' }, b.x.replace(/^[▢●]\s*/, ''));
      case 'note': return h('p', { id, class: 'note' }, b.x);
      case 'img': {
        if (!D.images[b.id]) return null;
        return h('figure', { id, class: 'fig' }, h('button', { type: 'button', class: 'photo big', onclick: () => FT.lightbox.open(chImgs, chImgs.indexOf(b.id)),
          'aria-label': 'Open photograph' }, h('img', { src: D.thumb(b.id), alt: FT.alt(b.cap || D.images[b.id].cap), width: D.images[b.id].w, height: D.images[b.id].h, loading: 'lazy' })),
          h('figcaption', null, b.cap || D.images[b.id].cap));
      }
      case 'table':
        return h('div', { id, class: 'tablewrap' }, h('table', null,
          h('thead', null, h('tr', null, b.head.map((x) => h('th', { scope: 'col' }, x)))),
          h('tbody', null, b.rows.map((r) => h('tr', null, r.map((c, ci) => h('td', { 'data-label': ci ? b.head[ci] : null }, cellNode(c, ci))))))));
      default: return null;
    }
  }

  function storyIndex() {
    return h('div', { class: 'reader' },
      h('h1', null, 'Stories'),
      h('p', { class: 'lead' }, D.home.byline),
      GROUPS.map(([g, name]) => h('section', { class: 'blk', 'data-rise': '' }, h('h2', null, name),
        h('ul', { class: 'linklist big' }, D.chapters.filter((c) => c.grp === g).map((c) => h('li', null, h('a', { href: '#/stories/' + c.id }, c.short)))))));
  }

  function chapterPage(id, focusBlock) {
    const ch = D.chapterById[id];
    const imgs = ch.blocks.filter((b) => b.t === 'img' && D.images[b.id]).map((b) => b.id);
    const people = Object.values(D.people).filter((p) => (p.c || []).includes(id) && !p.live).slice(0, 14).map((p) => p.id);
    const idx = D.chapters.indexOf(ch), prev = D.chapters[idx - 1], next = D.chapters[idx + 1];
    return h('div', { class: 'reader' },
      h('h1', null, ch.short),
      h('p', { class: 'small' }, ch.full),
      people.length ? h('div', { class: 'who' }, h('p', { class: 'small' }, 'People in this chapter'), h('div', { class: 'chips' }, people.map((p) => FT.Detail.chip(p)))) : null,
      h('div', { class: 'body' }, ch.blocks.map((b, i) => block(b, i, imgs))),
      h('nav', { class: 'pager', 'aria-label': 'Chapters' },
        prev ? h('a', { href: '#/stories/' + prev.id }, h('span', { class: 'small' }, 'Previous'), h('span', null, prev.short)) : h('span'),
        next ? h('a', { class: 'next', href: '#/stories/' + next.id }, h('span', { class: 'small' }, 'Next'), h('span', null, next.short)) : h('span')));
  }

  function stories(id, q) {
    if (id && !D.chapterById[id]) id = null;
    const root = h('div', { class: 'page stories' + (id ? '' : ' index') },
      id ? contents(id) : null,
      id ? chapterPage(id) : storyIndex());
    return {
      el: root,
      after() {
        const m = /b=(\d+)/.exec(q || '');
        if (m) {
          const t = root.querySelector('#b' + m[1]);
          if (t) { t.scrollIntoView({ block: 'center' }); t.classList.add('flash'); }
        }
      },
    };
  }

  // ------------------------------------------------------------------ timeline
  function timeline(q) {
    const root = h('div', { class: 'page timeline' });
    const filters = [['all', 'Everything'], ...Object.entries(D.streams), ['other', 'World events']];
    const list = h('div', { class: 'tl' });
    let cur = 'all';
    const draw = () => {
      list.replaceChildren();
      const groups = [];
      D.events.filter((e) => cur === 'all' || e.s === cur).forEach((e) => {
        const d = Math.floor(e.y / 10) * 10;
        if (!groups.length || groups[groups.length - 1].d !== d) groups.push({ d, es: [] });
        groups[groups.length - 1].es.push(e);
      });
      if (!groups.length) list.append(h('p', { class: 'lead' }, 'Nothing in this line yet.'));
      groups.forEach((g) => list.append(h('section', { class: 'decade-g' },
        h('h2', { class: 'decade' }, g.d + 's'),
        h('div', { class: 'evs' }, g.es.map((e) => h('article', { class: 'ev s-' + e.s, id: 'e' + e.o, 'data-rise': '' },
          h('p', { class: 'when' }, e.d),
          h('p', null, e.x),
          e.p.length ? h('div', { class: 'chips' }, e.p.map((p) => FT.Detail.chip(p))) : null))))));
      FT.reveal(list);
    };
    const bar = h('div', { class: 'filters', role: 'group', 'aria-label': 'Show one family line' },
      filters.map(([k, name]) => h('button', { type: 'button', class: 's-' + k, 'aria-pressed': String(k === cur), 'data-k': k,
        onclick: (e) => { cur = k; bar.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === k))); draw(); } }, name)));
    root.append(h('header', { class: 'page-head' }, h('h1', null, 'Timeline'),
      h('p', { class: 'lead' }, 'Family dates alongside world events, from the 1500s to today.')), bar, list);
    draw();
    return {
      el: root,
      after() {
        const m = /e=(\d+)/.exec(q || '');
        const t = m && root.querySelector('#e' + m[1]);
        if (t) { t.classList.add('in'); t.scrollIntoView({ block: 'center' }); t.classList.add('flash'); }
      },
    };
  }

  // ------------------------------------------------------------------ photographs
  function photos(openId) {
    const ids = Object.keys(D.images);
    const root = h('div', { class: 'page photos' },
      h('header', { class: 'page-head' }, h('h1', null, 'Photographs'),
        h('p', { class: 'lead' }, 'Photographs, documents and keepsakes from four families.')),
      h('div', { class: 'wall' }, ids.map((id) => {
        const im = D.images[id];
        return h('figure', { class: 'cell', 'data-rise': '' },
          photoThumb(id, ids),
          h('figcaption', null, short(im.cap)));
      })));
    return { el: root, after() { if (openId && D.images[openId]) lb.open(ids, ids.indexOf(openId)); } };
  }
  const short = (s) => FT.alt(s);
  function photoThumb(id, list) {
    const im = D.images[id];
    return h('button', { type: 'button', class: 'photo', 'aria-label': 'Open photograph: ' + short(im.cap), onclick: () => lb.open(list, list.indexOf(id)) },
      h('img', { src: D.thumb(id), alt: '', width: im.w, height: im.h, loading: 'lazy' }));
  }

  FT.Pages = { stories, timeline, photos, init: () => lb.init() };
})();

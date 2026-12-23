/* What the side drawer shows about a person or a marriage, and the parts below the home tree. */
(function () {
  const FT = window.FT, D = FT.db, h = FT.h;

  const paras = (s) => String(s || '').split(/\n\n+/).filter(Boolean).map((t) => h('p', null, t));

  function chip(id, note) {
    const p = D.people[id];
    if (!p) return null;
    return h('a', { class: 'chip s-' + p.l, href: '#/p/' + id },
      h('span', { class: 'nm' }, p.ghost ? p.n : D.short(id)),
      D.life(p) ? h('span', { class: 'dt' }, D.life(p)) : null,
      note ? h('span', { class: 'dt' }, note) : null);
  }
  const chipRow = (ids, cls) => h('div', { class: 'chips ' + (cls || '') }, ids.map((i) => chip(i)));

  function photoBtn(id, list, cls) {
    const im = D.images[id];
    const alt = FT.alt(im.cap);
    return h('button', { type: 'button', class: 'photo ' + (cls || ''), 'aria-label': 'Open photograph: ' + alt,
      onclick: () => FT.lightbox.open(list, list.indexOf(id)) },
      h('img', { src: D.thumb(id), alt, width: im.w, height: im.h, loading: 'lazy' }));
  }
  function figure(id, list) {
    return h('figure', { class: 'fig' }, photoBtn(id, list, 'big'), h('figcaption', null, FT.alt(D.images[id].cap))); // full caption is in the viewer
  }

  const section = (title, ...kids) => h('section', { class: 'blk' }, h('h3', null, title), kids);

  function storyLinks(ids) {
    const list = (ids || []).filter((c) => D.chapterById[c]);
    if (!list.length) return null;
    return section('Read more',
      h('ul', { class: 'linklist' }, list.map((c) =>
        h('li', null, h('a', { href: '#/stories/' + c }, D.chapterById[c].short)))));
  }

  // ------------------------------------------------------------------ person
  function person(id) {
    const p = D.people[id];
    const root = h('article', { class: 'panel s-' + p.l });
    const imgs = (p.i || []).filter((i) => D.images[i]);

    root.append(h('header', { class: 'phead' },
      p.av ? h('span', { class: 'face photo-face' }, h('img', { src: D.avatar(id), alt: '', width: 200, height: 200 })) : null,
      h('h2', { id: 'drawer-title' }, p.n),
      p.t ? h('p', { class: 'lead' }, p.t) : null,
      lifeList(p)));

    if (p.s) root.append(h('section', { class: 'blk prose first' }, paras(p.s)));
    if (imgs[0]) root.append(figure(imgs[0], imgs));
    if (imgs.length > 1) root.append(h('div', { class: 'strip' }, imgs.slice(1).map((i) => photoBtn(i, imgs))));

    const { f, m } = D.par(id), sp = D.spouses(id), kids = D.kids(id), sib = D.siblings(id);
    const fam = [];
    if (f || m) {
      fam.push(h('h4', null, 'Parents'));
      fam.push(chipRow([f, m].filter(Boolean)));
    }
    if (sp.length) {
      fam.push(h('h4', null, sp.length > 1 ? 'Marriages' : 'Marriage'));
      sp.forEach((s) => {
        const u = D.union(id, s);
        const ev = u && u.ev && u.ev[0];
        const when = ev ? [ev[0], ev[1]].filter(Boolean).join(', ') : '';
        fam.push(h('div', { class: 'pair' }, chip(s), h('a', { class: 'knotlink', href: '#/u/' + D.uid(id, s) }, when ? 'Married ' + when : 'About this marriage')));
      });
    }
    if (kids.length) { fam.push(h('h4', null, 'Children')); fam.push(chipRow(kids)); }
    if (sib.length) { fam.push(h('h4', null, 'Brothers and sisters')); fam.push(chipRow(sib)); }
    if (fam.length) root.append(section('Family', fam));

    if (p.f && p.f.length) {
      root.append(section('Details', h('dl', { class: 'facts' }, p.f.map(([k, v]) => [h('dt', null, k), h('dd', null, v)]))));
    }
    if (p.rn && p.rn.length) {
      root.append(h('details', { class: 'notes blk' },
        h('summary', null, h('span', null, D.home.notes), h('span', { class: 'plus', 'aria-hidden': 'true' })),
        p.rn.map((r) => h('div', { class: 'note' },
          h('h4', null, r.n, r.d ? h('span', { class: 'dt' }, ' ' + r.d) : null),
          r.x.map((t) => h('p', null, t))))));
    }
    root.append(storyLinks(p.c) || '');
    return root;
  }

  function lifeList(p) {
    if (p.live || p.ghost) return null;
    const rows = [];
    if (p.b || p.bp) rows.push(['Born', [p.b, p.bp].filter(Boolean).join(', ')]);
    if (p.d || p.dp) rows.push(['Died', [p.d, p.dp].filter(Boolean).join(', ')]);
    if (!rows.length) return null;
    return h('dl', { class: 'facts' }, rows.map(([k, v]) => [h('dt', null, k), h('dd', null, v)]));
  }

  // ------------------------------------------------------------------ marriage
  function union(uid) {
    const u = D.unionById(uid);
    const [a, b] = uid.split('+');
    const root = h('article', { class: 'panel' });
    const first = u && u.ev && u.ev[0];
    root.append(h('header', { class: 'phead' },
      h('h2', { id: 'drawer-title' }, D.short(a) + ' and ' + D.short(b)),
      first && first[0] ? h('p', { class: 'lead' }, 'Married ' + [first[0], first[1]].filter(Boolean).join(', ')) : null,
      chipRow([a, b])));
    const imgs = ((u && u.i) || []).filter((i) => D.images[i]);
    if (u && u.s) root.append(h('section', { class: 'blk prose first' }, paras(u.s)));
    if (imgs[0]) root.append(figure(imgs[0], imgs));
    if (imgs.length > 1) root.append(h('div', { class: 'strip' }, imgs.slice(1).map((i) => photoBtn(i, imgs))));
    const evs = ((u && u.ev) || []).filter((e) => e.some(Boolean));
    if (evs.length) {
      root.append(section('Dates and places', h('dl', { class: 'facts' }, evs.map(([d, pl, note]) => [
        h('dt', null, d || 'Place'),
        h('dd', null, [pl, note].filter(Boolean).join('. ')),
      ]))));
    }
    const kids = D.unionKids(a, b);
    if (kids.length) root.append(section('Children', chipRow(kids)));
    root.append(storyLinks(u && u.c) || '');
    return root;
  }

  // ------------------------------------------------------------------ below the trees
  function home() {
    const H = D.home;
    const album = H.album.filter((i) => D.images[i]);
    return h('div', { class: 'below' },
      h('section', { class: 'blk', 'data-rise': '' },
        h('h2', null, 'Stories to start with'),
        h('ul', { class: 'storycards' }, H.stories.filter(([id]) => D.people[id]).map(([id, t]) =>
          h('li', null, h('a', { class: 's-' + D.people[id].l, href: '#/p/' + id }, FT.Tree.face(id), h('span', null, t)))))),
      h('section', { class: 'blk', 'data-rise': '' },
        h('h2', null, 'From the album'),
        h('div', { class: 'mosaic' }, album.map((i) => photoBtn(i, album))),
        h('p', null, h('a', { class: 'btn quiet', href: '#/photos' }, 'All ' + Object.keys(D.images).length + ' photographs'))),
      footer());
  }

  function footer() {
    return h('footer', { class: 'foot' },
      h('p', { class: 'wordmark' }, D.home.name),
      h('p', null, D.home.credit),
      h('p', null, h('button', { type: 'button', class: 'btn quiet', onclick: () => FT.lock() }, 'Sign out on this device')));
  }

  FT.Detail = { person, union, home, footer, chip };
})();

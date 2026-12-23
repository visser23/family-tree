/* The tree, top to bottom: older generations above, children below. It scrolls like any page.
   FT.Tree.person(spec) draws the people around one person or couple.
   FT.Tree.family(line) draws one family's lines of descent. */
(function () {
  const FT = window.FT, D = FT.db, h = FT.h;
  const SVG = 'http://www.w3.org/2000/svg';
  const wide = window.matchMedia('(min-width: 900px)');

  // ------------------------------------------------------------------ cards
  const initials = (id) => {
    const p = D.people[id];
    if (p.ghost) return '\u2026';
    const w = D.short(id).replace(/[“"].*?[”"]|,.*| of .*/g, '').split(/\s+/).filter((x) => /^\p{Lu}/u.test(x) && !/^(Sir|Rev\.?|Mrs|The)$/.test(x));
    return w.length ? w[0][0] + (w.length > 1 ? w[w.length - 1][0] : '') : '?';
  };

  function face(id) {
    const p = D.people[id];
    return h('span', { class: 'face' + (p.av ? ' photo-face' : ''), 'aria-hidden': 'true' },
      p.av ? h('img', { src: D.avatar(id), alt: '', width: 200, height: 200 }) : initials(id));
  }

  const has = (n, one, many) => n + ' ' + (n === 1 ? one : many);

  function card(id, size, opts = {}) {
    const p = D.people[id];
    const { f, m } = D.par(id);
    const kids = opts.kidsHint ? D.kids(id).length : 0;
    return h('a', { class: ['card', size, 's-' + p.l, opts.more && (f || m) ? 'more-up' : '', opts.direct ? 'direct' : ''].join(' '), href: '#/p/' + id, 'data-id': id },
      face(id),
      h('span', { class: 'nm' }, p.k || (p.ghost ? p.n : D.short(id))),
      D.life(p) ? h('span', { class: 'dt' }, D.life(p)) : null,
      kids ? h('span', { class: 'dt kids-hint' }, has(kids, 'child', 'children')) : null);
  }
  const unknown = (size) => h('div', { class: 'card unknown ' + size },
    h('span', { class: 'face', 'aria-hidden': 'true' }, '?'), h('span', { class: 'nm' }, 'Not known'));

  function knot(a, b, withYear) {
    const u = D.union(a, b);
    const when = (u && u.ev && u.ev[0] && u.ev[0][0]) || '';
    const year = withYear && /\d{4}/.exec(when);
    const label = `Marriage of ${D.short(a)} and ${D.short(b)}${when ? ', ' + when : ''}`;
    return h('a', { class: 'knot' + (year ? ' year' : ''), href: '#/u/' + D.uid(a, b), 'aria-label': label, title: label }, year ? year[0] : '');
  }

  // two parents (either may be unknown) with the marriage dot between them
  function couple(a, b, size, opts = {}) {
    const one = (id) => (id ? card(id, size, opts) : unknown(size));
    return h('div', { class: 'couple size-' + size }, one(a), a && b ? knot(a, b, opts.year) : h('span', { class: 'gap' }), one(b));
  }

  // ------------------------------------------------------------------ around a person or a couple
  const born = (id) => +((/\d{4}/.exec(D.people[id].b || '') || [9999])[0]);
  const byAge = (ids) => [...ids].sort((a, b) => born(a) - born(b));

  function childPanels(focus, partner) {
    if (partner) return [{ with: partner, kids: D.unionKids(focus, partner) }].filter((g) => g.kids.length);
    const used = new Set();
    const groups = D.spouses(focus).map((s) => {
      const kids = D.unionKids(focus, s);
      kids.forEach((k) => used.add(k));
      return { with: s, kids };
    });
    groups.push({ with: null, kids: D.kids(focus).filter((k) => !used.has(k)) });
    return groups.filter((g) => g.kids.length);
  }

  function personView({ focus, partner }) {
    const roots = partner ? [focus, partner] : [focus];
    // how far up fits: four faces across on a phone, eight on a wide screen
    const depth = (wide.matches ? 3 : 2) - (partner ? 1 : 0);
    const links = [];
    const rows = [];

    const focusRow = h('div', { class: 'gen gen-focus' });
    const focusCards = {};
    let focusCouple = null;
    if (partner) {
      focusCouple = couple(focus, partner, 'l', { year: true });
      focusRow.append(focusCouple);
      [...focusCouple.querySelectorAll('.card')].forEach((c) => (focusCards[c.dataset.id] = c));
    } else {
      const me = card(focus, 'l');
      focusCards[focus] = me;
      // one partner sits to the right; with two, the first sits to the left so each dot is beside its couple
      const sp = D.spouses(focus);
      if (sp.length > 1) focusRow.append(card(sp[0], 'm'), knot(focus, sp[0], true), me);
      else focusRow.append(me);
      sp.slice(sp.length > 1 ? 1 : 0).forEach((s) => focusRow.append(knot(focus, s, true), card(s, 'm')));
    }

    let below = roots.map((id) => ({ id, el: focusCards[id] }));
    for (let d = 1; d <= depth; d++) {
      const above = [];
      const row = h('div', { class: 'gen gen-up', style: { gridTemplateColumns: `repeat(${roots.length * 2 ** (d - 1)}, minmax(0, 1fr))` } });
      let any = false;
      below.forEach((slot) => {
        const par = slot.id ? D.par(slot.id) : {};
        if (!par.f && !par.m) {
          row.append(h('span'));
          above.push({}, {});
          return;
        }
        any = true;
        const c = couple(par.f, par.m, d === 1 ? 'm' : 's', { more: d === depth, year: d === 1 });
        row.append(c);
        links.push({ from: c, to: slot.el, line: D.people[slot.id].l });
        const [a, b] = c.querySelectorAll('.card');
        above.push({ id: par.f, el: a }, { id: par.m, el: b });
      });
      if (!any) break;
      rows.unshift(row);
      below = above;
    }
    rows.push(focusRow);

    const panels = childPanels(focus, partner);
    if (panels.length) {
      const kidsRow = h('div', { class: 'gen gen-kids' }, panels.map((g) => {
        const n = g.kids.length;
        const title = panels.length > 1 && g.with ? `With ${D.short(g.with)}` : n === 1 ? 'Their child' : 'Their children';
        const panel = h('section', { class: 'kids', 'aria-label': title },
          h('h2', null, title),
          h('div', { class: 'kidgrid' }, byAge(g.kids).map((k) => card(k, 's', { kidsHint: true }))));
        const from = partner ? focusCouple : g.with ? focusRow.querySelector(`.knot[href="#/u/${D.uid(focus, g.with)}"]`) : focusCards[focus];
        links.push({ from, to: panel, line: D.people[g.kids[0]].l });
        return panel;
      }));
      rows.push(kidsRow);
    }
    return { rows, links, focusRow };
  }

  // ------------------------------------------------------------------ one family, top to bottom
  function familyView(line) {
    const info = D.home.lines[line];
    const shown = new Set(), told = new Set();
    const spines = info.spines.map(([title, path]) => {
      const steps = path.map((id, i) => {
        const next = path[i + 1];
        const par = next ? D.par(next) : null;
        const mate = par ? (par.f === id ? par.m : par.f) : D.spouses(id)[0];
        const kids = mate ? D.unionKids(id, mate) : D.kids(id);
        [id, mate].forEach((x) => x && shown.add(x));
        const pair = h('div', { class: 'step', 'data-rise': '' },
          mate ? couple(id, mate, 'm', { year: true }) : h('div', { class: 'couple solo' }, card(id, 'm')));
        // where two lines of descent meet, the children are listed only the first time
        const uid = mate ? D.uid(id, mate) : id;
        const again = told.has(uid);
        told.add(uid);
        if (again || !kids.filter((k) => k !== next).length) return pair;
        kids.forEach((k) => shown.add(k));
        pair.append(h('div', { class: 'kids compact' },
          h('div', { class: 'kidgrid' }, byAge(kids).map((k) => card(k, 'xs', { direct: k === next })))));
        return pair;
      });
      return h('section', { class: 'spine s-' + line }, info.spines.length > 1 ? h('h2', null, title) : null, steps);
    });
    const rest = byAge(Object.keys(D.people).filter((id) => D.people[id].l === line && !shown.has(id)));
    return h('div', { class: 'familyview' },
      h('header', { class: 'family-head s-' + line },
        h('h1', null, info.name),
        h('p', { class: 'lead' }, info.text),
        h('p', { class: 'small' }, info.from),
        info.pic && D.images[info.pic] ? h('img', { class: 'family-pic', src: D.thumb(info.pic), alt: FT.alt(D.images[info.pic].cap), width: D.images[info.pic].w, height: D.images[info.pic].h }) : null),
      h('div', { class: 'spines' }, spines),
      rest.length ? h('section', { class: 'kids elsewhere' }, h('h2', null, 'Also in this family'), h('div', { class: 'kidgrid' }, rest.map((k) => card(k, 's')))) : null);
  }

  // ------------------------------------------------------------------ drawing and movement
  let canvas = null, svg = null, links = [];

  function drawLinks(animate) {
    if (!canvas || !canvas.isConnected) return;
    const o = canvas.getBoundingClientRect();
    const box = (el) => {
      // layout position, not the in-flight animated one
      let x = 0, y = 0;
      for (let n = el; n && n !== canvas; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
      return { x, y, w: el.offsetWidth, h: el.offsetHeight };
    };
    svg.setAttribute('width', o.width);
    svg.setAttribute('height', canvas.offsetHeight);
    svg.replaceChildren();
    const path = (d, cls) => {
      const p = document.createElementNS(SVG, 'path');
      p.setAttribute('d', d);
      p.setAttribute('class', cls);
      p.setAttribute('pathLength', '1');
      svg.append(p);
    };
    // the marriage bar between two people
    canvas.querySelectorAll('.knot').forEach((k) => {
      const a = k.previousElementSibling, b = k.nextElementSibling;
      const fa = a && a.querySelector('.face'), fb = b && b.querySelector('.face');
      if (!fa || !fb) return;
      const A = box(fa), B = box(fb), K = box(k);
      const y = K.y + K.h / 2;
      if (Math.abs(A.y + A.h / 2 - y) < A.h && Math.abs(B.y + B.h / 2 - y) < B.h) path(`M${A.x + A.w + 4} ${y}H${B.x - 4}`, 'bar-line');
    });
    links.forEach(({ from, to, line }) => {
      // panels that have wrapped below another panel are named for their parent instead of joined by a line
      if (to.classList.contains('kids') && to.offsetTop > to.parentNode.firstChild.offsetTop) return;
      const a = box(from), b = box(to);
      const k = from.classList.contains('knot') ? from : from.classList.contains('couple') ? from.querySelector('.knot, .gap') : null;
      const K = k ? box(k) : null;
      const H = box(from.closest('.couple, .gen-focus') || from);
      const x1 = K ? K.x + K.w / 2 : a.x + a.w / 2;
      const y0 = K ? K.y + K.h / 2 : a.y + a.h;
      const x2 = b.x + b.w / 2, y2 = b.y - 4;
      const y1 = Math.min(H.y + H.h, y2 - 12);
      const mid = (y1 + y2) / 2;
      path(`M${x1} ${y0}V${y1}C${x1} ${mid} ${x2} ${mid} ${x2} ${y2}`, 's-' + line + (animate ? ' draw' : ''));
    });
  }

  const observer = 'ResizeObserver' in window ? new ResizeObserver(() => requestAnimationFrame(() => drawLinks(false))) : null;

  // where each face was, so that it can glide to its new place
  function snapshot(host) {
    const m = new Map();
    host.querySelectorAll('.card[data-id]').forEach((c) => m.set(c.dataset.id, c.querySelector('.face').getBoundingClientRect()));
    return m;
  }

  function glide(host, was) {
    if (FT.reduced() || !host.animate) return;
    let fresh = 0;
    host.querySelectorAll('.card').forEach((c) => {
      const old = was.get(c.dataset.id);
      const now = c.querySelector('.face').getBoundingClientRect();
      if (old && old.width) {
        const dx = old.left + old.width / 2 - now.left - now.width / 2, dy = old.top + old.height / 2 - now.top - now.height / 2;
        c.animate([{ transform: `translate(${dx}px,${dy}px) scale(${old.width / now.width})` }, { transform: 'none' }], { duration: 620, easing: 'cubic-bezier(.22,.8,.2,1)' });
      } else if (now.top < window.innerHeight * 1.2) {
        c.animate([{ opacity: 0, transform: 'translateY(16px) scale(.92)' }, { opacity: 1, transform: 'none' }], { duration: 500, delay: 90 + 35 * Math.min(fresh++, 14), easing: 'cubic-bezier(.22,.8,.2,1)', fill: 'backwards' });
      }
    });
  }

  // Replace what is in host with a new tree, gliding any face that stays.
  function mount(host, spec) {
    const was = snapshot(host);
    if (observer && canvas) observer.unobserve(canvas);
    canvas = null;
    links = [];
    let focusRow = null;
    if (spec.line) host.replaceChildren(familyView(spec.line));
    else {
      const view = personView(spec);
      svg = document.createElementNS(SVG, 'svg');
      svg.setAttribute('class', 'links-svg');
      svg.setAttribute('aria-hidden', 'true');
      canvas = h('div', { class: 'tree' });
      canvas.append(svg, ...view.rows);
      links = view.links;
      focusRow = view.focusRow;
      host.replaceChildren(canvas);
      drawLinks(!FT.reduced());
      if (observer) observer.observe(canvas);
    }
    glide(host, was);
    return focusRow;
  }

  if (document.fonts) document.fonts.ready.then(() => drawLinks(false));
  FT.Tree = { mount, redraw: () => drawLinks(false), wide, face, card };
})();

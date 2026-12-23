/* Search. Words are matched anywhere inside the text. * stands for any run of letters and ? for one letter.
   Several words must all appear in the same entry. "Quoted words" match as a phrase. */
(function () {
  const FT = window.FT, D = FT.db, h = FT.h, norm = FT.norm;
  let docs = null;

  function build() {
    docs = [];
    const add = (kind, title, text, url, extra) => docs.push({ kind, title, text, n: norm(text), nt: norm(title), url, ...extra });
    Object.values(D.people).forEach((p) => {
      if (p.ghost) return;
      const rn = (p.rn || []).map((r) => r.n + ' ' + r.d + ' ' + r.x.join(' ')).join(' ');
      add('People', p.n, [p.t, p.s, (p.f || []).map((f) => f.join(' ')).join(' '), p.live ? '' : [p.b, p.bp, p.d, p.dp].filter(Boolean).join(' '), rn].filter(Boolean).join(' \u2022 '), '#/p/' + p.id, { line: p.l, life: D.life(p) });
    });
    D.unions.forEach((u) => {
      const t = D.short(u.a) + ' and ' + D.short(u.b);
      add('Marriages', t, [u.s, (u.ev || []).map((e) => e.join(' ')).join(' ')].filter(Boolean).join(' \u2022 '), '#/u/' + u.id);
    });
    D.chapters.forEach((c) => {
      c.blocks.forEach((b, i) => {
        let text = '';
        if (b.t === 'table') text = b.rows.map((r) => r.map((x) => x.x).join(' | ')).join(' \u2022 ');
        else if (b.t === 'img') text = b.cap || '';
        else text = b.x || '';
        if (text.length < 12) return;
        if (b.t === 'table') b.rows.forEach((r) => { const t = r.map((x) => x.x).join(' | '); if (t.length > 12) add('Stories', c.short, t, '#/stories/' + c.id + '?b=' + i); });
        else add('Stories', c.short, text, '#/stories/' + c.id + '?b=' + i);
      });
    });
    D.events.forEach((e) => add('Timeline', e.d, e.x, '#/timeline?e=' + e.o));
    Object.values(D.images).forEach((im) => add('Photographs', FT.alt(im.cap), im.cap, '#/photos/' + im.id, { img: im.id }));
  }

  // "aldw*" "mayflower" ? -> list of RegExp tests over normalised text
  function compile(q) {
    const toks = [];
    const re = /"([^"]+)"|(\S+)/g;
    let m;
    while ((m = re.exec(q))) toks.push(norm(m[1] || m[2]));
    return toks.filter(Boolean).map((t) => {
      const src = t.split('').map((c) => (c === '*' ? '\\S*' : c === '?' ? '\\S' : c.replace(/[.+^${}()|[\]\\]/g, '\\$&'))).join('');
      return new RegExp(src, 'g');
    });
  }

  function run(q) {
    if (!docs) build();
    const res = compile(q);
    if (!res.length) return [];
    const out = [];
    docs.forEach((d) => {
      let score = 0;
      for (const r of res) {
        r.lastIndex = 0;
        const inTitle = new RegExp(r.source).test(d.nt);
        const inText = new RegExp(r.source).test(d.n);
        if (!inTitle && !inText) return;
        score += inTitle ? 6 : 1;
      }
      if (d.kind === 'People') score += 3;
      out.push({ d, score });
    });
    return out.sort((a, b) => b.score - a.score);
  }

  function snippet(d, res) {
    const t = d.text;
    const n = d.n;
    let at = -1;
    for (const r of res) { const m = new RegExp(r.source).exec(n); if (m) { at = m.index; break; } }
    let start = Math.max(0, at - 70), end = Math.min(t.length, at + 150);
    if (at < 0) { start = 0; end = 180; }
    let s = t.slice(start, end);
    // the normalised text has the same length as the original in all but rare cases, so offsets line up
    const frag = document.createDocumentFragment();
    if (start > 0) frag.append('\u2026');
    const ns = norm(s), hits = [];
    res.forEach((r) => { const rg = new RegExp(r.source, 'g'); let m; while ((m = rg.exec(ns)) && m[0]) hits.push([m.index, m.index + m[0].length]); });
    hits.sort((a, b) => a[0] - b[0]);
    let pos = 0;
    hits.forEach(([a, b]) => { if (a < pos) return; frag.append(s.slice(pos, a), h('mark', null, s.slice(a, b))); pos = b; });
    frag.append(s.slice(pos));
    if (end < t.length) frag.append('\u2026');
    return frag;
  }

  const KINDS = ['People', 'Marriages', 'Stories', 'Timeline', 'Photographs'];

  function render(q, box) {
    box.replaceChildren();
    if (!q.trim()) {
      box.append(h('div', { class: 'tips' },
        h('p', { class: 'lead' }, 'Search for a name, a place or any word.'),
        h('p', null, 'Use * for any run of letters and ? for a single letter. Several words must all appear in the same entry. Put quotes around a phrase.'),
        h('div', { class: 'chips ex' }, D.home.examples.map((e) => h('button', { type: 'button', class: 'chip s-other', onclick: () => { const i = document.getElementById('q'); i.value = e; i.dispatchEvent(new Event('input')); i.focus(); } }, h('span', { class: 'nm' }, e))))));
      return;
    }
    const res = compile(q);
    const hits = run(q);
    if (!hits.length) { box.append(h('p', { class: 'none' }, 'Nothing matches \u201c' + q + '\u201d. Try fewer words, or use * to cover different spellings.')); return; }
    box.append(h('p', { class: 'count' }, hits.length + (hits.length === 1 ? ' match' : ' matches')));
    KINDS.forEach((k) => {
      const g = hits.filter((x) => x.d.kind === k);
      if (!g.length) return;
      const shown = g.slice(0, 6);
      const sec = h('section', { class: 'rg' }, h('h2', null, k, h('span', { class: 'dt' }, ' ' + g.length)));
      const ul = h('ul', null);
      const item = ({ d }) => h('li', null, h('a', { href: d.url, 'data-close': '' },
        d.img ? h('img', { src: D.thumb(d.img), alt: '', width: 56, height: 56, loading: 'lazy' }) : null,
        h('span', { class: 'ttl' }, d.title, d.life ? h('span', { class: 'dt' }, ' ' + d.life) : null),
        h('span', { class: 'snip' }, snippet(d, res))));
      shown.forEach((x) => ul.append(item(x)));
      sec.append(ul);
      if (g.length > shown.length) {
        const more = h('button', { type: 'button', class: 'plain', onclick: () => { g.slice(6, 60).forEach((x) => ul.append(item(x))); more.remove(); } }, 'Show ' + Math.min(54, g.length - 6) + ' more');
        sec.append(more);
      }
      box.append(sec);
    });
  }

  const Search = {
    init() {
      const dlg = document.getElementById('search'), input = document.getElementById('q'), box = document.getElementById('results');
      const go = FT.debounce(() => { render(input.value, box); box.scrollTop = 0; }, 90);
      input.addEventListener('input', go);
      document.getElementById('open-search').addEventListener('click', () => Search.open());
      document.getElementById('close-search').addEventListener('click', () => dlg.close());
      dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); const a = e.target.closest('a[data-close]'); if (a) dlg.close(); });
      dlg.addEventListener('close', () => document.body.classList.remove('lock'));
      document.addEventListener('keydown', (e) => {
        if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) && !dlg.open) { e.preventDefault(); Search.open(); }
      });
      Search.dlg = dlg; Search.input = input; Search.box = box;
      render('', box);
    },
    open(q) {
      const { dlg, input, box } = Search;
      if (!dlg.open) dlg.showModal();
      document.body.classList.add('lock');
      if (q != null) { input.value = q; render(q, box); }
      input.focus(); input.select();
    },
    run, compile,
  };
  FT.Search = Search;
})();

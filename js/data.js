/* Indexes over the data files. All relationships are derived from each person's parents. */
(function () {
  const FT = window.FT;
  const D = (FT.db = {});
  D.people = FT.family.people;
  D.unions = FT.family.unions;
  D.images = FT.images;
  D.chapters = FT.chapters;
  D.events = FT.timeline;
  D.chapterById = Object.fromEntries(D.chapters.map((c) => [c.id, c]));

  D.streams = FT.family.home.streams;

  const unionByPair = {};
  D.unions.forEach((u) => {
    unionByPair[u.a + '+' + u.b] = u;
    unionByPair[u.b + '+' + u.a] = u;
  });
  D.union = (a, b) => unionByPair[a + '+' + b] || null;
  D.unionById = (id) => {
    const [a, b] = id.split('+');
    return unionByPair[a + '+' + b] || null;
  };
  D.uid = (a, b) => (D.union(a, b) ? D.union(a, b).id : a + '+' + b);

  // parents: those in the records first, family tradition (pu) where there are none
  D.par = (id) => {
    const p = D.people[id];
    if (!p) return { f: null, m: null };
    const set = (p.p || []).some(Boolean) ? p.p : p.pu || [];
    return { f: set[0] || null, m: set[1] || null };
  };

  const kidsOf = {};
  Object.keys(D.people).forEach((id) => {
    const { f, m } = D.par(id);
    [f, m].forEach((x) => x && (kidsOf[x] = kidsOf[x] || []).push(id));
  });
  D.kids = (id) => kidsOf[id] || [];
  D.unionKids = (a, b) => D.kids(a).filter((k) => {
    const { f, m } = D.par(k);
    return (f === a && m === b) || (f === b && m === a);
  });

  // partners in the order unions were written, then anyone who shares children without a recorded union
  D.spouses = (id) => {
    const out = [];
    D.unions.forEach((u) => {
      if (u.a === id) out.push(u.b);
      else if (u.b === id) out.push(u.a);
    });
    D.kids(id).forEach((k) => {
      const { f, m } = D.par(k);
      const o = f === id ? m : m === id ? f : null;
      if (o && !out.includes(o)) out.push(o);
    });
    return out;
  };

  D.siblings = (id) => {
    const { f, m } = D.par(id);
    const set = new Set();
    [f, m].forEach((x) => x && D.kids(x).forEach((k) => k !== id && set.add(k)));
    return [...set];
  };

  // ---- display helpers
  const yearOf = (s) => {
    if (!s) return '';
    const m = String(s).match(/(c\.\s?)?(early |mid-|late )?\d{4}s?|before \d{4}/i);
    return m ? m[0] : '';
  };
  D.life = (p) => {
    if (!p || p.ghost || p.unk) return '';
    if (p.live) return 'Living';
    const b = yearOf(p.b), d = yearOf(p.d);
    if (b && d) return b + '\u2013' + d;
    if (b) return 'Born ' + b;
    if (d) return 'Died ' + d;
    return '';
  };
  D.name = (id) => (D.people[id] ? D.people[id].n : id);
  D.short = (id) => D.name(id).replace(/\s*\(.*?\)/g, '');
  // image id -> people who carry it, for the photograph pages
  D.imagePeople = {};
  Object.values(D.people).forEach((p) =>
    (p.i || []).forEach((i) => (D.imagePeople[i] = D.imagePeople[i] || []).push(p.id))
  );
  D.imageUnions = {};
  D.unions.forEach((u) => (u.i || []).forEach((i) => (D.imageUnions[i] = D.imageUnions[i] || []).push(u.id)));

  // pictures are encrypted; h() and FT.src resolve these references
  D.thumb = (id) => 'vault:thumb/' + id;
  D.full = (id) => 'vault:full/' + id;
  D.avatar = (pid) => 'vault:avatar/' + pid;
  D.home = FT.family.home;

  // name -> person id, for linking names inside the research tables
  D.byName = {};
  Object.values(D.people).forEach((p) => {
    if (p.ghost || p.unk) return;
    D.byName[FT.norm(p.n)] = p.id;
    D.byName[FT.norm(D.short(p.id))] = D.byName[FT.norm(D.short(p.id))] || p.id;
  });
})();

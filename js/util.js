/* Small helpers. Everything on the page is built with h(), which never parses HTML,
   so text from the data files cannot inject markup. */
(function () {
  const FT = (window.FT = window.FT || {});

  // h('a', {href: '#/', class: 'x'}, 'text', childNode, [more])
  FT.h = function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const k in attrs) {
        const v = attrs[k];
        if (v === false || v == null) continue;
        if (k === 'class') el.className = v;
        else if (k === 'text') el.textContent = v;
        else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
        else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
        else if (k === 'src' && String(v).startsWith('vault:')) FT.src(el, v.slice(6), attrs.loading === 'lazy');
        else el.setAttribute(k, v === true ? '' : v);
      }
    }
    const add = (c) => {
      if (c == null || c === false) return;
      if (Array.isArray(c)) c.forEach(add);
      else el.append(c.nodeType ? c : document.createTextNode(String(c)));
    };
    kids.forEach(add);
    return el;
  };

  // lower-case, accent-free, curly quotes flattened: used for every search comparison
  FT.norm = (s) =>
    String(s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201c\u201d]/g, '"')
      .replace(/[\u2013\u2014]/g, '-')
      .toLowerCase();

  // first sentence of a caption, for alt text; does not stop at "c." in dates
  FT.alt = (cap) => {
    const m = String(cap || '').match(/^.*?(?<!\b(?:c|C|St|Mr|Mrs|Dr|Mt|No|Rev|Col|Capt|Wm|Jas))[.!?](?=\s+[A-Z“"‘']|$)/);
    const t = (m ? m[0] : cap || '').replace(/\s+/g, ' ').trim();
    return t.length > 140 ? t.slice(0, 137).trimEnd() + '\u2026' : t;
  };

  FT.debounce = (fn, ms) => {
    let t;
    return (...a) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...a), ms);
    };
  };

  FT.reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Reveal-on-scroll for the parts of a page. Content is visible without script (class added by script only).
  FT.reveal = function (root) {
    const items = root.querySelectorAll('[data-rise]');
    if (FT.reduced() || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('in');
            io.unobserve(e.target);
          }
        }),
      { rootMargin: '0px 0px -8% 0px' }
    );
    let n = 0;
    items.forEach((el) => {
      el.style.setProperty('--d', (n++ % 5) * 70 + 'ms');
      el.classList.add('rise');
      io.observe(el);
    });
  };
})();

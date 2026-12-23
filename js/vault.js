/* The lock. Every name, story and photograph is AES-GCM encrypted at publish time; the password
   derives the key (PBKDF2, SHA-256). Nothing shipped with the site contains the password, and without it
   there is nothing readable to get at. The app scripts load only after the data has decrypted. */
(function () {
  const FT = window.FT;
  const APP = ['data', 'tree', 'detail', 'pages', 'search', 'app'];
  const gate = document.getElementById('gate');
  let key = null, files = {}, meta = null;
  const cache = new Map();

  // ---- remembered key: a non-extractable CryptoKey in IndexedDB, never the password
  const store = (mode, fn) => new Promise((ok, no) => {
    const open = indexedDB.open('family-history', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('k');
    open.onerror = () => no(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction('k', mode), req = fn(tx.objectStore('k'));
      tx.oncomplete = () => ok(req.result);
      tx.onerror = () => no(tx.error);
    };
  });
  const recall = () => store('readonly', (s) => s.get('key')).catch(() => null);
  const forget = () => store('readwrite', (s) => s.delete('key')).catch(() => {});

  async function derive(password) {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
    const salt = Uint8Array.from(meta.salt.match(/../g), (h) => parseInt(h, 16));
    return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: meta.iterations }, base,
      { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  }

  async function fetchBytes(url) {
    const r = await fetch(url, url.endsWith('.bin') && !url.endsWith('data.bin') ? {} : { cache: 'no-cache' });
    if (!r.ok) throw new Error('load ' + url + ' ' + r.status);
    return r.arrayBuffer();
  }
  const decrypt = (k, buf) => crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12) }, k, buf.slice(12));

  // ---- pictures
  FT.url = (ref) => {
    if (!cache.has(ref)) {
      const [name, type] = files[ref];
      const p = fetchBytes('vault/' + name).then((b) => decrypt(key, b)).then((b) => URL.createObjectURL(new Blob([b], { type })));
      p.catch(() => cache.delete(ref));
      cache.set(ref, p);
    }
    return cache.get(ref);
  };
  const near = 'IntersectionObserver' in window && new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { near.unobserve(e.target); fill(e.target); }
  }), { rootMargin: '600px' });
  const fill = (img) => {
    const ref = img.dataset.ref;
    FT.url(ref).then((u) => { if (img.dataset.ref === ref) img.src = u; }).catch((e) => console.warn(ref, e));
  };
  FT.src = (img, ref, lazy) => {
    img.dataset.ref = ref;
    if (lazy && near) near.observe(img); else fill(img);
  };

  // ---- opening
  async function open(k) {
    const data = JSON.parse(new TextDecoder().decode(await decrypt(k, await fetchBytes('vault/data.bin'))));
    key = k;
    files = data.files;
    Object.assign(FT, { family: data.family, images: data.images, chapters: data.chapters, timeline: data.timeline });
    gate.hidden = true;
    document.body.classList.remove('locked');
    for (const name of APP) {
      const s = document.createElement('script');
      s.src = 'js/' + name + '.js';
      s.async = false;
      document.body.append(s);
    }
  }

  FT.lock = async () => { await forget(); location.hash = ''; location.reload(); };

  function ask() {
    const form = document.getElementById('gate-form'), pw = document.getElementById('gate-pw');
    const msg = document.getElementById('gate-msg'), show = document.getElementById('gate-show');
    gate.hidden = false;
    show.addEventListener('click', () => {
      const hidden = pw.type === 'password';
      pw.type = hidden ? 'text' : 'password';
      show.textContent = hidden ? 'Hide' : 'Show';
      show.setAttribute('aria-pressed', String(hidden));
    });
    let busy = false;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (busy || !pw.value) return;
      busy = true;
      msg.textContent = 'Opening\u2026';
      try {
        const k = await derive(pw.value);
        await open(k);
        if (document.getElementById('gate-keep').checked) await store('readwrite', (s) => s.put(k, 'key')).catch(() => {});
      } catch (err) {
        // a wrong password fails AES-GCM authentication with OperationError
        msg.textContent = err.name === 'OperationError' ? 'That password did not work. Check the capital letters and symbols.' : 'Something went wrong loading the site. Check your connection and try again.';
        if (err.name !== 'OperationError') console.warn(err);
        busy = false;
        pw.select();
      }
    });
    pw.focus();
  }

  (async () => {
    if (!window.crypto || !crypto.subtle) {
      gate.hidden = false;
      document.getElementById('gate-msg').textContent = 'This browser can only open the site over a secure (https) address.';
      return;
    }
    meta = await (await fetch('vault/meta.json', { cache: 'no-cache' })).json();
    const saved = await recall();
    if (saved) {
      try { return await open(saved); } catch (e) { if (e.name === 'OperationError') await forget(); }
    }
    ask();
  })().catch((e) => {
    console.warn(e);
    gate.hidden = false;
    document.getElementById('gate-msg').textContent = 'The site could not load. Check your connection and refresh.';
  });
})();

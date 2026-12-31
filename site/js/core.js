// Shared helpers, tool registry, home page and navigation.
(function () {
  const T = window.Tools = { list: [], handoff: null };
  const esc = T.esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  T.add = (t) => T.list.push(t);
  T.MM = 72 / 25.4;                                  // PDF points per mm
  T.px = (mm, dpi) => Math.round(mm / 25.4 * dpi);   // pixels for a printed length
  T.num = (el, def) => { const v = parseFloat(el.value); return Number.isFinite(v) ? v : def; };

  // Paper sizes in mm
  T.PAPER = { 'A3': [297, 420], 'A4': [210, 297], 'A5': [148, 210], 'Letter': [215.9, 279.4], '4 × 6 in': [101.6, 152.4], '5 × 7 in': [127, 177.8] };

  const libs = {};
  T.lib = (n) => libs[n] || (libs[n] = new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = 'vendor/' + n + '.js';
    s.onload = ok; s.onerror = () => { delete libs[n]; no(new Error('A part of this tool could not load. Check your internet and try again.')); };
    document.head.appendChild(s);
  }));

  T.save = async (data, filename) => {
    const blob = data instanceof Blob ? data : new Blob([data]);
    if (window.claude && window.claude.use) {        // only inside the Claude preview
      const d = await window.claude.use('downloads');
      if (d) { await d.save({ filename, data: blob }); return; }
    }
    if (T.saved) T.saved(blob, filename);            // offers "Save to my account" (account.js)
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  };
  T.toBlob = (cv, type, q) => new Promise((ok, no) => cv.toBlob((b) => b ? ok(b) : no(new Error('This image is too large for your browser to process.')), type, q));

  // Browser JPEGs carry no print size. Write the DPI into the JFIF header.
  T.jpegAt = async (cv, dpi) => {
    const b = new Uint8Array(await (await T.toBlob(cv, 'image/jpeg', 0.95)).arrayBuffer());
    if (b[2] === 0xff && b[3] === 0xe0) { b[13] = 1; b[14] = b[16] = dpi >> 8; b[15] = b[17] = dpi & 255; }
    return b;
  };
  T.openImage = async (file) => {
    try { return await createImageBitmap(file); }
    catch (e) { throw new Error(`"${file.name}" could not be opened. Use a JPG, PNG or WebP image.` + (/\.hei[cf]$/i.test(file.name) ? ' iPhone HEIC photos need to be saved as JPG first.' : '')); }
  };

  T.say = (el, text, kind) => { el.innerHTML = ''; if (!text) return; const d = document.createElement('div'); d.className = 'msg ' + (kind || ''); d.setAttribute('role', 'status'); d.textContent = text; el.appendChild(d); };
  // Runs a button's work, disables it meanwhile, shows any error.
  T.busy = async (btn, msg, fn) => {
    btn.disabled = true; T.say(msg, 'Working…');
    try { const r = await fn(); T.say(msg, r || ''); }
    catch (e) { T.say(msg, (e && e.message) || 'Something went wrong. Please try again.', 'bad'); }
    btn.disabled = false;
  };

  T.drop = (el, { label, accept, multiple, onFiles }) => {
    el.className = 'drop';
    el.innerHTML = `<p>${esc(label)}</p><button type="button" class="primary">Choose file${multiple ? 's' : ''}</button><input type="file" hidden ${accept ? `accept="${accept}"` : ''} ${multiple ? 'multiple' : ''}>`;
    const input = el.querySelector('input');
    el.querySelector('button').onclick = () => input.click();
    input.onchange = () => { const f = [...input.files]; input.value = ''; if (f.length) onFiles(f); };
    el.ondragover = (e) => { e.preventDefault(); el.classList.add('over'); };
    el.ondragleave = () => el.classList.remove('over');
    el.ondrop = (e) => { e.preventDefault(); el.classList.remove('over'); const f = [...e.dataTransfer.files]; if (f.length) onFiles(multiple ? f : f.slice(0, 1)); };
  };

  // ---- pages ----
  const GROUPS = ['Print', 'Fix my file', 'Convert', 'Create', 'Books & boxes', 'Get ideas', 'For print shops'];
  const POPULAR = ['photo-sheet', 'image-to-pdf', 'remove-background', 'sticker', 'qr-code', 'book-spine', 'file-check', 'idea-finder'];
  const BOTH = new Set(['file-check', 'file-fix', 'add-bleed', 'crop-marks', 'compress', 'ocr', 'black-white', 'print-order', 'sheet-layout', 'ink-coverage', 'poster-split', 'mockup']);
  const kind = (f) => /\.pdf$/i.test(f.name) || f.type === 'application/pdf' ? 'pdf' : /\.(svg|ai|eps)$/i.test(f.name) ? 'svg' : /\.(docx|xlsx|csv|pptx?|doc|xls)$/i.test(f.name) ? 'office' : f.type.startsWith('image/') || /\.hei[cf]$/i.test(f.name) ? 'image' : '';
  const can = (t, k) => t.takes === k || (BOTH.has(t.id) && (k === 'pdf' || k === 'image')) || (k === 'office' && t.id === 'manuscript');
  // Addresses: real pages (/sticker/) once built with build.js, #sticker when opened as it is.
  const PATHS = document.documentElement.dataset.paths === '1', BASE = PATHS ? new URL(document.baseURI).pathname : '';
  if (PATHS) document.querySelector('base').href = BASE;   // keep files loading from the right folder after the address changes
  T.href = (id) => PATHS ? BASE + (id === 'home' ? '' : id + '/') : '#' + id;
  T.go = (id) => { if (!PATHS) { if (location.hash === '#' + id) show(); else location.hash = id; return; } history.pushState(null, '', T.href(id)); show(); };
  const here = () => PATHS ? decodeURIComponent(location.pathname.slice(BASE.length)).replace(/\/(index\.html)?$/, '') : location.hash.slice(1);
  T.pages = []; T.page = (t) => T.pages.push(t);     // pages that are not tools: account, privacy, terms
  const link = (t) => `<a class="tool" href="${T.href(t.id)}"><b>${esc(t.title)}</b><span class="small">${esc(t.desc)}</span></a>`;
  T.search = (q) => { const words = q.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !/^(the|and|for|my|to|of|in|on|is|it|with|want|need|make|how|can|print)$/.test(w)); return T.list.map((t) => { const a = t.title.toLowerCase(), b = (t.words + ' ' + t.desc).toLowerCase(); const n = words.filter((w) => a.includes(w) || b.includes(w)).length; return [n && words.reduce((s, w) => s + (a.includes(w) ? 3 : 0) + (b.includes(w) ? 1 : 0), (n - 1) * 5), t]; }).filter((x) => x[0]).sort((x, y) => y[0] - x[0]).map((x) => x[1]); };

  function home(main) {
    main.innerHTML = `
      <h1>What do you want to print?</h1>
      <p class="muted">${T.list.length} free tools for anyone who prints. Add a file, type what you need, or pick from the list.</p>
      <div class="find">
        <div id="hd"></div>
        <label class="f" style="margin:0">Or tell us what you need
          <input id="hq" type="search" placeholder="e.g. passport photo, wedding card, box size" autocomplete="off"></label>
        <div id="hr" style="margin-top:12px" aria-live="polite"></div>
      </div>
      <h2 style="margin-top:28px">Popular</h2><div class="pop">${POPULAR.map((i) => link(T.list.find((t) => t.id === i))).join('')}</div>
      <div class="groups">${GROUPS.map((g) => `<section><h2>${esc(g)}</h2><ul>${T.list.filter((t) => t.group === g).map((t) => `<li><a href="${T.href(t.id)}">${esc(t.title)}</a></li>`).join('')}</ul></section>`).join('')}</div>`;
    const out = main.querySelector('#hr'), q = main.querySelector('#hq');
    T.drop(main.querySelector('#hd'), { label: 'Drop a photo, PDF, Word or Excel file here', multiple: true, onFiles(files) {
      const ks = new Set(files.map(kind)), k = [...ks][0], l = ks.size === 1 && k ? T.list.filter((t) => can(t, k)) : [];
      if (!l.length) { T.handoff = null; return T.say(out, ks.size > 1 ? 'Please add one type of file at a time.' : 'We can’t open that type of file. Try a photo, PDF, SVG, Word or Excel file.', 'bad'); }
      T.handoff = files;
      out.innerHTML = `<p><b>${files.length === 1 ? esc(files[0].name) : files.length + ' files'}</b> ready. What would you like to do?</p><div class="picks">${l.map((t) => `<a class="btn" href="${T.href(t.id)}">${esc(t.title)}</a>`).join('')}</div>`;
    } });
    q.oninput = () => {
      if (q.value.trim().length < 2) { out.innerHTML = ''; return; }
      const hit = T.search(q.value).slice(0, 4);
      if (hit.length) out.innerHTML = hit.map(link).join(''); else out.innerHTML = `<div class="msg">We don’t have a tool for that yet. Try <a href="${T.href('idea-finder')}">What should I print?</a> for ideas.</div>`;
    };
  }

  // Help text under each tool. The same words are in the page itself for search engines.
  T.about = (t) => {
    const a = (window.ABOUT || {})[t.id]; if (!a) return '';
    const near = T.list.filter((x) => x.group === t.group && x.id !== t.id), i = T.list.indexOf(t) % Math.max(1, near.length), rel = [...near.slice(i), ...near.slice(0, i)].slice(0, 4);
    return `<section class="about"><h2>${esc(a.h)}</h2><p>${esc(a.p)}</p><ol>${a.s.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>${a.q.map(([q, r]) => `<h3>${esc(q)}</h3><p>${esc(r)}</p>`).join('')}<h3>Related tools</h3><p>${rel.map((x) => `<a href="${T.href(x.id)}">${esc(x.title)}</a>`).join(' · ')}</p></section>`;
  };
  function show() {
    const id = here(), t = T.list.find((x) => x.id === id) || T.pages.find((x) => x.id === id), main = document.getElementById('main'), tool = T.list.includes(t);
    document.title = t ? `${tool && window.ABOUT && ABOUT[id] ? ABOUT[id].h : t.title} – ${SITE.name}` : `${SITE.name}: free tools for printing`;
    main.innerHTML = '';
    if (!t) { T.handoff = null; home(main); return; }
    const files = T.handoff; T.handoff = null;
    main.innerHTML = `<p><a href="${T.href('home')}">← All tools</a></p><h1>${esc(t.title)}</h1>${t.desc ? `<p class="muted">${esc(t.desc)}</p>` : ''}<div id="tool"></div>${tool ? '<div id="keep" aria-live="polite"></div>' : ''}
      ${tool && SITE.orderUrl ? `<p><a class="btn" href="${esc(SITE.orderUrl)}">Order this print</a></p>` : ''}${tool ? T.about(t) : ''}`;
    t.render(main.querySelector('#tool'), files);
    if (tool && T.count) T.count(id, 'open');
    scrollTo(0, 0);
  }
  if (PATHS) {
    addEventListener('popstate', show);
    addEventListener('click', (e) => { const a = e.target.closest && e.target.closest('a[href]'); if (!a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || a.target || a.origin !== location.origin || a.hash || !a.pathname.startsWith(BASE)) return; const id = a.pathname.slice(BASE.length).replace(/\/$/, ''); if (id && !T.list.some((t) => t.id === id) && !T.pages.some((t) => t.id === id)) return; e.preventDefault(); T.go(id || 'home'); });
  } else addEventListener('hashchange', show);
  addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-name]').forEach((e) => { e.textContent = SITE.name; }); document.querySelectorAll('[data-go]').forEach((e) => { e.href = T.href(e.dataset.go); });
    if (PATHS && /^#[a-z0-9-]+$/.test(location.hash) && T.list.some((t) => '#' + t.id === location.hash)) history.replaceState(null, '', T.href(location.hash.slice(1)));   // old #links still work
    show();
  });
  T.current = here;
})();

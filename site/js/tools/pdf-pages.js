// Merge, split, rotate, reorder PDF pages
Tools.add({
  id: 'pdf-pages', group: 'Convert', takes: 'pdf', title: 'Merge, split and arrange PDF',
  desc: 'Join PDFs, pull out pages, rotate, delete or reorder them.',
  words: 'combine join separate extract rotate delete remove reorder organise pages',
  render(el, files) {
    const T = Tools; let pages = [], drag = null;
    el.innerHTML = `<div id="d"></div><div id="m"></div><div id="work" hidden>
      <div class="row" style="margin-bottom:12px"><button class="primary" id="all">Download all as one PDF</button><button id="some" disabled>Download ticked pages</button><button id="each">Split into single pages (ZIP)</button><button id="clear">Start again</button></div>
      <div id="r"></div><p class="small muted">Drag pages or use the arrows to reorder. Tick pages to pull them out.</p><div class="tiles" id="t"></div></div>`;
    const $ = (i) => el.querySelector('#' + i);
    T.drop($('d'), { label: 'Add one or more PDFs', accept: 'application/pdf,.pdf', multiple: true, onFiles: load });
    async function load(fs) {
      T.say($('m'), 'Opening…'); const bad = [];
      try { await T.lib('pdf-lib'); } catch (e) { return T.say($('m'), e.message, 'bad'); }
      for (const f of fs) {
        try {
          const bytes = new Uint8Array(await f.arrayBuffer()), doc = await PDFLib.PDFDocument.load(bytes), src = { doc, bytes, name: f.name };
          for (let i = 0; i < doc.getPageCount(); i++) pages.push({ src, i, rot: 0, sel: false, pic: null });
        } catch (e) { bad.push(/encrypt/i.test(e.message) ? `"${f.name}" is password-protected. Remove the password first.` : `"${f.name}" could not be opened as a PDF.`); }
      }
      T.say($('m'), bad.join(' '), 'bad'); draw(); thumbs();
    }
    let running = false;
    async function thumbs() {
      if (running) return; running = true;
      try {
        await T.lib('pdfjs'); let p;
        while (el.isConnected && (p = pages.find((x) => !x.pic && !x.fail))) {
          try {
            p.src.view = p.src.view || pdfjsLib.getDocument({ data: p.src.bytes.slice(), isEvalSupported: false, verbosity: 0 }).promise;
            const pg = await (await p.src.view).getPage(p.i + 1), v0 = pg.getViewport({ scale: 1 }), v = pg.getViewport({ scale: 220 / Math.max(v0.width, v0.height) }), c = document.createElement('canvas');
            c.width = Math.ceil(v.width); c.height = Math.ceil(v.height); await pg.render({ canvasContext: c.getContext('2d'), viewport: v }).promise; p.pic = c.toDataURL('image/jpeg', .8);
            const n = pages.indexOf(p), box = n >= 0 && $('t').children[n]; if (box) box.querySelector('.pic').innerHTML = pic(p);
          } catch (e) { p.fail = true; }
        }
      } catch (e) { /* page numbers still work without pictures */ }
      running = false;
    }
    const pic = (p) => p.pic ? `<img src="${p.pic}" alt="" draggable="false" style="transform:rotate(${p.rot}deg)">` : `<span class="muted">Page ${p.i + 1}</span>`;
    function draw() {
      $('work').hidden = !pages.length; $('some').disabled = !pages.some((p) => p.sel);
      $('t').innerHTML = pages.map((p, n) => `<div class="tile${p.sel ? ' sel' : ''}" draggable="true" data-n="${n}"><div class="pic">${pic(p)}</div><label class="c small" style="justify-content:center"><input type="checkbox" data-n="${n}" ${p.sel ? 'checked' : ''}> Page ${n + 1}</label><div class="name muted" title="${T.esc(p.src.name)}">${T.esc(p.src.name)}, p${p.i + 1}</div>
        <div class="acts"><button data-a="l" data-n="${n}" aria-label="Move page ${n + 1} earlier" ${n ? '' : 'disabled'}>←</button><button data-a="r" data-n="${n}" aria-label="Move page ${n + 1} later" ${n < pages.length - 1 ? '' : 'disabled'}>→</button><button data-a="t" data-n="${n}" aria-label="Rotate page ${n + 1}">↻</button><button data-a="x" data-n="${n}" aria-label="Delete page ${n + 1}">✕</button></div></div>`).join('');
    }
    const to = (a, b) => pages.splice(b, 0, pages.splice(a, 1)[0]);
    $('t').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; const n = +b.dataset.n, a = b.dataset.a; if (a === 'x') pages.splice(n, 1); else if (a === 't') pages[n].rot = (pages[n].rot + 90) % 360; else to(n, a === 'l' ? n - 1 : n + 1); draw(); };
    $('t').onchange = (e) => { pages[+e.target.dataset.n].sel = e.target.checked; draw(); };
    $('t').ondragstart = (e) => { const t = e.target.closest('.tile'); if (t) { drag = +t.dataset.n; e.dataTransfer.setData('text/plain', ''); } };
    $('t').ondragover = (e) => { if (drag !== null) e.preventDefault(); };
    $('t').ondrop = (e) => { e.preventDefault(); const t = e.target.closest('.tile'); if (t && drag !== null) to(drag, +t.dataset.n); drag = null; draw(); };
    $('t').ondragend = () => { drag = null; };
    $('clear').onclick = () => { pages = []; T.say($('m'), ''); T.say($('r'), ''); draw(); };
    async function make(list) {
      const out = await PDFLib.PDFDocument.create(), by = new Map(); list.forEach((p) => by.set(p.src, [...(by.get(p.src) || []), p]));
      const got = new Map(); for (const [s, ps] of by) (await out.copyPages(s.doc, ps.map((p) => p.i))).forEach((c, k) => got.set(ps[k], c));
      list.forEach((p) => { const c = got.get(p); c.setRotation(PDFLib.degrees((c.getRotation().angle + p.rot) % 360)); out.addPage(c); });
      return out.save();
    }
    const pdf = async (list, name) => T.save(new Blob([await make(list)], { type: 'application/pdf' }), name);
    $('all').onclick = () => T.busy($('all'), $('r'), () => pdf(pages, 'combined.pdf'));
    $('some').onclick = () => T.busy($('some'), $('r'), () => pdf(pages.filter((p) => p.sel), 'pages.pdf'));
    $('each').onclick = () => T.busy($('each'), $('r'), async () => { const fs = []; for (let i = 0; i < pages.length; i++) fs.push([`page-${String(i + 1).padStart(3, '0')}.pdf`, await make([pages[i]])]); await T.save(zip(fs), 'pages.zip'); });
    function zip(fs) {     // plain ZIP, no compression (PDFs are already compressed)
      const tab = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }), parts = [], dir = []; let at = 0;
      const crc = (b) => { let c = ~0; for (const x of b) c = tab[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
      const head = (sig, rest) => { const b = new Uint8Array(4 + rest.reduce((s, r) => s + r[0], 0)), v = new DataView(b.buffer); v.setUint32(0, sig, true); let p = 4; for (const [n, x] of rest) { n === 2 ? v.setUint16(p, x, true) : v.setUint32(p, x, true); p += n; } return b; };
      for (const [name, d] of fs) {
        const nm = new TextEncoder().encode(name), core = [[2, 20], [2, 0], [2, 0], [2, 0], [2, 0x21], [4, crc(d)], [4, d.length], [4, d.length], [2, nm.length], [2, 0]];
        parts.push(head(0x04034b50, core), nm, d); dir.push(head(0x02014b50, [[2, 20], ...core, [2, 0], [2, 0], [2, 0], [4, 0], [4, at]]), nm); at += 30 + nm.length + d.length;
      }
      const len = dir.reduce((s, x) => s + x.length, 0); return new Blob([...parts, ...dir, head(0x06054b50, [[2, 0], [2, 0], [2, fs.length], [2, fs.length], [4, len], [4, at], [2, 0]])], { type: 'application/zip' });
    }
    if (files) load(files);
  }
});

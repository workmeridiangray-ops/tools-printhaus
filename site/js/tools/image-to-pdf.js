// Images to one PDF
Tools.add({
  id: 'image-to-pdf', group: 'Convert', takes: 'image', title: 'Image to PDF',
  desc: 'Turn one or many images into a single PDF, in the order you choose.',
  words: 'jpg jpeg png webp photo convert scan pdf',
  render(el, files) {
    const T = Tools; let items = [];
    el.innerHTML = `<div id="d"></div><div id="m"></div><div id="work" class="cols" hidden><div>
      <label class="f">Page size<select id="p"><option>A4</option><option>A5</option><option>A3</option><option>Letter</option><option value="">Same as image</option></select></label>
      <label class="f">Page direction<select id="o"><option value="auto">Match each image</option><option value="p">Portrait</option><option value="l">Landscape</option></select></label>
      <label class="f">Margin (mm)<input id="g" type="number" min="0" max="50" value="10"></label>
      <button class="primary" id="go">Download PDF</button><div id="r" style="margin-top:12px"></div></div>
      <div><h2>Pages</h2><div class="tiles" id="t"></div></div></div>`;
    const $ = (i) => el.querySelector('#' + i);
    T.drop($('d'), { label: 'Add images', accept: 'image/*', multiple: true, onFiles: load });
    async function load(fs) {
      const bad = [];
      for (const f of fs) { try { const b = await T.openImage(f); items.push({ f, w: b.width, h: b.height, url: URL.createObjectURL(f) }); b.close(); } catch (e) { bad.push(e.message); } }
      T.say($('m'), bad.join(' '), 'bad'); draw();
    }
    function draw() {
      $('work').hidden = !items.length;
      $('t').innerHTML = items.map((x, i) => `<div class="tile"><div class="pic"><img src="${x.url}" alt=""></div><div class="name">${i + 1}. ${T.esc(x.f.name)}</div><div class="acts" style="grid-template-columns:repeat(3,1fr)"><button data-a="l" data-i="${i}" aria-label="Move earlier" ${i ? '' : 'disabled'}>←</button><button data-a="r" data-i="${i}" aria-label="Move later" ${i < items.length - 1 ? '' : 'disabled'}>→</button><button data-a="x" data-i="${i}" aria-label="Remove">✕</button></div></div>`).join('');
    }
    $('t').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; const i = +b.dataset.i, a = b.dataset.a; if (a === 'x') URL.revokeObjectURL(items.splice(i, 1)[0].url); else { const j = a === 'l' ? i - 1 : i + 1; [items[i], items[j]] = [items[j], items[i]]; } draw(); };
    // Camera JPEGs can be stored sideways with a rotation flag that PDF ignores.
    function turned(b) {
      if (b[0] !== 0xff || b[1] !== 0xd8) return false; const v = new DataView(b.buffer, b.byteOffset, b.byteLength); let p = 2;
      while (p + 4 < b.length && b[p] === 0xff && b[p + 1] !== 0xda) {
        const len = v.getUint16(p + 2);
        if (b[p + 1] === 0xe1 && p + 18 < b.length && v.getUint32(p + 4) === 0x45786966) {
          const t = p + 10, le = v.getUint16(t) === 0x4949, d = t + v.getUint32(t + 4, le); if (d + 2 > b.length) return true;
          for (let i = 0, n = v.getUint16(d, le); i < n && d + 14 + i * 12 <= b.length; i++) if (v.getUint16(d + 2 + i * 12, le) === 0x112) return v.getUint16(d + 10 + i * 12, le) > 1;
        }
        p += 2 + len;
      }
      return false;
    }
    async function embed(doc, x) {
      const b = new Uint8Array(await x.f.arrayBuffer()), jpg = b[0] === 0xff && b[1] === 0xd8, png = b[0] === 0x89 && b[1] === 0x50;
      try { if (jpg && !turned(b)) return await doc.embedJpg(b); if (png) return await doc.embedPng(b); } catch (e) { /* redraw below */ }
      const bm = await T.openImage(x.f), c = document.createElement('canvas'); c.width = bm.width; c.height = bm.height;
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bm, 0, 0); bm.close();
      return doc.embedJpg(new Uint8Array(await (await T.toBlob(c, 'image/jpeg', .95)).arrayBuffer()));
    }
    $('go').onclick = () => T.busy($('go'), $('r'), async () => {
      if (!items.length) throw new Error('Add at least one image.'); await T.lib('pdf-lib'); const doc = await PDFLib.PDFDocument.create(), m = Math.min(50, Math.max(0, T.num($('g'), 0)));
      for (const x of items) {
        const im = await embed(doc, x), paper = T.PAPER[$('p').value];
        let W, H; if (paper) { [W, H] = paper; const o = $('o').value; if (o === 'l' || (o === 'auto' && x.w > x.h)) [W, H] = [H, W]; } else { W = x.w * 25.4 / 300 + 2 * m; H = x.h * 25.4 / 300 + 2 * m; }
        const k = Math.min((W - 2 * m) / x.w, (H - 2 * m) / x.h), w = x.w * k, h = x.h * k;
        doc.addPage([W * T.MM, H * T.MM]).drawImage(im, { x: (W - w) / 2 * T.MM, y: (H - h) / 2 * T.MM, width: w * T.MM, height: h * T.MM });
      }
      await T.save(new Blob([await doc.save()], { type: 'application/pdf' }), 'images.pdf'); return `Your PDF has ${items.length} ${items.length === 1 ? 'page' : 'pages'}.`;
    });
    if (files) load(files);
  }
});

// Building blocks shared by the tools: forms, PDF and image helpers, colour, spreadsheets.
(function () {
  const T = Tools, esc = T.esc, MM = T.MM;
  T.clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  T.el = (tag, props) => Object.assign(document.createElement(tag), props || {});
  T.canvas = (w, h) => T.el('canvas', { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
  T.stem = (f) => (f && f.name || 'file').replace(/\.[^.]+$/, '').replace(/[^\w\-]+/g, '-').slice(0, 60) || 'file';
  T.tick = () => new Promise((r) => setTimeout(r));
  T.inr = (n) => (n < 0 ? '–' : '') + '₹' + Math.abs(Number(n)).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  T.isPdf = (f) => /\.pdf$/i.test(f.name) || f.type === 'application/pdf';
  const store = T.store = { get(k, d) { try { return JSON.parse(localStorage.getItem('pt_' + k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('pt_' + k, JSON.stringify(v)); } catch (e) { /* private mode */ } } };

  T.SIZES = { 'A6': [105, 148], 'A5': [148, 210], 'A4': [210, 297], 'A3': [297, 420], 'A2': [420, 594], 'A1': [594, 841], 'Letter': [215.9, 279.4], 'Visiting card 89 × 51 mm': [89, 51], 'Postcard 6 × 4 in': [152.4, 101.6], 'Square 100 mm': [100, 100], '12 × 18 in': [304.8, 457.2] };

  /* Form: fields on the left, result on the right.
     o = { drop:{label,accept,multiple}, load(files,c), fields:[{id,l,t,v,...}], live(v,c), buttons:[[label,fn]], note } */
  T.form = (el, o, files) => {
    el.innerHTML = `${o.drop ? '<div class="d"></div>' : ''}<div class="dm"></div><div class="cols work" ${o.drop && !o.open ? 'hidden' : ''}><div class="fs"></div><div><div class="out"></div><div class="res" style="margin-top:12px"></div><div class="row btns"></div>${o.note ? `<p class="small muted" style="margin-top:10px">${o.note}</p>` : ''}</div></div>`;
    const q = (s) => el.querySelector(s), c = { el, out: q('.out'), res: q('.res'), files: [], data: null }, fs = q('.fs'); let seq = 0;
    fs.innerHTML = (o.fields || []).map((f) => {
      const a = `data-f="${f.id}"`, lim = ['min', 'max', 'step', 'placeholder'].map((k) => f[k] !== undefined ? `${k}="${esc(f[k])}"` : '').join(' ');
      if (f.t === 'check') return `<label class="c" data-w="${f.id}"><input type="checkbox" ${a} ${f.v ? 'checked' : ''}> ${esc(f.l)}</label>`;
      const x = f.t === 'sel' ? `<select ${a}>${f.o.map((k) => Array.isArray(k) ? `<option value="${esc(k[0])}" ${k[0] === f.v ? 'selected' : ''}>${esc(k[1])}</option>` : `<option ${k === f.v ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select>`
        : f.t === 'area' ? `<textarea ${a} rows="${f.rows || 4}" ${lim}>${esc(f.v || '')}</textarea>`
        : `<input ${a} type="${{ num: 'number', color: 'color', range: 'range', date: 'date', tel: 'tel' }[f.t] || 'text'}" value="${esc(f.v ?? '')}" ${lim}>`;
      return `<label class="f ${f.h ? 'half' : ''}" data-w="${f.id}">${esc(f.l)}${x}</label>`;
    }).join('');
    fs.classList.add('fgrid');
    c.v = () => { const v = {}; (o.fields || []).forEach((f) => { const i = fs.querySelector(`[data-f="${f.id}"]`); v[f.id] = f.t === 'check' ? i.checked : f.t === 'num' || f.t === 'range' ? (() => { let n = parseFloat(i.value); if (!Number.isFinite(n)) n = f.blank ? null : +f.v || 0; if (n !== null) { if (f.min !== undefined) n = Math.max(f.min, n); if (f.max !== undefined) n = Math.min(f.max, n); } return n; })() : i.value; }); return v; };
    c.set = (id, val) => { fs.querySelector(`[data-f="${id}"]`).value = val; };
    c.refresh = async () => {
      const v = c.v(), me = ++seq; (o.fields || []).forEach((f) => { if (f.show) fs.querySelector(`[data-w="${f.id}"]`).hidden = !f.show(v); });
      if (o.drop && !o.open && !c.ready) return;
      try { T.say(c.res, ''); if (o.live) await o.live(v, c, () => me === seq); } catch (e) { if (me === seq) T.say(c.res, e.message, 'warn'); }
    };
    let tm; fs.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(c.refresh, o.wait || 60); });
    (o.buttons || []).forEach(([l, fn], i) => { const b = T.el('button', { type: 'button', textContent: l, className: i ? '' : 'primary' }); b.onclick = () => T.busy(b, c.res, () => fn(c.v(), c)); q('.btns').append(b); });
    async function load(fl) {
      T.say(q('.dm'), 'Opening…');
      try { c.files = fl; if (o.load) await o.load(fl, c); c.ready = true; q('.work').hidden = false; T.say(q('.dm'), ''); c.refresh(); } catch (e) { T.say(q('.dm'), e.message || 'That file could not be opened.', 'bad'); }
    }
    if (o.drop) { T.drop(q('.d'), { ...o.drop, onFiles: load }); if (files && files.length) setTimeout(() => load(o.drop.multiple ? files : files.slice(0, 1))); }
    if (!o.drop || o.open) setTimeout(c.refresh);
    return c;
  };
  T.sizeFields = (def, id = 'size', label = 'Finished size') => [{ id, l: label, t: 'sel', o: [...Object.keys(T.SIZES), 'Custom'], v: def }, { id: id + 'w', l: 'Width (mm)', t: 'num', v: 100, min: 5, max: 3000, h: 1, show: (v) => v[id] === 'Custom' }, { id: id + 'h', l: 'Height (mm)', t: 'num', v: 150, min: 5, max: 3000, h: 1, show: (v) => v[id] === 'Custom' }];
  T.sizeOf = (v, id = 'size') => T.SIZES[v[id]] ? [...T.SIZES[v[id]]] : [v[id + 'w'], v[id + 'h']];
  T.table = (head, rows) => `<div style="overflow-x:auto"><table>${head ? `<tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr>` : ''}${rows.map((r) => `<tr>${r.map((d) => `<td>${d}</td>`).join('')}</tr>`).join('')}</table></div>`;
  T.show = (c, cv, max = 460) => { cv.style.cssText = `max-width:100%;max-height:${max}px;height:auto;width:auto`; c.innerHTML = '<div class="preview"></div>'; c.firstChild.append(cv); };

  // ---- images ----
  T.fileCanvas = async (f, maxSide = 6000) => {
    if (/\.hei[cf]$/i.test(f.name)) { await T.lib('heic'); const b = await HeicTo({ blob: f, type: 'image/png' }); f = new File([b], f.name.replace(/\.\w+$/, '.png'), { type: 'image/png' }); }
    const b = await T.openImage(f), k = Math.min(1, maxSide / Math.max(b.width, b.height)), c = T.canvas(b.width * k, b.height * k), g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high'; g.drawImage(b, 0, 0, c.width, c.height); b.close(); return c;
  };
  T.white = (c) => { const o = T.canvas(c.width, c.height), g = o.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, o.width, o.height); g.drawImage(c, 0, 0); return o; };
  T.scaled = (c, w, h) => { let s = c; while (s.width > w * 2 && s.height > h * 2) { const n = T.canvas(s.width / 2, s.height / 2); n.getContext('2d').drawImage(s, 0, 0, n.width, n.height); s = n; } const o = T.canvas(w, h), g = o.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, o.width, o.height); return o; };
  T.pixels = (c) => c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height);
  T.jpg = async (c, q = .92) => new Uint8Array(await (await T.toBlob(c, 'image/jpeg', q)).arrayBuffer());
  T.png = async (c) => new Uint8Array(await (await T.toBlob(c, 'image/png')).arrayBuffer());
  T.saveCanvas = async (c, name, dpi) => name.endsWith('.png') ? T.save(await T.toBlob(c, 'image/png'), name) : T.save(new Blob([await T.jpegAt(T.white(c), dpi || 300)], { type: 'image/jpeg' }), name);
  const MAXPX = 60e6;
  T.checkPx = (w, h) => { if (w * h > MAXPX) throw new Error('That size is too large for a browser to process at this quality. Choose a smaller size or lower DPI.'); };

  // ---- PDF ----
  T.pdfNew = async () => { await T.lib('pdf-lib'); return PDFLib.PDFDocument.create(); };
  T.pdfLoad = async (f) => { await T.lib('pdf-lib'); try { return await PDFLib.PDFDocument.load(await f.arrayBuffer()); } catch (e) { throw new Error(/encrypt/i.test(e.message) ? `"${f.name}" is password-protected. Remove the password first.` : `"${f.name}" could not be opened as a PDF.`); } };
  T.pdfView = async (f) => { await T.lib('pdfjs'); try { return await pdfjsLib.getDocument({ data: new Uint8Array(await f.arrayBuffer()), isEvalSupported: false, verbosity: 0 }).promise; } catch (e) { throw new Error(/password/i.test(e.name + e.message) ? `"${f.name}" is password-protected. Remove the password first.` : `"${f.name}" could not be opened as a PDF.`); } };
  T.pageCanvas = async (doc, i, dpi) => { const p = await doc.getPage(i + 1), v = p.getViewport({ scale: dpi / 72 }); T.checkPx(v.width, v.height); const c = T.canvas(v.width, v.height), g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); await p.render({ canvasContext: g, viewport: v, intent: 'print' }).promise; c.wmm = v.width / dpi * 25.4; c.hmm = v.height / dpi * 25.4; p.cleanup(); return c; };
  T.savePdf = async (doc, name) => T.save(new Blob([await doc.save()], { type: 'application/pdf' }), name);
  // Embeds page i of src so it can be placed upright at any scale. Returns size in points.
  T.embedPage = async (doc, src, i) => {
    const p = src.getPage(i), b = p.getCropBox(), r = ((p.getRotation().angle % 360) + 360) % 360, { x, y, width: W, height: H } = b;
    const m = { 0: [1, 0, 0, 1, -x, -y], 90: [0, -1, 1, 0, -y, W + x], 180: [-1, 0, 0, -1, W + x, H + y], 270: [0, 1, -1, 0, H + y, -x] }[r], turn = r === 90 || r === 270;
    let e = null; if (p.node.Contents()) e = await doc.embedPage(p, { left: x, bottom: y, right: x + W, top: y + H }, m);
    return { w: turn ? H : W, h: turn ? W : H, draw(pg, px, py, sx = 1, sy = sx) { if (e) pg.drawPage(e, { x: px, y: py, xScale: sx, yScale: sy }); } };
  };
  // Every image or PDF page as something that can be drawn on a PDF page.
  T.sources = async (doc, files) => {
    const out = [];
    for (const f of files) {
      if (T.isPdf(f)) { const s = await T.pdfLoad(f); for (let i = 0; i < s.getPageCount(); i++) out.push(await T.embedPage(doc, s, i)); }
      else { const c = await T.fileCanvas(f), im = /\.png$/i.test(f.name) || f.type === 'image/png' ? await doc.embedPng(await T.png(c)) : await doc.embedJpg(await T.jpg(T.white(c), .95)), w = c.width * 72 / 300, h = c.height * 72 / 300; out.push({ w, h, px: c.width, img: true, draw(pg, x, y, sx = 1, sy = sx) { pg.pushOperators(PDFLib.pushGraphicsState(), PDFLib.concatTransformationMatrix(sx, 0, 0, sy, x, y)); pg.drawImage(im, { x: 0, y: 0, width: w, height: h }); pg.pushOperators(PDFLib.popGraphicsState()); } }); }
    }
    return out;
  };
  T.clip = (pg, x, y, w, h, fn) => { const P = PDFLib; pg.pushOperators(P.pushGraphicsState(), P.moveTo(x, y), P.lineTo(x + w, y), P.lineTo(x + w, y + h), P.lineTo(x, y + h), P.closePath(), P.clip(), P.endPath()); fn(); pg.pushOperators(P.popGraphicsState()); };
  // Crop marks around a trim box (points), kept clear of the bleed.
  T.marks = (pg, x, y, w, h, gap, len = 14) => { const color = PDFLib.cmyk(1, 1, 1, 1), L = (a, b, c, d) => pg.drawLine({ start: { x: a, y: b }, end: { x: c, y: d }, thickness: .25, color }); for (const X of [x, x + w]) { L(X, y - gap, X, y - gap - len); L(X, y + h + gap, X, y + h + gap + len); } for (const Y of [y, y + h]) { L(x - gap, Y, x - gap - len, Y); L(x + w + gap, Y, x + w + gap + len, Y); } };
  // Raw pixels as a PDF image in a real print colour space (DeviceCMYK or DeviceGray).
  T.drawRaw = (doc, pg, bytes, w, h, cs, x, y, dw, dh) => { const P = PDFLib, ref = doc.context.register(doc.context.flateStream(bytes, { Type: 'XObject', Subtype: 'Image', Width: w, Height: h, ColorSpace: cs, BitsPerComponent: 8 })), n = pg.node.newXObject('Im', ref); pg.pushOperators(P.pushGraphicsState(), P.concatTransformationMatrix(dw, 0, 0, dh, x, y), P.drawObject(n), P.popGraphicsState()); };

  // ---- colour (FOGRA39 coated, via Little CMS) ----
  let cms; T.cms = () => cms || (cms = (async () => {
    await T.lib('lcms'); const L = lcmsLib, m = await L.instantiate({ locateFile: () => 'vendor/lcms.wasm' }), icc = new Uint8Array(await (await fetch('vendor/fogra39.icc')).arrayBuffer());
    const cm = m.cmsOpenProfileFromMem(icc, icc.length), rgb = m.cmsCreate_sRGBProfile(), a = m.cmsCreateTransform(rgb, L.TYPE_RGB_8, cm, L.TYPE_CMYK_8, L.INTENT_RELATIVE_COLORIMETRIC, 0x2000), b = m.cmsCreateTransform(cm, L.TYPE_CMYK_8, rgb, L.TYPE_RGB_8, L.INTENT_RELATIVE_COLORIMETRIC, 0x2000), N = 65536;
    const run = async (t, src, n, from, to) => { const out = new Uint8Array(n * to); for (let i = 0; i < n; i += N) { const k = Math.min(N, n - i); out.set(m.cmsDoTransform(t, src.subarray(i * from, (i + k) * from), k), i * to); if (i % (N * 16) === 0) await T.tick(); } return out; };
    return { icc, async toCmyk(id) { const n = id.width * id.height, s = new Uint8Array(n * 3), d = id.data; for (let i = 0, j = 0; i < n * 4; i += 4) { const k = d[i + 3] / 255, w = 255 * (1 - k); s[j++] = d[i] * k + w; s[j++] = d[i + 1] * k + w; s[j++] = d[i + 2] * k + w; } return run(a, s, n, 3, 4); }, async preview(cmyk, w, h) { const r = await run(b, cmyk, w * h, 4, 3), id = new ImageData(w, h), d = id.data; for (let i = 0, j = 0; j < r.length; i += 4) { d[i] = r[j++]; d[i + 1] = r[j++]; d[i + 2] = r[j++]; d[i + 3] = 255; } const c = T.canvas(w, h); c.getContext('2d').putImageData(id, 0, 0); return c; } };
  })().catch((e) => { cms = null; throw new Error('The colour engine could not load. Please try again.'); }));

  /* Print-ready PDF from finished page canvases that already include bleed.
     pages:[{c,w,h,b}] w,h = trim size in mm, b = bleed in mm */
  T.printPdf = async (pages, { cmyk, marks, title }) => {
    const doc = await T.pdfNew(), P = PDFLib, ctx = doc.context;
    for (const { c, w, h, b } of pages) {
      const m = marks ? 8 : 0, W = (w + 2 * b + 2 * m) * MM, H = (h + 2 * b + 2 * m) * MM, pg = doc.addPage([W, H]), dw = (w + 2 * b) * MM, dh = (h + 2 * b) * MM, o = m * MM;
      if (cmyk) T.drawRaw(doc, pg, await (await T.cms()).toCmyk(T.pixels(c)), c.width, c.height, 'DeviceCMYK', o, o, dw, dh);
      else pg.drawImage(await doc.embedJpg(await T.jpg(T.white(c), .95)), { x: o, y: o, width: dw, height: dh });
      if (marks) T.marks(pg, (m + b) * MM, (m + b) * MM, w * MM, h * MM, (b + 1) * MM);
      pg.setTrimBox((m + b) * MM, (m + b) * MM, w * MM, h * MM); pg.setBleedBox(o, o, dw, dh);
    }
    doc.setTitle(title || 'Print file'); doc.setCreationDate(new Date()); doc.setModificationDate(new Date());
    if (!cmyk) return doc.save();
    // Set up the way PDF/X-1a:2001 asks: 1.3 header, no object streams, output intent, IDs.
    const icc = (await T.cms()).icc, prof = ctx.register(ctx.flateStream(icc, { N: 4 })), S = (s) => P.PDFString.of(s);
    doc.catalog.set(P.PDFName.of('OutputIntents'), ctx.obj([ctx.obj({ Type: 'OutputIntent', S: 'GTS_PDFX', OutputConditionIdentifier: S('FOGRA39'), RegistryName: S('http://www.color.org'), Info: S('Coated FOGRA39'), DestOutputProfile: prof })]));
    const info = ctx.lookup(ctx.trailerInfo.Info); info.set(P.PDFName.of('GTS_PDFXVersion'), S('PDF/X-1:2001')); info.set(P.PDFName.of('GTS_PDFXConformance'), S('PDF/X-1a:2001')); info.set(P.PDFName.of('Trapped'), P.PDFName.of('False'));
    const id = P.PDFHexString.of([...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, '0')).join('')); ctx.trailerInfo.ID = ctx.obj([id, id]);
    const out = await doc.save({ useObjectStreams: false }); out[7] = 51; return out;          // "%PDF-1.7" becomes "%PDF-1.3"
  };
  // Places art on a trim-size canvas, then grows it by the bleed.
  T.fitTo = (src, w, h, fit) => { T.checkPx(w, h); const s = (fit === 'fit' ? Math.min : Math.max)(w / src.width, h / src.height), a = T.scaled(src, src.width * s, src.height * s), c = T.canvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(a, (c.width - a.width) / 2, (c.height - a.height) / 2); return c; };
  T.bleed = (c, b, mode) => { if (!b) return c; const w = c.width, h = c.height, o = T.canvas(w + 2 * b, h + 2 * b), g = o.getContext('2d', { willReadFrequently: true }); T.checkPx(o.width, o.height); if (mode === 'stretch') { g.drawImage(c, 0, 0, o.width, o.height); return o; } for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) { g.save(); g.translate(b + (i ? (i > 0 ? 2 * w : 0) : 0), b + (j ? (j > 0 ? 2 * h : 0) : 0)); g.scale(i ? -1 : 1, j ? -1 : 1); g.drawImage(c, 0, 0); g.restore(); } return o; };

  // ---- ZIP ----
  T.zip = (fs) => {
    const tab = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }), parts = [], dir = []; let at = 0;
    const crc = (b) => { let c = ~0; for (const x of b) c = tab[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
    const head = (sig, rest) => { const b = new Uint8Array(4 + rest.reduce((s, r) => s + r[0], 0)), v = new DataView(b.buffer); v.setUint32(0, sig, true); let p = 4; for (const [n, x] of rest) { n === 2 ? v.setUint16(p, x, true) : v.setUint32(p, x, true); p += n; } return b; };
    for (const [name, d] of fs) { const nm = new TextEncoder().encode(name), core = [[2, 20], [2, 0x800], [2, 0], [2, 0], [2, 0x21], [4, crc(d)], [4, d.length], [4, d.length], [2, nm.length], [2, 0]]; parts.push(head(0x04034b50, core), nm, d); dir.push(head(0x02014b50, [[2, 20], ...core, [2, 0], [2, 0], [2, 0], [4, 0], [4, at]]), nm); at += 30 + nm.length + d.length; }
    const len = dir.reduce((s, x) => s + x.length, 0); return new Blob([...parts, ...dir, head(0x06054b50, [[2, 0], [2, 0], [2, fs.length], [2, fs.length], [4, len], [4, at], [2, 0]])], { type: 'application/zip' });
  };
  T.saveMany = async (list, zipName, type) => list.length === 1 ? T.save(new Blob([list[0][1]], { type }), list[0][0]) : T.save(T.zip(list), zipName);

  // ---- spreadsheets: rows as arrays of text ----
  T.sheetRows = async (f) => {
    if (/\.(csv|txt)$/i.test(f.name)) { const s = (await f.text()).replace(/^\ufeff/, ''), rows = [[]]; let cur = '', q = false; for (let i = 0; i < s.length; i++) { const ch = s[i]; if (q) { if (ch === '"') { if (s[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; } else if (ch === '"') q = true; else if (ch === ',') { rows.at(-1).push(cur); cur = ''; } else if (ch === '\n') { rows.at(-1).push(cur.replace(/\r$/, '')); cur = ''; rows.push([]); } else cur += ch; } rows.at(-1).push(cur.replace(/\r$/, '')); return rows.filter((r) => r.some((x) => x.trim())); }
    if (!/\.xlsx$/i.test(f.name)) throw new Error('Use an .xlsx or .csv file. For an older .xls file, open it in Excel and save as .xlsx.');
    await T.lib('exceljs'); const wb = new ExcelJS.Workbook(); try { await wb.xlsx.load(await f.arrayBuffer()); } catch (e) { throw new Error('That Excel file could not be read.'); }
    const rows = [], ws = wb.worksheets[0]; if (ws) ws.eachRow((r) => { const a = []; for (let i = 1; i <= ws.columnCount; i++) { const c = r.getCell(i); a.push(c.value instanceof Date ? c.value.toLocaleDateString('en-IN') : c.text == null ? '' : String(c.text)); } rows.push(a); }); return rows.filter((r) => r.some((x) => x.trim()));
  };
  // Opens WhatsApp only when a number is set in config.js
  T.waLink = (text) => SITE.whatsapp ? `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(text)}` : '';
})();

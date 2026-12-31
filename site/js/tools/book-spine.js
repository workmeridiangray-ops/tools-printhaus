// Book spine and cover size
// PAPERS: thickness of one sheet in microns. Typical values. REPLACE WITH YOUR MEASURED PAPER.
(function () {
  const PAPERS = { '60 gsm white': 78, '70 gsm white': 90, '80 gsm white': 104, '70 gsm natural shade (cream)': 105, '80 gsm natural shade (cream)': 120, '90 gsm art, gloss': 72, '130 gsm art, gloss': 105, '130 gsm art, matt': 118 };
  const COVERS = { '250 gsm art card': 270, '300 gsm art card': 330, '350 gsm art card': 400 };
  const TRIMS = { '5 × 8 in': [127, 203.2], '5.5 × 8.5 in': [139.7, 215.9], 'A5 (148 × 210 mm)': [148, 210], '6 × 9 in': [152.4, 228.6], 'B5 (176 × 250 mm)': [176, 250], 'A4 (210 × 297 mm)': [210, 297], 'Custom': null };
  Tools.BOOK = { PAPERS, COVERS, TRIMS, spine: (pages, paper, cover) => Math.ceil(pages / 2) * PAPERS[paper] / 1000 + 2 * COVERS[cover] / 1000 };
  Tools.add({
    id: 'book-spine', group: 'Books & boxes', title: 'Book spine and cover calculator',
    desc: 'Get the spine width and a full-size cover template for a paperback.',
    words: 'book cover spine width author publish paperback isbn template kdp novel',
    render(el) {
      const T = Tools, opt = (o, s) => Object.keys(o).map((k) => `<option${k === s ? ' selected' : ''}>${k}</option>`).join('');
      el.innerHTML = `<div class="cols"><div><label class="f">Book size<select id="t">${opt(TRIMS, '6 × 9 in')}</select></label>
        <div class="pair" id="cu" hidden><label class="f">Width (mm)<input id="cw" type="number" min="50" max="400" value="140"></label><label class="f">Height (mm)<input id="ch" type="number" min="50" max="500" value="216"></label></div>
        <label class="f">Number of pages<input id="pg" type="number" min="2" max="2000" value="200"></label>
        <label class="f">Inside paper<select id="pp">${opt(PAPERS, '70 gsm natural shade (cream)')}</select></label>
        <label class="f">Cover card<select id="cp">${opt(COVERS, '300 gsm art card')}</select></label>
        <label class="f">Bleed (mm)<input id="b" type="number" min="0" max="20" step="0.5" value="3"></label>
        <details><summary>Exact paper thickness</summary><div class="pair" style="margin-top:10px"><label class="f">Inside sheet (microns)<input id="pt" type="number" min="20" max="500"></label><label class="f">Cover card (microns)<input id="ct" type="number" min="50" max="1000"></label></div></details>
        </div><div><div class="box"><div class="muted">Spine width</div><div class="big" id="sp"></div><div id="full"></div></div><div id="w"></div><div class="preview" id="pv"></div>
        <div class="row" style="margin-top:12px"><button class="primary" id="pdf">Download PDF template</button><button id="svg">Download SVG</button></div><div id="r" style="margin-top:12px"></div>
        <p class="small muted">For glued paperbacks. Paper thickness varies by mill, so confirm the final spine with your printer. Hardcovers need extra allowance.</p></div></div>`;
      const $ = (i) => el.querySelector('#' + i), lim = (v, a, b) => Math.min(b, Math.max(a, v)); let G;
      const paper = () => { $('pt').value = PAPERS[$('pp').value]; }, card = () => { $('ct').value = COVERS[$('cp').value]; };
      function calc() {
        $('cu').hidden = !!TRIMS[$('t').value];
        const [w, h] = TRIMS[$('t').value] || [lim(T.num($('cw'), 140), 50, 400), lim(T.num($('ch'), 216), 50, 500)], raw = lim(Math.round(T.num($('pg'), 2)), 2, 2000), p = raw + raw % 2, b = lim(T.num($('b'), 3), 0, 20);
        const s = p / 2 * lim(T.num($('pt'), 100), 20, 500) / 1000 + 2 * lim(T.num($('ct'), 300), 50, 1000) / 1000;
        G = { w, h, s, b, W: 2 * w + s + 2 * b, H: h + 2 * b };
        $('sp').textContent = `${s.toFixed(1)} mm (${(s / 25.4).toFixed(3)} in)`;
        $('full').innerHTML = `Full cover with bleed: <b>${G.W.toFixed(1)} × ${G.H.toFixed(1)} mm</b><br>At 300 DPI: ${T.px(G.W, 300)} × ${T.px(G.H, 300)} pixels`;
        T.say($('w'), [raw % 2 ? `Books have an even number of pages, so this uses ${p}.` : '', s < 5 ? 'This spine is thin. Leave it without text.' : ''].filter(Boolean).join(' '), 'warn');
        $('pv').innerHTML = draw(true);
      }
      // One drawing used for the preview and the SVG file. Units are mm.
      function draw(screen) {
        const { w, h, s, b, W, H } = G, x1 = b + w, x2 = x1 + s, f = Math.min(9, w / 12), dash = 'stroke-dasharray="2 1.5"';
        const t = (x, m, sz) => `<text x="${x}" y="${H / 2}" font-size="${sz || f}" text-anchor="middle" fill="#444" font-family="Arial,sans-serif">${m}</text>`;
        return `<svg xmlns="http://www.w3.org/2000/svg" ${screen ? 'role="img" aria-label="Cover template"' : `width="${W}mm" height="${H}mm"`} viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#fbd9d6"/><rect x="${b}" y="${b}" width="${W - 2 * b}" height="${h}" fill="#fff" stroke="#c00" stroke-width=".3"/><rect x="${x1}" y="${b}" width="${s}" height="${h}" fill="#dce8f8"/>
          <path d="M${x1} 0V${H}M${x2} 0V${H}" stroke="#06c" stroke-width=".3" ${dash}/><rect x="${b + 5}" y="${b + 5}" width="${w - 10}" height="${h - 10}" fill="none" stroke="#2a8a3e" stroke-width=".3" ${dash}/><rect x="${x2 + 5}" y="${b + 5}" width="${w - 10}" height="${h - 10}" fill="none" stroke="#2a8a3e" stroke-width=".3" ${dash}/>
          ${t(b + w / 2, 'Back cover')}${t(x2 + w / 2, 'Front cover')}${s >= 5 ? `<text transform="translate(${b + w + s / 2} ${H / 2}) rotate(90)" font-size="${Math.min(s * .5, f)}" text-anchor="middle" dominant-baseline="central" fill="#444" font-family="Arial,sans-serif">Spine</text>` : ''}
          <text x="${b + w / 2}" y="${H / 2 + f * 1.4}" font-size="${f * .42}" text-anchor="middle" fill="#666" font-family="Arial,sans-serif">Red: cut line. Blue: fold. Green: keep text inside. Pink: bleed.</text></svg>`;
      }
      $('pp').onchange = () => { paper(); calc(); }; $('cp').onchange = () => { card(); calc(); };
      ['t', 'cw', 'ch', 'pg', 'b', 'pt', 'ct'].forEach((i) => { $(i).oninput = calc; });
      $('svg').onclick = () => T.busy($('svg'), $('r'), () => T.save(new Blob([draw(false)], { type: 'image/svg+xml' }), 'book-cover-template.svg'));
      $('pdf').onclick = () => T.busy($('pdf'), $('r'), async () => {
        await T.lib('pdf-lib'); const { rgb, StandardFonts, PDFDocument, degrees } = PDFLib, { w, h, s, b, W, H } = G, k = T.MM, d = await PDFDocument.create(), pg = d.addPage([W * k, H * k]), font = await d.embedFont(StandardFonts.Helvetica);
        const red = rgb(.8, 0, 0), blue = rgb(0, .4, .8), green = rgb(.16, .54, .24), grey = rgb(.27, .27, .27), dash = [5, 4];
        const box = (x, y, bw, bh, o) => pg.drawRectangle({ x: x * k, y: y * k, width: bw * k, height: bh * k, ...o });
        const txt = (m, cx, y, sz) => pg.drawText(m, { x: cx * k - font.widthOfTextAtSize(m, sz) / 2, y: y * k, size: sz, font, color: grey });
        box(0, 0, W, H, { color: rgb(.984, .85, .84) }); box(b, b, W - 2 * b, h, { color: rgb(1, 1, 1), borderColor: red, borderWidth: .75 }); box(b + w, b, s, h, { color: rgb(.86, .91, .97) });
        for (const x of [b + w, b + w + s]) pg.drawLine({ start: { x: x * k, y: 0 }, end: { x: x * k, y: H * k }, thickness: .75, color: blue, dashArray: dash });
        for (const x of [b, b + w + s]) box(x + 5, b + 5, w - 10, h - 10, { borderColor: green, borderWidth: .75, borderDashArray: dash });
        txt('Back cover', b + w / 2, H / 2, 18); txt('Front cover', b + w + s + w / 2, H / 2, 18);
        if (s >= 5) { const z = Math.min(s * k * .5, 18); pg.drawText('Spine', { x: (b + w + s / 2) * k - z * .35, y: H / 2 * k + font.widthOfTextAtSize('Spine', z) / 2, size: z, font, color: grey, rotate: degrees(-90) }); }
        txt(`Spine ${s.toFixed(1)} mm. Full size ${W.toFixed(1)} x ${H.toFixed(1)} mm.`, b + w / 2, H / 2 - 8, 8); txt('Red: cut. Blue: fold. Green: keep text inside. Pink: bleed.', b + w / 2, H / 2 - 12, 8);
        pg.setTrimBox(b * k, b * k, (W - 2 * b) * k, h * k); pg.setBleedBox(0, 0, W * k, H * k);
        await T.save(new Blob([await d.save()], { type: 'application/pdf' }), 'book-cover-template.pdf');
      });
      paper(); card(); calc();
    }
  });
})();

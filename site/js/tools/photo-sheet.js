// Passport / ID photo sheet
Tools.add({
  id: 'photo-sheet', group: 'Print', takes: 'image', title: 'Passport photo sheet',
  desc: 'Crop one photo and fill a 4 × 6 or A4 sheet, ready to print and cut.',
  words: 'id visa passport size photo stamp portrait studio',
  render(el, files) {
    const T = Tools, DPI = 300;
    const SIZES = { '35 × 45 mm (passport, most countries)': [35, 45], '51 × 51 mm (2 × 2 in, US)': [50.8, 50.8], '25 × 35 mm': [25, 35], '20 × 25 mm (stamp)': [20, 25], 'Custom': null };
    el.innerHTML = `<div id="d"></div><div id="m"></div><div id="work" class="cols" hidden><div>
      <label class="f">Photo size<select id="ps">${Object.keys(SIZES).map((k) => `<option>${k}</option>`).join('')}</select></label>
      <div class="pair" id="cu" hidden><label class="f">Width (mm)<input id="cw" type="number" min="10" max="150" value="35"></label><label class="f">Height (mm)<input id="ch" type="number" min="10" max="150" value="45"></label></div>
      <label class="f">Zoom<input id="z" type="range" min="1" max="5" step="0.01" value="1"></label>
      <label class="f">Sheet<select id="sh">${['4 × 6 in', '5 × 7 in', 'A4'].map((k) => `<option>${k}</option>`).join('')}</select></label>
      <label class="f">Number of photos<input id="n" type="number" min="1" placeholder="Fill the sheet"></label>
      <label class="c"><input id="cut" type="checkbox" checked> Thin cutting lines</label>
      <p class="small muted">Photo rules differ by country and form. Check the official size and background before you print.</p>
      </div><div><h2>1. Drag the photo to position it</h2><div class="preview"><canvas id="crop" style="touch-action:none;cursor:grab" tabindex="0" aria-label="Photo crop. Use arrow keys to move."></canvas></div>
      <h2 style="margin-top:18px">2. Your sheet: <span id="cnt"></span></h2><div class="preview"><canvas id="sheet"></canvas></div>
      <div id="w" style="margin-top:12px"></div>
      <div class="row"><button class="primary" id="pdf">Download PDF</button><button id="jpg">Download JPG</button></div><p class="small muted" style="margin-top:8px">Print at 100% or “actual size”, not “fit to page”.</p></div></div>`;
    const $ = (i) => el.querySelector('#' + i); let img, cx = .5, cy = .5;
    T.drop($('d'), { label: 'Add one clear photo', accept: 'image/*', onFiles: load });
    async function load(f) { try { img = await T.openImage(f[0]); cx = cy = .5; $('z').value = 1; T.say($('m'), ''); $('work').hidden = false; draw(); } catch (e) { T.say($('m'), e.message, 'bad'); } }
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
    const size = () => SIZES[$('ps').value] || [clamp(T.num($('cw'), 35), 10, 150), clamp(T.num($('ch'), 45), 10, 150)];
    function region() {
      const [w, h] = size(), a = w / h, z = +$('z').value;
      let rw = Math.min(img.width, img.height * a) / z, rh = rw / a;
      cx = clamp(cx, rw / 2 / img.width, 1 - rw / 2 / img.width); cy = clamp(cy, rh / 2 / img.height, 1 - rh / 2 / img.height);
      return [cx * img.width - rw / 2, cy * img.height - rh / 2, rw, rh];
    }
    function layout() {
      const [w, h] = size(), M = 3, G = 2, [a, b] = T.PAPER[$('sh').value];
      const [W, H, c, r] = [[a, b], [b, a]].map(([W, H]) => [W, H, Math.max(0, Math.floor((W - 2 * M + G) / (w + G))), Math.max(0, Math.floor((H - 2 * M + G) / (h + G)))]).sort((x, y) => y[2] * y[3] - x[2] * x[3])[0];
      const max = c * r, want = Math.floor(T.num($('n'), max)), n = clamp(want, Math.min(1, max), max);
      const x0 = (W - c * w - (c - 1) * G) / 2, y0 = (H - r * h - (r - 1) * G) / 2;
      return { W, H, w, h, max, spots: Array.from({ length: n }, (_, i) => [x0 + (i % c) * (w + G), y0 + Math.floor(i / c) * (h + G)]) };
    }
    function paint(cv, L, dpi) {
      cv.width = T.px(L.W, dpi); cv.height = T.px(L.H, dpi); const g = cv.getContext('2d'), k = dpi / 25.4;
      g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.imageSmoothingQuality = 'high'; const R = region();
      for (const [x, y] of L.spots) { g.drawImage(img, ...R, x * k, y * k, L.w * k, L.h * k); if ($('cut').checked) { g.strokeStyle = '#999'; g.lineWidth = Math.max(1, .1 * k); g.strokeRect(x * k, y * k, L.w * k, L.h * k); } }
    }
    function draw() {
      if (!img) return; $('cu').hidden = !!SIZES[$('ps').value];
      const [w, h] = size(), cv = $('crop'), s = 280 / Math.max(w, h); cv.width = w * s; cv.height = h * s;
      const R = region(); cv.getContext('2d').drawImage(img, ...R, 0, 0, cv.width, cv.height);
      const L = layout(); paint($('sheet'), L, 80); $('cnt').textContent = L.max ? L.spots.length + (L.spots.length === 1 ? ' photo' : ' photos') : 'this photo size does not fit';
      $('pdf').disabled = $('jpg').disabled = !L.max;
      const dpi = R[2] / (w / 25.4); T.say($('w'), dpi < 200 ? `This crop is only ${Math.round(dpi)} DPI, so it may look soft. Zoom out or use a larger photo.` : '', 'warn');
    }
    ['ps', 'cw', 'ch', 'z', 'sh', 'n', 'cut'].forEach((i) => { $(i).oninput = draw; });
    const cv = $('crop'); let p;
    const move = (dx, dy) => { const R = region(); cx -= dx * R[2] / cv.clientWidth / img.width; cy -= dy * R[3] / cv.clientHeight / img.height; draw(); };
    cv.onpointerdown = (e) => { p = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = (e) => { if (!p) return; move(e.clientX - p[0], e.clientY - p[1]); p = [e.clientX, e.clientY]; };
    cv.onpointerup = cv.onpointercancel = () => { p = null; };
    cv.onkeydown = (e) => { const d = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }[e.key]; if (d) { e.preventDefault(); move(...d); } };
    const full = async () => { const c = document.createElement('canvas'), L = layout(); paint(c, L, DPI); return [await T.jpegAt(c, DPI), L]; };
    $('jpg').onclick = () => T.busy($('jpg'), $('w'), async () => { const [b] = await full(); await T.save(new Blob([b], { type: 'image/jpeg' }), 'photo-sheet.jpg'); });
    $('pdf').onclick = () => T.busy($('pdf'), $('w'), async () => {
      await T.lib('pdf-lib'); const [b, L] = await full(), d = await PDFLib.PDFDocument.create(), pg = d.addPage([L.W * T.MM, L.H * T.MM]);
      pg.drawImage(await d.embedJpg(b), { x: 0, y: 0, width: L.W * T.MM, height: L.H * T.MM });
      await T.save(new Blob([await d.save()], { type: 'application/pdf' }), 'photo-sheet.pdf');
    });
    if (files) load(files);
  }
});

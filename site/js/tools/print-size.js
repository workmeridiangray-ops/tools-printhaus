// DPI checker
Tools.add({
  id: 'print-size', group: 'Fix my file', takes: 'image', title: 'How big can I print this?',
  desc: 'Check if your image is sharp enough for the size you want.',
  words: 'dpi resolution quality blurry pixel size checker poster banner enlarge',
  render(el, files) {
    const T = Tools, S = { 'Visiting card (89 × 51 mm)': [89, 51], '4 × 6 in': [101.6, 152.4], '5 × 7 in': [127, 177.8], '8 × 10 in': [203.2, 254], 'A5': [148, 210], 'A4': [210, 297], 'A3': [297, 420], 'A2': [420, 594], 'A1': [594, 841], 'A0': [841, 1189], 'Custom': null };
    el.innerHTML = `<div class="cols"><div><div id="d"></div><div id="m"></div>
      <div class="pair"><label class="f">Width (pixels)<input id="pw" type="number" min="1"></label><label class="f">Height (pixels)<input id="ph" type="number" min="1"></label></div>
      <label class="f">I want to print it at<select id="s">${Object.keys(S).map((k) => `<option${k === 'A4' ? ' selected' : ''}>${k}</option>`).join('')}</select></label>
      <div class="pair" id="cu" hidden><label class="f">Width (mm)<input id="cw" type="number" min="1" value="300"></label><label class="f">Height (mm)<input id="ch" type="number" min="1" value="450"></label></div>
      </div><div id="out"><p class="muted">Add an image, or type its size in pixels.</p></div></div>`;
    const $ = (i) => el.querySelector('#' + i);
    T.drop($('d'), { label: 'Add your image', accept: 'image/*', onFiles: load });
    async function load(f) { try { const b = await T.openImage(f[0]); $('pw').value = b.width; $('ph').value = b.height; b.close(); T.say($('m'), f[0].name); calc(); } catch (e) { T.say($('m'), e.message, 'bad'); } }
    function calc() {
      $('cu').hidden = !!S[$('s').value]; const w = T.num($('pw'), 0), h = T.num($('ph'), 0); if (w < 1 || h < 1) return;
      let [a, b] = S[$('s').value] || [Math.max(1, T.num($('cw'), 300)), Math.max(1, T.num($('ch'), 450))];
      if (S[$('s').value] && (w > h) !== (a > b)) [a, b] = [b, a];      // turn the paper to match the image
      const x = w / (a / 25.4), y = h / (b / 25.4), dpi = Math.min(x, y), lost = Math.round((1 - dpi / Math.max(x, y)) * 100);
      const v = dpi >= 300 ? ['good', 'Excellent. Sharp even up close.'] : dpi >= 200 ? ['good', 'Good for photos and flyers. Very small text may look soft.'] : dpi >= 150 ? ['warn', 'Fine for posters, but soft when held in the hand.'] : dpi >= 100 ? ['warn', 'Only for large prints seen from a distance.'] : ['bad', 'Too low. It will look blurry. Use a larger image or a smaller print.'];
      const cm = (px, d) => (px / d * 2.54).toFixed(1);
      $('out').innerHTML = `<div class="box"><div class="big">${Math.round(dpi)} DPI</div><div class="msg ${v[0]}" style="margin:10px 0">${v[1]}</div>
        ${lost >= 1 ? `<p>The shapes don’t match. About ${lost}% of the image will be cropped to fill the page.</p>` : '<p>The shape matches the page.</p>'}
        <p class="muted small">For a sharp 300 DPI print you need ${T.px(a, 300)} × ${T.px(b, 300)} pixels. You have ${w} × ${h}.</p></div>
        <h2>Largest size for this image</h2><table><tr><th>Quality</th><th>Size (cm)</th><th>Size (in)</th></tr>${[['Sharp, 300 DPI', 300], ['Good, 200 DPI', 200], ['Poster, 150 DPI', 150], ['Banner, 100 DPI', 100]].map(([n, d]) => `<tr><td>${n}</td><td>${cm(w, d)} × ${cm(h, d)}</td><td>${(w / d).toFixed(1)} × ${(h / d).toFixed(1)}</td></tr>`).join('')}</table>`;
    }
    ['pw', 'ph', 's', 'cw', 'ch'].forEach((i) => { $(i).oninput = calc; });
    if (files) load(files);
  }
});

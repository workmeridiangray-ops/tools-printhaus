// QR code maker
Tools.add({
  id: 'qr-code', group: 'Create', title: 'QR code maker',
  desc: 'Links, WiFi, WhatsApp, UPI and contact cards. They never expire.',
  words: 'qr barcode upi payment wifi whatsapp menu link url contact vcard scan',
  render(el) {
    const T = Tools, F = {
      'Link or text': [['t', 'Link or text', 'https://example.com']],
      'WhatsApp': [['n', 'Number with country code', '919876543210'], ['m', 'Message (optional)', 'Hello']],
      'UPI payment': [['v', 'UPI ID', 'name@bank'], ['p', 'Payee name', 'Shop name'], ['a', 'Amount in ₹ (optional)', '']],
      'WiFi': [['s', 'Network name', 'My WiFi'], ['k', 'Password (leave empty if open)', '']],
      'Contact card': [['f', 'Full name', 'Your name'], ['h', 'Phone', '+91 98765 43210'], ['e', 'Email', 'you@example.com'], ['c', 'Company', '']]
    };
    el.innerHTML = `<div class="cols"><div><label class="f">Type<select id="k">${Object.keys(F).map((x) => `<option>${x}</option>`).join('')}</select></label><div id="fs"></div>
      <div class="pair"><label class="f">Code colour<input id="c1" type="color" value="#000000"></label><label class="f">Background<input id="c2" type="color" value="#ffffff"></label></div>
      <label class="f">Printed size (mm)<input id="mm" type="number" min="10" max="1000" value="30"></label>
      <label class="f">Damage protection<select id="ec"><option value="M">Standard</option><option value="Q">High</option><option value="H">Highest (stickers, outdoor)</option></select></label></div>
      <div><div class="preview" id="pv"></div><div id="w" style="margin-top:12px"></div><div class="row"><button class="primary" id="svg">Download SVG (best for print)</button><button id="png">Download PNG</button></div>
      <p class="small muted" style="margin-top:8px">Always test-scan before printing in bulk. For UPI, check the name shown in the payment app.</p></div></div>`;
    const $ = (i) => el.querySelector('#' + i); let svg = '', n = 0, mat;
    const val = (i) => (el.querySelector('#q_' + i) || { value: '' }).value.trim();
    function fields() { $('fs').innerHTML = F[$('k').value].map(([i, l, p]) => `<label class="f">${l}<input id="q_${i}" placeholder="${p}"></label>`).join(''); $('fs').querySelectorAll('input').forEach((x) => { x.oninput = draw; }); draw(); }
    function text() {
      const E = encodeURIComponent, wq = (s) => s.replace(/([\\;,":])/g, '\\$1'), vq = (s) => s.replace(/([\\;,])/g, '\\$1');
      switch ($('k').value) {
        case 'Link or text': return val('t');
        case 'WhatsApp': { const d = val('n').replace(/\D/g, ''); if (!d) return ''; if (d.length < 11) throw new Error('Add the country code, for example 91 for India.'); return 'https://wa.me/' + d + (val('m') ? '?text=' + E(val('m')) : ''); }
        case 'UPI payment': { if (!val('v')) return ''; if (!/^[\w.\-]{2,}@[A-Za-z][\w]+$/.test(val('v'))) throw new Error('That UPI ID doesn’t look right. It should be like name@bank.'); const a = val('a'); if (a && !(+a > 0)) throw new Error('The amount should be a number.'); return `upi://pay?pa=${val('v')}&pn=${E(val('p') || val('v'))}` + (a ? '&am=' + (+a).toFixed(2) : '') + '&cu=INR'; }
        case 'WiFi': return val('s') ? `WIFI:T:${val('k') ? 'WPA' : 'nopass'};S:${wq(val('s'))};${val('k') ? `P:${wq(val('k'))};` : ''};` : '';
        default: return val('f') ? ['BEGIN:VCARD', 'VERSION:3.0', 'N:' + vq(val('f')) + ';;;;', 'FN:' + vq(val('f')), val('h') && 'TEL;TYPE=CELL:' + val('h'), val('e') && 'EMAIL:' + val('e'), val('c') && 'ORG:' + vq(val('c')), 'END:VCARD'].filter(Boolean).join('\r\n') : '';
      }
    }
    const lum = (h) => [1, 3, 5].map((i) => { const c = parseInt(h.substr(i, 2), 16) / 255; return c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }).reduce((s, c, i) => s + c * [.2126, .7152, .0722][i], 0);
    function draw() {
      if (!window.qrcode) return; svg = ''; T.say($('w'), ''); let warn = '';
      try {
        const t = text();
        if (t) {
          qrcode.stringToBytes = (s) => [...new TextEncoder().encode(s)]; const q = qrcode(0, $('ec').value); q.addData(t, 'Byte');
          try { q.make(); } catch (e) { throw new Error('That’s too much text for one QR code. Please shorten it.'); }
          const m = q.getModuleCount(); n = m + 8; mat = q; let d = ''; for (let r = 0; r < m; r++) for (let c = 0; c < m; c++) if (q.isDark(r, c)) d += `M${c + 4} ${r + 4}h1v1h-1z`;
          const mm = Math.min(1000, Math.max(10, T.num($('mm'), 30))), a = lum($('c1').value), b = lum($('c2').value);
          svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${mm}mm" height="${mm}mm" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><path fill="${$('c2').value}" d="M0 0h${n}v${n}H0z"/><path fill="${$('c1').value}" d="${d}"/></svg>`;
          if (a > b) warn = 'Light code on a dark background: many phones can’t scan this. Swap the colours.'; else if ((b + .05) / (a + .05) < 4) warn = 'The colours are too similar and may not scan. Use a darker code.'; else if (mm / n < .4) warn = `Too small to scan reliably. Print it at ${Math.ceil(n * .4)} mm or larger, or shorten the text.`;
        }
      } catch (e) { warn = e.message; }
      $('pv').innerHTML = svg ? svg.replace(/width="[^"]+" height="[^"]+"/, 'width="260" height="260" role="img" aria-label="Your QR code"') : '<p class="muted" style="padding:80px 0;margin:0">Your QR code appears here</p>';
      $('svg').disabled = $('png').disabled = !svg; T.say($('w'), warn, 'warn');
    }
    $('k').onchange = fields; ['c1', 'c2', 'mm', 'ec'].forEach((i) => { $(i).oninput = draw; });
    $('svg').onclick = () => T.busy($('svg'), $('w'), () => T.save(new Blob([svg], { type: 'image/svg+xml' }), 'qr-code.svg'));
    $('png').onclick = () => T.busy($('png'), $('w'), async () => { const k = Math.ceil(1500 / n), c = document.createElement('canvas'); c.width = c.height = n * k; const g = c.getContext('2d'); g.fillStyle = $('c2').value; g.fillRect(0, 0, c.width, c.height); g.fillStyle = $('c1').value; for (let r = 0; r < n - 8; r++) for (let x = 0; x < n - 8; x++) if (mat.isDark(r, x)) g.fillRect((x + 4) * k, (r + 4) * k, k, k); await T.save(await T.toBlob(c, 'image/png'), 'qr-code.png'); });
    fields(); T.lib('qrcode').then(draw, (e) => T.say($('w'), e.message, 'bad'));
  }
});

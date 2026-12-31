// Customer accounts: sign in, saved files, orders, settings. Also the privacy and terms pages.
(function () {
  const T = Tools, esc = T.esc; T.user = null;
  T.b64 = (o) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o))));
  T.api = async (path, { json, blob, ...o } = {}) => {
    if (json) { o.body = JSON.stringify(json); o.headers = { ...o.headers, 'Content-Type': 'application/json' }; }
    let r; try { r = await fetch(SITE.server + path, { credentials: 'include', ...o }); } catch (e) { throw new Error('We could not reach the server. Check your internet and try again.'); }
    if (!r.ok) { const j = await r.json().catch(() => ({})); if (r.status === 401 && T.user) { T.user = null; badge(); } throw new Error(j.error || 'Something went wrong. Please try again.'); }
    return blob ? r.blob() : r.json();
  };
  // Counts how often each tool is opened and used. No names, no files, nothing about the visitor.
  const counted = new Set(); T.count = (tool, what) => { if (!SITE.server || counted.has(tool + what)) return; counted.add(tool + what); fetch(`${SITE.server}/api/count?tool=${encodeURIComponent(tool)}&what=${what}`, { method: 'POST', keepalive: true }).catch(() => {}); };
  const badge = () => { const a = document.getElementById('acc'); if (a) a.textContent = T.user ? 'My account' : 'Sign in'; };
  T.ready = SITE.server ? T.api('/api/me').then((r) => { T.user = r.user; badge(); return r.user; }, () => null) : Promise.resolve(null);

  // After any download, offer to keep the file.
  T.saved = (blob, name) => {
    const id = T.current(), box = document.getElementById('keep'); T.count(id, 'done'); if (!SITE.server || !box) return;
    const put = async () => { await T.api('/api/me/files', { method: 'POST', body: blob, headers: { 'X-Meta': T.b64({ name, tool: id }) } }); return 'Saved. Find it in My account.'; };
    box.innerHTML = `<div class="box"><div class="row"><span>${T.user ? 'Keep this file for next time?' : 'Want to keep this file and print it again later?'}</span><button type="button">${T.user ? 'Save to my account' : 'Sign in and save it'}</button></div><div class="r" style="margin-top:8px"></div></div>`;
    const b = box.querySelector('button'), r = box.querySelector('.r'); b.onclick = () => { if (T.user) return T.busy(b, r, async () => { const m = await put(); b.hidden = true; return m; }); b.hidden = true; r.innerHTML = ''; forms(r, () => { r.innerHTML = '<div></div>'; T.busy(b, r.firstChild, put); }); };
  };

  function forms(el, done) {
    let mode = 'in'; const draw = () => {
      const up = mode === 'up', ask = mode === 'forgot'; el.innerHTML = `<form class="fgrid" style="max-width:420px">${up ? '<label class="f">Your name<input id="a_n" autocomplete="name" required maxlength="80"></label>' : ''}<label class="f">Email<input id="a_e" type="email" autocomplete="email" required maxlength="200"></label>
        ${ask ? '' : `<label class="f">Password${up ? ' (10 characters or more)' : ''}<input id="a_p" type="password" autocomplete="${up ? 'new' : 'current'}-password" required ${up ? 'minlength="10"' : ''} maxlength="200"></label>`}
        ${up ? `<label class="c"><input id="a_o" type="checkbox"> Send me offers and print ideas by email</label><p class="small muted">By creating an account you agree to our <a href="${T.href('terms')}">terms</a> and <a href="${T.href('privacy')}">privacy policy</a>.</p>` : ''}
        <div class="row"><button class="primary">${up ? 'Create account' : ask ? 'Email me a reset link' : 'Sign in'}</button></div><div class="r" style="margin-top:10px"></div>
        <p class="small">${up ? 'Already have an account? <a href="#" data-m="in">Sign in</a>' : `New here? <a href="#" data-m="up">Create a free account</a>${!ask ? '<br><a href="#" data-m="forgot">Forgot your password?</a>' : '<br><a href="#" data-m="in">Back to sign in</a>'}`}</p></form>`;
      const f = el.querySelector('form'), $ = (i) => f.querySelector('#a_' + i), r = f.querySelector('.r'), b = f.querySelector('button'); f.querySelectorAll('[data-m]').forEach((a) => { a.onclick = (e) => { e.preventDefault(); e.stopPropagation(); mode = a.dataset.m; draw(); }; });
      f.onsubmit = (e) => { e.preventDefault(); T.busy(b, r, async () => {
        if (!SITE.server) throw new Error('Accounts open once the site is running on its server.');
        if (ask) { await T.api('/api/forgot', { method: 'POST', json: { email: $('e').value } }); return 'If that email has an account, a reset link is on its way.'; }
        const j = await T.api(up ? '/api/signup' : '/api/signin', { method: 'POST', json: { name: up ? $('n').value : undefined, email: $('e').value, password: $('p').value, offers: up ? $('o').checked : undefined } }); T.user = j.user; badge(); done(); }); };
    }; draw();
  }
  const size = (n) => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';

  T.page({ id: 'account', title: 'My account', async render(el) {
    const tok = location.hash.match(/^#(reset|verify)=([\w-]{20,})$/); if (tok) history.replaceState(null, '', location.pathname);
    if (tok && tok[1] === 'verify') { el.innerHTML = '<div class="v"></div><div class="x"></div>'; try { await T.api('/api/verify', { method: 'POST', json: { token: tok[2] } }); T.say(el.querySelector('.v'), 'Your email is confirmed. Thank you.', 'good'); if (T.user) T.user.verified = true; } catch (e) { T.say(el.querySelector('.v'), e.message, 'bad'); } el = el.querySelector('.x'); }
    if (tok && tok[1] === 'reset') { el.innerHTML = '<form style="max-width:420px"><label class="f">New password (10 characters or more)<input id="np" type="password" autocomplete="new-password" minlength="10" maxlength="200" required></label><button class="primary">Save new password</button><div class="r" style="margin-top:10px"></div></form>'; const f = el.querySelector('form'); f.onsubmit = (e) => { e.preventDefault(); T.busy(f.querySelector('button'), f.querySelector('.r'), async () => { const j = await T.api('/api/reset', { method: 'POST', json: { token: tok[2], password: f.querySelector('#np').value } }); T.user = j.user; badge(); home(el); }); }; return; }
    await T.ready; if (T.user) return home(el);
    el.innerHTML = '<p>Save your files, track your orders and print again in one click. Every tool also works without an account.</p><div class="a"></div>'; forms(el.querySelector('.a'), () => home(el));
  } });

  async function home(el) {
    const u = T.user; el.innerHTML = `<p>Hello ${esc(u.name)}. ${u.verified || !SITE.mail ? '' : `<span class="muted">Please confirm your email.</span> <button id="rv">Send the link again</button>`}</p><div class="m"></div>
      <h2>Saved files</h2><div id="fl"></div><h2 style="margin-top:28px">Orders</h2><p><a href="${T.href('my-orders')}">Track orders and print again</a></p>
      <h2 style="margin-top:28px">Settings</h2><form id="sf" class="fgrid" style="max-width:420px"><label class="f">Name<input id="s_n" value="${esc(u.name)}" maxlength="80" required></label><label class="f">Mobile number<input id="s_p" type="tel" value="${esc(u.phone || '')}" maxlength="20"></label><label class="c"><input id="s_o" type="checkbox" ${u.offers ? 'checked' : ''}> Send me offers and print ideas by email</label><div class="row"><button class="primary">Save settings</button></div><div class="r" style="margin-top:10px"></div></form>
      <details style="margin-top:12px"><summary>Change password</summary><form id="pf" style="max-width:420px;margin-top:10px"><label class="f">Current password<input id="p_o" type="password" autocomplete="current-password" required></label><label class="f">New password (10 characters or more)<input id="p_n" type="password" autocomplete="new-password" minlength="10" maxlength="200" required></label><button>Change password</button><div class="r" style="margin-top:10px"></div></form></details>
      <details style="margin-top:12px"><summary>Download my data or delete my account</summary><div style="margin-top:10px"><div class="row"><button id="dd">Download my data</button></div><form id="xf" style="max-width:420px;margin-top:14px"><p class="small">Deleting removes your account and saved files for good.</p><label class="f">Type your password to delete<input id="x_p" type="password" autocomplete="current-password" required></label><button>Delete my account</button></form><div class="r2" style="margin-top:10px"></div></div></details>
      <p style="margin-top:22px"><button id="so">Sign out</button></p>`;
    const $ = (s) => el.querySelector(s), m = $('.m'), sub = (f, fn) => { f.onsubmit = (e) => { e.preventDefault(); T.busy(f.querySelector('button'), f.querySelector('.r') || $('.r2'), fn); }; };
    if ($('#rv')) $('#rv').onclick = () => T.busy($('#rv'), m, async () => { await T.api('/api/verify-again', { method: 'POST' }); return 'Sent. Check your inbox and spam folder.'; });
    sub($('#sf'), async () => { T.user = (await T.api('/api/me', { method: 'POST', json: { name: $('#s_n').value, phone: $('#s_p').value, offers: $('#s_o').checked } })).user; return 'Saved.'; });
    sub($('#pf'), async () => { await T.api('/api/password', { method: 'POST', json: { old: $('#p_o').value, password: $('#p_n').value } }); $('#pf').reset(); return 'Password changed. Other devices have been signed out.'; });
    $('#dd').onclick = () => T.busy($('#dd'), $('.r2'), async () => { await T.save(await T.api('/api/me/export', { blob: true }), 'my-data.json'); });
    sub($('#xf'), async () => { await T.api('/api/me/delete', { method: 'POST', json: { password: $('#x_p').value } }); T.user = null; badge(); T.go('home'); });
    $('#so').onclick = async () => { try { await T.api('/api/signout', { method: 'POST' }); } catch (e) { return T.say(m, e.message, 'bad'); } T.user = null; badge(); T.go('home'); };
    async function files() {
      const d = await T.api('/api/me/files'), box = $('#fl'); if (!box) return; box.innerHTML = d.files.length ? `<p class="small muted">${size(d.used)} of ${size(d.max)} used</p>` + d.files.map((f) => { const ext = f.name.split('.').pop().toLowerCase(), pr = /^(pdf|jpg|jpeg|png)$/.test(ext), ds = ext === 'json' && /-design\.json$/.test(f.name); return `<div class="box" style="margin-bottom:10px" data-id="${esc(f.id)}"><b>${esc(f.name)}</b> <span class="muted small">${size(f.size)}, ${new Date(f.at).toLocaleDateString('en-IN')}</span><div class="row" style="margin-top:8px">${pr ? '<button data-a="print" class="primary">Print this</button>' : ''}${ds ? '<button data-a="edit" class="primary">Edit design</button>' : ''}<button data-a="get">Download</button><button data-a="del">Delete</button></div></div>`; }).join('') : '<p class="muted">Nothing saved yet. After you download from any tool, choose “Save to my account”.</p>';
      box.onclick = async (e) => { const b = e.target.closest('[data-a]'); if (!b) return; const id = b.closest('[data-id]').dataset.id, f = d.files.find((x) => x.id === id), a = b.dataset.a; b.disabled = true; try {
        if (a === 'del') { if (b.textContent === 'Delete') { b.textContent = 'Delete for good?'; b.disabled = false; return; } await T.api(`/api/me/files/${id}/delete`, { method: 'POST' }); return files(); }
        const bl = await T.api('/api/me/files/' + id, { blob: true }); if (a === 'get') await T.save(bl, f.name); else if (a === 'edit') { const o = JSON.parse(await bl.text()); T.studioStart = { p: o.d && T.PRESETS[o.d.p] ? o.d.p : 'blank', open: o }; T.go('design'); } else { T.handoff = [new File([bl], f.name, { type: /pdf$/i.test(f.name) ? 'application/pdf' : /png$/i.test(f.name) ? 'image/png' : 'image/jpeg' })]; T.go('print-order'); } } catch (x) { T.say(m, x.message, 'bad'); m.scrollIntoView({ block: 'center' }); } b.disabled = false; };
    }
    files().catch((e) => T.say(m, e.message, 'bad'));
  }

  // ---- legal pages. Plain-language drafts: have them checked before launch. ----
  const B = SITE.business, who = () => B.name || SITE.name, touch = () => [B.address, B.email, B.phone].filter(Boolean).map(esc).join('<br>') || 'Contact details are being added.', sec = (l) => '<div class="legal">' + l.map(([h, p]) => `<h2>${h}</h2><p>${p}</p>`).join('') + '</div>';
  T.LEGAL = {
    privacy: () => sec([['Using the tools', 'The tools open and change your files on your own device. We don’t receive those files. Fonts in the design editor come from Google Fonts, so Google sees your network address when you open it.'], ['When a file is sent to us', 'A file reaches our server only when you place a print order, save it to your account, or convert an office document. Order files are deleted after printing, or within 7 days if they are not printed. Files for conversion are deleted straight after. Saved files stay until you delete them.'], ['What we keep', 'For an account: your name, email, mobile number if you add it, password in scrambled form, saved files and order history. For an order without an account: your name, mobile number and order details, removed within 7 days.'], ['Payments', 'Online payments are handled by Razorpay. We never see or store your card or UPI details. We keep the payment reference.'], ['AI pictures', 'If you ask for an AI picture, your description is sent to Google to draw it. Don’t include private details.'], ['Email', 'We send emails about your account. We send offers only if you tick the box, and you can untick it any time in My account.'], ['Counting visits', 'We count how often each tool is used. These counts hold nothing about you.'], ['Your choices', 'In My account you can see, change and download your data, or delete your account. You can also write to us with any question or complaint.'], ['Contact', `${esc(who())}<br>${touch()}`]]),
    terms: () => sec([['The tools', 'The tools are free to use for personal and business work. We work hard to keep them right, but please check every file before you print it. Order a proof first for large or important jobs.'], ['Your files', 'You keep all rights to your files. Only upload work you own or have permission to print. We may refuse to print illegal, copied or harmful material, including forged documents, certificates or identity cards.'], ['Print orders', 'The price is confirmed after our system counts your pages. Printing starts once you pay, online or at the branch. Colours on paper can differ a little from your screen.'], ['Refunds and problems', SITE.refunds ? esc(SITE.refunds) : 'Our refund rule is being added. Please ask at the branch before you pay.'], ['Your account', 'Keep your password private. Tell us if you think someone else is using your account.'], ['Law', 'These terms follow the laws of India.'], ['Contact', `${esc(who())}<br>${touch()}`]])
  };
  T.page({ id: 'privacy', title: 'Privacy policy', render(el) { el.innerHTML = T.LEGAL.privacy(); } });
  T.page({ id: 'terms', title: 'Terms of use', render(el) { el.innerHTML = T.LEGAL.terms(); } });
})();

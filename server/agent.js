// Runs on the computer next to the branch printer. Asks the server for paid jobs and prints them.
// Start: SERVER=https://print.example.com KEY=<branch key> PRINTER_BW=<name> PRINTER_COLOUR=<name> node agent.js
// Mac and Linux use the built-in "lp". Windows needs SumatraPDF (free): set SUMATRA to its full path.
const fs = require('fs'), os = require('os'), path = require('path'), { execFile } = require('child_process');
const { SERVER, KEY, PRINTER_BW, PRINTER_COLOUR, SUMATRA, DRY_RUN } = process.env, WAIT = +process.env.EVERY_MS || 4000; if (!SERVER || !KEY) { console.error('Set SERVER and KEY.'); process.exit(1); }
const api = (p, method = 'POST') => fetch(SERVER + p, { method, headers: { Authorization: 'Bearer ' + KEY } }), run = (cmd, a) => new Promise((ok, no) => execFile(cmd, a, { timeout: 180000 }, (e, o, s) => e ? no(new Error(s || e.message)) : ok(o)));
async function print(f, j) {
  const colour = j.colour !== 'bw', name = colour ? PRINTER_COLOUR || PRINTER_BW : PRINTER_BW || PRINTER_COLOUR; let cmd, a;
  if (process.platform === 'win32') { cmd = SUMATRA || 'SumatraPDF.exe'; a = [...(name ? ['-print-to', name] : ['-print-to-default']), '-print-settings', [`${j.copies}x`, j.sides === '2' ? 'duplexlong' : 'simplex', colour ? 'color' : 'monochrome', 'paper=' + j.size, 'fit'].join(','), '-silent', f]; }
  else { cmd = 'lp'; a = [...(name ? ['-d', name] : []), '-n', String(j.copies), '-o', 'media=' + j.size, '-o', 'sides=' + (j.sides === '2' ? 'two-sided-long-edge' : 'one-sided'), '-o', 'print-color-mode=' + (colour ? 'color' : 'monochrome'), '-o', 'fit-to-page', '-t', 'Order ' + j.code, f]; }
  if (DRY_RUN) return console.log('Would run:', cmd, a.join(' ')); await run(cmd, a);
}
async function tick() {
  let j; try { const r = await api('/api/next'), d = await r.json(); if (!r.ok) throw new Error(d.error); j = d.job; } catch (e) { console.error(new Date().toISOString(), 'Server:', e.message); return; } if (!j) return;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'job-')), f = path.join(dir, j.code + '.pdf'); try { const r = await api(`/api/branch/${j.code}/file`, 'GET'); if (!r.ok) throw new Error('file missing'); fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); await print(f, j); await api(`/api/branch/${j.code}/done`); console.log(j.code, 'sent to printer'); } catch (e) { console.error(j.code, e.message); await api(`/api/branch/${j.code}/failed`).catch(() => {}); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
(async () => { console.log('Print agent running'); for (;;) { await tick(); await new Promise((r) => setTimeout(r, WAIT)); } })();

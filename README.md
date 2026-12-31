# Print Tools: 65 tools, customer accounts, branch printing

## Put it online
1. Fill in `site/js/config.js`: name, web address, WhatsApp number, branches, real prices, business details and refund rule. Set `ratesAreSample: false` once the prices are real.
2. Put this folder in a GitHub repo and deploy it with the `Dockerfile` (Render, Railway or a VPS). Use one instance, about 1 GB RAM, and a persistent disk at `/data`. Customer accounts and files live on that disk, so turn on backups.
3. Set these on the host. Never put them in the code.

| Setting | Needed for | Example |
|---|---|---|
| `ORIGIN` | Everything | `https://tools.example.com` |
| `TRUST_PROXY` | Render or Railway: `1`. Behind Cloudflare: `cloudflare` | `1` |
| `ADMIN_TOKEN` | Your numbers page at `/admin` | a long random key |
| `BRANCH_TOKENS` | Branch orders | `{"pune-1":"a-long-random-key"}` |
| `BREVO_KEY`, `MAIL_FROM` | Confirm-email and reset-password emails | |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Online payment | webhook: `/api/razorpay`, event `payment.captured` |
| `GEMINI_KEY` | AI pictures (Google charges you for each one) | limits: `DRAW_PER_USER` 5, `DRAW_PER_DAY` 100 |

Anything you leave empty stays off, and the rest keeps working. Only use `TRUST_PROXY=cloudflare` if visitors cannot reach the server without going through Cloudflare.

4. Add the site to Google Search Console and submit `/sitemap.xml`.

**Website only, no accounts or orders:** run `node build.js` and upload the `dist` folder to any host.

## Branch printing
- Staff open `/counter` and type the branch key. "Paid, print now" releases a job. Jobs paid online release themselves.
- On the branch PC (Node 18+), run `server/agent.js` with `SERVER`, `KEY`, `PRINTER_BW` and `PRINTER_COLOUR`. Windows also needs SumatraPDF. Try `DRY_RUN=1` first.
- Binding and special paper still need a person.
- Files are deleted once printed. Unpaid orders go after 1 day, or 7 days if online payment was started. A paid order that never prints shows under "Needs attention" on `/admin`. Refunds are made in Razorpay.

## Change the look
`site/css/theme.css` holds the colours and fonts, `site/css/layout.css` the structure. Run `node build.js` after changes (the Dockerfile does this for you).

## Folders
- `site/js/tools/`: the tools. `site/js/kit.js`: shared parts. `site/js/price.js`: the price formula, used by the site and the server.
- `site/js/about.js`: the help text and Google titles for each tool.
- `site/js/account.js`: accounts, privacy and terms. The two legal pages are drafts, so have them checked.
- `site/js/tools/book-spine.js`: paper thickness. Replace the typical values with measured ones.
- `site/vendor/`: open-source engines, see `LICENSES.txt`.
- `server/`: the server (Node 22.13+), counter page, owner page and print agent.

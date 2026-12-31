// The one place where a print price is worked out. The website and the server both use it.
(function (root) {
  root.printPrice = (SITE, { bw, col, n, sz, two, pp, bd }) => {
    const R = SITE.rates, p = R.pages[sz], pages = bw + col, off = ([...R.bulk].reverse().find((b) => pages * n >= b[0]) || [0, 0])[1], ds = two === '2' ? R.doubleSided : 1, sheets = Math.ceil(pages / (two === '2' ? 2 : 1));
    if (!p || !(pp in R.paper) || !(bd in R.binding)) throw new Error('Choose the paper and binding again.');
    const print = (bw * p.bw + col * p.colour) * ds * n * (1 - off / 100), paper = sheets * n * R.paper[pp], bind = R.binding[bd] * n, net = print + paper + bind, gst = net * SITE.gst / 100;
    return { print, paper, bind, net, gst, off, sheets: sheets * n, total: Math.round((net + gst) * 100) / 100 };
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);

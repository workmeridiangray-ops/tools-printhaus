// SETTINGS: edit here. Everything the business needs to fill in is in this one file.
window.SITE = {
  name: 'Print Tools',
  orderUrl: '',        // store order page. When set, an "Order this print" button appears in every tool.
  whatsapp: '',        // digits with country code, e.g. '919876543210'. Turns on "Send on WhatsApp".
  server: '',          // leave empty. The server fills this in by itself when it runs the site.
  url: '',             // your web address, e.g. 'https://tools.example.com'. Needed for the Google sitemap.

  // Shown on the Privacy and Terms pages. Fill in before you go live.
  business: { name: '', address: '', email: '', phone: '' },
  refunds: '',         // your refund rule in one or two sentences. Razorpay asks for this on the site.

  // One line per branch: { id:'pune-1', name:'Balewadi, Pune', address:'', phone:'', hours:'', map:'https://…', lat:0, lng:0 }
  branches: [],

  // SAMPLE RATES in rupees, before GST. Replace them, then set ratesAreSample to false.
  ratesAreSample: true,
  gst: 18,
  rates: {
    pages: { A4: { bw: 2, colour: 10 }, A3: { bw: 5, colour: 20 }, Legal: { bw: 3, colour: 12 } },
    doubleSided: 0.9,                                   // each side costs this much of the normal rate
    paper: { 'Standard 75 gsm': 0, 'Bond 100 gsm': 1.5, 'Art paper 130 gsm': 4, 'Card 300 gsm': 9 },   // extra per sheet
    binding: { 'None': 0, 'Staple': 5, 'Spiral': 40, 'Soft cover': 120, 'Hard cover': 250 },            // per copy
    bulk: [[1, 0], [100, 5], [500, 10], [1000, 15]],    // [from this many pages, % off]
    // Used by the budget planner: [name, pieces in a pack, price per pack, occasions]
    products: [['Visiting cards', 100, 250, 'business'], ['Flyers A5', 100, 400, 'business event shop'], ['Round stickers', 100, 350, 'business shop event wedding'], ['Product labels', 100, 300, 'business shop'], ['Posters A3', 10, 300, 'event shop school'], ['Postcards', 50, 500, 'gift wedding event'], ['Invitations', 50, 900, 'wedding event'], ['Photo prints 4 × 6', 25, 250, 'gift wedding'], ['Certificates A4', 25, 500, 'school event'], ['ID cards', 10, 600, 'school business event'], ['Mug with photo', 1, 250, 'gift'], ['Thank you cards', 100, 450, 'shop business wedding'], ['Spiral notebook', 1, 120, 'gift school business'], ['Mailer box', 25, 750, 'shop business'], ['Table menu', 5, 300, 'shop'], ['Banner 3 × 2 ft', 1, 180, 'event shop school']],
    book: { bwPage: 0.6, colourPage: 2.5, cover: 25, bind: 20 }
  }
};

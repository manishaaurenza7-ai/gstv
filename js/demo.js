(function () {
  'use strict';
  const Demo = (window.Demo = {});

  Demo.load = function () {
    S.reset();
    const d = S.data;
    d.company = {
      ...d.company,
      name: 'Sunrise Edutech Solutions Pvt Ltd', tagline: 'Professional certifications & internships',
      gstType: 'regular', pan: 'AABCS1234E', gstin: G.makeGSTIN('37', 'AABCS1234E'), stateCode: '37',
      address: '2nd Floor, Skyline Towers, MG Road', city: 'Vijayawada', pincode: '520010',
      phone: '+91 98765 43210', email: 'accounts@sunrise-edutech.example', website: 'www.sunrise-edutech.example',
      bank: { name: 'Example Bank', holder: 'Sunrise Edutech Solutions Pvt Ltd', account: '123456789012', ifsc: 'EXMP0001234', branch: 'MG Road', upi: 'sunrise@examplebank' },
    };

    const mk = (name, state, pan, extra) => S.put('customers', { name, stateCode: state, pan, gstin: pan ? G.makeGSTIN(state, pan) : '', city: extra.city, address: extra.address || '', phone: extra.phone || '', email: extra.email || '', pincode: extra.pincode || '', creditDays: extra.creditDays === undefined ? '' : extra.creditDays });
    const C = [
      mk('Northbridge University', '36', 'AAAUN4521K', { city: 'Hyderabad', address: 'University Road', pincode: '500081', email: 'finance@northbridge.example', creditDays: 30 }),
      mk('Silverline Institute of Technology', '29', 'AAETS7788L', { city: 'Bengaluru', address: 'Electronic City Phase 1', pincode: '560100', email: 'accounts@silverline.example', creditDays: 15 }),
      mk('Crestwood Business School', '27', 'AAFCC3321P', { city: 'Pune', address: 'Baner Road', pincode: '411045', creditDays: 30 }),
      mk('Brightpath Labs LLP', '37', 'AAKFB9012M', { city: 'Guntur', address: 'Brodipet', pincode: '522002', creditDays: 15 }),
      mk('Anita Reddy', '37', '', { city: 'Vijayawada', phone: '9876500011', pincode: '520008', creditDays: 0 }),
    ];
    const V = [
      S.put('vendors', { name: 'CloudNest Hosting Pvt Ltd', stateCode: '29', pan: 'AABCC5566D', gstin: G.makeGSTIN('29', 'AABCC5566D'), city: 'Bengaluru' }),
      S.put('vendors', { name: 'Skyline Realty (Office rent)', stateCode: '37', pan: 'AAAFS1122H', gstin: G.makeGSTIN('37', 'AAAFS1122H'), city: 'Vijayawada' }),
      S.put('vendors', { name: 'AdWave Marketing', stateCode: '36', pan: 'AAGFA7788N', gstin: G.makeGSTIN('36', 'AAGFA7788N'), city: 'Hyderabad' }),
    ];
    const IT = [
      S.put('items', { name: 'Certified Data Analyst Program (per student)', kind: 'Service', hsn: '999293', unit: 'Student', rate: 35000, gst: 18, description: 'Instructor-led certification program' }),
      S.put('items', { name: 'Corporate training day', kind: 'Service', hsn: '999293', unit: 'Days', rate: 25000, gst: 18 }),
      S.put('items', { name: 'Internship placement fee', kind: 'Service', hsn: '998513', unit: 'Student', rate: 8000, gst: 18 }),
      S.put('items', { name: 'Learning platform license', kind: 'Service', hsn: '997331', unit: 'License', rate: 1200, gst: 18 }),
      S.put('items', { name: 'Printed study material', kind: 'Goods', hsn: '4901', unit: 'Set', rate: 900, gst: 0 }),
    ];

    const today = U.today();
    const ago = (n) => U.addDays(today, -n);
    let seed = 7;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
    const mkDoc = (type, daysAgo, cust, lineSpecs, extra) => {
      const date = ago(daysAgo);
      const c = C[cust];
      const lines = lineSpecs.map(([ix, qty, disc]) => { const it = IT[ix]; return { id: U.uid(), itemId: it.id, desc: it.name, hsn: it.hsn, qty, unit: it.unit, rate: it.rate, discPct: disc || 0, gst: it.gst, custom: {} }; });
      const doc = {
        type, number: S.peekNo(type, date), date, dueDate: type === 'creditnote' ? '' : U.addDays(date, type === 'quotation' ? 15 : (c.creditDays === '' ? 15 : c.creditDays)),
        customerId: c.id, customer: { name: c.name, gstin: c.gstin, pan: c.pan, address: c.address, city: c.city, stateCode: c.stateCode, pincode: c.pincode, phone: c.phone, email: c.email },
        placeOfSupply: c.stateCode, reverseCharge: false, poNo: '', shipTo: '', lines, notes: '', terms: S.data.prefs.terms[type], showBank: true, roundOff: true, custom: {}, status: type === 'quotation' ? 'sent' : 'draft', ...(extra || {}),
      };
      const rec = S.put('docs', doc);
      S.bumpNo(type, date);
      return rec;
    };
    const rc = (inv, daysAgo, frac, mode) => {
      const date = ago(daysAgo);
      const total = Docs.calc(inv).grand;
      S.put('receipts', { number: S.peekNo('receipt', date), date, customerId: inv.customerId, invoiceId: inv.id, amount: U.r2(total * frac), tds: 0, mode: mode || 'NEFT', reference: 'UTR' + Math.floor(rnd() * 1e9), custom: {} });
      S.bumpNo('receipt', date);
    };

    const q1 = mkDoc('quotation', 150, 2, [[0, 12, 5]], { status: 'accepted' });
    mkDoc('quotation', 12, 0, [[1, 6], [3, 200, 10]], { status: 'sent' });
    mkDoc('proforma', 140, 1, [[2, 20]]);
    const plan = [[165, 0, [[0, 10]], 1], [150, 1, [[2, 25]], 1], [135, 2, [[1, 4], [4, 40]], 1], [118, 3, [[3, 150]], 1], [96, 0, [[0, 8, 5]], 1], [80, 1, [[1, 3]], 1], [62, 4, [[0, 1]], 1], [45, 2, [[2, 15], [3, 60]], 0.6], [28, 3, [[1, 5]], 0], [14, 0, [[0, 6]], 0], [6, 1, [[2, 30]], 0]];
    let lastInv;
    plan.forEach(([da, ci, ls, frac], i) => {
      const inv = mkDoc('invoice', da, ci, ls, { poNo: i % 3 === 0 ? 'PO-' + (1000 + i) : '' });
      if (frac > 0) rc(inv, Math.max(da - 12, 1), frac, i % 2 ? 'UPI' : 'NEFT');
      lastInv = inv;
    });
    mkDoc('creditnote', 30, 3, [[1, 1]], { poNo: 'Against ' + lastInv.number });
    S.data.docs.find((x) => x.id === q1.id).convertedTo = [];
    S.commit();

    const exp = [[160, 'Rent', 1, 40000, 18, 0], [130, 'Rent', 1, 40000, 18, 0], [100, 'Rent', 1, 40000, 18, 0], [70, 'Rent', 1, 40000, 18, 0], [40, 'Rent', 1, 40000, 18, 0], [10, 'Rent', 1, 40000, 18, 1], [155, 'Software & subscriptions', 0, 22000, 18, 0], [95, 'Software & subscriptions', 0, 22000, 18, 0], [35, 'Software & subscriptions', 0, 22000, 18, 1], [120, 'Marketing & advertising', 2, 30000, 18, 0], [55, 'Marketing & advertising', 2, 45000, 18, 1], [75, 'Salaries & wages', null, 180000, 0, 0], [45, 'Salaries & wages', null, 180000, 0, 0], [15, 'Salaries & wages', null, 185000, 0, 1]];
    exp.forEach(([da, cat, vi, amt, gst, unpaid], i) => {
      const v = vi === null ? null : V[vi];
      S.put('expenses', { date: ago(da), vendorId: v ? v.id : '', category: cat, billNo: 'B-' + (200 + i), description: cat, taxable: amt, gst, itc: gst ? 'Yes' : 'No', status: unpaid ? 'Unpaid' : 'Paid', paidOn: unpaid ? '' : ago(da - 2), mode: 'NEFT', custom: {} });
    });
    S.put('incomes', { date: ago(90), description: 'Bank interest', category: 'Interest', amount: 3200, gst: 0, mode: 'NEFT', custom: {} });
    S.put('incomes', { date: ago(40), description: 'Referral commission', category: 'Commission', amount: 15000, gst: 18, customerId: C[1].id, mode: 'UPI', custom: {} });
    S.commit();
  };
})();

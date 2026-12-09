(function () {
  'use strict';
  const S = (window.S = {});
  const KEY = 'gstbooks.v1';
  const COLLS = ['customers', 'vendors', 'items', 'docs', 'receipts', 'expenses', 'incomes'];
  S.COLLS = COLLS;
  S.storageOK = true;

  function defaults() {
    return {
      v: 1,
      company: {
        name: '', tagline: '', gstType: 'regular', gstin: '', pan: '', cin: '',
        address: '', city: '', stateCode: '', pincode: '', phone: '', email: '', website: '',
        logo: '', signature: '', accent: '#1f4fd8',
        bank: { name: '', holder: '', account: '', ifsc: '', branch: '', upi: '' },
      },
      prefs: {
        fyStartMonth: 4,
        prefixes: { quotation: 'QTN', proforma: 'PI', invoice: 'INV', creditnote: 'CN', receipt: 'REC' },
        dueDays: 15,
        validityDays: 15,
        defaultGst: 18,
        notes: '',
        terms: {
          quotation: '1. Prices are valid until the date shown above.\n2. GST is charged as applicable at the time of invoicing.\n3. Work starts after written acceptance of this quotation.',
          proforma: 'This is a proforma invoice and not a demand for GST. A tax invoice will be issued on receipt of payment / delivery.',
          invoice: '1. Payment is due by the due date shown above.\n2. Interest may be charged on overdue amounts.\n3. Subject to local jurisdiction.',
          creditnote: 'Issued against the invoice referred above.',
        },
        categories: ['Rent', 'Salaries & wages', 'Software & subscriptions', 'Marketing & advertising', 'Professional fees', 'Travel & conveyance', 'Utilities', 'Office supplies', 'Training & content', 'Bank charges', 'Other'],
        incomeCategories: ['Interest', 'Commission', 'Rent received', 'Scrap sale', 'Grant / subsidy', 'Other'],
        units: ['Nos', 'Hrs', 'Days', 'Months', 'Kg', 'Mtr', 'Set', 'Pack', 'Student', 'License'],
      },
      customers: [], vendors: [], items: [], docs: [], receipts: [], expenses: [], incomes: [],
      customCols: {}, colPrefs: {}, counters: {},
    };
  }

  function merge(base, src) {
    const out = base;
    if (!src || typeof src !== 'object') return out;
    COLLS.forEach((c) => {
      if (Array.isArray(src[c])) out[c] = src[c].filter((x) => x && typeof x === 'object' && typeof x.id === 'string');
    });
    if (src.company && typeof src.company === 'object') out.company = { ...out.company, ...src.company, bank: { ...out.company.bank, ...(src.company.bank || {}) } };
    if (src.prefs && typeof src.prefs === 'object') {
      out.prefs = { ...out.prefs, ...src.prefs, prefixes: { ...out.prefs.prefixes, ...(src.prefs.prefixes || {}) }, terms: { ...out.prefs.terms, ...(src.prefs.terms || {}) } };
    }
    ['customCols', 'colPrefs', 'counters'].forEach((k) => {
      if (src[k] && typeof src[k] === 'object' && !Array.isArray(src[k])) out[k] = src[k];
    });
    return out;
  }

  S.load = function () {
    let parsed = null;
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) parsed = JSON.parse(raw);
    } catch (e) {
      S.storageOK = false;
    }
    S.data = merge(defaults(), parsed);
    try {
      localStorage.setItem('gstbooks.probe', '1');
      localStorage.removeItem('gstbooks.probe');
    } catch (e) {
      S.storageOK = false;
    }
  };

  S.commit = function () {
    try {
      localStorage.setItem(KEY, JSON.stringify(S.data));
      S.storageOK = true;
    } catch (e) {
      S.storageOK = false;
      if (window.UI) UI.toast('Could not save: browser storage is full or blocked. Download a backup now.', 'err');
    }
  };

  S.get = (coll, id) => S.data[coll].find((x) => x.id === id);
  S.put = function (coll, o) {
    const arr = S.data[coll];
    const now = new Date().toISOString();
    if (o.id) {
      const i = arr.findIndex((x) => x.id === o.id);
      if (i >= 0) {
        arr[i] = { ...o, updatedAt: now };
        S.commit();
        return arr[i];
      }
    }
    const rec = { ...o, id: o.id || U.uid(), createdAt: now, updatedAt: now };
    arr.push(rec);
    S.commit();
    return rec;
  };
  S.del = function (coll, id) {
    S.data[coll] = S.data[coll].filter((x) => x.id !== id);
    S.commit();
  };

  // ---- document numbering: PREFIX/FY/0001 (max 16 chars, as required for GST invoices)
  const noKey = (type, fy) => type + '|' + fy;
  S.peekNo = function (type, date) {
    const p = S.data.prefs;
    const fy = U.fyOf(date || U.today(), p.fyStartMonth);
    let n = (S.data.counters[noKey(type, fy)] || 0) + 1;
    const exists = (num) =>
      type === 'receipt' ? S.data.receipts.some((r) => r.number === num) : S.data.docs.some((d) => d.type === type && d.number === num);
    let num;
    do {
      num = p.prefixes[type] + '/' + fy + '/' + U.pad(n, 4);
      n++;
    } while (exists(num));
    return num;
  };
  S.bumpNo = function (type, date) {
    const fy = U.fyOf(date || U.today(), S.data.prefs.fyStartMonth);
    const k = noKey(type, fy);
    S.data.counters[k] = (S.data.counters[k] || 0) + 1;
    S.commit();
  };

  S.exportJSON = () => JSON.stringify({ ...S.data, exportedAt: new Date().toISOString(), app: 'gst-books' }, null, 1);
  S.importJSON = function (text) {
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch (e) {
      throw new Error('That file is not valid JSON.');
    }
    if (!parsed || typeof parsed !== 'object' || (parsed.app !== 'gst-books' && !parsed.company)) throw new Error('This does not look like a GST Books backup.');
    S.data = merge(defaults(), parsed);
    S.commit();
  };
  S.reset = function () {
    S.data = defaults();
    S.commit();
  };
})();

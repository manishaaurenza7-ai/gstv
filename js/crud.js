(function () {
  'use strict';
  const Crud = (window.Crud = {});
  const ACT = UI.ACT;
  const esc = U.esc;
  const CFG = {};
  const company = () => S.data.company;

  const rateOpts = () => G.RATES.map((r) => ({ v: r, l: r + '%' }));
  const stateName = (c) => G.stateName(c);

  function partyBase() {
    return [
      { key: 'name', label: 'Name / Company', req: true, full: true, max: 120 },
      { key: 'gstin', label: 'GSTIN', hint: '15 characters, checksum validated. Leave blank if unregistered.', max: 15 },
      { key: 'pan', label: 'PAN', max: 10 },
      { key: 'contact', label: 'Contact person' },
      { key: 'phone', label: 'Phone', type: 'tel' },
      { key: 'email', label: 'Email', type: 'email' },
      { key: 'stateCode', label: 'State', type: 'select', options: G.stateOptions(), req: true },
      { key: 'city', label: 'City' },
      { key: 'address', label: 'Address', type: 'textarea', full: true },
      { key: 'pincode', label: 'Pincode', max: 6 },
    ];
  }
  function partyBefore(v) {
    v.gstin = (v.gstin || '').toUpperCase().replace(/\s/g, '');
    v.pan = (v.pan || '').toUpperCase().replace(/\s/g, '');
    if (v.gstin) {
      if (!G.validGSTIN(v.gstin)) return 'GSTIN is not valid. Check the 15 characters (the last one is a checksum).';
      if (v.stateCode && v.gstin.slice(0, 2) !== v.stateCode) return 'The first two digits of the GSTIN (' + v.gstin.slice(0, 2) + ') do not match the selected state.';
      if (!v.pan) v.pan = v.gstin.slice(2, 12);
    }
    if (v.pan && !G.validPAN(v.pan)) return 'PAN is not valid (format AAAAA9999A).';
    if (v.pincode && !/^\d{6}$/.test(v.pincode)) return 'Pincode must be 6 digits.';
  }

  const partyCols = () => [
    { key: 'name', label: 'Name', get: (r) => r.name, html: (r) => '<b>' + esc(r.name) + '</b>' },
    { key: 'gstin', label: 'GSTIN', get: (r) => r.gstin || '' },
    { key: 'state', label: 'State', get: (r) => stateName(r.stateCode) },
    { key: 'city', label: 'City', get: (r) => r.city || '' },
    { key: 'phone', label: 'Phone', get: (r) => r.phone || '' },
    { key: 'email', label: 'Email', get: (r) => r.email || '' },
  ];

  const itemName = (id, coll) => { const r = id && S.get(coll, id); return r ? r.name : ''; };

  CFG.customers = {
    entity: 'customers', coll: 'customers', title: 'Customers', singular: 'Customer',
    fields: () => partyBase().concat([
      { key: 'shipTo', label: 'Default shipping address (if different)', type: 'textarea', full: true },
      { key: 'creditDays', label: 'Credit period (days)', type: 'number', min: 0, hint: 'Used to set the invoice due date' },
    ]),
    before: partyBefore,
    cols: () => partyCols().concat([{ key: 'bal', label: 'Outstanding', type: 'money', sum: true, get: (r) => Docs.customerBalance(r.id) }]),
    canDelete: (r) => {
      const n = S.data.docs.filter((d) => d.customerId === r.id).length + S.data.receipts.filter((x) => x.customerId === r.id).length;
      return n ? 'This customer has ' + n + ' document(s) / receipt(s). Delete those first, or just edit the customer.' : '';
    },
  };
  CFG.vendors = {
    entity: 'vendors', coll: 'vendors', title: 'Vendors', singular: 'Vendor',
    fields: () => partyBase().concat([{ key: 'bank', label: 'Bank details for payment', type: 'textarea', full: true }]),
    before: partyBefore,
    cols: () => partyCols().concat([{ key: 'bal', label: 'Payable', type: 'money', sum: true, get: (r) => Crud.vendorPayable(r.id) }]),
    canDelete: (r) => {
      const n = S.data.expenses.filter((x) => x.vendorId === r.id).length;
      return n ? 'This vendor has ' + n + ' expense(s). Delete those first, or just edit the vendor.' : '';
    },
  };
  Crud.vendorPayable = (id) => U.r2(S.data.expenses.filter((e) => e.vendorId === id && e.status !== 'Paid').reduce((s, e) => s + Crud.expTotals(e).total, 0));

  CFG.items = {
    entity: 'items', coll: 'items', title: 'Items & services', singular: 'Item',
    fields: () => [
      { key: 'name', label: 'Item / service name', req: true, full: true, max: 150 },
      { key: 'kind', label: 'Type', type: 'select', blank: false, options: ['Service', 'Goods'] },
      { key: 'hsn', label: 'HSN / SAC code', hint: '4, 6 or 8 digits', max: 8 },
      { key: 'unit', label: 'Unit', type: 'select', options: S.data.prefs.units },
      { key: 'rate', label: 'Default rate (₹, excl. GST)', type: 'number', min: 0 },
      { key: 'gst', label: 'GST rate', type: 'select', blank: false, options: rateOpts() },
      { key: 'description', label: 'Description', type: 'textarea', full: true },
    ],
    defaults: () => ({ kind: 'Service', gst: S.data.prefs.defaultGst }),
    before: (v) => {
      if (v.hsn && !/^\d{4}(\d{2}(\d{2})?)?$/.test(v.hsn)) return 'HSN / SAC must be 4, 6 or 8 digits.';
      v.gst = U.num(v.gst);
    },
    cols: () => [
      { key: 'name', label: 'Name', get: (r) => r.name, html: (r) => '<b>' + esc(r.name) + '</b>' },
      { key: 'kind', label: 'Type', get: (r) => r.kind || '' },
      { key: 'hsn', label: 'HSN / SAC', get: (r) => r.hsn || '' },
      { key: 'unit', label: 'Unit', get: (r) => r.unit || '' },
      { key: 'rate', label: 'Rate', type: 'money', get: (r) => (r.rate === '' ? '' : r.rate) },
      { key: 'gst', label: 'GST %', type: 'num', get: (r) => r.gst },
    ],
  };

  // ---- expenses (purchase bills) ----
  Crud.expTotals = function (e) {
    const vendor = e.vendorId && S.get('vendors', e.vendorId);
    const intra = !vendor || !vendor.stateCode || vendor.stateCode === company().stateCode;
    const t = G.simpleTax(e.taxable, e.gst, intra);
    return { ...t, taxable: U.num(e.taxable), total: U.r2(U.num(e.taxable) + t.tax), intra };
  };
  CFG.expenses = {
    entity: 'expenses', coll: 'expenses', title: 'Expenses', singular: 'Expense',
    fields: () => [
      { key: 'date', label: 'Bill date', type: 'date', req: true },
      { key: 'vendorId', label: 'Vendor', type: 'select', options: S.data.vendors.map((v) => ({ v: v.id, l: v.name })) },
      { key: 'category', label: 'Category', type: 'select', options: S.data.prefs.categories, req: true },
      { key: 'billNo', label: 'Vendor bill no.' },
      { key: 'description', label: 'Description', full: true },
      { key: 'taxable', label: 'Taxable amount (₹)', type: 'number', min: 0, req: true },
      { key: 'gst', label: 'GST rate', type: 'select', blank: false, options: rateOpts() },
      { key: 'itc', label: 'Input tax credit', type: 'select', blank: false, options: [{ v: 'Yes', l: 'Eligible (claim ITC)' }, { v: 'No', l: 'Not eligible / blocked' }] },
      { key: 'status', label: 'Payment status', type: 'select', blank: false, options: ['Unpaid', 'Paid'] },
      { key: 'paidOn', label: 'Paid on', type: 'date' },
      { key: 'mode', label: 'Payment mode', type: 'select', options: ['UPI', 'NEFT', 'RTGS', 'IMPS', 'Cheque', 'Cash', 'Card'] },
      { key: 'notes', label: 'Notes', type: 'textarea', full: true },
    ],
    defaults: () => ({ date: U.today(), gst: S.data.prefs.defaultGst, itc: 'Yes', status: 'Unpaid' }),
    before: (v) => {
      v.gst = U.num(v.gst);
      if (v.status === 'Paid' && !v.paidOn) v.paidOn = v.date;
    },
    cols: () => [
      { key: 'date', label: 'Date', type: 'date', get: (r) => r.date },
      { key: 'vendor', label: 'Vendor', get: (r) => itemName(r.vendorId, 'vendors') },
      { key: 'category', label: 'Category', get: (r) => r.category || '' },
      { key: 'billNo', label: 'Bill no.', get: (r) => r.billNo || '' },
      { key: 'description', label: 'Description', get: (r) => r.description || '' },
      { key: 'taxable', label: 'Taxable', type: 'money', sum: true, get: (r) => U.num(r.taxable) },
      { key: 'tax', label: 'GST', type: 'money', sum: true, get: (r) => Crud.expTotals(r).tax },
      { key: 'total', label: 'Total', type: 'money', sum: true, get: (r) => Crud.expTotals(r).total },
      { key: 'status', label: 'Status', get: (r) => r.status, html: (r) => UI.badge(r.status, r.status === 'Paid' ? 'ok' : 'warn') },
    ],
    defaultSort: (a, b) => (a.date < b.date ? 1 : -1),
  };

  // ---- other income (non-invoice revenue) ----
  Crud.incTotals = function (i) {
    const cust = i.customerId && S.get('customers', i.customerId);
    const intra = !cust || !cust.stateCode || cust.stateCode === company().stateCode;
    const t = G.simpleTax(i.amount, i.gst, intra);
    return { ...t, taxable: U.num(i.amount), total: U.r2(U.num(i.amount) + t.tax), intra };
  };
  CFG.incomes = {
    entity: 'incomes', coll: 'incomes', title: 'Other income', singular: 'Income entry',
    fields: () => [
      { key: 'date', label: 'Date', type: 'date', req: true },
      { key: 'description', label: 'Description', req: true, full: true },
      { key: 'category', label: 'Category', type: 'select', options: S.data.prefs.incomeCategories },
      { key: 'customerId', label: 'Received from (customer)', type: 'select', options: S.data.customers.map((c) => ({ v: c.id, l: c.name })) },
      { key: 'amount', label: 'Amount excl. GST (₹)', type: 'number', min: 0, req: true },
      { key: 'gst', label: 'GST rate', type: 'select', blank: false, options: rateOpts() },
      { key: 'mode', label: 'Mode', type: 'select', options: ['UPI', 'NEFT', 'RTGS', 'IMPS', 'Cheque', 'Cash', 'Card'] },
      { key: 'reference', label: 'Reference' },
      { key: 'notes', label: 'Notes', type: 'textarea', full: true },
    ],
    defaults: () => ({ date: U.today(), gst: 0 }),
    before: (v) => { v.gst = U.num(v.gst); },
    cols: () => [
      { key: 'date', label: 'Date', type: 'date', get: (r) => r.date },
      { key: 'description', label: 'Description', get: (r) => r.description || '' },
      { key: 'category', label: 'Category', get: (r) => r.category || '' },
      { key: 'customer', label: 'From', get: (r) => itemName(r.customerId, 'customers') },
      { key: 'amount', label: 'Amount', type: 'money', sum: true, get: (r) => U.num(r.amount) },
      { key: 'tax', label: 'GST', type: 'money', sum: true, get: (r) => Crud.incTotals(r).tax },
      { key: 'total', label: 'Total', type: 'money', sum: true, get: (r) => Crud.incTotals(r).total },
      { key: 'mode', label: 'Mode', get: (r) => r.mode || '' },
    ],
    defaultSort: (a, b) => (a.date < b.date ? 1 : -1),
  };

  // ---------- generic open / list ----------
  /** Opens the add/edit dialog. cb(record) is called after saving. */
  Crud.open = function (entity, id, cb, preset) {
    const cfg = CFG[entity];
    const rec = id ? S.get(cfg.coll, id) : null;
    const values = rec || { ...(cfg.defaults ? cfg.defaults() : {}), ...(preset || {}) };
    UI.openForm({
      title: (rec ? 'Edit ' : 'New ') + cfg.singular.toLowerCase(),
      entity: cfg.entity,
      fields: cfg.fields(),
      values,
      wide: true,
      onSubmit: (v) => {
        const err = cfg.before && cfg.before(v);
        if (err) return err;
        const saved = S.put(cfg.coll, { ...(rec || {}), ...v, custom: { ...((rec && rec.custom) || {}), ...v.custom } });
        UI.toast(cfg.singular + ' saved');
        if (cb) cb(saved);
        UI.rerender();
      },
    });
  };

  Crud.tableCfg = function (entity, extra) {
    const cfg = CFG[entity];
    return {
      id: entity, entity, title: cfg.title, csvName: entity,
      cols: cfg.cols(),
      rows: () => S.data[cfg.coll],
      defaultSort: cfg.defaultSort,
      empty: 'No ' + cfg.title.toLowerCase() + ' yet. Click “Add” to create the first one.',
      addHTML: '<button class="btn primary" data-act="crud-add" data-e="' + entity + '">+ Add ' + esc(cfg.singular.toLowerCase()) + '</button>',
      actions: (r) => '<button class="btn sm" data-act="crud-edit" data-e="' + entity + '" data-id="' + r.id + '">Edit</button> <button class="btn sm danger" data-act="crud-del" data-e="' + entity + '" data-id="' + r.id + '">Delete</button>',
      ...(extra || {}),
    };
  };

  Crud.render = function (entity) {
    const cfg = CFG[entity];
    return '<div class="page-head"><h1>' + esc(cfg.title) + '</h1></div><div class="card">' + UI.table(Crud.tableCfg(entity)) + '</div>';
  };

  ACT['crud-add'] = (el) => Crud.open(el.dataset.e);
  ACT['crud-edit'] = (el) => Crud.open(el.dataset.e, el.dataset.id);
  ACT['crud-del'] = async (el) => {
    const cfg = CFG[el.dataset.e];
    const rec = S.get(cfg.coll, el.dataset.id);
    if (!rec) return;
    const block = cfg.canDelete && cfg.canDelete(rec);
    if (block) return UI.toast(block, 'err');
    if (!(await UI.confirm('Delete this ' + cfg.singular.toLowerCase() + '? This cannot be undone.'))) return;
    S.del(cfg.coll, rec.id);
    UI.toast(cfg.singular + ' deleted');
    UI.rerender();
  };

  Crud.CFG = CFG;
})();

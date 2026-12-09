(function () {
  'use strict';
  const Docs = (window.Docs = {});
  const ACT = UI.ACT;
  const esc = U.esc;
  const co = () => S.data.company;

  const TYPES = {
    quotation: { label: 'Quotation', plural: 'Quotations', route: 'quotations', title: 'QUOTATION', dateLbl: 'Valid until' },
    proforma: { label: 'Proforma invoice', plural: 'Proforma invoices', route: 'proformas', title: 'PROFORMA INVOICE', dateLbl: 'Due date' },
    invoice: { label: 'Invoice', plural: 'Invoices', route: 'invoices', title: 'TAX INVOICE', dateLbl: 'Due date' },
    creditnote: { label: 'Credit note', plural: 'Credit notes', route: 'creditnotes', title: 'CREDIT NOTE', dateLbl: '' },
  };
  Docs.TYPES = TYPES;
  const MODES = ['UPI', 'NEFT', 'RTGS', 'IMPS', 'Cheque', 'Cash', 'Card'];

  Docs.calc = (d) => G.calc(d, co());
  Docs.paidOf = (invId) => U.r2(S.data.receipts.filter((r) => r.invoiceId === invId).reduce((s, r) => s + U.num(r.amount) + U.num(r.tds), 0));
  Docs.balanceOf = (d) => U.r2(Docs.calc(d).grand - Docs.paidOf(d.id));
  Docs.status = function (d) {
    if (d.type === 'invoice') {
      if (d.cancelled) return 'cancelled';
      const t = Docs.calc(d).grand;
      const p = Docs.paidOf(d.id);
      if (t > 0 && p >= t - 0.005) return 'paid';
      if (d.dueDate && d.dueDate < U.today()) return 'overdue';
      return p > 0 ? 'partial' : 'unpaid';
    }
    if (d.type === 'creditnote') return d.cancelled ? 'cancelled' : 'issued';
    return d.status || 'draft';
  };
  const KIND = { paid: 'ok', accepted: 'ok', issued: 'ok', converted: 'ok', overdue: 'bad', rejected: 'bad', cancelled: 'bad', partial: 'warn', unpaid: 'warn', sent: 'info', draft: '' };
  const badge = (d) => { const s = Docs.status(d); return UI.badge(s.charAt(0).toUpperCase() + s.slice(1), KIND[s]); };

  Docs.customerBalance = function (cid) {
    let bal = 0;
    S.data.docs.forEach((d) => {
      if (d.customerId !== cid || d.cancelled) return;
      if (d.type === 'invoice') bal += Docs.calc(d).grand;
      else if (d.type === 'creditnote') bal -= Docs.calc(d).grand;
    });
    S.data.receipts.forEach((r) => { if (r.customerId === cid) bal -= U.num(r.amount) + U.num(r.tds); });
    return U.r2(bal);
  };

  const snapshot = (c) => (c ? { name: c.name, gstin: c.gstin || '', pan: c.pan || '', address: c.address || '', city: c.city || '', stateCode: c.stateCode || '', pincode: c.pincode || '', phone: c.phone || '', email: c.email || '' } : {});
  const hiddenLines = () => ((S.data.colPrefs.lines || {}).hidden || []);
  const LINE_BASE = [
    { key: 'hsn', label: 'HSN / SAC' },
    { key: 'unit', label: 'Unit' },
    { key: 'disc', label: 'Discount %' },
    { key: 'desc', label: 'Item / description', locked: true },
    { key: 'qty', label: 'Quantity', locked: true },
    { key: 'rate', label: 'Rate', locked: true },
    { key: 'gst', label: 'GST % (regular GST only)', locked: true },
  ];

  // ================= LIST PAGES =================
  Docs.renderList = function (type) {
    const T = TYPES[type];
    const isInv = type === 'invoice';
    const cols = [
      { key: 'number', label: 'Number', get: (r) => r.number, html: (r) => '<a href="#/view/' + r.id + '"><b>' + esc(r.number) + '</b></a>' },
      { key: 'date', label: 'Date', type: 'date', get: (r) => r.date },
      { key: 'customer', label: 'Customer', get: (r) => (r.customer || {}).name || '' },
    ];
    if (T.dateLbl) cols.push({ key: 'due', label: T.dateLbl, type: 'date', get: (r) => r.dueDate || '' });
    cols.push(
      { key: 'taxable', label: 'Taxable', type: 'money', sum: true, get: (r) => Docs.calc(r).taxable },
      { key: 'tax', label: 'GST', type: 'money', sum: true, get: (r) => Docs.calc(r).tax },
      { key: 'total', label: 'Total', type: 'money', sum: true, get: (r) => Docs.calc(r).grand }
    );
    if (isInv) {
      cols.push(
        { key: 'paid', label: 'Received', type: 'money', sum: true, get: (r) => Docs.paidOf(r.id) },
        { key: 'bal', label: 'Balance', type: 'money', sum: true, get: (r) => (r.cancelled ? 0 : Docs.balanceOf(r)) }
      );
    }
    cols.push({ key: 'status', label: 'Status', get: (r) => Docs.status(r), html: badge });
    const cfg = {
      id: 'docs-' + type, entity: 'docs', title: T.plural, csvName: T.route, cols,
      rows: () => S.data.docs.filter((d) => d.type === type),
      defaultSort: (a, b) => (a.date === b.date ? (a.number < b.number ? 1 : -1) : a.date < b.date ? 1 : -1),
      empty: 'No ' + T.plural.toLowerCase() + ' yet.',
      addHTML: '<a class="btn primary" href="#/edit/' + type + '/new">+ New ' + esc(T.label.toLowerCase()) + '</a>',
      actions: (r) => {
        let h = '<a class="btn sm" href="#/view/' + r.id + '">View</a> <a class="btn sm" href="#/edit/' + r.id + '">Edit</a> ';
        if (isInv && !r.cancelled && Docs.balanceOf(r) > 0.004) h += '<button class="btn sm" data-act="receive" data-id="' + r.id + '">Receive</button> ';
        h += '<button class="btn sm" data-act="doc-copy" data-id="' + r.id + '">Copy</button> <button class="btn sm danger" data-act="doc-del" data-id="' + r.id + '">Delete</button>';
        return h;
      },
    };
    return '<div class="page-head"><h1>' + esc(T.plural) + '</h1></div><div class="card">' + UI.table(cfg) + '</div>';
  };

  // ================= EDITOR =================
  let ED = null;
  function blankLine() {
    return { id: U.uid(), itemId: '', desc: '', hsn: '', qty: 1, unit: '', rate: '', discPct: '', gst: S.data.prefs.defaultGst, custom: {} };
  }
  function dueFor(type, date, cust) {
    const p = S.data.prefs;
    if (type === 'quotation') return U.addDays(date, p.validityDays);
    if (type === 'creditnote') return '';
    return U.addDays(date, cust && cust.creditDays !== '' && cust.creditDays !== undefined ? U.num(cust.creditDays) : p.dueDays);
  }

  Docs.renderEditor = function (arg) {
    const key = arg.isNew ? 'new:' + arg.type : arg.id;
    if (!ED || ED.key !== key) {
      if (arg.isNew) {
        const today = U.today();
        const p = S.data.prefs;
        const auto = S.peekNo(arg.type, today);
        ED = {
          key, auto,
          draft: {
            type: arg.type, number: auto, date: today, dueDate: dueFor(arg.type, today), customerId: '', placeOfSupply: co().stateCode || '',
            reverseCharge: false, poNo: '', shipTo: '', lines: [blankLine()], notes: p.notes || '', terms: p.terms[arg.type] || '',
            showBank: true, roundOff: true, custom: {}, status: 'draft',
          },
        };
      } else {
        const d = S.get('docs', arg.id);
        if (!d) return '<div class="card">Document not found.</div>';
        ED = { key, auto: null, draft: U.clone(d) };
        if (!ED.draft.lines.length) ED.draft.lines.push(blankLine());
      }
    }
    const d = ED.draft;
    const T = TYPES[d.type];
    const regular = co().gstType === 'regular';
    const customers = S.data.customers.map((c) => ({ v: c.id, l: c.name }));
    const hdrCustom = UI.customFields('docs');
    const poLabel = d.type === 'creditnote' ? 'Against invoice no. / date' : 'PO / reference no.';
    const warn = !co().name ? '<div class="notice">Your company details are empty. <a href="#/settings">Set up your company profile and logo</a> so they print on the document.</div>' : '';
    return (
      '<div class="page-head"><h1>' + (d.id ? 'Edit ' : 'New ') + esc(T.label.toLowerCase()) + '</h1><div class="row"><a class="btn" href="#/' + (d.id ? 'view/' + d.id : T.route) + '" data-act="ed-cancel">Cancel</a><button class="btn primary" data-act="doc-save">Save ' + esc(T.label.toLowerCase()) + '</button></div></div>' + warn +
      '<div class="card"><div class="fgrid g3">' +
      UI.field({ key: 'number', label: T.label + ' number', req: true, max: 16, hint: 'Max 16 characters (GST rule 46)' }, d.number).replace('name="number"', 'name="number" data-bind="number"') +
      UI.field({ key: 'date', label: 'Date', type: 'date', req: true }, d.date).replace('name="date"', 'name="date" data-bind="date"') +
      (T.dateLbl ? UI.field({ key: 'dueDate', label: T.dateLbl, type: 'date' }, d.dueDate).replace('name="dueDate"', 'name="dueDate" data-bind="dueDate"') : '') +
      '<div class="fld"><label for="f_customerId">Customer *</label><div class="row"><select id="f_customerId" data-bind="customerId" class="grow"><option value="">Select customer…</option>' + UI.opts(customers, d.customerId) + '</select><button class="btn" data-act="ed-newcust" type="button">+ New</button></div><small id="custinfo"></small></div>' +
      '<div class="fld"><label for="f_pos">Place of supply *</label><select id="f_pos" data-bind="placeOfSupply">' + UI.opts(G.stateOptions(), d.placeOfSupply) + '</select><small id="posinfo"></small></div>' +
      UI.field({ key: 'poNo', label: poLabel }, d.poNo).replace('name="poNo"', 'name="poNo" data-bind="poNo"') +
      '<div class="fld full"><label for="f_ship">Shipping address (optional)</label><textarea id="f_ship" rows="2" data-bind="shipTo">' + esc(d.shipTo) + '</textarea></div>' +
      (regular && d.type !== 'quotation' ? '<div class="fld"><label class="chk"><input type="checkbox" data-bind="reverseCharge"' + (d.reverseCharge ? ' checked' : '') + '> Tax payable on reverse charge</label></div>' : '') +
      '<div class="fld"><label class="chk"><input type="checkbox" data-bind="roundOff"' + (d.roundOff !== false ? ' checked' : '') + '> Round off total</label></div>' +
      hdrCustom.map((c) => UI.field(c.f, (d.custom || {})[c.key], 'c_' + c.key).replace('name="c_' + c.key + '"', 'name="c_' + c.key + '" data-hc="' + c.key + '"')).join('') +
      '</div><div class="row end"><button class="btn sm" data-act="ed-hdrcols" type="button">+ Add header field</button></div></div>' +
      '<div class="card"><div class="row spread"><h2>Items</h2><button class="btn sm" data-act="ed-linecols" type="button">Columns</button></div><div class="tablewrap"><table class="grid lines"><thead>' + linesHead() + '</thead><tbody id="linesbody">' + d.lines.map(lineRow).join('') + '</tbody></table></div><div class="row"><button class="btn" data-act="line-add" type="button">+ Add line</button></div></div>' +
      '<div class="cols2"><div class="card"><div class="fld"><label for="f_notes">Notes</label><textarea id="f_notes" rows="3" data-bind="notes">' + esc(d.notes) + '</textarea></div><div class="fld"><label for="f_terms">Terms & conditions</label><textarea id="f_terms" rows="5" data-bind="terms">' + esc(d.terms) + '</textarea></div><label class="chk"><input type="checkbox" data-bind="showBank"' + (d.showBank !== false ? ' checked' : '') + '> Show bank & UPI details</label></div><div class="card" id="totals"></div></div>' +
      '<div class="row end"><button class="btn primary" data-act="doc-save">Save ' + esc(T.label.toLowerCase()) + '</button></div>'
    );
  };
  Docs.afterEditor = function () {
    if (!ED) return;
    refreshTotals();
    refreshCustInfo();
  };

  function linesHead() {
    const h = hiddenLines();
    const regular = co().gstType === 'regular';
    return (
      '<tr><th>#</th><th>Item / description</th>' + (h.includes('hsn') ? '' : '<th>HSN / SAC</th>') + '<th>Qty</th>' + (h.includes('unit') ? '' : '<th>Unit</th>') +
      (S.data.customCols.lines || []).map((c) => '<th>' + esc(c.label) + '</th>').join('') +
      '<th>Rate (₹)</th>' + (h.includes('disc') ? '' : '<th>Disc %</th>') + (regular ? '<th>GST %</th>' : '') + '<th class="r">Amount</th><th></th></tr>'
    );
  }
  function lineRow(l, i) {
    const h = hiddenLines();
    const regular = co().gstType === 'regular';
    const items = S.data.items.map((it) => ({ v: it.id, l: it.name }));
    const custom = (S.data.customCols.lines || []).map((c) => {
      const v = (l.custom || {})[c.key] || '';
      let inp;
      if (c.type === 'dropdown') inp = '<select data-lc="' + c.key + '"><option value=""></option>' + UI.opts(c.options || [], v) + '</select>';
      else inp = '<input data-lc="' + c.key + '" type="' + (c.type === 'number' ? 'number" step="any' : c.type === 'date' ? 'date' : 'text') + '" value="' + esc(v) + '">';
      return '<td>' + inp + '</td>';
    }).join('');
    return (
      '<tr data-i="' + i + '"><td>' + (i + 1) + '</td><td class="w-item"><select data-lf="itemId"><option value="">— type below / pick item —</option>' + UI.opts(items, l.itemId) + '</select><input data-lf="desc" value="' + esc(l.desc) + '" placeholder="Description" maxlength="300"></td>' +
      (h.includes('hsn') ? '' : '<td><input data-lf="hsn" value="' + esc(l.hsn) + '" maxlength="8" class="s"></td>') +
      '<td><input data-lf="qty" type="number" step="any" min="0" value="' + esc(l.qty) + '" class="s"></td>' +
      (h.includes('unit') ? '' : '<td><select data-lf="unit" class="s"><option value=""></option>' + UI.opts(S.data.prefs.units, l.unit) + '</select></td>') + custom +
      '<td><input data-lf="rate" type="number" step="any" min="0" value="' + esc(l.rate) + '" class="m"></td>' +
      (h.includes('disc') ? '' : '<td><input data-lf="discPct" type="number" step="any" min="0" max="100" value="' + esc(l.discPct) + '" class="s"></td>') +
      (regular ? '<td><select data-lf="gst" class="s">' + UI.opts(G.RATES.map((r) => ({ v: r, l: r + '%' })), l.gst) + '</select></td>' : '') +
      '<td class="r" id="amt-' + i + '"></td><td><button class="btn sm danger" data-act="line-del" data-i="' + i + '" type="button" aria-label="Remove line">✕</button></td></tr>'
    );
  }
  function refreshLines() {
    document.getElementById('linesbody').innerHTML = ED.draft.lines.map(lineRow).join('');
    refreshTotals();
  }
  function refreshTotals() {
    const d = ED.draft;
    const c = Docs.calc(d);
    c.lines.forEach((l, i) => { const el = document.getElementById('amt-' + i); if (el) el.textContent = U.money(l.amount); });
    const box = document.getElementById('totals');
    if (!box) return;
    box.innerHTML = totalsHTML(c);
    const pos = document.getElementById('posinfo');
    if (pos) pos.textContent = c.regular ? (c.intra ? 'Same state: CGST + SGST apply' : 'Other state: IGST applies') : 'Company is not charging GST';
  }
  function totalsHTML(c) {
    const r = (l, v, cls) => '<tr class="' + (cls || '') + '"><td>' + l + '</td><td class="r">' + U.inr(v) + '</td></tr>';
    let h = '<h2>Summary</h2><table class="tot">' + r('Amount before discount', c.gross);
    if (c.disc) h += r('Discount', -c.disc);
    h += r('Taxable value', c.taxable);
    if (c.regular) {
      if (c.intra) h += r('CGST', c.cgst) + r('SGST / UTGST', c.sgst);
      else h += r('IGST', c.igst);
    }
    if (c.rc) h += '<tr><td colspan="2" class="muted">Tax of ' + U.inr(c.tax) + ' is payable by the recipient (reverse charge) and is not added to the total.</td></tr>';
    if (c.roundOff) h += r('Round off', c.roundOff);
    h += r('Total', c.grand, 'grand') + '</table><p class="words">' + esc(U.words(c.grand)) + '</p>';
    return h;
  }
  function refreshCustInfo() {
    const el = document.getElementById('custinfo');
    if (!el) return;
    const c = ED.draft.customerId && S.get('customers', ED.draft.customerId);
    el.textContent = c ? (c.gstin ? 'GSTIN ' + c.gstin : 'Unregistered customer (B2C)') + ' · ' + G.stateName(c.stateCode) : '';
  }

  document.addEventListener('input', (e) => {
    if (!ED) return;
    const el = e.target;
    const d = ED.draft;
    if (el.dataset.bind) {
      const k = el.dataset.bind;
      d[k] = el.type === 'checkbox' ? el.checked : el.value;
      if (k === 'customerId') {
        const c = S.get('customers', d.customerId);
        if (c) {
          d.placeOfSupply = c.stateCode || co().stateCode || '';
          document.getElementById('f_pos').value = d.placeOfSupply;
          if (c.shipTo && !d.shipTo) { d.shipTo = c.shipTo; document.getElementById('f_ship').value = c.shipTo; }
          if (d.type === 'invoice' || d.type === 'proforma') {
            d.dueDate = dueFor(d.type, d.date, c);
            const di = document.querySelector('[data-bind="dueDate"]');
            if (di) di.value = d.dueDate;
          }
        }
        refreshCustInfo();
      }
      if (k === 'date' && el.value) {
        if (ED.auto && d.number === ED.auto) {
          ED.auto = S.peekNo(d.type, el.value);
          d.number = ED.auto;
          document.querySelector('[data-bind="number"]').value = d.number;
        }
        if (d.type !== 'creditnote') {
          const c = S.get('customers', d.customerId);
          d.dueDate = dueFor(d.type, el.value, c);
          const di = document.querySelector('[data-bind="dueDate"]');
          if (di) di.value = d.dueDate;
        }
      }
      refreshTotals();
    } else if (el.dataset.hc) {
      d.custom = d.custom || {};
      d.custom[el.dataset.hc] = el.value;
    } else if (el.dataset.lf || el.dataset.lc) {
      const tr = el.closest('tr');
      const i = +tr.dataset.i;
      const l = d.lines[i];
      if (el.dataset.lc) {
        l.custom = l.custom || {};
        l.custom[el.dataset.lc] = el.value;
        return;
      }
      const f = el.dataset.lf;
      if (f === 'itemId') {
        l.itemId = el.value;
        const it = S.get('items', el.value);
        if (it) {
          l.desc = it.name; l.hsn = it.hsn || ''; l.unit = it.unit || ''; l.rate = it.rate === '' ? '' : it.rate; l.gst = it.gst;
          if (it.description && !l.detail) l.detail = it.description;
        }
        tr.outerHTML = lineRow(l, i);
        refreshTotals();
        return;
      }
      l[f] = el.value;
      refreshTotals();
    }
  });

  ACT['line-add'] = () => { ED.draft.lines.push(blankLine()); refreshLines(); };
  ACT['line-del'] = (el) => {
    if (ED.draft.lines.length === 1) { ED.draft.lines[0] = blankLine(); } else ED.draft.lines.splice(+el.dataset.i, 1);
    refreshLines();
  };
  ACT['ed-cancel'] = () => { ED = null; };
  ACT['ed-newcust'] = () => Crud.open('customers', null, (c) => {
    if (!ED) return;
    ED.draft.customerId = c.id;
    ED.draft.placeOfSupply = c.stateCode || ED.draft.placeOfSupply;
    UI.rerender();
  });
  ACT['ed-hdrcols'] = () => UI.colsModal('docs', [], 'Document header fields');
  ACT['ed-linecols'] = () => UI.colsModal('lines', LINE_BASE, 'Item lines');

  function validate(d) {
    if (!d.number || d.number.length > 16) return 'Document number is required (max 16 characters).';
    if (!/^[A-Za-z0-9\/\-]+$/.test(d.number)) return 'Number may contain only letters, digits, / and -.';
    if (S.data.docs.some((x) => x.type === d.type && x.number === d.number && x.id !== d.id)) return 'This number is already used by another ' + TYPES[d.type].label.toLowerCase() + '.';
    if (!d.date) return 'Date is required.';
    if (!d.customerId || !S.get('customers', d.customerId)) return 'Select a customer (or add a new one).';
    if (co().gstType === 'regular' && !d.placeOfSupply) return 'Select the place of supply.';
    const real = d.lines.filter((l) => String(l.desc).trim() || U.num(l.rate));
    if (!real.length) return 'Add at least one item.';
    for (const l of real) {
      if (!String(l.desc).trim()) return 'Every line needs a description.';
      if (U.num(l.qty) <= 0) return 'Quantity must be greater than zero (line: ' + l.desc + ').';
      if (U.num(l.rate) < 0) return 'Rate cannot be negative.';
      if (U.num(l.discPct) < 0 || U.num(l.discPct) > 100) return 'Discount must be between 0 and 100%.';
      if (l.hsn && !/^\d{4}(\d{2}(\d{2})?)?$/.test(l.hsn)) return 'HSN/SAC must be 4, 6 or 8 digits (line: ' + l.desc + ').';
    }
    return '';
  }
  ACT['doc-save'] = () => {
    if (!ED) return;
    const d = ED.draft;
    d.number = String(d.number).trim();
    const err = validate(d);
    if (err) return UI.toast(err, 'err');
    d.customer = snapshot(S.get('customers', d.customerId));
    d.lines = d.lines
      .filter((l) => String(l.desc).trim() || U.num(l.rate))
      .map((l) => ({ ...l, qty: U.num(l.qty), rate: U.num(l.rate), discPct: U.num(l.discPct), gst: U.num(l.gst), desc: String(l.desc).trim() }));
    const wasNew = !d.id;
    const rec = S.put('docs', d);
    if (wasNew && d.number === ED.auto) S.bumpNo(d.type, d.date);
    ED = null;
    UI.toast(TYPES[d.type].label + ' saved');
    location.hash = '#/view/' + rec.id;
  };

  // ================= ACTIONS =================
  function newFrom(src, to) {
    const today = U.today();
    const cust = S.get('customers', src.customerId);
    const d = U.clone(src);
    delete d.id; delete d.createdAt; delete d.updatedAt; delete d.convertedTo;
    d.type = to;
    d.number = S.peekNo(to, today);
    d.date = today;
    d.dueDate = dueFor(to, today, cust);
    d.status = 'draft';
    d.cancelled = false;
    d.terms = S.data.prefs.terms[to] || '';
    if (cust) d.customer = snapshot(cust);
    d.lines.forEach((l) => (l.id = U.uid()));
    return d;
  }
  ACT['doc-copy'] = (el) => {
    const src = S.get('docs', el.dataset.id);
    const d = newFrom(src, src.type);
    d.poNo = src.poNo;
    const rec = S.put('docs', d);
    S.bumpNo(d.type, d.date);
    UI.toast('Copied as ' + rec.number);
    location.hash = '#/edit/' + rec.id;
  };
  Docs.convert = function (id, to) {
    const src = S.get('docs', id);
    const d = newFrom(src, to);
    d.refDoc = { id: src.id, number: src.number, type: src.type };
    if (to === 'creditnote') d.poNo = 'Invoice ' + src.number + ' dt ' + U.fmtDate(src.date);
    const rec = S.put('docs', d);
    S.bumpNo(to, d.date);
    src.convertedTo = (src.convertedTo || []).concat([{ id: rec.id, number: rec.number, type: to }]);
    if (src.type !== 'invoice') src.status = 'converted';
    S.put('docs', src);
    UI.toast('Created ' + rec.number + ' from ' + src.number);
    location.hash = '#/view/' + rec.id;
  };
  ACT['doc-convert'] = (el) => {
    UI.closeModal();
    Docs.convert(el.dataset.id, el.dataset.to);
  };
  ACT['doc-status'] = (el) => {
    const d = S.get('docs', el.dataset.id);
    d.status = el.dataset.v;
    S.put('docs', d);
    UI.rerender();
  };
  ACT['doc-cancel'] = async (el) => {
    const d = S.get('docs', el.dataset.id);
    const msg = d.cancelled ? 'Restore this document?' : 'Cancel this ' + TYPES[d.type].label.toLowerCase() + '? It stays in your records (keeps the number sequence intact) but is excluded from totals.';
    if (!(await UI.confirm(msg, d.cancelled ? 'Restore' : 'Cancel document'))) return;
    d.cancelled = !d.cancelled;
    S.put('docs', d);
    UI.rerender();
  };
  ACT['doc-del'] = async (el) => {
    const d = S.get('docs', el.dataset.id);
    if (S.data.receipts.some((r) => r.invoiceId === d.id)) return UI.toast('This invoice has payment receipts. Delete or re-assign them first, or cancel the invoice instead.', 'err');
    const msg = d.type === 'invoice' ? 'Delete invoice ' + d.number + '? Under GST, invoice numbers should be continuous. Cancelling keeps the number in your records and is usually the better choice.' : 'Delete ' + d.number + '? This cannot be undone.';
    if (!(await UI.confirm(msg))) return;
    S.del('docs', d.id);
    UI.toast('Deleted');
    if (location.hash.startsWith('#/view/')) location.hash = '#/' + TYPES[d.type].route;
    else UI.rerender();
  };
  ACT.print = () => window.print();
  ACT['pick-convert'] = (el) => {
    const d = S.get('docs', el.dataset.id);
    const opts = d.type === 'quotation' ? [['proforma', 'Proforma invoice'], ['invoice', 'Tax invoice']] : d.type === 'proforma' ? [['invoice', 'Tax invoice']] : [['creditnote', 'Credit note']];
    UI.modal('<div class="mhead"><h3>Create from ' + esc(d.number) + '</h3><button class="x" data-act="close">×</button></div><p>A new document is created with the same customer and items. The original stays unchanged.</p><div class="foot">' + opts.map((o) => '<button class="btn primary" data-act="doc-convert" data-id="' + d.id + '" data-to="' + o[0] + '">' + o[1] + '</button>').join('') + '</div>', 'narrow');
  };

  // ================= VIEW =================
  function addrBlock(c) {
    return (c.address ? esc(c.address).replace(/\n/g, '<br>') + '<br>' : '') + esc([c.city, c.pincode].filter(Boolean).join(' - ')) + (c.stateCode ? '<br>' + esc(G.stateName(c.stateCode)) : '');
  }
  Docs.paper = function (d) {
    const c = co();
    const k = Docs.calc(d);
    const T = TYPES[d.type];
    const cust = d.customer || {};
    const h = hiddenLines();
    const title = d.type === 'invoice' ? (c.gstType === 'regular' ? 'TAX INVOICE' : c.gstType === 'composition' ? 'BILL OF SUPPLY' : 'INVOICE') : T.title;
    const showDisc = !h.includes('disc') && k.lines.some((l) => l.disc);
    const lc = S.data.customCols.lines || [];
    const bank = c.bank || {};
    const hasBank = d.showBank !== false && (bank.account || bank.upi);
    const docCustom = (S.data.customCols.docs || []).map((x) => ({ l: x.label, v: (d.custom || {})[x.key] })).filter((x) => x.v);
    const cols = 2 + (h.includes('hsn') ? 0 : 1) + 1 + lc.length + 1 + (showDisc ? 1 : 0) + 1 + (k.regular ? 2 : 0) + 1;
    const rows = d.lines.map((l, i) => {
      const x = k.lines[i];
      return '<tr><td>' + (i + 1) + '</td><td>' + esc(l.desc) + (l.detail ? '<div class="sub">' + esc(l.detail) + '</div>' : '') + '</td>' + (h.includes('hsn') ? '' : '<td>' + esc(l.hsn) + '</td>') +
        '<td class="r">' + esc(l.qty) + (h.includes('unit') ? '' : ' ' + esc(l.unit || '')) + '</td>' +
        lc.map((cc) => '<td>' + esc(((l.custom || {})[cc.key]) || '') + '</td>').join('') +
        '<td class="r">' + U.money(l.rate) + '</td>' + (showDisc ? '<td class="r">' + (x.disc ? U.money(x.disc) : '') + '</td>' : '') +
        '<td class="r">' + U.money(x.taxable) + '</td>' + (k.regular ? '<td class="r">' + x.gstRate + '%</td><td class="r">' + U.money(x.tax) + '</td>' : '') +
        '<td class="r">' + U.money(x.amount) + '</td></tr>';
    }).join('');
    const taxHead = k.intra ? '<th>CGST</th><th>SGST</th>' : '<th>IGST</th>';
    const sumRows = k.summary.map((s) => '<tr><td>' + esc(s.hsn || '-') + '</td><td class="r">' + U.money(s.taxable) + '</td>' + (k.intra ? '<td class="r">' + s.rate / 2 + '% · ' + U.money(s.cgst) + '</td><td class="r">' + s.rate / 2 + '% · ' + U.money(s.sgst) + '</td>' : '<td class="r">' + s.rate + '% · ' + U.money(s.igst) + '</td>') + '<td class="r">' + U.money(s.cgst + s.sgst + s.igst) + '</td></tr>').join('');
    return (
      '<div class="paper" style="--accent:' + esc(c.accent || '#1f4fd8') + '">' +
      (d.cancelled ? '<div class="stamp">CANCELLED</div>' : '') +
      '<div class="ph"><div class="pco">' + (c.logo ? '<img class="logo" src="' + esc(c.logo) + '" alt="Company logo">' : '') + '<div><div class="cname">' + esc(c.name || 'Your company name') + '</div>' + (c.tagline ? '<div class="sub">' + esc(c.tagline) + '</div>' : '') +
      '<div class="caddr">' + (c.address ? esc(c.address).replace(/\n/g, '<br>') + '<br>' : '') + esc([c.city, c.pincode].filter(Boolean).join(' - ')) + (c.stateCode ? ', ' + esc(G.stateName(c.stateCode)) : '') + '</div>' +
      '<div class="caddr">' + (c.gstin ? 'GSTIN: <b>' + esc(c.gstin) + '</b> ' : '') + (c.pan ? 'PAN: ' + esc(c.pan) + ' ' : '') + (c.cin ? 'CIN: ' + esc(c.cin) : '') + '</div>' +
      '<div class="caddr">' + [c.phone, c.email, c.website].filter(Boolean).map(esc).join(' · ') + '</div></div></div>' +
      '<div class="ptitle"><div class="t">' + esc(title) + '</div><table class="meta"><tr><td>No.</td><td><b>' + esc(d.number) + '</b></td></tr><tr><td>Date</td><td>' + esc(U.fmtDate(d.date)) + '</td></tr>' + (T.dateLbl && d.dueDate ? '<tr><td>' + esc(T.dateLbl) + '</td><td>' + esc(U.fmtDate(d.dueDate)) + '</td></tr>' : '') + (d.poNo ? '<tr><td>' + (d.type === 'creditnote' ? 'Against' : 'PO / Ref') + '</td><td>' + esc(d.poNo) + '</td></tr>' : '') + docCustom.map((x) => '<tr><td>' + esc(x.l) + '</td><td>' + esc(x.v) + '</td></tr>').join('') + '</table></div></div>' +
      '<div class="pparties"><div><div class="lbl">' + (d.type === 'creditnote' ? 'Credit to' : 'Bill to') + '</div><b>' + esc(cust.name) + '</b><br>' + addrBlock(cust) + (cust.gstin ? '<br>GSTIN: <b>' + esc(cust.gstin) + '</b>' : '<br><span class="sub">Unregistered</span>') + '</div>' +
      '<div><div class="lbl">Ship to</div>' + (d.shipTo ? esc(d.shipTo).replace(/\n/g, '<br>') : '<span class="sub">Same as billing address</span>') + '</div>' +
      '<div><div class="lbl">Supply</div>Place of supply: <b>' + esc(G.stateName(d.placeOfSupply) || '—') + '</b>' + (k.regular ? '<br>' + (k.intra ? 'Intra-state (CGST + SGST)' : 'Inter-state (IGST)') : '') + (k.rc ? '<br><b>Reverse charge: Yes</b>' : '') + '</div></div>' +
      '<table class="pt"><thead><tr><th>#</th><th>Description</th>' + (h.includes('hsn') ? '' : '<th>HSN / SAC</th>') + '<th class="r">Qty</th>' + lc.map((cc) => '<th>' + esc(cc.label) + '</th>').join('') + '<th class="r">Rate</th>' + (showDisc ? '<th class="r">Disc.</th>' : '') + '<th class="r">Taxable</th>' + (k.regular ? '<th class="r">GST</th><th class="r">Tax amt</th>' : '') + '<th class="r">Amount</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="pbottom"><div class="pleft"><div class="lbl">Amount in words</div><b>' + esc(U.words(k.grand)) + '</b>' +
      (k.regular && k.summary.length ? '<table class="pt small"><thead><tr><th>HSN / SAC</th><th class="r">Taxable</th>' + taxHead + '<th class="r">Total tax</th></tr></thead><tbody>' + sumRows + '</tbody></table>' : '') +
      (c.gstType === 'composition' ? '<p class="sub">Composition taxable person, not eligible to collect tax on supplies.</p>' : '') +
      (k.rc ? '<p class="sub">Tax payable on reverse charge: ' + U.inr(k.tax) + '</p>' : '') + '</div>' +
      '<table class="ptot"><tr><td>Taxable value</td><td class="r">' + U.money(k.taxable) + '</td></tr>' + (k.regular ? (k.intra ? '<tr><td>CGST</td><td class="r">' + U.money(k.cgst) + '</td></tr><tr><td>SGST</td><td class="r">' + U.money(k.sgst) + '</td></tr>' : '<tr><td>IGST</td><td class="r">' + U.money(k.igst) + '</td></tr>') : '') + (k.roundOff ? '<tr><td>Round off</td><td class="r">' + U.money(k.roundOff) + (k.roundOff < 0 ? ' (−)' : '') + '</td></tr>' : '') + '<tr class="g"><td>Total</td><td class="r">₹' + U.money(k.grand) + '</td></tr></table></div>' +
      '<div class="pfoot"><div>' + (hasBank ? '<div class="lbl">Bank details</div>' + (bank.holder ? esc(bank.holder) + '<br>' : '') + (bank.name ? esc(bank.name) + (bank.branch ? ', ' + esc(bank.branch) : '') + '<br>' : '') + (bank.account ? 'A/c: <b>' + esc(bank.account) + '</b>' + (bank.ifsc ? ' · IFSC: <b>' + esc(bank.ifsc) + '</b>' : '') + '<br>' : '') + (bank.upi ? 'UPI: <b>' + esc(bank.upi) + '</b>' : '') : '') +
      (d.notes ? '<div class="lbl" style="margin-top:8px">Notes</div>' + esc(d.notes).replace(/\n/g, '<br>') : '') + (d.terms ? '<div class="lbl" style="margin-top:8px">Terms & conditions</div><div class="terms">' + esc(d.terms).replace(/\n/g, '<br>') + '</div>' : '') + '</div>' +
      '<div class="sign">For <b>' + esc(c.name || 'Company') + '</b><div class="sigbox">' + (c.signature ? '<img src="' + esc(c.signature) + '" alt="Signature">' : '') + '</div>Authorised signatory</div></div>' +
      '<div class="sub center">This is a computer generated document.</div></div>'
    );
  };

  Docs.renderView = function (id) {
    const d = S.get('docs', id);
    if (!d) return '<div class="card">Document not found. <a href="#/invoices">Back</a></div>';
    const T = TYPES[d.type];
    const k = Docs.calc(d);
    let acts = '<a class="btn" href="#/' + T.route + '">← ' + esc(T.plural) + '</a><span class="grow"></span><a class="btn" href="#/edit/' + d.id + '">Edit</a><button class="btn primary" data-act="print">Print / Save as PDF</button><button class="btn" data-act="doc-copy" data-id="' + d.id + '">Duplicate</button>';
    if (d.type === 'quotation') acts += '<button class="btn" data-act="doc-status" data-id="' + d.id + '" data-v="sent">Mark sent</button><button class="btn" data-act="doc-status" data-id="' + d.id + '" data-v="accepted">Accepted</button><button class="btn" data-act="doc-status" data-id="' + d.id + '" data-v="rejected">Rejected</button>';
    if (d.type === 'proforma') acts += '<button class="btn" data-act="doc-status" data-id="' + d.id + '" data-v="sent">Mark sent</button>';
    if (d.type !== 'creditnote') acts += '<button class="btn" data-act="pick-convert" data-id="' + d.id + '">Convert…</button>';
    if (d.type === 'invoice') acts += '<button class="btn" data-act="pick-convert" data-id="' + d.id + '">Issue credit note…</button>';
    if (d.type === 'invoice' && !d.cancelled && Docs.balanceOf(d) > 0.004) acts += '<button class="btn" data-act="receive" data-id="' + d.id + '">Record payment</button>';
    if (d.type === 'invoice' || d.type === 'creditnote') acts += '<button class="btn" data-act="doc-cancel" data-id="' + d.id + '">' + (d.cancelled ? 'Restore' : 'Cancel') + '</button>';
    acts += '<button class="btn danger" data-act="doc-del" data-id="' + d.id + '">Delete</button>';
    let side = '<div class="card noprint"><div class="row spread"><h2 style="margin:0">' + esc(d.number) + '</h2>' + badge(d) + '</div>';
    if (d.refDoc) side += '<p class="muted">Created from <a href="#/view/' + d.refDoc.id + '">' + esc(d.refDoc.number) + '</a></p>';
    if (d.convertedTo && d.convertedTo.length) side += '<p class="muted">Converted to: ' + d.convertedTo.map((x) => '<a href="#/view/' + x.id + '">' + esc(x.number) + '</a>').join(', ') + '</p>';
    if (d.type === 'invoice') {
      const pays = S.data.receipts.filter((r) => r.invoiceId === d.id).sort((a, b) => (a.date < b.date ? -1 : 1));
      side += '<p>Total <b>' + U.inr(k.grand) + '</b> · Received <b>' + U.inr(Docs.paidOf(d.id)) + '</b> · Balance <b>' + U.inr(Docs.balanceOf(d)) + '</b></p>';
      if (pays.length) side += '<table class="grid"><thead><tr><th>Receipt</th><th>Date</th><th>Mode</th><th class="r">Amount</th><th class="r">TDS</th></tr></thead><tbody>' + pays.map((r) => '<tr><td><a href="#/receipt/' + r.id + '">' + esc(r.number) + '</a></td><td>' + esc(U.fmtDate(r.date)) + '</td><td>' + esc(r.mode || '') + '</td><td class="r">' + U.money(r.amount) + '</td><td class="r">' + (U.num(r.tds) ? U.money(r.tds) : '') + '</td></tr>').join('') + '</tbody></table>';
    }
    side += '</div>';
    return '<div class="toolbar noprint">' + acts + '</div>' + side + Docs.paper(d);
  };

  // ================= RECEIPTS =================
  function openInvoices() {
    return S.data.docs.filter((d) => d.type === 'invoice' && !d.cancelled && Docs.balanceOf(d) > 0.004);
  }
  Docs.openReceipt = function (rid, invId) {
    const rec = rid ? S.get('receipts', rid) : null;
    let values;
    if (rec) values = rec;
    else {
      const inv = invId && S.get('docs', invId);
      values = { number: S.peekNo('receipt', U.today()), date: U.today(), mode: 'UPI', customerId: inv ? inv.customerId : '', invoiceId: inv ? inv.id : '', amount: inv ? Docs.balanceOf(inv) : '' };
    }
    const auto = rec ? null : values.number;
    const invs = openInvoices();
    if (rec && rec.invoiceId) { const cur = S.get('docs', rec.invoiceId); if (cur && !invs.includes(cur)) invs.push(cur); }
    UI.openForm({
      title: (rec ? 'Edit' : 'New') + ' payment receipt',
      entity: 'receipts',
      wide: true,
      values,
      fields: [
        { key: 'number', label: 'Receipt number', req: true, max: 16 },
        { key: 'date', label: 'Date', type: 'date', req: true },
        { key: 'customerId', label: 'Received from', type: 'select', req: true, options: S.data.customers.map((c) => ({ v: c.id, l: c.name })) },
        { key: 'invoiceId', label: 'Against invoice (optional)', type: 'select', hint: 'Leave blank to record an advance / on-account payment', options: invs.map((d) => ({ v: d.id, l: d.number + ' · ' + ((d.customer || {}).name || '') + ' · balance ' + U.inr(Docs.balanceOf(d) + (rec && rec.invoiceId === d.id ? U.num(rec.amount) + U.num(rec.tds) : 0)) })) },
        { key: 'amount', label: 'Amount received (₹)', type: 'number', min: 0, req: true },
        { key: 'tds', label: 'TDS deducted by customer (₹)', type: 'number', min: 0 },
        { key: 'mode', label: 'Mode', type: 'select', blank: false, options: MODES },
        { key: 'reference', label: 'Reference / UTR / cheque no.' },
        { key: 'notes', label: 'Notes', type: 'textarea', full: true },
      ],
      onSubmit: (v) => {
        if (!v.number || v.number.length > 16) return 'Receipt number is required (max 16 characters).';
        if (S.data.receipts.some((r) => r.number === v.number && (!rec || r.id !== rec.id))) return 'This receipt number is already used.';
        if (U.num(v.amount) <= 0) return 'Enter the amount received.';
        if (v.invoiceId) {
          const inv = S.get('docs', v.invoiceId);
          if (inv.customerId !== v.customerId) return 'The selected invoice belongs to a different customer.';
          const bal = U.r2(Docs.balanceOf(inv) + (rec && rec.invoiceId === inv.id ? U.num(rec.amount) + U.num(rec.tds) : 0));
          if (U.num(v.amount) + U.num(v.tds) > bal + 0.005) return 'Amount + TDS exceeds the invoice balance of ' + U.inr(bal) + '. Leave the invoice blank to record it as an advance.';
        }
        const saved = S.put('receipts', { ...(rec || {}), ...v, custom: { ...((rec && rec.custom) || {}), ...v.custom } });
        if (!rec && v.number === auto) S.bumpNo('receipt', v.date);
        UI.toast('Receipt saved');
        if (location.hash.startsWith('#/receipt/') || location.hash === '#/receipts') UI.rerender();
        else if (!rec) location.hash = '#/receipt/' + saved.id;
        else UI.rerender();
      },
    });
  };
  ACT.receive = (el) => Docs.openReceipt(null, el.dataset.id);
  ACT['receipt-new'] = () => Docs.openReceipt();
  ACT['receipt-edit'] = (el) => Docs.openReceipt(el.dataset.id);
  ACT['receipt-del'] = async (el) => {
    if (!(await UI.confirm('Delete this receipt? The invoice balance will increase accordingly.'))) return;
    S.del('receipts', el.dataset.id);
    UI.toast('Receipt deleted');
    if (location.hash.startsWith('#/receipt/')) location.hash = '#/receipts';
    else UI.rerender();
  };

  Docs.renderReceipts = function () {
    const invNo = (r) => { const d = r.invoiceId && S.get('docs', r.invoiceId); return d ? d.number : ''; };
    const cfg = {
      id: 'receipts', entity: 'receipts', title: 'Receipts', csvName: 'receipts',
      cols: [
        { key: 'number', label: 'Receipt no.', get: (r) => r.number, html: (r) => '<a href="#/receipt/' + r.id + '"><b>' + esc(r.number) + '</b></a>' },
        { key: 'date', label: 'Date', type: 'date', get: (r) => r.date },
        { key: 'customer', label: 'Received from', get: (r) => ((S.get('customers', r.customerId) || {}).name) || '' },
        { key: 'invoice', label: 'Against invoice', get: (r) => invNo(r) || 'Advance' },
        { key: 'mode', label: 'Mode', get: (r) => r.mode || '' },
        { key: 'ref', label: 'Reference', get: (r) => r.reference || '' },
        { key: 'amount', label: 'Amount', type: 'money', sum: true, get: (r) => U.num(r.amount) },
        { key: 'tds', label: 'TDS', type: 'money', sum: true, get: (r) => U.num(r.tds) },
      ],
      rows: () => S.data.receipts,
      defaultSort: (a, b) => (a.date === b.date ? (a.number < b.number ? 1 : -1) : a.date < b.date ? 1 : -1),
      empty: 'No payment receipts yet.',
      addHTML: '<button class="btn primary" data-act="receipt-new">+ New receipt</button>',
      actions: (r) => '<a class="btn sm" href="#/receipt/' + r.id + '">View</a> <button class="btn sm" data-act="receipt-edit" data-id="' + r.id + '">Edit</button> <button class="btn sm danger" data-act="receipt-del" data-id="' + r.id + '">Delete</button>',
    };
    return '<div class="page-head"><h1>Payment receipts</h1></div><div class="card">' + UI.table(cfg) + '</div>';
  };

  Docs.renderReceiptView = function (id) {
    const r = S.get('receipts', id);
    if (!r) return '<div class="card">Receipt not found. <a href="#/receipts">Back</a></div>';
    const c = co();
    const cust = S.get('customers', r.customerId) || {};
    const inv = r.invoiceId && S.get('docs', r.invoiceId);
    const total = U.num(r.amount);
    const acts = '<a class="btn" href="#/receipts">← Receipts</a><span class="grow"></span><button class="btn" data-act="receipt-edit" data-id="' + r.id + '">Edit</button><button class="btn primary" data-act="print">Print / Save as PDF</button><button class="btn danger" data-act="receipt-del" data-id="' + r.id + '">Delete</button>';
    const custom = (S.data.customCols.receipts || []).map((x) => ({ l: x.label, v: (r.custom || {})[x.key] })).filter((x) => x.v);
    const paper = '<div class="paper" style="--accent:' + esc(c.accent || '#1f4fd8') + '"><div class="ph"><div class="pco">' + (c.logo ? '<img class="logo" src="' + esc(c.logo) + '" alt="Company logo">' : '') + '<div><div class="cname">' + esc(c.name || 'Your company name') + '</div><div class="caddr">' + (c.address ? esc(c.address).replace(/\n/g, '<br>') + '<br>' : '') + esc([c.city, c.pincode].filter(Boolean).join(' - ')) + '</div><div class="caddr">' + (c.gstin ? 'GSTIN: <b>' + esc(c.gstin) + '</b>' : '') + '</div></div></div><div class="ptitle"><div class="t">PAYMENT RECEIPT</div><table class="meta"><tr><td>No.</td><td><b>' + esc(r.number) + '</b></td></tr><tr><td>Date</td><td>' + esc(U.fmtDate(r.date)) + '</td></tr></table></div></div>' +
      '<div class="rbody"><p>Received with thanks from <b>' + esc(cust.name || '') + '</b>' + (cust.gstin ? ' (GSTIN ' + esc(cust.gstin) + ')' : '') + ' the sum of</p><div class="ramt">₹' + U.money(total) + '</div><p><b>' + esc(U.words(total)) + '</b></p>' +
      '<table class="meta wide"><tr><td>Payment mode</td><td>' + esc(r.mode || '') + '</td></tr>' + (r.reference ? '<tr><td>Reference</td><td>' + esc(r.reference) + '</td></tr>' : '') + '<tr><td>Towards</td><td>' + (inv ? 'Invoice ' + esc(inv.number) + ' dated ' + esc(U.fmtDate(inv.date)) : 'Advance / on-account payment') + '</td></tr>' + (U.num(r.tds) ? '<tr><td>TDS deducted</td><td>₹' + U.money(r.tds) + '</td></tr>' : '') + (inv ? '<tr><td>Invoice total</td><td>₹' + U.money(Docs.calc(inv).grand) + '</td></tr><tr><td>Balance after this receipt</td><td><b>₹' + U.money(Docs.balanceOf(inv)) + '</b></td></tr>' : '') + custom.map((x) => '<tr><td>' + esc(x.l) + '</td><td>' + esc(x.v) + '</td></tr>').join('') + '</table>' + (r.notes ? '<p class="sub">' + esc(r.notes) + '</p>' : '') + '</div>' +
      '<div class="pfoot"><div class="sub">Subject to realisation of cheque / transfer.</div><div class="sign">For <b>' + esc(c.name || 'Company') + '</b><div class="sigbox">' + (c.signature ? '<img src="' + esc(c.signature) + '" alt="Signature">' : '') + '</div>Authorised signatory</div></div><div class="sub center">This is a computer generated receipt.</div></div>';
    return '<div class="toolbar noprint">' + acts + '</div>' + paper;
  };

  Docs.resetEditor = () => { ED = null; };
  Docs.hasEditor = () => !!ED;
})();

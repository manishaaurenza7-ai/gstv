(function () {
  'use strict';
  const Rep = (window.Rep = {});
  const ACT = UI.ACT;
  const esc = U.esc;
  const co = () => S.data.company;
  let curFY = null;

  Rep.fyList = function () {
    const st = S.data.prefs.fyStartMonth;
    const set = new Set([U.fyOf(U.today(), st)]);
    S.data.docs.forEach((d) => d.date && set.add(U.fyOf(d.date, st)));
    S.data.expenses.forEach((d) => d.date && set.add(U.fyOf(d.date, st)));
    S.data.incomes.forEach((d) => d.date && set.add(U.fyOf(d.date, st)));
    return Array.from(set).sort().reverse();
  };

  // Everything the reports and dashboard need, for one financial year.
  Rep.compute = function (fy) {
    const st = S.data.prefs.fyStartMonth;
    const months = U.fyMonths(fy, st);
    const idx = {};
    const M = months.map((m, i) => {
      idx[m] = i;
      return { m, rev: 0, inc: 0, exp: 0, out: { taxable: 0, cgst: 0, sgst: 0, igst: 0 }, itc: { cgst: 0, sgst: 0, igst: 0 } };
    });
    const sales = []; // invoice & credit note rows
    S.data.docs.forEach((d) => {
      if ((d.type !== 'invoice' && d.type !== 'creditnote') || d.cancelled || !d.date || U.fyOf(d.date, st) !== fy) return;
      const k = Docs.calc(d);
      const sign = d.type === 'creditnote' ? -1 : 1;
      const m = M[idx[d.date.slice(0, 7)]];
      if (!m) return;
      m.rev += sign * k.taxable;
      if (!d.reverseCharge) {
        m.out.taxable += sign * k.taxable;
        m.out.cgst += sign * k.cgst;
        m.out.sgst += sign * k.sgst;
        m.out.igst += sign * k.igst;
      }
      sales.push({ d, k, sign });
    });
    const incs = [];
    S.data.incomes.forEach((i) => {
      if (!i.date || U.fyOf(i.date, st) !== fy) return;
      const t = Crud.incTotals(i);
      const m = M[idx[i.date.slice(0, 7)]];
      if (!m) return;
      m.inc += t.taxable;
      m.out.taxable += t.taxable;
      m.out.cgst += t.cgst;
      m.out.sgst += t.sgst;
      m.out.igst += t.igst;
      incs.push(i);
    });
    const exps = [];
    S.data.expenses.forEach((e) => {
      if (!e.date || U.fyOf(e.date, st) !== fy) return;
      const t = Crud.expTotals(e);
      const m = M[idx[e.date.slice(0, 7)]];
      if (!m) return;
      if (e.itc === 'No') m.exp += t.taxable + t.tax;
      else {
        m.exp += t.taxable;
        m.itc.cgst += t.cgst;
        m.itc.sgst += t.sgst;
        m.itc.igst += t.igst;
      }
      exps.push({ e, t });
    });
    const tot = { rev: 0, inc: 0, exp: 0, outTax: 0, itc: 0 };
    M.forEach((m) => {
      ['rev', 'inc', 'exp'].forEach((k) => (m[k] = U.r2(m[k])));
      ['cgst', 'sgst', 'igst', 'taxable'].forEach((k) => (m.out[k] = U.r2(m.out[k])));
      ['cgst', 'sgst', 'igst'].forEach((k) => (m.itc[k] = U.r2(m.itc[k])));
      m.outTax = U.r2(m.out.cgst + m.out.sgst + m.out.igst);
      m.itcTot = U.r2(m.itc.cgst + m.itc.sgst + m.itc.igst);
      tot.rev += m.rev; tot.inc += m.inc; tot.exp += m.exp; tot.outTax += m.outTax; tot.itc += m.itcTot;
    });
    Object.keys(tot).forEach((k) => (tot[k] = U.r2(tot[k])));
    tot.profit = U.r2(tot.rev + tot.inc - tot.exp);
    tot.netGst = U.r2(tot.outTax - tot.itc);
    return { fy, M, tot, sales, exps, incs };
  };

  // Receivables by customer with ageing (days past due date)
  Rep.ageing = function () {
    const today = U.today();
    const by = {};
    S.data.docs.forEach((d) => {
      if (d.type !== 'invoice' || d.cancelled) return;
      const bal = Docs.balanceOf(d);
      if (bal <= 0.004) return;
      const days = d.dueDate ? U.daysBetween(d.dueDate, today) : U.daysBetween(d.date, today);
      const b = days <= 0 ? 'cur' : days <= 30 ? 'd30' : days <= 60 ? 'd60' : days <= 90 ? 'd90' : 'd90p';
      const r = (by[d.customerId] = by[d.customerId] || { name: (d.customer || {}).name || '', cur: 0, d30: 0, d60: 0, d90: 0, d90p: 0, total: 0 });
      r[b] += bal;
      r.total += bal;
    });
    return Object.values(by).sort((a, b) => b.total - a.total);
  };

  function monthTable(R) {
    const rows = R.M.map((m) => '<tr><td>' + U.monthLabel(m.m) + '</td><td class="r">' + U.money(m.rev) + '</td><td class="r">' + U.money(m.inc) + '</td><td class="r">' + U.money(m.exp) + '</td><td class="r"><b>' + U.money(m.rev + m.inc - m.exp) + '</b></td></tr>').join('');
    return '<table class="grid"><thead><tr><th>Month</th><th class="r">Sales (invoiced)</th><th class="r">Other income</th><th class="r">Expenses</th><th class="r">Profit</th></tr></thead><tbody>' + rows + '</tbody><tfoot><tr><td><b>Total</b></td><td class="r"><b>' + U.money(R.tot.rev) + '</b></td><td class="r"><b>' + U.money(R.tot.inc) + '</b></td><td class="r"><b>' + U.money(R.tot.exp) + '</b></td><td class="r"><b>' + U.money(R.tot.profit) + '</b></td></tr></tfoot></table>';
  }
  function gstTable(R) {
    const rows = R.M.map((m) => '<tr><td>' + U.monthLabel(m.m) + '</td><td class="r">' + U.money(m.out.taxable) + '</td><td class="r">' + U.money(m.out.cgst) + '</td><td class="r">' + U.money(m.out.sgst) + '</td><td class="r">' + U.money(m.out.igst) + '</td><td class="r">' + U.money(m.itcTot) + '</td><td class="r"><b>' + U.money(m.outTax - m.itcTot) + '</b></td></tr>').join('');
    return '<table class="grid"><thead><tr><th>Month</th><th class="r">Taxable sales</th><th class="r">Output CGST</th><th class="r">Output SGST</th><th class="r">Output IGST</th><th class="r">Input tax credit</th><th class="r">Net GST payable</th></tr></thead><tbody>' + rows + '</tbody><tfoot><tr><td><b>Total</b></td><td></td><td></td><td></td><td></td><td class="r"><b>' + U.money(R.tot.itc) + '</b></td><td class="r"><b>' + U.money(R.tot.netGst) + '</b></td></tr></tfoot></table>';
  }
  function byCustomer(R) {
    const m = {};
    R.sales.forEach(({ d, k, sign }) => { const n = (d.customer || {}).name || '—'; m[n] = (m[n] || 0) + sign * k.taxable; });
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
  }
  function byCategory(R) {
    const m = {};
    R.exps.forEach(({ e, t }) => { const c = e.category || 'Uncategorised'; m[c] = (m[c] || 0) + t.taxable + (e.itc === 'No' ? t.tax : 0); });
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
  }
  const simple = (head, rows) => '<table class="grid"><thead><tr><th>' + head[0] + '</th><th class="r">' + head[1] + '</th></tr></thead><tbody>' + (rows.length ? rows.map((r) => '<tr><td>' + esc(r[0]) + '</td><td class="r">' + U.money(r[1]) + '</td></tr>').join('') : '<tr><td colspan="2" class="muted">No data</td></tr>') + '</tbody></table>';

  Rep.render = function () {
    const fys = Rep.fyList();
    if (!curFY || !fys.includes(curFY)) curFY = fys[0];
    const R = Rep.compute(curFY);
    const ag = Rep.ageing();
    const agTot = ag.reduce((s, r) => ({ cur: s.cur + r.cur, d30: s.d30 + r.d30, d60: s.d60 + r.d60, d90: s.d90 + r.d90, d90p: s.d90p + r.d90p, total: s.total + r.total }), { cur: 0, d30: 0, d60: 0, d90: 0, d90p: 0, total: 0 });
    const agRows = ag.map((r) => '<tr><td>' + esc(r.name) + '</td>' + ['cur', 'd30', 'd60', 'd90', 'd90p'].map((k) => '<td class="r">' + (r[k] ? U.money(r[k]) : '') + '</td>').join('') + '<td class="r"><b>' + U.money(r.total) + '</b></td></tr>').join('');
    return (
      '<div class="page-head"><h1>Reports</h1><div class="row"><label for="fysel">Financial year</label><select id="fysel" data-act-change="fy">' + UI.opts(fys.map((f) => ({ v: f, l: 'FY ' + f })), curFY) + '</select></div></div>' +
      '<div class="stats">' + stat('Sales (taxable)', R.tot.rev) + stat('Other income', R.tot.inc) + stat('Expenses', R.tot.exp) + stat('Profit', R.tot.profit, R.tot.profit < 0 ? 'bad' : 'ok') + stat('Output GST', R.tot.outTax) + stat('Input tax credit', R.tot.itc) + stat('Net GST payable', R.tot.netGst) + '</div>' +
      '<div class="card"><div class="row spread"><h2>Profit & loss by month</h2><span class="muted small">Amounts exclude GST. Expenses with non-claimable GST include the GST.</span></div><div class="tablewrap">' + monthTable(R) + '</div></div>' +
      '<div class="card"><div class="row spread"><h2>GST summary</h2><span class="muted small">Indicative. Reverse-charge supplies are excluded from output tax. Confirm with your CA before filing.</span></div><div class="tablewrap">' + gstTable(R) + '</div></div>' +
      '<div class="card"><div class="row spread"><h2>Receivables ageing</h2><span class="muted small">Days past due date</span></div><div class="tablewrap"><table class="grid"><thead><tr><th>Customer</th><th class="r">Not due</th><th class="r">1–30</th><th class="r">31–60</th><th class="r">61–90</th><th class="r">90+</th><th class="r">Total</th></tr></thead><tbody>' + (agRows || '<tr><td colspan="7" class="muted">No outstanding invoices 🎉</td></tr>') + '</tbody>' + (ag.length ? '<tfoot><tr><td><b>Total</b></td>' + ['cur', 'd30', 'd60', 'd90', 'd90p', 'total'].map((k) => '<td class="r"><b>' + U.money(agTot[k]) + '</b></td>').join('') + '</tr></tfoot>' : '') + '</table></div></div>' +
      '<div class="cols2"><div class="card"><h2>Sales by customer</h2>' + simple(['Customer', 'Taxable sales'], byCustomer(R)) + '</div><div class="card"><h2>Expenses by category</h2>' + simple(['Category', 'Amount'], byCategory(R)) + '</div></div>' +
      '<div class="card"><h2>Downloads (CSV, for your CA)</h2><div class="row wrap"><button class="btn" data-act="rep-csv" data-k="sales">Sales register</button><button class="btn" data-act="rep-csv" data-k="gstr1">GSTR-1 style sheet (rate-wise)</button><button class="btn" data-act="rep-csv" data-k="hsn">HSN summary</button><button class="btn" data-act="rep-csv" data-k="purchases">Purchase register</button><button class="btn" data-act="rep-csv" data-k="receivables">Outstanding receivables</button></div><p class="muted small">The GSTR-1 style sheet is a working paper in the same structure as the B2B / B2C sections. It is not a filing-ready JSON and does not include e-invoice IRN.</p></div>'
    );
  };
  const stat = (l, v, k) => '<div class="stat ' + (k || '') + '"><div class="l">' + l + '</div><div class="n">' + U.inr(v) + '</div></div>';
  Rep.stat = stat;

  document.addEventListener('change', (e) => {
    if (e.target.id === 'fysel') { curFY = e.target.value; UI.rerender(); }
  });

  ACT['rep-csv'] = (el) => {
    const R = Rep.compute(curFY);
    const k = el.dataset.k;
    let rows;
    let name;
    if (k === 'sales') {
      name = 'sales-register';
      rows = [['Type', 'Number', 'Date', 'Customer', 'GSTIN', 'Place of supply', 'Taxable', 'CGST', 'SGST', 'IGST', 'Round off', 'Total', 'Reverse charge']];
      R.sales.sort((a, b) => (a.d.date < b.d.date ? -1 : 1)).forEach(({ d, k: c, sign }) => rows.push([d.type === 'creditnote' ? 'Credit note' : 'Invoice', d.number, d.date, (d.customer || {}).name, (d.customer || {}).gstin, G.stateName(d.placeOfSupply), sign * c.taxable, sign * c.cgst, sign * c.sgst, sign * c.igst, sign * c.roundOff, sign * c.grand, d.reverseCharge ? 'Y' : 'N']));
    } else if (k === 'gstr1') {
      name = 'gstr1-working-sheet';
      rows = [['Section', 'Doc type', 'Receiver GSTIN', 'Receiver name', 'Document no.', 'Date', 'Document value', 'Place of supply', 'Reverse charge', 'Rate %', 'Taxable value', 'IGST', 'CGST', 'SGST']];
      R.sales.sort((a, b) => (a.d.date < b.d.date ? -1 : 1)).forEach(({ d, k: c, sign }) => {
        const sec = (d.customer || {}).gstin ? (d.type === 'creditnote' ? 'CDNR' : 'B2B') : d.type === 'creditnote' ? 'CDNUR' : (c.grand > 250000 && !c.intra ? 'B2CL' : 'B2CS');
        const byRate = {};
        c.summary.forEach((s) => { const r = (byRate[s.rate] = byRate[s.rate] || { t: 0, i: 0, c: 0, s: 0 }); r.t += s.taxable; r.i += s.igst; r.c += s.cgst; r.s += s.sgst; });
        Object.keys(byRate).forEach((rate) => { const r = byRate[rate]; rows.push([sec, d.type === 'creditnote' ? 'Credit note' : 'Invoice', (d.customer || {}).gstin || '', (d.customer || {}).name, d.number, d.date, sign * c.grand, G.stateName(d.placeOfSupply), d.reverseCharge ? 'Y' : 'N', rate, sign * U.r2(r.t), sign * U.r2(r.i), sign * U.r2(r.c), sign * U.r2(r.s)]); });
      });
    } else if (k === 'hsn') {
      name = 'hsn-summary';
      const m = {};
      R.sales.forEach(({ k: c, sign, d }) => c.lines.forEach((l, i) => {
        const line = d.lines[i];
        const key = (line.hsn || '-') + '|' + (line.unit || '') + '|' + l.gstRate;
        const r = (m[key] = m[key] || { hsn: line.hsn || '', unit: line.unit || '', rate: l.gstRate, qty: 0, val: 0, tax: 0, i: 0, c: 0, s: 0 });
        r.qty += sign * U.num(line.qty); r.val += sign * l.taxable; r.i += sign * l.igst; r.c += sign * l.cgst; r.s += sign * l.sgst;
      }));
      rows = [['HSN / SAC', 'UQC', 'Rate %', 'Total quantity', 'Taxable value', 'IGST', 'CGST', 'SGST']].concat(Object.values(m).map((r) => [r.hsn, r.unit, r.rate, r.qty, U.r2(r.val), U.r2(r.i), U.r2(r.c), U.r2(r.s)]));
    } else if (k === 'purchases') {
      name = 'purchase-register';
      rows = [['Date', 'Vendor', 'Vendor GSTIN', 'Bill no.', 'Category', 'Taxable', 'CGST', 'SGST', 'IGST', 'Total', 'ITC eligible', 'Status']];
      R.exps.sort((a, b) => (a.e.date < b.e.date ? -1 : 1)).forEach(({ e, t }) => { const v = S.get('vendors', e.vendorId) || {}; rows.push([e.date, v.name || '', v.gstin || '', e.billNo || '', e.category || '', t.taxable, t.cgst, t.sgst, t.igst, t.total, e.itc, e.status]); });
    } else {
      name = 'receivables';
      rows = [['Invoice', 'Date', 'Due date', 'Customer', 'Total', 'Received', 'Balance']];
      S.data.docs.filter((d) => d.type === 'invoice' && !d.cancelled && Docs.balanceOf(d) > 0.004).forEach((d) => rows.push([d.number, d.date, d.dueDate, (d.customer || {}).name, Docs.calc(d).grand, Docs.paidOf(d.id), Docs.balanceOf(d)]));
    }
    U.download(name + '-FY' + curFY + '.csv', '﻿' + U.csv(rows), 'text/csv;charset=utf-8');
  };

  // ---------- Revenue page: invoiced sales + other income ----------
  Rep.renderRevenue = function () {
    const fy = U.fyOf(U.today(), S.data.prefs.fyStartMonth);
    const fys = Rep.fyList();
    if (!curFY || !fys.includes(curFY)) curFY = fy;
    const R = Rep.compute(curFY);
    const rows = R.M.map((m) => '<tr><td>' + U.monthLabel(m.m) + '</td><td class="r">' + U.money(m.rev) + '</td><td class="r">' + U.money(m.inc) + '</td><td class="r"><b>' + U.money(m.rev + m.inc) + '</b></td></tr>').join('');
    return (
      '<div class="page-head"><h1>Revenue</h1><div class="row"><label for="fysel">Financial year</label><select id="fysel">' + UI.opts(fys.map((f) => ({ v: f, l: 'FY ' + f })), curFY) + '</select></div></div>' +
      '<div class="stats">' + stat('Invoiced sales (net of credit notes)', R.tot.rev) + stat('Other income', R.tot.inc) + stat('Total revenue', R.tot.rev + R.tot.inc) + '</div>' +
      '<div class="cols2"><div class="card"><h2>Revenue by month (excl. GST)</h2><div class="tablewrap"><table class="grid"><thead><tr><th>Month</th><th class="r">Invoiced</th><th class="r">Other</th><th class="r">Total</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>' +
      '<div class="card"><h2>Other income entries</h2><p class="muted small">Interest, commission, grants and anything not billed through an invoice. Invoice revenue appears automatically.</p>' + UI.table(Crud.tableCfg('incomes')) + '</div></div>'
    );
  };
})();

(function () {
  'use strict';
  const G = (window.G = {});

  G.STATES = [
    ['01', 'Jammu & Kashmir'], ['02', 'Himachal Pradesh'], ['03', 'Punjab'], ['04', 'Chandigarh'], ['05', 'Uttarakhand'],
    ['06', 'Haryana'], ['07', 'Delhi'], ['08', 'Rajasthan'], ['09', 'Uttar Pradesh'], ['10', 'Bihar'], ['11', 'Sikkim'],
    ['12', 'Arunachal Pradesh'], ['13', 'Nagaland'], ['14', 'Manipur'], ['15', 'Mizoram'], ['16', 'Tripura'],
    ['17', 'Meghalaya'], ['18', 'Assam'], ['19', 'West Bengal'], ['20', 'Jharkhand'], ['21', 'Odisha'],
    ['22', 'Chhattisgarh'], ['23', 'Madhya Pradesh'], ['24', 'Gujarat'], ['26', 'Dadra & Nagar Haveli and Daman & Diu'],
    ['27', 'Maharashtra'], ['29', 'Karnataka'], ['30', 'Goa'], ['31', 'Lakshadweep'], ['32', 'Kerala'],
    ['33', 'Tamil Nadu'], ['34', 'Puducherry'], ['35', 'Andaman & Nicobar Islands'], ['36', 'Telangana'],
    ['37', 'Andhra Pradesh'], ['38', 'Ladakh'], ['97', 'Other Territory'],
  ].map(([code, name]) => ({ code, name }));
  const STATE_MAP = {};
  G.STATES.forEach((s) => (STATE_MAP[s.code] = s.name));
  G.stateName = (code) => (code ? (STATE_MAP[code] ? code + '-' + STATE_MAP[code] : code) : '');
  G.stateOptions = () => G.STATES.map((s) => ({ v: s.code, l: s.code + ' - ' + s.name }));

  G.RATES = [0, 0.25, 3, 5, 12, 18, 28];

  const CH = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  function checkChar(g14) {
    let sum = 0;
    for (let i = 0; i < 14; i++) {
      const v = CH.indexOf(g14[i]);
      const p = v * (i % 2 === 0 ? 1 : 2);
      sum += Math.floor(p / 36) + (p % 36);
    }
    return CH[(36 - (sum % 36)) % 36];
  }
  G.validGSTIN = (g) =>
    /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(g) && !!STATE_MAP[g.slice(0, 2)] && checkChar(g.slice(0, 14)) === g[14];
  // Builds a structurally valid GSTIN (used for demo data only)
  G.makeGSTIN = (stateCode, pan, entity) => {
    const g14 = stateCode + pan + (entity || '1') + 'Z';
    return g14 + checkChar(g14);
  };
  G.validPAN = (p) => /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(p);

  /**
   * Core GST calculation for a document.
   * doc.lines: [{qty, rate, discPct, gst, hsn, desc, ...}]
   * Intra-state supply (place of supply == supplier state) => CGST + SGST, otherwise IGST.
   * Only a regular GST-registered company charges tax; composition / unregistered charge none.
   */
  G.calc = function (doc, company) {
    const r2 = U.r2;
    const regular = company.gstType === 'regular';
    const intra = !doc.placeOfSupply || doc.placeOfSupply === company.stateCode;
    const t = { gross: 0, disc: 0, taxable: 0, cgst: 0, sgst: 0, igst: 0 };
    const summaryMap = {};
    const lines = (doc.lines || []).map((l) => {
      const qty = U.num(l.qty);
      const rate = U.num(l.rate);
      const gross = r2(qty * rate);
      const disc = r2((gross * U.num(l.discPct)) / 100);
      const taxable = r2(gross - disc);
      const gstRate = regular ? U.num(l.gst) : 0;
      const tax = r2((taxable * gstRate) / 100);
      let cgst = 0;
      let sgst = 0;
      let igst = 0;
      if (intra) {
        cgst = r2(tax / 2);
        sgst = r2(tax - cgst);
      } else igst = tax;
      t.gross += gross;
      t.disc += disc;
      t.taxable += taxable;
      t.cgst += cgst;
      t.sgst += sgst;
      t.igst += igst;
      const key = (l.hsn || '-') + '|' + gstRate;
      const s = (summaryMap[key] = summaryMap[key] || { hsn: l.hsn || '', rate: gstRate, taxable: 0, cgst: 0, sgst: 0, igst: 0 });
      s.taxable += taxable;
      s.cgst += cgst;
      s.sgst += sgst;
      s.igst += igst;
      return { gross, disc, taxable, gstRate, cgst, sgst, igst, tax, amount: r2(taxable + tax) };
    });
    Object.keys(t).forEach((k) => (t[k] = r2(t[k])));
    const tax = r2(t.cgst + t.sgst + t.igst);
    const rc = !!doc.reverseCharge && regular;
    const before = r2(t.taxable + (rc ? 0 : tax));
    let roundOff = 0;
    if (doc.roundOff !== false) roundOff = r2(Math.round(before) - before);
    const grand = r2(before + roundOff);
    const summary = Object.values(summaryMap).map((s) => ({
      hsn: s.hsn, rate: s.rate, taxable: r2(s.taxable), cgst: r2(s.cgst), sgst: r2(s.sgst), igst: r2(s.igst),
    }));
    return { ...t, tax, lines, regular, intra, rc, roundOff, grand, summary };
  };

  // Tax on a simple amount (used for expenses / other income)
  G.simpleTax = function (taxable, rate, intra) {
    const tax = U.r2((U.num(taxable) * U.num(rate)) / 100);
    if (intra) {
      const c = U.r2(tax / 2);
      return { tax, cgst: c, sgst: U.r2(tax - c), igst: 0 };
    }
    return { tax, cgst: 0, sgst: 0, igst: tax };
  };
})();

(function () {
  'use strict';
  const Settings = (window.Settings = {});
  const ACT = UI.ACT;
  const FORMS = UI.FORMS;
  const esc = U.esc;
  let tab = 'company';

  const TABS = [
    ['company', 'Company'], ['brand', 'Logo & branding'], ['bank', 'Bank & UPI'], ['numbering', 'Numbering & defaults'],
    ['lists', 'Lists'], ['columns', 'Custom columns'], ['data', 'Data & security'],
  ];
  const fld = (f, v) => UI.field(f, v);
  const ENTITY_LABELS = { customers: 'Customers', vendors: 'Vendors', items: 'Items', docs: 'Document header fields', lines: 'Document item lines', receipts: 'Receipts', expenses: 'Expenses', incomes: 'Other income' };

  Settings.render = function () {
    const nav = '<div class="tabs">' + TABS.map((t) => '<button class="tab' + (tab === t[0] ? ' active' : '') + '" data-act="stab" data-t="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>';
    return '<div class="page-head"><h1>Settings</h1></div>' + nav + '<div class="card">' + body() + '</div>';
  };
  ACT.stab = (el) => { tab = el.dataset.t; UI.rerender(); };

  function body() {
    const c = S.data.company;
    const p = S.data.prefs;
    if (tab === 'company') {
      return '<form data-form="set-company"><div class="fgrid">' +
        fld({ key: 'name', label: 'Company / trade name', req: true, full: true, max: 120 }, c.name) +
        fld({ key: 'tagline', label: 'Tagline (optional)', full: true }, c.tagline) +
        fld({ key: 'gstType', label: 'GST registration type', type: 'select', blank: false, options: [{ v: 'regular', l: 'Regular (charges GST, issues Tax Invoice)' }, { v: 'composition', l: 'Composition scheme (Bill of Supply, no GST)' }, { v: 'unregistered', l: 'Not registered for GST' }] }, c.gstType) +
        fld({ key: 'gstin', label: 'GSTIN', max: 15, hint: 'Checksum validated' }, c.gstin) +
        fld({ key: 'pan', label: 'PAN', max: 10 }, c.pan) +
        fld({ key: 'cin', label: 'CIN / LLPIN (optional)' }, c.cin) +
        fld({ key: 'stateCode', label: 'State (place of business)', type: 'select', req: true, options: G.stateOptions() }, c.stateCode) +
        fld({ key: 'city', label: 'City' }, c.city) +
        fld({ key: 'pincode', label: 'Pincode', max: 6 }, c.pincode) +
        fld({ key: 'address', label: 'Registered address', type: 'textarea', full: true }, c.address) +
        fld({ key: 'phone', label: 'Phone', type: 'tel' }, c.phone) +
        fld({ key: 'email', label: 'Email', type: 'email' }, c.email) +
        fld({ key: 'website', label: 'Website' }, c.website) +
        '</div><div class="foot"><button class="btn primary">Save company details</button></div></form>';
    }
    if (tab === 'brand') {
      return '<div class="brand"><div><h3>Company logo</h3><div class="logobox">' + (c.logo ? '<img src="' + esc(c.logo) + '" alt="Logo">' : '<span class="muted">No logo yet</span>') + '</div>' +
        '<div class="row wrap"><label class="btn">Upload logo<input type="file" id="logofile" accept="image/png,image/jpeg,image/webp" hidden></label>' + (c.logo ? '<button class="btn danger" data-act="rm-logo">Remove</button>' : '') + '</div><p class="muted small">PNG, JPG or WebP. It is resized automatically and stored in this browser.</p></div>' +
        '<div><h3>Authorised signature</h3><div class="logobox">' + (c.signature ? '<img src="' + esc(c.signature) + '" alt="Signature">' : '<span class="muted">No signature yet</span>') + '</div>' +
        '<div class="row wrap"><label class="btn">Upload signature<input type="file" id="sigfile" accept="image/png,image/jpeg,image/webp" hidden></label>' + (c.signature ? '<button class="btn danger" data-act="rm-sig">Remove</button>' : '') + '</div></div></div>' +
        '<form data-form="set-brand" class="mt"><div class="fgrid"><div class="fld"><label for="f_accent">Document accent colour</label><input type="color" id="f_accent" name="accent" value="' + esc(c.accent || '#1f4fd8') + '"></div></div><div class="foot"><button class="btn primary">Save colour</button></div></form>';
    }
    if (tab === 'bank') {
      const b = c.bank;
      return '<form data-form="set-bank"><div class="fgrid">' + fld({ key: 'holder', label: 'Account holder name' }, b.holder) + fld({ key: 'name', label: 'Bank name' }, b.name) + fld({ key: 'account', label: 'Account number' }, b.account) + fld({ key: 'ifsc', label: 'IFSC', max: 11 }, b.ifsc) + fld({ key: 'branch', label: 'Branch' }, b.branch) + fld({ key: 'upi', label: 'UPI ID' }, b.upi) + '</div><p class="muted small">Printed on invoices and proformas when “Show bank & UPI details” is ticked.</p><div class="foot"><button class="btn primary">Save bank details</button></div></form>';
    }
    if (tab === 'numbering') {
      const pf = p.prefixes;
      return '<form data-form="set-prefs"><h3>Document number prefixes</h3><p class="muted small">Numbers look like <b>' + esc(pf.invoice) + '/' + U.fyOf(U.today(), p.fyStartMonth) + '/0001</b> and restart every financial year. GST rules allow up to 16 characters, so keep prefixes short (max 4).</p><div class="fgrid g3">' +
        fld({ key: 'p_quotation', label: 'Quotation', max: 4, req: true }, pf.quotation) + fld({ key: 'p_proforma', label: 'Proforma invoice', max: 4, req: true }, pf.proforma) + fld({ key: 'p_invoice', label: 'Tax invoice', max: 4, req: true }, pf.invoice) + fld({ key: 'p_creditnote', label: 'Credit note', max: 4, req: true }, pf.creditnote) + fld({ key: 'p_receipt', label: 'Payment receipt', max: 4, req: true }, pf.receipt) +
        fld({ key: 'fyStartMonth', label: 'Financial year starts in', type: 'select', blank: false, options: [{ v: 4, l: 'April (India standard)' }, { v: 1, l: 'January' }] }, p.fyStartMonth) + '</div>' +
        '<h3 class="mt">Defaults</h3><div class="fgrid g3">' + fld({ key: 'dueDays', label: 'Invoice due after (days)', type: 'number', min: 0 }, p.dueDays) + fld({ key: 'validityDays', label: 'Quotation valid for (days)', type: 'number', min: 0 }, p.validityDays) + fld({ key: 'defaultGst', label: 'Default GST rate', type: 'select', blank: false, options: G.RATES.map((r) => ({ v: r, l: r + '%' })) }, p.defaultGst) + '</div>' +
        '<h3 class="mt">Default text</h3><div class="fgrid">' + fld({ key: 'notes', label: 'Default notes (all documents)', type: 'textarea', full: true }, p.notes) + fld({ key: 't_quotation', label: 'Quotation terms', type: 'textarea', rows: 4 }, p.terms.quotation) + fld({ key: 't_proforma', label: 'Proforma terms', type: 'textarea', rows: 4 }, p.terms.proforma) + fld({ key: 't_invoice', label: 'Invoice terms', type: 'textarea', rows: 4 }, p.terms.invoice) + fld({ key: 't_creditnote', label: 'Credit note terms', type: 'textarea', rows: 4 }, p.terms.creditnote) + '</div><div class="foot"><button class="btn primary">Save</button></div></form>';
    }
    if (tab === 'lists') {
      return '<form data-form="set-lists"><p class="muted small">One entry per line. These feed the dropdowns across the app.</p><div class="fgrid g3">' + fld({ key: 'categories', label: 'Expense categories', type: 'textarea', rows: 9 }, p.categories.join('\n')) + fld({ key: 'incomeCategories', label: 'Income categories', type: 'textarea', rows: 9 }, p.incomeCategories.join('\n')) + fld({ key: 'units', label: 'Units of measure', type: 'textarea', rows: 9 }, p.units.join('\n')) + '</div><div class="foot"><button class="btn primary">Save lists</button></div></form>';
    }
    if (tab === 'columns') {
      return '<p class="muted">Every table has a <b>Columns</b> button, and the document editor has <b>+ Add header field</b> and item-line <b>Columns</b>. This page lists every custom column in one place.</p>' +
        Object.keys(ENTITY_LABELS).map((e) => {
          const list = S.data.customCols[e] || [];
          return '<div class="colgroup"><div class="row spread"><h3>' + ENTITY_LABELS[e] + '</h3><button class="btn sm" data-act="set-addcol" data-e="' + e + '">+ Add column</button></div>' + (list.length ? list.map((c) => '<span class="chip">' + esc(c.label) + ' <small>' + esc(c.type) + '</small> <button class="x" data-act="set-delcol" data-e="' + e + '" data-k="' + esc(c.key) + '" aria-label="Remove">×</button></span>').join('') : '<span class="muted small">No custom columns</span>') + '</div>';
        }).join('');
    }
    // data & security
    const lockOn = !!Settings.lockEnabled();
    const counts = S.COLLS.map((k) => S.data[k].length);
    return '<h3>Where is my data?</h3><p>Everything is stored <b>only in this browser</b> on this device (no server, no database). It survives closing the tab, but is lost if you clear site data or switch browsers. <b>Download a backup regularly</b> and keep it somewhere safe.</p>' +
      '<p class="muted small">Stored: ' + S.data.customers.length + ' customers · ' + S.data.vendors.length + ' vendors · ' + S.data.items.length + ' items · ' + S.data.docs.length + ' documents · ' + S.data.receipts.length + ' receipts · ' + S.data.expenses.length + ' expenses · ' + S.data.incomes.length + ' income entries (' + counts.reduce((a, b) => a + b, 0) + ' records)</p>' +
      '<div class="row wrap"><button class="btn primary" data-act="backup">Download backup (JSON)</button><label class="btn">Restore from backup<input type="file" id="importfile" accept="application/json,.json" hidden></label><button class="btn" data-act="demo">Load demo data</button><button class="btn danger" data-act="wipe">Erase everything</button></div>' +
      '<h3 class="mt">App lock</h3>' + (Settings.lockSupported() ? '<p>' + (lockOn ? 'A passcode is required each time this app is opened in a new tab.' : 'Ask for a passcode when the app is opened.') + ' <span class="muted small">This hides the screen from casual viewers; the data itself is not encrypted in the browser.</span></p><div class="row wrap">' + (lockOn ? '<button class="btn" data-act="lock-change">Change passcode</button><button class="btn danger" data-act="lock-remove">Remove passcode</button>' : '<button class="btn primary" data-act="lock-set">Set passcode</button>') + '</div>' : '<p class="muted">App lock needs a secure (https) page. It will be available once the app is deployed.</p>');
  }

  // ----- save handlers -----
  const val = (form, n) => String(form.elements[n] ? form.elements[n].value : '').trim();
  FORMS['set-company'] = (form) => {
    const c = S.data.company;
    const gstin = val(form, 'gstin').toUpperCase();
    const pan = val(form, 'pan').toUpperCase();
    const type = val(form, 'gstType');
    const state = val(form, 'stateCode');
    if (type === 'regular' && !gstin) return UI.toast('A regular GST taxpayer needs a GSTIN.', 'err');
    if (gstin && !G.validGSTIN(gstin)) return UI.toast('GSTIN is not valid. Check all 15 characters.', 'err');
    if (gstin && gstin.slice(0, 2) !== state) return UI.toast('GSTIN state code (' + gstin.slice(0, 2) + ') does not match the selected state.', 'err');
    if (pan && !G.validPAN(pan)) return UI.toast('PAN is not valid.', 'err');
    ['name', 'tagline', 'cin', 'city', 'pincode', 'address', 'phone', 'email', 'website'].forEach((k) => (c[k] = val(form, k)));
    c.gstType = type; c.gstin = gstin; c.pan = pan || (gstin ? gstin.slice(2, 12) : ''); c.stateCode = state;
    S.commit();
    UI.toast('Company details saved');
    UI.rerender();
  };
  FORMS['set-brand'] = (form) => { S.data.company.accent = val(form, 'accent') || '#1f4fd8'; S.commit(); UI.toast('Saved'); UI.rerender(); };
  FORMS['set-bank'] = (form) => {
    const b = S.data.company.bank;
    ['holder', 'name', 'account', 'ifsc', 'branch', 'upi'].forEach((k) => (b[k] = val(form, k)));
    b.ifsc = b.ifsc.toUpperCase();
    if (b.ifsc && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(b.ifsc)) return UI.toast('IFSC should look like HDFC0001234.', 'err');
    S.commit(); UI.toast('Bank details saved'); UI.rerender();
  };
  FORMS['set-prefs'] = (form) => {
    const p = S.data.prefs;
    const pf = {};
    for (const t of ['quotation', 'proforma', 'invoice', 'creditnote', 'receipt']) {
      const v = val(form, 'p_' + t).toUpperCase();
      if (!/^[A-Z0-9]{1,4}$/.test(v)) return UI.toast('Prefixes must be 1 to 4 letters or digits.', 'err');
      pf[t] = v;
    }
    p.prefixes = pf;
    p.fyStartMonth = +val(form, 'fyStartMonth') || 4;
    p.dueDays = U.num(val(form, 'dueDays'));
    p.validityDays = U.num(val(form, 'validityDays'));
    p.defaultGst = U.num(val(form, 'defaultGst'));
    p.notes = val(form, 'notes');
    ['quotation', 'proforma', 'invoice', 'creditnote'].forEach((t) => (p.terms[t] = val(form, 't_' + t)));
    S.commit(); UI.toast('Saved'); UI.rerender();
  };
  FORMS['set-lists'] = (form) => {
    const lines = (n) => Array.from(new Set(val(form, n).split('\n').map((s) => s.trim()).filter(Boolean)));
    const p = S.data.prefs;
    p.categories = lines('categories'); p.incomeCategories = lines('incomeCategories'); p.units = lines('units');
    S.commit(); UI.toast('Lists saved'); UI.rerender();
  };

  // ----- images -----
  function processImage(file, maxW, maxH, cb) {
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return UI.toast('Please choose a PNG, JPG or WebP image.', 'err');
    if (file.size > 4 * 1024 * 1024) return UI.toast('Image is larger than 4 MB.', 'err');
    const fr = new FileReader();
    fr.onload = () => {
      const img = new Image();
      img.onload = () => {
        const s = Math.min(1, maxW / img.width, maxH / img.height);
        const cv = document.createElement('canvas');
        cv.width = Math.max(1, Math.round(img.width * s));
        cv.height = Math.max(1, Math.round(img.height * s));
        const ctx = cv.getContext('2d');
        ctx.drawImage(img, 0, 0, cv.width, cv.height);
        cb(file.type === 'image/jpeg' ? cv.toDataURL('image/jpeg', 0.9) : cv.toDataURL('image/png'));
      };
      img.onerror = () => UI.toast('Could not read that image.', 'err');
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  }
  document.addEventListener('change', (e) => {
    const el = e.target;
    const f = el.files && el.files[0];
    if (!f) return;
    if (el.id === 'logofile') processImage(f, 500, 250, (u) => { S.data.company.logo = u; S.commit(); UI.toast('Logo saved'); UI.rerender(); });
    else if (el.id === 'sigfile') processImage(f, 400, 160, (u) => { S.data.company.signature = u; S.commit(); UI.toast('Signature saved'); UI.rerender(); });
    else if (el.id === 'importfile') {
      const fr = new FileReader();
      fr.onload = async () => {
        try {
          const ok = await UI.confirm('Restoring replaces ALL data currently in this browser with the backup file. Continue?', 'Replace data');
          if (!ok) return;
          S.importJSON(String(fr.result));
          UI.toast('Backup restored');
          UI.rerender();
        } catch (err) { UI.toast(err.message, 'err'); }
      };
      fr.readAsText(f);
      el.value = '';
    }
  });
  ACT['rm-logo'] = () => { S.data.company.logo = ''; S.commit(); UI.rerender(); };
  ACT['rm-sig'] = () => { S.data.company.signature = ''; S.commit(); UI.rerender(); };

  // ----- custom column overview -----
  ACT['set-addcol'] = (el) => UI.colsModal(el.dataset.e, [], ENTITY_LABELS[el.dataset.e]);
  ACT['set-delcol'] = async (el) => {
    if (!(await UI.confirm('Remove this column and its data?', 'Remove'))) return;
    const e = el.dataset.e;
    const k = el.dataset.k;
    S.data.customCols[e] = (S.data.customCols[e] || []).filter((c) => c.key !== k);
    if (e === 'lines') S.data.docs.forEach((d) => (d.lines || []).forEach((l) => l.custom && delete l.custom[k]));
    else if (S.data[e]) S.data[e].forEach((r) => r.custom && delete r.custom[k]);
    S.commit(); UI.rerender();
  };

  // ----- data -----
  ACT.backup = () => U.download('gst-books-backup-' + U.today() + '.json', S.exportJSON(), 'application/json');
  ACT.wipe = () => {
    UI.modal('<div class="mhead"><h3>Erase everything</h3><button class="x" data-act="close">×</button></div><p>This permanently deletes all companies settings, customers, documents and receipts from this browser. Download a backup first if you may need it.</p><form data-form="wipe"><div class="fld"><label for="f_w">Type <b>DELETE</b> to confirm</label><input id="f_w" name="w" autocomplete="off"></div><div class="foot"><button type="button" class="btn" data-act="close">Cancel</button><button class="btn danger">Erase everything</button></div></form>', 'narrow');
  };
  FORMS.wipe = (form) => {
    if (val(form, 'w') !== 'DELETE') return UI.toast('Type DELETE in capital letters to confirm.', 'err');
    S.reset(); UI.closeModal(); UI.toast('All data erased'); location.hash = '#/dashboard'; UI.rerender();
  };
  ACT.demo = async () => {
    const hasData = S.data.docs.length || S.data.customers.length;
    if (hasData && !(await UI.confirm('Demo data replaces everything currently stored in this browser. Continue?', 'Replace with demo'))) return;
    Demo.load();
    UI.toast('Demo data loaded');
    location.hash = '#/dashboard';
    UI.rerender();
  };

  // ----- app lock (screen lock only) -----
  const LK = 'gstbooks.lock';
  Settings.lockSupported = () => !!(window.crypto && crypto.subtle);
  Settings.lockEnabled = () => { try { return !!localStorage.getItem(LK); } catch (e) { return false; } };
  const b64 = (buf) => btoa(String.fromCharCode.apply(null, new Uint8Array(buf)));
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  async function derive(pass, salt) {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveBits']);
    return b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 150000, hash: 'SHA-256' }, key, 256));
  }
  Settings.lockVerify = async (pass) => {
    const rec = JSON.parse(localStorage.getItem(LK));
    return (await derive(pass, unb64(rec.salt))) === rec.hash;
  };
  ACT['lock-set'] = ACT['lock-change'] = () => {
    UI.modal('<div class="mhead"><h3>Set passcode</h3><button class="x" data-act="close">×</button></div><form data-form="lockset"><div class="ferr" role="alert" hidden></div><div class="fld"><label for="f_a">New passcode (min 6 characters)</label><input id="f_a" name="a" type="password" minlength="6" required autocomplete="new-password"></div><div class="fld"><label for="f_b">Repeat passcode</label><input id="f_b" name="b" type="password" required autocomplete="new-password"></div><p class="muted small">If you forget it, you can clear this site’s data in your browser settings, which also erases your records. Keep a backup.</p><div class="foot"><button type="button" class="btn" data-act="close">Cancel</button><button class="btn primary">Save passcode</button></div></form>', 'narrow');
  };
  FORMS.lockset = async (form) => {
    const a = form.elements.a.value;
    const box = form.querySelector('.ferr');
    if (a.length < 6 || a !== form.elements.b.value) { box.textContent = a.length < 6 ? 'Use at least 6 characters.' : 'The two entries do not match.'; box.hidden = false; return; }
    const salt = crypto.getRandomValues(new Uint8Array(16));
    localStorage.setItem(LK, JSON.stringify({ salt: b64(salt), hash: await derive(a, salt) }));
    sessionStorage.setItem('gstbooks.unlocked', '1');
    UI.closeModal(); UI.toast('Passcode set'); UI.rerender();
  };
  ACT['lock-remove'] = async () => {
    if (!(await UI.confirm('Remove the passcode?', 'Remove'))) return;
    localStorage.removeItem(LK); UI.rerender();
  };
  ACT['lock-now'] = () => { sessionStorage.removeItem('gstbooks.unlocked'); App.boot(); };
})();

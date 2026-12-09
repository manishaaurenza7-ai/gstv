(function () {
  'use strict';
  const App = (window.App = {});
  const esc = U.esc;

  const NAV = [
    ['Overview', [['dashboard', 'Dashboard']]],
    ['Sales', [['quotations', 'Quotations'], ['proformas', 'Proforma invoices'], ['invoices', 'Tax invoices'], ['creditnotes', 'Credit notes'], ['receipts', 'Payment receipts']]],
    ['Purchases', [['vendors', 'Vendors'], ['expenses', 'Expenses']]],
    ['Money', [['revenue', 'Revenue'], ['reports', 'Reports & GST']]],
    ['Masters', [['customers', 'Customers'], ['items', 'Items & services']]],
    ['Setup', [['settings', 'Settings']]],
  ];
  const LIST_TYPES = { quotations: 'quotation', proformas: 'proforma', invoices: 'invoice', creditnotes: 'creditnote' };

  function sidebar(route) {
    const c = S.data.company;
    return (
      '<div class="sbrand">' + (c.logo ? '<img src="' + esc(c.logo) + '" alt="">' : '<span class="mark">₹</span>') + '<div><b>' + esc(c.name || 'GST Books') + '</b><small>' + esc(c.gstin ? 'GSTIN ' + c.gstin : 'Invoicing & accounts') + '</small></div></div>' +
      '<nav>' + NAV.map(([g, items]) => '<div class="ngroup">' + g + '</div>' + items.map(([r, l]) => '<a href="#/' + r + '" class="' + (route === r ? 'on' : '') + '">' + l + '</a>').join('')).join('') + '</nav>' +
      '<div class="sfoot">' + (Settings.lockEnabled() ? '<button class="btn sm" data-act="lock-now">Lock</button> ' : '') + '<a class="btn sm" href="#/settings">Backup</a></div>'
    );
  }

  function dashboard() {
    const st = S.data.prefs.fyStartMonth;
    const fy = U.fyOf(U.today(), st);
    const R = Rep.compute(fy);
    const ag = Rep.ageing();
    const recv = ag.reduce((s, r) => s + r.total, 0);
    const over = ag.reduce((s, r) => s + r.d30 + r.d60 + r.d90 + r.d90p, 0);
    const empty = !S.data.company.name && !S.data.docs.length;
    const welcome = empty
      ? '<div class="card hero"><h2>Welcome 👋</h2><p>Set up your company (name, GSTIN, logo) and create your first invoice, or load sample data to explore every screen first.</p><div class="row wrap"><a class="btn primary" href="#/settings">Set up my company</a><button class="btn" data-act="demo">Load demo data</button></div></div>'
      : '';
    const recent = S.data.docs.filter((d) => d.type === 'invoice').sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 6);
    const maxV = Math.max(1, ...R.M.map((m) => Math.max(m.rev + m.inc, m.exp)));
    const slot = 50;
    const bars = R.M.map((m, i) => {
      const h1 = Math.round(((m.rev + m.inc) / maxV) * 130);
      const h2 = Math.round((m.exp / maxV) * 130);
      const x = i * slot;
      return '<g><rect x="' + (x + 8) + '" y="' + (140 - h1) + '" width="16" height="' + h1 + '" rx="2" class="b1"><title>' + U.monthLabel(m.m) + ' revenue ' + U.inr(m.rev + m.inc) + '</title></rect><rect x="' + (x + 26) + '" y="' + (140 - h2) + '" width="16" height="' + h2 + '" rx="2" class="b2"><title>' + U.monthLabel(m.m) + ' expenses ' + U.inr(m.exp) + '</title></rect><text x="' + (x + 25) + '" y="158" text-anchor="middle">' + U.monthLabel(m.m).slice(0, 3) + '</text></g>';
    }).join('');
    return (
      '<div class="page-head"><h1>Dashboard</h1><span class="muted">Financial year ' + fy + '</span></div>' + welcome +
      '<div class="stats">' + Rep.stat('Revenue (excl. GST)', R.tot.rev + R.tot.inc) + Rep.stat('Expenses', R.tot.exp) + Rep.stat('Profit', R.tot.profit, R.tot.profit < 0 ? 'bad' : 'ok') + Rep.stat('Receivable', recv) + Rep.stat('Overdue', over, over > 0 ? 'bad' : '') + Rep.stat('Net GST payable (FY)', R.tot.netGst) + '</div>' +
      '<div class="cols2"><div class="card"><div class="row spread"><h2>Revenue vs expenses</h2><span class="legend"><i class="b1"></i>Revenue <i class="b2"></i>Expenses</span></div><svg viewBox="0 0 600 168" class="chart" role="img" aria-label="Monthly revenue and expenses">' + bars + '</svg></div>' +
      '<div class="card"><div class="row spread"><h2>Recent invoices</h2><a href="#/invoices">View all</a></div>' + (recent.length ? '<div class="tablewrap"><table class="grid wrapcells"><tbody>' + recent.map((d) => '<tr><td><a href="#/view/' + d.id + '">' + esc(d.number) + '</a></td><td>' + esc((d.customer || {}).name || '') + '</td><td class="r">' + U.inr(Docs.calc(d).grand) + '</td><td>' + UI.badge(Docs.status(d), { paid: 'ok', overdue: 'bad', cancelled: 'bad', partial: 'warn', unpaid: 'warn' }[Docs.status(d)]) + '</td></tr>').join('') + '</tbody></table></div>' : '<p class="muted">No invoices yet.</p><a class="btn primary" href="#/edit/invoice/new">Create your first invoice</a>') + '</div></div>' +
      '<div class="row wrap qa"><a class="btn primary" href="#/edit/invoice/new">+ Invoice</a><a class="btn" href="#/edit/quotation/new">+ Quotation</a><a class="btn" href="#/edit/proforma/new">+ Proforma</a><button class="btn" data-act="receipt-new">+ Receipt</button><button class="btn" data-act="crud-add" data-e="customers">+ Customer</button><button class="btn" data-act="crud-add" data-e="expenses">+ Expense</button></div>'
    );
  }

  function route() {
    const h = (location.hash || '#/dashboard').replace(/^#\/?/, '');
    const parts = h.split('/').map((x) => decodeURIComponent(x));
    return { raw: h, parts, name: parts[0] || 'dashboard' };
  }

  App.render = function () {
    const r = route();
    const main = document.getElementById('main');
    const scroll = window.scrollY;
    let html;
    if (r.name !== 'edit') Docs.resetEditor();
    if (r.name === 'dashboard') html = dashboard();
    else if (LIST_TYPES[r.name]) html = Docs.renderList(LIST_TYPES[r.name]);
    else if (r.name === 'receipts') html = Docs.renderReceipts();
    else if (r.name === 'receipt') html = Docs.renderReceiptView(r.parts[1]);
    else if (r.name === 'view') html = Docs.renderView(r.parts[1]);
    else if (r.name === 'edit') {
      html = r.parts[2] === 'new' ? (Docs.TYPES[r.parts[1]] ? Docs.renderEditor({ isNew: true, type: r.parts[1] }) : null) : Docs.renderEditor({ id: r.parts[1] });
    } else if (['customers', 'vendors', 'items', 'expenses'].includes(r.name)) html = Crud.render(r.name);
    else if (r.name === 'revenue') html = Rep.renderRevenue();
    else if (r.name === 'reports') html = Rep.render();
    else if (r.name === 'settings') html = Settings.render();
    if (html === undefined || html === null) html = '<div class="card"><h2>Page not found</h2><a href="#/dashboard">Go to dashboard</a></div>';
    document.getElementById('side').innerHTML = sidebar(r.name === 'view' || r.name === 'edit' ? '' : r.name);
    main.innerHTML = (S.storageOK ? '' : '<div class="notice err">Your browser is blocking storage, so changes will not be saved after you close this tab. Allow site data or use a normal (non-private) window.</div>') + html;
    if (r.name === 'edit') Docs.afterEditor();
    window.scrollTo(0, scroll);
  };

  window.addEventListener('hashchange', () => {
    document.body.classList.remove('nav-open');
    if (document.getElementById('app').hidden) return;
    App.render();
    window.scrollTo(0, 0);
  });
  UI.ACT['nav-toggle'] = () => document.body.classList.toggle('nav-open');

  function showLock() {
    const lock = document.getElementById('lock');
    document.getElementById('app').hidden = true;
    lock.hidden = false;
    lock.innerHTML = '<form class="lockbox" data-form="unlock"><h2>GST Books</h2><p class="muted">Enter your passcode</p><div class="ferr" role="alert" hidden></div><input type="password" name="p" autocomplete="current-password" aria-label="Passcode" required><button class="btn primary">Unlock</button></form>';
    lock.querySelector('input').focus();
  }
  UI.FORMS.unlock = async (form) => {
    let ok = false;
    try { ok = await Settings.lockVerify(form.elements.p.value); } catch (e) { ok = false; }
    if (!ok) { const b = form.querySelector('.ferr'); b.textContent = 'Incorrect passcode'; b.hidden = false; return; }
    sessionStorage.setItem('gstbooks.unlocked', '1');
    App.boot();
  };

  App.boot = function () {
    if (Settings.lockEnabled() && Settings.lockSupported() && sessionStorage.getItem('gstbooks.unlocked') !== '1') return showLock();
    document.getElementById('lock').hidden = true;
    document.getElementById('app').hidden = false;
    App.render();
  };

  document.addEventListener('DOMContentLoaded', () => {
    S.load();
    App.boot();
  });
})();

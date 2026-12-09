(function () {
  'use strict';
  const UI = (window.UI = {});
  const ACT = (UI.ACT = {});
  const FORMS = (UI.FORMS = {});
  const esc = U.esc;

  UI.rerender = () => window.App && App.render();

  UI.toast = function (msg, kind) {
    const t = document.getElementById('toast');
    if (!t) return;
    const d = document.createElement('div');
    d.className = 'toast ' + (kind || '');
    d.textContent = msg;
    t.appendChild(d);
    setTimeout(() => d.remove(), kind === 'err' ? 6000 : 3000);
  };

  UI.modal = function (html, cls) {
    const m = document.getElementById('modal');
    m.innerHTML = '<div class="backdrop"><div class="modal ' + (cls || '') + '" role="dialog" aria-modal="true">' + html + '</div></div>';
    document.body.classList.add('modal-open');
    const f = m.querySelector('input:not([type=hidden]):not([type=checkbox]),select,textarea');
    if (f) f.focus();
  };
  UI.closeModal = function () {
    document.getElementById('modal').innerHTML = '';
    document.body.classList.remove('modal-open');
  };

  let confirmResolve = null;
  UI.confirm = function (msg, okLabel) {
    return new Promise((res) => {
      confirmResolve = res;
      UI.modal(
        '<h3>Please confirm</h3><p>' + esc(msg) + '</p><div class="foot"><button class="btn" data-act="confirm-no">Cancel</button><button class="btn danger" data-act="confirm-yes">' + esc(okLabel || 'Delete') + '</button></div>',
        'narrow'
      );
    });
  };
  function settle(v) {
    UI.closeModal();
    const r = confirmResolve;
    confirmResolve = null;
    if (r) r(v);
  }
  ACT['confirm-yes'] = () => settle(true);
  ACT['confirm-no'] = () => settle(false);
  ACT.close = () => {
    if (confirmResolve) settle(false);
    else UI.closeModal();
  };
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.body.classList.contains('modal-open')) ACT.close();
  });

  UI.opts = (list, val) =>
    list
      .map((o) => {
        const v = typeof o === 'object' ? o.v : o;
        const l = typeof o === 'object' ? o.l : o;
        return '<option value="' + esc(v) + '"' + (String(v) === String(val === null || val === undefined ? '' : val) ? ' selected' : '') + '>' + esc(l) + '</option>';
      })
      .join('');

  // ---------- form fields ----------
  UI.field = function (f, val, name) {
    name = name || f.key;
    const id = 'f_' + name;
    const req = f.req ? ' required' : '';
    const v = val === null || val === undefined ? '' : val;
    let inp;
    switch (f.type) {
      case 'textarea':
        inp = '<textarea id="' + id + '" name="' + name + '" rows="' + (f.rows || 3) + '"' + req + '>' + esc(v) + '</textarea>';
        break;
      case 'select':
        inp = '<select id="' + id + '" name="' + name + '"' + req + '>' + (f.blank === false ? '' : '<option value=""></option>') + UI.opts(f.options || [], v) + '</select>';
        break;
      case 'checkbox':
        inp = '<label class="chk"><input type="checkbox" id="' + id + '" name="' + name + '"' + (val ? ' checked' : '') + '> ' + esc(f.label) + '</label>';
        break;
      case 'number':
        inp = '<input type="number" id="' + id + '" name="' + name + '" step="' + (f.step || 'any') + '"' + (f.min !== undefined ? ' min="' + f.min + '"' : '') + ' value="' + esc(v) + '"' + req + '>';
        break;
      default:
        inp = '<input type="' + (f.type || 'text') + '" id="' + id + '" name="' + name + '" value="' + esc(v) + '"' + (f.max ? ' maxlength="' + f.max + '"' : '') + req + '>';
    }
    return '<div class="fld' + (f.full ? ' full' : '') + '">' + (f.type === 'checkbox' ? '' : '<label for="' + id + '">' + esc(f.label) + (f.req ? ' *' : '') + '</label>') + inp + (f.hint ? '<small>' + esc(f.hint) + '</small>' : '') + '</div>';
  };

  UI.customFields = (entity) =>
    (S.data.customCols[entity] || []).map((c) => ({
      key: c.key,
      f: { key: 'c_' + c.key, label: c.label, type: c.type === 'dropdown' ? 'select' : c.type === 'number' ? 'number' : c.type === 'date' ? 'date' : 'text', options: c.options || [] },
    }));

  function readField(f, form, name) {
    const el = form.elements[name];
    if (!el) return '';
    if (f.type === 'checkbox') return !!el.checked;
    const v = String(el.value || '').trim();
    if (f.type === 'number') return v === '' ? '' : U.num(v);
    return v;
  }

  let formSeq = 0;
  /** o: {title, entity, fields, values, submitLabel, onSubmit(vals) -> string|false|undefined, wide} */
  UI.openForm = function (o) {
    const id = 'form' + ++formSeq;
    const vals = o.values || {};
    const custom = o.entity ? UI.customFields(o.entity) : [];
    let body = o.fields.map((f) => UI.field(f, vals[f.key])).join('');
    if (custom.length) body += '<div class="fld full sep">Custom fields</div>' + custom.map((c) => UI.field(c.f, (vals.custom || {})[c.key], 'c_' + c.key)).join('');
    FORMS[id] = function (form) {
      const out = { custom: {} };
      o.fields.forEach((f) => (out[f.key] = readField(f, form, f.key)));
      custom.forEach((c) => (out.custom[c.key] = readField(c.f, form, 'c_' + c.key)));
      const err = o.onSubmit(out);
      if (typeof err === 'string') {
        const box = form.querySelector('.ferr');
        box.textContent = err;
        box.hidden = false;
        box.scrollIntoView({ block: 'nearest' });
        return;
      }
      if (err !== false) UI.closeModal();
      delete FORMS[id];
    };
    UI.modal(
      '<form data-form="' + id + '"><div class="mhead"><h3>' + esc(o.title) + '</h3><button type="button" class="x" data-act="close" aria-label="Close">×</button></div>' +
        '<div class="ferr" role="alert" hidden></div><div class="fgrid">' + body + '</div>' +
        '<div class="foot"><button type="button" class="btn" data-act="close">Cancel</button><button class="btn primary">' + esc(o.submitLabel || 'Save') + '</button></div></form>',
      o.wide ? 'wide' : ''
    );
  };

  // ---------- tables ----------
  const TABLES = (UI.TABLES = {});
  const TS = {};
  UI.colsFor = function (cfg) {
    const custom = (S.data.customCols[cfg.entity] || []).map((c) => ({
      key: 'c:' + c.key, label: c.label, custom: true,
      type: c.type === 'number' ? 'num' : c.type === 'date' ? 'date' : '',
      get: (r) => (r.custom || {})[c.key],
    }));
    return cfg.cols.concat(custom);
  };
  const hiddenOf = (entity) => ((S.data.colPrefs[entity] || {}).hidden || []);
  const visibleCols = (cfg) => UI.colsFor(cfg).filter((c) => !hiddenOf(cfg.entity).includes(c.key));
  const isNum = (c) => c.type === 'money' || c.type === 'num';
  function fmt(c, v) {
    if (v === null || v === undefined || v === '') return '';
    if (c.type === 'money') return U.inr(v);
    if (c.type === 'date') return U.fmtDate(v);
    return String(v);
  }
  function rowsOf(cfg) {
    const st = TS[cfg.id];
    let rows = cfg.rows().slice();
    const q = st.q.trim().toLowerCase();
    const cols = UI.colsFor(cfg);
    if (q) {
      rows = rows.filter((r) =>
        cols.map((c) => { const v = c.get(r); return v === null || v === undefined ? '' : String(v); }).join(' ').toLowerCase().includes(q)
      );
    }
    if (st.sort) {
      const c = cols.find((x) => x.key === st.sort.key);
      if (c) {
        const f = c.sortVal || c.get;
        const dir = st.sort.dir === 'desc' ? -1 : 1;
        rows.sort((a, b) => {
          let x = f(a);
          let y = f(b);
          x = x === null || x === undefined ? '' : x;
          y = y === null || y === undefined ? '' : y;
          if (typeof x === 'number' && typeof y === 'number') return (x - y) * dir;
          return String(x).localeCompare(String(y), undefined, { numeric: true }) * dir;
        });
      }
    } else if (cfg.defaultSort) rows.sort(cfg.defaultSort);
    return rows;
  }
  function bodyHTML(cfg) {
    const st = TS[cfg.id];
    const all = rowsOf(cfg);
    const per = 25;
    const pages = Math.max(1, Math.ceil(all.length / per));
    if (st.page > pages) st.page = pages;
    const rows = all.slice((st.page - 1) * per, st.page * per);
    const cols = visibleCols(cfg);
    const head = cols
      .map((c) => {
        const arrow = st.sort && st.sort.key === c.key ? (st.sort.dir === 'asc' ? ' ▲' : ' ▼') : '';
        return '<th class="sortable' + (isNum(c) ? ' r' : '') + '" data-act="tsort" data-t="' + cfg.id + '" data-k="' + esc(c.key) + '">' + esc(c.label) + arrow + '</th>';
      })
      .join('') + (cfg.actions ? '<th></th>' : '');
    const trs = rows
      .map((r) => '<tr>' + cols.map((c) => '<td class="' + (isNum(c) ? 'r' : '') + '">' + (c.html ? c.html(r) : esc(fmt(c, c.get(r)))) + '</td>').join('') + (cfg.actions ? '<td class="acts">' + cfg.actions(r) + '</td>' : '') + '</tr>')
      .join('');
    let foot = '';
    if (cols.some((c) => c.sum)) {
      foot = '<tfoot><tr>' + cols.map((c, i) => '<td class="r">' + (c.sum ? '<b>' + esc(fmt(c, U.r2(all.reduce((s, r) => s + U.num(c.get(r)), 0)))) + '</b>' : i === 0 ? '<b>Total (' + all.length + ')</b>' : '') + '</td>').join('') + (cfg.actions ? '<td></td>' : '') + '</tr></tfoot>';
    }
    const empty = rows.length ? '' : '<div class="empty">' + esc(cfg.empty || 'Nothing here yet.') + '</div>';
    const pager = pages > 1
      ? '<div class="pager"><button class="btn sm" data-act="tpage" data-t="' + cfg.id + '" data-p="' + (st.page - 1) + '"' + (st.page <= 1 ? ' disabled' : '') + '>‹ Prev</button><span>Page ' + st.page + ' of ' + pages + ' · ' + all.length + ' rows</span><button class="btn sm" data-act="tpage" data-t="' + cfg.id + '" data-p="' + (st.page + 1) + '"' + (st.page >= pages ? ' disabled' : '') + '>Next ›</button></div>'
      : '';
    return '<div class="tablewrap"><table class="grid"><thead><tr>' + head + '</tr></thead><tbody>' + trs + '</tbody>' + foot + '</table></div>' + empty + pager;
  }
  UI.table = function (cfg) {
    TABLES[cfg.id] = cfg;
    if (!TS[cfg.id]) TS[cfg.id] = { q: '', sort: null, page: 1 };
    return (
      '<div class="toolbar"><input class="search" type="search" placeholder="Search…" data-tsearch="' + cfg.id + '" value="' + esc(TS[cfg.id].q) + '" aria-label="Search">' +
      '<span class="grow"></span>' + (cfg.toolbarExtra || '') +
      '<button class="btn" data-act="cols" data-t="' + cfg.id + '">Columns</button>' +
      '<button class="btn" data-act="tcsv" data-t="' + cfg.id + '">Export CSV</button>' + (cfg.addHTML || '') + '</div><div id="tb-' + cfg.id + '">' + bodyHTML(cfg) + '</div>'
    );
  };
  function refreshTable(id) {
    const el = document.getElementById('tb-' + id);
    if (el && TABLES[id]) el.innerHTML = bodyHTML(TABLES[id]);
  }
  document.addEventListener('input', (e) => {
    const id = e.target.dataset && e.target.dataset.tsearch;
    if (!id) return;
    TS[id].q = e.target.value;
    TS[id].page = 1;
    refreshTable(id);
  });
  ACT.tsort = (el) => {
    const st = TS[el.dataset.t];
    const k = el.dataset.k;
    st.sort = st.sort && st.sort.key === k ? (st.sort.dir === 'asc' ? { key: k, dir: 'desc' } : null) : { key: k, dir: 'asc' };
    refreshTable(el.dataset.t);
  };
  ACT.tpage = (el) => {
    TS[el.dataset.t].page = +el.dataset.p;
    refreshTable(el.dataset.t);
  };
  ACT.tcsv = (el) => {
    const cfg = TABLES[el.dataset.t];
    const cols = visibleCols(cfg);
    const rows = [cols.map((c) => c.label)].concat(rowsOf(cfg).map((r) => cols.map((c) => { const v = c.get(r); return v === null || v === undefined ? '' : v; })));
    U.download((cfg.csvName || cfg.id) + '-' + U.today() + '.csv', '﻿' + U.csv(rows), 'text/csv;charset=utf-8');
  };

  // ---------- column manager (show/hide + add custom columns) ----------
  let colCtx = null;
  UI.colsModal = function (entity, baseCols, title) {
    colCtx = { entity, baseCols, title };
    const hidden = hiddenOf(entity);
    const custom = S.data.customCols[entity] || [];
    const baseRows = baseCols
      .map((c) => '<label class="colrow">' + (c.locked ? '<input type="checkbox" checked disabled>' : '<input type="checkbox" data-act="coltoggle" data-e="' + entity + '" data-k="' + esc(c.key) + '"' + (hidden.includes(c.key) ? '' : ' checked') + '>') + ' ' + esc(c.label) + (c.locked ? ' <small>(required)</small>' : '') + '</label>')
      .join('');
    const customRows = custom
      .map((c) => '<div class="colrow"><label><input type="checkbox" data-act="coltoggle" data-e="' + entity + '" data-k="c:' + esc(c.key) + '"' + (hidden.includes('c:' + c.key) ? '' : ' checked') + '> ' + esc(c.label) + ' <small>(' + esc(c.type) + ')</small></label><button class="btn sm danger" data-act="coldel" data-e="' + entity + '" data-k="' + esc(c.key) + '">Remove</button></div>')
      .join('');
    UI.modal(
      '<div class="mhead"><h3>Columns: ' + esc(title) + '</h3><button type="button" class="x" data-act="close" aria-label="Close">×</button></div>' +
        '<div class="collist">' + baseRows + customRows + '</div>' +
        '<form data-form="addcol"><h4>Add a column</h4><div class="fgrid">' +
        UI.field({ key: 'label', label: 'Column name', req: true, max: 40 }, '') +
        UI.field({ key: 'type', label: 'Type', type: 'select', blank: false, options: [{ v: 'text', l: 'Text' }, { v: 'number', l: 'Number' }, { v: 'date', l: 'Date' }, { v: 'dropdown', l: 'Dropdown' }] }, 'text') +
        UI.field({ key: 'options', label: 'Dropdown choices (comma separated)', full: true, hint: 'Only used for the Dropdown type' }, '') +
        '</div><div class="foot"><button type="button" class="btn" data-act="close">Done</button><button class="btn primary">Add column</button></div></form>'
    );
  };
  ACT.cols = (el) => {
    const cfg = TABLES[el.dataset.t];
    UI.colsModal(cfg.entity, cfg.cols.map((c) => ({ key: c.key, label: c.label })), cfg.title || cfg.entity);
  };
  ACT.coltoggle = (el) => {
    const e = el.dataset.e;
    const k = el.dataset.k;
    const p = (S.data.colPrefs[e] = S.data.colPrefs[e] || { hidden: [] });
    p.hidden = p.hidden.filter((x) => x !== k);
    if (!el.checked) p.hidden.push(k);
    S.commit();
    UI.rerender();
  };
  ACT.coldel = async (el) => {
    const e = el.dataset.e;
    const k = el.dataset.k;
    if (!(await UI.confirm('Remove this column and the data stored in it?', 'Remove'))) return UI.colsModal(colCtx.entity, colCtx.baseCols, colCtx.title);
    S.data.customCols[e] = (S.data.customCols[e] || []).filter((c) => c.key !== k);
    if (e === 'lines') S.data.docs.forEach((d) => (d.lines || []).forEach((l) => l.custom && delete l.custom[k]));
    else if (S.data[e]) S.data[e].forEach((r) => r.custom && delete r.custom[k]);
    const p = S.data.colPrefs[e];
    if (p) p.hidden = p.hidden.filter((x) => x !== 'c:' + k);
    S.commit();
    UI.colsModal(colCtx.entity, colCtx.baseCols, colCtx.title);
    UI.rerender();
  };
  FORMS.addcol = function (form) {
    const label = String(form.elements.label.value || '').trim();
    const type = form.elements.type.value;
    if (!label) return;
    const list = (S.data.customCols[colCtx.entity] = S.data.customCols[colCtx.entity] || []);
    const col = { key: U.slug(label) + '_' + U.uid().slice(-4), label: label.slice(0, 40), type };
    if (type === 'dropdown') {
      col.options = String(form.elements.options.value || '').split(',').map((s) => s.trim()).filter(Boolean);
      if (!col.options.length) return UI.toast('Enter at least one dropdown choice', 'err');
    }
    list.push(col);
    S.commit();
    UI.toast('Column added');
    UI.colsModal(colCtx.entity, colCtx.baseCols, colCtx.title);
    UI.rerender();
  };

  // ---------- global event delegation ----------
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const fn = ACT[el.dataset.act];
    if (fn) {
      if (el.tagName !== 'INPUT' && !(el.tagName === 'A' && el.getAttribute('href'))) e.preventDefault();
      fn(el, e);
    }
  });
  document.addEventListener('submit', (e) => {
    const f = e.target.closest('form[data-form]');
    if (!f) return;
    e.preventDefault();
    const fn = FORMS[f.dataset.form];
    if (fn) fn(f, new FormData(f));
  });

  UI.badge = (text, kind) => '<span class="badge ' + (kind || '') + '">' + esc(text) + '</span>';
})();

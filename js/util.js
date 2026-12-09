(function () {
  'use strict';
  const U = (window.U = {});

  U.esc = (s) =>
    String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  U.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  U.num = (v) => {
    const n = parseFloat(String(v === null || v === undefined ? '' : v).replace(/,/g, ''));
    return Number.isFinite(n) ? n : 0;
  };
  U.r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
  U.pad = (n, w) => String(n).padStart(w || 2, '0');
  U.clone = (o) => JSON.parse(JSON.stringify(o));

  // Indian digit grouping: 12,34,567.00
  U.money = (n) => Math.abs(Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  U.inr = (n) => {
    n = Number(n) || 0;
    const s = U.money(n);
    return (n < -0.004 ? '-' : '') + '₹' + s;
  };

  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  U.today = () => {
    const d = new Date();
    return d.getFullYear() + '-' + U.pad(d.getMonth() + 1) + '-' + U.pad(d.getDate());
  };
  U.fmtDate = (iso) => {
    if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return iso || '';
    return iso.slice(8, 10) + '-' + MON[+iso.slice(5, 7) - 1] + '-' + iso.slice(0, 4);
  };
  U.monthLabel = (ym) => MON[+ym.slice(5, 7) - 1] + ' ' + ym.slice(0, 4);
  U.monthShort = (ym) => MON[+ym.slice(5, 7) - 1] + ' ' + ym.slice(2, 4);
  const toUTC = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
  U.addDays = (iso, n) => {
    const d = new Date(toUTC(iso) + n * 86400000);
    return d.getUTCFullYear() + '-' + U.pad(d.getUTCMonth() + 1) + '-' + U.pad(d.getUTCDate());
  };
  U.daysBetween = (a, b) => Math.round((toUTC(b) - toUTC(a)) / 86400000);

  // Financial year helpers (start month 4 = April)
  U.fyOf = (iso, start) => {
    start = start || 4;
    const y = +iso.slice(0, 4);
    const m = +iso.slice(5, 7);
    const fy = m >= start ? y : y - 1;
    return start === 1 ? String(fy) : fy + '-' + U.pad((fy + 1) % 100);
  };
  U.fyMonths = (fy, start) => {
    start = start || 4;
    const y0 = parseInt(fy, 10);
    const out = [];
    for (let i = 0; i < 12; i++) {
      let m = start + i;
      let y = y0;
      if (m > 12) {
        m -= 12;
        y += 1;
      }
      out.push(y + '-' + U.pad(m));
    }
    return out;
  };

  // Amount in words (Indian numbering)
  const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const two = (n) => (n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : ''));
  const three = (n) => {
    const h = Math.floor(n / 100);
    const r = n % 100;
    return (h ? ONES[h] + ' Hundred' + (r ? ' ' : '') : '') + (r ? two(r) : '');
  };
  function words(n) {
    if (n === 0) return 'Zero';
    const parts = [];
    const crore = Math.floor(n / 1e7);
    n %= 1e7;
    const lakh = Math.floor(n / 1e5);
    n %= 1e5;
    const th = Math.floor(n / 1e3);
    n %= 1e3;
    if (crore) parts.push(words(crore) + ' Crore');
    if (lakh) parts.push(two(lakh) + ' Lakh');
    if (th) parts.push(two(th) + ' Thousand');
    if (n) parts.push(three(n));
    return parts.join(' ');
  }
  U.words = (amount) => {
    const total = Math.round(Math.abs(Number(amount) || 0) * 100);
    const rupees = Math.floor(total / 100);
    const paise = total % 100;
    let s = 'Rupees ' + words(rupees);
    if (paise) s += ' and ' + two(paise) + ' Paise';
    return s + ' Only';
  };

  U.slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 20) || 'col';

  U.download = (name, content, mime) => {
    const blob = new Blob([content], { type: mime || 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 500);
  };

  // CSV with spreadsheet-formula neutralisation
  U.csv = (rows) =>
    rows
      .map((r) =>
        r
          .map((v) => {
            if (v === null || v === undefined) return '';
            let s = String(v);
            if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s;
            return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
          })
          .join(',')
      )
      .join('\r\n');
})();

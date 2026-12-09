## Vercel deployment

This ZIP is already structured as a static Vercel site: `index.html`, `css/`, `js/`,
and `vercel.json` are at the project root. There is no build command and no environment
variable setup. Follow `DEPLOY-TO-VERCEL.md` for browser-only GitHub + Vercel steps.

**Important:** This particular GST Books app stores data in each browser's localStorage.
It does not use Neon and does not synchronize records between staff or devices.

# GST Books: invoicing & accounts for GST-registered businesses (India)

A complete invoicing system that runs **entirely in the browser**. No database, no backend, no build step. It deploys to Vercel as a plain static site, on the free plan.

## What it does

| Area | Features |
|---|---|
| **Quotations** | Create, edit, delete, copy; statuses (sent / accepted / rejected); convert to proforma or tax invoice |
| **Proforma invoices** | Same editor; convert to a tax invoice |
| **Tax invoices** | GST-compliant: CGST + SGST for same-state supply, IGST for other states; place of supply; HSN/SAC; discounts; reverse charge; round-off; amount in words (Indian system); HSN-wise tax summary; sequential numbers per financial year (`INV/2026-27/0001`, within the 16-character GST limit); cancel instead of delete to keep the sequence |
| **Credit notes** | Issue from an invoice; reduces revenue, GST and the customer balance |
| **Payment receipts** | Against an invoice or as an advance; TDS deducted by the customer; partial payments; over-payment blocked; invoice shows Paid / Partial / Overdue automatically |
| **Vendors & expenses** | Purchase bills with vendor, category, GST rate, **input tax credit** eligibility, paid / unpaid |
| **Revenue** | Invoiced sales (net of credit notes) plus other income (interest, commission, grants...) |
| **Reports** | Profit & loss by month, GST summary (output tax vs input credit), receivables ageing, sales by customer, expenses by category; CSV downloads: sales register, GSTR-1 style working sheet, HSN summary, purchase register, receivables |
| **Company settings** | Name, GSTIN (checksum validated), PAN, state, registration type (regular / composition / unregistered), **logo upload**, signature, accent colour, bank & UPI details, numbering prefixes, default terms, dropdown lists |
| **Add column everywhere** | Every table has a **Columns** button (show/hide columns, add your own text / number / date / dropdown columns). The document editor has **+ Add header field** and item-line **Columns**. Custom columns appear in forms, tables, CSV export and on the printed document |
| **Edit / delete / add** | On every screen |
| **Print / PDF** | "Print / Save as PDF" produces an A4 document with your logo |
| **Backup** | One-click JSON backup and restore |
| **App lock** | Optional passcode screen (see security notes) |

## Deploy to Vercel (free, about 2 minutes)

**Option A: from GitHub**
1. Create a GitHub repository and upload the contents of this folder.
2. In Vercel choose **Add New → Project**, import the repo.
3. Framework Preset: **Other**. Leave Build Command and Output Directory empty. Deploy.

**Option B: from your computer**
```bash
npm i -g vercel
cd gst-books
vercel --prod
```

`vercel.json` already adds security headers (a strict Content-Security-Policy, HSTS, no framing, no referrer).

To try it locally, open `index.html` in a browser, or run `npx serve .`.

## First steps
1. Open **Settings → Company**, enter your name, GSTIN, state and address, then upload your **logo**.
2. Add **Bank & UPI** details (they print on invoices).
3. Add **Customers** and **Items & services** (HSN/SAC and GST rate).
4. Create an invoice from **Tax invoices → + New invoice**.

Want to look around first? Settings → Data & security → **Load demo data** (or the button on the empty dashboard).

## Important: where your data lives
There is no server and no database, as requested. All records are saved **in the browser on the device you use** (localStorage).

- Data is **not shared between devices, browsers or people**. Everyone using a different browser sees a different set of books.
- Clearing site data, using a private window, or switching browsers means the data is not there. **Download a backup regularly** (Settings → Data & security) and restore it on another device when needed.
- Browser storage holds about 5 MB, which is thousands of documents. Logos are resized automatically to keep it small.
- **App lock** hides the screen from casual viewers. It does **not** encrypt the stored data, so anyone with access to the unlocked browser profile and its developer tools can read it. Use a device lock / separate browser profile for real protection.
- Protect whoever can open the deployed URL: anyone who has the link can open the app (but sees only *their own* browser's data, which starts empty). If you want the page itself private, enable Vercel Authentication / password protection (Vercel Pro) or keep the URL private.

If you later need multi-user access, a shared database, or an audit trail, this app needs a backend (for example Postgres), which is a bigger change.

## GST notes and limits
- Tax is calculated per line: intra-state = CGST + SGST (split equally), inter-state = IGST. Rates available: 0, 0.25, 3, 5, 12, 18, 28 %.
- A **composition** or **unregistered** company gets "Bill of Supply" / "Invoice" with no tax columns.
- Reverse-charge invoices show the tax but do not add it to the total and are excluded from your output tax in the GST summary.
- **Not included**: e-invoicing (IRN / QR code), e-way bills, cess, TCS, GSTR filing / JSON upload, multi-currency, multi-company, TDS on the vendor side. The GSTR-1 style sheet and GST summary are working papers for your accountant, not filing-ready returns. Please review everything with your CA before filing.
- Businesses above the e-invoicing turnover threshold must generate the IRN through the government portal or an ASP; this app does not do that.

## Project layout
```
index.html          single page
css/style.css       styles + print layout
js/util.js          formatting, Indian numbering, amount in words, FY helpers
js/gst.js           GSTIN validation, state codes, GST calculation engine
js/store.js         localStorage persistence, numbering, backup/restore
js/ui.js            modal, forms, sortable/searchable tables, column manager
js/crud.js          customers, vendors, items, expenses, other income
js/docs.js          quotation / proforma / invoice / credit note editor, print view, receipts
js/reports.js       revenue, P&L, GST summary, ageing, CSV exports
js/settings.js      company profile, logo, numbering, lists, backup, app lock
js/demo.js          sample data
js/app.js           router, sidebar, dashboard
vercel.json         security headers
```

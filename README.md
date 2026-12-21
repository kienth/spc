# SPC Business — Multi-Business Income & Profit Tracker

A multi-business income dashboard built with **Next.js (App Router + Static Export)**, **Tailwind CSS v4**, **shadcn/ui**, **Recharts**, and **Google Apps Script + Google Sheets** managed with **`clasp`**.

## Features

- **Multi-Business Sidebar**: Modular business registry (`src/config/businesses.ts`) with **Water Vendo** active and ready to expand to additional business units.
- **Water Vendo Dashboard**:
  - **KPI Cards**: Total Sales, Gallon Expense (@ ₱20/gal), Gallons Sold, Net Profit & Margin, SPC Share (40%), and Ante Che2x Share (60%).
  - **Interactive Charts**: Daily Sales vs. Expense & Net Profit trend + Monthly Partner Profit Sharing bar chart.
  - **Daily Summary & Shares**: Mirrors your `Daily Summary & Shares` Google Sheet tab with month filtering, search, totals footer, and CSV export.
  - **Transactions Ledger**: Full CRUD (Add, Edit, Delete) synced to `export_12_20_26_1019` via Google Apps Script.
  - **Instant Real Snapshot**: Pre-loaded with your Google Sheet data so the dashboard works out-of-the-box before configuring the live Apps Script URL.

## Quick Start (Frontend)

```bash
npm install
npm run dev
```

Build static export for GitHub Pages:

```bash
npm run build
# Output generated in ./out
```

## Google Apps Script Backend (`clasp`)

The backend lives in `backend/appscript/` and connects to Google Sheet `1EegDYeVXwDKzxnYz1DZzAxCQbRO7sGQYsbe7AG-ig5k`.

```bash
# 1. Authenticate clasp with your Google account
npm run clasp:login

# 2. Create and bind the Apps Script project to your Google Sheet
npm run clasp:create

# 3. Push Code.gs and appsscript.json
npm run clasp:push

# 4. Deploy as a Web App
npm run clasp:deploy
```

Copy the deployed `/exec` Web App URL and either:
- Paste it in the app's **Sheet Sync & Clasp** tab, or
- Set `NEXT_PUBLIC_APPS_SCRIPT_URL` in `.env.local` (and in GitHub Repository Variables for GitHub Pages).

## GitHub Pages Deployment

The included `.github/workflows/deploy.yml` automatically builds and deploys the Next.js static export (`./out`) to GitHub Pages on pushes to `main`.

1. Push this repo to GitHub.
2. In **Settings → Pages**, set **Source** to **GitHub Actions**.
3. (Optional) In **Settings → Secrets and variables → Actions → Variables**, add `NEXT_PUBLIC_APPS_SCRIPT_URL` with your deployed Apps Script Web App URL.

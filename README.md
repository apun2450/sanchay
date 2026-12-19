# MoneyWise · IAIB 2026

MoneyWise is a pocket money and savings tracker for students. The **Paise Compass** repository contains the full React and TypeScript application. It runs entirely in the browser and requires no accounts or configuration.

## Features

| Area | What you can do |
| --- | --- |
| Transactions | Log income and expenses in rupees with a date, category, and optional note. Edit or delete any entry. |
| History | Combine case-insensitive search, category, and inclusive start and end dates. Search matches notes, categories, dates, transaction types, and formatted amounts. |
| Overview | See your current balance, period income and expenses, category spending shares, and your savings goal. Choose this month, this week, or all time. |
| Savings goal | Set a named goal with a target amount and date. See the savings gap, progress, daily savings required, and status for reached or overdue goals. |
| Goals & budget | Set a recurring monthly spending limit and see its usage, your no-spend streak, and 25%, 50%, 75%, and 100% savings milestones. The rule-based coach uses the current balance, monthly budget, and largest spending category to select a suggestion. |
| Fictional demo | Start in a labelled sandbox with sample records. **Reset demo** restores the fictional ledger, goal, and budget. **Switch to my data** opens an independent ledger. **Load fictional demo** returns to the sandbox. |

## Screenshots

| Desktop overview | Mobile overview |
| --- | --- |
| ![Desktop overview with fictional data, category chart and goal progress](docs/screenshots/dashboard.png) | <img src="docs/screenshots/mobile.png" width="280" alt="Mobile overview with fictional data and full-width transaction entry button"> |

Both screenshots use the fictional demo.

## Local setup

Use Node.js 22.12+ or Node.js 24 with npm.

```sh
npm ci
npm run dev
```

Open the local address Vite prints. To test the production build locally, run:

```sh
npm run build
npm run preview
```

## Deploy to Vercel

Import this GitHub repository into Vercel. Use the repository root and the Vite framework preset. The included `vercel.json` sets `npm run build` as the build command and `dist` as the output directory. No environment variables are required. Deploy and open the root URL.

## Tests

```sh
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

You can set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to use a system Chromium installation. The Vitest suite covers rupee validation, exact paise arithmetic, category shares, dates, combined filters, goal edge cases, streaks, and localStorage round trips and failures. Playwright serves the production build and checks the interface at **320px**, **390px**, and **1440px**. Browser tests cover CRUD, persistence after reload, filtering, demo isolation and reset, and goal and budget changes.

## Architecture

| Path | Role |
| --- | --- |
| `src/finance.ts` | Pure functions for validation, money formatting, totals, date scopes, filters, spending shares, goal progress, and streaks. |
| `src/storage.ts` | Validates the versioned localStorage snapshot and supplies the reproducible fictional ledger. |
| `src/App.tsx` | Owns workspace state and navigation, applies CRUD operations, and persists changes. |
| `src/Forms.tsx` and `src/Dashboard.tsx` | Input dialogs, dashboard cards, CSS donut with a text legend, and budget and coach views. |
| `src/styles.css` | Responsive layout, focus indicators, and interface styling. |
| `tests/` | Unit and browser regression tests. |

### Calculation rules

- Amounts are parsed from decimal text into integer paise. Each entry, goal and budget accepts ₹0.01 to ₹9,99,999.99, with up to two decimal places. Balances are signed. Input dates must be real calendar dates.
- **Savings progress uses the current, all-time ledger balance** as the amount saved. The visual bar is clamped from 0% to 100%. A negative balance increases the gap you need to close.
- The daily savings alert divides the remaining gap by the calendar days until the target date and rounds up to a paise. On the due date, the full gap is due that day. An overdue goal shows that the date passed. A reached goal stays reached while the balance meets the target.
- **This week** includes today and the previous six local calendar days. **This month** runs from the first day of the local month through today. The period controls change dashboard income, expenses and shares. Current balance and goal progress always use the full ledger.
- Category shares divide category expenses by total expenses for the selected period. A period with no expenses shows an empty state. Displayed percentages are rounded independently.
- The monthly spending limit applies to each calendar month. The no-spend streak counts consecutive days without a logged expense through today and starts no earlier than the first recorded day.

## Limitations and privacy

- Data lives on the current browser profile and site origin. Clearing site data removes it, and switching browsers or deployment URLs starts a separate ledger. There is no cloud sync, backup, or cross-tab merge. If multiple tabs edit the same ledger, the latest saved snapshot wins.
- Private or restricted browsers can deny storage, and browser quotas can limit the practical number of transactions. The app reports unreadable storage or a failed write. The schema supports up to 100,000 records per workspace, subject to that browser quota.
- Transactions can be future-dated. All-time balance includes them, while current week and month summaries and streaks end at today.
- Each workspace has one active goal, one recurring budget, built-in categories, and INR amounts. The app reflects what is entered manually.

## AI and dependencies disclosure

**OpenAI Codex** assisted with implementation, tests, documentation, and repository preparation. The shipped application has no AI model, AI library, external AI calls, paid API, or secrets. The money coach is deterministic TypeScript logic. The screenshots were captured from the running app with Playwright.

The runtime dependencies are React, React DOM, Lucide React icons, and the locally bundled Manrope font from Fontsource. The toolchain uses npm, TypeScript, Vite, Vitest, Playwright, and TypeScript type definitions. The app uses CSS and browser APIs for charts, dialogs, localization, and localStorage.

## Competition demo

The [two-minute demo script](docs/demo-script.md) covers all six mandatory features with the fictional ledger.

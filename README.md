# Budgie: budgeting, minus the homework

> **Educational clone.** Budgie is a portfolio project inspired by **[ShiftOwl](http://shiftowl.site/)**, a US startup building a simple budget tracker around the 50/30/20 rule. I found it on **[BetaList](https://betalist.com/regions/united-states)** (listing: **https://betalist.com/startups/shiftowl**). Budgie is not affiliated with or endorsed by ShiftOwl. All code, copy, the name "Budgie", the logo and the artwork are my own. I did not copy any logos, images, trademarks or text from the original.

## What the original does

ShiftOwl is a budgeting app for people who find spreadsheets and finance apps too much work. You enter your income and it splits it 50/30/20 into needs, wants and savings. You can make your own categories and percentages, set savings goals, see your transaction history and export everything to Excel. This clone rebuilds that loop end to end: income in, jars split, spending logged in one line, goals funded, and a real `.xlsx` out.

## Why it matters

- In the Federal Reserve's *Economic Well-Being of U.S. Households in 2024* survey (published May 2025), **63% of adults said they would cover a $400 emergency expense with cash or its equivalent**. That leaves more than a third who couldn't ([Federal Reserve, SHED 2024: Savings and Investments](https://www.federalreserve.gov/publications/2025-economic-well-being-of-us-households-in-2024-savings-and-investments.htm)).
- The **50/30/20 rule** comes from Elizabeth Warren and Amelia Warren Tyagi's book *All Your Worth: The Ultimate Lifetime Money Plan* (2005). It works because it has three numbers to remember, not thirty categories.

Most budgeting apps fail on the second week, when logging spending stops being fun. Budgie keeps that step to one line of text and tells you one number that matters: how much is safe to spend today.

## Live demo

**https://shiftowl-clone.vercel.app** (the expected URL once the repo is imported on Vercel)

You don't need to sign up. Each browser gets its own workspace with SYNTHETIC data: $4,200 a month of take-home pay, three months of transactions and three savings goals.

## Features

- **50/30/20 jars.** Your planned income is split into Needs, Wants and Savings jars that fill as you spend. Each jar shows spent against budget, and the home screen shows income, spent and saved, **safe to spend per day** for the rest of the month, your savings rate and your logging streak.
- **Log it in one line.** Type `12.50 coffee`, `+2100 paycheck` or `rent 1450 yesterday`. The parser finds the amount (first or last), treats a leading `+` as income, understands "yesterday" and matches the words to a category by name or keyword. A goal name puts the money straight into that goal.
- **Custom split.** Keep the 50/30/20 preset or switch to custom: rename jars, add up to six, pick colours and set percentages. A live calculator checks that they add up to 100%. You can go back to the preset at any time.
- **Custom categories.** Add categories with an emoji and keywords (for example "Pets: vet, chewy, dog food") and file them under any jar. Quick add picks up the keywords straight away.
- **Savings goals.** Set a target and a deadline. Budgie shows progress, what's left and how much to put aside each month to finish on time. Contributions are logged as savings transactions.
- **Transaction history.** Grouped by day with daily totals, month by month. You can filter by jar, search notes and categories, add with a full form and delete rows.
- **Export to Excel.** A real `.xlsx` workbook built on the server without any dependencies (a stored ZIP plus SpreadsheetML, with a header style and number formats), plus a CSV export with a guard against formula injection.
- **Little wins.** Badges for a 7-day logging streak, staying within budget last month, saving 20% or more, and goals that are halfway there or done. The daily spending chart caps one-off big payments like rent so everyday spending stays easy to read.

### Design and motion

The look is warm, playful and tactile (Refero families: *Playful pastel*, *Neo-brutalist soft*, *Editorial serif accent*). It uses a cream background (#FFF8EE), deep indigo ink (#1E1B3A), mint, pink, butter and sky jars with ink outlines and hard offset shadows, rounded Fredoka headlines with a Fraunces italic word, and Space Mono HUD labels.

- An interactive canvas hero, the **coin jars**. A little budgie follows your cursor. Press or drag to drop coins, and they fall into the Needs, Wants and Savings jars. The HUD shows the live split against the 50/30/20 target and a "balance score".
- Mono HUD labels, an edition tag, "how to play" directions, a "Scroll to continue" cue, rise/blur reveals, a tilted marquee, floating stickers, a frosted nav that shrinks on scroll, View Transitions on data changes, a sliding pill toggle, jars with a liquid wave that fill with spring motion, and buttons that press down.
- WCAG AA contrast, a skip link, labelled controls, progress bars with ARIA values, keyboard-friendly toggles and full `prefers-reduced-motion` support.

The motion helpers are my own small implementations of patterns from the open-source [motion-primitives](https://motion-primitives.com/) library (MIT) and components seen on [21st.dev](https://21st.dev/) (segmented pill toggle, stat cards). I didn't copy any third-party component code. Smooth scroll is [Lenis](https://lenis.darkroom.engineering/) and animation uses [Motion](https://motion.dev/).

## Tech stack

| Layer | Tech |
| --- | --- |
| Client | React 18, TypeScript, Vite, React Router, Motion, Lenis, HTML Canvas, plain CSS |
| Server | Node 24, Express 4, Zod validation |
| Storage | SQLite via Node's built-in `node:sqlite`, at `/tmp/budgie.db` (amounts stored in cents), seeded per workspace on first use |
| Logic | Monthly summary, safe-to-spend, streaks and badges, one-line parser, budget validation, goal pacing, CSV and dependency-free XLSX writer (`server/src/core.ts`, `xlsx.ts`) |
| Tests | Vitest + Supertest (quick-add parsing, summary maths, custom split validation, goals, exports) |
| Hosting | Vercel: static client plus one Express serverless function at `/api` |

## Run locally

```bash
npm install
npm run dev        # API on :4614, web on :4694 (proxies /api)
npm test           # server tests
npm run lint       # type-check client + server
npm run build      # builds the client to client/dist
```

You don't need any environment variables. `.env.example` lists the optional `PORT` and `SQLITE_FILE`, and `BUDGIE_TODAY` (YYYY-MM-DD) pins "today" for tests.

### API

`GET /api/health` · `GET /api/summary?month=` · `GET /api/setup` · `GET /api/transactions?month=&bucket=&q=` · `POST /api/transactions` · `DELETE /api/transactions/:id` · `POST /api/quick` (`{ text }`) · `PUT /api/budget` · `POST /api/categories` · `PATCH /api/categories/:id` · `GET /api/goals` · `POST /api/goals` · `POST /api/goals/:id/contribute` · `DELETE /api/goals/:id` · `GET /api/export.csv` · `GET /api/export.xlsx` · `POST /api/reset` (workspace via the `x-workspace` header, or `?ws=` for downloads)

## Deploy on Vercel

Import the repo with **Framework Preset: Other**, **Root Directory** left empty (`./`) and no build, output or install overrides. `vercel.json` sets everything (`npm run build` → `client/dist`, `/api/*` → the Express function, real `robots.txt` and `sitemap.xml`). No env vars are needed. SQLite lives in the function's `/tmp`, so a fresh instance starts again from the seed data.

## Screenshots

| Landing (desktop) | Landing (mobile) |
| --- | --- |
| ![Landing with the coin jars](docs/screenshots/landing-desktop.png) | ![Landing on mobile](docs/screenshots/landing-mobile.png) |

| Home | Spending |
| --- | --- |
| ![Monthly jars and safe-to-spend](docs/screenshots/home.png) | ![Transaction history by day](docs/screenshots/transactions.png) |

| Budget plan | Savings goals |
| --- | --- |
| ![Preset or custom split](docs/screenshots/budget.png) | ![Goals with monthly pacing](docs/screenshots/goals.png) |

| Split section | Home (mobile) |
| --- | --- |
| ![Landing jars section](docs/screenshots/split-calculator.png) | ![Home on mobile](docs/screenshots/home-mobile.png) |

## Data

The income, transactions and goals are SYNTHETIC demo data made with a seeded random generator. The budget maths, parser, goal pacing and exports are real and covered by tests. The statistics above come from the Federal Reserve and the book cited.

---

Built by **Payaswini N** ([GitHub](https://github.com/payaswini126) · [Portfolio](https://payaswini-portfolio-seven.vercel.app/)) as an educational clone. Credit for the original product goes to [ShiftOwl](http://shiftowl.site/).

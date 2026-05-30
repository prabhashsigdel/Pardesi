<div align="center">

  ![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white&style=flat-square)
  ![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white&style=flat-square)
  ![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white&style=flat-square)
  ![D3](https://img.shields.io/badge/D3-7-F9A03C?logo=d3.js&logoColor=white&style=flat-square)
  ![React Router](https://img.shields.io/badge/Router-7-CA4245?logo=reactrouter&logoColor=white&style=flat-square)
  ![LICENSE](https://img.shields.io/badge/License-MIT-22AA55?style=flat-square)
  ![Deploy](https://img.shields.io/badge/Deploy-Render-46E3B7?logo=render&logoColor=white&style=flat-square)

</div>

# Pardesi — Migrant Worker Safety & Truth Engine

> **Track 9: Migrant Workers & Remittance Economy** — DataForGood Nepal Hackathon 2026

Every year, **741,000 Nepalis** go abroad for work. **1,346 of them don't come home.** Most make decisions based entirely on what a broker tells them — with no way to verify anything.

Pardesi is a web tool that gives migrant workers the truth before they leave. Type in an agency name, a destination, and a promised wage — and we'll tell you if it checks out against government and international data.

---

## Pages

| Route | Page | What it does |
|-------|------|-------------|
| `/` | Landing page | Hero with stats, feature overview, world map preview |
| `/dashboard` | Dashboard | Key stats (agencies, deaths, route alerts), quick links to check flow |
| `/check` | Truth Check | 5-step wizard: agency → destination → job → wage → safety report |
| `/map` | Migration Map | Interactive choropleth world map with country metrics |
| `/insights` | Data Insights | Charts: top destinations, death risk, death causes, remittance costs, cost of living |

---

## Features

### 🔍 Truth Check (5-Step Wizard)

1. **Agency Check** — Type a Nepal manpower agency name. We fuzzy-match it against the DoFE registry using Levenshtein distance — catches typos like "Prakash Manpwer" → matches "Prakash Manpower". Flags agencies as active, blocked, suspended, deactivated, or blacklisted with full details (permit numbers, addresses, phone, email, website, blacklist source).
2. **Destination Check** — Pick from 9+ major destination countries. Each has a safety score (0–100) based on bilateral labor agreements, banking access, worker deaths, and flight risk metrics. Conflict zone overrides (Iran → 10, Iraq → 15, Syria → 5, etc.) warn about active war zones. Unknown countries can be entered manually with a warning.
3. **Job Type** — Select a job category (Construction, Driver, Electrician, Plumber, Security, Factory, Cook/Kitchen, Cleaner) to benchmark wages.
4. **Wage Reality** — Compare the broker's promised wage against ILO median wages + country average salary. Visual bar compares your promised wage vs the ILO benchmark. Flags wages >40% above market as classic fraud signals.
5. **Safety Report** — Combined weighted score (30% agency + 35% destination + 35% wage) with specific bullet-point reasons for the verdict. Includes death cause donut chart, alternative safer destinations, country-level cost of living index, and an overall risk ring.

### 🗺️ Migration Map

Interactive choropleth world map built with D3 + TopoJSON showing:
- Country shapes **filled by metric intensity** (deaths in red, approvals in blue, returnees in amber, safety score in green, cost of living in purple)
- **Color legend** with gradient bar showing min ↔ max for the selected metric
- **Country search** — type a name to find and highlight it on the map
- **Mobile-friendly** — tap any country to pin the tooltip (no more vanishing hovers)
- Pinned tooltips stay visible until dismissed, with a close button
- Nepal origin marker at geographic center

### 📊 Data Insights

D3-powered charts:
- **Top Destinations** — Worker approval volume per country (bar chart)
- **Death Risk** — Deaths per 1,000 workers (bar chart — highest risk countries)
- **Death Causes** — Aggregated donut + per-country breakdown
- **Remittance Cost** — Cheapest corridors to send money to Nepal
- **Yearly Trends** — 2022-23 vs 2023-24 approval comparisons (grouped bar chart)

---

## Tech Stack

| Layer | Tech |
|-------|------|
| Framework | React 19 + TypeScript |
| Routing | React Router 7 |
| Charts & Maps | D3.js v7, d3-geo, TopoJSON |
| Build | Vite 6 |
| Styling | CSS with custom variables (light/dark theme) |
| i18n | Custom React context — Nepali & English |
| Data parsing | SheetJS (xlsx) for CSV parsing |
| Deployment | Render (static site) |

---

## Data Sources

All data is from public Nepali government and international sources, stored as CSV/JSON in `src/data/`:

| Dataset | Source | File(s) |
|---------|--------|---------|
| Approved agencies | DoFE Nepal | `active.json`, `suspended.json`, `blocked_dadta.json`, `inactive.json` |
| Blacklisted agencies | Nepal FED | `blacklisted_agencies.csv` |
| Broker list | DoFE Nepal | `listofbroker.json` |
| Worker approvals by country | DoFE Nepal | `worker_approvals/country_approvals.csv` |
| Worker deaths | DoFE Nepal | `worker_deaths/` (by cause, destination, gender, annual) |
| Returnees | DoFE Nepal | `returnees/` (by country, by channel) |
| Remittance costs | World Bank | `remittance/remittance_costs_nepal_corridors.csv` |
| Cost of living index | Numbeo 2026 | `cost_of_living_index_2026.json` |
| Global labour metrics | ILO | `global_labour/global_labour_metrics.csv` |
| Agency fraud rankings | DoFE Nepal | `recruiter_fraud/agency_approvals.csv` |

---

## Getting Started

```bash
# Install dependencies
npm install

# Start dev server (local hot-reload at localhost:5173)
npm run dev

# Production build
npm run build

# Preview production build locally
npm run preview
```

### Deploy to Render

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy)

1. Fork or push this repo to GitHub
2. Go to [Render Dashboard](https://dashboard.render.com) → New → Static Site
3. Connect your repo
4. Build command: `npm install && npm run build`
5. Publish directory: `dist`
6. Add a `_redirects` file is already included in `public/` for SPA routing

---

## Theme & Language

- **Light mode** (default) — warm off-white background (#F5F4EF), white cards, dark text
- **Dark mode** — toggle with the moon/sun icon in the header, persists to localStorage
- **Nepali (नेपाली)** and **English** supported — toggle with language switcher in header

---

## Project Structure

```
src/
├── App.tsx                   # Router setup
├── App.css                   # Global theme CSS variables (light + dark)
├── main.tsx                  # Entry point
├── LandingPage.tsx/.css      # Landing page
├── DashboardLayout.tsx/.css  # Dashboard
├── CheckPage.tsx/.css        # Truth Check wizard
├── MapPage.tsx/.css          # Migration Map wrapper
├── WorldMapDashboard.tsx/.css# D3 choropleth map component
├── InsightsPage.tsx/.css     # Charts + data insights page
├── AppHeader.tsx/.css        # Navbar + mobile hamburger menu + theme/lang toggles
├── LangToggle.tsx            # Language switcher button
├── risk_analysis_engine.py     # Data pipeline: fuzzy-matching risk engines for brokers,
│   #                         destinations, wages & remittance (Colab export)
├── data/
│   ├── loadData.ts           # Data loading, parsing, fuzzy matching, scoring functions
│   ├── cost_of_living_index_2026.json  # Numbeo cost of living data
│   ├── listofbroker.json     # Broker names from DoFE
│   ├── *.csv / *.json        # Raw data files
│   ├── worker_deaths/        # Death datasets (by cause, destination, gender, annual)
│   ├── worker_approvals/     # Approval datasets (by country, province, channel)
│   ├── remittance/           # Remittance cost corridor data
│   ├── returnees/            # Returnee data (by country, by channel)
│   ├── recruiter_fraud/      # Agency approval rankings
│   └── global_labour/        # Global labour metrics
├── i18n/
│   ├── LanguageContext.tsx    # Language provider & hook
│   ├── ThemeContext.tsx       # Theme provider (light/dark) with localStorage
│   └── translations.ts       # 200+ EN + NP translations
└── public/
    └── _redirects            # SPA fallback for Render deployment
```

---

## The Problem This Solves

A village broker promises Ram (27, Sindhupalchok) a job in Iran for NPR 45,000/month. He borrows NPR 80,000 from relatives — 8× the legal recruitment cap — and signs paperwork he can't read.

The reality: the ILO median wage for his job in Iran is NPR 28,000. Iran has active conflict zones, no bilateral labor agreement, and banking sanctions that block remittances. The agency he used is on DoFE's blacklist.

Ram makes a blind choice because he has no way to verify anything.

**Pardesi beats the broker's information every time.**

---

## AI Tool Disclosure

This project was built with the assistance of AI tools:

- **[Codebuff](https://codebuff.com)** — AI coding assistant used for implementation, refactoring, and debugging throughout the project
- **[Claude](https://claude.ai) (Anthropic)** — Used for code review, planning, and architectural guidance
- **[ChatGPT / Gemini](https://gemini.google.com)** — Used for research, data analysis, and content drafting

All AI-generated code was reviewed, tested, and validated to ensure accuracy and project-specific correctness.

---

## Contributors

Built for **DataForGood Nepal Hackathon 2026** — Track 9: Migrant Workers & Remittance Economy

Team: [Your team name here]

<div align="center">

  ![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white&style=flat-square)
  ![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white&style=flat-square)
  ![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white&style=flat-square)
  ![D3](https://img.shields.io/badge/D3-7-F9A03C?logo=d3.js&logoColor=white&style=flat-square)
  ![React Router](https://img.shields.io/badge/Router-7-CA4245?logo=reactrouter&logoColor=white&style=flat-square)
  ![License](https://img.shields.io/badge/License-MIT-22AA55?style=flat-square)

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
| `/map` | Migration Map | Interactive world map with country metrics and worker flow data |
| `/insights` | Data Insights | Charts: top destinations, death risk, death causes, remittance costs, yearly trends |

---

## Features

### 🔍 Truth Check (5-Step Wizard)

1. **Agency Check** — Type a Nepal manpower agency name. We match it against the DoFE registry and flag it as active, blocked, suspended, deactivated, or blacklisted. Includes permit numbers, addresses, phone, and blacklist sources.
2. **Destination Check** — Pick from 9 major destination countries. Each has a safety score (0–100) based on bilateral labor agreements, banking access, and worker death data. Unknown countries can be entered manually with a warning.
3. **Job Type** — Select a job category (Construction, Domestic Work, Factory, Driving, Agriculture, Security, Hospitality).
4. **Wage Reality** — Compare the broker's promised wage against ILO median wages for that job. See exactly how much they're lying to you.
5. **Safety Report** — Full summary: agency status + destination safety + death cause breakdown + wage gap + overall risk verdict. Donut chart shows the risk breakdown.

### 🗺️ Migration Map

Interactive world map built with D3 + TopoJSON showing:
- Country shapes colored by metric intensity (deaths, approvals, returnees)
- Data dots with leader lines for key destination countries
- Metric selector dropdown + "All Metrics" mode
- Hover tooltip with per-country stats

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

---

## Data Sources

All data is from public Nepali government and international sources, stored as CSV/JSON in `src/data/`:

| Dataset | Source | File(s) |
|---------|--------|---------|
| Approved agencies | DoFE Nepal | `active.json`, `suspended.json`, `blocked_dadta.json`, `inactive.json` |
| Blacklisted agencies | DoFE Nepal | `blacklisted_agencies.csv` |
| Broker list | DoFE Nepal | `listofbroker.json` |
| Worker approvals by country | DoFE Nepal | `worker_approvals/country_approvals.csv` |
| Worker deaths | DoFE Nepal | `worker_deaths/` (by cause, destination, gender, annual) |
| Returnees | DoFE Nepal | `returnees/` (by country, by channel) |
| Remittance costs | World Bank | `remittance/remittance_costs_nepal_corridors.csv` |
| Agency approval rankings | DoFE Nepal | `recruiter_fraud/agency_approvals.csv` |
| Global labour metrics | ILO | `global_labour/global_labour_metrics.csv` |

---

## Getting Started

```bash
npm install
npm run dev        # Start dev server at localhost:5173
npm run build      # Production build
npm run preview    # Preview production build
```

---

## Theme

- **Light mode** (default) — warm off-white background, matching the landing page
- **Dark mode** — toggle with the moon/sun icon in the header
- Preference is saved to localStorage

## Language

- **Nepali** and **English** supported
- Toggle with the language switcher in the header
- Translations in `src/i18n/translations.ts`

---

## Project Structure

```
src/
├── App.tsx                   # Router setup
├── App.css                   # Global theme variables (light + dark)
├── main.tsx                  # Entry point
├── LandingPage.tsx/.css      # Landing page
├── DashboardLayout.tsx/.css  # Dashboard
├── CheckPage.tsx/.css        # Truth Check wizard
├── MapPage.tsx/.css          # Migration Map wrapper
├── WorldMapDashboard.tsx/.css# D3 world map component
├── InsightsPage.tsx/.css     # Charts page
├── AppHeader.tsx/.css        # Navbar + mobile hamburger menu
├── LangToggle.tsx            # Language switcher
├── data/
│   ├── loadData.ts           # Data loading, parsing, query functions
│   ├── *.json / *.csv        # Raw data files
│   └── worker_deaths/        # Death datasets
│   └── worker_approvals/     # Approval datasets
│   └── remittance/           # Remittance cost data
│   └── returnees/            # Returnee data
│   └── recruiter_fraud/      # Agency approval rankings
│   └── global_labour/        # Global labour metrics
└── i18n/
    ├── LanguageContext.tsx    # Language provider
    ├── ThemeContext.tsx       # Theme provider (light/dark)
    └── translations.ts       # EN + NP translations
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

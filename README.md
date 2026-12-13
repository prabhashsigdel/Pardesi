<div align="center">

  ![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white&style=flat-square)
  ![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white&style=flat-square)
  ![Python](https://img.shields.io/badge/Pipeline-Python-3776AB?logo=python&logoColor=white&style=flat-square)
  ![D3](https://img.shields.io/badge/D3-7-F9A03C?logo=d3.js&logoColor=white&style=flat-square)
  ![Deploy](https://img.shields.io/badge/Deploy-Render-46E3B7?logo=render&logoColor=white&style=flat-square)

</div>

# Pardesi: check before you go abroad for work

> **Track 9: Migrant Workers & Remittance Economy**, DataForGood Nepal Hackathon 2026, team PPK

In 2023/24 Nepal gave **460,102 new labour approvals** for work abroad (741,297 counting renewals), and
**1,346 deaths** of Nepali workers abroad were reported to the Foreign Employment Board. Most people decide on
the word of a broker, with no easy way to check the agency, the destination or the wage.

Pardesi lets a worker type in an agency, a destination and a promised wage, and see what official data says.

**Live:** https://pardesi.onrender.com

## What it does

| Route | Page | What it shows |
|---|---|---|
| `/check` | Truth Check | Agency, destination, job and wage in five steps, then a combined report |
| `/country/:iso3` | Country trends | New approvals 2008/09-2023/24 (men and women), reported deaths, returnees, armed conflict, permit restrictions |
| `/map` | Migration map | Countries coloured red / yellow / green by safety score; zoom, search, click a country for a details card; switch to workers sent, deaths, returnees or cost of living |
| `/insights` | Data insights | Top destinations, deaths per 1,000 workers, causes of death, remittance costs |
| `/dashboard` | Dashboard | Headline figures and resources |

**Agency check.** Search by name or licence number. The app shows the licence status from DoFE's own register
(for example "Licence blocked by DoFE. This agency may not send workers abroad"), then any dated official actions
(licence cancellations, fines, warnings) and news reports, each with its source. Agencies get a tier (high risk,
caution, be careful) from what an authority did and how long ago. The app never calls an agency a fraud; news
reports are marked as news, not findings.

**Destination check.** Score from reported deaths per 1,000 Nepali workers sent, capped where UCDP records a war
(1,000+ battle deaths in a year) or armed conflict (25+), or where Nepal restricts labour permits (Iraq).

**Wage check.** Compares the promised wage with the destination's legal minimum wage (only where it covers migrant
workers) and the ILO average pay for the job's occupation group. Below the minimum is flagged as illegal underpayment;
more than 1.5x the average as a likely lure.

Nepali and English, light and dark themes.

## The data pipeline

`pipeline/` is a Python pipeline that turns government reports into the app's data, with checks in between:

```
pipeline/raw/        reports and downloads, unchanged
  extract            tables out of the PDFs (sideways pages, split year blocks, wrapped names)
  clean              ISO3 country codes, one spelling per country, comparable "new approvals"
  validate           the run stops if anything looks wrong (provinces as countries, swapped
                     sexes, totals that do not add up, agency wording that judges)
src/data/pipeline/   JSON the app imports
```

```powershell
python -m venv .venv
.venv\Scripts\python -m pip install -r pipeline\requirements.txt
.venv\Scripts\python -m pipeline.run
.venv\Scripts\python -m pipeline.wages fetch; .venv\Scripts\python -m pipeline.wages build
.venv\Scripts\python -m pipeline.remittance build   # subset step needs the RPW xlsx, downloaded by hand
.venv\Scripts\python -m pytest pipeline\tests
```

See [`pipeline/README.md`](pipeline/README.md) for outputs and checks, and [`pipeline/SOURCES.md`](pipeline/SOURCES.md)
for every source, page number, known error in the reports, and decision.

## Sources

| Data | Source |
|---|---|
| Labour approvals by country, sex and channel | Ministry of Labour, Employment and Social Security: Labour Migration Reports 2020, 2022, 2024 and Status Report 2015/16-2016/17 |
| National approvals since 1994/95 | Labour Migration Report 2020 |
| Deaths by country and cause | Foreign Employment Board figures in the same reports |
| Returnees by country | Labour Migration Reports 2022 and 2024 |
| Agency register | DoFE public register (foreignjob.dofe.gov.np) |
| Agency actions | DoFE notices; Republica, The Himalayan Times, CESLAM reports (see SOURCES.md) |
| Armed conflict | UCDP Organized Violence Country-Year v26.1 (CC BY 4.0) |
| Labour permit restrictions | The Kathmandu Post reports of government decisions |
| Wages | ILOSTAT minimum wages and average earnings by occupation (CC BY 4.0); World Bank exchange rates (CC BY 4.0) |
| Remittance costs | The World Bank, Remittance Prices Worldwide, to 2025-Q1 |
| Cost of living | Numbeo.com (credited on the map) |

## Known limitations

- Per-country approvals stop at 2023/24; no published source for 2024/25 or 2025/26 has been found yet.
- 2008/09-2011/12 per-country approvals cover recruitment agencies only.
- Deaths are those reported to the Foreign Employment Board and undercount. Per-country deaths are missing for
  2017/18-2018/19 and cover only the top 10 countries from 2019/20.
- UCDP conflict data ends in 2025.
- ILO average pay in Gulf countries includes citizens' pay, so it is only used as an upper check. UAE has no minimum
  wage and its ILO earnings data is from 2009.
- India, Haiti and Niger have no labour permit records (no permit is needed for India), so they show "not enough data".
- Deaths by cause per destination are still the hackathon's 2021/22 table.
- Cost of living is still the hackathon's Numbeo table; Numbeo allows non-commercial use with credit, but bulk
  republishing needs their consent.

## Development

```powershell
npm install
npm run dev
npm run build
```

Render deploys `main` as a static site (`render.yaml`); the built data files are committed, so Render does not run
Python.

## Team

Built by team PPK for DataForGood Nepal Hackathon 2026.

- [Kismat Adhikari](https://github.com/Kismat-Adhikari06): app development (hackathon version)
- [prabhashsigdel](https://github.com/prabhashsigdel): data extraction and cleaning; the data pipeline and the
  rework in this repository

## AI tool disclosure

- Codebuff: implementation, refactoring and debugging during the hackathon
- Claude (Anthropic): code review and planning during the hackathon; Claude Code for the data pipeline, agency and
  conflict data, and app fixes after it
- ChatGPT / Gemini: research and drafting during the hackathon

AI-written code was reviewed. The pipeline is covered by tests and its own data checks; app changes were checked
in the browser (the app has no automated tests yet).

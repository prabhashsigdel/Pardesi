# Pardesi data pipeline

Turns official government reports into the data files the app uses.

```
pipeline/raw/        original reports (never edited)        see SOURCES.md
   │  extract        pull tables out of the PDFs
   ▼
pipeline/interim/    raw and cleaned tables (not committed, rebuilt each run)
   │  clean          ISO3 country codes, merged spellings, comparable figures
   │  validate       checks; the run stops here if anything looks wrong
   ▼
src/data/pipeline/   JSON the app imports (committed, never edit by hand)
```

## Run it

```powershell
python -m venv .venv
.venv\Scripts\python -m pip install -r pipeline\requirements.txt
.venv\Scripts\python -m pipeline.run
.venv\Scripts\python -m pytest pipeline\tests
```

## What it produces

| File | Contents |
|---|---|
| `countries.json` | 164 places with ISO3 code, name, kind |
| `country_series.json` | per place: new approvals 2008/09-2023/24, reported deaths, returnees 2020/21-2023/24 |
| `national.json` | new approvals 1994/95-2023/24, deaths by cause 2008/09-2023/24 |
| `metadata.json` | build date, source list, caveats the app must show |
| `agencies.json` | every agency in DoFE's register with licence status, plus dated official actions and news reports, each with its source and a risk tier |

## Checks (validate step)

- No Nepal province or "district" row is ever treated as a destination
- Women + men = total on every row (known typos in the reports are listed in `reference/known_source_errors.csv`)
- Men outnumber women each year (catches swapped columns)
- Channels add up to the tables' own printed totals
- Per-country new approvals add up to the national series within 0.5% (2012/13-2018/19)
- Every year 2008/09-2023/24 is present
- Country deaths never exceed the national total
- Every row from a DoFE notice matches the register by licence number
- Agency event wording never uses fraud/scam/blacklist-type words

## Refreshing the agency register

```powershell
.venv\Scripts\python -m pipeline.fetch.agency_registry
.venv\Scripts\python -m pipeline.run
```

To add an official action or news report: add the source to `reference/agency_action_sources.csv` and one row per
agency to `reference/agency_actions_manual.csv` (with the licence number if the source gives it). Describe what the
authority did or what was reported, never a judgement. See `SOURCES.md` for the tier rules.

## Adding a new report

1. Save it in `raw/` and add a row to `SOURCES.md`.
2. Add a table spec to the matching file in `extract/` (pages, years, column order, orientation).
3. Run the pipeline. If it stops on an unknown country spelling, add it to `reference/country_aliases.csv`.

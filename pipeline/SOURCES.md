# Raw data sources

Every file in `pipeline/raw/` is listed here with where it came from and when it was fetched.
Raw files are never edited. All fixes happen in the pipeline code.

Types:
- **fetched**: downloaded from the listed URL
- **snapshot**: kept from the hackathon repo because the original source is no longer public

## Files

| File | Type | Source | Fetched | Size |
|---|---|---|---|---|
| `raw/moless/labour_migration_status_report_2014_15.pdf` | fetched | MoLE, Labour Migration for Employment: A Status Report for Nepal 2014/2015 ([Asia Foundation copy](https://asiafoundation.org/wp-content/uploads/2016/09/Labor-Migration-for-Employment-A-Status-Report-for-Nepal-2014-2015.pdf)) | 2026-12-12 | 1.6 MB |
| `raw/moless/labour_migration_status_report_2015_16_2016_17.pdf` | fetched | MoLE, Status Report 2015/16-2016/17 ([Asia Foundation copy](https://asiafoundation.org/wp-content/uploads/2018/05/Nepal-Labor-Migration-status-report-2015-16-to-2016-17.pdf)) | 2026-12-12 | 4.0 MB |
| `raw/moless/labour_migration_report_2020.pdf` | fetched | MoLESS, Nepal Labour Migration Report 2020 ([developmentaid.org copy](https://www.developmentaid.org/api/frontend/cms/file/2020/12/Migration-Report-2020-English.pdf)) | 2026-12-12 | 4.4 MB |
| `raw/moless/labour_migration_report_2022.pdf` | fetched | MoLESS, Nepal Labour Migration Report 2022 ([feb.gov.np](https://feb.gov.np/multimedia_upload/6820522a9659d_labour%20migration%20report%202022.pdf)) | 2026-12-12 | 7.4 MB |
| `raw/moless/labour_migration_report_2024.pdf` | fetched | MoLESS, Nepal Labour Migration Report 2024 ([CESLAM copy](https://ceslam.org/wp-content/uploads/2025/12/Nepal-Labour-Migration-Report-2024.pdf)) | 2026-12-12 | 19.3 MB |
| `raw/dofe/annual_report_2082_83.pdf` | fetched | DoFE FY 2082/83 progress report ([page](https://dofe.gov.np/content/290/come-b-2082-83-annual-report/), [file](https://giwmscdnone.gov.np/media/pdf_upload/Barsik%20pratibedan%202082_83_mrafljp.pdf)) | 2026-12-12 | 2.1 MB |
| `raw/feb/feb_annual_report.pdf` | fetched | Foreign Employment Board annual progress report FY 2081/82 ([feb.gov.np](https://feb.gov.np/extra_upload/691039847a091_annual%20report_feb.pdf)) | 2026-12-12 | 19.7 MB |

## What each file gives us

### Labour approvals by country, per year

| Fiscal year | Source | Where | Notes |
|---|---|---|---|
| 2008/09 - 2016/17 | Status report 2015/16-2016/17 | Dataset 5 (p92), via agency, by sex | Text PDF but messy: thousands written with spaces ("29 179"), cells run together. Needs position-based extraction |
| 2012/13 - 2016/17 | Status report 2015/16-2016/17 | Dataset 6 (p94), individual applicants, by sex | Cleaner layout |
| 2008/09 - 2014/15 | Status report 2014/15 | Dataset 8 (p103) | Overlaps, use to cross-check |
| 2017/18 | Report 2020 | Annex B Table IX (p144-147), by channel and sex | Extracted. Total without re-entry 354,082 vs 354,098 in the report text |
| 2018/19 | Report 2020 | Annex B Table X (p148-151) | Extracted. **Title wrongly says 2017/18.** Totals (236,211 without renewals) match the 236,208 the report text gives for 2018/19 |
| 2019/20, 2020/21, 2021/22 | Report 2022 | Annex 9, 10, 11 (p211-226), by channel and sex | |
| 2022/23, 2023/24 | Report 2024 | Annex 3, 4 (p117-124), by channel and sex | Likely the hackathon's source |
| 2024/25, 2025/26 | none yet | | **Gap.** DoFE reports only give national totals |

Extraction status (2026-12-12):
- 2008/09 to 2016/17: `pipeline/extract/approvals_by_year.py` (Datasets 5 and 6). Every year matches the printed totals and every row has male + female = total. Agency + individual sums match the 2020 report's national totals exactly for 2012/13 and 2014/15, and within 0.4% for the other years.
- 2017/18 to 2023/24: `pipeline/extract/approvals.py`. Every channel total matches the printed totals.
- **Coverage limit:** individual applicants by country only exist from 2012/13. For 2008/09 to 2011/12, per-country numbers are agency only (about 70-75% of the national total). The app must label those years.
- Dataset 5 pages need `reverse_words_and_lines` (letters reversed, word order kept); the 2022 report needs `reverse_whole`.

Known typos in the source reports (kept as printed, flagged by validation):
- Report 2024 Annex 3, Morocco renewal 2022/23: 3 women + 8 men printed as 10
- Report 2020 Table X, Qatar agency 2018/19: 3,543 + 65,413 printed as 68,955

### National totals, long series

- Report 2020 p24, Table 1: new labour approvals (no renewals) per year, 1994/95 to 2018/19. Extracted by `pipeline/extract/national_totals.py`. Values are listed after all year labels, so they are matched from the end. Checked against status report 2014/15 Table 19: the yearly growth rates for 2009/10 to 2013/14 match exactly (e.g. +33.70%), 2014/15 is -3.95% vs -3.8% printed.

### Deaths

Extracted by `pipeline/extract/deaths.py`. All figures are deaths **reported to the Foreign Employment Board**. They undercount: status report 2015/16-2016/17 Table 12 shows the Department of Consular Services recorded more (Kuwait 331 vs 186, Bahrain 111 vs 77, UAE 317 vs 274, Oman 74 vs 47). Recording started partway through 2008/09, so that year (90) is low. The app must say "reported deaths".

| Years | Source | Where | Status |
|---|---|---|---|
| 2008/09 - 2016/17, every country | Status report 2015/16-2016/17 | Dataset 7 (p99) | Extracted. Rows match their Total cells; yearly sums match Table 11 |
| 2017/18, 2018/19 by country | Report 2020 | Table 17 (p103) | **Not used.** Both years combined, and the last two columns are identical in every row (printing error) |
| 2019/20 - 2021/22, top 10 countries, by sex | Report 2022 | Table 4.2 (p134) | Extracted. Qatar 2019/20 women cell blank, filled as total - men = 2 |
| 2022/23, 2023/24, top 10 countries, by sex | Report 2024 | Table 4.2 (p80) | Extracted. Its "Total" row is the top-10 sum, not the national total |
| 2008/09 - 2023/24 national, by cause | Report 2024 | Table 4.1 (p80) | Extracted. Matches Dataset 7 yearly sums for 2008/09-2016/17. 2023/24 = 1,346 |
| 2008/09 - 2021/22 national, by sex | Report 2022 | Table 4.1 (p133) | Not extracted yet (cross-check only) |
| 2024/25 (probably) | FEB annual report | | Not checked yet (Preeti font) |

The side-by-side tables list countries in a different order per year. Each year block is read separately. The hackathon CSV read across rows, which put Japan's 2023/24 deaths (17) under Romania.

Gaps: per-country deaths for 2017/18 and 2018/19. From 2019/20 only the top 10 countries (94-97% of all deaths).

### Returnees

Extracted by `pipeline/extract/returnees.py`, 2020/21 to 2023/24 by sex and country.
- Report 2022 Annex 16 (p239-243, sideways): 2020/21, 2021/22. Cambodia is listed twice as two separate rows.
- Report 2024 Annex 12 (p141-144): 2022/23, 2023/24. Matches its printed Total row (2023/24: 487,361 men, 51,244 women).
- Both print Men, Women, Total. The hackathon CSV had male and female swapped.
- Each country's two years are checked against the table's own Total block. Province rows (Bagmati etc.) are still in the raw output; the clean step drops them.

### Other useful tables
- Approvals by district and province: all reports
- Complaints, Foreign Employment Tribunal cases: status reports (Tables 7, 8 / 5, 6, 7)
- Agencies (number deploying per country): report 2022 Table 3.9, status report Table 17
- Remittance transfer costs: report 2020 Table 19, report 2022 Tables 4.10, 4.11
- Countries permitted for foreign employment: status report 2014/15 Annex II
- National totals by channel and sex 2025/26, complaints, agency actions: DoFE 2082/83 report

## Format problems to handle

- `annual_report_2082_83.pdf`: scanned images, rotated pages, Nepali numerals. Needs OCR or typing in.
- `feb_annual_report.pdf`: text is in the old Preeti font (looks like `g]kfn ;/sf/` for "नेपाल सरकार"). Needs Preeti-to-Unicode conversion before parsing.
- Report 2020, 2018/19 district tables: Men and Women columns look swapped in the original.

## Still to fetch

- Labour approvals by country for 2024/25, 2025/26. Searched 2026-12-12: no official country table online yet.
  News reports quote DoFE's 2081/82 (2024/25) national total of 839,266 permits including renewals
  ([Khabarhub](https://english.khabarhub.com/2025/18/486235/)); not used, because it is a different measure
  from "new approvals" and has no country split. The scanned DoFE report 2082/83 needs OCR.
- World Bank Remittance Prices Worldwide, ILOSTAT, conflict data
- More agency actions: older DoFE notices (the 2083-04-19 notice is scanned and needs OCR), tribunal verdicts, more news reports

## Recruitment agencies

### Register (official status)
- `raw/dofe/agency_registry_<date>.json`: DoFE's public register of licensed agencies, fetched by
  `python -m pipeline.fetch.agency_registry` from the same endpoint the search page at
  https://foreignjob.dofe.gov.np/Home/RecruitmentAgency uses (one request; the site has no robots.txt).
  1,783 agencies on 2026-12-12: 1,122 Active, 583 Blocked, 47 Deactivated (renewal expired), 30 Inactive, 1 Suspended.
- The licence serial (the number before the first "/") is unique, so it is the key for matching.
- "Blocked": in July 2024 DoFE blocked 584 previously registered agencies from sending workers
  ([Republica, 2024-07-11](https://myrepublica.nagariknetwork.com/news/dofe-halts-584-manpower-companies-for-false-promises-to-youth)).
  The app says only what the register says: the licence is blocked and the agency may not send workers.
- The hackathon's `blacklisted_agencies.csv` (removed from `src/data` on 2026-12-12; still in git history) (580 names marked "BLACKLISTED", source "DOFE Nepal / sajhajobs.com")
  is not used: 486 of its names are simply "Blocked" in the register, 92 match no register entry and one is Active.
  Calling them a blacklist overstated what DoFE published.

### Official actions and news (`reference/agency_action_sources.csv`, `reference/agency_actions_manual.csv`)
| Source | Date | What | How it is read |
|---|---|---|---|
| DoFE notice 2083-03-26 BS ([link](https://dofe.gov.np/content/271/notice-of-action/), `raw/dofe/notices/notice_2083_03_26_action.pdf`) | 2026-07-10 | 156 agencies warned (flew workers out via India without approval), 433 warned (did not send flight records; heading says 434, table lists 433), 8 fined Rs 50,000 (second offence) | parts 1-2 by `extract/agency_notices.py`; the 8 fines transcribed, test checks each licence number is in the PDF |
| Republica | 2023-08-10 | Licences of Deluxe HR Solution and D. Square Group Manpower revoked for not compensating 17 workers | manual |
| Republica via CESLAM | 2014-02-17 | Licences of 8 agencies scrapped for breaching the Act | manual |
| Republica | 2021-02-26 | Operator of Bheri Overseas Manpower arrested; DoFE said ~150 refund complaints | manual, "possible" match only |
| The Himalayan Times | 2016-06-18 | 23 agencies named as having complaints lodged at DoFE | manual, news tier (complaints are not findings) |

Not included, on purpose:
- The 2026 Malaysia dispute (DoFE arrest warrants for operators of the 25 agencies Malaysia selected). It is an
  open political dispute between two governments about the selection itself, not a finding that those agencies harmed workers.
- `raw/dofe/notices/notice_2083_04_19_action_scanned.pdf` (2026-08-04): scanned, needs OCR first.

### Matching and tiers (`clean/agencies.py`)
- Match by licence number; else exact name if only one register entry has it and its licence was issued before
  the event (a 2014 company can share a name with a later, unrelated one); else a reviewed entry in
  `reference/agency_name_matches.csv` ("spelling_variant" or "possible"). Fuzzy matching is never automatic.
- Severity: licence cancelled = serious; fine or operator arrested = moderate; official warning = minor; news = news.
- Tier per event: serious in the last 5 years = high, older = caution; moderate recent = caution, older = note;
  minor and news = note ("be careful"). A "possible" name match is never more than note.
- Agency tier = worst event tier, and "high" if the register says Blocked or Suspended.
- Wording check in `validate.py`: our event text may not contain fraud/scam/cheat/blacklist/criminal words.
  News links in the app show outlet and date, not the outlet's headline.

## Conflict and destination restrictions

### UCDP (armed conflict)
- `raw/ucdp/organizedviolencecy-261-csv.zip`: UCDP Organized Violence Country-Year dataset v26.1, 1989-2025,
  https://ucdp.uu.se/downloads/ (CC BY 4.0; cite "Uppsala Conflict Data Program, v26.1"). Fetched 2026-12-12.
- `extract/ucdp.py` keeps best estimates of state-based, non-state and one-sided deaths per country-year.
  UCDP names are mapped to ISO3 through `reference/countries.csv` and `reference/ucdp_country_names.csv`;
  Czechoslovakia, the GDR and South Yemen (no rows after 1992) and Nepal itself are dropped.
- Levels (`clean/conflict.py`), UCDP's own thresholds on the latest year: war = 1,000+ state-based deaths,
  armed conflict = 25-999, organised violence = under 25 state-based but 1,000+ in total.
- UCDP counts deaths in Gaza and the West Bank under Israel; the app says so.
- Limit: UCDP data ends in 2025. Events in 2026 (for example the strikes on Iran in March 2026) are not in it.

### Nepal government restrictions (`reference/destination_restrictions.csv`)
Only restrictions in force are listed, each with a source and the date it was last checked.
- Iraq: new workers cannot get labour permits; since a cabinet decision on 2025-12-26 only Nepalis already working
  there with an Iraqi residency card can
  ([Kathmandu Post, 2025-12-26](https://kathmandupost.com/nepali-diaspora/2025/12/26/government-to-issue-labour-permits-to-nepalis-working-in-iraq)).
- Not listed because it has ended: labour permits for 12 Gulf and Middle East countries were suspended on 2026-03-01
  and reopened on 2026-04-20
  ([Kathmandu Post, 2026-04-20](https://kathmandupost.com/national/2026/04/20/labour-permits-reopened-for-12-countries-including-gulf-states)).

### Destination score caps (app)
Death-rate score, capped at 5 for war, 25 for armed conflict, 35 for organised violence and 10 where Nepal restricts
labour permits. The old hard-coded overrides ("MoFA travel advisory in effect" for Iran, Iraq, Syria, Afghanistan,
Libya, Yemen) had no source and are removed.

## Wage benchmarks (fetched 2026-12-12, `python -m pipeline.wages fetch`)

- ILOSTAT `EAR_EMTA_SEX_OCU_CUR_NB_A`: average monthly earnings by occupation (ISCO-08 major groups 5, 7, 8, 9), USD. CC BY 4.0. In Gulf countries this includes citizens' pay, so it is only an upper sanity check. UAE data is from 2009.
- ILOSTAT `EAR_INEE_NOC_NB_A`: monthly minimum wage, local currency. Which minimums cover migrant workers is set by hand in `reference/minimum_wage_scope.csv` (Saudi, Bahrain and Oman: citizens only; Maldives: not confirmed).
- World Bank WDI `PA.NUS.FCRF`: official exchange rates (LCU per USD), latest year. CC BY 4.0.
- Raw files: `raw/ilo/`, `raw/worldbank/`. Output: `src/data/pipeline/wages.json`.

## Remittance costs (downloaded 2026-12-12)

- World Bank Remittance Prices Worldwide, `rpw_dataset_2011_2025_q1.xlsx`, from remittanceprices.worldbank.org/data-download. The site blocks scripted downloads, so it is fetched by hand and not committed (~50 MB, gitignored).
- `python -m pipeline.remittance subset` keeps the rows with destination Nepal, unchanged, in `raw/worldbank/rpw_to_nepal.csv` (committed). `build` writes `src/data/pipeline/remittance.json`: latest quarter per corridor, average and cheapest provider, last 8 quarters.
- Reuse allowed with attribution: "The World Bank, Remittance Prices Worldwide".

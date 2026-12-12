"""Run the whole pipeline: `python -m pipeline.run` from the project root.

1. extract  pull tables out of the raw reports
2. clean    standard country codes, comparable figures
3. validate stop here if any check fails, so bad data never reaches the app
4. build    write JSON for the app into src/data/pipeline/
"""

import sys

import pandas as pd

from pipeline import build, validate
from pipeline.clean import agencies as agency_clean
from pipeline.clean import tables as clean
from pipeline.clean.countries import load_reference
from pipeline.extract import agency_notices, approvals, approvals_by_year, deaths, national_totals, returnees, ucdp
from pipeline.paths import INTERIM_DIR, PIPELINE_DIR


def save(df: pd.DataFrame, name: str, step: str, what: str) -> None:
    """Save one table to the interim folder and report what was written."""
    out = INTERIM_DIR / name
    df.to_csv(out, index=False)
    years = sorted(df.fiscal_year.unique())
    print(f"{step}: {len(df)} {what} rows, {years[0]} to {years[-1]} -> {out.relative_to(PIPELINE_DIR.parent)}")


def extract_and_clean() -> dict[str, pd.DataFrame]:
    t = {
        "approvals_raw": pd.concat([approvals_by_year.extract_all(), approvals.extract_all()], ignore_index=True),
        "national_approvals": national_totals.extract_all(),
        "deaths_raw": deaths.extract_by_country(),
        "deaths_national": deaths.extract_national(),
        "returnees_raw": returnees.extract_all(),
        "ucdp": ucdp.extract(),
    }
    t["approvals"] = clean.clean_approvals(t["approvals_raw"])
    t["new_approvals"] = clean.new_approvals_by_country(t["approvals"])
    t["deaths"] = clean.clean_deaths(t["deaths_raw"])
    t["returnees"] = clean.clean_returnees(t["returnees_raw"])
    t["agency_register"], t["agency_events"], t["agency_register_date"] =         agency_clean.clean_agencies(agency_notices.extract_all())
    return t


def save_interim(t: dict[str, pd.DataFrame]) -> None:
    INTERIM_DIR.mkdir(exist_ok=True)
    save(t["approvals_raw"], "approvals_by_country_raw.csv", "extract", "approvals by country")
    save(t["national_approvals"], "national_approvals.csv", "extract", "national approvals")
    save(t["deaths_raw"], "deaths_by_country_raw.csv", "extract", "deaths by country")
    save(t["deaths_national"], "deaths_national_by_cause.csv", "extract", "national deaths by cause")
    save(t["returnees_raw"], "returnees_by_country_raw.csv", "extract", "returnees by country")
    t["ucdp"].to_csv(INTERIM_DIR / "ucdp_country_year.csv", index=False)
    print(f"extract: {len(t['ucdp'])} UCDP country-years, {t['ucdp'].year.min()} to {t['ucdp'].year.max()}")
    save(t["approvals"], "approvals_by_country.csv", "clean", "approvals by country and channel")
    save(t["new_approvals"], "new_approvals_by_country.csv", "clean", "new approvals by country")
    save(t["deaths"], "deaths_by_country.csv", "clean", "deaths by country")
    save(t["returnees"], "returnees_by_country.csv", "clean", "returnees by country")
    events = t["agency_events"]
    events.to_csv(INTERIM_DIR / "agency_events.csv", index=False)
    matched = events.serial.notna().sum()
    print(f"clean: {len(events)} agency events, {matched} matched to {events.serial.nunique()} registered agencies "
          f"(register of {len(t['agency_register'])} from {t['agency_register_date']})")


def main() -> None:
    t = extract_and_clean()
    save_interim(t)

    problems = validate.run_checks(t)
    if problems:
        print(f"validate: {len(problems)} problem(s), app data NOT written:")
        print("\n".join(f"  - {p}" for p in problems))
        sys.exit(1)
    print("validate: all checks passed")

    countries, _ = load_reference()
    agencies = build.build_agencies(t["agency_register"], t["agency_events"], t["agency_register_date"])
    written = build.build_all(t, countries, agencies)
    print(f"build: wrote {', '.join(written)} -> {build.OUT_DIR.relative_to(PIPELINE_DIR.parent)}")


if __name__ == "__main__":
    main()

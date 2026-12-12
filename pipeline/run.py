"""Run the pipeline: `python -m pipeline.run` from the project root.

Steps so far: extract (raw tables out of the reports) and clean (standard
country codes, comparable figures). Validate and build come next.
"""

import pandas as pd

from pipeline.clean import tables
from pipeline.extract import approvals, approvals_by_year, deaths, national_totals, returnees
from pipeline.paths import INTERIM_DIR, PIPELINE_DIR


def write(df: pd.DataFrame, name: str, step: str, what: str) -> None:
    """Save one table to the interim folder and report what was written."""
    out = INTERIM_DIR / name
    df.to_csv(out, index=False)
    years = sorted(df.fiscal_year.unique())
    print(f"{step}: {len(df)} {what} rows, {years[0]} to {years[-1]} -> {out.relative_to(PIPELINE_DIR.parent)}")


def main() -> None:
    INTERIM_DIR.mkdir(exist_ok=True)

    approvals_raw = pd.concat([approvals_by_year.extract_all(), approvals.extract_all()], ignore_index=True)
    deaths_raw = deaths.extract_by_country()
    returnees_raw = returnees.extract_all()
    write(approvals_raw, "approvals_by_country_raw.csv", "extract", "approvals by country")
    write(national_totals.extract_all(), "national_approvals.csv", "extract", "national approvals")
    write(deaths_raw, "deaths_by_country_raw.csv", "extract", "deaths by country")
    write(deaths.extract_national(), "deaths_national_by_cause.csv", "extract", "national deaths by cause")
    write(returnees_raw, "returnees_by_country_raw.csv", "extract", "returnees by country")

    approvals_clean = tables.clean_approvals(approvals_raw)
    write(approvals_clean, "approvals_by_country.csv", "clean", "approvals by country and channel")
    write(tables.new_approvals_by_country(approvals_clean), "new_approvals_by_country.csv", "clean",
          "new approvals by country")
    write(tables.clean_deaths(deaths_raw), "deaths_by_country.csv", "clean", "deaths by country")
    write(tables.clean_returnees(returnees_raw), "returnees_by_country.csv", "clean", "returnees by country")


if __name__ == "__main__":
    main()

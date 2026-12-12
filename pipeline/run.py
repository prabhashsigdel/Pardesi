"""Run the pipeline: `python -m pipeline.run` from the project root.

Steps so far: extract. Clean, validate and build come next.
"""

import pandas as pd

from pipeline.extract import approvals, approvals_by_year, deaths, national_totals
from pipeline.paths import INTERIM_DIR, PIPELINE_DIR


def write(df: pd.DataFrame, name: str, what: str) -> None:
    """Save one extracted table to the interim folder and report what was written."""
    out = INTERIM_DIR / name
    df.to_csv(out, index=False)
    years = sorted(df.fiscal_year.unique())
    print(f"extract: {len(df)} {what} rows, {years[0]} to {years[-1]} -> {out.relative_to(PIPELINE_DIR.parent)}")


def main() -> None:
    INTERIM_DIR.mkdir(exist_ok=True)
    by_country = pd.concat([approvals_by_year.extract_all(), approvals.extract_all()], ignore_index=True)
    write(by_country, "approvals_by_country_raw.csv", "approvals by country")
    write(national_totals.extract_all(), "national_approvals_raw.csv", "national approvals")
    write(deaths.extract_by_country(), "deaths_by_country_raw.csv", "deaths by country")
    write(deaths.extract_national(), "deaths_national_by_cause_raw.csv", "national deaths by cause")


if __name__ == "__main__":
    main()

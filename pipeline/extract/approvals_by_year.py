"""Extract the multi-year country tables from the older status reports.

These tables have one row per country and, for each fiscal year, male,
female and total columns. Output uses the same schema as approvals.py so
both can be combined: one row per (fiscal year, country, channel).
"""

from dataclasses import dataclass

import pandas as pd

from pipeline.extract.pdf_tables import (
    looks_like_count,
    merge_wrapped_names,
    parse_count,
    read_rotated_table_rows,
    reverse_words_and_lines,
)
from pipeline.paths import RAW_DIR

LABEL_WORDS = {"male", "female", "total", "country/", "territory", "country/territory", "s.n."}
SEX_ORDER = ("male", "female", "total")


@dataclass(frozen=True)
class YearTable:
    """A countries-by-years table and how to read it."""

    source: str
    pdf: str
    pages: list[int]
    years: list[str]
    channel: str
    label_columns: int  # columns before the numbers: country, or S.N. + country


STATUS_2017 = "moless/labour_migration_status_report_2015_16_2016_17.pdf"
YEARS_2008_2017 = ["2008/09", "2009/10", "2010/11", "2011/12", "2012/13",
                   "2013/14", "2014/15", "2015/16", "2016/17"]

SOURCES = [
    YearTable("status_report_2015_16_2016_17 dataset 5", STATUS_2017, [92, 93],
              YEARS_2008_2017, channel="agency", label_columns=1),
    # Individual applicants (new, renewal and regularisation combined) by country.
    # Only starts in 2012/13; earlier years have no per-country individual data.
    YearTable("status_report_2015_16_2016_17 dataset 6", STATUS_2017, [94, 95, 96, 97, 98],
              YEARS_2008_2017[4:], channel="individual_all", label_columns=2),
]


def is_label_row(row: list[str]) -> bool:
    """Header rows hold year or sex labels and no counts."""
    words = {w.lower() for cell in row for w in cell.split()}
    has_years = any("/" in cell and cell.replace("/", "").isdigit() for cell in row)
    return (bool(words & LABEL_WORDS) or has_years) and not any(looks_like_count(c) for c in row[2:])


def row_to_records(table: YearTable, row: list[str]) -> list[dict]:
    country = row[table.label_columns - 1]
    numbers = row[table.label_columns:]
    records = []
    for i, year in enumerate(table.years):
        counts = dict(zip(SEX_ORDER, (parse_count(c) for c in numbers[3 * i : 3 * i + 3])))
        records.append({"source": table.source, "fiscal_year": year, "country_raw": country,
                        "channel": table.channel, **counts})
    return records


def rows_to_records(table: YearTable, rows: list[list[str]]) -> list[dict]:
    expected = table.label_columns + 3 * len(table.years)
    records = []
    for row in rows:
        if is_label_row(row):
            continue
        if len(row) != expected:
            raise ValueError(f"{table.source}: expected {expected} cells, got {len(row)}: {row}")
        records.extend(row_to_records(table, row))
    return records


def extract_table(table: YearTable) -> pd.DataFrame:
    rows = read_rotated_table_rows(RAW_DIR / table.pdf, table.pages, fix_cell=reverse_words_and_lines)
    if table.label_columns == 1:
        rows = merge_wrapped_names(rows)
    df = pd.DataFrame(rows_to_records(table, rows))
    return df[["source", "fiscal_year", "country_raw", "channel", "female", "male", "total"]]


def extract_all() -> pd.DataFrame:
    return pd.concat([extract_table(t) for t in SOURCES], ignore_index=True)

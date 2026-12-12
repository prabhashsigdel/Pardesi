"""Extract migrant worker deaths: by destination country, and national by cause.

These are deaths reported to the Foreign Employment Board. They undercount
(the Department of Consular Services records more for some countries), so
the app must call them "reported deaths".

Outputs:
- by country: one row per (fiscal year, country) with deaths, plus female and
  male where the table splits by sex. Country names stay raw.
- national: one row per (fiscal year, cause) for every country combined.
"""

from dataclasses import dataclass

import pandas as pd

from pipeline.extract.pdf_tables import merge_wrapped_names, parse_count, read_table_rows, read_table_rows_single
from pipeline.paths import RAW_DIR

STATUS_2017 = "moless/labour_migration_status_report_2015_16_2016_17.pdf"
REPORT_2022 = "moless/labour_migration_report_2022.pdf"
REPORT_2024 = "moless/labour_migration_report_2024.pdf"


@dataclass(frozen=True)
class YearColumnsTable:
    """Countries down the side, one column per year, then a Total column."""

    source: str
    pdf: str
    page: int
    years: list[str]


@dataclass(frozen=True)
class SideBySideTable:
    """One block per year side by side: country, then three sex columns.

    Each block lists countries in its own order, so blocks must be read
    separately (reading across a row mixes countries, which is the bug in
    the hackathon CSV).
    """

    source: str
    pdf: str
    page: int
    table_index: int
    years: list[str]
    sex_order: tuple[str, str, str]


YEAR_COLUMNS = [
    YearColumnsTable("status_report_2015_16_2016_17 dataset 7", STATUS_2017, 99,
                     ["2008/09", "2009/10", "2010/11", "2011/12", "2012/13",
                      "2013/14", "2014/15", "2015/16", "2016/17"]),
]

SIDE_BY_SIDE = [
    SideBySideTable("labour_migration_report_2022 table 4.2", REPORT_2022, 134, 0,
                    ["2019/20", "2020/21", "2021/22"], ("male", "female", "total")),
    SideBySideTable("labour_migration_report_2024 table 4.2", REPORT_2024, 80, 1,
                    ["2022/23", "2023/24"], ("female", "male", "total")),
]

NATIONAL_BY_CAUSE = ("labour_migration_report_2024 table 4.1", REPORT_2024, 80, 0)


def year_columns_records(table: YearColumnsTable, rows: list[list[str | None]]) -> list[dict]:
    """Records from a countries-by-years table, checking each row against its Total cell."""
    expected = 1 + len(table.years) + 1
    records = []
    for row in merge_wrapped_names(rows):
        if row[0].lower() in ("country", "total"):
            continue
        if len(row) != expected:
            raise ValueError(f"{table.source}: expected {expected} cells, got {len(row)}: {row}")
        counts = [parse_count(c) for c in row[1:-1]]
        if sum(counts) != parse_count(row[-1]):
            raise ValueError(f"{table.source}: {row[0]} years add to {sum(counts)}, total says {row[-1]}")
        records.extend(
            {"source": table.source, "fiscal_year": year, "country_raw": row[0],
             "female": None, "male": None, "deaths": n}
            for year, n in zip(table.years, counts)
        )
    return records


def side_by_side_records(table: SideBySideTable, rows: list[list[str | None]]) -> list[dict]:
    """Records from year blocks placed side by side, one block at a time."""
    records = []
    for i, year in enumerate(table.years):
        block = [r[4 * i : 4 * i + 4] for r in rows]
        for name, *cells in merge_wrapped_names(block):
            if not name or name.lower() in ("country", "total"):
                continue
            counts = dict(zip(table.sex_order, cells))
            male, female, total = (counts["male"], counts["female"], parse_count(counts["total"]))
            male_n = parse_count(male)
            # A blank sex cell is filled from the total (2022 Table 4.2, Qatar 2019/20).
            female_n = total - male_n if not (female or "").strip() else parse_count(female)
            male_n = total - female_n if not (male or "").strip() else male_n
            if female_n + male_n != total:
                raise ValueError(f"{table.source}: {name} {year} female + male != total")
            records.append({"source": table.source, "fiscal_year": year, "country_raw": name,
                            "female": female_n, "male": male_n, "deaths": total})
    return records


def extract_by_country() -> pd.DataFrame:
    records = []
    for t in YEAR_COLUMNS:
        records += year_columns_records(t, read_table_rows(RAW_DIR / t.pdf, [t.page]))
    for t in SIDE_BY_SIDE:
        rows = read_table_rows_single(RAW_DIR / t.pdf, t.page, t.table_index)
        records += side_by_side_records(t, rows)
    return pd.DataFrame(records).astype({"female": "Int64", "male": "Int64"})


def national_records(source: str, rows: list[list[str | None]]) -> list[dict]:
    """Records from a years-by-causes table: one row per (year, cause)."""
    causes = [" ".join((c or "").split()) for c in rows[0][1:]]
    records = []
    for row in rows[1:]:
        if row[0].lower() == "total":
            continue
        for cause, cell in zip(causes, row[1:]):
            records.append({"source": source, "fiscal_year": row[0], "cause": cause, "deaths": parse_count(cell)})
    return records


def extract_national() -> pd.DataFrame:
    source, pdf, page, index = NATIONAL_BY_CAUSE
    return pd.DataFrame(national_records(source, read_table_rows_single(RAW_DIR / pdf, page, index)))


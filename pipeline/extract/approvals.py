"""Extract labour approvals by destination country from the migration reports.

Output is one row per (fiscal year, country, channel) with female, male and
total exactly as printed. Country names stay raw here; the clean step maps
them to standard names and drops non-country rows.
"""

from dataclasses import dataclass

import pandas as pd

from pipeline.extract.pdf_tables import (
    looks_like_count,
    merge_wrapped_names,
    parse_count,
    read_rotated_table_rows,
    read_table_rows,
)
from pipeline.paths import RAW_DIR

HEADER_WORDS = {"female", "male", "women", "men", "m", "f", "t", "total", "g2g", "destination", "country", "renewal"}

# Printed channel labels mapped to our channel names.
CHANNEL_LABELS = {
    "g2g": "g2g",
    "individual-new": "individual_new",
    "regularisation": "regularisation",
    "recruitment agency": "agency",
    "via recruitment agency": "agency",
    "renewal": "renewal",
    # 2020 report wording
    "recruiting agency": "agency",
    "new entry": "individual_new",
    "regularized entry": "regularisation",
    "re-entry": "renewal",
    "individual-regularization": "regularisation",
    "individual-renew": "renewal",
    "total with re-entry": "total_with_renewal",
    "total without re-entry": "total_without_renewal",
    "total with renew": "total_with_renewal",
    "total without renew": "total_without_renewal",
}

FEMALE_FIRST = ("female", "male", "total")
MALE_FIRST = ("male", "female", "total")


@dataclass(frozen=True)
class ChannelTable:
    """Where one approvals-by-channel table lives and how its columns are laid out."""

    source: str
    pdf: str
    pages: list[int]
    fiscal_year: str
    channels: list[str]  # in column order; each channel has three sex columns
    sex_order: tuple[str, str, str] = FEMALE_FIRST
    rotated: bool = False


REPORT_2024 = "moless/labour_migration_report_2024.pdf"
REPORT_2022 = "moless/labour_migration_report_2022.pdf"
CHANNELS_2024 = ["g2g", "individual_new", "agency", "renewal"]
CHANNELS_2022 = ["individual_new", "regularisation", "agency", "renewal"]
REPORT_2020 = "moless/labour_migration_report_2020.pdf"
# The 2020 tables also print two total columns; they are kept so the
# validate step can check them, and dropped before building app data.
CHANNELS_2020_IX = ["agency", "individual_new", "regularisation", "renewal",
                    "total_with_renewal", "total_without_renewal"]
CHANNELS_2020_X = ["agency", "individual_new", "regularisation", "renewal",
                   "total_without_renewal", "total_with_renewal"]

SOURCES = [
    ChannelTable("labour_migration_report_2020 table IX", REPORT_2020, list(range(144, 148)), "2017/18",
                 CHANNELS_2020_IX, MALE_FIRST),
    # Table X is printed with the title "2074.75 (2017/18)" but holds 2018/19:
    # its totals (236,211 without renewals) match the 236,208 the report's text
    # gives for 2018/19, and Table IX already covers 2017/18 (354,082 vs 354,098).
    ChannelTable("labour_migration_report_2020 table X (title says 2017/18, data is 2018/19)", REPORT_2020,
                 list(range(148, 152)), "2018/19", CHANNELS_2020_X, MALE_FIRST),
    ChannelTable("labour_migration_report_2022 annex 9", REPORT_2022, list(range(211, 216)), "2019/20",
                 CHANNELS_2022, MALE_FIRST, rotated=True),
    ChannelTable("labour_migration_report_2022 annex 10", REPORT_2022, list(range(216, 221)), "2020/21",
                 CHANNELS_2022, MALE_FIRST, rotated=True),
    ChannelTable("labour_migration_report_2022 annex 11", REPORT_2022, list(range(221, 227)), "2021/22",
                 CHANNELS_2022, MALE_FIRST, rotated=True),
    ChannelTable("labour_migration_report_2024 annex 3", REPORT_2024, [117, 118, 119, 120], "2022/23",
                 CHANNELS_2024),
    ChannelTable("labour_migration_report_2024 annex 4", REPORT_2024, [121, 122, 123, 124], "2023/24",
                 CHANNELS_2024),
]


def is_header(row: list[str | None]) -> bool:
    """A header row has label words and no cell that looks like a count."""
    words = {w.lower() for cell in row for w in (cell or "").split()}
    return bool(words & HEADER_WORDS) and not any(looks_like_count(cell) for cell in row[1:])


def check_channel_labels(table: ChannelTable, header: list[str | None]) -> None:
    """Fail if the printed channel labels are not the ones this table expects."""
    printed = [" ".join((c or "").split()).lower() for c in header[1:]]
    found = [CHANNEL_LABELS[label] for label in printed if label in CHANNEL_LABELS]
    if found and found != table.channels:
        raise ValueError(f"{table.source}: channel columns are {found}, expected {table.channels}")


def row_to_records(table: ChannelTable, row: list[str | None]) -> list[dict]:
    records = []
    for i, channel in enumerate(table.channels):
        counts = dict(zip(table.sex_order, (parse_count(c) for c in row[1 + 3 * i : 4 + 3 * i])))
        records.append(
            {
                "source": table.source,
                "fiscal_year": table.fiscal_year,
                "country_raw": row[0],
                "channel": channel,
                "female": counts["female"],
                "male": counts["male"],
                "total": counts["total"],
            }
        )
    return records


def rows_to_records(table: ChannelTable, rows: list[list[str | None]]) -> list[dict]:
    expected_cells = 1 + 3 * len(table.channels)
    records = []
    for row in merge_wrapped_names(rows):
        if is_header(row):
            check_channel_labels(table, row)
            continue
        if len(row) != expected_cells:
            raise ValueError(f"{table.source}: expected {expected_cells} cells, got {len(row)}: {row}")
        if not row[0]:
            if any(parse_count(c) for c in row[1:]):
                raise ValueError(f"{table.source}: row with numbers but no country name: {row}")
            continue  # blank row printed as all dashes
        records.extend(row_to_records(table, row))
    return records


def extract_table(table: ChannelTable) -> pd.DataFrame:
    reader = read_rotated_table_rows if table.rotated else read_table_rows
    rows = reader(RAW_DIR / table.pdf, table.pages)
    return pd.DataFrame(rows_to_records(table, rows))


def extract_all() -> pd.DataFrame:
    return pd.concat([extract_table(t) for t in SOURCES], ignore_index=True)

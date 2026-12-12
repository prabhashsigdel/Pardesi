"""Extract the national labour approvals series (1994/95 to 2018/19).

Source: Labour Migration Report 2020, Table 1 on page 24 ("periodic plans
and volume of annual labour approvals"). The text lists every year label
first, then only the years that have a value, so values are matched to
years from the end: the last value belongs to the last year (2018/19).
Counts are new approvals, renewals not included.
"""

import re

import pandas as pd
import pymupdf

from pipeline.paths import RAW_DIR

PDF = RAW_DIR / "moless" / "labour_migration_report_2020.pdf"
PAGE = 24
SOURCE = "labour_migration_report_2020 table 1"
YEAR = re.compile(r"^(19|20)\d\d/(\d\d|\d{4})$")
COUNT = re.compile(r"^\d+$")


def parse_table_text(text: str) -> list[tuple[str, int]]:
    """Return (fiscal_year, approvals) pairs from the Table 1 text block."""
    block = text.split("TABLE 1", 1)[1].split("Source:", 1)[0]
    tokens = [t.strip() for t in block.splitlines() if t.strip()]
    years = [t for t in tokens if YEAR.match(t)]
    counts = [int(t) for t in tokens if COUNT.match(t)]
    if not years or not counts or len(counts) > len(years):
        raise ValueError(f"unexpected Table 1 layout: {len(years)} years, {len(counts)} counts")
    if years[-1] != "2018/19":
        raise ValueError(f"Table 1 should end at 2018/19, ends at {years[-1]}")
    return list(zip(years[-len(counts):], counts))


def normalise_year(label: str) -> str:
    """'1999/2000' -> '1999/00', so every year uses the YYYY/YY form."""
    start, end = label.split("/")
    return f"{start}/{end[-2:]}"


def extract_all() -> pd.DataFrame:
    with pymupdf.open(PDF) as doc:
        text = doc[PAGE - 1].get_text()
    pairs = parse_table_text(text)
    return pd.DataFrame(
        [{"source": SOURCE, "fiscal_year": normalise_year(y), "new_approvals": n} for y, n in pairs]
    )

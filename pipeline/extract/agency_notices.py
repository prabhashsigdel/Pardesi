"""Extract agency lists from DoFE action notices (text PDFs with tables).

Notice 2083-03-26 (2026-07-10), "कारवाही गरिएको सूचना":
  part 1: 156 agencies given a first official warning for flying workers out
          through India without DoFE approval (Foreign Employment Act s.22, action under s.54)
  part 2: 433 agencies (heading says 434; the table lists 433) given a first official warning for not sending the flight
          records DoFE asked for (s.37, action under s.54)
  part 3: 8 agencies fined (second offence); table too jumbled to parse, so it is
          transcribed in reference/agency_actions_manual.csv
Each part's table numbering starts again at 1, which is how the parts are split.
"""

import re
from dataclasses import dataclass

import pandas as pd
import pdfplumber

from pipeline.paths import RAW_DIR

NOTICE_DIR = RAW_DIR / "dofe" / "notices"


@dataclass(frozen=True)
class NoticePart:
    expected_rows: int
    action: str
    reason: str


@dataclass(frozen=True)
class Notice:
    source_id: str
    pdf: str
    pages: range
    parts: tuple[NoticePart, ...]


NOTICES = [
    Notice(
        source_id="dofe_notice_2083_03_26",
        pdf="notice_2083_03_26_action.pdf",
        pages=range(1, 21),
        parts=(
            NoticePart(156, "warned", "Flew workers out through India without DoFE approval (first offence)"),
            NoticePart(433, "warned", "Did not send the flight records DoFE asked for (first offence)"),
        ),
    ),
]


TEXT_ROW = re.compile(r"^(\d+) (.+\S) (\d+(?:[/|]\d+)*/?)$")


def _table_rows(page) -> list[tuple[int, str, str]]:
    rows = []
    for table in page.extract_tables():
        for cells in table:
            serial, name, permit = ([*(c or "" for c in cells), "", ""])[:3]
            if serial.strip().isdigit():  # skips the header row
                rows.append((int(serial), " ".join(name.split()), permit.strip()))
    return rows


def _text_rows(page) -> list[tuple[int, str, str]]:
    matches = (TEXT_ROW.match(line.strip()) for line in (page.extract_text() or "").split("\n"))
    return [(int(m[1]), m[2], m[3]) for m in matches if m]


def read_rows(pdf_path, page_numbers) -> list[tuple[int, str, str]]:
    """(serial, agency name, permit number) for every numbered row, in page order.

    On continuation pages the table has no top border, so the table reader drops
    the first row (and the very last row of the notice). Those rows are taken from
    the page text: a numbered line just before or after the table's own numbers.
    """
    rows = []
    with pdfplumber.open(pdf_path) as pdf:
        for number in page_numbers:
            page = pdf.pages[number - 1]
            table = _table_rows(page)
            if not table:
                continue
            serials = {r[0] for r in table}
            edges = {min(serials) - 1, max(serials) + 1}
            extra = [r for r in _text_rows(page) if r[0] in edges and r[0] not in serials]
            before = [r for r in extra if r[0] < min(serials)]
            after = [r for r in extra if r[0] > max(serials)]
            rows += before + table + after
    return rows


def split_parts(rows: list[tuple[int, str, str]]) -> list[list[tuple[int, str, str]]]:
    """Start a new part wherever the numbering goes back to 1."""
    parts: list[list[tuple[int, str, str]]] = []
    for row in rows:
        if row[0] == 1 or not parts:
            parts.append([])
        parts[-1].append(row)
    return parts


def extract_notice(notice: Notice) -> pd.DataFrame:
    parts = split_parts(read_rows(NOTICE_DIR / notice.pdf, notice.pages))
    if len(parts) != len(notice.parts):
        raise ValueError(f"{notice.source_id}: found {len(parts)} lists, expected {len(notice.parts)}")
    out = []
    for spec, rows in zip(notice.parts, parts):
        serials = [r[0] for r in rows]
        if serials != list(range(1, spec.expected_rows + 1)):
            raise ValueError(f"{notice.source_id}: list '{spec.reason}' has {len(rows)} rows or gaps in numbering")
        out += [{"source_id": notice.source_id, "agency_name": name, "permit_no": permit,
                 "action": spec.action, "reason": spec.reason} for _, name, permit in rows]
    return pd.DataFrame(out)


def extract_all() -> pd.DataFrame:
    return pd.concat([extract_notice(n) for n in NOTICES], ignore_index=True)

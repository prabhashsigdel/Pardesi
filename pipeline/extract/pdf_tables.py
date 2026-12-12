"""Helpers for reading tables out of text PDFs with pdfplumber."""

import re

import pdfplumber

DASH_VALUES = {"", "-", "–", "—"}


def parse_count(cell: str | None) -> int:
    """Turn a table cell like '6,276', '29 179' or '-' into an int.

    Raises ValueError for anything that is not a number, so bad cells
    fail loudly instead of becoming silent zeros.
    """
    text = (cell or "").strip()
    if text in DASH_VALUES:
        return 0
    digits = re.sub(r"[,\s]", "", text)
    if not digits.isdigit():
        raise ValueError(f"not a count: {cell!r}")
    return int(digits)


def looks_like_count(cell: str | None) -> bool:
    """True for cells such as '6,276', '29 179' or '-'; False for labels and blanks."""
    text = (cell or "").strip()
    return bool(text) and (text in DASH_VALUES or re.fullmatch(r"\d[\d,\s]*", text) is not None)


def read_table_rows(pdf_path, page_numbers: list[int]) -> list[list[str | None]]:
    """Return every table row from the given 1-based page numbers, in order."""
    rows: list[list[str | None]] = []
    with pdfplumber.open(pdf_path) as pdf:
        for number in page_numbers:
            for table in pdf.pages[number - 1].extract_tables():
                rows.extend(table)
    return rows


def read_table_rows_single(pdf_path, page_number: int, table_index: int) -> list[list[str | None]]:
    """Rows of one table on a page that holds several (1-based page number)."""
    with pdfplumber.open(pdf_path) as pdf:
        return pdf.pages[page_number - 1].extract_tables()[table_index]


def reverse_whole(cell: str | None) -> str:
    """Undo text that came out fully backwards: 'aibarA iduaS' -> 'Saudi Arabia'."""
    return (cell or "")[::-1]


def reverse_words_and_lines(cell: str | None) -> str:
    """Undo text where each word is backwards but words keep their order.

    Lines inside a cell come out last line first. Used for the 2015/16-2016/17
    status report: '921 786' -> '129 687', '292\\n49' -> '94 292'.
    """
    lines = (cell or "").split("\n")
    fixed = [" ".join(word[::-1] for word in line.split(" ")) for line in lines]
    return " ".join(reversed(fixed))


def read_rotated_table_rows(pdf_path, page_numbers: list[int], fix_cell=reverse_whole) -> list[list[str | None]]:
    """Read tables from pages printed sideways.

    On these pages pdfplumber returns strings backwards ('latoT' for 'Total')
    and the table turned on its side: each returned row is one original
    column, last column first. `fix_cell` undoes the text reversal (reports
    differ in how), then the table is turned back so rows are countries again.
    """
    rows: list[list[str | None]] = []
    with pdfplumber.open(pdf_path) as pdf:
        for number in page_numbers:
            for table in pdf.pages[number - 1].extract_tables():
                columns = [[fix_cell(cell) for cell in col] for col in reversed(table)]
                rows.extend([list(r) for r in zip(*columns)])
    return rows


def merge_wrapped_names(rows: list[list[str | None]]) -> list[list[str | None]]:
    """Join country names that wrapped onto a row with no numbers.

    'Brunei' + a next row holding only 'Darussalam' becomes 'Brunei Darussalam'.
    pdfplumber sometimes keeps the wrap inside one cell as a newline instead,
    so newlines in the first cell are also flattened.
    """
    merged: list[list[str | None]] = []
    for row in rows:
        first = " ".join((row[0] or "").split())
        rest = row[1:]
        has_numbers = any((cell or "").strip() for cell in rest)
        if not has_numbers and first and merged:
            previous = merged[-1]
            merged[-1] = [f"{previous[0]} {first}", *previous[1:]]
            continue
        merged.append([first, *rest])
    return merged

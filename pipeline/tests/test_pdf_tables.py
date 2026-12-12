import pytest

from pipeline.extract.pdf_tables import looks_like_count, merge_wrapped_names, parse_count


@pytest.mark.parametrize(
    ("cell", "expected"),
    [("6,276", 6276), ("29 179", 29179), ("212,803", 212803), ("-", 0), ("", 0), (None, 0), (" 42 ", 42)],
)
def test_parse_count_reads_printed_numbers(cell, expected):
    assert parse_count(cell) == expected


@pytest.mark.parametrize("cell", ["G2G", "Female", "12a", "1.5"])
def test_parse_count_rejects_non_numbers(cell):
    with pytest.raises(ValueError):
        parse_count(cell)


def test_looks_like_count_ignores_labels_that_contain_digits():
    assert looks_like_count("1,204")
    assert looks_like_count("-")
    assert not looks_like_count("G2G")
    assert not looks_like_count("")


def test_merge_wrapped_names_joins_name_only_rows():
    rows = [["Brunei", "1", "2"], ["Darussalam", None, ""], ["Oman", "3", "4"]]

    merged = merge_wrapped_names(rows)

    assert merged == [["Brunei Darussalam", "1", "2"], ["Oman", "3", "4"]]


def test_merge_wrapped_names_flattens_newlines_in_names():
    assert merge_wrapped_names([["Hong Kong SAR\nChina", "5"]]) == [["Hong Kong SAR China", "5"]]

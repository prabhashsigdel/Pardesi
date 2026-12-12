import pytest

from pipeline.extract.approvals_by_year import YearTable, rows_to_records
from pipeline.extract.pdf_tables import reverse_whole, reverse_words_and_lines


@pytest.mark.parametrize(
    ("cell", "expected"),
    [
        ("921 786", "129 687"),  # words keep order, letters reversed
        ("292\n49", "94 292"),  # lines come out last first
        ("405311", "113504"),
        ("aibarA\niduaS", "Saudi Arabia"),
        ("71/6102", "2016/17"),
        (None, ""),
    ],
)
def test_reverse_words_and_lines(cell, expected):
    assert reverse_words_and_lines(cell) == expected


def test_reverse_whole():
    assert reverse_whole("aibarA iduaS") == "Saudi Arabia"
    assert reverse_whole("833,14") == "41,338"


TABLE = YearTable(source="test", pdf="unused.pdf", pages=[1], years=["2015/16", "2016/17"],
                  channel="agency", label_columns=1)


def test_rows_to_records_reads_male_female_total_per_year():
    rows = [
        ["Country/ territory", "2015/16", "", "", "2016/17", "", ""],
        ["", "Male", "Female", "Total", "Male", "Female", "Total"],
        ["Qatar", "100", "5", "105", "90", "4", "94"],
    ]

    records = rows_to_records(TABLE, rows)

    assert [(r["fiscal_year"], r["male"], r["female"], r["total"]) for r in records] == [
        ("2015/16", 100, 5, 105),
        ("2016/17", 90, 4, 94),
    ]
    assert {r["country_raw"] for r in records} == {"Qatar"}


def test_rows_to_records_with_serial_number_column():
    table = YearTable(source="test", pdf="unused.pdf", pages=[1], years=["2016/17"],
                      channel="individual_all", label_columns=2)

    records = rows_to_records(table, [["1", "Afghanistan", "1 128", "4", "1 132"]])

    assert records[0]["country_raw"] == "Afghanistan"
    assert records[0]["total"] == 1132


def test_rows_to_records_fails_on_wrong_cell_count():
    with pytest.raises(ValueError, match="expected 7 cells"):
        rows_to_records(TABLE, [["Qatar", "1", "2", "3"]])

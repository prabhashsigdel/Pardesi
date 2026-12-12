import pytest

from pipeline.extract.deaths import (
    SideBySideTable,
    YearColumnsTable,
    national_records,
    side_by_side_records,
    year_columns_records,
)

YEARS_TABLE = YearColumnsTable("test", "unused.pdf", 1, ["2015/16", "2016/17"])


def test_year_columns_records_reads_each_year_and_skips_total_row():
    rows = [
        ["Country", "2015/16", "2016/17", "Total"],
        ["United Arab\nEmirates", "54", "45", "99"],
        ["Nigeria", "", "1", "1"],
        ["Total", "54", "46", "100"],
    ]

    records = year_columns_records(YEARS_TABLE, rows)

    assert [(r["country_raw"], r["fiscal_year"], r["deaths"]) for r in records] == [
        ("United Arab Emirates", "2015/16", 54),
        ("United Arab Emirates", "2016/17", 45),
        ("Nigeria", "2015/16", 0),
        ("Nigeria", "2016/17", 1),
    ]


def test_year_columns_records_fails_when_row_does_not_match_its_total():
    with pytest.raises(ValueError, match="total says"):
        year_columns_records(YEARS_TABLE, [["Qatar", "10", "10", "25"]])


SIDE = SideBySideTable("test", "unused.pdf", 1, 0, ["2022/23", "2023/24"], ("female", "male", "total"))


def test_side_by_side_reads_each_block_in_its_own_country_order():
    rows = [
        ["Country", "", "2022/23", None, "Country", "", "2023/24", None],
        [None, "Female", "Male", "Total", None, "Female", "Male", "Total"],
        ["Romania", "0", "10", "10", "Japan", "1", "16", "17"],
        ["Japan", "0", "9", "9", "Romania", "1", "11", "12"],
        ["Total", "0", "19", "19", "Total", "2", "27", "29"],
    ]

    records = side_by_side_records(SIDE, rows)
    japan = {r["fiscal_year"]: r["deaths"] for r in records if r["country_raw"] == "Japan"}

    assert japan == {"2022/23": 9, "2023/24": 17}


def test_side_by_side_fills_a_blank_sex_cell_from_the_total():
    table = SideBySideTable("test", "unused.pdf", 1, 0, ["2019/20"], ("male", "female", "total"))

    records = side_by_side_records(table, [["Qatar", "116", "", "118"]])

    assert (records[0]["male"], records[0]["female"], records[0]["deaths"]) == (116, 2, 118)


def test_national_records_one_row_per_year_and_cause():
    rows = [
        ["Fiscal Year", "Cardiac\nArrest", "COVID-19"],
        ["2021/22", "33", "207"],
        ["2022/23", "61", "-"],
        ["Total", "94", "207"],
    ]

    records = national_records("test", rows)

    assert [(r["fiscal_year"], r["cause"], r["deaths"]) for r in records] == [
        ("2021/22", "Cardiac Arrest", 33),
        ("2021/22", "COVID-19", 207),
        ("2022/23", "Cardiac Arrest", 61),
        ("2022/23", "COVID-19", 0),
    ]

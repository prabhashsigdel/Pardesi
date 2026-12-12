import pytest

from pipeline.extract.national_totals import normalise_year, parse_table_text

TEXT = """intro
TABLE 1 : PERIODIC PLANS AND VOLUME OF ANNUAL LABOUR APPROVALS
7th PLAN
1985/86
2016/17
2017/18
2018/19

382871
354098
236208
Source: National Planning Commission and FEIMS
"""


def test_parse_table_text_matches_values_to_years_from_the_end():
    assert parse_table_text(TEXT) == [("2016/17", 382871), ("2017/18", 354098), ("2018/19", 236208)]


def test_parse_table_text_rejects_more_values_than_years():
    text = TEXT.replace("382871", "1\n2\n3\n4\n382871")

    with pytest.raises(ValueError, match="unexpected Table 1 layout"):
        parse_table_text(text)


def test_parse_table_text_requires_series_to_end_at_2018_19():
    with pytest.raises(ValueError, match="should end at 2018/19"):
        parse_table_text(TEXT.replace("2018/19", "2019/20"))


def test_normalise_year():
    assert normalise_year("1999/2000") == "1999/00"
    assert normalise_year("2008/09") == "2008/09"

import pytest

from pipeline.extract.approvals import MALE_FIRST, ChannelTable, rows_to_records

TABLE = ChannelTable(
    source="test",
    pdf="unused.pdf",
    pages=[1],
    fiscal_year="2023/24",
    channels=["agency", "renewal"],
    sex_order=MALE_FIRST,
)


def test_rows_to_records_skips_headers_and_maps_sex_order():
    rows = [
        ["Country", "Recruiting Agency", None, None, "Re-Entry", None, None],
        [None, "M", "F", "T", "M", "F", "T"],
        ["Qatar", "100", "5", "105", "40", "2", "42"],
    ]

    records = rows_to_records(TABLE, rows)

    assert records == [
        {"source": "test", "fiscal_year": "2023/24", "country_raw": "Qatar", "channel": "agency",
         "female": 5, "male": 100, "total": 105},
        {"source": "test", "fiscal_year": "2023/24", "country_raw": "Qatar", "channel": "renewal",
         "female": 2, "male": 40, "total": 42},
    ]


def test_rows_to_records_drops_blank_dash_rows():
    rows = [["", "-", "-", "-", "-", "-", "-"], ["Oman", "1", "0", "1", "-", "-", "-"]]

    assert [r["country_raw"] for r in rows_to_records(TABLE, rows)] == ["Oman", "Oman"]


def test_rows_to_records_fails_on_numbers_without_a_country():
    with pytest.raises(ValueError, match="no country name"):
        rows_to_records(TABLE, [["", "9", "0", "9", "-", "-", "-"]])


def test_rows_to_records_fails_when_channel_labels_do_not_match():
    rows = [["Country", "Renewal", None, None, "Recruiting Agency", None, None]]

    with pytest.raises(ValueError, match="channel columns"):
        rows_to_records(TABLE, rows)


def test_rows_to_records_fails_on_wrong_column_count():
    with pytest.raises(ValueError, match="expected 7 cells"):
        rows_to_records(TABLE, [["Qatar", "1", "2", "3"]])

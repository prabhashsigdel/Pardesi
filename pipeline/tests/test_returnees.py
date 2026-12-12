import pandas as pd
import pytest

from pipeline.extract.returnees import check_and_drop_total_block


def frame(rows):
    return pd.DataFrame(rows, columns=["source", "fiscal_year", "country_raw", "channel", "female", "male", "total"])


def test_drops_total_block_when_years_add_up():
    df = frame([
        ["s", "2022/23", "Qatar", "returnee", 5, 100, 105],
        ["s", "2023/24", "Qatar", "returnee", 7, 90, 97],
        ["s", "total", "Qatar", "returnee", 12, 190, 202],
    ])

    out = check_and_drop_total_block(df)

    assert list(out.fiscal_year) == ["2022/23", "2023/24"]
    assert "channel" not in out.columns


def test_sums_a_country_listed_twice_before_checking():
    df = frame([
        ["s", "2021/22", "Cambodia", "returnee", 1, 2, 3],
        ["s", "total", "Cambodia", "returnee", 1, 2, 3],
        ["s", "2021/22", "Cambodia", "returnee", 4, 5, 9],
        ["s", "total", "Cambodia", "returnee", 4, 5, 9],
    ])

    assert len(check_and_drop_total_block(df)) == 2


def test_fails_when_years_do_not_match_total_block():
    df = frame([
        ["s", "2022/23", "Qatar", "returnee", 5, 100, 105],
        ["s", "total", "Qatar", "returnee", 5, 100, 999],
    ])

    with pytest.raises(ValueError, match="do not add up"):
        check_and_drop_total_block(df)

import pandas as pd

from pipeline.clean.tables import clean_approvals, new_approvals_by_country


def raw(rows):
    return pd.DataFrame(rows, columns=["source", "fiscal_year", "country_raw", "channel", "female", "male", "total"])


def test_clean_approvals_merges_spellings_and_drops_totals():
    df = raw([
        ["s", "2022/23", "UAE", "agency", 1, 9, 10],
        ["s", "2022/23", "United Arab Emirates", "agency", 0, 5, 5],
        ["s", "2022/23", "Total", "agency", 1, 14, 15],
        ["s", "2018/19", "Qatar", "total_with_renewal", 0, 3, 3],
    ])

    out = clean_approvals(df)

    assert list(out.iso3) == ["ARE"]
    assert out.total.iloc[0] == 15


def test_new_approvals_excludes_renewals_and_flags_agency_only_years():
    df = raw([
        ["s", "2010/11", "Qatar", "agency", 0, 100, 100],
        ["s", "2023/24", "Qatar", "agency", 0, 40, 40],
        ["s", "2023/24", "Qatar", "individual_new", 0, 7, 7],
        ["s", "2023/24", "Qatar", "renewal", 0, 90, 90],
    ])

    out = new_approvals_by_country(clean_approvals(df)).set_index("fiscal_year")

    assert out.loc["2023/24", "new_total"] == 47
    assert out.loc["2023/24", "renewals"] == 90
    assert out.loc["2010/11", "coverage"] == "agency_only"
    assert out.loc["2023/24", "coverage"] == "full"

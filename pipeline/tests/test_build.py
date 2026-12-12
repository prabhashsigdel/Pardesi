import pandas as pd

from pipeline.build import build_country_series, build_national


def test_build_national_switches_basis_after_report_series_ends():
    national = pd.DataFrame({"fiscal_year": ["2018/19"], "new_approvals": [236208]})
    new = pd.DataFrame({"fiscal_year": ["2018/19", "2019/20"], "new_total": [236210, 190393]})
    causes = pd.DataFrame({"fiscal_year": ["2019/20", "2019/20"], "cause": ["Suicide", "Other"], "deaths": [66, 592]})

    out = build_national(national, new, causes)

    assert out["approvals"] == [
        {"fiscal_year": "2018/19", "new_approvals": 236208, "basis": "national report"},
        {"fiscal_year": "2019/20", "new_approvals": 190393, "basis": "sum of country tables"},
    ]
    assert out["deaths"] == [{"fiscal_year": "2019/20", "total": 658, "by_cause": {"Other": 592, "Suicide": 66}}]


def test_build_country_series_keeps_only_real_places_and_nulls_missing_values():
    new = pd.DataFrame({
        "fiscal_year": ["2010/11", "2010/11"], "iso3": ["QAT", "_AFRICA"], "country": ["Qatar", "Africa"],
        "kind": ["country", "region"], "new_total": [10, 5], "new_female": [0, 0], "new_male": [10, 5],
        "renewals": pd.array([None, None], dtype="Int64"), "coverage": ["agency_only", "agency_only"],
    })
    empty_deaths = pd.DataFrame(columns=["fiscal_year", "iso3", "country", "kind", "deaths", "female", "male"])
    empty_returnees = pd.DataFrame(columns=["fiscal_year", "iso3", "country", "kind", "total", "female", "male"])

    out = build_country_series(new, empty_deaths, empty_returnees)

    assert list(out) == ["QAT"]
    assert out["QAT"]["approvals"][0]["renewals"] is None
    assert out["QAT"]["approvals"][0]["new_total"] == 10

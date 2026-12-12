import pandas as pd

from pipeline.validate import (
    check_all_years_present,
    check_deaths_within_national,
    check_matches_national,
    check_men_outnumber_women,
    check_no_provinces,
    check_sex_adds_up,
)


def test_check_no_provinces_catches_nepal_provinces():
    df = pd.DataFrame({"country_raw": ["Qatar", "Bagmati", "Koshi "]})

    assert len(check_no_provinces(df)) == 2


def test_check_sex_adds_up_allows_known_source_typos_only():
    df = pd.DataFrame({
        "source": ["labour_migration_report_2024 annex 3", "s"],
        "fiscal_year": ["2022/23", "2022/23"],
        "country_raw": ["Morocco", "Oman"],
        "channel": ["renewal", "agency"],
        "female": [3, 1], "male": [8, 1], "total": [10, 5],
    })

    problems = check_sex_adds_up(df, "approvals")

    assert problems == ["approvals: s 2022/23 Oman agency: female + male != total"]


def test_check_men_outnumber_women_flags_swapped_columns():
    df = pd.DataFrame({"fiscal_year": ["2023/24"], "female": [487361], "male": [51244]})

    assert check_men_outnumber_women(df, "returnees") == [
        "returnees 2023/24: more women than men, columns probably swapped"
    ]


def test_check_matches_national_uses_half_percent_tolerance():
    years = ["2012/13", "2013/14", "2014/15", "2015/16", "2016/17", "2017/18", "2018/19"]
    national = pd.DataFrame({"fiscal_year": years, "new_approvals": [1000] * 7})
    ours = pd.DataFrame({"fiscal_year": years, "new_total": [1004, 1000, 1000, 1000, 1000, 1000, 1100]})

    problems = check_matches_national(ours, national)

    assert len(problems) == 1 and "2018/19" in problems[0]


def test_check_all_years_present_lists_gaps():
    df = pd.DataFrame({"fiscal_year": [f"{y}/{(y + 1) % 100:02d}" for y in range(2008, 2023)]})

    assert check_all_years_present(df) == ["approvals missing for 2023/24"]


def test_check_deaths_within_national():
    countries = pd.DataFrame({"fiscal_year": ["2023/24", "2023/24"], "deaths": [900, 500]})
    national = pd.DataFrame({"fiscal_year": ["2023/24"], "deaths": [1346]})

    assert len(check_deaths_within_national(countries, national)) == 1

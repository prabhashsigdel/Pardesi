import pandas as pd

from pipeline.wages import build_payload, latest_earnings


def _earnings():
    return pd.DataFrame({
        "ref_area": ["QAT", "QAT", "QAT", "QAT"],
        "sex": ["SEX_T", "SEX_T", "SEX_T", "SEX_M"],
        "classif1": ["OCU_ISCO08_9", "OCU_ISCO08_9", "OCU_ISCO08_9", "OCU_ISCO08_9"],
        "classif2": ["CUR_TYPE_USD", "CUR_TYPE_USD", "CUR_TYPE_LCU", "CUR_TYPE_USD"],
        "time": [2020, 2022, 2022, 2023],
        "obs_value": [800.0, 891.0, 3243.0, 999.0],
    })


def test_latest_earnings_takes_newest_usd_value_for_both_sexes():
    assert latest_earnings(_earnings()) == {"QAT": {"9": {"usd": 891.0, "year": 2022}}}


def test_build_payload_converts_minimum_to_npr_and_keeps_scope():
    minimum = pd.DataFrame({"ref_area": ["QAT", "SAU"], "time": [2024, 2024], "obs_value": [1000.0, 4000.0]})
    scope = pd.DataFrame({"iso3": ["QAT", "SAU"], "applies_to_migrants": ["yes", "no"], "note": ["all", "nationals"]})
    fx = {"NPL": 140.0, "QAT": 3.64, "SAU": 3.75}

    out = build_payload(_earnings(), minimum, fx, scope)

    qat = out["countries"]["QAT"]
    assert qat["minimum"] == {"npr": 38462, "year": 2024, "applies_to_migrants": "yes", "note": "all"}
    assert qat["occupations"]["9"] == {"avg_npr": 124740, "year": 2022}
    assert out["countries"]["SAU"]["minimum"]["applies_to_migrants"] == "no"
    assert out["job_occupation"]["Cleaner"] == "9"


def test_build_payload_prefers_newer_official_rate_over_ilo():
    minimum = pd.DataFrame({"ref_area": ["MYS"], "time": [2024], "obs_value": [1500.0]})
    scope = pd.DataFrame({"iso3": ["MYS"], "applies_to_migrants": ["yes"], "note": ["n"],
                          "override_local": [1700.0], "override_year": [2025]})
    fx = {"NPL": 140.0, "MYS": 4.0}

    out = build_payload(_earnings(), minimum, fx, scope)

    assert out["countries"]["MYS"]["minimum"]["npr"] == 59500
    assert out["countries"]["MYS"]["minimum"]["year"] == 2025

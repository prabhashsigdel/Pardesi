import pandas as pd

from pipeline.remittance import build_payload, period_key


def _rows():
    return pd.DataFrame({
        "period": ["2024_4Q", "2025_1Q", "2025_1Q", "2025_1Q", "2025_1Q"],
        "source_code": ["QAT", "QAT", "QAT", "MYS", "MYS"],
        "source_name": ["Qatar"] * 3 + ["Malaysia"] * 2,
        "firm": ["A", "A", "B", "C", "D"],
        "firm_type": ["Bank", "Bank", "Money Transfer Operator", "Bank", "Bank"],
        "cc1 total cost %": [5.0, 4.0, 2.0, 3.0, "n/a"],
    })


def test_period_key_sorts_quarters_in_time_order():
    assert sorted(["2025_1Q", "2024_4Q", "2024_2Q"], key=period_key) == ["2024_2Q", "2024_4Q", "2025_1Q"]


def test_build_payload_uses_latest_quarter_and_finds_cheapest_provider():
    out = build_payload(_rows())

    qat = next(c for c in out["corridors"] if c["iso3"] == "QAT")
    assert qat["period"] == "2025-Q1"
    assert qat["avg_cost_pct"] == 3.0
    assert qat["cheapest"] == {"firm": "B", "type": "Money Transfer Operator", "cost_pct": 2.0}
    assert qat["trend"] == [{"period": "2024-Q4", "avg_cost_pct": 5.0}, {"period": "2025-Q1", "avg_cost_pct": 3.0}]


def test_build_payload_skips_unparseable_costs():
    mys = next(c for c in build_payload(_rows())["corridors"] if c["iso3"] == "MYS")
    assert mys["providers"] == 1

import pandas as pd
import pytest

from pipeline.clean import conflict
from pipeline.extract import ucdp


@pytest.mark.parametrize("state_based, total, level", [
    (1000, 1000, "war"),
    (999, 999, "armed_conflict"),
    (25, 30, "armed_conflict"),
    (24, 24, "none"),
    (0, 7900, "organised_violence"),  # e.g. cartel violence with no state-based conflict
])
def test_conflict_level_uses_ucdp_thresholds(state_based, total, level):
    assert conflict.conflict_level(state_based, total) == level


def test_conflict_by_country_uses_latest_year_and_skips_peaceful_places():
    df = pd.DataFrame({
        "iso3": ["AAA", "AAA", "BBB", "BBB"],
        "year": [2024, 2025, 2024, 2025],
        "state_based": [2000, 40, 0, 0],
        "total": [2100, 45, 0, 0],
    })

    out = conflict.conflict_by_country(df)

    assert list(out) == ["AAA"]
    assert out["AAA"]["level"] == "armed_conflict" and out["AAA"]["year"] == 2025
    assert [t["year"] for t in out["AAA"]["trend"]] == [2024, 2025]


def test_restrictions_file_is_valid():
    restrictions = conflict.load_restrictions()

    assert restrictions["IRQ"]["status"] == "closed_to_new_workers"
    assert restrictions["IRQ"]["url"].startswith("https://")


def test_ucdp_extract_maps_every_country_and_drops_home_and_historical_states():
    df = ucdp.extract()

    assert not df.iso3.isna().any()
    assert not df.duplicated(["iso3", "year"]).any()
    assert "Nepal" not in set(df.country_ucdp)
    israel_2025 = df[(df.iso3 == "ISR") & (df.year == 2025)].iloc[0]
    assert conflict.conflict_level(israel_2025.state_based, israel_2025.total) == "war"
    assert (df.total == df.state_based + df.non_state + df.one_sided).all()

"""Conflict level per destination (UCDP) and active Nepal government restrictions.

Levels use UCDP's own definitions for the latest year in the data:
  war                 1,000+ deaths in state-based armed conflict
  armed_conflict      25-999 deaths in state-based armed conflict
  organised_violence  under 25 state-based, but 1,000+ deaths from all organised
                      violence (fighting between armed groups, killings of civilians)
"""

import pandas as pd

from pipeline.paths import PIPELINE_DIR

WAR_DEATHS = 1000
CONFLICT_DEATHS = 25
VIOLENCE_DEATHS = 1000
TREND_YEARS = 5
RESTRICTION_STATUSES = {"closed_to_new_workers", "suspended"}

# Where UCDP's country assignment needs explaining in the app.
COUNTRY_NOTES = {
    "ISR": "UCDP counts deaths in Gaza and the West Bank under Israel",
}


def conflict_level(state_based: int, total: int) -> str:
    if state_based >= WAR_DEATHS:
        return "war"
    if state_based >= CONFLICT_DEATHS:
        return "armed_conflict"
    if total >= VIOLENCE_DEATHS:
        return "organised_violence"
    return "none"


def conflict_by_country(ucdp: pd.DataFrame) -> dict[str, dict]:
    """Latest-year level plus the last few years of deaths, for countries with any recent violence."""
    latest = int(ucdp.year.max())
    recent = ucdp[ucdp.year > latest - TREND_YEARS]
    out = {}
    for iso3, group in recent.groupby("iso3"):
        if group.total.sum() == 0:
            continue
        last = group[group.year == latest]
        state_based = int(last.state_based.sum())
        total = int(last.total.sum())
        out[iso3] = {
            "year": latest,
            "level": conflict_level(state_based, total),
            "state_based": state_based,
            "total": total,
            "trend": [{"year": int(r.year), "state_based": int(r.state_based), "total": int(r.total)}
                      for r in group.sort_values("year").itertuples()],
            "note": COUNTRY_NOTES.get(iso3, ""),
        }
    return out


def load_restrictions() -> dict[str, dict]:
    df = pd.read_csv(PIPELINE_DIR / "reference" / "destination_restrictions.csv", dtype=str, keep_default_na=False)
    bad = set(df.status) - RESTRICTION_STATUSES
    if bad:
        raise ValueError(f"destination_restrictions.csv: unknown status {sorted(bad)}")
    if df.iso3.duplicated().any():
        raise ValueError("destination_restrictions.csv: one row per country")
    return {r.iso3: {"status": r.status, "since": r.since, "detail": r.detail, "outlet": r.outlet,
                     "url": r.url, "checked": r.checked} for r in df.itertuples()}

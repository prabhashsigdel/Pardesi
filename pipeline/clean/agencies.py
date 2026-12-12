"""Agency register + official actions + news, matched and given a risk tier.

Wording rule: everything here describes what an authority did or what a news
outlet reported, with a date and a source. Nothing says an agency is a fraud.

Matching, most reliable first:
1. licence number (the serial before the first "/" is unique in the register)
2. exact normalised name, only if one register entry has that name and its
   licence was issued before the event (a cancelled 2014 company can share a
   name with an unrelated agency licensed later)
Events that match neither are kept as their own entries ("not in register").
"""

import json
import re
from datetime import date
from functools import lru_cache

import pandas as pd

from pipeline.paths import PIPELINE_DIR, RAW_DIR

REFERENCE_DIR = PIPELINE_DIR / "reference"
REGISTRY_GLOB = "agency_registry_*.json"

# How serious each kind of event is. "news" never counts as an official finding.
SEVERITY = {
    "licence_cancelled": "serious",
    "operator_arrested": "moderate",
    "fined": "moderate",
    "warned": "minor",
    "complaints_reported": "news",
}
RECENT_YEARS = 5
NOT_RECRUITING = {"Blocked", "Suspended", "Inactive", "Deactivated By System (Renewal Expired)",
                  "PrePermissionBlocked", "FinalApprovalBlocked"}
BS_TO_AD_YEARS = 57  # BS year 2070 began in April 2013
TIER_ORDER = ["none", "note", "caution", "high"]

NAME_NOISE = re.compile(r"\b(pvt|private|ltd|limited|p|co|company|the)\b")


def normalise_name(name: str) -> str:
    """Lowercase, drop brackets (former names), company suffixes and punctuation."""
    s = re.sub(r"\(.*?\)", " ", str(name).lower())
    s = re.sub(r"[^a-z0-9& ]", " ", s.replace(".", " "))
    return " ".join(NAME_NOISE.sub(" ", s).split())


def permit_serial(permit: str) -> str | None:
    m = re.match(r"\s*(\d+)", str(permit or ""))
    return m.group(1) if m else None


def permit_year_ad(permit: str) -> int | None:
    """Approximate year a licence was issued, from the BS fiscal year in its number."""
    m = re.match(r"\s*\d+\s*[/|]\s*0?(\d{2,3})", str(permit or ""))
    if not m:
        return None
    return 2000 + int(m.group(1)[-2:]) - BS_TO_AD_YEARS


def latest_registry_file():
    files = sorted((RAW_DIR / "dofe").glob(REGISTRY_GLOB))
    if not files:
        raise FileNotFoundError("no DoFE agency register; run python -m pipeline.fetch.agency_registry")
    return files[-1]


def load_registry() -> tuple[pd.DataFrame, str]:
    path = latest_registry_file()
    rows = json.loads(path.read_text(encoding="utf-8"))
    df = pd.DataFrame(rows)[["permissionNo", "name", "district", "address", "telephone", "website", "statusName"]]
    df = df.rename(columns={"permissionNo": "permit_no", "statusName": "status"})
    df = df.apply(lambda col: col.fillna("").astype(str).str.strip())
    df["serial"] = df.permit_no.map(permit_serial)
    df["name_key"] = df.name.map(normalise_name)
    snapshot = path.stem.removeprefix("agency_registry_")
    return df, snapshot


@lru_cache(maxsize=1)
def load_sources() -> pd.DataFrame:
    return pd.read_csv(REFERENCE_DIR / "agency_action_sources.csv", dtype=str, keep_default_na=False)


def load_manual_actions() -> pd.DataFrame:
    return pd.read_csv(REFERENCE_DIR / "agency_actions_manual.csv", dtype=str, keep_default_na=False)


def load_name_matches() -> dict[str, tuple[str, str]]:
    """Reviewed name matches: normalised source name -> (licence serial, match kind)."""
    df = pd.read_csv(REFERENCE_DIR / "agency_name_matches.csv", dtype=str, keep_default_na=False)
    bad = set(df.match) - {"spelling_variant", "possible"}
    if bad:
        raise ValueError(f"agency_name_matches.csv: unknown match kinds {sorted(bad)}")
    return {normalise_name(r.source_name): (permit_serial(r.permit_no), r.match) for r in df.itertuples()}


def match_events(events: pd.DataFrame, registry: pd.DataFrame) -> pd.DataFrame:
    """Add serial (register key) and match method to every event."""
    by_serial = set(registry.serial.dropna())
    reviewed = load_name_matches()
    unknown = {s for s, _ in reviewed.values()} - by_serial
    if unknown:
        raise ValueError(f"agency_name_matches.csv: licence numbers not in register {sorted(unknown)}")
    name_counts = registry.name_key.value_counts()
    name_to_row = registry.drop_duplicates("name_key").set_index("name_key")
    event_year = events.date.str[:4].astype(int)
    out = events.copy()
    out["serial"], out["match"] = None, "unmatched"
    for i, row in out.iterrows():
        serial = permit_serial(row.permit_no)
        if serial and serial in by_serial:
            out.at[i, "serial"], out.at[i, "match"] = serial, "licence_number"
            continue
        key = normalise_name(row.agency_name)
        if key in reviewed:
            out.at[i, "serial"], out.at[i, "match"] = reviewed[key]
            continue
        if name_counts.get(key, 0) != 1:
            continue
        candidate = name_to_row.loc[key]
        issued = permit_year_ad(candidate.permit_no)
        if issued is not None and issued > event_year[i]:
            out.at[i, "match"] = "name_reused_later"
            continue
        out.at[i, "serial"], out.at[i, "match"] = candidate.serial, "exact_name"
    return out


def event_tier(severity: str, years_ago: float, match: str = "licence_number") -> str:
    if match == "possible":
        return "note"  # a similar name is never enough for more than "be careful"
    recent = years_ago <= RECENT_YEARS
    if severity == "serious":
        return "high" if recent else "caution"
    if severity == "moderate":
        return "caution" if recent else "note"
    return "note"  # minor official warnings and news reports


def agency_tier(status: str, event_tiers: list[str]) -> str:
    tiers = list(event_tiers) + (["high"] if status in {"Blocked", "Suspended"} else [])
    return max(tiers, key=TIER_ORDER.index, default="none")


def build_events(notice_rows: pd.DataFrame, today: date | None = None) -> pd.DataFrame:
    """All events with source details, severity and per-event tier."""
    today = today or date.today()
    events = pd.concat([notice_rows, load_manual_actions()], ignore_index=True).fillna("")
    unknown = set(events.action) - set(SEVERITY)
    if unknown:
        raise ValueError(f"unknown agency action types: {sorted(unknown)}")
    sources = load_sources().set_index("source_id")
    missing = set(events.source_id) - set(sources.index)
    if missing:
        raise ValueError(f"agency actions cite unknown sources: {sorted(missing)}")
    events = events.join(sources[["date", "kind", "authority", "outlet", "title", "url"]], on="source_id")
    events["severity"] = events.action.map(SEVERITY)
    events["years_ago"] = events.date.map(lambda d: (today - date.fromisoformat(d)).days / 365.25)
    return events


def add_tiers(matched: pd.DataFrame) -> pd.DataFrame:
    """Per-event tier; needs the match column from match_events."""
    out = matched.copy()
    out["tier"] = [event_tier(s, y, m) for s, y, m in zip(out.severity, out.years_ago, out.match)]
    return out


def clean_agencies(notice_rows: pd.DataFrame, today: date | None = None):
    """Register, matched events with tiers, and the register snapshot date."""
    registry, snapshot = load_registry()
    events = add_tiers(match_events(build_events(notice_rows, today), registry))
    return registry, events, snapshot

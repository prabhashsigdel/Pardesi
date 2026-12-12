"""Build step: write the clean data as JSON files the app imports.

Output folder: src/data/pipeline/ (generated, never edit by hand)
- countries.json       one entry per place: iso3, name, kind
- country_series.json  per iso3: yearly approvals, deaths and returnees
- national.json        national approvals 1994/95 onward and deaths by cause
- metadata.json        build date, sources and the caveats the app must show
"""

import json
from datetime import date

import pandas as pd

from pipeline.clean.agencies import NOT_RECRUITING, agency_tier
from pipeline.clean.conflict import conflict_by_country, load_restrictions
from pipeline.extract.ucdp import VERSION as UCDP_VERSION
from pipeline.paths import APP_DATA_DIR

OUT_DIR = APP_DATA_DIR / "pipeline"
MAP_KINDS = {"country", "territory"}

CAVEATS = {
    "agency_only_years": "2008/09 to 2011/12 per-country approvals count recruitment agencies only; "
                         "individual applicants by country were not published before 2012/13.",
    "new_approvals": "New approvals exclude renewals (workers going back to the same job). "
                     "Totals including renewals are higher, e.g. 741,297 in 2023/24 vs 460,102 new.",
    "reported_deaths": "Deaths are those reported to the Foreign Employment Board. They undercount: "
                       "consular records show more for some countries.",
    "deaths_coverage": "Per-country deaths: every country 2008/09-2016/17, top 10 countries 2019/20-2023/24, "
                       "none for 2017/18 and 2018/19.",
    "conflict": "Conflict levels use UCDP definitions for the latest year: 1,000+ battle deaths is a war, "
                "25-999 an armed conflict. UCDP data ends in 2025; events since then are not included.",
    "national_after_2018": "National new approvals from 2019/20 are the sum of the per-country tables.",
}


def _clean_value(value):
    """JSON-safe value: pandas missing values become null, numpy numbers become int."""
    if pd.isna(value):
        return None
    return int(value) if isinstance(value, (int, float)) and float(value).is_integer() else value


def _records(df: pd.DataFrame, columns: list[str]) -> list[dict]:
    return [{c: _clean_value(row[c]) for c in columns} for _, row in df.iterrows()]


def build_countries(countries: pd.DataFrame) -> list[dict]:
    return _records(countries, ["iso3", "name", "kind"])


def build_country_series(new_approvals: pd.DataFrame, deaths: pd.DataFrame,
                         returnees: pd.DataFrame) -> dict[str, dict]:
    """Per place: yearly series sorted by year. Only real countries and territories."""
    parts = {
        "approvals": (new_approvals, ["fiscal_year", "new_total", "new_female", "new_male", "renewals", "coverage"]),
        "deaths": (deaths, ["fiscal_year", "deaths", "female", "male"]),
        "returnees": (returnees, ["fiscal_year", "total", "female", "male"]),
    }
    series: dict[str, dict] = {}
    for key, (df, columns) in parts.items():
        df = df[df.kind.isin(MAP_KINDS)].sort_values("fiscal_year")
        for iso3, group in df.groupby("iso3"):
            entry = series.setdefault(iso3, {"name": group.country.iloc[0], "approvals": [], "deaths": [], "returnees": []})
            entry[key] = _records(group, columns)
    return dict(sorted(series.items()))


def add_safety(series: dict[str, dict], countries: pd.DataFrame, conflict: dict[str, dict],
               restrictions: dict[str, dict]) -> dict[str, dict]:
    """Attach UCDP conflict data and Nepal restrictions; add places that only have those."""
    names = countries.set_index("iso3")
    out = {iso3: {**entry, "conflict": None, "restriction": None} for iso3, entry in series.items()}
    for iso3 in set(conflict) | set(restrictions):
        if iso3 not in names.index or names.loc[iso3, "kind"] not in MAP_KINDS:
            continue
        info = conflict.get(iso3)
        relevant = iso3 in out or iso3 in restrictions or (info and info["level"] != "none")
        if not relevant:
            continue
        entry = out.setdefault(iso3, {"name": names.loc[iso3, "name"], "approvals": [], "deaths": [], "returnees": [],
                                      "conflict": None, "restriction": None})
        entry["conflict"] = info
        entry["restriction"] = restrictions.get(iso3)
    return dict(sorted(out.items()))


def build_national(national_approvals: pd.DataFrame, new_approvals: pd.DataFrame,
                   deaths_by_cause: pd.DataFrame) -> dict:
    """National approvals: report series to 2018/19, then sums of country tables."""
    report = national_approvals.set_index("fiscal_year").new_approvals
    summed = new_approvals.groupby("fiscal_year").new_total.sum()
    approvals = [{"fiscal_year": y, "new_approvals": int(n), "basis": "national report"} for y, n in report.items()]
    approvals += [{"fiscal_year": y, "new_approvals": int(n), "basis": "sum of country tables"}
                  for y, n in summed.items() if y not in report.index]
    causes = deaths_by_cause.pivot_table(index="fiscal_year", columns="cause", values="deaths", aggfunc="sum")
    deaths = [{"fiscal_year": y, "total": int(row.sum()), "by_cause": {c: int(v) for c, v in row.items()}}
              for y, row in causes.iterrows()]
    return {"approvals": sorted(approvals, key=lambda r: r["fiscal_year"]), "deaths": deaths}


EVENT_FIELDS = ["source_id", "date", "action", "tier", "reason", "match"]
SOURCE_FIELDS = ["date", "kind", "authority", "outlet", "title", "url"]
AGENCY_FIELDS = ["permit_no", "name", "district", "address", "telephone", "website", "status"]


def _events_payload(group: pd.DataFrame) -> list[dict]:
    group = group.sort_values("date", ascending=False)
    return [{f: row[f] for f in EVENT_FIELDS} for _, row in group.iterrows()]


def build_agencies(registry: pd.DataFrame, events: pd.DataFrame, snapshot: str) -> dict:
    """Every registered agency with its status, history and tier, plus unregistered names from reports."""
    by_serial = {s: g for s, g in events[events.serial.notna()].groupby("serial")}
    agencies = []
    for _, row in registry.sort_values("name").iterrows():
        history = by_serial.get(row.serial)
        event_list = _events_payload(history) if history is not None else []
        agencies.append({
            **{f: row[f] for f in AGENCY_FIELDS},
            "in_register": True,
            "can_recruit": row.status not in NOT_RECRUITING,
            "tier": agency_tier(row.status, [e["tier"] for e in event_list]),
            "events": event_list,
        })
    unmatched = events[events.serial.isna()]
    for name, group in unmatched.groupby("agency_name"):
        event_list = _events_payload(group)
        agencies.append({
            "permit_no": "", "name": name, "district": "", "address": "", "telephone": "", "website": "",
            "status": "Not in register", "in_register": False, "can_recruit": False,
            "tier": agency_tier("", [e["tier"] for e in event_list]),
            "events": event_list,
        })
    used = events.drop_duplicates("source_id").set_index("source_id")
    sources = {sid: {f: row[f] for f in SOURCE_FIELDS} for sid, row in used.iterrows()}
    return {"register_date": snapshot, "register_url": "https://foreignjob.dofe.gov.np/Home/RecruitmentAgency",
            "recent_years": 5, "sources": sources, "agencies": agencies}


def agency_counts(agencies: dict | None) -> dict:
    """Small summary so pages that only show counts need not load agencies.json."""
    if agencies is None:
        return {"total": 0, "can_recruit": 0, "not_recruiting": 0, "register_date": ""}
    registered = [a for a in agencies["agencies"] if a["in_register"]]
    can = sum(a["can_recruit"] for a in registered)
    return {"total": len(registered), "can_recruit": can, "not_recruiting": len(registered) - can,
            "register_date": agencies["register_date"]}


def build_metadata(sources: list[str], agencies: dict | None = None) -> dict:
    return {"built": date.today().isoformat(), "sources": sorted(sources), "caveats": CAVEATS,
            "agencies": agency_counts(agencies)}


def write_json(name: str, payload) -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    text = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))  # compact: these ship in the app bundle
    (OUT_DIR / name).write_text(text + "\n", encoding="utf-8")


def build_all(tables: dict[str, pd.DataFrame], countries: pd.DataFrame, agencies: dict | None = None) -> list[str]:
    """Write every app file; return the file names written."""
    sources = set()
    for key in ("approvals_raw", "deaths_raw", "returnees_raw", "national_approvals", "deaths_national"):
        sources |= set(tables[key].source.unique())
    sources.add(f"UCDP Organized Violence Country-Year v{UCDP_VERSION} (CC BY 4.0)")
    files = {
        "countries.json": build_countries(countries),
        "country_series.json": add_safety(
            build_country_series(tables["new_approvals"], tables["deaths"], tables["returnees"]),
            countries, conflict_by_country(tables["ucdp"]), load_restrictions()),
        "national.json": build_national(tables["national_approvals"], tables["new_approvals"], tables["deaths_national"]),
        "metadata.json": build_metadata(list(sources), agencies),
    }
    if agencies is not None:
        files["agencies.json"] = agencies
    for name, payload in files.items():
        write_json(name, payload)
    return list(files)

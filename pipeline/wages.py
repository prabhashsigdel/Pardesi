"""Wage benchmarks for the wage check: ILO earnings + minimum wages, World Bank exchange rates.

Run:  python -m pipeline.wages fetch   (downloads raw files into raw/ilo/ and raw/worldbank/)
      python -m pipeline.wages build   (writes src/data/pipeline/wages.json)

Two numbers per destination and job:
- legal minimum monthly wage, only where it covers migrant workers (reference/minimum_wage_scope.csv)
- ILO average monthly earnings for the job's occupation group. In Gulf countries this average
  includes citizens' pay, so the app uses it only as an upper sanity check, never as "fair pay".
Both licences allow reuse: ILOSTAT (CC BY 4.0), World Bank WDI (CC BY 4.0).
"""

import json
import sys
import urllib.request
from datetime import date

import pandas as pd

from pipeline.paths import APP_DATA_DIR, PIPELINE_DIR, RAW_DIR

ILO_DIR = RAW_DIR / "ilo"
WB_DIR = RAW_DIR / "worldbank"
SCOPE_FILE = PIPELINE_DIR / "reference" / "minimum_wage_scope.csv"
OUT_FILE = APP_DATA_DIR / "pipeline" / "wages.json"

ILO_URL = "https://rplumber.ilo.org/data/indicator/?id={id}&ref_area={areas}&format=.csv"
WB_FX_URL = "https://api.worldbank.org/v2/country/{areas}/indicator/PA.NUS.FCRF?format=json&mrnev=1&per_page=100"
EARNINGS_ID = "EAR_EMTA_SEX_OCU_CUR_NB_A"  # average monthly earnings by occupation, incl. USD
MIN_WAGE_ID = "EAR_INEE_NOC_NB_A"          # monthly minimum wage, local currency
USER_AGENT = "Pardesi data pipeline (public-interest research)"
TIMEOUT_SECONDS = 120

# Destinations covered: the main ones Nepali workers go to, plus the European ones growing fast.
DESTINATIONS = ["QAT", "ARE", "SAU", "KWT", "MYS", "BHR", "OMN", "JPN", "KOR", "ISR",
                "ROU", "POL", "HRV", "CYP", "MLT", "PRT", "MDV"]

# App job -> ISCO-08 major group
JOB_OCCUPATION = {
    "Construction": "7", "Electrician": "7", "Plumber": "7",
    "Driver": "8", "Factory": "8",
    "Security": "5", "Cook/Kitchen": "5",
    "Cleaner": "9",
}
OCCUPATION_LABEL = {"5": "Service and sales workers", "7": "Craft and related trades",
                    "8": "Plant and machine operators, drivers", "9": "Elementary occupations"}


def _get(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=TIMEOUT_SECONDS) as r:
        return r.read()


def fetch() -> None:
    ILO_DIR.mkdir(parents=True, exist_ok=True)
    WB_DIR.mkdir(parents=True, exist_ok=True)
    areas = "+".join(DESTINATIONS)
    for ind in (EARNINGS_ID, MIN_WAGE_ID):
        body = _get(ILO_URL.format(id=ind, areas=areas) + ("&sex=SEX_T" if ind == EARNINGS_ID else ""))
        if not body.startswith(b"ref_area"):
            raise ValueError(f"ILO {ind}: unexpected response {body[:120]!r}")
        (ILO_DIR / f"{ind}.csv").write_bytes(body)
        print(f"saved raw/ilo/{ind}.csv")
    fx = _get(WB_FX_URL.format(areas=";".join(DESTINATIONS + ["NPL"])))
    (WB_DIR / "fx_PA.NUS.FCRF.json").write_bytes(fx)
    (ILO_DIR / "FETCHED.txt").write_text(f"fetched {date.today().isoformat()}\n", encoding="utf-8")
    print("saved raw/worldbank/fx_PA.NUS.FCRF.json")


def load_fx(rows: list[dict]) -> dict[str, float]:
    """Local currency units per USD, latest year, from the World Bank API payload rows."""
    return {r["countryiso3code"]: float(r["value"]) for r in rows if r.get("value")}


def latest_earnings(df: pd.DataFrame) -> dict[str, dict[str, dict]]:
    """iso3 -> ISCO major -> {usd, year}, latest year per cell, both sexes, USD series only."""
    keep = df[(df["sex"] == "SEX_T") & df["classif2"].str.contains("USD")
              & df["classif1"].str.fullmatch(r"OCU_ISCO08_[5789]")]
    latest = keep.sort_values("time").groupby(["ref_area", "classif1"]).tail(1)
    out: dict[str, dict[str, dict]] = {}
    for r in latest.itertuples():
        out.setdefault(r.ref_area, {})[r.classif1[-1]] = {"usd": round(float(r.obs_value), 1), "year": int(r.time)}
    return out


def latest_minimum(df: pd.DataFrame) -> dict[str, dict]:
    latest = df.sort_values("time").groupby("ref_area").tail(1)
    return {r.ref_area: {"local": float(r.obs_value), "year": int(r.time)} for r in latest.itertuples()}


def build_payload(earnings: pd.DataFrame, minimum: pd.DataFrame, fx: dict[str, float],
                  scope: pd.DataFrame) -> dict:
    npr_per_usd = fx["NPL"]
    earn = latest_earnings(earnings)
    mins = latest_minimum(minimum)
    scope_by = scope.set_index("iso3").to_dict("index")
    countries = {}
    for iso3 in DESTINATIONS:
        entry: dict = {"occupations": {}}
        for grp, cell in earn.get(iso3, {}).items():
            entry["occupations"][grp] = {"avg_npr": round(cell["usd"] * npr_per_usd), "year": cell["year"]}
        m, s = mins.get(iso3), scope_by.get(iso3)
        if s and pd.notna(s.get("override_local")):  # newer official rate than ILO has published
            m = {"local": float(s["override_local"]), "year": int(s["override_year"])}
        if m and s and iso3 in fx:
            entry["minimum"] = {
                "npr": round(m["local"] / fx[iso3] * npr_per_usd),
                "year": m["year"],
                "applies_to_migrants": s["applies_to_migrants"],
                "note": s["note"],
            }
        if entry["occupations"] or "minimum" in entry:
            countries[iso3] = entry
    return {
        "npr_per_usd": round(npr_per_usd, 3),
        "job_occupation": JOB_OCCUPATION,
        "occupation_label": OCCUPATION_LABEL,
        "countries": countries,
        "sources": ["ILOSTAT EAR_EMTA_SEX_OCU_CUR_NB_A and EAR_INEE_NOC_NB_A (CC BY 4.0)",
                    "World Bank WDI PA.NUS.FCRF official exchange rate (CC BY 4.0)"],
    }


def build() -> dict:
    fx_rows = json.loads((WB_DIR / "fx_PA.NUS.FCRF.json").read_text(encoding="utf-8"))[1]
    payload = build_payload(
        pd.read_csv(ILO_DIR / f"{EARNINGS_ID}.csv"),
        pd.read_csv(ILO_DIR / f"{MIN_WAGE_ID}.csv"),
        load_fx(fx_rows),
        pd.read_csv(SCOPE_FILE),
    )
    OUT_FILE.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"wrote {OUT_FILE.name}: {len(payload['countries'])} destinations")
    return payload


if __name__ == "__main__":
    {"fetch": fetch, "build": build}[sys.argv[1] if len(sys.argv) > 1 else "build"]()
